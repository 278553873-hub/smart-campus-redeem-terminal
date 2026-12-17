import React from 'react';
import {
    getTeacherGradientPreviewVisual,
    type TeacherGradientDirection,
    type TeacherGradientPreviewConfig,
} from '../styles/teacherGradientPreview';
import { recordHomeScreenBackgroundVariables } from '../styles/teacherMobileTokens';

export type TeacherMobileScreenBackgroundVariant = 'ambient' | 'class-list' | 'me' | 'plain' | 'preview' | 'record' | 'student-detail' | 'assistant-headteacher' | 'assistant-principal';
export type TeacherMobileRecordMode = 'student' | 'class';
export type TeacherMobileClassListMode = 'class' | 'team';

interface TeacherMobileScreenBackgroundProps {
    variant?: TeacherMobileScreenBackgroundVariant;
    recordMode?: TeacherMobileRecordMode;
    classListMode?: TeacherMobileClassListMode;
    preview?: TeacherGradientPreviewConfig;
}

const contextPanelClass = 'absolute inset-0 transition-opacity [transition-duration:var(--tm-context-switch-duration)] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none';

const SharedAmbientBase = () => (
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_92%,var(--tm-glow-primary-subtle),transparent_34%),radial-gradient(circle_at_4%_68%,var(--tm-glow-secondary-subtle),transparent_30%),linear-gradient(180deg,var(--tm-bg-page)_0%,var(--tm-bg-page-mid)_58%,var(--tm-bg-page-low)_100%)]" />
);

const ContextAmbientPanel: React.FC<{
    visible: boolean;
    primaryGlow: string;
    secondaryGlow: string;
}> = ({ visible, primaryGlow, secondaryGlow }) => (
    <div className={`${contextPanelClass} ${visible ? 'opacity-100' : 'opacity-0'}`}>
        <div
            className="absolute inset-0"
            style={{
                background: `radial-gradient(circle at 8% -6%, ${primaryGlow}, transparent 34%), radial-gradient(circle at 96% 0%, ${secondaryGlow}, transparent 30%)`,
            }}
        />
    </div>
);

const PreviewBackgroundPanel: React.FC<{
    visible: boolean;
    preview: TeacherGradientPreviewConfig;
    direction: TeacherGradientDirection;
}> = ({ visible, preview, direction }) => {
    const visual = getTeacherGradientPreviewVisual(preview, direction);

    return (
        <div
            className={`${contextPanelClass} overflow-hidden ${visible ? 'opacity-100' : 'opacity-0'}`}
            style={{
                backgroundColor: visual.backgroundColor,
                backgroundImage: visual.backgroundImage,
                backgroundSize: visual.backgroundSize,
                backgroundPosition: visual.backgroundPosition,
                backgroundRepeat: visual.backgroundRepeat,
            }}
        >
            {visual.overlayBackgroundImage && (
                <div
                    className="absolute -left-[28%] -top-[10%] h-[68%] w-[156%]"
                    style={{
                        backgroundImage: visual.overlayBackgroundImage,
                        filter: 'blur(24px)',
                        transform: 'rotate(-8deg)',
                    }}
                />
            )}
        </div>
    );
};

