// Particle - visual effects (hit sparks, death explosions)
class Particle {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.vx = 0;
        this.vy = 0;
        this.lifetime = 0;
        this.age = 0;
        this.radius = 3;
        this.color = '#ffffff';
    }

    init(x, y, color) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.age = 0;
        this.lifetime = 0.4 + Math.random() * 0.3;
        this.radius = 2 + Math.random() * 3;
        this.color = color;
        const angle = Math.random() * Math.PI * 2;
        const speed = 1 + Math.random() * 3;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        return this;
    }

    update(dt) {
        this.age += dt;
        if (this.age >= this.lifetime) {
            this.active = false;
            return;
        }
        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
        this.vx *= 0.95;
        this.vy *= 0.95;
    }

    draw(ctx) {
        const alpha = 1 - this.age / this.lifetime;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * alpha, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.globalAlpha = alpha;
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}
