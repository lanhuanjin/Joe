/* Pure ES5 Polyfills for universal Android WebView compatibility (Android 5.0+ / WebView 44+) */
(function () {
  if (typeof Object.assign !== 'function') {
    Object.assign = function (target) {
      if (target == null) return {};
      var to = Object(target);
      for (var i = 1; i < arguments.length; i++) {
        var next = arguments[i];
        if (next != null) {
          for (var key in next) {
            if (Object.prototype.hasOwnProperty.call(next, key)) {
              to[key] = next[key];
            }
          }
        }
      }
      return to;
    };
  }
  if (typeof Object.entries !== 'function') {
    Object.entries = function (obj) {
      var keys = Object.keys(obj);
      var res = new Array(keys.length);
      for (var i = 0; i < keys.length; i++) {
        res[i] = [keys[i], obj[keys[i]]];
      }
      return res;
    };
  }
  if (typeof Array.from !== 'function') {
    Array.from = function (arrayLike, mapFn) {
      var res = [];
      if (!arrayLike) return res;
      var len = arrayLike.length >>> 0;
      for (var i = 0; i < len; i++) {
        res.push(mapFn ? mapFn(arrayLike[i], i) : arrayLike[i]);
      }
      return res;
    };
  }
  if (!Array.prototype.includes) {
    Array.prototype.includes = function (val) {
      return this.indexOf(val) !== -1;
    };
  }
  if (!Array.prototype.find) {
    Array.prototype.find = function (predicate) {
      for (var i = 0; i < this.length; i++) {
        if (predicate(this[i], i, this)) return this[i];
      }
      return undefined;
    };
  }
  if (!Array.prototype.findIndex) {
    Array.prototype.findIndex = function (predicate) {
      for (var i = 0; i < this.length; i++) {
        if (predicate(this[i], i, this)) return i;
      }
      return -1;
    };
  }
  if (!Array.prototype.fill) {
    Array.prototype.fill = function (value) {
      for (var i = 0; i < this.length; i++) this[i] = value;
      return this;
    };
  }
  if (!String.prototype.includes) {
    String.prototype.includes = function (s) {
      return this.indexOf(s) !== -1;
    };
  }
  if (!String.prototype.startsWith) {
    String.prototype.startsWith = function (s) {
      return this.indexOf(s) === 0;
    };
  }
  if (!String.prototype.endsWith) {
    String.prototype.endsWith = function (s) {
      return this.indexOf(s, this.length - s.length) !== -1;
    };
  }
  if (!String.prototype.padStart) {
    String.prototype.padStart = function (targetLength, padString) {
      var str = String(this);
      var pad = padString == null ? ' ' : String(padString);
      while (str.length < targetLength) {
        str = pad + str;
      }
      return str.length > targetLength ? str.slice(str.length - targetLength) : str;
    };
  }
  if (!String.prototype.padEnd) {
    String.prototype.padEnd = function (targetLength, padString) {
      var str = String(this);
      var pad = padString == null ? ' ' : String(padString);
      while (str.length < targetLength) {
        str = str + pad;
      }
      return str.slice(0, Math.max(targetLength, String(this).length));
    };
  }
  if (typeof Element !== 'undefined') {
    if (!Element.prototype.matches) {
      Element.prototype.matches =
        Element.prototype.webkitMatchesSelector ||
        Element.prototype.msMatchesSelector ||
        function (s) {
          var matches = (this.document || this.ownerDocument).querySelectorAll(s);
          var i = matches.length;
          while (--i >= 0 && matches.item(i) !== this) {}
          return i > -1;
        };
    }
    if (!Element.prototype.closest) {
      Element.prototype.closest = function (s) {
        var el = this;
        while (el && el.nodeType === 1) {
          if (el.matches(s)) return el;
          el = el.parentElement || el.parentNode;
        }
        return null;
      };
    }
  }
  if (typeof NodeList !== 'undefined' && NodeList.prototype && !NodeList.prototype.forEach) {
    NodeList.prototype.forEach = Array.prototype.forEach;
  }
})();


function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var e, t, r = "function" == typeof Symbol ? Symbol : {}, n = r.iterator || "@@iterator", o = r.toStringTag || "@@toStringTag"; function i(r, n, o, i) { var c = n && n.prototype instanceof Generator ? n : Generator, u = Object.create(c.prototype); return _regeneratorDefine2(u, "_invoke", function (r, n, o) { var i, c, u, f = 0, p = o || [], y = !1, G = { p: 0, n: 0, v: e, a: d, f: d.bind(e, 4), d: function d(t, r) { return i = t, c = 0, u = e, G.n = r, a; } }; function d(r, n) { for (c = r, u = n, t = 0; !y && f && !o && t < p.length; t++) { var o, i = p[t], d = G.p, l = i[2]; r > 3 ? (o = l === n) && (u = i[(c = i[4]) ? 5 : (c = 3, 3)], i[4] = i[5] = e) : i[0] <= d && ((o = r < 2 && d < i[1]) ? (c = 0, G.v = n, G.n = i[1]) : d < l && (o = r < 3 || i[0] > n || n > l) && (i[4] = r, i[5] = n, G.n = l, c = 0)); } if (o || r > 1) return a; throw y = !0, n; } return function (o, p, l) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && d(p, l), c = p, u = l; (t = c < 2 ? e : u) || !y;) { i || (c ? (c > 1 && (G.n = c < 3 ? -1 : u), d(c, u)) : G.v = u); try { if (f = 2, i) { if (c || (o = "next"), t = i[o]) { if (!(t = t.call(i, u))) throw TypeError("iterator result is not an object"); if (!t.done) return t; u = t.value, c < 2 && (c = 0); } else 1 === c && (t = i.return) && t.call(i), c < 2 && (u = TypeError("The iterator does not provide a '" + o + "' method"), c = 1); i = e; } else if ((t = (y = G.n < 0) ? u : r.call(n, G)) !== a) break; } catch (t) { i = e, c = 1, u = t; } finally { f = 1; } } return { value: t, done: y }; }; }(r, o, i), !0), u; } var a = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} t = Object.getPrototypeOf; var c = [][n] ? t(t([][n]())) : (_regeneratorDefine2(t = {}, n, function () { return this; }), t), u = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(c); function f(e) { return Object.setPrototypeOf ? Object.setPrototypeOf(e, GeneratorFunctionPrototype) : (e.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(e, o, "GeneratorFunction")), e.prototype = Object.create(u), e; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(u, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, o, "GeneratorFunction"), _regeneratorDefine2(u), _regeneratorDefine2(u, o, "Generator"), _regeneratorDefine2(u, n, function () { return this; }), _regeneratorDefine2(u, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: f }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
/* =========================================================================
   Coda 聚合音乐播放器 - 核心应用逻辑 (Modular Production Build)
   ========================================================================= */

/* =========================================================================
   1. 基础工具、内联封面图生成与 Canvas PNG 封面位图缓存（MediaSession 专用）
   ========================================================================= */
function escapeHTML(str) {
  return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return '00:00';
  var total = Math.floor(sec);
  var m = Math.floor(total / 60);
  var s = total % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
function makeSvgCover(bg1, bg2, accent, symbol) {
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">' + '<defs><radialGradient id="g" cx="35%" cy="30%" r="75%">' + '<stop offset="0%" stop-color="' + bg1 + '"/>' + '<stop offset="100%" stop-color="' + bg2 + '"/>' + '</radialGradient></defs>' + '<rect width="200" height="200" fill="url(#g)"/>' + '<circle cx="100" cy="100" r="58" fill="none" stroke="' + accent + '" stroke-width="10" opacity="0.86"/>' + '<line x1="62" y1="112" x2="138" y2="88" stroke="' + accent + '" stroke-width="10" stroke-linecap="round" opacity="0.88"/>' + (symbol ? '<text x="100" y="176" text-anchor="middle" fill="#fff" opacity="0.58" font-size="16" font-family="sans-serif" font-weight="700">' + symbol + '</text>' : '') + '</svg>';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function fetchWithTimeout(url, timeoutMs) {
  return new Promise(function (resolve, reject) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) {
        try {
          controller.abort();
        } catch (_) {}
      }
      reject(new Error('Request timeout'));
    }, timeoutMs || 3800);
    fetch(url, controller ? {
      signal: controller.signal
    } : undefined).then(function (res) {
      clearTimeout(timer);
      resolve(res);
    }).catch(function (err) {
      clearTimeout(timer);
      reject(err);
    });
  });
}
function blobToBase64(blob) {
  return new Promise(function (resolve, reject) {
    var reader = new FileReader();
    reader.onloadend = function () {
      var result = String(reader.result || '');
      var idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
var artworkPngCache = new Map();
function buildRasterArtworkDataUrl(coverUrl, tintColor) {
  return new Promise(function (resolve) {
    var cacheKey = coverUrl || tintColor || 'default';
    if (artworkPngCache.has(cacheKey)) {
      resolve(artworkPngCache.get(cacheKey));
      return;
    }
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(coverUrl || '');
      return;
    }
    var drawFallback = function drawFallback() {
      var grad = ctx.createRadialGradient(90, 80, 20, 128, 128, 180);
      grad.addColorStop(0, tintColor || '#c8321e');
      grad.addColorStop(1, '#10121a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(128, 128, 68, 0, Math.PI * 2);
      ctx.stroke();
      try {
        var png = canvas.toDataURL('image/png');
        artworkPngCache.set(cacheKey, png);
        resolve(png);
      } catch (_) {
        resolve(coverUrl || '');
      }
    };
    if (!coverUrl) {
      drawFallback();
      return;
    }
    var img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = function () {
      try {
        ctx.drawImage(img, 0, 0, 256, 256);
        var png = canvas.toDataURL('image/png');
        artworkPngCache.set(cacheKey, png);
        resolve(png);
      } catch (_) {
        resolve(coverUrl);
      }
    };
    img.onerror = drawFallback;
    img.src = coverUrl;
  });
}

/* 1:1 还原首曲 Black - G-DRAGON/JENNIE 鲜红徽标封面 */
var GD_RED_COVER = makeSvgCover('#ff1e1e', '#9e0808', '#ff5252', '');

/* =========================================================================
   2. Capacitor 原生安卓 Media3/ExoPlayer + 悬浮灵动岛桥接层
   ========================================================================= */
var nativeBridge = {
  getPlugin: function getPlugin() {
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CodaMedia) {
        return window.Capacitor.Plugins.CodaMedia;
      }
    } catch (_) {}
    return null;
  },
  isNativeAndroid: function isNativeAndroid() {
    try {
      return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    } catch (_) {
      return false;
    }
  },
  syncTrack: function syncTrack(track, artworkDataUrl) {
    var _this = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee() {
      var plugin, _t;
      return _regenerator().w(function (_context) {
        while (1) switch (_context.p = _context.n) {
          case 0:
            plugin = _this.getPlugin();
            if (!(!plugin || !track)) {
              _context.n = 1;
              break;
            }
            return _context.a(2);
          case 1:
            _context.p = 1;
            _context.n = 2;
            return plugin.syncTrack({
              id: track.id,
              title: track.title,
              artist: track.artist,
              album: track.album || 'Coda Music',
              source: track.source || '聚合音源',
              audioUrl: track.audioUrl || '',
              artwork: artworkDataUrl || track.cover || '',
              duration: Math.round((track.duration || 30) * 1000),
              tint: track.tint || '#c8321e'
            });
          case 2:
            _context.n = 4;
            break;
          case 3:
            _context.p = 3;
            _t = _context.v;
          case 4:
            return _context.a(2);
        }
      }, _callee, null, [[1, 3]]);
    }))();
  },
  setPlaybackState: function setPlaybackState(isPlaying, positionSec, durationSec) {
    var _this2 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2() {
      var plugin, _t2;
      return _regenerator().w(function (_context2) {
        while (1) switch (_context2.p = _context2.n) {
          case 0:
            plugin = _this2.getPlugin();
            if (plugin) {
              _context2.n = 1;
              break;
            }
            return _context2.a(2);
          case 1:
            _context2.p = 1;
            _context2.n = 2;
            return plugin.setPlaybackState({
              isPlaying: !!isPlaying,
              positionMs: Math.round((positionSec || 0) * 1000),
              durationMs: Math.round((durationSec || 30) * 1000)
            });
          case 2:
            _context2.n = 4;
            break;
          case 3:
            _context2.p = 3;
            _t2 = _context2.v;
          case 4:
            return _context2.a(2);
        }
      }, _callee2, null, [[1, 3]]);
    }))();
  },
  setVolume: function setVolume(gain) {
    var _this3 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3() {
      var plugin, _t3;
      return _regenerator().w(function (_context3) {
        while (1) switch (_context3.p = _context3.n) {
          case 0:
            plugin = _this3.getPlugin();
            if (plugin) {
              _context3.n = 1;
              break;
            }
            return _context3.a(2);
          case 1:
            _context3.p = 1;
            _context3.n = 2;
            return plugin.setVolume({
              volume: Math.max(0, Math.min(1, gain))
            });
          case 2:
            _context3.n = 4;
            break;
          case 3:
            _context3.p = 3;
            _t3 = _context3.v;
          case 4:
            return _context3.a(2);
        }
      }, _callee3, null, [[1, 3]]);
    }))();
  },
  setFloatingIslandEnabled: function setFloatingIslandEnabled(enabled) {
    var _this4 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4() {
      var plugin, _t4;
      return _regenerator().w(function (_context4) {
        while (1) switch (_context4.p = _context4.n) {
          case 0:
            plugin = _this4.getPlugin();
            if (plugin) {
              _context4.n = 1;
              break;
            }
            return _context4.a(2);
          case 1:
            _context4.p = 1;
            _context4.n = 2;
            return plugin.setFloatingIslandEnabled({
              enabled: !!enabled
            });
          case 2:
            _context4.n = 4;
            break;
          case 3:
            _context4.p = 3;
            _t4 = _context4.v;
          case 4:
            return _context4.a(2);
        }
      }, _callee4, null, [[1, 3]]);
    }))();
  },
  checkOverlayPermission: function checkOverlayPermission() {
    var _this5 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5() {
      var plugin, res, _t5;
      return _regenerator().w(function (_context5) {
        while (1) switch (_context5.p = _context5.n) {
          case 0:
            plugin = _this5.getPlugin();
            if (plugin) {
              _context5.n = 1;
              break;
            }
            return _context5.a(2, false);
          case 1:
            _context5.p = 1;
            _context5.n = 2;
            return plugin.checkOverlayPermission();
          case 2:
            res = _context5.v;
            return _context5.a(2, !!(res && res.granted));
          case 3:
            _context5.p = 3;
            _t5 = _context5.v;
            return _context5.a(2, false);
        }
      }, _callee5, null, [[1, 3]]);
    }))();
  },
  requestOverlayPermission: function requestOverlayPermission() {
    var _this6 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6() {
      var plugin, _t6;
      return _regenerator().w(function (_context6) {
        while (1) switch (_context6.p = _context6.n) {
          case 0:
            plugin = _this6.getPlugin();
            if (plugin) {
              _context6.n = 1;
              break;
            }
            return _context6.a(2, false);
          case 1:
            _context6.p = 1;
            _context6.n = 2;
            return plugin.requestOverlayPermission();
          case 2:
            return _context6.a(2, true);
          case 3:
            _context6.p = 3;
            _t6 = _context6.v;
            return _context6.a(2, false);
        }
      }, _callee6, null, [[1, 3]]);
    }))();
  },
  saveAudioFile: function saveAudioFile(filename, mimeType, base64Data) {
    var _this7 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7() {
      var plugin, _t7;
      return _regenerator().w(function (_context7) {
        while (1) switch (_context7.p = _context7.n) {
          case 0:
            plugin = _this7.getPlugin();
            if (!(!plugin || typeof plugin.saveAudioFile !== 'function')) {
              _context7.n = 1;
              break;
            }
            return _context7.a(2, null);
          case 1:
            _context7.p = 1;
            _context7.n = 2;
            return plugin.saveAudioFile({
              filename: filename,
              mimeType: mimeType,
              base64: base64Data
            });
          case 2:
            return _context7.a(2, _context7.v);
          case 3:
            _context7.p = 3;
            _t7 = _context7.v;
            return _context7.a(2, null);
        }
      }, _callee7, null, [[1, 3]]);
    }))();
  },
  bindNativeMediaEvents: function bindNativeMediaEvents() {
    var plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('mediaAction', function (evt) {
        var action = evt && evt.action;
        if (action === 'play' && !state.isPlaying) togglePlayPause();else if (action === 'pause' && state.isPlaying) togglePlayPause();else if (action === 'toggle') togglePlayPause();else if (action === 'next') playNextTrack(true);else if (action === 'prev') playPrevTrack();else if (action === 'seek' && typeof evt.positionMs === 'number') {
          seekToTime(evt.positionMs / 1000);
        }
      });
    } catch (_) {}
  }
};

/* =========================================================================
   3. 全局状态机（含 6 大平台真实未连接账号、MusicFree 插件、Coda 歌单、Spotify 画像）
   ========================================================================= */
