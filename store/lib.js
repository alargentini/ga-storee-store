// أدوات مساعدة + الترجمة (عربي / إنجليزي)

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function money(n) {
  const num = Number(n || 0);
  return num.toLocaleString('en-US', { maximumFractionDigits: 0 }) + '\u00A0' + (getLang() === 'en' ? 'EGP' : 'ج.م');
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}

let toastTimer = null;
export function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------------- اللغة ----------------
const LANG_KEY = 'gastoree_lang';
let lang = (() => {
  try { return localStorage.getItem(LANG_KEY) || 'ar'; } catch (e) { return 'ar'; }
})();

export function getLang() { return lang; }

export function setLang(next) {
  lang = next === 'en' ? 'en' : 'ar';
  try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export const CATEGORIES = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'jackets', ar: 'جواكت', en: 'Jackets' },
  { id: 'hoodies', ar: 'هودي', en: 'Hoodies' },
  { id: 'tshirts', ar: 'تيشيرت', en: 'T-Shirts' },
  { id: 'sweatshirts', ar: 'سويت شيرت', en: 'Sweatshirts' },
  { id: 'pants', ar: 'بنطلون', en: 'Pants' },
  { id: 'shorts', ar: 'شورت', en: 'Shorts' },
];

let CATS_LIVE = null;
export function setCategories(list) {
  const base = [{ id: 'all', ar: 'الكل', en: 'All' }];
  const live = (Array.isArray(list) ? list : [])
    .filter((c) => c && c.id)
    .map((c) => ({ id: c.id, ar: c.name_ar || c.id, en: c.name_en || c.id }));
  CATS_LIVE = base.concat(live.length ? live : CATEGORIES.slice(1));
}
export function getCategories() { return CATS_LIVE || CATEGORIES; }

