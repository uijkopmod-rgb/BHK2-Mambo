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
let toastTimer = null;
let iconSearchTimer = null;
let activeIconQueries = [];
let activeIconResults = new Set();
let selectedIcon = null;
let selectedSvg = "";
let previewObjectUrl = "";

const API_HOSTS = [
  "https://api.iconify.design",
  "https://api.simplesvg.com",
  "https://api.unisvg.com"
];
const ICON_LIMIT = 64;

/* Thai search aliases: map everyday Thai icon terms to Iconify's English keywords. */
const thaiIconTerms = {
  "หน้าหลัก":["home","house"], "บ้าน":["home","house"], "ที่พัก":["home","house"],
  "คน":["user","person"], "ผู้ใช้":["user","person"], "โปรไฟล์":["user","account","profile"],
  "บัญชี":["account","user"], "ค้นหา":["search","magnify"], "แว่นขยาย":["search","magnify"],
  "ตั้งค่า":["settings","gear"], "การตั้งค่า":["settings","gear"], "เฟือง":["gear","settings"],
  "หัวใจ":["heart","favorite"], "รัก":["heart","love"], "ถูกใจ":["heart","like"],
  "ดาว":["star"], "ดวงดาว":["star"], "ตา":["eye","visibility"], "ดวงตา":["eye","visibility"],
  "เมนู":["menu","bars","list"], "สามขีด":["menu","bars"], "ปิด":["close","cancel","x"],
  "เปิด":["open","external-link"], "กลับ":["arrow-left","back"], "ย้อนกลับ":["arrow-left","back"],
  "เล่น":["play"], "หยุด":["pause","stop"], "พัก":["pause"], "ถังขยะ":["trash","delete"],
  "ลบ":["delete","trash","minus"], "เพิ่ม":["plus","add"], "บวก":["plus","add"],
  "แก้ไข":["edit","pencil"], "ดินสอ":["pencil","edit"], "รูปภาพ":["image","photo"],
  "ภาพ":["image","photo"], "รูป":["image","photo"], "กล้อง":["camera"], "ถ่ายรูป":["camera"],
  "ไมค์":["microphone","mic"], "ไมโครโฟน":["microphone","mic"], "เสียง":["volume","sound"],
  "ลำโพง":["volume","speaker"], "ปิดเสียง":["mute","volume-off"], "ไวไฟ":["wifi","wireless"],
  "อินเทอร์เน็ต":["wifi","globe"], "โทรศัพท์":["phone","mobile"], "มือถือ":["smartphone","mobile"],
  "คอมพิวเตอร์":["computer","monitor"], "หน้าจอ":["monitor","screen"], "จอ":["monitor","screen"],
  "ล็อก":["lock"], "กุญแจ":["key","lock"], "ปลดล็อก":["unlock"], "โล่":["shield"],
  "รถ":["car","vehicle"], "รถยนต์":["car","vehicle"], "เครื่องบิน":["airplane","plane"],
  "อาหาร":["food","restaurant"], "กิน":["food","utensils"], "ลูกศร":["arrow"], "ขึ้น":["arrow-up"],
  "ลง":["arrow-down"], "ซ้าย":["arrow-left"], "ขวา":["arrow-right"], "เมฆ":["cloud"],
  "พระจันทร์":["moon"], "ดวงจันทร์":["moon"], "พระอาทิตย์":["sun"], "ดวงอาทิตย์":["sun"],
  "ไฟ":["flame","fire"], "น้ำ":["water","droplet"], "หยดน้ำ":["droplet","water"],
  "กระดิ่ง":["bell","notifications"], "แจ้งเตือน":["bell","notifications"],
  "ข้อความ":["message","chat"], "แชท":["chat","message"], "อีเมล":["mail","envelope"],
  "จดหมาย":["mail","envelope"], "ปฏิทิน":["calendar"], "วันที่":["calendar"],
  "เวลา":["clock","time"], "นาฬิกา":["clock","watch"], "จับเวลา":["timer","stopwatch"],
  "ดาวน์โหลด":["download"], "โหลด":["download"], "อัปโหลด":["upload"], "อัพโหลด":["upload"],
  "ไฟล์":["file"], "โฟลเดอร์":["folder"], "ลิงก์":["link"], "ลิงค์":["link"],
  "คัดลอก":["copy","clipboard"], "วาง":["paste","clipboard"], "โค้ด":["code","terminal"],
  "สคริปต์":["code","terminal"], "แชร์":["share"], "แบ่งปัน":["share"],
  "แผนที่":["map"], "สถานที่":["map-pin","location"], "ตำแหน่ง":["map-pin","location"],
  "หมุด":["map-pin","pin"], "ร้านค้า":["store","shop"], "ตะกร้า":["shopping-cart","cart"],
  "เงิน":["wallet","dollar"], "กระเป๋าเงิน":["wallet"], "กราฟ":["chart","analytics"],
  "สถิติ":["chart","analytics"], "ช่วยเหลือ":["help","question"], "คำถาม":["question","help"],
  "เตือน":["alert","warning"], "คำเตือน":["alert","warning"], "สำเร็จ":["check","success"],
  "ถูกต้อง":["check","check-circle"], "ผิดพลาด":["error","x-circle"], "ผิด":["x","close"],
  "ถูกใจ":["like","thumbs-up"], "นิ้วโป้ง":["thumbs-up"], "โลก":["globe","earth"],
  "ภาษา":["language","globe"], "โลกออนไลน์":["globe","internet"], "ดวงจันทร์":["moon"],
  "ปุ่ม":["button","toggle"], "สวิตช์":["toggle","switch"], "รายการ":["list"],
  "เรียงลำดับ":["sort"], "กรอง":["filter"], "ตัวกรอง":["filter"], "ปรับแต่ง":["sliders","tune"],
  "เลื่อน":["sliders","tune"], "ดาวน์โหลดรูป":["image","download"], "ถ้วยรางวัล":["trophy"],
  "เหรียญ":["coin"], "ของขวัญ":["gift"], "นาฬิกาทราย":["hourglass"], "แว่นตา":["glasses"],
  "หนังสือ":["book"], "สมุด":["book"], "ปากกา":["pen"], "ป้าย":["tag"], "ป้ายชื่อ":["tag"],
  "ปักหมุด":["pin","map-pin"], "เครื่องมือ":["tool","wrench"], "แปรง":["brush"],
  "สี":["palette","color"], "จานสี":["palette"], "แม่กุญแจ":["lock"], "ถัง":["archive","box"],
  "กล่อง":["box","package"], "บันทึก":["save"], "เซฟ":["save"], "ส่ง":["send"],
  "เครื่องหมายบวก":["plus"], "เครื่องหมายลบ":["minus"], "เครื่องหมายถูก":["check"],
  "เครื่องหมายกากบาท":["x","close"], "โหลดซ้ำ":["refresh","reload"], "รีเฟรช":["refresh","reload"]
};

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2100);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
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
    showToast(ok ? "คัดลอกสคริปต์แล้ว" : "คัดลอกไม่สำเร็จ");
  }
}

