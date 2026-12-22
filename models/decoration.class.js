/**
 * Christmas decoration standing in the snow (tree, snowman, presents).
 * @extends DrawableObject
 */
class Decoration extends DrawableObject {
  /**
   * Places the decoration on the ground; its lower edge sinks a little into the snow.
   * @param {string} path - Image path.
   * @param {number} x - World x position.
   * @param {number} size - Width and height in pixels (all images are square).
   */
  constructor(path, x, size) {
    super();
    this.loadImage(path);
    this.x = x;
    this.width = size;
    this.height = size;
    this.y = 416 - size;
  }
}
