import React, { useEffect, useMemo, useState } from 'react';
import { Button, Input, InputNumber, Modal, Select, Tag } from '@arco-design/web-react';
import { CheckCircle2, Database, LayoutList, Search, Sparkles } from 'lucide-react';
import {
  createDefaultTermReportConfig,
  DEFAULT_TERM_REPORT_CATEGORY_TITLES,
  DEFAULT_TERM_REPORT_SECTIONS,
  FIVE_EDUCATION_SECTION_ID,
  hasStoredTermReportConfig,
  readTermReportConfig,
  SUBJECT_SCORES_SECTION_ID,
  type FiveEducationChartStyle,
  type TermReportConfigEdition,
  type TermReportConfigState,
} from '../../shared/termReportConfig';
import { type TermReportApplication } from './operationsTodos';
import {
  getDefaultPromptProfileId,
  getSchoolAssignedProfile,
  readOperationsPromptProfileStore,
} from './operationsTermReportPrompts';

interface TermReportGenerateModalProps {
  record: TermReportApplication | null;
  onClose: () => void;
  onUpdateGeneratedCount: (record: TermReportApplication, nextGeneratedCount: number) => void;
}

const TERM_OPTIONS = [
  '2026-2027学年第一学期',
  '2026-2027学年第二学期',
  '2025-2026学年第二学期',
];

const SCHOOL_GRADE_OPTIONS = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
const SCHOOL_CLASS_OPTIONS = [
  '一年级1班', '一年级2班', '二年级1班', '二年级2班',
  '三年级1班', '四年级1班', '五年级1班', '六年级1班',
];
const PERSONAL_GRADE_OPTIONS = ['一年级', '二年级'];
const PERSONAL_CLASS_OPTIONS = ['一年级1班'];

const FIVE_EDUCATION_STYLE_LABEL: Record<FiveEducationChartStyle, string> = {
  radar: '雷达图',
  nebula: '星云图',
  rays: '光芒图',
};

const DEFAULT_SECTION_NAME_MAP = new Map(DEFAULT_TERM_REPORT_SECTIONS.map(item => [item.id, item.name]));

/**
 * 为运营后台演示记录解析学校/个人空间配置：
 * - 若该学校在本地已保存过真实配置，优先读取实时配置；
 * - 否则为不同演示学校返回有区分度的配置快照，便于运营核查演示。
 */
const resolveApplicationConfig = (record: TermReportApplication): TermReportConfigState => {
  const edition: TermReportConfigEdition = record.edition === '个人版' ? 'personal' : 'school';
  if (hasStoredTermReportConfig(record.schoolId)) {
    return readTermReportConfig(record.schoolId, edition);
  }
  const base = createDefaultTermReportConfig(edition);
  if (edition === 'personal') {
    if (record.schoolId === 'personal-zhou') {
      return {
        ...base,
        categoryTitles: {
          ...base.categoryTitles,
          guidance: '学期寄语',
        },
        sections: base.sections.map(section => (
          section.id === 'highlightMoments'
            ? { ...section, enabled: true, name: '成长高光' }
            : section
        )),
      };
    }
    return base;
  }

  if (record.schoolId === '1053') {
    // 青禾实验小学：开启历史档案、学科明细报告、星云图，并自定义了部分板块命名
    return {
      ...base,
      fiveEducationChartStyle: 'nebula',
      subjectDisplayMode: 'detailed_report',
      categoryTitles: {
        ...base.categoryTitles,
        imprints: '成长足迹',
        guidance: '师长寄语',
      },
      dataSources: base.dataSources.map(item => {
        if (item.id === 'studentArchives') return { ...item, enabled: true, scope: 'all_history' };
        if (item.id === 'studentQuestionnaires') return { ...item, enabled: true, scope: 'current_term' };
        if (item.id === 'subjectDetailIndicators') return { ...item, enabled: true };
        return item;
      }),
      sections: base.sections.map(section => {
        if (section.id === 'highlightMoments') return { ...section, enabled: true, name: '精彩瞬间' };
        if (section.id === 'overallEvaluation') return { ...section, name: '班主任评语' };
        return section;
      }),
    };
  }

  if (record.schoolId === '1051') {
    // 明远小学：关闭学科成绩与学科学习板块，开启历史报告（仅本学期）
    return {
      ...base,
      fiveEducationChartStyle: 'rays',
      subjectDisplayMode: 'score_only',
      dataSources: base.dataSources.map(item => {
        if (item.id === 'studentSubjectScores' || item.id === 'subjectDetailIndicators') {
          return { ...item, enabled: false };
        }
        if (item.id === 'studentHistoryReports') return { ...item, enabled: true, scope: 'current_term' };
        return item;
      }),
      sections: base.sections.map(section => (
        section.id === SUBJECT_SCORES_SECTION_ID ? { ...section, enabled: false } : section
      )),
    };
  }

  if (record.schoolId === '1052') {
    // 青禾第二小学：开启高光时刻与家长/学生寄语
    return {
      ...base,
      sections: base.sections.map(section => (
        ['highlightMoments', 'parentMessage', 'studentMessage'].includes(section.id)
          ? { ...section, enabled: true }
          : section
      )),
    };
  }

  return base;
};

