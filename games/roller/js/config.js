// Game configuration constants, weapon definitions, and wave spawn tables
const CONFIG = {
    CANVAS_WIDTH: 1600,
    CANVAS_HEIGHT: 900,
    WORLD_WIDTH: 4000,
    WORLD_HEIGHT: 4000,
    CELL_SIZE: 80,

    PLAYER: {
        HP: 150,
        MAX_HP: 150,
        SPEED: 3.5,
        RADIUS: 14,
        PICKUP_RADIUS: 120,
        INVINCIBILITY_FRAMES: 0.5,
        DASH_SPEED: 18,
        DASH_DURATION: 0.2,
        DASH_COOLDOWN: 3.0,
        DASH_DAMAGE: 25,
        // Early-game passive HP regen window (2:00-4:00)
        EARLY_REGEN_START: 120,
        EARLY_REGEN_END: 240,
        EARLY_REGEN_RATE: 2
    },

    ENEMIES: {
        WALKER: { hp: 20, speed: 1.8, radius: 12, damage: 8, xp: 3, color: '#cc4444' },
        RUNNER: { hp: 12, speed: 3.8, radius: 10, damage: 5, xp: 4, color: '#ff8844' },
        BRUTE: { hp: 80, speed: 1.0, radius: 20, damage: 20, xp: 12, color: '#884488' },
        // Post-6min rebalanced base HP (reduced for better balance)
        SWARMER: { hp: 2, speed: 5.0, radius: 5, damage: 3, xp: 1, color: '#44ff44' },
        SPEWER: { hp: 16, speed: 1.2, radius: 14, damage: 10, xp: 8, color: '#ff44ff', shootInterval: 2.5, shootRange: 350, projectileSpeed: 3 },
        PHASER: { hp: 12, speed: 2.5, radius: 10, damage: 6, xp: 6, color: '#88ddff', alpha: 0.5 },
        CHARGER: { hp: 24, speed: 1.5, radius: 13, damage: 15, xp: 7, color: '#ffaa00', chargeSpeed: 12, chargeWindup: 0.5 },
        ELITE: { hpMultiplier: 2.5, speedMultiplier: 1.3, radiusMultiplier: 1.5, xpMultiplier: 4, color: '#ffdd00' },
        BOSS: { hp: 1200, speed: 2.4, radius: 45, damage: 25, xp: 200, color: '#ff2200' }
    },

    BOSS: {
        // 6-Wave Final Boss Campaign - every 6 minutes
        SPAWN_TIMES: [360, 720, 1080, 1440, 1800, 2160],
        MAX_BOSSES: 6,
        BASE_HP: 1200,
        HP_GROWTH_FACTOR: 1.8,
        HP_TABLE: [1200, 3500, 8500, 18000, 35000, 65000],
        BASE_SPEED: 2.4,
        SPEED_PER_BOSS: 0.05,
        BASE_CONTACT_DAMAGE: 25,
        CONTACT_DAMAGE_PER_BOSS: 5,
        HIT_INVULNERABILITY: 1.0,
        CONTACT_DAMAGE_INTERVAL: 1.0,
        AURA_RADIUS: 120,
        RADIUS_PER_BOSS: 3,
        FINAL_BOSS_INDEX: 5,  // 0-based, Boss #6
        FINAL_BOSS_TIME: 2160 // 36:00
    },

    // Post-6 minute escalation
    ESCALATION: {
        START_TIME: 360,
        SPAWN_RATE_MULTIPLIER: 2.5,
        BATCH_SIZE_MULTIPLIER: 3,
        SPEED_MULTIPLIER: 1.4,
        HP_FORMULA_BASE: 1.0,
        // Nerfed: post-6min HP scaling reduced from 0.15 to 0.05
        HP_FORMULA_SCALE: 0.05,
        // 50% contact damage reduction for post-6min normal enemies
        POST_6MIN_DAMAGE_MULT: 0.5
    },

    // Post-10 minute enemy stat buff - keeps pressure high vs hero's elevated DPS
    POST_10MIN_BUFF: {
        START_TIME: 600,            // minute 10:00
        HP_MULT: 1.40,              // +40% HP scaling
        SPEED_MULT: 1.20,           // +20% movement speed
        SPAWN_RATE_MULT: 1.30,      // tighter spawn intervals
        // Partial shield penetration: 30% of enemy projectiles bypass Katana + Aura
        PENETRATION_CHANCE: 0.30,
        PENETRATION_VISUAL_COLOR: '#ff2222'
    },

    // Starter Gun - default weapon from Level 1
    STARTER_GUN: {
        BASE_DAMAGE: 8,
        DAMAGE_PER_LEVEL: 3,
        BASE_FIRE_RATE: 2,
        FIRE_RATE_PER_LEVEL: 0.3,
        BASE_RANGE: 400,
        PROJECTILE_SPEED: 12,
        BASE_PIERCE: 0,
        PIERCE_PER_LEVEL: 0.2,
        BASE_SPREAD: 1,
        SPREAD_PER_LEVEL: 0.3,
        MAX_SPREAD: 5,
        MUZZLE_FLASH_DURATION: 0.08
    },

    // Shadow Clone - starts at minute 2:00
    SHADOW_CLONE: {
        DURATION: 10,
        DAMAGE_MULTIPLIER: 0.75,
        ORBIT_DISTANCE: 60,
        SPAWN_CHANCE_ELITE: 0.3,
        SPAWN_CHANCE_RANDOM: 0.0005,
        ENABLE_TIME: 120
    },

    POOL_SIZES: {
        ENEMY: 800,
        PROJECTILE: 700,
        GEM: 400,
        PARTICLE: 500,
        MONOLITH: 10,
        TREASURE: 10,
        LIGHTNING: 80,
        SHADOW_CLONE: 5
    },

    // Time-based gem progression hierarchy
    // Each tier is keyed by minute range; XP multiplier is the base XP value of the enemy
    GEM_TIERS: {
        STANDARD:  { start: 0,   end: 360,  xpMult: 1.5,  name: 'green',     color: '#44ff88', inner: '#aaffcc', dropChance: 1.0 },
        BLUE:      { start: 360, end: 600,  xpMult: 5,    name: 'blue',      color: '#44aaff', inner: '#aaeeff', dropChance: 0.35 },
        GOLD:      { start: 600, end: 840,  xpMult: 12,   name: 'gold',      color: '#ffdd44', inner: '#fff4aa', dropChance: 0.45 },
        PINK:      { start: 840, end: 1200, xpMult: 25,   name: 'pink',      color: '#ff66cc', inner: '#ffaadd', dropChance: 0.50 },
        RED:       { start: 1200, end: 1560, xpMult: 50,  name: 'red',       color: '#ff4444', inner: '#ffaaaa', dropChance: 0.55 },
        WHITE:     { start: 1560, end: 99999, xpMult: 100, name: 'white',     color: '#ddffff', inner: '#ffffff', dropChance: 0.60 }
    },

    // XP Gem system settings
    GEM: {
        MAX_ACTIVE: 350,
        PICKUP_SPEED: 12,
        ATTRACT_SPEED: 8,
        CONSOLIDATION_RADIUS: 20,
        TIER_MULTIPLIERS: [1, 3, 9, 27]
    },

    // Hero damage scaling - kicks in post minute 6
    HERO_SCALING: {
        START_TIME: 360,           // minute 6
        SCALE_PER_MINUTE: 0.12,   // Damage * (1 + 0.12 * minutesElapsed)
        MAX_MULT: 6.0             // safety cap
    },

    // Critical hit system
    CRIT: {
        BASE_CHANCE: 0.15,        // 15% at start
        MAX_CHANCE: 0.35,         // 35% by minute 12
        CHANCE_RAMP_START: 360,   // minute 6
        CHANCE_RAMP_END: 720,     // minute 12
        DAMAGE_MULT: 3.0,         // 3x damage
        SCREEN_SHAKE_INTENSITY: 4,
        SHAKE_DURATION: 0.18
    },

    // Floating damage numbers
    DAMAGE_NUMBERS: {
        LIFETIME: 0.8,
        RISE_DISTANCE: 30,
        CRIT_COLOR: '#ffdd44',
        NORMAL_COLOR: '#ffffff',
        HEAL_COLOR: '#88ff88'
    },

    // Weapon masteries - scheduled by elapsed game time
    MASTERY: {
        KATANA_TIME: 300,    // minute 5
        GARLIC_TIME: 360,    // minute 6
        STORM_TIME: 480,     // minute 8
        ELECTRIC_ORBS_TIME: 420, // minute 7 - weapon unlock
        // Sword Mastery: tight, non-expanded range (kept close-quarters)
        KATANA_RANGE_MULT: 1.0,
        KATANA_MASTERY_EXTRA_BLADES: 2,
        // Garlic Mastery: NO radius expansion, knockback + incineration only
        GARLIC_RADIUS_MULT: 1.0,
        GARLIC_DAMAGE_MULT: 1.5,
        // Storm Thunder: strict chain cap between 6-10 enemies per strike
        STORM_MIN_CHAIN: 6,
        STORM_MAX_CHAIN: 10,
        STORM_INTERVAL: 1.5
    },

    // Electric Orbs weapon
    ELECTRIC_ORBS: {
        UNLOCK_TIME: 420,        // minute 7
        MAX_LEVEL: 5,
        BASE_COUNT: 2,           // Level 1
        MAX_COUNT: 10,           // Level 5
        COUNT_PER_LEVEL: 2,      // +2 per level
        BASE_DAMAGE: 30,
        DAMAGE_PER_LEVEL: 20,
        // Orbital radius sits between Garlic aura and Katana blades:
        //   Garlic aura ~ 60+8*lvl (~68-100)
        //   Electric Orbs = 95+8*lvl (103-127)
        //   Katana range  = 80+4*lvl (84-160)
        BASE_RADIUS: 95,         // orbital radius around hero
        RADIUS_PER_LEVEL: 8,
        TICK_RATE: 0.5,          // damage tick every 0.5s
        ARC_CHANCE: 0.85,        // visual lightning arc probability per frame at max level
        ENEMY_SHIELD_RADIUS: 12, // collision radius for enemy hits
        // Visual tuning
        CORE_COLOR: '#a855f7',   // violet
        GLOW_COLOR: '#c084fc',   // lighter violet glow
        BLUR_RADIUS: 15,
        // Stun on contact
        STUN_DURATION: 0.8,
        // Wide shockwave beyond the Katana layer
        SHOCKWAVE_RADIUS: 140,   // well outside the Katana layer
        SHOCKWAVE_DAMAGE_MULT: 0.5,
        SHOCKWAVE_KNOCKBACK: 6,
        SHOCKWAVE_DURATION: 0.35
    },

    WAVES: {
        INITIAL_SPAWN_RATE: 1.5,
        MIN_SPAWN_RATE: 0.1,
        SPAWN_RATE_DECAY: 0.015,
        MAX_ALIVE_ENEMIES: 300,
        WAVE_INTERVAL: 30,
        DIFFICULTY_SCALE: 1.15
    },

    // Increased to Level 20 for all weapons
    MAX_WEAPON_LEVEL: 20,

    KATANA: {
        BASE_COUNT: 2,
        MAX_COUNT: 36,
        BASE_DAMAGE: 18,
        DAMAGE_PER_LEVEL: 5,
        BASE_SPEED: 4,
        SPEED_PER_LEVEL: 0.3,
        BASE_RANGE: 80,
        RANGE_PER_LEVEL: 4,
        BLADE_LENGTH: 38,
        BLADE_WIDTH: 6,
        HIT_RADIUS_BONUS: 4  // extra collision radius for orbital hits
    },

    ELECTRIC: {
        BASE_DAMAGE: 20,
        DAMAGE_PER_LEVEL: 8,
        BASE_CHAIN: 3,
        MAX_CHAIN: 5,
        CHAIN_RANGE: 150,
        INTERVAL: 1.2,
        STUN_DURATION: 0.3,
        BOLT_SEGMENTS: 6
    },

    // Boomerang Axe - available from minute 0:00
    BOOMERANG_AXE: {
        BASE_COUNT: 1,
        MAX_COUNT: 6,
        BASE_DAMAGE: 25,
        DAMAGE_PER_LEVEL: 12,
        BASE_THROW_INTERVAL: 1.2,
        THROW_INTERVAL_PER_LEVEL: -0.04,
        MIN_THROW_INTERVAL: 0.4,
        BASE_TRAVEL_DISTANCE: 280,
        TRAVEL_DISTANCE_PER_LEVEL: 12,
        BASE_THROW_WIDTH: 0.5,
        THROW_WIDTH_PER_LEVEL: 0.08,
        BASE_ROTATION_SPEED: 12,
        ROTATION_SPEED_PER_LEVEL: 0.6,
        PROJECTILE_SPEED: 6,
        RADIUS: 14,
        // New movement tuning
        RETURN_SPEED: 9,             // base speed on return
        RETURN_SPEED_PER_LEVEL: 0.5,
        RETURN_ACCEL: 80,           // acceleration units when returning
        PAUSE_DURATION: 0.15,       // brief pause at max distance before returning
        CATCH_DISTANCE: 18,         // distance at which axe is caught
        HOMING_FACTOR: 8            // how strongly the return vector tracks the player
    },

    // Shield - durable defensive power-up
    SHIELD: {
        BASE_MAX_HP: 80,
        MAX_HP_PER_LEVEL: 60,
        REGEN_DELAY: 8.0,           // seconds without hits before regen starts
        REGEN_RATE: 12,             // hp per second
        VISUAL_RADIUS: 22
    },

    // Ultra Beam - unlocks at minute 6:00, max level 5
    ULTRA_BEAM: {
        UNLOCK_TIME: 360,
        MAX_LEVEL: 5,
        BASE_BEAM_WIDTH: 60,
        BEAM_WIDTH_PER_LEVEL: 16,
        BASE_DAMAGE_PER_TICK: 80,
        DAMAGE_PER_TICK_PER_LEVEL: 40,
        BASE_COOLDOWN: 8.0,
        COOLDOWN_REDUCTION_PER_LEVEL: 0.8,
        TICKS_PER_SECOND_BASE: 8,
        TICKS_PER_SECOND_PER_LEVEL: 2,
        DURATION: 0.8,
        MAX_RANGE: 2000,
        PIERCE: true,
        SHAKE_INTENSITY: 6
    },

    MONOLITH: {
        COUNT_MIN: 1,
        COUNT_MAX: 3,
        ACTIVATION_RADIUS: 100,
        BUFF_DURATION: 8,
        COOLDOWN: 30,
        KNOCKBACK_FORCE: 8,
        BUFF_TYPE_SPEED: 'speed',
        BUFF_TYPE_DAMAGE: 'damage'
    },

    // Health Pickup - meat/heart drops, spawn more during 2:00-4:00
    HEALTH_PICKUP: {
        HEAL_AMOUNT: 25,
        RADIUS: 12,
        DROP_CHANCE: 0.18,              // base chance per enemy death
        EARLY_GAME_START: 120,         // 2:00
        EARLY_GAME_END: 240,           // 4:00
        EARLY_GAME_DROP_MULT: 2.5,     // 2.5x drop rate during 2:00-4:00
        PICKUP_SPEED: 10,
        PICKUP_LIFETIME: 20
    },

    TREASURE: {
        RADIUS: 20,
        XP_REWARD: 100,
        GOLD_REWARD_MIN: 50,
        GOLD_REWARD_MAX: 150,
        UPGRADES_MIN: 1,
        UPGRADES_MAX: 3
    },

    UPGRADES: [
        { id: 'max_hp', name: 'Max HP +35', desc: 'Increase maximum health', icon: '❤️', type: 'passive', stat: 'maxHp', value: 35 },
        { id: 'speed_up', name: 'Speed +10%', desc: 'Move faster', icon: '👟', type: 'passive', stat: 'speed', value: 0.1, percent: true },
        { id: 'pickup', name: 'Pickup Range', desc: 'Larger pickup radius', icon: '🧲', type: 'passive', stat: 'pickupRadius', value: 30 },
        { id: 'regen', name: 'Regeneration', desc: 'Heal 1 HP/sec', icon: '💚', type: 'passive', stat: 'regen', value: 1 },
        { id: 'armor', name: 'Armor', desc: 'Reduce damage taken', icon: '🛡️', type: 'passive', stat: 'armor', value: 1 },
        { id: 'orbiter', name: 'Katana Orbiter', desc: 'Spinning blades around you', icon: '⚔️', type: 'weapon', weapon: 'orbiter' },
        { id: 'missile', name: 'Magic Missile', desc: 'Auto-fire homing missiles', icon: '🚀', type: 'weapon', weapon: 'missile' },
        { id: 'garlic', name: 'Garlic Aura', desc: 'Damaging aura around you', icon: '🧄', type: 'weapon', weapon: 'garlic' },
        { id: 'electric', name: 'Electric Shock', desc: 'Chain lightning bolts', icon: '⚡', type: 'weapon', weapon: 'electric' },
        { id: 'boomerang_axe', name: 'Boomerang Axe', desc: 'Spinning axes that return', icon: '🪓', type: 'weapon', weapon: 'boomerang_axe' },
        { id: 'ultra_beam', name: 'Ultra Beam', desc: 'Massive piercing laser (Min 6:00)', icon: '🔆', type: 'weapon', weapon: 'ultra_beam' },
        { id: 'gun_damage', name: 'Firepower', desc: 'Starter gun deals more damage', icon: '🔫', type: 'weapon_upgrade', weapon: 'starter_gun', stat: 'gunDamage', value: 4 },
        { id: 'gun_rate', name: 'Rapid Fire', desc: 'Starter gun fires faster', icon: '💨', type: 'weapon_upgrade', weapon: 'starter_gun', stat: 'gunFireRate', value: 0.4 },
        { id: 'gun_spread', name: 'Multi-Shot', desc: 'Fire extra bullets in spread', icon: '🔱', type: 'weapon_upgrade', weapon: 'starter_gun', stat: 'gunSpread', value: 1 },
        { id: 'gun_pierce', name: 'Piercing Rounds', desc: 'Bullets pierce enemies', icon: '➡️', type: 'weapon_upgrade', weapon: 'starter_gun', stat: 'gunPierce', value: 1 },
        { id: 'orbiter_speed', name: 'Katana Speed', desc: 'Blades spin faster', icon: '💨', type: 'weapon_upgrade', weapon: 'orbiter', stat: 'orbiterSpeed', value: 0.4 },
        { id: 'orbiter_count', name: 'Extra Katana', desc: '+2 orbiting blades', icon: '🗡️', type: 'weapon_upgrade', weapon: 'orbiter', stat: 'orbiterCount', value: 2 },
        { id: 'missile_rate', name: 'Missile Rate', desc: 'Missiles fire faster', icon: '💨', type: 'weapon_upgrade', weapon: 'missile', stat: 'missileRate', value: -0.15 },
        { id: 'missile_damage', name: 'Missile Power', desc: 'Missiles deal more damage', icon: '💥', type: 'weapon_upgrade', weapon: 'missile', stat: 'missileDamage', value: 6 },
        { id: 'garlic_power', name: 'Garlic Power', desc: 'Aura deals more damage', icon: '🔥', type: 'weapon_upgrade', weapon: 'garlic', stat: 'garlicDamage', value: 5 },
        { id: 'garlic_radius', name: 'Garlic Range', desc: 'Aura radius increased', icon: '🔆', type: 'weapon_upgrade', weapon: 'garlic', stat: 'garlicRadius', value: 10 },
        { id: 'electric_chain', name: 'Chain Reach', desc: 'Lightning chains further', icon: '🔗', type: 'weapon_upgrade', weapon: 'electric', stat: 'electricChainRange', value: 30 },
        { id: 'electric_damage', name: 'Voltage', desc: 'Lightning deals more damage', icon: '⚡', type: 'weapon_upgrade', weapon: 'electric', stat: 'electricDamage', value: 10 },
        { id: 'axe_count', name: 'Extra Axe', desc: '+1 boomerang axe', icon: '🪓', type: 'weapon_upgrade', weapon: 'boomerang_axe', stat: 'axeCount', value: 1 },
        { id: 'axe_damage', name: 'Axe Power', desc: 'Axes deal more damage', icon: '💥', type: 'weapon_upgrade', weapon: 'boomerang_axe', stat: 'axeDamage', value: 15 },
        { id: 'beam_width', name: 'Wider Beam', desc: 'Beam is wider', icon: '📏', type: 'weapon_upgrade', weapon: 'ultra_beam', stat: 'beamWidth', value: 1 },
        { id: 'beam_damage', name: 'Beam Power', desc: 'Beam ticks harder', icon: '⚡', type: 'weapon_upgrade', weapon: 'ultra_beam', stat: 'beamDamage', value: 1 },
        { id: 'orbs_unlock', name: 'Electric Orbs', desc: 'Orbiting high-voltage spheres (Min 7:00)', icon: '⚡', type: 'weapon', weapon: 'electric_orbs' },
        { id: 'orbs_count', name: 'More Orbs', desc: '+2 orbiting electric spheres', icon: '🔮', type: 'weapon_upgrade', weapon: 'electric_orbs', stat: 'orbsCount', value: 2 },
        { id: 'orbs_damage', name: 'Orb Power', desc: 'Orbs deal more damage', icon: '💥', type: 'weapon_upgrade', weapon: 'electric_orbs', stat: 'orbsDamage', value: 20 },
        { id: 'orbiter_evo', name: 'Katana Mastery', desc: 'Double damage + range', icon: '✨', type: 'evolution', weapon: 'orbiter' },
        { id: 'missile_evo', name: 'Barrage Evolution', desc: 'Triple missile count', icon: '💥', type: 'evolution', weapon: 'missile' },
        { id: 'electric_evo', name: 'Storm Evolution', desc: 'Chain to all nearby enemies', icon: '🌩️', type: 'evolution', weapon: 'electric' },
        { id: 'shield_pickup', name: 'Durable Shield', desc: 'Absorbs heavy damage', icon: '🛡️', type: 'shield', stat: 'shield', value: 1 }
    ],

    // Draft weight tuning for early game (0-6min) - higher = more frequent
    DRAFT_WEIGHTS: {
        EARLY_KATANA_BOOST: 4.0,    // 4x weight during first 6 minutes (reaches Lv10 easily)
        STARTER_GUN_BOOST: 2.0,     // 2x weight for starter gun upgrades
        ULTRA_BEAM_LOCK: 360,       // seconds before Ultra Beam appears in draft
        KATANA_ORBITER_WEIGHT: 5.0  // 5x weight for first katana orbiter weapon
    },

    // Centralized weapon registry (referenced by projectile.js and poolManager.js)
    WEAPONS: {
        starter_gun: { name: 'Starter Gun', type: 'ranged', projectile: 'bullet' },
        orbiter: { name: 'Katana Orbiter', type: 'orbit' },
        missile: { name: 'Magic Missile', type: 'homing' },
        garlic: { name: 'Garlic Aura', type: 'aura' },
        electric: { name: 'Electric Shock', type: 'chain' },
        boomerang_axe: { name: 'Boomerang Axe', type: 'returning' },
        ultra_beam: { name: 'Ultra Beam', type: 'beam' },
        electric_orbs: { name: 'Electric Orbs', type: 'orbit_shield' }
    }
};

