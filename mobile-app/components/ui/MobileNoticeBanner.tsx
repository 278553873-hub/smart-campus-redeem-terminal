import React from 'react';
import { AlertCircle, CheckCircle2, Clock, Info } from 'lucide-react';

export type MobileNoticeBannerTone =
  | 'neutral'
  | 'info'
  | 'warning'
  | 'success'
  | 'danger';

export type MobileNoticeBannerIcon = 'info' | 'alert' | 'check' | 'clock';

export interface MobileNoticeBannerProps {
  /** 语义轻重程度：neutral 中性轻提示 / info 清爽引导与规则 / warning 风险注意 / success 正向进行中 / danger 报错警示 */
  tone: MobileNoticeBannerTone;
  /** 容器位置：bar 顶部全宽无圆角通栏 / page 页面独立提示（12px 圆角）/ card 卡片内部嵌套提示（8px 圆角） */
  placement?: 'bar' | 'page' | 'card';
  /** 仅允许标准线性功能图标，严禁 Emoji 与装饰性图标 */
  icon?: MobileNoticeBannerIcon;
  /** 文字字重：常规说明 medium(500)，重点提醒 semibold(600) */
  emphasis?: 'medium' | 'semibold';
  className?: string;
  children: React.ReactNode;
}

const TONE_STYLES: Record<MobileNoticeBannerTone, {
  barBg: string;
  pageBg: string;
  cardBg: string;
  text: string;
  iconColor: string;
  defaultIcon: MobileNoticeBannerIcon;
  defaultEmphasis: 'medium' | 'semibold';
}> = {
  neutral: {
    barBg: 'bg-[var(--tm-bg-surface-soft)]',
    pageBg: 'bg-[var(--tm-bg-surface)] border border-[var(--tm-border-subtle)]',
    cardBg: 'bg-[var(--tm-bg-surface-soft)]',
    text: 'text-[var(--tm-text-secondary)]',
    iconColor: 'text-[var(--tm-text-tertiary)]',
    defaultIcon: 'info',
    defaultEmphasis: 'medium',
  },
  info: {
    barBg: 'bg-[#E6F2FF]',
    pageBg: 'bg-[#E6F2FF]',
    cardBg: 'bg-[#E6F2FF]',
    text: 'text-[var(--tm-accent-sky-strong)]',
    iconColor: 'text-[var(--tm-accent-sky-strong)]',
    defaultIcon: 'info',
    defaultEmphasis: 'medium',
  },
  warning: {
    barBg: 'bg-[var(--tm-accent-apricot-soft)]',
    pageBg: 'bg-[var(--tm-accent-apricot-soft)]',
    cardBg: 'bg-[var(--tm-accent-apricot-soft)]',
    text: 'text-[var(--tm-accent-apricot-strong)]',
    iconColor: 'text-[var(--tm-accent-apricot-strong)]',
    defaultIcon: 'alert',
    defaultEmphasis: 'semibold',
  },
  success: {
    barBg: 'bg-[var(--tm-status-positive-soft)]',
    pageBg: 'bg-[var(--tm-status-positive-soft)]',
    cardBg: 'bg-[var(--tm-status-positive-soft)]',
    text: 'text-[var(--tm-status-positive-strong)]',
    iconColor: 'text-[var(--tm-status-positive-strong)]',
    defaultIcon: 'check',
    defaultEmphasis: 'medium',
  },
  danger: {
    barBg: 'bg-[var(--tm-status-negative-soft)]',
    pageBg: 'bg-[var(--tm-status-negative-soft)]',
    cardBg: 'bg-[var(--tm-status-negative-soft)]',
    text: 'text-[var(--tm-status-negative-strong)]',
    iconColor: 'text-[var(--tm-status-negative-strong)]',
    defaultIcon: 'alert',
    defaultEmphasis: 'semibold',
  },
};

const ICON_COMPONENTS: Record<MobileNoticeBannerIcon, typeof Info> = {
  info: Info,
  alert: AlertCircle,
  check: CheckCircle2,
  clock: Clock,
};

/**
 * 教师手机端公共页内提示条（晨光晴金视觉规范）：
 * - 统一圆角、字号、内边距与 6 档语义色，严禁 Emoji 与装饰性图标；
 * - 所有业务页面的顶部提示条、规则说明条、不可逆提醒均统一复用本组件。
 */
const MobileNoticeBanner: React.FC<MobileNoticeBannerProps> = ({
  tone,
  placement = 'page',
  icon,
  emphasis,
  className = '',
  children,
}) => {
  const style = TONE_STYLES[tone];
  const resolvedIcon = icon ?? style.defaultIcon;
  const resolvedEmphasis = emphasis ?? style.defaultEmphasis;
  const IconComponent = ICON_COMPONENTS[resolvedIcon];
  const radiusClass = placement === 'bar'
    ? 'w-full rounded-none px-4 py-2.5'
    : placement === 'page'
      ? 'rounded-[var(--tm-radius-card)] px-3.5 py-2.5'
      : 'rounded-[var(--tm-radius-control)] px-3 py-2.5';
  const bgClass = placement === 'bar'
    ? style.barBg
    : placement === 'page'
      ? style.pageBg
      : style.cardBg;
  const weightClass = resolvedEmphasis === 'semibold' ? 'font-semibold' : 'font-medium';

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      data-notice-banner=""
      data-notice-tone={tone}
      data-notice-placement={placement}
      className={`flex items-start gap-2 text-left ${radiusClass} ${bgClass} ${className}`}
    >
      <IconComponent
        size={15}
        strokeWidth={2}
        className={`mt-[2px] shrink-0 ${style.iconColor}`}
        aria-hidden="true"
      />
      <p className={`m-0 min-w-0 flex-1 text-[length:var(--tm-font-size-meta)] leading-[18px] ${weightClass} ${style.text}`}>
        {children}
      </p>
    </div>
  );
};

export default MobileNoticeBanner;
