(() => {
"use strict";

const scripts = window.BHK2Scripts || [];
const $ = id => document.getElementById(id);
const grid = $("grid");
const search = $("search");
const library = $("library");
const detail = $("detail");
const code = $("code");
const hero = document.querySelector(".hero");
const iconPage = $("iconPage");
const menuButton = $("menuButton");
const menuPanel = $("menuPanel");
const menuBackdrop = $("menuBackdrop");
const iconSearch = $("iconSearch");
const iconGrid = $("iconGrid");
const iconMessage = $("iconMessage");
const iconMoreWrap = $("iconMoreWrap");
const iconMoreButton = $("iconMoreButton");

let currentScript = scripts[0] || null;

const topbar = document.querySelector(".topbar");
const iconDialog = $("iconDialog");
const reducedMotionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
const canAnimate = () => !(reducedMotionQuery && reducedMotionQuery.matches);

/* Fade an element out, run hide(), then drop the animation (no flash of the old view). */
async function leave(element, hide) {
  if (!element) { hide(); return; }
  if (!canAnimate() || !element.animate) { hide(); return; }
  const animation = element.animate(
    [
      { opacity: 1, transform: "translateY(0) scale(1)", filter: "blur(0px)" },
      { opacity: 0, transform: "translateY(-10px) scale(.985)", filter: "blur(3px)" }
    ],
    { duration: 190, easing: "cubic-bezier(.4,0,.9,.6)", fill: "forwards" }
  );
  try { await animation.finished; } catch { /* cancelled */ }
  hide();
  animation.cancel();
}

/* Views: library (hero + cards) -> detail (hero + script) -> icons. Entrance animations are CSS
   and replay automatically each time a view goes from hidden to visible. */
let view = "library";
let viewBusy = false;

let pendingView = null;
async function goTo(next) {
  if (viewBusy) { pendingView = next; return; }   /* remember the latest tap, run it right after */
  if (next === view) return;
  viewBusy = true;
  try {
    const leaving = [];
    const hideHero = next === "icons";
    if (view === "library") leaving.push(leave(library, () => { library.hidden = true; }));
    if (view === "detail") leaving.push(leave(detail, () => { detail.style.display = "none"; }));
    if (view === "icons") leaving.push(leave(iconPage, () => { iconPage.style.display = "none"; }));
    if (hideHero && view !== "icons") leaving.push(leave(hero, () => { hero.style.display = "none"; }));
    await Promise.all(leaving);

    if (next === "icons") {
      iconPage.style.display = "block";
    } else {
      hero.style.display = "";
      if (next === "library") library.hidden = false;
      if (next === "detail") detail.style.display = "block";
    }
    view = next;
    const onScripts = next !== "icons";
    document.querySelectorAll(".menu-tab").forEach(button => {
      button.classList.toggle("active", button.dataset.page === (onScripts ? "scripts" : "icons"));
    });
    $("topStatus").textContent = onScripts ? "SCRIPT" : "ICON";
    window.scrollTo({top: 0, behavior: canAnimate() ? "smooth" : "auto"});
  } finally {
    viewBusy = false;
    if (pendingView && pendingView !== view) {
      const queued = pendingView;
      pendingView = null;
      goTo(queued);
    } else {
      pendingView = null;
    }
  }
}

/* Type the script into the code box (box height is reserved first so nothing jumps). */
let typeFrame = 0;
function revealCode(text) {
  cancelAnimationFrame(typeFrame);
  code.classList.remove("typing");
  code.style.minHeight = "";
  code.textContent = text;
  if (!canAnimate()) return;
  code.style.minHeight = code.offsetHeight + "px";
  code.textContent = "";
  code.classList.add("typing");
  const startAt = performance.now() + 420;
  const duration = Math.min(1100, 320 + text.length * 5);
  const tick = now => {
    const p = Math.min(1, Math.max(0, (now - startAt) / duration));
    const eased = 1 - Math.pow(1 - p, 3);
    code.textContent = text.slice(0, Math.round(text.length * eased));
    if (p < 1) typeFrame = requestAnimationFrame(tick);
    else { code.classList.remove("typing"); code.style.minHeight = ""; }
  };
  typeFrame = requestAnimationFrame(tick);
}

/* Material-style ripple on every button */
document.addEventListener("pointerdown", event => {
  if (!canAnimate()) return;
  const target = event.target && event.target.closest ? event.target.closest(".btn, .music-toggle, .music-track, .menu-tab, .icon-item, .menu-button, .back") : null;
  if (!target || target.disabled) return;
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2.2;
  const wave = document.createElement("span");
  wave.className = "ripple";
  wave.style.width = wave.style.height = size + "px";
  wave.style.left = (event.clientX - rect.left - size / 2) + "px";
  wave.style.top = (event.clientY - rect.top - size / 2) + "px";
  target.appendChild(wave);
  wave.addEventListener("animationend", () => wave.remove(), { once: true });
  setTimeout(() => wave.remove(), 900);
}, { passive: true });

/* Cursor spotlight on cards and icons (mouse only) */
let spotlightFrame = 0;
document.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse") return;
  const target = event.target && event.target.closest ? event.target.closest(".card, .icon-item, .detail-card") : null;
  if (!target) return;
  cancelAnimationFrame(spotlightFrame);
  spotlightFrame = requestAnimationFrame(() => {
    const rect = target.getBoundingClientRect();
    target.style.setProperty("--mx", (event.clientX - rect.left) + "px");
    target.style.setProperty("--my", (event.clientY - rect.top) + "px");
  });
}, { passive: true });

