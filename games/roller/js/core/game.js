// Game - Main game loop, state manager, rendering, spawn system
class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this._resizeCanvas();
        window.addEventListener('resize', () => this._resizeCanvas());

        // Pools - pre-allocated object pools to eliminate GC
        this.enemyPool = new ObjectPool(() => new Enemy(), CONFIG.POOL_SIZES.ENEMY, CONFIG.POOL_SIZES.ENEMY);
        this.projectilePool = new ObjectPool(() => new Projectile(), CONFIG.POOL_SIZES.PROJECTILE, CONFIG.POOL_SIZES.PROJECTILE);
        this.gemPool = new ObjectPool(() => new XpGem(), CONFIG.POOL_SIZES.GEM, CONFIG.POOL_SIZES.GEM);
        this.particlePool = new ObjectPool(() => new Particle(), CONFIG.POOL_SIZES.PARTICLE, CONFIG.POOL_SIZES.PARTICLE);
        this.monolithPool = new ObjectPool(() => new Monolith(), CONFIG.POOL_SIZES.MONOLITH, CONFIG.POOL_SIZES.MONOLITH);
        this.treasurePool = new ObjectPool(() => new TreasureChest(), CONFIG.POOL_SIZES.TREASURE, CONFIG.POOL_SIZES.TREASURE);
        this.shadowClonePool = new ObjectPool(() => new ShadowClone(), CONFIG.POOL_SIZES.SHADOW_CLONE, CONFIG.POOL_SIZES.SHADOW_CLONE);
        this.healthPool = new ObjectPool(() => new HealthPickup(), 100, 100);

        // Spatial hash grids
        this.enemyGrid = new SpatialHashGrid(CONFIG.CELL_SIZE);
        this.gemGrid = new SpatialHashGrid(CONFIG.CELL_SIZE);
        this.playerShieldGrid = new SpatialHashGrid(CONFIG.CELL_SIZE);

        // Reusable synthetic shield hitbox objects (Katana blades + Aura barrier)
        this._shieldHitboxes = [];

        // Game state
        this.state = 'menu';
        this.gameTime = 0;
        this.spawnTimer = 0;
        this.spawnRate = CONFIG.WAVES.INITIAL_SPAWN_RATE;
        this.waveTimer = 0;
        this.waveNumber = 1;
        this.difficultyScale = 1.0;

        // Boss tracking
        this.bossesSpawned = 0;
        this.nextBossIndex = 0;
        this.currentBoss = null;

        // Entities
        this.player = null;

        // Input state
        this.input = { up: false, down: false, left: false, right: false };

        // Mouse state
        this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0 };

        // Shadow clone unlock flag
        this.shadowCloneUnlocked = false;

        // Camera
        this.camX = 0;
        this.camY = 0;

        // Reusable query array
        this._queryResult = [];

        // Sub-sampled collision pipeline. Heavy broad-phase work
        // (enemy separation, garlic aura damage, ultra-beam tick) runs
        // at 30Hz while visuals and motion continue at 60Hz.
        this._collisionFrame = 0;
        this._heavyCollisionThisFrame = false;

        // HUD
        this.hud = new HUD(this);

        // Pre-render cached weapon sprites (katana blades, electric orbs,
        // arc & shockwave stamps). Build once at startup so mobile GPUs
        // can stamp them at 60Hz instead of recomputing gradients.
        ProjectileSprites.init();

        // Input handlers
        this._setupInput();
        this._setupTouch();

        // Start render loop
        this.lastTime = performance.now();
        this._loop();
    }

    _resizeCanvas() {
        // Use full window dimensions - canvas pixel buffer = visible CSS size
        // This keeps the hero visible at viewport center without aspect letterboxing
        const w = Math.max(320, window.innerWidth || document.documentElement.clientWidth);
        const h = Math.max(240, window.innerHeight || document.documentElement.clientHeight);
        this.canvas.width = w;
        this.canvas.height = h;

        // Apply CSS sizing to keep canvas stretched to viewport
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.style.maxWidth = '100vw';
        this.canvas.style.maxHeight = '100vh';
        this.canvas.style.display = 'block';
        this.canvas.style.position = 'absolute';
        this.canvas.style.left = '0';
        this.canvas.style.top = '0';
    }

    _setupInput() {
        window.addEventListener('keydown', (e) => {
            switch (e.code) {
                case 'KeyW': case 'ArrowUp': this.input.up = true; break;
                case 'KeyS': case 'ArrowDown': this.input.down = true; break;
                case 'KeyA': case 'ArrowLeft': this.input.left = true; break;
                case 'KeyD': case 'ArrowRight': this.input.right = true; break;
                case 'Space':
                    e.preventDefault();
                    if (this.state === 'playing' && this.player) {
                        this.player.dash(
                            (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0),
                            (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0)
                        );
                    }
                    break;
                case 'Escape':
                case 'KeyP':
                    if (this.state === 'playing') {
                        this.pause();
                        this.hud.showPause(this.player);
                    } else if (this.state === 'paused') {
                        this.hud.hidePause();
                        this.resume();
                    }
                    break;
            }
        });

        window.addEventListener('keyup', (e) => {
            switch (e.code) {
                case 'KeyW': case 'ArrowUp': this.input.up = false; break;
                case 'KeyS': case 'ArrowDown': this.input.down = false; break;
                case 'KeyA': case 'ArrowLeft': this.input.left = false; break;
                case 'KeyD': case 'ArrowRight': this.input.right = false; break;
            }
        });

        // Mouse tracking
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.x = e.clientX - rect.left;
            this.mouse.y = e.clientY - rect.top;
        });

        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 0 && this.state === 'menu') {
                // Click to start from menu
            }
        });

        // Mobile / touch input setup
        this._setupTouch();
    }

    _setupTouch() {
        // Invisible context-aware touch handler
        if (typeof TouchHandler === 'undefined') return;
        // Create a stable proxy that always reads the current player's touchInput
        const proxy = {
            _game: this,
            get touchInput() {
                return this._game.player ? this._game.player.touchInput : { x: 0, y: 0, active: false, aimX: 0, aimY: 0 };
            },
            set touchInput(v) { /* no-op; player owns the state */ },
            onTap() {
                if (this._game.state !== 'playing' || !this._game.player) return;
                this._game.player.onTap();
            }
        };
        this.touchHandler = new TouchHandler(this.canvas, proxy);
        if (this.touchHandler.isSupported()) {
            this.touchHandler.enable();
        }
    }

    start() {
        this.state = 'playing';
        this.gameTime = 0;
        this.spawnTimer = 0;
        this.spawnRate = CONFIG.WAVES.INITIAL_SPAWN_RATE;
        this.waveTimer = 0;
        this.waveNumber = 1;
        this.difficultyScale = 1.0;
        this.bossesSpawned = 0;
        this.nextBossIndex = 0;
        this.currentBoss = null;

        this.enemyPool.clear();
        this.projectilePool.clear();
        this.gemPool.clear();
        this.particlePool.clear();
        this.monolithPool.clear();
        this.treasurePool.clear();
        this.shadowClonePool.clear();
        this.healthPool.clear();

        this.player = new Player(this);
        this._spawnMonoliths();

        // Center camera on the freshly created player
        this._updateCamera();
    }

    restart() { this.start(); }
    resume() { this.state = 'playing'; }
    pause() { this.state = 'paused'; }

    gameOver() {
        this.state = 'gameover';
        this.hud.showGameOver(this.player, this.gameTime);
    }

    onFinalBossDefeated() {
        // Triggered when Boss #6 dies at minute 36 - show victory screen
        this.state = 'victory';
        this.pause();
        if (this.hud && typeof this.hud.showVictory === 'function') {
            this.hud.showVictory(this.player, this.gameTime);
        }
    }

    triggerLevelUp() {
        if (this.state !== 'playing') return;
        this.pause();
        this.hud.showLevelUp(this.player);
    }

    onTreasureCollected(chest) {
        const upgrades = CONFIG.TREASURE.UPGRADES_MIN +
            Math.floor(Math.random() * (CONFIG.TREASURE.UPGRADES_MAX - CONFIG.TREASURE.UPGRADES_MIN + 1));
        const gold = CONFIG.TREASURE.GOLD_REWARD_MIN +
            Math.floor(Math.random() * (CONFIG.TREASURE.GOLD_REWARD_MAX - CONFIG.TREASURE.GOLD_REWARD_MIN + 1));

        this.player.gold += gold;
        this.player.addXp(CONFIG.TREASURE.XP_REWARD);
        this.pause();
        this.hud.showTreasure(this.player, gold, upgrades);
    }

    spawnShadowClone() {
        const clone = this.shadowClonePool.acquire();
        if (clone) {
            clone.init(this.player.x + (Math.random() - 0.5) * 50, this.player.y + (Math.random() - 0.5) * 50);
        }
    }

    _spawnMonoliths() {
        const count = CONFIG.MONOLITH.COUNT_MIN +
            Math.floor(Math.random() * (CONFIG.MONOLITH.COUNT_MAX - CONFIG.MONOLITH.COUNT_MIN + 1));
        for (let i = 0; i < count; i++) {
            const mono = this.monolithPool.acquire();
            if (mono) {
                const margin = 300;
                const x = margin + Math.random() * (CONFIG.WORLD_WIDTH - margin * 2);
                const y = margin + Math.random() * (CONFIG.WORLD_HEIGHT - margin * 2);
                mono.init(x, y);
            }
        }
    }

    _loop() {
        try {
            const now = performance.now();
            const dt = Math.min((now - this.lastTime) / 1000, 0.05);
            this.lastTime = now;

            if (this.state === 'playing' && this.player) {
                this._update(dt);
            }
            this._render();
        } catch (err) {
            // Log but keep loop alive so the player remains visible
            console.error('[BulletHeaven] Loop error:', err);
        }
        requestAnimationFrame(() => this._loop());
    }

    _update(dt) {
        this.gameTime += dt;
        const gameMinutes = this.gameTime / 60;

        // Sub-sampled collision pipeline (30 Hz): every other frame, run the
        // expensive broad-phase work (enemy separation, garlic aura tick).
        // Movement + visuals still run every frame.
        this._collisionFrame = (this._collisionFrame + 1) & 1;
        this._heavyCollisionThisFrame = (this._collisionFrame === 0);
        if (this.player) {
            this.player._gemFrame = this._collisionFrame;
            this.player._heavyTick = this._heavyCollisionThisFrame;
        }

        // Shadow Clone unlock at minute 2:00
        if (!this.shadowCloneUnlocked && this.gameTime >= CONFIG.SHADOW_CLONE.ENABLE_TIME) {
            this.shadowCloneUnlocked = true;
        }

        // Wave difficulty scaling
        this.waveTimer += dt;
        if (this.waveTimer >= CONFIG.WAVES.WAVE_INTERVAL) {
            this.waveTimer -= CONFIG.WAVES.WAVE_INTERVAL;
            this.waveNumber++;
            this.difficultyScale *= CONFIG.WAVES.DIFFICULTY_SCALE;
        }

        // Post-6 minute escalation
        const isPost6Min = this.gameTime >= CONFIG.ESCALATION.START_TIME;
        const timeScale = timeBasedHpScale(gameMinutes);

        // Calculate effective difficulty scale
        let effectiveScale = this.difficultyScale * timeScale;
        if (isPost6Min) {
            effectiveScale *= (1 + (gameMinutes - 6) * 0.1);
        }

        // Spawn rate calculation
        let spawnRate = Math.max(
            CONFIG.WAVES.MIN_SPAWN_RATE,
            CONFIG.WAVES.INITIAL_SPAWN_RATE - this.gameTime * CONFIG.WAVES.SPAWN_RATE_DECAY
        );
        if (isPost6Min) {
            spawnRate = Math.max(CONFIG.WAVES.MIN_SPAWN_RATE * 0.5, spawnRate / CONFIG.ESCALATION.SPAWN_RATE_MULTIPLIER);
        }
        this.spawnRate = spawnRate;

        // Check boss spawn
        this._checkBossSpawn(effectiveScale);

        // Spawn enemies
        this._updateSpawning(dt, effectiveScale, isPost6Min);

        // Shadow clone spawn (only after minute 2:00)
        if (this.shadowCloneUnlocked && Math.random() < CONFIG.SHADOW_CLONE.SPAWN_CHANCE_RANDOM && this.shadowClonePool.getActiveCount() < 2) {
            this.spawnShadowClone();
        }

        // Rebuild spatial hash grids
        this._rebuildGrids();

        // Update mouse world position for player aiming
        if (this.player) {
            this.player.mouseWorldX = this.mouse.x + this.camX;
            this.player.mouseWorldY = this.mouse.y + this.camY;
        }

        // Update player
        this.player.update(dt, this.input, this.enemyGrid);

        // Update camera
        this._updateCamera();

        // Update enemies
        this._updateEnemies(dt);

        // Update projectiles (including bullets with piercing)
        this._updateProjectiles(dt);

        // Update gems
        this._updateGems(dt);

        // Update particles
        this._updateParticles(dt);

        // Update monoliths
        this._updateMonoliths(dt);

        // Update treasure chests
        this._updateTreasures(dt);

        // Update health pickups
        this._updateHealthPickups(dt);

        // Update shadow clones
        this._updateShadowClones(dt);

        // Gem consolidation
        if (this.gemPool.getActiveCount() > CONFIG.GEM.MAX_ACTIVE * 0.85) {
            consolidateGems(this.gemPool, CONFIG.GEM.MAX_ACTIVE);
        }

        // Update HUD
        this.hud.update(this.player, this.gameTime, this.currentBoss);
    }

    _checkBossSpawn(effectiveScale) {
        if (this.nextBossIndex >= CONFIG.BOSS.SPAWN_TIMES.length) return;
        if (this.gameTime >= CONFIG.BOSS.SPAWN_TIMES[this.nextBossIndex]) {
            this._spawnBoss(effectiveScale);
            this.nextBossIndex++;
        }
    }

    _spawnBoss(effectiveScale) {
        if (this.bossesSpawned >= CONFIG.BOSS.MAX_BOSSES) return;

        const boss = this.enemyPool.acquire();
        if (!boss) return;

        const angle = Math.random() * Math.PI * 2;
        const dist = 600;
        const sx = this.player.x + Math.cos(angle) * dist;
        const sy = this.player.y + Math.sin(angle) * dist;

        // Set boss index before init (0-based: first boss = 0)
        boss.bossIndex = this.bossesSpawned;
        boss.init('boss', sx, sy, effectiveScale);
        this.currentBoss = boss;
        this.bossesSpawned++;

        // Spawn warning particles
        for (let i = 0; i < 16; i++) {
            const p = this.particlePool.acquire();
            if (p) {
                const pAngle = (Math.PI * 2 * i) / 16;
                p.init(sx + Math.cos(pAngle) * 60, sy + Math.sin(pAngle) * 60, '#ff4400');
            }
        }
    }

    _updateSpawning(dt, effectiveScale, isPost6Min) {
        this.spawnTimer -= dt;
        if (this.spawnTimer > 0) return;
        if (this.enemyPool.getActiveCount() >= CONFIG.WAVES.MAX_ALIVE_ENEMIES) return;

        this.spawnTimer = this.spawnRate;

        let spawnCount = 1 + Math.floor(this.waveNumber / 3);
        if (isPost6Min) {
            spawnCount = Math.floor(spawnCount * CONFIG.ESCALATION.BATCH_SIZE_MULTIPLIER);
        }

        for (let i = 0; i < spawnCount; i++) {
            const enemy = this.enemyPool.acquire();
            if (!enemy) break;

            const angle = Math.random() * Math.PI * 2;
            const dist = 500 + Math.random() * 200;
            const sx = this.player.x + Math.cos(angle) * dist;
            const sy = this.player.y + Math.sin(angle) * dist;

            let type;
            if (isPost6Min) {
                // Post-6min: spawn new enemy types
                const roll = Math.random();
                if (roll < 0.2) {
                    type = 'swarmer';
                } else if (roll < 0.35) {
                    type = 'spewer';
                } else if (roll < 0.5) {
                    type = 'phaser';
                } else if (roll < 0.6) {
                    type = 'charger';
                } else if (roll < 0.65) {
                    type = 'elite';
                } else if (roll < 0.8) {
                    type = 'runner';
                } else if (roll < 0.9) {
                    type = 'brute';
                } else {
                    type = 'walker';
                }
            } else {
                const roll = Math.random();
                if (this.waveNumber >= 5 && roll < 0.15) {
                    type = 'brute';
                } else if (roll < 0.4) {
                    type = 'runner';
                } else {
                    type = 'walker';
                }
            }

            if (type === 'elite') {
                // Spawn elite variant of a random base type
                const baseTypes = ['walker', 'runner', 'brute'];
                const baseType = baseTypes[Math.floor(Math.random() * baseTypes.length)];
                enemy.init(baseType, sx, sy, effectiveScale);
                enemy.makeElite(baseType);
            } else {
                enemy.init(type, sx, sy, effectiveScale);
            }

            // Swarmer cluster spawn
            if (type === 'swarmer' && i < spawnCount - 1) {
                const clusterSize = 15 + Math.floor(Math.random() * 6);
                for (let c = 1; c < clusterSize; c++) {
                    const ce = this.enemyPool.acquire();
                    if (!ce) break;
                    const cAngle = Math.random() * Math.PI * 2;
                    const cDist = 20 + Math.random() * 40;
                    ce.init('swarmer', sx + Math.cos(cAngle) * cDist, sy + Math.sin(cAngle) * cDist, effectiveScale);
                }
                i += clusterSize - 1;
            }
        }
    }

    _rebuildGrids() {
        this.enemyGrid.clear();
        this.gemGrid.clear();
        this.playerShieldGrid.clear();

        const enemies = this.enemyPool.active;
        for (let i = 0; i < enemies.length; i++) {
            if (enemies[i].active) {
                this.enemyGrid.insert(enemies[i]);
            }
        }

        const gems = this.gemPool.active;
        for (let i = 0; i < gems.length; i++) {
            if (gems[i].active) {
                this.gemGrid.insert(gems[i]);
            }
        }

        // Populate shield hitboxes (Katana blades + Aura barrier) for enemy shot blocking
        this._populatePlayerShieldHitboxes();
    }

    _populatePlayerShieldHitboxes() {
        if (!this.player) return;
        const player = this.player;
        const boxes = this._shieldHitboxes;
        boxes.length = 0;

        // Katana blade hitboxes
        if (player.weapons && player.weapons.orbiter && player.orbiterCount > 0) {
            const bladeR = 18 + CONFIG.KATANA.HIT_RADIUS_BONUS;
            for (let i = 0; i < player.orbiterCount; i++) {
                const angle = player.orbiterAngle + (Math.PI * 2 / player.orbiterCount) * i;
                const bx = player.x + Math.cos(angle) * player.orbiterRange;
                const by = player.y + Math.sin(angle) * player.orbiterRange;
                boxes.push({ x: bx, y: by, radius: bladeR, active: true, kind: 'katana' });
            }
        }

        // Electric Orbs hitboxes (also block Spewer shots)
        if (player.electricOrbs && player.electricOrbs.active) {
            const orbs = player.electricOrbs.getOrbHitboxes();
            for (let i = 0; i < orbs.length; i++) {
                boxes.push(orbs[i]);
            }
        }

        // Garlic Aura barrier (synthetic ring; if a Spewer shot enters the ring it is destroyed)
        if (player.weapons && player.weapons.garlic && player.garlicAura && player.garlicAura.active) {
            const auraR = player.garlicAura.radius;
            boxes.push({
                x: player.x,
                y: player.y,
                radius: auraR,
                active: true,
                kind: 'aura'
            });
        }

        // Insert all into spatial hash for O(1) local queries
        for (let i = 0; i < boxes.length; i++) {
            this.playerShieldGrid.insert(boxes[i]);
        }
    }

    _updateCamera() {
        if (!this.player) return;
        this.camX = this.player.x - this.canvas.width / 2;
        this.camY = this.player.y - this.canvas.height / 2;
        this.camX = Math.max(0, Math.min(Math.max(0, CONFIG.WORLD_WIDTH - this.canvas.width), this.camX));
        this.camY = Math.max(0, Math.min(Math.max(0, CONFIG.WORLD_HEIGHT - this.canvas.height), this.camY));
    }

    _updateEnemies(dt) {
        const enemies = this.enemyPool.active;
        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            if (!e.active) {
                if (e === this.currentBoss) this.currentBoss = null;
                this.enemyPool.release(e);
                continue;
            }

            e.update(dt, this.player, this.enemyGrid);

            // Contact damage
            const dx = e.x - this.player.x;
            const dy = e.y - this.player.y;
            const distSq = dx * dx + dy * dy;
            const minDist = e.radius + this.player.radius;

            // Cache game reference for separation throttle (set once per enemy lifetime)
            e._game = this;
            if (distSq < minDist * minDist) {
                if (e.isBoss) {
                    // Boss contact: respect player invulnerability, use longer interval
                    if (this.player.invincibleTimer <= 0) {
                        this.player.takeDamage(e.damage);
                        // Grant brief invulnerability after boss hit (1 second)
                        this.player.invincibleTimer = CONFIG.BOSS.HIT_INVULNERABILITY;
                    }
                } else {
                    this.player.takeDamage(e.damage * dt * 2);
                }
            }
        }
    }

    _updateProjectiles(dt) {
        const projectiles = this.projectilePool.active;
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            if (!p.active) {
                this.projectilePool.release(p);
                continue;
            }

            p.update(dt);

            if (p.type === 'bullet') {
                // Bullet collision with enemies (supports piercing)
                const queryResult = this._queryResult;
                this.enemyGrid.queryLocal(p.x, p.y, queryResult);

                for (let j = 0; j < queryResult.length; j++) {
                    const e = queryResult[j];
                    if (!e.active || p.hitEnemies.has(e)) continue;

                    const dx = e.x - p.x;
                    const dy = e.y - p.y;
                    if (dx * dx + dy * dy < (e.radius + p.radius) * (e.radius + p.radius)) {
                        e.takeDamage(p.damage, this.player);
                        if (p.piercing && p.hitEnemies.size < p.maxPierce) {
                            p.hitEnemies.add(e);
                        } else {
                            p.active = false;
                            break;
                        }
                    }
                }
            } else if (p.type === 'missile') {
                const queryResult = this._queryResult;
                this.enemyGrid.queryLocal(p.x, p.y, queryResult);

                for (let j = 0; j < queryResult.length; j++) {
                    const e = queryResult[j];
                    if (!e.active || p.hitEnemies.has(e)) continue;

                    const dx = e.x - p.x;
                    const dy = e.y - p.y;
                    if (dx * dx + dy * dy < (e.radius + p.radius) * (e.radius + p.radius)) {
                        e.takeDamage(p.damage, this.player);
                        if (p.piercing) {
                            p.hitEnemies.add(e);
                        } else {
                            p.active = false;
                            break;
                        }
                    }
                }

                if (p.homing && (!p.target || !p.target.active)) {
                    p.target = this.player._findNearestEnemy(this.enemyGrid, 400);
                }
            } else if (p.type === 'enemy_shot') {
                // Spewer / enemy projectile: check player defensive layers FIRST
                // (Katana blades + Aura barrier) before testing the player hitbox.
                let blocked = false;
                let blockKind = null;
                let blockX = p.x;
                let blockY = p.y;

                const queryResult = this._queryResult;
                this.playerShieldGrid.queryLocal(p.x, p.y, queryResult);

                // Post-10min partial shield penetration: 30% of enemy projectiles bypass defenses
                // (visual cue on the projectile itself via isPenetrating flag)
                const isPost10Min = this.gameTime >= CONFIG.POST_10MIN_BUFF.START_TIME;
                if (isPost10Min && !p.isPenetrating) {
                    if (Math.random() < CONFIG.POST_10MIN_BUFF.PENETRATION_CHANCE) {
                        p.isPenetrating = true;
                    }
                }

                // Penetrating projectiles skip the Katana/Aura block check entirely
                if (!p.isPenetrating) {
                    for (let j = 0; j < queryResult.length; j++) {
                        const h = queryResult[j];
                        if (!h.active) continue;
                        const dx = h.x - p.x;
                        const dy = h.y - p.y;
                        const rsum = h.radius + p.radius;
                        if (dx * dx + dy * dy < rsum * rsum) {
                            blocked = true;
                            blockKind = h.kind;
                            blockX = (p.x + h.x) * 0.5;
                            blockY = (p.y + h.y) * 0.5;
                            break;
                        }
                    }

                    if (blocked) {
                        // Spark particles at impact point
                        const sparkCount = blockKind === 'aura' ? 8 : 5;
                        for (let s = 0; s < sparkCount; s++) {
                            const p2 = this.particlePool.acquire();
                            if (p2) p2.init(blockX, blockY, blockKind === 'aura' ? '#88ddff' : '#aaccff');
                        }
                        // Aura barrier triggers an edge ripple flash at the impact angle
                        if (blockKind === 'aura' && this.player && this.player.garlicAura) {
                            this.player.garlicAura.triggerRipple(blockX, blockY, this.player);
                        }
                        p.active = false;
                        break;
                    }
                } else {
                    // Penetrating projectile passes through outer defenses;
                    // still create a faint warning spark on entry to alert the player
                    // (but only once per projectile, gated by age)
                    if (!p._penSparkEmitted && this.player) {
                        const pdx = p.x - this.player.x;
                        const pdy = p.y - this.player.y;
                        if (pdx * pdx + pdy * pdy < 90 * 90) {
                            p._penSparkEmitted = true;
                            for (let s = 0; s < 3; s++) {
                                const sp = this.particlePool.acquire();
                                if (sp) sp.init(p.x, p.y, '#ff4444');
                            }
                        }
                    }
                }

                // No shield block - now test direct hit on the player
                const dx = this.player.x - p.x;
                const dy = this.player.y - p.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < (this.player.radius + p.radius) * (this.player.radius + p.radius)) {
                    this.player.takeDamage(p.damage);
                    p.active = false;
                }
            } else if (p.type === 'axe') {
                // Boomerang axe: hits enemies twice (outbound + inbound) using separate hit sets
                const hitSet = p.axeState === 'outbound' ? p.axeHitOutbound : p.axeHitInbound;
                const queryResult = this._queryResult;
                this.enemyGrid.queryLocal(p.x, p.y, queryResult);

                for (let j = 0; j < queryResult.length; j++) {
                    const e = queryResult[j];
                    if (!e.active || hitSet.has(e)) continue;

                    const dx = e.x - p.x;
                    const dy = e.y - p.y;
                    if (dx * dx + dy * dy < (e.radius + p.radius) * (e.radius + p.radius)) {
                        e.takeDamage(p.damage, this.player);
                        hitSet.add(e);
                    }
                }
            }
        }
    }

    _updateGems(dt) {
        const gems = this.gemPool.active;
        for (let i = gems.length - 1; i >= 0; i--) {
            const g = gems[i];
            if (!g.active) {
                this.gemPool.release(g);
                continue;
            }
            g.update(dt, this.player);
        }
    }

    _updateParticles(dt) {
        const particles = this.particlePool.active;
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            if (!p.active) {
                this.particlePool.release(p);
                continue;
            }
            p.update(dt);
        }
    }

    _updateMonoliths(dt) {
        const monoliths = this.monolithPool.active;
        for (let i = monoliths.length - 1; i >= 0; i--) {
            const m = monoliths[i];
            if (!m.active) {
                this.monolithPool.release(m);
                continue;
            }
            m.update(dt, this.player, this.enemyPool, this.enemyGrid);
        }
    }

    _updateTreasures(dt) {
        const treasures = this.treasurePool.active;
        for (let i = treasures.length - 1; i >= 0; i--) {
            const t = treasures[i];
            if (!t.active) {
                this.treasurePool.release(t);
                continue;
            }
            t.update(dt, this.player);
        }
    }

    _updateShadowClones(dt) {
        const clones = this.shadowClonePool.active;
        for (let i = clones.length - 1; i >= 0; i--) {
            const c = clones[i];
            if (!c.active) {
                this.shadowClonePool.release(c);
                continue;
            }
            c.update(dt, this.player, this.enemyGrid, this);
        }
    }

    _updateHealthPickups(dt) {
        const pickups = this.healthPool.active;
        for (let i = pickups.length - 1; i >= 0; i--) {
            const h = pickups[i];
            if (!h.active) {
                this.healthPool.release(h);
                continue;
            }
            h.update(dt, this.player);
        }
    }

    _render() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Always clear with the floor color
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, w, h);

        if (this.state === 'menu' || !this.player) {
            this._renderBackgroundGrid(ctx);
            return;
        }

        // Apply ultra beam screen shake
        const shake = (this.player && this.player.ultraBeam) ? this.player.ultraBeam.getShakeOffset() : { x: 0, y: 0 };

        ctx.save();
        ctx.translate(-this.camX + shake.x, -this.camY + shake.y);

        this._renderFloor(ctx);

        // Draw monoliths
        const monoliths = this.monolithPool.active;
        for (let i = 0; i < monoliths.length; i++) {
            if (monoliths[i].active) monoliths[i].draw(ctx);
        }

        // Draw treasure chests
        const treasures = this.treasurePool.active;
        for (let i = 0; i < treasures.length; i++) {
            if (treasures[i].active) treasures[i].draw(ctx);
        }

        // Draw health pickups
        const pickups = this.healthPool.active;
        for (let i = 0; i < pickups.length; i++) {
            if (pickups[i].active) pickups[i].draw(ctx);
        }

        // Draw gems
        const gems = this.gemPool.active;
        for (let i = 0; i < gems.length; i++) {
            if (gems[i].active) gems[i].draw(ctx);
        }

        // Draw enemies
        const enemies = this.enemyPool.active;
        for (let i = 0; i < enemies.length; i++) {
            if (enemies[i].active) enemies[i].draw(ctx);
        }

        // Draw projectiles
        const projectiles = this.projectilePool.active;
        for (let i = 0; i < projectiles.length; i++) {
            if (projectiles[i].active) projectiles[i].draw(ctx);
        }

        // Draw particles
        const particles = this.particlePool.active;
        for (let i = 0; i < particles.length; i++) {
            if (particles[i].active) particles[i].draw(ctx);
        }

        // Draw shadow clones
        const clones = this.shadowClonePool.active;
        for (let i = 0; i < clones.length; i++) {
            if (clones[i].active) clones[i].draw(ctx);
        }

        // Draw player
        this.player.draw(ctx);

        // Draw ultra beam (on top of everything)
        if (this.player && this.player.ultraBeam && this.player.ultraBeam.active) {
            this.player.ultraBeam.draw(ctx);
        }

        ctx.restore();
        this._renderVignette(ctx);
    }

    _renderBackgroundGrid(ctx) {
        const w = this.canvas.width;
        const h = this.canvas.height;
        ctx.strokeStyle = 'rgba(100, 100, 150, 0.1)';
        ctx.lineWidth = 1;
        const gridSize = 60;
        for (let x = 0; x < w; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = 0; y < h; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }
    }

    _renderFloor(ctx) {
        const gridSize = 80;
        const startX = Math.floor(this.camX / gridSize) * gridSize;
        const startY = Math.floor(this.camY / gridSize) * gridSize;
        const endX = Math.min(this.camX + this.canvas.width + gridSize, CONFIG.WORLD_WIDTH);
        const endY = Math.min(this.camY + this.canvas.height + gridSize, CONFIG.WORLD_HEIGHT);

        ctx.strokeStyle = 'rgba(80, 80, 120, 0.15)';
        ctx.lineWidth = 1;

        for (let x = startX; x <= endX; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, Math.max(0, this.camY));
            ctx.lineTo(x, Math.min(CONFIG.WORLD_HEIGHT, this.camY + this.canvas.height));
            ctx.stroke();
        }
        for (let y = startY; y <= endY; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(Math.max(0, this.camX), y);
            ctx.lineTo(Math.min(CONFIG.WORLD_WIDTH, this.camX + this.canvas.width), y);
            ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(255, 100, 100, 0.4)';
        ctx.lineWidth = 3;
        ctx.strokeRect(0, 0, CONFIG.WORLD_WIDTH, CONFIG.WORLD_HEIGHT);
    }

    _renderVignette(ctx) {
        const w = this.canvas.width;
        const h = this.canvas.height;
        const gradient = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.7);
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, 'rgba(0,0,0,0.4)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
    }
}

function _initGame() {
    if (window.__bulletHeavenStarted) return;
    window.__bulletHeavenStarted = true;
    try {
        window.game = new Game();
    } catch (err) {
        console.error('[BulletHeaven] Failed to start:', err);
    }
}

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', _initGame);
} else {
    // DOM already parsed - start immediately
    _initGame();
}
