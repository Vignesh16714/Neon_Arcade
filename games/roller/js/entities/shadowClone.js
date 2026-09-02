// Shadow Clone - AI companion that mirrors player weapons at reduced damage
class ShadowClone {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.radius = 12;
        this.angle = 0;
        this.orbitAngle = Math.random() * Math.PI * 2;
        this.duration = CONFIG.SHADOW_CLONE.DURATION;
        this.timer = 0;
        this.damageMultiplier = CONFIG.SHADOW_CLONE.DAMAGE_MULTIPLIER;
        this.targetX = 0;
        this.targetY = 0;
        this.mode = 'orbit'; // 'orbit' or 'attack'
        this.attackTarget = null;
        // Weapon timers
        this.missileTimer = 0;
        this.electricTimer = 0;
        this.orbiterAngle = 0;
        this.lightningBolts = [];
        // Visual trail
        this.trail = [];
    }

    init(x, y) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.timer = this.duration;
        this.orbitAngle = Math.random() * Math.PI * 2;
        this.mode = 'orbit';
        this.attackTarget = null;
        this.missileTimer = 0;
        this.electricTimer = 0;
        this.orbiterAngle = 0;
        this.lightningBolts = [];
        this.trail = [];
        return this;
    }

    update(dt, player, enemyGrid, game) {
        this.timer -= dt;

        if (this.timer <= 0) {
            this.active = false;
            return;
        }

        // Update lightning animations
        for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
            this.lightningBolts[i].life -= dt;
            if (this.lightningBolts[i].life <= 0) {
                this.lightningBolts.splice(i, 1);
            }
        }

        // Find high-density enemy cluster or nearest enemy
        const nearest = this._findNearestEnemy(enemyGrid, 300);

        if (nearest && this.mode === 'orbit') {
            // Switch to attack mode if enemies are near
            const dx = nearest.x - player.x;
            const dy = nearest.y - player.y;
            if (dx * dx + dy * dy < 400 * 400) {
                this.mode = 'attack';
                this.attackTarget = nearest;
            }
        }

        if (this.mode === 'attack' && (!this.attackTarget || !this.attackTarget.active)) {
            this.attackTarget = this._findNearestEnemy(enemyGrid, 300);
            if (!this.attackTarget) {
                this.mode = 'orbit';
            }
        }

        // Movement
        if (this.mode === 'orbit') {
            // Orbit around player
            this.orbitAngle += dt * 2;
            const orbitDist = CONFIG.SHADOW_CLONE.ORBIT_DISTANCE + Math.sin(this.orbitAngle * 2) * 20;
            this.targetX = player.x + Math.cos(this.orbitAngle) * orbitDist;
            this.targetY = player.y + Math.sin(this.orbitAngle) * orbitDist;
        } else {
            // Move toward attack target
            if (this.attackTarget) {
                this.targetX = this.attackTarget.x;
                this.targetY = this.attackTarget.y;
            }
        }

        // Smooth movement toward target
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 1) {
            const speed = 5;
            this.x += (dx / dist) * speed * dt * 60;
            this.y += (dy / dist) * speed * dt * 60;
        }

        // Update trail
        this.trail.push({ x: this.x, y: this.y, alpha: 1 });
        if (this.trail.length > 8) this.trail.shift();
        for (let i = 0; i < this.trail.length; i++) {
            this.trail[i].alpha -= dt * 3;
        }
        while (this.trail.length > 0 && this.trail[0].alpha <= 0) {
            this.trail.shift();
        }

        // Fire weapons (mirror player's weapons at reduced damage)
        this._updateWeapons(dt, player, enemyGrid, game);
    }

    _updateWeapons(dt, player, enemyGrid, game) {
        const dmgMult = this.damageMultiplier;

        // Katana Orbiter (simplified - just damage nearby enemies)
        if (player.weapons.orbiter) {
            const level = player.weapons.orbiter.level;
            const evo = player.weapons.orbiter.evolved;
            const bladeCount = Math.min(8, katanaBladeCount(level));
            const range = CONFIG.KATANA.BASE_RANGE + level * CONFIG.KATANA.RANGE_PER_LEVEL;
            const dmg = (CONFIG.KATANA.BASE_DAMAGE + (level - 1) * CONFIG.KATANA.DAMAGE_PER_LEVEL) * dmgMult * (evo ? 2 : 1);

            this.orbiterAngle += (CONFIG.KATANA.BASE_SPEED + level * 0.3) * dt;

            for (let i = 0; i < bladeCount; i++) {
                const angle = this.orbiterAngle + (Math.PI * 2 / bladeCount) * i;
                const ox = this.x + Math.cos(angle) * range;
                const oy = this.y + Math.sin(angle) * range;

                const queryResult = [];
                enemyGrid.queryLocal(ox, oy, queryResult);
                for (let j = 0; j < queryResult.length; j++) {
                    const e = queryResult[j];
                    if (!e.active) continue;
                    const edx = e.x - ox;
                    const edy = e.y - oy;
                    if (edx * edx + edy * edy < (e.radius + 12) * (e.radius + 12)) {
                        e.takeDamage(dmg * dt * 8, player);
                    }
                }
            }
        }

        // Magic Missile
        if (player.weapons.missile) {
            this.missileTimer -= dt;
            if (this.missileTimer <= 0) {
                this.missileTimer = 1.5 / (1 + (player.weapons.missile.level - 1) * 0.3);
                this._fireMissile(enemyGrid, game, player);
            }
        }

        // Electric Shock
        if (player.weapons.electric) {
            this.electricTimer -= dt;
            if (this.electricTimer <= 0) {
                this.electricTimer = CONFIG.ELECTRIC.INTERVAL;
                this._fireElectric(enemyGrid, game, player);
            }
        }
    }

    _fireMissile(enemyGrid, game, player) {
        const nearest = this._findNearestEnemy(enemyGrid, 400);
        if (!nearest) return;

        const proj = game.projectilePool.acquire();
        if (!proj) return;

        const dx = nearest.x - this.x;
        const dy = nearest.y - this.y;
        const angle = Math.atan2(dy, dx);
        const vel = Vec.fromAngle(angle, 6);
        const damage = (player.missileDamage + (player.weapons.missile.level - 1) * 4) * this.damageMultiplier;
        proj.init(this.x, this.y, vel.x, vel.y, damage, 'missile');
        proj.target = nearest;
    }

    _fireElectric(enemyGrid, game, player) {
        const startTarget = this._findNearestEnemy(enemyGrid, 250);
        if (!startTarget) return;

        const damage = (player.electricDamage + (player.weapons.electric.level - 1) * CONFIG.ELECTRIC.DAMAGE_PER_LEVEL) * this.damageMultiplier;
        const chainRange = player.electricChainRange + (player.weapons.electric.level - 1) * 15;
        const maxChain = player.weapons.electric.evolved ? 99 : Math.min(5, 3 + Math.floor(player.weapons.electric.level / 3));

        const hitEnemies = new Set();
        let currentTarget = startTarget;
        const boltPoints = [{ x: this.x, y: this.y }];

        for (let chain = 0; chain < maxChain; chain++) {
            if (!currentTarget || !currentTarget.active) break;
            hitEnemies.add(currentTarget);
            currentTarget.takeDamage(damage, player);
            currentTarget.stunTimer = CONFIG.ELECTRIC.STUN_DURATION;
            boltPoints.push({ x: currentTarget.x, y: currentTarget.y });

            const queryResult = [];
            enemyGrid.query(currentTarget.x, currentTarget.y, chainRange, queryResult);
            let nextTarget = null;
            let nextDist = chainRange * chainRange;

            for (let i = 0; i < queryResult.length; i++) {
                const e = queryResult[i];
                if (!e.active || hitEnemies.has(e)) continue;
                const edx = e.x - currentTarget.x;
                const edy = e.y - currentTarget.y;
                const distSq = edx * edx + edy * edy;
                if (distSq < nextDist) {
                    nextDist = distSq;
                    nextTarget = e;
                }
            }
            currentTarget = nextTarget;
        }

        this.lightningBolts.push({
            points: boltPoints,
            life: 0.2,
            maxLife: 0.2,
            color: '#8844aa'
        });
    }

    _findNearestEnemy(grid, maxDist) {
        const queryResult = [];
        grid.query(this.x, this.y, maxDist, queryResult);
        let nearest = null;
        let nearestDist = maxDist * maxDist;
        for (let i = 0; i < queryResult.length; i++) {
            const e = queryResult[i];
            if (!e.active) continue;
            const dx = e.x - this.x;
            const dy = e.y - this.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < nearestDist) {
                nearestDist = distSq;
                nearest = e;
            }
        }
        return nearest;
    }

    draw(ctx) {
        const alpha = Math.min(1, this.timer / 2); // Fade out in last 2 seconds

        // Draw trail
        for (let i = 0; i < this.trail.length; i++) {
            const t = this.trail[i];
            ctx.beginPath();
            ctx.arc(t.x, t.y, this.radius * 0.6 * t.alpha, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(100, 50, 150, ${t.alpha * 0.3})`;
            ctx.fill();
        }

        ctx.save();
        ctx.globalAlpha = alpha * 0.75;

        // Draw orbiting katanas
        if (this.orbiterAngle !== undefined) {
            const bladeCount = 4;
            for (let i = 0; i < bladeCount; i++) {
                const angle = this.orbiterAngle + (Math.PI * 2 / bladeCount) * i;
                const ox = this.x + Math.cos(angle) * 50;
                const oy = this.y + Math.sin(angle) * 50;
                this._drawMiniKatana(ctx, ox, oy, angle);
            }
        }

        // Shadow body - dark purple silhouette
        ctx.beginPath();
        ctx.moveTo(this.radius * 1.1, 0);
        ctx.lineTo(this.radius * 0.5, -this.radius * 0.8);
        ctx.lineTo(-this.radius * 0.6, -this.radius * 0.7);
        ctx.lineTo(-this.radius * 0.9, 0);
        ctx.lineTo(-this.radius * 0.6, this.radius * 0.7);
        ctx.lineTo(this.radius * 0.5, this.radius * 0.8);
        ctx.closePath();

        const bodyGrad = ctx.createLinearGradient(-this.radius, 0, this.radius, 0);
        bodyGrad.addColorStop(0, '#2a1a3a');
        bodyGrad.addColorStop(0.5, '#6a3a8a');
        bodyGrad.addColorStop(1, '#4a2a6a');
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = '#aa66ff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Glowing aura
        const auraGrad = ctx.createRadialGradient(this.x, this.y, this.radius * 0.5, this.x, this.y, this.radius * 2);
        auraGrad.addColorStop(0, 'rgba(150, 80, 255, 0.3)');
        auraGrad.addColorStop(1, 'rgba(150, 80, 255, 0)');
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 2, 0, Math.PI * 2);
        ctx.fillStyle = auraGrad;
        ctx.fill();

        // Visor
        ctx.beginPath();
        ctx.moveTo(this.radius * 0.7, -this.radius * 0.15);
        ctx.lineTo(this.radius * 1.2, 0);
        ctx.lineTo(this.radius * 0.7, this.radius * 0.15);
        ctx.closePath();
        ctx.fillStyle = '#cc88ff';
        ctx.fill();

        ctx.restore();

        // Lightning bolts
        for (const bolt of this.lightningBolts) {
            this._drawLightning(ctx, bolt);
        }

        // Timer ring
        const timerPct = this.timer / this.duration;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timerPct);
        ctx.strokeStyle = `rgba(170, 100, 255, ${alpha * 0.6})`;
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    _drawMiniKatana(ctx, x, y, angle) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle + Math.PI / 2);

        const bladeLen = 16;
        const bladeW = 3;

        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(0, -bladeW * 0.4);
        ctx.lineTo(bladeW * 0.5, -bladeW * 0.5);
        ctx.lineTo(bladeW * 0.4, -bladeLen * 0.3);
        ctx.quadraticCurveTo(bladeW * 0.2, -bladeLen * 0.7, bladeW * 0.05, -bladeLen * 0.95);
        ctx.lineTo(0, -bladeLen);
        ctx.lineTo(-bladeW * 0.05, -bladeLen * 0.95);
        ctx.quadraticCurveTo(-bladeW * 0.2, -bladeLen * 0.7, -bladeW * 0.4, -bladeLen * 0.3);
        ctx.lineTo(-bladeW * 0.5, -bladeW * 0.5);
        ctx.lineTo(0, -bladeW * 0.4);
        ctx.closePath();

        ctx.fillStyle = '#aa66ff';
        ctx.fill();
        ctx.strokeStyle = '#ccaaff';
        ctx.lineWidth = 0.5;
        ctx.stroke();

        ctx.restore();
    }

    _drawLightning(ctx, bolt) {
        const alpha = bolt.life / bolt.maxLife;
        const points = bolt.points;
        if (points.length < 2) return;

        ctx.save();
        ctx.globalAlpha = alpha * 0.7;

        for (let i = 0; i < points.length - 1; i++) {
            const p1 = points[i];
            const p2 = points[i + 1];

            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            const segments = 5;
            for (let s = 1; s < segments; s++) {
                const t = s / segments;
                const mx = p1.x + (p2.x - p1.x) * t;
                const my = p1.y + (p2.y - p1.y) * t;
                const perpX = -(p2.y - p1.y);
                const perpY = (p2.x - p1.x);
                const perpLen = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
                const offset = (Math.random() - 0.5) * 10 * alpha;
                ctx.lineTo(mx + (perpX / perpLen) * offset, my + (perpY / perpLen) * offset);
            }
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = '#aa66ff';
            ctx.lineWidth = 3;
            ctx.shadowColor = '#aa66ff';
            ctx.shadowBlur = 8;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            for (let s = 1; s < segments; s++) {
                const t = s / segments;
                const mx = p1.x + (p2.x - p1.x) * t;
                const my = p1.y + (p2.y - p1.y) * t;
                const perpX = -(p2.y - p1.y);
                const perpY = (p2.x - p1.x);
                const perpLen = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
                const offset = (Math.random() - 0.5) * 5 * alpha;
                ctx.lineTo(mx + (perpX / perpLen) * offset, my + (perpY / perpLen) * offset);
            }
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.shadowBlur = 4;
            ctx.stroke();
        }

        ctx.restore();
    }
}
