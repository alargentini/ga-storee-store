// لوحة التحكم

import { esc, money, fmtDate, toast, t, catName, getCategories, setCategories, getLang, waLink, icons, videoPlatform, videoOembed } from './lib.js?v=9';
import { shell } from './layout.js?v=9';
import * as api from './api.js?v=9';
import { statusPill } from './cart.js?v=9';

const PAGE = 20;
let renderSeq = 0;

export async function renderAdmin(ctx, tab = 'orders', page = 0, q = '') {
  if (!api.getUser()) return renderAdminLogin(ctx);
  const seq = ++renderSeq;
  const enUi = getLang() === 'en';

  const alerts = await api.listAlerts(20).catch(() => []);

  const head = `
  <div class="ad-head">
    <div><h1>${t('admin')}</h1><div class="muted small">${esc(api.getUser()?.email || '')}</div></div>
    <div class="ad-head-acts">
      <button class="btn btn-outline btn-sm ad-bell" id="ad-bell" aria-label="${enUi ? 'Notifications' : 'الإشعارات'}">🔔<span class="ad-badge" id="ad-badge"${(alerts || []).some((a) => !a.read_at) ? '' : ' hidden'}>${(alerts || []).filter((a) => !a.read_at).length > 9 ? '9+' : (alerts || []).filter((a) => !a.read_at).length}</span></button>
      <a class="btn btn-outline btn-sm" href="#/">${t('shop')}</a>
      <button class="btn btn-outline btn-sm" id="ad-out">${t('logout')}</button>
    </div>
  </div>
  <div class="tabs">
    <button class="tab ${tab === 'orders' ? 'is-on' : ''}" data-tab="orders">${t('orders')}</button>
    <button class="tab ${tab === 'products' ? 'is-on' : ''}" data-tab="products">${t('products')}</button>
    <button class="tab ${tab === 'videos' ? 'is-on' : ''}" data-tab="videos">${t('videos')}</button>
    <button class="tab ${tab === 'categories' ? 'is-on' : ''}" data-tab="categories">${t('categories')}</button>
    <button class="tab ${tab === 'settings' ? 'is-on' : ''}" data-tab="settings">${t('settings')}</button>
  </div>`;

  const asleep = ctx.error ? `<div class="neterr" id="ad-net">
    <h2>${getLang() === 'en' ? 'The database did not answer' : 'الداتابيز مش بترد'}</h2>
    <p>${getLang() === 'en' ? 'Free projects sleep when idle. Tap retry, it usually wakes in a few seconds.' : 'المشروع المجاني بينام لو مفيش استخدام. دوس جرب تاني، عادةً بيصحى في ثواني.'}</p>
    <button class="btn btn-red btn-sm" id="ad-retry">${getLang() === 'en' ? 'Try again' : 'جرب تاني'}</button>
  </div>` : '';

  let content = '';
  if (tab === 'products') content = await productsPanel(ctx, page, q);
  else if (tab === 'videos') content = await videosPanel(ctx);
  else if (tab === 'orders') content = await ordersPanel(ctx);
  else if (tab === 'categories') content = await categoriesPanel(ctx);
  else content = settingsPanel(ctx, await api.getNotifyCfg().catch(() => ({ email: '' })));
  if (seq !== renderSeq) return;

  shell({ settings: ctx.settings, body: `<div class="container ad">${head}${asleep}${content}${alertsPanel(alerts)}</div>`, noFooter: true });

  document.getElementById('ad-out').addEventListener('click', async () => { await api.signOut(); await ctx.reload(true); location.hash = '#/'; });
  const adRetry = document.getElementById('ad-retry');
  if (adRetry) adRetry.addEventListener('click', async () => {
    adRetry.disabled = true; adRetry.innerHTML = '<span class="spin"></span>';
    await ctx.reload(true);
    renderAdmin(ctx, tab, page, q);
  });
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => renderAdmin(ctx, b.dataset.tab)));
  if (tab === 'products') wireProducts(ctx, page, q);
  if (tab === 'videos') wireVideos(ctx);
  if (tab === 'orders') wireOrders(ctx);
  if (tab === 'categories') wireCategories(ctx);
  if (tab === 'settings') wireSettings(ctx);
  wireAlerts(alerts);
}

function renderAdminLogin(ctx) {
  const body = `
  <div class="container">
    <div class="authcard">
      <img src="assets/logo-lockup.webp" alt="GA STOREE" style="height:96px;width:auto;margin:0 auto 14px" />
      <h1>${t('adminLogin')}</h1>
      <form id="lg" class="form">
        <div class="field"><label>${t('email')}</label><input class="inp" name="email" type="email" autocomplete="username" required /></div>
        <div class="field"><label>${t('password')}</label><input class="inp" name="password" type="password" autocomplete="current-password" required /></div>
        <div class="ferr" id="err"></div>
        <button class="btn btn-red btn-block" type="submit">${t('login')}</button>
      </form>
    </div>
  </div>`;
  shell({ settings: ctx.settings, body, noFooter: true });
  document.getElementById('lg').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api.signIn(f.email.value.trim(), f.password.value);
      await ctx.reload(true);
      renderAdmin(ctx, 'orders');
    } catch (e2) {
      const raw = String(e2.message || '');
      const ar = getLang() !== 'en';
      const msg = /invalid login credentials/i.test(raw)
        ? (ar ? 'الإيميل أو الباسورد غلط — اتأكد وجرب تاني' : 'Wrong email or password')
        : /email not confirmed/i.test(raw)
          ? (ar ? 'الإيميل مش متأكد — افتح الرسالة اللي جالك وأكّد الحساب' : 'Email not confirmed')
          : /rate limit|too many/i.test(raw)
            ? (ar ? 'محاولات كتير — استنى دقيقة وجرب تاني' : 'Too many attempts — wait a minute')
            : raw || (ar ? 'حصلت مشكلة، جرب تاني' : 'Something went wrong');
      document.getElementById('err').textContent = msg;
    }
  });
}


