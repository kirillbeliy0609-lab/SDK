const state = {
  list: [],
  index: 0,
  correct: 0,
  answered: 0,
  wrong: [],
  locked: false,
};

const $ = (id) => document.getElementById(id);

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[«»"'`]/g, "")
    .replace(/[;]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function sqlNorm(value) {
  return normalize(value)
    .replace(/\s*([(),=<>+\-*/])\s*/g, "$1")
    .replace(/\s+/g, " ");
}

function sameSet(a, b) {
  const left = [...a].map(normalize).sort();
  const right = [...b].map(normalize).sort();
  return left.length === right.length && left.every((item, i) => item === right[i]);
}

function includesAll(text, parts) {
  const hay = sqlNorm(text);
  return parts.every((part) => hay.includes(sqlNorm(part)));
}

function shuffle(items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function topics() {
  return ["Все темы", ...new Set(QUESTIONS.map((q) => q.topic))];
}

function fillTopics() {
  $("topic").innerHTML = topics()
    .map((topic) => `<option value="${topic}">${topic}</option>`)
    .join("");
}

function startQuiz() {
  const topic = $("topic").value;
  let list = QUESTIONS.filter((q) => topic === "Все темы" || q.topic === topic);
  if ($("shuffle").checked) list = shuffle(list);
  state.list = list;
  state.index = 0;
  state.correct = 0;
  state.answered = 0;
  state.wrong = [];
  state.locked = false;
  $("start").classList.add("hidden");
  $("finish").classList.add("hidden");
  $("quiz").classList.remove("hidden");
  renderQuestion();
}

function current() {
  return state.list[state.index];
}

function renderQuestion() {
  const q = current();
  state.locked = false;
  $("progress").textContent = `Вопрос ${state.index + 1} из ${state.list.length}`;
  $("topicLabel").textContent = q.topic;
  $("prompt").textContent = q.prompt;
  $("score").textContent = `${state.correct} / ${state.answered}`;
  const figure = $("figure");
  if (q.image) {
    figure.src = q.image;
    figure.classList.remove("hidden");
  } else {
    figure.removeAttribute("src");
    figure.classList.add("hidden");
  }
  $("answerArea").innerHTML = "";
  $("result").className = "result hidden";
  $("result").textContent = "";
  $("checkBtn").classList.remove("hidden");
  $("checkBtn").disabled = false;
  $("nextBtn").classList.add("hidden");
  renderAnswer(q);
}

function renderAnswer(q) {
  const area = $("answerArea");
  if (q.type === "text" || q.type === "sql") {
    const input = document.createElement(q.type === "sql" ? "textarea" : "input");
    if (q.type === "text") input.type = "text";
    input.id = "userAnswer";
    input.autocomplete = "off";
    input.placeholder = q.placeholder || "Ваш ответ";
    area.appendChild(input);
    if (q.hint) {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent = q.hint;
      area.appendChild(hint);
    }
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && q.type === "text") check();
    });
    return;
  }
  if (q.type === "number") {
    const input = document.createElement("input");
    input.type = "number";
    input.id = "userAnswer";
    input.min = "1";
    input.placeholder = "Номер строки";
    area.appendChild(input);
    return;
  }
  if (q.type === "choice") {
    const box = document.createElement("div");
    box.className = "choices";
    q.options.forEach((option) => {
      const label = document.createElement("label");
      label.className = "choice";
      label.innerHTML = `<input type="radio" name="choice" value="${option}"> ${option}`;
      box.appendChild(label);
    });
    area.appendChild(box);
    return;
  }
  if (q.type === "multi") {
    const box = document.createElement("div");
    box.className = "choices";
    q.options.forEach((option) => {
      const label = document.createElement("label");
      label.className = "choice";
      label.innerHTML = `<input type="checkbox" name="multi" value="${option}"> ${option}`;
      box.appendChild(label);
    });
    area.appendChild(box);
    return;
  }
  if (q.type === "order") {
    const built = document.createElement("div");
    built.className = "built";
    built.id = "built";
    const pool = document.createElement("div");
    pool.className = "pool";
    pool.id = "pool";
    shuffle(q.tokens).forEach((token) => pool.appendChild(chip(token, true)));
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "Нажимайте элементы по порядку. Повторное нажатие в ответе возвращает элемент назад.";
    area.append(hint, built, pool);
    return;
  }
  if (q.type === "match" || q.type === "slots") {
    q.items.forEach((item, index) => {
      const row = document.createElement("div");
      row.className = "slot";
      const label = document.createElement("div");
      label.textContent = item.label;
      const select = document.createElement("select");
      select.dataset.index = String(index);
      select.innerHTML = `<option value="">Выберите</option>` + q.options.map((option) => `<option>${option}</option>`).join("");
      row.append(label, select);
      area.appendChild(row);
    });
  }
}

