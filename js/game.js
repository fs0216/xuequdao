(function () {
  'use strict';

  var curriculum = window.MathCurriculum;
  var generators = window.MathGenerators;
  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var STORAGE_KEY = 'math-defense-v1';
  var TEXTBOOKS = curriculum.TEXTBOOKS;
  var GRADE_META = curriculum.GRADE_META;
  var SUBJECT_CONFIG = {
    math: { name: '数学', enabled: true, howLabel: '保卫战怎么玩', practiceLabel: '数学章节练习' },
    chinese: { name: '语文', enabled: false, howLabel: '语文怎么玩', practiceLabel: '语文章节练习' },
    english: { name: '英语', enabled: false, howLabel: '英语怎么玩', practiceLabel: '英语章节练习' },
    physics: { name: '物理', enabled: false, howLabel: '物理怎么玩', practiceLabel: '物理章节练习' },
    chemistry: { name: '化学', enabled: false, howLabel: '化学怎么玩', practiceLabel: '化学章节练习' },
    biology: { name: '生物', enabled: false, howLabel: '生物怎么玩', practiceLabel: '生物章节练习' },
  };
  var requestedSubject = new URLSearchParams(location.search).get('subject');
  var activeSubject = SUBJECT_CONFIG[requestedSubject] && SUBJECT_CONFIG[requestedSubject].enabled ? requestedSubject : 'math';
  var FLAT_COLORS = ['#4b9fe0', '#ff8b61', '#54bda0', '#8a78e6', '#ef7394', '#e9a637', '#39a9c5', '#7aae4e', '#d27c55'];
  var UNIT_LABELS = {
    g2a_u1: '第一单元', g2a_u2: '第二单元', g2a_u3: '第三单元',
    g2a_p1: '综合实践', g2a_u4: '第四单元', g2a_p2: '综合实践', g2a_u5: '第五单元',
  };
  var CHOICE_KEYS = ['A', 'B', 'C', 'D'];
  var ROWS = 5;
  var COLS = 9;
  var LAWN = { x: 48, y: 78, w: 882, h: 450, cw: 98, ch: 90 };
  var canvas = $('#battleCanvas');
  var ctx = canvas.getContext('2d');

  var PLANTS = {
    sunflower: { name: '阳光花', emoji: '🌻', cost: 50, hp: 190, cooldown: 4, first: 4.2, interval: 6.2, action: 'sun', color: '#f5b43a', desc: '每 6 秒生产阳光' },
    pea: { name: '算术射手', emoji: '🫛', cost: 100, hp: 210, cooldown: 4.5, first: 0.5, interval: 1.45, damage: 22, action: 'shoot', color: '#50b97a', desc: '自动攻击同一行' },
    wall: { name: '坚果卫士', emoji: '🥜', cost: 50, hp: 780, cooldown: 9, first: 0, interval: 0, action: 'block', color: '#b67c4d', desc: '高耐久，阻挡怪物' },
    star: { name: '星星法师', emoji: '🌟', cost: 175, hp: 180, cooldown: 11, first: 1, interval: 2.55, damage: 38, splash: 16, action: 'shoot', color: '#826ee0', desc: '高伤害并溅射邻近行' },
  };
  var SEED_ORDER = ['sunflower', 'pea', 'wall', 'star'];
  var ENEMIES = {
    basic: { name: '错题怪', hp: 108, speed: 18, damage: 29, size: 0.88, symbol: '?', body: '#6d61bd', head: '#8cc773' },
    runner: { name: '粗心怪', hp: 82, speed: 29, damage: 23, size: 0.82, symbol: '!', body: '#e18446', head: '#e7b85e' },
    armored: { name: '计算装甲怪', hp: 270, speed: 13.5, damage: 37, size: 1.02, symbol: '×', body: '#53628c', head: '#86ae78' },
    boss: { name: '计算魔王', hp: 1450, speed: 6.8, damage: 75, size: 1.55, symbol: '÷', body: '#8c3d66', head: '#77a86b' },
  };

  function defaultStore() {
    return { uiVersion: 2, sound: true, grade: 1, semester: 1, textbook: 'pep', selectedUnit: null, selectedStage: null, records: {}, tutorialDone: false, mode: 'defense' };
  }
  function loadStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultStore();
      var parsed = JSON.parse(raw);
      var migrate = Number(parsed.uiVersion || 1) < 2;
      var grade = migrate ? 1 : Number(parsed.grade);
      if (!Number.isInteger(grade) || grade < 1 || grade > 6) grade = 1;
      var semester = migrate ? 1 : (Number(parsed.semester) === 2 ? 2 : 1);
      var textbook = migrate ? 'pep' : (TEXTBOOKS.some(function (b) { return b.id === parsed.textbook; }) ? parsed.textbook : 'pep');
      return {
        uiVersion: 2, sound: parsed.sound !== false, grade: grade, semester: semester, textbook: textbook,
        selectedUnit: migrate ? null : (parsed.selectedUnit || null), selectedStage: migrate ? null : (parsed.selectedStage || null), records: parsed.records || {}, tutorialDone: Boolean(parsed.tutorialDone),
        mode: ['defense', 'rocket', 'bubble', 'mole', 'bridge', 'memory'].indexOf(parsed.mode) >= 0 ? parsed.mode : 'defense',
      };
    } catch (e) { return defaultStore(); }
  }
  var store = loadStore();
  var activeMathTab = 'practice';
  var soundOn = store.sound !== false;
  var audioCtx = null;
  var units = [];
  var allStages = [];
  var selectedUnitId = null;
  var selectedStageId = null;
  var game = null;
  var currentQuestion = null;
  var questionLocked = false;
  var questionTimer = null;
  var questionSerial = 0;
  var rafLast = performance.now();
  var hudAccumulator = 0;
  var entityId = 0;
  var tipTimer = null;
  var tutorialStep = -1;
  var tutorialTimer = null;

  function saveStore() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ }
  }
  function buildDefenseUnits(grade, semester, textbook) {
    var structured = curriculum.getUnits(grade, semester, textbook);
    if (structured) return structured;
    return curriculum.getChapters(grade, semester, textbook).map(function (chapter, index) {
      var unitId = 'battle-' + chapter.id;
      return {
        id: unitId, index: index + 1, title: chapter.title, icon: chapter.icon,
        color: FLAT_COLORS[index % FLAT_COLORS.length],
        description: '重点：' + chapter.skills.join('、') + '。',
        isFlat: true, label: '知识战场 ' + (index + 1),
        stages: [Object.assign({}, chapter, { unitId: unitId, unitIndex: index + 1, unitTitle: chapter.title, indexInUnit: 1, stageType: 'lesson' })],
      };
    });
  }
  function refreshUnits(preferredUnit, preferredStage) {
    units = buildDefenseUnits(store.grade, store.semester, store.textbook);
    if (!units.length) {
      store.grade = 2; store.semester = 1; store.textbook = 'pep';
      units = buildDefenseUnits(2, 1, 'pep');
    }
    allStages = units.reduce(function (list, unit) { return list.concat(unit.stages); }, []);
    selectedUnitId = units.some(function (unit) { return unit.id === preferredUnit; }) ? preferredUnit : units[0].id;
    selectedStageId = allStages.some(function (stage) { return stage.id === preferredStage; }) ? preferredStage : units[0].stages[0].id;
    store.selectedUnit = selectedUnitId; store.selectedStage = selectedStageId;
    saveStore();
  }
  refreshUnits(store.selectedUnit, store.selectedStage);
  function getUnitLabel(unit) {
    if (unit.isFlat) return unit.label || '知识战场';
    return UNIT_LABELS[unit.id] || '知识单元';
  }
  function fmtNum(value) {
    var n = Number(value);
    if (!Number.isFinite(n)) return String(value);
    if (Number.isInteger(n)) return String(n);
    return String(Number(n.toFixed(4)));
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
  function randInt(lo, hi) { return Math.floor(rand(lo, hi + 1)); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function cellX(col) { return LAWN.x + col * LAWN.cw + LAWN.cw / 2; }
  function cellY(row) { return LAWN.y + row * LAWN.ch + LAWN.ch / 2; }

  function toast(message, type) {
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = message;
    $('#toastStack').appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 2300);
    setTimeout(function () { el.remove(); }, 2650);
  }
  function initAudio() {
    if (!soundOn) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) { return null; }
  }
  function tone(freq, duration, type, volume, delay) {
    if (!soundOn) return;
    var audio = initAudio(); if (!audio) return;
    var osc = audio.createOscillator(), gain = audio.createGain(), start = audio.currentTime + (delay || 0);
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(volume || 0.03, start + 0.01); gain.gain.exponentialRampToValueAtTime(0.0001, start + (duration || 0.1));
    osc.connect(gain); gain.connect(audio.destination); osc.start(start); osc.stop(start + (duration || 0.1) + 0.03);
  }
  function sfxCorrect() { tone(523, 0.1, 'sine', 0.04); tone(659, 0.1, 'sine', 0.04, 0.08); tone(880, 0.17, 'sine', 0.04, 0.16); }
  function sfxWrong() { tone(210, 0.13, 'triangle', 0.035); tone(160, 0.17, 'triangle', 0.03, 0.11); }
  function sfxPlant() { tone(280, 0.08, 'sine', 0.035); tone(420, 0.08, 'sine', 0.03, 0.07); }
  function sfxCollect() { tone(720, 0.08, 'sine', 0.035); tone(960, 0.11, 'sine', 0.03, 0.06); }
  function sfxShoot() { tone(610, 0.06, 'square', 0.014); }
  function sfxAlert() { tone(310, 0.14, 'sawtooth', 0.025); tone(240, 0.18, 'sawtooth', 0.023, 0.13); }

  // ===== Lobby =====
  var MODE_THEMES = {
    defense: {
      art: 'mode-defense', cta: '立即开始花园塔防',
      title: '答对数学题，<br><em>种出植物守住花园！</em>',
      desc: '阳光会掉落，错题怪会一波波靠近。把数学题变成智慧炮弹，种下算术射手、阳光花、坚果卫士和星星法师，守住 5 波进攻。',
      features: ['⚔ 答题即攻击', '🌱 4 种植物', '👾 4 种错题怪', '🏆 5 波关卡'],
      steps: [['看题作答', '答对发射智慧炮弹并增加阳光，连续答对伤害更高。'], ['收集阳光', '点击掉落的阳光，在草坪格子里种下喜欢的植物。'], ['守住 5 波', '植物会自动战斗，数学答题会触发炮弹和全屏智慧风暴。']],
    },
    rocket: {
      art: 'mode-rocket', cta: '立即开始极速火箭赛',
      title: '答对数学题，<br><em>驾驶火箭冲向终点！</em>',
      desc: '70 秒限时竞速！每答对一题，火箭前进 10%；连续答对 3 题触发超级冲刺，答错会后退 2%，和慢吞吞号比比谁更快。',
      features: ['🚀 70 秒竞速', '⚡ 答题加速', '🔥 3 连超级冲刺', '🏁 冲向终点'],
      steps: [['快速读题', '在 70 秒内尽可能多地答对题目，每答对一题火箭前进 10%。'], ['保持连对', '连续答对 3 题触发超级冲刺，每次前进 13%；答错后退 2%。'], ['冲过终点', '答得越快，剩余时间越多，三星评价和奖励分数越高。']],
    },
    bubble: {
      art: 'mode-bubble', cta: '立即开始知识泡泡',
      title: '看清数学题，<br><em>戳破正确答案泡泡！</em>',
      desc: '四个答案藏在四处漂浮的气泡里。读题、心算、找准气泡快速戳破，连续答对可获得额外分数，在 50 秒内完成 12 次命中。',
      features: ['🫧 漂浮气泡', '👆 点击作答', '🔥 连击奖励', '⏱ 50 秒挑战'],
      steps: [['读题心算', '先看右边题目，在心里算出正确答案。'], ['找对泡泡', '在左边漂浮的气泡里找到正确答案，并点击戳破它。'], ['连续命中', '戳对前进并得分；戳错扣 2 秒，完成 12 次命中获胜。']],
    },
  };
  function renderModeTheme() {
    var strip = $('#howStrip'); if (!strip) return;
    var theme = MODE_THEMES[store.mode] || MODE_THEMES.defense;
    strip.innerHTML = theme.steps.map(function (step, index) {
      return '<article><span class="how-num">' + (index + 1) + '</span><div><b>' + step[0] + '</b><small>' + step[1] + '</small></div></article>';
    }).join('');
  }
  function renderLobby() {
    renderModeTheme();
    $('#contextHelpBtn').textContent = activeMathTab === 'practice' ? '章节练习说明' : SUBJECT_CONFIG[activeSubject].howLabel;
    var html = '';
    var best = 0, clears = 0;
    var isStructured = Boolean(curriculum.getUnits(store.grade, store.semester, store.textbook));
    $('#heroGradeSelect').value = String(store.grade);
    $('#heroSemesterSelect').value = String(store.semester);
    $('#heroTextbookSelect').innerHTML = TEXTBOOKS.map(function (b) {
      return '<option value="' + b.id + '"' + (b.id === store.textbook ? ' selected' : '') + '>' + b.label + '</option>';
    }).join('');
    $('#heroTextbookSelect').value = store.textbook;
    var modeNames = { defense: '开始花园塔防', rocket: '开始极速火箭赛', bubble: '开始知识泡泡', mole: '开始数学打地鼠', bridge: '开始智慧过河', memory: '开始算式翻牌赛' };
    var modeTitles = { defense: '花园塔防', rocket: '极速火箭赛', bubble: '知识泡泡', mole: '数学打地鼠', bridge: '智慧过河', memory: '算式翻牌赛' };
    $$('.mode-card', $('#modeGrid')).forEach(function (card) {
      var active = card.dataset.mode === store.mode;
      card.classList.toggle('selected', active);
      var label = $('b', card); if (label) label.textContent = active ? '当前玩法 ✓' : '选择玩法 →';
    });
    $('#launchBtn span').textContent = modeNames[store.mode] || modeNames.defense;
    $('#modeActionTitle').textContent = modeTitles[store.mode] || modeTitles.defense;
    $('#unitSectionHint').textContent = isStructured
      ? '每个战场对应 2025 新教材的一个单元，题目会随所选课时变化。'
      : '当前按该册 ' + units.length + ' 个知识与实践章节生成战场，选择任意章节即可开战。';
    Object.keys(store.records).forEach(function (id) {
      var r = store.records[id]; best = Math.max(best, r.bestScore || 0); clears += r.clears || 0;
    });
    $('#lobbyBestScore').textContent = best;
    $('#lobbyClears').textContent = clears;
    units.forEach(function (unit, index) {
      var record = unit.stages.reduce(function (sum, stage) {
        var r = store.records[stage.id] || {};
        sum.score = Math.max(sum.score, r.bestScore || 0); sum.stars += r.bestStars || 0; return sum;
      }, { score: 0, stars: 0 });
      html += '<button class="unit-battle-card ' + (unit.id === selectedUnitId ? 'selected' : '') + '" data-unit="' + unit.id + '" style="--c:' + unit.color + '">' +
        '<span class="u-icon">' + unit.icon + '</span>' +
        '<small>' + getUnitLabel(unit) + '</small>' +
        '<h3>' + unit.title + '</h3><p>' + unit.description + '</p>' +
        '<div class="unit-card-foot"><span>' + (unit.isFlat ? '1 个知识战场 · 5 波战斗' : unit.stages.length + ' 个关卡 · 5 波战斗') + '</span><b>' + (record.score ? '最高 ' + record.score + ' 分' : '尚未出战') + '</b></div></button>';
    });
    $('#unitGrid').innerHTML = html;
    updateLaunchPanel();
  }
  function updateLaunchPanel() {
    var unit = units.find(function (u) { return u.id === selectedUnitId; }) || units[0];
    if (!unit.stages.some(function (s) { return s.id === selectedStageId; })) selectedStageId = unit.stages[0].id;
    $('#launchArt').textContent = unit.icon;
    $('#launchUnitLabel').textContent = getUnitLabel(unit);
    $('#launchUnitTitle').textContent = unit.title;
    $('#launchUnitDesc').textContent = unit.description;
    $('#stageSelect').innerHTML = unit.stages.map(function (stage) {
      return '<option value="' + stage.id + '"' + (stage.id === selectedStageId ? ' selected' : '') + '>' + (stage.stageType === 'boss' ? '👾 ' : '') + stage.title + '</option>';
    }).join('');
    store.selectedUnit = selectedUnitId; store.selectedStage = selectedStageId; saveStore();
  }
  function openHow() { $('#howModal').classList.add('visible'); }
  function closeHow() { $('#howModal').classList.remove('visible'); }

  $('#unitGrid').addEventListener('click', function (event) {
    var card = event.target.closest('[data-unit]'); if (!card) return;
    selectedUnitId = card.dataset.unit;
    var unit = units.find(function (u) { return u.id === selectedUnitId; });
    selectedStageId = unit.stages[0].id;
    renderLobby(); tone(460, 0.07, 'sine', 0.025);
  });
  $('#modeGrid').addEventListener('click', function (event) {
    var card = event.target.closest('[data-mode]'); if (!card) return;
    store.mode = card.dataset.mode; saveStore(); renderLobby(); tone(500, 0.08, 'sine', 0.028);
  });
  function applyScope(grade, semester, textbook) {
    store.grade = Number(grade);
    store.semester = Number(semester);
    store.textbook = textbook;
    store.selectedUnit = null; store.selectedStage = null;
    refreshUnits(); renderLobby(); tone(460, 0.07, 'sine', 0.025);
  }
  $('#heroGradeSelect').addEventListener('change', function () { applyScope($('#heroGradeSelect').value, $('#heroSemesterSelect').value, $('#heroTextbookSelect').value); });
  $('#heroSemesterSelect').addEventListener('change', function () { applyScope($('#heroGradeSelect').value, $('#heroSemesterSelect').value, $('#heroTextbookSelect').value); });
  $('#heroTextbookSelect').addEventListener('change', function () { applyScope($('#heroGradeSelect').value, $('#heroSemesterSelect').value, $('#heroTextbookSelect').value); });
  $('#stageSelect').addEventListener('change', function (event) { selectedStageId = event.target.value; updateLaunchPanel(); });
  $('#launchBtn').addEventListener('click', function () { launchSelectedBattle(); });
  function setMathTab(tab) {
    activeMathTab = tab === 'defense' ? 'defense' : 'practice';
    $('#practiceTabView').hidden = activeMathTab !== 'practice';
    $('#defenseContent').hidden = activeMathTab !== 'defense';
    $('#lobbyFooter').hidden = activeMathTab !== 'defense';
    $$('.math-tab').forEach(function (button) {
      var active = button.dataset.mathTab === activeMathTab;
      button.classList.toggle('active', active); button.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    $('#contextHelpBtn').textContent = activeMathTab === 'practice' ? '章节练习说明' : SUBJECT_CONFIG[activeSubject].howLabel;
    if (activeMathTab === 'defense') renderLobby();
  }
  $('.math-tabs').addEventListener('click', function (event) {
    var button = event.target.closest('[data-math-tab]'); if (!button) return;
    setMathTab(button.dataset.mathTab); tone(470, 0.07, 'sine', 0.025);
  });
  function closePracticeHelp() { $('#practiceHelpModal').classList.remove('visible'); $('body').style.overflow = ''; }
  $('#contextHelpBtn').addEventListener('click', function () {
    if (activeMathTab === 'practice') { $('body').style.overflow = 'hidden'; $('#practiceHelpModal').classList.add('visible'); }
    else openHow();
    tone(430, 0.06, 'sine', 0.025);
  });
  $$('[data-practice-close]').forEach(function (button) { button.addEventListener('click', closePracticeHelp); });
  $('#practiceHelpModal').addEventListener('mousedown', function (event) { if (event.target === $('#practiceHelpModal')) closePracticeHelp(); });
  $('#howCloseBtn').addEventListener('click', closeHow); $('#howOkBtn').addEventListener('click', closeHow);
  $('#howModal').addEventListener('mousedown', function (event) { if (event.target === $('#howModal')) closeHow(); });
  $('#lobbyHome').addEventListener('click', function (event) { event.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });

  // ===== First-battle tutorial =====
  function clearTutorialMarks() {
    $$('.tutorial-pulse').forEach(function (el) { el.classList.remove('tutorial-pulse'); });
    $('#tutorialPointer').hidden = true;
    $('#tutorialGuide').classList.remove('welcome');
  }
  function pointToElement(el, text) {
    if (!el) return;
    var rect = el.getBoundingClientRect();
    var pointer = $('#tutorialPointer');
    pointer.style.left = (rect.left + rect.width / 2) + 'px';
    pointer.style.top = Math.max(80, rect.top + Math.min(rect.height / 2, 85)) + 'px';
    $('#tutorialPointerText').textContent = text;
    pointer.hidden = false;
  }
  function pointToWorld(x, y, text) {
    var rect = canvas.getBoundingClientRect();
    var pointer = $('#tutorialPointer');
    pointer.style.left = (rect.left + x / 960 * rect.width) + 'px';
    pointer.style.top = (rect.top + y / 560 * rect.height) + 'px';
    $('#tutorialPointerText').textContent = text;
    pointer.hidden = false;
  }
  function resetTutorialQuestion() {
    questionLocked = false;
    $('#gameFeedback').hidden = true;
    $$('.game-option', $('#gameOptions')).forEach(function (btn) {
      btn.disabled = false; btn.classList.remove('correct', 'wrong', 'dimmed');
    });
  }
  function setTutorialQuestion() {
    var options = ['12', '7', '9', '10'];
    currentQuestion = {
      question: { prompt: '3 × 4 = （　）', answer: '12', explanation: '3 × 4 表示 4 个 3 相加，根据乘法口诀“三四十二”，答案是 12。' },
      options: options, correctIndex: 0, number: ++questionSerial,
    };
    $('#gameQuestionText').textContent = '3 × 4 = （　）';
    renderQuestionVisual(null);
    $('#questionSkill').textContent = '引导练习 · 表内乘法';
    $('#questionNumber').textContent = '引导题';
    $('#gameFeedback').hidden = true;
    $('#gameOptions').innerHTML = options.map(function (opt, idx) {
      return '<button class="game-option" data-option="' + idx + '"><i>' + CHOICE_KEYS[idx] + '</i><span>' + opt + '</span></button>';
    }).join('');
    questionLocked = false;
  }
  function setTutorialStep(step) {
    tutorialStep = step; clearTimeout(tutorialTimer);
    if (!game) return;
    clearTutorialMarks();
    var guide = $('#tutorialGuide'), next = $('#tutorialNextBtn'), rule = $('#tutorialRule');
    guide.hidden = false; guide.classList.toggle('welcome', step === 0);
    $('#tutorialStepLabel').textContent = '新手引导 · ' + Math.min(5, step + 1) + ' / 5';
    if (step === 0) {
      $('#tutorialTitle').textContent = '保卫花园，只要记住三件事';
      $('#tutorialText').textContent = '错题怪会从右边靠近房子；你在右边答对数学题，就能发射智慧炮弹并赚取阳光。跟着小星老师亲手试一遍，马上就会玩！';
      $('#tutorialNextText').textContent = '开始学习'; next.hidden = false; rule.hidden = false;
      $('#tutorialSkipBtn').hidden = false;
      game.tutorialTargetCell = null;
    } else if (step === 1) {
      $('#tutorialTitle').textContent = '第 1 步：答对题，发射智慧炮弹！';
      $('#tutorialText').textContent = '看右边“数学充能台”里的题目：3 × 4 等于多少？点击正确的选项。答对后，智慧炮弹会自动攻击草坪上的错题怪。';
      next.hidden = true; rule.hidden = true; $('#tutorialSkipBtn').hidden = false;
      $('#mathConsole').classList.add('tutorial-pulse');
      pointToElement($('#mathConsole'), '点击正确答案 12');
      game.tutorialTargetCell = null;
      resetTutorialQuestion();
    } else if (step === 2) {
      $('#tutorialTitle').textContent = '第 2 步：点击发光的阳光';
      $('#tutorialText').textContent = '答对题会获得阳光；草坪上也会掉落发光的太阳。点击刚刚出现的阳光，收集 25 阳光。';
      next.hidden = true; rule.hidden = true;
      game.suns = [{ x: 520, y: 300, startY: 300, targetY: 300, value: 25, age: 0, floating: true, speed: 0, tutorial: true }];
      pointToWorld(520, 300, '点击阳光 +25');
      game.tutorialTargetCell = null;
    } else if (step === 3) {
      $('#tutorialTitle').textContent = '第 3 步：种下阳光花';
      $('#tutorialText').textContent = '先点击下方发光的【阳光花】卡片，再点击草坪上闪烁的格子。阳光花会不断生产阳光。';
      next.hidden = true; rule.hidden = true;
      game.tutorialTargetCell = { row: 2, col: 1 };
      var sunCard = $('.seed-card[data-seed="sunflower"]'); sunCard.classList.add('tutorial-pulse');
      pointToElement(sunCard, '先点阳光花卡片');
      game.selectedSeed = null; game.shovel = false;
    } else if (step === 4) {
      $('#tutorialTitle').textContent = '第 4 步：种下算术射手';
      $('#tutorialText').textContent = '点击发光的【算术射手】卡片，再点击第 2 行闪烁的格子。它会自动攻击同一行的错题怪，帮你守住花园。';
      next.hidden = true; rule.hidden = true;
      game.tutorialTargetCell = { row: 2, col: 2 };
      var peaCard = $('.seed-card[data-seed="pea"]'); peaCard.classList.add('tutorial-pulse');
      pointToElement(peaCard, '点算术射手卡片');
      game.selectedSeed = null; game.shovel = false;
    } else {
      $('#tutorialTitle').textContent = '太棒了，你已经学会基本操作！';
      $('#tutorialText').textContent = '记住循环：答对题 → 发射炮弹并赚阳光 → 收集阳光 → 种更多植物 → 守住 5 波。智慧能量满 100 还会自动释放全屏风暴！';
      $('#tutorialNextText').textContent = '开始正式战斗'; next.hidden = false; rule.hidden = false;
      $('#tutorialSkipBtn').hidden = true;
      game.tutorialTargetCell = null;
    }
    updateHUD(); updateSeedBank(); renderScene(performance.now());
  }
  function finishTutorial(skipped) {
    clearTimeout(tutorialTimer); clearTutorialMarks();
    $('#tutorialGuide').hidden = true; tutorialStep = -1;
    if (!game) return;
    game.tutorialTargetCell = null;
    var dummy = game.enemies.find(function (enemy) { return enemy.tutorial; });
    if (skipped) {
      if (dummy) dummy.dead = true;
      game.enemies = game.enemies.filter(function (enemy) { return !enemy.dead; });
      startWave(0);
    } else {
      if (dummy) dummy.tutorial = false;
      if (game.queue.length) game.queue.shift();
      showWaveBanner('第 1 波来袭', '答对题发射炮弹，守住花园！'); sfxAlert();
    }
    store.tutorialDone = true; saveStore();
    game.selectedSeed = skipped ? 'sunflower' : 'pea'; game.shovel = false;
    updateHUD(); updateSeedBank(); newMathQuestion();
    $('#canvasTip').textContent = '目标：答对题 → 收集阳光 → 种植物 → 守住 5 波';
    $('#canvasTip').style.opacity = '1';
    clearTimeout(tipTimer); tipTimer = setTimeout(function () { $('#canvasTip').style.opacity = '0'; }, 9000);
    toast('引导完成！点击下方植物卡片，再点草坪格子就能种植', 'success');
  }
  $('#tutorialNextBtn').addEventListener('click', function () {
    if (tutorialStep === 0) setTutorialStep(1);
    else if (tutorialStep === 5) finishTutorial(false);
  });
  $('#tutorialSkipBtn').addEventListener('click', function () { finishTutorial(true); });
  function replayTutorial(unit, stage) {
    closeHow();
    if (window.MathArcadeGames) window.MathArcadeGames.stop();
    store.mode = 'defense'; saveStore();
    $('#rocketView').hidden = true; $('#bubbleView').hidden = true;
    startBattle(unit, stage, true);
  }
  $('#guideDefenseBtn').addEventListener('click', function () {
    if (game && game.unit && game.stage && !$('#battleView').hidden) replayTutorial(game.unit, game.stage);
    else {
      var unit = units.find(function (u) { return u.id === selectedUnitId; }) || units[0];
      replayTutorial(unit, unit.stages.find(function (s) { return s.id === selectedStageId; }) || unit.stages[0]);
    }
  });
  $('#guideRocketBtn').addEventListener('click', function () {
    closeHow();
    var selection = window.MathDefenseAPI.getSelection();
    if (window.MathArcadeGames) window.MathArcadeGames.start('rocket', selection.unit, selection.stage, true);
  });
  $('#guideBubbleBtn').addEventListener('click', function () {
    closeHow();
    var selection = window.MathDefenseAPI.getSelection();
    if (window.MathArcadeGames) window.MathArcadeGames.start('bubble', selection.unit, selection.stage, true);
  });
  ['mole', 'bridge', 'memory'].forEach(function (kind) {
    var id = '#guide' + kind.charAt(0).toUpperCase() + kind.slice(1) + 'Btn';
    var button = $(id); if (!button) return;
    button.addEventListener('click', function () {
      closeHow();
      var selection = window.MathDefenseAPI.getSelection();
      if (window.MathArcadeGames) window.MathArcadeGames.start(kind, selection.unit, selection.stage, true);
    });
  });
  $('#battleHelpBtn').addEventListener('click', openHow);

  // ===== Seed bank =====
  function buildSeedBank() {
    $('#seedBank').innerHTML = SEED_ORDER.map(function (id) {
      var p = PLANTS[id];
      return '<button class="seed-card" data-seed="' + id + '" style="--seed:' + p.color + '">' +
        '<span class="seed-emoji">' + p.emoji + '</span><b>' + p.name + '</b><span class="seed-cost">' + p.cost + '</span><small>' + p.desc + '</small><i class="seed-cd"></i></button>';
    }).join('');
    $('#seedBank').addEventListener('click', function (event) {
      var card = event.target.closest('[data-seed]'); if (!card || !game || !game.active) return;
      if (card.disabled) return;
      game.selectedSeed = card.dataset.seed; game.shovel = false; tone(430, 0.06, 'sine', 0.025); updateSeedBank();
      if (tutorialStep === 3 || tutorialStep === 4) {
        var target = tutorialStep === 3 ? { row: 2, col: 1 } : { row: 2, col: 2 };
        clearTutorialMarks();
        pointToWorld(cellX(target.col), cellY(target.row), '再点击这个闪烁格子');
        $('#tutorialText').textContent = tutorialStep === 3
          ? '很好！现在点击草坪上闪烁的格子，种下阳光花。'
          : '很好！现在点击第 2 行闪烁的格子，种下算术射手。';
      }
    });
    $('#shovelBtn').addEventListener('click', function () {
      if (!game || !game.active) return;
      game.shovel = !game.shovel; if (game.shovel) game.selectedSeed = null; tone(300, 0.06, 'sine', 0.025); updateSeedBank();
    });
  }
  function updateSeedBank() {
    if (!game) return;
    $$('.seed-card', $('#seedBank')).forEach(function (card) {
      var id = card.dataset.seed, def = PLANTS[id], cd = game.cooldowns[id] || 0;
      var tutorialAllowed = tutorialStep < 0 || (tutorialStep === 3 && id === 'sunflower') || (tutorialStep === 4 && id === 'pea');
      var unavailable = cd > 0 || game.sun < def.cost || !game.active || game.over || !tutorialAllowed;
      card.disabled = unavailable;
      card.classList.toggle('selected', game.selectedSeed === id && !game.shovel);
      $('.seed-cd', card).style.setProperty('--cd', Math.max(0, Math.min(100, cd / def.cooldown * 100)) + '%');
    });
    $('#shovelBtn').classList.toggle('selected', Boolean(game.shovel));
  }
  buildSeedBank();

  // ===== Math questions =====
  function gameChapterFor(stage) {
    var chapter = Object.assign({}, stage, { cfg: Object.assign({}, stage.cfg || {}) });
    if (chapter.gen === 'classify' && chapter.cfg.interactive) { delete chapter.cfg.interactive; chapter.cfg.mode = 'own'; }
    if (chapter.gen === 'multiply' && chapter.cfg.interactive) { delete chapter.cfg.interactive; chapter.cfg.concept = true; }
    if (chapter.gen === 'divide' && chapter.cfg.interactive) { delete chapter.cfg.interactive; chapter.cfg.min = 2; chapter.cfg.max = 6; chapter.cfg.word = true; }
    if (chapter.gen === 'direction' && chapter.cfg.interactive) { delete chapter.cfg.interactive; chapter.cfg.mode = 'basic'; }
    return chapter;
  }
  function makeOptions(question) {
    var answer = String(question.answer);
    var supplied = [];
    if (question.kind === 'choice' && Array.isArray(question.options)) {
      question.options.forEach(function (option) {
        var value = String(option);
        if (supplied.indexOf(value) === -1) supplied.push(value);
      });
    }
    var options = [answer].concat(supplied.filter(function (option) { return option !== answer; }));
    var numeric = Number(answer);
    if (Number.isFinite(numeric)) {
      var step = Number.isInteger(numeric) ? 1 : 0.1;
      var offsets = [1, -1, 2, -2, 3, 5, 10, -10];
      for (var i = 0; i < offsets.length && options.length < 4; i++) {
        var v = numeric + offsets[i] * step;
        if (v < 0 && numeric >= 0) continue;
        var s = fmtNum(Number(v.toFixed(4)));
        if (options.indexOf(s) === -1) options.push(s);
      }
    }
    var generic = ['以上都不对', '无法确定', '都有可能'];
    for (var j = 0; j < generic.length && options.length < 4; j++) if (options.indexOf(generic[j]) === -1) options.push(generic[j]);
    return shuffle(options.slice(0, 4));
  }
  function renderQuestionVisual(question) {
    var box = $('#gameVisual');
    var visualHtml = question && question.visual && window.MathVisuals ? window.MathVisuals.render(question.visual) : '';
    box.hidden = !visualHtml;
    box.innerHTML = visualHtml;
    box.dataset.visualType = question && question.visual ? question.visual.type : '';
    $('#mathQuestionCard').classList.toggle('has-visual', Boolean(visualHtml));
    var reaction = $('#gameReaction');
    reaction.className = 'arcade-reaction';
    reaction.textContent = '';
    $('#mathQuestionCard').classList.remove('reaction-good', 'reaction-super', 'reaction-bad');
  }
  var reactionTimer = null;
  function showQuestionReaction(kind, title, detail) {
    var reaction = $('#gameReaction'), card = $('#mathQuestionCard');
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
  function gameModeChapter(stage, mode) {
    var chapter = gameChapterFor(stage);
    var cfg = Object.assign({}, chapter.cfg || {});
    if (chapter.gen === 'addsub') {
      if (mode === 'rocket') cfg.word = false;
      if (mode === 'mole' || mode === 'memory') cfg.word = true;
      if (mode === 'bridge') { chapter = Object.assign({}, chapter, { gen: 'mixed', cfg: { level: (Number(chapter.grade) || 2) >= 3 ? 2 : 1 } }); cfg = chapter.cfg; }
    }
    if (chapter.gen === 'multiply' || chapter.gen === 'divide') {
      var fixedTable = Number(cfg.min) === Number(cfg.max) && cfg.min ? Number(cfg.min) : 0;
      if (mode === 'memory' && fixedTable) {
        var inverseGen = chapter.gen === 'multiply' ? 'divide' : 'multiply';
        chapter = Object.assign({}, chapter, { gen: inverseGen, cfg: inverseGen === 'divide' ? { min: fixedTable, max: fixedTable, word: true, concept: false } : { min: fixedTable, max: fixedTable, word: false, concept: false } });
        cfg = chapter.cfg;
      } else if (mode === 'rocket') { cfg.word = false; cfg.concept = false; }
      else if (mode === 'mole' || mode === 'memory') { cfg.word = true; cfg.concept = false; }
      else if (mode === 'bubble') { cfg.word = false; cfg.concept = chapter.gen === 'multiply'; }
      else if (mode === 'bridge' && chapter.gen === 'multiply') {
        var factor = Number(cfg.min) === Number(cfg.max) && cfg.min ? Number(cfg.min) : 0;
        chapter = Object.assign({}, chapter, { gen: 'mulMix', cfg: { factors: factor ? [factor] : [2, 3, 4, 5, 6] } });
        cfg = chapter.cfg;
      } else if (mode === 'bridge') { cfg.word = true; cfg.concept = false; }
    }
    if (chapter.gen === 'shapes' && mode === 'mole') cfg.level = 2;
    if (chapter.gen === 'clock' && (mode === 'mole' || mode === 'bubble')) cfg.mode = 'minute';
    if (chapter.gen === 'data' && mode === 'mole') cfg.mode = 'bar';
    if (chapter.gen === 'direction' && mode === 'bridge') cfg.mode = 'advanced';
    return Object.assign({}, chapter, { cfg: cfg });
  }
  function gameQuestionKey(question) {
    return question.prompt + '|' + String(question.answer) + '|' + JSON.stringify(question.visual || null);
  }
  function gameQuestionScore(question, mode) {
    var length = String(question.prompt || '').length;
    var visual = Boolean(question.visual);
    var multi = /一共|还剩|相差|平均|每个|先.*再|倍/.test(question.prompt);
    if (mode === 'rocket') return (visual ? -30 : 18) - length * 1.2 + (question.kind === 'choice' ? 8 : 0);
    if (mode === 'memory') return -length * 1.5 + (String(question.answer).length <= 6 ? 18 : -8) + (visual ? -12 : 0);
    if (mode === 'bridge') return length * 1.4 + (multi ? 35 : 0) + ((question.prompt.match(/\d+/g) || []).length >= 3 ? 16 : 0);
    if (mode === 'bubble') return (visual ? 28 : 0) + Math.min(45, length) + (question.kind === 'choice' ? 10 : 0);
    if (mode === 'mole') return (visual ? 70 : 0) + (/多少|几|图|看图/.test(question.prompt) ? 18 : 0) - length * 0.35;
    var hash = 0;
    for (var index = 0; index < question.prompt.length; index += 1) hash = (hash * 31 + question.prompt.charCodeAt(index)) % 97;
    return hash + (visual ? 8 : 0);
  }
  function generateGameQuestion(stage, mode, seen) {
    mode = mode || 'defense';
    var baseChapter = gameModeChapter(stage, mode);
    var candidates = [];
    var seenMap = seen || null;
    for (var i = 0; i < 28; i++) {
      var generated = null;
      try { generated = generators.generateQuestions(baseChapter, 1)[0]; } catch (e) { generated = null; }
      if (!generated || generated.kind === 'interactive') continue;
      var signature = gameQuestionKey(generated);
      if (seenMap && seenMap.has(signature)) continue;
      if (!candidates.some(function (item) { return gameQuestionKey(item) === signature; })) candidates.push(generated);
      if (candidates.length >= 12) break;
    }
    if (!candidates.length) {
      for (var retry = 0; retry < 12; retry++) {
        var relaxed = null;
        try { relaxed = generators.generateQuestions(baseChapter, 1)[0]; } catch (e) { relaxed = null; }
        if (relaxed && relaxed.kind !== 'interactive') { candidates.push(relaxed); break; }
      }
    }
    if (!candidates.length) {
      var fallback = { id: 'fallback-math', gen: 'multiply', cfg: { min: 2, max: 6, word: mode === 'bubble' || mode === 'bridge' }, skills: ['表内乘法'] };
      candidates.push(generators.generateQuestions(fallback, 1)[0]);
    }
    candidates.sort(function (a, b) { return gameQuestionScore(b, mode) - gameQuestionScore(a, mode); });
    var pool = shuffle(candidates.slice(0, Math.min(4, candidates.length)));
    var chosen = pool[0];
    chosen._gameMode = mode;
    if (seenMap) seenMap.add(gameQuestionKey(chosen));
    return chosen;
  }
  function newMathQuestion() {
    if (!game || !game.active || game.over) return;
    if (tutorialStep >= 0 && tutorialStep < 5) return;
    clearTimeout(questionTimer);
    questionLocked = false;
    var q = generateGameQuestion(game.stage, 'defense', game.seenQuestions);
    var options = makeOptions(q);
    currentQuestion = { question: q, options: options, correctIndex: options.indexOf(String(q.answer)), number: ++questionSerial };
    $('#gameQuestionText').textContent = q.prompt;
    renderQuestionVisual(q);
    $('#questionSkill').textContent = game.stage.skills[0] || game.stage.title;
    $('#questionNumber').textContent = '第 ' + currentQuestion.number + ' 题';
    $('#gameFeedback').hidden = true;
    $('#gameOptions').innerHTML = options.map(function (opt, idx) {
      return '<button class="game-option" data-option="' + idx + '"><i>' + CHOICE_KEYS[idx] + '</i><span>' + opt + '</span></button>';
    }).join('');
  }
  $('#gameOptions').addEventListener('click', function (event) {
    var btn = event.target.closest('[data-option]'); if (!btn) return;
    answerMathQuestion(Number(btn.dataset.option));
  });
  function answerMathQuestion(index) {
    if (!game || !game.active || game.over || game.paused || questionLocked || !currentQuestion) return;
    questionLocked = true;
    clearTimeout(questionTimer);
    var tutorialAnswer = tutorialStep === 1;
    var correct = index === currentQuestion.correctIndex;
    var buttons = $$('.game-option', $('#gameOptions'));
    buttons.forEach(function (btn, i) {
      btn.disabled = true;
      if (i === currentQuestion.correctIndex) btn.classList.add('correct');
      else if (i === index) btn.classList.add('wrong');
      else btn.classList.add('dimmed');
    });
    if (!tutorialAnswer) game.stats.answered++;
    var feedback = $('#gameFeedback');
    feedback.hidden = false;
    feedback.className = 'game-feedback ' + (correct ? 'correct' : 'wrong');
    if (correct) {
      if (!tutorialAnswer) {
        game.stats.correct++; game.stats.streak++; game.stats.maxStreak = Math.max(game.stats.maxStreak, game.stats.streak);
      }
      if (!tutorialAnswer) {
        var streak = game.stats.streak;
        showQuestionReaction(streak >= 3 ? 'super' : 'good', streak >= 3 ? '连对 ×' + streak + '！' : '答对啦！', streak >= 3 ? '智慧炮弹获得连对强化' : '+15 阳光  ·  智慧 +20');
      }
      game.score += 100; game.sun += 15; game.wisdom = Math.min(100, game.wisdom + 20);
      var damage = 38 + (game.stats.streak >= 3 ? 12 : 0);
      var hit = fireSuperShot(damage);
      $('#gameFeedbackTitle').textContent = hit ? '答对了！智慧炮弹命中 -' + damage : '答对了！智慧能量 +20';
      $('#gameFeedbackText').textContent = currentQuestion.question.explanation;
      addFloat(480, 75, '+15 ☀  智慧 +20', '#ffe06b', 26);
      if (game.wisdom >= 100) releaseWisdomStorm();
      sfxCorrect();
      if (game.tutorialStep === 1 || tutorialStep === 1) {
        questionTimer = setTimeout(function () { if (game && game.active && !game.over) setTutorialStep(2); }, 1100);
      } else {
        questionTimer = setTimeout(function () { if (game && game.active && !game.over) newMathQuestion(); }, 950);
      }
    } else {
      if (!tutorialAnswer) game.stats.streak = 0;
      if (!tutorialAnswer) showQuestionReaction('bad', '差一点！', '正确答案：' + currentQuestion.question.answer);
      $('#gameFeedbackTitle').textContent = '正确答案是：' + currentQuestion.question.answer;
      $('#gameFeedbackText').textContent = currentQuestion.question.explanation;
      sfxWrong();
      if (tutorialStep === 1) {
        $('#gameFeedbackTitle').textContent = '再想一想：3 × 4 等于 12';
        questionTimer = setTimeout(resetTutorialQuestion, 1500);
      } else {
        questionTimer = setTimeout(function () { if (game && game.active && !game.over) newMathQuestion(); }, 2500);
      }
    }
    updateHUD();
  }
  function fireSuperShot(damage) {
    var targets = game.enemies.filter(function (e) { return !e.dead && e.x > 20; }).sort(function (a, b) { return a.x - b.x; });
    if (!targets.length) return false;
    var target = targets[0];
    game.beams.push({ x: target.x, y: target.y, row: target.row, life: 0.34, maxLife: 0.34, damage: damage });
    damageEnemy(target, damage, 'math');
    game.shake = Math.max(game.shake, 0.12);
    return true;
  }
  function releaseWisdomStorm() {
    game.wisdom = 0; game.score += 180; game.storm = 1.15; game.shake = Math.max(game.shake, 0.35);
    var storm = $('#stormText'); storm.classList.remove('show'); void storm.offsetWidth; storm.classList.add('show');
    var targets = game.enemies.filter(function (e) { return !e.dead; });
    targets.forEach(function (enemy, i) {
      setTimeout(function () { if (game && game.active && !enemy.dead) damageEnemy(enemy, 92, 'storm'); }, i * 35);
    });
    addFloat(480, 130, '全屏智慧风暴 -92', '#fff2a6', 34);
    tone(392, 0.16, 'sine', 0.05); tone(523, 0.16, 'sine', 0.05, 0.1); tone(784, 0.28, 'sine', 0.055, 0.2);
  }

  // ===== Battle state and waves =====
  function getPack() {
    var hard = $('#difficultySelect').value === 'hard';
    var hpMul = hard ? 1.2 : 1;
    var speedMul = hard ? 1.1 : 1;
    var timeMul = hard ? 0.84 : 1;
    var raw = [
      [['basic', 2, 0], ['basic', 1, 5], ['basic', 3, 9], ['basic', 0, 13]],
      [['basic', 0, 0], ['basic', 2, 3], ['basic', 4, 6], ['basic', 1, 8], ['basic', 3, 11], ['basic', 2, 14], ['runner', 1, 16], ['runner', 3, 18]],
      [['basic', 1, 0], ['armored', 2, 2], ['basic', 3, 4], ['basic', 0, 6], ['runner', 4, 8], ['basic', 2, 10], ['armored', 1, 12], ['basic', 4, 14], ['basic', 2, 16], ['runner', 3, 18]],
      [['basic', 0, 0], ['basic', 2, 2.5], ['runner', 4, 4.5], ['armored', 1, 6], ['basic', 3, 8], ['basic', 2, 10], ['runner', 0, 12], ['armored', 4, 14], ['basic', 1, 16], ['basic', 3, 18], ['runner', 2, 20], ['armored', 2, 22]],
      [['basic', 1, 0], ['basic', 3, 2], ['runner', 0, 4], ['armored', 4, 6], ['basic', 2, 8], ['runner', 1, 10], ['basic', 4, 12], ['armored', 2, 14], ['basic', 0, 16], ['runner', 3, 18], ['boss', 2, 20], ['basic', 1, 22], ['basic', 3, 24], ['armored', 2, 26]],
    ];
    return raw.map(function (wave) {
      return wave.map(function (item) { return { type: item[0], row: item[1], t: item[2] * timeMul }; });
    }).map(function (wave, idx) {
      if (hard && (idx === 1 || idx === 3)) wave = wave.concat([{ type: 'runner', row: idx === 1 ? 2 : 4, t: (idx === 1 ? 18 : 23) * timeMul }]);
      return wave;
    });
  }
  function launchSelectedBattle() {
    activeMathTab = 'defense';
    var unit = units.find(function (u) { return u.id === selectedUnitId; });
    var stage = unit.stages.find(function (s) { return s.id === selectedStageId; });
    if (!stage) return;
    if (store.mode !== 'defense' && window.MathArcadeGames) window.MathArcadeGames.start(store.mode, unit, stage);
    else startBattle(unit, stage);
  }
  function startBattle(unit, stage, forceTutorial) {
    clearTimeout(questionTimer);
    initAudio();
    var hard = $('#difficultySelect').value === 'hard';
    game = {
      active: true, over: false, paused: false, time: 0, unit: unit, stage: stage, difficulty: hard ? 'hard' : 'normal',
      waves: getPack(), waveIndex: 0, waveClock: 0, queue: [], waitingNext: false, intermission: 0, nextWave: 0,
      sun: 200, score: 0, houseHp: 5, maxHouse: 5, wisdom: 0,
      stats: { answered: 0, correct: 0, streak: 0, maxStreak: 0 },
      seenQuestions: new Set(),
      kills: 0, plants: [], enemies: [], projectiles: [], suns: [], particles: [], beams: [],
      cooldowns: { sunflower: 0, pea: 0, wall: 0, star: 0 }, selectedSeed: 'sunflower', shovel: false,
      skySunTimer: 3.5, shake: 0, storm: 0, flash: 0, hpMul: hard ? 1.2 : 1, speedMul: hard ? 1.1 : 1,
      tutorialTargetCell: null,
    };
    questionSerial = 0; currentQuestion = null; questionLocked = false;
    clearTimeout(tutorialTimer); tutorialStep = -1; clearTutorialMarks(); $('#tutorialGuide').hidden = true;
    $('#lobbyView').hidden = true; $('#battleView').hidden = false; $('#battleResult').hidden = true;
    $('#battleUnitIcon').textContent = unit.icon;
    $('#battleUnitLabel').textContent = getUnitLabel(unit) + ' · ' + unit.title + (hard ? ' · 挑战模式' : '');
    $('#battleStageTitle').textContent = stage.title;
    $('#battleSoundBtn').classList.toggle('muted', !soundOn);
    $$('.result-stars span').forEach(function (s) { s.classList.remove('on'); });
    $('#pauseOverlay').hidden = true; $('#pauseBtn').textContent = 'Ⅱ';
    if (forceTutorial) {
      game.queue = game.waves[0].slice();
      var def = ENEMIES.basic;
      game.enemies.push({
        id: ++entityId, type: 'basic', row: 2, x: 690, y: cellY(2) + 2,
        hp: def.hp, maxHp: def.hp, speed: def.speed, damage: def.damage, size: def.size,
        dead: false, hitFlash: 0, eating: false, bob: 1.2, tutorial: true,
      });
      $('#canvasTip').style.opacity = '0';
      setTutorialQuestion(); updateHUD(); updateSeedBank(); setTutorialStep(0);
    } else {
      $('#canvasTip').style.opacity = '1'; $('#canvasTip').textContent = '先选下方的植物卡片，再点击草坪格子种植';
      clearTimeout(tipTimer); tipTimer = setTimeout(function () { $('#canvasTip').style.opacity = '0'; }, 6500);
      startWave(0);
      updateHUD(); updateSeedBank(); newMathQuestion();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function startWave(index) {
    if (!game) return;
    game.waveIndex = index; game.waveClock = 0; game.queue = game.waves[index].slice(); game.waitingNext = false; game.intermission = 0;
    showWaveBanner('第 ' + (index + 1) + ' 波来袭', index === 4 ? '计算魔王正在靠近！' : '错题怪正在靠近花园');
    sfxAlert();
  }
  function showWaveBanner(title, sub) {
    $('#waveBannerTitle').textContent = title; $('#waveBannerSub').textContent = sub;
    var banner = $('#waveBanner'); banner.classList.remove('show'); void banner.offsetWidth; banner.classList.add('show');
  }
  function spawnEnemy(type, row) {
    var def = ENEMIES[type];
    var e = {
      id: ++entityId, type: type, row: row, x: 995 + rand(-12, 28), y: cellY(row) + 2,
      hp: def.hp * game.hpMul, maxHp: def.hp * game.hpMul, speed: def.speed * game.speedMul,
      damage: def.damage, size: def.size, dead: false, hitFlash: 0, eating: false, bob: Math.random() * 6,
    };
    game.enemies.push(e);
    if (type === 'boss') showWaveBanner('计算魔王登场！', '答对更多题目，集中火力击败它');
  }
  function spawnSkySun() {
    var x = rand(LAWN.x + 55, LAWN.x + LAWN.w - 45);
    var target = rand(LAWN.y + 65, LAWN.y + LAWN.h - 45);
    game.suns.push({ x: x, y: -25, startY: -25, targetY: target, value: 25, age: 0, floating: false, speed: rand(48, 64) });
  }
  function spawnPlantSun(plant) {
    game.suns.push({ x: plant.x + rand(-12, 12), y: plant.y - 20, startY: plant.y - 20, targetY: plant.y + 18, value: 25, age: 0, floating: false, speed: 38 });
  }
  function collectSun(sun) {
    game.sun += sun.value; game.score += 10; sun.collected = true;
    addFloat(sun.x, sun.y - 12, '+' + sun.value + ' 阳光', '#ffe46f', 22);
    burst(sun.x, sun.y, '#ffd64f', 8); sfxCollect(); updateHUD(); updateSeedBank();
    if (tutorialStep === 2 && sun.tutorial) {
      tutorialTimer = setTimeout(function () { if (game && game.active) setTutorialStep(3); }, 420);
    }
  }
  function addFloat(x, y, text, color, size) {
    if (!game) return;
    game.particles.push({ kind: 'text', x: x, y: y, vx: rand(-8, 8), vy: -34, life: 1.15, maxLife: 1.15, text: text, color: color || '#fff', size: size || 20 });
  }
  function burst(x, y, color, count, speed) {
    if (!game) return;
    count = count || 10; speed = speed || 100;
    for (var i = 0; i < count; i++) {
      var a = rand(0, Math.PI * 2), s = rand(speed * 0.3, speed);
      game.particles.push({ kind: 'dot', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.35, 0.75), maxLife: 0.75, color: color, size: rand(2, 5) });
    }
  }
  function damageEnemy(enemy, amount, source) {
    if (!enemy || enemy.dead) return;
    enemy.hp -= amount; enemy.hitFlash = 0.18;
    addFloat(enemy.x, enemy.y - 38 * enemy.size, '-' + Math.round(amount), source === 'plant' ? '#fff0a6' : '#fff', source === 'math' ? 24 : 17);
    burst(enemy.x - 8, enemy.y - 8, source === 'star' ? '#a892ff' : '#ffe274', source === 'math' ? 10 : 4, 85);
    if (enemy.hp <= 0) killEnemy(enemy);
  }
  function killEnemy(enemy) {
    if (enemy.dead) return;
    enemy.dead = true; game.kills++; game.score += enemy.type === 'boss' ? 500 : 55;
    burst(enemy.x, enemy.y, enemy.type === 'boss' ? '#ffd15b' : '#9a8ee3', enemy.type === 'boss' ? 28 : 13, enemy.type === 'boss' ? 190 : 120);
    if (enemy.type === 'boss') { addFloat(enemy.x - 30, enemy.y - 75, 'BOSS 击败 +500', '#ffe278', 29); tone(196, 0.22, 'sine', 0.05); tone(294, 0.22, 'sine', 0.05, 0.13); tone(392, 0.32, 'sine', 0.055, 0.26); }
  }

  // ===== Engine update =====
  function updateGame(dt) {
    if (!game || !game.active || game.paused || game.over) return;
    if (tutorialStep >= 0) {
      updateParticles(dt); updateBeams(dt);
      if (game.shake > 0) game.shake = Math.max(0, game.shake - dt);
      return;
    }
    game.time += dt;
    $('#battleTimer').textContent = formatTime(game.time);
    Object.keys(game.cooldowns).forEach(function (key) { game.cooldowns[key] = Math.max(0, game.cooldowns[key] - dt); });
    game.skySunTimer -= dt;
    if (game.skySunTimer <= 0) { spawnSkySun(); game.skySunTimer = rand(5.4, 7.6); }
    if (game.storm > 0) game.storm = Math.max(0, game.storm - dt);
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt);
    if (game.flash > 0) game.flash = Math.max(0, game.flash - dt);

    if (game.waitingNext) {
      game.intermission -= dt;
      if (game.intermission <= 0) startWave(game.nextWave);
    } else {
      game.waveClock += dt;
      while (game.queue.length && game.queue[0].t <= game.waveClock) {
        var item = game.queue.shift(); spawnEnemy(item.type, item.row);
      }
    }

    updatePlants(dt);
    updateEnemies(dt);
    updateProjectiles(dt);
    updateSuns(dt);
    updateParticles(dt);
    updateBeams(dt);

    game.plants = game.plants.filter(function (p) { return p.hp > 0; });
    game.enemies = game.enemies.filter(function (e) { return !e.dead; });
    game.suns = game.suns.filter(function (s) { return !s.collected && s.age < 12; });
    game.projectiles = game.projectiles.filter(function (p) { return !p.dead && p.x < 1040; });
    game.particles = game.particles.filter(function (p) { return p.life > 0; });
    game.beams = game.beams.filter(function (b) { return b.life > 0; });

    if (game.houseHp <= 0 && !game.over) { endBattle(false); return; }
    if (!game.waitingNext && game.queue.length === 0 && game.enemies.length === 0) {
      if (game.waveIndex >= game.waves.length - 1) { endBattle(true); return; }
      game.waitingNext = true; game.nextWave = game.waveIndex + 1; game.intermission = 3.4;
      showWaveBanner('第 ' + (game.nextWave + 1) + ' 波即将来袭', '趁现在补充植物，准备迎战');
    }
    hudAccumulator += dt;
    if (hudAccumulator >= 0.08) { hudAccumulator = 0; updateHUD(); updateSeedBank(); }
  }
  function updatePlants(dt) {
    game.plants.forEach(function (plant) {
      var def = PLANTS[plant.type];
      if (plant.hitFlash > 0) plant.hitFlash = Math.max(0, plant.hitFlash - dt);
      if (plant.eatFlash > 0) plant.eatFlash = Math.max(0, plant.eatFlash - dt);
      if (def.action === 'sun') {
        plant.actionTimer -= dt;
        if (plant.actionTimer <= 0) { spawnPlantSun(plant); plant.actionTimer = def.interval; plant.pop = 0.35; }
      } else if (def.action === 'shoot') {
        plant.actionTimer -= dt;
        if (plant.actionTimer <= 0) {
          var hasTarget = game.enemies.some(function (e) { return !e.dead && e.row === plant.row && e.x > plant.x + 5 && e.x < 1020; });
          if (hasTarget) {
            game.projectiles.push({ x: plant.x + 35, y: plant.y - 11, row: plant.row, damage: def.damage, splash: def.splash || 0, speed: 340, kind: plant.type, dead: false });
            plant.recoil = 0.2; plant.actionTimer = def.interval; sfxShoot();
          } else plant.actionTimer = 0.12;
        }
      }
      if (plant.recoil > 0) plant.recoil = Math.max(0, plant.recoil - dt);
      if (plant.pop > 0) plant.pop = Math.max(0, plant.pop - dt);
    });
  }
  function updateEnemies(dt) {
    game.enemies.forEach(function (enemy) {
      if (enemy.dead) return;
      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      var blocker = null;
      for (var i = 0; i < game.plants.length; i++) {
        var p = game.plants[i];
        if (p.row === enemy.row && enemy.x - 21 * enemy.size <= p.x + 31 && enemy.x > p.x - 10) {
          if (!blocker || p.x > blocker.x) blocker = p;
        }
      }
      if (blocker) {
        enemy.eating = true; blocker.hp -= enemy.damage * dt; blocker.eatFlash = 0.12;
        if (Math.floor(game.time * 2) % 2 === 0) burst(blocker.x + 16, blocker.y, '#d6eb8c', 1, 35);
        if (blocker.hp <= 0) { burst(blocker.x, blocker.y, '#8bcc76', 10, 80); addFloat(blocker.x, blocker.y - 24, '植物被吃掉了', '#ffe0b8', 15); }
      } else {
        enemy.eating = false; enemy.x -= enemy.speed * dt;
      }
      if (enemy.x < 31) {
        enemy.dead = true; game.houseHp = Math.max(0, game.houseHp - 1); game.shake = 0.45; game.flash = 0.5;
        $('#damageFlash').classList.remove('show'); void $('#damageFlash').offsetWidth; $('#damageFlash').classList.add('show');
        addFloat(42, cellY(enemy.row) - 20, '房子受损！', '#ffb4a8', 24);
        sfxAlert();
      }
    });
  }
  function updateProjectiles(dt) {
    game.projectiles.forEach(function (proj) {
      if (proj.dead) return;
      proj.x += proj.speed * dt;
      var candidates = game.enemies.filter(function (e) {
        return !e.dead && e.row === proj.row && e.x >= proj.x - 10 && e.x <= proj.x + 31;
      }).sort(function (a, b) { return a.x - b.x; });
      if (candidates.length) {
        var hit = candidates[0]; proj.dead = true; damageEnemy(hit, proj.damage, proj.kind === 'star' ? 'star' : 'plant');
        if (proj.splash) {
          game.enemies.forEach(function (e) {
            if (!e.dead && e !== hit && Math.abs(e.row - hit.row) === 1 && Math.abs(e.x - hit.x) < 115) damageEnemy(e, proj.splash, 'star');
          });
        }
      }
    });
  }
  function updateSuns(dt) {
    game.suns.forEach(function (sun) {
      if (!sun.floating) {
        sun.y += sun.speed * dt;
        if (sun.y >= sun.targetY) { sun.y = sun.targetY; sun.floating = true; }
      } else sun.age += dt;
    });
  }
  function updateParticles(dt) {
    game.particles.forEach(function (p) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'dot') p.vy += 90 * dt;
    });
  }
  function updateBeams(dt) { game.beams.forEach(function (b) { b.life -= dt; }); }
  function formatTime(seconds) {
    var s = Math.max(0, Math.floor(seconds));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function updateHUD() {
    if (!game) return;
    $('#waveText').textContent = (game.waveIndex + 1) + ' / ' + game.waves.length;
    $('#sunText').textContent = Math.floor(game.sun);
    $('#scoreText').textContent = game.score;
    var hearts = '';
    for (var i = 0; i < game.maxHouse; i++) hearts += '<span class="' + (i < game.houseHp ? '' : 'lost') + '">❤</span>';
    $('#houseHearts').innerHTML = hearts;
    $('#wisdomText').textContent = Math.floor(game.wisdom) + ' / 100';
    $('#wisdomFill').style.width = clamp(game.wisdom, 0, 100) + '%';
    $('#streakPill').textContent = '🔥 连对 ' + game.stats.streak;
    $('#streakPill').classList.toggle('hot', game.stats.streak >= 3);
    $('#mathCorrect').textContent = game.stats.correct; $('#mathWrong').textContent = game.stats.answered - game.stats.correct;
    $('#mathAccuracy').textContent = game.stats.answered ? Math.round(game.stats.correct / game.stats.answered * 100) + '%' : '--';
    var power = 38 + (game.stats.streak >= 3 ? 12 : 0);
    $('#powerTitle').textContent = game.stats.streak >= 3 ? '连对强化 · 伤害 ' + power : '智慧炮弹就绪';
    $('#powerText').textContent = game.stats.streak >= 3 ? '已触发连对强化，继续答对保持高伤害！' : '答对后攻击最靠近房子的错题怪，基础伤害 38。';
  }

  // ===== Canvas rendering =====
  function renderScene(now) {
    if ($('#battleView').hidden) return;
    ctx.clearRect(0, 0, 960, 560);
    drawBackdrop(now);
    if (!game) return;
    var shakeX = 0, shakeY = 0;
    if (game.shake > 0) { shakeX = rand(-5, 5) * game.shake * 2; shakeY = rand(-3, 3) * game.shake * 2; }
    ctx.save(); ctx.translate(shakeX, shakeY);
    drawHouse(now);
    game.plants.slice().sort(function (a, b) { return a.row - b.row; }).forEach(function (p) { drawPlant(p, now); });
    game.enemies.slice().sort(function (a, b) { return b.row - a.row; }).forEach(function (e) { drawEnemy(e, now); });
    game.projectiles.forEach(function (p) { drawProjectile(p, now); });
    game.suns.forEach(function (s) { drawSunDrop(s, now); });
    drawBeams(now);
    drawParticles();
    if (game.storm > 0) drawStorm(now);
    drawPlacementPreview();
    ctx.restore();
  }
  function drawBackdrop(now) {
    var sky = ctx.createLinearGradient(0, 0, 0, 78);
    sky.addColorStop(0, '#8fdcf3'); sky.addColorStop(1, '#c9f0ef');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 960, 78);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    drawCloud(118 + Math.sin(now / 9000) * 10, 28, 0.8); drawCloud(540 + Math.sin(now / 11000 + 2) * 12, 32, 0.65); drawCloud(810 + Math.sin(now / 10000 + 4) * 9, 22, 0.7);
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var light = (r + c) % 2 === 0;
        ctx.fillStyle = light ? '#75cf77' : '#63c36e';
        ctx.fillRect(LAWN.x + c * LAWN.cw, LAWN.y + r * LAWN.ch, LAWN.cw, LAWN.ch);
        ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5;
        ctx.strokeRect(LAWN.x + c * LAWN.cw + 1, LAWN.y + r * LAWN.ch + 1, LAWN.cw - 2, LAWN.ch - 2);
        if ((r * 7 + c * 11) % 4 === 0) drawGrassTuft(LAWN.x + c * LAWN.cw + 15, LAWN.y + r * LAWN.ch + LAWN.ch - 8);
      }
    }
    ctx.fillStyle = '#3d9d5c'; ctx.fillRect(0, LAWN.y + LAWN.h, 960, 32);
    ctx.fillStyle = '#2e8653';
    for (var x = 0; x < 960; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, LAWN.y + LAWN.h + 4); ctx.lineTo(x + 6, LAWN.y + LAWN.h - 5); ctx.lineTo(x + 11, LAWN.y + LAWN.h + 4); ctx.fill();
    }
    ctx.fillStyle = '#2e8653'; ctx.fillRect(0, 0, 8, 560); ctx.fillRect(952, 0, 8, 560);
    ctx.fillStyle = 'rgba(255,255,255,.24)'; ctx.font = '800 13px "PingFang SC", sans-serif'; ctx.textAlign = 'left'; ctx.fillText('智慧花园 · 草坪防线', 64, 48);
  }
  function drawCloud(x, y, scale) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.beginPath(); ctx.arc(-26, 3, 20, Math.PI, 0); ctx.arc(0, -4, 28, Math.PI, 0); ctx.arc(30, 4, 19, Math.PI, 0); ctx.lineTo(45, 17); ctx.lineTo(-42, 17); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function drawGrassTuft(x, y) {
    ctx.strokeStyle = 'rgba(30,126,75,.42)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y - 7); ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 9); ctx.moveTo(x, y); ctx.lineTo(x + 6, y - 6); ctx.stroke();
  }
  function drawHouse(now) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.beginPath(); ctx.ellipse(27, 522, 35, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6e7c5'; ctx.fillRect(2, 112, 45, 405);
    ctx.fillStyle = '#d66d55'; ctx.beginPath(); ctx.moveTo(-8, 110); ctx.lineTo(26, 58); ctx.lineTo(62, 110); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b75243'; ctx.fillRect(0, 109, 50, 10);
    for (var r = 0; r < ROWS; r++) {
      var y = cellY(r);
      ctx.fillStyle = '#9b593c'; ctx.fillRect(11, y - 24, 25, 48);
      ctx.fillStyle = '#f6c85d'; ctx.beginPath(); ctx.arc(28, y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = r % 2 ? '#86cce8' : '#ffe18b'; ctx.fillRect(11, y - 35, 25, 7);
    }
    var heartBeat = 1 + Math.sin(now / 320) * 0.05;
    ctx.fillStyle = game && game.houseHp <= 2 ? '#ef6969' : '#ffbf45'; ctx.beginPath(); ctx.arc(26, 96, 14 * heartBeat, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♥', 26, 96);
    ctx.restore();
  }
  function drawPlant(p, now) {
    var x = p.x, y = p.y, def = PLANTS[p.type], bob = Math.sin(now / 500 + p.id) * 1.2;
    ctx.save(); ctx.translate(x, y + bob);
    ctx.fillStyle = 'rgba(20,78,54,.2)'; ctx.beginPath(); ctx.ellipse(0, 33, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (p.recoil > 0) ctx.translate(-Math.sin(p.recoil * Math.PI * 5) * 4, 0);
    ctx.strokeStyle = '#2e9d64'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 29); ctx.lineTo(-2, -5); ctx.stroke();
    ctx.fillStyle = '#42ad70';
    ctx.beginPath(); ctx.ellipse(-18, 22, 18, 8, -0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(18, 17, 18, 8, 0.45, 0, Math.PI * 2); ctx.fill();
    if (p.type === 'sunflower') {
      for (var i = 0; i < 12; i++) {
        ctx.save(); ctx.rotate(i * Math.PI / 6); ctx.fillStyle = i % 2 ? '#ffd64f' : '#ffc13c';
        ctx.beginPath(); ctx.ellipse(0, -41, 10, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = '#884d24'; ctx.beginPath(); ctx.arc(0, -20, 25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe5a0'; ctx.beginPath(); ctx.arc(-8, -24, 4, 0, Math.PI * 2); ctx.arc(8, -24, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd496'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -17, 8, 0.15, Math.PI - 0.15); ctx.stroke();
    } else if (p.type === 'pea') {
      ctx.fillStyle = '#55bd73'; ctx.beginPath(); ctx.arc(-4, -20, 27, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#64c97d'; ctx.beginPath(); ctx.roundRect(13, -31, 34, 25, 12); ctx.fill();
      ctx.fillStyle = '#2f8555'; ctx.beginPath(); ctx.ellipse(46, -18, 6, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#173f33'; ctx.beginPath(); ctx.arc(2, -27, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3.5, -28.5, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3ca568'; ctx.beginPath(); ctx.ellipse(-16, -12, 10, 8, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'wall') {
      var ratio = p.hp / def.hp;
      ctx.fillStyle = ratio > 0.55 ? '#bb814d' : '#a66c43'; ctx.beginPath(); ctx.ellipse(0, -3, 31, 39, 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(-10, -18, 9, 16, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#32261e'; ctx.beginPath(); ctx.arc(-10, -8, 4, 0, Math.PI * 2); ctx.arc(10, -8, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6e4029'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 1, 9, 0.1, Math.PI - 0.1); ctx.stroke();
      if (ratio < 0.65) { ctx.strokeStyle = '#70472c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(17, -28); ctx.lineTo(11, -16); ctx.lineTo(19, -10); ctx.stroke(); }
    } else if (p.type === 'star') {
      ctx.fillStyle = '#6c58c8'; ctx.beginPath(); ctx.moveTo(-28, -3); ctx.lineTo(0, -54); ctx.lineTo(28, -3); ctx.lineTo(20, 28); ctx.lineTo(-20, 28); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a76e1'; ctx.beginPath(); ctx.moveTo(-23, 2); ctx.lineTo(0, -47); ctx.lineTo(23, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd65a'; ctx.beginPath(); ctx.arc(0, -17, 23, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3e315e'; ctx.beginPath(); ctx.arc(-7, -21, 3.5, 0, Math.PI * 2); ctx.arc(7, -21, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5c4775'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -15, 7, 0.1, Math.PI - 0.1); ctx.stroke();
      ctx.fillStyle = '#6b57c6'; ctx.beginPath(); ctx.moveTo(-25, -29); ctx.lineTo(-3, -72); ctx.lineTo(20, -32); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd65a'; ctx.beginPath(); ctx.arc(-1, -56, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (p.eatFlash > 0) { ctx.fillStyle = 'rgba(255,120,100,.22)'; ctx.beginPath(); ctx.arc(0, -10, 38, 0, Math.PI * 2); ctx.fill(); }
    if (p.hp < def.hp) drawHealthBar(0, -70, 54, p.hp / def.hp, '#5ec47b');
    ctx.restore();
  }
  function drawEnemy(enemy, now) {
    var def = ENEMIES[enemy.type], s = enemy.size;
    var bob = enemy.eating ? Math.sin(now / 95 + enemy.id) * 3 : Math.sin(now / 190 + enemy.bob) * 2;
    ctx.save(); ctx.translate(enemy.x, enemy.y + bob); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(20,63,47,.22)'; ctx.beginPath(); ctx.ellipse(0, 50, 31, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3d376b'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-11, 34); ctx.lineTo(-14 + bob, 55); ctx.moveTo(11, 34); ctx.lineTo(15 - bob, 55); ctx.stroke();
    ctx.fillStyle = def.body; ctx.beginPath(); ctx.roundRect(-26, -5, 52, 48, 17); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.roundRect(-18, 2, 15, 32, 7); ctx.fill();
    ctx.fillStyle = '#ffd65a'; ctx.font = '900 28px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(def.symbol, 0, 19);
    ctx.strokeStyle = def.body; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-24, 9); ctx.lineTo(-43, 21); ctx.moveTo(24, 10); ctx.lineTo(39, 26); ctx.stroke();
    ctx.fillStyle = def.head; ctx.beginPath(); ctx.ellipse(-3, -29, 29, 32, -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.ellipse(-14, -42, 10, 13, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#203d34'; ctx.beginPath(); ctx.arc(-14, -32, 5, 0, Math.PI * 2); ctx.arc(6, -31, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-12.5, -33.5, 1.5, 0, Math.PI * 2); ctx.arc(7.5, -32.5, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#34483f'; ctx.beginPath(); ctx.roundRect(-16, -19, 25, 11, 4); ctx.fill();
    ctx.fillStyle = '#e4f3a8'; ctx.fillRect(-11, -18, 6, 4); ctx.fillRect(-1, -18, 6, 4);
    if (enemy.type === 'runner') { ctx.fillStyle = '#d4583e'; ctx.beginPath(); ctx.moveTo(-29, -51); ctx.lineTo(20, -55); ctx.lineTo(12, -66); ctx.lineTo(-20, -60); ctx.closePath(); ctx.fill(); }
    if (enemy.type === 'armored') {
      ctx.fillStyle = '#7d8ba2'; ctx.beginPath(); ctx.roundRect(-30, -61, 55, 30, 8); ctx.fill();
      ctx.fillStyle = '#aebbd0'; ctx.fillRect(-27, -57, 49, 6); ctx.fillStyle = '#58677e'; ctx.fillRect(-24, -37, 43, 5);
    }
    if (enemy.type === 'boss') {
      ctx.fillStyle = '#ffd257'; ctx.beginPath(); ctx.moveTo(-29, -55); ctx.lineTo(-23, -78); ctx.lineTo(-9, -64); ctx.lineTo(0, -84); ctx.lineTo(10, -64); ctx.lineTo(24, -78); ctx.lineTo(28, -54); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e85262'; ctx.beginPath(); ctx.arc(0, -69, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (enemy.hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (enemy.hitFlash / 0.18 * 0.55) + ')'; ctx.beginPath(); ctx.arc(0, -15, 47, 0, Math.PI * 2); ctx.fill(); }
    drawHealthBar(0, -83, enemy.type === 'boss' ? 84 : 58, clamp(enemy.hp / enemy.maxHp, 0, 1), enemy.type === 'boss' ? '#ed5a68' : '#ed776b');
    ctx.restore();
  }
  function drawHealthBar(x, y, width, ratio, color) {
    ctx.fillStyle = 'rgba(20,42,55,.55)'; ctx.beginPath(); ctx.roundRect(x - width / 2, y, width, 6, 3); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x - width / 2 + 1, y + 1, Math.max(0, (width - 2) * ratio), 4, 2); ctx.fill();
  }
  function drawProjectile(p, now) {
    ctx.save(); ctx.translate(p.x, p.y + Math.sin(now / 90 + p.row) * 2);
    if (p.kind === 'star') {
      ctx.fillStyle = '#fff2a0'; ctx.shadowColor = '#9b84ff'; ctx.shadowBlur = 14; ctx.beginPath();
      for (var i = 0; i < 10; i++) { var r = i % 2 ? 7 : 15, a = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.fillStyle = '#7d68d8'; ctx.font = '900 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('×', 0, 1);
    } else {
      ctx.fillStyle = '#c9f58c'; ctx.shadowColor = '#b9ff7d'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2d8f5d'; ctx.beginPath(); ctx.arc(-2, -2, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawSunDrop(s, now) {
    ctx.save(); ctx.translate(s.x, s.y);
    var r = 22 + Math.sin(now / 180 + s.x) * 2;
    ctx.strokeStyle = 'rgba(255,214,75,.8)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 + now / 1800; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4)); ctx.lineTo(Math.cos(a) * (r + 11), Math.sin(a) * (r + 11)); ctx.stroke(); }
    var g = ctx.createRadialGradient(-6, -7, 2, 0, 0, r); g.addColorStop(0, '#fff6ad'); g.addColorStop(0.6, '#ffd24b'); g.addColorStop(1, '#f0a02a');
    ctx.fillStyle = g; ctx.shadowColor = 'rgba(255,217,89,.65)'; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff3a5'; ctx.font = '900 23px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', 0, -1);
    ctx.restore();
  }
  function drawBeams(now) {
    game.beams.forEach(function (beam) {
      var alpha = beam.life / beam.maxLife;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var grad = ctx.createLinearGradient(45, 0, beam.x, 0); grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(.3, 'rgba(255,229,103,' + (alpha * .65) + ')'); grad.addColorStop(1, 'rgba(255,255,255,' + alpha + ')');
      ctx.strokeStyle = grad; ctx.lineWidth = 18 * alpha; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(45, beam.y); ctx.lineTo(beam.x, beam.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + alpha + ')'; ctx.lineWidth = 5 * alpha; ctx.stroke();
      ctx.restore();
    });
  }
  function drawParticles() {
    game.particles.forEach(function (p) {
      var alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save(); ctx.globalAlpha = alpha;
      if (p.kind === 'text') {
        ctx.font = '900 ' + p.size + 'px "PingFang SC", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(25,54,74,.65)'; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
      } else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    });
  }
  function drawStorm(now) {
    var alpha = clamp(game.storm / 1.15, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var grad = ctx.createRadialGradient(480, 300, 20, 480, 300, 500); grad.addColorStop(0, 'rgba(255,246,170,' + alpha * .42 + ')'); grad.addColorStop(.55, 'rgba(133,112,235,' + alpha * .24 + ')'); grad.addColorStop(1, 'rgba(133,112,235,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 960, 560);
    for (var i = 0; i < 26; i++) {
      var a = i * Math.PI * 2 / 26 + now / 600, radius = 80 + (i % 4) * 65;
      ctx.fillStyle = i % 2 ? 'rgba(255,235,120,' + alpha * .8 + ')' : 'rgba(192,178,255,' + alpha * .8 + ')';
      ctx.beginPath(); ctx.arc(480 + Math.cos(a) * radius, 300 + Math.sin(a) * radius * .6, 5 + (i % 3) * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawPlacementPreview() {
    if (!game || !game.active || game.paused) return;
    if (game.tutorialTargetCell) {
      var target = game.tutorialTargetCell, pulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
      var tx = LAWN.x + target.col * LAWN.cw, ty = LAWN.y + target.row * LAWN.ch;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 224, 95, ' + (0.18 + pulse * 0.14) + ')';
      ctx.fillRect(tx + 5, ty + 5, LAWN.cw - 10, LAWN.ch - 10);
      ctx.strokeStyle = '#fff4a6'; ctx.lineWidth = 5 + pulse * 2; ctx.setLineDash([10, 7]);
      ctx.strokeRect(tx + 5, ty + 5, LAWN.cw - 10, LAWN.ch - 10);
      ctx.setLineDash([]); ctx.fillStyle = '#fff8c4'; ctx.font = '900 24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('＋', tx + LAWN.cw / 2, ty + LAWN.ch / 2);
      ctx.restore();
      return;
    }
    if (game.hoverCell < 0 || tutorialStep >= 0) return;
    var row = Math.floor(game.hoverCell / COLS), col = game.hoverCell % COLS;
    ctx.save(); ctx.strokeStyle = game.shovel ? '#ffb14e' : '#fff2a0'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.strokeRect(LAWN.x + col * LAWN.cw + 4, LAWN.y + row * LAWN.ch + 4, LAWN.cw - 8, LAWN.ch - 8); ctx.restore();
  }

  // ===== Canvas input =====
  function pointerPosition(event) {
    var rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width * 960, y: (event.clientY - rect.top) / rect.height * 560 };
  }
  function cellAtPoint(pos) {
    var col = Math.floor((pos.x - LAWN.x) / LAWN.cw), row = Math.floor((pos.y - LAWN.y) / LAWN.ch);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return -1;
    return row * COLS + col;
  }
  canvas.addEventListener('pointermove', function (event) {
    if (!game || !game.active) return;
    game.hoverCell = cellAtPoint(pointerPosition(event));
  });
  canvas.addEventListener('pointerleave', function () { if (game) game.hoverCell = -1; });
  canvas.addEventListener('pointerdown', function (event) {
    if (!game || !game.active || game.paused || game.over) return;
    var pos = pointerPosition(event);
    for (var i = game.suns.length - 1; i >= 0; i--) {
      var sun = game.suns[i], dx = pos.x - sun.x, dy = pos.y - sun.y;
      if (dx * dx + dy * dy < 43 * 43) { collectSun(sun); event.preventDefault(); return; }
    }
    var cell = cellAtPoint(pos); if (cell < 0) return;
    var col = cell % COLS, row = Math.floor(cell / COLS);
    var existing = game.plants.find(function (p) { return p.row === row && p.col === col; });
    if ((tutorialStep === 3 || tutorialStep === 4) && !game.selectedSeed) {
      toast('先点击小星老师指着的植物卡片，再点击闪烁的格子'); return;
    }
    if (game.shovel) {
      if (existing) {
        existing.hp = 0; burst(existing.x, existing.y, '#d5b57a', 10, 75); addFloat(existing.x, existing.y - 25, '已铲除', '#fff1c2', 16); tone(260, 0.08, 'sine', 0.03);
      } else toast('这里没有植物可以铲除');
      return;
    }
    if (!game.selectedSeed) { toast('请先选择一张植物卡片'); return; }
    var type = game.selectedSeed, def = PLANTS[type], cd = game.cooldowns[type] || 0;
    if (tutorialStep === 3 && (type !== 'sunflower' || row !== 2 || col !== 1)) { toast('这一步请把阳光花种在第 2 行闪烁的格子里'); return; }
    if (tutorialStep === 4 && (type !== 'pea' || row !== 2 || col !== 2)) { toast('这一步请把算术射手种在第 2 行闪烁的格子里'); return; }
    if (existing) { toast('这个格子里已经有植物了'); return; }
    if (cd > 0) { toast('这张植物卡还在冷却中'); return; }
    if (game.sun < def.cost) { toast('阳光不足，先答对题目或收集阳光'); tone(180, 0.1, 'triangle', 0.03); return; }
    var plant = { id: ++entityId, type: type, row: row, col: col, x: cellX(col), y: cellY(row), hp: def.hp, maxHp: def.hp, actionTimer: def.first, recoil: 0, pop: 0.35, hitFlash: 0, eatFlash: 0 };
    game.plants.push(plant); game.sun -= def.cost; game.cooldowns[type] = def.cooldown; game.score += 5;
    burst(plant.x, plant.y + 18, '#b9ef77', 8, 65); addFloat(plant.x, plant.y - 45, def.name + '就位', '#fff6bb', 17); sfxPlant();
    $('#canvasTip').style.opacity = '0'; updateHUD(); updateSeedBank();
    if (tutorialStep === 3) setTutorialStep(4);
    else if (tutorialStep === 4) setTutorialStep(5);
  });

  // ===== Pause / navigation / result =====
  function togglePause(force) {
    if (!game || !game.active || game.over) return;
    if (tutorialStep >= 0) { toast('先跟着引导完成基本操作，马上就可以开始战斗'); return; }
    game.paused = typeof force === 'boolean' ? force : !game.paused;
    $('#pauseOverlay').hidden = !game.paused; $('#pauseBtn').textContent = game.paused ? '▶' : 'Ⅱ';
  }
  $('#pauseBtn').addEventListener('click', function () { togglePause(); });
  $('#resumeBtn').addEventListener('click', function () { togglePause(false); });
  $('#battleSoundBtn').addEventListener('click', function () {
    soundOn = !soundOn; store.sound = soundOn; saveStore(); $('#battleSoundBtn').classList.toggle('muted', !soundOn);
    if (soundOn) { initAudio(); tone(520, 0.08, 'sine', 0.03); } toast(soundOn ? '音效已开启' : '音效已关闭');
  });
  function leaveBattle() {
    clearTimeout(questionTimer); clearTimeout(tipTimer); clearTimeout(tutorialTimer);
    clearTutorialMarks(); $('#tutorialGuide').hidden = true; tutorialStep = -1;
    if (game) game.active = false;
    $('#battleView').hidden = true; $('#lobbyView').hidden = false; $('#battleResult').hidden = true; $('#pauseOverlay').hidden = true;
    renderLobby(); window.scrollTo({ top: 0, behavior: 'auto' });
  }
  $('#backToLobbyBtn').addEventListener('click', leaveBattle);
  $('#resultLobbyBtn').addEventListener('click', leaveBattle);
  $('#resultAgainBtn').addEventListener('click', function () { if (game) startBattle(game.unit, game.stage); });

  function endBattle(win) {
    if (!game || game.over) return;
    game.over = true; game.active = false; clearTimeout(questionTimer);
    var accuracy = game.stats.answered ? Math.round(game.stats.correct / game.stats.answered * 100) : 0;
    var stars = win ? (game.houseHp >= 4 && accuracy >= 70 ? 3 : game.houseHp >= 3 || accuracy >= 60 ? 2 : 1) : 0;
    game.score += win ? 500 + game.houseHp * 60 : 0;
    var old = store.records[game.stage.id] || { bestScore: 0, bestStars: 0, clears: 0, bestCorrect: 0 };
    store.records[game.stage.id] = { bestScore: Math.max(old.bestScore || 0, game.score), bestStars: Math.max(old.bestStars || 0, stars), clears: (old.clears || 0) + (win ? 1 : 0), bestCorrect: Math.max(old.bestCorrect || 0, game.stats.correct) };
    saveStore();
    var panel = $('#resultPanel'); panel.classList.toggle('defeat', !win);
    $('#resultLabel').textContent = win ? 'VICTORY · 守卫成功' : 'GARDEN LOST · 防线失守';
    $('#resultTitle').textContent = win ? '花园守住了！' : '房子被错题怪突破了';
    $('#resultSubtitle').textContent = win ? '你用数学和植物击退了全部 5 波错题怪' : '别灰心，多答对几题、及时种下植物，再挑战一次！';
    $$('.result-stars span').forEach(function (s, i) { s.classList.toggle('on', i < stars); s.style.animationDelay = i * 0.12 + 's'; });
    $('#resultScore').textContent = game.score; $('#resultCorrect').textContent = game.stats.correct + ' / ' + game.stats.answered;
    $('#resultKills').textContent = game.kills; $('#resultStreak').textContent = game.stats.maxStreak;
    var tips = win ? (stars === 3 ? '满星防守！答题又准，布阵又好，数学就是最厉害的武器！' : '防守成功！保持答题手感，下一次可以争取三星评价。') : '试试先种阳光花攒阳光，再在怪物多的那一行补上算术射手。';
    $('#resultTip').innerHTML = '<span>' + (win ? '🥳' : '🌱') + '</span><p>' + tips + '</p>';
    $('#resultConfetti').innerHTML = win && stars >= 2 ? Array.from({ length: 30 }, function (_, i) { return '<i style="left:' + (i * 37) % 100 + '%;--c:' + ['#ffc94f', '#ff8b61', '#57bfa0', '#4b9fe0', '#8a78e6'][i % 5] + ';--d:' + (2.2 + i % 5 * 0.35) + 's;--delay:' + (i % 7 * 0.12) + 's"></i>'; }).join('') : '';
    $('#battleResult').hidden = false;
    if (win) { tone(523, 0.16, 'sine', 0.05); tone(659, 0.16, 'sine', 0.05, 0.12); tone(784, 0.18, 'sine', 0.05, 0.24); tone(1047, 0.32, 'sine', 0.055, 0.36); }
    else sfxWrong();
  }

  // ===== Main loop =====
  function frame(now) {
    var dt = Math.min(0.05, (now - rafLast) / 1000); rafLast = now;
    if (game && game.active && !game.paused && !game.over) updateGame(dt);
    if (!$('#battleView').hidden) renderScene(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Debug/QA hooks are harmless and only expose read-only state plus controlled test helpers.
  window.__mathDefense = {
    get state() { return game; },
    get question() { return currentQuestion; },
    get units() { return units; },
    start: function (unitId, stageId) { selectedUnitId = unitId; selectedStageId = stageId || units.find(function (u) { return u.id === unitId; }).stages[0].id; updateLaunchPanel(); launchSelectedBattle(); },
    collectAllSuns: function () { if (game) game.suns.forEach(collectSun); },
    spawnSun: function (x, y, value) { if (game) game.suns.push({ x: x || 500, y: y || 300, startY: y || 300, targetY: y || 300, value: value || 25, age: 0, floating: true, speed: 0 }); },
    damageAll: function (amount) { if (game) game.enemies.slice().forEach(function (e) { damageEnemy(e, amount || 999, 'storm'); }); },
    nextQuestion: function () { if (game && game.active && !game.over) newMathQuestion(); },
    generateProbe: function (mode, count) {
      var unit = units.find(function (u) { return u.id === selectedUnitId; }) || units[0];
      var stage = unit.stages.find(function (s) { return s.id === selectedStageId; }) || unit.stages[0];
      var seen = new Set();
      return Array.from({ length: count || 8 }, function () { return generateGameQuestion(stage, mode, seen); });
    },
    advance: function (seconds) {
      if (!game || !game.active || game.over) return;
      var steps = Math.max(1, Math.round((seconds || 0.1) / 0.05));
      for (var i = 0; i < steps && game && game.active && !game.over; i++) updateGame(0.05);
      if (game) { updateHUD(); updateSeedBank(); renderScene(performance.now()); }
    },
  };
  window.MathDefenseAPI = {
    getSelection: function () {
      var unit = units.find(function (u) { return u.id === selectedUnitId; }) || units[0];
      var stage = unit.stages.find(function (s) { return s.id === selectedStageId; }) || unit.stages[0];
      return { unit: unit, stage: stage };
    },
    getScopeLabel: function (unit) {
      var meta = GRADE_META[store.grade] || GRADE_META[2];
      var book = TEXTBOOKS.find(function (b) { return b.id === store.textbook; }) || TEXTBOOKS[0];
      return meta.label + (store.semester === 1 ? '上册' : '下册') + ' · ' + getUnitLabel(unit) + ' · ' + unit.title + ' · ' + book.label;
    },
    createQuestion: function (stage, mode, seen) {
      var question = generateGameQuestion(stage, mode || 'defense', seen);
      var options = makeOptions(question);
      return {
        question: question, options: options, correctIndex: options.indexOf(String(question.answer)), visual: question.visual || null,
        prompt: question.prompt, answer: String(question.answer), explanation: question.explanation,
        skill: (stage.skills && stage.skills[0]) || stage.title,
      };
    },
    goLobby: function () {
      clearTimeout(questionTimer); clearTimeout(tipTimer); clearTimeout(tutorialTimer);
      if (game) game.active = false;
      $('#battleView').hidden = true; $$('.arcade-view').forEach(function (view) { view.hidden = true; });
      $('#lobbyView').hidden = false; $('#lobbyView').scrollIntoView({ block: 'start' });
      renderLobby(); window.scrollTo({ top: 0, behavior: 'auto' });
    },
  };

  setMathTab('practice'); renderLobby(); updateHUD();
})();
