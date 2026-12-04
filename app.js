"use strict";

const MAX_NUMBER = 9_999_999;
const dividendInput = document.querySelector("#dividend");
const divisorInput = document.querySelector("#divisor");
const exactOnlyInput = document.querySelector("#exact-only");
const quotientInput = document.querySelector("#quotient");
const feedback = document.querySelector("#feedback");
const solution = document.querySelector("#solution");
const paper = document.querySelector("#paper");
const stepCounter = document.querySelector("#step-counter");
const stepMessage = document.querySelector("#step-message");
const previousStepButton = document.querySelector("#previous-step");
const nextStepButton = document.querySelector("#next-step");

let activePlan = null;
let visibleStep = 0;

function readProblem() {
  const dividend = Number(dividendInput.value);
  const divisor = Number(divisorInput.value);
  if (!Number.isSafeInteger(dividend) || dividend < 1 || dividend > MAX_NUMBER) {
    throw new Error("Введи делимое от 1 до 9 999 999.");
  }
  if (!Number.isSafeInteger(divisor) || divisor < 1 || divisor > MAX_NUMBER) {
    throw new Error("Введи делитель от 1 до 9 999 999.");
  }
  return { dividend, divisor };
}

function clearFeedback() {
  feedback.textContent = "";
  feedback.className = "feedback";
}

function renderProblem() {
  clearFeedback();
  quotientInput.value = "";
  solution.hidden = true;
  activePlan = null;
  syncShareURL();
}

function syncShareURL() {
  const url = new URL(window.location.href);
  if (!dividendInput.value || !divisorInput.value) return;
  url.search = "";
  url.searchParams.set("dividend", dividendInput.value);
  url.searchParams.set("divisor", divisorInput.value);
  if (activePlan && visibleStep > 0) url.searchParams.set("step", String(visibleStep));
  else url.searchParams.delete("step");
  window.history.replaceState({}, "", url);
}

function makePlan(dividend, divisor) {
  const digits = String(dividend);
  const leadingZeros = digits.length - String(Math.floor(dividend / divisor)).length;
  let remainder = 0;
  let quotient = "";
  const operations = [];

  for (let index = 0; index < digits.length; index += 1) {
    const broughtDown = remainder * 10 + Number(digits[index]);
    const quotientDigit = Math.floor(broughtDown / divisor);
    const product = quotientDigit * divisor;
    const nextRemainder = broughtDown - product;
    const hasQuotientStarted = index >= leadingZeros;
    if (hasQuotientStarted) quotient += String(quotientDigit);

    operations.push({
      index,
      digit: Number(digits[index]),
      broughtDown,
      quotientDigit,
      product,
      remainder: nextRemainder,
      skipped: !hasQuotientStarted,
      first: hasQuotientStarted && index === leadingZeros,
      last: index === digits.length - 1,
    });
    remainder = nextRemainder;
  }

  // Each active digit writes the quotient digit, subtracts the product,
  // then brings down the next dividend digit (if there is one).
  const actions = [];
  operations.forEach((operation, operationIndex) => {
    if (operation.skipped) {
      actions.push({ type: "select", operationIndex, message: `Начинаем слева: ${operation.broughtDown} меньше ${divisor}. Возьмём ещё следующую цифру делимого.` });
      return;
    }
    actions.push({ type: "quotient", operationIndex, message: operation.first
      ? `Берём первые цифры делимого: ${operation.broughtDown}. ${divisor} помещается ${operation.quotientDigit} раз(а). Записываем ${operation.quotientDigit} в частное.`
      : `В полученное число ${operation.broughtDown} делитель ${divisor} помещается ${operation.quotientDigit} раз(а). Записываем ${operation.quotientDigit} в частное.` });
    actions.push({ type: "subtract", operationIndex, message: `${divisor} × ${operation.quotientDigit} = ${operation.product}. Записываем произведение под ${operation.broughtDown} и вычитаем: остаётся ${operation.remainder}.` });
    if (!operation.last) {
      const nextOperation = operations[operationIndex + 1];
      actions.push({ type: "bring", operationIndex: operationIndex + 1, message: `Сносим следующую цифру делимого — ${nextOperation.digit}. Из остатка ${operation.remainder} получаем ${nextOperation.broughtDown}.` });
    }
  });

  return {
    dividend,
    divisor,
    digits,
    answer: Number(quotient || "0"),
    remainder,
    operations,
    actions,
  };
}