const DICT = {
  shop: ['المتجر', 'Shop'],
  newDrop: ['وصل حديثًا', 'New drop'],
  search: ['دور على حاجة...', 'Search...'],
  cart: ['السلة', 'Cart'],
  account: ['حسابي', 'Account'],
  login: ['دخول', 'Log in'],
  logout: ['خروج', 'Log out'],
  signup: ['حساب جديد', 'Sign up'],
  email: ['الإيميل', 'Email'],
  password: ['الباسورد', 'Password'],
  name: ['الاسم', 'Name'],
  phone: ['رقم الموبايل', 'Phone'],
  address: ['العنوان', 'Address'],
  notes: ['ملاحظات (اختياري)', 'Notes (optional)'],
  governorate: ['المحافظة', 'Governorate'],
  city: ['المحافظة', 'Governorate'],
  all: ['الكل', 'All'],
  filters: ['فلتر', 'Filter'],
  price: ['السعر', 'Price'],
  size: ['المقاس', 'Size'],
  color: ['اللون', 'Colour'],
  sort: ['ترتيب', 'Sort'],
  newest: ['الأحدث', 'Newest'],
  priceLow: ['الأرخص', 'Price: low to high'],
  priceHigh: ['الأغلى', 'Price: high to low'],
  clear: ['مسح الفلاتر', 'Clear filters'],
  results: ['نتيجة', 'results'],
  noResults: ['مفيش نتائج مطابقة', 'No matching products'],
  addToCart: ['أضف للسلة', 'Add to cart'],
  added: ['اتضاف للسلة ✓', 'Added to cart ✓'],
  chooseSize: ['اختار المقاس الأول', 'Choose a size first'],
  outOfStock: ['نفدت الكمية', 'Out of stock'],
  inStock: ['متاح للطلب', 'Available'],
  qty: ['الكمية', 'Quantity'],
  orderWhats: ['اطلب على واتساب', 'Order on WhatsApp'],
  viewProducts: ['اتفرج على المنتجات', 'Shop the collection'],
  emptyCart: ['السلة فاضية', 'Your cart is empty'],
  emptyCartSub: ['لسه مضفتش حاجة. اختار من الجديد.', 'Nothing here yet. Pick something from the new drop.'],
  continueShopping: ['كمّل تسوق', 'Continue shopping'],
  checkout: ['إتمام الطلب', 'Checkout'],
  subtotal: ['الإجمالي الفرعي', 'Subtotal'],
  shipping: ['الشحن', 'Shipping'],
  total: ['الإجمالي', 'Total'],
  remove: ['حذف', 'Remove'],
  orderDetails: ['بيانات الطلب', 'Delivery details'],
  orderDetailsSub: ['اكتب بياناتك وهنكلمك لتأكيد الطلب.', 'Enter your details and we will call to confirm.'],
  confirmOrder: ['تأكيد الطلب', 'Confirm order'],
  cod: ['الدفع عند الاستلام. مفيش دفع أونلاين.', 'Cash on delivery. No online payment.'],
  cardsSoon: ['الفيزا والمحافظ الإلكترونية قريبًا', 'Cards and e-wallets: coming soon'],
  orderPlaced: ['طلبك اتسجل ✓', 'Order placed ✓'],
  orderPlacedSub: ['هنكلمك لتأكيد الطلب.', 'We will call you to confirm.'],
  orderCode: ['كود الطلب', 'Order code'],
  sendWhats: ['ابعت الأوردر على واتساب', 'Send order on WhatsApp'],
  backToShop: ['رجوع للمتجر', 'Back to shop'],
  myOrders: ['أوردراتي', 'My orders'],
  trackOrder: ['تتبع أوردر', 'Track order'],
  trackSub: ['اكتب كود الطلب ورقم الموبايل', 'Enter your order code and phone'],
  track: ['تتبع', 'Track'],
  noOrders: ['مفيش أوردرات لسه', 'No orders yet'],
  status: ['الحالة', 'Status'],
  statusNew: ['جديد', 'New'],
  statusConfirmed: ['مؤكد', 'Confirmed'],
  statusShipped: ['اتشحن', 'Shipped'],
  statusDone: ['تم التسليم', 'Delivered'],
  statusCancelled: ['ملغي', 'Cancelled'],
  contact: ['تواصل', 'Contact'],
  hours: ['المواعيد', 'Hours'],
  returns: ['الاستبدال', 'Exchange'],
  returnsTitle: ['الاستبدال والاسترجاع', 'Exchange & returns'],
  returnsBody: ['لا يوجد استرجاع. الاستبدال متاح خلال أسبوع من استلام الأوردر، بشرط إن المنتج بحالته والأتيکت موجود.', 'No refunds. Exchange only within one week of receiving the order, with the item unworn and the tag attached.'],
  shippingTitle: ['الشحن', 'Shipping'],
  shippingBody: ['توصيل لكل محافظات مصر في ٣ إلى ٤ أيام. سعر الشحن بيختلف حسب المحافظة وبيتحسب في صفحة الطلب.', 'Delivery to all Egyptian governorates in 3 to 4 days. Shipping is calculated by governorate at checkout.'],
  visit: ['زورنا في المحل', 'Visit the shop'],
  rights: ['كل الحقوق محفوظة', 'All rights reserved'],
  admin: ['لوحة التحكم', 'Dashboard'],
  adminLogin: ['دخول لوحة التحكم', 'Dashboard login'],
  products: ['المنتجات', 'Products'],
  orders: ['الأوردرات', 'Orders'],
  settings: ['بيانات المحل', 'Shop details'],
  newProduct: ['+ منتج جديد', '+ New product'],
  categories: ['الأقسام', 'Categories'],
  newCategory: ['+ قسم جديد', '+ New category'],
  catEmpty: ['مفيش منتجات في القسم ده', 'No products in this category'],
  catHasProducts: ['القسم فيه منتجات — انقلها الأول', 'Category has products — move them first'],
  deleteCat: ['مسح القسم', 'Delete category'],
  catNameAr: ['الاسم بالعربي', 'Arabic name'],
  catNameEn: ['الاسم بالإنجليزي', 'English name'],
  save: ['حفظ', 'Save'],
  edit: ['تعديل', 'Edit'],
  save: ['حفظ', 'Save'],
  cancel: ['إلغاء', 'Cancel'],
  delete: ['حذف', 'Delete'],
  shown: ['معروض', 'Live'],
  hidden: ['مخفي', 'Hidden'],
  description: ['الوصف', 'Description'],
  images: ['الصور', 'Images'],
  pickImage: ['اختار صورة من الموبايل', 'Pick an image from your phone'],
  uploading: ['بنرفع الصورة...', 'Uploading...'],
  stock: ['الكمية المتاحة', 'Stock'],
  sizes: ['المقاسات', 'Sizes'],
  colors: ['الألوان', 'Colours'],
  category: ['القسم', 'Category'],
  comparePrice: ['السعر قبل الخصم', 'Compare-at price'],
  productName: ['اسم المنتج', 'Product name'],
  prev: ['السابق', 'Previous'],
  next: ['التالي', 'Next'],
  page: ['صفحة', 'Page'],
  updateStatus: ['تحديث الحالة', 'Update status'],
  whatsapp: ['واتساب', 'WhatsApp'],
  call: ['اتصال', 'Call'],
  noWhats: ['ضيف رقم واتساب المحل من «بيانات المحل» عشان الأوردرات توصلك على واتساب.', 'Add the shop WhatsApp number in Shop details so orders reach you on WhatsApp.'],
  deliveryFee: ['سعر التوصيل', 'Delivery fee'],
  zones: ['الشحن', 'Shipping'],
  videos: ['الفيديوهات', 'Videos'],
  newVideo: ['+ فيديو جديد', '+ New video'],
  videoLink: ['لينك الفيديو (تيك توك أو إنستجرام)', 'Video link (TikTok or Instagram)'],
  videoFile: ['ملف الفيديو (اختياري)', 'Video file (optional)'],
  poster: ['صورة الغلاف', 'Poster image'],
  caption: ['الكابشن', 'Caption'],
  moveUp: ['فوق', 'Up'],
  moveDown: ['تحت', 'Down'],
  openPost: ['افتح البوست', 'Open post'],
  videosHint: ['حط لينك الفيديو من تيك توك أو إنستجرام. الفيديو بيظهر في الرئيسية، والضغط عليه بيفتح البوست الأصلي في تاب جديد.', 'Paste a TikTok or Instagram video link. It shows on the home page, and tapping it opens the real post in a new tab.'],
  videosEmpty: ['مفيش فيديوهات لسه. ضيف أول فيديو بلينك تيك توك أو إنستجرام.', 'No videos yet. Add one with a TikTok or Instagram link.'],
  tt: ['تيك توك', 'TikTok'],
  ig: ['إنستجرام', 'Instagram'],
  watchTT: ['شوفه على تيك توك', 'Watch on TikTok'],
  watchIG: ['شوفه على إنستجرام', 'Watch on Instagram'],
  linkBad: ['اللينك لازم يكون من تيك توك أو إنستجرام ويبدأ بـ https://', 'The link must be a TikTok or Instagram link starting with https://'],
};