function chip(token, fromPool) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "chip";
  button.textContent = token;
  button.addEventListener("click", () => {
    if (state.locked) return;
    const pool = $("pool");
    const built = $("built");
    if (fromPool) {
      built.appendChild(chip(token, false));
      button.remove();
    } else {
      pool.appendChild(chip(token, true));
      button.remove();
    }
  });
  return button;
}

function readAnswer(q) {
  if (q.type === "text" || q.type === "sql" || q.type === "number") {
    return $("userAnswer").value;
  }
  if (q.type === "choice") {
    const picked = document.querySelector("input[name=choice]:checked");
    return picked ? picked.value : "";
  }
  if (q.type === "multi") {
    return [...document.querySelectorAll("input[name=multi]:checked")].map((el) => el.value);
  }
  if (q.type === "order") {
    return [...$("built").children].map((el) => el.textContent);
  }
  if (q.type === "match" || q.type === "slots") {
    return [...$("answerArea").querySelectorAll("select")].map((el) => el.value);
  }
  return "";
}

function isCorrect(q, answer) {
  if (q.type === "text") {
    const got = normalize(answer);
    return q.accept.some((item) => normalize(item) === got);
  }
  if (q.type === "number") return String(answer).trim() === String(q.answer);
  if (q.type === "choice") return normalize(answer) === normalize(q.answer);
  if (q.type === "multi") return sameSet(answer, q.answer) || (q.also && sameSet(answer, q.also));
  if (q.type === "order") {
    return answer.length === q.tokens.length && answer.every((item, i) => item === q.tokens[i]);
  }
  if (q.type === "match") {
    return q.items.every((item, i) => normalize(answer[i]) === normalize(item.answer));
  }
  if (q.type === "slots") {
    if (q.alt) {
      const main = q.items.every((item, i) => normalize(answer[i]) === normalize(item.answer));
      const alt = q.alt.every((value, i) => normalize(answer[i]) === normalize(value));
      return main || alt;
    }
    return q.items.every((item, i) => normalize(answer[i]) === normalize(item.answer));
  }
  if (q.type === "sql") {
    if (!String(answer).trim()) return false;
    if (q.forbid && q.forbid.some((part) => sqlNorm(answer).includes(sqlNorm(part)))) return false;
    return q.need.every((part) => sqlNorm(answer).includes(sqlNorm(part))) && (!q.needAny || q.needAny.some((group) => includesAll(answer, group)));
  }
  return false;
}

function correctText(q) {
  if (q.type === "order") return q.tokens.join(" ");
  if (q.type === "multi") return q.answer.join(", ");
  if (q.type === "match" || q.type === "slots") {
    return q.items.map((item) => `${item.label}: ${item.answer}`).join("\n");
  }
  if (q.type === "sql" || q.type === "text") return q.show;
  return String(q.answer);
}

function check() {
  if (state.locked) return;
  const q = current();
  const answer = readAnswer(q);
  const empty = answer === "" || (Array.isArray(answer) && (answer.length === 0 || answer.some((item) => item === "")));
  if (empty) {
    $("result").className = "result bad";
    $("result").textContent = "Сначала дайте ответ, потом нажмите «Проверить».";
    $("result").classList.remove("hidden");
    return;
  }
  const ok = isCorrect(q, answer);
  state.locked = true;
  state.answered += 1;
  if (ok) state.correct += 1;
  else state.wrong.push(q);
  $("score").textContent = `${state.correct} / ${state.answered}`;
  $("checkBtn").classList.add("hidden");
  $("nextBtn").classList.remove("hidden");
  $("result").classList.remove("hidden");
  $("result").className = ok ? "result ok" : "result bad";
  const extra = q.explain ? `\n\n${q.explain}` : "";
  $("result").textContent = ok
    ? `Верно.\nПравильный ответ:\n${correctText(q)}${extra}`
    : `Неверно.\nПравильный ответ:\n${correctText(q)}${extra}`;
}

function next() {
  if (state.index + 1 >= state.list.length) {
    finish();
    return;
  }
  state.index += 1;
  renderQuestion();
}

function finish() {
  $("quiz").classList.add("hidden");
  $("finish").classList.remove("hidden");
  $("finishText").textContent = `Верных ответов: ${state.correct} из ${state.list.length}.`;
  $("review").innerHTML = state.wrong.length
    ? state.wrong.map((q) => `<div class="review-item"><strong>${q.prompt}</strong>${correctText(q)}</div>`).join("")
    : "<p>Ошибок нет.</p>";
}

$("startBtn").addEventListener("click", startQuiz);
$("checkBtn").addEventListener("click", check);
$("nextBtn").addEventListener("click", next);
$("againBtn").addEventListener("click", () => {
  $("finish").classList.add("hidden");
  $("start").classList.remove("hidden");
  $("score").textContent = "0 / 0";
});
fillTopics();
