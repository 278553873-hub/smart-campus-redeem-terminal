import assert from 'node:assert/strict';
import fs from 'node:fs';

const classListSource = fs.readFileSync(new URL('./ClassListView.tsx', import.meta.url), 'utf8');
const classCardSource = classListSource.slice(classListSource.indexOf('export const TeacherClassListCard'), classListSource.indexOf('export const TeacherClassListToolbar'));
const typesSource = fs.readFileSync(new URL('../types.ts', import.meta.url), 'utf8');
const guidelinesSource = fs.readFileSync(new URL('../../design-system/teacher-mobile/TEACHER_MOBILE_UI_GUIDELINES.md', import.meta.url), 'utf8');

assert.ok(typesSource.includes('deputyHomeroomClassIds?: string[];'), '教师资料应支持副班主任班级关系。');
assert.ok(classListSource.includes("isDeputyHeadTeacher ? '副班主任'"), '班级卡片应根据教师关系展示副班主任标签。');
assert.ok(classListSource.includes('subjectTags.map(tag => ('), '班级卡片应完整展示教师的多个任教学科。');
assert.ok(classListSource.includes('{hasRelationshipTags && ('), '无任教关系的班级不应保留空标签区。');
assert.ok(classListSource.includes('...deputyHomeroomClassIds'), '任教班级筛选应包含副班主任班级。');

assert.ok(classListSource.includes('min-h-[18px] items-center text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] tabular-nums text-[var(--tm-text-secondary)]'), '班级卡片应使用12像素、500字重紧凑展示年级和人数。');
assert.ok(classCardSource.includes('text-[length:var(--tm-class-list-card-title-font-size)] font-semibold leading-[22px] text-[var(--tm-text-primary)]'), '班级名称应使用16像素、600字重并绑定卡片标题令牌。');
assert.ok(!classListSource.includes('font-[450]'), '班级页元信息不应再使用非标450字重。');
assert.ok(classListSource.includes('<MobileTag tone="brand">'), '班主任和副班主任应使用浅品牌红背景及品牌红文字标签。');
assert.ok(classListSource.includes('<MobileTag key={tag} tone="secondary">'), '任教科目应使用浅橙背景及橙色文字标签。');
assert.ok(classCardSource.includes('min-h-[var(--tm-class-list-card-compact-min-height)]') && !classCardSource.includes('min-h-[var(--tm-class-list-card-min-height)]'), '班级卡片应使用紧凑最小高度，按真实标签内容自然增高。');
assert.equal((classCardSource.match(/pointer-events-auto flex min-h-11 items-center justify-center gap-1\.5 rounded-\[var\(--tm-radius-control-compact\)\] px-1 text-\[length:var\(--tm-font-size-compact\)\] font-medium text-\[var\(--tm-text-action\)\]/g) ?? []).length, 2, '学生列表和班级报告应统一使用13像素手机端操作文字令牌。');
assert.ok(!classListSource.includes('active:bg-'), '班级列表不应显示触摸按压底色。');
assert.equal((classCardSource.match(/className="h-\[var\(--tm-class-list-action-icon-size\)\] w-\[var\(--tm-class-list-action-icon-size\)\] text-\[var\(--tm-brand-primary\)\] \[stroke-width:2\.2\]"/g) ?? []).length, 2, '两个按钮图标应统一使用明亮的品牌红和略粗线条。');
assert.equal((classCardSource.match(/h-\[var\(--tm-class-list-action-icon-size\)\]/g) ?? []).length, 2, '两个按钮图标应使用统一的文案匹配尺寸。');
assert.ok(classListSource.includes('pointer-events-none relative z-[1] min-w-0 flex-1 pr-10'), '卡片上方信息区应吸收剩余空间，并将点击交给卡片主入口。');
assert.ok(classListSource.includes('h-[var(--tm-class-list-card-action-content-height)]'), '卡片底部操作内容区应使用公共高度令牌。');
assert.ok(classListSource.includes('className="absolute inset-0 z-0 rounded-[var(--tm-class-list-card-radius)]'), '班级卡片的非按钮区应覆盖可点击主入口。');
assert.ok(classListSource.includes('aria-label={`查看${displayClassName}学生列表`}'), '卡片主入口应提供明确的读屏名称。');
assert.ok(/pointer-events-auto absolute right-1 top-1 z-10/.test(classCardSource), '更多操作应使用统一右/上坐标并保持独立点击层，不得触发学生列表跳转。');
assert.equal((classListSource.match(/pointer-events-auto flex min-h-11 items-center justify-center/g) ?? []).length, 2, '学生列表和班级报告按钮应保持独立点击层。');
assert.ok(!classListSource.includes('onClick={() => copyClassCode(classInfo)}'), '班级卡片不应常驻班级号复制入口。');
assert.ok(classListSource.includes('copyClassCode(activeActionClass)'), '班级号复制入口应收进更多操作抽屉。');

assert.ok(classListSource.includes("message: '班级号已复制', success: true"), '复制成功必须提供明确反馈。');
assert.ok(classListSource.includes("message: '复制失败，请重试', success: false"), '复制失败必须提供可操作反馈。');
assert.ok(classListSource.includes('<MobileToast message={copyFeedback?.message ?? \'\'} />'), '复制结果应复用公共 MobileToast 提供统一轻提示与读屏播报。');
assert.ok(classListSource.includes('aria-live="polite"'), '筛选数量变化应在不打断用户的情况下播报。');

assert.ok(classListSource.includes('onClick={() => onViewClassReport(classInfo.id)}'), '班级报告应继续在班级卡片外层直接进入。');
assert.ok(guidelinesSource.includes('学生列表和班级报告均为班级卡片的常用入口'), '教师手机端规范应同步记录卡片操作层级。');
assert.ok(guidelinesSource.includes('点击卡片内除独立按钮外的任意区域'), '教师手机端规范应记录卡片主体进入学生列表的规则。');

console.log('ClassListView card content and action hierarchy assertions passed');
