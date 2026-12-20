const questTitle = document.querySelector("#quest-title");
const questDescription = document.querySelector("#quest-description");
const hussPoints = document.querySelector("#huss-points");
const playerLevel = document.querySelector("#player-level");
const nodeTitle = document.querySelector("#node-title");
const nodeText = document.querySelector("#node-text");
const choiceList = document.querySelector("#choice-list");
const adventureActions = document.querySelector("#adventure-actions");
const adventureError = document.querySelector("#adventure-error");
const adventureStatus = document.querySelector("#adventure-status");

let playerState;
let quest;
let flags = Object.create(null);
let runActive = true;

document.querySelector("#return-main").addEventListener("click", returnToMain);

initialize().catch((error) => {
  showError("This quest could not be loaded.");
  console.error("Daily Huss could not start the quest.", error);
});

async function initialize() {
  const questId = new URLSearchParams(window.location.search).get("quest");
  if (!questId) {
    showError("No quest was selected.");
    addReturnToQuestsButton(false);
    return;
  }

  try {
    playerState = window.DailyHussState.load();
  } catch (error) {
    showError("Your saved HUSS progress could not be read.");
    console.error("Daily Huss could not read player progress.", error);
    return;
  }

  updatePlayerStatus();
  const response = await fetch("quests.json");
  if (!response.ok) {
    throw new Error(`Quest data request failed with status ${response.status}.`);
  }
  const catalog = await response.json();
  if (catalog === null || !Array.isArray(catalog.quests)) {
    throw new Error("Quest catalog has an unexpected format.");
  }

  quest = catalog.quests.find((item) => item.id === questId);
  if (!isValidQuest(quest)) {
    throw new Error(`Quest "${questId}" is missing or invalid.`);
  }

  questTitle.textContent = quest.title;
  questDescription.textContent = quest.description;

  if (playerState.level < quest.requiredLevel) {
    showStatus(`This quest requires level ${quest.requiredLevel}. Your level is ${playerState.level}.`);
    addReturnToQuestsButton(false);
    return;
  }

  renderNode(quest.startNodeId);
}

function isValidQuest(candidate) {
  if (
    candidate === null
    || typeof candidate !== "object"
    || typeof candidate.id !== "string"
    || typeof candidate.title !== "string"
    || typeof candidate.description !== "string"
    || !Number.isInteger(candidate.requiredLevel)
    || candidate.requiredLevel < 1
    || !Number.isInteger(candidate.levelReward)
    || candidate.levelReward < 0
    || typeof candidate.startNodeId !== "string"
    || !Array.isArray(candidate.nodes)
  ) {
    return false;
  }

  const nodeIds = new Set(candidate.nodes.map((node) => node && node.id));
  if (nodeIds.size !== candidate.nodes.length || !nodeIds.has(candidate.startNodeId)) {
    return false;
  }

  return candidate.nodes.every((node) => {
    if (
      node === null
      || typeof node !== "object"
      || typeof node.id !== "string"
      || typeof node.title !== "string"
      || typeof node.text !== "string"
      || (node.choices !== undefined && !Array.isArray(node.choices))
    ) {
      return false;
    }

    if (
      node.minHussPoints !== undefined
      && (!Number.isInteger(node.minHussPoints) || node.minHussPoints < 0)
    ) {
      return false;
    }
    if (node.minLevel !== undefined && (!Number.isInteger(node.minLevel) || node.minLevel < 1)) {
      return false;
    }
    if (node.onInsufficientHussNodeId && !nodeIds.has(node.onInsufficientHussNodeId)) {
      return false;
    }
    if (node.onInsufficientLevelNodeId && !nodeIds.has(node.onInsufficientLevelNodeId)) {
      return false;
    }
    if (node.variants !== undefined && (
      !Array.isArray(node.variants)
      || !node.variants.every((variant) => variant !== null
        && typeof variant === "object"
        && typeof variant.text === "string"
        && Array.isArray(variant.requiresFlags)
        && variant.requiresFlags.every((flag) => typeof flag === "string"))
    )) {
      return false;
    }
    if (node.choices === undefined) return true;

    return node.choices.every((choice) => choice !== null
      && typeof choice === "object"
      && typeof choice.id === "string"
      && typeof choice.text === "string"
      && Number.isInteger(choice.cost)
      && choice.cost >= 0
      && typeof choice.nextNodeId === "string"
      && nodeIds.has(choice.nextNodeId)
      && (choice.requiresLevel === undefined
        || (Number.isInteger(choice.requiresLevel) && choice.requiresLevel >= 1))
      && (choice.requiresFlags === undefined
        || (Array.isArray(choice.requiresFlags)
          && choice.requiresFlags.every((flag) => typeof flag === "string")))
      && (choice.setFlags === undefined
        || (choice.setFlags !== null
          && typeof choice.setFlags === "object"
          && !Array.isArray(choice.setFlags))));
  });
}

