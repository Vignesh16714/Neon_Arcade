// HUD controller - updates DOM elements, manages level-up and treasure modals
class HUD {
    constructor(game) {
        this.game = game;

        // Cache DOM elements
        this.hpBar = document.getElementById('hp-bar');
        this.hpText = document.getElementById('hp-text');
        this.shieldBar = document.getElementById('shield-bar');
        this.shieldBarContainer = document.getElementById('shield-bar-container');
        this.shieldText = document.getElementById('shield-text');
        this.xpBar = document.getElementById('xp-bar');
        this.xpText = document.getElementById('xp-text');
        this.levelText = document.getElementById('level-text');
        this.timerEl = document.getElementById('timer');
        this.killCountEl = document.getElementById('kill-count');
        this.weaponsContainer = document.getElementById('weapons-container');
        this.dashCooldownBar = document.getElementById('dash-cooldown-bar');

        // Boss HP bar
        this.bossHpContainer = document.getElementById('boss-hp-container');
        this.bossHpBar = document.getElementById('boss-hp-bar');
        this.bossName = document.getElementById('boss-name');

        // Level-up modal
        this.levelUpModal = document.getElementById('level-up-modal');
        this.newLevelText = document.getElementById('new-level-text');
        this.upgradeOptions = document.getElementById('upgrade-options');

        // Treasure modal
        this.treasureModal = document.getElementById('treasure-modal');
        this.treasureContent = document.getElementById('treasure-content');

        // Game over modal
        this.gameOverModal = document.getElementById('game-over-modal');
        this.finalStats = document.getElementById('final-stats');

        // Victory modal
        this.victoryModal = document.getElementById('victory-modal');
        this.victoryStats = document.getElementById('victory-stats');

        // Start modal
        this.startModal = document.getElementById('start-modal');
        document.getElementById('start-btn').addEventListener('click', () => {
            this.startModal.classList.add('hidden');
            this.game.start();
        });

        document.getElementById('restart-btn').addEventListener('click', () => {
            this.gameOverModal.classList.add('hidden');
            this.game.restart();
        });

        const victoryRestart = document.getElementById('victory-restart-btn');
        if (victoryRestart) {
            victoryRestart.addEventListener('click', () => {
                this.victoryModal.classList.add('hidden');
                this.game.restart();
            });
        }
    }

    update(player, gameTime, currentBoss) {
        // HP bar
        const hpPct = Math.max(0, player.hp / player.maxHp * 100);
        this.hpBar.style.width = hpPct + '%';
        this.hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

        // Shield bar
        if (player.shieldMaxHp > 0 && player.shieldActive) {
            this.shieldBarContainer.classList.remove('hidden');
            const sPct = Math.max(0, player.shieldHp / player.shieldMaxHp * 100);
            this.shieldBar.style.width = sPct + '%';
            this.shieldText.textContent = `Shield: ${Math.ceil(player.shieldHp)} / ${player.shieldMaxHp}`;
        } else {
            this.shieldBarContainer.classList.add('hidden');
        }

        // XP bar
        const xpPct = player.xp / player.xpToNext * 100;
        this.xpBar.style.width = xpPct + '%';
        this.xpText.textContent = `XP: ${Math.floor(player.xp)} / ${player.xpToNext}`;

        // Level
        this.levelText.textContent = `Level ${player.level}`;

        // Timer
        const mins = Math.floor(gameTime / 60);
        const secs = Math.floor(gameTime % 60);
        this.timerEl.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

        // Kills
        this.killCountEl.textContent = `Kills: ${player.kills}`;

        // Gold
        const goldDisplay = document.getElementById('gold-display');
        if (goldDisplay) goldDisplay.textContent = `Gold: ${player.gold}`;

        // Dash cooldown
        const dashPct = Math.max(0, 1 - player.dashCooldown / CONFIG.PLAYER.DASH_COOLDOWN) * 100;
        this.dashCooldownBar.style.background = dashPct >= 100
            ? '#4488ff'
            : `linear-gradient(90deg, #4488ff ${dashPct}%, rgba(0,0,0,0.6) ${dashPct}%)`;

        // Boss HP bar
        if (currentBoss && currentBoss.active) {
            this.bossHpContainer.classList.remove('hidden');
            const bossPct = Math.max(0, currentBoss.hp / currentBoss.maxHp * 100);
            this.bossHpBar.style.width = bossPct + '%';
            this.bossName.textContent = `BOSS Lv.${currentBoss.bossIndex + 1}`;
        } else {
            this.bossHpContainer.classList.add('hidden');
        }

        // Shadow Clone indicator
        const cloneCount = this.game.shadowClonePool.getActiveCount();
        let cloneIndicator = document.getElementById('clone-indicator');
        if (cloneIndicator) {
            if (cloneCount > 0) {
                cloneIndicator.classList.remove('hidden');
                cloneIndicator.textContent = `👤 Shadow Clone x${cloneCount}`;
            } else {
                cloneIndicator.classList.add('hidden');
            }
        }

        // Weapon display
        this._updateWeaponDisplay(player);
    }

