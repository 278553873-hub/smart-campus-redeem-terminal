import React, { useMemo, useState } from 'react';
import {
  Alert, Button, Drawer, Input, Message, Modal, Radio, Select, Switch, Table, Tabs, Tag,
  type TableColumnProps,
} from '@arco-design/web-react';
import { Plus, Trash2 } from 'lucide-react';
import { createOperationsCustomers } from './operationsCustomers';
import ReportCardMiniPreview from './ReportCardMiniPreview';
import SectionVisualStyleFields from './SectionVisualStyleFields';
import TermReportThemePhonePreview from './TermReportThemePhonePreview';
import {
  assignSchoolsToPromptProfile,
  buildSchemaFragmentForLayout,
  bumpPromptVersion,
  compileTermReportPromptsForProfile,
  countProfileOverrides,
  createCustomSectionModule,
  createDefaultPromptProfileStore,
  createDefaultTermReportPromptTemplate,
  GENERAL_PROMPT_PROFILE_ID,
  getOperationsSchoolTermReportConfig,
  getSchoolAssignedProfile,
  isListMarkerConfigurable,
  isSectionAvailableForSchool,
  listSchoolsUsingProfile,
  readOperationsPromptProfileStore,
  readOperationsPromptTemplate,
  REPORT_COVER_THEME_OPTIONS,
  REPORT_THEME_OPTIONS,
  resolveEffectiveSectionVisualStyle,
  saveOperationsPromptProfileStore,
  saveOperationsPromptTemplate,
  type OperationsPromptProfileStore,
  type PromptBaseModuleId,
  type PromptSectionModule,
  type PromptSectionModuleId,
  type ReportCoverThemePreset,
  type ReportListMarkerStyle,
  type ReportPromptProfile,
  type ReportSectionAccentTone,
  type ReportSectionAvailability,
  type ReportSectionCardSurface,
  type ReportSectionContentLayout,
  type ReportSectionVisualStyle,
  type ReportThemePreset,
  type TermReportPromptTemplate,
} from './operationsTermReportPrompts';
import {
  isTermReportDataSourceEnabled,
  setTermReportSubjectDisplayMode,
  SUBJECT_SCORES_DATA_SOURCE_ID,
  SUBJECT_SCORES_SECTION_ID,
  toggleTermReportDataSource,
  toggleTermReportSection,
  type SubjectGradeDisplayMode,
  type TermReportConfigState,
  type TermReportDataSourceId,
} from '../../shared/termReportConfig';
import type { TermReportCategoryId } from '../../shared/termReportStructure';

type SelectedModuleRef =
  | { kind: 'base'; id: PromptBaseModuleId }
  | { kind: 'dataSource'; id: TermReportDataSourceId }
  | { kind: 'section'; id: PromptSectionModuleId }
  | { kind: 'subjectDetail'; id: 'subjectDetailedReport' };

interface NewSectionDraft {
  name: string;
  fieldKey: string;
  summary: string;
  category: TermReportCategoryId;
  cardSurface: ReportSectionCardSurface;
  accentTone: ReportSectionAccentTone;
  contentLayout: ReportSectionContentLayout;
  listMarkerStyle: ReportListMarkerStyle;
  headerBadge: string;
  availability: ReportSectionAvailability;
  allowedSchoolIds: string[];
  content: string;
}

const createEmptyNewSectionDraft = (): NewSectionDraft => ({
  name: '',
  fieldKey: '',
  summary: '',
  category: 'guidance',
  cardSurface: 'standard',
  accentTone: 'teal',
  contentLayout: 'numberedList',
  listMarkerStyle: 'gradient',
  headerBadge: '',
  availability: 'all',
  allowedSchoolIds: [],
  content: '',
});

const formatNow = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

