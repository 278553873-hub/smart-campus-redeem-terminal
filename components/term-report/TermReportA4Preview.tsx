import React, { useMemo, useState } from 'react';
import {
  getA4SlotMeta,
  planTermReportA4Pages,
  TERM_REPORT_A4_TYPOGRAPHY,
  type A4PlannedBlock,
  type A4PlanInputSection,
} from '../../shared/termReportA4Layout';
import type { TermReportCategoryId } from '../../shared/termReportStructure';

export interface TermReportA4PreviewProps {
  sections: readonly A4PlanInputSection[];
  categoryOrder?: readonly TermReportCategoryId[] | null;
  categoryTitles?: Partial<Record<TermReportCategoryId, string>>;
  schoolName?: string;
  studentName?: string;
  classLabel?: string;
  /** 是否开启了「含学科明细报告」能力（开启时允许用户在预览中勾选查看学科明细附页） */
  supportsSubjectDetail?: boolean;
  /** 默认是否勾选包含学科明细报告 */
  defaultIncludeSubjectDetail?: boolean;
  /** 紧凑模式（用于较窄预览容器） */
  compact?: boolean;
}

const DEMO_SUBJECT_SETS: Readonly<Record<'6' | '10', readonly string[]>> = {
  '6': ['语文', '数学', '英语', '体育与健康', '道德与法治', '科学'],
  '10': ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '道德与法治', '体育与健康'],
};

const DEMO_SCORES = [
  { subject: '语文', grade: '优' },
  { subject: '数学', grade: '优' },
  { subject: '英语', grade: '优' },
  { subject: '体育与健康', grade: '良+' },
  { subject: '道德与法治', grade: '优' },
  { subject: '科学', grade: '优' },
  { subject: '物理', grade: '优' },
  { subject: '化学', grade: '良+' },
  { subject: '历史', grade: '优' },
  { subject: '地理', grade: '优' },
];

