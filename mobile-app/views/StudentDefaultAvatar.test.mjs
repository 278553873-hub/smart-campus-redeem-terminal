import assert from 'node:assert/strict';
import fs from 'node:fs';

const assetsSource = fs.readFileSync('mobile-app/assets/images.ts', 'utf8');
const constantsSource = fs.readFileSync('mobile-app/constants.ts', 'utf8');
const teacherAppSource = fs.readFileSync('mobile-app/App.tsx', 'utf8');
const parentAppSource = fs.readFileSync('components/ParentApp.tsx', 'utf8');
const rosterCardSource = fs.readFileSync('mobile-app/components/student/StudentRosterCard.tsx', 'utf8');
const studentDetailSource = fs.readFileSync('mobile-app/components/student-detail/StudentDetailOverview.tsx', 'utf8');

assert.match(assetsSource, /STUDENT_GIRL_DEFAULT: studentGirlDefaultAvatar/);
assert.match(constantsSource, /createClassStudentAvatarPicker\(classId, cls\.gradeLevel\)/);
assert.match(constantsSource, /avatar: pickAvatar\(gender\)/);
assert.match(teacherAppSource, /createClassStudentAvatarPicker\(selectedClassId, classInfo\.gradeLevel, existingStudents\)/);
assert.match(teacherAppSource, /avatar: pickAvatar\(draft\.gender\)/);
assert.doesNotMatch(constantsSource, /ASSETS\.AVATAR\.BOYS\[/);
assert.doesNotMatch(constantsSource, /ASSETS\.AVATAR\.GIRLS\[/);
assert.doesNotMatch(constantsSource, /isMissingFace/);
assert.match(parentAppSource, /ASSETS\.AVATAR\.SYSTEM_BOYS/);
assert.match(parentAppSource, /ASSETS\.AVATAR\.SYSTEM_GIRLS/);
assert.doesNotMatch(assetsSource, /avatar[_-]boy/i);
assert.doesNotMatch(assetsSource, /avatar[_-]girl/i);
assert.match(rosterCardSource, /student\.avatar \|\| \(student\.gender === 'female' \? ASSETS\.AVATAR\.STUDENT_GIRL_DEFAULT : undefined\)/);
assert.match(studentDetailSource, /student\.gender === 'male' \? ASSETS\.AVATAR\.GENERIC_BOY : ASSETS\.AVATAR\.STUDENT_GIRL_DEFAULT/);

console.log('演示学生已按性别稳定分配系统默认头像。');