    _updateWeaponDisplay(player) {
        const weaponNames = Object.keys(player.weapons);
        let html = '';
        const weaponIcons = {
            starter_gun: '🔫',
            orbiter: '⚔️',
            missile: '🚀',
            garlic: '🧄',
            electric: '⚡',
            boomerang_axe: '🪓',
            ultra_beam: '🔆',
            electric_orbs: '⚡',
            shield: '🛡️'
        };
        const weaponColors = {
            starter_gun: '#ffdd00',
            orbiter: '#44ddff',
            missile: '#ffaa00',
            garlic: '#aaff66',
            electric: '#44ddff',
            boomerang_axe: '#ddeeff',
            ultra_beam: '#80f0ff',
            electric_orbs: '#a855f7',
            shield: '#88ccff'
        };
        const weaponLabels = {
            starter_gun: 'GUN',
            orbiter: 'KATANA',
            missile: 'MISSILE',
            garlic: 'GARLIC',
            electric: 'LIGHTNING',
            boomerang_axe: 'AXE',
            ultra_beam: 'ULTRA BEAM',
            electric_orbs: 'ELECTRIC ORBS',
            shield: 'SHIELD'
        };

        for (const name of weaponNames) {
            const w = player.weapons[name];
            if (!w) continue;
            const evo = w.evolved ? ' ★' : '';
            const maxed = w.level >= CONFIG.MAX_WEAPON_LEVEL ? ' MAX' : '';
            const label = weaponLabels[name] || (name ? name.toUpperCase() : 'UNKNOWN');
            const icon = weaponIcons[name] || '❔';
            const color = weaponColors[name] || '#ffffff';
            html += `<div class="weapon-slot">
                <span class="weapon-icon" style="color:${color}">${icon}</span>
                <span class="weapon-name" style="color:${color}">${label}${evo}</span>
                <span class="weapon-level">Lv.${w.level}${maxed}</span>
            </div>`;
        }
        this.weaponsContainer.innerHTML = html;
    }

    showPause(player) {
        if (!this.pauseModal) {
            this.pauseModal = document.createElement('div');
            this.pauseModal.id = 'pause-modal';
            this.pauseModal.className = 'modal-overlay';
            document.getElementById('game-container').appendChild(this.pauseModal);
        }
        const weaponList = Object.entries(player.weapons).map(([name, w]) => {
            const labels = { starter_gun: 'Starter Gun', orbiter: 'Katana', missile: 'Missile', garlic: 'Garlic', electric: 'Lightning' };
            return `${labels[name] || name}: Lv.${w.level}`;
        }).join(', ');

        this.pauseModal.innerHTML = `
            <div class="pause-content">
                <h2>PAUSED</h2>
                <div class="pause-stats">
                    <div class="stat-row">Speed: ${player.speed.toFixed(1)}</div>
                    <div class="stat-row">Level: ${player.level}</div>
                    <div class="stat-row">Weapons: ${weaponList}</div>
                </div>
                <button id="resume-btn">RESUME</button>
                <button id="quit-btn">QUIT</button>
            </div>
        `;
        this.pauseModal.classList.remove('hidden');

        document.getElementById('resume-btn').onclick = () => {
            this.hidePause();
            this.game.resume();
        };
        document.getElementById('quit-btn').onclick = () => {
            this.hidePause();
            this.gameOverModal.classList.remove('hidden');
        };
    }

    hidePause() {
        if (this.pauseModal) this.pauseModal.classList.add('hidden');
    }

