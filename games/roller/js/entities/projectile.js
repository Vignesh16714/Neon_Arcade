// Projectile - used for missiles, bullets, orbiter blades, boomerang axes, and garlic aura
// Plus standalone UltraBeam class for the screen-wiping laser
//
// ---------------------------------------------------------------
// Offscreen sprite cache for the most-drawn weapons (Katana blades
// and Electric Orbs). Each entry is an HTMLCanvasElement pre-rendered
// at asset-load time and stamped with ctx.drawImage() every frame.
// This avoids recreating gradients, arcs, and shadow paths 60 times
// per second on mobile GPUs.
// ---------------------------------------------------------------
const SPRITE_CACHE_VERSION = 2;
const _spriteCache = {
    version: 0,
    katana: null,         // base + evolved, single sprite per tier (rotated at draw)
    katanaEvo: null,
    electricOrb: null,    // single violet orb (rotated at draw)
    electricOrbCore: null // inner white-hot core only (drawn over the orb for the pulse)
};

function _buildKatanaSprite(evo) {
    const bladeLen = CONFIG.KATANA.BLADE_LENGTH + (evo ? 12 : 0);
    const bladeW = CONFIG.KATANA.BLADE_WIDTH + (evo ? 2 : 0);
    const hiltLen = 10;

    // Pad so the rotated sprite never clips the bounding box
    const pad = Math.max(bladeLen, bladeW) + 4;
    const size = (bladeLen + hiltLen + pad) * 2;
    const c = document.createElement('canvas');
    c.width = Math.ceil(size);
    c.height = Math.ceil(size);
    const cx = c.getContext('2d');

    cx.translate(size / 2, size / 2);
    // Sprite origin (0,0) is the blade's pivot at the player hilt end.

    // Outer blade halo (no shadowBlur - solid dual-color ring instead)
    const haloR = bladeLen * 1.05;
    const halo = cx.createRadialGradient(0, -hiltLen, 0, 0, -hiltLen, haloR);
    if (evo) {
        halo.addColorStop(0, 'rgba(255, 100, 255, 0.45)');
        halo.addColorStop(1, 'rgba(255, 100, 255, 0)');
    } else {
        halo.addColorStop(0, 'rgba(200, 240, 255, 0.4)');
        halo.addColorStop(1, 'rgba(200, 240, 255, 0)');
    }
    cx.fillStyle = halo;
    cx.beginPath();
    cx.arc(0, -hiltLen, haloR, 0, Math.PI * 2);
    cx.fill();

    // Curved katana blade shape (curved up; sprite is built with blade pointing -Y)
    cx.beginPath();
    cx.moveTo(0, -hiltLen);
    cx.lineTo(0, -hiltLen - bladeW * 0.4);
    cx.lineTo(bladeW * 0.6, -hiltLen - bladeW * 0.5);
    cx.lineTo(bladeW * 0.5, -hiltLen - bladeLen * 0.3);
    cx.quadraticCurveTo(bladeW * 0.3, -hiltLen - bladeLen * 0.7, bladeW * 0.1, -hiltLen - bladeLen * 0.95);
    cx.lineTo(0, -hiltLen - bladeLen);
    cx.lineTo(-bladeW * 0.1, -hiltLen - bladeLen * 0.95);
    cx.quadraticCurveTo(-bladeW * 0.3, -hiltLen - bladeLen * 0.7, -bladeW * 0.5, -hiltLen - bladeLen * 0.3);
    cx.lineTo(-bladeW * 0.6, -hiltLen - bladeW * 0.5);
    cx.lineTo(0, -hiltLen - bladeW * 0.4);
    cx.closePath();

    const bladeGrad = cx.createLinearGradient(-bladeW, 0, bladeW, 0);
    if (evo) {
        bladeGrad.addColorStop(0, '#660066');
        bladeGrad.addColorStop(0.3, '#cc44cc');
        bladeGrad.addColorStop(0.5, '#ff88ff');
        bladeGrad.addColorStop(0.7, '#cc44cc');
        bladeGrad.addColorStop(1, '#660066');
    } else {
        bladeGrad.addColorStop(0, '#445566');
        bladeGrad.addColorStop(0.3, '#aabbcc');
        bladeGrad.addColorStop(0.5, '#eeffff');
        bladeGrad.addColorStop(0.7, '#aabbcc');
        bladeGrad.addColorStop(1, '#445566');
    }
    cx.fillStyle = bladeGrad;
    cx.fill();
    cx.strokeStyle = evo ? '#ffaaff' : '#ccddff';
    cx.lineWidth = 1;
    cx.stroke();

    // Cutting edge highlight
    cx.beginPath();
    cx.moveTo(0, -hiltLen - bladeLen);
    cx.quadraticCurveTo(bladeW * 0.1, -hiltLen - bladeLen * 0.95, bladeW * 0.5, -hiltLen - bladeLen * 0.3);
    cx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    cx.lineWidth = 0.8;
    cx.stroke();

    // Tsuba (guard)
    cx.fillStyle = evo ? '#ffdd88' : '#aa8844';
    cx.beginPath();
    cx.ellipse(0, -hiltLen - bladeW * 0.4, bladeW * 0.8, bladeW * 0.25, 0, 0, Math.PI * 2);
    cx.fill();
    cx.strokeStyle = 'rgba(0,0,0,0.5)';
    cx.lineWidth = 0.5;
    cx.stroke();

    // Hilt wrap (just one rounded rect - kept simple in cache; rotated accents drop)
    cx.fillStyle = evo ? '#442200' : '#332211';
    cx.fillRect(-bladeW * 0.35, -hiltLen, bladeW * 0.7, hiltLen * 0.6);

    return { canvas: c, size, originX: size / 2, originY: size / 2 };
}

function _buildElectricOrbSprite() {
    const r = 10;
    const size = r * 4.8;       // padding for the halo
    const c = document.createElement('canvas');
    c.width = Math.ceil(size);
    c.height = Math.ceil(size);
    const cx = c.getContext('2d');
    cx.translate(size / 2, size / 2);

    // Outer violet aura (no shadowBlur)
    const aura = cx.createRadialGradient(0, 0, 0, 0, 0, r * 2.4);
    aura.addColorStop(0, 'rgba(192, 132, 252, 0.85)');
    aura.addColorStop(0.45, 'rgba(168, 85, 247, 0.55)');
    aura.addColorStop(0.85, 'rgba(124, 58, 237, 0.22)');
    aura.addColorStop(1, 'rgba(88, 28, 135, 0)');
    cx.fillStyle = aura;
    cx.beginPath();
    cx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
    cx.fill();

    // Violet core
    const core = cx.createRadialGradient(0, 0, 0, 0, 0, r);
    core.addColorStop(0, '#f5d0fe');
    core.addColorStop(0.25, '#e9d5ff');
    core.addColorStop(0.6, '#c084fc');
    core.addColorStop(0.85, '#a855f7');
    core.addColorStop(1, '#7e22ce');
    cx.fillStyle = core;
    cx.beginPath();
    cx.arc(0, 0, r, 0, Math.PI * 2);
    cx.fill();

    // White-hot core highlight
    cx.fillStyle = '#ffffff';
    cx.beginPath();
    cx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    cx.fill();

    return { canvas: c, size, originX: size / 2, originY: size / 2 };
}

