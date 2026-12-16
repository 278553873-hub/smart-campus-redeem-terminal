import fs from 'node:fs';

const source = [
  fs.readFileSync(new URL('./MeView.tsx', import.meta.url), 'utf8'),
  fs.readFileSync(new URL('../components/me/TeacherMeTools.tsx', import.meta.url), 'utf8'),
].join('\n');
const assetsSource = fs.readFileSync(new URL('../assets/images.ts', import.meta.url), 'utf8');
const appSource = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8') + '\n' + fs.readFileSync(new URL('../data/teacherProfile.ts', import.meta.url), 'utf8');
const outlinePressClass = 'active:bg-[var(--tm-bg-surface-soft)]';

const requireText = (haystack, needle, message) => {
  if (!haystack.includes(needle)) throw new Error(message);
};

const primaryToolsSource = source.slice(source.indexOf('const allPrimaryTools'), source.indexOf('const primaryTools ='));
const expectedPrimaryToolOrder = ['班主任助理', '校长助理', '学生评价报表', '班级评价报表', '期末报告'];
let previousPrimaryToolIndex = -1;
for (const title of expectedPrimaryToolOrder) {
  const currentIndex = primaryToolsSource.indexOf(`title: '${title}'`);
  if (currentIndex <= previousPrimaryToolIndex) throw new Error(`管理工具顺序错误：${title}`);
  previousPrimaryToolIndex = currentIndex;
}

