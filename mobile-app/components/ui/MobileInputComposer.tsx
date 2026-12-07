import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowUp, Camera, Keyboard, Mic } from 'lucide-react';
import { ImagePreview } from '../../../components/media/ImageGallery';
import MobilePhotoThumbnail from './MobilePhotoThumbnail';
import MobileVoiceFeedback from './MobileVoiceFeedback';
import { DEFAULT_MOBILE_PHOTO_LIMIT } from './mobileInputLimits';
import './MobileInputComposer.css';

const SUPPORTS_FIELD_SIZING = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('field-sizing', 'content');

export type VoicePressState = 'idle' | 'listening' | 'canceling';
export interface VoiceController {
    state: VoicePressState;
    levelRef: React.RefObject<number>;
    start: (y?: number) => void;
    move: (y: number) => void;
    release: () => void;
    cancel: () => void;
}
export interface MobileInputComposerProps {
    attachments?: readonly { id: string; url: string }[];
    maxAttachments?: number;
    onRemoveAttachment?: (id: string) => void;
    attachmentLayout?: 'strip' | 'panel';
    shadow?: 'subtle' | 'floating';
    mode: 'voice' | 'text';
    value: string;
    placeholder?: string;
    disabled?: boolean;
    voiceLabel?: string;
    sendLabel?: string;
    voice?: VoiceController;
    voiceState?: VoicePressState;
    onModeChange: (mode: 'voice' | 'text') => void;
    onChange: (value: string) => void;
    onSubmit: () => void;
    onCameraClick?: () => void;
    /** 旧演示入口适配；新页面统一传入 voice 控制器。 */
    onVoicePointerDown?: React.PointerEventHandler<HTMLButtonElement>;
    onVoiceKeyboardActivate?: () => void;
}