    showLevelUp(player) {
        const upgrades = this._rollUpgrades(player);
        this.newLevelText.textContent = `Level ${player.level} - Choose an upgrade:`;
        this.upgradeOptions.innerHTML = '';
        const gameTime = player.game ? player.game.gameTime : 0;
        const minutes = Math.floor(gameTime / 60);
        const seconds = Math.floor(gameTime % 60);
        const timeStr = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

        for (const upgrade of upgrades) {
            const card = document.createElement('div');
            card.className = `upgrade-card upgrade-type-${upgrade.type}`;
            card.innerHTML = `
                <div class="upgrade-icon">${upgrade.icon}</div>
                <div class="upgrade-name">${upgrade.name}</div>
                <div class="upgrade-desc">${upgrade.desc}</div>
            `;
            card.addEventListener('click', () => {
                this._applyUpgrade(player, upgrade);
                this.levelUpModal.classList.add('hidden');
                this.game.resume();
            });
            this.upgradeOptions.appendChild(card);
        }

        this.levelUpModal.classList.remove('hidden');
    }

    showTreasure(player, gold, upgradeCount) {
        this.treasureContent.innerHTML = `
            <h2>Treasure Chest!</h2>
            <div class="treasure-rewards">
                <div class="reward-item"><span class="reward-icon">💰</span> +${gold} Gold</div>
                <div class="reward-item"><span class="reward-icon">✨</span> +${CONFIG.TREASURE.XP_REWARD} XP</div>
                <div class="reward-item"><span class="reward-icon">📦</span> ${upgradeCount} Random Upgrades!</div>
            </div>
            <div id="treasure-upgrade-list"></div>
        `;
        this.treasureModal.classList.remove('hidden');

        // Auto-apply random upgrades after a short delay
        const upgradeList = document.getElementById('treasure-upgrade-list');
        const gameTime = player.game ? player.game.gameTime : 0;
        const available = CONFIG.UPGRADES.filter(u => {
            if (u.type === 'weapon') {
                if (player.weapons[u.weapon]) return false;
                // Gate Ultra Beam to minute 6:00
                if (u.weapon === 'ultra_beam' && gameTime < CONFIG.ULTRA_BEAM.UNLOCK_TIME) return false;
                return true;
            }
            if (u.type === 'weapon_upgrade') {
                const cap = this._getWeaponCap(u.weapon);
                return player.weapons[u.weapon] && player.weapons[u.weapon].level < cap;
            }
            if (u.type === 'evolution') {
                return player.weapons[u.weapon] && player.weapons[u.weapon].level >= 5 && !player.weapons[u.weapon].evolved;
            }
            return true;
        });

        const shuffled = available.sort(() => Math.random() - 0.5);
        const chosen = shuffled.slice(0, upgradeCount);

        let upgradesHtml = '<div class="treasure-upgrades">';
        for (const u of chosen) {
            upgradesHtml += `<span class="treasure-upgrade-item">${u.icon} ${u.name}</span>`;
            this._applyUpgrade(player, u);
        }
        upgradesHtml += '</div>';
        upgradesHtml += '<button id="treasure-continue-btn">Continue</button>';
        upgradeList.innerHTML = upgradesHtml;

        document.getElementById('treasure-continue-btn').addEventListener('click', () => {
            this.treasureModal.classList.add('hidden');
            this.game.resume();
        });
    }

    _getWeaponCap(weapon) {
        if (weapon === 'ultra_beam') return CONFIG.ULTRA_BEAM.MAX_LEVEL;
        if (weapon === 'electric_orbs') return CONFIG.ELECTRIC_ORBS.MAX_LEVEL;
        return CONFIG.MAX_WEAPON_LEVEL;
    }

