/**
 * [INPUT]: 读取 VitePress 公开页面、文章元数据和 Git 历史。
 * [OUTPUT]: generateRss 在构建目录写入近 60 天最新 10 篇全文 feed.xml。
 * [POS]: config.mts 在 buildEnd 调用，永久地址保持订阅标识稳定。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import {execFileSync} from 'node:child_process';
import {createDocument} from 'domino';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Feed} from 'feed';
import {createContentLoader, type SiteConfig} from 'vitepress';

/**
 * 永久地址用于 RSS 的订阅地址、文章链接和唯一标识。
 * GitHub Pages 会将它重定向到当前绑定的自定义域名。
 */
export const PERMANENT_SITE_URL = 'https://01petard.github.io/blog-vue-vitepress/';

/**
 * 当前对外域名用于 sitemap、文章链接和正文资源；更换自定义域名时只需要修改这里。
 */
export const CURRENT_SITE_URL = 'https://doc.bugstack.top/';
export const RSS_PATH = 'feed.xml';
export const RSS_URL = new URL(RSS_PATH, PERMANENT_SITE_URL).href;

const ARTICLE_DATE_PATTERN =
  /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/;

/**
 * 兼容历史文章中未补零、未声明时区的日期，并统一按东八区解析。
 */
function parseArticleDate(value: unknown): Date | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }
  if (typeof value !== 'string') {
    return undefined;
  }

  const rawDate = value.trim();
  const match = ARTICLE_DATE_PATTERN.exec(rawDate);
  const normalizedDate = match
    ? `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}T` +
    `${(match[4] ?? '0').padStart(2, '0')}:${(match[5] ?? '0').padStart(2, '0')}:` +
    `${(match[6] ?? '0').padStart(2, '0')}+08:00`
    : rawDate;
  const date = new Date(normalizedDate);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function normalizeTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(String).map(tag => tag.trim()).filter(Boolean);
  }
  return typeof value === 'string'
    ? value.split(',').map(tag => tag.trim()).filter(Boolean)
    : [];
}

/**
 * 只读取最终页面中的文章。保留语义标签，去掉依赖站点脚本和主题的控件。
 */
