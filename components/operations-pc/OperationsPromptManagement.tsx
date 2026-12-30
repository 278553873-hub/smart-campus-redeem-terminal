import React, { useMemo, useState } from 'react';
import {
  Button, Input, Message, Modal, Radio, Select, Switch, Table, Tabs, Tag,
  type TableColumnProps,
} from '@arco-design/web-react';
import { Copy, PencilLine, Plus, Trash2 } from 'lucide-react';
import { createOperationsCustomers } from './operationsCustomers';
import {
  ReportOverallStylePreview,
  SectionDualChannelPreview,
  SubjectDetailDualChannelPreview,
} from './ReportCardMiniPreview';
import ReportTemplateEditorDrawer from './ReportTemplateEditorDrawer';
import SectionVisualStyleFields from './SectionVisualStyleFields';
import TermReportThemePhonePreview, { PREVIEW_GRADE_OPTIONS } from './TermReportThemePhonePreview';
import TermReportA4Preview from '../term-report/TermReportA4Preview';
import {
  buildAiSectionSchemaFragment,
  countProfileEnabledSections,
  COVER_SECTION_KEY,
  CREATABLE_SECTION_CONTENT_MODE_OPTIONS,
  createCustomSectionModule,
  DEFAULT_CARD_APPEARANCE,
  duplicatePromptProfile,
  FIVE_EDUCATION_STYLE_OPTIONS,
  formatCardAppearanceSummary,
  getContentFormatLabel,
  getContentModeLabel,
  getCoverStyleMeta,
  getDefaultPromptProfileId,
  getFiveEducationStyleLabel,
  getSubjectDetailStyleLabel,
  groupPromptSectionsByCategory,
  isSectionKeyUnique,
  listSchoolsUsingProfile,
  NON_AI_RADAR_SECTION_KEY,
  normalizeCardAppearance,
  OVERALL_STYLE_SECTION_KEY,
  readOperationsPromptProfileStore,
  readOperationsPromptTemplate,
  renameSectionKeyAcrossTemplateAndProfiles,
  REPORT_CATEGORY_OPTIONS,
  REPORT_COVER_MODULE,
  REPORT_COVER_STYLE_OPTIONS,
  resolveSectionContentFormat,
  saveOperationsPromptProfileStore,
  saveOperationsPromptTemplate,
  setDefaultPromptProfile,
  SUBJECT_DETAIL_SECTION_KEY,
  SUBJECT_DETAIL_STYLE_OPTIONS,
  type OperationsPromptProfileStore,
  type PromptBaseModuleId,
  type PromptSectionCategoryId,
  type PromptSectionModule,
  type PromptSectionModuleId,
  type ReportCardAppearance,
  type ReportCoverStyleId,
  type ReportPromptProfile,
  type ReportSectionContentFormat,
  type ReportSectionContentMode,
  type SubjectDetailStyleId,
  type TermReportPromptTemplate,
} from './operationsTermReportPrompts';
import { SUBJECT_SCORES_SECTION_ID, type FiveEducationChartStyle } from '../../shared/termReportConfig';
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

type SelectedLibraryNode =
  | { kind: 'base'; id: PromptBaseModuleId }
  | { kind: 'overallStyle'; id: typeof OVERALL_STYLE_SECTION_KEY }
  | { kind: 'cover'; id: typeof COVER_SECTION_KEY }
  | { kind: 'section'; id: PromptSectionModuleId }
  | { kind: 'subjectDetail'; id: typeof SUBJECT_DETAIL_SECTION_KEY };

interface SectionEditDraft {
  name: string;
  sectionKey: string;
  category: PromptSectionCategoryId;
  contentMode: ReportSectionContentMode;
  contentFormat: ReportSectionContentFormat;
  cardStyle: ReportCardAppearance;
  a4SlotSize: TermReportA4SlotSize;
  defaultSchoolEnabled: boolean;
  fiveEducationChartStyle: FiveEducationChartStyle;
  content: string;
}

const createEmptyNewSectionDraft = (): SectionEditDraft => ({
  name: '',
  sectionKey: '',
  category: 'guidance',
  contentMode: 'ai',
  contentFormat: 'text',
  cardStyle: { ...DEFAULT_CARD_APPEARANCE },
  a4SlotSize: 'half',
  defaultSchoolEnabled: true,
  fiveEducationChartStyle: 'radar',
  content: '',
});

const formatNow = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

