/**
 * 成长光芒图 · Lightfall 灵感原生 WebGL2（GLSL 300 es）双主题光学光瀑引擎
 *
 * 核心特性：
 * - 借鉴 React Bits Lightfall：多层极坐标流光丝带通道（Light Lanes）、空间纵深透视、
 *   入场高速减速（Intro）、指尖/光标水晶透镜折射（Lens）与长按光瀑跃迁（Hold-to-Warp）；
 * - 原生双主题实时无损切换：
 *   1) 'cosmic'（深穹光瀑）：深暖琥珀星穹 + ACES 电影级加色流光 + 璀璨 GPU 发光星尘；
 *   2) 'morning'（晨曦浅底）：纯白卡片无缝边缘消融 + 丝绸晨光琥珀光瀑 + 晴空蓝期初环；
 * - 强化“期初 vs 期末”对比：期初环内呈静谧晴空蓝流光，跨过期初环向外瞬间加速绽放为炽热暖金光瀑。
 */

export const MAX_RADIANCE_RAYS = 12;

export type GrowthRadianceVisualTheme = 'cosmic' | 'morning';

export interface RadianceWebGL2RaySpec {
  angle: number;
  endRadiusNorm: number;
  startRadiusNorm: number;
  isCore: boolean;
}

export interface RadianceWebGL2State {
  rays: readonly RadianceWebGL2RaySpec[];
  hasStartData: boolean;
  showStartAura: boolean;
  selectedIndex: number;
  theme: GrowthRadianceVisualTheme;
}

export interface GrowthRadianceWebGL2Controller {
  updateState: (next: RadianceWebGL2State) => void;
  triggerReplay: (onComplete?: () => void) => void;
  destroy: () => void;
}

const SUN_RADIUS_NORM = 22 / 160;

const FULLSCREEN_VERT_SRC = `#version 300 es
precision highp float;

const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

out vec2 vUv;

void main() {
  vec2 pos = POS[gl_VertexID];
  vUv = pos;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const CORONA_FRAG_SRC = `#version 300 es
precision highp float;
precision highp int;

#define MAX_RAYS 12
#define PI 3.14159265359
#define TAU 6.28318530718

in vec2 vUv;
out vec4 fragColor;

uniform float uTime;
uniform float uFlowDistance;
uniform float uWarp;
uniform float uSunRadius;
uniform int uRayCount;
uniform float uRayAngles[MAX_RAYS];
uniform float uCurrentRadii[MAX_RAYS];
uniform float uStartRadii[MAX_RAYS];
uniform float uIsCore[MAX_RAYS];
uniform int uSelectedIndex;
uniform float uHasStart;
uniform float uStartVisibility;
uniform float uReplayPulse;
uniform float uReducedMotion;
uniform float uLightMode; // 0.0 = 深穹光瀑 (cosmic), 1.0 = 晨曦浅底 (morning)
uniform vec2 uPointer;    // 归一化 UV [-1, 1]
uniform float uPointerActive;

float hash11(float n) {
  return fract(sin(n * 127.1 + 311.7) * 43758.5453123);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * noise2D(p);
    p = rot * p * 2.02 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return value;
}

// 角度插值：根据屏幕极角 theta（-PI/2 正上方，顺时针递增）采样平滑包络半径
float sampleEnvelope(float theta, float radii[MAX_RAYS], float valleyFactor) {
  if (uRayCount <= 0) return 0.45;
  float n = float(uRayCount);
  float stepAng = TAU / n;
  float rel = mod(theta + PI * 0.5 + TAU * 4.0, TAU);
  float idxF = floor(rel / stepAng);
  int idx = int(mod(idxF, n));
  int nextIdx = int(mod(idxF + 1.0, n));
  float t = clamp((rel - idxF * stepAng) / stepAng, 0.0, 1.0);

  float rA = radii[0];
  float rB = radii[0];
  for (int i = 0; i < MAX_RAYS; i++) {
    if (i == idx) rA = radii[i];
    if (i == nextIdx) rB = radii[i];
  }

  float smoothT = 0.5 - 0.5 * cos(t * PI);
  float interp = mix(rA, rB, smoothT);
  float valleyDip = sin(t * PI);
  float harmonic = 1.0 - (1.0 - valleyFactor) * pow(max(valleyDip, 0.0), 1.45);
  return interp * harmonic;
}

