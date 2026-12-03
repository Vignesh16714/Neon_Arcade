/* Dynamic Dash - Neon Retro (Synthwave / Outrun) Canvas Renderer.
 * Keeps the exact tile-based parallax scrolling system and layer speeds,
 * pre-rendering glows to offscreen sprites for smooth 60fps performance. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};
  var C = TD.CONFIG;
  var W = C.W, H = C.H, TILE = 1000, ROAD_TOP = C.ROAD_TOP, LANE_H = C.LANE_H;
  var VEH_W = C.VEH_W, PPU = C.PPU, ANCHOR = C.ANCHOR;
  var DPR = Math.min(root.devicePixelRatio || 1, 2);
  var FONT = '"Orbitron", "Trebuchet MS", system-ui, sans-serif';
  var MONO = '"JetBrains Mono", ui-monospace, monospace';

  /* ---------- helpers ---------- */
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function mk(w, h) {
    var c = document.createElement('canvas');
    c.width = w * DPR; c.height = h * DPR;
    var g = c.getContext('2d');
    g.scale(DPR, DPR);
    return { c: c, g: g };
  }
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function wrap(x, rad, fn) {
    fn(x);
    if (x + rad > TILE) fn(x - TILE);
    if (x - rad < 0) fn(x + TILE);
  }
  function ordinal(n) { return ['1st', '2nd', '3rd', '4th', '5th'][n - 1] || (n + 'th'); }

  /* Map original palette colors to vibrant neon accents */
  var NEON_MAP = {
    '#2fb35a': ['#39ff14', '57,255,20'],
    '#f2f2f2': ['#00f0ff', '0,240,255'],
    '#2a93b7': ['#00f0ff', '0,240,255'],
    '#e5432b': ['#ff2d95', '255,45,149'],
    '#f2b632': ['#ffe600', '255,230,0'],
    '#8a4fd6': ['#b026ff', '176,38,255'],
    '#2a3640': ['#ff2bd6', '255,43,214'],
    '#e74b3c': ['#ff2d95', '255,45,149'],
    '#2c8fd8': ['#00f0ff', '0,240,255'],
    '#f4f4f4': ['#f4eaff', '244,234,255']
  };
  function neonOf(col) {
    return NEON_MAP[col[0]] || ['#ff2bd6', '255,43,214'];
  }

  /* ---------- static sky + sun/moon ---------- */
  function tileStreetSky() {
    var o = mk(W, H), g = o.g;
    var sk = g.createLinearGradient(0, 0, 0, 250);
    sk.addColorStop(0, '#07000f');
    sk.addColorStop(0.48, '#2b0548');
    sk.addColorStop(0.82, '#b8146b');
    sk.addColorStop(1, '#ff8a00');
    g.fillStyle = sk;
    g.fillRect(0, 0, W, 250);

    // Subtle stars
    var r = rng(42);
    for (var i = 0; i < 65; i++) {
      var sx = r() * W, sy = r() * 145, sr = 0.7 + r() * 1.3;
      g.fillStyle = 'rgba(244,234,255,' + (0.35 + r() * 0.6) + ')';
      circle(g, sx, sy, sr);
    }

    // Striped retro sunset sun
    var sunX = W * 0.5, sunY = 172, sunR = 88;
    var sunGlow = TD.getGlowSprite('255,45,149', 130);
    g.drawImage(sunGlow, sunX - 130, sunY - 130, 260, 260);

    g.save();
    g.beginPath();
    g.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    g.clip();
    var sg = g.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sg.addColorStop(0, '#ffe600');
    sg.addColorStop(0.5, '#ff8a00');
    sg.addColorStop(1, '#ff2d95');
    g.fillStyle = sg;
    g.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);

    // Scanline cuts through lower half of sun
    g.fillStyle = '#36064a';
    for (var c = 0; c < 6; c++) {
      var cy = sunY + 6 + c * 13;
      var ch = 2.5 + c * 1.1;
      g.fillRect(sunX - sunR, cy, sunR * 2, ch);
    }
    g.restore();

    return o.c;
  }

  function tileBoatSky() {
    var o = mk(W, H), g = o.g;
    var sk = g.createLinearGradient(0, 0, 0, 250);
    sk.addColorStop(0, '#040012');
    sk.addColorStop(0.55, '#0b144a');
    sk.addColorStop(0.88, '#134e7a');
    sk.addColorStop(1, '#00c8e8');
    g.fillStyle = sk;
    g.fillRect(0, 0, W, 250);

    var r = rng(99);
    for (var i = 0; i < 75; i++) {
      g.fillStyle = 'rgba(200,248,255,' + (0.3 + r() * 0.65) + ')';
      circle(g, r() * W, r() * 165, 0.7 + r() * 1.2);
    }

    // Glowing harbor moon
    var mx = W * 0.68, my = 112, mr = 58;
    var mGlow = TD.getGlowSprite('0,240,255', 100);
    g.drawImage(mGlow, mx - 100, my - 100, 200, 200);
    var mg = g.createLinearGradient(0, my - mr, 0, my + mr);
    mg.addColorStop(0, '#ffffff');
    mg.addColorStop(0.6, '#b8f7ff');
    mg.addColorStop(1, '#00f0ff');
    g.fillStyle = mg;
    circle(g, mx, my, mr);

    return o.c;
  }

  /* ---------- parallax layers ---------- */
  function tileStarsAndClouds(seed, isBoat) {
    var o = mk(TILE, H), r = rng(seed), g = o.g;
    for (var i = 0; i < 16; i++) {
      var x = r() * TILE, y = 18 + r() * 110;
      var glow = TD.getGlowSprite(isBoat ? '0,240,255' : '255,43,214', 10);
      wrap(x, 12, function (xx) {
        g.drawImage(glow, xx - 10, y - 10, 20, 20);
        g.fillStyle = '#fff';
        circle(g, xx, y, 1.4);
      });
    }
    return o.c;
  }

  function tileSkyline(seed, isBoat) {
    var o = mk(TILE, H), r = rng(seed), g = o.g;
    var x = 0;
    while (x < TILE) {
      var bw = 34 + Math.floor(r() * 34);
      var bh = 62 + Math.floor(r() * 115);
      var topY = 208 - bh;
      (function (bx, w, h, ty) {
        wrap(bx, w + 4, function (xx) {
          g.fillStyle = isBoat ? '#070a26' : '#110326';
          g.fillRect(xx, ty, w, h);
          // Neon roof trim
          g.fillStyle = r() > 0.5 ? 'rgba(0,240,255,0.55)' : 'rgba(255,43,214,0.55)';
          g.fillRect(xx, ty, w, 2);

          // Glowing windows
          var winCol = r() > 0.45 ? 'rgba(0,240,255,0.65)' : (r() > 0.5 ? 'rgba(255,43,214,0.65)' : 'rgba(255,230,0,0.6)');
          g.fillStyle = winCol;
          for (var wy = ty + 8; wy < 196; wy += 11) {
            for (var wx = xx + 5; wx < xx + w - 7; wx += 8) {
              if (r() > 0.42) g.fillRect(wx, wy, 4, 5);
            }
          }
        });
      })(x, bw, bh, topY);
      x += bw + 4;
    }
    return o.c;
  }

  function drawPalm(g, x, baseY, scale, isBoat) {
    g.save();
    g.translate(x, baseY);
    g.scale(scale, scale);
    // Curved trunk
    g.strokeStyle = isBoat ? '#090b29' : '#14032b';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(6, -34, -4, -68);
    g.stroke();

    // Fronds
    var rim = isBoat ? '#00f0ff' : '#ff2bd6';
    for (var a = 0; a < 5; a++) {
      var ang = -Math.PI * 0.9 + a * (Math.PI * 0.42);
      g.strokeStyle = isBoat ? '#090b29' : '#14032b';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-4, -68);
      g.quadraticCurveTo(-4 + Math.cos(ang) * 18, -68 + Math.sin(ang) * 12 - 8, -4 + Math.cos(ang) * 34, -68 + Math.sin(ang) * 20 + 6);
      g.stroke();

      g.strokeStyle = rim;
      g.lineWidth = 1;
      g.stroke();
    }
    g.restore();
  }

  function tileTrees(seed, isBoat) {
    var o = mk(TILE, H), r = rng(seed), g = o.g;
    for (var x = 20; x < TILE; x += 68) {
      var sc = 0.72 + r() * 0.42;
      (function (px, s) {
        wrap(px, 40, function (xx) { drawPalm(g, xx, 206, s, isBoat); });
      })(x + r() * 24, sc);
    }
    return o.c;
  }

  function tileSidewalk() {
    var o = mk(TILE, H), g = o.g, x;
    g.fillStyle = '#180736';
    g.fillRect(0, 198, TILE, 38);
    g.fillStyle = '#ff2bd6';
    g.fillRect(0, 198, TILE, 2.5);

    var lampGlow = TD.getGlowSprite('0,240,255', 26);
    for (x = 0; x < TILE; x += 125) {
      g.fillStyle = '#2d1259';
      g.fillRect(x + 20, 172, 5, 62);
      g.drawImage(lampGlow, x + 22 - 26, 172 - 26, 52, 52);
      g.fillStyle = '#00f0ff';
      g.fillRect(x + 12, 170, 22, 5);
    }
    return o.c;
  }

  function tileRoad() {
    var o = mk(TILE, H), g = o.g, i, x;
    // Neon curb
    for (x = 0; x < TILE; x += 25) {
      g.fillStyle = ((x / 25) % 2 === 0) ? '#ff2bd6' : '#00f0ff';
      g.fillRect(x, 236, 25, 14);
    }
    // Asphalt gradient
    var rd = g.createLinearGradient(0, ROAD_TOP, 0, H);
    rd.addColorStop(0, '#0e0324');
    rd.addColorStop(1, '#19063a');
    g.fillStyle = rd;
    g.fillRect(0, ROAD_TOP, TILE, H - ROAD_TOP);

    // Subtle synthwave grid lines on road
    g.strokeStyle = 'rgba(255,43,214,0.16)';
    g.lineWidth = 1;
    for (x = 0; x < TILE; x += 50) {
      g.beginPath();
      g.moveTo(x, ROAD_TOP);
      g.lineTo(x, H);
      g.stroke();
    }

    // Neon lane dashes
    g.strokeStyle = 'rgba(0,240,255,0.78)';
    g.lineWidth = 2.2;
    g.setLineDash([56, 44]);
    for (i = 1; i < C.LANES; i++) {
      g.beginPath();
      g.moveTo(0, ROAD_TOP + i * LANE_H);
      g.lineTo(TILE, ROAD_TOP + i * LANE_H);
      g.stroke();
    }
    g.setLineDash([]);
    return o.c;
  }

  function tilePier() {
    var o = mk(TILE, H), g = o.g, x;
    g.fillStyle = '#0d1542';
    g.fillRect(0, 196, TILE, 5);
    g.fillRect(0, 212, TILE, 5);
    for (x = 0; x < TILE; x += 20) g.fillRect(x + 4, 194, 5, 34);
    g.fillStyle = '#00f0ff';
    g.fillRect(0, 196, TILE, 2);

    var sd = g.createLinearGradient(0, 228, 0, 252);
    sd.addColorStop(0, '#190e45');
    sd.addColorStop(1, '#0c0626');
    g.fillStyle = sd;
    g.fillRect(0, 228, TILE, 24);
    g.fillStyle = 'rgba(0,240,255,0.28)';
    for (x = 0; x < TILE; x += 50) g.fillRect(x, 228, 2, 24);
    return o.c;
  }

  function tileWater() {
    var o = mk(W, H), g = o.g;
    var wt = g.createLinearGradient(0, 250, 0, H);
    wt.addColorStop(0, '#071c4a');
    wt.addColorStop(1, '#04091f');
    g.fillStyle = wt;
    g.fillRect(0, 250, W, H - 250);
    g.fillStyle = '#00f0ff';
    g.fillRect(0, 250, W, 2.5);
    return o.c;
  }

  function tileBuoys() {
    var o = mk(TILE, H), g = o.g, i, x;
    var cyanGlow = TD.getGlowSprite('0,240,255', 11);
    var pinkGlow = TD.getGlowSprite('255,43,214', 11);
    for (i = 1; i < C.LANES; i++) {
      for (x = 0; x < TILE; x += 50) {
        var isPink = ((x / 50) % 2 === 0);
        var cy = ROAD_TOP + i * LANE_H;
        g.drawImage(isPink ? pinkGlow : cyanGlow, x + 5 - 11, cy - 11, 22, 22);
        g.fillStyle = isPink ? '#ff2bd6' : '#00f0ff';
        circle(g, x + 5, cy, 4);
      }
    }
    return o.c;
  }

  function buildLayers(mode) {
    var T = function (c, k) { return { c: c, k: k, type: 'tile' }; };
    var S = function (c) { return { c: c, k: 0, type: 'static' }; };
    if (mode === 'street') {
      return [
        S(tileStreetSky()),
        T(tileStarsAndClouds(3, false), 0.04),
        T(tileSkyline(7, false), 0.1),
        T(tileTrees(11, false), 0.28),
        T(tileSidewalk(), 0.6),
        T(tileRoad(), 1)
      ];
    }
    return [
      S(tileBoatSky()),
      T(tileStarsAndClouds(9, true), 0.04),
      T(tileSkyline(19, true), 0.1),
      T(tileTrees(23, true), 0.28),
      T(tilePier(), 0.6),
      S(tileWater()),
      { type: 'waves' },
      T(tileBuoys(), 1)
    ];
  }

  function drawTile(g, c, off) {
    off = Math.round(((off % TILE) + TILE) % TILE);
    g.drawImage(c, -off, 0, TILE, H);
    g.drawImage(c, TILE - off - 1, 0, TILE, H);
  }

  function drawWaves(g, cam, t) {
    // Reflected synthwave grid + animated neon water ripples
    g.strokeStyle = 'rgba(0,240,255,0.22)';
    g.lineWidth = 1.6;
    for (var k = 0; k < 6; k++) {
      var base = 272 + k * 34, ph = t * 1.1 + k * 1.7;
      g.beginPath();
      for (var x = 0; x <= W; x += 24) {
        var y = base + Math.sin((x + cam * (0.9 + k * 0.03)) * 0.02 + ph) * 3;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    // Moon reflection shimmer
    g.fillStyle = 'rgba(0,240,255,0.12)';
    for (var r = 0; r < 5; r++) {
      var rw = 52 - r * 7 + Math.sin(t * 3 + r) * 6;
      g.fillRect(W * 0.68 - rw / 2, 258 + r * 14, rw, 3);
    }
  }

  /* ---------- start / finish gates ---------- */
  function checker(g, x, cols, size) {
    var rows = Math.ceil((H - ROAD_TOP) / size);
    for (var c = 0; c < cols; c++) for (var r = 0; r < rows; r++) {
      g.fillStyle = ((c + r) % 2 === 0) ? '#07000f' : '#00f0ff';
      g.fillRect(x + c * size, ROAD_TOP + r * size, size, Math.min(size, H - ROAD_TOP - r * size));
    }
  }
  function gate(g, x, label, cols) {
    if (x < -80 || x > W + 80) return;
    checker(g, x, cols, 14);
    var px = x + (cols * 14) / 2;
    g.fillStyle = '#00f0ff';
    g.fillRect(px - 38, ROAD_TOP - 46, 3, 48);
    g.fillRect(px + 35, ROAD_TOP - 46, 3, 48);
    g.fillStyle = '#12002b';
    g.strokeStyle = '#ff2bd6';
    g.lineWidth = 2;
    rr(g, px - 46, ROAD_TOP - 66, 92, 24, 6);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.font = 'italic 900 13px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, px, ROAD_TOP - 53);
  }

  /* ---------- vehicles ---------- */
  function wheel(g, cx, cy, rot, rimCol) {
    g.fillStyle = '#090014'; circle(g, cx, cy, 7.5);
    g.strokeStyle = rimCol; g.lineWidth = 1.6;
    g.beginPath(); g.arc(cx, cy, 5.2, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#f4eaff'; g.lineWidth = 1.2; g.beginPath();
    for (var k = 0; k < 3; k++) {
      var a = rot + k * Math.PI / 3;
      g.moveTo(cx + Math.cos(a) * 3.4, cy + Math.sin(a) * 3.4);
      g.lineTo(cx - Math.cos(a) * 3.4, cy - Math.sin(a) * 3.4);
    }
    g.stroke();
  }

  function flame(g, x, y, len, wid) {
    var gr = g.createLinearGradient(x - len, 0, x, 0);
    gr.addColorStop(0, 'rgba(255,43,214,0)');
    gr.addColorStop(0.45, 'rgba(255,43,214,0.88)');
    gr.addColorStop(0.8, 'rgba(0,240,255,0.95)');
    gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x, y - wid);
    g.quadraticCurveTo(x - len * 0.6, y - wid * 0.55, x - len, y);
    g.quadraticCurveTo(x - len * 0.6, y + wid * 0.55, x, y + wid);
    g.closePath();
    g.fill();

    // Hot white core
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(x, y - wid * 0.35);
    g.lineTo(x - len * 0.42, y);
    g.lineTo(x, y + wid * 0.35);
    g.closePath();
    g.fill();
  }

  function shakeOf(t, jI) {
    return { x: Math.sin(t * 70) * 7 * jI, y: Math.sin(t * 93 + 1) * 3 * jI, r: Math.sin(t * 55) * 0.06 * jI };
  }

  function drawCar(g, x, y, col, o) {
    o = o || {};
    var w = VEH_W, fx = o.fx || 0, jI = o.jerkI || 0, t = o.t || 0, rot = o.rot || 0;
    var n = neonOf(col), neonCol = n[0], neonRgb = n[1];
    var s = shakeOf(t, jI), lean = -fx * 0.03 + s.r;

    g.save();
    // Underglow (pre-rendered sprite)
    var ug = TD.getGlowSprite(neonRgb, 32);
    g.drawImage(ug, x + w * 0.5 - 42, y + 18, 84, 24);

    g.translate(x + w * 0.5 + s.x, y + 20 + s.y);
    g.rotate(lean);
    g.translate(-(x + w * 0.5), -(y + 20));

    // Boost flame (player or boosting rival)
    if (fx > 0.04) {
      var fl = (16 + fx * 56) * (0.85 + 0.15 * Math.sin(t * 60 + x));
      flame(g, x + 1, y + 20, fl, 4 + fx * 3.5);
    }

    // Headlight beam
    if (o.moving) {
      var hl = g.createLinearGradient(x + w, 0, x + w + 56, 0);
      hl.addColorStop(0, 'rgba(0,240,255,0.35)');
      hl.addColorStop(1, 'rgba(0,240,255,0)');
      g.fillStyle = hl;
      g.beginPath();
      g.moveTo(x + w - 2, y + 16);
      g.lineTo(x + w + 56, y + 6);
      g.lineTo(x + w + 56, y + 28);
      g.lineTo(x + w - 2, y + 22);
      g.closePath();
      g.fill();
    }

    // Cabin
    g.fillStyle = '#120429';
    g.strokeStyle = neonCol;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x + w * 0.22, y + 13);
    g.lineTo(x + w * 0.36, y + 2);
    g.lineTo(x + w * 0.68, y + 2);
    g.lineTo(x + w * 0.86, y + 13);
    g.closePath();
    g.fill();
    g.stroke();

    // Windshield
    g.fillStyle = 'rgba(0,240,255,0.35)';
    g.beginPath();
    g.moveTo(x + w * 0.27, y + 12);
    g.lineTo(x + w * 0.38, y + 4.5);
    g.lineTo(x + w * 0.66, y + 4.5);
    g.lineTo(x + w * 0.8, y + 12);
    g.closePath();
    g.fill();

    // Dark body + neon outline
    g.fillStyle = '#1a0738';
    g.strokeStyle = neonCol;
    g.lineWidth = 2;
    rr(g, x, y + 11, w, 18, 7);
    g.fill();
    g.stroke();

    // Side neon stripe
    g.fillStyle = neonCol;
    g.fillRect(x + 8, y + 16, w - 24, 2);

    // Headlight & taillight
    g.fillStyle = '#b8f7ff';
    g.fillRect(x + w - 6, y + 15, 5, 4);
    g.fillStyle = '#ff2d95';
    g.fillRect(x + 1, y + 15, 4, 5);

    wheel(g, x + w * 0.24, y + 29, rot, neonCol);
    wheel(g, x + w * 0.78, y + 29, rot, neonCol);

    if (jI > 0) {
      g.fillStyle = 'rgba(255,56,96,' + (0.55 * jI) + ')';
      rr(g, x, y + 11, w, 18, 7);
      g.fill();
    }
    g.restore();
  }

  function drawBoat(g, x, y, col, o) {
    o = o || {};
    var w = VEH_W, fx = o.fx || 0, jI = o.jerkI || 0, t = o.t || 0, moving = o.moving;
    var n = neonOf(col), neonCol = n[0], neonRgb = n[1];
    var s = shakeOf(t, jI), lean = -fx * 0.045 + s.r;
    var by = y + Math.sin(t * 3 + (o.lane || 0) * 1.7) * 1.2;

    g.save();
    if (moving) {
      var wl = 56 + fx * 74;
      g.fillStyle = 'rgba(' + neonRgb + ',' + (0.28 + fx * 0.22) + ')';
      g.beginPath();
      g.moveTo(x + 6, by + 22);
      g.lineTo(x - wl, by + 13 - fx * 4);
      g.lineTo(x - wl, by + 32 + fx * 4);
      g.lineTo(x + 6, by + 27);
      g.closePath();
      g.fill();
    }

    g.translate(x + w * 0.5 + s.x, by + 18 + s.y);
    g.rotate(lean);
    g.translate(-(x + w * 0.5), -(by + 18));

    if (fx > 0.04) flame(g, x + 3, by + 18, (14 + fx * 42) * (0.85 + 0.15 * Math.sin(t * 60)), 3 + fx * 3);

    // Hull
    g.fillStyle = '#0b1238';
    g.strokeStyle = neonCol;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, by + 14);
    g.lineTo(x + w * 0.75, by + 14);
    g.lineTo(x + w + 8, by + 7);
    g.lineTo(x + w * 0.9, by + 25);
    g.lineTo(x + 6, by + 25);
    g.quadraticCurveTo(x - 2, by + 25, x, by + 14);
    g.closePath();
    g.fill();
    g.stroke();

    // Neon hull stripe
    g.fillStyle = neonCol;
    g.fillRect(x + 6, by + 17, w * 0.78, 2);

    // Cabin
    g.fillStyle = '#141f52';
    g.beginPath();
    g.moveTo(x + w * 0.28, by + 14);
    g.lineTo(x + w * 0.38, by + 3);
    g.lineTo(x + w * 0.62, by + 3);
    g.lineTo(x + w * 0.74, by + 14);
    g.closePath();
    g.fill();
    g.stroke();

    // Cockpit glass
    g.fillStyle = 'rgba(0,240,255,0.45)';
    g.beginPath();
    g.moveTo(x + w * 0.45, by + 12);
    g.lineTo(x + w * 0.5, by + 5.5);
    g.lineTo(x + w * 0.62, by + 5.5);
    g.lineTo(x + w * 0.7, by + 12);
    g.closePath();
    g.fill();

    if (jI > 0) {
      g.fillStyle = 'rgba(255,56,96,' + (0.5 * jI) + ')';
      g.fillRect(x, by + 14, w, 11);
    }
    g.restore();
  }

  function tagShape(g, x0, x1, cy, fill, stroke) {
    g.fillStyle = fill;
    g.strokeStyle = stroke;
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x0 + 2, cy - 11);
    g.lineTo(x1 - 9, cy - 11);
    g.lineTo(x1 - 2, cy);
    g.lineTo(x1 - 9, cy + 11);
    g.lineTo(x0 + 2, cy + 11);
    g.closePath();
    g.fill();
    g.stroke();
  }

  function drawTag(g, r, x, y) {
    var label = (r.finishTime != null && r.pos >= C.RACE_LENGTH ? ordinal(r.rank) + '  ' : '') + (r.isPlayer ? ('#' + r.rank + '  YOU') : r.name);
    g.font = 'italic 700 13px ' + FONT;
    var w = g.measureText(label).width + 28, x1 = x - 8, x0 = x1 - w, cy = y + 19;
    tagShape(g, x0, x1, cy, r.isPlayer ? 'rgba(0,240,255,0.2)' : 'rgba(7,0,15,0.84)', r.isPlayer ? '#00f0ff' : 'rgba(255,43,214,0.55)');
    g.fillStyle = r.isPlayer ? '#00f0ff' : '#f4eaff';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText(label, x1 - 15, cy + 1);
  }

  function drawEdgeTag(g, r, side, y, gap) {
    var label = (side > 0 ? r.name + '  +' + gap + 'm  \u25B6' : '\u25C0  ' + r.name + '  -' + gap + 'm');
    g.font = '700 12px ' + FONT;
    var w = g.measureText(label).width + 18, x0 = side > 0 ? W - w - 6 : 6, cy = y + 19;
    g.fillStyle = 'rgba(7,0,15,0.88)';
    g.strokeStyle = '#ff2bd6';
    g.lineWidth = 1.2;
    rr(g, x0, cy - 11, w, 22, 11);
    g.fill();
    g.stroke();
    g.fillStyle = '#f4eaff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x0 + w / 2, cy + 1);
  }

  /* ---------- Renderer ---------- */
  function Renderer(canvas) {
    this.canvas = canvas;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    this.g = canvas.getContext('2d');
    this.g.setTransform(DPR, 0, 0, DPR, 0, 0);
    this.layers = {};
    this.fx = new TD.FX();
    this.camPx = 0;
  }

  Renderer.prototype.layersFor = function (mode) {
    if (!this.layers[mode]) this.layers[mode] = buildLayers(mode);
    return this.layers[mode];
  };

  Renderer.prototype.onWord = function (p, ok) {
    this.fx.onWord(p, ok, this.camPx);
  };

  Renderer.prototype.onFinish = function () {
    this.fx.onFinish();
  };

  Renderer.prototype.clearEffects = function () {
    this.fx.clear();
  };

  Renderer.prototype.draw = function (f) {
    var g = this.g, race = f.race, p = race.player, mode = f.mode, t = f.now, dt = f.dt;
    var cam = p.pos * PPU;
    this.camPx = cam;
    var jI = p.jerk > 0 ? p.jerk / C.JERK_TIME : 0;

    this.fx.step(dt, p, f.state, cam, mode);

    g.save();
    g.clearRect(0, 0, W, H);

    // Subtle FOV zoom pulse on boost
    if (this.fx.fovPulse > 0) {
      var zoom = 1 + this.fx.fovPulse * 0.018;
      g.translate(W / 2, H / 2);
      g.scale(zoom, zoom);
      g.translate(-W / 2, -H / 2);
    }

    if (jI > 0) g.translate(Math.sin(t * 83) * 4 * jI, Math.cos(t * 71) * 3 * jI);

    /* scenery */
    this.layersFor(mode).forEach(function (L) {
      if (L.type === 'static') g.drawImage(L.c, 0, 0, W, H);
      else if (L.type === 'waves') drawWaves(g, cam, t);
      else drawTile(g, L.c, cam * L.k);
    });

    /* start and finish */
    gate(g, ANCHOR - cam - 20, 'START', 2);
    gate(g, ANCHOR + (race.D - p.pos) * PPU + VEH_W - 6, 'FINISH', 3);

    /* world-space FX (shockwaves, afterimages, particles) */
    this.fx.drawWorld(g, cam);

    /* vehicles, back to front by lane */
    var order = race.racers.slice().sort(function (a, b) { return a.lane - b.lane; });
    var moving = f.state === 'racing' || f.state === 'finishing';
    order.forEach(function (r) {
      var y = ROAD_TOP + r.lane * LANE_H + 4;
      var sx = ANCHOR + (r.pos - p.pos) * PPU + r.fx * 12;
      var vis = sx > -VEH_W - 40 && sx < W + 40;
      if (!vis) {
        var gap = Math.round(Math.abs(r.pos - p.pos));
        drawEdgeTag(g, r, sx > 0 ? 1 : -1, y, gap);
        return;
      }
      var o = { t: t + r.lane, fx: r.fx, jerkI: r.isPlayer ? jI : 0, rot: r.pos * PPU * 0.22, moving: moving, lane: r.lane };
      if (mode === 'street') drawCar(g, sx, y, r.color, o);
      else drawBoat(g, sx, y, r.color, o);
      drawTag(g, r, sx, y);
    });

    /* screen-space FX (speed lines, bloom, glitch, pop-ups, confetti, flash) */
    this.fx.drawScreenOverlay(g, clamp(p.fx, 0, 1), jI, FONT);
    g.restore();

    /* steady HUD (not shaken) */
    this.drawProgress(g, race);
    this.drawSpeedo(g, p);
  };

  Renderer.prototype.drawProgress = function (g, race) {
    var x0 = 318, x1 = 682, y = 24;
    g.fillStyle = 'rgba(7,0,15,0.82)';
    g.strokeStyle = 'rgba(0,240,255,0.45)';
    g.lineWidth = 1.5;
    rr(g, x0 - 16, y - 13, x1 - x0 + 32, 26, 13);
    g.fill();
    g.stroke();

    // Track line
    g.fillStyle = 'rgba(255,43,214,0.35)';
    g.fillRect(x0, y - 2, x1 - x0, 4);

    // Checkered neon finish flag at end of track
    for (var fr = 0; fr < 3; fr++) {
      for (var fc = 0; fc < 2; fc++) {
        g.fillStyle = (fr + fc) % 2 === 0 ? '#00f0ff' : '#07000f';
        g.fillRect(x1 - 2 + fc * 4, y - 6 + fr * 4, 4, 4);
      }
    }

    var list = race.racers.slice().sort(function (a, b) { return (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0); });
    list.forEach(function (r) {
      var px = x0 + clamp(r.pos / race.D, 0, 1) * (x1 - x0);
      var nc = neonOf(r.color)[0];
      if (r.isPlayer) {
        g.fillStyle = '#ffffff';
        circle(g, px, y, 8);
      }
      g.fillStyle = r.isPlayer ? '#00f0ff' : nc;
      circle(g, px, y, r.isPlayer ? 5.5 : 4.5);
    });
  };

  Renderer.prototype.drawSpeedo = function (g, p) {
    var x = (W - 180) / 2, y = 44, w = 180, h = 56;
    g.fillStyle = 'rgba(7,0,15,0.85)';
    g.strokeStyle = p.fx > 0.08 ? '#ff2bd6' : 'rgba(0,240,255,0.45)';
    g.lineWidth = 1.5;
    rr(g, x, y, w, h, 10);
    g.fill();
    g.stroke();

    var kmh = Math.round(p.speed * C.KMH), boosting = p.fx > 0.08;
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.font = '700 28px ' + MONO;
    g.fillStyle = boosting ? '#ffe600' : '#00f0ff';
    g.fillText(String(kmh), x + 12, y + 32);

    var nw = g.measureText(String(kmh)).width;
    g.font = '700 11px ' + FONT;
    g.fillStyle = '#9b86c9';
    g.fillText('KM/H', x + 16 + nw, y + 31);

    if (p.combo >= 2) {
      g.textAlign = 'right';
      g.fillStyle = p.combo >= 6 ? '#ff2bd6' : (p.combo >= 3 ? '#ffe600' : '#39ff14');
      g.font = 'italic 900 12px ' + FONT;
      g.fillText('x' + p.combo, x + w - 12, y + 30);
    }

    var frac = clamp(p.boostTime / C.BOOST.maxStock, 0, 1);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    rr(g, x + 12, y + 40, w - 24, 7, 3.5);
    g.fill();
    if (frac > 0) {
      var bg = g.createLinearGradient(x + 12, 0, x + w - 12, 0);
      bg.addColorStop(0, '#00f0ff');
      bg.addColorStop(1, '#ff2bd6');
      g.fillStyle = bg;
      rr(g, x + 12, y + 40, (w - 24) * frac, 7, 3.5);
      g.fill();
    }
  };

  Renderer.prototype.icon = function (mode, color) {
    var o = mk(100, 44);
    if (mode === 'street') drawCar(o.g, 8, 3, color, {});
    else drawBoat(o.g, 8, 3, color, {});
    return o.c.toDataURL();
  };

  TD.Renderer = Renderer;
  TD.ordinal = ordinal;
})(typeof window !== 'undefined' ? window : globalThis);
