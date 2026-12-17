import type React from 'react';
import MobileInputComposer, { DraftMobileInputComposer, type MobileInputComposerProps, type VoiceController, type VoicePressState } from './ui/MobileInputComposer';
import './TeacherRecordInputBar.css';

export type TeacherVoicePressState = VoicePressState;
interface TeacherRecordInputBarProps {
    showKeyboard: boolean;
    showTabBar: boolean;
    inputText?: string;
    draftResetKey?: number;
    onDraftHasTextChange?: (hasText: boolean) => void;
    onSubmitText?: (text: string) => void;
    hasSelectionTarget: boolean;
    emptySelectionPrompt: string;
    isMultiSelectMode: boolean;
    selectedTargetCount: number;
    selectedTargetUnit: string;
    voicePressState: VoicePressState;
    voice?: VoiceController;
    attachments?: MobileInputComposerProps['attachments'];
    onRemoveAttachment?: MobileInputComposerProps['onRemoveAttachment'];
    onInputChange?: (value: string) => void;
    onSubmit?: () => void;
    onCloseKeyboard: () => void;
    onCameraClick: () => void;
    onVoicePointerDown?: React.PointerEventHandler<HTMLButtonElement>;
    onKeyboardClick: () => void;
    onVoiceKeyboardActivate?: () => void;
    themeStyle?: React.CSSProperties;
    surfaceRef?: React.Ref<HTMLDivElement>;
    showScrollShadow?: boolean;
    footerNotice?: string;
}

/** 记录页只管理悬浮位置、防粘连底雾及评价对象提示；面板与助理使用同一个输入组件。 */
export default function TeacherRecordInputBar({
    showKeyboard, showTabBar, inputText = '', draftResetKey, onDraftHasTextChange, onSubmitText, hasSelectionTarget, emptySelectionPrompt,
    isMultiSelectMode, selectedTargetCount, selectedTargetUnit, voicePressState, voice,
    attachments, onRemoveAttachment,
    onInputChange = () => {}, onSubmit = () => {}, onCloseKeyboard, onCameraClick,
    onVoicePointerDown, onKeyboardClick, onVoiceKeyboardActivate, themeStyle, surfaceRef, showScrollShadow = false, footerNotice,
}: TeacherRecordInputBarProps) {
    const voiceLabel = !hasSelectionTarget ? emptySelectionPrompt
        : isMultiSelectMode ? `按住说话 · ${selectedTargetCount}${selectedTargetUnit}` : '按住说话';
    const hasAttachments = Boolean(attachments?.length);
    const sharedComposerProps = {
        shadow: 'floating' as const,
        attachmentLayout: 'panel' as const,
        mode: (showKeyboard ? 'text' : 'voice') as 'text' | 'voice',
        placeholder: '请输入',
        disabled: !hasSelectionTarget,
        voice,
        voiceState: voicePressState,
        voiceLabel,
        attachments,
        onRemoveAttachment,
        sendLabel: '发送记录',
        onCameraClick,
        onModeChange: (mode: 'voice' | 'text') => (mode === 'text' ? onKeyboardClick() : onCloseKeyboard()),
        onVoicePointerDown,
        onVoiceKeyboardActivate,
    };
    return <>
        <div
            aria-hidden="true"
            style={themeStyle}
            data-has-photos={hasAttachments}
            data-has-tabbar={showTabBar}
            data-has-notice={Boolean(footerNotice)}
            className={`teacher-record-input-bar__scrim pointer-events-none absolute inset-x-0 z-[45] ${showTabBar ? 'bottom-16' : 'bottom-0'}`}
        />
        <div
            data-placement="floating"
            data-has-photos={hasAttachments}
            style={themeStyle}
            className={`pointer-events-none absolute inset-x-0 z-[60] mx-auto w-full max-w-md px-3 ${
                showTabBar
                    ? (footerNotice ? 'bottom-[68px]' : 'bottom-[82px]')
                    : (footerNotice ? 'bottom-[calc(6px+env(safe-area-inset-bottom))]' : 'bottom-4')
            }`}
        >
            <div
                ref={surfaceRef}
                data-footer-elevated={showScrollShadow}
                className={`pointer-events-auto rounded-[var(--tm-composer-panel-radius)] transition-shadow [transition-duration:var(--tm-duration-fast)] motion-reduce:transition-none ${showScrollShadow ? '[box-shadow:var(--tm-sheet-footer-scroll-shadow)]' : ''}`}
            >
                {onSubmitText ? (
                    <DraftMobileInputComposer
                        {...sharedComposerProps}
                        draftResetKey={draftResetKey}
                        onHasTextChange={onDraftHasTextChange}
                        onSubmit={onSubmitText}
                    />
                ) : (
                    <MobileInputComposer
                        {...sharedComposerProps}
                        value={inputText}
                        onChange={onInputChange}
                        onSubmit={onSubmit}
                    />
                )}
            </div>
            {footerNotice && (
                <p className="pointer-events-none mt-1 text-center text-[10px] font-normal leading-4 text-[var(--tm-text-disabled)] opacity-70">
                    {footerNotice}
                </p>
            )}
        </div>
    </>;
}
