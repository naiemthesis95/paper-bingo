(() => {
  "use strict";

  const FB_APP_SDK = "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js";
  const FB_DB_SDK = "https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js";

  const firebaseConfig = {
    apiKey: "AIzaSyACNOjbWzz1Xp6cjjTtwm8_5I6RKuDFWK0",
    authDomain: "paper-bingo-a70d0.firebaseapp.com",
    databaseURL: "https://paper-bingo-a70d0-default-rtdb.firebaseio.com",
    projectId: "paper-bingo-a70d0",
    storageBucket: "paper-bingo-a70d0.firebasestorage.app",
    messagingSenderId: "219239573464",
    appId: "1:219239573464:web:2a6010520b69fef35234ad",
  };

  const WORDS = { 5: "BINGO", 6: "BINGOS", 7: "BINGOES", 8: "BINGOWIN" };

  const state = {
    playerId: getPlayerId(),
    playerName: "Player 1",
    mode: "room",
    botDifficulty: "easy",
    botGrid: [],
    botTimer: null,
    roomCode: "",
    gridSize: 5,
    targetWord: "BINGO",
    wordAxis: "horizontal",
    allowDiagonals: true,
    turnTimerSec: 0,
    phase: "lobby",
    grid: [],
    lockedIn: false,
    manualEdit: false,
    selectedIndex: null,
    calledNumbers: [],
    lastCall: null,
    seenCallId: null,
    spotlightTimer: null,
    currentTurnPlayerId: null,
    players: {},
    messages: [],
    seenReactionId: null,
    reactionHideTimer: null,
    winnerId: null,
    soundEnabled: true,
    elapsedSec: 0,
    lastTickAt: null,
    clockInterval: null,
    timerRemaining: 0,
    timerInterval: null,
    transport: "local",
    bc: null,
    db: null,
    roomRef: null,
    roomListener: null,
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    headerGridBadge: $("headerGridBadge"),
    helpBtn: $("helpBtn"),
    closeHelpBtn: $("closeHelpBtn"),
    helpModal: $("helpModal"),
    soundToggleBtn: $("soundToggleBtn"),
    lobbyView: $("lobbyView"),
    gameView: $("gameView"),
    playerNameInput: $("playerNameInput"),
    roomCodeInput: $("roomCodeInput"),
    randomRoomBtn: $("randomRoomBtn"),
    gridSizeSelect: $("gridSizeSelect"),
    turnTimerInput: $("turnTimerInput"),
    allowDiagonalsCheckbox: $("allowDiagonalsCheckbox"),
    hostRoomBtn: $("hostRoomBtn"),
    joinRoomBtn: $("joinRoomBtn"),
    botDifficultySelect: $("botDifficultySelect"),
    playBotBtn: $("playBotBtn"),
    activeRoomCode: $("activeRoomCode"),
    playersSummary: $("playersSummary"),
    matchClockDisplay: $("matchClockDisplay"),
    remainingCountDisplay: $("remainingCountDisplay"),
    timerWrap: $("timerWrap"),
    timerDisplay: $("timerDisplay"),
    turnBanner: $("turnBanner"),
    pauseBtn: $("pauseBtn"),
    leaveRoomBtn: $("leaveRoomBtn"),
    reactionBanner: $("reactionBanner"),
    setupToolbar: $("setupToolbar"),
    shuffleGridBtn: $("shuffleGridBtn"),
    toggleManualBtn: $("toggleManualBtn"),
    readyBtn: $("readyBtn"),
    linesCountLabel: $("linesCountLabel"),
    wordAxisBtn: $("wordAxisBtn"),
    callSpotlight: $("callSpotlight"),
    callSpotlightBy: $("callSpotlightBy"),
    callSpotlightNum: $("callSpotlightNum"),
    boardAxisWrap: $("boardAxisWrap"),
    wordLetters: $("wordLetters"),
    bingoGrid: $("bingoGrid"),
    opponentLetters: $("opponentLetters"),
    chatStatus: $("chatStatus"),
    chatMessages: $("chatMessages"),
    chatForm: $("chatForm"),
    chatInput: $("chatInput"),
    winOverlay: $("winOverlay"),
    winWord: $("winWord"),
    winSubtitle: $("winSubtitle"),
    rematchBtn: $("rematchBtn"),
    winToLobbyBtn: $("winToLobbyBtn"),
  };

  function getPlayerId() {
    const k = "bingo_pid";
    let id = sessionStorage.getItem(k);
    if (!id) {
      id = "p_" + Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem(k, id);
    }
    return id;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function initDb() {
    try {
      await loadScript(FB_APP_SDK);
      await loadScript(FB_DB_SDK);
      const fb = window.firebase;
      const app = fb.apps.find((a) => a.name === "bingo") || fb.initializeApp(firebaseConfig, "bingo");
      state.db = fb.database(app);
      state.transport = "firebase";
    } catch {
      state.db = null;
      state.transport = "local";
    }
  }

  function shuffleGrid(size) {
    const arr = Array.from({ length: size * size }, (_, i) => i + 1);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function getLines(grid, size, calledSet, diags) {
    const lines = [];
    for (let r = 0; r < size; r++) {
      const row = [];
      let full = true;
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        row.push(idx);
        if (!calledSet.has(grid[idx])) full = false;
      }
      if (full) lines.push(row);
    }
    for (let c = 0; c < size; c++) {
      const col = [];
      let full = true;
      for (let r = 0; r < size; r++) {
        const idx = r * size + c;
        col.push(idx);
        if (!calledSet.has(grid[idx])) full = false;
      }
      if (full) lines.push(col);
    }
    if (diags) {
      const d1 = [];
      const d2 = [];
      let ok1 = true;
      let ok2 = true;
      for (let i = 0; i < size; i++) {
        const a = i * size + i;
        const b = i * size + (size - 1 - i);
        d1.push(a);
        d2.push(b);
        if (!calledSet.has(grid[a])) ok1 = false;
        if (!calledSet.has(grid[b])) ok2 = false;
      }
      if (ok1) lines.push(d1);
      if (ok2) lines.push(d2);
    }
    return lines;
  }

  function strikesOf(grid) {
    const set = new Set(state.calledNumbers);
    return Math.min(
      getLines(grid, state.gridSize, set, state.allowDiagonals).length,
      state.targetWord.length
    );
  }

  function beep(kind) {
    if (!state.soundEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (kind === "call") {
        osc.frequency.value = 500;
        gain.gain.value = 0.05;
        osc.start();
        osc.stop(ctx.currentTime + 0.08);
      } else if (kind === "line") {
        osc.frequency.value = 760;
        gain.gain.value = 0.07;
        osc.start();
        osc.stop(ctx.currentTime + 0.14);
      } else if (kind === "win") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523, ctx.currentTime);
        osc.frequency.setValueAtTime(659, ctx.currentTime + 0.12);
        osc.frequency.setValueAtTime(784, ctx.currentTime + 0.24);
        gain.gain.value = 0.09;
        osc.start();
        osc.stop(ctx.currentTime + 0.45);
      }
    } catch {
      // Audio blocked before gesture
    }
  }

  function startClock() {
    stopClock();
    state.lastTickAt = Date.now();
    renderClock();
    state.clockInterval = setInterval(() => {
      if (state.phase === "playing") {
        const now = Date.now();
        state.elapsedSec += Math.floor((now - state.lastTickAt) / 1000);
        state.lastTickAt = now;
      }
      renderClock();
    }, 1000);
  }

  function stopClock() {
    if (state.clockInterval) {
      clearInterval(state.clockInterval);
      state.clockInterval = null;
    }
  }

  function renderClock() {
    const m = String(Math.floor(state.elapsedSec / 60)).padStart(2, "0");
    const s = String(state.elapsedSec % 60).padStart(2, "0");
    els.matchClockDisplay.textContent = `${m}:${s}`;
  }

  function detachRoom() {
    if (state.bc) {
      state.bc.close();
      state.bc = null;
    }
    if (state.roomRef && state.roomListener) {
      state.roomRef.off("value", state.roomListener);
    }
    state.roomRef = null;
    state.roomListener = null;
  }

  function attachRoom(code) {
    detachRoom();
    if (state.transport === "firebase" && state.db) {
      state.roomRef = state.db.ref(`rooms/${code}`);
      state.roomListener = (snap) => {
        const val = snap.val();
        if (val) applyRoom(val);
      };
      state.roomRef.on("value", state.roomListener);
    } else {
      state.bc = new BroadcastChannel(`bingo_room_${code}`);
      state.bc.onmessage = (e) => {
        if (e.data?.room) applyRoom(e.data.room);
      };
      const raw = localStorage.getItem(`bingo_room_${code}`);
      if (raw) {
        try {
          applyRoom(JSON.parse(raw));
        } catch {
          // Ignore bad local data
        }
      }
    }
  }

  function updateRoom(fn) {
    if (state.mode !== "room" || !state.roomCode) return;
    if (state.transport === "firebase" && state.db) {
      state.db.ref(`rooms/${state.roomCode}`).transaction((curr) => fn(curr));
    } else {
      let curr = null;
      try {
        curr = JSON.parse(localStorage.getItem(`bingo_room_${state.roomCode}`) || "null");
      } catch {
        curr = null;
      }
      const next = fn(curr);
      if (next) {
        localStorage.setItem(`bingo_room_${state.roomCode}`, JSON.stringify(next));
        state.bc?.postMessage({ room: next });
        applyRoom(next);
      }
    }
  }

  function syncPlayer() {
    const strikes = strikesOf(state.grid);
    const me = {
      id: state.playerId,
      name: state.playerName,
      lockedIn: state.lockedIn,
      strikes,
      won: strikes >= state.targetWord.length,
    };

    updateRoom((curr) => {
      const room = curr || {
        code: state.roomCode,
        hostId: state.playerId,
        gridSize: state.gridSize,
        targetWord: state.targetWord,
        allowDiagonals: state.allowDiagonals,
        turnTimerSec: state.turnTimerSec,
        phase: "setup",
        calledNumbers: [],
        lastCall: null,
        messages: [],
        lastReaction: null,
        currentTurnPlayerId: state.playerId,
        winnerId: null,
        players: {},
      };
      room.players = room.players || {};
      room.players[state.playerId] = me;
      const pids = Object.keys(room.players);
      if (room.phase === "setup" && pids.length >= 2 && pids.every((id) => room.players[id]?.lockedIn)) {
        room.phase = "playing";
        room.currentTurnPlayerId = room.currentTurnPlayerId || room.hostId || state.playerId;
      }
      if (me.won && !room.winnerId) {
        room.winnerId = state.playerId;
        room.phase = "finished";
      }
      return room;
    });
  }

  function showCallSpotlight(by, num, callId) {
    if (callId && callId === state.seenCallId) return;
    if (callId) state.seenCallId = callId;
    state.lastCall = { num, by, id: callId || Date.now() };

    clearTimeout(state.spotlightTimer);
    els.callSpotlightBy.textContent = `${by} called`;
    els.callSpotlightNum.textContent = String(num);
    els.callSpotlight.classList.remove("hidden");

    renderGrid();
    state.spotlightTimer = setTimeout(() => {
      els.callSpotlight.classList.add("hidden");
      renderGrid();
    }, 2200);
  }

  function applyRoom(room) {
    const prevStrikes = strikesOf(state.grid);
    const prevPhase = state.phase;

    state.gridSize = Number(room.gridSize) || state.gridSize;
    state.targetWord = WORDS[state.gridSize] || "BINGO";
    state.allowDiagonals = room.allowDiagonals !== false;
    state.turnTimerSec = Number(room.turnTimerSec) || 0;
    state.phase = room.phase || "setup";
    state.calledNumbers = Array.isArray(room.calledNumbers) ? room.calledNumbers : [];
    state.messages = Array.isArray(room.messages) ? room.messages : [];
    state.currentTurnPlayerId = room.currentTurnPlayerId || null;
    state.players = room.players || {};
    state.winnerId = room.winnerId || null;

    if (state.grid.length !== state.gridSize * state.gridSize) {
      state.grid = shuffleGrid(state.gridSize);
    }

    if (strikesOf(state.grid) > prevStrikes) beep("line");

    if (room.lastCall && room.lastCall.id && room.lastCall.id !== state.seenCallId) {
      showCallSpotlight(room.lastCall.by, room.lastCall.num, room.lastCall.id);
    }

    if (room.lastReaction && room.lastReaction.id !== state.seenReactionId) {
      state.seenReactionId = room.lastReaction.id;
      showReaction(room.lastReaction.sender, room.lastReaction.emoji);
    }

    if (state.phase === "playing" && prevPhase !== "playing") {
      if (!state.clockInterval) startClock();
      state.lastTickAt = Date.now();
      startTurnTimer();
    } else if (state.phase === "paused") {
      stopTurnTimer();
    } else if (state.phase !== "playing") {
      stopTurnTimer();
    }

    renderAll();

    if (state.phase === "finished" && state.winnerId) {
      showWin(state.winnerId === state.playerId);
    } else {
      els.winOverlay.classList.add("hidden");
    }
  }

  function showReaction(sender, emoji) {
    clearTimeout(state.reactionHideTimer);
    els.reactionBanner.textContent = `${sender} ${emoji}`;
    els.reactionBanner.classList.remove("hidden");
    state.reactionHideTimer = setTimeout(() => {
      els.reactionBanner.classList.add("hidden");
    }, 2200);
  }

  function sendReaction(emoji) {
    const entry = { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, sender: state.playerName, emoji };
    if (state.mode === "bot") {
      showReaction(state.playerName, emoji);
      return;
    }
    updateRoom((room) => {
      if (!room) return room;
      room.lastReaction = entry;
      return room;
    });
  }

  function togglePause() {
    if (state.phase !== "playing" && state.phase !== "paused") return;
    const nextPhase = state.phase === "paused" ? "playing" : "paused";

    if (state.mode === "bot") {
      state.phase = nextPhase;
      if (nextPhase === "paused") {
        clearTimeout(state.botTimer);
        stopTurnTimer();
      } else {
        state.lastTickAt = Date.now();
        startTurnTimer();
        scheduleBot();
      }
      renderAll();
      return;
    }

    updateRoom((room) => {
      if (!room) return room;
      room.phase = nextPhase;
      return room;
    });
  }

  function pickBotNumber() {
    const max = state.gridSize * state.gridSize;
    const used = new Set(state.calledNumbers);
    const avail = [];
    for (let n = 1; n <= max; n++) if (!used.has(n)) avail.push(n);
    if (!avail.length) return null;

    if (state.botDifficulty === "easy") {
      return avail[Math.floor(Math.random() * avail.length)];
    }

    const scores = new Map(avail.map((n) => [n, 0]));
    const lines = [];
    for (let r = 0; r < state.gridSize; r++) lines.push(Array.from({ length: state.gridSize }, (_, c) => r * state.gridSize + c));
    for (let c = 0; c < state.gridSize; c++) lines.push(Array.from({ length: state.gridSize }, (_, r) => r * state.gridSize + c));
    if (state.allowDiagonals) {
      lines.push(Array.from({ length: state.gridSize }, (_, i) => i * state.gridSize + i));
      lines.push(Array.from({ length: state.gridSize }, (_, i) => i * state.gridSize + (state.gridSize - 1 - i)));
    }

    lines.forEach((line) => {
      const vals = line.map((idx) => state.botGrid[idx]);
      const left = vals.filter((v) => !used.has(v));
      if (!left.length) return;
      const w = state.botDifficulty === "hard" ? (state.gridSize - left.length + 1) ** 2 : 1;
      left.forEach((v) => scores.set(v, (scores.get(v) || 0) + w));
    });

    avail.sort((a, b) => (scores.get(b) || 0) - (scores.get(a) || 0));
    return avail[0];
  }

  function scheduleBot() {
    clearTimeout(state.botTimer);
    if (state.mode !== "bot" || state.phase !== "playing" || state.currentTurnPlayerId !== "bot") return;
    const delay = state.botDifficulty === "hard" ? 650 : 950;
    state.botTimer = setTimeout(() => {
      const pick = pickBotNumber();
      if (pick != null) callNumber(pick, "bot");
    }, delay);
  }

  function callNumber(num, callerId) {
    const max = state.gridSize * state.gridSize;
    if (state.phase !== "playing") return;
    if (state.currentTurnPlayerId !== callerId) return;
    if (num < 1 || num > max || state.calledNumbers.includes(num)) return;

    const callerName = callerId === "bot" ? "Bot 🤖" : (state.players[callerId]?.name || state.playerName);
    const callId = `${Date.now()}_${callerId}_${num}`;

    beep("call");

    if (state.mode === "bot") {
      const prev = strikesOf(state.grid);
      state.calledNumbers = [...state.calledNumbers, num];
      showCallSpotlight(callerName, num, callId);
      if (strikesOf(state.grid) > prev) beep("line");

      const mine = strikesOf(state.grid);
      const bot = strikesOf(state.botGrid);
      state.players[state.playerId].strikes = mine;
      state.players.bot.strikes = bot;

      if (mine >= state.targetWord.length || bot >= state.targetWord.length) {
        state.phase = "finished";
        state.winnerId = mine >= state.targetWord.length ? state.playerId : "bot";
        stopTurnTimer();
        renderAll();
        showWin(state.winnerId === state.playerId);
        return;
      }

      state.currentTurnPlayerId = callerId === state.playerId ? "bot" : state.playerId;
      startTurnTimer();
      renderAll();
      scheduleBot();
      return;
    }

    const pids = Object.keys(state.players);
    const nextTurn = pids.find((id) => id !== callerId) || callerId;
    updateRoom((room) => {
      if (!room || room.phase !== "playing" || room.currentTurnPlayerId !== callerId) return room;
      const called = Array.isArray(room.calledNumbers) ? room.calledNumbers.slice() : [];
      if (called.includes(num)) return room;
      called.push(num);
      room.calledNumbers = called;
      room.lastCall = { id: callId, by: callerName, num };
      room.currentTurnPlayerId = nextTurn;
      return room;
    });
    setTimeout(syncPlayer, 40);
  }

  function startTurnTimer() {
    stopTurnTimer();
    if (!state.turnTimerSec || state.turnTimerSec <= 0) {
      els.timerWrap.classList.add("hidden");
      return;
    }
    els.timerWrap.classList.remove("hidden");
    state.timerRemaining = state.turnTimerSec;
    els.timerDisplay.textContent = `${state.timerRemaining}s`;

    state.timerInterval = setInterval(() => {
      if (state.phase !== "playing") return;
      state.timerRemaining -= 1;
      els.timerDisplay.textContent = `${Math.max(0, state.timerRemaining)}s`;
      if (state.timerRemaining <= 0) {
        stopTurnTimer();
        if (state.currentTurnPlayerId === state.playerId) {
          const max = state.gridSize * state.gridSize;
          const used = new Set(state.calledNumbers);
          const avail = [];
          for (let n = 1; n <= max; n++) if (!used.has(n)) avail.push(n);
          if (avail.length) callNumber(avail[Math.floor(Math.random() * avail.length)], state.playerId);
        }
      }
    }, 1000);
  }

  function stopTurnTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function showWin(iWon) {
    els.winWord.textContent = `${state.targetWord}!`;
    const winner = state.players[state.winnerId]?.name || "Opponent";
    els.winSubtitle.textContent = iWon ? "You finished first 🏆" : `${winner} finished first.`;
    els.winOverlay.classList.remove("hidden");
    if (iWon) beep("win");
  }

  function enterRoom(code) {
    clearTimeout(state.botTimer);
    clearTimeout(state.spotlightTimer);
    els.callSpotlight.classList.add("hidden");
    state.mode = "room";
    state.playerName = (els.playerNameInput.value || "Player").trim().slice(0, 20);
    state.roomCode = code;
    state.gridSize = Number(els.gridSizeSelect.value) || 5;
    state.targetWord = WORDS[state.gridSize] || "BINGO";
    state.allowDiagonals = Boolean(els.allowDiagonalsCheckbox.checked);
    state.turnTimerSec = Math.max(0, Math.min(120, Number(els.turnTimerInput.value) || 0));
    state.grid = shuffleGrid(state.gridSize);
    state.lockedIn = false;
    state.manualEdit = false;
    state.selectedIndex = null;
    state.calledNumbers = [];
    state.lastCall = null;
    state.seenCallId = null;
    state.messages = [];
    state.winnerId = null;
    state.phase = "setup";
    state.elapsedSec = 0;
    stopClock();

    els.headerGridBadge.textContent = `${state.gridSize}×${state.gridSize}`;
    els.activeRoomCode.textContent = state.roomCode;
    els.chatStatus.textContent = state.transport === "firebase" ? "Firebase 🟢" : "Local ⚪";
    els.lobbyView.classList.remove("active");
    els.gameView.classList.add("active");

    attachRoom(state.roomCode);
    syncPlayer();
    renderAll();
  }

  function enterBot() {
    detachRoom();
    clearTimeout(state.spotlightTimer);
    els.callSpotlight.classList.add("hidden");
    state.mode = "bot";
    state.botDifficulty = els.botDifficultySelect.value || "easy";
    state.playerName = (els.playerNameInput.value || "Player").trim().slice(0, 20);
    state.roomCode = `BOT-${state.botDifficulty.toUpperCase()}`;
    state.gridSize = Number(els.gridSizeSelect.value) || 5;
    state.targetWord = WORDS[state.gridSize] || "BINGO";
    state.allowDiagonals = Boolean(els.allowDiagonalsCheckbox.checked);
    state.turnTimerSec = Math.max(0, Math.min(120, Number(els.turnTimerInput.value) || 0));
    state.grid = shuffleGrid(state.gridSize);
    state.botGrid = shuffleGrid(state.gridSize);
    state.lockedIn = false;
    state.manualEdit = false;
    state.selectedIndex = null;
    state.calledNumbers = [];
    state.lastCall = null;
    state.seenCallId = null;
    state.messages = [{ sender: "Bot 🤖", text: `Ready (${state.botDifficulty})` }];
    state.winnerId = null;
    state.phase = "setup";
    state.elapsedSec = 0;
    state.currentTurnPlayerId = state.playerId;
    state.players = {
      [state.playerId]: { id: state.playerId, name: state.playerName, lockedIn: false, strikes: 0 },
      bot: { id: "bot", name: `Bot (${state.botDifficulty})`, lockedIn: true, strikes: 0 },
    };
    stopClock();

    els.headerGridBadge.textContent = `${state.gridSize}×${state.gridSize}`;
    els.activeRoomCode.textContent = state.roomCode;
    els.chatStatus.textContent = "Bot 🤖";
    els.lobbyView.classList.remove("active");
    els.gameView.classList.add("active");
    renderAll();
  }

  function leaveMatch() {
    clearTimeout(state.botTimer);
    clearTimeout(state.reactionHideTimer);
    clearTimeout(state.spotlightTimer);
    els.reactionBanner.classList.add("hidden");
    els.callSpotlight.classList.add("hidden");
    stopTurnTimer();
    stopClock();
    detachRoom();
    els.winOverlay.classList.add("hidden");
    state.phase = "lobby";
    els.gameView.classList.remove("active");
    els.lobbyView.classList.add("active");
  }

  function rematch() {
    els.winOverlay.classList.add("hidden");
    els.callSpotlight.classList.add("hidden");
    state.lockedIn = false;
    state.manualEdit = false;
    state.selectedIndex = null;
    state.calledNumbers = [];
    state.lastCall = null;
    state.winnerId = null;
    state.elapsedSec = 0;
    state.grid = shuffleGrid(state.gridSize);
    stopClock();
    stopTurnTimer();

    if (state.mode === "bot") {
      state.botGrid = shuffleGrid(state.gridSize);
      state.phase = "setup";
      state.currentTurnPlayerId = state.playerId;
      state.players[state.playerId].lockedIn = false;
      state.players[state.playerId].strikes = 0;
      state.players.bot.strikes = 0;
      renderAll();
      return;
    }

    updateRoom((room) => {
      const players = room?.players || {};
      Object.keys(players).forEach((id) => {
        players[id].lockedIn = false;
        players[id].strikes = 0;
        players[id].won = false;
      });
      return {
        ...(room || {}),
        phase: "setup",
        calledNumbers: [],
        lastCall: null,
        winnerId: null,
        currentTurnPlayerId: state.playerId,
        players,
      };
    });
  }

  function randomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  }

  function renderAll() {
    renderStatus();
    renderSetup();
    renderGrid();
    renderWordAxis();
    renderChat();
  }

  function renderStatus() {
    const list = Object.values(state.players || {});
    els.playersSummary.textContent = list.length
      ? list.map((p) => `${p.name}${p.lockedIn ? " ✓" : ""}`).join(" vs ")
      : "Waiting...";

    els.remainingCountDisplay.textContent = String(
      Math.max(0, state.gridSize * state.gridSize - state.calledNumbers.length)
    );

    const canPause = state.phase === "playing" || state.phase === "paused";
    els.pauseBtn.disabled = !canPause;
    els.pauseBtn.textContent = state.phase === "paused" ? "Resume ▶️" : "Pause ⏸️";

    els.turnBanner.classList.remove("my-turn", "paused");
    if (state.phase === "setup") {
      els.turnBanner.textContent = state.lockedIn ? "Locked 🔒" : "Setup ✏️";
    } else if (state.phase === "paused") {
      els.turnBanner.textContent = "Paused ⏸️";
      els.turnBanner.classList.add("paused");
    } else if (state.phase === "playing") {
      const mine = state.currentTurnPlayerId === state.playerId;
      els.turnBanner.textContent = mine ? "Tap Grid 🎯" : "Opponent ⏳";
      els.turnBanner.classList.toggle("my-turn", mine);
    } else {
      els.turnBanner.textContent = "Done 🏁";
    }
  }

  function renderSetup() {
    const show = state.phase === "setup";
    els.setupToolbar.classList.toggle("hidden", !show);
    els.shuffleGridBtn.disabled = state.lockedIn;
    els.toggleManualBtn.disabled = state.lockedIn;
    els.readyBtn.disabled = state.lockedIn;
    els.toggleManualBtn.textContent = `Manual: ${state.manualEdit ? "On" : "Off"} ✍️`;
    els.readyBtn.textContent = state.lockedIn ? "Locked ✓" : "Lock In Grid 🔒";
  }

  function renderGrid() {
    const size = state.gridSize;
    els.bingoGrid.style.setProperty("--grid-size", String(size));
    els.bingoGrid.innerHTML = "";

    const calledSet = new Set(state.calledNumbers);
    const lines = getLines(state.grid, size, calledSet, state.allowDiagonals);
    const hits = new Set(lines.flat());
    const spotlightVisible = !els.callSpotlight.classList.contains("hidden");
    const recentNum = spotlightVisible ? state.lastCall?.num : null;
    const canCall = state.phase === "playing" && state.currentTurnPlayerId === state.playerId;

    state.grid.forEach((val, idx) => {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "grid-cell";
      if (calledSet.has(val)) cell.classList.add("struck");
      if (recentNum === val) cell.classList.add("recent-call");
      if (hits.has(idx)) cell.classList.add("line-hit");
      if (state.selectedIndex === idx) cell.classList.add("selected");
      if (canCall && !calledSet.has(val)) cell.classList.add("callable");

      if (state.phase === "setup" && state.manualEdit && !state.lockedIn) {
        const input = document.createElement("input");
        input.type = "number";
        input.min = "1";
        input.max = String(size * size);
        input.value = String(val);
        input.className = "cell-input";
        input.addEventListener("change", (e) => {
          const next = Number(e.target.value);
          const max = size * size;
          if (next >= 1 && next <= max) {
            const old = state.grid.indexOf(next);
            if (old !== -1 && old !== idx) state.grid[old] = state.grid[idx];
            state.grid[idx] = next;
            renderGrid();
          }
        });
        cell.appendChild(input);
      } else {
        cell.textContent = String(val);
        cell.addEventListener("click", () => {
          if (state.phase === "setup" && !state.lockedIn) {
            if (state.selectedIndex === null) state.selectedIndex = idx;
            else if (state.selectedIndex === idx) state.selectedIndex = null;
            else {
              [state.grid[state.selectedIndex], state.grid[idx]] = [
                state.grid[idx],
                state.grid[state.selectedIndex],
              ];
              state.selectedIndex = null;
            }
            renderGrid();
          } else if (state.phase === "playing" && !calledSet.has(val)) {
            callNumber(val, state.playerId);
          }
        });
      }
      els.bingoGrid.appendChild(cell);
    });
  }

  function renderWordAxis() {
    els.boardAxisWrap.classList.toggle("axis-horizontal", state.wordAxis === "horizontal");
    els.boardAxisWrap.classList.toggle("axis-vertical", state.wordAxis === "vertical");
    els.wordAxisBtn.textContent =
      state.wordAxis === "horizontal" ? "Letters: Horizontal ↔️" : "Letters: Vertical ↕️";

    const set = new Set(state.calledNumbers);
    const lines = getLines(state.grid, state.gridSize, set, state.allowDiagonals);
    const strikes = Math.min(lines.length, state.targetWord.length);
    els.linesCountLabel.textContent = `${lines.length} line${lines.length === 1 ? "" : "s"}`;

    els.wordLetters.innerHTML = "";
    [...state.targetWord].forEach((ch, i) => {
      const d = document.createElement("div");
      d.className = "word-letter";
      if (i < strikes) d.classList.add("struck");
      d.textContent = ch;
      els.wordLetters.appendChild(d);
    });

    const opp = Object.values(state.players || {}).find((p) => p.id !== state.playerId);
    els.opponentLetters.innerHTML = "";
    if (!opp) {
      els.opponentLetters.innerHTML = `<span class="muted">Waiting...</span>`;
      return;
    }
    const oppStrikes = Number(opp.strikes) || 0;
    [...state.targetWord].forEach((ch, i) => {
      const d = document.createElement("div");
      d.className = "mini-letter";
      if (i < oppStrikes) d.classList.add("struck");
      d.textContent = ch;
      els.opponentLetters.appendChild(d);
    });
  }

  function renderChat() {
    els.chatMessages.innerHTML = "";
    state.messages.slice(-50).forEach((m) => {
      const row = document.createElement("div");
      row.className = "chat-msg";
      const s = document.createElement("strong");
      s.textContent = `${m.sender}: `;
      const t = document.createElement("span");
      t.textContent = m.text;
      row.append(s, t);
      els.chatMessages.appendChild(row);
    });
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }

  els.helpBtn.addEventListener("click", () => els.helpModal.classList.remove("hidden"));
  els.closeHelpBtn.addEventListener("click", () => els.helpModal.classList.add("hidden"));
  els.helpModal.addEventListener("click", (e) => {
    if (e.target === els.helpModal) els.helpModal.classList.add("hidden");
  });

  els.soundToggleBtn.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    els.soundToggleBtn.textContent = state.soundEnabled ? "🔊" : "🔇";
    els.soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
  });

  els.randomRoomBtn.addEventListener("click", () => {
    els.roomCodeInput.value = randomCode();
  });

  els.gridSizeSelect.addEventListener("change", () => {
    const sz = Number(els.gridSizeSelect.value) || 5;
    els.headerGridBadge.textContent = `${sz}×${sz}`;
  });

  els.hostRoomBtn.addEventListener("click", () => {
    const code = (els.roomCodeInput.value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || randomCode();
    els.roomCodeInput.value = code;
    enterRoom(code);
  });

  els.joinRoomBtn.addEventListener("click", () => {
    const code = (els.roomCodeInput.value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!code) return;
    enterRoom(code);
  });

  els.playBotBtn.addEventListener("click", enterBot);
  els.pauseBtn.addEventListener("click", togglePause);
  els.leaveRoomBtn.addEventListener("click", leaveMatch);
  els.winToLobbyBtn.addEventListener("click", leaveMatch);
  els.rematchBtn.addEventListener("click", rematch);

  document.querySelectorAll(".reaction-btn").forEach((btn) => {
    btn.addEventListener("click", () => sendReaction(btn.dataset.emoji));
  });

  els.shuffleGridBtn.addEventListener("click", () => {
    state.selectedIndex = null;
    state.grid = shuffleGrid(state.gridSize);
    renderGrid();
  });

  els.toggleManualBtn.addEventListener("click", () => {
    state.manualEdit = !state.manualEdit;
    state.selectedIndex = null;
    renderSetup();
    renderGrid();
  });

  els.readyBtn.addEventListener("click", () => {
    state.lockedIn = true;
    state.manualEdit = false;
    state.selectedIndex = null;
    if (state.mode === "bot") {
      state.players[state.playerId].lockedIn = true;
      state.phase = "playing";
      state.currentTurnPlayerId = state.playerId;
      startClock();
      startTurnTimer();
      renderAll();
      return;
    }
    syncPlayer();
    renderAll();
  });

  els.wordAxisBtn.addEventListener("click", () => {
    state.wordAxis = state.wordAxis === "horizontal" ? "vertical" : "horizontal";
    renderWordAxis();
  });

  els.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = els.chatInput.value.trim();
    if (!text) return;
    els.chatInput.value = "";
    const msg = { sender: state.playerName, text };

    if (state.mode === "bot") {
      state.messages = [...state.messages, msg, { sender: "Bot 🤖", text: "nice one" }];
      renderChat();
      return;
    }

    updateRoom((room) => {
      if (!room) return room;
      const list = Array.isArray(room.messages) ? room.messages.slice(-49) : [];
      list.push(msg);
      room.messages = list;
      return room;
    });
  });

  els.roomCodeInput.value = randomCode();
  initDb();
})();
