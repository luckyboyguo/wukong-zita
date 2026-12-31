// 音效播放：InnerAudioContext (wx/tt) / HTMLAudio (浏览器)
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var AU = {};
  var isWx = typeof wx !== 'undefined';
  var isTt = typeof tt !== 'undefined';
  var platform = isWx ? wx : (isTt ? tt : null);
  var cache = {};

  AU.play = function (name) {
    try {
      if (platform && platform.createInnerAudioContext) {
        if (!cache[name]) {
          var ctx = platform.createInnerAudioContext();
          ctx.src = 'audio/' + name + '.wav';
          cache[name] = ctx;
        }
        cache[name].stop();
        cache[name].play();
      } else if (typeof Audio !== 'undefined') {
        var a = new Audio('audio/' + name + '.wav');
        a.play().catch(function () {});
      }
    } catch (e) { /* 静默失败，不影响游戏逻辑 */ }
  };

  ZY.audio = AU;
})();