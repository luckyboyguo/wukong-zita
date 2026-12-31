// 地图：8×10格，5种布局随机，可建造格，上下镜像
(function () {
  var root = (typeof GameGlobal !== 'undefined') ? GameGlobal
    : (typeof window !== 'undefined') ? window : globalThis;
  var ZY = root.ZY = root.ZY || {};
  var M = {};

  M.COLS = 8;
  M.ROWS = 10;

  var THEMES = {
    ember: { grass: '#7ED957', grassDark: '#5BB847', path: '#D9A86C', pathDark: '#B88855', frame: '#2D2A32', edge: 'ember', bg: '#FFF2E0' },
    sand:  { grass: '#7ED957', grassDark: '#5BB847', path: '#F4D35E', pathDark: '#D4B33E', frame: '#2D2A32', edge: 'sand',  bg: '#FFF8E0' },
    web:   { grass: '#7ED957', grassDark: '#5BB847', path: '#B8A9C9', pathDark: '#9889A9', frame: '#2D2A32', edge: 'web',   bg: '#F5F0FA' },
    water: { grass: '#7ED957', grassDark: '#5BB847', path: '#6BCBEF', pathDark: '#4BABCF', frame: '#2D2A32', edge: 'water', bg: '#E8F8FF' },
    petal: { grass: '#7ED957', grassDark: '#5BB847', path: '#FFB5C2', pathDark: '#DF95A2', frame: '#2D2A32', edge: 'petal', bg: '#FFF0F3' }
  };
  M.THEME_KEYS = ['ember', 'sand', 'web', 'petal', 'water'];
  M.THEME_NAMES = { ember: '火焰山', sand: '流沙河', web: '盘丝洞', water: '水帘洞', petal: '女儿国' };

  M.theme = THEMES.ember;

  M.generateLayout = function (seed) {
    var rnd = (function (s) { return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; })(seed);
    var cols = M.COLS, halfRows = 5;
    var grid = [];
    for (var r = 0; r < halfRows; r++) {
      var row = [];
      for (var c = 0; c < cols; c++) row.push('grass');
      grid.push(row);
    }
    var cur = Math.floor(cols / 2);
    for (var r2 = 0; r2 < halfRows; r2++) {
      grid[r2][cur] = 'path';
    }
    for (r2 = 0; r2 < halfRows; r2++) {
      for (var c2 = 0; c2 < cols; c2++) {
        if (grid[r2][c2] === 'grass' && rnd() < 0.5) grid[r2][c2] = 'build';
      }
    }
    return grid;
  };

  M.setTheme = function (key) {
    M.theme = THEMES[key] || THEMES.ember;
    M.currentThemeKey = key;
  };

  M.randomTheme = function () {
    var key = M.THEME_KEYS[Math.floor(Math.random() * M.THEME_KEYS.length)];
    M.setTheme(key);
    return key;
  };

  ZY.Map = M;
})();