// ---------------- الأقسام ----------------
async function categoriesPanel(ctx) {
  const en = getLang() === 'en';
  const [cats, items] = await Promise.all([
    api.listCategories().catch(() => []),
    api.listProducts({ includeInactive: true, limit: 200 }).catch(() => []),
  ]);
  const counts = {};
  (items || []).forEach((p) => { counts[p.category] = (counts[p.category] || 0) + 1; });
  return `
    <div class="banner info">ℹ️ ${en ? 'Add, rename or delete categories. A category shows in the shop only when it has products.' : 'ضيف أو عدّل أو امسح قسم. القسم بيظهر في المتجر بس لما يكون فيه منتجات.'}</div>
    <form id="catadd" class="form" data-id="">
      <div class="field"><label>${t('catNameAr')}</label><input class="inp" name="name_ar" placeholder="جواكت" required /></div>
      <div class="field"><label>${t('catNameEn')}</label><input class="inp" name="name_en" placeholder="Jackets" required /></div>
      <button class="btn btn-red btn-block" type="submit" id="catsave">${t('newCategory')}</button>
    </form>
    <div class="ad-list" id="catlist">
      ${(cats || []).length ? cats.map((c) => `
        <div class="ad-item" data-id="${esc(c.id)}">
          <div>
            <p class="ad-name">${esc(c.name_ar)}</p>
            <p class="ad-meta">${esc(c.name_en)} · ${counts[c.id] || 0} ${en ? 'products' : 'منتج'}</p>
          </div>
          <div class="ad-acts">
            <button class="btn btn-outline btn-sm ce" data-id="${esc(c.id)}">${t('edit')}</button>
            <button class="btn btn-outline btn-sm cd" data-id="${esc(c.id)}" data-count="${counts[c.id] || 0}">${icons.trash}</button>
          </div>
        </div>`).join('') : `<div class="empty"><p>${t('noResults')}</p></div>`}
    </div>`;
}

function wireCategories(ctx) {
  const form = document.getElementById('catadd');
  if (!form) return;
  const btn = document.getElementById('catsave');
  const cats = () => api.listCategories().catch(() => []);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = form.dataset.id || '';
    const payload = { name_ar: form.name_ar.value.trim(), name_en: form.name_en.value.trim() };
    if (!payload.name_ar || !payload.name_en) { toast(getLang() === 'en' ? 'Fill both names' : 'اكتب الاسم بالعربي والإنجليزي'); return; }
    if (id) payload.id = id;
    btn.disabled = true;
    try {
      await api.saveCategory(payload);
      toast(getLang() === 'en' ? 'Saved' : 'تم الحفظ');
      const list = await cats();
      setCategories(list);
      await ctx.reload(true);
      renderAdmin(ctx, 'categories');
    } catch (err) {
      toast(String(err.message || 'مشكلة في الحفظ'));
      btn.disabled = false;
    }
  });
  document.querySelectorAll('#catlist .ce').forEach((b) => b.addEventListener('click', async () => {
    const list = await cats();
    const c = list.find((x) => x.id === b.dataset.id);
    if (!c) return;
    form.dataset.id = c.id;
    form.name_ar.value = c.name_ar || '';
    form.name_en.value = c.name_en || '';
    if (btn) btn.textContent = t('save');
    form.scrollIntoView({ block: 'center', behavior: 'smooth' });
    form.name_ar.focus({ preventScroll: true });
  }));
  document.querySelectorAll('#catlist .cd').forEach((b) => b.addEventListener('click', async () => {
    const n = Number(b.dataset.count || 0);
    const en = getLang() === 'en';
    if (n > 0) { toast(en ? 'Move its products first' : 'انقل منتجات القسم الأول'); return; }
    if (!confirm(en ? 'Delete this empty category?' : 'تمسح القسم الفاضي ده؟')) return;
    try {
      await api.deleteCategory(b.dataset.id);
      toast(en ? 'Deleted' : 'اتمسح');
      const list = await cats();
      setCategories(list);
      await ctx.reload(true);
      renderAdmin(ctx, 'categories');
    } catch (err) { toast(String(err.message || 'مشكلة في المسح')); }
  }));
}

