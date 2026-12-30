import assert from 'node:assert/strict';
import test from 'node:test';
import {
    collectFilterableRecordTags,
    createDefaultSchoolRecordTagConfig,
    getEnabledRecordTags,
    isDuplicateTagName,
    matchMentionedRecordTag,
    moveRecordTagOrder,
    resolveRecordTags,
    toggleRecordTagId,
} from './recordTags.ts';
import {
    loadSchoolRecordTagConfig,
    resetSchoolRecordTagConfigForTest,
    saveSchoolRecordTagConfig,
} from './recordTagStore.ts';
import { buildTaggedStudentCoverageRows, sortStudentCoverageRows } from '../mobile-app/domain/classStudentCoverage.ts';
import {
    buildHeadteacherRecordTagAnswer,
    buildPrincipalRecordTagAnswer,
    isRecordTagQuestion,
    mergeSchoolSuggestedQuestions,
} from '../mobile-app/domain/recordTagAssistant.ts';

test('记录标签支持多选、排序、停用保留历史标签与去重校验', () => {
    const config = createDefaultSchoolRecordTagConfig();
    assert.equal(getEnabledRecordTags(config.tags).length, 2);
    assert.equal(isDuplicateTagName(config.tags, ' 典型事件 '), true);
    assert.equal(isDuplicateTagName(config.tags, '典型事件', 'tag_typical_event'), false);

    // 多选切换
    const afterAdd1 = toggleRecordTagId([], 'tag_typical_event');
    const afterAdd2 = toggleRecordTagId(afterAdd1, 'tag_growth_highlight');
    assert.deepEqual(afterAdd2, ['tag_typical_event', 'tag_growth_highlight']);
    assert.deepEqual(toggleRecordTagId(afterAdd2, 'tag_typical_event'), ['tag_growth_highlight']);

    // 上下调序
    const reordered = moveRecordTagOrder(config.tags, 'tag_growth_highlight', 'up');
    assert.equal(reordered[0].id, 'tag_growth_highlight');
    assert.equal(reordered[0].sortOrder, 1);

    // 停用标签不可新选，但历史已打标记录仍可解析与筛选
    const withDisabled = config.tags.map(tag => (
        tag.id === 'tag_typical_event' ? { ...tag, status: 'disabled' } : tag
    ));
    assert.equal(getEnabledRecordTags(withDisabled).some(tag => tag.id === 'tag_typical_event'), false);
    assert.equal(resolveRecordTags(['tag_typical_event'], withDisabled)[0]?.name, '典型事件');
    assert.equal(
        collectFilterableRecordTags(withDisabled, ['tag_typical_event']).some(tag => tag.id === 'tag_typical_event'),
        true,
    );
});

test('学校标签配置读写持久化与默认回退', () => {
    resetSchoolRecordTagConfigForTest();
    const initial = loadSchoolRecordTagConfig();
    assert.equal(initial.tags[0].name, '典型事件');

    const saved = saveSchoolRecordTagConfig({
        ...initial,
        tags: [
            ...initial.tags,
            { id: 'tag_reading', name: '阅读之星', color: 'sky', status: 'enabled', sortOrder: 3 },
        ],
    });
    assert.equal(saved.tags.length, 3);
    assert.equal(loadSchoolRecordTagConfig().tags.some(tag => tag.id === 'tag_reading'), true);
    resetSchoolRecordTagConfigForTest();
});

test('班级报告按标签汇总学生覆盖情况，0 条未覆盖学生升序置顶', () => {
    const students = [
        { id: 's1', name: '张三', gender: 'male', grade: '一年级', class: '1班' },
        { id: 's2', name: '李四', gender: 'female', grade: '一年级', class: '1班' },
        { id: 's3', name: '王五', gender: 'male', grade: '一年级', class: '1班' },
    ];
    const records = [
        { studentId: 's1', teacherId: 't1', tagIds: ['tag_typical_event'] },
        { studentId: 's1', teacherId: 't2', tagIds: ['tag_typical_event', 'tag_home_school'] },
        { studentId: 's3', teacherId: 't1', tagIds: ['tag_home_school'] },
    ];

    const rows = buildTaggedStudentCoverageRows(students, records, 'tag_typical_event');
    const sorted = sortStudentCoverageRows(rows, 'evaluationCount', 'asc');
    assert.deepEqual(sorted.map(row => [row.student.id, row.evaluationCount, row.teacherCount]), [
        ['s2', 0, 0],
        ['s3', 0, 0],
        ['s1', 2, 2],
    ]);
});

test('班主任助理与校长助理准确识别标签问答并返回客观统计，支持分校推荐问题', () => {
    const config = createDefaultSchoolRecordTagConfig();
    assert.equal(isRecordTagQuestion('本月还有哪些学生没有「典型事件」记录？', config.tags), true);
    assert.equal(matchMentionedRecordTag('查一下进步亮点记录', config.tags)?.id, 'tag_growth_highlight');

    const merged = mergeSchoolSuggestedQuestions(
        ['哪些学生需要我重点关注？'],
        config.assistantSuggestedQuestions.headteacher,
        config.tags,
    );
    assert.equal(merged[0], '本月还有哪些学生没有「典型事件」记录？');

    const students = [
        { id: 's1', name: '张三', gender: 'male', grade: '一年级', class: '1班' },
        { id: 's2', name: '李四', gender: 'female', grade: '一年级', class: '1班' },
    ];
    const records = [
        {
            id: 'r1',
            studentId: 's1',
            studentName: '张三',
            teacherId: 't1',
            teacherName: '王悦',
            evaluation_date: '2026-12-10 10:00',
            indicatorPath: ['崇德', '文明守纪', '友善交往'],
            scoreChange: 2,
            isBad: false,
            description: '课间主动帮助受伤同学去医务室。',
            aiComment: '',
            tagIds: ['tag_typical_event'],
        },
    ];

    const headteacherAnswer = buildHeadteacherRecordTagAnswer({
        question: '本月还有哪些学生没有「典型事件」记录？',
        className: '小2026级1班',
        students,
        records,
        allTags: config.tags,
    });
    assert.equal(headteacherAnswer.answerType, 'record_tag_coverage');
    assert.match(headteacherAnswer.message, /1\/2 名学生/);
    assert.match(headteacherAnswer.breakdown[0].value, /李四/);

    const principalAnswer = buildPrincipalRecordTagAnswer({
        question: '本月各班「典型事件」的学生覆盖情况怎么样？',
        allTags: config.tags,
        snapshotId: 'snap_1',
    });
    assert.match(principalAnswer.message, /典型事件/);
    assert.ok(principalAnswer.breakdown.length > 0);
});
