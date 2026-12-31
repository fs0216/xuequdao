(function () {
  'use strict';

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var API = window.MathDefenseAPI;
  var STORE_KEY = 'math-arcade-v1';
  var CHOICE_KEYS = ['A', 'B', 'C', 'D'];
  var arcadeStore = loadStore();
  var current = null;
  var soundOn = true;
  var audioCtx = null;
  var lastFrame = performance.now();
  var reactionTimer = null;
  var moreActive = false;

  function loadStore() {
    try {
      var data = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      return { rocket: data.rocket || {}, bubble: data.bubble || {}, sound: data.sound !== false };
    } catch (e) { return { rocket: {}, bubble: {}, sound: true }; }
  }
  function saveStore() { try { localStorage.setItem(STORE_KEY, JSON.stringify(arcadeStore)); } catch (e) { /* ignore */ } }
  soundOn = arcadeStore.sound !== false;

  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function toast(message, type) {
    var el = document.createElement('div'); el.className = 'toast ' + (type || ''); el.textContent = message;
    $('#toastStack').appendChild(el); setTimeout(function () { el.classList.add('out'); }, 2200); setTimeout(function () { el.remove(); }, 2550);
  }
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

  function renderArcadeVisual(q, visualSelector, cardSelector) {
    var visual = q && (q.visual || (q.question && q.question.visual));
    var visualHtml = visual && window.MathVisuals ? window.MathVisuals.render(visual) : '';
    var box = $(visualSelector), card = $(cardSelector);
    box.hidden = !visualHtml;
    box.innerHTML = visualHtml;
    box.dataset.visualType = visual ? visual.type : '';
    card.classList.toggle('has-visual', Boolean(visualHtml));
    card.classList.remove('reaction-good', 'reaction-super', 'reaction-bad');
    var reaction = $('.arcade-reaction', card);
    if (reaction) { reaction.className = 'arcade-reaction'; reaction.textContent = ''; }
  }
  function showArcadeReaction(reactionSelector, cardSelector, kind, title, detail) {
    var reaction = $(reactionSelector), card = $(cardSelector);
    clearTimeout(reactionTimer);
    reaction.innerHTML = '';
    var spark = document.createElement('i'); spark.textContent = kind === 'bad' ? '💭' : kind === 'super' ? '⚡' : '🌟';
    var heading = document.createElement('strong'); heading.textContent = title;
    var note = document.createElement('small'); note.textContent = detail || '';
    reaction.appendChild(spark); reaction.appendChild(heading); reaction.appendChild(note);
    reaction.className = 'arcade-reaction';
    void reaction.offsetWidth;
    reaction.className = 'arcade-reaction show ' + kind;
    card.classList.remove('reaction-good', 'reaction-super', 'reaction-bad');
    void card.offsetWidth;
    card.classList.add('reaction-' + kind);
    reactionTimer = setTimeout(function () {
      reaction.className = 'arcade-reaction';
      card.classList.remove('reaction-good', 'reaction-super', 'reaction-bad');
    }, 1100);
  }

  function stop() {
    if (moreActive && window.MoreMathGames) { window.MoreMathGames.stop(); moreActive = false; }
    if (current) current.runId++;
    current = null;
    $('#rocketResult').hidden = true; $('#bubbleResult').hidden = true;
    var guide = $('#arcadeGuide'); if (guide) guide.hidden = true;
  }
  function start(kind, unit, stage, withGuide) {
    stop();
    initAudio();
    $('#lobbyView').hidden = true; $('#battleView').hidden = true;
    if (['mole', 'bridge', 'memory'].indexOf(kind) >= 0 && window.MoreMathGames) {
      moreActive = true;
      window.MoreMathGames.start(kind, unit, stage);
      if (withGuide) window.MoreMathGames.openGuide(kind);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    $$('.arcade-view').forEach(function (view) { if (view.id !== 'rocketView' && view.id !== 'bubbleView') view.hidden = true; });
    $('#rocketView').hidden = true; $('#bubbleView').hidden = true;
    if (kind === 'rocket') {
      $('#rocketView').hidden = false;
      current = createRocket(unit, stage);
      $('#rocketScope').textContent = API.getScopeLabel(unit);
      $('#rocketStageTitle').textContent = stage.title + ' · 极速火箭赛';
      $('#rocketResult').hidden = true;
      rocketQuestion();
      rocketRender();
      if (withGuide) openArcadeGuide();
    } else if (kind === 'bubble') {
      $('#bubbleView').hidden = false;
      current = createBubble(unit, stage);
      $('#bubbleScope').textContent = API.getScopeLabel(unit);
      $('#bubbleStageTitle').textContent = stage.title + ' · 知识泡泡';
      $('#bubbleResult').hidden = true;
      bubbleQuestion();
      bubbleRender();
      if (withGuide) openArcadeGuide();
    } else {
      API.goLobby();
      return;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ===== Rocket race =====
  function createRocket(unit, stage) {
    return {
      kind: 'rocket', unit: unit, stage: stage, active: true, over: false, paused: false, runId: 1,
      duration: 70, timeLeft: 70, elapsed: 0, progress: 0, score: 0, combo: 0, maxCombo: 0,
      correct: 0, answered: 0, questionNo: 0, question: null, locked: false, nextAt: 0, finishAt: 0, pendingWin: false,
      guideStep: -1, pausedByGuide: false, seenQuestions: new Set(),
    };
  }
  function rocketQuestion() {
    if (!current || !current.active || current.over) return;
    var q = API.createQuestion(current.stage, 'rocket', current.seenQuestions);
    current.questionNo++; current.question = q; current.locked = false; current.nextAt = 0;
    $('#rocketQuestionText').textContent = q.prompt; $('#rocketSkill').textContent = q.skill; $('#rocketQNum').textContent = '第 ' + current.questionNo + ' 题';
    renderArcadeVisual(q, '#rocketVisual', '#rocketQuestionCard');
    $('#rocketFeedback').hidden = true;
    $('#rocketOptions').innerHTML = q.options.map(function (option, index) {
      return '<button class="game-option" data-rocket-option="' + index + '"><i>' + CHOICE_KEYS[index] + '</i><span>' + option + '</span></button>';
    }).join('');
  }
  function rocketAnswer(index) {
    if (!current || current.kind !== 'rocket' || !current.active || current.over || current.pausedByGuide || current.locked || !current.question) return;
    current.locked = true; current.answered++;
    var q = current.question, correct = index === q.correctIndex;
    $$('[data-rocket-option]', $('#rocketOptions')).forEach(function (btn, i) {
      btn.disabled = true;
      if (i === q.correctIndex) btn.classList.add('correct');
      else if (i === index) btn.classList.add('wrong');
      else btn.classList.add('dimmed');
    });
    var feedback = $('#rocketFeedback'); feedback.hidden = false; feedback.className = 'game-feedback ' + (correct ? 'correct' : 'wrong');
    if (correct) {
      current.correct++; current.combo++; current.maxCombo = Math.max(current.maxCombo, current.combo);
      var bonus = 10 + (current.combo >= 3 ? 3 : 0);
      current.progress = Math.min(100, current.progress + bonus);
      current.score += 100 + Math.min(100, (current.combo - 1) * 20);
      $('#rocketFeedbackTitle').textContent = current.combo >= 3 ? '超级冲刺！航程 +' + bonus + '%' : '答对了！火箭加速 +' + bonus + '%';
      $('#rocketFeedbackText').textContent = q.explanation;
      showArcadeReaction('#rocketReaction', '#rocketQuestionCard', current.combo >= 3 ? 'super' : 'good', current.combo >= 3 ? '连对 ×' + current.combo + '，超级冲刺！' : '答对啦！', '火箭加速 +' + bonus + '%  ·  得分 +' + (100 + Math.min(100, (current.combo - 1) * 20)));
      var pop = $('#rocketSpeedPop'); pop.textContent = current.combo >= 3 ? '超级冲刺 +' + bonus + '%' : '加速 +' + bonus + '%';
      pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show'); sfxGood();
      if (current.progress >= 100) { current.pendingWin = true; current.finishAt = current.elapsed + 0.65; }
      else current.nextAt = current.elapsed + 0.7;
    } else {
      current.combo = 0; current.progress = Math.max(0, current.progress - 2);
      showArcadeReaction('#rocketReaction', '#rocketQuestionCard', 'bad', '差一点！', '正确航线应选：' + q.answer);
      $('#rocketFeedbackTitle').textContent = '火箭后退 2%！正确答案是：' + q.answer;
      $('#rocketFeedbackText').textContent = q.explanation; sfxBad(); current.nextAt = current.elapsed + 1.65;
    }
    rocketRender();
  }
  function rocketTick(dt) {
    if (!current || current.kind !== 'rocket' || !current.active || current.over || current.pausedByGuide) return;
    current.elapsed += dt; current.timeLeft = Math.max(0, current.duration - current.elapsed);
    if (current.finishAt && current.elapsed >= current.finishAt) { rocketFinish(current.pendingWin); return; }
    if (current.timeLeft <= 0) { rocketFinish(false); return; }
    if (current.nextAt && current.elapsed >= current.nextAt) rocketQuestion();
    rocketRender();
  }
  function rocketRender() {
    if (!current || current.kind !== 'rocket') return;
    $('#rocketTime').textContent = current.timeLeft.toFixed(1); $('#rocketScore').textContent = current.score;
    $('#rocketCombo').textContent = current.combo; $('#rocketStreakLabel').textContent = '连对 ' + current.combo;
    $('#rocketProgressText').textContent = Math.round(current.progress) + '%'; $('#rocketProgressFill').style.width = current.progress + '%';
    $('#rocketRunner').style.left = (4 + current.progress * 0.86) + '%';
    var rivalProgress = Math.min(88, 5 + current.elapsed / current.duration * 77);
    $('#rocketRival').style.left = rivalProgress + '%';
  }
  function rocketFinish(win) {
    if (!current || current.over) return;
    current.over = true; current.active = false;
    var accuracy = current.answered ? Math.round(current.correct / current.answered * 100) : 0;
    var timeBonus = win ? Math.round(current.timeLeft * 8) : 0; if (win) current.score += timeBonus;
    var stars = win ? (accuracy >= 88 && current.timeLeft >= 12 ? 3 : accuracy >= 65 ? 2 : 1) : 0;
    var record = arcadeStore.rocket || {}; arcadeStore.rocket = { bestScore: Math.max(record.bestScore || 0, current.score), clears: (record.clears || 0) + (win ? 1 : 0), bestStars: Math.max(record.bestStars || 0, stars) }; saveStore();
    var panel = $('#rocketResult .arcade-result-card'); panel.classList.toggle('defeat', !win);
    $('#rocketResultLabel').textContent = win ? 'FINISH · 冲线成功' : 'TIME UP · 时间到';
    $('#rocketResultTitle').textContent = win ? '冲过终点！' : '火箭还差一点就到终点';
    $('#rocketResultSubtitle').textContent = win ? '答得越快，火箭飞得越远！' : '再答对几题就能冲线，连续答对还能触发超级冲刺。';
    $$('#rocketStars span').forEach(function (star, i) { star.classList.toggle('on', i < stars); });
    $('#rocketFinalScore').textContent = current.score; $('#rocketCorrect').textContent = current.correct + ' / ' + current.answered;
    $('#rocketFinalProgress').textContent = Math.round(current.progress) + '%'; $('#rocketMaxCombo').textContent = current.maxCombo;
    $('#rocketResultTip p').textContent = win ? '太棒了！你击败了慢吞吞号，数学反应速度真快！' : '先看清题目再作答，连续答对 3 题会触发超级冲刺。';
    $('#rocketConfetti').innerHTML = win && stars >= 2 ? confettiHtml(28) : '';
    $('#rocketResult').hidden = false;
    if (win) sfxWin(); else sfxBad();
  }
  $('#rocketOptions').addEventListener('click', function (event) { var btn = event.target.closest('[data-rocket-option]'); if (btn) rocketAnswer(Number(btn.dataset.rocketOption)); });
  $('#rocketBackBtn').addEventListener('click', backToLobby); $('#rocketLobbyBtn').addEventListener('click', backToLobby);
  $('#rocketAgainBtn').addEventListener('click', function () { if (current) start('rocket', current.unit, current.stage); });
  $('#rocketSoundBtn').addEventListener('click', toggleSound);

  // ===== Bubble pop =====
  function createBubble(unit, stage) {
    return {
      kind: 'bubble', unit: unit, stage: stage, active: true, over: false, runId: 1,
      duration: 50, timeLeft: 50, elapsed: 0, score: 0, combo: 0, maxCombo: 0, correct: 0, answered: 0,
      hits: 0, goal: 12, questionNo: 0, question: null, locked: false, nextAt: 0, finishAt: 0, pendingWin: false,
      guideStep: -1, pausedByGuide: false, seenQuestions: new Set(),
    };
  }
  function bubbleQuestion() {
    if (!current || current.kind !== 'bubble' || !current.active || current.over) return;
    var q = API.createQuestion(current.stage, 'bubble', current.seenQuestions);
    current.questionNo++; current.question = q; current.locked = false; current.nextAt = 0;
    $('#bubbleQuestionText').textContent = q.prompt; $('#bubbleSkill').textContent = q.skill; $('#bubbleQNum').textContent = '第 ' + current.questionNo + ' 题'; $('#bubbleFeedback').hidden = true;
    renderArcadeVisual(q, '#bubbleVisual', '#bubbleQuestionCard');
    var positions = shuffle([3, 26, 49, 72]);
    var durations = [6.1, 6.8, 7.3, 6.5], delays = [-0.4, -2.2, -4.1, -1.4];
    $('#bubbleField').innerHTML = q.options.map(function (option, index) {
      var size = index % 2 === 0 ? 100 : 90;
      return '<button class="bubble-btn" data-bubble-option="' + index + '" style="left:' + positions[index] + '%;--dur:' + durations[index] + 's;--delay:' + delays[index] + 's;--sz:' + size + 'px"><span>' + option + '</span></button>';
    }).join('');
  }
  function bubbleAnswer(button, index) {
    if (!current || current.kind !== 'bubble' || !current.active || current.over || current.pausedByGuide || current.locked || !current.question) return;
    current.locked = true; current.answered++;
    var q = current.question, correct = index === q.correctIndex, feedback = $('#bubbleFeedback');
    feedback.hidden = false; feedback.className = 'game-feedback ' + (correct ? 'correct' : 'wrong');
    if (correct) {
      button.classList.add('pop'); current.correct++; current.hits++; current.combo++; current.maxCombo = Math.max(current.maxCombo, current.combo);
      var bonus = current.combo >= 3 ? 30 : 0; current.score += 100 + bonus;
      $('#bubbleFeedbackTitle').textContent = current.combo >= 3 ? '连对奖励！+' + (100 + bonus) : '戳对啦！+100';
      $('#bubbleFeedbackText').textContent = q.explanation;
      showArcadeReaction('#bubbleReaction', '#bubbleQuestionCard', current.combo >= 3 ? 'super' : 'good', current.combo >= 3 ? '连对 ×' + current.combo + '！' : '答对啦！', '+' + (100 + bonus) + ' 分  ·  泡泡命中 ' + current.hits + '/' + current.goal);
      var scorePop = $('#bubbleScorePop'); scorePop.textContent = '+' + (100 + bonus); scorePop.classList.remove('show'); void scorePop.offsetWidth; scorePop.classList.add('show'); sfxGood();
      $$('.bubble-btn', $('#bubbleField')).forEach(function (b) { if (b !== button) b.disabled = true; });
      if (current.hits >= current.goal) { current.pendingWin = true; current.finishAt = current.elapsed + 0.55; }
      else current.nextAt = current.elapsed + 0.65;
    } else {
      button.classList.add('bad'); current.combo = 0; current.timeLeft = Math.max(0, current.timeLeft - 2);
      showArcadeReaction('#bubbleReaction', '#bubbleQuestionCard', 'bad', '别着急，再记一遍', '正确答案藏在：' + q.answer);
      $('#bubbleFeedbackTitle').textContent = '戳错啦，时间 -2 秒！正确答案是：' + q.answer;
      $('#bubbleFeedbackText').textContent = q.explanation; sfxBad();
      $$('.bubble-btn', $('#bubbleField')).forEach(function (b) { b.disabled = true; });
      current.nextAt = current.elapsed + 1.55;
    }
    bubbleRender();
  }
  function bubbleTick(dt) {
    if (!current || current.kind !== 'bubble' || !current.active || current.over || current.pausedByGuide) return;
    current.elapsed += dt; current.timeLeft = Math.max(0, current.timeLeft - dt);
    if (current.finishAt && current.elapsed >= current.finishAt) { bubbleFinish(current.pendingWin); return; }
    if (current.timeLeft <= 0) { bubbleFinish(false); return; }
    if (current.nextAt && current.elapsed >= current.nextAt) bubbleQuestion();
    bubbleRender();
  }
  function bubbleRender() {
    if (!current || current.kind !== 'bubble') return;
    $('#bubbleTime').textContent = current.timeLeft.toFixed(1); $('#bubbleScore').textContent = current.score; $('#bubbleCombo').textContent = current.combo;
    $('#bubbleStreakLabel').textContent = '连对 ' + current.combo; $('#bubbleHits').textContent = current.hits + ' / ' + current.goal;
    $('#bubbleHitFill').style.width = Math.min(100, current.hits / current.goal * 100) + '%';
  }
  function bubbleFinish(win) {
    if (!current || current.over) return;
    current.over = true; current.active = false;
    var accuracy = current.answered ? Math.round(current.correct / current.answered * 100) : 0; if (win) current.score += Math.round(current.timeLeft * 10);
    var stars = win ? (accuracy >= 88 && current.timeLeft >= 8 ? 3 : accuracy >= 65 ? 2 : 1) : 0;
    var record = arcadeStore.bubble || {}; arcadeStore.bubble = { bestScore: Math.max(record.bestScore || 0, current.score), clears: (record.clears || 0) + (win ? 1 : 0), bestStars: Math.max(record.bestStars || 0, stars) }; saveStore();
    var panel = $('#bubbleResult .arcade-result-card'); panel.classList.toggle('defeat', !win);
    $('#bubbleResultLabel').textContent = win ? 'POP MASTER · 挑战成功' : 'TIME UP · 时间到';
    $('#bubbleResultTitle').textContent = win ? '12 个泡泡全部戳破！' : '还差 ' + Math.max(0, current.goal - current.hits) + ' 个泡泡';
    $('#bubbleResultSubtitle').textContent = win ? '眼睛看得准，数学反应更快！' : '戳错会扣 2 秒，先算一算再选择漂浮的泡泡。';
    $$('#bubbleStars span').forEach(function (star, i) { star.classList.toggle('on', i < stars); });
    $('#bubbleFinalScore').textContent = current.score; $('#bubbleCorrect').textContent = current.correct + ' / ' + current.answered;
    $('#bubbleFinalHits').textContent = current.hits + ' / ' + current.goal; $('#bubbleMaxCombo').textContent = current.maxCombo;
    $('#bubbleResultTip p').textContent = win ? '太厉害了！连续戳对还会获得额外 30 分奖励。' : '不要着急，先读题再找答案，连续答对会有加分奖励。';
    $('#bubbleConfetti').innerHTML = win && stars >= 2 ? confettiHtml(28) : '';
    $('#bubbleResult').hidden = false;
    if (win) sfxWin(); else sfxBad();
  }
  $('#bubbleField').addEventListener('click', function (event) { var btn = event.target.closest('[data-bubble-option]'); if (btn) bubbleAnswer(btn, Number(btn.dataset.bubbleOption)); });
  $('#bubbleBackBtn').addEventListener('click', backToLobby); $('#bubbleLobbyBtn').addEventListener('click', backToLobby);
  $('#bubbleAgainBtn').addEventListener('click', function () { if (current) start('bubble', current.unit, current.stage); });
  $('#bubbleSoundBtn').addEventListener('click', toggleSound);

  var ARCADE_GUIDES = {
    rocket: [
      { icon: '🎯', title: '目标：70 秒冲过终点', text: '答对一题，火箭前进 10%。计时结束前让飞行进度达到 100%，就能赢下比赛。', demo: '<div class="demo-row"><div class="demo-box big">3 × 4 = 12</div><span class="demo-arrow">→</span><div class="demo-box big">🚀 +10%</div></div>' },
      { icon: '🔥', title: '连续答对触发超级冲刺', text: '连续答对 3 题后，每次答对前进 13%；答错会后退 2% 并重新计算连对。', demo: '<div class="demo-row"><div class="demo-box">连对 3 题 🔥</div><span class="demo-arrow">→</span><div class="demo-box">🚀 超级冲刺 +13%</div></div>' },
      { icon: '🏁', title: '答得越快，奖励越高', text: '成功冲线后，剩余时间和答题正确率都会影响得分与三星评价。', demo: '<div class="demo-row"><div class="demo-box">答对题目</div><span class="demo-arrow">+</span><div class="demo-box">剩余时间</div><span class="demo-arrow">=</span><div class="demo-box big">🏆 冲刺成功</div></div>' },
    ],
    bubble: [
      { icon: '🔎', title: '先读题，找到正确答案', text: '看右边的数学题，先在心里算出答案，再观察左边漂浮的气泡。', demo: '<div class="demo-row"><div class="demo-box big">3 × 4 = ?</div><span class="demo-arrow">→</span><div class="demo-bubble good">12</div></div>' },
      { icon: '🫧', title: '戳破正确答案气泡', text: '气泡会不断向上漂浮。点击写有正确答案的气泡，戳对得 100 分并换下一题。', demo: '<div class="demo-row"><div class="demo-bubble">7</div><div class="demo-bubble good">12</div><div class="demo-bubble">9</div></div>' },
      { icon: '⚡', title: '完成 12 次命中', text: '戳错会扣 2 秒；连续戳对有额外 30 分，50 秒内完成 12 次命中即可获胜。', demo: '<div class="demo-row"><div class="demo-box big">🫧 × 12</div><span class="demo-arrow">→</span><div class="demo-box big">🏆 挑战成功</div></div>' },
    ],
  };
  function openArcadeGuide() {
    if (!current) return;
    current.guideStep = 0; current.pausedByGuide = true;
    $('#arcadeGuide').hidden = false; renderArcadeGuide();
  }
  function renderArcadeGuide() {
    if (!current) return;
    var guides = ARCADE_GUIDES[current.kind], step = current.guideStep, data = guides[step];
    $('#arcadeGuideIcon').textContent = data.icon;
    $('#arcadeGuideStep').textContent = (current.kind === 'rocket' ? '极速火箭赛' : '知识泡泡') + '新手引导 · ' + (step + 1) + ' / ' + guides.length;
    $('#arcadeGuideTitle').textContent = data.title; $('#arcadeGuideText').textContent = data.text; $('#arcadeGuideDemo').innerHTML = data.demo;
    $('#arcadeGuideDots').innerHTML = guides.map(function (_, index) { return '<i class="' + (index === step ? 'on' : '') + '"></i>'; }).join('');
    $('#arcadeGuideNextText').textContent = step === guides.length - 1 ? '开始挑战' : '下一步';
  }
  function closeArcadeGuide() {
    if (!current) return;
    current.guideStep = -1; current.pausedByGuide = false; $('#arcadeGuide').hidden = true; lastFrame = performance.now();
  }
  $('#arcadeGuideNext').addEventListener('click', function () {
    if (!current) return;
    var total = ARCADE_GUIDES[current.kind].length;
    if (current.guideStep >= total - 1) closeArcadeGuide();
    else { current.guideStep++; renderArcadeGuide(); }
  });
  $('#arcadeGuideSkip').addEventListener('click', closeArcadeGuide);

  function toggleSound() {
    soundOn = !soundOn; arcadeStore.sound = soundOn; saveStore();
    $('#rocketSoundBtn').classList.toggle('muted', !soundOn); $('#bubbleSoundBtn').classList.toggle('muted', !soundOn);
    if (soundOn) { initAudio(); tone(520, 0.08, 'sine', 0.03); } toast(soundOn ? '音效已开启' : '音效已关闭');
  }
  function backToLobby() { stop(); API.goLobby(); }
  function confettiHtml(count) {
    var colors = ['#ffc94f', '#ff8b61', '#57bfa0', '#4b9fe0', '#8a78e6'];
    return Array.from({ length: count }, function (_, i) {
      return '<i style="left:' + (i * 37) % 100 + '%;--c:' + colors[i % colors.length] + ';--d:' + (2.2 + i % 5 * 0.35) + 's;--delay:' + (i % 7 * 0.12) + 's"></i>';
    }).join('');
  }

  function frame(now) {
    var dt = Math.min(0.06, (now - lastFrame) / 1000); lastFrame = now;
    if (current && current.kind === 'rocket') rocketTick(dt);
    else if (current && current.kind === 'bubble') bubbleTick(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.MathArcadeGames = { start: start, stop: stop };
  window.__mathArcade = { get state() { return current; } };
})();
