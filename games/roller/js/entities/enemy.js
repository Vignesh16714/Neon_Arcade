// Enemy - 8 Archetypes: Walker, Runner, Brute, Swarmer, Spewer, Phaser, Charger, Elite + Boss
class Enemy {
    constructor() {
        this.active = false;
        this.x = 0;
        this.y = 0;
        this.vx = 0;
        this.vy = 0;
        this.radius = 12;
        this.hp = 20;
        this.maxHp = 20;
        this.speed = 1.8;
        this.damage = 8;
        this.xpValue = 3;
        this.type = 'walker';
        this.color = '#cc4444';
        this.hitFlash = 0;
        this.stunTimer = 0;
        this.isStunned = false;
        this.isBoss = false;
        this.isElite = false;
        this.bossIndex = -1;
        this.contactDamageTimer = 0;
        // Charger state
        this.chargerState = 'idle'; // idle, windup, charging
        this.chargerTimer = 0;
        this.chargerDir = { x: 0, y: 0 };
        // Spewer state
        this.shootTimer = 0;
        // Phaser state
        this.phaserAlpha = 0.5;
        this.ignoreSeparation = false;
    }

    init(type, x, y, difficultyScale) {
        this.active = true;
        this.x = x;
        this.y = y;
        this.type = type;
        this.hitFlash = 0;
        this.stunTimer = 0;
        this.isStunned = false;
        this.contactDamageTimer = 0;
        this.chargerState = 'idle';
        this.chargerTimer = 0;
        this.shootTimer = 0;
        this.isElite = false;
        this.isBoss = false;
        this.bossIndex = -1;

        if (type === 'boss') {
            this.isBoss = true;
            // bossIndex is passed directly from game.js (0-based)
            this.bossIndex = Math.max(0, Math.min(this.bossIndex, CONFIG.BOSS.MAX_BOSSES - 1));
            const bossConfig = CONFIG.BOSS;

            // Use HP table for precise control, fallback to formula
            if (this.bossIndex < bossConfig.HP_TABLE.length) {
                this.hp = bossConfig.HP_TABLE[this.bossIndex];
            } else {
                // Formula: baseHp * 1.8^(bossIndex-1)
                this.hp = Math.floor(bossConfig.BASE_HP * Math.pow(bossConfig.HP_GROWTH_FACTOR, this.bossIndex - 1));
            }
            this.maxHp = this.hp;

            // Speed: scales slowly, stays below player base speed (3.5)
            this.speed = bossConfig.BASE_SPEED + this.bossIndex * bossConfig.SPEED_PER_BOSS;

            // Radius grows slightly per boss
            this.radius = CONFIG.ENEMIES.BOSS.radius + this.bossIndex * bossConfig.RADIUS_PER_BOSS;

            // Contact damage: ~20-30% of player max HP
            this.damage = bossConfig.BASE_CONTACT_DAMAGE + this.bossIndex * bossConfig.CONTACT_DAMAGE_PER_BOSS;

            // XP reward scales with boss index
            this.xpValue = CONFIG.ENEMIES.BOSS.xp + this.bossIndex * 150;

            this.color = CONFIG.ENEMIES.BOSS.color;
            this.ignoreSeparation = true;
        } else {
            const stats = CONFIG.ENEMIES[type.toUpperCase()];
            this.hp = Math.floor(stats.hp * difficultyScale);
            this.maxHp = this.hp;
            this.speed = stats.speed;
            this.radius = stats.radius;
            this.damage = Math.floor(stats.damage * difficultyScale);
            this.xpValue = stats.xp;
            this.color = stats.color;

            // Post-6min contact damage nerf: 50% reduction for normal enemies
            const isPost6Min = player && player.game && player.game.gameTime >= CONFIG.ESCALATION.START_TIME;
            const isNormalType = ['walker', 'runner', 'brute', 'swarmer', 'spewer', 'phaser', 'charger'].includes(type);
            if (isPost6Min && isNormalType && !this.isElite) {
                this.damage = Math.floor(this.damage * CONFIG.ESCALATION.POST_6MIN_DAMAGE_MULT);
            }

            // Post-10min enemy stat buff: +40% HP, +20% movement speed
            // Keeps pressure on the hero's perimeter as their DPS ramps up
            const isPost10Min = player && player.game && player.game.gameTime >= CONFIG.POST_10MIN_BUFF.START_TIME;
            if (isPost10Min && isNormalType) {
                this.hp = Math.floor(this.hp * CONFIG.POST_10MIN_BUFF.HP_MULT);
                this.maxHp = this.hp;
                this.speed = this.speed * CONFIG.POST_10MIN_BUFF.SPEED_MULT;
            }

            // Type-specific properties
            if (type === 'phaser') {
                this.phaserAlpha = stats.alpha || 0.5;
                this.ignoreSeparation = true;
            } else {
                this.ignoreSeparation = false;
            }

            // Spewer shoot timer
            if (type === 'spewer') {
                this.shootTimer = stats.shootInterval || 2.5;
            }
        }

        return this;
    }