/* Topbar: remember its height (it is two rows on phones) and add a shadow after scrolling */
function syncTopbar() {
  document.documentElement.style.setProperty("--topbar-h", topbar.offsetHeight + "px");
}
let scrollFrame = 0;
window.addEventListener("scroll", () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    topbar.classList.toggle("scrolled", window.scrollY > 8);
  });
}, { passive: true });
window.addEventListener("resize", syncTopbar);
if (window.ResizeObserver) new ResizeObserver(syncTopbar).observe(topbar);
syncTopbar();
let toastTimer = null;
let dialogCloseTimer = 0;
let iconSearchTimer = null;
let searchGeneration = 0;
let searchController = null;
let searchJobs = [];
let selectedIcon = null;
let selectedSvg = "";
let previewObjectUrl = "";
const searchCache = new Map();
const visibleIconIds = new Set();

const API_HOSTS = [
  "https://api.iconify.design",
  "https://api.simplesvg.com",
  "https://api.unisvg.com"
];
const ICON_LIMIT = 24;
const MAX_VISIBLE_ICONS = 96;

/* Thai phrases map to several real icon-search concepts, not literal Thai tokens. */
const THAI_ICON_MAP = {
  "สมัครไอดี": ["user-plus", "account-plus", "person-add", "id-card", "account", "user"],
  "สมัครไอดีใหม่": ["user-plus", "account-plus", "person-add", "id-card", "account", "user"],
  "สร้างไอดี": ["user-plus", "account-plus", "person-add", "id-card", "account", "user"],
  "เปิดไอดี": ["user-plus", "account-plus", "person-add", "id-card"],
  "ลงทะเบียนบัญชี": ["register", "account-plus", "user-plus", "person-add"],
  "สร้างบัญชีผู้ใช้": ["account-plus", "user-plus", "person-add"],
  "สมัครสมาชิก": ["user-plus", "account-plus", "person-add", "account", "user"],
  "สมัครสมาชิกใหม่": ["user-plus", "account-plus", "person-add", "account", "user"],
  "ลงทะเบียน": ["register", "user-plus", "account-plus", "id-card", "account", "user"],
  "สร้างบัญชี": ["account-plus", "user-plus", "person-add", "account", "user"],
  "เพิ่มบัญชี": ["account-plus", "user-plus", "person-add", "account"],
  "เพิ่มผู้ใช้": ["user-plus", "person-add", "account-plus"],
  "สมัคร": ["user-plus", "account-plus", "person-add", "register"],
  "ไอดี": ["id-card", "account", "user", "identification"],
  "รหัสผู้ใช้": ["id-card", "badge", "user", "identification"],
  "บัตรประจำตัว": ["id-card", "badge", "identification"],
  "บัตรไอดี": ["id-card", "badge", "identification"],
  "เข้าสู่ระบบ": ["log-in", "login", "sign-in", "door-enter"],
  "ล็อกอิน": ["log-in", "login", "sign-in"],
  "ออกจากระบบ": ["log-out", "logout", "sign-out"],
  "บัญชีผู้ใช้": ["account", "user", "account-circle", "id-card"],
  "โปรไฟล์": ["user", "account", "user-circle", "profile"],
  "ผู้ใช้": ["user", "person", "account"],
  "คน": ["user", "person"],
  "หน้าหลัก": ["home", "house"], "บ้าน": ["home", "house"],
  "ค้นหา": ["search", "magnify"], "แว่นขยาย": ["search", "magnify"],
  "ตั้งค่า": ["settings", "gear", "sliders"], "การตั้งค่า": ["settings", "gear"],
  "หัวใจ": ["heart", "favorite"], "ดาว": ["star"], "ดวงดาว": ["star"],
  "ตา": ["eye", "visibility"], "ดวงตา": ["eye", "visibility"],
  "เมนู": ["menu", "bars", "list"], "สามขีด": ["menu", "bars"],
  "ปิด": ["close", "cancel", "x"], "กลับ": ["arrow-left", "back"],
  "เล่น": ["play"], "หยุด": ["stop", "pause"], "พัก": ["pause"],
  "ลบ": ["delete", "trash"], "ถังขยะ": ["trash", "delete"],
  "เพิ่ม": ["plus", "add"], "บวก": ["plus", "add"],
  "แก้ไข": ["edit", "pencil"], "ดินสอ": ["pencil", "edit"],
  "รูปภาพ": ["image", "photo", "picture"], "ภาพ": ["image", "photo"],
  "กล้อง": ["camera"], "ถ่ายรูป": ["camera"],
  "ไมค์": ["microphone", "mic", "mic-outline"],
  "ไมโครโฟน": ["microphone", "mic"], "เสียง": ["volume", "sound"],
  "ลำโพง": ["volume", "speaker"], "ปิดเสียง": ["mute", "volume-off"],
  "ไวไฟ": ["wifi", "wireless"], "อินเทอร์เน็ต": ["wifi", "globe"],
  "โทรศัพท์": ["phone", "mobile"], "มือถือ": ["smartphone", "mobile"],
  "คอมพิวเตอร์": ["computer", "monitor"], "หน้าจอ": ["monitor", "screen"],
  "ล็อก": ["lock"], "กุญแจ": ["key", "lock"], "ปลดล็อก": ["unlock"],
  "โล่": ["shield"], "รถ": ["car", "vehicle"], "เครื่องบิน": ["airplane", "plane"],
  "อาหาร": ["food", "restaurant"], "ลูกศร": ["arrow"],
  "ขึ้น": ["arrow-up"], "ลง": ["arrow-down"], "ซ้าย": ["arrow-left"], "ขวา": ["arrow-right"],
  "เมฆ": ["cloud"], "พระจันทร์": ["moon"], "ดวงจันทร์": ["moon"],
  "พระอาทิตย์": ["sun"], "ดวงอาทิตย์": ["sun"], "ไฟ": ["flame", "fire"],
  "น้ำ": ["water", "droplet"], "หยดน้ำ": ["droplet", "water"],
  "กระดิ่ง": ["bell", "notifications"], "แจ้งเตือน": ["bell", "notifications"],
  "ข้อความ": ["message", "chat"], "แชท": ["chat", "message"],
  "อีเมล": ["mail", "envelope"], "จดหมาย": ["mail", "envelope"],
  "ปฏิทิน": ["calendar"], "เวลา": ["clock", "time"], "นาฬิกา": ["clock", "watch"],
  "จับเวลา": ["timer", "stopwatch"], "ดาวน์โหลด": ["download"], "อัปโหลด": ["upload"],
  "ไฟล์": ["file"], "โฟลเดอร์": ["folder"], "ลิงก์": ["link"], "ลิงค์": ["link"],
  "คัดลอก": ["copy", "clipboard"], "วาง": ["paste", "clipboard"],
  "โค้ด": ["code", "terminal"], "สคริปต์": ["code", "terminal"],
  "แชร์": ["share"], "แบ่งปัน": ["share"], "แผนที่": ["map"],
  "สถานที่": ["map-pin", "location"], "ตำแหน่ง": ["map-pin", "location"],
  "ร้านค้า": ["store", "shop"], "ตะกร้า": ["shopping-cart", "cart"],
  "เงิน": ["wallet", "dollar"], "กระเป๋าเงิน": ["wallet"],
  "กราฟ": ["chart", "analytics"], "สถิติ": ["chart", "analytics"],
  "ช่วยเหลือ": ["help", "question"], "คำถาม": ["question", "help"],
  "เตือน": ["alert", "warning"], "คำเตือน": ["alert", "warning"],
  "สำเร็จ": ["check", "success"], "ผิดพลาด": ["error", "x-circle"],
  "โลก": ["globe", "earth"], "ภาษา": ["language", "globe"],
  "สวิตช์": ["toggle", "switch"], "รายการ": ["list"],
  "กรอง": ["filter"], "ปรับแต่ง": ["sliders", "tune"],
  "ถ้วยรางวัล": ["trophy"], "เหรียญ": ["coin"], "ของขวัญ": ["gift"],
  "หนังสือ": ["book"], "สมุด": ["book"], "ปากกา": ["pen"],
  "ป้าย": ["tag"], "เครื่องมือ": ["tool", "wrench"], "แปรง": ["brush"],
  "สี": ["palette", "color"], "จานสี": ["palette"], "กล่อง": ["box", "package"],
  "บันทึก": ["save"], "เซฟ": ["save"], "ส่ง": ["send"],
  "โหลดซ้ำ": ["refresh", "reload"], "รีเฟรช": ["refresh", "reload"]
};

