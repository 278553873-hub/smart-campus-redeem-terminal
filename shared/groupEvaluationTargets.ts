const normalize = (text: string) => text.replace(/\s/g, '');

/** Null denotes a whole-group evaluation. An empty list denotes an unresolved subset. */
export function resolveGroupMemberSubset<T extends { id: string; name: string }>(
  description: string,
  members: readonly T[],
  numberedMemberIds?: readonly string[],
): T[] | null {
  const text = normalize(description);
  const mentions = (part: string) => members.filter(member => {
    const name = normalize(member.name);
    return name.length >= 2 && part.includes(name);
  });
  const exclusion = text.match(/(?:除了|除去|除)(.+?)(?:以外|之外|外|[，,]|其余|其他|剩下)/);
  if (exclusion) {
    const excluded = new Set([...mentions(exclusion[1]).map(member => member.id), ...(numberedMemberIds ?? [])]);
    return excluded.size > 0 ? members.filter(member => !excluded.has(member.id)) : [];
  }
  const selected = new Set([...mentions(text).map(member => member.id), ...(numberedMemberIds ?? [])]);
  if (selected.size > 0) return members.filter(member => selected.has(member.id));
  const asksForSubset = /其中|部分|只评价|(?:里|中|内)的(?!全体|全部|所有|每|同学|学生|成员|大家)/.test(text)
    || /(?:^|[，,、])(?:里|中|内)(?!的?(?:全体|全部|所有|每|同学|学生|成员|大家|都|均|一起)|[，,。；;]|$)/.test(text);
  if (numberedMemberIds || asksForSubset) return [];
  return null;
}
