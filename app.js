"use strict";

const MAX_NUMBER = 9_999_999;
const dividendInput = document.querySelector("#dividend");
const divisorInput = document.querySelector("#divisor");
const exactOnlyInput = document.querySelector("#exact-only");
const quotientInput = document.querySelector("#quotient");
const feedback = document.querySelector("#feedback");
const solution = document.querySelector("#solution");
const stepsList = document.querySelector("#steps");
const finalAnswer = document.querySelector("#final-answer");
const longDivision = document.querySelector("#long-division");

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
}

function makeSteps(dividend, divisor) {
  const digits = String(dividend);
  let partial = 0;
  let quotient = "";
  const rows = [];

  digits.split("").forEach((digit, index) => {
    const broughtDown = partial * 10 + Number(digit);
    const quotientDigit = Math.floor(broughtDown / divisor);
    const product = quotientDigit * divisor;
    const remainder = broughtDown - product;
    if (quotient !== "" || quotientDigit > 0) quotient += String(quotientDigit);

    if (quotientDigit > 0 || quotient !== "") {
      rows.push({ broughtDown, quotientDigit, product, remainder, digit, index });
    } else {
      rows.push({ broughtDown, quotientDigit, product, remainder, digit, index, skipped: true });
    }
    partial = remainder;
  });

  const answer = Number(quotient || "0");
  const remainder = partial;
  const li = [];
  rows.forEach((row) => {
    const item = document.createElement("li");
    if (row.skipped) {
      item.innerHTML = `Сносим цифру <strong>${row.digit}</strong>. Пока полученное число меньше делителя ${divisor}, в частное цифру не записываем.`;
    } else {
      item.innerHTML = `Берём число <strong>${row.broughtDown}</strong>: ${divisor} помещается в него <strong>${row.quotientDigit}</strong> раз(а). Записываем ${row.quotientDigit} в частное, умножаем: <span class="math">${divisor} × ${row.quotientDigit} = ${row.product}</span>, вычитаем: <span class="math">${row.broughtDown} − ${row.product} = ${row.remainder}</span>.`;
    }
    li.push(item);
  });

  const resultLabel = remainder ? `${answer} ост. ${remainder}` : String(answer);
  const gutter = " ".repeat(String(divisor).length + 1);
  const bar = `${gutter}┌${"─".repeat(digits.length + 1)}`;
  const top = `${gutter}│ ${resultLabel}`;
  const middle = `${String(divisor).padStart(String(divisor).length + 1)}│${digits}`;
  const bottom = `${gutter}└${"─".repeat(digits.length + 1)}`;

  return { answer, remainder, listItems: li, drawing: `${top}\n${bar}\n${middle}\n${bottom}` };
}

function showSolution() {
  try {
    const { dividend, divisor } = readProblem();
    const result = makeSteps(dividend, divisor);
    stepsList.replaceChildren(...result.listItems);
    finalAnswer.textContent = result.remainder === 0
      ? String(result.answer)
      : `${result.answer}, остаток ${result.remainder}`;
    longDivision.textContent = result.drawing;
    solution.hidden = false;
    solution.scrollIntoView({ behavior: "smooth", block: "start" });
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
    const quotient = randomInt(2, Math.floor(MAX_NUMBER / divisor));
    dividend = quotient * divisor;
  } else {
    dividend = randomInt(100, MAX_NUMBER);
    divisor = randomInt(2, Math.min(9999, dividend));
  }
  dividendInput.value = String(dividend);
  divisorInput.value = String(divisor);
  renderProblem();
}

document.querySelector("#generate").addEventListener("click", generateProblem);
document.querySelector("#show-solution").addEventListener("click", showSolution);
document.querySelector("#hide-solution").addEventListener("click", () => { solution.hidden = true; });
document.querySelector("#answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const { dividend, divisor } = readProblem();
    const inputValue = quotientInput.value.trim();
    if (inputValue === "" || !Number.isSafeInteger(Number(inputValue)) || Number(inputValue) < 0) {
      throw new Error("Впиши целое неотрицательное число.");
    }
    const expected = Math.floor(dividend / divisor);
    const remainder = dividend % divisor;
    if (Number(inputValue) === expected) {
      feedback.textContent = remainder === 0
        ? "Верно! Отличная работа. 🎉"
        : `Верно! Частное ${expected}, остаток ${remainder}. Проверь: ${expected} × ${divisor} + ${remainder} = ${dividend}.`;
      feedback.className = "feedback success";
    } else {
      feedback.textContent = "Пока не сходится. Попробуй ещё раз или разбери решение по шагам.";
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
