import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ASSETS } from '../assets/images';
import voiceOnboardingArrow from '../assets/resources/teacher-mobile-icons/by-page/02-记录/记录首页/voice-onboarding-arrow-solid-gold.svg';
import { BackIcon, ChevronRightIcon } from '../components/Icons';
import {
    RecordCommentEditSheet,
    RecordEventActionSheet,
    RecordEventPhotosSheet,
    RecordGroupAddSheet,
    RecordGroupListSheet,
    RecordGroupMemberSyncSheet,
    RecordGroupSwapSheet,
    RecordParentActionSheet,
    RecordRawContentEditSheet,
    RecordScoreEditSheet,
    RecordStudentAddSheet,
    RecordStudentListSheet,
    RecordStudentSwapSheet,
    RecordClassSwapSheet,
    RecordClassAddSheet,
    RecordClassListSheet,
    RecordTargetEditSheet,
} from '../components/record/RecordActionSheets';
import RecordSubmissionCard from '../components/record/RecordSubmissionCard';
import RecordTagPickerSheet from '../components/record/RecordTagPickerSheet';
import { getEnabledRecordTags, RECORD_TAGS_FEATURE_ENABLED } from '../../shared/recordTags';
import { useSchoolRecordTagConfig } from '../hooks/useSchoolRecordTagConfig';
import MobileConfirmSheet from '../components/ui/MobileConfirmSheet';
import MobileEmptyState from '../components/ui/MobileEmptyState';
import MobileFramelessTabBar from '../components/ui/MobileFramelessTabBar';
import MobileSunlitDatePickerSheet from '../components/ui/MobileSunlitDatePickerSheet';
import MobileSunlitSheetHeader from '../components/ui/MobileSunlitSheetHeader';
import MobileToast from '../components/ui/MobileToast';
import { useTeacherRecordAnalysis, type RecordAnalysisOptions } from '../hooks/useTeacherRecordAnalysis';
import {
    appendGroupsAndSyncStudents,
    buildDemoSingleEventAnalysis,
    dedupeGroupTargets,
    extractSubmissionDate,
    formatScoreValue,
    formatTargetFullLabel,
    getGroupMembersFromTargets,
    getRecordEvents,
    getRecordTargetKind,
    getRecordEventStudents,
    type RecordTargetKind,
    INITIAL_TEACHER_RECORD_LOGS,
    parseAudioDurationSeconds,
    parseTargetDisplay,
    RECORD_DEMO_GROUP_POOL,
    RECORD_DEMO_STUDENT_POOL,
    removeGroupAndSyncStudents,
    replaceGroupAndSyncStudents,
    resolveEventTone,
    syncLogWithEvents,
    type RecordEventPhoto,
    type RecordScoreItem,
    type RecordTarget,
    type TeacherRecordEvent,
    type TeacherRecordLog,
    type TeacherRecordSubmission,
} from '../domain/teacherRecordLogModel';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../domain/teacherSpaceAccess';
import { recordHomePageVariables } from '../styles/teacherMobileTokens';
import type { ClassInfo } from '../types';
import { createVoicePlaybackController } from '../utils/recordVoicePlayback';

export { INITIAL_TEACHER_RECORD_LOGS as INITIAL_LOGS };
export type { TeacherRecordEvent, TeacherRecordLog, TeacherRecordSubmission };

const STUDENT_RECORD_GUIDE_EXAMPLES = [
    '张三同学今天主动帮助同学解决问题，值得表扬。',
    '2025级1班全体同学积极参加体育锻炼。',
    '2025级1班的1号，2号，3号，4号，7号同学在语文课堂上积极举手发言。',
    '李四和王五同学主动帮助老师搬桌椅',
] as const;

const CLASS_RECORD_GUIDE_EXAMPLES = [
    '3年级2班，有6个学生没有佩戴红领巾',
    '2年级6班，放学时班级队伍不整齐',
    '4年级3班，课间有3个学生在楼道追逐打闹',
    '5年级1班，晨检时发现教室桌椅摆放不整齐',
] as const;

interface ClassRecordLogViewProps {
    headerRightAccessory?: React.ReactNode;
    onStudentEvaluationChange?: RecordAnalysisOptions['onStudentEvaluationChange'];
    analysis?: ReturnType<typeof useTeacherRecordAnalysis>;
    classNameStr?: string;
    onBack: () => void;
    onStartRecord?: () => void;
    isMainView?: boolean;
    newRecordData?: TeacherRecordSubmission;
    onClearNewRecord?: () => void;
    logsState?: readonly [TeacherRecordLog[], React.Dispatch<React.SetStateAction<TeacherRecordLog[]>>];
    onToggleModal?: (isOpen: boolean) => void;
    addDemoTopBreathingSpace?: boolean;
    activeTab: 'student' | 'class';
    onTabChange: (tab: 'student' | 'class') => void;
    canRecordClass?: boolean;
    availableRecordScopes?: readonly ('student' | 'class')[];
    showFirstRecordGuide?: boolean;
    showFirstRecordGuideArrow?: boolean;
    onViewIndicators: () => void;
    classes?: ClassInfo[];
    currentSpace?: TeacherSpaceOption;
    studentTargets?: readonly RecordTarget[];
    groupTargets?: readonly RecordTarget[];
}

const emptyTargets: readonly RecordTarget[] = [];

type DirectEventFieldEditor =
    | { kind: 'targets'; logId: string; eventId: string; targetKind?: RecordTargetKind; multiSelect?: boolean; swapTarget?: RecordTarget }
    | { kind: 'class-list'; logId: string; eventId: string }
    | { kind: 'add-classes'; logId: string; eventId: string }
    | { kind: 'swap-class'; logId: string; eventId: string; swapTarget: RecordTarget }
    | { kind: 'student-list'; logId: string; eventId: string }
    | { kind: 'add-students'; logId: string; eventId: string }
    | { kind: 'swap-student'; logId: string; eventId: string; swapTarget: RecordTarget }
    | { kind: 'group-list'; logId: string; eventId: string }
    | { kind: 'add-groups'; logId: string; eventId: string }
    | { kind: 'swap-group'; logId: string; eventId: string; swapTarget: RecordTarget }
    | { kind: 'group-members'; logId: string; eventId: string }
    | { kind: 'scores'; logId: string; eventId: string; focusScoreIndex: number; mode: 'edit' | 'add' }
    | { kind: 'comment'; logId: string; eventId: string }
    | { kind: 'date'; logId: string; eventId: string }
    | { kind: 'photos'; logId: string; eventId: string }
    | { kind: 'tags'; logId: string; eventId: string };

type PendingRecordActionConfirm =
    | {
        kind: 'remove';
        log: TeacherRecordLog;
        event: TeacherRecordEvent;
        student: RecordTarget;
    }
    | {
        kind: 'remove-group';
        log: TeacherRecordLog;
        event: TeacherRecordEvent;
        group: RecordTarget;
    }
    | {
        kind: 'remove-class';
        log: TeacherRecordLog;
        event: TeacherRecordEvent;
        classTarget: RecordTarget;
    }
    | {
        kind: 'set-group-only';
        logId: string;
        eventId: string;
        studentCount: number;
    }
    | {
        kind: 'remove-score';
        log: TeacherRecordLog;
        event: TeacherRecordEvent;
        scoreIndex: number;
        scoreItem: RecordScoreItem;
    }
    | {
        kind: 'swap';
        logId: string;
        eventId: string;
        swapTarget: RecordTarget;
        nextStudent: RecordTarget;
        closeDirectEditor?: boolean;
        onConfirmed?: () => void;
    }
    | {
        kind: 'swap-class';
        logId: string;
        eventId: string;
        swapTarget: RecordTarget;
        nextClass: RecordTarget;
        closeDirectEditor?: boolean;
        onConfirmed?: () => void;
    }
    | {
        kind: 'swap-group';
        logId: string;
        eventId: string;
        swapTarget: RecordTarget;
        nextGroup: RecordTarget;
        syncStudents: boolean;
        closeDirectEditor?: boolean;
        onConfirmed?: () => void;
    }
    | {
        kind: 'delete-submission';
        log: TeacherRecordLog;
        eventCount: number;
    }
    | {
        kind: 'delete-event';
        logId: string;
        event: TeacherRecordEvent;
        isOnlyEvent: boolean;
    };