// ---------------- المنتجات ----------------
async function productsPanel(ctx, page, q) {
  const items = await api.listProducts({ includeInactive: true, limit: PAGE, offset: page * PAGE, search: q }).catch(() => []);
  const placeholders = items.filter((p) => p.is_placeholder).length;
  return `
    ${!ctx.settings?.whatsapp ? `<div class="banner">⚠️ ${t('noWhats')}</div>` : ''}
    ${placeholders ? `<div class="banner info">ℹ️ ${placeholders} ${getLang() === 'en' ? 'starter products — edit names, prices and photos, or delete them.' : 'منتج مبدئي — عدّل الاسم والسعر والصور، أو احذفه.'}</div>` : ''}
    <div class="ad-bar">
      <input class="inp" id="pq" placeholder="${t('search')}" value="${esc(q)}" />
      <button class="btn btn-red btn-sm" id="np">${t('newProduct')}</button>
    </div>
    <button class="fab is-on" id="fab-add">${t('newProduct')}</button>
    <div id="pf"></div>
    <div class="ad-list">
      ${items.length ? items.map((p) => `
        <div class="ad-item" data-id="${esc(p.id)}">
          <img src="${esc((p.image_urls || [])[0] || 'assets/puffer-gloss.jpg')}" alt="" />
          <div>
            <p class="ad-name">${esc(p.name)}</p>
            <p class="ad-meta">${money(p.price)} · ${esc(catName(p.category))} · ${(p.sizes || []).join('/') || '—'}</p>
            <p class="ad-meta">${p.active ? `<span class="pill p-ok">${t('shown')}</span>` : `<span class="pill p-off">${t('hidden')}</span>`} ${p.is_placeholder ? '<span class="pill p-off">starter</span>' : ''}</p>
          </div>
          <div class="ad-acts">
            <button class="btn btn-outline btn-sm ed" data-id="${esc(p.id)}">${t('edit')}</button>
            <button class="btn btn-outline btn-sm dl" data-id="${esc(p.id)}">${icons.trash}</button>
          </div>
        </div>`).join('') : `<div class="empty"><p>${t('noResults')}</p></div>`}
    </div>
    <div class="pager">
      <button class="btn btn-outline btn-sm" id="prev" ${page === 0 ? 'disabled' : ''}>${t('prev')}</button>
      <span class="muted small">${t('page')} ${page + 1}</span>
      <button class="btn btn-outline btn-sm" id="next" ${items.length < PAGE ? 'disabled' : ''}>${t('next')}</button>
    </div>`;
}

function productForm(p) {
  const d = p || { name: '', name_en: '', description: '', description_en: '', category: 'jackets', price: '', compare_price: '', sizes: [], colors: [], stock: '', image_urls: [], active: true, description_en: '' };
  return `
  <div class="card-panel" id="pform" style="margin-bottom:14px">
    <div class="row-between" style="margin-bottom:10px"><strong>${p ? t('edit') : t('newProduct')}</strong><button class="btn btn-outline btn-sm" id="pcancel">${t('cancel')}</button></div>
    <div class="form">
      <div class="field"><label>${t('productName')} (AR)</label><input class="inp" id="f-name" value="${esc(d.name)}" /></div>
      <div class="field"><label>${t('productName')} (EN)</label><input class="inp" id="f-name-en" value="${esc(d.name_en || '')}" dir="ltr" /></div>
      <div class="field"><label>${t('category')}</label><select class="inp" id="f-cat">${getCategories().filter((c) => c.id !== 'all').map((c) => `<option value="${c.id}" ${d.category === c.id ? 'selected' : ''}>${c.ar} / ${c.en}</option>`).join('')}</select></div>
      <div class="field"><label>${t('price')} (EGP)</label><input class="inp" id="f-price" inputmode="decimal" value="${esc(d.price ?? '')}" /></div>
      <div class="field"><label>${t('comparePrice')}</label><input class="inp" id="f-compare" inputmode="decimal" value="${esc(d.compare_price ?? '')}" /></div>
      <div class="field"><label>${t('sizes')}</label><input class="inp" id="f-sizes" value="${esc((d.sizes || []).join(', '))}" placeholder="S, M, L, XL" /></div>
      <div class="field"><label>${t('colors')}</label><input class="inp" id="f-colors" value="${esc((d.colors || []).join(', '))}" placeholder="أسود, أبيض" /></div>
      <div class="field"><label>${t('stock')}</label><input class="inp" id="f-stock" inputmode="numeric" value="${esc(d.stock ?? '')}" /></div>
      <div class="field"><label>${t('description')} (AR)</label><textarea class="inp" id="f-desc">${esc(d.description || '')}</textarea></div>
      <div class="field"><label>${t('description')} (EN)</label><textarea class="inp" id="f-desc-en" dir="ltr">${esc(d.description_en || '')}</textarea></div>
      <div class="field"><label>${t('images')}</label>
        <div class="upbox">
          <label for="f-img" class="btn btn-outline btn-sm">${t('pickImage')}</label>
          <input type="file" id="f-img" accept="image/*" multiple hidden />
          <span class="hint" id="uphint"></span>
          <div class="prevs" id="prevs"></div>
        </div>
      </div>
      <label class="chk"><input type="checkbox" id="f-active" ${d.active !== false ? 'checked' : ''} /> ${t('shown')}</label>
      <div class="ferr" id="f-err"></div>
      <button class="btn btn-red btn-block" id="psave">${t('save')}</button>
    </div>
  </div>`;
}

