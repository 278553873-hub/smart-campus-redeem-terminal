import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getTeacherSpaceMenuPolicy } from '../../domain/teacherSpaceAccess.ts';

const sheetSource = fs.readFileSync(new URL('./PcPortalSheet.tsx', import.meta.url), 'utf8');
const serviceCardSource = fs.readFileSync(new URL('./TeacherMeServiceCard.tsx', import.meta.url), 'utf8');
const meSource = fs.readFileSync(new URL('../../views/MeView.tsx', import.meta.url), 'utf8');
const appSource = fs.readFileSync(new URL('../../App.tsx', import.meta.url), 'utf8');

const requireText = (haystack, needle, message) => {
  assert.ok(haystack.includes(needle), message);
};

// 1. 个人版、协作版、学校版各角色均通过独立 serviceTools 展示电脑端与建议反馈，不再混入更多工具宫格
for (const [type, role] of [
  ['personal', 'owner'],
  ['collaboration', 'collaborator'],
  ['school', 'administrator'],
  ['school', 'leader'],
  ['school', 'homeroomTeacher'],
  ['school', 'teacher'],
]) {
  const policy = getTeacherSpaceMenuPolicy({ id: `${type}-${role}`, title: '测试来源', type, role });
  assert.deepEqual(policy.serviceTools, ['pcPortal', 'suggestionFeedback'], `${type}/${role} 应在底部双卡中展示电脑端与建议反馈。`);
  assert.equal(policy.moreTools.includes('pcPortal'), false, `${type}/${role} 不应将电脑端混入更多工具宫格。`);
  assert.equal(policy.moreTools.includes('suggestionFeedback'), false, `${type}/${role} 不应将建议反馈混入更多工具宫格。`);
}

// 2. MeView 底部使用无标题并排双卡承载电脑端与建议反馈
const moreToolsSource = meSource.slice(meSource.indexOf('const allMoreTools'), meSource.indexOf('const moreTools ='));
assert.equal(moreToolsSource.includes("id: 'pcPortal'"), false, '更多工具宫格不应包含电脑端入口。');
assert.equal(moreToolsSource.includes("id: 'suggestionFeedback'"), false, '更多工具宫格不应包含建议反馈入口。');

const serviceToolsSource = meSource.slice(meSource.indexOf('const allServiceTools'), meSource.indexOf('const serviceTools:'));
requireText(serviceToolsSource, "id: 'pcPortal'", '底部服务卡应包含电脑端入口。');
requireText(serviceToolsSource, "title: '电脑端'", '电脑端入口应展示简洁标题。');
requireText(serviceToolsSource, "tone: 'neutral'", '底部服务入口应统一使用克制的温润冷灰微光风格。');
requireText(serviceToolsSource, 'onClick: onOpenPcPortal', '点击电脑端应打开电脑端引导弹窗。');
requireText(serviceToolsSource, "id: 'suggestionFeedback'", '底部服务卡应承接建议反馈入口。');
requireText(meSource, '<TeacherMeServiceCard items={serviceTools} />', '我的页底部应渲染极净服务列表卡。');
assert.equal(meSource.includes('平台服务'), false, '我的页不应再展示生硬的「平台服务」大标题。');

// 3. 底部服务卡与精简弹窗均严格遵循设计令牌与公共组件规范
requireText(serviceCardSource, 'tm-me-list-row', '底部快捷服务应采用极净列表行布局。');
requireText(serviceCardSource, 'tm-me-list-icon', '底部服务图标应统一使用去底块纯线性图标样式。');
const cssSource = fs.readFileSync(new URL('./TeacherMe.css', import.meta.url), 'utf8');
assert.equal(cssSource.includes('--tm-me-svc-slate-'), false, '底部服务图标不应再使用旧微立体渐变底块 Token。');
requireText(cssSource, '.tm-me-list-icon {\n  display: flex;\n  width: 20px;\n  height: 20px;\n  flex-shrink: 0;\n  align-items: center;\n  justify-content: center;\n  color: var(--tm-me-tool-tray-icon);\n}', '底部服务图标应去底块并复用与更多工具同色的纯线性样式。');
assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(serviceCardSource), false, 'TeacherMeServiceCard 不应写死十六进制色值。');

requireText(sheetSource, "import MobileBottomSheet from '../ui/MobileBottomSheet';", '电脑端引导弹窗应复用公共 MobileBottomSheet。');
requireText(sheetSource, 'mobileSheetActionClass', '主操作按钮应复用公共底部弹窗按钮尺寸规范。');
requireText(sheetSource, 'bg-[var(--tm-brand-primary)]', '复制主按钮应使用晨光晴金品牌实底。');
requireText(sheetSource, 'text-[var(--tm-brand-primary-foreground)]', '亮金底按钮文字必须使用深棕金高对比色，禁止配白字。');
requireText(sheetSource, "export const TEACHER_PC_PORTAL_URL = 'https://edu.letuzhixing.com';", '电脑端网址应使用正式域名 https://edu.letuzhixing.com。');
assert.equal(sheetSource.includes('个人版与学校版共用同一网址'), false, '弹窗应保持极简，不再展示多余说明废话。');
requireText(sheetSource, '文件传输助手', '弹窗应引导用户发到微信文件传输助手在电脑端打开。');
requireText(sheetSource, "footerTone=\"glass\"", '电脑端弹窗底部按钮栏应使用白色底，与弹窗主体保持一致。');
requireText(sheetSource, "<span>{copied ? '已复制' : '复制电脑端网址'}</span>", '点击复制后按钮文案应保持为「已复制」且不禁用重复点击。');
assert.equal(sheetSource.includes('setTimeout'), false, '复制后按钮变为「已复制」后不应自动计时恢复。');
assert.equal(appSource.includes('已复制网址，可发到微信文件传输助手在电脑打开'), false, '复制电脑端网址不应再触发 Toast 轻提示。');
assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(sheetSource), false, 'PcPortalSheet 不应写死十六进制色值。');

// 4. App 挂载电脑端引导弹窗
requireText(appSource, "import PcPortalSheet from './components/me/PcPortalSheet';", 'App 应导入 PcPortalSheet。');
requireText(appSource, 'onOpenPcPortal={() => setShowPcPortalSheet(true)}', 'MeView 应接入打开电脑端弹窗状态。');
requireText(appSource, '<PcPortalSheet', 'App 应在我的页面挂载电脑端引导弹窗。');

console.log('PcPortalSheet & dual-card TeacherMeServiceCard assertions passed');