function renderScripts() {
  const query = search.value.trim().toLowerCase();
  const filtered = scripts.filter(item =>
    (item.name + " " + item.description).toLowerCase().includes(query)
  );
  grid.innerHTML = "";
  filtered.forEach(item => {
    const card = document.createElement("article");
    card.className = "card";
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
    const description = document.createElement("p");
    description.textContent = item.description;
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
    copy.addEventListener("click", () => copyText(item.code));

    actions.append(view, copy);
    body.append(tag, title, description, actions);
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
  $("detailDescription").textContent = item.description;
  $("detailCategory").textContent = "ROBLOX";
  code.textContent = item.code;
  library.hidden = true;
  detail.style.display = "block";
  window.scrollTo({top: 0, behavior: "smooth"});
}

function showLibrary() {
  detail.style.display = "none";
  library.hidden = false;
  window.scrollTo({top: 0, behavior: "smooth"});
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
  document.querySelectorAll(".menu-tab").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });
  hero.style.display = page === "scripts" ? "" : "none";
  library.hidden = page !== "scripts";
  detail.style.display = "none";
  iconPage.style.display = page === "icons" ? "block" : "none";
  $("topStatus").textContent = page === "icons" ? "ICON LIBRARY" : "SCRIPT LIBRARY";
  closeMenu();
  window.scrollTo({top: 0, behavior: "smooth"});
  if (page === "icons" && !iconSearch.value.trim()) {
    iconMessage.textContent = "พิมพ์คำค้นหาเพื่อค้นหาไอคอน";
    iconMessage.style.display = "block";
  }
}

