/* ===== SUPABASE AUTH ===== */
const SUPABASE_URL = "https://cmwrlybiuhjtagbvvrke.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNtd3JseWJpdWhqdGFnYnZ2cmtlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg2NzgzMTIsImV4cCI6MjA4NDI1NDMxMn0.PD7lXavCfFyus65-stJNRU3joEgSnV4D1uZYxpmr9gY";
const adminEmails = ["rawandi@web.de"];
let supabaseClient = null;

const loadSupabase = () =>
  new Promise((resolve, reject) => {
    if (window.supabase?.createClient) return resolve(window.supabase);
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    script.onload = () => resolve(window.supabase);
    script.onerror = reject;
    document.head.appendChild(script);
  });

const initSupabase = async () => {
  if (supabaseClient) return supabaseClient;
  const supabase = await loadSupabase();
  supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return supabaseClient;
};

const getSession = async () => {
  if (!supabaseClient) return null;
  const { data } = await supabaseClient.auth.getSession();
  return data?.session || null;
};

const isAdmin = (session) => {
  if (!session?.user?.email) return false;
  return adminEmails.includes(session.user.email);
};

const updateAuthUI = (session) => {
  const btn = $("#btnLogin");
  if (!btn) return;
  if (session) {
    btn.textContent = "Abmelden";
    btn.classList.add("outline-primary");
  } else {
    btn.textContent = "Anmelden";
    btn.classList.remove("outline-primary");
  }
};

const applyAccessRules = (session) => {
  const requires = $$("[data-requires-auth='true']");
  requires.forEach((el) => {
    el.style.display = session ? "" : "none";
  });
  const role = session?.user?.user_metadata?.role || "customer";
  const roleNodes = $$("[data-role]");
  roleNodes.forEach((el) => {
    const roles = el
      .getAttribute("data-role")
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);
    const allowed = session && roles.includes(role);
    el.style.display = allowed ? "" : "none";
  });
};

const updateAdminLinks = (session) => {
  const links = $$(".admin-link");
  if (!links.length) return;
  const allowed = isAdmin(session);
  links.forEach((link) => {
    link.style.display = allowed ? "inline-flex" : "none";
  });
};

const updateAdminBadge = (session) => {
  const badges = $$(".admin-badge");
  if (!badges.length) return;
  const allowed = isAdmin(session);
  badges.forEach((badge) => {
    badge.style.display = allowed ? "inline-flex" : "none";
  });
};

const guardAdmin = (session) => {
  if (document.body.getAttribute("data-page") !== "admin") return;
  const guard = $("#adminGuard");
  const content = $("#adminContent");
  if (!guard || !content) return;
  if (!session) {
    guard.style.display = "block";
    content.style.display = "none";
    return;
  }
  if (!isAdmin(session)) {
    guard.style.display = "block";
    guard.querySelector(".section-sub").textContent = "Kein Zugriff. Bitte mit Admin-Account anmelden.";
    content.style.display = "none";
    return;
  }
  guard.style.display = "none";
  content.style.display = "grid";
};

/* ===== UTIL ===== */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const on = (sel, event, handler) => {
  const el = $(sel);
  if (el) el.addEventListener(event, handler);
};
const fmtEUR = (n) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n);
const escapeHtml = (val) =>
  String(val || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[m]));
const escapeAttr = (val) => String(val || "").replace(/"/g, "&quot;");

function toast(msg) {
  const el = $("#toast");
  const msgEl = $("#toastMsg");
  if (!el || !msgEl) return;
  msgEl.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__t);
  window.__t = setTimeout(() => el.classList.remove("show"), 2400);
}

function openModal(id) {
  const overlay = $("#overlay");
  const m = document.getElementById(id);
  if (overlay) overlay.classList.add("show");
  if (m) m.classList.add("show");
}

function openDetails(id) {
  const modal = $("#detailsModal");
  if (!modal) return;
  const p = getShopProducts().find((x) => x.id === id);
  if (!p) return;
  const gallery = $("#detailGallery");
  const thumbs = $("#detailThumbs");
  const main = $("#detailMain");
  $("#detailTitle").textContent = p.name;
  $("#detailDesc").textContent = p.desc || "Details folgen.";
  const extra = $("#detailExtra");
  if (extra) {
    extra.textContent = p.details || "";
    extra.style.display = p.details ? "block" : "none";
  }
  $("#detailPartner").textContent = p.partner || "Partner";
  $("#detailPrice").textContent = fmtEUR(p.price || 0);
  $("#detailRating").textContent = p.rating ? `★ ${p.rating.toFixed(1)}` : "Keine Bewertung";
  const compareEl = $("#detailCompare");
  if (compareEl) {
    compareEl.textContent = Array.isArray(p.compare) && p.compare.length
      ? p.compare.map((c) => `${c.name} ${fmtEUR(c.price)}`).join(" · ")
      : "Kein Vergleich verfügbar";
  }
  const link = $("#detailLink");
  if (link) link.href = p.link || "#";
  if (gallery && thumbs && main) {
    const images = Array.isArray(p.images) && p.images.length ? p.images : [p.image || placeholderImg];
    thumbs.innerHTML = images
      .map((src, idx) => `<button type="button" class="thumb-btn${idx === 0 ? " active" : ""}" data-src="${src}"><img src="${src}" alt="" /></button>`)
      .join("");
    const showMedia = (src, isVideo) => {
      if (isVideo) {
        main.innerHTML = `<video controls src="${src}"></video>`;
      } else {
        main.innerHTML = `<img src="${src}" alt="${p.name}" />`;
      }
    };
    showMedia(images[0], false);
    if (p.video_url) {
      thumbs.innerHTML += `<button type="button" class="thumb-btn" data-video="${p.video_url}">Video</button>`;
    }
    thumbs.querySelectorAll(".thumb-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        thumbs.querySelectorAll(".thumb-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const video = btn.getAttribute("data-video");
        const src = btn.getAttribute("data-src");
        if (video) return showMedia(video, true);
        showMedia(src, false);
      });
    });
  }
  openModal("detailsModal");
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.remove("show");
  syncOverlay();
}
function syncOverlay() {
  const overlay = $("#overlay");
  if (!overlay) return;
  const anyModal = $$(".modal").some((m) => m.classList.contains("show"));
  const cartOpen = $("#cartDrawer")?.classList.contains("show");
  if (anyModal || cartOpen) overlay.classList.add("show");
  else overlay.classList.remove("show");
}

function openCart() {
  const drawer = $("#cartDrawer");
  if (!drawer) return;
  drawer.classList.add("show");
  $("#overlay")?.classList.add("show");
  renderCart();
}
function closeCart() {
  const drawer = $("#cartDrawer");
  if (!drawer) return;
  drawer.classList.remove("show");
  syncOverlay();
}

