(function (global) {
  "use strict";

  const RS = (global.RainShepherd = global.RainShepherd || {});

  // Pentatonic C-major warm kalimba scale
  const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

  class AsmrAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.rainGain = null;
      this.rainFilter = null;
      this.sizzleGain = null;
      this.windGain = null;
      this.windFilter = null;
      this.staticGain = null;
      this.staticOsc = null;
      this.muted = false;
      this.ready = false;
      this.lastPlink = 0;
    }

    init() {
      if (this.ready) {
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;

      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        this.master.connect(this.ctx.destination);

        // 2-second pink noise buffer (warm rain / wind / steam / thunder)
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
          b6 = white * 0.115926;
        }
        this.noiseBuffer = buf;

        // Rain bed
        const rainSrc = this.ctx.createBufferSource();
        rainSrc.buffer = buf;
        rainSrc.loop = true;
        this.rainFilter = this.ctx.createBiquadFilter();
        this.rainFilter.type = "bandpass";
        this.rainFilter.frequency.value = 1400;
        this.rainFilter.Q.value = 0.55;
        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0;
        rainSrc.connect(this.rainFilter);
        this.rainFilter.connect(this.rainGain);
        this.rainGain.connect(this.master);
        rainSrc.start();

        // Steam sizzle bed (when rain extinguishes fire)
        const sizzleSrc = this.ctx.createBufferSource();
        sizzleSrc.buffer = buf;
        sizzleSrc.loop = true;
        const sizzleFilter = this.ctx.createBiquadFilter();
        sizzleFilter.type = "highpass";
        sizzleFilter.frequency.value = 2600;
        this.sizzleGain = this.ctx.createGain();
        this.sizzleGain.gain.value = 0;
        sizzleSrc.connect(sizzleFilter);
        sizzleFilter.connect(this.sizzleGain);
        this.sizzleGain.connect(this.master);
        sizzleSrc.start();

        // Soft breeze bed
        const windSrc = this.ctx.createBufferSource();
        windSrc.buffer = buf;
        windSrc.loop = true;
        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = "bandpass";
        this.windFilter.frequency.value = 380;
        this.windFilter.Q.value = 1.4;
        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0.03;
        windSrc.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.master);
        windSrc.start();

        // Subtle electric hum for lightning warning / static
        this.staticOsc = this.ctx.createOscillator();
        this.staticOsc.type = "sawtooth";
        this.staticOsc.frequency.value = 120;
        const staticFilt = this.ctx.createBiquadFilter();
        staticFilt.type = "bandpass";
        staticFilt.frequency.value = 920;
        staticFilt.Q.value = 2.5;
        this.staticGain = this.ctx.createGain();
        this.staticGain.gain.value = 0;
        this.staticOsc.connect(staticFilt);
        staticFilt.connect(this.staticGain);
        this.staticGain.connect(this.master);
        this.staticOsc.start();

        this.ready = true;
      } catch (_e) {
        this.ready = false;
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
      }
    }

    updateBeds({ rainLevel, ambientRain, surface, sizzle, windStrength, staticWarn, paused }) {
      if (!this.ready || !this.ctx) return;
      const t = this.ctx.currentTime;
      if (paused) {
        this.rainGain.gain.setTargetAtTime(0, t, 0.08);
        this.sizzleGain.gain.setTargetAtTime(0, t, 0.08);
        this.windGain.gain.setTargetAtTime(0, t, 0.12);
        this.staticGain.gain.setTargetAtTime(0, t, 0.06);
        return;
      }

      const targetRain = Math.min(0.46, rainLevel * 0.34 + ambientRain * 0.11);
      this.rainGain.gain.setTargetAtTime(targetRain, t, 0.06);

      // Subtle texture shift depending on what rain lands on
      let freq = 1350;
      if (surface === "roof") freq = 2150;
      else if (surface === "pond") freq = 1050;
      else if (surface === "fire") freq = 1850;
      this.rainFilter.frequency.setTargetAtTime(freq, t, 0.08);

      this.sizzleGain.gain.setTargetAtTime(sizzle ? 0.32 : 0, t, 0.05);

      const w = RS.clamp(windStrength / 60, 0, 1);
      this.windGain.gain.setTargetAtTime(0.03 + w * 0.19, t, 0.18);
      this.windFilter.frequency.setTargetAtTime(300 + w * 460, t, 0.22);

      this.staticGain.gain.setTargetAtTime(RS.clamp(staticWarn, 0, 1) * 0.045, t, 0.05);
      this.staticOsc.frequency.setTargetAtTime(110 + staticWarn * 160, t, 0.05);

      // Gentle soft water plink while refilling at pond
      if (surface === "refill" && t - this.lastPlink > 0.19) {
        this.lastPlink = t;
        this._tone(480 + Math.random() * 240, 0.08, 0.035, "sine", 780);
      }
    }

    _tone(freq, dur, vol, type, glideTo) {
      if (!this.ready || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t);
      if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    playSprout() {
      const f = SCALE[Math.floor(Math.random() * 4)];
      this._tone(f, 0.22, 0.06, "triangle", f * 1.06);
    }

    playHarvest(combo) {
      const base = Math.min(SCALE.length - 3, Math.max(0, combo - 1));
      const notes = [SCALE[base], SCALE[base + 1], SCALE[base + 2]];
      notes.forEach((f, idx) => {
        setTimeout(() => {
          this._tone(f, 0.36, 0.11, "sine");
          this._tone(f * 2, 0.22, 0.03, "triangle");
        }, idx * 58);
      });
    }

    playHeroSave() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        setTimeout(() => this._tone(f, 0.42, 0.1, "sine"), idx * 65);
      });
    }

    playSeasonChange() {
      [329.63, 392.0, 493.88, 659.25].forEach((f, idx) => {
        setTimeout(() => this._tone(f, 0.75, 0.075, "sine"), idx * 120);
      });
    }

    playHeartLoss() {
      this._tone(210, 0.32, 0.14, "triangle", 118);
      setTimeout(() => this._tone(160, 0.36, 0.11, "sine", 95), 90);
    }

    playThunder() {
      if (!this.ready || this.muted || !this.ctx || !this.noiseBuffer) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(1600, t);
      filt.frequency.exponentialRampToValueAtTime(140, t + 1.35);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.55, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.master);
      src.start(t);
      src.stop(t + 1.65);

      // Soft high crack snap
      this._tone(680, 0.09, 0.12, "sawtooth", 140);
    }

    playUiClick() {
      this._tone(587.33, 0.1, 0.06, "sine", 680);
    }
  }

  RS.audio = new AsmrAudio();
})(window);
