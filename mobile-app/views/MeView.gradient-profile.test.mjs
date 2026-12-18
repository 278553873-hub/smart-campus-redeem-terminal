import fs from 'node:fs';

const meViewSource = fs.readFileSync(new URL('./MeView.tsx', import.meta.url), 'utf8');
const toolsSource = fs.readFileSync(new URL('../components/me/TeacherMeTools.tsx', import.meta.url), 'utf8');
const serviceSource = fs.readFileSync(new URL('../components/me/TeacherMeServiceCard.tsx', import.meta.url), 'utf8');
const cssSource = fs.readFileSync(new URL('../components/me/TeacherMe.css', import.meta.url), 'utf8');
const source = [meViewSource, toolsSource, serviceSource].join('\n');
const assetsSource = fs.readFileSync(new URL('../assets/images.ts', import.meta.url), 'utf8');
const appSource = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8') + '\n' + fs.readFileSync(new URL('../data/teacherProfile.ts', import.meta.url), 'utf8');
const screenBackgroundSource = fs.readFileSync(new URL('../components/TeacherMobileScreenBackground.tsx', import.meta.url), 'utf8');

const requireText = (haystack, needle, message) => {
  if (!haystack.includes(needle)) throw new Error(message);
};

const forbidText = (haystack, needle, message) => {
  if (haystack.includes(needle)) throw new Error(message);
};

// 1. 顶部身份区：零修饰纯圆头像、合规 700 字重姓名、清晰编辑入口、弱化系统设置、文字行学校切换
requireText(assetsSource, 'teacher-default-avatar.png', '老师默认头像应使用统一的小鹿 IP 资源。');
requireText(meViewSource, 'src={teacherProfile.avatar}', '我的页应直接展示教师资料头像，以支持老师自行更换。');
requireText(meViewSource, 'object-cover object-center', '教师头像图片应覆盖圆形容器，不能使用 object-contain 留白。');
requireText(meViewSource, "teacherProfile.name || '刘飞'", '姓名应保持独立文本区域，并使用学校版姓名作为缺省值。');
requireText(meViewSource, 'text-[20px] font-bold leading-[26px] tracking-tight text-[var(--tm-text-primary)]', '我的页教师姓名应使用合规 700 字重和主文字色 Token。');
requireText(meViewSource, 'pt-[max(20px,calc(var(--mini-program-title-bar-height,44px)+6px))]', '顶部教师信息区必须避让微信小程序右上角胶囊高度。');
requireText(meViewSource, 'aria-label="编辑教师信息"', '头像应保持独立编辑入口。');
requireText(meViewSource, 'aria-label="编辑姓名"', '教师姓名应保持独立编辑入口。');
requireText(meViewSource, 'aria-label="编辑个人资料"', '顶部右侧应提供清晰的编辑入口。');
requireText(meViewSource, "id: 'settings'", '设置入口应位于建议反馈下方的底部服务列表中。');
requireText(meViewSource, "ariaLabel: '设置'", '我的页应保留设置入口的无障碍名称。');
requireText(meViewSource, 'variant="inline"', '学校/空间来源应以文字行与倒三角方式呈现，不使用厚重胶囊。');
requireText(meViewSource, 'canSwitch={canSwitchSpace}', '仅在存在多个可切换空间时展示切换倒三角。');
requireText(appSource, 'canSwitchSpace={teacherSpaceOptions.length > 1}', 'App 应根据空间总数向我的页传入是否可切换。');
forbidText(meViewSource, 'Camera', '零修饰头像不应再叠加相机角标。');
forbidText(meViewSource, 'font-extrabold', '禁止使用超出 500/600/700 规范的 800 字重。');

// 2. 背景与轻磨砂卡片
requireText(appSource, 'return <TeacherMobileScreenBackground variant="me" />', '我的页面屏幕级背景应使用专属背景变体。');
requireText(screenBackgroundSource, 'bg-[var(--tm-me-gradient-page-end)]', '我的页面下半屏应稳定落回晴空冷灰底盘。');
requireText(cssSource, '.tm-me-frosted-card', '我的页卡片应使用统一轻磨砂玻璃样式类。');

// 3. AI 助理区：始终保持 2 列半宽（单助理永不拉伸），移除果冻 AI 贴纸与多余描述
requireText(meViewSource, '<AssistantEntryRow items={assistantTools} />', 'AI 助理应独立渲染。');
requireText(cssSource, 'grid-template-columns: repeat(2, minmax(0, 1fr));', 'AI 助理应始终固定 2 列半宽规格，单助理不拉伸。');
forbidText(meViewSource, 'AI_ART_BADGE', 'AI 助理不应再叠加蓝紫果冻 AI 贴纸。');

