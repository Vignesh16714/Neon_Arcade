/* Dynamic Dash - race physics (no DOM, so it can be tested in Node).
 *
 * Every car cruises at the same constant speed. Boosts temporarily multiply it:
 *  - the player boosts by typing a word correctly, a wrong word cancels the boost (jerk)
 *  - rivals boost on a pre-generated schedule that depends on the difficulty. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};
  var C = TD.CONFIG;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- rivals ---------- */
  function genEvents(ai) {
    var ev = [];
    var meanDur = (ai.dur[0] + ai.dur[1]) / 2;
    var meanGap = meanDur * (1 - ai.frac) / ai.frac;
    var t = 0.5 + Math.random() * meanGap;
    while (t < 240) {
      var dur = rnd(ai.dur[0], ai.dur[1]);
      ev.push({ t0: t, dur: dur, amp: ai.amp * rnd(0.85, 1.15) });
      t += dur + 0.8 + meanGap * rnd(0.5, 1.5) - 0.8;
    }
    return ev;
  }

  /* boost envelope at race time t: quick ramp up, plateau, fade out */
  function envAt(events, t) {
    for (var i = 0; i < events.length; i++) {
      var e = events[i];
      if (e.t0 > t) break;
      var end = e.t0 + e.dur;
      if (t < e.t0 + 0.3) return { env: (t - e.t0) / 0.3, amp: e.amp };
      if (t < end) return { env: 1, amp: e.amp };
      if (t < end + 0.5) return { env: 1 - (t - end) / 0.5, amp: e.amp };
    }
    return { env: 0, amp: 0 };
  }

  function stepRival(r, t, dt, D) {
    var e = envAt(r.events, t);
    r.factor = 1 + e.amp * e.env;
    r.fx = e.amp ? (e.amp * e.env) / C.BOOST.amp : 0;
    r.speed = C.BASE_SPEED * r.base * r.factor;
    r.pos += r.speed * dt;
    if (r.pos >= D && r.finishTime == null) r.finishTime = t - (r.pos - D) / r.speed;
  }

  /* ---------- player ---------- */
  function stepPlayer(p, t, dt, D) {
    var B = C.BOOST;
    p.boostTime = Math.max(0, p.boostTime - dt);
    var target = 1;
    if (p.boostTime > 0) target = 1 + B.amp + Math.min(p.combo, B.comboCap) * B.comboAmp;
    var rate = target > p.factor ? B.attack : B.release;
    p.factor += (target - p.factor) * Math.min(1, rate * dt);
    p.jerk = Math.max(0, p.jerk - dt);
    p.speed = C.BASE_SPEED * p.factor;
    p.pos += p.speed * dt;
    p.fx = clamp((p.factor - 1) / B.amp, 0, 1.4);
    if (p.pos >= D && p.finishTime == null) p.finishTime = t - (p.pos - D) / p.speed;
  }

  /* the player typed a word. Correct: boost. Wrong: boost cancelled + jerk. */
  function playerWord(p, wordLen, correct) {
    var B = C.BOOST;
    if (correct) {
      p.combo++;
      if (p.combo > p.bestCombo) p.bestCombo = p.combo;
      p.boostTime = Math.min(B.maxStock, p.boostTime + clamp(B.perChar * (wordLen + 1), B.minDur, B.maxDur));
    } else {
      p.combo = 0;
      p.boostTime = 0;
      p.factor = 1;            // drops straight back to the constant cruising speed
      p.jerk = C.JERK_TIME;
      p.misses++;
    }
  }

  /* ---------- race ---------- */
  function create(diffKey, mode) {
    var cfg = TD.DIFFICULTY[diffKey] || TD.DIFFICULTY.easy;
    var names = shuffle(TD.BOT_NAMES);
    var pal = shuffle(mode === 'boat' ? TD.BOAT_COLORS : TD.CAR_COLORS);
    var otherLanes = [];
    for (var l = 0; l < C.LANES; l++) if (l !== C.PLAYER_LANE) otherLanes.push(l);
    otherLanes = shuffle(otherLanes);

    var player = {
      isPlayer: true, name: 'You', lane: C.PLAYER_LANE, color: pal[0],
      pos: 0, speed: C.BASE_SPEED, factor: 1, fx: 0, finishTime: null,
      boostTime: 0, combo: 0, bestCombo: 0, jerk: 0, misses: 0
    };
    var racers = [player];
    for (var i = 0; i < C.LANES - 1; i++) {
      racers.push({
        isPlayer: false, name: names[i], lane: otherLanes[i], color: pal[(i + 1) % pal.length],
        pos: 0, speed: C.BASE_SPEED, factor: 1, fx: 0, finishTime: null,
        base: rnd(cfg.ai.base[0], cfg.ai.base[1]), events: genEvents(cfg.ai)
      });
    }
    return { t: 0, D: C.RACE_LENGTH, diff: diffKey, mode: mode, racers: racers, player: player };
  }

  function step(race, dt) {
    race.t += dt;
    for (var i = 0; i < race.racers.length; i++) {
      var r = race.racers[i];
      if (r.isPlayer) stepPlayer(r, race.t, dt, race.D);
      else stepRival(r, race.t, dt, race.D);
    }
  }

  /* When the player finishes, work out when the remaining rivals will cross the line,
   * using the exact same fixed-step maths the live race uses. */
  function settle(race) {
    race.racers.forEach(function (r) {
      if (r.isPlayer || r.finishTime != null) return;
      var c = {}; for (var k in r) c[k] = r[k];
      var t = race.t, guard = 0;
      while (c.finishTime == null && guard++ < 60000) { t += C.STEP; stepRival(c, t, C.STEP, race.D); }
      r.finishTime = c.finishTime;
    });
  }

  /* 1-based rank of racer r (finished cars are ordered by finish time) */
  function rankOf(race, r) {
    var n = 1;
    race.racers.forEach(function (o) {
      if (o === r) return;
      var ahead;
      if (o.finishTime != null && r.finishTime != null) ahead = o.finishTime < r.finishTime;
      else if (o.finishTime != null) ahead = true;
      else if (r.finishTime != null) ahead = false;
      else ahead = o.pos > r.pos;
      if (ahead) n++;
    });
    return n;
  }

  TD.Race = {
    create: create, step: step, settle: settle, rankOf: rankOf,
    playerWord: playerWord, stepRival: stepRival, stepPlayer: stepPlayer
  };
})(typeof window !== 'undefined' ? window : globalThis);
