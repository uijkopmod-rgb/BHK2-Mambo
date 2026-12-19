import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Socket } from "https://esm.sh/socket.io-client@4.8.4";

(() => {
  "use strict";

  const SUPABASE_URL = "https://bbnxgmkkprruqvpjjlnu.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_tjQboaKYjFukalFMfzvlBg_hUNBbj1_";
  const PLAYER_STORAGE_KEY = "bhk2-mambo-guest-player-v1";
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {persistSession:true, autoRefreshToken:true, detectSessionInUrl:false}
  });
  const $ = (id) => document.getElementById(id);

  let currentUserId = "";
  let currentUsername = "";
  let usernameReady = false;
  let saving = false;
  let checkTimer = null;
  let checkSequence = 0;
  let nameAvailable = false;

  function readStoredProfile() {
    try {
      return JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY) || "null") || {};
    } catch (_error) {
      return {};
    }
  }

  function saveStoredName(name) {
    try {
      const profile = readStoredProfile();
      localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify({
        ...profile,
        username:name,
        createdAt:profile.createdAt || new Date().toISOString()
      }));
    } catch (_error) {}
  }

  /* Keep the public name in the chess queue even if its local game module has an older copy. */
  const originalSocketEmit = Socket.prototype.emit;
  Socket.prototype.emit = function (eventName, ...args) {
    if (eventName === "queue:join" && args[0] && typeof args[0] === "object") {
      const savedName = readStoredProfile().username;
      if (typeof savedName === "string" && savedName.trim()) {
        args[0] = {...args[0], name:savedName.trim()};
      }
    }
    return originalSocketEmit.call(this, eventName, ...args);
  };

  function validUsername(value) {
    return /^[A-Za-z0-9_-]{3,24}$/.test(value);
  }

  function setStatus(message, state = "") {
    const node = $("usernameEditorStatus");
    if (!node) return;
    node.textContent = message;
    node.dataset.state = state;
  }

  function canRenameNow() {
    const chessGame = $("chessGame");
    const checkersGame = $("checkersGame");
    const chessStatus = $("onlineStatus")?.textContent || "";
    const checkersStatus = $("checkersOnlineStatus")?.textContent || "";
    const activeGame = (chessGame && !chessGame.hidden) || (checkersGame && !checkersGame.hidden);
    const searching = /(กำลังค้นหา|กำลังรอผู้เล่น|กำลังรอคู่แข่ง)/.test(chessStatus + " " + checkersStatus);
    return !activeGame && !searching;
  }

  function updateOwnNames(name) {
    ["accountUsername","chessLobbyName","selfName","checkersLobbyName","checkersSelfName"].forEach((id) => {
      const node = $(id);
      if (node) node.textContent = name;
    });

    const checkersAvatar = $("checkersSelfAvatar");
    if (checkersAvatar && !checkersAvatar.querySelector(".shared-profile-avatar-image")) {
      checkersAvatar.textContent = name.slice(-2);
    }
  }

  function updateOtherNames(oldName, newName) {
    if (!oldName || !newName || oldName === newName) return;
    ["opponentName","checkersOpponentName"].forEach((id) => {
      const node = $(id);
      if (node && node.textContent.trim() === oldName) node.textContent = newName;
    });
  }

  function applyOwnName(name) {
    const previousName = currentUsername;
    currentUsername = name;
    saveStoredName(name);
    updateOwnNames(name);
    window.dispatchEvent(new CustomEvent("bhk2:username-changed", {
      detail:{username:name, previousUsername:previousName}
    }));
  }

  function closeEditor() {
    const modal = $("usernameEditorModal");
    if (modal) modal.hidden = true;
    clearTimeout(checkTimer);
    checkSequence += 1;
  }

  function scheduleCheck() {
    clearTimeout(checkTimer);
    const sequence = ++checkSequence;
    const value = $("usernameEditorInput").value.trim();
    const saveButton = $("usernameEditorSave");
    nameAvailable = false;
    saveButton.disabled = true;

    if (!validUsername(value)) {
      setStatus("ใช้ตัวอักษรอังกฤษ ตัวเลข _ หรือ - จำนวน 3–24 ตัว", "error");
      return;
    }

    if (value.toLocaleLowerCase() === currentUsername.toLocaleLowerCase()) {
      nameAvailable = true;
      saveButton.disabled = false;
      setStatus("นี่คือชื่อผู้ใช้ปัจจุบันของคุณ", "available");
      return;
    }

    setStatus("กำลังตรวจสอบชื่อ...");
    checkTimer = setTimeout(async () => {
      try {
        const {data,error} = await supabase.rpc("is_username_available", {
          candidate_username:value
        });
        if (sequence !== checkSequence) return;
        if (error) throw error;

        nameAvailable = data === true;
        saveButton.disabled = !nameAvailable;
        setStatus(
          nameAvailable ? "ชื่อนี้สามารถใช้งานได้" : "ชื่อนี้มีผู้ใช้แล้ว กรุณาเลือกชื่ออื่น",
          nameAvailable ? "available" : "taken"
        );
      } catch (error) {
        if (sequence !== checkSequence) return;
        console.error("Username availability check failed:", error);
        const code = String(error?.code || "");
        if (code === "PGRST202") {
          setStatus("Supabase ยังไม่พบฟังก์ชันตรวจสอบชื่อ กรุณารัน SQL ฉบับแก้ไขแล้วรีเฟรช", "error");
        } else {
          setStatus(`ตรวจสอบชื่อไม่ได้${code ? ` (${code})` : ""}: ${String(error?.message || "เชื่อมต่อ Supabase ไม่สำเร็จ").slice(0, 110)}`, "error");
        }
      }
    }, 350);
  }

  async function saveUsername() {
    if (!usernameReady || saving) return;

    if (!canRenameNow()) {
      setStatus("จบเกมหรือออกจากคิวค้นหาก่อนจึงจะเปลี่ยนชื่อได้", "error");
      return;
    }

    const name = $("usernameEditorInput").value.trim();
    if (!validUsername(name) || !nameAvailable) return;

    const saveButton = $("usernameEditorSave");
    saving = true;
    saveButton.disabled = true;
    saveButton.textContent = "กำลังบันทึก...";
    setStatus("กำลังบันทึกชื่อผู้ใช้...");

    try {
      const {data,error} = await supabase.rpc("rename_player", {new_username:name});
      if (error) throw error;

      const savedName = typeof data === "string" && data ? data : name;
      const oldName = currentUsername;
      applyOwnName(savedName);
      updateOtherNames(oldName, savedName);
      closeEditor();

      const toast = $("toast");
      if (toast) {
        toast.textContent = "เปลี่ยนชื่อผู้ใช้เรียบร้อยแล้ว";
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 2300);
      }
    } catch (error) {
      console.error("Username update failed:", error);
      const message = String(error?.message || "");

      if (error?.code === "23505" || /USERNAME_TAKEN|duplicate key/i.test(message)) {
        nameAvailable = false;
        setStatus("ชื่อนี้มีผู้ใช้แล้ว กรุณาเลือกชื่ออื่น", "taken");
      } else if (/PLAYER_NOT_FOUND/i.test(message)) {
        setStatus("ไม่พบข้อมูลผู้เล่น กรุณารีเฟรชหน้าเว็บ", "error");
      } else if (/INVALID_USERNAME/i.test(message)) {
        setStatus("ชื่อผู้ใช้นี้ไม่ถูกต้อง", "error");
      } else if (error?.code === "PGRST202" || /could not find the function|schema cache/i.test(message)) {
        setStatus("Supabase ยังไม่โหลดฟังก์ชันบันทึกชื่อ กรุณารัน SQL ฉบับแก้ไข แล้วรีเฟรชหน้าเว็บ", "error");
      } else if (error?.code === "42501") {
        setStatus("ไม่มีสิทธิ์บันทึกชื่อ กรุณารัน SQL ฉบับแก้ไขในโปรเจกต์ Supabase ที่เว็บใช้อยู่", "error");
      } else {
        const code = String(error?.code || "UNKNOWN");
        const detail = String(error?.message || "ไม่ทราบสาเหตุ").replace(/\s+/g, " ").slice(0, 105);
        setStatus(`บันทึกไม่สำเร็จ (${code}): ${detail}`, "error");
      }
    } finally {
      saving = false;
      saveButton.textContent = "บันทึกชื่อ";
      if (!nameAvailable) saveButton.disabled = true;
    }
  }

  function createEditor() {
    const heading = $("accountUsername");
    if (!heading || $("usernameEditorModal")) return;

    const row = document.createElement("div");
    row.className = "username-heading-row";
    heading.parentNode.insertBefore(row, heading);
    row.appendChild(heading);

    const editButton = document.createElement("button");
    editButton.id = "editUsernameButton";
    editButton.className = "username-edit-button";
    editButton.type = "button";
    editButton.disabled = true;
    editButton.title = "เปลี่ยนชื่อผู้ใช้";
    editButton.setAttribute("aria-label", "เปลี่ยนชื่อผู้ใช้");
    editButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>';
    row.appendChild(editButton);

    if ($("signOutButton")) $("signOutButton").hidden = true;
    const note = document.querySelector("#accountSignedIn .guest-note");
    if (note) note.textContent = "ชื่อผู้ใช้นี้จะแสดงให้ผู้เล่นคนอื่นเห็น กดปุ่มรูปดินสอเพื่อเปลี่ยนชื่อ";

    const style = document.createElement("style");
    style.textContent = `
      .username-heading-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
      .username-heading-row h3{margin:0}
      .username-edit-button{display:inline-grid;place-items:center;width:31px;height:31px;padding:0;border:1px solid #555;border-radius:10px;background:linear-gradient(145deg,#303030,#171717);color:#fff;cursor:pointer;transition:transform .18s,border-color .18s}
      .username-edit-button:hover{transform:translateY(-1px);border-color:#aaa}
      .username-edit-button:disabled{opacity:.5;cursor:not-allowed}
      .username-edit-button svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
      .username-editor-modal{position:fixed;inset:0;z-index:10020;display:grid;place-items:center;padding:18px;background:#000d;backdrop-filter:blur(10px)}
      .username-editor-modal[hidden]{display:none}
      .username-editor-card{width:min(420px,100%);padding:21px;border:1px solid #4a4a4a;border-radius:19px;background:linear-gradient(150deg,#242424,#0d0d0d);color:#f5f5f5;box-shadow:0 28px 90px #000e}
      .username-editor-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
      .username-editor-kicker{display:block;margin-bottom:6px;color:#999;font-size:10px;letter-spacing:1.5px}
      .username-editor-title{margin:0;font-size:20px}
      .username-editor-close{width:35px;height:35px;border:1px solid #4b4b4b;border-radius:10px;background:#1a1a1a;color:#fff;font-size:22px;cursor:pointer}
      .username-editor-help{margin:13px 0 17px;color:#aaa;font-size:12px;line-height:1.6}
      .username-editor-label{display:block;margin-bottom:7px;color:#cfcfcf;font-size:12px}
      .username-editor-input{width:100%;height:47px;padding:0 13px;border:1px solid #4a4a4a;border-radius:11px;outline:none;background:#101010;color:#fff;font:inherit;font-size:15px}
      .username-editor-input:focus{border-color:#aaa;box-shadow:0 0 0 3px #ffffff12}
      .username-editor-status{min-height:21px;margin:9px 1px 13px;color:#aaa;font-size:11px}
      .username-editor-status[data-state="available"]{color:#79d69a}
      .username-editor-status[data-state="taken"],.username-editor-status[data-state="error"]{color:#ff8585}
      .username-editor-actions{display:flex;gap:9px}
      .username-editor-actions button{min-height:43px;flex:1;border:1px solid #555;border-radius:11px;background:#1c1c1c;color:#eee;font-size:12px;font-weight:600;cursor:pointer}
      .username-editor-actions .primary{border-color:#eee;background:linear-gradient(145deg,#fff,#c9c9c9);color:#111}
      .username-editor-actions button:disabled{opacity:.45;cursor:not-allowed}
      .username-editor-note{margin:12px 0 0;color:#777;font-size:10px;line-height:1.5}
      @media(max-width:480px){.username-editor-card{padding:17px;border-radius:16px}}
    `;
    document.head.appendChild(style);

    const modal = document.createElement("div");
    modal.className = "username-editor-modal";
    modal.id = "usernameEditorModal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "usernameEditorTitle");
    modal.innerHTML = `
      <section class="username-editor-card">
        <div class="username-editor-header">
          <div><span class="username-editor-kicker">PLAYER PROFILE</span><h3 class="username-editor-title" id="usernameEditorTitle">เปลี่ยนชื่อผู้ใช้</h3></div>
          <button class="username-editor-close" id="usernameEditorClose" type="button" aria-label="ปิด">×</button>
        </div>
        <p class="username-editor-help">ตั้งชื่อที่ต้องการ ระบบจะตรวจสอบชื่อซ้ำก่อนบันทึก ชื่อใหม่จะแสดงให้ผู้เล่นคนอื่นเห็นด้วย</p>
        <label class="username-editor-label" for="usernameEditorInput">ชื่อผู้ใช้ใหม่</label>
        <input class="username-editor-input" id="usernameEditorInput" type="text" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ใช้ A-Z, 0-9, _ หรือ -">
        <p class="username-editor-status" id="usernameEditorStatus" aria-live="polite">ความยาว 3–24 ตัวอักษร</p>
        <div class="username-editor-actions">
          <button type="button" id="usernameEditorCancel">ยกเลิก</button>
          <button type="button" class="primary" id="usernameEditorSave" disabled>บันทึกชื่อ</button>
        </div>
        <p class="username-editor-note">ไม่ต้องใช้รหัสผ่าน ระบบจะจำผู้เล่นผ่านบัญชีผู้เล่นแบบไม่ต้องสมัครบนอุปกรณ์นี้</p>
      </section>`;
    document.body.appendChild(modal);

    editButton.addEventListener("click", () => {
      if (!usernameReady) return;
      if (!canRenameNow()) {
        modal.hidden = false;
        setStatus("จบเกมหรือออกจากคิวค้นหาก่อนจึงจะเปลี่ยนชื่อได้", "error");
        return;
      }

      $("usernameEditorInput").value = currentUsername;
      modal.hidden = false;
      $("usernameEditorSave").disabled = true;
      scheduleCheck();
      $("usernameEditorInput").focus();
      $("usernameEditorInput").select();
    });

    $("usernameEditorClose").addEventListener("click", closeEditor);
    $("usernameEditorCancel").addEventListener("click", closeEditor);
    $("usernameEditorInput").addEventListener("input", scheduleCheck);
    $("usernameEditorSave").addEventListener("click", saveUsername);
    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeEditor();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) closeEditor();
    });
  }

  async function waitForUser() {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const {data,error} = await supabase.auth.getSession();
      if (error) throw error;
      if (data?.session?.user?.id) return data.session.user;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error("ไม่พบเซสชันผู้เล่นแบบไม่ต้องสมัคร");
  }

  async function loadPlayerName(user) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const {data,error} = await supabase
        .from("players")
        .select("username")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      if (data?.username) return data.username;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error("ไม่พบข้อมูลผู้เล่นในฐานข้อมูล");
  }

  async function init() {
    createEditor();

    try {
      const user = await waitForUser();
      currentUserId = user.id;
      currentUsername = await loadPlayerName(user);
      saveStoredName(currentUsername);
      updateOwnNames(currentUsername);
      usernameReady = true;

      if ($("editUsernameButton")) $("editUsernameButton").disabled = false;

      const ownNameNodes = ["accountUsername","chessLobbyName","selfName","checkersLobbyName","checkersSelfName"]
        .map((id) => $(id))
        .filter(Boolean);

      ownNameNodes.forEach((node) => {
        const observer = new MutationObserver(() => {
          if (node.textContent.trim() !== currentUsername) node.textContent = currentUsername;
        });
        observer.observe(node, {childList:true, characterData:true, subtree:true});
      });

      supabase.channel("bhk2-public-usernames")
        .on("postgres_changes", {
          event:"UPDATE",
          schema:"public",
          table:"players"
        }, (payload) => {
          const oldName = payload?.old?.username;
          const newName = payload?.new?.username;
          if (!newName) return;

          if (payload?.new?.user_id === currentUserId) {
            currentUsername = newName;
            saveStoredName(newName);
            updateOwnNames(newName);
          } else if (oldName && oldName !== newName) {
            updateOtherNames(oldName, newName);
          }
        })
        .subscribe();
    } catch (error) {
      console.error("Username system initialization failed:", error);
      if ($("editUsernameButton")) {
        $("editUsernameButton").disabled = true;
        $("editUsernameButton").title = "ระบบเปลี่ยนชื่อยังเชื่อมต่อไม่สำเร็จ";
      }
      if ($("accountGuestLabel")) {
        $("accountGuestLabel").textContent = "ระบบเปลี่ยนชื่อยังไม่พร้อม กรุณาตรวจสอบ Supabase และ SQL";
      }
    }
  }

  init();
})();
