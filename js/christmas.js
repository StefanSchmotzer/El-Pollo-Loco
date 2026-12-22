/** @type {boolean} True while the hidden Christmas version is active; resets on reload */
let christmasMode = false;

/**
 * Switches the hidden Christmas version on or off (easter egg on the start screen).
 */
function toggleChristmasMode() {
  christmasMode = !christmasMode;
  document.getElementById("xmas-button").classList.toggle("xmas-active", christmasMode);
  sounds.useChristmasMusic(christmasMode);
}

/** @type {Object<number, {fog: string, desaturation: number}>} Winter look per parallax speed; far layers get more fog */
const WINTER_LAYERS = {
  0.4: { fog: "rgba(170, 200, 235, 0.45)", desaturation: 0.3 },
  0.5: { fog: "rgba(235, 242, 255, 0.6)", desaturation: 0.7 },
  0.75: { fog: "rgba(235, 242, 255, 0.45)", desaturation: 0.6 },
  1: { fog: "rgba(240, 246, 255, 0.3)", desaturation: 0.5 },
};
/** @type {number} Ground surface as share of the background height (410 of 480 px); everything below is covered in snow */
const GROUND_LINE_SHARE = 410 / 480;
/** @type {Map<string, HTMLCanvasElement>} Winter images already created, so every image is converted only once */
const WINTER_IMAGES = new Map();

/**
 * Replaces the background images of a level with winter versions.
 * @param {Background[]} backgrounds - Background layers of the level.
 */
function applyWinterBackgrounds(backgrounds) {
  backgrounds.forEach((background) => {
    const LAYER_STYLE = WINTER_LAYERS[background.speedModifier];
    if (LAYER_STYLE) applyWinterImage(background, LAYER_STYLE);
  });
}

/**
 * Swaps the image of one background now, or as soon as it is loaded.
 * @param {Background} background - Background layer.
 * @param {{fog: string, desaturation: number}} layerStyle - Winter look of this layer.
 */
function applyWinterImage(background, layerStyle) {
  const ORIGINAL_IMAGE = background.img;
  const SWAP_IMAGE = () => (background.img = getWinterImage(ORIGINAL_IMAGE, layerStyle));
  if (ORIGINAL_IMAGE.complete) return SWAP_IMAGE();
  ORIGINAL_IMAGE.addEventListener("load", SWAP_IMAGE, { once: true });
}

/**
 * Returns the winter version of an image and creates it on first use.
 * @param {HTMLImageElement} image - Original image.
 * @param {{fog: string, desaturation: number}} layerStyle - Winter look of this layer.
 * @returns {HTMLCanvasElement}
 */
function getWinterImage(image, layerStyle) {
  if (!WINTER_IMAGES.has(image.src)) WINTER_IMAGES.set(image.src, createWinterImage(image, layerStyle));
  return WINTER_IMAGES.get(image.src);
}

/**
 * Creates a pale, cold copy of an image: less color and a bluish white fog on all visible pixels.
 * @param {HTMLImageElement} image - Original image.
 * @param {{fog: string, desaturation: number}} layerStyle - Winter look of this layer.
 * @returns {HTMLCanvasElement}
 */
function createWinterImage(image, layerStyle) {
  const WINTER_CANVAS = document.createElement("canvas");
  WINTER_CANVAS.width = image.naturalWidth;
  WINTER_CANVAS.height = image.naturalHeight;
  const WINTER_CTX = WINTER_CANVAS.getContext("2d");
  WINTER_CTX.drawImage(image, 0, 0);
  fillWithMode(WINTER_CTX, "saturation", `rgba(128, 128, 128, ${layerStyle.desaturation})`);
  WINTER_CTX.globalCompositeOperation = "destination-in";
  WINTER_CTX.drawImage(image, 0, 0);
  fillWithMode(WINTER_CTX, "source-atop", layerStyle.fog);
  coverGroundWithSnow(WINTER_CTX);
  return WINTER_CANVAS;
}

