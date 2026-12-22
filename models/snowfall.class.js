/**
 * Falling snow and the snow layer that grows on the ground (Christmas version).
 */
class Snowfall {
  /** @type {number} Number of falling flakes */
  flakeCount = 80;
  /** @type {number} Canvas y of the desert ground surface */
  groundY = 410;
  /** @type {number} Width of one snow column in pixels */
  columnWidth = 6;
  /** @type {number} World x where the snow layer starts (left edge of the first background) */
  startX = -720;
  /** @type {number} Maximum height of the snow layer in pixels */
  maxHeight = 16;
  /** @type {{x: number, y: number, radius: number, speed: number, drift: number}[]} */
  flakes = [];
  /** @type {number[]} Snow height per column along the whole level */
  snowHeights = [];
  /** @type {number} Camera position of the last step, used to move the flakes with the level */
  lastCameraX = 0;

  /**
   * Creates the flakes and a thin starting snow layer.
   * @param {World} world - The game world.
   */
  constructor(world) {
    this.world = world;
    this.flakes = Array.from({ length: this.flakeCount }, () => this.createFlake(Math.random() * world.canvas.height));
    const COLUMN_COUNT = Math.ceil((world.level.level_end_x + 1440) / this.columnWidth);
    this.snowHeights = Array.from({ length: COLUMN_COUNT }, () => 3 + Math.random() * 2);
    this.lastCameraX = world.camera_x;
  }

  /**
   * Creates one flake at a random x position.
   * @param {number} startY - Vertical start position.
   * @returns {{x: number, y: number, radius: number, speed: number, drift: number}}
   */
  createFlake(startY) {
    return {
      x: Math.random() * this.world.canvas.width,
      y: startY,
      radius: 1.5 + Math.random() * 2,
      speed: 0.8 + Math.random() * 1.2,
      drift: Math.random() * Math.PI * 2,
    };
  }

  /**
   * Registers the snow as game task, so it stops while the game is paused.
   */
  start() {
    addGameTask(this, () => this.update(), 15);
  }

  /**
   * Moves all flakes one step and shifts them with the camera.
   */
  update() {
    const CAMERA_DELTA = this.world.camera_x - this.lastCameraX;
    this.lastCameraX = this.world.camera_x;
    this.flakes.forEach((flake) => this.moveFlake(flake, CAMERA_DELTA));
  }

  /**
   * Lets a flake fall and sway, and wraps it around the canvas edges.
   * @param {Object} flake - Flake to move.
   * @param {number} cameraDelta - Camera movement since the last step.
   */
  moveFlake(flake, cameraDelta) {
    const CANVAS_WIDTH = this.world.canvas.width;
    flake.y += flake.speed;
    flake.drift += 0.03;
    flake.x = (flake.x + cameraDelta + Math.sin(flake.drift) * 0.5 + CANVAS_WIDTH) % CANVAS_WIDTH;
    if (flake.y >= this.getSnowTop(flake.x)) this.landFlake(flake);
  }

  /**
   * Returns the canvas y of the snow surface below a screen position.
   * @param {number} screenX - Horizontal position on the canvas.
   * @returns {number}
   */
  getSnowTop(screenX) {
    return this.groundY - this.snowHeights[this.getColumn(screenX - this.world.camera_x)];
  }

  /**
   * Adds a landed flake to the snow layer and lets it fall again from the top.
   * @param {Object} flake - Landed flake.
   */
  landFlake(flake) {
    const LANDING_COLUMN = this.getColumn(flake.x - this.world.camera_x);
    this.addSnow(LANDING_COLUMN, 1);
    this.addSnow(LANDING_COLUMN - 1, 0.5);
    this.addSnow(LANDING_COLUMN + 1, 0.5);
    Object.assign(flake, this.createFlake(-5));
  }

  /**
   * Raises one snow column up to the maximum height.
   * @param {number} column - Column index.
   * @param {number} amount - Height to add in pixels.
   */
  addSnow(column, amount) {
    if (column < 0 || column >= this.snowHeights.length) return;
    this.snowHeights[column] = Math.min(this.maxHeight, this.snowHeights[column] + amount);
  }

  /**
   * Returns the snow column of a world position, limited to the existing columns.
   * @param {number} worldX - Horizontal world position.
   * @returns {number}
   */
  getColumn(worldX) {
    const WORLD_COLUMN = Math.floor((worldX - this.startX) / this.columnWidth);
    return Math.max(0, Math.min(this.snowHeights.length - 1, WORLD_COLUMN));
  }

  /**
   * Draws the visible part of the snow layer. Must be called inside the camera translation.
   * @param {CanvasRenderingContext2D} ctx - Drawing context.
   */
  drawGround(ctx) {
    const FIRST_COLUMN = this.getColumn(-this.world.camera_x);
    const LAST_COLUMN = this.getColumn(-this.world.camera_x + this.world.canvas.width + this.columnWidth);
    ctx.beginPath();
    ctx.moveTo(this.getColumnX(FIRST_COLUMN), this.groundY + 6);
    this.snowHeights.slice(FIRST_COLUMN, LAST_COLUMN + 1).forEach((height, offset) =>
      ctx.lineTo(this.getColumnX(FIRST_COLUMN + offset), this.groundY - height));
    ctx.lineTo(this.getColumnX(LAST_COLUMN), this.groundY + 6);
    ctx.fillStyle = "#f4f8ff";
    ctx.fill();
  }

  /**
   * Returns the world x of a snow column.
   * @param {number} column - Column index.
   * @returns {number}
   */
  getColumnX(column) {
    return this.startX + column * this.columnWidth;
  }

  /**
   * Draws all falling flakes in one path.
   * @param {CanvasRenderingContext2D} ctx - Drawing context.
   */
  drawFlakes(ctx) {
    ctx.beginPath();
    this.flakes.forEach((flake) => {
      ctx.moveTo(flake.x + flake.radius, flake.y);
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
    });
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fill();
  }
}
