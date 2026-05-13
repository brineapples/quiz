const schemaUrl = "comprehensive_statistics_quiz_schema.json";
const storageKey = "comprehensive-statistics-quiz-state";
const themeKey = "comprehensive-statistics-quiz-theme";

const els = {
  totalQuestions: document.querySelector("#totalQuestions"),
  answeredCount: document.querySelector("#answeredCount"),
  correctCount: document.querySelector("#correctCount"),
  overallScore: document.querySelector("#overallScore"),
  overallPercent: document.querySelector("#overallPercent"),
  overallBar: document.querySelector("#overallBar"),
  categoryScores: document.querySelector("#categoryScores"),
  categoryBoard: document.querySelector("#categoryBoard"),
  quizFeed: document.querySelector("#quizFeed"),
  emptyState: document.querySelector("#emptyState"),
  categoryFilter: document.querySelector("#categoryFilter"),
  difficultyFilter: document.querySelector("#difficultyFilter"),
  statusFilter: document.querySelector("#statusFilter"),
  searchInput: document.querySelector("#searchInput"),
  resetQuiz: document.querySelector("#resetQuiz"),
  themeToggle: document.querySelector("#themeToggle"),
};

let questions = [];
let answers = {};

const cleanText = (value = "") =>
  String(value)
    .replaceAll("\u00ce\u00a3", "\u03a3")
    .replaceAll("\u00e2\u2030\u02c6", "\u2248")
    .replaceAll("\u00e2\u20ac\u201c", "-")
    .replaceAll("\u00e2\u20ac\u201d", "-")
    .replaceAll("\u00e2\u20ac\u2122", "'")
    .replaceAll("\u00e2\u20ac\u0153", '"')
    .replaceAll("\u00e2\u20ac\u009d", '"')
    .replaceAll("x x_", "\u00d7 x_");

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const getCategories = () => [...new Set(questions.map((question) => question.category))];

const getQuestionState = (question) => {
  const selected = answers[question.id];
  if (!selected) return "unanswered";
  return selected === question.answer.option_id ? "correct" : "incorrect";
};

const getStats = () => {
  const total = questions.length;
  const answered = questions.filter((question) => answers[question.id]).length;
  const correct = questions.filter((question) => getQuestionState(question) === "correct").length;
  const categories = getCategories().map((category) => {
    const categoryQuestions = questions.filter((question) => question.category === category);
    const categoryCorrect = categoryQuestions.filter((question) => getQuestionState(question) === "correct").length;
    const categoryAnswered = categoryQuestions.filter((question) => answers[question.id]).length;
    return {
      category,
      total: categoryQuestions.length,
      answered: categoryAnswered,
      correct: categoryCorrect,
      percent: categoryQuestions.length ? Math.round((categoryCorrect / categoryQuestions.length) * 100) : 0,
    };
  });

  return {
    total,
    answered,
    correct,
    percent: total ? Math.round((correct / total) * 100) : 0,
    categories,
  };
};

const saveState = () => {
  localStorage.setItem(storageKey, JSON.stringify(answers));
};

const loadState = () => {
  try {
    answers = JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    answers = {};
  }
};

const setTheme = (theme) => {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(themeKey, theme);
  els.themeToggle.querySelector(".theme-icon").textContent = theme === "light" ? "L" : "D";
};

const initTheme = () => {
  const saved = localStorage.getItem(themeKey);
  if (saved) {
    setTheme(saved);
    return;
  }

  const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  setTheme(prefersLight ? "light" : "dark");
};

const renderFilters = () => {
  getCategories().forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    els.categoryFilter.appendChild(option);
  });
};

const renderScores = () => {
  const stats = getStats();

  els.totalQuestions.textContent = stats.total;
  els.answeredCount.textContent = stats.answered;
  els.correctCount.textContent = stats.correct;
  els.overallScore.textContent = `${stats.correct}/${stats.total}`;
  els.overallPercent.textContent = `${stats.percent}%`;
  els.overallBar.style.width = `${stats.percent}%`;

  els.categoryScores.innerHTML = "";
  stats.categories.forEach((item) => {
    const pill = document.createElement("div");
    pill.className = "mini-score";
    pill.innerHTML = `
      <span>${cleanText(item.category)}</span>
      <strong>${item.correct}/${item.total}</strong>
    `;
    els.categoryScores.appendChild(pill);
  });

  els.categoryBoard.innerHTML = "";
  stats.categories.forEach((item) => {
    const card = document.createElement("article");
    card.className = "stat-card";
    card.innerHTML = `
      <h2>${cleanText(item.category)}</h2>
      <div class="stat-line">
        <strong>${item.correct}/${item.total}</strong>
        <span>${item.answered} answered &bull; ${item.percent}%</span>
      </div>
      <div class="thin-bar" aria-hidden="true"><span style="width: ${item.percent}%"></span></div>
    `;
    els.categoryBoard.appendChild(card);
  });
};

