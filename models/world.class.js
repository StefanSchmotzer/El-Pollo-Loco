/**
 * Points for every scoring event and the time bonus settings.
 * @type {{coin: number, chick: number, chicken: number, bossHit: number, boss: number, timeBonus: number, secondPenalty: number}}
 */
const SCORE_POINTS = { coin: 10, chick: 15, chicken: 20, bossHit: 5, boss: 100, timeBonus: 500, secondPenalty: 2 };

/**
 * The World class represents the main game engine, handling rendering, 
 * collisions, and game state transitions.
 */
class World {
  /** @type {Character} */
  character = new Character();
  /** @type {Level} */
  level = level1;
  /** @type {HTMLCanvasElement} */
  canvas;
  /** @type {CanvasRenderingContext2D} */
  ctx;
  /** @type {Keys} */
  keyboard;
  /** @type {number} - Horizontal camera offset. */
  camera_x = 0;

  statusBar;
  bossStatusBar;
  bottleStatusBar;
  coinsStatusBar;
    
  /** @type {boolean} */
  bossFirstContact = false;
  /** @type {boolean} */
  scaredSoundPlayed = false;
  /** @type {boolean} */
  gameWon = false;
  
  /** @type {ThrowableObject[]} */
  throwableObjects = [];
  /** @type {number} - Timestamp of the last thrown bottle. */
  lastThrow = 0;
  /** @type {number} - ID of the current animation frame request. */
  frameId = 0;
  /** @type {number} - Points collected in the current game. */
  score = 0;
  /** @type {number} - Played time in milliseconds (pauses excluded). */
  playTime = 0;
  /** @type {number} - Timestamp of the last timer tick. */
  lastTimerTick = 0;
  /** @type {boolean} - True while the time bonus is counted after a win. */
  isCounting = false;
  /** @type {number} - Seconds left in the bonus count. */
  countSeconds = 0;
  /** @type {number} - Seconds at the start of the bonus count. */
  countStartSeconds = 0;
  /** @type {number} - Score before the time bonus is added. */
  countBaseScore = 0;
  /** @type {number} - Time bonus added during the count. */
  countBonus = 0;
  /** @type {number} - Timestamp of the last count step. */
  lastCountStep = 0;
  /** @type {number} - Timestamp when the end screen appeared, 0 if none. */
  endScreenStart = 0;
  /** @type {number} - Played seconds stored for the highscore. */
  finalSeconds = 0;
  /** @type {Snowfall|null} - Snow of the Christmas version, null in the normal game. */
  snowfall = null;
  /** @type {Garland|null} - Fairy lights of the Christmas version, null in the normal game. */
  garland = null;
  /** @type {Decoration[]} - Ground decoration of the Christmas version, empty in the normal game. */
  decorations = [];

  /**
   * Initializes the world, sets up the canvas context and starts the game loops.
   * @param {HTMLCanvasElement} canvas - The game canvas.
   * @param {Keys} keyboard - The input controller.
   */
  constructor(canvas, keyboard) {
    this.ctx = canvas.getContext("2d");
    this.canvas = canvas;
    this.keyboard = keyboard;
    /** @type {StatusBar} */
  this.statusBar = new StatusBar('health', 10, 0, 100);
  /** @type {BossStatusBar} */
  this.bossStatusBar = new StatusBar('boss', 690, 5, 100);
  /** @type {BottleStatusBar} */
  this.bottleStatusBar = new StatusBar('bottle', 10, 30, 0);
  /** @type {CoinsStatusBar} */
  this.coinsStatusBar = new StatusBar('coin', 10, 60, 0);
    this.collisionManager = new CollisionManager(this);
    this.draw();
    this.setWorld();
    this.run();
  }

  /**
   * Provides references of the world to entities for cross-communication.
   */
  setWorld() {
    this.character.world = this;
    this.level.enemies.forEach((enemy) => {
      enemy.world = this;
    });
  }

  /**
   * Main logic loop running at a fixed interval (approx. 60 FPS).
   */
  run() {
    addGameTask(this, () => {
      this.collisionManager.checkAll();
      this.checkThrowObject();
      this.checkMeetBoss();
      this.checkGameOver();
      this.removeFinishedBottles();
    }, 15);
  }

  /**
   * Removes bottles whose splash animation has ended.
   */
  removeFinishedBottles() {
    this.throwableObjects = this.throwableObjects.filter((bottle) => !bottle.isFinished);
  }