function _buildElectricOrbCrackleSprite() {
    // Pre-rasterised crackle pattern rotated at draw time. Static noise baked in.
    const r = 10;
    const size = r * 4;
    const c = document.createElement('canvas');
    c.width = Math.ceil(size);
    c.height = Math.ceil(size);
    const cx = c.getContext('2d');
    cx.translate(size / 2, size / 2);
    cx.strokeStyle = 'rgba(216, 180, 254, 0.7)';
    cx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5;
        const r1 = r * 1.2;
        const r2 = r * 1.8;
        cx.beginPath();
        cx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        const midX = (Math.cos(a) * (r1 + r2) / 2);
        const midY = (Math.sin(a) * (r1 + r2) / 2);
        cx.lineTo(midX, midY);
        cx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        cx.stroke();
    }
    return { canvas: c, size, originX: size / 2, originY: size / 2 };
}

function _buildElectricOrbArcSprite() {
    // Pre-baked arc segment. Randomness baked in once.
    const w = 60;
    const h = 24;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cx = c.getContext('2d');
    cx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
    cx.lineWidth = 3.5;
    cx.lineCap = 'round';
    cx.beginPath();
    cx.moveTo(0, h / 2);
    for (let s = 1; s < 10; s++) {
        const t = s / 10;
        const mx = w * t;
        const my = h / 2 + (Math.sin(s * 3.7) * 6);
        cx.lineTo(mx, my);
    }
    cx.stroke();
    // bright inner core
    cx.strokeStyle = 'rgba(245, 208, 254, 0.95)';
    cx.lineWidth = 1.6;
    cx.beginPath();
    cx.moveTo(0, h / 2);
    for (let s = 1; s < 10; s++) {
        const t = s / 10;
        const mx = w * t;
        const my = h / 2 + (Math.sin(s * 3.7) * 3);
        cx.lineTo(mx, my);
    }
    cx.stroke();
    return { canvas: c, w, h };
}

function _buildElectricOrbShockwaveSprite() {
    // Static violet ring sprite - reused for every shockwave; we just scale it.
    const size = CONFIG.ELECTRIC_ORBS.SHOCKWAVE_RADIUS * 2 + 8;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const cx = c.getContext('2d');
    cx.translate(size / 2, size / 2);
    cx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
    cx.lineWidth = 5;
    cx.beginPath();
    cx.arc(0, 0, CONFIG.ELECTRIC_ORBS.SHOCKWAVE_RADIUS, 0, Math.PI * 2);
    cx.stroke();
    // inner bright ring
    cx.strokeStyle = 'rgba(245, 208, 254, 0.7)';
    cx.lineWidth = 2;
    cx.beginPath();
    cx.arc(0, 0, CONFIG.ELECTRIC_ORBS.SHOCKWAVE_RADIUS * 0.85, 0, Math.PI * 2);
    cx.stroke();
    return { canvas: c, size, originX: size / 2, originY: size / 2 };
}

function _ensureSpriteCache() {
    if (_spriteCache.version === SPRITE_CACHE_VERSION) return;
    _spriteCache.katana = _buildKatanaSprite(false);
    _spriteCache.katanaEvo = _buildKatanaSprite(true);
    _spriteCache.electricOrb = _buildElectricOrbSprite();
    _spriteCache.electricOrbCrackle = _buildElectricOrbCrackleSprite();
    _spriteCache.electricOrbArc = _buildElectricOrbArcSprite();
    _spriteCache.electricOrbShockwave = _buildElectricOrbShockwaveSprite();
    _spriteCache.version = SPRITE_CACHE_VERSION;
}

// Public API - consumed by player.js for Katana blades and used internally
// for Electric Orb rendering. Returns null until the cache is initialised
// so callers can safely fall back to procedural drawing on the first frame.
const ProjectileSprites = {
    init() { _ensureSpriteCache(); },
    get katana() { _ensureSpriteCache(); return _spriteCache.katana; },
    get katanaEvo() { _ensureSpriteCache(); return _spriteCache.katanaEvo; },
    get electricOrb() { _ensureSpriteCache(); return _spriteCache.electricOrb; },
    get electricOrbCrackle() { _ensureSpriteCache(); return _spriteCache.electricOrbCrackle; },
    get electricOrbArc() { _ensureSpriteCache(); return _spriteCache.electricOrbArc; },
    get electricOrbShockwave() { _ensureSpriteCache(); return _spriteCache.electricOrbShockwave; }
};