    // Promote to elite variant
    makeElite(baseType) {
        this.isElite = true;
        const eliteStats = CONFIG.ENEMIES.ELITE;
        this.hp = Math.floor(this.hp * eliteStats.hpMultiplier);
        this.maxHp = this.hp;
        this.speed *= eliteStats.speedMultiplier;
        this.radius *= eliteStats.radiusMultiplier;
        this.xpValue = Math.floor(this.xpValue * eliteStats.xpMultiplier);
        this.damage = Math.floor(this.damage * 1.5);
        this.color = eliteStats.color;
        return this;
    }

    takeDamage(amount, player) {
        this.hp -= amount;
        this.hitFlash = 0.15;
        if (this.hp <= 0) {
            this.die(player);
        }
    }

    die(player) {
        this.active = false;
        player.kills++;

        // Boss drops treasure chest
        if (this.isBoss) {
            const chest = player.game.treasurePool.acquire();
            if (chest) {
                chest.init(this.x, this.y);
            }
            player.gold += 100 + this.bossIndex * 50;
            player.addXp(this.xpValue);

            // Final boss (Boss #6 at minute 36) triggers victory
            if (this.bossIndex === CONFIG.BOSS.FINAL_BOSS_INDEX && player.game) {
                player.game.onFinalBossDefeated();
            }
        }

        // Elite chance to drop shadow clone power-up
        if (this.isElite && Math.random() < CONFIG.SHADOW_CLONE.SPAWN_CHANCE_ELITE) {
            player.game.spawnShadowClone();
        }

        // Drop XP gem(s) - time-based tier system
        const gemCount = this.isBoss ? 5 : (this.isElite ? 3 : 1);
        const gt = player.game ? player.game.gameTime : 0;
        const tier = getGemTierForTime(gt);

        for (let i = 0; i < gemCount; i++) {
            // Standard tier sometimes swaps to yellow for variety
            let tierName = tier.name;
            if (tierName === 'green' && Math.random() < 0.3) tierName = 'yellow';
            const gem = player.game.gemPool.acquire();
            if (gem) {
                const offsetAngle = (Math.PI * 2 * i) / gemCount + Math.random() * 0.5;
                const offsetDist = this.isElite ? 30 : (this.isBoss ? 32 : 20);
                const xp = Math.max(1, Math.ceil(this.xpValue * tier.xpMult / gemCount));
                gem.init(
                    this.x + Math.cos(offsetAngle) * offsetDist,
                    this.y + Math.sin(offsetAngle) * offsetDist,
                    xp,
                    tierName,
                    0
                );
            }
        }

        // Spawn death particles
        const particleCount = this.isBoss ? 20 : (this.isElite ? 10 : 4);
        for (let i = 0; i < particleCount; i++) {
            const p = player.game.particlePool.acquire();
            if (p) {
                p.init(this.x, this.y, this.isBoss ? '#ff4400' : (this.isElite ? '#ffdd00' : this.color));
            }
        }

        // Health pickup drop (more frequent 2:00-4:00)
        if (!this.isBoss && player.game) {
            const gt = player.game.gameTime;
            const inEarlyWindow = gt >= CONFIG.HEALTH_PICKUP.EARLY_GAME_START &&
                                  gt <= CONFIG.HEALTH_PICKUP.EARLY_GAME_END;
            const dropChance = CONFIG.HEALTH_PICKUP.DROP_CHANCE *
                (inEarlyWindow ? CONFIG.HEALTH_PICKUP.EARLY_GAME_DROP_MULT : 1);
            if (Math.random() < dropChance && player.game.healthPool) {
                const hp = player.game.healthPool.acquire();
                if (hp) {
                    hp.init(this.x + (Math.random() - 0.5) * 16, this.y + (Math.random() - 0.5) * 16);
                }
            }
        }
    }

