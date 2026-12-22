import React, { useEffect, useState } from 'react';
import {
  Button, Empty, Form, Input, Message, Select, Space, Switch, Table, Tag, Tooltip,
  type TableColumnProps,
} from '@arco-design/web-react';
import { HelpCircle, Play, RotateCcw, Search } from 'lucide-react';
import {
  readTermReportApplyEnabled,
  saveTermReportApplyEnabled,
  subscribeTermReportApplyEnabled,
} from '../../shared/termReportApplicationStore';
import {
  deriveTermReportStatus,
  operationsTodoStatuses,
  updateTermReportGeneratedCount,
  type FeedbackEdition,
  type OperationsTodoStatus,
  type TermReportApplication,
} from './operationsTodos';
import TermReportGenerateModal from './TermReportGenerateModal';
import useOperationsTodos from './useOperationsTodos';

export const defaultTermReportStatuses: OperationsTodoStatus[] = ['未处理', '处理中'];

export interface TermReportNavigationTarget {
  statuses?: OperationsTodoStatus[];
  nonce: number;
}

const statusTagColor: Record<OperationsTodoStatus, string> = {
  '未处理': 'orangered',
  '处理中': 'arcoblue',
  '已处理': 'green',
};

const editionOptions: { label: string; value: FeedbackEdition }[] = [
  { label: '学校版', value: '学校版' },
  { label: '个人版', value: '个人版' },
];