class Projectile {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.vx = 0;
        this.vy = 0;
        this.radius = 6;
        this.damage = 10;
        this.lifetime = 2;
        this.age = 0;
        this.type = 'bullet'; // 'bullet', 'missile', 'orbiter', 'enemy_shot', 'axe'
        this.angle = 0;
        this.orbitDist = 80;
        this.color = '#ffdd00';
        this.homing = false;
        this.piercing = false;
        this.pierceCount = 0;
        this.maxPierce = 0;
        this.hitEnemies = new Set();
        // Post-10m partial shield penetration flag
        this.isPenetrating = false;
        // Boomerang axe state
        this.axeState = 'outbound'; // 'outbound', 'inbound'
        this.axeStartX = 0;
        this.axeStartY = 0;
        this.axeTargetX = 0;
        this.axeTargetY = 0;
        this.axeOwner = null;
        this.axeDistance = 0;
        this.axeTraveled = 0;
        this.axeRotation = 0;
        this.axeRotationSpeed = 12;
        this.axeDirX = 0;
        this.axeDirY = 0;
        this.axeHitOutbound = new Set();
        this.axeHitInbound = new Set();
    }

    init(x, y, vx, vy, damage, type) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.damage = damage;
        this.type = type;
        this.age = 0;
        this.hitEnemies.clear();

        if (type === 'missile') {
            this.lifetime = 2.5;
            this.radius = 6;
            this.color = '#ffaa00';
            this.homing = true;
            this.piercing = false;
        } else if (type === 'orbiter') {
            this.lifetime = 999;
            this.radius = 10;
            this.color = '#44ddff';
            this.homing = false;
            this.piercing = true;
        } else if (type === 'enemy_shot') {
            this.lifetime = 4;
            this.radius = 8;
            this.color = '#ff44ff';
            this.homing = false;
            this.piercing = false;
            this.isPenetrating = false;
        } else if (type === 'bullet') {
            this.lifetime = 1.5;
            this.radius = 3;
            this.color = '#ffdd00';
            this.homing = false;
            this.piercing = false;
        } else if (type === 'axe') {
            // Boomerang axe: long enough to reach max travel + return trip
            this.lifetime = 3.0;
            this.radius = CONFIG.BOOMERANG_AXE.RADIUS;
            this.color = '#ddeeff';
            this.homing = false;
            this.piercing = true;
            this.axeState = 'outbound';
            this.axeTraveled = 0;
            this.axePauseTimer = 0;
            this.axeReturnSpeed = CONFIG.BOOMERANG_AXE.RETURN_SPEED;
            this.axeRotationSpeed = CONFIG.BOOMERANG_AXE.BASE_ROTATION_SPEED;
            this.axeHitOutbound = new Set();
            this.axeHitInbound = new Set();
            this.axeOwner = null;
            this.axeDistance = 0;
        }

        return this;
    }

    // Configure boomerang axe with target endpoint and owner
    initAxe(owner, targetX, targetY, distance, rotationSpeed) {
        this.axeOwner = owner;
        this.axeStartX = owner.x;
        this.axeStartY = owner.y;
        this.axeTargetX = targetX;
        this.axeTargetY = targetY;
        this.axeDistance = distance;
        this.axeRotationSpeed = rotationSpeed || CONFIG.BOOMERANG_AXE.BASE_ROTATION_SPEED;
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        this.axeDirX = dx / dist;
        this.axeDirY = dy / dist;
        // Initialize return state vars (fix for "undefined" reference on cold init)
        this.axeReturnSpeed = CONFIG.BOOMERANG_AXE.RETURN_SPEED;
        this.axePauseTimer = 0;
        this.axeState = 'outbound';
        this.axeTraveled = 0;
        if (this.axeHitOutbound) this.axeHitOutbound.clear();
        if (this.axeHitInbound) this.axeHitInbound.clear();
    }

    update(dt) {
        this.age += dt;

        if (this.age >= this.lifetime) {
            this.active = false;
            return;
        }

        if (this.type === 'orbiter') {
            return;
        }

        if (this.type === 'axe') {
            this._updateAxe(dt);
            return;
        }

        // Homing missile logic
        if (this.homing && this.target && this.target.active) {
            const dx = this.target.x - this.x;
            const dy = this.target.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 1) {
                const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
                const desiredVx = (dx / dist) * speed;
                const desiredVy = (dy / dist) * speed;
                const steer = 5 * dt;
                this.vx += (desiredVx - this.vx) * Math.min(steer, 1);
                this.vy += (desiredVy - this.vy) * Math.min(steer, 1);
            }
        }

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }

    _updateAxe(dt) {
        this.axeRotation += this.axeRotationSpeed * dt;

        if (this.axeState === 'outbound') {
            this.x += this.vx * dt * 60;
            this.y += this.vy * dt * 60;
            const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
            this.axeTraveled += speed * dt * 60;

            if (this.axeTraveled >= this.axeDistance || !this.axeOwner || !this.axeOwner.active) {
                // Brief pause at apex before returning
                this.axeState = 'pausing';
                this.axePauseTimer = CONFIG.BOOMERANG_AXE.PAUSE_DURATION;
                this.vx = 0;
                this.vy = 0;
            }
        } else if (this.axeState === 'pausing') {
            // Hover at max distance briefly
            this.axePauseTimer -= dt;
            if (this.axePauseTimer <= 0) {
                this.axeState = 'inbound';
            }
        } else {
            // Inbound: accelerate back toward player with homing
            if (!this.axeOwner || !this.axeOwner.active) {
                this.active = false;
                return;
            }
            const dx = this.axeOwner.x - this.x;
            const dy = this.axeOwner.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < CONFIG.BOOMERANG_AXE.CATCH_DISTANCE) {
                // Caught by player
                this.active = false;
                return;
            }

            // Desired velocity toward the player
            const desiredVx = (dx / dist) * this.axeReturnSpeed;
            const desiredVy = (dy / dist) * this.axeReturnSpeed;

            // Apply acceleration toward desired vector (return force)
            const accel = CONFIG.BOOMERANG_AXE.RETURN_ACCEL;
            const homing = CONFIG.BOOMERANG_AXE.HOMING_FACTOR;
            this.vx += (desiredVx - this.vx) * Math.min(homing * dt, 1);
            this.vy += (desiredVy - this.vy) * Math.min(homing * dt, 1);

            // Cap velocity to return speed
            const curSpeed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
            if (curSpeed > this.axeReturnSpeed) {
                this.vx = (this.vx / curSpeed) * this.axeReturnSpeed;
                this.vy = (this.vy / curSpeed) * this.axeReturnSpeed;
            }

            this.x += this.vx * dt * 60;
            this.y += this.vy * dt * 60;
        }
    }

    draw(ctx) {
        if (this.type === 'orbiter') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fillStyle = this.color;
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.6)';
            ctx.lineWidth = 2;
            ctx.stroke();
        } else if (this.type === 'enemy_shot') {
            this._drawEnemyShot(ctx);
        } else if (this.type === 'bullet') {
            this._drawBullet(ctx);
        } else if (this.type === 'axe') {
            this._drawAxe(ctx);
        } else {
            this._drawMissile(ctx);
        }
    }

    _drawBullet(ctx) {
        const angle = Math.atan2(this.vy, this.vx);
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(angle);

        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        const trailLen = Math.min(speed * 0.4, 14);

        ctx.beginPath();
        ctx.moveTo(-trailLen, 0);
        ctx.lineTo(0, 0);
        ctx.strokeStyle = 'rgba(255, 200, 50, 0.6)';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#ffff00';
        ctx.fillRect(-2, -1.5, 6, 3);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(2, -1, 2, 2);

        const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 8);
        glowGrad.addColorStop(0, 'rgba(255, 220, 50, 0.4)');
        glowGrad.addColorStop(1, 'rgba(255, 220, 50, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();

        ctx.restore();
    }

    _drawEnemyShot(ctx) {
        const angle = Math.atan2(this.vy, this.vx);
        const isPen = this.isPenetrating;
        const time = performance.now() / 1000;

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(angle);

        // Pulsating trail (more intense for penetrating projectiles)
        const trailLen = this.radius * 2.5;
        const pulse = 0.5 + Math.sin(time * 14) * 0.5;
        const trailGrad = ctx.createLinearGradient(-trailLen, 0, this.radius, 0);
        if (isPen) {
            trailGrad.addColorStop(0, 'rgba(255, 34, 34, 0)');
            trailGrad.addColorStop(0.5, `rgba(255, 34, 34, ${0.4 + pulse * 0.3})`);
            trailGrad.addColorStop(1, `rgba(255, 90, 90, ${0.85 + pulse * 0.15})`);
        } else {
            trailGrad.addColorStop(0, 'rgba(255, 68, 255, 0)');
            trailGrad.addColorStop(0.5, 'rgba(255, 68, 255, 0.3)');
            trailGrad.addColorStop(1, 'rgba(255, 120, 255, 0.8)');
        }
        ctx.beginPath();
        ctx.moveTo(-trailLen, -this.radius * 0.4);
        ctx.lineTo(0, 0);
        ctx.lineTo(-trailLen, this.radius * 0.4);
        ctx.closePath();
        ctx.fillStyle = trailGrad;
        ctx.fill();

        // Outer glow (red for penetrating)
        const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius * 2.2);
        if (isPen) {
            glowGrad.addColorStop(0, `rgba(255, 34, 34, ${0.7 + pulse * 0.2})`);
            glowGrad.addColorStop(0.6, `rgba(255, 80, 80, ${0.35 + pulse * 0.15})`);
            glowGrad.addColorStop(1, 'rgba(160, 0, 0, 0)');
        } else {
            glowGrad.addColorStop(0, 'rgba(255, 68, 255, 0.5)');
            glowGrad.addColorStop(1, 'rgba(255, 68, 255, 0)');
        }
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();

        // Core orb
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius);
        if (isPen) {
            coreGrad.addColorStop(0, '#ffe0e0');
            coreGrad.addColorStop(0.4, '#ff8888');
            coreGrad.addColorStop(0.8, '#ff2222');
            coreGrad.addColorStop(1, '#aa0000');
        } else {
            coreGrad.addColorStop(0, '#ffaaff');
            coreGrad.addColorStop(1, '#cc00cc');
        }
        ctx.fillStyle = coreGrad;
        ctx.fill();

        // Outline / stroke (no shadowBlur - mobile GPU bottleneck)
        if (isPen) {
            // High-intensity red outline - solid stroke only
            ctx.strokeStyle = `rgba(255, ${Math.floor(40 + pulse * 60)}, ${Math.floor(40 + pulse * 60)}, 1)`;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            // Secondary bright inner ring
            ctx.strokeStyle = `rgba(255, 200, 200, ${0.7 + pulse * 0.3})`;
            ctx.lineWidth = 1;
            ctx.stroke();
        } else {
            ctx.strokeStyle = 'rgba(255, 200, 255, 0.7)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        ctx.restore();
    }

    _drawMissile(ctx) {
        const angle = Math.atan2(this.vy, this.vx);
        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(angle);

        const tailLen = Math.min(speed * 4, 30);
        const tailGrad = ctx.createLinearGradient(-tailLen, 0, this.radius, 0);
        tailGrad.addColorStop(0, 'rgba(255, 170, 0, 0)');
        tailGrad.addColorStop(0.5, 'rgba(255, 170, 0, 0.3)');
        tailGrad.addColorStop(1, 'rgba(255, 220, 100, 0.8)');

        ctx.beginPath();
        ctx.moveTo(-tailLen, -this.radius * 0.4);
        ctx.lineTo(0, 0);
        ctx.lineTo(-tailLen, this.radius * 0.4);
        ctx.closePath();
        ctx.fillStyle = tailGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-tailLen * 0.7, -this.radius * 0.6);
        ctx.lineTo(-this.radius * 0.5, 0);
        ctx.lineTo(-tailLen * 0.7, this.radius * 0.6);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 130, 0, 0.2)';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(this.radius * 1.2, 0);
        ctx.lineTo(-this.radius * 0.5, -this.radius * 0.6);
        ctx.lineTo(-this.radius * 0.8, 0);
        ctx.lineTo(-this.radius * 0.5, this.radius * 0.6);
        ctx.closePath();

        const bodyGrad = ctx.createLinearGradient(-this.radius, 0, this.radius * 1.2, 0);
        bodyGrad.addColorStop(0, '#cc6600');
        bodyGrad.addColorStop(0.4, '#ff9900');
        bodyGrad.addColorStop(0.7, '#ffcc44');
        bodyGrad.addColorStop(1, '#ffffaa');
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 200, 0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const coreGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius * 1.5);
        coreGlow.addColorStop(0, 'rgba(255, 255, 200, 0.6)');
        coreGlow.addColorStop(1, 'rgba(255, 200, 100, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = coreGlow;
        ctx.fill();

        ctx.restore();
    }

    _drawAxe(ctx) {
        // Spinning double-bladed battle axe
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.axeRotation);

        const r = this.radius;
        const bladeLen = r * 1.6;
        const bladeW = r * 0.9;
        const handleLen = r * 0.8;

        // Outer glow
        const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, bladeLen * 1.3);
        glowGrad.addColorStop(0, 'rgba(200, 230, 255, 0.55)');
        glowGrad.addColorStop(0.5, 'rgba(150, 200, 255, 0.25)');
        glowGrad.addColorStop(1, 'rgba(100, 180, 255, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, bladeLen * 1.3, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();

        // Left blade (curved crescent)
        ctx.beginPath();
        ctx.moveTo(0, -handleLen);
        ctx.quadraticCurveTo(-bladeW * 0.6, -bladeW * 0.2, -bladeLen, -bladeW * 0.4);
        ctx.quadraticCurveTo(-bladeLen * 1.05, 0, -bladeLen, bladeW * 0.4);
        ctx.quadraticCurveTo(-bladeW * 0.6, bladeW * 0.2, 0, handleLen);
        ctx.closePath();

        const bladeGrad = ctx.createLinearGradient(-bladeLen, 0, 0, 0);
        bladeGrad.addColorStop(0, '#aaccff');
        bladeGrad.addColorStop(0.5, '#ffffff');
        bladeGrad.addColorStop(1, '#ddeeff');
        ctx.fillStyle = bladeGrad;
        ctx.fill();
        ctx.strokeStyle = '#88aaff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Right blade (mirror)
        ctx.beginPath();
        ctx.moveTo(0, -handleLen);
        ctx.quadraticCurveTo(bladeW * 0.6, -bladeW * 0.2, bladeLen, -bladeW * 0.4);
        ctx.quadraticCurveTo(bladeLen * 1.05, 0, bladeLen, bladeW * 0.4);
        ctx.quadraticCurveTo(bladeW * 0.6, bladeW * 0.2, 0, handleLen);
        ctx.closePath();
        ctx.fillStyle = bladeGrad;
        ctx.fill();
        ctx.stroke();

        // Blade cutting edge highlights
        ctx.beginPath();
        ctx.moveTo(-bladeLen, -bladeW * 0.4);
        ctx.quadraticCurveTo(-bladeLen * 1.05, 0, -bladeLen, bladeW * 0.4);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bladeLen, -bladeW * 0.4);
        ctx.quadraticCurveTo(bladeLen * 1.05, 0, bladeLen, bladeW * 0.4);
        ctx.stroke();

        // Center wooden handle
        ctx.beginPath();
        ctx.fillStyle = '#6b4422';
        ctx.strokeStyle = '#3a2510';
        ctx.lineWidth = 1.5;
        ctx.moveTo(-handleLen * 0.2, -handleLen);
        ctx.lineTo(handleLen * 0.2, -handleLen);
        ctx.lineTo(handleLen * 0.3, handleLen);
        ctx.lineTo(-handleLen * 0.3, handleLen);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Handle wrap detail
        ctx.beginPath();
        ctx.strokeStyle = '#3a2510';
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
            const ty = -handleLen + handleLen * 0.25 + i * handleLen * 0.25;
            ctx.moveTo(-handleLen * 0.3, ty);
            ctx.lineTo(handleLen * 0.3, ty + handleLen * 0.1);
        }
        ctx.stroke();

        // Center golden pommel cap
        ctx.beginPath();
        ctx.arc(0, handleLen * 0.6, handleLen * 0.35, 0, Math.PI * 2);
        const pommelGrad = ctx.createRadialGradient(0, handleLen * 0.6, 0, 0, handleLen * 0.6, handleLen * 0.4);
        pommelGrad.addColorStop(0, '#ffeeaa');
        pommelGrad.addColorStop(1, '#aa7722');
        ctx.fillStyle = pommelGrad;
        ctx.fill();
        ctx.strokeStyle = '#664411';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Sparkle glints on blade tips
        const sparkleTime = performance.now() / 1000;
        const sparkle = 0.5 + Math.sin(sparkleTime * 12 + this.x) * 0.5;
        ctx.beginPath();
        ctx.arc(-bladeLen * 0.9, -bladeW * 0.2, 1.5 * sparkle, 0, Math.PI * 2);
        ctx.arc(bladeLen * 0.9, bladeW * 0.2, 1.5 * sparkle, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.6 + sparkle * 0.4})`;
        ctx.fill();

        ctx.restore();
    }
}

// Garlic Aura - continuous damage ring around player
class GarlicAura {
    constructor() {
        this.active = false;
        this.radius = 60;
        this.damage = 8;
        this.tickRate = 0.5;
        this.timer = 0;
        this.level = 1;
        this.evolved = false;
        // Edge ripple flash when a Spewer shot is blocked
        this.rippleTimer = 0;
        this.rippleAngle = 0;
    }

    triggerRipple(impactX, impactY, player) {
        this.rippleTimer = 0.3;
        if (player) {
            this.rippleAngle = Math.atan2(impactY - player.y, impactX - player.x);
        } else if (this._lastPlayer) {
            this.rippleAngle = Math.atan2(impactY - this._lastPlayer.y, impactX - this._lastPlayer.x);
        }
    }

    update(dt, player, enemies, grid) {
        if (!this.active) return;

        this._lastPlayer = player;
        if (this.rippleTimer > 0) this.rippleTimer -= dt;

        this.timer += dt;
        if (this.timer < this.tickRate) return;
        this.timer -= this.tickRate;

        const queryResult = [];
        grid.query(player.x, player.y, this.radius, queryResult);

        const dmgMultiplier = this.evolved ? 2 : 1;

        for (let i = 0; i < queryResult.length; i++) {
            const e = queryResult[i];
            if (!e.active) continue;
            const dx = e.x - player.x;
            const dy = e.y - player.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < this.radius + e.radius) {
                e.takeDamage(this.damage * dmgMultiplier, player);
            }
        }
    }

    draw(ctx, player) {
        if (!this.active) return;

        const time = performance.now() / 1000;
        const pulse = Math.sin(time * 4) * 0.15 + 1;
        const baseRadius = this.radius * pulse;

        const auraGrad = ctx.createRadialGradient(
            player.x, player.y, baseRadius * 0.3,
            player.x, player.y, baseRadius
        );
        if (this.evolved) {
            auraGrad.addColorStop(0, 'rgba(200, 100, 255, 0.2)');
            auraGrad.addColorStop(0.6, 'rgba(150, 50, 200, 0.1)');
            auraGrad.addColorStop(1, 'rgba(100, 0, 150, 0)');
        } else {
            auraGrad.addColorStop(0, 'rgba(180, 255, 100, 0.2)');
            auraGrad.addColorStop(0.6, 'rgba(120, 200, 60, 0.08)');
            auraGrad.addColorStop(1, 'rgba(80, 150, 30, 0)');
        }

        ctx.beginPath();
        const segments = 32;
        for (let i = 0; i <= segments; i++) {
            const angle = (Math.PI * 2 * i) / segments;
            const waveOffset = Math.sin(angle * 6 + time * 5) * 4;
            const r = baseRadius + waveOffset;
            const px = player.x + Math.cos(angle) * r;
            const py = player.y + Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = auraGrad;
        ctx.fill();

        ctx.beginPath();
        for (let i = 0; i <= segments; i++) {
            const angle = (Math.PI * 2 * i) / segments;
            const waveOffset = Math.sin(angle * 6 + time * 5) * 4;
            const r = baseRadius + waveOffset;
            const px = player.x + Math.cos(angle) * r;
            const py = player.y + Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = this.evolved
            ? 'rgba(200, 100, 255, 0.5)'
            : 'rgba(180, 255, 100, 0.4)';
        ctx.lineWidth = 2;
        ctx.stroke();

        const innerPulse = Math.sin(time * 6) * 0.2 + 0.8;
        ctx.beginPath();
        ctx.arc(player.x, player.y, baseRadius * 0.6 * innerPulse, 0, Math.PI * 2);
        ctx.strokeStyle = this.evolved
            ? 'rgba(255, 150, 255, 0.3)'
            : 'rgba(200, 255, 120, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const particleCount = 8;
        for (let i = 0; i < particleCount; i++) {
            const pAngle = (Math.PI * 2 * i) / particleCount + time * 2;
            const pr = baseRadius * 0.85;
            const px = player.x + Math.cos(pAngle) * pr;
            const py = player.y + Math.sin(pAngle) * pr;
            ctx.beginPath();
            ctx.arc(px, py, 2, 0, Math.PI * 2);
            ctx.fillStyle = this.evolved
                ? 'rgba(255, 180, 255, 0.7)'
                : 'rgba(200, 255, 150, 0.6)';
            ctx.fill();
        }

        // Edge ripple flash when a Spewer shot was blocked by the barrier
        if (this.rippleTimer > 0) {
            const rippleAlpha = this.rippleTimer / 0.3;
            const rippleR = baseRadius + 6;
            // Arc segment on the rim where the block occurred
            ctx.beginPath();
            const arcSpan = 0.9;
            const startA = this.rippleAngle - arcSpan * 0.5;
            const endA = this.rippleAngle + arcSpan * 0.5;
            ctx.arc(player.x, player.y, rippleR, startA, endA);
            ctx.strokeStyle = this.evolved
                ? `rgba(180, 230, 255, ${0.9 * rippleAlpha})`
                : `rgba(255, 255, 180, ${0.9 * rippleAlpha})`;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.stroke();

            // Inner expanding ring
            const expandR = rippleR - 4 * (1 - rippleAlpha);
            ctx.beginPath();
            ctx.arc(player.x, player.y, expandR, startA, endA);
            ctx.strokeStyle = this.evolved
                ? `rgba(255, 255, 255, ${0.6 * rippleAlpha})`
                : `rgba(220, 255, 200, ${0.6 * rippleAlpha})`;
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }
}

// Ultra Beam - massive piercing laser fired in the player's aim direction
// Cap: 5 Levels. Unlocks at minute 6:00. Infinitely pierces enemies/bosses.
class UltraBeam {
    constructor() {
        this.active = false;
        this.duration = CONFIG.ULTRA_BEAM.DURATION;
        this.age = 0;
        this.cooldown = 0;
        this.maxCooldown = CONFIG.ULTRA_BEAM.BASE_COOLDOWN;
        this.level = 1;
        this.damagePerTick = CONFIG.ULTRA_BEAM.BASE_DAMAGE_PER_TICK;
        this.tickInterval = 1 / CONFIG.ULTRA_BEAM.TICKS_PER_SECOND_BASE;
        this.tickTimer = 0;
        this.beamWidth = CONFIG.ULTRA_BEAM.BASE_BEAM_WIDTH;
        this.maxRange = CONFIG.ULTRA_BEAM.MAX_RANGE;
        this.angle = 0;
        this.originX = 0;
        this.originY = 0;
        this.owner = null;
        this.hitEnemies = new Set();
        this.shakeTimer = 0;
        this.shakeIntensity = 0;
    }

    setLevel(level) {
        this.level = level;
        this.damagePerTick = CONFIG.ULTRA_BEAM.BASE_DAMAGE_PER_TICK +
            (level - 1) * CONFIG.ULTRA_BEAM.DAMAGE_PER_TICK_PER_LEVEL;
        this.beamWidth = CONFIG.ULTRA_BEAM.BASE_BEAM_WIDTH +
            (level - 1) * CONFIG.ULTRA_BEAM.BEAM_WIDTH_PER_LEVEL;
        this.maxCooldown = Math.max(2,
            CONFIG.ULTRA_BEAM.BASE_COOLDOWN - (level - 1) * CONFIG.ULTRA_BEAM.COOLDOWN_REDUCTION_PER_LEVEL);
        const tps = CONFIG.ULTRA_BEAM.TICKS_PER_SECOND_BASE +
            (level - 1) * CONFIG.ULTRA_BEAM.TICKS_PER_SECOND_PER_LEVEL;
        this.tickInterval = 1 / tps;
    }

    canFire(gameTime) {
        return gameTime >= CONFIG.ULTRA_BEAM.UNLOCK_TIME && this.cooldown <= 0;
    }

    fire(owner, angle) {
        this.active = true;
        this.age = 0;
        this.tickTimer = 0;
        this.angle = angle;
        this.originX = owner.x;
        this.originY = owner.y;
        this.owner = owner;
        this.hitEnemies.clear();
        this.cooldown = this.maxCooldown;
        this.shakeTimer = this.duration;
        this.shakeIntensity = CONFIG.ULTRA_BEAM.SHAKE_INTENSITY;
    }

    update(dt, grid, gameTime) {
        if (this.cooldown > 0) this.cooldown -= dt;
        if (this.shakeTimer > 0) this.shakeTimer -= dt;

        if (!this.active) return;

        this.age += dt;
        if (this.age >= this.duration) {
            this.active = false;
            return;
        }

        // Update origin to track player
        if (this.owner && this.owner.active) {
            this.originX = this.owner.x;
            this.originY = this.owner.y;
        }

        // Damage ticks
        this.tickTimer += dt;
        if (this.tickTimer >= this.tickInterval) {
            this.tickTimer -= this.tickInterval;
            this._damageTick(grid);
        }
    }

    _damageTick(grid) {
        if (!this.owner) return;
        const dmgMult = this.owner.getBuffMultiplier('damage');

        // Query enemies along beam direction (use a wide range)
        const queryResult = [];
        grid.query(this.originX, this.originY, this.maxRange, queryResult);

        const cosA = Math.cos(this.angle);
        const sinA = Math.sin(this.angle);
        const halfWidth = this.beamWidth * 0.5;

        for (let i = 0; i < queryResult.length; i++) {
            const e = queryResult[i];
            if (!e.active) continue;
            const dx = e.x - this.originX;
            const dy = e.y - this.originY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > this.maxRange) continue;

            // Project enemy onto beam axis
            const projDist = dx * cosA + dy * sinA;
            if (projDist < 0) continue;

            // Perpendicular distance from beam axis
            const perpX = dx - cosA * projDist;
            const perpY = dy - sinA * projDist;
            const perpDist = Math.sqrt(perpX * perpX + perpY * perpY);

            // Beam-width collision check (account for enemy radius)
            if (perpDist < halfWidth + e.radius) {
                e.takeDamage(this.damagePerTick * dmgMult, this.owner);
                this.hitEnemies.add(e);
            }
        }
    }

    getShakeOffset() {
        if (this.shakeTimer <= 0) return { x: 0, y: 0 };
        const t = this.shakeTimer / this.duration;
        const intensity = this.shakeIntensity * t;
        return {
            x: (Math.random() - 0.5) * intensity,
            y: (Math.random() - 0.5) * intensity
        };
    }

    draw(ctx) {
        if (!this.active) return;

        const time = performance.now() / 1000;
        const ageRatio = this.age / this.duration;
        const alpha = 1 - ageRatio * ageRatio; // fade out at end
        const halfW = this.beamWidth * 0.5;

        // End point (max range along beam direction)
        const endX = this.originX + Math.cos(this.angle) * this.maxRange;
        const endY = this.originY + Math.sin(this.angle) * this.maxRange;

        // Outer cyan/magenta glow halo
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Layer 1: Wide cyan glow
        ctx.beginPath();
        ctx.moveTo(this.originX, this.originY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = `rgba(80, 200, 255, ${0.15 * alpha})`;
        ctx.lineWidth = this.beamWidth * 2.2;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Layer 2: Magenta halo
        ctx.beginPath();
        ctx.moveTo(this.originX, this.originY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = `rgba(255, 80, 220, ${0.22 * alpha})`;
        ctx.lineWidth = this.beamWidth * 1.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Layer 3: White-blue mid beam
        ctx.beginPath();
        ctx.moveTo(this.originX, this.originY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = `rgba(180, 230, 255, ${0.55 * alpha})`;
        ctx.lineWidth = this.beamWidth * 0.9;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Layer 4: Bright cyan inner
        ctx.beginPath();
        ctx.moveTo(this.originX, this.originY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = `rgba(220, 250, 255, ${0.85 * alpha})`;
        ctx.lineWidth = this.beamWidth * 0.45;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Layer 5: White-hot core
        ctx.beginPath();
        ctx.moveTo(this.originX, this.originY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * alpha})`;
        ctx.lineWidth = this.beamWidth * 0.18;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.restore();

        // Muzzle burst at origin
        const muzzleGrad = ctx.createRadialGradient(this.originX, this.originY, 0, this.originX, this.originY, this.beamWidth * 1.4);
        muzzleGrad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * alpha})`);
        muzzleGrad.addColorStop(0.3, `rgba(180, 230, 255, ${0.7 * alpha})`);
        muzzleGrad.addColorStop(0.7, `rgba(100, 180, 255, ${0.3 * alpha})`);
        muzzleGrad.addColorStop(1, 'rgba(80, 200, 255, 0)');
        ctx.beginPath();
        ctx.arc(this.originX, this.originY, this.beamWidth * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = muzzleGrad;
        ctx.fill();

        // Energy crackling particles along beam
        const particleCount = Math.floor(this.beamWidth / 6);
        for (let i = 0; i < particleCount; i++) {
            const t = (time * 4 + i * 0.37) % 1;
            const px = this.originX + Math.cos(this.angle) * this.maxRange * t;
            const py = this.originY + Math.sin(this.angle) * this.maxRange * t;
            const perpAngle = this.angle + Math.PI / 2;
            const offsetX = Math.cos(perpAngle) * (Math.random() - 0.5) * this.beamWidth * 0.6;
            const offsetY = Math.sin(perpAngle) * (Math.random() - 0.5) * this.beamWidth * 0.6;
            ctx.beginPath();
            ctx.arc(px + offsetX, py + offsetY, 1.5 + Math.random() * 1.5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(200, 240, 255, ${0.7 * alpha})`;
            ctx.fill();
        }
    }
}

