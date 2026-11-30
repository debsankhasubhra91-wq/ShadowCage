// Web Audio & Playback Controller for Shadow Cage
(function () {
  class WebAudioController {
    constructor() {
      this.dictationEl = new Audio();
      this.dictationEl.preload = "auto";
      this.sfxEl = new Audio();
      this.foleyEl = new Audio();
      this.ambientEl = new Audio("./assets/audio_1/ambient_loop.wav");
      this.ambientEl.loop = true;

      this.activeAsset = null;
      this.isPlaying = false;
      this.isPaused = false;
      this.positionSec = 0;
      this.durationSec = 0;

      this.voiceVol = 1.0;
      this.ambientSfxVol = 0.55;
      this.ambientPaused = false;
      this.listeners = new Set();

      this.audioCtx = null;
      this.reverbReady = false;

      this._bindDictationEvents();
    }

    _ensureWebAudioReverb() {
      if (this.reverbReady || window.location.protocol === "file:") return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.audioCtx = new Ctx();
        const impulseLen = Math.floor(this.audioCtx.sampleRate * 0.55);
        const impulse = this.audioCtx.createBuffer(2, impulseLen, this.audioCtx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const data = impulse.getChannelData(ch);
          for (let i = 0; i < impulseLen; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / impulseLen, 3.2) * 0.35;
          }
        }
        const convolver = this.audioCtx.createConvolver();
        convolver.buffer = impulse;
        const dryGain = this.audioCtx.createGain();
        dryGain.gain.value = 0.86;
        const wetGain = this.audioCtx.createGain();
        wetGain.gain.value = 0.16;

        [this.dictationEl, this.sfxEl].forEach((el) => {
          const src = this.audioCtx.createMediaElementSource(el);
          src.connect(dryGain);
          src.connect(convolver);
        });
        convolver.connect(wetGain);
        dryGain.connect(this.audioCtx.destination);
        wetGain.connect(this.audioCtx.destination);
        this.reverbReady = true;
      } catch (_) {}
    }

    _unlockCtx() {
      this._ensureWebAudioReverb();
      if (this.audioCtx && this.audioCtx.state === "suspended") {
        this.audioCtx.resume().catch(() => {});
      }
    }

    onProgress(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    _emit() {
      const snap = this.getState();
      this.listeners.forEach((fn) => fn(snap));
    }

    getState() {
      return {
        activeAsset: this.activeAsset,
        isPlaying: this.isPlaying,
        isPaused: this.isPaused,
        positionSec: this.positionSec,
        durationSec: this.durationSec
      };
    }

    _bindDictationEvents() {
      this.dictationEl.addEventListener("loadedmetadata", () => {
        this.durationSec = Number.isFinite(this.dictationEl.duration) ? this.dictationEl.duration : 0;
        this._emit();
      });
      this.dictationEl.addEventListener("timeupdate", () => {
        this.positionSec = this.dictationEl.currentTime || 0;
        if (Number.isFinite(this.dictationEl.duration)) {
          this.durationSec = this.dictationEl.duration;
        }
        this._emit();
      });
      this.dictationEl.addEventListener("play", () => {
        this.isPlaying = true;
        this.isPaused = false;
        this._emit();
      });
      this.dictationEl.addEventListener("pause", () => {
        if (!this.dictationEl.ended) {
          this.isPlaying = false;
          this.isPaused = (this.dictationEl.currentTime || 0) > 0;
          this._emit();
        }
      });
      this.dictationEl.addEventListener("ended", () => {
        this.isPlaying = false;
        this.isPaused = false;
        this.positionSec = this.durationSec;
        this._emit();
      });
    }

    configureVolumes(voiceVol, ambientSfxVol, isAmbientPaused) {
      this.voiceVol = Math.max(0, Math.min(1, voiceVol));
      this.ambientSfxVol = Math.max(0, Math.min(1, ambientSfxVol));
      this.ambientPaused = !!isAmbientPaused;
      this.dictationEl.volume = this.voiceVol;
      this.sfxEl.volume = this.voiceVol;
      this.foleyEl.volume = this.ambientSfxVol;
      this.ambientEl.volume = this.ambientSfxVol * 0.40;
      if (this.ambientPaused) {
        this.ambientEl.pause();
      }
    }

    startOrSyncAmbient(shouldPlay) {
      if (this.ambientPaused || !shouldPlay) {
        this.ambientEl.pause();
        return;
      }
      this.ambientEl.volume = this.ambientSfxVol * 0.40;
      if (this.ambientEl.paused) {
        this.ambientEl.play().catch(() => {});
      }
    }

    pauseAmbient() {
      this.ambientPaused = true;
      this.ambientEl.pause();
    }

    resumeAmbient(shouldPlay) {
      this.ambientPaused = false;
      if (shouldPlay) this.startOrSyncAmbient(true);
    }

    playDictation(assetPath) {
      this._unlockCtx();
      const src = `./assets/${assetPath}`;
      this.activeAsset = assetPath;
      this.dictationEl.src = src;
      this.dictationEl.volume = this.voiceVol;
      this.dictationEl.currentTime = 0;
      this.positionSec = 0;
      this.durationSec = 0;
      this.dictationEl.play().catch(() => {});
      this._emit();
    }

    toggleDictation(assetPath) {
      this._unlockCtx();
      if (this.activeAsset === assetPath) {
        if (!this.dictationEl.paused && !this.dictationEl.ended) {
          this.dictationEl.pause();
        } else {
          if (this.dictationEl.ended) this.dictationEl.currentTime = 0;
          this.dictationEl.play().catch(() => {});
        }
      } else {
        this.playDictation(assetPath);
      }
    }

    seekDictationTo(assetPath, targetSec) {
      this._unlockCtx();
      if (this.activeAsset !== assetPath) {
        this.activeAsset = assetPath;
        this.dictationEl.src = `./assets/${assetPath}`;
        this.dictationEl.volume = this.voiceVol;
        this.dictationEl.addEventListener(
          "loadedmetadata",
          () => {
            const dur = Number.isFinite(this.dictationEl.duration) ? this.dictationEl.duration : 0;
            this.dictationEl.currentTime = Math.max(0, Math.min(dur, targetSec));
            this.dictationEl.play().catch(() => {});
          },
          { once: true }
        );
        return;
      }
      const dur = Number.isFinite(this.dictationEl.duration) ? this.dictationEl.duration : this.durationSec;
      const clamped = Math.max(0, Math.min(dur || 0, targetSec));
      this.dictationEl.currentTime = clamped;
      this.positionSec = clamped;
      this._emit();
    }

    skipDictationBy(assetPath, deltaSec) {
      if (this.activeAsset !== assetPath) {
        this.playDictation(assetPath);
        return;
      }
      this.seekDictationTo(assetPath, (this.dictationEl.currentTime || 0) + deltaSec);
    }

    stopDictation() {
      this.dictationEl.pause();
      this.dictationEl.currentTime = 0;
      this.activeAsset = null;
      this.isPlaying = false;
      this.isPaused = false;
      this.positionSec = 0;
      this.durationSec = 0;
      this._emit();
    }

    playOneShot(assetPath, pauseDictation = true) {
      this._unlockCtx();
      if (pauseDictation && !this.dictationEl.paused) {
        this.dictationEl.pause();
      }
      this.sfxEl.src = `./assets/${assetPath}`;
      this.sfxEl.volume = this.voiceVol;
      this.sfxEl.currentTime = 0;
      this.sfxEl.play().catch(() => {});
    }

    playFoley(assetPath) {
      this.foleyEl.src = `./assets/${assetPath}`;
      this.foleyEl.volume = this.ambientSfxVol;
      this.foleyEl.currentTime = 0;
      this.foleyEl.play().catch(() => {});
    }

    stopAll() {
      this.stopDictation();
      this.sfxEl.pause();
      this.sfxEl.currentTime = 0;
    }

    vibrateBlackout() {
      if (navigator.vibrate) {
        navigator.vibrate([140, 50, 220, 40, 180, 60, 280, 45, 210, 55, 320, 40, 240, 50, 260]);
      }
    }

    vibrateTap(isError = false) {
      if (navigator.vibrate) {
        navigator.vibrate(isError ? [90, 50, 110] : 30);
      }
    }
  }

  window.ShadowAudio = new WebAudioController();
})();