export default function OperationsPromptManagement() {
  const allSchools = useMemo(() => createOperationsCustomers().schools, []);

  // 仅保留 2 个一级 Tab：报告模版（首位，运营高频） + 基础元件库（维护公共提示词、整体风格与标准板块）
  const [activeTab, setActiveTab] = useState<'templates' | 'library'>('templates');

  // 核心持久化数据（单块编辑保存即落库）
  const [template, setTemplate] = useState<TermReportPromptTemplate>(readOperationsPromptTemplate);
  const [profileStore, setProfileStore] = useState<OperationsPromptProfileStore>(readOperationsPromptProfileStore);

  // Tab 1：报告模版状态
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [viewingSchoolsProfileId, setViewingSchoolsProfileId] = useState<string | null>(null);
  const [createProfileOpen, setCreateProfileOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileDesc, setNewProfileDesc] = useState('');

  // Tab 2：基础元件库状态（默认预览态，点「编辑」进入编辑态）
  const [selected, setSelected] = useState<SelectedLibraryNode>({ kind: 'section', id: 'fiveAbilitiesAnalysis' });
  const [isEditingNode, setIsEditingNode] = useState(false);
  const [editBaseContent, setEditBaseContent] = useState('');
  const [editCoverStyle, setEditCoverStyle] = useState<ReportCoverStyleId>(template.coverStyle);
  const [coverPreviewGender, setCoverPreviewGender] = useState<'male' | 'female'>('female');
  const [coverPreviewGrade, setCoverPreviewGrade] = useState<string>('一年级');
  const [editBackgroundStyle, setEditBackgroundStyle] = useState<ReportBackgroundStyleId>(
    template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE,
  );
  const [editSectionDraft, setEditSectionDraft] = useState<SectionEditDraft>(createEmptyNewSectionDraft);
  const [editSubjectDetailStyle, setEditSubjectDetailStyle] = useState<SubjectDetailStyleId>('default_score');
  const [editSubjectPhysicalFitness, setEditSubjectPhysicalFitness] = useState<boolean>(false);
  const [editSubjectContent, setEditSubjectContent] = useState('');

  // 新增板块弹窗
  const [newSectionOpen, setNewSectionOpen] = useState(false);
  const [newSectionDraft, setNewSectionDraft] = useState<SectionEditDraft>(createEmptyNewSectionDraft);

  const groupedSections = useMemo(
    () => groupPromptSectionsByCategory(template.sectionModules),
    [template.sectionModules],
  );

  const selectedSectionModule = useMemo(
    () => (selected.kind === 'section' ? template.sectionModules.find(item => item.sectionId === selected.id) : undefined),
    [template.sectionModules, selected],
  );

  const editingProfile = useMemo(
    () => (editingProfileId ? profileStore.profiles.find(item => item.id === editingProfileId) ?? null : null),
    [editingProfileId, profileStore.profiles],
  );

  const commitTemplate = (next: TermReportPromptTemplate) => {
    const stamped: TermReportPromptTemplate = { ...next, updatedAt: formatNow() };
    saveOperationsPromptTemplate(stamped);
    setTemplate(stamped);
  };

  const commitProfileStore = (next: OperationsPromptProfileStore) => {
    saveOperationsPromptProfileStore(next);
    setProfileStore(next);
  };

  // --- Tab 1：报告模版操作 ---
  const handleCreateProfile = () => {
    const name = newProfileName.trim();
    if (!name) {
      Message.warning('请填写模版名称');
      return;
    }
    const created: ReportPromptProfile = {
      id: `tpl-${Date.now()}`,
      name,
      description: newProfileDesc.trim(),
      updatedAt: formatNow(),
      overrides: {},
    };
    commitProfileStore({
      ...profileStore,
      profiles: [...profileStore.profiles, created],
    });
    setCreateProfileOpen(false);
    setNewProfileName('');
    setNewProfileDesc('');
    setEditingProfileId(created.id);
    Message.success(`已新建模版「${created.name}」`);
  };

  const handleDuplicateProfile = (profile: ReportPromptProfile) => {
    const result = duplicatePromptProfile(profileStore, profile.id, formatNow());
    if (!result) return;
    commitProfileStore(result.nextStore);
    Message.success(`已复制为「${result.created.name}」`);
  };

  const handleUpdateProfile = (nextProfile: ReportPromptProfile) => {
    commitProfileStore({
      ...profileStore,
      profiles: profileStore.profiles.map(item => (item.id === nextProfile.id ? nextProfile : item)),
    });
  };

  const defaultProfileId = useMemo(
    () => getDefaultPromptProfileId(profileStore),
    [profileStore],
  );

  const handleSetDefaultProfile = (profile: ReportPromptProfile) => {
    commitProfileStore(setDefaultPromptProfile(profileStore, profile.id));
    Message.success(`已将「${profile.name}」设为默认模版，新学校创建后将默认使用`);
  };

  const handleDeleteProfile = (profile: ReportPromptProfile) => {
    if (profile.id === defaultProfileId) {
      Message.warning('默认模版不可删除，请先将其他模版设为默认');
      return;
    }
    if (profileStore.profiles.length <= 1) {
      Message.warning('至少保留一套可用模版');
      return;
    }
    Modal.confirm({
      title: `删除模版「${profile.name}」`,
      content: '删除后不可恢复，原使用此模版的学校将自动回退至当前默认模版，确定继续吗？',
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { status: 'danger' },
      onOk: () => {
        const nextBindings = { ...profileStore.schoolBindings };
        Object.keys(nextBindings).forEach(schoolId => {
          if (nextBindings[schoolId] === profile.id) delete nextBindings[schoolId];
        });
        commitProfileStore({
          ...profileStore,
          profiles: profileStore.profiles.filter(item => item.id !== profile.id),
          schoolBindings: nextBindings,
        });
        if (editingProfileId === profile.id) setEditingProfileId(null);
        Message.success(`已删除模版「${profile.name}」`);
      },
    });
  };

  // --- Tab 2：基础元件库（预览态 → 编辑态，切换节点直接切，未保存不保存） ---
  const switchLibraryNode = (nextNode: SelectedLibraryNode) => {
    setIsEditingNode(false);
    setSelected(nextNode);
  };

  const handleTabChange = (key: string) => {
    setIsEditingNode(false);
    setActiveTab(key as 'templates' | 'library');
  };

  const enterLibraryEdit = () => {
    if (selected.kind === 'base') {
      const mod = template.baseModules.find(item => item.id === selected.id);
      setEditBaseContent(mod?.content ?? '');
    } else if (selected.kind === 'overallStyle') {
      setEditBackgroundStyle(template.backgroundStyle ?? DEFAULT_REPORT_BACKGROUND_STYLE);
    } else if (selected.kind === 'cover') {
      setEditCoverStyle(template.coverStyle);
    } else if (selected.kind === 'section' && selectedSectionModule) {
      setEditSectionDraft({
        name: selectedSectionModule.name,
        sectionKey: selectedSectionModule.sectionKey || selectedSectionModule.sectionId,
        category: selectedSectionModule.category,
        contentMode: selectedSectionModule.contentMode ?? 'ai',
        contentFormat: resolveSectionContentFormat(selectedSectionModule),
        cardStyle: normalizeCardAppearance(selectedSectionModule.cardStyle),
        a4SlotSize: resolveSectionA4SlotSize(
          selectedSectionModule.sectionKey || selectedSectionModule.sectionId,
          selectedSectionModule.a4SlotSize,
          selectedSectionModule.contentMode,
        ),
        defaultSchoolEnabled: selectedSectionModule.defaultSchoolEnabled !== false,
        fiveEducationChartStyle: template.fiveEducationChartStyle ?? 'radar',
        content: selectedSectionModule.content,
      });
    } else if (selected.kind === 'subjectDetail') {
      setEditSubjectDetailStyle(template.subjectDetailModule.detailStyle ?? 'default_score');
      setEditSubjectPhysicalFitness(Boolean(template.subjectDetailModule.includePhysicalFitness));
      setEditSubjectContent(template.subjectDetailModule.content);
    }
    setIsEditingNode(true);
  };

  const handleSaveLibraryNode = () => {
    if (selected.kind === 'base') {
      const trimmed = editBaseContent.trim();
      if (!trimmed) {
        Message.warning('提示词内容不能为空');
        return;
      }
      commitTemplate({
        ...template,
        baseModules: template.baseModules.map(item => (
          item.id === selected.id ? { ...item, content: trimmed } : item
        )),
      });
      setIsEditingNode(false);
      Message.success('已保存公共提示词');
      return;
    }

    if (selected.kind === 'overallStyle') {
      commitTemplate({
        ...template,
        backgroundStyle: editBackgroundStyle,
      });
      setIsEditingNode(false);
      Message.success('已保存默认整体风格');
      return;
    }

    if (selected.kind === 'cover') {
      commitTemplate({
        ...template,
        coverStyle: editCoverStyle,
      });
      setIsEditingNode(false);
      Message.success('已保存默认封面样式');
      return;
    }

    if (selected.kind === 'section' && selectedSectionModule) {
      const cleanName = editSectionDraft.name.trim();
      const cleanKey = editSectionDraft.sectionKey.trim();
      const cleanContent = editSectionDraft.content.trim();
      const oldKey = selectedSectionModule.sectionKey || selectedSectionModule.sectionId;

      if (!cleanName) {
        Message.warning('请填写板块名称');
        return;
      }
      if (!cleanKey || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(cleanKey)) {
        Message.warning('请输入合法的板块主键 Key（字母开头，仅支持字母、数字、下划线）');
        return;
      }
      if (!isSectionKeyUnique(template.sectionModules, cleanKey, oldKey)) {
        Message.warning('该板块主键 Key 已存在，请输入全局唯一的主键 Key');
        return;
      }
      if (editSectionDraft.contentMode === 'ai' && !cleanContent) {
        Message.warning('请填写板块提示词');
        return;
      }
      if (editSectionDraft.contentMode === 'fixedText' && !cleanContent) {
        Message.warning('请填写固定文案内容');
        return;
      }

      let nextTemplate: TermReportPromptTemplate = {
        ...template,
        fiveEducationChartStyle: oldKey === NON_AI_RADAR_SECTION_KEY
          ? editSectionDraft.fiveEducationChartStyle
          : template.fiveEducationChartStyle,
        sectionModules: template.sectionModules.map(item => (
          item.sectionId === selectedSectionModule.sectionId
            ? {
              ...item,
              name: cleanName,
              category: editSectionDraft.category,
              contentMode: editSectionDraft.contentMode,
              contentFormat: editSectionDraft.contentMode === 'ai' ? editSectionDraft.contentFormat : undefined,
              previewLayout: editSectionDraft.contentMode === 'ai'
                ? (editSectionDraft.contentFormat === 'text'
                  ? 'prose'
                  : item.sectionId === 'highlightMoments'
                    ? 'highlightMedia'
                    : 'numberedList')
                : (editSectionDraft.contentMode === 'systemData' ? item.previewLayout : 'prose'),
              cardStyle: editSectionDraft.cardStyle,
              a4SlotSize: resolveSectionA4SlotSize(cleanKey, editSectionDraft.a4SlotSize, editSectionDraft.contentMode),
              defaultSchoolEnabled: editSectionDraft.defaultSchoolEnabled,
              outputFieldKeys: editSectionDraft.contentMode === 'ai'
                ? (item.outputFieldKeys.length > 0 ? item.outputFieldKeys : [cleanKey])
                : [],
              schemaFragment: editSectionDraft.contentMode === 'ai'
                ? buildAiSectionSchemaFragment(
                  { sectionId: item.sectionId, sectionKey: cleanKey, schemaFragment: item.schemaFragment },
                  editSectionDraft.contentFormat,
                )
                : {},
              content: editSectionDraft.contentMode === 'userInput' || editSectionDraft.contentMode === 'systemData'
                ? ''
                : cleanContent,
            }
            : item
        )),
      };
      let nextStore = profileStore;

      if (cleanKey !== oldKey) {
        const migrated = renameSectionKeyAcrossTemplateAndProfiles(nextTemplate, nextStore, oldKey, cleanKey);
        nextTemplate = migrated.template;
        nextStore = migrated.profileStore;
        commitProfileStore(nextStore);
      }

      commitTemplate(nextTemplate);
      setSelected({ kind: 'section', id: cleanKey });
      setIsEditingNode(false);
      Message.success(cleanKey !== oldKey
        ? `已保存「${cleanName}」，并同步更新关联模版中的主键 Key`
        : `已保存「${cleanName}」`);
      return;
    }

    if (selected.kind === 'subjectDetail') {
      const trimmed = editSubjectContent.trim();
      if (!trimmed) {
        Message.warning('提示词内容不能为空');
        return;
      }
      commitTemplate({
        ...template,
        subjectDetailModule: {
          ...template.subjectDetailModule,
          detailStyle: editSubjectDetailStyle,
          includePhysicalFitness: editSubjectPhysicalFitness,
          content: trimmed,
        },
      });
      setIsEditingNode(false);
      Message.success('已保存学科明细报告配置');
    }
  };

  const handleCreateSection = () => {
    const name = newSectionDraft.name.trim();
    const rawKey = newSectionDraft.sectionKey.trim();
    if (!name) {
      Message.warning('请填写板块名称');
      return;
    }
    if (!rawKey || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(rawKey)) {
      Message.warning('请输入合法的板块主键 Key（字母开头，仅支持字母、数字、下划线）');
      return;
    }
    if (!isSectionKeyUnique(template.sectionModules, rawKey)) {
      Message.warning('该板块主键 Key 已存在，请输入全局唯一的主键 Key');
      return;
    }

    const created = createCustomSectionModule({
      name,
      sectionKey: rawKey,
      category: newSectionDraft.category,
      contentMode: newSectionDraft.contentMode,
      contentFormat: newSectionDraft.contentFormat,
      cardStyle: newSectionDraft.cardStyle,
      a4SlotSize: newSectionDraft.a4SlotSize,
      content: newSectionDraft.content,
    });
    commitTemplate({
      ...template,
      sectionModules: [...template.sectionModules, created],
    });
    setSelected({ kind: 'section', id: created.sectionId });
    setIsEditingNode(false);
    setNewSectionOpen(false);
    setNewSectionDraft(createEmptyNewSectionDraft());
    Message.success(`已新增板块「${created.name}」`);
  };

  const handleDeleteCustomSection = (section: PromptSectionModule) => {
    if (section.isBuiltin) return;
    Modal.confirm({
      title: `删除板块「${section.name}」`,
      content: '删除后该板块将从板块库移除，确定继续吗？',
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { status: 'danger' },
      onOk: () => {
        commitTemplate({
          ...template,
          sectionModules: template.sectionModules.filter(item => item.sectionId !== section.sectionId),
        });
        setSelected({ kind: 'section', id: 'fiveAbilitiesAnalysis' });
        setIsEditingNode(false);
        Message.success(`已移除板块「${section.name}」`);
      },
    });
  };

  const profileColumns: TableColumnProps<ReportPromptProfile>[] = [
    {
      title: '模版名称',
      dataIndex: 'name',
      width: 240,
      render: (value, record) => (
        <div className="ops-profile-name-row">
          <strong>{value}</strong>
          {record.id === defaultProfileId && <Tag size="small" color="arcoblue">默认</Tag>}
        </div>
      ),
    },
    {
      title: '使用学校',
      dataIndex: 'schoolCount',
      width: 112,
      render: (_, record) => {
        const schools = listSchoolsUsingProfile(profileStore, record.id, allSchools);
        if (schools.length === 0) {
          return <span className="ops-secondary">0 所</span>;
        }
        return (
          <Button
            type="text"
            size="small"
            style={{ padding: 0 }}
            onClick={() => setViewingSchoolsProfileId(record.id)}
          >
            {schools.length} 所
          </Button>
        );
      },
    },
    {
      title: '板块数',
      dataIndex: 'sectionCount',
      width: 96,
      render: (_, record) => {
        const count = countProfileEnabledSections(template, record);
        return <span className="ops-statistic-value">{count} 个</span>;
      },
    },
    {
      title: '备注',
      dataIndex: 'description',
      render: value => (value ? <span>{value}</span> : <span className="ops-secondary">—</span>),
    },
    {
      title: '操作',
      dataIndex: 'actions',
      width: 280,
      render: (_, record) => {
        const isDefault = record.id === defaultProfileId;
        return (
          <div className="ops-actions">
            <Button type="text" size="small" onClick={() => setEditingProfileId(record.id)}>
              配置模版
            </Button>
            <Button
              type="text"
              size="small"
              icon={<Copy size={13} />}
              onClick={() => handleDuplicateProfile(record)}
            >
              复制
            </Button>
            {!isDefault && (
              <Button type="text" size="small" onClick={() => handleSetDefaultProfile(record)}>
                设为默认
              </Button>
            )}
            {!isDefault && profileStore.profiles.length > 1 && (
              <Button type="text" size="small" status="danger" onClick={() => handleDeleteProfile(record)}>
                删除
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const getCategoryLabel = (catId: PromptSectionCategoryId) =>
    REPORT_CATEGORY_OPTIONS.find(item => item.value === catId)?.label ?? '03 成长寄语';

  return (
    <>
      <Tabs
        className="ops-customer-tabs"
        activeTab={activeTab}
        onChange={handleTabChange}
      >
        {/* Tab 1：报告模版（运营高频入口，内置单块就地定制、复制模版与预览完整效果） */}
        <Tabs.TabPane key="templates" title={`报告模版（${profileStore.profiles.length}）`}>
          <div className="operations-pc-list-content">
            <div className="ops-prompt-toolbar">
              <div className="ops-prompt-toolbar-meta">
                <span className="ops-secondary">
                  模版用于划定学校可用的板块上限与样式；学校在所分配模版的开放范围内，可自行开关板块、排序及改名（在「学校列表 → 功能开通 → 期末报告」为学校选择模版）。
                </span>
              </div>
              <Button type="primary" icon={<Plus size={14} />} onClick={() => setCreateProfileOpen(true)}>
                新建模版
              </Button>
            </div>

            <Table
              rowKey="id"
              columns={profileColumns}
              data={profileStore.profiles}
              pagination={false}
              border={false}
            />
          </div>
        </Tabs.TabPane>

        {/* Tab 2：基础元件库（公共提示词、整体风格与标准板块，默认预览态，点编辑进入编辑态并单块保存） */}
        <Tabs.TabPane key="library" title="基础元件库">
          <div className="operations-pc-list-content">
            <div className="ops-prompt-workbench">
              <aside className="ops-prompt-sidebar" aria-label="基础元件库导航">
                {/* 卡片 1：公共提示词 */}
                <div className="ops-prompt-nav-card">
                  <div className="ops-prompt-nav-card-head">
                    <span className="ops-prompt-nav-card-title">公共提示词</span>
                  </div>
                  <div className="ops-prompt-nav-card-body">
                    {template.baseModules.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        className={`ops-prompt-item ops-prompt-item-root${selected.kind === 'base' && selected.id === item.id ? ' is-active' : ''}`}
                        onClick={() => switchLibraryNode({ kind: 'base', id: item.id })}
                      >
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 卡片 2：整体风格 */}
                <div className="ops-prompt-nav-card">
                  <div className="ops-prompt-nav-card-head">
                    <span className="ops-prompt-nav-card-title">整体风格</span>
                  </div>
                  <div className="ops-prompt-nav-card-body">
                    <button
                      type="button"
                      className={`ops-prompt-item ops-prompt-item-root${selected.kind === 'overallStyle' ? ' is-active' : ''}`}
                      onClick={() => switchLibraryNode({ kind: 'overallStyle', id: OVERALL_STYLE_SECTION_KEY })}
                    >
                      <span>{getReportBackgroundStyleLabel(template.backgroundStyle)}</span>
                    </button>
                  </div>
                </div>

                {/* 卡片 3：板块 */}
                <div className="ops-prompt-nav-card">
                  <div className="ops-prompt-nav-card-head">
                    <span className="ops-prompt-nav-card-title">板块</span>
                    <Button
                      type="text"
                      size="mini"
                      icon={<Plus size={13} />}
                      onClick={() => setNewSectionOpen(true)}
                    >
                      新增板块
                    </Button>
                  </div>
                  <div className="ops-prompt-nav-card-body">
                    {groupedSections.map(group => {
                      const orderNum = group.label.slice(0, 2);
                      const catName = group.label.slice(2).trim();
                      const extraCount = group.categoryId === 'cover' || group.categoryId === 'overview' ? 1 : 0;
                      const itemCount = group.sections.length + extraCount;
                      return (
                        <div key={group.categoryId} className="ops-prompt-cat-group">
                          <div className="ops-prompt-cat-head">
                            <span className="ops-prompt-cat-num">{orderNum}</span>
                            <span className="ops-prompt-cat-name">{catName}</span>
                            <span className="ops-prompt-cat-count">{itemCount}</span>
                          </div>
                          <div className="ops-prompt-cat-children">
                            {group.categoryId === 'cover' && (
                              <button
                                type="button"
                                className={`ops-prompt-item ops-prompt-item-child${selected.kind === 'cover' ? ' is-active' : ''}`}
                                onClick={() => switchLibraryNode({ kind: 'cover', id: COVER_SECTION_KEY })}
                              >
                                <span>{REPORT_COVER_MODULE.name}</span>
                              </button>
                            )}

                            {group.sections.map(item => (
                              <button
                                key={item.sectionKey || item.sectionId}
                                type="button"
                                className={`ops-prompt-item ops-prompt-item-child${selected.kind === 'section' && selected.id === item.sectionId ? ' is-active' : ''}`}
                                onClick={() => switchLibraryNode({ kind: 'section', id: item.sectionId })}
                              >
                                <span>{item.name}</span>
                                {(item.contentMode ?? 'ai') === 'ai' && (
                                  <span className="ops-ai-badge" aria-label="AI 生成板块">AI</span>
                                )}
                              </button>
                            ))}

                            {group.categoryId === 'overview' && (
                              <button
                                type="button"
                                className={`ops-prompt-item ops-prompt-item-child${selected.kind === 'subjectDetail' ? ' is-active' : ''}`}
                                onClick={() => switchLibraryNode({ kind: 'subjectDetail', id: SUBJECT_DETAIL_SECTION_KEY })}
                              >
                                <span>{template.subjectDetailModule.name}</span>
                                <span className="ops-ai-badge" aria-label="含 AI 生成学科评价">AI</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </aside>

              <section className="ops-prompt-editor" aria-label="标准零件预览与编辑">
                {/* 1. 公共提示词 */}
                {selected.kind === 'base' && (() => {
                  const mod = template.baseModules.find(item => item.id === selected.id) ?? template.baseModules[0];
                  return (
                    <>
                      <div className="ops-prompt-editor-head">
                        <div className="ops-prompt-editor-title">
                          <h2>{mod.name}</h2>
                        </div>
                        <div className="ops-actions">
                          {isEditingNode ? (
                            <>
                              <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                              <Button size="small" type="primary" onClick={handleSaveLibraryNode}>保存</Button>
                            </>
                          ) : (
                            <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterLibraryEdit}>
                              编辑
                            </Button>
                          )}
                        </div>
                      </div>

                      {isEditingNode ? (
                        <div className="ops-editable-form ops-field-item">
                          <span className="ops-field-label">提示词内容</span>
                          <Input.TextArea
                            value={editBaseContent}
                            onChange={setEditBaseContent}
                            autoSize={{ minRows: 10, maxRows: 22 }}
                            className="ops-prompt-textarea"
                            aria-label={`${mod.name}提示词内容`}
                          />
                        </div>
                      ) : (
                        <pre className="ops-prompt-readonly-box">{mod.content}</pre>
                      )}
                    </>
                  );
                })()}

                {/* 2. 整体风格（全局报告视觉预设，手机端与 A4 打印同步生效） */}
                {selected.kind === 'overallStyle' && (
                  <>
                    <div className="ops-prompt-editor-head">
                      <div className="ops-prompt-editor-title">
                        <h2>整体风格</h2>
                        <Tag size="small" color="arcoblue">
                          {getReportBackgroundStyleLabel(isEditingNode ? editBackgroundStyle : template.backgroundStyle)}
                        </Tag>
                      </div>
                      <div className="ops-actions">
                        {isEditingNode ? (
                          <>
                            <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                            <Button size="small" type="primary" onClick={handleSaveLibraryNode}>保存</Button>
                          </>
                        ) : (
                          <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterLibraryEdit}>
                            编辑
                          </Button>
                        )}
                      </div>
                    </div>

                    {isEditingNode && (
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
                    )}

                    <ReportOverallStylePreview
                      backgroundStyle={isEditingNode ? editBackgroundStyle : template.backgroundStyle}
                    />
                  </>
                )}

                {/* 3. 封面 */}
                {selected.kind === 'cover' && (() => {
                  const activeCoverStyle = isEditingNode ? editCoverStyle : template.coverStyle;
                  const isDefaultCover = activeCoverStyle !== 'caotang';
                  // 手机端与 A4 封面严格等高（381px）：A4 269×381 与手机端 218×381/230×381 上下边缘完全齐平
                  const COVER_A4_DISPLAY_WIDTH = 269;
                  const COVER_SHARED_HEIGHT = Math.round(842 * (COVER_A4_DISPLAY_WIDTH / 595));
                  return (
                    <>
                      <div className="ops-prompt-editor-head">
                        <div className="ops-prompt-editor-title">
                          <h2>{REPORT_COVER_MODULE.name}</h2>
                          <code className="ops-code-pill">{REPORT_COVER_MODULE.sectionKey}</code>
                          <Tag size="small" color="gray">
                            {getCoverStyleMeta(activeCoverStyle).label}
                          </Tag>
                        </div>
                        <div className="ops-actions">
                          {isEditingNode ? (
                            <>
                              <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                              <Button size="small" type="primary" onClick={handleSaveLibraryNode}>保存</Button>
                            </>
                          ) : (
                            <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterLibraryEdit}>
                              编辑
                            </Button>
                          )}
                        </div>
                      </div>

                      {isEditingNode && (
                        <div className="ops-editable-form" style={{ maxWidth: 360 }}>
                          <div className="ops-field-item">
                            <span className="ops-field-label">默认封面样式</span>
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
                      )}

                      {isDefaultCover && (
                        <div className="ops-cover-toolbar-row" aria-label="双端封面示例切换">
                          <span className="ops-cover-toolbar-label">示例学生</span>
                          <div className="ops-phone-mini-tabs" role="group" aria-label="预览性别">
                            {(['male', 'female'] as const).map(item => (
                              <button
                                key={item}
                                type="button"
                                className={`ops-phone-mini-btn${coverPreviewGender === item ? ' is-active' : ''}`}
                                onClick={() => setCoverPreviewGender(item)}
                              >
                                {item === 'male' ? '男' : '女'}
                              </button>
                            ))}
                          </div>
                          <select
                            className="ops-phone-grade-select"
                            aria-label="预览年级"
                            value={coverPreviewGrade}
                            onChange={event => setCoverPreviewGrade(event.target.value)}
                          >
                            {PREVIEW_GRADE_OPTIONS.map(item => (
                              <option key={item} value={item}>{item}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="ops-dual-preview-row">
                        <div className="ops-dual-preview-col">
                          <div className="ops-dual-preview-head">手机端效果</div>
                          <TermReportThemePhonePreview
                            coverStyleId={activeCoverStyle}
                            targetHeightOverride={COVER_SHARED_HEIGHT}
                            hideControls
                            clickToExpand
                            gender={coverPreviewGender}
                            onGenderChange={setCoverPreviewGender}
                            grade={coverPreviewGrade}
                            onGradeChange={setCoverPreviewGrade}
                          />
                        </div>
                        <div className="ops-dual-preview-col">
                          <div className="ops-dual-preview-head">A4 打印效果</div>
                          <TermReportA4Preview
                            sections={[]}
                            studentName={coverPreviewGender === 'male' ? '陈子涵' : '林小满'}
                            studentGender={coverPreviewGender}
                            studentGrade={coverPreviewGrade}
                            classLabel={`${coverPreviewGrade}2班`}
                            coverStyleId={activeCoverStyle}
                            backgroundStyleId={template.backgroundStyle}
                            onlyPageKinds={['cover']}
                            maxPages={1}
                            hideToolbar
                            displayWidthOverride={COVER_A4_DISPLAY_WIDTH}
                          />
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* 3. 正文板块（预览态 → 点击编辑进入编辑态，含主键 Key 可编辑） */}
                {selected.kind === 'section' && selectedSectionModule && (
                  <>
                    <div className="ops-prompt-editor-head">
                      <div className="ops-prompt-editor-title">
                        <h2>{isEditingNode ? (editSectionDraft.name || '未命名板块') : selectedSectionModule.name}</h2>
                        {!isEditingNode && (
                          <code className="ops-code-pill" title="板块唯一主键 Key">
                            {selectedSectionModule.sectionKey || selectedSectionModule.sectionId}
                          </code>
                        )}
                      </div>
                      <div className="ops-actions">
                        {isEditingNode ? (
                          <>
                            <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                            <Button size="small" type="primary" onClick={handleSaveLibraryNode}>保存</Button>
                          </>
                        ) : (
                          <>
                            {!selectedSectionModule.isBuiltin && (
                              <Button
                                type="text"
                                status="danger"
                                size="small"
                                icon={<Trash2 size={14} />}
                                onClick={() => handleDeleteCustomSection(selectedSectionModule)}
                              >
                                删除
                              </Button>
                            )}
                            <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterLibraryEdit}>
                              编辑
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditingNode ? (
                      <div className="ops-section-edit-fields ops-editable-form">
                        <div className="ops-form-row-2col">
                          <div className="ops-field-item">
                            <span className="ops-field-label">
                              板块名称<span className="ops-required-mark">*</span>
                            </span>
                            <Input
                              placeholder="请输入"
                              maxLength={20}
                              value={editSectionDraft.name}
                              onChange={val => setEditSectionDraft(prev => ({ ...prev, name: val }))}
                            />
                          </div>

                          <div className="ops-field-item">
                            <span className="ops-field-label">
                              主键Key<span className="ops-required-mark">*</span>
                            </span>
                            <Input
                              placeholder="全局唯一，建议使用英文"
                              value={editSectionDraft.sectionKey}
                              onChange={val => setEditSectionDraft(prev => ({ ...prev, sectionKey: val }))}
                            />
                          </div>
                        </div>

                        <div className="ops-form-row-2col">
                          <div className="ops-field-item">
                            <span className="ops-field-label">归属分类</span>
                            <Select
                              value={editSectionDraft.category}
                              onChange={val => setEditSectionDraft(prev => ({
                                ...prev,
                                category: val as PromptSectionCategoryId,
                              }))}
                              options={REPORT_CATEGORY_OPTIONS.map(item => ({
                                label: item.label,
                                value: item.value,
                              }))}
                            />
                          </div>

                          {(() => {
                            const a4Spec = getTermReportSectionA4Spec(
                              selectedSectionModule.sectionKey || selectedSectionModule.sectionId,
                              editSectionDraft.contentMode,
                            );
                            const canSelectSlot = a4Spec.allowedSlotSizes.length > 1;
                            const resolvedSlot = resolveSectionA4SlotSize(
                              selectedSectionModule.sectionKey || selectedSectionModule.sectionId,
                              editSectionDraft.a4SlotSize,
                              editSectionDraft.contentMode,
                            );
                            return (
                              <div className="ops-field-item">
                                <span className="ops-field-label">A4尺寸</span>
                                {canSelectSlot ? (
                                  <Select
                                    value={resolvedSlot}
                                    onChange={val => setEditSectionDraft(prev => ({
                                      ...prev,
                                      a4SlotSize: val as TermReportA4SlotSize,
                                    }))}
                                    options={TERM_REPORT_A4_SLOT_OPTIONS
                                      .filter(opt => a4Spec.allowedSlotSizes.includes(opt.value))
                                      .map(opt => ({
                                        label: opt.label,
                                        value: opt.value,
                                      }))}
                                  />
                                ) : (
                                  <div className="ops-readonly-inline-value">
                                    固定占{getA4SlotMeta(resolvedSlot).shortLabel.replace(/\s+/g, '')}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        <div className="ops-field-item">
                          <span className="ops-field-label">内容方式</span>
                          {selectedSectionModule.contentMode === 'systemData' ? (
                            <div className="ops-readonly-inline-value">
                              {getContentModeLabel(editSectionDraft.contentMode)}
                            </div>
                          ) : (
                            <Select
                              value={editSectionDraft.contentMode}
                              onChange={val => {
                                const nextMode = val as ReportSectionContentMode;
                                setEditSectionDraft(prev => ({
                                  ...prev,
                                  contentMode: nextMode,
                                  a4SlotSize: resolveSectionA4SlotSize(
                                    selectedSectionModule.sectionKey || selectedSectionModule.sectionId,
                                    prev.a4SlotSize,
                                    nextMode,
                                  ),
                                }));
                              }}
                              options={CREATABLE_SECTION_CONTENT_MODE_OPTIONS.map(item => ({
                                label: item.label,
                                value: item.value,
                              }))}
                            />
                          )}
                        </div>

                        <div className="ops-field-item">
                          <span className="ops-field-label">学校初始状态</span>
                          <Radio.Group
                            type="button"
                            size="small"
                            value={editSectionDraft.defaultSchoolEnabled ? 'on' : 'off'}
                            onChange={val => setEditSectionDraft(prev => ({ ...prev, defaultSchoolEnabled: val === 'on' }))}
                          >
                            <Radio value="on">默认开启</Radio>
                            <Radio value="off">默认关闭</Radio>
                          </Radio.Group>
                        </div>

                        {selectedSectionModule.sectionKey === NON_AI_RADAR_SECTION_KEY && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">默认图表样式</span>
                            <Select
                              value={editSectionDraft.fiveEducationChartStyle}
                              onChange={val => setEditSectionDraft(prev => ({
                                ...prev,
                                fiveEducationChartStyle: val as FiveEducationChartStyle,
                              }))}
                              options={FIVE_EDUCATION_STYLE_OPTIONS.map(item => ({
                                label: item.label,
                                value: item.value,
                              }))}
                            />
                          </div>
                        )}
                        <SectionVisualStyleFields
                          cardStyle={editSectionDraft.cardStyle}
                          contentMode={editSectionDraft.contentMode}
                          contentFormat={editSectionDraft.contentFormat}
                          onChangeContentFormat={contentFormat => setEditSectionDraft(prev => ({ ...prev, contentFormat }))}
                          onChangeCardStyle={cardStyle => setEditSectionDraft(prev => ({ ...prev, cardStyle }))}
                        />

                        <div className="ops-section-preview-drawer">
                          <SectionDualChannelPreview
                            sectionId={selectedSectionModule.sectionKey || selectedSectionModule.sectionId}
                            title={editSectionDraft.name}
                            category={editSectionDraft.category}
                            cardStyle={editSectionDraft.cardStyle}
                            contentMode={editSectionDraft.contentMode}
                            contentFormat={editSectionDraft.contentFormat}
                            fixedText={editSectionDraft.content}
                            a4SlotSize={resolveSectionA4SlotSize(
                              selectedSectionModule.sectionKey || selectedSectionModule.sectionId,
                              editSectionDraft.a4SlotSize,
                              editSectionDraft.contentMode,
                            )}
                            backgroundStyle={template.backgroundStyle}
                            fiveEducationStyle={editSectionDraft.fiveEducationChartStyle}
                            systemPreviewKind={selectedSectionModule.sectionKey === SUBJECT_SCORES_SECTION_ID ? 'subjectScores' : 'fiveEducation'}
                            previewLayout={selectedSectionModule.previewLayout}
                          />
                        </div>

                        {editSectionDraft.contentMode === 'ai' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">默认板块提示词</span>
                            <Input.TextArea
                              placeholder="请输入"
                              value={editSectionDraft.content}
                              onChange={val => setEditSectionDraft(prev => ({ ...prev, content: val }))}
                              autoSize={{ minRows: 9, maxRows: 20 }}
                              className="ops-prompt-textarea"
                              aria-label="默认板块提示词内容"
                            />
                          </div>
                        )}

                        {editSectionDraft.contentMode === 'fixedText' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">默认固定文案</span>
                            <Input.TextArea
                              placeholder="请输入"
                              value={editSectionDraft.content}
                              onChange={val => setEditSectionDraft(prev => ({ ...prev, content: val }))}
                              autoSize={{ minRows: 6, maxRows: 16 }}
                              aria-label="默认固定文案内容"
                            />
                          </div>
                        )}

                        {editSectionDraft.contentMode === 'userInput' && (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            该板块由用户自行填写或上传内容，无需配置提示词。
                          </div>
                        )}

                        {editSectionDraft.contentMode === 'systemData' && (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            该板块由系统统计数据直接渲染，无需配置提示词。
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="ops-preview-meta-row">
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">归属分类：</span>
                            <strong>{getCategoryLabel(selectedSectionModule.category)}</strong>
                          </span>
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">内容方式：</span>
                            <strong>{getContentModeLabel(selectedSectionModule.contentMode)}</strong>
                          </span>
                          {selectedSectionModule.contentMode === 'ai' && (
                            <span className="ops-preview-meta-chip">
                              <span className="ops-secondary">内容结构：</span>
                              <strong>{getContentFormatLabel(resolveSectionContentFormat(selectedSectionModule))}</strong>
                            </span>
                          )}
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">学校初始状态：</span>
                            <strong>{selectedSectionModule.defaultSchoolEnabled !== false ? '默认开启' : '默认关闭'}</strong>
                          </span>
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">A4尺寸：</span>
                            <strong>
                              {getA4SlotMeta(resolveSectionA4SlotSize(
                                selectedSectionModule.sectionKey || selectedSectionModule.sectionId,
                                selectedSectionModule.a4SlotSize,
                                selectedSectionModule.contentMode,
                              )).shortLabel}
                            </strong>
                          </span>
                          {selectedSectionModule.sectionKey === NON_AI_RADAR_SECTION_KEY && (
                            <span className="ops-preview-meta-chip">
                              <span className="ops-secondary">默认图表样式：</span>
                              <strong>{getFiveEducationStyleLabel(template.fiveEducationChartStyle)}</strong>
                            </span>
                          )}
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">
                              {selectedSectionModule.contentMode === 'systemData' ? '板块底纹：' : '卡片样式：'}
                            </span>
                            <strong>
                              {formatCardAppearanceSummary(
                                selectedSectionModule.cardStyle,
                                selectedSectionModule.contentMode,
                                resolveSectionContentFormat(selectedSectionModule),
                              )}
                            </strong>
                          </span>
                        </div>

                        <div className="ops-section-preview-drawer">
                          <SectionDualChannelPreview
                            sectionId={selectedSectionModule.sectionKey || selectedSectionModule.sectionId}
                            title={selectedSectionModule.name}
                            category={selectedSectionModule.category}
                            cardStyle={selectedSectionModule.cardStyle}
                            contentMode={selectedSectionModule.contentMode}
                            contentFormat={resolveSectionContentFormat(selectedSectionModule)}
                            fixedText={selectedSectionModule.content}
                            a4SlotSize={resolveSectionA4SlotSize(
                              selectedSectionModule.sectionKey || selectedSectionModule.sectionId,
                              selectedSectionModule.a4SlotSize,
                              selectedSectionModule.contentMode,
                            )}
                            backgroundStyle={template.backgroundStyle}
                            fiveEducationStyle={template.fiveEducationChartStyle}
                            systemPreviewKind={selectedSectionModule.sectionKey === SUBJECT_SCORES_SECTION_ID ? 'subjectScores' : 'fiveEducation'}
                            previewLayout={selectedSectionModule.previewLayout}
                          />
                        </div>

                        {selectedSectionModule.contentMode === 'ai' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">默认板块提示词</span>
                            <pre className="ops-prompt-readonly-box">{selectedSectionModule.content}</pre>
                          </div>
                        )}

                        {selectedSectionModule.contentMode === 'fixedText' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">默认固定文案（不调用 AI）</span>
                            <pre className="ops-prompt-readonly-box">{selectedSectionModule.content}</pre>
                          </div>
                        )}

                        {selectedSectionModule.contentMode === 'userInput' && (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            由用户自行填写或上传内容，无需配置提示词。
                          </div>
                        )}

                        {selectedSectionModule.contentMode === 'systemData' && (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            由系统统计数据直接渲染，无需配置提示词。
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* 4. 学科明细报告 */}
                {selected.kind === 'subjectDetail' && (
                  <>
                    <div className="ops-prompt-editor-head">
                      <div className="ops-prompt-editor-title">
                        <h2>{template.subjectDetailModule.name}</h2>
                        <code className="ops-code-pill">
                          {template.subjectDetailModule.sectionKey || template.subjectDetailModule.id}
                        </code>
                      </div>
                      <div className="ops-actions">
                        {isEditingNode ? (
                          <>
                            <Button size="small" onClick={() => setIsEditingNode(false)}>取消</Button>
                            <Button size="small" type="primary" onClick={handleSaveLibraryNode}>保存</Button>
                          </>
                        ) : (
                          <Button size="small" type="primary" icon={<PencilLine size={13} />} onClick={enterLibraryEdit}>
                            编辑
                          </Button>
                        )}
                      </div>
                    </div>

                    {isEditingNode ? (
                      <div className="ops-section-edit-fields ops-editable-form">
                        <div className="ops-field-item">
                          <span className="ops-field-label">默认详情样式</span>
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

                        <div className="ops-section-preview-drawer">
                          <SubjectDetailDualChannelPreview
                            detailStyle={editSubjectDetailStyle}
                            includePhysicalFitness={editSubjectPhysicalFitness}
                            backgroundStyle={template.backgroundStyle}
                          />
                        </div>

                        {editSubjectDetailStyle === 'caotang_stars' ? (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            草堂星级维度仅展示学科等级、分项五星榜及体质健康记录，不展示学科评语，无需 AI 生成提示词。
                          </div>
                        ) : (
                          <div className="ops-field-item">
                            <span className="ops-field-label">默认学科评价提示词</span>
                            <Input.TextArea
                              value={editSubjectContent}
                              onChange={setEditSubjectContent}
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
                            <span className="ops-secondary">默认详情样式：</span>
                            <strong>{getSubjectDetailStyleLabel(template.subjectDetailModule.detailStyle)}</strong>
                          </span>
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">体育附带体测：</span>
                            <strong>{template.subjectDetailModule.includePhysicalFitness ? '默认开启' : '默认关闭'}</strong>
                          </span>
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">A4 排布规则：</span>
                            <strong>独立起页 · 每页最多 2 科 · 导出自选</strong>
                          </span>
                        </div>

                        <div className="ops-section-preview-drawer">
                          <SubjectDetailDualChannelPreview
                            detailStyle={template.subjectDetailModule.detailStyle}
                            includePhysicalFitness={template.subjectDetailModule.includePhysicalFitness}
                            backgroundStyle={template.backgroundStyle}
                          />
                        </div>

                        {template.subjectDetailModule.detailStyle === 'caotang_stars' ? (
                          <div className="ops-secondary" style={{ fontSize: 13 }}>
                            草堂星级维度仅展示学科等级、分项五星榜及体质健康记录，不展示学科评语，无需 AI 生成提示词。
                          </div>
                        ) : (
                          <div className="ops-field-item">
                            <span className="ops-field-label">默认学科评价提示词</span>
                            <pre className="ops-prompt-readonly-box">{template.subjectDetailModule.content}</pre>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </section>
            </div>
          </div>
        </Tabs.TabPane>
      </Tabs>

      {/* 报告模版配置工作台（双栏预览/编辑 + 模版内嵌「预览完整效果」） */}
      {editingProfile && (
        <ReportTemplateEditorDrawer
          key={editingProfile.id}
          profile={editingProfile}
          template={template}
          onUpdateProfile={handleUpdateProfile}
          onClose={() => setEditingProfileId(null)}
        />
      )}

      {/* 新增板块弹窗 */}
      <Modal
        visible={newSectionOpen}
        title="新增板块"
        className="operations-pc-overlay"
        style={{ width: 840, maxWidth: '94vw' }}
        okText="添加到板块库"
        cancelText="取消"
        onOk={handleCreateSection}
        onCancel={() => setNewSectionOpen(false)}
      >
        <div className="ops-modal-form ops-editable-form">
          <div className="ops-form-row-2col">
            <div className="ops-field-item">
              <span className="ops-field-label">
                板块名称<span className="ops-required-mark">*</span>
              </span>
              <Input
                placeholder="请输入"
                value={newSectionDraft.name}
                onChange={val => setNewSectionDraft(prev => ({ ...prev, name: val }))}
              />
            </div>

            <div className="ops-field-item">
              <span className="ops-field-label">
                主键Key<span className="ops-required-mark">*</span>
              </span>
              <Input
                placeholder="全局唯一，建议使用英文"
                value={newSectionDraft.sectionKey}
                onChange={val => setNewSectionDraft(prev => ({ ...prev, sectionKey: val }))}
              />
            </div>
          </div>

          <div className="ops-form-row-2col">
            <div className="ops-field-item">
              <span className="ops-field-label">归属分类</span>
              <Select
                value={newSectionDraft.category}
                onChange={val => setNewSectionDraft(prev => ({ ...prev, category: val as PromptSectionCategoryId }))}
                options={REPORT_CATEGORY_OPTIONS.map(item => ({
                  label: item.label,
                  value: item.value,
                }))}
              />
            </div>

            <div className="ops-field-item">
              <span className="ops-field-label">A4尺寸</span>
              <Select
                value={newSectionDraft.a4SlotSize}
                onChange={val => setNewSectionDraft(prev => ({ ...prev, a4SlotSize: val as TermReportA4SlotSize }))}
                options={TERM_REPORT_A4_SLOT_OPTIONS.map(opt => ({
                  label: opt.label,
                  value: opt.value,
                }))}
              />
            </div>
          </div>

          <div className="ops-field-item">
            <span className="ops-field-label">内容方式</span>
            <Select
              value={newSectionDraft.contentMode}
              onChange={val => setNewSectionDraft(prev => ({ ...prev, contentMode: val as ReportSectionContentMode }))}
              options={CREATABLE_SECTION_CONTENT_MODE_OPTIONS.map(item => ({
                label: item.label,
                value: item.value,
              }))}
            />
          </div>

          <SectionVisualStyleFields
            cardStyle={newSectionDraft.cardStyle}
            contentMode={newSectionDraft.contentMode}
            contentFormat={newSectionDraft.contentFormat}
            onChangeContentFormat={contentFormat => setNewSectionDraft(prev => ({ ...prev, contentFormat }))}
            onChangeCardStyle={cardStyle => setNewSectionDraft(prev => ({ ...prev, cardStyle }))}
          />

          <div className="ops-section-preview-drawer">
            <SectionDualChannelPreview
              sectionId={newSectionDraft.sectionKey || 'newCustomSection'}
              title={newSectionDraft.name || '新板块预览'}
              category={newSectionDraft.category}
              cardStyle={newSectionDraft.cardStyle}
              contentMode={newSectionDraft.contentMode}
              contentFormat={newSectionDraft.contentFormat}
              fixedText={newSectionDraft.content}
              a4SlotSize={newSectionDraft.a4SlotSize}
              backgroundStyle={template.backgroundStyle}
              compact
            />
          </div>

          {newSectionDraft.contentMode === 'ai' && (
            <div className="ops-field-item">
              <span className="ops-field-label">默认板块提示词</span>
              <Input.TextArea
                placeholder="请输入"
                autoSize={{ minRows: 4, maxRows: 8 }}
                value={newSectionDraft.content}
                onChange={val => setNewSectionDraft(prev => ({ ...prev, content: val }))}
              />
            </div>
          )}

          {newSectionDraft.contentMode === 'fixedText' && (
            <div className="ops-field-item">
              <span className="ops-field-label">默认固定文案</span>
              <Input.TextArea
                placeholder="请输入"
                autoSize={{ minRows: 4, maxRows: 8 }}
                value={newSectionDraft.content}
                onChange={val => setNewSectionDraft(prev => ({ ...prev, content: val }))}
              />
            </div>
          )}
        </div>
      </Modal>

      {/* 新建模版弹窗 */}
      <Modal
        visible={createProfileOpen}
        title="新建模版"
        className="operations-pc-overlay"
        okText="创建并配置"
        cancelText="取消"
        onOk={handleCreateProfile}
        onCancel={() => setCreateProfileOpen(false)}
      >
        <div className="ops-modal-form ops-editable-form">
          <div className="ops-field-item">
            <span className="ops-field-label">
              模版名称<span className="ops-required-mark">*</span>
            </span>
            <Input
              placeholder="请输入"
              value={newProfileName}
              onChange={setNewProfileName}
            />
          </div>
          <div className="ops-field-item">
            <span className="ops-field-label">备注</span>
            <Input.TextArea
              placeholder="选填，简述该模版适用场景或特色说明"
              autoSize={{ minRows: 2, maxRows: 4 }}
              value={newProfileDesc}
              onChange={setNewProfileDesc}
            />
          </div>
        </div>
      </Modal>

      {/* 使用学校名单弹窗 */}
      <Modal
        visible={Boolean(viewingSchoolsProfileId)}
        title="使用学校"
        className="operations-pc-overlay"
        style={{ width: 420, maxWidth: '92vw' }}
        footer={null}
        onCancel={() => setViewingSchoolsProfileId(null)}
      >
        <div className="ops-tpl-school-list">
          {viewingSchoolsProfileId && listSchoolsUsingProfile(profileStore, viewingSchoolsProfileId, allSchools).map(school => (
            <div key={school.id} className="ops-tpl-school-list-item">
              {school.name}
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
