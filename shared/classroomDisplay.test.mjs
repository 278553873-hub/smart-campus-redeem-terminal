import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./classroomDisplay.ts', import.meta.url), 'utf8');

assert.match(source, /if \(viewportWidth >= 1920 \|\| viewportHeight >= 1080\) return 'distant';/);
assert.match(source, /if \(viewportWidth >= 1440 \|\| viewportHeight >= 810\) return 'classroom';/);
assert.match(source, /return 'standard';/);

for (const config of [
  'classMenuItemHeight: 40',
  'classMenuItemHeight: 48',
  'classMenuItemHeight: 56',
  'groupPlanActionItemHeight: 32',
  'groupPlanActionItemHeight: 40',
  'groupPlanActionItemHeight: 48',
  'statusFontSize: 14',
  'statusFontSize: 16',
  'statusFontSize: 18',
  'groupDrawerWidth: 580',
  'groupDrawerWidth: 640',
  'groupDrawerWidth: 740',
]) {
  assert.ok(source.includes(config), `档位配置缺少 ${config}`);
}

const extractTierNumber = (tierName, blockKey, fieldKey) => {
  const tierMatch = source.match(new RegExp(`${tierName}: \\{[\\s\\S]*?${blockKey}: \\{[\\s\\S]*?${fieldKey}: (\\d+)`));
  assert.ok(tierMatch, `未找到 ${tierName}.${blockKey}.${fieldKey}`);
  return Number(tierMatch[1]);
};

const extractDrawerWidth = (tierName) => {
  const match = source.match(new RegExp(`${tierName}: \\{[\\s\\S]*?groupDrawerWidth: (\\d+)`));
  assert.ok(match, `未找到 ${tierName}.groupDrawerWidth`);
  return Number(match[1]);
};

for (const tierName of ['standard', 'classroom', 'distant']) {
  const cardWidth = extractTierNumber(tierName, 'studentCard', 'width');
  const cardGap = extractTierNumber(tierName, 'studentCard', 'gap');
  const bodyFontSize = extractTierNumber(tierName, 'modal', 'bodyFontSize');
  const drawerWidth = extractDrawerWidth(tierName);
  const horizontalPadding = Math.round(bodyFontSize * 1.5) * 2;
  const minRequiredWidth = cardWidth * 3 + cardGap * 2 + horizontalPadding + 16;
  assert.ok(
    drawerWidth >= minRequiredWidth,
    `${tierName} 档位小组抽屉宽度(${drawerWidth}px)不足以容纳 3 列学生卡片(至少需要 ${minRequiredWidth}px)`,
  );

  const selectMinWidth = extractTierNumber(tierName, 'memberSelect', 'columnMinWidth');
  const selectGap = extractTierNumber(tierName, 'memberSelect', 'gap');
  const minRequiredSelectWidth = selectMinWidth * 4 + selectGap * 3 + horizontalPadding + 16;
  const maxFiveColumnSelectWidth = selectMinWidth * 5 + selectGap * 4 + horizontalPadding;
  assert.ok(
    drawerWidth >= minRequiredSelectWidth && drawerWidth < maxFiveColumnSelectWidth,
    `${tierName} 档位调整学生抽屉宽度(${drawerWidth}px)应稳定容纳 4 列选人卡片(需在 ${minRequiredSelectWidth}px 与 ${maxFiveColumnSelectWidth}px 之间)`,
  );
}

console.log('classroomDisplay configuration checks passed');
