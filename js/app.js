// Shadow Cage — Full GitHub-Ready Web Version
(function () {
  const LS_KEY = "shadow_cage_web_v1";

  function loadSaved() {
    try {
      return JSON.parse(localStorage.getItem(LS_KEY) || "{}");
    } catch (_) {
      return {};
    }
  }

  function saveState(patch) {
    try {
      const cur = loadSaved();
      localStorage.setItem(LS_KEY, JSON.stringify({ ...cur, ...patch }));
    } catch (_) {}
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  const AudioCtrl = window.ShadowAudio;
  const viewport = document.getElementById("viewport");
  const modalRoot = document.getElementById("modal-root");

  let CATALOG = window.SHADOW_CAGE_CATALOG || null;

  const saved = loadSaved();
  const state = {
    phase: "TITLE", // TITLE | PROLOGUE | BLACKOUT | ROOM | FINAL | VAULT
    currentLevel: Math.max(1, Math.min(74, saved.currentLevel || 1)),
    unlockedLevel: Math.max(1, Math.min(74, saved.unlockedLevel || 1)),
    solvedLevels: new Set(Array.isArray(saved.solvedLevels) ? saved.solvedLevels : []),
    introCompleted: !!saved.introCompleted,

    isCaseBoxOpen: false,
    showSettings: false,
    miniGameSolved: false,
    selectedAnswers: {},
    attemptStatus: "IN_PROGRESS", // IN_PROGRESS | FAILED | SOLVED
    wrongCount: 0,

    naughtyLine: null,
    naughtyTriggerCount: 0,
    introStage: 0,
    introReplyText: null,
    chaosCaption: "LIGHTS CUT OUT...",

    isAmbientPaused: !!saved.isAmbientPaused,
    voiceVolume: saved.voiceVolume ?? 1.0,
    ambientSfxVolume: saved.ambientSfxVolume ?? 0.55,
    roomLight: saved.roomLight ?? 0.35,
    characterMotion: saved.characterMotion ?? 0.35,
    hardcoreMode: !!saved.hardcoreMode,
    hardcoreSecondsLeft: 90,

    flashlightEnabled: false,
    discoveredHotspots: new Set(),
    hotspotToast: null
  };

  AudioCtrl.configureVolumes(state.voiceVolume, state.ambientSfxVolume, state.isAmbientPaused);

  let transitionTimer = null;
  let naughtyTimer = null;
  let hotspotTimer = null;
  let hardcoreInterval = null;
  let rafId = null;

  let tiltX = 0, tiltY = 0;
  window.addEventListener("deviceorientation", (e) => {
    if (e.gamma !== null && e.beta !== null) {
      const tx = Math.max(-22, Math.min(22, -e.gamma * 0.6));
      const ty = Math.max(-16, Math.min(16, (e.beta - 45) * 0.4));
      tiltX = tiltX * 0.85 + tx * 0.15;
      tiltY = tiltY * 0.85 + ty * 0.15;
    }
  });

  function currentLevelData() {
    return CATALOG.levels[state.currentLevel - 1] || CATALOG.levels[0];
  }

  function persistProgress() {
    saveState({
      currentLevel: state.currentLevel,
      unlockedLevel: state.unlockedLevel,
      solvedLevels: Array.from(state.solvedLevels),
      introCompleted: state.introCompleted,
      isAmbientPaused: state.isAmbientPaused,
      voiceVolume: state.voiceVolume,
      ambientSfxVolume: state.ambientSfxVolume,
      roomLight: state.roomLight,
      characterMotion: state.characterMotion,
      hardcoreMode: state.hardcoreMode
    });
  }

  function stopAnimLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function clearHardcoreTimer() {
    if (hardcoreInterval) {
      clearInterval(hardcoreInterval);
      hardcoreInterval = null;
    }
  }

  function startHardcoreTimer() {
    clearHardcoreTimer();
    state.hardcoreSecondsLeft = 90;
    hardcoreInterval = setInterval(() => {
      if (state.phase !== "ROOM" || !state.hardcoreMode || state.attemptStatus === "SOLVED") {
        clearHardcoreTimer();
        return;
      }
      state.hardcoreSecondsLeft -= 1;
      const el = document.getElementById("hardcore-timer-pill");
      if (el) {
        const s = Math.max(0, state.hardcoreSecondsLeft);
        el.textContent = `⏱ ${fmtTime(s)}`;
        el.className = "timer-pill" + (s <= 20 ? " urgent" : "");
      }
      if (state.hardcoreSecondsLeft <= 0) {
        clearHardcoreTimer();
        triggerBlackout(state.currentLevel, "BLACKOUT TIMER EXPIRED... RESETTING ROOM...");
      }
    }, 1000);
  }

  function startNewOrContinue() {
    AudioCtrl.stopAll();
    if (!state.introCompleted) {
      enterPrologue();
    } else {
      enterRoom(state.unlockedLevel, false);
    }
  }

  function enterPrologue() {
    clearHardcoreTimer();
    AudioCtrl.stopAll();
    state.phase = "PROLOGUE";
    state.introStage = 0;
    state.introReplyText = null;
    state.isCaseBoxOpen = false;
    state.showSettings = false;
    AudioCtrl.startOrSyncAmbient(true);
    AudioCtrl.playDictation("audio_1/intro_rules.mp3");
    render();
  }

  function askCageGirl() {
    if (state.introStage === 1) return;
    AudioCtrl.stopDictation();
    AudioCtrl.vibrateTap(false);
    state.introStage = 1;
    state.introReplyText = CATALOG.intro.refusalSpeech;
    AudioCtrl.playOneShot("audio_1/intro_refusal.mp3", false);
    render();

    clearTimeout(transitionTimer);
    transitionTimer = setTimeout(() => {
      state.introCompleted = true;
      persistProgress();
      triggerBlackout(1, "LIGHTS CUT OUT... THE FLOOR DROPS...");
    }, 3600);
  }

  function skipPrologue() {
    clearTimeout(transitionTimer);
    state.introCompleted = true;
    persistProgress();
    triggerBlackout(1, "SKIPPING CAGE... ENTERING ROOM 01...");
  }

  function triggerBlackout(targetLevel, caption) {
    clearHardcoreTimer();
    clearTimeout(transitionTimer);
    AudioCtrl.stopAll();
    AudioCtrl.startOrSyncAmbient(false);
    state.phase = "BLACKOUT";
    state.isCaseBoxOpen = false;
    state.showSettings = false;
    state.naughtyLine = null;
    state.hotspotToast = null;
    state.chaosCaption = caption;
    AudioCtrl.playOneShot("audio_1/chaos_transition.wav", false);
    AudioCtrl.vibrateBlackout();
    render();

    transitionTimer = setTimeout(() => {
      enterRoom(targetLevel, true);
    }, 2600);
  }

  function enterRoom(levelNum, autoPlay) {
    clearHardcoreTimer();
    AudioCtrl.stopAll();
    state.phase = "ROOM";
    state.currentLevel = Math.max(1, Math.min(74, levelNum));
    state.isCaseBoxOpen = false;
    state.showSettings = false;
    state.miniGameSolved = false;
    state.selectedAnswers = {};
    state.attemptStatus = "IN_PROGRESS";
    state.wrongCount = 0;
    state.naughtyLine = null;
    state.discoveredHotspots = new Set();
    state.hotspotToast = null;
    persistProgress();

    AudioCtrl.startOrSyncAmbient(true);
    if (autoPlay) {
      AudioCtrl.playDictation(currentLevelData().dictationAudio);
    }
    if (state.hardcoreMode) startHardcoreTimer();
    render();
  }

  function triggerNaughty(idx = -1) {
    const lvl = currentLevelData();
    const reactions = lvl.naughtyReactions || [];
    let text = "";
    let audio = "";
    if (reactions.length) {
      const i = idx >= 0 && idx < reactions.length ? idx : (state.naughtyTriggerCount + lvl.level) % reactions.length;
      text = reactions[i].text;
      audio = reactions[i].audio;
    } else {
      const p = CATALOG.voicePersonas[lvl.persona];
      const i = idx >= 0 && idx < p.naughtyLines.length ? idx : (state.naughtyTriggerCount + lvl.level) % p.naughtyLines.length;
      text = p.naughtyLines[i];
      audio = `audio/naughty_${lvl.persona}_${i}.mp3`;
    }

    AudioCtrl.vibrateTap(true);
    AudioCtrl.playFoley("audio_1/sfx_breath_gasp.wav");
    AudioCtrl.playOneShot(audio, true);
    state.naughtyLine = text;
    state.naughtyTriggerCount += 1;

    clearTimeout(naughtyTimer);
    naughtyTimer = setTimeout(() => {
      state.naughtyLine = null;
      if (state.phase === "ROOM") renderNaughtyBannerOnly();
    }, 4600);

    if (state.phase === "ROOM") renderNaughtyBannerOnly();
  }

  function discoverHotspot(idx) {
    const lvl = currentLevelData();
    const spot = (lvl.roomHotspots || [])[idx];
    if (!spot) return;
    if (!state.discoveredHotspots.has(idx)) {
      AudioCtrl.playFoley("audio_1/sfx_hotspot_found.wav");
      AudioCtrl.vibrateTap(false);
    }
    state.discoveredHotspots.add(idx);
    state.hotspotToast = `${spot.label}: ${spot.detail}`;
    clearTimeout(hotspotTimer);
    hotspotTimer = setTimeout(() => {
      state.hotspotToast = null;
      const toastEl = document.getElementById("hotspot-toast");
      if (toastEl) toastEl.style.display = "none";
    }, 4600);

    const toastEl = document.getElementById("hotspot-toast");
    if (toastEl) {
      toastEl.textContent = `TRACE COLLECTED • ${state.hotspotToast}`;
      toastEl.style.display = "block";
    }
  }

  function renderNaughtyBannerOnly() {
    const host = document.getElementById("naughty-host");
    if (!host) return;
    if (!state.naughtyLine) {
      host.innerHTML = "";
      return;
    }
    const lvl = currentLevelData();
    host.innerHTML = `
      <div class="naughty-popup">
        <div class="naughty-tag">${lvl.codename.toUpperCase()} PUSHES YOU BACK</div>
        <div class="naughty-text">"${state.naughtyLine}"</div>
      </div>
    `;
  }

  function mountVoiceBar(container, assetPath, labels) {
    container.innerHTML = `
      <div class="voice-bar">
        <div class="voice-top">
          <span class="voice-label" id="vb-label">${labels.idle}</span>
          <span class="voice-time" id="vb-time">0:00 / --:--</span>
        </div>
        <input type="range" min="0" max="1000" value="0" class="seek-slider" id="vb-slider" />
        <div class="voice-controls">
          <div class="voice-left-btns">
            <button class="v-btn" id="vb-rew">-5s</button>
            <button class="v-play-btn" id="vb-play">▶</button>
            <button class="v-btn" id="vb-fwd">+5s</button>
          </div>
          <button class="v-btn" id="vb-rst">↻ Replay</button>
        </div>
      </div>
    `;
    const lbl = container.querySelector("#vb-label");
    const tm = container.querySelector("#vb-time");
    const slider = container.querySelector("#vb-slider");
    const playBtn = container.querySelector("#vb-play");
    let dragging = false;

    function sync(st) {
      const active = st.activeAsset === assetPath;
      const dur = active ? st.durationSec : 0;
      const pos = active ? st.positionSec : 0;
      lbl.textContent = active && st.isPlaying ? labels.playing : active && st.isPaused ? labels.paused : labels.idle;
      playBtn.textContent = active && st.isPlaying ? "❚❚" : "▶";
      tm.textContent = `${fmtTime(pos)} / ${dur > 0 ? fmtTime(dur) : "--:--"}`;
      if (!dragging) {
        slider.value = dur > 0 ? Math.round((pos / dur) * 1000) : 0;
      }
    }

    playBtn.onclick = () => AudioCtrl.toggleDictation(assetPath);
    container.querySelector("#vb-rew").onclick = () => AudioCtrl.skipDictationBy(assetPath, -5);
    container.querySelector("#vb-fwd").onclick = () => AudioCtrl.skipDictationBy(assetPath, 5);
    container.querySelector("#vb-rst").onclick = () => AudioCtrl.playDictation(assetPath);

    slider.addEventListener("pointerdown", () => { dragging = true; });
    slider.addEventListener("input", () => {
      const st = AudioCtrl.getState();
      if (st.activeAsset === assetPath && st.durationSec > 0) {
        tm.textContent = `${fmtTime((slider.value / 1000) * st.durationSec)} / ${fmtTime(st.durationSec)}`;
      }
    });
    slider.addEventListener("change", () => {
      dragging = false;
      const st = AudioCtrl.getState();
      if (st.activeAsset === assetPath && st.durationSec > 0) {
        AudioCtrl.seekDictationTo(assetPath, (slider.value / 1000) * st.durationSec);
      } else {
        AudioCtrl.playDictation(assetPath);
      }
    });

    sync(AudioCtrl.getState());
    return AudioCtrl.onProgress(sync);
  }

  let activeUnsubs = [];
  function clearUnsubs() {
    activeUnsubs.forEach((fn) => fn());
    activeUnsubs = [];
  }

  function render() {
    stopAnimLoop();
    clearUnsubs();
    modalRoot.innerHTML = "";

    if (!CATALOG) {
      viewport.innerHTML = `<div class="title-screen"><p class="title-desc">Failed to load cases catalog.</p></div>`;
      return;
    }

    if (state.phase === "TITLE") renderTitle();
    else if (state.phase === "PROLOGUE") renderPrologue();
    else if (state.phase === "BLACKOUT") renderBlackout();
    else if (state.phase === "ROOM") renderRoom();
    else if (state.phase === "VAULT") renderVault();
    else if (state.phase === "FINAL") renderFinal();

    if (state.showSettings) renderSettingsModal();
    if (state.isCaseBoxOpen && state.phase === "ROOM") renderCaseBoxModal();
  }

  function renderTitle() {
    viewport.innerHTML = `
      <div class="title-screen">
        <div class="pill-tag">FIRST-PERSON PSYCHOLOGICAL ESCAPE</div>
        <h1 class="game-title">SHADOW CAGE</h1>
        <p class="title-desc">Kidnapped on your way to university. Locked inside seventy-four dark rooms. Seventy-four women holding fragments of real-life crimes and psychological mind games.</p>
        <div style="height:6px"></div>
        <button class="btn btn-primary" id="btn-start">
          ${state.introCompleted ? `CONTINUE • ROOM ${String(state.unlockedLevel).padStart(2, "0")} / 74` : "WAKE UP IN THE CAGE"}
        </button>
        ${state.introCompleted ? `<button class="btn btn-outline" id="btn-replay-intro">REPLAY UNIVERSITY KIDNAPPING PROLOGUE</button>` : ""}
        <button class="btn btn-outline" id="btn-vault" style="color:#e0a96d">ROOM VAULT (${state.solvedLevels.size}/74 SOLVED)</button>
        <div class="btn-row">
          <button class="chip-toggle ${state.hardcoreMode ? "active-crimson" : ""}" id="btn-hc">
            ⏱ ${state.hardcoreMode ? "HARDCORE: 90s" : "NORMAL MODE"}
          </button>
          <button class="chip-toggle ${!state.isAmbientPaused ? "active-amber" : ""}" id="btn-bgm">
            ${state.isAmbientPaused ? "🔇 MUSIC PAUSED" : "🎵 AMBIENT ON"}
          </button>
        </div>
        ${
          state.introCompleted || state.solvedLevels.size > 0
            ? `<div class="text-link-muted" id="btn-reset">Reset All Progress</div>`
            : ""
        }
        <div class="title-footer">Web Edition • FPP Dark Mode • Sound &amp; Flashlight Enabled</div>
      </div>
    `;
    viewport.querySelector("#btn-start").onclick = startNewOrContinue;
    const rIntro = viewport.querySelector("#btn-replay-intro");
    if (rIntro) rIntro.onclick = enterPrologue;
    viewport.querySelector("#btn-vault").onclick = () => {
      AudioCtrl.stopAll();
      AudioCtrl.startOrSyncAmbient(false);
      state.phase = "VAULT";
      render();
    };
    viewport.querySelector("#btn-hc").onclick = () => {
      state.hardcoreMode = !state.hardcoreMode;
      persistProgress();
      render();
    };
    viewport.querySelector("#btn-bgm").onclick = () => {
      state.isAmbientPaused = !state.isAmbientPaused;
      if (state.isAmbientPaused) AudioCtrl.pauseAmbient();
      else AudioCtrl.resumeAmbient(false);
      persistProgress();
      render();
    };
    const rst = viewport.querySelector("#btn-reset");
    if (rst) {
      rst.onclick = () => {
        localStorage.removeItem(LS_KEY);
        state.currentLevel = 1;
        state.unlockedLevel = 1;
        state.solvedLevels = new Set();
        state.introCompleted = false;
        render();
      };
    }
  }

  function startFppCanvasLoop(imgEl, canvasEl, options) {
    const startTs = performance.now();
    let dragX = 0, dragY = 0;
    let flashPos = { x: 0.5, y: 0.42 };
    let lastTrigger = state.naughtyTriggerCount;
    let lungeUntil = 0;
    let recoilSign = 0;
    let pointerDown = false;
    let movedDist = 0;
    let downCoords = null;

    const stage = canvasEl.parentElement;
    stage.onpointerdown = (e) => {
      if (e.target.closest("button, input, .interactive")) return;
      pointerDown = true;
      movedDist = 0;
      downCoords = { x: e.clientX, y: e.clientY };
    };
    stage.onpointermove = (e) => {
      if (!pointerDown || !downCoords) return;
      const rect = stage.getBoundingClientRect();
      const dx = e.clientX - downCoords.x;
      const dy = e.clientY - downCoords.y;
      movedDist += Math.hypot(dx, dy);
      downCoords = { x: e.clientX, y: e.clientY };
      if (state.flashlightEnabled) {
        flashPos.x = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
        flashPos.y = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height));
        (options.hotspots || []).forEach((sp, idx) => {
          if (!state.discoveredHotspots.has(idx) && Math.hypot(flashPos.x - sp.x, flashPos.y - sp.y) <= 0.10) {
            discoverHotspot(idx);
          }
        });
      } else {
        dragX = Math.max(-34, Math.min(34, dragX + dx * 0.25));
        dragY = Math.max(-20, Math.min(20, dragY + dy * 0.18));
      }
    };
    stage.onpointerup = (e) => {
      if (!pointerDown) return;
      pointerDown = false;
      if (!state.flashlightEnabled) {
        dragX = 0;
        dragY = 0;
      }
      if (movedDist < 10 && !e.target.closest("button, input, .interactive")) {
        const rect = stage.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = (e.clientY - rect.top) / rect.height;
        if (state.flashlightEnabled) flashPos = { x: nx, y: ny };
        const hitIdx = (options.hotspots || []).findIndex((sp) => Math.hypot(nx - sp.x, ny - sp.y) <= 0.095);
        if (hitIdx >= 0) discoverHotspot(hitIdx);
        else if (options.onTap) options.onTap();
      }
    };

    function tick(now) {
      const rect = stage.getBoundingClientRect();
      const w = (canvasEl.width = Math.max(300, rect.width));
      const h = (canvasEl.height = Math.max(480, rect.height));
      const ctx = canvasEl.getContext("2d");

      if (state.naughtyTriggerCount !== lastTrigger) {
        lastTrigger = state.naughtyTriggerCount;
        lungeUntil = now + 950;
        recoilSign = lastTrigger % 2 === 0 ? 1 : -1;
      }

      const elapsed = (now - startTs) / 1000;
      const breathPhase = (elapsed / 4.4) * Math.PI * 2;
      const speakPhase = (elapsed / 1.65) * Math.PI * 2;
      const flicker = 0.86 + 0.14 * Math.sin(elapsed * 2.1);

      const st = AudioCtrl.getState();
      const isSpeaking = st.isPlaying || !!state.naughtyLine || (options.forceSpeaking && options.forceSpeaking());
      const m = state.characterMotion;

      const speakLift = isSpeaking ? Math.sin(speakPhase) * (1.8 * m) : 0;
      const speakScale = isSpeaking ? 1 + Math.sin(speakPhase) * (0.003 * m) : 1;
      const breathScaleY = 1 + Math.sin(breathPhase) * (0.004 * m);
      const bobY = Math.sin(breathPhase) * (3.2 * m) + speakLift;
      const bobX = Math.sin(breathPhase * 0.5) * (1.8 * m);

      const inLunge = now < lungeUntil;
      const lungeFrac = inLunge ? (lungeUntil - now > 650 ? 1 : 0.35) : 0;
      const scale = (1.02 + lungeFrac * 0.11) * speakScale;
      const rot = (inLunge ? recoilSign * 1.2 : 0) + (isSpeaking ? Math.sin(speakPhase * 0.5) * (0.25 * m) : 0);

      imgEl.style.transform = `translate(${(dragX + tiltX + bobX + (inLunge ? recoilSign * 7 : 0)).toFixed(1)}px, ${(dragY + tiltY + bobY).toFixed(1)}px) scale(${scale.toFixed(4)}, ${(scale * breathScaleY / speakScale).toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
      imgEl.style.filter = inLunge ? "contrast(1.06) saturate(1.12)" : "none";

      ctx.clearRect(0, 0, w, h);

      const blinkCycle = elapsed % 4.2;
      if (blinkCycle > 4.0) {
        const bAlpha = Math.sin(((blinkCycle - 4.0) / 0.2) * Math.PI) * 0.42;
        const bg = ctx.createLinearGradient(0, h * 0.18, 0, h * 0.36);
        bg.addColorStop(0, "rgba(4,4,7,0)");
        bg.addColorStop(0.5, `rgba(4,4,7,${bAlpha})`);
        bg.addColorStop(1, "rgba(4,4,7,0)");
        ctx.fillStyle = bg;
        ctx.fillRect(0, h * 0.18, w, h * 0.18);
      }

      if (state.flashlightEnabled) {
        const bx = flashPos.x * w, by = flashPos.y * h;
        const fg = ctx.createRadialGradient(bx, by, 10, bx, by, w * 0.44);
        fg.addColorStop(0, "rgba(255,236,212,0.04)");
        fg.addColorStop(0.55, "rgba(4,5,8,0.45)");
        fg.addColorStop(1, "rgba(2,2,4,0.94)");
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, w, h);
      } else {
        const darkness = Math.max(0.04, Math.min(0.86, 0.86 - state.roomLight * 0.80));
        const edge = Math.max(0.55, Math.min(0.99, 0.99 - state.roomLight * 0.42));
        const beam = (0.02 + state.roomLight * 0.14) * flicker;
        ctx.fillStyle = `rgba(2,2,5,${darkness})`;
        ctx.fillRect(0, 0, w, h);
        const rg = ctx.createRadialGradient(w * 0.5, h * 0.28, 10, w * 0.5, h * 0.28, h * 0.7);
        rg.addColorStop(0, `rgba(255,232,204,${beam})`);
        rg.addColorStop(0.6, `rgba(3,3,6,${darkness * 0.85})`);
        rg.addColorStop(1, `rgba(2,2,4,${edge})`);
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }

      if (inLunge) {
        const rg = ctx.createRadialGradient(w * 0.5, h * 0.34, 10, w * 0.5, h * 0.34, h * 0.48);
        rg.addColorStop(0, "rgba(255,75,98,0.18)");
        rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }

      const vg = ctx.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0, "rgba(2,2,4,0.92)");
      vg.addColorStop(0.22, "rgba(2,2,4,0.12)");
      vg.addColorStop(0.58, "rgba(2,2,4,0.20)");
      vg.addColorStop(1, "rgba(2,2,5,0.98)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);

      (options.hotspots || []).forEach((sp, idx) => {
        const sx = sp.x * w, sy = sp.y * h;
        const found = state.discoveredHotspots.has(idx);
        const pulse = 0.55 + 0.45 * Math.sin(breathPhase * 2 + idx);
        ctx.strokeStyle = found ? "rgba(52,211,153,0.65)" : `rgba(224,169,109,${0.75 * pulse})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(sx, sy, found ? 13 : 15 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = found ? "rgba(52,211,153,0.9)" : "rgba(224,169,109,0.92)";
        ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
      });

      if (options.cageBars) {
        const spacing = w / 6;
        for (let i = 1; i <= 5; i++) {
          const x = spacing * i + dragX * 0.5;
          const bg = ctx.createLinearGradient(x - 13, 0, x + 13, 0);
          bg.addColorStop(0, "#0a0a0d");
          bg.addColorStop(0.5, "#2b282a");
          bg.addColorStop(1, "#060608");
          ctx.fillStyle = bg;
          ctx.fillRect(x - 13, 0, 26, h);
        }
        ctx.fillStyle = "rgba(11,11,14,0.92)";
        ctx.fillRect(0, h * 0.14, w, 20);
        ctx.fillRect(0, h * 0.80, w, 24);
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
  }

  function renderPrologue() {
    const intro = CATALOG.intro;
    viewport.innerHTML = `
      <div class="fpp-stage">
        <img class="fpp-portrait" id="fpp-img" src="./assets/${intro.image}" alt="Cage Intro" />
        <canvas class="fpp-canvas" id="fpp-canvas"></canvas>
        <div class="fpp-hud">
          <div class="hud-top-row">
            <div class="hud-top-left">
              <button class="icon-btn" id="btn-settings" title="Settings">⚙</button>
              <div class="room-badge">
                <div class="room-badge-sub">PROLOGUE • LOCKED CAGE</div>
                <div class="room-badge-title">${intro.setting}</div>
              </div>
            </div>
            <button class="case-box-btn" id="btn-skip" style="background:rgba(21,23,34,0.9);border-color:#4d232e">
              <span class="case-box-btn-title">SKIP STORY ⏭</span>
            </button>
          </div>

          <div class="hud-bottom">
            <div class="card-panel">
              ${
                state.introStage === 0
                  ? `<div style="color:#a7acc0;font-size:12px;line-height:1.4">${intro.storyBeat}</div>
                     <div style="color:#f4f5fa;font-size:13px;line-height:1.45">"${intro.girlExplanation}"</div>
                     <div id="intro-voice-host"></div>`
                  : `<div style="color:#ff5266;font-size:11px;font-weight:800">GIRL OUTSIDE THE CAGE:</div>
                     <div style="color:#ffd8dc;font-size:14px;font-weight:600">"${state.introReplyText}"</div>`
              }
            </div>
            ${
              state.introStage === 0
                ? intro.dialogueOptions.map((opt, idx) => `<button class="dialogue-btn" data-d="${idx}">▶ &nbsp;${opt}</button>`).join("")
                : `<button class="btn btn-primary" id="btn-brace" style="background:#47111a">BRACE FOR IMPACT...</button>`
            }
          </div>
        </div>
      </div>
    `;

    viewport.querySelector("#btn-settings").onclick = () => { state.showSettings = true; renderSettingsModal(); };
    viewport.querySelector("#btn-skip").onclick = skipPrologue;

    if (state.introStage === 0) {
      const unsub = mountVoiceBar(viewport.querySelector("#intro-voice-host"), "audio_1/intro_rules.mp3", {
        idle: "Rules Narration (drag slider to seek)",
        playing: "Explaining cage rules...",
        paused: "Narration paused"
      });
      activeUnsubs.push(unsub);
      viewport.querySelectorAll("[data-d]").forEach((b) => { b.onclick = askCageGirl; });
    } else {
      viewport.querySelector("#btn-brace").onclick = () => {
        state.introCompleted = true;
        persistProgress();
        triggerBlackout(1, "LIGHTS CUT OUT... THE FLOOR DROPS...");
      };
    }

    startFppCanvasLoop(viewport.querySelector("#fpp-img"), viewport.querySelector("#fpp-canvas"), {
      cageBars: true,
      hotspots: [],
      onTap: () => { if (state.introStage === 0) askCageGirl(); },
      forceSpeaking: () => state.introStage === 1
    });
  }

  function renderBlackout() {
    viewport.innerHTML = `<div class="chaos-screen"><canvas class="chaos-canvas" id="chaos-c"></canvas></div>`;
    const canvas = viewport.querySelector("#chaos-c");
    function drawChaos() {
      const w = (canvas.width = canvas.clientWidth || 400);
      const h = (canvas.height = canvas.clientHeight || 800);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = Math.random() < 0.25 ? "rgba(217,38,56,0.28)" : "rgba(224,229,255,0.06)";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = i % 4 === 0 ? "rgba(255,43,68,0.35)" : "rgba(208,216,255,0.22)";
        ctx.fillRect(0, Math.random() * h, w, 2 + Math.random() * 12);
      }
      canvas.style.transform = `translate(${(Math.random() - 0.5) * 42}px, ${(Math.random() - 0.5) * 48}px) rotate(${(Math.random() - 0.5) * 3}deg)`;
      rafId = requestAnimationFrame(drawChaos);
    }
    rafId = requestAnimationFrame(drawChaos);
  }

  function renderRoom() {
    const lvl = currentLevelData();
    const solved = state.solvedLevels.has(lvl.level);
    viewport.innerHTML = `
      <div class="fpp-stage">
        <img class="fpp-portrait" id="fpp-img" src="./assets/${lvl.image}" alt="${lvl.codename}" />
        <canvas class="fpp-canvas" id="fpp-canvas"></canvas>
        <div class="fpp-hud">
          <div>
            <div class="hud-top-row">
              <div class="hud-top-left">
                <button class="icon-btn" id="btn-settings" title="Settings">⚙</button>
                <button class="icon-btn" id="btn-vault" title="Vault" style="color:#e0a96d">🗂</button>
                <div class="room-badge">
                  <div class="room-badge-sub">ROOM ${String(lvl.level).padStart(2, "0")}/74 • ${lvl.codename.toUpperCase()}</div>
                  <div class="room-badge-title">${lvl.roomName}</div>
                </div>
              </div>
              <div class="hud-top-right">
                <button class="case-box-btn" id="btn-casebox">
                  <span>📁</span>
                  <div style="text-align:left">
                    <div class="case-box-btn-title">CASE BOX</div>
                    <div class="case-box-btn-sub ${solved ? "solved" : ""}">${solved ? "Solved" : "Tap to Solve"}</div>
                  </div>
                </button>
                <div class="right-mini-row">
                  ${
                    state.hardcoreMode
                      ? `<div class="timer-pill ${state.hardcoreSecondsLeft <= 20 ? "urgent" : ""}" id="hardcore-timer-pill">⏱ ${fmtTime(state.hardcoreSecondsLeft)}</div>`
                      : ""
                  }
                  <button class="flashlight-pill ${state.flashlightEnabled ? "on" : ""}" id="btn-flash">
                    🔦 ${state.flashlightEnabled ? "LIGHT ON" : "FLASHLIGHT"}
                  </button>
                </div>
              </div>
            </div>
            <div class="hotspot-toast" id="hotspot-toast" style="display:${state.hotspotToast ? "block" : "none"}">
              ${state.hotspotToast ? `TRACE COLLECTED • ${state.hotspotToast}` : ""}
            </div>
          </div>

          <div class="hud-bottom">
            <div id="naughty-host"></div>
            <div class="card-panel">
              <div class="card-head">
                <div class="card-title">${lvl.caseTitle}</div>
                <div class="card-act">${lvl.act}</div>
              </div>
              <div class="whisper-quote">"${lvl.girlWhisperHint}"</div>
              <div id="room-voice-host"></div>
            </div>
            <div class="action-pills">
              <button class="action-pill" id="act-close">Step Closer</button>
              <button class="action-pill" id="act-details">Ask Details</button>
              <button class="action-pill" id="act-flirt">Flirt</button>
            </div>
          </div>
        </div>
      </div>
    `;

    viewport.querySelector("#btn-settings").onclick = () => { state.showSettings = true; renderSettingsModal(); };
    viewport.querySelector("#btn-vault").onclick = () => {
      clearHardcoreTimer();
      AudioCtrl.stopAll();
      AudioCtrl.startOrSyncAmbient(false);
      state.phase = "VAULT";
      render();
    };
    viewport.querySelector("#btn-casebox").onclick = () => {
      AudioCtrl.playFoley("audio_1/sfx_uv_click.wav");
      AudioCtrl.vibrateTap(false);
      state.isCaseBoxOpen = true;
      renderCaseBoxModal();
    };
    viewport.querySelector("#btn-flash").onclick = () => {
      state.flashlightEnabled = !state.flashlightEnabled;
      AudioCtrl.playFoley("audio_1/sfx_uv_click.wav");
      AudioCtrl.vibrateTap(false);
      const b = viewport.querySelector("#btn-flash");
      b.className = `flashlight-pill ${state.flashlightEnabled ? "on" : ""}`;
      b.textContent = `🔦 ${state.flashlightEnabled ? "LIGHT ON" : "FLASHLIGHT"}`;
    };

    viewport.querySelector("#act-close").onclick = () => triggerNaughty(0);
    viewport.querySelector("#act-details").onclick = () => triggerNaughty(1);
    viewport.querySelector("#act-flirt").onclick = () => triggerNaughty(2);

    const unsub = mountVoiceBar(viewport.querySelector("#room-voice-host"), lvl.dictationAudio, {
      idle: "Dictate Full Case (drag slider to seek)",
      playing: `${lvl.codename} is dictating...`,
      paused: "Dictation paused"
    });
    activeUnsubs.push(unsub);
    renderNaughtyBannerOnly();

    startFppCanvasLoop(viewport.querySelector("#fpp-img"), viewport.querySelector("#fpp-canvas"), {
      cageBars: false,
      hotspots: lvl.roomHotspots || [],
      onTap: () => triggerNaughty(-1)
    });
  }

  function renderCaseBoxModal() {
    const lvl = currentLevelData();
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <div class="modal-kicker">CASE BOX • LEVEL ${String(lvl.level).padStart(2, "0")} / 74</div>
            <div class="modal-title">${lvl.caseTitle}</div>
          </div>
          <button class="close-btn" id="cb-close">CLOSE ✕</button>
        </div>
        <div class="modal-body" id="cb-body">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:#a0a5b8">
            <span>${lvl.act} • ${lvl.roomName}</span>
            <span style="color:#e0a96d;font-weight:700">RISK ${"★".repeat(lvl.difficulty)}${"☆".repeat(Math.max(0, 5 - lvl.difficulty))}</span>
          </div>
          <div id="cb-voice-host"></div>
          <div style="padding:10px 12px;border-radius:10px;background:#191116;border:1px solid #47202a;color:#f3b8c0;font-size:13px;font-style:italic">
            ${lvl.codename}'s Fragment: "${lvl.girlWhisperHint}"
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="section-label">CASE DOSSIER</span>
            <span id="cb-sync-tag" style="font-size:10px;font-weight:700;color:#ff7a88"></span>
          </div>
          <div class="brief-text" id="cb-brief"></div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="section-label">EXTRACTED EVIDENCE</span>
            <span style="font-size:10px;font-weight:700;color:${state.discoveredHotspots.size === (lvl.roomHotspots || []).length ? "#6ee7b7" : "#a0a5b8"}">
              ROOM TRACES: ${state.discoveredHotspots.size}/${(lvl.roomHotspots || []).length}
            </span>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${lvl.clues.map((c, i) => `<div class="clue-item"><span class="clue-num">0${i + 1}.</span><span>${c}</span></div>`).join("")}
          </div>
          <div id="cb-minigame-host"></div>
          <div class="section-label" style="color:#d93848">SOLVE THE CASE (${lvl.questions.length} QUESTIONS)</div>
          <div id="cb-mcqs" style="display:flex;flex-direction:column;gap:10px"></div>
          <div id="cb-status-host"></div>
        </div>
      </div>
    `;

    modalRoot.appendChild(wrap);
    wrap.querySelector("#cb-close").onclick = () => {
      state.isCaseBoxOpen = false;
      wrap.remove();
    };

    const unsubVoice = mountVoiceBar(wrap.querySelector("#cb-voice-host"), lvl.dictationAudio, {
      idle: `Listen to ${lvl.codename} (drag slider to seek)`,
      playing: `${lvl.codename} is dictating...`,
      paused: "Voice paused — drag slider or Play"
    });
    activeUnsubs.push(unsubVoice);

    const briefEl = wrap.querySelector("#cb-brief");
    const syncTag = wrap.querySelector("#cb-sync-tag");
    const sentences = lvl.caseBrief.split(/(?<=[.!?])\s+/).filter(Boolean);
    function updateTranscript(st) {
      const active = st.activeAsset === lvl.dictationAudio && st.durationSec > 0 && (st.isPlaying || st.isPaused);
      syncTag.textContent = active ? "SYNCED TRANSCRIPT" : "";
      if (!active) {
        briefEl.textContent = lvl.caseBrief;
        return;
      }
      const frac = (st.positionSec / st.durationSec - 0.16) / 0.84;
      const idx = Math.max(0, Math.min(sentences.length - 1, Math.floor(frac * sentences.length)));
      briefEl.innerHTML = sentences
        .map((s, i) => `<span class="${i === idx ? "sentence-active" : "sentence-dim"}">${s}</span>`)
        .join(" ");
    }
    updateTranscript(AudioCtrl.getState());
    activeUnsubs.push(AudioCtrl.onProgress(updateTranscript));

    if (lvl.miniGame) {
      const mgHost = wrap.querySelector("#cb-minigame-host");
      function drawMg() {
        window.renderForensicMiniGame(
          mgHost,
          lvl.miniGame,
          state.miniGameSolved || state.attemptStatus === "SOLVED",
          () => {
            AudioCtrl.playFoley("audio_1/sfx_bolt_unlock.wav");
            state.miniGameSolved = true;
            drawMg();
            drawStatus();
          },
          (isErr) => {
            AudioCtrl.vibrateTap(isErr);
            AudioCtrl.playFoley(isErr ? "audio_1/sfx_fail_buzz.wav" : "audio_1/sfx_keypad_beep.wav");
          }
        );
      }
      drawMg();
    }

    const mcqsHost = wrap.querySelector("#cb-mcqs");
    const statusHost = wrap.querySelector("#cb-status-host");

    function drawMcqs() {
      const solved = state.attemptStatus === "SOLVED";
      const failed = state.attemptStatus === "FAILED";
      mcqsHost.innerHTML = lvl.questions
        .map((q, qIdx) => {
          const sel = state.selectedAnswers[qIdx];
          return `
            <div class="mcq-card">
              <div class="mcq-prompt">Q${qIdx + 1}. ${q.prompt}</div>
              ${q.options
                .map((opt, oIdx) => {
                  let cls = "mcq-opt";
                  if (solved && oIdx === q.correctIndex) cls += " correct";
                  else if (failed && sel === oIdx && oIdx !== q.correctIndex) cls += " wrong";
                  else if (sel === oIdx) cls += " selected";
                  return `<button class="${cls}" data-q="${qIdx}" data-o="${oIdx}" ${solved ? "disabled" : ""}>
                    <span style="font-weight:800;color:${sel === oIdx ? "#ff7a88" : "#8c92a8"}">${String.fromCharCode(65 + oIdx)}.</span>
                    <span>${opt}</span>
                  </button>`;
                })
                .join("")}
            </div>
          `;
        })
        .join("");

      mcqsHost.querySelectorAll("[data-q]").forEach((btn) => {
        btn.onclick = () => {
          if (state.attemptStatus === "SOLVED") return;
          AudioCtrl.playFoley("audio_1/sfx_keypad_beep.wav");
          AudioCtrl.vibrateTap(false);
          state.selectedAnswers[Number(btn.dataset.q)] = Number(btn.dataset.o);
          state.attemptStatus = "IN_PROGRESS";
          drawMcqs();
          drawStatus();
        };
      });
    }

    function drawStatus() {
      if (state.attemptStatus === "IN_PROGRESS") {
        const labDone = !lvl.miniGame || state.miniGameSolved;
        const allAns = Object.keys(state.selectedAnswers).length === lvl.questions.length;
        const ready = labDone && allAns;
        statusHost.innerHTML = `
          <button class="btn btn-primary" id="cb-submit" ${ready ? "" : "disabled"}>
            ${ready ? "UNLOCK NEXT DOOR • SUBMIT DEDUCTION" : !labDone ? `VERIFY FORENSIC LAB & ANSWER ALL ${lvl.questions.length} MCQS` : `ANSWER ALL ${lvl.questions.length} QUESTIONS TO SUBMIT`}
          </button>
        `;
        statusHost.querySelector("#cb-submit").onclick = () => {
          let wrong = 0;
          lvl.questions.forEach((q, idx) => {
            if (state.selectedAnswers[idx] !== q.correctIndex) wrong++;
          });
          if (wrong === 0) {
            clearHardcoreTimer();
            state.solvedLevels.add(lvl.level);
            state.unlockedLevel = Math.max(state.unlockedLevel, Math.min(74, lvl.level + 1));
            state.attemptStatus = "SOLVED";
            state.wrongCount = 0;
            persistProgress();
            AudioCtrl.playFoley("audio_1/sfx_bolt_unlock.wav");
            AudioCtrl.vibrateTap(false);
          } else {
            state.attemptStatus = "FAILED";
            state.wrongCount = wrong;
            AudioCtrl.playFoley("audio_1/sfx_fail_buzz.wav");
            AudioCtrl.vibrateTap(true);
          }
          drawMcqs();
          drawStatus();
        };
      } else if (state.attemptStatus === "FAILED") {
        statusHost.innerHTML = `
          <div class="status-banner failed">
            <div style="color:#ff8a8a;font-weight:800;font-size:13px">⚠ DEDUCTION FAILED (${state.wrongCount} WRONG)</div>
            <div style="color:#eed3d6;font-size:13px">${lvl.codename}: "Wrong theory. The lock didn't budge. Try this level again."</div>
            <button class="btn btn-outline" id="cb-retry" style="border-color:#ff6b78;color:#ff8a95">↻ TRY LEVEL AGAIN</button>
          </div>
        `;
        statusHost.querySelector("#cb-retry").onclick = () => {
          state.selectedAnswers = {};
          state.attemptStatus = "IN_PROGRESS";
          state.wrongCount = 0;
          drawMcqs();
          drawStatus();
        };
      } else {
        statusHost.innerHTML = `
          <div class="status-banner solved">
            <div style="color:#6ee7b7;font-weight:800;font-size:13px">✓ CASE SOLVED • DOOR ${lvl.level} UNLOCKED</div>
            <div style="color:#d5f5e9;font-size:13px">${lvl.codename} steps aside as the heavy iron bolt clicks open.</div>
            <button class="btn btn-primary" id="cb-next" style="background:#10b981;color:#000">
              🔓 ${lvl.level >= 74 ? "STEP INTO THE DAWN" : `ENTER ROOM ${lvl.level + 1}`}
            </button>
          </div>
        `;
        statusHost.querySelector("#cb-next").onclick = () => {
          wrap.remove();
          state.isCaseBoxOpen = false;
          if (lvl.level >= 74) {
            clearHardcoreTimer();
            AudioCtrl.stopAll();
            AudioCtrl.startOrSyncAmbient(false);
            state.phase = "FINAL";
            render();
          } else {
            triggerBlackout(lvl.level + 1, "DOOR UNLOCKED... ANOTHER BLACKOUT TAKES YOU DEEPER...");
          }
        };
      }
    }

    drawMcqs();
    drawStatus();
  }

  function renderSettingsModal() {
    const existing = modalRoot.querySelector("#settings-backdrop");
    if (existing) existing.remove();

    const wrap = document.createElement("div");
    wrap.id = "settings-backdrop";
    wrap.className = "modal-backdrop";
    wrap.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-kicker" style="color:#e0a96d">SETTINGS • AUDIO &amp; ROOM LIGHT</div>
          <button class="close-btn" id="st-close">✕</button>
        </div>
        <div class="modal-body">
          <div class="slider-col">
            <div class="setting-row">
              <span style="font-size:13px;font-weight:600">Room Light</span>
              <span id="st-light-lbl" style="font-size:12px;font-weight:700;color:#ffd89b"></span>
            </div>
            <input type="range" min="0" max="100" value="${Math.round(state.roomLight * 100)}" class="seek-slider" id="st-light" />
          </div>

          <div class="slider-col">
            <div class="setting-row">
              <span style="font-size:13px;font-weight:600">Character Motion (Bounce)</span>
              <span id="st-motion-lbl" style="font-size:12px;font-weight:700;color:#ff7a88"></span>
            </div>
            <input type="range" min="0" max="100" value="${Math.round(state.characterMotion * 100)}" class="seek-slider" id="st-motion" />
          </div>

          <div class="setting-row">
            <div>
              <div style="font-size:14px;font-weight:600">Background Ambient Music</div>
              <div style="font-size:11px;color:#8c92a8">Rain, low drone &amp; room atmosphere</div>
            </div>
            <input type="checkbox" id="st-bgm" ${!state.isAmbientPaused ? "checked" : ""} style="width:20px;height:20px;accent-color:#d93848" />
          </div>

          <div class="slider-col">
            <div class="setting-row">
              <span style="font-size:13px">Female Voice Volume</span>
              <span id="st-voice-lbl" style="font-size:12px;font-weight:700;color:#ff7a88">${Math.round(state.voiceVolume * 100)}%</span>
            </div>
            <input type="range" min="0" max="100" value="${Math.round(state.voiceVolume * 100)}" class="seek-slider" id="st-voice" />
          </div>

          <div class="slider-col">
            <div class="setting-row">
              <span style="font-size:13px">Ambience &amp; Foley SFX Volume</span>
              <span id="st-sfx-lbl" style="font-size:12px;font-weight:700;color:#e0a96d">${Math.round(state.ambientSfxVolume * 100)}%</span>
            </div>
            <input type="range" min="0" max="100" value="${Math.round(state.ambientSfxVolume * 100)}" class="seek-slider" id="st-sfx" />
          </div>

          <div class="setting-row">
            <div>
              <div style="font-size:14px;font-weight:600">Hardcore 90s Blackout Timer</div>
              <div style="font-size:11px;color:#8c92a8">Resets the room if timer runs out</div>
            </div>
            <input type="checkbox" id="st-hc" ${state.hardcoreMode ? "checked" : ""} style="width:20px;height:20px;accent-color:#d93848" />
          </div>
        </div>
      </div>
    `;
    modalRoot.appendChild(wrap);

    const lightLbl = wrap.querySelector("#st-light-lbl");
    const motionLbl = wrap.querySelector("#st-motion-lbl");
    function syncLabels() {
      const lp = Math.round(state.roomLight * 100);
      lightLbl.textContent = state.roomLight < 0.2 ? `Very Dark (${lp}%)` : state.roomLight < 0.55 ? `Noir (${lp}%)` : `Bright (${lp}%)`;
      const mp = Math.round(state.characterMotion * 100);
      motionLbl.textContent = state.characterMotion < 0.05 ? "Still (0%)" : state.characterMotion < 0.5 ? `Subtle (${mp}%)` : `Dynamic (${mp}%)`;
    }
    syncLabels();

    wrap.onclick = (e) => {
      if (e.target === wrap) {
        state.showSettings = false;
        wrap.remove();
      }
    };
    wrap.querySelector("#st-close").onclick = () => {
      state.showSettings = false;
      wrap.remove();
    };
    wrap.querySelector("#st-light").oninput = (e) => {
      state.roomLight = e.target.value / 100;
      syncLabels();
      persistProgress();
    };
    wrap.querySelector("#st-motion").oninput = (e) => {
      state.characterMotion = e.target.value / 100;
      syncLabels();
      persistProgress();
    };
    wrap.querySelector("#st-bgm").onchange = (e) => {
      state.isAmbientPaused = !e.target.checked;
      if (state.isAmbientPaused) AudioCtrl.pauseAmbient();
      else AudioCtrl.resumeAmbient(state.phase === "PROLOGUE" || state.phase === "ROOM");
      persistProgress();
    };
    wrap.querySelector("#st-voice").oninput = (e) => {
      state.voiceVolume = e.target.value / 100;
      wrap.querySelector("#st-voice-lbl").textContent = `${e.target.value}%`;
      AudioCtrl.configureVolumes(state.voiceVolume, state.ambientSfxVolume, state.isAmbientPaused);
      persistProgress();
    };
    wrap.querySelector("#st-sfx").oninput = (e) => {
      state.ambientSfxVolume = e.target.value / 100;
      wrap.querySelector("#st-sfx-lbl").textContent = `${e.target.value}%`;
      AudioCtrl.configureVolumes(state.voiceVolume, state.ambientSfxVolume, state.isAmbientPaused);
      persistProgress();
    };
    wrap.querySelector("#st-hc").onchange = (e) => {
      state.hardcoreMode = e.target.checked;
      persistProgress();
      if (state.phase === "ROOM") {
        if (state.hardcoreMode) startHardcoreTimer();
        else clearHardcoreTimer();
        render();
      }
    };
  }

  function renderVault() {
    viewport.innerHTML = `
      <div style="width:100%;height:100%;background:#060609;display:flex;flex-direction:column">
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:10px">
            <button class="close-btn" id="v-back">←</button>
            <div>
              <div class="modal-kicker">SHADOW VAULT</div>
              <div style="font-size:12px;color:#a8adbe">${state.solvedLevels.size} / 74 Cases Solved • Subject Zero + 74 Rooms</div>
            </div>
          </div>
        </div>
        <div class="vault-grid" id="v-grid"></div>
      </div>
    `;
    viewport.querySelector("#v-back").onclick = () => { state.phase = "TITLE"; render(); };
    const grid = viewport.querySelector("#v-grid");

    const cards = [
      `<div class="vault-card unlocked ${state.introCompleted ? "solved" : ""}" data-intro="1">
        <img src="./assets/${CATALOG.intro.image}" loading="lazy" />
        <div class="vault-card-grad"></div>
        <div class="vault-card-info">
          <div style="font-size:10px;font-weight:800;color:#d93848">ROOM 00</div>
          <div style="font-size:12px;font-weight:600;color:#fff">The Cage</div>
        </div>
      </div>`
    ];
    CATALOG.levels.forEach((lvl) => {
      const unlocked = lvl.level <= state.unlockedLevel;
      const solved = state.solvedLevels.has(lvl.level);
      cards.push(`
        <div class="vault-card ${unlocked ? "unlocked" : ""} ${solved ? "solved" : ""}" ${unlocked ? `data-lvl="${lvl.level}"` : ""}>
          ${unlocked ? `<img src="./assets/${lvl.image}" loading="lazy" />` : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#3e4254;font-size:22px">🔒</div>`}
          <div class="vault-card-grad"></div>
          <div class="vault-card-info">
            <div style="font-size:10px;font-weight:800;color:${unlocked ? "#d93848" : "#5a5f75"}">LVL ${String(lvl.level).padStart(2, "0")}</div>
            <div style="font-size:12px;font-weight:600;color:${unlocked ? "#fff" : "#5a5f75"}">${unlocked ? lvl.codename : "Locked"}</div>
          </div>
        </div>
      `);
    });
    grid.innerHTML = cards.join("");
    grid.querySelector("[data-intro]").onclick = enterPrologue;
    grid.querySelectorAll("[data-lvl]").forEach((el) => {
      el.onclick = () => enterRoom(Number(el.dataset.lvl), false);
    });
  }

  function renderFinal() {
    viewport.innerHTML = `
      <div class="title-screen">
        <div class="pill-tag" style="color:#34d399;border-color:#287d5f;background:#0e2720">DAWN BEYOND DOOR 74</div>
        <h1 class="game-title" style="font-size:28px">YOU ESCAPED THE SHADOW CAGE</h1>
        <p class="title-desc">You survived all 74 psychological rooms, uncovered Dr. Julian Vance's hidden campus syndicate, and stepped back into the morning air with Subject Zero's evidence in hand.</p>
        <div style="color:#e0a96d;font-weight:700">Cases Solved: ${state.solvedLevels.size} / 74</div>
        <button class="btn btn-primary" id="f-vault">EXPLORE ALL 75 CHARACTERS IN VAULT</button>
        <button class="btn btn-outline" id="f-replay">↻ REPLAY FROM UNIVERSITY KIDNAPPING</button>
      </div>
    `;
    viewport.querySelector("#f-vault").onclick = () => { state.phase = "VAULT"; render(); };
    viewport.querySelector("#f-replay").onclick = enterPrologue;
  }

  if (!CATALOG) {
    fetch("./assets/cases.json")
      .then((r) => r.json())
      .then((data) => {
        CATALOG = data;
        render();
      })
      .catch(() => render());
  } else {
    render();
  }
})();