function wireProducts(ctx, page, q) {
  const slot = document.getElementById('pf');
  let urls = [];

  const open = (p) => {
    slot.innerHTML = productForm(p);
    urls = [...((p && p.image_urls) || [])];
    const prevs = document.getElementById('prevs');
    const draw = () => {
      prevs.innerHTML = urls.map((u) => `<div class="pv"><img src="${esc(u)}" alt="" /><button class="rm" data-src="${esc(u)}">×</button></div>`).join('');
      prevs.querySelectorAll('.rm').forEach((b) => b.addEventListener('click', () => { urls = urls.filter((x) => x !== b.dataset.src); draw(); }));
    };
    draw();
    document.getElementById('pcancel').addEventListener('click', () => { slot.innerHTML = ''; });

    document.getElementById('f-img').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      const hint = document.getElementById('uphint');
      for (const f of files) {
        hint.textContent = t('uploading');
        try { urls.push(await api.uploadImage(f)); draw(); hint.textContent = '✓'; }
        catch (err) { hint.textContent = err.message; }
      }
    });

    document.getElementById('psave').addEventListener('click', async () => {
      const err = document.getElementById('f-err');
      err.textContent = '';
      const name = document.getElementById('f-name').value.trim();
      const price = document.getElementById('f-price').value.trim();
      if (name.length < 2) { err.textContent = '—'; return; }
      if (!price || Number(price) <= 0) { err.textContent = '—'; return; }
      const btn = document.getElementById('psave');
      btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
      try {
        await api.saveProduct({
          id: p?.id, name,
          name_en: document.getElementById('f-name-en').value.trim(),
          category: document.getElementById('f-cat').value,
          price,
          compare_price: document.getElementById('f-compare').value.trim(),
          sizes: document.getElementById('f-sizes').value.split(',').map((s) => s.trim()).filter(Boolean),
          colors: document.getElementById('f-colors').value.split(',').map((s) => s.trim()).filter(Boolean),
          stock: document.getElementById('f-stock').value.trim(),
          description: document.getElementById('f-desc').value.trim(),
          description_en: document.getElementById('f-desc-en').value.trim(),
          image_urls: urls,
          active: document.getElementById('f-active').checked,
          is_placeholder: p ? !!p.is_placeholder : false,
          sort_order: p?.sort_order || 100,
        });
        toast('✓');
        await ctx.reload(true);
        renderAdmin(ctx, 'products', page, q);
      } catch (e2) { err.textContent = e2.message; btn.disabled = false; btn.textContent = t('save'); }
    });
  };

  document.getElementById('np').addEventListener('click', () => open(null));
  document.getElementById('fab-add').addEventListener('click', () => open(null));
  document.querySelectorAll('.ed').forEach((b) => b.addEventListener('click', async () => {
    const list = await api.listProducts({ includeInactive: true, limit: 200 });
    open(list.find((x) => String(x.id) === b.dataset.id));
  }));
  document.querySelectorAll('.dl').forEach((b) => b.addEventListener('click', async () => {
    if (!window.confirm('حذف المنتج؟')) return;
    await api.deleteProduct(b.dataset.id);
    await ctx.reload(true);
    renderAdmin(ctx, 'products', page, q);
  }));
  document.getElementById('prev').addEventListener('click', () => renderAdmin(ctx, 'products', Math.max(0, page - 1), q));
  document.getElementById('next').addEventListener('click', () => renderAdmin(ctx, 'products', page + 1, q));
  let timer = null;
  document.getElementById('pq').addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => renderAdmin(ctx, 'products', 0, e.target.value.trim()), 450);
  });
}

// ---------------- الأوردرات ----------------
async function ordersPanel(ctx) {
  const orders = await api.listOrders({ limit: 50 }).catch(() => []);
  const statsHtml = await shopStats(orders);
  if (!orders.length) return `${statsHtml}<div class="empty"><p>${t('noOrders')}</p></div>`;
  return `${statsHtml}<div class="ad-list">${orders.map((o) => `
    <div class="ocard">
      <div class="ocard-top">
        <div>
          <div class="ord-code">${esc(o.code)}</div>
          <div class="ord-name">${esc(o.customer_name)}</div>
          <div class="muted small">${esc(fmtDate(o.created_at))}</div>
        </div>
        <div class="ord-right">${statusPill(o.status)}<div class="ord-total">${money(o.total)}</div></div>
      </div>
      <div class="ocard-items">${(o.items || []).map((i) => `<div class="srow"><span>${esc(i.name)}${i.size ? ' — ' + esc(i.size) : ''} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}</div>
      <div class="muted small" style="margin-top:8px;line-height:1.9">
        📞 <a href="tel:${esc(o.phone)}" dir="ltr">${esc(o.phone)}</a><br/>
        ${o.governorate ? '📍 ' + esc(o.governorate) + ' — ' : ''}${esc(o.address || '')}
        ${o.notes ? `<br/>📝 ${esc(o.notes)}` : ''}
      </div>
      <div class="ad-acts" style="margin-top:10px">
        <select class="sel st" data-id="${esc(o.id)}">
          ${['new', 'confirmed', 'shipped', 'done', 'cancelled'].map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${t('status' + s.charAt(0).toUpperCase() + s.slice(1))}</option>`).join('')}
        </select>
        <a class="btn btn-outline btn-sm" href="${waLink(o.phone, `أهلًا ${o.customer_name}، بخصوص أوردر ${o.code} من GA STOREE`)}" target="_blank" rel="noopener">${icons.wa}</a>
        <button class="btn btn-outline btn-sm odl" data-id="${esc(o.id)}">${icons.trash}</button>
      </div>
    </div>`).join('')}</div>`;
}

function wireOrders(ctx) {
  document.querySelectorAll('.st').forEach((s) => s.addEventListener('change', async () => {
    try { await api.updateOrder(s.dataset.id, { status: s.value }); toast('✓'); renderAdmin(ctx, 'orders'); }
    catch (e) { toast(e.message); }
  }));
  document.querySelectorAll('.odl').forEach((b) => b.addEventListener('click', async () => {
    if (!window.confirm('حذف الأوردر؟')) return;
    await api.deleteOrder(b.dataset.id);
    renderAdmin(ctx, 'orders');
  }));
}

