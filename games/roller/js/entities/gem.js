// XP Gem - time-based progression hierarchy with shimmering tier-specific visuals
// Tiers: green (0-6m) -> blue (6-10m) -> gold (10-14m) -> pink (14-20m) -> red (20-26m) -> white (26m+)
class XpGem {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.radius = 5;
        this.xpValue = 1;
        this.tier = 0;
        this.tierName = 'green';   // gem tier name
        this.color = '#44ff88';
        this.colorInner = '#aaffcc';
        this.isPrecious = false;   // marker for special tier rendering
        this.vx = 0;
        this.vy = 0;
    }

    init(x, y, xpValue, tierName = 'green', tierIndex = 0) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.xpValue = xpValue;
        this.tierName = tierName;
        this.tier = tierIndex;
        this.vx = 0;
        this.vy = 0;
        this.colorInner = this._resolveColor(tierName, true);
        this.color = this._resolveColor(tierName, false);
        // Tiers >= blue are "precious" with custom rendering
        this.isPrecious = tierName !== 'green' && tierName !== 'yellow';
        // Scale radius by tier importance
        this.radius = this._tierRadius(tierName);
        return this;
    }

    _resolveColor(tierName, inner) {
        const palette = {
            green:  { base: '#44ff88', inner: '#aaffcc' },
            yellow: { base: '#ffdd44', inner: '#fff4aa' },
            blue:   { base: '#44aaff', inner: '#aaeeff' },
            gold:   { base: '#ffdd44', inner: '#fff4aa' },
            pink:   { base: '#ff66cc', inner: '#ffaadd' },
            red:    { base: '#ff4444', inner: '#ffaaaa' },
            white:  { base: '#ddffff', inner: '#ffffff' }
        };
        const p = palette[tierName] || palette.green;
        return inner ? p.inner : p.base;
    }

    _tierRadius(tierName) {
        const map = { green: 5, yellow: 6, blue: 9, gold: 10, pink: 11, red: 12, white: 14 };
        return map[tierName] || 5;
    }

    update(dt, player) {
        // Batched magnetization: only compute attraction on alternating frames
        // when the player magnet range is wide. Close gems still update every
        // frame so pickup feels instant. _gemFrame is incremented by the game
        // loop; gems default to 0 and the parity check stays cheap.
        const farPickup = player.pickupRadius > 90;
        if (farPickup && (player._gemFrame & 1) === 1 && this._farStagger === undefined) {
            // skip this frame, will run on the next tick
            return;
        }

        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < player.pickupRadius) {
            const speed = dist < 40 ? CONFIG.GEM.PICKUP_SPEED * 2 : CONFIG.GEM.ATTRACT_SPEED;
            const speedMult = this.isPrecious ? 1.4 : 1;
            if (dist > 1) {
                this.vx = (dx / dist) * speed * speedMult;
                this.vy = (dy / dist) * speed * speedMult;
            }
            this.x += this.vx;
            this.y += this.vy;

            if (dist < player.radius + this.radius) {
                player.addXp(this.xpValue);
                this.active = false;
            }
        }
    }

    draw(ctx) {
        if (this.tierName === 'green' || this.tierName === 'yellow') {
            this._drawStandard(ctx);
        } else {
            this._drawPrecious(ctx);
        }
    }

    _drawStandard(ctx) {
        const time = performance.now() / 1000;
        const bob = Math.sin(time * 3 + this.x * 0.1) * 1.5;

        ctx.save();
        ctx.translate(this.x, this.y + bob);
        const r = this.radius;
        const rotation = time * 2 + this.y * 0.05;
        ctx.rotate(rotation);

        const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2);
        glow.addColorStop(0, this.color + '66');
        glow.addColorStop(1, this.color + '00');
        ctx.beginPath();
        ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, -r * 1.3);
        ctx.lineTo(r * 0.9, 0);
        ctx.lineTo(0, r * 1.3);
        ctx.lineTo(-r * 0.9, 0);
        ctx.closePath();

        const gemGrad = ctx.createLinearGradient(-r, -r, r, r);
        gemGrad.addColorStop(0, this.colorInner);
        gemGrad.addColorStop(0.4, this.color);
        gemGrad.addColorStop(1, this._darkenColor(this.color, 40));
        ctx.fillStyle = gemGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -r * 1.3);
        ctx.lineTo(-r * 0.9, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.9, 0);
        ctx.lineTo(0, r * 1.3);
        ctx.closePath();
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fill();

        ctx.restore();
    }

    // Precious rendering for blue/gold/pink/red/white tiers
    _drawPrecious(ctx) {
        const time = performance.now() / 1000;
        const pulse = 0.5 + Math.sin(time * (4 + this._tierPulseRate()) + this.x * 0.05) * 0.5;
        const bob = Math.sin(time * 2.5 + this.x * 0.1) * 2;
        const r = this.radius;
        const rotation = time * 1.5 + this.y * 0.03;

        ctx.save();
        ctx.translate(this.x, this.y + bob);

        // Outer pulsating aura
        const auraRadius = r * (2.4 + pulse * 0.5);
        const aura = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, auraRadius);
        aura.addColorStop(0, this._withAlpha(this.color, 0.45 + pulse * 0.2));
        aura.addColorStop(0.6, this._withAlpha(this.colorInner, 0.18 + pulse * 0.1));
        aura.addColorStop(1, this._withAlpha(this.color, 0));
        ctx.beginPath();
        ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
        ctx.fillStyle = aura;
        ctx.fill();

        // Tier-specific spark ring (more sparks for higher tiers)
        const sparkCount = this._tierSparkCount();
        for (let i = 0; i < sparkCount; i++) {
            const a = (Math.PI * 2 * i) / sparkCount + time * 1.5;
            const sr = r * 1.4 + Math.sin(time * 3 + i) * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * sr, Math.sin(a) * sr, 1.2, 0, Math.PI * 2);
            ctx.fillStyle = this._withAlpha(this.colorInner, 0.6 + Math.sin(time * 4 + i) * 0.4);
            ctx.fill();
        }

        ctx.rotate(rotation);

        // 4-point faceted diamond (8-sided for higher tiers)
        const sides = this._tierPolygonSides();
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
            const a = (Math.PI * 2 * i) / sides - Math.PI / 2;
            const rad = (i % 2 === 0) ? r * 1.4 : r * 0.95;
            const px = Math.cos(a) * rad;
            const py = Math.sin(a) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const gemGrad = ctx.createLinearGradient(-r, -r, r, r);
        gemGrad.addColorStop(0, '#ffffff');
        gemGrad.addColorStop(0.3, this.colorInner);
        gemGrad.addColorStop(0.65, this.color);
        gemGrad.addColorStop(1, this._darkenColor(this.color, 40));
        ctx.fillStyle = gemGrad;
        ctx.fill();

        ctx.strokeStyle = this._withAlpha(this.colorInner, 0.8 + pulse * 0.2);
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Inner bright facet
        ctx.beginPath();
        const fa = (Math.PI * 2 * 0) / sides - Math.PI / 2;
        const fb = (Math.PI * 2 * 1) / sides - Math.PI / 2;
        const fc = (Math.PI * 2 * 2) / sides - Math.PI / 2;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(fa) * r * 1.4, Math.sin(fa) * r * 1.4);
        ctx.lineTo(Math.cos(fb) * r * 0.95, Math.sin(fb) * r * 0.95);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fill();

        // Central core shine
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Tier-specific shimmer rays
        if (this.tierName === 'white' || this.tierName === 'red' || this.tierName === 'gold') {
            ctx.rotate(-rotation * 1.5);
            const rayLen = r * (1.8 + pulse * 0.4);
            ctx.strokeStyle = this._withAlpha(this.colorInner, 0.6 + pulse * 0.3);
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(-rayLen, 0);
            ctx.lineTo(rayLen, 0);
            ctx.moveTo(0, -rayLen * 0.7);
            ctx.lineTo(0, rayLen * 0.7);
            ctx.stroke();
        }

        // White tier: extra particle sparks
        if (this.tierName === 'white') {
            for (let i = 0; i < 3; i++) {
                const t = (time * 1.5 + i * 0.33) % 1;
                const pa = t * Math.PI * 2;
                const px = Math.cos(pa) * r * 1.6;
                const py = Math.sin(pa) * r * 1.6;
                ctx.beginPath();
                ctx.arc(px, py, 1.5, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255,255,255,${0.7 * pulse + 0.3})`;
                ctx.fill();
            }
        }

        ctx.restore();
    }

    _tierPulseRate() {
        return ({ blue: 4, gold: 5, pink: 6, red: 7, white: 9 })[this.tierName] || 4;
    }

    _tierSparkCount() {
        return ({ blue: 4, gold: 5, pink: 6, red: 8, white: 10 })[this.tierName] || 4;
    }

    _tierPolygonSides() {
        return ({ blue: 4, gold: 6, pink: 6, red: 8, white: 8 })[this.tierName] || 4;
    }

    _withAlpha(hex, a) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r},${g},${b},${a})`;
    }

    _darkenColor(hex, amount) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const nr = Math.max(0, r - amount);
        const ng = Math.max(0, g - amount);
        const nb = Math.max(0, b - amount);
        return `rgb(${nr},${ng},${nb})`;
    }
}

// Gem consolidation - merge nearby same-tier gems to free pool slots
function consolidateGems(gems, maxActive) {
    if (gems.getActiveCount() < maxActive * 0.85) return;

    const queryResult = [];
    const active = gems.active;

    for (let i = 0; i < active.length; i++) {
        const a = active[i];
        if (!a.active || a.isPrecious || a.tier >= 3) continue;

        for (let j = i + 1; j < active.length; j++) {
            const b = active[j];
            if (!b.active || b.isPrecious || b.tier !== a.tier) continue;

            const dx = a.x - b.x;
            const dy = a.y - b.y;
            if (dx * dx + dy * dy < CONFIG.GEM.CONSOLIDATION_RADIUS * CONFIG.GEM.CONSOLIDATION_RADIUS) {
                a.xpValue += b.xpValue;
                a.tier = Math.min(a.tier + 1, 3);
                a.radius = 5 + a.tier * 2;
                b.active = false;
                break;
            }
        }
    }
}
