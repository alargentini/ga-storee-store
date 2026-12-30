// السلة + الطلب + الحساب + التتبع + صفحة المعلومات

import { esc, money, icons, getCart, setQty, removeFromCart, addToCart, toast, t, pName, waLink, orderText, fmtDate, getLang } from './lib.js?v=9';
import { shell } from './layout.js?v=9';
import { imgs } from './shop.js?v=9';
import * as api from './api.js?v=9';

const WA_FALLBACK = '01044849396';

function lines(ctx) {
  return getCart().map((i) => {
    const p = ctx.products.find((x) => String(x.id) === String(i.id));
    return p ? { ...i, p, total: Number(p.price) * Number(i.qty) } : null;
  }).filter(Boolean);
}

export function renderCart(ctx) {
  const { settings } = ctx;
  const ls = lines(ctx);
  if (!ls.length) {
    shell({ settings, body: `<div class="container"><div class="empty"><h2>${t('emptyCart')}</h2><p>${t('emptyCartSub')}</p><a class="btn btn-red" href="#/">${t('viewProducts')}</a></div></div>` });
    return;
  }
  const sub = ls.reduce((s, l) => s + l.total, 0);
  const prices = (ctx.zones || []).filter((z) => z.active !== false).map((z) => Number(z.price) || 0);
  const minShip = prices.length ? Math.min(...prices) : 0;
  const shipHint = minShip
    ? (getLang() === 'en' ? `by governorate — from ${money(minShip)}` : `حسب المحافظة — من ${money(minShip)}`)
    : (getLang() === 'en' ? 'by governorate' : 'حسب المحافظة');
  const body = `
  <div class="container wrap">
    <h1 class="ptitle">${t('cart')} (${ls.length})</h1>
    <div class="clist">
      ${ls.map((l) => `
        <div class="crow" data-id="${esc(l.id)}" data-size="${esc(l.size || '')}">
          <img src="${esc(imgs(l.p)[0])}" alt="" />
          <div class="crow-mid">
            <p class="crow-name">${esc(pName(l.p))}</p>
            <p class="crow-meta">${l.size ? esc(l.size) + ' \u00B7 ' : ''}${money(l.p.price)}</p>
            <div class="qty sm"><button class="minus">−</button><span class="q">${l.qty}</span><button class="plus">+</button></div>
          </div>
          <div class="crow-right">
            <span class="crow-price">${money(l.total)}</span>
            <button class="link-danger rm">${t('remove')}</button>
          </div>
        </div>`).join('')}
    </div>
    <div class="summary">
      <div class="srow"><span>${t('subtotal')}</span><span>${money(sub)}</span></div>
      <div class="srow"><span>${t('shipping')}</span><span class="muted">${shipHint}</span></div>
      <div class="srow total"><span>${t('total')}</span><span>${money(sub)}</span></div>
    </div>
    <div class="stack">
      <a class="btn btn-red btn-block" href="#/checkout">${t('checkout')}</a>
      <a class="btn btn-outline btn-block" href="#/">${t('continueShopping')}</a>
      <p class="paynote">${icons.cash}<span>${getLang() === 'en' ? 'Cash on delivery · delivery in 3-4 days' : 'الدفع عند الاستلام · التوصيل في 3-4 أيام'}</span></p>
    </div>
  </div>`;
  shell({ settings, body });

  document.querySelectorAll('.crow').forEach((row) => {
    const id = row.dataset.id, size = row.dataset.size;
    row.querySelector('.plus').addEventListener('click', () => { setQty(id, size, Number(row.querySelector('.q').textContent) + 1); renderCart(ctx); });
    row.querySelector('.minus').addEventListener('click', () => { setQty(id, size, Number(row.querySelector('.q').textContent) - 1); renderCart(ctx); });
    row.querySelector('.rm').addEventListener('click', () => { removeFromCart(id, size); renderCart(ctx); });
  });
}

