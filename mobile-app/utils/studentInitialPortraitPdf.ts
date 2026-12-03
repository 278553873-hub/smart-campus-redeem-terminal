import {
  COMPANION_FRAME_PREFIX,
  COMPANION_FRAME_SUFFIX,
  FIVE_EDUCATION_FIELDS,
  formatImagingDateZh,
  formatLightChoice,
  formatLightChoiceList,
  formatObservationJudgment,
  getObservationDimensionMeta,
  TEMPERAMENT_JUDGMENT_OPTIONS,
  THREE_CAPABILITY_FIELDS,
  type InitialPortraitDocument,
} from '../domain/studentInitialPortrait.ts';
import { exportA4PagesAsPdf, resolveImageToDataUrl } from './a4DomPdfExport.ts';

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeMultiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br>');
}

/** 严格 1:1 复刻学校已认可的 5 页 A4 PDF 视觉样式（全部作用域限定在 .tm-t4-pdf 内）。 */
export const INITIAL_PORTRAIT_A4_CSS = `
.tm-t4-pdf {
  --ink: #12365c;
  --body: #263e55;
  --muted: #50677c;
  --line: #dce6f0;
  --paper: #ffffff;
  --blue: #eef5fc;
  --green: #edf8f4;
  --green-ink: #17644e;
  --violet: #f2f2fc;
  position: relative;
  box-sizing: border-box;
  width: 794px;
  min-height: 1123px;
  padding: 60px 60px 68px;
  background: #ffffff;
  color: var(--body);
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.65;
  overflow: hidden;
}
.tm-t4-pdf *, .tm-t4-pdf *::before, .tm-t4-pdf *::after { box-sizing: border-box; }
.tm-t4-pdf h1, .tm-t4-pdf h2, .tm-t4-pdf h3, .tm-t4-pdf p, .tm-t4-pdf dl, .tm-t4-pdf dt, .tm-t4-pdf dd, .tm-t4-pdf blockquote { margin: 0; }
.tm-t4-pdf b, .tm-t4-pdf strong, .tm-t4-pdf h1, .tm-t4-pdf h2, .tm-t4-pdf h3 { font-weight: 700; }
.tm-t4-pdf .page-footer {
  position: absolute;
  bottom: 26px;
  right: 60px;
  font-size: 12px;
  line-height: 1;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.tm-t4-pdf h2 { font-size: 28px; line-height: 1.3; color: var(--ink); }
.tm-t4-pdf h3 { font-size: 20px; line-height: 1.4; color: var(--ink); }
.tm-t4-pdf .section-heading { margin-bottom: 24px; }
.tm-t4-pdf .section-heading.sub { margin-top: 32px; }
.tm-t4-pdf .template-note { font-size: 12px; line-height: 1.65; color: var(--muted); margin-top: 8px; }
.tm-t4-pdf .field dt { font-size: 14px; font-weight: 700; color: var(--muted); margin-bottom: 8px; }
.tm-t4-pdf .field dd { font-size: 16px; line-height: 1.65; color: var(--ink); }

/* 第 1 页：封面 */
.tm-t4-pdf.cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  height: 1123px;
  background: linear-gradient(150deg, #ffffff 55%, #f7fbff 88%, #ffffff);
}
.tm-t4-pdf.cover.female {
  background: linear-gradient(150deg, #ffffff 55%, #fbf9ff 88%, #ffffff);
}
.tm-t4-pdf .cover-header { width: 100%; display: flex; justify-content: flex-end; }
.tm-t4-pdf .cover-message {
  font-size: 16px;
  line-height: 1.75;
  color: var(--body);
  text-align: right;
  opacity: 0.75;
}
.tm-t4-pdf .cover-title { width: 100%; margin-top: 36px; text-align: center; }
.tm-t4-pdf .school { font-size: 20px; color: var(--muted); font-weight: 700; }
.tm-t4-pdf.cover h1 { font-size: 52px; line-height: 1.3; color: var(--ink); margin-top: 8px; letter-spacing: 4px; }
.tm-t4-pdf .sources { font-size: 14px; margin-top: 12px; color: var(--muted); }
.tm-t4-pdf .cover-art { width: 392px; height: 392px; object-fit: contain; margin: 28px 0; }
.tm-t4-pdf .cover-identity { width: 100%; padding-top: 24px; margin-top: auto; padding-bottom: 24px; }
.tm-t4-pdf .cover-name { font-size: 40px; line-height: 1.3; font-weight: 700; color: var(--ink); }
.tm-t4-pdf .cover-class { font-size: 16px; margin-top: 8px; color: var(--body); }
.tm-t4-pdf .cover-date { font-size: 14px; margin-top: 24px; color: var(--muted); }

/* 第 2 页：基础信息汇总 */
.tm-t4-pdf .matrix { width: 100%; border-collapse: collapse; table-layout: fixed; text-align: left; }
.tm-t4-pdf .matrix .dimension-col { width: 104px; }
.tm-t4-pdf .matrix thead th {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  padding: 12px 8px;
  background: var(--blue);
  vertical-align: top;
}
.tm-t4-pdf .matrix thead th:first-child { padding-left: 0; background: var(--paper); }
.tm-t4-pdf .matrix tbody th {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.65;
  color: var(--ink);
  padding: 12px 14px 12px 0;
  vertical-align: top;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.tm-t4-pdf .matrix .source-cell {
  font-size: 13.5px;
  line-height: 1.65;
  padding: 12px 8px 8px;
  vertical-align: top;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.tm-t4-pdf .matrix .judgment-cell { padding: 0 8px 12px; }
.tm-t4-pdf .result {
  padding: 8px 12px;
  background: var(--blue);
  border-radius: 8px;
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr);
  gap: 8px;
  align-items: start;
}
.tm-t4-pdf .result-label { font-size: 12px; color: var(--muted); line-height: 24px; }
.tm-t4-pdf .result-value { font-size: 13.5px; line-height: 24px; color: var(--ink); font-weight: 400; }
.tm-t4-pdf .choice-list { display: flex; gap: 4px 12px; align-items: center; flex-wrap: wrap; }
.tm-t4-pdf .choice { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; line-height: 24px; }
.tm-t4-pdf .choice .mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 13px;
  height: 13px;
  border: 1px solid #617b93;
  border-radius: 3px;
  font-size: 10px;
  color: #ffffff;
}
.tm-t4-pdf .choice.selected { color: var(--ink); font-weight: 700; }
.tm-t4-pdf .choice.selected .mark { background: var(--ink); border-color: var(--ink); }

/* 第 3 页：成像卡与五育初印象 */
.tm-t4-pdf .student-meta { display: flex; gap: 32px; margin: 0 0 24px; font-size: 14px; }
.tm-t4-pdf .student-meta b { color: var(--ink); }
.tm-t4-pdf .quote-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.tm-t4-pdf .quote-card { background: var(--blue); border-radius: 12px; padding: 16px; }
.tm-t4-pdf .quote-card:nth-child(2) { background: var(--violet); }
.tm-t4-pdf .quote-card:nth-child(3) { background: var(--green); }
.tm-t4-pdf .quote-card h3 { font-size: 16px; margin-bottom: 12px; }
.tm-t4-pdf .quote-card blockquote { font-size: 14px; line-height: 1.7; margin-top: 8px; }
.tm-t4-pdf .quote-card .context { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; }

.tm-t4-pdf .rows-head, .tm-t4-pdf .evidence-row {
  display: grid;
  grid-template-columns: 164px minmax(0, 1fr);
  gap: 24px;
}
.tm-t4-pdf .rows-head { font-size: 12px; color: var(--muted); margin-bottom: 8px; }
.tm-t4-pdf .evidence-row { padding: 16px 0; border-top: 1px solid var(--line); }
.tm-t4-pdf .evidence-row h3 { font-size: 16px; line-height: 1.6; }
.tm-t4-pdf .dimension-main { display: block; font-size: 24px; line-height: 1.2; margin-bottom: 6px; }
.tm-t4-pdf .dimension-note { display: block; font-size: 13px; white-space: nowrap; line-height: 1.5; }
.tm-t4-pdf .evidence-row p { font-size: 15px; line-height: 1.75; }
.tm-t4-pdf .three-rows .evidence-row { padding: 20px 0; }
.tm-t4-pdf .three-rows .evidence-row p { font-size: 15.5px; }

/* 第 4 页：光芒图初始方向 */
.tm-t4-pdf .light-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 24px 32px; }
.tm-t4-pdf .synthesis { margin-top: 24px; padding: 20px 24px; background: var(--green); border-radius: 12px; }
.tm-t4-pdf .synthesis dt { color: var(--green-ink); margin-bottom: 8px; font-size: 14px; font-weight: 700; }
.tm-t4-pdf .synthesis dd { font-size: 15.5px; line-height: 1.75; color: var(--body); }
.tm-t4-pdf .synthesis .template-note { color: var(--green-ink); margin-top: 12px; }

/* 第 5 页：待观察区与成像寄语 */
.tm-t4-pdf .watch-help { font-size: 14px; color: var(--muted); margin-bottom: 24px; }
.tm-t4-pdf .watch-list { display: grid; gap: 22px; }
.tm-t4-pdf .watch-item { display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 16px; }
.tm-t4-pdf .watch-number { font-size: 20px; font-weight: 700; color: #315d86; line-height: 1.4; font-variant-numeric: tabular-nums; }
.tm-t4-pdf .watch-item h3 { font-size: 16px; margin-bottom: 6px; }
.tm-t4-pdf .watch-item p { font-size: 15.5px; line-height: 1.75; }

.tm-t4-pdf .message-box { padding: 24px; background: var(--blue); border-radius: 12px; }
.tm-t4-pdf .sentence-fill { font-size: 15.5px; line-height: 1.85; color: var(--body); }
.tm-t4-pdf .sentence-fill + .sentence-fill { margin-top: 22px; }
.tm-t4-pdf .filled-answer {
  display: inline;
  border-bottom: 1px solid var(--ink);
  padding-bottom: 2px;
  color: var(--ink);
}
`;

