/* Dynamic Dash - shared configuration.
 * Everything you might want to tweak (speeds, boost strength, difficulty) lives here. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {};

  TD.CONFIG = {
    /* canvas / scene geometry */
    W: 1000, H: 460,
    ROAD_TOP: 250, LANE_H: 42, LANES: 5,
    VEH_W: 84,
    PLAYER_LANE: 2,          // middle lane
    ANCHOR: 250,             // screen x where the player's car stays
    PPU: 24,                 // pixels per world unit (how fast the scenery scrolls)

    /* race physics (world units / second) */
    STEP: 1 / 60,            // fixed physics step
    BASE_SPEED: 14,          // constant cruising speed of EVERY car
    RACE_LENGTH: 520,        // distance to the finish line
    KMH: 5,                  // world units/s -> km/h shown on the speedometer

    /* player boost (earned by typing a word correctly) */
    BOOST: {
      amp: 0.9,              // extra speed while boosting (+90%)
      perChar: 0.2,          // seconds of boost per character of the word
      minDur: 0.5,
      maxDur: 2.0,
      maxStock: 3.5,         // max seconds of boost that can be stored up
      comboAmp: 0.025,       // extra boost per consecutive correct word
      comboCap: 10,
      attack: 7,             // how quickly the boost kicks in
      release: 3.5           // how quickly it fades
    },
    JERK_TIME: 0.55,         // seconds of the "jerk" animation after a wrong word

    COUNTDOWN: 2.1,          // seconds of red/amber lights before go
    FINISH_COAST: 2.3        // seconds the scene keeps running after you finish
  };

  /* Difficulty. `ai` controls the rivals:
   *  base  - their constant cruising speed multiplier (1 = same as the player's cruise)
   *  frac  - roughly how much of the time they are boosting
   *  amp   - how strong their boosts are
   *  dur   - boost length range in seconds
   * `textKey` picks the sentence pool in texts.js. */
  TD.DIFFICULTY = {
    easy: {
      label: 'Easy', textKey: 'easy', reward: 1,
      blurb: 'Short lowercase sentences. Relaxed rivals.',
      ai: { base: [0.97, 1.05], frac: 0.27, amp: 0.60, dur: [1.2, 2.0] }
    },
    medium: {
      label: 'Medium', textKey: 'medium', reward: 1.5,
      blurb: 'Longer lowercase sentences. Rivals boost more often.',
      ai: { base: [1.00, 1.08], frac: 0.37, amp: 0.75, dur: [1.2, 2.0] }
    },
    hard: {
      label: 'Hard', textKey: 'hard', reward: 2,
      blurb: 'Capitals, lowercase and punctuation. Fast rivals.',
      ai: { base: [1.03, 1.10], frac: 0.47, amp: 0.85, dur: [1.2, 2.0] }
    },
    super: {
      label: 'Super hard', textKey: 'super', reward: 3,
      blurb: 'Capitals, punctuation and numbers. Ruthless rivals.',
      ai: { base: [1.05, 1.12], frac: 0.52, amp: 0.92, dur: [1.2, 2.0] }
    }
  };
  TD.DIFF_ORDER = ['easy', 'medium', 'hard', 'super'];

  TD.BOT_NAMES = ['Turbo Tilly', 'Gearbox Gus', 'Nimbus', 'Rocket Rani', 'Velo_77', 'Chai Runner',
    'Marina K', 'Skipper Sam', 'Dash Panda', 'Mango Jet', 'Pixel Pete', 'Zara Zoom'];
  TD.CAR_COLORS = [['#2fb35a', '#1f8a42'], ['#f2f2f2', '#c9d1d4'], ['#2a93b7', '#1d7391'],
    ['#e5432b', '#b92f1c'], ['#f2b632', '#c98f14'], ['#8a4fd6', '#6a36ac'], ['#2a3640', '#161e24']];
  TD.BOAT_COLORS = [['#e74b3c', '#ffffff'], ['#2c8fd8', '#ffffff'], ['#f4f4f4', '#2c8fd8'],
    ['#f2b632', '#ffffff'], ['#2fb35a', '#ffffff'], ['#8a4fd6', '#ffffff']];
})(typeof window !== 'undefined' ? window : globalThis);
