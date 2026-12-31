// 开始界面、HUD、暂停、胜负结算、取经路线图界面
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var C = ZY.C;
  var R = ZY.R;
  var UI = {};

  UI.scene = 'start';
  UI.nanFlash = { index: 0, progress: 0 };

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

  UI.drawHUD = function (ctx, w, h, state) {
    ctx.fillStyle = C.COLORS.textOutline;
    R.font(ctx, 18, true);
    ctx.textAlign = 'left';
    ctx.fillText('馒头: ' + state.mantou, 16, 28);
    ctx.fillText('波次: ' + state.wave + '/' + C.MAX_WAVE, 16, 52);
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