// Lightfall 核心：极坐标多通道丝绸流光带（长曝光头亮尾柔的放射光瀑）
float computeLightfallStreaks(
  float theta,
  float r,
  float lanes,
  float flowDist,
  float warp,
  float speedMul,
  float widthSharpness,
  float seedOffset
) {
  float normAng = mod(theta + PI * 0.5 + TAU * 4.0, TAU) / TAU;
  float laneCoord = normAng * lanes;
  float laneId = floor(laneCoord);
  float laneF = fract(laneCoord) - 0.5;

  // 每条光道拥有独立随机相位、速度与丝带粗细
  float h1 = hash11(laneId + seedOffset);
  float h2 = hash11(laneId * 1.73 + seedOffset + 19.3);
  float h3 = hash11(laneId * 2.91 + seedOffset + 41.7);

  // 光丝横向柔和轮廓（中心极亮、两侧丝滑过渡）
  float halfWidth = mix(0.14, 0.34, h2);
  float across = exp(-pow(laneF / halfWidth, 2.0) * widthSharpness);

  // 透视深度压缩：靠近太阳更紧凑，向外加速舒展拉长（类似 Lightfall 曲面隧道透视）
  float depth = pow(max(r - uSunRadius * 0.65, 0.001), 0.78) * (4.6 - warp * 1.65);
  float travel = depth - flowDist * speedMul * (0.72 + h1 * 0.78) + h3 * 12.0;

  // 重复的流光段：头部锐亮、尾部拖出长长丝绸余晖（长按 warp 时拖尾明显拉长）
  float cell = fract(travel * (0.55 - warp * 0.16));
  float head = smoothstep(1.0, 0.86, cell);
  float tail = pow(cell, mix(2.2, 0.85, warp));
  float pulse = head * tail;

  // 叠加第二层错拍微流，避免光道出现空档显得稀疏
  float cell2 = fract(travel * 0.36 + h2 * 5.7);
  float pulse2 = smoothstep(1.0, 0.82, cell2) * pow(cell2, mix(1.9, 0.8, warp)) * 0.65;

  return across * (0.24 + 0.85 * max(pulse, pulse2)) * (0.65 + 0.35 * h1);
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec2 rawP = vUv;
  float animT = uReducedMotion > 0.5 ? 2.2 : uTime;
  float flowDist = uReducedMotion > 0.5 ? 2.6 : uFlowDistance;
  float pulse = uReducedMotion > 0.5 ? 0.0 : sin(animT * 1.5);

  // Lightfall 光学水晶透镜交互：手指/鼠标滑过时柔和弯折附近光丝并局部提亮
  vec2 toPtr = rawP - uPointer;
  float ptrDist = length(toPtr);
  float lensWeight = exp(-pow(ptrDist / 0.42, 2.0)) * uPointerActive;
  vec2 p = rawP - toPtr * (0.20 * lensWeight);

  float r = length(p);
  float rawR = length(rawP);
  float theta = atan(-p.y, p.x);
  float rawTheta = atan(-rawP.y, rawP.x);

  float coronaMainR = sampleEnvelope(theta, uCurrentRadii, 0.72);
  float coronaOuterR = sampleEnvelope(theta, uCurrentRadii, 0.78) * (1.12 + pulse * 0.014 + uWarp * 0.05);
  float startEnvR = sampleEnvelope(rawTheta, uStartRadii, 0.85);
  float startEnvBentR = sampleEnvelope(theta, uStartRadii, 0.85);
  float startActive = uHasStart * uStartVisibility;

  // --- 多层 Lightfall 放射丝绸光瀑采样 ---
  float broadLanes = computeLightfallStreaks(theta, r, 36.0, flowDist, uWarp, 0.68, 1.35, 11.0);
  float midLanes   = computeLightfallStreaks(theta, r, 72.0, flowDist, uWarp, 1.08, 2.20, 47.0);
  float fineLanes  = computeLightfallStreaks(theta, r, 128.0, flowDist, uWarp, 1.55, 3.10, 93.0);

  // 包络裁剪（保证所有光瀑忠实贴合孩子的五育光芒轮廓，并在外缘柔美消融）
  float radialStartFade = smoothstep(uSunRadius * 0.82, uSunRadius + 0.05, r);
  float mainBodyFade = smoothstep(coronaMainR + 0.095 + uWarp * 0.04, coronaMainR * 0.25, r);
  float outerBodyFade = smoothstep(coronaOuterR + 0.16 + uWarp * 0.06, coronaOuterR * 0.20, r);

  // 透镜局部光瀑提亮（Lightfall mouseStrength 效果）
  float lensBoost = 1.0 + 0.58 * lensWeight;
  float streakComposite = (broadLanes * 0.48 + midLanes * 0.62 + fineLanes * 0.44) * radialStartFade * lensBoost;

  // 区分“期初圈内”与“破圈成长带”（一冷一暖、一静一动）
  float inGrowthZone = smoothstep(startEnvBentR - 0.012, startEnvBentR + 0.025, r);
  float inStartZone = 1.0 - inGrowthZone;
  float slowStartStreaks = computeLightfallStreaks(theta, r, 60.0, flowDist * 0.42, uWarp * 0.5, 0.55, 2.0, 151.0) * radialStartFade;

  // 聚合各维度主光瀑通道能量 + 末端星芒 + 期初锚点
  float beamConeSum = 0.0;
  float beamSpineSum = 0.0;
  float beamStreakSum = 0.0;
  float tipHaloSum = 0.0;
  float tipCoreSum = 0.0;
  float tipStarSum = 0.0;
  float startNodeHalo = 0.0;
  float startNodeRing = 0.0;
  float startNodeCore = 0.0;

  for (int i = 0; i < MAX_RAYS; i++) {
    if (i >= uRayCount) break;
    float ang = uRayAngles[i];
    vec2 dir = vec2(cos(ang), -sin(ang));
    vec2 ortho = vec2(-dir.y, dir.x);

    float proj = dot(p, dir);
    float perp = abs(dot(p, ortho));
    float endR = uCurrentRadii[i];
    float startR = uStartRadii[i];
    float isCore = uIsCore[i];

    bool isSelected = (uSelectedIndex == i);
    bool isDimmed = (uSelectedIndex >= 0 && !isSelected);
    float focusMul = isDimmed ? 0.24 : (isSelected ? 1.38 : 1.0);
    if (isSelected) endR += 0.025;

    if (proj > uSunRadius * 0.55) {
      float tBeam = clamp((proj - uSunRadius) / max(endR - uSunRadius, 0.06), 0.0, 1.35);
      // 主光瀑宽扇形通道（包裹多条密集光丝）
      float sectorWidth = mix(0.032, (isCore > 0.5 || isSelected) ? 0.165 : 0.125, clamp(tBeam, 0.0, 1.0));
      float sectorMask = exp(-pow(perp / max(sectorWidth, 0.01), 2.0));
      float lenFade = smoothstep(uSunRadius * 0.80, uSunRadius + 0.04, proj)
        * smoothstep(endR + 0.12 + uWarp * 0.05, endR * 0.36, proj);

      beamConeSum += sectorMask * lenFade * ((isCore > 0.5 || isSelected) ? 0.58 : 0.36) * focusMul;
      // 扇区内部强化 Lightfall 流光丝带密度
      beamStreakSum += sectorMask * lenFade * (midLanes * 0.72 + fineLanes * 0.85)
        * ((isCore > 0.5 || isSelected) ? 1.15 : 0.72) * focusMul;

      // 中心流金光脊（跨过期初环后更加炽亮）
      float spineW = (isCore > 0.5 || isSelected) ? 0.0125 : 0.0082;
      float spineMask = exp(-pow(perp / spineW, 2.0));
      float spineLen = smoothstep(uSunRadius * 0.88, uSunRadius + 0.02, proj)
        * smoothstep(endR + 0.016, endR - 0.012, proj);
      float growthBoost = 1.0 + 0.45 * startActive * smoothstep(startR - 0.01, startR + 0.03, proj);
      beamSpineSum += spineMask * spineLen * growthBoost * ((isCore > 0.5 || isSelected) ? 0.85 : 0.50) * focusMul;
    }

    // 维度光瀑末端发光星核 + 十字光学衍射星芒
    vec2 tipPos = dir * endR;
    vec2 dp = rawP - tipPos;
    float dTip = length(dp);
    float tipR = (isCore > 0.5 || isSelected) ? 0.056 : 0.036;
    tipHaloSum += exp(-pow(dTip / tipR, 2.0)) * ((isCore > 0.5 || isSelected) ? 0.90 : 0.52) * focusMul;
    tipCoreSum += exp(-pow(dTip / 0.0125, 2.0)) * 1.25 * focusMul;

    if (isCore > 0.5 || isSelected) {
      float starScale = (isSelected ? 1.25 : 1.0) * (1.0 + uWarp * 0.22);
      float sx = exp(-abs(dp.y) * 230.0 / starScale) * exp(-abs(dp.x) * 24.0 / starScale);
      float sy = exp(-abs(dp.x) * 230.0 / starScale) * exp(-abs(dp.y) * 24.0 / starScale);
      float twinkle = 0.85 + 0.15 * sin(animT * 3.1 + float(i) * 1.9);
      tipStarSum += (sx + sy) * 0.78 * twinkle * focusMul;
    }

    // 维度轴线上的期初冰蓝起点锚点
    if (startActive > 0.005) {
      vec2 startPos = dir * startR;
      float dNode = length(rawP - startPos);
      float nodeMul = (isDimmed ? 0.30 : 1.0) * startActive;
      startNodeHalo += exp(-pow(dNode / 0.032, 2.0)) * 0.72 * nodeMul;
      startNodeRing += exp(-pow((dNode - 0.0155) / 0.0046, 2.0)) * 0.96 * nodeMul;
      startNodeCore += smoothstep(0.0135, 0.006, dNode) * 1.10 * nodeMul;
    }
  }

  // 期初 SDF 对比环几何
  float dStart = rawR - startEnvR;
  float insideStart = smoothstep(0.014, -0.018, dStart) * smoothstep(uSunRadius * 0.92, uSunRadius + 0.05, rawR);
  float startRingGlow = exp(-pow(dStart / 0.024, 2.0));
  float startRingSharp = exp(-pow(dStart / 0.0056, 2.0));
  float dashPattern = smoothstep(-0.16, 0.24, sin(rawTheta * 30.0 - animT * 0.65));
  float startRingLine = startRingSharp * mix(0.28, 1.0, dashPattern);
  float startRingShadow = exp(-pow(dStart / 0.015, 2.0));

  // 「看成长」绽放冲击脉冲环
  float replayWave = 0.0;
  if (uReplayPulse > 0.001 && uReplayPulse < 0.995) {
    float waveR = mix(startEnvR, coronaMainR + 0.04, uReplayPulse);
    replayWave = exp(-pow((rawR - waveR) / 0.025, 2.0)) * sin(uReplayPulse * PI);
  }

  // 太阳核心球面数据
  float sunMask = smoothstep(uSunRadius + 0.008, uSunRadius - 0.006, rawR);
  vec2 sp = rawP / uSunRadius;
  float sunZ = sqrt(max(0.0, 1.0 - min(dot(sp, sp), 1.0)));
  float sunGran = fbm(sp * 3.8 + vec2(animT * 0.22, -animT * 0.16));
  float sunHighlight = exp(-length(sp - vec2(-0.28, 0.30)) * 2.4);

  // =========================================================================
  // 方案 A：深穹光瀑（cosmic · 深暖琥珀星穹 + 加色丝绸光瀑 + ACES 色调映射）
  // =========================================================================
  vec3 cosmicCol = vec3(0.0);
  if (uLightMode < 0.999) {
    vec3 bgC = vec3(0.18, 0.10, 0.026);
    vec3 bgM = vec3(0.088, 0.050, 0.020);
    vec3 bgE = vec3(0.032, 0.022, 0.016);
    vec3 col = mix(bgC, bgM, smoothstep(0.06, 0.56, rawR));
    col = mix(col, bgE, smoothstep(0.52, 1.12, rawR));

    // 饱满底晕 + 丝绸流光瀑（破圈成长带炽热流金，期初圈内静谧星蓝微流）
    col += vec3(0.95, 0.56, 0.09) * (exp(-r * 2.45) * 0.62 + exp(-r * 1.25) * 0.18);
    float goldMix = mix(1.0, inGrowthZone, startActive * 0.82);
    float blueMix = inStartZone * startActive;

    // 外层漫射光瀑 + 主流光丝带
    col += vec3(0.98, 0.52, 0.08) * outerBodyFade * broadLanes * 0.42 * lensBoost;
    col += vec3(1.32, 0.86, 0.18) * mainBodyFade * streakComposite * (0.45 + 0.68 * goldMix);
    col += vec3(0.24, 0.74, 1.18) * mainBodyFade * slowStartStreaks * 0.56 * blueMix;

    // 维度主光瀑通道与白金光脊
    col += vec3(1.18, 0.72, 0.14) * beamConeSum * 0.85;
    col += vec3(1.52, 1.12, 0.38) * beamStreakSum * 0.88 * lensBoost;
    col += vec3(1.75, 1.42, 0.72) * beamSpineSum * 0.85;

    // 末端星核与十字星芒
    col += vec3(1.42, 0.96, 0.26) * tipHaloSum;
    col += vec3(1.95, 1.78, 1.32) * tipCoreSum;
    col += vec3(2.15, 1.98, 1.55) * tipStarSum;

    // 期初晴空冰蓝对比环与锚点
    if (startActive > 0.005) {
      col = mix(col, col * vec3(0.28, 0.58, 0.98) + vec3(0.025, 0.14, 0.30), insideStart * 0.56 * startActive);
      col *= 1.0 - 0.32 * startRingShadow * startActive;
      col += vec3(0.16, 0.76, 1.18) * startRingGlow * 0.48 * startActive;
      col += vec3(0.74, 0.98, 1.38) * startRingLine * 1.18 * startActive;
      col += vec3(0.18, 0.78, 1.18) * startNodeHalo;
      col += vec3(0.36, 0.88, 1.28) * startNodeRing;
      col += vec3(0.98, 1.15, 1.28) * startNodeCore;
    }

    // 绽放脉冲环 + 透镜微光圈
    col += vec3(1.55, 1.25, 0.58) * replayWave * 0.82;
    col += vec3(1.25, 0.92, 0.38) * lensWeight * 0.14;

    // 中心等离子太阳
    col += vec3(1.18, 0.72, 0.12) * exp(-pow(rawR / (uSunRadius * 2.25 + pulse * 0.012), 2.0)) * 0.92;
    col += vec3(1.60, 1.28, 0.48) * exp(-pow(rawR / (uSunRadius * 1.36), 2.0)) * 1.12;
    if (sunMask > 0.001) {
      vec3 sCol = mix(vec3(1.18, 0.62, 0.06), vec3(1.52, 1.14, 0.28), smoothstep(0.05, 0.68, sunZ));
      sCol = mix(sCol, vec3(1.98, 1.90, 1.62), smoothstep(0.45, 0.98, sunZ) * 0.74 + sunHighlight * 0.46);
      sCol *= 0.88 + 0.24 * sunGran;
      col = mix(col, sCol, sunMask);
    }

    col = acesToneMap(col);
    cosmicCol = pow(col, vec3(1.0 / 2.15));
  }

  // =========================================================================
  // 方案 B：晨曦浅底（morning · 纯白卡片无缝边缘消融 + 丝绸晨光琥珀光瀑）
  // =========================================================================
  vec3 morningCol = vec3(1.0);
  if (uLightMode > 0.001) {
    // 纯白基底，中心带极轻温暖奶油晨曦光晕，外缘 100% 消融成 #FFFFFF 无边框感
    float edgeFade = smoothstep(0.98, 0.62, rawR);
    vec3 col = vec3(1.0, 1.0, 1.0);
    vec3 warmCream = vec3(1.0, 0.978, 0.918);
    col = mix(col, warmCream, exp(-rawR * 1.95) * 0.88 * edgeFade);

    // 柔和晨光底云（用饱和度高的暖金琥珀色混合，浅底上显色饱满清透绝不发脏）
    vec3 honeyGold  = vec3(1.00, 0.80, 0.16); // #FFCC29 晨光晴金
    vec3 amberGold  = vec3(0.96, 0.60, 0.06); // #F5990F 琥珀金
    vec3 apricotSun = vec3(0.92, 0.45, 0.04); // #EB730A 暖日橘金
    vec3 skyMist    = vec3(0.86, 0.96, 1.00); // 清透晴空淡蓝底晕
    vec3 skyAzure   = vec3(0.05, 0.60, 0.92); // #0D99EB 晴空蓝环
    vec3 skyDeep    = vec3(0.02, 0.45, 0.78); // 锐利蓝芯

    // 1. 满场丰盈晨光金晕（让整个太阳区域饱满温暖）
    float softSunField = outerBodyFade * (0.28 + 0.36 * broadLanes) * edgeFade;
    col = mix(col, honeyGold, clamp(softSunField * 0.62, 0.0, 0.56));

    // 2. 期初圈内清透水彩天青底晕 + 缓流晴空细丝（与外圈炽暖晨金一眼分层！）
    if (startActive > 0.005) {
      float innerSkyAmt = insideStart * 0.52 * startActive;
      col = mix(col, skyMist, innerSkyAmt);
      float blueStreaks = clamp(slowStartStreaks * insideStart * 0.62 * startActive, 0.0, 0.58);
      col = mix(col, vec3(0.22, 0.72, 0.96), blueStreaks);
    }

    // 3. Lightfall 放射丝绸流光带（破圈成长带尤为丰盈璀璨）
    float goldZoneBoost = mix(1.0, 0.38 + 0.88 * inGrowthZone, startActive);
    float goldStreamAmt = clamp(mainBodyFade * streakComposite * 0.78 * goldZoneBoost * edgeFade, 0.0, 0.82);
    vec3 streamTint = mix(honeyGold, amberGold, smoothstep(0.25, 0.85, streakComposite));
    col = mix(col, streamTint, goldStreamAmt);

    // 4. 各维度主光瀑扇区 + 清晰流金光丝 + 琥珀核心光脊
    float coneAmt = clamp(beamConeSum * 0.62 * edgeFade, 0.0, 0.62);
    col = mix(col, honeyGold, coneAmt);

    float raySilkAmt = clamp(beamStreakSum * 0.72 * lensBoost * edgeFade, 0.0, 0.78);
    col = mix(col, amberGold, raySilkAmt);

    float spineAmt = clamp(beamSpineSum * 0.86 * edgeFade, 0.0, 0.90);
    col = mix(col, apricotSun, spineAmt * 0.75);
    // 光脊极中心添一缕珍珠晨白高光，立体晶莹
    float spineHighlight = clamp(beamSpineSum * 0.55 - 0.18, 0.0, 0.75);
    col = mix(col, vec3(1.0, 0.985, 0.90), spineHighlight * 0.65);

    // 5. 末端暖金星核 + 光学十字星芒
    col = mix(col, honeyGold, clamp(tipHaloSum * 0.65, 0.0, 0.72));
    col = mix(col, apricotSun, clamp(tipCoreSum * 0.72, 0.0, 0.88));
    col = mix(col, vec3(1.0, 0.99, 0.92), clamp(tipCoreSum * 0.52, 0.0, 0.85));
    col = mix(col, apricotSun, clamp(tipStarSum * 0.78, 0.0, 0.86));

    // 6. 期初晴空蓝流光虚线环 + 轴向晶莹起点节点（在浅底上极其清透锐利！）
    if (startActive > 0.005) {
      col = mix(col, vec3(0.45, 0.82, 0.99), clamp(startRingGlow * 0.42 * startActive, 0.0, 0.45));
      col = mix(col, skyAzure, clamp(startRingLine * 0.92 * startActive, 0.0, 0.94));
      col = mix(col, vec3(0.38, 0.80, 0.99), clamp(startNodeHalo * 0.52, 0.0, 0.55));
      col = mix(col, skyDeep, clamp(startNodeRing * 0.92, 0.0, 0.94));
      col = mix(col, vec3(0.95, 0.99, 1.0), clamp(startNodeCore * 0.95, 0.0, 0.96));
    }

    // 7. 「看成长」金色涟漪波 + 透镜温润高光
    col = mix(col, amberGold, clamp(replayWave * 0.72, 0.0, 0.76));
    col = mix(col, vec3(1.0, 0.96, 0.82), lensWeight * 0.24 * edgeFade);

    // 8. 中心温润晨光小太阳（外柔金光晕 + 立体琥珀晴金球面）
    float sunOuter = exp(-pow(rawR / (uSunRadius * 2.15 + pulse * 0.01), 2.0));
    col = mix(col, honeyGold, clamp(sunOuter * 0.65, 0.0, 0.68));
    if (sunMask > 0.001) {
      vec3 sEdge = vec3(0.95, 0.56, 0.04);
      vec3 sMid  = vec3(1.00, 0.81, 0.16);
      vec3 sCore = vec3(1.00, 0.99, 0.90);
      vec3 sCol = mix(sEdge, sMid, smoothstep(0.05, 0.66, sunZ));
      sCol = mix(sCol, sCore, smoothstep(0.42, 0.96, sunZ) * 0.68 + sunHighlight * 0.52);
      sCol = mix(sCol, sMid, (0.5 - sunGran) * 0.22);
      col = mix(col, sCol, sunMask);
    }

    // 边缘完全平滑回归纯白卡片背景
    morningCol = mix(vec3(1.0), col, smoothstep(1.0, 0.84, rawR));
  }

  vec3 finalCol = mix(cosmicCol, morningCol, uLightMode);
  fragColor = vec4(finalCol, 1.0);
}
`;

const PARTICLE_VERT_SRC = `#version 300 es
precision highp float;
precision highp int;

