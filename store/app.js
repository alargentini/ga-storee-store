// الراوتر

import { renderHome, renderProduct } from './shop.js?v=9';
import { renderCart, renderCheckout, renderDone, renderAccount, renderTrack, renderInfo } from './cart.js?v=12';
import { renderAdmin } from './admin.js?v=10';
import * as api from './api.js?v=9';
import { SETTINGS_DEFAULT } from './api.js?v=9';
import { setLang, getLang, setCategories } from './lib.js?v=9';

const CACHE_KEY = 'gastoree_cache_v1';

// Supabase's free tier sleeps when it is idle. The first request after a
// cold start can fail or hang, so every read gets one quiet retry.
async function withRetry(fn, tries = 2, wait = 900) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fn(); }
    catch (e) { last = e; if (i < tries - 1) await new Promise((r) => setTimeout(r, wait)); }
  }
  throw last;
}

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; }
}

function writeCache(ctx) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      settings: ctx.settings, products: ctx.products, videos: ctx.videos, zones: ctx.zones, categories: ctx.categories, at: Date.now(),
    }));
  } catch (e) {}
}

const ctx = {
  categories: [],
  products: [],
  videos: [],
  zones: [],
  settings: { ...SETTINGS_DEFAULT },
  error: false,
  stale: false,
  async reload(withAdmin = false) {
    let bad = false;
    const s = await withRetry(() => api.getSettings()).catch(() => { bad = true; return null; });
    const p = await withRetry(() => api.listProducts({ limit: 200 })).catch(() => { bad = true; return null; });
    const v = await withRetry(() => api.listVideos()).catch(() => null);
    const z = await withRetry(() => api.listZones()).catch(() => null);
    const c = await withRetry(() => api.listCategories()).catch(() => null);
    if (c && c.length) setCategories(c);

    const cached = readCache();
    if (bad && cached && (cached.products || []).length) {
      // backend asleep but we have the last good copy: show the shop, not an error
      this.settings = cached.settings || { ...SETTINGS_DEFAULT };
      this.products = cached.products || [];
      this.videos = cached.videos || [];
      this.zones = cached.zones || [];
      this.categories = cached.categories || [];
      if (this.categories.length) setCategories(this.categories);
      this.error = false;
      this.stale = true;
      return this;
    }

    this.settings = s || { ...SETTINGS_DEFAULT };
    this.products = p || [];
    this.videos = v || [];
    this.zones = z || [];
    this.categories = c || [];
    this.error = bad;
    this.stale = false;
    if (!bad) writeCache(this);
    return this;
  },
};

setLang(getLang());

// صفحات الأدمن والحساب والتتبع مش للفهرسة في جوجل
function setNoIndex(on) {
  let m = document.querySelector('meta[name="robots"]');
  if (on) {
    if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'robots'); document.head.appendChild(m); }
    m.setAttribute('content', 'noindex, nofollow, noarchive');
  } else if (m && m.parentNode) { m.parentNode.removeChild(m); }
}

async function route() {
  // أي طبقة مفتوحة (تكبير صورة / دليل مقاسات) تتقفل مع تغيير الصفحة
  document.querySelectorAll('.zoomov, .sheetov').forEach((el) => el.remove());
  document.body.style.overflow = '';
  const raw = location.hash.replace(/^#/, '') || '/';
  const parts = raw.split('?')[0].split('/').filter(Boolean);
  const [a, b] = parts;

  if (a === 'p' && b) return renderProduct(ctx, b);
  if (a === 'c' && b) return renderHome(ctx, { category: b });
  if (a === 'cart') return renderCart(ctx);
  if (a === 'checkout') return renderCheckout(ctx);
  if (a === 'done') return renderDone(ctx);
  if (a === 'account') return renderAccount(ctx, b === 'signup' ? 'signup' : 'auto');
  if (a === 'track') return renderTrack(ctx);
  if (a === 'info') return renderInfo(ctx);
  setNoIndex(a === 'admin' || a === 'account' || a === 'track' || a === 'checkout' || a === 'done');
  if (a === 'admin') return renderAdmin(ctx, 'orders');
  return renderHome(ctx, {});
}

function runIntro() {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (sessionStorage.getItem('gastoree_intro') === '1') return;
  } catch (e) { return; }
  const el = document.createElement('div');
  el.className = 'intro';
  el.innerHTML = '<div class="intro-stage"><div class="intro-logo">' +
    Array.from({ length: 11 }, (_, i) => '<span class="layer" style="--z:' + ((10 - i) * 1.8) + ';--d:' + (10 - i) + '"></span>').join('') +
    '<span class="intro-sweep"></span></div></div>';
  document.body.appendChild(el);
  let closed = false;
  const done = () => {
    if (closed) return; closed = true;
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 460);
    try { sessionStorage.setItem('gastoree_intro', '1'); } catch (e) {}
  };
  const timer = setTimeout(done, 1900);
  const skip = () => { clearTimeout(timer); done(); };
  el.addEventListener('click', skip);
  window.addEventListener('wheel', skip, { once: true, passive: true });
  window.addEventListener('touchmove', skip, { once: true, passive: true });
  window.addEventListener('keydown', skip, { once: true });
}

async function boot() {
  const cached = readCache();
  const hasCache = !!(cached && (cached.products || []).length);
  if (hasCache) {
    ctx.settings = cached.settings || { ...SETTINGS_DEFAULT };
    ctx.products = cached.products || [];
    ctx.videos = cached.videos || [];
    ctx.zones = cached.zones || [];
    ctx.categories = cached.categories || [];
    if (ctx.categories.length) setCategories(ctx.categories);
    ctx.error = false;
    ctx.stale = true;
  } else {
    await ctx.reload();
  }
  try {
    const k = 'gastoree_visit_' + api.localDay();
    if (!localStorage.getItem(k)) { localStorage.setItem(k, '1'); api.bumpVisit(api.localDay()); }
  } catch (e) {}
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-scroll]');
    if (!a) return;
    const el = document.querySelector(a.getAttribute('data-scroll'));
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  window.addEventListener('hashchange', () => { route(); window.scrollTo({ top: 0 }); });
  await route();
  runIntro();
  if (hasCache) {
    ctx.reload().then(() => {
      if (ctx.error) return;
      const busy = document.querySelector('.zoomov, .sheetov') ||
        (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
      if (busy) return;
      const y = window.scrollY;
      route().then(() => window.scrollTo(0, y)).catch(() => {});
    }).catch(() => {});
  }
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('app').innerHTML = `<div class="container" style="padding:70px 16px;text-align:center"><h1>!</h1><p class="muted">تعذر تحميل المتجر</p><button class="btn btn-red" onclick="location.reload()">تحديث</button></div>`;
});
