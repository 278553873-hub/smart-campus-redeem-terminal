import React from 'react';
import MobilePressHelp from '../ui/MobilePressHelp';

export default function IndividualEvaluationRateHelp({
    themeVariables,
    variant = 'labeled',
    size = 'default',
}: {
    themeVariables?: React.CSSProperties;
    variant?: 'labeled' | 'icon';
    size?: 'default' | 'compact';
}) {
    return (
        <MobilePressHelp
            variant={variant}
            size={size}
            label="个评率"
            title="个评率计算口径"
            ariaLabel={variant === 'icon' ? '查看个评率计算口径' : undefined}
            description="个评率＝仅评价1名学生的次数 ÷ 全部评价次数 × 100%。"
            themeVariables={themeVariables}
        />
    );
}