export function renderCheckout(ctx) {
  const settings = { ...(ctx.settings || {}), whatsapp: ((ctx.settings && ctx.settings.whatsapp) || WA_FALLBACK) };
  const ls = lines(ctx);
  if (!ls.length) { location.hash = '#/cart'; return; }
  const sub = ls.reduce((s, l) => s + l.total, 0);
  const user = api.getUser();
  const zones = (ctx.zones || []).filter((z) => z.active !== false);

  const body = `
  <div class="container wrap">
    <div class="crumbs"><a href="#/cart">${t('cart')}</a> / ${t('checkout')}</div>
    <h1 class="ptitle">${t('orderDetails')}</h1>
    <p class="muted small">${t('orderDetailsSub')}</p>
    <form id="co" class="form" novalidate>
      <div class="field"><label>${t('name')}</label><input class="inp" name="name" autocomplete="name" maxlength="80" value="${esc(user?.user_metadata?.full_name || '')}" required /></div>
      <div class="field"><label>${t('phone')}</label><input class="inp" name="phone" inputmode="tel" autocomplete="tel" maxlength="15" placeholder="01xxxxxxxxx" required /></div>
      <div class="field"><label>${t('governorate')}</label>
        <select class="inp" name="gov" id="gov">
          <option value="">—</option>
          ${zones.map((z) => `<option value="${esc(z.name_ar)}" data-price="${z.price}">${esc(getLang() === 'en' ? z.name_en : z.name_ar)} — ${money(z.price)}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>${t('address')}</label><textarea class="inp" name="address" maxlength="200" placeholder="${getLang() === 'en' ? 'Street, building, landmark' : 'الشارع / رقم العمارة / علامة مميزة'}"></textarea></div>
      <div class="field"><label>${t('notes')}</label><textarea class="inp" name="notes" maxlength="200"></textarea></div>

      <div class="summary">
        ${ls.map((l) => `<div class="srow"><span>${esc(pName(l.p))}${l.size ? ' — ' + esc(l.size) : ''} × ${l.qty}</span><span>${money(l.total)}</span></div>`).join('')}
        <div class="srow"><span>${t('shipping')}</span><span id="shipv">—</span></div>
        <div class="srow total"><span>${t('total')}</span><span id="totv">${money(sub)}</span></div>
      </div>

      <div class="paybox">
        <strong>${t('cod')}</strong>
        <span class="muted small">${t('cardsSoon')}</span>
      </div>

      <div class="ferr" id="err"></div>
      <div class="savefail" id="savefail" hidden></div>
      <button class="btn btn-red btn-block" type="submit" id="go">${t('confirmOrder')}</button>
    </form>
  </div>`;

  shell({ settings, body });

  let ship = 0;
  const govEl = document.getElementById('gov');
  const syncShip = () => {
    const opt = govEl.selectedOptions[0];
    ship = opt && opt.dataset.price ? Number(opt.dataset.price) : 0;
    document.getElementById('shipv').textContent = ship ? money(ship) : '—';
    document.getElementById('totv').textContent = money(sub + ship);
  };
  govEl.addEventListener('change', syncShip);

  const form = document.getElementById('co');
  let submitting = false;
  let orderId = null;
  let orderCode = null;

  const normPhone = (raw) => {
    let d = String(raw).replace(/[^0-9]/g, '');
    if (d.startsWith('0020')) d = d.slice(4);
    else if (d.startsWith('20') && d.length === 12) d = d.slice(2);
    if (d.length === 10 && d.startsWith('1')) d = '0' + d;
    return d;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting) return;
    const err = document.getElementById('err');
    const fail = document.getElementById('savefail');
    err.textContent = '';
    fail.hidden = true;
    // تنظيف المدخلات: شيل أي < > أو وسوم، وحد أقصى للطول (حماية من حقن HTML/JS)
    const clean = (v, n) => String(v || '').replace(/<[^>]*>/g, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
    const name = clean(form.name.value, 80);
    const phoneRaw = clean(form.phone.value, 15);
    const phone = normPhone(phoneRaw);
    const gov = form.gov.value;
    const address = clean(form.address.value, 200);
    const notes = clean(form.notes.value, 200);
    const ar = getLang() !== 'en';

    if (name.length < 3) { err.textContent = ar ? 'اكتب اسمك بالكامل' : 'Enter your full name'; form.name.focus(); return; }
    if (!/^01[0125][0-9]{8}$/.test(phone)) {
      err.textContent = ar ? 'رقم الموبايل لازم 11 رقم ويبدأ بـ 01 (مثال 01012345678)' : 'Phone must be 11 digits starting with 01';
      form.phone.focus(); return;
    }
    if (!gov) { err.textContent = ar ? 'اختار المحافظة عشان نحسب الشحن' : 'Choose your governorate'; form.gov.focus(); return; }
    if (address.length < 6) { err.textContent = ar ? 'اكتب العنوان بالتفصيل (شارع وعلامة مميزة)' : 'Enter your full address'; form.address.focus(); return; }

    const soldOut = ls.filter((l) => l.p && l.p.stock !== null && l.p.stock !== undefined && Number(l.p.stock) <= 0);
    if (soldOut.length) {
      err.textContent = (ar ? 'خلص من المخزن: ' : 'Sold out: ') + soldOut.map((l) => pName(l.p)).join('، ');
      return;
    }

    const btn = document.getElementById('go');
    submitting = true;
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';

    if (!orderId) { orderId = crypto.randomUUID(); orderCode = 'GA-' + Math.random().toString(36).slice(2, 8).toUpperCase(); }
    const order = {
      id: orderId, code: orderCode,
      customer_name: name, phone, governorate: gov, address, notes,
      items: ls.map((l) => ({ id: l.id, name: pName(l.p), size: l.size || '', qty: l.qty, price: Number(l.p.price) })),
      subtotal: sub, shipping: ship, total: sub + ship, status: 'new',
    };

    let saved = false;
    let dupe = false;
    try { await api.createOrder(order); saved = true; }
    catch (e2) {
      const msg = String((e2 && (e2.message || e2.error_description)) || '');
      if (/duplicate|already exists|23505|409/i.test(msg)) { dupe = true; saved = true; }
      else console.error(e2);
    }

    if (!saved) {
      submitting = false;
      btn.disabled = false; btn.textContent = t('confirmOrder');
      try { sessionStorage.setItem('gastoree_draft', JSON.stringify(order)); } catch (e5) {}
      err.textContent = '';
      fail.hidden = false;
      fail.innerHTML = `
        <strong>${ar ? 'الأوردر ماتسجلش' : 'The order did not save'}</strong>
        <p>${ar ? 'الطلب بتاعك محفوظ عندك على الموقع. جرب تاني، أو ابعته لنا على واتساب في ثانية — مش هنخسره.' : 'Your order is kept on this page. Try again, or send it to us on WhatsApp — it will not be lost.'}</p>
        <div class="stack">
          <button type="button" class="btn btn-red btn-block" id="retry-save">${ar ? 'جرب تاني' : 'Try again'}</button>
          ${settings?.whatsapp ? `<a class="btn btn-outline btn-block" target="_blank" rel="noopener" href="${waLink(settings.whatsapp, orderText(order, settings))}">${icons.wa} ${ar ? 'ابعت الأوردر على واتساب' : 'Send the order on WhatsApp'}</a>` : ''}
        </div>`;
      const rs = document.getElementById('retry-save');
      if (rs) rs.addEventListener('click', () => form.requestSubmit());
      return;
    }

    try { sessionStorage.setItem('gastoree_last', JSON.stringify(order)); } catch (e3) {}
    try { localStorage.removeItem('gastoree_cart_v2'); sessionStorage.removeItem('gastoree_draft'); } catch (e4) {}
    location.hash = '#/done';
  });
}

export function renderDone(ctx) {
  const settings = { ...(ctx.settings || {}), whatsapp: ((ctx.settings && ctx.settings.whatsapp) || WA_FALLBACK) };
  let o = null;
  try { o = JSON.parse(sessionStorage.getItem('gastoree_last') || 'null'); } catch (e) {}
  if (!o) { location.hash = '#/'; return; }
  const body = `
  <div class="container">
    <div class="done">
      <div class="done-ic">${icons.check}</div>
      <h1>${t('orderPlaced')}</h1>
      <p class="muted">${t('orderPlacedSub')}</p>
      <div class="code">${esc(o.code)}</div>
      <div class="summary">
        ${(o.items || []).map((i) => `<div class="srow"><span>${esc(i.name)}${i.size ? ' — ' + esc(i.size) : ''} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}
        ${o.shipping ? `<div class="srow"><span>${t('shipping')}</span><span>${money(o.shipping)}</span></div>` : ''}
        <div class="srow total"><span>${t('total')}</span><span>${money(o.total)}</span></div>
      </div>
      <div class="stack">
        ${settings?.whatsapp ? `<a class="btn btn-red btn-block" href="${waLink(settings.whatsapp, orderText(o, settings))}" target="_blank" rel="noopener">${icons.wa} ${t('sendWhats')}</a>` : ''}
        <a class="btn btn-outline btn-block" href="#/">${t('backToShop')}</a>
      </div>
    </div>
  </div>`;
  shell({ settings, body, noFooter: true });
}

// ---------------- الحساب ----------------
export async function renderAccount(ctx, mode = 'auto') {
  const { settings } = ctx;
  const user = api.getUser();

  if (!user) {
    const isSignup = mode === 'signup';
    const body = `
    <div class="container">
      <div class="authcard">
        <h1>${isSignup ? t('signup') : t('login')}</h1>
        <p class="muted small">${getLang() === 'en' ? 'Sign in to track your orders.' : 'سجّل دخولك تتابع أوردراتك.'}</p>
        <form id="auth" class="form">
          ${isSignup ? `<div class="field"><label>${t('name')}</label><input class="inp" name="full_name" maxlength="80" required /></div>` : ''}
          <div class="field"><label>${t('email')}</label><input class="inp" name="email" type="email" autocomplete="username" maxlength="100" required /></div>
          <div class="field"><label>${t('password')}</label><input class="inp" name="password" type="password" autocomplete="current-password" maxlength="72" required /></div>
          <div class="ferr" id="err"></div>
          <button class="btn btn-red btn-block" type="submit">${isSignup ? t('signup') : t('login')}</button>
        </form>
        <p class="center small" style="margin-top:14px">
          ${isSignup ? `<a href="#/account">${t('login')}</a>` : `<a href="#/account/signup">${t('signup')}</a>`}
        </p>
        <hr class="hr" />
        <p class="center small"><a href="#/track">${t('trackOrder')} →</a></p>
      </div>
    </div>`;
    shell({ settings, body, noFooter: true });

    document.getElementById('auth').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target, err = document.getElementById('err');
      err.textContent = '';
      try {
        if (isSignup) await api.signUp(f.email.value.trim(), f.password.value, f.full_name.value.trim());
        else await api.signIn(f.email.value.trim(), f.password.value);
        toast(getLang() === 'en' ? 'Welcome ✓' : 'أهلًا بيك ✓');
        await ctx.reload(true);
        renderAccount(ctx);
      } catch (e2) { err.textContent = e2.message || 'خطأ'; }
    });
    return;
  }

  const orders = await api.myOrders().catch(() => []);
  const body = `
  <div class="container wrap">
    <div class="acct-head">
      <div>
        <h1 class="ptitle">${t('myOrders')}</h1>
        <p class="muted small">${esc(user.email || '')}</p>
      </div>
      <button class="btn btn-outline btn-sm" id="out">${t('logout')}</button>
    </div>
    ${orders.length ? orders.map((o) => orderCard(o)).join('') : `<div class="empty"><h2>${t('noOrders')}</h2><a class="btn btn-red" href="#/">${t('viewProducts')}</a></div>`}
    <p class="center small" style="margin-top:18px"><a href="#/track">${t('trackOrder')} →</a></p>
  </div>`;
  shell({ settings, body });

  document.getElementById('out').addEventListener('click', async () => {
    await api.signOut();
    await ctx.reload(true);
    location.hash = '#/';
  });
}

