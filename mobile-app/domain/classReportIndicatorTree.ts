import type { ClassReportIndicatorPath } from '../data/classReportIndicatorDemo';

export interface ClassReportIndicatorMetrics {
  eventCount: number;
  addScore: number;
  deductScore: number;
  netScore: number;
}

export interface ClassReportIndicatorNode {
  id: string;
  label: string;
  level: 1 | 2 | 3;
  toneIndex: number;
  metrics: ClassReportIndicatorMetrics;
  children: ClassReportIndicatorNode[];
}

interface MutableIndicatorNode extends Omit<ClassReportIndicatorNode, 'children'> {
  children: MutableIndicatorNode[];
}

const emptyMetrics = (): ClassReportIndicatorMetrics => ({
  eventCount: 0,
  addScore: 0,
  deductScore: 0,
  netScore: 0,
});

const addMetrics = (target: ClassReportIndicatorMetrics, source: ClassReportIndicatorMetrics) => {
  target.eventCount += source.eventCount;
  target.addScore += source.addScore;
  target.deductScore += source.deductScore;
  target.netScore += source.netScore;
};

const allocateEventCounts = (leafCount: number, totalRecords: number) => {
  if (leafCount === 0 || totalRecords <= 0) return Array.from({ length: leafCount }, () => 0);

  const weights = Array.from({ length: leafCount }, (_, index) => 8 + ((index * 7) % 11));
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  const counts = weights.map(weight => Math.floor((totalRecords * weight) / totalWeight));
  let remainder = totalRecords - counts.reduce((sum, value) => sum + value, 0);

  for (let index = 0; remainder > 0; index = (index + 1) % counts.length) {
    counts[index] += 1;
    remainder -= 1;
  }

  return counts;
};

const createLeafMetrics = (eventCount: number, leafIndex: number): ClassReportIndicatorMetrics => {
  const positiveRatio = 0.72 + (leafIndex % 5) * 0.04;
  const positiveEvents = Math.min(eventCount, Math.round(eventCount * positiveRatio));
  const negativeEvents = eventCount - positiveEvents;
  const addScore = positiveEvents * (1 + (leafIndex % 3));
  const deductScore = negativeEvents * (1 + (leafIndex % 2));

  return {
    eventCount,
    addScore,
    deductScore,
    netScore: addScore - deductScore,
  };
};

const aggregateNode = (node: MutableIndicatorNode): ClassReportIndicatorMetrics => {
  if (node.children.length === 0) return node.metrics;

  const metrics = emptyMetrics();
  node.children.forEach(child => addMetrics(metrics, aggregateNode(child)));
  node.metrics = metrics;
  return metrics;
};

export const buildClassReportIndicatorTree = (
  paths: readonly ClassReportIndicatorPath[],
  totalRecords: number,
): ClassReportIndicatorNode[] => {
  const roots: MutableIndicatorNode[] = [];
  const eventCounts = allocateEventCounts(paths.length, Math.max(0, Math.round(totalRecords)));

  paths.forEach(([levelOne, levelTwo, levelThree], leafIndex) => {
    let root = roots.find(node => node.label === levelOne);
    if (!root) {
      const rootIndex = roots.length;
      root = {
        id: `indicator-${rootIndex + 1}`,
        label: levelOne,
        level: 1,
        toneIndex: rootIndex,
        metrics: emptyMetrics(),
        children: [],
      };
      roots.push(root);
    }

    let branch = root.children.find(node => node.label === levelTwo);
    if (!branch) {
      branch = {
        id: `${root.id}-${root.children.length + 1}`,
        label: levelTwo,
        level: 2,
        toneIndex: root.toneIndex,
        metrics: emptyMetrics(),
        children: [],
      };
      root.children.push(branch);
    }

    branch.children.push({
      id: `${branch.id}-${branch.children.length + 1}`,
      label: levelThree,
      level: 3,
      toneIndex: root.toneIndex,
      metrics: createLeafMetrics(eventCounts[leafIndex], leafIndex),
      children: [],
    });
  });

  roots.forEach(aggregateNode);
  return roots;
};