export default function OperationsPromptManagement() {
  const allSchools = useMemo(() => createOperationsCustomers().schools, []);
  const schoolOptions = useMemo(
    () => allSchools.map(item => ({ label: item.name, value: item.id })),
    [allSchools],
  );

  // 1. 通用底座、输入、板块库状态（聚焦期末报告）
  const [savedTemplate, setSavedTemplate] = useState<TermReportPromptTemplate>(readOperationsPromptTemplate);
  const [draft, setDraft] = useState<TermReportPromptTemplate>(() => JSON.parse(JSON.stringify(readOperationsPromptTemplate())));
  const [activeTab, setActiveTab] = useState<'modules' | 'profiles' | 'preview'>('modules');
  const [selected, setSelected] = useState<SelectedModuleRef>({ kind: 'section', id: 'overallEvaluation' });

  // 新增板块弹窗
  const [newSectionOpen, setNewSectionOpen] = useState(false);
  const [newSectionDraft, setNewSectionDraft] = useState<NewSectionDraft>(createEmptyNewSectionDraft);

  // 2. 提示词与样式模版库（通用 / 学校专属）
  const [profileStore, setProfileStore] = useState<OperationsPromptProfileStore>(readOperationsPromptProfileStore);
  const [editingProfile, setEditingProfile] = useState<ReportPromptProfile | null>(null);
  const [editingProfileModuleKey, setEditingProfileModuleKey] = useState<string | null>(null);
  const [createProfileOpen, setCreateProfileOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileDesc, setNewProfileDesc] = useState('');
  const [newProfileSchools, setNewProfileSchools] = useState<string[]>([]);
  const [assignModalProfileId, setAssignModalProfileId] = useState<string | null>(null);
  const [assignSchoolIds, setAssignSchoolIds] = useState<string[]>([]);

  // 3. 动态拼装预览状态
  const [simSchoolId, setSimSchoolId] = useState<string>('1053');
  const [simConfig, setSimConfig] = useState<TermReportConfigState>(() => getOperationsSchoolTermReportConfig('1053'));
  const [simProfileOverrideId, setSimProfileOverrideId] = useState<string | null>(null);
  const [previewPromptTab, setPreviewPromptTab] = useState<'visual' | 'overall' | 'subjectDetail'>('visual');

  const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(savedTemplate), [draft, savedTemplate]);

  const activeSimProfile = useMemo(() => {
    if (simProfileOverrideId) {
      return profileStore.profiles.find(item => item.id === simProfileOverrideId)
        ?? getSchoolAssignedProfile(profileStore, simSchoolId);
    }
    return getSchoolAssignedProfile(profileStore, simSchoolId);
  }, [profileStore, simSchoolId, simProfileOverrideId]);

  const compiledPlan = useMemo(
    () => compileTermReportPromptsForProfile(draft, activeSimProfile, simConfig, simSchoolId),
    [draft, activeSimProfile, simConfig, simSchoolId],
  );
  const simScoresEnabled = isTermReportDataSourceEnabled(simConfig, SUBJECT_SCORES_DATA_SOURCE_ID);

  const selectedSectionModule = useMemo(
    () => (selected.kind === 'section' ? draft.sectionModules.find(item => item.sectionId === selected.id) : undefined),
    [draft.sectionModules, selected],
  );

  const updateSelectedContent = (nextText: string) => {
    setDraft(current => {
      if (selected.kind === 'base') {
        return {
          ...current,
          baseModules: current.baseModules.map(item => (item.id === selected.id ? { ...item, content: nextText } : item)),
        };
      }
      if (selected.kind === 'dataSource') {
        return {
          ...current,
          dataSourceModules: current.dataSourceModules.map(item => (item.sourceId === selected.id ? { ...item, content: nextText } : item)),
        };
      }
      if (selected.kind === 'section') {
        return {
          ...current,
          sectionModules: current.sectionModules.map(item => (item.sectionId === selected.id ? { ...item, content: nextText } : item)),
        };
      }
      return {
        ...current,
        subjectDetailModule: { ...current.subjectDetailModule, content: nextText },
      };
    });
  };

  const updateSelectedSectionMeta = (patch: Partial<PromptSectionModule>) => {
    if (selected.kind !== 'section') return;
    setDraft(current => ({
      ...current,
      sectionModules: current.sectionModules.map(item => {
        if (item.sectionId !== selected.id) return item;
        const next: PromptSectionModule = { ...item, ...patch };
        if (patch.cardSurface && patch.cardSurface !== 'accent') {
          next.accentTone = undefined;
        } else if (patch.cardSurface === 'accent' && !next.accentTone) {
          next.accentTone = 'teal';
        }
        if (patch.contentLayout) {
          if (isListMarkerConfigurable(patch.contentLayout) && !next.listMarkerStyle) {
            next.listMarkerStyle = 'gradient';
          } else if (!isListMarkerConfigurable(patch.contentLayout)) {
            next.listMarkerStyle = undefined;
          }
          if (!item.isBuiltin) {
            next.schemaFragment = buildSchemaFragmentForLayout(item.outputFieldKeys[0] ?? item.sectionId, patch.contentLayout);
          }
        }
        if (patch.availability === 'all') {
          next.allowedSchoolIds = undefined;
        }
        return next;
      }),
    }));
  };

  const handlePublish = () => {
    const next: TermReportPromptTemplate = {
      ...draft,
      version: bumpPromptVersion(savedTemplate.version),
      updatedAt: formatNow(),
    };
    saveOperationsPromptTemplate(next);
    setSavedTemplate(next);
    setDraft(JSON.parse(JSON.stringify(next)));
    Message.success(`已发布期末报告提示词与样式配置 ${next.version}`);
  };

  const handleResetDefault = () => {
    Modal.confirm({
      title: '恢复平台默认配置',
      content: '恢复后，期末报告的通用底座、输入、板块库与模版库都将重置为平台默认设置，确定继续吗？',
      okText: '确认恢复',
      cancelText: '取消',
      onOk: () => {
        const defaults = createDefaultTermReportPromptTemplate();
        const defaultProfiles = createDefaultPromptProfileStore();
        saveOperationsPromptTemplate(defaults);
        saveOperationsPromptProfileStore(defaultProfiles);
        setSavedTemplate(defaults);
        setDraft(JSON.parse(JSON.stringify(defaults)));
        setProfileStore(defaultProfiles);
        setSelected({ kind: 'section', id: 'overallEvaluation' });
        Message.success('已恢复平台默认配置');
      },
    });
  };

  const handleCreateSection = () => {
    const name = newSectionDraft.name.trim();
    const fieldKey = newSectionDraft.fieldKey.trim().replace(/[^a-zA-Z0-9_]/g, '');
    if (!name) {
      Message.warning('请填写板块名称');
      return;
    }
    if (!fieldKey) {
      Message.warning('请填写英文输出字段名（例如 readingReflection）');
      return;
    }
    if (draft.sectionModules.some(item => item.sectionId === fieldKey)) {
      Message.warning('该输出字段名已存在，请更换');
      return;
    }
    if (newSectionDraft.availability === 'specific' && newSectionDraft.allowedSchoolIds.length === 0) {
      Message.warning('专属板块请至少选择 1 所可见学校');
      return;
    }

    const created = createCustomSectionModule({
      ...newSectionDraft,
      name,
      fieldKey,
    });
    setDraft(current => ({
      ...current,
      sectionModules: [...current.sectionModules, created],
    }));
    setSelected({ kind: 'section', id: created.sectionId });
    setNewSectionOpen(false);
    setNewSectionDraft(createEmptyNewSectionDraft());
    Message.success(`已新增板块「${created.name}」，点击「发布新版本」后生效`);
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
        setDraft(current => ({
          ...current,
          sectionModules: current.sectionModules.filter(item => item.sectionId !== section.sectionId),
        }));
        setSelected({ kind: 'section', id: 'overallEvaluation' });
        Message.success(`已移除板块「${section.name}」`);
      },
    });
  };

  // --- 提示词模版库操作 ---
  const commitProfileStore = (next: OperationsPromptProfileStore) => {
    saveOperationsPromptProfileStore(next);
    setProfileStore(next);
  };

  const handleCreateProfile = () => {
    const name = newProfileName.trim();
    if (!name) {
      Message.warning('请填写专属模版名称');
      return;
    }
    const created: ReportPromptProfile = {
      id: `tpl-${Date.now()}`,
      name,
      description: newProfileDesc.trim() || '基于通用模版创建，未自定义的板块提示词与样式自动继承通用版本。',
      updatedAt: formatNow(),
      overrides: {},
    };
    let nextStore: OperationsPromptProfileStore = {
      ...profileStore,
      profiles: [...profileStore.profiles, created],
    };
    if (newProfileSchools.length > 0) {
      nextStore = assignSchoolsToPromptProfile(nextStore, created.id, newProfileSchools);
    }
    commitProfileStore(nextStore);
    setCreateProfileOpen(false);
    setNewProfileName('');
    setNewProfileDesc('');
    setNewProfileSchools([]);
    setEditingProfile(JSON.parse(JSON.stringify(created)));
    setEditingProfileModuleKey(null);
    Message.success(`已新建专属模版「${created.name}」`);
  };

  const handleSaveEditingProfile = () => {
    if (!editingProfile) return;
    const cleanedSections = Object.fromEntries(
      Object.entries(editingProfile.overrides.sections ?? {}).filter(([, val]) => Boolean(val?.trim())),
    );
    const cleanedSectionStyles = Object.fromEntries(
      Object.entries(editingProfile.overrides.sectionStyles ?? {}).filter(([, style]) => Boolean(style && Object.keys(style).length > 0)),
    );
    const updated: ReportPromptProfile = {
      ...editingProfile,
      name: editingProfile.name.trim() || '未命名专属模版',
      updatedAt: formatNow(),
      overrides: {
        ...editingProfile.overrides,
        sections: cleanedSections,
        sectionStyles: cleanedSectionStyles,
        subjectDetail: editingProfile.overrides.subjectDetail?.trim() || undefined,
      },
    };
    commitProfileStore({
      ...profileStore,
      profiles: profileStore.profiles.map(item => (item.id === updated.id ? updated : item)),
    });
    setEditingProfile(null);
    setEditingProfileModuleKey(null);
    Message.success(`已保存模版「${updated.name}」`);
  };

  const handleDeleteProfile = (profile: ReportPromptProfile) => {
    if (profile.isDefault || profile.id === GENERAL_PROMPT_PROFILE_ID) return;
    const boundSchools = listSchoolsUsingProfile(profileStore, profile.id, allSchools);
    Modal.confirm({
      title: `删除专属模版「${profile.name}」`,
      content: boundSchools.length > 0
        ? `当前有 ${boundSchools.length} 所学校（${boundSchools.map(s => s.name).join('、')}）正在引用该模版，删除后这些学校将自动切回「通用模版」，确定继续吗？`
        : '删除后不可恢复，确定继续吗？',
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { status: 'danger' },
      onOk: () => {
        const nextBindings = { ...profileStore.schoolBindings };
        Object.keys(nextBindings).forEach(schoolId => {
          if (nextBindings[schoolId] === profile.id) delete nextBindings[schoolId];
        });
        commitProfileStore({
          profiles: profileStore.profiles.filter(item => item.id !== profile.id),
          schoolBindings: nextBindings,
        });
        Message.success(`已删除模版「${profile.name}」`);
      },
    });
  };

  const openAssignModal = (profileId: string) => {
    const currentSchools = listSchoolsUsingProfile(profileStore, profileId, allSchools).map(item => item.id);
    setAssignModalProfileId(profileId);
    setAssignSchoolIds(currentSchools);
  };

  const handleSaveAssignSchools = () => {
    if (!assignModalProfileId) return;
    const nextStore = assignSchoolsToPromptProfile(profileStore, assignModalProfileId, assignSchoolIds);
    commitProfileStore(nextStore);
    const targetName = profileStore.profiles.find(item => item.id === assignModalProfileId)?.name ?? '';
    setAssignModalProfileId(null);
    Message.success(`已更新「${targetName}」的引用学校列表`);
  };

  // --- 动态拼装模拟器操作 ---
  const handleSelectSimSchool = (schoolId: string) => {
    setSimSchoolId(schoolId);
    setSimConfig(getOperationsSchoolTermReportConfig(schoolId));
    setSimProfileOverrideId(null);
  };

  const handleToggleSimDataSource = (sourceId: TermReportDataSourceId) => {
    const { next } = toggleTermReportDataSource(simConfig, sourceId);
    setSimConfig(next);
  };

  const handleToggleSimSection = (sectionId: string) => {
    const { next } = toggleTermReportSection(simConfig, sectionId);
    setSimConfig(next);
  };

  const handleChangeSimSubjectMode = (mode: SubjectGradeDisplayMode) => {
    const { next } = setTermReportSubjectDisplayMode(simConfig, mode);
    setSimConfig(next);
  };

  const updateEditingProfileSectionStyle = (
    section: PromptSectionModule,
    patch: Partial<ReportSectionVisualStyle> | null,
  ) => {
    setEditingProfile(prev => {
      if (!prev) return prev;
      const nextStyles = { ...(prev.overrides.sectionStyles ?? {}) };
      if (!patch) {
        delete nextStyles[section.sectionId];
      } else {
        const merged: Partial<ReportSectionVisualStyle> = {
          ...(nextStyles[section.sectionId] ?? {}),
          ...patch,
        };
        if (patch.cardSurface && patch.cardSurface !== 'accent') {
          delete merged.accentTone;
        }
        if (patch.contentLayout && !isListMarkerConfigurable(patch.contentLayout)) {
          delete merged.listMarkerStyle;
        }
        nextStyles[section.sectionId] = merged;
      }
      return { ...prev, overrides: { ...prev.overrides, sectionStyles: nextStyles } };
    });
  };

  const activeModuleMeta = (() => {
    if (selected.kind === 'base') {
      const mod = draft.baseModules.find(item => item.id === selected.id) ?? draft.baseModules[0];
      return {
        title: mod.name,
        summary: mod.summary,
        badge: '通用底座 · 所有期末报告必跑',
        badgeColor: 'arcoblue' as const,
        content: mod.content,
        variableKey: undefined,
        outputFields: undefined as string[] | undefined,
        schema: undefined as Record<string, unknown> | undefined,
      };
    }
    if (selected.kind === 'dataSource') {
      const mod = draft.dataSourceModules.find(item => item.sourceId === selected.id) ?? draft.dataSourceModules[0];
      return {
        title: `${String(mod.order).padStart(2, '0')} ${mod.name}`,
        summary: mod.summary,
        badge: '输入数据源 · 按学校开关注入',
        badgeColor: 'cyan' as const,
        content: mod.content,
        variableKey: mod.variableKey,
        outputFields: undefined,
        schema: undefined,
      };
    }
    if (selected.kind === 'section') {
      const mod = selectedSectionModule ?? draft.sectionModules[0];
      return {
        title: mod.name,
        summary: mod.summary,
        badge: mod.availability === 'specific' ? '专属板块 · 指定学校可见' : '通用板块 · 所有学校可选',
        badgeColor: (mod.availability === 'specific' ? 'gold' : 'green') as 'gold' | 'green',
        content: mod.content,
        variableKey: undefined,
        outputFields: mod.outputFieldKeys,
        schema: mod.schemaFragment,
      };
    }
    const mod = draft.subjectDetailModule;
    return {
      title: mod.name,
      summary: mod.summary,
      badge: '板块子任务 · 开启学科明细报告时触发',
      badgeColor: 'orangered' as const,
      content: mod.content,
      variableKey: '{{Subject_Detail_Indicators}}',
      outputFields: mod.outputFieldKeys,
      schema: mod.schema,
    };
  })();

  const profileColumns: TableColumnProps<ReportPromptProfile>[] = [
    {
      title: '模版名称',
      dataIndex: 'name',
      width: 240,
      render: (_, record) => (
        <div className="ops-profile-name-cell">
          <div className="ops-profile-name-row">
            <strong>{record.name}</strong>
            <Tag size="small" color={record.isDefault ? 'arcoblue' : 'gold'}>
              {record.isDefault ? '通用默认' : '专属模版'}
            </Tag>
          </div>
          <div className="ops-secondary ops-profile-desc">{record.description}</div>
        </div>
      ),
    },
    {
      title: '提示词与样式差异',
      dataIndex: 'overrides',
      width: 210,
      render: (_, record) => {
        if (record.isDefault) {
          return <Tag size="small" color="green">平台公版基准（{savedTemplate.version}）</Tag>;
        }
        const count = countProfileOverrides(record);
        const themeLabel = record.overrides.reportTheme
          ? REPORT_THEME_OPTIONS.find(t => t.value === record.overrides.reportTheme)?.label
          : undefined;
        return (
          <div className="ops-prompt-skipped-tags">
            {count > 0
              ? <Tag size="small" color="arcoblue">自定义 {count} 项 · 其余继承</Tag>
              : <Tag size="small" color="gray">暂未自定义（全继承通用）</Tag>}
            {themeLabel && <Tag size="small" color="green">{themeLabel}</Tag>}
          </div>
        );
      },
    },
    {
      title: '引用学校',
      dataIndex: 'id',
      render: (_, record) => {
        const schools = listSchoolsUsingProfile(profileStore, record.id, allSchools);
        if (schools.length === 0) {
          return <span className="ops-secondary">暂无学校引用</span>;
        }
        return (
          <div className="ops-profile-schools">
            <span className="ops-profile-school-count">{schools.length} 所：</span>
            <div className="ops-prompt-skipped-tags">
              {schools.map(school => (
                <Tag key={school.id} size="small" color={record.isDefault ? 'gray' : 'arcoblue'}>
                  {school.name}
                </Tag>
              ))}
            </div>
          </div>
        );
      },
    },
    {
      title: '最近更新',
      dataIndex: 'updatedAt',
      width: 156,
      render: value => <span className="ops-secondary">{value}</span>,
    },
    {
      title: '操作',
      dataIndex: 'actions',
      width: 240,
      render: (_, record) => (
        <div className="ops-actions">
          {record.isDefault ? (
            <Button type="text" size="small" onClick={() => setActiveTab('modules')}>
              去配置底座与样式
            </Button>
          ) : (
            <>
              <Button
                type="text"
                size="small"
                onClick={() => {
                  setEditingProfile(JSON.parse(JSON.stringify(record)));
                  setEditingProfileModuleKey(null);
                }}
              >
                配置提示词与样式
              </Button>
              <Button type="text" size="small" onClick={() => openAssignModal(record.id)}>
                引用学校
              </Button>
              <Button type="text" size="small" status="danger" onClick={() => handleDeleteProfile(record)}>
                删除
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const skippedSections = compiledPlan.sectionStatuses.filter(item => item.kind === 'section' && !item.included);
  const includedSections = compiledPlan.sectionStatuses.filter(item => item.kind === 'section' && item.included);
  const skippedDataSources = compiledPlan.dataSourceStatuses.filter(item => !item.included);
  const customProfileCount = profileStore.profiles.filter(item => !item.isDefault).length;
  const schoolsOnCustomProfiles = allSchools.filter(
    school => getSchoolAssignedProfile(profileStore, school.id).id !== GENERAL_PROMPT_PROFILE_ID,
  ).length;

  const resolvedThemeMeta = REPORT_THEME_OPTIONS.find(item => item.value === compiledPlan.resolvedReportTheme) ?? REPORT_THEME_OPTIONS[0];
  const resolvedCoverThemeMeta = REPORT_COVER_THEME_OPTIONS.find(item => item.value === compiledPlan.resolvedCoverTheme) ?? REPORT_COVER_THEME_OPTIONS[0];

  return (
    <>
      <Tabs
        className="ops-customer-tabs"
        activeTab={activeTab}
        onChange={key => setActiveTab(key as 'modules' | 'profiles' | 'preview')}
      >
        {/* Tab 1：期末报告提示词与样式配置（通用底座 / 输入 / 板块） */}
        <Tabs.TabPane key="modules" title="期末报告提示词与样式">
          <div className="operations-pc-list-content">
            <div className="ops-prompt-toolbar">
              <div className="ops-prompt-toolbar-meta">
                <Tag color="arcoblue">{savedTemplate.version}</Tag>
                <span className="ops-secondary">最近更新：{savedTemplate.updatedAt}</span>
                <span className="ops-secondary">
                  通用底座 {draft.baseModules.length} 块 · 输入 {draft.dataSourceModules.length} 项 · 板块 {draft.sectionModules.length + 1} 项
                </span>
                {isDirty && <Tag color="orangered">有未发布修改</Tag>}
              </div>
              <div className="ops-actions">
                <Button onClick={handleResetDefault}>恢复默认</Button>
                <Button type="primary" disabled={!isDirty} onClick={handlePublish}>发布新版本</Button>
              </div>
            </div>

            {/* 全局报告主题与封面配色 + 手机端真实实时预览 */}
            <div className="ops-theme-studio" aria-label="期末报告全局视觉主题配置">
              <div className="ops-theme-studio-controls">
                <div className="ops-theme-block">
                  <span className="ops-field-label">报告主题色</span>
                  <span className="ops-theme-block-desc">控制手机端分类竖条、总评顶线、列表渐变序号与高亮角标的整体色调。</span>
                  <div className="ops-prompt-theme-group">
                    {REPORT_THEME_OPTIONS.map(theme => (
                      <button
                        key={theme.value}
                        type="button"
                        className={`ops-prompt-theme-chip${draft.reportTheme === theme.value ? ' is-active' : ''}`}
                        onClick={() => setDraft(prev => ({ ...prev, reportTheme: theme.value }))}
                      >
                        <span className="ops-prompt-theme-dot" style={{ background: theme.primary }} />
                        <span>{theme.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ops-theme-block">
                  <span className="ops-field-label">封面背景配色</span>
                  <span className="ops-theme-block-desc">决定封面底色与光晕；封面插画默认按学生年级与性别自动匹配并保留素养标签。</span>
                  <div className="ops-prompt-theme-group">
                    {REPORT_COVER_THEME_OPTIONS.map(cover => (
                      <button
                        key={cover.value}
                        type="button"
                        className={`ops-prompt-theme-chip${draft.coverTheme === cover.value ? ' is-active' : ''}`}
                        onClick={() => setDraft(prev => ({ ...prev, coverTheme: cover.value }))}
                      >
                        <span className="ops-prompt-theme-dot" style={{ background: cover.swatch }} />
                        <span>{cover.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <TermReportThemePhonePreview
                reportTheme={draft.reportTheme}
                coverTheme={draft.coverTheme}
                compact
              />
            </div>

            <div className="ops-prompt-workbench">
              <aside className="ops-prompt-sidebar" aria-label="期末报告提示词三段式结构">
                {/* 1. 通用底座 */}
                <div className="ops-prompt-group">
                  <div className="ops-prompt-group-title">通用底座</div>
                  {draft.baseModules.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className={`ops-prompt-item${selected.kind === 'base' && selected.id === item.id ? ' is-active' : ''}`}
                      onClick={() => setSelected({ kind: 'base', id: item.id })}
                    >
                      <span>{item.name}</span>
                      <Tag size="small" color="arcoblue">必跑</Tag>
                    </button>
                  ))}
                </div>

                {/* 2. 输入 */}
                <div className="ops-prompt-group">
                  <div className="ops-prompt-group-title">输入</div>
                  {draft.dataSourceModules.map(item => (
                    <button
                      key={item.sourceId}
                      type="button"
                      className={`ops-prompt-item${selected.kind === 'dataSource' && selected.id === item.sourceId ? ' is-active' : ''}`}
                      onClick={() => setSelected({ kind: 'dataSource', id: item.sourceId })}
                    >
                      <span className="ops-prompt-item-order">{String(item.order).padStart(2, '0')}</span>
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>

                {/* 3. 板块（包含全部报告板块与按科触发的学科明细报告） */}
                <div className="ops-prompt-group">
                  <div className="ops-prompt-group-head">
                    <span className="ops-prompt-group-title">板块</span>
                    <Button
                      type="text"
                      size="mini"
                      icon={<Plus size={13} />}
                      onClick={() => setNewSectionOpen(true)}
                    >
                      新增板块
                    </Button>
                  </div>
                  {draft.sectionModules.map(item => (
                    <button
                      key={item.sectionId}
                      type="button"
                      className={`ops-prompt-item${selected.kind === 'section' && selected.id === item.sectionId ? ' is-active' : ''}`}
                      onClick={() => setSelected({ kind: 'section', id: item.sectionId })}
                    >
                      <span>{item.name}</span>
                      <Tag size="small" color={item.availability === 'specific' ? 'gold' : 'gray'}>
                        {item.availability === 'specific' ? '专属' : '通用'}
                      </Tag>
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`ops-prompt-item${selected.kind === 'subjectDetail' ? ' is-active' : ''}`}
                    onClick={() => setSelected({ kind: 'subjectDetail', id: 'subjectDetailedReport' })}
                  >
                    <span>{draft.subjectDetailModule.name}</span>
                    <Tag size="small" color="orangered">按科触发</Tag>
                  </button>
                  <div className="ops-prompt-readonly-note">
                    五育发展画像由统计数据直出，无需模型生成。
                  </div>
                </div>
              </aside>

              <section className="ops-prompt-editor" aria-label="提示词与样式编辑">
                <div className="ops-prompt-editor-head">
                  <div>
                    <div className="ops-prompt-editor-title">
                      <h2>{activeModuleMeta.title}</h2>
                      <Tag size="small" color={activeModuleMeta.badgeColor}>{activeModuleMeta.badge}</Tag>
                    </div>
                    <p className="ops-secondary ops-prompt-editor-summary">{activeModuleMeta.summary}</p>
                  </div>
                  {selectedSectionModule && !selectedSectionModule.isBuiltin && (
                    <Button
                      type="text"
                      status="danger"
                      size="small"
                      icon={<Trash2 size={14} />}
                      onClick={() => handleDeleteCustomSection(selectedSectionModule)}
                    >
                      删除板块
                    </Button>
                  )}
                </div>

                {selectedSectionModule && (
                  <div className="ops-section-visual-panel">
                    <div className="ops-section-visual-form">
                      <SectionVisualStyleFields
                        visual={selectedSectionModule}
                        category={selectedSectionModule.category}
                        onChangeCategory={category => updateSelectedSectionMeta({ category })}
                        onChangeVisual={patch => updateSelectedSectionMeta(patch)}
                      />

                      <div className="ops-field-item">
                        <span className="ops-field-label">开放范围</span>
                        <div className="ops-availability-row">
                          <Radio.Group
                            type="button"
                            size="small"
                            value={selectedSectionModule.availability}
                            onChange={val => updateSelectedSectionMeta({ availability: val as ReportSectionAvailability })}
                          >
                            <Radio value="all">通用板块（所有学校可选）</Radio>
                            <Radio value="specific">专属板块（仅指定学校可见）</Radio>
                          </Radio.Group>
                        </div>
                        {selectedSectionModule.availability === 'specific' && (
                          <Select
                            mode="multiple"
                            size="small"
                            placeholder="请选择可见的合作学校"
                            value={selectedSectionModule.allowedSchoolIds ?? []}
                            onChange={vals => updateSelectedSectionMeta({ allowedSchoolIds: vals as string[] })}
                            options={schoolOptions}
                            style={{ marginTop: 8 }}
                          />
                        )}
                      </div>
                    </div>

                    <div className="ops-section-visual-preview">
                      <div className="ops-field-label">手机端效果预览（实时联动主题与版式）</div>
                      <ReportCardMiniPreview
                        title={selectedSectionModule.name}
                        category={selectedSectionModule.category}
                        reportTheme={draft.reportTheme}
                        cardSurface={selectedSectionModule.cardSurface}
                        accentTone={selectedSectionModule.accentTone}
                        contentLayout={selectedSectionModule.contentLayout}
                        listMarkerStyle={selectedSectionModule.listMarkerStyle}
                        headerBadge={selectedSectionModule.headerBadge}
                      />
                    </div>
                  </div>
                )}

                {(activeModuleMeta.variableKey || activeModuleMeta.outputFields) && (
                  <div className="ops-prompt-bindings">
                    {activeModuleMeta.variableKey && (
                      <div className="ops-prompt-binding-item">
                        <span className="ops-secondary">注入变量：</span>
                        <code className="ops-code-pill">{activeModuleMeta.variableKey}</code>
                      </div>
                    )}
                    {activeModuleMeta.outputFields && (
                      <div className="ops-prompt-binding-item">
                        <span className="ops-secondary">绑定输出字段（结构化数据字段）：</span>
                        {activeModuleMeta.outputFields.map(field => (
                          <code key={field} className="ops-code-pill">{field}</code>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <Input.TextArea
                  value={activeModuleMeta.content}
                  onChange={updateSelectedContent}
                  autoSize={{ minRows: 8, maxRows: 18 }}
                  className="ops-prompt-textarea"
                  aria-label={`${activeModuleMeta.title}提示词内容`}
                />

                {activeModuleMeta.schema && (
                  <div className="ops-prompt-schema-box">
                    <div className="ops-prompt-schema-title">
                      对应输出结构片段（系统按所选内部版式自动注入 JSON 协议）
                    </div>
                    <pre className="ops-code-block">{JSON.stringify(activeModuleMeta.schema, null, 2)}</pre>
                  </div>
                )}
              </section>
            </div>
          </div>
        </Tabs.TabPane>

        {/* Tab 2：模版库（通用模版 + 学校/集团专属模版，支持提示词与样式覆写） */}
        <Tabs.TabPane key="profiles" title={`模版库（${profileStore.profiles.length}）`}>
          <div className="operations-pc-list-content">
            <div className="ops-prompt-toolbar">
              <div className="ops-prompt-toolbar-meta">
                <span>
                  共 <strong>{profileStore.profiles.length}</strong> 套模版（1 套通用 + <strong>{customProfileCount}</strong> 套专属）
                </span>
                <span className="ops-secondary">
                  当前共 <strong>{schoolsOnCustomProfiles} / {allSchools.length}</strong> 所学校引用专属模版，其余默认引用通用模版
                </span>
              </div>
              <Button type="primary" icon={<Plus size={14} />} onClick={() => setCreateProfileOpen(true)}>
                新建专属模版
              </Button>
            </div>

            <Alert
              type="info"
              content="「通用底座」全校强制生效。专属模版既可自定义单个板块的提示词，也可覆写报告主题色、封面配色与板块卡片样式；未覆写的板块自动继承通用版本。"
              style={{ marginBottom: 16 }}
            />

            <Table
              rowKey="id"
              columns={profileColumns}
              data={profileStore.profiles}
              pagination={false}
              border={false}
            />
          </div>
        </Tabs.TabPane>

        {/* Tab 3：动态拼装预览（同时预览拼装提示词与最终手机端样式） */}
        <Tabs.TabPane key="preview" title="动态拼装预览">
          <div className="operations-pc-list-content">
            <div className="ops-prompt-preview-grid">
              <aside className="ops-prompt-sim-panel" aria-label="模拟学校期末报告配置">
                <div className="ops-prompt-sim-section">
                  <div className="ops-prompt-sim-label">选择合作学校（带出模版与可见板块）</div>
                  <Select
                    value={simSchoolId}
                    onChange={value => handleSelectSimSchool(String(value))}
                    options={allSchools.map(school => {
                      const assigned = getSchoolAssignedProfile(profileStore, school.id);
                      return {
                        value: school.id,
                        label: `${school.name}（${assigned.isDefault ? '通用模版' : assigned.name}）`,
                      };
                    })}
                    style={{ width: '100%' }}
                    aria-label="选择模拟学校配置"
                  />
                </div>

                <div className="ops-prompt-sim-section">
                  <div className="ops-prompt-sim-label">
                    <span>模拟套用模版</span>
                    <Tag size="small" color={activeSimProfile.isDefault ? 'gray' : 'gold'}>
                      {activeSimProfile.isDefault ? '通用' : '专属'}
                    </Tag>
                  </div>
                  <Select
                    value={activeSimProfile.id}
                    onChange={value => setSimProfileOverrideId(String(value))}
                    options={profileStore.profiles.map(item => ({ label: item.name, value: item.id }))}
                    style={{ width: '100%' }}
                    aria-label="选择模拟模版"
                  />
                </div>

                <div className="ops-prompt-sim-section">
                  <div className="ops-prompt-sim-label">
                    <span>输入数据源开关</span>
                    <span className="ops-secondary">{compiledPlan.includedDataSourceCount} / 7</span>
                  </div>
                  <div className="ops-prompt-sim-list">
                    {simConfig.dataSources.map(source => (
                      <div key={source.id} className="ops-prompt-sim-row">
                        <span>{String(source.order).padStart(2, '0')} {source.name}</span>
                        <Switch
                          size="small"
                          checked={source.enabled}
                          onChange={() => handleToggleSimDataSource(source.id)}
                          aria-label={`模拟切换数据源${source.name}`}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="ops-prompt-sim-section">
                  <div className="ops-prompt-sim-label">
                    <span>本校可见报告板块</span>
                    <span className="ops-secondary">模型跑 {compiledPlan.includedAiSectionCount} 块</span>
                  </div>
                  <div className="ops-prompt-sim-list">
                    {simConfig.sections.filter(section => section.id !== 'fiveEducationRadar').map(section => {
                      const isSubject = section.id === SUBJECT_SCORES_SECTION_ID;
                      const blocked = isSubject && !simScoresEnabled;
                      return (
                        <div key={section.id} className="ops-prompt-sim-block">
                          <div className="ops-prompt-sim-row">
                            <span className={blocked ? 'ops-secondary' : undefined}>{section.name}</span>
                            <Switch
                              size="small"
                              checked={section.enabled}
                              disabled={blocked}
                              onChange={() => handleToggleSimSection(section.id)}
                              aria-label={`模拟切换板块${section.name}`}
                            />
                          </div>
                          {isSubject && section.enabled && (
                            <div className="ops-prompt-sim-sub">
                              <Radio.Group
                                size="small"
                                type="button"
                                value={simConfig.subjectDisplayMode}
                                onChange={value => handleChangeSimSubjectMode(String(value) as SubjectGradeDisplayMode)}
                              >
                                <Radio value="score_only">仅展示分数</Radio>
                                <Radio value="detailed_report">含学科明细报告</Radio>
                              </Radio.Group>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {draft.sectionModules
                      .filter(item => !item.isBuiltin && isSectionAvailableForSchool(item, simSchoolId))
                      .map(item => (
                        <div key={item.sectionId} className="ops-prompt-sim-row">
                          <span>{item.name}</span>
                          <Tag size="small" color="gold">本校专属已自动注入</Tag>
                        </div>
                      ))}
                  </div>
                </div>
              </aside>

              <section className="ops-prompt-compiled-panel" aria-label="实时拼装结果">
                <div className="ops-prompt-summary-strip">
                  <div className="ops-prompt-summary-card">
                    <div className="ops-secondary">生效模版与视觉主题</div>
                    <div className="ops-prompt-summary-value">
                      {activeSimProfile.name}
                      <Tag size="small" color="green" style={{ marginLeft: 8 }}>{resolvedThemeMeta.label}</Tag>
                      <Tag size="small" color="arcoblue" style={{ marginLeft: 4 }}>封面：{resolvedCoverThemeMeta.label}</Tag>
                    </div>
                  </div>
                  <div className="ops-prompt-summary-card">
                    <div className="ops-secondary">拼装状态（通用底座 + 输入 + 板块）</div>
                    <div className="ops-prompt-summary-value">
                      {compiledPlan.overallEnabled
                        ? `输入 ${compiledPlan.includedDataSourceCount} 项 · 板块 ${compiledPlan.includedAiSectionCount} 块`
                        : '主任务已跳过'}
                      {' · '}
                      {compiledPlan.subjectDetailExecution.enabled
                        ? <Tag size="small" color="green">学科明细触发</Tag>
                        : <Tag size="small" color="gray">学科明细跳过</Tag>}
                    </div>
                  </div>
                </div>

                {(skippedSections.length > 0 || skippedDataSources.length > 0 || !compiledPlan.subjectDetailExecution.enabled) && (
                  <div className="ops-prompt-skipped-box">
                    <div className="ops-prompt-schema-title">本次自动跳过（不拼入提示词、不要求输出）</div>
                    <div className="ops-prompt-skipped-tags">
                      {skippedSections.map(item => (
                        <Tag key={item.id} color="gray">
                          板块：{item.name}（剔除 {item.outputFields?.join('、')}）
                        </Tag>
                      ))}
                      {!compiledPlan.subjectDetailExecution.enabled && (
                        <Tag color="gray">板块子任务：学科明细报告（不调用模型）</Tag>
                      )}
                      {skippedDataSources.map(item => (
                        <Tag key={item.id} color="gray">输入：{item.name}</Tag>
                      ))}
                    </div>
                  </div>
                )}

                <div className="ops-prompt-compiled-tabs">
                  <Radio.Group
                    type="button"
                    size="small"
                    value={previewPromptTab}
                    onChange={value => setPreviewPromptTab(String(value) as 'visual' | 'overall' | 'subjectDetail')}
                  >
                    <Radio value="visual">已启用板块样式预览（{includedSections.length}）</Radio>
                    <Radio value="overall">拼接提示词（通用底座 + 输入 + 板块）</Radio>
                    <Radio value="subjectDetail">
                      学科明细子提示词（{compiledPlan.subjectDetailExecution.enabled ? '已启用' : '已跳过'}）
                    </Radio>
                  </Radio.Group>

                  {previewPromptTab === 'visual' ? (
                    <div className="ops-preview-stage-split">
                      <TermReportThemePhonePreview
                        reportTheme={compiledPlan.resolvedReportTheme}
                        coverTheme={compiledPlan.resolvedCoverTheme}
                      />
                      {includedSections.length > 0 ? (
                        <div className="ops-prompt-visual-gallery">
                          {includedSections.map(status => {
                            const visual = status.resolvedVisual;
                            if (!visual) return null;
                            return (
                              <ReportCardMiniPreview
                                key={status.id}
                                title={status.name}
                                category={status.category ?? 'guidance'}
                                reportTheme={compiledPlan.resolvedReportTheme}
                                cardSurface={visual.cardSurface}
                                accentTone={visual.accentTone}
                                contentLayout={visual.contentLayout}
                                listMarkerStyle={visual.listMarkerStyle}
                                headerBadge={visual.headerBadge}
                              />
                            );
                          })}
                        </div>
                      ) : (
                        <Alert type="info" content="当前所有板块均已关闭，无可展示卡片。" />
                      )}
                    </div>
                  ) : previewPromptTab === 'overall' ? (
                    compiledPlan.overallPrompt ? (
                      <>
                        <div className="ops-prompt-schema-box">
                          <div className="ops-prompt-schema-title">
                            裁剪后 JSON 输出结构（仅含 {compiledPlan.overallOutputFieldKeys.length} 个已开字段）
                          </div>
                          <pre className="ops-code-block">{JSON.stringify(compiledPlan.overallOutputSchema, null, 2)}</pre>
                        </div>
                        <pre className="ops-code-block ops-code-block-tall">{compiledPlan.overallPrompt}</pre>
                      </>
                    ) : (
                      <Alert type="info" content="整体报告主任务已跳过，无提示词输出。" />
                    )
                  ) : compiledPlan.subjectDetailExecution.enabled && compiledPlan.subjectDetailExecution.prompt ? (
                    <pre className="ops-code-block ops-code-block-tall">{compiledPlan.subjectDetailExecution.prompt}</pre>
                  ) : (
                    <Alert
                      type="warning"
                      content={compiledPlan.subjectDetailExecution.skipReason || '学科明细报告未开启，不触发模型调用。'}
                    />
                  )}
                </div>
              </section>
            </div>
          </div>
        </Tabs.TabPane>
      </Tabs>

      {/* 新增板块弹窗 */}
      <Modal
        visible={newSectionOpen}
        title="新增报告板块（提示词与卡片样式一次配置）"
        className="operations-pc-overlay"
        style={{ width: 820, maxWidth: '94vw' }}
        okText="添加到板块库"
        cancelText="取消"
        onOk={handleCreateSection}
        onCancel={() => setNewSectionOpen(false)}
      >
        <div className="ops-new-section-modal">
          <div className="ops-new-section-fields">
            <div className="ops-section-visual-grid">
              <div className="ops-field-item">
                <span className="ops-field-label">板块名称 *</span>
                <Input
                  size="small"
                  placeholder="例如：寒假阅读推荐"
                  value={newSectionDraft.name}
                  onChange={val => setNewSectionDraft(prev => ({ ...prev, name: val }))}
                />
              </div>
              <div className="ops-field-item">
                <span className="ops-field-label">输出字段名（英文） *</span>
                <Input
                  size="small"
                  placeholder="例如：winterReadingList"
                  value={newSectionDraft.fieldKey}
                  onChange={val => setNewSectionDraft(prev => ({ ...prev, fieldKey: val }))}
                />
              </div>
            </div>
            <SectionVisualStyleFields
              visual={newSectionDraft}
              category={newSectionDraft.category}
              onChangeCategory={category => setNewSectionDraft(prev => ({ ...prev, category }))}
              onChangeVisual={patch => setNewSectionDraft(prev => ({
                ...prev,
                ...patch,
                accentTone: patch.accentTone ?? prev.accentTone,
                listMarkerStyle: patch.listMarkerStyle ?? prev.listMarkerStyle,
                headerBadge: patch.headerBadge ?? prev.headerBadge,
              }))}
            />

            <div className="ops-field-item">
              <span className="ops-field-label">开放范围</span>
              <Radio.Group
                type="button"
                size="small"
                value={newSectionDraft.availability}
                onChange={val => setNewSectionDraft(prev => ({ ...prev, availability: val as ReportSectionAvailability }))}
              >
                <Radio value="all">通用板块（所有学校可选）</Radio>
                <Radio value="specific">专属板块（仅指定学校可见）</Radio>
              </Radio.Group>
              {newSectionDraft.availability === 'specific' && (
                <Select
                  mode="multiple"
                  size="small"
                  placeholder="请选择可见的合作学校"
                  value={newSectionDraft.allowedSchoolIds}
                  onChange={vals => setNewSectionDraft(prev => ({ ...prev, allowedSchoolIds: vals as string[] }))}
                  options={schoolOptions}
                  style={{ marginTop: 8 }}
                />
              )}
            </div>

            <div className="ops-field-item">
              <span className="ops-field-label">板块业务提示词（结构化 JSON 由系统自动注入）</span>
              <Input.TextArea
                placeholder="例如：结合本学期学习记录，为孩子推荐 2～3 本适龄书籍及亲子共读切入点。"
                autoSize={{ minRows: 3, maxRows: 6 }}
                value={newSectionDraft.content}
                onChange={val => setNewSectionDraft(prev => ({ ...prev, content: val }))}
              />
            </div>
          </div>

          <div className="ops-new-section-preview">
            <div className="ops-field-label">手机端实时样式预览</div>
            <ReportCardMiniPreview
              title={newSectionDraft.name || '新板块预览'}
              category={newSectionDraft.category}
              reportTheme={draft.reportTheme}
              cardSurface={newSectionDraft.cardSurface}
              accentTone={newSectionDraft.accentTone}
              contentLayout={newSectionDraft.contentLayout}
              listMarkerStyle={newSectionDraft.listMarkerStyle}
              headerBadge={newSectionDraft.headerBadge}
            />
          </div>
        </div>
      </Modal>

      {/* 新建专属模版弹窗 */}
      <Modal
        visible={createProfileOpen}
        title="新建学校 / 集团专属模版"
        className="operations-pc-overlay"
        okText="创建并配置提示词与样式"
        cancelText="取消"
        onOk={handleCreateProfile}
        onCancel={() => setCreateProfileOpen(false)}
      >
        <div className="ops-modal-form">
          <div className="ops-field-item">
            <span className="ops-field-label">模版名称 *</span>
            <Input
              placeholder="例如：云川中学专属模版 / 某教育集团模版"
              value={newProfileName}
              onChange={setNewProfileName}
            />
          </div>
          <div className="ops-field-item">
            <span className="ops-field-label">模版说明</span>
            <Input.TextArea
              placeholder="简述该模版相对通用模版的定制侧重点"
              autoSize={{ minRows: 2, maxRows: 4 }}
              value={newProfileDesc}
              onChange={setNewProfileDesc}
            />
          </div>
          <div className="ops-field-item">
            <span className="ops-field-label">立即绑定引用学校（可多选，稍后也可随时调整）</span>
            <Select
              mode="multiple"
              placeholder="选择引用此模版的学校"
              value={newProfileSchools}
              onChange={vals => setNewProfileSchools(vals as string[])}
              options={schoolOptions}
            />
          </div>
        </div>
      </Modal>

      {/* 专属模版编辑抽屉（支持主题样式覆写 + 按板块自定义提示词与卡片样式） */}
      {editingProfile && (
        <Drawer
          visible
          width="min(840px, 94vw)"
          className="operations-pc-overlay"
          title={`配置专属模版 · ${editingProfile.name}`}
          onCancel={() => setEditingProfile(null)}
          footer={(
            <div className="ops-drawer-footer">
              <span className="ops-drawer-footer-status">
                已自定义 {countProfileOverrides(editingProfile)} 项内容或样式，其余自动继承通用版本 {savedTemplate.version}
              </span>
              <div className="ops-actions">
                <Button onClick={() => setEditingProfile(null)}>取消</Button>
                <Button type="primary" onClick={handleSaveEditingProfile}>保存模版</Button>
              </div>
            </div>
          )}
        >
          <div className="ops-prompt-drawer">
            <div className="ops-theme-studio">
              <div className="ops-theme-studio-controls">
                <div className="ops-section-visual-grid">
                  <div className="ops-field-item">
                    <span className="ops-field-label">模版名称</span>
                    <Input
                      size="small"
                      value={editingProfile.name}
                      onChange={val => setEditingProfile(prev => (prev ? { ...prev, name: val } : prev))}
                    />
                  </div>
                  <div className="ops-field-item">
                    <span className="ops-field-label">模版说明</span>
                    <Input
                      size="small"
                      value={editingProfile.description}
                      onChange={val => setEditingProfile(prev => (prev ? { ...prev, description: val } : prev))}
                    />
                  </div>
                  <div className="ops-field-item">
                    <span className="ops-field-label">专属报告主题色（留空则继承通用）</span>
                    <Select
                      size="small"
                      allowClear
                      placeholder={`继承通用（${REPORT_THEME_OPTIONS.find(t => t.value === draft.reportTheme)?.label ?? '晨光晴金'}）`}
                      value={editingProfile.overrides.reportTheme}
                      onChange={val => setEditingProfile(prev => (prev ? {
                        ...prev,
                        overrides: { ...prev.overrides, reportTheme: val as ReportThemePreset | undefined },
                      } : prev))}
                      options={REPORT_THEME_OPTIONS.map(t => ({ label: t.label, value: t.value }))}
                    />
                  </div>
                  <div className="ops-field-item">
                    <span className="ops-field-label">专属封面背景配色（留空则继承通用）</span>
                    <Select
                      size="small"
                      allowClear
                      placeholder={`继承通用（${REPORT_COVER_THEME_OPTIONS.find(c => c.value === draft.coverTheme)?.label ?? '随学生性别'}）`}
                      value={editingProfile.overrides.coverTheme}
                      onChange={val => setEditingProfile(prev => (prev ? {
                        ...prev,
                        overrides: { ...prev.overrides, coverTheme: val as ReportCoverThemePreset | undefined },
                      } : prev))}
                      options={REPORT_COVER_THEME_OPTIONS.map(c => ({ label: c.label, value: c.value }))}
                    />
                  </div>
                </div>
              </div>
              <TermReportThemePhonePreview
                reportTheme={editingProfile.overrides.reportTheme ?? draft.reportTheme}
                coverTheme={editingProfile.overrides.coverTheme ?? draft.coverTheme}
                compact
              />
            </div>

            <Alert
              type="info"
              content="「通用底座」全校统一强制生效；下方可针对任意板块分别覆写提示词与卡片样式，未自定义项自动跟随通用版本。"
            />

            <section className="ops-tier-section">
              <h3 className="ops-tier-heading">板块提示词与卡片样式（默认继承通用版本）</h3>
              <div className="ops-feature-list">
                {draft.sectionModules.map(mod => {
                  const key = `section:${mod.sectionId}`;
                  const customVal = editingProfile.overrides.sections?.[mod.sectionId];
                  const styleOverride = editingProfile.overrides.sectionStyles?.[mod.sectionId];
                  const hasCustomText = customVal !== undefined;
                  const hasCustomStyle = Boolean(styleOverride && Object.keys(styleOverride).length > 0);
                  const isEditing = editingProfileModuleKey === key;
                  const effectiveVisual = resolveEffectiveSectionVisualStyle(mod, styleOverride);
                  const effectiveTheme = editingProfile.overrides.reportTheme ?? draft.reportTheme;

                  return (
                    <div key={mod.sectionId} className={`ops-feature-row${hasCustomText || hasCustomStyle ? ' is-enabled' : ''}`}>
                      <div className="ops-feature-row-head">
                        <div className="ops-feature-row-title-group">
                          <span className="ops-feature-row-title">{mod.name}</span>
                          {hasCustomText && <Tag size="small" color="arcoblue">定制提示词</Tag>}
                          {hasCustomStyle && <Tag size="small" color="gold">定制样式</Tag>}
                          {!hasCustomText && !hasCustomStyle && (
                            <Tag size="small" color="gray">继承通用 {savedTemplate.version}</Tag>
                          )}
                        </div>
                        <div className="ops-actions">
                          {(hasCustomText || hasCustomStyle) && (
                            <Button
                              type="text"
                              size="small"
                              onClick={() => {
                                setEditingProfile(prev => {
                                  if (!prev) return prev;
                                  const nextSections = { ...(prev.overrides.sections ?? {}) };
                                  const nextStyles = { ...(prev.overrides.sectionStyles ?? {}) };
                                  delete nextSections[mod.sectionId];
                                  delete nextStyles[mod.sectionId];
                                  return {
                                    ...prev,
                                    overrides: { ...prev.overrides, sections: nextSections, sectionStyles: nextStyles },
                                  };
                                });
                                if (isEditing) setEditingProfileModuleKey(null);
                              }}
                            >
                              全部恢复继承
                            </Button>
                          )}
                          <Button
                            type="text"
                            size="small"
                            onClick={() => setEditingProfileModuleKey(isEditing ? null : key)}
                          >
                            {isEditing ? '收起' : '配置提示词与样式'}
                          </Button>
                        </div>
                      </div>
                      {isEditing && (
                        <div className="ops-feature-subconfig" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                          <div className="ops-section-visual-panel">
                            <div className="ops-section-visual-form">
                              <SectionVisualStyleFields
                                visual={effectiveVisual}
                                lockLayout={Boolean(mod.isBuiltin)}
                                onChangeVisual={patch => updateEditingProfileSectionStyle(mod, patch)}
                              />
                            </div>
                            <div className="ops-section-visual-preview">
                              <ReportCardMiniPreview
                                title={mod.name}
                                category={mod.category}
                                reportTheme={effectiveTheme}
                                cardSurface={effectiveVisual.cardSurface}
                                accentTone={effectiveVisual.accentTone}
                                contentLayout={effectiveVisual.contentLayout}
                                listMarkerStyle={effectiveVisual.listMarkerStyle}
                                headerBadge={effectiveVisual.headerBadge}
                              />
                            </div>
                          </div>

                          <div className="ops-field-item">
                            <span className="ops-field-label">专属提示词正文（留空或点恢复继承则沿用通用正文）</span>
                            <Input.TextArea
                              value={customVal ?? mod.content}
                              onChange={val => setEditingProfile(prev => (prev ? {
                                ...prev,
                                overrides: {
                                  ...prev.overrides,
                                  sections: { ...(prev.overrides.sections ?? {}), [mod.sectionId]: val },
                                },
                              } : prev))}
                              autoSize={{ minRows: 4, maxRows: 10 }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* 学科明细报告（归属板块组末项） */}
                {(() => {
                  const customVal = editingProfile.overrides.subjectDetail;
                  const hasCustom = customVal !== undefined;
                  const isEditing = editingProfileModuleKey === 'subjectDetail';
                  return (
                    <div className={`ops-feature-row${hasCustom ? ' is-enabled' : ''}`}>
                      <div className="ops-feature-row-head">
                        <div className="ops-feature-row-title-group">
                          <span className="ops-feature-row-title">{draft.subjectDetailModule.name}</span>
                          <Tag size="small" color="orangered">按科触发</Tag>
                          <Tag size="small" color={hasCustom ? 'arcoblue' : 'gray'}>
                            {hasCustom ? '定制提示词' : `继承通用 ${savedTemplate.version}`}
                          </Tag>
                        </div>
                        <div className="ops-actions">
                          {hasCustom && (
                            <Button
                              type="text"
                              size="small"
                              onClick={() => {
                                setEditingProfile(prev => (prev ? {
                                  ...prev,
                                  overrides: { ...prev.overrides, subjectDetail: undefined },
                                } : prev));
                                if (isEditing) setEditingProfileModuleKey(null);
                              }}
                            >
                              恢复继承
                            </Button>
                          )}
                          <Button
                            type="text"
                            size="small"
                            onClick={() => {
                              if (!hasCustom) {
                                setEditingProfile(prev => (prev ? {
                                  ...prev,
                                  overrides: { ...prev.overrides, subjectDetail: draft.subjectDetailModule.content },
                                } : prev));
                              }
                              setEditingProfileModuleKey(isEditing ? null : 'subjectDetail');
                            }}
                          >
                            {isEditing ? '收起' : hasCustom ? '编辑自定义' : '自定义提示词'}
                          </Button>
                        </div>
                      </div>
                      {isEditing && (
                        <div className="ops-feature-subconfig">
                          <Input.TextArea
                            value={customVal ?? draft.subjectDetailModule.content}
                            onChange={val => setEditingProfile(prev => (prev ? {
                              ...prev,
                              overrides: { ...prev.overrides, subjectDetail: val },
                            } : prev))}
                            autoSize={{ minRows: 5, maxRows: 12 }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </section>
          </div>
        </Drawer>
      )}

      {/* 管理引用学校弹窗 */}
      <Modal
        visible={Boolean(assignModalProfileId)}
        title={`管理引用学校 · ${profileStore.profiles.find(item => item.id === assignModalProfileId)?.name ?? ''}`}
        className="operations-pc-overlay"
        okText="保存引用关系"
        cancelText="取消"
        onOk={handleSaveAssignSchools}
        onCancel={() => setAssignModalProfileId(null)}
      >
        <div className="ops-modal-form">
          <p className="ops-secondary" style={{ margin: 0 }}>
            勾选需要使用本模版的学校；取消勾选的学校将自动切回「通用模版（平台默认）」。若所选学校原属其他专属模版，保存后将自动切换至本模版。
          </p>
          <Select
            mode="multiple"
            placeholder="请选择引用本模版的学校"
            value={assignSchoolIds}
            onChange={vals => setAssignSchoolIds(vals as string[])}
            options={schoolOptions}
          />
        </div>
      </Modal>
    </>
  );
}
