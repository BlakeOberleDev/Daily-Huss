const STORAGE_KEY = "daily-huss-tasks";
const GAME_STATE_KEY = "daily-huss-game-state";
const HUSS_PER_TASK = 1;
const DAILY_HUSS_POINTS = 15;
const DAILY_TASKS = [
  { id: "bible", title: "Read your Bible for 20+ minutes" },
  { id: "active", title: "Get active for 30 Minutes" },
  { id: "book", title: "Read 10 pages/one chapter of a book" },
  { id: "clean", title: "Clean something for 30 minutes" },
  { id: "schoolwork", title: "1 hour of schoolwork" },
];

const taskForm = document.querySelector("#task-form");
const taskTitleInput = document.querySelector("#task-title");
const taskDateInput = document.querySelector("#task-date");
const taskList = document.querySelector("#task-list");
const dailyTaskList = document.querySelector("#daily-task-list");
const taskCount = document.querySelector("#task-count");
const formError = document.querySelector("#form-error");
const scoreNumber = document.querySelector("#score-number");

let today = new Date();
let todayKey = toDateKey(today);
let activeTasks = loadTasks();
let completedTasks = [];
let gameState = loadGameState();

document.querySelector("#today-date").textContent = new Intl.DateTimeFormat(
  undefined,
  { weekday: "short", month: "short", day: "numeric" },
).format(today);
taskDateInput.min = todayKey;

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  formError.hidden = true;

  const title = taskTitleInput.value.trim();
  const dueDate = taskDateInput.value;
  if (!title || !dueDate) {
    showError("Enter a task title and due date.");
    return;
  }

  if (!isValidDateKey(dueDate)) {
    showError("Choose a valid due date.");
    return;
  }

  const task = {
    id: createId(),
    title,
    dueDate,
  };
  activeTasks.push(task);

  try {
    saveTasks();
  } catch (error) {
    activeTasks.pop();
    showError("Couldn’t save your task in this browser. Check your storage settings and try again.");
    console.error("Daily Huss could not save tasks to local storage.", error);
    return;
  }

  taskForm.reset();
  render();
  scheduleDayRollover();

  window.addEventListener("focus", renderIfDateChanged);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) renderIfDateChanged();
  });

  function renderIfDateChanged() {
    if (toDateKey(new Date()) !== todayKey) render();
  }

  function scheduleDayRollover() {
    const now = new Date();
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    window.setTimeout(() => {
      render();
      scheduleDayRollover();
    }, nextDay.getTime() - now.getTime());
  }
  taskTitleInput.focus();
});

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isTask)) {
      throw new Error("Saved tasks have an unexpected format.");
    }

    return parsed;
  } catch (error) {
    showError("Your saved tasks couldn’t be read. They’re still in browser storage; clear the damaged task data to start fresh.");
    console.error("Daily Huss could not load tasks from local storage.", error);
    return [];
  }
}

function isTask(value) {
  return value !== null
    && typeof value === "object"
    && typeof value.id === "string"
    && typeof value.title === "string"
    && typeof value.dueDate === "string"
    && isValidDateKey(value.dueDate);
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(activeTasks));
}

function loadGameState() {
  const defaultState = {
    points: 0,
    dailyDate: todayKey,
    completedDailyTasks: [],
  };

  try {
    const saved = localStorage.getItem(GAME_STATE_KEY);
    if (saved === null) return defaultState;

    const parsed = JSON.parse(saved);
    if (
      parsed === null
      || typeof parsed !== "object"
      || !Number.isInteger(parsed.points)
      || parsed.points < 0
      || typeof parsed.dailyDate !== "string"
      || !isValidDateKey(parsed.dailyDate)
      || !Array.isArray(parsed.completedDailyTasks)
      || !parsed.completedDailyTasks.every(
        (id) => DAILY_TASKS.some((task) => task.id === id),
      )
    ) {
      throw new Error("Saved HUSS progress has an unexpected format.");
    }

    if (parsed.dailyDate === todayKey) return parsed;

    const resetState = {
      ...parsed,
      dailyDate: todayKey,
      completedDailyTasks: [],
    };
    try {
      localStorage.setItem(GAME_STATE_KEY, JSON.stringify(resetState));
    } catch (error) {
      showError("Couldn’t reset daily tasks in this browser. Check your storage settings and try again.");
      console.error("Daily Huss could not reset daily task progress.", error);
    }
    return resetState;
  } catch (error) {
    showError("Your saved HUSS points couldn’t be read. They’re still in browser storage; clear the damaged game data to start fresh.");
    console.error("Daily Huss could not load game progress from local storage.", error);
    return defaultState;
  }
}

function saveGameState() {
  localStorage.setItem(GAME_STATE_KEY, JSON.stringify(gameState));
}

function showError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && toDateKey(date) === value;
}

function formatDueDate(dateKey) {
  if (dateKey === todayKey) return "DUE TODAY";
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (dateKey === toDateKey(tomorrow)) return "DUE TOMORROW";

  const date = new Date(`${dateKey}T00:00:00`);
  return `DUE ${new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date).toUpperCase()}`;
}

