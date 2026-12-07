import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync('mobile-app/App.tsx', 'utf8');
const record = fs.readFileSync('mobile-app/views/ClassRecordLogView.tsx', 'utf8');
const submissionCard = fs.readFileSync('mobile-app/components/record/RecordSubmissionCard.tsx', 'utf8');
const eventCard = fs.readFileSync('mobile-app/components/record/RecordEventCard.tsx', 'utf8');
const indicatorPath = fs.readFileSync('mobile-app/components/record/RecordIndicatorPath.tsx', 'utf8');
const actionSheets = fs.readFileSync('mobile-app/components/record/RecordActionSheets.tsx', 'utf8');
const background = fs.readFileSync('mobile-app/components/TeacherMobileScreenBackground.tsx', 'utf8');
const inputBar = fs.readFileSync('mobile-app/components/TeacherRecordInputBar.tsx', 'utf8');
const yellowTheme = fs.readFileSync('mobile-app/styles/teacherMobileYellowTheme.ts', 'utf8');

// 1. 晨光晴金令牌集合与屏幕背景接入
assert.match(yellowTheme, /export const recordHomeScreenBackgroundVariables =/);
assert.match(yellowTheme, /export const recordHomeYellowVariables =/);
assert.match(yellowTheme, /export const recordHomeYellowSheetVariables =/);
assert.match(record, /data-color-theme="yellow"/);
assert.match(record, /recordHomeYellowVariables/);
assert.match(background, /recordHomeScreenBackgroundVariables/);
assert.match(app, /recordHomeYellowVariables/);

// 2. 禁止旧版卡通机器人、旧蓝紫硬编码色与手写旧弹窗
const allRecordSources = [record, submissionCard, eventCard, indicatorPath, actionSheets].join('\n');
assert.doesNotMatch(allRecordSources, /AI_BOT|ai-bot\.png/, '改版后不得再使用旧版卡通机器人图');
assert.doesNotMatch(allRecordSources, /#12B8CB|#128698|#7C3AED|#C026D3|#19B8C8|#6679F2|#B832D2/);
assert.doesNotMatch(allRecordSources, /text-slate-|bg-slate-|border-slate-|group- group-|scale-105/, '记录页与抽屉不得残留旧 slate 硬编码或损坏类名');
assert.doesNotMatch(record, /rounded-t-\[32px\]|bg-slate-900\/40|shadow-lg/);

// 3. 公共组件收敛、顶部仅吸顶双对象切换与无障碍关键约束
assert.match(record, /<MobileEmptyState/, '空态应复用公共 MobileEmptyState');
assert.match(record, /暂无德育记录/, '德育管理空态不得误写为暂无学生记录');
assert.match(record, /<MobileConfirmSheet[\s\S]*sheetClassName="tm-gold-sheet"/, '删除操作必须经晨光晴金公共二次确认抽屉');
assert.match(record, /<MobileSunlitDatePickerSheet/, '发生日期直改应复用晨光晴金公共日期选择');
assert.match(record, /data-record-scroll[\s\S]*showRecordScopeSwitch && renderIndicatorToolRow\(true\)/, '双对象滑动时仅吸顶记录学生/德育管理，指标与AI声明应随滚动区收起');
assert.match(actionSheets, /<MobileBottomSheet[\s\S]*sheetClassName="tm-gold-sheet"/, '所有评价操作与编辑弹层应复用公共 MobileBottomSheet');
assert.match(actionSheets, /<EvaluationIndicatorCascadePicker/, '指标修改应复用三列级联选择器');
assert.match(actionSheets, /export const RecordTargetEditSheet/, '应提供独立对象修改抽屉');
assert.match(actionSheets, /export const RecordScoreEditSheet/, '应提供独立指标与分值修改抽屉');
assert.match(actionSheets, /export const RecordCommentEditSheet/, '应提供独立评语修改抽屉');
assert.match(actionSheets, /export const RecordEventPhotosSheet/, '应提供独立事件补图证明抽屉');
assert.match(actionSheets, /export const RecordEventActionSheet/, '应提供单条事件轻量操作抽屉');

// 4. 多事件拆分、结构化字段网格、逐字段独立可改、事件补图与原生数字排版
assert.match(submissionCard, /· \{events\.length\}个事件/);
assert.match(submissionCard, /AI 正在识别并拆分事件/);
assert.match(submissionCard, /识别未完成/);
assert.match(eventCard, /grid-cols-\[max-content_minmax\(0,1fr\)\]/, '事件卡左列应容纳对象类型文案，右列保持对齐');
assert.match(eventCard, />[\s\n]*时间[\s\n]*</, '应显式标出时间字段');
assert.match(eventCard, /data-record-target-kind=\{kind\}[^>]*>\s*\{targetLabel\}/, '对象字段应按实际类型动态展示');
assert.match(eventCard, />[\s\n]*分值[\s\n]*</, '应显式标出分值字段');
assert.match(eventCard, /tm-numeral/, '独立加扣分必须使用 .tm-numeral 原生数字字体');
assert.match(eventCard, /ArrowLeftRight/, '对象行应保留快捷换人入口');
assert.doesNotMatch(eventCard, /Trash2|DeleteIcon/, '对象行外层不得紧贴删除桶按钮防误触，删除收拢至事件操作 ⋮');
assert.match(eventCard, /onEditTargets[\s\S]*onEditScores[\s\S]*onEditComment[\s\S]*onEditDate[\s\S]*onEditPhotos/, '事件卡片必须支持逐字段独立点击修改与补图');
assert.match(eventCard, /补图/, '每个拆分事件应支持后续补图证明');
assert.match(indicatorPath, /isLeaf[\s\S]*shrink-0[\s\S]*min-w-0 truncate/, '三级指标路径必须保证第三级不截断');

// 5. 悬浮录入条公共组件复用
assert.match(app, /<TeacherRecordInputBar/);
assert.match(inputBar, /<MobileInputComposer/);

console.log('ClassRecordLogView sunlit multi-event token & structure assertions passed');
