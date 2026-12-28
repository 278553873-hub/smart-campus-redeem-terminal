import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import MobileBottomSheet from '../ui/MobileBottomSheet';
import MobileClassCascadePicker, { type MobileClassCascadeGroup } from '../ui/MobileClassCascadePicker';
import MobileFilterDropdown from '../ui/MobileFilterDropdown';
import MobileSearchInput from '../ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../ui/MobileSunlitSheetHeader';
import { mobileSheetActionClass } from '../ui/mobileSheetActionStyles';
import { recordHomePageVariables } from '../../styles/teacherMobileTokens';
import {
    dedupeStudentTargets,
    groupStudentsByClass,
    parseTargetDisplay,
    type RecordTarget,
} from '../../domain/teacherRecordLogModel';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../../domain/teacherSpaceAccess';
import type { ClassInfo } from '../../types';

const sunlitSheetTheme = recordHomePageVariables as React.CSSProperties;

const CN_CLASS_NUM_MAP: Record<string, string> = {
    一: '1',
    二: '2',
    三: '3',
    四: '4',
    五: '5',
    六: '6',
    七: '7',
    八: '8',
    九: '9',
    十: '10',
};

const YEAR_TO_GRADE_LABEL: Record<string, string> = {
    '2026': '一年级',
    '2025': '二年级',
    '2024': '三年级',
    '2023': '四年级',
    '2022': '五年级',
    '2021': '六年级',
};

const normalizeClassKey = (value: string): string => value
    .trim()
    .replace(/^[小初高]/, '')
    .replace(/(一|二|三|四|五|六|七|八|九|十)班$/, (_, cn: string) => `${CN_CLASS_NUM_MAP[cn]}班`);

const inferGradeLabelFromClassName = (className: string): string => {
    const yearMatch = className.match(/(20\d{2})级/);
    if (yearMatch && YEAR_TO_GRADE_LABEL[yearMatch[1]]) {
        return YEAR_TO_GRADE_LABEL[yearMatch[1]];
    }
    const cnGradeMatch = className.match(/([一二三四五六七八九]年级|高[一二三]|[大小中]班)/);
    if (cnGradeMatch) return cnGradeMatch[1];
    return '全部班级';
};

const isSameStudent = (left: RecordTarget, right: RecordTarget): boolean => {
    if (left.id === right.id) return true;
    const leftParsed = parseTargetDisplay(left);
    const rightParsed = parseTargetDisplay(right);
    return leftParsed.primary === rightParsed.primary
        && normalizeClassKey(leftParsed.secondary?.replace(/[()]/g, '') ?? '')
            === normalizeClassKey(rightParsed.secondary?.replace(/[()]/g, '') ?? '');
};

export interface RecordStudentAddSheetProps {
    open: boolean;
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    preferredGroupMembers?: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    onClose: () => void;
    onConfirm: (addedStudents: RecordTarget[]) => void;
}

interface StudentAddViewModelOptions {
    existingTargets: readonly RecordTarget[];
    candidates: readonly RecordTarget[];
    preferredGroupMembers?: readonly RecordTarget[];
    classes?: readonly ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    formatClassReferences?: (value: string) => string;
    initialQuery?: string;
    initialCascadeOpen?: boolean;
    resetKey?: string;
    enabled?: boolean;
}

