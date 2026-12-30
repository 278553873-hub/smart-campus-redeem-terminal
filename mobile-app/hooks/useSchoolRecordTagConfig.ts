import { useCallback, useEffect, useState } from 'react';
import {
    loadSchoolRecordTagConfig,
    saveSchoolRecordTagConfig,
    subscribeSchoolRecordTagConfig,
} from '../../shared/recordTagStore';
import {
    RECORD_TAGS_FEATURE_ENABLED,
    type SchoolRecordTagConfig,
} from '../../shared/recordTags';

const EMPTY_RECORD_TAGS: SchoolRecordTagConfig['tags'] = [];
const EMPTY_ASSISTANT_TAG_QUESTIONS: SchoolRecordTagConfig['assistantSuggestedQuestions'] = {
    headteacher: [],
    principal: [],
};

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
        tags: RECORD_TAGS_FEATURE_ENABLED ? config.tags : EMPTY_RECORD_TAGS,
        assistantSuggestedQuestions: RECORD_TAGS_FEATURE_ENABLED
            ? config.assistantSuggestedQuestions
            : EMPTY_ASSISTANT_TAG_QUESTIONS,
        updateConfig,
    };
};