const ENGLISH_ALIASES = {
  "signup": ["user-plus", "account-plus", "person-add", "id-card"],
  "sign-up": ["user-plus", "account-plus", "person-add", "id-card"],
  "register": ["user-plus", "account-plus", "person-add", "id-card"],
  "registration": ["user-plus", "account-plus", "person-add", "id-card"],
  "create account": ["account-plus", "user-plus", "person-add"],
  "account": ["account", "user", "account-circle", "id-card"],
  "id": ["id-card", "identification", "badge", "account", "user"],
  "login": ["log-in", "login", "sign-in"],
  "logout": ["log-out", "logout", "sign-out"],
  "mic": ["mic", "microphone"],
  "google mic": ["mic", "microphone"]
};

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2100);
}

function flashCopied(button) {
  if (!button) return;
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.classList.add("copied");
  button.textContent = "คัดลอกแล้ว ✓";
  clearTimeout(button.copyTimer);
  button.copyTimer = setTimeout(() => {
    button.classList.remove("copied");
    button.textContent = button.dataset.label;
  }, 1800);
}

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    flashCopied(button);
    showToast("คัดลอกสคริปต์แล้ว");
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (ok) flashCopied(button);
    showToast(ok ? "คัดลอกสคริปต์แล้ว" : "คัดลอกไม่สำเร็จ");
  }
}

