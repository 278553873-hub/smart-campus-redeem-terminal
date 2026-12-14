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
const {
  getStudentCardDisplaySettings,
  getStudentCardTotalScore,
  getVisibleStudentCardDisplaySettings,
  resolveStudentScoreLevelForm,
  shouldIncludeStudentBaseScore,
  withStudentScoreBasePreference,
  STUDENT_SCORE_DISPLAY_OPTIONS,
} =
  await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);

assert.deepEqual(STUDENT_SCORE_DISPLAY_OPTIONS.map(item => item.label), [
  '净得分', '净得分 + 基础分',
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
assert.equal(getStudentCardDisplaySettings().showGender, true, '性别默认开启');
assert.equal(getStudentCardDisplaySettings({ showFullStudentNo: true }).showGender, true, '旧配置未设置性别时沿用新默认值');
assert.equal(getStudentCardDisplaySettings({ showGender: false }).showGender, false, '保留已关闭的性别开关');
assert.equal(getVisibleStudentCardDisplaySettings(getStudentCardDisplaySettings(), false).showLevel, false, '旧版图标配置在正式模式下不显示总分');
assert.equal(getVisibleStudentCardDisplaySettings(getStudentCardDisplaySettings(), true).showLevel, true, '预览仍可展示已开启的图标');
for (const levelForm of ['score', 'scoreWithBase']) {
  const saved = getStudentCardDisplaySettings({ showLevel: true, levelForm, showEvaluation: true });
  assert.deepEqual(getVisibleStudentCardDisplaySettings(saved, false), { ...saved, showEvaluation: false }, '正式模式保留已开启的分值并隐藏未上线评价项');
}
assert.equal(getStudentCardTotalScore(15, 'score', 100), 15);
assert.equal(getStudentCardTotalScore(15, 'scoreWithBase', 100), 115);
assert.equal(getStudentCardTotalScore(0, 'scoreWithBase', 60), 60);
assert.equal(getStudentCardTotalScore(-105, 'scoreWithBase', 100), -5);
assert.equal(getStudentCardTotalScore(2.5, 'scoreWithBase', 60), 62.5);
assert.equal(resolveStudentScoreLevelForm(undefined), 'scoreWithBase', '正式模式未配置时默认含基础分');
assert.equal(resolveStudentScoreLevelForm('icon'), 'scoreWithBase', '正式模式旧图标配置默认回落为含基础分');
assert.equal(resolveStudentScoreLevelForm('score'), 'score', '保留净得分选择');
assert.equal(shouldIncludeStudentBaseScore(undefined), true, '详情页与列表默认口径一致为含基础分');
assert.equal(shouldIncludeStudentBaseScore({ levelForm: 'score' }), false, '切换为净得分后详情页同步不含基础分');
const toggledFromEmpty = withStudentScoreBasePreference(undefined, false);
assert.equal(toggledFromEmpty.levelForm, 'score', '详情页关闭含基础分应回写为净得分');
assert.equal(toggledFromEmpty.showLevel, false, '详情页切换口径不应误开学生卡片总分总开关');
const toggledFromShown = withStudentScoreBasePreference({ showLevel: true, levelForm: 'score', showFullStudentNo: true }, true);
assert.equal(toggledFromShown.levelForm, 'scoreWithBase', '详情页开启含基础分应同步为含基础分');
assert.equal(toggledFromShown.showLevel, true, '同步口径时保留已开启的卡片总分开关');
assert.equal(toggledFromShown.showFullStudentNo, true, '同步口径时保留完整学号设置');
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
      export { teacherBrandCssVariables, leaderReportSkyVariables } from './mobile-app/styles/teacherMobileTokens';
      export { getClassroomDisplayConfig } from './shared/classroomDisplay';
      export const render = (name, props) => renderToStaticMarkup(React.createElement({Settings, MobileCard, IdentitySettings, DesktopCard}[name], props));
      export const toggleStudentScore = (props) => {
        let nextSettings;
        const settings = Settings({ ...props, onChange: choice => { nextSettings = choice; } });
        const [switchRow] = settings.props.children;
        switchRow.props.onChange(!props.showLevel);
        return nextSettings;
      };
    `,
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, platform: 'node', format: 'esm', jsx: 'automatic',
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl', '.css': 'empty' },
});
const { render, toggleStudentScore, teacherBrandCssVariables, leaderReportSkyVariables, getClassroomDisplayConfig } =
  await import(`data:text/javascript;base64,${Buffer.from(renderBundle.outputFiles[0].text).toString('base64')}`);
assert.equal(
  teacherBrandCssVariables['--tm-student-card-gender-male-bg'],
  `linear-gradient(145deg, ${leaderReportSkyVariables['--tm-leader-overview-sky-dot']}, ${leaderReportSkyVariables['--tm-domain-accent']})`,
  '男生角标使用学生评价报表的两档蓝色渐变',
);
assert.equal(
  teacherBrandCssVariables['--tm-student-card-gender-female-bg'],
  `linear-gradient(145deg, ${teacherBrandCssVariables['--tm-chart-negative']}, ${teacherBrandCssVariables['--tm-chart-negative-text']})`,
  '女生角标使用班级评价报表的两档红色渐变',
);
const onChange = () => {};
const identitySettingsHtml = render('IdentitySettings', {
  settings: getStudentCardDisplaySettings(),
  onChange,
});
assert.match(identitySettingsHtml, /role="switch" aria-checked="false"[^>]*>[\s\S]*?显示完整学号[\s\S]*?role="switch" aria-checked="true"[^>]*>[\s\S]*?显示性别/, '显示性别应位于完整学号下方，并可独立开启');
const settingsHtml = render('Settings', { showLevel: true, levelForm: 'scoreWithBase', onChange });
for (const label of ['净得分', '净得分 + 基础分']) assert.ok(settingsHtml.includes(label));
assert.equal((settingsHtml.match(/aria-pressed=/g) ?? []).length, 2);
assert.ok(!settingsHtml.includes('图标'));
assert.ok(settingsHtml.includes("data-sliding-indicator"));
assert.ok(settingsHtml.includes('mobile-segmented-control--pill') && settingsHtml.includes('text-[length:var(--tm-selection-segment-small-font-size)]'), '总分设置复用新版金色细胶囊尺寸');
assert.ok(!settingsHtml.includes("type=\"radio\""));
const hiddenScoreSettingsHtml = render('Settings', { showLevel: false, levelForm: 'scoreWithBase', onChange });
assert.ok(hiddenScoreSettingsHtml.includes('显示总分') && !hiddenScoreSettingsHtml.includes('净得分'));
const previewScoreSettingsHtml = render('Settings', { showLevel: true, levelForm: 'icon', allowLevelIcons: true, onChange });
assert.ok(previewScoreSettingsHtml.includes('图标') && (previewScoreSettingsHtml.match(/aria-pressed=/g) ?? []).length === 3);
assert.deepEqual(toggleStudentScore({ showLevel: false, levelForm: 'icon' }), { showLevel: true, levelForm: 'scoreWithBase' }, '首次开启显示总分默认选择净得分 + 基础分');
const savedScoreMode = toggleStudentScore({ showLevel: true, levelForm: 'score' });
assert.deepEqual(savedScoreMode, { showLevel: false, levelForm: 'score' });
assert.deepEqual(toggleStudentScore(savedScoreMode), { showLevel: true, levelForm: 'score' }, '再次开启保留净得分的方式');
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
  const hidden = render(name, { ...props, displaySettings: { ...props.displaySettings, showLevel: false } });
  assert.doesNotMatch(hidden, /总分（|>75<\/span>/, `${name}关闭总分后隐藏分值`);
}

const desktopFullNoHtml = render('DesktopCard', {
  student: { id: '1', name: '测试学生', studentNo: '00202605' },
  performance: { netScore: 15, praiseScore: 20, criticismScore: 5 },
  displaySettings: getStudentCardDisplaySettings({ showFullStudentNo: true, levelForm: 'score' }),
});
assert.match(desktopFullNoHtml, />00202605<\/span>[\s\S]*?items-baseline[^>]*><span>15<\/span><span[^>]*>分<\/span>/, '课堂大屏在完整学号下方显示正文色总分和单位');

const longStudentNo = '001234567890123456789012345678';
for (const [mode, fontSize] of [['standard', 16], ['classroom', 18], ['distant', 26]]) {
  const { studentCard, groupCard } = getClassroomDisplayConfig(mode);
  const props = {
    student: { id: '1', name: '测试学生', studentNo: longStudentNo, gender: 'female' },
    performance: { netScore: 15, praiseScore: 20, criticismScore: 5 },
    displaySettings: getStudentCardDisplaySettings({ showFullStudentNo: true, levelForm: 'score' }),
    layout: studentCard,
  };
  const html = render('DesktopCard', props);
  assert.match(html, new RegExp(`overflow-wrap:anywhere[^>]*font-size:${fontSize}px;line-height:1">${longStudentNo}</span>`), '完整学号随大屏姓名字号放大并允许换行');
  assert.ok(html.includes('data-gender-icon="female"') && html.includes('，女生'), '课堂大屏默认展示并朗读性别');
  assert.ok(html.includes(`--tm-student-card-gender-female-bg:${teacherBrandCssVariables['--tm-student-card-gender-female-bg']}`), '课堂大屏角标沿用教师手机端渐变');
  const hidden = render('DesktopCard', { ...props, displaySettings: { ...props.displaySettings, showGender: false } });
  assert.doesNotMatch(hidden, /data-gender-icon|，女生/, '关闭性别后移除图形和朗读文案');
  assert.equal(groupCard.memberFontSize, Math.round(groupCard.titleFontSize * 12 / 15), '小组成员摘要按手机端相对组名的字号比例放大');
}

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
const hiddenGenderHtml = render('MobileCard', {
  ...rosterProps,
  displaySettings: { ...rosterProps.displaySettings, showGender: false },
});
assert.doesNotMatch(hiddenGenderHtml, /data-gender-icon|，男生|，女生/, '关闭性别开关时不展示或播报性别角标');
for (const [gender, label] of [['male', '男生'], ['female', '女生']]) {
  const genderHtml = render('MobileCard', { ...rosterProps, student: { ...rosterProps.student, gender } });
  assert.ok(genderHtml.includes(`data-gender-icon="${gender}"`) && genderHtml.includes(`，${label}`), `开启时显示并播报${label}标识`);
  const badgeClassName = genderHtml.match(/<span aria-hidden="true" class="([^"]*pointer-events-none[^"]*)">/)?.[1] ?? '';
  assert.ok(badgeClassName.includes(`[background-image:var(--tm-student-card-gender-${gender}-bg)]`), `${label}角标应使用对应的渐变圆底`);
  assert.ok(badgeClassName.includes('h-3.5 w-3.5'), '性别角标圆底使用14像素尺寸');
  assert.doesNotMatch(badgeClassName, /(?:^|\s)border(?:-|\s|$)/, '性别角标不应使用边框');
  assert.match(genderHtml, /<svg data-gender-icon="(?:male|female)" class="h-2\.5 w-2\.5 text-white"[^>]+stroke-linecap="round" stroke-linejoin="round"/, '性别角标使用10像素白色圆角矢量图标');
  assert.ok(!genderHtml.includes(visibleStudentNo), '开启显示性别不影响完整学号');
}
const missingGenderHtml = render('MobileCard', { ...rosterProps, student: { ...rosterProps.student, gender: undefined } });
assert.doesNotMatch(missingGenderHtml, /data-gender-icon|，男生|，女生/, '旧资料未登记性别时省略角标和读屏标识');
const fullNoSettings = { ...rosterProps.displaySettings, showFullStudentNo: true };
const fullNoRosterHtml = render('MobileCard', { ...rosterProps, displaySettings: fullNoSettings });
assert.ok(fullNoRosterHtml.includes(visibleStudentNo), '完整显示学号并保留前导零');
assert.ok(fullNoRosterHtml.includes('>78</span>'), '同时保留姓名旁的两位班内号');
const scorePosition = fullNoRosterHtml.indexOf('>15</span>');
const avatarPosition = fullNoRosterHtml.indexOf('h-[50px]');
const fullNoPosition = fullNoRosterHtml.indexOf(visibleStudentNo);
assert.ok(fullNoPosition >= 0 && fullNoPosition < scorePosition && scorePosition < avatarPosition, '完整学号位于最上方，总分紧接在学号下方');
const totalScoreHtml = fullNoRosterHtml.match(/<span aria-hidden="true" class="inline-flex h-\[var\(--tm-student-card-level-row-height\)\][^"]*">[\s\S]*?<\/span><\/span>/)?.[0] ?? '';
assert.match(totalScoreHtml, /text-\[var\(--tm-text-primary\)\]">15<\/span><span[^>]*>分<\/span>/, '正总分使用主文字色并显示单位分');
assert.doesNotMatch(totalScoreHtml, /bg-\[|rounded/, '总分沿用小组的无底色数字样式');
const zeroScoreHtml = render('MobileCard', { ...rosterProps, levelNetScore: 0 });
assert.match(zeroScoreHtml, /text-\[var\(--tm-text-tertiary\)\]">0<\/span><span[^>]*>分<\/span>/, '零总分使用三级文字色并显示单位分');
const negativeScoreHtml = render('MobileCard', { ...rosterProps, levelNetScore: -15 });
assert.match(negativeScoreHtml, /text-\[var\(--tm-status-negative-strong\)\]">-15<\/span><span[^>]*>分<\/span>/, '负总分保留负号和单位分');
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
  assert.ok(identityHtml.includes('inline-flex h-[var(--tm-student-card-identity-height)] items-center align-top'), '班内号在姓名首行内垂直居中');
  assert.ok(identityHtml.includes('h-[var(--tm-student-card-roster-height-strong)] w-[var(--tm-student-card-roster-width-strong)] text-[length:var(--tm-student-card-roster-font-size-strong)]'), '班内号保留原有尺寸和字号');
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
