import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ASSETS } from '../assets/images';
import voiceOnboardingArrow from '../assets/resources/teacher-mobile-icons/by-page/02-记录/记录首页/voice-onboarding-arrow-solid-gold.svg';
import { BackIcon, ChevronRightIcon } from '../components/Icons';
import {
    RecordCommentEditSheet,
    RecordEventActionSheet,
    RecordEventDescriptionEditSheet,
    RecordEventPhotosSheet,
    RecordParentActionSheet,
    RecordRawContentEditSheet,
    RecordScoreEditSheet,
    RecordStudentAddSheet,
    RecordStudentListSheet,
    RecordStudentSwapSheet,
    RecordTargetEditSheet,
} from '../components/record/RecordActionSheets';
import RecordSubmissionCard from '../components/record/RecordSubmissionCard';
import MobileConfirmSheet from '../components/ui/MobileConfirmSheet';
import MobileEmptyState from '../components/ui/MobileEmptyState';
import MobileSlidingSegmentedControl from '../components/ui/MobileSlidingSegmentedControl';
import MobileSunlitDatePickerSheet from '../components/ui/MobileSunlitDatePickerSheet';
import MobileSunlitSheetHeader from '../components/ui/MobileSunlitSheetHeader';
import MobileToast from '../components/ui/MobileToast';
import { MOCK_STUDENTS_CLASS_1 } from '../constants';
import {
    buildDemoRecordEvents,
    buildDemoSingleEventAnalysis,
    extractSubmissionDate,
    formatTargetFullLabel,
    getEventTotalScore,
    getRecordEvents,
    getRecordTargetKind,
    getRecordEventStudents,
    type RecordTargetKind,
    INITIAL_TEACHER_RECORD_LOGS,
    parseTargetDisplay,
    RECORD_DEMO_STUDENT_POOL,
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
    onStudentEvaluationChange?: (record: { id: string; studentIds: string[]; score: number; recordedAt: string }, remove?: boolean) => void;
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
    | { kind: 'targets'; logId: string; eventId: string; targetKind?: RecordTargetKind }
    | { kind: 'student-list'; logId: string; eventId: string }
    | { kind: 'add-students'; logId: string; eventId: string }
    | { kind: 'swap-student'; logId: string; eventId: string; swapTarget: RecordTarget }
    | { kind: 'scores'; logId: string; eventId: string; focusScoreIndex: number; mode: 'edit' | 'add' }
    | { kind: 'comment'; logId: string; eventId: string }
    | { kind: 'date'; logId: string; eventId: string }
    | { kind: 'photos'; logId: string; eventId: string };

interface RecordToastState {
    message: string;
    undoSnapshot?: TeacherRecordLog[];
}

type PendingStudentActionConfirm =
    | {
        kind: 'remove';
        log: TeacherRecordLog;
        event: TeacherRecordEvent;
        student: RecordTarget;
    }
    | {
        kind: 'swap';
        logId: string;
        eventId: string;
        swapTarget: RecordTarget;
        nextStudent: RecordTarget;
        closeDirectEditor?: boolean;
        onConfirmed?: () => void;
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
    headerRightAccessory,
}) => {
    const recordScopes = availableRecordScopes.filter(scope => scope !== 'class' || canRecordClass);
    const showRecordScopeSwitch = recordScopes.length > 1;

    const localLogsState = useState<TeacherRecordLog[]>(INITIAL_TEACHER_RECORD_LOGS);
    const [logs, setLogs] = logsState ?? localLogsState;
    const processedRecordIdsRef = useRef<Set<string>>(new Set());
    const pendingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
    const audioTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
    const [toastState, setToastState] = useState<RecordToastState>({ message: '' });

    // 父级操作抽屉状态
    const [parentActionLogId, setParentActionLogId] = useState<string | null>(null);
    const [rawEditLogId, setRawEditLogId] = useState<string | null>(null);

    // 逐字段独立修改与子事件操作弹层状态（点哪改哪）
    const [directEditor, setDirectEditor] = useState<DirectEventFieldEditor | null>(null);
    const [eventActionState, setEventActionState] = useState<{ logId: string; eventId: string } | null>(null);
    const [eventDescEditState, setEventDescEditState] = useState<{ logId: string; eventId: string } | null>(null);
    const [pendingStudentConfirm, setPendingStudentConfirm] = useState<PendingStudentActionConfirm | null>(null);

    const showToast = (message: string, undoSnapshot?: TeacherRecordLog[]) => {
        setToastState({ message, undoSnapshot });
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastState({ message: '' }), undoSnapshot ? 3600 : 2000);
    };

    const handleUndoToast = () => {
        if (!toastState.undoSnapshot) return;
        const snapshot = toastState.undoSnapshot;
        setLogs(snapshot);
        setToastState({ message: '已撤销' });
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastState({ message: '' }), 1800);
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

    const isAnyOverlayOpen = Boolean(
        parentActionLogId
        || rawEditLogId
        || directEditor
        || eventActionState
        || eventDescEditState
        || pendingStudentConfirm,
    );

    useEffect(() => {
        onToggleModal?.(isAnyOverlayOpen);
    }, [isAnyOverlayOpen, onToggleModal]);

    useEffect(() => () => {
        pendingTimersRef.current.forEach(timer => clearTimeout(timer));
        pendingTimersRef.current.clear();
        if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    }, []);

    const notifyPetForLog = (log: TeacherRecordLog, events: TeacherRecordEvent[], remove = false) => {
        if (log.scope !== 'student' || !log.recordedAt) return;
        const scoresByStudent = new Map<string, number>();
        for (const event of events) {
            if (!remove && !event.scores.length) continue;
            const score = remove ? 0 : getEventTotalScore(event);
            for (const { id: studentId } of getRecordEventStudents(event, studentCandidates)) {
                scoresByStudent.set(studentId, (scoresByStudent.get(studentId) ?? 0) + score);
            }
        }
        const studentsByScore = new Map<number, string[]>();
        for (const [id, score] of scoresByStudent) {
            const studentIds = studentsByScore.get(score) ?? [];
            studentIds.push(id);
            studentsByScore.set(score, studentIds);
        }
        for (const [score, studentIds] of studentsByScore) {
            onStudentEvaluationChange?.({ id: log.id, studentIds, score, recordedAt: log.recordedAt }, remove);
        }
    };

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

    const scheduleDemoAnalysis = (
        targetLogId: string,
        text: string,
        scope: 'student' | 'class',
        dateStr: string,
        recordedAtIso: string,
        preferredTargets?: RecordTarget[],
        retainSelectedGroups = false,
    ) => {
        const existingTimer = pendingTimersRef.current.get(targetLogId);
        if (existingTimer) clearTimeout(existingTimer);

        const timer = setTimeout(() => {
            pendingTimersRef.current.delete(targetLogId);
            const result = buildDemoRecordEvents({
                logId: targetLogId,
                text,
                scope,
                dateStr,
                classes,
                studentPool: studentCandidates,
                groupMemberPool: studentTargets,
                availableGroups: groupTargets,
                preferredTargets,
                retainSelectedGroups,
            });

            if (result.status === 'failed') {
                setLogs(prev => prev.map(log => log.id === targetLogId ? {
                    ...log,
                    status: 'failed',
                    failureKind: result.failureKind ?? 'network',
                    errorMessage: result.errorMessage,
                    events: [],
                } : log));
                return;
            }

            setLogs(prev => prev.map(log => {
                if (log.id !== targetLogId) return log;
                const updatedLog = { ...log, recordedAt: recordedAtIso };
                notifyPetForLog(updatedLog, result.events);
                return syncLogWithEvents({
                    ...updatedLog,
                    audioDuration: log.type === 'voice' ? (log.audioDuration || '8s') : log.audioDuration,
                }, result.events);
            }));
        }, 1400);

        pendingTimersRef.current.set(targetLogId, timer);
    };

    // 承接悬浮录入条提交的新记录
    useEffect(() => {
        if (!newRecordData) return;
        const recordRequestId = newRecordData.requestId ?? `${newRecordData.type ?? 'record'}:${newRecordData.text ?? ''}`;
        if (processedRecordIdsRef.current.has(recordRequestId)) return;
        processedRecordIdsRef.current.add(recordRequestId);

        const newId = `new_${recordRequestId}`;
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const timeString = `${dateStr} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const scope = newRecordData.scope ?? activeTab;
        const hasPhotos = Boolean(newRecordData.photos?.length);
        const photoOnly = hasPhotos && !newRecordData.text?.trim();
        const preferredTargets: RecordTarget[] | undefined = newRecordData.groupTargets?.length
            ? newRecordData.groupTargets
            : newRecordData.photoTargets?.length
            ? newRecordData.photoTargets
            : newRecordData.mockStudents?.length
                ? newRecordData.mockStudents.map(id => {
                    const matched = MOCK_STUDENTS_CLASS_1.find(student => student.id === id);
                    return { id, name: matched?.name ?? id, className: matched ? '2025级1班' : undefined };
                })
                : undefined;

        const incomingLog: TeacherRecordLog = {
            id: newId,
            type: newRecordData.type || 'voice',
            status: photoOnly ? 'done' : 'processing',
            time: timeString,
            content: photoOnly ? '' : (newRecordData.text || '正在转写语音内容…'),
            photos: newRecordData.photos,
            students: preferredTargets,
            events: photoOnly && newRecordData.groupTargets?.length ? [{
                id: `${newId}_evt_0`, occurredDate: dateStr, targets: newRecordData.groupTargets,
                scores: [], aiSummary: '', theme: 'neutral',
            }] : undefined,
            audioDuration: newRecordData.type === 'voice' ? '6s' : undefined,
            recordedAt: now.toISOString(),
            scope,
        };

        setLogs(prev => [incomingLog, ...prev]);
        onClearNewRecord?.();
        if (photoOnly) return;

        scheduleDemoAnalysis(newId, incomingLog.content, scope, dateStr, now.toISOString(), preferredTargets, incomingLog.type === 'text');
    }, [newRecordData, onClearNewRecord]);

    // 语音播放与暂停反馈
    const handleToggleAudio = (log: TeacherRecordLog) => {
        if (audioTimerRef.current) {
            clearTimeout(audioTimerRef.current);
            audioTimerRef.current = null;
        }
        if (typeof window !== 'undefined') window.speechSynthesis?.cancel();

        if (playingAudioId === log.id) {
            setPlayingAudioId(null);
            return;
        }

        setPlayingAudioId(log.id);
        const secondsMatch = log.audioDuration?.match(/(\d+)/);
        const durationMs = Math.min(8000, Math.max(1800, Number(secondsMatch?.[1] ?? 3) * 1000));

        if (typeof window !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' && window.speechSynthesis && log.content) {
            try {
                const utterance = new SpeechSynthesisUtterance(log.content);
                utterance.lang = 'zh-CN';
                utterance.rate = 1;
                utterance.onend = () => setPlayingAudioId(current => current === log.id ? null : current);
                utterance.onerror = () => setPlayingAudioId(current => current === log.id ? null : current);
                window.speechSynthesis.speak(utterance);
            } catch {
                // 静默回退至计时结束
            }
        }

        audioTimerRef.current = setTimeout(() => {
            setPlayingAudioId(current => current === log.id ? null : current);
        }, durationMs);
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

        showToast(overrideText ? '已修改文案，正在重新分析' : '正在重新分析本次录入');
        const events = getRecordEvents(log);
        const groups = events.flatMap(event => event.targets.filter(target => target.group));
        notifyPetForLog(log, events, true);
        scheduleDemoAnalysis(log.id, nextText, log.scope, dateStr, recordedAtIso, groups.length ? groups : undefined);
    };

    const handleReanalyzeSingleEvent = (
        log: TeacherRecordLog,
        targetEvent: TeacherRecordEvent,
        overrideDescription?: string,
    ) => {
        const timerKey = `${log.id}::${targetEvent.id}`;
        const existingTimer = pendingTimersRef.current.get(timerKey);
        if (existingTimer) clearTimeout(existingTimer);

        const nextDescription = (overrideDescription ?? targetEvent.eventDescription ?? log.content).trim();
        setLogs(prev => prev.map(item => {
            if (item.id !== log.id) return item;
            const nextEvents = getRecordEvents(item).map(evt => evt.id === targetEvent.id ? {
                ...evt,
                eventDescription: nextDescription,
                reanalyzing: true,
            } : evt);
            return syncLogWithEvents(item, nextEvents);
        }));

        showToast(overrideDescription ? '已更新事件描述，正在重分析本事件' : '正在重新分析本事件');

        const timer = setTimeout(() => {
            pendingTimersRef.current.delete(timerKey);
            setLogs(prev => prev.map(item => {
                if (item.id !== log.id) return item;
                const currentEvents = getRecordEvents(item);
                const latestTarget = currentEvents.find(evt => evt.id === targetEvent.id);
                if (!latestTarget) return item;
                const refreshed = buildDemoSingleEventAnalysis({
                    event: latestTarget,
                    descriptionText: nextDescription,
                    scope: item.scope,
                    classes,
                    studentPool: studentCandidates,
                    groupMemberPool: studentTargets,
                    availableGroups: groupTargets,
                });
                const nextEvents = currentEvents.map(evt => evt.id === targetEvent.id ? {
                    ...refreshed,
                    editedByTeacher: Boolean(overrideDescription) || evt.editedByTeacher,
                } : evt);
                notifyPetForLog(item, currentEvents, true);
                notifyPetForLog(item, nextEvents);
                return syncLogWithEvents(item, nextEvents);
            }));
            showToast('本事件已重新分析完成');
        }, 900);

        pendingTimersRef.current.set(timerKey, timer);
    };

    const handleDeleteSubmissionDirect = (target: TeacherRecordLog) => {
        const snapshot = logs;
        pendingTimersRef.current.forEach((timer, key) => {
            if (key === target.id || key.startsWith(`${target.id}::`)) {
                clearTimeout(timer);
                pendingTimersRef.current.delete(key);
            }
        });
        notifyPetForLog(target, getRecordEvents(target), true);
        setLogs(prev => prev.filter(item => item.id !== target.id));
        showToast('已删除本次录入', snapshot);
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
        showToast('已取消识别');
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
            showToast('已选定对象，正在自动匹配指标与评语…');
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

        showToast(
            nextTargets.length === 1
                ? `已更新为 ${formatTargetFullLabel(nextTargets[0], formatClassReferences)}`
                : `已更新涉及对象（${nextTargets.length}${activeTargetKind === 'group' ? '组' : activeTargetKind === 'class' ? '班' : '人'}）`,
        );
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
        showToast('已更新指标与分值');
    };

    const handleSaveComment = (nextComment: string) => {
        if (!directEditor || directEditor.kind !== 'comment') return;
        patchSingleEvent(directEditor.logId, directEditor.eventId, event => ({
            ...event,
            aiSummary: nextComment,
            editedByTeacher: true,
        }));
        setDirectEditor(null);
        showToast('已更新评语');
    };

    const handleSaveDate = (nextDate: string) => {
        if (!directEditor || directEditor.kind !== 'date') return;
        patchSingleEvent(directEditor.logId, directEditor.eventId, event => ({
            ...event,
            occurredDate: nextDate,
            editedByTeacher: true,
        }));
        setDirectEditor(null);
        showToast(`发生日期已改为 ${nextDate}`);
    };

    const handleSavePhotos = (nextPhotos: RecordEventPhoto[]) => {
        if (!directEditor || directEditor.kind !== 'photos') return;
        patchSingleEvent(directEditor.logId, directEditor.eventId, event => ({
            ...event,
            photos: nextPhotos,
            editedByTeacher: true,
        }));
        setDirectEditor(null);
        showToast(nextPhotos.length > 0 ? `已保存 ${nextPhotos.length} 张图片证明` : '已清空图片证明');
    };

    const handleDeleteEventDirect = (logId: string, event: TeacherRecordEvent, isOnlyEvent: boolean) => {
        const snapshot = logs;
        const parentLog = logs.find(item => item.id === logId);

        if (isOnlyEvent) {
            if (parentLog) notifyPetForLog(parentLog, getRecordEvents(parentLog), true);
            setLogs(prev => prev.filter(item => item.id !== logId));
            showToast('已删除本事件', snapshot);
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
        showToast('已删除本事件', snapshot);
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
        (directEditor?.kind === 'swap-student' || directEditor?.kind === 'student-list' || directEditor?.kind === 'add-students') && activeEditorEvent
            ? getRecordEventStudents(activeEditorEvent, studentCandidates)
            : emptyTargets
    ), [directEditor?.kind, activeEditorEvent, studentCandidates]);
    const eventActionLog = eventActionState ? logs.find(item => item.id === eventActionState.logId) ?? null : null;
    const eventActionEvents = eventActionLog ? getRecordEvents(eventActionLog) : [];
    const eventActionTarget = eventActionState
        ? eventActionEvents.find(item => item.id === eventActionState.eventId) ?? null
        : null;
    const eventDescEditLog = eventDescEditState ? logs.find(item => item.id === eventDescEditState.logId) ?? null : null;
    const eventDescEditTarget = eventDescEditLog && eventDescEditState
        ? getRecordEvents(eventDescEditLog).find(item => item.id === eventDescEditState.eventId) ?? null
        : null;

    const renderIndicatorToolRow = (inlineInScroll: boolean) => (
        <div
            role="group"
            aria-label="记录工具"
            className={`relative flex items-center ${
                inlineInScroll
                    ? 'mb-1.5 h-9 shrink-0'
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
            <p
                className={
                    headerRightAccessory
                        ? 'min-w-0 flex-1 truncate px-1 text-center text-[12px] font-semibold leading-4 text-[var(--tm-text-tertiary)]'
                        : inlineInScroll
                            ? 'ml-auto text-right text-[12px] font-semibold leading-4 text-[var(--tm-text-tertiary)]'
                            : 'pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-center text-[12px] font-semibold leading-4 text-[var(--tm-text-tertiary)]'
                }
            >
                内容由AI生成
            </p>
            {headerRightAccessory}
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
                            <MobileSlidingSegmentedControl
                                shape="subtle"
                                value={activeTab}
                                items={[
                                    {
                                        value: 'student',
                                        label: '记录学生',
                                        indicatorClassName: 'bg-[var(--tm-record-student-selected-bg)]',
                                        activeTextClassName: 'text-[var(--tm-record-student-text)]',
                                    },
                                    {
                                        value: 'class',
                                        label: '德育管理',
                                        indicatorClassName: 'bg-[var(--tm-record-class-selected-bg)]',
                                        activeTextClassName: 'text-[var(--tm-record-class-text)]',
                                    },
                                ].filter(item => recordScopes.includes(item.value as 'student' | 'class'))}
                                onChange={onTabChange}
                                ariaLabel="记录对象"
                                semantics="group"
                                className="w-[192px]"
                            />
                        </div>
                    ) : (
                        renderIndicatorToolRow(false)
                    )}
                </div>
            </div>

            {/* 列表滚动内容区：双对象时指标行置于滚动区顶部，向上滑动时自然收起 */}
            <div
                data-record-scroll
                className={`relative z-10 min-h-0 flex-1 overflow-y-auto px-5 pt-0 no-scrollbar ${showFirstRecordGuide && showFirstRecordGuideArrow ? 'flex flex-col pb-40' : 'pb-44'}`}
            >
                {showRecordScopeSwitch && renderIndicatorToolRow(true)}

                {!showFirstRecordGuide && visibleLogs.length > 0 ? (
                    <div className="space-y-[var(--tm-layout-card-gap)]">
                        {visibleLogs.map(log => (
                            <RecordSubmissionCard
                                key={log.id}
                                log={log}
                                isPlayingAudio={playingAudioId === log.id}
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
                                    kind: 'student-list',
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
                                onEditEventScores={(targetLog, event, focusScoreIndex = 0) => setDirectEditor({
                                    kind: 'scores',
                                    logId: targetLog.id,
                                    eventId: event.id,
                                    focusScoreIndex,
                                    mode: 'edit',
                                })}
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
                                onEditEventPhotos={(targetLog, event) => setDirectEditor({
                                    kind: 'photos',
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

            {/* 1. 父级「原始录入操作」抽屉（仅 3 项：修改文案并重新分析 / 直接重新分析 / 删除本次录入） */}
            <RecordParentActionSheet
                log={parentActionLog}
                eventCount={parentActionLog ? getRecordEvents(parentActionLog).length : 0}
                onClose={() => setParentActionLogId(null)}
                onEditRawAndReanalyze={target => setRawEditLogId(target.id)}
                onReanalyze={target => handleReanalyzeLog(target)}
                onDeleteSubmission={handleDeleteSubmissionDirect}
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

            {/* 3. 子事件「修改事件描述并重分析」抽屉 */}
            <RecordEventDescriptionEditSheet
                open={Boolean(eventDescEditState && eventDescEditTarget && eventDescEditLog)}
                event={eventDescEditTarget}
                fallbackContent={eventDescEditLog?.content}
                onClose={() => setEventDescEditState(null)}
                onConfirm={nextDescription => {
                    if (!eventDescEditLog || !eventDescEditTarget) return;
                    setEventDescEditState(null);
                    handleReanalyzeSingleEvent(eventDescEditLog, eventDescEditTarget, nextDescription);
                }}
            />

            {/* 4. 逐字段单独修改：记录对象（多人增删 / 小组 / 班级） */}
            <RecordTargetEditSheet
                open={Boolean(directEditor?.kind === 'targets' && activeEditorEvent && activeEditorLog)}
                scope={activeTargetKind}
                targets={editableTargets}
                allowEmpty={activeTargetKind === 'student' && Boolean(activeEditorEvent?.targets.some(target => target.group))}
                candidates={activeTargetKind === 'group' ? groupTargets : activeTargetKind === 'class' ? classCandidates : studentCandidates}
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

            {/* 4.6 多人完整学生名单弹窗（点击「等共N名学生 ›」查看全员，并可在同弹窗内直入替换或追加与返回刷新） */}
            <RecordStudentListSheet
                open={Boolean(directEditor?.kind === 'student-list' && activeEditorEvent && activeEditorLog)}
                students={swapExistingTargets}
                candidates={studentCandidates}
                classes={classes}
                currentSpace={currentSpace}
                formatClassReferences={formatClassReferences}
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

            {/* 4.7 移除 / 替换学生轻量化二次确认弹窗（确认后立即生效，不弹 Toast 与撤销） */}
            <MobileConfirmSheet
                open={Boolean(pendingStudentConfirm)}
                shape="subtle"
                showHandle={false}
                sheetClassName="tm-gold-sheet"
                themeVariables={recordHomePageVariables as React.CSSProperties}
                tone="primary"
                title={pendingStudentConfirm?.kind === 'remove' ? '移除学生' : '替换学生'}
                header={(
                    <MobileSunlitSheetHeader
                        title={pendingStudentConfirm?.kind === 'remove' ? '移除学生' : '替换学生'}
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
                confirmLabel={pendingStudentConfirm?.kind === 'remove' ? '确认移除' : '确认替换'}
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

            {/* 8.5 单条事件「更多操作 ⋮」精简分组抽屉（追加学生/小组/指标 + 修改描述重分析 / 重新分析 / 删除事件） */}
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
                        kind: 'targets',
                        targetKind: 'group',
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
                onEditDescriptionAndReanalyze={() => {
                    if (!eventActionLog || !eventActionTarget) return;
                    setEventDescEditState({
                        logId: eventActionLog.id,
                        eventId: eventActionTarget.id,
                    });
                }}
                onReanalyzeEvent={() => {
                    if (!eventActionLog || !eventActionTarget) return;
                    handleReanalyzeSingleEvent(eventActionLog, eventActionTarget);
                }}
                onDeleteEvent={() => {
                    if (!eventActionLog || !eventActionTarget) return;
                    handleDeleteEventDirect(
                        eventActionLog.id,
                        eventActionTarget,
                        eventActionEvents.length <= 1,
                    );
                }}
            />

            <MobileToast
                message={toastState.message}
                actionLabel={toastState.undoSnapshot ? '撤销' : undefined}
                onAction={toastState.undoSnapshot ? handleUndoToast : undefined}
            />
        </div>
    );
};

export default ClassRecordLogView;
