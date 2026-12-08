import { GROWTH_COIN_FLOW_LABELS, GROWTH_COIN_INCOME_CATEGORIES, GROWTH_COIN_EXPENSE_CATEGORIES, getGrowthCoinFlowDetail, getGrowthCoinFlowStatus, toGrowthCoinIncomeFlow, toGrowthCoinExpenseFlow, type GrowthCoinFlowCategory } from '../../shared/growthCoinFlow';
import { GrowthCoinIcon, useGrowthCoinTerms } from '../../components/GrowthCoinBranding';
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, Clock, Eraser, Landmark, RotateCcw, ShoppingBag, Sparkles, TrendingUp } from 'lucide-react';
import { ASSETS } from '../assets/images';
import CompactSegmentedControl from '../components/ui/CompactSegmentedControl';
import MobileEmptyState from '../components/ui/MobileEmptyState';
import TextSelectionControl from '../components/ui/TextSelectionControl';
import { CampusCoinDetail, Student } from '../types';
import { phoneText } from '../styles/teacherMobileTokens';
import { formatCoinAmount } from '../utils/coinFormat';
import { formatCampusCoinFlowTime } from '../domain/campusCoinFlow';

interface StudentCoinDetailViewProps {
  student: Student;
  coinDetail: CampusCoinDetail;
  onBack: () => void;
}

type FlowFilter = 'income' | 'expense';
type FlowCategory = 'all' | GrowthCoinFlowCategory;

interface CoinFlowItem {
  id: string;
  categoryLabel: string;
  detail: string;
  amount: number;
  time: string;
  type: 'income' | 'expense';
  category: FlowCategory;
  status?: string;
}

const categoryLabels: Record<FlowCategory, string> = { all: '全部', ...GROWTH_COIN_FLOW_LABELS };

const flowFilterOptions: Array<{ value: FlowFilter; label: string }> = [
  { value: 'income', label: '收入' },
  { value: 'expense', label: '支出' },
];

const categoryOptionsByFilter: Record<FlowFilter, FlowCategory[]> = {
  income: ['all', ...GROWTH_COIN_INCOME_CATEGORIES],
  expense: ['all', ...GROWTH_COIN_EXPENSE_CATEGORIES],
};

const getFlowIcon = (category: FlowCategory, type: FlowFilter) => {
  const toneClass = type === 'income' ? 'text-[var(--tm-brand-reward)]' : 'text-[var(--tm-brand-primary-strong)]';
  switch (category) {
    case 'vending_exchange':
    case 'class_exchange':
      return <ShoppingBag className={`h-[18px] w-[18px] ${toneClass}`} />;
    case 'manual_clear':
      return <Eraser className={`h-[18px] w-[18px] ${toneClass}`} />;
    case 'award_recovery':
    case 'exchange_refund':
      return <RotateCcw className={`h-[18px] w-[18px] ${toneClass}`} />;
    case 'growth_award':
      return <TrendingUp className={`h-[18px] w-[18px] ${toneClass}`} />;
    case 'class_reward':
      return <Sparkles className={`h-[18px] w-[18px] ${toneClass}`} />;
    case 'bank_interest':
      return <Landmark className={`h-[18px] w-[18px] ${toneClass}`} />;
    default:
      return <Clock className={`h-[18px] w-[18px] ${toneClass}`} />;
  }
};

const formatMonthLabel = (monthKey: string) => {
  const [year, month] = monthKey.split('-');
  return `${year}年${Number(month)}月`;
};