function renderScripts(event) {
  const fromSearch = Boolean(event && event.type === "input");
  const query = search.value.trim().toLowerCase();
  const filtered = scripts.filter(item =>
    item.name.toLowerCase().includes(query)
  );
  grid.innerHTML = "";
  filtered.forEach((item, position) => {
    const card = document.createElement("article");
    card.className = "card" + (fromSearch ? " quick" : "");
    card.style.setProperty("--i", String(position));
    const image = document.createElement("img");
    image.className = "cover";
    image.src = item.image;
    image.alt = item.name + " cover";

    const body = document.createElement("div");
    body.className = "card-body";
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = "ROBLOX";
    const title = document.createElement("h3");
    title.textContent = item.name;
    const actions = document.createElement("div");
    actions.className = "actions";

    const view = document.createElement("button");
    view.className = "btn";
    view.type = "button";
    view.textContent = "ดูสคริปต์";
    view.addEventListener("click", () => openDetail(item));

    const copy = document.createElement("button");
    copy.className = "btn secondary";
    copy.type = "button";
    copy.textContent = "คัดลอก";
    copy.addEventListener("click", () => copyText(item.code, copy));

    actions.append(view, copy);
    body.append(tag, title, actions);
    card.append(image, body);
    grid.appendChild(card);
  });
  $("empty").style.display = filtered.length ? "none" : "block";
}

function openDetail(item) {
  currentScript = item;
  $("detailCover").src = item.image;
  $("detailCover").alt = item.name + " cover";
  $("detailTitle").textContent = item.name;
  $("detailCategory").textContent = "ROBLOX";
  revealCode(item.code);
  goTo("detail");
}

function showLibrary() {
  goTo("library");
}

function closeMenu() {
  menuPanel.classList.remove("show");
  menuBackdrop.classList.remove("show");
  menuButton.setAttribute("aria-expanded", "false");
}
function toggleMenu() {
  const open = !menuPanel.classList.contains("show");
  menuPanel.classList.toggle("show", open);
  menuBackdrop.classList.toggle("show", open && window.innerWidth < 1500);
  menuButton.setAttribute("aria-expanded", String(open));
}
function changePage(page) {
  closeMenu();
  const target = page === "icons" ? "icons" : "library";
  if (target === view) {
    window.scrollTo({top: 0, behavior: canAnimate() ? "smooth" : "auto"});
    return;
  }
  goTo(target);
  if (target === "icons" && !iconSearch.value.trim()) {
    $("iconMessage").textContent = "พิมพ์ชื่อไอคอนที่ต้องการค้นหา เช่น สมัครไอดี, ไมค์, บ้าน, ตั้งค่า";
    $("iconMessage").style.display = "block";
  }
}

