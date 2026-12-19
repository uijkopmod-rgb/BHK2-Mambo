import { io } from "https://esm.sh/socket.io-client@4.8.4";

(() => {
  "use strict";

  const SOCKET_URL = "https://bhk2-chess.onrender.com";
  const PLAYER_STORAGE_KEY = "bhk2-mambo-guest-player-v1";
  const $ = (id) => document.getElementById(id);
  const boardNode = $("checkersBoard");
  if (!boardNode) return;

  function getPlayerName() {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY) || "null");
      if (saved && /^[A-Za-z0-9_-]{3,24}$/.test(saved.username || "")) {
        return saved.username;
      }
    } catch (_error) {}
    const name = "BHK-" + String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
    try { localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify({username: name, createdAt: new Date().toISOString()})); } catch (_error) {}
    return name;
  }

  let playerName = getPlayerName();
  let socket = null;
  let queueActive = false;
  let pendingJoin = false;
  let match = null;
  let state = null;
  let selected = null;
  let ended = false;
  let countdownTimer = null;
  let countdownTick = null;

  $("checkersLobbyName").textContent = playerName;
  $("checkersSelfName").textContent = playerName;
  $("checkersSelfAvatar").textContent = playerName.slice(-2);

  function setStatus(message, kind = "") {
    const node = $("checkersOnlineStatus");
    if (node) {
      node.textContent = message;
      node.dataset.state = kind;
    }
  }

  function setTurnStatus(message, kind = "") {
    const node = $("checkersTurnStatus");
    if (!node) return;
    node.textContent = message;
    node.dataset.state = kind;
  }

  function showLobby() {
    $("checkersLobby").hidden = false;
    $("checkersGame").hidden = true;
    $("checkersFindButton").disabled = !socket?.connected;
    $("checkersCancelButton").hidden = true;
    $("checkersResignButton").hidden = true;
  }

  function showGame() {
    $("checkersLobby").hidden = true;
    $("checkersGame").hidden = false;
  }

  function hideCountdown() {
    if (countdownTimer) clearTimeout(countdownTimer);
    if (countdownTick) clearInterval(countdownTick);
    countdownTimer = countdownTick = null;
  }

  function startCountdown(data) {
    hideCountdown();
    const deadline = Number(data.startsAt || Date.now());
    const update = () => {
      const remaining = Math.max(0, deadline - Date.now());
      if (remaining > 0) setTurnStatus(`การแข่งขันจะเริ่มใน ${Math.ceil(remaining / 1000)} วินาที`, "waiting");
      else {
        setTurnStatus(state?.turn === match?.color ? "ถึงตาคุณเดิน" : "รอคู่แข่งเดิน...", "your-turn");
        hideCountdown();
      }
    };
    update();
    countdownTick = setInterval(update, 250);
    countdownTimer = setTimeout(() => {
      hideCountdown();
      update();
    }, Math.max(0, deadline - Date.now()));
  }

  function canonicalIndex(viewIndex) {
    if (match?.color !== "black") return viewIndex;
    const row = 7 - Math.floor(viewIndex / 8);
    const col = 7 - (viewIndex % 8);
    return row * 8 + col;
  }

  function isMyPiece(piece) {
    if (!piece || !match) return false;
    return piece.color === match.color;
  }

  function availableMoves() {
    return Array.isArray(state?.moves) ? state.moves : [];
  }

  function squareName(index) {
    return String.fromCharCode(97 + (index % 8)) + String(8 - Math.floor(index / 8));
  }

  function canMove() {
    return !!match && !ended && !state?.gameOver && Date.now() >= Number(match.startsAt || 0) && state?.turn === match.color;
  }

  function renderBoard() {
    if (!state?.board) return;
    const moves = availableMoves();
    if (state.turn === match?.color && state.forcedFrom !== null && state.forcedFrom !== undefined) selected = state.forcedFrom;
    if (selected !== null && !moves.some((move) => move.from === selected)) selected = null;
    const targets = selected === null ? [] : moves.filter((move) => move.from === selected).map((move) => move.to);
    const frag = document.createDocumentFragment();

    for (let viewIndex = 0; viewIndex < 64; viewIndex += 1) {
      const index = canonicalIndex(viewIndex);
      const row = Math.floor(index / 8);
      const col = index % 8;
      const piece = state.board[index];
      const square = document.createElement("button");
      square.type = "button";
      square.className = `checkers-square ${(row + col) % 2 ? "checkers-dark" : "checkers-light"}`;
      square.dataset.index = String(index);
      square.setAttribute("role", "gridcell");
      square.setAttribute("aria-label", `แถว ${8-row} คอลัมน์ ${col+1}`);
      if (selected === index) square.classList.add("is-selected");
      if (targets.includes(index)) square.classList.add("is-target");
      if (piece) {
        const disk = document.createElement("span");
        disk.className = `checkers-piece ${piece.color === "white" ? "piece-white" : "piece-black"}${piece.king ? " is-king" : ""}`;
        if (piece.king) {
          const crown = document.createElement("span");
          crown.className = "checkers-crown";
          crown.textContent = "♛";
          disk.appendChild(crown);
        }
        square.appendChild(disk);
      }
      if (col === 0) {
        const rank = document.createElement("span");
        rank.className = "checkers-coordinate rank";
        rank.textContent = String(8 - row);
        square.appendChild(rank);
      }
      if (row === 7) {
        const file = document.createElement("span");
        file.className = "checkers-coordinate file";
        file.textContent = String.fromCharCode(97 + col);
        square.appendChild(file);
      }
      frag.appendChild(square);
    }
    boardNode.replaceChildren(frag);
    const myTurn = canMove();
    $("checkersSelfTurnDot").classList.toggle("active", myTurn);
    $("checkersOpponentTurnDot").classList.toggle("active", !!match && !myTurn && !ended);
    const whoseTurn = state.turn === "white" ? "ฝ่ายขาว" : "ฝ่ายดำ";
    if (!ended && !state.gameOver && Date.now() >= Number(match?.startsAt || 0)) {
      setTurnStatus(myTurn ? (state.forcedFrom !== null && state.forcedFrom !== undefined ? "ต้องกินต่อด้วยตัวเดิม" : "ถึงตาคุณเดิน") : `รอคู่แข่งเดิน · ${whoseTurn}`, myTurn ? "your-turn" : "waiting");
    }
    $("checkersLastMove").textContent = state.lastMove
      ? `เดินล่าสุด: ${squareName(state.lastMove.from)} → ${squareName(state.lastMove.to)}${state.lastMove.capture ? " · กิน" : ""}${state.lastMove.promoted ? " · ได้เป็นฮอส" : ""}`
      : "เริ่มการแข่งขันแล้ว";
  }

  function handleSquareClick(index) {
    if (!canMove()) return;
    const moves = availableMoves();
    if (selected !== null) {
      const targetMove = moves.find((move) => move.from === selected && move.to === index);
      if (targetMove) {
        socket.emit("checkers:move", {from: selected, to: index});
        return;
      }
    }
    const piece = state.board[index];
    if (isMyPiece(piece) && moves.some((move) => move.from === index)) {
      if (state.forcedFrom !== null && state.forcedFrom !== undefined && state.forcedFrom !== index) return;
      selected = index;
    } else if (state.forcedFrom === null || state.forcedFrom === undefined) {
      selected = null;
    }
    renderBoard();
  }

  function beginMatch(data) {
    queueActive = false;
    ended = false;
    selected = null;
    match = {
      roomId: data.roomId,
      color: data.color,
      opponent: data.opponent || {name: "ผู้เล่น"},
      startsAt: Number(data.startsAt || Date.now())
    };
    state = {
      board: data.board,
      turn: data.turn || "white",
      forcedFrom: null,
      moves: [],
      lastMove: null
    };
    const opponentColor = match.color === "white" ? "black" : "white";
    $("checkersOpponentName").textContent = match.opponent.name || "ผู้เล่น";
    $("checkersOpponentAvatar").textContent = String(match.opponent.name || "P2").slice(-2);
    $("checkersOpponentCaption").textContent = opponentColor === "white" ? "ผู้เล่นจริง · ฝ่ายขาว" : "ผู้เล่นจริง · ฝ่ายดำ";
    $("checkersSelfCaption").textContent = match.color === "white" ? "คุณ · ฝ่ายขาว" : "คุณ · ฝ่ายดำ";
    $("checkersGameType").textContent = "LIVE CHECKERS";
    $("checkersFindButton").disabled = false;
    $("checkersCancelButton").hidden = true;
    $("checkersResignButton").hidden = false;
    showGame();
    renderBoard();
    startCountdown(data);
  }

  function enterQueue() {
    if (!socket?.connected || queueActive) return;
    playerName = getPlayerName();
    $("checkersLobbyName").textContent = playerName;
    $("checkersSelfName").textContent = playerName;
    $("checkersSelfAvatar").textContent = playerName.slice(-2);
    queueActive = true;
    $("checkersFindButton").disabled = true;
    $("checkersCancelButton").hidden = false;
    setStatus("กำลังค้นหาผู้เล่นหมากฮอส...");
    socket.emit("queue:join", {name: playerName, game: "checkers"});
  }

  function findOpponent() {
    if (queueActive || pendingJoin) return;
    if (!socket) return;
    if (!socket.connected) {
      pendingJoin = true;
      $("checkersFindButton").disabled = true;
      setStatus("กำลังเชื่อมต่อเซิร์ฟเวอร์...");
      socket.connect();
      return;
    }
    enterQueue();
  }

  function cancelSearch() {
    if (socket?.connected && queueActive) socket.emit("queue:leave");
    queueActive = false;
    $("checkersFindButton").disabled = !socket?.connected;
    $("checkersCancelButton").hidden = true;
    setStatus("ยกเลิกการค้นหาแล้ว");
  }

  function leaveGame() {
    hideCountdown();
    if (match && !ended && socket?.connected) socket.emit("match:leave");
    match = null;
    state = null;
    selected = null;
    ended = false;
    boardNode.replaceChildren();
    showLobby();
  }

  function resign() {
    if (!match || ended || !socket?.connected) return;
    if (!window.confirm("ต้องการยอมแพ้การแข่งขันหมากฮอสนี้หรือไม่?")) return;
    socket.emit("checkers:resign");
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
      if (pendingJoin) {
        pendingJoin = false;
        enterQueue();
      } else {
        setStatus("พร้อมค้นหาคู่แข่งหมากฮอส");
        $("checkersFindButton").disabled = false;
      }
    });
    socket.on("server:ready", () => {
      if (!queueActive) setStatus("พร้อมค้นหาคู่แข่งหมากฮอส");
    });
    socket.on("connect_error", () => {
      setStatus("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กำลังลองใหม่...", "error");
      $("checkersFindButton").disabled = true;
    });
    socket.on("disconnect", () => {
      setStatus("เซิร์ฟเวอร์ขาดการเชื่อมต่อ กำลังเชื่อมใหม่...", "error");
      $("checkersFindButton").disabled = true;
      $("checkersCancelButton").hidden = true;
      queueActive = false;
      pendingJoin = false;
      if (match && !ended) setTurnStatus("การเชื่อมต่อขาดหาย", "finished");
    });
    socket.on("queue:count:checkers", (count) => {
      if (queueActive) setStatus(`กำลังรอคู่แข่งหมากฮอส · มี ${Number(count || 0)} คนในคิว`);
    });
    socket.on("queue:waiting", (data) => {
      queueActive = true;
      setStatus(`กำลังรอผู้เล่นหมากฮอส · ลำดับที่ ${Number(data?.position || 1)}`);
    });
    socket.on("queue:error", (data) => {
      queueActive = false;
      $("checkersFindButton").disabled = false;
      $("checkersCancelButton").hidden = true;
      setStatus(data?.message || "เข้าคิวไม่สำเร็จ", "error");
    });
    socket.on("queue:left", () => {
      queueActive = false;
      $("checkersFindButton").disabled = !socket.connected;
      $("checkersCancelButton").hidden = true;
    });
    socket.on("match:found", (data) => {
      if (data?.game !== "checkers") return;
      beginMatch(data);
    });
    socket.on("checkers:state", (nextState) => {
      if (!match || nextState?.roomId !== match.roomId) return;
      state = nextState;
      selected = nextState.turn === match.color ? (nextState.forcedFrom ?? null) : null;
      renderBoard();
    });
    socket.on("checkers:error", (data) => {
      setTurnStatus(data?.message || "เดินหมากไม่สำเร็จ", "error");
      if (state) renderBoard();
    });
    socket.on("match:opponent-disconnected", () => {
      setTurnStatus("คู่แข่งหลุดจากการแข่งขัน", "finished");
    });
    socket.on("match:ended", (data) => {
      if (!match || data?.roomId !== match.roomId || data?.game !== "checkers") return;
      hideCountdown();
      ended = true;
      $("checkersResignButton").hidden = true;
      const won = data.winner && data.winner.id === socket.id;
      if (data.winner) setTurnStatus(won ? "คุณชนะการแข่งขัน!" : "การแข่งขันจบแล้ว · คุณแพ้", "finished");
      else setTurnStatus("การแข่งขันจบแล้ว", "finished");
      if (won) setStatus("ชนะการแข่งขันหมากฮอส!");
      else setStatus("การแข่งขันหมากฮอสจบแล้ว");
    });
  }

  boardNode.addEventListener("click", (event) => {
    const square = event.target.closest(".checkers-square");
    if (square) handleSquareClick(Number(square.dataset.index));
  });
  $("checkersFindButton").addEventListener("click", findOpponent);
  $("checkersCancelButton").addEventListener("click", cancelSearch);
  $("checkersLeaveButton").addEventListener("click", leaveGame);
  $("checkersReturnLobby").addEventListener("click", leaveGame);
  $("checkersResignButton").addEventListener("click", resign);

  initSocket();
  socket.connect();
  showLobby();
})();
