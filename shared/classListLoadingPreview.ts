/** 教师端班级、团队与学生名单共用的模拟首载时长。 */
export const LIST_DEMO_LOAD_MS = 500;

/** 只保存在当前页面内存，刷新或重新打开演示会清空；不代表线上数据缓存。 */
export const createClassListLoadingPreviewSession = () => {
  const completedKeys = new Set<string>();
  return {
    hasLoaded: (key: string) => completedKeys.has(key),
    complete: (key: string) => { completedKeys.add(key); },
  };
};

export const classListLoadingPreviewSession = createClassListLoadingPreviewSession();