// ---------------- الإعدادات ----------------
function settingsPanel(ctx, notifyCfg) {
  const s = ctx.settings || {};
  const en = getLang() === 'en';
  const zones = ctx.zones || [];
  return `
  <div class="form" style="max-width:620px">
    <div class="field"><label>${t('name')} (shop)</label><input class="inp" id="s-name" value="${esc(s.shop_name || '')}" /></div>
    <div class="field"><label>Tagline AR</label><input class="inp" id="s-tag" value="${esc(s.tagline || '')}" /></div>
    <div class="field"><label>${t('phone')} (${getLang() === 'en' ? 'comma separated' : 'افصل بفاصلة'})</label><input class="inp" id="s-phone" dir="ltr" value="${esc(s.phone || '')}" /></div>
    <div class="field"><label>${t('whatsapp')}</label><input class="inp" id="s-wa" dir="ltr" value="${esc(s.whatsapp || '')}" placeholder="01xxxxxxxxx" /></div>
    <div class="field"><label>${t('address')}</label><textarea class="inp" id="s-addr">${esc(s.address || '')}</textarea></div>
    <div class="field"><label>${t('hours')}</label><input class="inp" id="s-hours" value="${esc(s.hours || '')}" /></div>
    <div class="field"><label>Instagram</label><input class="inp" id="s-insta" dir="ltr" value="${esc(s.instagram || '')}" /></div>
    <div class="field"><label>TikTok</label><input class="inp" id="s-tiktok" dir="ltr" value="${esc(s.tiktok || '')}" /></div>
    <div class="field"><label>${t('deliveryFee')} (EGP)</label><input class="inp" id="s-fee" inputmode="decimal" value="${esc(s.delivery_fee ?? 0)}" /></div>
    <div class="field"><label>Announcement AR</label><input class="inp" id="s-ann" value="${esc(s.announcement || '')}" /></div>
    <div class="field"><label>Announcement EN</label><input class="inp" id="s-ann-en" dir="ltr" value="${esc(s.announcement_en || '')}" /></div>
    <div class="field"><label>${en ? 'Notification email' : 'إيميل الإشعارات'}</label><input class="inp" id="s-notify" dir="ltr" type="email" inputmode="email" autocomplete="email" value="${esc((notifyCfg && notifyCfg.email) || '')}" placeholder="name@example.com" /><div class="hint">${en ? 'We email this address the moment a new order comes in.' : 'هنبعت عليه إيميل أول ما أوردر جديد يتسجل.'}</div></div>
    <div class="ferr" id="s-err"></div>
    <button class="btn btn-red btn-block" id="s-save">${t('save')}</button>
  </div>

  <h3 style="margin:26px 0 10px">${t('zones')}</h3>
  <div class="zones">
    ${zones.map((z) => `<div class="zone"><span>${esc(getLang() === 'en' ? z.name_en : z.name_ar)}</span><input class="inp zprice" data-id="${z.id}" inputmode="decimal" value="${esc(z.price)}" /></div>`).join('')}
  </div>
  <button class="btn btn-outline btn-sm" id="z-save" style="margin-top:12px">${t('save')} ${t('zones')}</button>`;
}

function wireSettings(ctx) {
  document.getElementById('s-save').addEventListener('click', async () => {
    const btn = document.getElementById('s-save');
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
    try {
      await api.saveSettings({
        shop_name: document.getElementById('s-name').value.trim(),
        tagline: document.getElementById('s-tag').value.trim(),
        phone: document.getElementById('s-phone').value.trim(),
        whatsapp: document.getElementById('s-wa').value.trim(),
        address: document.getElementById('s-addr').value.trim(),
        hours: document.getElementById('s-hours').value.trim(),
        instagram: document.getElementById('s-insta').value.trim(),
        tiktok: document.getElementById('s-tiktok').value.trim(),
        delivery_fee: document.getElementById('s-fee').value.trim(),
        announcement: document.getElementById('s-ann').value.trim(),
        announcement_en: document.getElementById('s-ann-en').value.trim(),
      });
      const notifyEl = document.getElementById('s-notify');
      if (notifyEl) await api.saveNotifyEmail(notifyEl.value.trim());
      toast('✓');
      await ctx.reload(true);
      renderAdmin(ctx, 'settings');
    } catch (e) { document.getElementById('s-err').textContent = e.message; btn.disabled = false; btn.textContent = t('save'); }
  });
  document.getElementById('z-save').addEventListener('click', async () => {
    const rows = Array.from(document.querySelectorAll('.zprice'));
    for (const r of rows) { try { await api.saveZone({ id: r.dataset.id, price: r.value }); } catch (e) {} }
    toast('✓');
    await ctx.reload(true);
    renderAdmin(ctx, 'settings');
  });
}


// ---------------- الفيديوهات ----------------
function platPill(url) {
  const p = videoPlatform(url);
  if (!p) return '';
  return `<span class="pill p-plat">${p === 'tiktok' ? icons.tiktok : icons.ig}${esc(p === 'tiktok' ? t('tt') : t('ig'))}</span>`;
}