  /**
   * Starts animations for the character, enemies, coins, and clouds.
   */
  startGame() {
    this.character.start();
    this.level.enemies.forEach((enemy) => enemy.animate());
    this.level.coins.forEach((coin) => coin.animate());
    this.level.clouds.forEach((cloud) => cloud.animate());
    this.startPlayTimer();
    if (christmasMode) this.startChristmasVersion();
  }

  /**
   * Starts the Christmas version: winter backgrounds and snowfall.
   */
  startChristmasVersion() {
    applyWinterBackgrounds(this.level.backgrounds);
    this.snowfall = new Snowfall(this);
    this.snowfall.start();
    this.garland = new Garland(this.canvas.width, STOCKING_IMAGE);
    this.garland.start();
    putOnChristmasHats(this);
    turnCoinsIntoSnowflakes(this.level.coins);
    this.decorations = createDecorations();
  }

  /**
   * Starts counting the played time. Paused time is not counted,
   * because the engine skips all tasks while the game is paused.
   */
  startPlayTimer() {
    this.lastTimerTick = performance.now();
    addGameTask(this, () => this.updatePlayTime(), 100);
  }

  /**
   * Adds the time since the last tick. The cap ignores the gap after a pause.
   */
  updatePlayTime() {
    let currentTime = performance.now();
    this.playTime += Math.min(currentTime - this.lastTimerTick, 200);
    this.lastTimerTick = currentTime;
  }

  /**
   * Adds points to the current score.
   * @param {number} points - Points to add.
   */
  addPoints(points) {
    this.score += points;
  }

  /**
   * 500 points at 0 seconds, minus 2 points per second, never below 0.
   * @returns {number} The time bonus.
   */
  getTimeBonus() {
    let playedSeconds = Math.floor(this.playTime / 1000);
    return Math.max(0, SCORE_POINTS.timeBonus - playedSeconds * SCORE_POINTS.secondPenalty);
  }

  /**
   * Starts the bonus count: the played time runs down to 0 while the time bonus is added.
   */
  startBonusCount() {
    this.addPoints(SCORE_POINTS.boss);
    this.countBonus = this.getTimeBonus();
    this.countBaseScore = this.score;
    this.countSeconds = Math.floor(this.playTime / 1000);
    this.countStartSeconds = this.countSeconds;
    this.finalSeconds = this.countSeconds;
    this.isCounting = true;
  }

  /**
   * Runs one count step every 30 ms. Called by the draw loop,
   * because the game tasks are stopped after the win.
   */
  updateBonusCount() {
    if (!this.isCounting || performance.now() - this.lastCountStep < 30) return;
    this.lastCountStep = performance.now();
    if (this.countSeconds <= 0) return this.finishBonusCount();
    this.countSeconds--;
    this.playTime = this.countSeconds * 1000;
    let countProgress = 1 - this.countSeconds / this.countStartSeconds;
    this.score = this.countBaseScore + Math.round(this.countBonus * countProgress);
    sounds.COUNT_TICK.playTick();
  }

  /**
   * Ends the count with the exact final score and shows the win screen.
   */
  finishBonusCount() {
    this.isCounting = false;
    this.score = this.countBaseScore + this.countBonus;
    sounds.COIN.playFromStart();
    this.showEndScreen('winScreen');
  }

  /**
   * Shows the win or lose picture; the highscore follows after 2 seconds.
   * @param {string} screenId - Id of the end screen to show.
   */
  showEndScreen(screenId) {
    document.getElementById(screenId).classList.remove('d-none');
    this.endScreenStart = performance.now();
  }

  /**
   * Opens the highscore 2 seconds after the end screen appeared. Called by the draw loop,
   * so it stops automatically when the player leaves the game.
   */
  updateEndScreen() {
    if (!this.endScreenStart || performance.now() - this.endScreenStart < 2000) return;
    this.endScreenStart = 0;
    openHighscore(this.score, this.finalSeconds);
  }

  /**
   * Checks if the throw key is pressed and validates timing/bottle count.
   */
  checkThrowObject() {
    let currentTime = new Date().getTime();
    let timeSinceLastThrow = currentTime - this.lastThrow;

    if (this.keyboard.THROW_ONCE) {
      if (timeSinceLastThrow > 1000) {
        if (this.character.bottleCount > 0 && !this.character.isDead()) {
          this.executeThrow(currentTime);
        }
      }
      this.keyboard.THROW_ONCE = false;
    }
  }

