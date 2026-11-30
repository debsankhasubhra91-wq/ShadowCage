// Reliable Native HTML5 Audio Controller for Shadow Cage (Mobile + Desktop)
(function () {
  class WebAudioController {
    constructor() {
      this.dictationEl = new Audio();
      this.dictationEl.preload = "auto";
      this.sfxEl = new Audio();
      this.sfxEl.preload = "auto";
      this.foleyEl = new Audio();
      this.foleyEl.preload = "auto";
      this.ambientEl = new Audio("./audio_1/ambient_loop.wav");
      this.ambientEl.preload = "auto";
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
      this._unlocked = false;

      this._bindDictationEvents();
      this._bindGlobalUnlock();
    }

    _bindGlobalUnlock() {
      const unlock = () => {
        if (this._unlocked) return;
        this._unlocked = true;
        // Silently prime channels inside direct user gesture so delayed playback works on mobile
        [this.dictationEl, this.sfxEl, this.foleyEl].forEach((el) => {
          try {
            if (!el.src) el.muted = true;
          } catch (_) {}
        });
      };
      window.addEventListener("pointerdown", unlock, { passive: true, once: true });
      window.addEventListener("keydown", unlock, { passive: true, once: true });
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
      this.dictationEl.addEventListener("playing", () => {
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

    _safePlay(el, onBlocked) {
      el.muted = false;
      const p = el.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (onBlocked) onBlocked();
        });
      }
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
        this._safePlay(this.ambientEl);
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
      const src = `./${assetPath}`;
      this.activeAsset = assetPath;
      this.dictationEl.pause();
      this.dictationEl.src = src;
      this.dictationEl.load();
      this.dictationEl.volume = this.voiceVol;
      this.positionSec = 0;
      this.durationSec = 0;
      this._safePlay(this.dictationEl, () => {
        this.isPlaying = false;
        this.isPaused = false;
        this._emit();
      });
      this._emit();
    }

    toggleDictation(assetPath) {
      if (this.activeAsset === assetPath && this.dictationEl.src) {
        if (!this.dictationEl.paused && !this.dictationEl.ended) {
          this.dictationEl.pause();
        } else {
          if (this.dictationEl.ended) this.dictationEl.currentTime = 0;
          this._safePlay(this.dictationEl, () => {
            this.isPlaying = false;
            this._emit();
          });
        }
      } else {
        this.playDictation(assetPath);
      }
    }

    seekDictationTo(assetPath, targetSec) {
      if (this.activeAsset !== assetPath) {
        this.activeAsset = assetPath;
        this.dictationEl.src = `./${assetPath}`;
        this.dictationEl.load();
        this.dictationEl.volume = this.voiceVol;
        this.dictationEl.addEventListener(
          "loadedmetadata",
          () => {
            const dur = Number.isFinite(this.dictationEl.duration) ? this.dictationEl.duration : 0;
            this.dictationEl.currentTime = Math.max(0, Math.min(dur, targetSec));
            this._safePlay(this.dictationEl);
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
      try {
        this.dictationEl.currentTime = 0;
      } catch (_) {}
      this.activeAsset = null;
      this.isPlaying = false;
      this.isPaused = false;
      this.positionSec = 0;
      this.durationSec = 0;
      this._emit();
    }

    playOneShot(assetPath, pauseDictation = true) {
      if (pauseDictation && !this.dictationEl.paused) {
        this.dictationEl.pause();
      }
      this.sfxEl.pause();
      this.sfxEl.src = `./${assetPath}`;
      this.sfxEl.load();
      this.sfxEl.volume = this.voiceVol;
      this._safePlay(this.sfxEl);
    }

    playFoley(assetPath) {
      this.foleyEl.pause();
      this.foleyEl.src = `./${assetPath}`;
      this.foleyEl.load();
      this.foleyEl.volume = this.ambientSfxVol;
      this._safePlay(this.foleyEl);
    }

    stopAll() {
      this.stopDictation();
      this.sfxEl.pause();
      try {
        this.sfxEl.currentTime = 0;
      } catch (_) {}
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
