import StudentAvatarImage from '../student/StudentAvatarImage';
import React from 'react';
import { ChevronLeft, ChevronRight, Triangle } from 'lucide-react';
import { useGrowthCoinTerms } from '../../../components/GrowthCoinBranding';
import { ASSETS } from '../../assets/images';
import type { CampusCoinDetail, Student } from '../../types';
import { formatCoinAmount } from '../../utils/coinFormat';
import StudentGenderBadge, { getStudentGenderLabel } from '../student/StudentGenderBadge';
import './StudentDetailOverview.css';
import StudentDetailProfileGlass, { studentDetailProfileLayout } from './StudentDetailProfileGlass';

interface StudentDetailOverviewProps {
    student: Student;
    titleRef?: React.Ref<HTMLHeadingElement>;
    termSelector: React.ReactNode;
    termEyebrow?: React.ReactNode;
    className: string;
    medalCount: number;
    archiveCount: number;
    questionnaireCount: number;
    reportCount: number;
    hasPendingTermReport?: boolean;
    campusCoinDetail: CampusCoinDetail;
    onBack: () => void;
    onEdit: () => void;
    onOpenMedals: () => void;
    onOpenArchive: () => void;
    onOpenQuestionnaires: () => void;
    onOpenCoins: () => void;
    onOpenReports: () => void;
    onOpenStudentActions: () => void;
}

function renderProfileNumerals(value: string) {
    return value.split(/(\p{Nd}+)/u).map((part, index) => (
        index % 2 === 0 ? part : <span key={index} className="tm-numeral">{part}</span>
    ));
}

