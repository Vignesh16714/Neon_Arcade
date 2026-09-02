// Player - movement, dash, weapons, stats, level-up, and buff system
class Player {
    constructor(game) {
        this.game = game;
        this.x = CONFIG.WORLD_WIDTH / 2;
        this.y = CONFIG.WORLD_HEIGHT / 2;
        this.vx = 0;
        this.vy = 0;
        this.radius = CONFIG.PLAYER.RADIUS;
        this.hp = CONFIG.PLAYER.HP;
        this.maxHp = CONFIG.PLAYER.MAX_HP;
        this.speed = CONFIG.PLAYER.SPEED;
        this.pickupRadius = CONFIG.PLAYER.PICKUP_RADIUS;
        this.xp = 0;
        this.level = 1;
        this.xpToNext = xpForLevel(1);
        this.kills = 0;
        this.gold = 0;
        this.regen = 0;
        this.armor = 0;
        this.invincibleTimer = 0;

        // Dash
        this.dashCooldown = 0;
        this.dashTimer = 0;
        this.isDashing = false;
        this.dashVx = 0;
        this.dashVy = 0;

        // Buffs (from monoliths)
        this.buffs = [];

        // Starter Gun (default weapon)
        this.weapons = { starter_gun: { level: 1 } };
        this.stTimer = 0;
        this.stDamage = CONFIG.STARTER_GUN.BASE_DAMAGE;
        this.stFireRate = CONFIG.STARTER_GUN.BASE_FIRE_RATE;
        this.stRange = CONFIG.STARTER_GUN.BASE_RANGE;
        this.stPierce = CONFIG.STARTER_GUN.BASE_PIERCE;
        this.stSpread = CONFIG.STARTER_GUN.BASE_SPREAD;
        this.muzzleFlash = 0;

        // Mouse tracking for aiming
        this.mouseX = 0;
        this.mouseY = 0;
        this.mouseWorldX = 0;
        this.mouseWorldY = 0;

        // Other weapons (unlocked via upgrades)
        this.missileTimer = 0;
        this.orbiterAngle = 0;
        this.orbiterCount = CONFIG.KATANA.BASE_COUNT;
        this.orbiterSpeed = CONFIG.KATANA.BASE_SPEED;
        this.orbiterRange = CONFIG.KATANA.BASE_RANGE;
        this.missileRate = 1.2;
        this.missileDamage = 15;
        this.orbiterDamage = CONFIG.KATANA.BASE_DAMAGE;
        this.garlicAura = new GarlicAura();

        // Electric Shock weapon
        this.electricTimer = 0;
        this.electricDamage = CONFIG.ELECTRIC.BASE_DAMAGE;
        this.electricChainRange = CONFIG.ELECTRIC.CHAIN_RANGE;
        this.electricMaxChain = CONFIG.ELECTRIC.BASE_CHAIN;

        // Active lightning bolts for rendering
        this.lightningBolts = [];
    }

    addWeapon(name) {
        if (this.weapons[name]) {
            this.weapons[name].level = Math.min(this.weapons[name].level + 1, CONFIG.MAX_WEAPON_LEVEL);
        } else {
            this.weapons[name] = { level: 1 };
            if (name === 'garlic') {
                this.garlicAura.active = true;
            }
        }
        if (name === 'orbiter') {
            this.orbiterCount = katanaBladeCount(this.weapons.orbiter.level);
        }
    }

    applyBuff(type, multiplier, duration) {
        for (let i = 0; i < this.buffs.length; i++) {
            if (this.buffs[i].type === type) {
                this.buffs[i].multiplier = multiplier;
                this.buffs[i].remaining = duration;
                return;
            }
        }
        this.buffs.push({ type, multiplier, remaining: duration, duration });
    }

    getBuffMultiplier(type) {
        let mult = 1;
        for (let i = 0; i < this.buffs.length; i++) {
            if (this.buffs[i].type === type) {
                mult *= this.buffs[i].multiplier;
            }
        }
        return mult;
    }

