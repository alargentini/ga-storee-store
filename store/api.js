// Supabase (REST / Auth / Storage) — من غير مكتبات خارجية

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=9';

const REST = `${SUPABASE_URL}/rest/v1`;
const AUTH = `${SUPABASE_URL}/auth/v1`;
const STORAGE = `${SUPABASE_URL}/storage/v1`;
const SESSION_KEY = 'gastoree_session';

let session = load();
function load() {
  try { const r = sessionStorage.getItem(SESSION_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; }
}
function save(s) {
  session = s;
  try { if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); else sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
}
// صورة غلاف تلقائية لأي لينك تيك توك/إنستجرام (عن طريق دالة Supabase)
export async function fetchThumb(url) {
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/thumb`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      body: JSON.stringify({ url }),
    });
    if (!r.ok) return '';
    const j = await r.json();
    return j && j.stored && j.image ? j.image : '';
  } catch (e) { return ''; }
}

export const getSession = () => session;
export const getUser = () => session?.user || null;

async function req(url, { method = 'GET', body, token, headers = {}, prefer, isJson = true } = {}) {
  const h = { apikey: SUPABASE_ANON_KEY, ...headers };
  const tk = token !== undefined ? token : session?.access_token;
  if (tk) h.Authorization = `Bearer ${tk}`;
  else h.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  if (isJson && body !== undefined) h['Content-Type'] = 'application/json';
  if (prefer) h.Prefer = prefer;
  const res = await fetch(url.startsWith('http') ? url : `${REST}${url}`, {
    method, headers: h,
    body: body === undefined ? undefined : (body instanceof Blob ? body : JSON.stringify(body)),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) {
    const err = new Error((data && (data.message || data.error_description || data.msg || data.error)) || `HTTP ${res.status}`);
    err.status = res.status; err.data = data;
    throw err;
  }
  return data;
}

async function refresh() {
  if (!session?.refresh_token) throw new Error('انتهت الجلسة');
  const res = await fetch(`${AUTH}/token?grant_type=refresh_token`, {
    method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { save(null); throw new Error('انتهت الجلسة'); }
  save({ access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Date.now() + (data.expires_in || 3600) * 1000, user: data.user || session.user });
}

async function authed(fn) {
  if (!session) throw new Error('لازم تسجل دخول');
  if (session.expires_at && Date.now() > session.expires_at - 30000) await refresh();
  try { return await fn(); }
  catch (e) { if (e.status === 401) { await refresh(); return await fn(); } throw e; }
}

// ---------- auth ----------
function storeAuth(data) {
  save({ access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Date.now() + (data.expires_in || 3600) * 1000, user: data.user });
  return data.user;
}

export async function signIn(email, password) {
  const res = await fetch(`${AUTH}/token?grant_type=password`, {
    method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || 'الإيميل أو الباسورد غلط');
  return storeAuth(data);
}

export async function signUp(email, password, fullName) {
  const res = await fetch(`${AUTH}/signup`, {
    method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, data: { full_name: fullName } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || 'مش عارفين نعمل الحساب');
  if (data.access_token) return storeAuth(data);
  // لو تأكيد الإيميل مفعّل: بنسجل دخول بعد كده
  return signIn(email, password);
}

export async function signOut() {
  try {
    await fetch(`${AUTH}/logout`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${session?.access_token}` } });
  } catch (e) {}
  save(null);
}

// ---------- products ----------
const P = 'id,name,name_en,description,description_en,category,price,compare_price,sizes,colors,stock,image_urls,active,is_placeholder,sort_order,created_at';

export async function listProducts({ includeInactive = false, limit = 60, offset = 0, search = '', category = 'all', sort = 'new' } = {}) {
  const q = [`select=${P}`, `limit=${limit}`, `offset=${offset}`];
  if (category && category !== 'all') q.push(`category=eq.${encodeURIComponent(category)}`);
  if (search) q.push(`or=(name.ilike.*${encodeURIComponent(search)}*,name_en.ilike.*${encodeURIComponent(search)}*)`);
  if (sort === 'price_asc') q.push('order=price.asc');
  else if (sort === 'price_desc') q.push('order=price.desc');
  else q.push('order=sort_order.asc,created_at.desc');
  const run = () => req(`/products?${q.join('&')}`);
  return includeInactive ? authed(run) : run();
}

export async function countProducts({ includeInactive = false } = {}) {
  const run = () => req('/products?select=id', { headers: { Prefer: 'count=exact' }, prefer: 'count=exact' }).then(() => 0);
  return run();
}

