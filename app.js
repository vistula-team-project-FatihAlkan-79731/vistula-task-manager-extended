// Task Manager Extended - main application
// Author: Fatih Alkan (Student ID: 79731)
//
// The page talks DIRECTLY to the Supabase REST API (PostgREST) with fetch().
// The public project URL and publishable key are read from config.json.
// Row Level Security in the database decides what the public key may do.

"use strict";

// ---------- State ----------

let config = null;          // { supabaseUrl, supabaseKey } from config.json
let categories = [];        // [{ id, name }]
let editingTaskId = null;   // id of the task being edited, or null when creating

// ---------- Page elements ----------

const messageBox = document.getElementById("message");
const taskForm = document.getElementById("taskForm");
const formTitle = document.getElementById("formTitle");
const taskTitleInput = document.getElementById("taskTitle");
const taskDescriptionInput = document.getElementById("taskDescription");
const taskCategorySelect = document.getElementById("taskCategory");
const titleError = document.getElementById("titleError");
const categoryError = document.getElementById("categoryError");
const saveButton = document.getElementById("saveButton");
const cancelEditButton = document.getElementById("cancelEditButton");

const categoryList = document.getElementById("categoryList");
const categoryForm = document.getElementById("categoryForm");
const categoryNameInput = document.getElementById("categoryName");
const categoryNameError = document.getElementById("categoryNameError");

const filterCategorySelect = document.getElementById("filterCategory");
const filterStatusSelect = document.getElementById("filterStatus");
const taskList = document.getElementById("taskList");
const taskCount = document.getElementById("taskCount");
const requestLog = document.getElementById("requestLog");

// ---------- REST API helper ----------

