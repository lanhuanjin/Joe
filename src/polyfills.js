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
