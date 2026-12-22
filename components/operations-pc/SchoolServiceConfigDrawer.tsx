import React, { useMemo, useState } from 'react';
import { Alert, Button, Checkbox, Drawer, Message, Popover, Radio, Select, Switch } from '@arco-design/web-react';
import { HelpCircle } from 'lucide-react';
import { getSchoolAuthorizationStatus, type SchoolCustomer } from './operationsCustomers';
import { confirmDiscardOperationsDraft } from './operationsDialogs';
import {
  GENERAL_PROMPT_PROFILE_ID,
  getDefaultPromptProfileId,
  readOperationsPromptProfileStore,
  saveOperationsPromptProfileStore,
  setSchoolAssignedProfile,
} from './operationsTermReportPrompts';
import {
  classEvaluationCycleOptions,
  normalizeSchoolFeatures,
  SCHOOL_ACTION_LABELS,
  schoolFeatureCatalog,
  schoolFeatureSubgroupLabels,
  summarizeServiceConfigChanges,
  validateSchoolServiceConfig,
  vendingLoginMethodOptions,
  type ClassEvaluationCycle,
  type SchoolFeatureItem,
  type SchoolFeatureSubgroup,
  type SchoolServiceConfig,
  type VendingLoginMethod,
} from './operationsSchoolConfig';

interface SchoolServiceConfigDrawerProps {
  school: SchoolCustomer;
  onSave: (schoolId: string, config: SchoolServiceConfig) => void;
  onClose: () => void;
}

const addonSubgroups: SchoolFeatureSubgroup[] = ['ai', 'tools', 'hardware'];

