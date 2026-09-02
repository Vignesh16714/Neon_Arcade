// Monolith - stationary stone pillar with illuminated rune patterns
// Grants buff when player stands within activation radius
class Monolith {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.radius = 25;
        this.activationRadius = CONFIG.MONOLITH.ACTIVATION_RADIUS;
        this.buffDuration = CONFIG.MONOLITH.BUFF_DURATION;
        this.cooldown = CONFIG.MONOLITH.COOLDOWN;
        this.cooldownTimer = 0;
        this.used = false;
        this.buffType = 'speed'; // 'speed' or 'damage'
        this.pulsePhase = 0;
        this.waveActive = false;
        this.waveRadius = 0;
        this.waveMaxRadius = 300;
        this.runeGlow = 0;
    }

    init(x, y) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.used = false;
        this.cooldownTimer = 0;
        this.waveActive = false;
        this.waveRadius = 0;
        this.buffType = Math.random() < 0.5 ? 'speed' : 'damage';
        this.pulsePhase = Math.random() * Math.PI * 2;
        return this;
    }

    update(dt, player, enemies, enemyGrid) {
        if (this.cooldownTimer > 0) {
            this.cooldownTimer -= dt;
            if (this.cooldownTimer <= 0) {
                this.used = false;
            }
        }

        // Animate rune glow
        this.pulsePhase += dt * 2;
        this.runeGlow = Math.sin(this.pulsePhase) * 0.3 + 0.7;

        // Check if player is within activation range
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < this.activationRadius && !this.used && this.cooldownTimer <= 0) {
            this._activate(player, enemies, enemyGrid);
        }

        // Animate expansion wave
        if (this.waveActive) {
            this.waveRadius += dt * 400;
            if (this.waveRadius >= this.waveMaxRadius) {
                this.waveActive = false;
                this.waveRadius = 0;
            }
        }
    }

    _activate(player, enemies, enemyGrid) {
        this.used = true;
        this.cooldownTimer = this.cooldown;
        this.waveActive = true;
        this.waveRadius = 0;

        // Apply buff to player
        if (this.buffType === 'speed') {
            player.applyBuff('speed', 1.5, this.buffDuration);
        } else {
            player.applyBuff('damage', 2.0, this.buffDuration);
        }

        // Knockback nearby enemies
        const queryResult = [];
        enemyGrid.query(this.x, this.y, this.waveMaxRadius, queryResult);
        for (let i = 0; i < queryResult.length; i++) {
            const e = queryResult[i];
            if (!e.active) continue;
            const dx = e.x - this.x;
            const dy = e.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < this.waveMaxRadius && dist > 1) {
                const force = CONFIG.MONOLITH.KNOCKBACK_FORCE * (1 - dist / this.waveMaxRadius);
                e.x += (dx / dist) * force * 20;
                e.y += (dy / dist) * force * 20;
            }
        }

        // Spawn particles
        for (let i = 0; i < 12; i++) {
            const p = player.game.particlePool.acquire();
            if (p) {
                const angle = (Math.PI * 2 * i) / 12;
                p.init(
                    this.x + Math.cos(angle) * 30,
                    this.y + Math.sin(angle) * 30,
                    this.buffType === 'speed' ? '#44ffff' : '#ffaa44'
                );
            }
        }
    }

    draw(ctx) {
        const time = performance.now() / 1000;

        // Expansion wave
        if (this.waveActive) {
            const alpha = 1 - this.waveRadius / this.waveMaxRadius;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.waveRadius, 0, Math.PI * 2);
            ctx.strokeStyle = this.buffType === 'speed'
                ? `rgba(68, 255, 255, ${alpha * 0.6})`
                : `rgba(255, 170, 68, ${alpha * 0.6})`;
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        // Activation radius indicator (subtle pulse)
        const pulseAlpha = Math.sin(time * 2 + this.pulsePhase) * 0.05 + 0.08;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.activationRadius, 0, Math.PI * 2);
        ctx.fillStyle = this.used
            ? 'rgba(100, 100, 100, 0.05)'
            : `rgba(150, 150, 255, ${pulseAlpha})`;
        ctx.fill();
        ctx.strokeStyle = this.used
            ? 'rgba(100, 100, 100, 0.2)'
            : 'rgba(150, 150, 255, 0.2)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Stone pillar body - hexagonal shape
        ctx.beginPath();
        const sides = 6;
        for (let i = 0; i < sides; i++) {
            const angle = (Math.PI * 2 * i) / sides - Math.PI / 6;
            const px = this.x + Math.cos(angle) * this.radius;
            const py = this.y + Math.sin(angle) * this.radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();

        // Stone gradient
        const stoneGrad = ctx.createLinearGradient(
            this.x - this.radius, this.y - this.radius,
            this.x + this.radius, this.y + this.radius
        );
        stoneGrad.addColorStop(0, '#555566');
        stoneGrad.addColorStop(0.5, '#777788');
        stoneGrad.addColorStop(1, '#444455');
        ctx.fillStyle = stoneGrad;
        ctx.fill();
        ctx.strokeStyle = '#999aaa';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner carved area
        ctx.beginPath();
        const innerR = this.radius * 0.65;
        for (let i = 0; i < sides; i++) {
            const angle = (Math.PI * 2 * i) / sides - Math.PI / 6;
            const px = this.x + Math.cos(angle) * innerR;
            const py = this.y + Math.sin(angle) * innerR;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#222233';
        ctx.fill();

        // Illuminated rune patterns
        const runeColor = this.buffType === 'speed' ? '#44ffff' : '#ffaa44';
        const glowIntensity = this.runeGlow * (this.used ? 0.3 : 1);

        // Central rune circle
        ctx.beginPath();
        ctx.arc(this.x, this.y, innerR * 0.5, 0, Math.PI * 2);
        ctx.strokeStyle = `${runeColor}${Math.floor(glowIntensity * 180).toString(16).padStart(2, '0')}`;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Rune triangle inside
        ctx.beginPath();
        const triR = innerR * 0.35;
        for (let i = 0; i < 3; i++) {
            const angle = (Math.PI * 2 * i) / 3 - Math.PI / 2;
            const px = this.x + Math.cos(angle) * triR;
            const py = this.y + Math.sin(angle) * triR;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = `${runeColor}${Math.floor(glowIntensity * 255).toString(16).padStart(2, '0')}`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Outer rune marks
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI * 2 * i) / 6;
            const px1 = this.x + Math.cos(angle) * (innerR * 0.7);
            const py1 = this.y + Math.sin(angle) * (innerR * 0.7);
            const px2 = this.x + Math.cos(angle) * (innerR * 0.85);
            const py2 = this.y + Math.sin(angle) * (innerR * 0.85);
            ctx.beginPath();
            ctx.moveTo(px1, py1);
            ctx.lineTo(px2, py2);
            ctx.strokeStyle = `${runeColor}${Math.floor(glowIntensity * 200).toString(16).padStart(2, '0')}`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }

        // Rune glow effect
        const runeGlow = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, innerR);
        runeGlow.addColorStop(0, `${runeColor}${Math.floor(glowIntensity * 60).toString(16).padStart(2, '0')}`);
        runeGlow.addColorStop(1, `${runeColor}00`);
        ctx.beginPath();
        ctx.arc(this.x, this.y, innerR, 0, Math.PI * 2);
        ctx.fillStyle = runeGlow;
        ctx.fill();

        // Cooldown indicator
        if (this.cooldownTimer > 0) {
            const pct = this.cooldownTimer / this.cooldown;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - pct));
            ctx.strokeStyle = 'rgba(150, 150, 150, 0.5)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        // Buff type icon above monolith
        ctx.font = '16px Segoe UI';
        ctx.textAlign = 'center';
        ctx.fillStyle = runeColor;
        ctx.fillText(this.buffType === 'speed' ? '⚡' : '⚔️', this.x, this.y - this.radius - 12);
    }
}
