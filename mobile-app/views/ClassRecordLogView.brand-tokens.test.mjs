import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync('mobile-app/App.tsx', 'utf8');
const record = fs.readFileSync('mobile-app/views/ClassRecordLogView.tsx', 'utf8');
const submissionCard = fs.readFileSync('mobile-app/components/record/RecordSubmissionCard.tsx', 'utf8');
const eventCard = fs.readFileSync('mobile-app/components/record/RecordEventCard.tsx', 'utf8');
const cardsCss = fs.readFileSync('mobile-app/components/record/RecordCards.css', 'utf8');
const indicatorPath = fs.readFileSync('mobile-app/components/record/RecordIndicatorPath.tsx', 'utf8');
const actionSheets = fs.readFileSync('mobile-app/components/record/RecordActionSheets.tsx', 'utf8');
const studentSwapSheet = fs.readFileSync('mobile-app/components/record/RecordStudentSwapSheet.tsx', 'utf8');
const studentAddSheet = fs.readFileSync('mobile-app/components/record/RecordStudentAddSheet.tsx', 'utf8');
const studentListSheet = fs.readFileSync('mobile-app/components/record/RecordStudentListSheet.tsx', 'utf8');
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
const allRecordSources = [record, submissionCard, eventCard, indicatorPath, actionSheets, studentSwapSheet, studentAddSheet, studentListSheet].join('\n');
assert.doesNotMatch(allRecordSources, /AI_BOT|ai-bot\.png/, '改版后不得再使用旧版卡通机器人图');
assert.doesNotMatch(allRecordSources, /#12B8CB|#128698|#7C3AED|#C026D3|#19B8C8|#6679F2|#B832D2/);
assert.doesNotMatch(allRecordSources, /text-slate-|bg-slate-|border-slate-|group- group-|scale-105/, '记录页与抽屉不得残留旧 slate 硬编码或损坏类名');
assert.doesNotMatch(record, /rounded-t-\[32px\]|bg-slate-900\/40|shadow-lg/);

// 3. 公共组件收敛、顶部仅吸顶双对象切换与无二次确认的可撤销删除
assert.match(record, /<MobileEmptyState/, '空态应复用公共 MobileEmptyState');
assert.match(record, /暂无德育记录/, '德育管理空态不得误写为暂无学生记录');
assert.match(record, /actionLabel=\{toastState\.undoSnapshot \? '撤销' : undefined\}/, '简单可逆删除应使用底部轻提示撤销而非二次确认弹窗');
assert.match(record, /<MobileSunlitDatePickerSheet/, '发生日期直改应复用晨光晴金公共日期选择');
assert.match(record, /data-record-scroll[\s\S]*showRecordScopeSwitch && renderIndicatorToolRow\(true\)/, '双对象滑动时仅吸顶记录学生/德育管理，指标与AI声明应随滚动区收起');
assert.match(record, /text-\[12px\] font-semibold/, '副栏（指标 >、内容由AI生成）应统一为 12px / 600 字重');
assert.match(actionSheets, /<MobileBottomSheet[\s\S]*sheetClassName="tm-gold-sheet"/, '所有评价操作与编辑弹层应复用公共 MobileBottomSheet');
assert.match(actionSheets, /<EvaluationIndicatorCascadePicker/, '指标修改应复用三列级联选择器');
assert.match(actionSheets, /export const RecordTargetEditSheet/, '应提供独立对象修改抽屉');
assert.match(actionSheets, /RecordStudentSwapSheet/, '应导出方案 A 独立替换学生弹窗');
assert.match(record, /<RecordStudentSwapSheet/, '记录页行内 ⇄ 快换应接入 RecordStudentSwapSheet');
assert.match(studentSwapSheet, /<MobileBottomSheet[\s\S]*sheetClassName="tm-gold-sheet"/, '替换学生弹窗应复用公共 MobileBottomSheet');
assert.match(studentSwapSheet, /<CompactSegmentedControl[\s\S]*motion="sliding"/, '替换学生弹窗页签应复用公共丝滑滑块 CompactSegmentedControl');
assert.match(studentSwapSheet, /<MobileFilterDropdown[\s\S]*<MobileClassCascadePicker/, '按班级选应复用公共遮罩下拉 MobileFilterDropdown 与级联选择器 MobileClassCascadePicker');
assert.match(studentSwapSheet, /placeholder="搜索学生姓名"/, '搜索框应仅支持按学生姓名搜索');
assert.match(studentSwapSheet, /未找到匹配学生/, '搜索空态应展示简洁提示文案「未找到匹配学生」');
assert.match(studentSwapSheet, /--tm-chart-percentage-high-soft[\s\S]*--tm-chart-percentage-medium-soft[\s\S]*--tm-chart-percentage-low-soft/, 'AI 推荐匹配度标签应复用学评报表三档百分比颜色规范');
assert.match(studentSwapSheet, /data-swap-action-btn[\s\S]*<ArrowLeftRight/, '学生列表右侧替换按钮应使用轻量化 ⇄ 图标');
assert.doesNotMatch(studentSwapSheet, /Sparkles|点选即刻替换|AI 推荐前|搜索姓名、班级或学号|清空搜索|权限范围内未找到该学生/, '替换学生弹窗不得包含多余图标、清除按钮或冗余表头废话');
assert.match(studentSwapSheet, /AI 推荐[\s\S]*按班级选/, '替换学生弹窗应提供「AI 推荐 / 按班级选」双页签直达');
assert.match(studentSwapSheet, /data-swap-match-percent/, 'AI 推荐列表应展示整数匹配度百分数');
assert.match(studentSwapSheet, /已在本事件/, '替换学生弹窗应防重灰显已在本事件中的学生');
assert.match(actionSheets, /RecordStudentAddSheet/, '应导出独立追加学生弹窗');
assert.match(actionSheets, /RecordStudentListSheet/, '应导出多人完整学生名单弹窗');
assert.match(record, /<RecordStudentAddSheet/, '记录页应接入独立追加学生弹窗');
assert.match(record, /<RecordStudentListSheet/, '记录页「等共N名学生」入口应接入 RecordStudentListSheet');
assert.doesNotMatch(eventCard, /tm-rec-add-stu-btn/, '卡片表面保持极简，不再外露追加学生按钮，统一收拢在更多操作与全部学生弹窗');
assert.match(studentAddSheet, /<MobileFilterDropdown[\s\S]*<MobileClassCascadePicker/, '追加学生弹窗应复用浮动遮罩与年级班级级联选择器');
assert.match(studentAddSheet, /data-add-student-check/, '追加学生弹窗应支持多选勾选并防重');
assert.match(studentListSheet, /useStudentAddViewModel/, '多人名单弹窗内点击追加应在同弹窗复用追加学生视图');
assert.match(record, /<MobileConfirmSheet[\s\S]*确认移除[\s\S]*确认替换/, '移除或替换学生对象应通过公共 MobileConfirmSheet 进行轻量化二次确认');
assert.doesNotMatch(record, /showToast\(`已移除|showToast\(`已替换为/, '移除或替换学生不再使用易逝 Toast 与撤销提示');
assert.match(studentListSheet, /全部学生（\$\{students\.length\}）/, '多人名单弹窗应清晰展示全部学生人数');
assert.match(studentListSheet, /useStudentSwapViewModel/, '多人名单弹窗内点击替换应同弹窗复用替换学生视图避免闪烁');
assert.match(actionSheets, /export const RecordScoreEditSheet/, '应提供单条聚焦指标修改与追加抽屉');
assert.match(actionSheets, /inputMode="decimal"[\s\S]*data-score-decimal-input|data-score-decimal-input[\s\S]*inputMode="decimal"/, '指标分值应支持自由小数和 0 分输入');
assert.doesNotMatch(actionSheets, /添加另一条评价指标|<span>加指标<\/span>/, '指标修改弹窗不得保留重复的加指标入口');
assert.match(actionSheets, /export const RecordCommentEditSheet/, '应提供独立评语修改抽屉');
assert.match(actionSheets, /export const RecordEventPhotosSheet/, '应提供独立事件补图证明抽屉');
assert.match(actionSheets, /export const RecordEventActionSheet/, '应提供单条事件轻量操作抽屉');

// 4. 方案 1：晶透玻璃母卡四周 8px 包裹、多事件间距 8px、14px 圆角与透光玻璃 S 角标
assert.match(yellowTheme, /'--tm-record-header-start': '#FFE47A'/, '记录页应具备晨光暖金头部渐变令牌');
assert.match(yellowTheme, /'--tm-record-events-inset': '8px'/, '母卡应以 8px 内边距四周包裹窄子卡');
assert.match(yellowTheme, /'--tm-record-events-gap': '8px'/, '多事件子卡之间间距应为 8px');
assert.match(yellowTheme, /'--tm-record-event-radius': '14px'/, '子卡四角应保持 14px 苹果同心圆角');
assert.match(yellowTheme, /'--tm-record-positive-surface':[\s\S]*'--tm-record-negative-surface':/, '拆分事件应具备正负柔光玻璃渐变令牌');
assert.match(cardsCss, /tm-rec-glass-veil[\s\S]*backdrop-filter:\s*blur\(12px\)/, '子卡应具备透光磨砂玻璃 S 曲线角标');
assert.match(cardsCss, /tm-rec-raw-text-wrap--collapsed[\s\S]*mask-image:/, '原始录入超过两行时应使用柔和透明度渐隐折叠');
assert.match(submissionCard, /data-record-raw-box/, '原始录入应独立收拢于弱层级溯源区');
assert.doesNotMatch(submissionCard, /老师记录|原录音|个事件/, '不得出现“老师记录 / 原录音 / N个事件”冗余文案');
assert.match(submissionCard, /AI 正在识别并拆分事件/);
assert.match(submissionCard, /网络开小差了，暂未完成识别/);
assert.match(submissionCard, /编辑文案/);
assert.doesNotMatch(submissionCard, /手动补充/, '失败卡片不再并排展示手动补充按钮');
assert.match(eventCard, /选择\{entityLabel\}并继续/, '未匹配对象阻断卡应提供单一主按钮选择对象并继续');
assert.match(actionSheets, /修改文案并重新分析[\s\S]*直接重新分析[\s\S]*删除本次录入/, '父级原始录入菜单应严格收敛为 3 项操作');
assert.doesNotMatch(actionSheets, /复制评价内容|举报异常内容/, '父级原始录入菜单不得再包含复制与举报');
assert.match(actionSheets, /export const RecordEventDescriptionEditSheet/, '应提供子事件描述编辑并重分析抽屉');
assert.match(actionSheets, /追加学生[\s\S]*追加指标[\s\S]*修改描述重分析[\s\S]*重新分析[\s\S]*删除事件/, '事件更多操作菜单应采用精简分组布局（上排追加 + 下排操作）');
assert.doesNotMatch(actionSheets, /补充事件图片|子事件操作/, '事件更多操作菜单不再重复展示补图与冗长标题');
assert.match(record, /handleReanalyzeSingleEvent/, '记录页应支持单独重新分析单个子事件而不覆盖同卡其他事件');
assert.match(eventCard, /事件 \{eventIndex \+ 1\}/, '子卡左上角透光玻璃标应统一展示「事件 N」');
assert.match(eventCard, />时间</, '应显式标出时间字段');
assert.doesNotMatch(eventCard, />[\s\n]*补录[\s\n]*</, '发生时间不应额外挂补录角标');
assert.match(eventCard, />得分</, '应显式标出得分字段');
assert.match(eventCard, />评语</, 'AI 评语应以独立字段行置于下方');
assert.match(eventCard, /tm-numeral/, '独立加扣分必须使用 .tm-numeral 原生数字字体');
assert.doesNotMatch(eventCard, /formatScoreValue\(item\.value\)[\s\S]{0,60}分/, '指标分数展示不得再附带“分”字');
assert.match(eventCard, /ArrowLeftRight/, '学生名单行内应保留 ⇄ 快捷换人入口');
assert.match(eventCard, /等共\{students\.length\}名学生/, '超过 3 名学生时应展示满宽「等共N名学生」入口');
assert.match(eventCard, /未同步计入学生个人/, '评价小组未同步计入学生个人时应显式展示双排提示');
assert.match(eventCard, /onEditTargets[\s\S]*onEditScores[\s\S]*onEditComment[\s\S]*onEditDate[\s\S]*onEditPhotos/, '事件卡片必须支持逐字段独立点击修改与补图');
assert.match(eventCard, /eventPhotos\.length > 0 &&[\s\S]*>配图</, '未配图时卡片表面零空槽干扰，已配图时显式展示配图行');
assert.match(indicatorPath, /text-\[12px\] font-medium/, '1/2/3 级指标路径应保持统一 12px/500 样式');

// 5. 悬浮录入条公共组件复用
assert.match(app, /<TeacherRecordInputBar/);
assert.match(inputBar, /<MobileInputComposer/);

console.log('ClassRecordLogView Scheme 1 sunlit glass card assertions passed');