function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ===== THEME ===== */
const themeKey = "quicko_theme";
function setTheme(t) {
  document.documentElement.setAttribute("data-theme", t);
  localStorage.setItem(themeKey, t);
  const icon = $("#themeIcon");
  if (!icon) return;
  if (t === "light") {
    icon.innerHTML =
      '<path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M5 19l1.5-1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z" fill="currentColor" opacity=".25"/>';
  } else {
    icon.innerHTML =
      '<path d="M21 12.6A7.5 7.5 0 0 1 11.4 3a6.8 6.8 0 1 0 9.6 9.6Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>';
  }
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute("data-theme") || "dark";
  setTheme(cur === "dark" ? "light" : "dark");
  toast("Theme gewechselt");
}

/* ===== LANGUAGE (Demo label only) ===== */
function setLang(code, label) {
  const labelEl = $("#langLabel");
  if (labelEl) labelEl.textContent = label;
  localStorage.setItem("quicko_lang", code);
  closeModal("langModal");
  toast("Sprache: " + label);
}

/* ===== LIVE UPDATES ===== */
const liveMsgs = [
  { msg: "Neuer Deal von Amazon live", time: "Gerade eben" },
  { msg: "AliExpress Preisdrop entdeckt", time: "vor 2 Min" },
  { msg: "Partner-Shop: 10% Extra-Rabatt", time: "vor 5 Min" },
  { msg: "Neue Anbieter-Anfrage eingegangen", time: "vor 9 Min" },
  { msg: "Trend-Produkt im Fokus", time: "vor 12 Min" },
];
let liveIdx = 0;
function rotateLive() {
  const msgEl = $("#liveMsg");
  const timeEl = $("#liveTime");
  if (!msgEl || !timeEl) return;
  liveIdx = (liveIdx + 1) % liveMsgs.length;
  msgEl.textContent = liveMsgs[liveIdx].msg;
  timeEl.textContent = liveMsgs[liveIdx].time;
}

/* ===== PRODUCTS (Demo) ===== */
const placeholderImg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='520' height='320'><rect width='100%25' height='100%25' fill='%2311182a'/><circle cx='140' cy='120' r='90' fill='%23202b44'/><circle cx='340' cy='180' r='110' fill='%231a2440'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23f7c948' font-family='Arial' font-size='28'>QUICKO</text></svg>";
const defaultProducts = [
  {
    id: "p1",
    name: "Smart-LED Strip 5m",
    cat: "tech",
    price: 19.99,
    badge: "Deal",
    tags: ["RGB", "App"],
    desc: "Stimmungslicht mit App-Steuerung.",
    partner: "Amazon",
    link: "https://example.com",
    rating: 4.6,
    is_offer: true,
    image: placeholderImg,
    images: [placeholderImg, placeholderImg],
    video_url: "",
    details: "",
    compare: [
      { name: "Amazon", price: 19.99 },
      { name: "AliExpress", price: 16.49 },
    ],
  },
  {
    id: "p2",
    name: "Wireless Earbuds",
    cat: "tech",
    price: 24.99,
    badge: "Top",
    tags: ["ANC", "BT 5.3"],
    desc: "Klarer Sound, kompakt für unterwegs.",
    partner: "AliExpress",
    link: "https://example.com",
    rating: 4.3,
    is_offer: true,
    image: placeholderImg,
    images: [placeholderImg, placeholderImg],
    video_url: "",
    details: "",
    compare: [
      { name: "AliExpress", price: 24.99 },
      { name: "Amazon", price: 29.9 },
    ],
  },
  {
    id: "p3",
    name: "Airfryer 5L",
    cat: "home",
    price: 79.0,
    badge: "Beliebt",
    tags: ["Schnell", "Fettarm"],
    desc: "Crispy Ergebnisse mit wenig Öl.",
    partner: "Partner-Shop",
    link: "https://example.com",
    rating: 4.7,
    is_offer: true,
    image: placeholderImg,
    images: [placeholderImg, placeholderImg],
    video_url: "",
    details: "",
    compare: [
      { name: "Partner-Shop", price: 79.0 },
      { name: "Amazon", price: 89.0 },
    ],
  },
  {
    id: "p4",
    name: "Ergonomischer Bürostuhl",
    cat: "home",
    price: 149.0,
    badge: "Neu",
    tags: ["Mesh", "LWS"],
    desc: "Mehr Komfort für lange Arbeitstage.",
    partner: "Amazon",
    link: "https://example.com",
    rating: 4.4,
    is_offer: true,
    image: placeholderImg,
    images: [placeholderImg, placeholderImg],
    video_url: "",
    details: "",
    compare: [
      { name: "Amazon", price: 149.0 },
      { name: "Partner-Shop", price: 139.0 },
    ],
  },
  {
    id: "p5",
    name: "Smartwatch Sport",
    cat: "fitness",
    price: 39.99,
    badge: "Trend",
    tags: ["GPS", "Health"],
    desc: "Training, Schlaf und Schritte im Blick.",
    partner: "AliExpress",
    link: "https://example.com",
    rating: 4.2,
    is_offer: true,
    image: placeholderImg,
    images: [placeholderImg, placeholderImg],
    video_url: "",
    details: "",
    compare: [
      { name: "AliExpress", price: 39.99 },
      { name: "Amazon", price: 49.0 },
    ],
  },
  {
    id: "p6",
    name: "Wasserfilter Karaffe",
    cat: "home",
    price: 22.5,
    badge: "Essential",
    tags: ["Clean", "Daily"],
    desc: "Besserer Geschmack für jeden Tag.",
    partner: "Partner-Shop",
    link: "https://example.com",
    rating: 4.1,
    is_offer: true,
    image: placeholderImg,
    images: [placeholderImg, placeholderImg],
    video_url: "",
    details: "",
    compare: [
      { name: "Partner-Shop", price: 22.5 },
      { name: "Amazon", price: 25.9 },
    ],
  },
  {
    id: "p7",
    name: "Yoga-Set",
    cat: "fitness",
    price: 29.0,
    badge: "Deal",
    tags: ["Matte", "Block"],
    desc: "Starter-Set für deine Routine.",
    partner: "Amazon",
    link: "https://example.com",
    rating: 4.5,
    is_offer: true,
    image: placeholderImg,
    images: [placeholderImg, placeholderImg],
    video_url: "",
    details: "",
    compare: [
      { name: "Amazon", price: 29.0 },
      { name: "AliExpress", price: 23.9 },
    ],
  },
  {
    id: "p8",
    name: "Organizer-Set",
    cat: "home",
    price: 12.9,
    badge: "Mini",
    tags: ["Storage", "Tidy"],
    desc: "Ordnung im Schrank und Büro.",
    partner: "AliExpress",
    link: "https://example.com",
    rating: 4.0,
    is_offer: true,
    image: placeholderImg,
    images: [placeholderImg, placeholderImg],
    video_url: "",
    details: "",
    compare: [
      { name: "AliExpress", price: 12.9 },
      { name: "Partner-Shop", price: 14.9 },
    ],
  },
];