const getFilteredQuestions = () => {
  const category = els.categoryFilter.value;
  const difficulty = els.difficultyFilter.value;
  const status = els.statusFilter.value;
  const search = els.searchInput.value.trim().toLowerCase();

  return questions.filter((question) => {
    const matchesCategory = category === "all" || question.category === category;
    const matchesDifficulty = difficulty === "all" || question.difficulty === difficulty;
    const state = getQuestionState(question);
    const matchesStatus = status === "all" || state === status;
    const haystack = [
      question.id,
      question.category,
      question.sub_category,
      question.prompt,
      question.difficulty,
      ...(question.tags || []),
    ]
      .join(" ")
      .toLowerCase();
    const matchesSearch = !search || haystack.includes(search);

    return matchesCategory && matchesDifficulty && matchesStatus && matchesSearch;
  });
};

const renderQuestion = (question, index) => {
  const state = getQuestionState(question);
  const selected = answers[question.id];
  const card = document.createElement("article");
  card.className = `question-card ${state}`;
  card.id = question.id;
  card.dataset.category = question.category;

  const options = question.options
    .map((option) => {
      const isSelected = selected === option.id;
      const isAnswer = question.answer.option_id === option.id;
      const classes = ["option"];

      if (selected && isSelected && isAnswer) classes.push("selected", "correct");
      if (selected && isSelected && !isAnswer) classes.push("selected", "incorrect");
      if (selected && isAnswer) classes.push("revealed-answer");

      return `
        <button class="${classes.join(" ")}" type="button" data-question-id="${question.id}" data-option-id="${option.id}">
          <span class="option-letter">${option.id}</span>
          <span class="option-text">${cleanText(option.text)}</span>
        </button>
      `;
    })
    .join("");

  const sourcePages = question.source?.pages?.length ? `, p. ${question.source.pages.join(", ")}` : "";
  const resultLabel = state === "correct" ? "Correct" : state === "incorrect" ? "Needs review" : "";
  const feedbackTitle = state === "correct" ? "Nice, that answer is correct." : "Review this one.";

  card.innerHTML = `
    <div class="question-top">
      <div class="question-meta">
        <span class="pill">${cleanText(question.category)}</span>
        <span class="pill">${cleanText(question.sub_category)}</span>
        <span class="pill ${question.difficulty}">${question.difficulty}</span>
        ${resultLabel ? `<span class="pill">${resultLabel}</span>` : ""}
      </div>
      <span class="question-number">${index + 1}</span>
    </div>
    <div class="question-body">
      <p class="prompt">${cleanText(question.prompt)}</p>
      <div class="options">${options}</div>
      <div class="feedback ${selected ? "show" : ""}">
        <strong>${feedbackTitle}</strong>
        <span>${cleanText(question.explanation)}</span>
      </div>
      <div class="source-note">${question.id} &bull; ${cleanText(question.source?.file || "Source file")}${sourcePages}</div>
    </div>
  `;

  return card;
};

const renderQuestions = () => {
  const filtered = getFilteredQuestions();
  els.quizFeed.innerHTML = "";

  filtered.forEach((question, index) => {
    els.quizFeed.appendChild(renderQuestion(question, index));
  });

  els.emptyState.hidden = filtered.length > 0;
};

const render = () => {
  renderScores();
  renderQuestions();
};

const handleAnswer = (event) => {
  const button = event.target.closest(".option");
  if (!button) return;

  answers[button.dataset.questionId] = button.dataset.optionId;
  saveState();
  render();

  const questionCard = document.getElementById(button.dataset.questionId);
  if (questionCard) {
    questionCard.scrollIntoView({ block: "nearest" });
  }
};

const resetQuiz = () => {
  answers = {};
  saveState();
  render();
};

const loadQuiz = async () => {
  try {
    const response = await fetch(schemaUrl);
    if (!response.ok) throw new Error(`Could not load ${schemaUrl}`);
    const data = await response.json();
    questions = data.questions || [];
    document.title = cleanText(data.title || "Comprehensive Statistics Quiz");
    loadState();
    renderFilters();
    render();
  } catch (error) {
    els.quizFeed.innerHTML = `
      <article class="question-card">
        <div class="question-body">
          <p class="prompt">The quiz schema could not be loaded.</p>
          <p class="source-note">${error.message}</p>
        </div>
      </article>
    `;
  }
};

els.quizFeed.addEventListener("click", handleAnswer);
els.categoryFilter.addEventListener("change", renderQuestions);
els.difficultyFilter.addEventListener("change", renderQuestions);
els.statusFilter.addEventListener("change", renderQuestions);
els.searchInput.addEventListener("input", renderQuestions);
els.resetQuiz.addEventListener("click", resetQuiz);
els.themeToggle.addEventListener("click", () => {
  const current = document.documentElement.dataset.theme || "dark";
  setTheme(current === "light" ? "dark" : "light");
});

initTheme();
loadQuiz();
