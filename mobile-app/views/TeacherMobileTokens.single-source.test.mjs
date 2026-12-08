import assert from 'node:assert/strict';
import fs from 'node:fs';

const canonicalPath = 'mobile-app/styles/teacherMobileTokens.ts';
const canonical = fs.readFileSync(canonicalPath, 'utf8');
const evaluationScoreTokens = fs.readFileSync('shared/evaluationScoreTokens.ts', 'utf8');
const app = fs.readFileSync('mobile-app/App.tsx', 'utf8');
const css = fs.readFileSync('mobile-app/index.css', 'utf8');
const parent = fs.readFileSync('components/ParentApp.tsx', 'utf8');
const guidelines = fs.readFileSync('design-system/teacher-mobile/TEACHER_MOBILE_UI_GUIDELINES.md', 'utf8');
const classList = fs.readFileSync('mobile-app/views/ClassListView.tsx', 'utf8');
const gradePicker = fs.readFileSync('mobile-app/components/ui/MobileGradePickerSheet.tsx', 'utf8');
const slidingSegmented = fs.readFileSync('mobile-app/components/ui/MobileSlidingSegmentedControl.tsx', 'utf8');

const collectTeacherMobileSources = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const path = `${directory}/${entry.name}`;
  if (entry.isDirectory()) return collectTeacherMobileSources(path);
  return /\.(?:ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
});

const appSourceFiles = collectTeacherMobileSources('mobile-app');

// 1. 文件单源铁锁：彻底禁止历史补丁文件或双轨规范复辟
assert.equal(fs.existsSync('mobile-app/styles/teacherBrandTokens.ts'), false);
assert.equal(fs.existsSync('mobile-app/styles/phoneTokens.ts'), false);
assert.equal(fs.existsSync('mobile-app/styles/teacherMobileTokens.css'), false);
assert.equal(fs.existsSync('mobile-app/styles/teacherMobileYellowTheme.ts'), false, '晨光晴金已合并为唯一单源，禁止恢复独立黄主题补丁文件。');
assert.equal(fs.existsSync('design-system/teacher-mobile/design-token.md'), false);
assert.equal(fs.existsSync('design-system/teacher-mobile/TEACHER_MOBILE_YELLOW_THEME.md'), false, '设计规范已收敛为单一主文件，禁止恢复独立黄主题规范。');

