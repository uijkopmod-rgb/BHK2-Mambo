(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  function makePanel() {
    const lobby = $("chessLobby");
    const modeGrid = lobby?.querySelector(".chess-mode-grid");
    if (!lobby || !modeGrid || $("waitingGamesPanel")) return null;

    const panel = document.createElement("section");
    panel.id = "waitingGamesPanel";
    panel.className = "wg-panel";
    panel.hidden = true;
    panel.setAttribute("aria-label", "เกมเล่นระหว่างรอจับคู่");
    panel.innerHTML = `
      <div class="wg-heading">
        <div>
          <span class="wg-kicker">BHK2 WAITING ROOM</span>
          <h3>เกมเล่นระหว่างรอ</h3>
          <p>เล่นมินิเกมได้ระหว่างรอระบบค้นหาคู่หมากรุก</p>
        </div>
        <span class="wg-live"><i></i><span id="wgQueueHint">กำลังค้นหาผู้เล่น</span></span>
      </div>
      <div class="wg-tabs" role="tablist" aria-label="เลือกเกม">
        <button class="wg-tab is-active" type="button" data-wg-tab="fishing" role="tab" aria-selected="true">ตกปลา</button>
        <button class="wg-tab" type="button" data-wg-tab="xo" role="tab" aria-selected="false">XO</button>
      </div>
      <div class="wg-pane" id="wgFishingPane" role="tabpanel">
        <div class="wg-fishing-scene">
          <div class="wg-scene-sky"><span class="wg-cloud wg-cloud-one"></span><span class="wg-cloud wg-cloud-two"></span></div>
          <div class="wg-scene-shore"></div>
          <div class="wg-water"><span class="wg-water-line wg-water-line-one"></span><span class="wg-water-line wg-water-line-two"></span></div>
          <div class="wg-fishing-title"><strong>Fishing Time</strong><span>โยนเบ็ดแล้วรอจังหวะปลากิน</span></div>
          <div class="wg-bobber" id="wgBobber" aria-hidden="true"><span></span></div>
        </div>
        <div class="wg-fishing-info">
          <div class="wg-stat"><span>ปลาที่จับได้</span><strong id="wgFishScore">0</strong></div>
          <div class="wg-stat wg-stat-status"><span>สถานะ</span><strong id="wgFishStatus" aria-live="polite">พร้อมตกปลา</strong></div>
        </div>
        <div class="wg-actions">
          <button class="wg-action wg-action-primary" id="wgCastButton" type="button">โยนเบ็ด</button>
          <button class="wg-action" id="wgReelButton" type="button" disabled>ดึงเบ็ด</button>
        </div>
        <p class="wg-feedback" id="wgFishFeedback" aria-live="polite">กด “โยนเบ็ด” แล้วรอให้ปลากินเบ็ด</p>
      </div>
      <div class="wg-pane" id="wgXoPane" role="tabpanel" hidden>
        <div class="wg-xo-toolbar">
          <label for="wgXoMode">โหมด</label>
          <select id="wgXoMode">
            <option value="bot">เล่นกับบอท</option>
            <option value="local">เล่น 2 คนบนเครื่องเดียว</option>
          </select>
          <span class="wg-xo-status" id="wgXoStatus" aria-live="polite">ตาของ X</span>
        </div>
        <div class="wg-xo-board" id="wgXoBoard" role="grid" aria-label="กระดาน XO">
          ${Array.from({ length: 9 }, (_, i) => `<button type="button" class="wg-xo-cell" data-cell="${i}" role="gridcell" aria-label="ช่องที่ ${i + 1}"></button>`).join("")}
        </div>
        <div class="wg-xo-footer">
          <span class="wg-xo-legend"><b class="wg-x-mark">X</b> ผู้เล่น 1 <b class="wg-o-mark">O</b> ${"บอท / ผู้เล่น 2"}</span>
          <button class="wg-action wg-action-primary" id="wgXoReset" type="button">เริ่มใหม่</button>
        </div>
      </div>
      <div class="wg-footnote">เกมเหล่านี้เล่นแยกจากระบบหมากรุก การค้นหาคู่แข่งจะทำงานต่อไปตามปกติ</div>
    `;
    modeGrid.insertAdjacentElement("afterend", panel);
    return panel;
  }

  function setupTabs(panel) {
    const tabs = [...panel.querySelectorAll("[data-wg-tab]")];
    const fishingPane = $("wgFishingPane");
    const xoPane = $("wgXoPane");
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const showFishing = tab.dataset.wgTab === "fishing";
        tabs.forEach((item) => {
          const active = item === tab;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-selected", String(active));
        });
        fishingPane.hidden = !showFishing;
        xoPane.hidden = showFishing;
      });
    });
  }

  function setupFishing(panel) {
    const castButton = $("wgCastButton");
    const reelButton = $("wgReelButton");
    const scoreNode = $("wgFishScore");
    const statusNode = $("wgFishStatus");
    const feedbackNode = $("wgFishFeedback");
    const bobber = $("wgBobber");
    let score = 0;
    let phase = "idle";
    let waitTimer = null;
    let biteTimer = null;
    let resultTimer = null;

    const fishNames = ["ปลานิล", "ปลาคาร์ป", "ปลาทอง", "ปลาการ์ตูน", "ปลากะพง"];

    function clearTimers() {
      clearTimeout(waitTimer);
      clearTimeout(biteTimer);
      clearTimeout(resultTimer);
      waitTimer = biteTimer = resultTimer = null;
    }

    function resetButtons() {
      phase = "idle";
      castButton.disabled = false;
      castButton.textContent = "โยนเบ็ดอีกครั้ง";
      reelButton.disabled = true;
      reelButton.textContent = "ดึงเบ็ด";
      bobber.classList.remove("is-biting", "is-casting");
    }

    function finishFishing(caught) {
      clearTimeout(biteTimer);
      biteTimer = null;
      if (caught) {
        score += 1;
        scoreNode.textContent = String(score);
        const fish = fishNames[Math.floor(Math.random() * fishNames.length)];
        statusNode.textContent = "จับได้แล้ว!";
        feedbackNode.textContent = `เยี่ยมเลย! คุณจับ${fish}ได้ 1 ตัว`;
      } else {
        statusNode.textContent = "ปลาหลุดไปแล้ว";
        feedbackNode.textContent = "ไม่ทันจังหวะปลา ลองโยนเบ็ดใหม่อีกครั้ง";
      }
      resetButtons();
      castButton.disabled = true;
      resultTimer = setTimeout(() => {
        castButton.disabled = false;
        statusNode.textContent = "พร้อมตกปลา";
      }, 750);
    }

    castButton.addEventListener("click", () => {
      if (phase !== "idle") return;
      clearTimers();
      phase = "waiting";
      castButton.disabled = true;
      castButton.textContent = "กำลังรอปลา...";
      reelButton.disabled = true;
      statusNode.textContent = "กำลังรอปลา...";
      feedbackNode.textContent = "สังเกตทุ่นตกปลาไว้ให้ดี";
      bobber.classList.add("is-casting");

      waitTimer = setTimeout(() => {
        if (phase !== "waiting") return;
        phase = "bite";
        statusNode.textContent = "ปลากินเบ็ดแล้ว!";
        feedbackNode.textContent = "ตอนนี้เลย! กดปุ่มดึงเบ็ดให้ทัน";
        reelButton.disabled = false;
        reelButton.classList.add("wg-ready");
        bobber.classList.remove("is-casting");
        bobber.classList.add("is-biting");
        biteTimer = setTimeout(() => finishFishing(false), 1750);
      }, 1800 + Math.random() * 2600);
    });

    reelButton.addEventListener("click", () => {
      if (phase !== "bite") return;
      reelButton.classList.remove("wg-ready");
      finishFishing(true);
    });

    reelButton.addEventListener("blur", () => reelButton.classList.remove("wg-ready"));
    panel.addEventListener("wg:cleanup", clearTimers, { once: true });
  }

  function setupXO(panel) {
    const boardNode = $("wgXoBoard");
    const statusNode = $("wgXoStatus");
    const modeNode = $("wgXoMode");
    const resetButton = $("wgXoReset");
    const cells = [...boardNode.querySelectorAll("[data-cell]")];
    let board = Array(9).fill("");
    let current = "X";
    let finished = false;
    let botThinking = false;
    let botTimer = null;

    function winner(mark) {
      return WIN_LINES.some(([a, b, c]) => board[a] === mark && board[b] === mark && board[c] === mark);
    }

    function availableMoves() {
      return board.map((value, index) => value ? -1 : index).filter((index) => index >= 0);
    }

    function findWinningMove(mark) {
      for (const index of availableMoves()) {
        board[index] = mark;
        const wins = winner(mark);
        board[index] = "";
        if (wins) return index;
      }
      return -1;
    }

    function botChoice() {
      const win = findWinningMove("O");
      if (win >= 0) return win;
      const block = findWinningMove("X");
      if (block >= 0) return block;
      if (!board[4]) return 4;
      const corners = [0, 2, 6, 8].filter((index) => !board[index]);
      if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
      const edges = [1, 3, 5, 7].filter((index) => !board[index]);
      if (edges.length) return edges[Math.floor(Math.random() * edges.length)];
      return availableMoves()[0] ?? -1;
    }

    function render() {
      cells.forEach((cell, index) => {
        const value = board[index];
        cell.textContent = value;
        cell.classList.toggle("wg-x-mark", value === "X");
        cell.classList.toggle("wg-o-mark", value === "O");
        cell.disabled = Boolean(value) || finished || botThinking;
        cell.setAttribute("aria-label", value ? `ช่องที่ ${index + 1}: ${value}` : `ช่องที่ ${index + 1}: ว่าง`);
      });
    }

    function finishRound(mark) {
      finished = true;
      statusNode.textContent = mark ? `${mark} ชนะแล้ว!` : "เสมอกัน!";
      render();
    }

    function play(index) {
      if (finished || botThinking || board[index]) return;
      board[index] = current;
      if (winner(current)) {
        finishRound(current);
        return;
      }
      if (availableMoves().length === 0) {
        finishRound("");
        return;
      }

      if (modeNode.value === "bot" && current === "X") {
        current = "O";
        botThinking = true;
        statusNode.textContent = "บอทกำลังคิด...";
        render();
        botTimer = setTimeout(() => {
          botThinking = false;
          const choice = botChoice();
          if (choice >= 0) board[choice] = "O";
          if (winner("O")) {
            finishRound("O");
            return;
          }
          if (availableMoves().length === 0) {
            finishRound("");
            return;
          }
          current = "X";
          statusNode.textContent = "ตาของคุณ (X)";
          render();
        }, 420);
      } else {
        current = current === "X" ? "O" : "X";
        statusNode.textContent = modeNode.value === "bot" ? "ตาของคุณ (X)" : `ตาของ ${current}`;
        render();
      }
      render();
    }

    function reset() {
      clearTimeout(botTimer);
      board = Array(9).fill("");
      current = "X";
      finished = false;
      botThinking = false;
      statusNode.textContent = modeNode.value === "bot" ? "ตาของคุณ (X)" : "ตาของ X";
      render();
    }

    cells.forEach((cell) => cell.addEventListener("click", () => play(Number(cell.dataset.cell))));
    resetButton.addEventListener("click", reset);
    modeNode.addEventListener("change", reset);
    panel.addEventListener("wg:cleanup", () => clearTimeout(botTimer), { once: true });
    reset();
  }

  function setupQueueVisibility(panel) {
    const statusNode = $("onlineStatus");
    const lobby = $("chessLobby");
    const game = $("chessGame");
    const page = $("chessPage");
    const hint = $("wgQueueHint");
    if (!statusNode) return;

    function sync() {
      const status = statusNode.textContent.trim();
      const searching = /^(กำลังค้นหา|กำลังรอ|กำลังเชื่อมต่อ)/.test(status);
      const found = status.includes("พบคู่แข่ง") || status.includes("การแข่งขันเริ่มแล้ว");
      const pageVisible = page && !page.hidden && getComputedStyle(page).display !== "none";
      const lobbyVisible = lobby && !lobby.hidden && (!game || game.hidden);
      panel.hidden = !(searching && !found && pageVisible && lobbyVisible);
      if (hint && searching) hint.textContent = status.includes("กำลังเชื่อมต่อ") ? "กำลังเชื่อมต่อ" : "กำลังค้นหาผู้เล่น";
    }

    const observer = new MutationObserver(sync);
    observer.observe(statusNode, { childList: true, subtree: true, characterData: true });
    if (page) observer.observe(page, { attributes: true, attributeFilter: ["hidden", "class", "style"] });
    if (lobby) observer.observe(lobby, { attributes: true, attributeFilter: ["hidden"] });
    if (game) observer.observe(game, { attributes: true, attributeFilter: ["hidden"] });
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-page]")) requestAnimationFrame(sync);
    });
    sync();
  }

  function init() {
    const panel = makePanel();
    if (!panel) return;
    setupTabs(panel);
    setupFishing(panel);
    setupXO(panel);
    setupQueueVisibility(panel);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