const ClassRecordLogView: React.FC<ClassRecordLogViewProps> = ({
    onBack,
    isMainView = false,
    newRecordData,
    onClearNewRecord,
    onToggleModal,
    logsState,
    addDemoTopBreathingSpace = false,
    activeTab,
    onTabChange,
    canRecordClass = false,
    availableRecordScopes = ['student', 'class'],
    showFirstRecordGuide = false,
    showFirstRecordGuideArrow = true,
    onViewIndicators,
    classes = [],
    currentSpace,
    studentTargets,
    groupTargets = emptyTargets,
    onStudentEvaluationChange,
    analysis,
    headerRightAccessory,
}) => {
    const recordScopes = availableRecordScopes.filter(scope => scope !== 'class' || canRecordClass);
    const showRecordScopeSwitch = recordScopes.length > 1;

    const localLogsState = useState<TeacherRecordLog[]>(INITIAL_TEACHER_RECORD_LOGS);
    const [logs, setLogs] = logsState ?? localLogsState;
    const processedRecordIdsRef = useRef<Set<string>>(new Set());
    const localAnalysis = useTeacherRecordAnalysis({ setLogs, classes, studentTargets, groupTargets, onStudentEvaluationChange });
    const { submitRecord, notifyPetForLog, scheduleDemoAnalysis, pendingTimersRef } = analysis ?? localAnalysis;
    const voicePlaybackRef = useRef(createVoicePlaybackController());
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [playingAudio, setPlayingAudio] = useState<{ id: string; durationMs: number; token: number } | null>(null);
    const [toastMessage, setToastMessage] = useState('');

    // 父级操作抽屉状态
    const [parentActionLogId, setParentActionLogId] = useState<string | null>(null);
    const [rawEditLogId, setRawEditLogId] = useState<string | null>(null);

    // 逐字段独立修改与子事件操作弹层状态（点哪改哪）
    const { tags: schoolRecordTags } = useSchoolRecordTagConfig();
    const [directEditor, setDirectEditor] = useState<DirectEventFieldEditor | null>(null);
    const [eventActionState, setEventActionState] = useState<{ logId: string; eventId: string } | null>(null);
    const [pendingStudentConfirm, setPendingStudentConfirm] = useState<PendingRecordActionConfirm | null>(null);

    const showToast = (message: string) => {
        setToastMessage(message);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastMessage(''), 2000);
    };

    const formatClassReferences = (value: string) => classes.reduce(
        (text, classInfo) => text.split(classInfo.name).join(
            currentSpace ? getTeacherClassDisplayName(classInfo, currentSpace) : classInfo.name,
        ),
        value,
    );

    const classCandidates = useMemo<RecordTarget[]>(() => (
        classes.length > 0
            ? classes.map(classInfo => ({
                id: classInfo.id,
                name: currentSpace ? getTeacherClassDisplayName(classInfo, currentSpace) : classInfo.name,
            }))
            : [
                { id: 'c_2025_1', name: '2025级一班' },
                { id: 'c_2025_2', name: '2025级二班' },
                { id: 'c_2024_1', name: '2024级一班' },
                { id: 'c_2024_2', name: '2024级二班' },
                { id: 'c_2023_3', name: '2023级三班' },
                { id: 'c_2022_1', name: '2022级一班' },
            ]
    ), [classes, currentSpace]);

    const studentCandidates = studentTargets ?? RECORD_DEMO_STUDENT_POOL;
    const mergedGroupCandidates = useMemo(
        () => dedupeGroupTargets([...groupTargets, ...RECORD_DEMO_GROUP_POOL]),
        [groupTargets],
    );

    const isAnyOverlayOpen = Boolean(
        parentActionLogId
        || rawEditLogId
        || directEditor
        || eventActionState
        || pendingStudentConfirm,
    );

    useEffect(() => {
        onToggleModal?.(isAnyOverlayOpen);
    }, [isAnyOverlayOpen, onToggleModal]);

    useEffect(() => () => {
        voicePlaybackRef.current.stop();
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    }, []);

    const patchSingleEvent = (
        logId: string,
        eventId: string,
        updater: (event: TeacherRecordEvent) => TeacherRecordEvent,
    ) => {
        setLogs(prev => prev.map(log => {
            if (log.id !== logId) return log;
            const currentEvents = getRecordEvents(log);
            const nextEvents = currentEvents.map(event => event.id === eventId ? updater(event) : event);
            notifyPetForLog(log, currentEvents, true);
            notifyPetForLog(log, nextEvents);
            return syncLogWithEvents(log, nextEvents);
        }));
    };

    // 承接悬浮录入条提交的新记录
    useEffect(() => {
        if (!newRecordData) return;
        const recordRequestId = newRecordData.requestId ?? `${newRecordData.type ?? 'record'}:${newRecordData.text ?? ''}`;
        if (processedRecordIdsRef.current.has(recordRequestId)) return;
        processedRecordIdsRef.current.add(recordRequestId);

        submitRecord({ ...newRecordData, requestId: recordRequestId, scope: newRecordData.scope ?? activeTab });
        onClearNewRecord?.();
    }, [newRecordData, onClearNewRecord]);

    // 语音播放与停止反馈（支持最长 60 秒，无暂停态；完整播完后可无限次重新播放）
    const handleToggleAudio = (log: TeacherRecordLog) => {
        if (playingAudio?.id === log.id) {
            voicePlaybackRef.current.stop();
            setPlayingAudio(null);
            return;
        }

        const durationMs = parseAudioDurationSeconds(log.audioDuration) * 1000;
        const token = voicePlaybackRef.current.start({
            text: log.content,
            durationMs,
            onEnd: () => {
                setPlayingAudio(current => current?.token === token ? null : current);
            },
        });
        setPlayingAudio({ id: log.id, durationMs, token });
    };

    // 父级操作回调
    const handleReanalyzeLog = (log: TeacherRecordLog, overrideText?: string) => {
        const nextText = overrideText ?? log.content;
        const dateStr = extractSubmissionDate(log.time) || new Date().toISOString().split('T')[0];
        const recordedAtIso = log.recordedAt || new Date().toISOString();

        setLogs(prev => prev.map(item => item.id === log.id ? {
            ...item,
            content: nextText,
            status: 'processing',
            errorMessage: undefined,
        } : item));

        const events = getRecordEvents(log);
        const groups = events.flatMap(event => event.targets.filter(target => target.group));
        notifyPetForLog(log, events, true);
        scheduleDemoAnalysis(log.id, nextText, log.scope, dateStr, recordedAtIso, groups.length ? groups : undefined);
    };

    const handleCopyLogContent = (target: TeacherRecordLog) => {
        const text = target.content.trim();
        if (!text) return;
        const fallbackCopy = () => {
            if (typeof document === 'undefined') return;
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand('copy');
            } finally {
                document.body.removeChild(textarea);
            }
        };
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(text).catch(fallbackCopy);
        } else {
            fallbackCopy();
        }
        showToast('已复制评价内容');
    };

    const executeDeleteSubmission = (target: TeacherRecordLog) => {
        pendingTimersRef.current.forEach((timer, key) => {
            if (key === target.id || key.startsWith(`${target.id}::`)) {
                clearTimeout(timer);
                pendingTimersRef.current.delete(key);
            }
        });
        notifyPetForLog(target, getRecordEvents(target), true);
        setLogs(prev => prev.filter(item => item.id !== target.id));
    };

    const requestDeleteSubmissionConfirm = (target: TeacherRecordLog) => {
        setPendingStudentConfirm({
            kind: 'delete-submission',
            log: target,
            eventCount: getRecordEvents(target).length,
        });
    };

    const executeRemoveStudent = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        student: RecordTarget,
    ) => {
        const hasGroup = targetEvent.targets.some(item => item.group);
        patchSingleEvent(targetLog.id, targetEvent.id, event => {
            if (hasGroup) {
                const currentStudents = getRecordEventStudents(event, studentCandidates);
                const remaining = currentStudents.filter(item => !(item.id === student.id && item.name === student.name));
                return {
                    ...event,
                    studentTargets: remaining,
                    editedByTeacher: true,
                };
            }
            const remaining = event.targets.filter(item => !(item.id === student.id && item.name === student.name));
            return {
                ...event,
                targets: remaining,
                editedByTeacher: true,
            };
        });
    };

    const requestRemoveStudentConfirm = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        student: RecordTarget,
    ) => {
        setPendingStudentConfirm({
            kind: 'remove',
            log: targetLog,
            event: targetEvent,
            student,
        });
    };

    const executeRemoveScore = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        scoreIndex: number,
        scoreItem: RecordScoreItem,
    ) => {
        patchSingleEvent(targetLog.id, targetEvent.id, event => {
            if (event.scores.length <= 1) return event;
            const remaining = event.scores.filter((item, idx) =>
                scoreItem.id ? item.id !== scoreItem.id : idx !== scoreIndex,
            );
            if (remaining.length === 0) return event;
            return {
                ...event,
                scores: remaining,
                theme: resolveEventTone({ scores: remaining, theme: event.theme }),
                editedByTeacher: true,
            };
        });
    };

    const requestRemoveScoreConfirm = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        scoreIndex: number,
        scoreItem: RecordScoreItem,
    ) => {
        setPendingStudentConfirm({
            kind: 'remove-score',
            log: targetLog,
            event: targetEvent,
            scoreIndex,
            scoreItem,
        });
    };

    const executeReplaceStudentInEvent = (
        logId: string,
        eventId: string,
        swapTarget: RecordTarget,
        nextStudent: RecordTarget,
    ) => {
        const isSameStudent = (left: RecordTarget, right: RecordTarget) => {
            if (left.id === right.id) return true;
            const leftParsed = parseTargetDisplay(left);
            const rightParsed = parseTargetDisplay(right);
            return leftParsed.primary === rightParsed.primary
                && (leftParsed.secondary ?? '') === (rightParsed.secondary ?? '');
        };
        const replaceOne = (list: readonly RecordTarget[]): RecordTarget[] => {
            const replaced = list.map(item => (isSameStudent(item, swapTarget) ? nextStudent : item));
            return replaced.filter(
                (item, index, arr) => arr.findIndex(other => isSameStudent(other, item)) === index,
            );
        };
        patchSingleEvent(logId, eventId, event => {
            const hasGroup = event.targets.some(item => item.group);
            if (hasGroup) {
                const currentStudents = getRecordEventStudents(event, studentCandidates);
                return {
                    ...event,
                    studentTargets: replaceOne(currentStudents),
                    editedByTeacher: true,
                };
            }
            return {
                ...event,
                targets: replaceOne(event.targets),
                editedByTeacher: true,
            };
        });
    };

    const executeAppendStudentsToEvent = (
        logId: string,
        eventId: string,
        addedStudents: readonly RecordTarget[],
    ) => {
        if (addedStudents.length === 0) return;
        const isSameStudent = (left: RecordTarget, right: RecordTarget) => {
            if (left.id === right.id) return true;
            const leftParsed = parseTargetDisplay(left);
            const rightParsed = parseTargetDisplay(right);
            return leftParsed.primary === rightParsed.primary
                && (leftParsed.secondary ?? '') === (rightParsed.secondary ?? '');
        };
        const appendUnique = (list: readonly RecordTarget[]): RecordTarget[] => {
            const next = [...list];
            for (const candidate of addedStudents) {
                if (!next.some(item => isSameStudent(item, candidate))) {
                    next.push(candidate);
                }
            }
            return next;
        };
        patchSingleEvent(logId, eventId, event => {
            const hasGroup = event.targets.some(item => item.group);
            if (hasGroup) {
                const currentStudents = getRecordEventStudents(event, studentCandidates);
                return {
                    ...event,
                    studentTargets: appendUnique(currentStudents),
                    editedByTeacher: true,
                };
            }
            return {
                ...event,
                targets: appendUnique(event.targets),
                editedByTeacher: true,
            };
        });
    };

    const executeReplaceGroupInEvent = (
        logId: string,
        eventId: string,
        swapTarget: RecordTarget,
        nextGroup: RecordTarget,
    ) => {
        patchSingleEvent(logId, eventId, event =>
            replaceGroupAndSyncStudents(event, swapTarget, nextGroup, studentCandidates),
        );
    };

    const executeRemoveGroupInEvent = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        group: RecordTarget,
    ) => {
        patchSingleEvent(targetLog.id, targetEvent.id, event =>
            removeGroupAndSyncStudents(event, group, studentCandidates),
        );
    };

    const executeAppendGroupsToEvent = (
        logId: string,
        eventId: string,
        addedGroups: readonly RecordTarget[],
    ) => {
        if (addedGroups.length === 0) return;
        patchSingleEvent(logId, eventId, event =>
            appendGroupsAndSyncStudents(event, addedGroups, studentCandidates),
        );
    };

    const executeSetGroupSyncedMembers = (
        logId: string,
        eventId: string,
        nextMembers: RecordTarget[],
    ) => {
        patchSingleEvent(logId, eventId, event => ({
            ...event,
            studentTargets: nextMembers,
            editedByTeacher: true,
        }));
    };

    const executeSetGroupOnly = (logId: string, eventId: string) => {
        patchSingleEvent(logId, eventId, event => ({
            ...event,
            studentTargets: [],
            editedByTeacher: true,
        }));
    };

    const executeSyncAllGroupMembers = (logId: string, eventId: string) => {
        patchSingleEvent(logId, eventId, event => {
            const eventGroups = event.targets.filter(target => target.group);
            const members = getGroupMembersFromTargets(eventGroups, studentCandidates);
            return {
                ...event,
                studentTargets: members,
                editedByTeacher: true,
            };
        });
    };

    const requestRemoveGroupConfirm = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        group: RecordTarget,
    ) => {
        setPendingStudentConfirm({
            kind: 'remove-group',
            log: targetLog,
            event: targetEvent,
            group,
        });
    };

    const executeRemoveClass = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        classTarget: RecordTarget,
    ) => {
        patchSingleEvent(targetLog.id, targetEvent.id, event => {
            const remaining = event.targets.filter(item => !(item.id === classTarget.id && item.name === classTarget.name));
            return {
                ...event,
                targets: remaining,
                editedByTeacher: true,
            };
        });
    };

    const requestRemoveClassConfirm = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        classTarget: RecordTarget,
    ) => {
        setPendingStudentConfirm({
            kind: 'remove-class',
            log: targetLog,
            event: targetEvent,
            classTarget,
        });
    };

    const requestSetGroupOnlyConfirm = (targetLog: TeacherRecordLog, targetEvent: TeacherRecordEvent) => {
        const studentCount = getRecordEventStudents(targetEvent, studentCandidates).length;
        if (studentCount === 0) return;
        setPendingStudentConfirm({
            kind: 'set-group-only',
            logId: targetLog.id,
            eventId: targetEvent.id,
            studentCount,
        });
    };

    const handleQuickSwapGroupSelect = (nextGroup: RecordTarget) => {
        if (!directEditor || directEditor.kind !== 'swap-group' || !activeEditorEvent) return;
        const { logId, eventId, swapTarget } = directEditor;
        const syncStudents = !(Array.isArray(activeEditorEvent.studentTargets) && activeEditorEvent.studentTargets.length === 0);
        setPendingStudentConfirm({
            kind: 'swap-group',
            logId,
            eventId,
            swapTarget,
            nextGroup,
            syncStudents,
            closeDirectEditor: true,
        });
    };

    const executeAppendClassesToEvent = (
        logId: string,
        eventId: string,
        addedClasses: readonly RecordTarget[],
    ) => {
        if (addedClasses.length === 0) return;
        const isSameClass = (left: RecordTarget, right: RecordTarget) =>
            left.id === right.id || left.name.trim() === right.name.trim();
        patchSingleEvent(logId, eventId, event => {
            const nextTargets = [...event.targets];
            for (const item of addedClasses) {
                if (!nextTargets.some(existing => isSameClass(existing, item))) {
                    nextTargets.push(item);
                }
            }
            return {
                ...event,
                targetKind: 'class',
                targets: nextTargets,
                editedByTeacher: true,
            };
        });
    };

    const executeReplaceClassInEvent = (
        logId: string,
        eventId: string,
        swapTarget: RecordTarget,
        nextClass: RecordTarget,
    ) => {
        const isSameClass = (left: RecordTarget, right: RecordTarget) =>
            left.id === right.id || left.name.trim() === right.name.trim();
        patchSingleEvent(logId, eventId, event => {
            const replaced = event.targets.map(item => (isSameClass(item, swapTarget) ? nextClass : item));
            const deduped = replaced.filter(
                (item, index, arr) => arr.findIndex(other => isSameClass(other, item)) === index,
            );
            return {
                ...event,
                targets: deduped,
                editedByTeacher: true,
            };
        });
    };

    const handleQuickSwapClassSelect = (nextClass: RecordTarget) => {
        if (!directEditor || directEditor.kind !== 'swap-class') return;
        const { logId, eventId, swapTarget } = directEditor;
        setPendingStudentConfirm({
            kind: 'swap-class',
            logId,
            eventId,
            swapTarget,
            nextClass,
            closeDirectEditor: true,
        });
    };

    const handleQuickSwapStudentSelect = (nextStudent: RecordTarget) => {
        if (!directEditor || directEditor.kind !== 'swap-student') return;
        const { logId, eventId, swapTarget } = directEditor;
        setPendingStudentConfirm({
            kind: 'swap',
            logId,
            eventId,
            swapTarget,
            nextStudent,
            closeDirectEditor: true,
        });
    };

    const handleConfirmStudentAction = () => {
        if (!pendingStudentConfirm) return;
        if (pendingStudentConfirm.kind === 'remove') {
            executeRemoveStudent(
                pendingStudentConfirm.log,
                pendingStudentConfirm.event,
                pendingStudentConfirm.student,
            );
            setPendingStudentConfirm(null);
            return;
        }
        if (pendingStudentConfirm.kind === 'remove-group') {
            executeRemoveGroupInEvent(
                pendingStudentConfirm.log,
                pendingStudentConfirm.event,
                pendingStudentConfirm.group,
            );
            setPendingStudentConfirm(null);
            return;
        }
        if (pendingStudentConfirm.kind === 'remove-class') {
            executeRemoveClass(
                pendingStudentConfirm.log,
                pendingStudentConfirm.event,
                pendingStudentConfirm.classTarget,
            );
            setPendingStudentConfirm(null);
            return;
        }
        if (pendingStudentConfirm.kind === 'set-group-only') {
            executeSetGroupOnly(pendingStudentConfirm.logId, pendingStudentConfirm.eventId);
            setPendingStudentConfirm(null);
            return;
        }
        if (pendingStudentConfirm.kind === 'swap-group') {
            executeReplaceGroupInEvent(
                pendingStudentConfirm.logId,
                pendingStudentConfirm.eventId,
                pendingStudentConfirm.swapTarget,
                pendingStudentConfirm.nextGroup,
            );
            if (pendingStudentConfirm.closeDirectEditor) {
                setDirectEditor(null);
            }
            pendingStudentConfirm.onConfirmed?.();
            setPendingStudentConfirm(null);
            return;
        }
        if (pendingStudentConfirm.kind === 'swap-class') {
            executeReplaceClassInEvent(
                pendingStudentConfirm.logId,
                pendingStudentConfirm.eventId,
                pendingStudentConfirm.swapTarget,
                pendingStudentConfirm.nextClass,
            );
            if (pendingStudentConfirm.closeDirectEditor) {
                setDirectEditor(null);
            }
            pendingStudentConfirm.onConfirmed?.();
            setPendingStudentConfirm(null);
            return;
        }
        if (pendingStudentConfirm.kind === 'remove-score') {
            executeRemoveScore(
                pendingStudentConfirm.log,
                pendingStudentConfirm.event,
                pendingStudentConfirm.scoreIndex,
                pendingStudentConfirm.scoreItem,
            );
            setPendingStudentConfirm(null);
            return;
        }
        if (pendingStudentConfirm.kind === 'delete-submission') {
            executeDeleteSubmission(pendingStudentConfirm.log);
            setPendingStudentConfirm(null);
            return;
        }
        if (pendingStudentConfirm.kind === 'delete-event') {
            executeDeleteEvent(
                pendingStudentConfirm.logId,
                pendingStudentConfirm.event,
                pendingStudentConfirm.isOnlyEvent,
            );
            setPendingStudentConfirm(null);
            return;
        }
        executeReplaceStudentInEvent(
            pendingStudentConfirm.logId,
            pendingStudentConfirm.eventId,
            pendingStudentConfirm.swapTarget,
            pendingStudentConfirm.nextStudent,
        );
        if (pendingStudentConfirm.closeDirectEditor) {
            setDirectEditor(null);
        }
        pendingStudentConfirm.onConfirmed?.();
        setPendingStudentConfirm(null);
    };

    const handleCancelProcessing = (log: TeacherRecordLog) => {
        const pending = pendingTimersRef.current.get(log.id);
        if (pending) {
            clearTimeout(pending);
            pendingTimersRef.current.delete(log.id);
        }
        setLogs(prev => prev.filter(item => item.id !== log.id));
    };

    const handleManualCompleteFailed = (log: TeacherRecordLog) => {
        const fallbackEvent: TeacherRecordEvent = {
            id: `${log.id}_manual_0`,
            occurredDate: extractSubmissionDate(log.time) || new Date().toISOString().split('T')[0],
            targets: [],
            scores: [{
                id: `${log.id}_manual_sc_0`,
                label: log.scope === 'class' ? '健体班级-早操体锻-做操规范' : '崇德-文明礼仪-文明礼貌',
                value: 1,
            }],
            aiSummary: log.content,
            theme: 'positive',
            editedByTeacher: true,
        };
        setLogs(prev => prev.map(item => item.id === log.id ? syncLogWithEvents(item, [fallbackEvent]) : item));
        setDirectEditor({ kind: 'targets', logId: log.id, eventId: fallbackEvent.id });
    };

    // 逐字段保存回调
    const handleSaveTargets = (nextTargets: RecordTarget[]) => {
        if (!directEditor || directEditor.kind !== 'targets') return;
        const targetLogId = directEditor.logId;
        const targetEventId = directEditor.eventId;
        const wasUnmatchedBlocked = Boolean(
            activeEditorEvent
            && activeEditorEvent.targets.length === 0
            && activeEditorEvent.scores.length === 0
            && nextTargets.length > 0,
        );
        const parentLog = activeEditorLog;
        const blockedEventSnapshot = activeEditorEvent;

        patchSingleEvent(targetLogId, targetEventId, event => {
            const hasGroup = event.targets.some(target => target.group);
            if (activeTargetKind === 'group') {
                const studentTargets = event.targets.filter(target => !target.group);
                return {
                    ...event,
                    targets: nextTargets.length ? [...studentTargets, ...nextTargets] : getRecordEventStudents(event, studentCandidates),
                    studentTargets: nextTargets.length ? event.studentTargets : undefined,
                    targetKind: nextTargets.length ? 'group' : 'student',
                    reanalyzing: wasUnmatchedBlocked ? true : event.reanalyzing,
                    editedByTeacher: true,
                };
            }
            return {
                ...event,
                targets: hasGroup ? event.targets.filter(target => target.group) : nextTargets,
                studentTargets: hasGroup ? nextTargets : undefined,
                targetKind: hasGroup ? 'group' : activeTargetKind,
                reanalyzing: wasUnmatchedBlocked ? true : event.reanalyzing,
                editedByTeacher: true,
            };
        });
        setDirectEditor(null);

        if (wasUnmatchedBlocked && parentLog && blockedEventSnapshot) {
            const timerKey = `${targetLogId}::${targetEventId}`;
            const existingTimer = pendingTimersRef.current.get(timerKey);
            if (existingTimer) clearTimeout(existingTimer);
            const timer = setTimeout(() => {
                pendingTimersRef.current.delete(timerKey);
                const analyzed = buildDemoSingleEventAnalysis({
                    event: {
                        ...blockedEventSnapshot,
                        targets: nextTargets,
                        targetKind: activeTargetKind,
                    },
                    description: blockedEventSnapshot.eventDescription || parentLog.content,
                    scope: parentLog.scope,
                    classes,
                    studentPool: studentCandidates,
                });
                patchSingleEvent(targetLogId, targetEventId, () => ({
                    ...analyzed,
                    targets: nextTargets,
                    targetKind: activeTargetKind,
                    reanalyzing: false,
                    editedByTeacher: true,
                }));
            }, 800);
            pendingTimersRef.current.set(timerKey, timer);
            return;
        }
    };

    const handleSaveScores = (nextScores: RecordScoreItem[]) => {
        if (!directEditor || directEditor.kind !== 'scores') return;
        patchSingleEvent(directEditor.logId, directEditor.eventId, event => ({
            ...event,
            scores: nextScores,
            theme: resolveEventTone({ scores: nextScores, theme: event.theme }),
            editedByTeacher: true,
        }));
        setDirectEditor(null);
    };

    const handleSaveComment = (nextComment: string) => {
        if (!directEditor || directEditor.kind !== 'comment') return;
        patchSingleEvent(directEditor.logId, directEditor.eventId, event => ({
            ...event,
            aiSummary: nextComment,
            editedByTeacher: true,
        }));
        setDirectEditor(null);
    };

    const handleSaveDate = (nextDate: string) => {
        if (!directEditor || directEditor.kind !== 'date') return;
        patchSingleEvent(directEditor.logId, directEditor.eventId, event => ({
            ...event,
            occurredDate: nextDate,
            editedByTeacher: true,
        }));
        setDirectEditor(null);
    };

    const handleSavePhotos = (nextPhotos: RecordEventPhoto[]) => {
        if (!directEditor || directEditor.kind !== 'photos') return;
        patchSingleEvent(directEditor.logId, directEditor.eventId, event => ({
            ...event,
            photos: nextPhotos,
            editedByTeacher: true,
        }));
    };

    const handleSaveTags = (nextTagIds: string[]) => {
        if (!directEditor || directEditor.kind !== 'tags') return;
        patchSingleEvent(directEditor.logId, directEditor.eventId, event => ({
            ...event,
            tagIds: nextTagIds,
            editedByTeacher: true,
        }));
        setDirectEditor(null);
    };

    const handleRemoveEventPhoto = (
        targetLog: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        photoIndex: number,
    ) => {
        patchSingleEvent(targetLog.id, targetEvent.id, event => ({
            ...event,
            photos: (event.photos ?? []).filter((_, idx) => idx !== photoIndex),
            editedByTeacher: true,
        }));
    };

    const executeDeleteEvent = (logId: string, event: TeacherRecordEvent, isOnlyEvent: boolean) => {
        const parentLog = logs.find(item => item.id === logId);

        if (isOnlyEvent) {
            if (parentLog) notifyPetForLog(parentLog, getRecordEvents(parentLog), true);
            setLogs(prev => prev.filter(item => item.id !== logId));
            return;
        }

        setLogs(prev => prev.map(log => {
            if (log.id !== logId) return log;
            const events = getRecordEvents(log);
            const remaining = events.filter(item => item.id !== event.id);
            notifyPetForLog(log, events, true);
            notifyPetForLog(log, remaining);
            return syncLogWithEvents(log, remaining);
        }));
    };

    const requestDeleteEventConfirm = (logId: string, event: TeacherRecordEvent, isOnlyEvent: boolean) => {
        setPendingStudentConfirm({
            kind: 'delete-event',
            logId,
            event,
            isOnlyEvent,
        });
    };

    const visibleLogs = logs.filter(log => log.scope === activeTab);

    const parentActionLog = parentActionLogId ? logs.find(item => item.id === parentActionLogId) ?? null : null;
    const rawEditLog = rawEditLogId ? logs.find(item => item.id === rawEditLogId) ?? null : null;

    const activeEditorLog = directEditor ? logs.find(item => item.id === directEditor.logId) ?? null : null;
    const activeEditorEvent = activeEditorLog && directEditor
        ? getRecordEvents(activeEditorLog).find(item => item.id === directEditor.eventId) ?? null
        : null;
    const activeTargetKind = directEditor?.kind === 'targets' && directEditor.targetKind
        ? directEditor.targetKind : activeEditorEvent ? getRecordTargetKind(activeEditorEvent, activeEditorLog?.scope ?? activeTab) : activeTab;
    const editableTargets = useMemo(() => activeTargetKind === 'group'
        ? (activeEditorEvent?.targets ?? emptyTargets).filter(target => target.group)
        : activeTargetKind === 'student' && activeEditorEvent
            ? getRecordEventStudents(activeEditorEvent, studentCandidates)
            : activeEditorEvent?.targets ?? emptyTargets, [activeTargetKind, activeEditorEvent, studentCandidates]);
    const swapExistingTargets = useMemo(() => (
        (directEditor?.kind === 'swap-student' || directEditor?.kind === 'student-list' || directEditor?.kind === 'add-students' || directEditor?.kind === 'group-members') && activeEditorEvent
            ? getRecordEventStudents(activeEditorEvent, studentCandidates)
            : (directEditor?.kind === 'swap-class' || directEditor?.kind === 'class-list' || directEditor?.kind === 'add-classes') && activeEditorEvent
                ? activeEditorEvent.targets
                : emptyTargets
    ), [directEditor?.kind, activeEditorEvent, studentCandidates]);
    const activeEditorGroups = useMemo(() => (
        activeEditorEvent ? activeEditorEvent.targets.filter(target => target.group) : emptyTargets
    ), [activeEditorEvent]);
    const activeEditorIsGroupEvent = activeEditorGroups.length > 0;
    const activeEditorGroupMembers = useMemo(() => (
        activeEditorIsGroupEvent ? getGroupMembersFromTargets(activeEditorGroups, studentCandidates) : emptyTargets
    ), [activeEditorIsGroupEvent, activeEditorGroups, studentCandidates]);
    const eventActionLog = eventActionState ? logs.find(item => item.id === eventActionState.logId) ?? null : null;
    const eventActionEvents = eventActionLog ? getRecordEvents(eventActionLog) : [];
    const eventActionTarget = eventActionState
        ? eventActionEvents.find(item => item.id === eventActionState.eventId) ?? null
        : null;

    const renderIndicatorToolRow = (inlineInScroll: boolean) => (
        <div
            role="group"
            aria-label="记录工具"
            className={`relative flex items-center gap-2 ${
                inlineInScroll
                    ? 'mb-1.5 h-5 shrink-0'
                    : 'h-[var(--mini-program-title-bar-height,44px)] [padding-right:var(--mini-program-capsule-right-inset,0px)]'
            }`}
        >
            <button
                type="button"
                onClick={onViewIndicators}
                className="relative z-10 -ml-1 flex h-[var(--tm-size-touch)] shrink-0 items-center gap-0.5 rounded-[var(--tm-radius-control-compact)] px-1 text-[12px] font-semibold text-[var(--tm-text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)]"
                aria-label={`查看${activeTab === 'student' ? '学生' : '班级'}指标`}
            >
                <span>指标</span>
                <ChevronRightIcon className="h-3 w-3" />
            </button>
            <p className="ml-auto whitespace-nowrap text-right text-[10px] font-[450] leading-4 text-[var(--tm-text-disabled)] opacity-60">
                内容由AI生成
            </p>
            {headerRightAccessory && (
                <div className="shrink-0">
                    {headerRightAccessory}
                </div>
            )}
        </div>
    );

    return (
        <div
            data-color-theme="yellow"
            style={recordHomePageVariables as React.CSSProperties}
            className="relative flex h-full flex-col overflow-hidden bg-transparent"
        >
            {/* 顶部固定吸顶区：双对象时仅吸顶「记录学生 / 德育管理」，指标与声明随列表滚动收起 */}
            <div className={`shrink-0 z-30 ${addDemoTopBreathingSpace ? 'pt-2' : ''}`}>
                <div className="px-5 pt-0">
                    {!isMainView && (
                        <div className="mb-2 w-10 shrink-0">
                            <button
                                type="button"
                                onClick={onBack}
                                aria-label="返回"
                                className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-text-primary)]"
                            >
                                <BackIcon className="h-5 w-5" />
                            </button>
                        </div>
                    )}

                    {showRecordScopeSwitch ? (
                        <div className="[padding-right:var(--mini-program-capsule-right-inset,0px)]">
                            <MobileFramelessTabBar
                                value={activeTab}
                                items={[
                                    {
                                        value: 'student',
                                        label: '记录学生',
                                    },
                                    {
                                        value: 'class',
                                        label: '德育管理',
                                    },
                                ].filter(item => recordScopes.includes(item.value as 'student' | 'class'))}
                                onChange={onTabChange}
                                ariaLabel="记录对象"
                                semantics="group"
                            />
                        </div>
                    ) : (
                        renderIndicatorToolRow(false)
                    )}
                </div>
            </div>

            {/* 列表滚动内容区：双对象时指标行置于滚动区顶部，滚动时仅保留顶部 10px 极轻防硬切微羽化 */}
            <div
                data-record-scroll
                onScroll={event => {
                    const fade = Math.min(1, Math.max(0, event.currentTarget.scrollTop / 24));
                    event.currentTarget.style.setProperty('--tm-record-scroll-fade', fade.toFixed(3));
                }}
                style={{
                    ['--tm-record-scroll-fade' as string]: '0',
                    WebkitMaskImage:
                        'linear-gradient(180deg, rgba(0, 0, 0, calc(1 - var(--tm-record-scroll-fade) * 0.65)) 0px, rgba(0, 0, 0, calc(1 - var(--tm-record-scroll-fade) * 0.22)) 4px, #000 10px)',
                    maskImage:
                        'linear-gradient(180deg, rgba(0, 0, 0, calc(1 - var(--tm-record-scroll-fade) * 0.65)) 0px, rgba(0, 0, 0, calc(1 - var(--tm-record-scroll-fade) * 0.22)) 4px, #000 10px)',
                } as React.CSSProperties}
                className={`relative z-10 min-h-0 flex-1 overflow-y-auto px-5 ${showRecordScopeSwitch ? 'pt-0.5' : 'pt-2'} no-scrollbar ${showFirstRecordGuide && showFirstRecordGuideArrow ? 'flex flex-col pb-40' : 'pb-44'}`}
            >
                {showRecordScopeSwitch && renderIndicatorToolRow(true)}

                {!showFirstRecordGuide && visibleLogs.length > 0 ? (
                    <div className="space-y-[var(--tm-layout-card-gap)]">
                        {visibleLogs.map(log => (
                            <RecordSubmissionCard
                                key={log.id}
                                log={log}
                                isPlayingAudio={playingAudio?.id === log.id}
                                audioPlaybackDurationMs={playingAudio?.id === log.id ? playingAudio.durationMs : undefined}
                                formatClassReferences={formatClassReferences}
                                onToggleAudio={handleToggleAudio}
                                onOpenParentActions={target => setParentActionLogId(target.id)}
                                onEditEventTargets={(targetLog, event, targetKind) => setDirectEditor({
                                    targetKind,
                                    kind: 'targets',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onViewAllEventStudents={(targetLog, event) => setDirectEditor({
                                    kind: event.targets.some(target => target.group) ? 'group-members' : 'student-list',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onAddEventStudents={(targetLog, event) => setDirectEditor({
                                    kind: 'add-students',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onQuickSwapStudent={(targetLog, event, student) => setDirectEditor({
                                    kind: 'swap-student',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                    swapTarget: student,
                                })}
                                onQuickRemoveStudent={requestRemoveStudentConfirm}
                                onViewAllEventGroups={(targetLog, event) => setDirectEditor({
                                    kind: 'group-list',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onQuickSwapGroup={(targetLog, event, group) => setDirectEditor({
                                    kind: 'swap-group',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                    swapTarget: group,
                                })}
                                onQuickRemoveGroup={requestRemoveGroupConfirm}
                                onViewAllEventClasses={(targetLog, event) => setDirectEditor({
                                    kind: 'class-list',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onQuickSwapClass={(targetLog, event, classTarget) => setDirectEditor({
                                    kind: 'swap-class',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                    swapTarget: classTarget,
                                })}
                                onQuickRemoveClass={requestRemoveClassConfirm}
                                onSetGroupOnly={requestSetGroupOnlyConfirm}
                                onEditEventScores={(targetLog, event, focusScoreIndex = 0) => setDirectEditor({
                                    kind: 'scores',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                    focusScoreIndex,
                                    mode: 'edit',
                                })}
                                onQuickRemoveScore={requestRemoveScoreConfirm}
                                onEditEventComment={(targetLog, event) => setDirectEditor({
                                    kind: 'comment',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onEditEventDate={(targetLog, event) => setDirectEditor({
                                    kind: 'date',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onEditEventPhotos={(targetLog, event) => {
                                    if ((event.photos?.length ?? 0) >= 6) {
                                        showToast('最多添加 6 张图片');
                                        return;
                                    }
                                    setDirectEditor({
                                        kind: 'photos',
                                        logId: targetLog.id,
                                        eventId: event.id,
                                    });
                                }}
                                onRemoveEventPhoto={handleRemoveEventPhoto}
                                availableTags={schoolRecordTags}
                                onEditEventTags={(targetLog, event) => setDirectEditor({
                                    kind: 'tags',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onOpenEventActions={(targetLog, event) => setEventActionState({
                                    logId: targetLog.id,
                                    eventId: event.id,
                                })}
                                onReanalyze={target => handleReanalyzeLog(target)}
                                onEditRawText={target => setRawEditLogId(target.id)}
                                onCancelProcessing={handleCancelProcessing}
                            />
                        ))}
                    </div>
                ) : showFirstRecordGuide ? (
                    <div className="flex flex-1 flex-col items-center pt-[var(--tm-space-4)] text-center">
                        {activeTab === 'student' ? (
                            <section className="w-full text-left" aria-labelledby="student-record-guide-title">
                                <p id="student-record-guide-title" className="px-[var(--tm-space-1)] text-center text-[length:var(--tm-font-size-card-title)] font-semibold leading-6 text-[var(--tm-text-primary)]">
                                    试试通过语音描述一下内容：
                                </p>
                                <ol className="mt-[var(--tm-space-2)] px-[var(--tm-space-1)]">
                                    {STUDENT_RECORD_GUIDE_EXAMPLES.map((example, index) => (
                                        <li key={example} className="flex items-start gap-[var(--tm-space-3)] py-[var(--tm-space-2)]">
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--tm-record-student-soft)] text-[length:var(--tm-font-size-meta)] font-bold tabular-nums text-[var(--tm-record-student-text)]">
                                                {index + 1}
                                            </span>
                                            <span className="text-pretty pt-0.5 text-[length:var(--tm-font-size-body)] tm-font-regular leading-6 text-[var(--tm-text-secondary)]">
                                                {example}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        ) : (
                            <section className="w-full text-left" aria-labelledby="class-record-guide-title">
                                <p id="class-record-guide-title" className="px-[var(--tm-space-1)] text-center text-[length:var(--tm-font-size-card-title)] font-semibold leading-6 text-[var(--tm-text-primary)]">
                                    试试通过语音描述一下内容：
                                </p>
                                <ol className="mt-[var(--tm-space-2)] px-[var(--tm-space-1)]">
                                    {CLASS_RECORD_GUIDE_EXAMPLES.map((example, index) => (
                                        <li key={example} className="flex items-start gap-[var(--tm-space-3)] py-[var(--tm-space-2)]">
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--tm-record-class-soft)] text-[length:var(--tm-font-size-meta)] font-bold tabular-nums text-[var(--tm-record-class-text)]">
                                                {index + 1}
                                            </span>
                                            <span className="text-pretty pt-0.5 text-[length:var(--tm-font-size-body)] tm-font-regular leading-6 text-[var(--tm-text-secondary)]">
                                                {example}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            </section>
                        )}
                        {showFirstRecordGuideArrow && (
                            <img
                                src={voiceOnboardingArrow}
                                alt=""
                                aria-hidden="true"
                                className="teacher-record-onboarding-arrow pointer-events-none relative left-1/2 mt-auto h-[72px] w-[64px] shrink-0 self-start"
                            />
                        )}
                    </div>
                ) : (
                    <MobileEmptyState
                        imageSrc={ASSETS.DEFAULT_STATE.MAGNIFIER}
                        title={activeTab === 'class' ? '暂无德育记录' : '暂无学生记录'}
                        className="py-16"
                    />
                )}
            </div>

            {/* 1. 父级「原始录入」更多操作抽屉（编辑内容 / 重新分析 / 复制评价内容 / 删除） */}
            <RecordParentActionSheet
                log={parentActionLog}
                eventCount={parentActionLog ? getRecordEvents(parentActionLog).length : 0}
                onClose={() => setParentActionLogId(null)}
                onEditRawAndReanalyze={target => setRawEditLogId(target.id)}
                onReanalyze={target => handleReanalyzeLog(target)}
                onCopyContent={handleCopyLogContent}
                onDeleteSubmission={requestDeleteSubmissionConfirm}
            />

            {/* 2. 父级「修改文案并重新分析」抽屉 */}
            <RecordRawContentEditSheet
                log={rawEditLog}
                onClose={() => setRawEditLogId(null)}
                onConfirm={(target, nextContent) => {
                    setRawEditLogId(null);
                    handleReanalyzeLog(target, nextContent);
                }}
            />

            {/* 3. 逐字段单独修改：记录对象（多人增删 / 小组 / 班级） */}
            <RecordTargetEditSheet
                open={Boolean(directEditor?.kind === 'targets' && activeEditorEvent && activeEditorLog)}
                scope={activeTargetKind}
                targets={editableTargets}
                swapTarget={directEditor?.kind === 'targets' ? (directEditor.swapTarget ?? null) : null}
                allowEmpty={activeTargetKind === 'student' && Boolean(activeEditorEvent?.targets.some(target => target.group))}
                multiSelect={directEditor?.kind === 'targets' && Boolean(directEditor.multiSelect)}
                candidates={activeTargetKind === 'group' ? mergedGroupCandidates : activeTargetKind === 'class' ? classCandidates : studentCandidates}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onSave={handleSaveTargets}
            />

            {/* 4.5 方案 A · 单学生行内 ⇄ 快速替换弹窗（AI 前 10 高匹配 + 姓名权限搜索 + 年级班级级联直选） */}
            <RecordStudentSwapSheet
                open={Boolean(directEditor?.kind === 'swap-student' && activeEditorEvent && activeEditorLog)}
                swapTarget={directEditor?.kind === 'swap-student' ? directEditor.swapTarget : null}
                existingTargets={swapExistingTargets}
                candidates={studentCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onSelect={handleQuickSwapStudentSelect}
            />

            {/* 4.55 替换班级弹窗（AI 推荐 + 按年级选左右分栏直选） */}
            <RecordClassSwapSheet
                open={Boolean(directEditor?.kind === 'swap-class' && activeEditorEvent && activeEditorLog)}
                swapTarget={directEditor?.kind === 'swap-class' ? directEditor.swapTarget : null}
                existingTargets={swapExistingTargets}
                candidates={classCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onSelect={handleQuickSwapClassSelect}
            />

            {/* 4.56 多班级完整名单弹窗（点击「等共N个班级 ›」查看全部班级，支持同弹窗替换、移除与追加） */}
            <RecordClassListSheet
                open={Boolean(directEditor?.kind === 'class-list' && activeEditorEvent && activeEditorLog)}
                selectedClasses={swapExistingTargets}
                candidates={classCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onSwapClass={(currentClass, nextClass, onConfirmed) => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    setPendingStudentConfirm({
                        kind: 'swap-class',
                        logId: activeEditorLog.id,
                        eventId: activeEditorEvent.id,
                        swapTarget: currentClass,
                        nextClass,
                        onConfirmed,
                    });
                }}
                onAddClasses={addedClasses => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    executeAppendClassesToEvent(activeEditorLog.id, activeEditorEvent.id, addedClasses);
                }}
                onRemoveClass={targetClass => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    requestRemoveClassConfirm(activeEditorLog, activeEditorEvent, targetClass);
                }}
            />

            {/* 4.57 独立追加班级弹窗（事件「更多操作 · 追加班级」直达，左年级右班级多选） */}
            <RecordClassAddSheet
                open={Boolean(directEditor?.kind === 'add-classes' && activeEditorEvent && activeEditorLog)}
                existingTargets={swapExistingTargets}
                candidates={classCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onConfirm={addedClasses => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    executeAppendClassesToEvent(activeEditorLog.id, activeEditorEvent.id, addedClasses);
                    setDirectEditor(null);
                }}
            />

            {/* 4.6 多人完整学生名单弹窗（点击「等共N名学生 ›」查看全员，并可在同弹窗内直入替换或追加与返回刷新） */}
            <RecordStudentListSheet
                open={Boolean(directEditor?.kind === 'student-list' && activeEditorEvent && activeEditorLog)}
                students={swapExistingTargets}
                candidates={studentCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                allowEmpty={activeEditorIsGroupEvent}
                groupMembers={activeEditorGroupMembers}
                onSetGroupOnly={activeEditorIsGroupEvent && activeEditorLog && activeEditorEvent
                    ? () => requestSetGroupOnlyConfirm(activeEditorLog, activeEditorEvent)
                    : undefined}
                onSyncAllGroupMembers={activeEditorIsGroupEvent && activeEditorLog && activeEditorEvent
                    ? () => executeSyncAllGroupMembers(activeEditorLog.id, activeEditorEvent.id)
                    : undefined}
                onClose={() => setDirectEditor(null)}
                onSwapStudent={(currentStudent, nextStudent, onConfirmed) => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    setPendingStudentConfirm({
                        kind: 'swap',
                        logId: activeEditorLog.id,
                        eventId: activeEditorEvent.id,
                        swapTarget: currentStudent,
                        nextStudent,
                        onConfirmed,
                    });
                }}
                onAddStudents={addedStudents => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    executeAppendStudentsToEvent(activeEditorLog.id, activeEditorEvent.id, addedStudents);
                }}
                onRemoveStudent={student => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    requestRemoveStudentConfirm(activeEditorLog, activeEditorEvent, student);
                }}
            />

            {/* 4.65 方案 B · 独立追加学生弹窗（1～3 人卡片「+ 追加学生」或未匹配学生直达） */}
            <RecordStudentAddSheet
                open={Boolean(directEditor?.kind === 'add-students' && activeEditorEvent && activeEditorLog)}
                existingTargets={swapExistingTargets}
                candidates={studentCandidates}
                preferredGroupMembers={activeEditorGroupMembers}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onConfirm={addedStudents => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    executeAppendStudentsToEvent(activeEditorLog.id, activeEditorEvent.id, addedStudents);
                    setDirectEditor(null);
                }}
            />

            {/* 4.66 小组行内 ⇄ 快速替换弹窗（跨班级 + 分组方案直选） */}
            <RecordGroupSwapSheet
                open={Boolean(directEditor?.kind === 'swap-group' && activeEditorEvent && activeEditorLog)}
                swapTarget={directEditor?.kind === 'swap-group' ? directEditor.swapTarget : null}
                existingTargets={activeEditorGroups}
                candidates={mergedGroupCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onSelect={handleQuickSwapGroupSelect}
            />

            {/* 4.67 多小组完整名单弹窗（支持同弹窗替换、移除与追加小组） */}
            <RecordGroupListSheet
                open={Boolean(directEditor?.kind === 'group-list' && activeEditorEvent && activeEditorLog)}
                groups={activeEditorGroups}
                candidates={mergedGroupCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onSwapGroup={(currentGroup, nextGroup, onConfirmed) => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    const syncStudents = !(Array.isArray(activeEditorEvent.studentTargets) && activeEditorEvent.studentTargets.length === 0);
                    setPendingStudentConfirm({
                        kind: 'swap-group',
                        logId: activeEditorLog.id,
                        eventId: activeEditorEvent.id,
                        swapTarget: currentGroup,
                        nextGroup,
                        syncStudents,
                        onConfirmed,
                    });
                }}
                onAddGroups={addedGroups => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    executeAppendGroupsToEvent(activeEditorLog.id, activeEditorEvent.id, addedGroups);
                }}
                onRemoveGroup={group => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    requestRemoveGroupConfirm(activeEditorLog, activeEditorEvent, group);
                }}
            />

            {/* 4.68 独立追加小组弹窗（事件「更多操作 · 追加小组」直达） */}
            <RecordGroupAddSheet
                open={Boolean(directEditor?.kind === 'add-groups' && activeEditorEvent && activeEditorLog)}
                existingTargets={activeEditorGroups}
                candidates={mergedGroupCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onConfirm={addedGroups => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    executeAppendGroupsToEvent(activeEditorLog.id, activeEditorEvent.id, addedGroups);
                    setDirectEditor(null);
                }}
            />

            {/* 4.69 小组同步加分成员选择弹窗（仅限当前小组成员多选，支持全选/部分/全不选） */}
            <RecordGroupMemberSyncSheet
                open={Boolean(directEditor?.kind === 'group-members' && activeEditorEvent && activeEditorLog)}
                groups={activeEditorGroups}
                selectedStudents={swapExistingTargets}
                studentPool={studentCandidates}
                formatClassReferences={formatClassReferences}
                onClose={() => setDirectEditor(null)}
                onConfirm={nextMembers => {
                    if (!activeEditorLog || !activeEditorEvent) return;
                    executeSetGroupSyncedMembers(activeEditorLog.id, activeEditorEvent.id, nextMembers);
                    setDirectEditor(null);
                }}
            />

            {/* 4.7 移除学生 / 移除指标 / 替换学生 / 删除录入 / 删除事件二次确认弹窗（确认后立即生效，不弹 Toast 与撤销） */}
            <MobileConfirmSheet
                open={Boolean(pendingStudentConfirm)}
                shape="subtle"
                showHandle={false}
                sheetClassName="tm-gold-sheet"
                themeVariables={recordHomePageVariables as React.CSSProperties}
                tone={
                    pendingStudentConfirm?.kind === 'delete-submission' || pendingStudentConfirm?.kind === 'delete-event'
                        ? 'danger-soft'
                        : 'primary'
                }
                title={
                    pendingStudentConfirm?.kind === 'remove'
                        ? '移除学生'
                        : pendingStudentConfirm?.kind === 'remove-group'
                            ? '移除小组'
                            : pendingStudentConfirm?.kind === 'remove-class'
                                ? '移除班级'
                                : pendingStudentConfirm?.kind === 'set-group-only'
                                ? '仅给小组加分'
                                : pendingStudentConfirm?.kind === 'swap-group'
                                    ? '替换小组'
                                    : pendingStudentConfirm?.kind === 'swap-class'
                                        ? '替换班级'
                                        : pendingStudentConfirm?.kind === 'remove-score'
                                        ? '移除指标'
                                        : pendingStudentConfirm?.kind === 'delete-submission'
                                            ? '删除记录'
                                            : pendingStudentConfirm?.kind === 'delete-event'
                                                ? '删除记录'
                                                : '替换学生'
                }
                header={(
                    <MobileSunlitSheetHeader
                        title={
                            pendingStudentConfirm?.kind === 'remove'
                                ? '移除学生'
                                : pendingStudentConfirm?.kind === 'remove-group'
                                    ? '移除小组'
                                    : pendingStudentConfirm?.kind === 'remove-class'
                                        ? '移除班级'
                                        : pendingStudentConfirm?.kind === 'set-group-only'
                                        ? '仅给小组加分'
                                        : pendingStudentConfirm?.kind === 'swap-group'
                                            ? '替换小组'
                                            : pendingStudentConfirm?.kind === 'swap-class'
                                                ? '替换班级'
                                                : pendingStudentConfirm?.kind === 'remove-score'
                                                ? '移除指标'
                                                : pendingStudentConfirm?.kind === 'delete-submission'
                                                    ? '删除记录'
                                                    : pendingStudentConfirm?.kind === 'delete-event'
                                                        ? '删除记录'
                                                        : '替换学生'
                        }
                        onClose={() => setPendingStudentConfirm(null)}
                    />
                )}
                description={pendingStudentConfirm ? (
                    pendingStudentConfirm.kind === 'remove' ? (
                        <>
                            确认将{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {formatTargetFullLabel(pendingStudentConfirm.student, formatClassReferences)}
                            </strong>{' '}
                            从本条记录中移除？
                        </>
                    ) : pendingStudentConfirm.kind === 'remove-group' ? (
                        <>
                            确认将{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {[formatTargetFullLabel(pendingStudentConfirm.group, formatClassReferences), pendingStudentConfirm.group.group?.planName].filter(Boolean).join(' · ')}
                            </strong>{' '}
                            从本条记录中移除？将同步移除仅属于该小组的成员。
                        </>
                    ) : pendingStudentConfirm.kind === 'remove-class' ? (
                        <>
                            确认将{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {formatTargetFullLabel(pendingStudentConfirm.classTarget, formatClassReferences)}
                            </strong>{' '}
                            从本条记录中移除？
                        </>
                    ) : pendingStudentConfirm.kind === 'set-group-only' ? (
                        `确认取消同步给当前 ${pendingStudentConfirm.studentCount} 名学生？确认后本次评价仅计入小组积分，后续可随时恢复或单独勾选学生。`
                    ) : pendingStudentConfirm.kind === 'swap-group' ? (
                        <>
                            确认将{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {[formatTargetFullLabel(pendingStudentConfirm.swapTarget, formatClassReferences), pendingStudentConfirm.swapTarget.group?.planName].filter(Boolean).join(' · ')}
                            </strong>{' '}
                            替换为{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {[formatTargetFullLabel(pendingStudentConfirm.nextGroup, formatClassReferences), pendingStudentConfirm.nextGroup.group?.planName].filter(Boolean).join(' · ')}
                            </strong>
                            ？{pendingStudentConfirm.syncStudents ? '替换后将同步更新为新小组成员。' : '当前为仅给小组加分，不会同步学生。'}
                        </>
                    ) : pendingStudentConfirm.kind === 'swap-class' ? (
                        <>
                            确认将{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {formatTargetFullLabel(pendingStudentConfirm.swapTarget, formatClassReferences)}
                            </strong>{' '}
                            替换为{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {formatTargetFullLabel(pendingStudentConfirm.nextClass, formatClassReferences)}
                            </strong>
                            ？
                        </>
                    ) : pendingStudentConfirm.kind === 'remove-score' ? (
                        <>
                            确认将{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {pendingStudentConfirm.scoreItem.label}（{formatScoreValue(pendingStudentConfirm.scoreItem.value)}）
                            </strong>{' '}
                            从本条记录中移除？
                        </>
                    ) : pendingStudentConfirm.kind === 'delete-submission' ? (
                        pendingStudentConfirm.eventCount > 1
                            ? `确认删除本次录入及其包含的 ${pendingStudentConfirm.eventCount} 条记录？删除后将无法恢复。`
                            : '确认删除这条记录？删除后将无法恢复。'
                    ) : pendingStudentConfirm.kind === 'delete-event' ? (
                        pendingStudentConfirm.isOnlyEvent
                            ? '这是本次录入的最后一条记录，确认删除？删除后将同步移除本次录入，且无法恢复。'
                            : '确认删除这条记录？删除后将无法恢复。'
                    ) : (
                        <>
                            确认将{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {formatTargetFullLabel(pendingStudentConfirm.swapTarget, formatClassReferences)}
                            </strong>{' '}
                            替换为{' '}
                            <strong className="font-semibold text-[var(--tm-text-primary)]">
                                {formatTargetFullLabel(pendingStudentConfirm.nextStudent, formatClassReferences)}
                            </strong>
                            ？
                        </>
                    )
                ) : ''}
                cancelLabel="取消"
                confirmLabel={
                    pendingStudentConfirm?.kind === 'remove' || pendingStudentConfirm?.kind === 'remove-group' || pendingStudentConfirm?.kind === 'remove-class' || pendingStudentConfirm?.kind === 'remove-score'
                        ? '确认移除'
                        : pendingStudentConfirm?.kind === 'set-group-only'
                            ? '确认仅计小组'
                            : pendingStudentConfirm?.kind === 'delete-submission' || pendingStudentConfirm?.kind === 'delete-event'
                                ? '确认删除'
                                : '确认替换'
                }
                onConfirm={handleConfirmStudentAction}
                onClose={() => setPendingStudentConfirm(null)}
            />

            {/* 5. 单条聚焦：修改指标 / 追加指标（支持 0 分与小数自由输入） */}
            <RecordScoreEditSheet
                open={Boolean(directEditor?.kind === 'scores' && activeEditorEvent && activeEditorLog)}
                mode={directEditor?.kind === 'scores' ? directEditor.mode : 'edit'}
                scope={activeEditorLog?.scope ?? activeTab}
                scores={activeEditorEvent?.scores ?? []}
                focusScoreIndex={directEditor?.kind === 'scores' ? directEditor.focusScoreIndex : 0}
                onClose={() => setDirectEditor(null)}
                onSave={handleSaveScores}
            />

            {/* 6. 逐字段单独修改：AI 评语 */}
            <RecordCommentEditSheet
                open={Boolean(directEditor?.kind === 'comment' && activeEditorEvent)}
                comment={activeEditorEvent?.aiSummary ?? ''}
                editedByTeacher={activeEditorEvent?.editedByTeacher}
                onClose={() => setDirectEditor(null)}
                onSave={handleSaveComment}
            />

            {/* 7. 逐字段单独修改：发生日期（直出晨光晴金日历） */}
            <MobileSunlitDatePickerSheet
                open={Boolean(directEditor?.kind === 'date' && activeEditorEvent)}
                mode="single"
                title="选择发生日期"
                value={activeEditorEvent?.occurredDate ?? ''}
                onConfirm={handleSaveDate}
                onClose={() => setDirectEditor(null)}
            />

            {/* 8. 逐字段单独修改：事件图片证明 / 补图 */}
            <RecordEventPhotosSheet
                open={Boolean(directEditor?.kind === 'photos' && activeEditorEvent)}
                photos={activeEditorEvent?.photos ?? []}
                eventSummary={activeEditorEvent?.aiSummary}
                onClose={() => setDirectEditor(null)}
                onSave={handleSavePhotos}
            />

            {/* 8.2 手动打标签（多选、无拦截） */}
            <RecordTagPickerSheet
                open={Boolean(directEditor?.kind === 'tags' && activeEditorEvent)}
                allTags={schoolRecordTags}
                selectedTagIds={activeEditorEvent?.tagIds ?? []}
                onConfirm={handleSaveTags}
                onClose={() => setDirectEditor(null)}
            />

            {/* 8.5 单条子事件「更多操作」抽屉（追加对象 / 追加指标 / 删除事件） */}
            <RecordEventActionSheet
                open={Boolean(eventActionState && eventActionTarget && eventActionLog)}
                event={eventActionTarget}
                scope={eventActionLog?.scope ?? activeTab}
                isGroupEvent={Boolean(eventActionTarget?.targets.some(item => item.group) || eventActionTarget?.targetKind === 'group')}
                onClose={() => setEventActionState(null)}
                onAddStudents={eventActionLog?.scope === 'student' ? () => {
                    if (!eventActionLog || !eventActionTarget) return;
                    setDirectEditor({
                        kind: 'add-students',
                        logId: eventActionLog.id,
                        eventId: eventActionTarget.id,
                    });
                } : undefined}
                onAddGroups={eventActionLog?.scope === 'student' ? () => {
                    if (!eventActionLog || !eventActionTarget) return;
                    setDirectEditor({
                        kind: 'add-groups',
                        logId: eventActionLog.id,
                        eventId: eventActionTarget.id,
                    });
                } : undefined}
                onAddClasses={eventActionLog?.scope === 'class' ? () => {
                    if (!eventActionLog || !eventActionTarget) return;
                    setDirectEditor({
                        kind: 'add-classes',
                        logId: eventActionLog.id,
                        eventId: eventActionTarget.id,
                    });
                } : undefined}
                onAddIndicator={() => {
                    if (!eventActionLog || !eventActionTarget) return;
                    setDirectEditor({
                        kind: 'scores',
                        logId: eventActionLog.id,
                        eventId: eventActionTarget.id,
                        focusScoreIndex: 0,
                        mode: 'add',
                    });
                }}
                onEditTags={RECORD_TAGS_FEATURE_ENABLED && eventActionLog?.scope === 'student' && (getEnabledRecordTags(schoolRecordTags).length > 0 || (eventActionTarget?.tagIds?.length ?? 0) > 0) ? () => {
                    if (!eventActionLog || !eventActionTarget) return;
                    setDirectEditor({
                        kind: 'tags',
                        logId: eventActionLog.id,
                        eventId: eventActionTarget.id,
                    });
                } : undefined}
                selectedTagCount={eventActionTarget?.tagIds?.length ?? 0}
                onDeleteEvent={() => {
                    if (!eventActionLog || !eventActionTarget) return;
                    requestDeleteEventConfirm(
                        eventActionLog.id,
                        eventActionTarget,
                        eventActionEvents.length <= 1,
                    );
                }}
            />

            <MobileToast message={toastMessage} />
        </div>
    );
};

export default ClassRecordLogView;
