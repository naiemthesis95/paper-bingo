//@ts-nocheck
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
  const MAX_RATTLES = 2;

  function boot() {
    const state = {
      playerId: getPlayerId(),
      playerName: "Player 1",
      mode: "room",
      isHost: false,
      hostId: null,
      minGamesToClose: 2,
      completedMatches: 0,
      closeRequest: null,
      roomStatus: "open",
      botDifficulty: "easy",
      botGrid: [],
      botTimer: null,
      roomCode: "",
      roundId: 0,
      matchCount: 0,
      gridSize: 5,
      targetWord: "BINGO",
      wordAxis: "horizontal",
      allowDiagonals: true,
      showOpponentProgress: true,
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
      rattlesLeft: MAX_RATTLES,
      seenRattleId: null,
      rattleTimer: null,
      currentTurnPlayerId: null,
      lastLoserId: null,
      players: {},
      messages: [],
      seenReactionId: null,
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
      syncingLock: false,
      turnRecoverySent: false,
      renderRaf: null,
    };

    const $ = (id) => document.getElementById(id);
    const on = (el, evt, handler) => {
      if (el) el.addEventListener(evt, handler);
    };

    const els = {
      floatingEmojiLayer: $("floatingEmojiLayer"),
      headerGridBadge: $("headerGridBadge"),
      helpBtn: $("helpBtn"),
      closeHelpBtn: $("closeHelpBtn"),
      helpModal: $("helpModal"),
      soundToggleBtn: $("soundToggleBtn"),
      lobbyView: $("lobbyView"),
      gameView: $("gameView"),
      playerNameInput: $("playerNameInput"),
      chooseHostBtn: $("chooseHostBtn"),
      chooseJoinBtn: $("chooseJoinBtn"),
      hostPanel: $("hostPanel"),
      joinPanel: $("joinPanel"),
      joinErrorMsg: $("joinErrorMsg"),
      hostRoomCodeInput: $("hostRoomCodeInput"),
      joinRoomCodeInput: $("joinRoomCodeInput"),
      randomRoomBtn: $("randomRoomBtn"),
      gridSizeSelect: $("gridSizeSelect"),
      minGamesToCloseSelect: $("minGamesToCloseSelect"),
      turnTimerInput: $("turnTimerInput"),
      allowDiagonalsCheckbox: $("allowDiagonalsCheckbox"),
      showOpponentProgressCheckbox: $("showOpponentProgressCheckbox"),
      createRoomBtn: $("createRoomBtn"),
      enterRoomBtn: $("enterRoomBtn"),
      botDifficultySelect: $("botDifficultySelect"),
      playBotBtn: $("playBotBtn"),
      activeRoomCode: $("activeRoomCode"),
      playersSummary: $("playersSummary"),
      scorelineDisplay: $("scorelineDisplay"),
      matchClockDisplay: $("matchClockDisplay"),
      remainingCountDisplay: $("remainingCountDisplay"),
      timerWrap: $("timerWrap"),
      timerDisplay: $("timerDisplay"),
      turnBanner: $("turnBanner"),
      pauseBtn: $("pauseBtn"),
      leaveRoomBtn: $("leaveRoomBtn"),
      closeRoomBtn: $("closeRoomBtn"),
      closeConsentModal: $("closeConsentModal"),
      closeConsentText: $("closeConsentText"),
      agreeCloseBtn: $("agreeCloseBtn"),
      declineCloseBtn: $("declineCloseBtn"),
      setupToolbar: $("setupToolbar"),
      shuffleGridBtn: $("shuffleGridBtn"),
      toggleManualBtn: $("toggleManualBtn"),
      readyBtn: $("readyBtn"),
      rattleBtn: $("rattleBtn"),
      wordAxisBtn: $("wordAxisBtn"),
      callSpotlight: $("callSpotlight"),
      callSpotlightBy: $("callSpotlightBy"),
      callSpotlightNum: $("callSpotlightNum"),
      boardAxisWrap: $("boardAxisWrap"),
      wordLetters: $("wordLetters"),
      bingoGrid: $("bingoGrid"),
      opponentProgress: $("opponentProgress"),
      opponentLetters: $("opponentLetters"),
      chatStatus: $("chatStatus"),
      chatMessages: $("chatMessages"),
      chatForm: $("chatForm"),
      chatInput: $("chatInput"),
      winOverlay: $("winOverlay"),
      winWord: $("winWord"),
      winOutcomeBadge: $("winOutcomeBadge"),
      winSubtitle: $("winSubtitle"),
      rematchBtn: $("rematchBtn"),
      toggleWinRevealBtn: $("toggleWinRevealBtn"),
      winToLobbyBtn: $("winToLobbyBtn"),
      winOpponentBoardBox: $("winOpponentBoardBox"),
      winOpponentLabel: $("winOpponentLabel"),
      winOpponentGrid: $("winOpponentGrid"),
    };

    function setJoinError(msg) {
      if (!els.joinErrorMsg) return;
      if (!msg) {
        els.joinErrorMsg.textContent = "";
        els.joinErrorMsg.classList.add("hidden");
        return;
      }
      els.joinErrorMsg.textContent = msg;
      els.joinErrorMsg.classList.remove("hidden");
    }

    function getPlayerId() {
      const k = "bingo_pid";
      try {
        let id = sessionStorage.getItem(k);
        if (!id) {
          id = "p_" + Math.random().toString(36).slice(2, 10);
          sessionStorage.setItem(k, id);
        }
        return id;
      } catch {
        return "p_" + Math.random().toString(36).slice(2, 10);
      }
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
        if (!fb) return;
        const app = fb.apps.find((a) => a.name === "bingo") || fb.initializeApp(firebaseConfig, "bingo");
        state.db = fb.database(app);
        state.transport = "firebase";
      } catch {
        state.db = null;
        state.transport = "local";
      }
    }

    function isCodeClosed(code, cb) {
      try {
        if (localStorage.getItem(`bingo_closed_${code}`) === "1") {
          cb(true);
          return;
        }
      } catch {}

      if (state.transport === "firebase" && state.db) {
        state.db.ref(`closedRooms/${code}`).once("value", (snap) => {
          if (snap.exists()) {
            cb(true);
            return;
          }
          state.db.ref(`rooms/${code}/status`).once("value", (rSnap) => {
            cb(rSnap.val() === "closed");
          });
        }, () => cb(false));
        return;
      }

      try {
        const raw = localStorage.getItem(`bingo_room_${code}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.status === "closed") {
            cb(true);
            return;
          }
        }
      } catch {}
      cb(false);
    }

    function checkRoomForJoin(code, cb) {
      isCodeClosed(code, (closed) => {
        if (closed) {
          cb({ ok: false, reason: `Room ${code} is closed and can no longer be joined.` });
          return;
        }

        if (state.transport === "firebase" && state.db) {
          state.db.ref(`rooms/${code}`).once(
            "value",
            (snap) => {
              const room = snap.val();
              if (!room || room.status === "closed") {
                cb({ ok: false, reason: `Room ${code} does not exist. Check the code with the host.` });
                return;
              }
              cb({ ok: true, room });
            },
            () => {
              cb({ ok: false, reason: "Could not verify room code. Check your connection and try again." });
            }
          );
          return;
        }

        try {
          const raw = localStorage.getItem(`bingo_room_${code}`);
          if (!raw) {
            cb({ ok: false, reason: `Room ${code} does not exist in local rooms.` });
            return;
          }
          const room = JSON.parse(raw);
          if (!room || room.status === "closed") {
            cb({ ok: false, reason: `Room ${code} is closed.` });
            return;
          }
          cb({ ok: true, room });
        } catch {
          cb({ ok: false, reason: `Could not verify room ${code}.` });
        }
      });
    }

    function markCodeClosed(code) {
      try {
        localStorage.setItem(`bingo_closed_${code}`, "1");
      } catch {}
      if (state.transport === "firebase" && state.db) {
        state.db.ref(`closedRooms/${code}`).set({ closedAt: Date.now() }).catch(() => {});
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

    function strikesOf(grid, calledArr = state.calledNumbers) {
      const set = new Set(calledArr);
      return Math.min(
        getLines(grid, state.gridSize, set, state.allowDiagonals).length,
        state.targetWord.length
      );
    }

    function pickStarterId(pids, room) {
      if (!pids.length) return null;
      if (state.mode === "bot") {
        if (state.lastLoserId && pids.includes(state.lastLoserId)) return state.lastLoserId;
        const order = [state.playerId, "bot"].filter((id) => pids.includes(id));
        return order[state.matchCount % order.length] || pids[0];
      }
      const loser = room?.lastLoserId;
      if (loser && pids.includes(loser)) return loser;
      const host = room?.hostId && pids.includes(room.hostId) ? room.hostId : pids[0];
      if (pids.length >= 2 && (Number(room?.matchCount) || 0) % 2 === 1) {
        return pids.find((id) => id !== host) || host;
      }
      return host;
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
        // Ignore blocked audio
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
      if (!els.matchClockDisplay) return;
      const m = String(Math.floor(state.elapsedSec / 60)).padStart(2, "0");
      const s = String(state.elapsedSec % 60).padStart(2, "0");
      els.matchClockDisplay.textContent = `${m}:${s}`;
    }

    function detachRoom() {
      if (state.bc) {
        try { state.bc.close(); } catch {}
        state.bc = null;
      }
      if (state.roomRef && state.roomListener) {
        state.roomRef.off("value", state.roomListener);
      }
      state.roomRef = null;
      state.roomListener = null;
    }

    function safeAttachRoom(code) {
      detachRoom();
      if (state.transport === "firebase" && state.db) {
        state.roomRef = state.db.ref(`rooms/${code}`);
        state.roomListener = (snap) => {
          const val = snap.val();
          if (val) applyRoom(val);
        };
        state.roomRef.on("value", state.roomListener);
        return;
      }

      if (typeof BroadcastChannel === "function") {
        state.bc = new BroadcastChannel(`bingo_room_${code}`);
        state.bc.onmessage = (e) => {
          if (e.data?.room) applyRoom(e.data.room);
        };
      }

      try {
        const raw = localStorage.getItem(`bingo_room_${code}`);
        if (raw) applyRoom(JSON.parse(raw));
      } catch {
        // Ignore storage errors
      }
    }

    function updateRoom(fn, onDone) {
      if (state.mode !== "room" || !state.roomCode) {
        onDone?.();
        return;
      }

      if (state.transport === "firebase" && state.db) {
        const ref = state.db.ref(`rooms/${state.roomCode}`);
        let attempts = 0;

        const runTx = () => {
          attempts += 1;
          ref.transaction(
            (curr) => fn(curr),
            (err, committed, snap) => {
              if (err) {
                if (attempts < 4) {
                  setTimeout(runTx, 120 * attempts);
                  return;
                }
                onDone?.();
                return;
              }
              if (!committed && attempts < 6) {
                setTimeout(runTx, 80 * attempts);
                return;
              }
              const val = snap && snap.val();
              if (val) applyRoom(val);
              onDone?.();
            },
            false
          );
        };

        runTx();
        return;
      }

      let curr = null;
      try {
        curr = JSON.parse(localStorage.getItem(`bingo_room_${state.roomCode}`) || "null");
      } catch {
        curr = null;
      }
      const next = fn(curr);
      if (next) {
        try {
          localStorage.setItem(`bingo_room_${state.roomCode}`, JSON.stringify(next));
        } catch {}
        state.bc?.postMessage({ room: next });
        applyRoom(next);
      }
      onDone?.();
    }

    function syncPlayer(isHostCreate = false, force = false) {
      if (state.syncingLock && !force) return;
      state.syncingLock = true;

      const strikes = strikesOf(state.grid);
      const won = strikes >= state.targetWord.length;

      const finishSync = () => {
        state.syncingLock = false;
        scheduleRender();
      };

      const guardTimer = setTimeout(finishSync, 2500);

      updateRoom((curr) => {
        if (curr?.status === "closed") return curr;

        const room = curr ? {
          ...curr,
          players: { ...(curr.players || {}) },
          calledNumbers: Array.isArray(curr.calledNumbers) ? curr.calledNumbers.slice() : [],
          messages: Array.isArray(curr.messages) ? curr.messages.slice() : [],
        } : {
          code: state.roomCode,
          status: "open",
          roundId: state.roundId || Date.now(),
          matchCount: 0,
          completedMatches: 0,
          minGamesToClose: state.minGamesToClose,
          closeRequest: null,
          hostId: state.playerId,
          gridSize: state.gridSize,
          targetWord: state.targetWord,
          allowDiagonals: state.allowDiagonals,
          showOpponentProgress: state.showOpponentProgress,
          turnTimerSec: state.turnTimerSec,
          phase: "setup",
          calledNumbers: [],
          lastCall: null,
          lastRattle: null,
          messages: [],
          lastReaction: null,
          currentTurnPlayerId: null,
          lastLoserId: null,
          winnerId: null,
          players: {},
        };

        if (!room.roundId) room.roundId = state.roundId || Date.now();
        if (!room.hostId) room.hostId = state.playerId;
        if (!room.status) room.status = "open";

        if (isHostCreate && !curr) {
          room.gridSize = state.gridSize;
          room.targetWord = state.targetWord;
          room.allowDiagonals = state.allowDiagonals;
          room.showOpponentProgress = state.showOpponentProgress;
          room.turnTimerSec = state.turnTimerSec;
          room.minGamesToClose = state.minGamesToClose;
          room.completedMatches = 0;
        }

        const existingWins = Number(room.players[state.playerId]?.wins) || 0;
        room.players[state.playerId] = {
          id: state.playerId,
          name: state.playerName,
          lockedIn: state.lockedIn,
          strikes,
          won,
          wins: existingWins,
          grid: state.grid.slice(),
        };

        const pids = Object.keys(room.players).sort();
        const allLocked =
          pids.length >= 2 && pids.every((id) => Boolean(room.players[id]?.lockedIn));

        if (allLocked && room.phase !== "playing") {
          const noCallsYet = room.calledNumbers.length === 0;
          const anyWon = pids.some((id) => Boolean(room.players[id]?.won));
          if (!anyWon || noCallsYet) {
            room.phase = "playing";
            room.winnerId = null;
            room.currentTurnPlayerId = pickStarterId(pids, room);
          }
        }

        if (room.phase === "playing" && won && !room.winnerId) {
          room.winnerId = state.playerId;
          room.phase = "finished";
          room.completedMatches = (Number(room.completedMatches) || 0) + 1;
          room.players[state.playerId].wins = existingWins + 1;
          room.lastLoserId = pids.find((id) => id !== state.playerId) || null;
        }
        return room;
      }, () => {
        clearTimeout(guardTimer);
        finishSync();
      });
    }

    function requestRoomClose() {
      if (state.mode !== "room" || !state.isHost) return;
      const pids = Object.keys(state.players || {});
      if (pids.length < 2 || state.completedMatches < state.minGamesToClose) return;

      updateRoom((room) => {
        if (!room || room.hostId !== state.playerId) return room;
        return {
          ...room,
          closeRequest: {
            byId: state.playerId,
            byName: state.playerName,
            opponentAgreed: false,
            declinedBy: null,
            at: Date.now(),
          },
        };
      });
    }

    function respondToCloseRequest(agree) {
      els.closeConsentModal?.classList.add("hidden");
      if (state.mode !== "room") return;

      if (!agree) {
        updateRoom((room) => {
          if (!room) return room;
          return {
            ...room,
            closeRequest: null,
          };
        });
        return;
      }

      const code = state.roomCode;
      updateRoom((room) => {
        if (!room) return room;
        return {
          ...room,
          status: "closed",
          closedAt: Date.now(),
          closeRequest: {
            ...(room.closeRequest || {}),
            opponentAgreed: true,
          },
        };
      }, () => {
        markCodeClosed(code);
        leaveMatch();
      });
    }

    function clearSpotlight() {
      clearTimeout(state.spotlightTimer);
      els.callSpotlight?.classList.add("is-empty");
    }

    function showCallSpotlight(by, num, callId) {
      if (callId && callId === state.seenCallId) return;
      if (callId) state.seenCallId = callId;
      state.lastCall = { num, by, id: callId || Date.now() };

      clearTimeout(state.spotlightTimer);
      if (els.callSpotlightBy) els.callSpotlightBy.textContent = `${by} called`;
      if (els.callSpotlightNum) els.callSpotlightNum.textContent = String(num);
      els.callSpotlight?.classList.remove("is-empty");

      scheduleRender();
      state.spotlightTimer = setTimeout(() => {
        els.callSpotlight?.classList.add("is-empty");
        scheduleRender();
      }, 2000);
    }

    function triggerGridRattle(byName) {
      if (!els.bingoGrid) return;
      clearTimeout(state.rattleTimer);
      els.bingoGrid.classList.remove("is-rattling");
      void els.bingoGrid.offsetWidth;
      els.bingoGrid.classList.add("is-rattling");
      beep("call");
      if (byName && els.callSpotlightBy && els.callSpotlightNum && els.callSpotlight?.classList.contains("is-empty")) {
        els.callSpotlightBy.textContent = `${byName} rattled`;
        els.callSpotlightNum.textContent = "🔔";
        els.callSpotlight.classList.remove("is-empty");
        clearTimeout(state.spotlightTimer);
        state.spotlightTimer = setTimeout(() => {
          els.callSpotlight?.classList.add("is-empty");
        }, 1200);
      }
      state.rattleTimer = setTimeout(() => {
        els.bingoGrid?.classList.remove("is-rattling");
      }, 480);
    }

    function sendRattle() {
      if (state.phase !== "playing" || state.rattlesLeft <= 0) return;
      state.rattlesLeft -= 1;

      if (state.mode === "bot") {
        triggerGridRattle("Bot 🤖");
        renderRattleBtn();
        return;
      }

      const entry = {
        id: `${Date.now()}_${state.playerId}`,
        fromId: state.playerId,
        by: state.playerName,
      };
      updateRoom((room) => {
        if (!room) return room;
        return { ...room, lastRattle: entry };
      });
      renderRattleBtn();
    }

    function renderRattleBtn() {
      if (!els.rattleBtn) return;
      els.rattleBtn.textContent = `Rattle (${state.rattlesLeft}) 🔔`;
      els.rattleBtn.disabled = state.phase !== "playing" || state.rattlesLeft <= 0;
    }

    function applyRoom(room) {
      if (room.status === "closed") {
        markCodeClosed(state.roomCode);
        els.closeConsentModal?.classList.add("hidden");
        leaveMatch();
        alert("This room has been closed by both players.");
        return;
      }

      const prevStrikes = strikesOf(state.grid);
      const prevPhase = state.phase;
      const incomingRound = Number(room.roundId) || 0;
      const incomingPhase = room.phase || "setup";

      if (incomingRound && incomingRound !== state.roundId) {
        state.roundId = incomingRound;
        state.lockedIn = false;
        state.manualEdit = false;
        state.selectedIndex = null;
        state.syncingLock = false;
        state.turnRecoverySent = false;
        state.seenCallId = null;
        state.seenReactionId = null;
        state.seenRattleId = null;
        state.rattlesLeft = MAX_RATTLES;
        state.elapsedSec = 0;
        state.grid = shuffleGrid(state.gridSize);
        clearSpotlight();
        stopClock();
        stopTurnTimer();
      }

      state.hostId = room.hostId || null;
      state.isHost = state.hostId === state.playerId;
      state.minGamesToClose = Math.max(0, Number(room.minGamesToClose) || 0);
      state.completedMatches = Math.max(0, Number(room.completedMatches) || 0);
      state.closeRequest = room.closeRequest || null;
      state.matchCount = Number(room.matchCount) || 0;
      state.gridSize = Number(room.gridSize) || state.gridSize;
      state.targetWord = WORDS[state.gridSize] || "BINGO";
      state.allowDiagonals = room.allowDiagonals !== false;
      state.showOpponentProgress = room.showOpponentProgress !== false;
      state.turnTimerSec = Number(room.turnTimerSec) || 0;
      state.phase = incomingPhase;
      state.calledNumbers = Array.isArray(room.calledNumbers) ? room.calledNumbers : [];
      state.messages = Array.isArray(room.messages) ? room.messages : [];
      state.currentTurnPlayerId = room.currentTurnPlayerId || null;
      state.lastLoserId = room.lastLoserId || null;
      state.players = room.players || {};
      state.winnerId = room.winnerId || null;

      if (state.closeRequest && !state.isHost && !state.closeRequest.opponentAgreed) {
        if (els.closeConsentText) {
          els.closeConsentText.textContent = `${state.closeRequest.byName || "Host"} wants to close room ${state.roomCode} permanently. Agree to exit?`;
        }
        els.closeConsentModal?.classList.remove("hidden");
      } else {
        els.closeConsentModal?.classList.add("hidden");
      }

      if (incomingPhase === "setup" && !state.syncingLock) {
        const serverPlayer = state.players[state.playerId];
        state.lockedIn = serverPlayer ? Boolean(serverPlayer.lockedIn) : false;
      }

      if (state.currentTurnPlayerId && state.players[state.currentTurnPlayerId]) {
        state.turnRecoverySent = false;
      }

      if (state.grid.length !== state.gridSize * state.gridSize) {
        state.grid = shuffleGrid(state.gridSize);
      }

      if (strikesOf(state.grid) > prevStrikes) beep("line");

      if (room.lastCall?.id && room.lastCall.id !== state.seenCallId) {
        showCallSpotlight(room.lastCall.by, room.lastCall.num, room.lastCall.id);
      }

      if (room.lastReaction?.id && room.lastReaction.id !== state.seenReactionId) {
        state.seenReactionId = room.lastReaction.id;
        launchFloatingEmoji(room.lastReaction.emoji);
      }

      if (room.lastRattle?.id && room.lastRattle.id !== state.seenRattleId) {
        state.seenRattleId = room.lastRattle.id;
        if (room.lastRattle.fromId !== state.playerId) {
          triggerGridRattle(room.lastRattle.by || "Opponent");
        }
      }

      if (state.phase === "playing" && prevPhase !== "playing") {
        if (!state.clockInterval) startClock();
        state.lastTickAt = Date.now();
        startTurnTimer();
      } else if (state.phase === "paused" || state.phase !== "playing") {
        stopTurnTimer();
      }

      scheduleRender();

      if (state.phase === "finished" && state.winnerId && state.calledNumbers.length > 0) {
        showWin(state.winnerId === state.playerId);
      } else {
        els.winOverlay?.classList.add("hidden");
      }
    }

    function launchFloatingEmoji(emoji) {
      if (!els.floatingEmojiLayer) return;
      const el = document.createElement("div");
      el.className = "floating-emoji";
      el.textContent = emoji;
      el.style.left = `${18 + Math.random() * 64}%`;
      els.floatingEmojiLayer.appendChild(el);
      setTimeout(() => el.remove(), 2200);
    }

    function sendReaction(emoji) {
      if (!emoji) return;
      launchFloatingEmoji(emoji);
      if (state.mode === "bot") return;
      const entry = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: state.playerName,
        emoji,
      };
      updateRoom((room) => {
        if (!room) return room;
        return { ...room, lastReaction: entry };
      });
    }

    function sendChatMessage(rawText) {
      const text = (rawText || "").trim().slice(0, 160);
      if (!text) return;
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
        return { ...room, messages: list };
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
        scheduleRender();
        return;
      }

      updateRoom((room) => {
        if (!room) return room;
        return { ...room, phase: nextPhase };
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

      const callerName =
        callerId === "bot" ? "Bot 🤖" : state.players[callerId]?.name || state.playerName;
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
          const iWon = mine >= state.targetWord.length;
          state.winnerId = iWon ? state.playerId : "bot";
          state.lastLoserId = iWon ? "bot" : state.playerId;
          state.players[state.winnerId].wins = (Number(state.players[state.winnerId].wins) || 0) + 1;
          stopTurnTimer();
          scheduleRender();
          showWin(iWon);
          return;
        }

        state.currentTurnPlayerId = callerId === state.playerId ? "bot" : state.playerId;
        startTurnTimer();
        scheduleRender();
        scheduleBot();
        return;
      }

      const pids = Object.keys(state.players).sort();
      const nextTurn = pids.find((id) => id !== callerId) || callerId;

      updateRoom((room) => {
        if (!room || room.phase !== "playing" || room.currentTurnPlayerId !== callerId) return room;
        const called = Array.isArray(room.calledNumbers) ? room.calledNumbers.slice() : [];
        if (called.includes(num)) return room;
        called.push(num);

        const players = { ...(room.players || {}) };
        let winnerId = room.winnerId || null;
        let phase = room.phase;
        let lastLoserId = room.lastLoserId || null;
        let completedMatches = Number(room.completedMatches) || 0;

        if (players[callerId]) {
          const strikes = strikesOf(state.grid, called);
          players[callerId] = { ...players[callerId], strikes };
          if (strikes >= state.targetWord.length && !winnerId) {
            winnerId = callerId;
            phase = "finished";
            completedMatches += 1;
            players[callerId].wins = (Number(players[callerId].wins) || 0) + 1;
            lastLoserId = pids.find((id) => id !== callerId) || null;
          }
        }

        return {
          ...room,
          calledNumbers: called,
          lastCall: { id: callId, by: callerName, num },
          currentTurnPlayerId: nextTurn,
          players,
          winnerId,
          lastLoserId,
          completedMatches,
          phase,
        };
      });
    }

    function startTurnTimer() {
      stopTurnTimer();
      if (!state.turnTimerSec || state.turnTimerSec <= 0) {
        els.timerWrap?.classList.add("hidden");
        return;
      }
      els.timerWrap?.classList.remove("hidden");
      state.timerRemaining = state.turnTimerSec;
      if (els.timerDisplay) els.timerDisplay.textContent = `${state.timerRemaining}s`;

      state.timerInterval = setInterval(() => {
        if (state.phase !== "playing") return;
        state.timerRemaining -= 1;
        if (els.timerDisplay) els.timerDisplay.textContent = `${Math.max(0, state.timerRemaining)}s`;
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

    function renderOpponentBoardInWin() {
      if (!els.winOpponentGrid) return;
      const opp = Object.values(state.players || {}).find((p) => p.id !== state.playerId);
      const oppGrid = state.mode === "bot" ? state.botGrid : opp?.grid;
      if (els.winOpponentLabel) {
        els.winOpponentLabel.textContent = `${opp?.name || "Opponent"} Grid`;
      }
      els.winOpponentGrid.style.setProperty("--grid-size", String(state.gridSize));
      els.winOpponentGrid.innerHTML = "";
      if (!Array.isArray(oppGrid) || oppGrid.length === 0) {
        els.winOpponentGrid.innerHTML = `<span class="muted">Grid unavailable</span>`;
        return;
      }
      const calledSet = new Set(state.calledNumbers);
      oppGrid.forEach((val) => {
        const cell = document.createElement("div");
        cell.className = "grid-cell";
        if (calledSet.has(val)) cell.classList.add("struck");
        cell.textContent = String(val);
        els.winOpponentGrid.appendChild(cell);
      });
    }

    function showWin(iWon) {
      if (els.winWord) els.winWord.textContent = `${state.targetWord}!`;
      if (els.winOutcomeBadge) els.winOutcomeBadge.textContent = iWon ? "YOU WON! 🎉" : "GAME OVER";
      const winner = state.players[state.winnerId]?.name || "Opponent";
      if (els.winSubtitle) {
        els.winSubtitle.textContent = iWon
          ? "You struck every letter first!"
          : `${winner} struck every letter first.`;
      }
      els.winOpponentBoardBox?.classList.add("hidden");
      if (els.toggleWinRevealBtn) {
        els.toggleWinRevealBtn.classList.remove("hidden");
        els.toggleWinRevealBtn.disabled = false;
        els.toggleWinRevealBtn.textContent = "Opponent Board 👀";
      }
      els.winOverlay?.classList.remove("hidden");
      if (iWon) {
        beep("win");
        launchFloatingEmoji("🎉");
      }
    }

    function enterRoom(code, isHostCreate, existingRoom = null) {
      clearTimeout(state.botTimer);
      clearTimeout(state.rattleTimer);
      clearSpotlight();
      setJoinError("");
      state.mode = "room";
      state.isHost = Boolean(isHostCreate);
      state.hostId = isHostCreate ? state.playerId : existingRoom?.hostId || null;
      state.minGamesToClose = isHostCreate
        ? Math.max(0, Number(els.minGamesToCloseSelect?.value) || 0)
        : Math.max(0, Number(existingRoom?.minGamesToClose) || 2);
      state.completedMatches = Math.max(0, Number(existingRoom?.completedMatches) || 0);
      state.closeRequest = existingRoom?.closeRequest || null;
      state.roomStatus = "open";
      state.playerName = (els.playerNameInput?.value || "Player").trim().slice(0, 20);
      state.roomCode = code;
      state.roundId = Number(existingRoom?.roundId) || Date.now();
      state.matchCount = Number(existingRoom?.matchCount) || 0;
      state.gridSize = isHostCreate
        ? Number(els.gridSizeSelect?.value) || 5
        : Number(existingRoom?.gridSize) || 5;
      state.targetWord = WORDS[state.gridSize] || "BINGO";
      state.allowDiagonals = isHostCreate
        ? Boolean(els.allowDiagonalsCheckbox?.checked)
        : existingRoom?.allowDiagonals !== false;
      state.showOpponentProgress = isHostCreate
        ? Boolean(els.showOpponentProgressCheckbox?.checked)
        : existingRoom?.showOpponentProgress !== false;
      state.turnTimerSec = Math.max(0, Math.min(120, Number(els.turnTimerInput?.value) || 0));
      state.grid = shuffleGrid(state.gridSize);
      state.lockedIn = false;
      state.manualEdit = false;
      state.selectedIndex = null;
      state.calledNumbers = [];
      state.lastCall = null;
      state.seenCallId = null;
      state.seenReactionId = null;
      state.seenRattleId = null;
      state.rattlesLeft = MAX_RATTLES;
      state.messages = [];
      state.winnerId = null;
      state.lastLoserId = null;
      state.phase = "setup";
      state.elapsedSec = 0;
      state.syncingLock = false;
      state.turnRecoverySent = false;
      stopClock();

      if (els.headerGridBadge) els.headerGridBadge.textContent = `${state.gridSize}×${state.gridSize}`;
      if (els.activeRoomCode) els.activeRoomCode.textContent = state.roomCode;
      if (els.chatStatus) els.chatStatus.textContent = state.transport === "firebase" ? "Firebase 🟢" : "Local ⚪";
      els.lobbyView?.classList.remove("active");
      els.gameView?.classList.add("active");

      safeAttachRoom(state.roomCode);
      syncPlayer(isHostCreate, true);
      scheduleRender();
    }

    function enterBot() {
      detachRoom();
      clearTimeout(state.rattleTimer);
      clearSpotlight();
      setJoinError("");
      els.closeConsentModal?.classList.add("hidden");
      state.mode = "bot";
      state.isHost = false;
      state.closeRequest = null;
      state.botDifficulty = els.botDifficultySelect?.value || "easy";
      state.playerName = (els.playerNameInput?.value || "Player").trim().slice(0, 20);
      state.roomCode = `BOT-${state.botDifficulty.toUpperCase()}`;
      state.matchCount = 0;
      state.gridSize = Number(els.gridSizeSelect?.value) || 5;
      state.targetWord = WORDS[state.gridSize] || "BINGO";
      state.allowDiagonals = Boolean(els.allowDiagonalsCheckbox?.checked);
      state.showOpponentProgress = Boolean(els.showOpponentProgressCheckbox?.checked);
      state.turnTimerSec = Math.max(0, Math.min(120, Number(els.turnTimerInput?.value) || 0));
      state.grid = shuffleGrid(state.gridSize);
      state.botGrid = shuffleGrid(state.gridSize);
      state.lockedIn = false;
      state.manualEdit = false;
      state.selectedIndex = null;
      state.syncingLock = false;
      state.turnRecoverySent = false;
      state.calledNumbers = [];
      state.lastCall = null;
      state.seenCallId = null;
      state.seenReactionId = null;
      state.seenRattleId = null;
      state.rattlesLeft = MAX_RATTLES;
      state.messages = [{ sender: "Bot 🤖", text: `Ready (${state.botDifficulty})` }];
      state.winnerId = null;
      state.lastLoserId = null;
      state.phase = "setup";
      state.elapsedSec = 0;
      state.currentTurnPlayerId = state.playerId;
      state.players = {
        [state.playerId]: { id: state.playerId, name: state.playerName, lockedIn: false, strikes: 0, won: false, wins: 0, grid: state.grid.slice() },
        bot: { id: "bot", name: `Bot (${state.botDifficulty})`, lockedIn: true, strikes: 0, won: false, wins: 0, grid: state.botGrid.slice() },
      };
      stopClock();

      if (els.headerGridBadge) els.headerGridBadge.textContent = `${state.gridSize}×${state.gridSize}`;
      if (els.activeRoomCode) els.activeRoomCode.textContent = state.roomCode;
      if (els.chatStatus) els.chatStatus.textContent = "Bot 🤖";
      els.lobbyView?.classList.remove("active");
      els.gameView?.classList.add("active");
      scheduleRender();
    }

    function leaveMatch() {
      clearTimeout(state.botTimer);
      clearTimeout(state.rattleTimer);
      clearSpotlight();
      stopTurnTimer();
      stopClock();
      detachRoom();
      els.winOverlay?.classList.add("hidden");
      els.closeConsentModal?.classList.add("hidden");
      state.syncingLock = false;
      state.turnRecoverySent = false;
      state.isHost = false;
      state.closeRequest = null;
      state.phase = "lobby";
      els.gameView?.classList.remove("active");
      els.lobbyView?.classList.add("active");
    }

    function rematch() {
      els.winOverlay?.classList.add("hidden");
      clearSpotlight();
      clearTimeout(state.botTimer);
      clearTimeout(state.rattleTimer);

      state.lockedIn = false;
      state.manualEdit = false;
      state.selectedIndex = null;
      state.syncingLock = false;
      state.turnRecoverySent = false;
      state.calledNumbers = [];
      state.lastCall = null;
      state.seenCallId = null;
      state.seenReactionId = null;
      state.seenRattleId = null;
      state.rattlesLeft = MAX_RATTLES;
      state.winnerId = null;
      state.elapsedSec = 0;
      state.matchCount += 1;
      state.grid = shuffleGrid(state.gridSize);
      stopClock();
      stopTurnTimer();

      if (state.mode === "bot") {
        state.botGrid = shuffleGrid(state.gridSize);
        state.phase = "setup";
        state.currentTurnPlayerId = pickStarterId([state.playerId, "bot"], null);
        state.players[state.playerId] = {
          ...state.players[state.playerId],
          lockedIn: false,
          strikes: 0,
          won: false,
          wins: Number(state.players[state.playerId]?.wins) || 0,
          grid: state.grid.slice(),
        };
        state.players.bot = {
          ...state.players.bot,
          lockedIn: true,
          strikes: 0,
          won: false,
          wins: Number(state.players.bot?.wins) || 0,
          grid: state.botGrid.slice(),
        };
        scheduleRender();
        return;
      }

      const nextRoundId = Date.now();
      state.roundId = nextRoundId;
      state.phase = "setup";

      updateRoom((room) => {
        const players = { ...(room?.players || {}) };
        Object.keys(players).forEach((id) => {
          players[id] = {
            ...players[id],
            lockedIn: false,
            strikes: 0,
            won: false,
            wins: Number(players[id].wins) || 0,
          };
        });
        players[state.playerId] = {
          id: state.playerId,
          name: state.playerName,
          lockedIn: false,
          strikes: 0,
          won: false,
          wins: Number(players[state.playerId]?.wins) || 0,
          grid: state.grid.slice(),
        };
        const pids = Object.keys(players).sort();
        return {
          ...(room || {}),
          code: state.roomCode,
          roundId: nextRoundId,
          matchCount: (Number(room?.matchCount) || 0) + 1,
          phase: "setup",
          calledNumbers: [],
          lastCall: null,
          lastReaction: null,
          lastRattle: null,
          closeRequest: null,
          winnerId: null,
          currentTurnPlayerId: pickStarterId(pids, room),
          players,
        };
      }, () => {
        state.syncingLock = false;
        scheduleRender();
      });
    }

    function randomCode() {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    }

    function scheduleRender() {
      if (state.renderRaf) return;
      state.renderRaf = requestAnimationFrame(() => {
        state.renderRaf = null;
        renderAll();
      });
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
      if (els.playersSummary) {
        els.playersSummary.textContent = list.length
          ? list.map((p) => `${p.name}${p.lockedIn ? " ✓" : ""}`).join(" vs ")
          : "Waiting...";
      }

      if (els.scorelineDisplay) {
        const me = state.players?.[state.playerId];
        const opp = Object.values(state.players || {}).find((p) => p.id !== state.playerId);
        if (me && opp) {
          els.scorelineDisplay.textContent = `${me.name} ${Number(me.wins) || 0} - ${Number(opp.wins) || 0} ${opp.name}`;
        } else if (me) {
          els.scorelineDisplay.textContent = `${me.name} ${Number(me.wins) || 0}`;
        } else {
          els.scorelineDisplay.textContent = "0 - 0";
        }
      }

      if (els.remainingCountDisplay) {
        els.remainingCountDisplay.textContent = String(
          Math.max(0, state.gridSize * state.gridSize - state.calledNumbers.length)
        );
      }

      if (els.pauseBtn) {
        const canPause = state.phase === "playing" || state.phase === "paused";
        els.pauseBtn.disabled = !canPause;
        els.pauseBtn.textContent = state.phase === "paused" ? "Resume ▶️" : "Pause ⏸️";
      }

      if (els.closeRoomBtn) {
        const showClose = state.mode === "room" && state.isHost;
        els.closeRoomBtn.classList.toggle("hidden", !showClose);
        if (showClose) {
          const hasPair = Object.keys(state.players || {}).length >= 2;
          const gamesLeft = Math.max(0, state.minGamesToClose - state.completedMatches);
          const pending = Boolean(state.closeRequest && !state.closeRequest.opponentAgreed);
          els.closeRoomBtn.disabled = !hasPair || gamesLeft > 0 || pending;
          els.closeRoomBtn.textContent = pending
            ? "Waiting..."
            : gamesLeft > 0
              ? `Close (${gamesLeft} left) 🔒`
              : "Close 🔒";
        }
      }

      if (els.turnBanner) {
        els.turnBanner.classList.remove("my-turn", "paused");
        if (state.phase === "setup") {
          els.turnBanner.textContent = state.lockedIn ? "Locked 🔒" : "Setup ✏️";
        } else if (state.phase === "paused") {
          els.turnBanner.textContent = "Paused ⏸️";
          els.turnBanner.classList.add("paused");
        } else if (state.phase === "playing") {
          const validTurnOwner =
            Boolean(state.currentTurnPlayerId) &&
            Boolean(state.players?.[state.currentTurnPlayerId]);
          if (!validTurnOwner && state.mode === "room" && state.lockedIn && !state.turnRecoverySent) {
            state.turnRecoverySent = true;
            syncPlayer(false, true);
          }
          const mine = state.currentTurnPlayerId === state.playerId;
          els.turnBanner.textContent = !validTurnOwner
            ? "Syncing Turn..."
            : mine
              ? "Tap Grid 🎯"
              : "Opponent ⏳";
          els.turnBanner.classList.toggle("my-turn", mine && validTurnOwner);
        } else {
          els.turnBanner.textContent = "Done 🏁";
        }
      }

      renderRattleBtn();
    }

    function renderSetup() {
      const show = state.phase === "setup";
      els.setupToolbar?.classList.toggle("hidden", !show);
      const disabled = state.lockedIn || state.syncingLock;
      if (els.shuffleGridBtn) els.shuffleGridBtn.disabled = disabled;
      if (els.toggleManualBtn) {
        els.toggleManualBtn.disabled = disabled;
        els.toggleManualBtn.textContent = `Manual: ${state.manualEdit ? "On" : "Off"} ✍️`;
      }
      if (els.readyBtn) {
        els.readyBtn.disabled = disabled;
        els.readyBtn.textContent = state.lockedIn ? "Locked ✓" : "Lock In Grid 🔒";
      }
    }

    function renderGrid() {
      if (!els.bingoGrid) return;
      const size = state.gridSize;
      els.bingoGrid.style.setProperty("--grid-size", String(size));
      els.bingoGrid.innerHTML = "";

      const calledSet = new Set(state.calledNumbers);
      const lines = getLines(state.grid, size, calledSet, state.allowDiagonals);
      const hits = new Set(lines.flat());
      const spotlightVisible = els.callSpotlight && !els.callSpotlight.classList.contains("is-empty");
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
              scheduleRender();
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
              scheduleRender();
            } else if (state.phase === "playing" && !calledSet.has(val)) {
              callNumber(val, state.playerId);
            }
          });
        }
        els.bingoGrid.appendChild(cell);
      });
    }

    function renderWordAxis() {
      els.boardAxisWrap?.classList.toggle("axis-horizontal", state.wordAxis === "horizontal");
      els.boardAxisWrap?.classList.toggle("axis-vertical", state.wordAxis === "vertical");
      if (els.wordAxisBtn) {
        els.wordAxisBtn.textContent =
          state.wordAxis === "horizontal" ? "Letters: Horizontal ↔️" : "Letters: Vertical ↕️";
      }

      const strikes = strikesOf(state.grid);

      if (els.wordLetters) {
        els.wordLetters.innerHTML = "";
        [...state.targetWord].forEach((ch, i) => {
          const d = document.createElement("div");
          d.className = "word-letter";
          if (i < strikes) d.classList.add("struck");
          d.textContent = ch;
          els.wordLetters.appendChild(d);
        });
      }

      els.opponentProgress?.classList.toggle("hidden", !state.showOpponentProgress);
      if (els.opponentLetters && state.showOpponentProgress) {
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
    }

    function renderChat() {
      if (!els.chatMessages) return;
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

    // Lobby panel buttons
    on(els.chooseHostBtn, "click", () => {
      setJoinError("");
      els.hostPanel?.classList.remove("hidden");
      els.joinPanel?.classList.add("hidden");
      if (els.hostRoomCodeInput && !els.hostRoomCodeInput.value.trim()) {
        els.hostRoomCodeInput.value = randomCode();
      }
    });

    on(els.chooseJoinBtn, "click", () => {
      setJoinError("");
      els.joinPanel?.classList.remove("hidden");
      els.hostPanel?.classList.add("hidden");
      els.joinRoomCodeInput?.focus();
    });

    on(els.joinRoomCodeInput, "input", () => setJoinError(""));

    on(els.randomRoomBtn, "click", () => {
      if (els.hostRoomCodeInput) els.hostRoomCodeInput.value = randomCode();
    });

    on(els.createRoomBtn, "click", () => {
      const raw = els.hostRoomCodeInput?.value || "";
      const code = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || randomCode();
      if (els.hostRoomCodeInput) els.hostRoomCodeInput.value = code;
      isCodeClosed(code, (closed) => {
        if (closed) {
          alert(`Room ${code} was previously closed. Pick another code.`);
          return;
        }
        enterRoom(code, true, null);
      });
    });

    on(els.enterRoomBtn, "click", () => {
      const raw = els.joinRoomCodeInput?.value || "";
      const code = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!code) {
        setJoinError("Enter a room code to join.");
        els.joinRoomCodeInput?.focus();
        return;
      }
      if (els.enterRoomBtn) els.enterRoomBtn.disabled = true;
      setJoinError("Checking room code...");
      checkRoomForJoin(code, (res) => {
        if (els.enterRoomBtn) els.enterRoomBtn.disabled = false;
        if (!res.ok) {
          setJoinError(res.reason);
          return;
        }
        enterRoom(code, false, res.room);
      });
    });

    // Modals & header
    on(els.helpBtn, "click", () => els.helpModal?.classList.remove("hidden"));
    on(els.closeHelpBtn, "click", () => els.helpModal?.classList.add("hidden"));
    on(els.helpModal, "click", (e) => {
      if (e.target === els.helpModal) els.helpModal.classList.add("hidden");
    });

    on(els.agreeCloseBtn, "click", () => respondToCloseRequest(true));
    on(els.declineCloseBtn, "click", () => respondToCloseRequest(false));

    on(els.soundToggleBtn, "click", () => {
      state.soundEnabled = !state.soundEnabled;
      els.soundToggleBtn.textContent = state.soundEnabled ? "🔊" : "🔇";
      els.soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
    });

    on(els.gridSizeSelect, "change", () => {
      const sz = Number(els.gridSizeSelect.value) || 5;
      if (els.headerGridBadge) els.headerGridBadge.textContent = `${sz}×${sz}`;
    });

    on(els.playBotBtn, "click", enterBot);
    on(els.pauseBtn, "click", togglePause);
    on(els.leaveRoomBtn, "click", leaveMatch);
    on(els.closeRoomBtn, "click", requestRoomClose);
    on(els.winToLobbyBtn, "click", leaveMatch);
    on(els.rematchBtn, "click", rematch);
    on(els.rattleBtn, "click", sendRattle);

    on(els.toggleWinRevealBtn, "click", () => {
      const isHidden = els.winOpponentBoardBox?.classList.contains("hidden");
      if (isHidden) {
        renderOpponentBoardInWin();
        els.winOpponentBoardBox?.classList.remove("hidden");
        if (els.toggleWinRevealBtn) els.toggleWinRevealBtn.textContent = "Hide Board 🙈";
      } else {
        els.winOpponentBoardBox?.classList.add("hidden");
        if (els.toggleWinRevealBtn) els.toggleWinRevealBtn.textContent = "Opponent Board 👀";
      }
    });

    document.querySelectorAll(".reaction-btn").forEach((btn) => {
      btn.addEventListener("click", () => sendReaction(btn.dataset.emoji));
    });

    document.querySelectorAll(".callout-btn").forEach((btn) => {
      btn.addEventListener("click", () => sendChatMessage(btn.dataset.callout));
    });

    on(els.shuffleGridBtn, "click", () => {
      state.selectedIndex = null;
      state.grid = shuffleGrid(state.gridSize);
      scheduleRender();
    });

    on(els.toggleManualBtn, "click", () => {
      state.manualEdit = !state.manualEdit;
      state.selectedIndex = null;
      scheduleRender();
    });

    on(els.readyBtn, "click", () => {
      state.lockedIn = true;
      state.manualEdit = false;
      state.selectedIndex = null;
      state.turnRecoverySent = false;
      if (state.mode === "bot") {
        state.players[state.playerId].lockedIn = true;
        state.players[state.playerId].grid = state.grid.slice();
        state.phase = "playing";
        state.currentTurnPlayerId = pickStarterId([state.playerId, "bot"], null);
        startClock();
        startTurnTimer();
        scheduleRender();
        scheduleBot();
        return;
      }
      syncPlayer(false, true);
      scheduleRender();
    });

    on(els.wordAxisBtn, "click", () => {
      state.wordAxis = state.wordAxis === "horizontal" ? "vertical" : "horizontal";
      renderWordAxis();
    });

    on(els.chatForm, "submit", (e) => {
      e.preventDefault();
      const text = els.chatInput?.value || "";
      if (!text.trim()) return;
      if (els.chatInput) els.chatInput.value = "";
      sendChatMessage(text);
    });

    if (els.hostRoomCodeInput) els.hostRoomCodeInput.value = randomCode();
    initDb();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
