// XP Gem - attracts toward player within pickup radius, supports tier consolidation
class XpGem {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.radius = 5;
        this.xpValue = 1;
        this.tier = 0;         // 0=basic, 1=green, 2=blue, 3=purple
        this.vx = 0;
        this.vy = 0;
        this.color = '#44ff88';
    }

    init(x, y, xpValue, tier = 0) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.xpValue = xpValue;
        this.tier = tier;
        this.vx = 0;
        this.vy = 0;
        this.radius = 5 + tier * 2;

        // Color based on tier
        const colors = ['#44ff88', '#44ddff', '#aa66ff', '#ffaa00'];
        this.color = colors[tier] || colors[0];

        return this;
    }

    update(dt, player) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Only attract within pickup radius
        if (dist < player.pickupRadius) {
            const speed = dist < 40 ? CONFIG.GEM.PICKUP_SPEED * 2 : CONFIG.GEM.ATTRACT_SPEED;
            if (dist > 1) {
                this.vx = (dx / dist) * speed;
                this.vy = (dy / dist) * speed;
            }
            this.x += this.vx;
            this.y += this.vy;

            // Collect when very close
            if (dist < player.radius + this.radius) {
                player.addXp(this.xpValue);
                this.active = false;
            }
        }
    }

    draw(ctx) {
        const time = performance.now() / 1000;
        const bob = Math.sin(time * 3 + this.x * 0.1) * 1.5; // gentle bob animation

        ctx.save();
        ctx.translate(this.x, this.y + bob);

        const r = this.radius;
        const rotation = time * 2 + this.y * 0.05; // subtle rotation
        ctx.rotate(rotation);

        // Gem glow
        const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2);
        glow.addColorStop(0, this.color + '66');
        glow.addColorStop(1, this.color + '00');
        ctx.beginPath();
        ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();

        // 4-sided diamond polygon
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.3);      // top
        ctx.lineTo(r * 0.9, 0);       // right
        ctx.lineTo(0, r * 1.3);       // bottom
        ctx.lineTo(-r * 0.9, 0);      // left
        ctx.closePath();

        // Main gem fill with gradient
        const gemGrad = ctx.createLinearGradient(-r, -r, r, r);
        gemGrad.addColorStop(0, this._lightenColor(this.color, 40));
        gemGrad.addColorStop(0.4, this.color);
        gemGrad.addColorStop(1, this._darkenColor(this.color, 40));
        ctx.fillStyle = gemGrad;
        ctx.fill();

        // Gem border
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Top highlight facet (top-left triangle)
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.3);
        ctx.lineTo(-r * 0.9, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fill();

        // Bottom-right shadow facet
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.9, 0);
        ctx.lineTo(0, r * 1.3);
        ctx.closePath();
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fill();

        // Center shine line
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, -r * 0.5);
        ctx.lineTo(r * 0.2, r * 0.5);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Sparkle point
        const sparkle = Math.sin(time * 8 + this.x) * 0.5 + 0.5;
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.45, 1.5 * sparkle, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${0.5 + sparkle * 0.5})`;
        ctx.fill();

        ctx.restore();
    }

    _lightenColor(hex, amount) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const nr = Math.min(255, r + amount);
        const ng = Math.min(255, g + amount);
        const nb = Math.min(255, b + amount);
        return `rgb(${nr},${ng},${nb})`;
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

// Gem consolidation - merge nearby low-tier gems to free pool slots
function consolidateGems(gems, maxActive) {
    if (gems.getActiveCount() < maxActive * 0.85) return;

    const queryResult = [];
    const active = gems.active;

    for (let i = 0; i < active.length; i++) {
        const a = active[i];
        if (!a.active || a.tier >= 3) continue;

        // Find nearby same-tier gems
        for (let j = i + 1; j < active.length; j++) {
            const b = active[j];
            if (!b.active || b.tier !== a.tier) continue;

            const dx = a.x - b.x;
            const dy = a.y - b.y;
            if (dx * dx + dy * dy < CONFIG.GEM.CONSOLIDATION_RADIUS * CONFIG.GEM.CONSOLIDATION_RADIUS) {
                // Merge b into a
                a.xpValue += b.xpValue;
                a.tier = Math.min(a.tier + 1, 3);
                a.radius = 5 + a.tier * 2;
                const colors = ['#44ff88', '#44ddff', '#aa66ff', '#ffaa00'];
                a.color = colors[a.tier];
                b.active = false;
                break;
            }
        }
    }
}
