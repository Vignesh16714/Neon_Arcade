/* Dynamic Dash - game flow, screen navigation, typing input, audio/FX toggles & stats. */
(function () {
  'use strict';
  var TD = window.TD, C = TD.CONFIG, STEP = C.STEP;
  var $ = function (id) { return document.getElementById(id); };

  var els = {
    headerLogo: $('headerLogo'),
    btnHome: $('btnHome'),
    tabTitle: $('tabTitle'),
    tabPlay: $('tabPlay'),
    tabStats: $('tabStats'),
    btnHdrEffects: $('btnHdrEffects'),
    btnHdrSound: $('btnHdrSound'),

    titleView: $('titleView'),
    modeView: $('modeView'),
    diffView: $('diffView'),
    playView: $('playView'),
    resultsView: $('resultsView'),
    statsView: $('statsView'),

    raceMeta: $('raceMeta'),
    wpm: $('wpm'),
    timer: $('timer'),
    countdownBig: $('countdownBig'),
    banner: $('banner'),
    overlay: $('overlay'),
    lampR: $('lampR'),
    lampA: $('lampA'),
    lampG: $('lampG'),
    sig: $('sig'),
    typebar: $('typebar'),
    words: $('words'),
    track: $('track'),
    input: $('typeInput'),
    combo: $('combo'),
    resBox: $('resBox'),
    statsBox: $('statsBox')
  };

  /* ---------- localStorage migration (typedash2.* -> dynamicdash.*) ---------- */
  function migrateStorage() {
    try {
      if (!localStorage.getItem('dynamicdash.diff') && localStorage.getItem('typedash2.diff')) {
        localStorage.setItem('dynamicdash.diff', localStorage.getItem('typedash2.diff'));
      }
      if (!localStorage.getItem('dynamicdash.stats') && localStorage.getItem('typedash2.stats')) {
        localStorage.setItem('dynamicdash.stats', localStorage.getItem('typedash2.stats'));
      }
    } catch (e) {}
  }
  migrateStorage();

  function load(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function loadStats() {
    try {
      var s = JSON.parse(localStorage.getItem('dynamicdash.stats'));
      if (s && typeof s.races === 'number' && Array.isArray(s.recent)) return s;
    } catch (e) {}
    return { races: 0, wins: 0, best: 0, sum: 0, money: 0, points: 0, recent: [] };
  }
  function saveStats() { try { localStorage.setItem('dynamicdash.stats', JSON.stringify(stats)); } catch (e) {} }

  /* ---------- state ---------- */
  var renderer = new TD.Renderer($('scene'));
  var G = {
    mode: load('dynamicdash.mode', 'street'),
    diff: load('dynamicdash.diff', 'easy'),
    lite: load('dynamicdash.effects', 'full') === 'lite',
    state: 'idle',
    view: 'title',
    race: null,
    player: null,
    stream: null,
    words: [],
    idx: 0,
    correctChars: 0,
    wordsDone: 0,
    wordsOk: 0,
    cdStart: 0,
    cdStep: -1,
    finishAt: 0,
    acc: 0,
    lastNow: 0,
    results: null
  };
  if (G.mode !== 'street' && G.mode !== 'boat') G.mode = 'street';
  if (!TD.DIFFICULTY[G.diff]) G.diff = 'easy';
  var stats = loadStats();

  /* ---------- header & toggles ---------- */
  els.headerLogo.innerHTML = TD.Screens.createLogoSVG('compact');

  function applyEffectsMode() {
    document.body.classList.toggle('lite', G.lite);
    els.btnHdrEffects.textContent = 'FX: ' + (G.lite ? 'Lite' : 'Full');
    var tBtn = $('btnTitleEffects');
    if (tBtn) tBtn.textContent = 'Effects: ' + (G.lite ? 'Lite' : 'Full');
  }
  function toggleEffects() {
    G.lite = !G.lite;
    save('dynamicdash.effects', G.lite ? 'lite' : 'full');
    applyEffectsMode();
    TD.Audio.click();
  }
  function applySoundState() {
    var m = TD.Audio.isMuted();
    els.btnHdrSound.textContent = 'Sound: ' + (m ? 'Off' : 'On');
    var tBtn = $('btnTitleSound');
    if (tBtn) tBtn.textContent = 'Sound: ' + (m ? 'Off' : 'On');
  }
  function toggleSound() {
    TD.Audio.toggle();
    applySoundState();
    TD.Audio.click();
  }
  applyEffectsMode();
  applySoundState();

  els.btnHdrEffects.addEventListener('click', toggleEffects);
  els.btnHdrSound.addEventListener('click', toggleSound);

  /* ---------- formatting helpers ---------- */
  function levelOf(p) { return Math.floor(p / 400) + 1; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtTime(s) {
    var m = Math.floor(s / 60), sec = Math.floor(s % 60), t = Math.floor((s * 10) % 10);
    return m + ':' + (sec < 10 ? '0' : '') + sec + '<small>.' + t + '</small>';
  }
  function fmtLong(s) {
    var m = Math.floor(s / 60), sec = Math.floor(s % 60), cs = Math.floor((s * 100) % 100);
    return m + ':' + (sec < 10 ? '0' : '') + sec + '.' + (cs < 10 ? '0' : '') + cs;
  }
  function ordinal(n) { return TD.ordinal(n); }
  function canType() { return G.state === 'racing' && G.view === 'play'; }

  /* ---------- view switching ---------- */
  var VIEWS = {
    title: els.titleView,
    mode: els.modeView,
    diff: els.diffView,
    play: els.playView,
    results: els.resultsView,
    stats: els.statsView
  };

  function setView(v) {
    G.view = v;
    TD.Screens.stopModePreviews();

    Object.keys(VIEWS).forEach(function (k) {
      var el = VIEWS[k];
      el.hidden = (k !== v);
      el.classList.remove('screen-enter');
    });
    var active = VIEWS[v];
    if (active) {
      void active.offsetWidth;
      active.classList.add('screen-enter');
    }

    els.tabTitle.setAttribute('aria-current', v === 'title' ? 'page' : 'false');
    els.tabPlay.setAttribute('aria-current', (v === 'mode' || v === 'diff' || v === 'play' || v === 'results') ? 'page' : 'false');
    els.tabStats.setAttribute('aria-current', v === 'stats' ? 'page' : 'false');

    if (v === 'title') {
      resetToIdleStateOnly();
      TD.Screens.renderTitle(els.titleView, { lite: G.lite, muted: TD.Audio.isMuted() });
      $('btnTitleStart').addEventListener('click', function () { TD.Audio.click(); setView('mode'); });
      $('btnTitleStats').addEventListener('click', function () { TD.Audio.click(); setView('stats'); });
      $('btnTitleEffects').addEventListener('click', toggleEffects);
      $('btnTitleSound').addEventListener('click', toggleSound);
    } else if (v === 'mode') {
      resetToIdleStateOnly();
      TD.Screens.renderMode(els.modeView, G.mode);
      TD.Screens.startModePreviews();
      $('btnModeBack').addEventListener('click', function () { TD.Audio.click(); setView('title'); });
      Array.prototype.forEach.call(els.modeView.querySelectorAll('.mode-card'), function (card) {
        card.addEventListener('click', function () {
          G.mode = card.getAttribute('data-mode');
          save('dynamicdash.mode', G.mode);
          TD.Audio.click();
          setView('diff');
        });
      });
    } else if (v === 'diff') {
      resetToIdleStateOnly();
      TD.Screens.renderDiff(els.diffView, G.diff, G.mode);
      $('btnDiffBack').addEventListener('click', function () { TD.Audio.click(); setView('mode'); });
      Array.prototype.forEach.call(els.diffView.querySelectorAll('.diff-card'), function (card) {
        card.addEventListener('click', function () {
          G.diff = card.getAttribute('data-diff');
          save('dynamicdash.diff', G.diff);
          TD.Audio.click();
          setView('play');
          startRace();
        });
      });
    } else if (v === 'play') {
      updateRaceMeta();
      if (!G.race) resetToIdle();
    } else if (v === 'stats') {
      resetToIdleStateOnly();
      renderStats();
    }
    window.scrollTo(0, 0);
  }

  function updateRaceMeta() {
    var d = TD.DIFFICULTY[G.diff];
    els.raceMeta.textContent = (G.mode === 'boat' ? 'Boat Race' : 'Street Race') + ' \u2022 ' + d.label;
  }

  /* ---------- words panel ---------- */
  function resetWords() {
    G.stream = TD.Texts.stream(G.diff);
    G.words = []; G.idx = 0;
    els.track.innerHTML = '';
    els.track.style.transform = 'translateY(0)';
    appendWords(40);
    markCurrent('');
  }
  function appendWords(min) {
    while (G.words.length - G.idx < min) {
      var s = G.stream.next(), frag = document.createDocumentFragment();
      s.forEach(function (tok) {
        var el = document.createElement('span');
        el.className = 'w'; el.textContent = tok;
        frag.appendChild(el); G.words.push({ text: tok, el: el });
      });
      els.track.appendChild(frag);
    }
  }
  function markCurrent(typed) {
    var w = G.words[G.idx];
    if (!w) return;
    var n = Math.max(typed.length, w.text.length), html = '';
    for (var i = 0; i < n; i++) {
      var ch = i < w.text.length ? w.text[i] : typed[i], cls = 'ch';
      if (i < typed.length) cls += (typed[i] === w.text[i]) ? ' ok' : ' bad';
      else if (i === typed.length) cls += ' cur';
      html += '<span class="' + cls + '">' + esc(ch) + '</span>';
    }
    w.el.className = 'w cur';
    w.el.innerHTML = html;
    scrollWords();
  }
  function scrollWords() {
    var w = G.words[G.idx];
    if (!w) return;
    var lineH = w.el.offsetHeight || 30;
    els.track.style.transform = 'translateY(' + (-Math.max(0, w.el.offsetTop - lineH)) + 'px)';
  }

  /* ---------- race flow ---------- */
  function setLamps(r, a, g) {
    els.lampR.classList.toggle('on', r);
    els.lampA.classList.toggle('on', a);
    els.lampG.classList.toggle('on', g);
  }
  function setSignal(text, cls) {
    els.sig.textContent = text;
    els.sig.className = 'sig' + (cls ? ' ' + cls : '');
  }
  function setBanner(text) {
    if (text) { els.banner.textContent = text; els.banner.hidden = false; }
    else els.banner.hidden = true;
  }
  function setCountdownBig(text) {
    if (!text) { els.countdownBig.hidden = true; return; }
    els.countdownBig.textContent = text;
    els.countdownBig.hidden = false;
    els.countdownBig.style.animation = 'none';
    void els.countdownBig.offsetWidth;
    els.countdownBig.style.animation = '';
  }

  function newRace() {
    G.race = TD.Race.create(G.diff, G.mode);
    G.player = G.race.player;
    G.correctChars = 0; G.wordsDone = 0; G.wordsOk = 0;
    G.cdStep = -1;
    renderer.clearEffects();
    els.input.value = '';
    setCombo();
    resetWords();
  }
  function resetToIdleStateOnly() {
    G.state = 'idle';
    setCountdownBig('');
  }
  function resetToIdle() {
    G.state = 'idle';
    newRace();
    els.words.classList.add('idle');
    els.input.placeholder = 'Press Start race';
    setLamps(false, false, false);
    setSignal('Ready', '');
    setBanner('');
    setCountdownBig('');
    els.wpm.textContent = '0';
    els.timer.innerHTML = fmtTime(0);
    showOverlay();
  }

  function startRace() {
    updateRaceMeta();
    newRace();
    G.state = 'countdown';
    G.cdStart = performance.now();
    G.cdStep = -1;
    els.words.classList.remove('idle');
    els.input.placeholder = 'Wait for the green light...';
    hideOverlay();
    els.resultsView.hidden = true;
    els.playView.hidden = false;
    setLamps(false, false, false);
    setSignal('Wait', 'wait');
    setBanner('Get ready!');
    els.wpm.textContent = '0';
    els.timer.innerHTML = fmtTime(0);
    els.input.focus();
  }

  function goRace() {
    G.state = 'racing';
    setLamps(false, false, true);
    setSignal('Type!', 'go');
    setCountdownBig('GO!');
    TD.Audio.countdown(0);
    setTimeout(function () { if (G.state === 'racing') setCountdownBig(''); }, 550);
    setBanner('Go! Type the word and press Space');
    els.input.placeholder = 'Type the highlighted word, then press Space';
    els.input.value = '';
    els.input.focus();
  }

  function onPlayerFinish() {
    var race = G.race, p = G.player;
    G.state = 'finishing';
    G.finishAt = performance.now();
    p.boostTime = 0;
    TD.Race.settle(race);
    renderer.onFinish();
    els.input.blur();
    els.input.value = '';
    els.input.placeholder = 'Finished!';

    var sorted = race.racers.slice().sort(function (a, b) { return a.finishTime - b.finishTime; });
    sorted.forEach(function (r, i) { r.place = i + 1; });

    var diff = TD.DIFFICULTY[G.diff];
    var time = p.finishTime;
    var wpm = G.correctChars / 5 / (time / 60);
    var acc = G.wordsDone ? Math.round(G.wordsOk / G.wordsDone * 100) : 100;
    var money = Math.round(((6 - p.place) * 120 + Math.round(wpm * 10)) * diff.reward);
    var points = Math.round((Math.round(wpm * acc / 100 * 9) + (p.place === 1 ? 100 : 0)) * diff.reward);
    var oldLevel = levelOf(stats.points);
    stats.money += money;
    stats.points += points;
    var rounded = Math.round(wpm), newBest = rounded > stats.best;
    stats.races++;
    stats.sum += rounded;
    if (p.place === 1) stats.wins++;
    if (newBest) stats.best = rounded;
    stats.recent.unshift({ wpm: rounded, acc: acc, place: p.place, mode: G.mode, diff: G.diff, time: time });
    stats.recent = stats.recent.slice(0, 10);
    saveStats();

    G.results = {
      order: sorted, wpm: wpm, acc: acc, money: money, points: points,
      newBest: newBest, levelUp: levelOf(stats.points) > oldLevel
    };
    TD.Audio.finish(p.place === 1);
    setLamps(false, false, false);
    setSignal('Done', '');
    setBanner(p.place === 1 ? 'WINNER! 1ST PLACE!' : 'FINISH! ' + ordinal(p.place).toUpperCase() + ' PLACE');
    els.wpm.textContent = rounded;
    els.timer.innerHTML = fmtTime(time);
  }

  /* ---------- typing ---------- */
  function submitWord(typed) {
    var w = G.words[G.idx];
    if (!w) return;
    var ok = (typed === w.text);
    w.el.className = 'w ' + (ok ? 'ok' : 'bad');
    w.el.textContent = w.text;
    G.wordsDone++;
    if (ok) { G.wordsOk++; G.correctChars += w.text.length + 1; }
    TD.Race.playerWord(G.player, w.text.length, ok);
    renderer.onWord(G.player, ok);
    if (ok) TD.Audio.boost(G.player.combo);
    else TD.Audio.miss();
    G.idx++;
    appendWords(40);
    markCurrent('');
    flash(ok);
    setCombo(ok);
  }

  function flash(ok) {
    var cls = ok ? 'hit' : 'miss';
    els.input.classList.remove('hit', 'miss');
    void els.input.offsetWidth;
    els.input.classList.add(cls);
    setTimeout(function () { els.input.classList.remove(cls); }, 260);
    if (!ok) {
      els.typebar.classList.remove('miss');
      void els.typebar.offsetWidth;
      els.typebar.classList.add('miss');
    }
  }

  function setCombo(pulse) {
    var c = G.player ? G.player.combo : 0;
    els.combo.textContent = c >= 2 ? 'COMBO x' + c : '';
    els.combo.classList.remove('tier-mid', 'tier-high', 'pulse');
    if (c >= 6) els.combo.classList.add('tier-high');
    else if (c >= 3) els.combo.classList.add('tier-mid');
    if (pulse) {
      void els.combo.offsetWidth;
      els.combo.classList.add('pulse');
    }
  }

  function onInput() {
    if (!canType()) { els.input.value = ''; return; }
    var v = els.input.value;
    if (/\s/.test(v)) {
      var word = v.replace(/\s+/g, '');
      els.input.value = '';
      if (word.length) submitWord(word);
      else markCurrent('');
      return;
    }
    markCurrent(v);
  }

  els.input.addEventListener('input', onInput);
  els.input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      var v = els.input.value.trim();
      if (canType() && v.length) { els.input.value = ''; submitWord(v); }
    }
  });
  els.input.addEventListener('paste', function (e) { e.preventDefault(); });
  els.input.addEventListener('drop', function (e) { e.preventDefault(); });
  $('sceneWrap').addEventListener('click', function () {
    if (G.state === 'racing' || G.state === 'countdown') els.input.focus();
  });

  /* ---------- overlay, results, stats ---------- */
  function showOverlay() {
    var d = TD.DIFFICULTY[G.diff];
    els.overlay.innerHTML =
      '<div class="card">' +
        '<h2>' + (G.mode === 'street' ? 'Street Race' : 'Boat Race') + '</h2>' +
        '<span class="pill">' + esc(d.label) + '</span>' +
        '<p>Every craft cruises at the same speed. Type each word correctly and press Space to <b>boost</b>. Mistype and you jerk back to cruise speed.</p>' +
        '<button class="btn" id="goBtn" type="button">Start race</button>' +
      '</div>';
    els.overlay.hidden = false;
    $('goBtn').addEventListener('click', startRace);
  }
  function hideOverlay() { els.overlay.hidden = true; els.overlay.innerHTML = ''; }

  function showResults() {
    var p = G.player, R = G.results, rows = '';
    G.state = 'done';
    R.order.forEach(function (r) {
      var avg = (G.race.D / r.finishTime) * C.KMH;
      rows += '<tr' + (r.isPlayer ? ' class="me"' : '') + '><td class="rk">' + r.place + '</td>' +
        '<td><div class="cell"><span>' + (r.isPlayer ? '<span class="you">YOU</span>' : esc(r.name)) + '</span>' +
        '<img class="ico" alt="" src="' + renderer.icon(G.mode, r.color) + '"></div></td>' +
        '<td>' + fmtLong(r.finishTime) + '</td><td>' + avg.toFixed(0) + ' km/h</td></tr>';
    });
    var h =
      '<div class="rhead"><div><h2>Race Results</h2><small>' + esc(TD.DIFFICULTY[G.diff].label) + ' &middot; ' + (G.mode === 'street' ? 'Street Race' : 'Boat Race') + '</small></div>' +
      '<button class="btn" id="againBtn" type="button">Race again</button></div>' +
      '<div class="rsum">' +
        '<div><span>Placed</span><b>' + p.place + '<small> / ' + G.race.racers.length + '</small></b></div>' +
        '<div><span>Time</span><b>' + fmtLong(p.finishTime) + '</b></div>' +
        '<div><span>Speed</span><b>' + R.wpm.toFixed(1) + '<small> WPM</small></b></div>' +
        '<div><span>Words right</span><b>' + R.acc + '<small> %</small></b></div>' +
        '<div><span>Best combo</span><b>x' + p.bestCombo + '</b></div>' +
      '</div>' +
      '<div class="rearn">' +
        '<div><span>Money</span><b>+$' + R.money.toLocaleString('en-US') + '</b><em>Total $' + stats.money.toLocaleString('en-US') + '</em></div>' +
        '<div><span>Points</span><b>+' + R.points.toLocaleString('en-US') + '</b><em>Total ' + stats.points.toLocaleString('en-US') + '</em></div>' +
      '</div>' +
      (R.levelUp ? '<div class="lvl">Level up! You reached level ' + levelOf(stats.points) + '.</div>' : '') +
      (R.newBest ? '<div class="lvl">New personal best: ' + Math.round(R.wpm) + ' WPM!</div>' : '') +
      '<div class="rtwrap"><table class="rt"><thead><tr><th>Rank</th><th>Racer</th><th>Time</th><th>Avg speed</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="rfoot">' +
        '<button class="btn cyan" id="resDiffBtn" type="button">Change difficulty</button>' +
        '<button class="btn alt" id="resModeBtn" type="button">Change mode</button>' +
      '</div>';

    els.resBox.innerHTML = h;
    setView('results');
    $('againBtn').addEventListener('click', function () { TD.Audio.click(); setView('play'); startRace(); });
    $('resDiffBtn').addEventListener('click', function () { TD.Audio.click(); setView('diff'); });
    $('resModeBtn').addEventListener('click', function () { TD.Audio.click(); setView('mode'); });
  }

  function renderStats() {
    var avg = stats.races ? Math.round(stats.sum / stats.races) : 0;
    var h =
      '<div class="stats-head"><h2>Your Stats</h2>' +
      '<button class="btn sm" id="statsPlayBtn" type="button">Play Race</button></div>' +
      '<div class="tiles">' +
        '<div><b>' + stats.races + '</b><span>Races</span></div>' +
        '<div><b>' + stats.wins + '</b><span>Wins</span></div>' +
        '<div><b>' + stats.best + '</b><span>Best WPM</span></div>' +
        '<div><b>' + avg + '</b><span>Average WPM</span></div>' +
        '<div><b>' + levelOf(stats.points) + '</b><span>Level</span></div>' +
        '<div><b>' + stats.points.toLocaleString('en-US') + '</b><span>Points</span></div>' +
        '<div><b>$' + stats.money.toLocaleString('en-US') + '</b><span>Money</span></div>' +
      '</div>';
    if (!stats.recent.length) {
      h += '<p class="empty">No races yet. Finish a race and your speed, accuracy and finishing place will show up here.</p>';
    } else {
      h += '<div class="tablewrap"><table><thead><tr><th>Mode</th><th>Level</th><th>Place</th><th>WPM</th><th>Words right</th><th>Time</th></tr></thead><tbody>';
      stats.recent.forEach(function (r) {
        var d = TD.DIFFICULTY[r.diff];
        h += '<tr><td>' + (r.mode === 'street' ? 'Street' : 'Boat') + '</td><td>' + (d ? d.label : '-') + '</td><td>' + ordinal(r.place) +
          '</td><td>' + r.wpm + '</td><td>' + r.acc + '%</td><td>' + r.time.toFixed(1) + 's</td></tr>';
      });
      h += '</tbody></table></div>';
    }
    els.statsBox.innerHTML = h;
    $('statsPlayBtn').addEventListener('click', function () { TD.Audio.click(); setView('mode'); });
  }

  /* ---------- navigation & keyboard support ---------- */
  els.btnHome.addEventListener('click', function () { TD.Audio.click(); setView('title'); });
  els.tabTitle.addEventListener('click', function () { TD.Audio.click(); setView('title'); });
  els.tabPlay.addEventListener('click', function () { TD.Audio.click(); setView('mode'); });
  els.tabStats.addEventListener('click', function () { TD.Audio.click(); setView('stats'); });
  $('btnNew').addEventListener('click', function () { TD.Audio.click(); startRace(); });
  $('btnChangeSetup').addEventListener('click', function () { TD.Audio.click(); setView('mode'); });

  document.addEventListener('keydown', function (e) {
    if (G.view === 'title') {
      if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        TD.Audio.click();
        setView('mode');
      }
      return;
    }

    if (G.view === 'mode') {
      if (e.key === 'Escape') {
        e.preventDefault(); TD.Audio.click(); setView('title'); return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        G.mode = (G.mode === 'street') ? 'boat' : 'street';
        save('dynamicdash.mode', G.mode);
        var cards = els.modeView.querySelectorAll('.mode-card');
        Array.prototype.forEach.call(cards, function (c) {
          var sel = c.getAttribute('data-mode') === G.mode;
          c.classList.toggle('selected', sel);
          c.setAttribute('aria-selected', sel ? 'true' : 'false');
          if (sel) c.focus();
        });
        return;
      }
      if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
        e.preventDefault(); TD.Audio.click(); setView('diff');
      }
      return;
    }

    if (G.view === 'diff') {
      if (e.key === 'Escape') {
        e.preventDefault(); TD.Audio.click(); setView('mode'); return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        var order = TD.DIFF_ORDER;
        var idx = order.indexOf(G.diff);
        var delta = (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 1;
        G.diff = order[(idx + delta + order.length) % order.length];
        save('dynamicdash.diff', G.diff);
        var dcards = els.diffView.querySelectorAll('.diff-card');
        Array.prototype.forEach.call(dcards, function (c) {
          var sel = c.getAttribute('data-diff') === G.diff;
          c.classList.toggle('selected', sel);
          c.setAttribute('aria-selected', sel ? 'true' : 'false');
          if (sel) c.focus();
        });
        return;
      }
      if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
        e.preventDefault(); TD.Audio.click(); setView('play'); startRace();
      }
      return;
    }

    if (G.view === 'play') {
      if (e.key === 'Escape' && G.state === 'idle') {
        e.preventDefault(); setView('diff'); return;
      }
      if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target !== els.input && G.state === 'idle') {
        e.preventDefault(); startRace();
      }
      return;
    }

    if (G.view === 'results' && e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
      e.preventDefault(); setView('play'); startRace();
    }
  });

  window.addEventListener('resize', scrollWords);

  /* ---------- main loop (fixed physics step + render) ---------- */
  function hud() {
    var r = G.race;
    if (G.state === 'racing' && r) {
      if (r.t > 1.6 && !els.banner.hidden) setBanner('');
      els.wpm.textContent = r.t > 1.5 ? Math.round(G.correctChars / 5 / (r.t / 60)) : 0;
      els.timer.innerHTML = fmtTime(r.t);
    }
  }

  function updateCountdown(now) {
    var e = (now - G.cdStart) / 1000;
    if (e >= C.COUNTDOWN) {
      goRace();
      return;
    }
    var step = e < 0.7 ? 3 : (e < 1.4 ? 2 : 1);
    if (step !== G.cdStep) {
      G.cdStep = step;
      setCountdownBig(String(step));
      TD.Audio.countdown(step);
    }
    setLamps(step === 3 || step === 2, step === 2 || step === 1, false);
  }

  function frame(now) {
    var dt = Math.min(0.1, (now - G.lastNow) / 1000);
    G.lastNow = now;
    var r = G.race;

    if (G.view === 'play' && r) {
      if (G.state === 'countdown') {
        updateCountdown(now);
      } else if (G.state === 'racing' || G.state === 'finishing') {
        G.acc += dt;
        var n = 0;
        while (G.acc >= STEP && n++ < 8) {
          G.acc -= STEP;
          TD.Race.step(r, STEP);
          if (G.state === 'racing' && G.player.finishTime != null) onPlayerFinish();
        }
        if (G.acc > STEP) G.acc = 0;
        if (G.state === 'finishing' && now - G.finishAt > C.FINISH_COAST * 1000) showResults();
      }
      r.racers.forEach(function (x) { x.rank = TD.Race.rankOf(r, x); });
      hud();
      renderer.draw({ mode: G.mode, now: now / 1000, dt: dt, state: G.state, race: r });
    }
    requestAnimationFrame(frame);
  }

  setView('title');
  requestAnimationFrame(function (now) { G.lastNow = now; frame(now); });

  /* test / console hook */
  window.__dynamicdash = window.__typedash = {
    G: G,
    setView: setView,
    submitWord: submitWord,
    startRace: startRace
  };
})();
