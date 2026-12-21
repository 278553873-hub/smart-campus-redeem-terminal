import React, { useEffect, useMemo, useState } from 'react';
import type { ClassInfo, Student } from '../types';
import { getTeacherClassDisplayName, type TeacherSpaceOption } from '../domain/teacherSpaceAccess';
import { getTermReportCover } from '../assets/termReportCovers';
import MobileSunlitDatePickerSheet from '../components/ui/MobileSunlitDatePickerSheet';
import {
  ReportCategory,
  ReportCoverCard,
  ReportDimensionListCard,
  ReportInsightListCard,
  ReportLetterCard,
  ReportMatrixCard,
  ReportNumberedListCard,
  ReportParentVisibilityBar,
  ReportQuoteGridCard,
  ReportStudentSwitcherBar,
  StudentReportExportSheet,
  StudentReportShell,
  type ReportStudentSwitcherProps,
} from '../components/student-report';
import {
  COMPANION_FRAME_PREFIX,
  COMPANION_FRAME_SUFFIX,
  FIVE_EDUCATION_FIELDS,
  formatImagingDateZh,
  formatLightChoice,
  formatLightChoiceList,
  formatObservationJudgment,
  getObservationDimensionMeta,
  TEMPERAMENT_JUDGMENT_OPTIONS,
  THREE_CAPABILITY_FIELDS,
  type InitialPortraitContent,
  type InitialPortraitDocument,
} from '../domain/studentInitialPortrait';
import { buildStudentInitialPortraitDocument } from '../data/studentInitialImagingReport';
import {
  loadStudentInitialPortrait,
  saveStudentInitialPortrait,
} from '../services/studentInitialPortraitStore';
import type {
  StudentReportExportCandidate,
  StudentReportLongImagePayload,
} from '../utils/studentReportLongImageExport';
import InitialPortraitEditorSheet, {
  type InitialPortraitEditTarget,
} from '../components/initial-portrait/InitialPortraitEditorSheet';

interface StudentInitialImagingReportViewProps {
  spaceId: string;
  studentId: string;
  student?: Student;
  classInfo?: ClassInfo;
  currentSpace?: TeacherSpaceOption;
  classStudents?: ReadonlyArray<StudentReportExportCandidate>;
  studentSwitcher?: Omit<ReportStudentSwitcherProps, 'studentName'>;
  onBack: () => void;
}

const TEMPERAMENT_OPTION_LABELS = TEMPERAMENT_JUDGMENT_OPTIONS.map(item => item.value);

