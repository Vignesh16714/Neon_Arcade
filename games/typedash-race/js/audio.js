/* Dynamic Dash - WebAudio synthesizer (zero external audio files).
 * Starts muted by default until the user enables sound. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};

  var ctx = null;
  var muted = true; // starts muted until user explicitly enables or interacts

  function ensureCtx() {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e) {}
    }
    return ctx;
  }

  function isMuted() { return muted; }

  function setMuted(m) {
    muted = !!m;
    if (!muted) ensureCtx();
    return muted;
  }

  function toggle() {
    return setMuted(!muted);
  }

  function tone(freq, dur, type, vol, delay, slideTo) {
    if (muted) return;
    var c = ensureCtx();
    if (!c) return;
    var now = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol || 0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function countdown(step) {
    // step: 3, 2, 1, or 0 ('GO!')
    if (step === 0) {
      tone(880, 0.28, 'square', 0.09, 0, 1320);
      tone(440, 0.28, 'sawtooth', 0.06, 0, 660);
    } else {
      tone(440, 0.14, 'triangle', 0.08, 0);
    }
  }

  function boost(combo) {
    if (muted) return;
    var base = 240 + Math.min(combo || 1, 10) * 28;
    tone(base, 0.22, 'sawtooth', 0.07, 0, base * 2.1);
    tone(base * 1.5, 0.18, 'triangle', 0.05, 0.04, base * 2.6);
  }

  function miss() {
    if (muted) return;
    tone(140, 0.18, 'sawtooth', 0.09, 0, 75);
    tone(105, 0.2, 'square', 0.06, 0.02, 65);
  }

  function finish(won) {
    if (muted) return;
    var notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 493.88, 587.33];
    for (var i = 0; i < notes.length; i++) {
      tone(notes[i], 0.22, 'triangle', 0.08, i * 0.1);
    }
  }

  function click() {
    if (muted) return;
    tone(660, 0.05, 'sine', 0.04, 0, 880);
  }

  TD.Audio = {
    isMuted: isMuted,
    setMuted: setMuted,
    toggle: toggle,
    countdown: countdown,
    boost: boost,
    miss: miss,
    finish: finish,
    click: click
  };
})(typeof window !== 'undefined' ? window : globalThis);
