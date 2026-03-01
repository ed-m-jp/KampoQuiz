const state = {
  categories: [],
  adminWords: [],
  selectedCategoryIds: new Set(),
  exerciseWords: [],
  poolWordOrder: [],
  placements: new Map(),
  submitted: false
};

const MIN_SELECTED_CATEGORIES = 2;
const MAX_SELECTED_CATEGORIES = 5;

const elements = {
  showUserBtn: document.getElementById("show-user-btn"),
  showAdminBtn: document.getElementById("show-admin-btn"),
  userScreen: document.getElementById("user-screen"),
  adminScreen: document.getElementById("admin-screen"),
  selectorPanel: document.getElementById("selector-panel"),
  categorySelectorList: document.getElementById("category-selector-list"),
  startExerciseBtn: document.getElementById("start-exercise-btn"),
  exercisePanel: document.getElementById("exercise-panel"),
  userMessage: document.getElementById("user-message"),
  poolDropzone: document.getElementById("pool-dropzone"),
  categoriesContainer: document.getElementById("categories-container"),
  changeCategoriesBtn: document.getElementById("change-categories-btn"),
  showAnswersBtn: document.getElementById("show-answers-btn"),
  resetBtn: document.getElementById("reset-btn"),
  submitBtn: document.getElementById("submit-btn"),
  adminCategoriesList: document.getElementById("admin-categories-list"),
  adminWordsList: document.getElementById("admin-words-list"),
  newCategoryName: document.getElementById("new-category-name"),
  addCategoryBtn: document.getElementById("add-category-btn"),
  newWordText: document.getElementById("new-word-text"),
  newWordCategory: document.getElementById("new-word-category"),
  addWordBtn: document.getElementById("add-word-btn"),
  adminMessage: document.getElementById("admin-message")
};

function setUserMessage(message) {
  elements.userMessage.textContent = message || "";
}

function setAdminMessage(message) {
  elements.adminMessage.textContent = message || "";
}

function setActiveMode(mode) {
  const isUser = mode === "user";
  elements.userScreen.classList.toggle("hidden", !isUser);
  elements.adminScreen.classList.toggle("hidden", isUser);
  elements.showUserBtn.classList.toggle("active", isUser);
  elements.showAdminBtn.classList.toggle("active", !isUser);
}

function clearExerciseState() {
  state.exerciseWords = [];
  state.poolWordOrder = [];
  state.placements = new Map();
  state.submitted = false;
  elements.exercisePanel.classList.add("hidden");
  elements.selectorPanel.classList.remove("hidden");
  elements.poolDropzone.innerHTML = "";
  elements.categoriesContainer.innerHTML = "";
  elements.submitBtn.disabled = true;
}

function reconcileSelectedCategories() {
  const validIds = new Set(state.categories.map((category) => category.id));
  const currentSelected = Array.from(state.selectedCategoryIds);
  state.selectedCategoryIds = new Set(currentSelected.filter((id) => validIds.has(id)));
}

async function loadData() {
  const data = await window.kampoApi.adminGetData();
  state.categories = data.categories;
  state.adminWords = data.words;
  reconcileSelectedCategories();
}

function renderCategorySelector() {
  elements.categorySelectorList.innerHTML = "";

  if (state.categories.length < MIN_SELECTED_CATEGORIES) {
    elements.startExerciseBtn.disabled = true;
    setUserMessage("At least 2 categories are required. Add categories in Admin mode.");
    return;
  }

  setUserMessage("");

  state.categories.forEach((category) => {
    const item = document.createElement("label");
    item.className = "selector-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = String(category.id);
    checkbox.checked = state.selectedCategoryIds.has(category.id);
    checkbox.addEventListener("change", () => {
      const id = Number(checkbox.value);
      if (checkbox.checked) {
        if (state.selectedCategoryIds.size >= MAX_SELECTED_CATEGORIES) {
          checkbox.checked = false;
          setUserMessage("You can select up to 5 categories.");
          return;
        }
        state.selectedCategoryIds.add(id);
      } else {
        state.selectedCategoryIds.delete(id);
      }
      refreshStartButtonState();
      setUserMessage("");
    });

    item.appendChild(checkbox);
    item.append(document.createTextNode(category.name));
    elements.categorySelectorList.appendChild(item);
  });

  refreshStartButtonState();
}

function refreshStartButtonState() {
  elements.startExerciseBtn.disabled =
    state.selectedCategoryIds.size < MIN_SELECTED_CATEGORIES ||
    state.selectedCategoryIds.size > MAX_SELECTED_CATEGORIES;
}

function createWordChip(word, isWrong) {
  const chip = document.createElement("div");
  chip.className = "word-chip";
  if (isWrong) {
    chip.classList.add("wrong");
  }
  chip.draggable = true;
  chip.dataset.wordId = String(word.id);
  chip.textContent = word.text;
  chip.addEventListener("dragstart", (event) => {
    event.dataTransfer.setData("text/plain", String(word.id));
  });
  return chip;
}

