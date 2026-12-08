import assert from 'node:assert/strict';
import { parseStructuredReportHtml } from './termReportStructuredContent.ts';

// 1. 平台默认通用结构：<p>引导语</p><p><strong>标题</strong></p><p>正文</p>
const defaultHtml = [
  '<p>针对你目前的成长阶段，老师为你准备了几个生活中的小锦囊：</p>',
  '<p><strong>表达的小巨人</strong></p>',
  '<p>每天找一个机会，大声地把你的想法讲给身边的人听。</p>',
  '<p><strong>阅读的探险家</strong></p>',
  '<p>建议每天睡前坚持15分钟的亲子阅读时光。</p>',
].join('');

const parsedDefault = parseStructuredReportHtml(defaultHtml);
assert.equal(parsedDefault.intro, '针对你目前的成长阶段，老师为你准备了几个生活中的小锦囊：');
assert.deepEqual(parsedDefault.items, [
  { title: '表达的小巨人', text: '每天找一个机会，大声地把你的想法讲给身边的人听。' },
  { title: '阅读的探险家', text: '建议每天睡前坚持15分钟的亲子阅读时光。' },
]);

// 2. 学校定制结构：<p>引导语</p><p><strong>标题</strong>：正文</p>
const schoolHtml = [
  '<p>寒假里，建议家长陪孩子做两件小事。</p>',
  '<p><strong>家庭朗读时间</strong>：每周挑两个晚上，一家人轮流读一段文章。</p>',
  '<p><strong>一次展览或一场音乐会</strong>：带她看一次展览或听一场音乐会。</p>',
].join('');

const parsedSchool = parseStructuredReportHtml(schoolHtml);
assert.equal(parsedSchool.intro, '寒假里，建议家长陪孩子做两件小事。');
assert.deepEqual(parsedSchool.items, [
  { title: '家庭朗读时间', text: '每周挑两个晚上，一家人轮流读一段文章。' },
  { title: '一次展览或一场音乐会', text: '带她看一次展览或听一场音乐会。' },
]);

// 3. 纯正文无小标题时回退为空 items，由调用方渲染为单张正文卡
const plainOnly = parseStructuredReportHtml('<p>整体表现优秀，继续保持。</p>');
assert.equal(plainOnly.intro, '整体表现优秀，继续保持。');
assert.deepEqual(plainOnly.items, []);

console.log('termReportStructuredContent 拆卡解析测试通过');
