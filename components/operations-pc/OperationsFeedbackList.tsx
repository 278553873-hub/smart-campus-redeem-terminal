import React, { useEffect, useState } from 'react';
import {
  Button, Descriptions, Drawer, Empty, Form, Link, Message, Modal, Select, Space, Table, Tag,
  type TableColumnProps,
} from '@arco-design/web-react';
import { Image as ImageIcon, RotateCcw, Search, Trash2 } from 'lucide-react';
import {
  deleteFeedbackRecord,
  operationsTodoStatuses,
  updateFeedbackStatus,
  type FeedbackEdition,
  type FeedbackRecord,
  type OperationsTodoStatus,
} from './operationsTodos';
import useOperationsTodos from './useOperationsTodos';

export const defaultFeedbackStatuses: OperationsTodoStatus[] = ['未处理', '处理中'];

export interface FeedbackNavigationTarget {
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

export default function OperationsFeedbackList({ initialTarget }: {
  initialTarget?: FeedbackNavigationTarget | null;
}) {
  const { todos, saveTodos } = useOperationsTodos();
  const initialStatuses = initialTarget?.statuses ?? defaultFeedbackStatuses;
  const [statusInput, setStatusInput] = useState<OperationsTodoStatus[]>(initialStatuses);
  const [editionInput, setEditionInput] = useState<FeedbackEdition | undefined>(undefined);
  const [statusQuery, setStatusQuery] = useState<OperationsTodoStatus[]>(initialStatuses);
  const [editionQuery, setEditionQuery] = useState<FeedbackEdition | undefined>(undefined);
  const [viewing, setViewing] = useState<FeedbackRecord | null>(null);

  useEffect(() => {
    if (!initialTarget) return;
    const nextStatuses = initialTarget.statuses ?? defaultFeedbackStatuses;
    setStatusInput(nextStatuses);
    setStatusQuery(nextStatuses);
    setEditionInput(undefined);
    setEditionQuery(undefined);
  }, [initialTarget]);

  const rows = todos.feedbacks.filter(item => {
    const matchesStatus = statusQuery.length === 0 || statusQuery.includes(item.status);
    const matchesEdition = !editionQuery || item.edition === editionQuery;
    return matchesStatus && matchesEdition;
  });

  const handleStatusChange = (record: FeedbackRecord, nextStatus: OperationsTodoStatus) => {
    if (record.status === nextStatus) return;
    saveTodos(updateFeedbackStatus(todos, record.id, nextStatus));
    if (viewing?.id === record.id) {
      setViewing({ ...record, status: nextStatus });
    }
    Message.success(`反馈 #${record.id} 已更新为「${nextStatus}」`);
  };

  const handleDelete = (record: FeedbackRecord) => {
    Modal.confirm({
      title: `确认删除反馈 #${record.id}？`,
      content: `删除后将移除「${record.schoolName} - ${record.teacherName}」提交的该条建议反馈记录。`,
      okButtonProps: { status: 'danger' },
      okText: '确认删除',
      cancelText: '取消',
      onOk: () => {
        saveTodos(deleteFeedbackRecord(todos, record.id));
        if (viewing?.id === record.id) setViewing(null);
        Message.success(`已删除反馈 #${record.id}`);
      },
    });
  };

  const resetFilters = () => {
    setStatusInput(defaultFeedbackStatuses);
    setEditionInput(undefined);
    setStatusQuery(defaultFeedbackStatuses);
    setEditionQuery(undefined);
  };

  const showClearAll = Boolean(editionQuery || statusQuery.length > 0);

  const columns: TableColumnProps<FeedbackRecord>[] = [
    { title: 'ID', dataIndex: 'id', width: 72 },
    { title: '学校', dataIndex: 'schoolName', width: 176, ellipsis: true },
    { title: '版本', dataIndex: 'edition', width: 88 },
    { title: '教师', dataIndex: 'teacherName', width: 100, ellipsis: true },
    { title: '手机号', dataIndex: 'phone', width: 132 },
    {
      title: '反馈内容',
      dataIndex: 'content',
      width: 280,
      render: value => <span className="ops-feedback-content-cell">{value}</span>,
    },
    {
      title: '图片',
      dataIndex: 'hasImage',
      width: 84,
      render: (hasImage: boolean) => hasImage ? (
        <span className="ops-feedback-image-chip">
          <ImageIcon size={14} aria-hidden="true" />
          <span>有图</span>
        </span>
      ) : (
        <span className="ops-secondary">无</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 96,
      render: (status: OperationsTodoStatus) => (
        <Tag color={statusTagColor[status]} size="small">{status}</Tag>
      ),
    },
    { title: '提交时间', dataIndex: 'submittedAt', width: 172 },
    {
      title: '操作',
      fixed: 'right',
      width: 256,
      render: (_, row) => (
        <div className="ops-feedback-actions">
          <Link hoverable={false} role="button" tabIndex={0} onClick={() => setViewing(row)}>
            查看
          </Link>
          <Select
            size="small"
            value={row.status}
            aria-label={`修改反馈 ${row.id} 处理状态`}
            style={{ width: 96 }}
            options={operationsTodoStatuses}
            onChange={value => handleStatusChange(row, value as OperationsTodoStatus)}
          />
          <Link
            hoverable={false}
            status="error"
            role="button"
            tabIndex={0}
            className="ops-feedback-delete-link"
            onClick={() => handleDelete(row)}
          >
            <Trash2 size={13} aria-hidden="true" />
            <span>删除</span>
          </Link>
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
          setStatusQuery(statusInput);
          setEditionQuery(editionInput);
        }}
      >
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

      <Table
        rowKey="id"
        columns={columns}
        data={rows}
        scroll={{ x: 1456 }}
        pagination={{ pageSize: 20, showTotal: total => `共 ${total} 条` }}
        noDataElement={(
          <div className="operations-pc-table-empty">
            <Empty description="暂无符合条件的建议反馈" />
            {showClearAll && (
              <Button
                type="text"
                onClick={() => {
                  setStatusInput([]);
                  setEditionInput(undefined);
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

      <Drawer
        width={480}
        title={viewing ? `建议反馈详情 #${viewing.id}` : '建议反馈详情'}
        visible={Boolean(viewing)}
        footer={null}
        onCancel={() => setViewing(null)}
        wrapClassName="operations-pc-overlay"
      >
        {viewing && (
          <div className="ops-feedback-detail">
            <Descriptions
              column={1}
              labelStyle={{ width: 96, color: 'var(--ops-color-text-secondary)' }}
              data={[
                { label: '反馈 ID', value: `#${viewing.id}` },
                { label: '所属学校', value: viewing.schoolName },
                { label: '产品版本', value: viewing.edition },
                { label: '提交教师', value: viewing.teacherName },
                { label: '联系电话', value: viewing.phone },
                { label: '提交时间', value: viewing.submittedAt },
                {
                  label: '处理状态',
                  value: (
                    <Select
                      size="small"
                      value={viewing.status}
                      style={{ width: 120 }}
                      options={operationsTodoStatuses}
                      onChange={value => handleStatusChange(viewing, value as OperationsTodoStatus)}
                    />
                  ),
                },
                { label: '反馈内容', value: viewing.content },
                { label: '附件图片', value: viewing.hasImage ? '用户已上传截图附件（演示数据占位）' : '无' },
              ]}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
}
