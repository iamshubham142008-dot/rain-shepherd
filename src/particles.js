(function (global) {
  "use strict";

  const RS = (global.RainShepherd = global.RainShepherd || {});

  class ParticleSystem {
    constructor() {
      this.rain = [];
      this.ambientRain = [];
      this.particles = [];
      this.ripples = [];
      this.ambientPetals = [];
      this.texts = [];
      this.birds = [];
      this.initAmbient();
    }

    initAmbient() {
      this.ambientPetals = [];
      for (let i = 0; i < 20; i++) {
        this.ambientPetals.push({
          x: Math.random() * RS.WORLD_W,
          y: Math.random() * (RS.GROUND_Y - 10),
          vx: 8 + Math.random() * 14,
          vy: 14 + Math.random() * 16,
          size: 3 + Math.random() * 3.5,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
        });
      }

      this.birds = [];
      for (let i = 0; i < 4; i++) {
        this.birds.push({
          x: Math.random() * RS.WORLD_W,
          y: 55 + Math.random() * 120,
          speed: 22 + Math.random() * 20,
          flap: Math.random() * Math.PI * 2,
          scale: 0.75 + Math.random() * 0.4,
        });
      }
    }

    clearDynamic() {
      this.rain = [];
      this.ambientRain = [];
      this.particles = [];
      this.ripples = [];
      this.texts = [];
    }

    spawnRainDrop(x, y, vx, vy, len, isHeavy) {
      if (this.rain.length > 260) return;
      this.rain.push({
        x, y, vx, vy,
        len: len || (12 + Math.random() * 7),
        alpha: isHeavy ? 0.78 : 0.62,
      });
    }

    spawnAmbientDrop(windVx) {
      if (this.ambientRain.length > 95) return;
      this.ambientRain.push({
        x: Math.random() * (RS.WORLD_W + 240) - 120,
        y: -20 - Math.random() * 40,
        vx: windVx * 1.45,
        vy: 360 + Math.random() * 80,
        len: 10 + Math.random() * 7,
      });
    }

    spawnSplash(x, y, color, count) {
      const n = count || 2;
      for (let i = 0; i < n; i++) {
        if (this.particles.length > 320) break;
        const angle = -Math.PI * (0.2 + Math.random() * 0.6);
        const speed = 35 + Math.random() * 55;
        this.particles.push({
          type: "splash",
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.16,
          size: 1.8 + Math.random() * 1.8,
          color: color || "rgba(182,232,250,0.85)",
          gravity: 280,
        });
      }
    }

    spawnRipple(x, y, maxR, color) {
      if (this.ripples.length > 40) return;
      this.ripples.push({
        x, y,
        r: 2,
        maxR: maxR || (10 + Math.random() * 7),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.2,
        color: color || "rgba(220,248,255,0.6)",
      });
    }

    spawnSteam(x, y, windVx) {
      if (this.particles.length > 340) return;
      this.particles.push({
        type: "steam",
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 14,
        vx: windVx * 0.45 + (Math.random() - 0.5) * 18,
        vy: -(48 + Math.random() * 44),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
        size: 8 + Math.random() * 9,
        color: "rgba(255,255,255,0.72)",
        gravity: -20,
      });
    }

    spawnEmber(x, y, windVx) {
      if (this.particles.length > 340) return;
      this.particles.push({
        type: "ember",
        x: x + (Math.random() - 0.5) * 20,
        y: y - Math.random() * 20,
        vx: windVx * 0.9 + (Math.random() - 0.5) * 22,
        vy: -(60 + Math.random() * 55),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        size: 2.2 + Math.random() * 2.5,
        color: Math.random() > 0.4 ? "#ff9f2e" : "#ffe26a",
        gravity: -15,
      });
    }

    spawnSiphonMist(x, y, targetX, targetY) {
      if (this.particles.length > 320) return;
      this.particles.push({
        type: "mist",
        x, y,
        tx: targetX + (Math.random() - 0.5) * 44,
        ty: targetY + 12,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        size: 3 + Math.random() * 3,
        color: "rgba(186,238,255,0.78)",
      });
    }

    spawnBurst(x, y, colors, count) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length > 360) break;
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 95;
        this.particles.push({
          type: "pollen",
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 42,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.5,
          size: 3 + Math.random() * 3,
          color: colors[i % colors.length],
          gravity: 110,
        });
      }
    }

    spawnDust(x, y, windVx) {
      if (this.particles.length > 320) return;
      this.particles.push({
        type: "dust",
        x: x + (Math.random() - 0.5) * 44,
        y: y - 2,
        vx: windVx * 0.6 + (Math.random() - 0.5) * 14,
        vy: -(12 + Math.random() * 14),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        size: 3 + Math.random() * 3.5,
        color: "rgba(218,186,136,0.55)",
        gravity: -4,
      });
    }

    spawnText(x, y, text, color, scale) {
      this.texts.push({
        x, y,
        text,
        color: color || "#fff8dc",
        scale: scale || 1,
        life: 0,
        maxLife: 1.15,
      });
    }

    update(dt, windVx, season, onRainHit) {
      // Ambient monsoon rain
      if (season.ambientRainRate > 0 && Math.random() < season.ambientRainRate * dt * 20) {
        this.spawnAmbientDrop(windVx);
      }

      for (let i = this.ambientRain.length - 1; i >= 0; i--) {
        const d = this.ambientRain[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > RS.GROUND_Y + 4) {
          this.ambientRain.splice(i, 1);
        }
      }

      // Cloud rain drops
      for (let i = this.rain.length - 1; i >= 0; i--) {
        const d = this.rain[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (onRainHit && onRainHit(d)) {
          this.rain.splice(i, 1);
          continue;
        }
        if (d.y > RS.GROUND_Y + 6 || d.x < -120 || d.x > RS.WORLD_W + 120) {
          this.rain.splice(i, 1);
        }
      }

      // Generic particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        if (p.type === "mist") {
          const t = p.life / p.maxLife;
          p.x = RS.lerp(p.x, p.tx, dt * (5 + t * 8));
          p.y = RS.lerp(p.y, p.ty, dt * (5 + t * 8));
        } else {
          p.vy += (p.gravity || 0) * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.type === "steam") {
            p.size += dt * 16;
          }
        }
      }

      // Water ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          this.ripples.splice(i, 1);
          continue;
        }
        r.r = RS.lerp(2, r.maxR, r.life / r.maxLife);
      }

      // Floating texts
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const tx = this.texts[i];
        tx.life += dt;
        tx.y -= 32 * dt;
        if (tx.life >= tx.maxLife) {
          this.texts.splice(i, 1);
        }
      }

      // Seasonal ambient petals / pollen / leaves
      for (const p of this.ambientPetals) {
        p.phase += dt * 2.2;
        p.rot += dt * 1.4;
        p.x += (windVx * 0.9 + Math.sin(p.phase) * 10 + 6) * dt;
        p.y += (season.petalType === "pollen" ? Math.sin(p.phase * 1.3) * 8 : p.vy) * dt;
        if (p.x > RS.WORLD_W + 40) p.x = -30;
        if (p.x < -40) p.x = RS.WORLD_W + 30;
        if (p.y > RS.GROUND_Y - 4) {
          p.y = -15 - Math.random() * 25;
          p.x = Math.random() * RS.WORLD_W;
        }
        if (p.y < -40) p.y = RS.GROUND_Y - 30;
      }

      // Background cozy birds
      for (const b of this.birds) {
        b.flap += dt * 6.5;
        b.x += (b.speed + windVx * 0.25) * dt;
        if (b.x > RS.WORLD_W + 120) {
          b.x = -90;
          b.y = 50 + Math.random() * 110;
        } else if (b.x < -120) {
          b.x = RS.WORLD_W + 90;
          b.y = 50 + Math.random() * 110;
        }
      }
    }
  }

  RS.ParticleSystem = ParticleSystem;
})(window);