const productsKey = "quicko_products";
const loadProducts = () => {
  try {
    const raw = localStorage.getItem(productsKey);
    if (!raw) return defaultProducts.map((p) => ({ ...p }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaultProducts.map((p) => ({ ...p }));
    return parsed;
  } catch (err) {
    return defaultProducts.map((p) => ({ ...p }));
  }
};
const saveProducts = (list) => {
  localStorage.setItem(productsKey, JSON.stringify(list));
};

let products = loadProducts();
let cart = {};
let currentSession = null;

const customProductsKey = "quicko_custom_products";
const loadCustomProducts = () => {
  try {
    const raw = localStorage.getItem(customProductsKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
};
const saveCustomProducts = (list) => {
  localStorage.setItem(customProductsKey, JSON.stringify(list));
};
let customProducts = loadCustomProducts();
let supaDeals = [];

const profileDataKey = "quicko_profile_data";
const profileAvatarKey = "quicko_profile_avatar";
const siteContentKey = "quicko_site_content";

const loadSiteContent = () => {
  try {
    const raw = localStorage.getItem(siteContentKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (err) {
    return {};
  }
};

const normalizeCustomProduct = (p) => {
  const images = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
  return {
    id: `c_${p.id}`,
    name: p.name || "Produkt",
    cat: (p.category || "other").toLowerCase(),
    price: Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
    badge: p.badge || "Deal",
    tags: Array.isArray(p.tags) ? p.tags : [],
    desc: p.desc || "",
    partner: p.partner || "Eigener Shop",
    link: p.link || "",
    rating: null,
    is_offer: true,
    image: images[0] || placeholderImg,
    images: images.length ? images : [placeholderImg],
    video_url: p.video_url || "",
    details: p.details || "",
    compare: [],
  };
};

const normalizeSupabaseDeal = (d) => ({
  id: `s_${d.id}`,
  name: d.title || "Deal",
  cat: (d.category || "other").toLowerCase(),
  price: Number.isFinite(Number(d.price)) ? Number(d.price) : 0,
  badge: d.badge || "Deal",
  tags: [],
  desc: d.description || "",
  partner: d.source_platform || "Partner",
  link: d.affiliate_url || "",
  rating: null,
  is_offer: d.is_active !== false,
  image: d.image_url || placeholderImg,
  images: d.image_url ? [d.image_url] : [placeholderImg],
  video_url: "",
  details: "",
  compare: [],
});

const getShopProducts = () => [
  ...supaDeals.map(normalizeSupabaseDeal),
  ...customProducts.map(normalizeCustomProduct),
  ...products,
];

const shopCacheKey = "quicko_shop_cache";
const cacheShopProducts = () => {
  try {
    localStorage.setItem(shopCacheKey, JSON.stringify(getShopProducts()));
  } catch (err) {
    /* ignore storage errors */
  }
};

async function loadSupabaseDealsForShop() {
  if (!supabaseClient) return;
  const { data, error } = await supabaseClient
    .from("deals")
    .select("id,title,description,price,source_platform,affiliate_url,image_url,category,badge,is_active")
    .eq("is_active", true)
    .limit(200);
  if (error) return;
  supaDeals = Array.isArray(data) ? data : [];
}

async function renderProfilePage(session) {
  const emailEl = $("#profileEmail");
  const roleEl = $("#profileRole");
  const nameEl = $("#profileName");
  const phoneEl = $("#profilePhone");
  const companyEl = $("#profileCompany");
  const favList = $("#profileFavList");
  const alertList = $("#profileAlertList");
  const ordersEl = $("#profileOrders");
  const statsEl = $("#profileStats");
  const avatarImg = $("#profileAvatar");
  const avatarFallback = $("#avatarFallback");

  if (!session) {
    if (emailEl) emailEl.textContent = "-";
    if (roleEl) roleEl.textContent = "Rolle: -";
    if (favList) favList.innerHTML = `<div class="muted">Bitte anmelden.</div>`;
    if (alertList) alertList.innerHTML = `<div class="muted">Bitte anmelden.</div>`;
    return;
  }

  const meta = session.user.user_metadata || {};
  const saved = JSON.parse(localStorage.getItem(profileDataKey) || "{}");
  const name = saved.name || meta.name || "";
  const phone = saved.phone || meta.phone || "";
  const company = saved.company || meta.company || "";
  const role = meta.role || "customer";

  if (emailEl) emailEl.textContent = session.user.email || "-";
  if (roleEl) roleEl.textContent = `Rolle: ${role}${isAdmin(session) ? " · Admin" : ""}`;
  if (nameEl) nameEl.value = name;
  if (phoneEl) phoneEl.value = phone;
  if (companyEl) companyEl.value = company;

  const avatar = localStorage.getItem(profileAvatarKey);
  if (avatar && avatarImg) {
    avatarImg.src = avatar;
    avatarImg.style.display = "block";
    if (avatarFallback) avatarFallback.style.display = "none";
  } else if (avatarFallback) {
    avatarFallback.textContent = (session.user.email || "Q").slice(0, 1).toUpperCase();
  }

  if (!supaDeals.length && supabaseClient) {
    await loadSupabaseDealsForShop();
  }

  const favIds = loadFavorites();
  const favItems = Array.from(favIds).slice(0, 6).map((id) => {
    const item = getShopProducts().find((p) => p.id === id);
    if (!item) return { id, name: id, price: null };
    return { id, name: item.name, price: item.price };
  });
  if (favList) {
    favList.innerHTML = favItems.length
      ? favItems
          .map(
            (f) => `
        <div class="mini-item">
          <div>${escapeHtml(f.name)}</div>
          <div class="muted">${f.price ? fmtEUR(f.price) : "-"}</div>
        </div>
      `
          )
          .join("")
      : `<div class="muted">Keine Favoriten.</div>`;
  }

  const alerts = JSON.parse(localStorage.getItem("quicko_alerts") || "[]");
  if (alertList) {
    alertList.innerHTML = alerts.length
      ? alerts.slice(-6).reverse().map((a) => `<div class="mini-item"><div>${escapeHtml(a.category || "Alle")}</div><div class="muted">${escapeHtml(a.email || "")}</div></div>`).join("")
      : `<div class="muted">Keine Alerts.</div>`;
  }

  if (ordersEl) ordersEl.textContent = "0";
  if (statsEl) statsEl.textContent = String(favIds.size || 0);
}

function wireProfilePage() {
  if (!$("#profileSave")) return;
  on("#openProfileSettings", "click", () => openModal("profileSettingsModal"));
  on("#profileSave", "click", async () => {
    const payload = {
      name: $("#profileName")?.value.trim() || "",
      phone: $("#profilePhone")?.value.trim() || "",
      company: $("#profileCompany")?.value.trim() || "",
    };
    localStorage.setItem(profileDataKey, JSON.stringify(payload));
    if (supabaseClient) {
      await supabaseClient.auth.updateUser({ data: payload });
    }
    toast("Profil gespeichert");
  });

  on("#settingsPassSave", "click", async () => {
    const p1 = $("#settingsPass")?.value.trim() || "";
    const p2 = $("#settingsPass2")?.value.trim() || "";
    if (p1.length < 8) return toast("Passwort: mind. 8 Zeichen.");
    if (p1 !== p2) return toast("Passwoerter stimmen nicht ueberein.");
    if (!supabaseClient) return toast("Nicht eingeloggt.");
    const { error } = await supabaseClient.auth.updateUser({ password: p1 });
    if (error) return toast(error.message);
    $("#settingsPass").value = "";
    $("#settingsPass2").value = "";
    closeModal("profileSettingsModal");
    toast("Passwort aktualisiert");
  });

  on("#settingsEmailSave", "click", async () => {
    const e1 = $("#settingsEmail")?.value.trim() || "";
    const e2 = $("#settingsEmail2")?.value.trim() || "";
    if (!e1.includes("@")) return toast("Bitte gueltige E-Mail eingeben.");
    if (e1 !== e2) return toast("E-Mails stimmen nicht ueberein.");
    if (!supabaseClient) return toast("Nicht eingeloggt.");
    const { error } = await supabaseClient.auth.updateUser({ email: e1 });
    if (error) return toast(error.message);
    $("#settingsEmail").value = "";
    $("#settingsEmail2").value = "";
    closeModal("profileSettingsModal");
    toast("E-Mail aktualisiert. Bitte bestaetigen.");
  });

  const avatarInput = $("#profileAvatarInput");
  if (avatarInput) {
    avatarInput.addEventListener("change", async () => {
      const file = avatarInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        localStorage.setItem(profileAvatarKey, dataUrl);
        const img = $("#profileAvatar");
        const fallback = $("#avatarFallback");
        if (img) {
          img.src = dataUrl;
          img.style.display = "block";
        }
        if (fallback) fallback.style.display = "none";
      };
      reader.readAsDataURL(file);
    });
  }
}
let customEditingId = null;

const favoritesKey = "quicko_favorites";
const loadFavorites = () => {
  try {
    const raw = localStorage.getItem(favoritesKey);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw));
  } catch (err) {
    return new Set();
  }
};
const saveFavorites = (set) => {
  localStorage.setItem(favoritesKey, JSON.stringify(Array.from(set)));
};
let favorites = loadFavorites();
let favFilterActive = false;

function filteredProducts() {
  const q = ($("#searchInput")?.value || "").trim().toLowerCase();
  const cat = $("#catSelect")?.value || "all";
  const sort = $("#sortSelect")?.value || "popular";

  let list = getShopProducts().filter((p) => {
    const inCat = cat === "all" ? true : p.cat === cat;
    const inQ = !q ? true : p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q);
    const inOffer = q ? true : p.is_offer !== false;
    const inFav = !favFilterActive ? true : favorites.has(p.id);
    return inCat && inQ && inFav && inOffer;
  });

  if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
  if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "de"));
  return list;
}