// Electric Orbs - high-voltage violet spheres orbiting the hero
// Unlocks at minute 7:00, max 5 levels, scales from 2 to 10 orbs
// Layered between inner Garlic aura and outer Katana blades
// Stuns enemies on contact and emits wide violet shockwaves
class ElectricOrbs {
    constructor() {
        this.active = false;
        this.angle = 0;
        this.angularSpeed = 2.4;       // radians per second
        this.orbs = [];                // computed each frame
        this.shockwaves = [];          // expanding wide shockwave pulses
        this.level = 1;
        this.count = CONFIG.ELECTRIC_ORBS.BASE_COUNT;
        this.radius = CONFIG.ELECTRIC_ORBS.BASE_RADIUS;
        this.damage = CONFIG.ELECTRIC_ORBS.BASE_DAMAGE;
        this.tickTimer = 0;
        this.tickRate = CONFIG.ELECTRIC_ORBS.TICK_RATE;
        this.owner = null;
        this.arcTimer = 0;
        this._hitSet = null;
    }

    setLevel(level) {
        this.level = Math.max(1, Math.min(CONFIG.ELECTRIC_ORBS.MAX_LEVEL, level));
        this.count = electricOrbCount(this.level);
        this.radius = CONFIG.ELECTRIC_ORBS.BASE_RADIUS +
                      (this.level - 1) * CONFIG.ELECTRIC_ORBS.RADIUS_PER_LEVEL;
        this.damage = CONFIG.ELECTRIC_ORBS.BASE_DAMAGE +
                      (this.level - 1) * CONFIG.ELECTRIC_ORBS.DAMAGE_PER_LEVEL;
    }

