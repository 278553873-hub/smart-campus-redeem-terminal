import React, { useMemo, useState } from 'react';
import {
  Alert, Button, Drawer, Input, Message, Radio, Select, Table, Tabs, Tag,
  type TableColumnProps,
} from '@arco-design/web-react';
import { ArrowLeft, Plus } from 'lucide-react';
import { type SchoolCustomer } from './operationsCustomers';
import { confirmDiscardOperationsDraft } from './operationsDialogs';
import {
  countDomainProfileOverrides,
  getDomainAssignedProfile,
  PROMPT_DOMAINS,
  readGenericPromptDomainStore,
  saveGenericPromptDomainStore,
  setSchoolAssignedDomainProfile,
  type DomainPromptProfile,
  type GenericPromptDomainId,
  type GenericPromptDomainStore,
  type PromptDomainId,
  type PromptDomainMeta,
} from './operationsPromptDomains';
import {
  compileTermReportPromptsForProfile,
  countProfileOverrides,
  GENERAL_PROMPT_PROFILE_ID,
  getOperationsSchoolTermReportConfig,
  getSchoolAssignedProfile,
  isSectionAvailableForSchool,
  readOperationsPromptProfileStore,
  readOperationsPromptTemplate,
  saveOperationsPromptProfileStore,
  setSchoolAssignedProfile,
  type OperationsPromptProfileStore,
  type ReportPromptProfile,
} from './operationsTermReportPrompts';

interface SchoolPromptConfigDrawerProps {
  school: SchoolCustomer;
  onClose: () => void;
}

const formatNow = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

