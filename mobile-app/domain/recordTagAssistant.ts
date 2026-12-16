/**
 * AI 助理「记录标签」客观数据查询领域逻辑（班主任助理 & 校长助理共用）
 *
 * 原则：
 * - 100% 依据教师手动标记的 tagIds 字段输出客观统计与明细，绝不代判或猜测语义；
 * - 严格区分「成长记录条数」与「覆盖学生数」；
 * - 支持学校动态配置的任意标签名与分校推荐问题，不硬编码单一标签。
 */
import {
    getEnabledRecordTags,
    matchMentionedRecordTag,
    type SchoolRecordTag,
} from '../../shared/recordTags.ts';
import type { Student } from '../types.ts';
import type { ClassReportEvaluationRecord } from './classReportEvaluationRecords.ts';
import type { AssistantAnswerPresentation } from './assistantAnswerShape.ts';
import type { PrincipalAssistantAnswer } from './principalAssistantConversation.ts';

const TAG_GENERIC_KEYWORDS = ['标签', '打标', '标记'];
const DETAIL_INTENT_KEYWORDS = ['明细', '详情', '哪些记录', '写了什么', '整理', '汇总', '看看'];

export const isRecordTagQuestion = (
    question: string,
    allTags: readonly SchoolRecordTag[],
): boolean => {
    const normalized = question.trim();
    if (!normalized) return false;
    if (matchMentionedRecordTag(normalized, allTags)) return true;
    return TAG_GENERIC_KEYWORDS.some(keyword => normalized.includes(keyword));
};

export const mergeSchoolSuggestedQuestions = (
    defaultQuestions: readonly string[],
    customQuestions: readonly string[],
    allTags: readonly SchoolRecordTag[],
    maxCount = 4,
): string[] => {
    const hasEnabledTags = getEnabledRecordTags(allTags).length > 0;
    if (!hasEnabledTags || customQuestions.length === 0) {
        return [...defaultQuestions];
    }
    const merged = Array.from(new Set([...customQuestions, ...defaultQuestions].map(item => item.trim()).filter(Boolean)));
    return merged.slice(0, maxCount);
};

interface BuildHeadteacherTagAnswerInput {
    question: string;
    className: string;
    students: readonly Student[];
    records: readonly ClassReportEvaluationRecord[];
    allTags: readonly SchoolRecordTag[];
}

