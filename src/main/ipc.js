const { ipcMain } = require("electron");

function registerHandler(channel, handler) {
  try {
    ipcMain.removeHandler(channel);
  } catch (_error) {
    // Handler may not exist yet.
  }

  ipcMain.handle(channel, async (_event, payload) => {
    try {
      return await handler(payload);
    } catch (error) {
      throw new Error(error.message || "Unknown error");
    }
  });
}

module.exports = function registerIpc(db) {
  registerHandler("quiz:get-categories", async () => db.getCategories());

  registerHandler("quiz:get-words-for-categories", async (categoryIds) => {
    if (
      !Array.isArray(categoryIds) ||
      categoryIds.length < 2 ||
      categoryIds.length > 5
    ) {
      throw new Error("Select between 2 and 5 categories.");
    }

    const normalized = categoryIds.map((id) => Number(id));
    if (normalized.some((id) => !id)) {
      throw new Error("Invalid category ids.");
    }

    return db.getWordsForCategoryIds(normalized);
  });

  registerHandler("admin:get-data", async () => db.getAdminData());

  registerHandler("admin:add-category", async (name) => {
    db.addCategory(name);
    return db.getAdminData();
  });

  registerHandler("admin:update-category", async (payload) => {
    db.updateCategory(payload.id, payload.name);
    return db.getAdminData();
  });

  registerHandler("admin:delete-category", async (id) => {
    db.deleteCategory(id);
    return db.getAdminData();
  });

  registerHandler("admin:add-word", async (payload) => {
    db.addWord(payload.text, payload.correctCategoryId);
    return db.getAdminData();
  });

  registerHandler("admin:update-word", async (payload) => {
    db.updateWord(payload.id, payload.text, payload.correctCategoryId);
    return db.getAdminData();
  });

  registerHandler("admin:delete-word", async (id) => {
    db.deleteWord(id);
    return db.getAdminData();
  });
};