const StudentCoinDetailView: React.FC<StudentCoinDetailViewProps> = ({ student, coinDetail, onBack }) => {
  const GROWTH_COIN_TERMS = useGrowthCoinTerms();
  const { issueRecords, consumeRecords, settlementEstimate } = coinDetail;
  const [activeFilter, setActiveFilter] = useState<FlowFilter>('income');
  const [activeYear, setActiveYear] = useState<string>(() => {
    // 默认落在有流水的最新年份；没有流水时才回到当前年份，避免默认筛出空列表。
    const recordYears = [...issueRecords, ...consumeRecords]
      .map(record => Number(String(record.time).slice(0, 4)))
      .filter(Number.isFinite);
    return recordYears.length > 0 ? String(Math.max(...recordYears)) : String(new Date().getFullYear());
  });
  const [activeCategory, setActiveCategory] = useState<FlowCategory>('all');

  const flowItems = useMemo<CoinFlowItem[]>(() => {
    const records = [...issueRecords.map(toGrowthCoinIncomeFlow), ...consumeRecords.map(toGrowthCoinExpenseFlow)];
    return records.map(record => ({
      id: record.id,
      categoryLabel: record.vendingRecharged ? '货柜兑换补扣' : categoryLabels[record.category],
      detail: getGrowthCoinFlowDetail(record, { coinName: GROWTH_COIN_TERMS.name }),
      amount: record.amount,
      time: record.date,
      type: record.type,
      category: record.category,
      status: getGrowthCoinFlowStatus(record, records),
    })).sort((a, b) => b.time.localeCompare(a.time));
  }, [consumeRecords, issueRecords, GROWTH_COIN_TERMS.name]);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const recordYears = flowItems.map(item => Number(item.time.slice(0, 4))).filter(Number.isFinite);
    const latestYear = Math.max(currentYear, ...recordYears);
    const recentYears = Array.from({ length: 3 }, (_, index) => String(latestYear - index));
    return Array.from(new Set([
      ...recordYears.map(String),
      ...recentYears,
    ])).sort((a, b) => b.localeCompare(a));
  }, [flowItems]);

  useEffect(() => {
    if (!yearOptions.includes(activeYear)) setActiveYear(yearOptions[0]);
  }, [activeYear, yearOptions]);

  const categoryOptions = categoryOptionsByFilter[activeFilter];
  const isWeeklySettlement = settlementEstimate.period === 'weekly';
  const estimateTitle = isWeeklySettlement ? '本周预计可得' : '本月预计可得';

  const filteredFlowItems = useMemo(() => flowItems.filter(item => (
    item.type === activeFilter
    && (activeCategory === 'all' || item.category === activeCategory)
    && item.time.startsWith(activeYear)
  )), [activeCategory, activeFilter, activeYear, flowItems]);

  const groupedFlowItems = useMemo(() => filteredFlowItems.reduce<Array<{ month: string; items: CoinFlowItem[] }>>((groups, item) => {
    const month = item.time.slice(0, 7);
    const currentGroup = groups[groups.length - 1];
    if (currentGroup?.month === month) currentGroup.items.push(item);
    else groups.push({ month, items: [item] });
    return groups;
  }, []), [filteredFlowItems]);

  const selectFilter = (filter: FlowFilter) => {
    setActiveFilter(filter);
    setActiveCategory('all');
  };

  return (
    <div className="relative h-full min-h-0 overflow-hidden bg-transparent font-sans">
      <div className="flex h-full min-h-0 flex-col">
        <header className="relative flex h-[var(--tm-size-touch)] shrink-0 items-center bg-[var(--tm-page-plain-header-bg)] pl-[var(--tm-space-4)] [padding-right:max(var(--tm-space-4),var(--mini-program-capsule-right-inset,0px))]">
          <button type="button" onClick={onBack} className="-ml-[var(--tm-space-2)] flex h-[var(--tm-size-touch)] w-[var(--tm-size-touch)] items-center justify-center rounded-full text-[var(--tm-text-secondary)] transition-[transform,background-color] [transition-duration:var(--tm-duration-fast)] ease-out active:scale-[0.96] active:bg-[var(--tm-bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-focus-ring)] motion-reduce:transition-none motion-reduce:active:scale-100" aria-label="返回学生详情">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h1 className={`${phoneText.navTitle} pointer-events-none absolute inset-x-[calc(var(--tm-size-touch)+var(--tm-space-4))] truncate text-center text-[var(--tm-text-primary)]`}>校园币明细</h1>
        </header>

        <section className="min-h-0 flex-1 overflow-y-auto bg-[var(--tm-page-plain-content-bg)] px-[var(--tm-space-4)] pb-[var(--tm-space-8)] no-scrollbar" aria-label={`${student.name}的${GROWTH_COIN_TERMS.name}收支记录`}>
          <section className="pt-[var(--tm-space-4)]" aria-labelledby="coin-overview-title">
            <div className="overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] [box-shadow:var(--tm-shadow-card)]">
              <h2 id="coin-overview-title" className="flex min-h-[var(--tm-size-touch)] items-center gap-[var(--tm-space-2)] px-[var(--tm-space-4)] text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">
                <GrowthCoinIcon className="h-6 w-6 shrink-0" alt="" />
                {GROWTH_COIN_TERMS.name}
              </h2>
              <section className="flex min-h-[var(--tm-size-touch)] items-center gap-[var(--tm-space-3)] px-[var(--tm-space-4)]" aria-label={`${GROWTH_COIN_TERMS.name}资产`}>
                <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] items-center gap-[var(--tm-space-3)] text-[length:var(--tm-font-size-body)]">
                  <div className="flex min-w-0 items-baseline gap-[var(--tm-space-2)]">
                    <span className="shrink-0 text-[var(--tm-text-secondary)]">{GROWTH_COIN_TERMS.available}</span>
                    <span className="tm-numeral min-w-0 truncate text-[length:var(--tm-font-size-card-title)] font-semibold tabular-nums text-[var(--tm-text-primary)]">{formatCoinAmount(coinDetail.balance)}</span>
                  </div>
                  <span className="h-3 w-px bg-[var(--tm-border-subtle)]" aria-hidden="true" />
                  <div className="flex min-w-0 items-baseline gap-[var(--tm-space-2)]">
                    <span className="shrink-0 text-[var(--tm-text-secondary)]">{GROWTH_COIN_TERMS.saved}</span>
                    <span className="tm-numeral min-w-0 truncate text-[length:var(--tm-font-size-card-title)] font-semibold tabular-nums text-[var(--tm-text-primary)]">{formatCoinAmount(coinDetail.bankDeposit)}</span>
                  </div>
                </div>
              </section>

              <section
                className="bg-[var(--tm-brand-reward-soft)] px-[var(--tm-space-4)]"
                aria-label={settlementEstimate.enabled && settlementEstimate.scoreRuleSummary ? settlementEstimate.scoreRuleSummary : settlementEstimate.enabled
                  ? (settlementEstimate.eligible
                    ? `${estimateTitle}${formatCoinAmount(settlementEstimate.estimatedTotal)}${GROWTH_COIN_TERMS.name}`
                    : `本周期评价次数不足，达到${settlementEstimate.minimumEvaluationCount}次后发放`)
                  : '学校暂未开启自动发放'}
              >
                {settlementEstimate.enabled && settlementEstimate.scoreRuleSummary ? (
                  <p className="py-[var(--tm-space-3)] text-[length:var(--tm-font-size-body)] font-medium leading-6 text-[var(--tm-text-secondary)]">
                    {settlementEstimate.scoreRuleSummary}
                  </p>
                ) : settlementEstimate.enabled && settlementEstimate.eligible ? (
                  <div className="flex min-h-[var(--tm-size-touch)] items-center justify-between gap-[var(--tm-space-3)]">
                    <div className="flex min-w-0 items-baseline gap-[var(--tm-space-2)]">
                      <span className="shrink-0 text-[length:var(--tm-font-size-compact)] font-medium text-[var(--tm-text-secondary)]">{estimateTitle}</span>
                      <strong className="tm-numeral truncate text-[length:var(--tm-font-size-body)] font-semibold leading-none tabular-nums text-[var(--tm-text-primary)]">
                        {formatCoinAmount(settlementEstimate.estimatedTotal)}
                      </strong>
                    </div>
                    <p className="shrink-0 text-right text-[length:var(--tm-font-size-meta)] font-medium leading-4 text-[var(--tm-text-secondary)]">
                      阳光保底 <strong className="font-semibold tabular-nums text-[var(--tm-text-secondary)]">{formatCoinAmount(settlementEstimate.sunshineReward)}</strong>
                      <span className="px-[var(--tm-space-1)] text-[var(--tm-brand-reward)]" aria-hidden="true">+</span>
                      排名奖励 <strong className="font-semibold tabular-nums text-[var(--tm-text-secondary)]">{formatCoinAmount(settlementEstimate.rankingReward)}</strong>
                    </p>
                  </div>
                ) : settlementEstimate.enabled ? (
                  <div className="flex min-h-[var(--tm-size-touch)] items-center gap-[var(--tm-space-3)]">
                    <Clock className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                    <span className="text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-secondary)]">
                      本周期已评价{settlementEstimate.periodEvaluationCount}次，达到{settlementEstimate.minimumEvaluationCount}次后发放
                    </span>
                  </div>
                ) : (
                  <div className="flex min-h-[var(--tm-size-touch)] items-center gap-[var(--tm-space-3)]">
                    <Clock className="h-4 w-4 shrink-0 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                    <span className="text-[length:var(--tm-font-size-body)] font-medium text-[var(--tm-text-secondary)]">学校暂未开启自动发放</span>
                  </div>
                )}
              </section>
            </div>
          </section>

          <section className="mt-[var(--tm-layout-card-gap)]" aria-labelledby="coin-flow-title">
            <div className="overflow-hidden rounded-[var(--tm-radius-card-compact)] bg-[var(--tm-bg-surface)] p-[var(--tm-space-2)] pb-[var(--tm-space-4)] [box-shadow:var(--tm-shadow-card)]">
              <div className="flex min-h-[var(--tm-size-touch)] items-center justify-between px-[var(--tm-space-2)]">
                <h2 id="coin-flow-title" className="text-[length:var(--tm-font-size-card-title)] font-semibold text-[var(--tm-text-primary)]">收支明细</h2>
                <label className="relative shrink-0">
                  <select
                    value={activeYear}
                    onChange={event => setActiveYear(event.target.value)}
                    aria-label="筛选流水年份"
                    className="h-[var(--tm-size-touch)] appearance-none rounded-[var(--tm-radius-control-compact)] border border-[var(--tm-filter-border)] bg-[var(--tm-filter-bg)] pl-[var(--tm-space-3)] pr-9 text-[length:var(--tm-font-size-body)] font-semibold text-[var(--tm-text-secondary)] [box-shadow:var(--tm-filter-shadow)] [outline:var(--tm-filter-focus-outline)] focus-visible:bg-[var(--tm-filter-focus-bg)]"
                  >
                    {yearOptions.map(year => <option key={year} value={year}>{year}年</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tm-text-tertiary)]" aria-hidden="true" />
                </label>
              </div>

              <CompactSegmentedControl
                shape="subtle"
                motion="sliding"
                value={activeFilter}
                items={flowFilterOptions}
                onChange={selectFilter}
                ariaLabel="按收支类型筛选"
                semantics="group"
                className="mt-[var(--tm-space-1)]"
              />

              <TextSelectionControl
                value={activeCategory}
                items={categoryOptions.map(category => ({ value: category, label: categoryLabels[category] }))}
                onChange={setActiveCategory}
                ariaLabel={`${activeFilter === 'income' ? '收入' : '支出'}分类筛选`}
                semantics="group"
                inactiveTone="primary"
                className="mt-[var(--tm-space-1)]"
              />

              {groupedFlowItems.length === 0 ? (
                <div className="flex min-h-72 flex-col items-center justify-center">
                  <MobileEmptyState
                    imageSrc={ASSETS.DEFAULT_STATE.MAGNIFIER}
                    title="暂无符合条件的流水记录"
                  />
                </div>
              ) : (
                <div className="mt-[var(--tm-space-3)] space-y-[var(--tm-space-4)] px-[var(--tm-space-2)]">
                  {groupedFlowItems.map(group => (
                    <section key={group.month}>
                      <h2 className="mb-[var(--tm-space-2)] px-[var(--tm-space-1)] text-[length:var(--tm-font-size-compact)] font-semibold text-[var(--tm-text-secondary)]">{formatMonthLabel(group.month)}</h2>
                      <div className="divide-y divide-[var(--tm-border-subtle)]">
                        {group.items.map(item => (
                          <div key={item.id} className="flex min-h-[92px] items-start gap-[var(--tm-space-3)] py-[var(--tm-space-3)]">
                            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--tm-radius-control-compact)] ${item.type === 'income' ? 'bg-[var(--tm-brand-reward-soft)]' : 'bg-[var(--tm-brand-primary-soft)]'}`}>
                              {getFlowIcon(item.category, item.type)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-[var(--tm-space-1)]">
                                <h3 className="text-[length:var(--tm-font-size-card-title)] font-semibold leading-5 text-[var(--tm-text-primary)]">{item.categoryLabel}</h3>
                                {item.status && <span className="rounded-[var(--tm-radius-control-compact)] bg-[var(--tm-bg-surface-soft)] px-[var(--tm-space-1)] text-[length:var(--tm-font-size-meta)] font-medium leading-5 text-[var(--tm-text-secondary)]">{item.status}</span>}
                              </div>
                              <p className="mt-[var(--tm-space-1)] break-words text-[length:var(--tm-font-size-compact)] font-medium leading-5 text-[var(--tm-text-secondary)]">{item.detail}</p>
                              <time dateTime={item.time} className="mt-[var(--tm-space-1)] block text-[length:var(--tm-font-size-meta)] font-medium leading-4 tabular-nums text-[var(--tm-text-tertiary)]">
                                {formatCampusCoinFlowTime(item.time)}
                              </time>
                            </div>
                            <span className="tm-numeral shrink-0 pt-[var(--tm-space-1)] text-[length:var(--tm-font-size-card-title)] font-semibold leading-none tabular-nums text-[var(--tm-text-primary)]">
                              {item.type === 'income' ? '+' : '-'}{formatCoinAmount(item.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </section>
        </section>
      </div>
    </div>
  );
};

export default StudentCoinDetailView;