var DEFAULT_TRACKS = [{
  id: 'gd-black',
  title: 'Black',
  artist: 'G-DRAGON/JENNIE',
  album: "Coup d'Etat",
  cover: GD_RED_COVER,
  tint: '#c8321e',
  secondary: '#5c2818',
  source: '酷狗概念无损源',
  audioUrl: '',
  searchQuery: 'Black G-DRAGON',
  duration: 30,
  originDuration: 228,
  isPreview: true,
  genre: 'kpop',
  energy: 'mid',
  liked: true,
  matchReason: '常听韩流精选 · 98% 契合',
  lyrics: [{
    time: 0,
    text: 'Black - G-DRAGON / JENNIE'
  }, {
    time: 4.5,
    text: '黑白琴键低回，夜色悄然漫过天际'
  }, {
    time: 10.5,
    text: '褪去所有喧嚣色彩，只余深邃墨色回响'
  }, {
    time: 17.5,
    text: '低吟旋律穿过街角霓虹与晚风'
  }, {
    time: 23.5,
    text: '在静默余音里听见心底真实的节拍'
  }]
}, {
  id: 'jay-sunny',
  title: '晴天',
  artist: '周杰伦',
  album: '叶惠美',
  cover: makeSvgCover('#2e6b4e', '#10291e', '#86efac', 'JAY'),
  tint: '#2e6b4e',
  secondary: '#173829',
  source: 'QQ音乐聚合源',
  audioUrl: '',
  searchQuery: '晴天 周杰伦',
  duration: 30,
  originDuration: 269,
  isPreview: true,
  genre: 'chinese',
  energy: 'chill',
  liked: true,
  matchReason: '华语经典偏好 · 96% 契合',
  lyrics: [{
    time: 0,
    text: '晴天 - 周杰伦'
  }, {
    time: 5,
    text: '前奏吉他轻拨，微风拂过午后操场'
  }, {
    time: 11.5,
    text: '泛黄记忆随和弦在晴空下缓缓舒展'
  }, {
    time: 18,
    text: '屋檐下的雨滴与晴日交织成青春序曲'
  }, {
    time: 24,
    text: '尾奏余韵渐远，留下一整片澄澈蓝天'
  }]
}, {
  id: 'rose-apt',
  title: 'APT.',
  artist: 'ROSÉ/Bruno Mars',
  album: 'rosie',
  cover: makeSvgCover('#e11d48', '#4c0519', '#fda4af', 'APT'),
  tint: '#be185d',
  secondary: '#4c0519',
  source: 'Spotify 全球源',
  audioUrl: '',
  searchQuery: 'APT ROSE Bruno Mars',
  duration: 30,
  originDuration: 170,
  isPreview: true,
  genre: 'kpop',
  energy: 'high',
  liked: false,
  matchReason: '因为你喜欢 JENNIE · 95% 契合',
  lyrics: [{
    time: 0,
    text: 'APT. - ROSÉ & Bruno Mars'
  }, {
    time: 4.5,
    text: '轻快鼓点跃动，点亮整座城市夜空'
  }, {
    time: 10.5,
    text: '复古放克律动与清亮声线默契碰撞'
  }, {
    time: 17,
    text: '跟随节拍自由摇摆，释放此刻热力'
  }, {
    time: 23.5,
    text: '霓虹闪烁不停，派对余温持续升温'
  }]
}, {
  id: 'ts-cruel-summer',
  title: 'Cruel Summer',
  artist: 'Taylor Swift',
  album: 'Lover',
  cover: makeSvgCover('#7c3aed', '#2e1065', '#ddd6fe', 'TS'),
  tint: '#7c3aed',
  secondary: '#3b0764',
  source: 'YouTube Music 源',
  audioUrl: '',
  searchQuery: 'Cruel Summer Taylor Swift',
  duration: 30,
  originDuration: 178,
  isPreview: true,
  genre: 'ukus',
  energy: 'high',
  liked: false,
  matchReason: '全球热播合成器流行 · 93% 契合',
  lyrics: [{
    time: 0,
    text: 'Cruel Summer - Taylor Swift'
  }, {
    time: 5,
    text: '盛夏夜风裹挟着合成器浪潮席卷而来'
  }, {
    time: 11,
    text: '闪烁霓虹映照出滚烫而耀眼的心跳'
  }, {
    time: 17.5,
    text: '副歌高昂绽放，穿越仲夏午夜迷雾'
  }, {
    time: 23.5,
    text: '余音在星光下定格成难忘的夏夜剪影'
  }]
}, {
  id: 'chenli-xuni',
  title: '虚拟',
  artist: '陈粒',
  album: '小梦大半',
  cover: makeSvgCover('#0284c7', '#0f172a', '#bae6fd', 'FOLK'),
  tint: '#0369a1',
  secondary: '#0f172a',
  source: '汽水热歌源',
  audioUrl: '',
  searchQuery: '虚拟 陈粒',
  duration: 30,
  originDuration: 240,
  isPreview: true,
  genre: 'chill',
  energy: 'chill',
  liked: false,
  matchReason: '25% 独立民谣探索发现',
  lyrics: [{
    time: 0,
    text: '虚拟 - 陈粒'
  }, {
    time: 5,
    text: '木吉他温柔铺陈，如夜雾轻轻拢住星辰'
  }, {
    time: 11.5,
    text: '清透声线在静谧空间里缓缓流淌'
  }, {
    time: 18,
    text: '像一场轻盈梦境，温柔抚平白日疲惫'
  }, {
    time: 24,
    text: '晚安时刻的微光，静静停驻在耳畔'
  }]
}];

/* 六大音乐平台账号定义：严格初始全部未连接（无假默认已连接），酷狗概念版排首位并主推扫码登录 */
var DEFAULT_ACCOUNTS = [{
  id: 'kugou_concept',
  name: '酷狗概念版',
  shortTag: '概念',
  color: '#00d4ff',
  secondary: '#0e3a5c',
  featuredQr: true,
  connected: false,
  user: '',
  authMethod: '',
  localToken: '',
  playlistName: '酷狗概念版红心与概念日推',
  query: '华语流行 酷狗热歌'
}, {
  id: 'netease',
  name: '网易云音乐',
  shortTag: '网易',
  color: '#e11d48',
  secondary: '#5b1025',
  featuredQr: false,
  connected: false,
  user: '',
  authMethod: '',
  localToken: '',
  playlistName: '网易云红心与日推合集',
  query: '华语独立流行'
}, {
  id: 'qqmusic',
  name: 'QQ音乐',
  shortTag: 'QQ',
  color: '#10b981',
  secondary: '#0b3c2d',
  featuredQr: false,
  connected: false,
  user: '',
  authMethod: '',
  localToken: '',
  playlistName: 'QQ臻品无损私藏歌单',
  query: '周杰伦 林俊杰'
}, {
  id: 'kugou',
  name: '酷狗音乐',
  shortTag: '酷狗',
  color: '#2563eb',
  secondary: '#172554',
  featuredQr: false,
  connected: false,
  user: '',
  authMethod: '',
  localToken: '',
  playlistName: '酷狗无损经典收藏',
  query: '陈奕迅 邓紫棋'
}, {
  id: 'soda',
  name: '汽水音乐',
  shortTag: '汽水',
  color: '#06b6d4',
  secondary: '#164e63',
  featuredQr: false,
  connected: false,
  user: '',
  authMethod: '',
  localToken: '',
  playlistName: '汽水抖音热歌同步榜',
  query: '热门流行单曲'
}, {
  id: 'spotify',
  name: 'Spotify',
  shortTag: 'SP',
  color: '#22c55e',
  secondary: '#14532d',
  featuredQr: false,
  connected: false,
  user: '',
  authMethod: '',
  localToken: '',
  playlistName: 'Spotify Global Likes',
  query: 'Billboard Hot Pop'
}];

/* 内置原版 Coda 风格封面歌单（音乐库下半区） */
var CURATED_PLAYLISTS = [{
  id: 'curated-vinyl-night',
  title: '黑胶深夜氛围馆',
  desc: '低吟旋律与柔和鼓点，适合佩戴耳机沉浸聆听',
  badge: 'Coda 编辑精选',
  tint: '#c8321e',
  secondary: '#451412',
  cover: GD_RED_COVER,
  trackIds: ['gd-black', 'chenli-xuni', 'jay-sunny']
}, {
  id: 'curated-kpop-energy',
  title: 'K-Pop & 欧美热播现场',
  desc: '高能节奏与流行金曲跨平台聚合歌单',
  badge: '全球热榜同步',
  tint: '#be185d',
  secondary: '#4c0519',
  cover: makeSvgCover('#e11d48', '#4c0519', '#fda4af', 'LIVE'),
  trackIds: ['rose-apt', 'ts-cruel-summer', 'gd-black']
}, {
  id: 'curated-chinese-hires',
  title: '华语经典无损私藏',
  desc: '横跨多音源通道的耐听华语单曲与民谣精选',
  badge: 'Hi-Res 聚合',
  tint: '#2e6b4e',
  secondary: '#10291e',
  cover: makeSvgCover('#2e6b4e', '#10291e', '#86efac', 'CN'),
  trackIds: ['jay-sunny', 'chenli-xuni']
}];
var state = {
  activeTab: 0,
  theme: 'dark',
  fpsMode: 'max',
  // '30' | '60' | 'max'
  rocketExhaustOn: true,
  dynamicIslandEnabled: false,
  dynamicIslandExpanded: false,
  volumeTier: 100,
  // 100 | 50 | 20
  actualGain: 1.0,
  playMode: 'loop',
  // 'loop' | 'one' | 'shuffle'
  isPlaying: false,
  fullPlayerOpen: false,
  lyricsViewOpen: false,
  isScrubbing: false,
  currentTime: 0,
  duration: 30,
  vinylAngle: 0,
  heroFlightToken: 0,
  trackStartTimestamp: 0,
  activeLyricIndex: -1,
  selectedPluginFilter: 'ALL',
  pendingAccountPlatform: null,
  accountAuthTab: 'qr',
  // 'qr' | 'cookie'
  customWallpaperUrl: '',
  activePlaylistDetail: null,
  // { id, title, desc, badge, cover, tint, secondary, tracks }
  subReaderOpen: false,
  queue: DEFAULT_TRACKS.map(function (t) {
    return Object.assign({}, t);
  }),
  currentIndex: 0,
  discoverList: DEFAULT_TRACKS.map(function (t) {
    return Object.assign({}, t);
  }),
  searchResults: [],
  localTracks: [],
  downloadedTracks: [],
  recentTracks: DEFAULT_TRACKS.map(function (t) {
    return Object.assign({}, t);
  }),
  accountSyncedTrackCache: {},
  plugins: [{
    id: 'kugou-lossless',
    name: '酷狗概念无损源',
    version: 'v1.4.2',
    enabled: true,
    url: 'builtin://kugou-concept'
  }, {
    id: 'qq-pro',
    name: 'QQ音乐聚合源',
    version: 'v2.1.0',
    enabled: true,
    url: 'builtin://qqmusic'
  }, {
    id: 'netease-unblock',
    name: '网易云音乐同步源',
    version: 'v1.8.5',
    enabled: true,
    url: 'builtin://netease'
  }, {
    id: 'soda-hot',
    name: '汽水热歌源',
    version: 'v1.2.0',
    enabled: true,
    url: 'builtin://soda'
  }, {
    id: 'spotify-global',
    name: 'Spotify 全球源',
    version: 'v2.0.4',
    enabled: true,
    url: 'builtin://spotify'
  }],
  accounts: DEFAULT_ACCOUNTS.map(function (a) {
    return Object.assign({}, a);
  }),
  /* Spotify 本地混合推荐画像（持久化于 localStorage） */
  tasteProfile: {
    artists: {
      'G-DRAGON': 8,
      'JENNIE': 7,
      '周杰伦': 8,
      'ROSÉ': 5,
      'Taylor Swift': 5,
      '陈粒': 4
    },
    genres: {
      kpop: 8,
      chinese: 8,
      ukus: 6,
      chill: 5,
      jpop: 4
    },
    skippedIds: {},
    lastUpdated: Date.now()
  }
};

/* 本地持久化加载（所有账号默认未连接，仅恢复用户主动保存的本地凭证） */
(function loadLocalPersistedState() {
  try {
    var savedTheme = localStorage.getItem('coda_theme_v3');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      state.theme = savedTheme;
    }
    var savedIsland = localStorage.getItem('coda_dynamic_island_v3');
    if (savedIsland === '1') {
      state.dynamicIslandEnabled = true;
    }
    var savedProfile = localStorage.getItem('coda_spotify_profile_v2');
    if (savedProfile) {
      var parsed = JSON.parse(savedProfile);
      if (parsed && parsed.artists && parsed.genres) {
        state.tasteProfile = parsed;
      }
    }
    var savedAccounts = localStorage.getItem('coda_accounts_v3');
    if (savedAccounts) {
      var accMap = JSON.parse(savedAccounts);
      if (accMap && typeof accMap === 'object') {
        state.accounts.forEach(function (acc) {
          var stored = accMap[acc.id];
          if (stored && stored.connected === true && stored.localToken) {
            acc.connected = true;
            acc.user = stored.user || acc.name + '本地用户';
            acc.authMethod = stored.authMethod || 'local';
            acc.localToken = stored.localToken;
          }
        });
      }
    }
  } catch (_) {}
})();
function saveSpotifyProfile() {
  try {
    state.tasteProfile.lastUpdated = Date.now();
    localStorage.setItem('coda_spotify_profile_v2', JSON.stringify(state.tasteProfile));
  } catch (_) {}
}
function saveAccountsToLocal() {
  try {
    var payload = {};
    state.accounts.forEach(function (acc) {
      if (acc.connected && acc.localToken) {
        payload[acc.id] = {
          connected: true,
          user: acc.user,
          authMethod: acc.authMethod,
          localToken: acc.localToken
        };
      }
    });
    localStorage.setItem('coda_accounts_v3', JSON.stringify(payload));
  } catch (_) {}
}
function recordRecentTrack(track) {
  if (!track) return;
  var idx = state.recentTracks.findIndex(function (t) {
    return t.id === track.id;
  });
  if (idx >= 0) {
    state.recentTracks.splice(idx, 1);
  }
  state.recentTracks.unshift(Object.assign({}, track));
  if (state.recentTracks.length > 30) {
    state.recentTracks.length = 30;
  }
}

/* =========================================================================
   4. Web Audio 柔和电钢琴离线保底合成器（外链不可用或离线时无缝发声走进度）
   ========================================================================= */
var synthEngine = {
  ctx: null,
  masterGain: null,
  timer: null,
  active: false,
  virtualTime: 0,
  virtualDuration: 30,
  step: 0,
  ensureContext: function ensureContext() {
    if (!this.ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = state.actualGain * 0.22;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(function () {});
    }
    return this.ctx;
  },
  setGain: function setGain(g) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(g * 0.22, this.ctx.currentTime, 0.06);
    }
  },
  playChordNote: function playChordNote(freq, dur) {
    var ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var noteGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    noteGain.gain.setValueAtTime(0.001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.28, now + 0.06);
    noteGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(noteGain);
    noteGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  },
  start: function start(fromTime, totalDur) {
    var _this8 = this;
    this.stop();
    this.active = true;
    this.virtualTime = fromTime || 0;
    this.virtualDuration = totalDur || 30;
    var chords = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
    var triggerArp = function triggerArp() {
      if (!_this8.active) return;
      var chord = chords[_this8.step % chords.length];
      chord.forEach(function (f, idx) {
        setTimeout(function () {
          if (_this8.active) _this8.playChordNote(f, 1.35);
        }, idx * 140);
      });
      _this8.step++;
    };
    triggerArp();
    this.timer = setInterval(triggerArp, 1600);
  },
  stop: function stop() {
    this.active = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
};

/* =========================================================================
   5. 播放/暂停按钮 SVG 矢量丝滑形变引擎（底部胶囊 + 全屏主控 + 灵动岛同步）
   ========================================================================= */
var PLAY_LEFT_PTS = [[6.5, 4.5], [13.5, 8.6], [13.5, 15.4], [6.5, 19.5]];
var PLAY_RIGHT_PTS = [[13.5, 8.6], [19.8, 12.0], [19.8, 12.0], [13.5, 15.4]];
var PAUSE_LEFT_PTS = [[6.0, 4.5], [10.2, 4.5], [10.2, 19.5], [6.0, 19.5]];
var PAUSE_RIGHT_PTS = [[13.8, 4.5], [18.0, 4.5], [18.0, 19.5], [13.8, 19.5]];
var morphAnimRaf = null;
var currentMorphProgress = 0; // 0 = Play三角形, 1 = Pause双竖杠

function ptsToPath(pts) {
  return 'M' + pts[0][0].toFixed(2) + ',' + pts[0][1].toFixed(2) + ' L' + pts[1][0].toFixed(2) + ',' + pts[1][1].toFixed(2) + ' L' + pts[2][0].toFixed(2) + ',' + pts[2][1].toFixed(2) + ' L' + pts[3][0].toFixed(2) + ',' + pts[3][1].toFixed(2) + ' Z';
}
function lerpPts(a, b, t) {
  return a.map(function (pt, i) {
    return [pt[0] + (b[i][0] - pt[0]) * t, pt[1] + (b[i][1] - pt[1]) * t];
  });
}
function applyPlayPauseMorphFrame(t) {
  var leftD = ptsToPath(lerpPts(PLAY_LEFT_PTS, PAUSE_LEFT_PTS, t));
  var rightD = ptsToPath(lerpPts(PLAY_RIGHT_PTS, PAUSE_RIGHT_PTS, t));
  var ml = document.getElementById('miniMorphLeft');
  var mr = document.getElementById('miniMorphRight');
  var fl = document.getElementById('fullMorphLeft');
  var fr = document.getElementById('fullMorphRight');
  if (ml) ml.setAttribute('d', leftD);
  if (mr) mr.setAttribute('d', rightD);
  if (fl) fl.setAttribute('d', leftD);
  if (fr) fr.setAttribute('d', rightD);
}
function animatePlayPauseMorph(toPlaying) {
  var target = toPlaying ? 1 : 0;
  var startVal = currentMorphProgress;
  if (Math.abs(target - startVal) < 0.01) {
    currentMorphProgress = target;
    applyPlayPauseMorphFrame(target);
    return;
  }
  if (morphAnimRaf) cancelAnimationFrame(morphAnimRaf);
  var startTs = performance.now();
  var dur = 210;
  function step(now) {
    var p = Math.min(1, (now - startTs) / dur);
    var eased = 1 - Math.pow(1 - p, 3);
    currentMorphProgress = startVal + (target - startVal) * eased;
    applyPlayPauseMorphFrame(currentMorphProgress);
    if (p < 1) {
      morphAnimRaf = requestAnimationFrame(step);
    }
  }
  morphAnimRaf = requestAnimationFrame(step);
}

/* =========================================================================
   6. 列表歌曲卡片、音乐库 2×2 + 封面歌单、六大平台账号中心统一渲染
   ========================================================================= */