    _rollUpgrades(player) {
        const gameTime = player.game ? player.game.gameTime : 0;
        const isEarly = gameTime < CONFIG.ESCALATION.START_TIME; // first 6 minutes

        // Build available pool with weight-driven probability
        const allAvailable = [];
        for (const u of CONFIG.UPGRADES) {
            if (u.type === 'weapon') {
                if (player.weapons[u.weapon]) continue;
                if (u.weapon === 'ultra_beam' && gameTime < CONFIG.DRAFT_WEIGHTS.ULTRA_BEAM_LOCK) continue;
                let weight = 1.0;
                // Katana orbiter is a priority drop early game
                if (u.weapon === 'orbiter' && isEarly) weight *= CONFIG.DRAFT_WEIGHTS.EARLY_KATANA_BOOST;
                // Boomerang Axe also valuable early
                if (u.weapon === 'boomerang_axe' && isEarly) weight *= 1.5;
                // Duplicate of starter gun (extra weapon drops) weighted down slightly
                if (u.weapon === 'starter_gun') weight *= 0.4;
                for (let k = 0; k < Math.ceil(weight * 4); k++) {
                    allAvailable.push(u);
                }
            } else if (u.type === 'weapon_upgrade') {
                const cap = this._getWeaponCap(u.weapon);
                if (u.weapon === 'starter_gun') {
                    if (!player.weapons.starter_gun || player.weapons.starter_gun.level >= cap) continue;
                } else {
                    if (!player.weapons[u.weapon] || player.weapons[u.weapon].level >= cap) continue;
                }
                let weight = 1.0;
                // Boost starter gun and katana upgrades early
                if (u.weapon === 'starter_gun' && isEarly) weight *= CONFIG.DRAFT_WEIGHTS.STARTER_GUN_BOOST;
                if (u.weapon === 'orbiter' && isEarly) weight *= 1.4;
                if (u.weapon === 'boomerang_axe' && isEarly) weight *= 1.3;
                // Reduce less-useful upgrades early to keep draft diverse
                if (u.weapon === 'garlic' && isEarly) weight *= 0.6;
                for (let k = 0; k < Math.ceil(weight * 4); k++) {
                    allAvailable.push(u);
                }
            } else if (u.type === 'evolution') {
                if (!player.weapons[u.weapon] || player.weapons[u.weapon].level < 5 || player.weapons[u.weapon].evolved) continue;
                allAvailable.push(u);
            } else if (u.type === 'shield') {
                // Always offer at least one shield option so player has protection
                const shieldLevel = player.weapons.shield ? player.weapons.shield.level : 0;
                if (shieldLevel >= 5) continue; // cap shield at 5 levels
                let weight = isEarly ? 1.0 : 0.7;
                for (let k = 0; k < Math.ceil(weight * 4); k++) {
                    allAvailable.push(u);
                }
            } else {
                // passive: max_hp, speed, regen, armor, etc.
                allAvailable.push(u);
            }
        }

        // Pick 3 unique upgrades
        const picked = [];
        const seen = new Set();
        const pool = allAvailable.slice();
        // Fisher-Yates partial shuffle
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
        }
        for (const upgrade of pool) {
            if (picked.length >= 3) break;
            if (seen.has(upgrade.id)) continue;
            seen.add(upgrade.id);
            picked.push(upgrade);
        }
        return picked;
    }

    _applyUpgrade(player, upgrade) {
        if (upgrade.type === 'passive') {
            if (upgrade.stat === 'maxHp') {
                player.maxHp += upgrade.value;
                player.hp += upgrade.value;
            } else if (upgrade.stat === 'speed') {
                player.speed *= (1 + upgrade.value);
            } else if (upgrade.stat === 'pickupRadius') {
                player.pickupRadius += upgrade.value;
            } else if (upgrade.stat === 'regen') {
                player.regen += upgrade.value;
            } else if (upgrade.stat === 'armor') {
                player.armor += upgrade.value;
            }
        } else if (upgrade.type === 'weapon') {
            player.addWeapon(upgrade.weapon);
        } else if (upgrade.type === 'shield') {
            player.addShield();
        } else if (upgrade.type === 'weapon_upgrade') {
            if (upgrade.stat === 'orbiterSpeed') {
                player.orbiterSpeed += upgrade.value;
            } else if (upgrade.stat === 'orbiterCount') {
                player.orbiterCount += upgrade.value;
            } else if (upgrade.stat === 'missileRate') {
                player.missileRate = Math.max(0.2, player.missileRate + upgrade.value);
            } else if (upgrade.stat === 'missileDamage') {
                player.missileDamage += upgrade.value;
            } else if (upgrade.stat === 'garlicDamage') {
                player.garlicAura.damage += upgrade.value;
            } else if (upgrade.stat === 'garlicRadius') {
                player.garlicAura.radius += upgrade.value;
            } else if (upgrade.stat === 'electricChainRange') {
                player.electricChainRange += upgrade.value;
            } else if (upgrade.stat === 'electricDamage') {
                player.electricDamage += upgrade.value;
            } else if (upgrade.stat === 'gunDamage') {
                player.stDamage += upgrade.value;
            } else if (upgrade.stat === 'gunFireRate') {
                player.stFireRate += upgrade.value;
            } else if (upgrade.stat === 'gunSpread') {
                player.stSpread = Math.min(CONFIG.STARTER_GUN.MAX_SPREAD, player.stSpread + upgrade.value);
            } else if (upgrade.stat === 'gunPierce') {
                player.stPierce += upgrade.value;
            } else if (upgrade.stat === 'axeCount') {
                player.axeCount = Math.min(CONFIG.BOOMERANG_AXE.MAX_COUNT, player.axeCount + upgrade.value);
            } else if (upgrade.stat === 'axeDamage') {
                player.axeDamage += upgrade.value;
            } else if (upgrade.stat === 'beamWidth') {
                player.ultraBeam.beamWidth += CONFIG.ULTRA_BEAM.BEAM_WIDTH_PER_LEVEL;
            } else if (upgrade.stat === 'beamDamage') {
                player.ultraBeam.damagePerTick += CONFIG.ULTRA_BEAM.DAMAGE_PER_TICK_PER_LEVEL;
                player.ultraBeam.maxCooldown = Math.max(2, player.ultraBeam.maxCooldown - CONFIG.ULTRA_BEAM.COOLDOWN_REDUCTION_PER_LEVEL);
                const tps = CONFIG.ULTRA_BEAM.TICKS_PER_SECOND_BASE +
                    (player.ultraBeam.level - 1) * CONFIG.ULTRA_BEAM.TICKS_PER_SECOND_PER_LEVEL +
                    upgrade.value;
                player.ultraBeam.tickInterval = 1 / tps;
            }
            // Increment weapon level (respects per-weapon cap)
            if (upgrade.weapon && player.weapons[upgrade.weapon]) {
                const cap = this._getWeaponCap(upgrade.weapon);
                player.weapons[upgrade.weapon].level = Math.min(
                    player.weapons[upgrade.weapon].level + 1,
                    cap
                );
                if (upgrade.weapon === 'boomerang_axe') {
                    player.axeCount = boomerangAxeCount(player.weapons.boomerang_axe.level);
                }
                if (upgrade.weapon === 'ultra_beam') {
                    player.ultraBeam.setLevel(player.weapons.ultra_beam.level);
                }
            }
        } else if (upgrade.type === 'evolution') {
            player.weapons[upgrade.weapon].evolved = true;
        }
    }

    showGameOver(player, gameTime) {
        const mins = Math.floor(gameTime / 60);
        const secs = Math.floor(gameTime % 60);
        this.finalStats.innerHTML = `
            Survived: ${mins}m ${secs}s<br>
            Level: ${player.level}<br>
            Kills: ${player.kills}<br>
            Gold: ${player.gold}<br>
            Bosses Defeated: ${player.game.bossesSpawned - (player.game.currentBoss ? 1 : 0)}
        `;
        this.gameOverModal.classList.remove('hidden');
    }

    showVictory(player, gameTime) {
        const mins = Math.floor(gameTime / 60);
        const secs = Math.floor(gameTime % 60);
        // Build weapon list
        const weaponList = Object.keys(player.weapons).map(w => {
            const lvl = player.weapons[w].level;
            const cap = this._getWeaponCap(w);
            const names = {
                starter_gun: 'Starter Gun',
                orbiter: 'Katana Orbiter',
                missile: 'Magic Missile',
                garlic: 'Garlic Aura',
                electric: 'Electric Shock',
                boomerang_axe: 'Boomerang Axe',
                ultra_beam: 'Ultra Beam',
                electric_orbs: 'Electric Orbs',
                shield: 'Durable Shield'
            };
            return `${names[w] || w}: Lv ${lvl}${lvl >= cap ? ' (MAX)' : ''}`;
        }).join('<br>');

        this.victoryStats.innerHTML = `
            <div class="victory-row"><span>Final Time:</span> <strong>${String(mins).padStart(2,'0')}:${String(secs).padStart(2,'0')}</strong></div>
            <div class="victory-row"><span>Total Kills:</span> <strong>${player.kills}</strong></div>
            <div class="victory-row"><span>Gold Earned:</span> <strong>${player.gold}</strong></div>
            <div class="victory-row"><span>Player Level:</span> <strong>Lv ${player.level}</strong></div>
            <div class="victory-row"><span>Bosses Defeated:</span> <strong>6 / 6</strong></div>
            <div class="victory-section-title">Final Weapon Build</div>
            <div class="victory-build">${weaponList}</div>
        `;
        this.victoryModal.classList.remove('hidden');
    }
}
