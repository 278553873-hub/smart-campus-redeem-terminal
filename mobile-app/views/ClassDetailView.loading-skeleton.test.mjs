import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DEFAULT_STUDENT_LIST_DEMO_LOAD_MS,
  createStudentListLoadingSession,
  resolveStudentListLoadingState,
} from '../../shared/studentListLoadingSession.ts';

// 1. 验证首次进入与会话缓存状态机
{
  const session = createStudentListLoadingSession();
  const classAKey = '张老师:school-1:class:c1';
  const classBKey = '张老师:school-1:class:c2';

  // 演示环境首次进入班级 A：展示骨架占位卡
  const firstEnterA = resolveStudentListLoadingState({
    hasLoaded: true,
    hasItems: true,
    demoLoadDuration: DEFAULT_STUDENT_LIST_DEMO_LOAD_MS,
    sessionKey: classAKey,
    session,
    completedSessionKey: null,
  });
  assert.equal(firstEnterA.listLoading, true, '首次进入班级应展示骨架屏');
  assert.equal(firstEnterA.showPlaceholderCards, true, '首次进入演示加载应使用首屏占位卡');

  // 标记班级 A 首载完成后，再次进入班级 A 不再重播骨架
  session.complete(firstEnterA.loadKey);
  const revisitA = resolveStudentListLoadingState({
    hasLoaded: true,
    hasItems: true,
    demoLoadDuration: DEFAULT_STUDENT_LIST_DEMO_LOAD_MS,
    sessionKey: classAKey,
    session,
    completedSessionKey: null,
  });
  assert.equal(revisitA.listLoading, false, '当前会话再次进入同一班级不应重播骨架屏');
  assert.equal(revisitA.showPlaceholderCards, false);

  // 手动点击外侧「重播加载」：递增 demoLoadKey 后绕过已加载缓存重新播放
  const replayA = resolveStudentListLoadingState({
    hasLoaded: true,
    hasItems: true,
    demoLoadDuration: DEFAULT_STUDENT_LIST_DEMO_LOAD_MS,
    demoLoadKey: 1,
    sessionKey: classAKey,
    session,
    completedSessionKey: null,
  });
  assert.equal(replayA.listLoading, true, '手动重播加载应绕过当前会话已加载记录重新展示骨架屏');
  assert.equal(replayA.showPlaceholderCards, true);

  // 点击外侧「保持骨架」：定格在首屏骨架占位卡方便开发验收
  const holdA = resolveStudentListLoadingState({
    hasLoaded: true,
    hasItems: true,
    demoLoadDuration: 0,
    demoLoadKey: 0,
    demoHoldLoading: true,
    sessionKey: classAKey,
    session,
    completedSessionKey: null,
  });
  assert.equal(holdA.listLoading, true, '保持骨架模式下应持续展示骨架屏');
  assert.equal(holdA.showPlaceholderCards, true, '保持骨架模式下应展示首屏占位卡供开发查看');

  // 首次进入另一个未访问班级 B：展示骨架占位卡
  const firstEnterB = resolveStudentListLoadingState({
    hasLoaded: true,
    hasItems: true,
    demoLoadDuration: DEFAULT_STUDENT_LIST_DEMO_LOAD_MS,
    sessionKey: classBKey,
    session,
    completedSessionKey: null,
  });
  assert.equal(firstEnterB.listLoading, true, '首次进入另一个未访问班级应展示骨架屏');

  // 正式后端模式（demoLoadDuration = 0）：首次请求中且无数据时展示骨架
  const backendInitial = resolveStudentListLoadingState({
    loading: true,
    hasLoaded: false,
    hasItems: false,
    demoLoadDuration: 0,
    sessionKey: classBKey,
    session,
  });
  assert.equal(backendInitial.listLoading, true, '正式请求首载无数据时应展示骨架');
  assert.equal(backendInitial.showPlaceholderCards, true);

  // 正式后端模式：已有缓存并后台刷新时不回退骨架
  const backendRefresh = resolveStudentListLoadingState({
    loading: true,
    hasLoaded: true,
    hasItems: true,
    demoLoadDuration: 0,
    sessionKey: classBKey,
    session,
  });
  assert.equal(backendRefresh.listLoading, false, '已有缓存数据后台刷新时不应回退骨架');

  // 正式后端模式：已成功加载的空列表直接展示空态，不误判为加载中
  const backendEmpty = resolveStudentListLoadingState({
    loading: true,
    hasLoaded: true,
    hasItems: false,
    demoLoadDuration: 0,
    sessionKey: classBKey,
    session,
  });
  assert.equal(backendEmpty.listLoading, false, '已成功加载空列表不应误判为首载骨架');
}

