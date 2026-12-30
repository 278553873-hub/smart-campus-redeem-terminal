import { ASSETS } from '../assets/images';
import { MOCK_CLASS_RECORD_LOGS, MOCK_STUDENTS_CLASS_1 } from '../constants';
import { teacherIndicatorCatalogs, type TeacherIndicatorScope } from '../data/teacherIndicatorCatalog';
import { buildClassRecordDemoAnalysis } from './classRecordDemoAnalysis';
import type { ClassInfo } from '../types';
import { resolveGroupMemberSubset } from '../../shared/groupEvaluationTargets';

export type LogStatus = 'processing' | 'done' | 'failed';
export type RecordFailureKind = 'incomplete' | 'unmatched' | 'network';
export type LogType = 'file' | 'voice' | 'camera' | 'text';

export interface RecordTarget {
    id: string;
    name: string;
    className?: string;
    group?: { classId: string; planId: string; planName: string; memberIds: readonly string[]; members?: readonly RecordTarget[] };
}

export type RecordTargetKind = 'student' | 'class' | 'group';

export function getRecordTargetKind(event: Pick<TeacherRecordEvent, 'targets' | 'targetKind'>, scope: 'student' | 'class'): RecordTargetKind {
    if (event.targets.some(target => target.group)) return 'group';
    return event.targets.length ? scope : event.targetKind ?? scope;
}

export function getRecordTargetStudentIds(targets: readonly RecordTarget[]) {
    return [...new Set(targets.flatMap(target => target.group ? [...target.group.memberIds] : [target.id]))];
}

export function getRecordEventStudents(event: Pick<TeacherRecordEvent, 'targets' | 'studentTargets'>, pool: readonly RecordTarget[] = []) {
    if (event.studentTargets) return event.studentTargets;
    const members = event.targets.flatMap(target => target.group?.members ?? []);
    const known = new Map([...pool, ...members, ...event.targets.filter(target => !target.group)].map(target => [target.id, target]));
    return getRecordTargetStudentIds(event.targets).map(id => known.get(id) ?? { id, name: id });
}

export function isSameGroupTarget(left: RecordTarget, right: RecordTarget): boolean {
    if (left.id === right.id) return true;
    return Boolean(
        left.group
        && right.group
        && left.name === right.name
        && (left.className ?? '') === (right.className ?? '')
        && left.group.planName === right.group.planName,
    );
}

export function dedupeGroupTargets(targets: readonly RecordTarget[]): RecordTarget[] {
    const result: RecordTarget[] = [];
    for (const target of targets) {
        if (!target.group) continue;
        if (!result.some(item => isSameGroupTarget(item, target))) {
            result.push(target);
        }
    }
    return result;
}

export function getGroupMembersFromTargets(
    groupTargets: readonly RecordTarget[],
    pool: readonly RecordTarget[] = [],
): RecordTarget[] {
    const members = groupTargets.flatMap(target => target.group?.members ?? []);
    const known = new Map([...pool, ...members].map(target => [target.id, target]));
    const ids = [...new Set(groupTargets.flatMap(target => target.group ? [...target.group.memberIds] : []))];
    return ids.map(id => known.get(id) ?? { id, name: id });
}

/** 替换小组并按当前同步策略联动更新组员（若当前为「仅给小组加分」则保持不同步学生） */
export function replaceGroupAndSyncStudents(
    event: TeacherRecordEvent,
    currentGroup: RecordTarget,
    nextGroup: RecordTarget,
    studentPool: readonly RecordTarget[] = [],
): TeacherRecordEvent {
    const existingGroups = event.targets.filter(target => target.group);
    const nonGroupTargets = event.targets.filter(target => !target.group);
    const replacedGroups = dedupeGroupTargets(
        existingGroups.map(target => (isSameGroupTarget(target, currentGroup) ? nextGroup : target)),
    );
    const isGroupOnlyMode = Array.isArray(event.studentTargets) && event.studentTargets.length === 0;
    if (isGroupOnlyMode) {
        return {
            ...event,
            targetKind: 'group',
            targets: [...nonGroupTargets, ...replacedGroups],
            studentTargets: [],
            editedByTeacher: true,
        };
    }

    const otherKeptGroups = existingGroups.filter(target => !isSameGroupTarget(target, currentGroup));
    const otherKeptMemberIds = new Set(getGroupMembersFromTargets(otherKeptGroups, studentPool).map(item => item.id));
    const oldOnlyMemberIds = new Set(
        getGroupMembersFromTargets([currentGroup], studentPool)
            .map(item => item.id)
            .filter(id => !otherKeptMemberIds.has(id)),
    );
    const currentStudents = getRecordEventStudents(event, studentPool);
    const retainedStudents = currentStudents.filter(student => !oldOnlyMemberIds.has(student.id));
    const nextGroupMembers = getGroupMembersFromTargets([nextGroup], studentPool);
    const mergedStudents = [...retainedStudents];
    for (const member of nextGroupMembers) {
        if (!mergedStudents.some(item => item.id === member.id)) {
            mergedStudents.push(member);
        }
    }

    return {
        ...event,
        targetKind: 'group',
        targets: [...nonGroupTargets, ...replacedGroups],
        studentTargets: mergedStudents,
        editedByTeacher: true,
    };
}

/** 移除多组中的某个小组（至少保留 1 个小组），同步移除仅属于该组的成员 */
export function removeGroupAndSyncStudents(
    event: TeacherRecordEvent,
    targetGroup: RecordTarget,
    studentPool: readonly RecordTarget[] = [],
): TeacherRecordEvent {
    const existingGroups = event.targets.filter(target => target.group);
    if (existingGroups.length <= 1) return event;
    const remainingGroups = existingGroups.filter(target => !isSameGroupTarget(target, targetGroup));
    if (remainingGroups.length === 0) return event;
    const nonGroupTargets = event.targets.filter(target => !target.group);
    const isGroupOnlyMode = Array.isArray(event.studentTargets) && event.studentTargets.length === 0;
    if (isGroupOnlyMode) {
        return {
            ...event,
            targetKind: 'group',
            targets: [...nonGroupTargets, ...remainingGroups],
            studentTargets: [],
            editedByTeacher: true,
        };
    }

    const keptMemberIds = new Set(getGroupMembersFromTargets(remainingGroups, studentPool).map(item => item.id));
    const removedOnlyMemberIds = new Set(
        getGroupMembersFromTargets([targetGroup], studentPool)
            .map(item => item.id)
            .filter(id => !keptMemberIds.has(id)),
    );
    const currentStudents = getRecordEventStudents(event, studentPool);
    const remainingStudents = currentStudents.filter(student => !removedOnlyMemberIds.has(student.id));

    return {
        ...event,
        targetKind: 'group',
        targets: [...nonGroupTargets, ...remainingGroups],
        studentTargets: remainingStudents,
        editedByTeacher: true,
    };
}

/** 追加小组并按当前同步策略联动合并新小组成员 */
export function appendGroupsAndSyncStudents(
    event: TeacherRecordEvent,
    addedGroups: readonly RecordTarget[],
    studentPool: readonly RecordTarget[] = [],
): TeacherRecordEvent {
    const validAdded = addedGroups.filter(target => target.group);
    if (validAdded.length === 0) return event;
    const existingGroups = event.targets.filter(target => target.group);
    const nonGroupTargets = event.targets.filter(target => !target.group);
    const nextGroups = dedupeGroupTargets([...existingGroups, ...validAdded]);
    const isGroupOnlyMode = Array.isArray(event.studentTargets) && event.studentTargets.length === 0;
    if (isGroupOnlyMode) {
        return {
            ...event,
            targetKind: 'group',
            targets: [...nonGroupTargets, ...nextGroups],
            studentTargets: [],
            editedByTeacher: true,
        };
    }

    const currentStudents = getRecordEventStudents(event, studentPool);
    const addedMembers = getGroupMembersFromTargets(validAdded, studentPool);
    const mergedStudents = [...currentStudents];
    for (const member of addedMembers) {
        if (!mergedStudents.some(item => item.id === member.id)) {
            mergedStudents.push(member);
        }
    }

    return {
        ...event,
        targetKind: 'group',
        targets: [...nonGroupTargets, ...nextGroups],
        studentTargets: mergedStudents,
        editedByTeacher: true,
    };
}

export interface RecordScoreItem {
    id: string;
    label: string;
    value: number;
}

export interface RecordEventPhoto {
    id: string;
    url: string;
    label?: string;
    isObjectUrl?: boolean;
}

export interface TeacherRecordEvent {
    id: string;
    occurredDate: string;
    /** AI 完成语音转文字、校园语境纠偏与拆事件后，归属该子事件的单事件描述 */
    eventDescription?: string;
    targets: RecordTarget[];
    targetKind?: RecordTargetKind;
    studentTargets?: RecordTarget[];
    scores: RecordScoreItem[];
    aiSummary: string;
    theme: 'neutral' | 'negative' | 'positive';
    photos?: RecordEventPhoto[];
    /** 教师手动勾选的学校记录标签 ID 列表（AI 识别严禁自动填充）。 */
    tagIds?: string[];
    editedByTeacher?: boolean;
    reanalyzing?: boolean;
}

