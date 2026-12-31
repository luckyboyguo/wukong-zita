// 主循环、布局、绘制调度、触摸交互（征兵/拖拽布阵/合并）、波次驱动、AI对手、场景状态机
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
  ZY.DPR = DPR;
  // 浏览器分支须将画布挂载进文档；小游戏分支画布由平台直接提供，不挂载
  if (!A.isMiniGame && document.body) document.body.appendChild(canvas);

  // ---- 布局常量（CSS 逻辑像素，禁止与物理像素混用）----
  var HUD_H = 64, BENCH_H = 90, MAP_PAD = 8;
  var L = ZY.L = {
    mapX: 0, mapY: 0, cell: 40, cellW: 40, cellH: 40, boardW: 0, boardH: 0,
    bench: { x: 0, y: 0, slotW: 0, slotH: 0, gap: 4, tray: null, trayY: 0, trayH: 0 },
    recruitBtn: { x: 0, y: 0, w: 86, h: 54 },
    pauseBtn: { x: 0, y: 0, w: 44, h: 44 },
    hudH: HUD_H, benchH: BENCH_H
  };

  function layout() {
    var w = VW, h = VH;
    var availH = h - HUD_H - BENCH_H - MAP_PAD * 2;
    // 格子按可用区域横向/纵向分别撑满（8 列 x 10 行），棋盘铺满 HUD 与备战席之间的中段
    L.cellW = (w - MAP_PAD * 2) / M.COLS;
    L.cellH = availH / M.ROWS;
    L.cell = Math.min(L.cellW, L.cellH); // 字牌/特效尺寸基准取较小边
    L.boardW = L.cellW * M.COLS;
    L.boardH = L.cellH * M.ROWS;
    L.mapX = MAP_PAD;
    L.mapY = HUD_H + MAP_PAD;

    // 备战席：木托盘 + 5 个正方形卡槽 + 征兵按钮（卡槽与字牌等宽，牌面贴框）
    var trayY = h - BENCH_H + 4, trayH = BENCH_H - 10;
    L.bench.tray = { x: 8, y: trayY, w: w - 16, h: trayH };
    L.bench.trayY = trayY; L.bench.trayH = trayH;
    var btnW = 86, btnH = 50;
    L.recruitBtn = { x: w - 8 - 10 - btnW, y: trayY + 5, w: btnW, h: btnH };
    L.bench.x = 14;
    L.bench.gap = 4;
    var slotsW = (L.recruitBtn.x - 8) - L.bench.x;
    L.bench.slotW = Math.floor((slotsW - 4 * L.bench.gap) / 5);
    L.bench.slotH = L.bench.slotW;
    L.bench.y = trayY + Math.floor((trayH - L.bench.slotH) / 2);
    L.pauseBtn = { x: w - 52, y: 10, w: 44, h: 44 };
  }

  // ---- 对局状态 ----
  var rankState = Rank.load();
  var G = null;
  var isBotMode = (typeof location !== 'undefined' && location.search.indexOf('bot=1') >= 0);

  var debugSeed = (typeof location !== 'undefined' && /[?&]seed=(\d+)/.exec(location.search));

  function newGame() {
    if (debugSeed) M.reset(parseInt(debugSeed[1], 10)); else M.randomTheme();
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
      t: 0,
      floaters: [],
      banner: null,
      parts: [],
      pillPulse: 0,
      benchAnimT: -1,
      btnPulse: 0,
      heartShake: 0
    };
    UI.nanSelected = null;
    UI.scene = 'battle';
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
      cooldown: 0.3, attackT: 0, weaponDmg: 0,
      spawnT: 0.28, mergeT: 0, atkDx: 0, atkDy: 0
    };
    G.units.push(u);
    // 落地反馈：灵田上扩散一圈金环（替身/演示铺场同样走动画）
    G.parts.push({ k: 'ring', x: center.x, y: center.y, r0: L.cell * 0.2, r1: L.cell * 0.72, lw: 3, color: '#FFE38A', t: 0, dur: 0.3 });
    return u;
  }

  // ---- 波次驱动 ----
  function startWave() {
    G.wave++;
    G.enemies = G.enemies
      .concat(Enemies.spawnWave(G.wave, 'p'))
      .concat(Enemies.spawnWave(G.wave, 'e'));
    G.waveState = 'fighting';
    var boss = (G.wave % 5 === 0);
    G.banner = {
      text: '第 ' + G.wave + ' 波',
      sub: boss ? '牛魔王现身！' : '妖军来袭',
      t: 0, dur: 1.5, boss: boss
    };
  }

  // ---- 轻量粒子系统：飞桃 / 扩散环 / 星芒爆 / 烟雾 / 红心 ----
  function updateParts(dt) {
    for (var i = G.parts.length - 1; i >= 0; i--) {
      var pt = G.parts[i];
      pt.t += dt;
      if (pt.t >= pt.dur) {
        if (pt.k === 'coin') { G.pillPulse = 1; G.btnPulse = Math.max(G.btnPulse, 0.3); }
        G.parts.splice(i, 1);
      }
    }
  }

  // 击杀爆点：扩散环 + 星芒 + 烟团；玩家侧击杀再把蟠桃枚数飞向 HUD 胶囊
  function spawnKillFx(en) {
    var cell = L.cell;
    G.parts.push({ k: 'ring', x: en.x, y: en.y, r0: cell * 0.2, r1: cell * 1.05, lw: 4, color: '#FFD75E', t: 0, dur: 0.34 });
    G.parts.push({ k: 'star', x: en.x, y: en.y, n: 6, r0: 4, r1: cell * 0.66, size: Math.max(5, cell * 0.16), a0: 0.3, color: '#FFE98A', t: 0, dur: 0.36 });
    for (var i = 0; i < 5; i++) {
      var a = i / 5 * Math.PI * 2 + 0.5;
      G.parts.push({
        k: 'smoke',
        x: en.x + Math.cos(a) * cell * 0.12, y: en.y + Math.sin(a) * cell * 0.12,
        vx: Math.cos(a) * cell * 0.38, vy: -cell * (0.18 + (i % 2) * 0.12),
        r: cell * (0.14 + 0.05 * (i % 3)), alpha: 0.5, color: '#F3E9D8', t: 0, dur: 0.4
      });
    }
    if (en.side === 'p' && en.mantou > 0) {
      var dst = UI.pillPos || { x: 52, y: 23 };
      var n = Math.min(5, en.mantou);
      for (var j = 0; j < n; j++) {
        G.parts.push({
          k: 'coin',
          x0: en.x + (Math.random() - 0.5) * cell * 0.3, y0: en.y + (Math.random() - 0.5) * cell * 0.3,
          x1: dst.x, y1: dst.y,
          cx: (en.x + dst.x) / 2 + (Math.random() - 0.5) * 130,
          cy: Math.min(en.y, dst.y) - 46 - Math.random() * 54,
          t: -j * 0.06, dur: 0.5 + Math.random() * 0.12
        });
      }
    }
  }

  // 合成升星：金环 + 星芒 + 飘升星点
  function spawnMergeFx(u) {
    var cell = L.cell;
    G.parts.push({ k: 'ring', x: u.x, y: u.y, r0: cell * 0.2, r1: cell * 0.95, lw: 4, color: '#FFE066', t: 0, dur: 0.38 });
    G.parts.push({ k: 'ring', x: u.x, y: u.y, r0: cell * 0.1, r1: cell * 0.6, lw: 2.5, color: '#FFF6CC', t: 0.06, dur: 0.36 });
    G.parts.push({ k: 'star', x: u.x, y: u.y, n: 8, r0: 6, r1: cell * 0.78, size: Math.max(5, cell * 0.15), a0: 0.2, color: '#FFE066', t: 0, dur: 0.42 });
  }

  function easeOutCubic(p) { return 1 - Math.pow(1 - p, 3); }
  function easeOutBack(p) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); }

  function drawParts() {
    G.parts.forEach(function (pt) {
      if (pt.t < 0) return;
      var p = Math.min(1, pt.t / pt.dur);
      if (pt.k === 'ring') {
        var rr = pt.r0 + (pt.r1 - pt.r0) * (1 - (1 - p) * (1 - p));
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p * p);
        ctx.strokeStyle = pt.color || '#FFE38A';
        ctx.lineWidth = Math.max(1, (pt.lw || 3) * (1 - p * 0.6));
        ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(0.5, rr), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (pt.k === 'star') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p);
        var d = pt.r0 + (pt.r1 - pt.r0) * (1 - (1 - p) * (1 - p));
        var sz = pt.size * (1 - p * 0.65);
        for (var i = 0; i < pt.n; i++) {
          var a = pt.a0 + i * Math.PI * 2 / pt.n;
          R.star(ctx, pt.x + Math.cos(a) * d, pt.y + Math.sin(a) * d, sz, pt.color || '#FFE066');
        }
        ctx.restore();
      } else if (pt.k === 'smoke') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - p)) * (pt.alpha || 0.5);
        ctx.fillStyle = pt.color || '#F3E9D8';
        ctx.beginPath();
        ctx.arc(pt.x + pt.vx * p, pt.y + pt.vy * p, pt.r * (0.55 + p * 0.9), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pt.k === 'coin') {
        var e = p * p * (3 - 2 * p);
        var u = 1 - e;
        var cx = u * u * pt.x0 + 2 * u * e * pt.cx + e * e * pt.x1;
        var cy = u * u * pt.y0 + 2 * u * e * pt.cy + e * e * pt.y1;
        R.peachIcon(ctx, cx, cy, 17 * (1 - 0.3 * e));
      } else if (pt.k === 'heart') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p * p);
        R.heart(ctx, pt.x + pt.vx * p, pt.y + pt.vy * p + 80 * p * p, 11 * (1 - p * 0.35), true, {});
        ctx.restore();
      }
    });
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
    if (G.pillPulse > 0) G.pillPulse = Math.max(0, G.pillPulse - dt * 3.2);
    if (G.btnPulse > 0) G.btnPulse = Math.max(0, G.btnPulse - dt * 4);
    if (G.heartShake > 0) G.heartShake = Math.max(0, G.heartShake - dt * 3);
    if (G.benchAnimT >= 0) { G.benchAnimT += dt; if (G.benchAnimT > 0.55) G.benchAnimT = -1; }
    updateParts(dt);
    G.units.forEach(function (u) {
      if (u.spawnT > 0) u.spawnT = Math.max(0, u.spawnT - dt);
      if (u.mergeT > 0) u.mergeT = Math.max(0, u.mergeT - dt);
    });

    // 飘字与横幅计时
    for (var fi = G.floaters.length - 1; fi >= 0; fi--) {
      var fl = G.floaters[fi];
      fl.t += dt; fl.y -= 24 * dt;
      if (fl.t >= fl.dur) G.floaters.splice(fi, 1);
    }
    if (G.banner) {
      G.banner.t += dt;
      if (G.banner.t >= G.banner.dur) G.banner = null;
    }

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
      G.floaters.push({ text: '+' + bonus, x: 58, y: 54, t: 0, dur: 0.9, color: '#FFE066', fs: 16 });
    }

    // 敌人沿路径格逐格平滑移动（enemies.js），漏怪扣心
    G.enemies = Enemies.update(G.enemies, dt, function (en) {
      // 漏怪：守将格处红心碎裂弹起 + 扩散红环 + HUD 红心抖动
      G.parts.push({ k: 'ring', x: en.x, y: en.y, r0: L.cell * 0.2, r1: L.cell * 1.15, lw: 4, color: '#FF6B5E', t: 0, dur: 0.4 });
      G.parts.push({ k: 'heart', x: en.x, y: en.y - L.cell * 0.15, vx: (Math.random() - 0.5) * 70, vy: -56 - Math.random() * 24, t: 0, dur: 0.6 });
      if (en.side === 'p') { G.hearts--; G.shakeP = 0.5; G.heartShake = 0.45; } else { G.aiHearts--; G.shakeE = 0.5; }
    });
    // 受击白闪/击退计时、延迟掉血条（血条亮色残条平滑追实际血量）
    G.enemies.forEach(function (en) {
      if (en.hitT > 0) en.hitT -= dt;
      if (en.knock > 0) en.knock = Math.max(0, en.knock - dt);
      if (en.hpShow == null) en.hpShow = en.maxHp;
      en.hpShow += (en.hp - en.hpShow) * Math.min(1, dt * 4.5);
      if (en.hpShow - en.hp < 0.5) en.hpShow = en.hp;
    });
    if (G.hearts <= 0) { endMatch(false); return; }
    if (G.aiHearts <= 0) { endMatch(true); return; }

    // 战斗结算
    Battle.update(G.units, G.enemies, dt, function (u, target, dmg) {
      // 击杀奖励双方对称：防守方得蟠桃
      if (target.hp <= 0) {
        spawnKillFx(target);
        if (target.side === 'p') {
          G.mantou += target.mantou;
          G.floaters.push({ text: '+' + target.mantou, x: target.x, y: target.y - 10, t: 0, dur: 0.8, color: '#FFE066', fs: 15 });
        } else G.aiMantou += target.mantou;
      }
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
      if (R.inside(UI.hot.start, x, y)) newGame();
      else if (R.inside(UI.hot.road, x, y)) { UI.nanSelected = null; UI.scene = 'nanRoad'; }
      return;
    }
    if (UI.scene === 'nanRoad') {
      if (R.inside(UI.hot.nanBack, x, y)) { UI.scene = 'start'; return; }
      var node = R.hitTestNanRoad(x, y);
      if (node) { UI.nanSelected = node; }
      return;
    }
    if (UI.scene === 'settle') {
      if (R.inside(UI.hot.settle, x, y)) UI.scene = 'start';
      return;
    }
    if (UI.scene !== 'battle' || !G || G.over) return;

    if (R.inside(L.pauseBtn, x, y)) { G.paused = !G.paused; return; }
    if (G.paused) {
      // 暂停菜单命中：继续/重新开始/回主菜单
      if (UI.pauseBtns) {
        if (R.inside(UI.pauseBtns.resume, x, y)) { G.paused = false; return; }
        if (R.inside(UI.pauseBtns.restart, x, y)) { newGame(); return; }
        if (R.inside(UI.pauseBtns.quit, x, y)) { UI.pauseBtns = null; UI.scene = 'start'; return; }
      }
      return;
    }

    // 征兵：蟠桃够则整席替换5张
    if (R.inside(L.recruitBtn, x, y)) {
      var cost = Board.recruitCost(G.recruitCount);
      if (G.mantou >= cost) {
        G.mantou -= cost;
        G.recruitCount++;
        for (var i = 0; i < 5; i++) G.bench[i] = Board.drawCard();
        G.benchAnimT = 0; G.btnPulse = 1;
        G.parts.push({ k: 'ring', x: L.recruitBtn.x + L.recruitBtn.w / 2, y: L.recruitBtn.y + L.recruitBtn.h / 2, r0: 16, r1: 60, lw: 3, color: '#FFE38A', t: 0, dur: 0.3 });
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
        if (res) {
          u.ch = res.ch; u.lv = res.lv; G.bench[d.idx] = null;
          u.mergeT = 0.45; spawnMergeFx(u);
        }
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
        unit.spawnT = 0.2;
        G.parts.push({ k: 'ring', x: ctr.x, y: ctr.y, r0: L.cell * 0.18, r1: L.cell * 0.62, lw: 2.5, color: '#FFE38A', t: 0, dur: 0.26 });
        return;
      }
      if (occupant !== unit) {
        var merged = Board.combineUnit(occupant, unit);
        if (merged) {
          occupant.ch = merged.ch; occupant.lv = merged.lv;
          occupant.mergeT = 0.45; spawnMergeFx(occupant);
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
  function drawGuards() {
    var pa = M.adouOf('p'), ea = M.adouOf('e');
    var pc = M.cellCenter(pa[0], pa[1]), ec = M.cellCenter(ea[0], ea[1]);
    var bounds = { x0: L.mapX, x1: L.mapX + L.boardW };
    R.guard(ctx, ec.x, ec.y, L.cell * 0.94, 'e', G.aiHearts, C.ECON.hearts, G.shakeE > 0, G.t, ea[1] === 0, bounds);
    R.guard(ctx, pc.x, pc.y, L.cell * 0.94, 'p', G.hearts, C.ECON.hearts, G.shakeP > 0, G.t, pa[1] === 0, bounds);
  }

  function drawUnits() {
    var cell = L.cell;
    // 场上单位
    G.units.forEach(function (u) {
      var s = cell * 0.84;
      // 待机呼吸浮动
      var bob = Math.sin(G.t * 2.4 + u.c * 0.9 + u.r * 0.6) * cell * 0.022;
      var px = u.x, py = u.y + bob;
      var sx = 1, sy = 1, rot = 0;
      // 布阵 / 移位落地：压缩弹起
      if (u.spawnT > 0) {
        var sp = 1 - u.spawnT / 0.28;
        var sc = 0.62 + 0.38 * easeOutBack(Math.min(1, sp * 1.12));
        sx = sy = sc;
        py -= Math.sin(Math.min(1, sp) * Math.PI) * cell * 0.14;
      }
      // 合成升星：鼓胀 + 摆动
      if (u.mergeT > 0) {
        var mp = 1 - u.mergeT / 0.45;
        var ms = 1 + Math.sin(Math.min(1, mp) * Math.PI) * 0.24;
        sx *= ms; sy *= ms;
        rot = Math.sin(mp * Math.PI * 3) * 0.14 * (1 - mp);
      }
      // 出招：朝目标前刺 + 拉伸回弹
      if (u.attackT > 0) {
        var ap = 1 - u.attackT / 0.35;
        var lunge = Math.sin(Math.min(1, ap / 0.55) * Math.PI);
        px += (u.atkDx || 0) * cell * 0.30 * lunge;
        py += (u.atkDy || 0) * cell * 0.30 * lunge;
        var stc = 1 + 0.14 * lunge;
        sx *= stc; sy *= stc;
        rot += ((u.atkDx || 0) >= 0 ? 1 : -1) * 0.09 * lunge;
      }
      ctx.save();
      ctx.translate(px, py);
      if (rot) ctx.rotate(rot);
      ctx.scale(sx, sy);
      if (u.kind === 'g') {
        R.tile(ctx, 0, 0, s, u.name[0], { kind: 'general' });
      } else if (u.attackT > 0 && R.weaponAttack(ctx, 0, 0, cell * 0.94, u.ch, u.attackT)) {
        // 攻击瞬间：字牌变形为对应兵器（棒/耙/弩/鞭）
      } else {
        var k = u.side === 'p' ? 'ally' : 'enemy';
        R.tile(ctx, 0, 0, s, u.ch, { kind: k, lv: u.lv });
      }
      ctx.restore();
    });
    // 敌军
    G.enemies.forEach(function (en, idx) {
      if (en.spawnDelay > 0) return;
      var s = cell * Math.max(0.72, en.size);
      var wob = Math.sin(G.t * 7 + idx * 1.3 + en.seg) * 0.055;
      // 行进小跳
      var hop = Math.abs(Math.sin(G.t * 6.4 + idx * 0.9 + en.seg)) * cell * 0.035;
      var ex = en.x, ey = en.y - hop;
      // 受击击退位移
      if (en.knock > 0) {
        var kk = en.knock / 0.12;
        ex += (en.kdx || 0) * cell * 0.14 * kk;
        ey += (en.kdy || 0) * cell * 0.14 * kk;
      }
      var hk = en.hitT > 0 ? Math.min(1, en.hitT / 0.14) : 0;
      ctx.save();
      ctx.translate(ex, ey);
      if (hk > 0) ctx.scale(1 - 0.07 * hk, 1 + 0.09 * hk);
      R.tile(ctx, 0, 0, s, en.ch, { kind: en.boss ? 'boss' : 'enemy', rot: wob, flash: en.hitT > 0 });
      ctx.restore();
      // 血条：延迟残条（亮色）+ 实际血条
      var bw = Math.max(22, s * 0.9), bh = en.boss ? 6 : 4.5;
      var bx = ex - bw / 2, by = Math.max(L.mapY + 8, ey - s * 0.70 - (en.boss ? 10 : 4));
      R.roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, (bh + 2) / 2);
      ctx.fillStyle = 'rgba(30,18,26,0.78)'; ctx.fill();
      var ratio = Math.max(0, Math.min(1, en.hp / en.maxHp));
      var showR = Math.max(ratio, Math.min(1, (en.hpShow != null ? en.hpShow : en.hp) / en.maxHp));
      if (showR > ratio + 0.001) {
        R.roundRect(ctx, bx, by, Math.max(bh, bw * showR), bh, bh / 2);
        ctx.fillStyle = '#FFF3D0'; ctx.fill();
      }
      if (ratio > 0) {
        R.roundRect(ctx, bx, by, Math.max(bh, bw * ratio), bh, bh / 2);
        ctx.fillStyle = en.boss ? '#FFD15C' : '#FF6B5E';
        ctx.fill();
      }
    });
  }

  // 弹道与特效（见 render.js R.drawBullet）
  function drawEffects() {
    Battle.bullets.forEach(function (b) { R.drawBullet(ctx, b); });
    Battle.fx.forEach(function (b) { R.drawBullet(ctx, b); });
  }

  function drawFloaters() {
    G.floaters.forEach(function (f) {
      var k = f.t / f.dur;
      ctx.save();
      ctx.globalAlpha = k < 0.7 ? 1 : Math.max(0, (1 - k) / 0.3);
      R.font(ctx, f.fs || 15, true);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = R.INK; ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color || '#FFE066';
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });
  }

  function drawBanner() {
    var b = G.banner; if (!b) return;
    var k = b.t / b.dur;
    var alpha = k < 0.12 ? k / 0.12 : (k > 0.72 ? Math.max(0, (1 - k) / 0.28) : 1);
    var scale = 0.86 + 0.14 * Math.min(1, k / 0.15);
    var cy = L.mapY + L.boardH * 0.5;
    var bw = Math.min(VW - 40, 290), bh = b.boss ? 88 : 76;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(VW / 2, cy);
    ctx.scale(scale, scale);
    R.roundRect(ctx, -bw / 2, -bh / 2 + 4, bw, bh, 20);
    ctx.fillStyle = 'rgba(30,16,24,0.35)'; ctx.fill();
    R.roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 20);
    ctx.fillStyle = b.boss ? 'rgba(66,28,40,0.94)' : 'rgba(255,249,236,0.95)'; ctx.fill();
    ctx.strokeStyle = b.boss ? '#FFC93C' : R.INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    R.font(ctx, 26, true);
    ctx.fillStyle = b.boss ? '#FFD15C' : R.INK;
    ctx.fillText(b.text, 0, -2);
    R.font(ctx, 15, true); ctx.fillStyle = b.boss ? '#FFE9C9' : '#C2542F';
    ctx.fillText(b.sub, 0, 24);
    ctx.restore();
  }

  function drawDrag() {
    if (!G.drag) return;
    var d = G.drag;
    var pulse = 0.5 + 0.5 * Math.sin(G.t * 8);
    var card = d.src === 'bench' ? d.card : { kind: 's', ch: d.unit.ch, lv: d.unit.lv };

    // 建造格高亮
    var cell = M.buildCellAt(d.x, d.y, 'p');
    if (cell) {
      var occ = unitAt(cell.c, cell.r);
      var ok = false;
      if (!occ && (card.kind === 's' || card.kind === 'g')) ok = true;
      if (occ && (!d.unit || occ !== d.unit) && Board.combineUnit(occ, { kind: 's', ch: card.ch, lv: card.lv })) ok = true;
      var x = L.mapX + cell.c * L.cellW, y = L.mapY + cell.r * L.cellH;
      ctx.save();
      ctx.strokeStyle = ok ? '#FFE066' : 'rgba(255,224,102,0.45)';
      ctx.lineWidth = 3 + pulse * 1.4;
      ctx.lineJoin = 'round';
      R.roundRect(ctx, x + 2, y + 2, L.cellW - 4, L.cellH - 4, 9);
      ctx.stroke();
      ctx.restore();
    }
    // 可合成目标：备战席槽
    var bi = benchSlotAt(d.x, d.y);
    if (bi >= 0 && bi !== d.idx && G.bench[bi] && Board.tryCombine(card, G.bench[bi])) {
      var sx = L.bench.x + bi * (L.bench.slotW + L.bench.gap);
      ctx.save();
      ctx.strokeStyle = '#FFE066'; ctx.lineWidth = 3 + pulse * 1.2;
      R.roundRect(ctx, sx - 1, L.bench.y - 1, L.bench.slotW + 2, L.bench.slotH + 2, 13);
      ctx.stroke();
      ctx.restore();
    }
    // 可合成目标：场上单位
    var tu = unitAtPixel(d.x, d.y);
    if (tu && (!d.unit || tu !== d.unit) && Board.combineUnit(tu, { kind: 's', ch: card.ch, lv: card.lv })) {
      ctx.save();
      ctx.strokeStyle = '#FFE066'; ctx.lineWidth = 3 + pulse * 1.2;
      ctx.beginPath(); ctx.arc(tu.x, tu.y, L.cell * 0.46, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 拖拽中的牌
    var s = d.src === 'bench' ? L.bench.slotW - 1 : L.cell * 0.9;
    var dy = d.y - 10;
    if (d.src === 'bench') {
      UI.drawCardTile(ctx, d.card, d.x, dy, s);
    } else {
      R.tile(ctx, d.x, dy, s, d.unit.ch, { kind: 'ally', lv: d.unit.lv, hl: true, alpha: 0.96 });
    }
  }

  function nowSec() {
    if (typeof performance !== 'undefined' && performance.now) return performance.now() / 1000;
    return Date.now() / 1000;
  }

  function draw() {
    R.paper(ctx, VW, VH);
    if (UI.scene === 'start') {
      UI.drawStart(ctx, VW, VH, Rank.label(rankState));
    } else if (UI.scene === 'battle') {
      R.drawBoard(ctx, L, M, DPR);
      drawUnits();
      drawGuards();
      drawEffects();
      drawParts();
      UI.drawHUD(ctx, VW, VH, G, Rank.label(rankState), M.curName());
      UI.drawBench(ctx, G, L, VW);
      drawFloaters();
      drawBanner();
      drawDrag();
      if (G.paused) UI.drawPause(ctx, VW, VH);
    } else if (UI.scene === 'nanRoad') {
      var curIdx = NAN81.getCurrentNanIndex(rankState.rankIdx, rankState.subLevelIdx);
      UI.drawNanRoadScene(ctx, VW, VH, curIdx, UI.nanSelected, nowSec());
    } else if (UI.scene === 'settle') {
      UI.drawSettle(ctx, VW, VH, UI._lastWin, rankState, G ? G.wave : 0);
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

  // 只读调试句柄：供无头自动化测试读取对局状态
  ZY.debugGame = function () { return G; };

  // ---- 调试参数：?auto=1&scene=battle|pause|settle|road&theme=ember&demo=1&wave=3&bot=1 ----
  function setEnemyPos(en, segIdx) {
    var rs = M.routesOf ? M.routesOf(en.side) : [];
    var p = rs[en.route || 0] || M.pathOf(en.side);
    var idx = Math.max(0, Math.min(p.length - 1, segIdx));
    var cc = M.cellCenter(p[idx][0], p[idx][1]);
    en.seg = idx; en.segT = 0.5;
    en.x = cc.x; en.y = cc.y;
  }
  function seedDemo() {
    var cellsP = M.buildOf('p'), cellsE = M.buildOf('e');
    var picksP = [['棒', 2], ['耙', 1], ['弩', 3], ['鞭', 2], ['棒', 4], ['弩', 1]];
    picksP.forEach(function (d, i) {
      var c = cellsP[i % cellsP.length];
      if (c && !unitAt(c[0], c[1])) placeUnit({ kind: 's', ch: d[0], lv: d[1] }, 'p', c[0], c[1]);
    });
    var cg = cellsP[cellsP.length - 1];
    if (cg && !unitAt(cg[0], cg[1])) placeUnit({ kind: 'g', name: '悟空' }, 'p', cg[0], cg[1]);
    [['耙', 2], ['鞭', 1], ['弩', 2]].forEach(function (d, i) {
      var c = cellsE[i % cellsE.length];
      if (c && !unitAt(c[0], c[1])) placeUnit({ kind: 's', ch: d[0], lv: d[1] }, 'e', c[0], c[1]);
    });
    G.bench = [
      { kind: 's', ch: '棒', lv: 2 }, { kind: 's', ch: '弩', lv: 1 },
      { kind: 'f', ch: '悟' }, { kind: 'f', ch: '空' }, { kind: 'g', name: '八戒' }
    ];
    G.mantou = 46;
    var es = Enemies.spawnWave(G.wave, 'p'), ee = Enemies.spawnWave(G.wave, 'e');
    es.forEach(function (en, i) { en.spawnDelay = 0; setEnemyPos(en, i * 3 + 2); });
    ee.forEach(function (en, i) { en.spawnDelay = 0; setEnemyPos(en, i * 3 + 4); });
    G.enemies = es.concat(ee);
    G.waveState = 'fighting';
  }
  (function debugInit() {
    if (typeof location === 'undefined') return;
    var q = location.search || '';
    function val(k) { var m = q.match(new RegExp('[?&]' + k + '=([^&]+)')); return m ? decodeURIComponent(m[1]) : null; }
    var theme = val('theme');
    if (theme && M.THEME_DEFS && M.THEME_DEFS[theme]) M.forceTheme = theme;
    var scene = val('scene');
    if (val('auto') === '1' || scene) {
      newGame();
      if (scene === 'road') {
        UI.scene = 'nanRoad';
        UI.nanSelected = val('sel') ? parseInt(val('sel'), 10) : null;
        if (val('rank')) rankState.rankIdx = parseInt(val('rank'), 10);
        return;
      }
      if (scene === 'settle') {
        UI._lastWin = val('win') !== '0';
        rankState.stars = val('stars') != null ? parseInt(val('stars'), 10) : 3;
        G.wave = val('wave') ? parseInt(val('wave'), 10) : 9;
        UI.scene = 'settle';
        return;
      }
      if (scene === 'pause') { G.paused = true; return; }
      if (val('demo') === '1') {
        G.wave = parseInt(val('wave') || '4', 10);
        seedDemo();
        if (val('drag')) {
          var dp = val('drag').split(',');
          var di = parseInt(dp[0], 10);
          if (G.bench[di]) {
            G.drag = {
              src: 'bench', idx: di, card: G.bench[di],
              x: dp[1] ? parseFloat(dp[1]) : VW / 2,
              y: dp[2] ? parseFloat(dp[2]) : L.mapY + L.boardH * 0.65
            };
          }
        }
      } else if (val('wave')) {
        var wn = parseInt(val('wave'), 10);
        for (var i = 0; i < wn; i++) startWave();
        if (val('nobanner') === '1') G.banner = null;
      }
      if (val('paused') === '1') G.paused = true;
    }
  })();

  A.requestAnimationFrame(loop);
})();
