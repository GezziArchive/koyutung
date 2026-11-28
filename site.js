// ─────────────────────────────────────────────
//  KOYUTUNG — site.js
//  全站共用：語言切換、素描紙／影子。首頁和隨筆頁都會載入
//  Requires: i18n.js（gsap 可有可無，有的話切換語言會淡入淡出）
// ─────────────────────────────────────────────

let lang = 'en';

// 其他頁面在切換語言時要多做的事（例如首頁要換作品標題），放進這個清單
const langHooks = [];

// 取翻譯；這個語言沒翻到就用英文
function t(key, l = lang) {
  const v = (I18N[l] || {})[key];
  return v !== undefined ? v : I18N.en[key];
}

function langInfo(code) {
  return LANGS.find(x => x.code === code) || LANGS[0];
}

// ── Language ──────────────────────────────────

function savedLang() {
  try {
    const s = localStorage.getItem('lang');
    if (LANGS.some(x => x.code === s)) return s;
  } catch (e) {}
  return LANGS[0].code;
}

function applyLang(l, animate) {
  lang = l;
  try { localStorage.setItem('lang', l); } catch (e) {}

  const html = langInfo(l).html;
  // 隨筆文章頁的 <html lang> 固定是文章本身的語言；只有介面文字跟著切換
  const contentLangFixed = document.documentElement.hasAttribute('data-content-lang');
  if (!contentLangFixed) document.documentElement.lang = html;

  document.querySelectorAll('.lang-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.lang === l);
  });

  const targets = Array.from(document.querySelectorAll('[data-i18n]'));
  const doUpdate = () => {
    targets.forEach(el => {
      const val = t(el.dataset.i18n, l);
      if (val !== undefined) el.innerHTML = val;
      if (contentLangFixed) el.lang = html;
    });
  };

  if (animate && window.gsap) {
    gsap.to(targets, {
      opacity: 0, duration: 0.14, ease: 'power1.in',
      onComplete: () => {
        doUpdate();
        gsap.to(targets, { opacity: 1, duration: 0.24, ease: 'power2.out' });
      },
    });
  } else {
    doUpdate();
  }

  langHooks.forEach(fn => fn(l, animate));
}

function buildLangButtons() {
  const box = document.querySelector('.lang-switcher');
  if (!box) return;
  box.innerHTML = LANGS.map(x =>
    `<button class="lang-btn" data-lang="${x.code}" lang="${x.html}">${x.label}</button>`
  ).join('');
  box.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.lang !== lang) applyLang(btn.dataset.lang, true);
    });
  });
}

// ── Theme：素描紙 / 影子 ───────────────────────
// 沒有手動選過時跟隨系統設定；按過按鈕就記住選擇

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function currentTheme() {
  return document.documentElement.dataset.theme || (darkQuery.matches ? 'dark' : 'light');
}

function syncThemeButtons() {
  const th = currentTheme();
  document.querySelectorAll('.theme-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.themeChoice === th);
  });
}

function setTheme(th) {
  document.documentElement.dataset.theme = th;
  try { localStorage.setItem('theme', th); } catch (e) {}
  syncThemeButtons();
}

// ── Init ──────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  buildLangButtons();
  applyLang(savedLang(), false);

  syncThemeButtons();
  darkQuery.addEventListener('change', syncThemeButtons);
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.addEventListener('click', () => setTheme(btn.dataset.themeChoice));
  });
});
