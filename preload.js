const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kampoApi", {
  getCategories: () => ipcRenderer.invoke("quiz:get-categories"),
  getWordsForCategories: (categoryIds) =>
    ipcRenderer.invoke("quiz:get-words-for-categories", categoryIds),
  adminGetData: () => ipcRenderer.invoke("admin:get-data"),
  adminAddCategory: (name) => ipcRenderer.invoke("admin:add-category", name),
  adminUpdateCategory: (id, name) =>
    ipcRenderer.invoke("admin:update-category", { id, name }),
  adminDeleteCategory: (id) => ipcRenderer.invoke("admin:delete-category", id),
  adminAddWord: (text, correctCategoryId) =>
    ipcRenderer.invoke("admin:add-word", { text, correctCategoryId }),
  adminUpdateWord: (id, text, correctCategoryId) =>
    ipcRenderer.invoke("admin:update-word", { id, text, correctCategoryId }),
  adminDeleteWord: (id) => ipcRenderer.invoke("admin:delete-word", id)
});
