import React, { useMemo, useRef, useState } from 'react';
import { Button, Drawer, Input, Message, Popover, Radio, Select, Switch } from '@arco-design/web-react';
import {
  Award, BarChart3, Bell, BookOpen, Compass, Heart, ImagePlus, PenLine, RotateCcw,
  School, Sparkles, Trophy, Upload, User, Users,
  type LucideIcon,
} from 'lucide-react';
import PlatformBrandMark from '../PlatformBrandMark';
import type { SchoolCustomer } from './operationsCustomers';
import { confirmDiscardOperationsDraft } from './operationsDialogs';
import {
  createDefaultBottomNav,
  getSchoolPageBackgroundOption,
  SCHOOL_ACTION_LABELS,
  schoolNavIconOptions,
  schoolPageBackgroundOptions,
  schoolTermReportTemplateOptions,
  validateSchoolBrandCustomization,
  type SchoolBottomNavItem,
  type SchoolBrandCustomization,
  type SchoolNavIconKey,
  type SchoolPageBackgroundKey,
  type SchoolTermReportTemplateKey,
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
const MAX_REPORT_COVER_BYTES = 5 * 1024 * 1024;
const MAX_ICON_IMAGE_BYTES = 512 * 1024;
const DEFAULT_BOTTOM_NAV = createDefaultBottomNav();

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
  const [previewMode, setPreviewMode] = useState<'home' | 'splash' | 'termReport'>('home');
  const [activePreviewTab, setActivePreviewTab] = useState<SchoolBottomNavItem['id']>('record');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [iconPopoverId, setIconPopoverId] = useState<SchoolBottomNavItem['id'] | null>(null);
  const splashInputRef = useRef<HTMLInputElement>(null);
  const iconUploadTargetRef = useRef<SchoolBottomNavItem['id'] | null>(null);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const reportCoverInputRef = useRef<HTMLInputElement>(null);
  const reportLogoInputRef = useRef<HTMLInputElement>(null);

  const isDirty = JSON.stringify(draft) !== initialSnapshot;
  const previewTabs = draft.bottomNavEnabled ? draft.bottomNav : DEFAULT_BOTTOM_NAV;
  const activeTabInfo = previewTabs.find(item => item.id === activePreviewTab) ?? previewTabs[0];

  const activeBackground = draft.pageBackground.enabled
    ? getSchoolPageBackgroundOption(draft.pageBackground.gradientKey)
    : schoolPageBackgroundOptions[0];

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

  const updatePageBackground = (patch: Partial<SchoolBrandCustomization['pageBackground']>) => {
    setDraft(current => ({ ...current, pageBackground: { ...current.pageBackground, ...patch } }));
  };

  const updateTermReport = (patch: Partial<SchoolBrandCustomization['termReport']>) => {
    setDraft(current => ({ ...current, termReport: { ...current.termReport, ...patch } }));
  };

  const updateNavItem = (id: SchoolBottomNavItem['id'], patch: Partial<SchoolBottomNavItem>) => {
    setDraft(current => ({
      ...current,
      bottomNav: current.bottomNav.map(item => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleSplashUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readImageFile(file, MAX_SPLASH_IMAGE_BYTES);
      updateSplash({ imageDataUrl: dataUrl, imageName: file.name, enabled: true });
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

  const handleReportImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
    slot: 'cover' | 'logo',
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readImageFile(file, slot === 'cover' ? MAX_REPORT_COVER_BYTES : MAX_SPLASH_IMAGE_BYTES);
      if (slot === 'cover') {
        updateTermReport({ coverEnabled: true, coverImageDataUrl: dataUrl, coverImageName: file.name });
      } else {
        updateTermReport({ coverEnabled: true, logoImageDataUrl: dataUrl, logoImageName: file.name });
      }
      clearError('termReportCover');
      setPreviewMode('termReport');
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
        enabled: draft.splash.enabled || draft.bottomNavEnabled || draft.pageBackground.enabled || draft.termReport.enabled,
        splash: {
          ...draft.splash,
          title: draft.splash.title.trim(),
          slogan: draft.splash.slogan.trim(),
        },
        bottomNav: draft.bottomNav.map(item => ({ ...item, label: item.label.trim() })),
        termReport: {
          ...draft.termReport,
          prefaceTitle: draft.termReport.prefaceTitle.trim(),
          prefaceContent: draft.termReport.prefaceContent.trim(),
          prefaceSignature: draft.termReport.prefaceSignature.trim(),
        },
      };
      onSave(school.id, cleaned);
      Message.success(`已保存「${school.name}」的${SCHOOL_ACTION_LABELS.brandCustomization}`);
      onClose();
    } catch (error) {
      Message.error(error instanceof Error ? error.message : '保存失败，请重试');
    }
  };

  const splashTitle = draft.splash.enabled ? (draft.splash.title.trim() || school.name) : '乐途AI智慧教育';
  const splashSlogan = draft.splash.enabled ? draft.splash.slogan.trim() : '';
  const isFootprintTemplate = draft.termReport.enabled && draft.termReport.templateKey === 'custom-footprint';
  const showCustomCover = draft.termReport.enabled && draft.termReport.coverEnabled;
  const showCustomPreface = draft.termReport.enabled && draft.termReport.prefaceEnabled;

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
      <input
        ref={reportCoverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="ops-visually-hidden"
        onChange={event => handleReportImageUpload(event, 'cover')}
      />
      <input
        ref={reportLogoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="ops-visually-hidden"
        onChange={event => handleReportImageUpload(event, 'logo')}
      />

      <div className="ops-custom-workbench">
        <div className="ops-custom-form-col">
          {/* 1. 启动页 */}
          <section className={`ops-feature-row${draft.splash.enabled ? ' is-enabled' : ''}`} aria-labelledby="ops-custom-splash">
            <div className="ops-feature-row-head">
              <span id="ops-custom-splash" className="ops-feature-row-title">启动页</span>
              <Switch
                checked={draft.splash.enabled}
                aria-labelledby="ops-custom-splash"
                onChange={checked => {
                  updateSplash({ enabled: checked });
                  clearError('splashTitle');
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
                    <div className="ops-splash-image-control">
                      <div className="ops-splash-thumb-box" aria-hidden="true">
                        {draft.splash.imageDataUrl ? (
                          <img src={draft.splash.imageDataUrl} alt="" className="ops-splash-thumb-img" />
                        ) : (
                          <div className="ops-splash-default-mark">
                            <PlatformBrandMark size={20} />
                          </div>
                        )}
                      </div>
                      <div className="ops-splash-image-actions">
                        <span className="ops-splash-image-name">
                          {draft.splash.imageDataUrl ? (draft.splash.imageName || '已上传自定义图') : '默认产品图标'}
                        </span>
                        <div className="ops-actions">
                          <Button
                            size="mini"
                            type="outline"
                            icon={<ImagePlus size={13} aria-hidden="true" />}
                            onClick={() => splashInputRef.current?.click()}
                          >
                            {draft.splash.imageDataUrl ? '更换图片' : '上传图片'}
                          </Button>
                          {draft.splash.imageDataUrl && (
                            <Button
                              size="mini"
                              type="text"
                              icon={<RotateCcw size={13} aria-hidden="true" />}
                              onClick={() => {
                                updateSplash({ imageDataUrl: '', imageName: '' });
                                setPreviewMode('splash');
                              }}
                            >
                              恢复默认
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="ops-subconfig-row">
                  <label className="ops-subconfig-label" htmlFor="ops-splash-title">标题</label>
                  <div className="ops-subconfig-control">
                    <Input
                      id="ops-splash-title"
                      size="small"
                      value={draft.splash.title}
                      maxLength={20}
                      placeholder="输入启动页标题，最多 20 字"
                      error={Boolean(errors.splashTitle)}
                      aria-invalid={Boolean(errors.splashTitle)}
                      onFocus={() => setPreviewMode('splash')}
                      onChange={value => {
                        updateSplash({ title: value });
                        clearError('splashTitle');
                      }}
                    />
                    {errors.splashTitle && <p className="ops-error-text" role="alert">{errors.splashTitle}</p>}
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
                      aria-invalid={Boolean(errors.splashSlogan)}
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

          {/* 2. 底部导航（固定 3 项：记录、班级、我的，仅可改图标与名称） */}
          <section className={`ops-feature-row${draft.bottomNavEnabled ? ' is-enabled' : ''}`} aria-labelledby="ops-custom-nav">
            <div className="ops-feature-row-head">
              <span id="ops-custom-nav" className="ops-feature-row-title">底部导航</span>
              <Switch
                checked={draft.bottomNavEnabled}
                aria-labelledby="ops-custom-nav"
                onChange={checked => {
                  setDraft(current => ({ ...current, bottomNavEnabled: checked }));
                  setPreviewMode('home');
                }}
              />
            </div>

            {draft.bottomNavEnabled && (
              <div className="ops-feature-subconfig">
                <div className="ops-nav-fixed-header" aria-hidden="true">
                  <span>原始名称</span>
                  <span>图标</span>
                  <span>显示名称</span>
                </div>
                <div className="ops-nav-compact-list">
                  {draft.bottomNav.map(item => {
                    const labelError = errors[`navLabel:${item.id}`];
                    return (
                      <div key={item.id} className="ops-nav-compact-row">
                        <div className="ops-nav-fixed-row">
                          <span className="ops-nav-original-name">{item.originalName}</span>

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
                              aria-label={`更换「${item.originalName}」图标`}
                              title="更换图标"
                            >
                              {renderNavIcon(item, 16)}
                            </button>
                          </Popover>

                          <Input
                            size="small"
                            value={item.label}
                            maxLength={4}
                            placeholder={item.originalName}
                            aria-label={`${item.originalName}显示名称`}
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
                        </div>
                        {labelError && <p className="ops-error-text ops-nav-row-error" role="alert">{labelError}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 3. 页面背景（下拉选择渐变颜色） */}
          <section className={`ops-feature-row${draft.pageBackground.enabled ? ' is-enabled' : ''}`} aria-labelledby="ops-custom-bg">
            <div className="ops-feature-row-head">
              <span id="ops-custom-bg" className="ops-feature-row-title">页面背景</span>
              <Switch
                checked={draft.pageBackground.enabled}
                aria-labelledby="ops-custom-bg"
                onChange={checked => {
                  updatePageBackground({ enabled: checked });
                  clearError('pageBackground');
                  setPreviewMode('home');
                }}
              />
            </div>

            {draft.pageBackground.enabled && (
              <div className="ops-feature-subconfig">
                <div className="ops-subconfig-row">
                  <span className="ops-subconfig-label" id="ops-bg-select-label">渐变背景</span>
                  <div className="ops-subconfig-control">
                    <Select
                      aria-labelledby="ops-bg-select-label"
                      value={draft.pageBackground.gradientKey}
                      onChange={value => {
                        updatePageBackground({ gradientKey: value as SchoolPageBackgroundKey });
                        clearError('pageBackground');
                        setPreviewMode('home');
                      }}
                      renderFormat={option => {
                        const matched = getSchoolPageBackgroundOption(String(option?.value ?? 'morning-gold'));
                        return (
                          <span className="ops-gradient-option">
                            <span className="ops-gradient-swatch" style={{ background: matched.gradient }} aria-hidden="true" />
                            <span>{matched.name}</span>
                          </span>
                        );
                      }}
                    >
                      {schoolPageBackgroundOptions.map(option => (
                        <Select.Option key={option.key} value={option.key}>
                          <span className="ops-gradient-option">
                            <span className="ops-gradient-swatch" style={{ background: option.gradient }} aria-hidden="true" />
                            <span>{option.name}</span>
                          </span>
                        </Select.Option>
                      ))}
                    </Select>
                    {errors.pageBackground && <p className="ops-error-text" role="alert">{errors.pageBackground}</p>}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 4. 期末报告（模板绑定 + 专属封面 + 开篇导语） */}
          <section className={`ops-feature-row${draft.termReport.enabled ? ' is-enabled' : ''}`} aria-labelledby="ops-custom-term-report">
            <div className="ops-feature-row-head">
              <span id="ops-custom-term-report" className="ops-feature-row-title">期末报告</span>
              <Switch
                checked={draft.termReport.enabled}
                aria-labelledby="ops-custom-term-report"
                onChange={checked => {
                  updateTermReport({ enabled: checked });
                  clearError('termReportTemplate');
                  clearError('termReportCover');
                  clearError('termReportPrefaceTitle');
                  clearError('termReportPrefaceContent');
                  clearError('termReportPrefaceSignature');
                  setPreviewMode(checked ? 'termReport' : 'home');
                }}
              />
            </div>

            {draft.termReport.enabled && (
              <div className="ops-feature-subconfig">
                {/* 报告模板绑定 */}
                <div className="ops-subconfig-row">
                  <span className="ops-subconfig-label" id="ops-report-template-label">报告模板</span>
                  <div className="ops-subconfig-control">
                    <Select
                      aria-labelledby="ops-report-template-label"
                      value={draft.termReport.templateKey}
                      onChange={value => {
                        updateTermReport({ templateKey: value as SchoolTermReportTemplateKey });
                        clearError('termReportTemplate');
                        setPreviewMode('termReport');
                      }}
                    >
                      {schoolTermReportTemplateOptions.map(option => (
                        <Select.Option key={option.key} value={option.key}>
                          {option.name}
                        </Select.Option>
                      ))}
                    </Select>
                    {errors.termReportTemplate && <p className="ops-error-text" role="alert">{errors.termReportTemplate}</p>}
                  </div>
                </div>

                {/* 专属封面覆盖 */}
                <div className="ops-subconfig-block ops-subconfig-divider">
                  <div className="ops-subconfig-row">
                    <span className="ops-subconfig-label" id="ops-report-cover-toggle">专属封面</span>
                    <div className="ops-subconfig-switch-line">
                      <Switch
                        size="small"
                        checked={draft.termReport.coverEnabled}
                        aria-labelledby="ops-report-cover-toggle"
                        onChange={checked => {
                          updateTermReport({ coverEnabled: checked });
                          clearError('termReportCover');
                          setPreviewMode('termReport');
                        }}
                      />
                    </div>
                  </div>

                  {draft.termReport.coverEnabled && (
                    <div className="ops-report-cover-uploads">
                      <div className="ops-subconfig-row">
                        <span className="ops-subconfig-label">封面图</span>
                        <div className="ops-actions">
                          <Button
                            size="mini"
                            type="outline"
                            icon={<ImagePlus size={13} aria-hidden="true" />}
                            onClick={() => reportCoverInputRef.current?.click()}
                          >
                            {draft.termReport.coverImageDataUrl ? '更换封面图' : '上传封面图'}
                          </Button>
                          {draft.termReport.coverImageDataUrl && (
                            <>
                              <span className="ops-splash-image-name">{draft.termReport.coverImageName || '已上传'}</span>
                              <Button
                                size="mini"
                                type="text"
                                onClick={() => updateTermReport({ coverImageDataUrl: '', coverImageName: '' })}
                              >
                                清除
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="ops-subconfig-row">
                        <span className="ops-subconfig-label">校徽</span>
                        <div className="ops-actions">
                          <Button
                            size="mini"
                            type="outline"
                            icon={<Upload size={13} aria-hidden="true" />}
                            onClick={() => reportLogoInputRef.current?.click()}
                          >
                            {draft.termReport.logoImageDataUrl ? '更换校徽' : '上传校徽'}
                          </Button>
                          {draft.termReport.logoImageDataUrl && (
                            <>
                              <span className="ops-splash-image-name">{draft.termReport.logoImageName || '已上传'}</span>
                              <Button
                                size="mini"
                                type="text"
                                onClick={() => updateTermReport({ logoImageDataUrl: '', logoImageName: '' })}
                              >
                                清除
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      {errors.termReportCover && <p className="ops-error-text" role="alert">{errors.termReportCover}</p>}
                    </div>
                  )}
                </div>

                {/* 开篇导语 */}
                <div className="ops-subconfig-block ops-subconfig-divider">
                  <div className="ops-subconfig-row">
                    <span className="ops-subconfig-label" id="ops-report-preface-toggle">开篇导语</span>
                    <div className="ops-subconfig-switch-line">
                      <Switch
                        size="small"
                        checked={draft.termReport.prefaceEnabled}
                        aria-labelledby="ops-report-preface-toggle"
                        onChange={checked => {
                          updateTermReport({ prefaceEnabled: checked });
                          clearError('termReportPrefaceTitle');
                          clearError('termReportPrefaceContent');
                          clearError('termReportPrefaceSignature');
                          setPreviewMode('termReport');
                        }}
                      />
                    </div>
                  </div>

                  {draft.termReport.prefaceEnabled && (
                    <div className="ops-report-preface-fields">
                      <div className="ops-subconfig-row">
                        <label className="ops-subconfig-label" htmlFor="ops-preface-title">导语标题</label>
                        <div className="ops-subconfig-control">
                          <Input
                            id="ops-preface-title"
                            size="small"
                            value={draft.termReport.prefaceTitle}
                            maxLength={16}
                            placeholder="如：卷首语、校长寄语"
                            error={Boolean(errors.termReportPrefaceTitle)}
                            aria-invalid={Boolean(errors.termReportPrefaceTitle)}
                            onFocus={() => setPreviewMode('termReport')}
                            onChange={value => {
                              updateTermReport({ prefaceTitle: value });
                              clearError('termReportPrefaceTitle');
                            }}
                          />
                          {errors.termReportPrefaceTitle && <p className="ops-error-text" role="alert">{errors.termReportPrefaceTitle}</p>}
                        </div>
                      </div>

                      <div className="ops-subconfig-row ops-subconfig-row-top">
                        <label className="ops-subconfig-label" htmlFor="ops-preface-content">导语正文</label>
                        <div className="ops-subconfig-control">
                          <Input.TextArea
                            id="ops-preface-content"
                            value={draft.termReport.prefaceContent}
                            maxLength={300}
                            showWordLimit
                            autoSize={{ minRows: 3, maxRows: 5 }}
                            placeholder="输入展示在封面后的开篇导语内容"
                            error={Boolean(errors.termReportPrefaceContent)}
                            aria-invalid={Boolean(errors.termReportPrefaceContent)}
                            onFocus={() => setPreviewMode('termReport')}
                            onChange={value => {
                              updateTermReport({ prefaceContent: value });
                              clearError('termReportPrefaceContent');
                            }}
                          />
                          {errors.termReportPrefaceContent && <p className="ops-error-text" role="alert">{errors.termReportPrefaceContent}</p>}
                        </div>
                      </div>

                      <div className="ops-subconfig-row">
                        <label className="ops-subconfig-label" htmlFor="ops-preface-sign">落款</label>
                        <div className="ops-subconfig-control">
                          <Input
                            id="ops-preface-sign"
                            size="small"
                            value={draft.termReport.prefaceSignature}
                            maxLength={24}
                            placeholder="选填，如：青禾实验小学 · 2026年夏"
                            error={Boolean(errors.termReportPrefaceSignature)}
                            aria-invalid={Boolean(errors.termReportPrefaceSignature)}
                            onFocus={() => setPreviewMode('termReport')}
                            onChange={value => {
                              updateTermReport({ prefaceSignature: value });
                              clearError('termReportPrefaceSignature');
                            }}
                          />
                          {errors.termReportPrefaceSignature && <p className="ops-error-text" role="alert">{errors.termReportPrefaceSignature}</p>}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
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
              onChange={value => setPreviewMode(value as 'home' | 'splash' | 'termReport')}
            >
              <Radio value="home">首页</Radio>
              <Radio value="splash">启动页</Radio>
              <Radio value="termReport">期末报告</Radio>
            </Radio.Group>

            <div className="ops-phone-frame">
              <div className="ops-phone-status-bar">
                <span>09:41</span>
                <span className="ops-phone-capsule" aria-hidden="true">••• | ◎</span>
              </div>

              {previewMode === 'splash' ? (
                <div className="ops-phone-splash" style={{ background: activeBackground.gradient }}>
                  <span className="ops-phone-skip-pill">跳过 3s</span>
                  <div className="ops-phone-splash-center">
                    {draft.splash.enabled && draft.splash.imageDataUrl ? (
                      <img src={draft.splash.imageDataUrl} alt="" className="ops-phone-splash-custom-img" />
                    ) : (
                      <div className="ops-phone-product-emblem" style={{ backgroundColor: activeBackground.primaryColor }}>
                        <PlatformBrandMark size={28} />
                      </div>
                    )}
                    <strong>{splashTitle}</strong>
                    {splashSlogan && <p>{splashSlogan}</p>}
                  </div>
                </div>
              ) : previewMode === 'termReport' ? (
                <div className={`ops-phone-report${isFootprintTemplate ? ' is-footprint' : ''}`}>
                  <div
                    className={`ops-phone-report-cover${isFootprintTemplate ? ' is-footprint' : ''}`}
                    style={showCustomCover && draft.termReport.coverImageDataUrl
                      ? { backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.18), rgba(15,23,42,0.48)), url(${draft.termReport.coverImageDataUrl})` }
                      : undefined}
                  >
                    <div className="ops-phone-report-school">
                      {showCustomCover && draft.termReport.logoImageDataUrl ? (
                        <img src={draft.termReport.logoImageDataUrl} alt="" className="ops-phone-report-logo" />
                      ) : (
                        <span className="ops-phone-report-school-dot" aria-hidden="true" />
                      )}
                      <span>{school.name}</span>
                    </div>
                    <strong className="ops-phone-report-title">
                      {isFootprintTemplate ? '成长足迹' : '学期成长报告'}
                    </strong>
                    <span className="ops-phone-report-period">2026—2027 学年 · 上学期</span>
                    <span className="ops-phone-report-student">张明宇 · 三年级一班</span>
                  </div>

                  <div className="ops-phone-report-body">
                    {showCustomPreface && (
                      <div className="ops-phone-report-preface">
                        <h4>{draft.termReport.prefaceTitle.trim() || '卷首语'}</h4>
                        <p>{draft.termReport.prefaceContent.trim() || '导语正文将展示在这里…'}</p>
                        {draft.termReport.prefaceSignature.trim() && (
                          <span className="ops-phone-report-preface-sign">{draft.termReport.prefaceSignature.trim()}</span>
                        )}
                      </div>
                    )}

                    <div className="ops-phone-demo-card">
                      <div className="ops-phone-report-cat">01 成长概览</div>
                      <div className="ops-phone-skeleton-title" />
                      <div className="ops-phone-skeleton-line" />
                    </div>
                    <div className="ops-phone-demo-card">
                      <div className="ops-phone-report-cat">04 成长留言</div>
                      <div className="ops-phone-skeleton-line is-short" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="ops-phone-home" style={{ background: activeBackground.gradient }}>
                  <div className="ops-phone-nav-header">
                    <strong>{activeTabInfo?.label || '记录'}</strong>
                    <span>{school.name}</span>
                  </div>

                  <div className="ops-phone-demo-cards">
                    <div className="ops-phone-hero-card">
                      <span
                        className="ops-phone-hero-badge"
                        style={{ backgroundColor: `color-mix(in oklab, ${activeBackground.primaryColor} 16%, #ffffff)`, color: activeBackground.primaryColor }}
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
                      const active = item.id === activePreviewTab;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`ops-phone-tabbar-item${active ? ' is-active' : ''}`}
                          style={active ? { color: activeBackground.primaryColor } : undefined}
                          onClick={() => setActivePreviewTab(item.id)}
                        >
                          {renderNavIcon(item, 18)}
                          <span>{item.label || item.originalName}</span>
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