export function t(key) {
  const row = DICT[key];
  if (!row) return key;
  return lang === 'en' ? row[1] : row[0];
}

export function catName(id) {
  const c = getCategories().find((x) => x.id === id);
  if (!c) return id;
  return lang === 'en' ? c.en : c.ar;
}

export function pName(p) {
  return lang === 'en' && p.name_en ? p.name_en : p.name;
}
export function pDesc(p) {
  return lang === 'en' && p.description_en ? p.description_en : (p.description || '');
}

// ---------------- السلة ----------------
const CART_KEY = 'gastoree_cart_v2';

export function getCart() {
  try {
    const arr = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}
export function saveCart(items) {
  try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch (e) {}
  updateCartBadge();
}
export function addToCart(id, size, qty = 1) {
  const cart = getCart();
  const f = cart.find((i) => i.id === id && i.size === size);
  if (f) f.qty += qty; else cart.push({ id, size, qty });
  saveCart(cart);
}
export function setQty(id, size, qty) {
  const cart = getCart();
  const f = cart.find((i) => i.id === id && i.size === size);
  if (!f) return;
  f.qty = qty;
  saveCart(cart.filter((i) => i.qty > 0));
}
export function removeFromCart(id, size) {
  saveCart(getCart().filter((i) => !(i.id === id && i.size === size)));
}
export function cartCount() {
  return getCart().reduce((s, i) => s + Number(i.qty || 0), 0);
}
export function updateCartBadge() {
  const b = $('#cart-badge');
  if (!b) return;
  const n = cartCount();
  b.textContent = n;
  b.style.display = n > 0 ? 'grid' : 'none';
}

// ---------------- واتساب ----------------
const THEME_KEY = 'gastoree_theme';

export function getTheme() {
  try { return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'; } catch (e) { return 'dark'; }
}

export function setTheme(v) {
  const th = v === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', th);
  try { localStorage.setItem(THEME_KEY, th); } catch (e) {}
  const b = document.getElementById('theme-btn');
  if (b) {
    const en = getLang() === 'en';
    b.setAttribute('aria-label', th === 'dark' ? (en ? 'Light colours' : 'الوضع الفاتح') : (en ? 'Dark colours' : 'الوضع الغامق'));
    b.setAttribute('title', b.getAttribute('aria-label'));
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', th === 'light' ? '#ffffff' : '#0a0a0b');
  return th;
}

export function waLink(phone, text) {
  const clean = String(phone || '').replace(/[^0-9]/g, '');
  const num = clean.startsWith('0') ? '20' + clean.slice(1) : clean;
  return `https://wa.me/${num}?text=${encodeURIComponent(text || '')}`;
}

export function orderText(order, settings) {
  const L = [];
  L.push(`طلب جديد من ${settings?.shop_name || 'GA STOREE'}`);
  L.push(`كود الطلب: ${order.code}`);
  L.push(`الاسم: ${order.customer_name}`);
  L.push(`الموبايل: ${order.phone}`);
  if (order.governorate) L.push(`المحافظة: ${order.governorate}`);
  if (order.address) L.push(`العنوان: ${order.address}`);
  if (order.notes) L.push(`ملاحظات: ${order.notes}`);
  L.push('');
  (order.items || []).forEach((i) => L.push(`• ${i.name}${i.size ? ' - ' + i.size : ''} × ${i.qty}`));
  L.push('');
  if (order.shipping) L.push(`الشحن: ${order.shipping} ج.م`);
  L.push(`الإجمالي: ${order.total} ج.م`);
  return L.join('\n');
}

// روابط اتأكدنا منها من أكواد QR اللي على بوستر المحل
export const SOCIAL = {
  instagram: 'https://www.instagram.com/ga_storee1',
  tiktok1: 'https://www.tiktok.com/@ga_storee1',
  tiktok2: 'https://www.tiktok.com/@ga.storee1',
  location: 'https://maps.app.goo.gl/t924aqqAdVVTLKk97?g_st=ic',
};

export function videoPlatform(url = '') {
  const u = String(url).toLowerCase();
  if (u.includes('tiktok.com')) return 'tiktok';
  if (u.includes('instagram.com')) return 'instagram';
  return '';
}

// TikTok publishes a public oEmbed endpoint (CORS open) that gives us the
// thumbnail and title, so the owner can paste a link and skip the poster.
export async function videoOembed(url = '') {
  if (videoPlatform(url) !== 'tiktok') return null;
  try {
    const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url));
    if (!r.ok) return null;
    const j = await r.json();
    return { poster: j.thumbnail_url || '', title: j.title || '' };
  } catch (_) { return null; }
}

// ---------- reveal on scroll ----------
let _io = null;
function _reduced() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}

