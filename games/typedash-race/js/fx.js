/* Dynamic Dash - modular visual FX & pre-rendered glow sprite cache.
 * Avoids per-frame shadowBlur by pre-rendering radial glow sprites to offscreen canvases. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};
  var C = TD.CONFIG;
  var W = C.W, H = C.H, ANCHOR = C.ANCHOR, ROAD_TOP = C.ROAD_TOP, LANE_H = C.LANE_H, VEH_W = C.VEH_W;

  var glowCache = {};
  function getGlowSprite(rgb, size) {
    var key = rgb + '_' + size;
    if (glowCache[key]) return glowCache[key];
    var c = document.createElement('canvas');
    c.width = size * 2;
    c.height = size * 2;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(size, size, 0, size, size, size);
    gr.addColorStop(0, 'rgba(' + rgb + ',0.9)');
    gr.addColorStop(0.35, 'rgba(' + rgb + ',0.42)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, size * 2, size * 2);
    glowCache[key] = c;
    return c;
  }

  function isLite() {
    if (typeof document !== 'undefined' && document.body && document.body.classList.contains('lite')) return true;
    if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    return false;
  }

  function FX() {
    this.parts = [];
    this.lines = [];
    this.pops = [];
    this.trails = [];
    this.waves = [];
    this.confetti = [];
    this.lineAcc = 0;
    this.trailAcc = 0;
    this.fovPulse = 0;
    this.flashAlpha = 0;
    this.glitchTime = 0;
  }

  FX.prototype.clear = function () {
    this.parts = [];
    this.lines = [];
    this.pops = [];
    this.trails = [];
    this.waves = [];
    this.confetti = [];
    this.lineAcc = 0;
    this.trailAcc = 0;
    this.fovPulse = 0;
    this.flashAlpha = 0;
    this.glitchTime = 0;
  };

  FX.prototype.spawnPart = function (camPx, sx, sy, vwx, vy, life, size, rgb, grow) {
    this.parts.push({
      wx: sx - ANCHOR + camPx,
      y: sy,
      vx: vwx,
      vy: vy,
      life: life,
      max: life,
      size: size,
      rgb: rgb,
      grow: grow || 0
    });
  };

  FX.prototype.onWord = function (p, ok, camPx) {
    var lite = isLite();
    var x = ANCHOR + p.fx * 14;
    var y = ROAD_TOP + p.lane * LANE_H + 4;
    var i;

    this.pops.forEach(function (q) { q.life = Math.min(q.life, 0.2); });

    if (ok) {
      var label = p.combo >= 2 ? 'BOOST x' + p.combo : 'BOOST!';
      var popCol = p.combo >= 6 ? '#ff2bd6' : (p.combo >= 3 ? '#ffe600' : '#00f0ff');
      this.pops.push({ text: label, x: x + VEH_W * 0.5, y: y - 8, life: 0.95, max: 0.95, color: popCol });

      // Shockwave ring at boost moment
      this.waves.push({ wx: x - ANCHOR + camPx + 10, y: y + 20, r: 8, maxR: lite ? 42 : 76, life: 0.38, max: 0.38 });
      if (!lite) this.fovPulse = 1;

      var count = lite ? 5 : 14;
      for (i = 0; i < count; i++) {
        var rgb = (i % 2 === 0) ? '0,240,255' : '255,43,214';
        this.spawnPart(camPx, x + 2, y + 18 + Math.random() * 8, -70 - Math.random() * 140, (Math.random() - 0.5) * 55, 0.45 + Math.random() * 0.28, 3 + Math.random() * 3.5, rgb, 1.1);
      }
    } else {
      this.pops.push({ text: 'MISS', x: x + VEH_W * 0.5, y: y - 8, life: 0.9, max: 0.9, color: '#ff3860', glitch: !lite });
      if (!lite) this.glitchTime = 0.26;

      var sparks = lite ? 4 : 11;
      for (i = 0; i < sparks; i++) {
        this.spawnPart(camPx, x + 10 + Math.random() * 60, y + 28, -25 + Math.random() * 110, -35 - Math.random() * 90, 0.4 + Math.random() * 0.28, 2 + Math.random() * 1.5, '255,210,80', 0);
      }
      var smoke = lite ? 2 : 7;
      for (i = 0; i < smoke; i++) {
        this.spawnPart(camPx, x + 4, y + 22, -30 - Math.random() * 60, -18 - Math.random() * 28, 0.7 + Math.random() * 0.35, 5.5 + Math.random() * 4.5, '160,110,190', 1.4);
      }
    }
  };

  FX.prototype.onFinish = function () {
    var lite = isLite();
    this.flashAlpha = lite ? 0.25 : 0.75;
    var count = lite ? 22 : 68;
    var cols = ['#00f0ff', '#ff2bd6', '#ffe600', '#39ff14', '#ff8a00'];
    for (var i = 0; i < count; i++) {
      var side = i % 2 === 0 ? 0.25 : 0.75;
      var ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.5;
      var spd = 160 + Math.random() * 260;
      this.confetti.push({
        x: W * side + (Math.random() - 0.5) * 220,
        y: H * 0.45 + (Math.random() - 0.5) * 80,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 10,
        life: 1.6 + Math.random() * 0.9,
        max: 2.5,
        color: cols[i % cols.length]
      });
    }
  };

  FX.prototype.step = function (dt, p, state, camPx, mode) {
    var lite = isLite();
    var fxP = Math.max(0, Math.min(1, p.fx));

    if (this.fovPulse > 0) this.fovPulse = Math.max(0, this.fovPulse - dt * 3.4);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
    if (this.glitchTime > 0) this.glitchTime = Math.max(0, this.glitchTime - dt);

    // Speed lines
    if (state === 'racing' || state === 'finishing') {
      this.lineAcc += fxP * (lite ? 28 : 75) * dt;
      while (this.lineAcc >= 1) {
        this.lineAcc -= 1;
        var col = Math.random() > 0.5 ? '0,240,255' : '255,43,214';
        this.lines.push({
          x: W + 20,
          y: 24 + Math.random() * (H - 44),
          len: 55 + Math.random() * 120,
          v: 950 + Math.random() * 750,
          a: 0.22 + Math.random() * 0.3,
          rgb: col
        });
      }
    }

    // Afterimage trail behind player when boosting
    if (!lite && fxP > 0.25 && (state === 'racing' || state === 'finishing')) {
      this.trailAcc += dt * (18 + fxP * 20);
      if (this.trailAcc >= 1) {
        this.trailAcc = 0;
        this.trails.push({
          wx: ANCHOR + p.fx * 12 - ANCHOR + camPx,
          y: ROAD_TOP + p.lane * LANE_H + 4,
          life: 0.22,
          max: 0.22,
          mode: mode
        });
      }
    }

    var i;
    for (i = this.parts.length - 1; i >= 0; i--) {
      var q = this.parts[i];
      q.life -= dt;
      if (q.life <= 0) { this.parts.splice(i, 1); continue; }
      q.wx += q.vx * dt;
      q.y += q.vy * dt;
    }
    for (i = this.waves.length - 1; i >= 0; i--) {
      var wv = this.waves[i];
      wv.life -= dt;
      if (wv.life <= 0) { this.waves.splice(i, 1); continue; }
    }
    for (i = this.trails.length - 1; i >= 0; i--) {
      var tr = this.trails[i];
      tr.life -= dt;
      if (tr.life <= 0) { this.trails.splice(i, 1); continue; }
    }
    for (i = this.lines.length - 1; i >= 0; i--) {
      var s = this.lines[i];
      s.x -= s.v * dt;
      if (s.x + s.len < 0) this.lines.splice(i, 1);
    }
    for (i = this.pops.length - 1; i >= 0; i--) {
      var pp = this.pops[i];
      pp.life -= dt;
      if (pp.life <= 0) this.pops.splice(i, 1);
    }
    for (i = this.confetti.length - 1; i >= 0; i--) {
      var cf = this.confetti[i];
      cf.life -= dt;
      if (cf.life <= 0) { this.confetti.splice(i, 1); continue; }
      cf.vy += 260 * dt;
      cf.x += cf.vx * dt;
      cf.y += cf.vy * dt;
      cf.rot += cf.vr * dt;
    }
  };

  FX.prototype.drawWorld = function (g, camPx) {
    var i;
    // Shockwaves
    for (i = 0; i < this.waves.length; i++) {
      var wv = this.waves[i];
      var k = 1 - wv.life / wv.max;
      var rad = wv.r + (wv.maxR - wv.r) * k;
      g.strokeStyle = 'rgba(0,240,255,' + ((1 - k) * 0.75) + ')';
      g.lineWidth = 3 * (1 - k) + 1;
      g.beginPath();
      g.ellipse(ANCHOR + (wv.wx - camPx), wv.y, rad * 0.55, rad, 0, 0, Math.PI * 2);
      g.stroke();
    }

    // Afterimage trails
    for (i = 0; i < this.trails.length; i++) {
      var tr = this.trails[i];
      var a = (tr.life / tr.max) * 0.35;
      var tx = ANCHOR + (tr.wx - camPx);
      g.fillStyle = 'rgba(0,240,255,' + a + ')';
      g.fillRect(tx + 4, tr.y + 12, VEH_W - 8, 14);
      g.fillStyle = 'rgba(255,43,214,' + (a * 0.8) + ')';
      g.fillRect(tx + 16, tr.y + 5, VEH_W * 0.55, 8);
    }

    // Particles
    for (i = 0; i < this.parts.length; i++) {
      var q = this.parts[i];
      var ka = q.life / q.max;
      var radP = q.size * (1 + (1 - ka) * q.grow);
      g.fillStyle = 'rgba(' + q.rgb + ',' + (ka * 0.88) + ')';
      g.beginPath();
      g.arc(ANCHOR + (q.wx - camPx), q.y, radP, 0, Math.PI * 2);
      g.fill();
    }
  };

  FX.prototype.drawScreenOverlay = function (g, fxP, jI, font) {
    var lite = isLite();
    var i;

    // Speed lines
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    for (i = 0; i < this.lines.length; i++) {
      var s = this.lines[i];
      g.strokeStyle = 'rgba(' + s.rgb + ',' + (s.a * (0.45 + fxP * 0.55)) + ')';
      g.beginPath();
      g.moveTo(s.x, s.y);
      g.lineTo(s.x + s.len, s.y);
      g.stroke();
    }

    // Boost edge bloom + chromatic aberration (RGB split bars on edges)
    if (fxP > 0.06) {
      var vg = g.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, W * 0.62);
      vg.addColorStop(0, 'rgba(0,240,255,0)');
      vg.addColorStop(1, 'rgba(0,240,255,' + (0.24 * fxP) + ')');
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);

      if (!lite) {
        g.fillStyle = 'rgba(255,43,214,' + (0.14 * fxP) + ')';
        g.fillRect(0, 0, 10 * fxP, H);
        g.fillStyle = 'rgba(0,240,255,' + (0.14 * fxP) + ')';
        g.fillRect(W - 10 * fxP, 0, 10 * fxP, H);
      }
    }

    // Jerk glitch (RGB split + horizontal scanline tear + red flicker)
    if (jI > 0) {
      g.fillStyle = 'rgba(255,56,96,' + (0.16 * jI) + ')';
      g.fillRect(0, 0, W, H);
      if (!lite && this.glitchTime > 0) {
        for (i = 0; i < 6; i++) {
          var gy = Math.random() * H;
          var gh = 4 + Math.random() * 14;
          g.fillStyle = i % 2 === 0 ? 'rgba(0,240,255,0.22)' : 'rgba(255,43,214,0.22)';
          g.fillRect(0, gy, W, gh);
        }
      }
    }

    // Floating pop-ups
    for (i = 0; i < this.pops.length; i++) {
      var pp = this.pops[i];
      var k = pp.life / pp.max;
      var sc = 1 + (1 - k) * 0.25;
      var gx = pp.glitch ? (Math.random() - 0.5) * 6 : 0;
      g.save();
      g.translate(pp.x + gx, pp.y - (1 - k) * 34);
      g.scale(sc, sc);
      g.globalAlpha = Math.min(1, k * 2.2);
      g.font = 'italic 900 22px ' + font;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (pp.glitch) {
        g.fillStyle = 'rgba(0,240,255,0.75)';
        g.fillText(pp.text, -3, 0);
        g.fillStyle = 'rgba(255,43,214,0.75)';
        g.fillText(pp.text, 3, 0);
      }
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(7,0,15,0.9)';
      g.lineJoin = 'round';
      g.strokeText(pp.text, 0, 0);
      g.fillStyle = pp.color;
      g.fillText(pp.text, 0, 0);
      g.restore();
    }

    // Finish confetti
    for (i = 0; i < this.confetti.length; i++) {
      var cf = this.confetti[i];
      g.save();
      g.translate(cf.x, cf.y);
      g.rotate(cf.rot);
      g.globalAlpha = Math.min(1, cf.life / 0.5);
      g.fillStyle = cf.color;
      g.fillRect(-cf.size * 0.5, -cf.size * 0.3, cf.size, cf.size * 0.6);
      g.restore();
    }

    // Camera flash on finish
    if (this.flashAlpha > 0) {
      g.fillStyle = 'rgba(255,255,255,' + this.flashAlpha + ')';
      g.fillRect(0, 0, W, H);
    }
  };

  TD.FX = FX;
  TD.getGlowSprite = getGlowSprite;
  TD.isLiteFX = isLite;
})(typeof window !== 'undefined' ? window : globalThis);