export async function saveProduct(p) {
  return authed(async () => {
    const payload = {
      name: p.name,
      name_en: p.name_en || '',
      description: p.description || '',
      description_en: p.description_en || '',
      category: p.category || 'jackets',
      price: Number(p.price) || 0,
      compare_price: p.compare_price ? Number(p.compare_price) : null,
      sizes: p.sizes || [],
      colors: p.colors || [],
      stock: p.stock === '' || p.stock === null || p.stock === undefined ? null : Number(p.stock),
      image_urls: p.image_urls || [],
      active: p.active !== false,
      is_placeholder: !!p.is_placeholder,
      sort_order: Number(p.sort_order) || 100,
    };
    if (p.id) {
      const out = await req(`/products?id=eq.${p.id}`, { method: 'PATCH', body: payload, prefer: 'return=representation' });
      return out?.[0];
    }
    const out = await req('/products', { method: 'POST', body: payload, prefer: 'return=representation' });
    return out?.[0];
  });
}

export async function deleteProduct(id) {
  return authed(() => req(`/products?id=eq.${id}`, { method: 'DELETE' }));
}

// ---------- categories ----------
const CAT = 'id,name_ar,name_en,sort_order';

export async function listCategories() {
  return req(`/categories?select=${CAT}&order=sort_order.asc`);
}

export async function saveCategory(c) {
  return authed(async () => {
    const body = {
      name_ar: (c.name_ar || '').trim(),
      name_en: (c.name_en || '').trim(),
      sort_order: Number(c.sort_order) || 100,
    };
    if (!body.name_ar || !body.name_en) throw new Error('اكتب اسم القسم بالعربي والإنجليزي');
    if (c.id) {
      const out = await req(`/categories?id=eq.${encodeURIComponent(c.id)}`, { method: 'PATCH', body, prefer: 'return=representation' });
      return out?.[0];
    }
    const slug = body.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || ('cat-' + Date.now().toString(36));
    const out = await req('/categories', { method: 'POST', body: { id: slug, ...body }, prefer: 'return=representation' });
    return out?.[0];
  });
}

