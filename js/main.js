// 主循环、场景状态机、地图绘制、输入处理
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var A = ZY.adapter, C = ZY.C, R = ZY.R, M = ZY.Map, UI = ZY.UI;
  var Board = ZY.Board, Enemies = ZY.Enemies, Battle = ZY.Battle, AiM = ZY.AI;
  var Rank = ZY.Rank, NAN81 = ZY.NAN81;

  var canvas = A.createCanvas();
  var ctx = canvas.getContext('2d');
  var sysInfo = A.getSystemInfoSync();
  canvas.width = sysInfo.windowWidth;
  canvas.height = sysInfo.windowHeight;
  A.canvasInstance = canvas;

  var rankState = Rank.load();
  var gameState = {
    mantou: C.ECON.startMantou,
    hearts: C.ECON.hearts,
    aiHearts: C.ECON.hearts,
    wave: 1,
    bench: [],
    units: [],
    enemies: [],
    recruitCount: 0,
    t: 0
  };

  var lastTime = 0;

  function loop(now) {
    var dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    gameState.t += dt;
    update(dt);
    draw();
    A.requestAnimationFrame(loop);
  }

  function update(dt) {
    if (UI.scene !== 'battle') return;
    gameState.enemies = Enemies.update(gameState.enemies, [], dt, function (en) {
      if (en.side === 'player') gameState.hearts--;
      else gameState.aiHearts--;
    });
    Battle.update(gameState.units, gameState.enemies, dt, null, null);

    if (gameState.hearts <= 0 || gameState.aiHearts <= 0 || gameState.wave > C.MAX_WAVE) {
      var win = gameState.aiHearts <= 0 || (gameState.wave > C.MAX_WAVE && gameState.hearts > gameState.aiHearts);
      if (win) Rank.onWin(rankState); else Rank.onLose(rankState);
      UI.scene = 'settle';
      UI._lastWin = win;
    }
  }

  function draw() {
    var w = canvas.width, h = canvas.height;
    if (UI.scene === 'start') {
      UI.drawStart(ctx, w, h);
    } else if (UI.scene === 'battle') {
      R.paper(ctx, w, h);
      UI.drawHUD(ctx, w, h, gameState);
    } else if (UI.scene === 'nanRoad') {
      var curIdx = NAN81.getCurrentNanIndex(rankState.rankIdx, rankState.subLevelIdx);
      UI.drawNanRoadScene(ctx, w, h, curIdx);
    } else if (UI.scene === 'settle') {
      R.paper(ctx, w, h);
      UI.drawSettle(ctx, w, h, UI._lastWin, Rank.label(rankState));
    }
  }

  A.onTouchStart(function (e) {
    var t = e.touches && e.touches[0]; if (!t) return;
    var x = t.clientX, y = t.clientY;
    var w = canvas.width, h = canvas.height;

    if (UI.scene === 'start') {
      if (R.inside({ x: w / 2 - 90, y: h * 0.55, w: 180, h: 60 }, x, y)) {
        M.randomTheme();
        UI.scene = 'battle';
      } else if (R.inside({ x: w / 2 - 90, y: h * 0.65, w: 180, h: 60 }, x, y)) {
        UI.scene = 'nanRoad';
      }
    } else if (UI.scene === 'nanRoad') {
      if (R.inside({ x: w / 2 - 70, y: h - 90, w: 140, h: 50 }, x, y)) {
        UI.scene = 'start';
      } else {
        var idx = R.hitTestNanRoad(x, y - 70);
        if (idx) {
          var info = NAN81.getNanInfo(idx);
          if (info && A.isMiniGame === false) console.log('第' + info.globalIndex + '难 · ' + info.name);
        }
      }
    } else if (UI.scene === 'settle') {
      if (R.inside({ x: w / 2 - 90, y: h * 0.6, w: 180, h: 56 }, x, y)) {
        UI.scene = 'start';
        gameState.wave = 1; gameState.hearts = C.ECON.hearts; gameState.aiHearts = C.ECON.hearts;
        gameState.mantou = C.ECON.startMantou; gameState.units = []; gameState.enemies = [];
      }
    }
  });

  var isBotMode = (typeof location !== 'undefined' && location.search.indexOf('bot=1') >= 0);
  if (isBotMode) {
    console.log('挂机调试模式已启用');
  }

  A.requestAnimationFrame(loop);
})();