import { useEffect, useState } from 'react';
import {
  OPERATIONS_TODOS_EVENT,
  OPERATIONS_TODOS_STORAGE_KEY,
} from '../../shared/termReportApplicationStore';
import {
  createOperationsTodos,
  operationsTodoStatuses,
  type OperationsTodosState,
} from './operationsTodos';

const storageKey = OPERATIONS_TODOS_STORAGE_KEY;

const isValidStatus = (value: unknown) => (
  typeof value === 'string' && operationsTodoStatuses.includes(value as any)
);

const load = (): OperationsTodosState => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null');
    if (
      parsed?.version === 1
      && Array.isArray(parsed.data?.feedbacks)
      && Array.isArray(parsed.data?.termReportApplications)
    ) {
      const feedbacks = parsed.data.feedbacks.filter((item: any) => (
        item && typeof item.id === 'number' && typeof item.schoolName === 'string'
        && ['学校版', '个人版'].includes(item.edition) && typeof item.teacherName === 'string'
        && typeof item.phone === 'string' && typeof item.content === 'string'
        && typeof item.submittedAt === 'string' && isValidStatus(item.status)
      ));
      const termReportApplications = parsed.data.termReportApplications.filter((item: any) => (
        item && typeof item.id === 'string' && typeof item.schoolId === 'string'
        && typeof item.schoolName === 'string' && typeof item.termName === 'string'
        && typeof item.applicantName === 'string' && typeof item.phone === 'string'
        && typeof item.studentCount === 'number' && typeof item.appliedAt === 'string'
        && isValidStatus(item.status)
      )).map((item: any) => ({
        ...item,
        edition: ['学校版', '个人版'].includes(item.edition) ? item.edition : '学校版',
      }));
      return { feedbacks, termReportApplications };
    }
  } catch { /* 存储不可用时回退至默认演示数据 */ }
  return createOperationsTodos();
};

export default function useOperationsTodos() {
  const [todos, setTodos] = useState<OperationsTodosState>(load);

  useEffect(() => {
    const sync = () => setTodos(load());
    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey) sync();
    };
    window.addEventListener(OPERATIONS_TODOS_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(OPERATIONS_TODOS_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const saveTodos = (next: OperationsTodosState) => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ version: 1, data: next }));
      window.dispatchEvent(new CustomEvent(OPERATIONS_TODOS_EVENT));
    } catch { /* 忽略本地存储空间不足，保持内存态可用 */ }
    setTodos(next);
  };
  return { todos, saveTodos };
}