export function buildInitialPortraitPdfFileName(doc: InitialPortraitDocument): string {
  const safeName = doc.meta.studentName.replace(/[\\/:*?"<>|]/g, '').trim() || '学生';
  const safeDate = doc.meta.imagingDate.replace(/[^0-9-]/g, '') || 'report';
  return `${safeName}_${doc.meta.coverTitle}_${safeDate}.pdf`;
}

/** 组装工具四 A4 页面 HTML（默认 5 页与校方认可版本一致；若待观察卡片超过 3 张自动拆页避免拥挤）。 */
export function buildInitialPortraitA4PagesHtml(
  doc: InitialPortraitDocument,
  coverArtworkSrc: string,
): string[] {
  const { meta, currentContent } = doc;
  const dateZh = formatImagingDateZh(meta.imagingDate);
  const splitWatchAndMessage = currentContent.watchList.length > 3;
  const totalPages = splitWatchAndMessage ? 6 : 5;
  const formatFooter = (pageNo: number) =>
    `<div class="page-footer">${String(pageNo).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}</div>`;

  // 第 1 页：封面
  const page1 = `
    <section class="tm-t4-pdf cover ${meta.gender}" data-a4-page="1">
      <div class="cover-header">
        <p class="cover-message">${escapeHtml(meta.motto)}</p>
      </div>
      <div class="cover-title">
        <div class="school">${escapeHtml(meta.schoolName)}</div>
        <h1>${escapeHtml(meta.coverTitle)}</h1>
      </div>
      <p class="sources">${escapeHtml(meta.sourcesLabel)}</p>
      <img class="cover-art" src="${escapeHtml(coverArtworkSrc)}" width="392" height="392" alt="" />
      <div class="cover-identity">
        <p class="cover-name">${escapeHtml(meta.studentName)}</p>
        <p class="cover-class">${escapeHtml(meta.className)}</p>
        <p class="cover-date">成像日期：${escapeHtml(dateZh)}</p>
      </div>
      ${formatFooter(1)}
    </section>
  `;

  // 第 2 页：一、基础信息汇总
  const matrixRowsHtml = currentContent.observations.map(obs => {
    const dimMeta = getObservationDimensionMeta(obs.dimensionKey);
    const judgmentHtml = obs.dimensionKey === 'temperament'
      ? `<div class="choice-list">${TEMPERAMENT_JUDGMENT_OPTIONS.map(option => {
          const selected = obs.temperamentJudgment === option.value;
          return `<span class="choice ${selected ? 'selected' : ''}"><span class="mark">${selected ? '✓' : ''}</span><span>${escapeHtml(option.value)}</span></span>`;
        }).join('')}</div>`
      : `<p class="result-value">${escapeMultiline(formatObservationJudgment(obs))}</p>`;

    return `
      <tbody>
        <tr>
          <th scope="rowgroup" rowspan="2">${escapeHtml(dimMeta.label)}</th>
          <td class="source-cell">${escapeMultiline(obs.parent)}</td>
          <td class="source-cell">${escapeMultiline(obs.child)}</td>
          <td class="source-cell">${escapeMultiline(obs.teacher)}</td>
        </tr>
        <tr>
          <td class="judgment-cell" colspan="3">
            <div class="result">
              <span class="result-label">初步判断</span>
              ${judgmentHtml}
            </div>
          </td>
        </tr>
      </tbody>
    `;
  }).join('');

  const page2 = `
    <section class="tm-t4-pdf" data-a4-page="2">
      <header class="section-heading"><h2>一、基础信息汇总</h2></header>
      <table class="matrix">
        <colgroup><col class="dimension-col" /><col /><col /><col /></colgroup>
        <thead>
          <tr>
            <th>观察维度</th>
            <th>家长问卷</th>
            <th>学生访谈</th>
            <th>教师观察</th>
          </tr>
        </thead>
        ${matrixRowsHtml}
      </table>
      ${formatFooter(2)}
    </section>
  `;

  // 第 3 页：二、成像卡 + 五育初印象
  const parentQuotesHtml = currentContent.voices.parent
    .map(item => `<blockquote>${escapeMultiline(item)}</blockquote>`)
    .join('');
  const childQuotesHtml = currentContent.voices.child
    .map(item => `<blockquote>${escapeMultiline(item)}</blockquote>`)
    .join('');
  const teacherQuotesHtml = currentContent.voices.teacher
    .map(entry => `<blockquote>${entry.context ? `<span class="context">${escapeHtml(entry.context)}</span>` : ''}${escapeMultiline(entry.quote)}</blockquote>`)
    .join('');

  const fiveRowsHtml = FIVE_EDUCATION_FIELDS.map(field => `
    <article class="evidence-row">
      <h3>
        <span class="dimension-main">${escapeHtml(field.badge)}</span>
        <span class="dimension-note">（${escapeHtml(field.subtitle)}）</span>
      </h3>
      <p>${escapeMultiline(currentContent.fiveEducations[field.key])}</p>
    </article>
  `).join('');

  const page3 = `
    <section class="tm-t4-pdf" data-a4-page="3">
      <header class="section-heading"><h2>二、成像卡</h2></header>
      <div class="student-meta">
        <p>学生姓名：<b>${escapeHtml(meta.studentName)}</b></p>
        <p>成像日期：<b>${escapeHtml(dateZh)}</b></p>
      </div>
      <div class="quote-grid">
        <article class="quote-card"><h3>家长说……</h3>${parentQuotesHtml}</article>
        <article class="quote-card"><h3>孩子说……</h3>${childQuotesHtml}</article>
        <article class="quote-card"><h3>老师看到了……</h3>${teacherQuotesHtml}</article>
      </div>
      <header class="section-heading sub"><h2>五育初印象</h2></header>
      <div class="evidence-rows">
        <div class="rows-head"><span>五育方面</span><span>当前可见状态</span></div>
        ${fiveRowsHtml}
      </div>
      ${formatFooter(3)}
    </section>
  `;

  // 第 4 页：三力小萌芽 + 光芒图初始方向
  const threeRowsHtml = THREE_CAPABILITY_FIELDS.map(field => `
    <article class="evidence-row">
      <h3>${escapeHtml(field.label)}</h3>
      <p>${escapeMultiline(currentContent.threeCapabilities[field.key])}</p>
    </article>
  `).join('');

  const lightFields = [
    { label: '孩子自己最想要的超能力：', value: formatLightChoice(currentContent.lightDirection.childWant) },
    { label: '孩子觉得自己最厉害的超能力：', value: formatLightChoice(currentContent.lightDirection.childStrong) },
    { label: '家长最希望优先发展的方向：', value: formatLightChoiceList(currentContent.lightDirection.parentPriority) },
    { label: '教师观察到的兴趣显性倾向：', value: formatLightChoice(currentContent.lightDirection.teacherTendency) },
  ];

  const page4 = `
    <section class="tm-t4-pdf" data-a4-page="4">
      <header class="section-heading"><h2>三力小萌芽</h2></header>
      <div class="evidence-rows three-rows">
        <div class="rows-head"><span>三力</span><span>萌芽证据（具体行为）</span></div>
        ${threeRowsHtml}
      </div>
      <header class="section-heading sub"><h2>光芒图初始方向</h2></header>
      <dl class="light-fields">
        ${lightFields.map(item => `<div class="field"><dt>${escapeHtml(item.label)}</dt><dd>${escapeMultiline(item.value || '—')}</dd></div>`).join('')}
      </dl>
      <dl class="synthesis">
        <dt>交汇建议（核心光芒可能方向）：</dt>
        <dd>${escapeMultiline(currentContent.lightDirection.synthesis)}</dd>
        <p class="template-note">（此为“待验证的假设”，而非定论。）</p>
      </dl>
      ${formatFooter(4)}
    </section>
  `;

  // 第 5 页（及超长时的第 6 页）：需要留意的“待观察区” + 成像寄语
  const watchBlockHtml = `
    <header class="section-heading"><h2>需要留意的“待观察区”</h2></header>
    <p class="watch-help">三方信息不一致、或只有一方提到、或教师还不确定的地方。此为教育敏感区，需后续跟进，但不做负面定性。</p>
    <div class="watch-list">
      ${currentContent.watchList.map((item, idx) => `
        <article class="watch-item">
          <span class="watch-number">${String(idx + 1).padStart(2, '0')}</span>
          <div>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeMultiline(item.text)}</p>
          </div>
        </article>
      `).join('')}
    </div>
  `;

  const traitsHtml = currentContent.message.traits
    .map((trait, idx) => `${(['①', '②', '③'] as const)[idx]}<span class="filled-answer">${escapeHtml(trait)}</span>`)
    .join(' ');

  const messageBlockHtml = (isSub: boolean) => `
    <header class="section-heading${isSub ? ' sub' : ''}"><h2>成像寄语（给老师自己的一句话提醒）</h2></header>
    <div class="message-box">
      <p class="sentence-fill">这个孩子最让我印象深刻的三个特质是：<br />${traitsHtml}</p>
      <p class="sentence-fill">他/她来到我们面前时，最需要被理解的是：<br /><span class="filled-answer">${escapeMultiline(currentContent.message.mostNeedToBeUnderstood)}</span></p>
      <p class="sentence-fill">${escapeHtml(COMPANION_FRAME_PREFIX)}<br /><span class="filled-answer">${escapeHtml(currentContent.message.companionStartPoint)}</span>${escapeHtml(COMPANION_FRAME_SUFFIX)}</p>
    </div>
  `;

  if (!splitWatchAndMessage) {
    const page5 = `
      <section class="tm-t4-pdf" data-a4-page="5">
        ${watchBlockHtml}
        ${messageBlockHtml(true)}
        ${formatFooter(5)}
      </section>
    `;
    return [page1, page2, page3, page4, page5];
  }

  const page5 = `
    <section class="tm-t4-pdf" data-a4-page="5">
      ${watchBlockHtml}
      ${formatFooter(5)}
    </section>
  `;
  const page6 = `
    <section class="tm-t4-pdf" data-a4-page="6">
      ${messageBlockHtml(false)}
      ${formatFooter(6)}
    </section>
  `;
  return [page1, page2, page3, page4, page5, page6];
}

/** 直接导出「学生初成像」多页标准 A4 PDF 文件并触发下载（完全反映老师当前编辑后的最新内容）。 */
export async function exportStudentInitialPortraitPdf(
  doc: InitialPortraitDocument,
  coverArtworkSrc: string,
): Promise<{ fileName: string; pageCount: number }> {
  const inlineCoverSrc = await resolveImageToDataUrl(coverArtworkSrc);
  const pagesHtml = buildInitialPortraitA4PagesHtml(doc, inlineCoverSrc);
  const fileName = buildInitialPortraitPdfFileName(doc);
  return exportA4PagesAsPdf({
    pagesHtml,
    stylesCss: INITIAL_PORTRAIT_A4_CSS,
    fileName,
  });
}