function cleanThaiQuery(raw) {
  return raw.toLowerCase()
    .replace(/ค้นหา|หาไอคอน|ไอคอน|ไอค่อน|icon|icons/g, " ")
    .replace(/[,:;!?()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildSearchJobs(raw) {
  let text = cleanThaiQuery(raw);
  const queries = [];
  const add = value => {
    const normalized = String(value).toLowerCase().trim();
    if (normalized && !queries.includes(normalized)) queries.push(normalized);
  };

  const phraseKeys = Object.keys(THAI_ICON_MAP).sort((a, b) => b.length - a.length);
  for (const phrase of phraseKeys) {
    if (text.includes(phrase)) {
      THAI_ICON_MAP[phrase].forEach(add);
      text = text.replaceAll(phrase, " ");
    }
  }

  const normalizedEnglish = text.replace(/\s+/g, " ").trim();
  const englishKeys = Object.keys(ENGLISH_ALIASES).sort((a, b) => b.length - a.length);
  for (const phrase of englishKeys) {
    if (normalizedEnglish.includes(phrase)) {
      ENGLISH_ALIASES[phrase].forEach(add);
      text = text.replaceAll(phrase, " ");
    }
  }

  const asciiWords = cleanThaiQuery(raw).match(/[a-z][a-z0-9-]*/g) || [];
  asciiWords.forEach(word => {
    const aliases = ENGLISH_ALIASES[word];
    if (aliases) aliases.forEach(add);
    else add(word);
  });

  /* General catch-all terms: do not reject unfamiliar mixed-language input. */
  if (!queries.length) {
    const residual = cleanThaiQuery(raw).match(/[a-z][a-z0-9-]*/g) || [];
    residual.forEach(add);
  }

  const wantsGoogle = /google|กูเกิล|กูเกิ้ล|กูเกิล/.test(raw.toLowerCase());
  const chosen = queries.slice(0, 5);
  if (wantsGoogle) {
    return chosen.slice(0, 3).flatMap(query => [
      {query, prefix: "material-symbols"},
      {query, prefix: "ic"}
    ]);
  }
  return chosen.map(query => ({query, prefix: ""}));
}

async function fetchSearch(job, start, signal) {
  const url = new URL("/search", API_HOSTS[0]);
  url.searchParams.set("query", job.query);
  url.searchParams.set("limit", String(ICON_LIMIT));
  url.searchParams.set("start", String(start));
  if (job.prefix) url.searchParams.set("prefix", job.prefix);
  const cacheKey = url.toString();
  if (searchCache.has(cacheKey)) return searchCache.get(cacheKey);

  let lastError;
  for (const host of API_HOSTS) {
    try {
      const hostUrl = new URL(url.pathname + url.search, host);
      const response = await fetch(hostUrl, {signal, cache: "force-cache"});
      if (!response.ok) throw new Error("Search server returned " + response.status);
      const data = await response.json();
      if (searchCache.size > 100) searchCache.clear();
      searchCache.set(cacheKey, data);
      return data;
    } catch (error) {
      if (error.name === "AbortError") throw error;
      lastError = error;
    }
  }
  throw lastError || new Error("Icon search unavailable");
}

function setIconMessage(message, show = true) {
  iconMessage.textContent = message;
  iconMessage.style.display = show ? "block" : "none";
}

async function runIconSearch(reset = true) {
  const raw = iconSearch.value.trim();
  if (reset) {
    if (searchController) searchController.abort();
    searchController = new AbortController();
    searchGeneration++;
    searchJobs = [];
  }
  if (!raw) {
    iconGrid.innerHTML = "";
    visibleIconIds.clear();
    $("iconCount").textContent = "";
    iconMoreWrap.hidden = true;
    setIconMessage("พิมพ์ชื่อไอคอนที่ต้องการค้นหา เช่น สมัครไอดี, ไมค์, บ้าน, ตั้งค่า");
    return;
  }

  if (reset) {
    searchJobs = buildSearchJobs(raw).map(job => ({...job, start: 0, hasMore: true}));
    visibleIconIds.clear();
    iconGrid.innerHTML = "";
    $("iconCount").textContent = "";
  }

  if (!searchJobs.length) {
    setIconMessage("ลองค้นด้วยคำไทยหรืออังกฤษ เช่น สมัครไอดี, โปรไฟล์, microphone");
    iconMoreWrap.hidden = true;
    return;
  }

  const generation = searchGeneration;
  const controller = searchController || new AbortController();
  setIconMessage(reset ? "กำลังค้นหา..." : "กำลังโหลดไอคอนเพิ่มเติม...");
  iconMoreWrap.hidden = true;

  try {
    const pendingJobs = searchJobs.filter(job => job.hasMore).slice(0, reset ? 5 : 5);
    const settled = await Promise.allSettled(pendingJobs.map(async job => {
      const data = await fetchSearch(job, job.start, controller.signal);
      return {job, icons: Array.isArray(data.icons) ? data.icons : []};
    }));
    if (generation !== searchGeneration) return;

    const responses = settled.filter(result => result.status === "fulfilled").map(result => result.value);
    if (!responses.length) throw new Error("All icon search requests failed");

    let added = 0;
    responses.forEach(({job, icons}) => {
      job.start += icons.length;
      /* Iconify signals another page when the current page is full. */
      job.hasMore = icons.length >= ICON_LIMIT;
      icons.forEach(id => {
        if (visibleIconIds.has(id) || visibleIconIds.size >= MAX_VISIBLE_ICONS) return;
        visibleIconIds.add(id);
        addIconItem(id);
        added++;
      });
    });

    $("iconCount").textContent = visibleIconIds.size ? visibleIconIds.size + " ICONS" : "";
    if (!visibleIconIds.size) {
      setIconMessage("ยังไม่พบไอคอนที่ตรงกัน ลองคำใกล้เคียง เช่น สมัคร, บัญชี, โปรไฟล์ หรือ user");
    } else {
      setIconMessage("", false);
    }

    const moreAvailable = searchJobs.some(job => job.hasMore) && visibleIconIds.size < MAX_VISIBLE_ICONS;
    iconMoreWrap.hidden = !moreAvailable;
    if (!added && moreAvailable) setIconMessage("กำลังค้นหาผลลัพธ์เพิ่มเติม...");
  } catch (error) {
    if (error.name === "AbortError") return;
    setIconMessage("เชื่อมต่อคลังไอคอนไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง");
    showToast("เชื่อมต่อคลัง Icon ไม่สำเร็จ");
  }
}

function iconSvgUrl(id, color = "#ffffff") {
  const parts = id.split(":");
  const prefix = parts.shift();
  const name = parts.join(":");
  return API_HOSTS[0] + "/" + encodeURIComponent(prefix) + "/" +
    name.split("/").map(encodeURIComponent).join("/") + ".svg?color=" + encodeURIComponent(color);
}

function addIconItem(id) {
  const parts = id.split(":");
  const name = parts.slice(1).join(":").replace(/[-_]/g, " ");
  const item = document.createElement("button");
  item.type = "button";
  item.className = "icon-item";
  item.title = id;
  item.style.setProperty("--i", String(iconGrid.children.length % 12));
  const preview = document.createElement("span");
  preview.className = "icon-item-preview";
  const image = document.createElement("img");
  image.loading = "lazy";
  image.decoding = "async";
  image.alt = "";
  preview.classList.add("loading");
  const settle = () => preview.classList.remove("loading");
  image.addEventListener("load", settle, { once: true });
  image.addEventListener("error", settle, { once: true });
  image.src = iconSvgUrl(id, "#ffffff");
  preview.appendChild(image);
  const label = document.createElement("span");
  label.className = "icon-item-name";
  label.textContent = name;
  const smallId = document.createElement("small");
  smallId.className = "icon-item-id";
  smallId.textContent = id;
  item.append(preview, label, smallId);
  item.addEventListener("click", () => openIconDetail(id));
  iconGrid.appendChild(item);
}

async function fetchIconSvg(id) {
  const parts = id.split(":");
  const prefix = parts.shift();
  const name = parts.join(":");
  const path = "/" + encodeURIComponent(prefix) + "/" +
    name.split("/").map(encodeURIComponent).join("/") + ".svg";
  let lastError;
  for (const host of API_HOSTS) {
    try {
      const response = await fetch(host + path, {cache: "force-cache"});
      if (!response.ok) throw new Error("Unable to load icon");
      return await response.text();
    } catch (error) { lastError = error; }
  }
  throw lastError || new Error("Unable to load icon");
}

function recolorSvg(svgText, color) {
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== "svg") throw new Error("Invalid SVG");
  root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  root.setAttribute("width", "512");
  root.setAttribute("height", "512");
  root.setAttribute("color", color);
  root.setAttribute("fill", color);
  const paint = ["fill", "stroke", "stop-color", "flood-color", "lighting-color"];
  doc.querySelectorAll("*").forEach(element => {
    paint.forEach(attribute => {
      if (!element.hasAttribute(attribute)) return;
      const value = element.getAttribute(attribute).trim();
      if (/^(none|transparent|inherit|initial|unset)$/i.test(value) || /^url\(/i.test(value)) return;
      element.setAttribute(attribute, color);
    });
    if (element.hasAttribute("style")) {
      const updated = element.getAttribute("style").replace(
        /(fill|stroke|stop-color|flood-color|lighting-color)\s*:\s*([^;]+)/gi,
        (match, property, value) => {
          const v = value.trim();
          if (/^(none|transparent|inherit|initial|unset)$/i.test(v) || /^url\(/i.test(v)) return match;
          return property + ":" + color;
        }
      );
      element.setAttribute("style", updated);
    }
  });
  return new XMLSerializer().serializeToString(doc);
}

async function openIconDetail(id) {
  selectedIcon = id;
  selectedSvg = "";
  $("iconDialogName").textContent = id.split(":").slice(1).join(":").replace(/[-_]/g, " ");
  $("iconDialogId").textContent = id;
  $("iconColor").value = "#ffffff";
  $("iconDialogImage").src = iconSvgUrl(id, "#ffffff");
  clearTimeout(dialogCloseTimer);
  iconDialog.classList.remove("closing");
  iconDialog.classList.add("show");
  document.documentElement.classList.add("modal-open");
  $("iconDownload").disabled = true;
  try {
    selectedSvg = await fetchIconSvg(id);
    refreshIconPreview();
    $("iconDownload").disabled = false;
  } catch {
    showToast("โหลดตัวอย่างไอคอนไม่สำเร็จ");
  }
}

function refreshIconPreview() {
  if (!selectedSvg) return;
  const svg = recolorSvg(selectedSvg, $("iconColor").value);
  const blobUrl = URL.createObjectURL(new Blob([svg], {type: "image/svg+xml;charset=utf-8"}));
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = blobUrl;
  $("iconDialogImage").src = blobUrl;
}

function closeIconDetail() {
  if (!iconDialog.classList.contains("show") || iconDialog.classList.contains("closing")) return;
  selectedIcon = null;
  selectedSvg = "";
  const finish = () => {
    iconDialog.classList.remove("show", "closing");
    document.documentElement.classList.remove("modal-open");
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = "";
    }
  };
  if (!canAnimate()) { finish(); return; }
  iconDialog.classList.add("closing");
  dialogCloseTimer = setTimeout(finish, 210);
}

async function downloadIconPng() {
  if (!selectedIcon || !selectedSvg) {
    showToast("กำลังโหลดไอคอน กรุณาลองอีกครั้ง");
    return;
  }
  const button = $("iconDownload");
  button.disabled = true;
  button.textContent = "กำลังสร้าง PNG...";
  let svgUrl = "";
  try {
    const svgText = recolorSvg(selectedSvg, $("iconColor").value);
    const svgBlob = new Blob([svgText], {type: "image/svg+xml;charset=utf-8"});
    svgUrl = URL.createObjectURL(svgBlob);
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = svgUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, 512, 512);
    const ratio = Math.min(512 / image.naturalWidth, 512 / image.naturalHeight);
    const width = image.naturalWidth * ratio;
    const height = image.naturalHeight * ratio;
    context.drawImage(image, (512 - width) / 2, (512 - height) / 2, width, height);
    const png = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!png) throw new Error("Could not export PNG");
    const pngUrl = URL.createObjectURL(png);
    const anchor = document.createElement("a");
    anchor.href = pngUrl;
    anchor.download = selectedIcon.replace(":", "-") + ".png";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1500);
    showToast("ดาวน์โหลด PNG แล้ว");
  } catch {
    showToast("สร้าง PNG ไม่สำเร็จ กรุณาลองอีกครั้ง");
  } finally {
    if (svgUrl) URL.revokeObjectURL(svgUrl);
    button.disabled = false;
    button.textContent = "ดาวโหลด PNG";
  }
}