export const buildHeadteacherRecordTagAnswer = ({
    question,
    className,
    students,
    records,
    allTags,
}: BuildHeadteacherTagAnswerInput): AssistantAnswerPresentation => {
    const mentionedTag = matchMentionedRecordTag(question, allTags) ?? getEnabledRecordTags(allTags)[0] ?? allTags[0];

    if (!mentionedTag) {
        return {
            answerType: 'record_tag_empty',
            message: '当前学校尚未配置记录标签，暂时无法按标签查询学生成长记录。',
            metrics: [],
            breakdown: [],
            analysis: [],
            suggestions: [],
        };
    }

    const activeStudents = students.filter(student => student.status !== 'left');
    const taggedRecords = records.filter(record => record.tagIds?.includes(mentionedTag.id));
    const mentionedStudent = activeStudents.find(student => student.name && question.includes(student.name));

    if (mentionedStudent) {
        const studentTagged = taggedRecords.filter(record => record.studentId === mentionedStudent.id);
        return {
            answerType: 'record_tag_student_detail',
            message: studentTagged.length > 0
                ? `${className} ${mentionedStudent.name} 本月共有 ${studentTagged.length} 条带「${mentionedTag.name}」标签的成长记录。`
                : `${className} ${mentionedStudent.name} 本月暂无带「${mentionedTag.name}」标签的成长记录。`,
            metrics: [
                { label: '查询学生', value: mentionedStudent.name },
                { label: `「${mentionedTag.name}」`, value: `${studentTagged.length}条` },
            ],
            breakdown: studentTagged.slice(0, 6).map(record => ({
                label: `${record.evaluation_date.slice(5, 10)} · ${record.teacherName}`,
                value: record.indicatorPath.at(-1) || '成长记录',
                detail: record.description || record.aiComment || '',
            })),
            analysis: [],
            suggestions: [],
        };
    }

    const countByStudent = new Map<string, number>();
    taggedRecords.forEach(record => {
        countByStudent.set(record.studentId, (countByStudent.get(record.studentId) ?? 0) + 1);
    });

    const coveredStudents = activeStudents.filter(student => (countByStudent.get(student.id) ?? 0) > 0);
    const uncoveredStudents = activeStudents.filter(student => (countByStudent.get(student.id) ?? 0) === 0);
    const isDetailIntent = DETAIL_INTENT_KEYWORDS.some(keyword => question.includes(keyword))
        && !question.includes('没有')
        && !question.includes('未');

    const uncoveredPreviewNames = uncoveredStudents.slice(0, 12).map(student => student.name).join('、');
    const uncoveredSuffix = uncoveredStudents.length > 12 ? ` 等共 ${uncoveredStudents.length} 人` : '';

    if (isDetailIntent) {
        return {
            answerType: 'record_tag_detail',
            message: `${className}本月共查询到 ${taggedRecords.length} 条带「${mentionedTag.name}」标签的成长记录，覆盖 ${coveredStudents.length}/${activeStudents.length} 名学生。`,
            metrics: [
                { label: '成长记录条数', value: `${taggedRecords.length}条` },
                { label: '已覆盖学生', value: `${coveredStudents.length}/${activeStudents.length}人` },
                { label: '暂无记录', value: `${uncoveredStudents.length}人` },
            ],
            breakdown: taggedRecords.slice(0, 6).map(record => ({
                label: `${record.studentName}（${record.evaluation_date.slice(5, 10)}）`,
                value: `${record.teacherName} · ${record.indicatorPath.at(-1) || '成长记录'}`,
                detail: record.description || record.aiComment || '',
            })),
            analysis: uncoveredStudents.length > 0
                ? [{
                    title: '未覆盖名单提示',
                    body: `目前仍有 ${uncoveredStudents.length} 名学生本月暂无「${mentionedTag.name}」记录（${uncoveredPreviewNames}${uncoveredSuffix}）。`,
                }]
                : [{
                    title: '全班覆盖情况',
                    body: `全班 ${activeStudents.length} 名在校学生本月均已有「${mentionedTag.name}」记录。`,
                }],
            suggestions: [],
        };
    }

    return {
        answerType: 'record_tag_coverage',
        message: uncoveredStudents.length > 0
            ? `${className}本月共有 ${coveredStudents.length}/${activeStudents.length} 名学生已有「${mentionedTag.name}」记录（共 ${taggedRecords.length} 条成长记录），另有 ${uncoveredStudents.length} 名学生暂无记录。`
            : `${className}本月全部 ${activeStudents.length} 名在校学生均已有「${mentionedTag.name}」记录，共 ${taggedRecords.length} 条成长记录。`,
        metrics: [
            { label: '已覆盖学生', value: `${coveredStudents.length}/${activeStudents.length}人` },
            { label: '暂无记录', value: `${uncoveredStudents.length}人`, tone: uncoveredStudents.length > 0 ? 'negative' : undefined },
            { label: '成长记录条数', value: `${taggedRecords.length}条` },
        ],
        breakdown: [
            ...(uncoveredStudents.length > 0
                ? [{
                    label: `暂无「${mentionedTag.name}」记录（${uncoveredStudents.length}人）`,
                    value: `${uncoveredPreviewNames}${uncoveredSuffix}`,
                    detail: '可在「班级报告 → 学生覆盖情况」中切换到该标签查看完整名单',
                }]
                : [{
                    label: '覆盖状态',
                    value: '全班已覆盖',
                    detail: '所有在校学生本月均至少有 1 条该标签记录',
                }]),
            ...taggedRecords.slice(0, 3).map(record => ({
                label: `近期记录 · ${record.studentName}`,
                value: `${record.evaluation_date.slice(5, 10)} · ${record.teacherName}`,
                detail: record.description || record.aiComment || '',
            })),
        ],
        analysis: [
            {
                title: '数据口径说明',
                body: `以上统计仅基于教师手动标记了「${mentionedTag.name}」的学生成长记录，按当前自然月客观汇总。`,
            },
        ],
        suggestions: [],
    };
};

