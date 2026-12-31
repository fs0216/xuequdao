(function () {
  'use strict';

  const row = (id, icon, titles, gen, cfg, skills) => ({
    id,
    icon,
    titles: Array.isArray(titles) ? titles : [titles, titles, titles],
    gen,
    cfg: cfg || {},
    skills,
  });

  const UNITS = {
    '1-1': [
      row('g1a_count', '🍎', ['数一数·比多少', '生活中的数', '数一数'], 'counting', { max: 10 }, ['点数', '比较多少']),
      row('g1a_position', '🧭', ['位置', '位置与顺序', '认位置'], 'position', { mode: 'basic' }, ['上下前后', '左右顺序']),
      row('g1a_add5', '➕', ['1~5的认识和加减法', '加与减（一）', '10以内的分与合'], 'addsub', { max: 5, operations: ['add', 'sub'] }, ['5以内加减', '分与合']),
      row('g1a_shapes', '🧩', ['认识图形（一）', '认识图形', '认识图形（一）'], 'shapes', { level: 1 }, ['立体图形', '图形辨认']),
      row('g1a_add10', '🍀', ['6~10的认识和加减法', '加与减（二）', '10以内的加减法'], 'addsub', { max: 10, operations: ['add', 'sub'] }, ['10以内加减', '解决问题']),
      row('g1a_num20', '🔢', ['11~20各数的认识', '20以内数的认识', '认识11~20各数'], 'place', { max: 20 }, ['数的组成', '数位']),
      row('g1a_clock', '⏰', ['认识钟表', '认识钟表', '认识钟表'], 'clock', { mode: 'hour' }, ['整时', '半时']),
      row('g1a_add20', '🚀', ['20以内的进位加法', '20以内进位加法', '20以内的进位加法'], 'addsub', { max: 20, operations: ['add'], carry: true }, ['凑十法', '进位加法']),
    ],
    '1-2': [
      row('g1b_shapes2', '🔷', ['认识图形（二）', '有趣的图形', '认识图形（二）'], 'shapes', { level: 2 }, ['平面图形', '图形分类']),
      row('g1b_sub20', '🍃', ['20以内的退位减法', '20以内退位减法', '20以内的退位减法'], 'addsub', { max: 20, operations: ['sub'], borrow: true }, ['破十法', '退位减法']),
      row('g1b_classify', '🧺', ['分类与整理', '分类', '分一分'], 'classify', {}, ['按标准分类', '数据整理']),
      row('g1b_num100', '💯', ['100以内数的认识', '100以内数的认识', '认识100以内的数'], 'place', { max: 100 }, ['数数', '数的组成']),
      row('g1b_money', '🪙', ['认识人民币', '购物', '元、角、分'], 'money', {}, ['人民币换算', '简单购物']),
      row('g1b_add100', '🧮', ['100以内的加法和减法（一）', '加与减（三）', '100以内的加法和减法（一）'], 'addsub', { max: 100, operations: ['add', 'sub'], noCarry: true }, ['整十数加减', '口算']),
      row('g1b_pattern', '🌈', ['找规律', '数学好玩', '找规律'], 'pattern', { level: 1 }, ['图形规律', '数字规律']),
    ],
    '2-1': [
      row('g2a_length', '📏', ['长度单位', '测量', '厘米和米'], 'units', { kind: 'length', level: 1 }, ['厘米和米', '单位换算']),
      row('g2a_add100', '🧱', ['100以内的加法和减法（二）', '加与减', '100以内的加法和减法（三）'], 'addsub', { max: 100, operations: ['add', 'sub'], vertical: true }, ['笔算加减', '连加连减']),
      row('g2a_angle', '📐', ['角的初步认识', '认识角', '角的初步认识'], 'angles', { mode: 'basic' }, ['角的组成', '直角锐角钝角']),
      row('g2a_mult1', '✖️', ['表内乘法（一）', '数一数与乘法', '表内乘法（一）'], 'multiply', { min: 2, max: 5 }, ['乘法意义', '2~5乘法口诀']),
      row('g2a_observe', '👀', ['观察物体（一）', '观察物体', '观察物体'], 'spatial', { mode: 'view1' }, ['不同方向观察', '正方体计数']),
      row('g2a_mult2', '⚡', ['表内乘法（二）', '乘法口诀', '表内乘法（二）'], 'multiply', { min: 6, max: 9 }, ['6~9乘法口诀', '解决问题']),
      row('g2a_time', '⌚', ['认识时间', '时、分、秒', '时、分、秒'], 'clock', { mode: 'minute' }, ['认识几时几分', '经过时间']),
      row('g2a_arrange', '🎲', ['数学广角·搭配（一）', '数学好玩', '简单的排列与组合'], 'arrange', { level: 1 }, ['排列', '组合']),
    ],
    '2-2': [
      row('g2b_data', '📊', ['数据收集整理', '调查与记录', '数据的收集和整理（一）'], 'data', { mode: 'simple' }, ['收集数据', '读表比较']),
      row('g2b_div1', '🍰', ['表内除法（一）', '分一分与除法', '表内除法（一）'], 'divide', { min: 2, max: 6 }, ['平均分', '2~6除法口诀']),
      row('g2b_motion', '🦋', ['图形的运动（一）', '图形的变化', '图形的运动（一）'], 'motion', { mode: 'basic' }, ['对称', '平移与旋转']),
      row('g2b_div2', '🎯', ['表内除法（二）', '除法', '表内除法（二）'], 'divide', { min: 7, max: 9 }, ['7~9除法口诀', '解决问题']),
      row('g2b_mixed', '🧩', ['混合运算', '混合运算', '两步计算的加减法实际问题'], 'mixed', { max: 50, level: 1 }, ['运算顺序', '两步计算']),
      row('g2b_remainder', '📦', ['有余数的除法', '除法', '有余数的除法'], 'remainder', { maxDivisor: 9 }, ['余数意义', '竖式除法']),
      row('g2b_num10000', '🏔️', ['万以内数的认识', '生活中的大数', '认识万以内的数'], 'place', { max: 10000 }, ['数位顺序', '读写比较']),
      row('g2b_mass', '⚖️', ['克和千克', '质量单位', '千克和克'], 'units', { kind: 'mass', level: 1 }, ['克与千克', '质量估测']),
      row('g2b_logic', '🕵️', ['数学广角·推理', '数学好玩', '简单推理'], 'logic', { level: 1 }, ['排除法', '逻辑推理']),
    ],
    '3-1': [
      row('g3a_time', '⏱️', ['时分秒', '时、分、秒', '时、分、秒'], 'units', { kind: 'time', level: 1 }, ['时间单位', '经过时间']),
      row('g3a_add1000', '🛤️', ['万以内的加法和减法（一）', '加与减', '万以内的加法和减法（一）'], 'addsub', { max: 1000, operations: ['add', 'sub'], mental: true }, ['口算', '估算']),
      row('g3a_measure', '📏', ['测量', '测量', '千米和吨'], 'units', { kind: 'length', level: 2 }, ['毫米分米千米', '长度换算']),
      row('g3a_add10000', '➕', ['万以内的加法和减法（二）', '加与减', '万以内的加法和减法（二）'], 'addsub', { max: 10000, operations: ['add', 'sub'], vertical: true }, ['笔算', '验算']),
      row('g3a_times', '🔍', ['倍的认识', '乘法', '两、三位数乘一位数'], 'times', {}, ['倍的意义', '求一个数的几倍']),
      row('g3a_mult1', '✖️', ['多位数乘一位数', '乘法', '两、三位数乘一位数'], 'multiply', { mode: 'multi', digits: 3, factorMax: 9 }, ['多位数乘一位数', '进位乘法']),
      row('g3a_perimeter', '🟦', ['长方形和正方形', '认识图形', '长方形和正方形'], 'geometry', { mode: 'perimeter' }, ['周长', '长方形正方形']),
      row('g3a_fraction', '🍕', ['分数的初步认识', '认识分数', '分数的初步认识（二）'], 'fraction', { mode: 'basic' }, ['几分之一', '同分母比较']),
      row('g3a_sets', '⭕', ['数学广角·集合', '数学好玩', '集合'], 'logic', { level: 2 }, ['重叠问题', '集合思想']),
    ],
    '3-2': [
      row('g3b_direction', '🧭', ['位置与方向（一）', '方向与位置', '辨认方向'], 'direction', { mode: 'basic' }, ['东南西北', '地图方向']),
      row('g3b_div1', '➗', ['除数是一位数的除法', '除法', '三位数除以一位数'], 'divide', { mode: 'multi', divisorMax: 9, dividendMax: 999 }, ['口算除法', '笔算除法']),
      row('g3b_data', '📋', ['复式统计表', '数据的表示和分析', '数据的收集和整理（二）'], 'data', { mode: 'double' }, ['复式统计表', '数据分析']),
      row('g3b_mult2', '🤖', ['两位数乘两位数', '乘法', '两位数乘两位数'], 'multiply', { mode: 'twoByTwo' }, ['口算乘法', '笔算乘法']),
      row('g3b_area', '🗺️', ['面积', '面积', '长方形和正方形的面积'], 'geometry', { mode: 'area' }, ['面积单位', '面积计算']),
      row('g3b_calendar', '📅', ['年月日', '年、月、日', '年、月、日'], 'calendar', {}, ['年月日', '平年闰年']),
      row('g3b_decimal', '💧', ['小数的初步认识', '认识小数', '小数的初步认识'], 'decimal', { mode: 'basic' }, ['认识小数', '小数比较']),
      row('g3b_arrange', '🎨', ['数学广角·搭配（二）', '数学好玩', '简单的排列与组合'], 'arrange', { level: 2 }, ['有序搭配', '排列组合']),
    ],
    '4-1': [
      row('g4a_large', '🌌', ['大数的认识', '认识更大的数', '认识多位数'], 'largeNumber', { mode: 'basic' }, ['亿以内数', '读写与改写']),
      row('g4a_land', '🌄', ['公顷和平方千米', '测量', '公顷和平方千米'], 'units', { kind: 'area', level: 1 }, ['公顷', '平方千米']),
      row('g4a_angle', '📐', ['角的度量', '线与角', '角的度量'], 'angles', { mode: 'measure' }, ['量角器', '角的计算']),
      row('g4a_mult', '🚀', ['三位数乘两位数', '乘法', '三位数乘两位数'], 'multiply', { mode: 'threeByTwo' }, ['笔算乘法', '积的变化']),
      row('g4a_quad', '🔶', ['平行四边形和梯形', '认识图形', '平行四边形和梯形'], 'geometry', { mode: 'quad' }, ['平行与垂直', '四边形特征']),
      row('g4a_div', '➗', ['除数是两位数的除法', '除法', '两、三位数除以两位数'], 'divide', { mode: 'multi', divisorMax: 99, dividendMax: 9999 }, ['试商', '笔算除法']),
      row('g4a_chart', '📊', ['条形统计图', '数据的表示', '条形统计图'], 'data', { mode: 'bar' }, ['条形统计图', '数据分析']),
      row('g4a_opt', '🗓️', ['数学广角·优化', '数学好玩', '解决问题的策略'], 'optimization', { mode: 'basic' }, ['沏茶问题', '合理安排']),
    ],
    '4-2': [
      row('g4b_ops', '🧮', ['四则运算', '认识方程', '混合运算'], 'mixed', { max: 100, level: 2 }, ['运算顺序', '括号']),
      row('g4b_observe', '🧊', ['观察物体（二）', '观察物体', '观察物体'], 'spatial', { mode: 'view2' }, ['三视图', '小正方体']),
      row('g4b_properties', '🔑', ['运算定律', '运算律', '运算律'], 'properties', {}, ['加法运算律', '乘法运算律']),
      row('g4b_decimal', '🔢', ['小数的意义和性质', '小数的意义和加减法', '小数的意义和性质'], 'decimal', { mode: 'meaning' }, ['小数数位', '小数性质']),
      row('g4b_triangle', '🔺', ['三角形', '认识三角形和四边形', '三角形、平行四边形和梯形'], 'geometry', { mode: 'triangle' }, ['三角形分类', '内角和']),
      row('g4b_decimalOps', '➕', ['小数的加法和减法', '小数的意义和加减法', '小数的加法和减法'], 'decimal', { mode: 'addsub' }, ['小数加减', '简便计算']),
      row('g4b_motion', '🪞', ['图形的运动（二）', '图形的运动', '图形的平移、旋转和轴对称'], 'motion', { mode: 'advanced' }, ['轴对称', '平移']),
      row('g4b_average', '⚖️', ['平均数与条形统计图', '数据的表示和分析', '平均数'], 'data', { mode: 'average' }, ['平均数', '统计图分析']),
      row('g4b_chicken', '🐔', ['数学广角·鸡兔同笼', '数学好玩', '解决问题的策略'], 'chickenRabbit', {}, ['假设法', '鸡兔同笼']),
    ],
    '5-1': [
      row('g5a_decimalMult', '✨', ['小数乘法', '小数乘法', '小数乘法和除法'], 'decimal', { mode: 'mult' }, ['小数乘整数', '小数乘小数']),
      row('g5a_position', '🗺️', ['位置', '方向与位置', '用数对确定位置'], 'direction', { mode: 'coordinate' }, ['数对', '确定位置']),
      row('g5a_decimalDiv', '➗', ['小数除法', '小数除法', '小数乘法和除法'], 'decimal', { mode: 'div' }, ['小数除法', '商的近似数']),
      row('g5a_probability', '🎲', ['可能性', '可能性', '可能性'], 'probability', { level: 1 }, ['确定与不确定', '可能性大小']),
      row('g5a_equation', '⚖️', ['简易方程', '认识方程', '用字母表示数'], 'equation', { level: 1 }, ['用字母表示数', '解方程']),
      row('g5a_polygon', '📐', ['多边形的面积', '多边形的面积', '多边形的面积'], 'geometry', { mode: 'polygon' }, ['平行四边形面积', '三角形梯形面积']),
      row('g5a_tree', '🌳', ['数学广角·植树问题', '数学好玩', '解决问题的策略'], 'treeProblem', {}, ['间隔问题', '植树问题']),
    ],
    '5-2': [
      row('g5b_observe', '🧊', ['观察物体（三）', '观察物体', '观察物体'], 'spatial', { mode: 'view3' }, ['根据视图还原', '空间想象']),
      row('g5b_factors', '🔢', ['因数与倍数', '倍数与因数', '因数与倍数'], 'factors', { mode: 'basic' }, ['因数倍数', '质数合数']),
      row('g5b_volume', '📦', ['长方体和正方体', '长方体和正方体', '长方体和正方体'], 'geometry', { mode: 'volume' }, ['表面积', '体积']),
      row('g5b_fraction', '🍕', ['分数的意义和性质', '分数的意义', '分数的意义和性质'], 'fraction', { mode: 'meaning' }, ['分数意义', '约分通分']),
      row('g5b_motion', '🔄', ['图形的运动（三）', '图形的运动', '图形的运动'], 'motion', { mode: 'rotation' }, ['旋转', '图形变换']),
      row('g5b_fractionOps', '➕', ['分数的加法和减法', '分数加减法', '分数的加法和减法'], 'fraction', { mode: 'addsub' }, ['同分母加减', '异分母加减']),
      row('g5b_lineChart', '📈', ['折线统计图', '数据的表示和分析', '折线统计图'], 'data', { mode: 'line' }, ['折线统计图', '变化趋势']),
      row('g5b_defect', '⚖️', ['数学广角·找次品', '数学好玩', '解决问题的策略'], 'logic', { level: 3 }, ['天平找次品', '优化策略']),
    ],
    '6-1': [
      row('g6a_fractionMult', '✖️', ['分数乘法', '分数乘法', '分数乘法'], 'fraction', { mode: 'mult' }, ['分数乘整数', '分数乘分数']),
      row('g6a_direction', '🧭', ['位置与方向（二）', '方向与位置', '确定位置'], 'direction', { mode: 'advanced' }, ['方向与距离', '路线图']),
      row('g6a_fractionDiv', '➗', ['分数除法', '分数除法', '分数除法'], 'fraction', { mode: 'div' }, ['倒数', '分数除法']),
      row('g6a_ratio', '⚖️', ['比', '比的认识', '分数除法'], 'ratio', { mode: 'basic' }, ['比的意义', '化简比']),
      row('g6a_circle', '⭕', ['圆', '圆', '圆'], 'circle', {}, ['圆的周长', '圆的面积']),
      row('g6a_percent', '％', ['百分数（一）', '百分数', '百分数'], 'percent', { mode: 'basic' }, ['百分数意义', '分数小数互化']),
      row('g6a_pie', '🥧', ['扇形统计图', '数据处理', '扇形统计图'], 'data', { mode: 'pie' }, ['扇形统计图', '数据分析']),
      row('g6a_numberShape', '🌀', ['数学广角·数与形', '数学好玩', '数与形'], 'numberShape', {}, ['数形结合', '规律探究']),
    ],
    '6-2': [
      row('g6b_negative', '🌡️', ['负数', '负数', '负数'], 'negative', {}, ['正负数意义', '数轴比较']),
      row('g6b_percentApply', '🏷️', ['百分数（二）', '百分数', '百分数的应用'], 'percent', { mode: 'apply' }, ['折扣', '成数与税率']),
      row('g6b_cylinder', '🥫', ['圆柱与圆锥', '圆柱与圆锥', '圆柱和圆锥'], 'solid', {}, ['圆柱表面积', '圆柱圆锥体积']),
      row('g6b_proportion', '⚖️', ['比例', '比例', '正比例和反比例'], 'proportion', {}, ['比例基本性质', '解比例']),
      row('g6b_pigeon', '🕊️', ['数学广角·鸽巢问题', '数学好玩', '解决问题的策略'], 'pigeonhole', {}, ['鸽巢原理', '最不利原则']),
      row('g6b_review', '🏆', ['整理和复习', '总复习', '总复习'], 'review', { grade: 6 }, ['数与代数', '图形与几何', '综合应用']),
    ],
  };

  const GRADE_META = [
    null,
    { label: '一年级', short: '一', color: '#ff8a65', motto: '我会数数，也会认真思考！' },
    { label: '二年级', short: '二', color: '#ffb74d', motto: '乘除口诀，越念越熟练！' },
    { label: '三年级', short: '三', color: '#66c7a5', motto: '发现规律，解开生活里的数学！' },
    { label: '四年级', short: '四', color: '#5ba8e8', motto: '大数、小数，我都能搞定！' },
    { label: '五年级', short: '五', color: '#8d7be8', motto: '方程与图形，让思维更有力量！' },
    { label: '六年级', short: '六', color: '#ef6f8f', motto: '综合运用，向数学高手出发！' },
  ];

  const TEXTBOOKS = [
    { id: 'pep', label: '人教版', note: '二上2025新教材已核对' },
    { id: 'bsd', label: '北师大版（常用）', note: '知识点参考' },
    { id: 'sj', label: '苏教版（常用）', note: '知识点参考' },
  ];

  const adventureStage = (id, title, icon, gen, cfg, skills, stageType = 'lesson', bossName = '') => ({
    id, title, icon, gen, cfg: cfg || {}, skills: skills || [], stageType, bossName,
  });
  const adventureUnit = (id, index, title, icon, color, description, stages) => ({
    id, index, title, icon, color, description, stages,
  });

  // 人教版（2024审定，2025秋二年级开始使用）二年级上册目录。
  // 单元与课时结构依据 2025 秋新教材公开目录整理：
  // 一 分类与整理；二 1~6的表内乘法；三 1~6的表内除法；综合实践 校园小导游；
  // 四 厘米和米；综合实践 身体上的尺子；五 7~9的表内乘、除法。
  const TWO_UP_PEP_UNITS = [
    adventureUnit('g2a_u1', 1, '分类与整理', '🧺', '#4b9fe0', '学会按给定标准和自选标准分类，并用象形图整理数据。', [
      adventureStage('g2a_u1_s1', '按给定标准分类', '🧩', 'classify', { interactive: 'sort' }, ['按标准分类', '一一对应']),
      adventureStage('g2a_u1_s2', '自选标准分类', '🗂️', 'classify', { mode: 'own' }, ['选择分类标准', '多角度分类']),
      adventureStage('g2a_u1_s3', '象形图整理数据', '📊', 'data', { mode: 'pictograph' }, ['象形统计图', '比较数据']),
      adventureStage('g2a_u1_boss', '单元挑战：整理小能手', '👾', 'unitBoss', { pool: [{ gen: 'classify', cfg: {} }, { gen: 'classify', cfg: { mode: 'own' } }, { gen: 'data', cfg: { mode: 'pictograph' } }] }, ['分类整理综合', '数据表达'], 'boss', '混乱小怪兽'),
    ]),
    adventureUnit('g2a_u2', 2, '1~6的表内乘法', '✖️', '#ff8b61', '理解乘法的意义，熟记 2~6 的乘法口诀，会解决乘加、乘减和简单实际问题。', [
      adventureStage('g2a_u2_s1', '乘法的初步认识', '✨', 'multiply', { concept: true, interactive: 'array' }, ['相同加数', '乘法算式']),
      adventureStage('g2a_u2_s2', '5的乘法口诀', '5️⃣', 'multiply', { min: 5, max: 5 }, ['5的乘法口诀', '一句口诀']),
      adventureStage('g2a_u2_s3', '2、3、4的乘法口诀', '🔢', 'multiply', { min: 2, max: 4 }, ['2~4乘法口诀', '熟练计算']),
      adventureStage('g2a_u2_s4', '乘加、乘减', '⚡', 'mulMix', {}, ['先乘后加减', '看图列式']),
      adventureStage('g2a_u2_s5', '6的乘法口诀', '🎵', 'multiply', { min: 6, max: 6 }, ['6的乘法口诀', '熟练计算']),
      adventureStage('g2a_u2_s6', '用乘法解决问题', '🎒', 'multiply', { min: 2, max: 6, word: true }, ['求几个几', '实际问题']),
      adventureStage('g2a_u2_boss', '单元挑战：口诀守护者', '👾', 'unitBoss', { pool: [{ gen: 'multiply', cfg: { concept: true, interactive: 'array' } }, { gen: 'multiply', cfg: { min: 2, max: 6 } }, { gen: 'mulMix', cfg: {} }, { gen: 'multiply', cfg: { min: 2, max: 6, word: true } }, { gen: 'multiply', cfg: { min: 6, max: 6, word: true } }] }, ['1~6乘法综合', '解决问题'], 'boss', '口诀迷雾怪'),
    ]),
    adventureUnit('g2a_u3', 3, '1~6的表内除法', '➗', '#55bda0', '从平均分理解除法，会用 1~6 的乘法口诀求商并解决简单问题。', [
      adventureStage('g2a_u3_s1', '平均分', '🍽️', 'divide', { interactive: 'share' }, ['每份同样多', '动手分一分']),
      adventureStage('g2a_u3_s2', '除法的初步认识', '🔍', 'divide', { concept: true }, ['除法算式', '被除数除数商']),
      adventureStage('g2a_u3_s3', '用1~6的口诀求商', '🗝️', 'divide', { min: 2, max: 6 }, ['想乘法算除法', '求商']),
      adventureStage('g2a_u3_s4', '用除法解决问题', '🎯', 'divide', { min: 2, max: 6, word: true }, ['平均分问题', '包含除问题']),
      adventureStage('g2a_u3_boss', '单元挑战：公平分配官', '👾', 'unitBoss', { pool: [{ gen: 'divide', cfg: { interactive: 'share' } }, { gen: 'divide', cfg: { concept: true } }, { gen: 'divide', cfg: { min: 2, max: 6 } }, { gen: 'divide', cfg: { min: 2, max: 6, word: true } }] }, ['1~6除法综合', '平均分'], 'boss', '偏心精灵'),
    ]),
    adventureUnit('g2a_p1', 4, '校园小导游', '🧭', '#8a78e6', '综合实践：辨认东、南、西、北，会看简单路线并设计校园参观路线。', [
      adventureStage('g2a_p1_s1', '方向小达人', '🧭', 'direction', { interactive: 'route' }, ['东南西北', '方向迷宫']),
      adventureStage('g2a_p1_s2', '校园小讲堂', '🏫', 'direction', { mode: 'basic' }, ['辨认方向', '描述路线']),
      adventureStage('g2a_p1_boss', '单元挑战：校园导航王', '👑', 'unitBoss', { pool: [{ gen: 'direction', cfg: { mode: 'basic' } }, { gen: 'direction', cfg: { mode: 'advanced' } }, { gen: 'direction', cfg: { interactive: 'route' } }] }, ['辨认方向', '设计路线'], 'boss', '迷路小精灵'),
    ]),
    adventureUnit('g2a_u4', 5, '厘米和米', '📏', '#e9a637', '认识长度单位厘米和米，建立 1 厘米、1 米的长度观念，认识线段。', [
      adventureStage('g2a_u4_s1', '认识厘米', '📐', 'units', { kind: 'length', focus: 'cm' }, ['1厘米', '用厘米测量']),
      adventureStage('g2a_u4_s2', '认识米', '📏', 'units', { kind: 'length', focus: 'm' }, ['1米', '米和厘米']),
      adventureStage('g2a_u4_s3', '认识线段', '➖', 'units', { kind: 'length', focus: 'segment' }, ['线段特征', '量线段']),
      adventureStage('g2a_u4_s4', '长度单位解决问题', '🛠️', 'units', { kind: 'length', focus: 'word' }, ['单位选择', '长度计算']),
      adventureStage('g2a_u4_boss', '单元挑战：长度测量师', '👾', 'unitBoss', { pool: [{ gen: 'units', cfg: { kind: 'length', focus: 'cm' } }, { gen: 'units', cfg: { kind: 'length', focus: 'm' } }, { gen: 'units', cfg: { kind: 'length', focus: 'segment' } }, { gen: 'units', cfg: { kind: 'length', focus: 'word' } }] }, ['厘米和米综合', '线段'], 'boss', '橡皮擦怪兽'),
    ]),
    adventureUnit('g2a_p2', 6, '身体上的尺子', '🖐️', '#ef7394', '综合实践：认识“1 拃”“1 庹”“一步”等身体尺，用身体尺估测物体长度。', [
      adventureStage('g2a_p2_s1', '认识身体尺', '🖐️', 'units', { kind: 'body', focus: 'recognize' }, ['一拃', '一庹', '一步']),
      adventureStage('g2a_p2_s2', '用身体尺估测', '📏', 'units', { kind: 'body', focus: 'estimate' }, ['估测长度', '选择身体尺']),
      adventureStage('g2a_p2_boss', '单元挑战：身体尺大师', '👑', 'unitBoss', { pool: [{ gen: 'units', cfg: { kind: 'body', focus: 'recognize' } }, { gen: 'units', cfg: { kind: 'body', focus: 'estimate' } }, { gen: 'units', cfg: { kind: 'body', focus: 'mix' } }] }, ['身体尺辨认', '估测长度'], 'boss', '橡皮擦怪兽'),
    ]),
    adventureUnit('g2a_u5', 7, '7~9的表内乘、除法', '🚀', '#39a9c5', '熟练运用 7~9 的乘法口诀求积、求商，解决两步和综合实际问题。', [
      adventureStage('g2a_u5_s1', '7的乘法口诀', '7️⃣', 'multiply', { min: 7, max: 7 }, ['7的乘法口诀', '熟练计算']),
      adventureStage('g2a_u5_s2', '8的乘法口诀', '8️⃣', 'multiply', { min: 8, max: 8 }, ['8的乘法口诀', '熟练计算']),
      adventureStage('g2a_u5_s3', '9的乘法口诀', '9️⃣', 'multiply', { min: 9, max: 9 }, ['9的乘法口诀', '规律记忆']),
      adventureStage('g2a_u5_s4', '用7、8的口诀求商', '🔑', 'divide', { min: 7, max: 8 }, ['想乘算除', '7~8的口诀求商']),
      adventureStage('g2a_u5_s5', '用9的口诀求商', '🗝️', 'divide', { min: 9, max: 9 }, ['9的口诀求商', '乘除联系']),
      adventureStage('g2a_u5_s6', '用乘、除法解决问题', '🧠', 'unitBoss', { pool: [{ gen: 'multiply', cfg: { min: 7, max: 9, word: true } }, { gen: 'divide', cfg: { min: 7, max: 9, word: true } }, { gen: 'mulMix', cfg: { factors: [7, 9] } }] }, ['选择乘或除', '实际问题']),
      adventureStage('g2a_u5_boss', '单元挑战：乘除终极战', '👑', 'unitBoss', { pool: [{ gen: 'multiply', cfg: { min: 7, max: 9 } }, { gen: 'divide', cfg: { min: 7, max: 9 } }, { gen: 'multiply', cfg: { min: 7, max: 9, word: true } }, { gen: 'divide', cfg: { min: 7, max: 9, word: true } }, { gen: 'mulMix', cfg: { factors: [7, 9] } }] }, ['7~9乘除综合', '问题解决'], 'boss', '终极口算魔王'),
    ]),
  ];

  function getUnits(grade, semester, textbook = 'pep') {
    if (Number(grade) === 2 && Number(semester) === 1 && textbook === 'pep') {
      return TWO_UP_PEP_UNITS.map((unit) => ({
        ...unit,
        grade: 2, semester: 1, textbook: 'pep',
        stages: unit.stages.map((stage, index) => ({
          ...stage, index: index + 1, unitId: unit.id, unitIndex: unit.index, unitTitle: unit.title,
          grade: 2, semester: 1, textbook: 'pep', key: '2-1',
          originalTitle: stage.title, skills: stage.skills,
        })),
      }));
    }
    return null;
  }

  function getChapters(grade, semester, textbook = 'pep') {
    const adventureUnits = getUnits(grade, semester, textbook);
    if (adventureUnits) {
      return adventureUnits.flatMap((unit) => unit.stages.map((stage) => ({
        ...stage,
        indexInUnit: stage.index,
        index: adventureUnits.slice(0, unit.index - 1).reduce((sum, item) => sum + item.stages.length, 0) + stage.index,
      })));
    }
    const key = `${grade}-${semester}`;
    const versionIndex = Math.max(0, TEXTBOOKS.findIndex((item) => item.id === textbook));
    return (UNITS[key] || []).map((item, index) => ({
      id: item.id,
      index: index + 1,
      icon: item.icon,
      title: item.titles[versionIndex] || item.titles[0],
      originalTitle: item.titles[0],
      gen: item.gen,
      cfg: item.cfg,
      skills: item.skills,
      grade,
      semester,
      textbook,
      key,
    }));
  }

  function getGradeChapters(grade, textbook = 'pep') {
    return [...getChapters(grade, 1, textbook), ...getChapters(grade, 2, textbook)];
  }

  window.MathCurriculum = { GRADE_META, TEXTBOOKS, getChapters, getGradeChapters, getUnits, UNITS, TWO_UP_PEP_UNITS };
})();
