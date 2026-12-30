(function () {
  'use strict';

  var VERSION = '2026.12.30.21';
  var registration = null;
  var checking = false;
  var reloading = false;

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

  async function checkNow() {
    if (checking || reloading) return false;
    checking = true;
    try {
      const response = await fetch('version.json?ts=' + Date.now(), { cache: 'no-store' });
      if (!response.ok) return false;
      const data = await response.json();
      const remoteVersion = String(data.version || '');
      if (remoteVersion && remoteVersion !== VERSION) {
        reloadApp(remoteVersion);
        return true;
      }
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
      try {
        registration = await navigator.serviceWorker.register('sw.js?v=21', { updateViaCache: 'none' });
        registration.update();
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch (_) { /* 自动更新失败不影响正常使用 */ }
    }
    checkNow();
    setInterval(checkNow, 20000);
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