export function statusPill(status) {
  const map = { new: ['statusNew', 'p-new'], confirmed: ['statusConfirmed', 'p-mid'], shipped: ['statusShipped', 'p-mid'], done: ['statusDone', 'p-ok'], cancelled: ['statusCancelled', 'p-off'] };
  const [k, cls] = map[status] || ['statusNew', 'p-off'];
  return `<span class="pill ${cls}">${t(k)}</span>`;
}

export function orderCard(o) {
  return `
  <div class="ocard">
    <div class="ocard-top">
      <div><strong>${esc(o.code)}</strong><div class="muted small">${esc(fmtDate(o.created_at))}</div></div>
      ${statusPill(o.status)}
    </div>
    <div class="ocard-items">
      ${(o.items || []).map((i) => `<div class="srow"><span>${esc(i.name)}${i.size ? ' — ' + esc(i.size) : ''} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}
      <div class="srow total"><span>${t('total')}</span><span>${money(o.total)}</span></div>
    </div>
  </div>`;
}

export function renderTrack(ctx) {
  const { settings } = ctx;
  const body = `
  <div class="container">
    <div class="authcard">
      <h1>${t('trackOrder')}</h1>
      <p class="muted small">${t('trackSub')}</p>
      <form id="tr" class="form">
        <div class="field"><label>${t('orderCode')}</label><input class="inp" name="code" placeholder="GA-XXXXXX" maxlength="12" required /></div>
        <div class="field"><label>${t('phone')}</label><input class="inp" name="phone" maxlength="15" placeholder="01xxxxxxxxx" required /></div>
        <div class="ferr" id="err"></div>
        <button class="btn btn-red btn-block" type="submit">${t('track')}</button>
      </form>
      <div id="res"></div>
    </div>
  </div>`;
  shell({ settings, body, noFooter: true });
  document.getElementById('tr').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const res = document.getElementById('res');
    document.getElementById('err').textContent = '';
    res.innerHTML = '<p class="muted center">...</p>';
    try {
      const rows = await api.trackOrder(f.code.value.trim(), f.phone.value.trim());
      if (!rows || !rows.length) { res.innerHTML = ''; document.getElementById('err').textContent = getLang() === 'en' ? 'No order with this code and phone' : 'مفيش أوردر بالكود والرقم دول'; return; }
      res.innerHTML = rows.map((o) => `<div class="ocard" style="margin-top:12px"><div class="ocard-top"><div><strong>${esc(o.code)}</strong><div class="muted small">${esc(fmtDate(o.created_at))}</div></div>${statusPill(o.status)}</div><div class="ocard-items">${(o.items || []).map((i) => `<div class="srow"><span>${esc(i.name)}${i.size ? ' — ' + esc(i.size) : ''} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}<div class="srow total"><span>${t('total')}</span><span>${money(o.total)}</span></div></div></div>`).join('');
    } catch (e2) { res.innerHTML = ''; document.getElementById('err').textContent = e2.message; }
  });
}

