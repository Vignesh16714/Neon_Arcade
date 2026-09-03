// HealthPickup - heals player on contact (more frequent during 2:00-4:00)
class HealthPickup {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.radius = CONFIG.HEALTH_PICKUP.RADIUS;
        this.age = 0;
        this.bobPhase = 0;
    }

    init(x, y) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.age = 0;
        this.bobPhase = Math.random() * Math.PI * 2;
        return this;
    }

    update(dt, player) {
        if (!this.active) return;
        this.age += dt;
        if (this.age >= CONFIG.HEALTH_PICKUP.PICKUP_LIFETIME) {
            this.active = false;
            return;
        }

        // Attract to player within pickup radius
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < player.pickupRadius) {
            const speed = dist < 40 ? CONFIG.HEALTH_PICKUP.PICKUP_SPEED * 2 : CONFIG.HEALTH_PICKUP.PICKUP_SPEED;
            if (dist > 1) {
                this.x += (dx / dist) * speed;
                this.y += (dy / dist) * speed;
            }
        }

        // Heal on contact
        if (dist < player.radius + this.radius) {
            player.hp = Math.min(player.maxHp, player.hp + CONFIG.HEALTH_PICKUP.HEAL_AMOUNT);
            // Heal particles
            if (player.game && player.game.particlePool) {
                for (let i = 0; i < 6; i++) {
                    const p = player.game.particlePool.acquire();
                    if (p) p.init(this.x, this.y, '#ff6688');
                }
            }
            this.active = false;
        }
    }

    draw(ctx) {
        const time = performance.now() / 1000;
        const bob = Math.sin(time * 4 + this.bobPhase) * 1.5;
        const pulse = 0.85 + Math.sin(time * 6) * 0.15;

        ctx.save();
        ctx.translate(this.x, this.y + bob);

        // Pulsing red aura
        const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius * 2 * pulse);
        aura.addColorStop(0, 'rgba(255, 100, 130, 0.55)');
        aura.addColorStop(0.5, 'rgba(255, 80, 110, 0.25)');
        aura.addColorStop(1, 'rgba(255, 60, 100, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 2 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = aura;
        ctx.fill();

        // Heart/plus shape
        ctx.rotate(time * 0.5);
        ctx.fillStyle = '#ff4466';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;

        // Plus shape
        ctx.beginPath();
        ctx.moveTo(-this.radius * 0.3, -this.radius * 0.6);
        ctx.lineTo(this.radius * 0.3, -this.radius * 0.6);
        ctx.lineTo(this.radius * 0.3, -this.radius * 0.2);
        ctx.lineTo(this.radius * 0.6, -this.radius * 0.2);
        ctx.lineTo(this.radius * 0.6, this.radius * 0.2);
        ctx.lineTo(this.radius * 0.3, this.radius * 0.2);
        ctx.lineTo(this.radius * 0.3, this.radius * 0.6);
        ctx.lineTo(-this.radius * 0.3, this.radius * 0.6);
        ctx.lineTo(-this.radius * 0.3, this.radius * 0.2);
        ctx.lineTo(-this.radius * 0.6, this.radius * 0.2);
        ctx.lineTo(-this.radius * 0.6, -this.radius * 0.2);
        ctx.lineTo(-this.radius * 0.3, -this.radius * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Center sparkle
        const sparkle = 0.5 + Math.sin(time * 10) * 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, 1.5 * sparkle, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.7 + sparkle * 0.3})`;
        ctx.fill();

        ctx.restore();
    }
}