export default function StudentDetailOverview({
    student,
    titleRef,
    termSelector,
    termEyebrow,
    className: displayClassName,
    medalCount,
    archiveCount,
    questionnaireCount,
    reportCount,
    hasPendingTermReport = false,
    campusCoinDetail,
    onBack,
    onEdit,
    onOpenMedals,
    onOpenArchive,
    onOpenQuestionnaires,
    onOpenCoins,
    onOpenReports,
    onOpenStudentActions,
}: StudentDetailOverviewProps) {
    const coinTerms = useGrowthCoinTerms();
    const coinBalance = formatCoinAmount(campusCoinDetail.balance);
    const genderLabel = getStudentGenderLabel(student.gender);
    const studentNumber = student.studentNo || student.id;
    const isLeft = student.status === 'left';
    const status = isLeft ? '离校' : '在校';
    const metrics = [
        {
            id: 'coins',
            label: coinTerms.name,
            value: coinBalance,
            onOpen: onOpenCoins,
            ariaLabel: `查看${coinTerms.details}，${coinTerms.available} ${coinBalance}`,
        },
        { id: 'archive', label: '档案', value: archiveCount, onOpen: onOpenArchive },
        { id: 'questionnaires', label: '问卷', value: questionnaireCount, onOpen: onOpenQuestionnaires },
    ];

    return (
        <div className="student-detail-overview">
            <div className="student-detail-profile-toolbar">
                <button type="button" onClick={onBack} className="student-detail-profile-back" aria-label="返回">
                    <ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" />
                </button>
                {termSelector}
            </div>
            <section className="student-detail-profile tm-gold-header-surface" style={studentDetailProfileLayout} aria-labelledby="student-detail-profile-name">
                <StudentDetailProfileGlass />
                <div className="student-detail-profile-rear">
                    <button type="button" onClick={onEdit} className="student-detail-profile-edit">
                        编辑信息 <ChevronRight size={14} strokeWidth={2.3} aria-hidden="true" />
                    </button>
                </div>
                <div className="student-detail-profile-surface">
                    <div className="student-detail-profile-identity">
                        <button
                            type="button"
                            className="student-detail-profile-avatar-frame student-detail-profile-edit-trigger"
                            onClick={onEdit}
                            aria-label={genderLabel ? `编辑头像和性别，${genderLabel}` : '编辑头像和性别'}
                        >
                            <StudentAvatarImage
                                className="student-detail-profile-avatar"
                                src={student.avatar || (student.gender === 'male' ? ASSETS.AVATAR.GENERIC_BOY : ASSETS.AVATAR.STUDENT_GIRL_DEFAULT)}
                                alt=""
                                width={60}
                            />
                            <StudentGenderBadge gender={student.gender} decorative />
                        </button>
                        <div className="student-detail-profile-info">
                            <div className="student-detail-profile-name-row">
                                <h1 id="student-detail-profile-name" ref={titleRef} tabIndex={-1} aria-label={student.name}>
                                    <button
                                        type="button"
                                        className="student-detail-profile-name-edit student-detail-profile-edit-trigger"
                                        onClick={onEdit}
                                        aria-label={`${student.name}，编辑学生信息`}
                                    >
                                        {student.name}
                                    </button>
                                </h1>
                                <button
                                    type="button"
                                    className="student-detail-profile-status"
                                    data-left={isLeft || undefined}
                                    aria-label={`${status}，查看学籍状态操作`}
                                    aria-haspopup="dialog"
                                    onClick={onOpenStudentActions}
                                >
                                    <span>{status}</span>
                                    <Triangle size={7} fill="currentColor" aria-hidden="true" />
                                </button>
                            </div>
                            <button
                                type="button"
                                className="student-detail-profile-meta student-detail-profile-edit-trigger"
                                onClick={onEdit}
                                aria-label={`${displayClassName}，学号 ${studentNumber}，编辑学生信息`}
                            >
                                <span>{renderProfileNumerals(displayClassName)}</span>
                                <span>{renderProfileNumerals(studentNumber)}</span>
                            </button>
                        </div>
                    </div>
                    <ul className="student-detail-profile-metrics" aria-label="学生成长概况">
                        {metrics.map(({ id, label, value, onOpen, ariaLabel }) => (
                            <li key={id}>
                                <button type="button" className="student-detail-profile-metric" onClick={onOpen} aria-label={ariaLabel}>
                                    <span className="student-detail-profile-metric-value">{value}</span>
                                    <span className="student-detail-profile-metric-label">{label}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
            {termEyebrow}
            <div className="student-detail-shortcuts">
                <button
                    type="button"
                    className="student-detail-shortcut student-detail-shortcut--medals"
                    onClick={onOpenMedals}
                    aria-label={`获得奖章，${medalCount}枚`}
                >
                    <span className="student-detail-shortcut-copy">
                        <span className="student-detail-shortcut-header">
                            <span className="student-detail-shortcut-title">获得奖章</span>
                            <ChevronRight className="student-detail-shortcut-arrow" size={13} strokeWidth={2.2} aria-hidden="true" />
                        </span>
                        <span className="student-detail-shortcut-count">
                            <strong className="student-detail-shortcut-value">{medalCount}</strong>
                            <span className="student-detail-shortcut-unit" aria-hidden="true">枚</span>
                        </span>
                    </span>
                </button>
                <button
                    type="button"
                    className="student-detail-shortcut student-detail-shortcut--reports"
                    onClick={onOpenReports}
                    aria-label={hasPendingTermReport ? `成长报告，${reportCount}份，期末报告待确认` : `成长报告，${reportCount}份`}
                >
                    <span className="student-detail-shortcut-copy">
                        <span className="student-detail-shortcut-header">
                            <span className="student-detail-shortcut-title">成长报告</span>
                            {hasPendingTermReport ? (
                                <span className="student-detail-shortcut-pending-badge">
                                    <span className="tm-pending-breathing-dot tm-pending-breathing-dot--sm" aria-hidden="true" />
                                    <span>待确认</span>
                                </span>
                            ) : (
                                <ChevronRight className="student-detail-shortcut-arrow" size={13} strokeWidth={2.2} aria-hidden="true" />
                            )}
                        </span>
                        <span className="student-detail-shortcut-count">
                            <strong className="student-detail-shortcut-value">{reportCount}</strong>
                            <span className="student-detail-shortcut-unit" aria-hidden="true">份</span>
                        </span>
                    </span>
                </button>
            </div>
        </div>
    );
}
