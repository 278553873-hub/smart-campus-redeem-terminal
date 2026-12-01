import React from 'react';
import { ChevronRight } from 'lucide-react';
import { getStudentEvaluationDate } from '../../domain/studentDetailGrowth';
import type { StudentEvaluationRecord } from '../../views/student-evaluation/types';
import type { StudentTermOption } from './StudentTermSelector';
import './StudentDetailTimeline.css';

interface StudentDetailTimelineProps {
    records: readonly StudentEvaluationRecord[];
    term: StudentTermOption;
    onOpenRecord: (record: StudentEvaluationRecord) => void;
    onViewAll: () => void;
}

const monthLabel = (value: string) => `${Number(value.slice(5, 7))}月`;

const formatTimelineDelta = (delta: number) => {
    const clean = Number(delta.toFixed(10));
    return clean > 0 ? `+${clean}` : String(clean);
};

export default function StudentDetailTimeline({
    records,
    term,
    onOpenRecord,
    onViewAll,
}: StudentDetailTimelineProps) {
    const termLabel = term.isCurrent ? '本学期' : '该学期';
    const recentRecords = records.filter(record => {
        const date = getStudentEvaluationDate(record);
        return date >= term.startDate && date <= term.endDate;
    }).sort((left, right) => (
        getStudentEvaluationDate(right).localeCompare(getStudentEvaluationDate(left))
        || (right.timestamp ?? '').localeCompare(left.timestamp ?? '')
    )).slice(0, 5);
    return (
        <section className="student-detail-timeline" aria-labelledby="student-detail-timeline-title">
            <div className="student-detail-timeline-controls">
                <h2 id="student-detail-timeline-title" className="student-detail-timeline-title">动态</h2>
                <button type="button" className="student-detail-timeline-all" onClick={onViewAll}>
                    全部评价 <ChevronRight size={14} aria-hidden="true" />
                </button>
            </div>
            {recentRecords.length > 0 ? (
                <ul>
                    {recentRecords.map(record => {
                        const date = getStudentEvaluationDate(record);
                        const photo = record.images?.[0];
                        const scoreDelta = Number.isFinite(record.scoreChange) ? record.scoreChange : 0;
                        const hasScoreDelta = scoreDelta !== 0;
                        return (
                            <li key={record.id}>
                                <button type="button" className="student-detail-timeline-row" onClick={() => onOpenRecord(record)}>
                                    <time className="student-detail-timeline-date" dateTime={date}>
                                        <span className="sr-only">{Number(date.slice(5, 7))}月{date.slice(8, 10)}日</span>
                                        <strong aria-hidden="true">{date.slice(8, 10)}</strong>
                                        <span aria-hidden="true">{monthLabel(date)}</span>
                                    </time>
                                    <span className="student-detail-timeline-copy">
                                        <span className="student-detail-timeline-text">{record.description || record.aiComment}</span>
                                        <span className="student-detail-timeline-meta">
                                            <span className="student-detail-timeline-author">{record.teacherName || record.guardianRelation}</span>
                                            {hasScoreDelta && (
                                                <span
                                                    className={`student-detail-timeline-score ${scoreDelta > 0 ? 'is-positive' : 'is-negative'}`}
                                                    aria-label={`${scoreDelta > 0 ? '加' : '扣'}${Math.abs(scoreDelta)}分`}
                                                >
                                                    {formatTimelineDelta(scoreDelta)}
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                    {photo && <img className="student-detail-timeline-media" src={photo} alt="" loading="lazy" />}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="student-detail-timeline-empty">{termLabel}暂无评价动态</p>
            )}
        </section>
    );
}
