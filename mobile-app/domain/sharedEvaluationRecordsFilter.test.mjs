import assert from 'node:assert/strict';
import {
  buildSharedActiveFilterChips,
  buildSharedFilterFacets,
  DEFAULT_SHARED_EVALUATION_FILTER,
  filterAndSortSharedEvaluationRecords,
  groupSharedEvaluationRecordsByDate,
  UNTAGGED_RECORD_FILTER_ID,
} from './sharedEvaluationRecordsFilter.ts';

const demoRecords = [
  {
    id: 'r1',
    studentId: 's1',
    studentName: '陈子涵',
    studentNo: '01',
    classId: 'c1',
    className: '三年级1班',
    source: 'school',
    sourceType: 'voice',
    audioDuration: '00:09',
    audioTranscript: '陈子涵早操队列非常整齐',
    evaluation_date: '2026-10-21 09:30',
    timestamp: '2026-10-21 09:30',
    indicatorPath: ['向阳', '体育锻炼', '积极锻炼'],
    additionalIndicatorScores: [{ indicatorPath: ['崇德', '行为习惯', '队列礼仪'], points: 1, scoreChange: 1 }],
    scoreChange: 2,
    isBad: false,
    description: '陈子涵早操队列非常整齐',
    aiComment: '早操精神饱满，队列整齐。',
    teacherId: 't_me',
    teacherName: '李老师',
    tagIds: ['tag_typical_event'],
    images: ['https://example.com/1.jpg'],
  },
  {
    id: 'r2',
    studentId: 's2',
    studentName: '林雨桐',
    studentNo: '02',
    classId: 'c1',
    className: '三年级1班',
    source: 'school',
    sourceType: 'text',
    evaluation_date: '2026-10-20 14:15',
    timestamp: '2026-10-20 14:15',
    indicatorPath: ['求知', '课堂学习', '专注听讲'],
    scoreChange: -1,
    isBad: true,
    description: '课堂上与同桌小声说话',
    aiComment: '课堂专注度有待加强。',
    teacherId: 't_zhang',
    teacherName: '张怡',
  },
  {
    id: 'r3',
    studentId: 's3',
    studentName: '周浩然',
    studentNo: '03',
    classId: 'c2',
    className: '三年级2班',
    source: 'parent',
    evaluation_date: '2026-10-15 20:00',
    timestamp: '2026-10-15 20:00',
    indicatorPath: [],
    scoreChange: 0,
    isBad: false,
    description: '在家主动洗碗整理餐桌',
    aiComment: '',
    teacherId: 'parent:13800000000',
    teacherName: '妈妈',
    guardianRelation: '妈妈',
  },
];

const context = {
  today: '2026-10-21',
  currentTeacherId: 't_me',
  currentTeacherName: '李老师',
  schoolTags: [
    { id: 'tag_typical_event', name: '典型事件', enabled: true },
    { id: 'tag_home_school', name: '家校共育', enabled: true },
  ],
};

// 1. 全量分面统计验证
const facets = buildSharedFilterFacets(demoRecords, DEFAULT_SHARED_EVALUATION_FILTER, context);
assert.equal(facets.sourceCounts.all, 3);
assert.equal(facets.sourceCounts.school, 2);
assert.equal(facets.sourceCounts.parent, 1);
assert.equal(facets.resultCounts.praise, 1);
assert.equal(facets.resultCounts.improve, 1);
assert.equal(facets.attachmentCounts.with_images, 1);
assert.equal(facets.attachmentCounts.voice, 1);
assert.equal(facets.attachmentCounts.tagged, 1);
assert.equal(facets.attachmentCounts.untagged, 1);
assert.equal(facets.classes.length, 2);
assert.equal(facets.authors[0].id, 'school:mine');
assert.equal(facets.untaggedCount, 1);

// 2. 多维组合过滤验证（多选学生 + 关键词 + 指标路径 + 时间）
const byKeyword = filterAndSortSharedEvaluationRecords(demoRecords, {
  ...DEFAULT_SHARED_EVALUATION_FILTER,
  keyword: '队列礼仪',
}, context);
assert.deepEqual(byKeyword.map(item => item.id), ['r1'], '搜索框应支持匹配附加指标名称');

const byMultiStudents = filterAndSortSharedEvaluationRecords(demoRecords, {
  ...DEFAULT_SHARED_EVALUATION_FILTER,
  studentIds: ['s1', 's2'],
  sortBy: 'score_asc',
}, context);
assert.deepEqual(byMultiStudents.map(item => item.id), ['r2', 'r1'], '按扣分优先排序应将负分排在最前，且累计附加指标总分');

const byUntagged = filterAndSortSharedEvaluationRecords(demoRecords, {
  ...DEFAULT_SHARED_EVALUATION_FILTER,
  tagId: UNTAGGED_RECORD_FILTER_ID,
}, context);
assert.deepEqual(byUntagged.map(item => item.id), ['r2'], '未打标签筛选应仅命中未打标的校内记录');

const byWeek = filterAndSortSharedEvaluationRecords(demoRecords, {
  ...DEFAULT_SHARED_EVALUATION_FILTER,
  timeMode: 'week',
}, context);
assert.deepEqual(byWeek.map(item => item.id), ['r1', 'r2'], '本周筛选应按周一至今日过滤');

// 3. 按日分组与已选芯片验证
const groups = groupSharedEvaluationRecordsByDate(byWeek, '2026-10-21');
assert.equal(groups.length, 2);
assert.equal(groups[0].relativePrefix, '今天');
assert.equal(groups[1].relativePrefix, '昨天');

const activeFilter = {
  ...DEFAULT_SHARED_EVALUATION_FILTER,
  studentIds: ['s1'],
  authorId: 'school:mine',
  attachment: 'with_images',
  indicatorPath: ['向阳', '体育锻炼'],
};
const chips = buildSharedActiveFilterChips(activeFilter, facets);
assert.equal(chips.length, 4);
assert.equal(chips[0].valueLabel, '陈子涵');

console.log('公共评价明细全维筛选、分面计数、排序与日期分组检查通过');
