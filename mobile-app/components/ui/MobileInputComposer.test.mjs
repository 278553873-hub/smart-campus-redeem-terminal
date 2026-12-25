import assert from 'node:assert/strict';
import fs from 'node:fs';

const composerTsx = fs.readFileSync(new URL('./MobileInputComposer.tsx', import.meta.url), 'utf8');
const composerCss = fs.readFileSync(new URL('./MobileInputComposer.css', import.meta.url), 'utf8');
const thumbCss = fs.readFileSync(new URL('./MobilePhotoThumbnail.css', import.meta.url), 'utf8');
const tokens = fs.readFileSync(new URL('../../styles/teacherMobileTokens.ts', import.meta.url), 'utf8');
const inputBarTsx = fs.readFileSync(new URL('../TeacherRecordInputBar.tsx', import.meta.url), 'utf8');
const inputBarCss = fs.readFileSync(new URL('../TeacherRecordInputBar.css', import.meta.url), 'utf8');
const galleryTsx = fs.readFileSync(new URL('../../../components/media/ImageGallery.tsx', import.meta.url), 'utf8');

// 1. Apple Liquid Glass 令牌与全长笔直高光环（禁用在扁长胶囊顶边中部引发弯曲错觉的 conic-gradient）
assert.match(tokens, /'--tm-composer-height': '54px'/);
assert.match(tokens, /'--tm-composer-panel-radius': '27px'/);
assert.match(tokens, /'--tm-composer-expanded-radius': '24px'/);
assert.match(tokens, /'--tm-composer-glass-bg': 'rgba\(255, 255, 255, 0\.74\)'/);
assert.match(tokens, /'--tm-composer-glass-bg-expanded': 'rgba\(255, 255, 255, 0\.82\)'/);
assert.match(tokens, /'--tm-composer-glass-rim': 'linear-gradient\(180deg,/);
assert.match(tokens, /'--tm-composer-send-bg': sunlitGold\[400\]/, '全端与两个助理页的发送按钮颜色必须统一');
assert.match(tokens, /'--tm-composer-caret': sunlitNeutral\[900\]/, '悬浮录入控件闪烁光标统一采用深墨黑，禁用暗褐琥珀色');
assert.match(composerCss, /caret-color: var\(--tm-composer-caret, var\(--tm-text-primary\)\);/, '录入框光标回退色同步收敛为主文字深墨黑');
assert.match(composerCss, /\.mobile-input-composer__textarea--aligned\s*\{\s*padding-left: 16px;/, '无拍照入口时文字左侧应留足 16px 内距避免贴近圆弧');
assert.doesNotMatch(composerCss, /mobile-input-composer__icon--soft/, '有图态下的相机和键盘图标应与默认态一致，不得额外增加浅灰圆底');
assert.doesNotMatch(composerCss, /conic-gradient/, '扁长胶囊不得使用圆锥渐变画高光边，防止顶边中部产生弯曲凹陷错觉');
assert.match(composerCss, /prefers-reduced-transparency: reduce/);

// 2. 录入面板大图尺寸与相机取景页紧凑条解耦，无多图废话文案/张数统计，也不在图片队尾展示 + 格
assert.match(thumbCss, /var\(--photo-thumb-size,/);
assert.match(composerCss, /--photo-thumb-size: var\(--tm-composer-thumb-size, 74px\)/);
assert.doesNotMatch(composerTsx, /待发送照片（|横滑查看更多|继续添加照片|mobile-input-composer__add-photo/);

// 3. 大图预览支持直接删图
assert.match(galleryTsx, /onRemove\?: \(index: number\) => void;/);
assert.match(composerTsx, /onRemove=\{handlePreviewRemove\}/);

// 4. 豆包风多行文本：空态锁单行防占位符撑高、左相机常驻、多图空文字保留语音切换、语音态对称居中
assert.match(composerTsx, /<textarea/);
assert.match(composerTsx, /data-empty=\{value\.length === 0\}/);
assert.match(composerCss, /\.mobile-input-composer__textarea\[data-empty='true'\]\s*\{[\s\S]*height: 44px !important;/);
assert.match(composerTsx, /const showLeftCamera = Boolean\(onCameraClick\);/, '有图输入文字时左下角相机图标应保持常驻');
assert.match(composerTsx, /const showVoiceSwitch = mode === 'text' && !hasText;/);
assert.match(composerTsx, /hasPhotos \? 'px-24' : 'px-14'/, '语音态有照片时保持左右对称留白以维持正中轴居中');
assert.match(composerTsx, /attachmentLayout = 'panel'/, '默认采用一体化液态玻璃多图卡片');

// 5. 悬浮条多图保持悬浮零跳动，通过滚动容器尾部补齐留白防遮挡，且底雾严格位于底部导航之上/层级之下不遮挡导航
assert.match(inputBarTsx, /data-placement="floating"/);
assert.doesNotMatch(inputBarTsx, /data-placement=\{hasAttachments \? 'docked' : 'floating'\}/);
assert.match(inputBarTsx, /z-\[45\] \$\{showTabBar \? 'bottom-16' : 'bottom-0'\}/, '底雾层级应低于 z-50 底部导航并在有导航时从导航上沿起算');
assert.match(inputBarCss, /\[data-record-photo-panel='true'\] \[data-record-scroll\]\s*\{\s*padding-block-end: 256px;/);

// 6. 全端页面同步校验（教师手机端班级详情、教师平板端、家长端、活动预览与公共组件预览）
const appTsx = fs.readFileSync(new URL('../../App.tsx', import.meta.url), 'utf8');
const padWorkspaceTsx = fs.readFileSync(new URL('../../../components/teacher-pad/PadRecordWorkspace.tsx', import.meta.url), 'utf8');
const padCss = fs.readFileSync(new URL('../../../components/teacher-pad/teacherPad.css', import.meta.url), 'utf8');
const parentComposerTsx = fs.readFileSync(new URL('../../../components/parent-app/ParentBehaviorRecordComposer.tsx', import.meta.url), 'utf8');
const parentAppTsx = fs.readFileSync(new URL('../../../components/ParentApp.tsx', import.meta.url), 'utf8');
const publicDemoTsx = fs.readFileSync(new URL('../../../components/PublicInputComposerDemo.tsx', import.meta.url), 'utf8');
const campaignPreviewTsx = fs.readFileSync(new URL('../TeacherCampaignPreview.tsx', import.meta.url), 'utf8');

assert.match(appTsx, /currentView === 'home_log'\s*\?\s*\(recordHomePageVariables as React\.CSSProperties\)/, '记录首页悬浮录入条应同步晨光晴金变量，其余页面直接继承全局单源底座');
assert.match(padWorkspaceTsx, /useTeacherRecordPhotos/, '教师平板端应同步接入公共多图草稿');
assert.match(padWorkspaceTsx, /<MobilePhotoCapture/, '教师平板端应同步接入公共拍照采集');
assert.match(padCss, /\.pad-shared-input>\[data-placement='floating'\]/, '教师平板端样式应精准定位悬浮容器，避免影响防粘连底雾');
assert.match(parentComposerTsx, /data-placement="floating"/, '家长端记录输入栏应同步为悬浮零跳动布局');
assert.match(parentComposerTsx, /attachmentLayout="panel"/, '家长端应显式使用一体化液态玻璃多图面板');
assert.match(parentAppTsx, /pb-\[calc\(232px\+var\(--mini-program-bottom-safe-area,0px\)\)\]/, '家长端有图时应动态补足滚动留白');
assert.match(publicDemoTsx, /attachmentLayout="panel"/, '公共组件预览页应同步展示一体化多图面板');
assert.match(campaignPreviewTsx, /themeStyle=\{recordHomePageVariables as React\.CSSProperties\}/, '活动预览悬浮条应同步记录首页晨光晴金变量');

console.log('MobileInputComposer Apple Liquid Glass & multi-photo interaction assertions passed');
