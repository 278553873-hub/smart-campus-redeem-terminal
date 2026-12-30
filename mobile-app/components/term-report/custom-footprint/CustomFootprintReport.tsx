import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, ChevronRight, ImagePlus, PencilLine, Plus, Trash2, X } from 'lucide-react';
import type { Student } from '../../../types';
import {
  getTermReportVersionPreviewSnapshot,
  subscribeTermReportVersionPreview,
  type TermReportViewerRole,
} from '../../../../shared/termReportVersionPreviewStore';
import {
  readCaotangSectionWatermarks,
  resolveCaotangPatternFromWatermark,
  type ReportCardWatermarkId,
} from '../../../../shared/termReportCardPatterns';
import { TERM_REPORT_CONFIG_UPDATED } from '../../../../shared/termReportConfig';
import customFootprintMascot from '../../../assets/resources/term-report-covers/custom-footprint-mascot.png';
import customFootprintCoverBg from '../../../assets/resources/term-report-covers/custom-footprint-cover-bg.jpg';
import FiveEducationRadarSimple from '../../FiveEducationRadarSimple';
import { ReportCategory, ReportSectionCard } from '../../student-report';
import CustomFootprintCardPattern from './CustomFootprintCardPattern';
import CustomFootprintSubjectSheet from './CustomFootprintSubjectSheet';
import {
  buildCustomFootprintReportData,
  CUSTOM_FOOTPRINT_GRADE_OPTIONS,
  getCustomFootprintGradeTone,
  getDimensionDisplayStars,
  resolveCustomFootprintGradeLevel,
  type CustomFootprintAdviceItem,
  type CustomFootprintGradeLevel,
  type CustomFootprintHighlightItem,
} from './customFootprintData';
import './customFootprint.css';

export interface CustomFootprintLiveSnapshot {
  uploadedPhotoUrl: string | null;
  bodyStats: {
    heightCm: string;
    weightKg: string;
    leftVision: string;
    rightVision: string;
  };
  prefaceParagraphs: readonly string[];
  parentBonusMap: Readonly<Record<string, boolean>>;
  parentPhotoOverrides: Readonly<Record<string, string | undefined>>;
  dimensionStarOverrides: Readonly<Record<string, number>>;
  gradeOverrides: Readonly<Record<string, CustomFootprintGradeLevel>>;
  subjectEvalOverrides: Readonly<Record<string, string>>;
  physicalMetricOverrides: Readonly<Record<string, string>>;
  highlights: readonly CustomFootprintHighlightItem[];
  overallEvaluation: string;
  growthSuggestions: readonly CustomFootprintAdviceItem[];
  homeSchoolGuides: readonly CustomFootprintAdviceItem[];
  sectionWatermarks: Readonly<Record<string, ReportCardWatermarkId>>;
}

export interface CustomFootprintReportProps {
  student: Student;
  classLabel?: string;
  /** 查看视角：teacher（教师端可编辑业务数据与内容） / parent（家长端仅查看报告与替换封面） */
  viewerRole?: TermReportViewerRole;
  /** 实时同步教师端编辑的高光时刻（含新上传照片）至 A4 导出 */
  onHighlightsChange?: (items: readonly CustomFootprintHighlightItem[]) => void;
  /** 实时同步手机端草堂全部编辑状态（封面照、体格数据、星级/等级/评语、高光、寄语及板块底纹）至 A4 PDF 导出 */
  onLiveSnapshotChange?: (snapshot: CustomFootprintLiveSnapshot) => void;
}

const GUIDE_DOT_TONES = ['sky', 'gold', 'teal', 'apricot'] as const;

/**
 * 学校定制版学生期末报告：《成长足迹》
 * - 出版级居中对称绿意封面（先书名后学年度，无框舒展吉祥物，家长端轻点图片+极克制角标换图，扉页直落式姓名与体格信息）；
 * - 绿色仅作用于封面与页面底色，其余所有板块严格遵循平台统一设计 Token；
 * - 学科成绩分布无冗余说明文案、采用通用中性等级排版以兼容任意学校等级规则（优/良/A+/A 等）；
 * - 高光时刻默认 3 条，采用去框细线分隔 + 清晰 01/02/03 编号，自适应有图与纯文本；
 * - 家校共育指南沿用平台标准纯白卡片与普通列表样式。
 */