/**
 * Fills the whole canvas with a color using a composite or blend mode.
 * @param {CanvasRenderingContext2D} ctx - Drawing context.
 * @param {string} mode - Value for globalCompositeOperation.
 * @param {string} color - Fill color.
 */
function fillWithMode(ctx, mode, color) {
  ctx.globalCompositeOperation = mode;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

/**
 * Paints the ground below the snow surface in bright white tones; the texture of the ground stays visible.
 * @param {CanvasRenderingContext2D} ctx - Drawing context of the winter image.
 */
function coverGroundWithSnow(ctx) {
  const GROUND_TOP = ctx.canvas.height * GROUND_LINE_SHARE;
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(250, 252, 255, 0.7)";
  ctx.fillRect(0, GROUND_TOP, ctx.canvas.width, ctx.canvas.height - GROUND_TOP);
}

/** @type {{santa: HTMLImageElement, reindeer: HTMLImageElement, elf: HTMLImageElement, pudding: HTMLImageElement}} Hat images of the Christmas version */
const HAT_IMAGES = {
  santa: loadChristmasImage("assets/img/christmas/santa-hat.png"),
  reindeer: loadChristmasImage("assets/img/christmas/reindeer-hat.png"),
  elf: loadChristmasImage("assets/img/christmas/elf-hat.png"),
  pudding: loadChristmasImage("assets/img/christmas/pudding-hat.png"),
};
/** @type {{flip: boolean, angle: number, offsetX: number, offsetY: number, anchor: string}} Default pose of a hat: straight on the highest pixel */
const STRAIGHT_HAT = { flip: false, angle: 0, offsetX: 0, offsetY: 0, anchor: "top" };
/** @type {{image: HTMLImageElement, widthShare: number, sink: number}[]} Hats the chickens can get, one is picked at random */
const CHICKEN_HATS = [
  { image: HAT_IMAGES.santa, widthShare: 0.5, sink: 0.3 },
  { image: HAT_IMAGES.reindeer, widthShare: 0.6, sink: 0.35 },
  { image: HAT_IMAGES.elf, widthShare: 0.45, sink: 0.3 },
  { image: HAT_IMAGES.pudding, widthShare: 0.45, sink: 0.3 },
];
/** @type {Map<string, Map<HTMLImageElement|HTMLCanvasElement, {x: number, y: number}|null>>} Head position per anchor and sprite, as share of the sprite size */
const HEAD_POSITIONS = new Map([["top", new Map()], ["hair", new Map()]]);
/** @type {Map<string, HTMLCanvasElement>} Pepe sprites without sombrero, created once per image */
const HATLESS_SPRITES = new Map();

/**
 * Loads one image of the Christmas version.
 * @param {string} path - Image path.
 * @returns {HTMLImageElement}
 */
function loadChristmasImage(path) {
  const CHRISTMAS_IMAGE = new Image();
  CHRISTMAS_IMAGE.src = path;
  return CHRISTMAS_IMAGE;
}

/**
 * Gives Pepe and all chickens their Christmas hats; the boss gets none. Pepe's hat replaces his sombrero.
 * widthShare: hat width as share of the figure width; sink: how deep the hat sits on the head;
 * flip, angle and offsetX/offsetY: mirroring, rotation and shift from the anchor (highest pixel or top of the hair).
 * @param {World} world - The game world.
 */
function putOnChristmasHats(world) {
  takeOffSombrero(world.character);
  world.character.christmasHat = {
    ...STRAIGHT_HAT, image: HAT_IMAGES.santa, widthShare: 0.42, sink: 0.25,
    flip: true, angle: -0.17, offsetX: -0.145, offsetY: 0.0285, anchor: "hair",
  };
  world.level.enemies.forEach((enemy) => (enemy.christmasHat = getEnemyHat(enemy)));
}

/** @type {number} Width and height of the sombrero-free sprites: twice the drawn size of Pepe */
const SPRITE_SIZE = { width: 244, height: 480 };

/**
 * Takes Pepe's sombrero off in all images except the dying ones, so the Santa hat replaces it.
 * The hurt images are faded copies of the first one, so its colors decide what is erased.
 * @param {Character} character - Pepe.
 */
function takeOffSombrero(character) {
  const SPRITE_PATHS = [character.IMAGES_WALKING, character.IMAGES_IDLE, character.IMAGES_LONG_IDLE, character.IMAGES_JUMPING].flat();
  SPRITE_PATHS.forEach((path) => swapWhenLoaded(character, path, character.imageCache[path]));
  const HURT_MASK = character.imageCache[character.IMAGES_HURT[0]];
  character.IMAGES_HURT.forEach((path) => swapWhenLoaded(character, path, HURT_MASK));
}

/**
 * Replaces one image of Pepe with its sombrero-free copy as soon as image and mask are loaded.
 * @param {Character} character - Pepe.
 * @param {string} path - Path of the image in the image cache.
 * @param {HTMLImageElement} maskImage - Image whose colors decide what is erased.
 */
function swapWhenLoaded(character, path, maskImage) {
  const ORIGINAL_SPRITE = character.imageCache[path];
  const SWAP_SPRITE = () => (character.imageCache[path] = getHatlessSprite(ORIGINAL_SPRITE, maskImage));
  whenLoaded([ORIGINAL_SPRITE, maskImage], SWAP_SPRITE);
}

/**
 * Calls an action when all images are loaded.
 * @param {HTMLImageElement[]} images - Images to wait for.
 * @param {function(): void} action - Action to call.
 */
function whenLoaded(images, action) {
  const MISSING_IMAGE = images.find((image) => !image.complete);
  if (!MISSING_IMAGE) return action();
  MISSING_IMAGE.addEventListener("load", () => whenLoaded(images, action), { once: true });
}

/**
 * Returns the copy of a sprite without sombrero and creates it on first use.
 * @param {HTMLImageElement} image - Original sprite.
 * @param {HTMLImageElement} maskImage - Image whose colors decide what is erased.
 * @returns {HTMLCanvasElement}
 */
function getHatlessSprite(image, maskImage) {
  if (!HATLESS_SPRITES.has(image.src)) HATLESS_SPRITES.set(image.src, createHatlessSprite(image, maskImage));
  return HATLESS_SPRITES.get(image.src);
}

/**
 * Draws a sprite into a canvas and erases every pixel that is sombrero in the mask image.
 * @param {HTMLImageElement} image - Original sprite.
 * @param {HTMLImageElement} maskImage - Image whose colors decide what is erased.
 * @returns {HTMLCanvasElement}
 */
function createHatlessSprite(image, maskImage) {
  const SPRITE_CTX = createSpriteContext(image);
  const IMAGE_DATA = SPRITE_CTX.getImageData(0, 0, SPRITE_SIZE.width, SPRITE_SIZE.height);
  const MASK_PIXELS = createSpriteContext(maskImage).getImageData(0, 0, SPRITE_SIZE.width, SPRITE_SIZE.height).data;
  eraseSombreroPixels(IMAGE_DATA.data, MASK_PIXELS);
  SPRITE_CTX.putImageData(IMAGE_DATA, 0, 0);
  return SPRITE_CTX.canvas;
}

/**
 * Creates a canvas in sprite size with the image drawn into it.
 * @param {HTMLImageElement} image - Image to draw.
 * @returns {CanvasRenderingContext2D}
 */
function createSpriteContext(image) {
  const SPRITE_CTX = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  SPRITE_CTX.canvas.width = SPRITE_SIZE.width;
  SPRITE_CTX.canvas.height = SPRITE_SIZE.height;
  SPRITE_CTX.drawImage(image, 0, 0, SPRITE_SIZE.width, SPRITE_SIZE.height);
  return SPRITE_CTX;
}

/**
 * Makes the sombrero transparent. Above the hair everything goes; down to the chin (8 % of the height
 * below the hair) all sombrero colors; down to the shoulders (13 %) only the yellow brim and its grey edge.
 * @param {Uint8ClampedArray} pixels - Pixels of the sprite, changed in place.
 * @param {Uint8ClampedArray} maskPixels - Pixels that decide what is erased.
 */
function eraseSombreroPixels(pixels, maskPixels) {
  const ROW_LENGTH = SPRITE_SIZE.width * 4;
  const HAIR_ROW = findTopRow(maskPixels, SPRITE_SIZE.width, SPRITE_SIZE.height, isHairPixel);
  const HAIR_INDEX = Math.max(0, HAIR_ROW - 2) * ROW_LENGTH;
  const FACE_INDEX = (HAIR_ROW + Math.round(SPRITE_SIZE.height * 0.08)) * ROW_LENGTH;
  const SHOULDER_INDEX = (HAIR_ROW + Math.round(SPRITE_SIZE.height * 0.13)) * ROW_LENGTH;
  for (let pixelIndex = 0; pixelIndex < SHOULDER_INDEX; pixelIndex += 4) {
    const IS_FACE_ROW = pixelIndex < FACE_INDEX && isSombreroPixel(maskPixels, pixelIndex);
    if (pixelIndex < HAIR_INDEX || IS_FACE_ROW || isBrimEdgePixel(maskPixels, pixelIndex)) pixels[pixelIndex + 3] = 0;
  }
}

/**
 * Returns hue (0-360), saturation and brightness of a pixel.
 * @param {Uint8ClampedArray} pixels - RGBA pixel data.
 * @param {number} index - Index of the red value of the pixel.
 * @returns {{hue: number, saturation: number, brightness: number}}
 */
function getPixelColor(pixels, index) {
  const [RED_VALUE, GREEN_VALUE, BLUE_VALUE] = [pixels[index], pixels[index + 1], pixels[index + 2]];
  const BRIGHTEST_VALUE = Math.max(RED_VALUE, GREEN_VALUE, BLUE_VALUE);
  const COLOR_SPREAD = BRIGHTEST_VALUE - Math.min(RED_VALUE, GREEN_VALUE, BLUE_VALUE);
  if (!COLOR_SPREAD) return { hue: 0, saturation: 0, brightness: BRIGHTEST_VALUE };
  let colorHue = 240 + (60 * (RED_VALUE - GREEN_VALUE)) / COLOR_SPREAD;
  if (BRIGHTEST_VALUE === RED_VALUE) colorHue = (60 * (GREEN_VALUE - BLUE_VALUE)) / COLOR_SPREAD;
  else if (BRIGHTEST_VALUE === GREEN_VALUE) colorHue = 120 + (60 * (BLUE_VALUE - RED_VALUE)) / COLOR_SPREAD;
  return { hue: (colorHue + 360) % 360, saturation: COLOR_SPREAD / BRIGHTEST_VALUE, brightness: BRIGHTEST_VALUE };
}

/**
 * Checks if a pixel belongs to the sombrero: soft edge, strong color, or any color except the
 * red to orange tones of skin, nose and lips.
 * @param {Uint8ClampedArray} pixels - RGBA pixel data.
 * @param {number} index - Index of the red value of the pixel.
 * @returns {boolean}
 */
function isSombreroPixel(pixels, index) {
  const PIXEL_COLOR = getPixelColor(pixels, index);
  if (pixels[index + 3] < 160 || PIXEL_COLOR.saturation > 0.72) return true;
  if (PIXEL_COLOR.saturation <= 0.25) return false;
  return !(PIXEL_COLOR.hue >= 340 || PIXEL_COLOR.hue <= 30);
}

/**
 * Checks if a pixel belongs to the lower brim: soft edge, yellow-orange, or the grey dotted border.
 * @param {Uint8ClampedArray} pixels - RGBA pixel data.
 * @param {number} index - Index of the red value of the pixel.
 * @returns {boolean}
 */
function isBrimEdgePixel(pixels, index) {
  const PIXEL_COLOR = getPixelColor(pixels, index);
  const IS_YELLOW = PIXEL_COLOR.saturation > 0.4 && PIXEL_COLOR.hue > 30 && PIXEL_COLOR.hue < 75;
  const IS_GREY = PIXEL_COLOR.saturation <= 0.25 && PIXEL_COLOR.brightness > 70 && PIXEL_COLOR.brightness < 200;
  return pixels[index + 3] < 160 || IS_YELLOW || IS_GREY;
}

/**
 * Returns a random hat for a chicken; chicks get a bigger one, so it is still visible.
 * @param {MovableObject} enemy - Chicken or chick.
 * @returns {Object|null} Hat, or null for the boss.
 */
function getEnemyHat(enemy) {
  if (enemy instanceof Boss) return null;
  const RANDOM_HAT = CHICKEN_HATS[Math.floor(Math.random() * CHICKEN_HATS.length)];
  const SIZE_FACTOR = enemy instanceof Chickensmall ? 1.3 : 1;
  return { ...STRAIGHT_HAT, ...RANDOM_HAT, widthShare: RANDOM_HAT.widthShare * SIZE_FACTOR };
}

/**
 * Checks if a figure is dead; chickens store it as value, Pepe and the boss as method.
 * @param {MovableObject} wearer - Figure with a hat.
 * @returns {boolean}
 */
function isWearerDead(wearer) {
  return typeof wearer.isDead === "function" ? wearer.isDead() : Boolean(wearer.isDead);
}

/**
 * Draws the hat at the anchor of the current sprite. Called inside the (maybe mirrored) drawing of the figure.
 * @param {CanvasRenderingContext2D} ctx - Drawing context.
 * @param {MovableObject} wearer - Figure with a christmasHat.
 */
function drawChristmasHat(ctx, wearer) {
  const WEARER_HAT = wearer.christmasHat;
  const HEAD_TOP = getHeadTop(wearer.img, WEARER_HAT.anchor);
  if (!HEAD_TOP || !WEARER_HAT.image.complete || isWearerDead(wearer)) return;
  const HAT_WIDTH = wearer.width * WEARER_HAT.widthShare;
  const HAT_HEIGHT = (HAT_WIDTH * WEARER_HAT.image.naturalHeight) / WEARER_HAT.image.naturalWidth;
  ctx.save();
  ctx.translate(wearer.x + (HEAD_TOP.x + WEARER_HAT.offsetX) * wearer.width, wearer.y + (HEAD_TOP.y + WEARER_HAT.offsetY) * wearer.height);
  ctx.rotate(WEARER_HAT.angle);
  ctx.scale(WEARER_HAT.flip ? -1 : 1, 1);
  ctx.drawImage(WEARER_HAT.image, -HAT_WIDTH / 2, -HAT_HEIGHT * (1 - WEARER_HAT.sink), HAT_WIDTH, HAT_HEIGHT);
  ctx.restore();
}

/**
 * Checks if an image or canvas can be drawn and measured.
 * @param {HTMLImageElement|HTMLCanvasElement} image - Sprite.
 * @returns {boolean}
 */
function isSpriteReady(image) {
  return image instanceof HTMLCanvasElement || (image.complete && image.naturalWidth > 0);
}

/**
 * Returns the anchor point of a sprite and measures it on first use.
 * @param {HTMLImageElement|HTMLCanvasElement} image - Current sprite.
 * @param {string} anchor - "top" for the highest visible pixel, "hair" for the top of Pepe's hair.
 * @returns {{x: number, y: number}|null}
 */
function getHeadTop(image, anchor) {
  if (!isSpriteReady(image)) return null;
  const ANCHOR_POSITIONS = HEAD_POSITIONS.get(anchor);
  const PIXEL_TEST = anchor === "hair" ? isHairPixel : isVisiblePixel;
  if (!ANCHOR_POSITIONS.has(image)) ANCHOR_POSITIONS.set(image, findHeadTop(image, PIXEL_TEST));
  return ANCHOR_POSITIONS.get(image);
}

/**
 * Finds the first pixel row that passes the pixel test and the middle of that row.
 * Works on a small copy of 100 px width, so it is fast.
 * @param {HTMLImageElement|HTMLCanvasElement} image - Sprite.
 * @param {function(Uint8ClampedArray, number): boolean} pixelTest - Decides which pixels count.
 * @returns {{x: number, y: number}|null} Position as share of the sprite size.
 */
function findHeadTop(image, pixelTest) {
  const SCAN_WIDTH = 100;
  const SCAN_HEIGHT = Math.round((SCAN_WIDTH * (image.naturalHeight || image.height)) / (image.naturalWidth || image.width));
  const SCAN_CTX = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  SCAN_CTX.canvas.width = SCAN_WIDTH;
  SCAN_CTX.canvas.height = SCAN_HEIGHT;
  SCAN_CTX.drawImage(image, 0, 0, SCAN_WIDTH, SCAN_HEIGHT);
  const SCAN_PIXELS = SCAN_CTX.getImageData(0, 0, SCAN_WIDTH, SCAN_HEIGHT).data;
  const TOP_ROW = findTopRow(SCAN_PIXELS, SCAN_WIDTH, SCAN_HEIGHT, pixelTest);
  if (TOP_ROW < 0) return null;
  const TOP_COLUMNS = getVisibleColumns(SCAN_PIXELS, SCAN_WIDTH, TOP_ROW, pixelTest);
  return { x: (TOP_COLUMNS[0] + TOP_COLUMNS[TOP_COLUMNS.length - 1]) / 2 / SCAN_WIDTH, y: TOP_ROW / SCAN_HEIGHT };
}

/**
 * Returns the first pixel row with a pixel that passes the test, or -1 if there is none.
 * @param {Uint8ClampedArray} pixels - RGBA pixel data.
 * @param {number} width - Image width.
 * @param {number} height - Image height.
 * @param {function(Uint8ClampedArray, number): boolean} pixelTest - Decides which pixels count.
 * @returns {number}
 */
function findTopRow(pixels, width, height, pixelTest) {
  for (let rowIndex = 0; rowIndex < height; rowIndex++) {
    if (getVisibleColumns(pixels, width, rowIndex, pixelTest).length) return rowIndex;
  }
  return -1;
}

/**
 * Returns the columns of a pixel row that pass the pixel test.
 * @param {Uint8ClampedArray} pixels - RGBA pixel data.
 * @param {number} width - Image width.
 * @param {number} row - Pixel row.
 * @param {function(Uint8ClampedArray, number): boolean} pixelTest - Decides which pixels count.
 * @returns {number[]}
 */
function getVisibleColumns(pixels, width, row, pixelTest) {
  const VISIBLE_COLUMNS = [];
  for (let columnIndex = 0; columnIndex < width; columnIndex++) {
    if (pixelTest(pixels, (row * width + columnIndex) * 4)) VISIBLE_COLUMNS.push(columnIndex);
  }
  return VISIBLE_COLUMNS;
}

/**
 * Checks if a pixel is clearly visible (alpha above 50 %).
 * @param {Uint8ClampedArray} pixels - RGBA pixel data.
 * @param {number} index - Index of the red value of the pixel.
 * @returns {boolean}
 */
function isVisiblePixel(pixels, index) {
  return pixels[index + 3] > 128;
}

/**
 * Checks if a pixel is visible and nearly black, like Pepe's hair.
 * @param {Uint8ClampedArray} pixels - RGBA pixel data.
 * @param {number} index - Index of the red value of the pixel.
 * @returns {boolean}
 */
function isHairPixel(pixels, index) {
  return pixels[index + 3] > 200 && pixels[index] < 45 && pixels[index + 1] < 45 && pixels[index + 2] < 45;
}

/** @type {HTMLImageElement} Snowflake that replaces the coins */
const SNOWFLAKE_IMAGE = loadChristmasImage("assets/img/christmas/snowflake.png");
/** @type {HTMLCanvasElement[]} Two frames of the snowflake coin: normal and glowing; same size as a coin (100 x 100) */
const SNOWFLAKE_FRAMES = [createCoinFrame(), createCoinFrame()];
SNOWFLAKE_IMAGE.addEventListener("load", paintSnowflakeFrames, { once: true });

/**
 * Creates an empty frame in coin size.
 * @returns {HTMLCanvasElement}
 */
function createCoinFrame() {
  const COIN_FRAME = document.createElement("canvas");
  COIN_FRAME.width = 100;
  COIN_FRAME.height = 100;
  return COIN_FRAME;
}

/**
 * Paints both snowflake frames: a normal one and a bigger one with a strong glow.
 */
function paintSnowflakeFrames() {
  paintSnowflake(SNOWFLAKE_FRAMES[0], 56, 6);
  paintSnowflake(SNOWFLAKE_FRAMES[1], 62, 22);
}

/**
 * Draws the snowflake centered in a frame with a blue-white glow.
 * @param {HTMLCanvasElement} frame - Frame to paint.
 * @param {number} size - Width and height of the snowflake.
 * @param {number} glow - Blur of the glow in pixels.
 */
function paintSnowflake(frame, size, glow) {
  const FRAME_CTX = frame.getContext("2d");
  FRAME_CTX.shadowColor = "rgba(150, 210, 255, 0.95)";
  FRAME_CTX.shadowBlur = glow;
  FRAME_CTX.drawImage(SNOWFLAKE_IMAGE, (frame.width - size) / 2, (frame.height - size) / 2, size, size);
}

/**
 * Shows snowflakes instead of coins. The coin animation switches between both frames, so the flakes blink.
 * @param {Coins[]} coins - Coins of the level.
 */
function turnCoinsIntoSnowflakes(coins) {
  coins.forEach((coin) => {
    coin.IMAGES_COINS.forEach((path, index) => (coin.imageCache[path] = SNOWFLAKE_FRAMES[index]));
    coin.img = SNOWFLAKE_FRAMES[0];
  });
}

/** @type {string} Folder of the Christmas images */
const CHRISTMAS_FOLDER = "assets/img/christmas/";
/** @type {{path: string, x: number, size: number}[]} Ground decoration along the level; size = height in pixels */
const DECORATION_LAYOUT = [
  { path: "tree-pair.png", x: 120, size: 170 },
  { path: "gift-pile.png", x: 300, size: 60 },
  { path: "snowman.png", x: 650, size: 120 },
  { path: "tree.png", x: 1000, size: 150 },
  { path: "gift-green.png", x: 1120, size: 50 },
  { path: "tree-snow.png", x: 1450, size: 160 },
  { path: "gift-pink.png", x: 1750, size: 50 },
  { path: "snowman.png", x: 2100, size: 110 },
  { path: "tree-pair.png", x: 2400, size: 170 },
  { path: "gift-box.png", x: 2600, size: 55 },
  { path: "tree.png", x: 3300, size: 160 },
  { path: "gift-pile.png", x: 3450, size: 60 },
];
/** @type {HTMLImageElement} Stocking that hangs on the fairy lights */
const STOCKING_IMAGE = loadChristmasImage(CHRISTMAS_FOLDER + "stocking.png");

/**
 * Creates the ground decoration of the Christmas version.
 * @returns {Decoration[]}
 */
function createDecorations() {
  return DECORATION_LAYOUT.map((item) => new Decoration(CHRISTMAS_FOLDER + item.path, item.x, item.size));
}