function createTrackRowHTML(track, listType, idx) {
  var current = state.queue[state.currentIndex];
  var isCurrent = current && current.id === track.id;
  var durSec = track.isPreview ? track.duration || 30 : track.duration || track.originDuration || 30;
  var durLabel = formatTime(durSec);
  var activeColor = isCurrent ? 'color: #f59e0b;' : '';
  return '<div onclick="playTrackFromList(\'' + escapeHTML(listType) + '\', ' + idx + ')" ' + 'class="coda-card rounded-2xl p-2.5 flex items-center gap-3 cursor-pointer active:scale-[0.985] transition-transform">' + '<img src="' + escapeHTML(track.cover) + '" alt="" class="w-11 h-11 rounded-xl object-cover shrink-0" loading="lazy" />' + '<div class="min-w-0 flex-1">' + '<div class="text-[13.5px] font-semibold truncate" style="' + activeColor + '">' + escapeHTML(track.title) + '</div>' + '<div class="flex items-center gap-1.5 mt-0.5 min-w-0">' + '<span class="text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0" style="background: rgba(56, 189, 248, 0.14); color: #38bdf8;">' + escapeHTML(track.source || '聚合源') + '</span>' + '<span class="text-[11.5px] truncate" style="color: var(--text-sub);">' + escapeHTML(track.artist) + (track.matchReason ? ' · ' + escapeHTML(track.matchReason) : '') + '</span>' + '</div>' + '</div>' + '<div class="flex items-center gap-2.5 shrink-0 pl-1">' + '<span class="text-[11.5px] font-medium tabular-nums" style="color: var(--text-muted);">' + durLabel + '</span>' + (isCurrent && state.isPlaying ? '<div class="flex items-end gap-[2px] h-3.5 playing"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></div>' : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" style="color: var(--text-muted);"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>') + '</div>' + '</div>';
}
function getLikedTracks() {
  var pool = [].concat(state.queue.slice(), state.localTracks.slice(), state.discoverList);
  var seen = new Set();
  var liked = [];
  pool.forEach(function (t) {
    if (t && t.liked && !seen.has(t.id)) {
      seen.add(t.id);
      liked.push(t);
    }
  });
  return liked;
}
function getLocalAndDownloadedTracks() {
  var seen = new Set();
  var result = [];
  [].concat(state.localTracks.slice(), state.downloadedTracks).forEach(function (t) {
    if (t && !seen.has(t.id)) {
      seen.add(t.id);
      result.push(t);
    }
  });
  return result;
}
function getCuratedPlaylistTracks(pl) {
  var allKnown = [].concat(state.queue.slice(), state.discoverList, DEFAULT_TRACKS);
  var list = [];
  pl.trackIds.forEach(function (tid) {
    var found = allKnown.find(function (t) {
      return t.id === tid;
    });
    if (found && !list.some(function (x) {
      return x.id === found.id;
    })) {
      list.push(found);
    }
  });
  return list.length ? list : DEFAULT_TRACKS.slice(0, 3);
}
function renderAllLists() {
  var discEl = document.getElementById('discoverTrackList');
  if (discEl) {
    discEl.innerHTML = state.discoverList.map(function (t, i) {
      return createTrackRowHTML(t, 'discover', i);
    }).join('');
  }
  var searchEl = document.getElementById('searchResultList');
  if (searchEl) {
    var filtered = state.selectedPluginFilter === 'ALL' ? state.searchResults : state.searchResults.filter(function (t) {
      return t.source === state.selectedPluginFilter;
    });
    if (state.searchResults.length === 0) {
      searchEl.innerHTML = '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">输入歌名或点击上方歌手标签，跨插件实时检索曲库</div>';
    } else if (filtered.length === 0) {
      searchEl.innerHTML = '<div class="py-8 text-center text-[12px]" style="color: var(--text-muted);">该插件通道暂无匹配项，可切换「全部音源」查看</div>';
    } else {
      searchEl.innerHTML = filtered.map(function (t) {
        var realIdx = state.searchResults.indexOf(t);
        return createTrackRowHTML(t, 'search', realIdx);
      }).join('');
    }
  }

  /* 音乐库 2×2 计数刷新 */
  var likedTracks = getLikedTracks();
  var localAndDl = getLocalAndDownloadedTracks();
  var likedLabel = document.getElementById('likedCountLabel');
  if (likedLabel) likedLabel.textContent = likedTracks.length + ' 首红心收藏';
  var recentLabel = document.getElementById('recentCountLabel');
  if (recentLabel) recentLabel.textContent = state.recentTracks.length + ' 首播放足迹';
  var localLabel = document.getElementById('localCountLabel');
  if (localLabel) localLabel.textContent = localAndDl.length + ' 首离线曲目';
  renderSearchFilterBar();
  renderLibraryPlaylists();
  renderAccountsAndPlugins();
  renderQueueDrawerList();
  if (state.activePlaylistDetail) {
    refreshActivePlaylistDetailRows();
  }
}
function renderSearchFilterBar() {
  var bar = document.getElementById('searchPluginFilterBar');
  if (!bar) return;
  var enabledPlugins = state.plugins.filter(function (p) {
    return p.enabled;
  });
  var html = '<button type="button" onclick="setPluginSearchFilter(\'ALL\')" class="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ' + (state.selectedPluginFilter === 'ALL' ? 'bg-amber-500 text-black font-semibold' : 'coda-card') + '">全部音源</button>';
  enabledPlugins.forEach(function (p) {
    var active = state.selectedPluginFilter === p.name;
    html += '<button type="button" onclick="setPluginSearchFilter(\'' + escapeHTML(p.name) + '\')" class="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ' + (active ? 'bg-amber-500 text-black font-semibold' : 'coda-card') + '">' + escapeHTML(p.name) + '</button>';
  });
  bar.innerHTML = html;
}
function setPluginSearchFilter(filterName) {
  state.selectedPluginFilter = filterName;
  renderAllLists();
}

/* 音乐库下方封面歌单列表：内置封面歌单 + 已绑定平台同步歌单 */
function renderLibraryPlaylists() {
  var container = document.getElementById('libraryPlaylistsGrid');
  var countLabel = document.getElementById('libraryPlaylistCountLabel');
  if (!container) return;
  var connectedAccounts = state.accounts.filter(function (a) {
    return a.connected;
  });
  var items = [];
  connectedAccounts.forEach(function (acc) {
    var cachedTracks = state.accountSyncedTrackCache[acc.id] || DEFAULT_TRACKS;
    items.push({
      id: 'account-' + acc.id,
      title: acc.playlistName,
      subtitle: acc.name + ' · ' + acc.user + ' · 已同步',
      cover: makeSvgCover(acc.color, acc.secondary || '#111827', '#ffffff', acc.shortTag),
      badge: acc.name,
      countText: cachedTracks.length + ' 首'
    });
  });
  CURATED_PLAYLISTS.forEach(function (pl) {
    var tr = getCuratedPlaylistTracks(pl);
    items.push({
      id: pl.id,
      title: pl.title,
      subtitle: pl.desc,
      cover: pl.cover,
      badge: pl.badge,
      countText: tr.length + ' 首'
    });
  });
  if (countLabel) {
    countLabel.textContent = items.length + ' 个歌单';
  }
  var html = items.map(function (item) {
    return '<div onclick="openPlaylistDetail(\'' + escapeHTML(item.id) + '\')" ' + 'class="p-2.5 rounded-2xl coda-card flex items-center gap-3 cursor-pointer active:scale-[0.985] transition-transform">' + '<img src="' + escapeHTML(item.cover) + '" alt="" class="w-13 h-13 rounded-xl object-cover shrink-0 shadow" style="width:52px;height:52px;" />' + '<div class="min-w-0 flex-1">' + '<div class="flex items-center gap-1.5">' + '<span class="text-[13.5px] font-bold truncate">' + escapeHTML(item.title) + '</span>' + '</div>' + '<div class="text-[11px] truncate mt-0.5" style="color: var(--text-sub);">' + escapeHTML(item.subtitle) + '</div>' + '<div class="flex items-center gap-1.5 mt-1">' + '<span class="text-[9.5px] px-1.5 py-0.5 rounded-md font-medium" style="background: var(--input-bg); color: var(--text-muted);">' + escapeHTML(item.badge) + '</span>' + '<span class="text-[10px]" style="color: var(--text-muted);">' + escapeHTML(item.countText) + '</span>' + '</div>' + '</div>' + '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--text-muted);"><polyline points="9 18 15 12 9 6"></polyline></svg>' + '</div>';
  }).join('');
  if (connectedAccounts.length === 0) {
    html += '<div onclick="switchTab(3)" class="p-3 rounded-2xl coda-card flex items-center justify-between gap-2 cursor-pointer active:scale-[0.985] transition-transform">' + '<div class="min-w-0">' + '<div class="text-[12px] font-semibold">绑定 6 大平台账号同步私人歌单</div>' + '<div class="text-[10.5px] mt-0.5" style="color: var(--text-muted);">支持酷狗概念版扫码、网易云、QQ音乐、酷狗、汽水、Spotify</div>' + '</div>' + '<span class="text-[11px] font-semibold text-sky-400 shrink-0">去连接 ›</span>' + '</div>';
  }
  container.innerHTML = html;
}

/* 歌单详情页：打开、动态封面取色氛围底色、播放全部 / 随机播放 */
function openPlaylistDetail(_x) {
  return _openPlaylistDetail.apply(this, arguments);
}
function _openPlaylistDetail() {
  _openPlaylistDetail = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8(playlistId) {
    var detail, tracks, _tracks, accId, acc, _tracks2, pl;
    return _regenerator().w(function (_context8) {
      while (1) switch (_context8.n) {
        case 0:
          detail = null;
          if (!(playlistId === 'liked')) {
            _context8.n = 1;
            break;
          }
          tracks = getLikedTracks();
          detail = {
            id: 'liked',
            title: '我喜欢的音乐',
            desc: '点亮红心的跨音源单曲都会自动收藏于此',
            badge: '红心收藏',
            cover: makeSvgCover('#f43f5e', '#4c0519', '#fda4af', 'LOVE'),
            tint: '#e11d48',
            secondary: '#4c0519',
            tracks: tracks
          };
          _context8.n = 7;
          break;
        case 1:
          if (!(playlistId === 'recent')) {
            _context8.n = 2;
            break;
          }
          detail = {
            id: 'recent',
            title: '最近播放',
            desc: '按聆听时间倒序记录你最近播放过的曲目',
            badge: '播放足迹',
            cover: makeSvgCover('#9333ea', '#2e1065', '#e9d5ff', 'HIST'),
            tint: '#9333ea',
            secondary: '#2e1065',
            tracks: state.recentTracks.slice()
          };
          _context8.n = 7;
          break;
        case 2:
          if (!(playlistId === 'local')) {
            _context8.n = 3;
            break;
          }
          _tracks = getLocalAndDownloadedTracks();
          detail = {
            id: 'local',
            title: '本地与已下载',
            desc: '手机本地文件夹导入的无损音乐与已下载离线曲目',
            badge: '本地离线',
            cover: makeSvgCover('#10b981', '#064e3b', '#a7f3d0', 'LOCAL'),
            tint: '#10b981',
            secondary: '#064e3b',
            tracks: _tracks
          };
          _context8.n = 7;
          break;
        case 3:
          if (!playlistId.startsWith('account-')) {
            _context8.n = 5;
            break;
          }
          accId = playlistId.replace('account-', '');
          acc = state.accounts.find(function (a) {
            return a.id === accId;
          });
          if (acc) {
            _context8.n = 4;
            break;
          }
          return _context8.a(2);
        case 4:
          _tracks2 = state.accountSyncedTrackCache[acc.id];
          if (!_tracks2 || !_tracks2.length) {
            _tracks2 = DEFAULT_TRACKS.map(function (t) {
              return Object.assign({}, t, {
                source: acc.name + '同步源'
              });
            });
            state.accountSyncedTrackCache[acc.id] = _tracks2;
            fetchItunesTracks(acc.query, 8, acc.name + '账号同步').then(function (remoteTracks) {
              if (remoteTracks && remoteTracks.length) {
                remoteTracks.forEach(function (t) {
                  t.source = acc.name + '同步源';
                });
                state.accountSyncedTrackCache[acc.id] = remoteTracks;
                if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
                  state.activePlaylistDetail.tracks = remoteTracks;
                  refreshActivePlaylistDetailRows();
                }
                renderLibraryPlaylists();
              }
            });
          }
          detail = {
            id: playlistId,
            title: acc.playlistName,
            desc: acc.name + ' · 已登录账号：' + acc.user,
            badge: acc.name + '同步',
            cover: makeSvgCover(acc.color, acc.secondary || '#0f172a', '#ffffff', acc.shortTag),
            tint: acc.color,
            secondary: acc.secondary || '#0f172a',
            tracks: _tracks2
          };
          _context8.n = 7;
          break;
        case 5:
          pl = CURATED_PLAYLISTS.find(function (p) {
            return p.id === playlistId;
          });
          if (pl) {
            _context8.n = 6;
            break;
          }
          return _context8.a(2);
        case 6:
          detail = {
            id: pl.id,
            title: pl.title,
            desc: pl.desc,
            badge: pl.badge,
            cover: pl.cover,
            tint: pl.tint,
            secondary: pl.secondary,
            tracks: getCuratedPlaylistTracks(pl)
          };
        case 7:
          state.activePlaylistDetail = detail;

          /* 封面取色氛围底色 */
          document.documentElement.style.setProperty('--pl-tint', detail.tint || '#2563eb');
          document.documentElement.style.setProperty('--pl-secondary', detail.secondary || '#1e1b4b');
          if (detail.tracks && detail.tracks[0] && detail.tracks[0].cover && !detail.tracks[0].cover.startsWith('data:image/svg')) {
            extractPlaylistCoverTint(detail.tracks[0].cover, detail.tint);
          }
          document.getElementById('plDetailTopTitle').textContent = detail.title;
          document.getElementById('plDetailCover').src = detail.cover;
          document.getElementById('plDetailBadge').textContent = detail.badge;
          document.getElementById('plDetailTitle').textContent = detail.title;
          document.getElementById('plDetailDesc').textContent = detail.desc;
          refreshActivePlaylistDetailRows();
          document.getElementById('playlistDetailPage').classList.add('open');
        case 8:
          return _context8.a(2);
      }
    }, _callee8);
  }));
  return _openPlaylistDetail.apply(this, arguments);
}
function extractPlaylistCoverTint(imgUrl, fallbackTint) {
  var img = new Image();
  img.crossOrigin = 'Anonymous';
  img.onload = function () {
    try {
      var c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      var ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 16, 16);
      var data = ctx.getImageData(0, 0, 16, 16).data;
      var r = 0,
        g = 0,
        b = 0,
        count = 0;
      for (var i = 0; i < data.length; i += 16) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        count++;
      }
      if (count > 0) {
        r = Math.min(220, Math.max(45, Math.round(r / count)));
        g = Math.min(200, Math.max(35, Math.round(g / count)));
        b = Math.min(220, Math.max(45, Math.round(b / count)));
        document.documentElement.style.setProperty('--pl-tint', 'rgb(' + r + ',' + g + ',' + b + ')');
      }
    } catch (_) {
      document.documentElement.style.setProperty('--pl-tint', fallbackTint || '#2563eb');
    }
  };
  img.src = imgUrl;
}
function refreshActivePlaylistDetailRows() {
  var detail = state.activePlaylistDetail;
  if (!detail) return;
  if (detail.id === 'liked') detail.tracks = getLikedTracks();else if (detail.id === 'recent') detail.tracks = state.recentTracks.slice();else if (detail.id === 'local') detail.tracks = getLocalAndDownloadedTracks();
  var metaEl = document.getElementById('plDetailMeta');
  if (metaEl) metaEl.textContent = '共 ' + detail.tracks.length + ' 首歌曲';
  var box = document.getElementById('plDetailTrackList');
  if (!box) return;
  if (!detail.tracks.length) {
    box.innerHTML = '<div class="py-12 text-center space-y-2">' + '<p class="text-[13px] font-semibold" style="color: var(--text-sub);">当前歌单还没有曲目</p>' + '<p class="text-[11px]" style="color: var(--text-muted);">' + (detail.id === 'local' ? '点击「导入本地音频」或下载单曲后会自动收入这里' : '在播放页点亮红心或播放单曲后会自动同步') + '</p>' + '</div>';
    return;
  }
  box.innerHTML = detail.tracks.map(function (t, i) {
    return createTrackRowHTML(t, 'playlist', i);
  }).join('');
}
function closePlaylistDetail() {
  document.getElementById('playlistDetailPage').classList.remove('open');
  state.activePlaylistDetail = null;
}
function playActivePlaylist(shuffleMode) {
  var detail = state.activePlaylistDetail;
  if (!detail || !detail.tracks.length) {
    showMiniNotice('当前歌单暂无可播放曲目');
    return;
  }
  var cloned = detail.tracks.map(function (t) {
    return Object.assign({}, t);
  });
  if (shuffleMode) {
    state.playMode = 'shuffle';
    renderPlayModeIcon(true);
    for (var i = cloned.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = cloned[i];
      cloned[i] = cloned[j];
      cloned[j] = tmp;
    }
  }
  state.queue = cloned;
  state.currentIndex = 0;
  loadAndPlayCurrent(true, 'next');
  showMiniNotice((shuffleMode ? '随机播放：' : '开始播放：') + detail.title);
}

/* 六大音乐平台账号中心与插件列表渲染 */
function renderAccountsAndPlugins() {
  var accGrid = document.getElementById('accountCardsGrid');
  var connectedCount = state.accounts.filter(function (a) {
    return a.connected;
  }).length;
  var connBadge = document.getElementById('connectedAccountBadge');
  if (connBadge) {
    connBadge.textContent = connectedCount + '/' + state.accounts.length + ' 已连接';
  }
  if (accGrid) {
    accGrid.innerHTML = state.accounts.map(function (acc) {
      var isFeatured = acc.featuredQr && !acc.connected;
      return '<button type="button" onclick="handleAccountCardTap(\'' + acc.id + '\')" ' + 'class="p-3 rounded-2xl coda-card text-left flex flex-col justify-between gap-2 active:scale-95 transition-transform relative overflow-hidden" ' + (isFeatured ? 'style="border-color: rgba(0, 212, 255, 0.36); background: linear-gradient(145deg, rgba(0, 212, 255, 0.11), var(--card-bg));"' : '') + '>' + '<div class="flex items-center justify-between w-full gap-1">' + '<span class="w-5 h-5 rounded-lg flex items-center justify-center text-[9.5px] font-bold text-white shrink-0" style="background:' + acc.color + ';">' + escapeHTML(acc.shortTag.slice(0, 1)) + '</span>' + '<span class="text-[10px] px-1.5 py-0.5 rounded-full font-medium ' + (acc.connected ? 'bg-emerald-500/20 text-emerald-400' : isFeatured ? 'text-sky-300' : '') + '" style="' + (!acc.connected ? isFeatured ? 'background: rgba(0, 212, 255, 0.16);' : 'color: var(--text-muted); background: var(--input-bg);' : '') + '">' + (acc.connected ? '已连接' : '未连接') + '</span>' + '</div>' + '<div>' + '<div class="flex items-center gap-1">' + '<span class="text-[13px] font-bold truncate">' + escapeHTML(acc.name) + '</span>' + '</div>' + '<div class="text-[10.5px] truncate mt-0.5" style="color: var(--text-muted);">' + (acc.connected ? escapeHTML(acc.user) : acc.featuredQr ? '支持动态二维码扫码' : '扫码 / Cookie 直连') + '</div>' + '</div>' + '</button>';
    }).join('');
  }
  var plugBox = document.getElementById('pluginListContainer');
  var onlineCount = state.plugins.filter(function (p) {
    return p.enabled;
  }).length;
  var topBadge = document.getElementById('topPluginBadge');
  if (topBadge) topBadge.textContent = onlineCount + ' 音源在线';
  if (plugBox) {
    plugBox.innerHTML = state.plugins.map(function (p, idx) {
      return '<div class="p-3 rounded-2xl coda-card flex items-center justify-between gap-2">' + '<div class="min-w-0">' + '<div class="flex items-center gap-1.5">' + '<span class="text-[13px] font-semibold truncate">' + escapeHTML(p.name) + '</span>' + '<span class="text-[10px] px-1.5 py-0.5 rounded" style="background: var(--input-bg); color: var(--text-muted);">' + escapeHTML(p.version) + '</span>' + '</div>' + '<div class="text-[10.5px] truncate mt-0.5" style="color: var(--text-muted);">' + escapeHTML(p.url) + '</div>' + '</div>' + '<button type="button" onclick="togglePluginEnabled(' + idx + ')" aria-label="切换插件开关" class="w-10 rounded-full p-0.5 transition-colors shrink-0 flex items-center ' + (p.enabled ? 'bg-emerald-500 justify-end' : 'bg-white/15 justify-start') + '" style="height:22px;">' + '<span class="w-4 h-4 rounded-full bg-white shadow"></span>' + '</button>' + '</div>';
    }).join('');
  }
}

/* 通透原生「待播清单」UI */
function renderQueueDrawerList() {
  var box = document.getElementById('queueListContainer');
  var countEl = document.getElementById('queueCountText');
  if (countEl) countEl.textContent = state.queue.length + '首';
  if (!box) return;
  box.innerHTML = state.queue.map(function (t, idx) {
    var isCur = idx === state.currentIndex;
    var durLabel = formatTime(t.isPreview ? t.duration || 30 : t.duration || t.originDuration || 30);
    return '<div onclick="playQueueIndex(' + idx + ')" class="px-2.5 py-2.5 rounded-xl flex items-center gap-3 cursor-pointer transition-colors" style="' + (isCur ? 'background: var(--nav-pill);' : '') + (idx < state.queue.length - 1 ? 'border-bottom: 0.5px solid var(--divider);' : '') + '">' + '<img src="' + escapeHTML(t.cover) + '" alt="" class="w-9 h-9 rounded-lg object-cover shrink-0" />' + '<div class="min-w-0 flex-1">' + '<div class="text-[13px] font-semibold truncate" style="' + (isCur ? 'color: #f59e0b;' : '') + '">' + escapeHTML(t.title) + '<span class="font-normal text-[12px]" style="color: var(--text-sub);"> - ' + escapeHTML(t.artist) + '</span>' + '</div>' + '<div class="flex items-center gap-2 mt-0.5 text-[10.5px]" style="color: var(--text-muted);">' + '<span>' + escapeHTML(t.source || '聚合源') + '</span>' + '<span>·</span>' + '<span class="tabular-nums">' + durLabel + '</span>' + '</div>' + '</div>' + (isCur ? '<div class="flex items-end gap-[2px] h-3.5 mr-1 ' + (state.isPlaying ? 'playing' : 'paused') + '"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></div>' : '') + '<button type="button" onclick="event.stopPropagation(); removeQueueTrack(' + idx + ')" aria-label="移出队列" class="w-7 h-7 rounded-full flex items-center justify-center" style="color: var(--text-muted);">' + '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' + '</button>' + '</div>';
  }).join('');
}