export default function SchoolServiceConfigDrawer({ school, onSave, onClose }: SchoolServiceConfigDrawerProps) {
  const promptProfileStore = useMemo(() => readOperationsPromptProfileStore(), []);
  const promptProfiles = promptProfileStore.profiles;
  const defaultTemplateId = getDefaultPromptProfileId(promptProfileStore);
  const initialConfig = useMemo<SchoolServiceConfig>(() => JSON.parse(JSON.stringify(school.serviceConfig)), [school.serviceConfig]);
  const [draft, setDraft] = useState<SchoolServiceConfig>(() => JSON.parse(JSON.stringify(school.serviceConfig)));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedSet = useMemo(() => new Set(draft.enabledFeatures), [draft.enabledFeatures]);
  const diff = useMemo(() => summarizeServiceConfigChanges(initialConfig, draft), [initialConfig, draft]);
  const authStatus = getSchoolAuthorizationStatus(school);
  const baseFeatures = useMemo(() => schoolFeatureCatalog.filter(item => item.tier === 'base'), []);
  const addonFeatures = useMemo(() => schoolFeatureCatalog.filter(item => item.tier === 'addon'), []);

  const clearError = (key: string) => setErrors(current => {
    if (!current[key]) return current;
    const next = { ...current };
    delete next[key];
    return next;
  });

  const requestClose = () => {
    if (diff.changed) confirmDiscardOperationsDraft(onClose);
    else onClose();
  };

  const toggleFeature = (featureId: string, checked: boolean) => {
    setDraft(current => {
      const next = new Set(current.enabledFeatures);
      if (checked) next.add(featureId);
      else next.delete(featureId);
      return { ...current, enabledFeatures: normalizeSchoolFeatures([...next]) };
    });
    clearError('enabledFeatures');
    if (featureId === 'vending_terminal' && !checked) {
      clearError('vendingLoginMethods');
    }
  };

  const updateVending = (patch: Partial<SchoolServiceConfig['vending']>) => {
    setDraft(current => ({ ...current, vending: { ...current.vending, ...patch } }));
  };

  const handleSave = () => {
    const nextErrors = validateSchoolServiceConfig(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      Message.error(Object.values(nextErrors)[0]);
      return;
    }

    try {
      onSave(school.id, draft);
      const profileStore = readOperationsPromptProfileStore();
      const targetProfileId = draft.termReportTemplateId || GENERAL_PROMPT_PROFILE_ID;
      saveOperationsPromptProfileStore(setSchoolAssignedProfile(profileStore, school.id, targetProfileId));
      Message.success(`已保存「${school.name}」的${SCHOOL_ACTION_LABELS.serviceActivation}配置`);
      onClose();
    } catch (error) {
      Message.error(error instanceof Error ? error.message : '保存失败，请重试');
    }
  };

  const renderFeatureSubConfig = (item: SchoolFeatureItem) => {
    if (item.id === 'term_report' && selectedSet.has('term_report')) {
      const currentTemplateId = promptProfiles.some(profile => profile.id === draft.termReportTemplateId)
        ? draft.termReportTemplateId
        : defaultTemplateId;
      return (
        <div className="ops-feature-subconfig ops-editable-form">
          <div className="ops-subconfig-row">
            <span className="ops-subconfig-label">使用模版</span>
            <Select
              size="small"
              style={{ width: 240 }}
              value={currentTemplateId}
              onChange={value => setDraft(current => ({ ...current, termReportTemplateId: String(value) }))}
              options={promptProfiles.map(profile => ({
                label: profile.name,
                value: profile.id,
              }))}
              aria-label="选择期末报告模版"
            />
          </div>
        </div>
      );
    }

    if (item.id === 'class_evaluation' && selectedSet.has('class_evaluation')) {
      return (
        <div className="ops-feature-subconfig">
          <div className="ops-subconfig-row">
            <span className="ops-subconfig-label">记分周期</span>
            <Radio.Group
              type="button"
              size="small"
              value={draft.classEvaluationCycle}
              onChange={value => setDraft(current => ({ ...current, classEvaluationCycle: value as ClassEvaluationCycle }))}
              options={classEvaluationCycleOptions}
            />
          </div>
        </div>
      );
    }

    if (item.id === 'vending_terminal' && selectedSet.has('vending_terminal')) {
      return (
        <div className="ops-feature-subconfig">
          <div className="ops-subconfig-block">
            <div className="ops-subconfig-row ops-subconfig-row-top">
              <span className="ops-subconfig-label">登录方式</span>
              <div className="ops-subconfig-control">
                <Checkbox.Group
                  value={draft.vending.allowedLoginMethods}
                  onChange={values => {
                    updateVending({ allowedLoginMethods: values as VendingLoginMethod[] });
                    clearError('vendingLoginMethods');
                  }}
                >
                  <div className="ops-vending-login-options">
                    {vendingLoginMethodOptions.map(option => (
                      <Checkbox key={option.value} value={option.value}>{option.label}</Checkbox>
                    ))}
                  </div>
                </Checkbox.Group>
                {errors.vendingLoginMethods && <p className="ops-error-text" role="alert">{errors.vendingLoginMethods}</p>}
                <p className="ops-subconfig-hint">单台机柜可在学校后台「终端设备」于此范围内单独配置</p>
              </div>
            </div>
          </div>

          <div className="ops-subconfig-block ops-subconfig-divider">
            <div className="ops-subconfig-row ops-subconfig-row-top">
              <span className="ops-subconfig-label" id="ops-vending-alert-label">缺货提醒</span>
              <div className="ops-subconfig-control">
                <div className="ops-subconfig-switch-line">
                  <Switch
                    size="small"
                    checked={draft.vending.lowStockAlertEnabled}
                    aria-labelledby="ops-vending-alert-label"
                    onChange={checked => updateVending({ lowStockAlertEnabled: checked })}
                  />
                </div>
                {draft.vending.lowStockAlertEnabled && (
                  <p className="ops-subconfig-hint">提醒手机号在学校后台「终端设备」中填写，最多可配置 1 个。</p>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  const renderFeatureRow = (item: SchoolFeatureItem) => {
    const checked = selectedSet.has(item.id);
    const subConfig = renderFeatureSubConfig(item);
    return (
      <div key={item.id} className={`ops-feature-row${checked ? ' is-enabled' : ''}`}>
        <div className="ops-feature-row-head">
          <div className="ops-feature-row-title-group">
            <span id={`ops-feature-${item.id}`} className="ops-feature-row-title">{item.name}</span>
            <Popover
              trigger="click"
              position="top"
              title={item.helpTitle}
              content={(
                <div className="ops-feature-help-content">
                  {item.helpContent.map((line, index) => <p key={index}>{line}</p>)}
                </div>
              )}
            >
              <button
                type="button"
                className="ops-feature-help-btn"
                aria-label={`查看「${item.name}」详细说明`}
              >
                <HelpCircle size={15} aria-hidden="true" />
              </button>
            </Popover>
          </div>
          <Switch
            checked={checked}
            aria-labelledby={`ops-feature-${item.id}`}
            onChange={nextChecked => toggleFeature(item.id, nextChecked)}
          />
        </div>
        {subConfig}
      </div>
    );
  };

  return (
    <Drawer
      visible
      title={`${SCHOOL_ACTION_LABELS.serviceActivation} · ${school.name}`}
      width="min(620px, calc(100vw - 32px))"
      wrapClassName="operations-pc-overlay"
      className="ops-config-drawer"
      onCancel={requestClose}
      maskClosable
      focusLock
      autoFocus
      footer={(
        <div className="ops-drawer-footer is-end">
          <div className="ops-actions">
            <Button onClick={requestClose}>取消</Button>
            <Button type="primary" onClick={handleSave}>保存配置</Button>
          </div>
        </div>
      )}
    >
      <div className="ops-service-drawer">
        {(authStatus === '已到期' || school.status === '已停用') && (
          <Alert
            type="warning"
            content={`当前学校${school.status === '已停用' ? '已停用' : '授权已到期'}，配置保存后将在恢复合作时生效。`}
          />
        )}

        {errors.enabledFeatures && <p className="ops-error-text" role="alert">{errors.enabledFeatures}</p>}

        <section className="ops-tier-section" aria-labelledby="ops-tier-base">
          <h3 id="ops-tier-base" className="ops-tier-heading">基础功能</h3>
          <div className="ops-feature-list">
            {baseFeatures.map(renderFeatureRow)}
          </div>
        </section>

        <section className="ops-tier-section" aria-labelledby="ops-tier-addon">
          <h3 id="ops-tier-addon" className="ops-tier-heading">增值功能</h3>
          <div className="ops-addon-subgroups">
            {addonSubgroups.map(subgroup => {
              const items = addonFeatures.filter(item => item.subgroup === subgroup);
              if (!items.length) return null;
              return (
                <div key={subgroup} className="ops-addon-subgroup">
                  <h4>{schoolFeatureSubgroupLabels[subgroup]}</h4>
                  <div className="ops-feature-list">
                    {items.map(renderFeatureRow)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Drawer>
  );
}