  /**
   * Creates a ThrowableObject and updates the character's inventory.
   * @param {number} currentTime - Timestamp of the throw action.
   */
  executeThrow(currentTime) {
    let offsetX = this.character.otherDirection ? -10 : 75;
    let bottle = new ThrowableObject(
      this.character.x + offsetX, 
      this.character.y + 100, 
      this.character.otherDirection
    );
    this.throwableObjects.push(bottle);
    this.character.throwBottle();
    this.bottleStatusBar.setPercentage(this.character.bottleCount);
    this.lastThrow = currentTime;
  }

  /**
   * Main rendering loop. Handles layers in correct drawing order.
   */
  draw() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.updateBonusCount();
    this.updateEndScreen();

    this.drawBackgroundLayers();
    this.drawWorldObjects();
    this.garland?.draw(this.ctx);
    this.drawStatusBars();
    this.drawCharacterLayer();
    this.snowfall?.drawFlakes(this.ctx);

    this.frameId = requestAnimationFrame(() => this.draw());
  }

  /**
   * Stops the drawing loop of this world.
   */
  stopDrawing() {
    cancelAnimationFrame(this.frameId);
  }

  /**
   * Draws parallax backgrounds and clouds.
   */
  drawBackgroundLayers() {
    this.level.backgrounds.forEach((bg) => this.drawWithModifier(bg, bg.speedModifier));
    this.level.clouds.forEach((cloud) => this.drawWithModifier(cloud, cloud.speedModifier || 0.5));
  }

  /**
   * Draws all entities that move with the camera (Enemies, Coins, Bottles).
   */
  drawWorldObjects() {
    this.ctx.translate(this.camera_x, 0);
    this.addObjectsToMap(this.decorations);
    this.snowfall?.drawGround(this.ctx);
    this.addObjectsToMap(this.level.coins);
    this.addObjectsToMap(this.level.bottles);
    this.addObjectsToMap(this.level.enemies);
    this.addObjectsToMap(this.throwableObjects);
    this.ctx.translate(-this.camera_x, 0);
  }

  /**
   * Draws fixed UI elements (status bars, score and time).
   */
  drawStatusBars() {
    this.addToMap(this.statusBar);
    this.addToMap(this.bottleStatusBar);
    this.addToMap(this.coinsStatusBar);
    if (this.bossFirstContact) {
      this.addToMap(this.bossStatusBar);
    }
    this.drawScoreDisplay();
  }

  /**
   * Draws score and time at the top, or the result panel while the bonus is counted.
   */
  drawScoreDisplay() {
    this.ctx.save();
    this.ctx.globalAlpha = 1;
    this.ctx.textAlign = 'center';
    this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    this.ctx.lineWidth = 4;
    if (this.isCounting) this.drawResultPanel();
    else if (!gamePaused) this.drawTopValues();
    this.ctx.restore();
  }

  /**
   * Draws the score between health bar and menu button, the time on the other side.
   */
  drawTopValues() {
    this.ctx.font = '28px eastwood, Arial, sans-serif';
    this.ctx.fillStyle = 'white';
    this.drawOutlinedText(`${this.score}`, 290, 38);
    this.drawOutlinedText(this.formatPlayTime(), 565, 38);
  }

  /**
   * Draws the counting result in the middle of the screen.
   */
  drawResultPanel() {
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.ctx.beginPath();
    this.ctx.roundRect(277, 150, 300, 150, 16);
    this.ctx.fill();
    this.ctx.fillStyle = 'white';
    this.ctx.font = '28px eastwood, Arial, sans-serif';
    this.drawOutlinedText(this.formatPlayTime(), 427, 205);
    this.ctx.font = '52px eastwood, Arial, sans-serif';
    this.drawOutlinedText(`${this.score}`, 427, 270);
  }

  /**
   * Draws a text with a dark outline so it stays readable on every background.
   * @param {string} displayText - Text to draw.
   * @param {number} positionX - Left position on the canvas.
   * @param {number} positionY - Baseline position on the canvas.
   */
  drawOutlinedText(displayText, positionX, positionY) {
    this.ctx.strokeText(displayText, positionX, positionY);
    this.ctx.fillText(displayText, positionX, positionY);
  }

  /**
   * Formats the played time as minutes:seconds, e.g. 1:05.
   * @returns {string} The formatted time.
   */
  formatPlayTime() {
    let playedSeconds = Math.floor(this.playTime / 1000);
    let secondsPart = String(playedSeconds % 60).padStart(2, '0');
    return `${Math.floor(playedSeconds / 60)}:${secondsPart}`;
  }

  /**
   * Draws the character, affected by camera movement.
   */
  drawCharacterLayer() {
    this.ctx.translate(this.camera_x, 0);
    this.addToMap(this.character);
    this.ctx.translate(-this.camera_x, 0);
  }

  /**
   * Helper to draw objects with a specific speed modifier for parallax effects.
   * @param {DrawableObject} obj 
   * @param {number} modifier 
   */
  drawWithModifier(obj, modifier) {
    if (!this.isOnScreen(obj, this.camera_x * modifier)) return;
    this.ctx.translate(this.camera_x * modifier, 0);
    this.addToMap(obj);
    this.ctx.translate(-this.camera_x * modifier, 0);
  }

  /**
   * Helper function to add multiple objects to the map.
   * @param {DrawableObject[]} objects 
   */
  addObjectsToMap(objects) {
    objects.forEach((object) => {
      if (this.isOnScreen(object, this.camera_x)) this.addToMap(object);
    });
  }

  /**
   * Checks if an object is at least partly inside the visible canvas.
   * @param {DrawableObject} object - Object to check.
   * @param {number} offsetX - Horizontal camera offset used for this object.
   * @returns {boolean}
   */
  isOnScreen(object, offsetX) {
    let screenX = object.x + offsetX;
    return screenX + object.width > 0 && screenX < this.canvas.width;
  }

  /**
   * Handles individual object drawing, including image flipping for direction.
   * @param {MovableObject} mo 
   */
  addToMap(mo) {
    if (mo.otherDirection) {
      this.flipImage(mo);
    }
    mo.draw(this.ctx);
    if (mo.christmasHat) drawChristmasHat(this.ctx, mo);
    if (mo.otherDirection) {
      this.flipImageBack(mo);
    }
  }

  /**
   * Mirrors the context for objects facing left.
   * @param {MovableObject} mo 
   */
  flipImage(mo) {
    this.ctx.save();
    this.ctx.translate(mo.width, 0);
    mo.x = mo.x * -1;
    this.ctx.scale(-1, 1);
  }

  /**
   * Restores the context after drawing a mirrored object.
   * @param {MovableObject} mo 
   */
  flipImageBack(mo) {
    mo.x = mo.x * -1;
    this.ctx.restore();
  }

  /**
   * Monitors distance between character and boss to trigger the fight.
   */
  checkMeetBoss() {
    if (gamePaused) return;
    let boss = this.level.enemies.find((e) => e instanceof Boss);
    if (boss) {
      let distance = boss.x - this.character.x;
      if (distance < 720) {
        this.triggerBossFight();
      }
    }
  }

  /**
   * Transitions from level music to boss music.
   */
  triggerBossFight() {
    if (!this.scaredSoundPlayed) {
      this.scaredSoundPlayed = true;
      sounds.SCARED_BOSS.play();
    }
    if (!this.bossFirstContact) {
      this.bossFirstContact = true;
      sounds.MUSIC.stop();
      if (music) {
        sounds.BOSS_MUSIC.play();
      }
    }
  }

  /**
   * Checks if victory or defeat conditions are met.
   */
  checkGameOver() {
    let boss = this.level.enemies.find((e) => e instanceof Boss);
    if (boss && boss.y > 200 && !this.gameWon) {
      this.executeWinSequence();
    }
    if (this.character.energy <= 0 && this.character.y > 350 && !this.gameWon) {
      this.executeLoseSequence();
    }
  }

  /**
   * Halts the game and shows the win screen.
   */
  executeWinSequence() {
    this.gameWon = true;
    gamePaused = true;
    stopSounds();
    this.level.enemies.forEach(enemy => {
      enemy.speed = 0; 
    });
    if (sounds.WIN) sounds.WIN.play();
    this.startBonusCount();
  }

  /**
   * Halts the game and shows the lose screen.
   */
  executeLoseSequence() {
    if (gamePaused) return; 
    this.gameWon = false; 
    gamePaused = true;
    stopSounds();
    if (sounds.LOSE) sounds.LOSE.play();
    this.finalSeconds = Math.floor(this.playTime / 1000);
    this.showEndScreen('loseScreen');
  }
}

/**
 * Global helper function to stop all ongoing environmental sounds.
 */
function stopSounds() {
  if (sounds) {
    sounds.BOSS_MUSIC.stop();
    sounds.MUSIC.stop();
    sounds.SCARED_BOSS.stop();
    sounds.WALK.stop();
  }
}