function updatePlayerStatus() {
  hussPoints.textContent = String(playerState.points);
  playerLevel.textContent = String(playerState.level);
}

function renderNode(nodeId, visited = new Set()) {
  if (!runActive) return;
  if (visited.has(nodeId) || visited.size > quest.nodes.length) {
    showError("Quest data contains a looping requirement.");
    runActive = false;
    addReturnToQuestsButton(true);
    return;
  }
  visited.add(nodeId);

  const node = quest.nodes.find((item) => item.id === nodeId);
  if (!node) {
    showError(`Quest data is missing node "${nodeId}".`);
    runActive = false;
    addReturnToQuestsButton(true);
    return;
  }

  if (node.minLevel !== undefined && playerState.level < node.minLevel) {
    if (node.onInsufficientLevelNodeId) {
      renderNode(node.onInsufficientLevelNodeId, visited);
    } else {
      showStuck(`This scene requires level ${node.minLevel}.`);
    }
    return;
  }
  if (node.minHussPoints !== undefined && playerState.points < node.minHussPoints) {
    if (node.onInsufficientHussNodeId) {
      renderNode(node.onInsufficientHussNodeId, visited);
    } else {
      showStuck(`This scene requires ${node.minHussPoints} HUSS.`);
    }
    return;
  }

  adventureError.hidden = true;
  adventureStatus.hidden = true;
  nodeTitle.textContent = node.title;
  nodeText.textContent = getNodeText(node);
  choiceList.replaceChildren();
  adventureActions.replaceChildren();

  if (node.victory === true) {
    renderVictory();
    return;
  }
  if (node.ending === true) {
    runActive = false;
    showStatus("This route is unfinished. No quest completion or level reward was recorded.");
    addReturnToQuestsButton(false);
    return;
  }

  const choices = node.choices || [];
  let availableChoices = 0;
  for (const choice of choices) {
    const button = createChoiceButton(choice);
    if (!button.disabled) availableChoices += 1;
    choiceList.append(button);
  }

  if (choices.length === 0 || availableChoices === 0) {
    showStuck("There are no affordable choices. This run is over; spent HUSS stays spent.");
  }
}

function getNodeText(node) {
  if (!Array.isArray(node.variants)) return node.text;
  const matchingVariant = node.variants.find((variant) => Array.isArray(variant.requiresFlags)
    && variant.requiresFlags.every((flag) => flags[flag] === true));
  return matchingVariant ? matchingVariant.text : node.text;
}