const CustomFootprintReport: React.FC<CustomFootprintReportProps> = ({
  student,
  classLabel,
  viewerRole = 'teacher',
  onHighlightsChange,
  onLiveSnapshotChange,
}) => {
  const isTeacher = viewerRole === 'teacher';
  const isParent = viewerRole === 'parent';

  const reportData = useMemo(
    () => buildCustomFootprintReportData(student, classLabel),
    [student, classLabel],
  );

  // 实时读取运营后台配置的板块底纹（未配置项自动回退默认草堂 7 款底纹）
  const [sectionWatermarks, setSectionWatermarks] = useState<Record<string, ReportCardWatermarkId>>(
    () => readCaotangSectionWatermarks(),
  );

  useEffect(() => {
    const syncWatermarks = () => setSectionWatermarks(readCaotangSectionWatermarks());
    window.addEventListener(TERM_REPORT_CONFIG_UPDATED, syncWatermarks);
    window.addEventListener('storage', syncWatermarks);
    return () => {
      window.removeEventListener(TERM_REPORT_CONFIG_UPDATED, syncWatermarks);
      window.removeEventListener('storage', syncWatermarks);
    };
  }, []);

  const renderSectionPattern = (sectionId: string, fallback: 'letter' | 'growth' | 'subjects' | 'moments' | 'overall' | 'advice' | 'family') => {
    const configured = sectionWatermarks[sectionId];
    if (configured === 'none') return null;
    const variant = configured ? resolveCaotangPatternFromWatermark(configured) : fallback;
    if (!variant) return null;
    return <CustomFootprintCardPattern variant={variant} />;
  };

  const photoInputId = useId();
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const highlightFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [previewHighlightImage, setPreviewHighlightImage] = useState<{ src: string; alt: string } | null>(null);

  // 1. 体格数据（教师端可编辑）
  const [bodyStats, setBodyStats] = useState(reportData.bodyStats);
  const [isEditingVitals, setIsEditingVitals] = useState(false);

  // 2. 开篇导语（教师端可编辑）
  const [prefaceText, setPrefaceText] = useState(() => reportData.prefaceParagraphs.join('\n\n'));
  const [isEditingPreface, setIsEditingPreface] = useState(false);

  // 3. 学科等级 / 子项星级 / 学科评价 / 体育体测数据 / 家长上传照片
  const [isEditingSubjectsOuter, setIsEditingSubjectsOuter] = useState(false);
  const [parentBonusMap, setParentBonusMap] = useState<Record<string, boolean>>({});
  const [parentPhotoOverrides, setParentPhotoOverrides] = useState<Record<string, string | undefined>>({});
  const [dimensionStarOverrides, setDimensionStarOverrides] = useState<Record<string, number>>({});
  const [gradeOverrides, setGradeOverrides] = useState<Record<string, CustomFootprintGradeLevel>>({});
  const [subjectEvalOverrides, setSubjectEvalOverrides] = useState<Record<string, string>>({});
  const [physicalMetricOverrides, setPhysicalMetricOverrides] = useState<Record<string, string>>({});

  // 4. 高光时刻（系统默认生成 1–3 条，教师可新增额外条目；无图时不塞默认图）
  const [highlights, setHighlights] = useState<CustomFootprintHighlightItem[]>(() => [...reportData.highlights]);
  const [isEditingHighlights, setIsEditingHighlights] = useState(false);
  const [uploadingHighlightId, setUploadingHighlightId] = useState<string | null>(null);

  // 5. 综合评价与建议（总体评价 / 成长建议 / 家校共育指南）
  const [overallEvaluation, setOverallEvaluation] = useState(reportData.overallEvaluation);
  const [isEditingOverall, setIsEditingOverall] = useState(false);

  const [growthSuggestions, setGrowthSuggestions] = useState<CustomFootprintAdviceItem[]>(() => [...reportData.growthSuggestions]);
  const [isEditingSuggestions, setIsEditingSuggestions] = useState(false);

  const [homeSchoolGuides, setHomeSchoolGuides] = useState<CustomFootprintAdviceItem[]>(() => [...reportData.homeSchoolGuides]);
  const [isEditingGuides, setIsEditingGuides] = useState(false);

  // 切换学生或右侧「家长加星传图」模拟状态变化时，同步重置/更新 5 科家长上传态
  const [parentPhotoPreviewMode, setParentPhotoPreviewMode] = useState(
    () => getTermReportVersionPreviewSnapshot().caotangParentPhotoMode,
  );

  useEffect(() => {
    return subscribeTermReportVersionPreview(() => {
      setParentPhotoPreviewMode(getTermReportVersionPreviewSnapshot().caotangParentPhotoMode);
    });
  }, []);

  useEffect(() => {
    const initialBonus: Record<string, boolean> = {};
    reportData.subjects.forEach(subject => {
      const targetDim = subject.dimensions.find(dim => dim.supportsParentBonus);
      if (targetDim) {
        initialBonus[subject.id] = parentPhotoPreviewMode === 'uploaded';
      }
    });
    setParentBonusMap(initialBonus);
  }, [reportData, parentPhotoPreviewMode]);

  // 切换学生时重置其余编辑状态
  useEffect(() => {
    setParentPhotoOverrides({});
    setDimensionStarOverrides({});
    setGradeOverrides({});
    setSubjectEvalOverrides({});
    setPhysicalMetricOverrides({});
    setUploadedPhotoUrl(null);
    setActiveSubjectId(null);
    setPreviewHighlightImage(null);
    setBodyStats(reportData.bodyStats);
    setPrefaceText(reportData.prefaceParagraphs.join('\n\n'));
    setHighlights([...reportData.highlights]);
    setOverallEvaluation(reportData.overallEvaluation);
    setGrowthSuggestions([...reportData.growthSuggestions]);
    setHomeSchoolGuides([...reportData.homeSchoolGuides]);
    setUploadingHighlightId(null);
  }, [student.id, reportData]);

  useEffect(() => {
    onHighlightsChange?.(highlights);
  }, [highlights, onHighlightsChange]);

  // 切到家长端时退出所有教师编辑态
  useEffect(() => {
    if (isTeacher) return;
    setIsEditingVitals(false);
    setIsEditingPreface(false);
    setIsEditingSubjectsOuter(false);
    setIsEditingHighlights(false);
    setIsEditingOverall(false);
    setIsEditingSuggestions(false);
    setIsEditingGuides(false);
  }, [isTeacher]);

  const handlePhotoUploadChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  // --- 学科等级与星级解析与修改 ---
  const resolveSubjectGrade = (subjectId: string): CustomFootprintGradeLevel => {
    if (gradeOverrides[subjectId]) return gradeOverrides[subjectId];
    const subject = reportData.subjects.find(item => item.id === subjectId);
    if (!subject) return '优';
    const isBonusApplied = Boolean(parentBonusMap[subjectId]);
    const totalStars = subject.dimensions.reduce((sum, dim) => {
      const key = `${subjectId}:${dim.id}`;
      if (key in dimensionStarOverrides) return sum + dimensionStarOverrides[key];
      return sum + getDimensionDisplayStars(dim, isBonusApplied);
    }, 0);
    return resolveCustomFootprintGradeLevel(totalStars, subject.gradeThresholds);
  };

  const handleChangeDimensionStar = (subjectId: string, dimensionId: string, nextStars: number) => {
    const key = `${subjectId}:${dimensionId}`;
    setDimensionStarOverrides(prev => ({
      ...prev,
      [key]: nextStars,
    }));
  };

  const handleChangeSubjectGrade = (subjectId: string, nextGrade: CustomFootprintGradeLevel) => {
    setGradeOverrides(prev => ({
      ...prev,
      [subjectId]: nextGrade,
    }));
  };

  const handleToggleParentBonus = (subjectId: string) => {
    setParentBonusMap(prev => ({
      ...prev,
      [subjectId]: !prev[subjectId],
    }));
  };

  const handleUploadParentPhoto = (subjectId: string, photoUrl: string) => {
    setParentPhotoOverrides(prev => ({
      ...prev,
      [subjectId]: photoUrl,
    }));
    setParentBonusMap(prev => ({
      ...prev,
      [subjectId]: true,
    }));
  };

  const handleChangeSubjectEvaluation = (subjectId: string, nextText: string) => {
    setSubjectEvalOverrides(prev => ({
      ...prev,
      [subjectId]: nextText,
    }));
  };

  const handleChangeHealthBodyStats = (next: { heightCm: string; weightKg: string }) => {
    setBodyStats(prev => ({
      ...prev,
      heightCm: next.heightCm,
      weightKg: next.weightKg,
    }));
  };

  const handleChangePhysicalMetric = (metricId: string, nextValue: string) => {
    setPhysicalMetricOverrides(prev => ({
      ...prev,
      [metricId]: nextValue,
    }));
  };

  // --- 高光时刻编辑操作 ---
  const handleAddHighlight = () => {
    setIsEditingHighlights(true);
    setHighlights(prev => [
      ...prev,
      {
        id: `hl-${Date.now()}`,
        description: '',
      },
    ]);
  };

  const handleDeleteHighlight = (id: string) => {
    setHighlights(prev => prev.filter(item => item.id !== id));
  };

  const handleUpdateHighlightDescription = (id: string, value: string) => {
    setHighlights(prev => prev.map(item => (item.id === id ? { ...item, description: value } : item)));
  };

  const handleOpenHighlightImagePicker = (highlightId: string) => {
    setUploadingHighlightId(highlightId);
    highlightFileInputRef.current?.click();
  };

  const handleHighlightImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const targetId = uploadingHighlightId;
    event.target.value = '';
    if (!file || !targetId) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const nextUrl = reader.result;
        setHighlights(prev => prev.map(item => (item.id === targetId ? { ...item, imageUrl: nextUrl } : item)));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveHighlightImage = (highlightId: string) => {
    setHighlights(prev => prev.map(item => (item.id === highlightId ? { ...item, imageUrl: undefined } : item)));
  };

  // --- 成长建议 / 家校共育指南条目编辑 ---
  const handleUpdateAdvice = (
    setter: React.Dispatch<React.SetStateAction<CustomFootprintAdviceItem[]>>,
    index: number,
    field: 'title' | 'detail',
    value: string,
  ) => {
    setter(prev => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  };

  const handleDeleteAdvice = (
    setter: React.Dispatch<React.SetStateAction<CustomFootprintAdviceItem[]>>,
    index: number,
  ) => {
    setter(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleAddAdvice = (
    setter: React.Dispatch<React.SetStateAction<CustomFootprintAdviceItem[]>>,
    defaultTitle: string,
  ) => {
    setter(prev => [...prev, { title: defaultTitle, detail: '' }]);
  };

  const prefaceParagraphs = useMemo(
    () => prefaceText.split(/\n+/).map(item => item.trim()).filter(Boolean),
    [prefaceText],
  );

  useEffect(() => {
    onLiveSnapshotChange?.({
      uploadedPhotoUrl,
      bodyStats,
      prefaceParagraphs,
      parentBonusMap,
      parentPhotoOverrides,
      dimensionStarOverrides,
      gradeOverrides,
      subjectEvalOverrides,
      physicalMetricOverrides,
      highlights,
      overallEvaluation,
      growthSuggestions,
      homeSchoolGuides,
      sectionWatermarks,
    });
  }, [
    onLiveSnapshotChange,
    uploadedPhotoUrl,
    bodyStats,
    prefaceParagraphs,
    parentBonusMap,
    parentPhotoOverrides,
    dimensionStarOverrides,
    gradeOverrides,
    subjectEvalOverrides,
    physicalMetricOverrides,
    highlights,
    overallEvaluation,
    growthSuggestions,
    homeSchoolGuides,
    sectionWatermarks,
  ]);

  const radarCurrent = useMemo(
    () => reportData.radarDimensions.map(item => ({
      label: item.label,
      score: item.score,
      description: item.domainNote,
    })),
    [reportData.radarDimensions],
  );
  const radarStart = useMemo(
    () => reportData.radarDimensions.map(item => ({ label: item.label, score: item.startScore })),
    [reportData.radarDimensions],
  );

  return (
    <div className="tm-cf-report" data-viewer-role={viewerRole}>
      {/* 1. 清透绘本水彩封面（顶部晴空白云纸飞机 + 中间大片纯净留白托起书名与吉祥物 + 底部春草野花坡） */}
      <section
        className="tm-cf-cover"
        aria-label={`${student.name}的成长足迹封面`}
        style={{ backgroundImage: `url(${customFootprintCoverBg})` }}
      >
        <header className="tm-cf-cover__heading">
          <h1 className="tm-cf-cover__title">{reportData.title}</h1>
          <svg className="tm-cf-cover__title-wave" viewBox="0 0 96 10" fill="none" aria-hidden="true">
            <path
              d="M4 6.5c14-5 28 3.5 44-1.5s30 3.5 44-1.5"
              stroke="#46B87E"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.78"
            />
          </svg>
          <p className="tm-cf-cover__term">{reportData.termLabel}</p>
        </header>

        {/* 中央视觉焦点：默认学校透明底吉祥物；家长端直接轻点图片即可替换，仅右下角极轻相机微章+水印式轻提示 */}
        <div className="tm-cf-cover__art-stage">
          {isParent && (
            <input
              ref={photoInputRef}
              id={photoInputId}
              type="file"
              accept="image/*"
              onChange={handlePhotoUploadChange}
              className="sr-only"
            />
          )}

          <div className={`tm-cf-cover__art-frame ${uploadedPhotoUrl ? 'tm-cf-cover__art-frame--photo' : 'tm-cf-cover__art-frame--mascot'}`}>
            {!uploadedPhotoUrl && (
              <>
                <div className="tm-cf-cover__art-halo" aria-hidden="true" />
                <div className="tm-cf-cover__dashed-ring" aria-hidden="true" />
              </>
            )}
            {uploadedPhotoUrl && <span className="tm-cf-cover__tape" aria-hidden="true" />}
            {isParent ? (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="tm-cf-cover__art-button"
                aria-label={uploadedPhotoUrl ? '点击更换封面照片' : '点击上传照片替换封面吉祥物'}
              >
                <img
                  src={uploadedPhotoUrl ?? customFootprintMascot}
                  alt={uploadedPhotoUrl ? `${student.name}的个人照片` : '学校吉祥物卡通形象'}
                  className={`tm-cf-cover__art-img ${uploadedPhotoUrl ? 'tm-cf-cover__art-img--photo' : 'tm-cf-cover__art-img--mascot'}`}
                  draggable={false}
                />
                <span className="tm-cf-cover__camera-dot" aria-hidden="true">
                  <Camera className="h-3.5 w-3.5" />
                </span>
              </button>
            ) : (
              <img
                src={uploadedPhotoUrl ?? customFootprintMascot}
                alt={uploadedPhotoUrl ? `${student.name}的个人照片` : '学校吉祥物卡通形象'}
                className={`tm-cf-cover__art-img ${uploadedPhotoUrl ? 'tm-cf-cover__art-img--photo' : 'tm-cf-cover__art-img--mascot'}`}
                draggable={false}
              />
            )}
          </div>

          {/* 家长端极克制水印式提示：绝不画白底大按钮割裂封面 */}
          {isParent && (
            <div className="tm-cf-cover__photo-hint-bar">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="tm-cf-cover__photo-hint-link"
              >
                {uploadedPhotoUrl ? '更换照片' : '轻点图片可替换照片'}
              </button>
              {uploadedPhotoUrl && (
                <>
                  <span className="tm-cf-cover__photo-hint-sep" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setUploadedPhotoUrl(null)}
                    className="tm-cf-cover__photo-hint-link"
                  >
                    恢复吉祥物
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* 底部扉页落款：手账虚线 + 一对小脚印点题《成长足迹》，直落纸面呈现姓名班级与四列体格行 */}
        <footer className="tm-cf-cover__colophon">
          <div className="tm-cf-cover__colophon-divider" aria-hidden="true">
            <span className="tm-cf-cover__colophon-line" />
            <svg className="tm-cf-cover__footprints" viewBox="0 0 36 18" fill="none">
              <ellipse cx="11" cy="11.5" rx="3.2" ry="4.4" transform="rotate(-14 11 11.5)" fill="#5AB47E" opacity="0.68" />
              <circle cx="8" cy="5.5" r="1.15" fill="#5AB47E" opacity="0.68" />
              <circle cx="10.8" cy="4.8" r="1.05" fill="#5AB47E" opacity="0.68" />
              <circle cx="13.4" cy="5.7" r="0.95" fill="#5AB47E" opacity="0.68" />
              <ellipse cx="25" cy="9.5" rx="3.2" ry="4.4" transform="rotate(14 25 9.5)" fill="#E89E3C" opacity="0.62" />
              <circle cx="22.6" cy="3.8" r="0.95" fill="#E89E3C" opacity="0.62" />
              <circle cx="25.2" cy="2.9" r="1.05" fill="#E89E3C" opacity="0.62" />
              <circle cx="28" cy="3.6" r="1.15" fill="#E89E3C" opacity="0.62" />
            </svg>
            <span className="tm-cf-cover__colophon-line" />
          </div>
          <div className="tm-cf-cover__student-row">
            <div className="tm-cf-cover__student-identity">
              <h2 className="tm-cf-cover__student-name">{student.name}</h2>
              <p className="tm-cf-cover__student-class">{reportData.classLabel}</p>
            </div>
            {isTeacher && (
              <button
                type="button"
                onClick={() => setIsEditingVitals(prev => !prev)}
                aria-label={isEditingVitals ? '完成身高体重与视力编辑' : '编辑身高体重与视力'}
                className={`tm-cf-cover__edit-link ${isEditingVitals ? 'tm-cf-cover__edit-link--active' : ''}`}
              >
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEditingVitals ? '完成' : '编辑'}</span>
              </button>
            )}
          </div>

          {isTeacher && isEditingVitals ? (
            <div className="tm-cf-vitals tm-cf-vitals--editing" aria-label="编辑身高体重与视力">
              <label className="tm-cf-vital-input-cell">
                <span className="tm-cf-vital-label">身高(cm)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={bodyStats.heightCm}
                  onChange={event => setBodyStats(prev => ({ ...prev, heightCm: event.target.value }))}
                  className="tm-cf-vital-input tm-numeral"
                />
              </label>
              <label className="tm-cf-vital-input-cell">
                <span className="tm-cf-vital-label">体重(kg)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={bodyStats.weightKg}
                  onChange={event => setBodyStats(prev => ({ ...prev, weightKg: event.target.value }))}
                  className="tm-cf-vital-input tm-numeral"
                />
              </label>
              <label className="tm-cf-vital-input-cell">
                <span className="tm-cf-vital-label">左眼</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={bodyStats.leftVision}
                  onChange={event => setBodyStats(prev => ({ ...prev, leftVision: event.target.value }))}
                  className="tm-cf-vital-input tm-numeral"
                />
              </label>
              <label className="tm-cf-vital-input-cell">
                <span className="tm-cf-vital-label">右眼</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={bodyStats.rightVision}
                  onChange={event => setBodyStats(prev => ({ ...prev, rightVision: event.target.value }))}
                  className="tm-cf-vital-input tm-numeral"
                />
              </label>
            </div>
          ) : (
            <dl className="tm-cf-vitals" aria-label="学生身高体重与视力信息">
              <div className="tm-cf-vital-cell">
                <dt className="tm-cf-vital-label">身高</dt>
                <dd className="tm-cf-vital-value tm-numeral">
                  {bodyStats.heightCm}
                  <span className="tm-cf-vital-unit">cm</span>
                </dd>
              </div>
              <div className="tm-cf-vital-cell">
                <dt className="tm-cf-vital-label">体重</dt>
                <dd className="tm-cf-vital-value tm-numeral">
                  {bodyStats.weightKg}
                  <span className="tm-cf-vital-unit">kg</span>
                </dd>
              </div>
              <div className="tm-cf-vital-cell">
                <dt className="tm-cf-vital-label">左眼视力</dt>
                <dd className="tm-cf-vital-value tm-numeral">{bodyStats.leftVision}</dd>
              </div>
              <div className="tm-cf-vital-cell">
                <dt className="tm-cf-vital-label">右眼视力</dt>
                <dd className="tm-cf-vital-value tm-numeral">{bodyStats.rightVision}</dd>
              </div>
            </dl>
          )}
        </footer>
        <div className="tm-cf-cover__bottom-fade" aria-hidden="true" />
      </section>

      {/* 封面下方正文流（绿色页面底色 + 遵循平台统一设计 Token） */}
      <div className="tm-cf-body">
        {/* 2. 开篇导语（温暖春绿信笺花纹底纹） */}
        <ReportSectionCard
          title="开篇导语"
          surface="highlight"
          onEdit={isTeacher ? () => setIsEditingPreface(prev => !prev) : undefined}
          editLabel={isEditingPreface ? '完成' : '编辑'}
          editActive={isEditingPreface}
          editAriaLabel={isEditingPreface ? '完成开篇导语编辑' : '编辑开篇导语'}
        >
          {renderSectionPattern('openingPreface', 'letter')}
          {isTeacher && isEditingPreface ? (
            <textarea
              value={prefaceText}
              onChange={event => setPrefaceText(event.target.value)}
              rows={7}
              placeholder="请输入开篇导语内容，空行可分段..."
              className="tm-cf-edit-textarea"
            />
          ) : (
            <div className="tm-cf-preface">
              {prefaceParagraphs.map((paragraph, index) => (
                <p key={index} className="tm-cf-preface__p">
                  {paragraph}
                </p>
              ))}
            </div>
          )}
        </ReportSectionCard>

        {/* 3. 成长画像（发展雷达图 + 学科学习九宫格，不单设「学科成绩分布」分类） */}
        <ReportCategory title="成长画像">
          <ReportSectionCard
            title="发展雷达图"
            surface="standard"
          >
            {renderSectionPattern('fiveEducationRadar', 'growth')}
            <div className="tm-cf-radar-wrap">
              <FiveEducationRadarSimple
                dimensions={radarCurrent}
                startDimensions={radarStart}
                accentPalette="gold"
              />
            </div>
          </ReportSectionCard>

          <ReportSectionCard
            title="学科学习"
            surface="standard"
            onEdit={isTeacher ? () => setIsEditingSubjectsOuter(prev => !prev) : undefined}
            editLabel={isEditingSubjectsOuter ? '完成' : '编辑'}
            editActive={isEditingSubjectsOuter}
            editAriaLabel={isEditingSubjectsOuter ? '完成学科等级编辑' : '编辑学科等级'}
          >
            {renderSectionPattern('subjectGradeDistribution', 'subjects')}
            <div className="tm-cf-subjects-grid">
              {reportData.subjects.map(subject => {
                const gradeLevel = resolveSubjectGrade(subject.id);
                const gradeTone = getCustomFootprintGradeTone(gradeLevel);

                if (isTeacher && isEditingSubjectsOuter) {
                  return (
                    <div key={subject.id} className="tm-cf-subject-tile tm-cf-subject-tile--editing">
                      <span className="tm-cf-subject-tile__name">{subject.name}</span>
                      <select
                        aria-label={`修改${subject.name}等级`}
                        value={gradeLevel}
                        onChange={event => handleChangeSubjectGrade(subject.id, event.target.value as CustomFootprintGradeLevel)}
                        className="tm-cf-subject-grade-select"
                      >
                        {CUSTOM_FOOTPRINT_GRADE_OPTIONS.map(option => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    </div>
                  );
                }

                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => setActiveSubjectId(subject.id)}
                    className="tm-cf-subject-tile"
                    aria-label={`${subject.name}，等级${gradeLevel}，点击查看学科详情`}
                  >
                    <div className="tm-cf-subject-tile__top">
                      <span className="tm-cf-subject-tile__name">{subject.name}</span>
                      <ChevronRight className="tm-cf-subject-tile__arrow" aria-hidden="true" />
                    </div>
                    <div className="tm-cf-subject-tile__grade-wrap">
                      <span className={`tm-cf-grade-pill tm-cf-grade-pill--${gradeTone}`}>
                        {gradeLevel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </ReportSectionCard>
        </ReportCategory>

        {/* 5. 高光时刻（系统默认 1–3 条、单卡细线分隔、清晰 01/02/03 编号、无图自适应纯文） */}
        <ReportCategory title="成长印记">
          {isTeacher && (
            <input
              ref={highlightFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleHighlightImageChange}
              className="sr-only"
              aria-label="为高光时刻选择图片"
            />
          )}
          <ReportSectionCard
            title="高光时刻"
            surface="standard"
            onEdit={isTeacher ? () => setIsEditingHighlights(prev => !prev) : undefined}
            editLabel={isEditingHighlights ? '完成' : '编辑'}
            editActive={isEditingHighlights}
            editAriaLabel={isEditingHighlights ? '完成高光时刻编辑' : '编辑高光时刻'}
          >
            {renderSectionPattern('highlightMoments', 'moments')}
            <ol className="tm-cf-highlight-list">
              {highlights.map((item, idx) => (
                <li key={item.id} className="tm-cf-highlight-row">
                  <div className="tm-cf-highlight-row__rail">
                    <span className="tm-cf-highlight-row__num tm-numeral" aria-hidden="true">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="tm-cf-highlight-row__main">
                    {isTeacher && isEditingHighlights ? (
                      <>
                        <div className="tm-cf-highlight-edit-bar">
                          <span className="tm-cf-highlight-edit-bar__label">第 {idx + 1} 条高光</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteHighlight(item.id)}
                            className="tm-cf-inline-del-btn"
                            aria-label={`删除第${idx + 1}条高光时刻`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <textarea
                          value={item.description}
                          onChange={event => handleUpdateHighlightDescription(item.id, event.target.value)}
                          rows={3}
                          placeholder="请输入真实、具体的高光时刻描述..."
                          className="tm-cf-edit-textarea"
                        />
                        {item.imageUrl ? (
                          <div className="tm-cf-highlight-media-wrap tm-cf-highlight-media-wrap--editing">
                            <img
                              src={item.imageUrl}
                              alt={`第${idx + 1}条高光时刻图片`}
                              className="tm-cf-highlight-media__img"
                            />
                            <div className="tm-cf-highlight-media__overlay">
                              <button
                                type="button"
                                onClick={() => handleOpenHighlightImagePicker(item.id)}
                                className="tm-cf-media-overlay-btn tm-cf-media-overlay-btn--primary"
                              >
                                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>更换图片</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveHighlightImage(item.id)}
                                className="tm-cf-media-overlay-btn"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>移除</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenHighlightImagePicker(item.id)}
                            className="tm-cf-highlight-add-photo"
                          >
                            <ImagePlus className="h-4 w-4" aria-hidden="true" />
                            <span>添加图片（可选）</span>
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="tm-cf-highlight-row__desc">{item.description}</p>
                        {item.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewHighlightImage({ src: item.imageUrl!, alt: `第${idx + 1}条高光时刻图片` })}
                            className="tm-cf-highlight-media-btn"
                            aria-label={`查看第${idx + 1}条高光时刻大图`}
                          >
                            <img
                              src={item.imageUrl}
                              alt={`第${idx + 1}条高光时刻图片`}
                              className="tm-cf-highlight-media__img"
                              loading="lazy"
                            />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {isTeacher && (isEditingHighlights || highlights.length === 0) && (
              <button
                type="button"
                onClick={handleAddHighlight}
                className="tm-sr-add-card-btn tm-cf-add-btn"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>新增一条高光时刻</span>
              </button>
            )}
          </ReportSectionCard>
        </ReportCategory>

        {/* 6. 成长寄语（老师眼中的你 + 成长建议 + 家校共育） */}
        <ReportCategory title="成长寄语">
          <ReportSectionCard
            title="老师眼中的你"
            surface="highlight"
            dataTermCard="overall"
            onEdit={isTeacher ? () => setIsEditingOverall(prev => !prev) : undefined}
            editLabel={isEditingOverall ? '完成' : '编辑'}
            editActive={isEditingOverall}
            editAriaLabel={isEditingOverall ? '完成老师眼中的你编辑' : '编辑老师眼中的你'}
          >
            {renderSectionPattern('overallEvaluation', 'overall')}
            {isTeacher && isEditingOverall ? (
              <textarea
                value={overallEvaluation}
                onChange={event => setOverallEvaluation(event.target.value)}
                rows={5}
                placeholder="请输入老师眼中的你..."
                className="tm-cf-edit-textarea"
              />
            ) : (
              <p className="tm-cf-prose">{overallEvaluation}</p>
            )}
          </ReportSectionCard>

          <ReportSectionCard
            title="成长建议"
            surface="standard"
            onEdit={isTeacher ? () => setIsEditingSuggestions(prev => !prev) : undefined}
            editLabel={isEditingSuggestions ? '完成' : '编辑'}
            editActive={isEditingSuggestions}
            editAriaLabel={isEditingSuggestions ? '完成成长建议编辑' : '编辑成长建议'}
          >
            {renderSectionPattern('growthSuggestions', 'advice')}
            <div className="tm-sr-inline-list tm-sr-inline-list--no-intro">
              {growthSuggestions.map((item, idx) => (
                <div key={idx} className="tm-sr-inline-item">
                  <span className="tm-sr-inline-item__index">{String(idx + 1).padStart(2, '0')}</span>
                  <div className="tm-sr-inline-item__content">
                    {isTeacher && isEditingSuggestions ? (
                      <div className="tm-cf-edit-stack">
                        <div className="tm-cf-edit-row">
                          <input
                            type="text"
                            value={item.title}
                            onChange={event => handleUpdateAdvice(setGrowthSuggestions, idx, 'title', event.target.value)}
                            placeholder="建议标题"
                            className="tm-cf-edit-input"
                          />
                          {growthSuggestions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAdvice(setGrowthSuggestions, idx)}
                              className="tm-cf-inline-del-btn"
                              aria-label="删除这条成长建议"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <textarea
                          value={item.detail}
                          onChange={event => handleUpdateAdvice(setGrowthSuggestions, idx, 'detail', event.target.value)}
                          rows={2}
                          placeholder="请输入具体建议内容..."
                          className="tm-cf-edit-textarea"
                        />
                      </div>
                    ) : (
                      <>
                        <h4 className="tm-sr-inline-item__title">{item.title}</h4>
                        <p className="tm-sr-inline-item__text">{item.detail}</p>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {isTeacher && isEditingSuggestions && (
              <button
                type="button"
                onClick={() => handleAddAdvice(setGrowthSuggestions, '新成长建议')}
                className="tm-sr-add-card-btn tm-cf-add-btn"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>新增一条成长建议</span>
              </button>
            )}
          </ReportSectionCard>

          <ReportSectionCard
            title="家校共育"
            surface="standard"
            onEdit={isTeacher ? () => setIsEditingGuides(prev => !prev) : undefined}
            editLabel={isEditingGuides ? '完成' : '编辑'}
            editActive={isEditingGuides}
            editAriaLabel={isEditingGuides ? '完成家校共育编辑' : '编辑家校共育'}
          >
            {renderSectionPattern('parentChildActivityGuide', 'family')}
            <div className="tm-sr-inline-list tm-sr-inline-list--no-intro">
              {homeSchoolGuides.map((item, idx) => (
                <div key={idx} className="tm-sr-inline-item">
                  <span
                    className="tm-sr-inline-item__dot"
                    data-tone={GUIDE_DOT_TONES[idx % GUIDE_DOT_TONES.length]}
                    aria-hidden="true"
                  />
                  <div className="tm-sr-inline-item__content">
                    {isTeacher && isEditingGuides ? (
                      <div className="tm-cf-edit-stack">
                        <div className="tm-cf-edit-row">
                          <input
                            type="text"
                            value={item.title}
                            onChange={event => handleUpdateAdvice(setHomeSchoolGuides, idx, 'title', event.target.value)}
                            placeholder="共育主题"
                            className="tm-cf-edit-input"
                          />
                          {homeSchoolGuides.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAdvice(setHomeSchoolGuides, idx)}
                              className="tm-cf-inline-del-btn"
                              aria-label="删除这条共育指南"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <textarea
                          value={item.detail}
                          onChange={event => handleUpdateAdvice(setHomeSchoolGuides, idx, 'detail', event.target.value)}
                          rows={2}
                          placeholder="请输入具体家校共育建议..."
                          className="tm-cf-edit-textarea"
                        />
                      </div>
                    ) : (
                      <>
                        <h4 className="tm-sr-inline-item__title">{item.title}</h4>
                        <p className="tm-sr-inline-item__text">{item.detail}</p>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {isTeacher && isEditingGuides && (
              <button
                type="button"
                onClick={() => handleAddAdvice(setHomeSchoolGuides, '新共育建议')}
                className="tm-sr-add-card-btn tm-cf-add-btn"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>新增一条共育指南</span>
              </button>
            )}
          </ReportSectionCard>
        </ReportCategory>

        {/* 页尾温暖收束：轻轻向前迈步的小脚印手绘装饰 */}
        <div className="tm-cf-footer-mark" aria-hidden="true">
          <span className="tm-cf-footer-mark__line" />
          <svg className="tm-cf-footer-mark__svg" viewBox="0 0 64 20" fill="none">
            <ellipse cx="14" cy="12" rx="3" ry="4.2" transform="rotate(-12 14 12)" fill="#62B883" opacity="0.58" />
            <circle cx="11.5" cy="6.2" r="1" fill="#62B883" opacity="0.58" />
            <circle cx="14.2" cy="5.6" r="0.95" fill="#62B883" opacity="0.58" />
            <ellipse cx="32" cy="9" rx="3" ry="4.2" transform="rotate(10 32 9)" fill="#F0A746" opacity="0.58" />
            <circle cx="30" cy="3.5" r="0.95" fill="#F0A746" opacity="0.58" />
            <circle cx="32.8" cy="3" r="1" fill="#F0A746" opacity="0.58" />
            <ellipse cx="50" cy="12" rx="3" ry="4.2" transform="rotate(-12 50 12)" fill="#E86A5B" opacity="0.52" />
            <circle cx="47.5" cy="6.2" r="1" fill="#E86A5B" opacity="0.52" />
            <circle cx="50.2" cy="5.6" r="0.95" fill="#E86A5B" opacity="0.52" />
          </svg>
          <span className="tm-cf-footer-mark__line" />
        </div>
      </div>

      {/* 学科学习详情抽屉（教师端可改等级/星级/体测，家长端可直接上传/更换加星照片并点查国家体测标准） */}
      <CustomFootprintSubjectSheet
        open={activeSubjectId !== null}
        canEdit={isTeacher}
        isParentViewer={isParent}
        studentGender={student.gender === 'female' ? 'female' : 'male'}
        studentGrade={student.grade || reportData.classLabel}
        subjects={reportData.subjects}
        activeSubjectId={activeSubjectId ?? reportData.subjects[0]?.id ?? ''}
        bodyStats={{ heightCm: bodyStats.heightCm, weightKg: bodyStats.weightKg }}
        physicalMetricOverrides={physicalMetricOverrides}
        parentBonusMap={parentBonusMap}
        parentPhotoOverrides={parentPhotoOverrides}
        dimensionStarOverrides={dimensionStarOverrides}
        gradeOverrides={gradeOverrides}
        evaluationOverrides={subjectEvalOverrides}
        onSelectSubject={setActiveSubjectId}
        onToggleParentBonus={handleToggleParentBonus}
        onUploadParentPhoto={handleUploadParentPhoto}
        onChangeBodyStats={handleChangeHealthBodyStats}
        onChangePhysicalMetric={handleChangePhysicalMetric}
        onChangeDimensionStar={handleChangeDimensionStar}
        onChangeGrade={handleChangeSubjectGrade}
        onChangeEvaluation={handleChangeSubjectEvaluation}
        onPreviewImage={setPreviewHighlightImage}
        onClose={() => setActiveSubjectId(null)}
      />

      {/* 高光时刻 / 家长上传大图轻预览（挂载至全局浮层容器 z-index 1300，确保位于学科学习底部弹窗 z-1000 之上） */}
      {previewHighlightImage && typeof document !== 'undefined' && (() => {
        const overlayRoot = document.getElementById('teacher-mobile-overlay-root');
        const portalTarget = overlayRoot ?? document.body;
        const lightboxNode = (
          <div
            className={`tm-cf-lightbox ${overlayRoot ? 'tm-cf-lightbox--contained' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label="图片大图预览"
          >
            <button
              type="button"
              className="tm-cf-lightbox__backdrop"
              onClick={() => setPreviewHighlightImage(null)}
              aria-label="关闭大图预览"
            />
            <div className="tm-cf-lightbox__content">
              <button
                type="button"
                onClick={() => setPreviewHighlightImage(null)}
                className="tm-cf-lightbox__close"
                aria-label="关闭大图预览"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              <img
                src={previewHighlightImage.src}
                alt={previewHighlightImage.alt}
                className="tm-cf-lightbox__img"
              />
            </div>
          </div>
        );
        return createPortal(lightboxNode, portalTarget);
      })()}
    </div>
  );
};

export default CustomFootprintReport;
