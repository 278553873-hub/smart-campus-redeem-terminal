import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './mobile-app/domain/studentCardDisplay.ts';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const { getStudentCardDisplaySettings, getStudentCardTotalScore, STUDENT_TOTAL_DISPLAY_OPTIONS } =
  await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

assert.deepEqual(STUDENT_TOTAL_DISPLAY_OPTIONS.map(item => item.label), [
  '图标', '总分', '总分+基础分',
]);
for (const form of ['icon', 'score', 'scoreWithBase']) {
  const disabled = getStudentCardDisplaySettings({ showLevel: false, levelForm: form });
  assert.equal(disabled.levelForm, form, '关闭总开关应保留选择');
  assert.equal(getStudentCardDisplaySettings({ ...disabled, showLevel: true }).levelForm, form);
}
assert.equal(getStudentCardDisplaySettings().levelForm, 'icon');
assert.equal(getStudentCardDisplaySettings({ levelForm: 'score' }).levelForm, 'score');
assert.equal(getStudentCardDisplaySettings({ levelForm: 'score' }).showFullStudentNo, false);
assert.equal(getStudentCardDisplaySettings({ showFullStudentNo: true }).showFullStudentNo, true);
assert.equal(getStudentCardDisplaySettings({ showFullStudentNo: true }).showGender, false);
assert.equal(getStudentCardDisplaySettings({ showGender: true }).showFullStudentNo, false);
assert.equal(getStudentCardDisplaySettings({ showGender: true }).showGender, true);
assert.equal(getStudentCardTotalScore(15, 'score', 100), 15);
assert.equal(getStudentCardTotalScore(15, 'scoreWithBase', 100), 115);
assert.equal(getStudentCardTotalScore(0, 'scoreWithBase', 60), 60);
assert.equal(getStudentCardTotalScore(-105, 'scoreWithBase', 100), -5);
assert.equal(getStudentCardTotalScore(2.5, 'scoreWithBase', 60), 62.5);
console.log('学生卡片总分口径、基础分、负分与配置兼容检查通过');