// 2. 验证班级学生列表、社团学生列表、花名册占位卡与头像组件的架构接入
const classDetailSource = fs.readFileSync(new URL('./ClassDetailView.tsx', import.meta.url), 'utf8');
const teamDetailSource = fs.readFileSync(new URL('./student-team/StudentTeamDetailView.tsx', import.meta.url), 'utf8');
const loadingCardsSource = fs.readFileSync(new URL('../components/student/StudentRosterLoadingCards.tsx', import.meta.url), 'utf8');
const rosterCardSource = fs.readFileSync(new URL('../components/student/StudentRosterCard.tsx', import.meta.url), 'utf8');
const avatarImageSource = fs.readFileSync(new URL('../components/student/StudentAvatarImage.tsx', import.meta.url), 'utf8');
const avatarPerformanceSource = fs.readFileSync(new URL('../components/student-performance/StudentPerformanceAvatar.tsx', import.meta.url), 'utf8');
const mobileCssSource = fs.readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const appSource = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');

assert.match(classDetailSource, /import MobileSkeletonList from '\.\.\/components\/ui\/MobileSkeletonList'/, '班级学生列表应复用公共骨架屏组件');
assert.match(classDetailSource, /import StudentRosterLoadingCards from '\.\.\/components\/student\/StudentRosterLoadingCards'/, '班级学生列表应复用独立的花名册占位卡组件');
assert.match(classDetailSource, /useStudentListFirstLoad\(/, '班级学生列表应通过公共 Hook 管理首载会话');
assert.match(classDetailSource, /!studentListLoading && visibleStudents\.length === 0/, '加载期间不得提前渲染学生列表空态');
assert.match(classDetailSource, /disabled=\{studentListLoading\}/, '首次加载期间应禁用学生工具栏输入与按钮');

assert.match(teamDetailSource, /import MobileSkeletonList, \{ skeletonBlock \} from '\.\.\/\.\.\/components\/ui\/MobileSkeletonList'/, '社团与团队学生列表应复用公共骨架屏组件');
assert.match(teamDetailSource, /import StudentRosterLoadingCards from '\.\.\/\.\.\/components\/student\/StudentRosterLoadingCards'/, '社团与团队学生列表应复用花名册占位卡组件');
assert.match(teamDetailSource, /useStudentListFirstLoad\(/, '社团与团队学生列表应通过公共 Hook 管理首载会话');
assert.match(teamDetailSource, /!studentListLoading && visibleStudents\.length === 0/, '社团与团队学生列表加载期间不得提前渲染空态');

assert.match(loadingCardsSource, /getStudentRosterCardHeightClass\(displaySettings\)/, '学生骨架占位卡应与真实学生卡共享高度计算函数');
assert.match(loadingCardsSource, /count = 16/, '默认首屏占位应为 16 张卡片以铺满常规手机 4×4 首屏');
assert.match(rosterCardSource, /export const getStudentRosterCardHeightClass/, '真实花名册卡片应导出高度计算函数供骨架复用');
assert.match(rosterCardSource, /skeletonBlock\(/, '真实花名册卡片内容块应标注骨架交接锚点');

assert.match(avatarImageSource, /data-avatar-load-state=\{loadState\}/, '头像图片组件应暴露加载态用于浅灰占位与淡入过渡');
assert.match(avatarPerformanceSource, /onError=\{\(\) => setImageError\(true\)\}/, '头像加载失败时应回退姓氏默认圆底');
assert.match(mobileCssSource, /\.tm-student-avatar-img\[data-avatar-load-state='loading'\]/, '头像加载中应保留骨架同色浅灰占位底');
assert.match(appSource, /studentListLoadingPreview\?\.replayKey/, '教师手机端主入口应透传学生列表重播序号');
assert.match(appSource, /studentListLoadingPreview\?\.mode === 'hold'/, '教师手机端主入口应透传学生列表保持骨架模式');

const rootAppSource = fs.readFileSync(new URL('../../App.tsx', import.meta.url), 'utf8');
const devNotesSource = fs.readFileSync(new URL('../../components/TeacherMobileDeveloperNotes.tsx', import.meta.url), 'utf8');
assert.match(rootAppSource, /isStudentRosterListViewActive && \(\s*<ClassListLoadingPreviewControls value=\{studentListLoadingPreview\}/, '学生列表页应在手机壳外侧复用列表加载演示控制面板');
assert.match(rootAppSource, /querySelector\('\[data-teacher-demo-context="student-roster-loading"\]'\)/, '学生列表页应自动触发外侧开发标注上下文');
assert.match(devNotesSource, /'student-roster-loading': \{ title: '学生列表首载骨架屏'/, '外侧开发标注应包含学生列表首载骨架屏实现规格');

console.log('学生列表首次进入骨架屏与头像加载占位校验通过。');
