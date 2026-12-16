import React from 'react';

export interface StarRatingRowProps {
  /** 当前实心星数量（0–max） */
  value: number;
  /** 满星数量，默认 5 颗 */
  max?: number;
  /** 尺寸规格：sm 用于紧凑卡片，md 用于学科详情星星榜 */
  size?: 'sm' | 'md';
  /** 是否在右侧附带数字分数（如 3/5） */
  showScoreText?: boolean;
  /** 教师端编辑态可点击每颗星设置星级（1–max，点击当前唯一 1 星可归 0） */
  editable?: boolean;
  dimensionLabel?: string;
  onChange?: (nextStars: number) => void;
  className?: string;
}

/**
 * 学科评价星星展示与编辑组件（满星 5 颗）：
 * 当前 N 星显示 N 颗无边框饱满小红星 + (5 - N) 颗红色虚线空心星；
 * 教师端进入编辑态时支持直接点选调整星级。
 */
const StarRatingRow: React.FC<StarRatingRowProps> = ({
  value,
  max = 5,
  size = 'md',
  showScoreText = false,
  editable = false,
  dimensionLabel = '当前维度',
  onChange,
  className = '',
}) => {
  const safeMax = Math.max(1, Math.round(max));
  const filledCount = Math.min(safeMax, Math.max(0, Math.round(value)));
  const iconSize = size === 'sm' ? 14 : 20;

  if (editable && onChange) {
    return (
      <div
        className={`tm-cf-stars tm-cf-stars--${size} tm-cf-stars--editable ${className}`.trim()}
        role="group"
        aria-label={`编辑${dimensionLabel}星级，当前${filledCount}星，满分${safeMax}星`}
      >
        <span className="tm-cf-stars__icons">
          {Array.from({ length: safeMax }, (_, index) => {
            const starNumber = index + 1;
            const isFilled = index < filledCount;
            return (
              <button
                key={index}
                type="button"
                onClick={() => onChange(starNumber === filledCount && starNumber === 1 ? 0 : starNumber)}
                className="tm-cf-star-btn"
                aria-label={`将${dimensionLabel}设为${starNumber}星`}
                aria-pressed={isFilled}
              >
                <svg
                  width={iconSize}
                  height={iconSize}
                  viewBox="0 0 24 24"
                  className={`tm-cf-star ${isFilled ? 'tm-cf-star--filled' : 'tm-cf-star--empty'}`}
                  aria-hidden="true"
                >
                  <path
                    d="M12 2.4l2.86 5.79 6.39.93-4.62 4.51 1.09 6.36L12 16.98l-5.72 3.01 1.09-6.36-4.62-4.51 6.39-.93L12 2.4z"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            );
          })}
        </span>
        {showScoreText && (
          <span className="tm-cf-stars__score tm-numeral" aria-hidden="true">
            {filledCount}/{safeMax}
          </span>
        )}
      </div>
    );
  }

  return (
    <span
      className={`tm-cf-stars tm-cf-stars--${size} ${className}`.trim()}
      role="img"
      aria-label={`${filledCount}颗实心红星，${safeMax - filledCount}颗红色虚线空星，满分${safeMax}星`}
    >
      <span className="tm-cf-stars__icons" aria-hidden="true">
        {Array.from({ length: safeMax }, (_, index) => {
          const isFilled = index < filledCount;
          return (
            <svg
              key={index}
              width={iconSize}
              height={iconSize}
              viewBox="0 0 24 24"
              className={`tm-cf-star ${isFilled ? 'tm-cf-star--filled' : 'tm-cf-star--empty'}`}
            >
              <path
                d="M12 2.4l2.86 5.79 6.39.93-4.62 4.51 1.09 6.36L12 16.98l-5.72 3.01 1.09-6.36-4.62-4.51 6.39-.93L12 2.4z"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          );
        })}
      </span>
      {showScoreText && (
        <span className="tm-cf-stars__score tm-numeral" aria-hidden="true">
          {filledCount}/{safeMax}
        </span>
      )}
    </span>
  );
};

export default StarRatingRow;
