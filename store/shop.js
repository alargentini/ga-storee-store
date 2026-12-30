// المتجر: الرئيسية + قائمة المنتجات + صفحة المنتج

import { esc, money, icons, addToCart, toast, t, catName, pName, pDesc, getCategories, getLang, waLink, videoPlatform, applyReveal, pauseOffscreen } from './lib.js?v=9';
import { shell } from './layout.js?v=9';

const FB = 'assets/puffer-gloss.jpg';
export const imgs = (p) => (Array.isArray(p.image_urls) && p.image_urls.length ? p.image_urls.filter(Boolean) : [FB]);

function card(p) {
  const out = p.stock !== null && p.stock !== undefined && Number(p.stock) <= 0;
  const off = p.compare_price && Number(p.compare_price) > Number(p.price);
  return `
  <a class="pcard" href="#/p/${esc(p.id)}">
    <div class="pcard-img">
      <img src="${esc(imgs(p)[0])}" alt="${esc(pName(p))}" loading="lazy" />
      ${off ? `<span class="tag" dir="ltr">-${Math.round((1 - Number(p.price) / Number(p.compare_price)) * 100)}%</span>` : ''}
      ${out ? `<div class="soldout">${t('outOfStock')}</div>` : ''}
    </div>
    <div class="pcard-body">
      <span class="pcard-cat">${esc(catName(p.category))}</span>
      <p class="pcard-name">${esc(pName(p))}</p>
      <div class="pcard-price">${money(p.price)}${off ? `<s>${money(p.compare_price)}</s>` : ''}</div>
    </div>
  </a>`;
}

function videoCard(v, settings) {
  const en = getLang() === 'en';
  const src = v.instagram_url || (settings?.instagram ? 'https://instagram.com/' + String(settings.instagram).replace(/^@/, '') : '');
  const plat = videoPlatform(src) || (src ? 'instagram' : '');
  const cap = (en ? v.caption_en || v.title_en : v.caption_ar || v.title_ar) || '';
  const glyph = plat === 'tiktok' ? icons.tiktok : icons.ig;
  const platName = plat === 'tiktok' ? (en ? 'TikTok' : 'تيك توك') : (en ? 'Instagram' : 'إنستجرام');
  const file = v.video_url ? String(v.video_url) : '';

  // 1) فيديو ملف مرفوع: يشتغل جوه الصفحة، وبوستر ظاهر قبل التشغيل
  const cover = v.poster_url || v.thumb_url || 'assets/shopvid-poster.jpg';
  if (file) {
    return `<div class="vidcard" data-vfile="${esc(file)}">
      <video src="${esc(file)}" poster="${esc(cover)}" muted loop playsinline preload="none"></video>
      <span class="vidshade"></span>
      <button class="vidbtn" type="button" aria-label="${en ? 'Play video' : 'شغّل الفيديو'}"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg></button>
      ${cap ? `<span class="vidtag">${esc(cap)}</span>` : ''}
      ${src ? `<a class="vidig" href="${esc(src)}" target="_blank" rel="noopener" aria-label="${esc(platName)}">${glyph}<span>${esc(platName)}</span></a>` : ''}
    </div>`;
  }

  // 2) لينك بس: صورة غلاف حقيقية (أو صورة براند) — مفيش بوكس أسود
  const poster = `<img src="${esc(cover)}" alt="${esc(cap)}" loading="lazy" />`;
  const tag = src
    ? `<a class="vidcard is-link" href="${esc(src)}" target="_blank" rel="noopener">`
    : `<div class="vidcard is-link">`;
  return `${tag}
    ${poster}
    <span class="vidshade"></span>
    <span class="vidbtn" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg></span>
    ${cap ? `<span class="vidtag">${esc(cap)}</span>` : ''}
    ${src ? `<span class="vidig">${glyph}<span>${esc(platName)}</span></span>` : ''}
  </${src ? 'a' : 'div'}>`;
}

