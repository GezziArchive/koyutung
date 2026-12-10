// ─────────────────────────────────────────────
//  KOYUTUNG — build.mjs（建置程式，平常不用動）
//
//  Vercel 每次部署時會自動執行這個檔案（本機預覽：npm run preview）：
//    1. 把整個網站原封不動複製到 dist/
//    2. 讀 carnet/ 裡的 .md 文章，產生每篇的網頁和 /carnet/ 列表頁
//    3. 在 sitemap.xml 後面加上隨筆的網址
//  網站實際上線的是 dist/ 資料夾。
//
//  文章有問題（檔名不對、少了 title 或 lang）時，那一篇會被跳過，
//  其他文章和整個網站照常上線；原因會印在 Vercel 的 Build Logs 裡。
// ─────────────────────────────────────────────

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT  = path.join(ROOT, 'dist');
const SITE = 'https://www.koyutung.art';
const AUTHOR = 'Ko Yu Tung 戈羽彤';
const DEFAULT_IMAGE = `${SITE}/images/web/She_is_Coral.webp`;

// 文章圖片的資料夾：先找 images/carnet/，找不到再找作品集的 images/web/
const IMAGE_DIRS = ['images/carnet', 'images/web'];

// 這些不屬於網站內容，不複製到 dist/
const NOT_PUBLISHED = new Set([
  'dist', 'node_modules', 'carnet', 'build.mjs', 'preview.mjs', 'package.json',
  'package-lock.json', 'vercel.json', 'images.7z',
]);

const warnings = [];
const warn = msg => { warnings.push(msg); console.warn(`⚠️  ${msg}`); };

// ── 共用語言設定（跟網頁讀的是同一個 i18n.js）──
const { LANGS, I18N } = vm.runInNewContext(
  fs.readFileSync(path.join(ROOT, 'i18n.js'), 'utf8') + '\n;({ LANGS, I18N })'
);
const t = (key, l = 'en') => (I18N[l] && I18N[l][key] !== undefined ? I18N[l][key] : I18N.en[key]);

// 文章開頭 lang: 可以寫 zh、中、zh-Hant 之類，都認得
function findLang(value) {
  const v = String(value || '').trim().toLowerCase();
  return LANGS.find(x => [x.code, x.label, x.html].some(k => k.toLowerCase() === v));
}

// ── 小工具 ──
const esc = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
const jsonForScript = obj => JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
const write = (rel, content) => {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};

// 讀 webp 的寬高，讓圖片載入前就先留好位置（讀不到就算了）
function webpSize(file) {
  try {
    const b = fs.readFileSync(file);
    if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
    const chunk = b.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (chunk === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const n = b.readUInt32LE(21);
      return { w: 1 + (n & 0x3fff), h: 1 + ((n >> 14) & 0x3fff) };
    }
  } catch (e) {}
  return null;
}

// ── 1. 複製網站 ──────────────────────────────

const published = name =>
  !name.startsWith('.') &&                    // .git、.vercel、.env 等
  name.toLowerCase() !== 'readme.md';

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const name of fs.readdirSync(ROOT)) {
  if (NOT_PUBLISHED.has(name) || !published(name)) continue;
  fs.cpSync(path.join(ROOT, name), path.join(OUT, name), {
    recursive: true,
    filter: src => published(path.basename(src)),
  });
}

// ── 2. 讀文章 ────────────────────────────────

const FILENAME = /^(\d{4})-(\d{2})-(\d{2})(-[a-z0-9]+(?:-[a-z0-9]+)*)?\.md$/;

function parseFrontMatter(raw, file) {
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!m) { warn(`${file}：開頭少了 --- 包起來的 title / lang 區塊，這篇先跳過`); return null; }
  const data = {};
  for (const line of m[1].split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i < 0) { warn(`${file}：看不懂這一行「${line.trim()}」（要寫成 名稱: 內容），已忽略`); continue; }
    let value = line.slice(i + 1).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    data[line.slice(0, i).trim().toLowerCase()] = value;
  }
  return { data, body: text.slice(m[0].length) };
}