export function renderInfo(ctx) {
  const { settings } = ctx;
  const s = settings || {};
  const phones = String(s.phone || '').split(/[,،]/).map((x) => x.trim()).filter(Boolean);
  const body = `
  <div class="container wrap">
    <h1 class="ptitle">${getLang() === 'en' ? 'Info & contact' : 'معلومات وتواصل'}</h1>
    <div class="infogrid">
      <div class="icard"><h3>${t('visit')}</h3><p>${esc(s.address || '')}</p><p>${esc(s.hours || '')}</p></div>
      <div class="icard"><h3>${t('contact')}</h3>${phones.map((p) => `<p><a href="tel:${esc(p)}" dir="ltr">${esc(p)}</a></p>`).join('')}
        ${s.whatsapp ? `<p><a href="${waLink(s.whatsapp, 'مرحبًا، عندي سؤال')}" target="_blank" rel="noopener">WhatsApp</a></p>` : ''}
        <p><a href="https://instagram.com/${esc(String(s.instagram || '').replace(/^@/, ''))}" target="_blank" rel="noopener">Instagram</a></p>
        <p><a href="https://tiktok.com/@${esc(String(s.tiktok || '').replace(/^@/, ''))}" target="_blank" rel="noopener">TikTok</a></p>
      </div>
      <div class="icard"><h3>${t('shippingTitle')}</h3><p>${t('shippingBody')}</p></div>
      <div class="icard"><h3>${t('returnsTitle')}</h3><p>${t('returnsBody')}</p></div>
    </div>
    <div class="posterbox">
      <img src="assets/poster-ga-storee.jpg" alt="${getLang() === 'en' ? 'GA Storee poster' : 'بوستر GA Storee'}" loading="lazy" />
    </div>
  </div>`;
  shell({ settings, body });
}
