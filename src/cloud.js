(function (global) {
  "use strict";

  const RS = (global.RainShepherd = global.RainShepherd || {});

  class Cloud {
    constructor() {
      this.reset();
    }

    reset() {
      this.x = 340;
      this.y = 175;
      this.vx = 0;
      this.vy = 0;
      this.targetX = 340;
      this.targetY = 175;
      this.water = 72; // 0..100
      this.maxWater = 100;
      this.staticCharge = 0; // 0..1
      this.raining = false;
      this.refilling = false;
      this.bobPhase = 0;
      this.squash = 0; // positive = wide, negative = tall
      this.mood = "calm"; // calm | happy | rain | refill | zap
      this.moodTimer = 0;
      this.emitAcc = 0;
      this.dripAcc = 0;
      this.selfZapCooldown = 0;
      this.width = 114;
      this.height = 58;
    }

    setMood(mood, duration) {
      this.mood = mood;
      this.moodTimer = duration || 1.1;
    }

    update(dt, windVx, season, pondRange, rainInput, particles, onSelfZap, isTitle) {
      this.bobPhase += dt * 2.1;
      if (this.moodTimer > 0) {
        this.moodTimer -= dt;
        if (this.moodTimer <= 0) this.mood = "calm";
      }
      if (this.selfZapCooldown > 0) this.selfZapCooldown -= dt;

      // Water-based buoyancy (heavier cloud floats slightly lower!)
      const fullness = this.water / this.maxWater;
      const weightSag = fullness * 24;
      const desiredY = RS.clamp(this.targetY + weightSag, 78, 250);
      const desiredX = RS.clamp(this.targetX, 55, RS.WORLD_W - 45);

      // Smooth damped spring inertia + wind push
      const k = 15.5;
      const damping = 5.4;
      const ax = (desiredX - this.x) * k + windVx * (isTitle ? 0.35 : 2.1);
      const ay = (desiredY - this.y) * k;
      this.vx += ax * dt;
      this.vy += ay * dt;
      this.vx -= this.vx * damping * dt;
      this.vy -= this.vy * damping * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      this.x = RS.clamp(this.x, 42, RS.WORLD_W - 42);
      this.y = RS.clamp(this.y, 70, 270);

      // Soft squash-stretch from motion
      const targetSquash = this.raining ? -0.06 : RS.clamp(Math.abs(this.vx) * 0.0005, 0, 0.08);
      this.squash = RS.lerp(this.squash, targetSquash, dt * 8);

      // Refilling at Pond/River (left edge)
      const overPond = this.x >= pondRange.x0 - 20 && this.x <= pondRange.x1 + 26;
      this.refilling = overPond && this.water < this.maxWater - 1 && !rainInput;
      if (this.refilling) {
        const refillRate = 28 + season.pondLevel * 10;
        this.water = Math.min(this.maxWater, this.water + refillRate * dt);
        if (this.moodTimer <= 0) this.mood = "refill";
        if (Math.random() < 16 * dt) {
          particles.spawnSiphonMist(
            pondRange.x0 + 18 + Math.random() * (pondRange.x1 - pondRange.x0 - 24),
            RS.GROUND_Y + 4,
            this.x,
            this.y
          );
        }
      }

      // Monsoon auto-fill (sky moisture gathers into your cloud!)
      if (!isTitle && season.autoFillRate > 0) {
        this.water = Math.min(this.maxWater, this.water + season.autoFillRate * dt);
      }

      // Rain emission
      this.raining = rainInput && this.water > 0.6;
      if (this.raining) {
        const drainRate = isTitle ? 0 : 14.5;
        this.water = Math.max(0, this.water - drainRate * dt);
        if (this.moodTimer <= 0) this.mood = "rain";

        const density = 95 + fullness * 55;
        this.emitAcc += density * dt;
        while (this.emitAcc >= 1) {
          this.emitAcc -= 1;
          const spread = (Math.random() - 0.5) * 78;
          particles.spawnRainDrop(
            this.x + spread,
            this.y + 18 + Math.random() * 8,
            windVx * 1.9 + (Math.random() - 0.5) * 14,
            390 + Math.random() * 75,
            13 + Math.random() * 7,
            fullness > 0.72
          );
        }
      } else {
        this.emitAcc = 0;
        if (this.mood === "rain" && this.moodTimer <= 0) this.mood = "calm";
      }

      // Static overcharge when too full during stormy weather
      const isOvercharged = !isTitle && season.autoFillRate > 0 && this.water > 86;
      if (isOvercharged) {
        this.staticCharge = Math.min(1, this.staticCharge + dt * 0.24);
        if (this.moodTimer <= 0) this.mood = "zap";
        // Stray warning drips
        this.dripAcc += dt * 4.5;
        if (this.dripAcc >= 1) {
          this.dripAcc = 0;
          particles.spawnRainDrop(
            this.x + (Math.random() - 0.5) * 60,
            this.y + 22,
            windVx * 1.6,
            330,
            9,
            true
          );
        }
        if (this.staticCharge >= 1 && this.selfZapCooldown <= 0) {
          this.staticCharge = 0.2;
          this.water = Math.max(40, this.water - 26);
          this.selfZapCooldown = 4.2;
          if (onSelfZap) onSelfZap(this.x, this.y + 20);
        }
      } else {
        this.staticCharge = Math.max(0, this.staticCharge - dt * 0.35);
      }

      // Visual dimensions scale smoothly with water
      this.width = RS.lerp(94, 128, fullness);
      this.height = RS.lerp(46, 66, fullness);
    }
  }

  RS.Cloud = Cloud;
})(window);
