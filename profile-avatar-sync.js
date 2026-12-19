import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

(() => {
  "use strict";
  const SUPABASE_URL = "https://bbnxgmkkprruqvpjjlnu.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_tjQboaKYjFukalFMfzvlBg_hUNBbj1_";
  const AVATAR_BUCKET = "player-avatars";
  const PLAYER_STORAGE_KEY = "bhk2-mambo-guest-player-v1";
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: false}
  });

  const pairs = [
    {name: document.getElementById("chessLobbyName"), avatar: document.getElementById("chessLobbyAvatar"), type: "image"},
    {name: document.getElementById("selfName"), avatar: document.getElementById("selfAvatar"), type: "image"},
    {name: document.getElementById("opponentName"), avatar: document.getElementById("opponentAvatar"), type: "image"},
    {name: document.getElementById("checkersLobbyName"), avatar: document.querySelector(".checkers-lobby-profile .checkers-avatar"), type: "box"},
    {name: document.getElementById("checkersSelfName"), avatar: document.getElementById("checkersSelfAvatar"), type: "box"},
    {name: document.getElementById("checkersOpponentName"), avatar: document.getElementById("checkersOpponentAvatar"), type: "box"}
  ].filter((pair) => pair.name && pair.avatar);
  if (!pairs.length) return;

  const requestIds = new WeakMap();
  const style = document.createElement("style");
  style.textContent = ".checkers-avatar,.checkers-player-avatar{position:relative;overflow:hidden}.shared-profile-avatar-image{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;object-fit:cover;border-radius:inherit;pointer-events:none}";
  document.head.appendChild(style);

  function storedName() {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY) || "null");
      return saved && /^BHK-\d{6}$/.test(saved.username || "") ? saved.username : "";
    } catch (_error) { return ""; }
  }

  async function loadAvatar(pair, requestedName) {
    const username = String(requestedName || "").trim();
    if (!username) return;
    const id = (requestIds.get(pair.avatar) || 0) + 1;
    requestIds.set(pair.avatar, id);
    try {
      let data = null;
      let lastError = null;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const result = await supabase.from("players").select("avatar_path").eq("username", username).maybeSingle();
        data = result.data;
        lastError = result.error;
        if (!lastError) break;
        if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, 300));
      }
      if (requestIds.get(pair.avatar) !== id || lastError) return;
      if (!data || !data.avatar_path) return;
      const url = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(data.avatar_path).data.publicUrl;
      if (pair.type === "image") {
        if (pair.avatar.src !== url) pair.avatar.src = url;
      } else {
        let image = pair.avatar.querySelector(".shared-profile-avatar-image");
        if (!image) {
          pair.avatar.textContent = "";
          image = document.createElement("img");
          image.className = "shared-profile-avatar-image";
          image.alt = "รูปโปรไฟล์ " + username;
          image.loading = "lazy";
          pair.avatar.appendChild(image);
        }
        if (image.src !== url) image.src = url;
        pair.avatar.setAttribute("aria-label", "รูปโปรไฟล์ " + username);
      }
    } catch (error) {
      console.warn("Shared player avatar could not be loaded:", error);
    }
  }

  function refreshPair(pair) {
    loadAvatar(pair, pair.name.textContent);
  }

  pairs.forEach((pair) => {
    const observer = new MutationObserver(() => refreshPair(pair));
    observer.observe(pair.name, {childList: true, characterData: true, subtree: true});
    refreshPair(pair);
  });

  const ownName = storedName();
  if (ownName) {
    pairs.filter((pair) => /LobbyName|SelfName/.test(pair.name.id)).forEach((pair) => loadAvatar(pair, ownName));
  }

  try {
    supabase.channel("bhk2-shared-player-avatars")
      .on("postgres_changes", {event: "UPDATE", schema: "public", table: "players"}, (payload) => {
        const updatedName = payload && payload.new && payload.new.username;
        if (!updatedName) return;
        pairs.forEach((pair) => {
          if (pair.name.textContent.trim() === updatedName) loadAvatar(pair, updatedName);
        });
      })
      .subscribe();
  } catch (error) {
    console.warn("Avatar live updates are unavailable:", error);
  }
})();