async function videosPanel(ctx) {
  const items = await api.listVideos({ includeInactive: true }).catch(() => []);
  return `
    <div class="banner info">ℹ️ ${t('videosHint')}</div>
    <div class="ad-bar">
      <button class="btn btn-red btn-sm" id="nv">${t('newVideo')}</button>
    </div>
    <div id="vf"></div>
    <div class="ad-list">
      ${items.length ? items.map((v, i) => `
        <div class="ad-item" data-id="${esc(v.id)}">
          <img src="${esc(v.poster_url || 'assets/shopvid-poster.jpg')}" alt="" />
          <div>
            <p class="ad-name">${esc((getLang() === 'en' ? v.title_en || v.title_ar : v.title_ar || v.title_en) || '—')}</p>
            <p class="ad-meta">${platPill(v.instagram_url)}</p>
            <p class="ad-meta" dir="ltr" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:190px">${esc(v.instagram_url || '—')}</p>
            <p class="ad-meta">${v.is_active ? `<span class="pill p-ok">${t('shown')}</span>` : `<span class="pill p-off">${t('hidden')}</span>`} ${v.video_url ? `<span class="pill p-ok">${getLang() === 'en' ? 'plays in store' : 'بيشتغل في الموقع'}</span>` : `<span class="pill p-mid">${getLang() === 'en' ? 'link only — no file' : 'لينك بس — مفيش ملف'}</span>`}${!v.video_url && !v.poster_url ? ` <span class="pill p-off">${getLang() === 'en' ? 'no cover image' : 'مفيش صورة غلاف'}</span>` : ''}</p>
          </div>
          <div class="ad-acts">
            <button class="btn btn-outline btn-sm vm" data-id="${esc(v.id)}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button class="btn btn-outline btn-sm vm" data-id="${esc(v.id)}" data-dir="1" ${i === items.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="btn btn-outline btn-sm ve" data-id="${esc(v.id)}">${t('edit')}</button>
            <button class="btn btn-outline btn-sm vx" data-id="${esc(v.id)}">${icons.trash}</button>
          </div>
        </div>`).join('') : `<div class="empty"><p>${t('videosEmpty')}</p></div>`}
    </div>`;
}

function videoForm(v) {
  const d = v || { title_ar: '', title_en: '', caption_ar: '', caption_en: '', instagram_url: '', video_url: '', poster_url: '', is_active: true };
  return `
  <div class="card-panel" id="vform" style="margin-bottom:14px">
    <div class="row-between" style="margin-bottom:10px"><strong>${v ? t('edit') : t('newVideo')}</strong><button class="btn btn-outline btn-sm" id="vcancel">${t('cancel')}</button></div>
    <div class="form">
      <div class="field"><label>${t('videoLink')}</label><input class="inp" id="v-url" dir="ltr" inputmode="url" value="${esc(d.instagram_url)}" placeholder="https://www.tiktok.com/@ga_storee1/video/..." />
        <span class="hint" id="v-det" style="display:block;margin-top:6px"></span></div>
      <div class="field"><label>${t('productName')} (AR)</label><input class="inp" id="v-title" value="${esc(d.title_ar)}" /></div>
      <div class="field"><label>${t('productName')} (EN)</label><input class="inp" id="v-title-en" dir="ltr" value="${esc(d.title_en)}" /></div>
      <div class="field"><label>${t('caption')} (AR)</label><input class="inp" id="v-cap" value="${esc(d.caption_ar)}" /></div>
      <div class="field"><label>${t('caption')} (EN)</label><input class="inp" id="v-cap-en" dir="ltr" value="${esc(d.caption_en)}" /></div>
      <div class="field"><label>${getLang() === 'en' ? 'Cover image (shows on the store card)' : 'صورة الغلاف (اللي بتظهر في الكارت على المتجر)'}</label>
        <div class="upbox">
          <label for="v-img" class="btn btn-red btn-sm">${t('pickImage')}</label>
          <input type="file" id="v-img" accept="image/*" hidden />
          <span class="hint" id="v-hint"></span>
          <div class="prevs" id="v-prev"></div>
          <span class="hint" style="display:block;margin-top:8px">${getLang() === 'en'
            ? 'If the video is a link only, this image is what customers see. Without it, a shop photo is used instead of an empty box.'
            : 'لو الفيديو لينك بس من غير ملف، الصورة دي هي اللي الزبون بيشوفها. من غيرها بيظهر بدالها صورة من المحل بدل بوكس فاضي.'}</span>
        </div>
      </div>
      <div class="field"><label>${getLang() === 'en' ? 'Video file (best — plays inside the store)' : 'ملف الفيديو (الأفضل — بيشتغل جوه الموقع)'}</label>
        <div class="upbox">
          <label for="v-vid" class="btn btn-red btn-sm">${getLang() === 'en' ? 'Upload video from phone' : 'ارفع الفيديو من موبايلك'}</label>
          <input type="file" id="v-vid" accept="video/*" hidden />
          <span class="hint" id="v-vhint">${d.video_url ? '✓' : ''}</span>
          <span class="hint" id="v-vstatus" style="display:block;margin-top:6px">${d.video_url ? (getLang() === 'en' ? '✓ Uploaded — will play inside the store' : '✓ مرفوع — هيشتغل جوه الموقع') : (getLang() === 'en' ? 'No file yet: a link alone will not play inside the store' : 'مفيش ملف لسه: اللينك لوحده مش هيشتغل جوه الموقع')}</span>
        </div>
      </div>
      <label class="chk"><input type="checkbox" id="v-active" ${d.is_active !== false ? 'checked' : ''} /> ${t('shown')}</label>
      <div class="ferr" id="v-err"></div>
      <button class="btn btn-red btn-block" id="vsave">${t('save')}</button>
    </div>
  </div>`;
}

