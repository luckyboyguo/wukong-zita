// 地图：8×10格，每局随机一种布局（5种），S形路径随机生成、可建造格随机分布，对手侧180°镜像
// 路径约束：起点在己方半场底边、终点在对角底边，相邻格曼哈顿距离=1、不自交、不越半场
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var M = {};

  M.COLS = 8;
  M.ROWS = 10;
  var HALF = 5; // 己方半场起始行（玩家下半场 rows 5-9，对手上半场 rows 0-4）

  // 5 张地图主题（深色微缩景观地面 + 浅色土路 + 奶油灵田，与布局 1:1 配对）
  // bg=页面纸底 ground=地形主色 groundHi/groundLo=地形明暗 path=路径 pathHi=路面石纹 pathEdge=路径描边
  // pad/padEdge=可建造灵田 accent=主题点缀色 deco=地表点缀类型 themeColor=UI 标识色
  var THEMES = {
    ember: {
      bg: '#FFF0E4', ground: '#8C3F48', groundHi: '#A95158', groundLo: '#6A2C3B',
      path: '#F8D9A6', pathHi: '#FFF2D9', pathEdge: '#47212A',
      pad: '#FFF1D6', padEdge: '#CF9E64', deco: 'ember', accent: '#FF9A52', themeColor: '#F2604A',
      grass: '#8C3F48', grassDark: '#6A2C3B', frame: '#3A2730', pathDark: '#47212A', edge: 'ember'
    },
    sand: {
      bg: '#FFF6E0', ground: '#C29249', groundHi: '#D8A95E', groundLo: '#98702F',
      path: '#FBEBC9', pathHi: '#FFF9EC', pathEdge: '#4E351B',
      pad: '#FFF6E2', padEdge: '#CDA76B', deco: 'sand', accent: '#FFC93C', themeColor: '#E8A93C',
      grass: '#C29249', grassDark: '#98702F', frame: '#3A2730', pathDark: '#4E351B', edge: 'sand'
    },
    web: {
      bg: '#F3EEFB', ground: '#5F4F8C', groundHi: '#7A68AA', groundLo: '#463A6B',
      path: '#DCD0F0', pathHi: '#F3EDFF', pathEdge: '#291F45',
      pad: '#F5EEFF', padEdge: '#B3A0D8', deco: 'web', accent: '#C59BF0', themeColor: '#9B7BD4',
      grass: '#5F4F8C', grassDark: '#463A6B', frame: '#3A2730', pathDark: '#291F45', edge: 'web'
    },
    water: {
      bg: '#E8F7F5', ground: '#2E8C91', groundHi: '#40A7AA', groundLo: '#1D6A74',
      path: '#C9EEE5', pathHi: '#ECFDF7', pathEdge: '#0F3741',
      pad: '#F0FFFA', padEdge: '#86C8BC', deco: 'water', accent: '#5FD6CF', themeColor: '#3FB0B4',
      grass: '#2E8C91', grassDark: '#1D6A74', frame: '#3A2730', pathDark: '#0F3741', edge: 'water'
    },
    petal: {
      bg: '#FFEFF3', ground: '#A9557B', groundHi: '#C46C92', groundLo: '#823D60',
      path: '#FFD2E1', pathHi: '#FFEDF4', pathEdge: '#4A2033',
      pad: '#FFF7FA', padEdge: '#E3A8BC', deco: 'petal', accent: '#FFA2B8', themeColor: '#F08FA8',
      grass: '#A9557B', grassDark: '#823D60', frame: '#3A2730', pathDark: '#4A2033', edge: 'petal'
    }
  };
  M.THEME_DEFS = THEMES;
  M.THEME_KEYS = ['ember', 'sand', 'web', 'petal', 'water'];
  M.THEME_NAMES = { ember: '火焰山', sand: '流沙河', web: '盘丝洞', water: '水帘洞', petal: '女儿国' };
  // 布局顺序与主题配对（沿用原仓库 火焰山/流沙河/盘丝洞/水帘洞/女儿国 的五图设定）
  var LAYOUTS = ['ember', 'sand', 'web', 'water', 'petal'];

  M.theme = THEMES.ember;
  M.curName = function () { return M.THEME_NAMES[M.themeKey] || M.THEME_NAMES.ember; };

  var cur = null; // { themeKey, pPath, ePath, pBuild, eBuild, cellType }

  function key(c, r) { return c + '_' + r; }

  function makeRnd(seed) {
    var s = seed || 1;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  // 随机 S 形路径：列坐标单调推进的四段式（横走→上爬→横走→下探→横走），保证不自交
  // 方向随机（左起或右起），横走分段长度、上爬行数均随机
  function genPath(rnd) {
    var bottom = M.ROWS - 1;
    var leftFirst = rnd() < 0.5;
    var startC = leftFirst ? (rnd() < 0.5 ? 0 : 1) : (rnd() < 0.5 ? M.COLS - 1 : M.COLS - 2);
    var dir = leftFirst ? 1 : -1;
    var endC = leftFirst ? M.COLS - 1 : 0;

    // 三段横走的分界列：startC < a < b < endC（沿推进方向）
    var span = Math.abs(endC - startC); // >= 6
    var a = startC + dir * (1 + Math.floor(rnd() * Math.min(3, span - 4)));
    var b = a + dir * (1 + Math.floor(rnd() * Math.min(3, Math.abs(endC - a) - 2)));
    if ((dir > 0 && b >= endC) || (dir < 0 && b <= endC)) b = endC - dir * 1;
    var topRow = HALF + 1 + Math.floor(rnd() * 3); // 上爬到 row 6-8

    var cols = [startC, a, b];
    var path = [];
    function pushH(from, to, row) {
      var step = from <= to ? 1 : -1;
      for (var c = from; ; c += step) {
        path.push([c, row]);
        if (c === to) break;
      }
    }
    // 底边横走 startC→a（含两端）
    pushH(startC, a, bottom);
    // 上爬 a 列：bottom-1 → topRow+1（两端交给横走段承接）
    for (var r = bottom - 1; r >= topRow + 1; r--) path.push([a, r]);
    // 中行横走 a→b（含两端，衔接上爬与下探）
    pushH(a, b, topRow);
    // 下探 b 列：topRow+1 → bottom-1
    for (var r2 = topRow + 1; r2 <= bottom - 1; r2++) path.push([b, r2]);
    // 底边横走 b→endC（含两端）
    pushH(b, endC, bottom);

    // 去重校验（列单调推进理论上无重复，双保险）
    var seen = {};
    for (var i = 0; i < path.length; i++) {
      var k = key(path[i][0], path[i][1]);
      if (seen[k]) return null;
      seen[k] = 1;
      if (path[i][1] < HALF || path[i][1] > bottom || path[i][0] < 0 || path[i][0] >= M.COLS) return null;
    }
    return { path: path, seen: seen };
  }

  function mirrorPath(path) {
    return path.map(function (p) { return [M.COLS - 1 - p[0], M.ROWS - 1 - p[1]]; });
  }

  // 可建造格随机分布：只取「紧贴路径」的非路径格（ roadside 布阵才有防御覆盖），
  // 己方半场 rows 5-8 内随机取 10-13 个；严格邻接不足时放宽到对角邻接
  function genBuild(rnd, seenPath) {
    var near = [];   // 正交邻接路径
    var diag = [];   // 对角邻接路径（兜底）
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var diags = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (var r = HALF; r < M.ROWS - 1; r++) {
      for (var c = 0; c < M.COLS; c++) {
        if (seenPath[key(c, r)]) continue;
        var hasOrtho = false, hasDiag = false;
        for (var i = 0; i < dirs.length; i++) {
          if (seenPath[key(c + dirs[i][0], r + dirs[i][1])]) { hasOrtho = true; break; }
        }
        if (hasOrtho) { near.push([c, r]); continue; }
        for (var j = 0; j < diags.length; j++) {
          if (seenPath[key(c + diags[j][0], r + diags[j][1])]) { hasDiag = true; break; }
        }
        if (hasDiag) diag.push([c, r]);
      }
    }
    function shuffle(list) {
      for (var i = list.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1));
        var t = list[i]; list[i] = list[j]; list[j] = t;
      }
      return list;
    }
    shuffle(near); shuffle(diag);
    var want = 10 + Math.floor(rnd() * 4);
    var picked = near.slice(0, want);
    if (picked.length < want) picked = picked.concat(diag.slice(0, want - picked.length));
    return picked;
  }

  // 选定本局地图：随机布局 + 随机路径 + 随机建造格 + 镜像对手侧
  // M.gen 每次重置自增，供渲染层做棋盘静态缓存失效键
  M.gen = 0;
  M.forceTheme = null; // 调试可指定主题（如 'water'），上线保持 null 即随机
  M.reset = function (seed) {
    var rnd = makeRnd(seed || (Date.now() % 233280) + 1);
    var themeKey = M.forceTheme || LAYOUTS[Math.floor(rnd() * LAYOUTS.length)];
    var gen = null;
    for (var attempt = 0; attempt < 20 && !gen; attempt++) gen = genPath(rnd);
    if (!gen) gen = genPath(makeRnd(7)); // 兜底
    var pPath = gen.path;
    var pBuild = genBuild(rnd, gen.seen);
    var ePath = mirrorPath(pPath);
    // 对手侧建造格 = 玩家侧镜像（保证双方布阵机会对称公平）
    var eBuild = mirrorPath(pBuild);

    var cellType = {};
    for (var c = 0; c < M.COLS; c++) {
      for (var r = 0; r < M.ROWS; r++) cellType[key(c, r)] = 'block';
    }
    pPath.concat(ePath).forEach(function (p) { cellType[key(p[0], p[1])] = 'path'; });
    pBuild.forEach(function (p) { cellType[key(p[0], p[1])] = 'build_p'; });
    eBuild.forEach(function (p) { cellType[key(p[0], p[1])] = 'build_e'; });

    cur = { themeKey: themeKey, pPath: pPath, ePath: ePath, pBuild: pBuild, eBuild: eBuild, cellType: cellType };
    M.gen++;
    M.setTheme(themeKey);
    return cur;
  };

  M.setTheme = function (tk) {
    M.theme = THEMES[tk] || THEMES.ember;
    M.themeKey = tk;
  };

  // 兼容旧入口：随机换图（开局调用）
  M.randomTheme = function () {
    M.reset();
    return M.themeKey;
  };

  M.pathOf = function (side) { return cur ? (side === 'p' ? cur.pPath : cur.ePath) : []; };
  M.buildOf = function (side) { return cur ? (side === 'p' ? cur.pBuild : cur.eBuild) : []; };
  M.spawnOf = function (side) { var p = M.pathOf(side); return p.length ? p[0] : [0, M.ROWS - 1]; };
  M.adouOf = function (side) { var p = M.pathOf(side); return p.length ? p[p.length - 1] : [M.COLS - 1, M.ROWS - 1]; };

  M.cellTypeAt = function (c, r) { return cur ? (cur.cellType[key(c, r)] || 'block') : 'block'; };
  M.isBuild = function (c, r, side) { return M.cellTypeAt(c, r) === 'build_' + side; };

  // 像素坐标换算（依赖 ZY.L 布局，main.js 计算后可用）
  M.cellCenter = function (c, r) {
    var L = ZY.L;
    var cw = L.cellW || L.cell, ch = L.cellH || L.cell;
    return { x: L.mapX + c * cw + cw / 2, y: L.mapY + r * ch + ch / 2 };
  };

  M.cellAt = function (x, y) {
    var L = ZY.L;
    var cw = L.cellW || L.cell, ch = L.cellH || L.cell;
    var c = Math.floor((x - L.mapX) / cw);
    var r = Math.floor((y - L.mapY) / ch);
    if (c < 0 || c >= M.COLS || r < 0 || r >= M.ROWS) return null;
    return { c: c, r: r };
  };

  // 带容差的建造格判定：返回距触点最近的己方 build 格
  M.buildCellAt = function (x, y, side) {
    var L = ZY.L;
    var cw = L.cellW || L.cell, ch = L.cellH || L.cell;
    var c = Math.floor((x - L.mapX) / cw);
    var r = Math.floor((y - L.mapY) / ch);
    var candidates = [
      [c, r], [c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1],
      [c - 1, r - 1], [c + 1, r - 1], [c - 1, r + 1], [c + 1, r + 1]
    ];
    var best = null, bestDist = Infinity;
    var tolerance = L.cell * 0.7;
    for (var i = 0; i < candidates.length; i++) {
      var cc = candidates[i][0], rr = candidates[i][1];
      if (!M.isBuild(cc, rr, side)) continue;
      var center = M.cellCenter(cc, rr);
      var d = Math.hypot(x - center.x, y - center.y);
      if (d < tolerance && d < bestDist) { best = { c: cc, r: rr }; bestDist = d; }
    }
    return best;
  };

  // 路径像素点序列（供敌人行进插值）
  M.pathPoints = function (side) {
    return M.pathOf(side).map(function (p) { return M.cellCenter(p[0], p[1]); });
  };

  ZY.Map = M;
})();