function resolveImage(src, file, post) {
  // 完整網址或已經寫了路徑的，原樣使用
  if (/^(https?:)?\/\//.test(src) || src.startsWith('/')) return { url: src, size: null };
  const name = decodeURI(src).replace(/^\.\//, '');
  if (!/\.webp$/i.test(name)) warn(`${file}：圖片「${name}」不是 .webp，請先轉檔（網頁會比較快）`);
  for (const dir of IMAGE_DIRS) {
    const local = path.join(ROOT, dir, name);
    if (fs.existsSync(local)) {
      const url = `/${dir}/${name.split('/').map(encodeURIComponent).join('/')}`;
      post.images.push(SITE + url);
      return { url, size: webpSize(local) };
    }
  }
  warn(`${file}：找不到圖片「${name}」，請確認它在 images/carnet/ 裡，檔名大小寫也要一樣`);
  return { url: `/${IMAGE_DIRS[0]}/${encodeURIComponent(name)}`, size: null };
}

function renderMarkdown(body, file, post) {
  const md = new Marked({
    gfm: true,
    breaks: true,   // 直接按 Enter 換行就會換行，不用另外處理
    renderer: {
      image({ href, title, text }) {
        const { url, size } = resolveImage(href, file, post);
        const dims = size ? ` width="${size.w}" height="${size.h}"` : '';
        const caption = title || text;
        const cap = caption ? `<figcaption>${esc(caption)}</figcaption>` : '';
        return `<figure><img src="${esc(url)}" alt="${esc(text)}"${dims} loading="lazy" decoding="async">${cap}</figure>`;
      },
    },
  });
  return md.parse(body)
    // 單獨一行的圖片不要包在 <p> 裡
    .replace(/<p>\s*((?:<figure>[\s\S]*?<\/figure>\s*)+)<\/p>/g, '$1');
}

// 中文（之後的日文也是）文章裡夾的西文和數字：包上 <span class="lat">，
// 讓它們用 EB Garamond、放大到跟漢字看起來一樣大（大小在 style.css 的 .lat）
const CJK_LANGS = new Set(['zh', 'ja']);
const LATIN_RUN = /&(?:#\d+|#x[\da-f]+|\w+);|[A-Za-z0-9À-ÖØ-öø-ÿŒœ](?:[A-Za-z0-9À-ÖØ-öø-ÿŒœ'’.,:;!?()\-–—/% ]*[A-Za-z0-9À-ÖØ-öø-ÿŒœ.)!?%’])?/gi;
function wrapLatin(html) {
  let inCode = 0;
  return html.split(/(<[^>]+>)/).map(part => {
    if (part.startsWith('<')) {
      if (/^<(code|pre)[\s>]/i.test(part)) inCode++;
      else if (/^<\/(code|pre)>/i.test(part)) inCode = Math.max(0, inCode - 1);
      return part;
    }
    if (inCode) return part;
    return part.replace(LATIN_RUN, m => (m.startsWith('&') ? m : `<span class="lat">${m}</span>`));
  }).join('');
}

function plainText(html) {
  return html
    .replace(/<figure>[\s\S]*?<\/figure>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function excerpt(text, max) {
  const chars = Array.from(text);
  return chars.length > max ? chars.slice(0, max).join('').trim() + '…' : text;
}

const carnetDir = path.join(ROOT, 'carnet');
const files = fs.existsSync(carnetDir)
  ? fs.readdirSync(carnetDir).filter(f => f.toLowerCase().endsWith('.md') && !f.startsWith('_'))
  : [];

const posts = [];
for (const original of files) {
  const file = `carnet/${original}`;
  const name = original.toLowerCase();
  const fm = name.match(FILENAME);
  if (!fm) {
    warn(`${file}：檔名要像 2026-11-28.md 或 2026-11-28-pigment.md（短名稱只能用英文小寫、數字和 -），這篇先跳過`);
    continue;
  }
  const date = `${fm[1]}-${fm[2]}-${fm[3]}`;
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) {
    warn(`${file}：日期 ${date} 不存在，這篇先跳過`);
    continue;
  }

  const parsed = parseFrontMatter(fs.readFileSync(path.join(carnetDir, original), 'utf8'), file);
  if (!parsed) continue;
  const { data, body } = parsed;

  if (/^(true|yes|是)$/i.test(data.draft || '')) { console.log(`· ${file}：草稿，不上線`); continue; }
  if (!data.title) { warn(`${file}：少了 title:（標題），這篇先跳過`); continue; }
  const L = findLang(data.lang);
  if (!L) {
    warn(`${file}：lang: 要填 ${LANGS.map(x => x.code).join(' / ')} 其中一個（現在是「${data.lang || '空的'}」），這篇先跳過`);
    continue;
  }

  const slug = name.replace(/\.md$/, '');
  const post = {
    slug, date, lang: L, title: data.title, images: [],
    url: `${SITE}/carnet/${slug}/`,
    // 之後要補翻譯時：在這裡記下對應的其他語言版本，文章頁就能加上 hreflang 互相連結
    translations: [],
  };
  post.html = renderMarkdown(body, file, post);
  const text = plainText(post.html);
  post.titleHtml = esc(post.title);
  if (CJK_LANGS.has(L.code)) {
    post.html = wrapLatin(post.html);
    post.titleHtml = wrapLatin(post.titleHtml);
  }
  post.description = data.description || excerpt(text, L.code === 'en' || L.code === 'fr' ? 150 : 80);
  if (!text) warn(`${file}：內文是空的`);
  posts.push(post);
}

posts.sort((a, b) => (a.date === b.date ? b.slug.localeCompare(a.slug) : b.date.localeCompare(a.date)));

const slugs = new Set();
for (const p of posts) {
  if (slugs.has(p.slug)) warn(`carnet/${p.slug}.md：有兩個同名檔案（大小寫不同），只會留下一篇`);
  slugs.add(p.slug);
}

// ── 3. 產生網頁 ──────────────────────────────

const displayDate = date => date.replace(/-/g, '.');

function page({ htmlLang, contentLang, title, description, canonical, ogType, ogImage, jsonLd, body,
                noindex = false, navActive = 'journal' }) {
  const journalActive = navActive === 'journal';
  // 404 之類不給搜尋引擎收錄的頁面：不放 canonical、分享資料和 JSON-LD
  const seo = noindex ? `  <meta name="robots" content="noindex" />
` : `  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:image" content="${esc(ogImage)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">
${jsonForScript(jsonLd)}
  </script>
`;
  return `<!DOCTYPE html>
<!-- 這個檔案是 build.mjs 自動產生的，請改 carnet/ 裡的 .md 文章，不要直接改這裡 -->
<html lang="${htmlLang}"${contentLang ? ' data-content-lang' : ''}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
${seo}  <link rel="icon" href="/favicon.ico" sizes="any" />
  <link rel="icon" type="image/png" href="/images/char_ge.png" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <!-- 字型：西文 Cormorant Garamond、EB Garamond；中文 Noto Serif TC（只會下載頁面上用到的字） -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&family=EB+Garamond:ital,wght@0,400;1,400&display=swap" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@400;600&display=swap" />
  <script>
    // 開頁前先套用記住的模式，避免畫面閃一下
    try { var t = localStorage.getItem('theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
  </script>
  <script>document.documentElement.classList.add('js')</script>
  <link rel="stylesheet" href="/style.css" />
</head>
<body>

<nav>
  <a class="brand" href="/">Koyutung</a>
  <ul class="nav-center">
    <li><a href="/" data-i18n="nav.works">${t('nav.works')}</a></li>
    <li><a href="/#info" data-i18n="nav.info">${t('nav.info')}</a></li>
    <li${journalActive ? ' class="active"' : ''}><a href="/carnet/" data-i18n="nav.journal"${journalActive ? ' aria-current="page"' : ''}>${t('nav.journal')}</a></li>
    <li><a href="https://www.gezziarchive.com/index.html" target="_blank" rel="noopener">Coulisses ↗</a></li>
  </ul>
  <div class="nav-right">
    <div class="theme-switcher">
      <button class="theme-btn" data-theme-choice="light" data-i18n="theme.light">${t('theme.light')}</button>
      <button class="theme-btn" data-theme-choice="dark" data-i18n="theme.dark">${t('theme.dark')}</button>
    </div>
    <div class="lang-switcher"></div>
  </div>
</nav>

${body}

<footer class="site-footer">
  <span>© ${new Date().getFullYear()} ${AUTHOR}</span>
</footer>

<script src="/i18n.js"></script>
<script src="/site.js"></script>
<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
<script defer src="/_vercel/insights/script.js"></script>
</body>
</html>
`;
}

const authorLd = { '@type': 'Person', name: 'Ko Yu Tung', alternateName: '戈羽彤', url: `${SITE}/` };
const badge = L => `<span class="carnet-badge" title="${esc(L.html)}">${esc(L.label)}</span>`;

// 每篇文章
for (const p of posts) {
  const body = `<main class="carnet-layout">
  <aside class="carnet-side">
    <a class="back-btn" href="/carnet/">← <span data-i18n="carnet.back">${t('carnet.back')}</span></a>
    <div class="carnet-meta">
      <time datetime="${p.date}">${displayDate(p.date)}</time>
      ${badge(p.lang)}
    </div>
  </aside>
  <article class="carnet-main">
    <h1 class="post-title">${p.titleHtml}</h1>
    <div class="work-divider"></div>
    <div class="post-body">
${p.html}
    </div>
  </article>
</main>`;

  write(`carnet/${p.slug}/index.html`, page({
    htmlLang: p.lang.html,
    contentLang: true,
    title: `${p.title} · ${AUTHOR}`,
    description: p.description,
    canonical: p.url,
    ogType: 'article',
    ogImage: p.images[0] || DEFAULT_IMAGE,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: p.title,
      description: p.description,
      datePublished: p.date,
      inLanguage: p.lang.html,
      url: p.url,
      mainEntityOfPage: p.url,
      image: p.images.length ? p.images : [DEFAULT_IMAGE],
      author: authorLd,
    },
    body,
  }));
}

// 列表頁
const journalNames = LANGS.map(L => t('nav.journal', L.code)).filter((v, i, a) => a.indexOf(v) === i).join(' · ');
const listItems = posts.length
  ? posts.map(p => `      <li class="carnet-item">
        <a href="/carnet/${p.slug}/">
          <span class="carnet-meta">
            <time datetime="${p.date}">${displayDate(p.date)}</time>
            ${badge(p.lang)}
          </span>
          <span class="carnet-item-text" lang="${p.lang.html}">
            <span class="carnet-item-title">${p.titleHtml}</span>
            <span class="carnet-item-desc">${esc(p.description)}</span>
          </span>
        </a>
      </li>`).join('\n')
  : `      <li class="carnet-empty" data-i18n="carnet.empty">${t('carnet.empty')}</li>`;

// 還沒有任何文章：首頁導覽列先不顯示「隨筆」，也不產生列表頁和 sitemap 網址
// （寫了第一篇之後，下次部署就會自動出現）
// 找不到網頁時顯示的 404.html（Vercel 會自動拿它來顯示，狀態碼維持 404）
write('404.html', page({
  htmlLang: 'en',
  contentLang: false,
  title: `${t('nf.title')} · ${AUTHOR}`,
  description: t('nf.text'),
  noindex: true,
  navActive: null,
  body: `<main class="notfound">
  <p class="notfound-code">404</p>
  <h1 class="notfound-title" data-i18n="nf.title">${t('nf.title')}</h1>
  <p class="notfound-text" data-i18n="nf.text">${t('nf.text')}</p>
  <ul class="notfound-links">
    <li><a href="/" data-i18n="nf.home">${t('nf.home')}</a></li>
    <li><a href="/" data-i18n="nav.works">${t('nav.works')}</a></li>
    <li><a href="/#info" data-i18n="nav.info">${t('nav.info')}</a></li>
  </ul>
</main>`,
}));

if (!posts.length) {
  const NAV_LINK = /\n[ \t]*<li[^>]*><a href="\/carnet\/"[^>]*>[^<]*<\/a><\/li>/;
  for (const name of ['index.html', '404.html']) {
    const file = path.join(OUT, name);
    const html = fs.readFileSync(file, 'utf8');
    if (NAV_LINK.test(html)) fs.writeFileSync(file, html.replace(NAV_LINK, ''));
    else warn(`${name}：找不到導覽列的「隨筆」連結，沒辦法先把它藏起來`);
  }
}

if (posts.length) write('carnet/index.html', page({
  htmlLang: 'en',
  contentLang: false,
  title: `${journalNames} · ${AUTHOR}`,
  description: `${journalNames} — notes by ${AUTHOR}.`,
  canonical: `${SITE}/carnet/`,
  ogType: 'website',
  ogImage: (posts.find(p => p.images.length) || { images: [DEFAULT_IMAGE] }).images[0],
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: `${journalNames} · ${AUTHOR}`,
    url: `${SITE}/carnet/`,
    author: authorLd,
    blogPost: posts.map(p => ({
      '@type': 'BlogPosting', headline: p.title, url: p.url, datePublished: p.date, inLanguage: p.lang.html,
    })),
  },
  body: `<main class="carnet-layout">
  <aside class="carnet-side">
    <h1 class="carnet-heading" data-i18n="nav.journal">${t('nav.journal')}</h1>
  </aside>
  <div class="carnet-main">
    <ol class="carnet-list">
${listItems}
    </ol>
  </div>
</main>`,
}));

// ── 4. sitemap.xml ───────────────────────────

const sitemapSrc = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const imageTags = p => p.images.map(u => `\n    <image:image><image:loc>${esc(u)}</image:loc></image:image>`).join('');
const carnetUrls = [
  `  <url>\n    <loc>${SITE}/carnet/</loc>${posts[0] ? `\n    <lastmod>${posts[0].date}</lastmod>` : ''}\n  </url>`,
  ...posts.map(p => `  <url>\n    <loc>${p.url}</loc>\n    <lastmod>${p.date}</lastmod>${imageTags(p)}\n  </url>`),
].join('\n');
if (!sitemapSrc.includes('</urlset>')) throw new Error('sitemap.xml 的格式不對：找不到 </urlset>');
if (posts.length) write('sitemap.xml',sitemapSrc.replace('</urlset>', `  <!-- 隨筆（build.mjs 自動加上） -->\n${carnetUrls}\n</urlset>`));

// ── 完成 ──
console.log(`\n✓ 網站已建置到 dist/：${posts.length} 篇隨筆`);
posts.forEach(p => console.log(`  /carnet/${p.slug}/  [${p.lang.label}] ${p.title}`));
if (warnings.length) console.log(`\n共有 ${warnings.length} 個提醒，請看上面 ⚠️ 的訊息`);