    update(dt, player, grid) {
        if (this.hitFlash > 0) this.hitFlash -= dt;

        // Stun check (paralysis from Electric orbs / Shock / Storm)
        if (this.stunTimer > 0) {
            this.stunTimer -= dt;
            this.isStunned = true;
            // Halt movement vector
            this.vx *= 0.7;
            this.vy *= 0.7;
            this.x += this.vx * dt * 20;
            this.y += this.vy * dt * 20;
            return;
        } else {
            this.isStunned = false;
        }

        switch (this.type) {
            case 'walker': this._updateWalker(dt, player, grid); break;
            case 'runner': this._updateRunner(dt, player, grid); break;
            case 'brute': this._updateBrute(dt, player, grid); break;
            case 'swarmer': this._updateSwarmer(dt, player, grid); break;
            case 'spewer': this._updateSpewer(dt, player, grid); break;
            case 'phaser': this._updatePhaser(dt, player, grid); break;
            case 'charger': this._updateCharger(dt, player, grid); break;
            case 'boss': this._updateBoss(dt, player, grid); break;
            default: this._updateWalker(dt, player, grid); break;
        }
    }

    // Separation force - only computed on heavy collision ticks (30 Hz)
    _applySeparation(grid) {
        if (this.ignoreSeparation || this.isBoss) return { x: 0, y: 0 };
        if (!this._game || !this._game._heavyCollisionThisFrame) {
            // Movement vector carries residual separation from previous tick
            return { x: this._sepX || 0, y: this._sepY || 0 };
        }
        const queryResult = [];
        grid.queryLocal(this.x, this.y, queryResult);

        let sepX = 0;
        let sepY = 0;
        let sepCount = 0;

        for (let i = 0; i < queryResult.length; i++) {
            const other = queryResult[i];
            if (other === this || !other.active) continue;

            const odx = this.x - other.x;
            const ody = this.y - other.y;
            const oDistSq = odx * odx + ody * ody;
            const minDist = this.radius + other.radius;

            if (oDistSq < minDist * minDist && oDistSq > 0.01) {
                const oDist = Math.sqrt(oDistSq);
                const push = (minDist - oDist) / minDist;
                sepX += (odx / oDist) * push;
                sepY += (ody / oDist) * push;
                sepCount++;
            }
        }

        const outX = sepX * 2.5;
        const outY = sepY * 2.5;
        this._sepX = outX;
        this._sepY = outY;
        return { x: outX, y: outY, count: sepCount };
    }

    _updateWalker(dt, player, grid) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        let moveX = 0;
        let moveY = 0;
        if (dist > 1) {
            moveX = (dx / dist) * this.speed;
            moveY = (dy / dist) * this.speed;
        }

        const sep = this._applySeparation(grid);
        moveX += sep.x;
        moveY += sep.y;

