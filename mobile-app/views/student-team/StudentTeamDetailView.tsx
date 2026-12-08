import React, { useEffect, useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import type { SchoolStudentTeam, Student, StudentCardDisplaySettings, StudentTeamLabel } from '../../types';
import { BackIcon, FemaleIcon, MaleIcon, MenuIcon, SearchIcon } from '../../components/Icons';
import StudentRosterCard from '../../components/student/StudentRosterCard';
import StudentRosterLoadingCards from '../../components/student/StudentRosterLoadingCards';
import MobileSkeletonList, { skeletonBlock } from '../../components/ui/MobileSkeletonList';
import { useStudentListFirstLoad } from '../../hooks/useStudentListFirstLoad';
import MobileBottomSheet from '../../components/ui/MobileBottomSheet';
import MobileEmptyState from '../../components/ui/MobileEmptyState';
import MobileSearchInput from '../../components/ui/MobileSearchInput';
import MobileSunlitSheetHeader from '../../components/ui/MobileSunlitSheetHeader';
import StudentIdentityDisplaySettings from '../../components/student/StudentIdentityDisplaySettings';
import CardLevelDisplaySettings from '../../components/student-performance/CardLevelDisplaySettings';
import CardEvaluationDisplaySettings from '../../components/student-performance/CardEvaluationDisplaySettings';
import { ASSETS } from '../../assets/images';
import { createDemoStudentPerformanceSummary, type StudentPerformanceSummary } from '../../domain/studentPerformance';
import { getStudentCardDisplaySettings, getVisibleStudentCardDisplaySettings } from '../../domain/studentCardDisplay';

interface StudentTeamDetailViewProps {
  schoolId?: string;
  currentTeacherId?: string;
  team: SchoolStudentTeam;
  students: Student[];
  loading?: boolean;
  hasLoaded?: boolean;
  demoLoadDuration?: number;
  demoLoadKey?: number;
  demoHoldLoading?: boolean;
  onStudentListViewChange?: (active: boolean) => void;
  onBack: () => void;
  onSelectStudent: (student: Student) => void;
  isSelectionMode: boolean;
  onToggleSelectionMode: () => void;
  selectedIds: Set<string>;
  onSelectionChange: (ids: Set<string>) => void;
  performanceByStudentId?: Record<string, StudentPerformanceSummary>;
  canManage: boolean;
  getStudentLabelById: (studentId: string) => StudentTeamLabel | undefined;
  showUnreleasedStudentCardDisplay?: boolean;
  onStudentCardDisplayPreviewVisibilityChange?: (visible: boolean) => void;
}

const StudentTeamDetailView: React.FC<StudentTeamDetailViewProps> = ({
  schoolId = '',
  currentTeacherId = '',
  team,
  students,
  loading = false,
  hasLoaded,
  demoLoadDuration = 0,
  demoLoadKey = 0,
  demoHoldLoading = false,
  onStudentListViewChange,
  onBack,
  onSelectStudent,
  isSelectionMode,
  onToggleSelectionMode,
  selectedIds,
  onSelectionChange,
  performanceByStudentId = {},
  canManage,
  getStudentLabelById,
  showUnreleasedStudentCardDisplay = false,
  onStudentCardDisplayPreviewVisibilityChange,
}) => {
  const [query, setQuery] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [showCardSettings, setShowCardSettings] = useState(false);
  const [displaySettings, setDisplaySettings] = useState<StudentCardDisplaySettings>(() => getStudentCardDisplaySettings({
    showLevel: false,
    showFullStudentNo: false,
    showEvaluation: false,
  }));
  const effectiveDisplaySettings = getVisibleStudentCardDisplaySettings(displaySettings, showUnreleasedStudentCardDisplay);
  const studentListSessionKey = `${currentTeacherId || 'teacher'}:${schoolId || 'school'}:team:${team.id}`;
  const {
    loadKey: studentListLoadKey,
    listLoading: studentListLoading,
    showPlaceholderCards: showStudentSkeletonCards,
  } = useStudentListFirstLoad({
    loading,
    hasLoaded,
    hasItems: students.length > 0,
    demoLoadDuration,
    demoLoadKey,
    demoHoldLoading,
    sessionKey: studentListSessionKey,
  });
  useEffect(() => {
    onStudentListViewChange?.(true);
    return () => onStudentListViewChange?.(false);
  }, [onStudentListViewChange]);
  useEffect(() => {
    onStudentCardDisplayPreviewVisibilityChange?.(showCardSettings);
    return () => onStudentCardDisplayPreviewVisibilityChange?.(false);
  }, [onStudentCardDisplayPreviewVisibilityChange, showCardSettings]);
  const normalizedQuery = query.trim().replace(/\s+/g, '').toLowerCase();
  const visibleStudents = useMemo(() => students.filter(student => (
    !normalizedQuery
    || student.name.replace(/\s+/g, '').toLowerCase().includes(normalizedQuery)
    || (student.studentNo ?? '').toLowerCase().includes(normalizedQuery)
  )), [normalizedQuery, students]);
  const classSections = useMemo(() => {
    const sections = new Map<string, Array<{ student: Student; index: number }>>();
    students.forEach((student, index) => {
      const classLabel = getStudentLabelById(student.id)?.classLabel || `${student.grade ?? ''}${student.class ?? ''}` || '班级未注明';
      const section = sections.get(classLabel) ?? [];
      section.push({ student, index });
      sections.set(classLabel, section);
    });
    return Array.from(sections, ([label, entries]) => ({ label, entries }));
  }, [getStudentLabelById, students]);
  const shouldGroupByClass = classSections.length > 1;
  const visibleStudentIds = new Set(visibleStudents.map(student => student.id));
  const visibleClassSections = classSections.map(section => ({
    ...section,
    entries: section.entries.filter(({ student }) => visibleStudentIds.has(student.id)),
  })).filter(section => section.entries.length > 0);
  const studentsByGender = useMemo(() => ({
    male: students.filter(student => student.gender === 'male'),
    female: students.filter(student => student.gender === 'female'),
  }), [students]);
  const isAllVisibleSelected = visibleStudents.length > 0 && visibleStudents.every(student => selectedIds.has(student.id));
  const isMaleQuickSelectionActive = studentsByGender.male.length > 0
    && selectedIds.size === studentsByGender.male.length
    && studentsByGender.male.every(student => selectedIds.has(student.id));
  const isFemaleQuickSelectionActive = studentsByGender.female.length > 0
    && selectedIds.size === studentsByGender.female.length
    && studentsByGender.female.every(student => selectedIds.has(student.id));
  const toggleStudent = (studentId: string) => {
    const next = new Set(selectedIds);
    if (next.has(studentId)) next.delete(studentId);
    else next.add(studentId);
    onSelectionChange(next);
  };

  const selectAllVisible = () => {
    const next = new Set(selectedIds);
    visibleStudents.forEach(student => next.add(student.id));
    onSelectionChange(next);
  };

  const clearVisible = () => {
    const visibleIds = new Set(visibleStudents.map(student => student.id));
    onSelectionChange(new Set(Array.from(selectedIds).filter(id => !visibleIds.has(id))));
  };

  const invertVisible = () => {
    const next = new Set(selectedIds);
    visibleStudents.forEach(student => {
      if (next.has(student.id)) next.delete(student.id);
      else next.add(student.id);
    });
    onSelectionChange(next);
  };

  const toggleGender = (gender: Student['gender']) => {
    const genderStudents = studentsByGender[gender];
    const active = gender === 'male' ? isMaleQuickSelectionActive : isFemaleQuickSelectionActive;
    onSelectionChange(active ? new Set() : new Set(genderStudents.map(student => student.id)));
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-transparent">
      <header className="relative z-10 flex h-11 shrink-0 items-center justify-between bg-[var(--tm-page-plain-header-bg)] px-4 [padding-right:var(--mini-program-capsule-right-inset,16px)]">
        <button type="button" onClick={onBack} aria-label="返回社团与团队" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)]">
          <BackIcon className="h-5 w-5 text-[var(--tm-text-secondary)]" />
        </button>
        <h1 className="pointer-events-none absolute left-1/2 max-w-[52%] -translate-x-1/2 truncate text-[17px] font-semibold text-[var(--tm-text-primary)]">{team.name}</h1>
        <div className="h-11 w-11" aria-hidden="true" />
      </header>

      <div className="student-action-row sticky top-0 z-10 flex min-h-[52px] shrink-0 items-center gap-1.5 bg-[var(--tm-bg-surface)] px-4 py-1">
        <div className={`relative text-left transition-all duration-300 ease-out ${isSelectionMode ? 'w-11 flex-none opacity-70' : 'min-w-0 flex-1 opacity-100'}`}>
          {isSelectionMode ? (
            <button type="button" onClick={onToggleSelectionMode} aria-label="恢复搜索" className="flex h-11 w-11 items-center justify-center rounded-full">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--tm-border-subtle)] bg-white [box-shadow:var(--tm-shadow-control)]"><SearchIcon className="h-4 w-4 text-[var(--tm-text-disabled)]" /></span>
            </button>
          ) : (
            <MobileSearchInput value={query} disabled={studentListLoading} onChange={event => setQuery(event.target.value)} placeholder="搜索姓名、学号" aria-label="搜索团队学生" density="compact" appearance="filled" containerClassName="flex min-h-11 items-center" />
          )}
        </div>

        <div className="selection-tools-next-to-cancel ml-auto flex shrink-0 items-center gap-1">
          {isSelectionMode && (
            <>
              <button type="button" onClick={isAllVisibleSelected ? clearVisible : selectAllVisible} className="flex min-h-11 shrink-0 items-center justify-center p-0 text-[13px] font-semibold text-[var(--tm-text-secondary)]"><span className="inline-flex h-8 items-center justify-center rounded-full border border-[var(--tm-border-subtle)] bg-white px-3 [box-shadow:var(--tm-shadow-control)]">{isAllVisibleSelected ? '取消全选' : '全选'}</span></button>
              <button type="button" onClick={invertVisible} className="flex min-h-11 shrink-0 items-center justify-center p-0 text-[13px] font-semibold text-[var(--tm-text-secondary)]"><span className="inline-flex h-8 items-center justify-center rounded-full border border-[var(--tm-border-subtle)] bg-white px-3 [box-shadow:var(--tm-shadow-control)]">反选</span></button>
              <button type="button" onClick={() => toggleGender('male')} aria-label={isMaleQuickSelectionActive ? '取消全选男生' : '全选男生'} aria-pressed={isMaleQuickSelectionActive} className="flex h-11 w-11 shrink-0 items-center justify-center"><span className={`flex h-8 w-10 items-center justify-center rounded-full border transition-colors [transition-duration:var(--tm-duration-standard)] [box-shadow:var(--tm-shadow-control)] ${isMaleQuickSelectionActive ? 'border-[var(--tm-gender-male-selection-bg)] bg-[var(--tm-gender-male-selection-bg)] text-white' : 'border-[var(--tm-border-subtle)] bg-white text-[var(--tm-gender-male)]'}`}><MaleIcon className="h-4 w-4" /></span></button>
              <button type="button" onClick={() => toggleGender('female')} aria-label={isFemaleQuickSelectionActive ? '取消全选女生' : '全选女生'} aria-pressed={isFemaleQuickSelectionActive} className="flex h-11 w-11 shrink-0 items-center justify-center"><span className={`flex h-8 w-10 items-center justify-center rounded-full border transition-colors [transition-duration:var(--tm-duration-standard)] [box-shadow:var(--tm-shadow-control)] ${isFemaleQuickSelectionActive ? 'border-[var(--tm-gender-female-selection-bg)] bg-[var(--tm-gender-female-selection-bg)] text-white' : 'border-[var(--tm-border-subtle)] bg-white text-[var(--tm-gender-female)]'}`}><FemaleIcon className="h-4 w-4" /></span></button>
            </>
          )}
          <button type="button" disabled={studentListLoading} onClick={() => { if (!isSelectionMode) setQuery(''); onToggleSelectionMode(); }} className={`min-h-11 shrink-0 rounded-[var(--tm-radius-control-compact)] px-2.5 text-[13px] font-semibold disabled:cursor-not-allowed disabled:text-[var(--tm-text-disabled)] ${isSelectionMode ? 'text-[var(--tm-text-secondary)]' : 'text-[var(--tm-text-primary)]'}`}>{isSelectionMode ? '取消' : '多选'}</button>
          {!isSelectionMode && students.length > 0 && (
            <button type="button" disabled={studentListLoading} onClick={() => setShowMore(true)} aria-label="学生更多操作" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--tm-text-secondary)] active:bg-[var(--tm-bg-surface-soft)] active:text-[var(--tm-text-primary)] disabled:cursor-not-allowed disabled:opacity-40">
              <MenuIcon className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      <main data-record-scroll data-teacher-demo-context="student-roster-loading" className="min-h-0 flex-1 overflow-y-auto px-3 pb-40 pt-3 no-scrollbar">
        <MobileSkeletonList key={studentListLoadKey} loading={studentListLoading} label="社团与团队学生列表">
          {showStudentSkeletonCards ? (
            <div className="student-roster-grid grid shrink-0 gap-x-2.5 gap-y-3">
              <StudentRosterLoadingCards displaySettings={effectiveDisplaySettings} />
            </div>
          ) : shouldGroupByClass ? (
            <div className="space-y-[var(--tm-layout-card-gap)]">
              {visibleClassSections.map((section, index) => (
                <section key={section.label} aria-labelledby={`team-class-section-${index}`}>
                  <div className="flex min-h-10 items-center justify-between px-1">
                    <h2 id={`team-class-section-${index}`} {...skeletonBlock(0, 'line', 0.45, 14)} className="truncate text-[14px] font-semibold text-[var(--tm-text-primary)]">{section.label}</h2>
                    <span {...skeletonBlock(0, 'line', 1, 12)} data-skeleton-motion="fade" className="shrink-0 pl-3 text-[12px] font-medium tabular-nums text-[var(--tm-text-tertiary)]">{section.entries.length}人</span>
                  </div>
                  <div className="student-roster-grid grid shrink-0 gap-x-2.5 gap-y-3">
                    {section.entries.map(({ student, index }) => (
                      <StudentRosterCard
                        shape="subtle"
                        key={student.id}
                        student={student}
                        index={index}
                        performance={performanceByStudentId[student.id] ?? createDemoStudentPerformanceSummary(student)}
                        displaySettings={effectiveDisplaySettings}
                        showSelection={isSelectionMode}
                        selected={selectedIds.has(student.id)}
                        onClick={() => isSelectionMode ? toggleStudent(student.id) : onSelectStudent(student)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="student-roster-grid grid shrink-0 gap-x-2.5 gap-y-3">
              {visibleStudents.map((student, index) => (
                <StudentRosterCard
                  shape="subtle"
                  key={student.id}
                  student={student}
                  index={index}
                  performance={performanceByStudentId[student.id] ?? createDemoStudentPerformanceSummary(student)}
                  displaySettings={effectiveDisplaySettings}
                  showSelection={isSelectionMode}
                  selected={selectedIds.has(student.id)}
                  onClick={() => isSelectionMode ? toggleStudent(student.id) : onSelectStudent(student)}
                />
              ))}
            </div>
          )}
        </MobileSkeletonList>

        {!studentListLoading && visibleStudents.length === 0 && (normalizedQuery || !canManage) && (
          <MobileEmptyState imageSrc={normalizedQuery ? ASSETS.DEFAULT_STATE.MAGNIFIER : ASSETS.DEFAULT_STATE.CHAIR} title={normalizedQuery ? '没有匹配的学生' : '暂无成员'} className="min-h-[420px]" />
        )}
      </main>

      <MobileBottomSheet open={showMore} title="更多操作" onClose={() => setShowMore(false)}>
        <div className="space-y-1 pb-2">
          <button type="button" onClick={() => { setShowMore(false); setShowCardSettings(true); }} className="flex min-h-[56px] w-full items-center gap-3 rounded-[var(--tm-radius-control-compact)] px-3 text-left text-[14px] font-semibold text-[var(--tm-text-primary)] active:bg-[var(--tm-bg-surface-soft)]"><Eye className="h-5 w-5 text-[var(--tm-action-icon-neutral)]" />学生卡片展示</button>
        </div>
      </MobileBottomSheet>

      <MobileBottomSheet
        open={showCardSettings}
        title="学生卡片展示"
        contentInset="none"
        header={<MobileSunlitSheetHeader title="学生卡片展示" onClose={() => setShowCardSettings(false)} />}
        onClose={() => setShowCardSettings(false)}
        sheetClassName="tm-gold-sheet"
        showHandle={false}
      >
        <div className="tm-gold-sheet-body space-y-[var(--tm-layout-card-gap)] pb-4">
          <CardLevelDisplaySettings
            showLevel={effectiveDisplaySettings.showLevel}
            levelForm={displaySettings.levelForm}
            allowLevelIcons={showUnreleasedStudentCardDisplay}
            onChange={settings => setDisplaySettings(current => ({ ...current, ...settings }))}
          />
          <StudentIdentityDisplaySettings
            settings={displaySettings}
            onChange={settings => setDisplaySettings(current => ({ ...current, ...settings }))}
          />
          {showUnreleasedStudentCardDisplay && (
            <CardEvaluationDisplaySettings
              settings={displaySettings}
              onChange={settings => setDisplaySettings(current => ({ ...current, ...settings }))}
            />
          )}
        </div>
      </MobileBottomSheet>

    </div>
  );
};

export default StudentTeamDetailView;