function render() {
  refreshToday();
  const visibleTasks = [...activeTasks, ...completedTasks].sort((a, b) => {
    const dateOrder = a.dueDate.localeCompare(b.dueDate);
    return dateOrder || a.title.localeCompare(b.title);
  });

  taskCount.textContent = String(visibleTasks.length);
  scoreNumber.textContent = String(gameState.points);
  renderDailyTasks();
  taskList.replaceChildren();

  if (visibleTasks.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    emptyState.textContent = "No tasks yet.";
    taskList.append(emptyState);
    return;
  }

  for (const task of visibleTasks) {
    taskList.append(createTaskCard(task, completedTasks.includes(task)));
  }
}

function refreshToday() {
  const currentDate = new Date();
  const currentDateKey = toDateKey(currentDate);
  if (currentDateKey === todayKey) return;

  today = currentDate;
  todayKey = currentDateKey;
  gameState.dailyDate = todayKey;
  gameState.completedDailyTasks = [];
  taskDateInput.min = todayKey;
  document.querySelector("#today-date").textContent = new Intl.DateTimeFormat(
    undefined,
    { weekday: "short", month: "short", day: "numeric" },
  ).format(today);
}

function renderDailyTasks() {
  dailyTaskList.replaceChildren();

  for (const task of DAILY_TASKS) {
    const isComplete = gameState.completedDailyTasks.includes(task.id);
    const card = document.createElement("article");
    card.className = `task-card${isComplete ? " is-complete" : ""}`;

    const toggle = document.createElement("button");
    toggle.className = "task-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-pressed", String(isComplete));
    toggle.setAttribute(
      "aria-label",
      `${isComplete ? "Undo daily task" : "Complete daily task"}: ${task.title}`,
    );
    toggle.addEventListener("click", () => toggleDailyTask(task, isComplete));

    const details = document.createElement("span");
    details.className = "task-details";
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;
    details.append(title);

    const points = document.createElement("span");
    points.className = "task-points";
    points.textContent = `+${DAILY_HUSS_POINTS} HUSS`;
    card.append(toggle, details, points);
    dailyTaskList.append(card);
  }
}

function toggleDailyTask(task, isComplete) {
  refreshToday();
  const wasComplete = gameState.completedDailyTasks.includes(task.id);
  if (wasComplete !== isComplete) return;

  if (isComplete) {
    gameState.completedDailyTasks = gameState.completedDailyTasks.filter(
      (id) => id !== task.id,
    );
    gameState.points -= DAILY_HUSS_POINTS;
  } else {
    gameState.completedDailyTasks.push(task.id);
    gameState.points += DAILY_HUSS_POINTS;
  }

  try {
    saveGameState();
  } catch (error) {
    if (isComplete) {
      gameState.completedDailyTasks.push(task.id);
      gameState.points += DAILY_HUSS_POINTS;
    } else {
      gameState.completedDailyTasks = gameState.completedDailyTasks.filter(
        (id) => id !== task.id,
      );
      gameState.points -= DAILY_HUSS_POINTS;
    }
    showError("Couldn’t update your daily task and HUSS points in this browser. Check your storage settings and try again.");
    console.error("Daily Huss could not save daily task progress.", error);
  }

  render();
}

function createTaskCard(task, isComplete) {
  const card = document.createElement("article");
  card.className = `task-card${isComplete ? " is-complete" : ""}`;

  const toggle = document.createElement("button");
  toggle.className = "task-toggle";
  toggle.type = "button";
  toggle.setAttribute("aria-pressed", String(isComplete));
  toggle.setAttribute(
    "aria-label",
    `${isComplete ? "Mark as not done" : "Complete"}: ${task.title}`,
  );
  toggle.addEventListener("click", () => toggleTask(task, isComplete));

  const details = document.createElement("span");
  details.className = "task-details";
  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.title;

  const due = document.createElement("span");
  due.className = `task-due${!isComplete && task.dueDate < todayKey ? " is-overdue" : ""}`;
  due.textContent = formatDueDate(task.dueDate);
  details.append(title, due);

  const points = document.createElement("span");
  points.className = "task-points";
  points.textContent = `+${HUSS_PER_TASK} HUSS`;
  card.append(toggle, details, points);
  return card;
}

function toggleTask(task, isComplete) {
  refreshToday();
  const previousActiveTasks = [...activeTasks];
  const previousCompletedTasks = [...completedTasks];
  const previousPoints = gameState.points;

  if (isComplete) {
    completedTasks = completedTasks.filter((item) => item.id !== task.id);
    activeTasks.push(task);
    gameState.points -= HUSS_PER_TASK;
  } else {
    activeTasks = activeTasks.filter((item) => item.id !== task.id);
    completedTasks.push(task);
    gameState.points += HUSS_PER_TASK;
  }

  try {
    saveTasks();
    saveGameState();
  } catch (error) {
    activeTasks = previousActiveTasks;
    completedTasks = previousCompletedTasks;
    gameState.points = previousPoints;
    try {
      saveTasks();
      saveGameState();
    } catch (rollbackError) {
      console.error("Daily Huss could not restore task progress after a failed save.", rollbackError);
    }
    showError("Couldn’t update your tasks and HUSS points in this browser. Check your storage settings and try again.");
    console.error("Daily Huss could not update tasks in local storage.", error);
  }

  render();
}

render();
