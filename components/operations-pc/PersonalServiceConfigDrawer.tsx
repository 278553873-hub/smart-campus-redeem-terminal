import React, { useMemo, useState } from 'react';
import { Alert, Button, Drawer, Message, Popover, Switch, Tag } from '@arco-design/web-react';
import { HelpCircle } from 'lucide-react';
import { confirmDiscardOperationsDraft } from './operationsDialogs';
import {
  normalizePersonalFeatures,
  personalFeatureCatalog,
  requiredPersonalFeatureIds,
  schoolFeatureSubgroupLabels,
  summarizePersonalServiceConfigChanges,
  validatePersonalServiceConfig,
  type PersonalServiceConfig,
  type SchoolFeatureItem,
  type SchoolFeatureSubgroup,
} from './operationsSchoolConfig';

interface PersonalServiceConfigDrawerProps {
  config: PersonalServiceConfig;
  onSave: (config: PersonalServiceConfig) => void;
  onClose: () => void;
}

const personalAddonSubgroups: SchoolFeatureSubgroup[] = ['ai', 'tools'];

const requiredPersonalFeatureSet = new Set<string>(requiredPersonalFeatureIds);

export default function PersonalServiceConfigDrawer({ config, onSave, onClose }: PersonalServiceConfigDrawerProps) {
  const initialConfig = useMemo<PersonalServiceConfig>(() => ({
    enabledFeatures: [...config.enabledFeatures],
  }), [config]);
  const [draft, setDraft] = useState<PersonalServiceConfig>(() => ({
    enabledFeatures: [...config.enabledFeatures],
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedSet = useMemo(() => new Set(draft.enabledFeatures), [draft.enabledFeatures]);
  const diff = useMemo(() => summarizePersonalServiceConfigChanges(initialConfig, draft), [initialConfig, draft]);
  const baseFeatures = useMemo(() => personalFeatureCatalog.filter(item => item.tier === 'base'), []);
  const addonFeatures = useMemo(() => personalFeatureCatalog.filter(item => item.tier === 'addon'), []);

  const requestClose = () => {
    if (diff.changed) confirmDiscardOperationsDraft(onClose);
    else onClose();
  };

  const toggleFeature = (featureId: string, checked: boolean) => {
    if (requiredPersonalFeatureSet.has(featureId)) return;
    setDraft(current => {
      const next = new Set(current.enabledFeatures);
      if (checked) next.add(featureId);
      else next.delete(featureId);
      return { ...current, enabledFeatures: normalizePersonalFeatures([...next]) };
    });
    setErrors(current => {
      if (!current.enabledFeatures) return current;
      const next = { ...current };
      delete next.enabledFeatures;
      return next;
    });
  };

  const handleSave = () => {
    const nextErrors = validatePersonalServiceConfig(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      Message.error(Object.values(nextErrors)[0]);
      return;
    }

    try {
      onSave(draft);
      Message.success('已保存个人版功能配置');
      onClose();
    } catch (error) {
      Message.error(error instanceof Error ? error.message : '保存失败，请重试');
    }
  };

  const renderFeatureRow = (item: SchoolFeatureItem) => {
    const isRequired = requiredPersonalFeatureSet.has(item.id);
    const checked = isRequired || selectedSet.has(item.id);
    return (
      <div key={item.id} className={`ops-feature-row${checked ? ' is-enabled' : ''}`}>
        <div className="ops-feature-row-head">
          <div className="ops-feature-row-title-group">
            <span id={`ops-personal-feature-${item.id}`} className="ops-feature-row-title">{item.name}</span>
            {isRequired && <Tag size="small" color="gray">必开</Tag>}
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
            disabled={isRequired}
            aria-labelledby={`ops-personal-feature-${item.id}`}
            onChange={nextChecked => toggleFeature(item.id, nextChecked)}
          />
        </div>
      </div>
    );
  };

  return (
    <Drawer
      visible
      title="个人版功能配置"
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
        <Alert
          type="info"
          content="以下配置对所有个人版教师账号统一生效，保存后将同步控制个人版小程序的功能开放范围。"
        />

        {errors.enabledFeatures && <p className="ops-error-text" role="alert">{errors.enabledFeatures}</p>}

        <section className="ops-tier-section" aria-labelledby="ops-personal-tier-base">
          <h3 id="ops-personal-tier-base" className="ops-tier-heading">基础功能</h3>
          <div className="ops-feature-list">
            {baseFeatures.map(renderFeatureRow)}
          </div>
        </section>

        <section className="ops-tier-section" aria-labelledby="ops-personal-tier-addon">
          <h3 id="ops-personal-tier-addon" className="ops-tier-heading">增值功能</h3>
          <div className="ops-addon-subgroups">
            {personalAddonSubgroups.map(subgroup => {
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
