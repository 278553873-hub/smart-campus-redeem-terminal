import React, { useMemo, useState } from 'react';
import {
  Alert, Button, Drawer, Input, Message, Modal, Select, Table, Tabs, Tag,
  type TableColumnProps,
} from '@arco-design/web-react';
import { Plus } from 'lucide-react';
import { createOperationsCustomers } from './operationsCustomers';
import { GENERAL_PROMPT_PROFILE_ID } from './operationsTermReportPrompts';
import {
  assignSchoolsToDomainProfile,
  bumpDomainVersion,
  countDomainProfileOverrides,
  getDomainAssignedProfile,
  listSchoolsUsingDomainProfile,
  type DomainPromptProfile,
  type GenericDomainPromptState,
  type PromptDomainMeta,
} from './operationsPromptDomains';

interface GenericDomainPromptWorkbenchProps {
  meta: PromptDomainMeta;
  domainState: GenericDomainPromptState;
  onChangeState: (next: GenericDomainPromptState) => void;
  onResetDomain: () => void;
}

const formatNow = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

/** 通用业务域提示词工作台：供月度报告、AI 班主任助理、AI 校长助理、学生评价分析、班级评价分析、学生初成像共用 */
export default function GenericDomainPromptWorkbench({
  meta,
  domainState,
  onChangeState,
  onResetDomain,
}: GenericDomainPromptWorkbenchProps) {
  const allSchools = useMemo(() => createOperationsCustomers().schools, []);
  const schoolOptions = useMemo(
    () => allSchools.map(item => ({ label: item.name, value: item.id })),
    [allSchools],
  );

  const [activeTab, setActiveTab] = useState<'modules' | 'profiles'>('modules');
  const [selectedModuleId, setSelectedModuleId] = useState<string>(domainState.modules[0]?.id ?? '');
  const [draftModules, setDraftModules] = useState(() => domainState.modules.map(item => ({ ...item })));

  // 同步切换业务域时的选中态
  React.useEffect(() => {
    setDraftModules(domainState.modules.map(item => ({ ...item })));
    setSelectedModuleId(domainState.modules[0]?.id ?? '');
    setActiveTab('modules');
  }, [domainState.domainId, domainState.version]);

  // 专属模版弹窗与编辑抽屉
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSchools, setNewSchools] = useState<string[]>([]);
  const [editingProfile, setEditingProfile] = useState<DomainPromptProfile | null>(null);
  const [editingModId, setEditingModId] = useState<string | null>(null);
  const [assignProfileId, setAssignProfileId] = useState<string | null>(null);
  const [assignSchoolIds, setAssignSchoolIds] = useState<string[]>([]);

  const isDirty = useMemo(
    () => JSON.stringify(draftModules) !== JSON.stringify(domainState.modules),
    [draftModules, domainState.modules],
  );
  const selectedModule = draftModules.find(item => item.id === selectedModuleId) ?? draftModules[0];

  const handlePublish = () => {
    const next: GenericDomainPromptState = {
      ...domainState,
      version: bumpDomainVersion(domainState.version),
      updatedAt: formatNow(),
      modules: draftModules,
    };
    onChangeState(next);
    Message.success(`已发布「${meta.name}」通用提示词 ${next.version}`);
  };

  const handleReset = () => {
    Modal.confirm({
      title: `恢复「${meta.name}」默认提示词`,
      content: '恢复后，该业务域的通用提示词与模版库将重置为平台内置标准内容，确定继续吗？',
      okText: '确认恢复',
      cancelText: '取消',
      onOk: () => {
        onResetDomain();
        Message.success(`已恢复「${meta.name}」默认配置`);
      },
    });
  };

  const handleCreateProfile = () => {
    const name = newName.trim();
    if (!name) {
      Message.warning('请填写专属模版名称');
      return;
    }
    const created: DomainPromptProfile = {
      id: `tpl-${domainState.domainId}-${Date.now()}`,
      name,
      description: newDesc.trim() || `基于「${meta.name}」通用模版创建，未自定义模块自动继承公版。`,
      updatedAt: formatNow(),
      moduleOverrides: {},
    };
    let nextState: GenericDomainPromptState = {
      ...domainState,
      profiles: [...domainState.profiles, created],
    };
    if (newSchools.length > 0) {
      nextState = assignSchoolsToDomainProfile(nextState, created.id, newSchools);
    }
    onChangeState(nextState);
    setCreateOpen(false);
    setNewName('');
    setNewDesc('');
    setNewSchools([]);
    setEditingProfile(JSON.parse(JSON.stringify(created)));
    setEditingModId(null);
    Message.success(`已新建专属模版「${created.name}」`);
  };

  const handleSaveEditingProfile = () => {
    if (!editingProfile) return;
    const cleanedOverrides = Object.fromEntries(
      Object.entries(editingProfile.moduleOverrides ?? {}).filter(([, val]) => Boolean(val?.trim())),
    );
    const updated: DomainPromptProfile = {
      ...editingProfile,
      name: editingProfile.name.trim() || '未命名专属模版',
      updatedAt: formatNow(),
      moduleOverrides: cleanedOverrides,
    };
    onChangeState({
      ...domainState,
      profiles: domainState.profiles.map(item => (item.id === updated.id ? updated : item)),
    });
    setEditingProfile(null);
    setEditingModId(null);
    Message.success(`已保存模版「${updated.name}」`);
  };

  const handleDeleteProfile = (profile: DomainPromptProfile) => {
    if (profile.isDefault || profile.id === GENERAL_PROMPT_PROFILE_ID) return;
    const bound = listSchoolsUsingDomainProfile(domainState, profile.id, allSchools);
    Modal.confirm({
      title: `删除专属模版「${profile.name}」`,
      content: bound.length > 0
        ? `当前有 ${bound.length} 所学校（${bound.map(s => s.name).join('、')}）正在引用该模版，删除后将自动切回「通用模版」，确定继续吗？`
        : '删除后不可恢复，确定继续吗？',
      okText: '确认删除',
      cancelText: '取消',
      okButtonProps: { status: 'danger' },
      onOk: () => {
        const nextBindings = { ...domainState.schoolBindings };
        Object.keys(nextBindings).forEach(schoolId => {
          if (nextBindings[schoolId] === profile.id) delete nextBindings[schoolId];
        });
        onChangeState({
          ...domainState,
          profiles: domainState.profiles.filter(item => item.id !== profile.id),
          schoolBindings: nextBindings,
        });
        Message.success(`已删除模版「${profile.name}」`);
      },
    });
  };

  const openAssignModal = (profileId: string) => {
    setAssignProfileId(profileId);
    setAssignSchoolIds(listSchoolsUsingDomainProfile(domainState, profileId, allSchools).map(item => item.id));
  };

  const handleSaveAssignSchools = () => {
    if (!assignProfileId) return;
    const next = assignSchoolsToDomainProfile(domainState, assignProfileId, assignSchoolIds);
    onChangeState(next);
    setAssignProfileId(null);
    Message.success('已更新模版引用学校');
  };

  const customProfileCount = domainState.profiles.filter(item => !item.isDefault).length;
  const schoolsOnCustom = allSchools.filter(
    school => getDomainAssignedProfile(domainState, school.id).id !== GENERAL_PROMPT_PROFILE_ID,
  ).length;

  const profileColumns: TableColumnProps<DomainPromptProfile>[] = [
    {
      title: '模版名称',
      dataIndex: 'name',
      width: 250,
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
      dataIndex: 'moduleOverrides',
      width: 190,
      render: (_, record) => {
        if (record.isDefault) return <Tag size="small" color="green">平台公版基准（{domainState.version}）</Tag>;
        const count = countDomainProfileOverrides(record);
        return count > 0
          ? <Tag size="small" color="arcoblue">自定义 {count} 个模块 · 其余继承</Tag>
          : <Tag size="small" color="gray">暂未自定义（全继承通用）</Tag>;
      },
    },
    {
      title: '引用学校',
      dataIndex: 'id',
      render: (_, record) => {
        const schools = listSchoolsUsingDomainProfile(domainState, record.id, allSchools);
        if (schools.length === 0) return <span className="ops-secondary">暂无学校引用</span>;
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
              编辑通用提示词
            </Button>
          ) : (
            <>
              <Button
                type="text"
                size="small"
                onClick={() => {
                  setEditingProfile(JSON.parse(JSON.stringify(record)));
                  setEditingModId(null);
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

  return (
    <>
      <Tabs
        className="ops-customer-tabs"
        activeTab={activeTab}
        onChange={key => setActiveTab(key as 'modules' | 'profiles')}
      >
        <Tabs.TabPane key="modules" title="通用提示词模块">
          <div className="operations-pc-list-content">
            <div className="ops-prompt-toolbar">
              <div className="ops-prompt-toolbar-meta">
                <Tag color="arcoblue">{domainState.version}</Tag>
                <span className="ops-secondary">最近更新：{domainState.updatedAt}</span>
                <span className="ops-secondary">{meta.description}</span>
                {isDirty && <Tag color="orangered">有未发布修改</Tag>}
              </div>
              <div className="ops-actions">
                <Button onClick={handleReset}>恢复默认</Button>
                <Button type="primary" disabled={!isDirty} onClick={handlePublish}>发布新版本</Button>
              </div>
            </div>

            <div className="ops-prompt-workbench">
              <aside className="ops-prompt-sidebar" aria-label={`${meta.name}提示词模块列表`}>
                <div className="ops-prompt-group">
                  <div className="ops-prompt-group-title">{meta.name} · 提示词模块（{draftModules.length}）</div>
                  {draftModules.map(mod => (
                    <button
                      key={mod.id}
                      type="button"
                      className={`ops-prompt-item${selectedModule?.id === mod.id ? ' is-active' : ''}`}
                      onClick={() => setSelectedModuleId(mod.id)}
                    >
                      <span>{mod.name}</span>
                      {mod.lockedGlobal && <Tag size="small" color="arcoblue">底座</Tag>}
                    </button>
                  ))}
                </div>
              </aside>

              {selectedModule && (
                <section className="ops-prompt-editor" aria-label="提示词编辑区">
                  <div className="ops-prompt-editor-head">
                    <div>
                      <div className="ops-prompt-editor-title">
                        <h2>{selectedModule.name}</h2>
                        <Tag size="small" color={selectedModule.lockedGlobal ? 'arcoblue' : 'green'}>
                          {selectedModule.badge}
                        </Tag>
                      </div>
                      <p className="ops-secondary ops-prompt-editor-summary">{selectedModule.summary}</p>
                    </div>
                  </div>

                  {selectedModule.outputFields && selectedModule.outputFields.length > 0 && (
                    <div className="ops-prompt-bindings">
                      <div className="ops-prompt-binding-item">
                        <span className="ops-secondary">绑定输出字段：</span>
                        {selectedModule.outputFields.map(field => (
                          <code key={field} className="ops-code-pill">{field}</code>
                        ))}
                      </div>
                    </div>
                  )}

                  <Input.TextArea
                    value={selectedModule.content}
                    onChange={val => setDraftModules(prev => prev.map(item => (
                      item.id === selectedModule.id ? { ...item, content: val } : item
                    )))}
                    autoSize={{ minRows: 10, maxRows: 20 }}
                    className="ops-prompt-textarea"
                    aria-label={`${selectedModule.name}提示词内容`}
                  />
                </section>
              )}
            </div>
          </div>
        </Tabs.TabPane>

        <Tabs.TabPane key="profiles" title={`提示词模版库（${domainState.profiles.length}）`}>
          <div className="operations-pc-list-content">
            <div className="ops-prompt-toolbar">
              <div className="ops-prompt-toolbar-meta">
                <span>
                  共 <strong>{domainState.profiles.length}</strong> 套模版（1 套通用 + <strong>{customProfileCount}</strong> 套专属）
                </span>
                <span className="ops-secondary">
                  当前共 <strong>{schoolsOnCustom} / {allSchools.length}</strong> 所学校引用专属模版，其余默认引用通用模版
                </span>
              </div>
              <Button type="primary" icon={<Plus size={14} />} onClick={() => setCreateOpen(true)}>
                新建专属模版
              </Button>
            </div>

            <Alert
              type="info"
              content={`针对「${meta.name}」场景，无特殊需求的学校默认引用「通用模版」；有校本或集团差异化诉求时新建专属模版并绑定引用学校，未自定义的模块继续自动继承通用模版升级。`}
              style={{ marginBottom: 16 }}
            />

            <Table
              rowKey="id"
              columns={profileColumns}
              data={domainState.profiles}
              pagination={false}
              border={false}
            />
          </div>
        </Tabs.TabPane>
      </Tabs>

      {/* 新建专属模版弹窗 */}
      <Modal
        visible={createOpen}
        title={`新建「${meta.name}」专属模版`}
        className="operations-pc-overlay"
        okText="创建并配置"
        cancelText="取消"
        onOk={handleCreateProfile}
        onCancel={() => setCreateOpen(false)}
      >
        <div className="ops-modal-form">
          <div className="ops-field-item">
            <span className="ops-field-label">模版名称 *</span>
            <Input
              placeholder={`例如：青禾实验小学${meta.shortName}模版`}
              value={newName}
              onChange={setNewName}
            />
          </div>
          <div className="ops-field-item">
            <span className="ops-field-label">模版说明</span>
            <Input.TextArea
              placeholder="简述该专属模版相对通用模版的定制侧重点"
              autoSize={{ minRows: 2, maxRows: 4 }}
              value={newDesc}
              onChange={setNewDesc}
            />
          </div>
          <div className="ops-field-item">
            <span className="ops-field-label">立即绑定引用学校（可多选）</span>
            <Select
              mode="multiple"
              placeholder="选择引用此模版的学校"
              value={newSchools}
              onChange={vals => setNewSchools(vals as string[])}
              options={schoolOptions}
            />
          </div>
        </div>
      </Modal>

      {/* 专属模版配置抽屉 */}
      {editingProfile && (
        <Drawer
          visible
          width="min(780px, 94vw)"
          className="operations-pc-overlay"
          title={`配置专属模版 · ${editingProfile.name}`}
          onCancel={() => setEditingProfile(null)}
          footer={(
            <div className="ops-drawer-footer">
              <span className="ops-drawer-footer-status">
                已自定义 {countDomainProfileOverrides(editingProfile)} 个模块，其余自动继承通用 {domainState.version}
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

            <div className="ops-feature-list">
              {domainState.modules.map(mod => {
                const customVal = editingProfile.moduleOverrides?.[mod.id];
                const hasCustom = customVal !== undefined;
                const isEditing = editingModId === mod.id;
                return (
                  <div key={mod.id} className={`ops-feature-row${hasCustom ? ' is-enabled' : ''}`}>
                    <div className="ops-feature-row-head">
                      <div className="ops-feature-row-title-group">
                        <span className="ops-feature-row-title">{mod.name}</span>
                        {mod.lockedGlobal ? (
                          <Tag size="small" color="arcoblue">全局底座 · 统一强制生效</Tag>
                        ) : (
                          <Tag size="small" color={hasCustom ? 'arcoblue' : 'gray'}>
                            {hasCustom ? '本模版自定义' : `继承通用 ${domainState.version}`}
                          </Tag>
                        )}
                      </div>
                      {!mod.lockedGlobal && (
                        <div className="ops-actions">
                          {hasCustom && (
                            <Button
                              type="text"
                              size="small"
                              onClick={() => {
                                setEditingProfile(prev => {
                                  if (!prev) return prev;
                                  const nextOverrides = { ...prev.moduleOverrides };
                                  delete nextOverrides[mod.id];
                                  return { ...prev, moduleOverrides: nextOverrides };
                                });
                                if (isEditing) setEditingModId(null);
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
                                  moduleOverrides: { ...prev.moduleOverrides, [mod.id]: mod.content },
                                } : prev));
                              }
                              setEditingModId(isEditing ? null : mod.id);
                            }}
                          >
                            {isEditing ? '收起' : hasCustom ? '编辑自定义' : '自定义此模块'}
                          </Button>
                        </div>
                      )}
                    </div>
                    {isEditing && !mod.lockedGlobal && (
                      <div className="ops-feature-subconfig">
                        <Input.TextArea
                          value={customVal ?? mod.content}
                          onChange={val => setEditingProfile(prev => (prev ? {
                            ...prev,
                            moduleOverrides: { ...prev.moduleOverrides, [mod.id]: val },
                          } : prev))}
                          autoSize={{ minRows: 5, maxRows: 12 }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </Drawer>
      )}

      {/* 管理引用学校弹窗 */}
      <Modal
        visible={Boolean(assignProfileId)}
        title={`管理引用学校 · ${domainState.profiles.find(item => item.id === assignProfileId)?.name ?? ''}`}
        className="operations-pc-overlay"
        okText="保存引用关系"
        cancelText="取消"
        onOk={handleSaveAssignSchools}
        onCancel={() => setAssignProfileId(null)}
      >
        <div className="ops-modal-form">
          <p className="ops-secondary" style={{ margin: 0 }}>
            勾选需要使用本模版的学校；取消勾选的学校将自动切回「通用模版（平台默认）」。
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
