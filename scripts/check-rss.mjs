/**
 * [INPUT]: 读取构建产物或命令行指定的 feed.xml。
 * [OUTPUT]: 断言全文、链接、顺序和时间窗口符合订阅约定。
 * [POS]: 在 pnpm build 后运行，独立于部署流程。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDocument} from 'domino';
import xml from 'xml-js';

const source = readFileSync(process.argv[2] ?? 'docs/.vitepress/dist/feed.xml', 'utf8');
const feed = xml.xml2js(source, {compact: true});
const ids = new Set();
let previous = Infinity;
let codeBlocks = 0;
let images = 0;
const items = [feed.rss.channel.item ?? []].flat();
const now = Date.now();
assert.ok(items.length <= 10);
for (const item of items) {
  const id = item.guid._text;
  const date = Date.parse(item.pubDate._text);
  assert.ok(date >= now - 60 * 86400000 - 60000 && date <= now, id);
  assert.ok(id.startsWith("https://01petard.github.io/blog-vue-vitepress/"), id);
  assert.ok(date <= previous && !ids.has(id), id);
  previous = date;
  ids.add(id);
  assert.doesNotMatch(decodeURIComponent(id), /\/_private\/|开发信息备忘录_|\/index\.html$/);
  const body = createDocument(item['content:encoded']._cdata).body;
  if (id.endsWith('/about.html')) assert.match(body.textContent, /(?:[\w\u4e00-\u9fff]+ · ){5}/);
  if (decodeURIComponent(id).endsWith('/StartHistory的实现原理.html')) assert.ok(body.querySelector('img[src]'), id);
  assert.ok(body.textContent.trim() || body.querySelectorAll('img').length, id);
  assert.equal(body.querySelectorAll('button,script,iframe,.line-numbers-wrapper,.header-anchor').length, 0, id);
  for (const link of body.querySelectorAll('a[href],img')) {
    assert.match(link.getAttribute('href') ?? link.getAttribute('src'), /^(https?:\/\/|mailto:)/, id);
  }
  codeBlocks += body.querySelectorAll('pre code').length;
  images += body.querySelectorAll('img').length;
}
console.log(`${ids.size} 篇，${codeBlocks} 个代码块，${images} 张图片`);
