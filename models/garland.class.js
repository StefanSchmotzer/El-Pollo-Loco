/**
 * Blinking fairy lights along the top edge of the canvas (Christmas version).
 */
class Garland {
  /** @type {number} Number of hanging arcs across the canvas */
  arcCount = 4;
  /** @type {number} Bulbs per arc */
  bulbsPerArc = 6;
  /** @type {number} How far each arc hangs down in pixels */
  sag = 18;
  /** @type {string[]} Bulb colors, used in turn */
  colors = ["#ff3b3b", "#ffd23f", "#3bdc68", "#3fa9ff"];
  /** @type {{x: number, y: number, color: string}[]} */
  bulbs = [];
  /** @type {number} 0 or 1; decides which half of the bulbs is lit */
  blinkPhase = 0;
  /** @type {number} Canvas x where the stocking places start, right of the status bars */
  stockingStartX = 170;
  /** @type {number} Canvas y of the wire ends, about the height of the coin bar */
  topY = 60;
  /** @type {number} Number of stocking places on the wire */
  stockingPlaces = 12;
  /** @type {number[]} Canvas x of all stocking places, filled from left to right */
  stockingPositions = [];
  /** @type {number} Stockings on the wire, one per killed chicken or chick */
  stockingCount = 0;
  /** @type {HTMLImageElement|null} */
  stockingImage = null;

  /**
   * Places all bulbs along the arcs.
   * @param {number} canvasWidth - Width of the game canvas.
   * @param {HTMLImageElement} stockingImage - Stocking that hangs on the wire.
   */
  constructor(canvasWidth, stockingImage) {
    this.arcWidth = canvasWidth / this.arcCount;
    this.stockingImage = stockingImage;
    this.bulbs = Array.from({ length: this.arcCount * this.bulbsPerArc }, (_, index) => this.createBulb(index));
    const STOCKING_GAP = (canvasWidth - this.stockingStartX) / this.stockingPlaces;
    this.stockingPositions = Array.from({ length: this.stockingPlaces }, (_, index) => this.stockingStartX + (index + 0.5) * STOCKING_GAP);
  }

  /**
   * Creates one bulb at its place on the wire.
   * @param {number} index - Number of the bulb from left to right.
   * @returns {{x: number, y: number, color: string}}
   */
  createBulb(index) {
    const ARC_NUMBER = Math.floor(index / this.bulbsPerArc);
    const ARC_POSITION = ((index % this.bulbsPerArc) + 0.5) / this.bulbsPerArc;
    return {
      x: (ARC_NUMBER + ARC_POSITION) * this.arcWidth,
      y: this.topY + this.getWireY(ARC_POSITION),
      color: this.colors[index % this.colors.length],
    };
  }

  /**
   * Returns the height of the wire inside one arc: 0 at both ends, sag in the middle.
   * @param {number} arcPosition - Position inside the arc from 0 to 1.
   * @returns {number}
   */
  getWireY(arcPosition) {
    return 4 * this.sag * arcPosition * (1 - arcPosition);
  }

  /**
   * Lets the bulbs blink as game task, so they stop while the game is paused.
   */
  start() {
    addGameTask(this, () => (this.blinkPhase = 1 - this.blinkPhase), 500);
  }

  /**
   * Draws wire and bulbs; every second bulb is lit, switching with each blink.
   * @param {CanvasRenderingContext2D} ctx - Drawing context.
   */
  draw(ctx) {
    ctx.save();
    this.drawWire(ctx);
    this.drawStockings(ctx);
    this.bulbs.forEach((bulb, index) => this.drawBulb(ctx, bulb, index % 2 === this.blinkPhase));
    ctx.restore();
  }

  /**
   * Draws the hanging wire as one curve per arc.
   * @param {CanvasRenderingContext2D} ctx - Drawing context.
   */
  drawWire(ctx) {
    ctx.beginPath();
    for (let arcNumber = 0; arcNumber < this.arcCount; arcNumber++) {
      const ARC_START = arcNumber * this.arcWidth;
      ctx.moveTo(ARC_START, this.topY);
      ctx.quadraticCurveTo(ARC_START + 0.5 * this.arcWidth, this.topY + 2 * this.sag, ARC_START + this.arcWidth, this.topY);
    }
    ctx.strokeStyle = "#1e4620";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /**
   * Hangs one more stocking on the wire, up to the number of free places.
   */
  addStocking() {
    this.stockingCount = Math.min(this.stockingCount + 1, this.stockingPositions.length);
  }

  /**
   * Draws the stockings already earned, one per killed chicken or chick.
   * @param {CanvasRenderingContext2D} ctx - Drawing context.
   */
  drawStockings(ctx) {
    if (!this.stockingImage.complete) return;
    this.stockingPositions.slice(0, this.stockingCount).forEach((stockingX) => {
      const WIRE_Y = this.topY + this.getWireY((stockingX % this.arcWidth) / this.arcWidth);
      ctx.drawImage(this.stockingImage, stockingX - 16, WIRE_Y - 4, 32, 32);
    });
  }

  /**
   * Draws one bulb with socket; a lit bulb is bright and gets a glow.
   * @param {CanvasRenderingContext2D} ctx - Drawing context.
   * @param {{x: number, y: number, color: string}} bulb - Bulb to draw.
   * @param {boolean} isLit - True if the bulb is switched on.
   */
  drawBulb(ctx, bulb, isLit) {
    if (isLit) this.drawGlow(ctx, bulb);
    ctx.globalAlpha = isLit ? 1 : 0.35;
    ctx.fillStyle = bulb.color;
    ctx.beginPath();
    ctx.ellipse(bulb.x, bulb.y + 6, 3.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#1e4620";
    ctx.fillRect(bulb.x - 2, bulb.y - 1, 4, 3);
  }

  /**
   * Draws a soft glow around a lit bulb.
   * @param {CanvasRenderingContext2D} ctx - Drawing context.
   * @param {{x: number, y: number, color: string}} bulb - Lit bulb.
   */
  drawGlow(ctx, bulb) {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = bulb.color;
    ctx.beginPath();
    ctx.arc(bulb.x, bulb.y + 6, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}