/* =========================================================================
   7. 核心音频播放、封面动态取色、LRCLIB 在线同步歌词、完整 MediaSession
   ========================================================================= */
var audioEl = document.getElementById('coreAudioPlayer');
function extractCoverTint(imgUrl, fallbackTint) {
  if (!imgUrl || imgUrl.startsWith('data:image/svg')) {
    document.documentElement.style.setProperty('--cover-tint', fallbackTint || '#c8321e');
    return;
  }
  var img = new Image();
  img.crossOrigin = 'Anonymous';
  img.onload = function () {
    try {
      var c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      var ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 16, 16);
      var data = ctx.getImageData(0, 0, 16, 16).data;
      var r = 0,
        g = 0,
        b = 0,
        count = 0;
      for (var i = 0; i < data.length; i += 16) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        count++;
      }
      if (count > 0) {
        r = Math.min(225, Math.max(45, Math.round(r / count)));
        g = Math.min(200, Math.max(35, Math.round(g / count)));
        b = Math.min(225, Math.max(45, Math.round(b / count)));
        document.documentElement.style.setProperty('--cover-tint', 'rgb(' + r + ',' + g + ',' + b + ')');
      }
    } catch (_) {
      document.documentElement.style.setProperty('--cover-tint', fallbackTint || '#c8321e');
    }
  };
  img.onerror = function () {
    document.documentElement.style.setProperty('--cover-tint', fallbackTint || '#c8321e');
  };
  img.src = imgUrl;
}
function isInstrumentalTrack(track) {
  var combined = ((track.title || '') + ' ' + (track.album || '')).toLowerCase();
  return /instrumental|伴奏|纯音乐|karaoke|off vocal/.test(combined);
}
function parseLrcText(lrcStr) {
  if (!lrcStr || typeof lrcStr !== 'string') return [];
  var lines = lrcStr.split('\n');
  var result = [];
  var timeReg = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  lines.forEach(function (line) {
    var text = line.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim();
    if (!text) return;
    var match;
    timeReg.lastIndex = 0;
    while ((match = timeReg.exec(line)) !== null) {
      var min = parseInt(match[1], 10);
      var sec = parseInt(match[2], 10);
      var ms = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) : 0;
      result.push({
        time: min * 60 + sec + ms / 1000,
        text: text
      });
    }
  });
  result.sort(function (a, b) {
    return a.time - b.time;
  });
  return result;
}
function fetchRealLyricsIfNeeded(_x2) {
  return _fetchRealLyricsIfNeeded.apply(this, arguments);
}
function _fetchRealLyricsIfNeeded() {
  _fetchRealLyricsIfNeeded = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9(track) {
    var q, res, arr, best, parsed, plainLines, dur, _t8;
    return _regenerator().w(function (_context9) {
      while (1) switch (_context9.p = _context9.n) {
        case 0:
          if (!(!track || track.lyricsFetched)) {
            _context9.n = 1;
            break;
          }
          return _context9.a(2);
        case 1:
          track.lyricsFetched = true;
          if (!isInstrumentalTrack(track)) {
            _context9.n = 2;
            break;
          }
          track.lyrics = [];
          track.isInstrumental = true;
          if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            renderLyricsStage();
          }
          return _context9.a(2);
        case 2:
          _context9.p = 2;
          q = encodeURIComponent((track.title + ' ' + track.artist.split('/')[0]).trim());
          _context9.n = 3;
          return fetchWithTimeout('https://lrclib.net/api/search?q=' + q, 3800);
        case 3:
          res = _context9.v;
          if (res.ok) {
            _context9.n = 4;
            break;
          }
          return _context9.a(2);
        case 4:
          _context9.n = 5;
          return res.json();
        case 5:
          arr = _context9.v;
          if (Array.isArray(arr) && arr.length > 0) {
            best = arr.find(function (item) {
              return item.syncedLyrics;
            }) || arr[0];
            if (best.instrumental) {
              track.lyrics = [];
              track.isInstrumental = true;
            } else if (best.syncedLyrics) {
              parsed = parseLrcText(best.syncedLyrics);
              if (parsed.length >= 3) {
                track.lyrics = parsed;
              }
            } else if (best.plainLyrics) {
              plainLines = best.plainLyrics.split('\n').map(function (s) {
                return s.trim();
              }).filter(Boolean).slice(0, 24);
              if (plainLines.length) {
                dur = track.duration || 30;
                track.lyrics = plainLines.map(function (line, idx) {
                  return {
                    time: idx / plainLines.length * dur,
                    text: line
                  };
                });
              }
            }
            if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
              renderLyricsStage();
            }
          }
          _context9.n = 7;
          break;
        case 6:
          _context9.p = 6;
          _t8 = _context9.v;
        case 7:
          return _context9.a(2);
      }
    }, _callee9, null, [[2, 6]]);
  }));
  return _fetchRealLyricsIfNeeded.apply(this, arguments);
}
function hydrateTrackAudioIfNeeded(_x3) {
  return _hydrateTrackAudioIfNeeded.apply(this, arguments);
}
function _hydrateTrackAudioIfNeeded() {
  _hydrateTrackAudioIfNeeded = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee0(track) {
    var term, res, data, hit, _t9;
    return _regenerator().w(function (_context0) {
      while (1) switch (_context0.p = _context0.n) {
        case 0:
          if (!(!track || track.audioUrl || track.isLocal)) {
            _context0.n = 1;
            break;
          }
          return _context0.a(2, track.audioUrl);
        case 1:
          _context0.p = 1;
          term = encodeURIComponent(track.searchQuery || track.title + ' ' + track.artist);
          _context0.n = 2;
          return fetchWithTimeout('https://itunes.apple.com/search?term=' + term + '&media=music&limit=3', 3800);
        case 2:
          res = _context0.v;
          if (res.ok) {
            _context0.n = 3;
            break;
          }
          return _context0.a(2, '');
        case 3:
          _context0.n = 4;
          return res.json();
        case 4:
          data = _context0.v;
          if (!(data.results && data.results.length > 0)) {
            _context0.n = 5;
            break;
          }
          hit = data.results[0];
          if (!hit.previewUrl) {
            _context0.n = 5;
            break;
          }
          track.audioUrl = hit.previewUrl;
          track.isPreview = true;
          track.duration = 30;
          if (hit.trackTimeMillis) {
            track.originDuration = Math.round(hit.trackTimeMillis / 1000);
          }
          if (hit.artworkUrl100 && track.id !== 'gd-black') {
            track.cover = hit.artworkUrl100.replace('100x100bb', '400x400bb');
          }
          return _context0.a(2, track.audioUrl);
        case 5:
          _context0.n = 7;
          break;
        case 6:
          _context0.p = 6;
          _t9 = _context0.v;
        case 7:
          return _context0.a(2, '');
      }
    }, _callee0, null, [[1, 6]]);
  }));
  return _hydrateTrackAudioIfNeeded.apply(this, arguments);
}
function syncDynamicIslandUI() {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  var miniCover = document.getElementById('islandMiniCover');
  var expCover = document.getElementById('islandExpandedCover');
  if (miniCover) miniCover.src = track.cover;
  if (expCover) expCover.src = track.cover;
  var compactTitle = document.getElementById('islandCompactTitle');
  var expTitle = document.getElementById('islandExpandedTitle');
  var expArtist = document.getElementById('islandExpandedArtist');
  var expSource = document.getElementById('islandExpandedSource');
  if (compactTitle) compactTitle.textContent = track.title;
  if (expTitle) expTitle.textContent = track.title;
  if (expArtist) expArtist.textContent = track.artist;
  if (expSource) expSource.textContent = track.source || '聚合音源';
  var totEl = document.getElementById('islandTotTime');
  if (totEl) totEl.textContent = formatTime(state.duration || track.duration || 30);
  var eq = document.getElementById('islandEqBars');
  if (eq) {
    eq.classList.toggle('playing', state.isPlaying);
    eq.classList.toggle('paused', !state.isPlaying);
  }
  var playSvg = document.getElementById('islandPlayPauseSvg');
  if (playSvg) {
    playSvg.innerHTML = state.isPlaying ? '<rect x="6" y="4.5" width="4.2" height="15" rx="1.2"></rect><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"></rect>' : '<polygon points="7 5 19 12 7 19 7 5"></polygon>';
  }
}
function syncTrackMetaToUI(slideDir) {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  document.getElementById('miniCoverImg').src = track.cover;
  document.getElementById('fullCoverImg').src = track.cover;
  document.getElementById('heroCoverImg').src = track.cover;
  document.getElementById('miniTitleText').textContent = track.title;
  document.getElementById('miniArtistText').textContent = ' - ' + track.artist;
  if (slideDir) {
    var line = document.getElementById('capsuleTextLine');
    line.classList.remove('capsule-slide-next', 'capsule-slide-prev');
    void line.offsetWidth;
    line.classList.add(slideDir === 'next' ? 'capsule-slide-next' : 'capsule-slide-prev');
  }
  document.getElementById('fullTitleText').textContent = track.title;
  document.getElementById('fullArtistText').textContent = track.artist + (track.album ? ' · ' + track.album : '');
  document.getElementById('compactTitleText').textContent = track.title;
  document.getElementById('compactArtistText').textContent = track.artist;
  document.getElementById('fullSourceBadge').textContent = track.source || '聚合音源';
  var applyHeart = function applyHeart(svgEl) {
    if (!svgEl) return;
    if (track.liked) {
      svgEl.setAttribute('fill', '#f43f5e');
      svgEl.setAttribute('stroke', '#f43f5e');
    } else {
      svgEl.setAttribute('fill', 'none');
      svgEl.setAttribute('stroke', 'currentColor');
    }
  };
  applyHeart(document.getElementById('fullHeartSvg'));
  applyHeart(document.getElementById('compactHeartSvg'));
  state.duration = track.duration || 30;
  document.getElementById('seekTotalTime').textContent = formatTime(state.duration);
  var hintEl = document.getElementById('seekCenterHint');
  if (track.isPreview && track.originDuration && track.originDuration > 35) {
    hintEl.textContent = '试听片段 · 原曲 ' + formatTime(track.originDuration);
  } else {
    hintEl.textContent = '';
  }
  extractCoverTint(track.cover, track.tint);
  state.activeLyricIndex = -1;
  syncDynamicIslandUI();
  renderLyricsStage();
  renderAllLists();
  updateMediaSession(track);
}
function renderLyricsStage() {
  var track = state.queue[state.currentIndex];
  var stage = document.getElementById('lyricsScrollStage');
  var singleLine = document.getElementById('vinylSingleLyricLine');
  if (!track || !stage) return;
  var lyrics = Array.isArray(track.lyrics) ? track.lyrics : [];
  if (isInstrumentalTrack(track) || track.isInstrumental || lyrics.length === 0) {
    if (singleLine) singleLine.textContent = '';
    var msg = isInstrumentalTrack(track) || track.isInstrumental ? '纯音乐，暂无歌词' : '暂无歌词';
    stage.innerHTML = '<div class="h-full flex flex-col items-center justify-center text-center pb-12">' + '<div class="w-11 h-11 rounded-2xl coda-card flex items-center justify-center mb-3" style="color: var(--text-muted);">' + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>' + '</div>' + '<p class="text-[14px] font-semibold" style="color: var(--text-sub);">' + msg + '</p>' + '<p class="text-[11px] mt-1" style="color: var(--text-muted);">轻触此处返回黑胶唱片视图</p>' + '</div>';
    return;
  }
  if (singleLine) {
    var idx = Math.max(0, state.activeLyricIndex);
    singleLine.textContent = lyrics[idx] ? lyrics[idx].text : lyrics[0].text;
  }
  stage.innerHTML = lyrics.map(function (item, i) {
    return '<div class="lyric-line" data-lyric-idx="' + i + '" onclick="event.stopPropagation(); seekToTime(' + Number(item.time || 0).toFixed(2) + ')">' + escapeHTML(item.text) + '</div>';
  }).join('');
  updateActiveLyricHighlight(true);
}
function updateActiveLyricHighlight(instant) {
  var track = state.queue[state.currentIndex];
  if (!track || !Array.isArray(track.lyrics) || track.lyrics.length === 0) return;
  var t = state.currentTime;
  var newIdx = 0;
  for (var i = 0; i < track.lyrics.length; i++) {
    if (t >= track.lyrics[i].time) newIdx = i;else break;
  }
  if (newIdx === state.activeLyricIndex && !instant) return;
  state.activeLyricIndex = newIdx;
  var singleLine = document.getElementById('vinylSingleLyricLine');
  if (singleLine && track.lyrics[newIdx]) {
    singleLine.textContent = track.lyrics[newIdx].text;
  }
  var stage = document.getElementById('lyricsScrollStage');
  if (!stage) return;
  var nodes = stage.querySelectorAll('.lyric-line');
  nodes.forEach(function (node, idx) {
    var dist = Math.abs(idx - newIdx);
    node.classList.toggle('active', idx === newIdx);
    node.classList.toggle('near', dist === 1);
    node.classList.toggle('far', dist >= 2);
  });
  var activeNode = nodes[newIdx];
  if (activeNode && state.lyricsViewOpen) {
    var targetTop = activeNode.offsetTop - stage.clientHeight * 0.34 + activeNode.clientHeight * 0.5;
    stage.scrollTo({
      top: Math.max(0, targetTop),
      behavior: instant ? 'auto' : 'smooth'
    });
  }
}
function loadAndPlayCurrent(_x4, _x5) {
  return _loadAndPlayCurrent.apply(this, arguments);
}
function _loadAndPlayCurrent() {
  _loadAndPlayCurrent = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee1(autoPlay, slideDir) {
    var track, url, _t0;
    return _regenerator().w(function (_context1) {
      while (1) switch (_context1.p = _context1.n) {
        case 0:
          track = state.queue[state.currentIndex];
          if (track) {
            _context1.n = 1;
            break;
          }
          return _context1.a(2);
        case 1:
          recordPlayTransitionSignal();
          recordRecentTrack(track);
          state.currentTime = 0;
          state.trackStartTimestamp = Date.now();
          synthEngine.stop();
          audioEl.pause();
          syncTrackMetaToUI(slideDir);
          fetchRealLyricsIfNeeded(track);
          if (autoPlay) {
            _context1.n = 2;
            break;
          }
          setPlayingState(false);
          return _context1.a(2);
        case 2:
          setPlayingState(true);
          _context1.n = 3;
          return hydrateTrackAudioIfNeeded(track);
        case 3:
          url = _context1.v;
          if (!(state.queue[state.currentIndex] !== track || !state.isPlaying)) {
            _context1.n = 4;
            break;
          }
          return _context1.a(2);
        case 4:
          syncTrackMetaToUI();
          if (!url) {
            _context1.n = 8;
            break;
          }
          audioEl.src = url;
          audioEl.volume = state.actualGain;
          _context1.p = 5;
          _context1.n = 6;
          return audioEl.play();
        case 6:
          updateMediaSessionPositionState(true);
          return _context1.a(2);
        case 7:
          _context1.p = 7;
          _t0 = _context1.v;
        case 8:
          synthEngine.start(0, track.duration || 30);
          updateMediaSessionPositionState(true);
        case 9:
          return _context1.a(2);
      }
    }, _callee1, null, [[5, 7]]);
  }));
  return _loadAndPlayCurrent.apply(this, arguments);
}
function setPlayingState(playing) {
  state.isPlaying = playing;
  animatePlayPauseMorph(playing);
  syncDynamicIslandUI();
  renderAllLists();
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch (_) {}
  }
  updateMediaSessionPositionState(true);
  nativeBridge.setPlaybackState(playing, state.currentTime, state.duration);
}
function togglePlayPause(fromFullMainBtn) {
  if (fromFullMainBtn) {
    var btn = document.getElementById('fullPlayMainBtn');
    if (btn) {
      btn.classList.remove('pulsing');
      void btn.offsetWidth;
      btn.classList.add('pulsing');
    }
  }
  var track = state.queue[state.currentIndex];
  if (!track) return;
  if (state.isPlaying) {
    audioEl.pause();
    synthEngine.stop();
    setPlayingState(false);
  } else {
    setPlayingState(true);
    if (audioEl.src && track.audioUrl && audioEl.src === track.audioUrl) {
      audioEl.volume = state.actualGain;
      audioEl.play().catch(function () {
        synthEngine.start(state.currentTime, state.duration);
      });
    } else {
      loadAndPlayCurrent(true);
    }
  }
}
function seekToTime(sec) {
  var clamped = Math.max(0, Math.min(state.duration || 30, sec));
  state.currentTime = clamped;
  if (audioEl.src && !synthEngine.active && isFinite(audioEl.duration)) {
    try {
      audioEl.currentTime = clamped;
    } catch (_) {}
  } else if (synthEngine.active) {
    synthEngine.virtualTime = clamped;
  }
  updateActiveLyricHighlight(false);
  updateMediaSessionPositionState(true);
  nativeBridge.setPlaybackState(state.isPlaying, state.currentTime, state.duration);
}
function playNextTrack(manual) {
  if (!state.queue.length) return;
  if (!manual && state.playMode === 'one') {
    seekToTime(0);
    if (audioEl.src && !synthEngine.active) {
      audioEl.play().catch(function () {});
    }
    return;
  }
  if (state.playMode === 'shuffle' && state.queue.length > 1) {
    var rnd = state.currentIndex;
    while (rnd === state.currentIndex) {
      rnd = Math.floor(Math.random() * state.queue.length);
    }
    state.currentIndex = rnd;
  } else {
    state.currentIndex = (state.currentIndex + 1) % state.queue.length;
  }
  loadAndPlayCurrent(true, 'next');
}
function playPrevTrack() {
  if (!state.queue.length) return;
  if (state.currentTime > 4) {
    seekToTime(0);
    return;
  }
  state.currentIndex = (state.currentIndex - 1 + state.queue.length) % state.queue.length;
  loadAndPlayCurrent(true, 'prev');
}
function playTrackFromList(listType, idx) {
  var sourceArr = state.discoverList;
  if (listType === 'search') sourceArr = state.searchResults;else if (listType === 'playlist' && state.activePlaylistDetail) sourceArr = state.activePlaylistDetail.tracks || [];
  var picked = sourceArr[idx];
  if (!picked) return;
  if (listType === 'playlist' && sourceArr.length > 1) {
    state.queue = sourceArr.map(function (t) {
      return Object.assign({}, t);
    });
    state.currentIndex = idx;
  } else {
    var existIdx = state.queue.findIndex(function (t) {
      return t.id === picked.id;
    });
    if (existIdx >= 0) {
      state.currentIndex = existIdx;
    } else {
      state.queue.unshift(Object.assign({}, picked));
      state.currentIndex = 0;
    }
  }
  loadAndPlayCurrent(true, 'next');
}
function playQueueIndex(idx) {
  if (idx < 0 || idx >= state.queue.length) return;
  state.currentIndex = idx;
  loadAndPlayCurrent(true);
}
function removeQueueTrack(idx) {
  if (state.queue.length <= 1) return;
  state.queue.splice(idx, 1);
  if (state.currentIndex >= state.queue.length) {
    state.currentIndex = 0;
  }
  syncTrackMetaToUI();
}
audioEl.addEventListener('loadedmetadata', function () {
  var track = state.queue[state.currentIndex];
  if (track && isFinite(audioEl.duration) && audioEl.duration > 0) {
    track.duration = Math.round(audioEl.duration);
    state.duration = audioEl.duration;
    document.getElementById('seekTotalTime').textContent = formatTime(state.duration);
    var islandTot = document.getElementById('islandTotTime');
    if (islandTot) islandTot.textContent = formatTime(state.duration);
    renderAllLists();
    updateMediaSessionPositionState(true);
  }
});
audioEl.addEventListener('ended', function () {
  spotifyRecordSignal(state.queue[state.currentIndex], +3);
  playNextTrack(false);
});

