import React, { useEffect, useState } from 'react';
import { Button, Empty, Form, Input, Link, Message, Select, Table, Tabs, Tag, type TableColumnProps } from '@arco-design/web-react';
import { Plus, Search, SlidersHorizontal } from 'lucide-react';
import {
  getIndicatorScheme, getOrganizationAuthorizationStatus, getOrganizationStatistics, getSchoolAuthorizationStatus, getSchoolOrganizations, maskPhone, organizationKindLabels, saveOrganization,
  updatePersonalServiceConfig, updateSchoolBrandCustomization, updateSchoolServiceConfig,
  type CustomerEdition, type OrganizationCustomer, type OrganizationDraft, type PersonalCustomer, type SchoolCustomer,
} from './operationsCustomers';
import { personalFeatureCatalog, SCHOOL_ACTION_LABELS, type PersonalServiceConfig, type SchoolBrandCustomization, type SchoolServiceConfig } from './operationsSchoolConfig';
import useOperationsCustomers from './useOperationsCustomers';
import OperationsCustomerDetails, { type CustomerDetailSelection } from './OperationsCustomerDetails';
import PersonalServiceConfigDrawer from './PersonalServiceConfigDrawer';
import SchoolServiceConfigDrawer from './SchoolServiceConfigDrawer';
import SchoolCustomizationDrawer from './SchoolCustomizationDrawer';
import SchoolPromptConfigDrawer from './SchoolPromptConfigDrawer';
import OrganizationSetup from './OrganizationSetup';
import OperationsStatus from './OperationsStatus';
import { personalStatisticsFields } from './OperationsPersonalStatistics';
import { operationsTableTokens } from './operationsTableTokens';

const personalColumnWidth = operationsTableTokens.columnWidth;
const schoolColumnWidth = operationsTableTokens.schoolColumnWidth;
const organizationColumnWidth = operationsTableTokens.organizationColumnWidth;
const organizationTableWidth = Object.values(organizationColumnWidth).reduce((total, width) => total + width, 0);
const schoolTableWidth = Object.values(schoolColumnWidth).reduce((total, width) => total + width, 0);
const personalTableMinWidth = Object.values(personalColumnWidth).reduce((total, width) => total + width, 0)
  + personalStatisticsFields.length * operationsTableTokens.statisticMinWidth;

const editions: { key: CustomerEdition; title: string; listTitle: string }[] = [
  { key: 'personal', title: '个人版', listTitle: '个人用户' },
  { key: 'school', title: '学校版', listTitle: '合作学校' },
  { key: 'organization', title: '组织版', listTitle: '组织列表' },
];
interface Filters { keyword: string; status?: string; kind?: string; organizationId?: string }
const emptyFilters = (): Filters => ({ keyword: '' });
const initialFilters = (): Record<CustomerEdition, Filters> => ({ personal: emptyFilters(), school: emptyFilters(), organization: emptyFilters() });
const statusTag = (status: string) => <OperationsStatus value={status} />;
const statisticValue = (value: number | null) => value === null ? '—' : <span className="ops-statistic-value">{value.toLocaleString('zh-CN')}</span>;

