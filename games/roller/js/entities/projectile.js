// Projectile - used for missiles, bullets, orbiter blades, and garlic aura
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
        this.type = 'bullet'; // 'bullet', 'missile', 'orbiter', 'enemy_shot'
        this.angle = 0;
        this.orbitDist = 80;
        this.color = '#ffdd00';
        this.homing = false;
        this.piercing = false;
        this.pierceCount = 0;
        this.maxPierce = 0;
        this.hitEnemies = new Set();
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
        } else if (type === 'bullet') {
            this.lifetime = 1.5;
            this.radius = 3;
            this.color = '#ffdd00';
            this.homing = false;
            this.piercing = false;
        }

        return this;
    }

    update(dt) {
        this.age += dt;

        if (this.age >= this.lifetime) {
            this.active = false;
            return;
        }

        if (this.type === 'orbiter') {
            // Orbiter position controlled by player
            return;
        }

        // Homing missile logic
        if (this.homing && this.target && this.target.active) {
            const dx = this.target.x - this.x;
            const dy = this.target.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 1) {
                const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
                // Steer toward target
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
        } else {
            this._drawMissile(ctx);
        }
    }

    _drawBullet(ctx) {
        const angle = Math.atan2(this.vy, this.vx);
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(angle);

        // Tracer trail
        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        const trailLen = Math.min(speed * 0.4, 14);

        ctx.beginPath();
        ctx.moveTo(-trailLen, 0);
        ctx.lineTo(0, 0);
        ctx.strokeStyle = 'rgba(255, 200, 50, 0.6)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Bullet core (pixelated rectangle)
        ctx.fillStyle = '#ffff00';
        ctx.fillRect(-2, -1.5, 6, 3);

        // Bright tip
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(2, -1, 2, 2);

        // Glow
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

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(angle);

        // Glowing purple projectile
        const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius * 2);
        glowGrad.addColorStop(0, 'rgba(255, 68, 255, 0.5)');
        glowGrad.addColorStop(1, 'rgba(255, 68, 255, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 2, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();

        // Core orb
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius);
        coreGrad.addColorStop(0, '#ffaaff');
        coreGrad.addColorStop(1, '#cc00cc');
        ctx.fillStyle = coreGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 200, 255, 0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Tail
        ctx.beginPath();
        ctx.moveTo(-this.radius, -this.radius * 0.3);
        ctx.lineTo(-this.radius * 2.5, 0);
        ctx.lineTo(-this.radius, this.radius * 0.3);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 68, 255, 0.3)';
        ctx.fill();

        ctx.restore();
    }

    _drawMissile(ctx) {
        // Calculate velocity angle for orientation
        const angle = Math.atan2(this.vy, this.vx);
        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(angle);

        // Comet tail (tapering particle trail)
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

        // Secondary tail wisps
        ctx.beginPath();
        ctx.moveTo(-tailLen * 0.7, -this.radius * 0.6);
        ctx.lineTo(-this.radius * 0.5, 0);
        ctx.lineTo(-tailLen * 0.7, this.radius * 0.6);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 130, 0, 0.2)';
        ctx.fill();

        // Missile body (teardrop/arrow shape)
        ctx.beginPath();
        ctx.moveTo(this.radius * 1.2, 0);       // tip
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

        // Core glow
        const coreGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius * 1.5);
        coreGlow.addColorStop(0, 'rgba(255, 255, 200, 0.6)');
        coreGlow.addColorStop(1, 'rgba(255, 200, 100, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = coreGlow;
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
    }

    update(dt, player, enemies, grid) {
        if (!this.active) return;

        this.timer += dt;
        if (this.timer < this.tickRate) return;
        this.timer -= this.tickRate;

        // Damage all enemies within aura radius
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
        const pulse = Math.sin(time * 4) * 0.15 + 1; // oscillating pulse
        const baseRadius = this.radius * pulse;

        // Outer radial gradient fill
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

        // Draw pulsing aura with sine-wave boundary
        ctx.beginPath();
        const segments = 32;
        for (let i = 0; i <= segments; i++) {
            const angle = (Math.PI * 2 * i) / segments;
            // Sine wave oscillation on the boundary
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

        // Animated ring border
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

        // Inner pulsing ring
        const innerPulse = Math.sin(time * 6) * 0.2 + 0.8;
        ctx.beginPath();
        ctx.arc(player.x, player.y, baseRadius * 0.6 * innerPulse, 0, Math.PI * 2);
        ctx.strokeStyle = this.evolved
            ? 'rgba(255, 150, 255, 0.3)'
            : 'rgba(200, 255, 120, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Rotating energy particles around the ring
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
    }
}
