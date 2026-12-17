import React from 'react';
import { Button } from '@arco-design/web-react';
import { FileText, MessageSquare } from 'lucide-react';
import { getOperationsHomeSummary, type SchoolAuthorizationStatus } from './operationsCustomers';
import { getOperationsTodoSummary, type OperationsTodoStatus } from './operationsTodos';
import { defaultFeedbackStatuses } from './OperationsFeedbackList';
import { defaultTermReportStatuses } from './OperationsTermReportApplications';
import useOperationsCustomers from './useOperationsCustomers';
import useOperationsTodos from './useOperationsTodos';

interface OperationsHomeProps {
  onNavigateFeedback?: (statuses?: OperationsTodoStatus[]) => void;
  onNavigateTermReports?: (statuses?: OperationsTodoStatus[]) => void;
}

const formatPercent = (count: number, total: number) => {
  if (total <= 0) return '0%';
  const raw = (count / total) * 100;
  return `${Number.isInteger(raw) ? raw : raw.toFixed(1)}%`;
};

const OperationsHome: React.FC<OperationsHomeProps> = ({
  onNavigateFeedback,
  onNavigateTermReports,
}) => {
  const { data } = useOperationsCustomers();
  const { todos } = useOperationsTodos();
  const summary = getOperationsHomeSummary(data);
  const todoSummary = getOperationsTodoSummary(todos);

  const schoolMetrics: {
    key: string;
    label: SchoolAuthorizationStatus;
    count: number;
    tone: 'warning' | 'success' | 'neutral';
  }[] = [
    { key: 'pending-start', label: '未开始', count: summary.schools.pendingStart, tone: 'warning' },
    { key: 'active', label: '合作中', count: summary.schools.active, tone: 'success' },
    { key: 'expired', label: '已到期', count: summary.schools.expired, tone: 'neutral' },
  ];

  const personalStages: {
    key: string;
    label: string;
    count: number;
    tone: 'neutral' | 'warning' | 'primary' | 'success';
  }[] = [
    { key: 'pending-class', label: '待建班', count: summary.personal.pendingClass, tone: 'neutral' },
    { key: 'pending-student', label: '待加学生', count: summary.personal.pendingStudent, tone: 'warning' },
    { key: 'pending-record', label: '待首次录入', count: summary.personal.pendingRecord, tone: 'primary' },
    { key: 'active', label: '已开始使用', count: summary.personal.active, tone: 'success' },
  ];

  return (
    <div className="ops-home">
      {/* 上层通栏：待办事项 */}
      <section className="ops-home-panel ops-home-panel--todos" aria-labelledby="ops-home-todo-title">
        <div className="ops-home-panel-header">
          <div className="ops-home-panel-heading">
            <h2 id="ops-home-todo-title">待办事项</h2>
          </div>
          <span className="ops-home-total">
            共 <strong>{todoSummary.totalPending.toLocaleString('zh-CN')}</strong> 项
          </span>
        </div>

        <div className="ops-home-todo-grid">
          <div className="ops-home-todo-card">
            <div className="ops-home-todo-left">
              <div className="ops-home-todo-title">
                <span className="ops-home-todo-icon is-warning" aria-hidden="true">
                  <MessageSquare size={15} />
                </span>
                <h3>建议反馈</h3>
              </div>
              <div className="ops-home-todo-pills">
                <span className="ops-home-todo-pill">
                  <span className="ops-home-dot is-warning" aria-hidden="true" />
                  <span>未处理</span>
                  <strong>{todoSummary.feedback.unprocessed}</strong>
                </span>
                <span className="ops-home-todo-pill">
                  <span className="ops-home-dot is-primary" aria-hidden="true" />
                  <span>处理中</span>
                  <strong>{todoSummary.feedback.processing}</strong>
                </span>
              </div>
            </div>
            <div className="ops-home-todo-right">
              <span className="ops-home-kpi-value" aria-label={`建议反馈待办 ${todoSummary.feedback.pending}`}>
                {todoSummary.feedback.pending.toLocaleString('zh-CN')}
              </span>
              <Button
                type="primary"
                size="small"
                onClick={() => onNavigateFeedback?.(defaultFeedbackStatuses)}
              >
                去处理
              </Button>
            </div>
          </div>

          <div className="ops-home-todo-card">
            <div className="ops-home-todo-left">
              <div className="ops-home-todo-title">
                <span className="ops-home-todo-icon is-primary" aria-hidden="true">
                  <FileText size={15} />
                </span>
                <h3>期末报告</h3>
              </div>
              <div className="ops-home-todo-pills">
                <span className="ops-home-todo-pill">
                  <span className="ops-home-dot is-warning" aria-hidden="true" />
                  <span>未处理</span>
                  <strong>{todoSummary.termReport.unprocessed}</strong>
                </span>
                <span className="ops-home-todo-pill">
                  <span className="ops-home-dot is-primary" aria-hidden="true" />
                  <span>处理中</span>
                  <strong>{todoSummary.termReport.processing}</strong>
                </span>
              </div>
            </div>
            <div className="ops-home-todo-right">
              <span className="ops-home-kpi-value" aria-label={`期末报告待办 ${todoSummary.termReport.pending}`}>
                {todoSummary.termReport.pending.toLocaleString('zh-CN')}
              </span>
              <Button
                type="primary"
                size="small"
                onClick={() => onNavigateTermReports?.(defaultTermReportStatuses)}
              >
                去处理
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 下层双列并排：学校版（左） + 个人版（右） */}
      <div className="ops-home-overview-row">
        <section className="ops-home-panel" aria-labelledby="ops-home-school-title">
          <div className="ops-home-panel-header">
            <div className="ops-home-panel-heading">
              <h2 id="ops-home-school-title">学校版</h2>
            </div>
            <span className="ops-home-panel-total-value" aria-label={`学校版总数 ${summary.schools.total}`}>
              {summary.schools.total.toLocaleString('zh-CN')}
            </span>
          </div>

          <div className="ops-home-stat-strip ops-home-stat-strip--3">
            {schoolMetrics.map(item => (
              <div key={item.key} className="ops-home-stat-cell">
                <div className="ops-home-stat-label">
                  <span className={`ops-home-dot is-${item.tone}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
                <div className="ops-home-stat-value-line">
                  <span className="ops-home-stat-value">{item.count.toLocaleString('zh-CN')}</span>
                  <span className="ops-home-stat-share">{formatPercent(item.count, summary.schools.total)}</span>
                </div>
              </div>
            ))}
          </div>

          <div
            className="ops-home-distribution"
            role="img"
            aria-label={`学校版占比：未开始 ${summary.schools.pendingStart}，合作中 ${summary.schools.active}，已到期 ${summary.schools.expired}`}
          >
            {schoolMetrics.map(item => (
              item.count > 0 ? (
                <span
                  key={item.key}
                  className={`ops-home-distribution-segment is-${item.tone}`}
                  style={{ flexGrow: item.count }}
                  title={`${item.label}：${item.count}（${formatPercent(item.count, summary.schools.total)}）`}
                />
              ) : null
            ))}
          </div>
        </section>

        <section className="ops-home-panel" aria-labelledby="ops-home-personal-title">
          <div className="ops-home-panel-header">
            <div className="ops-home-panel-heading">
              <h2 id="ops-home-personal-title">个人版</h2>
            </div>
            <span className="ops-home-panel-total-value" aria-label={`个人版总数 ${summary.personal.total}`}>
              {summary.personal.total.toLocaleString('zh-CN')}
            </span>
          </div>

          <div className="ops-home-stat-strip ops-home-stat-strip--4">
            {personalStages.map(stage => (
              <div key={stage.key} className="ops-home-stat-cell">
                <div className="ops-home-stat-label">
                  <span className={`ops-home-dot is-${stage.tone}`} aria-hidden="true" />
                  <span>{stage.label}</span>
                </div>
                <div className="ops-home-stat-value-line">
                  <span className="ops-home-stat-value">{stage.count.toLocaleString('zh-CN')}</span>
                  <span className="ops-home-stat-share">{formatPercent(stage.count, summary.personal.total)}</span>
                </div>
              </div>
            ))}
          </div>

          <div
            className="ops-home-distribution"
            role="img"
            aria-label={`个人版占比：待建班 ${summary.personal.pendingClass}，待加学生 ${summary.personal.pendingStudent}，待首次录入 ${summary.personal.pendingRecord}，已开始使用 ${summary.personal.active}`}
          >
            {personalStages.map(stage => (
              stage.count > 0 ? (
                <span
                  key={stage.key}
                  className={`ops-home-distribution-segment is-${stage.tone}`}
                  style={{ flexGrow: stage.count }}
                  title={`${stage.label}：${stage.count}（${formatPercent(stage.count, summary.personal.total)}）`}
                />
              ) : null
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default OperationsHome;
