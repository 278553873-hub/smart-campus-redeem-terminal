import React, { useMemo, useRef, useState } from 'react';
import { Alert, Button, Drawer, Input, Message, Popover, Radio, Switch } from '@arco-design/web-react';
import {
  ArrowDown, ArrowUp, Award, BarChart3, Bell, BookOpen, Check, Compass,
  Heart, ImagePlus, PenLine, Plus, School, Sparkles, Trash2, Trophy, Upload, User, Users, X,
  type LucideIcon,
} from 'lucide-react';
import type { SchoolCustomer } from './operationsCustomers';
import { confirmDiscardOperationsDraft } from './operationsDialogs';
import {
  calculateColorContrastRatio,
  createDefaultBottomNav,
  isValidHexColor,
  SCHOOL_ACTION_LABELS,
  schoolNavIconOptions,
  schoolSplashPresets,
  schoolThemePresets,
  validateSchoolBrandCustomization,
  type SchoolBottomNavItem,
  type SchoolBrandCustomization,
  type SchoolNavIconKey,
} from './operationsSchoolConfig';

const navIconComponents: Record<SchoolNavIconKey, LucideIcon> = {
  'pen-line': PenLine,
  sparkles: Sparkles,
  users: Users,
  school: School,
  'book-open': BookOpen,
  award: Award,
  trophy: Trophy,
  'bar-chart': BarChart3,
  compass: Compass,
  heart: Heart,
  bell: Bell,
  user: User,
};

const MAX_SPLASH_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_ICON_IMAGE_BYTES = 512 * 1024;
const DEFAULT_BOTTOM_NAV = createDefaultBottomNav().filter(item => item.enabled);

const readImageFile = (file: File, maxBytes: number): Promise<string> => new Promise((resolve, reject) => {
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
    reject(new Error('仅支持 PNG、JPG、WebP 或 SVG 格式'));
    return;
  }
  if (file.size > maxBytes) {
    reject(new Error(`图片不能超过 ${maxBytes >= 1024 * 1024 ? `${maxBytes / (1024 * 1024)}MB` : `${maxBytes / 1024}KB`}`));
    return;
  }
  const reader = new FileReader();
  reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('图片读取失败'));
  reader.onerror = () => reject(new Error('图片读取失败'));
  reader.readAsDataURL(file);
});

const renderNavIcon = (item: SchoolBottomNavItem, size: number) => {
  if (item.customIconUrl) {
    return <img src={item.customIconUrl} alt="" className="ops-nav-custom-icon" style={{ width: size, height: size }} />;
  }
  const Icon = navIconComponents[item.iconKey] ?? Sparkles;
  return <Icon size={size} aria-hidden="true" />;
};

interface SchoolCustomizationDrawerProps {
  school: SchoolCustomer;
  onSave: (schoolId: string, customization: SchoolBrandCustomization) => void;
  onClose: () => void;
}

