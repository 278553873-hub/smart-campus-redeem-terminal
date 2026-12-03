import React, { useEffect, useMemo, useState } from 'react';
import { toStudentTermWheelOption, type StudentTermOption } from '../../domain/studentTerms';
import { teacherMobileYellowSheetVariables } from '../../styles/teacherMobileYellowTheme';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import MobileTermWheel from '../ui/MobileTermWheel';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';

interface StudentTermPickerSheetProps {
    open: boolean;
    value: string;
    options: readonly StudentTermOption[];
    onSelect: (value: string) => void;
    onClose: () => void;
    title?: string;
    confirmLabel?: string;
    radioGroupAriaLabel?: string;
}

export const formatCompactStudentTermLabel = (option: StudentTermOption): string => {
    const compact = option.label.replace(/\s+/g, '').replace('学年', '');
    return option.isCurrent ? `${compact}（本学期）` : compact;
};

/**
 * 学生详情通用「选择学期」底部抽屉（晨光晴金规范 · 双列滚轮）：
 * - 供学生个人详情首页眉标、成长报告目录页及后续按学期筛选的子页面共同复用；
 * - 左列上下滑动选择学年（旧在上、新在下），右列联动选择上学期/下学期并防选空；
 * - 顶部提供「本学期」快捷回跳胶囊，底部提供等宽「取消 / 确定」按钮并防滚动未停稳误触。
 */
const StudentTermPickerSheet: React.FC<StudentTermPickerSheetProps> = ({
    open,
    value,
    options,
    onSelect,
    onClose,
    title = '选择学期',
    confirmLabel = '确定',
}) => {
    const wheelOptions = useMemo(
        () => options.map(toStudentTermWheelOption),
        [options],
    );
    const currentOption = useMemo(
        () => options.find(option => option.isCurrent),
        [options],
    );
    const [draft, setDraft] = useState(value);
    const [session, setSession] = useState(0);
    const [settling, setSettling] = useState(false);

    useEffect(() => {
        if (!open) return;
        setDraft(value);
        setSession(current => current + 1);
        setSettling(false);
        // 每次重新打开时恢复已确认的学期；父页面重渲染不覆盖正在滑动的草稿。
    }, [open]);

    const resolvedDraft = useMemo(() => {
        if (options.some(option => option.value === draft)) return draft;
        if (options.some(option => option.value === value)) return value;
        return options[0]?.value ?? '';
    }, [draft, options, value]);

    const hasOptions = wheelOptions.length > 0 && Boolean(resolvedDraft);
    const shortcutDisabled = !currentOption || (value === currentOption.value && resolvedDraft === currentOption.value);

    const handleConfirm = () => {
        if (!hasOptions || settling) return;
        onSelect(resolvedDraft);
        onClose();
    };

    const focusClass = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]';
    const confirmAppearance = !hasOptions
        ? 'bg-[var(--tm-input-disabled-bg)] text-[var(--tm-input-disabled-text)]'
        : `bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)] active:bg-[var(--tm-brand-primary-pressed,var(--tm-brand-primary))] ${settling ? 'opacity-[0.85]' : 'opacity-100'}`;

    const footer = (
        <div className="grid grid-cols-2 gap-2.5">
            <button
                type="button"
                onClick={onClose}
                className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-gold-sheet-secondary-btn-bg,var(--tm-bg-surface-soft))] font-medium text-[var(--tm-text-primary)] active:bg-[var(--tm-gold-sheet-secondary-btn-pressed-bg,var(--tm-bg-surface-muted))] ${focusClass}`}
            >
                取消
            </button>
            <button
                type="button"
                disabled={!hasOptions || settling}
                onClick={handleConfirm}
                className={`${mobileSheetActionClass} flex items-center justify-center font-semibold transition-[opacity,background-color] [transition-duration:var(--tm-duration-fast)] motion-reduce:transition-none ${confirmAppearance} ${focusClass}`}
            >
                {confirmLabel}
            </button>
        </div>
    );

    return (
        <MobileBottomSheet
            open={open}
            title={title}
            sheetClassName="tm-gold-sheet"
            themeVariables={teacherMobileYellowSheetVariables as React.CSSProperties}
            showHandle={false}
            contentInset="none"
            flushContentBottom
            footerSpacing="standard"
            footer={footer}
            header={(
                <MobileSunlitSheetHeader
                    title={title}
                    titleExtra={currentOption ? (
                        <button
                            type="button"
                            disabled={shortcutDisabled}
                            onClick={() => {
                                onSelect(currentOption.value);
                                onClose();
                            }}
                            className="tm-gold-picker-shortcut"
                        >
                            <span>本学期</span>
                        </button>
                    ) : undefined}
                    onClose={onClose}
                />
            )}
            onClose={onClose}
        >
            <div className="pt-2 pb-0.5 text-[length:var(--tm-font-size-body)] font-medium leading-5">
                <MobileTermWheel
                    key={session}
                    value={resolvedDraft}
                    terms={wheelOptions}
                    onSelect={setDraft}
                    onSettlingChange={setSettling}
                />
            </div>
        </MobileBottomSheet>
    );
};

export default StudentTermPickerSheet;