/** 演示用快速补图示例（复用项目既有校园场景与获奖插图，便于桌面端一键体验事件补图）。 */
export const RECORD_PROOF_SAMPLE_PHOTOS: ReadonlyArray<{ id: string; label: string; url: string }> = [
    { id: 'sample_classroom', label: '课堂表现', url: ASSETS.HIGHLIGHT_DEFAULTS['daily-classroom-thinking'] },
    { id: 'sample_kindness', label: '友善互助', url: ASSETS.HIGHLIGHT_DEFAULTS['daily-kindness-collaboration'] },
    { id: 'sample_labor', label: '劳动卫生', url: ASSETS.HIGHLIGHT_DEFAULTS['daily-labor-service'] },
    { id: 'sample_award', label: '奖状证书', url: ASSETS.HIGHLIGHT_DEFAULTS['award-certificate-default'] },
];

export interface TeacherRecordSubmission {
    requestId?: string;
    type?: LogType;
    text?: string;
    scope?: 'student' | 'class';
    mockStudents?: string[];
    groupTargets?: RecordTarget[];
    photos?: File[];
    photoTargets?: RecordTarget[];
}

export interface TeacherRecordLog {
    id: string;
    type: LogType;
    status: LogStatus;
    time: string;
    content: string;
    photos?: File[];
    events?: TeacherRecordEvent[];
    errorMessage?: string;
    failureKind?: RecordFailureKind;
    reported?: boolean;
    // 兼容旧单事件结构的只读投影字段，与 events 同步维护。
    aiSummary?: string;
    students?: RecordTarget[];
    score?: { label: string; value: number };
    scores?: { label: string; value: number }[];
    theme?: 'neutral' | 'negative' | 'positive';
    audioDuration?: string;
    recordedAt?: string;
    rawDate?: string;
    scope: 'student' | 'class';
}

/** 学生快换与演示识别候选池，包含典型语音同音字示例与多班级花名册。 */
export const RECORD_DEMO_STUDENT_POOL: RecordTarget[] = [
    { id: 'stu_zxm', name: '赵小美', className: '小2026级1班' },
    { id: 'stu_zxm_xiao', name: '赵晓美', className: '小2026级1班' },
    { id: 'stu_zxm_mei', name: '赵小梅', className: '小2026级1班' },
    { id: 'stu_lxm', name: '李小明', className: '小2026级1班' },
    { id: 'stu_lxm_xiao', name: '李晓明', className: '小2026级1班' },
    { id: 'stu_czh_26', name: '陈梓涵', className: '小2026级1班' },
    { id: 'stu_ssh_26', name: '孙思涵', className: '小2026级1班' },
    { id: 'stu_zzt_tong', name: '张子彤', className: '小2025级2班' },
    { id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' },
    { id: 'stu_zzt_zhi', name: '张志同', className: '小2025级2班' },
    { id: 'stu_zzt_zi', name: '张梓桐', className: '小2025级2班' },
    { id: 'stu_zzt_child', name: '张子童', className: '小2025级2班' },
    { id: 'stu_lxj_25', name: '林晓杰', className: '小2025级2班' },
    { id: 'stu_zyq_25', name: '周语晴', className: '小2025级2班' },
    { id: 'stu_wym_25', name: '王艺鸣', className: '小2025级2班' },
    { id: 'stu_lxj', name: '林小杰', className: '2025级1班' },
    { id: 'stu_zzx', name: '张子轩', className: '2025级1班' },
    ...MOCK_STUDENTS_CLASS_1.map(student => ({
        id: student.id,
        name: student.name,
        className: '2025级1班',
    })),
].filter((item, index, list) => list.findIndex(other => other.name === item.name && other.className === item.className) === index);

const makeDemoGroup = (
    id: string,
    name: string,
    classId: string,
    className: string,
    planId: string,
    planName: string,
    members: readonly RecordTarget[],
): RecordTarget => ({
    id,
    name,
    className,
    group: {
        classId,
        planId,
        planName,
        memberIds: members.map(member => member.id),
        members,
    },
});

/** 默认演示分组候选池（覆盖多班级、多分组方案，便于无手动建组时完整体验跨班级替换/追加小组）。 */
export const RECORD_DEMO_GROUP_POOL: RecordTarget[] = [
    // 2025级1班 · 科学实验分组
    makeDemoGroup('grp_explore_1', '第一探索小组', 'c_2025_1', '2025级1班', 'plan_science', '科学实验分组', [
        { id: 'stu_zzx', name: '张子轩', className: '2025级1班' },
        { id: 'stu_lxj', name: '林小杰', className: '2025级1班' },
        { id: 's5', name: '周雨晴', className: '2025级1班' },
        { id: 's6', name: '陈子涵', className: '2025级1班' },
    ]),
    makeDemoGroup('grp_explore_2', '第二探索小组', 'c_2025_1', '2025级1班', 'plan_science', '科学实验分组', [
        { id: 's3', name: '赵小美', className: '2025级1班' },
        { id: 's4', name: '王一鸣', className: '2025级1班' },
        { id: 's7', name: '刘浩然', className: '2025级1班' },
        { id: 's8', name: '黄思思', className: '2025级1班' },
    ]),
    makeDemoGroup('grp_explore_3', '第三探索小组', 'c_2025_1', '2025级1班', 'plan_science', '科学实验分组', [
        { id: 's9', name: '何嘉乐', className: '2025级1班' },
        { id: 's10', name: '唐心怡', className: '2025级1班' },
        { id: 's11', name: '马宇航', className: '2025级1班' },
    ]),
    // 2025级1班 · 语文合作分组
    makeDemoGroup('grp_sunshine_2', '阳光跃进组', 'c_2025_1', '2025级1班', 'plan_chinese_discuss', '语文合作分组', [
        { id: 's4', name: '王一鸣', className: '2025级1班' },
        { id: 's7', name: '刘浩然', className: '2025级1班' },
        { id: 's8', name: '黄思思', className: '2025级1班' },
        { id: 's9', name: '何嘉乐', className: '2025级1班' },
    ]),
    makeDemoGroup('grp_zhixin_2', '知新思辨组', 'c_2025_1', '2025级1班', 'plan_chinese_discuss', '语文合作分组', [
        { id: 's12', name: '宋佳宁', className: '2025级1班' },
        { id: 's13', name: '冯子墨', className: '2025级1班' },
        { id: 's14', name: '罗诗涵', className: '2025级1班' },
        { id: 's15', name: '邓博文', className: '2025级1班' },
    ]),
    // 2025级1班 · 晨读朗诵分组
    makeDemoGroup('grp_morning_3', '朝阳晨读组', 'c_2025_1', '2025级1班', 'plan_reading', '晨读朗诵分组', [
        { id: 's10', name: '唐心怡', className: '2025级1班' },
        { id: 's11', name: '马宇航', className: '2025级1班' },
        { id: 's12', name: '宋佳宁', className: '2025级1班' },
    ]),
    makeDemoGroup('grp_star_4', '星光朗诵组', 'c_2025_1', '2025级1班', 'plan_reading', '晨读朗诵分组', [
        { id: 's13', name: '冯子墨', className: '2025级1班' },
        { id: 's14', name: '罗诗涵', className: '2025级1班' },
        { id: 's15', name: '邓博文', className: '2025级1班' },
    ]),
    makeDemoGroup('grp_breeze_5', '清风诵读组', 'c_2025_1', '2025级1班', 'plan_reading', '晨读朗诵分组', [
        { id: 's19', name: '曹艺菲', className: '2025级1班' },
        { id: 's20', name: '彭俊熙', className: '2025级1班' },
        { id: 's21', name: '叶梓萱', className: '2025级1班' },
    ]),
    // 2025级1班 · 班级值日分组
    makeDemoGroup('grp_duty_1', '第一值日小组', 'c_2025_1', '2025级1班', 'plan_duty', '班级值日分组', [
        { id: 's22', name: '余昊天', className: '2025级1班' },
        { id: 's23', name: '潘思源', className: '2025级1班' },
        { id: 's24', name: '钟雅琪', className: '2025级1班' },
    ]),
    makeDemoGroup('grp_duty_2', '第二值日小组', 'c_2025_1', '2025级1班', 'plan_duty', '班级值日分组', [
        { id: 's25', name: '戴睿哲', className: '2025级1班' },
        { id: 's26', name: '袁欣怡', className: '2025级1班' },
        { id: 's27', name: '夏知远', className: '2025级1班' },
    ]),
    makeDemoGroup('grp_duty_3', '第三值日小组', 'c_2025_1', '2025级1班', 'plan_duty', '班级值日分组', [
        { id: 's16', name: '高若曦', className: '2025级1班' },
        { id: 's17', name: '谢一诺', className: '2025级1班' },
        { id: 's18', name: '蒋明轩', className: '2025级1班' },
    ]),
    // 2025级2班 · 数学思维分组 & 劳动值日分组
    makeDemoGroup('grp_25_2_math_1', '启智一队', 'c_2025_2', '2025级2班', 'plan_25_2_math', '数学思维分组', [
        { id: 'stu_zzt_tong', name: '张子彤', className: '2025级2班' },
        { id: 'stu_lxj_25', name: '林晓杰', className: '2025级2班' },
        { id: 'stu_zyq_25', name: '周语晴', className: '2025级2班' },
    ]),
    makeDemoGroup('grp_25_2_math_2', '启智二队', 'c_2025_2', '2025级2班', 'plan_25_2_math', '数学思维分组', [
        { id: 'stu_zzt_same', name: '张子同', className: '2025级2班' },
        { id: 'stu_wym_25', name: '王艺鸣', className: '2025级2班' },
    ]),
    makeDemoGroup('grp_25_2_duty_1', '绿芽清洁组', 'c_2025_2', '2025级2班', 'plan_25_2_duty', '劳动值日分组', [
        { id: 'stu_zzt_zhi', name: '张志同', className: '2025级2班' },
        { id: 'stu_zzt_zi', name: '张梓桐', className: '2025级2班' },
        { id: 'stu_zzt_child', name: '张子童', className: '2025级2班' },
    ]),
    // 2024级1班 · 科创社团分组
    makeDemoGroup('grp_24_1_maker_1', '火箭创客组', 'c_2024_1', '2024级1班', 'plan_24_1_maker', '科创社团分组', [
        { id: 'stu_24_1_1', name: '陈思远', className: '2024级1班' },
        { id: 'stu_24_1_2', name: '林语桐', className: '2024级1班' },
        { id: 'stu_24_1_3', name: '周明轩', className: '2024级1班' },
    ]),
    makeDemoGroup('grp_24_1_maker_2', '风车实验组', 'c_2024_1', '2024级1班', 'plan_24_1_maker', '科创社团分组', [
        { id: 'stu_24_1_4', name: '赵若涵', className: '2024级1班' },
        { id: 'stu_24_1_5', name: '吴嘉豪', className: '2024级1班' },
        { id: 'stu_24_1_6', name: '孙艺宁', className: '2024级1班' },
    ]),
];

const HOMOPHONE_GROUPS: readonly (readonly string[])[] = [
    ['张子同', '张子彤', '张志同', '张梓桐', '张子童'],
    ['林小杰', '林晓杰', '林小洁'],
    ['赵小美', '赵晓美', '赵小梅'],
    ['李小明', '李晓明'],
    ['张子轩', '张梓轩'],
];

export const normalizeIndicatorParts = (label: string): string[] => {
    const trimmed = label.trim();
    if (!trimmed) return [];
    const delimiter = trimmed.includes(' › ')
        ? /\s*›\s*/
        : trimmed.includes(' > ')
            ? /\s*>\s*/
            : trimmed.includes(' / ')
                ? /\s*\/\s*/
                : /-/;
    return trimmed.split(delimiter).map(part => part.trim()).filter(Boolean);
};

export const formatIndicatorPath = (parts: readonly string[]): string =>
    parts.map(part => part.trim()).filter(Boolean).join('-');

export const normalizeScoreValue = (value: number): number => {
    if (!Number.isFinite(value)) return 0;
    const rounded = Math.round(value * 100) / 100;
    return Object.is(rounded, -0) ? 0 : rounded;
};

export const formatScoreValue = (value: number): string => {
    const normalized = normalizeScoreValue(value);
    if (normalized === 0) return '0';
    return normalized > 0 ? `+${normalized}` : `${normalized}`;
};

export const MAX_RECORD_AUDIO_SECONDS = 60;

export const parseAudioDurationSeconds = (duration?: string): number => {
    if (!duration) return 6;
    const colonMatch = duration.match(/(\d+):(\d+)/);
    if (colonMatch) {
        const seconds = Number(colonMatch[1]) * 60 + Number(colonMatch[2]);
        return Math.min(MAX_RECORD_AUDIO_SECONDS, Math.max(1, seconds));
    }
    const numberMatch = duration.match(/(\d+)/);
    return Math.min(MAX_RECORD_AUDIO_SECONDS, Math.max(1, Number(numberMatch?.[1] ?? 6)));
};

export const formatAudioSeconds = (duration?: string): string =>
    `${parseAudioDurationSeconds(duration)}"`;

export const formatCompactCardTime = (time: string): string => {
    const match = time.trim().match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})/);
    if (!match) return time;
    return `${Number(match[2])}月${Number(match[3])}日 ${match[4]}`;
};

