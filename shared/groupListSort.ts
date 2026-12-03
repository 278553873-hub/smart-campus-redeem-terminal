import { useState } from 'react';

export const GROUP_SORT_LABELS = {
  added: '默认顺序',
  'score-desc': '总分从高到低',
  'score-asc': '总分从低到高',
  'name-asc': '组名正序',
  'name-desc': '组名倒序',
} as const;

export type GroupSort = keyof typeof GROUP_SORT_LABELS;

export const GROUP_SORT_OPTIONS = (Object.keys(GROUP_SORT_LABELS) as GroupSort[])
  .map(value => ({ value, label: GROUP_SORT_LABELS[value] }));

const groupNameCollator = new Intl.Collator('zh-CN-u-co-pinyin', { numeric: true, sensitivity: 'base' });

interface SortableGroup {
  id: string;
  name: string;
}

export function sortGroupList<T extends SortableGroup>(
  groups: readonly T[],
  sort: GroupSort,
  getScore: (groupId: string) => number,
): readonly T[] {
  if (sort === 'added') return groups;

  const direction = sort === 'score-desc' || sort === 'name-desc' ? -1 : 1;
  if (sort === 'name-asc' || sort === 'name-desc') {
    return [...groups].sort((left, right) => direction * groupNameCollator.compare(left.name, right.name));
  }

  return groups
    .map(group => {
      const score = getScore(group.id);
      return { group, score: Number.isFinite(score) ? Number(score.toFixed(2)) : 0 };
    })
    .sort((left, right) => direction * (left.score - right.score))
    .map(({ group }) => group);
}

export function useGroupListSort<T extends SortableGroup>(
  groups: readonly T[],
  scope: string,
  isSelecting: boolean,
  getScore: (groupId: string) => number,
) {
  const [sortByScope, setSortByScope] = useState<Record<string, GroupSort>>({});
  const [selectionOrder, setSelectionOrder] = useState<{ scope: string; positions: Map<string, number> } | null>(null);
  const sort = sortByScope[scope] ?? 'added';
  const positions = isSelecting && selectionOrder?.scope === scope ? selectionOrder.positions : null;
  const displayedGroups = positions
    ? [...groups].sort((left, right) => (positions.get(left.id) ?? positions.size) - (positions.get(right.id) ?? positions.size))
    : sortGroupList(groups, sort, getScore);

  if (isSelecting && !positions) {
    setSelectionOrder({ scope, positions: new Map(displayedGroups.map((group, index) => [group.id, index])) });
  } else if (!isSelecting && selectionOrder) {
    setSelectionOrder(null);
  }

  const setSort = (value: GroupSort) => setSortByScope(current => ({ ...current, [scope]: value }));
  return { sort, setSort, displayedGroups };
}
