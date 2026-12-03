import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const load = async entry => {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
};

const domain = await load('./studentInitialPortrait.ts');
const data = await load('../data/studentInitialImagingReport.ts');
const store = await load('../services/studentInitialPortraitStore.ts');

// 1. 验证生产交付样例 JSON 100% 符合领域规则与 Schema 约束
const samplePath = fileURLToPath(new URL('../../prompt/student/学生初始画像档案/示例/吴浩-标准JSON输出样例-v2.json', import.meta.url));
const sampleJson = JSON.parse(fs.readFileSync(samplePath, 'utf8'));
assert.equal(domain.validateInitialPortraitContent(sampleJson), null, '吴浩标准 JSON 样例必须通过全部内容校验');

const schemaPath = fileURLToPath(new URL('../../prompt/student/学生初始画像档案/schema/tool4-ai-output.schema.json', import.meta.url));
const schemaJson = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
assert.deepEqual(Object.keys(sampleJson).sort(), [...schemaJson.required].sort(), '样例字段与 Schema required 完全一致');

// 2. 校验最新业务口径：AI 初始判断自带前缀、老师可自由修改、五育/三力标准名、光芒图与教师观察单框双向转换
assert.equal(domain.formatObservationJudgment(sampleJson.observations[0]), '家长与教师观察有差异');
assert.equal(
  domain.formatObservationJudgment(sampleJson.observations[1]),
  '兴趣方向：喜欢运动、画画，也愿意玩搭积木和拼图。',
);
assert.equal(
  domain.formatObservationJudgment({ ...sampleJson.observations[1], judgmentBody: '老师自由调整后的判断句' }),
  '老师自由调整后的判断句',
  '开放编辑时允许老师自由修改初步判断整句',
);
assert.deepEqual(
  domain.FIVE_EDUCATION_FIELDS.map(f => f.fullLabel),
  [
    '德（文明习惯与交往方式）',
    '智（好奇心与认知兴趣）',
    '体（作息与运动爱好）',
    '美（审美表达与创造力）',
    '劳（自理与动手）',
  ],
);
assert.deepEqual(domain.THREE_CAPABILITY_FIELDS.map(f => f.label), ['内驱力', '判断力', '创造力']);

// 光芒图纯文本框双向解析
assert.deepEqual(domain.parseLightChoiceText('尚美（觉得自己有时画得很好）'), {
  dimension: '尚美',
  note: '觉得自己有时画得很好',
});
assert.deepEqual(
  domain.parseLightChoiceListText('学活（敢尝试、善于动手）、乐健（身体棒、心态阳光）'),
  [
    { dimension: '学活', note: '敢尝试、善于动手' },
    { dimension: '乐健', note: '身体棒、心态阳光' },
  ],
);
assert.equal(
  domain.formatLightChoiceList(domain.parseLightChoiceListText('学活（敢尝试、善于动手）、乐健（身体棒、心态阳光）')),
  '学活（敢尝试、善于动手）、乐健（身体棒、心态阳光）',
);

// 老师看到了单文本框与外层完全一致的换行双向转换
const teacherText = domain.formatTeacherVoicesToText(sampleJson.voices.teacher);
assert.equal(teacherText, '收拾自己的物品时\n“提醒后能整理”\n\n遇到有难度的任务时\n“观望模仿”');
assert.deepEqual(domain.parseTeacherVoicesFromText(teacherText), sampleJson.voices.teacher);
assert.deepEqual(domain.parseTeacherVoicesFromText('纯表现无场景'), [{ context: '', quote: '纯表现无场景' }]);

// 所有文本框字数上限均为 10 的整数倍
for (const [key, guide] of Object.entries(domain.PORTRAIT_LENGTH_GUIDE)) {
  assert.equal(guide.max % 10, 0, `${key} 的字数上限必须为 10 的倍数`);
}

// 3. 校验演示期自动适配当前学生（女生人称与姓名适配）
const girlDoc = data.buildStudentInitialPortraitDocument({
  spaceId: 'school-west',
  schoolName: '四川大学附属实验小学分校',
  student: { id: 'stu-girl-1', name: '于思涵', gender: 'female', grade: '一年级', class: '2026级1班', studentNo: '01' },
});
assert.equal(girlDoc.meta.studentName, '于思涵');
assert.equal(girlDoc.meta.gender, 'female');
assert.equal(girlDoc.isDemoTemplateAdapted, true);
assert.ok(girlDoc.currentContent.message.mostNeedToBeUnderstood.includes('于思涵'), '女生演示应替换称呼');
assert.ok(!girlDoc.currentContent.observations[0].parent.includes('他'), '女生演示正文不应残留男性人称');

// 4. 校验待观察区自由新增与删除卡片（0–6 张）
assert.equal(domain.validateWatchList([]), null, '允许删除全部待观察卡片后重新添加');
assert.equal(
  domain.validateWatchList([
    { title: '卡片1', text: '内容1' },
    { title: '卡片2', text: '内容2' },
    { title: '卡片3', text: '内容3' },
    { title: '卡片4', text: '内容4' },
  ]),
  null,
  '允许新增第 4 张待观察卡片',
);
assert.ok(domain.validateWatchItem({ title: '', text: '缺少标题' }), '待观察卡片标题必填');
assert.ok(domain.validateWatchItem({ title: '有标题', text: '' }), '待观察卡片内容必填');

// 5. 校验按 (学校, 学生) 隔离存储与异常兜底
const memory = new Map();
globalThis.window = {
  localStorage: {
    getItem: key => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: key => memory.delete(key),
  },
};

const wuhaoDoc = data.buildStudentInitialPortraitDocument({
  spaceId: 'school-west',
  student: { id: 'stu-wuhao', name: '吴浩', gender: 'male', grade: '一年级', class: '2026级3班', studentNo: '02' },
});
const editedContent = domain.clonePortraitContent(girlDoc.currentContent);
editedContent.watchList.push({ title: '集体排队节奏', text: '提醒后能够很快站到队伍里。' });
const saved = store.saveStudentInitialPortrait(girlDoc, '2026-11-02', editedContent);
assert.equal(saved.currentContent.watchList.length, 4);

const reloaded = store.loadStudentInitialPortrait(girlDoc);
assert.equal(reloaded.meta.imagingDate, '2026-11-02');
assert.equal(reloaded.currentContent.watchList.length, 4);
assert.equal(store.loadStudentInitialPortrait(wuhaoDoc).currentContent.watchList.length, 3, '不同学生独立隔离');

memory.set(store.initialPortraitStorageKey('school-west', 'stu-girl-1'), '{broken-json');
assert.equal(store.loadStudentInitialPortrait(girlDoc).meta.imagingDate, '2026-10-30');
delete globalThis.window;

console.log('工具四标准 JSON 模型、自由编辑、单框三方声音、光芒图解析、待观察卡片增删与存储隔离检查全部通过');