export default function OperationsCustomerList({ onDirtyChange, onTitleChange, initialTarget }: {
  onDirtyChange: (dirty: boolean) => void;
  onTitleChange: (title: string) => void;
  initialTarget?: { edition: CustomerEdition; status?: string; nonce: number } | null;
}) {
  const { data, save } = useOperationsCustomers();
  const [edition, setEdition] = useState<CustomerEdition>(initialTarget?.edition ?? 'school');
  const [inputs, setInputs] = useState(() => {
    const base = initialFilters();
    if (initialTarget?.edition && initialTarget.status) {
      base[initialTarget.edition] = { ...base[initialTarget.edition], status: initialTarget.status };
    }
    return base;
  });
  const [queries, setQueries] = useState(() => {
    const base = initialFilters();
    if (initialTarget?.edition && initialTarget.status) {
      base[initialTarget.edition] = { ...base[initialTarget.edition], status: initialTarget.status };
    }
    return base;
  });
  const [pages, setPages] = useState({ personal: 1, school: 1, organization: 1 });
  const [detail, setDetail] = useState<CustomerDetailSelection | null>(null);
  const [setup, setSetup] = useState<{ existing?: OrganizationCustomer } | null>(null);
  const [schoolDrawer, setSchoolDrawer] = useState<{ kind: 'service' | 'customization' | 'prompt'; schoolId: string } | null>(null);
  const [personalConfigOpen, setPersonalConfigOpen] = useState(false);

  useEffect(() => {
    if (!initialTarget) return;
    setEdition(initialTarget.edition);
    const nextFilter: Filters = initialTarget.status ? { keyword: '', status: initialTarget.status } : emptyFilters();
    setInputs(current => ({ ...current, [initialTarget.edition]: nextFilter }));
    setQueries(current => ({ ...current, [initialTarget.edition]: nextFilter }));
    setPages(current => ({ ...current, [initialTarget.edition]: 1 }));
    setDetail(null);
  }, [initialTarget]);
  const input = inputs[edition];
  const query = queries[edition];
  const keyword = query.keyword.trim().toLocaleLowerCase();
  const matches = (value: string) => value.toLocaleLowerCase().includes(keyword);
  const setInput = (patch: Partial<Filters>) => setInputs(current => ({ ...current, [edition]: { ...current[edition], ...patch } }));
  const reset = () => {
    setInputs(current => ({ ...current, [edition]: emptyFilters() }));
    setQueries(current => ({ ...current, [edition]: emptyFilters() }));
    setPages(current => ({ ...current, [edition]: 1 }));
  };
  const showDetail = (selectedEdition: CustomerEdition, id: string, tab?: string) => setDetail({ edition: selectedEdition, id, tab });
  const actionLink = (label: React.ReactNode, onClick: () => void, emphasized = false) => <Link hoverable={false} role="button" tabIndex={0}
    className={emphasized ? 'ops-action-primary-link' : undefined}
    onClick={onClick} onKeyDown={event => {
      if (event.key === ' ') { event.preventDefault(); onClick(); }
    }}>{label}</Link>;
  const disabledActionLink = (label: string) => <Link hoverable={false} disabled className="ops-action-disabled-link" aria-disabled="true" title="本期暂未开放">{label}</Link>;
  const detailAction = (selectedEdition: CustomerEdition, id: string) => actionLink('查看', () => showDetail(selectedEdition, id));
  const savePersonalServices = (config: PersonalServiceConfig) => save(updatePersonalServiceConfig(data, config));
  const saveSchoolServices = (schoolId: string, config: SchoolServiceConfig) => save(updateSchoolServiceConfig(data, schoolId, config));
  const saveSchoolCustomization = (schoolId: string, customization: SchoolBrandCustomization) => save(updateSchoolBrandCustomization(data, schoolId, customization));
  const openSetup = (existing?: OrganizationCustomer) => {
    setSetup({ existing });
    onTitleChange(existing ? '开通组织' : '新建组织');
  };
  const closeSetup = () => { setSetup(null); onDirtyChange(false); onTitleChange('学校列表'); };
  const saveSetup = (draft: OrganizationDraft, activate: boolean, confirmUnify: boolean) => {
    const next = saveOrganization(data, draft, { activate, confirmUnify, editingId: setup?.existing?.id });
    save(next);
    setEdition('organization');
    setInputs(current => ({ ...current, organization: emptyFilters() }));
    setQueries(current => ({ ...current, organization: emptyFilters() }));
    setPages(current => ({ ...current, organization: 1 }));
    closeSetup();
    Message.success(activate ? '组织已开通' : '草稿已保存，尚未开通');
  };
  const personalRows = data.personal.filter(item => matches(`${item.adminAccount} ${item.name}`) && (!query.status || item.status === query.status));
  const schoolRows = data.schools.filter(item => {
    const organizations = getSchoolOrganizations(data, item.id);
    return matches(`${item.name} ${item.id}`) && (!query.status || getSchoolAuthorizationStatus(item) === query.status) && (
      !query.organizationId || (query.organizationId === 'none' ? !organizations.length : organizations.some(org => org.id === query.organizationId))
    );
  });
  const organizationRows = data.organizations.filter(item => matches(`${item.name} ${item.id}`) && (!query.status || getOrganizationAuthorizationStatus(item) === query.status) && (!query.kind || item.kind === query.kind));
  const organizationStatistics = new Map(data.organizations.map(organization => [organization.id, getOrganizationStatistics(data, organization)]));
  const personalColumns: TableColumnProps<PersonalCustomer>[] = [
    { title: '管理员账号', dataIndex: 'adminAccount', width: personalColumnWidth.account },
    { title: '姓名', dataIndex: 'name', width: personalColumnWidth.name },
    { title: '填写学校', dataIndex: 'schoolName', width: personalColumnWidth.school, ellipsis: true },
    { title: '统计信息', align: 'left', children: personalStatisticsFields.map(field => ({
      title: field.label,
      key: field.key,
      align: 'left' as const,
      render: (_: unknown, row: PersonalCustomer) => <span className="ops-statistic-value">{row.statistics[field.key].toLocaleString('zh-CN')}</span>,
    })) },
    { title: '注册日期', dataIndex: 'registeredAt', width: personalColumnWidth.dateTime },
    { title: '操作', fixed: 'right', width: personalColumnWidth.action, render: (_, row) => detailAction('personal', row.id) },
  ];
  const schoolColumns: TableColumnProps<SchoolCustomer>[] = [
    { title: '学校名称', dataIndex: 'name', fixed: 'left', width: schoolColumnWidth.schoolName, ellipsis: true },
    { title: '已关联组织', width: schoolColumnWidth.organizations, render: (_, row) => {
      const organizations = getSchoolOrganizations(data, row.id);
      return organizations.length ? <div className="ops-related-links">{organizations.map(org => <Button key={org.id} type="text" size="small" onClick={() => showDetail('organization', org.id)}>{org.name}</Button>)}</div> : <span className="ops-secondary">未关联</span>;
    } },
    { title: '学校类型', dataIndex: 'schoolType', width: schoolColumnWidth.schoolType },
    { title: '授权状态', width: schoolColumnWidth.authorizationStatus, render: (_, row) => statusTag(getSchoolAuthorizationStatus(row)) },
    { title: '授权起止时间', width: schoolColumnWidth.authorizationPeriod, render: (_, row) => `${row.authorizationStartsAt} 至 ${row.authorizationEndsAt}` },
    { title: '管理员姓名', dataIndex: 'administrator', width: schoolColumnWidth.administrator },
    { title: '管理员手机', dataIndex: 'phone', width: schoolColumnWidth.phone, render: maskPhone },
    { title: '拥有教师数', dataIndex: 'teacherCount', width: schoolColumnWidth.teacherCount, render: count => <span className="ops-statistic-value">{count.toLocaleString('zh-CN')}</span> },
    { title: '拥有班级数', dataIndex: 'classCount', width: schoolColumnWidth.classCount, render: count => <span className="ops-statistic-value">{count.toLocaleString('zh-CN')}</span> },
    { title: '拥有学生数', dataIndex: 'studentCount', width: schoolColumnWidth.studentCount, render: count => <span className="ops-statistic-value">{count.toLocaleString('zh-CN')}</span> },
    { title: '学校等级', dataIndex: 'level', width: schoolColumnWidth.level, render: level => `${level}星` },
    { title: '省／市／区', dataIndex: 'region', width: schoolColumnWidth.region },
    { title: '操作', fixed: 'right', width: schoolColumnWidth.action, render: (_, row) => (
      <div className="ops-school-row-actions">
        {disabledActionLink('编辑')}
        {disabledActionLink('更换管理员')}
        {actionLink(SCHOOL_ACTION_LABELS.serviceActivation, () => setSchoolDrawer({ kind: 'service', schoolId: row.id }), true)}
        {actionLink(SCHOOL_ACTION_LABELS.brandCustomization, () => setSchoolDrawer({ kind: 'customization', schoolId: row.id }), true)}
        {actionLink('期末报告提示词', () => setSchoolDrawer({ kind: 'prompt', schoolId: row.id }), true)}
        {disabledActionLink('删除')}
      </div>
    ) },
  ];
  const organizationColumns: TableColumnProps<OrganizationCustomer>[] = [
    { title: '组织名称', dataIndex: 'name', fixed: 'left', width: organizationColumnWidth.name, ellipsis: true },
    { title: '组织编号', dataIndex: 'id', width: organizationColumnWidth.id },
    { title: '组织类型', width: organizationColumnWidth.kind, render: (_, row) => <Tag>{organizationKindLabels[row.kind]}</Tag> },
    { title: '关联学校数', width: organizationColumnWidth.schoolCount, render: (_, row) => actionLink(
      `${organizationStatistics.get(row.id)!.schoolCount.toLocaleString('zh-CN')}${row.status === '待开通' ? '（拟关联）' : ''}`,
      () => showDetail('organization', row.id, 'schools'),
    ) },
    { title: '统一评价指标', width: organizationColumnWidth.indicator, render: (_, row) => {
      const scheme = getIndicatorScheme(row.indicatorId);
      return scheme ? actionLink(`${scheme.name} · ${scheme.version}`, () => showDetail('organization', row.id, 'indicators')) : '未配置';
    } },
    { title: '管理员姓名', dataIndex: 'administrator', width: organizationColumnWidth.administrator },
    { title: '管理员手机', dataIndex: 'phone', width: organizationColumnWidth.phone, render: maskPhone },
    { title: '拥有教师数', width: organizationColumnWidth.teacherCount, render: (_, row) => statisticValue(organizationStatistics.get(row.id)!.teacherCount) },
    { title: '拥有班级数', width: organizationColumnWidth.classCount, render: (_, row) => statisticValue(organizationStatistics.get(row.id)!.classCount) },
    { title: '拥有学生数', width: organizationColumnWidth.studentCount, render: (_, row) => statisticValue(organizationStatistics.get(row.id)!.studentCount) },
    { title: '授权状态', width: organizationColumnWidth.authorizationStatus, render: (_, row) => statusTag(getOrganizationAuthorizationStatus(row)) },
    { title: '授权起止时间', width: organizationColumnWidth.authorizationPeriod, render: (_, row) => row.authorizationStartsAt && row.authorizationEndsAt ? `${row.authorizationStartsAt} 至 ${row.authorizationEndsAt}` : '未配置' },
    { title: '创建日期', dataIndex: 'createdAt', width: organizationColumnWidth.createdAt },
    { title: '操作', fixed: 'right', width: organizationColumnWidth.action, render: (_, row) => <div className="ops-row-actions">
      {detailAction('organization', row.id)}
      {row.status === '待开通' && actionLink('继续开通', () => openSetup(row))}</div> },
  ];
  if (setup) return <OrganizationSetup key={setup.existing?.id ?? 'new'} data={data} existing={setup.existing} onSave={saveSetup} onCancel={closeSetup} onDirtyChange={onDirtyChange} />;
  const hasFilters = Object.values(query).some(Boolean);
  const emptyState = <div className="operations-pc-table-empty" role="status"><Empty description={hasFilters ? '未找到匹配结果' : '暂无数据'} />{hasFilters && <Button type="text" onClick={reset}>清空筛选</Button>}</div>;
  const pagination = { current: pages[edition], pageSize: 10, showTotal: true, onChange: (page: number) => setPages(current => ({ ...current, [edition]: page })) };
  const statusOptions = edition === 'personal' ? ['正常', '已停用'] : edition === 'school' ? ['合作中', '已到期', '未开始'] : ['合作中', '已到期', '未开始', '待开通', '未配置'];
  const listContent = <div className={`operations-pc-list-content${edition === 'personal' ? ' ops-personal-list' : ''}`}>
      <Form layout="inline" className="pc-filter-bar operations-pc-filters" onSubmit={() => {
        setQueries(current => ({ ...current, [edition]: { ...input } })); setPages(current => ({ ...current, [edition]: 1 }));
      }}>
        <Form.Item label={edition === 'personal' ? '管理员' : edition === 'school' ? '学校' : '组织'}>
          <Input value={input.keyword} onChange={value => setInput({ keyword: value })} placeholder={edition === 'personal' ? '账号或姓名' : edition === 'school' ? '学校名称' : '名称或编号'} allowClear aria-label={edition === 'personal' ? '搜索管理员账号或姓名' : edition === 'school' ? '搜索学校名称' : '搜索组织名称或编号'} />
        </Form.Item>
        {edition === 'organization' && <Form.Item label="组织类型"><Select value={input.kind} onChange={value => setInput({ kind: value })} placeholder="全部类型" allowClear aria-label="筛选组织类型" options={[
          ...Object.entries(organizationKindLabels).map(([value, label]) => ({ label, value })),
        ]} /></Form.Item>}
        {edition === 'school' && <Form.Item label="关联组织"><Select value={input.organizationId} onChange={value => setInput({ organizationId: value })} placeholder="全部组织" allowClear showSearch aria-label="筛选学校关联组织"
          options={[{ label: '未关联组织', value: 'none' }, ...data.organizations.filter(item => item.status === '已开通').map(item => ({ label: item.name, value: item.id }))]} /></Form.Item>}
        <Form.Item label={edition === 'personal' ? '状态' : '授权状态'}><Select value={input.status} onChange={value => setInput({ status: value })} placeholder="全部状态" allowClear aria-label={edition === 'personal' ? '筛选状态' : '筛选授权状态'} options={statusOptions} /></Form.Item>
        <Form.Item><div className="ops-actions"><Button type="primary" htmlType="submit" icon={<Search size={14} aria-hidden="true" />}>查询</Button><Button onClick={reset}>重置</Button></div></Form.Item>
      </Form>
      {edition === 'personal' ? (
        <div className="ops-list-toolbar">
          <span className="ops-secondary">
            当前开放功能：{personalFeatureCatalog
              .filter(item => data.personalServiceConfig.enabledFeatures.includes(item.id))
              .map(item => item.name)
              .join('、') || '暂无'}
          </span>
          <Button type="primary" icon={<SlidersHorizontal size={15} aria-hidden="true" />} onClick={() => setPersonalConfigOpen(true)}>
            功能配置
          </Button>
        </div>
      ) : (
        <div className="ops-list-toolbar">
          <h2>{editions.find(item => item.key === edition)?.listTitle}</h2>
          {edition === 'organization' && <Button type="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => openSetup()}>新建组织</Button>}
        </div>
      )}
      {edition === 'personal' && <Table<PersonalCustomer> rowKey="id" columns={personalColumns} data={personalRows} border={false} size="middle" tableLayoutFixed scroll={{ x: personalTableMinWidth }} pagination={pagination} noDataElement={emptyState} />}
      {edition === 'school' && <Table<SchoolCustomer> rowKey="id" columns={schoolColumns} data={schoolRows} border={false} size="middle" tableLayoutFixed scroll={{ x: schoolTableWidth }} pagination={pagination} noDataElement={emptyState} />}
      {edition === 'organization' && <Table<OrganizationCustomer> rowKey="id" columns={organizationColumns} data={organizationRows} border={false} size="middle" tableLayoutFixed scroll={{ x: organizationTableWidth }} pagination={pagination} noDataElement={emptyState} />}
    </div>;
  const activeSchool = schoolDrawer ? data.schools.find(item => item.id === schoolDrawer.schoolId) : undefined;
  return <>
    <Tabs className="ops-customer-tabs" headerPadding={false} activeTab={edition} onChange={value => setEdition(value as CustomerEdition)} animation={false}>
      {editions.map(item => <Tabs.TabPane key={item.key} title={item.title}>{edition === item.key ? listContent : null}</Tabs.TabPane>)}
    </Tabs>
    {detail && <OperationsCustomerDetails key={`${detail.edition}-${detail.id}-${detail.tab}`} selection={detail} data={data} onClose={() => setDetail(null)} />}
    {personalConfigOpen && (
      <PersonalServiceConfigDrawer
        config={data.personalServiceConfig}
        onSave={savePersonalServices}
        onClose={() => setPersonalConfigOpen(false)}
      />
    )}
    {activeSchool && schoolDrawer?.kind === 'service' && (
      <SchoolServiceConfigDrawer
        key={`service-${activeSchool.id}`}
        school={activeSchool}
        onSave={saveSchoolServices}
        onClose={() => setSchoolDrawer(null)}
      />
    )}
    {activeSchool && schoolDrawer?.kind === 'customization' && (
      <SchoolCustomizationDrawer
        key={`customization-${activeSchool.id}`}
        school={activeSchool}
        onSave={saveSchoolCustomization}
        onClose={() => setSchoolDrawer(null)}
      />
    )}
    {activeSchool && schoolDrawer?.kind === 'prompt' && (
      <SchoolPromptConfigDrawer
        key={`prompt-${activeSchool.id}`}
        school={activeSchool}
        onClose={() => setSchoolDrawer(null)}
      />
    )}
  </>;
}