function renderProducts() {
  const grid = $("#productGrid");
  if (!grid) return;
  const list = filteredProducts();
  const escAttr = (val) => String(val || "").replace(/"/g, "&quot;");
  grid.innerHTML = list
    .map(
      (p) => `
        <article class="pcard">
          <div class="pimg" style="--product-image:url('${escAttr(p.image)}')">
            <a class="pimg-link" href="product.html?id=${escAttr(p.id)}" aria-label="${escAttr(p.name)}"></a>
            <span class="badge offer-badge">Angebot</span>
            <button class="fav-btn ${favorites.has(p.id) ? "is-active" : ""}" type="button" data-id="${p.id}" data-requires-auth="true" aria-label="Favorit">
              <span aria-hidden="true">♥</span>
            </button>
          </div>
          <div class="pbody">
            <div class="ptop">
              <div>
                <h3 class="pname"><a href="product.html?id=${escAttr(p.id)}">${p.name}</a></h3>
                <p class="pdesc">${p.desc}</p>
              </div>
              <div class="price">${fmtEUR(p.price)}</div>
            </div>

            <div class="pmeta">
              ${p.tags.map((t) => `<span class="tagmini">${t}</span>`).join("")}
              <span class="tagmini">${p.partner}</span>
              ${p.rating ? `<span class="tagmini">★ ${p.rating.toFixed(1)}</span>` : ""}
            </div>

            ${
              Array.isArray(p.compare) && p.compare.length
                ? `<div class="pcompare">Vergleich: ${p.compare
                    .map((c) => `${c.name} ${fmtEUR(c.price)}`)
                    .join(" · ")}</div>`
                : ""
            }

            <div class="pactions">
              ${
                p.link
                  ? `<a class="btn primary" href="${escAttr(p.link)}" target="_blank" rel="noopener">`
                  : `<button class="btn primary" type="button" onclick="toast('Kein Link hinterlegt')">`
              }
                <svg class="ico" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
                  <path d="M14 3h7v7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M10 14 21 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                  <path d="M21 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
                Zum Partner-Shop
              ${p.link ? `</a>` : `</button>`}
              <a class="btn" href="product.html?id=${escAttr(p.id)}">Details</a>
            </div>
          </div>
        </article>
      `
    )
    .join("");
  if (list.length === 0) {
    grid.innerHTML = `<div style="opacity:.85;color:var(--muted);font-weight:750;padding:8px 2px">Keine Produkte gefunden.</div>`;
  }
  applyAccessRules(currentSession);
  cacheShopProducts();
  $$(".fav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      if (!id) return;
      if (favorites.has(id)) favorites.delete(id);
      else favorites.add(id);
      saveFavorites(favorites);
      renderProducts();
    });
  });
}

function addToCart(id) {
  cart[id] = (cart[id] || 0) + 1;
  updateCartBadge();
  toast("Zum Warenkorb hinzugefügt");
}

function updateCartBadge() {
  const badge = $("#cartCount");
  if (!badge) return;
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  badge.textContent = `(${count})`;
}

function renderCart() {
  const body = $("#cartBody");
  const totalEl = $("#cartTotal");
  if (!body || !totalEl) return;
  const ids = Object.keys(cart);
  if (ids.length === 0) {
    body.innerHTML = `<div style="opacity:.85;color:var(--muted);font-weight:750">Dein Warenkorb ist leer.</div>`;
    totalEl.textContent = fmtEUR(0);
    updateCartBadge();
    return;
  }

  let total = 0;
  body.innerHTML = ids
    .map((id) => {
      const p = products.find((x) => x.id === id);
      const qty = cart[id];
      total += p.price * qty;
      return `
          <div class="cart-item">
            <div>
              <h5>${p.name}</h5>
              <p>${fmtEUR(p.price)} · ${p.cat.toUpperCase()}</p>
            </div>
            <div class="qty" aria-label="Menge">
              <button type="button" onclick="decQty('${id}')">-</button>
              <div style="min-width:18px;text-align:center;font-weight:950">${qty}</div>
              <button type="button" onclick="incQty('${id}')">+</button>
            </div>
          </div>
        `;
    })
    .join("");

  totalEl.textContent = fmtEUR(total);
  updateCartBadge();
}

function incQty(id) {
  cart[id] = (cart[id] || 0) + 1;
  renderCart();
}
function decQty(id) {
  cart[id] = (cart[id] || 0) - 1;
  if (cart[id] <= 0) delete cart[id];
  renderCart();
}

