import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: ['mobile-app/assets/studentAvatarCatalog.ts'],
  bundle: true,
  write: false,
  format: 'esm',
  plugins: [{
    name: 'avatar-paths',
    setup(buildApi) {
      buildApi.onLoad({ filter: /\.jpg$/ }, ({ path }) => ({
        contents: 'export default ' + JSON.stringify(path),
      }));
    },
  }],
});
const {
  createClassStudentAvatarPicker, getSystemStudentAvatarGroups, getStudentAvatarStage, getSystemStudentAvatarBackground,
} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

const groupLabels = {
  male: ['寸头', '碎发', '侧分', '卷发'],
  female: ['短发', '马尾', '披发', '编发'],
};
const allAvatars = new Set();
for (const grade of ['小班', '四年级', '初一']) {
  for (const gender of ['male', 'female']) {
    const groups = getSystemStudentAvatarGroups(gender, grade);
    assert.deepEqual(groups.map(group => group.label), groupLabels[gender]);
    assert.ok(groups.every(group => group.avatars.length === 2));
    const pool = groups.flatMap(group => group.avatars.map(avatar => avatar.src));
    for (const src of pool) {
      assert.ok(fs.existsSync(src), '缺少头像资源 ' + src);
      allAvatars.add(src);
    }

    const pickAvatar = createClassStudentAvatarPicker('class-1', grade);
    const firstRound = pool.map(() => pickAvatar(gender));
    const secondRound = pool.map(() => pickAvatar(gender));
    assert.deepEqual(new Set(firstRound), new Set(pool), '同班同性别的一轮覆盖所有头像');
    assert.deepEqual(new Set(secondRound), new Set(pool), '下一轮仍覆盖所有头像');

    const afterReload = createClassStudentAvatarPicker('class-1', grade);
    assert.deepEqual(pool.map(() => afterReload(gender)), firstRound, '同一名册重新加载时头像稳定');
    const alreadyAssigned = firstRound.slice(0, 5).map(avatar => ({ gender, avatar }));
    const pickForNewStudents = createClassStudentAvatarPicker('class-1', grade, alreadyAssigned);
    assert.deepEqual(firstRound.slice(5).map(() => pickForNewStudents(gender)), firstRound.slice(5));
  }
}
assert.equal(allAvatars.size, 48);
assert.equal(getStudentAvatarStage('幼儿园中班'), 'kindergarten');
assert.equal(getStudentAvatarStage('大班'), 'kindergarten');
assert.equal(getStudentAvatarStage('一年级'), 'primary');
assert.equal(getStudentAvatarStage('７年级'), 'secondary');
assert.equal(getStudentAvatarStage('高三'), 'secondary');

const editSource = fs.readFileSync('mobile-app/views/StudentBasicEditView.tsx', 'utf8');
assert.match(editSource, /selectedClass\?\.gradeLevel \?\? draft\.grade/);
assert.match(editSource, /getSystemStudentAvatarGroups\(draft\.gender, avatarGrade\)/);
assert.match(editSource, /grid grid-cols-4[^\"]*\" role=\"group\" aria-label=\"选择系统头像\"/);
assert.match(editSource, /systemAvatarGroups\.map\(group =>/);
assert.match(editSource, /<section[^>]*className=\"col-span-2[^\"]*\"[^>]*aria-labelledby=/);
assert.match(editSource, /<h3[^>]*>\{group\.label\}<\/h3>/);
assert.match(editSource, /grid grid-cols-2 gap-x-3\">\s*\{group\.avatars\.map\(avatar =>/);
for (const gender of ['male', 'female']) {
  const backgrounds = getSystemStudentAvatarGroups(gender, '一年级')
    .flatMap(group => group.avatars.map(avatar => getSystemStudentAvatarBackground(avatar.src)));
  assert.ok(backgrounds.every(background => /^#[\da-f]{6}$/i.test(background)), '小学头像应有匹配图面留空的同色底');
  assert.equal(new Set(backgrounds).size, 8, '同一组小学头像使用8种不同的底色');
}
assert.equal(getSystemStudentAvatarBackground('/uploads/student/photo.jpg'), undefined);
for (const page of [
  'mobile-app/components/student-performance/StudentPerformanceAvatar.tsx',
  'mobile-app/components/student/StudentCompactSelectItem.tsx',
  'mobile-app/components/student/StudentHorizontalCard.tsx',
  'components/student-performance/ClassroomStudentPerformance.tsx',
]) {
  assert.match(fs.readFileSync(page, 'utf8'), /<StudentAvatarImage\b/, `${page} 应复用学生头像的留白处理`);
}
for (const text of ['MobileBottomSheet', 'MobileImageSelectionTile', '系统头像', '上传头像', '使用此头像', '拍照', '从相册选择']) {
  assert.ok(editSource.includes(text), '缺少头像更换能力 ' + text);
}

console.log('学生系统头像的学段、统一分类、图片数量及默认分配校验通过。');
