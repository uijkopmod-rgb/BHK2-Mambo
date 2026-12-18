(() => {
  "use strict";

  const ADMIN_USERNAME = "BHK-008584";
  const TARGET_SELECTOR = [
    "#accountUsername",
    "#chessLobbyName",
    "#selfName",
    "#opponentName",
    "#matchCountdownOpponent"
  ].join(",");

  function installStyles() {
    if (document.getElementById("bhk2-admin-badge-styles")) return;
    const style = document.createElement("style");
    style.id = "bhk2-admin-badge-styles";
    style.textContent = `
      .bhk2-admin-name {
        display: inline-flex !important;
        align-items: center;
        flex-wrap: wrap;
        gap: 7px;
        min-width: 0;
        vertical-align: middle;
      }
      .bhk2-admin-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 3px 7px;
        border: 1px solid rgba(255, 105, 105, .42);
        border-radius: 999px;
        background: rgba(120, 24, 24, .28);
        color: #ffaaaa;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: .8px;
        line-height: 1.2;
        white-space: nowrap;
      }
      .chess-lobby-profile strong.bhk2-admin-name,
      .chess-player-strip strong.bhk2-admin-name {
        overflow: visible;
        white-space: normal;
      }
    `;
    document.head.appendChild(style);
  }

  function applyBadge(element) {
    const usernameElement = element.querySelector(":scope > .bhk2-username-value");
    const username = usernameElement
      ? usernameElement.textContent.trim()
      : element.textContent.trim();
    const badge = element.querySelector(":scope > .bhk2-admin-badge");
    const isAdmin = username === ADMIN_USERNAME;

    if (isAdmin && badge && usernameElement) {
      element.classList.add("bhk2-admin-name");
      return;
    }

    if (!isAdmin && !badge) {
      element.classList.remove("bhk2-admin-name");
      return;
    }

    if (!isAdmin) {
      element.replaceChildren(document.createTextNode(username));
      element.classList.remove("bhk2-admin-name");
      return;
    }

    const name = document.createElement("span");
    name.className = "bhk2-username-value";
    name.textContent = username;

    const adminBadge = document.createElement("span");
    adminBadge.className = "bhk2-admin-badge";
    adminBadge.textContent = "ADMIN";
    adminBadge.setAttribute("aria-label", "Administrator");

    element.replaceChildren(name, adminBadge);
    element.classList.add("bhk2-admin-name");
  }

  function refreshNames() {
    document.querySelectorAll(TARGET_SELECTOR).forEach(applyBadge);
  }

  function start() {
    installStyles();
    refreshNames();
    const observer = new MutationObserver(refreshNames);
    observer.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, {once: true});
  } else {
    start();
  }
})();
