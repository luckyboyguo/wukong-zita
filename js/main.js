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
      banner: null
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
    var boss = (G.wave % 5 === 0);
    G.banner = {
      text: '第 ' + G.wave + ' 波',
      sub: boss ? '牛魔王现身！' : '妖军来袭',
      t: 0, dur: 1.5, boss: boss
    };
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
      if (en.side === 'p') { G.hearts--; G.shakeP = 0.5; } else { G.aiHearts--; G.shakeE = 0.5; }
    });
    if (G.hearts <= 0) { endMatch(false); return; }
    if (G.aiHearts <= 0) { endMatch(true); return; }

    // 战斗结算
    Battle.update(G.units, G.enemies, dt, function (u, target, dmg) {
      // 击杀奖励双方对称：防守方得蟠桃
      if (target.hp <= 0) {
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
  function drawGuards() {
    var pa = M.adouOf('p'), ea = M.adouOf('e');
    var pc = M.cellCenter(pa[0], pa[1]), ec = M.cellCenter(ea[0], ea[1]);
    var bounds = { x0: L.mapX, x1: L.mapX + L.boardW };
    R.guard(ctx, ec.x, ec.y, L.cell * 0.94, 'e', G.aiHearts, C.ECON.hearts, G.shakeE > 0, G.t, ea[1] === 0, bounds);
    R.guard(ctx, pc.x, pc.y, L.cell * 0.94, 'p', G.hearts, C.ECON.hearts, G.shakeP > 0, G.t, pa[1] === 0, bounds);
  }

  function drawUnits() {
    // 场上单位
    G.units.forEach(function (u) {
      var s = L.cell * 0.84;
      if (u.kind === 'g') {
        R.tile(ctx, u.x, u.y, s, u.name[0], { kind: 'general' });
      } else if (u.attackT > 0 && R.weaponAttack(ctx, u.x, u.y, L.cell * 0.94, u.ch, u.attackT)) {
        // 攻击瞬间：字牌变形为对应兵器（棒/耙/弩/鞭）
      } else {
        var k = u.side === 'p' ? 'ally' : 'enemy';
        R.tile(ctx, u.x, u.y, s, u.ch, { kind: k, lv: u.lv });
      }
    });
    // 敌军
    G.enemies.forEach(function (en, idx) {
      if (en.spawnDelay > 0) return;
      var s = L.cell * Math.max(0.72, en.size);
      var wob = Math.sin(G.t * 7 + idx * 1.3 + en.seg) * 0.055;
      R.tile(ctx, en.x, en.y, s, en.ch, { kind: en.boss ? 'boss' : 'enemy', rot: wob });
      // 血条
      var bw = Math.max(22, s * 0.9), bh = en.boss ? 6 : 4.5;
      var bx = en.x - bw / 2, by = Math.max(L.mapY + 8, en.y - s * 0.70 - (en.boss ? 10 : 4));
      R.roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, (bh + 2) / 2);
      ctx.fillStyle = 'rgba(30,18,26,0.78)'; ctx.fill();
      var ratio = Math.max(0, Math.min(1, en.hp / en.maxHp));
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