// تشغيل/إيقاف فيديوهات المتجر: مفيش تحميل غير لما يبقى في الشاشة
export function wireVideos(root = document) {
  root.querySelectorAll('.vidcard[data-vfile]').forEach((card) => {
    const vid = card.querySelector('video');
    const btn = card.querySelector('.vidbtn');
    if (!vid || !btn) return;
    const play = () => {
      vid.controls = true;
      vid.play().then(() => { btn.style.display = 'none'; }).catch(() => { btn.style.display = ''; });
    };
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); play(); });
    vid.addEventListener('pause', () => { if (vid.currentTime === 0) btn.style.display = ''; });
    vid.addEventListener('error', () => {
      card.classList.add('is-broken');
      btn.style.display = 'none';
      if (!card.querySelector('.vidfail')) {
        const f = document.createElement('span');
        f.className = 'vidfail';
        f.textContent = getLang() === 'en' ? 'Video could not load' : 'الفيديو مش راضي يفتح';
        card.appendChild(f);
      }
    });
  });
  if (!window.__vidIO) {
    window.__vidIO = new IntersectionObserver((rows) => {
      rows.forEach((r) => {
        const vid = r.target.querySelector && r.target.querySelector('video');
        if (!vid) return;
        if (!r.isIntersecting && !vid.paused) vid.pause();
      });
    }, { threshold: 0.15 });
    document.querySelectorAll('.vidcard[data-vfile]').forEach((c) => window.__vidIO.observe(c));
  }
}