function xpForLevel(level) {
    return Math.floor(10 + level * 8 + level * level * 1.5);
}

function katanaBladeCount(level) {
    // Level 1 = 2, +2 per level, capped at 36 at level 18+
    const base = CONFIG.KATANA.BASE_COUNT;
    const perLevel = 2;
    return Math.min(CONFIG.KATANA.MAX_COUNT, base + (level - 1) * perLevel);
}

function boomerangAxeCount(level) {
    return Math.min(CONFIG.BOOMERANG_AXE.MAX_COUNT, CONFIG.BOOMERANG_AXE.BASE_COUNT + Math.floor((level - 1) / 4));
}

function ultraBeamLevelCap() {
    return CONFIG.ULTRA_BEAM.MAX_LEVEL;
}

// Get the gem tier for a given elapsed game time (in seconds)
function getGemTierForTime(gameTime) {
    const tiers = CONFIG.GEM_TIERS;
    if (gameTime < tiers.BLUE.start) return tiers.STANDARD;
    if (gameTime < tiers.GOLD.start) return tiers.BLUE;
    if (gameTime < tiers.PINK.start) return tiers.GOLD;
    if (gameTime < tiers.RED.start) return tiers.PINK;
    if (gameTime < tiers.WHITE.start) return tiers.RED;
    return tiers.WHITE;
}

