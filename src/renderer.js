(function (global) {
  "use strict";

  const RS = (global.RainShepherd = global.RainShepherd || {});

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.vw = 1280;
      this.vh = 720;
      this.dpr = 1;
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.vw = Math.max(320, rect.width);
      this.vh = Math.max(320, rect.height);
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(this.vw * this.dpr);
      this.canvas.height = Math.round(this.vh * this.dpr);

      // Always keep the full 1000-unit valley visible with generous vertical breathing room
      const sx = this.vw / RS.WORLD_W;
      const sy = this.vh / RS.REF_H;
      this.scale = Math.min(sx, sy);

      // On narrow portrait phones, fill full width so everything stays large & readable
      if (this.vh > this.vw * 1.15) {
        this.scale = sx * 0.99;
      }

      const drawnW = RS.WORLD_W * this.scale;
      this.offsetX = (this.vw - drawnW) * 0.5;

      // Anchor ground nicely around lower-middle (leaves clean room for mobile Rain button below!)
      const targetGroundScreenY = this.vh > this.vw * 1.15
        ? this.vh * 0.67
        : Math.min(this.vh * 0.75, this.vh - 95);
      this.offsetY = targetGroundScreenY - RS.GROUND_Y * this.scale;
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - this.offsetX) / this.scale,
        y: (sy - this.offsetY) / this.scale,
      };
    }

    render(state) {
      const ctx = this.ctx;
      const { time, season, world, cloud, particles, skin, windVx, shakeX, shakeY, flashAlpha } = state;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Full-viewport Sky Gradient (zero black bars ever!)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, this.vh);
      skyGrad.addColorStop(0, RS.rgb(season.skyTop));
      skyGrad.addColorStop(0.55, RS.rgb(season.skyMid));
      skyGrad.addColorStop(1, RS.rgb(season.skyBot));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, this.vw, this.vh);

      // Enter world camera transform
      ctx.save();
      ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
      ctx.scale(this.scale, this.scale);

      const leftEdge = -this.offsetX / this.scale - 60;
      const rightEdge = (this.vw - this.offsetX) / this.scale + 60;
      const bottomEdge = (this.vh - this.offsetY) / this.scale + 80;
      const topEdge = -this.offsetY / this.scale - 60;

      // 2. Soft Sun & Halo
      this.drawSun(ctx, season, time);

      // 3. Distant wispy background clouds
      this.drawBgClouds(ctx, time, windVx, season);

      // 4. Birds
      this.drawBirds(ctx, particles.birds);

      // 5. Rolling Parallax Hills (extend seamlessly past world edges)
      this.drawHills(ctx, season, leftEdge, rightEdge, bottomEdge);

      // 6. Trees (behind cottages/crops subtly)
      for (const tr of world.trees) {
        this.drawTree(ctx, tr, season, windVx, time);
      }

      // 7. Cozy Cottages
      for (const c of world.cottages) {
        this.drawCottage(ctx, c, season, windVx, time);
      }

      // 8. Ground Strata, Cliff Waterfall & River/Pond
      this.drawGroundAndWater(ctx, world, season, time, leftEdge, rightEdge, bottomEdge);

      // 9. Farm Plots & Dynamic Soil/Crops
      for (const p of world.plots) {
        this.drawPlot(ctx, p, world.getCrop(p.cropIdx), season, windVx, time);
      }

      // 10. Villagers strolling with tiny umbrellas
      for (const v of world.villagers) {
        this.drawVillager(ctx, v, time, windVx);
      }

      // 11. Ripples on Pond / Puddles
      for (const r of particles.ripples) {
        const a = 1 - r.life / r.maxLife;
        ctx.strokeStyle = r.color.replace(/[\d.]+\)$/, (a * 0.7).toFixed(2) + ")");
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r, r.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 12. Ambient Monsoon Rain
      if (particles.ambientRain.length > 0) {
        ctx.strokeStyle = "rgba(218, 240, 250, 0.34)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (const d of particles.ambientRain) {
          const norm = Math.hypot(d.vx, d.vy) || 1;
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - (d.vx / norm) * d.len, d.y - (d.vy / norm) * d.len);
        }
        ctx.stroke();
      }

      // 13. Player Rain Streaks
      if (particles.rain.length > 0) {
        ctx.lineCap = "round";
        ctx.lineWidth = 2.1;
        for (const d of particles.rain) {
          const norm = Math.hypot(d.vx, d.vy) || 1;
          ctx.strokeStyle = "rgba(196, 236, 255, " + d.alpha + ")";
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - (d.vx / norm) * d.len, d.y - (d.vy / norm) * d.len);
          ctx.stroke();
        }
      }

      // 14. Lightning Telegraph Glow & Bolts
      for (const tr of world.trees) {
        if (tr.telegraph > 0) {
          const pulse = 0.45 + 0.55 * Math.sin(time * 28);
          const colGrad = ctx.createLinearGradient(tr.x, topEdge, tr.x, RS.GROUND_Y);
          colGrad.addColorStop(0, "rgba(255, 246, 178, 0)");
          colGrad.addColorStop(1, "rgba(255, 238, 128, " + (tr.telegraph * 0.34 * pulse) + ")");
          ctx.fillStyle = colGrad;
          ctx.fillRect(tr.x - 28, topEdge, 56, RS.GROUND_Y - topEdge);

          // Little spark halo over target tree
          ctx.fillStyle = "rgba(255, 244, 150, " + (0.65 * pulse) + ")";
          ctx.beginPath();
          ctx.arc(tr.x, RS.GROUND_Y - tr.h - 14, 10 * tr.telegraph + 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (const bolt of world.bolts) {
        const a = 1 - bolt.life / bolt.maxLife;
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(255, 232, 118, " + (a * 0.65) + ")";
        ctx.lineWidth = 10;
        this.strokePath(ctx, bolt.pts);
        ctx.strokeStyle = "rgba(255, 255, 245, " + a + ")";
        ctx.lineWidth = 3.5;
        this.strokePath(ctx, bolt.pts);
        ctx.restore();
      }

      // 15. Particles (splashes, steam, embers, mist, smoke, pollen)
      this.drawParticles(ctx, particles.particles);

      // 16. Seasonal Petals / Leaves / Pollen
      this.drawAmbientPetals(ctx, particles.ambientPetals, season);

      // 17. Subtle wind aim indicator dotted line when raining or near pond/cliff
      this.drawAimGuide(ctx, cloud, windVx, world);

      // 18. Player Cloud (Hero Character!)
      this.drawCloud(ctx, cloud, skin, time);

      // 19. Floating score / save texts
      for (const tx of particles.texts) {
        const a = Math.min(1, (1 - tx.life / tx.maxLife) * 1.6);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = "800 " + Math.round(16 * tx.scale) + "px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(28, 42, 48, 0.55)";
        ctx.lineWidth = 4;
        ctx.strokeText(tx.text, tx.x, tx.y);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.text, tx.x, tx.y);
        ctx.restore();
      }

      // 20. Diegetic River / Cliff labels (subtle icons, fade nicely)
      this.drawLandmarkTags(ctx, cloud, season, time);

      ctx.restore(); // end world transform

      // 21. Seasonal atmospheric tint + lightning flash
      if (season.ambientTint[3] > 0.01) {
        ctx.fillStyle = "rgba(" + season.ambientTint[0] + "," + season.ambientTint[1] + "," + season.ambientTint[2] + "," + season.ambientTint[3] + ")";
        ctx.fillRect(0, 0, this.vw, this.vh);
      }

      if (flashAlpha > 0.005) {
        ctx.fillStyle = "rgba(255, 252, 232, " + flashAlpha + ")";
        ctx.fillRect(0, 0, this.vw, this.vh);
      }

      ctx.restore();
    }

    strokePath(ctx, pts) {
      if (pts.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }

    drawSun(ctx, season, time) {
      const sx = 785;
      const sy = 112 + Math.sin(time * 0.25) * 4;
      const r = 44;
      const halo = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 3.6);
      halo.addColorStop(0, RS.rgb(season.sunColor, 0.58 * season.sunAlpha));
      halo.addColorStop(0.5, RS.rgb(season.sunColor, 0.16 * season.sunAlpha));
      halo.addColorStop(1, RS.rgb(season.sunColor, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = RS.rgb(season.sunColor, 0.92 * season.sunAlpha);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    drawBgClouds(ctx, time, windVx, season) {
      const clouds = [
        { x: 140, y: 120, s: 0.95, sp: 4 },
        { x: 520, y: 90, s: 1.15, sp: 3.2 },
        { x: 880, y: 155, s: 0.85, sp: 4.5 },
      ];
      ctx.fillStyle = season.sunAlpha < 0.4
        ? "rgba(182, 206, 218, 0.3)"
        : "rgba(255, 252, 246, 0.52)";
      for (const c of clouds) {
        const x = ((c.x + time * (c.sp + windVx * 0.08)) % 1320) - 160;
        ctx.save();
        ctx.translate(x, c.y);
        ctx.scale(c.s, c.s);
        ctx.beginPath();
        ctx.arc(-28, 6, 18, 0, Math.PI * 2);
        ctx.arc(0, -6, 26, 0, Math.PI * 2);
        ctx.arc(30, 5, 20, 0, Math.PI * 2);
        ctx.roundRect(-36, 4, 74, 20, 10);
        ctx.fill();
        ctx.restore();
      }
    }

    drawBirds(ctx, birds) {
      ctx.strokeStyle = "rgba(56, 76, 86, 0.45)";
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      for (const b of birds) {
        const wing = Math.sin(b.flap) * 5.5;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(b.scale, b.scale);
        ctx.beginPath();
        ctx.moveTo(-10, wing);
        ctx.quadraticCurveTo(-5, -4 - wing * 0.3, 0, 0);
        ctx.quadraticCurveTo(5, -4 - wing * 0.3, 10, wing);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawHills(ctx, season, leftEdge, rightEdge, bottomEdge) {
      // Far ridge
      ctx.fillStyle = RS.rgb(season.hillFar);
      ctx.beginPath();
      ctx.moveTo(leftEdge, bottomEdge);
      ctx.lineTo(leftEdge, 372);
      ctx.bezierCurveTo(100, 290, 290, 320, 440, 368);
      ctx.bezierCurveTo(600, 405, 760, 280, rightEdge, 338);
      ctx.lineTo(rightEdge, bottomEdge);
      ctx.closePath();
      ctx.fill();

      // Mid ridge
      ctx.fillStyle = RS.rgb(season.hillMid);
      ctx.beginPath();
      ctx.moveTo(leftEdge, bottomEdge);
      ctx.lineTo(leftEdge, 412);
      ctx.bezierCurveTo(140, 355, 320, 385, 510, 418);
      ctx.bezierCurveTo(680, 438, 820, 358, rightEdge, 398);
      ctx.lineTo(rightEdge, bottomEdge);
      ctx.closePath();
      ctx.fill();

      // Near gentle meadow behind plots
      ctx.fillStyle = RS.rgb(season.hillNear);
      ctx.beginPath();
      ctx.moveTo(leftEdge, bottomEdge);
      ctx.lineTo(leftEdge, 452);
      ctx.bezierCurveTo(190, 422, 360, 440, 540, 448);
      ctx.bezierCurveTo(710, 456, 860, 420, rightEdge, 446);
      ctx.lineTo(rightEdge, bottomEdge);
      ctx.closePath();
      ctx.fill();
    }

    drawTree(ctx, tr, season, windVx, time) {
      const sway = Math.sin(tr.swayPhase) * (1.8 + Math.abs(windVx) * 0.06) + windVx * 0.09;
      const jitter = tr.telegraph > 0 ? Math.sin(time * 52) * 3.2 : 0;
      const baseX = tr.x;
      const baseY = RS.GROUND_Y + 2;
      const topX = baseX + sway + jitter;
      const topY = baseY - tr.h;

      // Trunk
      ctx.strokeStyle = tr.scorched > 0.25 ? "#382c26" : "#6c4c38";
      ctx.lineWidth = tr.style === "oak" ? 13 : 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(baseX + sway * 0.35, baseY - tr.h * 0.5, topX, topY + 12);
      ctx.stroke();

      // Foliage scale shrinks slightly if recovering from fire
      const leafScale = 0.25 + tr.regrow * 0.75;
      const baseLeaf = RS.lerpColor(season.treeLeaf, [68, 56, 48], tr.scorched * 0.75);
      const altLeaf = RS.lerpColor(season.treeLeafAlt, [88, 68, 54], tr.scorched * 0.7);

      ctx.save();
      ctx.translate(topX, topY + 10);
      ctx.scale(leafScale, leafScale);

      if (tr.style === "pine") {
        ctx.fillStyle = RS.rgb(baseLeaf);
        for (let i = 0; i < 3; i++) {
          const y = 18 - i * 18;
          const w = tr.r * (1.28 - i * 0.24);
          ctx.beginPath();
          ctx.moveTo(0, y - 28);
          ctx.lineTo(-w, y + 6);
          ctx.lineTo(w, y + 6);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillStyle = RS.rgb(baseLeaf);
        ctx.beginPath();
        ctx.arc(-tr.r * 0.45, 4, tr.r * 0.68, 0, Math.PI * 2);
        ctx.arc(tr.r * 0.45, 6, tr.r * 0.62, 0, Math.PI * 2);
        ctx.arc(0, -tr.r * 0.32, tr.r * 0.78, 0, Math.PI * 2);
        ctx.fill();

        // Sunlit highlight cluster
        ctx.fillStyle = RS.rgb(altLeaf, 0.78);
        ctx.beginPath();
        ctx.arc(tr.r * 0.22, -tr.r * 0.46, tr.r * 0.44, 0, Math.PI * 2);
        ctx.arc(-tr.r * 0.22, -tr.r * 0.14, tr.r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Active Fire Glow & Layered Flames!
      if (tr.fire > 0) {
        const intensity = Math.min(1.3, tr.fire);
        const glow = ctx.createRadialGradient(topX, topY + 4, 6, topX, topY + 4, 58 * intensity);
        glow.addColorStop(0, "rgba(255, 162, 52, 0.48)");
        glow.addColorStop(1, "rgba(255, 90, 20, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(topX, topY + 4, 58 * intensity, 0, Math.PI * 2);
        ctx.fill();

        const flick = Math.sin(time * 22 + tr.x) * 6;
        // Outer orange tongue
        ctx.fillStyle = "#ff6824";
        ctx.beginPath();
        ctx.moveTo(topX - 20 * intensity, topY + 22);
        ctx.quadraticCurveTo(topX - 24, topY - 12 * intensity, topX + flick * 0.6, topY - 38 * intensity);
        ctx.quadraticCurveTo(topX + 24, topY - 10 * intensity, topX + 20 * intensity, topY + 22);
        ctx.closePath();
        ctx.fill();

        // Inner yellow core
        ctx.fillStyle = "#ffdc58";
        ctx.beginPath();
        ctx.moveTo(topX - 11 * intensity, topY + 20);
        ctx.quadraticCurveTo(topX - 10, topY - 2, topX + flick * 0.3, topY - 22 * intensity);
        ctx.quadraticCurveTo(topX + 10, topY - 2, topX + 11 * intensity, topY + 20);
        ctx.closePath();
        ctx.fill();

        // Small urgent extinguish ring around fire
        const pct = Math.min(1, tr.spreadTimer / 9.5);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(topX, topY - 46 * intensity, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
        ctx.fillStyle = "#ff5b36";
        ctx.beginPath();
        ctx.arc(topX, topY - 46 * intensity, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawCottage(ctx, c, season, windVx, time) {
      const x = c.x;
      const y = RS.GROUND_Y - c.h;

      // Ground shadow
      ctx.fillStyle = "rgba(32, 48, 42, 0.22)";
      ctx.beginPath();
      ctx.ellipse(x + c.w * 0.5, RS.GROUND_Y + 2, c.w * 0.56, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Chimney
      ctx.fillStyle = "#9d6a56";
      ctx.fillRect(x + c.w * 0.72, y - 28, 12, 22);

      // Walls
      ctx.fillStyle = c.wallColor;
      ctx.beginPath();
      ctx.roundRect(x, y, c.w, c.h + 2, 4);
      ctx.fill();

      // Subtle shaded side
      ctx.fillStyle = "rgba(62, 52, 42, 0.08)";
      ctx.fillRect(x + c.w - 14, y, 14, c.h + 2);

      // Door
      ctx.fillStyle = "#7c523c";
      ctx.beginPath();
      ctx.roundRect(x + 12, RS.GROUND_Y - 24, 15, 25, [7, 7, 0, 0]);
      ctx.fill();

      // Cozy window with dynamic evening/monsoon glow
      const winX = x + c.w * 0.55;
      const winY = y + 18;
      const glowAlpha = Math.max(season.windowGlow, 0.14);
      if (glowAlpha > 0.25) {
        const wg = ctx.createRadialGradient(winX + 8, winY + 8, 2, winX + 8, winY + 8, 26);
        wg.addColorStop(0, "rgba(255, 224, 122, " + (glowAlpha * 0.55) + ")");
        wg.addColorStop(1, "rgba(255, 224, 122, 0)");
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(winX + 8, winY + 8, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = glowAlpha > 0.35 ? "#ffd97d" : "#a8d2e2";
      ctx.beginPath();
      ctx.roundRect(winX, winY, 16, 15, 3);
      ctx.fill();
      ctx.strokeStyle = "#7c523c";
      ctx.lineWidth = 2;
      ctx.strokeRect(winX, winY, 16, 15);
      ctx.beginPath();
      ctx.moveTo(winX + 8, winY);
      ctx.lineTo(winX + 8, winY + 15);
      ctx.moveTo(winX, winY + 7.5);
      ctx.lineTo(winX + 16, winY + 7.5);
      ctx.stroke();

      // Pitched Roof
      ctx.fillStyle = c.wetTimer > 0 ? this.darken(c.roofColor, 0.85) : c.roofColor;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 4);
      ctx.lineTo(x + c.w * 0.5, y - 28);
      ctx.lineTo(x + c.w + 8, y + 4);
      ctx.closePath();
      ctx.fill();

      // Roof highlight trim
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 3);
      ctx.lineTo(x + c.w * 0.5, y - 26);
      ctx.stroke();

      // Charming wind weather-vane flag on Cottage B!
      if (c.hasVane) {
        const px = x + c.w * 0.5;
        const py = y - 28;
        ctx.strokeStyle = "#485258";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py - 24);
        ctx.stroke();

        const dir = windVx >= 0 ? 1 : -1;
        const len = 14 + Math.min(18, Math.abs(windVx) * 0.28);
        const flutter = Math.sin(time * (6 + Math.abs(windVx) * 0.16)) * 3.2;
        ctx.fillStyle = "#e66b4c";
        ctx.beginPath();
        ctx.moveTo(px, py - 23);
        ctx.quadraticCurveTo(px + dir * len * 0.5, py - 24 + flutter, px + dir * len, py - 18 + flutter * 0.7);
        ctx.lineTo(px, py - 12);
        ctx.closePath();
        ctx.fill();
      }
    }

    darken(hex, mult) {
      const n = parseInt(hex.slice(1), 16);
      const r = Math.round(((n >> 16) & 255) * mult);
      const g = Math.round(((n >> 8) & 255) * mult);
      const b = Math.round((n & 255) * mult);
      return "rgb(" + r + "," + g + "," + b + ")";
    }

    drawGroundAndWater(ctx, world, season, time, leftEdge, rightEdge, bottomEdge) {
      const gy = RS.GROUND_Y;

      // Rich warm earth strata below valley
      const earthGrad = ctx.createLinearGradient(0, gy, 0, bottomEdge);
      earthGrad.addColorStop(0, "#6d8f52");
      earthGrad.addColorStop(0.08, "#8c694a");
      earthGrad.addColorStop(0.45, "#6b4c35");
      earthGrad.addColorStop(1, "#443022");
      ctx.fillStyle = earthGrad;
      ctx.fillRect(leftEdge, gy, rightEdge - leftEdge, bottomEdge - gy);

      // Grassy surface band across farm strip + tiny meadow tufts
      ctx.fillStyle = RS.rgb(RS.lerpColor(season.hillNear, [96, 168, 86], 0.35));
      ctx.fillRect(world.pondRange.x1 - 4, gy - 3, world.cliffRange.x0 - world.pondRange.x1 + 12, 16);

      // Soft grass fringe hanging slightly over soil edge
      ctx.fillStyle = RS.rgb(RS.lerpColor(season.hillNear, [86, 148, 76], 0.4));
      for (let gx = world.pondRange.x1 + 8; gx < world.cliffRange.x0 - 8; gx += 26) {
        ctx.beginPath();
        ctx.arc(gx, gy + 12, 10, 0, Math.PI, false);
        ctx.fill();
      }

      // Tiny wildflowers scattered on the footpath gaps
      const flowers = [156, 255, 354, 458, 558, 675, 756, 856];
      const fColors = ["#fff4b8", "#f7b7ca", "#ffffff", "#ffe28a"];
      for (let i = 0; i < flowers.length; i++) {
        const fx = flowers[i];
        ctx.fillStyle = fColors[i % fColors.length];
        ctx.beginPath();
        ctx.arc(fx, gy - 2, 2.5, 0, Math.PI * 2);
        ctx.arc(fx + 5, gy - 4, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle pebbles inside earth cross-section for handcrafted charm
      ctx.fillStyle = "rgba(255, 240, 215, 0.11)";
      for (let i = 0; i < 14; i++) {
        const px = 40 + ((i * 73) % 920);
        const py = gy + 44 + ((i * 37) % 90);
        ctx.beginPath();
        ctx.ellipse(px, py, 9 + (i % 5) * 2.5, 4 + (i % 3), (i % 2) * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // River / Pond (Left Edge refill zone)
      const pw = world.pondRange.x1;
      const dip = (1 - Math.min(1.15, season.pondLevel)) * 12;
      const waterGrad = ctx.createLinearGradient(0, gy + dip, 0, gy + 95);
      waterGrad.addColorStop(0, RS.rgb(season.waterTop));
      waterGrad.addColorStop(1, RS.rgb(season.waterDeep));
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.moveTo(leftEdge, gy + dip);
      for (let x = leftEdge; x <= pw + 4; x += 22) {
        const wave = Math.sin(time * 2.6 + x * 0.08) * 2.5;
        ctx.lineTo(x, gy + dip + wave);
      }
      ctx.lineTo(pw + 2, gy + 46);
      ctx.quadraticCurveTo(pw - 24, gy + 74, pw - 95, gy + 78);
      ctx.lineTo(leftEdge, gy + 82);
      ctx.closePath();
      ctx.fill();

      // Pond shimmer highlight streaks
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const rx = 18 + i * 26 + Math.sin(time * 1.6 + i) * 5;
        const ry = gy + dip + 10 + (i % 2) * 14;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 18, ry);
        ctx.stroke();
      }

      // Cozy lily pad & reeds
      ctx.fillStyle = "#4d9c62";
      ctx.beginPath();
      ctx.ellipse(72, gy + dip + 8, 12, 4, 0, 0.2, Math.PI * 1.9);
      ctx.fill();
      ctx.strokeStyle = "#5c8c4c";
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        const rx = pw + 2 + i * 4;
        ctx.beginPath();
        ctx.moveTo(rx, gy + 2);
        ctx.quadraticCurveTo(rx - 4 + Math.sin(time * 2 + i) * 3, gy - 14, rx - 1 + i, gy - 26 + i * 4);
        ctx.stroke();
      }

      // Rocky Cliff Waterfall Drain (Right Edge — safe monsoon overflow!)
      const cx = world.cliffRange.x0;
      ctx.fillStyle = "#7c7e82";
      ctx.beginPath();
      ctx.moveTo(cx - 10, gy);
      ctx.lineTo(cx + 12, gy - 12);
      ctx.lineTo(rightEdge, gy - 12);
      ctx.lineTo(rightEdge, gy + 85);
      ctx.lineTo(cx + 6, gy + 85);
      ctx.closePath();
      ctx.fill();

      // Highlight rock ridge
      ctx.fillStyle = "#9aa0a6";
      ctx.beginPath();
      ctx.moveTo(cx - 6, gy);
      ctx.lineTo(cx + 12, gy - 12);
      ctx.lineTo(cx + 64, gy - 10);
      ctx.lineTo(cx + 42, gy + 8);
      ctx.closePath();
      ctx.fill();

      // Cascading waterfall ribbon into a cozy misty base pool!
      const poolY = gy + 74;
      const flowW = 12 + world.waterfallFlow * 26;
      const wfX = cx + 28;
      const wfGrad = ctx.createLinearGradient(wfX, gy - 10, wfX, poolY + 12);
      wfGrad.addColorStop(0, "rgba(186, 238, 255, 0.94)");
      wfGrad.addColorStop(0.75, "rgba(104, 198, 230, 0.84)");
      wfGrad.addColorStop(1, "rgba(62, 146, 184, 0.78)");
      ctx.fillStyle = wfGrad;
      ctx.beginPath();
      ctx.roundRect(wfX, gy - 10, flowW, poolY - gy + 16, 8);
      ctx.fill();

      // Animated vertical shimmer lines on waterfall
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 2;
      const streakOff = (time * 95) % 24;
      for (let sy = gy - 4 + streakOff; sy < poolY; sy += 24) {
        ctx.beginPath();
        ctx.moveTo(wfX + flowW * 0.32, sy);
        ctx.lineTo(wfX + flowW * 0.32, Math.min(poolY, sy + 10));
        ctx.moveTo(wfX + flowW * 0.72, sy - 10);
        ctx.lineTo(wfX + flowW * 0.72, Math.min(poolY, sy + 2));
        ctx.stroke();
      }

      // Splash basin / pond at bottom of waterfall
      const basinGrad = ctx.createLinearGradient(cx, poolY - 6, cx, poolY + 34);
      basinGrad.addColorStop(0, RS.rgb(season.waterTop, 0.92));
      basinGrad.addColorStop(1, RS.rgb(season.waterDeep, 0.95));
      ctx.fillStyle = basinGrad;
      ctx.beginPath();
      ctx.ellipse(wfX + flowW * 0.5 + 6, poolY + 10, 56 + world.waterfallFlow * 18, 17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rolling foam puffs at waterfall base & crest
      ctx.fillStyle = "rgba(255,255,255,0.78)";
      const foamR = 6 + world.waterfallFlow * 6 + Math.sin(time * 9) * 1.5;
      ctx.beginPath();
      ctx.arc(wfX + flowW * 0.5, gy - 8, foamR, 0, Math.PI * 2);
      ctx.arc(wfX + flowW * 0.2, poolY + 2, 7 + Math.sin(time * 7) * 2, 0, Math.PI * 2);
      ctx.arc(wfX + flowW * 0.55, poolY + 4, 9 + Math.cos(time * 8) * 2.2, 0, Math.PI * 2);
      ctx.arc(wfX + flowW * 0.9, poolY + 2, 6.5 + Math.sin(time * 6 + 1) * 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Small decorative stone beside cliff lip
      ctx.fillStyle = "#8a9299";
      ctx.beginPath();
      ctx.ellipse(cx - 2, gy + 2, 10, 6, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    getSoilColor(moisture) {
      // Smooth 5-stop diegetic soil ramp: cracked ochre -> dry tan -> warm loam -> lush emerald -> flooded dark mud
      const m = RS.clamp(moisture, 0, 100);
      if (m < 20) return RS.lerpColor([206, 158, 92], [178, 138, 86], m / 20);
      if (m < 45) return RS.lerpColor([178, 138, 86], [108, 146, 78], (m - 20) / 25);
      if (m < 78) return RS.lerpColor([108, 146, 78], [62, 158, 82], (m - 45) / 33);
      return RS.lerpColor([62, 158, 82], [58, 82, 92], (m - 78) / 22);
    }

    drawPlot(ctx, p, crop, season, windVx, time) {
      const gy = RS.GROUND_Y;
      const midX = p.x + p.w * 0.5;
      const soil = this.getSoilColor(p.moisture);

      // Raised cozy garden bed
      ctx.fillStyle = RS.rgb(soil);
      ctx.beginPath();
      ctx.roundRect(p.x, gy - 4, p.w, 16, [6, 6, 4, 4]);
      ctx.fill();

      // Subtle dark wooden plot border
      ctx.strokeStyle = "rgba(82, 54, 34, 0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Harvest / damage flash halo
      if (Math.abs(p.flash) > 0.05) {
        ctx.fillStyle = p.flash > 0
          ? "rgba(255, 240, 142, " + (p.flash * 0.55) + ")"
          : "rgba(228, 76, 64, " + (-p.flash * 0.45) + ")";
        ctx.beginPath();
        ctx.roundRect(p.x - 3, gy - 8, p.w + 6, 22, 8);
        ctx.fill();
      }

      // Cracked fissures when too dry!
      if (p.moisture < 22) {
        const dryA = (22 - p.moisture) / 22;
        ctx.strokeStyle = "rgba(92, 56, 24, " + (dryA * 0.72) + ")";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x + 14, gy + 1);
        ctx.lineTo(p.x + 22, gy + 7);
        ctx.lineTo(p.x + 18, gy + 11);
        ctx.moveTo(p.x + 54, gy);
        ctx.lineTo(p.x + 48, gy + 8);
        ctx.lineTo(p.x + 58, gy + 10);
        ctx.stroke();
      }

      // Flood puddle shimmer when oversaturated!
      if (p.moisture > 78) {
        const wetA = (p.moisture - 78) / 22;
        ctx.fillStyle = "rgba(104, 194, 232, " + (0.28 + wetA * 0.5) + ")";
        ctx.beginPath();
        ctx.ellipse(midX, gy - 1, p.w * 0.46, 3.2 + wetA * 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crops (4 organic swaying stalks inside each plot!)
      const stage = p.growth;
      const sway = Math.sin(time * 3 + p.x * 0.05) * 2.2 + windVx * 0.1;
      const isDroopy = p.moisture < 18;
      const count = 4;
      for (let i = 0; i < count; i++) {
        const cx = p.x + 13 + i * ((p.w - 26) / (count - 1));
        const h = RS.lerp(4, 34, stage);
        const lean = isDroopy ? 6 * (i % 2 === 0 ? 1 : -1) : sway * stage;
        const tipX = cx + lean;
        const tipY = gy - 4 - h * (isDroopy ? 0.65 : 1);

        // Stem
        ctx.strokeStyle = isDroopy ? "#b29c48" : "#3f964e";
        ctx.lineWidth = stage > 0.5 ? 2.8 : 2.1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx, gy - 3);
        ctx.quadraticCurveTo(cx + lean * 0.4, gy - 3 - h * 0.55, tipX, tipY);
        ctx.stroke();

        // Leaves once sprouted
        if (stage > 0.18) {
          ctx.fillStyle = isDroopy ? "#c2a854" : "#56b864";
          ctx.beginPath();
          ctx.ellipse(cx - 4 + lean * 0.3, gy - 4 - h * 0.45, 5, 2.5, -0.5, 0, Math.PI * 2);
          ctx.ellipse(cx + 4 + lean * 0.3, gy - 4 - h * 0.38, 5, 2.5, 0.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Blooming / Ripe head
        if (stage > 0.58) {
          const bloomR = RS.lerp(2.5, 6.5, (stage - 0.58) / 0.42);
          if (crop.id === "pumpkin") {
            ctx.fillStyle = crop.color;
            ctx.beginPath();
            ctx.ellipse(cx, gy - 8, bloomR * 1.35, bloomR * 0.95, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (crop.id === "wheat") {
            ctx.fillStyle = stage > 0.85 ? crop.accent : crop.color;
            ctx.beginPath();
            ctx.ellipse(tipX, tipY, 3.6, bloomR * 1.35, sway * 0.025, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = crop.color;
            ctx.beginPath();
            ctx.arc(tipX, tipY, bloomR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = crop.accent;
            ctx.beginPath();
            ctx.arc(tipX, tipY, bloomR * 0.42, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Thin organic moisture indicator strip right below plot bed
      const barY = gy + 17;
      ctx.fillStyle = "rgba(38, 28, 18, 0.38)";
      ctx.beginPath();
      ctx.roundRect(p.x + 4, barY, p.w - 8, 5, 3);
      ctx.fill();

      // Sweet spot ticks (20%–79%)
      ctx.fillStyle = "rgba(116, 232, 152, 0.25)";
      ctx.fillRect(p.x + 4 + (p.w - 8) * 0.2, barY, (p.w - 8) * 0.59, 5);

      const mFill = (p.moisture / 100) * (p.w - 8);
      ctx.fillStyle = p.moisture < 20
        ? "#e88b46"
        : p.moisture > 79
          ? "#4ea4e0"
          : "#56cf80";
      ctx.beginPath();
      ctx.roundRect(p.x + 4, barY, Math.max(4, mFill), 5, 3);
      ctx.fill();

      // Subtle urgent icon when drying out or flooding!
      if (p.dryTimer > 1.2 || p.floodTimer > 1.0) {
        const isDry = p.dryTimer > 1.2;
        const pct = isDry ? p.dryTimer / 6.5 : p.floodTimer / 5.5;
        const bob = Math.sin(time * 9) * 3;
        const iy = gy - 54 + bob;
        ctx.save();
        ctx.fillStyle = "rgba(255, 252, 245, 0.9)";
        ctx.beginPath();
        ctx.arc(midX, iy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isDry ? "#e46b3e" : "#2f88c8";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(midX, iy, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
        if (isDry) {
          // Crisp vector flame droplet icon
          ctx.fillStyle = "#e46b3e";
          ctx.beginPath();
          ctx.moveTo(midX, iy - 6.5);
          ctx.quadraticCurveTo(midX + 6, iy, midX + 4.5, iy + 4.5);
          ctx.quadraticCurveTo(midX, iy + 7.5, midX - 4.5, iy + 4.5);
          ctx.quadraticCurveTo(midX - 6, iy, midX, iy - 6.5);
          ctx.fill();
          ctx.fillStyle = "#ffd966";
          ctx.beginPath();
          ctx.arc(midX, iy + 2.5, 2.3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Crisp vector wave/drop icon
          ctx.fillStyle = "#2f88c8";
          ctx.beginPath();
          ctx.moveTo(midX, iy - 6.5);
          ctx.quadraticCurveTo(midX + 6.5, iy + 1, midX, iy + 6.5);
          ctx.quadraticCurveTo(midX - 6.5, iy + 1, midX, iy - 6.5);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.65)";
          ctx.beginPath();
          ctx.arc(midX - 1.5, iy + 1.5, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawVillager(ctx, v, time) {
      const hopY = Math.sin(v.hop * Math.PI) * 12;
      const bounce = Math.abs(Math.sin(v.walk)) * 2.5;
      const x = v.x;
      const y = RS.GROUND_Y - bounce - hopY;

      // Shadow
      ctx.fillStyle = "rgba(20,30,26,0.22)";
      ctx.beginPath();
      ctx.ellipse(x, RS.GROUND_Y + 1, 6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny tunic body
      ctx.fillStyle = v.color;
      ctx.beginPath();
      ctx.roundRect(x - 4, y - 13, 8, 12, 4);
      ctx.fill();

      // Head
      ctx.fillStyle = "#f9d6b6";
      ctx.beginPath();
      ctx.arc(x, y - 17, 4.4, 0, Math.PI * 2);
      ctx.fill();

      // Umbrella during rain!
      if (v.umbrellaOpen > 0.08) {
        const s = v.umbrellaOpen;
        ctx.save();
        ctx.translate(x, y - 22);
        ctx.scale(s, s);
        ctx.strokeStyle = "#485258";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.lineTo(0, -6);
        ctx.stroke();
        ctx.fillStyle = v.umbrella;
        ctx.beginPath();
        ctx.arc(0, -4, 11, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Panic dot if fire is burning
      if (v.panic && Math.sin(time * 12) > 0) {
        ctx.fillStyle = "#e85442";
        ctx.font = "800 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", x, y - 28);
      }
    }

    drawParticles(ctx, list) {
      for (const p of list) {
        const t = p.life / p.maxLife;
        const a = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
        ctx.save();
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawAmbientPetals(ctx, list, season) {
      ctx.fillStyle = season.petalColor;
      for (const p of list) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (season.petalType === "leaf") {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (season.petalType === "blossom") {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (season.petalType === "pollen") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawAimGuide(ctx, cloud, windVx) {
      // Soft wind-adjusted ground landing shadow so players aim fires & plots effortlessly!
      const dropTime = (RS.GROUND_Y - (cloud.y + 22)) / 425;
      const landX = RS.clamp(cloud.x + windVx * 1.9 * dropTime, 10, RS.WORLD_W - 10);

      // Soft ground shadow oval
      ctx.fillStyle = cloud.raining
        ? "rgba(44, 104, 134, 0.2)"
        : "rgba(34, 58, 66, 0.11)";
      ctx.beginPath();
      ctx.ellipse(landX, RS.GROUND_Y + 3, 40, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dashed wind rain-lane preview when NOT raining
      if (!cloud.raining && cloud.water > 5) {
        ctx.save();
        ctx.setLineDash([4, 7]);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cloud.x, cloud.y + 28);
        ctx.lineTo(landX, RS.GROUND_Y - 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawCloud(ctx, cloud, skin, time) {
      const f = cloud.water / cloud.maxWater;
      const topCol = RS.lerpColor(skin.emptyTop, skin.fullTop, f);
      const botCol = RS.lerpColor(skin.emptyBot, skin.fullBot, f);
      const bob = Math.sin(cloud.bobPhase) * 4;

      ctx.save();
      ctx.translate(cloud.x, cloud.y + bob);
      ctx.scale(1 + cloud.squash, 1 - cloud.squash * 0.8);

      // Optional spirit/blossom ambient glow
      if (skin.glow) {
        const g = ctx.createRadialGradient(0, 0, 14, 0, 0, 74);
        g.addColorStop(0, skin.glow);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0, Math.PI * 2);
        ctx.fill();
      }

      // Electric static aura during Monsoon overcharge!
      if (cloud.staticCharge > 0.12) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 26);
        ctx.strokeStyle = "rgba(182, 146, 255, " + (cloud.staticCharge * pulse) + ")";
        ctx.lineWidth = 2.6;
        for (let i = 0; i < 3; i++) {
          const a = time * 4 + i * 2.1;
          const sx = Math.cos(a) * 48;
          const sy = Math.sin(a) * 24 + 4;
          ctx.beginPath();
          ctx.moveTo(sx - 5, sy - 4);
          ctx.lineTo(sx + 2, sy);
          ctx.lineTo(sx - 2, sy + 6);
          ctx.stroke();
        }
      }

      const wScale = RS.lerp(0.86, 1.12, f);
      ctx.scale(wScale, wScale);

      // Plump metaball cloud gradient
      const cg = ctx.createLinearGradient(0, -34, 0, 28);
      cg.addColorStop(0, RS.rgb(topCol));
      cg.addColorStop(1, RS.rgb(botCol));
      ctx.fillStyle = cg;

      ctx.beginPath();
      ctx.arc(-34, 6, 21, 0, Math.PI * 2);
      ctx.arc(-14, -10, 27, 0, Math.PI * 2);
      ctx.arc(14, -12, 29, 0, Math.PI * 2);
      ctx.arc(36, 5, 22, 0, Math.PI * 2);
      ctx.roundRect(-42, 4, 84, 23, 12);
      ctx.fill();

      // Soft sunlit rim on top puffs
      ctx.strokeStyle = skin.rim;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(14, -12, 25, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Cute expressive Ghibli-style face
      const eyeY = 4;
      const ink = f > 0.65 ? "#f4f8fc" : "#2f444e";
      ctx.fillStyle = ink;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";

      // Rosy cheeks
      ctx.fillStyle = skin.cheek;
      ctx.beginPath();
      ctx.ellipse(-20, eyeY + 5, 5.5, 3.2, 0, 0, Math.PI * 2);
      ctx.ellipse(20, eyeY + 5, 5.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = ink;
      if (cloud.mood === "happy" || cloud.mood === "refill") {
        // Happy curved arcs
        ctx.beginPath();
        ctx.arc(-11, eyeY + 1, 3.5, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(11, eyeY + 1, 3.5, Math.PI, 0);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-11, eyeY, 2.8, 0, Math.PI * 2);
        ctx.arc(11, eyeY, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Mouth
      ctx.beginPath();
      if (cloud.mood === "zap") {
        ctx.arc(0, eyeY + 7, 3.2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (cloud.mood === "rain") {
        ctx.arc(0, eyeY + 6, 4.2, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else {
        ctx.arc(0, eyeY + 4, 4.8, 0.15, Math.PI - 0.15);
        ctx.stroke();
      }

      // Thin subtle diegetic arc beneath cloud when very low or overfull
      if (f < 0.22 || f > 0.85) {
        const ringColor = f < 0.22 ? "#f0a64c" : "#9c72f5";
        ctx.fillStyle = ringColor;
        ctx.beginPath();
        ctx.roundRect(-24, 32, 48, 5, 3);
        ctx.fill();
      }

      ctx.restore();
    }

    drawLandmarkTags(ctx, cloud, season, time) {
      const bob = Math.sin(time * 3.5) * 3;
      // Prompt player gently to refill when low
      if (cloud.water < 24 && !cloud.refilling) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 252, 245, 0.9)";
        ctx.beginPath();
        ctx.roundRect(18, RS.GROUND_Y - 46 + bob, 92, 24, 12);
        ctx.fill();
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.fillStyle = "#226d96";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("REFILL", 64, RS.GROUND_Y - 34 + bob);
        ctx.restore();
      }

      // Prompt player gently to dump excess Monsoon storm water at the cliff!
      if (season.autoFillRate > 0 && cloud.water > 80) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 252, 245, 0.9)";
        ctx.beginPath();
        ctx.roundRect(896, RS.GROUND_Y - 52 + bob, 92, 24, 12);
        ctx.fill();
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.fillStyle = "#6246a6";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("DRAIN", 942, RS.GROUND_Y - 40 + bob);
        ctx.restore();
      }
    }
  }

  RS.Renderer = Renderer;
})(window);
