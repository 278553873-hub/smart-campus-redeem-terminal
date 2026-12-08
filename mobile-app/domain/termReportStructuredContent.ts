export interface StructuredReportItem {
  title: string;
  text: string;
}

export interface ParsedStructuredReportHtml {
  intro?: string;
  items: StructuredReportItem[];
}

const stripTags = (raw: string): string =>
  raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim();

/**
 * 将期末报告 AI（人工智能）富文本（如成长建议、亲子活动指南）解析为：
 * - intro：引导语（落于 ReportCategory 分类说明）
 * - items：若干带标题的独立条目（逐条渲染为标准报告卡片，消除大段文字堆砌）
 *
 * 兼容两种常见段落结构：
 * 1. `<p><strong>标题</strong></p><p>正文</p>`（平台默认通用文案）
 * 2. `<p><strong>标题</strong>：正文</p>`（学校定制学生文案）
 */
export const parseStructuredReportHtml = (html: string): ParsedStructuredReportHtml => {
  if (!html) return { items: [] };

  const paragraphs = Array.from(html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi))
    .map(match => match[1].trim())
    .filter(Boolean);

  if (paragraphs.length === 0) {
    return { items: [] };
  }

  let intro: string | undefined;
  const items: StructuredReportItem[] = [];
  let pendingTitle: string | null = null;

  for (const para of paragraphs) {
    // 模式 A：整段仅包含一个 <strong>标题</strong>
    const headingOnlyMatch = para.match(/^<strong\b[^>]*>([\s\S]*?)<\/strong>$/i);
    if (headingOnlyMatch) {
      const title = stripTags(headingOnlyMatch[1]);
      if (title) {
        pendingTitle = title;
        continue;
      }
    }

    // 模式 B：以 <strong>标题</strong> 开头，后接分隔符与正文
    const inlineHeadingMatch = para.match(/^<strong\b[^>]*>([\s\S]*?)<\/strong>\s*[：:·\-—]?\s*([\s\S]+)$/i);
    if (inlineHeadingMatch) {
      const title = stripTags(inlineHeadingMatch[1]);
      const text = stripTags(inlineHeadingMatch[2]);
      if (title && text) {
        pendingTitle = null;
        items.push({ title, text });
        continue;
      }
    }

    const plain = stripTags(para);
    if (!plain) continue;

    if (pendingTitle) {
      items.push({ title: pendingTitle, text: plain });
      pendingTitle = null;
    } else if (items.length === 0 && !intro) {
      intro = plain;
    } else if (items.length > 0) {
      const last = items[items.length - 1];
      last.text = `${last.text}\n${plain}`;
    } else {
      intro = `${intro}\n${plain}`;
    }
  }

  return { intro, items };
};
