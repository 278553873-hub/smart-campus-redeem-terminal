
import coverBoy from './resources/boy.png';
import coverGirl from './resources/girl.png';
import studentGirlDefaultAvatar from './resources/student-girl-default-avatar.png';
import subjectReportIcon from './resources/subject-report.png';
import termReportIcon from './resources/term-report.png';
import certificateImg from './resources/certificate.png';
import genericGrowthImg from './resources/generic_growth.png';
import pingpongCertImg from './resources/pingpong_cert.png';
import aiBotImg from './resources/ai-bot.png';
import aiArtBadgeImg from './resources/ai-art-badge.png';
import aiHeadteacherAssistantCharacterImg from './resources/ai-headteacher-assistant-character.png';
import aiHeadteacherAssistantIcon from './resources/ai-headteacher-assistant-icon.png';
import aiPrincipalAssistantCharacterImg from './resources/ai-principal-assistant-character.png';
import aiPrincipalAssistantIcon from './resources/ai-principal-assistant-icon.png';
import teacherMeHeroBg from './resources/teacher-me-hero-bg.png';
import teacherMePageBg from './resources/teacher-me-page-bg.png';
import teacherLoginIconImg from './resources/teacher-login-icon.jpg';
import teacherSchoolAiFeatureImg from './resources/teacher-school-features/ai-assistant-v4.png';
import teacherSchoolIndicatorsFeatureImg from './resources/teacher-school-features/custom-indicators-v4.png';
import teacherSchoolReportsFeatureImg from './resources/teacher-school-features/growth-reports-v4.png';
import teacherSchoolToolsFeatureImg from './resources/teacher-school-features/education-tools-v4.png';
import teacherSchoolFeatureBackgroundImg from './resources/teacher-school-features/school-edition-background-v1.jpg';
import teacherPersonalFeatureBackgroundImg from './resources/teacher-school-features/personal-edition-background-v1.jpg';
import teacherSchoolContactQrImg from './resources/teacher-school-features/school-contact-qr.png';
import teacherDefaultAvatarImg from './resources/teacher-default-avatar.png';
import platformDeyuStarMedalImg from './resources/medals/platform-deyu-star.png';
import platformZhiyuStarMedalImg from './resources/medals/platform-zhiyu-star.png';
import platformTiyuStarMedalImg from './resources/medals/platform-tiyu-star.png';
import platformMeiyuStarMedalImg from './resources/medals/platform-meiyu-star.png';
import platformLaoyuStarMedalImg from './resources/medals/platform-laoyu-star.png';
import semesterThreeGoodMedalImg from './resources/medals/semester-three-good.png';
import semesterCadreMedalImg from './resources/medals/semester-cadre.png';
import semesterYoungPioneerMedalImg from './resources/medals/semester-young-pioneer.png';
import semesterExcellentStudentMedalImg from './resources/medals/semester-excellent-student.png';
import dailyProgressMedalImg from './resources/medals/daily-progress.png';
import dailyDiligentMedalImg from './resources/medals/daily-diligent.png';
import dailyCivilizedMedalImg from './resources/medals/daily-civilized.png';
import dailyDisciplinedMedalImg from './resources/medals/daily-disciplined.png';
import dailyFriendlyMedalImg from './resources/medals/daily-friendly.png';
import activitySportsMedalImg from './resources/medals/activity-sports.png';
import activityArtMedalImg from './resources/medals/activity-art.png';
import activityTechMedalImg from './resources/medals/activity-tech.png';
import activityReadingMedalImg from './resources/medals/activity-reading.png';
import activityPerformanceMedalImg from './resources/medals/activity-performance.png';
import defaultStateWorriedClipboardImg from './resources/default-states/default-state-giraffe-worried-clipboard-3d-color-v1.png';
import defaultStateChairImg from './resources/default-states/default-state-giraffe-chair-3d-color-v1.png';
import defaultStateMagnifierImg from './resources/default-states/default-state-giraffe-magnifier-3d-color-v1.png';
import defaultStateBoxClipboardImg from './resources/default-states/default-state-giraffe-box-clipboard-3d-color-v1.png';
import defaultStateBoardImg from './resources/default-states/default-state-giraffe-board-3d-color-v1.png';
import awardCertificateDefaultMobileImg from './resources/highlight-defaults/award-certificate-default.png';
import dailyDefaultGrowthMobileImg from './resources/highlight-defaults/daily-default-growth.png';
import dailyKindnessCollaborationMobileImg from './resources/highlight-defaults/daily-kindness-collaboration.png';
import dailyClassroomThinkingMobileImg from './resources/highlight-defaults/daily-classroom-thinking.png';
import dailyLaborServiceMobileImg from './resources/highlight-defaults/daily-labor-service.png';
import dailySportsVitalityMobileImg from './resources/highlight-defaults/daily-sports-vitality.png';
import dailyArtCreativityMobileImg from './resources/highlight-defaults/daily-art-creativity.png';
import schoolReportV2Icon from './resources/school-report-v2.png';
import classEvaluationReportIcon from './resources/class-evaluation-report.png';
import termReportV2Icon from './resources/term-report-v2.png';
import meStudentReportGlassIcon from './resources/me-student-report-glass.png';
import meClassReportGlassIcon from './resources/me-class-report-glass.png';
import meTermReportGlassIcon from './resources/me-term-report-glass.png';
import teacherBottomNavRecordActive from './resources/teacher-bottom-navigation/record-active.png';
import teacherBottomNavRecordDefault from './resources/teacher-bottom-navigation/record-default.png';
import teacherBottomNavClassActive from './resources/teacher-bottom-navigation/class-active.png';
import teacherBottomNavClassDefault from './resources/teacher-bottom-navigation/class-default.png';
import teacherBottomNavMeActive from './resources/teacher-bottom-navigation/me-active.png';
import teacherBottomNavMeDefault from './resources/teacher-bottom-navigation/me-default.png';
import classLeaderboardEntryImg from './resources/class-leaderboard-entry-sunset-trophy-art.png';
import {
  studentBoyAvatarGroups,
  studentBoyAvatars,
  studentGirlAvatarGroups,
  studentGirlAvatars,
} from './studentAvatarCatalog';
import {
  studentFaceSampleBoys,
  studentFaceSampleGirls,
} from './studentFaceSampleCatalog';