/* ===== SUPPORT ===== */
function openSupport() {
  openModal("supportModal");
}
function validateSupport(name, email, msg) {
  if (name.length < 2) return "Bitte Namen eingeben.";
  if (!email.includes("@")) return "Bitte gültige E-Mail eingeben.";
  if (msg.length < 10) return "Bitte Nachricht (min. 10 Zeichen) eingeben.";
  return null;
}

/* ===== NOTIFICATIONS ===== */
const notifs = [
  { title: "Deal aktiv", text: "Snacks -15% (Demo).", when: "vor 3 Min" },
  { title: "Bestellung unterwegs", text: "Dein Rider ist auf dem Weg (Demo).", when: "vor 7 Min" },
  { title: "Neue Produkte", text: "Getränke & Essentials aktualisiert.", when: "vor 12 Min" },
];
function renderNotifs() {
  const box = $("#notifBody");
  if (!box) return;
  box.innerHTML = notifs
    .map(
      (n) => `
        <div style="border:1px solid var(--stroke);background:rgba(255,255,255,.03);border-radius:16px;padding:12px">
          <div style="display:flex;justify-content:space-between;gap:10px;align-items:center">
            <div style="font-weight:950">${n.title}</div>
            <div style="color:var(--muted2);font-weight:750;font-size:12px">${n.when}</div>
          </div>
          <div style="margin-top:6px;color:var(--muted);font-weight:650;line-height:1.45">${n.text}</div>
        </div>
      `
    )
    .join("");
}

function wireContactForm() {
  const form = $("#contactForm");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#contactName")?.value.trim() || "";
    const email = $("#contactEmail")?.value.trim() || "";
    const msg = $("#contactMsg")?.value.trim() || "";
    const err = validateSupport(name, email, msg);
    if (err) return toast(err);
    toast("Kontaktanfrage gesendet (Demo)");
    $("#contactName").value = "";
    $("#contactEmail").value = "";
    $("#contactMsg").value = "";
  });
}