export default function SchoolCustomizationDrawer({ school, onSave, onClose }: SchoolCustomizationDrawerProps) {
  const initialSnapshot = useMemo(() => JSON.stringify(school.brandCustomization), [school.brandCustomization]);
  const [draft, setDraft] = useState<SchoolBrandCustomization>(() => JSON.parse(initialSnapshot));
  const [previewMode, setPreviewMode] = useState<'home' | 'splash'>('home');
  const [activePreviewTab, setActivePreviewTab] = useState<SchoolBottomNavItem['id']>('record');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [iconPopoverId, setIconPopoverId] = useState<SchoolBottomNavItem['id'] | null>(null);
  const splashInputRef = useRef<HTMLInputElement>(null);
  const iconUploadTargetRef = useRef<SchoolBottomNavItem['id'] | null>(null);
  const iconInputRef = useRef<HTMLInputElement>(null);

  const isDirty = JSON.stringify(draft) !== initialSnapshot;
  const enabledTabs = useMemo(() => draft.bottomNav.filter(item => item.enabled), [draft.bottomNav]);
  const availableAddTabs = useMemo(() => draft.bottomNav.filter(item => !item.enabled), [draft.bottomNav]);
  const previewTabs = draft.bottomNavEnabled ? enabledTabs : DEFAULT_BOTTOM_NAV;
  const selectedPreviewTab = previewTabs.some(item => item.id === activePreviewTab)
    ? activePreviewTab
    : (previewTabs[0]?.id ?? 'record');
  const activeTabInfo = previewTabs.find(item => item.id === selectedPreviewTab) ?? previewTabs[0];
  const activeSplashPreset = schoolSplashPresets.find(item => item.key === draft.splash.presetKey) ?? schoolSplashPresets[0];

  const effectiveBgColor = draft.theme.enabled && isValidHexColor(draft.theme.backgroundColor)
    ? draft.theme.backgroundColor
    : '#F6F8FB';
  const effectivePrimaryColor = draft.theme.enabled && isValidHexColor(draft.theme.primaryColor)
    ? draft.theme.primaryColor
    : '#D48A00';
  const contrastRatio = useMemo(
    () => draft.theme.enabled ? calculateColorContrastRatio(draft.theme.primaryColor, draft.theme.backgroundColor) : null,
    [draft.theme.enabled, draft.theme.primaryColor, draft.theme.backgroundColor],
  );

  const clearError = (key: string) => setErrors(current => {
    if (!current[key]) return current;
    const next = { ...current };
    delete next[key];
    return next;
  });

  const requestClose = () => {
    if (isDirty) confirmDiscardOperationsDraft(onClose);
    else onClose();
  };

  const updateSplash = (patch: Partial<SchoolBrandCustomization['splash']>) => {
    setDraft(current => ({ ...current, splash: { ...current.splash, ...patch } }));
  };

  const updateTheme = (patch: Partial<SchoolBrandCustomization['theme']>) => {
    setDraft(current => ({ ...current, theme: { ...current.theme, ...patch } }));
  };

  const updateNavItem = (id: SchoolBottomNavItem['id'], patch: Partial<SchoolBottomNavItem>) => {
    setDraft(current => ({
      ...current,
      bottomNav: current.bottomNav.map(item => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const moveEnabledNavItem = (id: SchoolBottomNavItem['id'], delta: -1 | 1) => {
    setDraft(current => {
      const enabledIds = current.bottomNav.filter(item => item.enabled).map(item => item.id);
      const pos = enabledIds.indexOf(id);
      const targetPos = pos + delta;
      if (pos < 0 || targetPos < 0 || targetPos >= enabledIds.length) return current;
      const targetId = enabledIds[targetPos];
      const indexA = current.bottomNav.findIndex(item => item.id === id);
      const indexB = current.bottomNav.findIndex(item => item.id === targetId);
      const next = [...current.bottomNav];
      [next[indexA], next[indexB]] = [next[indexB], next[indexA]];
      return { ...current, bottomNav: next };
    });
  };

  const handleSplashUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readImageFile(file, MAX_SPLASH_IMAGE_BYTES);
      updateSplash({ mode: 'upload', imageDataUrl: dataUrl, imageName: file.name, enabled: true });
      clearError('splashImage');
      setPreviewMode('splash');
    } catch (error) {
      Message.error(error instanceof Error ? error.message : '上传失败');
    }
  };

  const triggerCustomIconUpload = (id: SchoolBottomNavItem['id']) => {
    iconUploadTargetRef.current = id;
    iconInputRef.current?.click();
  };

  const handleCustomIconUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const targetId = iconUploadTargetRef.current;
    event.target.value = '';
    if (!file || !targetId) return;
    try {
      const dataUrl = await readImageFile(file, MAX_ICON_IMAGE_BYTES);
      updateNavItem(targetId, { customIconUrl: dataUrl });
      setIconPopoverId(null);
      setPreviewMode('home');
    } catch (error) {
      Message.error(error instanceof Error ? error.message : '上传失败');
    }
  };

  const handleSave = () => {
    const nextErrors = validateSchoolBrandCustomization(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      Message.error(Object.values(nextErrors)[0]);
      return;
    }
    try {
      const cleaned: SchoolBrandCustomization = {
        ...draft,
        enabled: draft.splash.enabled || draft.bottomNavEnabled || draft.theme.enabled,
        splash: { ...draft.splash, slogan: draft.splash.slogan.trim() },
        bottomNav: draft.bottomNav.map(item => ({ ...item, label: item.label.trim() })),
        theme: {
          ...draft.theme,
          backgroundColor: draft.theme.backgroundColor.trim().toUpperCase(),
          primaryColor: draft.theme.primaryColor.trim().toUpperCase(),
        },
      };
      onSave(school.id, cleaned);
      Message.success(`已保存「${school.name}」的${SCHOOL_ACTION_LABELS.brandCustomization}`);
      onClose();
    } catch (error) {
      Message.error(error instanceof Error ? error.message : '保存失败，请重试');
    }
  };

  const previewBackground = `linear-gradient(180deg, color-mix(in oklab, ${effectivePrimaryColor} 14%, #ffffff) 0%, ${effectiveBgColor} 38%, ${effectiveBgColor} 100%)`;

  return (
    <Drawer
      visible
      title={`${SCHOOL_ACTION_LABELS.brandCustomization} · ${school.name}`}
      width="min(880px, calc(100vw - 32px))"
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
            <Button type="primary" onClick={handleSave}>保存设置</Button>
          </div>
        </div>
      )}
    >
      <input
        ref={splashInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="ops-visually-hidden"
        onChange={handleSplashUpload}
      />
      <input
        ref={iconInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="ops-visually-hidden"
        onChange={handleCustomIconUpload}
      />

      <div className="ops-custom-workbench">
        <div className="ops-custom-form-col">
          {/* 1. 专属启动页 */}
          <section className={`ops-feature-row${draft.splash.enabled ? ' is-enabled' : ''}`} aria-labelledby="ops-custom-splash">
            <div className="ops-feature-row-head">
              <span id="ops-custom-splash" className="ops-feature-row-title">专属启动页</span>
              <Switch
                checked={draft.splash.enabled}
                aria-labelledby="ops-custom-splash"
                onChange={checked => {
                  updateSplash({ enabled: checked });
                  clearError('splashImage');
                  clearError('splashSlogan');
                  setPreviewMode(checked ? 'splash' : 'home');
                }}
              />
            </div>

            {draft.splash.enabled && (
              <div className="ops-feature-subconfig">
                <div className="ops-subconfig-row ops-subconfig-row-top">
                  <span className="ops-subconfig-label">启动页图</span>
                  <div className="ops-subconfig-control">
                    <div className="ops-splash-compact-row">
                      {schoolSplashPresets.map(preset => {
                        const selected = draft.splash.mode === 'preset' && draft.splash.presetKey === preset.key;
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            className={`ops-splash-chip${selected ? ' is-selected' : ''}`}
                            onClick={() => {
                              updateSplash({ mode: 'preset', presetKey: preset.key });
                              clearError('splashImage');
                              setPreviewMode('splash');
                            }}
                          >
                            <span className="ops-splash-chip-swatch" style={{ background: preset.background }}>
                              <span style={{ background: preset.accent }} />
                            </span>
                            <span>{preset.name.replace('风', '')}</span>
                          </button>
                        );
                      })}
                      <Button
                        size="small"
                        type={draft.splash.mode === 'upload' && draft.splash.imageDataUrl ? 'primary' : 'outline'}
                        icon={<ImagePlus size={14} aria-hidden="true" />}
                        onClick={() => splashInputRef.current?.click()}
                      >
                        {draft.splash.imageDataUrl ? '更换图片' : '上传图片'}
                      </Button>
                      {draft.splash.imageDataUrl && (
                        <Button
                          size="small"
                          type="text"
                          status="danger"
                          icon={<Trash2 size={14} aria-hidden="true" />}
                          aria-label="清除上传图片"
                          onClick={() => updateSplash({ mode: 'preset', imageDataUrl: '', imageName: '' })}
                        />
                      )}
                    </div>
                    {draft.splash.mode === 'upload' && draft.splash.imageName && (
                      <span className="ops-subconfig-hint">{draft.splash.imageName}</span>
                    )}
                    {errors.splashImage && <p className="ops-error-text" role="alert">{errors.splashImage}</p>}
                  </div>
                </div>

                <div className="ops-subconfig-row">
                  <label className="ops-subconfig-label" htmlFor="ops-splash-slogan">标语</label>
                  <div className="ops-subconfig-control">
                    <Input
                      id="ops-splash-slogan"
                      size="small"
                      value={draft.splash.slogan}
                      maxLength={20}
                      placeholder="选填，最多 20 字"
                      error={Boolean(errors.splashSlogan)}
                      onFocus={() => setPreviewMode('splash')}
                      onChange={value => {
                        updateSplash({ slogan: value });
                        clearError('splashSlogan');
                      }}
                    />
                    {errors.splashSlogan && <p className="ops-error-text" role="alert">{errors.splashSlogan}</p>}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 2. 底部导航 */}
          <section className={`ops-feature-row${draft.bottomNavEnabled ? ' is-enabled' : ''}`} aria-labelledby="ops-custom-nav">
            <div className="ops-feature-row-head">
              <span id="ops-custom-nav" className="ops-feature-row-title">底部导航</span>
              <Switch
                checked={draft.bottomNavEnabled}
                aria-labelledby="ops-custom-nav"
                onChange={checked => {
                  setDraft(current => ({ ...current, bottomNavEnabled: checked }));
                  clearError('bottomNav');
                  setPreviewMode('home');
                }}
              />
            </div>

            {draft.bottomNavEnabled && (
              <div className="ops-feature-subconfig">
                {errors.bottomNav && <p className="ops-error-text" role="alert">{errors.bottomNav}</p>}

                <div className="ops-nav-compact-list">
                  {enabledTabs.map((item, index) => {
                    const labelError = errors[`navLabel:${item.id}`];
                    const canRemove = !item.locked && enabledTabs.length > 2;
                    return (
                      <div key={item.id} className="ops-nav-compact-row">
                        <div className="ops-nav-compact-main">
                          <Popover
                            trigger="click"
                            position="bottom"
                            popupVisible={iconPopoverId === item.id}
                            onVisibleChange={visible => setIconPopoverId(visible ? item.id : null)}
                            content={(
                              <div className="ops-icon-picker-panel">
                                <div className="ops-icon-picker-grid">
                                  {schoolNavIconOptions.map(option => {
                                    const Icon = navIconComponents[option.key];
                                    const active = !item.customIconUrl && item.iconKey === option.key;
                                    return (
                                      <button
                                        key={option.key}
                                        type="button"
                                        className={`ops-icon-picker-option${active ? ' is-selected' : ''}`}
                                        onClick={() => {
                                          updateNavItem(item.id, { iconKey: option.key, customIconUrl: undefined });
                                          setIconPopoverId(null);
                                          setPreviewMode('home');
                                        }}
                                      >
                                        <Icon size={16} aria-hidden="true" />
                                        <span>{option.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                                <div className="ops-icon-picker-footer">
                                  <Button
                                    size="mini"
                                    type="outline"
                                    icon={<Upload size={12} aria-hidden="true" />}
                                    onClick={() => triggerCustomIconUpload(item.id)}
                                  >
                                    上传图标
                                  </Button>
                                  {item.customIconUrl && (
                                    <Button
                                      size="mini"
                                      type="text"
                                      onClick={() => updateNavItem(item.id, { customIconUrl: undefined })}
                                    >
                                      恢复预设
                                    </Button>
                                  )}
                                </div>
                              </div>
                            )}
                          >
                            <button
                              type="button"
                              className="ops-nav-icon-btn"
                              aria-label={`更换「${item.slotName}」图标`}
                              title="更换图标"
                            >
                              {renderNavIcon(item, 16)}
                            </button>
                          </Popover>

                          <Input
                            size="small"
                            value={item.label}
                            maxLength={4}
                            placeholder={item.slotName}
                            aria-label={`${item.slotName}按钮名称`}
                            aria-invalid={Boolean(labelError)}
                            error={Boolean(labelError)}
                            onFocus={() => {
                              setPreviewMode('home');
                              setActivePreviewTab(item.id);
                            }}
                            onChange={value => {
                              updateNavItem(item.id, { label: value });
                              clearError(`navLabel:${item.id}`);
                            }}
                          />

                          <div className="ops-nav-order-actions">
                            <Button
                              type="text"
                              size="mini"
                              disabled={index === 0}
                              aria-label={`上移${item.slotName}`}
                              icon={<ArrowUp size={14} aria-hidden="true" />}
                              onClick={() => moveEnabledNavItem(item.id, -1)}
                            />
                            <Button
                              type="text"
                              size="mini"
                              disabled={index === enabledTabs.length - 1}
                              aria-label={`下移${item.slotName}`}
                              icon={<ArrowDown size={14} aria-hidden="true" />}
                              onClick={() => moveEnabledNavItem(item.id, 1)}
                            />
                            <Button
                              type="text"
                              size="mini"
                              disabled={!canRemove}
                              aria-label={`移除${item.slotName}`}
                              icon={<X size={14} aria-hidden="true" />}
                              onClick={() => {
                                updateNavItem(item.id, { enabled: false });
                                clearError('bottomNav');
                              }}
                            />
                          </div>
                        </div>
                        {labelError && <p className="ops-error-text ops-nav-row-error" role="alert">{labelError}</p>}
                      </div>
                    );
                  })}
                </div>

                {availableAddTabs.length > 0 && (
                  <div className="ops-nav-add-bar">
                    {availableAddTabs.map(item => (
                      <Button
                        key={item.id}
                        size="mini"
                        type="outline"
                        icon={<Plus size={12} aria-hidden="true" />}
                        onClick={() => {
                          updateNavItem(item.id, { enabled: true });
                          setPreviewMode('home');
                          setActivePreviewTab(item.id);
                        }}
                      >
                        添加{item.slotName}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 3. 背景主题色 */}
          <section className={`ops-feature-row${draft.theme.enabled ? ' is-enabled' : ''}`} aria-labelledby="ops-custom-theme">
            <div className="ops-feature-row-head">
              <span id="ops-custom-theme" className="ops-feature-row-title">背景主题色</span>
              <Switch
                checked={draft.theme.enabled}
                aria-labelledby="ops-custom-theme"
                onChange={checked => {
                  updateTheme({ enabled: checked });
                  clearError('backgroundColor');
                  clearError('primaryColor');
                  setPreviewMode('home');
                }}
              />
            </div>

            {draft.theme.enabled && (
              <div className="ops-feature-subconfig">
                <div className="ops-theme-swatch-row" role="radiogroup" aria-label="预设主题色">
                  {schoolThemePresets.map(preset => {
                    const selected = draft.theme.backgroundColor.toUpperCase() === preset.backgroundColor.toUpperCase()
                      && draft.theme.primaryColor.toUpperCase() === preset.primaryColor.toUpperCase();
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`ops-theme-chip${selected ? ' is-selected' : ''}`}
                        onClick={() => {
                          updateTheme({ presetKey: preset.key, backgroundColor: preset.backgroundColor, primaryColor: preset.primaryColor });
                          clearError('backgroundColor');
                          clearError('primaryColor');
                          setPreviewMode('home');
                        }}
                      >
                        <span className="ops-color-swatch" style={{ backgroundColor: preset.primaryColor }} aria-hidden="true" />
                        <span>{preset.name}</span>
                        {selected && <Check size={13} className="ops-selected-mark" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                <div className="ops-color-inputs-grid">
                  <div className="ops-color-field">
                    <label htmlFor="ops-bg-hex">背景色</label>
                    <div className="ops-color-input-row">
                      <input
                        type="color"
                        aria-label="选择背景色"
                        className="ops-native-color-picker"
                        value={isValidHexColor(draft.theme.backgroundColor) ? draft.theme.backgroundColor : '#F6F8FB'}
                        onChange={event => {
                          updateTheme({ presetKey: 'custom', backgroundColor: event.target.value.toUpperCase() });
                          clearError('backgroundColor');
                          setPreviewMode('home');
                        }}
                      />
                      <Input
                        id="ops-bg-hex"
                        size="small"
                        value={draft.theme.backgroundColor}
                        maxLength={7}
                        error={Boolean(errors.backgroundColor)}
                        aria-invalid={Boolean(errors.backgroundColor)}
                        onChange={value => {
                          updateTheme({ presetKey: 'custom', backgroundColor: value.toUpperCase() });
                          clearError('backgroundColor');
                          setPreviewMode('home');
                        }}
                      />
                    </div>
                    {errors.backgroundColor && <p className="ops-error-text" role="alert">{errors.backgroundColor}</p>}
                  </div>

                  <div className="ops-color-field">
                    <label htmlFor="ops-primary-hex">主色</label>
                    <div className="ops-color-input-row">
                      <input
                        type="color"
                        aria-label="选择主色"
                        className="ops-native-color-picker"
                        value={isValidHexColor(draft.theme.primaryColor) ? draft.theme.primaryColor : '#D48A00'}
                        onChange={event => {
                          updateTheme({ presetKey: 'custom', primaryColor: event.target.value.toUpperCase() });
                          clearError('primaryColor');
                          setPreviewMode('home');
                        }}
                      />
                      <Input
                        id="ops-primary-hex"
                        size="small"
                        value={draft.theme.primaryColor}
                        maxLength={7}
                        error={Boolean(errors.primaryColor)}
                        aria-invalid={Boolean(errors.primaryColor)}
                        onChange={value => {
                          updateTheme({ presetKey: 'custom', primaryColor: value.toUpperCase() });
                          clearError('primaryColor');
                          setPreviewMode('home');
                        }}
                      />
                    </div>
                    {errors.primaryColor && <p className="ops-error-text" role="alert">{errors.primaryColor}</p>}
                  </div>
                </div>

                {contrastRatio !== null && contrastRatio < 3 && (
                  <Alert type="warning" content={`主色与背景色对比度为 ${contrastRatio}:1，建议调深主色以保证清晰度。`} />
                )}
              </div>
            )}
          </section>
        </div>

        {/* 右侧：实时小程序预览 */}
        <aside className="ops-custom-preview-col" aria-label="小程序实时预览">
          <div className="ops-custom-preview-sticky">
            <Radio.Group
              type="button"
              size="small"
              value={previewMode}
              onChange={value => setPreviewMode(value as 'home' | 'splash')}
            >
              <Radio value="home">首页</Radio>
              <Radio value="splash">启动页</Radio>
            </Radio.Group>

            <div className="ops-phone-frame">
              <div className="ops-phone-status-bar">
                <span>09:41</span>
                <span className="ops-phone-capsule" aria-hidden="true">••• | ◎</span>
              </div>

              {previewMode === 'splash' ? (
                <div
                  className="ops-phone-splash"
                  style={draft.splash.enabled && draft.splash.mode === 'upload' && draft.splash.imageDataUrl
                    ? { backgroundImage: `url(${draft.splash.imageDataUrl})` }
                    : { background: draft.splash.enabled ? activeSplashPreset.background : 'linear-gradient(165deg, #FFF7E0 0%, #F6F8FB 100%)' }}
                >
                  <span className="ops-phone-skip-pill">跳过 3s</span>
                  {!(draft.splash.enabled && draft.splash.mode === 'upload' && draft.splash.imageDataUrl) && (
                    <div className="ops-phone-splash-center">
                      <div
                        className="ops-phone-school-emblem"
                        style={{ backgroundColor: draft.splash.enabled ? activeSplashPreset.accent : '#D48A00' }}
                      >
                        {school.name.slice(0, 1)}
                      </div>
                      <strong>{school.name}</strong>
                      <p>{draft.splash.enabled ? (draft.splash.slogan.trim() || '看见每一次成长') : '默认启动页'}</p>
                    </div>
                  )}
                  {draft.splash.enabled && draft.splash.mode === 'upload' && draft.splash.imageDataUrl && draft.splash.slogan.trim() && (
                    <div className="ops-phone-splash-overlay-caption">{draft.splash.slogan.trim()}</div>
                  )}
                </div>
              ) : (
                <div className="ops-phone-home" style={{ background: previewBackground }}>
                  <div className="ops-phone-nav-header">
                    <strong>{activeTabInfo?.label || '记录'}</strong>
                    <span>{school.name}</span>
                  </div>

                  <div className="ops-phone-demo-cards">
                    <div className="ops-phone-hero-card">
                      <span
                        className="ops-phone-hero-badge"
                        style={{ backgroundColor: `color-mix(in oklab, ${effectivePrimaryColor} 16%, #ffffff)`, color: effectivePrimaryColor }}
                      >
                        {school.schoolType}
                      </span>
                      <div className="ops-phone-skeleton-title" />
                      <div className="ops-phone-skeleton-line" />
                    </div>
                    <div className="ops-phone-demo-card">
                      <div className="ops-phone-skeleton-line is-short" />
                      <div className="ops-phone-skeleton-line" />
                    </div>
                    <div className="ops-phone-demo-card">
                      <div className="ops-phone-skeleton-line is-short" />
                      <div className="ops-phone-skeleton-line" />
                    </div>
                  </div>

                  <nav className="ops-phone-tabbar" aria-label="底部导航预览">
                    {previewTabs.map(item => {
                      const active = item.id === selectedPreviewTab;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`ops-phone-tabbar-item${active ? ' is-active' : ''}`}
                          style={active ? { color: effectivePrimaryColor } : undefined}
                          onClick={() => setActivePreviewTab(item.id)}
                        >
                          {renderNavIcon(item, 18)}
                          <span>{item.label || item.slotName}</span>
                        </button>
                      );
                    })}
                  </nav>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </Drawer>
  );
}