// Resource file for project images
// Using Base64 SVGs to ensure images always load without external dependencies or local file setup.

const svgPrefix = "data:image/svg+xml;base64,";

// Helper to encode SVG string to Base64
const encodeSVG = (svgString: string) => svgPrefix + btoa(unescape(encodeURIComponent(svgString)));

// 1. Avatars
const genericBoyAvatarSVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="20" fill="#E2E8F0"/>
  <circle cx="50" cy="40" r="18" fill="#94A3B8"/>
  <path d="M25 90 C 25 65, 75 65, 75 90 Z" fill="#94A3B8"/>
</svg>`;

const genericGirlAvatarSVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="20" fill="#FCE7F3"/>
  <circle cx="50" cy="40" r="18" fill="#F472B6"/>
  <path d="M25 90 C 25 65, 75 65, 75 90 Z" fill="#F472B6"/>
</svg>`;

const teacherWangSVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#F8FAFC"/>
  <text x="50" y="65" font-family="sans-serif" font-size="40" text-anchor="middle" fill="#94A3B8" font-weight="bold">王</text>
  <circle cx="50" cy="50" r="45" stroke="#CBD5E1" stroke-width="2" fill="none"/>
</svg>`;

const teacherLinSVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#FFF7ED"/>
  <text x="50" y="65" font-family="sans-serif" font-size="40" text-anchor="middle" fill="#FDBA74" font-weight="bold">林</text>
  <circle cx="50" cy="50" r="45" stroke="#FFEDD5" stroke-width="2" fill="none"/>
</svg>`;

const teacherLiuSVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#F0FDF4"/>
  <text x="50" y="65" font-family="sans-serif" font-size="40" text-anchor="middle" fill="#86EFAC" font-weight="bold">刘</text>
  <circle cx="50" cy="50" r="45" stroke="#DCFCE7" stroke-width="2" fill="none"/>
