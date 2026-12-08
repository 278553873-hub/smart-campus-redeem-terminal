import type { GrowthSnapshot } from '../student-growth-screen/studentGrowthModel';
import { selectGrowthRanking, type GrowthRankingRow } from '../student-growth-screen/studentGrowthRankingModel';

export type HonorStage = 'primary' | 'middle' | 'high';
export type HonorScoreMode = 'total' | 'net';
type HonorRankingInput = Parameters<typeof selectGrowthRanking>[0];
// 共享排名输入的 total 存放原始学期净得分，基础分独立提供。
type HonorStudentScore = HonorRankingInput['studentScores'][number] & { baseScore?: number };
export type HonorSnapshot = Pick<GrowthSnapshot, 'schoolName' | 'grades'> & Pick<HonorRankingInput, 'dimensions'> & {
  studentScores: HonorStudentScore[];
  stages?: Record<string, HonorStage>;
};

export const HONOR_RANK_SIZE = 10;
export interface HonorGradeBoard { id: string; name: string; rows: GrowthRankingRow[] }
const HONOR_BOARDS_PER_PAGE = 6;

/** 只为已有学生的年级建榜，按当前分数筛选正分并排名。 */
export function createHonorGradeBoards(snapshot: HonorSnapshot, scoreMode: HonorScoreMode = 'total'): HonorGradeBoard[] {
  const gradesWithStudents = new Set(snapshot.studentScores.map(({ student }) => student.gradeId));
  const rankingInput = {
    dimensions: snapshot.dimensions,
    studentScores: snapshot.studentScores.map(item => {
      const score = item.total + (scoreMode === 'total' ? (item.baseScore ?? 0) : 0);
      // 评价分数支持两位小数，用同一精度判断零分和并列。
      return { ...item, total: Math.round(score * 100) / 100 };
    }),
  };
  return snapshot.grades
    .filter(grade => gradesWithStudents.has(grade.id))
    .map(grade => ({
      id: grade.id, name: grade.name,
      rows: selectGrowthRanking(rankingInput, 'total', grade.id, HONOR_RANK_SIZE),
    }));
}

export const formatHonorRank = (rank: number) => String(rank).padStart(2, '0');
export const formatHonorScore = (score: number) => score.toLocaleString('zh-CN', { maximumFractionDigits: 2 });

/** 部分服务只返回“1班”，与年级名拼成“3年级1班”；已带年级时保持原样。 */
export function getHonorStudentClassName(student: Pick<GrowthSnapshot['studentScores'][number]['student'], 'gradeName' | 'className'>) {
  const grade = student.gradeName.trim(), className = student.className.trim();
  if (!className) return '未分班';
  return !grade || className.startsWith(grade) ? className : `${grade}${className}`;
}

export function createHonorClassBoard(
  classId: string,
  className: string,
  students: readonly { id: string; name: string; avatar?: string; score: number }[],
): HonorGradeBoard {
  const studentScores = students.map(({ id, name, avatar, score }) => ({
    student: { id, displayName: name, avatar, classId, className, gradeId: '', gradeName: '' },
    total: score,
    dimensions: {},
  }));
  return {
    id: classId, name: className,
    rows: selectGrowthRanking({ dimensions: [], studentScores }, 'total', undefined, HONOR_RANK_SIZE),
  };
}

export interface HonorGroupPlanBoard {
  planId: string;
  planName: string;
  groupCount: number;
  board: HonorGradeBoard;
}

export function createHonorGroupBoard(
  planId: string,
  planName: string,
  groups: readonly { id: string; name: string; avatar?: string; memberCount: number; score: number }[],
): HonorGroupPlanBoard {
  const studentScores = groups.map(({ id, name, avatar, memberCount, score }) => ({
    student: {
      id,
      displayName: name,
      avatar,
      classId: planId,
      className: `${memberCount}人`,
      gradeId: '',
      gradeName: '',
    },
    total: Math.round(score * 100) / 100,
    dimensions: {},
  }));
  return {
    planId,
    planName,
    groupCount: groups.length,
    board: {
      id: `group-plan-${planId}`,
      name: planName,
      rows: selectGrowthRanking({ dimensions: [], studentScores }, 'total', undefined, HONOR_RANK_SIZE),
    },
  };
}

export function getHonorGradeGrid(gradeCount: number) {
  const columns = Math.max(1, Math.min(gradeCount, gradeCount > 9 ? 4 : 3));
  return { columns, rows: Math.max(1, Math.ceil(gradeCount / columns)), dense: gradeCount > 6 };
}

function splitHonorBoards(group: HonorGradeBoard[], stage: 'primary' | 'secondary') {
  return Array.from({ length: Math.ceil(group.length / HONOR_BOARDS_PER_PAGE) }, (_, index) => ({
    stage, boards: group.slice(index * HONOR_BOARDS_PER_PAGE, (index + 1) * HONOR_BOARDS_PER_PAGE),
  }));
}

export function createHonorStagePages(snapshot: HonorSnapshot, scoreMode: HonorScoreMode = 'total') {
  const boards = createHonorGradeBoards(snapshot, scoreMode);
  const primaryBoards = boards.filter(board => (snapshot.stages?.[board.id] ?? 'primary') === 'primary');
  const secondaryBoards = boards.filter(board => snapshot.stages?.[board.id] === 'middle' || snapshot.stages?.[board.id] === 'high');
  return [...splitHonorBoards(primaryBoards, 'primary'), ...splitHonorBoards(secondaryBoards, 'secondary')];
}
