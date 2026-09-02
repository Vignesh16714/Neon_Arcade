// Treasure Chest - dropped by defeated bosses, grants rewards when collected
class TreasureChest {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.radius = CONFIG.TREASURE.RADIUS;
        this.bobPhase = 0;
        this.glowPhase = 0;
    }

    init(x, y) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.bobPhase = Math.random() * Math.PI * 2;
        this.glowPhase = Math.random() * Math.PI * 2;
        return this;
    }

    update(dt, player) {
        this.bobPhase += dt * 2;
        this.glowPhase += dt * 3;

        // Attract toward player when nearby
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < player.pickupRadius && dist > 1) {
            const speed = 6;
            this.x += (dx / dist) * speed;
            this.y += (dy / dist) * speed;
        }

        // Collect when touching player
        if (dist < player.radius + this.radius) {
            this.active = false;
            player.game.onTreasureCollected(this);
        }
    }

    draw(ctx) {
        const bob = Math.sin(this.bobPhase) * 3;
        const glow = Math.sin(this.glowPhase) * 0.3 + 0.7;

        ctx.save();
        ctx.translate(this.x, this.y + bob);

        // Golden glow
        const glowGrad = ctx.createRadialGradient(0, 0, this.radius * 0.5, 0, 0, this.radius * 2.5);
        glowGrad.addColorStop(0, `rgba(255, 200, 50, ${0.4 * glow})`);
        glowGrad.addColorStop(1, 'rgba(255, 200, 50, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();

        // Chest body (box shape)
        const w = this.radius * 1.6;
        const h = this.radius * 1.2;

        // Bottom box
        ctx.beginPath();
        ctx.rect(-w / 2, -h / 4, w, h * 0.6);
        const bodyGrad = ctx.createLinearGradient(-w / 2, -h / 4, w / 2, h * 0.4);
        bodyGrad.addColorStop(0, '#8B4513');
        bodyGrad.addColorStop(0.5, '#A0522D');
        bodyGrad.addColorStop(1, '#6B3410');
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Lid (top half, slightly rounded)
        ctx.beginPath();
        ctx.moveTo(-w / 2, -h / 4);
        ctx.lineTo(-w / 2, -h * 0.6);
        ctx.quadraticCurveTo(0, -h * 0.9, w / 2, -h * 0.6);
        ctx.lineTo(w / 2, -h / 4);
        ctx.closePath();
        const lidGrad = ctx.createLinearGradient(-w / 2, -h * 0.9, w / 2, -h / 4);
        lidGrad.addColorStop(0, '#A0522D');
        lidGrad.addColorStop(0.5, '#CD853F');
        lidGrad.addColorStop(1, '#8B4513');
        ctx.fillStyle = lidGrad;
        ctx.fill();
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Metal bands
        ctx.beginPath();
        ctx.rect(-w / 2, -h * 0.15, w, h * 0.12);
        ctx.fillStyle = '#B8860B';
        ctx.fill();

        // Lock/clasp
        ctx.beginPath();
        ctx.arc(0, -h * 0.1, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#FFD700';
        ctx.fill();
        ctx.strokeStyle = '#DAA520';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Sparkle particles
        const sparkleTime = performance.now() / 1000;
        for (let i = 0; i < 4; i++) {
            const angle = (Math.PI * 2 * i) / 4 + sparkleTime;
            const sx = Math.cos(angle) * this.radius * 1.3;
            const sy = Math.sin(angle) * this.radius * 0.8 - h * 0.2;
            const sparkleAlpha = Math.sin(sparkleTime * 4 + i) * 0.5 + 0.5;
            ctx.beginPath();
            ctx.arc(sx, sy, 2, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 200, ${sparkleAlpha})`;
            ctx.fill();
        }

        // "!" indicator above
        ctx.font = 'bold 18px Segoe UI';
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255, 255, 100, ${0.7 + Math.sin(sparkleTime * 3) * 0.3})`;
        ctx.fillText('!', 0, -this.radius - 14);

        ctx.restore();
    }
}
