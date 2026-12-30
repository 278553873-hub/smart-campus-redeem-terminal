import React from 'react';
import type { CaotangCardPatternVariant } from '../../../../shared/termReportCardPatterns';

export type CustomFootprintCardPatternVariant = CaotangCardPatternVariant;

interface CustomFootprintCardPatternProps {
  variant: CustomFootprintCardPatternVariant;
}

/**
 * 草堂小学定制版卡片底层绘本花纹系统：
 * - 严格位于卡片最底层（z-index: 0，不占布局空间、不干扰正文阅读）；
 * - 结合极轻清透淡彩角晕与细腻手绘矢量底纹，让每一张纯白卡片都像一页温暖、有童趣的成长手账纸。
 */
const CustomFootprintCardPattern: React.FC<CustomFootprintCardPatternProps> = ({ variant }) => {
  return (
    <div
      className={`tm-cf-card-pattern tm-cf-card-pattern--${variant}`}
      aria-hidden="true"
    >
      {variant === 'letter' && (
        <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--top" viewBox="0 0 360 120" preserveAspectRatio="xMidYMin meet" fill="none">
          <path
            d="M244 16c28 4 50 18 72 42"
            stroke="#59C48F"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeDasharray="3.5 5"
            opacity="0.34"
          />
          <path
            d="M316 14c10 4 17 13 18 24-11 0-20-6-23-16-1-3 1-9 5-8z"
            fill="#6FD4A1"
            opacity="0.22"
          />
          <path
            d="M334 40c8-5 17-5 24 0-5 8-14 11-23 7-3-1.4-3.4-5.2-1-7z"
            fill="#9CE4BF"
            opacity="0.28"
          />
          <circle cx="294" cy="36" r="2.8" fill="#F5BC4D" opacity="0.4" />
          <circle cx="342" cy="64" r="2.2" fill="#F07B72" opacity="0.34" />
        </svg>
      )}

      {variant === 'growth' && (
        <>
          <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--top" viewBox="0 0 360 110" preserveAspectRatio="xMidYMin meet" fill="none">
            <path
              d="M236 10c32 10 58 28 84 62"
              stroke="#63B6F6"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeDasharray="3 5.5"
              opacity="0.34"
            />
            <path
              d="M324 22l2.6 6.2 6.2 2.6-6.2 2.6-2.6 6.2-2.6-6.2-6.2-2.6 6.2-2.6 2.6-6.2z"
              fill="#F6C14A"
              opacity="0.44"
            />
            <circle cx="298" cy="46" r="3" fill="#63C794" opacity="0.3" />
            <circle cx="342" cy="58" r="2.2" fill="#F07D72" opacity="0.34" />
          </svg>
          <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--bottom" viewBox="0 0 360 90" preserveAspectRatio="xMidYMax meet" fill="none">
            <path
              d="M14 70c10-12 24-16 38-12-4 13-16 20-30 19-5-.4-10-3.8-8-7z"
              fill="#7AD8A8"
              opacity="0.22"
            />
            <path
              d="M44 48c7-7 16-8 24-4-4 8-12 12-20 9-3-1-5-3-4-5z"
              fill="#A6E8C6"
              opacity="0.28"
            />
            <circle cx="26" cy="36" r="2.6" fill="#6BB6F8" opacity="0.34" />
            <circle cx="332" cy="64" r="14" stroke="#6CCFA0" strokeWidth="1.4" strokeDasharray="3 4" opacity="0.28" />
            <circle cx="312" cy="78" r="4" fill="#F8CB64" opacity="0.3" />
          </svg>
        </>
      )}

      {variant === 'subjects' && (
        <>
          <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--top" viewBox="0 0 360 72" preserveAspectRatio="xMidYMin meet" fill="none">
            <circle cx="308" cy="20" r="4" fill="#62C997" opacity="0.24" />
            <circle cx="332" cy="32" r="2.6" fill="#63B3F6" opacity="0.34" />
            <path
              d="M342 14l2 4.8 4.8 2-4.8 2-2 4.8-2-4.8-4.8-2 4.8-2 2-4.8z"
              fill="#F27C72"
              opacity="0.36"
            />
            <rect x="278" y="24" width="6" height="6" rx="2" transform="rotate(22 278 24)" fill="#F6C355" opacity="0.34" />
          </svg>
          <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--bottom" viewBox="0 0 360 44" preserveAspectRatio="xMidYMax meet" fill="none">
            <path
              d="M12 30c14-6 28 4 42-2s28 4 42-2"
              stroke="#6DCBA0"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.24"
            />
            <circle cx="338" cy="26" r="3.2" fill="#68B5F7" opacity="0.28" />
            <rect x="316" y="20" width="5.5" height="5.5" rx="1.8" transform="rotate(-18 316 20)" fill="#F7C558" opacity="0.32" />
          </svg>
        </>
      )}

      {variant === 'moments' && (
        <>
          <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--top" viewBox="0 0 360 80" preserveAspectRatio="xMidYMin meet" fill="none">
            <circle cx="328" cy="26" r="4.5" fill="#F8A8A0" opacity="0.26" />
            <circle cx="336" cy="22" r="4.5" fill="#F8A8A0" opacity="0.24" />
            <circle cx="334" cy="32" r="4.5" fill="#F8A8A0" opacity="0.24" />
            <circle cx="326" cy="32" r="4.5" fill="#F8A8A0" opacity="0.22" />
            <circle cx="331" cy="28" r="2.4" fill="#F7C75C" opacity="0.54" />
            <path
              d="M270 16c18 10 34 12 52 6"
              stroke="#F29B8E"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeDasharray="3 5"
              opacity="0.3"
            />
            <path
              d="M302 36l2 4.6 4.6 2-4.6 2-2 4.6-2-4.6-4.6-2 4.6-2 2-4.6z"
              fill="#F6C14A"
              opacity="0.4"
            />
          </svg>
          <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--bottom" viewBox="0 0 360 40" preserveAspectRatio="xMidYMax meet" fill="none">
            <circle cx="24" cy="22" r="3" fill="#66C999" opacity="0.26" />
            <circle cx="38" cy="28" r="2" fill="#F39B8F" opacity="0.3" />
          </svg>
        </>
      )}

      {variant === 'overall' && (
        <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--bottom" viewBox="0 0 360 96" preserveAspectRatio="xMidYMax meet" fill="none">
          <path
            d="M268 84c24-8 48-24 72-52"
            stroke="#58C18D"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.28"
          />
          <path
            d="M294 70c6-9 16-12 24-9-2 10-10 16-20 15-4-.3-6-3-4-6z"
            fill="#6AD09D"
            opacity="0.22"
          />
          <path
            d="M318 50c5-8 14-11 22-8-2 9-9 15-18 14-4-.3-6-3-4-6z"
            fill="#93DFB9"
            opacity="0.28"
          />
          <path
            d="M332 24l2.2 5.2 5.2 2.2-5.2 2.2-2.2 5.2-2.2-5.2-5.2-2.2 5.2-2.2 2.2-5.2z"
            fill="#F6C14A"
            opacity="0.38"
          />
          <circle cx="282" cy="62" r="2.4" fill="#F2857B" opacity="0.32" />
        </svg>
      )}

      {variant === 'advice' && (
        <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--top" viewBox="0 0 360 76" preserveAspectRatio="xMidYMin meet" fill="none">
          <path
            d="M244 38c20-2 38-10 56-22"
            stroke="#5FAEF4"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeDasharray="3.5 4.5"
            opacity="0.36"
          />
          <path
            d="M306 14l22-6-10 20-4-7.5-8-6.5z"
            fill="#88C8FA"
            opacity="0.28"
          />
          <path
            d="M314 20.5L328 8"
            stroke="#4EA2EE"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.4"
          />
          <circle cx="340" cy="36" r="2.6" fill="#F6C355" opacity="0.4" />
          <circle cx="288" cy="40" r="2" fill="#63C794" opacity="0.34" />
        </svg>
      )}

      {variant === 'family' && (
        <svg className="tm-cf-card-pattern__svg tm-cf-card-pattern__svg--top" viewBox="0 0 360 76" preserveAspectRatio="xMidYMin meet" fill="none">
          <path
            d="M318 22c-2.6-4.2-8.8-4.2-11.2 0-2.4 4.1 1.4 9.2 11.2 14.4 9.8-5.2 13.6-10.3 11.2-14.4-2.4-4.2-8.6-4.2-11.2 0z"
            fill="#F6968C"
            opacity="0.24"
          />
          <path
            d="M337 32c-1.8-2.8-5.8-2.8-7.4 0-1.6 2.8 1 6.2 7.4 9.6 6.4-3.4 9-6.8 7.4-9.6-1.6-2.8-5.6-2.8-7.4 0z"
            fill="#66C999"
            opacity="0.26"
          />
          <path
            d="M276 28c10-6 20-7 30-2"
            stroke="#F29B8E"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeDasharray="3 4.5"
            opacity="0.32"
          />
          <circle cx="294" cy="40" r="2.4" fill="#F6C355" opacity="0.38" />
        </svg>
      )}
    </div>
  );
};

export default CustomFootprintCardPattern;
