import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

(() => {
  "use strict";

  const SUPABASE_URL = "https://bbnxgmkkprruqvpjjlnu.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_tjQBoaKYjFukalFMfzvlBg_hUNBbj1_";
  const CHAT_BUCKET = "chat-attachments";
  const AVATAR_BUCKET = "player-avatars";
  const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
  const MAX_MESSAGE_LENGTH = 2000;
  const ALLOWED_IMAGE_TYPES = new Map([
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"],
    ["image/gif", "gif"]
  ]);
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });
  const $ = (id) => document.getElementById(id);

  const state = {
    user: null,
    profile: null,
    people: [],
    onlineIds: new Set(),
    activePerson: null,
    activeConversationId: null,
    messageChannel: null,
    presenceChannel: null,
    notificationChannel: null,
    messageIds: new Set(),
    unreadByConversation: new Map(),
    attachedFile: null,
    busy: false
  };

  function addStylesheet() {
    if (document.querySelector('link[data-bhk2-chat-style]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL("chat.css", document.baseURI).href;
    link.dataset.bhk2ChatStyle = "true";
    document.head.appendChild(link);
  }

  function cleanRequestedText() {
    document.querySelector("#accountPage .account-page-heading p")?.remove();
    const status = $("accountGuestLabel");
    if (status) {
      status.textContent = "";
      status.hidden = true;
    }
    $("signOutButton")?.remove();
    $("editUsernameButton")?.remove();
    $("usernameEditorModal")?.remove();
    document.querySelectorAll(".username-heading-row").forEach((node) => {
      const heading = node.querySelector("h3");
      if (heading && heading.parentNode) heading.parentNode.insertBefore(heading, node);
      node.replaceWith(...node.childNodes);
    });
    document.querySelectorAll("#lockCodePage .lock-page-heading p, #lockCodePage .lock-page-tag, #lockCodePage .lock-disclaimer").forEach((node) => node.remove());
  }

  function injectPage() {
    const menu = $("menuPanel");
    const main = document.querySelector("main");
    if (!menu || !main) throw new Error("ไม่พบเมนูหลักของเว็บไซต์");

    if (!$('bhk2ChatTab')) {
      const tab = document.createElement("button");
      tab.id = "bhk2ChatTab";
      tab.className = "menu-tab";
      tab.type = "button";
      tab.dataset.page = "chat";
      tab.innerHTML = '<span class="menu-symbol">✉</span>แชท <span class="bhk-chat-nav-badge" id="bhkChatNavBadge" hidden>0</span>';
      tab.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        openChatPage();
      });
      menu.appendChild(tab);
    }

    if ($("chatPage")) return;
    const page = document.createElement("section");
    page.id = "chatPage";
    page.className = "bhk-chat-page";
    page.hidden = true;
    page.innerHTML = `
      <div class="bhk-chat-heading">
        <div><span class="chess-kicker">BHK2 MAMBO</span><h2>แชท</h2><p>พูดคุยส่วนตัวกับผู้เล่นคนอื่น</p></div>
        <span class="bhk-chat-secure"><span></span> PRIVATE CHAT</span>
      </div>
      <div class="bhk-chat-layout">
        <aside class="bhk-chat-sidebar" id="bhkChatSidebar">
          <div class="bhk-chat-list-heading"><strong>ผู้เล่น</strong><span id="bhkChatPeopleCount">0 คน</span></div>
          <label class="bhk-chat-search"><span>⌕</span><input id="bhkChatSearch" type="search" placeholder="ค้นหาผู้เล่น..." autocomplete="off"></label>
          <div class="bhk-chat-people" id="bhkChatPeople"><div class="bhk-chat-state">กำลังเชื่อมต่อบัญชี...</div></div>
        </aside>
        <section class="bhk-chat-room" id="bhkChatRoom">
          <div class="bhk-chat-empty" id="bhkChatEmpty">
            <div class="bhk-chat-empty-icon">✉</div>
            <strong>เลือกผู้เล่นเพื่อเริ่มแชท</strong>
            <span>ข้อความและรูปภาพจะเห็นได้เฉพาะสมาชิกในห้องสนทนา</span>
          </div>
          <div class="bhk-chat-active" id="bhkChatActive" hidden>
            <header class="bhk-chat-room-header">
              <button class="bhk-chat-back" id="bhkChatBack" type="button" aria-label="กลับไปรายชื่อ">←</button>
              <div class="bhk-chat-avatar" id="bhkChatRoomAvatar"></div>
              <div class="bhk-chat-room-title"><strong id="bhkChatRoomName">ผู้เล่น</strong><small id="bhkChatRoomPresence">กำลังตรวจสอบสถานะ...</small></div>
              <span class="bhk-chat-private-label">ส่วนตัว</span>
            </header>
            <div class="bhk-chat-messages" id="bhkChatMessages" aria-live="polite"><div class="bhk-chat-state">กำลังโหลดข้อความ...</div></div>
            <div class="bhk-chat-attachment-preview" id="bhkChatAttachmentPreview" hidden>
              <span id="bhkChatAttachmentName"></span><button id="bhkChatRemoveAttachment" type="button" aria-label="นำรูปออก">×</button>
            </div>
            <form class="bhk-chat-composer" id="bhkChatComposer">
              <input id="bhkChatFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
              <button class="bhk-chat-attach" id="bhkChatAttach" type="button" title="ส่งรูปภาพ" aria-label="ส่งรูปภาพ">＋</button>
              <textarea id="bhkChatInput" rows="1" maxlength="2000" placeholder="พิมพ์ข้อความ..." autocomplete="off"></textarea>
              <button class="bhk-chat-send" id="bhkChatSend" type="submit" aria-label="ส่งข้อความ">➤</button>
            </form>
            <div class="bhk-chat-hint">ส่งข้อความได้ไม่เกิน 2,000 ตัวอักษร · รูปภาพไม่เกิน 8 MB</div>
          </div>
        </section>
      </div>
      <div class="bhk-chat-lightbox" id="bhkChatLightbox" hidden><button type="button" aria-label="ปิดรูปภาพ">×</button><img alt="รูปภาพจากแชท"></div>
      <p class="bhk-chat-global-status" id="bhkChatGlobalStatus" role="status"></p>`;
    main.appendChild(page);

    document.addEventListener("click", (event) => {
      const tab = event.target.closest?.(".menu-tab");
      if (tab && tab.dataset.page !== "chat") page.hidden = true;
    }, true);

    $("bhkChatBack").addEventListener("click", () => page.classList.remove("bhk-chat-mobile-room-open"));
    $("bhkChatSearch").addEventListener("input", renderPeople);
    $("bhkChatAttach").addEventListener("click", () => $("bhkChatFile").click());
    $("bhkChatFile").addEventListener("change", handleFileSelection);
    $("bhkChatRemoveAttachment").addEventListener("click", clearAttachment);
    $("bhkChatComposer").addEventListener("submit", sendMessage);
    $("bhkChatInput").addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        $("bhkChatComposer").requestSubmit();
      }
    });
    $("bhkChatInput").addEventListener("input", autoResizeInput);
    $("bhkChatLightbox").addEventListener("click", (event) => {
      if (event.target === $("bhkChatLightbox") || event.target.tagName === "BUTTON") closeLightbox();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeLightbox();
    });
  }

  function openChatPage() {
    const page = $("chatPage");
    if (!page) return;
    document.querySelectorAll(".menu-tab").forEach((button) => button.classList.toggle("active", button.dataset.page === "chat"));
    ["chessPage", "checkersPage", "accountPage", "lockCodePage"].forEach((id) => { if ($(id)) $(id).hidden = true; });
    const hero = document.querySelector(".hero");
    if (hero) hero.style.display = "none";
    if ($("library")) $("library").hidden = true;
    if ($("detail")) $("detail").style.display = "none";
    if ($("iconPage")) $("iconPage").style.display = "none";
    page.hidden = false;
    if ($("topStatus")) $("topStatus").textContent = "CHAT";
    $("menuPanel")?.classList.remove("show");
    $("menuBackdrop")?.classList.remove("show");
    $("menuButton")?.setAttribute("aria-expanded", "false");
    window.scrollTo({ top: 0, behavior: "smooth" });
    renderPeople();
  }

  function setGlobalStatus(message, isError = false) {
    const node = $("bhkChatGlobalStatus");
    if (!node) return;
    node.textContent = message;
    node.dataset.state = isError ? "error" : "";
  }

  function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

  async function waitForSession() {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (data?.session?.user?.id) return data.session.user;
      await sleep(250);
    }
    throw new Error("ไม่พบเซสชันผู้เล่น กรุณารีเฟรชเว็บไซต์แล้วลองอีกครั้ง");
  }

  async function loadOwnProfile(user) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const { data, error } = await supabase
        .from("players")
        .select("user_id, username, avatar_path")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      if (data) return data;
      await sleep(250);
    }
    throw new Error("ยังไม่พบโปรไฟล์ผู้เล่นในตาราง players");
  }

  function avatarPublicUrl(path) {
    if (!path) return "";
    return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl || "";
  }

  function makeAvatar(name, path, className = "bhk-chat-avatar") {
    const box = document.createElement("div");
    box.className = className;
    box.setAttribute("aria-label", `รูปโปรไฟล์ ${name || "ผู้เล่น"}`);
    const initials = document.createElement("span");
    initials.textContent = String(name || "B").trim().slice(0, 2).toUpperCase();
    box.appendChild(initials);
    const url = avatarPublicUrl(path);
    if (url) {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "";
      img.loading = "lazy";
      img.onerror = () => img.remove();
      box.appendChild(img);
    }
    return box;
  }

  function isOnline(userId) { return state.onlineIds.has(userId); }

  function renderPeople() {
    const list = $("bhkChatPeople");
    if (!list) return;
    if (!state.user) {
      list.innerHTML = '<div class="bhk-chat-state">กำลังเชื่อมต่อบัญชี...</div>';
      return;
    }
    const query = ($("bhkChatSearch")?.value || "").trim().toLocaleLowerCase();
    const people = state.people
      .filter((person) => person.user_id !== state.user.id)
      .filter((person) => !query || String(person.username || "").toLocaleLowerCase().includes(query))
      .sort((a, b) => Number(isOnline(b.user_id)) - Number(isOnline(a.user_id)) || String(a.username).localeCompare(String(b.username)));
    $("bhkChatPeopleCount").textContent = `${people.length} คน`;
    list.replaceChildren();
    if (!people.length) {
      const empty = document.createElement("div");
      empty.className = "bhk-chat-state";
      empty.textContent = query ? "ไม่พบผู้เล่นที่ตรงกับคำค้นหา" : "ยังไม่มีผู้เล่นคนอื่นในเว็บไซต์";
      list.appendChild(empty);
      return;
    }
    const fragment = document.createDocumentFragment();
    people.forEach((person) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bhk-chat-person";
      button.classList.toggle("is-active", state.activePerson?.user_id === person.user_id);
      button.appendChild(makeAvatar(person.username, person.avatar_path));
      const info = document.createElement("span");
      info.className = "bhk-chat-person-info";
      const name = document.createElement("strong");
      name.textContent = person.username || "ผู้เล่น";
      const last = document.createElement("small");
      last.textContent = isOnline(person.user_id) ? "ออนไลน์" : "ออฟไลน์";
      info.append(name, last);
      button.appendChild(info);
      const dot = document.createElement("i");
      dot.className = `bhk-chat-presence-dot${isOnline(person.user_id) ? " is-online" : ""}`;
      button.appendChild(dot);
      button.addEventListener("click", () => openConversation(person));
      fragment.appendChild(button);
    });
    list.appendChild(fragment);
  }

  async function loadPeople() {
    const { data, error } = await supabase
      .from("players")
      .select("user_id, username, avatar_path")
      .neq("user_id", state.user.id)
      .order("username", { ascending: true });
    if (error) throw error;
    state.people = Array.isArray(data) ? data : [];
    renderPeople();
  }

  function setupPresence() {
    state.presenceChannel = supabase.channel("bhk2-chat-presence", {
      config: { presence: { key: state.user.id } }
    });
    state.presenceChannel
      .on("presence", { event: "sync" }, () => {
        const presence = state.presenceChannel.presenceState();
        const online = new Set();
        Object.values(presence).flat().forEach((entry) => {
          if (entry?.user_id) online.add(entry.user_id);
        });
        state.onlineIds = online;
        renderPeople();
        refreshRoomPresence();
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          const { error } = await state.presenceChannel.track({
            user_id: state.user.id,
            username: state.profile.username,
            online_at: new Date().toISOString()
          });
          if (error) console.warn("Chat presence tracking failed:", error);
        }
      });

    state.notificationChannel = supabase
      .channel(`bhk2-chat-notifications-${state.user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, (payload) => {
        const message = payload.new;
        if (!message || message.sender_id === state.user.id) return;
        if (message.conversation_id === state.activeConversationId) return;
        const count = (state.unreadByConversation.get(message.conversation_id) || 0) + 1;
        state.unreadByConversation.set(message.conversation_id, count);
        updateUnreadBadge();
      })
      .subscribe();

    supabase
      .channel("bhk2-chat-player-directory")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "players" }, () => loadPeople().catch(() => {}))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "players" }, () => loadPeople().catch(() => {}))
      .subscribe();
  }

  function updateUnreadBadge() {
    const total = Array.from(state.unreadByConversation.values()).reduce((sum, count) => sum + count, 0);
    const badge = $("bhkChatNavBadge");
    if (!badge) return;
    badge.textContent = total > 99 ? "99+" : String(total);
    badge.hidden = total <= 0;
  }

  function refreshRoomPresence() {
    const node = $("bhkChatRoomPresence");
    if (!node || !state.activePerson) return;
    node.textContent = isOnline(state.activePerson.user_id) ? "ออนไลน์" : "ออฟไลน์";
    node.dataset.online = String(isOnline(state.activePerson.user_id));
  }

  async function openConversation(person) {
    if (!state.user || state.busy) return;
    state.busy = true;
    setGlobalStatus("กำลังเปิดห้องสนทนา...");
    try {
      const { data, error } = await supabase.rpc("get_or_create_direct_chat", {
        p_other_user_id: person.user_id
      });
      if (error) throw error;
      const conversationId = data;
      if (!conversationId) throw new Error("สร้างห้องสนทนาไม่สำเร็จ");

      if (state.messageChannel) {
        await supabase.removeChannel(state.messageChannel);
        state.messageChannel = null;
      }
      state.activePerson = person;
      state.activeConversationId = conversationId;
      state.messageIds.clear();
      state.unreadByConversation.delete(conversationId);
      updateUnreadBadge();
      $("bhkChatEmpty").hidden = true;
      $("bhkChatActive").hidden = false;
      $("chatPage").classList.add("bhk-chat-mobile-room-open");
      $("bhkChatRoomAvatar").replaceWith(makeAvatar(person.username, person.avatar_path, "bhk-chat-avatar bhk-chat-room-avatar"));
      const avatar = document.querySelector(".bhk-chat-room-avatar");
      if (avatar) avatar.id = "bhkChatRoomAvatar";
      $("bhkChatRoomName").textContent = person.username || "ผู้เล่น";
      refreshRoomPresence();
      $("bhkChatMessages").replaceChildren();
      const loading = document.createElement("div");
      loading.className = "bhk-chat-state";
      loading.textContent = "กำลังโหลดข้อความ...";
      $("bhkChatMessages").appendChild(loading);

      state.messageChannel = supabase
        .channel(`bhk2-chat-room-${conversationId}`)
        .on("postgres_changes", {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `conversation_id=eq.${conversationId}`
        }, (payload) => appendMessage(payload.new))
        .subscribe();

      const { data: messages, error: historyError } = await supabase
        .from("chat_messages")
        .select("id, conversation_id, sender_id, content, image_path, created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(100);
      if (historyError) throw historyError;
      $("bhkChatMessages").replaceChildren();
      if (!messages?.length) {
        const empty = document.createElement("div");
        empty.className = "bhk-chat-state";
        empty.textContent = "เริ่มบทสนทนาด้วยข้อความแรกของคุณ";
        $("bhkChatMessages").appendChild(empty);
      } else {
        for (const message of messages) await appendMessage(message);
      }
      scrollMessagesToBottom();
      renderPeople();
      setGlobalStatus("");
    } catch (error) {
      console.error("Could not open chat conversation:", error);
      setGlobalStatus(friendlyError(error), true);
    } finally {
      state.busy = false;
    }
  }

  async function appendMessage(message) {
    if (!message?.id || state.messageIds.has(message.id)) return;
    if (message.conversation_id !== state.activeConversationId) return;
    state.messageIds.add(message.id);
    const container = $("bhkChatMessages");
    container.querySelectorAll(".bhk-chat-state").forEach((node) => node.remove());

    const own = message.sender_id === state.user.id;
    const sender = own ? state.profile : state.activePerson;
    const row = document.createElement("article");
    row.className = `bhk-chat-message${own ? " is-own" : " is-incoming"}`;
    const avatar = makeAvatar(sender?.username || (own ? "คุณ" : "ผู้เล่น"), sender?.avatar_path, "bhk-chat-message-avatar");
    const body = document.createElement("div");
    body.className = "bhk-chat-message-body";
    const meta = document.createElement("div");
    meta.className = "bhk-chat-message-meta";
    const senderName = document.createElement("strong");
    senderName.textContent = own ? (state.profile.username || "คุณ") : (sender?.username || "ผู้เล่น");
    const time = document.createElement("time");
    const date = new Date(message.created_at || Date.now());
    time.dateTime = date.toISOString();
    time.textContent = date.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
    meta.append(senderName, time);
    const bubble = document.createElement("div");
    bubble.className = "bhk-chat-bubble";
    if (message.image_path) {
      const imageWrap = document.createElement("div");
      imageWrap.className = "bhk-chat-image-wrap";
      const image = document.createElement("img");
      image.alt = "รูปภาพที่ส่งในแชท";
      image.loading = "lazy";
      image.src = "";
      imageWrap.appendChild(image);
      bubble.appendChild(imageWrap);
      const { data, error } = await supabase.storage.from(CHAT_BUCKET).createSignedUrl(message.image_path, 3600);
      if (!error && data?.signedUrl) {
        image.src = data.signedUrl;
        image.addEventListener("click", () => openLightbox(data.signedUrl));
      } else {
        imageWrap.textContent = "เปิดรูปภาพไม่ได้หรือไฟล์หมดอายุ";
      }
    }
    if (message.content) {
      const text = document.createElement("p");
      text.className = "bhk-chat-message-text";
      text.textContent = message.content;
      bubble.appendChild(text);
    }
    body.append(meta, bubble);
    if (own) row.append(body, avatar);
    else row.append(avatar, body);
    container.appendChild(row);
    scrollMessagesToBottom();
  }

  function scrollMessagesToBottom() {
    const node = $("bhkChatMessages");
    if (node) requestAnimationFrame(() => { node.scrollTop = node.scrollHeight; });
  }

  function handleFileSelection(event) {
    const file = event.target.files?.[0] || null;
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setGlobalStatus("รองรับเฉพาะรูป JPG, PNG, WebP และ GIF", true);
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setGlobalStatus("รูปภาพต้องมีขนาดไม่เกิน 8 MB", true);
      event.target.value = "";
      return;
    }
    state.attachedFile = file;
    $("bhkChatAttachmentName").textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`;
    $("bhkChatAttachmentPreview").hidden = false;
    setGlobalStatus("");
  }

  function clearAttachment() {
    state.attachedFile = null;
    if ($("bhkChatFile")) $("bhkChatFile").value = "";
    if ($("bhkChatAttachmentPreview")) $("bhkChatAttachmentPreview").hidden = true;
  }

  function autoResizeInput() {
    const input = $("bhkChatInput");
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (!state.user || !state.activeConversationId || state.busy) return;
    const content = $("bhkChatInput").value.trim();
    const file = state.attachedFile;
    if (!content && !file) return;
    if (content.length > MAX_MESSAGE_LENGTH) {
      setGlobalStatus("ข้อความยาวเกิน 2,000 ตัวอักษร", true);
      return;
    }
    state.busy = true;
    $("bhkChatSend").disabled = true;
    $("bhkChatAttach").disabled = true;
    setGlobalStatus(file ? "กำลังอัปโหลดรูปภาพ..." : "กำลังส่งข้อความ...");
    let uploadedPath = null;
    try {
      if (file) {
        const extension = ALLOWED_IMAGE_TYPES.get(file.type);
        const filename = crypto.randomUUID();
        uploadedPath = `${state.activeConversationId}/${state.user.id}/${filename}.${extension}`;
        const { error: uploadError } = await supabase.storage.from(CHAT_BUCKET).upload(uploadedPath, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false
        });
        if (uploadError) throw uploadError;
      }
      const { data, error } = await supabase
        .from("chat_messages")
        .insert({
          conversation_id: state.activeConversationId,
          sender_id: state.user.id,
          content: content || null,
          image_path: uploadedPath
        })
        .select("id, conversation_id, sender_id, content, image_path, created_at")
        .single();
      if (error) throw error;
      await appendMessage(data);
      $("bhkChatInput").value = "";
      autoResizeInput();
      clearAttachment();
      setGlobalStatus("");
    } catch (error) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from(CHAT_BUCKET).remove([uploadedPath]);
        if (cleanupError) console.warn("Could not remove unused chat image:", cleanupError);
      }
      console.error("Chat message send failed:", error);
      setGlobalStatus(friendlyError(error), true);
    } finally {
      state.busy = false;
      $("bhkChatSend").disabled = false;
      $("bhkChatAttach").disabled = false;
    }
  }

  function openLightbox(url) {
    const overlay = $("bhkChatLightbox");
    overlay.querySelector("img").src = url;
    overlay.hidden = false;
  }

  function closeLightbox() {
    const overlay = $("bhkChatLightbox");
    if (!overlay) return;
    overlay.hidden = true;
    overlay.querySelector("img").removeAttribute("src");
  }

  function friendlyError(error) {
    const message = String(error?.message || error || "ไม่ทราบสาเหตุ");
    const code = String(error?.code || "");
    if (code === "42501" || /row-level security|permission denied/i.test(message)) return "ไม่มีสิทธิ์ใช้งานแชท ตรวจสอบว่าได้รัน chat.sql ใน Supabase แล้ว";
    if (/get_or_create_direct_chat|function.*does not exist|PGRST202/i.test(message)) return "ไม่พบฟังก์ชันสร้างห้องแชท กรุณารัน chat.sql อีกครั้ง";
    if (/chat_messages|chat_conversations|chat-attachments|does not exist|not found/i.test(message)) return "ยังตั้งค่าฐานข้อมูลหรือ Storage ไม่ครบ กรุณารัน chat.sql";
    if (/network|fetch|timeout/i.test(message)) return "เชื่อมต่อ Supabase ไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง";
    return `ทำรายการไม่สำเร็จ${code ? ` (${code})` : ""}: ${message.slice(0, 160)}`;
  }

  async function init() {
    addStylesheet();
    injectPage();
    cleanRequestedText();
    const cleaner = new MutationObserver(cleanRequestedText);
    cleaner.observe(document.body, { childList: true, subtree: true });

    try {
      setGlobalStatus("กำลังเชื่อมต่อบัญชีผู้เล่น...");
      state.user = await waitForSession();
      state.profile = await loadOwnProfile(state.user);
      await loadPeople();
      setupPresence();
      renderPeople();
      setGlobalStatus("");
    } catch (error) {
      console.error("BHK2 chat initialization failed:", error);
      $("bhkChatPeople").innerHTML = '<div class="bhk-chat-state">เชื่อมต่อบัญชีไม่สำเร็จ</div>';
      setGlobalStatus(friendlyError(error), true);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
