/**
 * Main game control and input handling module.
 * Handles keyboard input, game lifecycle, audio, fullscreen,
 * orientation handling and the global game task engine.
 */

/** @type {HTMLCanvasElement|null} Canvas element used for rendering */
let canvas;

/** @type {World|null} Current game world instance */
let world;

/** @type {Keys} Keyboard input state container */
let keyboard = new Keys();

/** @type {Sounds} Global sound registry */
let sounds = new Sounds();

/**
 * Tracks keydown state to prevent repeated triggers.
 * @type {Object<string, boolean>}
 */
let isKeyDown = {};

/**
 * Registered game engine tasks.
 * @type {Array<{owner: object, action: Function, interval: number, lastRun: number}>}
 */
let gameTasks = [];

/** @type {boolean} Indicates whether the game is currently paused */
let gamePaused = true;

/** @type {boolean} Indicates whether the game has been started */
let gameRunning = false;

/** @type {boolean} Indicates whether music is enabled */
let music = localStorage.getItem("music") === "true";

/** @type {boolean} Indicates whether the menu was opened during a running game */
let menuOpenInGame = false;

/**
 * Global keydown listener.
 * Prevents repeated triggers while a key is held.
 */
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (!isKeyDown[e.code]) handleKeyDown(e.code);
  isKeyDown[e.code] = true;
});

/**
 * Routes key codes to specific game actions.
 * Ignores input if the game is not running or already won.
 *
 * @param {string} code - Keyboard event code (e.g. "ArrowLeft", "Space")
 */
function handleKeyDown(code) {
  if (!world || !gameRunning) return;

  if (!world.gameWon) {
    if (code === "Space" || code === "ArrowUp") keyboard.JUMP_ONCE = true;
    if (code === "KeyD") keyboard.THROW_ONCE = true;
    if (code === "ArrowLeft") keyboard.LEFT = true;
    if (code === "ArrowRight") keyboard.RIGHT = true;
    if (code === "KeyF") toggleFullscreen();
    if (code === "KeyS") toggleSound();
    if (code === "KeyP") togglePause();
    if (code === "KeyL") showLyrics();
  }
}

/**
 * Global keyup listener.
 * Resets movement keys when released.
 */
window.addEventListener("keyup", (e) => {
  isKeyDown[e.code] = false;
  if (e.code === "ArrowLeft") keyboard.LEFT = false;
  if (e.code === "ArrowRight") keyboard.RIGHT = false;
});

/**
 * Initializes UI state and binds mobile touch controls.
 */
function init() {
  updateSoundButton();
  bindTouchEvents();
  hideUnsupportedFullscreen();
}

/**
 * Hides the fullscreen button on devices without fullscreen support (e.g. iPhone).
 */
function hideUnsupportedFullscreen() {
  if (document.fullscreenEnabled) return;
  document.getElementById("fullscreen-button").classList.add("d-none");
}

/**
 * Shows the sound icon that matches the current sound setting.
 */
function updateSoundButton() {
  const SOUND_BUTTON = document.getElementById("music");
  if (!SOUND_BUTTON) return;
  SOUND_BUTTON.classList.toggle("music-on", music);
  SOUND_BUTTON.classList.toggle("music-off", !music);
}

/**
 * Starts a new game session.
 * Initializes the level, world and audio.
 */
function startGame() {
  stopCurrentGame();
  gameRunning = true;
  hideAllOverlays();
  initLevel();
  resetGameState();

  canvas = document.getElementById("canvas");
  world = new World(canvas, keyboard, sounds);
  world.startGame();

  if (music) sounds.MUSIC.playFromStart();
}

/**
 * Toggles music on/off and persists the setting.
 */
function toggleSound() {
  music = !music;
  localStorage.setItem("music", music);

  if (!music) {
    stopAllGameSounds();
  } else if (!gamePaused && world) {
    const track = world.bossFirstContact
      ? sounds.BOSS_MUSIC
      : sounds.MUSIC;
    track.play();
  }
  updateSoundButton();
}

/**
 * Stops all currently playing sounds.
 */
