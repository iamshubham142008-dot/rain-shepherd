(function (global) {
  "use strict";

  const RS = (global.RainShepherd = global.RainShepherd || {});

  const CROP_TYPES = [
    { id: "wheat", color: "#e8be4a", accent: "#f8dc7c", harvest: ["#f8df7c", "#e8a836", "#fff4c2"] },
    { id: "sunflower", color: "#f2c134", accent: "#6d4528", harvest: ["#ffd44a", "#a6e068", "#fff3ba"] },
    { id: "pumpkin", color: "#e8782c", accent: "#508a40", harvest: ["#ff9946", "#f4c04e", "#8ad662"] },
    { id: "lavender", color: "#9b72d0", accent: "#cbb0f0", harvest: ["#c8a6f8", "#9464cc", "#fff0fa"] },
    { id: "berry", color: "#de5864", accent: "#ff999e", harvest: ["#ff7882", "#ffd266", "#78d28c"] },
  ];

  class World {
    constructor() {
      this.pondRange = { x0: 0, x1: 126 };
      this.cliffRange = { x0: 894, x1: 1000 };
      this.reset();
    }

    reset() {
      this.plots = [
        { x: 168, w: 80, moisture: 46, growth: 0.25, cropIdx: 0, dryTimer: 0, floodTimer: 0, flash: 0, dustAcc: 0, lastStage: 0 },
        { x: 264, w: 80, moisture: 38, growth: 0.12, cropIdx: 1, dryTimer: 0, floodTimer: 0, flash: 0, dustAcc: 0, lastStage: 0 },
        { x: 468, w: 80, moisture: 54, growth: 0.35, cropIdx: 2, dryTimer: 0, floodTimer: 0, flash: 0, dustAcc: 0, lastStage: 0 },
        { x: 588, w: 80, moisture: 42, growth: 0.18, cropIdx: 3, dryTimer: 0, floodTimer: 0, flash: 0, dustAcc: 0, lastStage: 0 },
        { x: 766, w: 80, moisture: 48, growth: 0.28, cropIdx: 4, dryTimer: 0, floodTimer: 0, flash: 0, dustAcc: 0, lastStage: 0 },
      ];

      this.cottages = [
        { x: 384, w: 66, h: 50, roofColor: "#c85b48", wallColor: "#f7ecda", smokeAcc: 0, wetTimer: 0, scorched: 0, doorOpen: 0 },
        { x: 684, w: 64, h: 54, roofColor: "#5c7a89", wallColor: "#f3e8d2", smokeAcc: 0, wetTimer: 0, scorched: 0, hasVane: true },
      ];

      this.trees = [
        { x: 146, h: 66, r: 28, style: "round", fire: 0, spreadTimer: 0, scorched: 0, telegraph: 0, regrow: 1, swayPhase: 0.2 },
        { x: 364, h: 82, r: 34, style: "oak", fire: 0, spreadTimer: 0, scorched: 0, telegraph: 0, regrow: 1, swayPhase: 1.5 },
        { x: 568, h: 74, r: 30, style: "pine", fire: 0, spreadTimer: 0, scorched: 0, telegraph: 0, regrow: 1, swayPhase: 2.7 },
        { x: 866, h: 70, r: 30, style: "round", fire: 0, spreadTimer: 0, scorched: 0, telegraph: 0, regrow: 1, swayPhase: 4.1 },
      ];

      this.villagers = [
        { x: 420, dir: 1, speed: 18, color: "#e36857", umbrella: "#4aa3c8", walk: 0, hop: 0, umbrellaOpen: 0, wait: 0, panic: false },
        { x: 575, dir: -1, speed: 15, color: "#4e9c78", umbrella: "#f0b24a", walk: 1.4, hop: 0, umbrellaOpen: 0, wait: 0, panic: false },
        { x: 705, dir: -1, speed: 20, color: "#8d6bc2", umbrella: "#e8788a", walk: 2.8, hop: 0, umbrellaOpen: 0, wait: 0, panic: false },
      ];

      this.bolts = [];
      this.cliffSplash = 0;
      this.sweetCount = 5;
      this.combo = 1;
      this.waterfallFlow = 0.25;
      this.droughtAlert = 0;
      this.floodAlert = 0;
    }

    getCrop(idx) {
      return CROP_TYPES[idx % CROP_TYPES.length];
    }

    igniteTree(tree, particles, originX, originY) {
      if (tree.fire > 0.1 || tree.regrow < 0.7) return false;
      tree.fire = 0.65;
      tree.telegraph = 0;
      tree.spreadTimer = 0;
      this.spawnBolt(originX !== undefined ? originX : tree.x + (Math.random() - 0.5) * 40, originY !== undefined ? originY : 0, tree.x, RS.GROUND_Y - tree.h * 0.7);
      particles.spawnBurst(tree.x, RS.GROUND_Y - tree.h * 0.6, ["#fff5b2", "#ffb836", "#ff7730"], 14);
      for (const v of this.villagers) v.hop = 0.35;
      return true;
    }

    spawnBolt(x0, y0, x1, y1) {
      const pts = [{ x: x0, y: y0 }];
      const segs = 7;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        pts.push({
          x: RS.lerp(x0, x1, t) + (Math.random() - 0.5) * 34,
          y: RS.lerp(y0, y1, t) + (Math.random() - 0.5) * 14,
        });
      }
      pts.push({ x: x1, y: y1 });
      this.bolts.push({ pts, life: 0, maxLife: 0.38 });
    }

    // Handle a single raindrop collision against roofs, burning trees, plots, pond, cliff
    handleRainDrop(drop, particles, audioState, isTitle) {
      // Check burning trees first (generous canopy hitbox)
      for (const tr of this.trees) {
        if (tr.fire > 0) {
          const dx = drop.x - tr.x;
          const dy = drop.y - (RS.GROUND_Y - tr.h * 0.72);
          if (Math.abs(dx) < tr.r + 12 && Math.abs(dy) < tr.r + 22) {
            tr.fire = Math.max(0, tr.fire - (isTitle ? 0.1 : 0.042));
            tr.spreadTimer = Math.max(0, tr.spreadTimer - 0.08);
            audioState.sizzle = true;
            audioState.surface = "fire";
            if (Math.random() < 0.75) {
              particles.spawnSteam(tr.x, RS.GROUND_Y - tr.h * 0.72, drop.vx * 0.3);
            }
            if (tr.fire <= 0) {
              tr.fire = 0;
              tr.regrow = 0.25;
              tr.scorched = 0.65;
              particles.spawnBurst(tr.x, RS.GROUND_Y - tr.h * 0.72, ["#ffffff", "#8ee08a", "#c8f8c4"], 18);
              if (audioState.onTreeSaved) audioState.onTreeSaved(tr);
            }
            return true;
          }
        }
      }

      // Cottages (roof tiles splash crisply!)
      for (const c of this.cottages) {
        const roofTop = RS.GROUND_Y - c.h - 24;
        if (drop.x >= c.x - 4 && drop.x <= c.x + c.w + 4 && drop.y >= roofTop && drop.y <= RS.GROUND_Y - c.h + 4) {
          c.wetTimer = 0.25;
          c.scorched = Math.max(0, c.scorched - 0.05);
          audioState.surface = audioState.surface === "fire" ? "fire" : "roof";
          if (Math.random() < 0.45) {
            particles.spawnSplash(drop.x, drop.y, "rgba(210,242,255,0.85)", 1);
          }
          return true;
        }
      }

      // Ground line hits
      if (drop.y >= RS.GROUND_Y - 1) {
        // Pond / River
        if (drop.x <= this.pondRange.x1 + 4) {
          audioState.surface = audioState.surface || "pond";
          if (Math.random() < 0.35) {
            particles.spawnRipple(drop.x, RS.GROUND_Y + 6 + Math.random() * 14, 12);
          }
          return true;
        }

        // Cliff Waterfall Drain (safe excess monsoon dump!)
        if (drop.x >= this.cliffRange.x0 - 8) {
          this.waterfallFlow = Math.min(1, this.waterfallFlow + 0.025);
          this.cliffSplash = 0.3;
          if (Math.random() < 0.4) {
            particles.spawnSplash(drop.x, RS.GROUND_Y + 2, "rgba(205,244,255,0.85)", 2);
          }
          return true;
        }

        // Farm Plots
        for (const p of this.plots) {
          if (drop.x >= p.x - 4 && drop.x <= p.x + p.w + 4) {
            if (!isTitle) {
              p.moisture = Math.min(100, p.moisture + 0.72);
            } else {
              p.moisture = RS.clamp(p.moisture + 0.35, 35, 68);
            }
            if (p.moisture > 78 && Math.random() < 0.28) {
              particles.spawnRipple(drop.x, RS.GROUND_Y + 3, 8, "rgba(220,245,255,0.5)");
            } else if (Math.random() < 0.28) {
              particles.spawnSplash(drop.x, RS.GROUND_Y, "rgba(182,232,250,0.75)", 1);
            }
            audioState.surface = audioState.surface || "soil";
            return true;
          }
        }

        // Plain path
        if (Math.random() < 0.2) {
          particles.spawnSplash(drop.x, RS.GROUND_Y, "rgba(195,235,245,0.65)", 1);
        }
        return true;
      }

      return false;
    }

    update(dt, windVx, season, year, particles, callbacks, isTitle) {
      const yearScale = 1 + (year - 1) * 0.14;
      let sweet = 0;
      let maxDryWarn = 0;
      let maxFloodWarn = 0;

      // Update lightning bolts fade
      for (let i = this.bolts.length - 1; i >= 0; i--) {
        this.bolts[i].life += dt;
        if (this.bolts[i].life >= this.bolts[i].maxLife) this.bolts.splice(i, 1);
      }

      this.waterfallFlow = Math.max(0.22, this.waterfallFlow - dt * 0.45);
      this.cliffSplash = Math.max(0, this.cliffSplash - dt);

      // Update farm plots
      for (const p of this.plots) {
        if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 2);

        if (!isTitle) {
          // Ambient monsoon drizzle gently waters every plot
          const drizzleAdd = season.ambientRainRate * 0.72;
          // Nearby burning tree radiates dry heat
          let heatAdd = 0;
          for (const tr of this.trees) {
            if (tr.fire > 0 && Math.abs(tr.x - (p.x + p.w * 0.5)) < 115) {
              heatAdd += tr.fire * 2.2;
            }
          }
          p.moisture = RS.clamp(p.moisture + (drizzleAdd - season.evapRate * yearScale - heatAdd) * dt, 0, 100);
        } else {
          // Keep title valley gently lush
          p.moisture = RS.lerp(p.moisture, 56, dt * 0.4);
          p.growth = Math.min(0.88, p.growth + dt * 0.04);
        }

        const inSweet = p.moisture >= 20 && p.moisture <= 79;
        if (inSweet) {
          sweet++;
          p.dryTimer = Math.max(0, p.dryTimer - dt * 1.4);
          p.floodTimer = Math.max(0, p.floodTimer - dt * 1.4);

          if (!isTitle) {
            // Peak center moisture grows fastest!
            const centerBonus = 1 - Math.abs(p.moisture - 50) / 48;
            const rate = (0.068 + centerBonus * 0.036) * season.growthMult;
            p.growth += rate * dt;

            const stage = Math.floor(p.growth * 4);
            if (stage > p.lastStage && stage < 4) {
              p.lastStage = stage;
              if (callbacks.onSprout) callbacks.onSprout(p);
            }

            if (p.growth >= 1) {
              const crop = this.getCrop(p.cropIdx);
              p.growth = 0;
              p.lastStage = 0;
              p.flash = 1;
              p.cropIdx = (p.cropIdx + 1 + Math.floor(Math.random() * 2)) % CROP_TYPES.length;
              particles.spawnBurst(p.x + p.w * 0.5, RS.GROUND_Y - 22, crop.harvest, 16);
              for (const v of this.villagers) v.hop = 0.45;
              if (callbacks.onHarvest) callbacks.onHarvest(p, crop);
            }
          }
        } else if (p.moisture < 20) {
          p.floodTimer = Math.max(0, p.floodTimer - dt);
          if (p.moisture < 12 && !isTitle) {
            p.dryTimer += dt;
            maxDryWarn = Math.max(maxDryWarn, p.dryTimer / 6.5);
            if (p.dryTimer >= 6.5) {
              p.dryTimer = 0;
              p.moisture = 34;
              p.growth = Math.max(0, p.growth - 0.55);
              p.lastStage = Math.floor(p.growth * 4);
              p.flash = -1;
              particles.spawnDust(p.x + p.w * 0.5, RS.GROUND_Y, windVx);
              if (callbacks.onHeartLoss) callbacks.onHeartLoss("drought", p.x + p.w * 0.5, RS.GROUND_Y - 26);
            }
          }
          // Dry dust specks
          p.dustAcc += dt * 2.5;
          if (p.dustAcc >= 1) {
            p.dustAcc = 0;
            particles.spawnDust(p.x + p.w * 0.5, RS.GROUND_Y, windVx);
          }
        } else {
          // Saturated / flood risk
          p.dryTimer = Math.max(0, p.dryTimer - dt);
          if (p.moisture >= 96 && !isTitle) {
            p.floodTimer += dt;
            maxFloodWarn = Math.max(maxFloodWarn, p.floodTimer / 5.5);
            if (p.floodTimer >= 5.5) {
              p.floodTimer = 0;
              p.moisture = 58;
              p.growth = Math.max(0, p.growth - 0.45);
              p.lastStage = Math.floor(p.growth * 4);
              p.flash = -1;
              // Spill a little splash toward neighbors!
              for (const other of this.plots) {
                if (other !== p && Math.abs(other.x - p.x) < 125) {
                  other.moisture = Math.min(100, other.moisture + 10);
                }
              }
              particles.spawnSplash(p.x + p.w * 0.5, RS.GROUND_Y, "rgba(130,206,242,0.9)", 12);
              if (callbacks.onHeartLoss) callbacks.onHeartLoss("flood", p.x + p.w * 0.5, RS.GROUND_Y - 26);
            }
          }
        }
      }

      this.sweetCount = sweet;
      this.combo = sweet >= 5 ? 4 : sweet >= 4 ? 3 : sweet >= 3 ? 2 : 1;
      this.droughtAlert = maxDryWarn;
      this.floodAlert = maxFloodWarn;

      // Update trees (fire spread, embers, regrowth)
      let anyFire = false;
      for (let i = 0; i < this.trees.length; i++) {
        const tr = this.trees[i];
        tr.swayPhase += dt * (1.8 + Math.abs(windVx) * 0.03);
        if (tr.scorched > 0) tr.scorched = Math.max(0, tr.scorched - dt * 0.25);
        if (tr.fire <= 0 && tr.regrow < 1) {
          tr.regrow = Math.min(1, tr.regrow + dt * 0.22);
        }

        if (tr.fire > 0) {
          anyFire = true;
          // Fire slowly intensifies if ignored
          tr.fire = Math.min(1.5, tr.fire + dt * 0.055 * yearScale);
          tr.spreadTimer += dt * yearScale;
          if (Math.random() < 11 * dt) {
            particles.spawnEmber(tr.x, RS.GROUND_Y - tr.h * 0.58, windVx);
          }
          // Spread to neighbor tree or lose heart if burns too long!
          if (tr.spreadTimer >= 9.5 && !isTitle) {
            tr.spreadTimer = 0;
            const neighbor = this.trees.find((o) => o !== tr && o.fire <= 0 && o.regrow >= 0.7 && Math.abs(o.x - tr.x) < 230);
            if (neighbor) {
              neighbor.fire = 0.55;
              particles.spawnBurst(neighbor.x, RS.GROUND_Y - neighbor.h * 0.6, ["#ffb836", "#ff7730"], 10);
            } else {
              // Burns through -> lose a village heart!
              tr.fire = 0;
              tr.regrow = 0.15;
              tr.scorched = 1;
              particles.spawnSteam(tr.x, RS.GROUND_Y - tr.h * 0.6, windVx);
              if (callbacks.onHeartLoss) callbacks.onHeartLoss("fire", tr.x, RS.GROUND_Y - tr.h * 0.8);
            }
          }
        }
      }

      // Update cottages chimney smoke
      for (const c of this.cottages) {
        if (c.wetTimer > 0) c.wetTimer = Math.max(0, c.wetTimer - dt);
        if (c.scorched > 0) c.scorched = Math.max(0, c.scorched - dt * 0.2);
        c.smokeAcc += dt * 3.2;
        if (c.smokeAcc >= 1) {
          c.smokeAcc = 0;
          particles.particles.push({
            type: "smoke",
            x: c.x + c.w * 0.78,
            y: RS.GROUND_Y - c.h - 24,
            vx: windVx * 0.55 + 4,
            vy: -18 - Math.random() * 10,
            life: 0,
            maxLife: 2.2,
            size: 5 + Math.random() * 3,
            color: "rgba(255,252,245,0.45)",
            gravity: -2,
          });
        }
      }

      // Update villagers
      for (const v of this.villagers) {
        v.panic = anyFire;
        const moveMult = v.panic ? 1.85 : 1;
        v.walk += dt * (v.panic ? 9 : 4.6);
        if (v.hop > 0) v.hop = Math.max(0, v.hop - dt * 2.2);

        const wantsUmbrella = season.ambientRainRate > 0.5 || v.underRain;
        v.umbrellaOpen = RS.lerp(v.umbrellaOpen, wantsUmbrella ? 1 : 0, dt * 8);
        v.underRain = false;

        v.x += v.dir * v.speed * moveMult * dt;
        if (v.x < 175) { v.x = 175; v.dir = 1; }
        if (v.x > 840) { v.x = 840; v.dir = -1; }
        if (Math.random() < 0.004) v.dir *= -1;
      }
    }
  }

  RS.World = World;
})(window);
