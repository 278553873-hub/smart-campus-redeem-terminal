import { useState } from 'react';
import { createOperationsCustomers, organizationKindLabels, type OperationsCustomers } from './operationsCustomers';
import { defaultAiFeatureIds, normalizeSchoolFeatures, sanitizePersonalServiceConfig, sanitizeSchoolBrandCustomization, sanitizeSchoolServiceConfig } from './operationsSchoolConfig';

const storageKey = 'letu-operations-customers:v1';

const load = (): OperationsCustomers => {
  try {
    const value = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null');
    if ([2, 3, 4, 5, 6, 7, 8].includes(value?.version) && Array.isArray(value.data?.organizations) && Array.isArray(value.data?.schools)) {
      const seed = createOperationsCustomers();
      const organizations = value.data.organizations.filter((item: any) => (
        item && typeof item.id === 'string' && typeof item.name === 'string' &&
        Object.hasOwn(organizationKindLabels, item.kind) && typeof item.administrator === 'string' &&
        typeof item.phone === 'string' && typeof item.createdAt === 'string' &&
        Array.isArray(item.schoolIds) && item.schoolIds.every((id: unknown) => typeof id === 'string') &&
        typeof item.indicatorId === 'string' && ['已开通', '待开通'].includes(item.status)
      )).map((item: any) => {
        const seeded = seed.organizations.find(organization => organization.id === item.id);
        return {
          ...item,
          kind: value.version === 2 && item.kind === 'district' && seeded?.kind === 'city' ? 'city' : item.kind,
          authorizationStartsAt: typeof item.authorizationStartsAt === 'string' ? item.authorizationStartsAt : seeded?.authorizationStartsAt ?? '',
          authorizationEndsAt: typeof item.authorizationEndsAt === 'string' ? item.authorizationEndsAt : seeded?.authorizationEndsAt ?? '',
        };
      });
      const schools = seed.schools.map(school => {
        const stored = value.data.schools.find((item: any) => item?.id === school.id);
        const baseMigratedServiceConfig = stored?.serviceConfig
          ? sanitizeSchoolServiceConfig(stored.serviceConfig, school.serviceConfig)
          : Array.isArray(stored?.enabledFeatures)
            ? {
              ...school.serviceConfig,
              enabledFeatures: normalizeSchoolFeatures(stored.enabledFeatures.filter((id: unknown): id is string => typeof id === 'string')),
            }
            : school.serviceConfig;
        const withAiMigration = value.version < 7
          ? {
            ...baseMigratedServiceConfig,
            enabledFeatures: normalizeSchoolFeatures([...baseMigratedServiceConfig.enabledFeatures, ...defaultAiFeatureIds]),
          }
          : baseMigratedServiceConfig;
        const migratedServiceConfig = value.version < 8
          ? {
            ...withAiMigration,
            enabledFeatures: normalizeSchoolFeatures([...withAiMigration.enabledFeatures, 'term_report']),
          }
          : withAiMigration;
        return {
          ...school,
          indicatorId: typeof stored?.indicatorId === 'string' ? stored.indicatorId : school.indicatorId,
          serviceConfig: migratedServiceConfig,
          brandCustomization: stored?.brandCustomization
            ? sanitizeSchoolBrandCustomization(stored.brandCustomization, school.name)
            : school.brandCustomization,
        };
      });
      const personalServiceConfig = value.data.personalServiceConfig
        ? sanitizePersonalServiceConfig(value.data.personalServiceConfig, seed.personalServiceConfig)
        : seed.personalServiceConfig;
      return { ...seed, personalServiceConfig, schools, organizations };
    }
  } catch { /* 存储不可用或旧数据损坏时仍能打开演示页面。 */ }
  return createOperationsCustomers();
};

export default function useOperationsCustomers() {
  const [data, setData] = useState(load);
  const save = (next: OperationsCustomers) => {
    try { window.localStorage.setItem(storageKey, JSON.stringify({ version: 8, data: next })); }
    catch { throw new Error('保存失败，请检查浏览器存储空间后重试，当前输入已保留。'); }
    setData(next);
  };
  return { data, save };
}
