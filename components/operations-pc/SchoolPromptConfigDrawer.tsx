import React, { useMemo, useState } from 'react';
import {
  Alert, Button, Drawer, Input, Message, Radio, Select, Tabs, Tag,
} from '@arco-design/web-react';
import { Plus } from 'lucide-react';
import { type SchoolCustomer } from './operationsCustomers';
import { confirmDiscardOperationsDraft } from './operationsDialogs';
import ReportCardMiniPreview from './ReportCardMiniPreview';
import SectionVisualStyleFields from './SectionVisualStyleFields';
import TermReportThemePhonePreview from './TermReportThemePhonePreview';
import {
  compileTermReportPromptsForProfile,
  countProfileOverrides,
  GENERAL_PROMPT_PROFILE_ID,
  getOperationsSchoolTermReportConfig,
  getSchoolAssignedProfile,
  isListMarkerConfigurable,
  isSectionAvailableForSchool,
  readOperationsPromptProfileStore,
  readOperationsPromptTemplate,
  REPORT_COVER_THEME_OPTIONS,
  REPORT_THEME_OPTIONS,
  resolveEffectiveSectionVisualStyle,
  saveOperationsPromptProfileStore,
  setSchoolAssignedProfile,
  type OperationsPromptProfileStore,
  type PromptSectionModule,
  type ReportCoverThemePreset,
  type ReportPromptProfile,
  type ReportSectionVisualStyle,
  type ReportThemePreset,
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

  const [termStoreDraft, setTermStoreDraft] = useState<OperationsPromptProfileStore>(() => JSON.parse(JSON.stringify(initialTermStore)));
  const [termDetailTab, setTermDetailTab] = useState<'profile' | 'preview'>('profile');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [previewTask, setPreviewTask] = useState<'visual' | 'overall' | 'subjectDetail'>('visual');

  const isDirty = useMemo(
    () => JSON.stringify(termStoreDraft) !== JSON.stringify(initialTermStore),
    [termStoreDraft, initialTermStore],
  );

  const activeTermProfile = useMemo(
    () => getSchoolAssignedProfile(termStoreDraft, school.id),
    [termStoreDraft, school.id],
  );
  const isTermGeneral = activeTermProfile.isDefault || activeTermProfile.id === GENERAL_PROMPT_PROFILE_ID;
  const compiledTerm = useMemo(
    () => compileTermReportPromptsForProfile(termTemplate, activeTermProfile, reportConfig, school.id),
    [termTemplate, activeTermProfile, reportConfig, school.id],
  );

  const requestClose = () => {
    if (isDirty) confirmDiscardOperationsDraft(onClose);
    else onClose();
  };

  const handleSelectTermProfile = (profileId: string) => {
    setTermStoreDraft(current => setSchoolAssignedProfile(current, school.id, profileId));
    setEditingKey(null);
  };

  const handleCreateTermDedicatedProfile = () => {
    const created: ReportPromptProfile = {
      id: `tpl-${school.id}-${Date.now()}`,
      name: `${school.name}期末报告专属模版`,
      description: `专用于「${school.name}」的期末报告模版，未自定义板块与样式自动继承通用版本。`,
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

  const updateActiveProfileOverrides = (updater: (prev: ReportPromptProfile['overrides']) => ReportPromptProfile['overrides']) => {
    if (isTermGeneral) return;
    setTermStoreDraft(current => ({
      ...current,
      profiles: current.profiles.map(profile => (
        profile.id === activeTermProfile.id
          ? { ...profile, updatedAt: formatNow(), overrides: updater(profile.overrides) }
          : profile
      )),
    }));
  };

  const updateTermSectionOverride = (sectionId: string, value?: string) => {
    updateActiveProfileOverrides(prev => {
      const nextSections = { ...(prev.sections ?? {}) };
      if (value === undefined) delete nextSections[sectionId];
      else nextSections[sectionId] = value;
      return { ...prev, sections: nextSections };
    });
  };

  const updateTermSectionStyle = (
    section: PromptSectionModule,
    patch: Partial<ReportSectionVisualStyle> | null,
  ) => {
    updateActiveProfileOverrides(prev => {
      const nextStyles = { ...(prev.sectionStyles ?? {}) };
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
      return { ...prev, sectionStyles: nextStyles };
    });
  };

  const updateTermSubjectOverride = (value?: string) => {
    updateActiveProfileOverrides(prev => ({ ...prev, subjectDetail: value }));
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
          sectionStyles: Object.fromEntries(
            Object.entries(profile.overrides.sectionStyles ?? {}).filter(([, style]) => Boolean(style && Object.keys(style).length > 0)),
          ),
          subjectDetail: profile.overrides.subjectDetail?.trim() || undefined,
        },
      })),
    };

    saveOperationsPromptProfileStore(cleanedTermStore);
    Message.success(`已保存「${school.name}」期末报告提示词与样式配置`);
    onClose();
  };

  const sectionStatusMap = new Map(compiledTerm.sectionStatuses.map(item => [item.id, item]));
  const enabledDataSources = reportConfig.dataSources.filter(item => item.enabled);
  const visibleSectionModules = termTemplate.sectionModules.filter(item => isSectionAvailableForSchool(item, school.id));
  const includedSections = compiledTerm.sectionStatuses.filter(item => item.kind === 'section' && item.included);
  const resolvedThemeMeta = REPORT_THEME_OPTIONS.find(item => item.value === compiledTerm.resolvedReportTheme) ?? REPORT_THEME_OPTIONS[0];
  const resolvedCoverThemeMeta = REPORT_COVER_THEME_OPTIONS.find(item => item.value === compiledTerm.resolvedCoverTheme) ?? REPORT_COVER_THEME_OPTIONS[0];

  return (
    <Drawer
      visible
      width="min(880px, 94vw)"
      className="operations-pc-overlay"
      title={`期末报告提示词与样式配置 · ${school.name}`}
      maskClosable={!isDirty}
      onCancel={requestClose}
      footer={(
        <div className="ops-drawer-footer">
          <span className="ops-drawer-footer-status">
            当前引用：{activeTermProfile.name}
            {!isTermGeneral && `（自定义 ${countProfileOverrides(activeTermProfile)} 项）`}
          </span>
          <div className="ops-actions">
            <Button onClick={requestClose}>取消</Button>
            <Button type="primary" disabled={!isDirty} onClick={handleSave}>保存配置</Button>
          </div>
        </div>
      )}
    >
      <div className="ops-prompt-drawer">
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
                aria-label="选择期末报告引用模版"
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
            <span className="ops-secondary">生效主题：</span>
            <Tag size="small" color="green">{resolvedThemeMeta.label}</Tag>
            <Tag size="small" color="arcoblue">封面：{resolvedCoverThemeMeta.label}</Tag>
            <span className="ops-secondary" style={{ marginLeft: 8 }}>已开输入（{enabledDataSources.length}/7）：</span>
            <div className="ops-prompt-skipped-tags">
              {enabledDataSources.map(item => (
                <Tag key={item.id} size="small" color="arcoblue">{item.name}</Tag>
              ))}
            </div>
          </div>
          <div className="ops-prompt-drawer-overview-row">
            <span className="ops-secondary">拼装状态：</span>
            <span>
              整体运行 <strong>{compiledTerm.includedAiSectionCount}</strong> 块（跳过 <strong>{compiledTerm.skippedAiSectionCount}</strong> 块）
              {' · '}
              学科明细报告：
              {compiledTerm.subjectDetailExecution.enabled
                ? <Tag size="small" color="green">按科独立触发</Tag>
                : <Tag size="small" color="gray">未开启 · 已跳过</Tag>}
            </span>
          </div>
        </div>

        <Tabs activeTab={termDetailTab} onChange={key => setTermDetailTab(key as 'profile' | 'preview')}>
          <Tabs.TabPane key="profile" title="通用底座、输入与板块">
            <div className="ops-prompt-drawer-groups">
              {isTermGeneral && (
                <Alert
                  type="info"
                  content="当前引用「通用模版（平台默认）」。如需为本校定制主题色、板块样式或提示词，请点击上方「为本校新建专属模版」或切换至已有专属模版。"
                />
              )}

              {!isTermGeneral && (
                <section className="ops-tier-section">
                  <h3 className="ops-tier-heading">报告全局主题与封面配色（专属覆写）</h3>
                  <div className="ops-theme-studio">
                    <div className="ops-theme-studio-controls">
                      <div className="ops-section-visual-grid">
                        <div className="ops-field-item">
                          <span className="ops-field-label">专属报告主题色</span>
                          <Select
                            size="small"
                            allowClear
                            placeholder={`继承通用（${REPORT_THEME_OPTIONS.find(t => t.value === termTemplate.reportTheme)?.label ?? '晨光晴金'}）`}
                            value={activeTermProfile.overrides.reportTheme}
                            onChange={val => updateActiveProfileOverrides(prev => ({
                              ...prev,
                              reportTheme: val as ReportThemePreset | undefined,
                            }))}
                            options={REPORT_THEME_OPTIONS.map(t => ({ label: t.label, value: t.value }))}
                          />
                        </div>
                        <div className="ops-field-item">
                          <span className="ops-field-label">专属封面背景配色</span>
                          <Select
                            size="small"
                            allowClear
                            placeholder={`继承通用（${REPORT_COVER_THEME_OPTIONS.find(c => c.value === termTemplate.coverTheme)?.label ?? '随学生性别'}）`}
                            value={activeTermProfile.overrides.coverTheme}
                            onChange={val => updateActiveProfileOverrides(prev => ({
                              ...prev,
                              coverTheme: val as ReportCoverThemePreset | undefined,
                            }))}
                            options={REPORT_COVER_THEME_OPTIONS.map(c => ({ label: c.label, value: c.value }))}
                          />
                        </div>
                      </div>
                    </div>
                    <TermReportThemePhonePreview
                      reportTheme={compiledTerm.resolvedReportTheme}
                      coverTheme={compiledTerm.resolvedCoverTheme}
                      compact
                    />
                  </div>
                </section>
              )}

              {/* 1. 通用底座 */}
              <section className="ops-tier-section">
                <h3 className="ops-tier-heading">通用底座（全局必跑，统一生效）</h3>
                <div className="ops-feature-list">
                  {termTemplate.baseModules.map(mod => (
                    <div key={mod.id} className="ops-feature-row">
                      <div className="ops-feature-row-head">
                        <div className="ops-feature-row-title-group">
                          <span className="ops-feature-row-title">{mod.name}</span>
                          <Tag size="small" color="arcoblue">必跑 · {termTemplate.version}</Tag>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 2. 输入 */}
              <section className="ops-tier-section">
                <h3 className="ops-tier-heading">输入（按学校数据源开关注入）</h3>
                <div className="ops-feature-list">
                  {compiledTerm.dataSourceStatuses.map(ds => (
                    <div key={ds.id} className={`ops-feature-row${!ds.included ? ' is-skipped' : ''}`}>
                      <div className="ops-feature-row-head">
                        <div className="ops-feature-row-title-group">
                          <span className="ops-feature-row-title">{ds.name}</span>
                          {ds.variableKey && <code className="ops-code-pill">{ds.variableKey}</code>}
                          <Tag size="small" color={ds.included ? 'green' : 'gray'}>
                            {ds.included ? '已注入' : '未开启 · 跳过'}
                          </Tag>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 3. 板块（含学科明细报告） */}
              <section className="ops-tier-section">
                <h3 className="ops-tier-heading">板块（含按科触发的学科明细报告）</h3>
                <div className="ops-feature-list">
                  {visibleSectionModules.map(mod => {
                    const status = sectionStatusMap.get(mod.sectionId);
                    const included = Boolean(status?.included);
                    const key = `section:${mod.sectionId}`;
                    const customValue = activeTermProfile.overrides.sections?.[mod.sectionId];
                    const styleOverride = activeTermProfile.overrides.sectionStyles?.[mod.sectionId];
                    const hasTextOverride = customValue !== undefined;
                    const hasStyleOverride = Boolean(styleOverride && Object.keys(styleOverride).length > 0);
                    const isEditing = editingKey === key;
                    const effectiveVisual = resolveEffectiveSectionVisualStyle(mod, styleOverride);

                    return (
                      <div
                        key={mod.sectionId}
                        className={`ops-feature-row${included && (hasTextOverride || hasStyleOverride) ? ' is-enabled' : ''}${!included ? ' is-skipped' : ''}`}
                      >
                        <div className="ops-feature-row-head">
                          <div className="ops-feature-row-title-group">
                            <span className="ops-feature-row-title">{mod.name}</span>
                            {mod.availability === 'specific' && <Tag size="small" color="gold">本校专属板块</Tag>}
                            {included ? (
                              <>
                                {hasTextOverride && <Tag size="small" color="arcoblue">定制提示词</Tag>}
                                {hasStyleOverride && <Tag size="small" color="gold">定制样式</Tag>}
                                {!hasTextOverride && !hasStyleOverride && (
                                  <Tag size="small" color="green">继承通用 {termTemplate.version}</Tag>
                                )}
                                <code className="ops-code-pill">{mod.outputFieldKeys.join(', ')}</code>
                              </>
                            ) : (
                              <Tag size="small" color="gray">未开启 · 已跳过</Tag>
                            )}
                          </div>
                          {included && !isTermGeneral && (
                            <div className="ops-actions">
                              {(hasTextOverride || hasStyleOverride) && (
                                <Button
                                  type="text"
                                  size="small"
                                  onClick={() => {
                                    updateTermSectionOverride(mod.sectionId, undefined);
                                    updateTermSectionStyle(mod, null);
                                    if (isEditing) setEditingKey(null);
                                  }}
                                >
                                  恢复继承
                                </Button>
                              )}
                              <Button
                                type="text"
                                size="small"
                                onClick={() => setEditingKey(isEditing ? null : key)}
                              >
                                {isEditing ? '收起' : '配置提示词与样式'}
                              </Button>
                            </div>
                          )}
                        </div>
                        {isEditing && !isTermGeneral && (
                          <div className="ops-feature-subconfig" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div className="ops-section-visual-panel">
                              <div className="ops-section-visual-form">
                                <SectionVisualStyleFields
                                  visual={effectiveVisual}
                                  lockLayout={Boolean(mod.isBuiltin)}
                                  onChangeVisual={patch => updateTermSectionStyle(mod, patch)}
                                />
                              </div>
                              <div className="ops-section-visual-preview">
                                <ReportCardMiniPreview
                                  title={mod.name}
                                  category={mod.category}
                                  reportTheme={compiledTerm.resolvedReportTheme}
                                  cardSurface={effectiveVisual.cardSurface}
                                  accentTone={effectiveVisual.accentTone}
                                  contentLayout={effectiveVisual.contentLayout}
                                  listMarkerStyle={effectiveVisual.listMarkerStyle}
                                  headerBadge={effectiveVisual.headerBadge}
                                />
                              </div>
                            </div>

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
                            <Tag size="small" color="orangered">按科触发</Tag>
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

          <Tabs.TabPane key="preview" title="拼装与样式预览">
            <div className="ops-prompt-drawer-preview">
              <div className="ops-prompt-compiled-tabs">
                <Radio.Group
                  type="button"
                  size="small"
                  value={previewTask}
                  onChange={val => setPreviewTask(String(val) as 'visual' | 'overall' | 'subjectDetail')}
                >
                  <Radio value="visual">手机端样式预览（{includedSections.length}）</Radio>
                  <Radio value="overall">拼接提示词（通用底座 + 输入 + 板块）</Radio>
                  <Radio value="subjectDetail">
                    学科明细子提示词（{compiledTerm.subjectDetailExecution.enabled ? '已启用' : '已跳过'}）
                  </Radio>
                </Radio.Group>

                {previewTask === 'visual' ? (
                  <div className="ops-preview-stage-split">
                    <TermReportThemePhonePreview
                      reportTheme={compiledTerm.resolvedReportTheme}
                      coverTheme={compiledTerm.resolvedCoverTheme}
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
                              reportTheme={compiledTerm.resolvedReportTheme}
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
                      <Alert type="info" content="本校所有需要生成的报告板块均已关闭。" />
                    )}
                  </div>
                ) : previewTask === 'overall' ? (
                  compiledTerm.overallPrompt ? (
                    <>
                      <div className="ops-prompt-schema-box">
                        <div className="ops-prompt-schema-title">
                          整体报告输出结构（JSON 格式 · {compiledTerm.overallOutputFieldKeys.length} 个字段）
                        </div>
                        <pre className="ops-code-block">{JSON.stringify(compiledTerm.overallOutputSchema, null, 2)}</pre>
                      </div>
                      <pre className="ops-code-block ops-code-block-tall">{compiledTerm.overallPrompt}</pre>
                    </>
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
      </div>
    </Drawer>
  );
}