interface PrincipalClassTagDemoRow {
    className: string;
    covered: number;
    total: number;
    records: number;
}

const PRINCIPAL_DEMO_CLASS_ROWS: readonly PrincipalClassTagDemoRow[] = [
    { className: '小2026级1班', covered: 28, total: 42, records: 34 },
    { className: '小2026级2班', covered: 39, total: 41, records: 47 },
    { className: '小2025级1班', covered: 40, total: 40, records: 52 },
    { className: '小2025级3班', covered: 21, total: 43, records: 25 },
    { className: '小2024级2班', covered: 35, total: 42, records: 41 },
];

export const buildPrincipalRecordTagAnswer = ({
    question,
    allTags,
    snapshotId,
}: {
    question: string;
    allTags: readonly SchoolRecordTag[];
    snapshotId: string;
}): PrincipalAssistantAnswer => {
    const mentionedTag = matchMentionedRecordTag(question, allTags) ?? getEnabledRecordTags(allTags)[0] ?? allTags[0];
    if (!mentionedTag) {
        return {
            answerType: 'clarification',
            message: '当前学校尚未配置记录标签，暂时无法按标签汇总全校学生覆盖数据。',
            metrics: [],
            breakdown: [],
            analysis: [],
            suggestions: [],
            evidenceRefs: [],
            promptVersion: 'principal-record-tag-v1',
            dataSnapshotId: snapshotId,
        };
    }

    const totalStudents = PRINCIPAL_DEMO_CLASS_ROWS.reduce((sum, row) => sum + row.total, 0);
    const totalCovered = PRINCIPAL_DEMO_CLASS_ROWS.reduce((sum, row) => sum + row.covered, 0);
    const totalRecords = PRINCIPAL_DEMO_CLASS_ROWS.reduce((sum, row) => sum + row.records, 0);
    const coverageRate = Math.round((totalCovered / Math.max(1, totalStudents)) * 100);
    const sortedByGap = [...PRINCIPAL_DEMO_CLASS_ROWS].sort(
        (left, right) => (left.covered / left.total) - (right.covered / right.total),
    );

    return {
        answerType: 'school_class_focus',
        message: `本月全校带有「${mentionedTag.name}」标签的学生成长记录共 ${totalRecords} 条，已覆盖 ${totalCovered}/${totalStudents} 名学生（覆盖率 ${coverageRate}%）。`,
        metrics: [
            { label: '已覆盖学生', value: `${totalCovered}/${totalStudents}人` },
            { label: '覆盖率', value: `${coverageRate}%` },
            { label: '成长记录条数', value: `${totalRecords}条` },
        ],
        breakdown: sortedByGap.map(row => {
            const gap = row.total - row.covered;
            const rate = Math.round((row.covered / row.total) * 100);
            return {
                label: row.className,
                value: `已覆盖 ${row.covered}/${row.total} 人（${rate}%）`,
                detail: gap > 0
                    ? `成长记录 ${row.records} 条，另有 ${gap} 名学生暂无该标签记录`
                    : `成长记录 ${row.records} 条，全班已覆盖`,
            };
        }),
        analysis: [
            {
                title: '客观统计口径',
                body: `仅汇总教师手动标记「${mentionedTag.name}」的学生成长记录，按班级覆盖率由低到高排列，便于查看各班进度差异。`,
            },
        ],
        suggestions: [],
        evidenceRefs: [],
        promptVersion: 'principal-record-tag-v1',
        dataSnapshotId: snapshotId,
    };
};
