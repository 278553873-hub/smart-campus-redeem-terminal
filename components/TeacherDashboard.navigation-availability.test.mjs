import assert from 'node:assert/strict';
import fs from 'node:fs';

const schoolDashboard = fs.readFileSync('components/TeacherDashboard.tsx', 'utf8');

const availableBlockMatch = schoolDashboard.match(/const AVAILABLE_SCHOOL_MENUS = new Set\(\[([\s\S]*?)\]\);/);
assert.ok(availableBlockMatch, '学校后台应定义已设计页面的菜单白名单 AVAILABLE_SCHOOL_MENUS。');

const availableMenus = new Set(
  [...availableBlockMatch[1].matchAll(/'([^']+)'/g)].map(match => match[1]),
);

const expectedEnabledMenus = [
  '货柜超市', '成长币发放', '发币记录', '储蓄银行', '终端设备',
  '学生得分明细表',
  '学校基本信息', '角色管理', '考试等级管理',
  '期末报告配置',
  '成绩录入/查看', '作业数据', '成长数据设置', '成长数据导入',
];

const expectedDisabledMenus = [
  '学校驾驶舱', '评价记录明细表', '学期报告',
  '评价指标管理',
  '学期管理', '部门管理', '科目管理', '年级管理', '班级管理', '教师管理', '学生管理', '学生成绩管理',
  '学科指标',
  '资料文件',
];

for (const menu of expectedEnabledMenus) {
  assert.ok(availableMenus.has(menu), `已设计页面「${menu}」应在可用白名单中。`);
}

for (const menu of expectedDisabledMenus) {
  assert.ok(!availableMenus.has(menu), `未设计页面「${menu}」不应出现在可用白名单中，必须置灰禁用。`);
}

assert.match(schoolDashboard, /if \(!AVAILABLE_SCHOOL_MENUS\.has\(menu\) \|\| menu === activeMenu\) return;/, '点击未设计页面导航时应阻止切换。');
assert.match(schoolDashboard, /aria-disabled=\{isDisabled \|\| undefined\}/, '未设计页面导航应标记 aria-disabled。');
assert.match(schoolDashboard, /text-\[#C9CDD4\] cursor-not-allowed/, '未设计页面导航应呈现置灰禁用样式。');
assert.doesNotMatch(schoolDashboard, /模块打磨中/, '已置灰的占位菜单不应再保留“模块打磨中”兜底页。');

console.log('学校后台导航置灰与可用白名单断言通过');
