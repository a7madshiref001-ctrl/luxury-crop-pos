/* لو النت قطع والصفحة اتفتحت من جديد، الكاشير يفتح من آخر نسخة على الجهاز */
if ('serviceWorker' in navigator && /\/(pos|luxury-crop-pos)\//.test(location.pathname)) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}

/* تحديث تلقائي (v35): كل جهاز بيسأل كل دقيقة عن رقم آخر إصدار (version.json)، فأي إصلاح جديد بيوصل لوحده
   من غير ما حد في المحل يعمل ريفريش.
   - جوال المدير وصفحة الدخول وشاشة العميل: بتتحدّث لوحدها أول ما الجهاز يبقى فاضي (مفيش حد بيكتب ولا نافذة مفتوحة).
   - الكاشير والباريستا والمطبخ والكشك: فيهم جرس الطلبات، والمتصفح بيقفل الصوت بعد أي إعادة تحميل لحد أول ضغطة —
     فمابيتحدّثوش لوحدهم وفيه شغل. بيظهر زرار صغير «تحديث جديد» يضغط عليه الموظف، ولو محدش ضغط بيتحدّثوا لوحدهم
     بين 4 و6 الفجر (بتوقيت الرياض) والمحل قافل. */
(function () {
  'use strict';
  var me = document.currentScript;
  var mv = me && /[?&]v=(\d+)/.exec(me.src || '');
  var V = mv ? Number(mv[1]) : 0;
  if (!V || !window.fetch || !(/\/(pos|luxury-crop-pos)\//.test(location.pathname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) return;
  var page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
  var HARD = page === 'app' || page === 'kds'; // صفحات فيها جرس طلبات
  // الكشك: بيتحدّث لوحده بس بعد 3 دقايق من غير لمس (بيكون رجع لشاشة البداية) ومفيش نافذة مفتوحة
  var NEED = page === 'kiosk' ? 180000 : 8000;
  var lastInput = Date.now();
  ['pointerdown', 'keydown', 'touchstart', 'input', 'wheel'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastInput = Date.now(); }, { passive: true, capture: true });
  });
  function cartBusy() {
    try {
      var D = window.DARJ; var c = D && D.readCart && D.readCart();
      return !!(c && ((c.lines && c.lines.length) || (c.stage && c.stage !== 'idle')));
    } catch (e) { return false; }
  }
  function busy() {
    if (document.querySelector('.ovl, .ksheet, .kidle')) return true; // نافذة مفتوحة (دفع، إقفال وردية، سلة الكشك…)
    var w = document.getElementById('rmWait'); if (w && !w.hidden) return true;
    var a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)) return true;
    return page === 'app' && cartBusy();
  }
  var tries = {};
  try { tries = JSON.parse(sessionStorage.getItem('darj:upd') || '{}') || {}; } catch (e) { tries = {}; }
  // الصفحة الجديدة بتتجهّز في ذاكرة الجهاز الأول، عشان إعادة التحميل ماتفتحش النسخة القديمة لو النت بطيء
  function warm(nv) {
    var n = 0, url = location.pathname;
    return new Promise(function (ok) {
      (function f() {
        fetch(url, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (t) {
          if (t.indexOf('?v=' + nv + '"') >= 0 || ++n >= 4) ok(); else setTimeout(f, 3000);
        }).catch(function () { if (++n >= 4) ok(); else setTimeout(f, 3000); });
      })();
    });
  }
  var going = false;
  function go(nv) {
    if (going) return;
    if (tries.v === nv && tries.n >= 3 && Date.now() - tries.at < 15 * 60000) return; // مايدخلش في لفّة إعادة تحميل
    going = true;
    tries = { v: nv, n: (tries.v === nv ? tries.n || 0 : 0) + 1, at: Date.now() };
    try { sessionStorage.setItem('darj:upd', JSON.stringify(tries)); } catch (e) { /* */ }
    warm(nv).then(function () { location.reload(); });
  }
  var want = 0, bar = null;
  function showBar() {
    if (bar || !document.body) return;
    var css = document.createElement('style');
    css.textContent = '.darj-upd{position:fixed;left:50%;bottom:calc(76px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:8px;padding:7px 14px;border:0;border-radius:999px;background:#111;color:#f4f0e8;font:inherit;font-size:12px;line-height:1.25;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.22);cursor:pointer;text-align:start;-webkit-tap-highlight-color:transparent}'
      + '.darj-upd i{width:7px;height:7px;border-radius:50%;background:#d6342c;flex:none}.darj-upd b{font-weight:700}.darj-upd small{opacity:.75;font-size:11px}';
    document.head.appendChild(css);
    bar = document.createElement('button');
    bar.type = 'button';
    bar.className = 'darj-upd';
    bar.setAttribute('dir', 'rtl');
    bar.innerHTML = '<i></i><b lang="en">New version</b><small>اضغط للتحديث</small>';
    bar.addEventListener('click', function () {
      if (page === 'app' && cartBusy()) {
        if (window.DARJ && DARJ.toast) DARJ.toast('خلّص الطلب الحالي الأول', 'التحديث بياخد ثانيتين بعد ما السلة تفضى', { ic: 'alert' });
        return;
      }
      bar.querySelector('small').textContent = 'جارٍ التحديث…';
      go(want);
    });
    document.body.appendChild(bar);
  }
  function riyadhHour() {
    try { return Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Riyadh' }).format(new Date())); } catch (e) { return -1; }
  }
  function tick() {
    if (!want || going) return;
    var idle = Date.now() - lastInput;
    if (HARD) {
      showBar();
      var h = riyadhHour();
      if (h >= 4 && h < 6 && idle > 120000 && !busy()) go(want);
      return;
    }
    if (busy()) return;
    if ((document.visibilityState === 'hidden' && page !== 'kiosk') || idle > NEED) go(want);
  }
  var checking = false;
  function check() {
    if (checking || going || navigator.onLine === false) return;
    checking = true;
    fetch('version.json', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var nv = j ? Number(j.v) : 0;
      if (nv > V) want = nv;
    }).catch(function () { /* */ }).then(function () { checking = false; tick(); });
  }
  setTimeout(check, 15000);
  setInterval(check, 60000);
  setInterval(tick, 5000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
  window.addEventListener('online', function () { setTimeout(check, 2000); });
  window.DARJ_UPDATE = { check: check, get want() { return want; }, V: V }; // للاختبار
})();