/** 三处及家长端共用的输入面板；只接收能力与输入回调，不处理评价、助理权限或提交业务。 */
export default function MobileInputComposer({
    attachments = [], maxAttachments = DEFAULT_MOBILE_PHOTO_LIMIT, onRemoveAttachment, attachmentLayout = 'panel',
    shadow = 'subtle',
    mode, value, placeholder = '请输入', disabled = false, voiceLabel = '按住说话',
    sendLabel = '发送问题', voice, voiceState = 'idle', onModeChange, onChange, onSubmit,
    onCameraClick, onVoicePointerDown, onVoiceKeyboardActivate,
}: MobileInputComposerProps) {
    const anchor = useRef<HTMLDivElement>(null);
    const shellRef = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    const stripRef = useRef<HTMLDivElement>(null);
    const prevAttachmentCount = useRef(attachments.length);
    const pointer = useRef<number | null>(null);
    const keyboard = useRef(false);
    const composing = useRef(false);
    const latestVoice = useRef(voice);
    latestVoice.current = voice;
    const zeroLevel = useRef(0);
    const [previewPhoto, setPreviewPhoto] = useState<{ id: string; url: string } | null>(null);
    const [isMultiline, setIsMultiline] = useState(false);
    const [pointerActive, setPointerActive] = useState(false);

    const previewIndex = previewPhoto ? attachments.findIndex(photo => photo.id === previewPhoto.id && photo.url === previewPhoto.url) : -1;
    const state = voice?.state ?? voiceState;
    const holding = state !== 'idle';
    const hasPhotos = attachments.length > 0;
    const hasText = value.trim().length > 0;
    const isUnifiedPanel = attachmentLayout === 'panel' && hasPhotos;
    // 只要页面具备拍照能力，左下角相机图标始终常驻（不展示图片队尾 + 格）；有照片且开始输入文字后仅收起右侧语音切换。
    const showLeftCamera = Boolean(onCameraClick);
    const showVoiceSwitch = mode === 'text' && !hasText;
    const showSendButton = mode === 'voice' ? hasPhotos : (hasPhotos || hasText);
    const displayPlaceholder = hasPhotos && placeholder === '请输入' ? '输入内容或直接发送...' : placeholder;
    const isExpanded = isUnifiedPanel || (mode === 'text' && isMultiline);

    const cancel = () => { pointer.current = null; keyboard.current = false; voice?.cancel(); };
    const switchMode = (next: 'voice' | 'text') => {
        cancel();
        flushSync(() => onModeChange(next));
        if (next === 'text') input.current?.focus({ preventScroll: true });
    };
    const submit = () => { if (!disabled && !composing.current && (value.trim() || attachments.length)) onSubmit(); };

    useEffect(() => {
        if (disabled) latestVoice.current?.cancel();
    }, [disabled]);
    useEffect(() => () => latestVoice.current?.cancel(), []);
    useEffect(() => {
        if (previewIndex < 0) setPreviewPhoto(null);
    }, [previewIndex]);

    // 文本框自动增高（优先使用原生 field-sizing: content + ResizeObserver 避免每次敲字强制同步重排，旧浏览器回退 scrollHeight）
    useLayoutEffect(() => {
        const el = input.current;
        if (mode !== 'text' || !el) {
            setIsMultiline(false);
            return;
        }
        if (value.length === 0) {
            if (!SUPPORTS_FIELD_SIZING) el.style.height = '44px';
            else if (el.style.height) el.style.height = '';
            setIsMultiline(false);
            return;
        }
        if (!SUPPORTS_FIELD_SIZING) {
            el.style.height = 'auto';
            const nextHeight = el.scrollHeight;
            el.style.height = `${Math.min(110, Math.max(44, nextHeight))}px`;
            setIsMultiline(nextHeight > 50);
        } else if (el.style.height) {
            el.style.height = '';
        }
    }, [mode, value, showLeftCamera]);

    useEffect(() => {
        const el = input.current;
        if (mode !== 'text' || !el || !SUPPORTS_FIELD_SIZING) return;
        const syncMultiline = () => {
            const nextMultiline = el.value.length > 0 && el.offsetHeight > 50;
            setIsMultiline(prev => (prev === nextMultiline ? prev : nextMultiline));
        };
        if (typeof ResizeObserver === 'undefined') {
            syncMultiline();
            return;
        }
        const observer = new ResizeObserver(syncMultiline);
        observer.observe(el);
        return () => observer.disconnect();
    }, [mode]);

    // 新增照片时自动平滑滚到队尾展示最新图与 + 格，并在不支持滚动驱动动画的浏览器维护渐隐边缘提示
    useEffect(() => {
        const strip = stripRef.current;
        if (!strip) {
            prevAttachmentCount.current = attachments.length;
            return;
        }
        const updateFadeHints = () => {
            const supportsScrollTimeline = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline', 'scroll(self inline)');
            if (supportsScrollTimeline) return;
            strip.classList.toggle('is-more-start', strip.scrollLeft > 4);
            strip.classList.toggle('is-more-end', strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 4);
        };
        updateFadeHints();
        strip.addEventListener('scroll', updateFadeHints, { passive: true });
        if (attachments.length > prevAttachmentCount.current) {
            requestAnimationFrame(() => {
                strip.scrollTo({ left: strip.scrollWidth, behavior: 'smooth' });
            });
        }
        prevAttachmentCount.current = attachments.length;
        return () => strip.removeEventListener('scroll', updateFadeHints);
    }, [attachments.length]);

    const handlePreviewRemove = onRemoveAttachment ? (index: number) => {
        const target = attachments[index];
        if (!target) return;
        const remaining = attachments.filter(photo => photo.id !== target.id);
        onRemoveAttachment(target.id);
        if (remaining.length === 0) {
            setPreviewPhoto(null);
        } else {
            setPreviewPhoto(remaining[Math.min(index, remaining.length - 1)]);
        }
    } : undefined;

    const attachmentsStrip = hasPhotos ? (
        <div
            ref={stripRef}
            className="mobile-photo-thumbnail-strip mobile-input-composer__attachments"
            role="group"
            aria-label={`待发送照片，共 ${attachments.length} 张，最多 ${maxAttachments} 张`}
        >
            {attachments.map((photo, index) => (
                <MobilePhotoThumbnail
                    key={photo.id}
                    src={photo.url}
                    label={`待发送照片 ${index + 1}`}
                    disabled={disabled}
                    onPreview={() => { cancel(); setPreviewPhoto(photo); }}
                    onRemove={onRemoveAttachment && (() => onRemoveAttachment(photo.id))}
                />
            ))}
        </div>
    ) : null;

    // 保持按住按钮挂载以保留指针捕获；语音反馈由手机公共浮层承载。
    return <div ref={anchor} className="relative">
        {hasPhotos && !isUnifiedPanel && (
            <div className="mobile-input-composer-strip-attachments">{attachmentsStrip}</div>
        )}
        <MobileVoiceFeedback state={state} levelRef={voice?.levelRef ?? zeroLevel} anchorRef={anchor} />
        <div
            ref={shellRef}
            data-shadow={shadow}
            data-expanded={isExpanded}
            data-has-photos={hasPhotos}
            data-pointer-active={pointerActive}
            className="mobile-input-composer-shell"
            style={mode === 'voice' && holding ? { opacity: 0 } : undefined}
            onPointerMove={event => {
                if (event.pointerType !== 'mouse') return;
                const el = shellRef.current;
                if (!el) return;
                const rect = el.getBoundingClientRect();
                el.style.setProperty('--composer-px', `${event.clientX - rect.left}px`);
                el.style.setProperty('--composer-py', `${event.clientY - rect.top}px`);
                if (!pointerActive) setPointerActive(true);
            }}
            onPointerLeave={() => { if (pointerActive) setPointerActive(false); }}
        >
            <div className="mobile-input-composer__bevel" aria-hidden="true" />
            <div className="mobile-input-composer__specular" aria-hidden="true" />
            {isUnifiedPanel && (
                <div className="mobile-input-composer__attachments-wrap">{attachmentsStrip}</div>
            )}
            <div className={`mobile-input-composer ${mode === 'voice' ? 'mobile-input-composer--voice' : ''}`}>
                {mode === 'voice' ? <>
                    <div className="mobile-input-composer__edge">
                        {showLeftCamera && <button
                            type="button"
                            disabled={disabled || attachments.length >= maxAttachments}
                            onClick={onCameraClick}
                            aria-label={attachments.length >= maxAttachments ? `最多添加${maxAttachments}张照片` : '拍照记录'}
                            className="mobile-input-composer__icon"
                        >
                            <Camera className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                        </button>}
                    </div>
                    <div className="flex-1" aria-hidden="true" />
                    <button
                        type="button" disabled={disabled} aria-label={holding ? state === 'canceling' ? '松开取消' : '正在聆听，松手发送，上移取消；Escape取消' : voiceLabel}
                        className={`absolute inset-x-1.5 top-1/2 flex h-11 min-w-0 -translate-y-1/2 touch-none select-none items-center justify-center rounded-[var(--tm-composer-control-radius)] ${hasPhotos ? 'px-24' : 'px-14'} text-[15px] font-semibold text-[var(--tm-text-primary)] disabled:text-[var(--tm-text-disabled)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tm-focus-ring)]`}
                        style={{ WebkitTouchCallout: 'none' }}
                        onPointerDown={event => {
                            if (!event.isPrimary || event.button !== 0 || pointer.current !== null) return;
                            event.preventDefault();
                            pointer.current = event.pointerId;
                            event.currentTarget.setPointerCapture(event.pointerId);
                            if (voice) voice.start(event.clientY);
                            else onVoicePointerDown?.(event);
                        }}
                        onPointerMove={event => { if (pointer.current === event.pointerId) voice?.move(event.clientY); }}
                        onPointerUp={event => {
                            if (pointer.current !== event.pointerId) return;
                            voice?.move(event.clientY);
                            pointer.current = null;
                            voice?.release();
                            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                        }}
                        onPointerCancel={cancel}
                        onLostPointerCapture={() => { if (pointer.current !== null) cancel(); }}
                        onBlur={cancel}
                        onContextMenu={event => event.preventDefault()}
                        onKeyDown={event => {
                            if (event.key === 'Escape') { event.preventDefault(); cancel(); return; }
                            if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
                                event.preventDefault(); keyboard.current = true;
                                if (voice) voice.start(); else onVoiceKeyboardActivate?.();
                            }
                        }}
                        onKeyUp={event => {
                            if ((event.key === 'Enter' || event.key === ' ') && keyboard.current) {
                                event.preventDefault(); keyboard.current = false; voice?.release();
                            }
                        }}
                    ><span className="truncate">{holding ? state === 'canceling' ? '松开取消' : '松手发送，上移取消' : voiceLabel}</span></button>
                    <div className="mobile-input-composer__edge">
                        <button
                            type="button" disabled={holding} onClick={() => switchMode('text')}
                            aria-label="切换到文字输入"
                            className="mobile-input-composer__icon"
                        >
                            <Keyboard className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                        </button>
                        {showSendButton && <button
                            type="button" disabled={disabled || holding} onClick={submit}
                            aria-label={sendLabel}
                            className="mobile-input-composer__icon mobile-input-composer__send"
                        >
                            <ArrowUp className="h-5 w-5" aria-hidden="true" />
                        </button>}
                    </div>
                </> : <>
                    {showLeftCamera && <button
                        type="button"
                        disabled={disabled || attachments.length >= maxAttachments}
                        onClick={onCameraClick}
                        aria-label={attachments.length >= maxAttachments ? `最多添加${maxAttachments}张照片` : '拍照记录'}
                        className="mobile-input-composer__icon"
                    >
                        <Camera className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                    </button>}
                    <textarea
                        ref={input} autoFocus rows={1} value={value} placeholder={displayPlaceholder} aria-label={placeholder}
                        data-empty={value.length === 0}
                        enterKeyHint="send" autoComplete="off"
                        onChange={event => onChange(event.target.value)}
                        onCompositionStart={() => { composing.current = true; }}
                        onCompositionEnd={() => { composing.current = false; }}
                        onKeyDown={event => {
                            if (event.key !== 'Enter' || event.shiftKey || composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
                            event.preventDefault(); submit();
                        }}
                        className={`mobile-input-composer__textarea ${!showLeftCamera ? 'mobile-input-composer__textarea--aligned' : ''}`}
                    />
                    <div className="mobile-input-composer__edge">
                        {showVoiceSwitch && <button
                            type="button" onClick={() => switchMode('voice')}
                            aria-label="切换到语音输入"
                            className="mobile-input-composer__icon"
                        >
                            <Mic className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                        </button>}
                        {showSendButton && <button
                            type="button" disabled={disabled} onClick={submit}
                            aria-label={sendLabel}
                            className="mobile-input-composer__icon mobile-input-composer__send"
                        >
                            <ArrowUp className="h-5 w-5" aria-hidden="true" />
                        </button>}
                    </div>
                </>}
            </div>
        </div>
        {previewIndex >= 0 && (
            <ImagePreview
                portalRootId="teacher-mobile-overlay-root"
                images={attachments.map(photo => photo.url)}
                initialIndex={previewIndex}
                label="待发送照片预览"
                topInset="max(var(--mini-program-status-bar-height, 0px), env(safe-area-inset-top, 0px))"
                onRemove={handlePreviewRemove}
                onClose={() => setPreviewPhoto(null)}
            />
        )}
    </div>;
}

