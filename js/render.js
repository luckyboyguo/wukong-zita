// 渲染：卡通化字牌、糖果色地砖、红心金箍、81难取经路线图
// 设计依据：《西游字塔·卡通化视觉设计规范》
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var A = ZY.adapter;
  var C = ZY.C;
  var R = {};

  var FONT = '"Kaiti SC", "STKaiti", "KaiTi", "SimKai", sans-serif';
  R.FONT = FONT;
  R.font = function (ctx, size, bold) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + FONT;
  };
  R.roundRect = function (ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  function srand(seed) {
    return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  }

  var bgCache = null;
  R.paper = function (ctx, w, h) {
    var th = R.theme();
    var bgCol = (th && th.bg) || C.COLORS.bg;
    if (!bgCache || bgCache.width !== Math.ceil(w) || bgCache._h !== Math.ceil(h) || bgCache._theme !== bgCol) {
      var cnv = A.createOffCanvas(Math.ceil(w), Math.ceil(h));
      if (!cnv) return;
      cnv._h = Math.ceil(h); cnv._theme = bgCol;
      var g = cnv.getContext('2d');
      g.fillStyle = bgCol;
      g.fillRect(0, 0, w, h);
      mountains(g, w, 90, 50, 'rgba(126,217,87,0.25)', 3);
      mountains(g, w, 115, 36, 'rgba(126,217,87,0.18)', 5);
      g.save(); g.translate(w, h); g.rotate(Math.PI);
      mountains(g, w, 60, 36, 'rgba(126,217,87,0.15)', 4);
      g.restore();
      bgCache = cnv;
    }
    ctx.drawImage(bgCache, 0, 0, w, h);
    function mountains(g, w, baseY, amp, color, humps) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, baseY);
      for (var x = 0; x <= w; x += 8) {
        g.lineTo(x, baseY - Math.abs(Math.sin(x / w * Math.PI * humps)) * amp);
      }
      g.lineTo(w, 0); g.lineTo(0, 0); g.closePath(); g.fill();
    }
  };

  var DEFAULT_THEME = {
    grass: C.COLORS.grass, grassDark: '#5BB847',
    path: C.COLORS.path, pathDark: '#B88855',
    frame: C.COLORS.textOutline, edge: 'ember'
  };
  R.theme = function () { return (ZY.Map && ZY.Map.theme) || DEFAULT_THEME; };

  R.tileGreen = function (ctx, x, y, s, seed) {
    var rnd = srand(seed);
    var th = R.theme();
    ctx.fillStyle = th.grass;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = th.grassDark;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x, y + s - 4, s, 4);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(x, y, s, 3);
    ctx.globalAlpha = 0.35;
    var edge = th.edge;
    for (var i = 0; i < 3; i++) {
      var px = x + rnd() * s, py = y + rnd() * s;
      drawEdgeDecoration(ctx, edge, px, py, rnd, th);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = th.grassDark;
    ctx.globalAlpha = 0.4; ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    ctx.globalAlpha = 1;
  };

  function drawEdgeDecoration(ctx, edge, px, py, rnd, th) {
    if (edge === 'ember') {
      ctx.strokeStyle = '#FF8C42'; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px, py);
      ctx.lineTo(px + (rnd() - 0.5) * 12, py + (rnd() - 0.5) * 12);
      ctx.stroke();
    } else if (edge === 'sand') {
      ctx.strokeStyle = th.pathDark; ctx.globalAlpha = 0.45; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(px, py, 3 + rnd() * 4, 0.2, Math.PI - 0.2); ctx.stroke();
    } else if (edge === 'web') {
      ctx.fillStyle = 'rgba(184,169,201,0.7)';
      ctx.beginPath(); ctx.arc(px, py, 1 + rnd() * 2, 0, Math.PI * 2); ctx.fill();
    } else if (edge === 'water') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(px, py, 2 + rnd() * 4, 0, Math.PI * 2); ctx.stroke();
    } else if (edge === 'petal') {
      ctx.fillStyle = '#FFB5C2'; ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(px, py, 2 + rnd() * 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(px, py, 2 + rnd() * 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  R.tilePath = function (ctx, x, y, s, seed) {
    var rnd = srand(seed);
    var th = R.theme();
    ctx.fillStyle = th.path;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = th.pathDark;
    ctx.globalAlpha = 0.5; ctx.fillRect(x, y + s - 3, s, 3);
    ctx.globalAlpha = 1;
  };

  R.tileWhite = function (ctx, x, y, s) {
    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
    ctx.strokeStyle = 'rgba(150,140,120,0.7)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
  };

  R.mahjong = function (ctx, x, y, s, ch, opt) {
    opt = opt || {};
    ctx.save();
    ctx.globalAlpha = opt.alpha != null ? opt.alpha : 1;
    ctx.translate(x, y);
    var half = s / 2;
    var r = s * 0.22;

    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    R.roundRect(ctx, -half, -half + s * 0.06, s, s, r);
    ctx.fill();

    var fillColor = opt.gold ? C.COLORS.gold : (opt.fillColor || '#4D96FF');
    ctx.fillStyle = opt.flash ? '#FFE8D9' : fillColor;
    R.roundRect(ctx, -half, -half, s, s * 0.94, r);
    ctx.fill();
    ctx.strokeStyle = opt.hl ? C.COLORS.gold : C.COLORS.textOutline;
    ctx.lineWidth = opt.hl ? 3.5 : 2.8;
    R.roundRect(ctx, -half, -half, s, s * 0.94, r);
    ctx.stroke();

    ctx.save();
    ctx.globalAlpha *= 0.4;
    ctx.fillStyle = '#ffffff';
    R.roundRect(ctx, -half * 0.7, -half * 0.8, s * 0.7, s * 0.22, s * 0.1);
    ctx.fill();
    ctx.restore();

    R.font(ctx, s * 0.56, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = C.COLORS.textOutline;
    ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.strokeText(ch, 0, -s * 0.02);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(ch, 0, -s * 0.02);

    if (opt.lv && opt.lv > 0) {
      ctx.fillStyle = C.COLORS.textOutline;
      R.font(ctx, s * 0.22, true);
      ctx.textAlign = 'right';
      ctx.fillText(String(opt.lv), half - s * 0.08, -half + s * 0.16);
    }
    ctx.restore();
  };

  R.livingTile = function (ctx, x, y, s, ch, kind, t) {
    var period = 0.9;
    var phase = (t % period) / period;
    var bounce = Math.abs(Math.sin(phase * Math.PI));
    var dy = -bounce * s * 0.06;
    var squash = 1 - (1 - bounce) * 0.08;
    var stretch = 1 + (1 - bounce) * 0.04;

    ctx.save();
    ctx.translate(x, y + dy);
    ctx.scale(stretch, squash);

    var fillColor = kind === 'general' ? C.COLORS.gold : (kind === 'enemy' ? '#FF6B6B' : '#4D96FF');
    R.mahjong(ctx, 0, 0, s, ch, { fillColor: fillColor, gold: kind === 'general' });
    ctx.restore();
  };

  // ---- 红心：珊瑚红+高光点 ----
  R.heart = function (ctx, x, y, s, filled) {
    ctx.save();
    ctx.translate(x, y);
    if (filled) { ctx.shadowColor = C.COLORS.heart; ctx.shadowBlur = 8; }
    ctx.beginPath();
    ctx.moveTo(0, s * 0.32);
    ctx.bezierCurveTo(-s * 0.6, -s * 0.15, -s * 0.28, -s * 0.55, 0, -s * 0.2);
    ctx.bezierCurveTo(s * 0.28, -s * 0.55, s * 0.6, -s * 0.15, 0, s * 0.32);
    ctx.closePath();
    ctx.fillStyle = filled ? C.COLORS.heart : 'rgba(150,150,150,0.3)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = C.COLORS.textOutline; ctx.lineWidth = 2;
    ctx.stroke();
    if (filled) {
      ctx.beginPath(); ctx.arc(-s * 0.18, -s * 0.1, s * 0.09, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    }
    ctx.restore();
  };

  // ---- 金箍（紧箍咒）：守将头顶，双层描边+发光 ----
  R.goldRing = function (ctx, x, y, s, t, pulse) {
    ctx.save();
    ctx.translate(x, y);
    pulse = pulse || 0;
    ctx.shadowColor = C.COLORS.gold;
    ctx.shadowBlur = 14 + pulse * 10;
    ctx.strokeStyle = C.COLORS.gold;
    ctx.lineWidth = s * 0.12 + pulse * 0.02;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.55, s * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#FFF3C4'; ctx.lineWidth = s * 0.04;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.02, s * 0.5, s * 0.18, 0, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.fillStyle = C.COLORS.heart;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  R.monk = function (ctx, x, y, s, hearts, maxHearts, shake, t) {
    ctx.save();
    if (shake) ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4);
    for (var i = 0; i < maxHearts; i++) {
      R.heart(ctx, x - (maxHearts - 1) * s * 0.19 + i * s * 0.38, y - s * 0.82, s * 0.3, i < hearts);
    }
    R.mahjong(ctx, x, y, s, '僧', { fillColor: '#F7F3E8' });
    var pulse = Math.abs(Math.sin(t * 3));
    R.goldRing(ctx, x, y - s * 0.52, s * 0.5, t, pulse * 0.5);
    ctx.restore();
  };

  function drawWeaponBang(ctx, s) {
    ctx.save();
    ctx.rotate(Math.PI / 2);
    var halfLen = s * 0.42, barR = 7, capLen = s * 0.14, capR = 9;
    ctx.fillStyle = C.COLORS.weaponRed;
    ctx.strokeStyle = '#7a2015'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.rect(-halfLen, -barR, halfLen * 2, barR * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,217,100,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-halfLen + capLen, -barR * 0.4); ctx.lineTo(halfLen - capLen, -barR * 0.4); ctx.stroke();
    [-1, 1].forEach(function (dir) {
      var segX = dir * (halfLen - capLen / 2);
      ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.rect(segX - dir * capLen / 2, -capR, capLen, capR * 2); ctx.fill(); ctx.stroke();
      var endX = dir * halfLen;
      ctx.beginPath(); ctx.arc(endX, 0, capR * 0.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }

  function drawWeaponPa(ctx, s) {
    var paRed = C.COLORS.weaponRed;
    var toothCount = 9, toothSpanHalf = s * 0.34, toothLen = s * 0.3;
    var beamY = -s * 0.02, beamH = 8;
    ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, beamY + beamH / 2); ctx.lineTo(0, s * 0.46); ctx.stroke();
    ctx.strokeStyle = paRed; ctx.lineWidth = 8; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(0, s * 0.14); ctx.lineTo(0, s * 0.26); ctx.stroke();
    ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.rect(-toothSpanHalf, beamY - beamH / 2, toothSpanHalf * 2, beamH); ctx.fill(); ctx.stroke();
    for (var i = 0; i < toothCount; i++) {
      var tx = -toothSpanHalf + (toothSpanHalf * 2) * (i / (toothCount - 1));
      var topY = beamY - beamH / 2 - toothLen;
      ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(tx - 1.6, beamY - beamH / 2);
      ctx.lineTo(tx - 1.6, topY + 5);
      ctx.lineTo(tx, topY);
      ctx.lineTo(tx + 1.6, topY + 5);
      ctx.lineTo(tx + 1.6, beamY - beamH / 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  function drawWeaponNu(ctx, s) {
    var paRed = C.COLORS.weaponRed;
    ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.44, s * 0.06);
    ctx.quadraticCurveTo(-s * 0.22, -s * 0.3, 0, -s * 0.1);
    ctx.quadraticCurveTo(s * 0.22, -s * 0.3, s * 0.44, s * 0.06);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.44, s * 0.06); ctx.lineTo(0, s * 0.1); ctx.lineTo(s * 0.44, s * 0.06);
    ctx.stroke();
    ctx.fillStyle = paRed; ctx.strokeStyle = '#7a2015'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.rect(-s * 0.04, -s * 0.02, s * 0.08, s * 0.32); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-9, s * 0.14); ctx.lineTo(9, s * 0.14);
    ctx.lineTo(7, s * 0.3); ctx.lineTo(-7, s * 0.3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3, s * 0.3); ctx.lineTo(-5, s * 0.4); ctx.lineTo(1, s * 0.38);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, s * 0.02); ctx.lineTo(0, -s * 0.4); ctx.stroke();
    ctx.fillStyle = paRed;
    ctx.beginPath(); ctx.moveTo(-4, -s * 0.4); ctx.lineTo(0, -s * 0.5); ctx.lineTo(4, -s * 0.4); ctx.closePath(); ctx.fill();
  }

  function drawWeaponBian(ctx, s) {
    var half = s / 2;
    var p0 = { x: -s * 0.06, y: half * 0.92 };
    var c1 = { x: s * 0.42, y: s * 0.05 };
    var c2 = { x: -s * 0.4, y: -s * 0.2 };
    var p1 = { x: s * 0.1, y: -half * 0.95 };
    function bezierPoint(t) {
      var mt = 1 - t;
      return {
        x: mt * mt * mt * p0.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * p1.x,
        y: mt * mt * mt * p0.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * p1.y
      };
    }
    var N = 28, pts = [];
    for (var i = 0; i <= N; i++) pts.push(bezierPoint(i / N));

    ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = 1;
    ctx.beginPath();
    var leftSide = [], rightSide = [];
    for (i = 0; i <= N; i++) {
      var t = i / N;
      var w = (1 - t * 0.72) * 6.5;
      var p = pts[i], pNext = pts[Math.min(i + 1, N)];
      var dx = pNext.x - p.x, dy = pNext.y - p.y;
      var len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len, ny = dx / len;
      leftSide.push({ x: p.x + nx * w, y: p.y + ny * w });
      rightSide.push({ x: p.x - nx * w, y: p.y - ny * w });
    }
    leftSide.forEach(function (p, i) { i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y); });
    for (i = rightSide.length - 1; i >= 0; i--) ctx.lineTo(rightSide[i].x, rightSide[i].y);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    var tail = pts[N], tailPrev = pts[N - 1];
    var tdx = tail.x - tailPrev.x, tdy = tail.y - tailPrev.y;
    ctx.save();
    ctx.translate(tail.x, tail.y);
    ctx.rotate(Math.atan2(tdy, tdx) - Math.PI / 2);
    ctx.fillStyle = C.COLORS.weaponRed; ctx.strokeStyle = '#7a2015'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(0, -8); ctx.lineTo(3, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    var head = pts[0];
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.fillStyle = C.COLORS.weaponRed;
    R.roundRect(ctx, -6, 0, 12, s * 0.14, 3);
    ctx.fill();
    ctx.restore();
  }

  R.morphTile = function (ctx, x, y, s, ch, kind, attackT) {
    if (!attackT || attackT <= 0) return false;
    ctx.save();
    var maxT = 0.35;
    var p = 1 - attackT / maxT;
    var morph;
    if (p < 0.3) morph = p / 0.3; else morph = 1 - (p - 0.3) / 0.7;
    morph = Math.max(0, Math.min(1, morph));
    var rot = morph * Math.PI / 2 * 0.5;
    var scaleY = 1 + morph * 0.25;
    var scaleX = 1 - morph * 0.1;
    var flash = morph * 0.4;

    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);

    if (flash > 0.05) { ctx.shadowColor = C.COLORS.gold; ctx.shadowBlur = 12 * morph; }

    if (kind === 's') {
      if (ch === '棒') drawWeaponBang(ctx, s);
      else if (ch === '耙') drawWeaponPa(ctx, s);
      else if (ch === '弩') drawWeaponNu(ctx, s);
      else if (ch === '鞭') drawWeaponBian(ctx, s);
    } else if (kind === 'g') {
      ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = i / 8 * Math.PI * 2;
        var r = i % 2 === 0 ? s * 0.4 : s * 0.18;
        var px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.shadowBlur = 0;

    if (morph > 0.3) {
      ctx.globalAlpha = (morph - 0.3) / 0.7 * 0.5;
      ctx.rotate(-rot); ctx.scale(1 / scaleX, 1 / scaleY);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = C.COLORS.textOutline; ctx.lineWidth = 2;
      R.font(ctx, s * 0.5, true);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeText(ch, 0, 0);
      ctx.fillText(ch, 0, 0);
    }
    ctx.restore();
    return true;
  };

  R.mergeEffect = function (ctx, x, y, qualityColor, progress) {
    if (progress < 0.15) {
      var alpha = (0.15 - progress) / 0.15 * 0.5;
      var grad = ctx.createRadialGradient(x, y, 0, x, y, 100);
      grad.addColorStop(0, 'rgba(255,255,255,' + alpha + ')');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 100, y - 100, 200, 200);
    }
    var colors = ['#FF3B6B', '#FFCC00', '#2E86FF', '#3BE066', '#C241F0'];
    var n = 14;
    for (var i = 0; i < n; i++) {
      var ang = (i / n) * Math.PI * 2 + progress * 0.5;
      for (var trail = 0; trail < 4; trail++) {
        var tp = Math.max(0, progress - trail * 0.04);
        var dist = tp * 70;
        var px = x + Math.cos(ang) * dist, py = y + Math.sin(ang) * dist;
        var a = Math.max(0, (1 - tp)) * (1 - trail * 0.22);
        var rr = (5 - trail * 0.8) * (1 - tp * 0.3);
        if (a <= 0 || rr <= 0) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = colors[i % colors.length];
        if (i % 3 === 0) R.star(ctx, px, py, rr * 1.4, colors[i % colors.length]);
        else { ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
    }
  };

  R.star = function (ctx, x, y, s, lit) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      var a2 = a + Math.PI / 5;
      ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
      ctx.lineTo(Math.cos(a2) * s * 0.45, Math.sin(a2) * s * 0.45);
    }
    ctx.closePath();
    ctx.fillStyle = typeof lit === 'string' ? lit : (lit ? C.COLORS.gold : '#4a4a48');
    ctx.fill();
    ctx.restore();
  };

  R.nanRoadNodePositions = [];

  R.drawNanRoad = function (ctx, w, h, currentNanIndex, flashIndex, flashProgress) {
    var NAN81 = ZY.NAN81;
    if (!NAN81) return;
    ctx.clearRect(0, 0, w, h);
    R.nanRoadNodePositions = [];

    var mapColors = { ember: '#FF8C42', sand: '#F4D35E', web: '#B8A9C9', water: '#6BCBEF', petal: '#FFB5C2', mixed: '#FFD93D' };
    var marginX = 26, pathW = w - marginX * 2;
    var baseY = h * 0.52, waveAmp = h * 0.22;
    function roadPoint(t) {
      return { x: marginX + t * pathW, y: baseY + Math.sin(t * Math.PI * 2.3) * waveAmp };
    }

    var acc = 0;
    NAN81.CHAPTERS.forEach(function (ch) {
      var t0 = acc / NAN81.TOTAL, t1 = (acc + ch.nanCount) / NAN81.TOTAL;
      acc += ch.nanCount;
      var color = mapColors[ch.mapEdge] || '#ccc';
      var steps = 14;
      ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = color;
      ctx.beginPath();
      for (var i = 0; i <= steps; i++) {
        var t = t0 + (t1 - t0) * i / steps;
        var p = roadPoint(t), yy = p.y - waveAmp * 0.6;
        if (i === 0) ctx.moveTo(p.x, yy); else ctx.lineTo(p.x, yy);
      }
      for (i = steps; i >= 0; i--) {
        t = t0 + (t1 - t0) * i / steps;
        p = roadPoint(t); yy = p.y + waveAmp * 0.6;
        ctx.lineTo(p.x, yy);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    });

    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#E8C97A'; ctx.lineWidth = 7;
    ctx.beginPath();
    for (var i = 0; i <= 120; i++) {
      var p = roadPoint(i / 120);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (i = 0; i <= 120; i++) {
      p = roadPoint(i / 120);
      if (i === 0) ctx.moveTo(p.x, p.y - 2); else ctx.lineTo(p.x, p.y - 2);
    }
    ctx.stroke();
    ctx.restore();

    var idx = 1, currentPos = null;
    NAN81.CHAPTERS.forEach(function (ch) {
      var color = mapColors[ch.mapEdge] || '#ccc';
      for (var i = 0; i < ch.nanCount; i++) {
        var t = (idx - 0.5) / NAN81.TOTAL;
        var p = roadPoint(t);
        var cleared = idx < currentNanIndex;
        var isCurrent = idx === currentNanIndex;
        if (isCurrent) currentPos = p;
        var rr = isCurrent ? 8 : 5.5;
        var glow = 0;
        if (idx === flashIndex) { rr += flashProgress * 7; glow = flashProgress; }

        ctx.save();
        if (isCurrent || glow > 0) { ctx.shadowColor = C.COLORS.gold; ctx.shadowBlur = 12 + glow * 22; }
        ctx.globalAlpha = (!cleared && !isCurrent) ? 0.45 : 1;
        var grad = ctx.createRadialGradient(p.x - rr * 0.3, p.y - rr * 0.3, rr * 0.1, p.x, p.y, rr);
        var baseColor = isCurrent ? C.COLORS.gold : color;
        grad.addColorStop(0, 'rgba(255,255,255,0.9)');
        grad.addColorStop(0.35, baseColor);
        grad.addColorStop(1, baseColor);
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = C.COLORS.textOutline; ctx.lineWidth = isCurrent ? 2 : 1;
        ctx.stroke();
        ctx.restore();

        R.nanRoadNodePositions.push({ x: p.x, y: p.y, r: Math.max(rr, 7), index: idx });
        idx++;
      }
    });

    if (currentPos) {
      ctx.save();
      ctx.translate(currentPos.x, currentPos.y - 11);
      ctx.strokeStyle = C.COLORS.textOutline; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -18); ctx.stroke();
      ctx.fillStyle = C.COLORS.heart;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(13, -13); ctx.lineTo(0, -8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  };

  R.hitTestNanRoad = function (mx, my) {
    for (var i = 0; i < R.nanRoadNodePositions.length; i++) {
      var node = R.nanRoadNodePositions[i];
      var dx = mx - node.x, dy = my - node.y;
      if (dx * dx + dy * dy <= (node.r + 4) * (node.r + 4)) return node.index;
    }
    return null;
  };

  R.redButton = function (ctx, b, pressed) {
    ctx.save();
    ctx.globalAlpha = b.disabled ? 0.55 : 1;
    ctx.fillStyle = '#4a3226';
    R.roundRect(ctx, b.x, b.y + 6, b.w, b.h, 14); ctx.fill();
    ctx.fillStyle = pressed ? '#C23B2E' : C.COLORS.weaponRed;
    R.roundRect(ctx, b.x, b.y, b.w, b.h - 4, 14); ctx.fill();
    ctx.strokeStyle = '#7a2015'; ctx.lineWidth = 2.5;
    R.roundRect(ctx, b.x, b.y, b.w, b.h - 4, 14); ctx.stroke();
    ctx.fillStyle = '#f7f0e0';
    R.font(ctx, b.fs || 34, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + (b.h - 4) / 2 + 1);
    ctx.restore();
  };

  R.inside = function (b, x, y) {
    return b && x >= b.x && x <= b.x + b.w && y <= b.y + b.h && y >= b.y;
  };

  // ---- HUD 图标：馒头（货币）与字塔（波次）----
  R.mantouIcon = function (ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    // 面皮：圆润白馒头+顶部褶皱
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = C.COLORS.textOutline; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.08, s * 0.5, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.16, -s * 0.22);
    ctx.quadraticCurveTo(0, -s * 0.46, s * 0.16, -s * 0.22);
    ctx.stroke();
    ctx.fillStyle = 'rgba(216,160,90,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.3, s * 0.42, s * 0.12, 0, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  };

  R.towerIcon = function (ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    // 三层字塔剪影
    ctx.fillStyle = C.COLORS.weaponRed;
    ctx.strokeStyle = C.COLORS.textOutline; ctx.lineWidth = 1.5;
    var tiers = [[s * 0.62, s * 0.22], [s * 0.44, s * 0.2], [s * 0.28, s * 0.18]];
    var ty = s * 0.42;
    tiers.forEach(function (t) {
      R.roundRect(ctx, -t[0] / 2, ty - t[1], t[0], t[1], 3);
      ctx.fill(); ctx.stroke();
      ty -= t[1] + s * 0.04;
    });
    // 塔刹金珠
    ctx.fillStyle = C.COLORS.gold;
    ctx.beginPath(); ctx.arc(0, ty - s * 0.06, s * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // ---- 弹道与命中特效：红金配色，与棒/耙/弩/鞭四兵器造型呼应 ----
  // b = { type, x, y, t(0-1进度), len, dx, dy }；type 枚举见各分支
  R.drawBullet = function (ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.dy || 0, b.dx || 1));
    var len = b.len || 26;

    if (b.type === 'bolt') {
      // 弩箭：细杆+红金箭头+白羽尾
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-len * 0.9, 0); ctx.lineTo(-len * 0.2, 0); ctx.stroke();
      ctx.fillStyle = C.COLORS.weaponRed; ctx.strokeStyle = '#7a2015'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(len * 0.5, 0); ctx.lineTo(0, -4.5); ctx.lineTo(-len * 0.2, 0); ctx.lineTo(0, 4.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.COLORS.gold;
      ctx.beginPath(); ctx.arc(len * 0.18, 0, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'rod') {
      // 如意棒：红金横杆自旋飞行
      ctx.rotate(b.t * 14);
      ctx.fillStyle = C.COLORS.weaponRed; ctx.strokeStyle = '#7a2015'; ctx.lineWidth = 1.5;
      R.roundRect(ctx, -len / 2, -4, len, 8, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.COLORS.gold;
      R.roundRect(ctx, -len / 2, -5, len * 0.18, 10, 3); ctx.fill();
      R.roundRect(ctx, len / 2 - len * 0.18, -5, len * 0.18, 10, 3); ctx.fill();
    } else if (b.type === 'rake') {
      // 九齿钉耙：金色耙头自旋
      ctx.rotate(b.t * 10);
      ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-len * 0.45, 0); ctx.lineTo(len * 0.15, 0); ctx.stroke();
      ctx.lineWidth = 3;
      for (var i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(len * 0.15, i * 5); ctx.lineTo(len * 0.5, i * 6.5); ctx.stroke();
      }
      ctx.fillStyle = C.COLORS.weaponRed;
      ctx.beginPath(); ctx.arc(-len * 0.45, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'whip') {
      // 软鞭：金色S形拖尾+红鞭梢
      ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(-len * 0.5, Math.sin(b.t * 22) * 10, 0, 0);
      ctx.stroke();
      ctx.fillStyle = C.COLORS.weaponRed;
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'beam') {
      // 悟空贯穿：金色光束（衰减透明）
      ctx.globalAlpha = Math.max(0, 1 - b.t * 1.4);
      ctx.fillStyle = C.COLORS.gold;
      R.roundRect(ctx, 0, -5, len, 10, 5); ctx.fill();
      ctx.fillStyle = '#FFF3C4';
      R.roundRect(ctx, 0, -2, len, 4, 2); ctx.fill();
    } else if (b.type === 'ring') {
      // 八戒眩晕：扩散冲击波双环
      ctx.globalAlpha = Math.max(0, 1 - b.t * 1.2);
      ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, len * b.t * 2), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = C.COLORS.weaponRed; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, len * b.t * 1.4), 0, Math.PI * 2); ctx.stroke();
    } else if (b.type === 'crescent') {
      // 沙僧斩杀：红色新月斩击
      ctx.globalAlpha = Math.max(0, 1 - b.t * 1.5);
      ctx.strokeStyle = C.COLORS.weaponRed; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, len * 0.6, -0.6 + b.t * 2.2, 0.9 + b.t * 2.2); ctx.stroke();
    } else if (b.type === 'slash') {
      // 近战命中：白色弧光
      ctx.globalAlpha = Math.max(0, 1 - b.t * 2);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, len * 0.5, -0.8, 0.8); ctx.stroke();
    }
    ctx.restore();
  };

  ZY.R = R;
})();