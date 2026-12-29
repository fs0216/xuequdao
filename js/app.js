(function () {
  'use strict';

  const { GRADE_META, TEXTBOOKS, getChapters, getGradeChapters, getUnits } = window.MathCurriculum;
  const { generateQuestions, isCorrect } = window.MathGenerators;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const STORAGE_KEY = 'math-adventure-v1';
  const COLORS = ['#4b9fe0', '#ff8b61', '#54bda0', '#8a78e6', '#ef7394', '#e9a637', '#39a9c5', '#7aae4e'];
  const CHOICE_KEYS = ['A', 'B', 'C', 'D'];
  const CHAPTER_QUESTION_COUNT = 20;
  const EXAM_QUESTION_COUNT = 20;
  const EXAM_DURATION_SECONDS = 60 * 60;

  const defaultStore = () => ({
    settings: { grade: 1, textbook: 'pep', semester: 1, sound: true, freeMode: false },
    progress: {},
    stats: { answered: 0, correct: 0, energy: 0 },
    mistakes: [],
    examHistory: [],
    daily: { date: '', answered: 0, correct: 0, stars: 0, quizzes: 0 },
  });

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultStore();
      const parsed = JSON.parse(raw);
      const base = defaultStore();
      return {
        settings: { ...base.settings, ...(parsed.settings || {}) },
        progress: parsed.progress || {},
        stats: { ...base.stats, ...(parsed.stats || {}) },
        mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
        examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory.slice(0, 50) : [],
        daily: { ...base.daily, ...(parsed.daily || {}) },
      };
    } catch (_) { return defaultStore(); }
  }

  let store = loadStore();
  let quiz = null;
  let answered = false;
  let inputValue = '';
  let soundOn = store.settings.sound !== false;
  let audioCtx = null;
  let pendingChoiceHandler = null;
  let lastResultData = null;
  let interactiveState = null;
  let exam = null;
  let examTimerId = null;
  let lastExamConfig = null;
  let lastExamRecord = null;
  const openUnits = new Set();
  let openUnitsContext = '';

  function saveStore() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (_) { /* storage may be unavailable */ }
  }

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function ensureDaily() {
    const key = todayKey();
    if (store.daily.date !== key) store.daily = { date: key, answered: 0, correct: 0, stars: 0, quizzes: 0 };
  }

  function escapeHtml(value = '') {
    return String(value).replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function toast(message, kind = '') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = message;
    $('#toastStack').appendChild(el);
    setTimeout(() => el.classList.add('out'), 2500);
    setTimeout(() => el.remove(), 2900);
  }

  function initAudio() {
    if (!soundOn) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (_) { return null; }
  }

  function tone(freq, duration = 0.1, type = 'sine', volume = 0.035, delay = 0) {
    if (!soundOn) return;
    const audio = initAudio(); if (!audio) return;
    const osc = audio.createOscillator(); const gain = audio.createGain(); const start = audio.currentTime + delay;
    osc.type = type; osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(volume, start + 0.01); gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(audio.destination); osc.start(start); osc.stop(start + duration + 0.03);
  }

  function playCorrect() { tone(523, 0.11, 'sine', 0.04); tone(659, 0.12, 'sine', 0.04, 0.09); tone(784, 0.18, 'sine', 0.045, 0.18); }
  function playWrong() { tone(210, 0.13, 'triangle', 0.035); tone(165, 0.18, 'triangle', 0.03, 0.11); }
  function playClick() { tone(420, 0.05, 'sine', 0.022); }
  function playWin() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'sine', 0.045, i * 0.11)); }

  function totalStars() {
    return Object.values(store.progress).reduce((sum, item) => sum + (item.stars || 0), 0);
  }

  function chapterProgress(id) {
    return store.progress[id] || { stars: 0, best: 0, plays: 0 };
  }

  function renderHome() {
    ensureDaily();
    const { grade, textbook, semester } = store.settings;
    const meta = GRADE_META[grade];
    const book = TEXTBOOKS.find((b) => b.id === textbook) || TEXTBOOKS[0];
    const chapters = getChapters(grade, semester, textbook);
    const units = getUnits(grade, semester, textbook);

    $$('#gradePicker button').forEach((b) => b.classList.toggle('active', Number(b.dataset.grade) === grade));
    $('#heroMotto').textContent = meta.motto;
    $('#mapGradeTitle').textContent = `${meta.label} · ${semester === 1 ? '上册' : '下册'}`;
    $('#semesterSummary').textContent = units ? `${book.label} · ${units.length} 个单元关卡地图` : `${book.label} · 本学期 ${chapters.length} 个知识站点`;
    $('#semesterSubSummary').textContent = units ? '逐课时闯关，完成全部课时后挑战单元 BOSS' : `${meta.label}${semester === 1 ? '上册' : '下册'}重点内容，按顺序闯关或自由选择任意章节`;
    $('#mapBannerIcon').textContent = ['🚀', '🌈', '🧭', '🌟', '🔭', '🏆'][grade - 1];
    $('.map-banner').classList.toggle('has-adventure', Boolean(units));
    $('#catalogBadges').hidden = !units;
    $('#freeModeBtn').hidden = !units;
    $('#freeModeBtn').classList.toggle('active', Boolean(store.settings.freeMode));
    $('#freeModeBtn').textContent = `自由模式：${store.settings.freeMode ? '开' : '关'}`;
    $$('#semesterSwitch button').forEach((b) => b.classList.toggle('active', Number(b.dataset.semester) === semester));
    $('#textbookSelect').innerHTML = TEXTBOOKS.map((b) => `<option value="${b.id}" ${b.id === textbook ? 'selected' : ''}>${b.label}</option>`).join('');

    const completed = chapters.filter((c) => chapterProgress(c.id).stars > 0).length;
    $('#semesterProgressBar').style.width = `${chapters.length ? completed / chapters.length * 100 : 0}%`;
    $('#semesterProgressText').textContent = `${completed} / ${chapters.length} 已完成`;
    $('#chapterMap').classList.toggle('unit-mode', Boolean(units));
    if (units) renderAdventureMap(units);
    else renderFlatMap(chapters);

    const stars = totalStars();
    $('#headerStars').textContent = stars;
    $('#headerEnergy').textContent = store.stats.energy;
    $('#mistakeCount').textContent = store.mistakes.length;
    $('#mistakeCount').hidden = store.mistakes.length === 0;
    const level = Math.floor(store.stats.energy / 100) + 1;
    const levelEnergy = store.stats.energy % 100;
    $('#levelBadge').textContent = `Lv.${level}`;
    $('#growthText').textContent = `${levelEnergy} / 100`;
    $('#growthBar').style.width = `${levelEnergy}%`;
    const uniqueChapters = Object.values(store.progress).filter((p) => p.stars > 0).length;
    const accuracy = store.stats.answered ? Math.round(store.stats.correct / store.stats.answered * 100) : 0;
    $('#reportChapters').textContent = uniqueChapters;
    $('#reportCorrect').textContent = store.stats.correct;
    $('#reportAccuracy').textContent = `${accuracy}%`;
    $('#mistakeMiniText').textContent = store.mistakes.length ? `有 ${store.mistakes.length} 道错题等你弄懂` : '还没有错题，继续保持！';
    renderExamEntry();

    const date = new Date();
    $('#todayLabel').textContent = `${date.getMonth() + 1}月${date.getDate()}日`;
    const goals = [
      { done: store.daily.quizzes >= 1, title: '完成 1 次闯关', tip: '章节挑战或今日挑战都可以', count: `${Math.min(1, store.daily.quizzes)} / 1` },
      { done: store.daily.answered >= 10, title: '认真作答 10 道题', tip: '弄懂思路比只求速度更重要', count: `${Math.min(10, store.daily.answered)} / 10` },
      { done: store.daily.stars >= 5, title: '收集 5 颗小星星', tip: '闯关正确率越高，星星越多', count: `${Math.min(5, store.daily.stars)} / 5` },
    ];
    $('#dailyGoals').innerHTML = goals.map((g) => `<div class="goal-row ${g.done ? 'done' : ''}"><span class="goal-check">${g.done ? '✓' : '○'}</span><div class="goal-copy"><b>${g.title}</b><small>${g.tip}</small></div><span class="goal-count">${g.count}</span></div>`).join('');
    saveStore();
  }

  // ---------- 章节考试 ----------
  function formatExamClock(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
  }

  function formatExamDate(timestamp) {
    const date = new Date(timestamp);
    return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  function renderExamEntry() {
    const history = store.examHistory || [];
    const latest = history[0];
    $('#examLatestScore').textContent = latest ? latest.score : '--';
    $('#examLatestLabel').textContent = latest ? `${formatExamDate(latest.createdAt)} · 共 ${history.length} 次` : '还没有考试记录';
  }

  function renderExamHistoryList() {
    const history = store.examHistory || [];
    $('#examHistoryCount').textContent = `共 ${history.length} 次`;
    const list = $('#examHistoryList');
    if (!history.length) {
      list.innerHTML = '<div class="exam-history-empty"><span>📝</span>还没有考试记录。完成第一次考试后，这里会保存分数、用时和错题解析。</div>';
      return;
    }
    list.innerHTML = history.map((record) => `<article class="exam-history-item">
      <span class="exam-history-icon">${record.scope === 'whole' ? '📚' : escapeHtml(record.chapterIcon || '📝')}</span>
      <div class="exam-history-info"><b>${escapeHtml(record.title)}</b><small>${formatExamDate(record.createdAt)} · 用时 ${formatExamClock(record.usedSeconds)} · 答对 ${record.correct}/${record.total}</small></div>
      <div class="exam-history-score">${record.score}<small>分</small></div>
      <button class="exam-history-view" data-exam-record="${escapeHtml(record.id)}">查看解析</button>
    </article>`).join('');
  }

  function openExamSetup() {
    const { grade, semester, textbook } = store.settings;
    const chapters = currentChapters();
    const book = TEXTBOOKS.find((b) => b.id === textbook) || TEXTBOOKS[0];
    const previous = $('#examChapterSelect').value;
    $('#examScopeLabel').textContent = `${GRADE_META[grade].label} · ${semester === 1 ? '上册' : '下册'} · ${book.label}`;
    $('#examChapterSelect').innerHTML = `<option value="whole">整册综合考试（混合本学期全部章节）</option>${chapters.map((chapter) => `<option value="${escapeHtml(chapter.id)}">${escapeHtml(chapter.title)}${chapter.unitTitle ? ` · ${escapeHtml(chapter.unitTitle)}` : ''}</option>`).join('')}`;
    if ([...$('#examChapterSelect').options].some((option) => option.value === previous)) $('#examChapterSelect').value = previous;
    renderExamHistoryList();
    $('body').style.overflow = 'hidden';
    $('#examSetupModal').classList.add('visible');
    playClick();
  }

  function closeExamSetup() {
    $('#examSetupModal').classList.remove('visible');
    if (!$$('.modal-layer.visible').length) $('body').style.overflow = '';
  }

  function examSafeConfig(gen, cfg = {}) {
    const next = { ...cfg };
    if (gen === 'classify' && next.interactive) { delete next.interactive; next.mode = 'own'; }
    if (gen === 'multiply' && next.interactive) { delete next.interactive; next.concept = true; }
    if (gen === 'divide' && next.interactive) { delete next.interactive; next.min = 2; next.max = 6; next.word = true; }
    if (gen === 'direction' && next.interactive) { delete next.interactive; next.mode = 'basic'; }
    return next;
  }

  function examChapterFor(chapter) {
    const cfg = examSafeConfig(chapter.gen, chapter.cfg || {});
    if (chapter.gen === 'unitBoss' && Array.isArray(cfg.pool)) {
      cfg.pool = cfg.pool.map((item) => ({ ...item, cfg: examSafeConfig(item.gen, item.cfg || {}) }));
    }
    return { ...chapter, cfg };
  }

  function buildExamQuestions(scope, chapters, selectedChapter) {
    const targets = scope === 'whole' ? chapters : [selectedChapter].filter(Boolean);
    const pool = [];
    targets.forEach((chapter) => {
      const safeChapter = examChapterFor(chapter);
      try {
        const generated = generateQuestions(safeChapter, scope === 'whole' ? 14 : 70).filter((question) => question && question.kind !== 'interactive');
        pool.push(...generated);
      } catch (_) { /* ignore one unavailable generator and use the rest */ }
    });
    const unique = [];
    const seen = new Set();
    shuffle(pool).forEach((question) => {
      const key = `${question.prompt}|${question.answer}|${JSON.stringify(question.options || null)}`;
      if (!seen.has(key)) { seen.add(key); unique.push(question); }
    });
    if (!unique.length) return [];
    const questions = unique.slice(0, EXAM_QUESTION_COUNT);
    while (questions.length < EXAM_QUESTION_COUNT) {
      const source = unique[questions.length % unique.length];
      questions.push({ ...source, id: `${source.id}-exam-repeat-${questions.length}` });
    }
    return shuffle(questions);
  }

  function startExam(scope = 'whole', chapterId = '') {
    const chapters = currentChapters();
    const selectedChapter = scope === 'chapter' ? chapters.find((chapter) => chapter.id === chapterId) : null;
    if (scope === 'chapter' && !selectedChapter) { toast('没有找到所选章节，请重新选择。', 'error'); return; }
    const questions = buildExamQuestions(scope, chapters, selectedChapter);
    if (questions.length !== EXAM_QUESTION_COUNT) { toast('考试题目生成失败，请稍后再试。', 'error'); return; }
    closeExamSetup();
    clearInterval(examTimerId);
    const { grade, semester, textbook } = store.settings;
    const book = TEXTBOOKS.find((b) => b.id === textbook) || TEXTBOOKS[0];
    const title = scope === 'whole' ? `${GRADE_META[grade].label}${semester === 1 ? '上册' : '下册'} · 整册综合考试` : `${selectedChapter.title} · 章节考试`;
    lastExamConfig = { scope, chapterId: selectedChapter?.id || '', grade, semester, textbook };
    const now = Date.now();
    exam = {
      id: `exam-${now}-${Math.random().toString(36).slice(2, 7)}`,
      scope, chapterId: selectedChapter?.id || '', title, icon: selectedChapter?.icon || '📝',
      grade, semester, textbook, textbookLabel: book.label,
      questions, answers: Array(EXAM_QUESTION_COUNT).fill(''), index: 0,
      startedAt: now, endsAt: now + EXAM_DURATION_SECONDS * 1000,
      secondsLeft: EXAM_DURATION_SECONDS, submitting: false,
    };
    $('#homeView').hidden = true;
    $('#gameView').hidden = true;
    $('#examView').hidden = false;
    $('#examResultOverlay').hidden = true;
    $('#examTitleIcon').textContent = exam.icon;
    $('#examTitle').textContent = exam.title;
    $('#examTitleMeta').textContent = `${book.label} · 60 分钟 · 满分 100 分`;
    renderExamQuestion();
    updateExamTimer();
    examTimerId = setInterval(updateExamTimer, 500);
    window.scrollTo({ top: 0, behavior: 'instant' });
    playClick();
  }

  function renderExamQuestion() {
    if (!exam) return;
    const question = exam.questions[exam.index];
    const answer = exam.answers[exam.index] || '';
    const total = exam.questions.length;
    $('#examQuestionCounter').textContent = `第 ${exam.index + 1} / ${total} 题`;
    $('#examQuestionPrompt').textContent = question.prompt;
    const visual = $('#examQuestionVisual');
    const visualHtml = renderVisual(question.visual);
    visual.hidden = !visualHtml;
    visual.innerHTML = visualHtml;
    const area = $('#examAnswerArea');
    if (question.kind === 'choice') {
      area.innerHTML = `<div class="choice-grid">${question.options.map((option, index) => `<button class="choice-btn exam-choice ${String(answer) === String(option) ? 'selected' : ''}" data-exam-choice="${index}" style="--choice-color:${COLORS[index % COLORS.length]}"><span class="choice-key">${CHOICE_KEYS[index]}</span><span>${escapeHtml(option)}</span></button>`).join('')}</div>`;
    } else {
      area.innerHTML = `<div class="exam-input-wrap"><input class="exam-answer-input" id="examAnswerInput" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${escapeHtml(answer)}" placeholder="输入答案"><small>输入完成后可以按 Enter 前往下一题，答案不会提前显示对错。</small></div>`;
    }
    const answeredCount = exam.answers.filter((value) => String(value).trim() !== '').length;
    $('#examAnsweredCount').textContent = `已答 ${answeredCount} / ${total}`;
    $('#examProgressFill').style.width = `${(exam.index + 1) / total * 100}%`;
    $('#examPrevBtn').disabled = exam.index === 0;
    const isLast = exam.index === total - 1;
    $('#examNextBtn').disabled = isLast;
    $('#examNextBtn').innerHTML = isLast ? '<span>已是最后一题</span><b>✓</b>' : '<span>下一题</span><b>→</b>';
    renderExamSheet();
  }

  function renderExamSheet() {
    if (!exam) return;
    const answeredCount = exam.answers.filter((value) => String(value).trim() !== '').length;
    $('#examSheetSummary').textContent = `已完成 ${answeredCount} 题`;
    $('#examSheet').innerHTML = exam.questions.map((_, index) => {
      const answeredQuestion = String(exam.answers[index] || '').trim() !== '';
      return `<button class="${index === exam.index ? 'current ' : ''}${answeredQuestion ? 'answered' : ''}" data-exam-jump="${index}">${index + 1}</button>`;
    }).join('');
  }

  function updateExamTimer() {
    if (!exam || exam.submitting) return;
    const secondsLeft = Math.max(0, Math.ceil((exam.endsAt - Date.now()) / 1000));
    exam.secondsLeft = secondsLeft;
    $('#examTimer').textContent = formatExamClock(secondsLeft);
    $('#examClock').classList.toggle('urgent', secondsLeft <= 300);
    if (secondsLeft <= 0) finishExam(true);
  }

  function setExamAnswer(value) {
    if (!exam) return;
    exam.answers[exam.index] = String(value ?? '');
    renderExamSheet();
    const answeredCount = exam.answers.filter((item) => String(item).trim() !== '').length;
    $('#examAnsweredCount').textContent = `已答 ${answeredCount} / ${exam.questions.length}`;
  }

  function goToExamQuestion(index) {
    if (!exam || index < 0 || index >= exam.questions.length) return;
    exam.index = index;
    renderExamQuestion();
    playClick();
  }

  function submitExam() {
    if (!exam || exam.submitting) return;
    const unanswered = exam.answers.filter((value) => String(value).trim() === '').length;
    if (unanswered && !window.confirm(`还有 ${unanswered} 道题没有作答，确定现在交卷吗？`)) return;
    finishExam(false);
  }

  function finishExam(autoSubmitted) {
    if (!exam || exam.submitting) return;
    exam.submitting = true;
    clearInterval(examTimerId);
    const source = exam;
    const details = source.questions.map((question, index) => {
      const userAnswer = String(source.answers[index] || '').trim();
      return { question, userAnswer, correct: userAnswer !== '' && isCorrect(question, userAnswer) };
    });
    const correct = details.filter((item) => item.correct).length;
    const total = details.length;
    const score = Math.round(correct / total * 100);
    const usedSeconds = Math.min(EXAM_DURATION_SECONDS, Math.max(0, Math.round((Date.now() - source.startedAt) / 1000)));
    const record = {
      id: source.id, createdAt: Date.now(), scope: source.scope,
      chapterId: source.chapterId, chapterTitle: source.title, chapterIcon: source.icon, title: source.title,
      grade: source.grade, semester: source.semester, textbook: source.textbook, textbookLabel: source.textbookLabel,
      score, totalScore: 100, correct, total, wrong: total - correct,
      usedSeconds: autoSubmitted ? EXAM_DURATION_SECONDS : usedSeconds, autoSubmitted,
      answers: details,
    };
    store.examHistory = [record, ...(store.examHistory || [])].slice(0, 50);
    saveStore();
    lastExamRecord = record;
    exam = null;
    $('#examClock').classList.remove('urgent');
    showExamResultRecord(record);
    if (score >= 60) playWin(); else playWrong();
  }

  function showExamResultRecord(record) {
    if (!record) return;
    const score = Number(record.score) || 0;
    const wrongItems = (record.answers || []).filter((item) => !item.correct);
    const comments = score >= 90 ? '太棒了，基础很扎实！' : score >= 80 ? '掌握得很好，再细心一点！' : score >= 60 ? '已经掌握主要内容，继续巩固！' : '先认真复习错题，再来挑战！';
    $('#examResultKicker').textContent = score >= 90 ? 'EXCELLENT EXAM' : score >= 60 ? 'EXAM COMPLETE' : 'KEEP LEARNING';
    $('#examResultTitle').textContent = score >= 90 ? '考试优秀！' : score >= 60 ? '考试完成！' : '继续加油！';
    $('#examResultSubtitle').textContent = record.autoSubmitted ? '考试时间到，系统已自动交卷并保存成绩。' : '本次成绩和错题解析已保存在考试记录中。';
    $('#examFinalScore').textContent = score;
    $('#examScoreRing').style.setProperty('--score-pct', `${score}%`);
    $('#examScoreComment').textContent = comments;
    $('#examResultChapter').textContent = `${record.textbookLabel || ''} · ${record.title}`;
    $('#examResultCorrect').textContent = `${record.correct} / ${record.total}`;
    $('#examResultWrong').textContent = record.wrong;
    $('#examResultUsed').textContent = formatExamClock(record.usedSeconds);
    const attempts = (store.examHistory || []).filter((item) => item.scope === record.scope && item.chapterId === record.chapterId && item.grade === record.grade && item.semester === record.semester && item.textbook === record.textbook).length;
    $('#examResultAttempts').textContent = attempts;
    $('#examReviewTitle').textContent = wrongItems.length ? '错题解析' : '考试表现';
    $('#examReviewSummary').textContent = wrongItems.length ? `需要复习 ${wrongItems.length} 题` : '全部答对';
    const review = $('#examReviewList');
    if (!wrongItems.length) {
      review.innerHTML = '<div class="exam-perfect"><span>🌟</span><b>所有题目都答对了！</b><small>这次考试没有错题，继续保持细心和认真。</small></div>';
    } else {
      review.innerHTML = wrongItems.map((item, index) => {
        const question = item.question;
        const visualHtml = renderVisual(question.visual);
        return `<article class="exam-review-item"><header><span>错题 ${index + 1}</span><span>你的答案：${escapeHtml(item.userAnswer || '未作答')}</span></header><p>${escapeHtml(question.prompt)}</p>${visualHtml ? `<div class="exam-review-visual">${visualHtml}</div>` : ''}<div class="exam-review-answer"><b>正确答案：${escapeHtml(String(question.answer))}</b><br>${escapeHtml(question.explanation || '请重新读题，再检查每一步。')}</div></article>`;
      }).join('');
    }
    lastExamConfig = { scope: record.scope, chapterId: record.chapterId, grade: record.grade, semester: record.semester, textbook: record.textbook };
    $('#examResultAgainBtn').hidden = false;
    $('#examResultOverlay').hidden = false;
    $('#examResultOverlay').scrollTop = 0;
  }

  function closeExamResult() {
    $('#examResultOverlay').hidden = true;
    if (!$('#examView').hidden) {
      $('#examView').hidden = true;
      $('#homeView').hidden = false;
      renderHome();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  function leaveExam() {
    clearInterval(examTimerId);
    exam = null;
    $('#examResultOverlay').hidden = true;
    $('#examView').hidden = true;
    $('#homeView').hidden = false;
    $('#gameView').hidden = true;
    renderHome();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function retryLastExam() {
    if (!lastExamConfig) return;
    $('#examResultOverlay').hidden = true;
    if (lastExamConfig.grade && lastExamConfig.grade !== store.settings.grade) store.settings.grade = lastExamConfig.grade;
    if (lastExamConfig.semester && lastExamConfig.semester !== store.settings.semester) store.settings.semester = lastExamConfig.semester;
    if (lastExamConfig.textbook && lastExamConfig.textbook !== store.settings.textbook) store.settings.textbook = lastExamConfig.textbook;
    saveStore();
    renderHome();
    startExam(lastExamConfig.scope, lastExamConfig.chapterId);
  }

  function renderFlatMap(chapters) {
    const nextId = (chapters.find((c) => chapterProgress(c.id).stars === 0) || chapters[0])?.id;
    $('#chapterMap').innerHTML = chapters.map((chapter, idx) => {
      const p = chapterProgress(chapter.id);
      const color = COLORS[idx % COLORS.length];
      const soft = hexToSoft(color);
      const stars = [1, 2, 3].map((n) => `<span class="${p.stars >= n ? 'on' : ''}">★</span>`).join('');
      return `<article class="chapter-card ${p.stars > 0 ? 'completed' : ''} ${chapter.id === nextId ? 'next-up' : ''}" style="--accent:${color};--accent-soft:${soft}" data-chapter="${chapter.id}">
        <span class="chapter-index">STAGE ${String(chapter.index).padStart(2, '0')}</span>
        <div class="chapter-icon">${chapter.icon}</div>
        <div class="chapter-info"><h3 title="${escapeHtml(chapter.title)}">${escapeHtml(chapter.title)}</h3>
          <div class="chapter-skills">${chapter.skills.map((s) => `<span>${escapeHtml(s)}</span>`).join('')}</div>
          <div class="chapter-stars" title="最佳成绩 ${p.best || 0}%">${stars}</div>
        </div>
        <button class="chapter-play" data-play="${chapter.id}" aria-label="开始${escapeHtml(chapter.title)}">${p.stars > 0 ? '↻' : '▶'}</button>
      </article>`;
    }).join('');
  }

  function renderAdventureMap(units) {
    const allPrevDone = { value: true };
    let currentUnitId = units.find((unit) => unit.stages.some((stage) => chapterProgress(stage.id).stars === 0))?.id || units[units.length - 1].id;
    const unitsContext = `${store.settings.grade}-${store.settings.semester}-${store.settings.textbook}`;
    if (unitsContext !== openUnitsContext) {
      openUnitsContext = unitsContext;
      openUnits.clear();
      openUnits.add(currentUnitId);
    }
    const html = units.map((unit, unitIdx) => {
      const stageHtml = unit.stages.map((stage) => {
        const p = chapterProgress(stage.id);
        const unlocked = Boolean(store.settings.freeMode) || allPrevDone.value;
        allPrevDone.value = allPrevDone.value && p.stars > 0;
        const isBoss = stage.stageType === 'boss';
        const stateLabel = unlocked ? (p.stars > 0 ? '已通关' : isBoss ? 'BOSS' : '可挑战') : '未解锁';
        const stars = [1, 2, 3].map((n) => `<span class="${p.stars >= n ? 'on' : ''}">★</span>`).join('');
        return `<button class="stage-card ${p.stars > 0 ? 'done' : ''} ${unlocked ? '' : 'locked'} ${isBoss ? 'boss' : ''}" style="--unit:${unit.color}" data-play="${stage.id}" data-locked="${unlocked ? 'false' : 'true'}">
          <span class="stage-state">${stateLabel}</span>
          <span class="stage-node">${isBoss ? '👾' : stage.index}</span>
          <h4>${escapeHtml(stage.title)}</h4>
          <p>${stage.skills.slice(0, 2).map(escapeHtml).join(' · ')}</p>
          <div class="stage-stars">${stars}</div>
          <span class="stage-play-hint">${unlocked ? (p.stars > 0 ? '再次挑战 ↻' : isBoss ? '挑战 BOSS ⚔' : '开始闯关 ▶') : '🔒 先完成上一关'}</span>
        </button>`;
      }).join('');
      const completed = unit.stages.filter((stage) => chapterProgress(stage.id).stars > 0).length;
      const earnedStars = unit.stages.reduce((sum, stage) => sum + chapterProgress(stage.id).stars, 0);
      const unitLabels = { g2a_u1: '第一单元', g2a_u2: '第二单元', g2a_u3: '第三单元', g2a_p1: '综合实践', g2a_u4: '第四单元', g2a_p2: '综合实践', g2a_u5: '第五单元' };
      const unitType = unitLabels[unit.id] || `第 ${unitIdx + 1} 单元`;
      const open = openUnits.has(unit.id) || unit.id === currentUnitId;
      return `<section class="unit-card ${open ? 'open' : ''} ${unit.id === currentUnitId ? 'current-unit' : ''}" style="--unit:${unit.color}" data-unit="${unit.id}">
        <button class="unit-head" data-unit-toggle="${unit.id}" aria-expanded="${open}">
          <span class="unit-emblem">${unit.icon}</span>
          <span class="unit-title-wrap"><small>${unitType}</small><h3>${escapeHtml(unit.title)}</h3><p>${escapeHtml(unit.description)}</p></span>
          <span class="unit-progress"><b>${earnedStars} / ${unit.stages.length * 3} ★</b><small>${completed} / ${unit.stages.length} 关完成</small></span>
          <span class="unit-chevron">›</span>
        </button>
        <div class="unit-body"><div class="unit-path">${stageHtml}</div></div>
      </section>`;
    }).join('');
    $('#chapterMap').innerHTML = `<div class="unit-list">${html}</div>`;
  }

  function hexToSoft(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * 0.15 + 255 * 0.85);
    const g = Math.round(((n >> 8) & 255) * 0.15 + 255 * 0.85);
    const b = Math.round((n & 255) * 0.15 + 255 * 0.85);
    return `rgb(${r}, ${g}, ${b})`;
  }

  // ---------- 闯关与出题 ----------
  function currentChapters() { return getChapters(store.settings.grade, store.settings.semester, store.settings.textbook); }

  function startChapter(chapter) {
    const questions = generateQuestions(chapter, CHAPTER_QUESTION_COUNT);
    if (questions.length < 1) { toast('题目生成失败，请稍后再试。', 'error'); return; }
    const isBoss = chapter.stageType === 'boss';
    const stageMeta = chapter.unitId
      ? `${GRADE_META[chapter.grade].label} · 人教版2025新 · ${chapter.unitTitle} · 第 ${chapter.indexInUnit} 关`
      : `${GRADE_META[chapter.grade].label} · ${TEXTBOOKS.find((b) => b.id === chapter.textbook)?.label || '教材'} · 第 ${chapter.index} 站`;
    launchQuiz({
      kind: 'chapter', title: chapter.title, icon: chapter.icon,
      meta: stageMeta,
      chapterId: chapter.id, chapterRef: chapter, questions,
      boss: isBoss, bossName: chapter.bossName || '单元守关怪',
    });
  }

  function startDailyChallenge() {
    ensureDaily();
    const all = getGradeChapters(store.settings.grade, store.settings.textbook);
    const selected = shuffle(all).slice(0, 8);
    const questions = selected.flatMap((chapter) => generateQuestions(chapter, 1));
    launchQuiz({
      kind: 'daily', title: '今日能量挑战', icon: '☀️',
      meta: `${GRADE_META[store.settings.grade].label} · 混合知识点 · ${selected.length} 题`,
      chapterId: `daily-${todayKey()}`, chapterRef: null, questions,
    });
  }

  function startMistakeChallenge() {
    if (!store.mistakes.length) { toast('错题本是空的，先保持下去吧！'); return; }
    const questions = store.mistakes.slice(0, 8).map((item) => ({ ...item.question, _mistakeId: item.id }));
    launchQuiz({
      kind: 'mistakes', title: '错题重新挑战', icon: '📕', meta: `从错题本精选 ${questions.length} 题 · 弄懂就是进步`,
      chapterId: 'mistakes-session', chapterRef: null, questions,
    });
  }

  function launchQuiz(config) {
    lastResultData = null;
    quiz = {
      ...config, questions: config.questions,
      index: 0, correct: 0, wrong: 0, combo: 0, maxCombo: 0, energy: 0, hearts: 3,
      boss: Boolean(config.boss), bossHp: config.boss ? config.questions.length : 0, bossMax: config.questions.length,
      answers: [], startedAt: Date.now(),
    };
    answered = false; inputValue = '';
    $('#resultOverlay').hidden = true;
    $('#resultReview').hidden = true;
    $('#floatingFx').innerHTML = '';
    $('#homeView').hidden = true;
    $('#gameView').hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('#gameChapterIcon').textContent = config.icon;
    $('#gameChapterTitle').textContent = config.title;
    $('#gameChapterMeta').textContent = config.meta;
    $('#gameSoundBtn').classList.toggle('muted', !soundOn);
    buildQuestNodes();
    updateBossUI();
    renderQuestion();
    playClick();
  }

  function buildQuestNodes() {
    const count = quiz.questions.length;
    $('#questNodes').classList.toggle('many', count > 12);
    $('#questNodes').innerHTML = quiz.questions.map((_, i) => `<span class="quest-node" data-node="${i}">${i + 1}</span>`).join('');
    $('#questLineFill').style.width = '0%';
    $('#bossNode').classList.remove('reached');
  }

  function renderQuestion() {
    if (!quiz) return;
    answered = false; inputValue = '';
    interactiveState = null;
    const q = quiz.questions[quiz.index];
    const total = quiz.questions.length;
    const stageNames = ['热身启动', '穿过星光小径', '跨过数字桥', '进入智慧森林', '解开能量锁', '挑战迷雾山谷', '点亮最后一颗星', '开启终点宝箱'];
    $('#questionCounter').textContent = `第 ${quiz.index + 1} / ${total} 题`;
    $('#questStageLabel').textContent = stageNames[Math.min(stageNames.length - 1, Math.floor(quiz.index / Math.max(1, total) * stageNames.length))];
    $('#questionBadge').textContent = quiz.kind === 'daily' ? '今日混合挑战' : quiz.kind === 'mistakes' ? '错题再挑战' : `${quiz.chapterRef?.skills[0] || '知识闯关'} · 第 ${quiz.index + 1} 题`;
    $('#comboBadge').textContent = `🔥 连击 × ${quiz.combo}`;
    $('#comboBadge').classList.toggle('active', quiz.combo >= 2);
    $('#questionPrompt').textContent = q.prompt;
    const visual = $('#questionVisual');
    const visualHtml = renderVisual(q.visual);
    visual.hidden = !visualHtml;
    visual.innerHTML = visualHtml || '';
    $('#answerArea').style.opacity = '1';
    $('#feedbackPanel').hidden = true;
    $('#feedbackPanel').className = 'feedback-panel';
    $('#quizCard').classList.remove('answered');
    $('#coachFox').textContent = '🦊';
    $('#coachFox').classList.remove('happy');
    $('#coachText').textContent = q.kind === 'choice' ? '先读懂题目，再选出你认为正确的答案。' : q.kind === 'interactive' ? '这一关要亲自动手操作。按提示完成后，再提交你的挑战结果。' : '在右边或者下面的数字键盘里输入答案，再点“确认”。';
    updateSessionUI();
    updateQuestUI();
    updateBossUI();
    renderAnswerArea(q);
  }

  function updateBossUI(hit = false) {
    const box = $('#bossBattle');
    if (!quiz?.boss) { box.hidden = true; return; }
    box.hidden = false;
    $('#bossName').textContent = quiz.bossName;
    $('#bossHpText').textContent = `${quiz.bossHp} / ${quiz.bossMax}`;
    $('#bossHpFill').style.width = `${quiz.bossMax ? quiz.bossHp / quiz.bossMax * 100 : 0}%`;
    $('#bossPortrait').textContent = quiz.bossHp > 0 ? '👾' : '💫';
    if (hit) { $('#bossPortrait').classList.remove('hit'); void $('#bossPortrait').offsetWidth; $('#bossPortrait').classList.add('hit'); }
  }

  function updateSessionUI() {
    if (!quiz) return;
    $('#sessionCorrect').textContent = quiz.correct;
    $('#sessionCombo').textContent = quiz.combo;
    $('#sessionEnergy').textContent = quiz.energy;
    $('#energyMeterFill').style.width = `${Math.min(100, quiz.energy / (quiz.questions.length * 16) * 100)}%`;
    $('#heartCount').textContent = quiz.hearts;
  }

  function updateQuestUI() {
    if (!quiz) return;
    $$('.quest-node').forEach((node, i) => {
      node.classList.remove('current');
      if (i === quiz.index && !answered) node.classList.add('current');
    });
    const done = quiz.answers.length;
    $('#questLineFill').style.width = `${Math.min(100, done / quiz.questions.length * 100)}%`;
  }

  function renderAnswerArea(q) {
    const area = $('#answerArea');
    if (q.kind === 'interactive') {
      area.onclick = null;
      renderInteractive(q);
      return;
    }
    if (q.kind === 'choice') {
      area.innerHTML = `<div class="choice-grid">${q.options.map((opt, i) => `<button class="choice-btn" data-choice="${i}" style="--choice-color:${COLORS[i]}"><span class="choice-key">${CHOICE_KEYS[i]}</span><span>${escapeHtml(opt)}</span></button>`).join('')}</div>`;
    } else {
      area.innerHTML = `<div class="number-pad-wrap"><div class="answer-input-display empty" id="answerDisplay"></div><div class="number-pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="num-key" data-key="${n}">${n}</button>`).join('')}
        <button class="num-key utility" data-key="dot">.</button><button class="num-key" data-key="0">0</button><button class="num-key utility" data-key="back">⌫</button>
        <button class="num-key utility" data-key="clear" style="grid-column:span 2">清空</button><button class="num-key confirm" data-key="submit">确认答案 ✓</button>
      </div><div class="answer-hint">提示：小数请用“.”，输入完成后按 Enter 也可以确认</div></div>`;
    }
    pendingChoiceHandler = (event) => {
      const button = event.target.closest('[data-choice]');
      if (button && !answered) submitAnswer(q.options[Number(button.dataset.choice)], button);
    };
    area.onclick = (event) => {
      const choice = event.target.closest('[data-choice]');
      if (choice && !answered) { submitAnswer(q.options[Number(choice.dataset.choice)], choice); return; }
      const key = event.target.closest('[data-key]');
      if (key && !answered) handleKey(key.dataset.key);
    };
  }

  function interactiveShell(inner, submitLabel = '提交挑战 ✓') {
    return `<div class="interactive-stage"><div id="interactiveRoot">${inner}</div><div class="interactive-submit-row"><button class="primary-btn" id="interactiveSubmitBtn"><span>${submitLabel}</span><b>→</b></button></div></div>`;
  }

  function renderInteractive(q) {
    if (q.subtype === 'sort') {
      interactiveState = { selected: null, assign: {} };
      paintSort(q);
    } else if (q.subtype === 'array') {
      interactiveState = { cells: new Set() };
      paintArray(q);
    } else if (q.subtype === 'share') {
      interactiveState = { bins: Array(q.data.groups).fill(0) };
      paintShare(q);
    } else if (q.subtype === 'route') {
      interactiveState = { pos: [...q.data.start] };
      paintRoute(q);
    }
  }

  function bindInteractive(q, checker) {
    const root = $('#interactiveRoot');
    const submit = $('#interactiveSubmitBtn');
    if (submit) submit.addEventListener('click', () => {
      if (answered) return;
      const result = checker();
      submitAnswer(result.summary || '完成互动挑战', submit, Boolean(result.ok));
    });
    return root;
  }

  function paintSort(q) {
    const st = interactiveState, area = $('#answerArea');
    const pool = q.data.items.filter((item) => st.assign[item.id] === undefined);
    const inner = `<div class="interactive-pool">${pool.map((item) => `<button class="drag-item ${st.selected === item.id ? 'selected' : ''}" data-pick="${item.id}" title="${escapeHtml(item.name)}">${item.emoji}<span>${escapeHtml(item.name)}</span></button>`).join('')}</div>
      <div class="sort-bins" style="--bins:${q.data.bins.length}">${q.data.bins.map((bin) => `<button class="sort-bin" data-bin="${bin.id}"><div class="bin-head"><span>${bin.icon}</span>${escapeHtml(bin.name)}</div><div class="bin-items">${q.data.items.filter((item) => st.assign[item.id] === bin.id).map((item) => `<span class="drag-item" data-return="${item.id}" title="点一下放回物品区">${item.emoji}</span>`).join('')}</div></button>`).join('')}</div>`;
    area.innerHTML = interactiveShell(inner);
    const root = bindInteractive(q, () => {
      const ok = q.data.items.every((item) => st.assign[item.id] === item.cat);
      return { ok, summary: ok ? '所有物品分类正确' : '物品还没有全部分到正确的筐里' };
    });
    root.onclick = (event) => {
      const pick = event.target.closest('[data-pick]');
      if (pick) { st.selected = st.selected === pick.dataset.pick ? null : pick.dataset.pick; playClick(); paintSort(q); return; }
      const bin = event.target.closest('[data-bin]');
      if (bin && st.selected) { st.assign[st.selected] = Number(bin.dataset.bin); st.selected = null; tone(480, 0.06, 'sine', 0.025); paintSort(q); return; }
      const ret = event.target.closest('[data-return]');
      if (ret) { delete st.assign[ret.dataset.return]; st.selected = null; playClick(); paintSort(q); return; }
    };
  }

  function paintArray(q) {
    const st = interactiveState, area = $('#answerArea'), d = q.data;
    const cells = [];
    for (let r = 0; r < d.maxRows; r += 1) for (let c = 0; c < d.maxCols; c += 1) {
      const key = `${r}-${c}`;
      cells.push(`<button class="array-cell ${st.cells.has(key) ? 'on' : ''}" data-cell="${key}" aria-label="第${r + 1}行第${c + 1}列"></button>`);
    }
    const inner = `<div class="array-builder" style="grid-template-columns:repeat(${d.maxCols},35px)">${cells.join('')}</div><div class="builder-tools"><button class="mini-tool-btn" data-builder-clear>清空重摆</button><span style="font-size:9px;color:#6d879f">目标：${d.rows} 行 × ${d.cols} 列</span></div>`;
    area.innerHTML = interactiveShell(inner);
    const root = bindInteractive(q, () => {
      if (st.cells.size !== d.rows * d.cols) return { ok: false, summary: `摆了 ${st.cells.size} 个圆点` };
      const pts = [...st.cells].map((x) => x.split('-').map(Number));
      const minR = Math.min(...pts.map((p) => p[0])), maxR = Math.max(...pts.map((p) => p[0]));
      const minC = Math.min(...pts.map((p) => p[1])), maxC = Math.max(...pts.map((p) => p[1]));
      const h = maxR - minR + 1, w = maxC - minC + 1;
      const rectangular = h * w === st.cells.size;
      const orientation = (h === d.rows && w === d.cols) || (h === d.cols && w === d.rows);
      return { ok: rectangular && orientation, summary: `摆出了 ${h} × ${w} 的阵列` };
    });
    root.onclick = (event) => {
      if (event.target.closest('[data-builder-clear]')) { st.cells.clear(); playClick(); paintArray(q); return; }
      const cell = event.target.closest('[data-cell]'); if (!cell) return;
      if (st.cells.has(cell.dataset.cell)) st.cells.delete(cell.dataset.cell); else st.cells.add(cell.dataset.cell);
      tone(st.cells.has(cell.dataset.cell) ? 520 : 330, 0.05, 'sine', 0.025); paintArray(q);
    };
  }

  function paintShare(q) {
    const st = interactiveState, area = $('#answerArea'), d = q.data;
    const used = st.bins.reduce((a, b) => a + b, 0), remaining = d.total - used;
    const inner = `<div class="share-token-pool ${remaining === 0 ? 'empty' : ''}">${Array.from({ length: remaining }, () => `<span>${d.item}</span>`).join('')}</div>
      <div class="share-bins" style="--bins:${d.groups}">${st.bins.map((count, i) => `<button class="share-bin" data-share-bin="${i}"><div class="bin-head"><span>🍽️</span>第 ${i + 1} 盘 · ${count} 个</div><div class="bin-items">${Array.from({ length: count }, () => `<span class="drag-item" data-take="${i}" title="分完后可点一下拿回一个">${d.item}</span>`).join('')}</div></button>`).join('')}</div><div class="builder-tools"><button class="mini-tool-btn" data-share-reset>重新分配</button></div>`;
    area.innerHTML = interactiveShell(inner);
    const root = bindInteractive(q, () => {
      const ok = remaining === 0 && st.bins.every((n) => n === d.total / d.groups);
      return { ok, summary: `每盘放了 ${st.bins.join('、')} 个` };
    });
    root.onclick = (event) => {
      if (event.target.closest('[data-share-reset]')) { st.bins.fill(0); playClick(); paintShare(q); return; }
      const bin = event.target.closest('[data-share-bin]');
      if (bin && remaining > 0) { st.bins[Number(bin.dataset.shareBin)] += 1; tone(470, 0.05, 'sine', 0.025); paintShare(q); return; }
      const take = event.target.closest('[data-take]');
      if (take) { const i = Number(take.dataset.take); if (st.bins[i] > 0) st.bins[i] -= 1; playClick(); paintShare(q); return; }
    };
  }

  function paintRoute(q) {
    const st = interactiveState, area = $('#answerArea'), d = q.data;
    const cells = [];
    for (let r = 0; r < d.size; r += 1) for (let c = 0; c < d.size; c += 1) {
      const isPlayer = st.pos[0] === r && st.pos[1] === c, isTarget = d.target[0] === r && d.target[1] === c;
      cells.push(`<div class="route-cell ${isTarget ? 'target' : ''} ${isPlayer ? 'player' : ''}">${isPlayer ? '🧭' : isTarget ? '⭐' : ''}</div>`);
    }
    const inner = `<div class="route-board" style="grid-template-columns:repeat(${d.size},43px)">${cells.join('')}</div><div class="route-dpad"><button class="route-move up" data-move="up">↑ 北</button><button class="route-move left" data-move="left">← 西</button><button class="route-move down" data-move="down">↓ 南</button><button class="route-move right" data-move="right">→ 东</button></div><div class="builder-tools"><button class="mini-tool-btn" data-route-reset>回到起点</button></div>`;
    area.innerHTML = interactiveShell(inner);
    const root = bindInteractive(q, () => ({ ok: st.pos[0] === d.target[0] && st.pos[1] === d.target[1], summary: st.pos[0] === d.target[0] && st.pos[1] === d.target[1] ? '成功到达星星' : '还没有走到星星' }));
    root.onclick = (event) => {
      if (event.target.closest('[data-route-reset]')) { st.pos = [...d.start]; playClick(); paintRoute(q); return; }
      const btn = event.target.closest('[data-move]'); if (!btn) return;
      const delta = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[btn.dataset.move];
      const nr = st.pos[0] + delta[0], nc = st.pos[1] + delta[1];
      if (nr >= 0 && nr < d.size && nc >= 0 && nc < d.size) { st.pos = [nr, nc]; tone(400 + (nr + nc) * 25, 0.05, 'sine', 0.025); }
      paintRoute(q);
    };
  }

  function handleKey(key) {
    if (answered || !quiz) return;
    const q = quiz.questions[quiz.index];
    if (q.kind !== 'input') return;
    if (/^\d$/.test(key)) { if (inputValue.length < 12) inputValue += key; }
    else if (key === 'dot') { if (!inputValue.includes('.')) inputValue += inputValue ? '.' : '0.'; }
    else if (key === 'back') inputValue = inputValue.slice(0, -1);
    else if (key === 'clear') inputValue = '';
    else if (key === 'submit') { if (inputValue === '') { toast('请先输入答案哦'); tone(190, 0.08); return; } submitAnswer(inputValue, null); return; }
    updateInputDisplay();
    playClick();
  }

  function updateInputDisplay() {
    const display = $('#answerDisplay'); if (!display) return;
    display.textContent = inputValue;
    display.classList.toggle('empty', inputValue === '');
  }

  function submitAnswer(userAnswer, clickedButton, correctOverride = null) {
    if (answered || !quiz) return;
    answered = true;
    const q = quiz.questions[quiz.index];
    const correct = correctOverride === null ? isCorrect(q, userAnswer) : Boolean(correctOverride);
    quiz.answers.push({ question: q, userAnswer: String(userAnswer), correct });

    if (q.kind === 'choice') {
      $$('.choice-btn').forEach((btn) => {
        const value = q.options[Number(btn.dataset.choice)];
        btn.disabled = true;
        if (value === q.answer) btn.classList.add('correct');
        else if (btn === clickedButton) btn.classList.add('wrong');
        else btn.classList.add('dimmed');
      });
    } else if (q.kind === 'input') {
      $$('.num-key').forEach((btn) => { btn.disabled = true; });
      const display = $('#answerDisplay');
      if (display) { display.textContent = inputValue; display.classList.remove('empty'); display.style.borderColor = correct ? '#57bfa0' : '#ef7775'; display.style.background = correct ? '#effaf6' : '#fff4f3'; }
    } else if (q.kind === 'interactive') {
      $$('#interactiveRoot button').forEach((btn) => { btn.disabled = true; });
    }

    ensureDaily();
    store.stats.answered += 1;
    store.daily.answered += 1;
    if (correct) {
      quiz.correct += 1; quiz.combo += 1; quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo);
      const earned = 10 + Math.min(5, Math.max(0, quiz.combo - 1)) * 2;
      quiz.energy += earned;
      store.stats.correct += 1; store.stats.energy += earned; store.daily.correct += 1;
      if (quiz.boss) { quiz.bossHp = Math.max(0, quiz.bossHp - 1); updateBossUI(true); }
      // 在普通闯关中答对同题，会自动从错题本移除。
      store.mistakes = store.mistakes.filter((m) => m.id !== q._mistakeId && !(m.chapterId === quiz.chapterId && m.question.prompt === q.prompt));
      showFeedback(true, q, earned);
      spawnScore(`+${earned} 能量`, true);
      playCorrect();
      $('#coachFox').textContent = ['🦊', '😄', '🥳', '🤩'][Math.min(3, quiz.combo)];
      $('#coachFox').classList.add('happy');
      $('#coachText').textContent = quiz.combo >= 3 ? `太厉害了！已经连续答对 ${quiz.combo} 题，保持这个节奏！` : pickCoach(['思路很清楚，就是这样！', '答对啦！读懂题意是解题的第一步。', '漂亮！你的能量又增加了。', '稳稳拿下，继续向前！']);
    } else {
      quiz.wrong += 1; quiz.combo = 0; quiz.hearts = Math.max(0, quiz.hearts - 1); quiz.energy += 2;
      store.stats.energy += 2;
      if (quiz.boss) updateBossUI(false);
      addMistake(q, userAnswer);
      showFeedback(false, q, 2);
      spawnScore('+2 加油能量', false);
      playWrong();
      $('#heartCounter').classList.remove('pulse'); void $('#heartCounter').offsetWidth; $('#heartCounter').classList.add('pulse');
      $('#coachFox').textContent = '🤔';
      $('#coachText').textContent = '差一点就对了！读一读下面的解析，把这一步想明白，就真正学会啦。';
    }
    const node = $(`.quest-node[data-node="${quiz.index}"]`);
    if (node) { node.classList.remove('current'); node.classList.add(correct ? 'correct' : 'wrong'); node.textContent = correct ? '✓' : '!' ; }
    if (quiz.index === quiz.questions.length - 1) $('#questLineFill').style.width = '100%';
    updateSessionUI(); updateQuestUI(); saveStore();
  }

  function pickCoach(list) { return list[Math.floor(Math.random() * list.length)]; }

  function showFeedback(correct, q, earned) {
    const panel = $('#feedbackPanel');
    panel.hidden = false; panel.className = `feedback-panel ${correct ? 'correct' : 'wrong'}`;
    $('#feedbackIcon').textContent = correct ? '✓' : '💡';
    const bossHit = correct && quiz.boss ? '击中 BOSS！' : '';
    $('#feedbackTitle').textContent = correct ? `${bossHit}${pickCoach(['答对啦，能量满满！', '太棒了，思路正确！', '漂亮，这一题拿下！'])}` : q.kind === 'interactive' ? '差一点！对照解析看看哪里需要调整' : `差一点！正确答案是：${q.answer}`;
    $('#feedbackExplanation').textContent = q.explanation;
    const isLast = quiz.index === quiz.questions.length - 1;
    $('#nextQuestionBtn').innerHTML = `<span>${isLast ? '查看闯关成绩' : '继续前进'}</span><b>→</b>`;
    if (isLast) $('#bossNode').classList.add('reached');
    $('#answerArea').style.opacity = '.82';
  }

  function nextQuestion() {
    if (!answered || !quiz) return;
    if (quiz.index >= quiz.questions.length - 1) { finishQuiz(); return; }
    quiz.index += 1;
    $('#answerArea').style.opacity = '1';
    renderQuestion();
    playClick();
  }

  function addMistake(question, userAnswer) {
    if (question._mistakeId) {
      const existing = store.mistakes.find((m) => m.id === question._mistakeId);
      if (existing) {
        existing.userAnswer = String(userAnswer);
        existing.question = { ...question };
        delete existing.question._mistakeId;
        return;
      }
    }
    const chapterId = quiz.chapterId || 'mixed';
    const item = {
      id: `${chapterId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      chapterId, chapterTitle: quiz.title, chapterIcon: quiz.icon, chapterMeta: quiz.meta,
      question: { ...question }, userAnswer: String(userAnswer), createdAt: Date.now(),
    };
    store.mistakes = store.mistakes.filter((m) => !(m.chapterId === chapterId && m.question.prompt === question.prompt));
    store.mistakes.unshift(item);
    store.mistakes = store.mistakes.slice(0, 60);
  }

  function spawnScore(text, positive) {
    const el = document.createElement('div');
    el.className = 'float-score'; el.textContent = text;
    if (!positive) el.style.color = '#e9795f';
    el.style.left = `${50 + (Math.random() * 18 - 9)}%`; el.style.top = `${42 + Math.random() * 12}%`;
    $('#floatingFx').appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function finishQuiz() {
    const total = quiz.questions.length;
    const accuracy = Math.round(quiz.correct / total * 100);
    const stars = accuracy >= 90 ? 3 : accuracy >= 80 ? 2 : accuracy >= 60 ? 1 : 0;
    ensureDaily();
    store.daily.quizzes += 1; store.daily.stars += stars;
    if (quiz.kind === 'chapter' && quiz.chapterRef) {
      const prev = chapterProgress(quiz.chapterId);
      store.progress[quiz.chapterId] = { stars: Math.max(prev.stars || 0, stars), best: Math.max(prev.best || 0, accuracy), plays: (prev.plays || 0) + 1, updatedAt: Date.now() };
    }
    saveStore();
    lastResultData = { accuracy, stars, total, correct: quiz.correct, energy: quiz.energy, maxCombo: quiz.maxCombo, answers: quiz.answers };
    const messages = [
      '别着急，先看看本次解析，把没弄懂的地方补上，再来一次一定更棒！',
      '基础已经掌握啦！再细心一点，下一次就能向两颗星出发。',
      '表现很棒！只有少数地方需要再检查，你已经很接近满星了。',
      '太出色了！思路清晰又认真，三颗星全部点亮！',
    ];
    const bossDefeated = quiz.boss && quiz.bossHp <= 0;
    $('#resultKicker').textContent = bossDefeated ? 'BOSS DEFEATED' : stars === 3 ? 'PERFECT QUEST' : stars > 0 ? 'MISSION COMPLETE' : 'KEEP GOING';
    $('#resultTitle').textContent = quiz.boss ? (bossDefeated ? 'BOSS 击败！关卡通过！' : `BOSS 还剩 ${quiz.bossHp} 点能量`) : (stars === 3 ? '满星闯关成功！' : stars > 0 ? '闯关完成，真棒！' : '完成挑战，再试一次！');
    $('#resultSubtitle').textContent = quiz.kind === 'chapter' ? `「${quiz.title}」本次探险结束` : `「${quiz.title}」本次挑战结束`;
    $$('#resultStars span').forEach((s, i) => { s.classList.toggle('on', i < stars); s.style.animationDelay = `${i * 0.12}s`; });
    $('#resultCorrect').textContent = `${quiz.correct} / ${total}`;
    $('#resultAccuracy').textContent = `${accuracy}%`;
    $('#resultEnergy').textContent = `+${quiz.energy}`;
    $('#resultCombo').textContent = quiz.maxCombo;
    const finalMessage = quiz.boss && !bossDefeated ? `每题答对可以攻击 BOSS 一次。看看本次解析，把没掌握的地方补上，再来挑战 ${quiz.bossName}！` : messages[stars];
    $('#resultMessage').innerHTML = `<span>${bossDefeated ? '⚔️' : stars === 3 ? '🥳' : stars > 0 ? '🦊' : '🌱'}</span><p>${finalMessage}</p>`;
    renderReviewList();
    $('#resultReview').hidden = true;
    $('#confettiLayer').innerHTML = stars >= 2 ? Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--c:${['#ffc94f', '#ff8b61', '#57bfa0', '#4b9fe0', '#8a78e6', '#ef7394'][i % 6]};--d:${2.2 + (i % 5) * 0.35}s;--delay:${(i % 7) * 0.14}s"></i>`).join('') : '';
    $('#resultOverlay').hidden = false;
    $('#resultOverlay').scrollTop = 0;
    if (stars >= 2) playWin(); else if (stars === 1) playCorrect(); else playWrong();
  }

  function renderReviewList() {
    if (!lastResultData) return;
    $('#resultReview').innerHTML = lastResultData.answers.map((item, i) => `<div class="review-item ${item.correct ? 'correct' : 'wrong'}"><div class="review-head"><span>第 ${i + 1} 题 · ${item.correct ? '答对了' : '需要再看一看'}</span><span>你的答案：${escapeHtml(item.userAnswer)}</span></div><p>${escapeHtml(item.question.prompt)}</p><div class="review-answer"><b>正确答案：${escapeHtml(String(item.question.answer))}</b>　${escapeHtml(item.question.explanation)}</div></div>`).join('');
  }

  function exitQuiz() {
    $('#gameView').hidden = true;
    $('#homeView').hidden = false;
    $('#resultOverlay').hidden = true;
    quiz = null; answered = false;
    $('#floatingFx').innerHTML = '';
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    renderHome();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function retryCurrentChallenge() {
    if (!quiz) return;
    const previous = quiz;
    $('#resultOverlay').hidden = true;
    if (previous.kind === 'chapter') startChapter(previous.chapterRef);
    else if (previous.kind === 'daily') startDailyChallenge();
    else if (previous.kind === 'mistakes') startMistakeChallenge();
  }

  // ---------- 错题本 ----------
  function openMistakes() {
    renderMistakes();
    $('body').style.overflow = 'hidden';
    $('#mistakesModal').classList.add('visible');
    playClick();
  }

  function closeModal(id) {
    $('#' + id).classList.remove('visible');
    if (!$$('.modal-layer.visible').length) $('body').style.overflow = '';
  }

  function renderMistakes() {
    const list = $('#mistakeList');
    $('#mistakeSummary').textContent = store.mistakes.length ? `共 ${store.mistakes.length} 道错题，建议先读完解析再重做` : '暂无错题';
    $('#retryMistakesBtn').disabled = !store.mistakes.length;
    if (!store.mistakes.length) {
      list.innerHTML = '<div class="empty-state"><span>🌱</span><b>错题本是空的</b><p>答错的题会自动收藏在这里，弄懂后回来重新挑战吧。</p></div>';
      return;
    }
    list.innerHTML = store.mistakes.map((item) => `<article class="mistake-item" data-mistake="${item.id}">
      <div><div class="mistake-meta"><span>${item.chapterIcon || '📘'} ${escapeHtml(item.chapterTitle)}</span><span>你的答案：${escapeHtml(item.userAnswer)}</span></div>
        <h4>${escapeHtml(item.question.prompt)}</h4><div class="mistake-explain"><b>正确答案：${escapeHtml(String(item.question.answer))}</b><br>${escapeHtml(item.question.explanation)}</div></div>
      <button class="mistake-remove" data-remove="${item.id}">已弄懂，移除</button>
    </article>`).join('');
  }

  // ---------- 题目图形渲染（与趣味玩法共用） ----------
  function renderVisual(v) { return window.MathVisuals ? window.MathVisuals.render(v) : ''; }

  // ---------- 朗读 ----------
  function readQuestion() {
    if (!quiz || !('speechSynthesis' in window)) { toast('当前浏览器暂不支持语音朗读'); return; }
    const q = quiz.questions[quiz.index];
    const text = q.kind === 'choice' ? `${q.prompt}。选项：${q.options.map((o, i) => `${CHOICE_KEYS[i]}，${o}`).join('；')}` : q.prompt.replace(/（　）/g, '括号');
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN'; utterance.rate = 0.88; utterance.pitch = 1.06;
    window.speechSynthesis.speak(utterance);
    tone(520, 0.06, 'sine', 0.025);
  }

  // ---------- 事件绑定 ----------
  $('#gradePicker').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-grade]'); if (!btn) return;
    store.settings.grade = Number(btn.dataset.grade); saveStore(); renderHome(); playClick(); tone(480, 0.07, 'sine', 0.025);
  });
  $('#semesterSwitch').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-semester]'); if (!btn) return;
    store.settings.semester = Number(btn.dataset.semester); saveStore(); renderHome(); playClick();
  });
  $('#textbookSelect').addEventListener('change', (event) => { store.settings.textbook = event.target.value; saveStore(); renderHome(); playClick(); });
  $('#openExamSetupBtn').addEventListener('click', openExamSetup);
  $$('[data-exam-close]').forEach((btn) => btn.addEventListener('click', closeExamSetup));
  $('#startExamBtn').addEventListener('click', () => {
    const value = $('#examChapterSelect').value;
    if (value === 'whole') startExam('whole');
    else startExam('chapter', value);
  });
  $('#examHistoryList').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-exam-record]'); if (!btn) return;
    const record = (store.examHistory || []).find((item) => item.id === btn.dataset.examRecord); if (!record) return;
    closeExamSetup();
    showExamResultRecord(record);
  });
  $('#examExitBtn').addEventListener('click', () => {
    if (!exam) { leaveExam(); return; }
    const hasAnswer = exam.answers.some((value) => String(value).trim() !== '');
    if (hasAnswer && !window.confirm('退出后本次考试不会保存，确定退出吗？')) return;
    leaveExam();
  });
  $('#examPrevBtn').addEventListener('click', () => { if (exam) goToExamQuestion(exam.index - 1); });
  $('#examNextBtn').addEventListener('click', () => { if (exam) goToExamQuestion(exam.index + 1); });
  $('#examSubmitBtn').addEventListener('click', submitExam);
  $('#examAnswerArea').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-exam-choice]'); if (!btn || !exam) return;
    const question = exam.questions[exam.index];
    const option = question.options[Number(btn.dataset.examChoice)];
    $$('.exam-choice', $('#examAnswerArea')).forEach((choice) => choice.classList.toggle('selected', choice === btn));
    setExamAnswer(option);
    playClick();
  });
  $('#examAnswerArea').addEventListener('input', (event) => {
    if (event.target.id === 'examAnswerInput') setExamAnswer(event.target.value);
  });
  $('#examSheet').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-exam-jump]'); if (btn) goToExamQuestion(Number(btn.dataset.examJump));
  });
  $('#examResultCloseBtn').addEventListener('click', closeExamResult);
  $('#examResultAgainBtn').addEventListener('click', retryLastExam);
  $('#chapterMap').addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-unit-toggle]');
    if (toggle) {
      const id = toggle.dataset.unitToggle;
      if (openUnits.has(id)) openUnits.delete(id); else openUnits.add(id);
      renderHome(); playClick();
      return;
    }
    const btn = event.target.closest('[data-play]'); if (!btn) return;
    if (btn.dataset.locked === 'true' && !store.settings.freeMode) { toast('先完成前面的关卡；也可以开启“自由模式”直接挑战这一关。'); return; }
    const chapter = currentChapters().find((c) => c.id === btn.dataset.play); if (chapter) startChapter(chapter);
  });
  $('#freeModeBtn').addEventListener('click', () => {
    store.settings.freeMode = !store.settings.freeMode; saveStore(); renderHome();
    toast(store.settings.freeMode ? '自由模式已开启，可以挑战任意关卡' : '自由模式已关闭，请按顺序闯关', 'success');
  });
  $('#dailyChallengeBtn').addEventListener('click', () => { initAudio(); startDailyChallenge(); });
  $('#chapterMap').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('[data-chapter]'); if (!card) return;
    event.preventDefault(); const chapter = currentChapters().find((c) => c.id === card.dataset.chapter); if (chapter) startChapter(chapter);
  });

  $('#openMistakesBtn').addEventListener('click', openMistakes);
  $('#openMistakesBtn2').addEventListener('click', openMistakes);
  $('#homeHelpBtn').addEventListener('click', () => { $('body').style.overflow = 'hidden'; $('#helpModal').classList.add('visible'); });
  $$('[data-close]').forEach((btn) => btn.addEventListener('click', () => closeModal(btn.dataset.close)));
  $$('.modal-layer').forEach((layer) => layer.addEventListener('mousedown', (event) => { if (event.target === layer) closeModal(layer.id); }));
  $('#mistakeList').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-remove]'); if (!btn) return;
    store.mistakes = store.mistakes.filter((m) => m.id !== btn.dataset.remove); saveStore(); renderMistakes(); renderHome(); toast('已经掌握，错题已移除', 'success'); playCorrect();
  });
  $('#retryMistakesBtn').addEventListener('click', () => { closeModal('mistakesModal'); startMistakeChallenge(); });

  $('#nextQuestionBtn').addEventListener('click', nextQuestion);
  $('#backToMapBtn').addEventListener('click', exitQuiz);
  $('#speakBtn').addEventListener('click', readQuestion);
  $('#readQuestionBtn').addEventListener('click', readQuestion);
  $('#gameSoundBtn').addEventListener('click', () => {
    soundOn = !soundOn; store.settings.sound = soundOn; saveStore(); $("#gameSoundBtn").classList.toggle('muted', !soundOn);
    if (soundOn) { initAudio(); playClick(); } toast(soundOn ? '音效已开启' : '音效已关闭');
  });
  $('#resultMapBtn').addEventListener('click', exitQuiz);
  $('#resultAgainBtn').addEventListener('click', retryCurrentChallenge);
  $('#resultReviewBtn').addEventListener('click', () => {
    const panel = $('#resultReview'); panel.hidden = !panel.hidden;
    $('#resultReviewBtn').textContent = panel.hidden ? '查看本次解析' : '收起本次解析';
    if (!panel.hidden) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('#brandHome').addEventListener('click', (event) => { event.preventDefault(); if (quiz) exitQuiz(); else window.scrollTo({ top: 0, behavior: 'smooth' }); });

  document.addEventListener('keydown', (event) => {
    if ($('#examView').hidden || !exam || !$('#examResultOverlay').hidden) return;
    const question = exam.questions[exam.index];
    if (event.target && event.target.id === 'examAnswerInput') {
      if (event.key === 'Enter') { event.preventDefault(); if (exam.index < exam.questions.length - 1) goToExamQuestion(exam.index + 1); }
      return;
    }
    if (question.kind === 'choice' && ['1', '2', '3', '4', 'a', 'b', 'c', 'd', 'A', 'B', 'C', 'D'].includes(event.key)) {
      const index = /^[1-4]$/.test(event.key) ? Number(event.key) - 1 : event.key.toLowerCase().charCodeAt(0) - 97;
      const btn = $(`.exam-choice[data-exam-choice="${index}"]`);
      if (btn) { event.preventDefault(); btn.click(); }
    } else if (event.key === 'ArrowLeft' && exam.index > 0) { event.preventDefault(); goToExamQuestion(exam.index - 1); }
    else if (event.key === 'ArrowRight' && exam.index < exam.questions.length - 1) { event.preventDefault(); goToExamQuestion(exam.index + 1); }
  });

  window.addEventListener('beforeunload', (event) => {
    if (!exam) return;
    event.preventDefault();
    event.returnValue = '';
  });

  document.addEventListener('keydown', (event) => {
    if ($('#gameView').hidden || !quiz || !$('#resultOverlay').hidden) return;
    if ($('#helpModal').classList.contains('visible') || $('#mistakesModal').classList.contains('visible')) return;
    const q = quiz.questions[quiz.index];
    if (answered) {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); nextQuestion(); }
      return;
    }
    if (q.kind === 'choice' && ['1', '2', '3', '4', 'a', 'b', 'c', 'd', 'A', 'B', 'C', 'D'].includes(event.key)) {
      const idx = /^[1-4]$/.test(event.key) ? Number(event.key) - 1 : event.key.toLowerCase().charCodeAt(0) - 97;
      const btn = $(`.choice-btn[data-choice="${idx}"]`); if (btn) { event.preventDefault(); submitAnswer(q.options[idx], btn); }
    } else if (q.kind === 'input') {
      if (/^\d$/.test(event.key)) { event.preventDefault(); handleKey(event.key); }
      else if (event.key === '.') { event.preventDefault(); handleKey('dot'); }
      else if (event.key === 'Backspace') { event.preventDefault(); handleKey('back'); }
      else if (event.key === 'Enter') { event.preventDefault(); handleKey('submit'); }
    }
  });

  // 首次运行数据检查，然后渲染首页。
  ensureDaily();
  if (!GRADE_META[store.settings.grade]) store.settings.grade = 1;
  if (store.settings.semester !== 2) store.settings.semester = 1;
  if (!TEXTBOOKS.some((b) => b.id === store.settings.textbook)) store.settings.textbook = 'pep';
  renderHome();

  window.__mathPractice = {
    get exam() { return exam; },
    get history() { return store.examHistory || []; },
    startExam,
  };

  // 可选离线缓存；在 file:// 或旧浏览器中静默跳过。
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
