import { buildClassName, getCurrentAcademicYear, getGradeLevel } from '../domain/classInfo';
import type { ClassInfo, Student } from '../types';

const studentsByGender = {
  male: ['陈宇安', '周子轩', '许泽言', '刘予辰', '张思远', '吴小满', '孙睿睿', '徐安禾'],
  female: ['李欣怡', '王一诺', '林朵朵', '何子涵', '于思涵', '唐欣妍', '赵悦悦', '杨若溪'],
};
const admissionYear = getCurrentAcademicYear() - 1;

export const KINDERGARTEN_DEMO_CLASS: ClassInfo = {
  id: 'demo-kindergarten-middle-1',
  name: buildClassName(admissionYear, 1, 'kindergarten'),
  classCode: `${admissionYear}9001`,
  gradeLevel: getGradeLevel('kindergarten', admissionYear),
  studentCount: studentsByGender.male.length + studentsByGender.female.length,
  tags: ['班主任'],
  educationStage: 'kindergarten',
  admissionYear,
  classNumber: 1,
};

export function getClassDirectoryWithKindergartenPreview(
  spaceId: string,
  classes: ClassInfo[],
  previewClass = KINDERGARTEN_DEMO_CLASS,
): ClassInfo[] {
  if (spaceId !== 'school-star' || classes.some(classInfo => classInfo.id === previewClass.id)) return classes;
  return [...classes, previewClass];
}

export function getKindergartenDemoStudents(pickAvatar: (gender: Student['gender']) => string): Student[] {
  const { id: classId, name: className, gradeLevel, admissionYear } = KINDERGARTEN_DEMO_CLASS;
  const genders = ['male', 'female'] as const;
  return studentsByGender.male.flatMap((_, index) => genders.map((gender, offset): Student => {
    const number = String(index * genders.length + offset + 1).padStart(2, '0');
    return {
      id: `${classId}-student-${number}`,
      name: studentsByGender[gender][index],
      gender,
      grade: gradeLevel,
      class: className,
      studentNo: `${admissionYear}90${number}`,
      avatar: pickAvatar(gender),
      status: 'active',
    };
  }));
}