function wireVideos(ctx) {
  const slot = document.getElementById('vf');
  let poster = '';
  let videoUrl = '';

  const open = (v) => {
    slot.innerHTML = videoForm(v);
    poster = (v && v.poster_url) || '';
    videoUrl = (v && v.video_url) || '';
    const prev = document.getElementById('v-prev');
    const draw = () => {
      prev.innerHTML = poster ? `<div class="pv"><img src="${esc(poster)}" alt="" /><button class="rm" id="v-rm">×</button></div>` : '';
      const rm = document.getElementById('v-rm');
      if (rm) rm.addEventListener('click', () => { poster = ''; draw(); });
    };
    draw();
    document.getElementById('vcancel').addEventListener('click', () => { slot.innerHTML = ''; });

    const urlInp = document.getElementById('v-url');
    const det = document.getElementById('v-det');
    const paintDet = () => {
      const p = videoPlatform(urlInp.value.trim());
      det.innerHTML = p
        ? `${p === 'tiktok' ? icons.tiktok : icons.ig}<span>${esc(p === 'tiktok' ? t('tt') : t('ig'))}</span>`
        : '';
      det.className = 'hint' + (p ? ' is-on' : '');
    };
    paintDet();
    urlInp.addEventListener('input', paintDet);
    urlInp.addEventListener('change', async () => {
      const url = urlInp.value.trim();
      const p = videoPlatform(url);
      paintDet();
      const st = document.getElementById('v-vstatus');
      // لينك ملف فيديو مباشر: نسحبه ونرفعه بنفسنا
      if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url)) {
        if (st) st.textContent = getLang() === 'en' ? 'Downloading the video…' : 'بنسحب الفيديو ونرفعه…';
        try {
          const r = await fetch(url);
          if (!r.ok) throw new Error('fetch ' + r.status);
          const blob = await r.blob();
          if (!/^video\//.test(blob.type) && blob.size < 1000) throw new Error('not video');
          const f = new File([blob], 'video.mp4', { type: blob.type || 'video/mp4' });
          videoUrl = await api.uploadMedia(f, 'videos');
          if (st) st.textContent = getLang() === 'en' ? '✓ Downloaded and uploaded' : '✓ اتسحب واترفع';
          return;
        } catch (e) {
          if (st) st.textContent = getLang() === 'en' ? 'Could not download it — upload the file from your phone' : 'معرفناش نسحبه — ارفع الملف من موبايلك';
        }
      } else if (p && st && !videoUrl) {
        st.textContent = getLang() === 'en'
          ? 'Instagram/TikTok do not allow downloading — upload the file from your phone so it plays inside the store'
          : 'إنستجرام وتيك توك مش بيسيبونا نسحب الفيديو — ارفع الملف من موبايلك عشان يشتغل جوه الموقع';
      }
      if (!p) return;
      // صورة الغلاف: بنجيبها تلقائي من اللينك ونخزّنها عندنا
      if (!poster) {
        det.innerHTML = '<span class="spin"></span>';
        const got = await api.fetchThumb(url);
        paintDet();
        if (got) { poster = got; draw(); }
      }
      if (p !== 'tiktok' || poster) return;
      const meta = await videoOembed(url);
      if (!meta) return;
      if (meta.poster) { poster = meta.poster; draw(); }
      const titleEl = document.getElementById('v-title');
      if (!titleEl.value.trim() && meta.title) titleEl.value = meta.title.slice(0, 60);
    });

    document.getElementById('v-img').addEventListener('change', async (e) => {
      const f = (e.target.files || [])[0];
      if (!f) return;
      const hint = document.getElementById('v-hint');
      hint.textContent = t('uploading');
      try { poster = await api.uploadMedia(f, 'videos'); draw(); hint.textContent = '✓'; }
      catch (err) { hint.textContent = err.message; }
    });

    document.getElementById('v-vid').addEventListener('change', async (e) => {
      const f = (e.target.files || [])[0];
      if (!f) return;
      const hint = document.getElementById('v-vhint');
      hint.textContent = t('uploading');
      try {
        videoUrl = await api.uploadMedia(f, 'videos');
        hint.textContent = '✓';
        const st = document.getElementById('v-vstatus');
        if (st) st.textContent = getLang() === 'en' ? '✓ Uploaded — will play inside the store' : '✓ مرفوع — هيشتغل جوه الموقع';
      } catch (err) { hint.textContent = err.message; }
    });

    document.getElementById('vsave').addEventListener('click', async () => {
      const err = document.getElementById('v-err');
      const url = document.getElementById('v-url').value.trim();
      if (!/^https?:\/\//i.test(url) || !videoPlatform(url)) { err.textContent = t('linkBad'); return; }
      const btn = document.getElementById('vsave');
      btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
      try {
        // لو مفيش غلاف: نجيب من اللينك، ولو فشل نحط صورة من المحل (مش بوكس فاضي)
        if (!poster) poster = (await api.fetchThumb(url)) || 'assets/shopvid-poster.jpg';
        await api.saveVideo({
          id: v?.id,
          instagram_url: url,
          title_ar: document.getElementById('v-title').value.trim(),
          title_en: document.getElementById('v-title-en').value.trim(),
          caption_ar: document.getElementById('v-cap').value.trim(),
          caption_en: document.getElementById('v-cap-en').value.trim(),
          poster_url: poster,
          video_url: videoUrl,
          is_active: document.getElementById('v-active').checked,
          sort_order: v?.sort_order || 100,
        });
        toast(videoUrl ? '✓' : (getLang() === 'en' ? 'Saved — but it will not play inside the store until you upload the file' : 'اتحفظ ✓ — بس مش هيشتغل جوه الموقع لحد ما ترفع الملف'));
        await ctx.reload(true);
        renderAdmin(ctx, 'videos');
      } catch (e2) { err.textContent = e2.message; btn.disabled = false; btn.textContent = t('save'); }
    });
  };

  document.getElementById('nv').addEventListener('click', () => open(null));
  document.querySelectorAll('.ve').forEach((b) => b.addEventListener('click', async () => {
    const list = await api.listVideos({ includeInactive: true });
    open(list.find((x) => String(x.id) === b.dataset.id));
  }));
  document.querySelectorAll('.vx').forEach((b) => b.addEventListener('click', async () => {
    if (!window.confirm(getLang() === 'en' ? 'Delete this video?' : 'حذف الفيديو؟')) return;
    await api.deleteVideo(b.dataset.id);
    await ctx.reload(true);
    renderAdmin(ctx, 'videos');
  }));
  document.querySelectorAll('.vm').forEach((b) => b.addEventListener('click', async () => {
    const list = await api.listVideos({ includeInactive: true });
    const i = list.findIndex((x) => String(x.id) === b.dataset.id);
    const j = i + Number(b.dataset.dir);
    if (i < 0 || j < 0 || j >= list.length) return;
    const next = list.slice();
    const tmp = next[i]; next[i] = next[j]; next[j] = tmp;
    await api.reorderVideos(next);
    await ctx.reload(true);
    renderAdmin(ctx, 'videos');
  }));
}