    addXp(amount) {
        this.xp += amount;
        while (this.xp >= this.xpToNext) {
            this.xp -= this.xpToNext;
            this.level++;
            this.xpToNext = xpForLevel(this.level);
            this.game.triggerLevelUp();
        }
    }

    takeDamage(amount) {
        if (this.isDashing || this.invincibleTimer > 0) return;
        const dmg = Math.max(1, amount - this.armor);
        this.hp -= dmg;
        this.invincibleTimer = CONFIG.PLAYER.INVINCIBILITY_FRAMES;
        if (this.hp <= 0) {
            this.hp = 0;
            this.game.gameOver();
        }
    }

    dash(inputX, inputY) {
        if (this.dashCooldown > 0) return;
        this.isDashing = true;
        this.dashTimer = CONFIG.PLAYER.DASH_DURATION;
        this.dashCooldown = CONFIG.PLAYER.DASH_COOLDOWN;
        if (inputX === 0 && inputY === 0) {
            this.dashVx = CONFIG.PLAYER.DASH_SPEED;
            this.dashVy = 0;
        } else {
            const norm = Vec.normalize(inputX, inputY);
            this.dashVx = norm.x * CONFIG.PLAYER.DASH_SPEED;
            this.dashVy = norm.y * CONFIG.PLAYER.DASH_SPEED;
        }
    }

    update(dt, input, grid) {
        if (this.invincibleTimer > 0) this.invincibleTimer -= dt;
        if (this.dashCooldown > 0) this.dashCooldown -= dt;

        // Update buffs
        for (let i = this.buffs.length - 1; i >= 0; i--) {
            this.buffs[i].remaining -= dt;
            if (this.buffs[i].remaining <= 0) {
                this.buffs.splice(i, 1);
            }
        }

        // Lightning bolt animations
        for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
            this.lightningBolts[i].life -= dt;
            if (this.lightningBolts[i].life <= 0) {
                this.lightningBolts.splice(i, 1);
            }
        }

        // Regeneration
        if (this.regen > 0 && this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
        }

        // Dash state
        if (this.isDashing) {
            this.dashTimer -= dt;
            this.x += this.dashVx * dt * 60;
            this.y += this.dashVy * dt * 60;
            this._checkDashDamage(grid);
            if (this.dashTimer <= 0) {
                this.isDashing = false;
            }
        } else {
            let moveX = 0;
            let moveY = 0;
            if (input.up) moveY -= 1;
            if (input.down) moveY += 1;
            if (input.left) moveX -= 1;
            if (input.right) moveX += 1;

            if (moveX !== 0 || moveY !== 0) {
                const norm = Vec.normalize(moveX, moveY);
                const speedMult = this.getBuffMultiplier('speed');
                this.vx = norm.x * this.speed * speedMult;
                this.vy = norm.y * this.speed * speedMult;
            } else {
                this.vx = 0;
                this.vy = 0;
            }

            this.x += this.vx * dt * 60;
            this.y += this.vy * dt * 60;
        }

        // World boundary
        const margin = 20;
        this.x = Math.max(margin, Math.min(CONFIG.WORLD_WIDTH - margin, this.x));
        this.y = Math.max(margin, Math.min(CONFIG.WORLD_HEIGHT - margin, this.y));