// 2. 禁止旧品牌红（#E02727）、旧荧光黄（#FFD700）、非标 450 字重回退
assert.doesNotMatch(canonical, /#E02727|#FFD700|questionnaireThemePalette|teacherBrandPalette\.red|minimum:\s*450/, '唯一令牌源不得回退旧品牌红、旧荧光黄或非标 450 字重。');
assert.match(canonical, /primary:\s*sunlitGold\[400\]/);
assert.match(canonical, /primaryStrong:\s*sunlitGold\[700\]/);
assert.match(canonical, /primaryForeground:\s*sunlitGold\[900\]/);
assert.match(canonical, /'--tm-brand-primary-foreground':\s*teacherBrandSemantic\.primaryForeground/);
assert.match(canonical, /'--tm-radius-card':\s*'12px'/);
assert.match(canonical, /'--tm-radius-control':\s*'8px'/);
assert.match(canonical, /'--tm-radius-sheet':\s*'22px'/);
assert.match(canonical, /'--tm-selection-pill-radius':\s*'999px'/);
assert.match(canonical, /regular:\s*500/);
assert.match(canonical, /semibold:\s*600/);
assert.match(canonical, /bold:\s*700/);
assert.match(canonical, /'--tm-focus-ring':\s*sunlitGold\[800\]/);

for (const required of [
  "'--tm-brand-primary'",
  "'--tm-brand-primary-strong'",
  "'--tm-brand-primary-foreground'",
  "'--tm-score-negative'",
  "'--tm-record-student-text'",
  "'--tm-record-class-text'",
  "'--tm-nav-item-active'",
  "'--tm-nav-item-default'",
  "'--tm-action-icon-neutral'",
  "'--tm-action-icon-brand'",
  "'--tm-action-icon-danger'",
  "'--tm-radius-card'",
  "'--tm-shadow-card'",
  "'--tm-shadow-card-on-white'",
  "'--tm-shadow-card-ambient'",
  "'--tm-size-touch'",
  "'--tm-size-floating-action'",
  "'--tm-border-control'",
  "'--tm-input-bg'",
  "'--tm-input-border'",
  "'--tm-input-text'",
  "'--tm-input-placeholder'",
  "'--tm-input-disabled-bg'",
  "'--tm-input-disabled-border'",
  "'--tm-input-disabled-text'",
  "'--tm-input-readonly-bg'",
  "'--tm-input-readonly-border'",
  "'--tm-input-readonly-text'",
  "'--tm-input-focus-border'",
  "'--tm-compact-remove-corner-offset'",
  "'--tm-filter-bg'",
  "'--tm-filter-border'",
  "'--tm-filter-shadow'",
  "'--tm-filter-focus-bg'",
  "'--tm-filter-focus-outline'",
  "'--tm-focus-ring'",
  "'--tm-input-focus-ring'",
  "'--tm-page-plain-header-bg'",
  "'--tm-page-plain-content-bg'",
  "'--tm-me-gradient-base'",
  "'--tm-me-gradient-primary-field'",
  "'--tm-me-gradient-sky-field'",
  "'--tm-me-gradient-jade-hint'",
  "'--tm-me-gradient-tail-field'",
  "'--tm-font-family-body'",
  "'--tm-font-family-numeral'",
  "'--tm-font-size-document-title'",
  "'--tm-font-size-compact'",
  "'--tm-font-size-metric'",
  "'--tm-font-weight-regular'",
  "'--tm-audience-guardian-primary'",
  "'--tm-audience-student-primary'",
  "'--tm-role-headteacher-primary'",
  "'--tm-role-principal-primary'",
  "'--tm-report-source-pill-height'",
  "'--tm-report-date-indicator-width'",
  "'--tm-student-card-radius'",
  "'--tm-student-card-name-font-size'",
  "'--tm-student-card-name-font-weight'",
  "'--tm-student-card-roster-font-size'",
  "'--tm-student-card-count-font-size'",
  "'--tm-student-card-identity-height'",
  "'--tm-student-card-roster-height'",
  "'--tm-student-card-count-height'",
  "'--tm-archive-theme-clean-bg'",
  "'--tm-archive-theme-sky-bg'",
  "'--tm-archive-theme-leaf-bg'",
  "'--tm-archive-theme-sunny-bg'",
  "'--tm-archive-theme-clean-accent'",
  "'--tm-archive-theme-sky-accent'",
  "'--tm-archive-theme-leaf-accent'",
  "'--tm-archive-theme-sunny-accent'",
  "'--tm-archive-theme-clean-accent-soft'",
  "'--tm-archive-theme-sky-accent-soft'",
  "'--tm-archive-theme-leaf-accent-soft'",
  "'--tm-archive-theme-sunny-accent-soft'",
]) {
  assert.match(canonical, new RegExp(required.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
}

// 3. 架构隔离与公共组件契约
const archiveAppearance = fs.readFileSync('mobile-app/views/archive-design/archiveAppearance.ts', 'utf8');
assert.doesNotMatch(archiveAppearance, /#[0-9A-Fa-f]{6}/, '档案外观配置不得绕过教师端设计 Token 写死颜色。');

assert.match(app, /from '\.\/styles\/teacherMobileTokens'/);
assert.doesNotMatch(app, /\b(?:blue|indigo|violet|purple)-\d+/);
assert.doesNotMatch(parent, /teacherMobileTokens/);
assert.match(guidelines, /mobile-app\/styles\/teacherMobileTokens\.ts/);
assert.match(guidelines, /晨光晴金/);
assert.match(guidelines, /无线条表面分层/);
assert.match(css, /\.teacher-mobile-app\s*\{\s*font-weight: var\(--tm-font-weight-regular\);\s*\}/);
assert.match(css, /\.tm-font-regular\s*\{\s*font-weight: var\(--tm-font-weight-regular\);\s*\}/);
assert.match(classList, /import MobileGradePickerSheet from '\.\.\/components\/ui\/MobileGradePickerSheet';/);
assert.match(gradePicker, /import MobileOptionPickerSheet/);
assert.match(slidingSegmented, /--tm-bg-surface-glass/);

// 4. 全端业务代码对比度与规范红线扫描
const invalidFullShadowConsumer = /shadow-\[var\(--tm-shadow-(?:card|card-raised|card-on-white|card-ambient|control|icon|avatar|floating|navigation|sheet)\)\]/;
for (const sourcePath of appSourceFiles) {
  if (sourcePath === canonicalPath) continue;
  const source = fs.readFileSync(sourcePath, 'utf8');
  assert.doesNotMatch(source, /teacherMobileYellowTheme/, `${sourcePath} 不得再引用已删除的 teacherMobileYellowTheme。`);
  assert.doesNotMatch(source, /#E02727|#FFD700/i, `${sourcePath} 不得写死旧品牌红或旧荧光黄。`);
  assert.doesNotMatch(source, /text-\[var\(--tm-brand-primary\)\]/, `${sourcePath} 白/浅底文字禁止使用亮晴金 --tm-brand-primary，请改用 --tm-brand-primary-strong。`);
  assert.doesNotMatch(source, invalidFullShadowConsumer, `${sourcePath} 使用了无效的完整阴影 Token 工具类。`);
  assert.doesNotMatch(source, /\bfont-(?:thin|extralight|light)\b/, `${sourcePath} 不得使用低于 400 的过细字重。`);

  for (const line of source.split('\n')) {
    if (line.includes('bg-[var(--tm-brand-primary)]') && !line.includes('bg-[var(--tm-status-negative)]')) {
      assert.doesNotMatch(line, /\btext-white\b|text-\[var\(--tm-text-inverse\)\]/, `${sourcePath} 亮晴金实底禁止配白色文字，请改用 text-[var(--tm-brand-primary-foreground)]。`);
    }
  }
}

assert.match(evaluationScoreTokens, /negative: '#D10F3C'/);
assert.equal((canonical.match(/#D10F3C/g) ?? []).length, 0, '教师端不得重复写死共享扣分业务色。');

// 5. 晨光晴金 + 业务辅色双锚点 WCAG AA 对比度校验
const luminance = hex => {
  const channels = [1, 3, 5].map(index => Number.parseInt(hex.slice(index, index + 2), 16) / 255);
  return channels
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
};
const contrast = (foreground, background) => {
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05);
};

assert.ok(contrast('#4A2B04', '#FFCE26') >= 4.5, '晨光晴金实底与深焦糖文字对比度不足');
assert.ok(contrast('#9E5D00', '#FFFFFF') >= 4.5, '蜂蜜琥珀白底文字对比度不足');
assert.ok(contrast('#9E5D00', '#FFFDF2') >= 4.5, '蜂蜜琥珀浅金底文字对比度不足');
assert.ok(contrast('#FFFFFF', '#176ED1') >= 4.5, '晴空澄蓝辅色实底白字对比度不足');
assert.ok(contrast('#145AB0', '#FFFFFF') >= 4.5, '晴空澄蓝白底文字对比度不足');
assert.ok(contrast('#FFFFFF', '#12806C') >= 4.5, '青岚玉翠辅色实底白字对比度不足');
assert.ok(contrast('#FFFFFF', '#BF5306') >= 4.5, '晨曦暖杏辅色实底白字对比度不足');
assert.ok(contrast('#646E7A', '#F3F6FA') >= 4.5, '晴空冷灰轨道次级文字对比度不足');
assert.ok(contrast('#4D5661', '#EAEFF5') >= 4.5, '学生卡两位学号晴空冷灰对比度不足');

for (const legacy of [
  '--ai-primary',
  '--ai-secondary',
  '--student-primary',
  '--class-primary',
  '#6366F1',
  '#06B6D4',
  '#7C3AED',
  '#C026D3',
]) {
  assert.equal(css.includes(legacy), false, `全局样式仍残留旧教师端令牌：${legacy}`);
}

console.log('teacher mobile sunlit single-source assertions passed');