// 4. 报表与报告：无冗余标题、4 列等宽（与更多工具对齐）、使用新生成光学玻璃图标、保留期末报告扫光提醒气泡
requireText(meViewSource, '<ReportEntryCard items={reportTools} />', '学评报表、班评报表、期末报告应使用无标题 4 列对齐卡。');
requireText(cssSource, '.tm-me-report-grid {\n  display: grid;\n  grid-template-columns: repeat(4, minmax(0, 1fr));', '独立助理方案下的报表卡片应固定 4 列，与下方更多工具垂直对齐。');
requireText(meViewSource, '<UnifiedCoreEntryCard', '我的页应支持切换为合并四列核心入口方案。');
requireText(meViewSource, '<AssistantEntryRow items={assistantTools} adaptive />', '我的页应支持自适应单助理横幅与双卡方案。');
requireText(meViewSource, '<ReportEntryCard items={reportTools} adaptive />', '我的页应支持自适应 1/2/3 项报表方案。');
requireText(cssSource, '.tm-me-ai-banner', '自适应方案应具备单助理专属全宽横幅样式。');
requireText(cssSource, '.tm-me-report-pair-grid', '自适应方案应具备 2 项报表 2x2 对称双卡样式。');
requireText(cssSource, '.tm-me-report-banner', '自适应方案应具备 1 项报表全宽横条样式。');
requireText(meViewSource, 'primaryItems={[...assistantTools, ...regularReportTools]}', '合并四列方案第一行应汇总 AI 助理与高频评价报表。');
requireText(meViewSource, 'secondaryItems={termReportTools}', '合并四列方案第二行应独立承接低频期末报告。');
requireText(cssSource, '.tm-me-unified-grid', '合并四列方案应使用 4 列网格样式。');
requireText(assetsSource, 'me-student-report-glass.png', '学评报表应接入新生成的光学玻璃图标。');
requireText(assetsSource, 'me-class-report-glass.png', '班评报表应接入新生成的光学玻璃图标。');
requireText(assetsSource, 'me-term-report-glass.png', '期末报告应接入新生成的光学玻璃图标。');
requireText(meViewSource, 'ASSETS.MANAGEMENT.ME_STUDENT_REPORT_GLASS', '学评报表应使用新光学玻璃图标。');
requireText(meViewSource, 'ASSETS.MANAGEMENT.ME_CLASS_REPORT_GLASS', '班评报表应使用新光学玻璃图标。');
requireText(meViewSource, 'ASSETS.MANAGEMENT.ME_TERM_REPORT_GLASS', '期末报告应使用新光学玻璃图标。');
requireText(toolsSource, '<ToolShimmerBadge', '期末报告应保留生成期扫光提醒气泡。');
requireText(meViewSource, "cornerBadgeText: termReportApplied ? '已申请' : (termReportApplyEnabled ? '可申请' : undefined)", '期末报告提醒气泡应跟随开放与申请状态（已申请不受后续关开关影响）。');

// 5. 更多工具：统一中性浅灰托盘（无颜色区分）、支持左右滑屏（仅底部圆点、无 1/2 文字提示）、修复撞图标
requireText(meViewSource, '<MoreToolsCard title="更多工具" items={moreTools} />', '更多工具应使用支持滑屏分页的统一卡片组件。');
requireText(toolsSource, 'tm-me-carousel', '更多工具超过 8 项时应支持左右滑动展示第二屏。');
requireText(toolsSource, 'tm-me-carousel-dots', '滑屏分页应仅通过底部圆点指示器表达。');
forbidText(toolsSource, '左滑更多', '更多工具右上角不应展示多余的 1/2 左滑提示。');
requireText(meViewSource, 'MessageCircleHeart', '家长记录设置应使用独立图标，不与部门管理撞图标。');
requireText(meViewSource, 'Network', '部门管理应使用组织架构图标，不与家长记录撞图标。');
requireText(meViewSource, '科目管理', '更多工具应包含科目管理。');
requireText(meViewSource, '部门管理', '更多工具应包含部门管理。');
requireText(meViewSource, '成长币发放', '更多工具应保留成长币发放的无障碍名称。');

// 6. 底部服务区：极净分组列表卡、无冗余副标题描述
requireText(serviceSource, 'tm-me-list-row', '底部服务入口应收口为极净列表行。');
forbidText(meViewSource, '网页版入口', '电脑端入口不应保留冗余副标题描述。');
forbidText(meViewSource, '意见与建议', '建议反馈入口不应保留冗余副标题描述。');

// 7. 清理历史遗留与禁止项
forbidText(source, 'text-[#595451]', '不应残留旧暖褐灰硬编码文字色。');
forbidText(source, '我的文件', '我的页工具区不应继续展示我的文件入口。');
forbidText(source, 'pb-24', '我的页底部安全留白应由全局滚动容器统一提供。');

console.log('MeView plan-1 glass redesign assertions passed');