requireText(assetsSource, 'teacher-default-avatar.png', '老师默认头像应使用统一的小鹿 IP 资源。');
requireText(source, 'teacherProfile.avatar', '头像必须保持独立真实数据区域，不能固化在整卡图片里。');
requireText(source, 'src={teacherProfile.avatar}', '我的页应直接展示教师资料头像，以支持老师自行更换。');
requireText(source, 'object-cover object-center', '教师头像图片应覆盖圆形容器，不能使用 object-contain 留白。');
requireText(source, "teacherProfile.name || '刘飞'", '姓名应保持独立文本区域，并使用学校版姓名作为缺省值。');
requireText(appSource, "name: '刘飞'", '学校版教师姓名应为刘飞。');
requireText(appSource, "name: '大飞'", '个人版教师姓名应为大飞。');
requireText(appSource, 'avatar: ASSETS.AVATAR.TEACHER_DEFAULT', '所有老师资料应统一继承小鹿默认头像。');
requireText(source, 'text-[22px] font-extrabold leading-tight tracking-tight text-[var(--tm-text-primary)]', '我的页面教师姓名字号应保持 22px，并使用品牌中性色 Token。');
requireText(source, '编辑教师信息', '编辑按钮应保持独立可点击区域。');
requireText(source, 'onClick={onEditTeacherProfile}', '点击教师姓名应进入编辑教师信息页。');
requireText(source, 'aria-label="编辑姓名"', '教师姓名入口应具备明确的无障碍标签。');
requireText(source, 'flex min-h-11 max-w-full items-center text-left', '教师姓名入口应保留 44 像素触控区域。');
requireText(appSource, 'return <TeacherMobileScreenBackground variant="me" />', '我的页面屏幕级背景应使用专属背景变体。');
const screenBackgroundSource = fs.readFileSync(new URL('../components/TeacherMobileScreenBackground.tsx', import.meta.url), 'utf8');
requireText(screenBackgroundSource, 'bg-[var(--tm-me-gradient-base)]', '我的页面屏幕级背景应使用方案八的专属背景 Token。');
requireText(screenBackgroundSource, 'radial-gradient(ellipse 84% 50% at -8% 24%', '我的页面应使用方案八的弥散渐变结构。');
requireText(screenBackgroundSource, 'linear-gradient(180deg, transparent 52%, var(--tm-me-gradient-tail-field) 100%)', '我的页面下半屏应延续当前辅助色的极浅续色，避免白卡落在纯白背景上。');
requireText(source, 'flex min-h-[132px] items-center', '教师信息区应保留适度高度，并将内容垂直居中。');
requireText(source, 'Camera', '教师头像右下角应使用相机图标。');
requireText(source, 'border border-white bg-white text-[var(--tm-action-icon-neutral)]', '我的页头像相机图标应使用白色实底和中性冷灰图标，适配多套学校主题背景。');
requireText(source, "const settingsButtonClass = 'flex h-11 w-11 shrink-0 items-center justify-end text-[var(--tm-text-secondary)]';", '设置图标应在姓名行内占据独立触控区域，右侧与卡片对齐，并与教师姓名视觉居中。');
requireText(source, 'aria-label="设置"', '我的页应保留设置入口的无障碍名称。');
requireText(source, 'Settings className="h-[22px] w-[22px]"', '设置图标应在原 20px 基础上放大 10%。');
requireText(source, '成都市未来实验小学', '教师信息区应保留学校/来源切换入口。');
requireText(source, '管理工具', '我的页应将常用功能分组改为管理工具。');
requireText(source, '更多工具', '我的页应将更多功能分组改为更多工具。');
requireText(source, 'h-[38px] w-[38px] shrink-0 items-center justify-center', '更多工具图标应在 38 像素区内居中。');
requireText(source, "isOutline ? 'text-[var(--tm-action-icon-neutral)]'", '更多工具应统一使用无底色的冷灰图标。');
requireText(source, 'size={isOutline ? 22 : 19}', '更多工具图标应为 22 像素。');
requireText(source, 'strokeWidth={isOutline ? 2 : 2.35}', '更多工具应使用 2 像素描边。');
requireText(source, 'absoluteStrokeWidth={isOutline}', '更多工具图标放大时应保持指定线宽。');
requireText(source, 'whitespace-normal text-[var(--tm-text-primary)]', '更多工具名称应在窄屏可换行，并使用高对比度的深灰文字。');
requireText(source, `isOutline ? '${outlinePressClass}`, '更多工具应提供浅灰按压反馈。');
requireText(source, '<ToolGrid items={primaryTools} columns={4} />', '管理工具应显式保持每行 4 个入口。');
requireText(source, '<ToolGrid items={moreTools} columns={4} variant="outline" />', '更多工具应使用四列线描网格。');
requireText(source, "title: '作业录入'", '作业录入入口应保留完整的无障碍名称。');
requireText(source, 'onClick: onOpenHomeworkBatchImport', '作业录入入口应进入批量录入页面。');
requireText(source, "labelLines: ['作业录入']", '更多工具中的作业入口应使用四字单行文案。');
requireText(source, "gap-x-3 ${variant === 'primary' ? 'gap-y-4' : 'gap-y-3'} mb-[var(--tm-space-1)]", '管理工具应使用 16px 原始行距，更多工具保持 12px，并统一增加 4px 底部留白。');
requireText(source, "isSecondary ? 'min-h-[72px]' : 'min-h-[82px]'", '更多工具和管理工具入口应分别保留 72px 与 82px 稳定高度。');
requireText(source, 'rounded-[var(--tm-radius-control-compact)] py-1 text-center', '工具入口应增加上下各 4px 的内部留白。');
requireText(source, 'text-[12px] font-medium leading-[18px]', '管理工具和更多工具标签应统一使用 500 标准基准字重。');
requireText(source, '学生评价报表', '管理工具应包含学生评价报表。');
requireText(source, "labelLines: ['学评报表']", '学生评价报表入口应使用四字单行文案。');
requireText(source, "labelLines: ['班评报表']", '班级评价报表入口应使用四字单行文案。');
requireText(source, 'gap-x-3', '工具网格应保持 12px 横向间距。');
requireText(source, '期末报告', '管理工具应包含期末报告。');
requireText(source, "const reportToolImageClass = 'h-14 w-14 max-w-none rounded-[var(--tm-radius-inner)] object-cover';", '评价报表和期末报告图片应适度补偿资源留白，并与文字保持安全间距。');
requireText(source, 'imageClassName: reportToolImageClass', '评价报表和期末报告入口应使用统一的放大图标样式。');
requireText(source, "title: '班主任助理'", '管理工具中班主任助理入口名称不应继续带 AI 前缀。');
requireText(source, "title: '校长助理'", '管理工具中校长助理入口名称不应继续带 AI 前缀。');
requireText(assetsSource, 'ai-art-badge.png', 'AI 角标应使用 pic 生成的独立艺术字资源。');
requireText(source, "imageBadgeSrc: ASSETS.MANAGEMENT.AI_ART_BADGE", 'AI 助理类图标右下角应展示独立 AI 图片角标。');
requireText(source, "const assistantToolImageClass = 'h-12 w-12 rounded-[var(--tm-radius-inner)] object-cover';", 'AI 助理图标应直接裁切图片，并使用统一圆角 Token。');
requireText(source, 'imageClassName: assistantToolImageClass', '班主任助理和校长助理应使用统一的无边框图标样式。');
requireText(source, 'overflow-visible rounded-[var(--tm-radius-inner)]', '图片工具图标容器应允许 AI 角标一半露出图标外部。');
requireText(source, 'absolute -bottom-1 -right-2 h-6 w-6', 'AI 角标应定位在图标右下角，并与文字保持 4px 间距。');
requireText(source, '科目管理', '更多工具应包含科目管理。');
requireText(source, '部门管理', '更多工具应包含部门管理。');
requireText(source, '成长币发放', '更多工具应包含使用当前统一文案的成长币发放。');
requireText(source, '建议反馈', '更多工具应包含建议反馈。');
requireText(source, "const toolCardSurfaceClass = 'bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card-ambient)]';", '“我的”页工具卡应使用不透明白色表面和克制的氛围背景卡片阴影 Token。');
requireText(source, 'rounded-[var(--tm-radius-card-compact)] p-4 ${toolCardSurfaceClass}', '管理工具、更多工具卡片应共享紧凑内边距、统一圆角和卡片表面。');
requireText(source, 'className="relative overflow-hidden bg-transparent font-sans', '我的页不应重复增加底部安全留白。');
requireText(source, 'min-h-12 w-full items-center gap-3 rounded-[var(--tm-radius-card-compact)]', '待填写采集应收紧为 48px 紧凑待办卡。');
requireText(source, 'h-8 w-8 shrink-0 items-center justify-center', '待办卡图标底座应与紧凑高度匹配。');
requireText(source, 'px-4 text-left ${toolCardSurfaceClass}', '待填写采集卡片应共享无显性描边的卡片表面。');
requireText(source, 'onClick={onEditTeacherProfile}', '头像和编辑按钮应进入编辑教师信息页。');