menuButton.addEventListener("click", toggleMenu);
menuBackdrop.addEventListener("click", closeMenu);
document.querySelectorAll(".menu-tab").forEach(button => {
  button.addEventListener("click", () => changePage(button.dataset.page));
});
search.addEventListener("input", renderScripts);
$("back").addEventListener("click", showLibrary);
$("copyCode").addEventListener("click", () => {
  if (currentScript) copyText(currentScript.code, $("copyCode"));
});

function onIconQueryChange() {
  clearTimeout(iconSearchTimer);
  iconSearchTimer = setTimeout(() => runIconSearch(true), 400);
}
iconSearch.addEventListener("input", onIconQueryChange);
iconSearch.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    clearTimeout(iconSearchTimer);
    runIconSearch(true);
  }
});
$("iconSearchButton").addEventListener("click", () => {
  clearTimeout(iconSearchTimer);
  runIconSearch(true);
});
iconMoreButton.addEventListener("click", () => runIconSearch(false));
$("iconColor").addEventListener("input", refreshIconPreview);
$("iconDialogClose").addEventListener("click", closeIconDetail);
$("iconDialog").addEventListener("click", event => {
  if (event.target === $("iconDialog")) closeIconDetail();
});
$("iconDownload").addEventListener("click", downloadIconPng);
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeMenu();
    closeIconDetail();
  }
});


