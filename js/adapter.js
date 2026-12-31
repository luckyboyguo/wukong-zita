// 平台适配层：wx.* / tt.* / 浏览器 统一接口
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var A = {};

  var isWx = typeof wx !== 'undefined';
  var isTt = typeof tt !== 'undefined';
  var platform = isWx ? wx : (isTt ? tt : null);

  A.isMiniGame = !!platform;

  A.getSystemInfoSync = function () {
    if (platform && platform.getSystemInfoSync) return platform.getSystemInfoSync();
    return { windowWidth: window.innerWidth, windowHeight: window.innerHeight, pixelRatio: window.devicePixelRatio || 1 };
  };

  A.createCanvas = function () {
    if (platform && platform.createCanvas) return platform.createCanvas();
    return document.createElement('canvas');
  };

  A.createOffCanvas = function (w, h) {
    var c = A.createCanvas();
    c.width = w; c.height = h;
    return c;
  };

  A.getStorageSync = function (key) {
    if (platform && platform.getStorageSync) { try { return platform.getStorageSync(key); } catch (e) { return null; } }
    try { return localStorage.getItem(key); } catch (e) { return null; }
  };

  A.setStorageSync = function (key, val) {
    if (platform && platform.setStorageSync) { try { platform.setStorageSync(key, val); } catch (e) {} return; }
    try { localStorage.setItem(key, val); } catch (e) {}
  };

  A.onTouchStart = function (cb) {
    if (platform && platform.onTouchStart) return platform.onTouchStart(cb);
    document.addEventListener('mousedown', function (e) {
      cb({ touches: [{ clientX: e.clientX, clientY: e.clientY }] });
    });
    document.addEventListener('touchstart', function (e) { cb(e); }, { passive: true });
  };
  A.onTouchMove = function (cb) {
    if (platform && platform.onTouchMove) return platform.onTouchMove(cb);
    document.addEventListener('mousemove', function (e) {
      if (e.buttons === 1) cb({ touches: [{ clientX: e.clientX, clientY: e.clientY }] });
    });
    document.addEventListener('touchmove', function (e) { cb(e); }, { passive: true });
  };
  A.onTouchEnd = function (cb) {
    if (platform && platform.onTouchEnd) return platform.onTouchEnd(cb);
    document.addEventListener('mouseup', function (e) {
      cb({ changedTouches: [{ clientX: e.clientX, clientY: e.clientY }] });
    });
    document.addEventListener('touchend', function (e) { cb(e); }, { passive: true });
  };

  A.requestAnimationFrame = function (cb) {
    if (typeof requestAnimationFrame !== 'undefined') return requestAnimationFrame(cb);
    if (platform && platform.requestAnimationFrame) return platform.requestAnimationFrame(cb);
    return setTimeout(cb, 16);
  };

  A.canvasInstance = null;

  ZY.adapter = A;
})();