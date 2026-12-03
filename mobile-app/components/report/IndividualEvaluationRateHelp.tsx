import React from 'react';
import MobilePressHelp from '../ui/MobilePressHelp';

export default function IndividualEvaluationRateHelp({
    themeVariables,
}: {
    themeVariables?: React.CSSProperties;
}) {
    return (
        <MobilePressHelp
            label="个评率"
            title="个评率计算口径"
            description="个评率＝仅评价1名学生的次数 ÷ 全部评价次数 × 100%。"
            themeVariables={themeVariables}
        />
    );
}