/* Translate common Thai icon terms locally, then query Iconify's English search index. */
function resolveThaiTerms(raw) {
  let text = raw.toLowerCase().trim()
    .replace(/ไอคอน|ไอค่อน|รูปภาพ|ภาพ|ค้นหา|icon|icons/gi, " ")
    .replace(/[,:;!?()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const found = [];
  const keys = Object.keys(thaiIconTerms).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (text.includes(key)) {
      found.push(...thaiIconTerms[key]);
      text = text.replaceAll(key, " ");
    }
  }

  const english = text.match(/[a-z][a-z0-9-]*/g) || [];
  found.push(...english);

  const unique = [...new Set(found)].slice(0, 4);
  return unique;
}

async function fetchFromHost(host, query, start) {
  const url = host + "/search?query=" + encodeURIComponent(query) +
    "&limit=" + ICON_LIMIT + "&start=" + start;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Icon search request failed");
  return response.json();
}
async function iconifySearch(query, start) {
  let lastError;
  for (const host of API_HOSTS) {
    try { return await fetchFromHost(host, query, start); }
    catch (error) { lastError = error; }
  }
  throw lastError || new Error("Icon API unavailable");
}

async function runIconSearch(reset = true) {
  const raw = iconSearch.value.trim();
  if (!raw) {
    iconGrid.innerHTML = "";
    iconMessage.textContent = "พิมพ์คำค้นหาเพื่อค้นหาไอคอน";
    iconMessage.style.display = "block";
    iconMoreWrap.hidden = true;
    activeIconQueries = [];
    activeIconResults.clear();
    $("iconCount").textContent = "";
    return;
  }

  if (reset) {
    const terms = resolveThaiTerms(raw);
    if (!terms.length) {
      iconGrid.innerHTML = "";
      iconMessage.textContent = "ยังไม่พบคำแปลของคำนี้ ลองใช้คำที่ใกล้เคียงหรือภาษาอังกฤษ";
      iconMessage.style.display = "block";
      iconMoreWrap.hidden = true;
      return;
    }
    activeIconQueries = terms.map(query => ({query, start: 0, total: 0}));
    activeIconResults = new Set();
    iconGrid.innerHTML = "";
    $("iconCount").textContent = "";
  }

  iconMessage.textContent = "กำลังค้นหาไอคอน...";
  iconMessage.style.display = "block";
  iconMoreWrap.hidden = true;

  try {
    const pages = await Promise.all(activeIconQueries.map(async item => {
      const result = await iconifySearch(item.query, item.start);
      item.start += (result.icons || []).length;
      item.total = Number(result.total || 0);
      return result.icons || [];
    }));

    let added = 0;
    pages.flat().forEach(id => {
      if (activeIconResults.has(id)) return;
      activeIconResults.add(id);
      addIconItem(id);
      added++;
    });

    const totalShown = activeIconResults.size;
    $("iconCount").textContent = totalShown ? totalShown + " ICONS" : "";
    if (!totalShown) {
      iconMessage.textContent = "ไม่พบไอคอนที่ตรงกับคำค้นหา";
      iconMessage.style.display = "block";
    } else {
      iconMessage.style.display = "none";
    }

    const moreAvailable = activeIconQueries.some(item => item.start < item.total);
    iconMoreWrap.hidden = !moreAvailable;
    if (!added && moreAvailable) {
      iconMessage.textContent = "กำลังโหลดผลลัพธ์เพิ่มเติม...";
      iconMessage.style.display = "block";
    }
  } catch (error) {
    iconMessage.textContent = "เชื่อมต่อคลังไอคอนไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง";
    iconMessage.style.display = "block";
    showToast("โหลดคลัง Icon ไม่สำเร็จ");
  }
}

function iconSvgUrl(id, color = "#ffffff") {
  const parts = id.split(":");
  const prefix = parts.shift();
  const name = parts.join(":");
  return API_HOSTS[0] + "/" + encodeURIComponent(prefix) + "/" +
    name.split("/").map(encodeURIComponent).join("/") +
    ".svg?color=" + encodeURIComponent(color);
}

function addIconItem(id) {
  const parts = id.split(":");
  const name = parts.slice(1).join(":").replace(/-/g, " ");
  const item = document.createElement("button");
  item.type = "button";
  item.className = "icon-item";
  item.title = id;

  const preview = document.createElement("span");
  preview.className = "icon-item-preview";
  const image = document.createElement("img");
  image.loading = "lazy";
  image.alt = "";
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
      const response = await fetch(host + path);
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
  $("iconDialogName").textContent = id.split(":").slice(1).join(":").replace(/-/g, " ");
  $("iconDialogId").textContent = id;
  $("iconColor").value = "#ffffff";
  $("iconDialogImage").src = iconSvgUrl(id, "#ffffff");
  $("iconDialog").classList.add("show");
  try {
    selectedSvg = await fetchIconSvg(id);
    refreshIconPreview();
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
  $("iconDialog").classList.remove("show");
  selectedIcon = null;
  selectedSvg = "";
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = "";
  }
}

async function downloadIconPng() {
  if (!selectedIcon || !selectedSvg) {
    showToast("กำลังโหลดไอคอน กรุณาลองอีกครั้ง");
    return;
  }

  const button = $("iconDownload");
  button.disabled = true;
  button.textContent = "กำลังสร้าง PNG...";
  try {
    const svgText = recolorSvg(selectedSvg, $("iconColor").value);
    const svgBlob = new Blob([svgText], {type: "image/svg+xml;charset=utf-8"});
    const svgUrl = URL.createObjectURL(svgBlob);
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
    URL.revokeObjectURL(svgUrl);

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
  if (currentScript) copyText(currentScript.code);
});

function onIconQueryChange() {
  clearTimeout(iconSearchTimer);
  if (!iconSearch.value.trim()) {
    runIconSearch(true);
    return;
  }
  iconSearchTimer = setTimeout(() => runIconSearch(true), 450);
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

/* First load is always the original Script page. No automatic icon search. */
renderScripts();
})();
