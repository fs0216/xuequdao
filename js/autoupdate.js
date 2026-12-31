(function () {
  'use strict';

  var VERSION = '2026.12.30.25';
  var registration = null;
  var checking = false;
  var reloading = false;
  var pendingVersion = '';
  var pendingNotes = [];
  var hadController = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);
  var isTop = window.top === window;

  function $(selector) { return document.querySelector(selector); }

  function normalizeNotes(notes) {
    if (Array.isArray(notes)) return notes.map(function (item) { return String(item); }).filter(Boolean).slice(0, 8);
    return notes ? [String(notes)] : [];
  }

  function applyUpdate(version) {
    if (reloading) return;
    reloading = true;
    pendingVersion = String(version || pendingVersion || VERSION);
    sessionStorage.setItem('math-auto-reloaded', pendingVersion);
    var prompt = $('#updatePrompt'); if (prompt) prompt.hidden = true;
    function refresh() {
      if (isTop) window.location.reload();
      else window.top.postMessage({ type: 'MATH_APPLY_UPDATE', version: pendingVersion }, window.location.origin);
    }
    if (registration) {
      registration.update().then(function () {
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        setTimeout(refresh, 900);
      }).catch(function () { setTimeout(refresh, 250); });
    } else setTimeout(refresh, 150);
  }

  function snooze(version) {
    var prompt = $('#updatePrompt'); if (prompt) prompt.hidden = true;
    try { sessionStorage.setItem('math-update-snoozed', JSON.stringify({ version: version, until: Date.now() + 600000 })); } catch (_) {}
  }

  function isSnoozed(version) {
    try {
      var data = JSON.parse(sessionStorage.getItem('math-update-snoozed') || '{}');
      return data.version === version && Number(data.until) > Date.now();
    } catch (_) { return false; }
  }

  function showUpdate(version, notes) {
    pendingVersion = String(version || '');
    pendingNotes = normalizeNotes(notes);
    if (!pendingNotes.length) pendingNotes = ['页面资源已经更新，点击立即更新后加载最新功能。'];
    var prompt = $('#updatePrompt');
    if (!prompt) { applyUpdate(pendingVersion); return; }
    $('#updatePromptTitle').textContent = '发现新版本 · ' + pendingVersion;
    $('#updatePromptIntro').textContent = '本次更新内容已准备好。点击“立即更新并刷新”后会自动加载新版本。';
    $('#updateNotes').innerHTML = pendingNotes.map(function (note) { var li = document.createElement('li'); li.textContent = note; return li.outerHTML; }).join('');
    prompt.hidden = false;
  }

  function bindPrompt() {
    var now = $('#updateNowBtn');
    if (now) now.addEventListener('click', function () { applyUpdate(pendingVersion); });
    var later = $('#updateLaterBtn');
    if (later) later.addEventListener('click', function () { snooze(pendingVersion); });
    var close = $('#updatePromptClose');
    if (close) close.addEventListener('click', function () { snooze(pendingVersion); });
  }

  window.addEventListener('message', function (event) {
    if (event.origin !== window.location.origin || !event.data) return;
    if (event.data.type === 'MATH_APPLY_UPDATE') applyUpdate(String(event.data.version || ''));
    if (event.data.type === 'MATH_UPDATE_AVAILABLE' && isTop) showUpdate(String(event.data.version || ''), event.data.notes);
  });

  async function fetchVersion(url) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 4500);
    try {
      var response = await fetch(url, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) return null;
      var data = await response.json();
      return { version: String(data.version || ''), notes: normalizeNotes(data.notes) };
    } catch (_) { return null; } finally { clearTimeout(timer); }
  }

  function presentUpdate(version, notes) {
    if (isTop) showUpdate(version, notes);
    else window.top.postMessage({ type: 'MATH_UPDATE_AVAILABLE', version: version, notes: normalizeNotes(notes) }, window.location.origin);
  }

  async function checkNow() {
    if (checking || reloading) return false;
    checking = true;
    try {
      var stamp = Date.now();
      var results = await Promise.all([
        fetchVersion('version.json?ts=' + stamp),
        fetchVersion('https://raw.githubusercontent.com/fs0216/xuequdao/main/version.json?ts=' + stamp)
      ]);
      results.sort(function (a, b) { return String((b && b.version) || '').localeCompare(String((a && a.version) || '')); });
      var remote = results[0];
      if (remote && remote.version && remote.version !== VERSION) {
        if (!isSnoozed(remote.version)) presentUpdate(remote.version, remote.notes);
        return true;
      }
    } catch (_) {}
    try {
      if (registration) {
        await registration.update();
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    } catch (_) {}
    finally { checking = false; }
    return false;
  }

  async function start() {
    bindPrompt();
    if (!location.protocol.startsWith('http')) return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) { hadController = true; return; }
        if (pendingVersion) showUpdate(pendingVersion, pendingNotes);
        else showUpdate('新版本', ['页面资源已经更新，点击立即更新即可加载最新功能。']);
      });
      try {
        registration = await navigator.serviceWorker.register('sw.js?v=25', { updateViaCache: 'none' });
        registration.update();
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch (_) {}
    }
    checkNow();
    setInterval(checkNow, 10000);
    window.addEventListener('online', checkNow);
    window.addEventListener('focus', checkNow);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') checkNow(); });
  }

  window.MathAutoUpdate = { version: VERSION, checkNow: checkNow, applyUpdate: applyUpdate, showUpdate: showUpdate };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
