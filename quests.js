const questList = document.querySelector("#quest-list");
const questError = document.querySelector("#quest-error");
const completedList = document.querySelector("#completed-list");
const completedEmpty = document.querySelector("#completed-empty");
const shareButton = document.querySelector("#share-completions");
const shareText = document.querySelector("#share-text");
const shareStatus = document.querySelector("#share-status");

document.querySelector("#return-home").addEventListener("click", () => {
  if (window.confirm("Return to the main page? Any active quest progress will be lost, and spent HUSS will not be refunded.")) {
    window.location.href = "index.html";
  }
});

shareButton.addEventListener("click", shareCompletions);

initialize().catch((error) => {
  showQuestError("Quests could not be loaded. Please try again.");
  console.error("Daily Huss could not load quests.", error);
});

async function initialize() {
  let state;
  try {
    state = window.DailyHussState.load();
  } catch (error) {
    showQuestError("Your saved HUSS progress could not be read.");
    console.error("Daily Huss could not read player progress.", error);
    return;
  }

  updatePlayerStatus(state);

  const response = await fetch("quests.json");
  if (!response.ok) {
    throw new Error(`Quest data request failed with status ${response.status}.`);
  }
  const catalog = await response.json();
  if (
    catalog === null
    || !Array.isArray(catalog.quests)
    || !catalog.quests.every(isQuestSummary)
  ) {
    throw new Error("Quest data has an unexpected format.");
  }

  renderQuestList(catalog.quests, state);
  renderCompletedQuests(state);
}

function isQuestSummary(quest) {
  return quest !== null
    && typeof quest === "object"
    && typeof quest.id === "string"
    && typeof quest.title === "string"
    && typeof quest.description === "string"
    && Number.isInteger(quest.requiredLevel)
    && quest.requiredLevel >= 1
    && Number.isInteger(quest.levelReward)
    && quest.levelReward >= 0;
}

function updatePlayerStatus(state) {
  document.querySelector("#huss-points").textContent = String(state.points);
  document.querySelector("#player-level").textContent = String(state.level);
}

function renderQuestList(quests, state) {
  questList.replaceChildren();

  for (const quest of quests) {
    const card = document.createElement("article");
    card.className = "quest-card";

    const heading = document.createElement("h2");
    heading.textContent = quest.title;

    const description = document.createElement("p");
    description.textContent = quest.description;

    const details = document.createElement("p");
    details.className = "quest-meta";
    details.textContent = `Requires level ${quest.requiredLevel} · Victory grants ${quest.levelReward} level`;

    const completed = state.completedQuests.some((record) => record.id === quest.id);
    if (completed) {
      const badge = document.createElement("span");
      badge.className = "completed-badge";
      badge.textContent = "COMPLETED";
      card.append(badge);
    }

    const button = document.createElement("button");
    button.className = "add-button";
    button.type = "button";
    button.disabled = state.level < quest.requiredLevel;
    button.textContent = button.disabled
      ? `Requires level ${quest.requiredLevel}`
      : completed
        ? "Replay quest"
        : "Start quest";
    button.addEventListener("click", () => {
      window.location.href = `adventure.html?quest=${encodeURIComponent(quest.id)}`;
    });

    card.append(heading, description, details, button);
    questList.append(card);
  }
}

function renderCompletedQuests(state) {
  completedList.replaceChildren();
  completedEmpty.hidden = state.completedQuests.length > 0;
  shareButton.hidden = state.completedQuests.length === 0;

  for (const record of state.completedQuests) {
    const item = document.createElement("li");
    const date = new Date(record.completedAt);
    const dateText = Number.isNaN(date.getTime())
      ? ""
      : ` · ${new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date)}`;
    item.textContent = `${record.title}${dateText}`;
    completedList.append(item);
  }
}

async function shareCompletions() {
  let state;
  try {
    state = window.DailyHussState.load();
  } catch (error) {
    shareStatus.textContent = "Your saved completions could not be read.";
    shareStatus.hidden = false;
    console.error("Daily Huss could not read quest completions for sharing.", error);
    return;
  }

  const completedTitles = state.completedQuests.map((record) => record.title);
  if (completedTitles.length === 0) return;

  const message = [
    `Daily Huss — Level ${state.level}`,
    "Quests completed:",
    ...completedTitles.map((title) => `- ${title}`),
  ].join("\n");

  try {
    if (typeof navigator.share === "function") {
      await navigator.share({ title: "My Daily Huss quests", text: message });
      shareStatus.textContent = "Quest completions shared.";
      shareStatus.hidden = false;
      return;
    }
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(message);
      shareStatus.textContent = "Quest completions copied.";
      shareStatus.hidden = false;
      return;
    }
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Daily Huss could not share quest completions.", error);
  }

  shareText.value = message;
  shareText.hidden = false;
  shareText.focus();
  shareText.select();
  shareStatus.textContent = "Copy the selected text to share your completions.";
  shareStatus.hidden = false;
}

function showQuestError(message) {
  questError.textContent = message;
  questError.hidden = false;
}