function shuffleInPlace(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}

function randomizePoolOrder() {
  state.poolWordOrder = state.exerciseWords.map((word) => word.id);
  shuffleInPlace(state.poolWordOrder);
}

function wireDropzone(dropzone) {
  if (dropzone.dataset.wired === "1") {
    return;
  }
  dropzone.dataset.wired = "1";

  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("over");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("over");
  });

  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("over");
    const wordId = Number(event.dataTransfer.getData("text/plain"));
    if (!wordId) {
      return;
    }

    const target = dropzone.dataset.categoryId;
    const categoryId = target ? Number(target) : null;
    state.placements.set(wordId, categoryId);
    state.submitted = false;
    renderExercise();
  });
}

function renderExercise() {
  elements.poolDropzone.innerHTML = "";
  elements.categoriesContainer.innerHTML = "";

  const selectedIds = Array.from(state.selectedCategoryIds);
  const selectedCategories = state.categories.filter((category) =>
    selectedIds.includes(category.id)
  );

  const wordsById = new Map(state.exerciseWords.map((word) => [word.id, word]));
  const poolWords = state.poolWordOrder
    .map((wordId) => wordsById.get(wordId))
    .filter((word) => word && !state.placements.get(word.id));
  poolWords.forEach((word) => {
    const wrong =
      state.submitted &&
      state.placements.get(word.id) &&
      state.placements.get(word.id) !== word.correct_category_id;
    elements.poolDropzone.appendChild(createWordChip(word, wrong));
  });
  wireDropzone(elements.poolDropzone);

  selectedCategories.forEach((category) => {
    const card = document.createElement("div");
    card.className = "category-card";

    const title = document.createElement("h3");
    title.textContent = category.name;
    card.appendChild(title);

    const dropzone = document.createElement("div");
    dropzone.className = "dropzone";
    dropzone.dataset.categoryId = String(category.id);

    const wordsInCategory = state.exerciseWords.filter(
      (word) => state.placements.get(word.id) === category.id
    );

    wordsInCategory.forEach((word) => {
      const wrong = state.submitted && category.id !== word.correct_category_id;
      dropzone.appendChild(createWordChip(word, wrong));
    });

    wireDropzone(dropzone);
    card.appendChild(dropzone);
    elements.categoriesContainer.appendChild(card);
  });

  elements.submitBtn.disabled = poolWords.length > 0 || state.exerciseWords.length === 0;

  if (state.submitted) {
    const wrongCount = state.exerciseWords.filter((word) => {
      const placement = state.placements.get(word.id);
      return placement !== word.correct_category_id;
    }).length;
    setUserMessage(wrongCount > 0 ? `Wrong answers: ${wrongCount}` : "All correct.");
  } else {
    setUserMessage("");
  }
}

async function startExercise() {
  if (
    state.selectedCategoryIds.size < MIN_SELECTED_CATEGORIES ||
    state.selectedCategoryIds.size > MAX_SELECTED_CATEGORIES
  ) {
    setUserMessage("Please select between 2 and 5 categories.");
    return;
  }

  const selectedIds = Array.from(state.selectedCategoryIds);
  state.exerciseWords = await window.kampoApi.getWordsForCategories(selectedIds);
  randomizePoolOrder();
  state.placements = new Map(
    state.exerciseWords.map((word) => [word.id, null])
  );
  state.submitted = false;
  elements.selectorPanel.classList.add("hidden");
  elements.exercisePanel.classList.remove("hidden");

  if (state.exerciseWords.length === 0) {
    setUserMessage("No words found for the selected categories.");
  }

  renderExercise();
}

function renderAdminCategories() {
  elements.adminCategoriesList.innerHTML = "";

  state.categories.forEach((category) => {
    const row = document.createElement("div");
    row.className = "admin-row";

    const input = document.createElement("input");
    input.type = "text";
    input.value = category.name;
    input.dataset.id = String(category.id);

    const save = document.createElement("button");
    save.textContent = "Save";
    save.dataset.action = "save-category";
    save.dataset.id = String(category.id);

    const remove = document.createElement("button");
    remove.textContent = "Delete";
    remove.className = "delete-btn";
    remove.dataset.action = "delete-category";
    remove.dataset.id = String(category.id);

    row.appendChild(input);
    row.appendChild(save);
    row.appendChild(remove);
    elements.adminCategoriesList.appendChild(row);
  });
}

function createCategorySelect(selectedId) {
  const select = document.createElement("select");
  state.categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = String(category.id);
    option.textContent = category.name;
    if (Number(selectedId) === category.id) {
      option.selected = true;
    }
    select.appendChild(option);
  });
  return select;
}