export const useStudentAddViewModel = ({
    existingTargets,
    candidates,
    preferredGroupMembers = [],
    classes = [],
    currentSpace,
    formatClassReferences,
    initialQuery = '',
    initialCascadeOpen = false,
    resetKey,
    enabled = true,
}: StudentAddViewModelOptions) => {
    const [query, setQuery] = useState(initialQuery);
    const [selectedStudents, setSelectedStudents] = useState<RecordTarget[]>([]);
    const [selectedClassId, setSelectedClassId] = useState('');
    const [activeGrade, setActiveGrade] = useState('');
    const [cascadeOpen, setCascadeOpen] = useState(initialCascadeOpen);
    const filterTriggerRef = useRef<HTMLButtonElement | null>(null);
    const cascadeDropdownId = useId();

    const getDisplayClassLabel = (classInfo: ClassInfo): string => (
        currentSpace
            ? getTeacherClassDisplayName(classInfo, currentSpace)
            : formatClassReferences
                ? formatClassReferences(classInfo.name)
                : classInfo.name
    );

    const preferredClassKey = useMemo(() => {
        if (!enabled) return '';
        const anchor = existingTargets.find(item => !item.group);
        if (!anchor) return '';
        const parsed = parseTargetDisplay(anchor, formatClassReferences);
        const rawClass = anchor.className ?? parsed.secondary?.replace(/[()]/g, '') ?? '';
        return normalizeClassKey(rawClass);
    }, [enabled, existingTargets, formatClassReferences]);

    const authorizedPool = useMemo(() => {
        if (!enabled) return [];
        return dedupeStudentTargets(candidates);
    }, [enabled, candidates]);

    const cascadeGroups = useMemo<MobileClassCascadeGroup[]>(() => {
        if (!enabled) return [];
        if (classes.length > 0) {
            const byGrade = new Map<string, ClassInfo[]>();
            for (const classInfo of classes) {
                const grade = classInfo.gradeLevel || inferGradeLabelFromClassName(classInfo.name);
                const bucket = byGrade.get(grade);
                if (bucket) {
                    bucket.push(classInfo);
                } else {
                    byGrade.set(grade, [classInfo]);
                }
            }
            return Array.from(byGrade.entries()).map(([gradeLabel, gradeClasses]) => ({
                gradeLabel,
                classes: gradeClasses,
            }));
        }

        const fallbackGroups = groupStudentsByClass(authorizedPool, undefined, formatClassReferences);
        const byGrade = new Map<string, ClassInfo[]>();
        for (const group of fallbackGroups) {
            const grade = inferGradeLabelFromClassName(group.className);
            const syntheticClass: ClassInfo = {
                id: `add_cls_${normalizeClassKey(group.className)}`,
                name: group.className,
                gradeLevel: grade,
                studentCount: group.students.length,
                tags: [],
            };
            const bucket = byGrade.get(grade);
            if (bucket) {
                bucket.push(syntheticClass);
            } else {
                byGrade.set(grade, [syntheticClass]);
            }
        }
        return Array.from(byGrade.entries()).map(([gradeLabel, gradeClasses]) => ({
            gradeLabel,
            classes: gradeClasses,
        }));
    }, [enabled, classes, authorizedPool, formatClassReferences]);

    const flatCascadeClasses = useMemo(
        () => cascadeGroups.flatMap(group => group.classes),
        [cascadeGroups],
    );

    const studentsByClassKey = useMemo(() => {
        const map = new Map<string, RecordTarget[]>();
        if (!enabled) return map;
        for (const student of authorizedPool) {
            const parsed = parseTargetDisplay(student, formatClassReferences);
            const rawClass = student.className ?? parsed.secondary?.replace(/[()]/g, '') ?? '';
            const key = normalizeClassKey(rawClass);
            const bucket = map.get(key);
            if (bucket) {
                bucket.push(student);
            } else {
                map.set(key, [student]);
            }
        }
        return map;
    }, [enabled, authorizedPool, formatClassReferences]);

    const defaultClassSelection = useMemo(() => {
        if (preferredClassKey) {
            const matched = flatCascadeClasses.find(
                classInfo => normalizeClassKey(classInfo.name) === preferredClassKey
                    || normalizeClassKey(getDisplayClassLabel(classInfo)) === preferredClassKey,
            );
            if (matched) return matched;
        }
        return flatCascadeClasses[0] ?? null;
    }, [preferredClassKey, flatCascadeClasses]);

    useEffect(() => {
        if (!resetKey) return;
        setQuery(initialQuery);
        setSelectedStudents([]);
        setCascadeOpen(initialCascadeOpen);
        const targetClass = defaultClassSelection;
        setSelectedClassId(targetClass?.id ?? '');
        const ownerGroup = targetClass
            ? cascadeGroups.find(group => group.classes.some(cls => cls.id === targetClass.id))
            : cascadeGroups[0];
        setActiveGrade(ownerGroup?.gradeLabel ?? '');
    }, [resetKey, initialQuery, initialCascadeOpen]);

    const activeClassInfo = useMemo(() => (
        flatCascadeClasses.find(cls => cls.id === selectedClassId) ?? defaultClassSelection
    ), [flatCascadeClasses, selectedClassId, defaultClassSelection]);

    const effectiveGrade = useMemo(() => {
        if (cascadeGroups.some(group => group.gradeLabel === activeGrade)) return activeGrade;
        if (activeClassInfo) {
            const matchedGroup = cascadeGroups.find(
                group => group.classes.some(cls => cls.id === activeClassInfo.id),
            );
            if (matchedGroup) return matchedGroup.gradeLabel;
        }
        return cascadeGroups[0]?.gradeLabel ?? '';
    }, [cascadeGroups, activeGrade, activeClassInfo]);

    const activeClassStudents = useMemo(() => {
        if (!enabled || !activeClassInfo) return [];
        const byRaw = studentsByClassKey.get(normalizeClassKey(activeClassInfo.name));
        if (byRaw && byRaw.length > 0) return byRaw;
        return studentsByClassKey.get(normalizeClassKey(getDisplayClassLabel(activeClassInfo))) ?? [];
    }, [enabled, activeClassInfo, studentsByClassKey]);

    const trimmedQuery = query.trim().toLowerCase();
    const isSearching = trimmedQuery.length > 0;

    const searchResults = useMemo(() => {
        if (!enabled || !isSearching) return [];
        const matched: RecordTarget[] = [];
        for (const candidate of authorizedPool) {
            const parsed = parseTargetDisplay(candidate, formatClassReferences);
            if (parsed.primary.toLowerCase().includes(trimmedQuery)) {
                matched.push(candidate);
                if (matched.length >= 60) break;
            }
        }
        return matched;
    }, [enabled, isSearching, authorizedPool, trimmedQuery, formatClassReferences]);

    const toggleCandidate = (candidate: RecordTarget) => {
        setSelectedStudents(prev => {
            const exists = prev.some(item => isSameStudent(item, candidate));
            return exists
                ? prev.filter(item => !isSameStudent(item, candidate))
                : [...prev, candidate];
        });
    };

    const canSwitchClass = flatCascadeClasses.length > 1;
    const activeFilterLabel = activeClassInfo ? getDisplayClassLabel(activeClassInfo) : '';

    const renderCandidateRow = (candidate: RecordTarget, showClassName: boolean) => {
        const parsed = parseTargetDisplay(candidate, formatClassReferences);
        const classLabel = (
            candidate.className
                ? (formatClassReferences ? formatClassReferences(candidate.className) : candidate.className)
                : parsed.secondary?.replace(/[()]/g, '') ?? ''
        ).trim();
        const alreadyInEvent = existingTargets.some(item => !item.group && isSameStudent(item, candidate));
        const selected = !alreadyInEvent && selectedStudents.some(item => isSameStudent(item, candidate));

        return (
            <button
                key={`${candidate.id}-${parsed.primary}-${classLabel}`}
                type="button"
                disabled={alreadyInEvent}
                aria-pressed={!alreadyInEvent ? selected : undefined}
                onClick={() => !alreadyInEvent && toggleCandidate(candidate)}
                aria-label={
                    alreadyInEvent
                        ? `${parsed.primary}，已添加`
                        : selected
                            ? `取消勾选 ${parsed.primary}`
                            : `勾选追加 ${parsed.primary}`
                }
                className={`flex min-h-[48px] w-full items-center justify-between gap-[var(--tm-space-3)] rounded-[10px] border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                    alreadyInEvent
                        ? 'border-transparent bg-[var(--tm-bg-surface-soft)] opacity-65'
                        : selected
                            ? 'border-[var(--tm-gold-sheet-option-active-border,#F2B807)] bg-[var(--tm-gold-sheet-option-active-bg,#FFFDF2)]'
                            : 'border-transparent bg-[var(--tm-bg-surface-soft)]'
                }`}
            >
                <div className="flex min-w-0 flex-1 items-baseline gap-[var(--tm-space-2)]">
                    <span className="shrink-0 text-[length:var(--tm-font-size-body)] font-semibold leading-5 text-[var(--tm-text-primary)]">
                        {parsed.primary}
                    </span>
                    {showClassName && classLabel && (
                        <span className="min-w-0 truncate text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                            {classLabel}
                        </span>
                    )}
                </div>

                {alreadyInEvent ? (
                    <span className="inline-flex h-7 shrink-0 items-center justify-center rounded-full bg-[var(--tm-bg-surface-muted)] px-2.5 text-[length:var(--tm-font-size-badge)] font-medium text-[var(--tm-text-tertiary)]">
                        已添加
                    </span>
                ) : (
                    <span
                        data-add-student-check
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                            selected
                                ? 'bg-[var(--tm-brand-primary)] text-[var(--tm-brand-primary-foreground)]'
                                : 'border border-[var(--tm-border-control)] bg-[var(--tm-bg-surface)]'
                        }`}
                    >
                        {selected && <Check className="h-3.5 w-3.5" strokeWidth={2.6} />}
                    </span>
                )}
            </button>
        );
    };

    const renderSubHeader = () => (
        <div className="bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-3)] pt-[var(--tm-space-1)]">
            <MobileSearchInput
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="搜索学生姓名"
                aria-label="搜索学生姓名"
                density="compact"
                appearance="filled"
                fillTone="soft"
            />
        </div>
    );

    const renderBody = () => (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden" data-record-student-add-body>
            {isSearching ? (
                <section
                    aria-label="搜索结果"
                    data-add-panel="search"
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar"
                >
                    {searchResults.length > 0 ? (
                        searchResults.map(candidate => renderCandidateRow(candidate, true))
                    ) : (
                        <div className="py-12 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                            无匹配结果
                        </div>
                    )}
                </section>
            ) : (
                <section aria-label="按班级追加学生" data-add-panel="class" className="flex min-h-0 flex-1 flex-col overflow-hidden">
                    {activeClassInfo && (
                        <div className="flex shrink-0 items-center bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] pb-[var(--tm-space-3)] pt-0">
                            <button
                                ref={filterTriggerRef}
                                type="button"
                                disabled={!canSwitchClass}
                                aria-expanded={canSwitchClass ? cascadeOpen : undefined}
                                aria-controls={canSwitchClass ? cascadeDropdownId : undefined}
                                aria-label={canSwitchClass ? `切换班级，当前 ${activeFilterLabel}` : activeFilterLabel}
                                onClick={() => canSwitchClass && setCascadeOpen(prev => !prev)}
                                className={`inline-flex h-8 max-w-full items-center gap-[var(--tm-space-1)] rounded-full px-[var(--tm-space-3)] text-[length:var(--tm-font-size-compact)] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] ${
                                    cascadeOpen
                                        ? 'bg-[var(--tm-brand-primary-soft-strong)] text-[var(--tm-brand-primary-foreground)]'
                                        : 'bg-[var(--tm-bg-surface-soft)] text-[var(--tm-text-primary)]'
                                }`}
                            >
                                <span className="truncate">{activeFilterLabel}</span>
                                {canSwitchClass && (
                                    <ChevronDown
                                        aria-hidden="true"
                                        className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                                            cascadeOpen
                                                ? 'rotate-180 text-[var(--tm-brand-primary-foreground)]'
                                                : 'text-[var(--tm-text-tertiary)]'
                                        }`}
                                    />
                                )}
                            </button>
                        </div>
                    )}

                    <div className="relative min-h-0 flex-1 overflow-hidden">
                        <div className="h-full overflow-y-auto overscroll-contain px-[var(--tm-space-4)] pb-6 pt-0 space-y-[var(--tm-space-2)] no-scrollbar">
                            {preferredGroupMembers.length > 0 && (
                                <div className="mb-[var(--tm-space-3)] space-y-[var(--tm-space-2)]">
                                    <div className="flex items-center justify-between gap-2 pt-0.5">
                                        <span className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                                            本小组成员（{preferredGroupMembers.length}人）
                                        </span>
                                        {preferredGroupMembers.some(
                                            member => !existingTargets.some(item => !item.group && isSameStudent(item, member))
                                                && !selectedStudents.some(item => isSameStudent(item, member)),
                                        ) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedStudents(prev => {
                                                        const next = [...prev];
                                                        for (const member of preferredGroupMembers) {
                                                            const inEvent = existingTargets.some(item => !item.group && isSameStudent(item, member));
                                                            if (!inEvent && !next.some(item => isSameStudent(item, member))) {
                                                                next.push(member);
                                                            }
                                                        }
                                                        return next;
                                                    });
                                                }}
                                                className="text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-brand-primary-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                                            >
                                                全选组员
                                            </button>
                                        )}
                                    </div>
                                    {preferredGroupMembers.map(member => renderCandidateRow(member, false))}
                                    <div className="pt-1 text-[length:var(--tm-font-size-meta)] font-semibold text-[var(--tm-text-secondary)]">
                                        按班级选其他学生
                                    </div>
                                </div>
                            )}
                            {activeClassStudents.length > 0 ? (
                                activeClassStudents.map(candidate => renderCandidateRow(candidate, false))
                            ) : (
                                <div className="py-12 text-center text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-tertiary)]">
                                    暂无可选学生
                                </div>
                            )}
                        </div>

                        {canSwitchClass && (
                            <MobileFilterDropdown
                                open={cascadeOpen}
                                id={cascadeDropdownId}
                                label="按年级和班级选择"
                                triggerRef={filterTriggerRef}
                                onClose={() => setCascadeOpen(false)}
                                panelClassName="rounded-b-[16px] overflow-hidden [box-shadow:var(--tm-shadow-sheet)]"
                            >
                                <div
                                    data-add-class-cascade
                                    className="relative h-[288px] bg-[var(--tm-bg-surface)]"
                                >
                                    <MobileClassCascadePicker
                                        groups={cascadeGroups}
                                        activeGrade={effectiveGrade}
                                        onActiveGradeChange={setActiveGrade}
                                        selectionMode="single"
                                        selectedClassId={activeClassInfo?.id ?? ''}
                                        getClassLabel={getDisplayClassLabel}
                                        onSelectClass={nextClassId => {
                                            setSelectedClassId(nextClassId);
                                            setCascadeOpen(false);
                                        }}
                                        ariaLabel="按年级和班级选择"
                                    />
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute bottom-0 left-0 h-5 w-[110px] bg-gradient-to-t from-[var(--tm-bg-surface-muted)] to-transparent"
                                    />
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute bottom-0 left-[110px] right-0 h-5 bg-gradient-to-t from-[var(--tm-bg-surface)] to-transparent"
                                    />
                                </div>
                                <div className="grid h-3 shrink-0 grid-cols-[110px_1fr]" aria-hidden="true">
                                    <span className="bg-[var(--tm-bg-surface-muted)]" />
                                    <span className="bg-[var(--tm-bg-surface)]" />
                                </div>
                            </MobileFilterDropdown>
                        )}
                    </div>
                </section>
            )}
        </div>
    );

    const isEmptyInitial = existingTargets.filter(item => !item.group).length === 0;
    const renderFooter = ({
        onCancel,
        onConfirm,
        cancelLabel = '取消',
    }: {
        onCancel: () => void;
        onConfirm: (addedStudents: RecordTarget[]) => void;
        cancelLabel?: string;
    }) => (
        <div className="grid grid-cols-2 gap-3">
            <button
                type="button"
                onClick={onCancel}
                className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-bg-surface-soft)] font-medium text-[var(--tm-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                {cancelLabel}
            </button>
            <button
                type="button"
                disabled={selectedStudents.length === 0}
                onClick={() => selectedStudents.length > 0 && onConfirm(selectedStudents)}
                className={`${mobileSheetActionClass} flex items-center justify-center bg-[var(--tm-brand-primary)] font-semibold text-[var(--tm-brand-primary-foreground)] [font-variant-numeric:tabular-nums] disabled:bg-[var(--tm-input-disabled-bg)] disabled:text-[var(--tm-input-disabled-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]`}
            >
                {selectedStudents.length > 0 ? `确定（${selectedStudents.length}人）` : '确定'}
            </button>
        </div>
    );

    return {
        isEmptyInitial,
        selectedCount: selectedStudents.length,
        renderSubHeader,
        renderBody,
        renderFooter,
    };
};

