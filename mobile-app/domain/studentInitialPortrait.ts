/** 川大附小西区分校一年级「学生初始画像（工具四）」领域模型（严格对齐 tool4.report.v2 Schema）。 */

export type ObservationDimensionKey = 'temperament' | 'interest' | 'social' | 'difficulty' | 'expectation';
export type TemperamentJudgment = '三方吻合' | '家长与教师观察有差异' | '尚不清晰';
export type LightDimension = '求真' | '从善' | '尚美' | '学活' | '乐健' | '悦群';
export type FiveEducationKey = 'moral' | 'intellectual' | 'physical' | 'aesthetic' | 'labor';
export type ThreeCapabilityKey = 'motivation' | 'judgment' | 'creativity';
export type InitialPortraitReviewStatus = 'ai_draft' | 'teacher_reviewed' | 'published';
export type InitialPortraitSectionKey =
  | 'coverDate'
  | 'observations'
  | 'voices'
  | 'fiveEducations'
  | 'threeCapabilities'
  | 'lightDirection'
  | 'watchList'
  | 'message';

export interface TemperamentObservationItem {
  dimensionKey: 'temperament';
  parent: string;
  child: string;
  teacher: string;
  temperamentJudgment: TemperamentJudgment;
  judgmentBody: null;
}

export interface NarrativeObservationItem {
  dimensionKey: Exclude<ObservationDimensionKey, 'temperament'>;
  parent: string;
  child: string;
  teacher: string;
  temperamentJudgment: null;
  judgmentBody: string;
}

export type ObservationItem = TemperamentObservationItem | NarrativeObservationItem;

export interface TeacherVoiceEntry {
  context: string;
  quote: string;
}

export interface PortraitVoices {
  parent: string[];
  child: string[];
  teacher: TeacherVoiceEntry[];
}

export interface FiveEducationsContent {
  moral: string;
  intellectual: string;
  physical: string;
  aesthetic: string;
  labor: string;
}

export interface ThreeCapabilitiesContent {
  motivation: string;
  judgment: string;
  creativity: string;
}

export interface LightDimensionChoice {
  dimension: string;
  note: string;
}

export interface LightDirectionContent {
  childWant: LightDimensionChoice | null;
  childStrong: LightDimensionChoice | null;
  parentPriority: LightDimensionChoice[];
  teacherTendency: LightDimensionChoice | null;
  synthesis: string;
}

export interface WatchListItem {
  title: string;
  text: string;
}

export interface PortraitMessageContent {
  traits: [string, string, string];
  mostNeedToBeUnderstood: string;
  companionStartPoint: string;
}

export interface PortraitQualityConflict {
  topic: string;
  detail: string;
}

export interface PortraitQualityMeta {
  status: 'ready' | 'needs_review' | 'blocked';
  missingFields: string[];
  conflicts: PortraitQualityConflict[];
  reviewNotes: string[];
}

/** 第一层：对应 tool4-ai-output.schema.json */
export interface InitialPortraitContent {
  observations: [
    TemperamentObservationItem,
    NarrativeObservationItem & { dimensionKey: 'interest' },
    NarrativeObservationItem & { dimensionKey: 'social' },
    NarrativeObservationItem & { dimensionKey: 'difficulty' },
    NarrativeObservationItem & { dimensionKey: 'expectation' },
  ];
  voices: PortraitVoices;
  fiveEducations: FiveEducationsContent;
  threeCapabilities: ThreeCapabilitiesContent;
  lightDirection: LightDirectionContent;
  watchList: WatchListItem[];
  message: PortraitMessageContent;
  qualityMeta: PortraitQualityMeta;
}

export interface InitialPortraitMeta {
  schoolId: string;
  schoolName: string;
  studentId: string;
  studentNo?: string;
  studentName: string;
  gender: 'male' | 'female';
  grade: string;
  className: string;
  academicTerm: string;
  imagingDate: string;
  sourcesLabel: string;
  coverTitle: string;
  motto: string;
}

export interface InitialPortraitReviewState {
  status: InitialPortraitReviewStatus;
  editedSections: InitialPortraitSectionKey[];
  generatedAt: string;
  updatedAt: string;
  updatedBy: string | null;
  publishedAt: string | null;
}