function articleBody(html: string, link: string) {
  const doc = createDocument(html);
  const body = doc.querySelector('main .vp-doc');
  if (!body) throw new Error(`未找到文章正文：${link}`);
  for (const el of body.querySelectorAll('script, style, iframe, object, embed, svg, button, .header-anchor, .line-numbers-wrapper, .lang, .vp-code-group .tabs')) {
    el.remove();
  }
  // 阅读器没有词云的 CSS 间距，使用可换行的文本分隔符。
  for (const cloud of body.querySelectorAll('.word-cloud .cloud-content')) {
    cloud.textContent = Array.from(cloud.querySelectorAll('.tag'), tag => tag.textContent?.trim()).join(' · ');
  }
  for (const code of body.querySelectorAll('pre code')) {
    const lines = code.querySelectorAll('.line');
    if (lines.length) code.textContent = Array.from(lines, line => line.textContent).join('\n');
  }
  for (const input of body.querySelectorAll('input[type=checkbox]')) {
    input.replaceWith(input.hasAttribute('checked') ? '☑ ' : '☐ ');
  }
  const allowed = new Set('p br hr h1 h2 h3 h4 h5 h6 a img strong em b i del s u mark sub sup kbd pre code blockquote ul ol li table thead tbody tfoot tr th td caption details summary figure figcaption dl dt dd div'.split(' '));
  for (const el of body.querySelectorAll('*')) {
    const tag = el.localName;
    if (!allowed.has(tag)) {
      while (el.firstChild) el.parentNode!.insertBefore(el.firstChild, el);
      el.remove();
      continue;
    }
    const attr = tag === 'a' ? 'href' : tag === 'img' ? 'src' : '';
    const raw = attr && el.getAttribute(attr);
    for (const {name} of Array.from(el.attributes)) {
      if (!['alt', 'title', 'colspan', 'rowspan', 'start', 'id'].includes(name)) el.removeAttribute(name);
    }
    if (raw && URL.canParse(raw, link)) {
      const url = new URL(raw, link);
      if (['http:', 'https:'].includes(url.protocol) || (attr === 'href' && url.protocol === 'mailto:')) {
        el.setAttribute(attr, url.href);
      }
    }
    if (tag === 'img' && !el.hasAttribute('src')) el.remove();
    if (tag === 'img') el.setAttribute('style', 'max-width:100%;height:auto');
    if (tag === 'pre') el.setAttribute('style', 'white-space:pre-wrap;overflow-wrap:anywhere');
  }
  // 避免将旧教程中的凭据、示例口令和认证头传播到订阅缓存。
  for (const el of body.querySelectorAll('*')) {
    for (const node of Array.from(el.childNodes)) {
      if (node.nodeType !== 3 || !node.nodeValue) continue;
      node.nodeValue = node.nodeValue
        .replace(/\b(?:sk-|ghp_|LTAI|AKIA)[a-zA-Z0-9_-]{15,}/g, '[redacted]')
        .replace(/(\b(?:access[_-]?key(?:id|secret)|secret[_-]?key|api[_-]?key|password|passwd|access[_-]?token)\b["']?\s*[:=]\s*["']?)[^\s"';,]{5,}/gi, '$1[redacted]')
        .replace(/(\bBearer +)[a-zA-Z0-9._-]{15,}/gi, '$1[redacted]');
    }
  }
  const title = body.querySelector('h1')?.textContent?.trim();
  const excerpt = body.querySelector('p')?.textContent?.trim().replace(/\s+/g, ' ').slice(0, 160);
  const content = body.innerHTML.replace(/<!--[\s\S]*?-->/g, '').trim();
  return {title, excerpt, content};
}

/**
 * 按首次提交时间补全无日期文章。只收录有 Git 记录的公开栏目。
 */
export async function generateRss(siteConfig: SiteConfig): Promise<void> {
  const history = execFileSync('git', ['-c', 'core.quotepath=false', 'log', '--relative',
    '--format=%at', '--name-only', '--diff-filter=A', '--no-renames', '--', '.'], {
    cwd: siteConfig.srcDir, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
  });
  const created = new Map<string, Date>();
  let timestamp = 0;
  for (const line of history.split('\n')) {
    if (/^\d+$/.test(line)) timestamp = Number(line) * 1000;
    else if (line.endsWith('.md')) created.set(line, new Date(timestamp));
  }
  const pages = await createContentLoader(['{开发,软件,硬件,杂谈}/**/*.md', 'about.md'], {includeSrc: true}).load();
  const articles = [];
  for (const {frontmatter, url, src} of pages) {
    const file = url.slice(1).replace(/\.html$/, '.md');
    if (!created.has(file) || url.endsWith('/') || /(^|\/)[._]/.test(file) ||
        file.startsWith('开发/开发信息备忘录_') || frontmatter.draft === true || frontmatter.rss === false || frontmatter.private === true) continue;
    const id = new URL(url.slice(1), PERMANENT_SITE_URL).href;
    const link = new URL(url, CURRENT_SITE_URL).href;
    const html = await fs.readFile(path.join(siteConfig.outDir, url), 'utf8');
    const body = articleBody(html, link);
    if (!body.content) {
      console.warn('RSS 跳过空白页面', file);
      continue;
    }
    // YAML 会将未声明时区的时间解析成 UTC。先按原文解析本地时间。
    const rawDate = src?.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1].match(/^date:[ \t]*([^\r\n]+)/m)?.[1];
    const date = parseArticleDate(rawDate) ?? parseArticleDate(frontmatter.date) ?? created.get(file)!;
    const title = String(frontmatter.title || body.title || path.basename(file, '.md'));
    // 若页面仍含跨标签的疑似密钥，只输出原文入口。
    const sensitive = /\b(?:sk-|ghp_|LTAI|AKIA)[a-zA-Z0-9_-]{15,}/.test(body.content);
    articles.push({
      id, link, title, date, content: sensitive ? `<p><a href="${link}">阅读原文</a></p>` : body.content,
      description: sensitive ? title : String(frontmatter.description || body.excerpt || title),
      category: normalizeTags(frontmatter.tags).map(name => ({name}))
    });
  }
  if (!articles.length) throw new Error('RSS 未匹配到公开文章');
  articles.sort((a, b) => b.date.getTime() - a.date.getTime());

  const feed = new Feed({
    title: '代码港湾',
    description: '个人技术知识体系矩阵',
    id: PERMANENT_SITE_URL,
    link: PERMANENT_SITE_URL,
    language: 'zh-CN',
    favicon: new URL('favicon.ico', PERMANENT_SITE_URL).href,
    copyright: 'Copyright © 2025-present 01Petard',
    updated: new Date(),
    feedLinks: {
      rss: RSS_URL
    },
    author: {
      name: '01Petard',
      link: 'https://github.com/01Petard'
    }
  });

  const now = Date.now();
  const cutoff = now - 60 * 86400000;
  const recent = articles.filter(({date}) => date.getTime() >= cutoff && date.getTime() <= now);
  for (const article of recent.slice(0, 10)) {
    feed.addItem(article);
  }

  await fs.writeFile(path.join(siteConfig.outDir, RSS_PATH), feed.rss2(), 'utf-8');
}