function ensureSignupModal() {
  if ($("#signupModal")) return;
  const modal = document.createElement("div");
  modal.className = "modal";
  modal.id = "signupModal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "signupTitle");
  modal.innerHTML = `
    <div class="modal-card">
      <div class="mhead">
        <h3 class="dtitle" id="signupTitle">Registrieren</h3>
        <button class="xbtn" type="button" aria-label="Schließen">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      <div class="mbody">
        <div class="field">
          <label for="signupName">Vollständiger Name</label>
          <input id="signupName" placeholder="Vor- und Nachname" />
        </div>
        <div class="field">
          <label for="signupEmail">E-Mail</label>
          <input id="signupEmail" type="email" placeholder="name@email.de" autocomplete="email" />
        </div>
        <div class="field">
          <label for="signupPass">Passwort</label>
          <input id="signupPass" type="password" placeholder="••••••••" autocomplete="new-password" />
        </div>
        <div class="field">
          <label for="signupPhone">Telefon</label>
          <input id="signupPhone" placeholder="+49..." />
        </div>
        <div class="field">
          <label for="signupAddress">Adresse</label>
          <input id="signupAddress" placeholder="Straße, Hausnummer" />
        </div>
        <div class="form-row">
          <div class="field">
            <label for="signupZip">PLZ</label>
            <input id="signupZip" placeholder="80331" />
          </div>
          <div class="field">
            <label for="signupCity">Stadt</label>
            <input id="signupCity" placeholder="München" />
          </div>
        </div>
        <div class="field">
          <label for="signupCountry">Land</label>
          <input id="signupCountry" placeholder="Deutschland" />
        </div>
        <div class="field">
          <label for="signupRole">Rolle</label>
          <select id="signupRole">
            <option value="customer" selected>Kunde</option>
            <option value="merchant">Merchant</option>
            <option value="courier">Courier</option>
          </select>
        </div>
        <div class="row">
          <button class="btn primary" type="button" id="doSignup" style="flex:1">Registrieren</button>
          <button class="btn" type="button" id="signupBack">Zurück</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.querySelector(".xbtn").addEventListener("click", () => closeModal("signupModal"));
}

function wireSignupFlow() {
  const signupBtn = document.querySelector("#loginModal .btn:not(.primary)");
  if (signupBtn) {
    signupBtn.onclick = () => {
      ensureSignupModal();
      closeModal("loginModal");
      openModal("signupModal");
    };
  }
  on("#signupBack", "click", () => {
    closeModal("signupModal");
    openModal("loginModal");
  });
}

async function handleLogin() {
  const email = $("#loginEmail")?.value.trim() || "";
  const pass = $("#loginPass")?.value.trim() || "";
  if (!email.includes("@") || pass.length < 6) return toast("Bitte E-Mail & Passwort prüfen.");
  const supabase = await initSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password: pass });
  if (error) return toast(`Login fehlgeschlagen: ${error.message}`);
  closeModal("loginModal");
  toast("Login erfolgreich");
}

async function handleSignup() {
  const name = $("#signupName")?.value.trim() || "";
  const email = $("#signupEmail")?.value.trim() || "";
  const pass = $("#signupPass")?.value.trim() || "";
  if (!name || !email.includes("@") || pass.length < 6) return toast("Bitte alle Pflichtfelder ausfüllen.");
  const meta = {
    name,
    phone: $("#signupPhone")?.value.trim() || "",
    address: $("#signupAddress")?.value.trim() || "",
    zip: $("#signupZip")?.value.trim() || "",
    city: $("#signupCity")?.value.trim() || "",
    country: $("#signupCountry")?.value.trim() || "",
    company: "",
    shop_url: "",
    role: $("#signupRole")?.value || "customer",
  };
  const supabase = await initSupabase();
  const { error } = await supabase.auth.signUp({ email, password: pass, options: { data: meta } });
  if (error) return toast(`Registrierung fehlgeschlagen: ${error.message}`);
  closeModal("signupModal");
  toast("Registrierung erfolgreich. Bitte E-Mail bestätigen.");
}

function wirePartnerForm() {
  const form = $("#partnerForm");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const company = $("#partnerCompany")?.value.trim() || "";
    const name = $("#partnerName")?.value.trim() || "";
    const email = $("#partnerEmail")?.value.trim() || "";
    const msg = $("#partnerMsg")?.value.trim() || "";
    if (company.length < 2) return toast("Bitte Shop/Marke angeben.");
    const err = validateSupport(name, email, msg);
    if (err) return toast(err);
    toast("Anbieter-Anfrage gesendet (Demo)");
    $("#partnerCompany").value = "";
    $("#partnerName").value = "";
    $("#partnerEmail").value = "";
    $("#partnerMsg").value = "";
  });
}

function populateCategories() {
  const select = $("#catSelect");
  if (!select) return;
  const categories = Array.from(new Set(getShopProducts().map((p) => p.cat))).sort();
  select.innerHTML = [
    '<option value="all">Alle Kategorien</option>',
    ...categories.map((c) => `<option value="${c}">${c.charAt(0).toUpperCase()}${c.slice(1)}</option>`),
  ].join("");
}

function applyCategoryFromUrl() {
  const select = $("#catSelect");
  if (!select) return;
  const params = new URLSearchParams(window.location.search);
  const cat = (params.get("cat") || "").toLowerCase();
  if (!cat || cat === "all") return;
  const match = Array.from(select.options).find((o) => o.value.toLowerCase() === cat);
  if (match) select.value = match.value;
}

function populateAlertCategories() {
  const select = $("#alertCategory");
  if (!select) return;
  const categories = Array.from(new Set(getShopProducts().map((p) => p.cat))).sort();
  select.innerHTML = [
    '<option value="all">Alle Kategorien</option>',
    ...categories.map((c) => `<option value="${c}">${c.charAt(0).toUpperCase()}${c.slice(1)}</option>`),
  ].join("");
}

function wireFavoritesFilter() {
  const btn = $("#favFilter");
  if (!btn) return;
  btn.addEventListener("click", () => {
    favFilterActive = !favFilterActive;
    btn.classList.toggle("active", favFilterActive);
    btn.textContent = favFilterActive ? "Nur Favoriten" : "Alle Deals";
    renderProducts();
  });
}

function wireAlertsForm() {
  const form = $("#alertForm");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#alertEmail")?.value.trim() || "";
    if (!email.includes("@")) return toast("Bitte gültige E-Mail eingeben.");
    const category = $("#alertCategory")?.value || "all";
    const items = JSON.parse(localStorage.getItem("quicko_alerts") || "[]");
    items.push({ email, category, at: new Date().toISOString() });
    localStorage.setItem("quicko_alerts", JSON.stringify(items));
    $("#alertEmail").value = "";
    toast("Deal-Alert gespeichert");
  });
}

function wireNewsletterForm() {
  const form = $("#newsletterForm");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#newsletterEmail")?.value.trim() || "";
    if (!email.includes("@")) return toast("Bitte gültige E-Mail eingeben.");
    const items = JSON.parse(localStorage.getItem("quicko_newsletter") || "[]");
    items.push({ email, at: new Date().toISOString() });
    localStorage.setItem("quicko_newsletter", JSON.stringify(items));
    $("#newsletterEmail").value = "";
    toast("Newsletter abonniert");
  });
}

function nextProductId() {
  const maxId = products.reduce((max, p) => {
    const m = /^p(\d+)$/.exec(p.id);
    if (!m) return max;
    return Math.max(max, Number(m[1]));
  }, 0);
  return `p${maxId + 1}`;
}

function renderCustomProducts() {
  const list = $("#customList");
  if (!list) return;
  if (!customProducts.length) {
    list.innerHTML = `<div style="opacity:.85;color:var(--muted);font-weight:750">Noch keine eigenen Produkte.</div>`;
    return;
  }
  list.innerHTML = customProducts
    .map((p) => {
      const images = Array.isArray(p.images) && p.images.length ? p.images : [placeholderImg];
      const mainMedia = p.video_url
        ? `<div class="custom-media"><video controls src="${escapeAttr(p.video_url)}"></video></div>`
        : `<div class="custom-media"><img src="${escapeAttr(images[0])}" alt="" /></div>`;
      const thumbs = images.slice(0, 3).map((src) => `<img class="custom-thumb" src="${escapeAttr(src)}" alt="" />`).join("");
      const details = p.details ? `<div class="muted">${escapeHtml(p.details)}</div>` : "";
      const tags = Array.isArray(p.tags) && p.tags.length
        ? `<div class="muted">${p.tags.map(escapeHtml).join(", ")}</div>`
        : "";
      const linkBtn = p.link
        ? `<a class="btn" href="${escapeAttr(p.link)}" target="_blank" rel="noopener">Zum Shop</a>`
        : "";
      return `
        <article class="custom-card">
          ${mainMedia}
          ${thumbs ? `<div class="custom-thumbs">${thumbs}</div>` : ""}
          <div class="custom-meta">
            <div>${escapeHtml(p.name || "Produkt")}</div>
            <div>${p.price ? fmtEUR(p.price) : "-"}</div>
          </div>
          <div class="muted">${escapeHtml(p.category || "—")} · ${escapeHtml(p.badge || "Deal")} · ${escapeHtml(p.partner || "Partner")}</div>
          <div>${escapeHtml(p.desc || "")}</div>
          ${tags}
          ${details}
          <div class="custom-actions">
            ${linkBtn}
            <button class="btn" type="button" data-action="edit" data-id="${p.id}">Bearbeiten</button>
            <button class="btn danger" type="button" data-action="delete" data-id="${p.id}">Loeschen</button>
          </div>
        </article>
      `;
    })
    .join("");

  list.querySelectorAll("[data-action='edit']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const item = customProducts.find((p) => p.id === id);
      if (!item) return;
      const images = Array.isArray(item.images) ? item.images : [];
      $("#customName").value = item.name || "";
      $("#customCategory").value = item.category || "";
      $("#customPrice").value = item.price ?? "";
      $("#customBadge").value = item.badge || "";
      $("#customPartner").value = item.partner || "";
      $("#customLink").value = item.link || "";
      $("#customTags").value = Array.isArray(item.tags) ? item.tags.join(", ") : "";
      $("#customDesc").value = item.desc || "";
      $("#customDetails").value = item.details || "";
      $("#customImage").value = images[0] || "";
      $("#customImages").value = images.slice(1).join(", ");
      $("#customVideo").value = item.video_url || "";
      customEditingId = id;
      const saveBtn = $("#customSave");
      if (saveBtn) saveBtn.textContent = "Aenderungen speichern";
    });
  });

  list.querySelectorAll("[data-action='delete']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      if (!confirm("Produkt wirklich loeschen?")) return;
      customProducts = customProducts.filter((p) => p.id !== id);
      saveCustomProducts(customProducts);
      renderCustomProducts();
      toast("Produkt geloescht");
    });
  });
}

function wireCustomProducts() {
  if (!$("#customSave")) return;
  on("#customSave", "click", () => {
    const priceVal = Number(($("#customPrice")?.value || "0").replace(",", "."));
    const mainImage = $("#customImage")?.value.trim() || "";
    const extraImages = ($("#customImages")?.value || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const images = [mainImage, ...extraImages].filter(Boolean);
    const newItem = {
      id: customEditingId || `c${Date.now()}`,
      name: $("#customName")?.value.trim() || "Neues Produkt",
      category: $("#customCategory")?.value.trim() || "other",
      price: Number.isFinite(priceVal) ? priceVal : 0,
      badge: $("#customBadge")?.value.trim() || "Deal",
      partner: $("#customPartner")?.value.trim() || "Eigener Shop",
      link: $("#customLink")?.value.trim() || "",
      tags: ($("#customTags")?.value || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      desc: $("#customDesc")?.value.trim() || "",
      details: $("#customDetails")?.value.trim() || "",
      images,
      video_url: $("#customVideo")?.value.trim() || "",
    };
    if (customEditingId) {
      const idx = customProducts.findIndex((p) => p.id === customEditingId);
      if (idx >= 0) customProducts[idx] = newItem;
      customEditingId = null;
    } else {
      customProducts = [newItem, ...customProducts];
    }
    saveCustomProducts(customProducts);
    renderCustomProducts();
    ["customName", "customCategory", "customPrice", "customBadge", "customPartner", "customLink", "customTags", "customDesc", "customDetails", "customImage", "customImages", "customVideo"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const saveBtn = $("#customSave");
    if (saveBtn) saveBtn.textContent = "Produkt speichern";
    toast("Produkt gespeichert");
  });
}

function renderAdminList() {
  const list = $("#adminList");
  if (!list) return;
  list.innerHTML = products
    .map(
      (p) => `
        <div class="admin-card" data-id="${p.id}">
          <div class="admin-grid">
            <div class="field">
              <label>ID</label>
              <input data-field="id" value="${p.id}" readonly />
            </div>
            <div class="field">
              <label>Name</label>
              <input data-field="name" value="${p.name}" />
            </div>
            <div class="field">
              <label>Kategorie</label>
              <input data-field="cat" value="${p.cat}" />
            </div>
            <div class="field">
              <label>Preis</label>
              <input data-field="price" value="${p.price}" />
            </div>
            <div class="field">
              <label>Badge</label>
              <input data-field="badge" value="${p.badge}" />
            </div>
            <div class="field">
              <label>Angebot?</label>
              <select data-field="is_offer">
                <option value="yes"${p.is_offer === false ? "" : " selected"}>Ja</option>
                <option value="no"${p.is_offer === false ? " selected" : ""}>Nein</option>
              </select>
            </div>
            <div class="field">
              <label>Tags (Komma)</label>
              <input data-field="tags" value="${p.tags.join(", ")}" />
            </div>
            <div class="field">
              <label>Partner</label>
              <input data-field="partner" value="${p.partner}" />
            </div>
            <div class="field">
              <label>Affiliate-Link</label>
              <input data-field="link" value="${p.link}" />
            </div>
            <div class="field">
              <label>Bild-URL</label>
              <input data-field="image" value="${p.image || ""}" />
            </div>
            <div class="field">
              <label>Bilder (Komma)</label>
              <input data-field="images" value="${Array.isArray(p.images) ? p.images.join(", ") : ""}" />
            </div>
            <div class="field">
              <label>Video-URL</label>
              <input data-field="video" value="${p.video_url || ""}" />
            </div>
            <div class="field admin-full">
              <label>Details (lang)</label>
              <textarea data-field="details">${p.details || ""}</textarea>
            </div>
            <div class="field">
              <label>Rating</label>
              <input data-field="rating" value="${p.rating || ""}" />
            </div>
            <div class="field">
              <label>Vergleich (Partner:Preis)</label>
              <input data-field="compare" value="${
                Array.isArray(p.compare) ? p.compare.map((c) => `${c.name}:${c.price}`).join(", ") : ""
              }" />
            </div>
            <div class="field admin-full">
              <label>Beschreibung</label>
              <input data-field="desc" value="${p.desc}" />
            </div>
          </div>
          <div class="admin-actions" style="margin-top:12px">
            <button class="btn danger" type="button" data-action="delete" data-id="${p.id}">Loeschen</button>
          </div>
        </div>
      `
    )
    .join("");
}

function wireAdminDeletes() {
  const list = $("#adminList");
  if (!list) return;
  list.querySelectorAll("[data-action='delete']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      if (!id) return;
      if (!confirm("Produkt wirklich loeschen?")) return;
      products = products.filter((p) => p.id !== id);
      saveProducts(products);
      renderAdminList();
      wireAdminDeletes();
      populateCategories();
      populateAlertCategories();
      renderProducts();
      toast("Produkt geloescht");
    });
  });
}

function wireSiteContentAdmin() {
  const saveBtn = $("#siteContentSave");
  const resetBtn = $("#siteContentReset");
  if (!saveBtn || !resetBtn) return;

  const fields = {
    heroTitle: "#siteHeroTitle",
    heroSub: "#siteHeroSub",
    heroEmoji: "#siteHeroEmoji",
    heroSticker: "#siteHeroSticker",
    sellTitle: "#siteSellTitle",
    sellSub: "#siteSellSub",
    sellEmoji: "#siteSellEmoji",
    sellSticker: "#siteSellSticker",
  };

  const load = () => {
    const data = loadSiteContent();
    Object.entries(fields).forEach(([key, sel]) => {
      const el = $(sel);
      if (!el) return;
      el.value = data[key] || "";
    });
  };

  load();

  saveBtn.addEventListener("click", () => {
    const payload = {};
    Object.entries(fields).forEach(([key, sel]) => {
      const val = $(sel)?.value || "";
      payload[key] = val.trim();
    });
    localStorage.setItem(siteContentKey, JSON.stringify(payload));
    toast("Inhalte gespeichert");
  });

  resetBtn.addEventListener("click", () => {
    localStorage.removeItem(siteContentKey);
    load();
    toast("Inhalte zurueckgesetzt");
  });
}

function collectAdminProducts() {
  const cards = $$("#adminList .admin-card");
  return cards.map((card) => {
    const get = (field) => card.querySelector(`[data-field="${field}"]`)?.value.trim() || "";
    const priceVal = Number(get("price").replace(",", "."));
    const ratingVal = Number(get("rating").replace(",", "."));
    const compareRaw = get("compare");
    return {
      id: get("id"),
      name: get("name"),
      cat: get("cat") || "other",
      price: Number.isFinite(priceVal) ? priceVal : 0,
      badge: get("badge") || "Deal",
      is_offer: get("is_offer") !== "no",
      tags: get("tags")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      desc: get("desc"),
      partner: get("partner"),
      link: get("link"),
      image: get("image"),
      images: get("images")
        ? get("images")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
      video_url: get("video"),
      details: get("details"),
      rating: Number.isFinite(ratingVal) ? ratingVal : null,
      compare: compareRaw
        ? compareRaw.split(",").map((entry) => {
            const [name, price] = entry.split(":").map((v) => v.trim());
            return { name: name || "Partner", price: Number(price?.replace(",", ".")) || 0 };
          })
        : [],
    };
  });
}

function wireAdminPanel() {
  if (!$("#adminList")) return;
  renderAdminList();
  wireAdminDeletes();
  on("#adminAdd", "click", () => {
    const priceVal = Number(($("#addPrice")?.value || "0").replace(",", "."));
    const ratingVal = Number(($("#addRating")?.value || "").replace(",", "."));
    const compareRaw = $("#addCompare")?.value || "";
    const newItem = {
      id: nextProductId(),
      name: $("#addName")?.value.trim() || "Neues Produkt",
      cat: $("#addCat")?.value.trim() || "other",
      price: Number.isFinite(priceVal) ? priceVal : 0,
      badge: $("#addBadge")?.value.trim() || "Deal",
      is_offer: ($("#addOffer")?.value || "yes") !== "no",
      tags: ($("#addTags")?.value || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      desc: $("#addDesc")?.value.trim() || "Beschreibung anpassen.",
      details: $("#addDetails")?.value.trim() || "",
      partner: $("#addPartner")?.value.trim() || "Partner-Shop",
      link: $("#addLink")?.value.trim() || "https://example.com",
      image: $("#addImage")?.value.trim() || placeholderImg,
      images: ($("#addImages")?.value || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      video_url: $("#addVideo")?.value.trim() || "",
      rating: Number.isFinite(ratingVal) ? ratingVal : null,
      compare: compareRaw
        ? compareRaw.split(",").map((entry) => {
            const [name, price] = entry.split(":").map((v) => v.trim());
            return { name: name || "Partner", price: Number(price?.replace(",", ".")) || 0 };
          })
        : [],
    };
    products = [...products, newItem];
    renderAdminList();
    wireAdminDeletes();
    ["addName", "addCat", "addPrice", "addBadge", "addTags", "addDesc", "addDetails", "addPartner", "addLink", "addImage", "addImages", "addVideo", "addRating", "addCompare"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
  });
  on("#adminSave", "click", () => {
    const list = collectAdminProducts();
    if (list.some((p) => !p.name || !p.link)) {
      return toast("Bitte Name und Affiliate-Link ausfüllen.");
    }
    products = list;
    saveProducts(list);
    populateCategories();
    populateAlertCategories();
    renderProducts();
    renderAdminList();
    wireAdminDeletes();
    toast("Deals gespeichert");
  });
  on("#adminReset", "click", () => {
    products = defaultProducts.map((p) => ({ ...p }));
    saveProducts(products);
    renderAdminList();
    wireAdminDeletes();
    populateCategories();
    populateAlertCategories();
    renderProducts();
    toast("Auf Standard zurückgesetzt");
  });
}

function wireAdminExportImport() {
  on("#adminExport", "click", () => {
    const payload = JSON.stringify(products, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "quicko-deals.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
  on("#adminImport", "click", () => {
    $("#adminImportFile")?.click();
  });
  const input = $("#adminImportFile");
  if (input) {
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) throw new Error("invalid");
        products = parsed;
        saveProducts(products);
        renderAdminList();
        populateCategories();
        populateAlertCategories();
        renderProducts();
        toast("Import erfolgreich");
      } catch (err) {
        toast("Import fehlgeschlagen");
      } finally {
        input.value = "";
      }
    });
  }
}

/* ===== EVENTS ===== */
document.addEventListener("DOMContentLoaded", () => {
  const savedTheme = localStorage.getItem(themeKey) || "dark";
  setTheme(savedTheme);

  if ($("#year")) $("#year").textContent = new Date().getFullYear();

  const lang = localStorage.getItem("quicko_lang") || "de";
  const map = { de: "Deutsch", en: "English", ar: "العربية", ku: "Kurdî" };
  if ($("#langLabel")) $("#langLabel").textContent = map[lang] || "Deutsch";

  if ($("#productGrid")) {
    updateCartBadge();
  }

  if ($("#liveMsg") && $("#liveTime")) setInterval(rotateLive, 4500);

  on("#ctaOrder", "click", () => {
    window.location.href = "shop.html";
  });
  on("#ctaHow", "click", () => {
    window.location.href = "how.html";
  });

  on("#btnUpdate", "click", () => toast("Update: Deals werden laufend aktualisiert"));

  on("#btnCart", "click", openCart);
  on("#closeCart", "click", closeCart);

  on("#btnLogin", "click", async () => {
    await initSupabase();
    const session = await getSession();
    if (session) {
      await supabaseClient.auth.signOut();
      toast("Abgemeldet");
      return;
    }
    openModal("loginModal");
  });
  on("#profileLogout", "click", async () => {
    await initSupabase();
    const session = await getSession();
    if (session) {
      await supabaseClient.auth.signOut();
      toast("Abgemeldet");
      return;
    }
    toast("Nicht eingeloggt");
  });
  on("#doLogin", "click", handleLogin);

  on("#btnLang", "click", () => openModal("langModal"));

  on("#btnDeals", "click", () => {
    window.location.href = "shop.html";
    toast("Deals geöffnet");
  });
  on("#btnQuickOrder", "click", () => {
    window.location.href = "shop.html";
    toast("Top-Deals geladen");
  });
  on("#btnInvite", "click", () => toast("Invite-Link kopiert (Demo)"));

  on("#btnThemeFab", "click", toggleTheme);

  on("#fabBell", "click", () => {
    renderNotifs();
    openModal("notifModal");
  });
  on("#fabChat", "click", openSupport);

  on("#sendSupport", "click", () => {
    const name = $("#sName")?.value.trim() || "";
    const email = $("#sEmail")?.value.trim() || "";
    const msg = $("#sMsg")?.value.trim() || "";
    const err = validateSupport(name, email, msg);
    if (err) return toast(err);
    closeModal("supportModal");
    toast("Support-Anfrage gesendet (Demo)");
    if ($("#sName")) $("#sName").value = "";
    if ($("#sEmail")) $("#sEmail").value = "";
    if ($("#sTopic")) $("#sTopic").value = "";
    if ($("#sMsg")) $("#sMsg").value = "";
  });

  on("#searchInput", "input", renderProducts);
  on("#catSelect", "change", renderProducts);
  on("#sortSelect", "change", renderProducts);
  wireFavoritesFilter();
  wireAlertsForm();
  wireNewsletterForm();

  on("#overlay", "click", () => {
    closeCart();
    $$(".modal").forEach((m) => m.classList.remove("show"));
    syncOverlay();
  });

  on("#btnCheckout", "click", () => {
    if (Object.keys(cart).length === 0) return toast("Warenkorb ist leer.");
    toast("Checkout: Demo - Zahlung im Backend");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeCart();
      $$(".modal").forEach((m) => m.classList.remove("show"));
      syncOverlay();
    }
  });

  wireContactForm();
  wirePartnerForm();
  wireAdminPanel();
  wireSiteContentAdmin();
  wireAdminExportImport();
  wireCustomProducts();
  renderCustomProducts();
  wireProfilePage();

  ensureSignupModal();
  wireSignupFlow();

  initSupabase()
    .then(async () => {
      const session = await getSession();
      currentSession = session;
      updateAuthUI(session);
      updateAdminLinks(session);
      updateAdminBadge(session);
      guardAdmin(session);
      applyAccessRules(session);
      if (document.body.getAttribute("data-page") === "profile") {
        await renderProfilePage(session);
      }
      if ($("#productGrid")) {
        await loadSupabaseDealsForShop();
        populateCategories();
        applyCategoryFromUrl();
        populateAlertCategories();
        renderProducts();
      }
      supabaseClient.auth.onAuthStateChange((_event, current) => {
        currentSession = current;
        updateAuthUI(current);
        updateAdminLinks(current);
        updateAdminBadge(current);
        guardAdmin(current);
        applyAccessRules(current);
        if (document.body.getAttribute("data-page") === "profile") {
          renderProfilePage(current);
        }
      });
    })
    .catch(() => {
      toast("Auth-Init fehlgeschlagen");
      if ($("#productGrid")) {
        populateCategories();
        applyCategoryFromUrl();
        populateAlertCategories();
        renderProducts();
      }
    });

  on("#doSignup", "click", handleSignup);
});
