import React from 'react';
import { PencilLine } from 'lucide-react';

export interface ReportCoverCardProps {
  motto?: string;
  schoolName: string;
  title: string;
  subtitle?: string;
  artworkSrc: string;
  gender: 'male' | 'female';
  studentName: string;
  classLabel: string;
  dateText: string;
  onEdit?: () => void;
}

/** 类型 1：通用学生成长报告封面卡（适用于月报、期末报告及各类校本定制画像）。 */
export const ReportCoverCard: React.FC<ReportCoverCardProps> = ({
  motto,
  schoolName,
  title,
  subtitle,
  artworkSrc,
  gender,
  studentName,
  classLabel,
  dateText,
  onEdit,
}) => (
  <section className="tm-sr-cover" data-gender={gender} aria-label={`${studentName}的${title}封面`}>
    <div className="tm-sr-cover__wash" aria-hidden="true" />
    <div className="tm-sr-cover__inner">
      <div className="tm-sr-cover__top">
        {motto ? <p className="tm-sr-cover__motto">{motto}</p> : <span />}
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label="编辑封面信息"
            className="tm-sr-edit-btn"
          >
            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>编辑</span>
          </button>
        )}
      </div>

      <div className="tm-sr-cover__heading">
        <p className="tm-sr-cover__school">{schoolName}</p>
        <h1 className="tm-sr-cover__title">{title}</h1>
        {subtitle && <p className="tm-sr-cover__subtitle">{subtitle}</p>}
      </div>

      <div className="tm-sr-cover__art-wrap">
        <img
          src={artworkSrc}
          alt=""
          width={216}
          height={216}
          draggable={false}
          className="tm-sr-cover__art"
        />
      </div>

      <footer className="tm-sr-cover__identity">
        <h2 className="tm-sr-cover__name">{studentName}</h2>
        <p className="tm-sr-cover__class">{classLabel}</p>
        <p className="tm-sr-cover__date">{dateText}</p>
      </footer>
    </div>
  </section>
);
