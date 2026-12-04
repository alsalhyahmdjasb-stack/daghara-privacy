/* 📲 نسخة الويب فقط: تسجيل الكاش، زر «نسخة جديدة»، وتلميح التثبيت على الآيفون */
(function () {
  var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  function bar(html, onTap, onClose) {
    var b = document.createElement('div');
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(58px + env(safe-area-inset-bottom));z-index:1940;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:18px;border:1px solid #E5B93C;background:linear-gradient(135deg,#14020F,#6B1153);color:#F7E6F1;font:800 14px/1.7 Cairo,sans-serif;box-shadow:0 12px 34px rgba(0,0,0,.45)';
    var t = document.createElement('div'); t.style.flex = '1'; t.innerHTML = html; b.appendChild(t);
    if (onTap) t.onclick = function () { onTap(b); };
    var x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', 'إغلاق');
    x.style.cssText = 'border:0;border-radius:11px;width:34px;height:34px;background:rgba(255,255,255,.14);color:#fff;font-size:15px';
    x.onclick = function () { b.remove(); if (onClose) onClose(); }; b.appendChild(x); document.body.appendChild(b); return b;
  }
  if ('serviceWorker' in navigator) window.addEventListener('load', function () {
    var asked = false, going = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (going) { going = false; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      function offer() {
        if (asked || !reg.waiting || !navigator.serviceWorker.controller) return; asked = true;
        bar('🎉 نسخة جديدة جاهزة — <u>اضغط للتحديث</u>', function () { going = true; if (reg.waiting) reg.waiting.postMessage('skip'); else location.reload(); });
      }
      offer();
      reg.addEventListener('updatefound', function () { var w = reg.installing; if (w) w.addEventListener('statechange', function () { if (w.state === 'installed') offer(); }); });
      /* الآيفون يُبقي التطبيق مفتوحاً أياماً: نفحص عند الرجوع إليه، مرة كل ساعة كحد أقصى */
      var last = Date.now(); document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); reg.update().catch(function () {}); } });
    }).catch(function (e) { console.warn('sw', e); });
  });
  try {
    if (ios && !standalone && !localStorage.getItem('daghara_a2hs')) setTimeout(function () {
      bar('📲 أضفه لشاشتك كتطبيق: زر المشاركة <b>⬆️</b> ثم «إضافة إلى الشاشة الرئيسية»', null, function () { localStorage.setItem('daghara_a2hs', '1'); });
    }, 9000);
  } catch (e) {}
})();