const TeacherMobileScreenBackground: React.FC<TeacherMobileScreenBackgroundProps> = ({
    variant = 'ambient',
    recordMode = 'student',
    classListMode = 'class',
    preview,
}) => {
    if (variant === 'assistant-headteacher' || variant === 'assistant-principal') {
        return <div className={`absolute inset-0 overflow-hidden ${variant === 'assistant-principal' ? 'ai-assistant-theme-principal principal-agent-gradient-page' : 'ai-assistant-theme-headteacher headteacher-agent-gradient-page'}`} aria-hidden="true" />;
    }

    if (variant === 'preview' && preview) {
        const visual = getTeacherGradientPreviewVisual(preview);
        return (
            <div
                className="absolute inset-0 overflow-hidden"
                style={{
                    backgroundColor: visual.backgroundColor,
                    backgroundImage: visual.backgroundImage,
                    backgroundSize: visual.backgroundSize,
                    backgroundPosition: visual.backgroundPosition,
                    backgroundRepeat: visual.backgroundRepeat,
                }}
                aria-hidden="true"
            >
                {visual.overlayBackgroundImage && (
                    <div
                        className="absolute -left-[28%] -top-[10%] h-[68%] w-[156%]"
                        style={{
                            backgroundImage: visual.overlayBackgroundImage,
                            filter: 'blur(24px)',
                            transform: 'rotate(-8deg)',
                        }}
                    />
                )}
            </div>
        );
    }

    if (variant === 'plain') {
        return <div className="absolute inset-0 bg-[var(--tm-page-plain-header-bg)]" aria-hidden="true" />;
    }

    if (variant === 'student-detail') {
        return <div className="absolute inset-0 bg-[var(--tm-page-plain-content-bg)]" aria-hidden="true" />;
    }

    if (variant === 'me') {
        return (
            <div
                className="absolute inset-0 overflow-hidden bg-[var(--tm-me-gradient-page-end)]"
                style={{
                    backgroundImage: [
                        'radial-gradient(ellipse 90% 34% at 14% 2%, var(--tm-me-gradient-primary-field) 0%, var(--tm-me-gradient-primary-soft) 48%, transparent 80%)',
                        'radial-gradient(ellipse 84% 34% at 96% 4%, var(--tm-me-gradient-sky-field) 0%, var(--tm-me-gradient-sky-soft) 52%, transparent 82%)',
                        'radial-gradient(ellipse 72% 28% at 14% 52%, var(--tm-me-gradient-ambient-warm) 0%, transparent 72%)',
                        'radial-gradient(ellipse 68% 28% at 88% 58%, var(--tm-me-gradient-ambient-sky) 0%, transparent 74%)',
                        'linear-gradient(180deg, var(--tm-me-gradient-base) 0%, var(--tm-me-gradient-mid) 16%, var(--tm-bg-page) 36%, var(--tm-me-gradient-page-end) 100%)',
                    ].join(', '),
                }}
                aria-hidden="true"
            />
        );
    }

    if (variant === 'record') {
        if (preview) {
            return (
                <div className="absolute inset-0 overflow-hidden bg-[var(--tm-bg-page)]" aria-hidden="true">
                    <PreviewBackgroundPanel visible preview={preview} direction="forward" />
                </div>
            );
        }

        return (
            <div
                className="absolute inset-0 overflow-hidden bg-[var(--tm-bg-page)]"
                style={recordHomeScreenBackgroundVariables as React.CSSProperties}
                aria-hidden="true"
            >
                <SharedAmbientBase />
                <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[340px]"
                    style={{
                        backgroundImage: [
                            'radial-gradient(ellipse 84% 58% at 10% -8%, var(--tm-record-ambient-warm-glow) 0%, var(--tm-record-ambient-warm-soft) 48%, transparent 78%)',
                            'radial-gradient(ellipse 76% 52% at 92% 4%, var(--tm-record-ambient-sky-glow) 0%, var(--tm-record-ambient-sky-soft) 50%, transparent 78%)',
                            'linear-gradient(180deg, var(--tm-record-header-start) 0%, var(--tm-record-header-mid) 36%, var(--tm-record-header-fade) 72%, transparent 100%)',
                        ].join(', '),
                    }}
                />
            </div>
        );
    }

    const isContextual = variant === 'class-list';
    const isPrimaryContext = classListMode === 'class';

    if (isContextual && preview) {
        return (
            <div className="absolute inset-0 overflow-hidden bg-[var(--tm-bg-page)]" aria-hidden="true">
                <PreviewBackgroundPanel visible preview={preview} direction="forward" />
                <PreviewBackgroundPanel visible={!isPrimaryContext} preview={preview} direction="reverse" />
            </div>
        );
    }

    const primaryGlow = variant === 'class-list'
        ? 'var(--tm-class-list-class-glow)'
        : 'var(--tm-glow-primary)';
    const secondaryGlow = variant === 'class-list'
        ? 'var(--tm-class-list-team-glow)'
        : 'var(--tm-glow-secondary)';

    return (
        <div
            className="absolute inset-0 overflow-hidden bg-[var(--tm-bg-page)]"
            aria-hidden="true"
        >
            <SharedAmbientBase />
            {variant === 'ambient' ? (
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_8%_2%,var(--tm-glow-primary),transparent_32%),radial-gradient(circle_at_94%_18%,var(--tm-glow-secondary),transparent_34%)]" />
            ) : (
                <>
                    <ContextAmbientPanel
                        visible={isPrimaryContext}
                        primaryGlow={primaryGlow}
                        secondaryGlow={secondaryGlow}
                    />
                    <ContextAmbientPanel
                        visible={!isPrimaryContext}
                        primaryGlow={secondaryGlow}
                        secondaryGlow={primaryGlow}
                    />
                </>
            )}
        </div>
    );
};

export default TeacherMobileScreenBackground;
