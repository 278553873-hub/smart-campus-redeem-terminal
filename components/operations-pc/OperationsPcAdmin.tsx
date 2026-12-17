import React, { useEffect, useRef, useState } from 'react';
import { Avatar, Breadcrumb, Menu } from '@arco-design/web-react';
import PlatformBrandMark from '../PlatformBrandMark';
import OperationsAdvertising from './OperationsAdvertising';
import OperationsCustomerList from './OperationsCustomerList';
import OperationsFeedbackList, { type FeedbackNavigationTarget } from './OperationsFeedbackList';
import OperationsHome from './OperationsHome';
import OperationsPromptManagement from './OperationsPromptManagement';
import OperationsTeacherSupportAccess from './OperationsTeacherSupportAccess';
import OperationsTermReportApplications, { type TermReportNavigationTarget } from './OperationsTermReportApplications';
import type { OperationsTodoStatus } from './operationsTodos';
import { operationsNavigation, operationsPages } from './operationsNavigation';
import { confirmDiscardOperationsDraft } from './operationsDialogs';
import './operationsTokens.css';
import './operationsPc.css';

const pageComponents = {
  'home': OperationsHome,
  'advertising': OperationsAdvertising,
  'feedback': OperationsFeedbackList,
  'prompts': OperationsPromptManagement,
  'school-list': OperationsCustomerList,
  'teacher-support-access': OperationsTeacherSupportAccess,
  'term-report-applications': OperationsTermReportApplications,
};

type PageKey = keyof typeof pageComponents;
const isAvailablePage = (key: string): key is PageKey => Object.hasOwn(pageComponents, key);

const renderMenuItem = (key: string, label: React.ReactNode) => {
  const disabled = !isAvailablePage(key);
  return <Menu.Item key={key} disabled={disabled} aria-disabled={disabled || undefined}>{label}</Menu.Item>;
};

const OperationsPcAdmin: React.FC = () => {
  const [activePage, setActivePage] = useState<PageKey>('home');
  const [navigationScrolling, setNavigationScrolling] = useState(false);
  const scrollbarTimer = useRef<number | undefined>(undefined);
  const [customerTitle, setCustomerTitle] = useState('学校列表');
  const [customerDirty, setCustomerDirty] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<FeedbackNavigationTarget | null>(null);
  const [termReportTarget, setTermReportTarget] = useState<TermReportNavigationTarget | null>(null);
  const page = operationsPages.find(item => item.key === activePage)!;
  const title = page.key === 'school-list' ? customerTitle : page.title;

  useEffect(() => () => window.clearTimeout(scrollbarTimer.current), []);

  const handleNavigationScroll = () => {
    setNavigationScrolling(true);
    window.clearTimeout(scrollbarTimer.current);
    scrollbarTimer.current = window.setTimeout(() => setNavigationScrolling(false), 500);
  };

  const selectPage = (key: string) => {
    if (key === activePage || !isAvailablePage(key)) return;
    const navigate = () => {
      setActivePage(key);
      setCustomerTitle('学校列表');
      setCustomerDirty(false);
      if (key !== 'feedback') setFeedbackTarget(null);
      if (key !== 'term-report-applications') setTermReportTarget(null);
    };
    if (customerDirty) confirmDiscardOperationsDraft(navigate);
    else navigate();
  };

  const navigateToFeedback = (statuses?: OperationsTodoStatus[]) => {
    setFeedbackTarget({ statuses, nonce: Date.now() });
    setActivePage('feedback');
    setCustomerTitle('学校列表');
    setCustomerDirty(false);
  };

  const navigateToTermReports = (statuses?: OperationsTodoStatus[]) => {
    setTermReportTarget({ statuses, nonce: Date.now() });
    setActivePage('term-report-applications');
    setCustomerTitle('学校列表');
    setCustomerDirty(false);
  };

  return (
    <div className="operations-pc">
      <header className="operations-pc-header">
        <div className="operations-pc-brand">
          <div className="operations-pc-brand-mark"><PlatformBrandMark size={20} /></div>
          <span className="operations-pc-brand-name">乐途AI智慧教育运营后台</span>
        </div>
        <div className="operations-pc-account">
          <Avatar size={32} style={{ backgroundColor: 'var(--ops-color-primary-soft)', color: 'var(--ops-color-primary)' }}>运</Avatar>
          <span>运营管理员</span>
        </div>
      </header>

      <div className="operations-pc-body">
        <aside className="operations-pc-sidebar">
          <nav className={`operations-pc-navigation${navigationScrolling ? ' is-scrolling' : ''}`} aria-label="运营管理导航" onScroll={handleNavigationScroll}>
            <Menu
              selectedKeys={[activePage]}
              defaultOpenKeys={['schools']}
              onClickMenuItem={selectPage}
              levelIndent={24}
            >
              {operationsNavigation.map(item => {
                const Icon = item.icon;
                const label = <><Icon className="arco-icon operations-pc-nav-icon" size={18} aria-hidden="true" /><span>{item.title}</span></>;
                return item.children ? (
                  <Menu.SubMenu key={item.key} title={label}>
                    {item.children.map(({ key, title: childTitle, icon: ChildIcon }) => renderMenuItem(key, (
                      <>
                        {ChildIcon && <ChildIcon className="arco-icon operations-pc-nav-icon" size={16} aria-hidden="true" />}
                        <span>{childTitle}</span>
                      </>
                    )))}
                  </Menu.SubMenu>
                ) : renderMenuItem(item.key, label);
              })}
            </Menu>
          </nav>
        </aside>

        <main className="operations-pc-main" aria-label="运营管理内容">
          <Breadcrumb className="operations-pc-breadcrumb">
            {page.parent && <Breadcrumb.Item key="parent">{page.parent}</Breadcrumb.Item>}
            <Breadcrumb.Item key="page">{page.title}</Breadcrumb.Item>
            {title !== page.title && <Breadcrumb.Item key="flow">{title}</Breadcrumb.Item>}
          </Breadcrumb>
          <section className="operations-pc-page" aria-label={title} key={page.key}>
            {page.key === 'teacher-support-access' && (
              <div className="operations-pc-page-heading">
                <p className="operations-pc-page-description">获授权人员可在教师小程序的「我的 → 设置 → 账号安全」长按「登录账号」，输入目标手机号切换账号。首次使用或重置后需验证安全码。</p>
              </div>
            )}
            {activePage === 'home' && (
              <OperationsHome
                onNavigateFeedback={navigateToFeedback}
                onNavigateTermReports={navigateToTermReports}
              />
            )}
            {activePage === 'school-list' && (
              <OperationsCustomerList
                onDirtyChange={setCustomerDirty}
                onTitleChange={setCustomerTitle}
              />
            )}
            {activePage === 'feedback' && <OperationsFeedbackList initialTarget={feedbackTarget} />}
            {activePage === 'term-report-applications' && <OperationsTermReportApplications initialTarget={termReportTarget} />}
            {activePage === 'advertising' && <OperationsAdvertising />}
            {activePage === 'prompts' && <OperationsPromptManagement />}
            {activePage === 'teacher-support-access' && <OperationsTeacherSupportAccess />}
          </section>
        </main>
      </div>
    </div>
  );
};

export default OperationsPcAdmin;
