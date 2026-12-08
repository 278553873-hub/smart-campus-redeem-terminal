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
const yellowTheme = fs.readFileSync('mobile-app/styles/teacherMobileTokens.ts', 'utf8');

// 1. 晨光晴金单源令牌集合与屏幕背景接入
assert.match(yellowTheme, /export const recordHomeScreenBackgroundVariables =/);
assert.match(yellowTheme, /export const recordHomePageVariables =/);
assert.match(record, /data-color-theme="yellow"/);
assert.match(record, /recordHomePageVariables/);
assert.match(background, /recordHomeScreenBackgroundVariables/);
assert.match(app, /recordHomePageVariables/);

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

// 4. 晨光玻璃卡片、原始录入冷灰降权、多事件正负色块、多指标、单事件重分析与低频配图收纳
assert.match(yellowTheme, /'--tm-record-header-start': '#FFE47A'/, '记录页应具备晨光暖金头部渐变令牌');
assert.match(yellowTheme, /'--tm-record-raw-bg': '#EEF2F6'/, '原始录入应具备清晰冷灰底色');
assert.match(yellowTheme, /'--tm-record-positive-surface':[\s\S]*'--tm-record-negative-surface':/, '拆分事件应具备正负柔光玻璃渐变令牌');
assert.match(submissionCard, /data-record-raw-box/, '原始录入应独立收拢于冷灰溯源容器');
assert.doesNotMatch(submissionCard, /老师记录|原录音/, '不得出现“老师记录 / 原录音”冗余文案');
assert.match(submissionCard, /· \{events\.length\}个事件/);
assert.match(submissionCard, /AI 正在识别并拆分事件/);
assert.match(submissionCard, /识别未完成/);
assert.match(actionSheets, /修改文案并重新分析[\s\S]*直接重新分析[\s\S]*删除本次录入/, '父级原始录入菜单应严格收敛为 3 项操作');
assert.doesNotMatch(actionSheets, /复制评价内容|举报异常内容/, '父级原始录入菜单不得再包含复制与举报');
assert.match(actionSheets, /export const RecordEventDescriptionEditSheet/, '应提供子事件描述编辑并重分析抽屉');
assert.match(actionSheets, /修改事件描述并重分析[\s\S]*单独重新分析本事件[\s\S]*补充事件图片[\s\S]*删除本事件/, '子事件操作菜单应包含 4 项事件级操作');
assert.match(record, /handleReanalyzeSingleEvent/, '记录页应支持单独重新分析单个子事件而不覆盖同卡其他事件');
assert.match(eventCard, /grid-cols-\[max-content_minmax\(0,1fr\)\]/, '事件卡左列应容纳 4 字对齐标签，右列保持对齐');
assert.match(eventCard, />[\s\n]*发生时间[\s\n]*</, '应显式标出发生时间字段');
assert.match(eventCard, /CalendarDays[\s\S]*ChevronDown/, '发生时间应使用带日历与下拉箭头的白玻璃可编辑胶囊');
assert.match(eventCard, /data-record-target-kind=\{kind\}[^>]*>\s*\{targetLabel\}/, '对象字段应按实际类型动态展示');
assert.match(eventCard, />[\s\n]*详细分数[\s\n]*</, '应显式标出详细分数字段');
assert.match(eventCard, /tm-numeral/, '独立加扣分必须使用 .tm-numeral 原生数字字体');
assert.match(eventCard, /ArrowLeftRight/, '对象行应保留快捷换人入口');
assert.doesNotMatch(eventCard, /Trash2|DeleteIcon/, '对象行外层不得紧贴删除桶按钮防误触，删除收拢至子事件操作 ⋮');
assert.match(eventCard, /onEditTargets[\s\S]*onEditScores[\s\S]*onEditComment[\s\S]*onEditDate[\s\S]*onEditPhotos/, '事件卡片必须支持逐字段独立点击修改与已传配图续传');
assert.match(eventCard, /eventPhotos\.length > 0 &&[\s\S]*事件配图/, '未配图时卡片表面零空槽干扰，已配图时显式展示事件配图行');
assert.match(indicatorPath, /isLeaf[\s\S]*shrink-0[\s\S]*min-w-0 truncate/, '三级指标路径必须保证第三级不截断');

// 5. 悬浮录入条公共组件复用
assert.match(app, /<TeacherRecordInputBar/);
assert.match(inputBar, /<MobileInputComposer/);

console.log('ClassRecordLogView sunlit multi-event token & structure assertions passed');
