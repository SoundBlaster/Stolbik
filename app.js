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
      actions.push({ type: "bring", operationIndex, message: `Сносим цифру ${operation.digit}. Пока получилось ${operation.broughtDown}, а это меньше ${divisor}, поэтому в частном пока нет цифры.` });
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

  const top = document.createElement("div");
  top.className = "paper-row quotient-row";
  top.append(makeCell("", "gutter-cell"), makeCell("", "divider-spacer"));
  for (let column = 0; column < count; column += 1) {
    const operation = operations[column];
    const visible = completedQuotient.has(column);
    top.append(makeCell(visible ? String(operation.quotientDigit) : "", "quotient-cell"));
  }
  table.append(top);

  const dividendRow = document.createElement("div");
  dividendRow.className = "paper-row dividend-row";
  dividendRow.append(makeCell(String(divisor), "divisor-cell"), makeCell("", "corner-cell"));
  digits.split("").forEach((digit) => dividendRow.append(makeCell(digit, "dividend-cell")));
  table.append(dividendRow);

  const lineRows = [];
  operations.forEach((operation, index) => {
    if (operation.skipped || !completedSubtractions.has(index)) return;
    const productDigits = String(operation.product).split("");
    const startColumn = index - productDigits.length + 1;
    const productRow = Array(count).fill("");
    productDigits.forEach((digit, digitIndex) => {
      const column = startColumn + digitIndex;
      if (column >= 0 && column < count) productRow[column] = digit;
    });
    lineRows.push({ type: "product", index, values: productRow, operation });

    const remainderDigits = String(operation.remainder).split("");
    const remainderRow = Array(count).fill("");
    const remainderStart = index - remainderDigits.length + 1;
    remainderDigits.forEach((digit, digitIndex) => {
      const column = remainderStart + digitIndex;
      if (column >= 0 && column < count) remainderRow[column] = digit;
    });
    lineRows.push({ type: "remainder", index, values: remainderRow, operation });
  });

  operations.forEach((operation, index) => {
    if (completedSubtractions.has(index) || !completedBrings.has(index)) return;
    const partialRow = Array(count).fill("");
    const partialDigits = String(operation.broughtDown).split("");
    const start = index - partialDigits.length + 1;
    partialDigits.forEach((digit, offset) => { if (start + offset >= 0) partialRow[start + offset] = digit; });
    lineRows.push({ type: "partial", index, values: partialRow, operation });
  });

  lineRows.forEach((row, rowIndex) => {
    const element = document.createElement("div");
    element.className = `paper-row work-row ${row.type}-row`;
    element.append(makeCell(row.type === "product" && row.operation.quotientDigit > 0 ? "−" : "", "gutter-cell"), makeCell("", "divider-spacer"));
    row.values.forEach((value, column) => {
      const isLastRemainder = row.type === "remainder" && row.index === operations.filter((item) => !item.skipped).at(-1)?.index;
      element.append(makeCell(value, `${row.type}-cell${isLastRemainder ? " final-remainder-cell" : ""}`));
    });
    if (row.type === "remainder") element.classList.toggle("row-rule", rowIndex < lineRows.length - 1);
    table.append(element);

    if (row.type === "remainder" && completedBrings.has(row.index + 1)) {
      const next = operations[row.index + 1];
      const broughtRow = document.createElement("div");
      broughtRow.className = "paper-row brought-row";
      broughtRow.append(makeCell("↓", "gutter-cell carry-mark"), makeCell("", "divider-spacer"));
      const values = Array(count).fill("");
      const start = next.index - String(next.broughtDown).length + 1;
      String(next.broughtDown).split("").forEach((digit, offset) => { if (start + offset >= 0) values[start + offset] = digit; });
      values.forEach((value) => broughtRow.append(makeCell(value, "brought-cell")));
      table.append(broughtRow);
    }
  });

  paper.replaceChildren(table);
  const currentAction = actions[visibleStep - 1];
  const total = actions.length;
  if (visibleStep === 0) {
    stepCounter.textContent = "Готовы?";
    stepMessage.textContent = "Нажми «Начать», и первая цифра частного появится в клетке над делимым.";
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