// Hero post-6min damage scaling multiplier
function getHeroDamageScale(gameTime) {
    if (gameTime < CONFIG.HERO_SCALING.START_TIME) return 1.0;
    const minutes = (gameTime - CONFIG.HERO_SCALING.START_TIME) / 60;
    return Math.min(CONFIG.HERO_SCALING.MAX_MULT, 1 + CONFIG.HERO_SCALING.SCALE_PER_MINUTE * minutes);
}

// Critical hit chance at given time (ramps from BASE_CHANCE at minute 6 to MAX_CHANCE at minute 12)
function getCritChance(gameTime) {
    if (gameTime < CONFIG.CRIT.CHANCE_RAMP_START) return CONFIG.CRIT.BASE_CHANCE;
    if (gameTime >= CONFIG.CRIT.CHANCE_RAMP_END) return CONFIG.CRIT.MAX_CHANCE;
    const t = (gameTime - CONFIG.CRIT.CHANCE_RAMP_START) /
              (CONFIG.CRIT.CHANCE_RAMP_END - CONFIG.CRIT.CHANCE_RAMP_START);
    return CONFIG.CRIT.BASE_CHANCE + (CONFIG.CRIT.MAX_CHANCE - CONFIG.CRIT.BASE_CHANCE) * t;
}

// Electric Orbs level cap
function electricOrbsCap() {
    return CONFIG.ELECTRIC_ORBS.MAX_LEVEL;
}

function electricOrbCount(level) {
    return Math.min(CONFIG.ELECTRIC_ORBS.MAX_COUNT,
        CONFIG.ELECTRIC_ORBS.BASE_COUNT + (level - 1) * CONFIG.ELECTRIC_ORBS.COUNT_PER_LEVEL);
}

// Calculate difficulty HP multiplier based on time
function timeBasedHpScale(gameTimeMinutes) {
    return CONFIG.ESCALATION.HP_FORMULA_BASE + CONFIG.ESCALATION.HP_FORMULA_SCALE * gameTimeMinutes;
}
