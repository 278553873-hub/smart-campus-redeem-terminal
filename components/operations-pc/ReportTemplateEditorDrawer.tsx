import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Button, Drawer, Input, Message, Modal, Radio, Select, Switch, Tag,
} from '@arco-design/web-react';
import { Eye, FileCode2, PencilLine, RotateCcw } from 'lucide-react';
import ReportCardMiniPreview, {
  SubjectDetailMiniPreview,
} from './ReportCardMiniPreview';
import SectionVisualStyleFields from './SectionVisualStyleFields';
import TermReportThemePhonePreview from './TermReportThemePhonePreview';
import TermReportA4Preview from '../term-report/TermReportA4Preview';
import { getReportBackgroundStyleAssets } from '../../mobile-app/assets/termReportBackgroundAssets';
import {
  areCardAppearancesEqual,
  compileTermReportPromptsForProfile,
  COVER_SECTION_KEY,
  DEFAULT_CARD_APPEARANCE,
  FIVE_EDUCATION_STYLE_OPTIONS,
  formatCardAppearanceSummary,
  getContentFormatLabel,
  getContentModeLabel,
  getCoverStyleMeta,
  getFiveEducationStyleLabel,
  getSubjectDetailStyleLabel,
  groupPromptSectionsByCategory,
  isSectionDefaultEnabledForSchool,
  isSectionEnabledInProfile,
  NON_AI_RADAR_SECTION_KEY,
  normalizeCardAppearance,
  OVERALL_STYLE_SECTION_KEY,
  REPORT_COVER_MODULE,
  REPORT_COVER_STYLE_OPTIONS,
  resolveSectionContentFormat,
  SUBJECT_DETAIL_SECTION_KEY,
  SUBJECT_DETAIL_STYLE_OPTIONS,
  type PromptSectionModuleId,
  type ReportCardAppearance,
  type ReportCoverStyleId,
  type ReportPromptProfile,
  type ReportSectionContentFormat,
  type SubjectDetailStyleId,
  type TermReportPromptTemplate,
} from './operationsTermReportPrompts';
import {
  createDefaultTermReportConfig,
  SUBJECT_SCORES_SECTION_ID,
  type FiveEducationChartStyle,
  type SubjectGradeDisplayMode,
} from '../../shared/termReportConfig';
import {
  getA4SlotMeta,
  getTermReportSectionA4Spec,
  resolveSectionA4SlotSize,
  TERM_REPORT_A4_SLOT_OPTIONS,
  type TermReportA4SlotSize,
} from '../../shared/termReportA4Layout';
import {
  DEFAULT_REPORT_BACKGROUND_STYLE,
  getReportBackgroundStyleLabel,
  REPORT_BACKGROUND_STYLE_OPTIONS,
  type ReportBackgroundStyleId,
} from '../../shared/termReportBackgroundStyles';

type SelectedTemplateNode =
  | { kind: 'overallStyle'; id: typeof OVERALL_STYLE_SECTION_KEY }
  | { kind: 'cover'; id: typeof COVER_SECTION_KEY }
  | { kind: 'section'; id: PromptSectionModuleId }
  | { kind: 'subjectDetail'; id: typeof SUBJECT_DETAIL_SECTION_KEY };

interface ReportTemplateEditorDrawerProps {
  profile: ReportPromptProfile;
  template: TermReportPromptTemplate;
  onUpdateProfile: (next: ReportPromptProfile) => void;
  onClose: () => void;
}

const formatNow = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