        this._updateWeapons(dt, grid);
    }

    _checkDashDamage(grid) {
        const queryResult = [];
        grid.queryLocal(this.x, this.y, queryResult);
        const dmgMult = this.getBuffMultiplier('damage');
        for (let i = 0; i < queryResult.length; i++) {
            const e = queryResult[i];
            if (!e.active) continue;
            const dx = e.x - this.x;
            const dy = e.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < this.radius + e.radius + 5) {
                e.takeDamage(CONFIG.PLAYER.DASH_DAMAGE * dmgMult, this);
            }
        }
    }

    _updateWeapons(dt, grid) {
        const dmgMult = this.getBuffMultiplier('damage');

        // Starter Gun - always active
        this._updateStarterGun(dt, grid, dmgMult);

        // Katana Orbiter
        if (this.weapons.orbiter) {
            const level = this.weapons.orbiter.level;
            const evo = this.weapons.orbiter.evolved;
            this.orbiterCount = katanaBladeCount(level) + (evo ? 4 : 0);
            this.orbiterRange = CONFIG.KATANA.BASE_RANGE + level * CONFIG.KATANA.RANGE_PER_LEVEL;
            const orbiterDmg = (this.orbiterDamage + (level - 1) * CONFIG.KATANA.DAMAGE_PER_LEVEL) * dmgMult * (evo ? 2 : 1);

            this.orbiterAngle += this.orbiterSpeed * dt;

            for (let i = 0; i < this.orbiterCount; i++) {
                const angle = this.orbiterAngle + (Math.PI * 2 / this.orbiterCount) * i;
                const ox = this.x + Math.cos(angle) * this.orbiterRange;
                const oy = this.y + Math.sin(angle) * this.orbiterRange;

                const queryResult = [];
                grid.queryLocal(ox, oy, queryResult);
                for (let j = 0; j < queryResult.length; j++) {
                    const e = queryResult[j];
                    if (!e.active) continue;
                    const dx = e.x - ox;
                    const dy = e.y - oy;
                    if (dx * dx + dy * dy < (e.radius + 14) * (e.radius + 14)) {
                        e.takeDamage(orbiterDmg * dt * 10, this);
                    }
                }
            }
        }

        // Magic Missile
        if (this.weapons.missile) {
            this.missileTimer -= dt;
            if (this.missileTimer <= 0) {
                const level = this.weapons.missile.level;
                this.missileTimer = this.missileRate / (1 + (level - 1) * 0.3);
                this._fireMissile(grid);
            }
        }

        // Garlic Aura
        if (this.weapons.garlic) {
            const level = this.weapons.garlic.level;
            this.garlicAura.level = level;
            this.garlicAura.radius = 60 + level * 8;
            this.garlicAura.damage = (8 + level * 3) * dmgMult;
            this.garlicAura.evolved = this.weapons.garlic.evolved || false;
            this.garlicAura.update(dt, this, null, grid);
        }

        // Electric Shock
        if (this.weapons.electric) {
            this.electricTimer -= dt;
            if (this.electricTimer <= 0) {
                this.electricTimer = CONFIG.ELECTRIC.INTERVAL / (1 + (this.weapons.electric.level - 1) * 0.1);
                this._fireElectricShock(grid);
            }
        }
    }

    _updateStarterGun(dt, grid, dmgMult) {
        this.stTimer -= dt;
        if (this.muzzleFlash > 0) this.muzzleFlash -= dt;

        if (this.stTimer <= 0) {
            this.stTimer = 1 / this.stFireRate;
            this._fireStarterGun(grid, dmgMult);
        }
    }

    _fireStarterGun(grid, dmgMult) {
        const damage = this.stDamage * dmgMult;
        const spread = Math.min(CONFIG.STARTER_GUN.MAX_SPREAD, Math.floor(this.stSpread));
        const pierce = Math.floor(this.stPierce);

        // Calculate aim direction (toward mouse or nearest enemy)
        let aimAngle = this._getAimAngle(grid);

        // Fire bullets in a fan pattern
        const spreadAngle = 0.15; // radians between bullets
        const startAngle = aimAngle - (spread - 1) * spreadAngle / 2;

        for (let i = 0; i < spread; i++) {
            const angle = startAngle + i * spreadAngle;
            const vel = Vec.fromAngle(angle, CONFIG.STARTER_GUN.PROJECTILE_SPEED);
            const proj = this.game.projectilePool.acquire();
            if (!proj) return;
            proj.init(this.x, this.y, vel.x, vel.y, damage, 'bullet');
            proj.piercing = pierce > 0;
            proj.pierceCount = pierce;
            proj.maxPierce = pierce;
        }

        // Muzzle flash
        this.muzzleFlash = CONFIG.STARTER_GUN.MUZZLE_FLASH_DURATION;
    }

    _getAimAngle(grid) {
        // If mouse is being used (not at default position), aim toward mouse
        if (this.mouseX !== 0 || this.mouseY !== 0) {
            const dx = this.mouseWorldX - this.x;
            const dy = this.mouseWorldY - this.y;
            if (dx * dx + dy * dy > 100) {
                return Math.atan2(dy, dx);
            }
        }

        // Otherwise auto-aim at nearest enemy
        const nearest = this._findNearestEnemy(grid, this.stRange);
        if (nearest) {
            return Math.atan2(nearest.y - this.y, nearest.x - this.x);
        }

        // Default: aim in movement direction
        if (this.vx !== 0 || this.vy !== 0) {
            return Math.atan2(this.vy, this.vx);
        }
        return 0;
    }

    _fireMissile(grid) {
        const level = this.weapons.missile.level;
        const evo = this.weapons.missile.evolved;
        const count = evo ? 3 : 1;
        const damage = (this.missileDamage + (level - 1) * 4) * this.getBuffMultiplier('damage');
        const nearest = this._findNearestEnemy(grid, 500);
        if (!nearest) return;

        for (let i = 0; i < count; i++) {
            const proj = this.game.projectilePool.acquire();
            if (!proj) return;
            const angleOffset = (i - (count - 1) / 2) * 0.3;
            const angle = Vec.angle(nearest.x - this.x, nearest.y - this.y) + angleOffset;
            const vel = Vec.fromAngle(angle, 7);
            proj.init(this.x, this.y, vel.x, vel.y, damage, 'missile');
            proj.target = nearest;
        }
    }

    _fireElectricShock(grid) {
        const level = this.weapons.electric.level;
        const dmgMult = this.getBuffMultiplier('damage');
        const damage = (this.electricDamage + (level - 1) * CONFIG.ELECTRIC.DAMAGE_PER_LEVEL) * dmgMult;
        const maxChain = this.weapons.electric.evolved
            ? 99
            : Math.min(CONFIG.ELECTRIC.MAX_CHAIN, CONFIG.ELECTRIC.BASE_CHAIN + Math.floor(level / 3));
        const chainRange = this.electricChainRange + (level - 1) * 15;

        const startTarget = this._findNearestEnemy(grid, 350);
        if (!startTarget) return;

        const hitEnemies = new Set();
        let currentTarget = startTarget;
        const boltPoints = [{ x: this.x, y: this.y }];

        for (let chain = 0; chain < maxChain; chain++) {
            if (!currentTarget || !currentTarget.active) break;

            hitEnemies.add(currentTarget);
            currentTarget.takeDamage(damage, this);
            currentTarget.stunTimer = CONFIG.ELECTRIC.STUN_DURATION;
            boltPoints.push({ x: currentTarget.x, y: currentTarget.y });

            const queryResult = [];
            grid.query(currentTarget.x, currentTarget.y, chainRange, queryResult);
            let nextTarget = null;
            let nextDist = chainRange * chainRange;

            for (let i = 0; i < queryResult.length; i++) {
                const e = queryResult[i];
                if (!e.active || hitEnemies.has(e)) continue;
                const dx = e.x - currentTarget.x;
                const dy = e.y - currentTarget.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < nextDist) {
                    nextDist = distSq;
                    nextTarget = e;
                }
            }

            currentTarget = nextTarget;
        }

        this.lightningBolts.push({
            points: boltPoints,
            life: 0.25,
            maxLife: 0.25,
            color: this.weapons.electric.evolved ? '#ff44ff' : '#44ddff'
        });

        for (let i = 1; i < boltPoints.length; i++) {
            const p = this.game.particlePool.acquire();
            if (p) {
                p.init(boltPoints[i].x, boltPoints[i].y, this.weapons.electric.evolved ? '#ff88ff' : '#88eeff');
            }
        }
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
        if (this.garlicAura.active) {
            this.garlicAura.draw(ctx, this);
        }

        // Draw lightning bolts
        for (const bolt of this.lightningBolts) {
            this._drawLightningBolt(ctx, bolt);
        }

        // Draw katana orbiters
        if (this.weapons.orbiter) {
            const evo = this.weapons.orbiter.evolved;
            for (let i = 0; i < this.orbiterCount; i++) {
                const angle = this.orbiterAngle + (Math.PI * 2 / this.orbiterCount) * i;
                const ox = this.x + Math.cos(angle) * this.orbiterRange;
                const oy = this.y + Math.sin(angle) * this.orbiterRange;
                this._drawKatanaBlade(ctx, ox, oy, angle, evo);
            }
        }

        this._drawBuffIndicators(ctx);
        this._drawPlayerBody(ctx);

        // Draw starter gun muzzle flash
        if (this.muzzleFlash > 0) {
            this._drawMuzzleFlash(ctx);
        }

        // Pickup radius indicator
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.pickupRadius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(68, 255, 136, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    _drawMuzzleFlash(ctx) {
        const alpha = this.muzzleFlash / CONFIG.STARTER_GUN.MUZZLE_FLASH_DURATION;
        const aimAngle = this._getAimAngle(this.game.enemyGrid);
        const gunLen = 22;
        const gx = this.x + Math.cos(aimAngle) * gunLen;
        const gy = this.y + Math.sin(aimAngle) * gunLen;

        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(aimAngle);

        // Flash
        const flashGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 12 * alpha);
        flashGrad.addColorStop(0, `rgba(255, 255, 200, ${alpha})`);
        flashGrad.addColorStop(0.5, `rgba(255, 200, 50, ${alpha * 0.6})`);
        flashGrad.addColorStop(1, 'rgba(255, 100, 0, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, 12 * alpha, 0, Math.PI * 2);
        ctx.fillStyle = flashGrad;
        ctx.fill();

        ctx.restore();
    }

    _drawLightningBolt(ctx, bolt) {
        const alpha = bolt.life / bolt.maxLife;
        const points = bolt.points;
        if (points.length < 2) return;

        ctx.save();
        ctx.globalAlpha = alpha;

        for (let i = 0; i < points.length - 1; i++) {
            const p1 = points[i];
            const p2 = points[i + 1];

            // Glow layer
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            const segments = CONFIG.ELECTRIC.BOLT_SEGMENTS;
            for (let s = 1; s < segments; s++) {
                const t = s / segments;
                const mx = p1.x + (p2.x - p1.x) * t;
                const my = p1.y + (p2.y - p1.y) * t;
                const perpX = -(p2.y - p1.y);
                const perpY = (p2.x - p1.x);
                const perpLen = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
                const offset = (Math.random() - 0.5) * 14 * alpha;
                ctx.lineTo(mx + (perpX / perpLen) * offset, my + (perpY / perpLen) * offset);
            }
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = bolt.color;
            ctx.lineWidth = 4;
            ctx.shadowColor = bolt.color;
            ctx.shadowBlur = 12;
            ctx.stroke();

            // Core bright line
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            for (let s = 1; s < segments; s++) {
                const t = s / segments;
                const mx = p1.x + (p2.x - p1.x) * t;
                const my = p1.y + (p2.y - p1.y) * t;
                const perpX = -(p2.y - p1.y);
                const perpY = (p2.x - p1.x);
                const perpLen = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
                const offset = (Math.random() - 0.5) * 6 * alpha;
                ctx.lineTo(mx + (perpX / perpLen) * offset, my + (perpY / perpLen) * offset);
            }
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.shadowBlur = 6;
            ctx.stroke();
        }

        ctx.restore();
    }

    _drawKatanaBlade(ctx, x, y, angle, evo) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle + Math.PI / 2);

        const bladeLen = CONFIG.KATANA.BLADE_LENGTH + (evo ? 12 : 0);
        const bladeW = CONFIG.KATANA.BLADE_WIDTH + (evo ? 2 : 0);
        const hiltLen = 10;

        // Blade glow
        const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, bladeLen);
        if (evo) {
            glowGrad.addColorStop(0, 'rgba(255, 100, 255, 0.6)');
            glowGrad.addColorStop(1, 'rgba(255, 100, 255, 0)');
        } else {
            glowGrad.addColorStop(0, 'rgba(200, 240, 255, 0.5)');
            glowGrad.addColorStop(1, 'rgba(200, 240, 255, 0)');
        }
        ctx.beginPath();
        ctx.arc(0, 0, bladeLen, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();

        // Curved katana blade shape
        ctx.beginPath();
        ctx.moveTo(0, -hiltLen);
        ctx.lineTo(0, -hiltLen - bladeW * 0.4);
        ctx.lineTo(bladeW * 0.6, -hiltLen - bladeW * 0.5);
        ctx.lineTo(bladeW * 0.5, -hiltLen - bladeLen * 0.3);
        ctx.quadraticCurveTo(bladeW * 0.3, -hiltLen - bladeLen * 0.7, bladeW * 0.1, -hiltLen - bladeLen * 0.95);
        ctx.lineTo(0, -hiltLen - bladeLen);
        ctx.lineTo(-bladeW * 0.1, -hiltLen - bladeLen * 0.95);
        ctx.quadraticCurveTo(-bladeW * 0.3, -hiltLen - bladeLen * 0.7, -bladeW * 0.5, -hiltLen - bladeLen * 0.3);
        ctx.lineTo(-bladeW * 0.6, -hiltLen - bladeW * 0.5);
        ctx.lineTo(0, -hiltLen - bladeW * 0.4);
        ctx.closePath();

        const bladeGrad = ctx.createLinearGradient(-bladeW, 0, bladeW, 0);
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
        ctx.fillStyle = bladeGrad;
        ctx.fill();
        ctx.strokeStyle = evo ? '#ffaaff' : '#ccddff';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Cutting edge highlight
        ctx.beginPath();
        ctx.moveTo(0, -hiltLen - bladeLen);
        ctx.quadraticCurveTo(bladeW * 0.1, -hiltLen - bladeLen * 0.95, bladeW * 0.5, -hiltLen - bladeLen * 0.3);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Tsuba (guard)
        ctx.beginPath();
        ctx.ellipse(0, -hiltLen - bladeW * 0.4, bladeW * 0.8, bladeW * 0.25, 0, 0, Math.PI * 2);
        ctx.fillStyle = evo ? '#ffdd88' : '#aa8844';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 0.5;
        ctx.stroke();

        // Hilt wrap
        ctx.beginPath();
        ctx.roundRect(-bladeW * 0.35, -hiltLen, bladeW * 0.7, hiltLen * 0.6, 2);
        ctx.fillStyle = evo ? '#442200' : '#332211';
        ctx.fill();
        for (let i = 0; i < 3; i++) {
            const wy = -hiltLen + hiltLen * 0.15 + i * hiltLen * 0.2;
            ctx.beginPath();
            ctx.moveTo(-bladeW * 0.35, wy);
            ctx.lineTo(bladeW * 0.35, wy + hiltLen * 0.1);
            ctx.strokeStyle = evo ? '#ffcc44' : '#887744';
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        ctx.restore();
    }

    _drawBuffIndicators(ctx) {
        if (this.buffs.length === 0) return;

        const time = performance.now() / 1000;
        for (let i = 0; i < this.buffs.length; i++) {
            const buff = this.buffs[i];
            const angle = (Math.PI * 2 * i) / this.buffs.length - Math.PI / 2;
            const dist = this.radius + 18;
            const bx = this.x + Math.cos(angle + time * 0.5) * dist;
            const by = this.y + Math.sin(angle + time * 0.5) * dist;

            ctx.beginPath();
            ctx.arc(bx, by, 6, 0, Math.PI * 2);
            const buffColor = buff.type === 'speed' ? '#44ffff' : '#ffaa44';
            const buffGlow = ctx.createRadialGradient(bx, by, 0, bx, by, 8);
            buffGlow.addColorStop(0, buffColor + 'cc');
            buffGlow.addColorStop(1, buffColor + '00');
            ctx.fillStyle = buffGlow;
            ctx.fill();
            ctx.strokeStyle = buffColor;
            ctx.lineWidth = 1.5;
            ctx.stroke();

            const remainingPct = buff.remaining / buff.duration;
            ctx.beginPath();
            ctx.arc(bx, by, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remainingPct);
            ctx.strokeStyle = buffColor + '88';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }

    _drawPlayerBody(ctx) {
        let faceAngle = 0;
        if (!this.isDashing && (this.vx !== 0 || this.vy !== 0)) {
            faceAngle = Vec.angle(this.vx, this.vy);
        }

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(faceAngle);

        const r = this.radius;

        // Body glow
        const bodyGlow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.5);
        if (this.isDashing) {
            bodyGlow.addColorStop(0, 'rgba(100, 200, 255, 0.5)');
            bodyGlow.addColorStop(1, 'rgba(100, 200, 255, 0)');
        } else {
            bodyGlow.addColorStop(0, 'rgba(68, 170, 255, 0.3)');
            bodyGlow.addColorStop(1, 'rgba(68, 170, 255, 0)');
        }
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = bodyGlow;
        ctx.fill();

        // Hexagonal knight body
        ctx.beginPath();
        ctx.moveTo(r * 1.2, 0);
        ctx.lineTo(r * 0.5, -r * 0.9);
        ctx.lineTo(-r * 0.6, -r * 0.8);
        ctx.lineTo(-r * 1.0, 0);
        ctx.lineTo(-r * 0.6, r * 0.8);
        ctx.lineTo(r * 0.5, r * 0.9);
        ctx.closePath();

        if (this.isDashing) {
            ctx.fillStyle = '#88ccff';
        } else if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer * 20) % 2 === 0) {
            ctx.fillStyle = 'rgba(100, 180, 255, 0.4)';
        } else {
            const bodyGrad = ctx.createLinearGradient(-r, 0, r, 0);
            bodyGrad.addColorStop(0, '#224477');
            bodyGrad.addColorStop(0.5, '#44aaff');
            bodyGrad.addColorStop(1, '#66ccff');
            ctx.fillStyle = bodyGrad;
        }
        ctx.fill();
        ctx.strokeStyle = '#aaddff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner chest plate
        ctx.beginPath();
        ctx.moveTo(r * 0.6, 0);
        ctx.lineTo(r * 0.2, -r * 0.4);
        ctx.lineTo(-r * 0.4, -r * 0.3);
        ctx.lineTo(-r * 0.6, 0);
        ctx.lineTo(-r * 0.4, r * 0.3);
        ctx.lineTo(r * 0.2, r * 0.4);
        ctx.closePath();
        ctx.fillStyle = 'rgba(170, 220, 255, 0.3)';
        ctx.fill();

        // Visor
        ctx.beginPath();
        ctx.moveTo(r * 0.8, -r * 0.2);
        ctx.lineTo(r * 1.4, 0);
        ctx.lineTo(r * 0.8, r * 0.2);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Directional glow
        if (!this.isDashing && (this.vx !== 0 || this.vy !== 0)) {
            const dirGlow = ctx.createRadialGradient(r * 1.5, 0, 0, r * 1.5, 0, r * 0.8);
            dirGlow.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
            dirGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.beginPath();
            ctx.arc(r * 1.5, 0, r * 0.8, 0, Math.PI * 2);
            ctx.fillStyle = dirGlow;
            ctx.fill();
        }

        ctx.restore();
    }
}
