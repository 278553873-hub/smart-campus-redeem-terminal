import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const screenSource = readFileSync(new URL('./SmartBigScreen.tsx', import.meta.url), 'utf8');
const appSource = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const performanceValuesSource = readFileSync(new URL('./classroom/ClassroomPerformanceValues.tsx', import.meta.url), 'utf8');
const classroomDisplaySource = readFileSync(new URL('../shared/classroomDisplay.ts', import.meta.url), 'utf8');
const classroomControlsSource = readFileSync(new URL('./classroom/classroomControls.css', import.meta.url), 'utf8');

for (const text of [
  'aria-label="更多操作"',
  'aria-label="课堂大屏更多操作"',
  'title="更多操作"',
  '显示学生总分',
  '显示学生表扬/待改进',
  '显示内容',
  "label: '表扬'",
  "label: '待改进'",
  '显示方式',
]) {
  assert.ok(screenSource.includes(text), `课堂大屏应包含${text}`);
}

assert.match(screenSource, /import \{[^}]*Switch[^}]*\} from '@arco-design\/web-react'/, 'PC端展示设置应复用Arco公共开关组件');
assert.match(screenSource, /fullscreen \? '退出全屏' : '全屏'/, '全屏按钮应随状态提供对应的动作名称');
assert.match(screenSource, /const modeUtilityControl = \([\s\S]*onClick=\{onToggleFullscreen\}[\s\S]*aria-label=\{fullscreenActionLabel\}/, '全屏切换应位于课堂工具栏并支持键盘操作');
assert.match(appSource, /<SmartBigScreen[\s\S]*?fullscreen=\{classroomFullscreen\}[\s\S]*?onToggleFullscreen=\{toggleClassroomFullscreen\}/, '课堂大屏按钮应控制学校工作区的全屏状态');
assert.match(appSource, /<PcWorkspace showUnreleasedStudentCardDisplay=\{showUnreleasedStudentCardDisplay\}/, '学校工作区应接收教师端的未上线功能预览开关');
assert.match(appSource, /<SmartBigScreen[\s\S]*?showUnreleasedStudentCardDisplay=\{showUnreleasedStudentCardDisplay\}/, '课堂大屏应跟随同一预览开关');
assert.match(appSource, /<header className=\{\x60\$\{activeTab === 'smart-big-screen' && classroomFullscreen \? 'hidden' : 'flex'\}/, '仅课堂大屏全屏时应收起学校工作区菜单');
assert.match(appSource, /addEventListener\('fullscreenchange', syncBrowserFullscreen\)/, '系统退出全屏后应恢复工作区菜单');
assert.match(screenSource, /<Drawer[\s\S]*?width=\{groupDrawerWidth\}[\s\S]*?visible=\{isMoreActionsOpen\}[\s\S]*?title="更多操作"/, '更多操作与小组管理必须复用同一Arco抽屉基础样式');
assert.match(screenSource, /CLASSROOM_DISPLAY_MODE_OPTIONS[\s\S]*?getClassroomDisplayConfig/, '课堂大屏应通过统一配置提供展示档位');
assert.match(classroomDisplaySource, /\{ value: 'auto', label: '自动' \}[\s\S]*\{ value: 'standard', label: '小' \}[\s\S]*\{ value: 'classroom', label: '标准' \}[\s\S]*\{ value: 'distant', label: '大' \}/, '显示大小应使用自动、小、标准、大的直观文案');
assert.match(screenSource, /aria-label="显示大小"/, '显示大小控件应使用面向老师的语义名称');
assert.match(screenSource, /const displayModeControl = \([\s\S]*CLASSROOM_DISPLAY_MODE_OPTIONS/, '展示档位应作为底部常驻操作控件');
assert.match(screenSource, /<footer[\s\S]*displayModeControl/, '展示档位应放在底部操作区');
assert.match(classroomControlsSource, /grid-template-areas:\s*'display display'\s*'actions history'/, '窄窗口底栏应分两行排列，避免操作重叠');
assert.match(classroomControlsSource, /@media \(min-width: 880px\)[\s\S]*grid-template-areas: 'display actions history'/, '宽窗口底栏应保留分区单行布局');
assert.match(classroomControlsSource, /\.classroom-footer-display\s*\{[^}]*grid-area: display;[^}]*width: 100%;/, '档位切换宽度应跟随左栏');
assert.match(screenSource, /classroom-segment-track flex min-w-0 flex-1 items-center gap-1[\s\S]*aria-label="显示大小"/, '尺寸轨道应在左栏内收缩');
assert.match(screenSource, /classroom-footer-actions flex min-w-0 flex-wrap[\s\S]*批量评价[\s\S]*随机点[\s\S]*成长荣誉榜/, '主操作区应允许窄窗口换行');
assert.match(screenSource, /createHonorClassBoard\(classId, currentClass, students\.map[\s\S]*getStudentLevelScore\(student, getBaseStudentPerformance\(student\)\)/, '成长荣誉榜使用当前班级完整名册和本学期总分');
assert.match(screenSource, /classroom-footer-history justify-self-end[\s\S]*setHistoryOpen\(true\)/, '点评记录应固定在底部右侧');
assert.match(screenSource, /!isMultiSelect && <div className="classroom-footer-display min-w-0">\{displayModeControl\}/, '进入选择态后应隐藏尺寸切换');
assert.doesNotMatch(screenSource, /当前：\{classroomDisplay\.label\}/, '展示档位的选中态已表达当前设置，不应重复显示当前档位文案');
assert.doesNotMatch(screenSource, /<section className="mb-8">[\s\S]{0,500}展示档位/, '展示档位不应继续放在更多操作抽屉');
assert.match(screenSource, /pageControls\.toolbar\.height[\s\S]*pageControls\.toolbar\.fontSize[\s\S]*pageControls\.toolbar\.iconSize/, '底部操作控件应使用统一的主页面控件尺寸');
assert.match(screenSource, /shell\.classMenuWidth[\s\S]*shell\.classMenuItemHeight[\s\S]*shell\.classMenuFontSize/, '班级切换菜单应按展示档位同步放大');
assert.match(screenSource, /classroom-display-input[\s\S]*classroomDisplayInputStyle/, 'Arco 输入框内部文字应通过局部样式跟随展示档位');
assert.match(screenSource, /min-h-0 flex-1 overflow-y-auto custom-scrollbar/, '随机点名结果区应在弹窗内独立滚动');
assert.match(screenSource, /gridTemplateColumns: `repeat\(auto-fill, minmax\(\$\{classroomDisplay\.modal\.avatarOptionMinWidth\}px, 1fr\)\)`/, '头像选择网格应按展示档位自适应列数');
assert.match(screenSource, /checked=\{studentCardDisplaySettings\.showLevel\}[\s\S]*aria-label="显示学生总分"/, '学生总分使用独立的学生卡片设置');
assert.match(screenSource, /studentCardDisplaySettings\.showLevel &&[\s\S]*studentScoreOptions\.map/, '学生总分展示应渐进披露对应的显示方式');
assert.match(screenSource, /showUnreleasedStudentCardDisplay \? STUDENT_PREVIEW_DISPLAY_OPTIONS : STUDENT_SCORE_DISPLAY_OPTIONS/, '正式模式只显示数值选项');
assert.match(screenSource, /getVisibleStudentCardDisplaySettings\(savedStudentCardDisplaySettings, showUnreleasedStudentCardDisplay\)/, '关闭预览时也应隐藏卡片上的未上线数据');
assert.match(screenSource, /canPreviewPets = showUnreleasedStudentCardDisplay && petSettings\.enabled;[\s\S]*studentCardView = canPreviewPets && petRoster\?\.view === 'pet'/, '已配置宠物的班级关闭预览后应回到学生信息卡');
assert.match(screenSource, /viewMode === 'student' && canPreviewPets && \(/, '宠物展示方式只在预览时可选');
assert.match(screenSource, /showUnreleasedStudentCardDisplay && <div[\s\S]*?<span[^>]*>显示表扬\/待改进<\/span>/, '学生表扬和待改进的配置只在预览中可见');
assert.match(screenSource, /\['showFullStudentNo', '显示完整学号'\],\s*\['showGender', '显示性别'\]/, '正式模式下完整学号和性别分别控制');
assert.doesNotMatch(screenSource, /relative h-7 w-12[\s\S]*translate-x-6/, '课堂大屏不应手写开关轨道、圆点和位移');
assert.match(screenSource, /checked=\{studentCardDisplaySettings\.showEvaluation\}[\s\S]*aria-label="显示学生表扬\/待改进"/, '学生卡片使用开关控制表扬和待改进的整体显示');
assert.match(screenSource, /studentCardDisplaySettings\.showEvaluation && \([\s\S]*aria-label="表扬\/待改进显示内容"[\s\S]*\{ value: 'all' as const, label: '全部' \}[\s\S]*\{ value: 'praise' as const, label: '表扬' \}[\s\S]*\{ value: 'criticism' as const, label: '待改进' \}/, '开启后应渐进展示全部、表扬、待改进三种互斥内容模式');
assert.match(screenSource, /displaySettings=\{studentCardDisplaySettings\}/, '学生卡片应接收统一展示设置');
assert.match(performanceValuesSource, /showPraise\?\: boolean[\s\S]*showCriticism\?\: boolean/, '通用卡片统计组件应支持加扣分独立显示。');
assert.doesNotMatch(performanceValuesSource, /valueMode|EvaluationCardValueMode/, '课堂大屏加扣分固定按分值展示，不再提供数值类型选项。');
assert.match(performanceValuesSource, /if \(visibleValueLabels\.length === 0\) return null/, '关闭全部统计后不应渲染空统计容器');
assert.match(screenSource, /studentCardDisplaySettings\.showEvaluation && \([\s\S]*显示内容/, '关闭学生卡片加扣分时应同时隐藏显示内容配置');
assert.doesNotMatch(screenSource, /数值形式|加扣分显示方式/, '加扣分不再提供次数或分值选择');
assert.doesNotMatch(screenSource, /重新计数|recountTarget|startRecountSelection|evaluationCountCheckpoint/, '课堂大屏不应再保留学生与小组重新计数功能');

console.log('SmartBigScreen more actions assertions passed');
