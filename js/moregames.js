(function () {
  'use strict';

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var API = window.MathDefenseAPI;
  var STORE_KEY = 'math-more-games-v1';
  var CHOICE_KEYS = ['A', 'B', 'C', 'D'];
  var gameStore = loadStore();
  var current = null;
  var soundOn = gameStore.sound !== false;
  var audioCtx = null;
  var lastFrame = performance.now();
  var reactionTimer = null;

  function loadStore() {
    try {
      var data = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      return { mole: data.mole || {}, bridge: data.bridge || {}, memory: data.memory || {}, sound: data.sound !== false };
    } catch (e) { return { mole: {}, bridge: {}, memory: {}, sound: true }; }
  }
  function saveStore() { try { localStorage.setItem(STORE_KEY, JSON.stringify(gameStore)); } catch (e) { /* ignore */ } }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function escapeHtml(value) { return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function initAudio() {
    if (!soundOn) return null;
    try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); return audioCtx; } catch (e) { return null; }
  }
  function tone(freq, duration, type, volume, delay) {
    if (!soundOn) return; var audio = initAudio(); if (!audio) return;
    var osc = audio.createOscillator(), gain = audio.createGain(), start = audio.currentTime + (delay || 0);
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(volume || 0.035, start + 0.01); gain.gain.exponentialRampToValueAtTime(0.0001, start + (duration || 0.1));
    osc.connect(gain); gain.connect(audio.destination); osc.start(start); osc.stop(start + (duration || 0.1) + 0.03);
  }
  function sfxGood() { tone(523, 0.1, 'sine', 0.04); tone(659, 0.1, 'sine', 0.04, 0.08); tone(880, 0.18, 'sine', 0.045, 0.16); }
  function sfxBad() { tone(210, 0.12, 'triangle', 0.035); tone(155, 0.18, 'triangle', 0.03, 0.1); }
  function sfxWin() { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'sine', 0.05, i * 0.11); }); }

  function renderVisual(question, selector, cardSelector) {
    var box = $(selector), card = $(cardSelector);
    var visual = question && (question.visual || (question.question && question.question.visual));
    var html = visual && window.MathVisuals ? window.MathVisuals.render(visual) : '';
    box.hidden = !html; box.innerHTML = html; box.dataset.visualType = visual ? visual.type : '';
    if (card) card.classList.toggle('has-visual', Boolean(html));
  }
  function showReaction(selector, kind, title, detail) {
    var el = $(selector); if (!el) return;
    clearTimeout(reactionTimer);
    el.innerHTML = '<i>' + (kind === 'bad' ? '💭' : kind === 'super' ? '⚡' : '🌟') + '</i><strong>' + escapeHtml(title) + '</strong><small>' + escapeHtml(detail || '') + '</small>';
    el.className = 'more-reaction';
    void el.offsetWidth;
    el.className = 'more-reaction show ' + kind;
    reactionTimer = setTimeout(function () { el.className = 'more-reaction'; }, 1050);
  }
  function setFeedback(selector, correct, title, text) {
    var box = $(selector);
    box.hidden = false; box.className = 'game-feedback ' + (correct ? 'correct' : 'wrong');
    $('b', box).textContent = title; $('p', box).textContent = text || '';
  }
  function hideResult(kind) { var el = $('#' + kind + 'Result'); if (el) el.hidden = true; }
  function stopInternal() {
    if (current) current.runId = (current.runId || 0) + 1;
    current = null;
    ['mole', 'bridge', 'memory'].forEach(hideResult);
    var guide = $('#moreGuide'); if (guide) guide.hidden = true;
  }
  function stop() { stopInternal(); }
  function backToLobby() { stopInternal(); API.goLobby(); }

  var GUIDES = {
    mole: [
      { icon: '🔎', title: '先看清右侧题目', text: '题目有时会带图形。先读题、看数一数或读统计图，在心里算出答案。', demo: '<div class="demo-row"><div class="demo-box big">星星 × 8</div><span class="demo-arrow">→</span><div class="demo-box big">⚡ 找答案</div></div>' },
      { icon: '🔨', title: '敲中正确答案地鼠', text: '四只地鼠会带着四个选项冒出来。点击写着正确答案的那一只即可得分。', demo: '<div class="demo-row"><div class="demo-box">3 × 4 = ?</div><span class="demo-arrow">→</span><div class="demo-box good">12 🔨</div></div>' },
      { icon: '⏱️', title: '50 秒内敲对 10 次', text: '答对 +100 分，连续答对有奖励；敲错会扣 3 秒。', demo: '<div class="demo-row"><div class="demo-box big">🔨 × 10</div><span class="demo-arrow">→</span><div class="demo-box big">🏆 胜利</div></div>' },
    ],
    bridge: [
      { icon: '🌉', title: '选出正确的答案石', text: '读右侧题目，在河面的四块答案石中选出正确答案。', demo: '<div class="demo-row"><div class="demo-box big">6 × 7 = ?</div><span class="demo-arrow">→</span><div class="demo-box good">42</div></div>' },
      { icon: '🦊', title: '答对前进一步', text: '答对后小伙伴会跳到下一块石头并得分；连续答对分数更高。', demo: '<div class="demo-row"><div class="demo-box">答对 1 题</div><span class="demo-arrow">→</span><div class="demo-box">🌉 +1 块</div></div>' },
      { icon: '❤️', title: '保护三次机会', text: '答错会失去 1 次机会并扣 2 秒。成功走过 12 块石头就能到达对岸。', demo: '<div class="demo-row"><div class="demo-box">❤️ × 3</div><span class="demo-arrow">+</span><div class="demo-box">🌉 × 12</div><span class="demo-arrow">=</span><div class="demo-box big">🏁</div></div>' },
    ],
    memory: [
      { icon: '🃏', title: '翻开一张算式卡', text: '先点一张写着数学题的卡片，记住它的内容和位置。', demo: '<div class="demo-row"><div class="demo-box big">8 × 6</div></div>' },
      { icon: '🔗', title: '找到对应答案卡', text: '再翻开一张卡。如果它正好是前一张算式的答案，就配对成功。', demo: '<div class="demo-row"><div class="demo-box">8 × 6</div><span class="demo-arrow">+</span><div class="demo-box good">48</div></div>' },
      { icon: '🧠', title: '完成三轮记忆挑战', text: '配错会扣 2 秒并把卡片盖回。90 秒内完成 3 轮、每轮 4 组配对即可获胜。', demo: '<div class="demo-row"><div class="demo-box big">🃏 × 4</div><span class="demo-arrow">→</span><div class="demo-box big">🏆 3 轮</div></div>' },
    ],
  };
  var guideKind = 'mole';
  function openGuide(kind) {
    guideKind = kind; if (!current) return;
    current.guideStep = 0; current.pausedByGuide = true; $('#moreGuide').hidden = false;
    renderGuide();
  }
  function renderGuide() {
    var data = GUIDES[guideKind][current.guideStep], list = GUIDES[guideKind];
    $('#moreGuideIcon').textContent = data.icon;
    $('#moreGuideStep').textContent = (guideKind === 'mole' ? '数学打地鼠' : guideKind === 'bridge' ? '智慧过河' : '算式翻牌赛') + '新手引导 · ' + (current.guideStep + 1) + ' / ' + list.length;
    $('#moreGuideTitle').textContent = data.title; $('#moreGuideText').textContent = data.text; $('#moreGuideDemo').innerHTML = data.demo;
    $('#moreGuideDots').innerHTML = list.map(function (_, index) { return '<i class="' + (index === current.guideStep ? 'on' : '') + '"></i>'; }).join('');
    $('#moreGuideNextText').textContent = current.guideStep === list.length - 1 ? '开始挑战' : '下一步';
  }
  function closeGuide() {
    $('#moreGuide').hidden = true; if (current) { current.guideStep = -1; current.pausedByGuide = false; }
    lastFrame = performance.now();
  }
  $('#moreGuideNext').addEventListener('click', function () {
    if (!current) return; var total = GUIDES[guideKind].length;
    if (current.guideStep >= total - 1) closeGuide(); else { current.guideStep += 1; renderGuide(); }
  });
  $('#moreGuideSkip').addEventListener('click', closeGuide);
  document.addEventListener('keydown', function (event) { if (!$('#moreGuide').hidden && event.key === 'Escape') closeGuide(); });

  function toggleSound() {
    soundOn = !soundOn; gameStore.sound = soundOn; saveStore();
    ['#moleSoundBtn', '#bridgeSoundBtn', '#memorySoundBtn'].forEach(function (id) { $(id).classList.toggle('muted', !soundOn); });
    if (soundOn) { initAudio(); tone(520, 0.08, 'sine', 0.03); }
  }

  function start(kind, unit, stage) {
    stopInternal();
    initAudio();
    $$('.arcade-view').forEach(function (view) { view.hidden = true; });
    $('#lobbyView').hidden = true; $('#battleView').hidden = true;
    var view = $('#' + kind + 'View'); if (!view) return;
    view.hidden = false;
    ['#moleSoundBtn', '#bridgeSoundBtn', '#memorySoundBtn'].forEach(function (id) { $(id).classList.toggle('muted', !soundOn); });
    if (kind === 'mole') startMole(unit, stage);
    else if (kind === 'bridge') startBridge(unit, stage);
    else startMemory(unit, stage);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ===== 数学打地鼠 =====
  function startMole(unit, stage) {
    current = { kind: 'mole', unit: unit, stage: stage, active: true, over: false, pausedByGuide: false, runId: 1, elapsed: 0, duration: 50, timeLeft: 50, score: 0, combo: 0, maxCombo: 0, correct: 0, answered: 0, hits: 0, goal: 10, questionNo: 0, question: null, locked: false, nextAt: 0, finishAt: 0, pendingWin: false, seenQuestions: new Set() };
    $('#moleScope').textContent = API.getScopeLabel(unit); $('#moleStageTitle').textContent = stage.title + ' · 数学打地鼠';
    moleQuestion(); moleRender();
  }
  function moleQuestion() {
    if (!current || current.over) return;
    var q = API.createQuestion(current.stage, 'mole', current.seenQuestions); current.questionNo += 1; current.question = q; current.locked = false; current.nextAt = 0;
    $('#moleQuestionText').textContent = q.prompt; $('#moleSkill').textContent = q.skill; $('#moleQNum').textContent = '第 ' + current.questionNo + ' 题'; $('#moleFeedback').hidden = true;
    renderVisual(q, '#moleVisual', '.arcade-question-card');
    var positions = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, q.options.length);
    var holes = Array.from({ length: 9 }, function () { return ''; });
    positions.forEach(function (pos, optionIndex) {
      holes[pos] = '<button class="mole-btn" data-mole-option="' + optionIndex + '"><span>' + escapeHtml(q.options[optionIndex]) + '</span></button>';
    });
    $('#moleField').innerHTML = holes.map(function (button) { return '<div class="mole-hole ' + (button ? 'active' : '') + '"><i></i>' + button + '</div>'; }).join('');
  }
  function moleAnswer(index) {
    if (!current || current.kind !== 'mole' || current.locked || current.over || current.pausedByGuide || !current.question) return;
    current.locked = true; current.answered += 1;
    var q = current.question, correct = index === q.correctIndex;
    $$('[data-mole-option]', $('#moleField')).forEach(function (btn, i) {
      btn.disabled = true;
      if (i === q.correctIndex || i === index) btn.classList.add(i === q.correctIndex ? (correct ? 'bonk' : 'correct') : 'wrong');
    });
    if (correct) {
      current.hits += 1; current.correct += 1; current.combo += 1; current.maxCombo = Math.max(current.maxCombo, current.combo);
      var bonus = current.combo >= 3 ? 30 : 0; current.score += 100 + bonus;
      setFeedback('#moleFeedback', true, current.combo >= 3 ? '连对奖励！+' + (100 + bonus) : '敲对啦！+100', q.explanation);
      showReaction('#moleReaction', current.combo >= 3 ? 'super' : 'good', current.combo >= 3 ? '连对 ×' + current.combo : '敲中正确答案！', '+' + (100 + bonus) + ' 分'); sfxGood();
      if (current.hits >= current.goal) { current.pendingWin = true; current.finishAt = current.elapsed + 0.55; } else current.nextAt = current.elapsed + 0.7;
    } else {
      current.combo = 0; current.timeLeft = Math.max(0, current.timeLeft - 3);
      setFeedback('#moleFeedback', false, '差一点！正确答案是：' + q.answer, q.explanation);
      showReaction('#moleReaction', 'bad', '敲错啦，时间 −3 秒', '正确答案：' + q.answer); sfxBad(); current.nextAt = current.elapsed + 1.35;
    }
    moleRender();
  }
  function moleRender() {
    if (!current || current.kind !== 'mole') return;
    $('#moleTime').textContent = current.timeLeft.toFixed(1); $('#moleScore').textContent = current.score; $('#moleCombo').textContent = current.combo;
    $('#moleStreakLabel').textContent = '连对 ' + current.combo; $('#moleHits').textContent = '已敲对 ' + current.hits + ' / ' + current.goal;
  }
  function moleTick(dt) {
    if (!current || current.kind !== 'mole' || current.over || current.pausedByGuide) return;
    current.elapsed += dt; current.timeLeft = Math.max(0, current.timeLeft - dt);
    if (current.finishAt && current.elapsed >= current.finishAt) { finishMole(current.pendingWin); return; }
    if (current.timeLeft <= 0) { finishMole(false); return; }
    if (current.nextAt && current.elapsed >= current.nextAt) moleQuestion();
    moleRender();
  }
  function finishMole(win) {
    if (!current || current.over) return; current.over = true; current.active = false;
    var accuracy = current.answered ? Math.round(current.correct / current.answered * 100) : 0;
    if (win) current.score += Math.round(current.timeLeft * 8);
    var stars = win ? (accuracy >= 88 && current.timeLeft >= 12 ? 3 : accuracy >= 65 ? 2 : 1) : 0;
    var record = gameStore.mole || {}; gameStore.mole = { bestScore: Math.max(record.bestScore || 0, current.score), clears: (record.clears || 0) + (win ? 1 : 0), bestStars: Math.max(record.bestStars || 0, stars) }; saveStore();
    $('#moleResultLabel').textContent = win ? 'MOLE MASTER · 挑战成功' : 'TIME UP · 时间到';
    $('#moleResultTitle').textContent = win ? '10 只答案地鼠全部敲中！' : '还差 ' + Math.max(0, current.goal - current.hits) + ' 次命中';
    $('#moleResultSubtitle').textContent = win ? '眼睛看得准，计算反应更快！' : '先读清题目再敲，敲错会扣 3 秒。';
    $$('#moleStars span').forEach(function (star, i) { star.classList.toggle('on', i < stars); });
    $('#moleFinalScore').textContent = current.score; $('#moleCorrect').textContent = current.correct + ' / ' + current.answered;
    $('#moleFinalHits').textContent = current.hits + ' / ' + current.goal; $('#moleMaxCombo').textContent = current.maxCombo;
    $('#moleResult').hidden = false; if (win) sfxWin(); else sfxBad();
  }
  $('#moleField').addEventListener('click', function (event) { var btn = event.target.closest('[data-mole-option]'); if (btn) moleAnswer(Number(btn.dataset.moleOption)); });
  $('#moleBackBtn').addEventListener('click', backToLobby); $('#moleLobbyBtn').addEventListener('click', backToLobby);
  $('#moleAgainBtn').addEventListener('click', function () { if (current) start('mole', current.unit, current.stage); });
  $('#moleSoundBtn').addEventListener('click', toggleSound);

  // ===== 智慧过河 =====
  function startBridge(unit, stage) {
    current = { kind: 'bridge', unit: unit, stage: stage, active: true, over: false, pausedByGuide: false, runId: 1, elapsed: 0, duration: 90, timeLeft: 90, score: 0, combo: 0, maxCombo: 0, correct: 0, answered: 0, hits: 0, goal: 12, lives: 3, questionNo: 0, question: null, locked: false, nextAt: 0, finishAt: 0, pendingWin: false, seenQuestions: new Set() };
    $('#bridgeScope').textContent = API.getScopeLabel(unit); $('#bridgeStageTitle').textContent = stage.title + ' · 智慧过河';
    bridgeQuestion(); bridgeRender();
  }
  function bridgeQuestion() {
    if (!current || current.over) return;
    var q = API.createQuestion(current.stage, 'bridge', current.seenQuestions); current.questionNo += 1; current.question = q; current.locked = false; current.nextAt = 0;
    $('#bridgeQuestionText').textContent = q.prompt; $('#bridgeSkill').textContent = q.skill; $('#bridgeQNum').textContent = '第 ' + current.questionNo + ' 题'; $('#bridgeFeedback').hidden = true;
    renderVisual(q, '#bridgeVisual', '.arcade-question-card');
    $('#bridgeAnswers').innerHTML = q.options.map(function (option, index) {
      return '<button class="bridge-answer-stone" data-bridge-option="' + index + '"><i>' + CHOICE_KEYS[index] + '</i><span>' + escapeHtml(option) + '</span></button>';
    }).join('');
  }
  function bridgeAnswer(index) {
    if (!current || current.kind !== 'bridge' || current.locked || current.over || current.pausedByGuide || !current.question) return;
    current.locked = true; current.answered += 1;
    var q = current.question, correct = index === q.correctIndex;
    $$('[data-bridge-option]', $('#bridgeAnswers')).forEach(function (btn, i) {
      btn.disabled = true;
      if (i === q.correctIndex) btn.classList.add('correct'); else if (i === index) btn.classList.add('wrong');
    });
    if (correct) {
      current.hits += 1; current.correct += 1; current.combo += 1; current.maxCombo = Math.max(current.maxCombo, current.combo);
      var bonus = current.combo >= 3 ? 30 : 0; current.score += 120 + bonus;
      setFeedback('#bridgeFeedback', true, current.combo >= 3 ? '连对冲刺！+' + (120 + bonus) : '答对啦，前进一步！+' + (120 + bonus), q.explanation);
      showReaction('#bridgeReaction', current.combo >= 3 ? 'super' : 'good', current.combo >= 3 ? '连对 ×' + current.combo : '成功跳到下一块石头', '已前进 ' + current.hits + ' / ' + current.goal); sfxGood();
      if (current.hits >= current.goal) { current.pendingWin = true; current.finishAt = current.elapsed + 0.6; } else current.nextAt = current.elapsed + 0.7;
    } else {
      current.combo = 0; current.lives = Math.max(0, current.lives - 1); current.timeLeft = Math.max(0, current.timeLeft - 2);
      setFeedback('#bridgeFeedback', false, '掉进水里啦！正确答案是：' + q.answer, q.explanation);
      showReaction('#bridgeReaction', 'bad', '失去 1 次机会', '还剩 ' + current.lives + ' 次机会'); sfxBad();
      if (current.lives <= 0) { current.pendingWin = false; current.finishAt = current.elapsed + 0.85; } else current.nextAt = current.elapsed + 1.25;
    }
    bridgeRender();
  }
  function bridgeRender() {
    if (!current || current.kind !== 'bridge') return;
    $('#bridgeTime').textContent = current.timeLeft.toFixed(1); $('#bridgeScore').textContent = current.score; $('#bridgeLives').textContent = current.lives;
    $('#bridgeStreakLabel').textContent = '连对 ' + current.combo; $('#bridgeProgressText').textContent = '已前进 ' + current.hits + ' / ' + current.goal;
    $('#bridgeTrail').innerHTML = Array.from({ length: current.goal }, function (_, i) { return '<span class="bridge-stone ' + (i < current.hits ? 'passed ' : '') + (i === current.hits ? 'current' : '') + '">' + (i + 1) + '</span>'; }).join('');
    $('#bridgeRunner').style.left = (5 + current.hits / current.goal * 82) + '%';
  }
  function bridgeTick(dt) {
    if (!current || current.kind !== 'bridge' || current.over || current.pausedByGuide) return;
    current.elapsed += dt; current.timeLeft = Math.max(0, current.timeLeft - dt);
    if (current.finishAt && current.elapsed >= current.finishAt) { finishBridge(current.pendingWin); return; }
    if (current.timeLeft <= 0) { finishBridge(false); return; }
    if (current.nextAt && current.elapsed >= current.nextAt) bridgeQuestion();
    bridgeRender();
  }
  function finishBridge(win) {
    if (!current || current.over) return; current.over = true; current.active = false;
    var accuracy = current.answered ? Math.round(current.correct / current.answered * 100) : 0; if (win) current.score += Math.round(current.timeLeft * 6);
    var stars = win ? (accuracy >= 90 && current.lives === 3 ? 3 : accuracy >= 70 ? 2 : 1) : 0;
    var record = gameStore.bridge || {}; gameStore.bridge = { bestScore: Math.max(record.bestScore || 0, current.score), clears: (record.clears || 0) + (win ? 1 : 0), bestStars: Math.max(record.bestStars || 0, stars) }; saveStore();
    $('#bridgeResultLabel').textContent = win ? 'BRIDGE CROSSED · 过关' : 'CHALLENGE OVER · 挑战结束';
    $('#bridgeResultTitle').textContent = win ? '成功到达对岸！' : (current.lives === 0 ? '3 次机会用完了' : '倒计时结束');
    $('#bridgeResultSubtitle').textContent = win ? '每一步都算得准，数学就是你最稳的过河石。' : '先看清题目再选石头，连续答对还能获得更多分数。';
    $$('#bridgeStars span').forEach(function (star, i) { star.classList.toggle('on', i < stars); });
    $('#bridgeFinalScore').textContent = current.score; $('#bridgeCorrect').textContent = current.correct + ' / ' + current.answered; $('#bridgeFinalProgress').textContent = current.hits + ' / ' + current.goal; $('#bridgeMaxCombo').textContent = current.maxCombo;
    $('#bridgeResult').hidden = false; if (win) sfxWin(); else sfxBad();
  }
  $('#bridgeAnswers').addEventListener('click', function (event) { var btn = event.target.closest('[data-bridge-option]'); if (btn) bridgeAnswer(Number(btn.dataset.bridgeOption)); });
  $('#bridgeBackBtn').addEventListener('click', backToLobby); $('#bridgeLobbyBtn').addEventListener('click', backToLobby);
  $('#bridgeAgainBtn').addEventListener('click', function () { if (current) start('bridge', current.unit, current.stage); });
  $('#bridgeSoundBtn').addEventListener('click', toggleSound);

  // ===== 算式翻牌赛 =====
  function startMemory(unit, stage) {
    current = { kind: 'memory', unit: unit, stage: stage, active: true, over: false, pausedByGuide: false, runId: 1, elapsed: 0, duration: 90, timeLeft: 90, score: 0, combo: 0, maxCombo: 0, correct: 0, answered: 0, round: 1, totalRounds: 3, pairGoal: 4, matchesInRound: 0, cards: [], flipped: [], matched: {}, locked: false, mismatchUntil: 0, nextRoundAt: 0, finishAt: 0, pendingWin: false, pairs: [], seenQuestions: new Set() };
    $('#memoryScope').textContent = API.getScopeLabel(unit); $('#memoryStageTitle').textContent = stage.title + ' · 算式翻牌赛';
    memoryRoundSetup(); memoryRender();
  }
  function memoryRoundSetup() {
    if (!current || current.over) return;
    var pairs = [], used = {};
    for (var attempt = 0; pairs.length < 4 && attempt < 50; attempt++) {
      var q = API.createQuestion(current.stage, 'memory', current.seenQuestions), answer = String(q.answer);
      if (used[answer]) continue; used[answer] = true; pairs.push({ id: pairs.length, question: q, answer: answer });
    }
    var cards = [];
    pairs.forEach(function (pair) {
      cards.push({ pairId: pair.id, type: 'question', text: pair.question.prompt, answer: pair.answer });
      cards.push({ pairId: pair.id, type: 'answer', text: pair.answer, answer: pair.answer });
    });
    current.pairs = pairs; current.cards = shuffle(cards); current.flipped = []; current.matched = {}; current.matchesInRound = 0; current.locked = false; current.mismatchUntil = 0; current.nextRoundAt = 0; current.finishAt = 0; current.pendingWin = false;
    $('#memoryFeedback').hidden = true;
    memoryRender();
  }
  function memoryRender() {
    if (!current || current.kind !== 'memory') return;
    $('#memoryTime').textContent = current.timeLeft.toFixed(1); $('#memoryScore').textContent = current.score; $('#memoryRound').textContent = current.round + ' / ' + current.totalRounds;
    $('#memoryStreakLabel').textContent = '连配 ' + current.combo; $('#memoryPairs').textContent = '本轮配对 ' + current.matchesInRound + ' / ' + current.pairGoal;
    $('#memoryBoard').innerHTML = current.cards.map(function (card, index) {
      var open = current.flipped.indexOf(index) >= 0 || current.matched[index];
      return '<button class="memory-card ' + (open ? 'flipped ' : '') + (current.matched[index] ? 'matched' : '') + '" data-memory-card="' + index + '" aria-label="第 ' + (index + 1) + ' 张卡片"><span class="memory-back">?</span><span class="memory-face ' + card.type + '">' + escapeHtml(card.text) + '</span></button>';
    }).join('');
    var matchedHtml = current.pairs.filter(function (pair) { return Object.keys(current.matched).some(function (index) { return current.cards[index].pairId === pair.id; }); }).map(function (pair) { return '<span>' + escapeHtml(pair.question.prompt.length > 14 ? pair.question.prompt.slice(0, 14) + '…' : pair.question.prompt) + ' → ' + escapeHtml(pair.answer) + '</span>'; }).join('');
    $('#memoryMatchedList').innerHTML = matchedHtml || '<small>还没有配对的卡片</small>';
  }
  function memoryClick(index) {
    if (!current || current.kind !== 'memory' || current.locked || current.over || current.pausedByGuide || current.matched[index] || current.flipped.indexOf(index) >= 0) return;
    current.flipped.push(index); playCard();
    if (current.flipped.length < 2) { memoryRender(); return; }
    var a = current.flipped[0], b = current.flipped[1], same = current.cards[a].pairId === current.cards[b].pairId;
    if (same) {
      current.matched[a] = true; current.matched[b] = true; current.flipped = []; current.matchesInRound += 1; current.correct += 1; current.combo += 1; current.maxCombo = Math.max(current.maxCombo, current.combo);
      var bonus = current.combo >= 3 ? 50 : 0; current.score += 150 + bonus;
      setFeedback('#memoryFeedback', true, current.combo >= 3 ? '连续配对！+' + (150 + bonus) : '配对成功！+150', current.cards[a].type === 'question' ? current.cards[a].text + ' = ' + current.cards[a].answer : current.cards[b].text + ' = ' + current.cards[a].answer);
      showReaction('#memoryReaction', current.combo >= 3 ? 'super' : 'good', current.combo >= 3 ? '连配 ×' + current.combo : '配对成功！', '+' + (150 + bonus) + ' 分'); sfxGood();
      if (current.matchesInRound >= current.pairGoal) {
        current.locked = true;
        if (current.round >= current.totalRounds) { current.pendingWin = true; current.finishAt = current.elapsed + 0.7; }
        else current.nextRoundAt = current.elapsed + 0.9;
      }
    } else {
      current.combo = 0; current.timeLeft = Math.max(0, current.timeLeft - 2); current.locked = true; current.mismatchUntil = current.elapsed + 0.85;
      setFeedback('#memoryFeedback', false, '这两张不匹配，时间 −2 秒', '记住算式和答案的位置，再试一次。'); showReaction('#memoryReaction', 'bad', '配错啦，时间 −2 秒', '再记住它们的位置'); sfxBad();
    }
    memoryRender();
  }
  function memoryTick(dt) {
    if (!current || current.kind !== 'memory' || current.over || current.pausedByGuide) return;
    current.elapsed += dt; current.timeLeft = Math.max(0, current.timeLeft - dt);
    if (current.mismatchUntil && current.elapsed >= current.mismatchUntil) { current.flipped = []; current.locked = false; current.mismatchUntil = 0; memoryRender(); }
    if (current.nextRoundAt && current.elapsed >= current.nextRoundAt) { current.round += 1; current.nextRoundAt = 0; memoryRoundSetup(); }
    if (current.finishAt && current.elapsed >= current.finishAt) { finishMemory(current.pendingWin); return; }
    if (current.timeLeft <= 0) { finishMemory(false); return; }
    $('#memoryTime').textContent = current.timeLeft.toFixed(1);
  }
  function finishMemory(win) {
    if (!current || current.over) return; current.over = true; current.active = false;
    if (win) current.score += Math.round(current.timeLeft * 10);
    var stars = win ? (current.timeLeft >= 25 && current.maxCombo >= 4 ? 3 : current.timeLeft >= 10 ? 2 : 1) : 0;
    var record = gameStore.memory || {}; gameStore.memory = { bestScore: Math.max(record.bestScore || 0, current.score), clears: (record.clears || 0) + (win ? 1 : 0), bestStars: Math.max(record.bestStars || 0, stars) }; saveStore();
    $('#memoryResultLabel').textContent = win ? 'MEMORY MASTER · 挑战成功' : 'TIME UP · 时间到';
    $('#memoryResultTitle').textContent = win ? '三轮翻牌全部完成！' : '还差一点就完成全部配对';
    $('#memoryResultSubtitle').textContent = win ? '专注力和记忆力都很棒！' : '先记住卡片的位置，再一口气翻出正确的一对。';
    $$('#memoryStars span').forEach(function (star, i) { star.classList.toggle('on', i < stars); });
    $('#memoryFinalScore').textContent = current.score; $('#memoryCorrect').textContent = current.correct; $('#memoryFinalRounds').textContent = Math.min(current.totalRounds, current.round - (current.matchesInRound >= current.pairGoal ? 0 : 1)) + ' / ' + current.totalRounds; $('#memoryMaxCombo').textContent = current.maxCombo;
    $('#memoryResult').hidden = false; if (win) sfxWin(); else sfxBad();
  }
  function playCard() { tone(500, 0.07, 'sine', 0.025); tone(660, 0.08, 'sine', 0.025, 0.05); }
  $('#memoryBoard').addEventListener('click', function (event) { var card = event.target.closest('[data-memory-card]'); if (card) memoryClick(Number(card.dataset.memoryCard)); });
  $('#memoryBackBtn').addEventListener('click', backToLobby); $('#memoryLobbyBtn').addEventListener('click', backToLobby);
  $('#memoryAgainBtn').addEventListener('click', function () { if (current) start('memory', current.unit, current.stage); });
  $('#memorySoundBtn').addEventListener('click', toggleSound);

  function frame(now) {
    var dt = Math.min(0.06, (now - lastFrame) / 1000); lastFrame = now;
    if (current && current.kind === 'mole') moleTick(dt);
    else if (current && current.kind === 'bridge') bridgeTick(dt);
    else if (current && current.kind === 'memory') memoryTick(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.MoreMathGames = { start: start, stop: stop, openGuide: openGuide };
  window.__moreGames = { get state() { return current; } };
})();