// ---------------- الإشعارات ----------------
function alertsPanel(alerts) {
  const en = getLang() === 'en';
  const rows = (alerts || []).map((a) => `
    <div class="alert-row${a.read_at ? '' : ' is-new'}">
      <div class="alert-code">${esc(a.order_code || '')}</div>
      <div class="alert-total">${money(a.total)}</div>
      <div class="alert-name">${esc(a.customer_name || '')}</div>
      <div class="muted small" dir="ltr">${esc(a.phone || '')}</div>
      <div class="muted small">${esc(fmtDate(a.created_at))}</div>
    </div>`).join('');
  return `<div class="ad-alerts" id="ad-alerts" hidden>
    <div class="ad-alerts-h"><span>${en ? 'Notifications' : 'الإشعارات'}</span><button class="x" id="ad-alerts-x" aria-label="close">✕</button></div>
    ${rows || `<div class="empty"><p>${en ? 'No notifications yet' : 'مفيش إشعارات لسه'}</p></div>`}
  </div>`;
}

function wireAlerts(alerts) {
  const bell = document.getElementById('ad-bell');
  const panel = document.getElementById('ad-alerts');
  if (!bell || !panel) return;
  document.body.appendChild(panel); // برة الكونتينر عشان يظهر فوق الصفحة كلها
  const openPanel = async () => {
    panel.hidden = false;
    const ids = (alerts || []).filter((a) => !a.read_at).map((a) => a.id);
    if (ids.length) {
      try { await api.markAlertsRead(ids); } catch (e) {}
      ids.forEach((id) => { const a = (alerts || []).find((x) => x.id === id); if (a) a.read_at = new Date().toISOString(); });
      const b = document.getElementById('ad-badge');
      if (b) b.hidden = true;
      document.querySelectorAll('.alert-row.is-new').forEach((r) => r.classList.remove('is-new'));
    }
  };
  bell.addEventListener('click', () => { if (panel.hidden) openPanel(); else panel.hidden = true; });
  const x = document.getElementById('ad-alerts-x');
  if (x) x.addEventListener('click', () => { panel.hidden = true; });

  // فحص الأوردرات الجديدة كل 45 ثانية من غير ما نعمل refresh للصفحة
  setInterval(async () => {
    try {
      const fresh = await api.listAlerts(20);
      const n = (fresh || []).filter((a) => !a.read_at).length;
      let b = document.getElementById('ad-badge');
      if (n > 0) {
        if (!b) { b = document.createElement('span'); b.className = 'ad-badge'; b.id = 'ad-badge'; bell.appendChild(b); }
        b.hidden = false;
        b.textContent = n > 9 ? '9+' : n;
      } else if (b) { b.hidden = true; }
    } catch (e) {}
  }, 45000);
}

// ---------------- أرقام المحل ----------------
async function shopStats(orders) {
  const en = getLang() === 'en';
  const today = api.localDay();
  const todayOrders = (orders || []).filter((o) => api.localDay(o.created_at) === today);
  const todayTotal = todayOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  let visits = null;
  try {
    const rows = await api.visitDays(1);
    const row = (rows || []).find((x) => String(x.day || '').slice(0, 10) === today);
    visits = row ? Number(row.hits) : 0;
  } catch (e) { visits = null; }
  const tally = {};
  // أوردرات ومنتجات التجربة مش بتتحسب في «الأكثر مبيعًا»
  const isTest = (n) => /تجربة|تجريب|test|dummy|sample/i.test(String(n || ''));
  (orders || []).forEach((o) => (o.items || []).forEach((i) => { const k = i.name || ''; if (k && !isTest(k)) tally[k] = (tally[k] || 0) + Number(i.qty || 0); }));
  const best = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  const card = (k, v, wide) => `<div class="stat${wide ? ' stat-wide' : ''}"><span class="stat-k">${esc(k)}</span><span class="stat-v">${esc(String(v))}</span></div>`;
  return `<div class="ad-stats">
    ${card(en ? 'Visits today' : 'زيارات النهارده', visits === null ? '—' : visits)}
    ${card(en ? 'Orders today' : 'أوردرات النهارده', todayOrders.length)}
    ${card(en ? 'Sales today' : 'مبيعات النهارده', money(todayTotal))}
    ${card(en ? 'Best seller' : 'الأكثر مبيعًا', best ? `${best[0]} × ${best[1]}` : '—', true)}
  </div>`;
}