const StudentInitialImagingReportView: React.FC<StudentInitialImagingReportViewProps> = ({
  spaceId,
  studentId,
  student,
  classInfo,
  currentSpace,
  classStudents,
  studentSwitcher,
  onBack,
}) => {
  const displayClassName = useMemo(() => {
    if (classInfo && currentSpace) return getTeacherClassDisplayName(classInfo, currentSpace);
    return classInfo?.name || student?.class || '2026级3班';
  }, [classInfo, currentSpace, student?.class]);

  const schoolName = currentSpace?.type === 'school' ? currentSpace.title : '四川大学附属实验小学分校';

  const baseDocument = useMemo(
    () => buildStudentInitialPortraitDocument({
      spaceId,
      schoolName,
      student,
      studentId,
      className: displayClassName,
    }),
    [spaceId, schoolName, student, studentId, displayClassName],
  );

  const [doc, setDoc] = useState<InitialPortraitDocument>(() => loadStudentInitialPortrait(baseDocument));
  const [editTarget, setEditTarget] = useState<InitialPortraitEditTarget | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    setDoc(loadStudentInitialPortrait(baseDocument));
    setEditTarget(null);
    setDatePickerOpen(false);
  }, [baseDocument]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const coverIllustration = useMemo(
    () => getTermReportCover({ gender: doc.meta.gender, grade: '一年级' }),
    [doc.meta.gender],
  );

  const { currentContent, meta } = doc;

  const handleSaveContent = (nextContent: InitialPortraitContent, message = '修改已保存') => {
    const saved = saveStudentInitialPortrait(doc, doc.meta.imagingDate, nextContent);
    setDoc(saved);
    setToastMessage(message);
  };

  const handleConfirmDate = (nextDate: string) => {
    try {
      const saved = saveStudentInitialPortrait(doc, nextDate, doc.currentContent);
      setDoc(saved);
      setToastMessage('已更新成像日期');
    } catch (cause) {
      setToastMessage(cause instanceof Error ? cause.message : '日期保存失败');
    }
  };

  const buildExportLongImagePayload = (targetStudent: {
    id: string;
    name: string;
  }): StudentReportLongImagePayload => {
    const targetDoc =
      targetStudent.id === studentId
        ? doc
        : loadStudentInitialPortrait(
            buildStudentInitialPortraitDocument({
              spaceId,
              schoolName,
              studentId: targetStudent.id,
              student: { id: targetStudent.id, name: targetStudent.name } as Student,
              className: displayClassName,
            }),
          );
    const content = targetDoc.currentContent;
    const summaryLines = [
      content.message.summary || '记录孩子入学初期的发展底色与成长起点。',
      content.message.companionStartPoint
        ? `${COMPANION_FRAME_PREFIX}${content.message.companionStartPoint}${COMPANION_FRAME_SUFFIX}`
        : '',
    ].filter(Boolean);
    const fiveEdLines = FIVE_EDUCATION_FIELDS.map((field) => {
      const val = content.fiveEducations[field.key];
      return `${field.label}：${val || '持续观察中'}`;
    });
    const capabilityLines = THREE_CAPABILITY_FIELDS.map((field) => {
      const val = content.threeCapabilities[field.key];
      return `${field.label}：${val || '稳步适应中'}`;
    });
    return {
      kind: 'imaging',
      reportTitle: targetDoc.meta.coverTitle || '初成像',
      subtitle: targetDoc.meta.sourcesLabel || '入学初期综合观察画像',
      schoolName: targetDoc.meta.schoolName || schoolName,
      className: targetDoc.meta.className || displayClassName,
      studentName: targetStudent.name,
      generatedDate: targetDoc.meta.imagingDate,
      sections: [
        { title: '初成像寄语', lines: summaryLines },
        { title: '五育发展初印象', lines: fiveEdLines },
        { title: '三大核心能力起步', lines: capabilityLines },
      ],
    };
  };

  return (
    <StudentReportShell
      title={meta.coverTitle}
      onBack={onBack}
      subHeader={studentSwitcher ? (
        <ReportStudentSwitcherBar
          studentName={meta.studentName}
          currentIndex={studentSwitcher.currentIndex}
          totalCount={studentSwitcher.totalCount}
          onPrev={studentSwitcher.onPrev}
          onNext={studentSwitcher.onNext}
        />
      ) : undefined}
      bottomBar={(
        <ReportParentVisibilityBar
          spaceId={spaceId}
          studentId={studentId}
          studentName={meta.studentName}
          reportId={doc.reportId}
          reportTitle="初成像"
          kind="imaging"
          generatedAt={meta.imagingDate}
          onExport={() => setExportSheetOpen(true)}
          onToast={setToastMessage}
        />
      )}
      toastMessage={toastMessage}
      dataAttribute={{ 'data-student-initial-imaging-report': '' }}
    >
      {/* 封面卡 */}
      <ReportCoverCard
        motto={meta.motto}
        schoolName={meta.schoolName}
        title={meta.coverTitle}
        subtitle={meta.sourcesLabel}
        artworkSrc={coverIllustration.src}
        gender={meta.gender}
        studentName={meta.studentName}
        classLabel={meta.className}
        dateText={`成像日期：${formatImagingDateZh(meta.imagingDate)}`}
        onEdit={() => setDatePickerOpen(true)}
      />

      {/* 分类：一、基础信息汇总 → 5 张独立维度卡片，各自专注编辑 */}
      <ReportCategory title="一、基础信息汇总">
        <ReportMatrixCard
          groups={currentContent.observations.map((obs, index) => {
            const dimMeta = getObservationDimensionMeta(obs.dimensionKey);
            return {
              key: obs.dimensionKey,
              dimensionTitle: dimMeta.label,
              onEdit: () => setEditTarget({ kind: 'observation', index }),
              rows: [
                { label: '家长问卷', value: obs.parent },
                { label: '学生访谈', value: obs.child },
                { label: '教师观察', value: obs.teacher },
              ],
              conclusionLabel: '初步判断',
              ...(obs.dimensionKey === 'temperament'
                ? {
                    conclusionOptions: {
                      options: TEMPERAMENT_OPTION_LABELS,
                      selected: obs.temperamentJudgment,
                    },
                  }
                : {
                    conclusionText: formatObservationJudgment(obs),
                  }),
            };
          })}
        />
      </ReportCategory>

      {/* 分类：二、成像卡 → 3 张独立引语卡片，各自专注编辑 */}
      <ReportCategory title="二、成像卡">
        <ReportQuoteGridCard
          groups={[
            {
              key: 'parent',
              title: '家长说……',
              tone: 'sky',
              onEdit: () => setEditTarget({ kind: 'voiceSource', source: 'parent' }),
              items: currentContent.voices.parent.map(text => ({ text })),
            },
            {
              key: 'child',
              title: '孩子说……',
              tone: 'gold',
              onEdit: () => setEditTarget({ kind: 'voiceSource', source: 'child' }),
              items: currentContent.voices.child.map(text => ({ text })),
            },
            {
              key: 'teacher',
              title: '老师看到了……',
              tone: 'teal',
              onEdit: () => setEditTarget({ kind: 'voiceSource', source: 'teacher' }),
              items: currentContent.voices.teacher.map(entry => ({
                context: entry.context,
                text: entry.quote,
              })),
            },
          ]}
        />
      </ReportCategory>

      {/* 分类：五育初印象 → 1 张五育条目卡 */}
      <ReportCategory title="五育初印象">
        <ReportDimensionListCard
          editAriaLabel="编辑五育初印象"
          onEdit={() => setEditTarget({ kind: 'fiveEducations' })}
          items={FIVE_EDUCATION_FIELDS.map(field => ({
            key: field.key,
            label: field.badge,
            subtitle: `（${field.subtitle}）`,
            body: currentContent.fiveEducations[field.key],
          }))}
        />
      </ReportCategory>

      {/* 分类：三力小萌芽 → 1 张三力条目卡 */}
      <ReportCategory title="三力小萌芽">
        <ReportDimensionListCard
          editAriaLabel="编辑三力小萌芽"
          onEdit={() => setEditTarget({ kind: 'threeCapabilities' })}
          items={THREE_CAPABILITY_FIELDS.map(field => ({
            key: field.key,
            label: field.label,
            body: currentContent.threeCapabilities[field.key],
          }))}
        />
      </ReportCategory>

      {/* 分类：光芒图初始方向 → 2 张独立卡片（方向卡 + 交汇建议卡） */}
      <ReportCategory title="光芒图初始方向">
        <ReportInsightListCard
          onEditFields={() => setEditTarget({ kind: 'lightChoices' })}
          onEditCallout={() => setEditTarget({ kind: 'lightSynthesis' })}
          fields={[
            {
              key: 'childWant',
              label: '孩子自己最想要的超能力：',
              value: formatLightChoice(currentContent.lightDirection.childWant),
            },
            {
              key: 'childStrong',
              label: '孩子觉得自己最厉害的超能力：',
              value: formatLightChoice(currentContent.lightDirection.childStrong),
            },
            {
              key: 'parentPriority',
              label: '家长最希望优先发展的方向：',
              value: formatLightChoiceList(currentContent.lightDirection.parentPriority),
            },
            {
              key: 'teacherTendency',
              label: '教师观察到的兴趣显性倾向：',
              value: formatLightChoice(currentContent.lightDirection.teacherTendency),
            },
          ]}
          calloutTitle="交汇建议（核心光芒可能方向）："
          calloutBody={currentContent.lightDirection.synthesis}
          calloutFootnote="（此为“待验证的假设”，而非定论。）"
        />
      </ReportCategory>

      {/* 分类：需要留意的“待观察区” → 独立编号要点卡片，支持新增与删除 */}
      <ReportCategory
        title="需要留意的“待观察区”"
        description="三方信息不一致、或只有一方提到、或教师还不确定的地方。此为教育敏感区，需后续跟进，但不做负面定性。"
      >
        <ReportNumberedListCard
          items={currentContent.watchList}
          onEditItem={index => setEditTarget({ kind: 'watchItem', index })}
          onAddItem={currentContent.watchList.length < 6 ? () => setEditTarget({ kind: 'watchCreate' }) : undefined}
          addLabel="新增待观察卡片"
        />
      </ReportCategory>

      {/* 分类：成像寄语（给老师自己的一句话提醒） → 1 张暖金信笺卡 */}
      <ReportCategory title="成像寄语（给老师自己的一句话提醒）">
        <ReportLetterCard
          editAriaLabel="编辑成像寄语"
          onEdit={() => setEditTarget({ kind: 'message' })}
          blocks={[
            {
              kind: 'numberedBlanks',
              prompt: '这个孩子最让我印象深刻的三个特质是：',
              items: currentContent.message.traits,
            },
            {
              kind: 'underlineParagraph',
              prompt: '他/她来到我们面前时，最需要被理解的是：',
              value: currentContent.message.mostNeedToBeUnderstood,
            },
            {
              kind: 'framedSentence',
              prefix: COMPANION_FRAME_PREFIX,
              value: currentContent.message.companionStartPoint,
              suffix: COMPANION_FRAME_SUFFIX,
            },
          ]}
        />
      </ReportCategory>

      {/* 单卡片专注编辑底部弹层 */}
      <InitialPortraitEditorSheet
        target={editTarget}
        currentContent={doc.currentContent}
        onSave={handleSaveContent}
        onClose={() => setEditTarget(null)}
      />

      {/* 封面成像日期选择器（晨光晴金公共日历弹层） */}
      <MobileSunlitDatePickerSheet
        open={datePickerOpen}
        mode="single"
        title="成像日期"
        value={meta.imagingDate}
        onConfirm={handleConfirmDate}
        onClose={() => setDatePickerOpen(false)}
      />

      {/* 通用学生报告长图导出弹窗 */}
      <StudentReportExportSheet
        open={exportSheetOpen}
        reportTitle={meta.coverTitle || '初成像'}
        currentStudent={{ id: studentId, name: meta.studentName }}
        classStudents={classStudents}
        buildStudentPayload={buildExportLongImagePayload}
        onClose={() => setExportSheetOpen(false)}
        onToast={setToastMessage}
      />
    </StudentReportShell>
  );
};

export default StudentInitialImagingReportView;
