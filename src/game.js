(function (global) {
  "use strict";

  const RS = (global.RainShepherd = global.RainShepherd || {});

  const SAVE_KEYS = [
    "rs_high_score",
    "rs_best_year",
    "rs_best_season_idx",
    "rs_unlocked_skins",
    "rs_selected_skin",
    "rs_muted",
  ];
  const DIAL_CIRC = 113.1; // 2 * pi * 18

  const SVG = {
    heart: '<svg class="heart-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8 3.7 4.8 7 4.8c1.9 0 3.5 1 5 2.7 1.5-1.7 3.1-2.7 5-2.7 3.3 0 5.4 3.2 4.2 6.5-1.7 4.5-9.2 9.2-9.2 9.2Z" fill="#e5535b"/></svg>',
    soundOn: '<svg class="ui-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
    soundOff: '<svg class="ui-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4V9Z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    lock: '<svg class="lock-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.2" fill="none"/></svg>',
    spring: '<svg class="season-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.4" fill="#f497b6"/><circle cx="16.8" cy="10.5" r="3.4" fill="#f497b6"/><circle cx="14.9" cy="16" r="3.4" fill="#f497b6"/><circle cx="9.1" cy="16" r="3.4" fill="#f497b6"/><circle cx="7.2" cy="10.5" r="3.4" fill="#f497b6"/><circle cx="12" cy="12" r="2.6" fill="#ffd966"/></svg>',
    summer: '<svg class="season-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#f0a22e"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="#f0a22e" stroke-width="2.2" stroke-linecap="round"/></svg>',
    monsoon: '<svg class="season-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 15h10a3.8 3.8 0 0 0 .7-7.5A5.3 5.3 0 0 0 7.7 7 4.2 4.2 0 0 0 7 15Z" fill="#4f88b5"/><path d="M9 17.8l-1 3M13 17.8l-1 3M17 17.8l-1 3" stroke="#3a9ad4" stroke-width="2" stroke-linecap="round"/></svg>',
    autumn: '<svg class="season-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c4.5 2.4 7.5 6.3 7.5 10.2 0 3.2-2.6 5.8-6.3 6.2V21h-2.4v-1.6c-3.7-.4-6.3-3-6.3-6.2C4.5 9.3 7.5 5.4 12 3Z" fill="#d97236"/><path d="M12 7v11M12 11l3-2M12 14l-3-2" stroke="#ffe0b5" stroke-width="1.5" stroke-linecap="round"/></svg>',
  };

  function seasonSvg(id) {
    return SVG[id] || SVG.spring;
  }

  class Game {
    constructor(bridgeData) {
      this.canvas = document.getElementById("gameCanvas");
      this.renderer = new RS.Renderer(this.canvas);
      this.world = new RS.World();
      this.cloud = new RS.Cloud();
      this.particles = new RS.ParticleSystem();

      this.state = "TITLE"; // TITLE | PLAYING | PAUSED | GAMEOVER
      this.time = 0;
      this.lastFrame = 0;
      this.rafId = null;

      this.score = 0;
      this.harvests = 0;
      this.hearts = 5;
      this.maxHearts = 5;
      this.seasonIdx = 0;
      this.seasonTime = 0;
      this.year = 1;
      this.rescueUsed = false;

      this.windBase = 10;
      this.windTarget = 10;
      this.windChangeTimer = 8;
      this.gustTimer = 0;
      this.gustDir = 1;
      this.windVx = 10;

      this.lightningTimer = 14;
      this.telegraphTree = null;
      this.telegraphTimer = 0;
      this.hitstop = 0;
      this.shakeMag = 0;
      this.flashAlpha = 0;
      this.toastTimer = 0;
      this.hintTimer = 0;

      // Input state
      this.mouseRain = false;
      this.keyRain = false;
      this.btnRain = false;
      this.keys = {};
      this.activeDragPointer = null;
      this.rainPointers = new Set();
      this.titleIdleTimer = 0;

      // Bridge flags
      this.bridge = window.bridge || null;
      this.platformPaused = false;
      this.platformAudioEnabled = bridgeData.platformAudioEnabled;
      this.isTouchDevice = bridgeData.isTouchDevice;
      this.language = bridgeData.language || "en";
      this.save = bridgeData.save;
      this.adPendingAction = null;
      this.rewardGrantedInAd = false;

      this.applyAudioState();
      this.bindDom();
      this.bindInputs();
      this.bindBridgeEvents();
      this.applyControlModeUI();
      this.refreshTitleStats();
      this.renderSkinPicker();
      this.updateMuteBtn();
      this.renderer.resize();
      document.body.classList.add("show-cursor");

      // Show Title overlay and render first live frame immediately
      this.el.titleOverlay.classList.remove("hidden");
      this.renderFrame(0.016);

      // Check if an interstitial was already open at launch
      if (this.bridge && this.bridge.advertisement && this.bridge.advertisement.interstitialState === "opened") {
        this.platformPaused = true;
        this.applyAudioState();
      }

      this.lastFrame = performance.now();
      this.loop(this.lastFrame);
    }

    applyAudioState() {
      const shouldMute = this.save.muted || !this.platformAudioEnabled || this.platformPaused;
      RS.audio.setMuted(shouldMute);
    }

    persistSave(patch) {
      if (patch) Object.assign(this.save, patch);
      if (!this.bridge || !this.bridge.storage) return;
      try {
        this.bridge.storage.set(SAVE_KEYS, [
          this.save.highScore,
          this.save.bestYear,
          this.save.bestSeasonIdx,
          JSON.stringify(this.save.unlockedSkins),
          this.save.selectedSkin,
          this.save.muted ? 1 : 0,
        ]).catch(() => {});
      } catch (_e) {}
    }

    sendAnalytics(name, data) {
      try {
        if (this.bridge && this.bridge.analytics && typeof this.bridge.analytics.send === "function") {
          this.bridge.analytics.send(name, data);
        }
      } catch (_e) {}
    }

    sendPlatformMessage(msg, params) {
      try {
        if (this.bridge && this.bridge.platform && typeof this.bridge.platform.sendMessage === "function") {
          if (params !== undefined) this.bridge.platform.sendMessage(msg, params);
          else this.bridge.platform.sendMessage(msg);
        }
      } catch (_e) {}
    }

    getCurrentSkin() {
      return RS.CLOUD_SKINS.find((s) => s.id === this.save.selectedSkin) || RS.CLOUD_SKINS[0];
    }

    bindBridgeEvents() {
      if (!this.bridge) return;
      const ev = this.bridge.EVENT_NAME || {};

      if (this.bridge.platform && ev.PAUSE_STATE_CHANGED) {
        this.bridge.platform.on(ev.PAUSE_STATE_CHANGED, (isPaused) => {
          this.platformPaused = !!isPaused;
          this.mouseRain = false;
          this.keyRain = false;
          this.btnRain = false;
          this.rainPointers.clear();
          this.el.btnRain.classList.remove("active");
          this.applyAudioState();
        });
      }

      if (this.bridge.platform && ev.AUDIO_STATE_CHANGED) {
        this.bridge.platform.on(ev.AUDIO_STATE_CHANGED, (isEnabled) => {
          this.platformAudioEnabled = !!isEnabled;
          this.applyAudioState();
          this.updateMuteBtn();
        });
      }

      if (this.bridge.advertisement && ev.INTERSTITIAL_STATE_CHANGED) {
        this.bridge.advertisement.on(ev.INTERSTITIAL_STATE_CHANGED, (state) => {
          if (state === "closed" || state === "failed") {
            this.platformPaused = false;
            this.applyAudioState();
            const act = this.adPendingAction;
            this.adPendingAction = null;
            if (act) act();
          } else if (state === "opened") {
            this.platformPaused = true;
            this.applyAudioState();
          }
        });
      }

      if (this.bridge.advertisement && ev.REWARDED_STATE_CHANGED) {
        this.bridge.advertisement.on(ev.REWARDED_STATE_CHANGED, (state) => {
          if (state === "opened") {
            this.platformPaused = true;
            this.rewardGrantedInAd = false;
            this.applyAudioState();
          } else if (state === "rewarded") {
            this.rewardGrantedInAd = true;
          } else if (state === "closed" || state === "failed") {
            this.platformPaused = false;
            this.applyAudioState();
            if (state === "closed" && this.rewardGrantedInAd) {
              this.rewardGrantedInAd = false;
              this.applyRescueReward();
            }
          }
        });
      }
    }

    showInterstitialThen(placement, nextFn) {
      const ad = this.bridge && this.bridge.advertisement;
      if (!ad || !ad.isInterstitialSupported || typeof ad.showInterstitial !== "function") {
        nextFn();
        return;
      }
      this.adPendingAction = nextFn;
      try {
        ad.showInterstitial(placement);
      } catch (_e) {
        this.adPendingAction = null;
        nextFn();
      }
    }

    requestRescueAd() {
      const ad = this.bridge && this.bridge.advertisement;
      if (!ad || !ad.isRewardedSupported || this.rescueUsed) return;
      this.rewardGrantedInAd = false;
      try {
        ad.showRewarded("rescue_shower");
      } catch (_e) {}
    }

    applyRescueReward() {
      this.rescueUsed = true;
      this.hearts = Math.min(this.maxHearts, 2);
      // Calm the valley cleanly: douse fires & balance plots into sweet spot
      for (const tr of this.world.trees) {
        tr.fire = 0;
        tr.telegraph = 0;
        tr.spreadTimer = 0;
      }
      for (const p of this.world.plots) {
        p.moisture = 50;
        p.dryTimer = 0;
        p.floodTimer = 0;
      }
      this.telegraphTree = null;
      this.telegraphTimer = 0;
      this.cloud.water = 68;
      this.cloud.staticCharge = 0;
      this.state = "PLAYING";
      document.body.classList.remove("show-cursor");
      this.el.gameOverOverlay.classList.add("hidden");
      this.el.hud.classList.remove("hidden");
      this.updateHeartsUI(true);
      this.showToast("spring", "Rescue Shower!", 2.2);
      RS.audio.playHeroSave();
      this.sendAnalytics("rescue_rewarded", { year: this.year, score: this.score });
      this.lastFrame = performance.now();
    }

    bindDom() {
      this.el = {
        hud: document.getElementById("hud"),
        hearts: document.getElementById("hearts"),
        waterFill: document.getElementById("waterFill"),
        dialProgress: document.getElementById("dialProgress"),
        seasonIcon: document.getElementById("seasonIcon"),
        seasonName: document.getElementById("seasonName"),
        yearLabel: document.getElementById("yearLabel"),
        scoreVal: document.getElementById("scoreVal"),
        comboBadge: document.getElementById("comboBadge"),
        btnMute: document.getElementById("btnMute"),
        btnPause: document.getElementById("btnPause"),
        bannerToast: document.getElementById("bannerToast"),
        bannerIcon: document.getElementById("bannerIcon"),
        bannerText: document.getElementById("bannerText"),
        gustPill: document.getElementById("gustPill"),
        gustArrow: document.getElementById("gustArrow"),
        controlHint: document.getElementById("controlHint"),
        controlHintText: document.getElementById("controlHintText"),
        touchControls: document.getElementById("touchControls"),
        btnRain: document.getElementById("btnRain"),
        titleOverlay: document.getElementById("titleOverlay"),
        titleBest: document.getElementById("titleBest"),
        titleBestSeason: document.getElementById("titleBestSeason"),
        titleControlsHint: document.getElementById("titleControlsHint"),
        skinRow: document.getElementById("skinRow"),
        btnPlay: document.getElementById("btnPlay"),
        pauseOverlay: document.getElementById("pauseOverlay"),
        btnResume: document.getElementById("btnResume"),
        btnRestartPause: document.getElementById("btnRestartPause"),
        btnHomePause: document.getElementById("btnHomePause"),
        gameOverOverlay: document.getElementById("gameOverOverlay"),
        overReason: document.getElementById("overReason"),
        overScore: document.getElementById("overScore"),
        overBest: document.getElementById("overBest"),
        overSeason: document.getElementById("overSeason"),
        overHarvests: document.getElementById("overHarvests"),
        newRecordBadge: document.getElementById("newRecordBadge"),
        unlockBadge: document.getElementById("unlockBadge"),
        btnRescue: document.getElementById("btnRescue"),
        btnPlayAgain: document.getElementById("btnPlayAgain"),
        btnHomeOver: document.getElementById("btnHomeOver"),
      };

      this.el.hearts.innerHTML = "";
      this.heartEls = [];
      for (let i = 0; i < this.maxHearts; i++) {
        const span = document.createElement("span");
        span.className = "heart-icon";
        span.innerHTML = SVG.heart;
        this.el.hearts.appendChild(span);
        this.heartEls.push(span);
      }

      this.el.btnPlay.addEventListener("click", () => {
        RS.audio.init();
        RS.audio.playUiClick();
        this.startGame();
      });

      this.el.btnResume.addEventListener("click", () => {
        RS.audio.playUiClick();
        this.resumeGame();
      });

      this.el.btnRestartPause.addEventListener("click", () => {
        RS.audio.playUiClick();
        this.showInterstitialThen("restart", () => this.startGame());
      });

      this.el.btnHomePause.addEventListener("click", () => {
        RS.audio.playUiClick();
        this.showInterstitialThen("game_over", () => this.goTitle());
      });

      this.el.btnRescue.addEventListener("click", () => {
        RS.audio.init();
        this.requestRescueAd();
      });

      this.el.btnPlayAgain.addEventListener("click", () => {
        RS.audio.init();
        RS.audio.playUiClick();
        this.showInterstitialThen("restart", () => this.startGame());
      });

      this.el.btnHomeOver.addEventListener("click", () => {
        RS.audio.playUiClick();
        this.showInterstitialThen("game_over", () => this.goTitle());
      });

      this.el.btnMute.addEventListener("click", () => {
        RS.audio.init();
        this.toggleMute();
      });

      this.el.btnPause.addEventListener("click", () => {
        if (this.state === "PLAYING") this.pauseGame();
        else if (this.state === "PAUSED") this.resumeGame();
      });
    }

    applyControlModeUI() {
      // Strictly follow bridge.device.type (requirements 1.4.7 & 1.5.4)
      if (this.isTouchDevice) {
        this.el.titleControlsHint.innerHTML = "<span>Drag anywhere to glide &middot; Hold RAIN button to pour</span>";
      } else {
        this.el.touchControls.classList.add("hidden");
        this.el.titleControlsHint.innerHTML = "<span>Move mouse &middot; Hold Click or Space to rain</span>";
      }
    }

    bindInputs() {
      window.addEventListener("resize", () => this.renderer.resize());
      window.addEventListener("orientationchange", () => setTimeout(() => this.renderer.resize(), 120));

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.platformPaused = true;
          this.applyAudioState();
          if (this.state === "PLAYING") this.pauseGame();
        } else {
          this.platformPaused = false;
          this.applyAudioState();
        }
      });

      // Prevent long-press context menu on mobile field (req 1.4.5)
      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

      this.canvas.addEventListener("pointerdown", (e) => {
        RS.audio.init();
        if (this.state !== "PLAYING") return;

        if (e.pointerType === "touch") {
          if (this.activeDragPointer === null) {
            this.activeDragPointer = e.pointerId;
            const wp = this.renderer.screenToWorld(e.clientX, e.clientY);
            this.cloud.targetX = wp.x;
            this.cloud.targetY = RS.clamp(wp.y - 52, 82, 235);
          } else {
            this.rainPointers.add(e.pointerId);
          }
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_e) {}
        } else {
          const wp = this.renderer.screenToWorld(e.clientX, e.clientY);
          this.cloud.targetX = wp.x;
          this.cloud.targetY = RS.clamp(wp.y, 82, 235);
          if (e.button === 0) this.mouseRain = true;
        }
      });

      this.canvas.addEventListener("pointermove", (e) => {
        if (this.state !== "PLAYING") return;
        const wp = this.renderer.screenToWorld(e.clientX, e.clientY);
        if (e.pointerType === "touch") {
          if (e.pointerId === this.activeDragPointer) {
            this.cloud.targetX = wp.x;
            this.cloud.targetY = RS.clamp(wp.y - 52, 82, 235);
          }
        } else {
          this.cloud.targetX = wp.x;
          this.cloud.targetY = RS.clamp(wp.y, 82, 235);
        }
      });

      const endPointer = (e) => {
        if (e.pointerType === "touch") {
          if (e.pointerId === this.activeDragPointer) this.activeDragPointer = null;
          this.rainPointers.delete(e.pointerId);
        } else {
          this.mouseRain = false;
        }
      };

      window.addEventListener("pointerup", endPointer);
      window.addEventListener("pointercancel", endPointer);

      const rainBtnDown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        RS.audio.init();
        this.btnRain = true;
        this.el.btnRain.classList.add("active");
      };
      const rainBtnUp = (e) => {
        e.preventDefault();
        this.btnRain = false;
        this.el.btnRain.classList.remove("active");
      };
      this.el.btnRain.addEventListener("pointerdown", rainBtnDown);
      this.el.btnRain.addEventListener("pointerup", rainBtnUp);
      this.el.btnRain.addEventListener("pointercancel", rainBtnUp);
      this.el.btnRain.addEventListener("pointerleave", rainBtnUp);

      // Keyboard controls (NO Escape key per requirement 1.5.2!)
      window.addEventListener("keydown", (e) => {
        this.keys[e.code] = true;
        if (e.code === "Space" || e.code === "ArrowLeft" || e.code === "ArrowRight" || e.code === "ArrowUp" || e.code === "ArrowDown") {
          e.preventDefault();
        }
        if (e.code === "Space") {
          RS.audio.init();
          if (this.state === "PLAYING") this.keyRain = true;
        }
        if (e.code === "KeyP" && (this.state === "PLAYING" || this.state === "PAUSED")) {
          if (this.state === "PLAYING") this.pauseGame();
          else this.resumeGame();
        }
        if (e.code === "KeyM") {
          RS.audio.init();
          this.toggleMute();
        }
      });

      window.addEventListener("keyup", (e) => {
        this.keys[e.code] = false;
        if (e.code === "Space") this.keyRain = false;
      });
    }

    toggleMute() {
      this.save.muted = !this.save.muted;
      this.applyAudioState();
      this.updateMuteBtn();
      this.persistSave();
    }

    updateMuteBtn() {
      const muted = this.save.muted || !this.platformAudioEnabled;
      this.el.btnMute.innerHTML = muted ? SVG.soundOff : SVG.soundOn;
    }

    showToast(seasonId, text, duration) {
      this.el.bannerIcon.innerHTML = seasonSvg(seasonId);
      this.el.bannerText.textContent = text;
      this.el.bannerToast.classList.remove("hidden");
      this.toastTimer = duration || 2.4;
    }

    seasonLabel(year, idx) {
      return "Y" + year + " " + RS.SEASONS[idx % RS.SEASONS.length].name;
    }

    refreshTitleStats() {
      this.el.titleBest.textContent = this.save.highScore.toLocaleString();
      this.el.titleBestSeason.textContent = this.seasonLabel(this.save.bestYear, this.save.bestSeasonIdx);
    }

    renderSkinPicker() {
      this.el.skinRow.innerHTML = "";
      for (const skin of RS.CLOUD_SKINS) {
        const unlocked = this.save.unlockedSkins.includes(skin.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "skin-chip" + (this.save.selectedSkin === skin.id ? " selected" : "") + (unlocked ? "" : " locked");
        btn.title = unlocked ? skin.name : "Unlock: " + skin.unlockText;
        btn.innerHTML = '<span class="skin-dot" style="background:' + skin.dot + '"></span><span>' + (unlocked ? skin.name : SVG.lock + " " + skin.unlockText) + "</span>";
        if (unlocked) {
          btn.addEventListener("click", () => {
            RS.audio.init();
            RS.audio.playUiClick();
            this.persistSave({ selectedSkin: skin.id });
            this.renderSkinPicker();
          });
        }
        this.el.skinRow.appendChild(btn);
      }
    }

    startGame() {
      this.world.reset();
      this.cloud.reset();
      this.particles.clearDynamic();
      this.score = 0;
      this.harvests = 0;
      this.hearts = this.maxHearts;
      this.seasonIdx = 0;
      this.seasonTime = 0;
      this.year = 1;
      this.rescueUsed = false;
      this.windBase = 10;
      this.windTarget = 12;
      this.windVx = 10;
      this.gustTimer = 0;
      this.lightningTimer = 15;
      this.telegraphTree = null;
      this.telegraphTimer = 0;
      this.hitstop = 0;
      this.shakeMag = 0;
      this.flashAlpha = 0;
      this.mouseRain = false;
      this.keyRain = false;
      this.btnRain = false;
      this.rainPointers.clear();
      this.activeDragPointer = null;
      this.el.btnRain.classList.remove("active");

      this.state = "PLAYING";
      document.body.classList.remove("show-cursor");
      this.el.titleOverlay.classList.add("hidden");
      this.el.pauseOverlay.classList.add("hidden");
      this.el.gameOverOverlay.classList.add("hidden");
      this.el.hud.classList.remove("hidden");

      if (this.isTouchDevice) {
        this.el.touchControls.classList.remove("hidden");
        this.el.controlHintText.textContent = "Drag anywhere to glide \u00b7 Hold RAIN button";
      } else {
        this.el.touchControls.classList.add("hidden");
        this.el.controlHintText.textContent = "Move mouse \u00b7 Hold Click or Space to rain \u00b7 Refill at river";
      }
      this.el.controlHint.classList.remove("hidden");
      this.hintTimer = 6.5;

      this.updateHeartsUI(false);
      this.updateHud();
      this.showToast("spring", "Year 1 \u00b7 Spring", 2.2);
      RS.audio.playSeasonChange();
      this.sendPlatformMessage("level_started", { world: "valley", level: "1" });
      this.sendAnalytics("run_started", { skin: this.save.selectedSkin });
    }

    pauseGame() {
      this.state = "PAUSED";
      this.mouseRain = false;
      this.keyRain = false;
      this.btnRain = false;
      this.el.btnRain.classList.remove("active");
      this.el.touchControls.classList.add("hidden");
      document.body.classList.add("show-cursor");
      this.el.pauseOverlay.classList.remove("hidden");
      this.sendPlatformMessage("level_paused");
    }

    resumeGame() {
      this.state = "PLAYING";
      document.body.classList.remove("show-cursor");
      this.el.pauseOverlay.classList.add("hidden");
      if (this.isTouchDevice) this.el.touchControls.classList.remove("hidden");
      this.lastFrame = performance.now();
      this.sendPlatformMessage("level_resumed");
    }

    goTitle() {
      this.state = "TITLE";
      this.mouseRain = false;
      this.keyRain = false;
      this.btnRain = false;
      this.world.reset();
      this.cloud.reset();
      this.particles.clearDynamic();
      document.body.classList.add("show-cursor");
      this.el.hud.classList.add("hidden");
      this.el.touchControls.classList.add("hidden");
      this.el.pauseOverlay.classList.add("hidden");
      this.el.gameOverOverlay.classList.add("hidden");
      this.el.gustPill.classList.add("hidden");
      this.el.controlHint.classList.add("hidden");
      this.el.titleOverlay.classList.remove("hidden");
      this.refreshTitleStats();
      this.renderSkinPicker();
    }

    endGame(reason) {
      this.state = "GAMEOVER";
      this.mouseRain = false;
      this.keyRain = false;
      this.btnRain = false;
      this.el.btnRain.classList.remove("active");
      this.el.touchControls.classList.add("hidden");
      document.body.classList.add("show-cursor");

      const reasonMap = {
        drought: "The valley ran dry",
        flood: "The valley flooded over",
        fire: "Lightning scorched the grove",
      };
      this.el.overReason.textContent = reasonMap[reason] || "The valley rested";

      const isRecord = this.score > this.save.highScore;
      let dirty = false;
      if (isRecord) {
        this.save.highScore = this.score;
        dirty = true;
      }

      const curTotal = (this.year - 1) * 4 + this.seasonIdx;
      const bestTotal = (this.save.bestYear - 1) * 4 + this.save.bestSeasonIdx;
      if (curTotal > bestTotal) {
        this.save.bestYear = this.year;
        this.save.bestSeasonIdx = this.seasonIdx;
        dirty = true;
      }

      const newlyUnlocked = this.checkUnlocks();
      if (dirty || newlyUnlocked.length > 0) this.persistSave();

      this.el.overScore.textContent = this.score.toLocaleString();
      this.el.overBest.textContent = this.save.highScore.toLocaleString();
      this.el.overSeason.textContent = this.seasonLabel(this.year, this.seasonIdx);
      this.el.overHarvests.textContent = String(this.harvests);
      this.el.newRecordBadge.classList.toggle("hidden", !isRecord);

      if (newlyUnlocked.length > 0) {
        this.el.unlockBadge.textContent = "Unlocked: " + newlyUnlocked.join(", ");
        this.el.unlockBadge.classList.remove("hidden");
      } else {
        this.el.unlockBadge.classList.add("hidden");
      }

      // Show opt-in Rescue rewarded ad button ONLY when supported and once per run
      const canRescue = !!(
        this.bridge &&
        this.bridge.advertisement &&
        this.bridge.advertisement.isRewardedSupported &&
        !this.rescueUsed
      );
      this.el.btnRescue.classList.toggle("hidden", !canRescue);

      this.el.gameOverOverlay.classList.remove("hidden");
      this.sendPlatformMessage("level_failed", { world: "valley", level: String(this.year) });
      this.sendAnalytics("run_ended", {
        score: this.score,
        year: this.year,
        season: RS.SEASONS[this.seasonIdx].id,
        harvests: this.harvests,
        reason,
      });
    }

    checkUnlocks() {
      const gained = [];
      const tryUnlock = (id, cond) => {
        if (cond && !this.save.unlockedSkins.includes(id)) {
          this.save.unlockedSkins.push(id);
          const skin = RS.CLOUD_SKINS.find((s) => s.id === id);
          if (skin) gained.push(skin.name);
        }
      };
      tryUnlock("blossom", this.score >= 800);
      tryUnlock("nimbus", this.year >= 2 || this.seasonIdx >= 3);
      tryUnlock("lantern", this.year >= 2);
      return gained;
    }

    updateHeartsUI(animate) {
      this.heartEls.forEach((el, idx) => {
        const lost = idx >= this.hearts;
        el.classList.toggle("lost", lost);
        if (animate && idx === this.hearts) {
          el.classList.remove("pulse");
          void el.offsetWidth;
          el.classList.add("pulse");
        }
      });
    }

    updateHud() {
      const s = RS.SEASONS[this.seasonIdx];
      if (this.lastSeasonIconId !== s.id) {
        this.lastSeasonIconId = s.id;
        this.el.seasonIcon.innerHTML = seasonSvg(s.id);
      }
      this.el.seasonName.textContent = s.name;
      this.el.yearLabel.textContent = "Year " + this.year;
      this.el.scoreVal.textContent = this.score.toLocaleString();

      const progress = RS.clamp(this.seasonTime / s.duration, 0, 1);
      this.el.dialProgress.style.stroke = s.dialColor;
      this.el.dialProgress.style.strokeDashoffset = String(DIAL_CIRC * (1 - progress));

      if (this.world.combo > 1) {
        this.el.comboBadge.textContent = "x" + this.world.combo;
        this.el.comboBadge.classList.remove("hidden");
      } else {
        this.el.comboBadge.classList.add("hidden");
      }

      const wf = Math.round(this.cloud.water);
      this.el.waterFill.style.width = wf + "%";
      this.el.waterFill.classList.toggle("low", wf < 24);
      this.el.waterFill.classList.toggle("overcharge", s.autoFillRate > 0 && wf > 82);
    }

    getBlendedSeason() {
      const cur = RS.SEASONS[this.seasonIdx];
      const next = RS.SEASONS[(this.seasonIdx + 1) % RS.SEASONS.length];
      const blendWindow = 10;
      const remain = cur.duration - this.seasonTime;
      if (remain < blendWindow) {
        return RS.blendSeasons(cur, next, 1 - remain / blendWindow);
      }
      return RS.blendSeasons(cur, next, 0);
    }

    triggerLightningStrike(tree, originX, originY) {
      if (!tree) return;
      if (this.world.igniteTree(tree, this.particles, originX, originY)) {
        this.hitstop = 0.045;
        this.shakeMag = 7.5;
        this.flashAlpha = 0.26;
        this.cloud.setMood("zap", 0.9);
        RS.audio.playThunder();
      }
    }

    updatePlaying(dt) {
      const kbSpeed = 360;
      if (this.keys.ArrowLeft || this.keys.KeyA) this.cloud.targetX -= kbSpeed * dt;
      if (this.keys.ArrowRight || this.keys.KeyD) this.cloud.targetX += kbSpeed * dt;
      if (this.keys.ArrowUp || this.keys.KeyW) this.cloud.targetY -= kbSpeed * 0.65 * dt;
      if (this.keys.ArrowDown || this.keys.KeyS) this.cloud.targetY += kbSpeed * 0.65 * dt;

      const curSeason = RS.SEASONS[this.seasonIdx];
      this.seasonTime += dt;
      if (this.seasonTime >= curSeason.duration) {
        this.seasonTime = 0;
        this.seasonIdx = (this.seasonIdx + 1) % RS.SEASONS.length;
        if (this.seasonIdx === 0) this.year++;
        const nextS = RS.SEASONS[this.seasonIdx];
        const bonus = 120 * this.year;
        this.score += bonus;
        this.particles.spawnText(500, 210, nextS.name + "  +" + bonus, "#fff7d1", 1.25);
        this.showToast(nextS.id, "Year " + this.year + " \u00b7 " + nextS.name, 2.5);
        RS.audio.playSeasonChange();
        const gained = this.checkUnlocks();
        if (gained.length > 0) this.persistSave();
        this.sendAnalytics("season_reached", { year: this.year, season: nextS.id, score: this.score });
      }

      const season = this.getBlendedSeason();

      this.windChangeTimer -= dt;
      if (this.windChangeTimer <= 0) {
        this.windChangeTimer = 8 + Math.random() * 7;
        const maxW = season.windMax * (1 + (this.year - 1) * 0.08);
        this.windTarget = (Math.random() * 2 - 1) * maxW;
        if (this.gustTimer <= 0 && Math.random() < season.gustChance * 5) {
          this.gustTimer = 4.2 + Math.random() * 2;
          this.gustDir = Math.random() > 0.5 ? 1 : -1;
          this.el.gustArrow.textContent = this.gustDir > 0 ? "\u2192" : "\u2190";
          this.el.gustPill.classList.remove("hidden");
        }
      }

      this.windBase = RS.lerp(this.windBase, this.windTarget, dt * 0.65);
      let gustAdd = 0;
      if (this.gustTimer > 0) {
        this.gustTimer -= dt;
        gustAdd = this.gustDir * 36 * Math.sin(Math.min(1, this.gustTimer / 4.2) * Math.PI);
        if (this.gustTimer <= 0) this.el.gustPill.classList.add("hidden");
      }
      this.windVx = this.windBase + gustAdd;

      const yearFreq = Math.max(0.58, 1 - (this.year - 1) * 0.09);
      if (this.telegraphTree) {
        this.telegraphTimer += dt;
        this.telegraphTree.telegraph = Math.min(1, this.telegraphTimer / 1.15);
        if (this.telegraphTimer >= 1.15) {
          const target = this.telegraphTree;
          this.telegraphTree = null;
          this.telegraphTimer = 0;
          this.triggerLightningStrike(target);
        }
      } else {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          const range = curSeason.lightningInterval;
          this.lightningTimer = (range[0] + Math.random() * (range[1] - range[0])) * yearFreq;
          const candidates = this.world.trees.filter((t) => t.fire <= 0 && t.regrow >= 0.7);
          if (candidates.length > 0) {
            this.telegraphTree = candidates[Math.floor(Math.random() * candidates.length)];
            this.telegraphTimer = 0;
          }
        }
      }

      const rainInput = this.mouseRain || this.keyRain || this.btnRain || this.rainPointers.size > 0;

      this.cloud.update(
        dt,
        this.windVx,
        season,
        this.world.pondRange,
        rainInput,
        this.particles,
        (zx, zy) => {
          let nearest = this.world.trees[0];
          let bestDist = 9999;
          for (const tr of this.world.trees) {
            const d = Math.abs(tr.x - zx);
            if (d < bestDist && tr.fire <= 0 && tr.regrow >= 0.7) {
              bestDist = d;
              nearest = tr;
            }
          }
          if (nearest && bestDist < 190) {
            this.triggerLightningStrike(nearest, zx, zy);
          } else {
            this.world.spawnBolt(zx, zy, zx + this.windVx * 0.4, RS.GROUND_Y);
            this.shakeMag = 5.5;
            this.flashAlpha = 0.2;
            RS.audio.playThunder();
          }
        },
        false
      );

      const audioState = {
        surface: this.cloud.refilling ? "refill" : null,
        sizzle: false,
        onTreeSaved: (tr) => {
          const pts = 150 * this.world.combo;
          this.score += pts;
          this.cloud.setMood("happy", 1.2);
          for (const v of this.world.villagers) v.hop = 0.55;
          this.particles.spawnText(tr.x, RS.GROUND_Y - tr.h - 14, "SAVED +" + pts, "#a8ffba", 1.15);
          RS.audio.playHeroSave();
          this.sendAnalytics("tree_saved", { year: this.year, combo: this.world.combo });
        },
      };

      this.particles.update(dt, this.windVx, season, (drop) => {
        for (const v of this.world.villagers) {
          if (Math.abs(drop.x - v.x) < 28 && drop.y > RS.GROUND_Y - 58) v.underRain = true;
        }
        return this.world.handleRainDrop(drop, this.particles, audioState, false);
      });

      this.world.update(
        dt,
        this.windVx,
        season,
        this.year,
        this.particles,
        {
          onSprout: () => RS.audio.playSprout(),
          onHarvest: (plot) => {
            this.harvests++;
            const pts = 100 * this.world.combo;
            this.score += pts;
            this.cloud.setMood("happy", 0.9);
            this.particles.spawnText(
              plot.x + plot.w * 0.5,
              RS.GROUND_Y - 46,
              "+" + pts,
              this.world.combo > 1 ? "#ffe06e" : "#fffaf0",
              this.world.combo > 1 ? 1.18 : 1
            );
            RS.audio.playHarvest(this.world.combo);
          },
          onHeartLoss: (reason, x, y) => {
            this.hearts = Math.max(0, this.hearts - 1);
            this.shakeMag = 9;
            this.flashAlpha = 0.14;
            this.particles.spawnText(x, y, "-1", "#ff9d92", 1.3);
            this.updateHeartsUI(true);
            RS.audio.playHeartLoss();
            if (this.hearts <= 0) this.endGame(reason);
          },
        },
        false
      );

      const staticWarn = Math.max(this.cloud.staticCharge * 0.7, this.telegraphTree ? this.telegraphTimer / 1.15 : 0);
      RS.audio.updateBeds({
        rainLevel: this.cloud.raining ? 1 : 0,
        ambientRain: season.ambientRainRate > 0 ? 1 : 0,
        surface: audioState.surface || "soil",
        sizzle: audioState.sizzle,
        windStrength: Math.abs(this.windVx),
        staticWarn,
        paused: this.platformPaused,
      });

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.el.bannerToast.classList.add("hidden");
      }
      if (this.hintTimer > 0) {
        this.hintTimer -= dt;
        if (this.hintTimer <= 0) this.el.controlHint.classList.add("hidden");
      }

      this.updateHud();
    }

    updateTitle(dt) {
      this.titleIdleTimer += dt;
      this.cloud.targetX = 500 + Math.sin(this.titleIdleTimer * 0.42) * 260;
      this.cloud.targetY = 160 + Math.sin(this.titleIdleTimer * 0.7) * 18;
      this.windVx = Math.sin(this.titleIdleTimer * 0.35) * 16;

      const season = RS.SEASONS[0];
      const gentleRain = Math.sin(this.titleIdleTimer * 0.55) > -0.15;
      this.cloud.update(dt, this.windVx, season, this.world.pondRange, gentleRain, this.particles, null, true);

      this.particles.update(dt, this.windVx, season, (drop) => {
        for (const v of this.world.villagers) {
          if (Math.abs(drop.x - v.x) < 28 && drop.y > RS.GROUND_Y - 58) v.underRain = true;
        }
        return this.world.handleRainDrop(drop, this.particles, { surface: null, sizzle: false }, true);
      });

      this.world.update(dt, this.windVx, season, 1, this.particles, {}, true);
      RS.audio.updateBeds({ rainLevel: 0, ambientRain: 0, windStrength: 0, staticWarn: 0, paused: true });
    }

    renderFrame(dt) {
      this.shakeMag = Math.max(0, this.shakeMag - dt * 24);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.15);

      const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
      const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
      const season = this.state === "TITLE" ? RS.SEASONS[0] : this.getBlendedSeason();

      this.renderer.render({
        time: this.time,
        season,
        world: this.world,
        cloud: this.cloud,
        particles: this.particles,
        skin: this.getCurrentSkin(),
        windVx: this.windVx,
        shakeX,
        shakeY,
        flashAlpha: this.flashAlpha,
      });
    }

    loop(now) {
      const rawDt = (now - this.lastFrame) / 1000;
      this.lastFrame = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      if (!this.platformPaused) {
        if (this.state === "PLAYING") {
          if (this.hitstop > 0) this.hitstop -= dt;
          else {
            this.time += dt;
            this.updatePlaying(dt);
          }
        } else if (this.state === "TITLE") {
          this.time += dt;
          this.updateTitle(dt);
        } else {
          RS.audio.updateBeds({ rainLevel: 0, ambientRain: 0, windStrength: 0, staticWarn: 0, paused: true });
        }
      } else {
        RS.audio.updateBeds({ rainLevel: 0, ambientRain: 0, windStrength: 0, staticWarn: 0, paused: true });
      }

      this.renderFrame(dt);
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
  }

  RS.bootGame = function (setProgress) {
    const bridge = window.bridge || null;
    const defaults = {
      highScore: 0,
      bestYear: 1,
      bestSeasonIdx: 0,
      unlockedSkins: ["cumulus"],
      selectedSkin: "cumulus",
      muted: false,
    };

    const lang = (bridge && bridge.platform && bridge.platform.language) ? String(bridge.platform.language).slice(0, 2) : "en";
    const devType = (bridge && bridge.device && bridge.device.type) ? String(bridge.device.type).toLowerCase() : "desktop";
    const isTouchDevice = devType === "mobile" || devType === "tablet";
    const platformAudioEnabled = (bridge && bridge.platform && typeof bridge.platform.isAudioEnabled === "boolean")
      ? bridge.platform.isAudioEnabled
      : true;

    const loadPromise = (bridge && bridge.storage && typeof bridge.storage.get === "function")
      ? bridge.storage.get(SAVE_KEYS).catch(() => null)
      : Promise.resolve(null);

    return loadPromise.then((data) => {
      const save = Object.assign({}, defaults);
      if (Array.isArray(data)) {
        if (typeof data[0] === "number" && !Number.isNaN(data[0])) save.highScore = data[0];
        if (typeof data[1] === "number" && data[1] >= 1) save.bestYear = data[1];
        if (typeof data[2] === "number" && data[2] >= 0) save.bestSeasonIdx = data[2];
        if (typeof data[3] === "string") {
          try {
            const arr = JSON.parse(data[3]);
            if (Array.isArray(arr) && arr.length > 0) save.unlockedSkins = arr;
          } catch (_e) {}
        }
        if (typeof data[4] === "string" && data[4].length > 0) save.selectedSkin = data[4];
        if (data[5] === 1 || data[5] === true) save.muted = true;
      }

      if (setProgress) setProgress(95);
      RS.game = new Game({ save, language: lang, isTouchDevice, platformAudioEnabled });
      if (setProgress) setProgress(100);

      // Signal platform ONLY after first live playable frame is rendered
      try {
        if (bridge && bridge.platform && typeof bridge.platform.sendMessage === "function") {
          bridge.platform.sendMessage("game_ready");
        }
      } catch (_e) {}
    });
  };
})(window);