if (source.includes('我的文件')) {
  throw new Error('我的页工具区不应继续展示我的文件入口。');
}

if (source.includes('成都七中初中附属小学')) {
  throw new Error('我的页不应展示与切换学校入口重复的学校文案。');
}

if (source.includes('ShieldCheck')) {
  throw new Error('教师头像右下角不应继续使用认证盾牌图标，应改为相机图标。');
}

if (source.includes('扫一扫') || source.includes('showDemoFeedback')) {
  throw new Error('我的页顶部不应继续展示扫一扫入口或保留无用演示逻辑。');
}

if (source.includes('ToolSection title="常用功能"') || source.includes('ToolSection title="更多功能"')) {
  throw new Error('我的页工具分组标题不应继续使用常用功能/更多功能。');
}

if (source.includes("title: 'AI校长助理'")) {
  throw new Error('校长助理入口名称不应继续显示为 AI校长助理。');
}

if (source.includes("title: 'AI班主任助理'")) {
  throw new Error('班主任助理入口名称不应继续显示为 AI班主任助理。');
}

if (source.includes('min-h-9 max-w-[92px]')) {
  throw new Error('工具短标题不应统一预留双行高度。');
}

if (source.includes('pb-24') || source.includes('<div className="h-10" />')) {
  throw new Error('我的页底部安全留白应由全局滚动容器统一提供。');
}

if ((source.match(/imageClassName: reportToolImageClass/g) ?? []).length !== 3) {
  throw new Error('学生评价报表、班级评价报表和期末报告应同时使用放大图标样式。');
}

if ((source.match(/imageClassName: assistantToolImageClass/g) ?? []).length !== 2) {
  throw new Error('统一班主任助理入口和校长助理应同时使用无边框图标样式。');
}

if (source.includes('top-11 h-px bg-gradient-to-r')) {
  throw new Error('工具卡片标题区域不应保留横向装饰线。');
}

if (source.includes('bg-[#EEF7FF]') || source.includes('text-[#2F9FF4]') || source.includes('bg-[var(--tm-platform-bluetooth)]')) {
  throw new Error('更多工具中的蓝牙图标应和其他工具一样使用无底色的冷灰图标。');
}

if (source.includes('secondaryIconToneClass') || source.includes("tone: 'secondary'") || source.includes("tone: 'reward'")) {
  throw new Error('更多工具图标不应再保留橙色或金色前景配置。');
}

if (source.includes('TEACHER_ME_HERO_CARD')) {
  throw new Error('不应使用整张教师卡片截图，头像/姓名/学校/按钮必须独立渲染。');
}

if (appSource.includes('ASSETS.MANAGEMENT.TEACHER_ME_PAGE_BG')) {
  throw new Error('我的页面不应继续渲染图片背景。');
}

if (source.includes('bg-gradient-to-br from-blue-600 to-cyan-500')) {
  throw new Error('教师卡片不应继续使用旧的深蓝整卡渐变。');
}

if (source.includes('ASSETS.MANAGEMENT.TEACHER_ME_HERO_BG')) {
  throw new Error('方案 7 还原后，老师信息区不应再使用整张教师卡背景图。');
}

if (appSource.includes('radial-gradient(circle_at_18%_6%')) {
  throw new Error('我的页面业务入口不应直接声明渐变，应统一交给公共背景组件。');
}

if (source.includes('pointer-events-none absolute -left-24 -right-28 top-0')) {
  throw new Error('我的页背景图层不应放在滚动内容内部。');
}

if (source.includes('bg-[#F4FCFF]')) {
  throw new Error('我的页根容器不应使用纯色底覆盖手机壳背景。');
}

const sourceWithoutOutlinePress = source.replace(outlinePressClass, '');
for (const forbidden of ['active:scale', 'active:bg', 'active:text', 'active:opacity', 'group-active:scale', 'group-active:bg', 'group-active:text']) {
  if (sourceWithoutOutlinePress.includes(forbidden)) {
    throw new Error(`我的页存在额外的点击控件按压样式：${forbidden}`);
  }
}

if (source.includes("const toolCardSurfaceClass = 'bg-[var(--tm-bg-surface-glass)]") || source.includes("[box-shadow:var(--tm-shadow-card)] backdrop-blur-sm")) {
  throw new Error('我的页工具卡不应继续使用会混入渐变底色的半透明玻璃表面。');
}

if (source.includes('${phoneText.pageTitle} text-slate-950')) {
  throw new Error('我的页面教师姓名不应继续使用全局 pageTitle 24px。');
}

console.log('MeView option 7 restoration assertions passed');