export interface ClassReportRecordIndicatorInput {
  indicatorPath?: readonly string[];
  scoreChange?: number;
  isBad?: boolean;
  additionalIndicatorScores?: readonly {
    indicatorPath?: readonly string[];
    scoreChange?: number;
  }[];
}

/**
 * 基于真实评价记录列表聚合三级指标树，确保「五育分布」主图、下钻抽屉与穿透进入的「评价明细」条数和分值 100% 同源一致。
 */
export const buildClassReportIndicatorTreeFromRecords = (
  paths: readonly ClassReportIndicatorPath[],
  records: readonly ClassReportRecordIndicatorInput[],
): ClassReportIndicatorNode[] => {
  const roots: MutableIndicatorNode[] = [];

  paths.forEach(([levelOne, levelTwo, levelThree]) => {
    let root = roots.find(node => node.label === levelOne);
    if (!root) {
      const rootIndex = roots.length;
      root = {
        id: `indicator-${rootIndex + 1}`,
        label: levelOne,
        level: 1,
        toneIndex: rootIndex,
        metrics: emptyMetrics(),
        children: [],
      };
      roots.push(root);
    }

    let branch = root.children.find(node => node.label === levelTwo);
    if (!branch) {
      branch = {
        id: `${root.id}-${root.children.length + 1}`,
        label: levelTwo,
        level: 2,
        toneIndex: root.toneIndex,
        metrics: emptyMetrics(),
        children: [],
      };
      root.children.push(branch);
    }

    if (!branch.children.some(leaf => leaf.label === levelThree)) {
      branch.children.push({
        id: `${branch.id}-${branch.children.length + 1}`,
        label: levelThree,
        level: 3,
        toneIndex: root.toneIndex,
        metrics: emptyMetrics(),
        children: [],
      });
    }
  });

  const findLeaf = (rawPath: readonly string[] | undefined): MutableIndicatorNode | undefined => {
    if (!rawPath?.length) return undefined;
    const [l1, l2, l3] = rawPath;
    const root = roots.find(node => node.label === l1);
    if (!root) return undefined;
    const branch = (l2 ? root.children.find(node => node.label === l2) : undefined) ?? root.children[0];
    if (!branch) return undefined;
    return (l3 ? branch.children.find(node => node.label === l3) : undefined) ?? branch.children[0];
  };

  records.forEach(record => {
    const primaryLeaf = findLeaf(record.indicatorPath);
    if (primaryLeaf) {
      primaryLeaf.metrics.eventCount += 1;
      const rawScore = Number.isFinite(record.scoreChange) ? Number(record.scoreChange) : 0;
      if (record.isBad || rawScore < 0) {
        primaryLeaf.metrics.deductScore += Math.max(0, Math.abs(rawScore));
      } else if (rawScore > 0) {
        primaryLeaf.metrics.addScore += rawScore;
      }
      primaryLeaf.metrics.netScore = primaryLeaf.metrics.addScore - primaryLeaf.metrics.deductScore;
    }

    record.additionalIndicatorScores?.forEach(extra => {
      const extraLeaf = findLeaf(extra.indicatorPath);
      if (!extraLeaf) return;
      const extraScore = Number.isFinite(extra.scoreChange) ? Number(extra.scoreChange) : 0;
      if (extraScore < 0) {
        extraLeaf.metrics.deductScore += Math.abs(extraScore);
      } else if (extraScore > 0) {
        extraLeaf.metrics.addScore += extraScore;
      }
      extraLeaf.metrics.netScore = extraLeaf.metrics.addScore - extraLeaf.metrics.deductScore;
    });
  });

  roots.forEach(aggregateNode);
  return roots;
};

export const getClassReportIndicatorNode = (
  roots: readonly ClassReportIndicatorNode[],
  path: readonly string[],
) => {
  let nodes = roots;
  let current: ClassReportIndicatorNode | undefined;

  for (const id of path) {
    current = nodes.find(node => node.id === id);
    if (!current) return undefined;
    nodes = current.children;
  }

  return current;
};