export interface DraftMobileInputComposerProps extends Omit<MobileInputComposerProps, 'value' | 'onChange' | 'onSubmit'> {
    /** 每次递增时清空本地草稿（如提交成功或切换账号后）。 */
    draftResetKey?: number;
    /** 仅在草稿从空变为非空或从非空变为空时通知外层，避免逐字打字触发大型宿主页面重渲染。 */
    onHasTextChange?: (hasText: boolean) => void;
    onSubmit: (text: string) => void;
}

/** 隔离打字草稿状态的输入面板封装，适用于挂载在大型宿主页面底部的录入控件。 */
export function DraftMobileInputComposer({
    draftResetKey = 0,
    onHasTextChange,
    onSubmit,
    ...rest
}: DraftMobileInputComposerProps) {
    const [draft, setDraft] = useState('');
    const hasTextRef = useRef(false);
    const prevResetKeyRef = useRef(draftResetKey);

    useEffect(() => {
        if (prevResetKeyRef.current === draftResetKey) return;
        prevResetKeyRef.current = draftResetKey;
        setDraft('');
        if (hasTextRef.current) {
            hasTextRef.current = false;
            onHasTextChange?.(false);
        }
    }, [draftResetKey, onHasTextChange]);

    const handleChange = (nextValue: string) => {
        setDraft(nextValue);
        const nextHasText = nextValue.trim().length > 0;
        if (nextHasText !== hasTextRef.current) {
            hasTextRef.current = nextHasText;
            onHasTextChange?.(nextHasText);
        }
    };

    return (
        <MobileInputComposer
            {...rest}
            value={draft}
            onChange={handleChange}
            onSubmit={() => onSubmit(draft)}
        />
    );
}
