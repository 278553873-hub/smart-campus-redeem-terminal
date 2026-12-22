import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { MOCK_STUDENTS_CLASS_1 } from '../constants';
import {
    buildDemoRecordEvents,
    getEventTotalScore,
    getRecordEventStudents,
    RECORD_DEMO_STUDENT_POOL,
    syncLogWithEvents,
    type RecordTarget,
    type TeacherRecordEvent,
    type TeacherRecordLog,
    type TeacherRecordSubmission,
} from '../domain/teacherRecordLogModel';
import type { ClassInfo } from '../types';

export interface RecordAnalysisOptions {
    setLogs: Dispatch<SetStateAction<TeacherRecordLog[]>>;
    classes: ClassInfo[];
    studentTargets?: readonly RecordTarget[];
    groupTargets: readonly RecordTarget[];
    onStudentEvaluationChange?: (record: { id: string; studentIds: string[]; score: number; recordedAt: string }, remove?: boolean) => void;
}

// 手机端由应用持有分析任务，离开录入页也能完成计分。独立记录页可以自行持有任务。
export function useTeacherRecordAnalysis({
    setLogs, classes, studentTargets, groupTargets, onStudentEvaluationChange,
}: RecordAnalysisOptions) {
    const studentCandidates = studentTargets ?? RECORD_DEMO_STUDENT_POOL;
    const pendingTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
    useEffect(() => () => {
        pendingTimersRef.current.forEach(timer => clearTimeout(timer));
        pendingTimersRef.current.clear();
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

    const submitRecord = (newRecordData: TeacherRecordSubmission & { requestId: string; scope: TeacherRecordLog['scope'] }) => {
        const newId = `new_${newRecordData.requestId}`;
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const timeString = `${dateStr} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const { scope } = newRecordData;
        const hasPhotos = Boolean(newRecordData.photos?.length);
        const photoOnly = hasPhotos && !newRecordData.text?.trim();
        const preferredTargets: RecordTarget[] | undefined = newRecordData.groupTargets?.length
            ? newRecordData.groupTargets
            : newRecordData.photoTargets?.length
            ? newRecordData.photoTargets
            : newRecordData.mockStudents?.length
                ? newRecordData.mockStudents.map(id => {
                    const target = studentTargets?.find(student => student.id === id);
                    if (target) return target;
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
        if (photoOnly) return;

        scheduleDemoAnalysis(newId, incomingLog.content, scope, dateStr, now.toISOString(), preferredTargets, incomingLog.type === 'text');
    };

    return { submitRecord, notifyPetForLog, scheduleDemoAnalysis, pendingTimersRef };
}
