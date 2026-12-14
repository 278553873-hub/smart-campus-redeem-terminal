import assert from 'node:assert/strict';
import fs from 'node:fs';

const advertising = fs.readFileSync('components/operations-pc/OperationsAdvertising.tsx', 'utf8');
const operationsAdmin = fs.readFileSync('components/operations-pc/OperationsPcAdmin.tsx', 'utf8');
const operationsNav = fs.readFileSync('components/operations-pc/operationsNavigation.ts', 'utf8');
const schoolDashboard = fs.readFileSync('components/TeacherDashboard.tsx', 'utf8');

assert.match(operationsNav, /key: 'advertising',\s*title: '广告投放管理'/, '运营后台导航应保留广告投放管理入口。');
assert.match(operationsAdmin, /'advertising': OperationsAdvertising/, '运营后台应挂载广告投放管理页面组件。');
assert.doesNotMatch(schoolDashboard, /title: '运营中心'/, '学校后台不应继续保留运营中心菜单。');
assert.doesNotMatch(schoolDashboard, /'广告投放'/, '学校后台不应继续保留广告投放入口。');

assert.match(advertising, /campaignsAudienceOverlap\(item, campaignForm\)/, '冲突广告必须按投放对象筛选。');
assert.match(advertising, /同投放对象、同时段存在/, '冲突提示应说明投放对象和时间共同重叠。');
assert.match(advertising, /投放版本/, '冲突详情应展示投放版本。');
assert.match(advertising, /展示频率/, '冲突详情应展示展示频率。');
assert.match(advertising, /达到展示频率后自动展示下一个广告/, '冲突提示应说明广告达到频率后会继续展示下一条。');
assert.match(advertising, /老师下次进入时可继续看到其他广告/, '仅一次广告应说明老师后续仍能看到其他广告。');
assert.match(advertising, /广告状态筛选/, '广告列表应提供状态筛选。');
assert.match(advertising, /campaign\.publishStatus === 'online'/, '活动列表应使用上架状态展示和筛选。');
assert.match(advertising, /toggleCampaignPublishStatus/, '活动列表应支持上架和下架操作。');
assert.match(advertising, /暂无符合条件的广告/, '状态筛选无结果时应展示空状态。');
assert.match(advertising, /placeholder="搜索广告名称"/, '广告列表应提供独立的名称搜索。');
assert.match(advertising, /aria-label="广告列表筛选"/, '名称搜索和状态筛选应位于独立筛选栏。');
assert.match(advertising, /<Input[\s\S]*?value=\{campaignForm\.name\}/, '广告名称应使用 Arco 输入框。');
assert.match(advertising, /<InputNumber[\s\S]*?min=\{0\}[\s\S]*?max=\{99\}/, '优先级应使用 Arco 数字输入框。');
assert.match(advertising, /className="pc-form overflow-y-auto p-6"/, '广告配置表单应使用独立的可编辑态样式容器。');
assert.doesNotMatch(advertising, /活动类型/, '广告表单不应继续展示活动类型字段。');
assert.match(advertising, /建议尺寸 750 × 1000 px（3:4 竖版）/, '活动素材应提示建议上传尺寸。');
assert.match(advertising, /应用内弹窗/, '广告投放位应使用应用内弹窗文案。');
assert.match(advertising, /启动页/, '广告投放位应保留启动页文案。');
assert.match(advertising, /<Radio value="all">全部<\/Radio>/, '投放范围应支持全部版本。');
assert.match(advertising, /未付费个人/, '个人版投放应支持未付费个人范围。');
assert.match(advertising, /指定学校/, '学校版投放应支持指定学校范围。');
assert.match(advertising, /指定角色/, '学校版投放应支持指定角色范围。');
assert.match(advertising, /每周一次/, '展示频率应支持每周一次。');
assert.match(advertising, /全部页面/, '应用内弹窗应支持全部页面。');
assert.match(advertising, /指定页面/, '应用内弹窗应支持指定页面。');
assert.doesNotMatch(advertising, /展示频率<select/, '展示频率不应继续使用原生选择器。');
assert.doesNotMatch(advertising, /\{campaignStatusLabels\[status\]\}<\/div>/, '活动列表状态列不应展示投放中等时间状态文案。');
assert.match(advertising, /campaignPrioritySort/, '活动列表应维护优先级排序状态。');
assert.match(advertising, /aria-sort=\{campaignPrioritySort/, '优先级表头应暴露当前排序状态。');
assert.match(advertising, /b\.priority - a\.priority/, '优先级应支持从高到低排序。');
assert.match(advertising, /a\.priority - b\.priority/, '优先级应支持从低到高排序。');

console.log('运营后台广告投放管理与冲突提示断言通过');
