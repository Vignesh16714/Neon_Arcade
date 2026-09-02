// Game configuration constants, weapon definitions, and wave spawn tables
const CONFIG = {
    CANVAS_WIDTH: 1600,
    CANVAS_HEIGHT: 900,
    WORLD_WIDTH: 4000,
    WORLD_HEIGHT: 4000,
    CELL_SIZE: 80,

    PLAYER: {
        HP: 100,
        MAX_HP: 100,
        SPEED: 3.5,
        RADIUS: 14,
        PICKUP_RADIUS: 120,
        INVINCIBILITY_FRAMES: 0.3,
        DASH_SPEED: 18,
        DASH_DURATION: 0.2,
        DASH_COOLDOWN: 3.0,
        DASH_DAMAGE: 25
    },

    ENEMIES: {
        WALKER: { hp: 20, speed: 1.8, radius: 12, damage: 8, xp: 3, color: '#cc4444' },
        RUNNER: { hp: 12, speed: 3.8, radius: 10, damage: 5, xp: 4, color: '#ff8844' },
        BRUTE: { hp: 80, speed: 1.0, radius: 20, damage: 20, xp: 12, color: '#884488' },
        SWARMER: { hp: 5, speed: 5.0, radius: 5, damage: 3, xp: 1, color: '#44ff44' },
        SPEWER: { hp: 30, speed: 1.2, radius: 14, damage: 10, xp: 8, color: '#ff44ff', shootInterval: 2.5, shootRange: 350, projectileSpeed: 3 },
        PHASER: { hp: 25, speed: 2.5, radius: 10, damage: 6, xp: 6, color: '#88ddff', alpha: 0.5 },
        CHARGER: { hp: 40, speed: 1.5, radius: 13, damage: 15, xp: 7, color: '#ffaa00', chargeSpeed: 12, chargeWindup: 0.5 },
        ELITE: { hpMultiplier: 5, speedMultiplier: 1.3, radiusMultiplier: 1.5, xpMultiplier: 4, color: '#ffdd00' },
        BOSS: { hp: 1200, speed: 2.4, radius: 45, damage: 25, xp: 200, color: '#ff2200' }
    },

    BOSS: {
        SPAWN_TIMES: [300, 600, 900, 1200, 1500, 1800, 2100],
        MAX_BOSSES: 7,
        // Interval-Aware HP Scaling: bossHp = BASE_HP * Math.pow(1.8, bossIndex - 1)
        // Boss 1 (Min 5):  1,200   HP
        // Boss 2 (Min 10): 3,500   HP
        // Boss 3 (Min 15): 8,500   HP
        // Boss 4 (Min 20): 18,000  HP
        // Boss 5 (Min 25): 35,000  HP
        // Boss 6 (Min 30): 65,000  HP
        // Boss 7 (Min 35): 110,000 HP (Final Boss)
        BASE_HP: 1200,
        HP_GROWTH_FACTOR: 1.8,
        HP_TABLE: [1200, 3500, 8500, 18000, 35000, 65000, 110000],
        // Speed: slightly lower than player (3.5) so player can kite
        BASE_SPEED: 2.4,
        SPEED_PER_BOSS: 0.05,
        // Contact damage: ~20-30% of player max HP per hit
        BASE_CONTACT_DAMAGE: 25,
        CONTACT_DAMAGE_PER_BOSS: 5,
        // Invulnerability window after taking a hit (seconds)
        HIT_INVULNERABILITY: 1.0,
        CONTACT_DAMAGE_INTERVAL: 1.0,
        AURA_RADIUS: 120,
        RADIUS_PER_BOSS: 3
    },

    // Post-6 minute escalation
    ESCALATION: {
        START_TIME: 360, // 6 minutes
        SPAWN_RATE_MULTIPLIER: 2.5,
        BATCH_SIZE_MULTIPLIER: 3,
        SPEED_MULTIPLIER: 1.4,
        HP_FORMULA_BASE: 1.0,
        HP_FORMULA_SCALE: 0.15 // HP = HP_base * (1 + 0.15 * minutes)
    },

    // Starter Gun - default weapon from Level 1
    STARTER_GUN: {
        BASE_DAMAGE: 8,
        DAMAGE_PER_LEVEL: 3,
        BASE_FIRE_RATE: 2, // shots per second
        FIRE_RATE_PER_LEVEL: 0.3,
        BASE_RANGE: 400,
        PROJECTILE_SPEED: 12,
        BASE_PIERCE: 0,
        PIERCE_PER_LEVEL: 0.2,
        BASE_SPREAD: 1, // bullets per shot
        SPREAD_PER_LEVEL: 0.3, // +1 bullet every ~3 levels (up to 5)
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
        ENABLE_TIME: 120 // minute 2:00 in seconds
    },

    POOL_SIZES: {
        ENEMY: 800,
        PROJECTILE: 400,
        GEM: 250,
        PARTICLE: 400,
        MONOLITH: 10,
        TREASURE: 10,
        LIGHTNING: 50,
        SHADOW_CLONE: 5
    },

    GEM: {
        MAX_ACTIVE: 200,
        PICKUP_SPEED: 12,
        ATTRACT_SPEED: 8,
        CONSOLIDATION_RADIUS: 20,
        TIER_MULTIPLIERS: [1, 3, 9, 27]
    },

    WAVES: {
        INITIAL_SPAWN_RATE: 1.5,
        MIN_SPAWN_RATE: 0.1,
        SPAWN_RATE_DECAY: 0.015,
        MAX_ALIVE_ENEMIES: 300,
        WAVE_INTERVAL: 30,
        DIFFICULTY_SCALE: 1.15
    },

    MAX_WEAPON_LEVEL: 12,

    KATANA: {
        BASE_COUNT: 2,
        MAX_COUNT: 26,
        BASE_DAMAGE: 10,
        DAMAGE_PER_LEVEL: 5,
        BASE_SPEED: 3,
        SPEED_PER_LEVEL: 0.3,
        BASE_RANGE: 80,
        RANGE_PER_LEVEL: 4,
        BLADE_LENGTH: 36,
        BLADE_WIDTH: 5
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

    TREASURE: {
        RADIUS: 20,
        XP_REWARD: 100,
        GOLD_REWARD_MIN: 50,
        GOLD_REWARD_MAX: 150,
        UPGRADES_MIN: 1,
        UPGRADES_MAX: 3
    },

    UPGRADES: [
        { id: 'max_hp', name: 'Max HP +20', desc: 'Increase maximum health', icon: '❤️', type: 'passive', stat: 'maxHp', value: 20 },
        { id: 'speed_up', name: 'Speed +10%', desc: 'Move faster', icon: '👟', type: 'passive', stat: 'speed', value: 0.1, percent: true },
        { id: 'pickup', name: 'Pickup Range', desc: 'Larger pickup radius', icon: '🧲', type: 'passive', stat: 'pickupRadius', value: 30 },
        { id: 'regen', name: 'Regeneration', desc: 'Heal 1 HP/sec', icon: '💚', type: 'passive', stat: 'regen', value: 1 },
        { id: 'armor', name: 'Armor', desc: 'Reduce damage taken', icon: '🛡️', type: 'passive', stat: 'armor', value: 1 },
        { id: 'orbiter', name: 'Katana Orbiter', desc: 'Spinning blades around you', icon: '⚔️', type: 'weapon', weapon: 'orbiter' },
        { id: 'missile', name: 'Magic Missile', desc: 'Auto-fire homing missiles', icon: '🚀', type: 'weapon', weapon: 'missile' },
        { id: 'garlic', name: 'Garlic Aura', desc: 'Damaging aura around you', icon: '🧄', type: 'weapon', weapon: 'garlic' },
        { id: 'electric', name: 'Electric Shock', desc: 'Chain lightning bolts', icon: '⚡', type: 'weapon', weapon: 'electric' },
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
        { id: 'orbiter_evo', name: 'Katana Mastery', desc: 'Double damage + range', icon: '✨', type: 'evolution', weapon: 'orbiter' },
        { id: 'missile_evo', name: 'Barrage Evolution', desc: 'Triple missile count', icon: '💥', type: 'evolution', weapon: 'missile' },
        { id: 'electric_evo', name: 'Storm Evolution', desc: 'Chain to all nearby enemies', icon: '🌩️', type: 'evolution', weapon: 'electric' }
    ]
};

function xpForLevel(level) {
    return Math.floor(10 + level * 8 + level * level * 1.5);
}

function katanaBladeCount(level) {
    const base = CONFIG.KATANA.BASE_COUNT;
    const perLevel = 2;
    return Math.min(CONFIG.KATANA.MAX_COUNT, base + (level - 1) * perLevel);
}

// Calculate difficulty HP multiplier based on time
function timeBasedHpScale(gameTimeMinutes) {
    return CONFIG.ESCALATION.HP_FORMULA_BASE + CONFIG.ESCALATION.HP_FORMULA_SCALE * gameTimeMinutes;
}