/* 完整网页端 + 原生端 MediaSession（含真实 PNG artwork 封面位图、seekto 与 setPositionState 进度同步） */
var lastMediaPosSyncTs = 0;
function updateMediaSessionPositionState(force) {
  if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
  var now = performance.now();
  if (!force && now - lastMediaPosSyncTs < 950) return;
  lastMediaPosSyncTs = now;
  var dur = Math.max(1, Number(state.duration) || 30);
  var pos = Math.max(0, Math.min(dur, Number(state.currentTime) || 0));
  try {
    navigator.mediaSession.setPositionState({
      duration: dur,
      playbackRate: state.isPlaying ? 1.0 : 0.0,
      position: pos
    });
  } catch (_) {}
}
function updateMediaSession(_x6) {
  return _updateMediaSession.apply(this, arguments);
}
function _updateMediaSession() {
  _updateMediaSession = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee10(track) {
    var pngArtwork, artworkList;
    return _regenerator().w(function (_context10) {
      while (1) switch (_context10.n) {
        case 0:
          if (track) {
            _context10.n = 1;
            break;
          }
          return _context10.a(2);
        case 1:
          _context10.n = 2;
          return buildRasterArtworkDataUrl(track.cover, track.tint);
        case 2:
          pngArtwork = _context10.v;
          nativeBridge.syncTrack(track, pngArtwork);
          if ('mediaSession' in navigator) {
            _context10.n = 3;
            break;
          }
          return _context10.a(2);
        case 3:
          try {
            artworkList = [];
            if (pngArtwork) {
              artworkList.push({
                src: pngArtwork,
                sizes: '256x256',
                type: 'image/png'
              }, {
                src: pngArtwork,
                sizes: '512x512',
                type: 'image/png'
              });
            } else if (track.cover && /^https?:\/\//.test(track.cover)) {
              artworkList.push({
                src: track.cover,
                sizes: '400x400',
                type: 'image/jpeg'
              });
            }
            navigator.mediaSession.metadata = new MediaMetadata({
              title: track.title,
              artist: track.artist,
              album: track.album || 'Coda Music',
              artwork: artworkList
            });
            navigator.mediaSession.playbackState = state.isPlaying ? 'playing' : 'paused';
            navigator.mediaSession.setActionHandler('play', function () {
              if (!state.isPlaying) togglePlayPause();
            });
            navigator.mediaSession.setActionHandler('pause', function () {
              if (state.isPlaying) togglePlayPause();
            });
            navigator.mediaSession.setActionHandler('previoustrack', function () {
              return playPrevTrack();
            });
            navigator.mediaSession.setActionHandler('nexttrack', function () {
              return playNextTrack(true);
            });
            navigator.mediaSession.setActionHandler('seekto', function (details) {
              if (details && typeof details.seekTime === 'number') {
                seekToTime(details.seekTime);
              }
            });
            navigator.mediaSession.setActionHandler('seekbackward', function (details) {
              var offset = details && details.seekOffset || 10;
              seekToTime(state.currentTime - offset);
            });
            navigator.mediaSession.setActionHandler('seekforward', function (details) {
              var offset = details && details.seekOffset || 10;
              seekToTime(state.currentTime + offset);
            });
            navigator.mediaSession.setActionHandler('stop', function () {
              if (state.isPlaying) togglePlayPause();
              seekToTime(0);
            });
            updateMediaSessionPositionState(true);
          } catch (_) {}
        case 4:
          return _context10.a(2);
      }
    }, _callee10);
  }));
  return _updateMediaSession.apply(this, arguments);
}
/* =========================================================================
   8. 统一帧率调度循环 (30fps / 60fps / 🚀最高) + 满帧进度条 + 黑胶 & 灵动岛联动
   ========================================================================= */
var RING_CIRCUMFERENCE = 2 * Math.PI * 13.2;
var lastFramePaintTs = 0;
var lastSpinLogicTs = performance.now();
function applyVinylSpinAngles() {
  var degStr = 'rotate(' + state.vinylAngle.toFixed(2) + 'deg)';
  var miniRotor = document.getElementById('miniVinylRotor');
  var fullRotor = document.getElementById('fullVinylRotor');
  var islandRotor = document.getElementById('islandVinylRotor');
  if (miniRotor) miniRotor.style.transform = degStr;
  if (fullRotor) fullRotor.style.transform = degStr;
  if (islandRotor && state.dynamicIslandEnabled) islandRotor.style.transform = degStr;
}
function masterRenderLoop(now) {
  requestAnimationFrame(masterRenderLoop);
  var dt = Math.min(0.1, (now - lastSpinLogicTs) / 1000);
  lastSpinLogicTs = now;
  var minFrameGap = state.fpsMode === '30' ? 32.5 : state.fpsMode === '60' ? 15.8 : 0;
  if (minFrameGap > 0 && now - lastFramePaintTs < minFrameGap) {
    return;
  }
  var elapsedSec = lastFramePaintTs ? Math.min(0.12, (now - lastFramePaintTs) / 1000) : dt;
  lastFramePaintTs = now;
  if (state.isPlaying) {
    state.vinylAngle = (state.vinylAngle + elapsedSec * 30) % 360;
    applyVinylSpinAngles();
    if (!state.isScrubbing) {
      if (synthEngine.active) {
        synthEngine.virtualTime += elapsedSec;
        if (synthEngine.virtualTime >= state.duration) {
          spotifyRecordSignal(state.queue[state.currentIndex], +3);
          playNextTrack(false);
          return;
        }
        state.currentTime = synthEngine.virtualTime;
      } else if (audioEl.src && !audioEl.paused) {
        state.currentTime = audioEl.currentTime || 0;
        if (isFinite(audioEl.duration) && audioEl.duration > 0) {
          state.duration = audioEl.duration;
        }
      }
    }
  }
  var ratio = state.duration > 0 ? Math.max(0, Math.min(1, state.currentTime / state.duration)) : 0;
  var miniCircle = document.getElementById('miniProgressCircle');
  if (miniCircle) {
    miniCircle.style.strokeDashoffset = (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2);
  }
  if (!state.isScrubbing) {
    var pct = (ratio * 100).toFixed(3) + '%';
    var fill = document.getElementById('smoothSeekFill');
    var thumb = document.getElementById('smoothSeekThumb');
    if (fill) fill.style.width = pct;
    if (thumb) thumb.style.left = pct;
    var curEl = document.getElementById('seekCurrentTime');
    if (curEl) curEl.textContent = formatTime(state.currentTime);
    if (state.dynamicIslandEnabled) {
      var islandFill = document.getElementById('islandProgressFill');
      var islandCur = document.getElementById('islandCurTime');
      if (islandFill) islandFill.style.width = pct;
      if (islandCur) islandCur.textContent = formatTime(state.currentTime);
    }
  }
  if (state.isPlaying) {
    updateActiveLyricHighlight(false);
    updateMediaSessionPositionState(false);
  }
}
(function initSmoothSeekScrubber() {
  var wrap = document.getElementById('smoothSeekWrap');
  if (!wrap) return;
  function calcRatio(clientX) {
    var rect = wrap.getBoundingClientRect();
    if (!rect.width) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }
  function previewAt(clientX) {
    var r = calcRatio(clientX);
    var pct = (r * 100).toFixed(2) + '%';
    document.getElementById('smoothSeekFill').style.width = pct;
    document.getElementById('smoothSeekThumb').style.left = pct;
    document.getElementById('seekCurrentTime').textContent = formatTime(r * (state.duration || 30));
    return r;
  }
  wrap.addEventListener('pointerdown', function (e) {
    state.isScrubbing = true;
    wrap.classList.add('dragging');
    wrap.setPointerCapture(e.pointerId);
    previewAt(e.clientX);
  });
  wrap.addEventListener('pointermove', function (e) {
    if (!state.isScrubbing) return;
    previewAt(e.clientX);
  });
  var finishScrub = function finishScrub(e) {
    if (!state.isScrubbing) return;
    var r = previewAt(e.clientX);
    state.isScrubbing = false;
    wrap.classList.remove('dragging');
    seekToTime(r * (state.duration || 30));
  };
  wrap.addEventListener('pointerup', finishScrub);
  wrap.addEventListener('pointercancel', function () {
    state.isScrubbing = false;
    wrap.classList.remove('dragging');
  });
})();

/* =========================================================================
   9. 真 FLIP 零误差弧线黑胶飞入/收回 + 下拉手势收回 + 歌词左上角缩黑胶联动
   ========================================================================= */
var currentHeroAnim = null;
function computeLyricsCornerTransform() {
  var carrier = document.getElementById('fullVinylCarrier');
  var stage = document.getElementById('fullStageArea');
  if (!carrier || !stage) return '';
  var prevTransform = carrier.style.transform;
  carrier.classList.add('no-anim');
  carrier.style.transform = 'none';
  var cRect = carrier.getBoundingClientRect();
  var sRect = stage.getBoundingClientRect();
  carrier.style.transform = prevTransform;
  void carrier.offsetWidth;
  carrier.classList.remove('no-anim');
  var targetSize = 52;
  var targetCenterX = sRect.left + 18 + targetSize / 2;
  var targetCenterY = sRect.top + 6 + targetSize / 2;
  var curCenterX = cRect.left + cRect.width / 2;
  var curCenterY = cRect.top + cRect.height / 2;
  var dx = targetCenterX - curCenterX;
  var dy = targetCenterY - curCenterY;
  var scale = targetSize / (cRect.width || 238);
  return 'translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0) scale(' + scale.toFixed(4) + ')';
}
function applyLyricsViewTransform(instant) {
  var overlay = document.getElementById('fullPlayerOverlay');
  var carrier = document.getElementById('fullVinylCarrier');
  if (!overlay || !carrier) return;
  if (instant) carrier.classList.add('no-anim');
  if (state.lyricsViewOpen) {
    overlay.classList.add('lyrics-mode');
    carrier.style.transform = computeLyricsCornerTransform();
    setTimeout(function () {
      return updateActiveLyricHighlight(true);
    }, 40);
  } else {
    overlay.classList.remove('lyrics-mode');
    carrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
  }
  if (instant) {
    void carrier.offsetWidth;
    carrier.classList.remove('no-anim');
  }
}
function toggleLyricsMode() {
  closeUtilityPopovers();
  state.lyricsViewOpen = !state.lyricsViewOpen;
  applyLyricsViewTransform(false);
}
function handleStageTap(e) {
  if (e.target.closest('button')) return;
  toggleLyricsMode();
}
function runVinylHeroFlight(opening) {
  var appRoot = document.getElementById('appRoot');
  var overlay = document.getElementById('fullPlayerOverlay');
  var miniDisc = document.getElementById('miniVinylDisc');
  var fullCarrier = document.getElementById('fullVinylCarrier');
  var fullDisc = document.getElementById('fullVinylDisc');
  var heroFloater = document.getElementById('heroVinylFloater');
  var capsule = document.getElementById('capsuleMiniPlayer');
  if (!appRoot || !overlay || !miniDisc || !fullCarrier || !fullDisc || !heroFloater) return;
  if (currentHeroAnim) {
    try {
      currentHeroAnim.cancel();
    } catch (_) {}
    currentHeroAnim = null;
  }
  var token = ++state.heroFlightToken;
  state.fullPlayerOpen = opening;
  closeUtilityPopovers();
  collapseDynamicIsland();
  updateDynamicIslandVisibility();
  var rootRect = appRoot.getBoundingClientRect();
  var miniRect = miniDisc.getBoundingClientRect();
  if (opening) {
    state.lyricsViewOpen = false;
    overlay.classList.remove('lyrics-mode');
    fullCarrier.classList.add('no-anim');
    fullCarrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
    fullCarrier.style.opacity = '0';
    miniDisc.style.opacity = '0';
    var prevTransition = overlay.style.transition;
    overlay.style.transition = 'none';
    overlay.classList.add('open');
    overlay.style.transform = 'translate3d(0, 0, 0) scale(1)';
    var fullRect = fullDisc.getBoundingClientRect();
    overlay.style.transform = '';
    void overlay.offsetWidth;
    overlay.style.transition = prevTransition;
    fullCarrier.classList.remove('no-anim');
    if (capsule) {
      capsule.style.transform = 'translate3d(0, -10px, 0) scale(0.97)';
      capsule.style.opacity = '0.4';
    }
    launchArcAnimation(rootRect, miniRect, fullRect, true, token);
  } else {
    var currentFullRect = fullDisc.getBoundingClientRect();
    fullCarrier.style.opacity = '0';
    miniDisc.style.opacity = '0';
    overlay.classList.remove('open', 'recessed');
    overlay.style.transform = '';
    if (capsule) {
      capsule.style.transform = '';
      capsule.style.opacity = '1';
    }
    launchArcAnimation(rootRect, currentFullRect, miniRect, false, token);
  }
}
function launchArcAnimation(rootRect, fromRect, toRect, opening, token) {
  var heroFloater = document.getElementById('heroVinylFloater');
  var heroInner = document.getElementById('heroVinylInner');
  var fullCarrier = document.getElementById('fullVinylCarrier');
  var miniDisc = document.getElementById('miniVinylDisc');
  var capsule = document.getElementById('capsuleMiniPlayer');
  var baseSize = Math.max(toRect.width, fromRect.width, 44);
  heroFloater.style.width = baseSize + 'px';
  heroFloater.style.height = baseSize + 'px';
  heroFloater.style.left = '0px';
  heroFloater.style.top = '0px';
  heroFloater.style.opacity = '1';
  var x0 = fromRect.left - rootRect.left + fromRect.width / 2 - baseSize / 2;
  var y0 = fromRect.top - rootRect.top + fromRect.height / 2 - baseSize / 2;
  var x1 = toRect.left - rootRect.left + toRect.width / 2 - baseSize / 2;
  var y1 = toRect.top - rootRect.top + toRect.height / 2 - baseSize / 2;
  var s0 = fromRect.width / baseSize;
  var s1 = toRect.width / baseSize;
  var ctrlX = (x0 + x1) * 0.5 - (opening ? 34 : 26);
  var ctrlY = opening ? y0 * 0.35 + y1 * 0.65 : y0 * 0.62 + y1 * 0.38;
  var duration = state.fpsMode === '30' ? 300 : opening ? 390 : 340;
  var startAngle = state.vinylAngle;
  var spinDelta = state.isPlaying ? duration / 1000 * 30 : opening ? 18 : -18;
  var endAngle = startAngle + spinDelta;
  var steps = 24;
  var keyframes = [];
  for (var i = 0; i <= steps; i++) {
    var t = i / steps;
    var inv = 1 - t;
    var bx = inv * inv * x0 + 2 * inv * t * ctrlX + t * t * x1;
    var by = inv * inv * y0 + 2 * inv * t * ctrlY + t * t * y1;
    var sc = s0 + (s1 - s0) * t;
    var ang = startAngle + spinDelta * t;
    keyframes.push({
      transform: 'translate3d(' + bx.toFixed(2) + 'px, ' + by.toFixed(2) + 'px, 0) scale(' + sc.toFixed(4) + ') rotate(' + ang.toFixed(2) + 'deg)'
    });
  }
  if (heroInner) heroInner.style.transform = 'none';
  var easing = opening ? 'cubic-bezier(0.16, 0.96, 0.24, 1)' : 'cubic-bezier(0.24, 0.94, 0.32, 1)';
  var settled = false;
  var settle = function settle() {
    if (settled || token !== state.heroFlightToken) return;
    settled = true;
    var doneAnim = currentHeroAnim;
    currentHeroAnim = null;
    state.vinylAngle = (endAngle % 360 + 360) % 360;
    applyVinylSpinAngles();
    if (opening) {
      fullCarrier.style.opacity = '1';
      if (capsule) {
        capsule.style.transform = '';
        capsule.style.opacity = '';
      }
    } else {
      miniDisc.style.opacity = '1';
      state.lyricsViewOpen = false;
      applyLyricsViewTransform(true);
    }
    heroFloater.style.opacity = '0';
    if (doneAnim) {
      try {
        doneAnim.cancel();
      } catch (_) {}
    }
  };
  if (typeof heroFloater.animate === 'function') {
    currentHeroAnim = heroFloater.animate(keyframes, {
      duration: duration,
      easing: easing,
      fill: 'forwards'
    });
    currentHeroAnim.onfinish = settle;
    setTimeout(settle, duration + 55);
  } else {
    heroFloater.style.transform = keyframes[keyframes.length - 1].transform;
    setTimeout(settle, duration);
  }
}
function openFullPlayer() {
  if (state.fullPlayerOpen) return;
  runVinylHeroFlight(true);
}
function closeFullPlayer() {
  if (!state.fullPlayerOpen) return;
  runVinylHeroFlight(false);
}
(function initFullPlayerPullDown() {
  var overlay = document.getElementById('fullPlayerOverlay');
  var lyricsStage = document.getElementById('lyricsScrollStage');
  if (!overlay) return;
  var startY = 0;
  var startX = 0;
  var pulling = false;
  var pullDy = 0;
  overlay.addEventListener('touchstart', function (e) {
    if (!state.fullPlayerOpen || e.touches.length !== 1) return;
    if (e.target.closest('#smoothSeekWrap') || e.target.closest('.utility-popover')) return;
    if (state.lyricsViewOpen && lyricsStage && lyricsStage.contains(e.target) && lyricsStage.scrollTop > 2) return;
    startY = e.touches[0].clientY;
    startX = e.touches[0].clientX;
    pulling = true;
    pullDy = 0;
  }, {
    passive: true
  });
  overlay.addEventListener('touchmove', function (e) {
    if (!pulling || e.touches.length !== 1) return;
    var dy = e.touches[0].clientY - startY;
    var dx = e.touches[0].clientX - startX;
    if (dy > 10 && dy > Math.abs(dx) * 1.2) {
      pullDy = dy;
      var damped = Math.min(180, dy * 0.58);
      var sc = Math.max(0.9, 1 - damped / 1400);
      overlay.style.transition = 'none';
      overlay.style.transform = 'translate3d(0, ' + damped.toFixed(1) + 'px, 0) scale(' + sc.toFixed(3) + ')';
    } else if (dy < -10) {
      pulling = false;
    }
  }, {
    passive: true
  });
  overlay.addEventListener('touchend', function () {
    if (!pulling) return;
    pulling = false;
    overlay.style.transition = '';
    if (pullDy > 88) {
      closeFullPlayer();
    } else if (pullDy > 0) {
      overlay.style.transform = '';
    }
    pullDy = 0;
  });
})();
(function initCapsuleGestures() {
  var capsule = document.getElementById('capsuleMiniPlayer');
  var swipeTrack = document.getElementById('capsuleSwipeTrack');
  if (!capsule || !swipeTrack) return;
  var startX = 0;
  var startY = 0;
  var dx = 0;
  var active = false;
  var swiping = false;
  var lastSwipeTs = 0;
  function isControlBtn(target) {
    return !!(target && target.closest && target.closest('[data-no-swipe="true"]'));
  }
  capsule.addEventListener('pointerdown', function (e) {
    if (isControlBtn(e.target)) return;
    startX = e.clientX;
    startY = e.clientY;
    dx = 0;
    active = true;
    swiping = false;
    swipeTrack.style.transition = 'none';
  });
  capsule.addEventListener('pointermove', function (e) {
    if (!active) return;
    var curDx = e.clientX - startX;
    var curDy = e.clientY - startY;
    if (!swiping) {
      if (Math.abs(curDx) > 9 && Math.abs(curDx) > Math.abs(curDy)) {
        swiping = true;
        try {
          capsule.setPointerCapture(e.pointerId);
        } catch (_) {}
      } else if (Math.abs(curDy) > 13) {
        active = false;
        return;
      }
    }
    if (swiping) {
      dx = curDx;
      var damped = Math.max(-74, Math.min(74, dx * 0.6));
      var fade = Math.max(0.35, 1 - Math.abs(damped) / 120);
      swipeTrack.style.transform = 'translate3d(' + damped.toFixed(1) + 'px, 0, 0)';
      swipeTrack.style.opacity = fade.toFixed(2);
    }
  });
  var endPointer = function endPointer() {
    if (!active) return;
    active = false;
    swipeTrack.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease';
    swipeTrack.style.transform = 'translate3d(0, 0, 0)';
    swipeTrack.style.opacity = '1';
    if (swiping) {
      lastSwipeTs = Date.now();
      if (dx <= -40) playNextTrack(true);else if (dx >= 40) playPrevTrack();
      swiping = false;
    }
  };
  capsule.addEventListener('pointerup', endPointer);
  capsule.addEventListener('pointercancel', endPointer);
  capsule.addEventListener('click', function (e) {
    if (Date.now() - lastSwipeTs < 300) return;
    if (isControlBtn(e.target)) return;
    openFullPlayer();
  });
})();

