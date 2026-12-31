(function () {
  'use strict';

  var VERSION = '2026.12.30.24';
  var registration = null;
  var checking = false;
  var reloading = false;
  var hadController = Boolean(navigator.serviceWorker && navigator.serviceWorker.controller);

  function reloadApp(version) {
    if (reloading || sessionStorage.getItem('math-auto-reloaded') === version) return;
    reloading = true;
    sessionStorage.setItem('math-auto-reloaded', version);
    if (window.top === window) window.location.reload();
    else window.top.postMessage({ type: 'MATH_AUTO_REFRESH', version: version }, window.location.origin);
  }

  window.addEventListener('message', function (event) {
    if (event.origin !== window.location.origin || !event.data || event.data.type !== 'MATH_AUTO_REFRESH') return;
    reloadApp(String(event.data.version || ''));
  });

  async function fetchVersion(url) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 4500);
    try {
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) return '';
      const data = await response.json();
      return String(data.version || '');
    } catch (_) {
      return '';
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkNow() {
    if (checking || reloading) return false;
    checking = true;
    try {
      const stamp = Date.now();
      const versions = await Promise.all([
        fetchVersion('version.json?ts=' + stamp),
        fetchVersion('https://raw.githubusercontent.com/fs0216/xuequdao/main/version.json?ts=' + stamp),
      ]);
      const remoteVersion = versions.filter(Boolean).sort().pop() || '';
      if (remoteVersion && remoteVersion !== VERSION) {
        reloadApp(remoteVersion);
        return true;
      }
    } catch (_) { /* 继续尝试更新 Service Worker */ }
    try {
      if (registration) {
        await registration.update();
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    } catch (_) {
      // 离线或网络不稳定时继续使用当前页面，下次检查再重试。
    } finally {
      checking = false;
    }
    return false;
  }

  async function start() {
    if (!location.protocol.startsWith('http')) return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) { hadController = true; return; }
        reloadApp('sw-' + VERSION + '-' + Date.now());
      });
      try {
        registration = await navigator.serviceWorker.register('sw.js?v=24', { updateViaCache: 'none' });
        registration.update();
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch (_) { /* 自动更新失败不影响正常使用 */ }
    }
    checkNow();
    setInterval(checkNow, 10000);
    window.addEventListener('online', checkNow);
    window.addEventListener('focus', checkNow);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') checkNow();
    });
  }

  window.MathAutoUpdate = { version: VERSION, checkNow: checkNow };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