#define MAX_RAYS 12
#define TAU 6.28318530718

layout(location = 0) in vec4 aMeta;
layout(location = 1) in vec4 aStyle;

uniform float uTime;
uniform float uFlowDistance;
uniform float uWarp;
uniform float uDpr;
uniform float uSunRadius;
uniform int uRayCount;
uniform float uRayAngles[MAX_RAYS];
uniform float uCurrentRadii[MAX_RAYS];
uniform float uStartRadii[MAX_RAYS];
uniform int uSelectedIndex;
uniform float uHasStart;
uniform float uStartVisibility;
uniform float uReducedMotion;
uniform float uLightMode;
uniform vec2 uPointer;
uniform float uPointerActive;

out float vAlpha;
out float vKind;
out vec3 vColor;

void main() {
  float kind = aMeta.x;
  int rayIdx = int(aMeta.y + 0.5);
  float phase = aMeta.z;
  float speed = aMeta.w;

  float spreadOrR = aStyle.x;
  float baseSize = aStyle.y;
  float baseAlpha = aStyle.z;
  float twinkleSpeed = aStyle.w;

  float animT = uReducedMotion > 0.5 ? 2.4 : uTime;
  float flowT = uReducedMotion > 0.5 ? 2.4 : uFlowDistance;
  float twinkle = 0.52 + 0.48 * sin(animT * twinkleSpeed + phase * TAU * 3.0);

  vec2 pos = vec2(0.0);
  float alpha = 0.0;
  float size = baseSize;
  vec3 color = vec3(1.0, 0.86, 0.42);

  if (kind < 1.5) {
    float rayAngle = 0.0;
    float endR = 0.55;
    for (int i = 0; i < MAX_RAYS; i++) {
      if (i == rayIdx) {
        rayAngle = uRayAngles[i];
        endR = uCurrentRadii[i];
      }
    }
    bool isSelected = (uSelectedIndex == rayIdx);
    bool isDimmed = (uSelectedIndex >= 0 && !isSelected);
    float focusMul = isDimmed ? 0.20 : (isSelected ? 1.35 : 1.0);
    if (isSelected) endR += 0.025;

    float prog = fract(phase + flowT * speed * 1.12);
    if (kind > 0.5) {
      prog = 0.72 + prog * 0.36;
      float dist = uSunRadius + 0.02 + prog * max(endR - uSunRadius + 0.03, 0.12);
      float ang = rayAngle + spreadOrR * (0.38 + prog * 0.48);
      pos = vec2(cos(ang), -sin(ang)) * dist;
      float fade = max(0.0, 1.0 - abs(prog - 0.90) * 4.5);
      alpha = baseAlpha * twinkle * fade * focusMul;
      size = baseSize * (isSelected ? 1.25 : 1.0) * (1.0 + uWarp * 0.25);
      color = mix(vec3(1.0, 0.96, 0.80), vec3(0.94, 0.52, 0.05), uLightMode);
    } else {
      float dist = uSunRadius + 0.025 + prog * max(endR - uSunRadius + 0.04, 0.12);
      float ang = rayAngle + spreadOrR * (0.30 + prog * 0.84);
      pos = vec2(cos(ang), -sin(ang)) * dist;
      float fadeIn = smoothstep(0.0, 0.18, prog);
      float fadeOut = 1.0 - pow(prog, 1.75);
      alpha = baseAlpha * twinkle * fadeIn * fadeOut * focusMul * mix(1.0, 0.78, uLightMode);
      vec3 cosmicTint = mix(vec3(1.0, 0.95, 0.74), vec3(1.0, 0.76, 0.22), prog);
      vec3 morningTint = mix(vec3(0.98, 0.72, 0.08), vec3(0.90, 0.44, 0.04), prog);
      color = mix(cosmicTint, morningTint, uLightMode);
    }
  } else if (kind < 2.5) {
    float ang = phase * TAU + animT * speed;
    pos = vec2(cos(ang), -sin(ang)) * spreadOrR;
    float focusMul = uSelectedIndex >= 0 ? 0.48 : 1.0;
    alpha = baseAlpha * twinkle * focusMul * mix(1.0, 0.56, uLightMode);
    color = mix(vec3(1.0, 0.88, 0.54), vec3(0.95, 0.64, 0.10), uLightMode);
  } else {
    float startActive = uHasStart * uStartVisibility;
    if (startActive > 0.01 && uRayCount > 0) {
      float ang = mod(phase * TAU + animT * speed, TAU) - 1.5707963;
      float n = float(uRayCount);
      float stepAng = TAU / n;
      float rel = mod(ang + 1.5707963 + TAU * 4.0, TAU);
      float idxF = floor(rel / stepAng);
      int idx = int(mod(idxF, n));
      int nextIdx = int(mod(idxF + 1.0, n));
      float t = clamp((rel - idxF * stepAng) / stepAng, 0.0, 1.0);
      float rA = uStartRadii[0];
      float rB = uStartRadii[0];
      for (int i = 0; i < MAX_RAYS; i++) {
        if (i == idx) rA = uStartRadii[i];
        if (i == nextIdx) rB = uStartRadii[i];
      }
      float envR = mix(rA, rB, 0.5 - 0.5 * cos(t * 3.14159265)) * (1.0 - 0.15 * pow(sin(t * 3.14159265), 1.45));
      float jitter = (spreadOrR - 0.5) * 0.024;
      pos = vec2(cos(ang), -sin(ang)) * (envR + jitter);
      alpha = baseAlpha * twinkle * startActive * (uSelectedIndex >= 0 ? 0.45 : 1.0) * mix(1.0, 0.85, uLightMode);
      color = mix(vec3(0.54, 0.88, 1.0), vec3(0.06, 0.58, 0.90), uLightMode);
    }
  }

  // 粒子同样响应光学水晶透镜弯折，与背景光瀑丝带融为一体
  vec2 toPtr = pos - uPointer;
  float ptrDist = length(toPtr);
  float lensW = exp(-pow(ptrDist / 0.42, 2.0)) * uPointerActive;
  pos += toPtr * (0.14 * lensW);
  alpha *= 1.0 + 0.42 * lensW;

  gl_Position = vec4(pos, 0.0, 1.0);
  gl_PointSize = clamp(size * uDpr, 1.5, 42.0);
  vAlpha = clamp(alpha, 0.0, 1.0);
  vKind = kind;
  vColor = color;
}
`;

const PARTICLE_FRAG_SRC = `#version 300 es
precision highp float;