/** 第二层：对应 tool4-report-document.schema.json */
export interface InitialPortraitDocument {
  schemaVersion: 'tool4.report.v2';
  templateId: 'cd-fuxiao-west-g1-initial-portrait-tool4';
  promptVersion: string;
  reportId: string;
  meta: InitialPortraitMeta;
  originalImagingDate: string;
  aiOriginalContent: InitialPortraitContent;
  currentContent: InitialPortraitContent;
  reviewState: InitialPortraitReviewState;
  isDemoTemplateAdapted?: boolean;
}

export interface ObservationDimensionMeta {
  key: ObservationDimensionKey;
  label: string;
  shortLabel: string;
  judgmentPrefix: string;
  stripRegex?: RegExp;
}

export const OBSERVATION_DIMENSIONS: readonly ObservationDimensionMeta[] = [
  { key: 'temperament', label: '孩子的气质与关键词', shortLabel: '气质与关键词', judgmentPrefix: '' },
  { key: 'interest', label: '最突出的兴趣/光', shortLabel: '兴趣与光', judgmentPrefix: '兴趣方向：', stripRegex: /^(?:核心)?兴趣方向[：:]\s*/ },
  { key: 'social', label: '交往风格', shortLabel: '交往风格', judgmentPrefix: '交往模式：', stripRegex: /^(?:核心)?交往模式[：:]\s*/ },
  { key: 'difficulty', label: '面对困难的态度', shortLabel: '面对困难', judgmentPrefix: '应对模式：', stripRegex: /^应对模式(?:初显)?[：:]\s*/ },
  { key: 'expectation', label: '入学期待/担忧', shortLabel: '期待与担忧', judgmentPrefix: '关切点：', stripRegex: /^(?:重点)?关切点[：:]\s*/ },
] as const;

export const TEMPERAMENT_JUDGMENT_OPTIONS: readonly {
  value: TemperamentJudgment;
  hint: string;
}[] = [
  { value: '三方吻合', hint: '家长、孩子与教师看到的性情表现基本一致' },
  { value: '家长与教师观察有差异', hint: '家庭场景与校内场景的表达或主动性存在不同' },
  { value: '尚不清晰', hint: '目前记录有限或线索较分散，建议后续继续观察' },
] as const;

export const FIVE_EDUCATION_FIELDS: readonly {
  key: FiveEducationKey;
  badge: string;
  subtitle: string;
  fullLabel: string;
  placeholder: string;
}[] = [
  { key: 'moral', badge: '德', subtitle: '文明习惯与交往方式', fullLabel: '德（文明习惯与交往方式）', placeholder: '记录文明礼仪、同伴交往、助人习惯等具体表现' },
  { key: 'intellectual', badge: '智', subtitle: '好奇心与认知兴趣', fullLabel: '智（好奇心与认知兴趣）', placeholder: '记录好奇提问、思考、阅读、复述故事等表现' },
  { key: 'physical', badge: '体', subtitle: '作息与运动爱好', fullLabel: '体（作息与运动爱好）', placeholder: '记录日常作息规律、户外活动与体育运动爱好' },
  { key: 'aesthetic', badge: '美', subtitle: '审美表达与创造力', fullLabel: '美（审美表达与创造力）', placeholder: '记录画画、音乐、编故事、角色扮演等艺术表达' },
  { key: 'labor', badge: '劳', subtitle: '自理与动手', fullLabel: '劳（自理与动手）', placeholder: '记录穿衣、整理物品、用餐、动手制作等自理表现' },
] as const;

export const THREE_CAPABILITY_FIELDS: readonly {
  key: ThreeCapabilityKey;
  label: string;
  hint: string;
  placeholder: string;
}[] = [
  { key: 'motivation', label: '内驱力', hint: '主动探索、提问与投入热情', placeholder: '记录孩子在熟悉或新鲜活动中的主动提问与投入细节' },
  { key: 'judgment', label: '判断力', hint: '遇到冲突或难题时的应对选择', placeholder: '记录孩子面对分歧或难题时的求助、观察与判断行为' },
  { key: 'creativity', label: '创造力', hint: '想象表达、搭建与动手组合', placeholder: '记录孩子编故事、画画、搭积木或角色扮演中的创意表现' },
] as const;

export const LIGHT_DIMENSION_OPTIONS: readonly {
  value: LightDimension;
  meaning: string;
}[] = [
  { value: '求真', meaning: '爱思考、有好奇心' },
  { value: '从善', meaning: '有爱心、品行端正' },
  { value: '尚美', meaning: '懂欣赏、喜欢创造' },
  { value: '学活', meaning: '敢尝试、善于动手' },
  { value: '乐健', meaning: '身体棒、心态阳光' },
  { value: '悦群', meaning: '会合作、乐于分享' },
] as const;