const renderBundle = await build({
  stdin: {
    contents: `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server.browser';
      import Settings from './mobile-app/components/student-performance/CardLevelDisplaySettings';
      import MobileCard from './mobile-app/components/student/StudentRosterCard';
      import IdentitySettings from './mobile-app/components/student/StudentIdentityDisplaySettings';
      import DesktopCard from './components/classroom/ClassroomStudentCard';
      export { teacherBrandCssVariables } from './mobile-app/styles/teacherMobileTokens';
      export { classReportV2YellowVariables, leaderReportSkyVariables } from './mobile-app/styles/teacherMobileYellowTheme';
      export const render = (name, props) => renderToStaticMarkup(React.createElement({Settings, MobileCard, IdentitySettings, DesktopCard}[name], props));
    `,
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, platform: 'node', format: 'esm', jsx: 'automatic',
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl', '.css': 'empty' },
});
const { render, teacherBrandCssVariables, classReportV2YellowVariables, leaderReportSkyVariables } =
  await import(`data:text/javascript;base64,${Buffer.from(renderBundle.outputFiles[0].text).toString('base64')}`);
assert.equal(
  teacherBrandCssVariables['--tm-student-card-gender-male-bg'],
  `linear-gradient(145deg, ${leaderReportSkyVariables['--tm-leader-overview-sky-dot']}, ${leaderReportSkyVariables['--tm-domain-accent']})`,
  '男生角标使用学生评价报表的两档蓝色渐变',
);
assert.equal(
  teacherBrandCssVariables['--tm-student-card-gender-female-bg'],
  `linear-gradient(145deg, ${classReportV2YellowVariables['--tm-chart-negative']}, ${classReportV2YellowVariables['--tm-chart-negative-text']})`,
  '女生角标使用班级评价报表的两档红色渐变',
);
const onChange = () => {};
const identitySettingsHtml = render('IdentitySettings', {
  settings: getStudentCardDisplaySettings({ showGender: true }),
  onChange,
});
assert.match(identitySettingsHtml, /role="switch" aria-checked="false"[^>]*>[\s\S]*?显示完整学号[\s\S]*?role="switch" aria-checked="true"[^>]*>[\s\S]*?显示性别/, '显示性别应位于完整学号下方，并可独立开启');
const settingsHtml = render('Settings', { showLevel: true, levelForm: 'scoreWithBase', onChange });
for (const option of STUDENT_TOTAL_DISPLAY_OPTIONS) assert.ok(settingsHtml.includes(option.label));
assert.equal((settingsHtml.match(/aria-pressed=/g) ?? []).length, 3);
assert.ok(settingsHtml.includes("data-sliding-indicator"));
assert.ok(!settingsHtml.includes("type=\"radio\""));
assert.ok(!render('Settings', { showLevel: false, levelForm: 'scoreWithBase', onChange }).includes('type="radio"'));
assert.ok(!render('Settings', { target: 'group', showLevel: true, levelForm: 'score', onChange }).includes('含基础分'));
for (const name of ['MobileCard', 'DesktopCard']) {
  const props = {
    student: { id: '1', name: '测试学生', studentNo: '01', gender: 'male', baseScore: 60 },
    index: 0,
    performance: { netScore: 15, praiseScore: 20, criticismScore: 5 },
    displaySettings: getStudentCardDisplaySettings({ levelForm: 'scoreWithBase' }),
    onClick: onChange,
  };
  const html = render(name, props);
  assert.ok(html.includes('总分（含基础分）75分'), `${name}应显示学校实际基础分加净得分`);
  assert.ok(html.includes('>75</span>'), `${name}应渲染正确总分`);
  const withoutBase = render(name, { ...props, displaySettings: { ...props.displaySettings, levelForm: 'score' } });
  assert.ok(withoutBase.includes('总分（不含基础分）15分'));
}

const longStudentNo = '001234567890123456789012345678';
const rosterProps = {
  student: { id: 'internal-student-id', studentNo: longStudentNo, name: '测试学生', gender: 'male' },
  index: 0,
  performance: { netScore: 15, praiseScore: 20, criticismScore: 5 },
  displaySettings: getStudentCardDisplaySettings({ levelForm: 'score' }),
  onClick: onChange,
};
const visibleStudentNo = `>${longStudentNo}</span>`;
const defaultRosterHtml = render('MobileCard', rosterProps);
assert.ok(!defaultRosterHtml.includes(visibleStudentNo), '默认不显示完整学号');
assert.ok(defaultRosterHtml.includes(`学号${longStudentNo}`), '关闭开关时保留读屏学号');
assert.doesNotMatch(defaultRosterHtml, /data-gender-icon|，男生|，女生/, '关闭性别开关时不展示或播报性别角标');
const genderSettings = { ...rosterProps.displaySettings, showGender: true };
for (const [gender, label] of [['male', '男生'], ['female', '女生']]) {
  const genderHtml = render('MobileCard', { ...rosterProps, student: { ...rosterProps.student, gender }, displaySettings: genderSettings });
  assert.ok(genderHtml.includes(`data-gender-icon="${gender}"`) && genderHtml.includes(`，${label}`), `开启时显示并播报${label}标识`);
  const badgeClassName = genderHtml.match(/<span aria-hidden="true" class="([^"]*pointer-events-none[^"]*)">/)?.[1] ?? '';
  assert.ok(badgeClassName.includes(`[background-image:var(--tm-student-card-gender-${gender}-bg)]`), `${label}角标应使用对应的渐变圆底`);
  assert.ok(badgeClassName.includes('h-3.5 w-3.5'), '性别角标圆底使用14像素尺寸');
  assert.doesNotMatch(badgeClassName, /(?:^|\s)border(?:-|\s|$)/, '性别角标不应使用边框');
  assert.match(genderHtml, /<svg data-gender-icon="(?:male|female)" class="h-2\.5 w-2\.5 text-white"[^>]+stroke-linecap="round" stroke-linejoin="round"/, '性别角标使用10像素白色圆角矢量图标');
  assert.ok(!genderHtml.includes(visibleStudentNo), '开启显示性别不影响完整学号');
}
const missingGenderHtml = render('MobileCard', { ...rosterProps, student: { ...rosterProps.student, gender: undefined }, displaySettings: genderSettings });
assert.doesNotMatch(missingGenderHtml, /data-gender-icon|，男生|，女生/, '旧资料未登记性别时省略角标和读屏标识');
const fullNoSettings = { ...rosterProps.displaySettings, showFullStudentNo: true };
const fullNoRosterHtml = render('MobileCard', { ...rosterProps, displaySettings: fullNoSettings });
assert.ok(fullNoRosterHtml.includes(visibleStudentNo), '完整显示学号并保留前导零');
assert.ok(fullNoRosterHtml.includes('>78</span>'), '同时保留姓名旁的两位班内号');
const scorePosition = fullNoRosterHtml.indexOf('>15</span>');
const avatarPosition = fullNoRosterHtml.indexOf('h-[50px]');
const fullNoPosition = fullNoRosterHtml.indexOf(visibleStudentNo);
assert.ok(scorePosition >= 0 && scorePosition < fullNoPosition && fullNoPosition < avatarPosition, '完整学号位于总分下方、头像上方');
const fullNoWithoutScoreHtml = render('MobileCard', {
  ...rosterProps,
  displaySettings: { ...fullNoSettings, showLevel: false, showEvaluation: false },
});
assert.ok(fullNoWithoutScoreHtml.includes(visibleStudentNo), '只开启完整学号时仍显示完整学号');
assert.ok(fullNoWithoutScoreHtml.includes('h-[50px] w-[50px]'), '无进度环时头像外盒收缩为50像素以释放底部留白');
assert.ok(fullNoWithoutScoreHtml.includes('items-center gap-[5px]'), '仅展示完整学号、头像、姓名时应保留5像素间距');
assert.ok(fullNoWithoutScoreHtml.includes('leading-none'), '完整学号纯数字行应使用紧凑行高消除多余隐形留白');
assert.ok(fullNoWithoutScoreHtml.includes('rounded-[var(--tm-student-card-radius)]'), '学生花名册卡片应消费8像素组件圆角令牌');
for (const [name, showFullStudentNo] of [['古力格娜·努尔特列克', false], ['吾那尔·叶尔包勒', true]]) {
  const longNameHtml = render('MobileCard', {
    ...rosterProps,
    student: { ...rosterProps.student, name },
    displaySettings: getStudentCardDisplaySettings({ showLevel: false, showEvaluation: false, showFullStudentNo }),
  });
  const identityHtml = longNameHtml.match(/<span class="w-full shrink-0 whitespace-normal[^"]*"[^>]*>[\s\S]*?<\/span><\/span>[^<]*<\/span>/)?.[0] ?? '';
  assert.ok(identityHtml.includes(`</span>${name}</span>`), '学生卡片正文应显示完整姓名和间隔号');
  assert.ok(identityHtml.includes('[overflow-wrap:anywhere]') && !identityHtml.includes('truncate'), '长姓名应随卡片可用宽度换行');
  assert.match(longNameHtml, /min-h-\[(?:calc\()?var\(--tm-student-card-base-height\)/, '学生卡片应使用最小高度为多行姓名留出空间');
  assert.ok(longNameHtml.includes('py-[var(--tm-space-2)]'), '多行姓名卡片应在顶部和底部保留8像素留白');
}
const iconLevelWithFullNoHtml = render('MobileCard', {
  ...rosterProps,
  displaySettings: { ...fullNoSettings, showLevel: true, levelForm: 'icon' },
});
assert.ok(iconLevelWithFullNoHtml.includes('h-[58px] w-[58px]'), '开启等级图标进度环时头像外盒保持58像素容纳外环');
assert.ok(!render('MobileCard', {
  ...rosterProps,
  student: { ...rosterProps.student, studentNo: undefined },
  displaySettings: fullNoSettings,
}).includes('>internal-student-id</span>'), '缺少学号时不把内部编号显示为完整学号');
console.log('两端学生卡片和设置组件真实渲染检查通过');
// React 浏览器服务端渲染器会保留调度端口，完成同步断言后结束检查进程。
process.exit(0);
