// 渲染层：Q版国风卡通 —— 方形立体字牌、连续土路棋盘、灵田建造格、守将头像、糖皮质感按钮、81难珠串路线图
// 设计依据：docs/卡通化视觉设计规范.md（v3 重制）
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var A = ZY.adapter;
  var C = ZY.C;
  var R = {};

  // 圆体优先：macOS 幼圆/圆体 → 苹方 → 微软雅黑 → 无衬线兜底（小游戏端自动回落系统字体）
  R.FONT = '"Yuanti SC", "YouYuan", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  R.INK = '#3A2730';
  R.font = function (ctx, size, bold) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + R.FONT;
  };
  R.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  R.inside = function (b, x, y) {
    return !!b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  };

  function srand(seed) {
    var s = (seed || 1) % 233280;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // ---------- 基础图形 ----------
  R.star = function (ctx, x, y, s, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      var a2 = a + Math.PI / 5;
      ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      ctx.lineTo(x + Math.cos(a2) * s * 0.46, y + Math.sin(a2) * s * 0.46);
    }
    ctx.closePath();
    ctx.fillStyle = typeof fill === 'string' ? fill : (fill ? C.COLORS.gold : '#E3D2BC');
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, s * 0.28); ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  };
  R.sparkle = function (ctx, x, y, s, color, alpha) {
    ctx.save();
    ctx.globalAlpha *= (alpha == null ? 1 : alpha);
    ctx.fillStyle = color || '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y);
    ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y);
    ctx.quadraticCurveTo(x, y, x, y - s);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  R.heart = function (ctx, x, y, s, filled, opt) {
    opt = opt || {};
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.42);
    ctx.bezierCurveTo(-s * 0.72, -s * 0.10, -s * 0.40, -s * 0.62, 0, -s * 0.24);
    ctx.bezierCurveTo(s * 0.40, -s * 0.62, s * 0.72, -s * 0.10, 0, s * 0.42);
    ctx.closePath();
    if (filled) {
      var g = ctx.createLinearGradient(0, -s * 0.5, 0, s * 0.42);
      g.addColorStop(0, '#FF8E96'); g.addColorStop(0.55, '#FF5664'); g.addColorStop(1, '#E6394F');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = opt.onDark ? 'rgba(255,255,255,0.14)' : '#E6D5BE';
    }
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = opt.onDark && !filled ? 'rgba(255,240,232,0.5)' : R.INK;
    ctx.lineWidth = Math.max(1.3, s * 0.14);
    ctx.stroke();
    if (filled) {
      ctx.beginPath();
      ctx.ellipse(-s * 0.22, -s * 0.18, s * 0.14, s * 0.09, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fill();
    }
    ctx.restore();
  };

  // ---------- 背景纸底 ----------
  var paperCache = null;
  R.paper = function (ctx, w, h) {
    var th = R.theme();
    var bg = (th && th.bg) || C.COLORS.bg;
    var dpr = ZY.DPR || 1;
    var key = Math.ceil(w) + 'x' + Math.ceil(h) + '|' + bg + '|' + dpr;
    if (!paperCache || paperCache.key !== key) {
      var cnv = A.createOffCanvas(Math.ceil(w * dpr), Math.ceil(h * dpr));
      if (!cnv) return;
      var g = cnv.getContext('2d');
      g.scale(dpr, dpr);
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      var lg = g.createLinearGradient(0, 0, 0, h);
      lg.addColorStop(0, 'rgba(255,255,255,0.55)');
      lg.addColorStop(0.42, 'rgba(255,255,255,0)');
      lg.addColorStop(1, 'rgba(150,100,70,0.10)');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
      function blob(cx, cy, r, a) {
        var rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        rg.addColorStop(0, 'rgba(255,255,255,' + a + ')');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      blob(w * 0.06, h * 0.04, w * 0.75, 0.5);
      blob(w * 0.96, h * 0.97, w * 0.7, 0.32);
      blob(w, 0, w * 0.55, 0.28);
      paperCache = { key: key, cnv: cnv };
    }
    ctx.drawImage(paperCache.cnv, 0, 0, w, h);
  };

  // ---------- 主题 ----------
  var DEFAULT_THEME = {
    bg: C.COLORS.bg, ground: '#8C3F48', groundHi: '#A95158', groundLo: '#6A2C3B',
    path: '#F8D9A6', pathHi: '#FFF2D9', pathEdge: '#47212A',
    pad: '#FFF1D6', padEdge: '#CF9E64', deco: 'ember', accent: '#FF9A52', themeColor: '#F2604A'
  };
  R.theme = function () {
    return (ZY.Map && ZY.Map.theme) || DEFAULT_THEME;
  };

  // ---------- 棋盘（静态缓存） ----------
  var boardCache = null;

  function drawGroundDeco(g, type, cx, cy, cell, rnd) {
    if (rnd() < 0.28) return;
    var x = cx + (rnd() - 0.5) * cell * 0.72;
    var y = cy + (rnd() - 0.5) * cell * 0.72;
    g.save();
    if (type === 'ember') {
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(255,176,104,' + (0.26 + rnd() * 0.22) + ')';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x - cell * 0.16, y + (rnd() - 0.5) * 6);
      g.lineTo(x - cell * 0.04, y - 3);
      g.lineTo(x + cell * 0.06, y + 2);
      g.lineTo(x + cell * 0.15, y - 4);
      g.stroke();
      g.fillStyle = 'rgba(255,214,130,0.55)';
      g.beginPath(); g.arc(x + cell * 0.12, y + cell * 0.15, 1.8, 0, Math.PI * 2); g.fill();
    } else if (type === 'sand') {
      g.strokeStyle = 'rgba(255,238,196,0.26)'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 8, y); g.quadraticCurveTo(x, y - 5, x + 8, y); g.stroke();
      g.beginPath(); g.moveTo(x - 4, y + 5); g.quadraticCurveTo(x + 2, y + 2, x + 8, y + 5); g.stroke();
    } else if (type === 'web') {
      g.strokeStyle = 'rgba(216,200,248,0.28)'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(x - 6, y - 6, 14, 0.15, 1.45); g.stroke();
      g.beginPath(); g.arc(x - 6, y - 6, 8, 0.2, 1.4); g.stroke();
      g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 7, y + 6); g.stroke();
    } else if (type === 'water') {
      g.strokeStyle = 'rgba(255,255,255,0.24)'; g.lineWidth = 1.5; g.lineCap = 'round';
      g.beginPath(); g.arc(x, y, 7, 0.2, 1.5); g.stroke();
      g.beginPath(); g.arc(x + 2, y + 3, 11, 0.25, 1.4); g.stroke();
    } else if (type === 'petal') {
      g.fillStyle = 'rgba(255,226,236,0.42)';
      g.beginPath(); g.ellipse(x, y, 4.5, 2.3, rnd() * 3, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x + 7, y + 5, 3.4, 1.8, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function drawPathRibbon(g, raw, cw, ch, th) {
    var cell = Math.min(cw, ch);
    if (!raw || raw.length < 2) return;
    var pts = raw.map(function (p) { return { x: p[0] * cw + cw / 2, y: p[1] * ch + ch / 2 }; });
    // 逐段带宽：水平段取格高、竖直段取格宽，矩形格（高大于宽）下土路横段也随之变厚，
    // 与邻格灵田之间的缝隙从十几 px 收到 2~4px，视觉上紧贴路径
    function segW(a, b) { return (Math.abs(b.y - a.y) < 0.5 ? ch : cw) * 0.82; }
    function traceSegs(delta, style, shiftY) {
      g.save();
      if (shiftY) g.translate(0, shiftY);
      g.strokeStyle = style;
      g.lineJoin = 'round'; g.lineCap = 'round';
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i];
        g.lineWidth = Math.max(2, segW(a, b) + delta);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      g.restore();
    }
    // 投影
    traceSegs(-2, 'rgba(18,8,14,0.26)', 2.5);
    // 深色描边
    traceSegs(0, th.pathEdge, 0);
    // 路面
    traceSegs(-5, th.path, 0);
    // 路面石板虚线（沿每段中心线，粗细随该段带宽）
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = th.pathHi;
    g.setLineDash([cell * 0.16, cell * 0.30]);
    for (var j = 1; j < pts.length; j++) {
      var p0 = pts[j - 1], p1 = pts[j];
      g.lineWidth = Math.max(3, segW(p0, p1) * 0.16);
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
    }
    g.setLineDash([]);
    g.restore();
  }

  function drawPortal(g, x, y, cell, th) {
    var r = cell * 0.29;
    g.save();
    g.fillStyle = 'rgba(12,6,16,0.30)';
    g.beginPath(); g.ellipse(x, y + r * 0.72, r * 1.05, r * 0.36, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = '#2A1B2C'; g.fill();
    g.strokeStyle = C.COLORS.gold; g.lineWidth = Math.max(2, cell * 0.055); g.stroke();
    g.strokeStyle = th.accent; g.lineWidth = Math.max(1.6, cell * 0.045); g.lineCap = 'round';
    g.beginPath(); g.arc(x, y, r * 0.62, 0.5, 3.5); g.stroke();
    g.beginPath(); g.arc(x, y, r * 0.30, 2.4, 5.4); g.stroke();
    g.restore();
  }

  function drawPad(g, x, y, cw, ch, th) {
    var cell = Math.min(cw, ch);
    var w = cw - 6, h = ch - 8, r = Math.max(6, cell * 0.20);
    var px = x - w / 2, py = y - h / 2;
    g.save();
    g.fillStyle = 'rgba(18,8,14,0.28)';
    R.roundRect(g, px, py + 2.5, w, h, r); g.fill();
    g.fillStyle = th.pad;
    R.roundRect(g, px, py, w, h, r); g.fill();
    g.strokeStyle = R.INK; g.lineWidth = Math.max(1.8, cell * 0.052); g.lineJoin = 'round';
    R.roundRect(g, px, py, w, h, r); g.stroke();
    g.strokeStyle = th.padEdge; g.lineWidth = 1.8;
    g.setLineDash([3, 3]);
    R.roundRect(g, px + 4, py + 4, w - 8, h - 8, Math.max(3, r - 3)); g.stroke();
    g.setLineDash([]);
    // 中心菱形印记
    var cx = px + w / 2, cy = py + h / 2, d = cell * 0.13;
    g.fillStyle = th.padEdge; g.globalAlpha = 0.55;
    g.beginPath();
    g.moveTo(cx, cy - d); g.lineTo(cx + d, cy); g.lineTo(cx, cy + d); g.lineTo(cx - d, cy);
    g.closePath(); g.fill();
    g.restore();
  }

  function renderBoard(g, W, H, cw, ch, map) {
    var th = R.theme();
    var rnd = srand((map.gen || 1) * 977 + 31);
    var cell = Math.min(cw, ch); // 线宽/灵田/传送门等方形元素以较小边为基准，宽屏横向拉伸时也不越格
    var rad = 22;

    // 外投影 + 底色
    g.save();
    g.shadowColor = 'rgba(70,38,28,0.36)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
    g.fillStyle = th.groundLo;
    R.roundRect(g, 0, 0, W, H, rad); g.fill();
    g.restore();

    g.save();
    R.roundRect(g, 0, 0, W, H, rad); g.clip();

    // 地形渐变
    var lg = g.createLinearGradient(0, 0, W * 0.35, H);
    lg.addColorStop(0, th.groundHi); lg.addColorStop(0.55, th.ground); lg.addColorStop(1, th.groundLo);
    g.fillStyle = lg; g.fillRect(0, 0, W, H);

    // 斑驳色块
    var blobs = Math.round(cell * 0.85);
    for (var i = 0; i < blobs; i++) {
      var bx = rnd() * W, by = rnd() * H, br = cell * (0.35 + rnd() * 0.6);
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.07)';
      g.beginPath();
      g.ellipse(bx, by, br, br * (0.55 + rnd() * 0.4), rnd() * 3.14, 0, Math.PI * 2);
      g.fill();
    }

    // 每格地表点缀
    for (var r = 0; r < map.ROWS; r++) {
      for (var c = 0; c < map.COLS; c++) {
        drawGroundDeco(g, th.deco, c * cw + cw / 2, r * ch + ch / 2, cell, rnd);
      }
    }

    // 双向分叉路径（每侧两条路线共用同一个入口格，末段汇入守将）+ 每侧一处入口妖洞
    ['p', 'e'].forEach(function (side) {
      var routes = map.routesOf ? map.routesOf(side) : [map.pathOf(side)];
      routes.forEach(function (rt) { drawPathRibbon(g, rt, cw, ch, th); });
      var drawnPortal = {};
      routes.forEach(function (rt) {
        if (!rt || !rt.length) return;
        var sp = rt[0];
        var pk = sp[0] + '_' + sp[1];
        if (drawnPortal[pk]) return; // 两条路线共用入口格，只画一个妖洞
        drawnPortal[pk] = 1;
        drawPortal(g, sp[0] * cw + cw / 2, sp[1] * ch + ch / 2, cell, th);
      });
    });

    // 灵田建造格
    ['p', 'e'].forEach(function (side) {
      map.buildOf(side).forEach(function (p) {
        drawPad(g, p[0] * cw + cw / 2, p[1] * ch + ch / 2, cw, ch, th);
      });
    });

    // 上半场（对手半场）压暗 + 中线
    g.fillStyle = 'rgba(22,10,36,0.13)';
    g.fillRect(0, 0, W, H / 2);
    g.strokeStyle = 'rgba(255,255,255,0.34)'; g.lineWidth = 2; g.lineCap = 'round';
    g.setLineDash([3, 10]);
    g.beginPath(); g.moveTo(8, H / 2); g.lineTo(W - 8, H / 2); g.stroke();
    g.setLineDash([]);

    // 四角暗角
    var vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,8,18,0.26)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    g.restore();

    // 画框墨线
    g.save();
    g.strokeStyle = R.INK; g.lineWidth = 5; g.lineJoin = 'round';
    R.roundRect(g, 0, 0, W, H, rad); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.5;
    R.roundRect(g, 4, 4, W - 8, H - 8, rad - 4); g.stroke();
    g.restore();
  }

  // 静态棋盘绘制入口：按主题/布局/格宽/DPR 缓存到离屏画布
  R.drawBoard = function (ctx, L, map, dpr) {
    var dpr = dpr || ZY.DPR || 1;
    var cw = L.cellW || L.cell, ch = L.cellH || L.cell;
    var key = map.themeKey + '|' + (map.gen || 0) + '|' + cw + 'x' + ch + '|' + dpr;
    if (!boardCache || boardCache.key !== key) {
      var W = map.COLS * cw, H = map.ROWS * ch, pad = 10;
      var cnv = A.createOffCanvas(Math.ceil((W + pad * 2) * dpr), Math.ceil((H + pad * 2) * dpr));
      if (!cnv) return;
      var g = cnv.getContext('2d');
      g.scale(dpr, dpr);
      g.translate(pad, pad);
      renderBoard(g, W, H, cw, ch, map);
      boardCache = { key: key, cnv: cnv, pad: pad, w: W + pad * 2, h: H + pad * 2 };
    }
    ctx.drawImage(boardCache.cnv, L.mapX - boardCache.pad, L.mapY - boardCache.pad, boardCache.w, boardCache.h);
  };

  // ---------- 方形立体字牌 ----------
  var TILE_STYLES = {
    '棒': { c: ['#FF9C7E', '#F2604A', '#C23F2F'], lip: '#8E2B20', text: '#FFF9F0' },
    '耙': { c: ['#FFC06B', '#F59A34', '#CC771D'], lip: '#96520F', text: '#FFF9F0' },
    '弩': { c: ['#7CC0FF', '#4091EB', '#2C6DC4'], lip: '#1E4C8F', text: '#FFF9F0' },
    '鞭': { c: ['#C299F5', '#9164DB', '#6E46B5'], lip: '#4C2D85', text: '#FFF9F0' },
    enemy: { c: ['#8A7186', '#66506A', '#493750'], lip: '#2C1E32', text: '#FFE9E0' },
    boss: { c: ['#AE5E6E', '#7F3D50', '#5A2839'], lip: '#361423', text: '#FFE9D6' },
    frag: { c: ['#FFF6D2', '#FFE7A2', '#EDC878'], lip: '#B98F44', text: '#94561D' },
    general: { c: ['#FFE78E', '#FFBE30', '#E08C12'], lip: '#995A0A', text: '#FFFDF2' }
  };
  R.tile = function (ctx, x, y, s, ch, opt) {
    opt = opt || {};
    var kind = opt.kind || 'ally';
    var st;
    if (kind === 'ally') st = TILE_STYLES[ch] || TILE_STYLES['棒'];
    else if (kind === 'enemy') st = TILE_STYLES.enemy;
    else if (kind === 'boss') st = TILE_STYLES.boss;
    else if (kind === 'frag') st = TILE_STYLES.frag;
    else st = TILE_STYLES.general;
    var lv = opt.lv || 0;

    ctx.save();
    ctx.globalAlpha = opt.alpha != null ? opt.alpha : 1;
    if (opt.rot) {
      ctx.translate(x, y); ctx.rotate(opt.rot); ctx.translate(-x, -y);
    }

    // 落影
    ctx.fillStyle = 'rgba(22,10,20,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y + s * 0.46, s * 0.40, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();

    var half = s / 2, faceY = y - s * 0.48, faceH = s * 0.80, lipH = s * 0.10;
    var rr = s * 0.24, ink = Math.max(2, s * 0.072);

    // BOSS 犄角（牌体之后）
    if (kind === 'boss') {
      ctx.fillStyle = '#FFEFD2'; ctx.strokeStyle = R.INK;
      ctx.lineWidth = Math.max(1.5, s * 0.05); ctx.lineJoin = 'round';
      [-1, 1].forEach(function (d) {
        ctx.beginPath();
        ctx.moveTo(x + d * s * 0.26, faceY + s * 0.10);
        ctx.quadraticCurveTo(x + d * s * 0.52, faceY - s * 0.02, x + d * s * 0.40, faceY - s * 0.24);
        ctx.quadraticCurveTo(x + d * s * 0.34, faceY - s * 0.06, x + d * s * 0.10, faceY + s * 0.04);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      });
    }

    // 厚度侧面
    ctx.fillStyle = st.lip;
    R.roundRect(ctx, x - half, faceY + lipH, s, faceH, rr); ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = ink;
    R.roundRect(ctx, x - half, faceY + lipH, s, faceH, rr); ctx.stroke();

    // 牌面
    var g = ctx.createLinearGradient(0, faceY, 0, faceY + faceH);
    g.addColorStop(0, st.c[0]); g.addColorStop(0.55, st.c[1]); g.addColorStop(1, st.c[2]);
    ctx.fillStyle = opt.flash ? '#FFF4EC' : g;
    R.roundRect(ctx, x - half, faceY, s, faceH, rr); ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = ink;
    R.roundRect(ctx, x - half, faceY, s, faceH, rr); ctx.stroke();

    // 高光
    ctx.save();
    ctx.globalAlpha *= 0.30; ctx.fillStyle = '#FFFFFF';
    R.roundRect(ctx, x - half + s * 0.10, faceY + s * 0.06, s * 0.72, s * 0.16, s * 0.08); ctx.fill();
    ctx.beginPath(); ctx.arc(x + half - s * 0.17, faceY + s * 0.12, s * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    if (kind === 'frag') {
      ctx.save();
      ctx.strokeStyle = 'rgba(154,94,30,0.55)';
      ctx.lineWidth = Math.max(1.2, s * 0.035);
      ctx.setLineDash([s * 0.09, s * 0.07]);
      R.roundRect(ctx, x - half + s * 0.09, faceY + s * 0.09, s * 0.82, faceH - s * 0.18, rr * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    // 字
    var cy = faceY + faceH * 0.50;
    R.font(ctx, s * 0.52, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (kind === 'frag') {
      ctx.fillStyle = st.text;
      ctx.fillText(ch, x, cy + s * 0.02);
    } else {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(2.5, s * 0.11);
      ctx.strokeText(ch, x, cy + s * 0.02);
      ctx.fillStyle = st.text;
      ctx.fillText(ch, x, cy + s * 0.02);
    }

    // 武将金冠
    if (kind === 'general') {
      var cw = s * 0.42, chh = s * 0.20, cx0 = x - cw / 2, cy0 = faceY - s * 0.02;
      ctx.fillStyle = '#FFE36E'; ctx.strokeStyle = R.INK;
      ctx.lineWidth = Math.max(1.5, s * 0.045); ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx0, cy0 + chh);
      ctx.lineTo(cx0, cy0 + chh * 0.3);
      ctx.lineTo(cx0 + cw * 0.25, cy0 + chh * 0.65);
      ctx.lineTo(cx0 + cw * 0.5, cy0);
      ctx.lineTo(cx0 + cw * 0.75, cy0 + chh * 0.65);
      ctx.lineTo(cx0 + cw, cy0 + chh * 0.3);
      ctx.lineTo(cx0 + cw, cy0 + chh);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F2604A';
      ctx.beginPath(); ctx.arc(x, cy0 + chh * 0.62, s * 0.045, 0, Math.PI * 2); ctx.fill();
    }

    if (kind === 'frag') {
      R.sparkle(ctx, x + half - s * 0.16, faceY + s * 0.14, s * 0.11, '#FFFFFF', 0.9);
    }

    // 等级星（2 级起）
    if (lv >= 2) {
      var step = s * 0.155, sy = faceY + faceH - s * 0.015;
      var sx0 = x - (lv - 1) * step / 2;
      for (var i = 0; i < lv; i++) {
        R.star(ctx, sx0 + i * step, sy, s * 0.085, '#FFE066', R.INK);
      }
    }

    if (opt.hl) {
      ctx.strokeStyle = '#FFE27A';
      ctx.lineWidth = Math.max(2.5, s * 0.085);
      ctx.lineJoin = 'round';
      R.roundRect(ctx, x - half - s * 0.02, faceY - s * 0.02, s + s * 0.04, faceH + s * 0.04, rr + 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  // ---------- 守将头像（我方唐僧 / 对方牛魔王） ----------
  function drawTangFace(ctx, x, y, ir) {
    var cy = y - ir * 0.06, hr = ir * 0.60;
    // 袈裟肩
    ctx.fillStyle = '#F0664C';
    ctx.beginPath();
    ctx.ellipse(x, y + ir * 1.06, ir * 1.06, ir * 0.62, 0, Math.PI, 0, false);
    ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2; ctx.stroke();
    // 耳
    ctx.fillStyle = '#FFE6C9';
    [-1, 1].forEach(function (d) {
      ctx.beginPath(); ctx.arc(x + d * hr * 0.98, cy + hr * 0.04, hr * 0.22, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    });
    // 头
    ctx.beginPath(); ctx.arc(x, cy, hr, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE9CF'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.2; ctx.stroke();
    // 毗卢帽（红色帽顶 + 金箍带）
    ctx.beginPath();
    ctx.arc(x, cy, hr * 1.03, Math.PI * 1.06, Math.PI * 1.94, false);
    ctx.closePath();
    ctx.fillStyle = '#E8573F'; ctx.fill();
    ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#FFD15C';
    R.roundRect(ctx, x - hr * 0.82, cy - hr * 0.36, hr * 1.64, hr * 0.22, hr * 0.11);
    ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, cy - hr * 0.25, hr * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = '#FFEFB0'; ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
    // 眯眼微笑
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    [-1, 1].forEach(function (d) {
      ctx.beginPath();
      ctx.arc(x + d * hr * 0.34, cy + hr * 0.24, hr * 0.20, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    });
    // 腮红
    ctx.fillStyle = 'rgba(255,128,128,0.5)';
    [-1, 1].forEach(function (d) {
      ctx.beginPath(); ctx.ellipse(x + d * hr * 0.58, cy + hr * 0.46, hr * 0.16, hr * 0.10, 0, 0, Math.PI * 2); ctx.fill();
    });
    // 嘴
    ctx.beginPath();
    ctx.arc(x, cy + hr * 0.50, hr * 0.16, Math.PI * 0.2, Math.PI * 0.8);
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2; ctx.stroke();
  }

  function drawBullFace(ctx, x, y, ir) {
    var hy = y + ir * 0.06;
    // 牛角
    [-1, 1].forEach(function (d) {
      ctx.beginPath();
      ctx.moveTo(x + d * ir * 0.34, hy - ir * 0.28);
      ctx.quadraticCurveTo(x + d * ir * 0.80, hy - ir * 0.42, x + d * ir * 0.62, hy - ir * 0.88);
      ctx.quadraticCurveTo(x + d * ir * 0.56, hy - ir * 0.50, x + d * ir * 0.20, hy - ir * 0.42);
      ctx.closePath();
      ctx.fillStyle = '#FFF0D6'; ctx.fill();
      ctx.strokeStyle = R.INK; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
    });
    // 头
    ctx.beginPath(); ctx.arc(x, hy, ir * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = '#9A4E56'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.2; ctx.stroke();
    // 怒眉
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - ir * 0.36, hy - ir * 0.25); ctx.lineTo(x - ir * 0.10, hy - ir * 0.13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + ir * 0.36, hy - ir * 0.25); ctx.lineTo(x + ir * 0.10, hy - ir * 0.13); ctx.stroke();
    // 黄眼
    [-1, 1].forEach(function (d) {
      ctx.beginPath(); ctx.arc(x + d * ir * 0.22, hy - ir * 0.01, ir * 0.09, 0, Math.PI * 2);
      ctx.fillStyle = '#FFE066'; ctx.fill();
      ctx.strokeStyle = R.INK; ctx.lineWidth = 1.6; ctx.stroke();
    });
    // 鼻吻
    ctx.beginPath(); ctx.ellipse(x, hy + ir * 0.26, ir * 0.29, ir * 0.19, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#C9858B'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = R.INK;
    [-1, 1].forEach(function (d) {
      ctx.beginPath(); ctx.arc(x + d * ir * 0.09, hy + ir * 0.25, ir * 0.03, 0, Math.PI * 2); ctx.fill();
    });
    // 金鼻环
    ctx.beginPath(); ctx.arc(x, hy + ir * 0.40, ir * 0.15, Math.PI * 0.1, Math.PI * 0.9);
    ctx.strokeStyle = '#FFD15C'; ctx.lineWidth = 2.5; ctx.stroke();
  }

  R.guard = function (ctx, x, y, s, side, hearts, maxHearts, shake, t, heartsBelow, bounds) {
    ctx.save();
    if (shake) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 5);
    var r = s * 0.50;

    // 落影
    ctx.fillStyle = 'rgba(18,8,18,0.30)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.95, r * 0.86, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();

    // 外圈
    var rim = ctx.createLinearGradient(0, y - r, 0, y + r);
    if (side === 'p') {
      rim.addColorStop(0, '#FFE88E'); rim.addColorStop(0.5, '#FFC93C'); rim.addColorStop(1, '#DB8E1C');
    } else {
      rim.addColorStop(0, '#A8829A'); rim.addColorStop(0.5, '#72506A'); rim.addColorStop(1, '#4A3044');
    }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = rim; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(2.2, s * 0.07); ctx.stroke();

    // 内盘 + 脸部（裁剪在内盘内）
    var ir = r * 0.82;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, ir, 0, Math.PI * 2);
    ctx.fillStyle = side === 'p' ? '#FFF1DA' : '#5E3142'; ctx.fill();
    ctx.clip();
    if (side === 'p') drawTangFace(ctx, x, y, ir); else drawBullFace(ctx, x, y, ir);
    ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, ir, 0, Math.PI * 2);
    ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.6, s * 0.045); ctx.stroke();

    // 外圈高光
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.91, Math.PI * 1.10, Math.PI * 1.46); ctx.stroke();
    ctx.restore();

    // 红心小胶囊：贴在勋章上/下沿，尽量少占邻居格
    var hw = Math.max(8, s * 0.20);
    var step = hw * 1.18;
    var pw = (maxHearts - 1) * step + hw * 1.45;
    var ph = hw * 1.42;
    var cy = heartsBelow ? y + s * 0.60 : y - s * 0.60;
    var pcx = x;
    if (bounds) pcx = clamp(x, bounds.x0 + pw / 2 + 4, bounds.x1 - pw / 2 - 4);
    ctx.save();
    R.roundRect(ctx, pcx - pw / 2, cy - ph / 2, pw, ph, ph / 2);
    ctx.fillStyle = 'rgba(38,22,32,0.72)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
    for (var i = 0; i < maxHearts; i++) {
      R.heart(ctx, pcx - (maxHearts - 1) * step / 2 + i * step, cy, hw, i < hearts, { onDark: true });
    }
    ctx.restore();
  };

  // ---------- HUD 图标 ----------
  // 蟠桃图标（货币）：粉白渐变桃身 + 顶部尖 + 右上绿叶 + 顶缝与高光
  R.peachIcon = function (ctx, x, y, s) {
    var k = s;
    ctx.save();
    ctx.translate(x, y);
    // 落影
    ctx.fillStyle = 'rgba(20,10,15,0.18)';
    ctx.beginPath(); ctx.ellipse(0, k * 0.42, k * 0.34, k * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    // 右上绿叶
    ctx.save();
    ctx.translate(k * 0.20, -k * 0.30); ctx.rotate(-0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(k * 0.14, -k * 0.20, k * 0.36, -k * 0.04);
    ctx.quadraticCurveTo(k * 0.16, k * 0.14, 0, 0);
    ctx.closePath();
    ctx.fillStyle = '#6FCB5C'; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.1, k * 0.055); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    // 桃身
    var g = ctx.createLinearGradient(-k * 0.22, -k * 0.36, k * 0.24, k * 0.40);
    g.addColorStop(0, '#FFE6EA'); g.addColorStop(0.5, '#FFA9BC'); g.addColorStop(1, '#F0708F');
    ctx.beginPath();
    ctx.moveTo(0, -k * 0.34);
    ctx.bezierCurveTo(k * 0.30, -k * 0.52, k * 0.58, -k * 0.14, k * 0.44, k * 0.14);
    ctx.bezierCurveTo(k * 0.34, k * 0.36, k * 0.12, k * 0.44, 0, k * 0.38);
    ctx.bezierCurveTo(-k * 0.12, k * 0.44, -k * 0.34, k * 0.36, -k * 0.44, k * 0.14);
    ctx.bezierCurveTo(-k * 0.58, -k * 0.14, -k * 0.30, -k * 0.52, 0, -k * 0.34);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.5, k * 0.07); ctx.lineJoin = 'round'; ctx.stroke();
    // 顶缝
    ctx.strokeStyle = 'rgba(190,60,96,0.55)'; ctx.lineWidth = Math.max(1, k * 0.05); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -k * 0.32); ctx.quadraticCurveTo(k * 0.07, -k * 0.14, k * 0.01, k * 0.04); ctx.stroke();
    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath(); ctx.ellipse(-k * 0.20, -k * 0.08, k * 0.10, k * 0.055, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  R.towerIcon = function (ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#E8573F'; ctx.strokeStyle = R.INK; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
    var tiers = [[s * 0.64, s * 0.20], [s * 0.46, s * 0.18], [s * 0.28, s * 0.16]];
    var ty = s * 0.44;
    tiers.forEach(function (t) {
      R.roundRect(ctx, -t[0] / 2, ty - t[1], t[0], t[1], 3);
      ctx.fill(); ctx.stroke();
      ty -= t[1] + s * 0.045;
    });
    ctx.fillStyle = C.COLORS.gold;
    ctx.beginPath(); ctx.arc(0, ty - s * 0.04, s * 0.09, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  // ---------- 四兵器变形（攻击瞬间） ----------
  function drawWeaponBang(ctx, s) {
    ctx.save();
    ctx.rotate(Math.PI / 2);
    var halfLen = s * 0.42, barR = s * 0.085, capLen = s * 0.14, capR = s * 0.115;
    ctx.fillStyle = '#E8523F'; ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.5, s * 0.045);
    R.roundRect(ctx, -halfLen, -barR, halfLen * 2, barR * 2, barR * 0.6); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,120,0.65)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-halfLen + capLen, -barR * 0.35); ctx.lineTo(halfLen - capLen, -barR * 0.35); ctx.stroke();
    [-1, 1].forEach(function (dir) {
      var segX = dir * (halfLen - capLen / 2);
      ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.4, s * 0.04);
      R.roundRect(ctx, segX - dir * capLen / 2, -capR, capLen, capR * 2, capR * 0.4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(dir * halfLen, 0, capR * 0.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }

  function drawWeaponPa(ctx, s) {
    var toothCount = 9, spanHalf = s * 0.34, toothLen = s * 0.30;
    var beamY = -s * 0.02, beamH = s * 0.18;
    // 柄
    ctx.strokeStyle = R.INK; ctx.lineWidth = s * 0.20; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, beamY + beamH / 2); ctx.lineTo(0, s * 0.46); ctx.stroke();
    ctx.strokeStyle = '#E8523F'; ctx.lineWidth = s * 0.12;
    ctx.beginPath(); ctx.moveTo(0, beamY + beamH / 2); ctx.lineTo(0, s * 0.46); ctx.stroke();
    // 耙头横梁
    ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.6, s * 0.05);
    R.roundRect(ctx, -spanHalf, beamY - beamH / 2, spanHalf * 2, beamH, beamH * 0.4); ctx.fill(); ctx.stroke();
    // 九齿
    for (var i = 0; i < toothCount; i++) {
      var tx = -spanHalf + (spanHalf * 2) * (i / (toothCount - 1));
      var topY = beamY - beamH / 2 - toothLen;
      ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.beginPath();
      ctx.moveTo(tx - s * 0.035, beamY - beamH / 2);
      ctx.lineTo(tx - s * 0.035, topY + toothLen * 0.32);
      ctx.lineTo(tx, topY);
      ctx.lineTo(tx + s * 0.035, topY + toothLen * 0.32);
      ctx.lineTo(tx + s * 0.035, beamY - beamH / 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  function drawWeaponNu(ctx, s) {
    ctx.strokeStyle = R.INK; ctx.lineWidth = s * 0.17; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.44, s * 0.06);
    ctx.quadraticCurveTo(-s * 0.22, -s * 0.32, 0, -s * 0.10);
    ctx.quadraticCurveTo(s * 0.22, -s * 0.32, s * 0.44, s * 0.06);
    ctx.stroke();
    ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = s * 0.095;
    ctx.beginPath();
    ctx.moveTo(-s * 0.44, s * 0.06);
    ctx.quadraticCurveTo(-s * 0.22, -s * 0.32, 0, -s * 0.10);
    ctx.quadraticCurveTo(s * 0.22, -s * 0.32, s * 0.44, s * 0.06);
    ctx.stroke();
    // 弦
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-s * 0.44, s * 0.06); ctx.lineTo(0, s * 0.10); ctx.lineTo(s * 0.44, s * 0.06); ctx.stroke();
    // 弩身
    ctx.fillStyle = '#4A90E2'; ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.4, s * 0.04);
    R.roundRect(ctx, -s * 0.06, -s * 0.02, s * 0.12, s * 0.34, s * 0.05); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.COLORS.gold;
    R.roundRect(ctx, -s * 0.18, s * 0.14, s * 0.36, s * 0.14, s * 0.05); ctx.fill(); ctx.stroke();
  }

  function drawWeaponBian(ctx, s) {
    var half = s / 2;
    var p0 = { x: -s * 0.06, y: half * 0.92 };
    var c1 = { x: s * 0.42, y: s * 0.05 };
    var c2 = { x: -s * 0.4, y: -s * 0.2 };
    var p1 = { x: s * 0.1, y: -half * 0.95 };
    function bez(t) {
      var mt = 1 - t;
      return {
        x: mt * mt * mt * p0.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * p1.x,
        y: mt * mt * mt * p0.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * p1.y
      };
    }
    var N = 24, pts = [], i;
    for (i = 0; i <= N; i++) pts.push(bez(i / N));
    var left = [], right = [];
    for (i = 0; i <= N; i++) {
      var t = i / N, w = (1 - t * 0.72) * s * 0.115;
      var p = pts[i], pn = pts[Math.min(i + 1, N)];
      var dx = pn.x - p.x, dy = pn.y - p.y;
      var len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len, ny = dx / len;
      left.push({ x: p.x + nx * w, y: p.y + ny * w });
      right.push({ x: p.x - nx * w, y: p.y - ny * w });
    }
    ctx.fillStyle = C.COLORS.gold; ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(1.5, s * 0.045); ctx.lineJoin = 'round';
    ctx.beginPath();
    left.forEach(function (q, k) { k === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y); });
    for (i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 鞭梢
    var tail = pts[N], tp = pts[N - 1];
    ctx.save();
    ctx.translate(tail.x, tail.y);
    ctx.rotate(Math.atan2(tail.y - tp.y, tail.x - tp.x) - Math.PI / 2);
    ctx.fillStyle = '#E8523F'; ctx.strokeStyle = R.INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-s * 0.06, 0); ctx.lineTo(0, -s * 0.17); ctx.lineTo(s * 0.06, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    // 握把
    var head = pts[0];
    ctx.fillStyle = '#E8523F'; ctx.strokeStyle = R.INK; ctx.lineWidth = 1.4;
    R.roundRect(ctx, head.x - s * 0.10, head.y, s * 0.20, s * 0.15, s * 0.05); ctx.fill(); ctx.stroke();
  }

  // 攻击瞬间兵器变形绘制：返回 true 表示已绘制
  R.weaponAttack = function (ctx, x, y, s, ch, attackT) {
    if (!attackT || attackT <= 0) return false;
    var maxT = 0.35;
    var p = clamp(1 - attackT / maxT, 0, 1);
    var morph = p < 0.35 ? p / 0.35 : Math.max(0, 1 - (p - 0.35) / 0.65);
    if (morph <= 0) return false;
    ctx.save();
    ctx.translate(x, y - s * 0.04);
    // 背后光晕
    ctx.save();
    ctx.globalAlpha *= 0.35 * morph;
    var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.62);
    rg.addColorStop(0, '#FFF2B8'); rg.addColorStop(1, 'rgba(255,242,184,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.rotate(morph * 0.45 * (Math.sin(p * Math.PI) >= 0 ? 1 : -1) * 0.5);
    var k = 0.78 + morph * 0.34;
    ctx.scale(k, k);
    ctx.shadowColor = 'rgba(255,220,120,0.8)'; ctx.shadowBlur = 10 * morph;
    if (ch === '棒') drawWeaponBang(ctx, s);
    else if (ch === '耙') drawWeaponPa(ctx, s);
    else if (ch === '弩') drawWeaponNu(ctx, s);
    else if (ch === '鞭') drawWeaponBian(ctx, s);
    else { ctx.restore(); return false; }
    ctx.restore();
    return true;
  };

  // ---------- 合成/升级彩屑爆炸 ----------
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
        if (i % 3 === 0) R.star(ctx, px, py, rr * 1.4, colors[i % colors.length]);
        else { ctx.fillStyle = colors[i % colors.length]; ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
    }
  };

  // ---------- 弹道与命中特效 ----------
  R.drawBullet = function (ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.dy || 0, b.dx || 1));
    var len = b.len || 26;

    if (b.type === 'bolt') {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-len * 0.9, 0); ctx.lineTo(-len * 0.2, 0); ctx.stroke();
      ctx.fillStyle = '#E8523F'; ctx.strokeStyle = R.INK; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(len * 0.5, 0); ctx.lineTo(0, -4.5); ctx.lineTo(-len * 0.2, 0); ctx.lineTo(0, 4.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.COLORS.gold;
      ctx.beginPath(); ctx.arc(len * 0.18, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'rod') {
      ctx.rotate(b.t * 14);
      ctx.fillStyle = '#E8523F'; ctx.strokeStyle = R.INK; ctx.lineWidth = 1.5;
      R.roundRect(ctx, -len / 2, -4, len, 8, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.COLORS.gold;
      R.roundRect(ctx, -len / 2, -5, len * 0.2, 10, 3); ctx.fill();
      R.roundRect(ctx, len / 2 - len * 0.2, -5, len * 0.2, 10, 3); ctx.fill();
    } else if (b.type === 'rake') {
      ctx.rotate(b.t * 10);
      ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-len * 0.45, 0); ctx.lineTo(len * 0.15, 0); ctx.stroke();
      ctx.lineWidth = 3;
      for (var i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(len * 0.15, i * 5); ctx.lineTo(len * 0.5, i * 6.5); ctx.stroke();
      }
      ctx.fillStyle = '#E8523F';
      ctx.beginPath(); ctx.arc(-len * 0.45, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'whip') {
      ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.quadraticCurveTo(-len * 0.5, Math.sin(b.t * 22) * 10, 0, 0);
      ctx.stroke();
      ctx.fillStyle = '#E8523F';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'beam') {
      ctx.globalAlpha = Math.max(0, 1 - b.t * 1.4);
      ctx.fillStyle = C.COLORS.gold;
      R.roundRect(ctx, 0, -5, len, 10, 5); ctx.fill();
      ctx.fillStyle = '#FFF3C4';
      R.roundRect(ctx, 0, -2, len, 4, 2); ctx.fill();
    } else if (b.type === 'ring') {
      ctx.globalAlpha = Math.max(0, 1 - b.t * 1.2);
      ctx.strokeStyle = C.COLORS.gold; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, len * b.t * 2), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#E8523F'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, len * b.t * 1.4), 0, Math.PI * 2); ctx.stroke();
    } else if (b.type === 'crescent') {
      ctx.globalAlpha = Math.max(0, 1 - b.t * 1.5);
      ctx.strokeStyle = '#E8523F'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, len * 0.6, -0.6 + b.t * 2.2, 0.9 + b.t * 2.2); ctx.stroke();
    } else if (b.type === 'slash') {
      ctx.globalAlpha = Math.max(0, 1 - b.t * 2);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, len * 0.5, -0.8, 0.8); ctx.stroke();
    } else if (b.type === 'hit') {
      // 命中爆点：中心闪光 + 四向短射线，快速放大淡出
      var hk = Math.min(1, b.t * 1.6);
      ctx.globalAlpha = Math.max(0, 1 - b.t * 1.15);
      var hr = 4 + 16 * hk;
      ctx.fillStyle = '#FFF6CC';
      ctx.beginPath(); ctx.arc(0, 0, hr * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFD75E'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (var hi = 0; hi < 4; hi++) {
        var ha = Math.PI / 4 + hi * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ha) * hr * 0.55, Math.sin(ha) * hr * 0.55);
        ctx.lineTo(Math.cos(ha) * hr * 1.5, Math.sin(ha) * hr * 1.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // ---------- 通用面板 / 按钮 ----------
  R.panel = function (ctx, x, y, w, h, r, opt) {
    opt = opt || {};
    ctx.save();
    if (opt.shadow !== false) {
      ctx.fillStyle = 'rgba(60,35,28,' + (opt.shadowAlpha != null ? opt.shadowAlpha : 0.22) + ')';
      R.roundRect(ctx, x, y + (opt.offsetY != null ? opt.offsetY : 4), w, h, r); ctx.fill();
    }
    ctx.fillStyle = opt.fill || '#FFF9EC';
    R.roundRect(ctx, x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = opt.strokeColor || R.INK;
    ctx.lineWidth = opt.lw || 2.2;
    ctx.lineJoin = 'round';
    R.roundRect(ctx, x, y, w, h, r); ctx.stroke();
    ctx.restore();
  };

  R.BTN = {
    primary: { top: '#FF9A7E', mid: '#F2604A', bot: '#D8483A', lip: '#8E2A20', text: '#FFFBF2', stroke: true },
    gold: { top: '#FFE68A', mid: '#FFC13B', bot: '#F09A1E', lip: '#A9610F', text: '#FFFDF5', stroke: true },
    cream: { top: '#FFFDF7', mid: '#FBEFD8', bot: '#EFDABC', lip: '#B99C74', text: '#3A2730', stroke: false },
    ghost: { top: '#FFF9EC', mid: '#F5E6CE', bot: '#E9D5B6', lip: '#B99C74', text: '#3A2730', stroke: false },
    dark: { top: '#6E5A68', mid: '#54414F', bot: '#3D2E3A', lip: '#241A22', text: '#FFF7EC', stroke: false }
  };
  R.button = function (ctx, b, opt) {
    opt = opt || {};
    var v = R.BTN[opt.variant || 'primary'];
    var x = b.x, y = b.y, w = b.w, h = b.h;
    var lip = Math.min(7, h * 0.16);
    var fh = h - lip;
    var r = Math.min(opt.radius != null ? opt.radius : h * 0.34, fh / 2);
    ctx.save();
    if (b.disabled) ctx.globalAlpha *= 0.55;
    ctx.lineJoin = 'round';
    // 底唇
    ctx.fillStyle = v.lip;
    R.roundRect(ctx, x, y + lip, w, h - lip, r); ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.4;
    R.roundRect(ctx, x, y + lip, w, h - lip, r); ctx.stroke();
    // 面
    var g = ctx.createLinearGradient(0, y, 0, y + fh);
    g.addColorStop(0, v.top); g.addColorStop(0.5, v.mid); g.addColorStop(1, v.bot);
    ctx.fillStyle = g;
    R.roundRect(ctx, x, y, w, fh, r); ctx.fill();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 2.4;
    R.roundRect(ctx, x, y, w, fh, r); ctx.stroke();
    // 顶部高光
    ctx.save();
    R.roundRect(ctx, x, y, w, fh, r); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    R.roundRect(ctx, x + w * 0.06, y + fh * 0.10, w * 0.88, fh * 0.30, fh * 0.15); ctx.fill();
    ctx.restore();
    // 文字
    var fs = b.fs || Math.round(fh * 0.46);
    R.font(ctx, fs, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var ty = y + fh / 2 + fs * 0.06;
    if (v.stroke && !b.disabled) {
      ctx.strokeStyle = R.INK; ctx.lineWidth = Math.max(2.5, fs * 0.16); ctx.lineJoin = 'round';
      ctx.strokeText(b.label, x + w / 2, ty);
    }
    ctx.fillStyle = v.text;
    ctx.fillText(b.label, x + w / 2, ty);
    ctx.restore();
  };
  R.redButton = function (ctx, b, opt) { R.button(ctx, b, opt); };

  // ---------- 81难路线图：蛇形四行珠串 ----------
  var NAN_COLORS = {
    ember: '#F2604A', sand: '#E8A93C', web: '#9B7BD4',
    water: '#3FB0B4', petal: '#F08FA8', mixed: '#FFC93C'
  };
  R.nanColor = function (edge) { return NAN_COLORS[edge] || '#FFC93C'; };
  R.nanRoadNodes = [];

  R.drawNanRoad = function (ctx, x, y, w, h, currentIdx, selectedIdx, t) {
    var NAN81 = ZY.NAN81;
    if (!NAN81) return;
    R.nanRoadNodes = [];
    var rnd = srand(4242);
    t = t || 0;
    var ROWS = 5, COLS = 17, TOTAL = NAN81.TOTAL || 81;

    ctx.save();
    // 面板底
    ctx.save();
    ctx.shadowColor = 'rgba(70,38,28,0.28)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#FFF9EC';
    R.roundRect(ctx, x, y, w, h, 20); ctx.fill();
    ctx.restore();

    R.roundRect(ctx, x, y, w, h, 20); ctx.clip();
    var bg = ctx.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, '#FFFDF4'); bg.addColorStop(1, '#FBEED7');
    ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);

    // 远山淡影
    ctx.save();
    ctx.fillStyle = 'rgba(246,214,170,0.45)';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    for (var hx = 0; hx <= w; hx += 10) {
      var hy = y + h - 26 - Math.abs(Math.sin(hx / w * Math.PI * 3.1 + 0.6)) * 30 - (hx / w) * 16;
      ctx.lineTo(x + hx, hy);
    }
    ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    // 淡淡云朵
    for (var ci = 0; ci < 10; ci++) {
      var clx = x + 20 + rnd() * (w - 40), cly = y + 20 + rnd() * (h - 40);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + rnd() * 0.25) + ')';
      ctx.beginPath();
      ctx.arc(clx, cly, 13 + rnd() * 8, 0, Math.PI * 2);
      ctx.arc(clx + 14, cly + 3, 10 + rnd() * 6, 0, Math.PI * 2);
      ctx.arc(clx - 13, cly + 4, 9 + rnd() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 蛇形（5 行 17 列）节点坐标
    var padX = 34, padTop = 40, padBot = 36;
    var x0 = x + padX, x1 = x + w - padX;
    var dx = (x1 - x0) / (COLS - 1);
    var rowGap = (h - padTop - padBot) / (ROWS - 1);
    var amp = Math.min(9, rowGap * 0.075);
    var pos = [];
    for (var i = 0; i < TOTAL; i++) {
      var row = Math.floor(i / COLS), col = i % COLS;
      var px = row % 2 === 0 ? x0 + col * dx : x1 - col * dx;
      var py = y + padTop + row * rowGap + Math.sin(col * 0.66 + row * 1.4 + 0.4) * amp;
      pos.push({ x: px, y: py });
    }

    // 含行末掉头弯的完整路径点列
    var roadPts = [];
    for (var rr = 0; rr < ROWS; rr++) {
      var startI = rr * COLS, endI = Math.min(TOTAL - 1, (rr + 1) * COLS - 1);
      var ni;
      for (ni = startI; ni <= endI; ni++) roadPts.push(pos[ni]);
      if (rr < ROWS - 1) {
        var a = pos[endI], b = pos[Math.min(TOTAL - 1, endI + 1)];
        var out = rr % 2 === 0 ? 1 : -1;
        var cxp = a.x + out * dx * 1.45;
        for (var q = 1; q < 12; q++) {
          var u = q / 12, mt = 1 - u;
          roadPts.push({
            x: mt * mt * mt * a.x + 3 * mt * mt * u * cxp + 3 * mt * u * u * cxp + u * u * u * b.x,
            y: mt * mt * mt * a.y + 3 * mt * mt * u * ((a.y + b.y) / 2) + 3 * mt * u * u * b.y + u * u * u * b.y
          });
        }
      }
    }

    // 底路
    function traceRoad() {
      ctx.beginPath();
      for (var k = 0; k < roadPts.length; k++) {
        if (k === 0) ctx.moveTo(roadPts[k].x, roadPts[k].y); else ctx.lineTo(roadPts[k].x, roadPts[k].y);
      }
    }
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#C99F63'; ctx.lineWidth = 9; traceRoad(); ctx.stroke();
    ctx.strokeStyle = '#F8E5BE'; ctx.lineWidth = 5; traceRoad(); ctx.stroke();
    ctx.restore();

    // 章节色晕（垫在路径下）
    var acc = 0;
    NAN81.CHAPTERS.forEach(function (ch) {
      var c0 = acc, c1 = acc + ch.nanCount - 1;
      acc += ch.nanCount;
      var mid = Math.floor((c0 + c1) / 2);
      var p = pos[Math.min(mid, pos.length - 1)];
      if (p) {
        ctx.save();
        ctx.globalAlpha = 0.15;
        ctx.fillStyle = R.nanColor(ch.mapEdge);
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(18, dx * 1.55), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    });

    // 章节旗标（章节首节点上方）
    acc = 0;
    NAN81.CHAPTERS.forEach(function (ch) {
      var startIdx = acc;
      acc += ch.nanCount;
      var p = pos[Math.min(startIdx, pos.length - 1)];
      var col = R.nanColor(ch.mapEdge);
      ctx.save();
      R.font(ctx, 10, true);
      var tw = ctx.measureText(ch.theme).width;
      var cw = tw + 16, chh = 16;
      var chx = clamp(p.x, x + 10 + cw / 2, x + w - 10 - cw / 2);
      var chy = p.y + 25; // 默认挂在节点下方，避开当前节点的上方小旗
      if (chy + chh / 2 > y + h - 4) chy = p.y - 27;
      R.roundRect(ctx, chx - cw / 2, chy - chh / 2, cw, chh, 8);
      ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = 'rgba(58,39,48,0.8)'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = (ch.mapEdge === 'sand' || ch.mapEdge === 'mixed') ? '#3A2730' : '#FFFFFF';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ch.theme, chx, chy + 1);
      ctx.restore();
    });

    // 珠节点
    for (var n = 0; n < TOTAL; n++) {
      var idx = n + 1;
      var pn = pos[n];
      var info = NAN81.FLAT[n];
      var color = R.nanColor(info && info.mapEdge);
      var cleared = idx < currentIdx;
      var isCur = idx === currentIdx;
      var isSel = selectedIdx === idx;
      var r = isCur ? 9.4 : 6.1;

      if (isCur) {
        var pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
        ctx.save();
        ctx.globalAlpha = 0.35 + pulse * 0.3;
        ctx.strokeStyle = '#FFD84D'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(pn.x, pn.y, r + 3.5 + pulse * 2.2, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      if (isCur) { ctx.shadowColor = 'rgba(255,200,60,0.9)'; ctx.shadowBlur = 10; }
      ctx.beginPath(); ctx.arc(pn.x, pn.y, r, 0, Math.PI * 2);
      if (cleared) {
        ctx.fillStyle = color;
      } else if (isCur) {
        var cg = ctx.createLinearGradient(pn.x, pn.y - r, pn.x, pn.y + r);
        cg.addColorStop(0, '#FFEB9C'); cg.addColorStop(1, '#FFB21E');
        ctx.fillStyle = cg;
      } else {
        ctx.fillStyle = '#FFF8E8';
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = isCur ? R.INK : (cleared ? R.INK : color);
      ctx.lineWidth = isCur ? 2.4 : (cleared ? 1.7 : 2.1);
      ctx.stroke();
      if (cleared) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath(); ctx.arc(pn.x - r * 0.28, pn.y - r * 0.3, r * 0.26, 0, Math.PI * 2); ctx.fill();
      } else if (!isCur) {
        ctx.fillStyle = color; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(pn.x, pn.y, r * 0.34, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      if (isSel && !isCur) {
        ctx.save();
        ctx.strokeStyle = R.INK; ctx.lineWidth = 1.8; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(pn.x, pn.y, r + 5, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      R.nanRoadNodes.push({ x: pn.x, y: pn.y, r: Math.max(r + 3, 10), index: idx });
    }

    // 当前节点小旗
    var curPos = pos[Math.min(currentIdx - 1, pos.length - 1)];
    if (curPos) {
      ctx.save();
      var wave = Math.sin(t * 5) * 1.6;
      ctx.strokeStyle = R.INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(curPos.x, curPos.y - 9); ctx.lineTo(curPos.x, curPos.y - 27); ctx.stroke();
      ctx.fillStyle = '#F2604A';
      ctx.beginPath();
      ctx.moveTo(curPos.x, curPos.y - 27);
      ctx.quadraticCurveTo(curPos.x + 8, curPos.y - 25 + wave, curPos.x + 16, curPos.y - 22);
      ctx.lineTo(curPos.x, curPos.y - 15);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = R.INK; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 面板墨框
    ctx.save();
    ctx.strokeStyle = R.INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    R.roundRect(ctx, x, y, w, h, 20); ctx.stroke();
    ctx.restore();
  };

  R.hitTestNanRoad = function (mx, my) {
    var best = null, bd = 1e9;
    for (var i = 0; i < R.nanRoadNodes.length; i++) {
      var n = R.nanRoadNodes[i];
      var d = Math.hypot(mx - n.x, my - n.y);
      if (d <= n.r + 3 && d < bd) { bd = d; best = n.index; }
    }
    return best;
  };

  ZY.R = R;
})();
