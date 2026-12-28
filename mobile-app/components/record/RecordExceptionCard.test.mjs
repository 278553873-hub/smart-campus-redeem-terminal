import assert from 'node:assert/strict';
import fs from 'node:fs';

const tokens = fs.readFileSync('mobile-app/styles/teacherMobileTokens.ts', 'utf8');
const cardsCss = fs.readFileSync('mobile-app/components/record/RecordCards.css', 'utf8');
const exceptionCard = fs.readFileSync('mobile-app/components/record/RecordExceptionCard.tsx', 'utf8');
const submissionCard = fs.readFileSync('mobile-app/components/record/RecordSubmissionCard.tsx', 'utf8');
const eventCard = fs.readFileSync('mobile-app/components/record/RecordEventCard.tsx', 'utf8');

// 1. 单源设计令牌存在性校验
for (const token of [
  "'--tm-record-error-surface'",
  "'--tm-record-error-bloom'",
  "'--tm-record-error-ring'",
  "'--tm-record-error-title'",
  "'--tm-record-error-desc'",
  "'--tm-record-error-pill-bg'",
  "'--tm-record-error-pill-text'",
  "'--tm-record-error-pill-shadow'",
]) {
  assert.match(tokens, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `缺少报错卡片单源令牌 ${token}`);
}

// 2. 统一公共组件契约：16px 线性环叹号 + 顶行锁轴 + 24px 纯白无框微浮卡重试胶囊
assert.match(exceptionCard, /role="alert"/, '报错卡片应具备无障碍 alert 语义');
assert.match(exceptionCard, /retryLabel = '重试'/, '报错卡片统一默认按钮文案应为「重试」');
assert.doesNotMatch(exceptionCard, /#[0-9A-Fa-f]{6}/, '报错卡片组件内部禁止硬编码十六进制色值');
assert.match(
  cardsCss,
  /\.tm-rec-error-retry-pill[\s\S]*height:\s*24px;[\s\S]*border-radius:\s*999px;[\s\S]*border:\s*none;[\s\S]*background:\s*var\(--tm-record-error-pill-bg\);[\s\S]*color:\s*var\(--tm-record-error-pill-text\);/,
  '重试按钮应为 24px 纯白无框微浮卡 + 暖珀字胶囊样式',
);
assert.match(cardsCss, /\.tm-rec-error-retry-pill::before[\s\S]*inset:\s*-10px\s+-6px;/, '24px 视觉胶囊应隐式外扩补足 44px 触控热区');
assert.match(cardsCss, /\.tm-rec-error-body[\s\S]*gap:\s*8px;/, '顶行重试胶囊与下方说明文案应保持充足的 8px 呼吸间距');

// 3. 业务边界铁律：所有建卡后报错均上收至母卡 RecordSubmissionCard，子事件卡 RecordEventCard 绝不混排报错卡
assert.match(submissionCard, /<RecordExceptionCard[\s\S]*exceptionKind="incomplete"[\s\S]*title="未识别到具体表现"/);
assert.match(submissionCard, /<RecordExceptionCard[\s\S]*exceptionKind="unmatched"[\s\S]*title=\{`未匹配到\$\{unmatchedEntityLabel\}`\}/);
assert.match(submissionCard, /<RecordExceptionCard[\s\S]*exceptionKind="network"[\s\S]*title="识别未完成"/);
assert.match(submissionCard, /const validEvents = events\.filter\(event => event\.targets\.length > 0\);/, '有成功事件时应仅渲染有效成功事件，不混排空对象残片');
assert.doesNotMatch(submissionCard, /手动补充|编辑文案|网络开小差了/, '提交卡不应残留旧版碎片化异常结构或按钮');

assert.doesNotMatch(eventCard, /RecordExceptionCard|data-record-unmatched-block|选择\$\{entityLabel\}并继续|未匹配到\{entityLabel\}/, '子事件卡片只负责渲染成功事件，不得在多事件中混入报错子卡');

console.log('RecordExceptionCard unified style and whole-submission contract assertions passed');