export const RecordStudentAddContent: React.FC<StudentAddViewModelOptions & {
    onClose?: () => void;
    onConfirm: (addedStudents: RecordTarget[]) => void;
}> = ({
    existingTargets,
    candidates,
    classes,
    currentSpace,
    formatClassReferences,
    initialQuery,
    initialCascadeOpen,
    onClose,
    onConfirm,
}) => {
    const { isEmptyInitial, renderSubHeader, renderBody, renderFooter } = useStudentAddViewModel({
        existingTargets,
        candidates,
        classes,
        currentSpace,
        formatClassReferences,
        initialQuery,
        initialCascadeOpen,
    });

    return (
        <div className="tm-gold-sheet flex h-[560px] flex-col overflow-hidden" style={sunlitSheetTheme}>
            <MobileSunlitSheetHeader
                title={isEmptyInitial ? '选择学生' : '追加学生'}
                onClose={onClose ?? (() => undefined)}
            />
            {renderSubHeader()}
            {renderBody()}
            <div className="shrink-0 bg-[var(--tm-bg-surface)] px-[var(--tm-space-4)] py-3">
                {renderFooter({ onCancel: onClose ?? (() => undefined), onConfirm })}
            </div>
        </div>
    );
};

/**
 * 方案 B · 追加学生弹窗（按姓名权限搜索 + 轻量无横线班级胶囊级联 + 多选勾选确认追加）：
 * - 已在本事件名单中的学生自动灰显防重；
 * - 支持跨班多选勾选，点击底部「确认追加（N人）」按钮后正式生效，避免误触。
 */
