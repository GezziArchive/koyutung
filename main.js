// ─────────────────────────────────────────────
//  KOYUTUNG — main.js（首頁專用：作品集、作品頁、Info）
//  Requires: gsap (CDN), i18n.js, works.js, site.js
//  語言切換和素描紙／影子在 site.js，翻譯文字在 i18n.js
// ─────────────────────────────────────────────

const IMAGE_BASE = 'images/web/';

let currentIndex = 0;

// Exhibition / Artist 項目只出現在 Info 頁的照片區，不算在作品集裡
const isGalleryWork = w => w.tag !== 'Exhibition' && w.tag !== 'Artist';

// 作品標題和筆記：這個語言沒填就用英文
const workTitle = (w, l = lang) => w.title[l] || w.title.en;
const workNote  = (w, l = lang) => (w.note[l] !== undefined ? w.note[l] : w.note.en) || '';

const workPageOpen = () => document.getElementById('workPage').style.display === 'block';

// ── Language（首頁另外要換的：作品標題、作品頁文字）──

langHooks.push((l, animate) => {
  document.querySelectorAll('.item').forEach(item => {
    item.querySelector('.overlay-title').textContent = workTitle(WORKS[item.dataset.index], l);
  });

  if (!workPageOpen()) return;
  const titleEl = document.getElementById('workTitle');
  const noteEl  = document.getElementById('workNote');
  const update = () => {
    titleEl.textContent = workTitle(WORKS[currentIndex], l);
    noteEl.textContent  = workNote(WORKS[currentIndex], l);
  };
  if (animate) {
    gsap.to([titleEl, noteEl], {
      opacity: 0, duration: 0.14,
      onComplete: () => { update(); gsap.to([titleEl, noteEl], { opacity: 1, duration: 0.24 }); },
    });
  } else {
    update();
  }
});

// 圖片替代文字：作品名（中英）、媒材年份、作者，給搜尋引擎和螢幕閱讀器
function altText(w) {
  const zh = w.title.zh && w.title.zh !== w.title.en ? ` ${w.title.zh}` : '';
  const meta = w.meta ? `, ${w.meta.replace(' · ', ', ')}` : '';
  return `${w.title.en}${zh}${meta}, by Ko Yu Tung 戈羽彤`;
}

// ── Gallery ───────────────────────────────────

function buildMasonry() {
  const grid = document.getElementById('masonry');
  grid.innerHTML = '';

  WORKS.forEach((w, i) => {
    if (!isGalleryWork(w)) return;
    const item = document.createElement('div');
    item.className     = 'item';
    item.dataset.index = i;
    item.style.opacity = 0;

    // image wrapper with aspect ratio
    const imgWrap = document.createElement('div');
    imgWrap.className = `item-img ${w.ratio}`;

    const img = document.createElement('img');
    img.src    = `${IMAGE_BASE}${w.image}`;
    img.alt    = altText(w);
    img.loading = 'lazy';
    img.onerror = () => { img.style.display = 'none'; };
    imgWrap.appendChild(img);

    // overlay
    const overlay = document.createElement('div');
    overlay.className = 'item-overlay';
    overlay.innerHTML = `<div class="overlay-title"></div><span class="overlay-tag">${w.tag}</span>`;
    overlay.querySelector('.overlay-title').textContent = workTitle(w);

    item.appendChild(imgWrap);
    item.appendChild(overlay);

    item.addEventListener('mouseenter', () => {
      overlay.style.pointerEvents = 'auto';
      gsap.to(overlay, { opacity: 1, duration: 0.2, ease: 'power1.out' });
    });
    item.addEventListener('mouseleave', () => {
      overlay.style.pointerEvents = 'none';
      gsap.to(overlay, { opacity: 0, duration: 0.16, ease: 'power1.in' });
    });
    item.addEventListener('click', () => openWork(i));

    grid.appendChild(item);
  });
}

// ── Work detail ───────────────────────────────

let imageIndex = 0;

function renderWorkImages(w) {
  const imgs = w.images || [w.image];
  imageIndex = 0;
  const img = document.getElementById('workImg');
  img.src = `${IMAGE_BASE}${imgs[0]}`;
  img.alt = altText(w);

  const prevBtn = document.getElementById('imgPrev');
  const nextBtn = document.getElementById('imgNext');
  const dots    = document.getElementById('imgDots');

  if (imgs.length > 1) {
    prevBtn.style.display = 'flex';
    nextBtn.style.display = 'flex';
    dots.style.display = 'flex';
    dots.innerHTML = imgs.map((_, i) =>
      `<span class="img-dot${i === 0 ? ' active' : ''}" data-i="${i}"></span>`
    ).join('');
    dots.querySelectorAll('.img-dot').forEach(dot => {
      dot.addEventListener('click', () => goToImage(parseInt(dot.dataset.i), w));
    });
  } else {
    prevBtn.style.display = 'none';
    nextBtn.style.display = 'none';
    dots.style.display = 'none';
  }
}

function goToImage(i, w) {
  const imgs = w.images || [w.image];
  imageIndex = (i + imgs.length) % imgs.length;
  const img = document.getElementById('workImg');
  gsap.to(img, { opacity: 0, duration: 0.15, onComplete: () => {
    img.src = `${IMAGE_BASE}${imgs[imageIndex]}`;
    gsap.to(img, { opacity: 1, duration: 0.2 });
  }});
  document.querySelectorAll('.img-dot').forEach((d, idx) => {
    d.classList.toggle('active', idx === imageIndex);
  });
}