export function renderHome(ctx, { category = 'all', query = '' } = {}) {
  const { settings, products } = ctx;
  const en = getLang() === 'en';
  const heroLogo = 'assets/hero-logo.webp';
  const bandItems = `<span>GA STOREE<i>·</i></span><span class="out">STREETWEAR<i>·</i></span><span>${en ? 'SUEZ' : 'السويس'}<i>·</i></span><span class="out">${en ? 'NEW DROP' : 'نيو دروب'}<i>·</i></span>`;

  const body = `
  <section class="hero">
    <div class="hero-glow" aria-hidden="true"></div>
    <div class="hero-brand">
      <img class="hero-logo" src="${esc(heroLogo)}" alt="GA Storee" width="600" height="508" />
    </div>
    <div class="container hero-copy">
      <span class="eyebrow">${en ? 'THE NEW COLLECTION IS HERE' : 'النيو كوليكشن الجديد وصل'}</span>
      <h1>${en ? 'YOUR STYLE.<br/>YOUR TASTE.' : 'ستايلك.<br/>ذوقك.'}</h1>
      <p>${en ? 'THE NEW COLLECTION IS HERE' : 'النيو كوليكشن الجديد وصل'}</p>
      <div class="hero-actions">
        <a class="btn btn-red" href="#shop">${t('viewProducts')}</a>
        <a class="btn btn-howto" href="#howto" data-scroll="#howto"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>${en ? 'How to order?' : 'إزاي تطلب؟'}</a>
        <span class="hero-visit">${en ? 'VISIT US IN SUEZ' : 'زورنا في السويس'}</span>
      </div>
    </div>
  </section>

  <div class="brandband" aria-hidden="true"><div class="brandband-track">${(bandItems + bandItems)}</div></div>

  ${ctx.stale ? `<div class="container"><div class="stale">${en ? 'Showing a saved copy of the shop — some details may be out of date.' : 'بنتعرض نسخة محفوظة من المتجر — ممكن بعض التفاصيل تكون قديمة.'} <button class="linklike" id="stale-reload">${en ? 'Refresh' : 'تحديث'}</button></div></div>` : ''}

  <section class="trust">
    <div class="container trust-in">
      <div>${icons.cash}<span>${en ? 'Cash on delivery' : 'الدفع عند الاستلام'}</span></div>
      <div>${icons.truck}<span>${en ? 'Delivery 3-4 days' : 'توصيل 3-4 أيام'}</span></div>
      <div>${icons.check}<span>${en ? 'Exchange within a week' : 'استبدال خلال أسبوع'}</span></div>
    </div>
  </section>

  ${(() => {
    const withItems = getCategories().filter((c) => c.id !== 'all' && (products || []).some((p) => p.category === c.id));
    if (withItems.length < 2) return '';
    return `<section class="container catsec">
      <div class="sec-head"><h2>${en ? 'Shop by category' : 'تسوق حسب القسم'}</h2><a href="#/">${en ? 'View all' : 'الكل'}</a></div>
      <div class="catrow">
        ${withItems.map((c) => {
          const first = (products || []).find((p) => p.category === c.id);
          return `<a class="cattile" href="#/c/${c.id}">
            <img src="${esc(imgs(first)[0])}" alt="${esc(en ? c.en : c.ar)}" loading="lazy" />
            <span>${esc(en ? c.en : c.ar)}</span>
          </a>`;
        }).join('')}
      </div>
    </section>`;
  })()}

  <section class="container cats" id="shop">
    ${getCategories().filter((c) => c.id === 'all' || c.id === category || products.some((p) => p.category === c.id))
      .map((c) => `<a class="cat ${c.id === category ? 'is-on' : ''}" href="#${c.id === 'all' ? '/' : '/c/' + c.id}">${en ? c.en : c.ar}</a>`).join('')}
  </section>

  <section class="container">
    <div class="toolbar">
      <div class="searchbox">
        ${icons.search}
        <input id="q" class="search-input" placeholder="${t('search')}" value="${esc(query)}" />
      </div>
      <select id="sort" class="sel">
        <option value="new">${t('newest')}</option>
        <option value="price_asc">${t('priceLow')}</option>
        <option value="price_desc">${t('priceHigh')}</option>
      </select>
    </div>
    <div class="filters">
      <div class="fgroup">
        <span class="flabel">${t('size')}</span>
        <div class="fchips" id="f-sizes">
          ${['S', 'M', 'L', 'XL', '2XL', '3XL'].map((s) => `<button class="fchip" data-size="${s}">${s}</button>`).join('')}
        </div>
      </div>
      <div class="fgroup">
        <span class="flabel">${t('price')}</span>
        <div class="fchips" id="f-price">
          <button class="fchip" data-min="0" data-max="700">≤700</button>
          <button class="fchip" data-min="700" data-max="1500">700–1500</button>
          <button class="fchip" data-min="1500" data-max="3000">1500–3000</button>
          <button class="fchip" data-min="3000" data-max="99999">+3000</button>
        </div>
      </div>
    </div>
    ${ctx.error && !(ctx.products || []).length ? `<div class="neterr">
      <h2>${en ? 'We could not load the products' : 'مش قادرين نحمل المنتجات'}</h2>
      <p>${en ? 'Check your connection and try again.' : 'اتأكد من النت وجرب تاني.'}</p>
      <button class="btn btn-red" id="retry">${en ? 'Try again' : 'جرب تاني'}</button>
    </div>` : ''}
    <div class="grid" id="grid"></div>
    <div class="empty" id="empty" style="display:none"><h2>${t('noResults')}</h2><button class="btn btn-outline" id="clear">${t('clear')}</button></div>
  </section>

  ${(ctx.videos || []).length ? `<section class="container shopvid">
    <div class="shopvid-head">
      <h2>${en ? 'Inside the shop' : 'من جوّه المحل'}</h2>
      <span>GA STOREE · SUEZ</span>
    </div>
    <div class="vidrow">
      ${(ctx.videos || []).map((v) => videoCard(v, settings)).join('')}
    </div>
  </section>` : ''}

  <section class="container" style="margin-top:26px">
    <div class="pdp-notes" style="margin-top:0">
      <div>${icons.truck}<div><strong>${en ? 'Delivery & pickup' : 'التوصيل والاستلام'}</strong><br/>${esc(settings?.address || '')} · ${esc(settings?.hours || '')}</div></div>
      <div>${icons.check}<div><strong>${en ? 'Exchange only' : 'استبدال فقط'}</strong><br/>${en ? 'Within one week, tag attached. No refunds.' : 'خلال أسبوع من الاستلام بشرط وجود الأتيکت. لا يوجد استرجاع.'}</div></div>
    </div>
  </section>`;

  shell({ settings, body });

  const state = { sizes: new Set(), min: 0, max: Infinity, q: query, sort: 'new' };
  const grid = document.getElementById('grid');
  const empty = document.getElementById('empty');

  const draw = () => {
    let list = ctx.products.slice();
    if (category !== 'all') list = list.filter((p) => p.category === category);
    if (state.q) {
      const q = state.q.toLowerCase();
      list = list.filter((p) => (p.name + ' ' + (p.name_en || '')).toLowerCase().includes(q));
    }
    if (state.sizes.size) list = list.filter((p) => (p.sizes || []).some((s) => state.sizes.has(s)));
    list = list.filter((p) => Number(p.price) >= state.min && Number(p.price) <= state.max);
    if (state.sort === 'price_asc') list.sort((a, b) => a.price - b.price);
    if (state.sort === 'price_desc') list.sort((a, b) => b.price - a.price);
    grid.innerHTML = list.map(card).join('');
    empty.style.display = list.length ? 'none' : 'block';
    applyReveal(grid.children);
  };

  document.querySelectorAll('#f-sizes .fchip').forEach((b) => b.addEventListener('click', () => {
    const s = b.dataset.size;
    if (state.sizes.has(s)) state.sizes.delete(s); else state.sizes.add(s);
    b.classList.toggle('is-on');
    draw();
  }));

  document.querySelectorAll('#f-price .fchip').forEach((b) => b.addEventListener('click', () => {
    const on = b.classList.contains('is-on');
    document.querySelectorAll('#f-price .fchip').forEach((x) => x.classList.remove('is-on'));
    if (on) { state.min = 0; state.max = Infinity; }
    else { b.classList.add('is-on'); state.min = Number(b.dataset.min); state.max = Number(b.dataset.max); }
    draw();
  }));

  const qEl = document.getElementById('q');
  qEl.addEventListener('input', () => { state.q = qEl.value.trim(); draw(); });
  document.getElementById('sort').addEventListener('change', (e) => { state.sort = e.target.value; draw(); });
  document.getElementById('clear').addEventListener('click', () => {
    state.sizes.clear(); state.min = 0; state.max = Infinity; state.q = '';
    qEl.value = ''; document.getElementById('sort').value = 'new'; state.sort = 'new';
    document.querySelectorAll('.fchip').forEach((x) => x.classList.remove('is-on'));
    draw();
  });

  const sr = document.getElementById('stale-reload');
  if (sr) sr.addEventListener('click', async () => { await ctx.reload(); window.dispatchEvent(new HashChangeEvent('hashchange')); });

  const retry = document.getElementById('retry');
  if (retry) retry.addEventListener('click', async () => {
    retry.disabled = true;
    await ctx.reload();
    if (!ctx.error) window.dispatchEvent(new HashChangeEvent('hashchange')); else retry.disabled = false;
  });

  draw();
  applyReveal(document.querySelectorAll('.shopvid .vidcard, .pdp-notes > div, .shopvid-head'));
  wireVideos(document);
  applyReveal(document.querySelectorAll('.sec-head'), { step: 0, max: 0 });
  pauseOffscreen(document.querySelectorAll('.brandband-track, .hero-glow, .hero-media img'));
}