export default function SchoolPromptConfigDrawer({ school, onClose }: SchoolPromptConfigDrawerProps) {
  const termTemplate = useMemo(() => readOperationsPromptTemplate(), []);
  const reportConfig = useMemo(() => getOperationsSchoolTermReportConfig(school.id), [school.id]);
  const initialTermStore = useMemo(() => readOperationsPromptProfileStore(), []);
  const initialGenericStore = useMemo(() => readGenericPromptDomainStore(), []);

  const [termStoreDraft, setTermStoreDraft] = useState<OperationsPromptProfileStore>(() => JSON.parse(JSON.stringify(initialTermStore)));
  const [genericStoreDraft, setGenericStoreDraft] = useState<GenericPromptDomainStore>(() => JSON.parse(JSON.stringify(initialGenericStore)));

  /** null = 全业务域总览表；选中具体 domainId = 进入该业务场景详情 */
  const [focusedDomainId, setFocusedDomainId] = useState<PromptDomainId | null>(null);
  const [termDetailTab, setTermDetailTab] = useState<'profile' | 'preview'>('profile');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [previewTask, setPreviewTask] = useState<'overall' | 'subjectDetail'>('overall');

  const isDirty = useMemo(
    () => (
      JSON.stringify(termStoreDraft) !== JSON.stringify(initialTermStore)
      || JSON.stringify(genericStoreDraft) !== JSON.stringify(initialGenericStore)
    ),
    [termStoreDraft, initialTermStore, genericStoreDraft, initialGenericStore],
  );

  // 期末报告当前引用模版与编译结果
  const activeTermProfile = useMemo(
    () => getSchoolAssignedProfile(termStoreDraft, school.id),
    [termStoreDraft, school.id],
  );
  const isTermGeneral = activeTermProfile.isDefault || activeTermProfile.id === GENERAL_PROMPT_PROFILE_ID;
  const compiledTerm = useMemo(
    () => compileTermReportPromptsForProfile(termTemplate, activeTermProfile, reportConfig, school.id),
    [termTemplate, activeTermProfile, reportConfig, school.id],
  );

  // 统计全校 7 个业务域中有多少个正在使用专属模版
  const customDomainCount = useMemo(() => {
    let count = isTermGeneral ? 0 : 1;
    (Object.keys(genericStoreDraft) as GenericPromptDomainId[]).forEach(domainId => {
      const assigned = getDomainAssignedProfile(genericStoreDraft[domainId], school.id);
      if (!assigned.isDefault && assigned.id !== GENERAL_PROMPT_PROFILE_ID) count += 1;
    });
    return count;
  }, [isTermGeneral, genericStoreDraft, school.id]);

  const requestClose = () => {
    if (isDirty) confirmDiscardOperationsDraft(onClose);
    else onClose();
  };

  // --- 期末报告模版切换 / 新建 / 覆写 ---
  const handleSelectTermProfile = (profileId: string) => {
    setTermStoreDraft(current => setSchoolAssignedProfile(current, school.id, profileId));
    setEditingKey(null);
  };

  const handleCreateTermDedicatedProfile = () => {
    const created: ReportPromptProfile = {
      id: `tpl-${school.id}-${Date.now()}`,
      name: `${school.name}期末报告专属模版`,
      description: `专用于「${school.name}」的期末报告模版，未自定义板块自动继承平台通用模版。`,
      updatedAt: formatNow(),
      overrides: {},
    };
    setTermStoreDraft(current => setSchoolAssignedProfile(
      { ...current, profiles: [...current.profiles, created] },
      school.id,
      created.id,
    ));
    setEditingKey(null);
    Message.success(`已为「${school.name}」创建期末报告专属模版`);
  };

  const updateTermSectionOverride = (sectionId: string, value?: string) => {
    if (isTermGeneral) return;
    setTermStoreDraft(current => ({
      ...current,
      profiles: current.profiles.map(profile => {
        if (profile.id !== activeTermProfile.id) return profile;
        const nextSections = { ...(profile.overrides.sections ?? {}) };
        if (value === undefined) delete nextSections[sectionId];
        else nextSections[sectionId] = value;
        return { ...profile, updatedAt: formatNow(), overrides: { ...profile.overrides, sections: nextSections } };
      }),
    }));
  };

  const updateTermSubjectOverride = (value?: string) => {
    if (isTermGeneral) return;
    setTermStoreDraft(current => ({
      ...current,
      profiles: current.profiles.map(profile => (
        profile.id === activeTermProfile.id
          ? { ...profile, updatedAt: formatNow(), overrides: { ...profile.overrides, subjectDetail: value } }
          : profile
      )),
    }));
  };

  // --- 其余 6 大业务域模版切换 / 新建 / 覆写 ---
  const handleSelectGenericProfile = (domainId: GenericPromptDomainId, profileId: string) => {
    setGenericStoreDraft(current => ({
      ...current,
      [domainId]: setSchoolAssignedDomainProfile(current[domainId], school.id, profileId),
    }));
    setEditingKey(null);
  };

  const handleCreateGenericDedicatedProfile = (domain: PromptDomainMeta) => {
    const domainId = domain.id as GenericPromptDomainId;
    const created: DomainPromptProfile = {
      id: `tpl-${domainId}-${school.id}-${Date.now()}`,
      name: `${school.name}${domain.shortName}专属模版`,
      description: `专用于「${school.name}」的${domain.name}模版，未自定义模块自动继承平台通用模版。`,
      updatedAt: formatNow(),
      moduleOverrides: {},
    };
    setGenericStoreDraft(current => {
      const target = current[domainId];
      const nextDomain = setSchoolAssignedDomainProfile(
        { ...target, profiles: [...target.profiles, created] },
        school.id,
        created.id,
      );
      return { ...current, [domainId]: nextDomain };
    });
    setEditingKey(null);
    Message.success(`已为「${school.name}」创建${domain.name}专属模版`);
  };

  const updateGenericModuleOverride = (domainId: GenericPromptDomainId, moduleId: string, value?: string) => {
    const assigned = getDomainAssignedProfile(genericStoreDraft[domainId], school.id);
    if (assigned.isDefault || assigned.id === GENERAL_PROMPT_PROFILE_ID) return;
    setGenericStoreDraft(current => {
      const target = current[domainId];
      return {
        ...current,
        [domainId]: {
          ...target,
          profiles: target.profiles.map(profile => {
            if (profile.id !== assigned.id) return profile;
            const nextOverrides = { ...(profile.moduleOverrides ?? {}) };
            if (value === undefined) delete nextOverrides[moduleId];
            else nextOverrides[moduleId] = value;
            return { ...profile, updatedAt: formatNow(), moduleOverrides: nextOverrides };
          }),
        },
      };
    });
  };

  const handleSave = () => {
    const cleanedTermStore: OperationsPromptProfileStore = {
      ...termStoreDraft,
      profiles: termStoreDraft.profiles.map(profile => ({
        ...profile,
        overrides: {
          ...profile.overrides,
          sections: Object.fromEntries(
            Object.entries(profile.overrides.sections ?? {}).filter(([, val]) => Boolean(val?.trim())),
          ),
          subjectDetail: profile.overrides.subjectDetail?.trim() || undefined,
        },
      })),
    };
    const cleanedGenericStore = { ...genericStoreDraft };
    (Object.keys(cleanedGenericStore) as GenericPromptDomainId[]).forEach(domainId => {
      const state = cleanedGenericStore[domainId];
      cleanedGenericStore[domainId] = {
        ...state,
        profiles: state.profiles.map(profile => ({
          ...profile,
          moduleOverrides: Object.fromEntries(
            Object.entries(profile.moduleOverrides ?? {}).filter(([, val]) => Boolean(val?.trim())),
          ),
        })),
      };
    });

    saveOperationsPromptProfileStore(cleanedTermStore);
    saveGenericPromptDomainStore(cleanedGenericStore);
    Message.success(`已保存「${school.name}」全业务域提示词模版配置`);
    onClose();
  };

  // --- 视图 1：全业务域模版总览表 ---
  const overviewColumns: TableColumnProps<PromptDomainMeta>[] = [
    {
      title: 'AI 业务场景',
      dataIndex: 'name',
      width: 190,
      render: (_, domain) => (
        <div className="ops-profile-name-cell">
          <strong>{domain.name}</strong>
          <span className="ops-secondary" style={{ fontSize: 12 }}>{domain.category}</span>
        </div>
      ),
    },
    {
      title: '当前引用模版（可直接切换）',
      dataIndex: 'id',
      width: 280,
      render: (_, domain) => {
        if (domain.id === 'term-report') {
          return (
            <Select
              size="small"
              style={{ width: '100%' }}
              value={activeTermProfile.id}
              onChange={val => handleSelectTermProfile(String(val))}
              options={termStoreDraft.profiles.map(item => ({
                value: item.id,
                label: item.isDefault ? item.name : `${item.name}（专属）`,
              }))}
              aria-label="选择期末报告引用模版"
            />
          );
        }
        const domainState = genericStoreDraft[domain.id];
        const assigned = getDomainAssignedProfile(domainState, school.id);
        return (
          <Select
            size="small"
            style={{ width: '100%' }}
            value={assigned.id}
            onChange={val => handleSelectGenericProfile(domain.id as GenericPromptDomainId, String(val))}
            options={domainState.profiles.map(item => ({
              value: item.id,
              label: item.isDefault ? item.name : `${item.name}（专属）`,
            }))}
            aria-label={`选择${domain.name}引用模版`}
          />
        );
      },
    },
    {
      title: '生效状态',
      dataIndex: 'category',
      width: 170,
      render: (_, domain) => {
        if (domain.id === 'term-report') {
          if (isTermGeneral) return <Tag size="small" color="gray">通用默认 · {termTemplate.version}</Tag>;
          return <Tag size="small" color="gold">专属 · 自定义 {countProfileOverrides(activeTermProfile)} 项</Tag>;
        }
        const domainState = genericStoreDraft[domain.id];
        const assigned = getDomainAssignedProfile(domainState, school.id);
        if (assigned.isDefault || assigned.id === GENERAL_PROMPT_PROFILE_ID) {
          return <Tag size="small" color="gray">通用默认 · {domainState.version}</Tag>;
        }
        return <Tag size="small" color="gold">专属 · 自定义 {countDomainProfileOverrides(assigned)} 项</Tag>;
      },
    },
    {
      title: '操作',
      dataIndex: 'actions',
      width: 150,
      render: (_, domain) => (
        <div className="ops-actions">
          <Button
            type="text"
            size="small"
            onClick={() => {
              setFocusedDomainId(domain.id);
              setEditingKey(null);
            }}
          >
            查看与微调
          </Button>
        </div>
      ),
    },
  ];

  const renderTermDetail = () => {
    const sectionStatusMap = new Map(compiledTerm.sectionStatuses.map(item => [item.id, item]));
    const enabledDataSources = reportConfig.dataSources.filter(item => item.enabled);
    const visibleSectionModules = termTemplate.sectionModules.filter(item => isSectionAvailableForSchool(item, school.id));

    return (
      <>
        <div className="ops-prompt-drawer-overview">
          <div className="ops-prompt-drawer-overview-row" style={{ justifyContent: 'space-between' }}>
            <div className="ops-prompt-drawer-overview-row">
              <span className="ops-secondary">引用模版：</span>
              <Select
                size="small"
                style={{ width: 260 }}
                value={activeTermProfile.id}
                onChange={val => handleSelectTermProfile(String(val))}
                options={termStoreDraft.profiles.map(item => ({
                  value: item.id,
                  label: item.isDefault ? item.name : `${item.name}（专属）`,
                }))}
              />
              <Tag size="small" color={isTermGeneral ? 'gray' : 'gold'}>
                {isTermGeneral ? '通用默认' : '专属模版'}
              </Tag>
            </div>
            <Button size="small" type="outline" icon={<Plus size={13} />} onClick={handleCreateTermDedicatedProfile}>
              为本校新建专属模版
            </Button>
          </div>
          <div className="ops-prompt-drawer-overview-row">
            <span className="ops-secondary">本校已开启数据源（{enabledDataSources.length}/7）：</span>
            <div className="ops-prompt-skipped-tags">
              {enabledDataSources.map(item => (
                <Tag key={item.id} size="small" color="arcoblue">{item.name}</Tag>
              ))}
            </div>
          </div>
          <div className="ops-prompt-drawer-overview-row">
            <span className="ops-secondary">大模型执行策略：</span>
            <span>
              整体报告运行 <strong>{compiledTerm.includedAiSectionCount}</strong> 块（跳过 <strong>{compiledTerm.skippedAiSectionCount}</strong> 块）
              {' · '}
              学科明细报告：
              {compiledTerm.subjectDetailExecution.enabled
                ? <Tag size="small" color="green">按学科独立触发</Tag>
                : <Tag size="small" color="gray">未开启 · 已跳过</Tag>}
            </span>
          </div>
        </div>

        <Tabs activeTab={termDetailTab} onChange={key => setTermDetailTab(key as 'profile' | 'preview')}>
          <Tabs.TabPane key="profile" title="模版引用与板块提示词">
            <div className="ops-prompt-drawer-groups">
              {isTermGeneral && (
                <Alert
                  type="info"
                  content="当前引用「通用模版（平台默认）」。如需为本校定制期末报告提示词，请点击上方「为本校新建专属模版」或切换至已有专属/集团模版。"
                />
              )}

              <section className="ops-tier-section">
                <h3 className="ops-tier-heading">平台基础制度（全局强制，不随模版覆写）</h3>
                <div className="ops-feature-list">
                  {termTemplate.baseModules.map(mod => (
                    <div key={mod.id} className="ops-feature-row">
                      <div className="ops-feature-row-head">
                        <div className="ops-feature-row-title-group">
                          <span className="ops-feature-row-title">{mod.name}</span>
                          <Tag size="small" color="arcoblue">全局必跑 · 通用 {termTemplate.version}</Tag>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="ops-tier-section">
                <h3 className="ops-tier-heading">本校可见报告板块（未开板块自动跳过）</h3>
                <div className="ops-feature-list">
                  {visibleSectionModules.map(mod => {
                    const status = sectionStatusMap.get(mod.sectionId);
                    const included = Boolean(status?.included);
                    const key = `section:${mod.sectionId}`;
                    const customValue = activeTermProfile.overrides.sections?.[mod.sectionId];
                    const hasOverride = customValue !== undefined;
                    const isEditing = editingKey === key;

                    return (
                      <div
                        key={mod.sectionId}
                        className={`ops-feature-row${included && hasOverride ? ' is-enabled' : ''}${!included ? ' is-skipped' : ''}`}
                      >
                        <div className="ops-feature-row-head">
                          <div className="ops-feature-row-title-group">
                            <span className="ops-feature-row-title">{mod.name}</span>
                            {mod.availability === 'specific' && <Tag size="small" color="gold">本校专属板块</Tag>}
                            {included ? (
                              <>
                                <Tag size="small" color={hasOverride ? 'arcoblue' : 'green'}>
                                  {hasOverride ? '模版自定义' : `继承通用 ${termTemplate.version}`}
                                </Tag>
                                <code className="ops-code-pill">{mod.outputFieldKeys.join(', ')}</code>
                              </>
                            ) : (
                              <Tag size="small" color="gray">未开启 · 已跳过</Tag>
                            )}
                          </div>
                          {included && !isTermGeneral && (
                            <div className="ops-actions">
                              {hasOverride && (
                                <Button
                                  type="text"
                                  size="small"
                                  onClick={() => {
                                    updateTermSectionOverride(mod.sectionId, undefined);
                                    if (isEditing) setEditingKey(null);
                                  }}
                                >
                                  恢复继承
                                </Button>
                              )}
                              <Button
                                type="text"
                                size="small"
                                onClick={() => {
                                  if (!hasOverride) updateTermSectionOverride(mod.sectionId, mod.content);
                                  setEditingKey(isEditing ? null : key);
                                }}
                              >
                                {isEditing ? '收起' : hasOverride ? '编辑自定义' : '自定义'}
                              </Button>
                            </div>
                          )}
                        </div>
                        {isEditing && !isTermGeneral && (
                          <div className="ops-feature-subconfig">
                            <Input.TextArea
                              value={customValue ?? mod.content}
                              onChange={val => updateTermSectionOverride(mod.sectionId, val)}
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
                <h3 className="ops-tier-heading">独立子任务（学科明细报告）</h3>
                <div className="ops-feature-list">
                  {(() => {
                    const enabled = compiledTerm.subjectDetailExecution.enabled;
                    const customValue = activeTermProfile.overrides.subjectDetail;
                    const hasOverride = customValue !== undefined;
                    const isEditing = editingKey === 'subjectDetail';
                    return (
                      <div className={`ops-feature-row${enabled && hasOverride ? ' is-enabled' : ''}${!enabled ? ' is-skipped' : ''}`}>
                        <div className="ops-feature-row-head">
                          <div className="ops-feature-row-title-group">
                            <span className="ops-feature-row-title">{termTemplate.subjectDetailModule.name}</span>
                            {enabled ? (
                              <Tag size="small" color={hasOverride ? 'arcoblue' : 'green'}>
                                {hasOverride ? '模版自定义' : `继承通用 ${termTemplate.version}`}
                              </Tag>
                            ) : (
                              <Tag size="small" color="gray">未开启 · 已跳过</Tag>
                            )}
                          </div>
                          {enabled && !isTermGeneral && (
                            <div className="ops-actions">
                              {hasOverride && (
                                <Button
                                  type="text"
                                  size="small"
                                  onClick={() => {
                                    updateTermSubjectOverride(undefined);
                                    if (isEditing) setEditingKey(null);
                                  }}
                                >
                                  恢复继承
                                </Button>
                              )}
                              <Button
                                type="text"
                                size="small"
                                onClick={() => {
                                  if (!hasOverride) updateTermSubjectOverride(termTemplate.subjectDetailModule.content);
                                  setEditingKey(isEditing ? null : 'subjectDetail');
                                }}
                              >
                                {isEditing ? '收起' : hasOverride ? '编辑自定义' : '自定义'}
                              </Button>
                            </div>
                          )}
                        </div>
                        {isEditing && !isTermGeneral && (
                          <div className="ops-feature-subconfig">
                            <Input.TextArea
                              value={customValue ?? termTemplate.subjectDetailModule.content}
                              onChange={val => updateTermSubjectOverride(val)}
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
          </Tabs.TabPane>

          <Tabs.TabPane key="preview" title="最终拼装预览">
            <div className="ops-prompt-drawer-preview">
              <div className="ops-prompt-schema-box">
                <div className="ops-prompt-schema-title">
                  整体报告输出结构（JSON 格式 · {compiledTerm.overallOutputFieldKeys.length} 个字段）
                </div>
                {compiledTerm.overallEnabled ? (
                  <pre className="ops-code-block">{JSON.stringify(compiledTerm.overallOutputSchema, null, 2)}</pre>
                ) : (
                  <Alert type="info" content="本校所有需大模型生成的整体报告板块均已关闭。" />
                )}
              </div>

              <div className="ops-prompt-compiled-tabs">
                <Radio.Group
                  type="button"
                  size="small"
                  value={previewTask}
                  onChange={val => setPreviewTask(String(val) as 'overall' | 'subjectDetail')}
                >
                  <Radio value="overall">整体报告完整提示词</Radio>
                  <Radio value="subjectDetail">
                    学科明细子提示词（{compiledTerm.subjectDetailExecution.enabled ? '已启用' : '已跳过'}）
                  </Radio>
                </Radio.Group>

                {previewTask === 'overall' ? (
                  compiledTerm.overallPrompt ? (
                    <pre className="ops-code-block ops-code-block-tall">{compiledTerm.overallPrompt}</pre>
                  ) : (
                    <Alert type="info" content="整体报告主任务已跳过。" />
                  )
                ) : compiledTerm.subjectDetailExecution.enabled && compiledTerm.subjectDetailExecution.prompt ? (
                  <pre className="ops-code-block ops-code-block-tall">{compiledTerm.subjectDetailExecution.prompt}</pre>
                ) : (
                  <Alert
                    type="warning"
                    content={compiledTerm.subjectDetailExecution.skipReason || '学科明细报告未开启，不触发模型调用。'}
                  />
                )}
              </div>
            </div>
          </Tabs.TabPane>
        </Tabs>
      </>
    );
  };

  const renderGenericDetail = (domain: PromptDomainMeta) => {
    const domainId = domain.id as GenericPromptDomainId;
    const domainState = genericStoreDraft[domainId];
    const assigned = getDomainAssignedProfile(domainState, school.id);
    const isGeneral = assigned.isDefault || assigned.id === GENERAL_PROMPT_PROFILE_ID;

    return (
      <>
        <div className="ops-prompt-drawer-overview">
          <div className="ops-prompt-drawer-overview-row" style={{ justifyContent: 'space-between' }}>
            <div className="ops-prompt-drawer-overview-row">
              <span className="ops-secondary">引用模版：</span>
              <Select
                size="small"
                style={{ width: 260 }}
                value={assigned.id}
                onChange={val => handleSelectGenericProfile(domainId, String(val))}
                options={domainState.profiles.map(item => ({
                  value: item.id,
                  label: item.isDefault ? item.name : `${item.name}（专属）`,
                }))}
              />
              <Tag size="small" color={isGeneral ? 'gray' : 'gold'}>
                {isGeneral ? '通用默认' : '专属模版'}
              </Tag>
            </div>
            <Button
              size="small"
              type="outline"
              icon={<Plus size={13} />}
              onClick={() => handleCreateGenericDedicatedProfile(domain)}
            >
              为本校新建专属模版
            </Button>
          </div>
          <div className="ops-secondary">{domain.description}</div>
        </div>

        {isGeneral && (
          <Alert
            type="info"
            content={`当前学校在「${domain.name}」场景正引用平台通用模版（${domainState.version}）。如需单独定制提示词，请点击上方「为本校新建专属模版」或切换至已有专属/集团模版。`}
          />
        )}

        <div className="ops-feature-list">
          {domainState.modules.map(mod => {
            const customVal = assigned.moduleOverrides?.[mod.id];
            const hasOverride = customVal !== undefined;
            const key = `${domainId}:${mod.id}`;
            const isEditing = editingKey === key;

            return (
              <div key={mod.id} className={`ops-feature-row${hasOverride ? ' is-enabled' : ''}`}>
                <div className="ops-feature-row-head">
                  <div className="ops-feature-row-title-group">
                    <span className="ops-feature-row-title">{mod.name}</span>
                    {mod.lockedGlobal ? (
                      <Tag size="small" color="arcoblue">全局底座 · 统一强制生效</Tag>
                    ) : (
                      <Tag size="small" color={hasOverride ? 'arcoblue' : 'green'}>
                        {hasOverride ? '模版自定义' : `继承通用 ${domainState.version}`}
                      </Tag>
                    )}
                  </div>
                  {!mod.lockedGlobal && !isGeneral && (
                    <div className="ops-actions">
                      {hasOverride && (
                        <Button
                          type="text"
                          size="small"
                          onClick={() => {
                            updateGenericModuleOverride(domainId, mod.id, undefined);
                            if (isEditing) setEditingKey(null);
                          }}
                        >
                          恢复继承
                        </Button>
                      )}
                      <Button
                        type="text"
                        size="small"
                        onClick={() => {
                          if (!hasOverride) updateGenericModuleOverride(domainId, mod.id, mod.content);
                          setEditingKey(isEditing ? null : key);
                        }}
                      >
                        {isEditing ? '收起' : hasOverride ? '编辑自定义' : '自定义'}
                      </Button>
                    </div>
                  )}
                </div>
                {isEditing && !mod.lockedGlobal && !isGeneral && (
                  <div className="ops-feature-subconfig">
                    <Input.TextArea
                      value={customVal ?? mod.content}
                      onChange={val => updateGenericModuleOverride(domainId, mod.id, val)}
                      autoSize={{ minRows: 5, maxRows: 12 }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </>
    );
  };

  const focusedDomainMeta = focusedDomainId
    ? PROMPT_DOMAINS.find(item => item.id === focusedDomainId)
    : undefined;

  return (
    <Drawer
      visible
      width="min(880px, 94vw)"
      className="operations-pc-overlay"
      title={`提示词管理 · ${school.name}`}
      maskClosable={!isDirty}
      onCancel={requestClose}
      footer={(
        <div className="ops-drawer-footer">
          <span className="ops-drawer-footer-status">
            共 {PROMPT_DOMAINS.length} 个 AI 业务场景：{customDomainCount > 0 ? `${customDomainCount} 项使用专属模版，其余默认沿用平台通用模版` : '全部默认沿用平台通用模版'}
          </span>
          <div className="ops-actions">
            <Button onClick={requestClose}>取消</Button>
            <Button type="primary" disabled={!isDirty} onClick={handleSave}>保存全部配置</Button>
          </div>
        </div>
      )}
    >
      <div className="ops-prompt-drawer">
        {!focusedDomainMeta ? (
          <>
            <Alert
              type="info"
              content="统一管理本校所有 AI 场景（期末报告、月度报告、AI 班主任助理、AI 校长助理、学生评价分析、班级评价分析、学生初始画像）的提示词模版引用。无特殊需求默认引用通用模版，点击「查看与微调」可为单业务新建或定制专属模版。"
            />
            <Table
              rowKey="id"
              columns={overviewColumns}
              data={[...PROMPT_DOMAINS]}
              pagination={false}
              border={false}
            />
          </>
        ) : (
          <>
            <div className="ops-drawer-subnav">
              <Button
                type="text"
                size="small"
                icon={<ArrowLeft size={14} />}
                onClick={() => {
                  setFocusedDomainId(null);
                  setEditingKey(null);
                }}
              >
                返回全业务总览
              </Button>
              <span className="ops-secondary">/</span>
              <strong>{focusedDomainMeta.name}</strong>
              <Tag size="small" color="arcoblue">{focusedDomainMeta.category}</Tag>
            </div>

            {focusedDomainMeta.id === 'term-report'
              ? renderTermDetail()
              : renderGenericDetail(focusedDomainMeta)}
          </>
        )}
      </div>
    </Drawer>
  );
}
