import musicActivityPhoto from '../../../assets/resources/highlight-defaults/daily-kindness-collaboration.png';
import artActivityPhoto from '../../../assets/resources/highlight-defaults/daily-art-creativity.png';
import scienceExperimentPhoto from '../../../assets/resources/highlight-defaults/daily-classroom-thinking.png';
import peExercisePhoto from '../../../assets/resources/highlight-defaults/daily-sports-vitality.png';
import laborHouseworkPhoto from '../../../assets/resources/highlight-defaults/daily-labor-service.png';

/**
 * 草堂小学定制版「家校联动加 1 星」演示态家长上传示例照片（音乐、美术、科学、体育与健康、劳动 5 科）
 */
export const CAOTANG_PARENT_BONUS_SAMPLE_PHOTOS = {
  music: musicActivityPhoto,
  art: artActivityPhoto,
  science: scienceExperimentPhoto,
  pe: peExercisePhoto,
  labor: laborHouseworkPhoto,
} as const;
