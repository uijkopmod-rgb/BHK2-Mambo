import { Chess } from "https://esm.sh/chess.js@1.4.0";
import { io } from "https://esm.sh/socket.io-client@4.8.4";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

(() => {
  "use strict";

  const SOCKET_URL = "https://bhk2-chess.onrender.com";
  const PLAYER_STORAGE_KEY = "bhk2-mambo-guest-player-v1";
  const SUPABASE_URL = "https://bbnxgmkkprruqvpjjlnu.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_tjQboaKYjFukalFMfzvlBg_hUNBbj1_";
  const AVATAR_BUCKET = "player-avatars";
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: false}
  });
  const $ = id => document.getElementById(id);

  const glyphs = {
    w: {k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙"},
    b: {k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟"}
  };
  const pieceNames = {k: "ขุน", q: "ควีน", r: "เรือ", b: "บิชอป", n: "ม้า", p: "เบี้ย"};

  let profile = loadGuestProfile();
  let socket = null;
  let game = null;
  let gameMode = "bot";
  let botDifficulty = "normal";
  let selectedSquare = null;
  let legalTargets = [];
  let onlineMatch = null;
  let onlineEnded = false;
  let queueActive = false;
  let pendingQueueStart = false;
  let gameBusy = false;
  let lastMove = null;
  let botTimer = null;
  let pendingPromotion = null;
  let toastTimer = null;
  let matchCountdownInterval = null;
  let matchCountdownDeadline = 0;
  let supabaseUser = null;
  let avatarPath = null;
  let avatarReady = false;
  let cropObjectUrl = null;
  let cropBaseScale = 1;
  let cropZoom = 1;
  let cropLeft = 0;
  let cropTop = 0;
  let cropWidth = 0;
  let cropHeight = 0;
  let cropStageSize = 0;
  let cropDrag = null;

  function randomGuestName() {
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    return "BHK-" + String(bytes[0] % 1000000).padStart(6, "0");
  }

  function loadGuestProfile() {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY) || "null");
      if (saved && /^BHK-\d{6}$/.test(saved.username || "")) return saved;
    } catch (_error) {}
    const created = {username: randomGuestName(), createdAt: new Date().toISOString()};
    saveGuestProfile(created);
    return created;
  }

  function saveGuestProfile(value) {
    try { localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(value)); } catch (_error) {}
  }

  function avatarData(name) {
    const letters = String(name || "BHK").slice(-2);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="#262626"/><circle cx="64" cy="64" r="58" fill="none" stroke="#777" stroke-width="3"/><text x="64" y="77" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="700" fill="#fff">${letters}</text></svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function ensureAvatarEditorUI() {
    const avatar = $("accountAvatar");
    if (!avatar) return;

    if (!$("editAvatarButton")) {
      let wrap = avatar.closest(".account-avatar-wrap");
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.className = "account-avatar-wrap";
        avatar.parentNode.insertBefore(wrap, avatar);
        wrap.appendChild(avatar);
      }

      const editButton = document.createElement("button");
      editButton.className = "avatar-edit-button";
      editButton.id = "editAvatarButton";
      editButton.type = "button";
      editButton.disabled = true;
      editButton.setAttribute("aria-label", "เปลี่ยนรูปโปรไฟล์");
      editButton.title = "เปลี่ยนรูปโปรไฟล์";
      editButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>';
      wrap.appendChild(editButton);
    }

    if (!$("avatarFileInput")) {
      const input = document.createElement("input");
      input.id = "avatarFileInput";
      input.className = "visually-hidden-input";
      input.type = "file";
      input.accept = "image/jpeg,image/png,image/webp";
      input.setAttribute("aria-label", "เลือกรูปโปรไฟล์");
      document.body.appendChild(input);
    }

    if (!$("avatarEditorModal")) {
      const modal = document.createElement("div");
      modal.className = "avatar-editor-modal";
      modal.id = "avatarEditorModal";
      modal.hidden = true;
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "avatarEditorTitle");
      modal.innerHTML = `
        <div class="avatar-editor-card">
          <div class="avatar-editor-header">
            <div><span class="chess-kicker">PLAYER PROFILE</span><h3 id="avatarEditorTitle">เปลี่ยนรูปโปรไฟล์</h3></div>
            <button class="avatar-editor-close" id="avatarEditorClose" type="button" aria-label="ปิด">×</button>
          </div>
          <p class="avatar-editor-help">จัดรูปให้อยู่ในกรอบสี่เหลี่ยม ลากรูปเพื่อเลือกตำแหน่ง และเลื่อนแถบเพื่อซูม</p>
          <div class="avatar-crop-stage" id="avatarCropStage"><img id="avatarCropImage" alt="ตัวอย่างการครอปรูปโปรไฟล์" draggable="false"></div>
          <label class="avatar-zoom-control" for="avatarZoom"><span>ซูม</span><input id="avatarZoom" type="range" min="100" max="300" step="1" value="100"><span id="avatarZoomValue">100%</span></label>
          <button class="btn secondary avatar-choose-another" id="avatarChooseAnother" type="button">เลือกรูปอื่น</button>
          <div class="avatar-editor-actions">
            <button class="btn secondary" id="avatarCancelButton" type="button">ยกเลิก</button>
            <button class="btn" id="avatarSaveButton" type="button">บันทึกรูปโปรไฟล์</button>
          </div>
          <p class="avatar-editor-status" id="avatarEditorStatus" aria-live="polite"></p>
        </div>`;
      document.body.appendChild(modal);
    }
  }

  function currentAvatarUrl() {
    if (avatarPath) {
      return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(avatarPath).data.publicUrl;
    }
    return avatarData(profile.username);
  }

  function updateProfileUI() {
    const name = profile.username;
    const avatar = currentAvatarUrl();
    $("accountAvatar").src = avatar;
    $("accountUsername").textContent = name;
    $("chessLobbyAvatar").src = avatar;
    $("chessLobbyName").textContent = name;
    $("selfAvatar").src = avatar;
    $("selfName").textContent = name;
    const editButton = $("editAvatarButton");
    if (editButton) {
      editButton.disabled = false;
      editButton.title = avatarReady ? "เปลี่ยนรูปโปรไฟล์" : "ระบบโปรไฟล์ยังเชื่อมต่อไม่สำเร็จ";
      editButton.setAttribute("aria-disabled", String(!avatarReady));
    }
  }

  async function createPlayerRow(user) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const {error} = await supabase.from("players").insert({
        user_id: user.id,
        username: profile.username
      });
      if (!error) return;
      if (error.code === "23505" && attempt < 5) {
        profile = {username: randomGuestName(), createdAt: new Date().toISOString()};
        saveGuestProfile(profile);
        continue;
      }
      throw error;
    }
    throw new Error("ไม่สามารถสร้างรหัสผู้เล่นที่ไม่ซ้ำได้");
  }

  function describeProfileError(error, step) {
    const code = String(error?.code || error?.status || "");
    const rawMessage = String(error?.message || error || "Unknown error");
    const message = rawMessage.toLowerCase();
    let hint = "";

    if (code === "42P01" || code === "PGRST205" || message.includes("could not find the table") || (message.includes("relation") && message.includes("does not exist"))) {
      hint = "ไม่พบตาราง players — ให้นำไฟล์ SQL ชุดใหม่ไปรันใน Supabase SQL Editor";
    } else if (code === "42501" || message.includes("row-level security") || message.includes("permission denied")) {
      hint = "สิทธิ์ฐานข้อมูลไม่อนุญาต — ให้รันไฟล์ SQL ชุดใหม่อีกครั้ง";
    } else if (message.includes("anonymous") && (message.includes("disabled") || message.includes("not enabled"))) {
      hint = "ยังไม่ได้เปิด Allow anonymous sign-ins หรือยังไม่ได้กด Save changes";
    } else if (message.includes("invalid api key") || code === "401") {
      hint = "Project URL หรือ Publishable Key ไม่ถูกต้อง หรือไม่ใช่คู่ของโปรเจกต์เดียวกัน";
    } else if (message.includes("fetch") || message.includes("network") || message.includes("failed to fetch")) {
      hint = "เชื่อมต่อเครือข่าย Supabase ไม่สำเร็จ ลองรีเฟรชเว็บและตรวจอินเทอร์เน็ต";
    }

    const detail = [step, hint || rawMessage, code ? `รหัส ${code}` : ""].filter(Boolean).join(" · ");
    return {display: detail.slice(0, 220), detail: `${detail} | ${rawMessage}`};
  }

  async function initProfileBackend() {
    let step = "ตรวจสอบการตั้งค่า";
    try {
      if (!SUPABASE_URL.startsWith("https://") || !SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_")) {
        throw new Error("Project URL หรือ Publishable Key ยังไม่ถูกตั้งค่า");
      }

      step = "ตรวจสอบเซสชันผู้เล่น";
      const {data: sessionData, error: sessionError} = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      let user = sessionData.session?.user || null;

      if (!user) {
        step = "สร้างบัญชีผู้เล่นแบบไม่ต้องสมัคร";
        const {data, error} = await supabase.auth.signInAnonymously();
        if (error) throw error;
        user = data?.user || data?.session?.user || null;
      }
      if (!user?.id) throw new Error("Supabase ไม่ส่งข้อมูลผู้เล่นกลับมา");
      supabaseUser = user;

      step = "อ่านข้อมูลจากตาราง players";
      const {data: existingPlayer, error: playerError} = await supabase
        .from("players")
        .select("username, avatar_path")
        .eq("user_id", user.id)
        .maybeSingle();
      if (playerError) throw playerError;

      if (existingPlayer) {
        profile.username = existingPlayer.username;
        saveGuestProfile(profile);
        avatarPath = existingPlayer.avatar_path || null;
      } else {
        step = "สร้างข้อมูลผู้เล่นในตาราง players";
        await createPlayerRow(user);
        avatarPath = null;
      }

      avatarReady = true;
      $("accountGuestLabel").textContent = "บัญชีผู้เล่นเชื่อมต่อแล้ว · รูปโปรไฟล์ซิงก์กับผู้เล่นคนอื่น";
      $("accountGuestLabel").removeAttribute("title");
      updateProfileUI();
    } catch (error) {
      avatarReady = false;
      const diagnostic = describeProfileError(error, step);
      $("accountGuestLabel").textContent = `เชื่อมต่อไม่สำเร็จ: ${diagnostic.display}`;
      $("accountGuestLabel").title = diagnostic.detail;
      updateProfileUI();
      console.error("BHK2 profile connection error:", {step, error});
    }
  }

  async function loadAvatarForPlayer(username, imageElement) {
    if (!avatarReady || !username || !imageElement) return;
    try {
      const {data, error} = await supabase
        .from("players")
        .select("avatar_path")
        .eq("username", username)
        .maybeSingle();
      if (!error && data?.avatar_path) {
        imageElement.src = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(data.avatar_path).data.publicUrl;
      }
    } catch (_error) {}
  }

  function clampCropPosition() {
    cropLeft = Math.min(0, Math.max(cropStageSize - cropWidth, cropLeft));
    cropTop = Math.min(0, Math.max(cropStageSize - cropHeight, cropTop));
  }

  function applyCropTransform() {
    const image = $("avatarCropImage");
    if (!image || !image.naturalWidth) return;
    clampCropPosition();
    image.style.width = `${cropWidth}px`;
    image.style.height = `${cropHeight}px`;
    image.style.left = `${cropLeft}px`;
    image.style.top = `${cropTop}px`;
  }

  function setCropZoom(nextZoom) {
    const image = $("avatarCropImage");
    if (!image?.naturalWidth) return;
    const centerRatioX = (cropStageSize / 2 - cropLeft) / cropWidth;
    const centerRatioY = (cropStageSize / 2 - cropTop) / cropHeight;
    cropZoom = nextZoom;
    cropWidth = image.naturalWidth * cropBaseScale * cropZoom;
    cropHeight = image.naturalHeight * cropBaseScale * cropZoom;
    cropLeft = cropStageSize / 2 - centerRatioX * cropWidth;
    cropTop = cropStageSize / 2 - centerRatioY * cropHeight;
    applyCropTransform();
    $("avatarZoomValue").textContent = `${Math.round(cropZoom * 100)}%`;
  }

  function closeAvatarEditor() {
    $("avatarEditorModal").hidden = true;
    $("avatarCropImage").removeAttribute("src");
    cropDrag = null;
    if (cropObjectUrl) URL.revokeObjectURL(cropObjectUrl);
    cropObjectUrl = null;
    $("avatarEditorStatus").textContent = "";
  }

  function openAvatarEditor(file) {
    if (cropObjectUrl) URL.revokeObjectURL(cropObjectUrl);
    cropObjectUrl = URL.createObjectURL(file);
    const image = $("avatarCropImage");
    $("avatarEditorStatus").textContent = "กำลังเตรียมรูปภาพ...";
    $("avatarZoom").value = "100";
    $("avatarZoomValue").textContent = "100%";
    $("avatarEditorModal").hidden = false;
    image.onload = () => {
      cropStageSize = $("avatarCropStage").clientWidth;
      cropBaseScale = Math.max(cropStageSize / image.naturalWidth, cropStageSize / image.naturalHeight);
      cropZoom = 1;
      cropWidth = image.naturalWidth * cropBaseScale;
      cropHeight = image.naturalHeight * cropBaseScale;
      cropLeft = (cropStageSize - cropWidth) / 2;
      cropTop = (cropStageSize - cropHeight) / 2;
      applyCropTransform();
      $("avatarEditorStatus").textContent = "ลากรูปเพื่อจัดตำแหน่ง หรือเลื่อนแถบเพื่อซูม";
    };
    image.onerror = () => { $("avatarEditorStatus").textContent = "เปิดรูปภาพนี้ไม่ได้ ลองเลือกรูปอื่น"; };
    image.src = cropObjectUrl;
  }

  function chooseAvatarFile() {
    if (!avatarReady || !supabaseUser) {
      showToast("ระบบโปรไฟล์ยังเชื่อมต่อ Supabase ไม่สำเร็จ");
      return;
    }
    $("avatarFileInput").click();
  }

  async function saveCroppedAvatar() {
    if (!supabaseUser || !avatarReady) {
      showToast("ระบบโปรไฟล์ยังไม่พร้อมใช้งาน");
      return;
    }
    const image = $("avatarCropImage");
    if (!image?.naturalWidth || !cropStageSize) return;
    const saveButton = $("avatarSaveButton");
    saveButton.disabled = true;
    saveButton.textContent = "กำลังบันทึก...";
    $("avatarEditorStatus").textContent = "กำลังอัปโหลดรูปโปรไฟล์...";
    let newPath = null;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("อุปกรณ์นี้ไม่สามารถประมวลผลรูปได้");
      const outputScale = canvas.width / cropStageSize;
      context.drawImage(
        image,
        cropLeft * outputScale,
        cropTop * outputScale,
        cropWidth * outputScale,
        cropHeight * outputScale
      );
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.9));
      if (!blob || blob.type !== "image/webp") throw new Error("เบราว์เซอร์นี้ยังไม่รองรับการบันทึกรูปแบบ WebP");
      const file = new File([blob], "avatar.webp", {type: "image/webp"});
      newPath = `${supabaseUser.id}/avatar-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.webp`;
      const {error: uploadError} = await supabase.storage.from(AVATAR_BUCKET).upload(newPath, file, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false
      });
      if (uploadError) throw uploadError;
      const {error: updateError} = await supabase
        .from("players")
        .update({avatar_path: newPath})
        .eq("user_id", supabaseUser.id);
      if (updateError) throw updateError;

      const previousPath = avatarPath;
      avatarPath = newPath;
      updateProfileUI();
      closeAvatarEditor();
      showToast("เปลี่ยนรูปโปรไฟล์เรียบร้อยแล้ว");
      if (previousPath) {
        const {error: removeError} = await supabase.storage.from(AVATAR_BUCKET).remove([previousPath]);
        if (removeError) console.warn("Old avatar cleanup skipped:", removeError);
      }
    } catch (error) {
      if (newPath) await supabase.storage.from(AVATAR_BUCKET).remove([newPath]).catch(() => {});
      console.error("Avatar upload error:", error);
      $("avatarEditorStatus").textContent = error.message || "อัปโหลดรูปไม่สำเร็จ ลองอีกครั้ง";
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "บันทึกรูปโปรไฟล์";
    }
  }

  function initAvatarEditor() {
    $("editAvatarButton")?.addEventListener("click", chooseAvatarFile);
    $("avatarChooseAnother")?.addEventListener("click", chooseAvatarFile);
    $("avatarFileInput")?.addEventListener("change", event => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        showToast("เลือกรูป JPG, PNG หรือ WebP เท่านั้น");
        return;
      }
      if (file.size > 12 * 1024 * 1024) {
        showToast("รูปต้นฉบับต้องมีขนาดไม่เกิน 12 MB");
        return;
      }
      openAvatarEditor(file);
    });
    $("avatarZoom")?.addEventListener("input", event => setCropZoom(Number(event.target.value) / 100));
    const stage = $("avatarCropStage");
    stage?.addEventListener("pointerdown", event => {
      if (!$("avatarCropImage").naturalWidth) return;
      cropDrag = {pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: cropLeft, top: cropTop};
      stage.setPointerCapture(event.pointerId);
    });
    stage?.addEventListener("pointermove", event => {
      if (!cropDrag || cropDrag.pointerId !== event.pointerId) return;
      cropLeft = cropDrag.left + event.clientX - cropDrag.x;
      cropTop = cropDrag.top + event.clientY - cropDrag.y;
      applyCropTransform();
    });
    const stopDrag = event => { if (cropDrag?.pointerId === event.pointerId) cropDrag = null; };
    stage?.addEventListener("pointerup", stopDrag);
    stage?.addEventListener("pointercancel", stopDrag);
    $("avatarSaveButton")?.addEventListener("click", saveCroppedAvatar);
    $("avatarCancelButton")?.addEventListener("click", closeAvatarEditor);
    $("avatarEditorClose")?.addEventListener("click", closeAvatarEditor);
    $("avatarEditorModal")?.addEventListener("click", event => {
      if (event.target === $("avatarEditorModal")) closeAvatarEditor();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !$("avatarEditorModal").hidden) closeAvatarEditor();
    });
  }

  function showToast(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function setOnlineMessage(message) {
    const node = $("onlineStatus");
    if (node) node.textContent = message;
  }

  function setTurnStatus(message, state = "") {
    const node = $("chessTurnStatus");
    if (!node) return;
    node.textContent = message;
    node.dataset.state = state;
  }

  function clearSelection() {
    selectedSquare = null;
    legalTargets = [];
    pendingPromotion = null;
    const picker = $("promotionPicker");
    if (picker) picker.hidden = true;
  }

  function showLobby() {
    $("chessLobby").hidden = false;
    $("chessGame").hidden = true;
    $("findOpponentButton").disabled = !socket?.connected;
    $("cancelSearchButton").hidden = true;
    $("resignChessButton").hidden = true;
  }

  function showGame() {
    $("chessLobby").hidden = true;
    $("chessGame").hidden = false;
  }

  function mySide() {
    if (gameMode === "bot") return "w";
    return onlineMatch?.color === "black" ? "b" : "w";
  }

  function updateGameStatus() {
    if (!game) return;
    if (onlineEnded) return;
    if (game.isCheckmate()) {
      setTurnStatus("รุกฆาต · " + (game.turn() === "w" ? "ฝ่ายดำ" : "ฝ่ายขาว") + " ชนะ", "finished");
      return;
    }
    if (game.isStalemate()) return setTurnStatus("เสมอ · อับจน", "draw");
    if (game.isThreefoldRepetition()) return setTurnStatus("เสมอ · เดินซ้ำสามครั้ง", "draw");
    if (game.isInsufficientMaterial()) return setTurnStatus("เสมอ · หมากไม่พอรุกฆาต", "draw");
    if (game.isDraw()) return setTurnStatus("เสมอ", "draw");
    if (game.isCheck()) {
      setTurnStatus("รุก! " + (game.turn() === "w" ? "ฝ่ายขาว" : "ฝ่ายดำ") + " ต้องแก้รุก", "check");
      return;
    }
    if (gameMode === "bot") {
      setTurnStatus(game.turn() === "w" ? "ถึงตาคุณเดิน" : "บอทกำลังคิด...", game.turn() === "w" ? "your-turn" : "waiting");
    } else {
      const isMyTurn = game.turn() === mySide();
      setTurnStatus(isMyTurn ? "ถึงตาคุณเดิน" : "รอคู่แข่งเดิน...", isMyTurn ? "your-turn" : "waiting");
    }
  }

  function renderMoveList() {
    const list = $("chessMoveList");
    if (!list || !game) return;
    list.replaceChildren();
    const history = game.history();
    for (let index = 0; index < history.length; index += 2) {
      const row = document.createElement("li");
      const number = document.createElement("span");
      const white = document.createElement("strong");
      const black = document.createElement("strong");
      number.textContent = String(index / 2 + 1) + ".";
      white.textContent = history[index] || "";
      black.textContent = history[index + 1] || "";
      row.append(number, white, black);
      list.appendChild(row);
    }
    list.scrollTop = list.scrollHeight;
  }

  function findKingSquare(color) {
    const board = game.board();
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece && piece.type === "k" && piece.color === color) return "abcdefgh"[col] + String(8 - row);
      }
    }
    return null;
  }

  function renderBoard() {
    if (!game) return;
    const boardElement = $("chessBoard");
    const matrix = game.board();
    const flipped = gameMode === "online" && onlineMatch?.color === "black";
    boardElement.replaceChildren();
    boardElement.classList.toggle("board-flipped", Boolean(flipped));
    const fileLabels = $("chessFileLabels");
    if (fileLabels) {
      fileLabels.replaceChildren();
      (flipped ? "hgfedcba" : "abcdefgh").split("").forEach(file => {
        const label = document.createElement("span");
        label.textContent = file;
        fileLabels.appendChild(label);
      });
    }
    const checkedKing = game.isCheck() ? findKingSquare(game.turn()) : null;

    for (let displayRow = 0; displayRow < 8; displayRow++) {
      const actualRow = flipped ? 7 - displayRow : displayRow;
      for (let displayCol = 0; displayCol < 8; displayCol++) {
        const actualCol = flipped ? 7 - displayCol : displayCol;
        const piece = matrix[actualRow][actualCol];
        const squareName = "abcdefgh"[actualCol] + String(8 - actualRow);
        const square = document.createElement("button");
        square.type = "button";
        square.className = "chess-square " + ((actualRow + actualCol) % 2 ? "dark-square" : "light-square");
        square.dataset.square = squareName;
        square.setAttribute("role", "gridcell");
        square.setAttribute("aria-label", squareName + (piece ? " " + pieceNames[piece.type] : " ว่าง"));
        if (selectedSquare === squareName) square.classList.add("selected-square");
        if (legalTargets.includes(squareName)) square.classList.add(piece ? "legal-capture" : "legal-target");
        if (lastMove && (lastMove.from === squareName || lastMove.to === squareName)) square.classList.add("last-move-square");
        if (checkedKing === squareName) square.classList.add("king-in-check");
        if (piece) {
          const pieceElement = document.createElement("span");
          pieceElement.className = "chess-piece " + (piece.color === "w" ? "white-piece" : "black-piece");
          pieceElement.textContent = glyphs[piece.color][piece.type];
          square.appendChild(pieceElement);
        }
        square.addEventListener("click", () => handleSquareClick(squareName));
        boardElement.appendChild(square);
      }
    }
    renderMoveList();
    updateGameStatus();
    const isMyTurn = !game.isGameOver() && game.turn() === mySide();
    $("selfTurnDot").classList.toggle("active", isMyTurn);
    $("opponentTurnDot").classList.toggle("active", !isMyTurn && !game.isGameOver());
  }

  function performMove(position, from, to, promotion = "q") {
    return position.move({from, to, promotion});
  }

  function submitSelectedMove(from, to, promotion = "q") {
    clearSelection();
    if (gameMode === "bot") {
      try {
        const move = performMove(game, from, to, promotion);
        lastMove = {from: move.from, to: move.to};
        $("chessLastMove").textContent = move.san;
        renderBoard();
        if (!game.isGameOver()) {
          clearTimeout(botTimer);
          botTimer = setTimeout(makeBotMove, 450);
        }
      } catch (_error) {
        renderBoard();
      }
      return;
    }

    if (!socket?.connected || !onlineMatch || onlineEnded) {
      showToast("การเชื่อมต่อเกมขาดหาย กรุณากลับไปค้นหาคู่ใหม่");
      return;
    }
    gameBusy = true;
    setTurnStatus("กำลังส่งการเดินไปยังคู่แข่ง...", "waiting");
    socket.emit("chess:move", {from, to, promotion});
  }

  function handleSquareClick(squareName) {
    if (!game || gameBusy || game.isGameOver() || onlineEnded || pendingPromotion) return;
    const side = mySide();
    if (game.turn() !== side) return;

    const piece = game.get(squareName);
    if (!selectedSquare) {
      if (piece && piece.color === side) {
        selectedSquare = squareName;
        legalTargets = [...new Set(game.moves({square: squareName, verbose: true}).map(move => move.to))];
        renderBoard();
      }
      return;
    }

    if (piece && piece.color === side) {
      selectedSquare = squareName;
      legalTargets = [...new Set(game.moves({square: squareName, verbose: true}).map(move => move.to))];
      renderBoard();
      return;
    }

    const from = selectedSquare;
    const possibleMoves = game.moves({square: from, verbose: true}).filter(move => move.to === squareName);
    if (!possibleMoves.length) {
      clearSelection();
      renderBoard();
      return;
    }

    if (possibleMoves.some(move => move.promotion)) {
      pendingPromotion = {from, to: squareName};
      $("promotionPicker").hidden = false;
      return;
    }
    submitSelectedMove(from, squareName, "q");
  }

  function evaluatePosition(position) {
    const values = {p: 100, n: 315, b: 330, r: 500, q: 900, k: 0};
    let score = 0;
    position.board().forEach((rank, row) => rank.forEach((piece, col) => {
      if (!piece) return;
      const sign = piece.color === "w" ? 1 : -1;
      score += sign * values[piece.type];
      const centerDistance = Math.abs(3.5 - col) + Math.abs(3.5 - row);
      if (piece.type === "n" || piece.type === "b") score += sign * (7 - centerDistance) * 4;
      if (piece.type === "p") score += sign * (piece.color === "w" ? 6 - row : row - 1) * 5;
    }));
    return score;
  }

  function minimax(position, depth, alpha, beta) {
    if (position.isCheckmate()) return position.turn() === "w" ? -100000 - depth : 100000 + depth;
    if (position.isDraw() || depth <= 0) return evaluatePosition(position);
    const maximizing = position.turn() === "w";
    const moves = position.moves({verbose: true});
    if (maximizing) {
      let best = -Infinity;
      for (const move of moves) {
        const next = new Chess(position.fen());
        performMove(next, move.from, move.to, move.promotion || "q");
        best = Math.max(best, minimax(next, depth - 1, alpha, beta));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const move of moves) {
      const next = new Chess(position.fen());
      performMove(next, move.from, move.to, move.promotion || "q");
      best = Math.min(best, minimax(next, depth - 1, alpha, beta));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  function makeBotMove() {
    if (!game || gameMode !== "bot" || game.turn() !== "b" || game.isGameOver()) return;
    const moves = game.moves({verbose: true});
    if (!moves.length) return;
    let chosen;
    if (botDifficulty === "easy") {
      chosen = moves[Math.floor(Math.random() * moves.length)];
    } else {
      const depth = botDifficulty === "hard" ? 2 : 1;
      let bestScore = Infinity;
      const choices = [];
      for (const move of moves) {
        const next = new Chess(game.fen());
        performMove(next, move.from, move.to, move.promotion || "q");
        const score = minimax(next, depth, -Infinity, Infinity);
        if (score < bestScore) {
          bestScore = score;
          choices.length = 0;
          choices.push(move);
        } else if (score === bestScore) choices.push(move);
      }
      chosen = choices[Math.floor(Math.random() * choices.length)] || moves[0];
    }
    try {
      const move = performMove(game, chosen.from, chosen.to, chosen.promotion || "q");
      lastMove = {from: move.from, to: move.to};
      $("chessLastMove").textContent = move.san;
      renderBoard();
    } catch (_error) {
      showToast("บอทเดินหมากไม่สำเร็จ");
    }
  }

  function hideMatchCountdown() {
    clearInterval(matchCountdownInterval);
    matchCountdownInterval = null;
    matchCountdownDeadline = 0;
    const overlay = $("matchCountdown");
    if (overlay) overlay.hidden = true;
  }

  function startMatchCountdown(data) {
    hideMatchCountdown();
    const opponentName = onlineMatch?.opponent?.name || "ผู้เล่น";
    const overlay = $("matchCountdown");
    $("matchCountdownOpponent").textContent = opponentName;
    $("matchCountdownNumber").textContent = "10";
    overlay.hidden = false;
    showToast("จับคู่สำเร็จแล้ว · เตรียมตัวให้พร้อม");
    setOnlineMessage("พบคู่แข่งแล้ว · กำลังนับถอยหลัง 10 วินาที");

    const duration = Math.max(1000, Number(data.countdownMs) || 10000);
    const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    matchCountdownDeadline = clock() + duration;
    const update = () => {
      const remaining = Math.max(0, matchCountdownDeadline - clock());
      const seconds = Math.ceil(remaining / 1000);
      $("matchCountdownNumber").textContent = String(seconds);
      if (remaining <= 0) {
        hideMatchCountdown();
        showGame();
        renderBoard();
        setOnlineMessage("การแข่งขันเริ่มแล้ว");
        showToast("เริ่มการแข่งขันหมากรุกแล้ว");
      }
    };
    update();
    matchCountdownInterval = setInterval(update, 100);
  }

  function startBotGame() {
    hideMatchCountdown();
    clearTimeout(botTimer);
    if (queueActive) socket?.emit("queue:leave");
    queueActive = false;
    pendingQueueStart = false;
    $("cancelSearchButton").hidden = true;
    gameMode = "bot";
    botDifficulty = $("botDifficulty").value;
    onlineMatch = null;
    onlineEnded = false;
    gameBusy = false;
    game = new Chess();
    lastMove = null;
    clearSelection();
    $("chessGameType").textContent = "BOT MATCH";
    $("opponentName").textContent = "BHK2 BOT";
    $("opponentCaption").textContent = "บอท · ฝ่ายดำ";
    $("opponentAvatar").src = avatarData("BOT");
    $("selfCaption").textContent = "คุณ · ฝ่ายขาว";
    $("selfAvatar").src = currentAvatarUrl();
    $("selfName").textContent = profile.username;
    $("restartBotButton").hidden = false;
    $("resignChessButton").hidden = true;
    $("chessLastMove").textContent = "เริ่มเกมใหม่";
    showGame();
    renderBoard();
  }

  function beginOnlineMatch(data) {
    queueActive = false;
    onlineEnded = false;
    gameBusy = false;
    gameMode = "online";
    onlineMatch = {
      roomId: data.roomId,
      color: data.color,
      opponent: data.opponent || {name: "ผู้เล่น"}
    };
    game = new Chess(data.fen || undefined);
    lastMove = null;
    clearSelection();
    $("chessGameType").textContent = "LIVE MATCH";
    $("findOpponentButton").disabled = false;
    $("cancelSearchButton").hidden = true;
    $("restartBotButton").hidden = true;
    $("resignChessButton").hidden = false;
    $("chessLastMove").textContent = "เริ่มการแข่งขันแล้ว";

    const opponent = onlineMatch.opponent;
    const myColor = data.color === "black" ? "b" : "w";
    $("opponentName").textContent = opponent.name || "ผู้เล่น";
    $("opponentCaption").textContent = myColor === "w" ? "ผู้เล่นจริง · ฝ่ายดำ" : "ผู้เล่นจริง · ฝ่ายขาว";
    $("opponentAvatar").src = avatarData(opponent.name || "P2");
    loadAvatarForPlayer(opponent.name, $("opponentAvatar"));
    $("selfCaption").textContent = myColor === "w" ? "คุณ · ฝ่ายขาว" : "คุณ · ฝ่ายดำ";
    $("selfName").textContent = profile.username;
    $("selfAvatar").src = currentAvatarUrl();
    startMatchCountdown(data);
  }

  function enterQueue() {
    if (!socket?.connected || queueActive) return;
    queueActive = true;
    $("findOpponentButton").disabled = true;
    $("cancelSearchButton").hidden = false;
    setOnlineMessage("กำลังค้นหาผู้เล่นที่รออยู่...");
    socket.emit("queue:join", {name: profile.username});
  }

  function findOpponent() {
    if (!socket) {
      showToast("เริ่มระบบเชื่อมต่อไม่สำเร็จ กรุณารีเฟรชหน้าเว็บ");
      return;
    }
    if (queueActive || pendingQueueStart) return;
    if (!socket.connected) {
      pendingQueueStart = true;
      $("findOpponentButton").disabled = true;
      setOnlineMessage("กำลังเชื่อมต่อเซิร์ฟเวอร์... อาจใช้เวลาสักครู่ถ้าเซิร์ฟเวอร์พักอยู่");
      socket.connect();
      return;
    }
    enterQueue();
  }

  function cancelSearch() {
    if (socket?.connected && queueActive) socket.emit("queue:leave");
    queueActive = false;
    $("findOpponentButton").disabled = !socket?.connected;
    $("cancelSearchButton").hidden = true;
    setOnlineMessage("ยกเลิกการค้นหาแล้ว");
  }

  function resignOnlineGame() {
    if (gameMode !== "online" || !onlineMatch || onlineEnded || !socket?.connected) return;
    if (!window.confirm("ต้องการยอมแพ้การแข่งขันนี้หรือไม่?")) return;
    socket.emit("chess:resign");
  }

  function leaveGame() {
    hideMatchCountdown();
    if (gameMode === "online" && onlineMatch && !onlineEnded && socket?.connected) {
      if (!window.confirm("ออกจากการแข่งขันนี้หรือไม่? ระบบจะนับว่าคุณออกจากเกม")) return;
      socket.emit("match:leave");
    }
    clearTimeout(botTimer);
    game = null;
    onlineMatch = null;
    onlineEnded = false;
    gameBusy = false;
    clearSelection();
    showLobby();
  }

  function setStatusConnected() {
    setOnlineMessage("พร้อมค้นหาคู่แข่ง");
    $("findOpponentButton").disabled = false;
  }

  function initSocket() {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1200,
      timeout: 20000
    });

    socket.on("connect", () => {
      if (pendingQueueStart) {
        pendingQueueStart = false;
        enterQueue();
      } else {
        setStatusConnected();
      }
    });
    socket.on("server:ready", setStatusConnected);
    socket.on("connect_error", () => {
      setOnlineMessage("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กำลังลองใหม่...");
      $("findOpponentButton").disabled = true;
    });
    socket.on("disconnect", () => {
      setOnlineMessage("เซิร์ฟเวอร์ขาดการเชื่อมต่อ กำลังเชื่อมใหม่...");
      $("findOpponentButton").disabled = true;
      queueActive = false;
      pendingQueueStart = false;
      $("cancelSearchButton").hidden = true;
    });
    socket.on("queue:count", count => {
      if (queueActive) setOnlineMessage("กำลังรอคู่แข่ง · มี " + Number(count || 0) + " คนในคิว");
    });
    socket.on("queue:waiting", data => {
      queueActive = true;
      setOnlineMessage("กำลังรอผู้เล่นคนอื่น · ลำดับที่ " + Number(data?.position || 1));
    });
    socket.on("queue:error", data => {
      queueActive = false;
      $("findOpponentButton").disabled = false;
      $("cancelSearchButton").hidden = true;
      setOnlineMessage(data?.message || "เข้าคิวไม่สำเร็จ");
      showToast(data?.message || "เข้าคิวไม่สำเร็จ");
    });
    socket.on("queue:left", () => {
      queueActive = false;
      $("findOpponentButton").disabled = !socket.connected;
      $("cancelSearchButton").hidden = true;
    });
    socket.on("match:found", beginOnlineMatch);
    socket.on("chess:moved", data => {
      if (!data?.move) return;
      lastMove = {from: data.move.from, to: data.move.to};
      $("chessLastMove").textContent = data.move.san || "เดินล่าสุด";
    });
    socket.on("chess:state", state => {
      if (!onlineMatch || state?.roomId !== onlineMatch.roomId) return;
      try {
        const nextGame = new Chess();
        if (state.pgn) nextGame.loadPgn(state.pgn);
        else if (state.fen) nextGame.load(state.fen);
        game = nextGame;
        gameBusy = false;
        renderBoard();
      } catch (_error) {
        showToast("อ่านสถานะกระดานจากเซิร์ฟเวอร์ไม่สำเร็จ");
      }
    });
    socket.on("chess:error", data => {
      gameBusy = false;
      showToast(data?.message || "การเดินหมากไม่สำเร็จ");
      if (game) renderBoard();
    });
    socket.on("match:opponent-disconnected", () => {
      showToast("คู่แข่งหลุดจากการแข่งขัน");
    });
    socket.on("match:ended", data => {
      if (!onlineMatch || data?.roomId !== onlineMatch.roomId) return;
      hideMatchCountdown();
      showGame();
      onlineEnded = true;
      gameBusy = false;
      $("resignChessButton").hidden = true;
      const won = data.winner && data.winner.id === socket.id;
      if (data.reason === "checkmate" && game?.isCheckmate()) {
        updateGameStatus();
      } else if (data.winner) {
        setTurnStatus(won ? "คู่แข่งออกจากเกม · คุณชนะ" : "การแข่งขันจบแล้ว", "finished");
      } else {
        setTurnStatus("การแข่งขันจบแล้ว · เสมอ", "draw");
      }
      if (won) showToast("คุณชนะการแข่งขัน!");
      else if (!data.winner) showToast("การแข่งขันจบแล้ว");
    });
  }

  async function changeGuestName() {
    if (gameMode === "online" && onlineMatch && !onlineEnded) {
      showToast("จบการแข่งขันก่อนจึงจะเปลี่ยนชื่อได้");
      return;
    }
    const button = $("signOutButton");
    if (button) button.disabled = true;
    try {
      if (supabaseUser) {
        const {error: signOutError} = await supabase.auth.signOut();
        if (signOutError) throw signOutError;
        const {data, error} = await supabase.auth.signInAnonymously();
        if (error) throw error;
        supabaseUser = data.user;
      }
      profile = {username: randomGuestName(), createdAt: new Date().toISOString()};
      saveGuestProfile(profile);
      avatarPath = null;
      if (supabaseUser) await createPlayerRow(supabaseUser);
      updateProfileUI();
      showToast("สร้างบัญชีผู้เล่นใหม่แล้ว");
    } catch (error) {
      console.error("New guest profile error:", error);
      showToast(error.message || "สร้างบัญชีผู้เล่นใหม่ไม่สำเร็จ");
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function init() {
    ensureAvatarEditorUI();
    updateProfileUI();
    $("accountEmail").textContent = "";
    $("signOutButton")?.addEventListener("click", changeGuestName);
    $("chessAccountShortcut")?.addEventListener("click", () => document.querySelector('[data-page="account"]')?.click());
    $("startBotButton").addEventListener("click", startBotGame);
    $("restartBotButton").addEventListener("click", startBotGame);
    $("findOpponentButton").addEventListener("click", findOpponent);
    $("cancelSearchButton").addEventListener("click", cancelSearch);
    $("resignChessButton").addEventListener("click", resignOnlineGame);
    $("leaveChessGame").addEventListener("click", leaveGame);
    $("chessReturnLobby").addEventListener("click", leaveGame);
    initAvatarEditor();

    document.querySelectorAll("[data-promotion]").forEach(button => {
      button.addEventListener("click", () => {
        if (!pendingPromotion) return;
        const {from, to} = pendingPromotion;
        submitSelectedMove(from, to, button.dataset.promotion);
      });
    });
    $("cancelPromotion")?.addEventListener("click", () => {
      clearSelection();
      if (game) renderBoard();
    });

    initSocket();
    await initProfileBackend();
  }

  init();
})();