export default function ReportTemplateEditorDrawer({
  profile,
  template,
  onUpdateProfile,
  onClose,
}: ReportTemplateEditorDrawerProps) {
  const [selected, setSelected] = useState<SelectedTemplateNode>({ kind: 'overallStyle', id: OVERALL_STYLE_SECTION_KEY });
  const [isEditingNode, setIsEditingNode] = useState(false);

  // 编辑态局部草稿
  const [editCoverStyle, setEditCoverStyle] = useState<ReportCoverStyleId>(profile.overrides.coverStyle ?? template.coverStyle);
  const [editBackgroundStyle, setEditBackgroundStyle] = useState<ReportBackgroundStyleId>(
    profile.overrides.backgroundStyle ?? template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE,
  );
  const [editCardStyle, setEditCardStyle] = useState<ReportCardAppearance>({ ...DEFAULT_CARD_APPEARANCE });
  const [editFiveEduStyle, setEditFiveEduStyle] = useState<FiveEducationChartStyle>(profile.overrides.fiveEducationChartStyle ?? template.fiveEducationChartStyle);
  const [editSubjectDetailStyle, setEditSubjectDetailStyle] = useState<SubjectDetailStyleId>(
    profile.overrides.subjectDetailStyle ?? template.subjectDetailModule.detailStyle,
  );
  const [editSubjectPhysicalFitness, setEditSubjectPhysicalFitness] = useState<boolean>(
    typeof profile.overrides.subjectDetailPhysicalFitness === 'boolean'
      ? profile.overrides.subjectDetailPhysicalFitness
      : template.subjectDetailModule.includePhysicalFitness,
  );
  const [editSchoolDefaultEnabled, setEditSchoolDefaultEnabled] = useState<boolean>(true);
  const [editContentFormat, setEditContentFormat] = useState<ReportSectionContentFormat>('list');
  const [editA4SlotSize, setEditA4SlotSize] = useState<TermReportA4SlotSize>('half');
  const [editPromptText, setEditPromptText] = useState<string>('');

  // 模版基本信息（名称/备注）编辑态
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaName, setMetaName] = useState(profile.name);
  const [metaDesc, setMetaDesc] = useState(profile.description);

  // 右侧常驻实时预览通道切换（手机端 / A4 打印），以及独立「查看拼接提示词」弹窗
  const [livePreviewChannel, setLivePreviewChannel] = useState<'mobile' | 'a4'>('mobile');
  const [promptModalOpen, setPromptModalOpen] = useState(false);
  const [promptModalTab, setPromptModalTab] = useState<'overall' | 'subjectDetail'>('overall');
  const [previewSubjectMode, setPreviewSubjectMode] = useState<SubjectGradeDisplayMode>('detailed_report');

  const groupedSections = useMemo(
    () => groupPromptSectionsByCategory(template.sectionModules),
    [template.sectionModules],
  );

  const selectedSection = useMemo(
    () => (selected.kind === 'section' ? template.sectionModules.find(item => item.sectionId === selected.id) : undefined),
    [template.sectionModules, selected],
  );

  // 将正在编辑态的草稿实时合入预览配置，确保右侧常驻预览“所改即所得”
  const livePreviewProfile = useMemo<ReportPromptProfile>(() => {
    if (!isEditingNode) return profile;
    const baseOverrides = profile.overrides ?? {};
    if (selected.kind === 'overallStyle') {
      const baseBg = template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE;
      return {
        ...profile,
        overrides: {
          ...baseOverrides,
          backgroundStyle: editBackgroundStyle === baseBg ? undefined : editBackgroundStyle,
        },
      };
    }
    if (selected.kind === 'cover') {
      return {
        ...profile,
        overrides: {
          ...baseOverrides,
          coverStyle: editCoverStyle === template.coverStyle ? undefined : editCoverStyle,
        },
      };
    }
    if (selected.kind === 'section' && selectedSection) {
      const sectionKey = selectedSection.sectionKey || selectedSection.sectionId;
      return {
        ...profile,
        overrides: {
          ...baseOverrides,
          fiveEducationChartStyle: sectionKey === NON_AI_RADAR_SECTION_KEY
            ? editFiveEduStyle
            : baseOverrides.fiveEducationChartStyle,
          sectionCardStyles: {
            ...(baseOverrides.sectionCardStyles ?? {}),
            [sectionKey]: normalizeCardAppearance(editCardStyle),
          },
          sectionContentFormats: {
            ...(baseOverrides.sectionContentFormats ?? {}),
            ...(selectedSection.contentMode === 'ai' ? { [sectionKey]: editContentFormat } : {}),
          },
          sectionA4Sizes: {
            ...(baseOverrides.sectionA4Sizes ?? {}),
            [sectionKey]: editA4SlotSize,
          },
          sections: {
            ...(baseOverrides.sections ?? {}),
            ...(selectedSection.contentMode === 'fixedText' || selectedSection.contentMode === 'ai'
              ? { [sectionKey]: editPromptText }
              : {}),
          },
        },
      };
    }
    if (selected.kind === 'subjectDetail') {
      return {
        ...profile,
        overrides: {
          ...baseOverrides,
          subjectDetailStyle: editSubjectDetailStyle,
          subjectDetailPhysicalFitness: editSubjectPhysicalFitness,
          subjectDetail: editPromptText,
        },
      };
    }
    return profile;
  }, [
    isEditingNode,
    profile,
    selected,
    selectedSection,
    template.backgroundStyle,
    template.coverStyle,
    editBackgroundStyle,
    editCoverStyle,
    editFiveEduStyle,
    editCardStyle,
    editContentFormat,
    editA4SlotSize,
    editPromptText,
    editSubjectDetailStyle,
    editSubjectPhysicalFitness,
  ]);

  // 为常驻实时预览构造与当前模版及编辑草稿完全同步的配置快照
  const previewCompiledPlan = useMemo(() => {
    const config = createDefaultTermReportConfig();
    config.dataSources = config.dataSources.map(item => ({ ...item, enabled: true }));
    config.sections = config.sections.map(section => ({ ...section, enabled: true }));
    config.subjectDisplayMode = previewSubjectMode;
    return compileTermReportPromptsForProfile(template, livePreviewProfile, config);
  }, [template, livePreviewProfile, previewSubjectMode]);

  const commitOverrides = (
    updater: (prev: ReportPromptProfile['overrides']) => ReportPromptProfile['overrides'],
    successMessage?: string,
  ) => {
    const nextOverrides = updater(profile.overrides ?? {});
    const cleanedSections = Object.fromEntries(
      Object.entries(nextOverrides.sections ?? {}).filter(([, val]) => Boolean(val?.trim())),
    );
    const cleanedStyles = Object.fromEntries(
      Object.entries(nextOverrides.sectionCardStyles ?? {}).filter(([, style]) => Boolean(style)),
    );
    const cleanedContentFormats = Object.fromEntries(
      Object.entries(nextOverrides.sectionContentFormats ?? {}).filter(([, val]) => val === 'text' || val === 'list'),
    ) as Record<string, ReportSectionContentFormat>;
    const cleanedEnabled = Object.fromEntries(
      Object.entries(nextOverrides.sectionEnabled ?? {}).filter(([, val]) => typeof val === 'boolean'),
    );
    const cleanedDefaultEnabled = Object.fromEntries(
      Object.entries(nextOverrides.sectionDefaultEnabled ?? {}).filter(([, val]) => typeof val === 'boolean'),
    );
    const cleanedA4Sizes = Object.fromEntries(
      Object.entries(nextOverrides.sectionA4Sizes ?? {}).filter(([, val]) => Boolean(val)),
    ) as Record<string, TermReportA4SlotSize>;
    onUpdateProfile({
      ...profile,
      updatedAt: formatNow(),
      overrides: {
        ...nextOverrides,
        sectionEnabled: cleanedEnabled,
        sectionDefaultEnabled: cleanedDefaultEnabled,
        sections: cleanedSections,
        sectionCardStyles: cleanedStyles,
        sectionContentFormats: cleanedContentFormats,
        sectionA4Sizes: cleanedA4Sizes,
        subjectDetail: nextOverrides.subjectDetail?.trim() || undefined,
      },
    });
    if (successMessage) Message.success(successMessage);
  };

  const switchNode = (nextNode: SelectedTemplateNode) => {
    setIsEditingNode(false);
    setSelected(nextNode);
  };

  const handleRequestClose = () => {
    setIsEditingNode(false);
    setEditingMeta(false);
    onClose();
  };

  const handleSaveMeta = () => {
    const cleanName = metaName.trim();
    if (!cleanName) {
      Message.warning('请填写模版名称');
      return;
    }
    onUpdateProfile({
      ...profile,
      name: cleanName,
      description: metaDesc.trim(),
      updatedAt: formatNow(),
    });
    setEditingMeta(false);
    Message.success('已保存模版信息');
  };

  const enterNodeEdit = () => {
    if (selected.kind === 'overallStyle') {
      setEditBackgroundStyle(profile.overrides.backgroundStyle ?? template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE);
    } else if (selected.kind === 'cover') {
      setEditCoverStyle(profile.overrides.coverStyle ?? template.coverStyle);
    } else if (selected.kind === 'section' && selectedSection) {
      const sectionKey = selectedSection.sectionKey || selectedSection.sectionId;
      setEditCardStyle(normalizeCardAppearance(profile.overrides.sectionCardStyles?.[sectionKey] ?? selectedSection.cardStyle));
      setEditContentFormat(resolveSectionContentFormat(selectedSection, profile.overrides.sectionContentFormats?.[sectionKey]));
      setEditFiveEduStyle(profile.overrides.fiveEducationChartStyle ?? template.fiveEducationChartStyle);
      setEditSchoolDefaultEnabled(isSectionDefaultEnabledForSchool(selectedSection, profile.overrides));
      setEditA4SlotSize(resolveSectionA4SlotSize(
        sectionKey,
        profile.overrides.sectionA4Sizes?.[sectionKey] ?? selectedSection.a4SlotSize,
        selectedSection.contentMode,
      ));
      setEditPromptText(profile.overrides.sections?.[sectionKey] ?? selectedSection.content);
    } else if (selected.kind === 'subjectDetail') {
      setEditSubjectDetailStyle(profile.overrides.subjectDetailStyle ?? template.subjectDetailModule.detailStyle);
      setEditSubjectPhysicalFitness(
        typeof profile.overrides.subjectDetailPhysicalFitness === 'boolean'
          ? profile.overrides.subjectDetailPhysicalFitness
          : template.subjectDetailModule.includePhysicalFitness,
      );
      setEditPromptText(profile.overrides.subjectDetail ?? template.subjectDetailModule.content);
    }
    setIsEditingNode(true);
  };

  const handleSaveNode = () => {
    if (selected.kind === 'overallStyle') {
      const baseBg = template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE;
      commitOverrides(
        prev => ({
          ...prev,
          backgroundStyle: editBackgroundStyle === baseBg ? undefined : editBackgroundStyle,
        }),
        '已保存整体风格',
      );
      setIsEditingNode(false);
      return;
    }

    if (selected.kind === 'cover') {
      commitOverrides(
        prev => ({
          ...prev,
          coverStyle: editCoverStyle === template.coverStyle ? undefined : editCoverStyle,
        }),
        '已保存封面样式',
      );
      setIsEditingNode(false);
      return;
    }

    if (selected.kind === 'section' && selectedSection) {
      const sectionKey = selectedSection.sectionKey || selectedSection.sectionId;
      const contentMode = selectedSection.contentMode ?? 'ai';
      const trimmedPrompt = editPromptText.trim();
      if (contentMode === 'ai' && !trimmedPrompt) {
        Message.warning('板块提示词不能为空');
        return;
      }
      if (contentMode === 'fixedText' && !trimmedPrompt) {
        Message.warning('固定文案不能为空');
        return;
      }
      commitOverrides(
        prev => {
          const nextStyles = { ...(prev.sectionCardStyles ?? {}) };
          if (areCardAppearancesEqual(editCardStyle, selectedSection.cardStyle)) delete nextStyles[sectionKey];
          else nextStyles[sectionKey] = normalizeCardAppearance(editCardStyle);

          const nextContentFormats = { ...(prev.sectionContentFormats ?? {}) };
          const baseContentFormat = resolveSectionContentFormat(selectedSection);
          if (contentMode !== 'ai' || editContentFormat === baseContentFormat) {
            delete nextContentFormats[sectionKey];
          } else {
            nextContentFormats[sectionKey] = editContentFormat;
          }

          const nextSections = { ...(prev.sections ?? {}) };
          if (contentMode === 'userInput' || contentMode === 'systemData' || trimmedPrompt === selectedSection.content.trim()) {
            delete nextSections[sectionKey];
          } else {
            nextSections[sectionKey] = trimmedPrompt;
          }

          const nextDefaultEnabled = { ...(prev.sectionDefaultEnabled ?? {}) };
          const baseSchoolDefault = selectedSection.defaultSchoolEnabled !== false;
          if (editSchoolDefaultEnabled === baseSchoolDefault) {
            delete nextDefaultEnabled[sectionKey];
          } else {
            nextDefaultEnabled[sectionKey] = editSchoolDefaultEnabled;
          }

          const nextA4Sizes = { ...(prev.sectionA4Sizes ?? {}) };
          const baseA4Slot = resolveSectionA4SlotSize(sectionKey, selectedSection.a4SlotSize, contentMode);
          const sanitizedA4Slot = resolveSectionA4SlotSize(sectionKey, editA4SlotSize, contentMode);
          if (sanitizedA4Slot === baseA4Slot) {
            delete nextA4Sizes[sectionKey];
          } else {
            nextA4Sizes[sectionKey] = sanitizedA4Slot;
          }

          return {
            ...prev,
            fiveEducationChartStyle: sectionKey === NON_AI_RADAR_SECTION_KEY
              ? (editFiveEduStyle === template.fiveEducationChartStyle ? undefined : editFiveEduStyle)
              : prev.fiveEducationChartStyle,
            sectionCardStyles: nextStyles,
            sectionContentFormats: nextContentFormats,
            sectionDefaultEnabled: nextDefaultEnabled,
            sectionA4Sizes: nextA4Sizes,
            sections: nextSections,
          };
        },
        `已保存「${selectedSection.name}」配置`,
      );
      setIsEditingNode(false);
      return;
    }

    if (selected.kind === 'subjectDetail') {
      const isNoAiStarStyle = editSubjectDetailStyle === 'caotang_stars';
      const trimmedPrompt = editPromptText.trim();
      if (!isNoAiStarStyle && !trimmedPrompt) {
        Message.warning('提示词不能为空');
        return;
      }
      commitOverrides(
        prev => ({
          ...prev,
          subjectDetailStyle: editSubjectDetailStyle === template.subjectDetailModule.detailStyle
            ? undefined
            : editSubjectDetailStyle,
          subjectDetailPhysicalFitness: editSubjectPhysicalFitness === template.subjectDetailModule.includePhysicalFitness
            ? undefined
            : editSubjectPhysicalFitness,
          subjectDetail: isNoAiStarStyle || trimmedPrompt === template.subjectDetailModule.content.trim()
            ? undefined
            : trimmedPrompt,
        }),
        `已保存「${template.subjectDetailModule.name}」配置`,
      );
      setIsEditingNode(false);
    }
  };

  const handleRestoreNodeDefault = () => {
    if (selected.kind === 'overallStyle') {
      commitOverrides(
        prev => ({ ...prev, backgroundStyle: undefined }),
        '整体风格已恢复默认',
      );
      setIsEditingNode(false);
      return;
    }
    if (selected.kind === 'cover') {
      commitOverrides(
        prev => ({ ...prev, coverStyle: undefined }),
        '封面样式已恢复默认',
      );
      setIsEditingNode(false);
      return;
    }
    if (selected.kind === 'section' && selectedSection) {
      const sectionKey = selectedSection.sectionKey || selectedSection.sectionId;
      commitOverrides(prev => {
        const nextSections = { ...(prev.sections ?? {}) };
        const nextStyles = { ...(prev.sectionCardStyles ?? {}) };
        const nextContentFormats = { ...(prev.sectionContentFormats ?? {}) };
        const nextDefaultEnabled = { ...(prev.sectionDefaultEnabled ?? {}) };
        const nextA4Sizes = { ...(prev.sectionA4Sizes ?? {}) };
        delete nextSections[sectionKey];
        delete nextStyles[sectionKey];
        delete nextContentFormats[sectionKey];
        delete nextDefaultEnabled[sectionKey];
        delete nextA4Sizes[sectionKey];
        return {
          ...prev,
          fiveEducationChartStyle: sectionKey === NON_AI_RADAR_SECTION_KEY ? undefined : prev.fiveEducationChartStyle,
          sections: nextSections,
          sectionCardStyles: nextStyles,
          sectionContentFormats: nextContentFormats,
          sectionDefaultEnabled: nextDefaultEnabled,
          sectionA4Sizes: nextA4Sizes,
        };
      }, `「${selectedSection.name}」已恢复默认配置`);
      setIsEditingNode(false);
      return;
    }
    if (selected.kind === 'subjectDetail') {
      commitOverrides(
        prev => ({
          ...prev,
          subjectDetail: undefined,
          subjectDetailStyle: undefined,
          subjectDetailPhysicalFitness: undefined,
        }),
        '已恢复默认配置',
      );
      setIsEditingNode(false);
    }
  };

  const handleToggleSectionEnabled = (sectionKey: string, checked: boolean) => {
    commitOverrides(prev => ({
      ...prev,
      sectionEnabled: {
        ...(prev.sectionEnabled ?? {}),
        [sectionKey]: checked,
      },
    }));
    if (!checked && selected.kind === 'section' && selected.id === sectionKey) {
      setIsEditingNode(false);
    }
  };

  const effectiveCoverStyle = profile.overrides.coverStyle ?? template.coverStyle;
  const effectiveBackgroundStyle = profile.overrides.backgroundStyle ?? template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE;
  const isOverallStyleCustomized = Boolean(
    profile.overrides.backgroundStyle
    && profile.overrides.backgroundStyle !== (template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE),
  );
  const isCoverCustomized = Boolean(
    profile.overrides.coverStyle && profile.overrides.coverStyle !== template.coverStyle,
  );

  const includedPreviewSections = previewCompiledPlan.sectionStatuses.filter(item => item.included);
  const resolvedFiveEduStyle = profile.overrides.fiveEducationChartStyle ?? template.fiveEducationChartStyle ?? 'radar';
  const resolvedSubjectDetailStyle = profile.overrides.subjectDetailStyle ?? template.subjectDetailModule.detailStyle ?? 'default_score';
  const resolvedSubjectPhysicalFitness = typeof profile.overrides.subjectDetailPhysicalFitness === 'boolean'
    ? profile.overrides.subjectDetailPhysicalFitness
    : Boolean(template.subjectDetailModule.includePhysicalFitness);

  const liveFiveEduStyle = livePreviewProfile.overrides.fiveEducationChartStyle ?? template.fiveEducationChartStyle ?? 'radar';
  const liveSubjectDetailStyle = livePreviewProfile.overrides.subjectDetailStyle ?? template.subjectDetailModule.detailStyle ?? 'default_score';
  const liveSubjectPhysicalFitness = typeof livePreviewProfile.overrides.subjectDetailPhysicalFitness === 'boolean'
    ? livePreviewProfile.overrides.subjectDetailPhysicalFitness
    : Boolean(template.subjectDetailModule.includePhysicalFitness);
  const liveBgAssets = getReportBackgroundStyleAssets(previewCompiledPlan.resolvedBackgroundStyle);
  const livePreviewScrollRef = useRef<HTMLDivElement | null>(null);

  // 左侧切换节点时，右侧唯一实时预览自动平滑定位到对应板块
  useEffect(() => {
    if (livePreviewChannel !== 'mobile') return;
    const container = livePreviewScrollRef.current;
    if (!container) return;
    const targetKey = selected.kind === 'overallStyle'
      ? 'cover'
      : selected.kind === 'cover'
        ? 'cover'
        : selected.kind === 'subjectDetail'
          ? 'subjectDetail'
          : selected.id;
    const el = container.querySelector<HTMLElement>(`[data-live-preview-key="${targetKey}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selected, livePreviewChannel]);

  return (
    <>
      <Drawer
        visible
        width="min(1440px, 96vw)"
        className="operations-pc-overlay"
        title={(
          <div className="ops-tpl-drawer-title">
            <span>{profile.name}</span>
          </div>
        )}
        footer={null}
        onCancel={handleRequestClose}
      >
        <div className="ops-tpl-shell">
          {/* 顶部模版信息条 + 模版内嵌「预览完整效果」闭环入口 */}
          <div className="ops-tpl-meta-bar">
            {editingMeta ? (
              <div className="ops-tpl-meta-form ops-editable-form">
                <Input
                  size="small"
                  style={{ width: 240 }}
                  placeholder="模版名称"
                  value={metaName}
                  onChange={setMetaName}
                />
                <Input
                  size="small"
                  style={{ flex: 1, minWidth: 200 }}
                  placeholder="备注（选填）"
                  value={metaDesc}
                  onChange={setMetaDesc}
                />
                <div className="ops-actions">
                  <Button
                    size="small"
                    onClick={() => {
                      setMetaName(profile.name);
                      setMetaDesc(profile.description);
                      setEditingMeta(false);
                    }}
                  >
                    取消
                  </Button>
                  <Button size="small" type="primary" onClick={handleSaveMeta}>
                    保存
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="ops-tpl-meta-info">
                  <span className="ops-tpl-meta-desc">
                    {profile.description || '暂无备注'}
                  </span>
                  <Button
                    type="text"
                    size="mini"
                    icon={<PencilLine size={12} />}
                    onClick={() => {
                      setMetaName(profile.name);
                      setMetaDesc(profile.description);
                      setEditingMeta(true);
                    }}
                  >
                    编辑信息
                  </Button>
                </div>
                <Button
                  size="small"
                  icon={<FileCode2 size={14} />}
                  onClick={() => setPromptModalOpen(true)}
                >
                  查看拼接提示词
                </Button>
              </>
            )}
          </div>

          {/* 明确说明模版配置为学校可用上限，避免运营误解 */}
          <Alert
            type="info"
            content="此处配置的启用板块为学校的可用上限：仅开启的板块会对使用该模版的学校可见；学校端可在已开放范围内自行开关、排序及修改校本名称。"
          />

          {/* 三栏实时工作台：左选板块（带启用开关）→ 中紧邻实时预览（支持直接点选卡片）→ 右配参数与提示词 */}
          <div className="ops-tpl-workbench ops-tpl-workbench-3col">
            <aside className="ops-prompt-sidebar" aria-label="模版板块导航">
              <div className="ops-prompt-nav-card">
                <div className="ops-prompt-nav-card-head">
                  <span className="ops-prompt-nav-card-title">整体风格</span>
                </div>
                <div className="ops-prompt-nav-card-body">
                  <div className={`ops-tpl-nav-row${selected.kind === 'overallStyle' ? ' is-active' : ''}`}>
                    <button
                      type="button"
                      className="ops-tpl-nav-btn"
                      onClick={() => switchNode({ kind: 'overallStyle', id: OVERALL_STYLE_SECTION_KEY })}
                    >
                      <span className="ops-tpl-nav-label">{getReportBackgroundStyleLabel(effectiveBackgroundStyle)}</span>
                      {isOverallStyleCustomized && <span className="ops-tpl-custom-dot" title="本模版已定制整体风格" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="ops-prompt-nav-card">
                <div className="ops-prompt-nav-card-head">
                  <span className="ops-prompt-nav-card-title">模版板块</span>
                </div>
                <div className="ops-prompt-nav-card-body">
                  {/* 00 封面 / 01 成长概览 / 02 成长印记 / 03 成长寄语 统一分类树 */}
                  {groupedSections.map(group => {
                    const orderNum = group.label.slice(0, 2);
                    const catName = group.label.slice(2).trim();
                    const extraCount = group.categoryId === 'cover' || group.categoryId === 'overview' ? 1 : 0;
                    const enabledCount = group.sections.filter(sec => isSectionEnabledInProfile(sec, profile.overrides)).length + extraCount;
                    return (
                      <div key={group.categoryId} className="ops-prompt-cat-group">
                        <div className="ops-prompt-cat-head">
                          <span className="ops-prompt-cat-num">{orderNum}</span>
                          <span className="ops-prompt-cat-name">{catName}</span>
                          <span className="ops-prompt-cat-count">{enabledCount}</span>
                        </div>
                        <div className="ops-prompt-cat-children">
                          {group.categoryId === 'cover' && (
                            <div className={`ops-tpl-nav-row${selected.kind === 'cover' ? ' is-active' : ''}`}>
                              <button
                                type="button"
                                className="ops-tpl-nav-btn"
                                onClick={() => switchNode({ kind: 'cover', id: COVER_SECTION_KEY })}
                              >
                                <span className="ops-tpl-nav-label">{REPORT_COVER_MODULE.name}</span>
                                {isCoverCustomized && <span className="ops-tpl-custom-dot" title="已定制封面样式" />}
                              </button>
                            </div>
                          )}

                          {group.sections.map(sec => {
                            const sectionKey = sec.sectionKey || sec.sectionId;
                            const enabled = isSectionEnabledInProfile(sec, profile.overrides);
                            const customized = Boolean(
                              profile.overrides.sections?.[sectionKey]?.trim()
                              || profile.overrides.sectionCardStyles?.[sectionKey]
                              || profile.overrides.sectionContentFormats?.[sectionKey]
                              || profile.overrides.sectionA4Sizes?.[sectionKey]
                              || typeof profile.overrides.sectionDefaultEnabled?.[sectionKey] === 'boolean'
                              || (sectionKey === NON_AI_RADAR_SECTION_KEY && profile.overrides.fiveEducationChartStyle),
                            );
                            const isActive = selected.kind === 'section' && selected.id === sec.sectionId;
                            return (
                              <div
                                key={sectionKey}
                                className={`ops-tpl-nav-row${isActive ? ' is-active' : ''}${!enabled ? ' is-disabled' : ''}`}
                              >
                                <button
                                  type="button"
                                  className="ops-tpl-nav-btn"
                                  onClick={() => switchNode({ kind: 'section', id: sec.sectionId })}
                                >
                                  <span className="ops-tpl-nav-label">{sec.name}</span>
                                  {enabled && customized && <span className="ops-tpl-custom-dot" title="本模版已定制" />}
                                </button>
                                <Switch
                                  size="small"
                                  checked={enabled}
                                  onChange={checked => handleToggleSectionEnabled(sectionKey, checked)}
                                  aria-label={`在本模版启用${sec.name}`}
                                />
                              </div>
                            );
                          })}

                          {group.categoryId === 'overview' && (() => {
                            const customized = Boolean(
                              profile.overrides.subjectDetail?.trim()
                              || profile.overrides.subjectDetailStyle
                              || typeof profile.overrides.subjectDetailPhysicalFitness === 'boolean',
                            );
                            const isActive = selected.kind === 'subjectDetail';
                            return (
                              <div className={`ops-tpl-nav-row${isActive ? ' is-active' : ''}`}>
                                <button
                                  type="button"
                                  className="ops-tpl-nav-btn"
                                  onClick={() => switchNode({ kind: 'subjectDetail', id: SUBJECT_DETAIL_SECTION_KEY })}
                                >
                                  <span className="ops-tpl-nav-label">{template.subjectDetailModule.name}</span>
                                  {customized && <span className="ops-tpl-custom-dot" title="本模版已定制" />}
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* 第二栏：紧邻左侧导航的常驻实时预览（手机端 / A4 切换，点选任意板块直接联动右侧配置） */}
            <aside className="ops-tpl-live-preview-pane" aria-label="模版实时预览">
              <div className="ops-tpl-live-preview-head">
                <span className="ops-tpl-live-preview-title">
                  <Eye size={14} />
                  <span>实时预览</span>
                </span>
                <Radio.Group
                  type="button"
                  size="mini"
                  value={livePreviewChannel}
                  onChange={val => setLivePreviewChannel(val as 'mobile' | 'a4')}
                >
                  <Radio value="mobile">手机端</Radio>
                  <Radio value="a4">A4 打印</Radio>
                </Radio.Group>
              </div>

              <div ref={livePreviewScrollRef} className="ops-tpl-live-preview-scroll">
                {livePreviewChannel === 'mobile' ? (
                  <div className="ops-tpl-live-mobile-canvas">
                    <div
                      data-live-preview-key="cover"
                      role="button"
                      tabIndex={0}
                      aria-label="选中封面配置"
                      className="ops-tpl-live-cover-slot"
                      onClick={() => switchNode({ kind: 'cover', id: COVER_SECTION_KEY })}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          switchNode({ kind: 'cover', id: COVER_SECTION_KEY });
                        }
                      }}
                    >
                      <TermReportThemePhonePreview
                        coverStyleId={previewCompiledPlan.resolvedCoverStyle}
                        widthOverride={354}
                        hideControls
                        embedded
                      />
                    </div>

                    <div
                      className={`ops-tpl-live-mobile-body${liveBgAssets.pageBgSrc ? ' has-bg' : ''}`}
                      style={liveBgAssets.pageBgSrc ? { backgroundImage: `url(${liveBgAssets.pageBgSrc})` } : undefined}
                    >
                      {includedPreviewSections.map(status => {
                        const sectionDef = template.sectionModules.find(item => item.sectionId === status.id);
                        const mobilePreviewLayout = status.contentMode === 'ai'
                          ? (status.resolvedContentFormat === 'text'
                            ? 'prose'
                            : status.id === 'highlightMoments'
                              ? 'highlightMedia'
                              : 'numberedList')
                          : (sectionDef?.previewLayout ?? 'numberedList');
                        return (
                          <div
                            key={status.id}
                            data-live-preview-key={status.id}
                            role="button"
                            tabIndex={0}
                            aria-label={`选中「${status.name}」配置`}
                            className="ops-tpl-live-block"
                            onClick={() => switchNode({ kind: 'section', id: status.id })}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                switchNode({ kind: 'section', id: status.id });
                              }
                            }}
                          >
                            <ReportCardMiniPreview
                              sectionId={status.id}
                              title={status.name}
                              category={status.category ?? 'guidance'}
                              cardStyle={status.resolvedCardStyle ?? DEFAULT_CARD_APPEARANCE}
                              contentMode={status.contentMode ?? 'ai'}
                              fixedText={status.resolvedContent}
                              fiveEducationStyle={liveFiveEduStyle}
                              systemPreviewKind={status.id === SUBJECT_SCORES_SECTION_ID ? 'subjectScores' : 'fiveEducation'}
                              previewLayout={mobilePreviewLayout}
                              hideCategoryHead
                              bare
                            />
                          </div>
                        );
                      })}

                      {includedPreviewSections.some(item => item.id === SUBJECT_SCORES_SECTION_ID) && (
                        <div data-live-preview-key="subjectDetail">
                          <div className="ops-rcp-state-label" style={{ paddingLeft: 2, marginBottom: 6 }}>
                            学科明细报告（点选单科进入）
                          </div>
                          <div
                            role="button"
                            tabIndex={0}
                            aria-label="选中学科明细报告配置"
                            className="ops-tpl-live-block"
                            onClick={() => switchNode({ kind: 'subjectDetail', id: SUBJECT_DETAIL_SECTION_KEY })}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                switchNode({ kind: 'subjectDetail', id: SUBJECT_DETAIL_SECTION_KEY });
                              }
                            }}
                          >
                            <SubjectDetailMiniPreview
                              detailStyle={liveSubjectDetailStyle}
                              includePhysicalFitness={liveSubjectPhysicalFitness}
                              bare
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <TermReportA4Preview
                    sections={includedPreviewSections.map(status => ({
                      id: status.id,
                      name: status.name,
                      category: status.category ?? 'guidance',
                      enabled: true,
                      a4SlotSize: status.resolvedA4SlotSize,
                      contentMode: status.contentMode,
                      cardStyle: status.resolvedCardStyle,
                      fixedText: status.resolvedContent,
                      previewLayout: status.contentMode === 'ai'
                        ? (status.resolvedContentFormat === 'text' ? 'prose' : 'list')
                        : undefined,
                    }))}
                    schoolName={profile.id === 'tpl-caotang' ? '草堂小学' : `${profile.name}示例学校`}
                    coverStyleId={previewCompiledPlan.resolvedCoverStyle}
                    backgroundStyleId={previewCompiledPlan.resolvedBackgroundStyle}
                    fiveEducationChartStyle={liveFiveEduStyle}
                    supportsSubjectDetail={includedPreviewSections.some(item => item.id === SUBJECT_SCORES_SECTION_ID)}
                    subjectDetailStyle={liveSubjectDetailStyle}
                    includePhysicalFitness={liveSubjectPhysicalFitness}
                    displayWidthOverride={350}
                    compact
                  />
                )}
              </div>
            </aside>

            {/* 第三栏：当前选中板块的规则配置与提示词编辑 */}
            <section className="ops-prompt-editor" aria-label="模版板块配置与编辑">
              {selected.kind === 'overallStyle' && (
                <>
                  <div className="ops-prompt-editor-head">
                    <div className="ops-prompt-editor-title">
                      <h2>整体风格</h2>
                      <Tag size="small" color={isOverallStyleCustomized ? 'arcoblue' : 'gray'}>
                        {getReportBackgroundStyleLabel(isEditingNode ? editBackgroundStyle : effectiveBackgroundStyle)}
                      </Tag>
                    </div>
                    <div className="ops-actions">
                      {isEditingNode ? (
                        <>
                          <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                          <Button size="small" type="primary" onClick={handleSaveNode}>保存</Button>
                        </>
                      ) : (
                        <>
                          {isOverallStyleCustomized && (
                            <Button type="text" size="small" icon={<RotateCcw size={13} />} onClick={handleRestoreNodeDefault}>
                              恢复默认
                            </Button>
                          )}
                          <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterNodeEdit}>
                            编辑
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {isEditingNode ? (
                    <div className="ops-editable-form" style={{ maxWidth: 360 }}>
                      <div className="ops-field-item">
                        <span className="ops-field-label">报告整体风格</span>
                        <Select
                          value={editBackgroundStyle}
                          onChange={val => setEditBackgroundStyle(val as ReportBackgroundStyleId)}
                          options={REPORT_BACKGROUND_STYLE_OPTIONS.map(item => ({
                            label: item.label,
                            value: item.value,
                          }))}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="ops-preview-meta-row">
                      <span className="ops-preview-meta-chip">
                        <span className="ops-secondary">当前风格：</span>
                        <strong>{getReportBackgroundStyleLabel(effectiveBackgroundStyle)}</strong>
                      </span>
                      <span className="ops-preview-meta-chip">
                        <span className="ops-secondary">生效范围：</span>
                        <strong>手机端报告底色与 A4 打印内页底图同步生效</strong>
                      </span>
                    </div>
                  )}
                </>
              )}

              {selected.kind === 'cover' && (
                <>
                  <div className="ops-prompt-editor-head">
                    <div className="ops-prompt-editor-title">
                      <h2>{REPORT_COVER_MODULE.name}</h2>
                      <Tag size="small" color={isCoverCustomized ? 'arcoblue' : 'gray'}>
                        {getCoverStyleMeta(isEditingNode ? editCoverStyle : effectiveCoverStyle).label}
                      </Tag>
                    </div>
                    <div className="ops-actions">
                      {isEditingNode ? (
                        <>
                          <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                          <Button size="small" type="primary" onClick={handleSaveNode}>保存</Button>
                        </>
                      ) : (
                        <>
                          {isCoverCustomized && (
                            <Button type="text" size="small" icon={<RotateCcw size={13} />} onClick={handleRestoreNodeDefault}>
                              恢复默认
                            </Button>
                          )}
                          <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterNodeEdit}>
                            编辑
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {isEditingNode ? (
                    <div className="ops-editable-form" style={{ maxWidth: 360 }}>
                      <div className="ops-field-item">
                        <span className="ops-field-label">封面样式</span>
                        <Select
                          value={editCoverStyle}
                          onChange={val => setEditCoverStyle(val as ReportCoverStyleId)}
                          options={REPORT_COVER_STYLE_OPTIONS.map(item => ({
                            label: item.label,
                            value: item.value,
                          }))}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="ops-preview-meta-row">
                      <span className="ops-preview-meta-chip">
                        <span className="ops-secondary">封面样式：</span>
                        <strong>{getCoverStyleMeta(effectiveCoverStyle).label}</strong>
                      </span>
                      <span className="ops-preview-meta-chip">
                        <span className="ops-secondary">配置方式：</span>
                        <strong>{isCoverCustomized ? '本模版已定制' : '跟随基础元件库默认'}</strong>
                      </span>
                    </div>
                  )}
                </>
              )}

              {selected.kind === 'section' && selectedSection && (() => {
                const sectionKey = selectedSection.sectionKey || selectedSection.sectionId;
                const contentMode = selectedSection.contentMode ?? 'ai';
                const enabled = isSectionEnabledInProfile(selectedSection, profile.overrides);
                const schoolDefaultEnabled = isSectionDefaultEnabledForSchool(selectedSection, profile.overrides);
                const isFiveEducation = sectionKey === NON_AI_RADAR_SECTION_KEY;
                const isSubjectScores = sectionKey === SUBJECT_SCORES_SECTION_ID;
                const customStyle = profile.overrides.sectionCardStyles?.[sectionKey];
                const customContentFormat = profile.overrides.sectionContentFormats?.[sectionKey];
                const customPrompt = profile.overrides.sections?.[sectionKey];
                const customA4Size = profile.overrides.sectionA4Sizes?.[sectionKey];
                const effectiveCardStyle = customStyle ?? selectedSection.cardStyle;
                const effectiveContentFormat = resolveSectionContentFormat(selectedSection, customContentFormat);
                const effectivePrompt = customPrompt ?? selectedSection.content;
                const effectiveA4Slot = resolveSectionA4SlotSize(
                  sectionKey,
                  customA4Size ?? selectedSection.a4SlotSize,
                  contentMode,
                );
                const a4Spec = getTermReportSectionA4Spec(sectionKey, contentMode);
                const isCustomized = Boolean(
                  customStyle
                  || customContentFormat
                  || customA4Size
                  || (contentMode !== 'userInput' && contentMode !== 'systemData' && customPrompt?.trim())
                  || typeof profile.overrides.sectionDefaultEnabled?.[sectionKey] === 'boolean'
                  || (isFiveEducation && profile.overrides.fiveEducationChartStyle),
                );

                return (
                  <>
                    <div className="ops-prompt-editor-head">
                      <div className="ops-prompt-editor-title">
                        <h2>{selectedSection.name}</h2>
                        {enabled && (
                          <Tag size="small" color={isCustomized ? 'arcoblue' : 'gray'}>
                            {isCustomized ? '本模版已定制' : '跟随默认'}
                          </Tag>
                        )}
                      </div>
                      {enabled && (
                        <div className="ops-actions">
                          {isEditingNode ? (
                            <>
                              <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                              <Button size="small" type="primary" onClick={handleSaveNode}>保存</Button>
                            </>
                          ) : (
                            <>
                              {isCustomized && (
                                <Button type="text" size="small" icon={<RotateCcw size={13} />} onClick={handleRestoreNodeDefault}>
                                  恢复默认
                                </Button>
                              )}
                              <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterNodeEdit}>
                                编辑
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {!enabled ? (
                      <div className="ops-tpl-disabled-empty">
                        <p className="ops-secondary" style={{ margin: 0 }}>
                          当前模版未向学校开放「{selectedSection.name}」板块。
                        </p>
                        <Button
                          size="small"
                          type="primary"
                          onClick={() => handleToggleSectionEnabled(sectionKey, true)}
                        >
                          向学校开放此板块
                        </Button>
                      </div>
                    ) : isEditingNode ? (
                      <div className="ops-editable-form" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div className="ops-field-item">
                          <span className="ops-field-label">学校初始状态（学校端仍可自行开关）</span>
                          <Radio.Group
                            type="button"
                            size="small"
                            value={editSchoolDefaultEnabled ? 'on' : 'off'}
                            onChange={val => setEditSchoolDefaultEnabled(val === 'on')}
                          >
                            <Radio value="on">默认开启</Radio>
                            <Radio value="off">默认关闭</Radio>
                          </Radio.Group>
                        </div>

                        <div className="ops-field-item" style={{ maxWidth: 420 }}>
                          <span className="ops-field-label">A4尺寸</span>
                          {a4Spec.allowedSlotSizes.length > 1 ? (
                            <Select
                              value={editA4SlotSize}
                              onChange={val => setEditA4SlotSize(val as TermReportA4SlotSize)}
                              options={TERM_REPORT_A4_SLOT_OPTIONS
                                .filter(opt => a4Spec.allowedSlotSizes.includes(opt.value))
                                .map(opt => ({
                                  label: opt.label,
                                  value: opt.value,
                                }))}
                            />
                          ) : (
                            <div className="ops-readonly-inline-value">
                              固定占{getA4SlotMeta(effectiveA4Slot).shortLabel.replace(/\s+/g, '')}
                            </div>
                          )}
                        </div>

                        {isFiveEducation && (
                          <div className="ops-field-item" style={{ maxWidth: 320 }}>
                            <span className="ops-field-label">图表样式</span>
                            <Select
                              value={editFiveEduStyle}
                              onChange={val => setEditFiveEduStyle(val as FiveEducationChartStyle)}
                              options={FIVE_EDUCATION_STYLE_OPTIONS.map(item => ({
                                label: item.label,
                                value: item.value,
                              }))}
                            />
                          </div>
                        )}
                        <SectionVisualStyleFields
                          cardStyle={editCardStyle}
                          contentMode={contentMode}
                          contentFormat={editContentFormat}
                          onChangeContentFormat={setEditContentFormat}
                          onChangeCardStyle={setEditCardStyle}
                        />

                        {contentMode === 'ai' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">本模版板块提示词</span>
                            <Input.TextArea
                              value={editPromptText}
                              onChange={setEditPromptText}
                              autoSize={{ minRows: 8, maxRows: 18 }}
                              className="ops-prompt-textarea"
                            />
                          </div>
                        )}

                        {contentMode === 'fixedText' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">本模版固定文案（支持空行分段，不调用 AI）</span>
                            <Input.TextArea
                              placeholder="请输入直接展示在报告中的固定文案，空行可分段"
                              value={editPromptText}
                              onChange={setEditPromptText}
                              autoSize={{ minRows: 6, maxRows: 16 }}
                            />
                          </div>
                        )}

                        {contentMode === 'userInput' && (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            该板块由用户自行填写或上传内容，无需配置提示词。
                          </div>
                        )}

                        {contentMode === 'systemData' && (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            该板块由系统统计数据直接渲染，无需配置提示词。
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="ops-preview-meta-row">
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">学校初始状态：</span>
                            <strong>{schoolDefaultEnabled ? '默认开启' : '默认关闭'}</strong>
                          </span>
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">内容方式：</span>
                            <strong>{getContentModeLabel(contentMode)}</strong>
                          </span>
                          {contentMode === 'ai' && (
                            <span className="ops-preview-meta-chip">
                              <span className="ops-secondary">内容结构：</span>
                              <strong>{getContentFormatLabel(effectiveContentFormat)}</strong>
                            </span>
                          )}
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">A4尺寸：</span>
                            <strong>{getA4SlotMeta(effectiveA4Slot).shortLabel}</strong>
                          </span>
                          {isFiveEducation && (
                            <span className="ops-preview-meta-chip">
                              <span className="ops-secondary">图表样式：</span>
                              <strong>{getFiveEducationStyleLabel(resolvedFiveEduStyle)}</strong>
                            </span>
                          )}
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">
                              {contentMode === 'systemData' ? '板块底纹：' : '卡片样式：'}
                            </span>
                            <strong>{formatCardAppearanceSummary(effectiveCardStyle, contentMode, effectiveContentFormat)}</strong>
                          </span>
                        </div>

                        {contentMode === 'ai' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">当前生效提示词</span>
                            <pre className="ops-prompt-readonly-box">{effectivePrompt}</pre>
                          </div>
                        )}

                        {contentMode === 'fixedText' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">当前生效固定文案（不调用 AI）</span>
                            <pre className="ops-prompt-readonly-box">{effectivePrompt}</pre>
                          </div>
                        )}

                        {contentMode === 'userInput' && (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            由用户自行填写或上传内容，无需配置提示词。
                          </div>
                        )}

                        {contentMode === 'systemData' && (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            由系统统计数据直接渲染，无需配置提示词。
                          </div>
                        )}
                      </>
                    )}
                  </>
                );
              })()}

              {selected.kind === 'subjectDetail' && (() => {
                const customPrompt = profile.overrides.subjectDetail;
                const effectivePrompt = customPrompt ?? template.subjectDetailModule.content;
                const isCustomized = Boolean(
                  customPrompt?.trim()
                  || profile.overrides.subjectDetailStyle
                  || typeof profile.overrides.subjectDetailPhysicalFitness === 'boolean',
                );
                return (
                  <>
                    <div className="ops-prompt-editor-head">
                      <div className="ops-prompt-editor-title">
                        <h2>{template.subjectDetailModule.name}</h2>
                        <Tag size="small" color={isCustomized ? 'arcoblue' : 'gray'}>
                          {isCustomized ? '本模版已定制' : '跟随默认'}
                        </Tag>
                      </div>
                      <div className="ops-actions">
                        {isEditingNode ? (
                          <>
                            <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                            <Button size="small" type="primary" onClick={handleSaveNode}>保存</Button>
                          </>
                        ) : (
                          <>
                            {isCustomized && (
                              <Button type="text" size="small" icon={<RotateCcw size={13} />} onClick={handleRestoreNodeDefault}>
                                恢复默认
                              </Button>
                            )}
                            <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterNodeEdit}>
                              编辑
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditingNode ? (
                      <div className="ops-editable-form" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div className="ops-field-item" style={{ maxWidth: 320 }}>
                          <span className="ops-field-label">详情样式</span>
                          <Select
                            value={editSubjectDetailStyle}
                            onChange={val => setEditSubjectDetailStyle(val as SubjectDetailStyleId)}
                            options={SUBJECT_DETAIL_STYLE_OPTIONS.map(item => ({
                              label: item.label,
                              value: item.value,
                            }))}
                          />
                        </div>

                        <div className="ops-field-item">
                          <span className="ops-field-label">体育学科附带体质健康体测</span>
                          <div className="ops-switch-inline-row">
                            <Switch
                              size="small"
                              checked={editSubjectPhysicalFitness}
                              onChange={setEditSubjectPhysicalFitness}
                            />
                            <span className="ops-secondary">
                              开启后，体育学科导入体测数据时自动展示 BMI 与 4 项国标体测及国家标准区间（系统规则直出，不调用 AI）
                            </span>
                          </div>
                        </div>

                        {editSubjectDetailStyle === 'caotang_stars' ? (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            该样式仅展示学科等级、分项五星榜及体质健康记录，不展示学科评语，无需调用 AI 生成。
                          </div>
                        ) : (
                          <div className="ops-field-item">
                            <span className="ops-field-label">本模版学科评价提示词</span>
                            <Input.TextArea
                              value={editPromptText}
                              onChange={setEditPromptText}
                              autoSize={{ minRows: 9, maxRows: 20 }}
                              className="ops-prompt-textarea"
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="ops-preview-meta-row">
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">详情样式：</span>
                            <strong>{getSubjectDetailStyleLabel(resolvedSubjectDetailStyle)}</strong>
                          </span>
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">体育附带体测：</span>
                            <strong>{resolvedSubjectPhysicalFitness ? '开启' : '关闭'}</strong>
                          </span>
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">A4 排布规则：</span>
                            <strong>独立起页 · 每页最多 2 科 · 导出自选</strong>
                          </span>
                        </div>

                        {resolvedSubjectDetailStyle === 'caotang_stars' ? (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            草堂星级维度仅展示学科等级、分项五星榜及体质健康记录，不展示下方评语，无需 AI 生成提示词。
                          </div>
                        ) : (
                          <div className="ops-field-item">
                            <span className="ops-field-label">当前生效学科评价提示词</span>
                            <pre className="ops-prompt-readonly-box">{effectivePrompt}</pre>
                          </div>
                        )}
                      </>
                    )}
                  </>
                );
              })()}
            </section>
          </div>
        </div>
      </Drawer>

      {/* 查看完整拼接提示词弹窗 */}
      <Modal
        visible={promptModalOpen}
        title={`拼接提示词 · ${profile.name}`}
        className="operations-pc-overlay"
        style={{ width: 820, maxWidth: '94vw' }}
        footer={null}
        onCancel={() => setPromptModalOpen(false)}
      >
        <div className="ops-prompt-compiled-tabs">
          <div className="ops-tpl-preview-toolbar">
            <Radio.Group
              type="button"
              size="small"
              value={promptModalTab}
              onChange={value => setPromptModalTab(String(value) as 'overall' | 'subjectDetail')}
            >
              <Radio value="overall">完整拼接提示词</Radio>
              <Radio value="subjectDetail">学科明细子提示词</Radio>
            </Radio.Group>

            {promptModalTab === 'subjectDetail' && (
              <Radio.Group
                type="button"
                size="small"
                value={previewSubjectMode}
                onChange={value => setPreviewSubjectMode(String(value) as SubjectGradeDisplayMode)}
              >
                <Radio value="score_only">仅展示分数</Radio>
                <Radio value="detailed_report">含学科明细报告</Radio>
              </Radio.Group>
            )}
          </div>

          {promptModalTab === 'overall' ? (
            previewCompiledPlan.overallPrompt ? (
              <pre className="ops-code-block ops-code-block-tall">{previewCompiledPlan.overallPrompt}</pre>
            ) : (
              <Alert type="info" content="本模版暂未启用任何报告板块。" />
            )
          ) : previewCompiledPlan.subjectDetailExecution.enabled && previewCompiledPlan.subjectDetailExecution.prompt ? (
            <pre className="ops-code-block ops-code-block-tall">{previewCompiledPlan.subjectDetailExecution.prompt}</pre>
          ) : (
            <Alert
              type="info"
              content="当前预览模式为「仅展示分数」，切换至「含学科明细报告」即可查看单学科明细子提示词。"
            />
          )}
        </div>
      </Modal>
    </>
  );
}
