import React, { useMemo, useState } from 'react';
import {
  Alert, Button, Drawer, Input, Message, Radio, Select, Switch, Tabs, Tag,
} from '@arco-design/web-react';
import { Plus } from 'lucide-react';
import { type SchoolCustomer } from './operationsCustomers';
import { confirmDiscardOperationsDraft } from './operationsDialogs';
import ReportCardMiniPreview from './ReportCardMiniPreview';
import TermReportThemePhonePreview from './TermReportThemePhonePreview';
import {
  compileTermReportPromptsForProfile,
  countProfileOverrides,
  GENERAL_PROMPT_PROFILE_ID,
  getCardStyleMeta,
  getCoverStyleMeta,
  getOperationsSchoolTermReportConfig,
  getSchoolAssignedProfile,
  groupPromptSectionsByCategory,
  isSectionEnabledInProfile,
  readOperationsPromptProfileStore,
  readOperationsPromptTemplate,
  REPORT_CARD_STYLE_OPTIONS,
  REPORT_COVER_MODULE,
  REPORT_COVER_STYLE_OPTIONS,
  saveOperationsPromptProfileStore,
  setSchoolAssignedProfile,
  type OperationsPromptProfileStore,
  type ReportCardStyleId,
  type ReportCoverStyleId,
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
      name: `${school.name}专属模版`,
      description: `专用于「${school.name}」的期末报告模版，未自定义项继承默认配置。`,
      updatedAt: formatNow(),
      overrides: {},
    };
    setTermStoreDraft(current => setSchoolAssignedProfile(
      { ...current, profiles: [...current.profiles, created] },
      school.id,
      created.id,
    ));
    setEditingKey(null);
    Message.success(`已为「${school.name}」创建专属模版`);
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

  const updateTermSectionCardStyle = (sectionId: string, cardStyle?: ReportCardStyleId) => {
    updateActiveProfileOverrides(prev => {
      const nextStyles = { ...(prev.sectionCardStyles ?? {}) };
      if (!cardStyle) delete nextStyles[sectionId];
      else nextStyles[sectionId] = cardStyle;
      return { ...prev, sectionCardStyles: nextStyles };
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
          sectionEnabled: Object.fromEntries(
            Object.entries(profile.overrides.sectionEnabled ?? {}).filter(([, val]) => typeof val === 'boolean'),
          ),
          sections: Object.fromEntries(
            Object.entries(profile.overrides.sections ?? {}).filter(([, val]) => Boolean(val?.trim())),
          ),
          sectionCardStyles: Object.fromEntries(
            Object.entries(profile.overrides.sectionCardStyles ?? {}).filter(([, style]) => Boolean(style)),
          ),
          subjectDetail: profile.overrides.subjectDetail?.trim() || undefined,
        },
      })),
    };

    saveOperationsPromptProfileStore(cleanedTermStore);
    Message.success(`已保存「${school.name}」期末报告提示词配置`);
    onClose();
  };

  const sectionStatusMap = new Map(compiledTerm.sectionStatuses.map(item => [item.id, item]));
  const groupedSections = groupPromptSectionsByCategory(termTemplate.sectionModules);
  const includedSections = compiledTerm.sectionStatuses.filter(item => item.kind === 'section' && item.included);

  return (
    <Drawer
      visible
      width="min(840px, 94vw)"
      className="operations-pc-overlay"
      title={`期末报告提示词 · ${school.name}`}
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
                style={{ width: 240 }}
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
        </div>

        <Tabs activeTab={termDetailTab} onChange={key => setTermDetailTab(key as 'profile' | 'preview')}>
          <Tabs.TabPane key="profile" title="模版配置">
            <div className="ops-prompt-drawer-groups">
              {isTermGeneral && (
                <Alert
                  type="info"
                  content="当前引用「通用模版（平台默认）」。如需为本校定制封面样式、开放板块或提示词，请新建或切换至专属模版。"
                />
              )}

              {/* 封面 */}
              <section className="ops-tier-section">
                <h3 className="ops-tier-heading">封面</h3>
                <div className="ops-feature-list">
                  <div className={`ops-feature-row${activeTermProfile.overrides.coverStyle ? ' is-enabled' : ''}`}>
                    <div className="ops-feature-row-head">
                      <div className="ops-feature-row-title-group">
                        <span className="ops-feature-row-title">{REPORT_COVER_MODULE.name}</span>
                        <Tag size="small" color="green">
                          {getCoverStyleMeta(compiledTerm.resolvedCoverStyle).label}
                        </Tag>
                      </div>
                      {!isTermGeneral && (
                        <Select
                          size="small"
                          allowClear
                          style={{ width: 220 }}
                          placeholder={`继承默认（${getCoverStyleMeta(termTemplate.coverStyle).label}）`}
                          value={activeTermProfile.overrides.coverStyle}
                          onChange={val => updateActiveProfileOverrides(prev => ({
                            ...prev,
                            coverStyle: val as ReportCoverStyleId | undefined,
                          }))}
                          options={REPORT_COVER_STYLE_OPTIONS.map(item => ({
                            label: item.label,
                            value: item.value,
                          }))}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* 按报告分类展示各板块 */}
              {groupedSections.map(group => (
                <section key={group.categoryId} className="ops-tier-section">
                  <h3 className="ops-tier-heading">{group.label}</h3>
                  <div className="ops-feature-list">
                    {group.sections.map(mod => {
                      const sectionKey = mod.sectionKey || mod.sectionId;
                      const status = sectionStatusMap.get(mod.sectionId);
                      const enabledInProfile = isSectionEnabledInProfile(mod, activeTermProfile.overrides);
                      const included = Boolean(status?.included);
                      const rowKey = `section:${sectionKey}`;
                      const customValue = activeTermProfile.overrides.sections?.[mod.sectionId];
                      const customStyle = activeTermProfile.overrides.sectionCardStyles?.[mod.sectionId];
                      const hasTextOverride = customValue !== undefined;
                      const hasStyleOverride = Boolean(customStyle);
                      const isEditing = editingKey === rowKey;
                      const effectiveCardStyle = customStyle ?? mod.cardStyle;

                      return (
                        <div
                          key={sectionKey}
                          className={`ops-feature-row${included && (hasTextOverride || hasStyleOverride) ? ' is-enabled' : ''}${!enabledInProfile ? ' is-skipped' : ''}`}
                        >
                          <div className="ops-feature-row-head">
                            <div className="ops-feature-row-title-group">
                              {!isTermGeneral && (
                                <Switch
                                  size="small"
                                  checked={enabledInProfile}
                                  onChange={checked => updateActiveProfileOverrides(prev => ({
                                    ...prev,
                                    sectionEnabled: {
                                      ...(prev.sectionEnabled ?? {}),
                                      [sectionKey]: checked,
                                    },
                                  }))}
                                  aria-label={`在本校模版启用${mod.name}`}
                                />
                              )}
                              <span className="ops-feature-row-title">{mod.name}</span>
                              {!enabledInProfile ? (
                                <Tag size="small" color="gray">未启用</Tag>
                              ) : (
                                <>
                                  {hasStyleOverride && (
                                    <Tag size="small" color="gold">{getCardStyleMeta(effectiveCardStyle).label}</Tag>
                                  )}
                                  {hasTextOverride && <Tag size="small" color="arcoblue">定制提示词</Tag>}
                                </>
                              )}
                            </div>
                            {enabledInProfile && !isTermGeneral && (
                              <div className="ops-actions">
                                {(hasTextOverride || hasStyleOverride) && (
                                  <Button
                                    type="text"
                                    size="small"
                                    onClick={() => {
                                      updateTermSectionOverride(mod.sectionId, undefined);
                                      updateTermSectionCardStyle(mod.sectionId, undefined);
                                      if (isEditing) setEditingKey(null);
                                    }}
                                  >
                                    恢复默认
                                  </Button>
                                )}
                                <Button
                                  type="text"
                                  size="small"
                                  onClick={() => setEditingKey(isEditing ? null : rowKey)}
                                >
                                  {isEditing ? '收起' : '编辑'}
                                </Button>
                              </div>
                            )}
                          </div>
                          {isEditing && !isTermGeneral && enabledInProfile && (
                            <div className="ops-feature-subconfig" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                              <div className="ops-field-item" style={{ maxWidth: 360 }}>
                                <span className="ops-field-label">卡片风格（留空继承默认）</span>
                                <Select
                                  size="small"
                                  allowClear
                                  placeholder={`继承默认（${getCardStyleMeta(mod.cardStyle).label}）`}
                                  value={customStyle}
                                  onChange={val => updateTermSectionCardStyle(mod.sectionId, val as ReportCardStyleId | undefined)}
                                  options={REPORT_CARD_STYLE_OPTIONS.map(item => ({
                                    label: item.label,
                                    value: item.value,
                                  }))}
                                />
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

                    {group.categoryId === 'overview' && (() => {
                      const enabled = compiledTerm.subjectDetailExecution.enabled;
                      const customValue = activeTermProfile.overrides.subjectDetail;
                      const hasOverride = customValue !== undefined;
                      const isEditing = editingKey === 'subjectDetail';
                      return (
                        <div className={`ops-feature-row${enabled && hasOverride ? ' is-enabled' : ''}${!enabled ? ' is-skipped' : ''}`}>
                          <div className="ops-feature-row-head">
                            <div className="ops-feature-row-title-group">
                              <span className="ops-feature-row-title">{termTemplate.subjectDetailModule.name}</span>
                              {!enabled ? (
                                <Tag size="small" color="gray">未开启</Tag>
                              ) : hasOverride ? (
                                <Tag size="small" color="arcoblue">定制提示词</Tag>
                              ) : null}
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
                                    恢复默认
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
                                  {isEditing ? '收起' : '编辑'}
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
              ))}
            </div>
          </Tabs.TabPane>

          <Tabs.TabPane key="preview" title="拼装预览">
            <div className="ops-prompt-drawer-preview">
              <div className="ops-prompt-compiled-tabs">
                <Radio.Group
                  type="button"
                  size="small"
                  value={previewTask}
                  onChange={val => setPreviewTask(String(val) as 'visual' | 'overall' | 'subjectDetail')}
                >
                  <Radio value="visual">样式预览（封面 + {includedSections.length} 板块）</Radio>
                  <Radio value="overall">完整拼接提示词</Radio>
                  <Radio value="subjectDetail">
                    学科明细子提示词（{compiledTerm.subjectDetailExecution.enabled ? '已启用' : '未启用'}）
                  </Radio>
                </Radio.Group>

                {previewTask === 'visual' ? (
                  <div className="ops-preview-stage-split">
                    <TermReportThemePhonePreview
                      coverStyleId={compiledTerm.resolvedCoverStyle}
                    />
                    {includedSections.length > 0 ? (
                      <div className="ops-prompt-visual-gallery">
                        {includedSections.map(status => {
                          const sectionDef = termTemplate.sectionModules.find(item => item.sectionId === status.id);
                          return (
                            <ReportCardMiniPreview
                              key={status.id}
                              title={status.name}
                              category={status.category ?? 'guidance'}
                              cardStyle={status.resolvedCardStyle ?? 'style1_white'}
                              previewLayout={sectionDef?.previewLayout ?? 'numberedList'}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <Alert type="info" content="本校所有报告板块均已关闭。" />
                    )}
                  </div>
                ) : previewTask === 'overall' ? (
                  compiledTerm.overallPrompt ? (
                    <pre className="ops-code-block ops-code-block-tall">{compiledTerm.overallPrompt}</pre>
                  ) : (
                    <Alert type="info" content="当前无启用板块。" />
                  )
                ) : compiledTerm.subjectDetailExecution.enabled && compiledTerm.subjectDetailExecution.prompt ? (
                  <pre className="ops-code-block ops-code-block-tall">{compiledTerm.subjectDetailExecution.prompt}</pre>
                ) : (
                  <Alert
                    type="warning"
                    content={compiledTerm.subjectDetailExecution.skipReason || '学科明细报告未开启。'}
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