const RecordStudentAddSheet: React.FC<RecordStudentAddSheetProps> = ({
    open,
    existingTargets,
    candidates,
    preferredGroupMembers,
    classes,
    currentSpace,
    formatClassReferences,
    onClose,
    onConfirm,
}) => {
    const resetKey = open ? 'open' : undefined;
    const { isEmptyInitial, renderSubHeader, renderBody, renderFooter } = useStudentAddViewModel({
        existingTargets,
        candidates,
        preferredGroupMembers,
        classes,
        currentSpace,
        formatClassReferences,
        resetKey,
        enabled: open,
    });
    const title = isEmptyInitial ? '选择学生' : '追加学生';

    return (
        <MobileBottomSheet
            open={open}
            title={title}
            size="tall"
            showHandle={false}
            contentInset="none"
            contentLayout="fill"
            flushContentBottom
            sheetClassName="tm-gold-sheet"
            themeVariables={sunlitSheetTheme}
            header={(
                <MobileSunlitSheetHeader
                    title={title}
                    onClose={onClose}
                />
            )}
            subHeader={open ? renderSubHeader() : undefined}
            footer={open ? renderFooter({ onCancel: onClose, onConfirm }) : undefined}
            onClose={onClose}
        >
            {open ? renderBody() : null}
        </MobileBottomSheet>
    );
};

export default RecordStudentAddSheet;
