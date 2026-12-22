import React, { useMemo, useState } from 'react';
import {
  Alert, Button, Drawer, Input, Message, Modal, Radio, Select, Switch, Tag,
} from '@arco-design/web-react';
import { Eye, PencilLine, RotateCcw } from 'lucide-react';
import ReportCardMiniPreview from './ReportCardMiniPreview';
import TermReportThemePhonePreview from './TermReportThemePhonePreview';
import {
  compileTermReportPromptsForProfile,
  COVER_SECTION_KEY,
  getCardStyleMeta,
  getCoverStyleMeta,
  groupPromptSectionsByCategory,
  isSectionEnabledInProfile,
  REPORT_CARD_STYLE_OPTIONS,
  REPORT_COVER_MODULE,
  REPORT_COVER_STYLE_OPTIONS,
  SUBJECT_DETAIL_SECTION_KEY,
  type PromptSectionModuleId,
  type ReportCardStyleId,
  type ReportCoverStyleId,
  type ReportPromptProfile,
  type TermReportPromptTemplate,
} from './operationsTermReportPrompts';
import {
  createDefaultTermReportConfig,
  type SubjectGradeDisplayMode,
} from '../../shared/termReportConfig';

type SelectedTemplateNode =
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
  const [selected, setSelected] = useState<SelectedTemplateNode>({ kind: 'cover', id: COVER_SECTION_KEY });
  const [isEditingNode, setIsEditingNode] = useState(false);

  // 编辑态局部草稿
  const [editCoverStyle, setEditCoverStyle] = useState<ReportCoverStyleId>(profile.overrides.coverStyle ?? template.coverStyle);
  const [editCardStyle, setEditCardStyle] = useState<ReportCardStyleId>('style1_white');
  const [editPromptText, setEditPromptText] = useState<string>('');

  // 模版基本信息（名称/备注）编辑态
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaName, setMetaName] = useState(profile.name);
  const [metaDesc, setMetaDesc] = useState(profile.description);

  // 模版内嵌「预览完整效果」弹窗
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [fullPreviewTab, setFullPreviewTab] = useState<'visual' | 'overall' | 'subjectDetail'>('visual');
  const [previewSubjectMode, setPreviewSubjectMode] = useState<SubjectGradeDisplayMode>('score_only');

  const groupedSections = useMemo(
    () => groupPromptSectionsByCategory(template.sectionModules),
    [template.sectionModules],
  );

  const selectedSection = useMemo(
    () => (selected.kind === 'section' ? template.sectionModules.find(item => item.sectionId === selected.id) : undefined),
    [template.sectionModules, selected],
  );

  // 为「预览完整效果」构造与本模版完全一致的全开学校配置快照
  const previewCompiledPlan = useMemo(() => {
    const config = createDefaultTermReportConfig();
    config.dataSources = config.dataSources.map(item => ({ ...item, enabled: true }));
    config.sections = config.sections.map(section => ({ ...section, enabled: true }));
    config.subjectDisplayMode = previewSubjectMode;
    return compileTermReportPromptsForProfile(template, profile, config);
  }, [template, profile, previewSubjectMode]);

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
    const cleanedEnabled = Object.fromEntries(
      Object.entries(nextOverrides.sectionEnabled ?? {}).filter(([, val]) => typeof val === 'boolean'),
    );
    onUpdateProfile({
      ...profile,
      updatedAt: formatNow(),
      overrides: {
        ...nextOverrides,
        sectionEnabled: cleanedEnabled,
        sections: cleanedSections,
        sectionCardStyles: cleanedStyles,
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
    if (selected.kind === 'cover') {
      setEditCoverStyle(profile.overrides.coverStyle ?? template.coverStyle);
    } else if (selected.kind === 'section' && selectedSection) {
      const sectionKey = selectedSection.sectionKey || selectedSection.sectionId;
      setEditCardStyle(profile.overrides.sectionCardStyles?.[sectionKey] ?? selectedSection.cardStyle);
      setEditPromptText(profile.overrides.sections?.[sectionKey] ?? selectedSection.content);
    } else if (selected.kind === 'subjectDetail') {
      setEditPromptText(profile.overrides.subjectDetail ?? template.subjectDetailModule.content);
    }
    setIsEditingNode(true);
  };

  const handleSaveNode = () => {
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
      const trimmedPrompt = editPromptText.trim();
      if (!trimmedPrompt) {
        Message.warning('板块提示词不能为空');
        return;
      }
      commitOverrides(
        prev => {
          const nextStyles = { ...(prev.sectionCardStyles ?? {}) };
          if (editCardStyle === selectedSection.cardStyle) delete nextStyles[sectionKey];
          else nextStyles[sectionKey] = editCardStyle;

          const nextSections = { ...(prev.sections ?? {}) };
          if (trimmedPrompt === selectedSection.content.trim()) delete nextSections[sectionKey];
          else nextSections[sectionKey] = trimmedPrompt;

          return {
            ...prev,
            sectionCardStyles: nextStyles,
            sections: nextSections,
          };
        },
        `已保存「${selectedSection.name}」配置`,
      );
      setIsEditingNode(false);
      return;
    }

    if (selected.kind === 'subjectDetail') {
      const trimmedPrompt = editPromptText.trim();
      if (!trimmedPrompt) {
        Message.warning('提示词不能为空');
        return;
      }
      commitOverrides(
        prev => ({
          ...prev,
          subjectDetail: trimmedPrompt === template.subjectDetailModule.content.trim() ? undefined : trimmedPrompt,
        }),
        `已保存「${template.subjectDetailModule.name}」配置`,
      );
      setIsEditingNode(false);
    }
  };

  const handleRestoreNodeDefault = () => {
    if (selected.kind === 'cover') {
      commitOverrides(prev => ({ ...prev, coverStyle: undefined }), '封面样式已恢复默认');
      setIsEditingNode(false);
      return;
    }
    if (selected.kind === 'section' && selectedSection) {
      const sectionKey = selectedSection.sectionKey || selectedSection.sectionId;
      commitOverrides(prev => {
        const nextSections = { ...(prev.sections ?? {}) };
        const nextStyles = { ...(prev.sectionCardStyles ?? {}) };
        delete nextSections[sectionKey];
        delete nextStyles[sectionKey];
        return { ...prev, sections: nextSections, sectionCardStyles: nextStyles };
      }, `「${selectedSection.name}」已恢复为板块库默认配置`);
      setIsEditingNode(false);
      return;
    }
    if (selected.kind === 'subjectDetail') {
      commitOverrides(prev => ({ ...prev, subjectDetail: undefined }), '已恢复默认提示词');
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
  const isCoverCustomized = Boolean(profile.overrides.coverStyle && profile.overrides.coverStyle !== template.coverStyle);

  const includedPreviewSections = previewCompiledPlan.sectionStatuses.filter(item => item.kind === 'section' && item.included);

  return (
    <>
      <Drawer
        visible
        width="min(1060px, 94vw)"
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
                  type="primary"
                  size="small"
                  icon={<Eye size={14} />}
                  onClick={() => setFullPreviewOpen(true)}
                >
                  预览完整效果
                </Button>
              </>
            )}
          </div>

          {/* 明确说明模版配置为学校可用上限，避免运营误解 */}
          <Alert
            type="info"
            content="此处配置的启用板块为学校的可用上限：仅开启的板块会对使用该模版的学校可见；学校端可在已开放范围内自行开关、排序及修改校本名称。"
          />

          {/* 左右双栏：左选板块（带启用开关）+ 右看预览态/点编辑进编辑态 */}
          <div className="ops-tpl-workbench">
            <aside className="ops-prompt-sidebar" aria-label="模版板块导航">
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
                              || profile.overrides.sectionCardStyles?.[sectionKey],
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
                            const customized = Boolean(profile.overrides.subjectDetail?.trim());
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

            <section className="ops-prompt-editor" aria-label="模版板块预览与编辑">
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

                  {isEditingNode && (
                    <div className="ops-editable-form" style={{ maxWidth: 320 }}>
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
                  )}

                  <div className="ops-cover-preview-stage">
                    <TermReportThemePhonePreview
                      coverStyleId={isEditingNode ? editCoverStyle : effectiveCoverStyle}
                      compact
                    />
                  </div>
                </>
              )}

              {selected.kind === 'section' && selectedSection && (() => {
                const sectionKey = selectedSection.sectionKey || selectedSection.sectionId;
                const enabled = isSectionEnabledInProfile(selectedSection, profile.overrides);
                const customStyle = profile.overrides.sectionCardStyles?.[sectionKey];
                const customPrompt = profile.overrides.sections?.[sectionKey];
                const effectiveCardStyle = customStyle ?? selectedSection.cardStyle;
                const effectivePrompt = customPrompt ?? selectedSection.content;
                const isCustomized = Boolean(customStyle || customPrompt?.trim());

                return (
                  <>
                    <div className="ops-prompt-editor-head">
                      <div className="ops-prompt-editor-title">
                        <h2>{selectedSection.name}</h2>
                        {enabled && (
                          <Tag size="small" color={isCustomized ? 'arcoblue' : 'gray'}>
                            {isCustomized ? '本模版已定制' : '跟随板块库默认'}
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
                          当前模版未启用「{selectedSection.name}」板块。
                        </p>
                        <Button
                          size="small"
                          type="primary"
                          onClick={() => handleToggleSectionEnabled(sectionKey, true)}
                        >
                          在本模版中启用
                        </Button>
                      </div>
                    ) : isEditingNode ? (
                      <div className="ops-editable-form" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div className="ops-field-item" style={{ maxWidth: 320 }}>
                          <span className="ops-field-label">卡片风格</span>
                          <Select
                            value={editCardStyle}
                            onChange={val => setEditCardStyle(val as ReportCardStyleId)}
                            options={REPORT_CARD_STYLE_OPTIONS.map(item => ({
                              label: item.label,
                              value: item.value,
                            }))}
                          />
                        </div>

                        <div className="ops-section-preview-drawer">
                          <ReportCardMiniPreview
                            title={selectedSection.name}
                            category={selectedSection.category}
                            cardStyle={editCardStyle}
                            dualMode
                          />
                        </div>

                        <div className="ops-field-item">
                          <span className="ops-field-label">本模版板块提示词</span>
                          <Input.TextArea
                            value={editPromptText}
                            onChange={setEditPromptText}
                            autoSize={{ minRows: 8, maxRows: 18 }}
                            className="ops-prompt-textarea"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="ops-preview-meta-row">
                          <span className="ops-preview-meta-chip">
                            <span className="ops-secondary">卡片风格：</span>
                            <strong>{getCardStyleMeta(effectiveCardStyle).label}</strong>
                          </span>
                        </div>

                        <div className="ops-section-preview-drawer">
                          <ReportCardMiniPreview
                            title={selectedSection.name}
                            category={selectedSection.category}
                            cardStyle={effectiveCardStyle}
                            dualMode
                          />
                        </div>

                        <div className="ops-field-item">
                          <span className="ops-field-label">当前生效提示词</span>
                          <pre className="ops-prompt-readonly-box">{effectivePrompt}</pre>
                        </div>
                      </>
                    )}
                  </>
                );
              })()}

              {selected.kind === 'subjectDetail' && (() => {
                const customPrompt = profile.overrides.subjectDetail;
                const effectivePrompt = customPrompt ?? template.subjectDetailModule.content;
                const isCustomized = Boolean(customPrompt?.trim());
                return (
                  <>
                    <div className="ops-prompt-editor-head">
                      <div className="ops-prompt-editor-title">
                        <h2>{template.subjectDetailModule.name}</h2>
                        <Tag size="small" color={isCustomized ? 'arcoblue' : 'gray'}>
                          {isCustomized ? '本模版已定制' : '跟随板块库默认'}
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
                      <div className="ops-editable-form ops-field-item">
                        <span className="ops-field-label">本模版学科明细提示词</span>
                        <Input.TextArea
                          value={editPromptText}
                          onChange={setEditPromptText}
                          autoSize={{ minRows: 10, maxRows: 20 }}
                          className="ops-prompt-textarea"
                        />
                      </div>
                    ) : (
                      <div className="ops-field-item">
                        <span className="ops-field-label">当前生效提示词</span>
                        <pre className="ops-prompt-readonly-box">{effectivePrompt}</pre>
                      </div>
                    )}
                  </>
                );
              })()}
            </section>
          </div>
        </div>
      </Drawer>

      {/* 模版内嵌「预览完整效果」弹窗（闭环验收手机端封面+卡片与最终拼装提示词） */}
      <Modal
        visible={fullPreviewOpen}
        title={`预览完整效果 · ${profile.name}`}
        className="operations-pc-overlay"
        style={{ width: 960, maxWidth: '94vw' }}
        footer={null}
        onCancel={() => setFullPreviewOpen(false)}
      >
        <div className="ops-prompt-compiled-tabs">
          <div className="ops-tpl-preview-toolbar">
            <Radio.Group
              type="button"
              size="small"
              value={fullPreviewTab}
              onChange={value => setFullPreviewTab(String(value) as 'visual' | 'overall' | 'subjectDetail')}
            >
              <Radio value="visual">手机端样式（封面 + {includedPreviewSections.length} 板块）</Radio>
              <Radio value="overall">完整拼接提示词</Radio>
              <Radio value="subjectDetail">学科明细子提示词</Radio>
            </Radio.Group>

            {fullPreviewTab === 'subjectDetail' && (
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

          {fullPreviewTab === 'visual' ? (
            <div className="ops-preview-stage-split">
              <TermReportThemePhonePreview
                coverStyleId={previewCompiledPlan.resolvedCoverStyle}
              />
              {includedPreviewSections.length > 0 ? (
                <div className="ops-prompt-visual-gallery">
                  {includedPreviewSections.map(status => {
                    const sectionDef = template.sectionModules.find(item => item.sectionId === status.id);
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
                <Alert type="info" content="本模版暂未启用任何报告板块。" />
              )}
            </div>
          ) : fullPreviewTab === 'overall' ? (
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