export const extractSubmissionDate = (time: string): string =>
    time.trim().split(/\s+/)[0] ?? '';

export const isBackdatedEvent = (submissionTime: string, occurredDate?: string): boolean => {
    if (!occurredDate) return false;
    const submissionDate = extractSubmissionDate(submissionTime);
    return Boolean(submissionDate && occurredDate !== submissionDate);
};

export const formatShortMonthDay = (dateStr: string): string => {
    const match = dateStr.trim().match(/^\d{4}-(\d{2}-\d{2})$/);
    return match ? match[1] : dateStr;
};

export const parseTargetDisplay = (
    target: RecordTarget,
    formatClassRef?: (value: string) => string,
): { primary: string; secondary?: string } => {
    const rawName = (formatClassRef ? formatClassRef(target.name) : target.name).trim();
    if (target.className) {
        const classLabel = (formatClassRef ? formatClassRef(target.className) : target.className).trim();
        return {
            primary: rawName.replace(/[（(][^）)]+[）)]$/, '').trim(),
            secondary: classLabel ? `(${classLabel})` : undefined,
        };
    }
    const match = rawName.match(/^([^（(]+?)\s*[（(]([^）)]+)[）)]$/);
    if (match) {
        return {
            primary: match[1].trim(),
            secondary: `(${match[2].trim()})`,
        };
    }
    return { primary: rawName };
};

export const formatTargetFullLabel = (
    target: RecordTarget,
    formatClassRef?: (value: string) => string,
): string => {
    const { primary, secondary } = parseTargetDisplay(target, formatClassRef);
    if (target.group) {
        const className = target.className && (formatClassRef ? formatClassRef(target.className) : target.className);
        return className ? `${target.name}（${className}）` : target.name;
    }
    return secondary ? `${primary}${secondary}` : primary;
};

export const getEventTotalScore = (event: Pick<TeacherRecordEvent, 'scores'>): number =>
    normalizeScoreValue(event.scores.reduce((sum, item) => sum + item.value, 0));

export const resolveEventTone = (
    event: Pick<TeacherRecordEvent, 'scores' | 'theme'>,
): 'positive' | 'negative' | 'neutral' => {
    if (event.scores.length > 0) {
        const total = getEventTotalScore(event);
        if (total < 0) return 'negative';
        if (total > 0) return 'positive';
        return 'neutral';
    }
    return event.theme ?? 'neutral';
};

/** 兼容读取：优先消费 events 拆分数组，旧单事件字段自动归一为 1 条事件。 */
export const getRecordEvents = (log: TeacherRecordLog): TeacherRecordEvent[] => {
    if (log.events) return log.events;
    const rawScores = log.scores && log.scores.length > 0
        ? log.scores
        : log.score
            ? [log.score]
            : [];
    const hasContent = Boolean(log.aiSummary) || rawScores.length > 0;
    if (!hasContent) return [];

    const scores: RecordScoreItem[] = rawScores.map((item, index) => ({
        id: `${log.id}_score_${index}`,
        label: item.label,
        value: item.value,
    }));
    const total = scores.reduce((sum, item) => sum + item.value, 0);
    const derivedTheme: TeacherRecordEvent['theme'] =
        total < 0 ? 'negative' : total > 0 ? 'positive' : (log.theme ?? 'neutral');

    return [{
        id: `${log.id}_evt_0`,
        occurredDate: log.rawDate || extractSubmissionDate(log.time),
        eventDescription: log.content,
        targets: log.students ?? [],
        scores,
        aiSummary: log.aiSummary ?? '',
        theme: derivedTheme,
    }];
};

/** 更新 events 后同步刷新旧单事件投影字段，保证外部调用方口径一致。 */
export const syncLogWithEvents = (
    log: TeacherRecordLog,
    events: TeacherRecordEvent[],
): TeacherRecordLog => {
    const hasMatchedEvents = events.some(event => event.targets.length > 0);
    const effectiveEvents = hasMatchedEvents
        ? events.filter(event => event.targets.length > 0)
        : events;
    const normalizedEvents = effectiveEvents.map(event => ({
        ...event,
        theme: resolveEventTone(event),
    }));
    const primaryEvent = normalizedEvents[0];
    const allTargets = normalizedEvents.flatMap(event => event.targets);
    const uniqueTargets = allTargets.filter(
        (target, index, list) => list.findIndex(other => other.id === target.id && other.name === target.name) === index,
    );
    const allScores = normalizedEvents.flatMap(event => event.scores.map(item => ({ label: item.label, value: item.value })));
    const totalScore = allScores.reduce((sum, item) => sum + item.value, 0);

    return {
        ...log,
        status: 'done',
        errorMessage: undefined,
        events: normalizedEvents,
        students: uniqueTargets,
        score: primaryEvent?.scores[0]
            ? { label: primaryEvent.scores[0].label, value: totalScore }
            : undefined,
        scores: allScores,
        aiSummary: primaryEvent?.aiSummary ?? log.aiSummary,
        rawDate: primaryEvent?.occurredDate ?? log.rawDate,
        theme: primaryEvent ? resolveEventTone(primaryEvent) : 'neutral',
    };
};

export const getIndicatorTreePaths = (
    scope: TeacherIndicatorScope,
    extraPaths: readonly string[] = [],
): Array<[string, string, string]> => {
    const catalog = teacherIndicatorCatalogs[scope];
    const paths: Array<[string, string, string]> = [];
    const seen = new Set<string>();

    const pushPath = (parts: readonly string[]) => {
        if (parts.length < 3) return;
        const tuple: [string, string, string] = [parts[0], parts[1], parts[2]];
        const key = tuple.join('::');
        if (seen.has(key)) return;
        seen.add(key);
        paths.push(tuple);
    };

    for (const extra of extraPaths) {
        pushPath(normalizeIndicatorParts(extra));
    }

    for (const levelOne of catalog.levels) {
        for (const levelTwo of levelOne.children) {
            for (const levelThree of levelTwo.children) {
                pushPath([levelOne.name, levelTwo.name, levelThree.name]);
            }
        }
    }

    return paths;
};