in float vAlpha;
in float vKind;
in vec3 vColor;

uniform float uLightMode;

out vec4 fragColor;

void main() {
  if (vAlpha <= 0.008) discard;

  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = length(c);
  if (d > 1.0) discard;

  float shape = 0.0;
  if (vKind > 0.5 && vKind < 1.5) {
    float crossX = exp(-abs(c.y) * 8.5) * exp(-abs(c.x) * 2.4);
    float crossY = exp(-abs(c.x) * 8.5) * exp(-abs(c.y) * 2.4);
    float core = exp(-d * d * 8.0);
    shape = clamp(core * 0.95 + (crossX + crossY) * 0.65, 0.0, 1.0);
  } else {
    shape = exp(-d * d * 5.2);
  }

  float finalAlpha = shape * vAlpha;
  // 深色走预乘加色输出，浅色走标准 Alpha 混合输出
  if (uLightMode < 0.5) {
    fragColor = vec4(vColor * finalAlpha, finalAlpha);
  } else {
    fragColor = vec4(vColor, finalAlpha);
  }
}
`;

const createSeededRandom = (seed: number) => {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

const compileShader = (
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[GrowthRadianceWebGL2] Shader compile failed:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

const createProgram = (
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string,
): WebGLProgram | null => {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[GrowthRadianceWebGL2] Program link failed:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
};

const buildParticleAttributes = (rays: readonly RadianceWebGL2RaySpec[]): {
  data: Float32Array;
  count: number;
} => {
  const rand = createSeededRandom(20261208 + rays.length * 73);
  const floats: number[] = [];

  const pushParticle = (
    kind: number,
    rayIdx: number,
    phase: number,
    speed: number,
    spreadOrR: number,
    size: number,
    alpha: number,
    twinkleSpeed: number,
  ) => {
    floats.push(kind, rayIdx, phase, speed, spreadOrR, size, alpha, twinkleSpeed);
  };

  rays.forEach((ray, rayIdx) => {
    const beamCount = ray.isCore ? 64 : 42;
    for (let i = 0; i < beamCount; i += 1) {
      pushParticle(
        0,
        rayIdx,
        rand(),
        0.13 + rand() * 0.24,
        (rand() - 0.5) * (ray.isCore ? 0.54 : 0.42),
        2.6 + rand() * (ray.isCore ? 4.4 : 3.2),
        0.38 + rand() * 0.62,
        1.8 + rand() * 2.8,
      );
    }
    const sparkCount = ray.isCore ? 14 : 7;
    for (let i = 0; i < sparkCount; i += 1) {
      pushParticle(
        1,
        rayIdx,
        rand(),
        0.07 + rand() * 0.14,
        (rand() - 0.5) * 0.34,
        6.8 + rand() * 6.4,
        0.55 + rand() * 0.45,
        2.8 + rand() * 3.4,
      );
    }
  });

  for (let i = 0; i < 84; i += 1) {
    pushParticle(
      2,
      0,
      rand(),
      (rand() > 0.5 ? 1 : -1) * (0.04 + rand() * 0.08),
      SUN_RADIUS_NORM + 0.08 + rand() * 0.68,
      2.0 + rand() * 3.2,
      0.24 + rand() * 0.48,
      1.2 + rand() * 2.2,
    );
  }

  for (let i = 0; i < 52; i += 1) {
    pushParticle(
      3,
      0,
      rand(),
      (rand() > 0.5 ? 1 : -1) * (0.05 + rand() * 0.09),
      rand(),
      2.6 + rand() * 3.4,
      0.42 + rand() * 0.52,
      2.0 + rand() * 2.8,
    );
  }

  return {
    data: new Float32Array(floats),
    count: floats.length / 8,
  };
};

export const createGrowthRadianceWebGL2Engine = (
  canvas: HTMLCanvasElement,
  initialState: RadianceWebGL2State,
): GrowthRadianceWebGL2Controller | null => {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });

  if (!gl) return null;

  const coronaProgram = createProgram(gl, FULLSCREEN_VERT_SRC, CORONA_FRAG_SRC);
  const particleProgram = createProgram(gl, PARTICLE_VERT_SRC, PARTICLE_FRAG_SRC);
  if (!coronaProgram || !particleProgram) {
    if (coronaProgram) gl.deleteProgram(coronaProgram);
    if (particleProgram) gl.deleteProgram(particleProgram);
    return null;
  }

  const fullscreenVao = gl.createVertexArray();
  const particleVao = gl.createVertexArray();
  const particleVbo = gl.createBuffer();
  if (!fullscreenVao || !particleVao || !particleVbo) {
    if (fullscreenVao) gl.deleteVertexArray(fullscreenVao);
    if (particleVao) gl.deleteVertexArray(particleVao);
    if (particleVbo) gl.deleteBuffer(particleVbo);
    gl.deleteProgram(coronaProgram);
    gl.deleteProgram(particleProgram);
    return null;
  }

  const coronaUniforms = {
    uTime: gl.getUniformLocation(coronaProgram, 'uTime'),
    uFlowDistance: gl.getUniformLocation(coronaProgram, 'uFlowDistance'),
    uWarp: gl.getUniformLocation(coronaProgram, 'uWarp'),
    uSunRadius: gl.getUniformLocation(coronaProgram, 'uSunRadius'),
    uRayCount: gl.getUniformLocation(coronaProgram, 'uRayCount'),
    uRayAngles: gl.getUniformLocation(coronaProgram, 'uRayAngles'),
    uCurrentRadii: gl.getUniformLocation(coronaProgram, 'uCurrentRadii'),
    uStartRadii: gl.getUniformLocation(coronaProgram, 'uStartRadii'),
    uIsCore: gl.getUniformLocation(coronaProgram, 'uIsCore'),
    uSelectedIndex: gl.getUniformLocation(coronaProgram, 'uSelectedIndex'),
    uHasStart: gl.getUniformLocation(coronaProgram, 'uHasStart'),
    uStartVisibility: gl.getUniformLocation(coronaProgram, 'uStartVisibility'),
    uReplayPulse: gl.getUniformLocation(coronaProgram, 'uReplayPulse'),
    uReducedMotion: gl.getUniformLocation(coronaProgram, 'uReducedMotion'),
    uLightMode: gl.getUniformLocation(coronaProgram, 'uLightMode'),
    uPointer: gl.getUniformLocation(coronaProgram, 'uPointer'),
    uPointerActive: gl.getUniformLocation(coronaProgram, 'uPointerActive'),
  };

  const particleUniforms = {
    uTime: gl.getUniformLocation(particleProgram, 'uTime'),
    uFlowDistance: gl.getUniformLocation(particleProgram, 'uFlowDistance'),
    uWarp: gl.getUniformLocation(particleProgram, 'uWarp'),
    uDpr: gl.getUniformLocation(particleProgram, 'uDpr'),
    uSunRadius: gl.getUniformLocation(particleProgram, 'uSunRadius'),
    uRayCount: gl.getUniformLocation(particleProgram, 'uRayCount'),
    uRayAngles: gl.getUniformLocation(particleProgram, 'uRayAngles'),
    uCurrentRadii: gl.getUniformLocation(particleProgram, 'uCurrentRadii'),
    uStartRadii: gl.getUniformLocation(particleProgram, 'uStartRadii'),
    uSelectedIndex: gl.getUniformLocation(particleProgram, 'uSelectedIndex'),
    uHasStart: gl.getUniformLocation(particleProgram, 'uHasStart'),
    uStartVisibility: gl.getUniformLocation(particleProgram, 'uStartVisibility'),
    uReducedMotion: gl.getUniformLocation(particleProgram, 'uReducedMotion'),
    uLightMode: gl.getUniformLocation(particleProgram, 'uLightMode'),
    uPointer: gl.getUniformLocation(particleProgram, 'uPointer'),
    uPointerActive: gl.getUniformLocation(particleProgram, 'uPointerActive'),
  };

  const anglesArr = new Float32Array(MAX_RADIANCE_RAYS);
  const endRadiiArr = new Float32Array(MAX_RADIANCE_RAYS);
  const currentRadiiArr = new Float32Array(MAX_RADIANCE_RAYS);
  const startRadiiArr = new Float32Array(MAX_RADIANCE_RAYS);
  const isCoreArr = new Float32Array(MAX_RADIANCE_RAYS);

  let state: RadianceWebGL2State = initialState;
  let particleCount = 0;
  let lastParticleSignature = '';
  let dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  let destroyed = false;
  let contextLost = false;
  let rafId = 0;
  const startTs = performance.now();
  let lastFrameTs = startTs;

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  // 平滑状态变量
  let startVisibility = initialState.showStartAura ? 1 : 0;
  let lightModeBlend = initialState.theme === 'morning' ? 1 : 0;
  // Lightfall 入场高速减速（Intro）与绽放回放
  let replayProgress = reducedMotion ? 1 : 0.15;
  let introBoost = reducedMotion ? 0 : 1;
  let flowDistance = 0;
  let replayCompleteCb: (() => void) | undefined;

  // Lightfall 光学透镜与长按跃迁（Hold-to-Warp）交互状态
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerTargetActive = 0;
  let pointerActive = 0;
  let isHolding = false;
  let warpLevel = 0;

  const syncCanvasSize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = canvas.getBoundingClientRect();
    const cssSize = Math.max(160, Math.round(rect.width || 320));
    const targetPx = Math.round(cssSize * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const uploadParticlesIfNeeded = (rays: readonly RadianceWebGL2RaySpec[]) => {
    const sig = rays.map(r => (r.isCore ? '1' : '0')).join('');
    if (sig === lastParticleSignature && particleCount > 0) return;
    lastParticleSignature = sig;

    const { data, count } = buildParticleAttributes(rays);
    particleCount = count;

    gl.bindVertexArray(particleVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, particleVbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

    const stride = 8 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 4 * 4);
    gl.bindVertexArray(null);
  };

  const syncRayArrays = (next: RadianceWebGL2State) => {
    const count = Math.min(next.rays.length, MAX_RADIANCE_RAYS);
    anglesArr.fill(0);
    endRadiiArr.fill(0.45);
    startRadiiArr.fill(0.32);
    isCoreArr.fill(0);

    for (let i = 0; i < count; i += 1) {
      anglesArr[i] = next.rays[i].angle;
      endRadiiArr[i] = next.rays[i].endRadiusNorm;
      startRadiiArr[i] = next.rays[i].startRadiusNorm;
      isCoreArr[i] = next.rays[i].isCore ? 1 : 0;
    }
    uploadParticlesIfNeeded(next.rays.slice(0, count));
  };

  syncRayArrays(initialState);
  syncCanvasSize();

  const renderFrame = (now: number) => {
    if (destroyed || contextLost) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
    lastFrameTs = now;
    const elapsedSec = (now - startTs) / 1000;

    // 1. 期初环 & 主题平滑过渡
    const targetStartVis = state.showStartAura ? 1 : 0;
    const targetLightMode = state.theme === 'morning' ? 1 : 0;
    if (reducedMotion) {
      startVisibility = targetStartVis;
      lightModeBlend = targetLightMode;
      introBoost = 0;
      warpLevel = 0;
    } else {
      const k = Math.min(1, dt * 8.5);
      startVisibility += (targetStartVis - startVisibility) * k;
      if (Math.abs(targetStartVis - startVisibility) < 0.004) startVisibility = targetStartVis;

      lightModeBlend += (targetLightMode - lightModeBlend) * Math.min(1, dt * 7.2);
      if (Math.abs(targetLightMode - lightModeBlend) < 0.004) lightModeBlend = targetLightMode;

      // 入场高速衰减 + 长按光瀑跃迁平滑阻尼
      introBoost = Math.max(0, introBoost - dt * 0.78);
      const targetWarp = isHolding ? 1 : 0;
      warpLevel += (targetWarp - warpLevel) * Math.min(1, dt * 5.2);

      // 光标阻尼平滑（Lightfall mouseDampening ~0.15s）
      const ptrDamp = Math.min(1, dt * 9.0);
      pointerX += (pointerTargetX - pointerX) * ptrDamp;
      pointerY += (pointerTargetY - pointerY) * ptrDamp;
      pointerActive += (pointerTargetActive - pointerActive) * Math.min(1, dt * 7.5);
    }

    // 累积光流位移（保证加速/减速时丝带连续平滑，绝不倒退跳变）
    const speedFactor = 1.0 + introBoost * 2.4 + warpLevel * 3.2;
    if (!reducedMotion) {
      flowDistance += dt * speedFactor;
    }

    // 2. 成长过程绽放回放
    if (replayProgress < 1) {
      replayProgress = Math.min(1, replayProgress + dt / 1.45);
      if (replayProgress >= 1 && replayCompleteCb) {
        const cb = replayCompleteCb;
        replayCompleteCb = undefined;
        cb();
      }
    }

    const bloomT = 1 - Math.pow(1 - replayProgress, 3);
    const rayCount = Math.min(state.rays.length, MAX_RADIANCE_RAYS);
    for (let i = 0; i < rayCount; i += 1) {
      if (state.hasStartData && bloomT < 0.999) {
        currentRadiiArr[i] = startRadiiArr[i] + (endRadiiArr[i] - startRadiiArr[i]) * bloomT;
      } else {
        currentRadiiArr[i] = endRadiiArr[i];
      }
    }

    const effectiveWarp = Math.min(1, warpLevel + introBoost * 0.45);
    syncCanvasSize();

    // Pass 1：Lightfall 风格双主题太阳光瀑 + 期初对比场
    gl.disable(gl.BLEND);
    gl.useProgram(coronaProgram);
    gl.bindVertexArray(fullscreenVao);

    gl.uniform1f(coronaUniforms.uTime, elapsedSec);
    gl.uniform1f(coronaUniforms.uFlowDistance, flowDistance);
    gl.uniform1f(coronaUniforms.uWarp, effectiveWarp);
    gl.uniform1f(coronaUniforms.uSunRadius, SUN_RADIUS_NORM);
    gl.uniform1i(coronaUniforms.uRayCount, rayCount);
    gl.uniform1fv(coronaUniforms.uRayAngles, anglesArr);
    gl.uniform1fv(coronaUniforms.uCurrentRadii, currentRadiiArr);
    gl.uniform1fv(coronaUniforms.uStartRadii, startRadiiArr);
    gl.uniform1fv(coronaUniforms.uIsCore, isCoreArr);
    gl.uniform1i(coronaUniforms.uSelectedIndex, state.selectedIndex);
    gl.uniform1f(coronaUniforms.uHasStart, state.hasStartData ? 1.0 : 0.0);
    gl.uniform1f(coronaUniforms.uStartVisibility, startVisibility);
    gl.uniform1f(coronaUniforms.uReplayPulse, replayProgress < 1 ? bloomT : 0.0);
    gl.uniform1f(coronaUniforms.uReducedMotion, reducedMotion ? 1.0 : 0.0);
    gl.uniform1f(coronaUniforms.uLightMode, lightModeBlend);
    gl.uniform2f(coronaUniforms.uPointer, pointerX, pointerY);
    gl.uniform1f(coronaUniforms.uPointerActive, pointerActive);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 2：GPU 粒子系统（深色加色发光 / 浅色清透混合）
    if (particleCount > 0) {
      gl.enable(gl.BLEND);
      if (lightModeBlend < 0.5) {
        gl.blendFunc(gl.ONE, gl.ONE);
      } else {
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.useProgram(particleProgram);
      gl.bindVertexArray(particleVao);

      gl.uniform1f(particleUniforms.uTime, elapsedSec);
      gl.uniform1f(particleUniforms.uFlowDistance, flowDistance);
      gl.uniform1f(particleUniforms.uWarp, effectiveWarp);
      gl.uniform1f(particleUniforms.uDpr, dpr);
      gl.uniform1f(particleUniforms.uSunRadius, SUN_RADIUS_NORM);
      gl.uniform1i(particleUniforms.uRayCount, rayCount);
      gl.uniform1fv(particleUniforms.uRayAngles, anglesArr);
      gl.uniform1fv(particleUniforms.uCurrentRadii, currentRadiiArr);
      gl.uniform1fv(particleUniforms.uStartRadii, startRadiiArr);
      gl.uniform1i(particleUniforms.uSelectedIndex, state.selectedIndex);
      gl.uniform1f(particleUniforms.uHasStart, state.hasStartData ? 1.0 : 0.0);
      gl.uniform1f(particleUniforms.uStartVisibility, startVisibility);
      gl.uniform1f(particleUniforms.uReducedMotion, reducedMotion ? 1.0 : 0.0);
      gl.uniform1f(particleUniforms.uLightMode, lightModeBlend);
      gl.uniform2f(particleUniforms.uPointer, pointerX, pointerY);
      gl.uniform1f(particleUniforms.uPointerActive, pointerActive);

      gl.drawArrays(gl.POINTS, 0, particleCount);
      gl.disable(gl.BLEND);
    }

    gl.bindVertexArray(null);

    const transitioning =
      replayProgress < 1
      || Math.abs(targetStartVis - startVisibility) > 0.004
      || Math.abs(targetLightMode - lightModeBlend) > 0.004;
    if ((!reducedMotion || transitioning) && !document.hidden) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = 0;
    }
  };

  const ensureRunning = () => {
    if (destroyed || contextLost || document.hidden) return;
    if (!rafId) {
      lastFrameTs = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  const updatePointerFromEvent = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((event.clientY - rect.top) / rect.height) * 2; // WebGL y 向上
    pointerTargetX = Math.max(-1, Math.min(1, nx));
    pointerTargetY = Math.max(-1, Math.min(1, ny));
    pointerTargetActive = 1;
    ensureRunning();
  };

  const handlePointerMove = (event: PointerEvent) => {
    updatePointerFromEvent(event);
  };

  const handlePointerDown = (event: PointerEvent) => {
    updatePointerFromEvent(event);
    isHolding = true;
    ensureRunning();
  };

  const handlePointerUp = () => {
    isHolding = false;
  };

  const handlePointerLeave = () => {
    isHolding = false;
    pointerTargetActive = 0;
  };

  const handleVisibility = () => {
    if (document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      ensureRunning();
    }
  };

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const handleContextRestored = () => {
    contextLost = false;
    ensureRunning();
  };

  const resizeObserver = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => {
        if (!destroyed && !contextLost) {
          renderFrame(performance.now());
        }
      })
    : null;
  resizeObserver?.observe(canvas);

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerleave', handlePointerLeave);
  canvas.addEventListener('pointercancel', handlePointerLeave);
  window.addEventListener('pointerup', handlePointerUp);
  document.addEventListener('visibilitychange', handleVisibility);
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  renderFrame(performance.now());

  return {
    updateState(next: RadianceWebGL2State) {
      state = next;
      syncRayArrays(next);
      if (!destroyed && !contextLost) {
        if (reducedMotion && replayProgress >= 1) {
          renderFrame(performance.now());
        } else {
          ensureRunning();
        }
      }
    },
    triggerReplay(onComplete?: () => void) {
      replayCompleteCb = onComplete;
      replayProgress = 0;
      introBoost = 0.85;
      startVisibility = 1;
      ensureRunning();
    },
    destroy() {
      destroyed = true;
      replayCompleteCb = undefined;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      resizeObserver?.disconnect();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('pointercancel', handlePointerLeave);
      window.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      gl.deleteVertexArray(fullscreenVao);
      gl.deleteVertexArray(particleVao);
      gl.deleteBuffer(particleVbo);
      gl.deleteProgram(coronaProgram);
      gl.deleteProgram(particleProgram);
    },
  };
};