function makeCell(value = "", className = "") {
  const cell = document.createElement("span");
  cell.className = `paper-cell ${className}`.trim();
  cell.textContent = value;
  return cell;
}

function renderPaper() {
  if (!activePlan) return;
  const { digits, divisor, operations, actions } = activePlan;
  const count = digits.length;
  const table = document.createElement("div");
  table.className = "paper-grid";
  table.style.setProperty("--columns", count);
  const completedActions = actions.slice(0, visibleStep);
  const completedQuotient = new Set(completedActions.filter((action) => action.type === "quotient").map((action) => action.operationIndex));
  const completedSubtractions = new Set(completedActions.filter((action) => action.type === "subtract").map((action) => action.operationIndex));
  const completedBrings = new Set(completedActions.filter((action) => action.type === "bring").map((action) => action.operationIndex));

  const rightWidth = Math.max(String(divisor).length, String(activePlan.answer).length);
  table.style.setProperty("--right-columns", rightWidth);
  function row(className, left, right = []) {
    const element = document.createElement("div");
    element.className = `paper-row ${className}`;
    element.append(makeCell("", "gutter-cell"));
    left.forEach((value) => element.append(makeCell(value, className.includes("product") ? "product-cell" : "")));
    for (let i = 0; i < rightWidth; i += 1) {
      element.append(makeCell(right[i] || "", i === 0 ? "right-first" : ""));
    }
    table.append(element);
    return element;
  }
  const dividendRow = row("dividend-row", digits.split(""), String(divisor).split(""));
  const current = actions[visibleStep - 1];
  if (current && (current.type === "select" || (current.type === "quotient" && operations[current.operationIndex].first))) {
    for (let i = 0; i <= current.operationIndex; i += 1) dividendRow.children[i + 1].classList.add("selected-digit");
  }
  const quotientDigits = operations.filter((operation) => !operation.skipped);
  const answerCells = quotientDigits.map((operation) => completedQuotient.has(operation.index) ? String(operation.quotientDigit) : "");
  const rows = [];
  operations.forEach((operation, index) => {
    if (operation.skipped) return;
    const previous = operations[index - 1];
    if (index > 0 && previous && !previous.skipped && completedBrings.has(index)) {
      const partial = Array(count).fill("");
      const number = String(operation.broughtDown);
      [...number].forEach((digit, i) => { partial[index - number.length + 1 + i] = digit; });
      rows.push({ kind: "partial", values: partial });
    }
    if (!completedSubtractions.has(index)) return;
    const product = Array(count).fill("");
    const value = String(operation.product);
    [...value].forEach((digit, i) => { product[index - value.length + 1 + i] = digit; });
    rows.push({ kind: "product", values: product });
    if (operation.last || !completedBrings.has(index + 1)) {
      const remainder = Array(count).fill("");
      const value = String(operation.remainder);
      [...value].forEach((digit, i) => { remainder[index - value.length + 1 + i] = digit; });
      rows.push({ kind: "remainder", values: remainder });
    }
  });
  if (!rows.length) row("answer-row-paper", Array(count).fill(""), answerCells);
  rows.forEach((entry, index) => {
    const element = row(`${index === 0 ? "answer-row-paper " : ""}${entry.kind}-row`, entry.values, index === 0 ? answerCells : []);
    if (entry.kind === "product") {
      const first = entry.values.findIndex((value) => value !== "");
      if (first > 0) element.children[first].textContent = "−";
      else element.children[0].textContent = "−";
      entry.values.forEach((value, i) => { if (value !== "") element.children[i + 1].classList.add("underline-cell"); });
    }
  });

  paper.replaceChildren(table);
  const currentAction = actions[visibleStep - 1];
  const total = actions.length;
  if (visibleStep === 0) {
    stepCounter.textContent = "Готовы?";
    stepMessage.textContent = "Нажми «Начать», чтобы выбрать первые цифры делимого.";
  } else if (currentAction) {
    stepCounter.textContent = `Шаг ${visibleStep} из ${total}`;
    stepMessage.textContent = currentAction.message;
  } else {
    stepCounter.textContent = "Готово!";
    stepMessage.textContent = activePlan.remainder === 0
      ? `Частное ${activePlan.answer}. Проверка: ${activePlan.answer} × ${divisor} = ${activePlan.dividend}.`
      : `Частное ${activePlan.answer}, остаток ${activePlan.remainder}. Проверка: ${activePlan.answer} × ${divisor} + ${activePlan.remainder} = ${activePlan.dividend}.`;
  }
  previousStepButton.disabled = visibleStep === 0;
  nextStepButton.disabled = visibleStep >= total;
  nextStepButton.textContent = visibleStep === 0 ? "Начать" : visibleStep >= total ? "Готово" : "Следующий шаг";
}

