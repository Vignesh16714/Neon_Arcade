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

        // Touch analog input (populated by TouchHandler)
        this.touchInput = { x: 0, y: 0, active: false, aimX: 0, aimY: 0 };

        // Whether touch input is currently driving movement (suppresses mouse fallback aim)
        this.touchDriving = false;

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

        // Boomerang Axe
        this.axeTimer = 0;
        this.axeCount = CONFIG.BOOMERANG_AXE.BASE_COUNT;
        this.axeDamage = CONFIG.BOOMERANG_AXE.BASE_DAMAGE;

        // Ultra Beam
        this.ultraBeam = new UltraBeam();
        this.ultraBeam.setLevel(1);

        // Electric Orbs weapon
        this.electricOrbs = new ElectricOrbs();
        this.electricOrbs.setLevel(1);

        // Durable Shield - absorbs damage before HP
        this.shieldHp = 0;
        this.shieldMaxHp = 0;
        this.shieldRegenTimer = 0;
        this.shieldActive = false;

        // Mastery flags (set true when scheduled time is reached)
        this.katanaMastery = false;
        this.garlicMastery = false;
        this.stormMastery = false;

        // Active floating damage numbers
        this.damageNumbers = [];

        // Time-based damage scaling tracking
        this._lastTimeBasedDmg = 1.0;
    }

    addWeapon(name) {
        if (this.weapons[name]) {
            // Use specific cap for Ultra Beam (5), otherwise MAX_WEAPON_LEVEL (20)
            const cap = (name === 'ultra_beam') ? CONFIG.ULTRA_BEAM.MAX_LEVEL : CONFIG.MAX_WEAPON_LEVEL;
            this.weapons[name].level = Math.min(this.weapons[name].level + 1, cap);
        } else {
            this.weapons[name] = { level: 1 };
            if (name === 'garlic') {
                this.garlicAura.active = true;
            }
            if (name === 'ultra_beam') {
                this.ultraBeam.setLevel(1);
            }
        }
        if (name === 'orbiter') {
            this.orbiterCount = katanaBladeCount(this.weapons.orbiter.level);
        }
        if (name === 'boomerang_axe') {
            this.axeCount = boomerangAxeCount(this.weapons.boomerang_axe.level);
        }
        if (name === 'ultra_beam') {
            this.ultraBeam.setLevel(this.weapons.ultra_beam.level);
        }
    }

    addShield() {
        // Durable shield upgrade: increases max capacity and refills
        const level = (this.weapons.shield ? this.weapons.shield.level : 0) + 1;
        this.weapons.shield = { level };
        this.shieldMaxHp = CONFIG.SHIELD.BASE_MAX_HP + (level - 1) * CONFIG.SHIELD.MAX_HP_PER_LEVEL;
        this.shieldHp = this.shieldMaxHp;
        this.shieldActive = true;
        this.shieldRegenTimer = 0;
    }

    // Roll a critical hit and return true/false based on time-based crit chance
    rollCrit() {
        if (!this.game) return false;
        return Math.random() < getCritChance(this.game.gameTime);
    }

    // Calculate time-aware damage multiplier
    getDamageScale() {
        return this._lastTimeBasedDmg || 1.0;
    }

    // Spawn a floating damage number (used after applying damage to enemies)
    spawnDamageNumber(x, y, amount, isCrit = false) {
        this.damageNumbers.push({
            x, y,
            text: Math.ceil(amount).toString(),
            isCrit,
            life: CONFIG.DAMAGE_NUMBERS.LIFETIME,
            maxLife: CONFIG.DAMAGE_NUMBERS.LIFETIME
        });
    }

    // Storm Mastery: chain lightning that hits the largest nearby enemy cluster
    // Strictly capped to 6-10 enemies per strike
    _fireStormMastery(grid) {
        if (!grid) return;
        const dmgMult = this.getBuffMultiplier('damage');
        const damage = (CONFIG.ELECTRIC.BASE_DAMAGE + 4) * dmgMult * this.getDamageScale();
        const result = [];
        grid.query(this.x, this.y, 800, result);
        if (result.length === 0) return;
        // Pick nearest enemies as chain targets, strictly capped to [MIN, MAX] range
        const minChain = CONFIG.MASTERY.STORM_MIN_CHAIN;
        const maxChain = CONFIG.MASTERY.STORM_MAX_CHAIN;
        const targetCount = Math.min(maxChain, Math.max(minChain, result.length));
        const sorted = result
            .filter(e => e.active)
            .map(e => {
                const dx = e.x - this.x;
                const dy = e.y - this.y;
                return { e, d2: dx * dx + dy * dy };
            })
            .sort((a, b) => a.d2 - b.d2)
            .slice(0, targetCount);
        if (sorted.length === 0) return;
        const boltPoints = [{ x: this.x, y: this.y }];
        for (const t of sorted) {
            t.e.takeDamage(damage, this);
            // Stun struck targets briefly for stylistic effect
            t.e.stunTimer = 0.4;
            boltPoints.push({ x: t.e.x, y: t.e.y });
        }
        this.lightningBolts.push({
            points: boltPoints,
            life: 0.3,
            maxLife: 0.3,
            color: '#a855f7'
        });
    }

    // Quick tap = execute dash in current movement direction (or facing direction)
    onTap() {
        if (!this.game) return;
        // Trigger dash with current velocity, or last movement angle
        let dx = 0, dy = 0;
        if (this.touchInput && this.touchInput.active) {
            dx = this.touchInput.x;
            dy = this.touchInput.y;
        } else if (this._lastMoveAngle !== undefined) {
            dx = Math.cos(this._lastMoveAngle);
            dy = Math.sin(this._lastMoveAngle);
        } else if (this.vx !== 0 || this.vy !== 0) {
            dx = this.vx;
            dy = this.vy;
        }
        this.dash(dx, dy);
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
        let dmg = Math.max(1, amount - this.armor);
        this.invincibleTimer = CONFIG.PLAYER.INVINCIBILITY_FRAMES;

        // Shield absorbs damage first
        if (this.shieldActive && this.shieldHp > 0) {
            if (dmg <= this.shieldHp) {
                this.shieldHp -= dmg;
                dmg = 0;
            } else {
                dmg -= this.shieldHp;
                this.shieldHp = 0;
            }
            this.shieldRegenTimer = CONFIG.SHIELD.REGEN_DELAY;
            if (this.shieldHp <= 0) this.shieldActive = false;
        }

        if (dmg > 0) {
            this.hp -= dmg;
        }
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

        // Shield regen
        if (this.shieldActive && this.shieldMaxHp > 0) {
            this.shieldRegenTimer -= dt;
            if (this.shieldRegenTimer <= 0 && this.shieldHp < this.shieldMaxHp) {
                this.shieldHp = Math.min(this.shieldMaxHp, this.shieldHp + CONFIG.SHIELD.REGEN_RATE * dt);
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

        // Early-game passive regen 2:00-4:00
        if (this.game && this.game.gameTime >= CONFIG.PLAYER.EARLY_REGEN_START &&
            this.game.gameTime <= CONFIG.PLAYER.EARLY_REGEN_END &&
            this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + CONFIG.PLAYER.EARLY_REGEN_RATE * dt);
        }

        // Mastery unlocks (one-time, scheduled by game time)
        if (this.game) {
            const t = this.game.gameTime;
            if (!this.katanaMastery && t >= CONFIG.MASTERY.KATANA_TIME) this.katanaMastery = true;
            if (!this.garlicMastery && t >= CONFIG.MASTERY.GARLIC_TIME) this.garlicMastery = true;
            if (!this.stormMastery && t >= CONFIG.MASTERY.STORM_TIME) this.stormMastery = true;
            // Time-based hero damage scaling
            this._lastTimeBasedDmg = getHeroDamageScale(t);
        }

        // Floating damage numbers
        for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
            const d = this.damageNumbers[i];
            d.life -= dt;
            d.y -= dt * CONFIG.DAMAGE_NUMBERS.RISE_DISTANCE;
            if (d.life <= 0) this.damageNumbers.splice(i, 1);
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

            // Keyboard input
            if (input.up) moveY -= 1;
            if (input.down) moveY += 1;
            if (input.left) moveX -= 1;
            if (input.right) moveX += 1;

            // Touch analog input (overrides keyboard when active)
            let touchActive = false;
            if (this.touchInput && this.touchInput.active) {
                moveX = this.touchInput.x;
                moveY = this.touchInput.y;
                touchActive = true;
                this.touchDriving = true;
            } else if (this.touchDriving) {
                // Was driving but just released - clear it
                this.touchDriving = false;
            }

            if (moveX !== 0 || moveY !== 0) {
                const norm = Vec.normalize(moveX, moveY);
                const speedMult = this.getBuffMultiplier('speed');
                this.vx = norm.x * this.speed * speedMult;
                this.vy = norm.y * this.speed * speedMult;
                if (touchActive) {
                    this._lastMoveAngle = Math.atan2(this.vy, this.vx);
                }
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
            // Sword Mastery: tight, non-expanded range (close-quarters combat)
            // +2 extra blade density and permanent critical damage
            const rangeMult = CONFIG.MASTERY.KATANA_RANGE_MULT;
            const masteryExtra = this.katanaMastery ? CONFIG.MASTERY.KATANA_MASTERY_EXTRA_BLADES : 0;
            this.orbiterCount = katanaBladeCount(level) + (evo ? 4 : 0) + masteryExtra;
            this.orbiterRange = (CONFIG.KATANA.BASE_RANGE + level * CONFIG.KATANA.RANGE_PER_LEVEL) * rangeMult;
            let orbiterDmg = (this.orbiterDamage + (level - 1) * CONFIG.KATANA.DAMAGE_PER_LEVEL) * dmgMult * (evo ? 2 : 1);
            // Sword Mastery: permanent critical damage (3x)
            if (this.katanaMastery) {
                orbiterDmg *= 1.5; // partial crit-like damage boost on every hit
            }
            orbiterDmg *= this.getDamageScale(); // time-based scaling

            this.orbiterAngle += this.orbiterSpeed * dt;

            const hitR = 14 + CONFIG.KATANA.HIT_RADIUS_BONUS + (this.katanaMastery ? 4 : 0);
            const ringOuter = this.orbiterRange + hitR;
            const ringInner = Math.max(0, this.orbiterRange - hitR);

            // Track per-blade hit accumulator to throttle floating numbers (avoid spam every frame)
            if (!this._katanaHitAccum || this._katanaHitAccum.length < this.orbiterCount) {
                this._katanaHitAccum = new Float32Array(this.orbiterCount);
            }

            // ------- Compound ring hitbox (O(1) area test) -------
            // During Sword Mastery, 26+ blades each doing 3x3 cell queries is the
            // single biggest mobile bottleneck. We do one annular query for the
            // whole ring, then reject by inner/outer radius. Per-frame damage
            // distribution is split across blades so individual counters still
            // get throttled for floating numbers.
            const ringHit = (orbiterDmg * dt * 10) / Math.max(1, this.orbiterCount);
            const ringHits = [];
            grid.queryRing(this.x, this.y, ringOuter, ringHits);
            const ringOuter2 = ringOuter * ringOuter;
            const ringInner2 = ringInner * ringInner;
            for (let k = 0; k < ringHits.length; k++) {
                const e = ringHits[k];
                if (!e.active) continue;
                const edx = e.x - this.x;
                const edy = e.y - this.y;
                const ed = edx * edx + edy * edy;
                if (ed > ringOuter2) continue;
                if (ed < ringInner2) continue;
                e.takeDamage(ringHit, this);

                // Attribute damage to the nearest blade for throttled floating numbers
                let nearestBlade = 0;
                let nearestD2 = Infinity;
                const stepAngle = (Math.PI * 2) / this.orbiterCount;
                const baseAngle = this.orbiterAngle;
                for (let bi = 0; bi < this.orbiterCount; bi++) {
                    const a = baseAngle + stepAngle * bi;
                    const bx = this.x + Math.cos(a) * this.orbiterRange;
                    const by = this.y + Math.sin(a) * this.orbiterRange;
                    const ddx = bx - e.x;
                    const ddy = by - e.y;
                    const d2 = ddx * ddx + ddy * ddy;
                    if (d2 < nearestD2) { nearestD2 = d2; nearestBlade = bi; }
                }
                this._katanaHitAccum[nearestBlade] += ringHit;
                if (this._katanaHitAccum[nearestBlade] >= 8) {
                    this.spawnDamageNumber(e.x, e.y - e.radius, this._katanaHitAccum[nearestBlade], this.katanaMastery);
                    this._katanaHitAccum[nearestBlade] = 0;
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
            // Garlic Mastery: NO radius expansion, +50% damage + knockback + incineration
            // Keeps combat close-quarters (prevents off-screen clearing)
            const radiusMult = this.garlicMastery ? CONFIG.MASTERY.GARLIC_RADIUS_MULT : 1.0;
            const dmgScale = this.garlicMastery ? CONFIG.MASTERY.GARLIC_DAMAGE_MULT : 1.0;
            this.garlicAura.radius = (60 + level * 8) * radiusMult;
            this.garlicAura.damage = (8 + level * 3) * dmgMult * dmgScale * this.getDamageScale();
            this.garlicAura.evolved = this.weapons.garlic.evolved || false;
            this.garlicAura.knockback = this.garlicMastery;
            this.garlicAura.update(dt, this, null, grid);

            // Garlic Mastery: continuous incineration tick (extra damage to swarmers)
            if (this.garlicMastery) {
                this._incinerateTick(grid, this.garlicAura.radius);
            }
        }

        // Electric Shock
        if (this.weapons.electric) {
            this.electricTimer -= dt;
            if (this.electricTimer <= 0) {
                this.electricTimer = CONFIG.ELECTRIC.INTERVAL / (1 + (this.weapons.electric.level - 1) * 0.1);
                this._fireElectricShock(grid);
            }
        }

        // Boomerang Axe
        if (this.weapons.boomerang_axe) {
            this._updateBoomerangAxe(dt, grid, dmgMult);
        }

        // Ultra Beam - always update (cooldown tracking + active damage ticks)
        this.ultraBeam.update(dt, grid, this.game.gameTime);

        // Auto-fire Ultra Beam when off cooldown and unlocked (minute 6:00+)
        if (this.weapons.ultra_beam && this.ultraBeam.canFire(this.game.gameTime)) {
            this.triggerUltraBeam();
        }

        // Electric Orbs - orbiting electric spheres (unlocks at minute 7)
        if (this.weapons.electric_orbs && this.game.gameTime >= CONFIG.ELECTRIC_ORBS.UNLOCK_TIME) {
            if (!this.electricOrbs.active) this.electricOrbs.activate(this);
            this.electricOrbs.setLevel(this.weapons.electric_orbs.level);
            this.electricOrbs.update(dt, grid, this.game.gameTime);
        } else {
            this.electricOrbs.deactivate();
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
        // Touch driving: aim toward last move direction or stored aim
        if (this.touchDriving && this.touchInput && this.touchInput.active) {
            // Use the analog vector directly as aim
            if (Math.abs(this.touchInput.x) > 0.01 || Math.abs(this.touchInput.y) > 0.01) {
                return Math.atan2(this.touchInput.y, this.touchInput.x);
            }
        }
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

    _updateBoomerangAxe(dt, grid, dmgMult) {
        const level = this.weapons.boomerang_axe.level;
        const throwInterval = Math.max(
            CONFIG.BOOMERANG_AXE.MIN_THROW_INTERVAL,
            CONFIG.BOOMERANG_AXE.BASE_THROW_INTERVAL + (level - 1) * CONFIG.BOOMERANG_AXE.THROW_INTERVAL_PER_LEVEL
        );

        this.axeTimer -= dt;
        if (this.axeTimer > 0) return;
        this.axeTimer = throwInterval;

        // Find target enemy (or aim in player direction if none)
        const target = this._findNearestEnemy(grid, CONFIG.BOOMERANG_AXE.BASE_TRAVEL_DISTANCE * 1.5);
        const aimAngle = this._getAimAngle(grid);

        const count = this.axeCount;
        const throwWidth = CONFIG.BOOMERANG_AXE.BASE_THROW_WIDTH +
            (level - 1) * CONFIG.BOOMERANG_AXE.THROW_WIDTH_PER_LEVEL;
        const travelDistance = CONFIG.BOOMERANG_AXE.BASE_TRAVEL_DISTANCE +
            (level - 1) * CONFIG.BOOMERANG_AXE.TRAVEL_DISTANCE_PER_LEVEL;
        const rotationSpeed = CONFIG.BOOMERANG_AXE.BASE_ROTATION_SPEED +
            (level - 1) * CONFIG.BOOMERANG_AXE.ROTATION_SPEED_PER_LEVEL;
        const damage = (this.axeDamage + (level - 1) * CONFIG.BOOMERANG_AXE.DAMAGE_PER_LEVEL) * dmgMult;

        for (let i = 0; i < count; i++) {
            const offset = (i - (count - 1) / 2) * throwWidth;
            const angle = aimAngle + offset;
            const speed = CONFIG.BOOMERANG_AXE.PROJECTILE_SPEED;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;

            const proj = this.game.projectilePool.acquire();
            if (!proj) return;

            // Aim at enemy if found, else at direction point
            let targetX, targetY;
            if (target) {
                targetX = target.x;
                targetY = target.y;
            } else {
                targetX = this.x + Math.cos(angle) * travelDistance;
                targetY = this.y + Math.sin(angle) * travelDistance;
            }

            proj.init(this.x, this.y, vx, vy, damage, 'axe');
            proj.initAxe(this, targetX, targetY, travelDistance, rotationSpeed);
        }
    }

    triggerUltraBeam() {
        if (!this.weapons.ultra_beam) return false;
        if (!this.ultraBeam.canFire(this.game.gameTime)) return false;
        const angle = this._getAimAngle(this.game.enemyGrid);
        this.ultraBeam.fire(this, angle);
        return true;
    }

    // Garlic Mastery: continuous incineration tick on low-tier swarmer enemies
    _incinerateTick(grid, radius) {
        const result = [];
        grid.query(this.x, this.y, radius, result);
        const dmgMult = this.getBuffMultiplier('damage');
        for (let i = 0; i < result.length; i++) {
            const e = result[i];
            if (!e.active) continue;
            if (e.isBoss) continue;
            if (e.type !== 'swarmer' && e.type !== 'walker' && e.type !== 'runner') continue;
            const dx = e.x - this.x;
            const dy = e.y - this.y;
            if (dx * dx + dy * dy < radius * radius) {
                e.takeDamage(15 * dmgMult * this.getDamageScale(), this);
                // Knockback impulse
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                e.x += (dx / dist) * 2;
                e.y += (dy / dist) * 2;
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

        // Draw shield bubble before player/orbiters so it shows behind body
        if (this.shieldActive && this.shieldHp > 0) {
            this._drawShield(ctx);
        }

        // Draw katana orbiters via cached offscreen sprite (no shadowBlur, no
        // per-blade radial-gradient rebuild). The sprite already includes
        // the halo, blade, tsuba and hilt wrap.
        if (this.weapons.orbiter) {
            const evo = this.weapons.orbiter.evolved;
            const sprite = evo ? ProjectileSprites.katanaEvo : ProjectileSprites.katana;
            const size = sprite ? sprite.size : 0;
            for (let i = 0; i < this.orbiterCount; i++) {
                const angle = this.orbiterAngle + (Math.PI * 2 / this.orbiterCount) * i;
                const ox = this.x + Math.cos(angle) * this.orbiterRange;
                const oy = this.y + Math.sin(angle) * this.orbiterRange;
                if (sprite) {
                    ctx.save();
                    ctx.translate(ox, oy);
                    ctx.rotate(angle + Math.PI / 2);
                    ctx.drawImage(sprite.canvas, -size / 2, -size / 2, size, size);
                    ctx.restore();
                } else {
                    this._drawKatanaBlade(ctx, ox, oy, angle, evo);
                }
            }
        }

        this._drawBuffIndicators(ctx);
        this._drawPlayerBody(ctx);

        // Draw Electric Orbs after body so they appear on top
        if (this.electricOrbs && this.electricOrbs.active) {
            this.electricOrbs.draw(ctx);
        }

        // Draw floating damage numbers
        this._drawDamageNumbers(ctx);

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

    _drawShield(ctx) {
        const time = performance.now() / 1000;
        const pct = this.shieldHp / Math.max(1, this.shieldMaxHp);
        const r = CONFIG.SHIELD.VISUAL_RADIUS;

        ctx.save();
        ctx.translate(this.x, this.y);

        // Outer translucent hex bubble
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI * 2 * i) / 6 + time * 0.4;
            const wave = 1 + Math.sin(time * 3 + i) * 0.04;
            const px = Math.cos(angle) * r * wave;
            const py = Math.sin(angle) * r * wave;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const grad = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
        grad.addColorStop(0, `rgba(120, 220, 255, ${0.18 * pct})`);
        grad.addColorStop(0.7, `rgba(80, 180, 255, ${0.08 * pct})`);
        grad.addColorStop(1, 'rgba(80, 180, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fill();

        // Hex outline
        ctx.strokeStyle = `rgba(140, 230, 255, ${0.5 + 0.4 * pct})`;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crack/shimmer when damaged
        if (pct < 1) {
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(255, 100, 100, ${(1 - pct) * 0.5})`;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 6]);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // HP ring
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.strokeStyle = `rgba(180, 240, 255, ${0.85})`;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Energy sparkles
        for (let i = 0; i < 5; i++) {
            const a = (Math.PI * 2 * i) / 5 + time * 1.2;
            const sx = Math.cos(a) * r;
            const sy = Math.sin(a) * r;
            ctx.beginPath();
            ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(200, 240, 255, ${0.5 + Math.sin(time * 4 + i) * 0.4})`;
            ctx.fill();
        }

        ctx.restore();
    }

    _drawDamageNumbers(ctx) {
        if (this.damageNumbers.length === 0) return;
        ctx.save();
        for (let i = 0; i < this.damageNumbers.length; i++) {
            const d = this.damageNumbers[i];
            const alpha = d.life / d.maxLife;
            const scale = d.isCrit ? 1.4 : 1.0;

            ctx.save();
            ctx.translate(d.x, d.y);
            ctx.scale(scale, scale);
            ctx.globalAlpha = alpha;
            ctx.font = 'bold 14px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            // Black outline
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(0,0,0,0.85)';
            ctx.strokeText(d.text, 0, 0);

            // Fill
            ctx.fillStyle = d.isCrit ? CONFIG.DAMAGE_NUMBERS.CRIT_COLOR : CONFIG.DAMAGE_NUMBERS.NORMAL_COLOR;
            ctx.fillText(d.text, 0, 0);

            // Crit: extra yellow glow
            if (d.isCrit) {
                ctx.globalAlpha = alpha * 0.5;
                ctx.fillStyle = 'rgba(255,255,200,0.6)';
                ctx.fillText(d.text, 0, 0);
            }
            ctx.restore();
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