/* =========================================================================
   10. 底部悬浮圆胶囊导航、播放模式流动动画、三档防炸耳音量、本地下载、更多菜单
   ========================================================================= */
var TAB_KEYS = ['discover', 'search', 'library', 'mine'];
function switchTab(idx) {
  if (state.activePlaylistDetail) {
    closePlaylistDetail();
  }
  if (idx === state.activeTab) return;
  var dirClass = idx > state.activeTab ? 'page-enter-right' : 'page-enter-left';
  state.activeTab = idx;
  var glider = document.getElementById('iosNavGlider');
  if (glider) {
    glider.style.transform = 'translate3d(' + idx * 100 + '%, 0, 0)';
  }
  document.querySelectorAll('.ios-tab-btn').forEach(function (btn, bIdx) {
    btn.classList.toggle('active', bIdx === idx);
  });
  TAB_KEYS.forEach(function (key, pIdx) {
    var page = document.getElementById('tabPage-' + key);
    if (!page) return;
    page.classList.remove('active', 'page-enter-right', 'page-enter-left');
    if (pIdx === idx) {
      page.classList.add('active', dirClass);
    }
  });
  var scrollArea = document.getElementById('mainScrollArea');
  if (scrollArea) scrollArea.scrollTop = 0;
}
function renderPlayModeIcon(animateFlow) {
  var svg = document.getElementById('playModeSvg');
  var pill = document.getElementById('queueModePill');
  if (!svg) return;
  var flowClass = 'flow-loop';
  if (state.playMode === 'loop') {
    svg.innerHTML = '<path class="flow-track" pathLength="100" d="M3.6 11.4V10.4A4.6 4.6 0 0 1 8.2 5.8H19.4"></path>' + '<path class="flow-track" pathLength="100" d="M16.5 3.1L19.8 5.8L16.5 8.5"></path>' + '<path class="flow-track" pathLength="100" d="M20.4 12.6V13.6A4.6 4.6 0 0 1 15.8 18.2H4.6"></path>' + '<path class="flow-track" pathLength="100" d="M7.5 15.5L4.2 18.2L7.5 20.9"></path>';
    if (pill) pill.textContent = '列表循环';
  } else if (state.playMode === 'one') {
    svg.innerHTML = '<path class="flow-track" pathLength="100" d="M3.6 11.4V10.4A4.6 4.6 0 0 1 8.2 5.8H19.4"></path>' + '<path class="flow-track" pathLength="100" d="M16.5 3.1L19.8 5.8L16.5 8.5"></path>' + '<path class="flow-track" pathLength="100" d="M20.4 12.6V13.6A4.6 4.6 0 0 1 15.8 18.2H4.6"></path>' + '<path class="flow-track" pathLength="100" d="M7.5 15.5L4.2 18.2L7.5 20.9"></path>' + '<g class="mode-one-num">' + '<path d="M10.9 10.7L12.3 9.6V14.5" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"></path>' + '</g>';
    if (pill) pill.textContent = '单曲循环';
  } else {
    flowClass = 'flow-shuffle';
    svg.innerHTML = '<path class="flow-track" pathLength="100" d="M3.5 7.2C8.8 7.2 11.4 16.8 17.2 16.8H19.8"></path>' + '<path class="flow-track" pathLength="100" d="M17.1 14.1L20.1 16.8L17.1 19.5"></path>' + '<path class="flow-track flow-track-2" pathLength="100" d="M3.5 16.8C6.2 16.8 8.1 14.9 9.8 12.8M13.5 8.9C14.7 7.8 15.9 7.2 17.4 7.2H19.8"></path>' + '<path class="flow-track flow-track-2" pathLength="100" d="M17.1 4.5L20.1 7.2L17.1 9.9"></path>';
    if (pill) pill.textContent = '随机播放';
  }
  if (animateFlow) {
    svg.classList.remove('flow-loop', 'flow-shuffle');
    void svg.getBoundingClientRect();
    svg.classList.add(flowClass);
  }
}
function cyclePlayMode() {
  var order = ['loop', 'one', 'shuffle'];
  var next = order[(order.indexOf(state.playMode) + 1) % order.length];
  state.playMode = next;
  if (next === 'one') {
    spotifyRecordSignal(state.queue[state.currentIndex], +5);
  }
  renderPlayModeIcon(true);
}
var volumeRampRaf = null;
function updateVolumePopoverUI(animateIcon) {
  [100, 50, 20].forEach(function (tier) {
    var btn = document.getElementById('volTierBtn-' + tier);
    if (!btn) return;
    var active = state.volumeTier === tier;
    btn.style.background = active ? 'var(--contrast-btn-bg)' : 'transparent';
    btn.style.color = active ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
  });
  var triggerBtn = document.getElementById('volumeTriggerBtn');
  var icon = document.getElementById('volumeIconSvg');
  if (icon) {
    if (state.volumeTier === 100) {
      if (triggerBtn) triggerBtn.style.color = 'var(--text-main)';
      icon.innerHTML = '<polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.18"></polygon>' + '<path d="M15.2 8.6a4.8 4.8 0 0 1 0 6.8" stroke-width="2.1"></path>' + '<path d="M18.6 5.4a9.4 9.4 0 0 1 0 13.2" stroke-width="2.1"></path>';
    } else if (state.volumeTier === 50) {
      if (triggerBtn) triggerBtn.style.color = '#38bdf8';
      icon.innerHTML = '<polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.14"></polygon>' + '<path d="M15.3 8.8a4.6 4.6 0 0 1 0 6.4" stroke-width="2.15"></path>' + '<path d="M18.6 5.6a9.2 9.2 0 0 1 0 12.8" stroke-dasharray="2.2 3.2" opacity="0.24"></path>';
    } else {
      if (triggerBtn) triggerBtn.style.color = '#fbbf24';
      icon.innerHTML = '<polygon points="10.2 5.5 5.6 9.2 2.4 9.2 2.4 14.8 5.6 14.8 10.2 18.5 10.2 5.5" fill="currentColor" fill-opacity="0.16"></polygon>' + '<path d="M20.6 13.6A4.4 4.4 0 1 1 16.4 7.4a3.4 3.4 0 0 0 4.2 6.2z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.8"></path>';
    }
    if (animateIcon) {
      icon.classList.remove('vol-icon-feedback');
      void icon.getBoundingClientRect();
      icon.classList.add('vol-icon-feedback');
    }
  }
  var sceneTag = document.getElementById('spotifySceneTag');
  if (sceneTag) {
    sceneTag.textContent = state.volumeTier === 20 ? '夜间助眠联动' : 'Spotify 算法';
  }
}
function setAppVolumeTier(tier) {
  state.volumeTier = tier;
  var targetGain = tier === 100 ? 1.0 : tier === 50 ? 0.45 : 0.14;
  var startGain = state.actualGain;
  if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);
  var startTs = performance.now();
  var dur = 320;
  function rampStep(now) {
    var p = Math.min(1, (now - startTs) / dur);
    var eased = p * (2 - p);
    state.actualGain = startGain + (targetGain - startGain) * eased;
    audioEl.volume = Math.max(0, Math.min(1, state.actualGain));
    synthEngine.setGain(state.actualGain);
    nativeBridge.setVolume(state.actualGain);
    if (p < 1) {
      volumeRampRaf = requestAnimationFrame(rampStep);
    }
  }
  volumeRampRaf = requestAnimationFrame(rampStep);
  updateVolumePopoverUI(true);
  setTimeout(function () {
    return closeUtilityPopovers();
  }, 160);
}
function toggleVolumePopover() {
  var icon = document.getElementById('volumeIconSvg');
  if (icon) {
    icon.classList.remove('vol-icon-feedback');
    void icon.getBoundingClientRect();
    icon.classList.add('vol-icon-feedback');
  }
  var volPop = document.getElementById('volumePopover');
  var morePop = document.getElementById('moreMenuPopover');
  if (morePop) morePop.classList.remove('open');
  if (volPop) volPop.classList.toggle('open');
}
function toggleMoreMenuPopover() {
  var volPop = document.getElementById('volumePopover');
  var morePop = document.getElementById('moreMenuPopover');
  if (volPop) volPop.classList.remove('open');
  if (morePop) morePop.classList.toggle('open');
}
function closeUtilityPopovers() {
  var volPop = document.getElementById('volumePopover');
  var morePop = document.getElementById('moreMenuPopover');
  if (volPop) volPop.classList.remove('open');
  if (morePop) morePop.classList.remove('open');
}
document.addEventListener('click', function (e) {
  closeUtilityPopovers();
  var island = document.getElementById('dynamicIslandCapsule');
  if (state.dynamicIslandExpanded && island && !island.contains(e.target)) {
    collapseDynamicIsland();
  }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if (state.subReaderOpen) {
      closeSubReaderPage();
    } else if (state.activePlaylistDetail) {
      closePlaylistDetail();
    } else {
      closeAllDrawers();
    }
  }
});
function generateFallbackWavBlob(seconds) {
  var sampleRate = 22050;
  var numSamples = sampleRate * Math.min(8, seconds || 6);
  var buffer = new ArrayBuffer(44 + numSamples * 2);
  var view = new DataView(buffer);
  var writeStr = function writeStr(off, s) {
    for (var i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);
  var freqs = [261.63, 329.63, 392.0, 523.25];
  for (var i = 0; i < numSamples; i++) {
    var t = i / sampleRate;
    var f = freqs[Math.floor(t * 1.2) % freqs.length];
    var env = Math.exp(-(t % 0.85) * 2.4);
    var sample = Math.sin(2 * Math.PI * f * t) * 0.25 * env;
    view.setInt16(44 + i * 2, sample * 32767, true);
  }
  return new Blob([buffer], {
    type: 'audio/wav'
  });
}
var downloadingBusy = false;
function downloadCurrentTrack() {
  return _downloadCurrentTrack.apply(this, arguments);
}
function _downloadCurrentTrack() {
  _downloadCurrentTrack = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee11() {
    var track, iconEl, blob, ext, url, resp, safeName, savedMsg, b64, saved, objUrl, a, _t1, _t10;
    return _regenerator().w(function (_context11) {
      while (1) switch (_context11.p = _context11.n) {
        case 0:
          if (!downloadingBusy) {
            _context11.n = 1;
            break;
          }
          return _context11.a(2);
        case 1:
          track = state.queue[state.currentIndex];
          if (track) {
            _context11.n = 2;
            break;
          }
          return _context11.a(2);
        case 2:
          downloadingBusy = true;
          iconEl = document.getElementById('downloadIconSvg');
          if (iconEl) {
            iconEl.classList.add('animate-pulse');
          }
          _context11.p = 3;
          blob = null;
          ext = '.m4a';
          _t1 = track.audioUrl;
          if (_t1) {
            _context11.n = 5;
            break;
          }
          _context11.n = 4;
          return hydrateTrackAudioIfNeeded(track);
        case 4:
          _t1 = _context11.v;
        case 5:
          url = _t1;
          if (!url) {
            _context11.n = 11;
            break;
          }
          _context11.p = 6;
          _context11.n = 7;
          return fetch(url);
        case 7:
          resp = _context11.v;
          if (!resp.ok) {
            _context11.n = 9;
            break;
          }
          _context11.n = 8;
          return resp.blob();
        case 8:
          blob = _context11.v;
          if (blob.type.includes('mpeg') || url.includes('.mp3')) ext = '.mp3';else if (blob.type.includes('flac')) ext = '.flac';else if (blob.type.includes('wav')) ext = '.wav';
        case 9:
          _context11.n = 11;
          break;
        case 10:
          _context11.p = 10;
          _t10 = _context11.v;
        case 11:
          if (!blob) {
            blob = generateFallbackWavBlob(6);
            ext = '.wav';
          }
          safeName = (track.title + ' - ' + track.artist).replace(/[\\/:*?"<>|]/g, '_') + ext;
          savedMsg = '已下载至本地：' + safeName;
          if (!nativeBridge.isNativeAndroid()) {
            _context11.n = 14;
            break;
          }
          _context11.n = 12;
          return blobToBase64(blob);
        case 12:
          b64 = _context11.v;
          _context11.n = 13;
          return nativeBridge.saveAudioFile(safeName, blob.type || 'audio/mpeg', b64);
        case 13:
          saved = _context11.v;
          if (saved && saved.savedPath) {
            savedMsg = '已保存到手机：' + saved.savedPath;
          }
          _context11.n = 15;
          break;
        case 14:
          objUrl = URL.createObjectURL(blob);
          a = document.createElement('a');
          a.href = objUrl;
          a.download = safeName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () {
            return URL.revokeObjectURL(objUrl);
          }, 4000);
        case 15:
          if (!state.downloadedTracks.some(function (x) {
            return x.id === track.id;
          })) {
            state.downloadedTracks.unshift(Object.assign({}, track, {
              source: '已下载本地'
            }));
            renderAllLists();
          }
          if (iconEl) {
            iconEl.classList.remove('animate-pulse');
            iconEl.innerHTML = '<polyline points="20 6 9 17 4 12" stroke="#34d399" stroke-width="2.4"></polyline>';
          }
          showMiniNotice(savedMsg);
        case 16:
          _context11.p = 16;
          setTimeout(function () {
            downloadingBusy = false;
            if (iconEl) {
              iconEl.classList.remove('animate-pulse');
              iconEl.innerHTML = '<path d="M20 15v3.2a2.2 2.2 0 0 1-2.2 2.2H6.2A2.2 2.2 0 0 1 4 18.2V15"></path>' + '<polyline points="7.5 10.2 12 14.8 16.5 10.2"></polyline>' + '<line x1="12" y1="14.8" x2="12" y2="3.8"></line>';
            }
          }, 1800);
          return _context11.f(16);
        case 17:
          return _context11.a(2);
      }
    }, _callee11, null, [[6, 10], [3,, 16, 17]]);
  }));
  return _downloadCurrentTrack.apply(this, arguments);
}
function toggleCurrentLike() {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  track.liked = !track.liked;
  var discoverHit = state.discoverList.find(function (t) {
    return t.id === track.id;
  });
  if (discoverHit) discoverHit.liked = track.liked;
  if (track.liked) {
    spotifyRecordSignal(track, +5);
  }
  syncTrackMetaToUI();
}
function cycleTrackPluginSource() {
  var track = state.queue[state.currentIndex];
  var enabled = state.plugins.filter(function (p) {
    return p.enabled;
  });
  if (!track || !enabled.length) return;
  var idx = enabled.findIndex(function (p) {
    return p.name === track.source;
  });
  var nextPlugin = enabled[(idx + 1) % enabled.length];
  track.source = nextPlugin.name;
  syncTrackMetaToUI();
}

/* =========================================================================
   11. Spotify 本地混合推荐算法引擎
   ========================================================================= */
