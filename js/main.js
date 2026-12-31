// 主循环、布局、地图绘制、触摸交互（征兵/拖拽布阵/合并）、波次驱动、AI对手、场景状态机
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
  var DPR = sysInfo.pixelRatio || 1;
  var VW = sysInfo.windowWidth, VH = sysInfo.windowHeight;
  canvas.width = Math.floor(VW * DPR);
  canvas.height = Math.floor(VH * DPR);
  if (canvas.style) { canvas.style.width = VW + 'px'; canvas.style.height = VH + 'px'; }
  ctx.scale(DPR, DPR);
  A.canvasInstance = canvas;

  // ---- 布局常量（CSS 逻辑像素，禁止与物理像素混用）----
  var HUD_H = 56, BENCH_H = 118, MAP_PAD = 8;
  var L = ZY.L = {
    mapX: 0, mapY: 0, cell: 40,
    bench: { x: 0, y: 0, slotW: 0, slotH: 0, gap: 10 },
    recruitBtn: { x: 0, y: 0, w: 88, h: 56 },
    pauseBtn: { x: 0, y: 0, w: 44, h: 44 },
    hudH: HUD_H, benchH: BENCH_H
  };

  function layout() {
    var w = VW, h = VH;
    var availH = h - HUD_H - BENCH_H - MAP_PAD * 2;
    L.cell = Math.floor(Math.min((w - MAP_PAD * 2) / M.COLS, availH / M.ROWS));
    L.mapX = Math.floor((w - L.cell * M.COLS) / 2);
    L.mapY = Math.floor(HUD_H + MAP_PAD + (availH - L.cell * M.ROWS) / 2);
    // 备战席：5 卡槽 + 征兵按钮
    var btnW = 88, gap = L.bench.gap;
    var slotsW = w - 24 - btnW - gap - 4 * gap;
    L.bench.y = h - BENCH_H + 14;
    L.bench.slotW = Math.floor(slotsW / 5);
    L.bench.slotH = BENCH_H - 34;
    L.bench.x = 12;
    L.recruitBtn = { x: w - 12 - btnW, y: L.bench.y + (L.bench.slotH - 56) / 2, w: btnW, h: 56 };
    L.pauseBtn = { x: w - 56, y: 8, w: 44, h: 44 };
  }

  // ---- 对局状态 ----
  var rankState = Rank.load();
  var G = null;
  var isBotMode = (typeof location !== 'undefined' && location.search.indexOf('bot=1') >= 0);

  function newGame() {
    M.randomTheme();
    layout();
    G = {
      mantou: C.ECON.startMantou,
      hearts: C.ECON.hearts,
      aiHearts: C.ECON.hearts,
      aiMantou: C.ECON.startMantou,
      wave: 0,
      waveState: 'rest',
      restT: 3,
      bench: [null, null, null, null, null],
      units: [],
      enemies: [],
      recruitCount: 0,
      drag: null,
      paused: false,
      over: false,
      shakeP: 0,
      shakeE: 0,
      aiTimer: 2,
      pathCache: null,
      t: 0
    };
    cachePaths();
    UI.scene = 'battle';
  }

  // 路径像素点与累计长度缓存（供敌人插值行进）
  function cachePaths() {
    function build(side) {
      var pts = M.pathPoints(side);
      var cum = [0];
      for (var i = 1; i < pts.length; i++) {
        cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      }
      return { pts: pts, cum: cum, total: cum[cum.length - 1] };
    }
    G.pathCache = { p: build('p'), e: build('e') };
  }

  function pointAt(cache, dist) {
    if (dist <= 0) return cache.pts[0];
    if (dist >= cache.total) return cache.pts[cache.pts.length - 1];
    var i = 1;
    while (cache.cum[i] < dist) i++;
    var t = (dist - cache.cum[i - 1]) / (cache.cum[i] - cache.cum[i - 1]);
    var a = cache.pts[i - 1], b = cache.pts[i];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  function unitAt(c, r) {
    for (var i = 0; i < G.units.length; i++) {
      if (G.units[i].c === c && G.units[i].r === r) return G.units[i];
    }
    return null;
  }

  function placeUnit(card, side, c, r) {
    var center = M.cellCenter(c, r);
    var u = {
      kind: card.kind === 'g' ? 'g' : 's',
      ch: card.ch || (card.name ? card.name[0] : ''),
      name: card.name || null,
      lv: card.lv || 1,
      side: side, c: c, r: r,
      x: center.x, y: center.y,
      cooldown: 0.3, attackT: 0, weaponDmg: 0
    };
    G.units.push(u);
    return u;
  }

  // ---- 波次驱动 ----
  function startWave() {
    G.wave++;
    G.enemies = G.enemies
      .concat(Enemies.spawnWave(G.wave, 'p'))
      .concat(Enemies.spawnWave(G.wave, 'e'));
    G.waveState = 'fighting';
  }

  function endMatch(win) {
    G.over = true;
    if (win) Rank.onWin(rankState); else Rank.onLose(rankState);
    UI._lastWin = win;
    UI.scene = 'settle';
  }

  function updateBattle(dt) {
    G.t += dt;
    if (G.shakeP > 0) G.shakeP -= dt;
    if (G.shakeE > 0) G.shakeE -= dt;

    // 波次调度
    if (G.waveState === 'rest') {
      G.restT -= dt;
      if (G.restT <= 0) {
        // 撑过 10 波即胜（先耗光对手红心也胜，红心先掉光则负）
        if (G.wave >= C.MAX_WAVE) { endMatch(true); return; }
        startWave();
      }
    } else if (G.waveState === 'fighting' && G.enemies.length === 0) {
      var bonus = C.ECON.waveBonus(G.wave);
      G.mantou += bonus;
      G.aiMantou += bonus;
      G.waveState = 'rest';
      G.restT = 3;
    }

    // 敌人沿路径插值行进（第4项将改为 enemies.js 逐格平滑移动）
    G.enemies.forEach(function (en) {
      if (en.spawnDelay > 0) { en.spawnDelay -= dt; return; }
      if (en.stunT > 0) { en.stunT -= dt; return; }
      // 速度语义：spd 为「格/秒」，换算为像素距离沿路径累计（约 12 格路径走 11-16 秒）
      en.dist = (en.dist || 0) + en.spd * L.cell * dt;
      var cache = G.pathCache[en.side];
      en.progress = en.dist / cache.total;
      var pt = pointAt(cache, en.dist);
      en.x = pt.x; en.y = pt.y;
      if (en.progress >= 1) {
        en.dead = true;
        if (en.side === 'p') { G.hearts--; G.shakeP = 0.5; } else { G.aiHearts--; G.shakeE = 0.5; }
      }
    });
    G.enemies = G.enemies.filter(function (en) { return !en.dead; });
    if (G.hearts <= 0) { endMatch(false); return; }
    if (G.aiHearts <= 0) { endMatch(true); return; }

    // 战斗结算
    Battle.update(G.units, G.enemies, dt, function (u, target, dmg) {
      if (target.hp <= 0 && target.side === 'p') G.mantou += target.mantou;
    }, function (u, target, skill) {
      if (skill === 'stun') target.stunT = Math.max(target.stunT || 0, 1.0);
      if (skill === 'execute' && target.hp < target.maxHp * 0.3) target.hp = 0;
    });

    // AI 对手决策
    G.aiTimer -= dt;
    if (G.aiTimer <= 0) {
      G.aiTimer = 2.5;
      aiTurn('e', AiM.computeSkill(rankState.rankIdx, C.RANKS.length), G.aiMantou, function (cost) { G.aiMantou -= cost; });
    }
    // 挂机模式：AI 代打玩家侧
    if (isBotMode) {
      aiTurn('p', 1.0, G.mantou, function (cost) { G.mantou -= cost; });
    }
  }

  // AI 回合：征兵（替换备战席语义对AI简化为直接抽卡布阵）+ 布阵 + 偶发合成
  function aiTurn(side, skill, mantou, pay) {
    var cost = Board.recruitCost(0);
    if (mantou >= cost && Math.random() < skill) {
      pay(cost);
      var n = 1 + Math.floor(Math.random() * 2);
      for (var k = 0; k < n; k++) {
        var card = Board.drawCard();
        if (card.kind !== 's') continue;
        var empties = M.buildOf(side).filter(function (b) { return !unitAt(b[0], b[1]); });
        if (!empties.length) break;
        var cell = empties[Math.floor(Math.random() * empties.length)];
        placeUnit(card, side, cell[0], cell[1]);
      }
    }
    // 同字同级自动合成升级
    if (Math.random() < skill * 0.5) {
      var mine = G.units.filter(function (u) { return u.side === side && u.kind === 's'; });
      for (var i = 0; i < mine.length; i++) {
        for (var j = i + 1; j < mine.length; j++) {
          if (Board.canMerge(mine[i], mine[j])) {
            mine[j].lv++;
            G.units.splice(G.units.indexOf(mine[i]), 1);
            break;
          }
        }
      }
    }
  }

  // ---- 触摸交互 ----
  function benchSlotAt(x, y) {
    if (y < L.bench.y - 6 || y > L.bench.y + L.bench.slotH + 6) return -1;
    for (var i = 0; i < 5; i++) {
      var sx = L.bench.x + i * (L.bench.slotW + L.bench.gap);
      if (x >= sx - 4 && x <= sx + L.bench.slotW + 4) return i;
    }
    return -1;
  }

  function unitAtPixel(x, y) {
    var best = null, bd = L.cell * 0.6;
    G.units.forEach(function (u) {
      if (u.side !== 'p') return;
      var d = Math.hypot(x - u.x, y - u.y);
      if (d < bd) { bd = d; best = u; }
    });
    return best;
  }

  A.onTouchStart(function (e) {
    var t = e.touches && e.touches[0]; if (!t) return;
    var x = t.clientX, y = t.clientY;

    if (UI.scene === 'start') {
      if (R.inside({ x: VW / 2 - 90, y: VH * 0.55, w: 180, h: 60 }, x, y)) newGame();
      else if (R.inside({ x: VW / 2 - 90, y: VH * 0.65, w: 180, h: 60 }, x, y)) UI.scene = 'nanRoad';
      return;
    }
    if (UI.scene === 'nanRoad') {
      if (R.inside({ x: VW / 2 - 70, y: VH - 90, w: 140, h: 50 }, x, y)) UI.scene = 'start';
      return;
    }
    if (UI.scene === 'settle') {
      if (R.inside({ x: VW / 2 - 90, y: VH * 0.6, w: 180, h: 56 }, x, y)) UI.scene = 'start';
      return;
    }
    if (UI.scene !== 'battle' || G.over) return;

    if (R.inside(L.pauseBtn, x, y)) { G.paused = !G.paused; return; }
    if (G.paused) return;

    // 征兵：馒头够则整席替换5张
    if (R.inside(L.recruitBtn, x, y)) {
      var cost = Board.recruitCost(G.recruitCount);
      if (G.mantou >= cost) {
        G.mantou -= cost;
        G.recruitCount++;
        for (var i = 0; i < 5; i++) G.bench[i] = Board.drawCard();
      }
      return;
    }
    // 拖拽起点：备战席卡牌 或 场上己方单位
    var bi = benchSlotAt(x, y);
    if (bi >= 0 && G.bench[bi]) {
      G.drag = { src: 'bench', idx: bi, card: G.bench[bi], x: x, y: y };
      return;
    }
    var u = unitAtPixel(x, y);
    if (u) {
      G.drag = { src: 'unit', unit: u, x: x, y: y };
    }
  });

  A.onTouchMove(function (e) {
    if (!G || !G.drag) return;
    var t = e.touches && e.touches[0]; if (!t) return;
    G.drag.x = t.clientX; G.drag.y = t.clientY;
  });

  A.onTouchEnd(function (e) {
    if (!G || !G.drag) return;
    var d = G.drag; G.drag = null;
    var t = (e.changedTouches && e.changedTouches[0]) || null;
    if (!t) return;
    var x = t.clientX, y = t.clientY;

    if (d.src === 'bench') {
      var card = d.card;
      // 目标1：路边可建造空格 → 布阵（碎片不能上场）
      var cell = M.buildCellAt(x, y, 'p');
      if (cell && !unitAt(cell.c, cell.r)) {
        if (card.kind === 's' || card.kind === 'g') {
          placeUnit(card, 'p', cell.c, cell.r);
          G.bench[d.idx] = null;
          return;
        }
        return; // 碎片只能拼武将，不能布阵
      }
      // 目标2：另一张备战席卡 → 合并/拼武将
      var bi = benchSlotAt(x, y);
      if (bi >= 0 && bi !== d.idx && G.bench[bi]) {
        var combined = Board.tryCombine(card, G.bench[bi]);
        if (combined) {
          G.bench[bi] = combined;
          G.bench[d.idx] = null;
          return;
        }
        return;
      }
      // 目标3：场上己方单位 → 牌喂给单位升级
      var u = unitAtPixel(x, y);
      if (u) {
        var res = Board.combineUnit(u, card);
        if (res) { u.ch = res.ch; u.lv = res.lv; G.bench[d.idx] = null; }
      }
      return;
    }

    // src === 'unit'
    var unit = d.unit;
    var cell2 = M.buildCellAt(x, y, 'p');
    if (cell2 && (cell2.c !== unit.c || cell2.r !== unit.r)) {
      var occupant = unitAt(cell2.c, cell2.r);
      if (!occupant) {
        // 移动到其他空格
        unit.c = cell2.c; unit.r = cell2.r;
        var ctr = M.cellCenter(cell2.c, cell2.r);
        unit.x = ctr.x; unit.y = ctr.y;
        return;
      }
      if (occupant !== unit) {
        var merged = Board.combineUnit(occupant, unit);
        if (merged) {
          occupant.ch = merged.ch; occupant.lv = merged.lv;
          G.units.splice(G.units.indexOf(unit), 1);
          return;
        }
      }
      return;
    }
    // 拖回备战席合成
    var bi2 = benchSlotAt(x, y);
    if (bi2 >= 0 && G.bench[bi2] && unit.kind === 's') {
      var comb2 = Board.tryCombine({ kind: 's', ch: unit.ch, lv: unit.lv }, G.bench[bi2]);
      if (comb2) {
        G.bench[bi2] = comb2;
        G.units.splice(G.units.indexOf(unit), 1);
      }
    }
  });

  // ---- 绘制 ----
  function drawMap() {
    for (var r = 0; r < M.ROWS; r++) {
      for (var c = 0; c < M.COLS; c++) {
        var x = L.mapX + c * L.cell, y = L.mapY + r * L.cell;
        var type = M.cellTypeAt(c, r);
        if (type === 'path') R.tilePath(ctx, x, y, L.cell, c * 31 + r * 7 + 1);
        else if (type === 'build_p' || type === 'build_e') R.tileWhite(ctx, x, y, L.cell);
        else R.tileGreen(ctx, x, y, L.cell, c * 13 + r * 17 + 3);
      }
    }
    // 守将（双方）：红心+金箍
    var pa = M.adouOf('p'), ea = M.adouOf('e');
    var pc = M.cellCenter(pa[0], pa[1]), ec = M.cellCenter(ea[0], ea[1]);
    R.monk(ctx, ec.x, ec.y, L.cell * 0.9, G.aiHearts, C.ECON.hearts, G.shakeE > 0, G.t);
    R.monk(ctx, pc.x, pc.y, L.cell * 0.9, G.hearts, C.ECON.hearts, G.shakeP > 0, G.t);
  }

  function drawUnits() {
    G.units.forEach(function (u) {
      var s = L.cell * 0.86;
      if (u.kind === 'g') {
        R.mahjong(ctx, u.x, u.y, s, u.name[0], { gold: true, lv: 0 });
      } else if (u.attackT > 0 && R.morphTile(ctx, u.x, u.y, s, u.ch, 's', u.attackT)) {
        // 攻击瞬间：字牌变形为对应兵器（棒/耙/弩/鞭）
      } else {
        R.livingTile(ctx, u.x, u.y, s, u.ch, 'ally', G.t);
      }
      if (u.lv > 1) {
        R.font(ctx, s * 0.24, true);
        ctx.fillStyle = C.COLORS.textOutline;
        ctx.textAlign = 'right';
        ctx.fillText('Lv' + u.lv, u.x + s / 2, u.y - s * 0.55);
      }
    });
    G.enemies.forEach(function (en) {
      if (en.spawnDelay > 0) return;
      R.livingTile(ctx, en.x, en.y, L.cell * en.size, en.ch, 'enemy', G.t);
      // 血条
      var bw = L.cell * en.size * 0.8;
      ctx.fillStyle = 'rgba(45,42,50,0.5)';
      ctx.fillRect(en.x - bw / 2, en.y - L.cell * en.size * 0.62, bw, 4);
      ctx.fillStyle = C.COLORS.heart;
      ctx.fillRect(en.x - bw / 2, en.y - L.cell * en.size * 0.62, bw * Math.max(0, en.hp / en.maxHp), 4);
    });
  }

  // 弹道与特效（红金配色，见 render.js R.drawBullet）
  function drawEffects() {
    Battle.bullets.forEach(function (b) { R.drawBullet(ctx, b); });
    Battle.fx.forEach(function (b) { R.drawBullet(ctx, b); });
  }

  function drawBench() {
    // 面板底
    ctx.fillStyle = 'rgba(45,42,50,0.08)';
    R.roundRect(ctx, 8, L.bench.y - 10, VW - 16, BENCH_H - 6, 16);
    ctx.fill();
    for (var i = 0; i < 5; i++) {
      var sx = L.bench.x + i * (L.bench.slotW + L.bench.gap);
      ctx.strokeStyle = 'rgba(45,42,50,0.35)';
      ctx.lineWidth = 2;
      R.roundRect(ctx, sx, L.bench.y, L.bench.slotW, L.bench.slotH, 10);
      ctx.stroke();
      var card = G.bench[i];
      if (card && !(G.drag && G.drag.src === 'bench' && G.drag.idx === i)) {
        var s = Math.min(L.bench.slotW, L.bench.slotH) * 0.82;
        var cx = sx + L.bench.slotW / 2, cy = L.bench.y + L.bench.slotH / 2;
        if (card.kind === 'f') R.mahjong(ctx, cx, cy, s, card.ch, { gold: true });
        else if (card.kind === 'g') R.mahjong(ctx, cx, cy, s, card.name[0], { gold: true });
        else R.mahjong(ctx, cx, cy, s, card.ch, { lv: card.lv });
      }
    }
    // 征兵按钮
    var cost = Board.recruitCost(G.recruitCount);
    R.redButton(ctx, { x: L.recruitBtn.x, y: L.recruitBtn.y, w: L.recruitBtn.w, h: L.recruitBtn.h, label: '征兵', fs: 24, disabled: G.mantou < cost });
    R.font(ctx, 13, true);
    ctx.fillStyle = C.COLORS.textOutline;
    ctx.textAlign = 'center';
    ctx.fillText(cost + ' 馒头', L.recruitBtn.x + L.recruitBtn.w / 2, L.recruitBtn.y + L.recruitBtn.h + 12);
  }

  function drawDrag() {
    if (!G.drag) return;
    var d = G.drag;
    // 高亮目标建造格
    var cell = M.buildCellAt(d.x, d.y, 'p');
    if (cell && !unitAt(cell.c, cell.r)) {
      var x = L.mapX + cell.c * L.cell, y = L.mapY + cell.r * L.cell;
      ctx.strokeStyle = C.COLORS.gold;
      ctx.lineWidth = 4;
      R.roundRect(ctx, x + 3, y + 3, L.cell - 6, L.cell - 6, 8);
      ctx.stroke();
    }
    var card = d.src === 'bench' ? d.card : { kind: 's', ch: d.unit.ch, lv: d.unit.lv };
    var s = L.cell * 0.8;
    R.mahjong(ctx, d.x, d.y, s, card.ch || (card.name ? card.name[0] : ''), { gold: card.kind === 'f' || card.kind === 'g', lv: card.lv, hl: true, alpha: 0.85 });
  }

  function draw() {
    R.paper(ctx, VW, VH);
    if (UI.scene === 'start') {
      UI.drawStart(ctx, VW, VH);
    } else if (UI.scene === 'battle') {
      drawMap();
      drawUnits();
      drawEffects();
      UI.drawHUD(ctx, VW, VH, G);
      drawBench();
      drawDrag();
      if (G.paused) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(0, 0, VW, VH);
        ctx.fillStyle = '#fff';
        R.font(ctx, 32, true);
        ctx.textAlign = 'center';
        ctx.fillText('暂停中', VW / 2, VH / 2);
        R.font(ctx, 16, false);
        ctx.fillText('点击右上角按钮继续', VW / 2, VH / 2 + 34);
      }
    } else if (UI.scene === 'nanRoad') {
      var curIdx = NAN81.getCurrentNanIndex(rankState.rankIdx, rankState.subLevelIdx);
      UI.drawNanRoadScene(ctx, VW, VH, curIdx);
    } else if (UI.scene === 'settle') {
      R.paper(ctx, VW, VH);
      UI.drawSettle(ctx, VW, VH, UI._lastWin, Rank.label(rankState));
    }
    // 暂停按钮（战斗中常显）
    if (UI.scene === 'battle') {
      ctx.fillStyle = 'rgba(45,42,50,0.12)';
      R.roundRect(ctx, L.pauseBtn.x, L.pauseBtn.y, L.pauseBtn.w, L.pauseBtn.h, 10);
      ctx.fill();
      ctx.fillStyle = C.COLORS.textOutline;
      R.font(ctx, 20, true);
      ctx.textAlign = 'center';
      ctx.fillText(G.paused ? '▶' : '❚❚', L.pauseBtn.x + L.pauseBtn.w / 2, L.pauseBtn.y + L.pauseBtn.h / 2 + 7);
    }
  }

  var lastTime = 0;
  function loop(now) {
    var dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (UI.scene === 'battle' && G && !G.over && !G.paused) updateBattle(dt);
    draw();
    A.requestAnimationFrame(loop);
  }

  A.requestAnimationFrame(loop);
})();