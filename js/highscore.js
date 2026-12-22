/** @type {string} localStorage key of the highscore list */
const HIGHSCORE_KEY = "el-pollo-loco-highscores";
/** @type {number} Number of stored highscores */
const HIGHSCORE_LIMIT = 10;
/** @type {{score: number, seconds: number}|null} Result waiting for a name */
let pendingResult = null;

/**
 * Loads the stored highscores.
 * @returns {{name: string, score: number, seconds: number}[]} Sorted highscores.
 */
function loadHighscores() {
  try {
    return JSON.parse(localStorage.getItem(HIGHSCORE_KEY)) || [];
  } catch {
    return [];
  }
}

/**
 * Checks if a score is good enough for the top 10.
 * @param {number} playerScore - Reached score.
 * @returns {boolean}
 */
function isTopTenScore(playerScore) {
  const HIGHSCORES = loadHighscores();
  if (playerScore <= 0) return false;
  return HIGHSCORES.length < HIGHSCORE_LIMIT || playerScore > HIGHSCORES[HIGHSCORE_LIMIT - 1].score;
}

/**
 * Asks for the player name if the score is a top 10 score, otherwise shows the table.
 * @param {number} playerScore - Reached score.
 * @param {number} playedSeconds - Played time in seconds.
 */
function openHighscore(playerScore, playedSeconds) {
  if (!isTopTenScore(playerScore)) return showHighscoreBoard(null);
  pendingResult = { score: playerScore, seconds: playedSeconds };
  document.getElementById("player-name").value = "";
  document.getElementById("name-dialog").showModal();
}

/**
 * Saves the pending result with the entered name and shows the table.
 * @param {SubmitEvent} event - Submit event of the name form.
 */
function submitHighscore(event) {
  event.preventDefault();
  const PLAYER_NAME = document.getElementById("player-name").value.trim() || "Pepe";
  const NEW_ENTRY = { name: PLAYER_NAME, ...pendingResult };
  const HIGHSCORES = [...loadHighscores(), NEW_ENTRY].sort((a, b) => b.score - a.score);
  localStorage.setItem(HIGHSCORE_KEY, JSON.stringify(HIGHSCORES.slice(0, HIGHSCORE_LIMIT)));
  document.getElementById("name-dialog").close();
  showHighscoreBoard(NEW_ENTRY);
}

/**
 * Fills the top 10 table and shows it together with the menu.
 * @param {Object|null} newEntry - Entry to highlight, null if none.
 */
function showHighscoreBoard(newEntry) {
  const TABLE_BODY = document.getElementById("highscore-rows");
  TABLE_BODY.replaceChildren(...createHighscoreRows(newEntry));
  ["winScreen", "loseScreen"].forEach((id) => document.getElementById(id).classList.add("d-none"));
  document.getElementById("highscore-board").classList.remove("d-none");
  document.getElementById("menu").classList.remove("d-none");
}

/**
 * Creates the rows for the table, or one hint row if the list is empty.
 * @param {Object|null} newEntry - Entry to highlight, null if none.
 * @returns {HTMLTableRowElement[]}
 */
function createHighscoreRows(newEntry) {
  const HIGHSCORES = loadHighscores();
  if (HIGHSCORES.length === 0) return [createHintRow("No entries yet")];
  return HIGHSCORES.map((entry, index) =>
    createHighscoreRow(entry, index, entry.name === newEntry?.name && entry.score === newEntry?.score));
}

/**
 * Creates one table row with a single cell over all columns.
 * @param {string} hintText - Text to show.
 * @returns {HTMLTableRowElement}
 */
function createHintRow(hintText) {
  const TABLE_ROW = document.createElement("tr");
  const TABLE_CELL = document.createElement("td");
  TABLE_CELL.colSpan = 4;
  TABLE_CELL.textContent = hintText;
  TABLE_ROW.appendChild(TABLE_CELL);
  return TABLE_ROW;
}

/**
 * Creates one table row. textContent keeps entered names from being read as HTML.
 * @param {{name: string, score: number, seconds: number}} entry - Highscore entry.
 * @param {number} index - Position in the list.
 * @param {boolean} isNewEntry - Highlights the row if true.
 * @returns {HTMLTableRowElement}
 */
function createHighscoreRow(entry, index, isNewEntry) {
  const TABLE_ROW = document.createElement("tr");
  const CELL_VALUES = [index + 1, entry.name, entry.score, formatSeconds(entry.seconds)];
  CELL_VALUES.forEach((cellValue) => {
    const TABLE_CELL = document.createElement("td");
    TABLE_CELL.textContent = cellValue;
    TABLE_ROW.appendChild(TABLE_CELL);
  });
  if (isNewEntry) TABLE_ROW.classList.add("new-entry");
  return TABLE_ROW;
}

/**
 * Formats seconds as minutes:seconds.
 * @param {number} totalSeconds - Time in seconds.
 * @returns {string}
 */
function formatSeconds(totalSeconds) {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}
