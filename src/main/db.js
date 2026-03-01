const fs = require("node:fs");
const path = require("node:path");
const { app } = require("electron");
const initSqlJs = require("sql.js");

let SQL = null;
let sqlite = null;
let dbFilePath = null;

function getDbFilePath() {
  if (!app.isPackaged) {
    return path.join(app.getAppPath(), "data", "kampoquiz.db");
  }

  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return path.join(process.env.PORTABLE_EXECUTABLE_DIR, "kampoquiz.db");
  }

  return path.join(path.dirname(app.getPath("exe")), "kampoquiz.db");
}

function ensureDbDirectory(filePath) {
  const directory = path.dirname(filePath);
  fs.mkdirSync(directory, { recursive: true });
}

function persistDatabase() {
  if (!sqlite || !dbFilePath) {
    return;
  }

  const data = sqlite.export();
  fs.writeFileSync(dbFilePath, Buffer.from(data));
}

function all(query, params = []) {
  const statement = sqlite.prepare(query);
  statement.bind(params);
  const rows = [];

  while (statement.step()) {
    rows.push(statement.getAsObject());
  }

  statement.free();
  return rows;
}

function get(query, params = []) {
  const rows = all(query, params);
  return rows[0] || null;
}

function write(query, params = []) {
  sqlite.run(query, params);
  persistDatabase();
}

function seedIfEmpty() {
  const countRow = get("SELECT COUNT(*) AS count FROM categories");
  const categoryCount = Number(countRow ? countRow.count : 0);

  if (categoryCount > 0) {
    return;
  }

  sqlite.run("BEGIN TRANSACTION");
  try {
    sqlite.run("INSERT INTO categories (name, sort_order) VALUES (?, ?)", [
      "A group",
      0
    ]);
    sqlite.run("INSERT INTO categories (name, sort_order) VALUES (?, ?)", [
      "B group",
      1
    ]);

    const categoryA = get("SELECT id FROM categories WHERE name = ?", ["A group"]).id;
    const categoryB = get("SELECT id FROM categories WHERE name = ?", ["B group"]).id;

    sqlite.run(
      "INSERT INTO words (text, correct_category_id, sort_order) VALUES (?, ?, ?)",
      ["桂枝", categoryA, 0]
    );
    sqlite.run(
      "INSERT INTO words (text, correct_category_id, sort_order) VALUES (?, ?, ?)",
      ["生姜", categoryA, 1]
    );
    sqlite.run(
      "INSERT INTO words (text, correct_category_id, sort_order) VALUES (?, ?, ?)",
      ["当帰", categoryB, 2]
    );
    sqlite.run(
      "INSERT INTO words (text, correct_category_id, sort_order) VALUES (?, ?, ?)",
      ["人参", categoryB, 3]
    );

    sqlite.run("COMMIT");
    persistDatabase();
  } catch (error) {
    sqlite.run("ROLLBACK");
    throw error;
  }
}

async function initDatabase() {
  if (sqlite) {
    return;
  }

  const wasmDirectory = path.dirname(require.resolve("sql.js/dist/sql-wasm.js"));
  SQL = await initSqlJs({
    locateFile: (file) => path.join(wasmDirectory, file)
  });

  dbFilePath = getDbFilePath();
  ensureDbDirectory(dbFilePath);

  const dbBytes = fs.existsSync(dbFilePath) ? fs.readFileSync(dbFilePath) : null;
  sqlite = dbBytes ? new SQL.Database(dbBytes) : new SQL.Database();

  sqlite.run("PRAGMA foreign_keys = ON");
  sqlite.run(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0
    )
  `);
  sqlite.run(`
    CREATE TABLE IF NOT EXISTS words (
      id INTEGER PRIMARY KEY,
      text TEXT NOT NULL,
      correct_category_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (correct_category_id) REFERENCES categories(id) ON DELETE RESTRICT
    )
  `);

  seedIfEmpty();
  persistDatabase();
}

function getCategories() {
  return all(
    "SELECT id, name, sort_order FROM categories ORDER BY sort_order ASC, id ASC"
  );
}

function getWordsForCategoryIds(categoryIds) {
  if (!Array.isArray(categoryIds) || categoryIds.length === 0) {
    return [];
  }

  const placeholders = categoryIds.map(() => "?").join(", ");
  return all(
    `
      SELECT id, text, correct_category_id, sort_order
      FROM words
      WHERE correct_category_id IN (${placeholders})
      ORDER BY sort_order ASC, id ASC
    `,
    categoryIds
  );
}

function getAllWords() {
  return all(
    `
      SELECT w.id, w.text, w.correct_category_id, w.sort_order, c.name AS category_name
      FROM words w
      JOIN categories c ON c.id = w.correct_category_id
      ORDER BY w.sort_order ASC, w.id ASC
    `
  );
}

function getAdminData() {
  return {
    categories: getCategories(),
    words: getAllWords()
  };
}

function addCategory(name) {
  const normalizedName = String(name || "").trim();
  if (!normalizedName) {
    throw new Error("Category name is required.");
  }

  write(
    `
      INSERT INTO categories (name, sort_order)
      VALUES (?, COALESCE((SELECT MAX(sort_order) + 1 FROM categories), 0))
    `,
    [normalizedName]
  );
}

function updateCategory(id, name) {
  const normalizedId = Number(id);
  const normalizedName = String(name || "").trim();
  if (!normalizedId || !normalizedName) {
    throw new Error("Valid category id and name are required.");
  }

  write("UPDATE categories SET name = ? WHERE id = ?", [normalizedName, normalizedId]);
}

function deleteCategory(id) {
  const normalizedId = Number(id);
  if (!normalizedId) {
    throw new Error("Valid category id is required.");
  }

  write("DELETE FROM categories WHERE id = ?", [normalizedId]);
}

function addWord(text, correctCategoryId) {
  const normalizedText = String(text || "").trim();
  const normalizedCategoryId = Number(correctCategoryId);
  if (!normalizedText || !normalizedCategoryId) {
    throw new Error("Word text and category are required.");
  }

  write(
    `
      INSERT INTO words (text, correct_category_id, sort_order)
      VALUES (?, ?, COALESCE((SELECT MAX(sort_order) + 1 FROM words), 0))
    `,
    [normalizedText, normalizedCategoryId]
  );
}

function updateWord(id, text, correctCategoryId) {
  const normalizedId = Number(id);
  const normalizedText = String(text || "").trim();
  const normalizedCategoryId = Number(correctCategoryId);
  if (!normalizedId || !normalizedText || !normalizedCategoryId) {
    throw new Error("Valid word id, text, and category are required.");
  }

  write(
    "UPDATE words SET text = ?, correct_category_id = ? WHERE id = ?",
    [normalizedText, normalizedCategoryId, normalizedId]
  );
}

function deleteWord(id) {
  const normalizedId = Number(id);
  if (!normalizedId) {
    throw new Error("Valid word id is required.");
  }

  write("DELETE FROM words WHERE id = ?", [normalizedId]);
}

module.exports = {
  initDatabase,
  getCategories,
  getWordsForCategoryIds,
  getAdminData,
  addCategory,
  updateCategory,
  deleteCategory,
  addWord,
  updateWord,
  deleteWord
};
