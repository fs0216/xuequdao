(function () {
  'use strict';

  const G = {};
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const unique = (arr) => [...new Set(arr.map(String))];
  const fmt = (n) => {
    if (Number.isInteger(Number(n))) return String(Number(n));
    return String(Number(Number(n).toFixed(4)));
  };
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
  const fraction = (n, d) => {
    const g = gcd(n, d);
    const nn = n / g;
    const dd = d / g;
    return dd === 1 ? String(nn) : `${nn}/${dd}`;
  };
  const fracValue = (text) => {
    const [a, b] = String(text).split('/').map(Number);
    return b ? a / b : a;
  };
  const pi = 3.14;

  function numberDistractors(answer, offsets = [1, -1, 2, -2, 3, -3, 10, -10]) {
    const n = Number(answer);
    if (!Number.isFinite(n)) return [];
    const out = [];
    for (const d of offsets) {
      const v = n + d;
      if (v !== n && v >= 0 && !out.includes(fmt(v))) out.push(fmt(v));
    }
    let guard = 0;
    while (out.length < 3 && guard < 20) {
      guard += 1;
      const v = Math.max(0, n + rand(-9, 12));
      if (v !== n && !out.includes(fmt(v))) out.push(fmt(v));
    }
    return out.slice(0, 3);
  }

  function choice(prompt, answer, distractors, explanation, visual, extra = {}) {
    const ans = String(answer);
    const basePool = unique([
      ...distractors.map(String).filter((v) => v !== ans),
      ...numberDistractors(ans, [1, -1, 2, -2, 3, 4, 5, -3, 10, 20, 100]),
    ]);
    const generic = basePool.length < 3 ? ['无法确定', '以上都不对', '都有可能'] : [];
    const picked = shuffle(basePool.filter((v) => v !== ans)).slice(0, 3);
    for (const d of shuffle(generic)) {
      if (picked.length === 3) break;
      if (d !== ans && !picked.includes(d)) picked.push(d);
    }
    let genericIndex = 0;
    while (picked.length < 3) {
      const v = generic[genericIndex % generic.length]; genericIndex += 1;
      if (v !== ans && !picked.includes(v)) picked.push(v);
    }
    return { prompt, kind: 'choice', options: shuffle([ans, ...picked]), answer: ans, explanation, visual: visual || null, ...extra };
  }

  function input(prompt, answer, explanation, visual, extra = {}) {
    const ans = String(answer);
    return { prompt, kind: 'input', answer: ans, accepted: [ans], explanation, visual: visual || null, ...extra };
  }

  function interactive(prompt, subtype, data, answer, explanation) {
    return { prompt, kind: 'interactive', subtype, data, answer: String(answer), accepted: [String(answer)], explanation, visual: null };
  }

  const objects = (item, count, label = '') => ({ type: 'objects', item, count, label });
  const objectsRow = (items, label = '') => ({ type: 'sequence', items, label, mode: 'objects' });
  const shapeVisual = (shape, dims = [], labels = []) => ({ type: 'shape', shape, dims, labels });
  const barsVisual = (labels, values, title = '') => ({ type: 'bars', labels, values, title });
  const fractionBar = (parts, filled, label = '') => ({ type: 'fractionBar', parts, filled, label });

  // 1. 数一数、比多少
  G.counting = function (cfg) {
    const kinds = [['🍎', '苹果'], ['⭐', '星星'], ['🐟', '小鱼'], ['🧁', '纸杯蛋糕'], ['🚗', '小汽车']];
    const mode = rand(0, 2);
    if (mode === 0) {
      const [item, name] = pick(kinds);
      const n = rand(4, cfg.max || 10);
      return choice(`数一数，图中一共有多少个${name}？`, n, numberDistractors(n, [1, -1, 2, -2]), `一个一个地数，共有 ${n} 个${name}。`, objects(item, n, name));
    }
    if (mode === 1) {
      const [aItem, aName] = pick(kinds);
      let [bItem, bName] = pick(kinds);
      while (bItem === aItem) [bItem, bName] = pick(kinds);
      const a = rand(5, 9);
      let b = rand(4, 9);
      while (b === a) b = rand(4, 9);
      const askMore = Math.random() < 0.5;
      const correct = askMore ? (a > b ? aName : bName) : (a < b ? aName : bName);
      return choice(`比一比，${askMore ? '数量多' : '数量少'}的是哪一种？`, correct, [aName, bName, '一样多'], `${aName}有 ${a} 个，${bName}有 ${b} 个，${a} ${a > b ? '>' : '<'} ${b}，所以${correct}${askMore ? '多' : '少'}。`, { type: 'twoGroups', aItem, bItem, aName, bName, a, b });
    }
    const start = rand(1, 5);
    const seq = [start, start + 1, start + 2, start + 3];
    return choice(`按顺序数一数：${seq.join('、')}、（　）。括号里应该填几？`, start + 4, numberDistractors(start + 4, [1, -1, 2, -2]), `每次增加 1，${start + 3} 后面是 ${start + 4}。`, { type: 'numberSequence', items: seq.map(String), missing: true });
  };

  // 2. 位置
  G.position = function () {
    const animals = [['🐰', '小兔'], ['🐼', '熊猫'], ['🐯', '老虎'], ['🐸', '青蛙'], ['🐵', '小猴']];
    const row = shuffle(animals).slice(0, 5);
    const mode = rand(0, 2);
    if (mode === 0) {
      const k = rand(0, 4);
      return choice(`从左边数，${row[k][1]}排第几？`, k + 1, numberDistractors(k + 1, [1, -1, 2, -2]), `从左边开始数：第 1 个是${row[0][1]}，依次数下去，${row[k][1]}排第 ${k + 1}。`, objectsRow(row.map((x) => x[0])));
    }
    if (mode === 1) {
      const k = rand(0, 4);
      return choice(`从右边数，${row[k][1]}排第几？`, 5 - k, numberDistractors(5 - k, [1, -1, 2, -2]), `从右边数时，最右边是第 1 个，${row[k][1]}排第 ${5 - k}。`, objectsRow(row.map((x) => x[0])));
    }
    const k = rand(0, 3);
    const options = shuffle([row[k][1], row[k + 1][1], ...animals.map((x) => x[1]).filter((n) => n !== row[k][1] && n !== row[k + 1][1])]);
    return choice(`图中，${row[k + 1][1]}的左边是谁？`, row[k][1], options.slice(0, 3), `面向图片看，左边是左侧。${row[k + 1][1]}左边紧挨着的是${row[k][1]}。`, objectsRow(row.map((x) => x[0])));
  };

  // 3. 加减法
  G.addsub = function (cfg = {}) {
    const max = cfg.max || 10;
    let op = cfg.operations ? pick(cfg.operations) : pick(['add', 'sub']);
    let a, b, ans;
    if (op === 'add') {
      if (cfg.carry) {
        a = rand(2, 9);
        b = rand(10 - a, 9);
      } else if (cfg.noCarry && max >= 20) {
        do { a = rand(1, Math.floor(max / 10)) * 10; b = rand(1, Math.min(9, (max - a) / 10)) * 10; if (Math.random() < 0.3) { a = rand(10, max - 10); b = rand(1, 9); } } while (a + b > max || (a % 10 + b % 10 >= 10));
      } else {
        a = rand(max > 90 ? 10 : 1, max - 1); b = rand(1, Math.min(max - a, max > 20 ? Math.max(9, Math.floor(max * 0.4)) : max - a));
      }
      ans = a + b;
    } else {
      if (cfg.borrow) {
        do { a = rand(Math.max(11, max - 9), max); b = rand(2, 9); } while (a % 10 >= b || a - b < 0);
      } else if (cfg.noCarry && max >= 20) {
        do { a = rand(2, Math.floor(max / 10)) * 10 + rand(0, 8); b = rand(1, Math.min(9, a % 10 || 1)); } while (b > a || a % 10 < b % 10 || a > max);
      } else {
        a = rand(Math.max(2, Math.floor(max * 0.35)), max); b = rand(1, Math.min(a, max > 20 ? Math.max(9, Math.floor(max * 0.35)) : a));
      }
      ans = a - b;
    }
    const symbol = op === 'add' ? '+' : '−';
    const names = [['小猴', '桃子', '🍑'], ['小兔', '胡萝卜', '🥕'], ['小熊', '蜂蜜', '🍯'], ['小狐狸', '枫叶', '🍁']];
    const [who, thing, icon] = pick(names);
    const word = cfg.word === true || (cfg.word !== false && (max <= 20 || Math.random() < 0.3) && (op === 'add' || a <= 20));
    const prompt = word
      ? op === 'add' ? `${who}先摘了 ${a} 个${thing}，又摘了 ${b} 个。一共有多少个${thing}？` : `${who}有 ${a} 个${thing}，送出去 ${b} 个，还剩多少个？`
      : `算一算：${a} ${symbol} ${b} = （　）`;
    const explanation = op === 'add'
      ? (cfg.carry ? `可以用“凑十法”：把 ${a} 分成 ${10 - b} 和 ${a - (10 - b)}，先算 ${10 - b} + ${b} = 10，再算 10 + ${a - (10 - b)} = ${ans}。` : `把 ${a} 和 ${b} 合起来，得到 ${ans}。`)
      : (cfg.borrow ? `个位不够减，从十位退 1 当 10，再计算，结果是 ${ans}。` : `从 ${a} 里去掉 ${b}，还剩下 ${ans}。`);
    const visual = max <= 10 ? objects(icon, a, op === 'add' ? `${who}的${thing}` : `${who}原来的${thing}`) : null;
    return input(prompt, ans, explanation, visual, { display: word ? '' : `${a} ${symbol} ${b} = ?` });
  };

  // 4. 图形
  G.shapes = function (cfg = {}) {
    const level = cfg.level || 1;
    if (level === 1) {
      const solids = [
        ['球', '圆圆的，从任何方向看都是圆', 'sphere'], ['正方体', '6 个面都是完全相同的正方形', 'cube'],
        ['长方体', '相对的面完全相同，通常有 6 个长方形面', 'cuboid'], ['圆柱', '上下两个面是相等的圆，侧面是曲面', 'cylinder'],
      ];
      const [name, clue, shape] = pick(solids);
      const others = solids.filter((s) => s[0] !== name).map((s) => s[0]).slice(0, 3);
      return choice(`猜一猜：${clue}。这是什么立体图形？`, name, others, `这个特征是${name}的典型特点。`, shapeVisual(shape));
    }
    const planes = [['三角形', 3, 'triangle'], ['正方形', 4, 'square'], ['长方形', 4, 'rectangle'], ['五边形', 5, 'pentagon'], ['圆', 0, 'circle']];
    const [name, sides, shape] = pick(planes);
    if (sides === 0) return choice('哪一个平面图形没有角，边线是弯弯的曲线？', '圆', ['三角形', '正方形', '长方形'], '圆由一条曲线围成，没有顶点和角。', shapeVisual('circle'));
    if (Math.random() < 0.5) return choice(`图中是什么平面图形？`, name, planes.filter((p) => p[0] !== name).map((p) => p[0]).slice(0, 3), `${name}有 ${sides} 条边。`, shapeVisual(shape));
    return choice(`一个${name}有几条边？`, sides, numberDistractors(sides, [1, -1, 2, -2]), `${name}有 ${sides} 条边，也有 ${sides} 个角。`, shapeVisual(shape));
  };

  // 5. 数的认识
  G.place = function (cfg = {}) {
    const max = cfg.max || 100;
    if (max <= 20) {
      const n = rand(11, max);
      const tens = Math.floor(n / 10), ones = n % 10;
      if (Math.random() < 0.5) return choice(`${n} 是由（　）个十和（　）个一组成的。`, `${tens}个十和${ones}个一`, [`${ones}个十和${tens}个一`, `${tens + 1}个十和${ones}个一`, `${tens}个十和${ones + 1}个一`], `${n} 的十位是 ${tens}，表示 ${tens} 个十；个位是 ${ones}，表示 ${ones} 个一。`, { type: 'place', tens, ones });
      const askPrevious = Math.random() < 0.5;
      return choice(`${askPrevious ? n + 1 : n - 1} 的相邻数中，${askPrevious ? '前一个数' : '后一个数'}是多少？`, n, numberDistractors(n, [1, -1, 2, -2]), `按顺序数，${n - 1}、${n}、${n + 1} 是相邻的三个数。`);
    }
    if (max <= 100) {
      const n = rand(21, 99);
      const tens = Math.floor(n / 10), ones = n % 10;
      const mode = rand(0, 2);
      if (mode === 0) return choice(`${tens} 个十和 ${ones} 个一合起来是多少？`, n, numberDistractors(n, [1, -1, 10, -10]), `${tens} 个十是 ${tens * 10}，再加 ${ones}，就是 ${n}。`);
      if (mode === 1) return choice(`比 ${n} 多 10 的数是多少？`, n + 10, [n + 1, n - 10, n + 20, n - 1], `多 10 就是十位加 1，${n} + 10 = ${n + 10}。`);
      return choice(`一个两位数，十位是 ${tens}，个位是 ${ones}，这个数是（　）。`, n, [`${ones}${tens}`, n + 10, Math.max(10, n - 10)], `十位上的数写在左边，个位上的数写在右边，所以是 ${n}。`, { type: 'place', tens, ones });
    }
    if (max <= 10000) {
      const n = rand(1001, 9999);
      const th = Math.floor(n / 1000), h = Math.floor(n / 100) % 10, te = Math.floor(n / 10) % 10, o = n % 10;
      const mode = rand(0, 2);
      if (mode === 0) return choice(`${th} 个千、${h} 个百、${te} 个十和 ${o} 个一组成的数是多少？`, n, numberDistractors(n, [100, -100, 1000, -1000, 10, -10]), `按千、百、十、个位写数，得到 ${n}。`);
      if (mode === 1) return choice(`${n} 中最高的数位是什么位？`, '千位', ['百位', '十位', '万位'], `${n} 是四位数，最高位是千位。`, { type: 'place4', digits: [th, h, te, o] });
      return choice(`与 ${n} 最接近的整百数是多少？`, Math.round(n / 100) * 100, [Math.floor(n / 100) * 100 - 100, Math.ceil(n / 100) * 100 + 100, n + 100], `看十位上的 ${te}，${te >= 5 ? '向百位进 1' : '把十位和个位舍去'}，得到 ${Math.round(n / 100) * 100}。`);
    }
    return G.place({ max: 10000 });
  };

  // 6. 钟表
  G.clock = function (cfg = {}) {
    const minuteMode = cfg.mode === 'minute';
    let h = rand(1, 12), m = minuteMode ? pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]) : pick([0, 30]);
    const label = minuteMode ? `${h}时${m === 0 ? '整' : `${m}分`}` : (m === 0 ? `${h}时` : `${h}时半`);
    if (minuteMode && Math.random() < 0.36) {
      const add = pick([10, 15, 20, 25]);
      const total = h * 60 + m + add;
      const hh = Math.floor(total / 60) % 12 || 12, mm = total % 60;
      return choice(`钟面上现在是 ${h}时${m === 0 ? '整' : `${m}分`}，再过 ${add} 分钟是几时几分？`, `${hh}时${mm}分`, [`${hh}时${mm === 0 ? 10 : (mm + 5) % 60}分`, `${h}时${Math.min(55, m + add)}分`, `${hh + 1 > 12 ? 1 : hh + 1}时${mm}分`], `1 时 = 60 分。${h}时${m}分 + ${add}分 = ${hh}时${mm}分。`, { type: 'clock', h, m });
    }
    return choice(`钟面上的时刻是几时${minuteMode ? '几分' : ''}？`, label, minuteMode ? [`${h}时${(m + 5) % 60}分`, `${h === 12 ? 1 : h + 1}时${m}分`, `${h}时${Math.max(0, m - 5)}分`] : [m === 0 ? `${h}时半` : `${h}时`, `${h === 12 ? 1 : h + 1}时${m === 30 ? '半' : ''}`, `${h === 1 ? 12 : h - 1}时${m === 30 ? '半' : ''}`], `短针（时针）指向 ${h} 附近，长针（分针）指向 ${m === 0 ? 12 : 6}，所以是${label}。`, { type: 'clock', h, m });
  };

  // 7. 分类整理
  G.classify = function (cfg = {}) {
    if (cfg.interactive === 'sort') {
      const poolGroups = shuffle([
        { id: 'fruit', name: '水果筐', icon: '🧺', items: [['🍎', '苹果'], ['🍌', '香蕉'], ['🍇', '葡萄'], ['🍓', '草莓']] },
        { id: 'vehicle', name: '玩具车筐', icon: '🧰', items: [['🚗', '小汽车'], ['🚌', '公交车'], ['🚲', '自行车'], ['🚂', '小火车']] },
        { id: 'stationery', name: '文具盒', icon: '🎒', items: [['✏️', '铅笔'], ['📏', '尺子'], ['📕', '课本'], ['🖍️', '蜡笔']] },
      ]).slice(0, 2);
      const items = [];
      poolGroups.forEach((g, cat) => g.items.slice(0, 3).forEach(([emoji, name], i) => items.push({ id: `${cat}-${i}`, emoji, name, cat })));
      return interactive('把下面的物品放进正确的筐里：先点物品，再点对应的筐。', 'sort', {
        items: shuffle(items),
        bins: poolGroups.map((g, i) => ({ id: i, name: g.name, icon: g.icon })),
      }, '分类正确', `按物品的用途分类：${poolGroups.map((g, i) => `${g.name}里放${g.items.slice(0, 3).map((x) => x[1]).join('、')}`).join('；')}。分类时，同一类物品要有共同的特点。`);
    }
    if (cfg.mode === 'own') {
      const cases = [
        { prompt: '桌上有红、黄、蓝三种颜色的杯子，要分成两类，可以按什么标准分？', ans: '按颜色分', opts: ['按颜色分', '按轻重分', '按价格分'], explain: '杯子最明显、可以用来区分的特征是颜色，所以可以按颜色分类。' },
        { prompt: '篮子里有苹果、香蕉、梨和白菜、萝卜，要分成两类，最合适的标准是？', ans: '按水果和蔬菜分', opts: ['按水果和蔬菜分', '按大小分', '按摆放位置分'], explain: '苹果、香蕉、梨是水果；白菜、萝卜是蔬菜，可以按种类分成两类。' },
        { prompt: '一些纽扣可以按颜色分，也可以按形状分。这说明什么？', ans: '分类标准不同，结果可能不同', opts: ['分类标准不同，结果可能不同', '只能按一种标准分类', '分类结果一定相同'], explain: '同一组物品可以选择不同标准分类；标准不同，分类结果可能不一样。' },
      ];
      const c = pick(cases);
      return choice(c.prompt, c.ans, c.opts, c.explain);
    }
    const groups = [['🍎', '水果'], ['🥕', '蔬菜'], ['🚗', '交通工具'], ['✏️', '文具']];
    const active = shuffle(groups).slice(0, 3);
    const counts = shuffle([2, 3, 4, 5]).slice(0, 3);
    let items = [];
    active.forEach((g, i) => { for (let k = 0; k < counts[i]; k += 1) items.push(g[0]); });
    items = shuffle(items);
    const target = rand(0, 2);
    if (Math.random() < 0.55) return choice(`把物品分类后，${active[target][1]}一共有多少个？`, counts[target], numberDistractors(counts[target], [1, -1, 2, -2]), `${active[target][1]}用 ${active[target][0]} 表示，数一数共有 ${counts[target]} 个。`, objectsRow(items));
    const most = counts.indexOf(Math.max(...counts));
    return choice('哪一类物品的数量最多？', active[most][1], active.filter((_, i) => i !== most).map((g) => g[1]), `分别数一数：${active.map((g, i) => `${g[1]} ${counts[i]} 个`).join('，')}。${active[most][1]}最多。`, objectsRow(items));
  };

  // 8. 人民币
  G.money = function () {
    const mode = rand(0, 3);
    if (mode === 0) { const y = rand(1, 9), j = rand(1, 9); return input(`${y} 元 ${j} 角 = （　）角`, y * 10 + j, `1 元 = 10 角，${y} 元是 ${y * 10} 角，再加 ${j} 角，得到 ${y * 10 + j} 角。`, { type: 'money', yuan: y, jiao: j }); }
    if (mode === 1) { const total = rand(11, 35); const y = Math.floor(total / 10), j = total % 10; return choice(`${total} 角 = （　）`, `${y}元${j}角`, [`${j}元${y}角`, `${y}元${j + 1 > 9 ? 0 : j + 1}角`, `${y + 1}元${j}角`], `每 10 角是 1 元，${total} 角里面有 ${y} 个 10 角和 ${j} 角，即 ${y}元${j}角。`); }
    const price = rand(2, 8) + pick([0, 0.5]);
    const pay = price < 5 ? 10 : 20;
    const change = fmt(pay - price);
    return choice(`一本笔记本 ${price} 元，付给售货员 ${pay} 元，应找回多少元？`, change, [fmt(price + pay), fmt(Math.max(0, pay - price - 1)), fmt(pay - price + 1)], `找回的钱 = 付出的钱 − 商品价格，${pay} − ${price} = ${change}（元）。`);
  };

  // 9. 找规律
  G.pattern = function (cfg = {}) {
    const level = cfg.level || 1;
    if (Math.random() < 0.45) {
      const palette = ['🔺', '🔵', '🟡', '🟩', '⭐'];
      const shapes = shuffle(palette).slice(0, level === 1 ? 2 : 3);
      const repeat = level === 1 ? 3 : 2;
      const seq = [];
      for (let r = 0; r < repeat; r += 1) seq.push(...shapes);
      seq.push(shapes[0]);
      const ans = shapes[1];
      const visItems = [...seq, '❓'];
      const options = shuffle([...shapes.filter((x) => x !== ans), ...palette.filter((x) => !shapes.includes(x))]).slice(0, 3);
      return choice(`找规律，接下来应该放什么图形？`, ans, options.filter((x) => x !== ans), `图形按“${shapes.join('、')}”为一组重复出现，所以下一个是 ${ans}。`, { type: 'sequence', items: visItems, label: '找规律' });
    }
    const step = level === 1 ? pick([2, 5, 10]) : pick([3, 4, 6, 9]);
    const start = rand(1, level === 1 ? 8 : 15);
    const seq = [0, 1, 2, 3].map((i) => start + step * i);
    return choice(`找规律填数：${seq.join('，')}，（　）`, seq[3] + step, numberDistractors(seq[3] + step, [step, -step, 1, -1, 2, -2, step + 1]), `相邻两个数都相差 ${step}，${seq[3]} + ${step} = ${seq[3] + step}。`, { type: 'numberSequence', items: [...seq.map(String), '?'] });
  };

  // 10. 长度、质量、时间、面积单位
  G.units = function (cfg = {}) {
    const { kind = 'length', level = 1 } = cfg;
    if (kind === 'length' && cfg.focus) {
      const mode = rand(0, 2);
      if (cfg.focus === 'cm') {
        if (mode === 0) return choice('测量一支铅笔的长度，用哪个单位比较合适？', '厘米', ['米', '千米', '吨'], '铅笔大约长十几厘米，用“厘米”作单位比较合适。');
        if (mode === 1) { const n = rand(3, 9); return input(`一支铅笔的一端对准直尺的 0 刻度，另一端对着刻度 ${n}，这支铅笔长多少厘米？`, n, `从 0 刻度开始测量，另一端对着刻度 ${n}，长度就是 ${n} 厘米。`, { type: 'ruler', value: n }); }
        return input(`1 米 = （　）厘米`, 100, '1 米 = 100 厘米。');
      }
      if (cfg.focus === 'm') {
        if (mode === 0) return choice('测量教室的长度，用哪个单位比较合适？', '米', ['厘米', '毫米', '克'], '教室比较长，通常用“米”作单位。');
        const n = rand(2, 6);
        if (mode === 1) return input(`${n} 米 = （　）厘米`, n * 100, `1 米 = 100 厘米，${n} 米就是 ${n} × 100 = ${n * 100} 厘米。`);
        return choice(`${n} 米和 ${n * 100 - 20} 厘米相比，哪一个更长？`, `${n} 米`, [`${n * 100 - 20} 厘米`, '一样长', '无法比较'], `${n} 米 = ${n * 100} 厘米，${n * 100} > ${n * 100 - 20}，所以 ${n} 米更长。`);
      }
      if (cfg.focus === 'segment') {
        if (mode === 0) return choice('一条线段有几个端点？', 2, [1, 3, 0], '线段是直的，有两个端点，可以量出长度。', { type: 'segment', length: 6 });
        if (mode === 1) { const a = rand(3, 9); return input(`下面这条线段长多少厘米？`, a, '线段的一端对着直尺的 0 刻度，另一端对着几，长度就是几厘米。', { type: 'ruler', value: a }); }
        const a = rand(4, 9), d = rand(2, 5);
        return input(`一条线段长 ${a} 厘米，另一条线段比它长 ${d} 厘米。另一条线段长多少厘米？`, a + d, `求比一个数多几的数，用加法：${a} + ${d} = ${a + d} 厘米。`, { type: 'segmentCompare', a, d });
      }
      if (mode === 0) { const a = pick([1, 2]), cm = rand(15, 45); const total = a * 100; return input(`一条彩带长 ${a} 米，剪去 ${cm} 厘米，还剩多少厘米？`, total - cm, `${a} 米 = ${total} 厘米，再减去剪去的 ${cm} 厘米：${total} − ${cm} = ${total - cm} 厘米。`); }
      if (mode === 1) { const a = rand(20, 60), b = rand(15, 35); return input(`一根绳子长 ${a} 厘米，接上另一根长 ${b} 厘米的绳子，一共长多少厘米？`, a + b, `把两段长度合起来：${a} + ${b} = ${a + b} 厘米。`); }
      return choice('小明身高约 130（　），他的床长约 2（　）。', '厘米；米', ['米；厘米', '厘米；厘米', '米；米'], '身高用厘米作单位，大约是 130 厘米；床比较长，用米作单位，大约是 2 米。');
    }
    if (kind === 'body') {
      if (cfg.focus === 'recognize') {
        const cases = [
          ['两臂左右平伸，两手中指指尖之间的距离，大约是 1（　）。', '庹（tuǒ）', ['拃（zhǎ）', '步（bù）', '脚（jiǎo）'], '两臂平伸的长度叫“一庹”（tuǒ），也就是两手中指指尖之间的距离。'],
          ['张开手掌，大拇指和中指指尖之间的最大距离，大约是 1（　）。', '拃（zhǎ）', ['庹（tuǒ）', '步（bù）', '米（mǐ）'], '张开手掌，大拇指与中指指尖之间的长度是“一拃”（zhǎ）。'],
          ['步行时，两脚脚尖之间的距离，大约是 1（　）。', '步（bù）', ['拃（zhǎ）', '庹（tuǒ）', '厘米（lí mǐ）'], '正常走一步，两脚之间的距离叫“一步”（bù）。'],
          ['用一只脚的脚长来估测长度，这个身体尺叫“1（　）”。', '脚（jiǎo）', ['拃（zhǎ）', '庹（tuǒ）', '步（bù）'], '一只脚的长度可以看作“一脚”（jiǎo）。'],
        ];
        const [prompt, ans, opts, explain] = pick(cases);
        return choice(prompt, ans, opts, explain);
      }
      const cases = [
        ['课桌的高度大约是多少拃（zhǎ，张开手掌，大拇指尖到中指尖的距离）？', '4拃（zhǎ）', ['4米', '40拃（zhǎ）', '1拃（zhǎ）'], '一拃大约十几厘米，课桌高约 70 厘米，大约是 4 拃（zhǎ）。'],
        ['教室的长大约是多少步？', '12步', ['12厘米', '1步', '120步'], '一步大约 50 厘米，教室长约 6 米，大约是 12 步。'],
        ['数学书的长大约是多少拃（zhǎ，张开手掌，大拇指尖到中指尖的距离）？', '2拃（zhǎ）', ['2米', '20拃（zhǎ）', '1步'], '数学书长约 26 厘米，一拃大约十几厘米，所以约 2 拃（zhǎ）。'],
      ];
      const [prompt, ans, opts, explain] = pick(cases);
      return choice(prompt, ans, opts, explain, { type: 'bodyRuler' });
    }
    if (kind === 'length') {
      if (Math.random() < 0.35) {
        const cases = level === 1
          ? [['课桌的高度', '70厘米', ['70米', '70毫米', '7千米']], ['操场跑道一圈', '400米', ['400厘米', '4千米', '40毫米']], ['数学书封面的长', '26厘米', ['26米', '26千米', '26毫米']]]
          : [['从家到学校的距离', '2千米', ['2米', '2厘米', '2毫米']], ['一枚硬币的厚度', '2毫米', ['2厘米', '2分米', '2米']], ['公路旁两棵树之间的距离', '8米', ['8分米', '8千米', '8厘米']]];
        const [thing, ans, opts] = pick(cases);
        return choice(`在括号里填上合适的单位：${thing}约（　）。`, ans, opts, `结合生活经验，${thing}用${ans.split(/\d+/).filter(Boolean).pop()}作单位比较合适。`);
      }
      const pairs = level === 1 ? [[1, '米', 100, '厘米']] : [[1, '千米', 1000, '米'], [1, '分米', 10, '厘米'], [1, '厘米', 10, '毫米']];
      const [a, ua, mul, ub] = pick(pairs);
      const n = rand(2, 9);
      return input(`${n} ${ua} = （　）${ub}`, n * mul, `1 ${ua} = ${mul} ${ub}，所以 ${n} ${ua} 就是 ${n} 个 ${mul} ${ub}，等于 ${n * mul} ${ub}。`);
    }
    if (kind === 'mass') {
      if (Math.random() < 0.4) return choice('一个鸡蛋的质量大约是（　）。', '50克', ['50千克', '50吨', '5克'], '一个鸡蛋比较轻，大约重 50 克。');
      const n = rand(2, 9);
      return input(`${n} 千克 = （　）克`, n * 1000, '1 千克 = 1000 克，所以用千克数乘 1000。');
    }
    if (kind === 'time') {
      const mode = rand(0, 2);
      if (mode === 0) return input('3 时 = （　）分', 180, '1 时 = 60 分，3 × 60 = 180 分。');
      if (mode === 1) return input('2 分 15 秒 = （　）秒', 135, '2 分 = 120 秒，再加 15 秒，得到 135 秒。');
      const h1 = rand(7, 10), m1 = pick([0, 10, 20]), d = pick([20, 30, 40, 50]);
      let total = h1 * 60 + m1 + d; const h2 = Math.floor(total / 60), m2 = total % 60;
      return choice(`小明 ${h1}:${String(m1).padStart(2, '0')} 出发，走了 ${d} 分钟后到达。到达时间是（　）。`, `${h2}:${String(m2).padStart(2, '0')}`, [`${h1}:${String(m1 + d).padStart(2, '0')}`, `${h2}:${String((m2 + 10) % 60).padStart(2, '0')}`, `${h1 + 1}:${String(m2).padStart(2, '0')}`], `出发时刻加上经过时间：${h1}时${m1}分 + ${d}分 = ${h2}时${m2}分。`);
    }
    const n = rand(2, 9);
    if (Math.random() < 0.5) return input(`${n} 公顷 = （　）平方米`, n * 10000, '1 公顷 = 10000 平方米，所以用公顷数乘 10000。');
    return input(`${n} 平方千米 = （　）公顷`, n * 100, '1 平方千米 = 100 公顷，所以用平方千米数乘 100。');
  };

  // 11. 角
  G.angles = function (cfg = {}) {
    if (cfg.mode === 'measure') {
      const mode = rand(0, 2);
      if (mode === 0) { const a = rand(25, 75); return input(`一个角与 ${a}° 的角拼成直角，这个角是多少度？`, 90 - a, `直角是 90°，用 90° − ${a}° = ${90 - a}°。`, { type: 'angle', deg: 90 - a }); }
      if (mode === 1) { const a = rand(30, 80), b = rand(25, 70); return input(`三角形中两个内角分别是 ${a}° 和 ${b}°，第三个内角是多少度？`, 180 - a - b, `三角形内角和是 180°，180° − ${a}° − ${b}° = ${180 - a - b}°。`, { type: 'triangleAngles', a, b }); }
      const deg = pick([35, 50, 65, 120, 135, 150]); return choice(`${deg}° 的角是什么角？`, deg < 90 ? '锐角' : deg > 90 ? '钝角' : '直角', ['锐角', '直角', '钝角'].filter((x) => x !== (deg < 90 ? '锐角' : deg > 90 ? '钝角' : '直角')), `锐角小于 90°，直角等于 90°，钝角大于 90° 且小于 180°。`, { type: 'angle', deg });
    }
    const deg = pick([30, 45, 60, 90, 120, 135, 150]);
    const type = deg < 90 ? '锐角' : deg === 90 ? '直角' : '钝角';
    return choice(`图中的角是什么角？`, type, ['锐角', '直角', '钝角'].filter((x) => x !== type), `${deg}° ${deg < 90 ? '小于' : deg === 90 ? '等于' : '大于'} 90°，所以是${type}。`, { type: 'angle', deg });
  };

  // 12. 乘法
  G.multiply = function (cfg = {}) {
    if (cfg.concept && cfg.interactive === 'array') {
      const rows = rand(2, 5), cols = rand(2, 5);
      return interactive(`每行摆 ${cols} 个圆点，摆 ${rows} 行。请在方格中摆出 ${rows} × ${cols} 的阵列。`, 'array', {
        rows, cols, maxRows: rows + 1, maxCols: cols + 1,
      }, rows * cols, `每行 ${cols} 个，共 ${rows} 行，也就是 ${rows} 个 ${cols}。乘法算式是 ${rows} × ${cols} = ${rows * cols}，所以阵列中一共需要 ${rows * cols} 个圆点。`);
    }
    if (cfg.concept) {
      const a = rand(2, 6), b = rand(2, 5);
      if (Math.random() < 0.5) return choice(`把“${Array.from({ length: b }, () => a).join(' + ')}”写成乘法算式，正确的是哪一个？`, `${a} × ${b}`, [`${a} + ${b}`, `${a} × ${a}`, `${a + b} × ${b}`], `这里有 ${b} 个相同的加数 ${a}，用乘法表示就是 ${a} × ${b}。`);
      return input(`每盘有 ${a} 个苹果，有 ${b} 盘。求一共有多少个苹果，用乘法计算：${a} × ${b} = （　）`, a * b, `${b} 个 ${a} 相加，可以写成 ${a} × ${b} = ${a * b}。`, { type: 'array', rows: b, cols: a });
    }
    if (cfg.mode === 'multi' || cfg.mode === 'twoByTwo' || cfg.mode === 'threeByTwo') {
      let a, b, visual = null;
      if (cfg.mode === 'multi') { a = rand(100, 999); b = rand(2, 9); }
      else if (cfg.mode === 'twoByTwo') { a = rand(11, 49); b = rand(11, 39); }
      else { a = rand(105, 489); b = rand(12, 48); }
      const partial = String(b).split('').reverse().map((d, i) => `${a}×${d}${i ? '0'.repeat(i) : ''}`);
      return input(`用竖式计算：${a} × ${b} = （　）`, a * b, `${a} × ${b} 可以拆成 ${partial.join(' + ')}，合起来是 ${a * b}。`, { type: 'array', rows: Math.min(b, 12), cols: Math.min(a, 12), hidden: a > 12 || b > 12 });
    }
    const lo = cfg.min || 2, hi = Math.max(lo, cfg.max || 9);
    const fixedFactor = lo === hi ? lo : null;
    const a = fixedFactor || rand(lo, hi), b = fixedFactor ? rand(1, 9) : rand(lo, hi);
    if (cfg.word === true || (cfg.word !== false && Math.random() < 0.25)) {
      const sum = a + b;
      return choice(`每盒有 ${a} 支彩笔，${b} 盒一共有多少支？`, a * b, [a + b, a * b + a, Math.max(0, a * b - b)], `求 ${b} 个 ${a} 是多少，用乘法：${a} × ${b} = ${a * b}。`, { type: 'array', rows: b, cols: a });
    }
    return input(`算一算：${a} × ${b} = （　）`, a * b, `根据乘法口诀，${a} × ${b} = ${a * b}。`, { type: 'array', rows: b, cols: a });
  };

  // 12.1 乘加、乘减
  G.mulMix = function (cfg = {}) {
    const factors = cfg.factors || [2, 3, 4, 5, 6];
    const per = rand(Math.min(...factors), Math.max(...factors));
    const groups = rand(2, 5);
    const extra = rand(1, 4);
    const isAdd = Math.random() < 0.5;
    if (isAdd) {
      const ans = groups * per + extra;
      return input(`每个盒子装 ${per} 块积木，${groups} 个盒子装满了，外面还有 ${extra} 块。一共有多少块积木？`, ans, `先算 ${groups} 个 ${per} 是多少：${per} × ${groups} = ${per * groups}；再加上外面的 ${extra} 块，${per * groups} + ${extra} = ${ans}。`, { type: 'array', rows: groups, cols: per });
    }
    const total = groups * per;
    const ans = total - extra;
    return input(`${groups} 个盒子原本各有 ${per} 块积木，一共 ${total} 块。拿走 ${extra} 块后，还剩多少块？`, ans, `先算原来的总数：${per} × ${groups} = ${total}；再减去拿走的 ${extra} 块，${total} − ${extra} = ${ans}。`, { type: 'array', rows: groups, cols: per });
  };

  // 13. 观察物体
  G.spatial = function (cfg = {}) {
    const mode = cfg.mode || 'view1';
    if (mode === 'view1') {
      const rows = rand(2, 4), cols = rand(2, 4);
      return choice(`${rows} 行，每行摆 ${cols} 个小正方体，一共有多少个？`, rows * cols, [rows + cols, rows * cols + rows, Math.max(1, rows * cols - cols)], `每行 ${cols} 个，共 ${rows} 行，用乘法计算：${cols} × ${rows} = ${rows * cols}。`, { type: 'cubes', grid: [rows, cols] });
    }
    if (mode === 'view2') {
      const cols = rand(3, 5), second = rand(1, cols - 1);
      const total = cols + second;
      if (Math.random() < 0.5) return input(`下层摆 ${cols} 个小正方体，第二层摆 ${second} 个，一共有多少个？`, total, `把两层合起来：${cols} + ${second} = ${total} 个。`, { type: 'cubes', grid: [2, cols], second });
      return choice('从正面观察这组小正方体，能看到几列？', cols, numberDistractors(cols, [1, -1, 2, -2]), `最下层横着摆了 ${cols} 个，所以从正面能看到 ${cols} 列。`, { type: 'cubes', grid: [2, cols], second });
    }
    const n = pick([4, 5, 6, 7, 8]);
    const layer = pick([1, 2]);
    const ans = n + layer - 1;
    return choice(`一个立体图形从上面看有 ${n} 个正方形，从正面看有 ${layer} 层。它最少可能由多少个小正方体搭成？`, ans, [n * layer, n + layer + 2, Math.max(2, n - 1), n], `从上面看有 ${n} 个位置，每个位置至少放 1 个，共至少 ${n} 个；其中有 1 个位置叠到 ${layer} 层，仍只需要再加 ${layer - 1} 个，所以最低是 ${ans} 个。`, { type: 'cubes', grid: [layer, n] });
  };

  // 14. 搭配与排列组合
  G.arrange = function (cfg = {}) {
    const level = cfg.level || 1;
    const mode = rand(0, 2);
    if (mode === 0) {
      const n = level === 1 ? rand(3, 4) : rand(4, 5);
      const k = level === 1 ? 2 : 3;
      const result = Array.from({ length: k }, (_, i) => n - i).reduce((a, b) => a * b, 1);
      return input(`用 ${n} 个不同的数字组成没有重复数字的${k === 2 ? '两位数' : '三位数'}，一共能组成多少个？`, result, `第一位有 ${n} 种选择，第二位有 ${n - 1} 种，第三位有 ${n - 2} 种…… ${Array.from({ length: k }, (_, i) => n - i).join(' × ')} = ${result} 个。`);
    }
    if (mode === 1) {
      const tops = rand(3, 5), bottoms = rand(2, 4);
      return input(`有 ${tops} 件不同的上衣和 ${bottoms} 条不同的裤子，一件上衣配一条裤子，一共有多少种搭配？`, tops * bottoms, `每件上衣都能搭配 ${bottoms} 条裤子，共 ${tops} × ${bottoms} = ${tops * bottoms} 种。`);
    }
    const n = level === 1 ? 3 : 4;
    const r = n === 3 ? 3 : 2;
    const comb = [6, 6][n === 3 ? 0 : 1];
    return choice(n === 3 ? '3 名同学排成一排照相，一共有多少种不同的排法？' : '从 4 名同学中选 2 名参加比赛，一共有多少种选法？', comb, [3, 9, 12, 24, 8], n === 3 ? '第一个位置有 3 种选择，第二个位置有 2 种，第三个位置有 1 种：3 × 2 × 1 = 6 种。' : '用连线法，每名同学都能和其他 3 人搭配，但两人之间只算一次：4 × 3 ÷ 2 = 6 种。');
  };

  // 15. 数据统计
  G.data = function (cfg = {}) {
    const mode = cfg.mode || 'simple';
    if (mode === 'pictograph') {
      const labels = ['红花', '黄花', '蓝花', '紫花'], values = shuffle([3, 4, 5, 6, 7, 8]).slice(0, 4);
      const max = Math.max(...values), min = Math.min(...values), target = rand(0, 3);
      if (Math.random() < 0.5) return input(`象形图中，1 颗星表示 1 盆花。${labels.map((l, i) => `${l}有 ${values[i]} 盆`).join('，')}。四种花一共有多少盆？`, values.reduce((a, b) => a + b, 0), `把四种花的盆数相加：${values.join(' + ')} = ${values.reduce((a, b) => a + b, 0)} 盆。象形图能让我们一眼看出数量的多少。`, { type: 'pictograph', labels, values, icon: '⭐' });
      if (Math.random() < 0.5) return choice('从象形图中看，哪一种花最多？', labels[values.indexOf(max)], labels.filter((_, i) => values[i] !== max), `象形图中${labels[values.indexOf(max)]}的星星最多，有 ${max} 盆，所以数量最多。`, { type: 'pictograph', labels, values, icon: '⭐' });
      return input(`象形图中，1 颗星表示 1 盆花。数量最多的有 ${max} 盆，最少的有 ${min} 盆，相差多少盆？`, max - min, `最多的${labels[values.indexOf(max)]}有 ${max} 盆，最少的${labels[values.indexOf(min)]}有 ${min} 盆，相差 ${max} − ${min} = ${max - min} 盆。`, { type: 'pictograph', labels, values, icon: '⭐' });
    }
    if (mode === 'simple') {
      const labels = ['跳绳', '踢球', '画画', '阅读'];
      const values = [rand(4, 12), rand(4, 12), rand(4, 12), rand(4, 12)];
      const ans = values.reduce((a, b) => a + b, 0);
      return input(`二（1）班参加兴趣小组的人数如下：${labels.map((l, i) => `${l} ${values[i]} 人`).join('，')}。一共有多少人参加？`, ans, `把四组人数合起来：${values.join(' + ')} = ${ans} 人。`, barsVisual(labels, values, '兴趣小组人数'));
    }
    if (mode === 'double') {
      const a = [rand(6, 15), rand(6, 15)], b = [rand(6, 15), rand(6, 15)];
      const diff = Math.abs((a[0] + a[1]) - (b[0] + b[1]));
      return input(`一班男生 ${a[0]} 人、女生 ${a[1]} 人；二班男生 ${b[0]} 人、女生 ${b[1]} 人。两个班相差多少人？`, diff, `一班共 ${a[0] + a[1]} 人，二班共 ${b[0] + b[1]} 人，两个班相差 ${diff} 人。`, { type: 'table', headers: ['班级', '男生', '女生'], rows: [['一班', a[0], a[1]], ['二班', b[0], b[1]]] });
    }
    if (mode === 'bar' || mode === 'line' || mode === 'pie') {
      const labels = ['周一', '周二', '周三', '周四'];
      const values = [rand(3, 10), rand(3, 10), rand(3, 10), rand(3, 10)];
      if (mode === 'pie') {
        const p = [40, 25, 20, 15];
        const total = pick([200, 400, 800]);
        const idx = rand(0, 3);
        const ans = total * p[idx] / 100;
        return input(`图书角共有 ${total} 本书，扇形统计图显示：故事书 40%，科普书 25%，漫画书 20%，其他 15%。科普书有多少本？`, ans, `求一个数的百分之几是多少，用乘法：${total} × 25% = ${ans} 本。`, { type: 'pie', labels: ['故事书', '科普书', '漫画书', '其他'], values: p, title: '图书种类占比' });
      }
      const total = values.reduce((a, b) => a + b, 0);
      if (Math.random() < 0.5) return input(`${mode === 'line' ? '一周气温' : '图书借阅量'}记录为：${labels.map((l, i) => `${l} ${values[i]}${mode === 'line' ? '℃' : '本'}`).join('，')}。四天合计是多少？`, total, `把四天的数据相加：${values.join(' + ')} = ${total}。`, mode === 'line' ? { type: 'line', labels, values, title: '气温变化' } : barsVisual(labels, values, '四天借阅量'));
      const max = Math.max(...values), min = Math.min(...values);
      return choice('这组数据中，最大值与最小值相差多少？', max - min, numberDistractors(max - min, [1, -1, 2, -2]), `最大值是 ${max}，最小值是 ${min}，相差 ${max - min}。`, mode === 'line' ? { type: 'line', labels, values, title: '气温变化' } : barsVisual(labels, values, '四天借阅量'));
    }
    const nums = [rand(70, 90), rand(75, 95), rand(80, 98)];
    while (nums.reduce((a, b) => a + b, 0) % nums.length !== 0) nums[2] += 1;
    const actualSum = nums.reduce((a, b) => a + b, 0);
    const mean = actualSum / nums.length;
    return input(`三名同学数学测验成绩分别是 ${nums[0]} 分、${nums[1]} 分、${nums[2]} 分。平均成绩是多少分？`, mean, `平均数 = 总数量 ÷ 份数：(${nums.join(' + ')}) ÷ ${nums.length} = ${actualSum} ÷ ${nums.length} = ${mean} 分。`);
  };

  // 16. 除法
  G.divide = function (cfg = {}) {
    if (cfg.interactive === 'share') {
      const groups = rand(2, 5), per = rand(2, 6), total = groups * per, item = pick(['🍎', '🍪', '⭐', '🍊']);
      return interactive(`把 ${total} 个“${item}”平均分到 ${groups} 个盘子里。点击盘子，把物品一个一个分完。`, 'share', {
        total, groups, item,
      }, per, `把 ${total} 平均分成 ${groups} 份。可以一个一个地分，直到全部分完；每份分得同样多，都是 ${per} 个，所以 ${total} ÷ ${groups} = ${per}。`);
    }
    if (cfg.concept) {
      const mode = rand(0, 2), groups = rand(2, 5), per = rand(2, 6), total = groups * per;
      if (mode === 0) return input(`把 ${total} 个桃子平均分给 ${groups} 只小猴，每只小猴分到多少个？`, per, `把 ${total} 平均分成 ${groups} 份，用除法：${total} ÷ ${groups} = ${per} 个。`, objects('🍑', Math.min(total, 20), `平均分成 ${groups} 份`));
      if (mode === 1) return choice(`把 ${total} 个苹果每 ${per} 个装一袋，可以装几袋？`, groups, numberDistractors(groups, [1, -1, 2, -2]), `求 ${total} 里面有几个 ${per}，用除法：${total} ÷ ${per} = ${groups} 袋。`);
      return choice(`在算式 ${total} ÷ ${groups} = ${per} 中，${groups} 叫做什么？`, '除数', ['被除数', '商', '积'], '除法算式中，除号前面的数是被除数，除号后面的数是除数，结果是商。');
    }
    if (cfg.word) {
      const groups = rand(cfg.min || 2, cfg.max || 6), per = rand(2, 9), total = groups * per;
      if (Math.random() < 0.5) return input(`有 ${total} 个小朋友参加活动，平均分成 ${groups} 队，每队有多少人？`, per, `把 ${total} 平均分成 ${groups} 份，用除法：${total} ÷ ${groups} = ${per} 人。`);
      return input(`${total} 个气球，每 ${per} 个扎成一束，可以扎成多少束？`, groups, `求 ${total} 里面有几个 ${per}，用除法：${total} ÷ ${per} = ${groups} 束。`);
    }
    if (cfg.mode === 'multi') {
      let divisor = cfg.divisorMax <= 9 ? rand(2, cfg.divisorMax) : rand(11, cfg.divisorMax);
      let maxQ = Math.floor((cfg.dividendMax || 999) / divisor);
      let quotient = rand(Math.max(2, Math.floor(maxQ * 0.2)), Math.max(2, Math.floor(maxQ * 0.85)));
      const dividend = divisor * quotient;
      return input(`计算：${dividend} ÷ ${divisor} = （　）`, quotient, `从高位除起，想“${divisor} × ${quotient} = ${dividend}”，所以商是 ${quotient}。`);
    }
    const divisor = rand(cfg.min || 2, cfg.max || 9);
    const quotient = rand(2, 9);
    const dividend = divisor * quotient;
    return input(`${dividend} 个苹果平均分给 ${divisor} 个小朋友，每人分到多少个？`, quotient, `把 ${dividend} 平均分成 ${divisor} 份，用除法：${dividend} ÷ ${divisor} = ${quotient} 个。`, objects('🍎', Math.min(dividend, 20), `每份 ${quotient} 个`));
  };

  // 17. 图形的运动
  G.motion = function (cfg = {}) {
    const mode = cfg.mode || 'basic';
    if (mode === 'basic' || mode === 'advanced') {
      const cases = [['推拉抽屉', '平移'], ['旋转木马', '旋转'], ['电梯上下运动', '平移'], ['风车转动', '旋转'], ['蝴蝶左右对称的翅膀', '轴对称']];
      const [thing, ans] = pick(cases);
      return choice(`“${thing}”属于哪种图形运动？`, ans, ['平移', '旋转', '轴对称'].filter((x) => x !== ans), `${thing}沿着直线移动是平移，绕一个点转动是旋转，沿一条直线对折后重合是轴对称。`, { type: 'motion', icon: ans === '旋转' ? '🎠' : ans === '平移' ? '🛗' : '🦋' });
    }
    if (mode === 'rotation') {
      const deg = pick([30, 45, 60, 90, 120]);
      const dir = pick(['顺时针', '逆时针']);
      const ans = dir === '顺时针' ? 360 - deg : deg;
      return choice(`一个图形绕点 O ${dir}旋转 ${deg}°，相当于向相反方向旋转多少度？`, ans, [deg, 180 - deg, 360 - deg + 10], `一整圈是 360°，${dir}${deg}°与相反方向旋转 ${360 - deg}°结果相同。`, { type: 'rotation', deg, dir });
    }
    const n = pick([3, 4, 5, 6, 8]);
    return choice(`一个正 ${n} 边形有几条对称轴？`, n, numberDistractors(n, [1, -1, 2, -2]), `正 ${n} 边形有 ${n} 条对称轴。`, shapeVisual(n === 3 ? 'triangle' : n === 4 ? 'square' : n === 5 ? 'pentagon' : 'hexagon'));
  };

  // 18. 混合运算
  G.mixed = function (cfg = {}) {
    const level = cfg.level || 1;
    const mode = rand(0, level === 1 ? 2 : 3);
    let a, b, c, ans, expr, explain;
    if (level === 1) {
      if (mode === 0) { a = rand(15, 35); b = rand(5, 20); c = rand(3, Math.min(b + 5, 15)); ans = a + b - c; expr = `${a} + ${b} − ${c}`; explain = `同级运算从左往右算：${a} + ${b} = ${a + b}，再减 ${c}，等于 ${ans}。`; }
      else if (mode === 1) { b = rand(2, 5); c = rand(2, 6); a = rand(3, 10); ans = a + b * c; expr = `${a} + ${b} × ${c}`; explain = `先算乘法：${b} × ${c} = ${b * c}，再算加法：${a} + ${b * c} = ${ans}。`; }
      else { a = rand(2, 5); b = rand(2, 5); c = rand(2, 4); ans = (a + b) * c; expr = `(${a} + ${b}) × ${c}`; explain = `有小括号先算括号里的：${a} + ${b} = ${a + b}，再乘 ${c}，等于 ${ans}。`; }
    } else {
      if (mode === 0) { a = rand(20, 45); b = rand(2, 6); c = rand(3, 8); ans = a + b * c; expr = `${a} + ${b} × ${c}`; explain = `先乘除后加减，${b} × ${c} = ${b * c}，再加 ${a}，等于 ${ans}。`; }
      else if (mode === 1) { a = rand(2, 6); b = rand(2, 6); c = rand(2, 5); ans = (a + b) * c; expr = `(${a} + ${b}) × ${c}`; explain = `先算小括号：${a} + ${b} = ${a + b}，再算乘法：${a + b} × ${c} = ${ans}。`; }
      else if (mode === 2) { c = rand(2, 5); a = rand(3, 8); b = rand(2, 4); const d = a * c; ans = d - b * c; expr = `${d} − ${b} × ${c}`; explain = `先算乘法 ${b} × ${c} = ${b * c}，再算减法 ${d} − ${b * c} = ${ans}。`; }
      else { a = rand(12, 24); b = rand(2, 7); c = rand(2, 6); ans = (a + b) * c - rand(0, 0); expr = `(${a} + ${b}) × ${c}`; explain = `括号里先算：${a} + ${b} = ${a + b}；再乘 ${c} 得 ${ans}。`; }
    }
    return input(`先想运算顺序，再计算：${expr} = （　）`, ans, explain, null, { display: `${expr} = ?` });
  };

  // 19. 有余数的除法
  G.remainder = function (cfg = {}) {
    const divisor = rand(3, cfg.maxDivisor || 9);
    const quotient = rand(2, 9);
    const remainder = rand(1, divisor - 1);
    const dividend = divisor * quotient + remainder;
    if (Math.random() < 0.5) return input(`${dividend} ÷ ${divisor} = （　）……${remainder}，商是多少？`, quotient, `想 ${divisor} 乘几最接近 ${dividend} 又不超过它：${divisor} × ${quotient} = ${divisor * quotient}，余下 ${remainder}，所以商是 ${quotient}。`);
    return input(`${dividend} ÷ ${divisor} 的余数是多少？`, remainder, `${dividend} = ${divisor} × ${quotient} + ${remainder}，余数必须比除数小，所以余数是 ${remainder}。`);
  };

  // 20. 推理与集合
  G.logic = function (cfg = {}) {
    const level = cfg.level || 1;
    if (level === 1) {
      const people = shuffle(['小明', '小红', '小刚', '小丽']).slice(0, 3);
      const fruits = shuffle([['🍎', '苹果'], ['🍐', '梨'], ['🍌', '香蕉']]);
      return choice(`${people[0]}说：“我喜欢${fruits[0][1]}。” ${people[1]}说：“我不喜欢${fruits[1][1]}。” 三人喜欢的水果各不相同，那么${people[2]}喜欢什么水果？`, fruits[1][1], [fruits[0][1], fruits[2][1], '无法确定'], `${people[0]}喜欢${fruits[0][1]}，剩下${fruits[1][1]}和${fruits[2][1]}。${people[1]}不喜欢${fruits[1][1]}，只能喜欢${fruits[2][1]}；所以${people[2]}喜欢${fruits[1][1]}。`, { type: 'logicPeople', people, icons: ['👦', '👧', '🧒'] });
    }
    if (level === 2) {
      const both = rand(4, 8), mathOnly = rand(5, 10), scienceOnly = rand(4, 9);
      const total = both + mathOnly + scienceOnly;
      return input(`参加数学小组的有 ${both + mathOnly} 人，参加科学小组的有 ${both + scienceOnly} 人，两个小组都参加的有 ${both} 人。参加至少一个小组的一共有多少人？`, total, `用集合思想：两边人数相加时，重叠的 ${both} 人被算了两次，要减去一次。${both + mathOnly} + ${both + scienceOnly} − ${both} = ${total} 人。`, { type: 'venn', a: both + mathOnly - both, both, b: both + scienceOnly - both });
    }
    const mode = rand(0, 1);
    if (mode === 0) return input('用天平找次品，已知次品较轻。有 9 个零件，至少称几次一定能找出次品？', 2, '把 9 个零件平均分成 3 份，每份 3 个。第一次称确定次品在哪一份，第二次再从 3 个中找出较轻的 1 个，至少称 2 次。');
    return input('有 27 个外观相同的零件，其中 1 个较轻。用天平至少称几次一定能找出它？', 3, '每次把物品平均分成 3 份，称一次就能把范围缩小到原来的三分之一。27 → 9 → 3 → 1，至少称 3 次。');
  };

  // 21. 倍的认识
  G.times = function () {
    const base = rand(3, 9), k = rand(2, 5), total = base * k;
    if (Math.random() < 0.5) return input(`红花有 ${base} 朵，黄花的朵数是红花的 ${k} 倍。黄花有多少朵？`, total, `求一个数的几倍是多少，用乘法：${base} × ${k} = ${total} 朵。`, { type: 'array', rows: k, cols: base });
    return input(`黄花有 ${total} 朵，红花有 ${base} 朵。黄花的朵数是红花的几倍？`, k, `求一个数是另一个数的几倍，用除法：${total} ÷ ${base} = ${k} 倍。`);
  };

  // 22. 周长、面积、多边形、体积
  G.geometry = function (cfg = {}) {
    const mode = cfg.mode || 'perimeter';
    if (mode === 'perimeter') {
      const l = rand(4, 15), w = rand(3, Math.max(3, l - 1));
      return input(`一个长方形的长是 ${l} 厘米，宽是 ${w} 厘米，周长是多少厘米？`, 2 * (l + w), `长方形周长 =（长 + 宽）× 2 =（${l} + ${w}）× 2 = ${2 * (l + w)} 厘米。`, shapeVisual('rectangle', [l, w], ['长 ' + l + ' 厘米', '宽 ' + w + ' 厘米']));
    }
    if (mode === 'area') {
      const l = rand(4, 18), w = rand(3, 14);
      const square = Math.random() < 0.3;
      const side = square ? rand(4, 15) : 0;
      return input(square ? `一个正方形的边长是 ${side} 米，面积是多少平方米？` : `一个长方形长 ${l} 米、宽 ${w} 米，面积是多少平方米？`, square ? side * side : l * w, square ? `正方形面积 = 边长 × 边长 = ${side} × ${side} = ${side * side} 平方米。` : `长方形面积 = 长 × 宽 = ${l} × ${w} = ${l * w} 平方米。`, square ? shapeVisual('square', [side], ['边长 ' + side + ' 米']) : shapeVisual('rectangle', [l, w], ['长 ' + l + ' 米', '宽 ' + w + ' 米']));
    }
    if (mode === 'quad') {
      const qs = [['平行四边形的两组对边分别平行且相等', '平行四边形'], ['只有一组对边平行的四边形', '梯形'], ['四条边都相等，四个角都是直角', '正方形'], ['两组对边分别平行，四个角都是直角', '长方形']];
      const [clue, ans] = pick(qs);
      return choice(`“${clue}”描述的是什么图形？`, ans, ['平行四边形', '梯形', '正方形', '长方形'].filter((x) => x !== ans).slice(0, 3), `抓住对边和角的特征，可以判断这是${ans}。`, shapeVisual(ans === '梯形' ? 'trapezoid' : ans === '正方形' ? 'square' : ans === '长方形' ? 'rectangle' : 'parallelogram'));
    }
    if (mode === 'triangle') {
      const angles = pick([[60, 60], [50, 60], [70, 55], [90, 35], [120, 30], [100, 45]]);
      const third = 180 - angles[0] - angles[1];
      return input(`一个三角形中，两个内角分别是 ${angles[0]}° 和 ${angles[1]}°，第三个内角是多少度？`, third, `三角形内角和是 180°，所以第三个角 = 180° − ${angles[0]}° − ${angles[1]}° = ${third}°。`, { type: 'triangleAngles', a: angles[0], b: angles[1] });
    }
    if (mode === 'polygon') {
      const type = pick(['parallelogram', 'triangle', 'trapezoid']);
      if (type === 'parallelogram') { const b = rand(4, 12), h = rand(3, 9); return input(`一个平行四边形的底是 ${b} 厘米，高是 ${h} 厘米，面积是多少平方厘米？`, b * h, `平行四边形面积 = 底 × 高 = ${b} × ${h} = ${b * h} 平方厘米。`, shapeVisual('parallelogram', [b, h], [`底 ${b} 厘米`, `高 ${h} 厘米`])); }
      if (type === 'triangle') { const b = rand(4, 12) * 2, h = rand(3, 10); return input(`一个三角形的底是 ${b} 厘米，高是 ${h} 厘米，面积是多少平方厘米？`, b * h / 2, `三角形面积 = 底 × 高 ÷ 2 = ${b} × ${h} ÷ 2 = ${b * h / 2} 平方厘米。`, shapeVisual('triangle', [b, h], [`底 ${b} 厘米`, `高 ${h} 厘米`])); }
      const a = rand(3, 8), b = rand(a + 2, 13), h = pick([2, 4, 6, 8, 10]);
      const ans = (a + b) * h / 2;
      return input(`一个梯形的上底是 ${a} 厘米，下底是 ${b} 厘米，高是 ${h} 厘米，面积是多少平方厘米？`, ans, `梯形面积 =（上底 + 下底）× 高 ÷ 2 =（${a} + ${b}）× ${h} ÷ 2 = ${ans} 平方厘米。`, shapeVisual('trapezoid', [a, b, h], [`上底 ${a}`, `下底 ${b}`, `高 ${h}`]));
    }
    const type = pick(['cuboid', 'cube']);
    if (type === 'cube') { const a = rand(2, 8), askVolume = Math.random() < 0.55; return input(`一个正方体的棱长是 ${a} 厘米，它的${askVolume ? '体积' : '表面积'}是多少${askVolume ? '立方厘米' : '平方厘米'}？`, askVolume ? a ** 3 : 6 * a * a, askVolume ? `正方体体积 = 棱长³ = ${a} × ${a} × ${a} = ${a ** 3} 立方厘米。` : `正方体表面积 = 棱长 × 棱长 × 6 = ${a} × ${a} × 6 = ${6 * a * a} 平方厘米。`, shapeVisual('cube', [a], [`棱长 ${a} 厘米`])); }
    const l = rand(3, 9), w = rand(2, 7), h = rand(2, 8), askVolume = Math.random() < 0.55;
    return input(`一个长方体长 ${l} 厘米、宽 ${w} 厘米、高 ${h} 厘米，它的${askVolume ? '体积' : '表面积'}是多少${askVolume ? '立方厘米' : '平方厘米'}？`, askVolume ? l * w * h : 2 * (l * w + l * h + w * h), askVolume ? `长方体体积 = 长 × 宽 × 高 = ${l} × ${w} × ${h} = ${l * w * h} 立方厘米。` : `长方体表面积 =（长×宽 + 长×高 + 宽×高）× 2 = ${2 * (l * w + l * h + w * h)} 平方厘米。`, shapeVisual('cuboid', [l, w, h], [`长 ${l}`, `宽 ${w}`, `高 ${h}`]));
  };

  // 23. 分数
  G.fraction = function (cfg = {}) {
    const mode = cfg.mode || 'basic';
    if (mode === 'basic') {
      const d = pick([3, 4, 5, 6, 8]), n = rand(1, d - 1);
      if (Math.random() < 0.65) return choice(`把一个整体平均分成 ${d} 份，涂色部分有 ${n} 份。涂色部分占整个图形的几分之几？`, `${n}/${d}`, [`${d}/${n}`, `${n}/${d + 1}`, `${Math.max(1, d - n)}/${d}`], `平均分成 ${d} 份，分母是 ${d}；涂色 ${n} 份，分子是 ${n}，所以是 ${n}/${d}。`, fractionBar(d, n));
      let a, b, c, e;
      do { a = rand(1, 4); b = rand(a + 1, 6); c = rand(1, 4); e = rand(c + 1, 6); } while (a * e === c * b);
      const askBigger = Math.random() < 0.5;
      const ans = a / b > c / e ? `${a}/${b}` : `${c}/${e}`;
      return choice(`比较 ${a}/${b} 和 ${c}/${e}，${askBigger ? '较大的' : '较小的'}分数是哪一个？`, askBigger ? ans : (ans === `${a}/${b}` ? `${c}/${e}` : `${a}/${b}`), [`${a}/${b}`, `${c}/${e}`, `${a + c}/${b + e}`, '一样大'], `可以画图比较，或化成同分母分数再比较大小。`, { type: 'fractionCompare', a: [a, b], b: [c, e] });
    }
    if (mode === 'meaning') {
      const d = pick([2, 3, 4, 5, 6, 8, 10]), k = pick([2, 3, 4, 5]), n = rand(1, d - 1);
      if (Math.random() < 0.5) return choice(`与 ${n}/${d} 相等的分数是哪一个？`, `${n * k}/${d * k}`, [`${n + k}/${d + k}`, `${n * k}/${d}`, `${n}/${d * k}`], `分数的分子和分母同时乘相同的数（0 除外），分数大小不变：${n}/${d} = ${n * k}/${d * k}。`, { type: 'fractionCompare', a: [n, d], b: [n * k, d * k] });
      const mul = rand(2, 5), num = n * mul, den = d * mul, common = gcd(num, den);
      return choice(`把 ${num}/${den} 约成最简分数，结果是多少？`, fraction(num, den), [`${n + 1}/${d}`, `${n}/${d + 1}`, `${num}/${den}`], `${num} 和 ${den} 的最大公因数是 ${common}，分子分母同时除以 ${common}，得到 ${fraction(num, den)}。`);
    }
    const op = mode;
    if (op === 'addsub') {
      const same = Math.random() < 0.5;
      if (same) {
        const d = pick([5, 6, 7, 8, 9, 10]);
        if (Math.random() < 0.5) { const a = rand(1, d - 2), b = rand(1, d - a - 1); return choice(`计算：${a}/${d} + ${b}/${d} = （　）`, fraction(a + b, d), [`${a + b}/${d * 2}`, `${a * b}/${d}`, fraction(Math.max(1, a + b - 1), d)], `同分母分数相加，分母不变，分子相加：${a}/${d} + ${b}/${d} = ${a + b}/${d} = ${fraction(a + b, d)}。`); }
        const a = rand(3, d - 1), b = rand(1, a - 1);
        return choice(`计算：${a}/${d} − ${b}/${d} = （　）`, fraction(a - b, d), [`${a - b}/${d * 2}`, `${a - b}/${d + d}`, fraction(a - b + 1, d)], `同分母分数相减，分母不变，分子相减：${a}/${d} − ${b}/${d} = ${a - b}/${d} = ${fraction(a - b, d)}。`);
      }
      const pairs = [[[1, 2], [1, 3]], [[1, 2], [1, 4]], [[1, 3], [1, 6]], [[2, 3], [1, 6]], [[3, 4], [1, 8]]];
      const [x, y] = pick(pairs);
      const result = fraction(x[0] * y[1] + y[0] * x[1], x[1] * y[1]);
      return choice(`计算：${x[0]}/${x[1]} + ${y[0]}/${y[1]} = （　）`, result, [fraction(x[0] + y[0], x[1] + y[1]), fraction(x[0] * y[0], x[1] * y[1]), fraction(x[0] * y[1] + y[0] * x[1] + 1, x[1] * y[1])], `先通分，把分母化成 ${lcm(x[1], y[1])}，再相加，结果是 ${result}。`);
    }
    if (op === 'mult') {
      const a = rand(1, 5), b = rand(a + 1, 7), c = rand(1, 5), d = rand(c + 1, 7);
      const ans = fraction(a * c, b * d);
      return choice(`计算：${a}/${b} × ${c}/${d} = （　）`, ans, [fraction(a + c, b + d), fraction(a * d, b * c), fraction(Math.min(a * c + 1, b * d), b * d)], `分数乘分数，分子乘分子，分母乘分母：(${a}×${c})/(${b}×${d}) = ${a * c}/${b * d} = ${ans}。`);
    }
    const a = rand(1, 5), b = rand(a + 1, 7), c = rand(1, 5), d = rand(c + 2, 8);
    const ans = fraction(a * d, b * c);
    return choice(`计算：${a}/${b} ÷ ${c}/${d} = （　）`, ans, [fraction(a * c, b * d), fraction(b * c, a * d), fraction(a * d + 1, b * c)], `除以一个分数，等于乘它的倒数：${a}/${b} × ${d}/${c} = ${a * d}/${b * c} = ${ans}。`);
  };

  // 24. 位置与方向
  G.direction = function (cfg = {}) {
    if (cfg.interactive === 'route') {
      const size = 4, start = [3, 0];
      let target = [rand(0, 2), rand(2, 3)];
      const targetText = ['左上', '上中', '右上', '中左', '中心', '中右', '左下', '下中', '右下'][target[0] * 3 + (target[1] - 1)] || '右上方';
      return interactive(`小导游要从起点出发，走到${targetText}的星星处。请用方向按钮移动，走到星星上。`, 'route', { size, start, target }, '到达终点', `先根据“上北下南、左西右东”判断方向：向右是东，向左是西，向上是北，向下是南。沿着方格移动到第 ${target[0] + 1} 行、第 ${target[1] + 1} 列，就能到达星星。`);
    }
    const mode = cfg.mode || 'basic';
    if (mode === 'coordinate') {
      const col = rand(1, 8), row = rand(1, 8);
      return choice(`小军坐在第 ${col} 列、第 ${row} 行，用数对表示是（　）。`, `(${col}, ${row})`, [`(${row}, ${col})`, `(${col + 1}, ${row})`, `(${col}, ${row + 1})`], '数对中一般先写列数，再写行数，所以是 ' + `(${col}, ${row})` + '。', { type: 'grid', col, row });
    }
    if (mode === 'advanced') {
      const dir = pick(['东北', '东南', '西北', '西南']);
      const east = dir.includes('东'), north = dir.includes('北');
      return choice(`从 A 点出发，先向${east ? '东' : '西'}走 300 米，再向${north ? '北' : '南'}走 400 米到达 B 点。B 点在 A 点的什么方向？`, dir, ['东北', '东南', '西北', '西南'].filter((x) => x !== dir), `先向${east ? '右（东）' : '左（西）'}，再向${north ? '上（北）' : '下（南）'}，合起来就是${dir}方向。`, { type: 'compass', dir });
    }
    const directionNames = ['北', '东', '南', '西'];
    const turns = [];
    directionNames.forEach((dir, index) => {
      [['向右转', 1], ['向左转', 3], ['向后转', 2]].forEach((turn) => {
        const answerIndex = (index + turn[1]) % 4;
        turns.push(['面向' + dir + '方，' + turn[0] + '后面对哪个方向？', directionNames[answerIndex] + '方', directionNames.filter((_, i) => i !== answerIndex).map((name) => name + '方')]);
      });
    });
    turns.push(['早晨太阳升起的方向是哪个方向？', '东方', ['西方', '南方', '北方']], ['傍晚太阳落下的方向是哪个方向？', '西方', ['东方', '南方', '北方']]);
    const [q, ans, opts] = pick(turns);
    return choice(q, ans, opts, '地图上通常按“上北下南、左西右东”确定方向。', { type: 'compass', dir: ans });
  };

  // 25. 年月日
  G.calendar = function () {
    const mode = rand(0, 2);
    if (mode === 0) {
      const year = pick([2016, 2020, 2024, 2025, 2026, 2028, 1900, 2000]);
      const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      return choice(`${year} 年是平年还是闰年？`, leap ? '闰年' : '平年', [leap ? '平年' : '闰年', '无法判断', '每一年都一样'], `公历年份是 4 的倍数一般是闰年；整百年份必须是 400 的倍数。${year} 年是${leap ? '闰年' : '平年'}。`);
    }
    if (mode === 1) {
      const month = pick([1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      const days = [4, 6, 9, 11].includes(month) ? 30 : 31;
      return choice(`${month} 月有多少天？`, days, [30, 31, 28, 29].filter((x) => x !== days), `${month} 月是${days === 31 ? '大月，有 31 天' : '小月，有 30 天'}。`);
    }
    const h = rand(1, 11);
    return choice(`下午 ${h} 时用 24 时计时法表示是（　）。`, `${h + 12}:00`, [`${h}:00`, `${h + 10}:00`, `${h + 12 === 24 ? 0 : h + 12}:30`], `下午的时刻在 12 时计时法上加 12：${h} + 12 = ${h + 12}，所以是 ${h + 12}:00。`);
  };

  // 26. 小数
  G.decimal = function (cfg = {}) {
    const mode = cfg.mode || 'basic';
    if (mode === 'basic') {
      const yuan = rand(1, 9), jiao = rand(1, 9);
      return choice(`${yuan} 元 ${jiao} 角用小数表示是多少元？`, `${yuan}.${jiao}`, [`${jiao}.${yuan}`, `${yuan}.0${jiao}`, `${yuan + 1}.${jiao}`], `1 角 = 0.1 元，${jiao} 角是 0.${jiao} 元，合起来是 ${yuan}.${jiao} 元。`);
    }
    if (mode === 'meaning') {
      const n = rand(12, 986) / (Math.random() < 0.5 ? 10 : 100);
      const s = String(Number(n.toFixed(2)));
      const mode2 = rand(0, 2);
      if (mode2 === 0) { const factor = pick([10, 100, 1000]); return input(`${s} × ${factor} = （　）`, Number((Number(s) * factor).toFixed(4)), `一个数乘 ${factor}，小数点向右移动 ${String(factor).length - 1} 位，结果是 ${Number((Number(s) * factor).toFixed(4))}。`); }
      if (mode2 === 1) { const factor = pick([10, 100]); return input(`${s} ÷ ${factor} = （　）`, Number((Number(s) / factor).toFixed(5)), `一个数除以 ${factor}，小数点向左移动 ${String(factor).length - 1} 位，结果是 ${Number((Number(s) / factor).toFixed(5))}。`); }
      return input(`把 ${s} 精确到十分位，结果是多少？`, Number(Number(s).toFixed(1)), `看百分位上的数，按“四舍五入”取到十分位，得到 ${Number(Number(s).toFixed(1))}。`);
    }
    if (mode === 'addsub') {
      const a = rand(102, 899) / 100, b = rand(101, 799) / 100;
      const add = Math.random() < 0.5;
      const ans = Number(((add ? a + b : Math.max(a, b) - Math.min(a, b))).toFixed(2));
      const x = add ? a : Math.max(a, b), y = add ? b : Math.min(a, b);
      return input(`计算：${fmt(x)} ${add ? '+' : '−'} ${fmt(y)} = （　）`, ans, `小数加减法要把小数点对齐，也就是相同数位对齐，结果是 ${ans}。`);
    }
    if (mode === 'mult') {
      const a = rand(12, 98) / 10, b = pick([rand(2, 9), rand(2, 9) / 10]);
      const ans = Number((a * b).toFixed(2));
      return input(`计算：${fmt(a)} × ${fmt(b)} = （　）`, ans, `先按整数乘法计算 ${Math.round(a * 10)} × ${Math.round(b * 10)}，再根据两个因数一共有几位小数，从积的右边起数出相应位数点上小数点，结果是 ${ans}。`);
    }
    const divisor = rand(2, 9), q10 = rand(11, 48), dividend = Number((q10 * divisor / 10).toFixed(1)), quotient = Number((q10 / 10).toFixed(1));
    return input(`计算：${dividend} ÷ ${divisor} = （　）`, quotient, `先按整数除法计算，商的小数点要和被除数的小数点对齐，结果是 ${quotient}。`);
  };

  // 27. 大数的认识
  G.largeNumber = function () {
    const mode = rand(0, 3);
    if (mode === 0) {
      const tenThousands = rand(102, 987), n = tenThousands * 10000;
      return input(`把 ${n.toLocaleString('en-US')} 改写成用“万”作单位的数，是多少万？`, tenThousands, `去掉末尾的 4 个 0，在后面添上“万”字：${n.toLocaleString('en-US')} = ${tenThousands} 万。`);
    }
    if (mode === 1) {
      const digits = [rand(1, 9), rand(0, 9), rand(0, 9), rand(0, 9), rand(0, 9), rand(0, 9)];
      const pos = rand(1, 5), power = 5 - pos, names = ['十万位', '万位', '千位', '百位', '十位', '个位'];
      return choice(`在 ${digits.join('')} 中，${names[pos]}上的数字是几？`, digits[pos], numberDistractors(digits[pos], [1, -1, 2, -2]), `从右往左数，${names[pos]}在第 ${pos + 1} 位，数字是 ${digits[pos]}。`);
    }
    if (mode === 2) {
      const a = rand(1200, 9800) * 10000 + rand(0, 9999), b = a + pick([10000, 500000, 1000000]);
      return choice(`${a.toLocaleString('en-US')} 和 ${b.toLocaleString('en-US')} 哪一个更大？`, b.toLocaleString('en-US'), [a.toLocaleString('en-US'), '一样大', '无法比较'], `比较位数相同的数，从最高位开始逐位比较，${b.toLocaleString('en-US')} 更大。`);
    }
    const n = rand(12345, 98765), roundTo = pick([100, 1000, 10000]);
    return input(`把 ${n.toLocaleString('en-US')} 四舍五入到${roundTo === 100 ? '百' : roundTo === 1000 ? '千' : '万'}位，结果是多少？`, Math.round(n / roundTo) * roundTo, `看省略部分的最高位，按四舍五入法取近似数，结果是 ${Math.round(n / roundTo) * roundTo}。`);
  };

  // 28. 优化、鸡兔同笼
  G.optimization = function () {
    const wash = rand(1, 3), boil = rand(6, 10), cups = rand(2, 4), tea = 1;
    return input(`沏茶时需要：洗水壶 ${wash} 分钟，烧水 ${boil} 分钟，洗茶杯 ${cups} 分钟，拿茶叶 ${tea} 分钟。合理安排后，最少多少分钟能喝上茶？`, wash + boil, `先洗水壶用 ${wash} 分钟，再烧水用 ${boil} 分钟；烧水的同时可以洗茶杯和拿茶叶，不额外占时间。最少 ${wash} + ${boil} = ${wash + boil} 分钟。`);
  };

  G.chickenRabbit = function () {
    const rabbits = rand(3, 12), chickens = rand(4, 15);
    const heads = rabbits + chickens, legs = rabbits * 4 + chickens * 2;
    if (Math.random() < 0.65) return input(`笼子里有鸡和兔共 ${heads} 只，从下面数一共有 ${legs} 只脚。兔有多少只？`, rabbits, `假设全是鸡，有 ${heads * 2} 只脚，比实际少 ${legs - heads * 2} 只。每把一只鸡换成兔多 2 只脚，所以兔有 ${legs - heads * 2} ÷ 2 = ${rabbits} 只。`, { type: 'chickenRabbit', heads, legs });
    return input(`笼子里有鸡和兔共 ${heads} 只，从下面数一共有 ${legs} 只脚。鸡有多少只？`, chickens, `假设全是兔，有 ${heads * 4} 只脚，比实际多 ${heads * 4 - legs} 只。每把一只兔换成鸡少 2 只脚，所以鸡有 ${heads * 4 - legs} ÷ 2 = ${chickens} 只。`, { type: 'chickenRabbit', heads, legs });
  };

  // 29. 运算定律
  G.properties = function () {
    const mode = rand(0, 3);
    if (mode === 0) { const b = rand(17, 48), c = rand(22, 61), a = 100 - c; return input(`根据加法交换律和结合律填空：${a} + ${b} + ${c} = ${a} + ${c} + （　）`, b, `先算 ${a} + ${c} = 100，再加 ${b}，第一个空应填 ${b}。`); }
    if (mode === 1) { const a = pick([25, 125]), b = pick([4, 8]); const c = a === 25 ? 4 : 8; const d = rand(11, 39); return input(`用乘法交换律和结合律简算：${a} × ${d} × ${c} = （　）`, a * c * d, `${a} × ${c} = ${a * c}，再乘 ${d}，结果是 ${a * c * d}。`); }
    if (mode === 2) { const a = rand(23, 78), b = rand(15, 60); return choice(`在等式 ${a} + ${b} = ${b} + （　） 中，括号里应填什么？`, a, [b, a + b, a - 1], `加法交换律：两个数相加，交换加数的位置，和不变，所以填 ${a}。`); }
    const a = rand(2, 9), b = rand(3, 9), c = rand(2, 8);
    return choice(`${a} × (${b} + ${c}) 用乘法分配律可以写成（　）。`, `${a} × ${b} + ${a} × ${c}`, [`${a} × ${b} + ${c}`, `${a} + ${b} × ${c}`, `${a} × ${b} × ${c}`], `乘法分配律：a × (b + c) = a × b + a × c，所以填 ${a} × ${b} + ${a} × ${c}。`);
  };

  // 30. 可能性
  G.probability = function () {
    const mode = rand(0, 2);
    if (mode === 0) {
      const r = rand(3, 7); let b = rand(1, 6); while (b === r) b = rand(1, 6);
      const ans = r > b ? '红球' : '蓝球';
      return choice(`袋子里有 ${r} 个红球和 ${b} 个蓝球，任意摸一个（摸后放回），摸到哪种颜色球的可能性更大？`, ans, ['红球', '蓝球', '一样大', '不可能摸到'], `哪种球的数量多，摸到它的可能性就大。${r > b ? '红球' : '蓝球'}更多，所以可能性更大。`, { type: 'balls', red: r, blue: b });
    }
    if (mode === 1) return choice('从只装有 5 个红球的盒子里任意摸一个球，下面说法正确的是（　）。', '一定是红球', ['可能是白球', '不可能是红球', '摸到白球的可能性大'], '盒子里只有红球，所以摸出的一定是红球，这是确定事件。');
    const total = rand(5, 10), red = rand(2, total - 1);
    if (total === 5) return choice(`袋子里有 ${red} 个红球和 ${total - red} 个白球，任意摸一个，摸到红球的可能性是（　）。`, `${red}/${total}`, [`${total - red}/${total}`, `1/${total}`, `${red}/${total - 1}`], `一共有 ${total} 个球，红球有 ${red} 个，所以摸到红球的可能性是 ${red}/${total}。`, { type: 'balls', red, blue: total - red, white: true });
    return choice('抛一枚质地均匀的硬币，落地后（　）。', '正面和反面朝上的可能性相等', ['一定正面朝上', '一定反面朝上', '正面朝上的可能性更大'], '硬币只有正反两面且质地均匀，两种结果出现的可能性相等。');
  };

  // 31. 简易方程
  G.equation = function () {
    const x = rand(2, 12), a = rand(2, 7), b = rand(3, 20);
    const mode = rand(0, 2);
    if (mode === 0) return input(`解方程：x + ${b} = ${x + b}，x = （　）`, x, `方程两边同时减去 ${b}：x = ${x + b} − ${b} = ${x}。`);
    if (mode === 1) return input(`解方程：${a}x = ${a * x}，x = （　）`, x, `方程两边同时除以 ${a}：x = ${a * x} ÷ ${a} = ${x}。`);
    return input(`解方程：${a}x + ${b} = ${a * x + b}，x = （　）`, x, `先两边同时减去 ${b}，得到 ${a}x = ${a * x}；再同时除以 ${a}，x = ${x}。`);
  };

  // 32. 植树问题
  G.treeProblem = function () {
    const spacing = pick([4, 5, 8, 10]), intervals = rand(4, 12), length = spacing * intervals;
    const mode = rand(0, 2);
    if (mode === 0) return input(`在一条长 ${length} 米的小路一旁植树，每隔 ${spacing} 米栽一棵，两端都栽。一共要栽多少棵树？`, intervals + 1, `间隔数 = 全长 ÷ 间隔长度 = ${length} ÷ ${spacing} = ${intervals} 个。两端都栽时，棵数 = 间隔数 + 1 = ${intervals + 1} 棵。`);
    if (mode === 1) return input(`在一条长 ${length} 米的小路一旁植树，每隔 ${spacing} 米栽一棵，只栽一端。一共要栽多少棵树？`, intervals, `间隔数 = ${length} ÷ ${spacing} = ${intervals} 个。只栽一端时，棵数 = 间隔数 = ${intervals} 棵。`);
    return input(`一个圆形花坛的周长是 ${length} 米，每隔 ${spacing} 米摆一盆花。一共要摆多少盆？`, intervals, `封闭图形中，摆的盆数等于间隔数：${length} ÷ ${spacing} = ${intervals} 盆。`);
  };

  // 33. 因数与倍数
  G.factors = function () {
    const mode = rand(0, 4);
    if (mode === 0) {
      const n = pick([12, 16, 18, 20, 24, 28, 30, 36, 40, 48]);
      const factors = []; for (let i = 1; i <= n; i += 1) if (n % i === 0) factors.push(i);
      return input(`${n} 一共有多少个因数？`, factors.length, `按顺序找积是 ${n} 的乘法算式，可以找到 ${factors.join('、')}，共 ${factors.length} 个因数。`);
    }
    if (mode === 1) {
      const n = pick([11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]);
      return choice(`${n} 是什么数？`, '质数', ['合数', '偶数', '1 的倍数但不是质数'], `${n} 只有 1 和它本身两个因数，所以是质数。`);
    }
    if (mode === 2) { const a = pick([4, 6, 8, 9, 10, 12]), b = pick([15, 18, 20, 24, 30]); return input(`${a} 和 ${b} 的最大公因数是多少？`, gcd(a, b), `先分别找两个数的因数，再找公因数中最大的一个，${a} 和 ${b} 的最大公因数是 ${gcd(a, b)}。`); }
    if (mode === 3) { const a = pick([4, 6, 8, 9, 10, 12]), b = pick([15, 18, 20, 24, 30]); return input(`${a} 和 ${b} 的最小公倍数是多少？`, lcm(a, b), `先找较大数的倍数，再找其中也是另一个数的倍数的最小数，${a} 和 ${b} 的最小公倍数是 ${lcm(a, b)}。`); }
    const n = pick([2, 3, 4, 5, 6, 9]);
    const pool = [12, 15, 18, 20, 21, 24, 25, 28, 30];
    const multiple = pick(pool.filter((x) => x % n === 0));
    const choices = shuffle([multiple, ...shuffle(pool.filter((x) => x % n !== 0)).slice(0, 3)]);
    return choice(`在 ${choices.join('、')} 中，哪个数是 ${n} 的倍数？`, multiple, choices.filter((x) => x !== multiple), `用每个数除以 ${n}，能除尽且没有余数的就是 ${n} 的倍数。`);
  };

  // 34. 圆
  G.circle = function () {
    const r = rand(2, 10), mode = rand(0, 2);
    if (mode === 0) { const d = r * 2, ans = Number((pi * d).toFixed(2)); return input(`一个圆的半径是 ${r} 厘米，它的周长是多少厘米？（π 取 3.14）`, ans, `圆的周长 C = 2πr = 2 × 3.14 × ${r} = ${ans} 厘米。`, { type: 'circle', r, show: 'radius' }); }
    if (mode === 1) { const ans = Number((pi * r * r).toFixed(2)); return input(`一个圆的半径是 ${r} 厘米，它的面积是多少平方厘米？（π 取 3.14）`, ans, `圆的面积 S = πr² = 3.14 × ${r} × ${r} = ${ans} 平方厘米。`, { type: 'circle', r, show: 'radius' }); }
    const d = r * 2; return input(`一个圆的直径是 ${d} 分米，它的半径是多少分米？`, r, `同一个圆中，半径是直径的一半：${d} ÷ 2 = ${r} 分米。`, { type: 'circle', r, show: 'diameter' });
  };

  // 35. 比
  G.ratio = function () {
    const mode = rand(0, 2);
    if (mode === 0) { let a, b; do { a = rand(2, 8); b = rand(2, 8); } while (gcd(a, b) !== 1); const k = rand(2, 6); return choice(`把 ${a * k} : ${b * k} 化成最简整数比是（　）。`, `${a}:${b}`, [`${a * k}:${b}`, `${a}:${b * k}`, `${a + k}:${b + k}`], `比的前项和后项同时除以它们的最大公因数 ${k}，得到 ${a}:${b}。`); }
    if (mode === 1) { const totalParts = gcd(rand(2, 5), 1); const a = rand(2, 5), b = rand(2, 5), unit = rand(4, 12), total = (a + b) * unit; return input(`把 ${total} 本书按 ${a} : ${b} 分给甲、乙两个班，甲班分到多少本？`, a * unit, `总份数是 ${a} + ${b} = ${a + b} 份，每份 ${total} ÷ ${a + b} = ${unit} 本。甲班占 ${a} 份，所以是 ${a} × ${unit} = ${a * unit} 本。`); }
    const ratio = pick([[3, 4], [5, 3], [7, 5], [4, 9]]);
    const sum = ratio[0] + ratio[1];
    return choice(`一个比的前项与后项的和是 ${sum * 6}，前项与后项的比是 ${ratio[0]}:${ratio[1]}，前项是多少？`, ratio[0] * 6, [ratio[1] * 6, sum, ratio[0] * 5], `按比分配，总份数是 ${sum}，每份 ${sum * 6} ÷ ${sum} = 6，前项是 ${ratio[0]} × 6 = ${ratio[0] * 6}。`);
  };

  // 36. 百分数
  G.percent = function (cfg = {}) {
    const mode = cfg.mode || 'basic';
    if (mode === 'basic') {
      const kind = rand(0, 2);
      if (kind === 0) { const num = rand(2, 9), den = 10; return choice(`0.${num} 化成百分数是多少？`, `${num * 10}%`, [`${num}%`, `${num * 100}%`, `0.${num}%`], '小数化成百分数，小数点向右移动两位，同时添上百分号。'); }
      if (kind === 1) { const n = pick([60, 80, 120, 200, 240, 300]), p = pick([10, 20, 25, 50]); return input(`${n} 的 ${p}% 是多少？`, n * p / 100, `求一个数的百分之几是多少，用乘法：${n} × ${p}% = ${n * p / 100}。`); }
      const part = rand(2, 9) * 5; return choice(`${part}% 化成小数是多少？`, fmt(part / 100), [`${part}.0`, fmt(part / 10), `0.0${part}`], '百分数化成小数，去掉百分号，小数点向左移动两位。');
    }
    const price = rand(8, 30) * 10, discount = pick([7, 8, 9]), off = pick([75, 80, 85, 90]);
    const mode2 = rand(0, 2);
    if (mode2 === 0) { const ans = price * off / 100; return input(`一件衣服原价 ${price} 元，现在打${off / 10}折出售。现价是多少元？`, ans, `打${off / 10}折就是按原价的 ${off}% 出售：${price} × ${off}% = ${ans} 元。`); }
    if (mode2 === 1) { const a = rand(20, 60) * 1000, rate = pick([2, 3]); const interest = a * rate / 100; return input(`把 ${a} 元存入银行，定期一年，年利率是 ${rate}%。到期时可得利息多少元？`, interest, `利息 = 本金 × 利率 × 存期 = ${a} × ${rate}% × 1 = ${interest} 元。`); }
    const ans = price * (100 - off) / 100; return input(`原价 ${price} 元的商品降价 ${100 - off}%，现价是多少元？`, ans, `降价 ${100 - off}% 后，现价是原价的 ${off}%：${price} × ${off}% = ${ans} 元。`);
  };

  // 37. 数与形
  G.numberShape = function () {
    const mode = rand(0, 1), k = rand(4, 8);
    if (mode === 0) { const tri = k * (k + 1) / 2; return input(`观察图形规律：1，3，6，10，15，… 第 ${k} 个三角形数是多少？`, tri, `第 n 个三角形数 = n × (n + 1) ÷ 2，所以第 ${k} 个数是 ${k} × ${k + 1} ÷ 2 = ${tri}。`, { type: 'dotsTriangle', k }); }
    return input(`利用数形结合计算：1 + 3 + 5 + … + ${2 * k - 1} = （　）`, k * k, `从 1 开始的连续奇数之和，等于奇数个数的平方。这里共有 ${k} 个奇数，所以和是 ${k}² = ${k * k}。`, { type: 'squareArray', k });
  };

  // 38. 负数
  G.negative = function () {
    const mode = rand(0, 2);
    if (mode === 0) { const t = rand(3, 15); return choice(`零下 ${t}℃ 通常记作（　）。`, `−${t}℃`, [`+${t}℃`, `${t}℃`, `0℃`], '以 0℃ 为分界，零上温度记为正，零下温度用负数表示。'); }
    if (mode === 1) { const a = rand(2, 9), b = rand(1, 12); return choice(`在 −${a} 和 ${b} 中，较大的数是（　）。`, b, [`−${a}`, '一样大', '无法比较'], '正数都大于 0，负数都小于 0，所以正数大于负数。', { type: 'numberLine', min: -10, max: 12, marks: [-a, b] }); }
    const a = rand(5, 15), b = rand(3, a - 1); return choice(`某地一天最高气温是 ${a}℃，最低气温是零下 ${b}℃（记作 −${b}℃），这一天的温差是多少℃？`, a + b, [a - b, b - a, a * b], `温差 = 最高气温 − 最低气温 = ${a} − (−${b}) = ${a} + ${b} = ${a + b}℃。`);
  };

  // 39. 圆柱与圆锥
  G.solid = function () {
    const r = rand(2, 6), h = rand(3, 10);
    const type = pick(['cylinderVolume', 'coneVolume', 'cylinderSurface']);
    if (type === 'cylinderVolume') { const ans = Number((pi * r * r * h).toFixed(2)); return input(`一个圆柱的底面半径是 ${r} 厘米，高是 ${h} 厘米，体积是多少立方厘米？（π 取 3.14）`, ans, `圆柱体积 V = πr²h = 3.14 × ${r}² × ${h} = ${ans} 立方厘米。`, { type: 'solid', shape: 'cylinder', r, h }); }
    if (type === 'coneVolume') { const ans = Number((pi * r * r * h / 3).toFixed(2)); return input(`一个圆锥的底面半径是 ${r} 厘米，高是 ${h} 厘米，体积是多少立方厘米？（π 取 3.14）`, ans, `圆锥体积 V = 1/3 × πr²h = 1/3 × 3.14 × ${r}² × ${h} = ${ans} 立方厘米。`, { type: 'solid', shape: 'cone', r, h }); }
    const ans = Number((2 * pi * r * (r + h)).toFixed(2)); return input(`一个圆柱的底面半径是 ${r} 厘米，高是 ${h} 厘米，表面积是多少平方厘米？（π 取 3.14）`, ans, `圆柱表面积 = 侧面积 + 两个底面积 = 2πrh + 2πr² = 2 × 3.14 × ${r} × ${h} + 2 × 3.14 × ${r}² = ${ans} 平方厘米。`, { type: 'solid', shape: 'cylinder', r, h });
  };

  // 40. 比例
  G.proportion = function () {
    const a = rand(2, 9), b = rand(2, 9), k = rand(2, 6), c = a * k;
    if (Math.random() < 0.5) return input(`解比例：${a} : ${b} = ${c} : x，x = （　）`, b * k, `根据比例的基本性质，内项积等于外项积：${b} × ${c} = ${a} × x，所以 x = ${b * k}。`);
    const speed = rand(40, 80), time = rand(2, 6), actualTime = time + rand(1, 3);
    const distance = speed * time, actualSpeed = distance / actualTime;
    return input(`一辆汽车按原计划每小时行 ${speed} 千米，${time} 小时到达。如果推迟 ${actualTime - time} 小时到达，实际每小时要行多少千米？（结果保留整数）`, Math.round(actualSpeed), `路程一定时，速度和时间成反比例。路程 = ${speed} × ${time} = ${distance} 千米，实际速度 = ${distance} ÷ ${actualTime} ≈ ${Math.round(actualSpeed)} 千米/时。`);
  };

  // 41. 鸽巢问题
  G.pigeonhole = function () {
    const nests = rand(3, 8), pigeons = nests + rand(1, 5);
    const mode = rand(0, 1);
    if (mode === 0) return input(`把 ${pigeons} 只鸽子放进 ${nests} 个鸽巢，总有一个鸽巢里至少放进几只鸽子？`, Math.ceil(pigeons / nests), `先平均分：${pigeons} ÷ ${nests} = ${Math.floor(pigeons / nests)}……${pigeons % nests}。无论怎样放，总有一个鸽巢至少放进 ${Math.ceil(pigeons / nests)} 只。`);
    const colors = rand(3, 5), need = rand(3, 5);
    return choice(`盒子里有 ${colors} 种颜色的球（每种都足够多），至少摸出多少个球，才能保证有 ${need} 个球颜色相同？`, (need - 1) * colors + 1, [need, colors * need, colors + need - 1], `最不利的情况是每种颜色都先摸到 ${need - 1} 个，共 ${colors} × ${need - 1} = ${(need - 1) * colors} 个；再摸 1 个就一定出现 ${need} 个同色球，所以至少摸 ${(need - 1) * colors + 1} 个。`);
  };

  // 42. 六年级综合复习
  G.review = function () {
    const fns = [
      () => G.fraction({ mode: 'mult' }), () => G.fraction({ mode: 'div' }), () => G.percent({ mode: 'basic' }),
      () => G.percent({ mode: 'apply' }), () => G.circle(), () => G.ratio(), () => G.equation(),
      () => G.solid(), () => G.proportion(), () => G.negative(), () => G.probability(), () => G.geometry({ mode: 'volume' }),
    ];
    return pick(fns)();
  };

  // 单元闯关：从多个课时题型中随机组卷。
  G.unitBoss = function (cfg = {}) {
    const pool = cfg.pool || [];
    const item = pick(pool);
    return G[item.gen]({ ...(item.cfg || {}) });
  };

  function normalizeAnswer(value) {
    return String(value ?? '').trim().replace(/，/g, ',').replace(/−/g, '-').replace(/\s+/g, '');
  }

  function isCorrect(question, userAnswer) {
    const user = normalizeAnswer(userAnswer);
    const ans = normalizeAnswer(question.answer);
    if (user === ans) return true;
    if (question.kind === 'input') {
      const u = Number(user), a = Number(ans);
      if (Number.isFinite(u) && Number.isFinite(a)) return Math.abs(u - a) < 0.011;
    }
    return false;
  }

  function generateQuestions(chapter, count = 8) {
    const generator = G[chapter.gen];
    if (!generator) throw new Error(`未找到题型生成器：${chapter.gen}`);
    const out = [];
    const seen = new Set();
    let attempts = 0;
    while (out.length < count && attempts < count * 20) {
      attempts += 1;
      let question;
      try { question = generator(chapter.cfg || {}); } catch (error) { console.error('generator failed', chapter.id, error); continue; }
      if (!question || !question.prompt || question.answer === undefined) continue;
      const key = `${question.prompt}|${question.answer}|${JSON.stringify(question.data || question.options || null)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...question, id: `${chapter.id}-${Date.now()}-${out.length}-${Math.random().toString(36).slice(2, 6)}` });
    }
    // Some open generators have fewer unique variants; fill remaining slots without blocking a round.
    let guard = 0;
    while (out.length < count && guard < 200) {
      guard += 1;
      const question = generator(chapter.cfg || {});
      if (question) out.push({ ...question, id: `${chapter.id}-${Date.now()}-${out.length}-${guard}` });
    }
    return out;
  }

  window.MathGenerators = { generateQuestions, isCorrect, normalizeAnswer, registry: G };
})();