function renderWork(idx) {
  const w = WORKS[idx];
  document.getElementById('workTitle').textContent      = workTitle(w);
  document.getElementById('workMeta').textContent       = w.meta;
  document.getElementById('workNote').textContent       = workNote(w);
  const gallery = WORKS.filter(isGalleryWork);
  document.getElementById('workIndexLabel').textContent = `${gallery.indexOf(w) + 1} / ${gallery.length}`;
  renderWorkImages(w);
}

function openWork(idx) {
  currentIndex = idx;
  renderWork(idx);

  const indexPage = document.getElementById('indexPage');
  const workPage  = document.getElementById('workPage');

  gsap.to(indexPage, {
    opacity: 0, duration: 0.22, ease: 'power1.in',
    onComplete: () => {
      indexPage.style.display = 'none';
      workPage.style.display  = 'block';
      gsap.fromTo(['#bookLeft', '#bookRight'], { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' });
    },
  });
}

function closeWork() {
  gsap.to(['#bookLeft', '#bookRight'], {
    opacity: 0, duration: 0.22, ease: 'power2.in',
    onComplete: () => {
      document.getElementById('workPage').style.display  = 'none';
      const ip = document.getElementById('indexPage');
      ip.style.display = 'block';
      gsap.fromTo(ip, { opacity: 0 }, { opacity: 1, duration: 0.28 });
    },
  });
}

function navigateWork(dir) {
  let next = (currentIndex + dir + WORKS.length) % WORKS.length;
  while (!isGalleryWork(WORKS[next])) {
    next = (next + dir + WORKS.length) % WORKS.length;
  }
  const els  = ['#bookLeft', '#bookRight'];
  gsap.to(els, {
    opacity: 0, x: dir * -24, duration: 0.18, ease: 'power1.in',
    onComplete: () => {
      currentIndex = next;
      renderWork(next);
      gsap.fromTo(els,
        { opacity: 0, x: dir * 24 },
        { opacity: 1, x: 0, duration: 0.28, ease: 'power2.out' },
      );
    },
  });
}

// ── Works / Info 切換 ─────────────────────────

function setActiveNav(key) {
  document.querySelectorAll('.nav-center li').forEach(l => {
    l.classList.toggle('active', l.dataset.i18n === key);
  });
}

function showWorks() {
  if (workPageOpen()) {
    closeWork();
  } else {
    document.getElementById('infoPage').style.display  = 'none';
    document.getElementById('indexPage').style.display = 'block';
  }
  setActiveNav('nav.works');
}

function showInfo() {
  document.getElementById('workPage').style.display  = 'none';
  document.getElementById('indexPage').style.display = 'none';
  document.getElementById('infoPage').style.display  = 'block';
  setActiveNav('nav.info');
}

// ── Init ──────────────────────────────────────

function buildInfoPhotos() {
  const container = document.getElementById('infoPhotos');
  if (!container) return;
  container.innerHTML = '';
  WORKS.forEach(w => {
    if (isGalleryWork(w)) return;
    const imgs = w.images || [w.image];
    imgs.forEach(filename => {
      const img = document.createElement('img');
      img.src = `${IMAGE_BASE}${filename}`;
      img.alt = altText(w);
      img.loading = 'lazy';
      img.onerror = () => { img.style.display = 'none'; };
      container.appendChild(img);
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  buildMasonry();
  buildInfoPhotos();

  // Hero entrance animation
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.fromTo('#heroName', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.85 }, 0.1)
    .fromTo('#heroSvcs', { opacity: 0 },         { opacity: 1, duration: 0.55 }, 0.6)
    .to('#heroLine',     { width: '100%', duration: 0.65, ease: 'power2.inOut' }, 0.38)
    .fromTo('[data-i18n="hero.desc"]', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.75 }, 0.62);

  // Gallery stagger entrance
  gsap.fromTo('.item',
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.038, delay: 0.85 },
  );

  // Nav: Works / Info（Journal 和 Coulisses 是一般連結）
  document.querySelectorAll('.nav-center li[data-i18n="nav.works"]').forEach(li => li.addEventListener('click', showWorks));
  document.querySelectorAll('.nav-center li[data-i18n="nav.info"]').forEach(li => li.addEventListener('click', showInfo));

  // 從隨筆頁點 Info 會帶著 #info 回來
  if (location.hash === '#info') showInfo();

  // Back / brand navigation
  document.getElementById('backBtn').addEventListener('click', closeWork);
  document.getElementById('brandLink').addEventListener('click', () => {
    if (workPageOpen()) {
      closeWork();
    } else if (document.getElementById('infoPage').style.display === 'block') {
      document.getElementById('infoPage').style.display  = 'none';
      document.getElementById('indexPage').style.display = 'block';
      setActiveNav('nav.works');
    }
  });

  // Work prev / next
  document.getElementById('imgPrev').addEventListener('click', () => goToImage(imageIndex - 1, WORKS[currentIndex]));
  document.getElementById('imgNext').addEventListener('click', () => goToImage(imageIndex + 1, WORKS[currentIndex]));
  document.getElementById('prevBtn').addEventListener('click', () => navigateWork(-1));
  document.getElementById('nextBtn').addEventListener('click', () => navigateWork(1));
});