// Adds a gentle, staggered fade-up to the nodes as they scroll in.
// The class is only ever added from JS, so if this never runs the content
// is simply visible. Transform + opacity only: no layout shift.
export function applyReveal(nodes, { step = 70, max = 280 } = {}) {
  const list = Array.from(nodes || []).filter(Boolean);
  if (!list.length || _reduced() || !('IntersectionObserver' in window)) return;
  if (!_io) {
    _io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        _io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
  }
  const rows = new Map();
  list.forEach((el) => {
    const key = (el.parentElement ? el.parentElement.className : '') + '|' + Math.round(el.offsetTop / 8);
    const n = rows.get(key) || 0;
    rows.set(key, n + 1);
    el.classList.add('rv');
    el.style.transitionDelay = Math.min(n * step, max) + 'ms';
    _io.observe(el);
  });
  // safety net: never leave content hidden if the observer stays quiet
  setTimeout(() => {
    list.forEach((el) => { if (!el.classList.contains('is-in')) el.classList.add('is-in'); });
  }, 2600);
}

export function pauseOffscreen(nodes) {
  const list = Array.from(nodes || []).filter(Boolean);
  if (!list.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => e.target.classList.toggle('is-paused', !e.isIntersecting));
  }, { threshold: 0 });
  list.forEach((el) => io.observe(el));
}

export const icons = {
  tiktok: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 5.8a5.6 5.6 0 0 1-1.1-3.3h-3v11.9a2.4 2.4 0 1 1-1.7-2.3V9a5.4 5.4 0 1 0 4.7 5.4V8.9a8.3 8.3 0 0 0 4.2 1.2V7.2a5.1 5.1 0 0 1-3.1-1.4Z"/></svg>',
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6.5" width="19" height="11" rx="2.2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 10v4M18 10v4"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></svg>',
  ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none"/></svg>',
  cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm5.8 14.13c-.25.69-1.44 1.32-1.98 1.36-.54.05-1.05.24-3.53-.74-2.98-1.18-4.86-4.25-5.01-4.45-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.79-.37s.4 0 .57.01c.18.01.42-.07.66.5.25.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.36 1.46.3.15.47.13.65-.08.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.71.81 2 .96.3.15.5.22.57.35.07.12.07.71-.18 1.4Z"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
};
