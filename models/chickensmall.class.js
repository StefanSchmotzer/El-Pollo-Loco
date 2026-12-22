/**
 * Represents a small chicken (chicks = Chickensmall) enemy.
 * @extends MovableObject
 */
class Chickensmall extends MovableObject {
  width = 40;
  height = 40;
  offset = { top: 5, bottom: 0, left: 0, right: 0 };
  IMAGES_WALKING = [
    'assets/img/3_enemies_chicken/chicken_small/1_walk/1_w.png',
    'assets/img/3_enemies_chicken/chicken_small/1_walk/2_w.png',
    'assets/img/3_enemies_chicken/chicken_small/1_walk/3_w.png'
  ];
  IMAGE_DEAD = 'assets/img/3_enemies_chicken/chicken_small/2_dead/dead.png';

  /**
   * Creates an instance of Chicks.
   * @param {number} x - The initial horizontal position.
   */
  constructor(x) {
    super().loadImage(this.IMAGES_WALKING[0]);
    this.loadImages(this.IMAGES_WALKING);
    this.groundLevel = 370;
    this.y = 370;
    this.isDead = false;
    this.x = x;
    this.speed = 0.05 + Math.random() * 0.75;
  }

  /**
   * Initializes behavior loops: movement and animations.
   */
  animate() {
    addGameTask(this, () => this.handleMovement(), 1000 / 60);
    addGameTask(this, () => this.handleVisuals(), 120);
  }

  /**
   * Manages horizontal movement and respawning logic.
   */
  handleMovement() {
    if (!this.isDead) {
      this.moveLeft();
      if (this.x < -200) {
        this.x = 3000 + Math.random() * 100;
      }
    }
  }

  /**
   * Manages the switching between walking and dead images.
   */
  handleVisuals() {
    if (this.isDead) {
      this.loadImage(this.IMAGE_DEAD);
    } else {
      this.playAnimation(this.IMAGES_WALKING);
    }
  }
}