export function renderProduct(ctx, id) {
  const { settings } = ctx;
  const p = ctx.products.find((x) => String(x.id) === String(id));
  const en = getLang() === 'en';
  if (!p) {
    shell({ settings, body: `<div class="container"><div class="empty"><h2>404</h2><a class="btn btn-red" href="#/">${t('backToShop')}</a></div></div>` });
    return;
  }
  const gallery = imgs(p);
  const sizes = (p.sizes || []).filter(Boolean);
  const colors = (p.colors || []).filter(Boolean);
  const out = p.stock !== null && p.stock !== undefined && Number(p.stock) <= 0;
  const off = p.compare_price && Number(p.compare_price) > Number(p.price);

  const body = `
  <div class="container">
    <div class="crumbs"><a href="#/">${t('shop')}</a> / <a href="#/c/${esc(p.category)}">${esc(catName(p.category))}</a></div>
    <div class="pdp">
      <div class="pdp-gal">
        <div class="pdp-main"><img id="main-img" src="${esc(gallery[0])}" alt="${esc(pName(p))}" /></div>
        ${gallery.length > 1 ? `<div class="pdp-thumbs">${gallery.map((s, i) => `<button class="${i === 0 ? 'is-on' : ''}" data-src="${esc(s)}"><img src="${esc(s)}" alt="" /></button>`).join('')}</div>` : ''}
      </div>
      <div class="pdp-info">
        <span class="pdp-cat">${esc(catName(p.category))}</span>
        <h1>${esc(pName(p))}</h1>
        <div class="pdp-price">${money(p.price)}${off ? `<s>${money(p.compare_price)}</s>` : ''}</div>
        <div class="pdp-stock ${out ? 'is-out' : ''}">${out ? t('outOfStock') : t('inStock')}</div>

        ${colors.length ? `<span class="flabel">${t('color')}</span><div class="fchips" id="colors">${colors.map((c) => `<button class="fchip" data-color="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
        ${sizes.length ? `<span class="flabel">${t('size')}${' '}<button class="sizelink" id="sizeguide">${en ? 'Size guide' : 'دليل المقاسات'}</button></span><div class="fchips" id="sizes">${sizes.map((s) => `<button class="fchip" data-size="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}

        <span class="flabel">${t('qty')}</span>
        <div class="qty"><button id="minus">−</button><span id="qv">1</span><button id="plus">+</button></div>

        <div class="pdp-actions">
          <button class="btn btn-red btn-block" id="add" ${out ? 'disabled' : ''}>${t('addToCart')}</button>
          ${settings?.whatsapp ? `<a class="btn btn-outline btn-block" id="wa" href="#" target="_blank" rel="noopener">${icons.wa} ${t('orderWhats')}</a>` : ''}
        </div>

        ${pDesc(p) ? `<p class="pdp-desc">${esc(pDesc(p))}</p>` : ''}

        <div class="pdp-notes">
          <div>${icons.truck}<div><strong>${t('shippingTitle')}</strong><br/>${t('shippingBody')}</div></div>
          <div>${icons.check}<div><strong>${t('returnsTitle')}</strong><br/>${t('returnsBody')}</div></div>
        </div>
      </div>
    </div>
  </div>`;

  shell({ settings, body });
  applyReveal(document.querySelectorAll('.pdp-gal, .pdp-info > *'));

  let size = sizes.length ? null : '';
  let color = colors.length ? null : '';
  let qty = 1;
  const qv = document.getElementById('qv');

  document.querySelectorAll('#sizes .fchip').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#sizes .fchip').forEach((x) => x.classList.remove('is-on'));
    b.classList.add('is-on'); size = b.dataset.size; syncWa();
  }));
  document.querySelectorAll('#colors .fchip').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#colors .fchip').forEach((x) => x.classList.remove('is-on'));
    b.classList.add('is-on'); color = b.dataset.color; syncWa();
  }));
  document.querySelectorAll('.pdp-thumbs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.pdp-thumbs button').forEach((x) => x.classList.remove('is-on'));
    b.classList.add('is-on'); document.getElementById('main-img').src = b.dataset.src;
  }));
  // ---- جاليري: سحب بين الصور + دوسة تكبير ----
  const mainImg = document.getElementById('main-img');
  const mainBox = document.querySelector('.pdp-main');
  let gi = 0, sx = 0, sy = 0, dragged = false;
  const paint = (i) => {
    gi = (i + gallery.length) % gallery.length;
    mainImg.src = gallery[gi];
    document.querySelectorAll('.pdp-thumbs button').forEach((x, k) => x.classList.toggle('is-on', k === gi));
  };
  if (mainBox) {
    mainBox.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; dragged = false; }, { passive: true });
    mainBox.addEventListener('touchmove', (e) => { if (Math.abs(e.touches[0].clientX - sx) > 12) dragged = true; }, { passive: true });
    mainBox.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (gallery.length > 1 && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) paint(gi + (dx < 0 ? 1 : -1));
    }, { passive: true });
    mainBox.addEventListener('click', () => { if (!dragged) openZoom(gallery[gi]); });
  }
  const sg = document.getElementById('sizeguide');
  if (sg) sg.addEventListener('click', () => openSizeGuide(en));

  document.getElementById('plus').addEventListener('click', () => { qty = Math.min(qty + 1, 20); qv.textContent = qty; syncWa(); });
  document.getElementById('minus').addEventListener('click', () => { qty = Math.max(qty - 1, 1); qv.textContent = qty; syncWa(); });

  function syncWa() {
    const el = document.getElementById('wa');
    if (!el) return;
    const line = `أطلب من GA STOREE: ${p.name}${color ? ' - ' + color : ''}${size ? ' - مقاس ' + size : ''} × ${qty}`;
    el.href = waLink(settings.whatsapp, line);
  }
  syncWa();

  document.getElementById('add').addEventListener('click', () => {
    if (sizes.length && !size) { toast(t('chooseSize')); document.getElementById('sizes').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    addToCart(p.id, [color, size].filter(Boolean).join(' / '), qty);
    toast(t('added'));
  });
}