const TermReportGenerateModal: React.FC<TermReportGenerateModalProps> = ({
  record,
  onClose,
  onUpdateGeneratedCount,
}) => {
  const [selectedTerm, setSelectedTerm] = useState<string>(TERM_OPTIONS[0]);
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [studentQuery, setStudentQuery] = useState<string>('');
  const [concurrency, setConcurrency] = useState<number>(100);
  const [showMatchPreview, setShowMatchPreview] = useState<boolean>(false);

  useEffect(() => {
    if (!record) return;
    setSelectedTerm(record.termName || TERM_OPTIONS[0]);
    setSelectedGrades([]);
    setSelectedClasses([]);
    setStudentQuery('');
    setConcurrency(100);
    setShowMatchPreview(false);
  }, [record]);

  const config = useMemo(() => (record ? resolveApplicationConfig(record) : null), [record]);

  const resolvedTemplateName = useMemo(() => {
    if (!record) return '';
    const store = readOperationsPromptProfileStore();
    if (record.edition === '个人版') {
      const defaultId = getDefaultPromptProfileId(store);
      return store.profiles.find(item => item.id === defaultId)?.name ?? '通用模版';
    }
    return getSchoolAssignedProfile(store, record.schoolId).name;
  }, [record]);

  const enabledSources = useMemo(
    () => (config ? config.dataSources.filter(item => item.enabled) : []),
    [config],
  );

  const termOptions = useMemo(() => {
    if (!record?.termName || TERM_OPTIONS.includes(record.termName)) return TERM_OPTIONS;
    return [record.termName, ...TERM_OPTIONS];
  }, [record?.termName]);

  const matchedStudentCount = useMemo(() => {
    if (!record) return 0;
    if (studentQuery.trim()) return Math.min(record.studentCount, 1);
    if (selectedClasses.length > 0) {
      return Math.min(record.studentCount, Math.max(1, selectedClasses.length * 42));
    }
    if (selectedGrades.length > 0) {
      const perGrade = Math.max(1, Math.round(record.studentCount / 6));
      return Math.min(record.studentCount, selectedGrades.length * perGrade);
    }
    return record.studentCount;
  }, [record, selectedClasses.length, selectedGrades.length, studentQuery]);

  if (!record || !config) return null;

  const isPersonal = record.edition === '个人版';
  const gradeOptions = isPersonal ? PERSONAL_GRADE_OPTIONS : SCHOOL_GRADE_OPTIONS;
  const classOptions = isPersonal ? PERSONAL_CLASS_OPTIONS : SCHOOL_CLASS_OPTIONS;
  const remainingCount = Math.max(0, record.studentCount - record.generatedReportCount);
  const partialNextCount = record.studentCount <= 1
    ? record.studentCount
    : Math.min(
      record.studentCount - 1,
      Math.max(
        record.generatedReportCount + Math.max(1, Math.round(record.studentCount * 0.35)),
        1,
      ),
    );

  return (
    <Modal
      visible={Boolean(record)}
      title="生成期末报告"
      onCancel={onClose}
      footer={null}
      style={{ width: 960, maxWidth: 'calc(100vw - 32px)' }}
      className="ops-generate-report-modal"
      unmountOnExit
    >
      <div className="ops-generate-modal-grid">
        {/* 左侧：保留原有筛选生成功能 */}
        <section className="ops-generate-modal-pane ops-generate-modal-pane--form">
          <div className="ops-generate-info-box">
            <div className="ops-generate-info-title">说明</div>
            <p className="ops-generate-info-line">
              当前学校：{record.schoolName}
              {isPersonal ? `（申请人：${record.applicantName}）` : ''}
            </p>
            <p className="ops-generate-info-line">
              请选择学期和筛选条件，系统将查询学生的学科分数匹配信息
            </p>
            <p className="ops-generate-info-note">
              * 学期为必选项；年级（支持多选）、班级（支持多选）、学生为可选筛选条件
            </p>
          </div>

          <div className="ops-generate-form">
            <div className="ops-generate-form-row">
              <label className="ops-generate-form-label is-required" htmlFor="ops-gen-term">
                学期
              </label>
              <div className="ops-generate-form-control">
                <Select
                  id="ops-gen-term"
                  value={selectedTerm}
                  onChange={setSelectedTerm}
                  options={termOptions}
                />
              </div>
            </div>

            <div className="ops-generate-form-row">
              <label className="ops-generate-form-label" htmlFor="ops-gen-grades">
                年级
              </label>
              <div className="ops-generate-form-control">
                <Select
                  id="ops-gen-grades"
                  mode="multiple"
                  allowClear
                  placeholder="请选择年级（可多选）"
                  value={selectedGrades}
                  options={gradeOptions}
                  onChange={val => setSelectedGrades((val as string[]) ?? [])}
                />
              </div>
            </div>

            <div className="ops-generate-form-row">
              <label className="ops-generate-form-label" htmlFor="ops-gen-classes">
                班级
              </label>
              <div className="ops-generate-form-control">
                <Select
                  id="ops-gen-classes"
                  mode="multiple"
                  allowClear
                  placeholder="请选择班级（可多选）"
                  value={selectedClasses}
                  options={classOptions}
                  onChange={val => setSelectedClasses((val as string[]) ?? [])}
                />
              </div>
            </div>

            <div className="ops-generate-form-row">
              <label className="ops-generate-form-label" htmlFor="ops-gen-student">
                学生
              </label>
              <div className="ops-generate-form-control">
                <Input
                  id="ops-gen-student"
                  allowClear
                  placeholder="请选择学生（支持姓名/学号搜索）"
                  suffix={<Search size={14} className="ops-generate-search-icon" aria-hidden="true" />}
                  value={studentQuery}
                  onChange={setStudentQuery}
                />
                <div className="ops-generate-form-help">
                  点击输入框打开学生选择器，支持分页浏览和搜索
                </div>
              </div>
            </div>

            <div className="ops-generate-form-row">
              <label className="ops-generate-form-label is-required" htmlFor="ops-gen-concurrency">
                并发数
              </label>
              <div className="ops-generate-form-control ops-generate-concurrency-row">
                <InputNumber
                  id="ops-gen-concurrency"
                  min={1}
                  max={200}
                  value={concurrency}
                  onChange={val => setConcurrency(typeof val === 'number' ? val : 100)}
                  style={{ width: 140 }}
                />
                <span className="ops-generate-form-help">范围 1-200，默认 100</span>
              </div>
            </div>
          </div>

          {showMatchPreview && (
            <div className="ops-generate-match-panel" role="status">
              <div className="ops-generate-match-header">
                <span className="ops-generate-match-title">
                  <Sparkles size={14} aria-hidden="true" />
                  匹配结果与生成进度
                </span>
                <Tag color={remainingCount === 0 ? 'green' : 'arcoblue'} size="small">
                  当前已生成 {record.generatedReportCount.toLocaleString('zh-CN')} / {record.studentCount.toLocaleString('zh-CN')}
                </Tag>
              </div>
              <p className="ops-generate-match-desc">
                匹配 <strong>{matchedStudentCount.toLocaleString('zh-CN')}</strong> 名在读学生（不含已毕业），全部生成后自动变为「已处理」。
              </p>
              <div className="ops-generate-match-actions">
                {remainingCount > 1 && (
                  <Button
                    size="small"
                    onClick={() => {
                      onUpdateGeneratedCount(record, partialNextCount);
                      onClose();
                    }}
                  >
                    分批生成至 {partialNextCount.toLocaleString('zh-CN')} 份（处理中）
                  </Button>
                )}
                <Button
                  type="primary"
                  size="small"
                  icon={<CheckCircle2 size={14} aria-hidden="true" />}
                  onClick={() => {
                    onUpdateGeneratedCount(record, record.studentCount);
                    onClose();
                  }}
                >
                  {remainingCount === 0 ? '确认重新生成全量报告' : `生成全部 ${record.studentCount.toLocaleString('zh-CN')} 份（自动已处理）`}
                </Button>
              </div>
            </div>
          )}

          <div className="ops-generate-modal-footer">
            <Button onClick={onClose}>取消</Button>
            <Button
              type="primary"
              onClick={() => setShowMatchPreview(true)}
            >
              查看匹配结果
            </Button>
          </div>
        </section>

        {/* 右侧：精简版报告配置核查区 */}
        <aside className="ops-generate-modal-pane ops-generate-modal-pane--audit" aria-label="报告配置核查">
          <div className="ops-generate-audit-head">
            <div className="ops-generate-audit-title-row">
              <h4>配置核查</h4>
              <Tag color={isPersonal ? 'gold' : 'arcoblue'} size="small">{record.edition}</Tag>
            </div>
            <div className="ops-generate-audit-template">
              <span className="ops-secondary">使用模版：</span>
              <strong>{resolvedTemplateName}</strong>
            </div>
          </div>

          <div className="ops-generate-audit-scroll">
            {/* 核查块 1：数据引用范围（纵向排列，仅列已开启项） */}
            <div className="ops-generate-audit-block">
              <div className="ops-generate-audit-block-title">
                <Database size={14} aria-hidden="true" />
                <span>数据引用范围</span>
              </div>
              {enabledSources.length > 0 ? (
                <ul className="ops-generate-source-vertical-list">
                  {enabledSources.map(source => {
                    const scopeText = source.supportsScopeSelection
                      ? (source.scope === 'all_history' ? '历史全部' : '本学期')
                      : null;
                    return (
                      <li key={source.id} className="ops-generate-source-vertical-item">
                        <span className="ops-generate-section-main">
                          <span className="ops-generate-section-dot is-on" />
                          <span className="ops-generate-source-name">{source.name}</span>
                        </span>
                        {scopeText && (
                          <span className="ops-generate-source-chip-scope">{scopeText}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="ops-generate-muted-tag">未开启任何数据源</div>
              )}
            </div>

            {/* 核查块 2：报告板块及命名（仅列已展示项） */}
            <div className="ops-generate-audit-block">
              <div className="ops-generate-audit-block-title">
                <LayoutList size={14} aria-hidden="true" />
                <span>报告板块及命名</span>
              </div>
              <div className="ops-generate-section-groups">
                {config.categoryOrder.map((categoryId, idx) => {
                  const defaultCatTitle = DEFAULT_TERM_REPORT_CATEGORY_TITLES[categoryId];
                  const currentCatTitle = config.categoryTitles[categoryId] || defaultCatTitle;
                  const catRenamed = currentCatTitle !== defaultCatTitle;
                  const activeSections = config.sections.filter(
                    item => item.category === categoryId && item.enabled,
                  );
                  if (activeSections.length === 0) return null;
                  return (
                    <div key={categoryId} className="ops-generate-category-card">
                      <div className="ops-generate-category-head">
                        <span className="ops-generate-category-num">0{idx + 1}</span>
                        <strong className="ops-generate-category-name">{currentCatTitle}</strong>
                        {catRenamed && (
                          <span className="ops-generate-renamed-hint">原：{defaultCatTitle}</span>
                        )}
                      </div>
                      <ul className="ops-generate-section-list">
                        {activeSections.map(section => {
                          const defaultName = DEFAULT_SECTION_NAME_MAP.get(section.id) ?? section.name;
                          const renamed = section.name !== defaultName;
                          const extraTag = section.id === FIVE_EDUCATION_SECTION_ID
                            ? FIVE_EDUCATION_STYLE_LABEL[config.fiveEducationChartStyle]
                            : section.id === SUBJECT_SCORES_SECTION_ID
                              ? (config.subjectDisplayMode === 'detailed_report' ? '含明细报告' : '仅分数')
                              : null;

                          return (
                            <li key={section.id} className="ops-generate-section-item is-enabled">
                              <div className="ops-generate-section-main">
                                <span className="ops-generate-section-dot is-on" />
                                <span className="ops-generate-section-name">{section.name}</span>
                                {renamed && (
                                  <span className="ops-generate-renamed-hint">原：{defaultName}</span>
                                )}
                              </div>
                              {extraTag && (
                                <Tag color="arcoblue" size="small">{extraTag}</Tag>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </Modal>
  );
};

export default TermReportGenerateModal;
