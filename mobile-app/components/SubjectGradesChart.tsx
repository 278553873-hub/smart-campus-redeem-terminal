import React from 'react';
import {
  teacherMobileSunlitAccentPalettes,
  teacherMobileSunlitGoldPalette,
} from '../styles/teacherMobileTokens';

interface SubjectGradesChartProps {
  subjects: {
    subject: string;
    grade: string; // '优', '良', '合格', '待提升'
  }[];
  onSubjectClick?: (subject: string) => void; // 点击学科查看详情（外部跳转）
  showClickHint?: boolean; // 是否显示点击提示
  hideTitle?: boolean; // 由外层 ReportSectionCard 提供标题时隐藏内部重复标题
}

const SubjectGradesChart: React.FC<SubjectGradesChartProps> = ({
  subjects,
  onSubjectClick,
  showClickHint = true,
  hideTitle = false,
}) => {
  // 等级映射到晨光晴金体系配套正负与辅色三层色阶
  const gradeMapping = {
    '优': {
      color: teacherMobileSunlitGoldPalette.positive.text,
      bgColor: teacherMobileSunlitGoldPalette.positive.soft,
      borderColor: '#D8F5DF',
      label: '优',
    },
    '良': {
      color: teacherMobileSunlitAccentPalettes.sky[700],
      bgColor: teacherMobileSunlitAccentPalettes.sky[50],
      borderColor: teacherMobileSunlitAccentPalettes.sky[100],
      label: '良',
    },
    '合格': {
      color: teacherMobileSunlitGoldPalette.gold[700],
      bgColor: teacherMobileSunlitGoldPalette.gold[50],
      borderColor: teacherMobileSunlitGoldPalette.gold[100],
      label: '合格',
    },
    '待提升': {
      color: teacherMobileSunlitGoldPalette.negative.text,
      bgColor: teacherMobileSunlitGoldPalette.negative.soft,
      borderColor: teacherMobileSunlitGoldPalette.negative.softStrong,
      label: '待提升',
    },
  };

  return (
    <div className="w-full">
      {/* 标题 */}
      {!hideTitle && (
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--tm-text-primary,#262D34)]">学科成绩分布</h3>
        </div>
      )}

      {/* 网格布局 (3列) */}
      <div className="grid grid-cols-3 gap-2.5">
        {subjects.map((sub, index) => {
          const mapping = gradeMapping[sub.grade as keyof typeof gradeMapping] || gradeMapping['合格'];
          
          return (
            <button
              key={index}
              type="button"
              onClick={() => onSubjectClick?.(sub.subject)}
              className={`
                flex flex-col items-center justify-center py-3 px-2 rounded-[var(--tm-radius-control-compact,8px)] border transition-all
                ${onSubjectClick ? 'cursor-pointer active:scale-95' : ''}
              `}
              style={{ backgroundColor: mapping.bgColor, borderColor: mapping.borderColor }}
            >
              <div className="text-sm font-medium mb-1 text-[var(--tm-text-primary,#262D34)]">
                {sub.subject}
              </div>
              <div className="text-sm font-bold tm-numeral" style={{ color: mapping.color }}>
                {sub.grade}
              </div>
            </button>
          );
        })}
      </div>

      {/* 查看详情提示 */}
      {onSubjectClick && showClickHint && (
        <div className="mt-4 text-center">
          <span className="text-xs text-[var(--tm-text-tertiary,#697380)] tm-font-regular">
            点击学科方块查看详细学科分析报告
          </span>
        </div>
      )}
    </div>
  );
};


export default SubjectGradesChart;
