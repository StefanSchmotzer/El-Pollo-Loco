/**
 * Handles all collision detection and resulting actions for the game world.
 */
class CollisionManager {
  /**
   * @param {World} world - Reference to the game world to access entities and state.
   */
  constructor(world) {
    this.world = world;
  }

  /**
   * Main entry point to run all collision checks.
   */
  checkAll() {
    this.checkEnemyCollisions();
    this.checkItemCollisions();
    this.checkProjectileCollisions();
  }

  /**
   * Checks collisions between the character and all enemies.
   */
  checkEnemyCollisions() {
    this.world.level.enemies.forEach((enemy) => {
      if (this.world.character.isColliding(enemy)) {
        if (enemy instanceof Boss) {
          this.handleBossCollision();
        } else {
          this.handleChickenCollision(enemy);
        }
      }
    });
  }

  /**
   * Checks for collisions with collectible items (bottles and coins).
   */
  checkItemCollisions() {
    this.checkCoinCollisions();
    this.checkPickBottle();
  }

  /**
   * Checks for collisions between thrown projectiles and enemies.
   */
  checkProjectileCollisions() {
    this.world.throwableObjects.forEach((bottle) => {
      this.world.level.enemies.forEach((enemy) => {
        if (bottle.isCollidingSwept(enemy) && !bottle.hasSplashed) this.handleBottleHit(bottle, enemy);
      });
    });
  }

  /**
   * Lets the bottle burst and damages the boss or kills a chicken.
   * A boss hit gives points only while the boss is still alive.
   * @param {ThrowableObject} bottle - The thrown bottle.
   * @param {MovableObject} enemy - The hit enemy.
   */
  handleBottleHit(bottle, enemy) {
    if (enemy instanceof Boss) {
      bottle.splash();
      if (!enemy.isDead()) this.world.addPoints(SCORE_POINTS.bossHit);
      enemy.hit();
      this.world.bossStatusBar.setPercentage(enemy.energy);
    } else if (!enemy.isDead) {
      bottle.splash();
      this.executeEnemyKill(enemy, false);
    }
  }

  /**
   * Handles character getting hit by the Boss.
   * @private
   */
  handleBossCollision() {
    if (!this.world.character.isHurt() && !this.world.character.isDead()) {
      this.world.character.hit();
      this.world.statusBar.setPercentage(this.world.character.energy);
    }
  }

  /**
   * Handles character jumping on or running into standard enemies.
   * @param {Chicken|Chickensmall} enemy
   * @private
   */
  handleChickenCollision(enemy) {
    if (enemy.isDead) return;
    let playerCharacter = this.world.character;
    if (this.isStomp(enemy)) {
      this.executeEnemyKill(enemy, true);
    } else if (!playerCharacter.isHurt() && !playerCharacter.isDead()) {
      playerCharacter.hit();
      this.world.statusBar.setPercentage(playerCharacter.energy);
    }
  }

  /**
   * A stomp only counts if the character is falling and was above the enemy
   * in the previous tick. Touching the enemy from the side does not kill it.
   * @param {Chicken|Chickensmall} enemy
   * @returns {boolean}
   */
  isStomp(enemy) {
    let playerCharacter = this.world.character;
    let enemyTop = enemy.y + enemy.offset.top;
    return playerCharacter.speedY < 0 && playerCharacter.previousBottom <= enemyTop + 10;
  }

  /**
   * Finalizes an enemy kill, plays sounds and removes it from the world.
   * @param {MovableObject} enemy 
   * @param {boolean} shouldJump - If true, the character bounces off.
   */
  executeEnemyKill(enemy, shouldJump) {
    enemy.isDead = true;
    this.world.garland?.addStocking();
    if (shouldJump) this.world.character.speedY = 12;
    this.rewardKill(enemy);
    addDelayedTask(enemy, () => this.removeEnemy(enemy), 500);
  }

  /**
   * Removes a killed enemy from the level and stops all of its tasks.
   * @param {MovableObject} enemy - The killed enemy.
   */
  removeEnemy(enemy) {
    let enemyIndex = this.world.level.enemies.indexOf(enemy);
    if (enemyIndex > -1) this.world.level.enemies.splice(enemyIndex, 1);
    removeTasksOfObject(enemy);
  }

  /**
   * Plays the kill sound and adds the points for the killed enemy.
   * @param {MovableObject} enemy - The killed enemy.
   */
  rewardKill(enemy) {
    if (enemy instanceof Chickensmall) {
      sounds.CHICK_DEAD.play();
      this.world.addPoints(SCORE_POINTS.chick);
    } else {
      sounds.DEAD.play();
      this.world.addPoints(SCORE_POINTS.chicken);
    }
  }

  /**
   * Collects every coin the character touches and keeps the others.
   */
  checkCoinCollisions() {
    this.world.level.coins = this.world.level.coins.filter((coin) => {
      if (!this.world.character.isColliding(coin)) return true;
      this.collectCoin(coin);
      return false;
    });
  }

  /**
   * Adds a coin to the character, plays the sound and updates score and status bar.
   * @param {Coins} coin - The collected coin.
   */
  collectCoin(coin) {
    removeTasksOfObject(coin);
    this.world.character.collectCoin();
    sounds.COIN.play();
    this.world.addPoints(SCORE_POINTS.coin);
    this.world.coinsStatusBar.setPercentage(this.world.character.coinsCount);
  }

  /**
   * Picks up every bottle the character touches, as long as there is room.
   */
  checkPickBottle() {
    this.world.level.bottles = this.world.level.bottles.filter((bottle) => {
      if (!this.canPickBottle(bottle)) return true;
      this.pickBottle();
      return false;
    });
  }

  /**
   * @param {Bottle} bottle - A bottle lying in the level.
   * @returns {boolean} True if the character touches it and can carry more.
   */
  canPickBottle(bottle) {
    return this.world.character.isColliding(bottle) && this.world.character.bottleCount < 100;
  }

  /**
   * Adds a bottle to the character, updates the status bar and plays the sound.
   */
  pickBottle() {
    this.world.character.collectBottle();
    this.world.bottleStatusBar.setPercentage(this.world.character.bottleCount);
    sounds.BOTTLE.play();
  }
}