function createChoiceButton(choice) {
  const button = document.createElement("button");
  button.className = "choice-button";
  button.type = "button";
  const missingFlag = Array.isArray(choice.requiresFlags)
    && !choice.requiresFlags.every((flag) => flags[flag] === true);
  const missingLevel = choice.requiresLevel !== undefined
    && playerState.level < choice.requiresLevel;
  const unaffordable = playerState.points < choice.cost;
  button.disabled = missingFlag || missingLevel || unaffordable;

  const label = document.createElement("span");
  label.textContent = choice.text;
  const cost = document.createElement("span");
  cost.className = "choice-cost";
  cost.textContent = choice.cost === 0 ? "FREE" : `-${choice.cost} HUSS`;
  button.append(label, cost);

  if (missingLevel) {
    button.title = `Requires level ${choice.requiresLevel}`;
  } else if (unaffordable) {
    button.title = `Requires ${choice.cost} HUSS`;
  }

  button.addEventListener("click", () => selectChoice(choice));
  return button;
}

function selectChoice(choice) {
  if (!runActive) return;
  if (playerState.points < choice.cost) {
    showError(`You need ${choice.cost} HUSS to choose that.`);
    return;
  }
  if (choice.requiresLevel !== undefined && playerState.level < choice.requiresLevel) {
    showError(`You need level ${choice.requiresLevel} to choose that.`);
    return;
  }

  const previousPoints = playerState.points;
  playerState.points -= choice.cost;
  try {
    window.DailyHussState.save(playerState);
  } catch (error) {
    playerState.points = previousPoints;
    showError("Your HUSS could not be saved, so that choice was not made.");
    console.error("Daily Huss could not save spent HUSS.", error);
    return;
  }

  if (choice.setFlags) Object.assign(flags, choice.setFlags);
  updatePlayerStatus();
  renderNode(choice.nextNodeId);
}

function renderVictory() {
  runActive = false;
  choiceList.replaceChildren();
  adventureActions.replaceChildren();
  const alreadyCompleted = playerState.completedQuests.some(
    (record) => record.id === quest.id,
  );
  const recorded = recordVictory();
  if (recorded) {
    showStatus(alreadyCompleted
      ? "Quest complete. This quest was already recorded, so no extra level was awarded."
      : `Quest complete. You gained ${quest.levelReward} permanent level${quest.levelReward === 1 ? "" : "s"}.`);
  } else {
    const retry = document.createElement("button");
    retry.className = "add-button";
    retry.type = "button";
    retry.textContent = "Retry saving victory";
    retry.addEventListener("click", () => {
      if (recordVictory()) renderVictory();
    });
    adventureActions.append(retry);
  }
  addReturnToQuestsButton(false);
}

function recordVictory() {
  if (playerState.completedQuests.some((record) => record.id === quest.id)) {
    return true;
  }

  const previousLevel = playerState.level;
  const previousCompletions = [...playerState.completedQuests];
  playerState.level += quest.levelReward;
  playerState.completedQuests.push({
    id: quest.id,
    title: quest.title,
    completedAt: new Date().toISOString(),
  });

  try {
    window.DailyHussState.save(playerState);
    updatePlayerStatus();
    return true;
  } catch (error) {
    playerState.level = previousLevel;
    playerState.completedQuests = previousCompletions;
    showError("Victory reached, but it could not be saved. Check browser storage and retry.");
    console.error("Daily Huss could not save quest victory.", error);
    return false;
  }
}

function showStuck(message) {
  runActive = false;
  flags = Object.create(null);
  choiceList.replaceChildren();
  showStatus(message);
  addReturnToQuestsButton(true);
}

function addReturnToQuestsButton(confirmLoss) {
  const button = document.createElement("button");
  button.className = "plain-button";
  button.type = "button";
  button.textContent = "Quest list";
  button.addEventListener("click", () => {
    if (!confirmLoss || window.confirm("Leave this quest? Your current progress will be lost, and spent HUSS will not be refunded.")) {
      window.location.href = "quests.html";
    }
  });
  adventureActions.append(button);
}

function showStatus(message) {
  adventureStatus.textContent = message;
  adventureStatus.hidden = false;
}

function showError(message) {
  adventureError.textContent = message;
  adventureError.hidden = false;
}

function returnToMain() {
  if (window.confirm("Return to the main page? Your current quest progress will be lost, and spent HUSS will not be refunded.")) {
    window.location.href = "index.html";
  }
}