/* ------------------------------------------------------------------ */
/* Music player                                                        */
/* The <audio> element is the single source of truth. The UI only      */
/* mirrors its real state (play / pause / waiting / error events), so  */
/* a slow-loading track or a fast double tap can never leave the       */
/* button saying ON while nothing is playing.                          */
/* ------------------------------------------------------------------ */
const musicAudio = $("musicAudio");
const musicToggle = $("musicToggle");
const musicState = $("musicState");
const musicTrackList = $("musicTrackList");
const musicPlayer = musicToggle.closest(".music-player");
const musicTracks = (Array.isArray(window.BHK2MusicTracks) ? window.BHK2MusicTracks : [])
  .filter(track => track && track.src);
let activeMusicIndex = musicTracks.length ? 0 : -1;
let autoplayPending = false;   /* browser blocked autoplay: start on the first tap */

musicAudio.preload = "auto";
musicAudio.loop = true;
musicAudio.volume = 0.55;

/* small equalizer inside the ON/OFF button */
const musicEq = document.createElement("i");
musicEq.className = "eq";
musicEq.setAttribute("aria-hidden", "true");
musicEq.innerHTML = "<b></b><b></b><b></b>";
musicToggle.insertBefore(musicEq, musicState);

function isMusicPlaying() {
  return !musicAudio.paused && !musicAudio.ended && !musicAudio.error;
}

