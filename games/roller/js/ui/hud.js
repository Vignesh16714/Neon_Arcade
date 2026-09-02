// HUD controller - updates DOM elements, manages level-up and treasure modals
class HUD {
    constructor(game) {
        this.game = game;

        // Cache DOM elements
        this.hpBar = document.getElementById('hp-bar');
        this.hpText = document.getElementById('hp-text');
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
    }

    update(player, gameTime, currentBoss) {
        // HP bar
        const hpPct = Math.max(0, player.hp / player.maxHp * 100);
        this.hpBar.style.width = hpPct + '%';
        this.hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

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
            electric: '⚡'
        };
        const weaponColors = {
            starter_gun: '#ffdd00',
            orbiter: '#44ddff',
            missile: '#ffaa00',
            garlic: '#aaff66',
            electric: '#44ddff'
        };
        const weaponLabels = {
            starter_gun: 'GUN',
            orbiter: 'KATANA',
            missile: 'MISSILE',
            garlic: 'GARLIC',
            electric: 'LIGHTNING'
        };

        for (const name of weaponNames) {
            const w = player.weapons[name];
            const evo = w.evolved ? ' ★' : '';
            const maxed = w.level >= CONFIG.MAX_WEAPON_LEVEL ? ' MAX' : '';
            const label = weaponLabels[name] || name.toUpperCase();
            html += `<div class="weapon-slot">
                <span class="weapon-icon" style="color:${weaponColors[name]}">${weaponIcons[name]}</span>
                <span class="weapon-name" style="color:${weaponColors[name]}">${label}${evo}</span>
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
                <br>
                <button class="hub-btn" onclick="window.location.href='../../index.html'">← HUB</button>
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
        const available = CONFIG.UPGRADES.filter(u => {
            if (u.type === 'weapon') return !player.weapons[u.weapon];
            if (u.type === 'weapon_upgrade') return player.weapons[u.weapon] && player.weapons[u.weapon].level < CONFIG.MAX_WEAPON_LEVEL;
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

    _rollUpgrades(player) {
        const available = CONFIG.UPGRADES.filter(u => {
            if (u.type === 'weapon') return !player.weapons[u.weapon];
            if (u.type === 'weapon_upgrade') {
                // Starter gun is always available for upgrades
                if (u.weapon === 'starter_gun') return player.weapons.starter_gun && player.weapons.starter_gun.level < CONFIG.MAX_WEAPON_LEVEL;
                return player.weapons[u.weapon] && player.weapons[u.weapon].level < CONFIG.MAX_WEAPON_LEVEL;
            }
            if (u.type === 'evolution') {
                return player.weapons[u.weapon] &&
                    player.weapons[u.weapon].level >= 5 &&
                    !player.weapons[u.weapon].evolved;
            }
            return true;
        });

        const shuffled = available.sort(() => Math.random() - 0.5);
        return shuffled.slice(0, 3);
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
            }
            // Increment weapon level if applicable
            if (upgrade.weapon && player.weapons[upgrade.weapon]) {
                player.weapons[upgrade.weapon].level = Math.min(
                    player.weapons[upgrade.weapon].level + 1,
                    CONFIG.MAX_WEAPON_LEVEL
                );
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
}