export const getIndicatorCascadeOptions = (
    paths: ReadonlyArray<readonly [string, string, string]>,
    selectedPath: readonly [string, string, string],
): [string[], string[], string[]] => {
    const levelOneOptions = Array.from(new Set(paths.map(path => path[0])));
    const levelTwoOptions = Array.from(new Set(
        paths
            .filter(path => path[0] === selectedPath[0])
            .map(path => path[1]),
    ));
    const levelThreeOptions = Array.from(new Set(
        paths
            .filter(path => path[0] === selectedPath[0] && path[1] === selectedPath[1])
            .map(path => path[2]),
    ));
    return [levelOneOptions, levelTwoOptions, levelThreeOptions];
};

/** 语音同音字 / 同姓近音候选优先排序，用于 `[⇄]` 快捷换人抽屉。 */
export const rankSwapCandidates = (
    currentTarget: RecordTarget | null,
    pool: readonly RecordTarget[],
    query: string,
): { recommended: RecordTarget[]; others: RecordTarget[] } => {
    const keyword = query.trim().toLowerCase();
    const filtered = keyword
        ? pool.filter(item =>
            item.name.toLowerCase().includes(keyword) ||
            (item.className ?? '').toLowerCase().includes(keyword) ||
            (item.group?.planName ?? '').toLowerCase().includes(keyword),
        )
        : [...pool];

    if (!currentTarget) {
        return { recommended: [], others: filtered };
    }

    const currentPrimary = parseTargetDisplay(currentTarget).primary;
    const matchingGroup = HOMOPHONE_GROUPS.find(group => group.includes(currentPrimary));
    const surname = currentPrimary.charAt(0);

    const isRecommended = (candidate: RecordTarget) => {
        const candidatePrimary = parseTargetDisplay(candidate).primary;
        if (candidatePrimary === currentPrimary && candidate.className === currentTarget.className) {
            return false;
        }
        if (matchingGroup?.includes(candidatePrimary)) return true;
        if (surname && candidatePrimary.startsWith(surname) && candidatePrimary !== currentPrimary) return true;
        return false;
    };

    const recommended = filtered.filter(isRecommended);
    const recommendedKeys = new Set(recommended.map(item => `${item.id}:${item.name}:${item.className ?? ''}`));
    const others = filtered.filter(item => !recommendedKeys.has(`${item.id}:${item.name}:${item.className ?? ''}`));

    return { recommended, others };
};

export interface AiSwapRecommendation {
    target: RecordTarget;
    /** 整数匹配度百分比（1–99，不带小数） */
    matchPercent: number;
    alreadyInEvent: boolean;
}

export interface StudentClassGroup {
    className: string;
    students: RecordTarget[];
}

const getStableNameHash = (value: string): number => {
    let hash = 0;
    for (let index = 0; index < value.length; index += 1) {
        hash = (hash * 31 + value.charCodeAt(index)) % 997;
    }
    return hash;
};

const isSameRecordStudent = (left: RecordTarget, right: RecordTarget): boolean => {
    if (left.id === right.id) return true;
    const leftParsed = parseTargetDisplay(left);
    const rightParsed = parseTargetDisplay(right);
    return leftParsed.primary === rightParsed.primary
        && (leftParsed.secondary ?? '') === (rightParsed.secondary ?? '');
};

const zhCollator = typeof Intl !== 'undefined' && typeof Intl.Collator === 'function'
    ? new Intl.Collator('zh-CN')
    : null;

const getStudentDedupeKey = (target: RecordTarget): string => {
    const parsed = parseTargetDisplay(target);
    return `${parsed.primary}\u0000${parsed.secondary ?? ''}`;
};

/** O(N) 学生去重（按 id 及姓名+班级去重，避免大规模名册 O(N^2) 卡顿）。 */
export const dedupeStudentTargets = (list: readonly RecordTarget[]): RecordTarget[] => {
    const seenIds = new Set<string>();
    const seenLabels = new Set<string>();
    const result: RecordTarget[] = [];
    for (const item of list) {
        if (item.group) continue;
        if (seenIds.has(item.id)) continue;
        const labelKey = getStudentDedupeKey(item);
        if (seenLabels.has(labelKey)) continue;
        seenIds.add(item.id);
        seenLabels.add(labelKey);
        result.push(item);
    }
    return result;
};

/**
 * 为「替换学生」弹窗生成 AI 推荐 Top 10 高匹配学生：
 * - 排除当前被替换学生自身，避免占用推荐名额；
 * - 返回不含小数的整数匹配度百分比（如 97%、88%），并标注是否已在当前事件名单中。
 */
export const buildAiSwapRecommendations = ({
    currentTarget,
    pool,
    existingTargets = [],
    limit = 10,
}: {
    currentTarget: RecordTarget;
    pool: readonly RecordTarget[];
    existingTargets?: readonly RecordTarget[];
    limit?: number;
}): AiSwapRecommendation[] => {
    const currentParsed = parseTargetDisplay(currentTarget);
    const currentPrimary = currentParsed.primary;
    const currentClass = (currentTarget.className ?? currentParsed.secondary?.replace(/[()]/g, '') ?? '').trim();
    const currentLabelKey = `${currentPrimary}\u0000${currentParsed.secondary ?? ''}`;
    const homophoneGroup = HOMOPHONE_GROUPS.find(group => group.includes(currentPrimary));
    const currentSurname = currentPrimary.charAt(0);
    const currentChars = new Set(currentPrimary.split(''));

    const existingIds = new Set<string>();
    const existingLabelKeys = new Set<string>();
    for (const existing of existingTargets) {
        if (existing.group) continue;
        existingIds.add(existing.id);
        existingLabelKeys.add(getStudentDedupeKey(existing));
    }

    const seenIds = new Set<string>([currentTarget.id]);
    const seenLabels = new Set<string>([currentLabelKey]);
    const scored: Array<AiSwapRecommendation & { sameClass: boolean }> = [];

    for (const candidate of pool) {
        if (candidate.group || seenIds.has(candidate.id)) continue;
        const candidateParsed = parseTargetDisplay(candidate);
        const candidateLabelKey = `${candidateParsed.primary}\u0000${candidateParsed.secondary ?? ''}`;
        if (seenLabels.has(candidateLabelKey)) continue;
        seenIds.add(candidate.id);
        seenLabels.add(candidateLabelKey);

        const candidatePrimary = candidateParsed.primary;
        const candidateClass = (candidate.className ?? candidateParsed.secondary?.replace(/[()]/g, '') ?? '').trim();
        const sameClass = Boolean(currentClass && candidateClass && currentClass === candidateClass);
        const hashOffset = getStableNameHash(`${currentPrimary}:${candidatePrimary}:${candidateClass}`) % 5;

        let sharedCharCount = 0;
        for (const ch of candidatePrimary) {
            if (currentChars.has(ch)) sharedCharCount += 1;
        }

        let rawScore = 46 + (hashOffset * 2);
        if (homophoneGroup?.includes(candidatePrimary)) {
            const groupIndex = homophoneGroup.indexOf(candidatePrimary);
            rawScore = (sameClass ? 97 : 92) - Math.min(groupIndex * 3, 9);
        } else if (candidatePrimary === currentPrimary) {
            rawScore = 95;
        } else if (sharedCharCount >= 2) {
            rawScore = (sameClass ? 86 : 81) - (hashOffset % 3);
        } else if (currentSurname && candidatePrimary.startsWith(currentSurname)) {
            rawScore = (sameClass ? 78 : 68) - (hashOffset % 4);
        } else if (sameClass) {
            rawScore = 58 - hashOffset;
        }

        const matchPercent = Math.max(40, Math.min(99, Math.round(rawScore)));
        const alreadyInEvent = existingIds.has(candidate.id) || existingLabelKeys.has(candidateLabelKey);

        scored.push({
            target: candidate,
            matchPercent,
            alreadyInEvent,
            sameClass,
        });
    }

    scored.sort((left, right) => {
        if (right.matchPercent !== left.matchPercent) return right.matchPercent - left.matchPercent;
        if (left.sameClass !== right.sameClass) return left.sameClass ? -1 : 1;
        return zhCollator
            ? zhCollator.compare(left.target.name, right.target.name)
            : left.target.name.localeCompare(right.target.name);
    });

    return scored.slice(0, limit).map(({ target, matchPercent, alreadyInEvent }) => ({
        target,
        matchPercent,
        alreadyInEvent,
    }));
};

const CN_CLASS_NUMBER_MAP: Record<string, number> = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10,
};

const parseClassGradeAndNumber = (label: string): { gradeKey: string; classNum: number | null } => {
    const trimmed = label.trim();
    const yearMatch = trimmed.match(/(20\d{2})级/);
    const cnGradeMatch = trimmed.match(/([一二三四五六七八九]年级|高[一二三]|[大小中]班)/);
    const gradeKey = yearMatch ? `${yearMatch[1]}级` : cnGradeMatch ? cnGradeMatch[1] : '';

    const numMatch = trimmed.match(/(\d+)\s*班$/);
    if (numMatch) return { gradeKey, classNum: Number(numMatch[1]) };

    const cnNumMatch = trimmed.match(/(一|二|三|四|五|六|七|八|九|十)\s*班$/);
    if (cnNumMatch) return { gradeKey, classNum: CN_CLASS_NUMBER_MAP[cnNumMatch[1]] ?? null };

    return { gradeKey, classNum: null };
};