function updateMusicControls() {
  const playing = isMusicPlaying();
  const loading = playing && musicAudio.readyState < 3;
  musicState.textContent = playing ? "ON" : "OFF";
  musicToggle.classList.toggle("is-on", playing);
  musicToggle.classList.toggle("is-loading", loading);
  musicPlayer.classList.toggle("is-playing", playing);
  musicToggle.setAttribute("aria-pressed", String(playing));
  musicToggle.setAttribute("aria-label", playing ? "ปิดเพลง" : "เปิดเพลง");
  musicTrackList.querySelectorAll(".music-track").forEach((button, index) => {
    const selected = index === activeMusicIndex;
    button.classList.toggle("active", selected);
    button.classList.toggle("playing", selected && playing);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function updateMediaSession() {
  if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
  const track = musicTracks[activeMusicIndex];
  if (!track) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || "Track " + (activeMusicIndex + 1),
      artist: "BHK2 Mambo"
    });
  } catch { /* optional feature */ }
}

function loadMusicTrack(index) {
  const track = musicTracks[index];
  if (!track) return false;
  activeMusicIndex = index;
  musicAudio.src = track.src;          /* assigning src starts loading; no extra load() call */
  updateMediaSession();
  return true;
}

function startMusic(isAutoplayAttempt = false) {
  let request;
  try { request = musicAudio.play(); } catch { request = null; }
  updateMusicControls();
  if (!request || typeof request.catch !== "function") return;
  request.catch(error => {
    /* AbortError = a newer tap interrupted this request. That is normal, stay silent. */
    if (error && error.name === "AbortError") return;
    updateMusicControls();
    if (error && error.name === "NotAllowedError") {
      if (isAutoplayAttempt) {
        autoplayPending = true;
        showToast("แตะหน้าจอหนึ่งครั้งเพื่อเริ่มเพลง");
      } else {
        showToast("เบราว์เซอร์ไม่อนุญาตให้เล่นเสียง แตะอีกครั้งเพื่อลองใหม่");
      }
      return;
    }
    showToast("เล่นเพลงไม่สำเร็จ ตรวจสอบไฟล์เพลงอีกครั้ง");
  });
}

function selectMusicTrack(index) {
  if (!musicTracks[index]) return;
  autoplayPending = false;
  if (index === activeMusicIndex && musicAudio.src && !musicAudio.error) {
    if (musicAudio.paused) startMusic();      /* same track: just make sure it is playing */
    return;
  }
  musicAudio.pause();
  loadMusicTrack(index);
  startMusic();
}

function toggleMusic() {
  if (activeMusicIndex < 0) return;
  autoplayPending = false;
  if (isMusicPlaying()) {
    musicAudio.pause();
    return;
  }
  if (!musicAudio.src || musicAudio.error) loadMusicTrack(activeMusicIndex);
  startMusic();
}

function renderMusicTracks() {
  musicTrackList.replaceChildren();
  musicTracks.forEach((track, index) => {
    const number = String(index + 1).padStart(2, "0");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "music-track";
    button.textContent = number;
    button.title = track.title || "Track " + number;
    button.setAttribute("aria-label", "เล่นเพลงลำดับ " + number + (track.title ? " — " + track.title : ""));
    button.setAttribute("aria-pressed", String(index === activeMusicIndex));
    button.addEventListener("click", () => selectMusicTrack(index));
    musicTrackList.appendChild(button);
  });
  musicToggle.disabled = musicTracks.length === 0;
  if (activeMusicIndex >= 0) loadMusicTrack(activeMusicIndex);
  updateMusicControls();
}

/* First tap anywhere starts the music when the browser blocked autoplay.
   click/touchend/keydown are the events mobile browsers accept as a "user gesture". */
function unlockAutoplayAfterInteraction(event) {
  if (!autoplayPending) return;
  const target = event.target;
  if (target && typeof target.closest === "function" && target.closest("#musicToggle, .music-track")) return;
  autoplayPending = false;
  if (musicAudio.paused) startMusic();
}

["play", "playing", "pause", "waiting", "stalled", "canplay", "ended", "emptied"].forEach(name => {
  musicAudio.addEventListener(name, updateMusicControls);
});
musicAudio.addEventListener("error", () => {
  updateMusicControls();
  const track = musicTracks[activeMusicIndex];
  showToast("โหลดเพลงไม่ได้" + (track && track.title ? ": " + track.title : ""));
});
musicToggle.addEventListener("click", toggleMusic);
["click", "touchend", "keydown"].forEach(name => {
  document.addEventListener(name, unlockAutoplayAfterInteraction, { capture: true, passive: true });
});

if ("mediaSession" in navigator) {
  try {
    navigator.mediaSession.setActionHandler("play", () => startMusic());
    navigator.mediaSession.setActionHandler("pause", () => musicAudio.pause());
    navigator.mediaSession.setActionHandler("previoustrack", () =>
      selectMusicTrack((activeMusicIndex - 1 + musicTracks.length) % musicTracks.length));
    navigator.mediaSession.setActionHandler("nexttrack", () =>
      selectMusicTrack((activeMusicIndex + 1) % musicTracks.length));
  } catch { /* optional feature */ }
}

renderMusicTracks();
if (musicTracks.length) startMusic(true);   /* try to start track 01 on page load */

/* Initial page remains Script. No automatic search and no Star query. */
renderScripts();
})();