export default function OperationsTermReportApplications({ initialTarget }: {
  initialTarget?: TermReportNavigationTarget | null;
}) {
  const { todos, saveTodos } = useOperationsTodos();
  const initialStatuses = initialTarget?.statuses ?? defaultTermReportStatuses;
  const [keywordInput, setKeywordInput] = useState('');
  const [statusInput, setStatusInput] = useState<OperationsTodoStatus[]>(initialStatuses);
  const [editionInput, setEditionInput] = useState<FeedbackEdition | undefined>(undefined);
  const [keywordQuery, setKeywordQuery] = useState('');
  const [statusQuery, setStatusQuery] = useState<OperationsTodoStatus[]>(initialStatuses);
  const [editionQuery, setEditionQuery] = useState<FeedbackEdition | undefined>(undefined);
  const [applyEnabled, setApplyEnabled] = useState<boolean>(readTermReportApplyEnabled);
  const [activeGenerateRecord, setActiveGenerateRecord] = useState<TermReportApplication | null>(null);

  useEffect(() => subscribeTermReportApplyEnabled(setApplyEnabled), []);

  useEffect(() => {
    if (!initialTarget) return;
    const nextStatuses = initialTarget.statuses ?? defaultTermReportStatuses;
    setKeywordInput('');
    setKeywordQuery('');
    setStatusInput(nextStatuses);
    setStatusQuery(nextStatuses);
    setEditionInput(undefined);
    setEditionQuery(undefined);
  }, [initialTarget]);

  const keyword = keywordQuery.trim().toLocaleLowerCase();
  const rows = todos.termReportApplications.filter(item => {
    const matchesKeyword = !keyword || item.schoolName.toLocaleLowerCase().includes(keyword);
    const matchesStatus = statusQuery.length === 0 || statusQuery.includes(item.status);
    const matchesEdition = !editionQuery || item.edition === editionQuery;
    return matchesKeyword && matchesStatus && matchesEdition;
  });

  const handleUpdateGeneratedCount = (record: TermReportApplication, nextGeneratedCount: number) => {
    const nextState = updateTermReportGeneratedCount(todos, record.id, nextGeneratedCount);
    saveTodos(nextState);
    const nextStatus = deriveTermReportStatus(nextGeneratedCount, record.studentCount);
    const targetLabel = record.edition === '个人版'
      ? `${record.schoolName}（${record.applicantName}）`
      : record.schoolName;
    Message.success(
      `「${targetLabel}」已生成 ${nextGeneratedCount.toLocaleString('zh-CN')} / ${record.studentCount.toLocaleString('zh-CN')} 份报告，状态已自动更新为「${nextStatus}」`,
    );
  };

  const handleOpenGenerateModal = (record: TermReportApplication) => {
    setActiveGenerateRecord(record);
  };

  const resetFilters = () => {
    setKeywordInput('');
    setStatusInput(defaultTermReportStatuses);
    setEditionInput(undefined);
    setKeywordQuery('');
    setStatusQuery(defaultTermReportStatuses);
    setEditionQuery(undefined);
  };

  const handleToggleApplyEnabled = (checked: boolean) => {
    saveTermReportApplyEnabled(checked);
    setApplyEnabled(checked);
    Message.success(checked ? '已开放教师端期末报告申请入口' : '已关闭教师端期末报告申请入口');
  };

  const showClearAll = Boolean(keywordQuery || editionQuery || statusQuery.length > 0);

  const columns: TableColumnProps<TermReportApplication>[] = [
    { title: '版本', dataIndex: 'edition', width: 88 },
    { title: '学校名称', dataIndex: 'schoolName', width: 184, ellipsis: true },
    { title: '申请学期', dataIndex: 'termName', width: 192, ellipsis: true },
    { title: '申请人', dataIndex: 'applicantName', width: 100, ellipsis: true },
    { title: '手机号', dataIndex: 'phone', width: 132 },
    {
      title: (
        <span className="ops-term-report-col-help">
          <span>报告数 / 学生人数</span>
          <Tooltip content="已生成报告数 / 在读学生人数（不含已毕业学生）；报告数达到在读学生人数后状态自动变为「已处理」">
            <HelpCircle size={13} aria-label="报告数与在读学生人数说明" />
          </Tooltip>
        </span>
      ),
      dataIndex: 'generatedReportCount',
      width: 156,
      render: (_, row) => {
        const completed = row.studentCount > 0 && row.generatedReportCount >= row.studentCount;
        const inProgress = row.generatedReportCount > 0 && !completed;
        return (
          <span
            className={`ops-term-report-ratio ${completed ? 'is-done' : inProgress ? 'is-progress' : ''}`}
            aria-label={`已生成 ${row.generatedReportCount} 份报告，共 ${row.studentCount} 名在读学生`}
          >
            <strong>{row.generatedReportCount.toLocaleString('zh-CN')}</strong>
            <span className="ops-term-report-ratio-sep">/</span>
            <span>{row.studentCount.toLocaleString('zh-CN')}</span>
          </span>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 96,
      render: (status: OperationsTodoStatus) => (
        <Tag color={statusTagColor[status]} size="small">{status}</Tag>
      ),
    },
    { title: '申请时间', dataIndex: 'appliedAt', width: 172 },
    {
      title: '操作',
      fixed: 'right',
      width: 120,
      render: (_, row) => (
        <div className="ops-feedback-actions">
          <Button
            type="primary"
            size="mini"
            icon={<Play size={12} aria-hidden="true" />}
            onClick={() => handleOpenGenerateModal(row)}
          >
            生成报告
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="operations-pc-list-content">
      <Form
        layout="inline"
        className="operations-pc-filters"
        onSubmit={() => {
          setKeywordQuery(keywordInput);
          setStatusQuery(statusInput);
          setEditionQuery(editionInput);
        }}
      >
        <Form.Item label="学校名称">
          <Input
            placeholder="请输入学校名称"
            allowClear
            aria-label="搜索学校名称"
            value={keywordInput}
            onChange={setKeywordInput}
          />
        </Form.Item>
        <Form.Item label="处理状态">
          <Select
            mode="multiple"
            placeholder="全部状态"
            allowClear
            maxTagCount={2}
            value={statusInput}
            options={operationsTodoStatuses}
            onChange={value => setStatusInput((value as OperationsTodoStatus[]) ?? [])}
          />
        </Form.Item>
        <Form.Item label="版本">
          <Select
            placeholder="全部"
            allowClear
            value={editionInput}
            options={editionOptions}
            onChange={value => setEditionInput(value as FeedbackEdition | undefined)}
          />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit" icon={<Search size={14} />}>搜索</Button>
            <Button icon={<RotateCcw size={14} />} onClick={resetFilters}>重置</Button>
          </Space>
        </Form.Item>
      </Form>

      <div className="ops-term-report-switch-bar">
        <div className="ops-term-report-switch-info">
          <strong>允许发起期末报告申请</strong>
          <span>{applyEnabled ? '已开启，教师端可提交申请' : '已关闭，教师端仅可预览样例'}</span>
        </div>
        <Switch
          checked={applyEnabled}
          checkedText="已开启"
          uncheckedText="已关闭"
          aria-label="允许发起期末报告申请"
          onChange={handleToggleApplyEnabled}
        />
      </div>

      <Table
        rowKey="id"
        columns={columns}
        data={rows}
        scroll={{ x: 1280 }}
        pagination={{ pageSize: 20, showTotal: total => `共 ${total} 条` }}
        noDataElement={(
          <div className="operations-pc-table-empty">
            <Empty description="暂无符合条件的期末报告申请" />
            {showClearAll && (
              <Button
                type="text"
                onClick={() => {
                  setKeywordInput('');
                  setStatusInput([]);
                  setEditionInput(undefined);
                  setKeywordQuery('');
                  setStatusQuery([]);
                  setEditionQuery(undefined);
                }}
              >
                查看全部记录
              </Button>
            )}
          </div>
        )}
      />

      <TermReportGenerateModal
        record={activeGenerateRecord}
        onClose={() => setActiveGenerateRecord(null)}
        onUpdateGeneratedCount={handleUpdateGeneratedCount}
      />
    </div>
  );
}