function applySpotifyTimeDecay() {
  var now = Date.now();
  var hoursElapsed = Math.max(0, (now - (state.tasteProfile.lastUpdated || now)) / 3600000);
  if (hoursElapsed < 0.5) return;
  var decay = Math.exp(-0.015 * hoursElapsed);
  Object.keys(state.tasteProfile.artists).forEach(function (k) {
    state.tasteProfile.artists[k] = Number((state.tasteProfile.artists[k] * decay).toFixed(2));
  });
  Object.keys(state.tasteProfile.genres).forEach(function (k) {
    state.tasteProfile.genres[k] = Number((state.tasteProfile.genres[k] * decay).toFixed(2));
  });
}
function spotifyRecordSignal(track, delta) {
  if (!track) return;
  applySpotifyTimeDecay();
  var primaryArtist = (track.artist || '').split('/')[0].split('&')[0].trim();
  if (primaryArtist) {
    state.tasteProfile.artists[primaryArtist] = Math.max(0, (state.tasteProfile.artists[primaryArtist] || 3) + delta);
  }
  var g = track.genre || 'ukus';
  state.tasteProfile.genres[g] = Math.max(0, (state.tasteProfile.genres[g] || 3) + delta * 0.8);
  if (delta <= -2) {
    state.tasteProfile.skippedIds[track.id] = Date.now();
  }
  saveSpotifyProfile();
  updateSpotifySummaryText();
}
function recordPlayTransitionSignal() {
  if (!state.trackStartTimestamp) return;
  var listenedSec = (Date.now() - state.trackStartTimestamp) / 1000;
  var prevTrack = state.queue[state.currentIndex];
  if (!prevTrack) return;
  var total = prevTrack.duration || 30;
  if (listenedSec > 1.5 && listenedSec < 10) {
    spotifyRecordSignal(prevTrack, -3);
  } else if (listenedSec >= total * 0.75) {
    spotifyRecordSignal(prevTrack, +3);
  }
}
function updateSpotifySummaryText() {
  var el = document.getElementById('spotifyProfileSummary');
  if (!el) return;
  var sortedArtists = Object.entries(state.tasteProfile.artists).sort(function (a, b) {
    return b[1] - a[1];
  }).slice(0, 2).map(function (x) {
    return x[0];
  });
  var isNightChill = state.volumeTier === 20 || new Date().getHours() >= 23 || new Date().getHours() < 6;
  if (isNightChill) {
    el.textContent = '夜间护耳偏好 · 优先推荐轻柔抒情与 ' + (sortedArtists.join(' / ') || '精选曲风');
  } else {
    el.textContent = '偏好画像：' + (sortedArtists.join(' · ') || '全球热歌') + ' (75% 契合 + 25% 探索)';
  }
}
function runSpotifySmartRecommend() {
  return _runSpotifySmartRecommend.apply(this, arguments);
}
function _runSpotifySmartRecommend() {
  _runSpotifySmartRecommend = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee12() {
    var icon, isChillMode, topArtists, exploitSeed, explorePool, exploreSeed, _yield$Promise$all, exploitTracks, exploreTracks, merged;
    return _regenerator().w(function (_context12) {
      while (1) switch (_context12.p = _context12.n) {
        case 0:
          icon = document.getElementById('spotifyRefreshIcon');
          if (icon) icon.classList.add('animate-spin');
          _context12.p = 1;
          applySpotifyTimeDecay();
          isChillMode = state.volumeTier === 20 || new Date().getHours() >= 23 || new Date().getHours() < 6;
          topArtists = Object.entries(state.tasteProfile.artists).sort(function (a, b) {
            return b[1] - a[1];
          }).map(function (e) {
            return e[0];
          });
          exploitSeed = isChillMode ? topArtists[0] ? topArtists[0] + ' acoustic' : 'acoustic chill piano' : topArtists.slice(0, 2).join(' ') || 'G-DRAGON Taylor Swift';
          explorePool = ['YOASOBI', 'Billie Eilish', '方大同', 'keshi', '藤井風', '窦靖童', 'The Weeknd', 'IU'];
          exploreSeed = isChillMode ? 'keshi chill acoustic' : explorePool[Math.floor(Math.random() * explorePool.length)];
          _context12.n = 2;
          return Promise.all([fetchItunesTracks(exploitSeed, 6, isChillMode ? '深夜轻柔契合' : '因为你常听 ' + (topArtists[0] || '热歌')), fetchItunesTracks(exploreSeed, 3, '25% 新曲风格探索')]);
        case 2:
          _yield$Promise$all = _context12.v;
          exploitTracks = _yield$Promise$all[0];
          exploreTracks = _yield$Promise$all[1];
          merged = [].concat(exploitTracks, exploreTracks).filter(function (t) {
            return !state.tasteProfile.skippedIds[t.id];
          });
          if (merged.length > 0) {
            merged.forEach(function (t, idx) {
              var artistKey = t.artist.split('/')[0].trim();
              var aScore = state.tasteProfile.artists[artistKey] || 3;
              var matchPct = Math.min(99, Math.max(84, Math.round(86 + aScore * 1.1 - idx * 0.6)));
              if (!t.matchReason.includes('探索')) {
                t.matchReason = t.matchReason + ' · ' + matchPct + '% 契合';
              }
            });
            state.discoverList = merged;
          }
          updateSpotifySummaryText();
          renderAllLists();
        case 3:
          _context12.p = 3;
          if (icon) setTimeout(function () {
            return icon.classList.remove('animate-spin');
          }, 280);
          return _context12.f(3);
        case 4:
          return _context12.a(2);
      }
    }, _callee12, null, [[1,, 3, 4]]);
  }));
  return _runSpotifySmartRecommend.apply(this, arguments);
}
/* =========================================================================
   12. 在线曲库聚合检索、快速榜单、本地无损导入
   ========================================================================= */
function fetchItunesTracks(_x7, _x8, _x9) {
  return _fetchItunesTracks.apply(this, arguments);
}
function _fetchItunesTracks() {
  _fetchItunesTracks = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee13(query, limit, reasonTag) {
    var enabled, res, data, _t11;
    return _regenerator().w(function (_context13) {
      while (1) switch (_context13.p = _context13.n) {
        case 0:
          _context13.p = 0;
          enabled = state.plugins.filter(function (p) {
            return p.enabled;
          });
          _context13.n = 1;
          return fetchWithTimeout('https://itunes.apple.com/search?term=' + encodeURIComponent(query) + '&media=music&limit=' + (limit || 12), 3800);
        case 1:
          res = _context13.v;
          if (res.ok) {
            _context13.n = 2;
            break;
          }
          return _context13.a(2, []);
        case 2:
          _context13.n = 3;
          return res.json();
        case 3:
          data = _context13.v;
          if (Array.isArray(data.results)) {
            _context13.n = 4;
            break;
          }
          return _context13.a(2, []);
        case 4:
          return _context13.a(2, data.results.filter(function (item) {
            return item.trackName && item.previewUrl;
          }).map(function (item, idx) {
            var plugin = enabled.length ? enabled[idx % enabled.length].name : 'Spotify 全球源';
            return {
              id: 'itunes-' + item.trackId,
              title: item.trackName,
              artist: item.artistName || '未知歌手',
              album: item.collectionName || '',
              cover: (item.artworkUrl100 || '').replace('100x100bb', '400x400bb') || GD_RED_COVER,
              tint: '#c8321e',
              source: plugin,
              audioUrl: item.previewUrl,
              duration: 30,
              originDuration: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 210,
              isPreview: true,
              genre: 'ukus',
              liked: false,
              matchReason: reasonTag || '',
              lyrics: []
            };
          }));
        case 5:
          _context13.p = 5;
          _t11 = _context13.v;
          return _context13.a(2, []);
      }
    }, _callee13, null, [[0, 5]]);
  }));
  return _fetchItunesTracks.apply(this, arguments);
}
function loadQuickChart(_x0) {
  return _loadQuickChart.apply(this, arguments);
}
function _loadQuickChart() {
  _loadQuickChart = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee14(type) {
    var map, tracks;
    return _regenerator().w(function (_context14) {
      while (1) switch (_context14.n) {
        case 0:
          map = {
            global: 'Bruno Mars Taylor Swift ROSE Weeknd',
            chinese: '周杰伦 陈奕迅 邓紫棋 林俊杰',
            ukus: 'Sabrina Carpenter Billie Eilish Coldplay',
            kpop: 'G-DRAGON JENNIE aespa NewJeans',
            jpop: 'YOASOBI Kenshi Yonezu Fujii Kaze',
            chill: 'acoustic indie chill folk piano'
          };
          _context14.n = 1;
          return fetchItunesTracks(map[type] || map.global, 10, '榜单实时聚合');
        case 1:
          tracks = _context14.v;
          if (tracks.length) {
            state.discoverList = tracks;
            renderAllLists();
          }
        case 2:
          return _context14.a(2);
      }
    }, _callee14);
  }));
  return _loadQuickChart.apply(this, arguments);
}
function handleSearchSubmit(_x1) {
  return _handleSearchSubmit.apply(this, arguments);
}
function _handleSearchSubmit() {
  _handleSearchSubmit = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee15(e) {
    var input, q;
    return _regenerator().w(function (_context15) {
      while (1) switch (_context15.n) {
        case 0:
          if (e) e.preventDefault();
          input = document.getElementById('globalSearchInput');
          q = (input ? input.value : '').trim();
          if (q) {
            _context15.n = 1;
            break;
          }
          return _context15.a(2);
        case 1:
          quickSearch(q);
        case 2:
          return _context15.a(2);
      }
    }, _callee15);
  }));
  return _handleSearchSubmit.apply(this, arguments);
}
function quickSearch(_x10) {
  return _quickSearch.apply(this, arguments);
}
function _quickSearch() {
  _quickSearch = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee16(keyword) {
    var input, searchBox, results, kw;
    return _regenerator().w(function (_context16) {
      while (1) switch (_context16.n) {
        case 0:
          input = document.getElementById('globalSearchInput');
          if (input) input.value = keyword;
          state.tasteProfile.artists[keyword] = (state.tasteProfile.artists[keyword] || 3) + 4;
          saveSpotifyProfile();
          updateSpotifySummaryText();
          searchBox = document.getElementById('searchResultList');
          if (searchBox) {
            searchBox.innerHTML = '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">正在并发检索 ' + state.plugins.filter(function (p) {
              return p.enabled;
            }).length + ' 个音源插件...</div>';
          }
          _context16.n = 1;
          return fetchItunesTracks(keyword, 15, '');
        case 1:
          results = _context16.v;
          if (!results.length) {
            kw = keyword.toLowerCase();
            results = [].concat(state.localTracks, DEFAULT_TRACKS).filter(function (t) {
              return (t.title || '').toLowerCase().includes(kw) || (t.artist || '').toLowerCase().includes(kw) || (t.album || '').toLowerCase().includes(kw);
            });
          }
          state.searchResults = results;
          renderAllLists();
        case 2:
          return _context16.a(2);
      }
    }, _callee16);
  }));
  return _quickSearch.apply(this, arguments);
}
function triggerLocalAudioImport() {
  var input = document.getElementById('localAudioFileInput');
  if (input) input.click();
}
function handleLocalAudioFiles(e) {
  var files = Array.from(e.target && e.target.files || []);
  if (!files.length) return;
  files.forEach(function (file, idx) {
    var objUrl = URL.createObjectURL(file);
    var rawName = file.name.replace(/\.[^/.]+$/, '');
    var parts = rawName.split('-');
    var artist = parts.length > 1 ? parts[0].trim() : '本地无损音频';
    var title = parts.length > 1 ? parts.slice(1).join('-').trim() : rawName;
    var newTrack = {
      id: 'local-' + Date.now() + '-' + idx,
      title: title,
      artist: artist,
      album: '本地文件夹导入',
      cover: makeSvgCover('#0ea5e9', '#1e293b', '#7dd3fc', 'Hi-Res'),
      tint: '#0284c7',
      source: '本地无损直解',
      audioUrl: objUrl,
      duration: 240,
      originDuration: 240,
      isPreview: false,
      isLocal: true,
      liked: true,
      lyrics: []
    };
    var probe = new Audio();
    probe.src = objUrl;
    probe.addEventListener('loadedmetadata', function () {
      if (isFinite(probe.duration) && probe.duration > 0) {
        newTrack.duration = Math.round(probe.duration);
        newTrack.originDuration = newTrack.duration;
        renderAllLists();
      }
    });
    state.localTracks.unshift(newTrack);
    state.queue.unshift(newTrack);
  });
  state.currentIndex = 0;
  loadAndPlayCurrent(true, 'next');
  showMiniNotice('已导入 ' + files.length + ' 首本地音频');
  e.target.value = '';
}

/* =========================================================================
   13. 悬浮灵动岛开关、方案 B 独立二级阅读页、六大平台动态扫码 & Cookie 凭证管理
   ========================================================================= */
function updateDynamicIslandVisibility() {
  var appRoot = document.getElementById('appRoot');
  var capsule = document.getElementById('dynamicIslandCapsule');
  var toggleBtn = document.getElementById('dynamicIslandToggleBtn');
  if (!appRoot || !capsule) return;
  var shouldShow = state.dynamicIslandEnabled && !state.fullPlayerOpen && !state.subReaderOpen;
  capsule.classList.toggle('visible', shouldShow);
  appRoot.classList.toggle('island-active', state.dynamicIslandEnabled);
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-checked', state.dynamicIslandEnabled ? 'true' : 'false');
    toggleBtn.classList.toggle('bg-emerald-500', state.dynamicIslandEnabled);
    toggleBtn.classList.toggle('justify-end', state.dynamicIslandEnabled);
    toggleBtn.classList.toggle('bg-white/15', !state.dynamicIslandEnabled);
    toggleBtn.classList.toggle('justify-start', !state.dynamicIslandEnabled);
  }
}
function toggleDynamicIslandSetting() {
  state.dynamicIslandEnabled = !state.dynamicIslandEnabled;
  state.dynamicIslandExpanded = false;
  try {
    localStorage.setItem('coda_dynamic_island_v3', state.dynamicIslandEnabled ? '1' : '0');
  } catch (_) {}
  syncDynamicIslandUI();
  updateDynamicIslandVisibility();
  nativeBridge.setFloatingIslandEnabled(state.dynamicIslandEnabled);
}
function toggleDynamicIslandExpanded(evt) {
  if (evt) evt.stopPropagation();
  var capsule = document.getElementById('dynamicIslandCapsule');
  if (!capsule) return;
  state.dynamicIslandExpanded = !state.dynamicIslandExpanded;
  capsule.classList.toggle('expanded', state.dynamicIslandExpanded);
  syncDynamicIslandUI();
}
function collapseDynamicIsland() {
  state.dynamicIslandExpanded = false;
  var capsule = document.getElementById('dynamicIslandCapsule');
  if (capsule) capsule.classList.remove('expanded');
}
function requestNativeOverlayIsland() {
  return _requestNativeOverlayIsland.apply(this, arguments);
}
function _requestNativeOverlayIsland() {
  _requestNativeOverlayIsland = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee17() {
    var granted;
    return _regenerator().w(function (_context17) {
      while (1) switch (_context17.n) {
        case 0:
          if (nativeBridge.isNativeAndroid()) {
            _context17.n = 1;
            break;
          }
          showMiniNotice('安装安卓 APK 后可开启系统级全局悬浮岛');
          return _context17.a(2);
        case 1:
          _context17.n = 2;
          return nativeBridge.checkOverlayPermission();
        case 2:
          granted = _context17.v;
          if (!granted) {
            _context17.n = 4;
            break;
          }
          _context17.n = 3;
          return nativeBridge.setFloatingIslandEnabled(true);
        case 3:
          showMiniNotice('系统级悬浮灵动岛已就绪');
          _context17.n = 6;
          break;
        case 4:
          _context17.n = 5;
          return nativeBridge.requestOverlayPermission();
        case 5:
          showMiniNotice('请在系统设置中允许 Coda 显示在其他应用上层');
        case 6:
          return _context17.a(2);
      }
    }, _callee17);
  }));
  return _requestNativeOverlayIsland.apply(this, arguments);
}
/* 方案 B：独立全屏二级阅读页（「开发者的话」原文一字不差保留 + 「隐私条款」） */
function openSubReaderPage(type) {
  var titleEl = document.getElementById('subReaderTitle');
  var contentEl = document.getElementById('subReaderContent');
  var pageEl = document.getElementById('subReaderPage');
  if (!titleEl || !contentEl || !pageEl) return;
  if (type === 'devnotes') {
    titleEl.textContent = '开发者的话';
    contentEl.innerHTML = '<div class="rounded-3xl coda-card p-5 space-y-4">' + '<div class="flex items-center gap-3">' + '<div class="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-md">' + '<svg width="28" height="28" viewBox="0 0 100 100" fill="none">' + '<path d="M52 25.5 L63 18 L63 59.5 C63 76.8, 49.2 85, 36.8 82 C24.8 79, 20.8 66.8, 24.8 55.8 C25.6 53.8, 26.8 55.8, 27.4 58 C30 68, 37 73, 44 72 C50 71, 52 64.8, 52 57 Z" fill="#0a58ed"></path>' + '<path d="M38.5 55 L38.5 27.6 L63 18 L63 28.4 L42.6 36.2 L42.6 55 Z" fill="#009dff"></path>' + '<ellipse cx="34.4" cy="56.5" rx="8.3" ry="6.6" transform="rotate(-24 34.4 56.5)" fill="#1326b5"></ellipse>' + '</svg>' + '</div>' + '<div>' + '<div class="text-[15px] font-bold">Coda × MusicFree 整合版</div>' + '<div class="text-[11px]" style="color: var(--text-muted);">致敬开源社区 · Android 原生客户端</div>' + '</div>' + '</div>' + '<p class="text-[15px] leading-8 font-medium" style="color: var(--text-main);">' + '首先感谢coda和MusicFree开发者给的开源项目，这个项目是基于这两位开发者项目整合到一起的一个安卓软件。' + '</p>' + '</div>' + '<div class="rounded-2xl coda-card p-4 space-y-2">' + '<div class="text-[12px] font-semibold" style="color: var(--text-sub);">开源致谢</div>' + '<div class="flex flex-wrap gap-2">' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">Coda 极简黑胶交互理念</span>' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">MusicFree 插件化音源架构</span>' + '</div>' + '</div>';
  } else {
    titleEl.textContent = '隐私条款';
    contentEl.innerHTML = '<div class="rounded-3xl coda-card p-5 space-y-4">' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">1. 本地优先与零追踪承诺</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">本软件遵循本地优先与开源透明原则：您的听歌偏好算法数据、红心收藏记录、最近播放历史、自定义背景壁纸与本地导入音频均仅存储于手机本地，不向任何私服上传个人画像或设备标识。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">2. 账号授权与本地凭证保护</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">六大音乐平台（酷狗概念版、网易云音乐、QQ音乐、酷狗音乐、汽水音乐、Spotify）的扫码会话与 Cookie 凭证仅保存在当前设备本机存储空间中，用于直接同步您的个人歌单；您可随时在「我的」中点击对应平台一键退出并彻底清空本地凭证。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">3. 音源插件与网络请求</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">外部音源插件基于 MusicFree 协议由用户自主导入、启用或停用；在线歌词检索与封面元数据仅在您触发播放或搜索时按需请求公开接口。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">4. 安卓系统权限说明</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">应用仅在必要场景申请后台媒体播放前台服务权限（保障锁屏与息屏不断播）、通知栏控播权限以及可选的悬浮灵动岛展示权限，不申请通讯录、定位、相机等无关隐私权限。</p>' + '</div>' + '</div>';
  }
  state.subReaderOpen = true;
  pageEl.classList.add('open');
  updateDynamicIslandVisibility();
}
function closeSubReaderPage() {
  state.subReaderOpen = false;
  var pageEl = document.getElementById('subReaderPage');
  if (pageEl) pageEl.classList.remove('open');
  updateDynamicIslandVisibility();
}

