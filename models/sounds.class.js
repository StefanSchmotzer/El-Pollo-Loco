/**
 * A wrapper class for the HTML5 Audio API to manage game sounds and music.
 */
class Sound {
  constructor(src, volume = 1, loop = false) {
    this.audio = new Audio(src);
    this.audio.volume = volume;
    this.audio.loop = loop;
  }

  /**
   * Plays the sound ONLY if the global 'music' variable is true.
   * Accesses the global variable in game.js
   * */
  play() {
    if (typeof music !== 'undefined' && music && this.audio.paused) {
      this.audio.play().catch((e) => {});
    }
  }
  
  /**
   * Resets the sound and starts playback ONLY if global 'music' is true.
   */
  playFromStart() {
    this.audio.currentTime = 0;
    if (typeof music !== 'undefined' && music) {
      this.audio.play().catch((e) => {});
    }
  }

  stop() {
    this.audio.pause();
    this.audio.currentTime = 0;
  }

  pause() {
    this.audio.pause();
  }
}

/**
 * Creates a short arcade beep with the Web Audio API for the score count.
 */
class Beeper {
  /** @type {AudioContext|null} */
  audioContext = null;

  /**
   * Plays one short square-wave beep.
   */
  playTick() {
    if (!music) return;
    if (!this.audioContext) this.audioContext = new AudioContext();
    let startTime = this.audioContext.currentTime;
    let oscillatorNode = this.audioContext.createOscillator();
    let gainNode = this.audioContext.createGain();
    oscillatorNode.type = 'square';
    oscillatorNode.frequency.value = 880;
    gainNode.gain.setValueAtTime(0.05, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 0.04);
    oscillatorNode.connect(gainNode).connect(this.audioContext.destination);
    oscillatorNode.start(startTime);
    oscillatorNode.stop(startTime + 0.05);
  }
}

/**
 * A central registry in the game for all sounds.
 */
class Sounds {
  /**
   * Loads all sounds and starts with the music of the normal game.
   */
  constructor() {
    this.createEffectSounds();
    this.createEventSounds();
    this.createMusic();
  }

  /**
   * Creates the sounds of Pepe and the enemies.
   */
  createEffectSounds() {
    this.WALK = new Sound('assets/audio/walk.mp3', 0.6, true);
    this.JUMP = new Sound('assets/audio/jump.mp3', 1, false);
    this.THROW = new Sound('assets/audio/throw_bottle.mp3', 1, false);
    this.SPLASH = new Sound('assets/audio/844636__set214__glass-shatter.wav', 1, false);
    this.HURT = new Sound('assets/audio/hurt.mp3', 1, false);
    this.BOSS_HURT = new Sound('assets/audio/boss-hurt.mp3', 1, false);
    this.DEAD = new Sound('assets/audio/enemy-hurt.mp3', 1, false);
    this.COIN = new Sound('assets/audio/coin.mp3', 0.1, false);
  }

  /**
   * Creates the sounds for game events like pickups, win, lose and sleeping.
   */
  createEventSounds() {
    this.SCARED_BOSS = new Sound('assets/audio/scared-rooster.mp3', 0.7, true);
    this.BOTTLE = new Sound('assets/audio/bottle.mp3', 0.3, false);
    this.CHICK_DEAD = new Sound('assets/audio/chicken-dead.mp3', 0.3, false);
    this.WIN = new Sound('assets/audio/win.mp3', 0.8, false);
    this.LOSE = new Sound('assets/audio/lose.mp3', 1, false);
    this.SNORE = new Sound('assets/audio/snoring.mp3', 0.5, true);
    this.COUNT_TICK = new Beeper();
  }

  /**
   * Creates the music of the normal game and of the Christmas version.
   * MUSIC and BOSS_MUSIC point to the tracks in use.
   */
  createMusic() {
    this.DESERT_MUSIC = new Sound('assets/audio/pwlpl-moonlit-dreamy-ranchera-ballad-slow-68-mariachi-romance-596244.mp3', 0.2, true);
    this.DESERT_BOSS_MUSIC = new Sound('assets/audio/davidgallie-final-boss-483043.mp3', 0.5, true);
    this.CHRISTMAS_MUSIC = new Sound('assets/audio/christmas-music.mp3', 0.26, true);
    this.CHRISTMAS_BOSS_MUSIC = new Sound('assets/audio/christmas-boss.mp3', 1, true);
    this.MUSIC = this.DESERT_MUSIC;
    this.BOSS_MUSIC = this.DESERT_BOSS_MUSIC;
  }

  /**
   * Switches between the music of the normal game and of the Christmas version.
   * The rest of the game keeps using MUSIC and BOSS_MUSIC and needs no changes.
   * @param {boolean} isChristmas - True for the Christmas music.
   */
  useChristmasMusic(isChristmas) {
    this.stopAll();
    this.MUSIC = isChristmas ? this.CHRISTMAS_MUSIC : this.DESERT_MUSIC;
    this.BOSS_MUSIC = isChristmas ? this.CHRISTMAS_BOSS_MUSIC : this.DESERT_BOSS_MUSIC;
  }

  /**
   * Utility to stop every sound at once.
   */
  stopAll() {
    Object.keys(this).forEach(key => {
      if (this[key] instanceof Sound) {
        this[key].stop();
      }
    });
  }
}