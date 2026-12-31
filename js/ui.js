// 界面层：开始页场景插画、胶囊化 HUD、木质备战席托盘、暂停/结算面板、81难珠串路线图
// 只负责绘制与回传热区（UI.hot / UI.pauseBtns），交互逻辑在 main.js
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var R = ZY.R;
  var UI = {};

  UI.scene = 'start';
  UI.nanFlash = { index: 0, progress: 0 };
  UI.pauseBtns = null; // 暂停菜单按钮矩形，绘制时填充，供 main.js 命中检测
  UI.hot = {};         // 各场景按钮热区
  UI.nanSelected = null;

  function now() {
    if (typeof performance !== 'undefined' && performance.now) return performance.now() / 1000;
    return Date.now() / 1000;
  }

  function chapterOf(nanIndex) {
    var NAN81 = ZY.NAN81, acc = 0;
    for (var i = 0; i < NAN81.CHAPTERS.length; i++) {
      var c = NAN81.CHAPTERS[i];
      if (nanIndex <= acc + c.nanCount) return { ch: c, index: i, start: acc + 1 };
      acc += c.nanCount;
    }
    return null;
  }

  // ---------- 开始页场景 ----------
  function cloud(ctx, x, y, s, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x - s * 0.56, y, s * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - s * 0.26, s * 0.58, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * 0.60, y, s * 0.40, 0, Math.PI * 2); ctx.fill();
    R.roundRect(ctx, x - s * 0.80, y - s * 0.04, s * 1.60, s * 0.46, s * 0.23); ctx.fill();
    ctx.restore();
  }

  function hills(ctx, w, h, baseY, amp, color, phase) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, baseY);
    for (var x = 0; x <= w; x += 6) {
      var y = baseY
        - (Math.sin(x / w * Math.PI * 2.0 + phase) * 0.5 + 0.5) * amp
        - Math.sin(x / w * Math.PI * 5.0 + phase * 2.0) * amp * 0.16;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  function pagoda(ctx, x, baseY, size) {
    ctx.save();
    var tiers = 3;
    for (var i = 0; i < tiers; i++) {
      var tw = size * (1 - i * 0.20);
      var th = size * 0.34;
      var ty = baseY - i * size * 0.42;
      // 塔身
      ctx.fillStyle = '#4A7F77';
      ctx.fillRect(x - tw * 0.32, ty - th, tw * 0.64, th);
      // 挑檐屋顶
      ctx.fillStyle = '#33605A';
      ctx.beginPath();
      ctx.moveTo(x - tw * 0.66, ty - th + size * 0.03);
      ctx.quadraticCurveTo(x - tw * 0.32, ty - th - size * 0.04, x, ty - th - size * 0.10);
      ctx.quadraticCurveTo(x + tw * 0.32, ty - th - size * 0.04, x + tw * 0.66, ty - th + size * 0.03);
      ctx.quadraticCurveTo(x + tw * 0.46, ty - th + size * 0.12, x + tw * 0.34, ty - th + size * 0.10);
      ctx.lineTo(x - tw * 0.34, ty - th + size * 0.10);
      ctx.quadraticCurveTo(x - tw * 0.46, ty - th + size * 0.12, x - tw * 0.66, ty - th + size * 0.03);
      ctx.closePath();
      ctx.fill();
      // 窗
      ctx.fillStyle = '#FFD98A';
      ctx.fillRect(x - tw * 0.06, ty - th * 0.74, tw * 0.12, th * 0.34);
    }
    // 塔刹
    var topY = baseY - tiers * size * 0.42 - size * 0.06;
    ctx.fillStyle = '#33605A';
    ctx.fillRect(x - size * 0.02, topY, size * 0.04, size * 0.26);
    ctx.beginPath(); ctx.arc(x, topY - size * 0.02, size * 0.075, 0, Math.PI * 2);
    ctx.fillStyle = '#FFC93C'; ctx.fill();
    ctx.restore();
  }

  function drawTitle(ctx, cx, cy, size) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    R.font(ctx, size, true);
    // 底部投影
    ctx.fillStyle = 'rgba(96,42,24,0.24)';
    ctx.fillText('西游字塔', cx, cy + size * 0.10);
    // 墨色粗描边
    ctx.lineJoin = 'round';
    ctx.strokeStyle = R.INK; ctx.lineWidth = size * 0.20;
    ctx.strokeText('西游字塔', cx, cy);
    // 金黄渐变填充
    var g = ctx.createLinearGradient(0, cy - size * 0.55, 0, cy + size * 0.55);
    g.addColorStop(0, '#FFF8CC'); g.addColorStop(0.45, '#FFD64F'); g.addColorStop(1, '#F28D1F');
    ctx.fillStyle = g;
    ctx.fillText('西游字塔', cx, cy);
    // 顶部白色反光
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = size * 0.028;
    ctx.strokeText('西游字塔', cx, cy - size * 0.02);
    ctx.restore();
  }

  function drawStartScenery(ctx, w, h, t) {
    // 暖阳光晕
    var sx = w * 0.78, sy = h * 0.125;
    var rg = ctx.createRadialGradient(sx, sy, 4, sx, sy, w * 0.36);
    rg.addColorStop(0, 'rgba(255,224,130,0.8)'); rg.addColorStop(1, 'rgba(255,224,130,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
    ctx.beginPath(); ctx.arc(sx, sy, w * 0.072, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE08A'; ctx.fill();
    ctx.strokeStyle = 'rgba(240,170,60,0.5)'; ctx.lineWidth = 2; ctx.stroke();

    // 流云
    cloud(ctx, w * 0.16 + Math.sin(t * 0.25) * 5, h * 0.095, 22, 'rgba(255,255,255,0.86)');
    cloud(ctx, w * 0.58 + Math.cos(t * 0.22) * 7, h * 0.052, 15, 'rgba(255,255,255,0.72)');
    cloud(ctx, w * 0.07, h * 0.33, 12, 'rgba(255,255,255,0.6)');
    cloud(ctx, w * 0.94, h * 0.29, 14, 'rgba(255,255,255,0.55)');

    // 层叠远山
    hills(ctx, w, h, h * 0.725, 42, '#D5EBD8', 0.4);
    hills(ctx, w, h, h * 0.775, 46, '#B0DCBD', 2.0);
    hills(ctx, w, h, h * 0.845, 50, '#8BCBA6', 3.6);
    pagoda(ctx, w * 0.72, h * 0.80, Math.min(w * 0.125, 46));
    hills(ctx, w, h, h * 0.905, 34, '#74BA96', 1.1);
  }

  var START_TILES = [
    { ch: '棒', lv: 2, fx: 0.125, fy: 0.365, sf: 0.150, rot: -0.20, ph: 0.0 },
    { ch: '耙', lv: 1, fx: 0.875, fy: 0.350, sf: 0.140, rot: 0.18, ph: 1.3 },
    { ch: '弩', lv: 3, fx: 0.115, fy: 0.785, sf: 0.130, rot: 0.14, ph: 2.1 },
    { ch: '鞭', lv: 1, fx: 0.885, fy: 0.800, sf: 0.140, rot: -0.15, ph: 3.2 }
  ];

  UI.drawStart = function (ctx, w, h, rankLabel) {
    var t = now();
    R.paper(ctx, w, h);
    drawStartScenery(ctx, w, h, t);

    // 装饰字牌
    START_TILES.forEach(function (it) {
      var s = Math.min(w * it.sf, 62);
      var dy = Math.sin(t * 1.3 + it.ph) * 6;
      R.tile(ctx, w * it.fx, h * it.fy + dy, s, it.ch, { kind: 'ally', lv: it.lv, rot: it.rot });
    });

    // 标题组
    var size = Math.min(w * 0.165, 66);
    drawTitle(ctx, w / 2, h * 0.185, size);

    // 副标题胶囊
    R.font(ctx, 14, true);
    var subText = '文字合成 · 策略塔防';
    var tw = ctx.measureText(subText).width;
    var subW = tw + 40, subH = 30, subX = (w - subW) / 2, subY = h * 0.185 + size * 0.80;
    R.roundRect(ctx, subX, subY, subW, subH, 15); ctx.fillStyle = '#FFF9EA'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = R.INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(subText, w / 2, subY + subH / 2 + 1);

    // 按钮
    var bw = Math.min(w - 108, 226), bh = 64;
    var bx = (w - bw) / 2, by = h * 0.50;
    R.button(ctx, { x: bx, y: by, w: bw, h: bh, label: '开始取经', fs: 27 }, { variant: 'primary' });
    var by2 = by + bh + 20, bh2 = 54;
    R.button(ctx, { x: bx, y: by2, w: bw, h: bh2, label: '九九八十一难', fs: 21 }, { variant: 'cream' });
    UI.hot.start = { x: bx - 6, y: by - 6, w: bw + 12, h: bh + 12 };
    UI.hot.road = { x: bx - 6, y: by2 - 6, w: bw + 12, h: bh2 + 12 };

    // 提示
    var hintText = '拖拽字牌布阵 · 同字同级二合一升星';
    R.font(ctx, 12, true);
    var htw = ctx.measureText(hintText).width;
    R.roundRect(ctx, w / 2 - htw / 2 - 12, h - 122, htw + 24, 24, 12);
    ctx.fillStyle = 'rgba(255,250,238,0.82)'; ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(58,39,48,0.78)';
    ctx.fillText(hintText, w / 2, h - 109);
    ctx.textBaseline = 'alphabetic';

    // 段位胶囊
    var rw = Math.min(w - 80, 236), rh = 36, rx = (w - rw) / 2, ry = h - 76;
    R.roundRect(ctx, rx, ry, rw, rh, 18); ctx.fillStyle = 'rgba(255,250,238,0.92)'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2; ctx.stroke();
    R.star(ctx, rx + 22, ry + rh / 2 + 1, 8, '#FFC93C', R.INK);
    R.font(ctx, 13, true); ctx.fillStyle = R.INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('当前段位 ' + (rankLabel || ''), rx + 38, ry + rh / 2 + 1);
  };

  // ---------- HUD ----------
  UI.drawHUD = function (ctx, w, h, state, rankLabel, themeName) {
    var HUD_H = 64;
    ctx.save();
    // 背板
    var g = ctx.createLinearGradient(0, 0, 0, HUD_H);
    g.addColorStop(0, 'rgba(255,248,234,0.96)'); g.addColorStop(1, 'rgba(255,246,230,0.70)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, HUD_H);
    ctx.fillStyle = 'rgba(58,39,48,0.12)'; ctx.fillRect(0, HUD_H - 1, w, 1);

    // 左：蟠桃胶囊（宽度随数字自适应；击杀蟠桃飞入时弹跳）
    R.font(ctx, 17, true);
    var mtw = ctx.measureText(String(state.mantou)).width;
    var pill = { x: 10, y: 9, w: Math.max(84, mtw + 38), h: 28 };
    UI.pillPos = { x: pill.x + pill.w / 2, y: pill.y + pill.h / 2 };
    var pulse = state.pillPulse || 0;
    var psc = 1 + 0.16 * pulse;
    ctx.save();
    ctx.translate(UI.pillPos.x, UI.pillPos.y);
    ctx.scale(psc, psc);
    ctx.translate(-UI.pillPos.x, -UI.pillPos.y);
    R.roundRect(ctx, pill.x, pill.y + 2, pill.w, pill.h, 14); ctx.fillStyle = 'rgba(58,39,48,0.18)'; ctx.fill();
    R.roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 14); ctx.fillStyle = '#FFF9EA'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2; ctx.stroke();
    // 桃 + 数字整组水平居中
    var mInner = 20 + 3 + mtw;
    var mLeft = pill.x + (pill.w - mInner) / 2;
    R.peachIcon(ctx, mLeft + 10, pill.y + 14, 20);
    R.font(ctx, 17, true); ctx.fillStyle = '#7A4A1E';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(String(state.mantou), mLeft + 23, pill.y + 15);
    ctx.restore();

    // 左：己方红心（漏怪时左右尖抖）
    var hs = state.heartShake || 0;
    for (var i = 0; i < C.ECON.hearts; i++) {
      var hx = 23 + i * 19;
      if (hs > 0) hx += Math.sin(hs * 48 + i * 1.7) * 3.2 * hs;
      R.heart(ctx, hx, 51, 15, i < state.hearts, {});
    }

    // 中：主题名 + 波次 + 进度珠
    var cx = w / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    R.font(ctx, 12, true); ctx.fillStyle = 'rgba(58,39,48,0.68)';
    ctx.fillText(themeName || '', cx, 16);
    R.font(ctx, 14, true); ctx.fillStyle = R.INK;
    ctx.fillText('波次 ' + state.wave + '/' + C.MAX_WAVE, cx, 34);
    var total = C.MAX_WAVE, tw = 8, gap = 3, bw = total * tw + (total - 1) * gap;
    var bx0 = cx - bw / 2, by0 = 41;
    for (var k = 0; k < total; k++) {
      var bx = bx0 + k * (tw + gap);
      R.roundRect(ctx, bx, by0, tw, 7, 3.5);
      ctx.fillStyle = k < state.wave ? '#FFC93C' : '#E5D3BA';
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,39,48,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    }

    // 右：段位 + 对方红心
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    R.font(ctx, 12, true); ctx.fillStyle = 'rgba(58,39,48,0.75)';
    ctx.fillText(rankLabel || '', w - 58, 22);
    var ax0 = w - 68 - (C.ECON.hearts - 1) * 17;
    for (var j = 0; j < C.ECON.hearts; j++) {
      R.heart(ctx, ax0 + j * 17, 43, 13, j < state.aiHearts, {});
    }

    // 暂停圆钮
    var pcx = w - 30, pcy = 32, pcr = 19;
    ctx.beginPath(); ctx.arc(pcx, pcy + 2, pcr, 0, Math.PI * 2); ctx.fillStyle = 'rgba(58,39,48,0.2)'; ctx.fill();
    ctx.beginPath(); ctx.arc(pcx, pcy, pcr, 0, Math.PI * 2); ctx.fillStyle = '#FFF9EA'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = R.INK;
    if (state.paused) {
      ctx.beginPath();
      ctx.moveTo(pcx - 4, pcy - 7); ctx.lineTo(pcx + 7, pcy); ctx.lineTo(pcx - 4, pcy + 7);
      ctx.closePath(); ctx.fill();
    } else {
      R.roundRect(ctx, pcx - 7.5, pcy - 7, 5.2, 14, 2); ctx.fill();
      R.roundRect(ctx, pcx + 2.3, pcy - 7, 5.2, 14, 2); ctx.fill();
    }
    ctx.restore();
  };

  // ---------- 备战席 ----------
  function drawCardTile(ctx, card, x, y, s) {
    if (card.kind === 'f') R.tile(ctx, x, y, s, card.ch, { kind: 'frag' });
    else if (card.kind === 'g') R.tile(ctx, x, y, s, card.name[0], { kind: 'general' });
    else if (card.kind === 'shovel') R.tile(ctx, x, y, s, '铲', { kind: 'frag' });
    else R.tile(ctx, x, y, s, card.ch, { kind: 'ally', lv: card.lv || 1 });
  }
  UI.drawCardTile = drawCardTile;

  UI.drawBench = function (ctx, G, L, w) {
    var B = ZY.Board;
    var tr = L.bench.tray;
    ctx.save();
    // 木托盘
    R.panel(ctx, tr.x, tr.y, tr.w, tr.h, 20, { fill: '#FFF7E6', offsetY: 4, shadowAlpha: 0.22 });
    // 托盘顶部细高光
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    R.roundRect(ctx, tr.x + 5, tr.y + 4, tr.w - 10, tr.h - 8, 17); ctx.stroke();

    for (var i = 0; i < 5; i++) {
      var sx = L.bench.x + i * (L.bench.slotW + L.bench.gap);
      var sy = L.bench.y, sw = L.bench.slotW, sh = L.bench.slotH;
      R.roundRect(ctx, sx, sy, sw, sh, 12);
      ctx.fillStyle = '#EBD9BC'; ctx.fill();
      ctx.strokeStyle = 'rgba(58,39,48,0.55)'; ctx.lineWidth = 2; ctx.stroke();
      // 槽内顶影
      ctx.save();
      R.roundRect(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 11); ctx.clip();
      ctx.fillStyle = 'rgba(120,84,52,0.16)'; ctx.fillRect(sx, sy, sw, 8);
      ctx.restore();

      var card = G.bench[i];
      if (card && !(G.drag && G.drag.src === 'bench' && G.drag.idx === i)) {
        // 牌面宽度与卡槽内框一致，纵向按牌体视觉中心（-0.03s）对齐
        var s = Math.min(sw, sh) - 1;
        var tx = sx + sw / 2, ty = sy + sh / 2 + s * 0.03;
        var anim = G.benchAnimT != null && G.benchAnimT >= 0;
        if (!anim) {
          drawCardTile(ctx, card, tx, ty, s);
        } else {
          // 征兵动画：新牌从征兵按钮抛出、逐张错峰飞入卡槽并放大回弹
          var bt = G.benchAnimT - i * 0.045;
          if (bt >= 0) {
            var bp = Math.min(1, bt / 0.24);
            if (bp >= 1) {
              drawCardTile(ctx, card, tx, ty, s);
            } else {
              var be = 1 - Math.pow(1 - bp, 3);
              var fx0 = L.recruitBtn.x + L.recruitBtn.w / 2 - 8, fy0 = L.recruitBtn.y + 12;
              var bx1 = fx0 + (tx - fx0) * be;
              var by1 = fy0 + (ty - fy0) * be - Math.sin(bp * Math.PI) * 24;
              var bsc = 0.5 + 0.5 * be;
              drawCardTile(ctx, card, bx1, by1, s * bsc);
            }
          }
        }
      }
    }

    // 征兵按钮 + 费用胶囊（点击时按钮鼓一下）
    var cost = B.recruitCost(G.recruitCount);
    var btnP = G.btnPulse || 0;
    ctx.save();
    if (btnP > 0) {
      var bxs = L.recruitBtn.x + L.recruitBtn.w / 2, bys = L.recruitBtn.y + L.recruitBtn.h / 2;
      var bks = 1 + 0.09 * btnP;
      ctx.translate(bxs, bys); ctx.scale(bks, bks); ctx.translate(-bxs, -bys);
    }
    R.button(ctx, { x: L.recruitBtn.x, y: L.recruitBtn.y, w: L.recruitBtn.w, h: L.recruitBtn.h, label: '征兵', fs: 23, disabled: G.mantou < cost }, { variant: 'gold' });
    ctx.restore();
    var cw = 56, chh = 20;
    var cx0 = L.recruitBtn.x + L.recruitBtn.w / 2 - cw / 2;
    var cy0 = L.recruitBtn.y + L.recruitBtn.h + 3;
    R.roundRect(ctx, cx0, cy0, cw, chh, chh / 2);
    ctx.fillStyle = G.mantou >= cost ? '#FFF3D6' : '#EFE3D0'; ctx.fill();
    ctx.strokeStyle = 'rgba(58,39,48,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    R.font(ctx, 12, true);
    var costTw = ctx.measureText(String(cost)).width;
    var cInner = 17 + 3 + costTw;
    var cLeft = cx0 + (cw - cInner) / 2;
    R.peachIcon(ctx, cLeft + 8.5, cy0 + 9, 17);
    ctx.fillStyle = '#7A4A1E'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(String(cost), cLeft + 20, cy0 + 11);
    ctx.restore();
  };

  // ---------- 暂停菜单 ----------
  UI.drawPause = function (ctx, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(28,16,28,0.58)'; ctx.fillRect(0, 0, w, h);
    var pw = Math.min(w * 0.80, 300), ph = 300;
    var px = (w - pw) / 2, py = (h - ph) / 2;
    R.panel(ctx, px, py, pw, ph, 26, { fill: '#FFF9EC', offsetY: 5 });

    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    R.font(ctx, 28, true); ctx.fillStyle = R.INK;
    ctx.fillText('暂 停', w / 2, py + 54);
    ctx.fillStyle = 'rgba(58,39,48,0.30)';
    R.roundRect(ctx, w / 2 - 24, py + 66, 48, 4, 2); ctx.fill();

    var bw = pw - 64, bh = 52, bx = px + 32, by = py + 86;
    var btns = {
      resume: { x: bx, y: by, w: bw, h: bh, label: '继续', fs: 21 },
      restart: { x: bx, y: by + 62, w: bw, h: bh, label: '重新开始', fs: 20 },
      quit: { x: bx, y: by + 124, w: bw, h: bh, label: '回主菜单', fs: 20 }
    };
    R.button(ctx, btns.resume, { variant: 'gold' });
    R.button(ctx, btns.restart, { variant: 'cream' });
    R.button(ctx, btns.quit, { variant: 'cream' });
    UI.pauseBtns = btns;
    ctx.restore();
  };

  // ---------- 结算 ----------
  UI.drawSettle = function (ctx, w, h, win, rankState, wave) {
    ctx.save();
    ctx.fillStyle = 'rgba(28,16,28,0.60)'; ctx.fillRect(0, 0, w, h);
    var pw = Math.min(w * 0.84, 326), ph = 388;
    var px = (w - pw) / 2, py = (h - ph) / 2 - 6;
    R.panel(ctx, px, py, pw, ph, 28, { fill: '#FFF9EC', offsetY: 5 });
    var cx = w / 2;

    // 奖章
    var my = py + 14;
    if (win) {
      ctx.save();
      ctx.translate(cx, my);
      for (var i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate(i / 12 * Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,201,60,0.55)' : 'rgba(255,226,122,0.35)';
        ctx.beginPath();
        ctx.moveTo(-5, -42); ctx.lineTo(0, -58 - (i % 2) * 4); ctx.lineTo(5, -42);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    var mr = 38;
    ctx.beginPath(); ctx.arc(cx, my, mr, 0, Math.PI * 2);
    var mg = ctx.createLinearGradient(0, my - mr, 0, my + mr);
    if (win) { mg.addColorStop(0, '#FFE88E'); mg.addColorStop(0.5, '#FFC93C'); mg.addColorStop(1, '#DB8E1C'); }
    else { mg.addColorStop(0, '#C9BEC6'); mg.addColorStop(0.5, '#9C8A96'); mg.addColorStop(1, '#6E5D6A'); }
    ctx.fillStyle = mg; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, my, mr - 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    if (win) {
      R.star(ctx, cx, my + 1, 18, '#FFF8DC', R.INK);
    } else {
      ctx.fillStyle = '#E6DCE4';
      ctx.beginPath(); ctx.arc(cx - 9, my + 2, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 8, my, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 1, my + 8, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = R.INK; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 14, my + 15); ctx.lineTo(cx + 16, my + 15); ctx.stroke();
    }

    // 标题与副题
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    R.font(ctx, 25, true); ctx.fillStyle = R.INK;
    ctx.fillText(win ? '取经又进一步！' : '此劫未渡', cx, py + 108);
    R.font(ctx, 13, false); ctx.fillStyle = 'rgba(58,39,48,0.65)';
    ctx.fillText(win ? '劫难已渡，功德见长' : '重整旗鼓，再渡此劫', cx, py + 132);

    // 星级
    var stars = rankState ? rankState.stars : 0;
    for (var sIdx = 0; sIdx < 5; sIdx++) {
      R.star(ctx, cx - 2 * 27 + sIdx * 27, py + 164, 11, sIdx < stars ? '#FFC93C' : '#E7D8C2', R.INK);
    }
    // 段位
    R.font(ctx, 15, true); ctx.fillStyle = R.INK;
    ctx.fillText(rankState ? ZY.Rank.label(rankState) : '', cx, py + 198);

    // 分隔线
    ctx.strokeStyle = 'rgba(58,39,48,0.14)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px + 36, py + 216); ctx.lineTo(px + pw - 36, py + 216); ctx.stroke();

    // 战绩
    R.font(ctx, 13, false); ctx.fillStyle = 'rgba(58,39,48,0.75)';
    ctx.fillText('本局撑过 ' + (wave || 0) + ' / ' + C.MAX_WAVE + ' 波', cx, py + 244);

    // 按钮
    var btn = { x: cx - 84, y: py + ph - 78, w: 168, h: 56, label: '继续', fs: 23 };
    R.button(ctx, btn, { variant: win ? 'gold' : 'primary' });
    UI.hot.settle = { x: btn.x - 10, y: btn.y - 8, w: btn.w + 20, h: btn.h + 16 };
    ctx.restore();
  };

  // ---------- 81难取经路线图 ----------
  UI.drawNanRoadScene = function (ctx, w, h, currentIdx, selectedIdx, t) {
    var NAN81 = ZY.NAN81;
    R.paper(ctx, w, h);

    // 标题
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    R.font(ctx, 25, true); ctx.fillStyle = R.INK;
    ctx.fillText('九九八十一难', w / 2, 46);
    R.font(ctx, 12, false); ctx.fillStyle = 'rgba(58,39,48,0.62)';
    ctx.fillText('西行取经 · 已渡 ' + Math.max(0, currentIdx - 1) + ' / 81 难', w / 2, 66);

    // 返回圆钮
    var bx = 12, by = 14, br = 19;
    ctx.save();
    ctx.beginPath(); ctx.arc(bx + br, by + br + 2, br, 0, Math.PI * 2); ctx.fillStyle = 'rgba(58,39,48,0.22)'; ctx.fill();
    ctx.beginPath(); ctx.arc(bx + br, by + br, br, 0, Math.PI * 2); ctx.fillStyle = '#FFF9EC'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + br + 3, by + br - 8); ctx.lineTo(bx + br - 6, by + br); ctx.lineTo(bx + br + 3, by + br + 8);
    ctx.stroke();
    ctx.restore();
    UI.hot.nanBack = { x: 6, y: 8, w: 50, h: 50 };

    // 路线面板
    var px = 10, py = 80, pw = w - 20, ph = h - 80 - 112;
    R.drawNanRoad(ctx, px, py, pw, ph, currentIdx, selectedIdx, t || now());

    // 底部信息卡
    var sel = selectedIdx || currentIdx;
    if (sel < 1) sel = 1;
    if (sel > NAN81.TOTAL) sel = NAN81.TOTAL;
    var info = NAN81.getNanInfo(sel);
    var chInfo = chapterOf(sel);
    var col = chInfo ? R.nanColor(chInfo.ch.mapEdge) : '#FFC93C';
    var card = { x: 12, y: h - 100, w: w - 24, h: 66 };
    R.panel(ctx, card.x, card.y, card.w, card.h, 18, { fill: '#FFFBF0', offsetY: 3, shadowAlpha: 0.2 });
    R.roundRect(ctx, card.x + 12, card.y + 12, 7, card.h - 24, 3.5);
    ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    R.font(ctx, 12, true); ctx.fillStyle = 'rgba(58,39,48,0.72)';
    ctx.fillText('第 ' + sel + ' 难 · ' + (chInfo ? chInfo.ch.theme : ''), card.x + 28, card.y + 25);
    R.font(ctx, 19, true); ctx.fillStyle = R.INK;
    ctx.fillText(info ? info.name : '', card.x + 28, card.y + 50);

    // 状态章
    var status, chipBg, chipFg;
    if (sel < currentIdx) { status = '已渡'; chipBg = '#57C08A'; chipFg = '#FFFFFF'; }
    else if (sel === currentIdx) { status = '当前'; chipBg = '#FFC93C'; chipFg = '#3A2730'; }
    else { status = '未至'; chipBg = '#E9DAC4'; chipFg = 'rgba(58,39,48,0.72)'; }
    var cw = 48, chh = 26;
    var cx0 = card.x + card.w - cw - 14, cy0 = card.y + (card.h - chh) / 2;
    R.roundRect(ctx, cx0, cy0, cw, chh, 13); ctx.fillStyle = chipBg; ctx.fill();
    ctx.strokeStyle = 'rgba(58,39,48,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    R.font(ctx, 13, true); ctx.fillStyle = chipFg;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(status, cx0 + cw / 2, cy0 + chh / 2 + 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  };

  // 过难播报（保留接口）
  UI.drawNanClearBanner = function (ctx, w, h, nanInfo, progress) {
    var fadeAlpha = progress < 0.2 ? progress / 0.2 : (progress > 0.8 ? (1 - progress) / 0.8 : 1);
    ctx.save();
    ctx.globalAlpha = fadeAlpha * 0.3;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    if (!nanInfo) return;
    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    ctx.fillStyle = C.COLORS.gold;
    R.font(ctx, 20, true);
    ctx.textAlign = 'center';
    ctx.fillText('第' + nanInfo.globalIndex + '难 · 已渡', w / 2, h * 0.42);
    ctx.fillStyle = '#FFFFFF';
    R.font(ctx, 28, true);
    ctx.fillText(nanInfo.name, w / 2, h * 0.48);
    ctx.restore();
  };

  ZY.UI = UI;
})();
