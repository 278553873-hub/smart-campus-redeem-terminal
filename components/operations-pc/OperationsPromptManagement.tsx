import React, { useMemo, useState } from 'react';
import {
  Alert, Button, Drawer, Input, Message, Modal, Radio, Select, Switch, Table, Tabs, Tag,
  type TableColumnProps,
} from '@arco-design/web-react';
import { Plus, Trash2 } from 'lucide-react';
import { createOperationsCustomers } from './operationsCustomers';
import GenericDomainPromptWorkbench from './GenericDomainPromptWorkbench';
import {
  createDefaultGenericPromptDomainStore,
  PROMPT_DOMAINS,
  readGenericPromptDomainStore,
  saveGenericPromptDomainStore,
  type GenericDomainPromptState,
  type GenericPromptDomainId,
  type GenericPromptDomainStore,
  type PromptDomainId,
} from './operationsPromptDomains';
import ReportCardMiniPreview from './ReportCardMiniPreview';
import {
  ACCENT_TONE_OPTIONS,
  assignSchoolsToPromptProfile,
  buildSchemaFragmentForLayout,
  bumpPromptVersion,
  CARD_SURFACE_OPTIONS,
  compileTermReportPromptsForProfile,
  CONTENT_LAYOUT_OPTIONS,
  countProfileOverrides,
  createCustomSectionModule,
  createDefaultPromptProfileStore,
  createDefaultTermReportPromptTemplate,
  GENERAL_PROMPT_PROFILE_ID,
  getOperationsSchoolTermReportConfig,
  getSchoolAssignedProfile,
  isSectionAvailableForSchool,
  listSchoolsUsingProfile,
  readOperationsPromptProfileStore,
  readOperationsPromptTemplate,
  REPORT_CATEGORY_OPTIONS,
  saveOperationsPromptProfileStore,
  saveOperationsPromptTemplate,
  type OperationsPromptProfileStore,
  type PromptBaseModuleId,
  type PromptSectionModule,
  type PromptSectionModuleId,
  type ReportPromptProfile,
  type ReportSectionAccentTone,
  type ReportSectionAvailability,
  type ReportSectionCardSurface,
  type ReportSectionContentLayout,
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

  // 顶层业务场景切换（覆盖期末报告、月度报告、AI班主任助理、AI校长助理、学生评价分析、班级评价分析、学生初始画像）
  const [activeDomainId, setActiveDomainId] = useState<PromptDomainId>('term-report');
  const [genericDomains, setGenericDomains] = useState<GenericPromptDomainStore>(readGenericPromptDomainStore);

  const updateGenericDomainState = (domainId: GenericPromptDomainId, nextState: GenericDomainPromptState) => {
    setGenericDomains(current => {
      const nextStore: GenericPromptDomainStore = { ...current, [domainId]: nextState };
      saveGenericPromptDomainStore(nextStore);
      return nextStore;
    });
  };

  const resetGenericDomainState = (domainId: GenericPromptDomainId) => {
    const defaults = createDefaultGenericPromptDomainStore();
    updateGenericDomainState(domainId, defaults[domainId]);
  };

  // 1. 板块库与基础制度状态
  const [savedTemplate, setSavedTemplate] = useState<TermReportPromptTemplate>(readOperationsPromptTemplate);
  const [draft, setDraft] = useState<TermReportPromptTemplate>(() => JSON.parse(JSON.stringify(readOperationsPromptTemplate())));
  const [activeTab, setActiveTab] = useState<'modules' | 'profiles' | 'preview'>('modules');
  const [selected, setSelected] = useState<SelectedModuleRef>({ kind: 'section', id: 'overallEvaluation' });

  // 新增板块弹窗
  const [newSectionOpen, setNewSectionOpen] = useState(false);
  const [newSectionDraft, setNewSectionDraft] = useState<NewSectionDraft>(createEmptyNewSectionDraft);

  // 2. 提示词模版库（通用 / 学校专属）状态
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
  const [previewPromptTab, setPreviewPromptTab] = useState<'overall' | 'subjectDetail'>('overall');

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
        if (patch.availability === 'all') {
          next.allowedSchoolIds = undefined;
        }
        // 非内置板块切换版式时，同步刷新结构化 JSON 输出片段
        if (patch.contentLayout && !item.isBuiltin) {
          next.schemaFragment = buildSchemaFragmentForLayout(item.outputFieldKeys[0] ?? item.sectionId, patch.contentLayout);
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
    Message.success(`已发布报告板块库与通用提示词 ${next.version}`);
  };

  const handleResetDefault = () => {
    Modal.confirm({
      title: '恢复平台默认配置',
      content: '恢复后，板块库、通用提示词与模版库都将重置为平台内置标准内容，确定继续吗？',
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
        Message.success('已恢复平台默认板块库与提示词模版');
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
      description: newProfileDesc.trim() || '基于通用模版创建，未自定义的板块自动继承通用提示词。',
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
    const updated: ReportPromptProfile = {
      ...editingProfile,
      name: editingProfile.name.trim() || '未命名专属模版',
      updatedAt: formatNow(),
      overrides: {
        ...editingProfile.overrides,
        sections: cleanedSections,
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

  const activeModuleMeta = (() => {
    if (selected.kind === 'base') {
      const mod = draft.baseModules.find(item => item.id === selected.id)!;
      return {
        title: mod.name,
        summary: mod.summary,
        badge: '全局基础制度 · 所有模版强制生效',
        badgeColor: 'arcoblue' as const,
        content: mod.content,
        variableKey: undefined,
        outputFields: undefined as string[] | undefined,
        schema: undefined as Record<string, unknown> | undefined,
      };
    }
    if (selected.kind === 'dataSource') {
      const mod = draft.dataSourceModules.find(item => item.sourceId === selected.id)!;
      return {
        title: `${String(mod.order).padStart(2, '0')} ${mod.name}`,
        summary: mod.summary,
        badge: '按学校数据源开关注入',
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
      badge: '独立子任务 · 仅开启学科明细报告时触发',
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
      title: '相对通用模版差异',
      dataIndex: 'overrides',
      width: 190,
      render: (_, record) => {
        if (record.isDefault) {
          return <Tag size="small" color="green">平台公版基准（{savedTemplate.version}）</Tag>;
        }
        const count = countProfileOverrides(record);
        return count > 0
          ? <Tag size="small" color="arcoblue">自定义 {count} 个模块 · 其余继承</Tag>
          : <Tag size="small" color="gray">暂未自定义（全继承通用）</Tag>;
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
      width: 220,
      render: (_, record) => (
        <div className="ops-actions">
          {record.isDefault ? (
            <Button type="text" size="small" onClick={() => setActiveTab('modules')}>
              去板块库编辑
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
                配置提示词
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
  const skippedDataSources = compiledPlan.dataSourceStatuses.filter(item => !item.included);
  const customProfileCount = profileStore.profiles.filter(item => !item.isDefault).length;
  const schoolsOnCustomProfiles = allSchools.filter(
    school => getSchoolAssignedProfile(profileStore, school.id).id !== GENERAL_PROMPT_PROFILE_ID,
  ).length;
  const activeDomainMeta = PROMPT_DOMAINS.find(item => item.id === activeDomainId) ?? PROMPT_DOMAINS[0];

  const getDomainCustomProfileCount = (domainId: PromptDomainId): number => {
    if (domainId === 'term-report') return customProfileCount;
    return genericDomains[domainId].profiles.filter(item => !item.isDefault).length;
  };

  return (
    <>
      <div className="ops-prompt-domain-bar" role="tablist" aria-label="AI 提示词业务场景">
        {PROMPT_DOMAINS.map(domain => {
          const customCount = getDomainCustomProfileCount(domain.id);
          const isActive = activeDomainId === domain.id;
          return (
            <button
              key={domain.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`ops-prompt-domain-pill${isActive ? ' is-active' : ''}`}
              onClick={() => setActiveDomainId(domain.id)}
            >
              <span>{domain.name}</span>
              {customCount > 0 && (
                <span className="ops-prompt-domain-badge">{customCount} 专属</span>
              )}
            </button>
          );
        })}
      </div>

      {activeDomainId !== 'term-report' ? (
        <GenericDomainPromptWorkbench
          meta={activeDomainMeta}
          domainState={genericDomains[activeDomainId]}
          onChangeState={next => updateGenericDomainState(activeDomainId, next)}
          onResetDomain={() => resetGenericDomainState(activeDomainId)}
        />
      ) : (
      <Tabs
        className="ops-customer-tabs"
        activeTab={activeTab}
        onChange={key => setActiveTab(key as 'modules' | 'profiles' | 'preview')}
      >
        {/* Tab 1：板块库与基础制度 */}
        <Tabs.TabPane key="modules" title="板块库与基础制度">
          <div className="operations-pc-list-content">
            <div className="ops-prompt-toolbar">
              <div className="ops-prompt-toolbar-meta">
                <Tag color="arcoblue">{savedTemplate.version}</Tag>
                <span className="ops-secondary">最近更新：{savedTemplate.updatedAt}</span>
                <span className="ops-secondary">
                  基础制度 {draft.baseModules.length} 块 · 数据源 {draft.dataSourceModules.length} 块 · 板块库 {draft.sectionModules.length} 块
                </span>
                {isDirty && <Tag color="orangered">有未发布修改</Tag>}
              </div>
              <div className="ops-actions">
                <Button onClick={handleResetDefault}>恢复默认</Button>
                <Button type="primary" disabled={!isDirty} onClick={handlePublish}>发布新版本</Button>
              </div>
            </div>

            <div className="ops-prompt-workbench">
              <aside className="ops-prompt-sidebar" aria-label="提示词模块列表">
                <div className="ops-prompt-group">
                  <div className="ops-prompt-group-title">全局基础制度（所有模版强制生效）</div>
                  {draft.baseModules.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      className={`ops-prompt-item${selected.kind === 'base' && selected.id === item.id ? ' is-active' : ''}`}
                      onClick={() => setSelected({ kind: 'base', id: item.id })}
                    >
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>

                <div className="ops-prompt-group">
                  <div className="ops-prompt-group-title">数据源片段（按校开关注入）</div>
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

                <div className="ops-prompt-group">
                  <div className="ops-prompt-group-head">
                    <span className="ops-prompt-group-title">报告板块库（定义样式与开放范围）</span>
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
                  <div className="ops-prompt-readonly-note">
                    五育发展画像由系统统计数据直出，无需大模型生成。
                  </div>
                </div>

                <div className="ops-prompt-group">
                  <div className="ops-prompt-group-title">独立子提示词（按需触发）</div>
                  <button
                    type="button"
                    className={`ops-prompt-item${selected.kind === 'subjectDetail' ? ' is-active' : ''}`}
                    onClick={() => setSelected({ kind: 'subjectDetail', id: 'subjectDetailedReport' })}
                  >
                    <span>学科明细报告</span>
                    <Tag size="small" color="orangered">按科触发</Tag>
                  </button>
                </div>
              </aside>

              <section className="ops-prompt-editor" aria-label="提示词内容编辑">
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

                {/* 仅选中「报告板块」时展示：卡片外观三档表面 + 内部版式 + 2档开放范围 + 实时手机预览 */}
                {selectedSectionModule && (
                  <div className="ops-section-visual-panel">
                    <div className="ops-section-visual-form">
                      <div className="ops-section-visual-grid">
                        <div className="ops-field-item">
                          <span className="ops-field-label">归属分类</span>
                          <Select
                            size="small"
                            value={selectedSectionModule.category}
                            onChange={val => updateSelectedSectionMeta({ category: val as TermReportCategoryId })}
                            options={REPORT_CATEGORY_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
                          />
                        </div>

                        <div className="ops-field-item">
                          <span className="ops-field-label">卡片表面档位（统一纯白轻量化）</span>
                          <Select
                            size="small"
                            value={selectedSectionModule.cardSurface}
                            onChange={val => updateSelectedSectionMeta({ cardSurface: val as ReportSectionCardSurface })}
                            options={CARD_SURFACE_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
                          />
                        </div>

                        {selectedSectionModule.cardSurface === 'accent' && (
                          <div className="ops-field-item">
                            <span className="ops-field-label">左侧细竖线语义色</span>
                            <Select
                              size="small"
                              value={selectedSectionModule.accentTone ?? 'teal'}
                              onChange={val => updateSelectedSectionMeta({ accentTone: val as ReportSectionAccentTone })}
                              options={ACCENT_TONE_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
                            />
                          </div>
                        )}

                        <div className="ops-field-item">
                          <span className="ops-field-label">内部版式（自动绑定 JSON 输出结构）</span>
                          <Select
                            size="small"
                            value={selectedSectionModule.contentLayout}
                            disabled={selectedSectionModule.contentLayout === 'highlightMedia' || selectedSectionModule.contentLayout === 'scoreChart'}
                            onChange={val => updateSelectedSectionMeta({ contentLayout: val as ReportSectionContentLayout })}
                            options={CONTENT_LAYOUT_OPTIONS.filter(
                              item => item.aiConfigurable || item.value === selectedSectionModule.contentLayout,
                            ).map(item => ({ label: item.label, value: item.value }))}
                          />
                        </div>
                      </div>

                      <div className="ops-field-item">
                        <span className="ops-field-label">学校开放范围（测试环境验证后发布，生产仅分 2 档）</span>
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
                      <div className="ops-field-label">手机端效果预览（方案 A · 实时联动）</div>
                      <ReportCardMiniPreview
                        title={selectedSectionModule.name}
                        category={selectedSectionModule.category}
                        cardSurface={selectedSectionModule.cardSurface}
                        accentTone={selectedSectionModule.accentTone}
                        contentLayout={selectedSectionModule.contentLayout}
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
                      对应输出结构片段（系统按所选内部版式自动注入 JSON 协议，运营写业务要求即可）
                    </div>
                    <pre className="ops-code-block">{JSON.stringify(activeModuleMeta.schema, null, 2)}</pre>
                  </div>
                )}
              </section>
            </div>
          </div>
        </Tabs.TabPane>

        {/* Tab 2：提示词模版库（通用模版 + 学校/集团专属模版） */}
        <Tabs.TabPane key="profiles" title={`提示词模版库（${profileStore.profiles.length}）`}>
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
              content="「平台基础制度」独立在模版之外全校强制生效。新建专属模版后，未修改的板块自动继承「通用模版」并跟随公版升级，仅单独自定义的板块使用本模版提示词；支持多所分校（如教育集团）共同引用同一专属模版。"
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

        {/* Tab 3：动态拼装预览 */}
        <Tabs.TabPane key="preview" title="动态拼装预览">
          <div className="operations-pc-list-content">
            <div className="ops-prompt-preview-grid">
              <aside className="ops-prompt-sim-panel" aria-label="模拟学校期末报告配置">
                <div className="ops-prompt-sim-section">
                  <div className="ops-prompt-sim-label">选择合作学校（自动带出引用模版与可见板块）</div>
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
                    <span>数据源开关</span>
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
                    <div className="ops-secondary">当前生效模版</div>
                    <div className="ops-prompt-summary-value">
                      {activeSimProfile.name}
                      {!activeSimProfile.isDefault && (
                        <Tag size="small" color="arcoblue" style={{ marginLeft: 8 }}>
                          含 {countProfileOverrides(activeSimProfile)} 项专属提示词
                        </Tag>
                      )}
                    </div>
                  </div>
                  <div className="ops-prompt-summary-card">
                    <div className="ops-secondary">整体报告主任务 / 学科明细</div>
                    <div className="ops-prompt-summary-value">
                      {compiledPlan.overallEnabled
                        ? `数据源 ${compiledPlan.includedDataSourceCount} 项 · 板块 ${compiledPlan.includedAiSectionCount} 块`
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
                        <Tag color="gray">独立子任务：学科明细报告（不调用模型）</Tag>
                      )}
                      {skippedDataSources.map(item => (
                        <Tag key={item.id} color="gray">数据源：{item.name}</Tag>
                      ))}
                    </div>
                  </div>
                )}

                <div className="ops-prompt-schema-box">
                  <div className="ops-prompt-schema-title">
                    整体报告最终输出结构（JSON 格式 · 仅含 {compiledPlan.overallOutputFieldKeys.length} 个已开字段）
                  </div>
                  {compiledPlan.overallEnabled ? (
                    <pre className="ops-code-block">{JSON.stringify(compiledPlan.overallOutputSchema, null, 2)}</pre>
                  ) : (
                    <Alert type="info" content="当前所有需大模型生成的整体报告板块均已关闭，不会触发整体报告模型调用。" />
                  )}
                </div>

                <div className="ops-prompt-compiled-tabs">
                  <Radio.Group
                    type="button"
                    size="small"
                    value={previewPromptTab}
                    onChange={value => setPreviewPromptTab(String(value) as 'overall' | 'subjectDetail')}
                  >
                    <Radio value="overall">整体报告完整提示词</Radio>
                    <Radio value="subjectDetail">
                      学科明细子提示词（{compiledPlan.subjectDetailExecution.enabled ? '已启用' : '已跳过'}）
                    </Radio>
                  </Radio.Group>

                  {previewPromptTab === 'overall' ? (
                    compiledPlan.overallPrompt ? (
                      <pre className="ops-code-block ops-code-block-tall">{compiledPlan.overallPrompt}</pre>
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
      )}

      {/* 新增板块弹窗 */}
      <Modal
        visible={newSectionOpen}
        title="新增报告板块（外观与结构化版式一次配置）"
        className="operations-pc-overlay"
        style={{ width: 780, maxWidth: '94vw' }}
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
              <div className="ops-field-item">
                <span className="ops-field-label">归属分类</span>
                <Select
                  size="small"
                  value={newSectionDraft.category}
                  onChange={val => setNewSectionDraft(prev => ({ ...prev, category: val as TermReportCategoryId }))}
                  options={REPORT_CATEGORY_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
                />
              </div>
              <div className="ops-field-item">
                <span className="ops-field-label">卡片表面档位</span>
                <Select
                  size="small"
                  value={newSectionDraft.cardSurface}
                  onChange={val => setNewSectionDraft(prev => ({ ...prev, cardSurface: val as ReportSectionCardSurface }))}
                  options={CARD_SURFACE_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
                />
              </div>
              {newSectionDraft.cardSurface === 'accent' && (
                <div className="ops-field-item">
                  <span className="ops-field-label">左侧细竖线语义色</span>
                  <Select
                    size="small"
                    value={newSectionDraft.accentTone}
                    onChange={val => setNewSectionDraft(prev => ({ ...prev, accentTone: val as ReportSectionAccentTone }))}
                    options={ACCENT_TONE_OPTIONS.map(item => ({ label: item.label, value: item.value }))}
                  />
                </div>
              )}
              <div className="ops-field-item">
                <span className="ops-field-label">内部版式（自动绑定 JSON 结构）</span>
                <Select
                  size="small"
                  value={newSectionDraft.contentLayout}
                  onChange={val => setNewSectionDraft(prev => ({ ...prev, contentLayout: val as ReportSectionContentLayout }))}
                  options={CONTENT_LAYOUT_OPTIONS.filter(item => item.aiConfigurable).map(item => ({
                    label: item.label,
                    value: item.value,
                  }))}
                />
              </div>
            </div>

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
              <span className="ops-field-label">板块业务提示词（大白话写内容要求，结构化 JSON 由系统自动注入）</span>
              <Input.TextArea
                placeholder="例如：结合本学期学习记录，为孩子推荐 2～3 本适龄书籍及亲子共读切入点，语气温和具体。"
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
              cardSurface={newSectionDraft.cardSurface}
              accentTone={newSectionDraft.accentTone}
              contentLayout={newSectionDraft.contentLayout}
            />
          </div>
        </div>
      </Modal>

      {/* 新建专属模版弹窗 */}
      <Modal
        visible={createProfileOpen}
        title="新建学校 / 集团专属模版"
        className="operations-pc-overlay"
        okText="创建并配置提示词"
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

      {/* 专属模版提示词编辑抽屉（支持按板块继承通用 / 单独自定义） */}
      {editingProfile && (
        <Drawer
          visible
          width="min(800px, 94vw)"
          className="operations-pc-overlay"
          title={`配置专属模版 · ${editingProfile.name}`}
          onCancel={() => setEditingProfile(null)}
          footer={(
            <div className="ops-drawer-footer">
              <span className="ops-drawer-footer-status">
                已自定义 {countProfileOverrides(editingProfile)} 个模块，其余板块自动继承通用模版 {savedTemplate.version}
              </span>
              <div className="ops-actions">
                <Button onClick={() => setEditingProfile(null)}>取消</Button>
                <Button type="primary" onClick={handleSaveEditingProfile}>保存模版</Button>
              </div>
            </div>
          )}
        >
          <div className="ops-prompt-drawer">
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
            </div>

            <Alert
              type="info"
              content="平台基础制度（安全合规与称呼学段规范）全校统一强制生效，不随模版分裂；下方仅对需要差异化的报告板块进行覆写，未改动的板块继续自动跟随通用模版升级。"
            />

            <section className="ops-tier-section">
              <h3 className="ops-tier-heading">报告板块提示词（默认继承通用模版）</h3>
              <div className="ops-feature-list">
                {draft.sectionModules.map(mod => {
                  const key = `section:${mod.sectionId}`;
                  const customVal = editingProfile.overrides.sections?.[mod.sectionId];
                  const hasCustom = customVal !== undefined;
                  const isEditing = editingProfileModuleKey === key;
                  return (
                    <div key={mod.sectionId} className={`ops-feature-row${hasCustom ? ' is-enabled' : ''}`}>
                      <div className="ops-feature-row-head">
                        <div className="ops-feature-row-title-group">
                          <span className="ops-feature-row-title">{mod.name}</span>
                          <Tag size="small" color={hasCustom ? 'arcoblue' : 'gray'}>
                            {hasCustom ? '本模版自定义' : `继承通用 ${savedTemplate.version}`}
                          </Tag>
                        </div>
                        <div className="ops-actions">
                          {hasCustom && (
                            <Button
                              type="text"
                              size="small"
                              onClick={() => {
                                setEditingProfile(prev => {
                                  if (!prev) return prev;
                                  const nextSections = { ...(prev.overrides.sections ?? {}) };
                                  delete nextSections[mod.sectionId];
                                  return { ...prev, overrides: { ...prev.overrides, sections: nextSections } };
                                });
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
                                  overrides: {
                                    ...prev.overrides,
                                    sections: { ...(prev.overrides.sections ?? {}), [mod.sectionId]: mod.content },
                                  },
                                } : prev));
                              }
                              setEditingProfileModuleKey(isEditing ? null : key);
                            }}
                          >
                            {isEditing ? '收起' : hasCustom ? '编辑自定义' : '自定义此板块'}
                          </Button>
                        </div>
                      </div>
                      {isEditing && (
                        <div className="ops-feature-subconfig">
                          <Input.TextArea
                            value={customVal ?? mod.content}
                            onChange={val => setEditingProfile(prev => (prev ? {
                              ...prev,
                              overrides: {
                                ...prev.overrides,
                                sections: { ...(prev.overrides.sections ?? {}), [mod.sectionId]: val },
                              },
                            } : prev))}
                            autoSize={{ minRows: 5, maxRows: 12 }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="ops-tier-section">
              <h3 className="ops-tier-heading">独立子提示词（学科明细报告）</h3>
              <div className="ops-feature-list">
                {(() => {
                  const customVal = editingProfile.overrides.subjectDetail;
                  const hasCustom = customVal !== undefined;
                  const isEditing = editingProfileModuleKey === 'subjectDetail';
                  return (
                    <div className={`ops-feature-row${hasCustom ? ' is-enabled' : ''}`}>
                      <div className="ops-feature-row-head">
                        <div className="ops-feature-row-title-group">
                          <span className="ops-feature-row-title">{draft.subjectDetailModule.name}</span>
                          <Tag size="small" color={hasCustom ? 'arcoblue' : 'gray'}>
                            {hasCustom ? '本模版自定义' : `继承通用 ${savedTemplate.version}`}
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
                            {isEditing ? '收起' : hasCustom ? '编辑自定义' : '自定义此模块'}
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