export const COMPANION_FRAME_PREFIX = '我对接下来的陪伴，想先从';
export const COMPANION_FRAME_SUFFIX = '开始留意。';

/** 宽松且规整（均为 10 的倍数）的文本框字数上限配置。 */
export const PORTRAIT_LENGTH_GUIDE = {
  observationCell: { recommended: 100, max: 300 },
  observationJudgment: { recommended: 100, max: 300 },
  voiceBlock: { recommended: 200, max: 500 },
  fiveEducation: { recommended: 120, max: 300 },
  threeCapability: { recommended: 120, max: 300 },
  lightField: { recommended: 100, max: 300 },
  lightSynthesis: { recommended: 200, max: 500 },
  watchTitle: { recommended: 30, max: 50 },
  watchText: { recommended: 120, max: 300 },
  messageTrait: { recommended: 10, max: 30 },
  messageNeed: { recommended: 120, max: 300 },
  messageStartPoint: { recommended: 50, max: 150 },
} as const;

export function getObservationDimensionMeta(key: ObservationDimensionKey): ObservationDimensionMeta {
  return OBSERVATION_DIMENSIONS.find(item => item.key === key) ?? OBSERVATION_DIMENSIONS[0];
}

export function formatImagingDateZh(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[1]}年${Number(match[2])}月${Number(match[3])}日`;
}

export function stripJudgmentPrefix(key: Exclude<ObservationDimensionKey, 'temperament'>, text: string): string {
  const meta = getObservationDimensionMeta(key);
  const trimmed = text.trim();
  return meta.stripRegex ? trimmed.replace(meta.stripRegex, '').trim() : trimmed;
}

/**
 * 格式化初步判断：
 * - 气质维度返回三选一枚举值；
 * - 其余四项由 AI 生成时已带前缀，编辑态允许老师自由修改整句，因此直接所见即所得展示。
 */
export function formatObservationJudgment(item: ObservationItem): string {
  if (item.dimensionKey === 'temperament') return item.temperamentJudgment;
  return item.judgmentBody.trim();
}

export function formatLightChoice(choice: LightDimensionChoice | null): string {
  if (!choice) return '';
  const dim = choice.dimension.trim();
  const note = choice.note.trim();
  if (!dim) return note;
  return note ? `${dim}（${note}）` : dim;
}

export function formatLightChoiceList(choices: readonly LightDimensionChoice[]): string {
  return choices.map(choice => formatLightChoice(choice)).filter(Boolean).join('、');
}

export function parseLightChoiceText(raw: string): LightDimensionChoice | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = /^([^（(]+?)[（(](.+)[）)]$/.exec(trimmed);
  if (match) {
    return { dimension: match[1].trim(), note: match[2].trim() };
  }
  return { dimension: trimmed, note: '' };
}

export function parseLightChoiceListText(raw: string): LightDimensionChoice[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const parts: string[] = [];
  let buffer = '';
  let depth = 0;
  for (const ch of trimmed) {
    if (ch === '（' || ch === '(') depth += 1;
    else if (ch === '）' || ch === ')') depth = Math.max(0, depth - 1);
    if (ch === '、' && depth === 0) {
      if (buffer.trim()) parts.push(buffer.trim());
      buffer = '';
      continue;
    }
    buffer += ch;
  }
  if (buffer.trim()) parts.push(buffer.trim());
  return parts
    .map(part => parseLightChoiceText(part))
    .filter((item): item is LightDimensionChoice => item !== null);
}

/** 老师看到了：编辑态文本与外层展示保持一致（场景换行接表现，多条之间空一行）。 */
export function formatTeacherVoicesToText(entries: readonly TeacherVoiceEntry[]): string {
  return entries
    .map(entry => {
      const ctx = entry.context.trim();
      const quote = entry.quote.trim();
      if (ctx && quote) return `${ctx}\n${quote}`;
      return quote || ctx;
    })
    .filter(Boolean)
    .join('\n\n');
}

export function parseTeacherVoicesFromText(raw: string): TeacherVoiceEntry[] {
  const blocks = raw
    .trim()
    .split(/\r?\n\s*\r?\n+/)
    .map(block => block.trim())
    .filter(Boolean);
  return blocks.map(block => {
    const lines = block.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length >= 2) {
      return { context: lines[0], quote: lines.slice(1).join('\n') };
    }
    return { context: '', quote: lines[0] ?? '' };
  }).filter(entry => entry.quote.length > 0);
}

export function stripCompanionFrame(text: string): string {
  return text
    .trim()
    .replace(/^我对接下来的陪伴[，,]?\s*想先从/, '')
    .replace(/开始留意[。.]?$/, '')
    .trim();
}

export function clonePortraitContent(content: InitialPortraitContent): InitialPortraitContent {
  return JSON.parse(JSON.stringify(content)) as InitialPortraitContent;
}

export function isSectionModified(
  section: InitialPortraitSectionKey,
  currentContent: InitialPortraitContent,
  originalContent: InitialPortraitContent,
  currentDate?: string,
  originalDate?: string,
): boolean {
  switch (section) {
    case 'coverDate':
      return Boolean(currentDate && originalDate && currentDate !== originalDate);
    case 'observations':
      return JSON.stringify(currentContent.observations) !== JSON.stringify(originalContent.observations);
    case 'voices':
      return JSON.stringify(currentContent.voices) !== JSON.stringify(originalContent.voices);
    case 'fiveEducations':
      return JSON.stringify(currentContent.fiveEducations) !== JSON.stringify(originalContent.fiveEducations);
    case 'threeCapabilities':
      return JSON.stringify(currentContent.threeCapabilities) !== JSON.stringify(originalContent.threeCapabilities);
    case 'lightDirection':
      return JSON.stringify(currentContent.lightDirection) !== JSON.stringify(originalContent.lightDirection);
    case 'watchList':
      return JSON.stringify(currentContent.watchList) !== JSON.stringify(originalContent.watchList);
    case 'message':
      return JSON.stringify(currentContent.message) !== JSON.stringify(originalContent.message);
  }
}

export function computeEditedSections(
  currentContent: InitialPortraitContent,
  originalContent: InitialPortraitContent,
  currentDate: string,
  originalDate: string,
): InitialPortraitSectionKey[] {
  const allSections: InitialPortraitSectionKey[] = [
    'coverDate',
    'observations',
    'voices',
    'fiveEducations',
    'threeCapabilities',
    'lightDirection',
    'watchList',
    'message',
  ];
  return allSections.filter(section =>
    isSectionModified(section, currentContent, originalContent, currentDate, originalDate),
  );
}

const VALID_TEMPERAMENT_JUDGMENTS = new Set<string>(TEMPERAMENT_JUDGMENT_OPTIONS.map(item => item.value));

export function validateObservationItem(item: ObservationItem): string | null {
  const cellMax = PORTRAIT_LENGTH_GUIDE.observationCell.max;
  if (item.parent.length > cellMax) return `家长问卷内容不能超过 ${cellMax} 字。`;
  if (item.child.length > cellMax) return `学生访谈内容不能超过 ${cellMax} 字。`;
  if (item.teacher.length > cellMax) return `教师观察内容不能超过 ${cellMax} 字。`;
  if (item.dimensionKey === 'temperament') {
    if (!VALID_TEMPERAMENT_JUDGMENTS.has(item.temperamentJudgment)) return '请选择有效的气质初步判断选项。';
    return null;
  }
  const judgmentMax = PORTRAIT_LENGTH_GUIDE.observationJudgment.max;
  if (item.judgmentBody.trim().length > judgmentMax) {
    return `初步判断内容不能超过 ${judgmentMax} 字。`;
  }
  return null;
}

export function validateVoices(voices: PortraitVoices): string | null {
  const max = PORTRAIT_LENGTH_GUIDE.voiceBlock.max;
  if (voices.parent.join('\n').length > max) return `家长说内容不能超过 ${max} 字。`;
  if (voices.child.join('\n').length > max) return `孩子说内容不能超过 ${max} 字。`;
  if (formatTeacherVoicesToText(voices.teacher).length > max) {
    return `老师看到了内容不能超过 ${max} 字。`;
  }
  return null;
}

export function validateLightDirection(light: LightDirectionContent): string | null {
  const fieldMax = PORTRAIT_LENGTH_GUIDE.lightField.max;
  const synthesisMax = PORTRAIT_LENGTH_GUIDE.lightSynthesis.max;
  const fields = [
    formatLightChoice(light.childWant),
    formatLightChoice(light.childStrong),
    formatLightChoiceList(light.parentPriority),
    formatLightChoice(light.teacherTendency),
  ];
  if (fields.some(value => value.length > fieldMax)) {
    return `光芒图方向单项内容不能超过 ${fieldMax} 字。`;
  }
  if (!light.synthesis.trim()) return '请填写交汇建议。';
  if (light.synthesis.trim().length > synthesisMax) return `交汇建议不能超过 ${synthesisMax} 字。`;
  return null;
}

export function validateWatchItem(item: WatchListItem): string | null {
  if (item.title.trim().length < 1) return '请填写卡片标题。';
  if (item.title.trim().length > PORTRAIT_LENGTH_GUIDE.watchTitle.max) return `标题不能超过 ${PORTRAIT_LENGTH_GUIDE.watchTitle.max} 字。`;
  if (item.text.trim().length < 1) return '请填写卡片内容。';
  if (item.text.trim().length > PORTRAIT_LENGTH_GUIDE.watchText.max) return `内容不能超过 ${PORTRAIT_LENGTH_GUIDE.watchText.max} 字。`;
  return null;
}

export function validateWatchList(watchList: readonly WatchListItem[]): string | null {
  if (watchList.length > 6) return '待观察区最多保留 6 张卡片。';
  for (let i = 0; i < watchList.length; i += 1) {
    const err = validateWatchItem(watchList[i]);
    if (err) return `第 ${i + 1} 张卡片：${err}`;
  }
  return null;
}

export function validateMessage(message: PortraitMessageContent): string | null {
  if (message.traits.length !== 3) return '请完整填写 3 个特质。';
  for (let i = 0; i < 3; i += 1) {
    const trait = message.traits[i].trim();
    if (!trait) return `请填写第 ${i + 1} 个特质。`;
    if (trait.length > PORTRAIT_LENGTH_GUIDE.messageTrait.max) return `第 ${i + 1} 个特质不能超过 ${PORTRAIT_LENGTH_GUIDE.messageTrait.max} 字。`;
  }
  if (!message.mostNeedToBeUnderstood.trim()) return '请填写最需要被理解的内容。';
  if (message.mostNeedToBeUnderstood.trim().length > PORTRAIT_LENGTH_GUIDE.messageNeed.max) {
    return `最需要被理解的内容不能超过 ${PORTRAIT_LENGTH_GUIDE.messageNeed.max} 字。`;
  }
  const cleanStart = stripCompanionFrame(message.companionStartPoint);
  if (!cleanStart) return '请填写接下来的陪伴切入点。';
  if (cleanStart.length > PORTRAIT_LENGTH_GUIDE.messageStartPoint.max) return `陪伴切入点不能超过 ${PORTRAIT_LENGTH_GUIDE.messageStartPoint.max} 字。`;
  return null;
}

export function validateInitialPortraitContent(content: InitialPortraitContent): string | null {
  if (!content || !Array.isArray(content.observations) || content.observations.length !== 5) {
    return '基础信息汇总必须固定包含 5 个维度。';
  }
  const expectedKeys: ObservationDimensionKey[] = ['temperament', 'interest', 'social', 'difficulty', 'expectation'];
  for (let i = 0; i < expectedKeys.length; i += 1) {
    const item = content.observations[i];
    if (!item || item.dimensionKey !== expectedKeys[i]) {
      return `基础信息汇总第 ${i + 1} 项维度顺序不正确。`;
    }
    const err = validateObservationItem(item);
    if (err) return err;
  }
  const voicesErr = validateVoices(content.voices);
  if (voicesErr) return voicesErr;
  for (const field of FIVE_EDUCATION_FIELDS) {
    const text = content.fiveEducations[field.key];
    if (typeof text !== 'string' || text.length > PORTRAIT_LENGTH_GUIDE.fiveEducation.max) {
      return `五育初印象「${field.badge}」内容无效或超过 ${PORTRAIT_LENGTH_GUIDE.fiveEducation.max} 字上限。`;
    }
  }
  for (const field of THREE_CAPABILITY_FIELDS) {
    const text = content.threeCapabilities[field.key];
    if (typeof text !== 'string' || text.length > PORTRAIT_LENGTH_GUIDE.threeCapability.max) {
      return `三力小萌芽「${field.label}」内容无效或超过 ${PORTRAIT_LENGTH_GUIDE.threeCapability.max} 字上限。`;
    }
  }
  const lightErr = validateLightDirection(content.lightDirection);
  if (lightErr) return lightErr;
  const watchErr = validateWatchList(content.watchList);
  if (watchErr) return watchErr;
  const messageErr = validateMessage(content.message);
  if (messageErr) return messageErr;
  if (!content.qualityMeta || !['ready', 'needs_review', 'blocked'].includes(content.qualityMeta.status)) {
    return '缺少有效的内部质检状态。';
  }
  return null;
}
