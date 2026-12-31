// 界面层：开始界面、图标化HUD、备战席、暂停菜单、胜负结算、取经路线图
// 命中热区由 main.js 按同一坐标定义；本模块只负责绘制与按钮矩形回传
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

  UI.drawStart = function (ctx, w, h) {
    R.paper(ctx, w, h);
    ctx.fillStyle = C.COLORS.textOutline;
    R.font(ctx, 40, true);
    ctx.textAlign = 'center';
    ctx.fillText('西游字塔', w / 2, h * 0.28);
    R.font(ctx, 18, false);
    ctx.fillText('文字合成策略塔防', w / 2, h * 0.34);

    R.redButton(ctx, { x: w / 2 - 90, y: h * 0.55, w: 180, h: 60, label: '开始游戏', fs: 26 });
    R.redButton(ctx, { x: w / 2 - 90, y: h * 0.65, w: 180, h: 60, label: '取经路线', fs: 26 });
  };

  UI.drawNanRoadScene = function (ctx, w, h, currentNanIndex) {
    R.paper(ctx, w, h);
    ctx.fillStyle = C.COLORS.textOutline;
    R.font(ctx, 24, true);
    ctx.textAlign = 'center';
    ctx.fillText('九九八十一难 · 取经路线', w / 2, 40);

    var roadH = h * 0.5;
    R.drawNanRoad(ctx, w, roadH, currentNanIndex, UI.nanFlash.index, UI.nanFlash.progress);
    R.redButton(ctx, { x: w / 2 - 70, y: h - 90, w: 140, h: 50, label: '返回', fs: 22 });
  };

  UI.drawNanClearBanner = function (ctx, w, h, nanInfo, progress) {
    var fadeAlpha = progress < 0.2 ? progress / 0.2 : (progress > 0.8 ? (1 - progress) / 0.2 : 1);
    ctx.save();
    ctx.globalAlpha = fadeAlpha * 0.3;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    if (!nanInfo) { return; }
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

    if (progress > 0.1 && progress < 0.9) {
      var pcount = 10;
      for (var i = 0; i < pcount; i++) {
        var px = w * 0.2 + (w * 0.6) * (i / pcount) + Math.sin(progress * 10 + i) * 10;
        var py = h * 0.75 - (progress - 0.1) / 0.8 * h * 0.35;
        ctx.save();
        ctx.globalAlpha = fadeAlpha * 0.8;
        R.star(ctx, px, py, 4, C.COLORS.gold);
        ctx.restore();
      }
    }
  };

  // HUD：图标化布局——左组馒头货币+己方红心，中间字塔波次，右组段位+对方红心
  UI.drawHUD = function (ctx, w, h, state, rankLabel) {
    var hudH = 56;
    ctx.fillStyle = 'rgba(45,42,50,0.06)';
    ctx.fillRect(0, 0, w, hudH);
    ctx.strokeStyle = 'rgba(45,42,50,0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, hudH + 0.5); ctx.lineTo(w, hudH + 0.5); ctx.stroke();

    // 左组：馒头图标+数量，下方己方红心行
    R.mantouIcon(ctx, 26, 20, 26);
    ctx.fillStyle = C.COLORS.textOutline;
    R.font(ctx, 17, true);
    ctx.textAlign = 'left';
    ctx.fillText(String(state.mantou), 44, 26);
    for (var i = 0; i < C.ECON.hearts; i++) {
      R.heart(ctx, 20 + i * 17, 44, 13, i < state.hearts);
    }

    // 中间：字塔图标+波次进度
    R.towerIcon(ctx, w / 2 - 36, 28, 26);
    ctx.fillStyle = C.COLORS.textOutline;
    R.font(ctx, 16, true);
    ctx.textAlign = 'left';
    ctx.fillText('波次 ' + state.wave + '/' + C.MAX_WAVE, w / 2 - 18, 34);

    // 右组：段位标签+对方红心行（右对齐，避开右上角暂停按钮）
    ctx.textAlign = 'right';
    R.font(ctx, 13, true);
    ctx.fillStyle = 'rgba(45,42,50,0.75)';
    ctx.fillText(rankLabel || '', w - 64, 22);
    for (var j = 0; j < C.ECON.hearts; j++) {
      R.heart(ctx, w - 70 - j * 15, 42, 11, j < state.aiHearts);
    }
    ctx.textAlign = 'left';
  };

  // 备战席：5 槽位可视化 + 征兵按钮（交互热区见 main.js benchSlotAt/recruitBtn）
  UI.drawBench = function (ctx, G, L, w) {
    var B = ZY.Board;
    ctx.fillStyle = 'rgba(45,42,50,0.08)';
    R.roundRect(ctx, 8, L.bench.y - 10, w - 16, L.benchH - 6, 16);
    ctx.fill();
    for (var i = 0; i < 5; i++) {
      var sx = L.bench.x + i * (L.bench.slotW + L.bench.gap);
      ctx.strokeStyle = 'rgba(45,42,50,0.35)';
      ctx.lineWidth = 2;
      R.roundRect(ctx, sx, L.bench.y, L.bench.slotW, L.bench.slotH, 10);
      ctx.stroke();
      var card = G.bench[i];
      // 被拖拽的卡不在原位绘制（拖拽层单独画高亮卡）
      if (card && !(G.drag && G.drag.src === 'bench' && G.drag.idx === i)) {
        var s = Math.min(L.bench.slotW, L.bench.slotH) * 0.82;
        var cx = sx + L.bench.slotW / 2, cy = L.bench.y + L.bench.slotH / 2;
        if (card.kind === 'f') R.mahjong(ctx, cx, cy, s, card.ch, { gold: true });
        else if (card.kind === 'g') R.mahjong(ctx, cx, cy, s, card.name[0], { gold: true });
        else R.mahjong(ctx, cx, cy, s, card.ch, { lv: card.lv });
      }
    }
    // 征兵按钮：整席替换 5 张，馒头不足时禁用
    var cost = B.recruitCost(G.recruitCount);
    R.redButton(ctx, { x: L.recruitBtn.x, y: L.recruitBtn.y, w: L.recruitBtn.w, h: L.recruitBtn.h, label: '征兵', fs: 24, disabled: G.mantou < cost });
    R.font(ctx, 13, true);
    ctx.fillStyle = C.COLORS.textOutline;
    ctx.textAlign = 'center';
    ctx.fillText(cost + ' 馒头', L.recruitBtn.x + L.recruitBtn.w / 2, L.recruitBtn.y + L.recruitBtn.h + 12);
    ctx.textAlign = 'left';
  };

  // 暂停菜单：遮罩+面板三按钮（继续/重新开始/回主菜单），矩形回传供命中检测
  UI.drawPause = function (ctx, w, h) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, w, h);
    var pw = Math.min(w * 0.78, 300), ph = 262;
    var px = (w - pw) / 2, py = (h - ph) / 2;
    ctx.fillStyle = '#FFF8E7';
    R.roundRect(ctx, px, py, pw, ph, 18);
    ctx.fill();
    ctx.strokeStyle = C.COLORS.textOutline;
    ctx.lineWidth = 2.5;
    R.roundRect(ctx, px, py, pw, ph, 18);
    ctx.stroke();
    ctx.fillStyle = C.COLORS.textOutline;
    R.font(ctx, 26, true);
    ctx.textAlign = 'center';
    ctx.fillText('暂停中', w / 2, py + 46);
    var bw = pw - 64, bh = 46, bx = px + 32, by = py + 70;
    var btns = {
      resume: { x: bx, y: by, w: bw, h: bh, label: '继续' },
      restart: { x: bx, y: by + 58, w: bw, h: bh, label: '重新开始' },
      quit: { x: bx, y: by + 116, w: bw, h: bh, label: '回主菜单' }
    };
    for (var k in btns) R.redButton(ctx, btns[k]);
    UI.pauseBtns = btns;
    ctx.textAlign = 'left';
  };

  UI.drawSettle = function (ctx, w, h, win, rankLabel) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = win ? C.COLORS.gold : '#999';
    R.font(ctx, 36, true);
    ctx.textAlign = 'center';
    ctx.fillText(win ? '取经路上又进一步！' : '此劫未渡，再接再厉', w / 2, h * 0.4);
    ctx.fillStyle = '#fff';
    R.font(ctx, 18, false);
    ctx.fillText(rankLabel, w / 2, h * 0.48);
    R.redButton(ctx, { x: w / 2 - 90, y: h * 0.6, w: 180, h: 56, label: '继续', fs: 24 });
    ctx.restore();
  };

  ZY.UI = UI;
})();