</svg>`;

// 2. Activities
const activitySportsSVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
  <rect width="600" height="400" fill="#F0F9FF"/>
  <path d="M0 300 L600 300 L600 400 L0 400 Z" fill="#22C55E"/>
  <path d="M50 300 L150 200 L250 300 Z" fill="#16A34A" opacity="0.5"/>
  <path d="M400 300 L500 150 L600 300 Z" fill="#16A34A" opacity="0.5"/>
  <circle cx="100" cy="100" r="40" fill="#FDBA74"/>
  <text x="300" y="200" font-family="sans-serif" font-size="40" text-anchor="middle" fill="#1E3A8A" font-weight="bold" opacity="0.2">SPORTS DAY</text>
  <path d="M50 350 Q300 320 550 350" stroke="white" stroke-width="10" stroke-dasharray="20 20" fill="none"/>
</svg>`;

const activityScienceSVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
  <rect width="600" height="400" fill="#1E293B"/>
  <circle cx="300" cy="200" r="50" fill="#3B82F6"/>
  <ellipse cx="300" cy="200" rx="140" ry="40" stroke="#60A5FA" stroke-width="2" fill="none" transform="rotate(45 300 200)"/>
  <ellipse cx="300" cy="200" rx="140" ry="40" stroke="#60A5FA" stroke-width="2" fill="none" transform="rotate(-45 300 200)"/>
  <circle cx="400" cy="100" r="5" fill="white" opacity="0.8"/>
  <circle cx="100" cy="300" r="8" fill="white" opacity="0.6"/>
  <text x="300" y="350" font-family="sans-serif" font-size="30" text-anchor="middle" fill="#94A3B8" font-weight="bold" opacity="0.5">SCIENCE MUSEUM</text>
</svg>`;

const schoolSchoolSVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
    <rect width="600" height="400" fill="#FFFBEB"/>
    <rect x="150" y="100" width="300" height="300" fill="#FCD34D"/>
    <polygon points="130,100 300,20 470,100" fill="#F59E0B"/>
    <rect x="250" y="250" width="100" height="150" fill="#78350F"/>
    <text x="300" y="80" font-family="sans-serif" font-size="24" text-anchor="middle" fill="#78350F" font-weight="bold">FUTURE SCHOOL</text>
</svg>
`;