// ---- تكبير الصورة ----
function openZoom(src) {
  const ov = document.createElement('div');
  ov.className = 'zoomov';
  ov.innerHTML = `<button class="zoom-x" aria-label="close">✕</button><img src="${esc(src)}" alt="" />`;
  document.body.appendChild(ov);
  const close = () => { ov.remove(); document.body.style.overflow = ''; };
  document.body.style.overflow = 'hidden';
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  ov.querySelector('.zoom-x').addEventListener('click', close);
  window.addEventListener('keydown', function onEsc(e) { if (e.key === 'Escape') { close(); window.removeEventListener('keydown', onEsc); } });
}

// ---- دليل المقاسات ----
function openSizeGuide(en) {
  const rows = [['M', '54', '68', '60'], ['L', '57', '70', '61'], ['XL', '60', '72', '62'], ['2XL', '63', '74', '63']];
  const head = en ? ['Size', 'Chest', 'Length', 'Sleeve'] : ['المقاس', 'الصدر', 'الطول', 'الأكمام'];
  const ov = document.createElement('div');
  ov.className = 'sheetov';
  ov.innerHTML = `<div class="sheet">
    <div class="sheet-head"><h3>${en ? 'Size guide' : 'دليل المقاسات'}</h3><button class="zoom-x" aria-label="close">✕</button></div>
    <p class="muted small">${en ? 'Flat measurements in cm, about 2 cm tolerance. Between two sizes? Take the bigger one in jackets.' : 'القياسات مفرودة بالسنتيمتر، بفرق ٢ سم تقريبًا. لو بين مقاسين، خد الأكبر في الجواكت.'}</p>
    <table class="sizetable"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="muted small">${en ? 'Still unsure? Send us your height and weight on WhatsApp.' : 'لسه مش متأكد؟ ابعتلنا طولك ووزنك على واتساب.'}</p>
  </div>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  ov.querySelector('.zoom-x').addEventListener('click', close);
}