        const moveLen = Math.sqrt(moveX * moveX + moveY * moveY);
        if (moveLen > 0) {
            this.vx = (moveX / moveLen) * this.speed;
            this.vy = (moveY / moveLen) * this.speed;
        }

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }

    _updateRunner(dt, player, grid) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        let moveX = 0;
        let moveY = 0;
        if (dist > 1) {
            moveX = (dx / dist) * this.speed;
            moveY = (dy / dist) * this.speed;
        }

        const sep = this._applySeparation(grid);
        moveX += sep.x * 0.5; // runners less affected by separation
        moveY += sep.y * 0.5;

        const moveLen = Math.sqrt(moveX * moveX + moveY * moveY);
        if (moveLen > 0) {
            this.vx = (moveX / moveLen) * this.speed;
            this.vy = (moveY / moveLen) * this.speed;
        }

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }

    _updateBrute(dt, player, grid) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        let moveX = 0;
        let moveY = 0;
        if (dist > 1) {
            moveX = (dx / dist) * this.speed;
            moveY = (dy / dist) * this.speed;
        }

        // Brutes push through lighter enemies
        moveX *= 1.2;
        moveY *= 1.2;

        const moveLen = Math.sqrt(moveX * moveX + moveY * moveY);
        if (moveLen > 0) {
            this.vx = (moveX / moveLen) * this.speed;
            this.vy = (moveY / moveLen) * this.speed;
        }

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }

    _updateSwarmer(dt, player, grid) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Swarmers are very fast and erratic
        let moveX = 0;
        let moveY = 0;
        if (dist > 1) {
            moveX = (dx / dist) * this.speed;
            moveY = (dy / dist) * this.speed;
        }

        // Add slight jitter
        moveX += (Math.random() - 0.5) * 0.5;
        moveY += (Math.random() - 0.5) * 0.5;

        const sep = this._applySeparation(grid);
        moveX += sep.x * 1.5;
        moveY += sep.y * 1.5;

        const moveLen = Math.sqrt(moveX * moveX + moveY * moveY);
        if (moveLen > 0) {
            this.vx = (moveX / moveLen) * this.speed;
            this.vy = (moveY / moveLen) * this.speed;
        }

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }

    _updateSpewer(dt, player, grid) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const stats = CONFIG.ENEMIES.SPEWER;

        // Maintain distance - approach if too far, retreat if too close
        const preferredDist = (stats.shootRange || 350) * 0.7;
        let moveX = 0;
        let moveY = 0;

        if (dist > 1) {
            const dirX = dx / dist;
            const dirY = dy / dist;

            if (dist < preferredDist * 0.6) {
                // Too close, back away
                moveX = -dirX * this.speed;
                moveY = -dirY * this.speed;
            } else if (dist > preferredDist * 1.2) {
                // Too far, approach
                moveX = dirX * this.speed;
                moveY = dirY * this.speed;
            } else {
                // Strafe
                moveX = -dirY * this.speed * 0.5;
                moveY = dirX * this.speed * 0.5;
            }
        }

        const sep = this._applySeparation(grid);
        moveX += sep.x;
        moveY += sep.y;

        const moveLen = Math.sqrt(moveX * moveX + moveY * moveY);
        if (moveLen > 0) {
            this.vx = (moveX / moveLen) * this.speed;
            this.vy = (moveY / moveLen) * this.speed;
        }

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;

        // Shoot projectiles
        this.shootTimer -= dt;
        if (this.shootTimer <= 0 && dist < (stats.shootRange || 350)) {
            this.shootTimer = stats.shootInterval || 2.5;
            this._fireSpewerProjectile(player, stats);
        }
    }

    _fireSpewerProjectile(player, stats) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) return;

        // Access game through player reference
        const game = player.game;
        if (!game) return;

        const speed = stats.projectileSpeed || 3;
        const proj = game.projectilePool.acquire();
        if (proj) {
            proj.init(this.x, this.y, (dx / dist) * speed, (dy / dist) * speed, Math.floor(this.damage * 0.5), 'enemy_shot');
        }
    }

    _updatePhaser(dt, player, grid) {
        // Phasers move straight through everything toward player
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 1) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        }

        // Pulse alpha
        this.phaserAlpha = 0.3 + Math.sin(performance.now() / 200) * 0.2;

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }

    _updateCharger(dt, player, grid) {
        const stats = CONFIG.ENEMIES.CHARGER;

        switch (this.chargerState) {
            case 'idle':
                // Slow approach
                const dx = player.x - this.x;
                const dy = player.y - this.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist > 1) {
                    this.vx = (dx / dist) * this.speed * 0.6;
                    this.vy = (dy / dist) * this.speed * 0.6;
                }

                this.x += this.vx * dt * 60;
                this.y += this.vy * dt * 60;

                // Trigger windup if close enough
                if (dist < 300 && dist > 30) {
                    this.chargerState = 'windup';
                    this.chargerTimer = stats.chargeWindup || 0.5;
                    this.chargerDir = { x: dx / dist, y: dy / dist };
                }
                break;

            case 'windup':
                this.chargerTimer -= dt;
                this.vx *= 0.9;
                this.vy *= 0.9;
                this.x += this.vx * dt * 30;
                this.y += this.vy * dt * 30;

                if (this.chargerTimer <= 0) {
                    this.chargerState = 'charging';
                    this.chargerTimer = 0.4; // charge duration
                    const chargeSpeed = stats.chargeSpeed || 12;
                    this.vx = this.chargerDir.x * chargeSpeed;
                    this.vy = this.chargerDir.y * chargeSpeed;
                }
                break;

            case 'charging':
                this.chargerTimer -= dt;
                this.x += this.vx * dt * 60;
                this.y += this.vy * dt * 60;

                // Trail particles
                if (Math.random() < 0.3) {
                    const p = this.gameRef ? this.gameRef.particlePool.acquire() : null;
                    if (p) p.init(this.x, this.y, this.color);
                }

                if (this.chargerTimer <= 0) {
                    this.chargerState = 'idle';
                }
                break;
        }
    }

    _updateBoss(dt, player, grid) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 1) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        }

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        if (this.vx !== 0 || this.vy !== 0) {
            const angle = Math.atan2(this.vy, this.vx);
            ctx.rotate(angle);
        }

        if (this.isBoss) {
            this._drawBoss(ctx);
        } else {
            switch (this.type) {
                case 'walker': this._drawWalker(ctx); break;
                case 'runner': this._drawRunner(ctx); break;
                case 'brute': this._drawBrute(ctx); break;
                case 'swarmer': this._drawSwarmer(ctx); break;
                case 'spewer': this._drawSpewer(ctx); break;
                case 'phaser': this._drawPhaser(ctx); break;
                case 'charger': this._drawCharger(ctx); break;
                default: this._drawWalker(ctx); break;
            }

            // Elite glow overlay
            if (this.isElite) {
                this._drawEliteGlow(ctx);
            }
        }

        ctx.restore();

        // HP bar
        if (this.hp < this.maxHp && this.hp > 0) {
            this._drawHealthBar(ctx);
        }

        // Stun indicator
        if (this.stunTimer > 0) {
            const time = performance.now() / 1000;
            ctx.fillStyle = `rgba(100, 200, 255, ${0.5 + Math.sin(time * 20) * 0.3})`;
            ctx.font = '12px Segoe UI';
            ctx.textAlign = 'center';
            ctx.fillText('⚡', this.x, this.y - this.radius - (this.isBoss ? 22 : 10));
        }
    }

    _drawHealthBar(ctx) {
        const barW = this.isBoss ? this.radius * 3 : (this.isElite ? this.radius * 2.5 : this.radius * 2);
        const barH = this.isBoss ? 6 : (this.isElite ? 4 : 3);
        const barX = this.x - barW / 2;
        const barY = this.y - this.radius - (this.isBoss ? 16 : (this.isElite ? 12 : 7));
        const pct = this.hp / this.maxHp;

        ctx.fillStyle = '#222';
        ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
        ctx.fillStyle = '#333';
        ctx.fillRect(barX, barY, barW, barH);

        if (this.isBoss) {
            const bossGrad = ctx.createLinearGradient(barX, barY, barX + barW * pct, barY);
            bossGrad.addColorStop(0, '#ff2200');
            bossGrad.addColorStop(0.5, '#ff6600');
            bossGrad.addColorStop(1, '#ffaa00');
            ctx.fillStyle = bossGrad;
        } else if (this.isElite) {
            const eliteGrad = ctx.createLinearGradient(barX, barY, barX + barW * pct, barY);
            eliteGrad.addColorStop(0, '#ffaa00');
            eliteGrad.addColorStop(1, '#ffee44');
            ctx.fillStyle = eliteGrad;
        } else {
            ctx.fillStyle = pct > 0.5 ? '#44ff44' : pct > 0.25 ? '#ffaa00' : '#ff4444';
        }
        ctx.fillRect(barX, barY, barW * pct, barH);

        if (this.isBoss || this.isElite) {
            ctx.strokeStyle = this.isBoss ? '#ffcc00' : '#ffdd00';
            ctx.lineWidth = 1;
            ctx.strokeRect(barX - 1, barY - 1, barW + 2, barH + 2);
        }
    }

    _drawWalker(ctx) {
        const r = this.radius;
        const flash = this.hitFlash > 0;

        const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.5);
        glow.addColorStop(0, flash ? 'rgba(255,255,255,0.3)' : 'rgba(200,60,60,0.3)');
        glow.addColorStop(1, 'rgba(200,60,60,0)');
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();

        // 4-pointed star demon
        ctx.beginPath();
        const outerR = r * 1.2;
        const innerR = r * 0.45;
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * i) / 4 - Math.PI / 2;
            const rad = i % 2 === 0 ? outerR : innerR;
            const px = Math.cos(angle) * rad;
            const py = Math.sin(angle) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const bodyGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR);
        if (flash) {
            bodyGrad.addColorStop(0, '#ffffff');
            bodyGrad.addColorStop(1, '#ffcccc');
        } else {
            bodyGrad.addColorStop(0, '#ff4444');
            bodyGrad.addColorStop(0.6, '#cc2222');
            bodyGrad.addColorStop(1, '#881111');
        }
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = flash ? '#ff0000' : '#220000';
        ctx.fill();
    }

    _drawRunner(ctx) {
        const r = this.radius;
        const flash = this.hitFlash > 0;

        const glow = ctx.createLinearGradient(-r * 2, 0, r * 0.5, 0);
        glow.addColorStop(0, 'rgba(255,150,50,0)');
        glow.addColorStop(1, flash ? 'rgba(255,255,255,0.3)' : 'rgba(255,150,50,0.3)');
        ctx.beginPath();
        ctx.moveTo(-r * 2, -r * 0.3);
        ctx.lineTo(r * 0.5, 0);
        ctx.lineTo(-r * 2, r * 0.3);
        ctx.closePath();
        ctx.fillStyle = glow;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(r * 1.4, 0);
        ctx.lineTo(0, -r * 0.6);
        ctx.lineTo(-r * 1.2, 0);
        ctx.lineTo(0, r * 0.6);
        ctx.closePath();

        const bodyGrad = ctx.createLinearGradient(-r, 0, r * 1.4, 0);
        if (flash) {
            bodyGrad.addColorStop(0, '#ffccaa');
            bodyGrad.addColorStop(1, '#ffffff');
        } else {
            bodyGrad.addColorStop(0, '#ff6622');
            bodyGrad.addColorStop(0.5, '#ff9944');
            bodyGrad.addColorStop(1, '#ffcc66');
        }
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : 'rgba(255,200,100,0.6)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(r * 1.2, 0);
        ctx.lineTo(-r * 0.8, 0);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    _drawBrute(ctx) {
        const r = this.radius;
        const flash = this.hitFlash > 0;

        const glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.6);
        glow.addColorStop(0, flash ? 'rgba(255,255,255,0.2)' : 'rgba(120,60,120,0.3)');
        glow.addColorStop(1, 'rgba(120,60,120,0)');
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();

        ctx.beginPath();
        const sides = 8;
        for (let i = 0; i < sides; i++) {
            const angle = (Math.PI * 2 * i) / sides - Math.PI / 8;
            const px = Math.cos(angle) * r;
            const py = Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const bodyGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        if (flash) {
            bodyGrad.addColorStop(0, '#ddaadd');
            bodyGrad.addColorStop(1, '#ffffff');
        } else {
            bodyGrad.addColorStop(0, '#9955aa');
            bodyGrad.addColorStop(0.5, '#773388');
            bodyGrad.addColorStop(1, '#441155');
        }
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        const innerR = r * 0.7;
        const spikeR = r * 0.85;
        for (let i = 0; i < sides * 2; i++) {
            const angle = (Math.PI * 2 * i) / (sides * 2);
            const rad = i % 2 === 0 ? innerR : spikeR;
            const px = Math.cos(angle) * rad;
            const py = Math.sin(angle) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = flash ? 'rgba(255,200,255,0.6)' : 'rgba(180,100,200,0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = flash ? '#ff88ff' : '#330033';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,150,255,0.6)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    _drawSwarmer(ctx) {
        const r = this.radius;
        const flash = this.hitFlash > 0;

        // Small triangle shape
        ctx.beginPath();
        ctx.moveTo(r * 1.3, 0);
        ctx.lineTo(-r * 0.7, -r * 0.7);
        ctx.lineTo(-r * 0.7, r * 0.7);
        ctx.closePath();

        ctx.fillStyle = flash ? '#ffffff' : this.color;
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    _drawSpewer(ctx) {
        const r = this.radius;
        const flash = this.hitFlash > 0;
        const time = performance.now() / 1000;

        // Hexagon with glowing core
        ctx.beginPath();
        const sides = 6;
        for (let i = 0; i < sides; i++) {
            const angle = (Math.PI * 2 * i) / sides;
            const px = Math.cos(angle) * r;
            const py = Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();

        ctx.fillStyle = flash ? '#ffaaff' : '#660066';
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : this.color;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Glowing core
        const corePulse = Math.sin(time * 4) * 0.3 + 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.4 * corePulse, 0, Math.PI * 2);
        const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.4 * corePulse);
        coreGrad.addColorStop(0, '#ffaaff');
        coreGrad.addColorStop(1, '#ff00ff');
        ctx.fillStyle = coreGrad;
        ctx.fill();

        // Eye stalks
        for (let i = 0; i < 3; i++) {
            const angle = (Math.PI * 2 * i) / 3 + time;
            const ex = Math.cos(angle) * r * 0.7;
            const ey = Math.sin(angle) * r * 0.7;
            ctx.beginPath();
            ctx.arc(ex, ey, 2, 0, Math.PI * 2);
            ctx.fillStyle = '#ffaaff';
            ctx.fill();
        }
    }

    _drawPhaser(ctx) {
        const r = this.radius;
        const flash = this.hitFlash > 0;
        const time = performance.now() / 1000;

        ctx.globalAlpha = this.phaserAlpha;

        // Ringed aura circle
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
        ctx.strokeStyle = flash ? '#ffffff' : this.color;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(136, 221, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = flash ? '#ffffff' : this.color;
        ctx.fill();

        // Pulsing ring
        const pulseR = r * (1.0 + Math.sin(time * 6) * 0.2);
        ctx.beginPath();
        ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(136, 221, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.globalAlpha = 1;
    }

    _drawCharger(ctx) {
        const r = this.radius;
        const flash = this.hitFlash > 0;

        // Elongated arrow shape
        const arrowLen = this.chargerState === 'charging' ? r * 2.0 : r * 1.5;

        ctx.beginPath();
        ctx.moveTo(arrowLen, 0);
        ctx.lineTo(-r * 0.5, -r * 0.8);
        ctx.lineTo(-r * 0.3, 0);
        ctx.lineTo(-r * 0.5, r * 0.8);
        ctx.closePath();

        if (this.chargerState === 'windup') {
            ctx.fillStyle = flash ? '#ffffff' : '#ff6600';
        } else if (this.chargerState === 'charging') {
            ctx.fillStyle = flash ? '#ffffff' : '#ffcc00';
        } else {
            ctx.fillStyle = flash ? '#ffffff' : this.color;
        }
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Eye
        ctx.beginPath();
        ctx.arc(r * 0.2, 0, r * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
    }

    _drawBoss(ctx) {
        const r = this.radius;
        const flash = this.hitFlash > 0;
        const time = performance.now() / 1000;

        const auraGrad = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2);
        auraGrad.addColorStop(0, 'rgba(255, 50, 0, 0.4)');
        auraGrad.addColorStop(0.5, 'rgba(200, 0, 0, 0.2)');
        auraGrad.addColorStop(1, 'rgba(100, 0, 0, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
        ctx.fillStyle = auraGrad;
        ctx.fill();

        ctx.save();
        ctx.rotate(time * 0.5);
        const spikeCount = 8;
        ctx.beginPath();
        for (let i = 0; i < spikeCount * 2; i++) {
            const angle = (Math.PI * 2 * i) / (spikeCount * 2);
            const rad = i % 2 === 0 ? r * 1.4 : r * 0.9;
            const px = Math.cos(angle) * rad;
            const py = Math.sin(angle) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = flash ? 'rgba(255,200,200,0.5)' : 'rgba(150,0,0,0.6)';
        ctx.fill();
        ctx.restore();

        const sides = 12;
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
            const angle = (Math.PI * 2 * i) / sides;
            const px = Math.cos(angle) * r;
            const py = Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();

        const bodyGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        if (flash) {
            bodyGrad.addColorStop(0, '#ffaaaa');
            bodyGrad.addColorStop(1, '#ffffff');
        } else {
            bodyGrad.addColorStop(0, '#cc0000');
            bodyGrad.addColorStop(0.4, '#990000');
            bodyGrad.addColorStop(0.7, '#660000');
            bodyGrad.addColorStop(1, '#330000');
        }
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : '#ff4400';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.save();
        ctx.rotate(-time * 1.5);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI * 2 * i) / 6;
            const px = Math.cos(angle) * r * 0.6;
            const py = Math.sin(angle) * r * 0.6;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(255, 100, 0, 0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        const corePulse = Math.sin(time * 4) * 0.2 + 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.35 * corePulse, 0, Math.PI * 2);
        const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.35 * corePulse);
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.5, '#ff6600');
        coreGrad.addColorStop(1, '#990000');
        ctx.fillStyle = coreGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.06, 0, Math.PI * 2);
        ctx.fillStyle = '#000000';
        ctx.fill();

        ctx.save();
        ctx.rotate(time * 0.8);
        for (let i = 0; i < 3; i++) {
            const angle = (Math.PI * 2 * i) / 3;
            ctx.beginPath();
            ctx.moveTo(Math.cos(angle) * r * 0.8, Math.sin(angle) * r * 0.8);
            ctx.lineTo(Math.cos(angle) * r * 1.15, Math.sin(angle) * r * 1.15);
            ctx.strokeStyle = '#ffcc00';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        ctx.restore();
    }

    _drawEliteGlow(ctx) {
        const r = this.radius;
        const time = performance.now() / 1000;

        // Golden aura
        const auraGrad = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.8);
        auraGrad.addColorStop(0, 'rgba(255, 220, 0, 0.3)');
        auraGrad.addColorStop(1, 'rgba(255, 220, 0, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
        ctx.fillStyle = auraGrad;
        ctx.fill();

        // Rotating sparkles
        for (let i = 0; i < 4; i++) {
            const angle = (Math.PI * 2 * i) / 4 + time * 2;
            const dist = r * 1.3;
            const sx = Math.cos(angle) * dist;
            const sy = Math.sin(angle) * dist;
            ctx.beginPath();
            ctx.arc(sx, sy, 2, 0, Math.PI * 2);
            ctx.fillStyle = '#ffee44';
            ctx.fill();
        }
    }
}