function stopAllGameSounds() {
  Object.keys(sounds).forEach((key) => {
    const sound = sounds[key];
    if (sound && typeof sound.stop === "function") {
      sound.stop();
    }
  });
}

/**
 * Toggles fullscreen mode for the game container.
 */
function toggleFullscreen() {
  const container = document.getElementById("game");
  if (!document.fullscreenElement) {
    container.requestFullscreen().catch((err) => console.warn(err));
  } else {
    document.exitFullscreen();
  }
}

/** @type {number} Duration of one logic step in milliseconds (60 steps per second) */
const STEP_DURATION = 1000 / 60;
/** @type {number} Frames may be up to 2 ms early and still run a step; smooths out frame jitter */
const STEP_TOLERANCE = 2;
/** @type {number} Game time in milliseconds; only advances while the game runs */
let gameTime = 0;
/** @type {number} Timestamp of the last animation frame */
let lastFrameTime = 0;
/** @type {number} Real time that has not been turned into logic steps yet */
let stepAccumulator = 0;

/**
 * Global engine loop, driven by requestAnimationFrame like the drawing.
 * Runs the game logic in fixed steps, so the game runs equally fast and smooth on 60 Hz and 120 Hz displays.
 * @param {number} frameTime - Timestamp from requestAnimationFrame.
 */
function runEngineFrame(frameTime) {
  const FRAME_DELTA = Math.min(frameTime - lastFrameTime, 250);
  lastFrameTime = frameTime;
  stepAccumulator = gamePaused ? 0 : stepAccumulator + FRAME_DELTA;
  while (!gamePaused && stepAccumulator >= STEP_DURATION - STEP_TOLERANCE) {
    stepAccumulator -= STEP_DURATION;
    runGameStep();
  }
  requestAnimationFrame(runEngineFrame);
}

/**
 * Runs one logic step: advances the game time and runs every task that is due.
 */
function runGameStep() {
  gameTime += STEP_DURATION;
  gameTasks.forEach((task) => {
    if (gameTime - task.lastRun < task.interval) return;
    task.action();
    task.lastRun = gameTime;
  });
}

requestAnimationFrame(runEngineFrame);

/**
 * Registers a recurring task in the game engine.
 *
 * @param {object} owner - Object owning the task
 * @param {Function} action - Function to execute
 * @param {number} interval - Interval in milliseconds
 */
function addGameTask(owner, action, interval) {
  gameTasks.push({ owner, action, interval, lastRun: 0 });
}

/**
 * Removes all tasks belonging to a specific owner.
 *
 * @param {object} owner - Task owner
 */
function removeTasksOfObject(owner) {
  gameTasks = gameTasks.filter((task) => task.owner !== owner);
}

/**
 * Runs an action once after the given game time. Paused time does not count,
 * because the delay is counted in engine ticks.
 * @param {object} owner - Object owning the task.
 * @param {Function} action - Function to run once.
 * @param {number} delay - Delay in milliseconds of game time.
 */
function addDelayedTask(owner, action, delay) {
  let remainingTicks = Math.ceil(delay / (1000 / 60));
  const DELAYED_TASK = { owner, interval: 0, lastRun: 0 };
  DELAYED_TASK.action = () => {
    if (--remainingTicks > 0) return;
    gameTasks = gameTasks.filter((task) => task !== DELAYED_TASK);
    action();
  };
  gameTasks.push(DELAYED_TASK);
}

/**
 * Binds touch controls for mobile input.
 */
function bindTouchEvents() {
  bindTouchButton("btnLeft", "LEFT");
  bindTouchButton("btnRight", "RIGHT");
  bindTouchButton("btnJump", "JUMP_ONCE");
  bindTouchButton("btnThrow", "THROW_ONCE");
}

/**
 * Connects one touch button with a keyboard state. "touchcancel" also releases the key,
 * because the browser fires it instead of "touchend" on a long or hard press.
 * @param {string} buttonId - Button element ID.
 * @param {string} keyName - Keyboard state key.
 */