/** 替换班级 · AI 智能推荐（优先同年级相邻班号、同年号跨年级，用于语音误识快速纠偏）。 */
export const buildAiClassSwapRecommendations = ({
    currentTarget,
    pool,
    existingTargets = [],
    limit = 10,
}: {
    currentTarget: RecordTarget;
    pool: readonly RecordTarget[];
    existingTargets?: readonly RecordTarget[];
    limit?: number;
}): AiSwapRecommendation[] => {
    const currentLabel = currentTarget.name.trim();
    const currentMeta = parseClassGradeAndNumber(currentLabel);
    const existingIds = new Set(existingTargets.map(item => item.id));
    const existingNames = new Set(existingTargets.map(item => item.name.trim()));
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();

    const scored: Array<{
        target: RecordTarget;
        matchPercent: number;
        alreadyInEvent: boolean;
        sameGrade: boolean;
    }> = [];

    for (const candidate of pool) {
        const candidateLabel = candidate.name.trim();
        if (!candidateLabel) continue;
        if (candidate.id === currentTarget.id || candidateLabel === currentLabel) continue;
        if (seenIds.has(candidate.id) || seenNames.has(candidateLabel)) continue;
        seenIds.add(candidate.id);
        seenNames.add(candidateLabel);

        const candidateMeta = parseClassGradeAndNumber(candidateLabel);
        const sameGrade = Boolean(currentMeta.gradeKey && candidateMeta.gradeKey && currentMeta.gradeKey === candidateMeta.gradeKey);
        const sameClassNum = currentMeta.classNum !== null && candidateMeta.classNum === currentMeta.classNum;
        const hashOffset = getStableNameHash(`${currentLabel}:${candidateLabel}`) % 4;

        let rawScore = 46 + (hashOffset * 2);
        if (sameGrade && currentMeta.classNum !== null && candidateMeta.classNum !== null) {
            const diff = Math.abs(candidateMeta.classNum - currentMeta.classNum);
            if (diff === 1) rawScore = 92 - hashOffset;
            else if (diff === 2) rawScore = 84 - hashOffset;
            else rawScore = 75 - Math.min(diff, 6);
        } else if (sameClassNum) {
            rawScore = 82 - hashOffset;
        } else if (sameGrade) {
            rawScore = 74 - hashOffset;
        } else if (
            currentMeta.gradeKey
            && candidateMeta.gradeKey
            && /\d{4}级/.test(currentMeta.gradeKey)
            && /\d{4}级/.test(candidateMeta.gradeKey)
        ) {
            const yearDiff = Math.abs(parseInt(currentMeta.gradeKey, 10) - parseInt(candidateMeta.gradeKey, 10));
            rawScore = Math.max(48, 66 - yearDiff * 6 - hashOffset);
        }

        const matchPercent = Math.max(42, Math.min(97, Math.round(rawScore)));
        const alreadyInEvent = existingIds.has(candidate.id) || existingNames.has(candidateLabel);

        scored.push({
            target: candidate,
            matchPercent,
            alreadyInEvent,
            sameGrade,
        });
    }

    scored.sort((left, right) => {
        if (right.matchPercent !== left.matchPercent) return right.matchPercent - left.matchPercent;
        if (left.sameGrade !== right.sameGrade) return left.sameGrade ? -1 : 1;
        return zhCollator
            ? zhCollator.compare(left.target.name, right.target.name)
            : left.target.name.localeCompare(right.target.name);
    });

    return scored.slice(0, limit).map(({ target, matchPercent, alreadyInEvent }) => ({
        target,
        matchPercent,
        alreadyInEvent,
    }));
};

/** 按班级分组候选学生，并将原学生所在班级排在首位，便于「按班级选」直达。 */
export const groupStudentsByClass = (
    pool: readonly RecordTarget[],
    preferredClassName?: string,
    formatClassRef?: (value: string) => string,
): StudentClassGroup[] => {
    const classMap = new Map<string, RecordTarget[]>();
    const preferredLabel = preferredClassName
        ? (formatClassRef ? formatClassRef(preferredClassName) : preferredClassName).trim()
        : '';

    for (const candidate of pool) {
        if (candidate.group) continue;
        const parsed = parseTargetDisplay(candidate, formatClassRef);
        const classLabel = (
            candidate.className
                ? (formatClassRef ? formatClassRef(candidate.className) : candidate.className)
                : parsed.secondary?.replace(/[()]/g, '') ?? ''
        ).trim() || '未分班';
        const bucket = classMap.get(classLabel) ?? [];
        if (!bucket.some(existing => isSameRecordStudent(existing, candidate))) {
            bucket.push(candidate);
        }
        classMap.set(classLabel, bucket);
    }

    const groups: StudentClassGroup[] = Array.from(classMap.entries()).map(([className, students]) => ({
        className,
        students,
    }));

    groups.sort((left, right) => {
        if (preferredLabel) {
            if (left.className === preferredLabel && right.className !== preferredLabel) return -1;
            if (right.className === preferredLabel && left.className !== preferredLabel) return 1;
        }
        return left.className.localeCompare(right.className, 'zh-CN');
    });

    return groups;
};

const NEGATIVE_KEYWORDS = /欺负|殴打|打架|违纪|没有|未佩戴|不整齐|不规范|追逐|打闹|迟到|垃圾|扣分|讲话|吵闹/;
const POSITIVE_KEYWORDS = /劝阻|安慰|表扬|积极|主动|整齐|规范|获奖|二等奖|一等奖|干净|整洁|帮助|认真|点赞|改良|创新|演示|实验|电路|编程/;

/** 模拟 AI 语音转写后的校园语境文字纠偏（如“班机政界”→“班级整洁”）并规整句末标点 */
export const refineCampusEventDescription = (raw: string): string => {
    const normalized = raw
        .trim()
        .replace(/班机政界/g, '班级整洁')
        .replace(/哄领巾/g, '红领巾')
        .replace(/做操不政齐/g, '做操不整齐')
        .replace(/^[，,；;。、\s]+|[，,；;。\s]+$/g, '');
    if (!normalized) return '';
    return /[。！？!?]$/.test(normalized) ? normalized : `${normalized}。`;
};

const inferStudentScoresAndSummary = (
    idPrefix: string,
    description: string,
    isNegative: boolean,
): { scores: RecordScoreItem[]; aiSummary: string } => {
    if (isNegative) {
        if (/迟到|早退/.test(description) && /讲话|打闹|违纪/.test(description)) {
            return {
                scores: [
                    { id: `${idPrefix}_s_0`, label: '崇德-文明守纪-遵守纪律', value: -2 },
                    { id: `${idPrefix}_s_1`, label: '求知-专注有序-课堂专注', value: -1 },
                ],
                aiSummary: '违反考勤与课堂秩序要求，需端正学习态度并及时改正。',
            };
        }
        return {
            scores: [{ id: `${idPrefix}_s_0`, label: '崇德-文明守纪-遵守纪律', value: -2 }],
            aiSummary: '该行为影响了校园或课堂秩序，望认真反思并及时改正。',
        };
    }

    if (/电路|实验|编程|发明|创新|科学|探究|改良|装置|竞赛|巧思/.test(description)) {
        return {
            scores: [
                { id: `${idPrefix}_s_0`, label: '求知-学科评价-科学学科', value: 2 },
                { id: `${idPrefix}_s_1`, label: '乐创-善思乐创-思创实践', value: 2 },
            ],
            aiSummary: '善于钻研学科知识并动手创新实践，展现出优秀的探究与创造素养！',
        };
    }

    if (/大扫除|劳动|卫生|整洁|桌椅/.test(description)) {
        return {
            scores: [
                { id: `${idPrefix}_s_0`, label: '崇德-责任担当-集体劳动', value: 2 },
                { id: `${idPrefix}_s_1`, label: '躬行-劳动习惯-环境维护', value: 1 },
            ],
            aiSummary: '积极投身集体劳动与环境维护，体现出良好的责任感与劳动习惯。',
        };
    }

    if (/发言|数学|语文|英语|课堂|思考/.test(description)) {
        return {
            scores: [{ id: `${idPrefix}_s_0`, label: '求知-专注有序-课堂专注', value: 2 }],
            aiSummary: '课堂上专注思考、积极互动，展现出良好的求知习惯。',
        };
    }

    return {
        scores: [{ id: `${idPrefix}_s_0`, label: '崇德-文明礼仪-文明礼貌', value: 2 }],
        aiSummary: '表现主动积极，展现出良好的品格与集体意识，值得点赞表扬。',
    };
};

/** 单独重新分析某一个已拆分的子事件（仅更新当前子事件，不影响同卡其他子事件） */
export const buildDemoSingleEventAnalysis = ({
    event,
    descriptionText,
    scope,
    classes,
    studentPool = RECORD_DEMO_STUDENT_POOL,
    groupMemberPool = studentPool,
    availableGroups = [],
}: {
    event: TeacherRecordEvent;
    descriptionText: string;
    scope: 'student' | 'class';
    classes: ClassInfo[];
    studentPool?: readonly RecordTarget[];
    groupMemberPool?: readonly RecordTarget[];
    availableGroups?: readonly RecordTarget[];
}): TeacherRecordEvent => {
    const refined = refineCampusEventDescription(descriptionText || event.eventDescription || event.aiSummary);
    const sourceText = refined || '表现积极。';

    if (scope === 'class') {
        const single = buildClassRecordDemoAnalysis(sourceText, classes);
        return {
            ...event,
            eventDescription: sourceText,
            targets: single.students.length > 0 ? single.students : event.targets,
            scores: [{
                id: `${event.id}_ra_${Date.now()}`,
                label: single.score.label,
                value: single.score.value,
            }],
            aiSummary: single.aiSummary,
            theme: single.theme,
            reanalyzing: false,
        };
    }

    const groupTargets = [...new Map(
        [...availableGroups, ...event.targets].filter(target => target.group).map(target => [target.id, target]),
    ).values()];
    const matchedGroups = groupTargets.filter(target => sourceText.includes(target.name));
    const matchedStudents = [...new Map([...studentPool, ...groupMemberPool].map(student => [student.id, student])).values()]
        .filter(student => {
            const name = parseTargetDisplay(student).primary;
            return name.length >= 2 && sourceText.includes(name);
        });

    const nextTargets = matchedGroups.length > 0
        ? matchedGroups
        : matchedStudents.length > 0
            ? matchedStudents
            : event.targets;

    const isNegative = NEGATIVE_KEYWORDS.test(sourceText) && !POSITIVE_KEYWORDS.test(sourceText);
    const { scores, aiSummary } = inferStudentScoresAndSummary(`${event.id}_ra`, sourceText, isNegative);

    return {
        ...event,
        eventDescription: sourceText,
        targets: nextTargets,
        scores,
        aiSummary,
        theme: isNegative ? 'negative' : 'positive',
        reanalyzing: false,
    };
};