    activate(owner) {
        this.active = true;
        this.owner = owner;
        this.angle = 0;
        this.shockwaves.length = 0;
    }

    deactivate() {
        this.active = false;
        this.orbs.length = 0;
        this.shockwaves.length = 0;
    }

    // Return array of {x, y, radius} for shield grid population
    getOrbHitboxes() {
        return this.orbs;
    }

    update(dt, grid, gameTime) {
        if (!this.active || !this.owner || !this.owner.active) {
            this.orbs.length = 0;
            return;
        }

        // Rotate orbs
        this.angle += this.angularSpeed * dt;
        this.arcTimer += dt;

        // Compute positions
        const owner = this.owner;
        this.orbs.length = 0;
        for (let i = 0; i < this.count; i++) {
            const a = this.angle + (Math.PI * 2 * i) / this.count;
            const ox = owner.x + Math.cos(a) * this.radius;
            const oy = owner.y + Math.sin(a) * this.radius;
            this.orbs.push({ x: ox, y: oy, radius: CONFIG.ELECTRIC_ORBS.ENEMY_SHIELD_RADIUS, active: true, kind: 'orb' });
        }

        // Damage tick: check each orb against nearby enemies, apply stun + spawn shockwave
        this.tickTimer += dt;
        if (this.tickTimer >= this.tickRate) {
            this.tickTimer -= this.tickRate;
            this._damageTick(grid, owner);
        }

        // Update shockwaves
        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            const sw = this.shockwaves[i];
            sw.age += dt;
            if (sw.age >= sw.duration) {
                this.shockwaves.splice(i, 1);
            }
        }
    }

    _damageTick(grid, owner) {
        if (!grid) return;
        const dmgMult = owner.getBuffMultiplier('damage');
        const hitSet = this._hitSet || (this._hitSet = new Set());
        hitSet.clear();
        for (let i = 0; i < this.orbs.length; i++) {
            const orb = this.orbs[i];
            const result = [];
            grid.queryLocal(orb.x, orb.y, result);
            for (let j = 0; j < result.length; j++) {
                const e = result[j];
                if (!e.active || hitSet.has(e)) continue;
                const dx = e.x - orb.x;
                const dy = e.y - orb.y;
                const rsum = e.radius + orb.radius;
                if (dx * dx + dy * dy < rsum * rsum) {
                    e.takeDamage(this.damage * dmgMult, owner);
                    // Paralyzing stun (halts enemy movement vector)
                    e.stunTimer = CONFIG.ELECTRIC_ORBS.STUN_DURATION;
                    e.isStunned = true;
                    hitSet.add(e);
                    // Spawn expanding violet shockwave from impact point
                    this.shockwaves.push({
                        x: orb.x,
                        y: orb.y,
                        age: 0,
                        duration: CONFIG.ELECTRIC_ORBS.SHOCKWAVE_DURATION,
                        maxRadius: CONFIG.ELECTRIC_ORBS.SHOCKWAVE_RADIUS,
                        damage: this.damage * dmgMult * CONFIG.ELECTRIC_ORBS.SHOCKWAVE_DAMAGE_MULT,
                        knockback: CONFIG.ELECTRIC_ORBS.SHOCKWAVE_KNOCKBACK,
                        owner: owner
                    });
                }
            }
        }

        // Resolve shockwave damage & knockback vs nearby enemies (wide area)
        for (let s = 0; s < this.shockwaves.length; s++) {
            const sw = this.shockwaves[s];
            if (sw.age > 0.05) continue; // initial-frame damage application
            const result = [];
            grid.query(sw.x, sw.y, sw.maxRadius, result);
            const swHit = sw._hitSet || (sw._hitSet = new Set());
            for (let j = 0; j < result.length; j++) {
                const e = result[j];
                if (!e.active || swHit.has(e)) continue;
                const dx = e.x - sw.x;
                const dy = e.y - sw.y;
                if (dx * dx + dy * dy < sw.maxRadius * sw.maxRadius) {
                    e.takeDamage(sw.damage, sw.owner);
                    // Knockback away from shockwave center
                    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                    e.vx += (dx / dist) * sw.knockback;
                    e.vy += (dy / dist) * sw.knockback;
                    swHit.add(e);
                }
            }
        }
    }

    draw(ctx) {
        if (!this.active || this.orbs.length === 0) return;
        const owner = this.owner;

        // Draw expanding violet shockwaves first (behind orbs) - using cached sprite
        const sw = ProjectileSprites.electricOrbShockwave;
        if (sw) {
            for (let s = 0; s < this.shockwaves.length; s++) {
                this._drawShockwave(ctx, this.shockwaves[s], sw);
            }
        } else {
            for (let s = 0; s < this.shockwaves.length; s++) {
                this._drawShockwave(ctx, this.shockwaves[s], null);
            }
        }

        // Inter-orb arcs (cached, no per-frame shadowBlur)
        const arcSprite = ProjectileSprites.electricOrbArc;
        if (arcSprite && this.orbs.length >= 2) {
            const arcChance = CONFIG.ELECTRIC_ORBS.ARC_CHANCE *
                (0.5 + (this.level - 1) * 0.15);
            const arcCount = 1 + Math.floor(this.level / 2);
            for (let a = 0; a < arcCount; a++) {
                if (Math.random() < arcChance) {
                    const i = Math.floor(Math.random() * this.orbs.length);
                    const j = (i + 1 + Math.floor(Math.random() * (this.orbs.length - 1))) % this.orbs.length;
                    if (i !== j) {
                        this._drawArc(ctx, this.orbs[i], this.orbs[j], arcSprite);
                    }
                }
            }
        }

        // Draw each orb via cached sprite
        const orbSprite = ProjectileSprites.electricOrb;
        const crackle = ProjectileSprites.electricOrbCrackle;
        if (orbSprite) {
            for (let i = 0; i < this.orbs.length; i++) {
                const orb = this.orbs[i];
                ctx.drawImage(
                    orbSprite.canvas,
                    orb.x - orbSprite.size / 2,
                    orb.y - orbSprite.size / 2,
                    orbSprite.size,
                    orbSprite.size
                );
                if (crackle) {
                    ctx.drawImage(
                        crackle.canvas,
                        orb.x - crackle.size / 2,
                        orb.y - crackle.size / 2,
                        crackle.size,
                        crackle.size
                    );
                }
            }
        } else {
            const time = performance.now() / 1000;
            for (let i = 0; i < this.orbs.length; i++) {
                const orb = this.orbs[i];
                this._drawOrb(ctx, orb.x, orb.y, time, i);
            }
        }
    }

    _drawOrb(ctx, x, y, time, idx) {
        // Fallback procedural draw (no shadowBlur - solid dual-color fills only).
        const pulse = 0.5 + Math.sin(time * 9 + idx * 0.7) * 0.5;
        const r = 10;

        ctx.beginPath();
        ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
        const aura = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
        aura.addColorStop(0, `rgba(192, 132, 252, ${0.7 + pulse * 0.25})`);
        aura.addColorStop(0.45, `rgba(168, 85, 247, ${0.45 + pulse * 0.2})`);
        aura.addColorStop(0.85, `rgba(124, 58, 237, ${0.2})`);
        aura.addColorStop(1, 'rgba(88, 28, 135, 0)');
        ctx.fillStyle = aura;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        const core = ctx.createRadialGradient(x, y, 0, x, y, r);
        core.addColorStop(0, '#f5d0fe');
        core.addColorStop(0.25, '#e9d5ff');
        core.addColorStop(0.6, '#c084fc');
        core.addColorStop(0.85, '#a855f7');
        core.addColorStop(1, '#7e22ce');
        ctx.fillStyle = core;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x, y, r * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
    }

    _drawArc(ctx, a, b, arcSprite) {
        // Stamped arc sprite, rotated to face b from a.
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) return;

        if (arcSprite) {
            const angle = Math.atan2(dy, dx);
            ctx.save();
            ctx.translate(a.x, a.y);
            ctx.rotate(angle);
            ctx.drawImage(arcSprite.canvas, 0, -arcSprite.h / 2, arcSprite.w, arcSprite.h);
            ctx.restore();
            return;
        }

        // Procedural fallback (no shadowBlur)
        const segments = 10;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        for (let s = 1; s < segments; s++) {
            const t = s / segments;
            const mx = a.x + dx * t;
            const my = a.y + dy * t;
            const perpX = -dy / dist;
            const perpY = dx / dist;
            const offset = (Math.random() - 0.5) * 14;
            ctx.lineTo(mx + perpX * offset, my + perpY * offset);
        }
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        for (let s = 1; s < segments; s++) {
            const t = s / segments;
            const mx = a.x + dx * t;
            const my = a.y + dy * t;
            const perpX = -dy / dist;
            const perpY = dx / dist;
            const offset = (Math.random() - 0.5) * 6;
            ctx.lineTo(mx + perpX * offset, my + perpY * offset);
        }
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = 'rgba(245, 208, 254, 0.95)';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.stroke();
    }

    _drawShockwave(ctx, sw, shockwaveSprite) {
        const t = sw.age / sw.duration;
        const radius = sw.maxRadius * t;
        const alpha = (1 - t) * 0.85;

        if (shockwaveSprite) {
            const sizeScale = radius / CONFIG.ELECTRIC_ORBS.SHOCKWAVE_RADIUS;
            const size = shockwaveSprite.size * sizeScale;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.drawImage(
                shockwaveSprite.canvas,
                sw.x - size / 2,
                sw.y - size / 2,
                size,
                size
            );
            ctx.restore();
            return;
        }

        // Procedural fallback (no shadowBlur)
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(192, 132, 252, ${alpha * 0.75})`;
        ctx.lineWidth = 4 + (1 - t) * 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(sw.x, sw.y, radius * 0.85, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(245, 208, 254, ${alpha * 0.6})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }
}
