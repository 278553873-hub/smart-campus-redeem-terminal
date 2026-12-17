import React, { useEffect, useState } from 'react';
import { Check, Copy, Laptop } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';

/** 个人版与学校版统一电脑端后台地址；如切换正式域名可在此集中维护。 */
export const TEACHER_PC_PORTAL_URL = 'https://edu.letuzhixing.com';

interface PcPortalSheetProps {
    open: boolean;
    url?: string;
    onClose: () => void;
    onCopied?: (url: string) => void;
}

const copyTextToClipboard = async (text: string): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // 剪贴板权限受限时走下方降级复制
        }
    }
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try {
        copied = document.execCommand('copy');
    } catch {
        copied = false;
    } finally {
        document.body.removeChild(textarea);
    }
    return copied;
};

const PcPortalSheet: React.FC<PcPortalSheetProps> = ({
    open,
    url = TEACHER_PC_PORTAL_URL,
    onClose,
    onCopied,
}) => {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!open) {
            setCopied(false);
        }
    }, [open]);

    const handleCopy = async () => {
        await copyTextToClipboard(url);
        setCopied(true);
        onCopied?.(url);
    };

    const footer = (
        <button
            type="button"
            onClick={handleCopy}
            className={`flex w-full items-center justify-center gap-2 bg-[var(--tm-brand-primary)] px-4 font-semibold text-[var(--tm-brand-primary-foreground)] transition-colors active:bg-[var(--tm-brand-primary-pressed)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] focus-visible:ring-offset-2 ${mobileSheetActionClass}`}
        >
            {copied ? <Check className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden="true" /> : <Copy className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />}
            <span>{copied ? '已复制' : '复制电脑端网址'}</span>
        </button>
    );

    return (
        <MobileBottomSheet
            open={open}
            title="电脑端后台"
            onClose={onClose}
            size="content"
            contentTone="surface"
            footer={footer}
            footerTone="glass"
        >
            <div className="pb-2 pt-3 text-center">
                <span
                    className="mx-auto flex h-[52px] w-[52px] items-center justify-center rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-brand-primary-soft)] text-[var(--tm-brand-primary-strong)]"
                    aria-hidden="true"
                >
                    <Laptop className="h-[26px] w-[26px]" strokeWidth={2} />
                </span>

                <div className="mt-4 rounded-[var(--tm-radius-control)] bg-[var(--tm-bg-surface-soft)] px-3.5 py-3.5">
                    <p className="select-all break-all text-[length:var(--tm-font-size-card-title)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                        {url}
                    </p>
                </div>

                <p className="mt-2.5 text-[length:var(--tm-font-size-meta)] font-medium leading-[18px] text-[var(--tm-text-tertiary)]">
                    可发到微信「文件传输助手」在电脑端直接点开
                </p>
            </div>
        </MobileBottomSheet>
    );
};

export default PcPortalSheet;