function renderAdminWords() {
  elements.adminWordsList.innerHTML = "";
  elements.newWordCategory.innerHTML = "";

  state.categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = String(category.id);
    option.textContent = category.name;
    elements.newWordCategory.appendChild(option);
  });

  state.adminWords.forEach((word) => {
    const row = document.createElement("div");
    row.className = "admin-word-row";

    const wordInput = document.createElement("input");
    wordInput.type = "text";
    wordInput.value = word.text;
    wordInput.dataset.id = String(word.id);
    wordInput.dataset.role = "word-text";

    const select = createCategorySelect(word.correct_category_id);
    select.dataset.id = String(word.id);
    select.dataset.role = "word-category";

    const save = document.createElement("button");
    save.textContent = "Save";
    save.dataset.action = "save-word";
    save.dataset.id = String(word.id);

    const remove = document.createElement("button");
    remove.textContent = "Delete";
    remove.className = "delete-btn";
    remove.dataset.action = "delete-word";
    remove.dataset.id = String(word.id);

    row.appendChild(wordInput);
    row.appendChild(select);
    row.appendChild(save);
    row.appendChild(remove);
    elements.adminWordsList.appendChild(row);
  });
}

function renderAdmin() {
  renderAdminCategories();
  renderAdminWords();
}

async function refreshAllViews() {
  await loadData();
  renderCategorySelector();
  renderAdmin();
  clearExerciseState();
}

function setupEvents() {
  elements.showUserBtn.addEventListener("click", () => setActiveMode("user"));
  elements.showAdminBtn.addEventListener("click", () => setActiveMode("admin"));

  elements.startExerciseBtn.addEventListener("click", async () => {
    try {
      await startExercise();
    } catch (error) {
      setUserMessage(error.message || "Failed to start exercise.");
    }
  });

  elements.changeCategoriesBtn.addEventListener("click", () => {
    clearExerciseState();
  });

  elements.showAnswersBtn.addEventListener("click", () => {
    state.exerciseWords.forEach((word) => {
      state.placements.set(word.id, word.correct_category_id);
    });
    state.submitted = true;
    renderExercise();
  });

  elements.resetBtn.addEventListener("click", () => {
    randomizePoolOrder();
    state.placements = new Map(
      state.exerciseWords.map((word) => [word.id, null])
    );
    state.submitted = false;
    renderExercise();
  });

  elements.submitBtn.addEventListener("click", () => {
    state.submitted = true;
    renderExercise();
  });

  elements.addCategoryBtn.addEventListener("click", async () => {
    try {
      setAdminMessage("");
      await window.kampoApi.adminAddCategory(elements.newCategoryName.value);
      elements.newCategoryName.value = "";
      await refreshAllViews();
      setAdminMessage("Category added.");
    } catch (error) {
      setAdminMessage(error.message || "Failed to add category.");
    }
  });

  elements.adminCategoriesList.addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    if (!button) {
      return;
    }

    const id = Number(button.dataset.id);
    const action = button.dataset.action;
    try {
      setAdminMessage("");
      if (action === "save-category") {
        const input = elements.adminCategoriesList.querySelector(
          `input[data-id="${id}"]`
        );
        await window.kampoApi.adminUpdateCategory(id, input.value);
        await refreshAllViews();
        setAdminMessage("Category updated.");
      } else if (action === "delete-category") {
        await window.kampoApi.adminDeleteCategory(id);
        await refreshAllViews();
        setAdminMessage("Category deleted.");
      }
    } catch (error) {
      setAdminMessage(error.message || "Category operation failed.");
    }
  });

  elements.addWordBtn.addEventListener("click", async () => {
    try {
      setAdminMessage("");
      await window.kampoApi.adminAddWord(
        elements.newWordText.value,
        Number(elements.newWordCategory.value)
      );
      elements.newWordText.value = "";
      await refreshAllViews();
      setAdminMessage("Word added.");
    } catch (error) {
      setAdminMessage(error.message || "Failed to add word.");
    }
  });

  elements.adminWordsList.addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    if (!button) {
      return;
    }

    const id = Number(button.dataset.id);
    const action = button.dataset.action;
    try {
      setAdminMessage("");
      if (action === "save-word") {
        const textInput = elements.adminWordsList.querySelector(
          `input[data-role="word-text"][data-id="${id}"]`
        );
        const categorySelect = elements.adminWordsList.querySelector(
          `select[data-role="word-category"][data-id="${id}"]`
        );
        await window.kampoApi.adminUpdateWord(
          id,
          textInput.value,
          Number(categorySelect.value)
        );
        await refreshAllViews();
        setAdminMessage("Word updated.");
      } else if (action === "delete-word") {
        await window.kampoApi.adminDeleteWord(id);
        await refreshAllViews();
        setAdminMessage("Word deleted.");
      }
    } catch (error) {
      setAdminMessage(error.message || "Word operation failed.");
    }
  });
}

async function bootstrap() {
  setActiveMode("user");
  setupEvents();
  try {
    await loadData();
    renderCategorySelector();
    renderAdmin();
  } catch (error) {
    setUserMessage(error.message || "Failed to load initial data.");
  }
}

bootstrap();
