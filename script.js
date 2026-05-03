const STORAGE_KEY = "focus-board-state";
const SESSION_SECONDS = 25 * 60;
const DAILY_GOAL = 90;

function createId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const defaultTasks = [
  { id: createId(), title: "整理今天的学习目标", done: false },
  { id: createId(), title: "完成一组练习题", done: false },
  { id: createId(), title: "复盘 10 分钟笔记", done: false },
];

let state = loadState();
let remainingSeconds = SESSION_SECONDS;
let timerId = null;

const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const taskList = document.querySelector("#taskList");
const timerDisplay = document.querySelector("#timerDisplay");
const timerMode = document.querySelector("#timerMode");
const timerHint = document.querySelector("#timerHint");
const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");
const finishButton = document.querySelector("#finishButton");
const resetButton = document.querySelector("#resetButton");
const minutesMetric = document.querySelector("#minutesMetric");
const doneMetric = document.querySelector("#doneMetric");
const progressFill = document.querySelector("#progressFill");
const progressText = document.querySelector("#progressText");

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return {
      tasks: defaultTasks,
      activeTaskId: defaultTasks[0].id,
      focusedMinutes: 0,
    };
  }

  try {
    const parsed = JSON.parse(saved);
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : defaultTasks,
      activeTaskId: parsed.activeTaskId || defaultTasks[0].id,
      focusedMinutes: Number(parsed.focusedMinutes) || 0,
    };
  } catch {
    return {
      tasks: defaultTasks,
      activeTaskId: defaultTasks[0].id,
      focusedMinutes: 0,
    };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function getActiveTask() {
  return state.tasks.find((task) => task.id === state.activeTaskId);
}

function render() {
  taskList.innerHTML = "";

  state.tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = [
      "task-item",
      task.done ? "done" : "",
      task.id === state.activeTaskId ? "active" : "",
    ].filter(Boolean).join(" ");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const title = document.createElement("span");
    title.textContent = task.title;
    title.addEventListener("click", () => selectTask(task.id));

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "X";
    deleteButton.setAttribute("aria-label", `删除 ${task.title}`);
    deleteButton.addEventListener("click", () => deleteTask(task.id));

    item.append(checkbox, title, deleteButton);
    taskList.append(item);
  });

  const activeTask = getActiveTask();
  const doneCount = state.tasks.filter((task) => task.done).length;
  const goalPercent = Math.min(100, Math.round((state.focusedMinutes / DAILY_GOAL) * 100));
  const remainingGoal = Math.max(0, DAILY_GOAL - state.focusedMinutes);

  timerDisplay.textContent = formatTime(remainingSeconds);
  minutesMetric.textContent = state.focusedMinutes.toString();
  doneMetric.textContent = doneCount.toString();
  progressFill.style.width = `${goalPercent}%`;
  progressText.textContent = remainingGoal === 0
    ? "今天的 90 分钟目标已经完成。"
    : `距离 90 分钟目标还差 ${remainingGoal} 分钟。`;
  timerHint.textContent = activeTask
    ? `当前任务：${activeTask.title}`
    : "添加或选择一个任务后开始计时。";
  startButton.disabled = !activeTask || Boolean(timerId);
  pauseButton.disabled = !timerId;
  finishButton.disabled = !activeTask;

  saveState();
}

function selectTask(id) {
  state.activeTaskId = id;
  render();
}

function addTask(title) {
  const task = { id: createId(), title, done: false };
  state.tasks.unshift(task);
  state.activeTaskId = task.id;
  render();
}

function toggleTask(id) {
  state.tasks = state.tasks.map((task) => (
    task.id === id ? { ...task, done: !task.done } : task
  ));
  render();
}

function deleteTask(id) {
  state.tasks = state.tasks.filter((task) => task.id !== id);
  if (state.activeTaskId === id) {
    state.activeTaskId = state.tasks[0]?.id || null;
  }
  render();
}

function startTimer() {
  if (!getActiveTask() || timerId) return;
  timerMode.textContent = "专注中";
  timerId = window.setInterval(() => {
    remainingSeconds -= 1;
    if (remainingSeconds <= 0) {
      completeSession();
      return;
    }
    timerDisplay.textContent = formatTime(remainingSeconds);
  }, 1000);
  render();
}

function pauseTimer() {
  window.clearInterval(timerId);
  timerId = null;
  timerMode.textContent = "已暂停";
  render();
}

function completeSession() {
  window.clearInterval(timerId);
  timerId = null;
  remainingSeconds = SESSION_SECONDS;
  state.focusedMinutes += 25;
  const activeTask = getActiveTask();
  if (activeTask) {
    state.tasks = state.tasks.map((task) => (
      task.id === activeTask.id ? { ...task, done: true } : task
    ));
  }
  timerMode.textContent = "完成一次";
  render();
}

function resetBoard() {
  window.clearInterval(timerId);
  timerId = null;
  remainingSeconds = SESSION_SECONDS;
  state = {
    tasks: defaultTasks.map((task) => ({ ...task, id: createId(), done: false })),
    activeTaskId: null,
    focusedMinutes: 0,
  };
  state.activeTaskId = state.tasks[0].id;
  timerMode.textContent = "准备开始";
  render();
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;
  addTask(title);
  taskInput.value = "";
});

startButton.addEventListener("click", startTimer);
pauseButton.addEventListener("click", pauseTimer);
finishButton.addEventListener("click", completeSession);
resetButton.addEventListener("click", resetBoard);

render();