const MEANINGLESS_SHORT_RE = /^(测试|测试一下|试试|试一下|你好|您好|嗯+|啊+|哦+|哈+|呵呵|好的|收到|ok|test)$/i;

/**
 * 录入提交前的前端格式拦截（0 Token）：
 * 拦截纯数字（如 441234131）、纯符号/空白、过短文本与无意义短词，
 * 避免生成垃圾记录卡与无效的“重新分析/手动补录”按钮。
 */
export const validateRecordSubmissionText = (
    text: string,
    options?: { hasPhotos?: boolean; type?: LogType },
): { ok: true } | { ok: false; message: string } => {
    if (options?.hasPhotos || options?.type === 'file') {
        return { ok: true };
    }
    const trimmed = text.trim();
    if (!trimmed) {
        return {
            ok: false,
            message: options?.type === 'voice'
                ? '没听清，请靠近麦克风重新说一遍'
                : '请输入包含学生和具体表现的完整内容',
        };
    }
    const cleaned = refineCampusEventDescription(trimmed);
    const isInvalidFormat =
        !cleaned
        || cleaned.length < 2
        || /^[\d\s.,，。!?！？\-_+=/\\:;'"()（）【】\[\]~`@#$%^&*]+$/.test(cleaned);
    if (isInvalidFormat) {
        return {
            ok: false,
            message: options?.type === 'voice'
                ? '没听清，请靠近麦克风重新说一遍'
                : '请输入包含学生和具体表现的完整内容',
        };
    }
    const strippedForMeaningless = cleaned.replace(/^[\s.,，。!?！？\-_+=/\\:;'"()（）【】\[\]]+|[\s.,，。!?！？\-_+=/\\:;'"()（）【】\[\]]+$/g, '');
    if (options?.type !== 'voice' && MEANINGLESS_SHORT_RE.test(strippedForMeaningless)) {
        return {
            ok: false,
            message: '请输入包含学生和具体表现的完整内容',
        };
    }
    return { ok: true };
};

/** 演示用智能分析器：先校验语义完整，再找对象（找不到对象即中止不跑指标与评语以省 Token），找到对象必出指标与评语。 */
export const buildDemoRecordEvents = ({
    logId,
    text,
    scope,
    dateStr,
    classes,
    studentPool = RECORD_DEMO_STUDENT_POOL,
    groupMemberPool = studentPool,
    availableGroups = [],
    preferredTargets,
    retainSelectedGroups = false,
}: {
    logId: string;
    text: string;
    scope: 'student' | 'class';
    dateStr: string;
    classes: ClassInfo[];
    studentPool?: readonly RecordTarget[];
    groupMemberPool?: readonly RecordTarget[];
    preferredTargets?: RecordTarget[];
    availableGroups?: readonly RecordTarget[];
    retainSelectedGroups?: boolean;
}): { status: 'done' | 'failed'; failureKind?: RecordFailureKind; events: TeacherRecordEvent[]; errorMessage?: string } => {
    const cleaned = refineCampusEventDescription(text);
    const strippedForMeaningless = cleaned.replace(/^[\s.,，。!?！？\-_+=/\\:;'"()（）【】\[\]]+|[\s.,，。!?！？\-_+=/\\:;'"()（）【】\[\]]+$/g, '');
    if (
        !cleaned
        || cleaned.length < 2
        || /^[\d\s.,，。!?！？\-_+=/\\]+$/.test(cleaned)
        || MEANINGLESS_SHORT_RE.test(strippedForMeaningless)
    ) {
        return {
            status: 'failed',
            failureKind: 'incomplete',
            events: [],
            errorMessage: '缺少评价对象或具体表现，请核对后重试',
        };
    }

    if (scope === 'class') {
        const clauses = text.split(/[；;。]/).map(item => refineCampusEventDescription(item)).filter(Boolean);
        if (clauses.length >= 2) {
            const events = clauses.slice(0, 3).map((clause, index) => {
                const analysis = buildClassRecordDemoAnalysis(clause, classes);
                const scoreItem = {
                    id: `${logId}_cls_${index}_0`,
                    label: analysis.score.label,
                    value: analysis.score.value,
                };
                return {
                    id: `${logId}_evt_${index}`,
                    occurredDate: dateStr,
                    eventDescription: clause,
                    targets: analysis.students,
                    scores: [scoreItem],
                    aiSummary: analysis.aiSummary,
                    theme: analysis.theme,
                } satisfies TeacherRecordEvent;
            }).filter(event => event.targets.length > 0);
            if (!events.length) {
                return {
                    status: 'failed',
                    failureKind: 'unmatched',
                    events: [],
                    errorMessage: '未找到对应班级，请核对后重试',
                };
            }
            return { status: 'done', events };
        }
        const single = buildClassRecordDemoAnalysis(cleaned, classes);
        const classTargets = preferredTargets?.length ? preferredTargets : single.students;
        if (!classTargets.length) {
            return {
                status: 'failed',
                failureKind: 'unmatched',
                events: [],
                errorMessage: '未找到对应班级，请核对后重试',
            };
        }
        return {
            status: 'done',
            events: [{
                id: `${logId}_evt_0`,
                occurredDate: dateStr,
                eventDescription: cleaned,
                targets: classTargets,
                scores: [{
                    id: `${logId}_cls_0`,
                    label: single.score.label,
                    value: single.score.value,
                }],
                aiSummary: single.aiSummary,
                theme: single.theme,
            }],
        };
    }

    // 学生记录模式：检测是否包含多个独立行为子句（例如一句里同时有扣分和表扬）
    const hasBothPolarities = NEGATIVE_KEYWORDS.test(cleaned) && POSITIVE_KEYWORDS.test(cleaned);
    const groupTargets = [...new Map([...availableGroups, ...(preferredTargets ?? [])].filter(target => target.group).map(target => [target.id, target])).values()];
    const findStudents = (clause: string) => [...new Map([...studentPool, ...groupMemberPool].map(student => [student.id, student])).values()].filter(student => {
        const name = parseTargetDisplay(student).primary;
        return name.length >= 2 && clause.includes(name);
    });
    const resolveTargets = (clause: string): RecordTarget[] | undefined => {
        const namedGroups = groupTargets.filter(target => clause.includes(target.name));
        if (!namedGroups.length) {
            const students = findStudents(clause);
            const selected = preferredTargets?.filter(target => retainSelectedGroups || !target.group);
            return students.length ? students : selected?.length ? selected : undefined;
        }
        const results = namedGroups.filter(target => {
            const sameName = namedGroups.filter(candidate => candidate.name === target.name);
            return sameName.length === 1 || (preferredTargets ?? []).some(candidate => candidate.id === target.id);
        }).flatMap(target => {
            const description = clause.replaceAll(target.name, '，');
            const members = target.group?.members ?? groupMemberPool.filter(student => target.group?.memberIds.includes(student.id));
            return resolveGroupMemberSubset(description, members) ?? [target];
        });
        return [...new Map(results.map(target => [target.id, target])).values()];
    };

    if (hasBothPolarities) {
        const segments = text.split(/[，,；;。]/).map(item => item.trim()).filter(Boolean);
        const negativeRaw = segments.filter(seg => NEGATIVE_KEYWORDS.test(seg)).join('，') || cleaned;
        const positiveRaw = segments.filter(seg => POSITIVE_KEYWORDS.test(seg) && !NEGATIVE_KEYWORDS.test(seg)).join('，') || cleaned;
        const negativeDesc = refineCampusEventDescription(negativeRaw);
        const positiveDesc = refineCampusEventDescription(positiveRaw);
        const negTarget = resolveTargets(negativeDesc) ?? [];
        const posTarget = resolveTargets(positiveDesc) ?? [];

        // 业务铁律：只要有 ≥1 个事件识别成功，整条录入即视为成功并仅保留成功事件；绝不出现同卡半成功半报错
        const validEvents: TeacherRecordEvent[] = [];
        if (negTarget.length > 0) {
            validEvents.push({
                id: `${logId}_evt_0`,
                occurredDate: dateStr,
                eventDescription: negativeDesc,
                targets: negTarget,
                scores: [{ id: `${logId}_s_0`, label: '崇德-文明守纪-遵守纪律', value: -2 }],
                aiSummary: `在「${negativeRaw}」中违反了校园纪律，需及时反思并改正行为。`,
                theme: 'negative',
            });
        }
        if (posTarget.length > 0) {
            const posResult = inferStudentScoresAndSummary(`${logId}_pos`, positiveDesc, false);
            validEvents.push({
                id: `${logId}_evt_${validEvents.length}`,
                occurredDate: dateStr,
                eventDescription: positiveDesc,
                targets: posTarget,
                scores: posResult.scores.length > 1
                    ? posResult.scores
                    : [{ id: `${logId}_s_1`, label: '崇德-品格涵养-友善交往', value: 2 }],
                aiSummary: `在「${positiveRaw}」中主动关怀同伴、传递正向能量，值得表扬。`,
                theme: 'positive',
            });
        }

        if (!validEvents.length) {
            return {
                status: 'failed',
                failureKind: 'unmatched',
                events: [],
                errorMessage: '未在花名册中找到对应学生，请核对后重试',
            };
        }

        return {
            status: 'done',
            events: validEvents,
        };
    }

    const isNegative = NEGATIVE_KEYWORDS.test(cleaned) && !POSITIVE_KEYWORDS.test(cleaned);
    const targets = resolveTargets(cleaned) ?? (/全班|全体/.test(cleaned) ? studentPool.slice(0, 12) : []);
    if (!targets.length) {
        // 整条录入未识别出任何有效对象：立即中止后续指标匹配与评语生成（省 Token），归入整卡级未匹配失败态
        return {
            status: 'failed',
            failureKind: 'unmatched',
            events: [],
            errorMessage: '未在花名册中找到对应学生，请核对后重试',
        };
    }
    const { scores, aiSummary } = inferStudentScoresAndSummary(logId, cleaned, isNegative);

    return {
        status: 'done',
        events: [{
            id: `${logId}_evt_0`,
            occurredDate: dateStr,
            eventDescription: cleaned,
            targets,
            scores,
            aiSummary,
            theme: isNegative ? 'negative' : 'positive',
        }],
    };
};

const buildClassInitialLogs = (): TeacherRecordLog[] => {
    const multiClassEventLog: TeacherRecordLog = syncLogWithEvents({
        id: 'class_rec_multi_001',
        type: 'voice',
        status: 'done',
        time: '2026-11-30 08:35',
        content: '2025级一班早操期间队伍整齐动作规范；2023级三班红领巾佩戴不全，有三位同学未佩戴。',
        audioDuration: '9s',
        scope: 'class',
    }, [
        {
            id: 'class_rec_multi_001_evt_0',
            occurredDate: '2026-11-30',
            eventDescription: '2025级一班早操期间队伍整齐，动作标准规范。',
            targets: [{ id: 'c_2025_1', name: '2025级一班' }],
            scores: [{ id: 'c_m_s1', label: '健体班级-早操体锻-做操规范', value: 2 }],
            aiSummary: '早操体锻精神面貌饱满、队列整齐，动作标准规范。',
            theme: 'positive',
        },
        {
            id: 'class_rec_multi_001_evt_1',
            occurredDate: '2026-11-30',
            eventDescription: '2023级三班红领巾佩戴不全，检查发现有三位同学未佩戴。',
            targets: [{ id: 'c_2023_3', name: '2023级三班' }],
            scores: [{ id: 'c_m_s2', label: '诗意中队-少先队礼仪-佩戴规范', value: -1 }],
            aiSummary: '少先队礼仪检查中有三位同学未规范佩戴红领巾，需加强晨检提醒。',
            theme: 'negative',
        },
    ]);

    const legacyClassLogs = (MOCK_CLASS_RECORD_LOGS as TeacherRecordLog[])
        .slice(2)
        .map(log => syncLogWithEvents(log, getRecordEvents(log)));

    const fileRecordLog: TeacherRecordLog = {
        id: 'rec_f1',
        type: 'file',
        status: 'done',
        time: '2026-11-26 13:59',
        content: '体育综合素质评价表三年级体育.xlsx',
        aiSummary: '这份文档是“2025-2026学年上学期”三年级体育学科期末成绩，涉及 5 个班共计 200 名学生，涵盖学习态度、课后锻炼、健康知识与体能维度。',
        theme: 'neutral',
        scope: 'class',
    };

    return [multiClassEventLog, ...legacyClassLogs, fileRecordLog];
};

const buildStudentInitialLogs = (): TeacherRecordLog[] => {
    // 1. 一次评价自动拆分多事件（还原线上真实场景，并保留语音同音字「张子彤→张子同」快捷换人演示）
    const multiEventLog = syncLogWithEvents({
        id: 'rec_s_multi_1',
        type: 'voice',
        status: 'done',
        time: '2026-11-30 09:21',
        content: '赵小美下课的时候欺负同学殴打了李小明，张子彤看见后进行了劝阻，并安慰李小明。',
        audioDuration: '3s',
        scope: 'student',
    }, [
        {
            id: 'rec_s_multi_1_evt_0',
            occurredDate: '2026-11-30',
            eventDescription: '赵小美下课欺负同学，殴打了李小明。',
            targets: [{ id: 'stu_zxm', name: '赵小美', className: '小2026级1班' }],
            scores: [{ id: 'ms1', label: '德育-文明守纪-遵守纪律', value: -2 }],
            aiSummary: '你下课殴打同学行为恶劣，需深刻反省并改正。',
            theme: 'negative',
        },
        {
            id: 'rec_s_multi_1_evt_1',
            occurredDate: '2026-11-30',
            eventDescription: '张子彤看见同学被欺负后主动上前劝阻，并安慰李小明。',
            targets: [{ id: 'stu_zzt_same', name: '张子同', className: '小2025级2班' }],
            scores: [{ id: 'ms2', label: '德育-守正求是-守正修身', value: 2 }],
            aiSummary: '你看见同学被欺负主动劝阻并安慰，这份正义与温暖值得点赞。',
            theme: 'positive',
        },
    ]);

    // 2. 多学生 + 双指标 + 跨天补录（补录标签 + 默认展示 2 名学生 + 可点 +N人）
    const classWideStudents: RecordTarget[] = [
        { id: 's2', name: '林小杰', className: '2025级1班' },
        { id: 's3', name: '赵小美', className: '2025级1班' },
        { id: 's4', name: '王一鸣', className: '2025级1班' },
        { id: 's5', name: '周雨晴', className: '2025级1班' },
        { id: 's6', name: '陈子涵', className: '2025级1班' },
        { id: 's7', name: '刘浩然', className: '2025级1班' },
        { id: 's8', name: '黄思思', className: '2025级1班' },
        { id: 's9', name: '何嘉乐', className: '2025级1班' },
        { id: 's10', name: '唐心怡', className: '2025级1班' },
        { id: 's11', name: '马宇航', className: '2025级1班' },
        { id: 's12', name: '宋佳宁', className: '2025级1班' },
        { id: 's13', name: '冯子墨', className: '2025级1班' },
        { id: 's14', name: '罗诗涵', className: '2025级1班' },
        { id: 's15', name: '邓博文', className: '2025级1班' },
        { id: 's16', name: '高若曦', className: '2025级1班' },
        { id: 's17', name: '谢一诺', className: '2025级1班' },
        { id: 's18', name: '蒋明轩', className: '2025级1班' },
        { id: 's19', name: '曹艺菲', className: '2025级1班' },
        { id: 's20', name: '彭俊熙', className: '2025级1班' },
        { id: 's21', name: '叶梓萱', className: '2025级1班' },
        { id: 's22', name: '余昊天', className: '2025级1班' },
        { id: 's23', name: '潘思源', className: '2025级1班' },
        { id: 's24', name: '钟雅琪', className: '2025级1班' },
        { id: 's25', name: '戴睿哲', className: '2025级1班' },
        { id: 's26', name: '袁欣怡', className: '2025级1班' },
        { id: 's27', name: '夏知远', className: '2025级1班' },
        { id: 's28', name: '许梦瑶', className: '2025级1班' },
        { id: 's29', name: '邱泽宇', className: '2025级1班' },
        { id: 's30', name: '魏思齐', className: '2025级1班' },
        { id: 's31', name: '曾沐阳', className: '2025级1班' },
        { id: 's32', name: '苏语桐', className: '2025级1班' },
        { id: 's33', name: '卢嘉懿', className: '2025级1班' },
        { id: 's34', name: '丁睿轩', className: '2025级1班' },
        { id: 's35', name: '乔芷晴', className: '2025级1班' },
        { id: 's36', name: '韩子昂', className: '2025级1班' },
        { id: 's37', name: '程若琳', className: '2025级1班' },
        { id: 's38', name: '田宇辰', className: '2025级1班' },
        { id: 's39', name: '傅安然', className: '2025级1班' },
        { id: 's40', name: '顾星辰', className: '2025级1班' },
    ];

    const multiStudentLog = syncLogWithEvents({
        id: 'rec_s1',
        type: 'voice',
        status: 'done',
        time: '2026-11-29 14:55',
        content: '2025级1班全体同学昨天下午积极参加大扫除，分工明确，教室焕然一新。',
        audioDuration: '12s',
        scope: 'student',
    }, [
        {
            id: 'rec_s1_evt_0',
            occurredDate: '2026-11-28',
            eventDescription: '2025级1班全体同学昨天下午积极参加大扫除，分工明确，班级整洁焕然一新。',
            targets: classWideStudents,
            scores: [
                { id: 's1_sc1', label: '崇德-责任担当-集体劳动', value: 2 },
                { id: 's1_sc2', label: '躬行-劳动习惯-环境维护', value: 1 },
            ],
            aiSummary: '全体同学积极参与劳动，体现出良好的集体意识和责任感。',
            theme: 'positive',
        },
    ]);

    // 3. 单事件同时匹配「求知 + 乐创」多个跨维度指标加分 + 附带事件配图示例
    const singleTextLog = syncLogWithEvents({
        id: 'rec_s2',
        type: 'text',
        status: 'done',
        time: '2026-11-29 16:12',
        content: '张子轩在科学实验课独立改良串联电路装置，并获得青少年科技创新赛二等奖。',
        scope: 'student',
    }, [
        {
            id: 'rec_s2_evt_0',
            occurredDate: '2026-11-29',
            eventDescription: '张子轩在科学实验课独立改良串联电路装置，并获得青少年科技创新赛二等奖。',
            targets: [{ id: 'stu_zzx', name: '张子轩', className: '2025级1班' }],
            scores: [
                { id: 's2_sc1', label: '求知-学科评价-科学学科', value: 2 },
                { id: 's2_sc2', label: '乐创-善思乐创-思创实践', value: 2 },
            ],
            aiSummary: '善于钻研科学原理并动手改良实验装置，兼具求知探索与创新实践精神！',
            theme: 'positive',
            tagIds: ['tag_typical_event', 'tag_growth_highlight'],
            photos: [
                {
                    id: 'proof_award_1',
                    url: ASSETS.HIGHLIGHT_DEFAULTS['award-certificate-default'],
                    label: '获奖证书',
                },
            ],
        },
    ]);

    // 4. 评价小组与学生（双排：小组 + 学生，支持演示同步计入 / 仅给小组）
    const groupDemoMembers: RecordTarget[] = [
        { id: 'stu_zzx', name: '张子轩', className: '2025级1班' },
        { id: 'stu_lxj', name: '林小杰', className: '2025级1班' },
        { id: 's5', name: '周雨晴', className: '2025级1班' },
        { id: 's6', name: '陈子涵', className: '2025级1班' },
    ];
    const groupEvalLog = syncLogWithEvents({
        id: 'rec_s_group_1',
        type: 'voice',
        status: 'done',
        time: '2026-11-28 15:40',
        content: '下午科学实验课上，第一探索小组的几位同学独立改良了串联电路演示装置，组内分工非常默契，上台演示讲解也很清晰，这次小组和组内同学都加分表扬。',
        audioDuration: '6s',
        scope: 'student',
    }, [
        {
            id: 'rec_s_group_1_evt_0',
            occurredDate: '2026-11-28',
            eventDescription: '第一探索小组合作改良串联电路装置，小组和成员均加分。',
            targetKind: 'group',
            targets: [
                {
                    id: 'grp_explore_1',
                    name: '第一探索小组',
                    className: '2025级1班',
                    group: {
                        classId: 'c_2025_1',
                        planId: 'plan_science',
                        planName: '科学实验分组',
                        memberIds: groupDemoMembers.map(member => member.id),
                        members: groupDemoMembers,
                    },
                },
            ],
            studentTargets: groupDemoMembers,
            scores: [
                { id: 'g1_sc1', label: '求知-学科评价-科学学科', value: 2 },
                { id: 'g1_sc2', label: '乐创-善思乐创-思创实践', value: 2 },
            ],
            aiSummary: '小组成员合作改良电路装置，展现出色的求知探索与创新实践能力。',
            theme: 'positive',
        },
    ]);

    // 5. 仅评价小组（不同步计入学生个人，展示「未同步计入学生个人」状态 + 课堂配图）
    const groupOnlyMembers: RecordTarget[] = [
        { id: 's4', name: '王一鸣', className: '2025级1班' },
        { id: 's7', name: '刘浩然', className: '2025级1班' },
        { id: 's8', name: '黄思思', className: '2025级1班' },
        { id: 's9', name: '何嘉乐', className: '2025级1班' },
    ];
    const groupOnlyLog = syncLogWithEvents({
        id: 'rec_s_group_2',
        type: 'text',
        status: 'done',
        time: '2026-11-28 11:15',
        content: '语文小组合作探究课上，阳光跃进组全员准备充分，板书梳理清晰，展示逻辑完整，仅给小组加分鼓励。',
        scope: 'student',
    }, [
        {
            id: 'rec_s_group_2_evt_0',
            occurredDate: '2026-11-28',
            eventDescription: '阳光跃进组在语文合作探究课上准备充分、展示清晰，仅计入小组积分。',
            targetKind: 'group',
            targets: [
                {
                    id: 'grp_sunshine_2',
                    name: '阳光跃进组',
                    className: '2025级1班',
                    group: {
                        classId: 'c_2025_1',
                        planId: 'plan_chinese_discuss',
                        planName: '语文合作分组',
                        memberIds: groupOnlyMembers.map(member => member.id),
                        members: groupOnlyMembers,
                    },
                },
            ],
            studentTargets: [],
            scores: [
                { id: 'g2_sc1', label: '求知-学科评价-语文学科', value: 2 },
            ],
            aiSummary: '小组合作探究条理清晰、表达完整，团队协作表现亮眼。',
            theme: 'positive',
            photos: [
                {
                    id: 'proof_group_classroom_1',
                    url: ASSETS.HIGHLIGHT_DEFAULTS['daily-classroom-thinking'],
                    label: '课堂表现',
                },
            ],
        },
    ]);

    // 6. 同时评价多个小组 + 同步计入成员（多成员触发「等共6名学生」折叠入口）
    const morningGroupMembers: RecordTarget[] = [
        { id: 's10', name: '唐心怡', className: '2025级1班' },
        { id: 's11', name: '马宇航', className: '2025级1班' },
        { id: 's12', name: '宋佳宁', className: '2025级1班' },
    ];
    const starGroupMembers: RecordTarget[] = [
        { id: 's13', name: '冯子墨', className: '2025级1班' },
        { id: 's14', name: '罗诗涵', className: '2025级1班' },
        { id: 's15', name: '邓博文', className: '2025级1班' },
    ];
    const multiGroupLog = syncLogWithEvents({
        id: 'rec_s_group_3',
        type: 'voice',
        status: 'done',
        time: '2026-11-27 08:25',
        content: '今天晨读课，朝阳晨读组和星光朗诵组声音洪亮、节奏整齐，领读配合非常默契，两个小组和成员都表扬加分。',
        audioDuration: '7s',
        scope: 'student',
    }, [
        {
            id: 'rec_s_group_3_evt_0',
            occurredDate: '2026-11-27',
            eventDescription: '朝阳晨读组和星光朗诵组晨读声音洪亮、节奏整齐，小组及成员均加分。',
            targetKind: 'group',
            targets: [
                {
                    id: 'grp_morning_3',
                    name: '朝阳晨读组',
                    className: '2025级1班',
                    group: {
                        classId: 'c_2025_1',
                        planId: 'plan_reading',
                        planName: '晨读朗诵分组',
                        memberIds: morningGroupMembers.map(member => member.id),
                        members: morningGroupMembers,
                    },
                },
                {
                    id: 'grp_star_4',
                    name: '星光朗诵组',
                    className: '2025级1班',
                    group: {
                        classId: 'c_2025_1',
                        planId: 'plan_reading',
                        planName: '晨读朗诵分组',
                        memberIds: starGroupMembers.map(member => member.id),
                        members: starGroupMembers,
                    },
                },
            ],
            studentTargets: [...morningGroupMembers, ...starGroupMembers],
            scores: [
                { id: 'g3_sc1', label: '求知-学习习惯-课前诵读', value: 2 },
            ],
            aiSummary: '晨读声音洪亮饱满、领读配合默契，为全班营造了良好的学习氛围。',
            theme: 'positive',
        },
    ]);

    // 7. 小组待改进（负向扣分 + 同步计入 3 名组员，展示行内学生展示与快改）
    const dutyGroupMembers: RecordTarget[] = [
        { id: 's16', name: '高若曦', className: '2025级1班' },
        { id: 's17', name: '谢一诺', className: '2025级1班' },
        { id: 's18', name: '蒋明轩', className: '2025级1班' },
    ];
    const groupNegativeLog = syncLogWithEvents({
        id: 'rec_s_group_4',
        type: 'voice',
        status: 'done',
        time: '2026-11-26 17:10',
        content: '放学值日检查时，第三值日小组忘记清空教室后排垃圾桶，黑板槽也没有擦干净，扣1分提醒下次认真收尾。',
        audioDuration: '5s',
        scope: 'student',
    }, [
        {
            id: 'rec_s_group_4_evt_0',
            occurredDate: '2026-11-26',
            eventDescription: '第三值日小组放学值日未清空后排垃圾桶且黑板槽未清理，需提醒改进。',
            targetKind: 'group',
            targets: [
                {
                    id: 'grp_duty_3',
                    name: '第三值日小组',
                    className: '2025级1班',
                    group: {
                        classId: 'c_2025_1',
                        planId: 'plan_duty',
                        planName: '班级值日分组',
                        memberIds: dutyGroupMembers.map(member => member.id),
                        members: dutyGroupMembers,
                    },
                },
            ],
            studentTargets: dutyGroupMembers,
            scores: [
                { id: 'g4_sc1', label: '躬行-劳动习惯-环境维护', value: -1 },
            ],
            aiSummary: '放学值日收尾不够细致，希望下次按分工逐项检查，把教室整理干净。',
            theme: 'negative',
        },
    ]);

    return [multiEventLog, multiStudentLog, singleTextLog, groupEvalLog, groupOnlyLog, multiGroupLog, groupNegativeLog];
};

export const INITIAL_TEACHER_RECORD_LOGS: TeacherRecordLog[] = [
    ...buildStudentInitialLogs(),
    ...buildClassInitialLogs(),
];
