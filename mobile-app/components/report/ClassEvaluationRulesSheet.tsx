import React from "react";
import { teacherMobileYellowSheetVariables } from "../../styles/teacherMobileYellowTheme";
import MobileBottomSheet from "../ui/MobileBottomSheet";
import MobileSunlitSheetHeader from "../ui/MobileSunlitSheetHeader";

interface ClassEvaluationRulesSheetProps {
  open: boolean;
  onClose: () => void;
}

export const ClassEvaluationRulesContent: React.FC = () => (
  <div className="tm-gold-sheet-body tm-bottom-action-safe-area class-report-v2-rules-body">
    <p className="class-report-v2-rule-premise">
      ※ 假设当前学校设置的考核方式 = 按周
    </p>

    <section className="class-report-v2-rule-card">
      <h3 className="class-report-v2-rule-title">
        1. 日榜、月榜、学期榜的「净得分」排名
      </h3>
      <p className="class-report-v2-rule-desc">
        不计基础分、不设上下限，按周期内「表扬加分 - 待改进扣分」计算。
      </p>
      <p className="class-report-v2-rule-example">
        例：表扬 +2 分、待改进 -5 分，净得分计 -3 分。
      </p>
    </section>

    <section className="class-report-v2-rule-card">
      <h3 className="class-report-v2-rule-title">2. 周榜的「总分」排名</h3>
      <p className="class-report-v2-rule-desc">
        各指标按「基础分 + 表扬 - 待改进」计算，超出上下限按上下限计，汇总为总分。
      </p>
      <p className="class-report-v2-rule-example">
        例：某项基础分 20（范围 0–20），连扣 25 分按 0 分计。
      </p>
    </section>

    <section className="class-report-v2-rule-card">
      <h3 className="class-report-v2-rule-title">3. 所有榜的「扣分」排名</h3>
      <p className="class-report-v2-rule-desc">
        统计周期内「待改进」实际扣分总和，不被表扬抵消，也不受指标下限封顶。
      </p>
      <p className="class-report-v2-rule-example">
        例：表扬 +1 分、待改进 -3 分，扣分计 3 分。
      </p>
    </section>
  </div>
);

const ClassEvaluationRulesSheet: React.FC<ClassEvaluationRulesSheetProps> = ({
  open,
  onClose,
}) => (
  <MobileBottomSheet
    sheetClassName="class-report-v2-sheet tm-gold-sheet"
    themeVariables={teacherMobileYellowSheetVariables as React.CSSProperties}
    showHandle={false}
    contentLayout="scroll"
    contentInset="none"
    flushContentBottom
    open={open}
    title="计分规则说明"
    header={
      <MobileSunlitSheetHeader
        title="计分规则说明"
        onClose={onClose}
      />
    }
    onClose={onClose}
    size="content"
  >
    <ClassEvaluationRulesContent />
  </MobileBottomSheet>
);

export default ClassEvaluationRulesSheet;
