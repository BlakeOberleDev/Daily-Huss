(function () {
  const STORAGE_KEY = "daily-huss-game-state";
  const DAILY_TASK_IDS = ["bible", "active", "book", "clean", "schoolwork"];

  function toDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function isValidDateKey(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const date = new Date(`${value}T00:00:00`);
    return !Number.isNaN(date.getTime()) && toDateKey(date) === value;
  }

  function isValidQuestRecord(record) {
    return record !== null
      && typeof record === "object"
      && typeof record.id === "string"
      && typeof record.title === "string"
      && typeof record.completedAt === "string"
      && !Number.isNaN(Date.parse(record.completedAt));
  }

  function isValidState(state) {
    return state !== null
      && typeof state === "object"
      && Number.isInteger(state.points)
      && Number.isInteger(state.level)
      && state.level >= 1
      && isValidDateKey(state.dailyDate)
      && Array.isArray(state.completedDailyTasks)
      && state.completedDailyTasks.every((id) => DAILY_TASK_IDS.includes(id))
      && Array.isArray(state.completedQuests)
      && state.completedQuests.every(isValidQuestRecord);
  }

  function createDefaultState() {
    return {
      points: 0,
      level: 1,
      dailyDate: toDateKey(new Date()),
      completedDailyTasks: [],
      completedQuests: [],
    };
  }

  function load() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return createDefaultState();

    const parsed = JSON.parse(saved);
    if (parsed === null || typeof parsed !== "object") {
      throw new Error("Saved HUSS progress has an unexpected format.");
    }

    const state = {
      ...parsed,
      level: parsed.level === undefined ? 1 : parsed.level,
      completedQuests: parsed.completedQuests === undefined
        ? []
        : parsed.completedQuests,
    };
    if (!isValidState(state)) {
      throw new Error("Saved HUSS progress has an unexpected format.");
    }

    const today = toDateKey(new Date());
    if (state.dailyDate !== today) {
      state.dailyDate = today;
      state.completedDailyTasks = [];
    }
    return state;
  }

  function save(state) {
    if (!isValidState(state)) {
      throw new Error("Refusing to save invalid HUSS progress.");
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  window.DailyHussState = { load, save };
})();
