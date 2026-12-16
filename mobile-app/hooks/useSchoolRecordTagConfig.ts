import { useCallback, useEffect, useState } from 'react';
import {
    loadSchoolRecordTagConfig,
    saveSchoolRecordTagConfig,
    subscribeSchoolRecordTagConfig,
} from '../../shared/recordTagStore';
import type { SchoolRecordTagConfig } from '../../shared/recordTags';

export const useSchoolRecordTagConfig = () => {
    const [config, setConfig] = useState<SchoolRecordTagConfig>(() => loadSchoolRecordTagConfig());

    useEffect(() => subscribeSchoolRecordTagConfig(next => setConfig(next)), []);

    const updateConfig = useCallback((
        updater: SchoolRecordTagConfig | ((current: SchoolRecordTagConfig) => SchoolRecordTagConfig),
    ) => {
        const current = loadSchoolRecordTagConfig();
        const next = typeof updater === 'function' ? updater(current) : updater;
        const saved = saveSchoolRecordTagConfig(next);
        setConfig(saved);
        return saved;
    }, []);

    return {
        config,
        tags: config.tags,
        assistantSuggestedQuestions: config.assistantSuggestedQuestions,
        updateConfig,
    };
};