export const ASSETS = {
  AVATAR: {
    GENERIC_BOY: encodeSVG(genericBoyAvatarSVG),
    GENERIC_GIRL: encodeSVG(genericGirlAvatarSVG),
    STUDENT_GIRL_DEFAULT: studentGirlDefaultAvatar,
    SYSTEM_BOY_GROUPS: studentBoyAvatarGroups,
    SYSTEM_BOYS: studentBoyAvatars,
    SYSTEM_GIRL_GROUPS: studentGirlAvatarGroups,
    SYSTEM_GIRLS: studentGirlAvatars,
    FACE_SAMPLE_BOYS: studentFaceSampleBoys,
    FACE_SAMPLE_GIRLS: studentFaceSampleGirls,
    TEACHER_WANG: encodeSVG(teacherWangSVG),
    TEACHER_LIN: encodeSVG(teacherLinSVG),
    TEACHER_LIU: encodeSVG(teacherLiuSVG),
    TEACHER_DEFAULT: teacherDefaultAvatarImg,
  },
  COVER: {
    BOY: coverBoy,
    GIRL: coverGirl
  },
  ACTIVITY: {
    SPORTS: encodeSVG(activitySportsSVG),
    SCIENCE: encodeSVG(activityScienceSVG),
    SCHOOL: encodeSVG(schoolSchoolSVG),
  },
  CLASS: {
    LEADERBOARD_ENTRY: classLeaderboardEntryImg,
  },
  MANAGEMENT: {
    SUBJECT: subjectReportIcon,
    TERM: termReportIcon,
    SCHOOL_REPORT_V2: schoolReportV2Icon,
    CLASS_EVALUATION_REPORT: classEvaluationReportIcon,
    TERM_REPORT_V2: termReportV2Icon,
    ME_STUDENT_REPORT_GLASS: meStudentReportGlassIcon,
    ME_CLASS_REPORT_GLASS: meClassReportGlassIcon,
    ME_TERM_REPORT_GLASS: meTermReportGlassIcon,
    AI_BOT: aiBotImg,
    AI_ART_BADGE: aiArtBadgeImg,
    AI_HEADTEACHER_ASSISTANT_CHARACTER: aiHeadteacherAssistantCharacterImg,
    AI_HEADTEACHER_ASSISTANT: aiHeadteacherAssistantIcon,
    AI_PRINCIPAL_ASSISTANT_CHARACTER: aiPrincipalAssistantCharacterImg,
    AI_PRINCIPAL_ASSISTANT: aiPrincipalAssistantIcon,
    TEACHER_ME_HERO_BG: teacherMeHeroBg,
    TEACHER_ME_PAGE_BG: teacherMePageBg,
    TEACHER_LOGIN_ICON: teacherLoginIconImg,
    TEACHER_SCHOOL_AI_FEATURE: teacherSchoolAiFeatureImg,
    TEACHER_SCHOOL_INDICATORS_FEATURE: teacherSchoolIndicatorsFeatureImg,
    TEACHER_SCHOOL_REPORTS_FEATURE: teacherSchoolReportsFeatureImg,
    TEACHER_SCHOOL_TOOLS_FEATURE: teacherSchoolToolsFeatureImg,
    TEACHER_SCHOOL_FEATURE_BACKGROUND: teacherSchoolFeatureBackgroundImg,
    TEACHER_PERSONAL_FEATURE_BACKGROUND: teacherPersonalFeatureBackgroundImg,
    TEACHER_SCHOOL_CONTACT_QR: teacherSchoolContactQrImg,
  },
  MEDALS: {
    PLATFORM_DEYU_STAR: platformDeyuStarMedalImg,
    PLATFORM_ZHIYU_STAR: platformZhiyuStarMedalImg,
    PLATFORM_TIYU_STAR: platformTiyuStarMedalImg,
    PLATFORM_MEIYU_STAR: platformMeiyuStarMedalImg,
    PLATFORM_LAOYU_STAR: platformLaoyuStarMedalImg,
    SEMESTER_THREE_GOOD: semesterThreeGoodMedalImg,
    SEMESTER_CADRE: semesterCadreMedalImg,
    SEMESTER_YOUNG_PIONEER: semesterYoungPioneerMedalImg,
    SEMESTER_EXCELLENT_STUDENT: semesterExcellentStudentMedalImg,
    DAILY_PROGRESS: dailyProgressMedalImg,
    DAILY_DILIGENT: dailyDiligentMedalImg,
    DAILY_CIVILIZED: dailyCivilizedMedalImg,
    DAILY_DISCIPLINED: dailyDisciplinedMedalImg,
    DAILY_FRIENDLY: dailyFriendlyMedalImg,
    ACTIVITY_SPORTS: activitySportsMedalImg,
    ACTIVITY_ART: activityArtMedalImg,
    ACTIVITY_TECH: activityTechMedalImg,
    ACTIVITY_READING: activityReadingMedalImg,
    ACTIVITY_PERFORMANCE: activityPerformanceMedalImg,
  },
  TEACHER_BOTTOM_NAVIGATION: {
    RECORD: {
      ACTIVE: teacherBottomNavRecordActive,
      DEFAULT: teacherBottomNavRecordDefault,
    },
    CLASS: {
      ACTIVE: teacherBottomNavClassActive,
      DEFAULT: teacherBottomNavClassDefault,
    },
    ME: {
      ACTIVE: teacherBottomNavMeActive,
      DEFAULT: teacherBottomNavMeDefault,
    },
  },
  DEFAULT_STATE: {
    WORRIED_CLIPBOARD: defaultStateWorriedClipboardImg,
    CHAIR: defaultStateChairImg,
    MAGNIFIER: defaultStateMagnifierImg,
    BOX_CLIPBOARD: defaultStateBoxClipboardImg,
    BOARD: defaultStateBoardImg,
  },
  HIGHLIGHTS: {
    CERTIFICATE: certificateImg,
    GENERIC_GROWTH: genericGrowthImg,
    PINGPONG_CERT: pingpongCertImg,
  },
  HIGHLIGHT_DEFAULTS: {
    'award-certificate-default': awardCertificateDefaultMobileImg,
    'daily-default-growth': dailyDefaultGrowthMobileImg,
    'daily-kindness-collaboration': dailyKindnessCollaborationMobileImg,
    'daily-classroom-thinking': dailyClassroomThinkingMobileImg,
    'daily-labor-service': dailyLaborServiceMobileImg,
    'daily-sports-vitality': dailySportsVitalityMobileImg,
    'daily-art-creativity': dailyArtCreativityMobileImg,
  }
};