function bindTouchButton(buttonId, keyName) {
  const TOUCH_BUTTON = document.getElementById(buttonId);
  if (!TOUCH_BUTTON) return;
  TOUCH_BUTTON.addEventListener("touchstart", (event) => setTouchKey(event, keyName, true));
  ["touchend", "touchcancel"].forEach((eventType) =>
    TOUCH_BUTTON.addEventListener(eventType, (event) => setTouchKey(event, keyName, false)));
  TOUCH_BUTTON.addEventListener("contextmenu", (event) => event.preventDefault());
}

/**
 * Sets a keyboard state from a touch button and blocks the browser default action.
 * @param {TouchEvent} event - The touch event.
 * @param {string} keyName - Keyboard state key.
 * @param {boolean} isPressed - New state of the key.
 */
function setTouchKey(event, keyName, isPressed) {
  event.preventDefault();
  keyboard[keyName] = isPressed;
}

window.addEventListener("resize", checkOrientation);
window.addEventListener("load", checkOrientation);

/**
 * Pauses the game if the device is in portrait orientation.
 */
function checkOrientation() {
  if (gameRunning) {
    gamePaused = window.innerHeight > window.innerWidth;
  }
}

/**
 * Hides all overlay screens and shows in-game UI.
 */
function hideAllOverlays() {
  const overlays = ["startScreen", "winScreen", "loseScreen", "highscore-board", "lyrics", "menu"];
  overlays.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add("d-none");
  });
  document.getElementById("playButtons")?.classList.remove("d-none");
}

/**
 * Resets global game state variables.
 */
function resetGameState() {
  gamePaused = false;
}

/**
 * Stops drawing, all game tasks and all sounds of the current game.
 */
function stopCurrentGame() {
  world?.stopDrawing();
  world = null;
  gameTasks = [];
  gameRunning = false;
  gamePaused = true;
  menuOpenInGame = false;
  keyboard = new Keys();
  isKeyDown = {};
  stopAllGameSounds();
}

/**
 * Leaves the current game and returns to the start screen without reloading the page.
 */
function goHome() {
  stopCurrentGame();
  showStartScreen();
}

/**
 * Hides all game overlays and shows the start screen with the menu.
 */
function showStartScreen() {
  ["winScreen", "loseScreen", "highscore-board", "lyrics", "playButtons"].forEach((id) =>
    document.getElementById(id).classList.add("d-none"));
  document.getElementById("startScreen").classList.remove("d-none");
  document.getElementById("menu").classList.remove("d-none");
  document.getElementById("btnPause").classList.remove("gamePaused");
}

/**
 * Displays the lyrics overlay.
 */
function showLyrics() {
  document.getElementById("lyrics").classList.remove("d-none");
}

/**
 * Toggles pause state and manages background music.
 */
function togglePause() {
  gamePaused = !gamePaused;

  if (gamePaused) {
    stopAllGameSounds();
  } else if (music) {
    const track = world?.bossFirstContact
      ? sounds.BOSS_MUSIC
      : sounds.MUSIC;
    track.play();
  }

  document
    .getElementById("btnPause")
    ?.classList.toggle("gamePaused", gamePaused);
}

/**
 * Opens or closes the menu during a running game and pauses / resumes it.
 */
function toggleGameMenu() {
  menuOpenInGame = !menuOpenInGame;
  document.getElementById("menu").classList.toggle("d-none", !menuOpenInGame);
  if (gamePaused !== menuOpenInGame) togglePause();
}

/**
 * Resumes the game if the menu was opened in game, otherwise starts a new game.
 */
function playOrResume() {
  if (menuOpenInGame) toggleGameMenu();
  else startGame();
}

/**
 * Displays the impressum screen.
 */
function impressum() {
  document.getElementById("impressum").classList.remove("hidden");
  document.getElementById("menu").classList.add("hidden");
}

/**
 * Hides overlays and restores the menu depending on game state.
 */
function hide() {
  document.getElementById("impressum").classList.add("hidden");
  document.getElementById("lyrics").classList.add("d-none");
  document.getElementById("highscore-board").classList.add("d-none");

  if (!gameRunning || gamePaused) {
    document.getElementById("menu").classList.remove("d-none");
  } else {
    document.getElementById("menu").classList.add("d-none");
  }
}