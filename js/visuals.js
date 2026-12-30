(function () {
  'use strict';

  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function renderVisual(v) {
    if (!v) return '';
    if (v.type === 'objects') return `<div><div class="visual-objects">${Array.from({ length: v.count }, (_, i) => `<span style="animation-delay:${i * 0.025}s">${v.item}</span>`).join('')}</div>${v.label ? `<span class="visual-label">${escapeHtml(v.label)}</span>` : ''}</div>`;
    if (v.type === 'sequence') return `<div><div class="visual-sequence">${v.items.map((item) => `<span>${item}</span>`).join('')}</div>${v.label ? `<span class="visual-label">${escapeHtml(v.label)}</span>` : ''}</div>`;
    if (v.type === 'twoGroups') return `<div class="two-groups"><div class="object-group"><div class="group-items">${Array.from({ length: v.a }, () => `<span>${v.aItem}</span>`).join('')}</div><b>${escapeHtml(v.aName)}</b></div><div class="object-group"><div class="group-items">${Array.from({ length: v.b }, () => `<span>${v.bItem}</span>`).join('')}</div><b>${escapeHtml(v.bName)}</b></div></div>`;
    if (v.type === 'numberSequence') return `<div class="visual-number-sequence">${v.items.map((item) => `<span>${escapeHtml(item)}</span>`).join('')}</div>`;
    if (v.type === 'place' || v.type === 'place4') return `<div class="visual-place">${(v.type === 'place' ? [['十位', v.tens], ['个位', v.ones]] : [['千位', v.digits[0]], ['百位', v.digits[1]], ['十位', v.digits[2]], ['个位', v.digits[3]]]).map(([label, value]) => `<div class="place-col"><b>${value}</b><span>${label}</span></div>`).join('')}</div>`;
    if (v.type === 'clock') return clockSvg(v.h, v.m);
    if (v.type === 'money') return `<div class="visual-coins"><span class="coin-card">${v.yuan} 元</span><span style="font-size:20px;font-weight:900">＋</span><span class="coin-card">${v.jiao} 角</span></div>`;
    if (v.type === 'shape') return shapeSvg(v.shape, v.dims, v.labels);
    if (v.type === 'logicPeople') return `<div class="visual-logic-people">${v.people.map((name, i) => `<div class="logic-person"><span>${v.icons[i]}</span><b>${escapeHtml(name)}</b></div>`).join('')}</div>`;
    if (v.type === 'venn') return `<div class="visual-venn"><div class="venn-circle">${v.a}</div><div class="venn-circle b">${v.both}</div><div class="venn-circle">${v.b}</div></div>`;
    if (v.type === 'bars') return barsSvg(v);
    if (v.type === 'table') return `<div class="visual-table"><table><thead><tr>${v.headers.map((x) => `<th>${escapeHtml(x)}</th>`).join('')}</tr></thead><tbody>${v.rows.map((row) => `<tr>${row.map((x) => `<td>${escapeHtml(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if (v.type === 'line') return lineSvg(v);
    if (v.type === 'pie') return pieChart(v);
    if (v.type === 'fractionBar') return fractionBarHtml(v.parts, v.filled);
    if (v.type === 'fractionCompare') return `<div class="fraction-compare"><b>${v.a[0]}/${v.a[1]}</b><span>？</span><b>${v.b[0]}/${v.b[1]}</b></div>`;
    if (v.type === 'grid') return `<div class="visual-grid">${Array.from({ length: 64 }, (_, i) => { const col = i % 8 + 1, row = Math.floor(i / 8) + 1; return `<span class="grid-cell ${col === v.col && row === v.row ? 'marked' : ''}"></span>`; }).join('')}</div>`;
    if (v.type === 'compass') return compassHtml();
    if (v.type === 'angle') return angleSvg(v.deg);
    if (v.type === 'triangleAngles') return triangleAnglesSvg(v.a, v.b);
    if (v.type === 'dotsTriangle') return dotsTriangle(v.k);
    if (v.type === 'squareArray') return squareArray(v.k);
    if (v.type === 'numberLine') return numberLine(v);
    if (v.type === 'solid') return solidSvg(v);
    if (v.type === 'rotation') return rotationSvg(v.deg, v.dir);
    if (v.type === 'motion') return `<div class="visual-motion"><div class="motion-icon">${v.icon}</div></div>`;
    if (v.type === 'balls') return `<div class="visual-balls">${Array.from({ length: v.red }, () => '<i style="--c:#ef6b6b"></i>').join('')}${Array.from({ length: v.blue || 0 }, () => `<i style="--c:${v.white ? '#fff' : '#5e9fe0'};${v.white ? 'border:1px solid #bacdd9' : ''}"></i>`).join('')}</div>`;
    if (v.type === 'chickenRabbit') return `<div style="display:flex;gap:12px"><span class="coin-card">头：${v.heads} 个</span><span class="coin-card">脚：${v.legs} 只</span></div>`;
    if (v.type === 'cubes') return cubesHtml(v);
    if (v.type === 'array') return arrayHtml(v);
    if (v.type === 'circle') return circleSvg(v);
    if (v.type === 'ruler') return `<div class="ruler-visual"><div class="ruler-strip"></div><div class="ruler-object" style="width:${Math.min(88, 10 + v.value * 8)}%"></div></div>`;
    if (v.type === 'segment') return `<svg class="shape-svg" viewBox="0 0 190 122"><line x1="25" y1="62" x2="165" y2="62" stroke="#4b9fe0" stroke-width="5" stroke-linecap="round"/><circle cx="25" cy="62" r="6" fill="#ffbd48"/><circle cx="165" cy="62" r="6" fill="#ffbd48"/><text x="95" y="46" text-anchor="middle">线段</text></svg>`;
    if (v.type === 'segmentCompare') return `<svg class="shape-svg" viewBox="0 0 190 122"><line x1="25" y1="42" x2="125" y2="42" stroke="#4b9fe0" stroke-width="5" stroke-linecap="round"/><circle cx="25" cy="42" r="5" fill="#ffbd48"/><circle cx="125" cy="42" r="5" fill="#ffbd48"/><text x="75" y="30" text-anchor="middle">${v.a} 厘米</text><line x1="25" y1="82" x2="165" y2="82" stroke="#ff8b61" stroke-width="5" stroke-linecap="round"/><circle cx="25" cy="82" r="5" fill="#ffbd48"/><circle cx="165" cy="82" r="5" fill="#ffbd48"/><text x="95" y="105" text-anchor="middle">比第一条长 ${v.d} 厘米</text></svg>`;
    if (v.type === 'bodyRuler') return `<div class="visual-logic-people"><div class="logic-person"><span>👐</span><b>一庹 · tuǒ</b><small>两臂平伸</small></div><div class="logic-person"><span>🤏</span><b>一拃 · zhǎ</b><small>张开手掌</small></div><div class="logic-person"><span>🚶</span><b>一步 · bù</b><small>两脚之间</small></div><div class="logic-person"><span>🦶</span><b>一脚 · jiǎo</b><small>一只脚长</small></div></div>`;
    if (v.type === 'pictograph') return `<div class="pictograph">${v.labels.map((label, i) => `<div class="pictograph-row"><span>${label}</span><div class="pictograph-icons">${Array.from({ length: v.values[i] }, () => `<span>${v.icon}</span>`).join('')}</div><b>${v.values[i]}</b></div>`).join('')}</div>`;
    return '';
  }

  function clockSvg(h, m) {
    const cx = 60, cy = 60, r = 46;
    const marks = Array.from({ length: 12 }, (_, i) => { const a = (i * 30 - 90) * Math.PI / 180; const r1 = i % 3 === 0 ? 36 : 39, r2 = 42; return `<line x1="${cx + Math.cos(a) * r1}" y1="${cy + Math.sin(a) * r1}" x2="${cx + Math.cos(a) * r2}" y2="${cy + Math.sin(a) * r2}" stroke="${i % 3 === 0 ? '#3e6380' : '#9ab5c8'}" stroke-width="${i % 3 === 0 ? 3 : 2}" stroke-linecap="round"/>`; }).join('');
    const hAngle = (((h % 12) + m / 60) * 30 - 90) * Math.PI / 180, mAngle = (m * 6 - 90) * Math.PI / 180;
    return `<div class="visual-clock"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="49" fill="#fff" stroke="#71a4c8" stroke-width="4"/><circle cx="60" cy="60" r="43" fill="#f8fcff"/>${marks}<line x1="60" y1="60" x2="${60 + Math.cos(hAngle) * 24}" y2="${60 + Math.sin(hAngle) * 24}" stroke="#214660" stroke-width="5" stroke-linecap="round"/><line x1="60" y1="60" x2="${60 + Math.cos(mAngle) * 34}" y2="${60 + Math.sin(mAngle) * 34}" stroke="#4b9fe0" stroke-width="3.5" stroke-linecap="round"/><circle cx="60" cy="60" r="4" fill="#ffbd42"/></svg></div>`;
  }

  function shapeSvg(shape, dims = [], labels = []) {
    const labelText = labels.map((x, i) => `<text x="${shape === 'rectangle' || shape === 'parallelogram' ? (i === 0 ? 88 : 152) : 95}" y="${i === 0 ? (shape === 'rectangle' ? 48 : 99) : i === 1 ? 89 : 40}" text-anchor="middle">${escapeHtml(x)}</text>`).join('');
    const common = 'fill="#fff" stroke="#4b91c4" stroke-width="4" stroke-linejoin="round"';
    let art = '';
    if (shape === 'circle') art = `<circle cx="95" cy="58" r="43" fill="#e9f6ff" stroke="#4b91c4" stroke-width="4"/><line x1="95" y1="58" x2="135" y2="58" stroke="#f09b2f" stroke-width="3"/><circle cx="95" cy="58" r="3" fill="#f09b2f"/><text x="115" y="51" text-anchor="middle">r</text>`;
    else if (shape === 'square') art = `<rect x="52" y="15" width="86" height="86" rx="2" ${common}/>${labelText}`;
    else if (shape === 'rectangle') art = `<rect x="27" y="24" width="136" height="68" rx="2" ${common}/>${labelText}`;
    else if (shape === 'triangle') art = `<polygon points="95,13 27,100 163,100" ${common}/>${labelText}`;
    else if (shape === 'pentagon') art = `<polygon points="95,12 163,60 138,103 52,103 27,60" ${common}/>`;
    else if (shape === 'hexagon') art = `<polygon points="60,18 130,18 163,60 130,102 60,102 27,60" ${common}/>`;
    else if (shape === 'parallelogram') art = `<polygon points="52,20 169,20 138,95 21,95" ${common}/><line x1="52" y1="20" x2="52" y2="95" stroke="#f0a13a" stroke-width="2" stroke-dasharray="4 3"/><text x="90" y="26" text-anchor="middle">${escapeHtml(labels[0] || '')}</text><text x="34" y="61" text-anchor="middle">${escapeHtml(labels[1] || '')}</text>`;
    else if (shape === 'trapezoid') art = `<polygon points="61,18 129,18 170,98 20,98" ${common}/><line x1="95" y1="18" x2="95" y2="98" stroke="#f0a13a" stroke-width="2" stroke-dasharray="4 3"/><text x="95" y="14" text-anchor="middle">${escapeHtml(labels[0] || '')}</text><text x="95" y="112" text-anchor="middle">${escapeHtml(labels[1] || '')}</text><text x="102" y="62" text-anchor="start">${escapeHtml(labels[2] || '')}</text>`;
    else if (shape === 'sphere') art = `<circle cx="95" cy="58" r="43" fill="#e7f5ff" stroke="#4b91c4" stroke-width="4"/><ellipse cx="95" cy="58" rx="43" ry="15" fill="none" stroke="#8db9d8" stroke-width="2"/><ellipse cx="95" cy="58" rx="18" ry="43" fill="none" stroke="#8db9d8" stroke-width="2"/>`;
    else if (shape === 'cube') art = `<polygon points="52,35 118,35 147,15 81,15" fill="#c8e7fa" stroke="#4b91c4" stroke-width="3"/><polygon points="118,35 147,15 147,75 118,96" fill="#9fd1ef" stroke="#4b91c4" stroke-width="3"/><rect x="52" y="35" width="66" height="61" fill="#eaf6fe" stroke="#4b91c4" stroke-width="3"/><text x="95" y="112" text-anchor="middle">${escapeHtml(labels[0] || '')}</text>`;
    else if (shape === 'cuboid') art = `<polygon points="38,38 130,38 159,18 67,18" fill="#c8e7fa" stroke="#4b91c4" stroke-width="3"/><polygon points="130,38 159,18 159,74 130,94" fill="#9fd1ef" stroke="#4b91c4" stroke-width="3"/><rect x="38" y="38" width="92" height="56" fill="#eaf6fe" stroke="#4b91c4" stroke-width="3"/><text x="82" y="109" text-anchor="middle">${escapeHtml(labels[0] || '')}</text><text x="148" y="61" text-anchor="middle">${escapeHtml(labels[1] || '')}</text><text x="147" y="84" text-anchor="middle">${escapeHtml(labels[2] || '')}</text>`;
    else if (shape === 'cylinder') art = `<ellipse cx="95" cy="105" rx="42" ry="12" fill="#a9d7f2" stroke="#4b91c4" stroke-width="3"/><path d="M53 26v79c0 7 19 12 42 12s42-5 42-12V26" fill="#eaf6fe" stroke="#4b91c4" stroke-width="3"/><ellipse cx="95" cy="26" rx="42" ry="12" fill="#c8e7fa" stroke="#4b91c4" stroke-width="3"/>`;
    else art = `<circle cx="95" cy="58" r="42" ${common}/>`;
    return `<svg class="shape-svg" viewBox="0 0 190 122">${art}</svg>`;
  }

  function barsSvg(v) {
    const max = Math.max(1, ...v.values);
    return `<div class="visual-bars"><div class="bars-title">${escapeHtml(v.title || '')}</div><div class="bars-chart">${v.labels.map((label, i) => `<div class="bar-col"><b>${v.values[i]}</b><i style="--h:${Math.max(12, v.values[i] / max * 76)}%"></i><span>${escapeHtml(label)}</span></div>`).join('')}</div></div>`;
  }

  function lineSvg(v) {
    const max = Math.max(...v.values) + 2, min = Math.max(0, Math.min(...v.values) - 2), span = Math.max(1, max - min);
    const pts = v.values.map((val, i) => [38 + i * (300 / Math.max(1, v.values.length - 1)), 92 - (val - min) / span * 62]);
    return `<div class="visual-line"><div class="bars-title">${escapeHtml(v.title || '')}</div><svg class="line-chart" viewBox="0 0 380 120"><line x1="35" y1="94" x2="350" y2="94" stroke="#c7dbe8" stroke-width="2"/><polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#4b9fe0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="#fff" stroke="#4b9fe0" stroke-width="3"/><text x="${p[0]}" y="${p[1] - 10}" text-anchor="middle">${v.values[i]}</text><text x="${p[0]}" y="112" text-anchor="middle">${escapeHtml(v.labels[i])}</text>`).join('')}</svg></div>`;
  }

  function pieChart(v) {
    const colors = ['#4b9fe0', '#ffbf4a', '#58bfa1', '#ef7897'];
    let acc = 0; const parts = v.values.map((val, i) => { const start = acc; acc += val; return `${colors[i % colors.length]} ${start}% ${acc}%`; }).join(',');
    return `<div class="visual-pie-wrap"><div class="visual-pie" style="background:conic-gradient(${parts})"></div><div class="pie-legend">${v.labels.map((l, i) => `<span><i style="background:${colors[i % colors.length]}"></i>${escapeHtml(l)} ${v.values[i]}%</span>`).join('')}</div></div>`;
  }

  function fractionBarHtml(parts, filled) {
    return `<div class="visual-fraction"><div class="fraction-bar">${Array.from({ length: parts }, (_, i) => `<i class="${i < filled ? 'filled' : ''}"></i>`).join('')}</div><b style="font-size:20px">${filled}/${parts}</b></div>`;
  }

  function angleSvg(deg) {
    const rad = deg * Math.PI / 180, x2 = 25 + 110 * Math.cos(rad), y2 = 86 - 78 * Math.sin(rad);
    const arcR = 34, a1 = 0, a2 = -rad, sx = 25 + arcR, sy = 86, ex = 25 + arcR * Math.cos(a2), ey = 86 + arcR * Math.sin(a2);
    return `<div class="visual-angle"><svg viewBox="0 0 180 105"><line x1="25" y1="86" x2="150" y2="86" stroke="#4b91c4" stroke-width="4" stroke-linecap="round"/><line x1="25" y1="86" x2="${x2}" y2="${y2}" stroke="#f0a037" stroke-width="4" stroke-linecap="round"/><path d="M ${sx} ${sy} A ${arcR} ${arcR} 0 ${deg > 160 ? 0 : 0} 0 ${ex} ${ey}" fill="none" stroke="#e46f83" stroke-width="3"/><circle cx="25" cy="86" r="4" fill="#395e7a"/><text x="65" y="76" font-size="11" font-weight="800" fill="#cb5f73">${deg}°</text></svg><span>两条边张开的大小就是角的大小</span></div>`;
  }

  function triangleAnglesSvg(a, b) {
    return `<svg class="shape-svg" viewBox="0 0 190 122"><polygon points="95,12 22,103 168,103" fill="#eaf6fe" stroke="#4b91c4" stroke-width="4" stroke-linejoin="round"/><path d="M77 89 Q95 79 113 89" fill="none" stroke="#f0a13a" stroke-width="3"/><text x="70" y="82" text-anchor="middle">${a}°</text><text x="120" y="82" text-anchor="middle">${b}°</text><text x="95" y="50" text-anchor="middle" font-size="14" font-weight="900" fill="#e46f83">?</text></svg>`;
  }

  function dotsTriangle(k) {
    return `<div class="visual-dots" style="width:220px;flex-direction:column;align-items:center;gap:3px">${Array.from({ length: k }, (_, r) => `<div style="display:flex;gap:4px">${Array.from({ length: r + 1 }, () => '<i></i>').join('')}</div>`).join('')}</div>`;
  }

  function squareArray(k) {
    const colors = ['#ffbf4c', '#4b9fe0', '#58bfa1', '#ef7897', '#8a78e6'];
    return `<div class="visual-dots square" style="--k:${k};grid-template-columns:repeat(${k},13px)">${Array.from({ length: k * k }, (_, i) => `<i style="--color:${colors[Math.floor(i / k) % colors.length]}"></i>`).join('')}</div>`;
  }

  function numberLine(v) {
    const values = []; for (let i = v.min; i <= v.max; i += 2) values.push(i);
    const span = v.max - v.min;
    return `<div class="visual-numberline"><div class="numberline-track">${values.map((n) => `<span>${n}</span>`).join('')}${v.marks.map((m) => `<div class="numberline-mark" style="left:${(m - v.min) / span * 100}%">${m}</div>`).join('')}</div></div>`;
  }

  function solidSvg(v) {
    if (v.shape === 'cone') return `<div class="visual-solid"><svg viewBox="0 0 170 120"><ellipse cx="85" cy="95" rx="42" ry="13" fill="#b9dff5" stroke="#4b91c4" stroke-width="3"/><path d="M85 10 L43 95 A42 13 0 0 0 127 95 Z" fill="#eaf6fe" stroke="#4b91c4" stroke-width="3"/><line x1="85" y1="10" x2="85" y2="95" stroke="#f0a13a" stroke-width="2" stroke-dasharray="4 3"/><text x="92" y="57" class="solid-label">高 ${v.h}</text><text x="106" y="106" class="solid-label">r=${v.r}</text></svg></div>`;
    return `<div class="visual-solid"><svg viewBox="0 0 170 120"><ellipse cx="85" cy="96" rx="42" ry="12" fill="#add9f2" stroke="#4b91c4" stroke-width="3"/><path d="M43 26v70c0 7 19 12 42 12s42-5 42-12V26" fill="#eaf6fe" stroke="#4b91c4" stroke-width="3"/><ellipse cx="85" cy="26" rx="42" ry="12" fill="#c7e6f9" stroke="#4b91c4" stroke-width="3"/><line x1="85" y1="26" x2="127" y2="26" stroke="#f0a13a" stroke-width="3"/><line x1="85" y1="26" x2="127" y2="96" stroke="#f0a13a" stroke-width="2" stroke-dasharray="4 3"/><text x="106" y="21" class="solid-label">r=${v.r}</text><text x="132" y="66" class="solid-label">h=${v.h}</text></svg></div>`;
  }

  function rotationSvg(deg, dir) {
    const counterClockwise = dir === '逆时针';
    const arc = counterClockwise ? 'M78 20 A38 38 0 0 0 46 39' : 'M78 20 A38 38 0 0 1 110 39';
    const arrow = counterClockwise ? '48,29 38,45 55,43' : '108,29 118,45 101,43';
    return `<div class="visual-angle"><svg viewBox="0 0 180 105"><circle cx="78" cy="58" r="38" fill="#eef8fe" stroke="#b4d3e8" stroke-width="3"/><path d="${arc}" fill="none" stroke="#f0a13a" stroke-width="6" stroke-linecap="round"/><polygon points="${arrow}" fill="#f0a13a"/><circle cx="78" cy="58" r="5" fill="#4b91c4"/><text x="78" y="74" text-anchor="middle" font-size="11" font-weight="900" fill="#456b88">O</text></svg><span>绕点 O ${counterClockwise ? '逆时针' : dir === '顺时针' ? '顺时针' : ''}旋转 ${deg}°</span></div>`;
  }

  function cubesHtml(v) {
    const [rows, cols] = v.grid; const topCount = v.second !== undefined ? v.second : 1;
    const top = Array.from({ length: cols }, (_, i) => `<span class="cube ${i < topCount ? '' : 'empty'}" style="width:24px;height:24px;margin:0 1px;opacity:.92">■</span>`).join('');
    const bottom = Array.from({ length: cols }, () => '<span class="cube">■</span>').join('');
    return `<div class="visual-cubes">${rows > 1 ? `<div class="cube-row">${top}</div>` : ''}<div class="cube-row">${bottom}</div></div>`;
  }

  function arrayHtml(v) {
    if (v.hidden) return `<div style="display:flex;align-items:center;gap:12px;font-size:23px;font-weight:900;color:#3d78a6"><span class="coin-card">${v.rows > 12 ? '多位数' : v.rows}</span><span>×</span><span class="coin-card">${v.cols > 12 ? '多位数' : v.cols}</span><span>=</span><span class="coin-card" style="background:#fff1c9">?</span></div>`;
    const colors = ['#ffbe48', '#ef7272', '#57b9a0', '#559fe0', '#927ae5'];
    return `<div class="visual-array">${Array.from({ length: Math.min(v.rows, 8) }, (_, r) => `<div class="array-row">${Array.from({ length: Math.min(v.cols, 10) }, () => `<i class="array-dot" style="--c:${colors[r % colors.length]}"></i>`).join('')}</div>`).join('')}</div>`;
  }

  function circleSvg(v) {
    return `<div class="visual-solid"><svg viewBox="0 0 170 120"><circle cx="85" cy="60" r="47" fill="#eef8fe" stroke="#4b91c4" stroke-width="4"/>${v.show === 'diameter' ? `<line x1="38" y1="60" x2="132" y2="60" stroke="#f0a13a" stroke-width="3"/><text x="85" y="52" text-anchor="middle" class="solid-label">d = ${v.r * 2}</text>` : `<line x1="85" y1="60" x2="132" y2="60" stroke="#f0a13a" stroke-width="3"/><circle cx="85" cy="60" r="4" fill="#f0a13a"/><text x="109" y="52" text-anchor="middle" class="solid-label">r = ${v.r}</text>`}</svg></div>`;
  }

  function compassHtml() {
    return `<div class="visual-compass"><span>西北</span><span>北</span><span>东北</span><span>西</span><span class="compass-center">A</span><span>东</span><span>西南</span><span>南</span><span>东南</span></div>`;
  }


  var supportedTypes = Object.freeze([
    'objects', 'sequence', 'twoGroups', 'numberSequence', 'place', 'place4', 'clock', 'money',
    'shape', 'logicPeople', 'venn', 'bars', 'table', 'line', 'pie', 'fractionBar', 'fractionCompare',
    'grid', 'compass', 'angle', 'triangleAngles', 'dotsTriangle', 'squareArray', 'numberLine', 'solid',
    'rotation', 'motion', 'balls', 'chickenRabbit', 'cubes', 'array', 'circle', 'ruler', 'segment',
    'segmentCompare', 'bodyRuler', 'pictograph',
  ]);

  window.MathVisuals = Object.freeze({
    render: renderVisual,
    supportedTypes: supportedTypes,
    has: function (type) { return supportedTypes.indexOf(type) !== -1; },
  });
})();