const renderBlockSampleBody = (block: A4PlannedBlock, subjectCount: number) => {
  if (block.kind === 'subjectDetail') {
    return (
      <div className="flex flex-1 flex-col justify-between gap-2 text-[10.5px] leading-[1.6] text-[#4E5969]">
        <div className="flex items-center justify-between rounded bg-[#F7F9FB] px-2.5 py-1.5 text-[10px]">
          <span className="font-semibold text-[#1D2129]">{block.subjectName} · 学期综合等级</span>
          <span className="rounded-full bg-[#FFF5C8] px-2 py-0.5 font-semibold text-[#4A2B04]">优</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-[9.5px]">
          {['课堂参与 · 9/10', '作业质量 · 19/20', '思维拓展 · 9/10'].map(metric => (
            <div key={metric} className="rounded border border-[#EAEFF5] bg-white px-2 py-1 text-center text-[#4E5969]">
              {metric}
            </div>
          ))}
        </div>
        <p className="m-0 text-[10.5px] leading-[1.6] text-[#262D34]">
          本学期在{block.subjectName}学习中态度踏实、基础扎实，课堂善于倾听与表达；建议新学期继续保持自主思考习惯，结合生活场景多做迁移练习。
        </p>
      </div>
    );
  }

  switch (block.id) {
    case 'fiveEducationRadar':
      return (
        <div className="grid flex-1 grid-cols-[118px_1fr] items-center gap-3">
          <div className="flex h-[96px] items-center justify-center rounded-lg border border-dashed border-[#D6E0EB] bg-[#F7F9FB] text-[10px] font-medium text-[#646E7A]">
            五育矢量图表
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[10px] leading-[1.45] text-[#4E5969]">
            {[
              ['德育', '96'],
              ['智育', '88'],
              ['体育', '84'],
              ['美育', '90'],
              ['劳育', '92'],
            ].map(([label, score]) => (
              <div key={label} className="flex items-center justify-between rounded bg-[#F7F9FB] px-2 py-1">
                <span>{label}</span>
                <strong className="text-[#1D2129]">{score}</strong>
              </div>
            ))}
          </div>
        </div>
      );

    case 'subjectGradeDistribution': {
      const visibleScores = DEMO_SCORES.slice(0, subjectCount);
      return (
        <div className="flex flex-1 flex-col justify-center">
          <div className={`grid gap-1.5 text-[10px] ${subjectCount > 6 ? 'grid-cols-5' : 'grid-cols-3'}`}>
            {visibleScores.map(item => (
              <div
                key={item.subject}
                className="flex items-center justify-between rounded border border-[#EAEFF5] bg-[#F7F9FB] px-2 py-1.5"
              >
                <span className="truncate text-[#4E5969]">{item.subject}</span>
                <strong className="ml-1 shrink-0 text-[#1D2129]">{item.grade}</strong>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'highlightMoments':
      return (
        <div className="grid flex-1 grid-cols-2 gap-2.5 text-[10px] leading-[1.55] text-[#4E5969]">
          {[
            '秋季运动会接力赛中坚持冲刺，为班级赢得集体荣誉。',
            '班级读书分享会上大方讲述阅读心得，获得同伴一致掌声。',
            '科学实践课独立完成植物观察日记，记录细致工整。',
            '主动帮助新同学整理课桌与书包，展现温暖同伴情谊。',
          ].map((desc, idx) => (
            <div key={idx} className="flex flex-col gap-1.5 rounded-lg border border-[#EAEFF5] bg-[#FAFBFD] p-2">
              <div className="h-[46px] rounded bg-gradient-to-br from-[#FFF8DC] to-[#EEF5FF]" />
              <p className="m-0 line-clamp-2 text-[#262D34]">{desc}</p>
            </div>
          ))}
        </div>
      );

    case 'parentMessage':
    case 'studentMessage': {
      const isParent = block.id === 'parentMessage';
      return (
        <div className="flex flex-1 flex-col justify-between">
          <div className="flex items-center justify-between text-[9.5px] text-[#86909C]">
            <span>{isParent ? '未填写态示意（宽松手写横线）' : '已填写态示意（语音直接展示文字）'}</span>
          </div>
          {isParent ? (
            <div className="my-1.5 flex flex-1 flex-col justify-between">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-4 border-b border-dashed border-[#D3DCE6]" />
              ))}
              <div className="mt-1 flex justify-end gap-4 text-[9.5px] text-[#86909C]">
                <span>家长签名：____________</span>
                <span>日期：____年__月__日</span>
              </div>
            </div>
          ) : (
            <div className="my-1.5 flex flex-1 flex-col justify-between rounded-lg bg-[#FAFBFD] p-2.5 text-[10.5px] leading-[1.65] text-[#262D34]">
              <p className="m-0">
                这学期我学会了每天自己整理书包，还在朗诵比赛上勇敢地举手发言啦！下学期我想多读几本科普书，跑步也要比现在更快一点。
              </p>
              <div className="space-y-2 pt-2">
                <div className="h-3 border-b border-dashed border-[#E2E8F0]" />
                <div className="flex justify-end text-[9.5px] text-[#86909C]">语音已自动转文字展示 · 不含二维码</div>
              </div>
            </div>
          )}
        </div>
      );
    }

    case 'fiveAbilitiesAnalysis':
      return (
        <div className="grid flex-1 grid-cols-2 gap-1.5 text-[10px] leading-[1.5] text-[#262D34]">
          {['生活力：作息规律、自理有条理', '共情力：善于倾听、乐于助人', '内驱力：专注完成任务不催促', '思辨力：爱追问“为什么”', '创造力：想象细腻、动手能力强'].map(item => (
            <div key={item} className="rounded border border-[#EAEFF5] bg-[#FAFBFD] px-2 py-1">
              {item}
            </div>
          ))}
        </div>
      );

    default:
      return (
        <div className="flex flex-1 flex-col justify-between text-[10.5px] leading-[1.65] text-[#262D34]">
          <p className="m-0">
            这学期你在课堂专注力与同伴协作上都有明显成长，能够主动承担班级小任务，在阅读表达与日常自律方面展现了稳健的向阳姿态。
            {block.slotSize === 'full'
              ? ' 无论是在晨读时的响亮声音，还是小组合作中耐心倾听伙伴想法的模样，都让老师和同学们印象深刻。期待你在新学期继续保持这份好奇与笃定，在更广阔的校园舞台上绽放光芒。'
              : ''}
          </p>
          <div className="flex items-center justify-between pt-1 text-[9.5px] text-[#86909C]">
            <span>统一正文 {TERM_REPORT_A4_TYPOGRAPHY.bodyFontSizePt}pt · 绝不乱缩字号</span>
            <span>安全建议：{getA4SlotMeta(block.slotSize).recommendedChars}</span>
          </div>
        </div>
      );
  }
};

/**
 * 期末报告 A4 固定分页预览组件（运营后台模版预览 & 学校 PC 配置预览共用）：
 * 直观呈现“封面独立整页 + 板块原子装箱绝不跨页 + 家长/学生各占半页 + 学科明细可选附页（每页最多 2 科）”。
 */
const TermReportA4Preview: React.FC<TermReportA4PreviewProps> = ({
  sections,
  categoryOrder,
  categoryTitles,
  schoolName = '四川大学附属实验小学分校',
  studentName = '林小满',
  classLabel = '三年级2班',
  supportsSubjectDetail = false,
  defaultIncludeSubjectDetail = false,
  compact = false,
}) => {
  const [includeSubjectDetail, setIncludeSubjectDetail] = useState(
    Boolean(supportsSubjectDetail && defaultIncludeSubjectDetail),
  );
  const [subjectPreset, setSubjectPreset] = useState<'6' | '10'>('6');

  const effectiveIncludeDetail = supportsSubjectDetail && includeSubjectDetail;
  const subjectNames = DEMO_SUBJECT_SETS[subjectPreset];

  const plan = useMemo(
    () =>
      planTermReportA4Pages({
        sections,
        categoryOrder,
        categoryTitles,
        includeSubjectDetail: effectiveIncludeDetail,
        subjectNames,
      }),
    [sections, categoryOrder, categoryTitles, effectiveIncludeDetail, subjectNames],
  );

  const pageHeightPx = compact ? 420 : 480;
  const pageWidthPx = compact ? 297 : 340;

  return (
    <div className="flex flex-col gap-3">
      {/* 顶部 A4 页数与控制条 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-2 text-[12px] text-[#4E5969]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#1D2129]">
            预计 A4 总计 {plan.totalPageCount} 页
          </span>
          <span className="text-[#86909C]">
            （主报告 {plan.basePageCount} 页
            {effectiveIncludeDetail
              ? ` + 学科明细 ${plan.subjectDetailPageCount} 页，按每页最多 2 科排布`
              : ''}
            ）
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {supportsSubjectDetail && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[#1D2129] select-none">
              <input
                type="checkbox"
                checked={includeSubjectDetail}
                onChange={e => setIncludeSubjectDetail(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#165DFF]"
              />
              包含学科明细报告
            </label>
          )}
          {effectiveIncludeDetail && (
            <div className="inline-flex items-center rounded bg-white p-0.5 border border-[#E5E6EB]">
              {(['6', '10'] as const).map(count => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setSubjectPreset(count)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    subjectPreset === count
                      ? 'bg-[#E8F3FF] text-[#165DFF]'
                      : 'text-[#646E7A] hover:text-[#1D2129]'
                  }`}
                >
                  {count} 科样例
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* A4 分页画廊 */}
      <div className="flex flex-wrap gap-4">
        {plan.pages.map(page => (
          <div
            key={page.pageNumber}
            style={{ width: pageWidthPx, height: pageHeightPx }}
            className="flex shrink-0 flex-col overflow-hidden rounded-md border border-[#DCE3EC] bg-white shadow-[0_6px_18px_rgba(15,23,42,0.06)]"
          >
            {page.kind === 'cover' ? (
              <div className="flex flex-1 flex-col justify-between bg-gradient-to-b from-[#FFFDF2] via-white to-[#FFF7D6] p-5 text-center">
                <div className="text-[11px] font-medium tracking-wide text-[#9E5D00]">{schoolName}</div>
                <div className="space-y-2.5">
                  <div className="mx-auto inline-flex rounded-full bg-[#FFF5C8] px-3 py-0.5 text-[10px] font-semibold text-[#4A2B04]">
                    2026-2027 学年第一学期
                  </div>
                  <h3 className="m-0 text-[18px] font-bold tracking-tight text-[#262D34]">学生综合素质期末报告</h3>
                  <p className="m-0 text-[11px] text-[#646E7A]">A4 出版级固定分页 · 同校同年级页数一致</p>
                </div>
                <div className="space-y-1 rounded-lg border border-[#F2E2A8] bg-white/90 px-3 py-2.5 text-[11px] text-[#262D34]">
                  <div className="font-semibold">{studentName} · {classLabel}</div>
                  <div className="text-[10px] text-[#646E7A]">第 1 / {plan.totalPageCount} 页 · 封面</div>
                </div>
              </div>
            ) : (
              <>
                {/* A4 页眉 */}
                <div className="flex items-center justify-between border-b border-[#EAEFF5] px-4 py-2 text-[9.5px] text-[#86909C]">
                  <span className="truncate">{schoolName} · 期末成长报告</span>
                  <span className="shrink-0">{studentName}（{classLabel}）</span>
                </div>

                {/* A4 版心（6 格标准化纵向容器，每个板块为不可拆分原子块） */}
                <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-3.5">
                  {page.blocks.map(block => {
                    const slotMeta = getA4SlotMeta(block.slotSize);
                    return (
                      <div
                        key={block.id}
                        style={{ flex: `${block.gridUnits} 0 0%` }}
                        className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[#EAEFF5] bg-white p-2.5"
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="h-3 w-[3px] shrink-0 rounded-full bg-[#FFCE26]" />
                            <span className="truncate text-[11.5px] font-bold text-[#1D2129]">{block.title}</span>
                          </div>
                          <span className="shrink-0 rounded bg-[#F3F6FA] px-1.5 py-0.5 text-[9.5px] font-medium text-[#646E7A]">
                            {block.kind === 'subjectDetail' ? '1/2 页 · 2科/页' : slotMeta.shortLabel}
                          </span>
                        </div>
                        {renderBlockSampleBody(block, subjectNames.length)}
                      </div>
                    );
                  })}
                  {/* 若本页不满 6 格，以自然留白承接，绝不强行把下一板块拉上来截断 */}
                  {page.usedGridUnits < 6 && (
                    <div
                      style={{ flex: `${6 - page.usedGridUnits} 0 0%` }}
                      className="flex items-center justify-center rounded-lg border border-dashed border-[#EEF2F6] text-[9.5px] text-[#B8C2CC]"
                    >
                      本页自然留白（下一板块完整顺延至下一页，不跨页截断）
                    </div>
                  )}
                </div>

                {/* A4 页脚 */}
                <div className="flex items-center justify-between border-t border-[#EAEFF5] px-4 py-1.5 text-[9.5px] text-[#86909C]">
                  <span>{page.kind === 'subjectDetail' ? '学科明细独立附页' : '标准正文字号 10.5pt'}</span>
                  <span className="tabular-nums">第 {page.pageNumber} / {plan.totalPageCount} 页</span>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default TermReportA4Preview;
