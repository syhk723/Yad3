// ═══════════════════════════════════════════════════════
//  יד3 — db.js  |  Shared Library
//  Works 100% offline with localStorage
//  Replace API_URL with Railway URL when ready
// ═══════════════════════════════════════════════════════

const YAD3 = {

  API_URL: '', // ← הכנס כאן את ה-Railway URL כשמוכן: 'https://YOUR.railway.app/api'

  // ══ STORAGE HELPERS ══
  _get(key) { try { return JSON.parse(localStorage.getItem('yad3_' + key)) || null; } catch { return null; } },
  _set(key, val) { localStorage.setItem('yad3_' + key, JSON.stringify(val)); },
  _id() { return Date.now() + Math.random().toString(36).slice(2); },

  // ══ AUTH ══
  getUser() { return this._get('user'); },
  getToken() { return this._get('token'); },
  isLoggedIn() { return !!this.getUser(); },

  login(name, email) {
    const user = { id: this._id(), name, email, avatar: name[0].toUpperCase(), since: new Date().getFullYear() };
    this._set('user', user);
    this._set('token', 'local_' + this._id());
    return user;
  },

  logout() {
    localStorage.removeItem('yad3_user');
    localStorage.removeItem('yad3_token');
    window.location.href = 'index.html';
  },

  // ══ LISTINGS ══
  getListings(filters = {}) {
    let listings = this._get('listings') || this._seedListings();
    if (filters.category) listings = listings.filter(l => l.category === filters.category);
    if (filters.city) listings = listings.filter(l => l.city?.includes(filters.city));
    if (filters.search) {
      const q = filters.search.toLowerCase();
      listings = listings.filter(l => l.title.toLowerCase().includes(q) || l.description?.toLowerCase().includes(q));
    }
    if (filters.minPrice) listings = listings.filter(l => l.price >= +filters.minPrice);
    if (filters.maxPrice) listings = listings.filter(l => l.price <= +filters.maxPrice);
    return listings.sort((a, b) => b.createdAt - a.createdAt);
  },

  getListing(id) {
    const listings = this._get('listings') || [];
    return listings.find(l => l.id === id) || null;
  },

  saveListing(data) {
    const listings = this._get('listings') || [];
    const listing = {
      id: this._id(),
      ...data,
      userId: this.getUser()?.id,
      sellerName: this.getUser()?.name,
      views: 0,
      saves: 0,
      status: 'active',
      createdAt: Date.now(),
    };
    listings.unshift(listing);
    this._set('listings', listings);
    return listing;
  },

  deleteListing(id) {
    const listings = (this._get('listings') || []).filter(l => l.id !== id);
    this._set('listings', listings);
  },

  incrementViews(id) {
    const listings = this._get('listings') || [];
    const l = listings.find(l => l.id === id);
    if (l) { l.views = (l.views || 0) + 1; this._set('listings', listings); }
  },

  // ══ FAVORITES ══
  getFavorites() { return this._get('favorites') || []; },

  toggleFavorite(listingId) {
    const favs = this.getFavorites();
    const idx = favs.indexOf(listingId);
    if (idx >= 0) { favs.splice(idx, 1); } else { favs.push(listingId); }
    this._set('favorites', favs);
    return idx < 0; // true = added
  },

  isFavorite(listingId) { return this.getFavorites().includes(listingId); },

  // ══ MESSAGES ══
  getMessages() {
    return (this._get('messages') || []).filter(m => m.receiverId === this.getUser()?.id);
  },

  sendMessage(listingId, receiverId, content) {
    const msgs = this._get('messages') || [];
    const msg = {
      id: this._id(), listingId, receiverId,
      senderId: this.getUser()?.id,
      senderName: this.getUser()?.name,
      content, read: false, createdAt: Date.now()
    };
    msgs.push(msg);
    this._set('messages', msgs);
    return msg;
  },

  markRead(msgId) {
    const msgs = this._get('messages') || [];
    const m = msgs.find(m => m.id === msgId);
    if (m) { m.read = true; this._set('messages', msgs); }
  },

  getUnreadCount() { return this.getMessages().filter(m => !m.read).length; },

  // ══ SAVED SEARCHES ══
  getSavedSearches() { return this._get('savedSearches') || []; },

  saveSearch(name, filters) {
    const searches = this.getSavedSearches();
    searches.push({ id: this._id(), name, filters, newCount: 0, createdAt: Date.now() });
    this._set('savedSearches', searches);
  },

  // ══ UTILS ══
  formatPrice(price, type) {
    if (!price || price === 0) return 'חינם';
    if (type === 'monthly') return '₪' + parseInt(price).toLocaleString('he-IL') + '/חו\'';
    return '₪' + parseInt(price).toLocaleString('he-IL');
  },

  timeAgo(ts) {
    const diff = Date.now() - ts;
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'עכשיו';
    if (m < 60) return `לפני ${m} דקות`;
    const h = Math.floor(m / 60);
    if (h < 24) return `לפני ${h} שעות`;
    const d = Math.floor(h / 24);
    if (d < 7) return `לפני ${d} ימים`;
    return new Date(ts).toLocaleDateString('he-IL');
  },

  showToast(msg, type = 'success') {
    let toast = document.getElementById('yad3-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'yad3-toast';
      toast.style.cssText = `position:fixed;bottom:24px;right:24px;z-index:9999;padding:13px 20px;border-radius:12px;font-size:14px;font-weight:700;font-family:'Heebo',sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:all .3s cubic-bezier(.4,0,.2,1);transform:translateY(60px);opacity:0;display:flex;align-items:center;gap:8px;max-width:320px;direction:rtl;`;
      document.body.appendChild(toast);
    }
    toast.style.background = type === 'error' ? '#dc2626' : type === 'warning' ? '#f59e0b' : '#0f1117';
    toast.style.color = '#fff';
    toast.textContent = msg;
    toast.style.transform = 'translateY(0)';
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.transform = 'translateY(60px)'; toast.style.opacity = '0'; }, 3000);
  },

  // ══ HEADER HELPER ══
  renderHeader(activePage = '') {
    const user = this.getUser();
    const unread = this.getUnreadCount();
    return `
      <header style="background:#fff;border-bottom:1px solid #e5e7eb;padding:0 24px;height:62px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:200;box-shadow:0 2px 10px rgba(0,0,0,.06);">
        <a href="index.html" style="font-size:28px;font-weight:900;color:#e8202a;letter-spacing:-1.5px;text-decoration:none;font-family:'Heebo',sans-serif;">יד<span style="color:#0f1117">3</span></a>
        <div style="flex:1;max-width:500px;margin:0 20px;display:flex;border:2px solid #e5e7eb;border-radius:11px;overflow:hidden;transition:border-color .2s;" onfocusin="this.style.borderColor='#e8202a'" onfocusout="this.style.borderColor='#e5e7eb'">
          <input id="hSearch" type="text" placeholder="חפש דירות, רכבים, עבודה..." style="flex:1;border:none;outline:none;padding:9px 14px;font-size:14px;font-family:'Heebo',sans-serif;background:transparent;color:#0f1117;" onkeydown="if(event.key==='Enter')window.location.href='search.html?q='+encodeURIComponent(this.value)"/>
          <button onclick="window.location.href='search.html?q='+encodeURIComponent(document.getElementById('hSearch').value)" style="background:#e8202a;color:#fff;border:none;padding:0 18px;font-size:14px;font-weight:700;cursor:pointer;font-family:'Heebo',sans-serif;">🔍</button>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${unread > 0 ? `<a href="profile.html" style="position:relative;width:38px;height:38px;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:18px;text-decoration:none;"><span>🔔</span><span style="position:absolute;top:-4px;right:-4px;background:#e8202a;color:#fff;font-size:10px;font-weight:800;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #fff;">${unread}</span></a>` : ''}
          ${user
            ? `<a href="profile.html" style="display:flex;align-items:center;gap:8px;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:10px;padding:6px 14px;text-decoration:none;font-family:'Heebo',sans-serif;font-size:13px;font-weight:700;color:#0f1117;transition:all .2s;" onmouseover="this.style.borderColor='#e8202a'" onmouseout="this.style.borderColor='#e5e7eb'"><span style="width:28px;height:28px;background:linear-gradient(135deg,#e8202a,#ff6b35);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:800;">${user.avatar}</span>${user.name.split(' ')[0]}</a>`
            : `<a href="login.html" style="background:transparent;color:#0f1117;border:2px solid #e5e7eb;padding:8px 16px;border-radius:10px;font-size:13px;font-weight:700;text-decoration:none;font-family:'Heebo',sans-serif;transition:all .2s;" onmouseover="this.style.borderColor='#e8202a';this.style.color='#e8202a'" onmouseout="this.style.borderColor='#e5e7eb';this.style.color='#0f1117'">כניסה</a>`
          }
          <a href="post-listing.html" style="background:#e8202a;color:#fff;border:none;padding:9px 20px;border-radius:10px;font-size:14px;font-weight:800;text-decoration:none;font-family:'Heebo',sans-serif;box-shadow:0 4px 14px rgba(232,32,42,.3);transition:all .2s;" onmouseover="this.style.background='#c41920'" onmouseout="this.style.background='#e8202a'">＋ פרסם מודעה</a>
        </div>
      </header>`;
  },

  // ══ SEED DATA ══
  _seedListings() {
    const listings = [
      { id: 'seed1', category: 'נדל"ן', title: 'דירת 4 חדרים מרווחת עם מרפסת שמש', description: 'דירה מרהיבה בלב תל אביב! קומה גבוהה עם נוף פתוח, שמש מצוינת ומרפסת גדולה. כוללת סלון גדול, מטבח מאובייד, 3 חדרי שינה + חדר עבודה, 2 מקלחות ואחסון מרתפי. שיפוץ מלא לפני שנתיים.', price: 2450000, city: 'תל אביב', neighborhood: 'הצפון הישן', emoji: '🏢', badge: 'hot', rooms: 4, sqm: 110, floor: 8, parking: true, balcony: true, sellerName: 'דוד כהן', sellerPhone: '050-111-2222', views: 1243, saves: 87, createdAt: Date.now() - 7200000 },
      { id: 'seed2', category: 'נדל"ן', title: 'דירה מחודשת — שכונת הצפון', description: 'דירה מטופחת ומחודשת לגמרי. ריצוף חדש, מטבח חדש, מיזוג בכל החדרים. בניין מטופח עם מעלית.', price: 1980000, city: 'תל אביב', neighborhood: 'הצפון הישן', emoji: '🏠', badge: 'new', rooms: 4, sqm: 95, floor: 3, parking: false, balcony: true, sellerName: 'יעל לוי', sellerPhone: '052-333-4444', views: 432, saves: 41, createdAt: Date.now() - 3600000 },
      { id: 'seed3', category: 'רכבים', title: 'טויוטה קורולה 2021 — יד ראשונה', description: 'רכב במצב מושלם. יד ראשונה מאדם פרטי. שירות מלא בטויוטה. צבע לבן מטאלי. חישוקי סגסוגת.', price: 78500, city: 'תל אביב', emoji: '🚗', badge: 'verified', year: 2021, km: 38000, gear: 'אוטומטי', fuel: 'בנזין', sellerName: 'משה ישראלי', sellerPhone: '054-555-6666', views: 892, saves: 56, createdAt: Date.now() - 18000000 },
      { id: 'seed4', category: 'דרושים', title: 'מפתח Full-Stack — סטארטאפ FinTech', description: 'אנחנו מחפשים מפתח Full-Stack מנוסה לצוות הפיתוח שלנו. Stack: React, Node.js, PostgreSQL. עבודה היברידית, אופציות, סביבה צעירה ודינמית.', price: 40000, priceType: 'monthly', city: 'תל אביב', emoji: '💼', badge: 'premium', jobType: 'משרה מלאה', sellerName: 'HR TeamTech', sellerPhone: '03-777-8888', views: 634, saves: 29, createdAt: Date.now() - 86400000 },
      { id: 'seed5', category: 'יד שנייה', title: 'ספה פינתית מעור איטלקי — כמו חדשה', description: 'ספה פינתית יוקרתית מעור איטלקי אמיתי. צבע חום עשיר. נרכשה לפני שנתיים, מצב מצוין. מוכרת בגלל מעבר דירה.', price: 1200, city: 'חיפה', emoji: '🛋️', sellerName: 'רחל כהן', sellerPhone: '050-999-0000', views: 231, saves: 14, createdAt: Date.now() - 10800000 },
      { id: 'seed6', category: 'נדל"ן', title: 'סטודיו מושלם ליד הים — נתניה', description: 'סטודיו מעוצב עם פינישים יוקרתיים. נוף חלקי לים. רחוק 5 דקות הליכה מהחוף. מתאים לזוג או יחיד.', price: 6800, priceType: 'monthly', city: 'נתניה', emoji: '🏖️', badge: 'new', sqm: 42, floor: 4, sellerName: 'אבי מזרחי', sellerPhone: '058-111-2222', views: 567, saves: 45, createdAt: Date.now() - 1800000 },
      { id: 'seed7', category: 'רכבים', title: 'טסלה מודל 3 2023 — חשמלי', description: 'טסלה מודל 3 Long Range. טעינה מהירה, טווח 580 ק"מ. אוטופיילוט מלא. כולל וול בוקס לבית.', price: 149000, city: 'רמת גן', emoji: '⚡', badge: 'premium', year: 2023, km: 12000, gear: 'אוטומטי', fuel: 'חשמלי', sellerName: 'גיל פרץ', sellerPhone: '052-444-5555', views: 1102, saves: 93, createdAt: Date.now() - 43200000 },
      { id: 'seed8', category: 'בעלי חיים', title: 'גורי לברדור חמוד — מחוסנים', description: 'גורי לברדור זהוב בני 8 שבועות. מחוסנים, מגורלים ועם תעודת בריאות. גידול ביתי עם הרבה אהבה.', price: 0, city: 'ירושלים', emoji: '🐕', sellerName: 'משפחת לוי', sellerPhone: '054-666-7777', views: 445, saves: 67, createdAt: Date.now() - 21600000 },
      { id: 'seed9', category: 'יד שנייה', title: 'אייפון 15 Pro Max — מצב מושלם', description: '256GB, צבע טיטניום. עם קופסה מקורית וכל האביזרים. אחריות Apple עד 12/2025. כולל מגן מקרה ומגן מסך.', price: 4200, city: 'תל אביב', emoji: '📱', badge: 'hot', sellerName: 'נועם ברק', sellerPhone: '050-222-3333', views: 2341, saves: 134, createdAt: Date.now() - 900000 },
      { id: 'seed10', category: 'נדל"ן', title: 'בית פרטי עם גינה — נווה צדק', description: 'בית דו-מפלסי עם גינה פרטית 80 מ"ר. שיפוץ מלא, חומרים יוקרתיים. מיקום מבוקש מאוד.', price: 3200000, city: 'תל אביב', neighborhood: 'נווה צדק', emoji: '🏡', badge: 'premium', rooms: 5, sqm: 160, sellerName: 'דינה שפירו', sellerPhone: '054-888-9999', views: 876, saves: 72, createdAt: Date.now() - 172800000 },
      { id: 'seed11', category: 'דרושים', title: 'מנהל/ת שיווק דיגיטלי', description: 'חברת אופנה מובילה מחפשת מנהל/ת שיווק דיגיטלי. ניסיון ב-Meta Ads, Google, TikTok. עבודה מהמשרד תל אביב.', price: 22000, priceType: 'monthly', city: 'תל אביב', emoji: '📊', sellerName: 'Fashion IL', sellerPhone: '03-555-6666', views: 312, saves: 18, createdAt: Date.now() - 259200000 },
      { id: 'seed12', category: 'יד שנייה', title: 'עגלת תינוק UPPAbaby Vista', description: 'עגלה יוקרתית במצב מצוין. שימוש של שנה בלבד. כולל בסיסנת, רצועות, כיסא בטיחות ואביזרים.', price: 2800, city: 'הרצליה', emoji: '👶', sellerName: 'מיכל אדמוני', sellerPhone: '052-777-8888', views: 189, saves: 22, createdAt: Date.now() - 14400000 },
    ];
    this._set('listings', listings);
    return listings;
  },
};

// Auto-inject header if element exists
document.addEventListener('DOMContentLoaded', () => {
  const headerEl = document.getElementById('yad3-header');
  if (headerEl) headerEl.outerHTML = YAD3.renderHeader();
});