export async function deleteCategory(id) {
  return authed(() => req(`/categories?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }));
}

// ---------- settings ----------
export const SETTINGS_DEFAULT = {
  id: 1, shop_name: 'GA STOREE', tagline: 'ملابس رجالي — السويس',
  phone: '', whatsapp: '', address: '', hours: '', instagram: 'ga_storee1', tiktok: 'ga_storee1',
  delivery_fee: 0, announcement: '', announcement_en: '',
};

export async function getSettings() {
  const rows = await req('/shop_settings?select=*&id=eq.1');
  return rows && rows[0] ? { ...SETTINGS_DEFAULT, ...rows[0] } : { ...SETTINGS_DEFAULT };
}

export async function saveSettings(patch) {
  return authed(async () => {
    const body = {
      id: 1,
      shop_name: patch.shop_name || '',
      tagline: patch.tagline || '',
      phone: patch.phone || '',
      whatsapp: patch.whatsapp || '',
      address: patch.address || '',
      hours: patch.hours || '',
      instagram: patch.instagram || '',
      tiktok: patch.tiktok || '',
      delivery_fee: Number(patch.delivery_fee) || 0,
      announcement: patch.announcement || '',
      announcement_en: patch.announcement_en || '',
      updated_at: new Date().toISOString(),
    };
    const out = await req('/shop_settings?on_conflict=id', { method: 'POST', body, prefer: 'resolution=merge-duplicates,return=representation' });
    return out?.[0];
  });
}

// ---------- shipping ----------
export async function listZones() {
  return req('/shipping_zones?select=*&order=sort_order.asc');
}
export async function saveZone(z) {
  return authed(() => req(`/shipping_zones?id=eq.${z.id}`, { method: 'PATCH', body: { price: Number(z.price) || 0, active: z.active !== false }, prefer: 'return=representation' }));
}

// ---------- orders ----------
export async function createOrder(order) {
  return req('/orders', { method: 'POST', body: order, prefer: 'return=minimal' });
}
export async function listOrders({ limit = 30, offset = 0 } = {}) {
  return authed(() => req(`/orders?select=*&order=created_at.desc&limit=${limit}&offset=${offset}`));
}
export async function myOrders() {
  return authed(() => req('/orders?select=*&order=created_at.desc&limit=50'));
}
export async function updateOrder(id, patch) {
  return authed(() => req(`/orders?id=eq.${id}`, { method: 'PATCH', body: patch, prefer: 'return=representation' }));
}
export async function deleteOrder(id) {
  return authed(() => req(`/orders?id=eq.${id}`, { method: 'DELETE' }));
}
export async function trackOrder(code, phone) {
  return req('/rpc/track_order', { method: 'POST', body: { p_code: code, p_phone: phone } });
}

// ---------- videos ----------
const V = 'id,title_ar,title_en,caption_ar,caption_en,instagram_url,video_url,poster_url,sort_order,is_active,created_at';

export async function listVideos({ includeInactive = false, limit = 40 } = {}) {
  const q = [`select=${V}`, 'order=sort_order.asc,created_at.asc', `limit=${limit}`];
  if (!includeInactive) q.push('is_active=eq.true');
  const run = () => req(`/videos?${q.join('&')}`);
  return includeInactive ? authed(run) : run();
}

export async function saveVideo(v) {
  return authed(async () => {
    const payload = {
      title_ar: v.title_ar || '',
      title_en: v.title_en || '',
      caption_ar: v.caption_ar || '',
      caption_en: v.caption_en || '',
      instagram_url: v.instagram_url || '',
      video_url: v.video_url || '',
      poster_url: v.poster_url || '',
      sort_order: Number(v.sort_order) || 100,
      is_active: v.is_active !== false,
    };
    if (v.id) {
      const out = await req(`/videos?id=eq.${v.id}`, { method: 'PATCH', body: payload, prefer: 'return=representation' });
      return out?.[0];
    }
    const out = await req('/videos', { method: 'POST', body: payload, prefer: 'return=representation' });
    return out?.[0];
  });
}

export async function deleteVideo(id) {
  return authed(() => req(`/videos?id=eq.${id}`, { method: 'DELETE' }));
}

export async function reorderVideos(rows) {
  return authed(async () => {
    for (let i = 0; i < rows.length; i++) {
      await req(`/videos?id=eq.${rows[i].id}`, { method: 'PATCH', body: { sort_order: (i + 1) * 10 }, prefer: 'return=minimal' });
    }
  });
}

// ---------- images ----------
const BUCKET = 'product-images';
export async function uploadImage(file) {
  return uploadMedia(file, 'products');
}

export async function uploadMedia(file, folder = 'media') {
  return authed(async () => {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const res = await fetch(`${STORAGE}/object/${BUCKET}/${path}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${session.access_token}`, 'Content-Type': file.type || 'image/jpeg', 'x-upsert': 'true' },
      body: file,
    });
    if (!res.ok) throw new Error('فشل رفع الملف: ' + (await res.text()).slice(0, 100));
    return `${STORAGE}/object/public/${BUCKET}/${path}`;
  });
}

// ---------- زيارات المتجر ----------
// تاريخ اليوم بالتوقيت المحلي للجهاز (مش UTC) — عشان الإحصائيات تطلع صح بعد نص الليل
export function localDay(d = new Date()) {
  const x = (d instanceof Date) ? d : new Date(d);
  if (isNaN(x)) return '';
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

export async function bumpVisit(day = localDay()) {
  try { await req('/rpc/bump_visit', { method: 'POST', body: { p_day: day } }); return true; } catch (e) { return false; }
}

export async function visitDays(days = 7) {
  const from = localDay(new Date(Date.now() - days * 864e5));
  return req(`/visits?select=day,hits&day=gte.${from}&order=day.desc`);
}

// ---------- إشعارات الأوردرات ----------
export async function listAlerts(limit = 20) {
  return authed(() => req(`/alerts?select=*&order=created_at.desc&limit=${limit}`));
}
export async function markAlertsRead(ids) {
  if (!ids || !ids.length) return true;
  return authed(() => req(`/alerts?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { read_at: new Date().toISOString() }, prefer: 'return=minimal' }));
}
export async function getNotifyCfg() {
  return authed(async () => {
    const rows = await req('/notify_cfg?select=*&id=eq.1');
    return rows && rows[0] ? rows[0] : { id: 1, email: '' };
  });
}
export async function saveNotifyEmail(email) {
  return authed(() => req('/notify_cfg?on_conflict=id', {
    method: 'POST',
    body: { id: 1, email: email || '', updated_at: new Date().toISOString() },
    prefer: 'resolution=merge-duplicates,return=representation',
  }));
}