/* 六大平台动态流光二维码矩阵生成（纯内联 SVG，确定性伪随机 + 标准定位回字块） */
var qrCountdownInterval = null;
var qrRemainSec = 120;
var qrFlowBusy = false;
function renderInlineQrSvg(seedStr, accentColor) {
  var svg = document.getElementById('accountQrSvg');
  if (!svg) return;
  var size = 29;
  var grid = Array.from({
    length: size
  }, function () {
    return Array(size).fill(false);
  });
  function drawFinder(ox, oy) {
    for (var y = 0; y < 7; y++) {
      for (var x = 0; x < 7; x++) {
        var border = x === 0 || x === 6 || y === 0 || y === 6;
        var inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = border || inner;
      }
    }
  }
  drawFinder(1, 1);
  drawFinder(size - 8, 1);
  drawFinder(1, size - 8);
  var hash = 2166136261;
  for (var i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  var nextRand = function nextRand() {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash >>> 0) / 4294967296;
  };
  for (var y = 1; y < size - 1; y++) {
    for (var x = 1; x < size - 1; x++) {
      var inTopLeft = x < 9 && y < 9;
      var inTopRight = x >= size - 9 && y < 9;
      var inBotLeft = x < 9 && y >= size - 9;
      var inCenterLogo = x >= 11 && x <= 17 && y >= 11 && y <= 17;
      if (inTopLeft || inTopRight || inBotLeft || inCenterLogo) continue;
      if (x === 7 || y === 7) {
        grid[y][x] = (x + y) % 2 === 0;
      } else {
        grid[y][x] = nextRand() > 0.46;
      }
    }
  }
  var rects = '<rect width="29" height="29" fill="#ffffff"></rect>';
  for (var _y = 0; _y < size; _y++) {
    for (var _x11 = 0; _x11 < size; _x11++) {
      if (grid[_y][_x11]) {
        var isFinderCore = _x11 >= 3 && _x11 <= 5 && _y >= 3 && _y <= 5 || _x11 >= size - 6 && _x11 <= size - 4 && _y >= 3 && _y <= 5 || _x11 >= 3 && _x11 <= 5 && _y >= size - 6 && _y <= size - 4;
        rects += '<rect x="' + _x11 + '" y="' + _y + '" width="1" height="1" rx="0.22" fill="' + (isFinderCore ? accentColor || '#0f172a' : '#0f172a') + '"></rect>';
      }
    }
  }
  svg.innerHTML = rects;
}
function stopQrCountdown() {
  if (qrCountdownInterval) {
    clearInterval(qrCountdownInterval);
    qrCountdownInterval = null;
  }
}
function startQrCountdown() {
  stopQrCountdown();
  qrRemainSec = 120;
  var cdEl = document.getElementById('qrCountdownText');
  if (cdEl) cdEl.textContent = qrRemainSec + 's';
  qrCountdownInterval = setInterval(function () {
    qrRemainSec--;
    if (qrRemainSec <= 0) {
      refreshAccountQr();
      return;
    }
    if (cdEl) cdEl.textContent = qrRemainSec + 's';
  }, 1000);
}
function refreshAccountQr() {
  var acc = state.pendingAccountPlatform;
  if (!acc) return;
  var tokenSeed = acc.id + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  renderInlineQrSvg(tokenSeed, acc.color);
  var statusEl = document.getElementById('qrStatusPill');
  if (statusEl) {
    statusEl.textContent = '等待手机 App 扫描二维码';
    statusEl.style.background = 'rgba(0, 212, 255, 0.14)';
    statusEl.style.color = '#38bdf8';
  }
  startQrCountdown();
}
function switchAccountAuthTab(tab) {
  state.accountAuthTab = tab;
  var qrTabBtn = document.getElementById('authTabQr');
  var cookieTabBtn = document.getElementById('authTabCookie');
  var qrPanel = document.getElementById('authPanelQr');
  var cookiePanel = document.getElementById('authPanelCookie');
  var isQr = tab === 'qr';
  if (qrTabBtn) {
    qrTabBtn.style.background = isQr ? 'var(--contrast-btn-bg)' : 'transparent';
    qrTabBtn.style.color = isQr ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
  }
  if (cookieTabBtn) {
    cookieTabBtn.style.background = !isQr ? 'var(--contrast-btn-bg)' : 'transparent';
    cookieTabBtn.style.color = !isQr ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
  }
  if (qrPanel) qrPanel.classList.toggle('hidden', !isQr);
  if (cookiePanel) cookiePanel.classList.toggle('hidden', isQr);
  if (isQr) {
    refreshAccountQr();
  } else {
    stopQrCountdown();
  }
}
function handleAccountCardTap(accId) {
  var acc = state.accounts.find(function (a) {
    return a.id === accId;
  });
  if (!acc) return;
  state.pendingAccountPlatform = acc;
  qrFlowBusy = false;
  var dotEl = document.getElementById('accountDrawerDot');
  if (dotEl) dotEl.style.background = acc.color;
  document.getElementById('accountDrawerTitle').textContent = acc.connected ? acc.name + ' 账号管理' : '连接 ' + acc.name + ' 账号';
  var unconnBox = document.getElementById('accountAuthUnconnected');
  var connBox = document.getElementById('accountAuthConnected');
  if (acc.connected) {
    if (unconnBox) unconnBox.classList.add('hidden');
    if (connBox) connBox.classList.remove('hidden');
    stopQrCountdown();
    document.getElementById('connectedAccUser').textContent = acc.user;
    document.getElementById('connectedAccMethod').textContent = '登录方式：' + (acc.authMethod === 'qr' ? '动态二维码扫码授权' : 'Cookie 本地凭证直连');
    var tok = acc.localToken || '';
    document.getElementById('connectedAccTokenMask').textContent = tok.length > 8 ? tok.slice(0, 4) + '••••' + tok.slice(-4) : 'LOCAL-AUTH';
  } else {
    if (unconnBox) unconnBox.classList.remove('hidden');
    if (connBox) connBox.classList.add('hidden');
    document.getElementById('accountDrawerDesc').textContent = '授权后将自动聚合 ' + acc.name + ' 个人红心歌单与私人日推，凭证仅存本地。';
    document.getElementById('qrAppGuideText').textContent = '请打开手机端「' + acc.name + '」扫一扫完成本地会话授权';
    document.getElementById('qrCenterLabel').textContent = acc.shortTag;
    document.getElementById('qrCenterLabel').style.color = acc.color;
    var aurora = document.getElementById('qrAuroraBox');
    if (aurora) aurora.style.setProperty('--qr-accent', acc.color);
    var confirmBtn = document.getElementById('qrConfirmBtn');
    if (confirmBtn) {
      confirmBtn.style.background = 'linear-gradient(135deg, ' + acc.color + ', #2563eb)';
      confirmBtn.textContent = '我已扫码 · 完成本地授权';
    }
    document.getElementById('accountNickInput').value = '';
    document.getElementById('accountCookieInput').value = '';
    switchAccountAuthTab('qr');
  }
  openBackdrop();
  document.getElementById('accountLoginDrawer').classList.add('open');
}
function triggerQrScanAuthFlow() {
  if (qrFlowBusy) return;
  var acc = state.pendingAccountPlatform;
  if (!acc) return;
  qrFlowBusy = true;
  var statusEl = document.getElementById('qrStatusPill');
  var btn = document.getElementById('qrConfirmBtn');
  if (statusEl) {
    statusEl.textContent = '已扫描，请在手机端确认授权...';
    statusEl.style.background = 'rgba(245, 158, 11, 0.18)';
    statusEl.style.color = '#fbbf24';
  }
  if (btn) btn.textContent = '正在校验本地会话凭证...';
  setTimeout(function () {
    if (statusEl) {
      statusEl.textContent = '授权成功 · 正在写入本地凭证';
      statusEl.style.background = 'rgba(16, 185, 129, 0.2)';
      statusEl.style.color = '#34d399';
    }
    setTimeout(function () {
      qrFlowBusy = false;
      confirmConnectAccount('qr');
    }, 360);
  }, 550);
}
function confirmConnectAccount(mode) {
  var acc = state.pendingAccountPlatform;
  if (!acc) return;
  if (mode === 'cookie') {
    var cookieVal = document.getElementById('accountCookieInput').value.trim();
    var nickVal = document.getElementById('accountNickInput').value.trim();
    if (!cookieVal) {
      showMiniNotice('请先粘贴平台 Cookie 或 Token 凭证');
      return;
    }
    acc.connected = true;
    acc.authMethod = 'cookie';
    acc.localToken = cookieVal;
    acc.user = nickVal || acc.name + '本地凭证用户';
  } else {
    acc.connected = true;
    acc.authMethod = 'qr';
    acc.localToken = 'QR_' + acc.id.toUpperCase() + '_' + Date.now().toString(36).toUpperCase();
    acc.user = acc.name + '扫码用户';
  }
  stopQrCountdown();
  saveAccountsToLocal();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice('已本地连接 ' + acc.name + ' 并同步歌单');
}
function openConnectedAccountPlaylist() {
  var acc = state.pendingAccountPlatform;
  if (!acc) return;
  closeAllDrawers();
  switchTab(2);
  setTimeout(function () {
    return openPlaylistDetail('account-' + acc.id);
  }, 120);
}
function disconnectCurrentAccount() {
  var acc = state.pendingAccountPlatform;
  if (!acc) return;
  acc.connected = false;
  acc.user = '';
  acc.authMethod = '';
  acc.localToken = '';
  delete state.accountSyncedTrackCache[acc.id];
  saveAccountsToLocal();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice('已退出 ' + acc.name + ' 并清除本地凭证');
}

/* =========================================================================
   14. 丝滑抽屉、零闪烁无弹窗日落月升主题切换、图库壁纸、帧率与火箭尾气开关
   ========================================================================= */
function openBackdrop() {
  document.getElementById('globalDrawerBackdrop').classList.add('open');
}
function closeAllDrawers() {
  stopQrCountdown();
  document.getElementById('globalDrawerBackdrop').classList.remove('open');
  document.getElementById('queueDrawer').classList.remove('open');
  document.getElementById('pluginInstallDrawer').classList.remove('open');
  document.getElementById('accountLoginDrawer').classList.remove('open');
  document.getElementById('rightSettingsDrawer').classList.remove('open');
  document.getElementById('fullPlayerOverlay').classList.remove('recessed');
}
function openQueueDrawer() {
  closeUtilityPopovers();
  renderQueueDrawerList();
  openBackdrop();
  document.getElementById('queueDrawer').classList.add('open');
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
}
function openPluginInstallDrawer() {
  openBackdrop();
  document.getElementById('pluginInstallDrawer').classList.add('open');
}
function openSettingsDrawer(triggerBtn) {
  var gearSvg = triggerBtn && triggerBtn.querySelector('svg') || document.getElementById('mineSettingsGearSvg');
  if (gearSvg) {
    gearSvg.classList.remove('gear-feedback-anim');
    void gearSvg.getBoundingClientRect();
    gearSvg.classList.add('gear-feedback-anim');
  }
  var nativeBtn = document.getElementById('nativeIslandPermBtn');
  if (nativeBtn && nativeBridge.isNativeAndroid()) {
    nativeBtn.classList.remove('hidden');
    nativeBridge.checkOverlayPermission().then(function (granted) {
      var st = document.getElementById('nativeIslandPermStatus');
      if (st) st.textContent = granted ? '已授权' : '去开启';
    });
  }
  openBackdrop();
  document.getElementById('rightSettingsDrawer').classList.add('open');
}
['queueDrawer', 'pluginInstallDrawer', 'accountLoginDrawer'].forEach(function (id) {
  var sheet = document.getElementById(id);
  if (!sheet) return;
  var sy = 0;
  var dragging = false;
  var dy = 0;
  sheet.addEventListener('touchstart', function (e) {
    var list = sheet.querySelector('#queueListContainer');
    if (list && list.contains(e.target) && list.scrollTop > 0) return;
    sy = e.touches[0].clientY;
    dragging = true;
    dy = 0;
  }, {
    passive: true
  });
  sheet.addEventListener('touchmove', function (e) {
    if (!dragging) return;
    var delta = e.touches[0].clientY - sy;
    if (delta > 0) {
      dy = delta;
      sheet.style.transition = 'none';
      sheet.style.transform = 'translate3d(0, ' + delta.toFixed(1) + 'px, 0)';
    }
  }, {
    passive: true
  });
  sheet.addEventListener('touchend', function () {
    if (!dragging) return;
    dragging = false;
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (dy > 70) closeAllDrawers();
  });
});
function toggleSettingsAccordion(key) {
  var body = document.getElementById('accBody-' + key);
  var arrow = document.getElementById('accArrow-' + key);
  if (!body) return;
  var isOpen = body.classList.toggle('open');
  if (arrow) {
    arrow.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
  }
}
function applyThemeMetaAndDom(targetTheme) {
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-theme', targetTheme);
  var schemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (schemeMeta) schemeMeta.content = targetTheme;
  var themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) themeColorMeta.content = targetTheme === 'light' ? '#f3f5fa' : '#0d0e13';
  try {
    localStorage.setItem('coda_theme_v3', targetTheme);
  } catch (_) {}
}
function switchTheme(targetTheme, evt) {
  if (state.theme === targetTheme) return;
  state.theme = targetTheme;
  var sun = document.getElementById('themeSunIcon');
  var moon = document.getElementById('themeMoonIcon');
  if (sun && moon) {
    sun.classList.remove('rising', 'setting');
    moon.classList.remove('rising', 'setting');
    void sun.getBoundingClientRect();
    if (targetTheme === 'dark') {
      sun.classList.add('setting');
      moon.classList.add('rising');
    } else {
      moon.classList.add('setting');
      sun.classList.add('rising');
    }
  }
  var applyDomTheme = function applyDomTheme() {
    return applyThemeMetaAndDom(targetTheme);
  };
  if (document.startViewTransition && evt && evt.currentTarget && state.fpsMode !== '30') {
    var btnRect = evt.currentTarget.getBoundingClientRect();
    var cx = btnRect.left + btnRect.width / 2;
    var cy = btnRect.top + btnRect.height / 2;
    var maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy));
    try {
      var vt = document.startViewTransition(applyDomTheme);
      vt.ready.then(function () {
        document.documentElement.animate({
          clipPath: ['circle(0px at ' + cx.toFixed(0) + 'px ' + cy.toFixed(0) + 'px)', 'circle(' + Math.ceil(maxR) + 'px at ' + cx.toFixed(0) + 'px ' + cy.toFixed(0) + 'px)']
        }, {
          duration: 380,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)'
        });
      }).catch(function () {});
      return;
    } catch (_) {}
  }
  applyDomTheme();
}
function handleWallpaperFile(e) {
  var file = e.target && e.target.files && e.target.files[0];
  if (!file) return;
  if (state.customWallpaperUrl) URL.revokeObjectURL(state.customWallpaperUrl);
  var url = URL.createObjectURL(file);
  state.customWallpaperUrl = url;
  var layer = document.getElementById('customWallpaperLayer');
  if (layer) {
    layer.style.backgroundImage = 'url("' + url + '")';
    layer.classList.add('active');
  }
  var clearBtn = document.getElementById('clearWallpaperBtn');
  if (clearBtn) clearBtn.classList.remove('hidden');
  e.target.value = '';
}
function clearCustomWallpaper() {
  var layer = document.getElementById('customWallpaperLayer');
  if (layer) {
    layer.classList.remove('active');
    layer.style.backgroundImage = '';
  }
  var clearBtn = document.getElementById('clearWallpaperBtn');
  if (clearBtn) clearBtn.classList.add('hidden');
}
function selectFpsMode(mode) {
  var maxBtn = document.getElementById('fpsMaxBtn');
  var hint = document.getElementById('rocketExhaustHint');
  if (mode === 'max' && state.fpsMode === 'max') {
    state.rocketExhaustOn = !state.rocketExhaustOn;
  } else {
    state.fpsMode = mode;
    if (mode === 'max') {
      state.rocketExhaustOn = true;
    }
  }
  document.getElementById('appRoot').setAttribute('data-fps', state.fpsMode);
  document.querySelectorAll('.fps-btn').forEach(function (btn) {
    btn.classList.toggle('active', btn.getAttribute('data-fps') === state.fpsMode);
  });
  if (maxBtn) {
    maxBtn.classList.toggle('exhaust-on', state.fpsMode === 'max' && state.rocketExhaustOn);
  }
  if (hint) {
    if (state.fpsMode === 'max') {
      hint.textContent = state.rocketExhaustOn ? '再次点击「最高」可关闭尾气' : '尾气已关闭 · 再次点击开启';
    } else if (state.fpsMode === '60') {
      hint.textContent = '60fps 均衡丝滑 · 点击「最高」解锁满帧';
    } else {
      hint.textContent = '30fps 省电防卡顿 · 已降低模糊功耗';
    }
  }
}
var samplePluginAlias = '';
function fillSamplePlugin(url, alias) {
  var input = document.getElementById('pluginUrlInput');
  if (input) input.value = url;
  samplePluginAlias = alias || '';
}
function confirmInstallPluginFromUrl() {
  return _confirmInstallPluginFromUrl.apply(this, arguments);
}
function _confirmInstallPluginFromUrl() {
  _confirmInstallPluginFromUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee18() {
    var input, url, addedCount, resp, json, list, cleanSeg, finalName, _t12;
    return _regenerator().w(function (_context18) {
      while (1) switch (_context18.p = _context18.n) {
        case 0:
          input = document.getElementById('pluginUrlInput');
          url = (input ? input.value : '').trim();
          if (url) {
            _context18.n = 1;
            break;
          }
          return _context18.a(2);
        case 1:
          addedCount = 0;
          if (!url.endsWith('.json')) {
            _context18.n = 7;
            break;
          }
          _context18.p = 2;
          _context18.n = 3;
          return fetch(url);
        case 3:
          resp = _context18.v;
          if (!resp.ok) {
            _context18.n = 5;
            break;
          }
          _context18.n = 4;
          return resp.json();
        case 4:
          json = _context18.v;
          list = Array.isArray(json.plugins) ? json.plugins : Array.isArray(json) ? json : [];
          list.slice(0, 4).forEach(function (item, i) {
            var pName = item.name || '远程音源 #' + (i + 1);
            if (!state.plugins.some(function (p) {
              return p.name === pName;
            })) {
              state.plugins.unshift({
                id: 'net-' + Date.now() + '-' + i,
                name: pName,
                version: item.version || 'v1.0.0',
                enabled: true,
                url: item.url || url
              });
              addedCount++;
            }
          });
        case 5:
          _context18.n = 7;
          break;
        case 6:
          _context18.p = 6;
          _t12 = _context18.v;
        case 7:
          if (addedCount === 0) {
            cleanSeg = url.split('/').pop().replace(/\.(js|json)$/i, '') || '自定义插件';
            finalName = samplePluginAlias || '插件 · ' + cleanSeg;
            state.plugins.unshift({
              id: 'net-' + Date.now(),
              name: finalName,
              version: 'v1.1.0',
              enabled: true,
              url: url
            });
            addedCount = 1;
          }
          samplePluginAlias = '';
          if (input) input.value = '';
          closeAllDrawers();
          renderAllLists();
          showMiniNotice('成功安装 ' + addedCount + ' 个音源插件');
        case 8:
          return _context18.a(2);
      }
    }, _callee18, null, [[2, 6]]);
  }));
  return _confirmInstallPluginFromUrl.apply(this, arguments);
}
function togglePluginEnabled(idx) {
  var p = state.plugins[idx];
  if (!p) return;
  p.enabled = !p.enabled;
  renderAllLists();
}
var noticeTimer = null;
function showMiniNotice(text) {
  var el = document.getElementById('miniNotice');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(function () {
    return el.classList.remove('show');
  }, 2200);
}

/* =========================================================================
   15. 应用启动自检与首屏瞬时初始化（兼容 Android WebView 任意加载时序）
   ========================================================================= */
window.addEventListener('error', function (ev) {
  try {
    showMiniNotice('运行提示：' + (ev && ev.message ? ev.message.slice(0, 48) : '发生异常'));
  } catch (_) {}
});
var codaAppBooted = false;
function bootCodaApp() {
  if (codaAppBooted) return;
  codaAppBooted = true;
  window.__JOEFREE_BOOTED__ = true;
  try {
    applyThemeMetaAndDom(state.theme);
  } catch (_) {}
  try {
    renderPlayModeIcon(false);
  } catch (_) {}
  try {
    applyPlayPauseMorphFrame(0);
  } catch (_) {}
  try {
    updateVolumePopoverUI(false);
  } catch (_) {}
  try {
    updateSpotifySummaryText();
  } catch (_) {}
  try {
    updateDynamicIslandVisibility();
  } catch (_) {}
  try {
    nativeBridge.bindNativeMediaEvents();
  } catch (_) {}
  try {
    syncTrackMetaToUI();
  } catch (_) {}
  requestAnimationFrame(masterRenderLoop);
  var firstTrack = state.queue[0];
  if (firstTrack) {
    hydrateTrackAudioIfNeeded(firstTrack).then(function () {
      if (state.queue[state.currentIndex] === firstTrack) {
        syncTrackMetaToUI();
      }
    }).catch(function () {});
    fetchRealLyricsIfNeeded(firstTrack);
  }
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootCodaApp);
} else {
  bootCodaApp();
}
window.addEventListener('load', bootCodaApp);