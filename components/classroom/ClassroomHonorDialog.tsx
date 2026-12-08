import React, { useEffect, useState } from 'react';
import { Modal } from '@arco-design/web-react';
import { Users, User, X } from 'lucide-react';
import { HonorRankBoard } from '../student-honor-screen/HonorRankBoard';
import type { HonorGradeBoard, HonorGroupPlanBoard } from '../student-honor-screen/studentHonorModel';
import './classroomHonorDialog.css';

export type ClassroomHonorTab = 'student' | 'group';

export default function ClassroomHonorDialog({
  board,
  groupBoards = [],
  activeGroupPlanId,
  defaultTab = 'student',
  onClose,
  afterClose,
}: {
  board: HonorGradeBoard | null;
  groupBoards?: readonly HonorGroupPlanBoard[];
  activeGroupPlanId?: string | null;
  defaultTab?: ClassroomHonorTab;
  onClose: () => void;
  afterClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<ClassroomHonorTab>(defaultTab);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const isOpen = board !== null;

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(defaultTab);
    const preferred = groupBoards.find(item => item.planId === activeGroupPlanId) ?? groupBoards[0];
    setSelectedPlanId(preferred?.planId ?? '');
  }, [isOpen, defaultTab, activeGroupPlanId, groupBoards]);

  const currentGroupPlan = groupBoards.find(item => item.planId === selectedPlanId) ?? groupBoards[0] ?? null;
  const activeBoard = activeTab === 'group' ? (currentGroupPlan?.board ?? null) : board;

  return (
    <Modal
      className="classroom-honor-dialog"
      visible={isOpen}
      onCancel={onClose}
      afterClose={afterClose}
      title={null}
      footer={null}
      closable={false}
      style={{ width: 'min(740px, calc(100vw - 32px))' }}
      autoFocus
      focusLock
      escToExit
      unmountOnExit
    >
      <div className="classroom-honor-shell">
        <header className="classroom-honor-topbar">
          <h2 className="classroom-honor-heading">成长荣誉榜</h2>

          <div className="classroom-honor-tabs" role="tablist" aria-label="荣誉榜类型">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'student'}
              onClick={() => setActiveTab('student')}
              className={`classroom-honor-tab ${activeTab === 'student' ? 'is-active' : ''}`}
            >
              <User size={15} strokeWidth={2.2} />
              <span>学生榜</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'group'}
              onClick={() => setActiveTab('group')}
              className={`classroom-honor-tab ${activeTab === 'group' ? 'is-active' : ''}`}
            >
              <Users size={15} strokeWidth={2.2} />
              <span>小组榜</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭成长荣誉榜"
            className="classroom-honor-close"
          >
            <X size={20} strokeWidth={2.2} />
          </button>
        </header>

        {activeTab === 'group' && groupBoards.length > 1 && (
          <div className="classroom-honor-plan-bar" role="tablist" aria-label="切换分组方案对比">
            {groupBoards.map(item => (
              <button
                key={item.planId}
                type="button"
                role="tab"
                aria-selected={currentGroupPlan?.planId === item.planId}
                onClick={() => setSelectedPlanId(item.planId)}
                className={`classroom-honor-plan-pill ${currentGroupPlan?.planId === item.planId ? 'is-active' : ''}`}
              >
                <span className="truncate">{item.planName}</span>
                <span className="classroom-honor-plan-count">{item.groupCount}组</span>
              </button>
            ))}
          </div>
        )}

        <div className="classroom-honor-body">
          {activeBoard && activeBoard.rows.length > 0 ? (
            <div className="classroom-honor-panel">
              <HonorRankBoard board={activeBoard} />
            </div>
          ) : (
            <div className="classroom-honor-empty">
              <p className="classroom-honor-empty-title">
                {activeTab === 'group'
                  ? (groupBoards.length === 0 ? '当前班级还没有分组方案' : `“${currentGroupPlan?.planName ?? ''}”暂无上榜小组`)
                  : `${board?.name ?? ''}暂无上榜学生`}
              </p>
              <p className="classroom-honor-empty-desc">
                {activeTab === 'group'
                  ? (groupBoards.length === 0 ? '创建分组方案并对小组进行评价后，即可在此按方案查看小组荣誉榜。' : '本学期获得正分的小组将自动按总分进入榜单。')
                  : '本学期获得正分的同学将自动按总分进入榜单。'}
              </p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