// Sends one request to the Supabase REST API.
// path example: "tasks?select=*,categories(name)"
async function api(method, path, body) {
  const headers = {
    "apikey": config.supabaseKey,
    "Content-Type": "application/json"
  };
  // Ask Supabase to send back the created/changed rows
  if (method === "POST" || method === "PATCH") {
    headers["Prefer"] = "return=representation";
  }

  let response;
  try {
    response = await fetch(config.supabaseUrl + "/rest/v1/" + path, {
      method: method,
      headers: headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch (networkError) {
    logRequest(method, path, "network error");
    throw new Error("Cannot reach Supabase. Check your internet connection.");
  }

  logRequest(method, path, response.status);

  if (!response.ok) {
    let details = "";
    try {
      const errorBody = await response.json();
      details = errorBody.message || "";
      if (errorBody.code === "23505") details = "This name already exists.";
      if (errorBody.code === "23503") details = "The selected category does not exist.";
      if (errorBody.code === "23514") details = "The value is empty or too long.";
    } catch (ignored) {
      // the error body was not JSON
    }
    throw new Error("Request failed (" + response.status + "). " + details);
  }

  // DELETE returns no body (204 No Content)
  if (response.status === 204) return null;
  return response.json();
}

// Adds one line to the "REST API requests" panel
function logRequest(method, path, status) {
  const item = document.createElement("li");
  const time = new Date().toLocaleTimeString();
  item.textContent = time + "  " + method + " /" + path + "  ->  " + status;
  if (typeof status !== "number" || status >= 400) item.className = "log-error";
  requestLog.prepend(item);
  while (requestLog.children.length > 12) {
    requestLog.removeChild(requestLog.lastChild);
  }
}

// ---------- Messages ----------

let messageTimer = null;

function showMessage(text, isError) {
  messageBox.textContent = text;
  messageBox.className = "message" + (isError ? " error" : " success");
  messageBox.hidden = false;
  clearTimeout(messageTimer);
  if (!isError) {
    messageTimer = setTimeout(function () { messageBox.hidden = true; }, 3000);
  }
}

// ---------- Categories ----------

// GET /categories?select=*
async function loadCategories() {
  categories = await api("GET", "categories?select=*&order=name.asc");
  renderCategories();
}

function renderCategories() {
  // 1) chips in the "Categories" card
  categoryList.innerHTML = "";
  categories.forEach(function (category) {
    const chip = document.createElement("li");
    chip.textContent = category.name;
    categoryList.appendChild(chip);
  });

  // 2) the select in the task form (keep the current choice if possible)
  const chosenInForm = taskCategorySelect.value;
  fillCategorySelect(taskCategorySelect, "Choose a category...");
  taskCategorySelect.value = chosenInForm;

  // 3) the category filter above the task list
  const chosenFilter = filterCategorySelect.value;
  fillCategorySelect(filterCategorySelect, "All categories");
  filterCategorySelect.value = chosenFilter;
}

// Fills a <select> with one empty option + one option per category
function fillCategorySelect(select, emptyLabel) {
  select.innerHTML = "";
  const empty = document.createElement("option");
  empty.value = "";
  empty.textContent = emptyLabel;
  select.appendChild(empty);
  categories.forEach(function (category) {
    const option = document.createElement("option");
    option.value = String(category.id);
    option.textContent = category.name;
    select.appendChild(option);
  });
}

// POST /categories
async function addCategory(event) {
  event.preventDefault();
  const name = categoryNameInput.value.trim();
  categoryNameError.textContent = "";

  if (name === "") {
    categoryNameError.textContent = "Please enter a category name.";
    return;
  }
  const alreadyExists = categories.some(function (category) {
    return category.name.toLowerCase() === name.toLowerCase();
  });
  if (alreadyExists) {
    categoryNameError.textContent = "This category already exists.";
    return;
  }

  try {
    await api("POST", "categories", { name: name });
    categoryNameInput.value = "";
    await loadCategories();
    showMessage("Category \"" + name + "\" added.");
  } catch (error) {
    showMessage(error.message, true);
  }
}

// ---------- Tasks ----------

// Builds the GET request from the two filters, for example:
//   tasks?select=*,categories(name)&category_id=eq.1&completed=eq.false
function buildTasksQuery() {
  let query = "tasks?select=*,categories(name)";
  if (filterCategorySelect.value !== "") {
    query += "&category_id=eq." + filterCategorySelect.value;
  }
  if (filterStatusSelect.value !== "all") {
    query += "&completed=eq." + filterStatusSelect.value;
  }
  return query + "&order=id.desc";
}

async function loadTasks() {
  try {
    const tasks = await api("GET", buildTasksQuery());
    renderTasks(tasks);
  } catch (error) {
    showMessage(error.message, true);
  }
}

function renderTasks(tasks) {
  taskList.innerHTML = "";
  taskCount.textContent = "(" + tasks.length + ")";

  if (tasks.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "No tasks match the selected filters.";
    taskList.appendChild(empty);
    return;
  }

  tasks.forEach(function (task) {
    taskList.appendChild(createTaskRow(task));
  });
}

function createTaskRow(task) {
  const row = document.createElement("li");
  row.className = "task" + (task.completed ? " done" : "");

  // Completed / incomplete checkbox  -> PATCH { completed }
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", "Completed");
  checkbox.addEventListener("change", function () {
    updateTask(task.id, { completed: checkbox.checked },
      checkbox.checked ? "Task marked as completed." : "Task marked as incomplete.");
  });

  // Title, description and category name (from the JOIN categories(name))
  const text = document.createElement("div");
  text.className = "task-text";
  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.title;
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = task.categories ? task.categories.name : "No category";
  text.append(title, " ", badge);
  if (task.description) {
    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = task.description;
    text.appendChild(description);
  }

  // Quick category change -> PATCH { category_id }
  const categorySelect = document.createElement("select");
  categorySelect.setAttribute("aria-label", "Change category");
  fillCategorySelect(categorySelect, "No category");
  categorySelect.firstChild.disabled = true;
  categorySelect.value = String(task.category_id);
  categorySelect.addEventListener("change", function () {
    updateTask(task.id, { category_id: Number(categorySelect.value) }, "Category changed.");
  });

  // Edit button -> fills the form
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "secondary";
  editButton.textContent = "Edit";
  editButton.addEventListener("click", function () { startEditing(task); });

  // Delete button: first click asks, second click deletes
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "danger";
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", function () {
    if (deleteButton.dataset.confirm === "yes") {
      deleteTask(task.id);
    } else {
      deleteButton.dataset.confirm = "yes";
      deleteButton.textContent = "Confirm delete";
    }
  });

  const actions = document.createElement("div");
  actions.className = "task-actions";
  actions.append(categorySelect, editButton, deleteButton);

  row.append(checkbox, text, actions);
  return row;
}

// POST /tasks  or  PATCH /tasks?id=eq.X  (depends on editingTaskId)
async function saveTask(event) {
  event.preventDefault();
  titleError.textContent = "";
  categoryError.textContent = "";

  const title = taskTitleInput.value.trim();
  const description = taskDescriptionInput.value.trim();
  const categoryId = taskCategorySelect.value;

  let valid = true;
  if (title === "") {
    titleError.textContent = "Please enter a title.";
    valid = false;
  }
  if (categoryId === "") {
    categoryError.textContent = "Please choose a category.";
    valid = false;
  }
  if (!valid) return;

  const taskData = {
    title: title,
    description: description === "" ? null : description,
    category_id: Number(categoryId)
  };

  try {
    saveButton.disabled = true;
    if (editingTaskId === null) {
      await api("POST", "tasks", taskData);
      showMessage("Task added.");
    } else {
      await api("PATCH", "tasks?id=eq." + editingTaskId, taskData);
      showMessage("Task updated.");
    }
    stopEditing();
    await loadTasks();
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    saveButton.disabled = false;
  }
}

// PATCH /tasks?id=eq.X with only the changed fields
async function updateTask(id, changes, successText) {
  try {
    await api("PATCH", "tasks?id=eq." + id, changes);
    showMessage(successText);
  } catch (error) {
    showMessage(error.message, true);
  }
  await loadTasks();
}

// DELETE /tasks?id=eq.X
async function deleteTask(id) {
  try {
    await api("DELETE", "tasks?id=eq." + id);
    if (editingTaskId === id) stopEditing();
    showMessage("Task deleted.");
  } catch (error) {
    showMessage(error.message, true);
  }
  await loadTasks();
}

// ---------- Edit mode ----------

function startEditing(task) {
  editingTaskId = task.id;
  formTitle.textContent = "Edit task #" + task.id;
  saveButton.textContent = "Save changes";
  cancelEditButton.hidden = false;
  taskTitleInput.value = task.title;
  taskDescriptionInput.value = task.description || "";
  taskCategorySelect.value = String(task.category_id);
  taskTitleInput.focus();
}

function stopEditing() {
  editingTaskId = null;
  formTitle.textContent = "New task";
  saveButton.textContent = "Add task";
  cancelEditButton.hidden = true;
  taskForm.reset();
  titleError.textContent = "";
  categoryError.textContent = "";
}

// ---------- Start ----------

async function start() {
  try {
    const response = await fetch("config.json", { cache: "no-store" });
    config = await response.json();
  } catch (error) {
    showMessage("config.json could not be loaded.", true);
    return;
  }
  if (config.supabaseUrl.includes("YOUR-PROJECT-ID")) {
    showMessage("Please put your Supabase URL and publishable key into config.json.", true);
    return;
  }

  taskForm.addEventListener("submit", saveTask);
  cancelEditButton.addEventListener("click", stopEditing);
  categoryForm.addEventListener("submit", addCategory);
  filterCategorySelect.addEventListener("change", loadTasks);
  filterStatusSelect.addEventListener("change", loadTasks);

  try {
    await loadCategories();
  } catch (error) {
    showMessage(error.message, true);
  }
  await loadTasks();
}

start();
