(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const resetBtn = document.getElementById("resetBtn");
  const overlayStartBtn = document.getElementById("overlayStartBtn");
  const overlay = document.getElementById("overlay");
  const scoreVal = document.getElementById("scoreVal");
  const seamVal = document.getElementById("seamVal");
  const timeVal = document.getElementById("timeVal");
  const livesVal = document.getElementById("livesVal");
  const spoolVal = document.getElementById("spoolVal");
  const woundVal = document.getElementById("woundVal");
  const levelBadge = document.getElementById("levelBadge");
  const overlayEyebrow = document.getElementById("overlayEyebrow");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const tempVal = document.getElementById("tempVal");
  const statusVal = document.getElementById("statusVal");
  const posReadout = document.getElementById("posReadout");

  const W = canvas.width;
  const H = canvas.height;
  const GANTRY_Y = 74;
  const FLOOR_Y = 470;
  const MARGIN_X = 76;

  const THREAD_COLORS = [
    { name: "Copper", hex: "#ff8c2a" },
    { name: "Cobalt", hex: "#3da5ff" },
    { name: "Emerald", hex: "#38d39f" },
    { name: "Crimson", hex: "#ff4d6d" },
  ];

  const state = {
    mode: "ready", // "ready" | "running" | "paused" | "empty" | "gameover" | "timeout" | "complete"
    level: 1,
    score: 0,
    woundCount: 0,
    mirrorRotations: 0,
    timeLeft: 60,
    lives: 3,
    invulnTimer: 0,
    slagSpawnTimer: 1.8,
    slagObstacles: [],
    spoolMax: 8,
    spoolRemaining: 8,
    mirrorAngleDeg: 0,
    mirrorDisplayDeg: 0,
    switchOn: false,
    switchCenterOn: false,
    switchRightOn: false,
    switchPos: { x: 96, y: FLOOR_Y - 18 },
    switchCenterPos: { x: W / 2, y: FLOOR_Y - 18 },
    switchRightPos: { x: W - 96, y: FLOOR_Y - 18 },
    mirrors: [
      { x: 200, y: 175, angleDeg: 0, displayDeg: 0, bank: "left" },
      { x: 290, y: 245, angleDeg: 0, displayDeg: 0, bank: "left" },
      { x: 670, y: 245, angleDeg: 0, displayDeg: 0, bank: "right" },
      { x: 760, y: 175, angleDeg: 0, displayDeg: 0, bank: "right" },
    ],
    seamLevel: 1,
    seamPattern: [],
    seamProgress: 0,
    seamFlash: 0,
    time: 0,
    bobbin: {
      x: W / 2,
      y: 220,
      targetX: W / 2,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVel: 0,
      spin: 0,
      dripTimer: 0.6,
      radius: 26,
      minY: 130,
      maxY: FLOOR_Y - 56,
      woundColors: [],
    },
    bobbin2: {
      x: 620,
      y: 250,
      targetX: 620,
      vx: 0,
      angle: 0,
      angularVel: 0,
      spin: 1.5,
      dripTimer: 0.9,
      radius: 26,
      woundColors: [],
    },
    player: {
      x: W / 2,
      y: FLOOR_Y - 24,
      vx: 0,
      vy: 0,
      w: 28,
      h: 48,
      facing: 1,
      onGround: true,
      walkPhase: 0,
      carrying: null,
    },
    threads: [],
    keys: new Set(),
    dragging: false,
    selectedThread: null,
    mouse: { x: W / 2, y: H / 2 },
    hoveredThread: null,
    embers: [],
    sparks: [],
  };

  function seedEmbers() {
    state.embers = Array.from({ length: 42 }, () => ({
      x: Math.random() * W,
      y: FLOOR_Y - Math.random() * (FLOOR_Y - 40),
      r: 1 + Math.random() * 2.4,
      vy: 18 + Math.random() * 44,
      vx: (Math.random() - 0.5) * 18,
      alpha: 0.35 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function spawnThreads() {
    const spots = [140, 290, 670, 820];
    state.threads = spots.map((x, idx) => ({
      x,
      y: FLOOR_Y - 14,
      color: THREAD_COLORS[idx % THREAD_COLORS.length],
      bobPhase: Math.random() * Math.PI * 2,
    }));
  }

  function generateSeamPattern() {
    const length = state.level >= 2 ? 6 : 4;
    const pool = [...THREAD_COLORS];
    state.seamPattern = [];
    for (let i = 0; i < length; i++) {
      // Avoid repeating the exact same colour back-to-back on complex patterns
      const prev = state.seamPattern[i - 1];
      const candidates = state.level >= 2 && prev ? pool.filter((c) => c.hex !== prev.hex) : pool;
      state.seamPattern.push(candidates[Math.floor(Math.random() * candidates.length)]);
    }
    state.seamProgress = 0;
  }

  function updateHUD() {
    levelBadge.textContent = `LEVEL ${state.level}`;
    scoreVal.textContent = String(state.score);
    seamVal.textContent = String(state.seamLevel);
    timeVal.textContent = `${Math.ceil(state.timeLeft)}s`;
    timeVal.style.color = state.timeLeft <= 10 ? "#ff4d6d" : "";
    livesVal.textContent = String(state.lives);
    spoolVal.textContent = `${state.spoolRemaining}/${state.spoolMax}`;
    woundVal.textContent = String(state.woundCount);
    const heat = Math.round(
      760 + ((state.bobbin.y - state.bobbin.minY) / (state.bobbin.maxY - state.bobbin.minY)) * 420
    );
    tempVal.textContent = `${heat}°C`;
    statusVal.textContent = state.mode.toUpperCase();
    posReadout.textContent = `Player X: ${Math.round(state.player.x)} · Y: ${Math.round(state.player.y)}`;
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    if (nextMode === "running") {
      overlay.classList.add("hidden");
      startBtn.disabled = true;
      pauseBtn.disabled = false;
      pauseBtn.textContent = "Pause";
    } else if (nextMode === "paused") {
      overlay.classList.add("hidden");
      startBtn.disabled = true;
      pauseBtn.disabled = false;
      pauseBtn.textContent = "Resume";
    } else if (nextMode === "empty") {
      overlayEyebrow.textContent = "SPOOL DEPLETED";
      overlayTitle.textContent = `Score: ${state.score}`;
      overlayDesc.textContent = `You completed ${state.seamLevel - 1} seam(s) and wound ${state.woundCount} thread(s) before running out of spool capacity.`;
      overlayStartBtn.textContent = "Restart Run";
      overlay.classList.remove("hidden");
      startBtn.disabled = true;
      pauseBtn.disabled = true;
      pauseBtn.textContent = "Pause";
    } else if (nextMode === "gameover") {
      overlayEyebrow.textContent = "SLAG CRUST HIT";
      overlayTitle.textContent = `Game Over · ${state.score}`;
      overlayDesc.textContent = `You ran out of lives! Seams completed: ${state.seamLevel - 1} · Threads wound: ${state.woundCount}.`;
      overlayStartBtn.textContent = "Restart Run";
      overlay.classList.remove("hidden");
      startBtn.disabled = true;
      pauseBtn.disabled = true;
      pauseBtn.textContent = "Pause";
    } else if (nextMode === "timeout") {
      overlayEyebrow.textContent = "TIME'S UP";
      overlayTitle.textContent = `Time Out · ${state.score}`;
      overlayDesc.textContent = `The furnace cooled before the seam was finished! Seams completed: ${state.seamLevel - 1} · Threads wound: ${state.woundCount}.`;
      overlayStartBtn.textContent = "Restart Run";
      overlay.classList.remove("hidden");
      startBtn.disabled = true;
      pauseBtn.disabled = true;
      pauseBtn.textContent = "Pause";
    } else if (nextMode === "complete") {
      if (state.level === 1) {
        overlayEyebrow.textContent = "LEVEL 1 COMPLETE";
        overlayTitle.textContent = `Victory! · ${state.score}`;
        overlayDesc.textContent = `All Level 1 objectives finished! Ready for the hotter, faster Deep Smelter in Level 2?`;
        overlayStartBtn.textContent = "Enter Level 2";
      } else {
        overlayEyebrow.textContent = "FINAL VICTORY · 20/20 PHASES COMPLETED";
        overlayTitle.textContent = `Master Smith! · ${state.score}`;
        overlayDesc.textContent = `Completed Phases: 20/20 · Final Score: ${state.score} · Threads Wound: ${state.woundCount} · Mirror Rotations: ${state.mirrorRotations} · Time Left: ${Math.ceil(state.timeLeft)}s.`;
        overlayStartBtn.textContent = "Restart Game";
      }
      overlay.classList.remove("hidden");
      startBtn.disabled = true;
      pauseBtn.disabled = true;
      pauseBtn.textContent = "Pause";
    } else {
      overlayEyebrow.textContent = "PHASE 15 · LIMITED SPOOLS";
      overlayTitle.textContent = "Crucible Bobbin";
      overlayDesc.textContent =
        "Spool capacity is now strictly limited to 8 windings! Plan every thread connection carefully to complete Level 1 and the 6-stitch Level 2 seam.";
      overlayStartBtn.textContent = "Enter Foundry";
      overlay.classList.remove("hidden");
      startBtn.disabled = false;
      pauseBtn.disabled = true;
      pauseBtn.textContent = "Pause";
    }
    updateHUD();
  }

  function resetGame(level = 1) {
    state.level = level;
    state.score = level === 1 ? 0 : state.score;
    state.woundCount = 0;
    state.mirrorRotations = 0;
    state.timeLeft = level >= 2 ? 45 : 60;
    state.lives = 3;
    state.invulnTimer = 0;
    state.slagSpawnTimer = level >= 2 ? 1.1 : 1.8;
    state.slagObstacles = [];
    state.mirrorAngleDeg = 0;
    state.mirrorDisplayDeg = 0;
    state.switchOn = false;
    state.switchCenterOn = false;
    state.switchRightOn = false;
    for (const m of state.mirrors) {
      m.angleDeg = 0;
      m.displayDeg = 0;
    }
    state.spoolMax = 8;
    state.spoolRemaining = state.spoolMax;
    state.seamLevel = 1;
    state.seamFlash = 0;
    generateSeamPattern();
    state.bobbin.x = level >= 2 ? 340 : W / 2;
    state.bobbin.y = 220;
    state.bobbin.targetX = state.bobbin.x;
    state.bobbin.vx = 0;
    state.bobbin.vy = 0;
    state.bobbin.angle = 0;
    state.bobbin.angularVel = 0;
    state.bobbin.spin = 0;
    state.bobbin.dripTimer = 0.6;
    state.bobbin.woundColors = [];
    state.bobbin2.x = 620;
    state.bobbin2.y = 250;
    state.bobbin2.targetX = 620;
    state.bobbin2.vx = 0;
    state.bobbin2.angle = 0;
    state.bobbin2.angularVel = 0;
    state.bobbin2.spin = 1.5;
    state.bobbin2.dripTimer = 0.9;
    state.bobbin2.woundColors = [];
    state.player.x = W / 2;
    state.player.y = FLOOR_Y - state.player.h / 2;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.facing = 1;
    state.player.onGround = true;
    state.player.walkPhase = 0;
    state.player.carrying = null;
    state.sparks = [];
    spawnThreads();
    seedEmbers();
    setMode("ready");
  }

  function toggleMirrorSwitch(bank = "left") {
    if (bank === "left") {
      state.switchOn = !state.switchOn;
    } else if (bank === "center") {
      state.switchCenterOn = !state.switchCenterOn;
    } else {
      state.switchRightOn = !state.switchRightOn;
    }
    state.mirrorAngleDeg = (state.mirrorAngleDeg + 45) % 360;
    state.mirrorRotations += 1;
    for (const m of state.mirrors) {
      if (bank === "center" || m.bank === bank) {
        m.angleDeg = (m.angleDeg + 45) % 360;
        for (let k = 0; k < 6; k++) {
          state.sparks.push({
            type: "spark",
            x: m.x,
            y: m.y,
            vx: (Math.random() - 0.5) * 140,
            vy: (Math.random() - 0.5) * 140,
            r: 1.8 + Math.random() * 1.5,
            life: 0.35 + Math.random() * 0.2,
          });
        }
      }
    }
    checkLevelComplete();
  }

  function checkLevelComplete() {
    if (state.mode !== "running") return;
    if (state.level === 1 && state.seamLevel >= 2 && state.mirrorRotations >= 1) {
      setMode("complete");
    } else if (state.level >= 2 && state.seamLevel >= 2 && state.mirrorRotations >= 2) {
      setMode("complete");
    }
  }

  // Input handlers
  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(code)) {
      e.preventDefault();
    }
    if (code === "KeyP" && state.mode !== "ready") {
      setMode(state.mode === "running" ? "paused" : "running");
      return;
    }
    if (code === "KeyE" && state.mode === "running") {
      if (Math.abs(state.player.x - state.switchPos.x) < 60) {
        toggleMirrorSwitch("left");
      } else if (Math.abs(state.player.x - state.switchCenterPos.x) < 60) {
        toggleMirrorSwitch("center");
      } else if (Math.abs(state.player.x - state.switchRightPos.x) < 60) {
        toggleMirrorSwitch("right");
      }
    }
    state.keys.add(code);
  });

  window.addEventListener("keyup", (e) => {
    state.keys.delete(e.code);
  });

  function pointerToCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  function windThreadToBobbin(color, target = state.bobbin) {
    const b = target;
    b.woundColors.push(color.hex);
    if (b.woundColors.length > 6) {
      b.woundColors.shift();
    }
    state.woundCount += 1;
    state.spoolRemaining = Math.max(0, state.spoolRemaining - 1);

    const target = state.seamPattern[state.seamProgress];
    if (target && color.hex === target.hex) {
      state.seamProgress += 1;
      state.score += 150;
      if (state.seamProgress >= state.seamPattern.length) {
        state.score += 300;
        state.timeLeft += 10;
        state.seamLevel += 1;
        state.seamFlash = 0.8;
        generateSeamPattern();
        checkLevelComplete();
      }
    } else {
      state.score += 25;
    }

    if (state.mode === "running" && state.spoolRemaining <= 0) {
      setMode("empty");
    }

    for (let k = 0; k < 10; k++) {
      state.sparks.push({
        type: "spark",
        x: b.x + (Math.random() - 0.5) * 32,
        y: b.y,
        vx: (Math.random() - 0.5) * 180,
        vy: -(40 + Math.random() * 140),
        r: 2 + Math.random() * 2,
        life: 0.45 + Math.random() * 0.3,
      });
    }
  }

  function respawnThread() {
    const sideX = Math.random() < 0.5 ? 110 + Math.random() * 220 : W - 330 + Math.random() * 220;
    const nextColor = THREAD_COLORS[Math.floor(Math.random() * THREAD_COLORS.length)];
    state.threads.push({
      x: sideX,
      y: FLOOR_Y - 14,
      color: nextColor,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  function findThreadAt(x, y) {
    for (const t of state.threads) {
      if (Math.hypot(x - t.x, y - t.y) < 28) {
        return t;
      }
    }
    return null;
  }

  function findBobbinAt(x, y, radius = 56) {
    if (Math.hypot(x - state.bobbin.x, y - state.bobbin.y) < radius) {
      return state.bobbin;
    }
    if (state.level >= 2 && Math.hypot(x - state.bobbin2.x, y - state.bobbin2.y) < radius) {
      return state.bobbin2;
    }
    return null;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.seamFlash > 0) {
      state.seamFlash = Math.max(0, state.seamFlash - dt);
    }

    // Smoothly interpolate each mirror panel toward its target 45° increment
    for (const m of state.mirrors) {
      const diff = m.angleDeg - m.displayDeg;
      const wrappedDiff = ((diff + 540) % 360) - 180;
      m.displayDeg += wrappedDiff * Math.min(1, dt * 10);
    }

    if (state.mode !== "running") return;

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) {
      setMode("timeout");
      return;
    }

    if (state.invulnTimer > 0) {
      state.invulnTimer = Math.max(0, state.invulnTimer - dt);
    }

    // Spawn & move cooling slag crust obstacles along the catwalk
    state.slagSpawnTimer -= dt;
    if (state.slagSpawnTimer <= 0) {
      state.slagSpawnTimer = state.level >= 2 ? 1.5 + Math.random() * 1.1 : 2.4 + Math.random() * 1.8;
      const fromLeft = Math.random() < 0.5;
      const baseSpeed = state.level >= 2 ? 175 : 115;
      const airborne = Math.random() < 0.35;
      const baseY = airborne ? FLOOR_Y - 78 - Math.random() * 34 : FLOOR_Y - 12;
      state.slagObstacles.push({
        x: fromLeft ? -36 : W + 36,
        y: baseY,
        baseY,
        airborne,
        w: 36 + Math.random() * 18,
        h: airborne ? 20 : 22,
        vx: (fromLeft ? 1 : -1) * (baseSpeed + Math.random() * 55),
        bobAmp: airborne ? 14 + Math.random() * 10 : 0,
        bobSpeed: 2.5 + Math.random() * 1.5,
        coolPhase: Math.random() * Math.PI * 2,
      });
    }

    for (let i = state.slagObstacles.length - 1; i >= 0; i--) {
      const obs = state.slagObstacles[i];
      obs.x += obs.vx * dt;
      if (obs.airborne) {
        obs.y = obs.baseY + Math.sin(state.time * obs.bobSpeed + obs.coolPhase) * obs.bobAmp;
      }
      if (obs.x < -80 || obs.x > W + 80) {
        state.slagObstacles.splice(i, 1);
        continue;
      }
      // Collision check with player
      if (state.invulnTimer <= 0) {
        const hitX = Math.abs(state.player.x - obs.x) < (state.player.w + obs.w) * 0.42;
        const hitY = Math.abs(state.player.y - obs.y) < (state.player.h + obs.h) * 0.42;
        if (hitX && hitY) {
          state.lives = Math.max(0, state.lives - 1);
          state.invulnTimer = 1.25;
          for (let k = 0; k < 12; k++) {
            state.sparks.push({
              type: "spark",
              x: state.player.x,
              y: state.player.y,
              vx: (Math.random() - 0.5) * 210,
              vy: -(60 + Math.random() * 140),
              r: 2 + Math.random() * 2,
              life: 0.4 + Math.random() * 0.25,
            });
          }
          if (state.lives <= 0) {
            setMode("gameover");
            return;
          }
        }
      }
    }
    const pt = pointerToCanvas(e);
    state.mouse = pt;

    // Click any foundry switch to rotate its mirror bank by 45 degrees
    if (Math.hypot(pt.x - state.switchPos.x, pt.y - state.switchPos.y) < 34) {
      toggleMirrorSwitch("left");
      return;
    }
    if (Math.hypot(pt.x - state.switchCenterPos.x, pt.y - state.switchCenterPos.y) < 34) {
      toggleMirrorSwitch("center");
      return;
    }
    if (Math.hypot(pt.x - state.switchRightPos.x, pt.y - state.switchRightPos.y) < 34) {
      toggleMirrorSwitch("right");
      return;
    }

    const hit = findThreadAt(pt.x, pt.y);
    if (hit) {
      state.selectedThread = hit;
      state.dragging = false;
      return;
    }

    // If a thread is already selected, clicking either bobbin connects it
    const clickedBobbin = findBobbinAt(pt.x, pt.y, 54);
    if (state.selectedThread && clickedBobbin) {
      const idx = state.threads.indexOf(state.selectedThread);
      if (idx !== -1) state.threads.splice(idx, 1);
      windThreadToBobbin(state.selectedThread.color, clickedBobbin);
      respawnThread();
      state.selectedThread = null;
      return;
    }

    state.selectedThread = null;
    state.dragging = true;
    state.bobbin.targetX = Math.max(MARGIN_X, Math.min(W - MARGIN_X, pt.x));
    state.bobbin.y = Math.max(state.bobbin.minY, Math.min(state.bobbin.maxY, pt.y));
  });

  window.addEventListener("pointermove", (e) => {
    const pt = pointerToCanvas(e);
    state.mouse = pt;
    if (state.seamFlash > 0) {
      state.seamFlash = Math.max(0, state.seamFlash - dt);
    }

    // Smoothly interpolate each mirror panel toward its target 45° increment
    for (const m of state.mirrors) {
      const diff = m.angleDeg - m.displayDeg;
      const wrappedDiff = ((diff + 540) % 360) - 180;
      m.displayDeg += wrappedDiff * Math.min(1, dt * 10);
    }

    if (state.mode !== "running") return;

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) {
      setMode("timeout");
      return;
    }

    if (state.invulnTimer > 0) {
      state.invulnTimer = Math.max(0, state.invulnTimer - dt);
    }

    // Spawn & move cooling slag crust obstacles along the catwalk
    state.slagSpawnTimer -= dt;
    if (state.slagSpawnTimer <= 0) {
      state.slagSpawnTimer = state.level >= 2 ? 1.5 + Math.random() * 1.1 : 2.4 + Math.random() * 1.8;
      const fromLeft = Math.random() < 0.5;
      const baseSpeed = state.level >= 2 ? 175 : 115;
      const airborne = Math.random() < 0.35;
      const baseY = airborne ? FLOOR_Y - 78 - Math.random() * 34 : FLOOR_Y - 12;
      state.slagObstacles.push({
        x: fromLeft ? -36 : W + 36,
        y: baseY,
        baseY,
        airborne,
        w: 36 + Math.random() * 18,
        h: airborne ? 20 : 22,
        vx: (fromLeft ? 1 : -1) * (baseSpeed + Math.random() * 55),
        bobAmp: airborne ? 14 + Math.random() * 10 : 0,
        bobSpeed: 2.5 + Math.random() * 1.5,
        coolPhase: Math.random() * Math.PI * 2,
      });
    }

    for (let i = state.slagObstacles.length - 1; i >= 0; i--) {
      const obs = state.slagObstacles[i];
      obs.x += obs.vx * dt;
      if (obs.airborne) {
        obs.y = obs.baseY + Math.sin(state.time * obs.bobSpeed + obs.coolPhase) * obs.bobAmp;
      }
      if (obs.x < -80 || obs.x > W + 80) {
        state.slagObstacles.splice(i, 1);
        continue;
      }
      // Collision check with player
      if (state.invulnTimer <= 0) {
        const hitX = Math.abs(state.player.x - obs.x) < (state.player.w + obs.w) * 0.42;
        const hitY = Math.abs(state.player.y - obs.y) < (state.player.h + obs.h) * 0.42;
        if (hitX && hitY) {
          state.lives = Math.max(0, state.lives - 1);
          state.invulnTimer = 1.25;
          for (let k = 0; k < 12; k++) {
            state.sparks.push({
              type: "spark",
              x: state.player.x,
              y: state.player.y,
              vx: (Math.random() - 0.5) * 210,
              vy: -(60 + Math.random() * 140),
              r: 2 + Math.random() * 2,
              life: 0.4 + Math.random() * 0.25,
            });
          }
          if (state.lives <= 0) {
            setMode("gameover");
            return;
          }
        }
      }
    }

    state.hoveredThread = findThreadAt(pt.x, pt.y);
    canvas.style.cursor = state.selectedThread || state.hoveredThread ? "pointer" : state.dragging ? "grabbing" : "grab";

    if (!state.dragging) return;
    state.bobbin.targetX = Math.max(MARGIN_X, Math.min(W - MARGIN_X, pt.x));
    state.bobbin.y = Math.max(state.bobbin.minY, Math.min(state.bobbin.maxY, pt.y));
  });

  window.addEventListener("pointerup", (e) => {
    if (state.selectedThread && state.mode === "running") {
      const pt = pointerToCanvas(e);
      const dropBobbin = findBobbinAt(pt.x, pt.y, 58);
      if (dropBobbin) {
        const idx = state.threads.indexOf(state.selectedThread);
        if (idx !== -1) state.threads.splice(idx, 1);
        windThreadToBobbin(state.selectedThread.color, dropBobbin);
        respawnThread();
        state.selectedThread = null;
      }
    }
    state.dragging = false;
  });

  startBtn.addEventListener("click", () => setMode("running"));
  overlayStartBtn.addEventListener("click", () => {
    if (state.mode === "complete" && state.level === 1) {
      resetGame(2);
    } else if (
      state.mode === "empty" ||
      state.mode === "gameover" ||
      state.mode === "timeout" ||
      state.mode === "complete"
    ) {
      resetGame(1);
    }
    setMode("running");
  });
  pauseBtn.addEventListener("click", () => {
    if (state.mode === "running") setMode("paused");
    else if (state.mode === "paused") setMode("running");
  });
  resetBtn.addEventListener("click", () => resetGame(1));

  // Simulation update
  function update(dt) {
    state.time += dt;

    // Ambient embers always rise for a living foundry background
    for (const ember of state.embers) {
      ember.y -= ember.vy * dt;
      ember.x += (ember.vx + Math.sin(state.time * 2 + ember.phase) * 14) * dt;
      if (ember.y < 10) {
        ember.y = FLOOR_Y - 4;
        ember.x = Math.random() * W;
      }
      if (ember.x < 0) ember.x = W;
      if (ember.x > W) ember.x = 0;
    }

    if (state.seamFlash > 0) {
      state.seamFlash = Math.max(0, state.seamFlash - dt);
    }

    // Smoothly interpolate each mirror panel toward its target 45° increment
    for (const m of state.mirrors) {
      const diff = m.angleDeg - m.displayDeg;
      const wrappedDiff = ((diff + 540) % 360) - 180;
      m.displayDeg += wrappedDiff * Math.min(1, dt * 10);
    }

    if (state.mode !== "running") return;

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) {
      setMode("timeout");
      return;
    }

    if (state.invulnTimer > 0) {
      state.invulnTimer = Math.max(0, state.invulnTimer - dt);
    }

    // Spawn & move cooling slag crust obstacles along the catwalk
    state.slagSpawnTimer -= dt;
    if (state.slagSpawnTimer <= 0) {
      state.slagSpawnTimer = state.level >= 2 ? 1.5 + Math.random() * 1.1 : 2.4 + Math.random() * 1.8;
      const fromLeft = Math.random() < 0.5;
      const baseSpeed = state.level >= 2 ? 175 : 115;
      const airborne = Math.random() < 0.35;
      const baseY = airborne ? FLOOR_Y - 78 - Math.random() * 34 : FLOOR_Y - 12;
      state.slagObstacles.push({
        x: fromLeft ? -36 : W + 36,
        y: baseY,
        baseY,
        airborne,
        w: 36 + Math.random() * 18,
        h: airborne ? 20 : 22,
        vx: (fromLeft ? 1 : -1) * (baseSpeed + Math.random() * 55),
        bobAmp: airborne ? 14 + Math.random() * 10 : 0,
        bobSpeed: 2.5 + Math.random() * 1.5,
        coolPhase: Math.random() * Math.PI * 2,
      });
    }

    for (let i = state.slagObstacles.length - 1; i >= 0; i--) {
      const obs = state.slagObstacles[i];
      obs.x += obs.vx * dt;
      if (obs.airborne) {
        obs.y = obs.baseY + Math.sin(state.time * obs.bobSpeed + obs.coolPhase) * obs.bobAmp;
      }
      if (obs.x < -80 || obs.x > W + 80) {
        state.slagObstacles.splice(i, 1);
        continue;
      }
      // Collision check with player
      if (state.invulnTimer <= 0) {
        const hitX = Math.abs(state.player.x - obs.x) < (state.player.w + obs.w) * 0.42;
        const hitY = Math.abs(state.player.y - obs.y) < (state.player.h + obs.h) * 0.42;
        if (hitX && hitY) {
          state.lives = Math.max(0, state.lives - 1);
          state.invulnTimer = 1.25;
          for (let k = 0; k < 12; k++) {
            state.sparks.push({
              type: "spark",
              x: state.player.x,
              y: state.player.y,
              vx: (Math.random() - 0.5) * 210,
              vy: -(60 + Math.random() * 140),
              r: 2 + Math.random() * 2,
              life: 0.4 + Math.random() * 0.25,
            });
          }
          if (state.lives <= 0) {
            setMode("gameover");
            return;
          }
        }
      }
    }

    const b = state.bobbin;
    const p = state.player;
    const playerSpeed = 270;
    const jumpVelocity = -440;
    const gravity = 1150;

    // Player horizontal movement
    let moveX = 0;
    if (state.keys.has("ArrowLeft") || state.keys.has("KeyA")) moveX -= 1;
    if (state.keys.has("ArrowRight") || state.keys.has("KeyD")) moveX += 1;

    p.vx = moveX * playerSpeed;
    p.x += p.vx * dt;
    p.x = Math.max(32, Math.min(W - 32, p.x));

    if (moveX !== 0) {
      p.facing = moveX;
      if (p.onGround) {
        p.walkPhase += dt * 12;
      }
    }

    // Player jump & gravity
    const jumpPressed =
      state.keys.has("ArrowUp") || state.keys.has("KeyW") || state.keys.has("Space");
    if (jumpPressed && p.onGround) {
      p.vy = jumpVelocity;
      p.onGround = false;
    }

    p.vy += gravity * dt;
    p.y += p.vy * dt;

    const groundY = FLOOR_Y - p.h / 2;
    if (p.y >= groundY) {
      p.y = groundY;
      p.vy = 0;
      p.onGround = true;
    }

    // Pick up a coloured thread spool on contact
    if (!p.carrying) {
      for (let i = state.threads.length - 1; i >= 0; i--) {
        const t = state.threads[i];
        if (Math.abs(p.x - t.x) < 26 && Math.abs(p.y - t.y) < 36) {
          p.carrying = t.color;
          state.threads.splice(i, 1);
          // Respawn a replacement spool at a random side position
          const sideX = Math.random() < 0.5 ? 110 + Math.random() * 220 : W - 330 + Math.random() * 220;
          const nextColor = THREAD_COLORS[Math.floor(Math.random() * THREAD_COLORS.length)];
          state.threads.push({
            x: sideX,
            y: FLOOR_Y - 14,
            color: nextColor,
            bobPhase: Math.random() * Math.PI * 2,
          });
          break;
        }
      }
    } else if (
      Math.abs(p.x - b.x) < 48 ||
      (state.level >= 2 && Math.abs(p.x - state.bobbin2.x) < 48)
    ) {
      const targetBobbin =
        state.level >= 2 && Math.abs(p.x - state.bobbin2.x) < Math.abs(p.x - b.x)
          ? state.bobbin2
          : b;
      windThreadToBobbin(p.carrying, targetBobbin);
      p.carrying = null;
    }

    // Crucible bobbin smoothly follows its target X (from mouse drag)
    const prevX = b.x;
    b.x += (b.targetX - b.x) * Math.min(1, dt * 10);
    b.vx = (b.x - prevX) / Math.max(dt, 0.001);

    // Molten-slag bobbin mechanism: rhythmic winding & spool rotation
    if (!state.dragging) {
      b.y = 225 + Math.sin(state.time * 1.15) * 62;
    }
    b.spin += dt * 3.4;

    if (state.level >= 2) {
      const b2 = state.bobbin2;
      b2.y = 225 + Math.sin(state.time * 1.35 + Math.PI) * 58;
      b2.spin += dt * 3.9;
      b2.dripTimer -= dt;
      if (b2.dripTimer <= 0) {
        b2.dripTimer = 0.6 + Math.random() * 0.6;
        state.sparks.push({
          type: "drip",
          x: b2.x + (Math.random() - 0.5) * 20,
          y: b2.y + 30,
          vx: (Math.random() - 0.5) * 18,
          vy: 30,
          r: 3 + Math.random() * 2,
          life: 3,
        });
      }
    }

    // Emit molten-slag droplets from the bobbin core
    b.dripTimer -= dt;
    if (b.dripTimer <= 0) {
      b.dripTimer = 0.45 + Math.random() * 0.55;
      state.sparks.push({
        type: "drip",
        x: b.x + (Math.random() - 0.5) * 24,
        y: b.y + 30,
        vx: (Math.random() - 0.5) * 18,
        vy: 30,
        r: 3.5 + Math.random() * 2.5,
        life: 3,
      });
    }

    // Update dripping slag & splash sparks
    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const s = state.sparks[i];
      if (s.type === "drip") {
        s.vy += 520 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.y >= FLOOR_Y + 10) {
          for (let k = 0; k < 5; k++) {
            state.sparks.push({
              type: "spark",
              x: s.x,
              y: FLOOR_Y + 10,
              vx: (Math.random() - 0.5) * 140,
              vy: -(60 + Math.random() * 110),
              r: 1.5 + Math.random() * 1.8,
              life: 0.35 + Math.random() * 0.25,
            });
          }
          state.sparks.splice(i, 1);
        }
      } else {
        s.vy += 380 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) {
          state.sparks.splice(i, 1);
        }
      }
    }

    // Subtle pendulum sway when trolley accelerates
    const spring = -18 * b.angle - 3.2 * b.angularVel;
    const drive = -b.vx * 0.006;
    b.angularVel += (spring + drive) * dt;
    b.angle += b.angularVel * dt;

    updateHUD();
  }

  // Drawing helpers
  function drawFoundryBackground() {
    // Base wall gradient (darker, hotter crimson-slate atmosphere in Level 2)
    const wallGrad = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    if (state.level >= 2) {
      wallGrad.addColorStop(0, "#120c10");
      wallGrad.addColorStop(0.55, "#261214");
      wallGrad.addColorStop(1, "#4a170e");
    } else {
      wallGrad.addColorStop(0, "#14100f");
      wallGrad.addColorStop(0.55, "#231a16");
      wallGrad.addColorStop(1, "#331e14");
    }
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    // Subtle industrial brickwork lines
    ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
    ctx.lineWidth = 1;
    const brickH = 26;
    const brickW = 64;
    for (let y = 0; y < FLOOR_Y; y += brickH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      const offset = (y / brickH) % 2 === 0 ? 0 : brickW / 2;
      for (let x = offset; x < W; x += brickW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + brickH);
        ctx.stroke();
      }
    }

    // Glowing furnace arch in center background
    const pulse = 0.9 + Math.sin(state.time * 2.6) * 0.1;
    const glow = ctx.createRadialGradient(W / 2, FLOOR_Y - 110, 20, W / 2, FLOOR_Y - 110, 270);
    glow.addColorStop(0, `rgba(255, 190, 80, ${0.42 * pulse})`);
    glow.addColorStop(0.45, `rgba(255, 92, 20, ${0.22 * pulse})`);
    glow.addColorStop(1, "rgba(255, 60, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 60, W, FLOOR_Y - 60);

    // Furnace stone frame
    ctx.fillStyle = "#1b1512";
    ctx.beginPath();
    ctx.moveTo(W / 2 - 150, FLOOR_Y);
    ctx.lineTo(W / 2 - 150, 260);
    ctx.arc(W / 2, 260, 150, Math.PI, 0);
    ctx.lineTo(W / 2 + 150, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    // Inner molten mouth
    const fireGrad = ctx.createLinearGradient(0, 200, 0, FLOOR_Y);
    fireGrad.addColorStop(0, "#5a1a05");
    fireGrad.addColorStop(0.55, "#d8430c");
    fireGrad.addColorStop(1, "#ffbf47");
    ctx.fillStyle = fireGrad;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 112, FLOOR_Y);
    ctx.lineTo(W / 2 - 112, 265);
    ctx.arc(W / 2, 265, 112, Math.PI, 0);
    ctx.lineTo(W / 2 + 112, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    // Vertical steel columns
    const columns = [90, 290, 670, 870];
    for (const cx of columns) {
      const colGrad = ctx.createLinearGradient(cx - 18, 0, cx + 18, 0);
      colGrad.addColorStop(0, "#120f0e");
      colGrad.addColorStop(0.4, "#2d2623");
      colGrad.addColorStop(1, "#100d0c");
      ctx.fillStyle = colGrad;
      ctx.fillRect(cx - 18, 0, 36, FLOOR_Y);
    }

    // Hanging background chains
    ctx.strokeStyle = "#3a302b";
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 5]);
    for (const chX of [190, 770]) {
      ctx.beginPath();
      ctx.moveTo(chX, GANTRY_Y);
      ctx.lineTo(chX, 250 + Math.sin(state.time + chX) * 6);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Overhead I-beam gantry
    ctx.fillStyle = "#26201d";
    ctx.fillRect(0, GANTRY_Y - 22, W, 12);
    ctx.fillStyle = "#3b322d";
    ctx.fillRect(0, GANTRY_Y - 10, W, 20);
    ctx.fillStyle = "#191412";
    ctx.fillRect(0, GANTRY_Y + 10, W, 8);

    // Rivets on gantry
    ctx.fillStyle = "#5c4f47";
    for (let rx = 24; rx < W; rx += 48) {
      ctx.beginPath();
      ctx.arc(rx, GANTRY_Y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Foundry floor & molten channel
    ctx.fillStyle = "#1a1513";
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

    const lavaGrad = ctx.createLinearGradient(0, FLOOR_Y + 8, 0, H - 14);
    lavaGrad.addColorStop(0, "#ff9d2e");
    lavaGrad.addColorStop(0.5, "#ff4d0d");
    lavaGrad.addColorStop(1, "#8f1d00");
    ctx.fillStyle = lavaGrad;
    ctx.fillRect(0, FLOOR_Y + 10, W, 38);

    // Shimmering molten streaks
    ctx.fillStyle = "rgba(255, 232, 130, 0.45)";
    for (let i = 0; i < 6; i++) {
      const sx = ((i * 190 + state.time * 42) % (W + 120)) - 60;
      ctx.fillRect(sx, FLOOR_Y + 18 + (i % 2) * 12, 74, 4);
    }

    // Floor lip
    ctx.fillStyle = "#2e2622";
    ctx.fillRect(0, FLOOR_Y, W, 10);
    ctx.fillStyle = "#14100f";
    ctx.fillRect(0, FLOOR_Y + 48, W, H - (FLOOR_Y + 48));
  }

  function drawEmbers() {
    for (const ember of state.embers) {
      ctx.fillStyle = `rgba(255, ${150 + Math.floor(ember.alpha * 90)}, 60, ${ember.alpha})`;
      ctx.beginPath();
      ctx.arc(ember.x, ember.y, ember.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCrucibleBobbin(b = state.bobbin) {

    // Gantry trolley
    ctx.fillStyle = "#473c35";
    ctx.fillRect(b.x - 28, GANTRY_Y - 18, 56, 30);
    ctx.fillStyle = "#ff9d2e";
    ctx.fillRect(b.x - 6, GANTRY_Y - 12, 12, 6);

    // Wheels
    ctx.fillStyle = "#1b1614";
    for (const wx of [b.x - 18, b.x + 18]) {
      ctx.beginPath();
      ctx.arc(wx, GANTRY_Y + 10, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cable & bobbin with pendulum rotation
    ctx.save();
    ctx.translate(b.x, GANTRY_Y + 12);
    ctx.rotate(b.angle);

    const cableLen = b.y - (GANTRY_Y + 12);
    ctx.strokeStyle = "#8a7a6e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, cableLen);
    ctx.stroke();

    // Crucible Bobbin body
    ctx.translate(0, cableLen);

    // Warm rim glow from below
    const rim = ctx.createRadialGradient(0, 12, 8, 0, 12, 54);
    rim.addColorStop(0, "rgba(255, 130, 30, 0.38)");
    rim.addColorStop(1, "rgba(255, 130, 30, 0)");
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 12, 54, 0, Math.PI * 2);
    ctx.fill();

    // Top flange
    ctx.fillStyle = "#52463e";
    ctx.fillRect(-30, -24, 60, 10);

    // Tapered crucible drum / bobbin core
    const bodyGrad = ctx.createLinearGradient(-24, 0, 24, 0);
    bodyGrad.addColorStop(0, "#241e1b");
    bodyGrad.addColorStop(0.35, "#6b5a4e");
    bodyGrad.addColorStop(0.65, "#3a302b");
    bodyGrad.addColorStop(1, "#1c1614");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-24, -14);
    ctx.lineTo(24, -14);
    ctx.lineTo(18, 22);
    ctx.lineTo(-18, 22);
    ctx.closePath();
    ctx.fill();

    // Molten coil bands scrolling vertically to show spool rotation
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-24, -14);
    ctx.lineTo(24, -14);
    ctx.lineTo(18, 22);
    ctx.lineTo(-18, 22);
    ctx.closePath();
    ctx.clip();

    const coilShift = (b.spin * 6) % 10;
    for (let cy = -24 + coilShift; cy < 30; cy += 10) {
      ctx.strokeStyle = "#ff5e14";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-24, cy);
      ctx.lineTo(24, cy);
      ctx.stroke();

      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-24, cy - 1);
      ctx.lineTo(24, cy - 1);
      ctx.stroke();
    }

    // Coloured threads wound by the player
    b.woundColors.forEach((hex, idx) => {
      const ty = -10 + idx * 5.5;
      ctx.strokeStyle = hex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-24, ty);
      ctx.lineTo(24, ty);
      ctx.stroke();
    });
    ctx.restore();

    // Bottom flange with rotating rivet indicator
    ctx.fillStyle = "#463b34";
    ctx.fillRect(-26, 22, 52, 9);
    const rivetX = Math.sin(b.spin) * 18;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(rivetX, 26.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Spool capacity bar right under the seam pattern
    const ratio = state.spoolRemaining / state.spoolMax;
    const barW = 190;
    const barH = 8;
    const bx = (W - barW) / 2;
    const by = py + panelH + 8;

    ctx.fillStyle = "rgba(22, 17, 15, 0.85)";
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 4);
    ctx.fill();

    ctx.fillStyle = ratio > 0.5 ? "#38d39f" : ratio > 0.2 ? "#ff9d2e" : "#ff4d6d";
    if (ratio > 0) {
      ctx.beginPath();
      ctx.roundRect(bx, by, barW * ratio, barH, 4);
      ctx.fill();
    }

    ctx.fillStyle = "#c9b8aa";
    ctx.font = "bold 9px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`SPOOL ${state.spoolRemaining}/${state.spoolMax}`, W / 2, by + barH + 11);

    // Compact objectives checklist (top-left)
    const seamDone = state.seamLevel >= 2;
    const targetRotations = state.level >= 2 ? 2 : 1;
    const mirrorDone = state.mirrorRotations >= targetRotations;
    ctx.fillStyle = "rgba(22, 17, 15, 0.84)";
    ctx.strokeStyle = state.level >= 2 ? "#ff6b35" : "#463b34";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, GANTRY_Y + 18, 212, 52, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = state.level >= 2 ? "#ff9d2e" : "#c9b8aa";
    ctx.fillText(state.level >= 2 ? "FINAL CHALLENGE" : "LEVEL 1 OBJECTIVES", 26, GANTRY_Y + 34);

    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.fillStyle = seamDone ? "#38d39f" : "#ddd2c8";
    ctx.fillText(`${seamDone ? "✓" : "○"} Complete Seam #1`, 26, GANTRY_Y + 50);

    ctx.fillStyle = mirrorDone ? "#38d39f" : "#ddd2c8";
    ctx.fillText(
      `${mirrorDone ? "✓" : "○"} Rotate Mirrors (${Math.min(state.mirrorRotations, targetRotations)}/${targetRotations})`,
      26,
      GANTRY_Y + 64
    );

    ctx.restore();
  }

  function drawSlagSparks() {
    for (const s of state.sparks) {
      if (s.type === "drip") {
        ctx.fillStyle = "#ff9d2e";
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.r * 0.85, s.r * 1.25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff0a6";
        ctx.beginPath();
        ctx.arc(s.x, s.y - 1, s.r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 195, 75, ${Math.min(1, s.life * 2.2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawSlagObstacles() {
    for (const obs of state.slagObstacles) {
      const hw = obs.w / 2;
      const glow = 0.65 + Math.sin(state.time * 5 + obs.coolPhase) * 0.35;

      ctx.save();
      ctx.translate(obs.x, obs.y);

      // Subtle heat halo
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, hw + 10);
      halo.addColorStop(0, `rgba(255, 90, 20, ${0.35 * glow})`);
      halo.addColorStop(1, "rgba(255, 60, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, hw + 10, 0, Math.PI * 2);
      ctx.fill();

      // Jagged cooling slag crust mound
      ctx.fillStyle = "#2b221f";
      ctx.beginPath();
      ctx.moveTo(-hw, 12);
      ctx.lineTo(-hw + 5, -4);
      ctx.lineTo(-hw * 0.3, -12);
      ctx.lineTo(hw * 0.15, -7);
      ctx.lineTo(hw * 0.45, -13);
      ctx.lineTo(hw - 4, -2);
      ctx.lineTo(hw, 12);
      ctx.closePath();
      ctx.fill();

      // Glowing molten cracks inside the crust
      ctx.strokeStyle = `rgba(255, 130, 35, ${glow})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.55, 9);
      ctx.lineTo(-hw * 0.2, -5);
      ctx.lineTo(hw * 0.1, 4);
      ctx.lineTo(hw * 0.45, -6);
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawPlayer() {
    const p = state.player;
    if (state.invulnTimer > 0 && Math.floor(state.time * 16) % 2 === 0) {
      return;
    }
    const isMoving = Math.abs(p.vx) > 5 && p.onGround;
    const legSwing = isMoving ? Math.sin(p.walkPhase) * 8 : 0;
    const bob = isMoving ? Math.abs(Math.cos(p.walkPhase)) * 2.5 : Math.sin(state.time * 3) * 1;

    ctx.save();
    ctx.translate(p.x, p.y - bob);

    // Shadow on catwalk
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    const shadowScale = p.onGround ? 1 : 0.65;
    ctx.ellipse(0, FLOOR_Y - (p.y - bob), 16 * shadowScale, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(p.facing, 1);

    // Legs & heavy boots
    ctx.strokeStyle = "#2b2420";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(-5, 6);
    ctx.lineTo(-5 - legSwing, 20);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(5, 6);
    ctx.lineTo(5 + legSwing, 20);
    ctx.stroke();

    ctx.fillStyle = "#161210";
    ctx.fillRect(-9 - legSwing, 18, 10, 6);
    ctx.fillRect(1 + legSwing, 18, 10, 6);

    // Torso / foundry leather apron
    ctx.fillStyle = "#7a4424";
    ctx.beginPath();
    ctx.roundRect(-11, -12, 22, 22, 4);
    ctx.fill();

    ctx.fillStyle = "#4d2a16";
    ctx.fillRect(-8, -6, 16, 16);

    // Belt buckle
    ctx.fillStyle = "#d9a043";
    ctx.fillRect(-4, 2, 8, 3);

    // Swinging arm & glove
    ctx.strokeStyle = "#5c341d";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(8, -7);
    ctx.lineTo(13 - legSwing * 0.5, 4);
    ctx.stroke();

    // Head
    ctx.fillStyle = "#d9b091";
    ctx.beginPath();
    ctx.arc(0, -19, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Hard hat / foundry helmet
    ctx.fillStyle = "#e09f24";
    ctx.beginPath();
    ctx.arc(0, -21, 9.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-10, -22, 22, 3);

    // Protective visor
    ctx.fillStyle = "#26201c";
    ctx.fillRect(2, -20, 7, 4);

    // Warm rim highlight from molten floor
    ctx.strokeStyle = "rgba(255, 160, 60, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -21, 9.5, -Math.PI * 0.8, -Math.PI * 0.15);
    ctx.stroke();

    // Spool capacity bar right under the seam pattern
    const ratio = state.spoolRemaining / state.spoolMax;
    const barW = 190;
    const barH = 8;
    const bx = (W - barW) / 2;
    const by = py + panelH + 8;

    ctx.fillStyle = "rgba(22, 17, 15, 0.85)";
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 4);
    ctx.fill();

    ctx.fillStyle = ratio > 0.5 ? "#38d39f" : ratio > 0.2 ? "#ff9d2e" : "#ff4d6d";
    if (ratio > 0) {
      ctx.beginPath();
      ctx.roundRect(bx, by, barW * ratio, barH, 4);
      ctx.fill();
    }

    ctx.fillStyle = "#c9b8aa";
    ctx.font = "bold 9px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`SPOOL ${state.spoolRemaining}/${state.spoolMax}`, W / 2, by + barH + 11);

    // Compact objectives checklist (top-left)
    const seamDone = state.seamLevel >= 2;
    const targetRotations = state.level >= 2 ? 2 : 1;
    const mirrorDone = state.mirrorRotations >= targetRotations;
    ctx.fillStyle = "rgba(22, 17, 15, 0.84)";
    ctx.strokeStyle = state.level >= 2 ? "#ff6b35" : "#463b34";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, GANTRY_Y + 18, 212, 52, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = state.level >= 2 ? "#ff9d2e" : "#c9b8aa";
    ctx.fillText(state.level >= 2 ? "FINAL CHALLENGE" : "LEVEL 1 OBJECTIVES", 26, GANTRY_Y + 34);

    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.fillStyle = seamDone ? "#38d39f" : "#ddd2c8";
    ctx.fillText(`${seamDone ? "✓" : "○"} Complete Seam #1`, 26, GANTRY_Y + 50);

    ctx.fillStyle = mirrorDone ? "#38d39f" : "#ddd2c8";
    ctx.fillText(
      `${mirrorDone ? "✓" : "○"} Rotate Mirrors (${Math.min(state.mirrorRotations, targetRotations)}/${targetRotations})`,
      26,
      GANTRY_Y + 64
    );

    ctx.restore();
  }

  function drawThreads() {
    for (const t of state.threads) {
      const hover = Math.sin(state.time * 3 + t.bobPhase) * 3;
      const y = t.y + hover;
      ctx.save();
      ctx.translate(t.x, y);

      // Soft glow
      const isSelected = state.selectedThread === t;
      const isHovered = state.hoveredThread === t;
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, isSelected ? 30 : 22);
      glow.addColorStop(0, t.color.hex + (isSelected ? "cc" : "88"));
      glow.addColorStop(1, t.color.hex + "00");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, isSelected ? 30 : 22, 0, Math.PI * 2);
      ctx.fill();

      // Selection / hover reticle
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? "#ffd166" : "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 18 + Math.sin(state.time * 8) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Spool flanges
      ctx.fillStyle = "#5c4f47";
      ctx.fillRect(-10, -10, 20, 4);
      ctx.fillRect(-10, 6, 20, 4);

      // Coloured thread core
      ctx.fillStyle = t.color.hex;
      ctx.fillRect(-8, -6, 16, 12);

      // Thread highlight lines
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      for (const ty of [-3, 0, 3]) {
        ctx.beginPath();
        ctx.moveTo(-8, ty);
        ctx.lineTo(8, ty);
        ctx.stroke();
      }

      ctx.restore();
    }

    // Active mouse-selected thread connection line
    if (state.selectedThread) {
      const st = state.selectedThread;
      ctx.save();
      ctx.strokeStyle = st.color.hex;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(state.mouse.x, state.mouse.y);
      ctx.stroke();

      // Target ring around bobbin to show where to drop/connect
      ctx.strokeStyle = "rgba(255, 209, 102, 0.75)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(state.bobbin.x, state.bobbin.y, 44 + Math.sin(state.time * 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Trailing thread line from player to bobbin when carrying
    const p = state.player;
    if (p.carrying) {
      ctx.save();
      ctx.strokeStyle = p.carrying.hex;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 6);
      ctx.quadraticCurveTo((p.x + state.bobbin.x) / 2, p.y - 60, state.bobbin.x, state.bobbin.y + 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function drawSeamPattern() {
    const count = state.seamPattern.length;
    if (!count) return;
    const step = count >= 6 ? 42 : 50;
    const panelW = 112 + (count - 1) * step + 30;
    const panelH = 52;
    const px = (W - panelW) / 2;
    const py = GANTRY_Y + 18;

    ctx.save();
    // Panel backing
    ctx.fillStyle = "rgba(22, 17, 15, 0.88)";
    ctx.strokeStyle = state.seamFlash > 0 ? "#ffd166" : state.level >= 2 ? "#ff6b35" : "#5c4f47";
    ctx.lineWidth = state.seamFlash > 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.roundRect(px, py, panelW, panelH, 8);
    ctx.fill();
    ctx.stroke();

    // Label
    ctx.fillStyle = "#c9b8aa";
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`SEAM #${state.seamLevel}`, px + 14, py + 22);
    ctx.fillStyle = state.level >= 2 ? "#ff9d2e" : "#8a7a6e";
    ctx.fillText(`${state.seamProgress}/${count} · ${state.level >= 2 ? "COMPLEX" : "SIMPLE"}`, px + 14, py + 38);

    // Connecting stitch line
    const startX = px + 112;
    const cy = py + panelH / 2;
    ctx.strokeStyle = "#463b34";
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(startX, cy);
    ctx.lineTo(startX + (count - 1) * step, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Stitch nodes
    state.seamPattern.forEach((col, i) => {
      const nx = startX + i * step;
      const done = i < state.seamProgress;
      const current = i === state.seamProgress;

      if (current) {
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(nx, cy, 16 + Math.sin(state.time * 7) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.globalAlpha = done ? 1 : current ? 1 : 0.45;
      ctx.fillStyle = col.hex;
      ctx.beginPath();
      ctx.arc(nx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      if (done) {
        ctx.strokeStyle = "#14100f";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(nx - 5, cy);
        ctx.lineTo(nx - 1, cy + 4);
        ctx.lineTo(nx + 5, cy - 4);
        ctx.stroke();
      }
    });

    // Spool capacity bar right under the seam pattern
    const ratio = state.spoolRemaining / state.spoolMax;
    const barW = 190;
    const barH = 8;
    const bx = (W - barW) / 2;
    const by = py + panelH + 8;

    ctx.fillStyle = "rgba(22, 17, 15, 0.85)";
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 4);
    ctx.fill();

    ctx.fillStyle = ratio > 0.5 ? "#38d39f" : ratio > 0.2 ? "#ff9d2e" : "#ff4d6d";
    if (ratio > 0) {
      ctx.beginPath();
      ctx.roundRect(bx, by, barW * ratio, barH, 4);
      ctx.fill();
    }

    ctx.fillStyle = "#c9b8aa";
    ctx.font = "bold 9px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`SPOOL ${state.spoolRemaining}/${state.spoolMax}`, W / 2, by + barH + 11);

    // Compact objectives checklist (top-left)
    const seamDone = state.seamLevel >= 2;
    const targetRotations = state.level >= 2 ? 2 : 1;
    const mirrorDone = state.mirrorRotations >= targetRotations;
    ctx.fillStyle = "rgba(22, 17, 15, 0.84)";
    ctx.strokeStyle = state.level >= 2 ? "#ff6b35" : "#463b34";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(16, GANTRY_Y + 18, 212, 52, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "bold 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = state.level >= 2 ? "#ff9d2e" : "#c9b8aa";
    ctx.fillText(state.level >= 2 ? "FINAL CHALLENGE" : "LEVEL 1 OBJECTIVES", 26, GANTRY_Y + 34);

    ctx.font = "11px 'Segoe UI', sans-serif";
    ctx.fillStyle = seamDone ? "#38d39f" : "#ddd2c8";
    ctx.fillText(`${seamDone ? "✓" : "○"} Complete Seam #1`, 26, GANTRY_Y + 50);

    ctx.fillStyle = mirrorDone ? "#38d39f" : "#ddd2c8";
    ctx.fillText(
      `${mirrorDone ? "✓" : "○"} Rotate Mirrors (${Math.min(state.mirrorRotations, targetRotations)}/${targetRotations})`,
      26,
      GANTRY_Y + 64
    );

    ctx.restore();
  }

  function drawMirrorsAndSwitch() {
    // Draw all 4 angled mirror panels across the foundry
    for (const m of state.mirrors) {
      const rad = (m.displayDeg * Math.PI) / 180;
      ctx.save();
      ctx.translate(m.x, m.y);

      // Subtle reflected light ray
      ctx.save();
      ctx.rotate(rad);
      const rayGrad = ctx.createLinearGradient(0, -68, 0, 68);
      rayGrad.addColorStop(0, "rgba(130, 225, 255, 0)");
      rayGrad.addColorStop(0.5, "rgba(130, 225, 255, 0.25)");
      rayGrad.addColorStop(1, "rgba(130, 225, 255, 0)");
      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(0, 64);
      ctx.stroke();

      // Steel backing frame
      ctx.fillStyle = "#3a302b";
      ctx.fillRect(-34, -8, 68, 16);

      // Reflective mirror surface
      const glassGrad = ctx.createLinearGradient(-30, -4, 30, 4);
      glassGrad.addColorStop(0, "#4ea8de");
      glassGrad.addColorStop(0.45, "#e0f7ff");
      glassGrad.addColorStop(1, "#2a6f97");
      ctx.fillStyle = glassGrad;
      ctx.fillRect(-30, -5, 60, 10);
      ctx.restore();

      // Center pivot bolt
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Draw all 3 interactive lever switches (left, center/all, right mirror banks)
    const switches = [
      { pos: state.switchPos, on: state.switchOn, label: `L-BANK ${state.mirrors[0].angleDeg}°` },
      { pos: state.switchCenterPos, on: state.switchCenterOn, label: `ALL ${state.mirrorAngleDeg}°` },
      { pos: state.switchRightPos, on: state.switchRightOn, label: `R-BANK ${state.mirrors[2].angleDeg}°` },
    ];

    for (const item of switches) {
      const sw = item.pos;
      ctx.save();
      ctx.translate(sw.x, sw.y);

      // Base pedestal
      ctx.fillStyle = "#3a302b";
      ctx.fillRect(-16, 4, 32, 14);
      ctx.fillStyle = "#1b1614";
      ctx.fillRect(-12, 8, 24, 6);

      // Lever arm
      ctx.save();
      ctx.translate(0, 6);
      ctx.rotate(item.on ? 0.55 : -0.55);
      ctx.strokeStyle = "#8a7a6e";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -24);
      ctx.stroke();

      // Glowing handle knob
      ctx.fillStyle = item.on ? "#38d39f" : "#ff8c2a";
      ctx.beginPath();
      ctx.arc(0, -26, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Angle readout label
      ctx.fillStyle = "#e6dad0";
      ctx.font = "bold 9px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(item.label, 0, -34);

      if (Math.abs(state.player.x - sw.x) < 60) {
        ctx.fillStyle = "#ffd166";
        ctx.fillText("[E] ROTATE", 0, -45);
      }

      ctx.restore();
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawFoundryBackground();
    drawMirrorsAndSwitch();
    drawCrucibleBobbin(state.bobbin);
    if (state.level >= 2) {
      drawCrucibleBobbin(state.bobbin2);
    }
    drawThreads();
    drawSlagObstacles();
    drawSlagSparks();
    drawPlayer();
    drawEmbers();
    drawSeamPattern();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resetGame();
  requestAnimationFrame(loop);
})();
