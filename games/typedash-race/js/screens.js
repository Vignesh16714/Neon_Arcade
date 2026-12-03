/* Dynamic Dash - SVG logo, Title/Mode/Difficulty screens, mini-previews, keyboard nav */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};

  function createLogoSVG(size) {
    var isLarge = size === 'large';
    var uid = isLarge ? 'lg' : 'sm';
    var w = isLarge ? 560 : 230;
    var h = isLarge ? 148 : 54;
    return (
      '<svg class="dd-logo-svg ' + (isLarge ? 'dd-logo-lg' : 'dd-logo-sm') + '" viewBox="0 0 560 148" width="' + w + '" height="' + h + '" role="img" aria-label="Dynamic Dash">' +
        '<defs>' +
          '<linearGradient id="chrome-' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#ffffff"/>' +
            '<stop offset="32%" stop-color="#b8f7ff"/>' +
            '<stop offset="50%" stop-color="#22103f"/>' +
            '<stop offset="64%" stop-color="#ff7ae8"/>' +
            '<stop offset="100%" stop-color="#ffffff"/>' +
          '</linearGradient>' +
          '<linearGradient id="neonEdge-' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#00f0ff"/>' +
            '<stop offset="55%" stop-color="#ff2bd6"/>' +
            '<stop offset="100%" stop-color="#ffe600"/>' +
          '</linearGradient>' +
          '<linearGradient id="sweep-' + uid + '" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0%" stop-color="rgba(255,255,255,0)"/>' +
            '<stop offset="50%" stop-color="rgba(255,255,255,0.85)"/>' +
            '<stop offset="100%" stop-color="rgba(255,255,255,0)"/>' +
          '</linearGradient>' +
          '<filter id="glow-' + uid + '" x="-15%" y="-25%" width="130%" height="150%">' +
            '<feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#ff2bd6" flood-opacity="0.85"/>' +
            '<feDropShadow dx="0" dy="0" stdDeviation="1.5" flood-color="#00f0ff" flood-opacity="0.9"/>' +
          '</filter>' +
          '<clipPath id="clip-' + uid + '">' +
            '<rect x="0" y="0" width="560" height="148"/>' +
          '</clipPath>' +
        '</defs>' +
        '<g clip-path="url(#clip-' + uid + ')" filter="url(#glow-' + uid + ')" class="dd-logo-flicker">' +
          /* speed-streak double chevron >> */
          '<path d="M22 36 L48 56 L22 76 M44 36 L70 56 L44 76" fill="none" stroke="#00f0ff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="M14 56 L46 56" stroke="#ff2bd6" stroke-width="3" stroke-linecap="round" opacity="0.85"/>' +
          /* DYNAMIC (top line) */
          '<g transform="skewX(-12)">' +
            '<text x="96" y="66" font-family="Orbitron, sans-serif" font-weight="900" font-size="54" letter-spacing="4" fill="none" stroke="#ff2bd6" stroke-width="6" opacity="0.7">DYNAMIC</text>' +
            '<text x="96" y="66" font-family="Orbitron, sans-serif" font-weight="900" font-size="54" letter-spacing="4" fill="url(#chrome-' + uid + ')" stroke="#00f0ff" stroke-width="1.6">DYNAMIC</text>' +
          '</g>' +
          /* DASH (offset second line) */
          '<g transform="skewX(-12)">' +
            '<text x="192" y="124" font-family="Orbitron, sans-serif" font-weight="900" font-size="58" letter-spacing="6" fill="none" stroke="#ff2bd6" stroke-width="6" opacity="0.75">DASH</text>' +
            '<text x="192" y="124" font-family="Orbitron, sans-serif" font-weight="900" font-size="58" letter-spacing="6" fill="url(#chrome-' + uid + ')" stroke="url(#neonEdge-' + uid + ')" stroke-width="1.8">DASH</text>' +
          '</g>' +
          /* small car silhouette (bottom left) */
          '<g transform="translate(36, 94)" fill="none" stroke="#ff2bd6" stroke-width="2.2" stroke-linejoin="round">' +
            '<path d="M2 18 L8 10 L26 8 L38 14 L52 15 L55 21 L2 21 Z" fill="rgba(255,43,214,0.2)"/>' +
            '<circle cx="14" cy="22" r="4" fill="#07000f" stroke="#00f0ff" stroke-width="2"/>' +
            '<circle cx="43" cy="22" r="4" fill="#07000f" stroke="#00f0ff" stroke-width="2"/>' +
          '</g>' +
          /* small boat silhouette (right) */
          '<g transform="translate(454, 92)" fill="none" stroke="#00f0ff" stroke-width="2.2" stroke-linejoin="round">' +
            '<path d="M2 18 L52 18 L64 9 L44 9 L36 2 L20 2 L14 9 L0 9 Z" fill="rgba(0,240,255,0.18)"/>' +
            '<path d="M-8 24 Q14 20 34 24 T68 24" stroke="#ff2bd6" stroke-width="1.8" opacity="0.85"/>' +
          '</g>' +
          /* light-sweep highlight */
          '<g class="dd-logo-sweep">' +
            '<rect x="0" y="0" width="90" height="148" fill="url(#sweep-' + uid + ')" transform="skewX(-22)"/>' +
          '</g>' +
        '</g>' +
      '</svg>'
    );
  }

  function stepIndicator(activeStep) {
    var steps = [
      { n: 1, label: 'Mode' },
      { n: 2, label: 'Difficulty' },
      { n: 3, label: 'Race' }
    ];
    var html = '<div class="stepper" aria-label="Setup progress">';
    steps.forEach(function (s, idx) {
      var cls = 'step-item' + (s.n === activeStep ? ' active' : (s.n < activeStep ? ' done' : ''));
      html += '<span class="' + cls + '"><b>' + s.n + '</b> ' + s.label + '</span>';
      if (idx < steps.length - 1) html += '<span class="step-sep" aria-hidden="true"></span>';
    });
    html += '</div>';
    return html;
  }

  var DIFF_META = {
    easy: {
      color: 'cyan',
      expect: 'Lowercase words only',
      bars: 1,
      wpm: '~13 WPM to win'
    },
    medium: {
      color: 'lime',
      expect: 'Longer lowercase sentences',
      bars: 2,
      wpm: '~23 WPM to win'
    },
    hard: {
      color: 'orange',
      expect: 'Caps + punctuation',
      bars: 3,
      wpm: '~35 WPM to win'
    },
    super: {
      color: 'pink',
      expect: 'Caps + punctuation + numbers',
      bars: 4,
      wpm: '~47 WPM to win',
      badge: 'numbers!'
    }
  };

  /* Mini-preview animation for Mode Select cards */
  var previewRaf = 0;
  var previewActive = false;

  function drawMiniStreet(ctx, w, h, t) {
    var sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    sky.addColorStop(0, '#090018');
    sky.addColorStop(0.65, '#42054f');
    sky.addColorStop(1, '#ff2d95');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.56);

    // sun
    var sunY = h * 0.44;
    var sun = ctx.createLinearGradient(0, sunY - 28, 0, sunY + 14);
    sun.addColorStop(0, '#ffe600');
    sun.addColorStop(0.6, '#ff8a00');
    sun.addColorStop(1, '#ff2d95');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(w * 0.5, sunY, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#390445';
    for (var s = 0; s < 4; s++) {
      ctx.fillRect(w * 0.5 - 30, sunY - 2 + s * 6, 60, 2.2);
    }

    // skyline silhouette
    ctx.fillStyle = '#12002b';
    var blds = [18, 34, 24, 42, 20, 38, 28, 46, 22, 32];
    var bx = 0;
    for (var i = 0; i < blds.length; i++) {
      var bh = blds[i];
      ctx.fillRect(bx, h * 0.56 - bh, w / blds.length + 1, bh);
      bx += w / blds.length;
    }

    // road
    ctx.fillStyle = '#0d0321';
    ctx.fillRect(0, h * 0.56, w, h * 0.44);
    ctx.strokeStyle = '#ff2bd6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.56);
    ctx.lineTo(w, h * 0.56);
    ctx.stroke();

    // scrolling neon lane dashes
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    var off = (t * 140) % 44;
    for (var x = -44; x < w + 44; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x - off, h * 0.78);
      ctx.lineTo(x - off + 22, h * 0.78);
      ctx.stroke();
    }

    // neon car
    var cx = w * 0.48 + Math.sin(t * 2.4) * 8;
    var cy = h * 0.68;
    ctx.fillStyle = '#ff2bd6';
    ctx.fillRect(cx - 28, cy + 8, 56, 10);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(cx - 28, cy + 8, 56, 10);
    ctx.fillStyle = '#1d0640';
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 8);
    ctx.lineTo(cx - 8, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx + 22, cy + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // flame
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy + 11);
    ctx.lineTo(cx - 44 - Math.sin(t * 30) * 5, cy + 13);
    ctx.lineTo(cx - 28, cy + 16);
    ctx.fill();
  }

  function drawMiniBoat(ctx, w, h, t) {
    var sky = ctx.createLinearGradient(0, 0, 0, h * 0.54);
    sky.addColorStop(0, '#040014');
    sky.addColorStop(0.7, '#0c164f');
    sky.addColorStop(1, '#00b8d4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.54);

    // moon
    ctx.fillStyle = '#d8fbff';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.28, 20, 0, Math.PI * 2);
    ctx.fill();

    // harbor skyline
    ctx.fillStyle = '#070826';
    for (var i = 0; i < 11; i++) {
      var bh = 14 + ((i * 19) % 28);
      ctx.fillRect(i * (w / 11), h * 0.54 - bh, w / 11 + 1, bh);
    }

    // water
    var wt = ctx.createLinearGradient(0, h * 0.54, 0, h);
    wt.addColorStop(0, '#081b4b');
    wt.addColorStop(1, '#04091e');
    ctx.fillStyle = wt;
    ctx.fillRect(0, h * 0.54, w, h * 0.46);

    // water grid reflection
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
    ctx.lineWidth = 1.2;
    var off = (t * 110) % 36;
    for (var x = -36; x < w + 36; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x - off, h * 0.68);
      ctx.lineTo(x - off + 18, h * 0.68);
      ctx.stroke();
    }

    // neon boat
    var bx = w * 0.48 + Math.sin(t * 2) * 6;
    var by = h * 0.66 + Math.sin(t * 4) * 2.5;
    // wake
    ctx.fillStyle = 'rgba(0, 240, 255, 0.35)';
    ctx.beginPath();
    ctx.moveTo(bx - 24, by + 10);
    ctx.lineTo(bx - 68, by + 4);
    ctx.lineTo(bx - 68, by + 16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0d2252';
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 26, by + 6);
    ctx.lineTo(bx + 22, by + 6);
    ctx.lineTo(bx + 34, by + 1);
    ctx.lineTo(bx + 24, by + 15);
    ctx.lineTo(bx - 22, by + 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function startModePreviews() {
    if (previewActive) return;
    previewActive = true;
    var cStreet = document.getElementById('prevStreet');
    var cBoat = document.getElementById('prevBoat');
    function tick(now) {
      if (!previewActive) return;
      var t = now / 1000;
      if (cStreet) drawMiniStreet(cStreet.getContext('2d'), cStreet.width, cStreet.height, t);
      if (cBoat) drawMiniBoat(cBoat.getContext('2d'), cBoat.width, cBoat.height, t);
      if (!document.body.classList.contains('lite') &&
          !(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        previewRaf = requestAnimationFrame(tick);
      }
    }
    previewRaf = requestAnimationFrame(tick);
  }

  function stopModePreviews() {
    previewActive = false;
    if (previewRaf) cancelAnimationFrame(previewRaf);
    previewRaf = 0;
  }

  function renderTitle(container, opts) {
    container.innerHTML =
      '<div class="title-hero neon-panel">' +
        '<div class="title-sun" aria-hidden="true"></div>' +
        '<div class="title-grid" aria-hidden="true"></div>' +
        '<div class="title-content">' +
          '<div class="title-logo-wrap">' + createLogoSVG('large') + '</div>' +
          '<p class="title-sub">SYNTHWAVE TYPING RACER</p>' +
          '<div class="press-start" aria-hidden="true">PRESS START</div>' +
          '<div class="title-actions">' +
            '<button class="btn btn-start" id="btnTitleStart" type="button">Start</button>' +
            '<button class="btn alt" id="btnTitleStats" type="button">Stats</button>' +
          '</div>' +
          '<div class="title-toggles">' +
            '<button class="btn alt sm" id="btnTitleEffects" type="button">Effects: ' + (opts.lite ? 'Lite' : 'Full') + '</button>' +
            '<button class="btn alt sm" id="btnTitleSound" type="button">Sound: ' + (opts.muted ? 'Off' : 'On') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function renderMode(container, selectedMode) {
    container.innerHTML =
      '<div class="select-screen">' +
        '<div class="select-top">' +
          '<button class="btn alt sm" id="btnModeBack" type="button">&larr; Back</button>' +
          stepIndicator(1) +
        '</div>' +
        '<h1 class="select-title">Select Race Mode</h1>' +
        '<div class="mode-grid" role="listbox" aria-label="Race mode">' +
          '<button type="button" class="mode-card street' + (selectedMode === 'street' ? ' selected' : '') + '" data-mode="street" role="option" aria-selected="' + (selectedMode === 'street') + '">' +
            '<div class="mode-preview"><canvas id="prevStreet" width="320" height="140"></canvas></div>' +
            '<div class="mode-body">' +
              '<span class="mode-tag">NIGHT CITY</span>' +
              '<h2>STREET RACE</h2>' +
              '<p>Burn neon asphalt under the outrun skyline.</p>' +
            '</div>' +
          '</button>' +
          '<button type="button" class="mode-card boat' + (selectedMode === 'boat' ? ' selected' : '') + '" data-mode="boat" role="option" aria-selected="' + (selectedMode === 'boat') + '">' +
            '<div class="mode-preview"><canvas id="prevBoat" width="320" height="140"></canvas></div>' +
            '<div class="mode-body">' +
              '<span class="mode-tag">NEON HARBOR</span>' +
              '<h2>BOAT RACE</h2>' +
              '<p>Carve luminous wakes across the midnight bay.</p>' +
            '</div>' +
          '</button>' +
        '</div>' +
        '<p class="kbd-hint">Use <b>&larr; / &rarr;</b> and <b>Enter</b> to choose, <b>Esc</b> to go back</p>' +
      '</div>';
  }

  function renderDiff(container, selectedDiff, selectedMode) {
    var cards = TD.DIFF_ORDER.map(function (key) {
      var d = TD.DIFFICULTY[key];
      var m = DIFF_META[key];
      var bars = '';
      for (var i = 1; i <= 4; i++) {
        bars += '<span class="bar' + (i <= m.bars ? ' on' : '') + '"></span>';
      }
      return (
        '<button type="button" class="diff-card diff-' + m.color + (selectedDiff === key ? ' selected' : '') + '" data-diff="' + key + '" role="option" aria-selected="' + (selectedDiff === key) + '">' +
          (m.badge ? '<span class="diff-badge">' + m.badge + '</span>' : '') +
          '<h2>' + d.label + '</h2>' +
          '<p class="diff-expect">' + m.expect + '</p>' +
          '<div class="agg-row"><span>Rival pace</span><div class="agg-bars" aria-label="Rival aggression ' + m.bars + ' of 4">' + bars + '</div></div>' +
          '<div class="diff-wpm">' + m.wpm + '</div>' +
        '</button>'
      );
    }).join('');

    container.innerHTML =
      '<div class="select-screen">' +
        '<div class="select-top">' +
          '<button class="btn alt sm" id="btnDiffBack" type="button">&larr; Back</button>' +
          stepIndicator(2) +
        '</div>' +
        '<h1 class="select-title">Select Difficulty <small>(' + (selectedMode === 'boat' ? 'Boat Race' : 'Street Race') + ')</small></h1>' +
        '<div class="diff-grid" role="listbox" aria-label="Difficulty">' + cards + '</div>' +
        '<p class="kbd-hint">Use <b>&larr; / &rarr;</b> and <b>Enter</b> to race, <b>Esc</b> to go back</p>' +
      '</div>';
  }

  TD.Screens = {
    createLogoSVG: createLogoSVG,
    renderTitle: renderTitle,
    renderMode: renderMode,
    renderDiff: renderDiff,
    startModePreviews: startModePreviews,
    stopModePreviews: stopModePreviews
  };
})(typeof window !== 'undefined' ? window : globalThis);