function openSolution() {
  try {
    const { dividend, divisor } = readProblem();
    activePlan = makePlan(dividend, divisor);
    visibleStep = 0;
    solution.hidden = false;
    renderPaper();
    syncShareURL();
    solution.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    feedback.textContent = error.message;
    feedback.className = "feedback error";
  }
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateProblem() {
  let dividend;
  let divisor;
  if (exactOnlyInput.checked) {
    divisor = randomInt(2, 9999);
    dividend = randomInt(2, Math.floor(MAX_NUMBER / divisor)) * divisor;
  } else {
    dividend = randomInt(100, MAX_NUMBER);
    divisor = randomInt(2, Math.min(9999, dividend));
  }
  dividendInput.value = String(dividend);
  divisorInput.value = String(divisor);
  renderProblem();
}

document.querySelector("#generate").addEventListener("click", generateProblem);
document.querySelector("#show-solution").addEventListener("click", openSolution);
nextStepButton.addEventListener("click", () => {
  if (activePlan && visibleStep < activePlan.actions.length) {
    visibleStep += 1;
    renderPaper();
    syncShareURL();
  }
});
previousStepButton.addEventListener("click", () => {
  if (visibleStep > 0) {
    visibleStep -= 1;
    renderPaper();
    syncShareURL();
  }
});
document.querySelector("#answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const { dividend, divisor } = readProblem();
    const value = quotientInput.value.trim();
    if (value === "" || !Number.isSafeInteger(Number(value)) || Number(value) < 0) {
      throw new Error("Впиши целое неотрицательное число.");
    }
    const expected = Math.floor(dividend / divisor);
    const remainder = dividend % divisor;
    if (Number(value) === expected) {
      feedback.textContent = remainder === 0
        ? "Верно! Отличная работа. 🎉"
        : `Верно! Частное ${expected}, остаток ${remainder}.`;
      feedback.className = "feedback success";
    } else {
      feedback.textContent = "Пока не сходится. Попробуй ещё раз или открой разбор в клетках.";
      feedback.className = "feedback error";
    }
  } catch (error) {
    feedback.textContent = error.message;
    feedback.className = "feedback error";
  }
});

for (const input of [dividendInput, divisorInput, exactOnlyInput]) {
  input.addEventListener("input", renderProblem);
  input.addEventListener("change", renderProblem);
}

document.querySelector("#copy-link").addEventListener("click", async (event) => {
  syncShareURL();
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText(window.location.href);
    button.textContent = "Ссылка скопирована!";
  } catch {
    button.textContent = "Ссылка готова — скопируй её из адресной строки";
  }
  window.setTimeout(() => { button.textContent = "Скопировать ссылку на пример и шаг"; }, 2500);
});

function restoreFromURL() {
  const params = new URLSearchParams(window.location.search);
  const dividend = Number(params.get("dividend"));
  const divisor = Number(params.get("divisor"));
  const hasProblem = params.has("dividend") && params.has("divisor")
    && Number.isSafeInteger(dividend) && dividend >= 1 && dividend <= MAX_NUMBER
    && Number.isSafeInteger(divisor) && divisor >= 1 && divisor <= MAX_NUMBER;
  if (!hasProblem) return;

  dividendInput.value = String(dividend);
  divisorInput.value = String(divisor);
  const requestedStep = Number(params.get("step"));
  if (Number.isSafeInteger(requestedStep) && requestedStep > 0) {
    activePlan = makePlan(dividend, divisor);
    visibleStep = Math.min(requestedStep, activePlan.actions.length);
    solution.hidden = false;
    renderPaper();
  }
}

restoreFromURL();
