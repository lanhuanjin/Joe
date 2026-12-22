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


//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));


function _regeneratorValues(e) { if (null != e) { var t = e["function" == typeof Symbol && Symbol.iterator || "@@iterator"], r = 0; if (t) return t.call(e); if ("function" == typeof e.next) return e; if (!isNaN(e.length)) return { next: function next() { return e && r >= e.length && (e = void 0), { value: e && e[r++], done: !e }; } }; } throw new TypeError(typeof e + " is not iterable"); }
function _callSpread(a, e, l) { return a.apply(e, l); }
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
              album: track.album || 'JoeFree Music',
              source: track.source || '聚合音源',
              audioUrl: track.audioUrl || '',
              artwork: artworkDataUrl || track.cover || '',
              positionMs: Math.round((state.currentTime || 0) * 1000),
              duration: Math.round((state.duration || track.duration || track.originDuration || 210) * 1000),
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
  httpGet: function httpGet(url, timeoutMs, headers) {
    var _this4 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4() {
      return _regenerator().w(function (_context4) {
        while (1) switch (_context4.n) {
          case 0:
            return _context4.a(2, _this4.httpRequest({
              url: url,
              method: 'GET',
              timeoutMs: timeoutMs || 9000,
              headers: headers || {}
            }));
        }
      }, _callee4);
    }))();
  },
  httpRequest: function httpRequest(opts) {
    var _this5 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5() {
      var plugin, fn, _t4;
      return _regenerator().w(function (_context5) {
        while (1) switch (_context5.p = _context5.n) {
          case 0:
            plugin = _this5.getPlugin();
            if (plugin) {
              _context5.n = 1;
              break;
            }
            return _context5.a(2, null);
          case 1:
            fn = plugin.httpRequest || plugin.httpGet;
            if (!(typeof fn !== 'function')) {
              _context5.n = 2;
              break;
            }
            return _context5.a(2, null);
          case 2:
            _context5.p = 2;
            _context5.n = 3;
            return fn.call(plugin, {
              url: opts.url,
              method: opts.method || 'GET',
              body: opts.body || '',
              binary: !!opts.binary,
              timeoutMs: opts.timeoutMs || 9000,
              headers: opts.headers || {}
            });
          case 3:
            return _context5.a(2, _context5.v);
          case 4:
            _context5.p = 4;
            _t4 = _context5.v;
            return _context5.a(2, null);
        }
      }, _callee5, null, [[2, 4]]);
    }))();
  },
  openWebAuth: function openWebAuth(url, cookieDomain, title) {
    var _this6 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6() {
      var plugin, _t5;
      return _regenerator().w(function (_context6) {
        while (1) switch (_context6.p = _context6.n) {
          case 0:
            plugin = _this6.getPlugin();
            if (!(!plugin || typeof plugin.openWebAuth !== 'function')) {
              _context6.n = 1;
              break;
            }
            return _context6.a(2, null);
          case 1:
            _context6.p = 1;
            _context6.n = 2;
            return plugin.openWebAuth({
              url: url,
              cookieDomain: cookieDomain || url,
              title: title || '官方账号登录'
            });
          case 2:
            return _context6.a(2, _context6.v);
          case 3:
            _context6.p = 3;
            _t5 = _context6.v;
            return _context6.a(2, null);
        }
      }, _callee6, null, [[1, 3]]);
    }))();
  },
  moveToBackground: function moveToBackground() {
    var _this7 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7() {
      var plugin, _t6;
      return _regenerator().w(function (_context7) {
        while (1) switch (_context7.p = _context7.n) {
          case 0:
            plugin = _this7.getPlugin();
            if (!(!plugin || typeof plugin.moveToBackground !== 'function')) {
              _context7.n = 1;
              break;
            }
            return _context7.a(2);
          case 1:
            _context7.p = 1;
            _context7.n = 2;
            return plugin.moveToBackground();
          case 2:
            _context7.n = 4;
            break;
          case 3:
            _context7.p = 3;
            _t6 = _context7.v;
          case 4:
            return _context7.a(2);
        }
      }, _callee7, null, [[1, 3]]);
    }))();
  },
  getAppVersion: function getAppVersion() {
    var _this8 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8() {
      var plugin, res, _t7;
      return _regenerator().w(function (_context8) {
        while (1) switch (_context8.p = _context8.n) {
          case 0:
            plugin = _this8.getPlugin();
            if (!(!plugin || typeof plugin.getAppVersion !== 'function')) {
              _context8.n = 1;
              break;
            }
            return _context8.a(2, {
              versionName: '1.0.13',
              versionCode: 25,
              isWebPreview: true
            });
          case 1:
            _context8.p = 1;
            _context8.n = 2;
            return plugin.getAppVersion();
          case 2:
            res = _context8.v;
            return _context8.a(2, {
              versionName: res && res.versionName || '1.0.13',
              versionCode: Number(res && res.versionCode || 25),
              isWebPreview: false
            });
          case 3:
            _context8.p = 3;
            _t7 = _context8.v;
            return _context8.a(2, {
              versionName: '1.0.13',
              versionCode: 25,
              isWebPreview: false
            });
        }
      }, _callee8, null, [[1, 3]]);
    }))();
  },
  openDeveloperSettings: function openDeveloperSettings(highlight) {
    var _this9 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9() {
      var plugin, _t8;
      return _regenerator().w(function (_context9) {
        while (1) switch (_context9.p = _context9.n) {
          case 0:
            plugin = _this9.getPlugin();
            if (!(!plugin || typeof plugin.openDeveloperSettings !== 'function')) {
              _context9.n = 1;
              break;
            }
            return _context9.a(2, false);
          case 1:
            _context9.p = 1;
            _context9.n = 2;
            return plugin.openDeveloperSettings({
              highlight: highlight || ''
            });
          case 2:
            return _context9.a(2, true);
          case 3:
            _context9.p = 3;
            _t8 = _context9.v;
            return _context9.a(2, false);
        }
      }, _callee9, null, [[1, 3]]);
    }))();
  },
  finishShizukuSession: function finishShizukuSession(disableDeveloperOptions) {
    var _this0 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee0() {
      var plugin, _t9;
      return _regenerator().w(function (_context0) {
        while (1) switch (_context0.p = _context0.n) {
          case 0:
            plugin = _this0.getPlugin();
            if (!(!plugin || typeof plugin.finishShizukuSession !== 'function')) {
              _context0.n = 1;
              break;
            }
            return _context0.a(2, {
              ok: false,
              message: '请在安卓端使用此功能'
            });
          case 1:
            _context0.p = 1;
            _context0.n = 2;
            return plugin.finishShizukuSession({
              disableDeveloperOptions: disableDeveloperOptions !== false
            });
          case 2:
            return _context0.a(2, _context0.v);
          case 3:
            _context0.p = 3;
            _t9 = _context0.v;
            return _context0.a(2, {
              ok: false,
              message: _t9 && _t9.message || '关闭调试开关失败'
            });
        }
      }, _callee0, null, [[1, 3]]);
    }))();
  },
  openShizukuApp: function openShizukuApp() {
    var _this1 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee1() {
      var plugin, res, _t0;
      return _regenerator().w(function (_context1) {
        while (1) switch (_context1.p = _context1.n) {
          case 0:
            plugin = _this1.getPlugin();
            if (!(!plugin || typeof plugin.openShizukuApp !== 'function')) {
              _context1.n = 1;
              break;
            }
            return _context1.a(2, false);
          case 1:
            _context1.p = 1;
            _context1.n = 2;
            return plugin.openShizukuApp();
          case 2:
            res = _context1.v;
            return _context1.a(2, !!(res && res.launched));
          case 3:
            _context1.p = 3;
            _t0 = _context1.v;
            return _context1.a(2, false);
        }
      }, _callee1, null, [[1, 3]]);
    }))();
  },
  bindSpectrumFrame: function bindSpectrumFrame(cb) {
    var plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('spectrumFrame', function (evt) {
        if (typeof cb === 'function') cb(evt || {});
      });
    } catch (_) {}
  },
  getOriginIslandStatus: function getOriginIslandStatus() {
    var _this10 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee10() {
      var plugin, _t1;
      return _regenerator().w(function (_context10) {
        while (1) switch (_context10.p = _context10.n) {
          case 0:
            plugin = _this10.getPlugin();
            if (!(!plugin || typeof plugin.getOriginIslandStatus !== 'function')) {
              _context10.n = 1;
              break;
            }
            return _context10.a(2, {
              supported: false,
              enabled: false,
              registered: false,
              shizukuRunning: false,
              shizukuGranted: false
            });
          case 1:
            _context10.p = 1;
            _context10.n = 2;
            return plugin.getOriginIslandStatus();
          case 2:
            return _context10.a(2, _context10.v);
          case 3:
            _context10.p = 3;
            _t1 = _context10.v;
            return _context10.a(2, {
              supported: false,
              enabled: false,
              registered: false,
              shizukuRunning: false,
              shizukuGranted: false
            });
        }
      }, _callee10, null, [[1, 3]]);
    }))();
  },
  toggleOriginOsNativeIsland: function toggleOriginOsNativeIsland(enabled) {
    var _this11 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee11() {
      var plugin, _t10;
      return _regenerator().w(function (_context11) {
        while (1) switch (_context11.p = _context11.n) {
          case 0:
            plugin = _this11.getPlugin();
            if (!(!plugin || typeof plugin.toggleOriginOsNativeIsland !== 'function')) {
              _context11.n = 1;
              break;
            }
            return _context11.a(2, {
              ok: false,
              enabled: false,
              message: '请在安卓 vivo / iQOO OriginOS 设备上使用'
            });
          case 1:
            _context11.p = 1;
            _context11.n = 2;
            return plugin.toggleOriginOsNativeIsland({
              enabled: !!enabled
            });
          case 2:
            return _context11.a(2, _context11.v);
          case 3:
            _context11.p = 3;
            _t10 = _context11.v;
            return _context11.a(2, {
              ok: false,
              enabled: false,
              message: _t10 && _t10.message || '注册失败'
            });
        }
      }, _callee11, null, [[1, 3]]);
    }))();
  },
  updateLiveLyric: function updateLiveLyric(lyricText) {
    var plugin = this.getPlugin();
    if (!plugin || typeof plugin.updateLiveLyric !== 'function') return;
    try {
      plugin.updateLiveLyric({
        lyric: String(lyricText || '').slice(0, 80)
      });
    } catch (_) {}
  },
  setTrackLiked: function setTrackLiked(liked) {
    var _this12 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee12() {
      var plugin, _t11;
      return _regenerator().w(function (_context12) {
        while (1) switch (_context12.p = _context12.n) {
          case 0:
            plugin = _this12.getPlugin();
            if (!(!plugin || typeof plugin.nativeSetLiked !== 'function')) {
              _context12.n = 1;
              break;
            }
            return _context12.a(2);
          case 1:
            _context12.p = 1;
            _context12.n = 2;
            return plugin.nativeSetLiked({
              liked: !!liked
            });
          case 2:
            _context12.n = 4;
            break;
          case 3:
            _context12.p = 3;
            _t11 = _context12.v;
          case 4:
            return _context12.a(2);
        }
      }, _callee12, null, [[1, 3]]);
    }))();
  },
  setPlayMode: function setPlayMode(mode) {
    var _this13 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee13() {
      var plugin, _t12;
      return _regenerator().w(function (_context13) {
        while (1) switch (_context13.p = _context13.n) {
          case 0:
            plugin = _this13.getPlugin();
            if (!(!plugin || typeof plugin.nativeSetPlayMode !== 'function')) {
              _context13.n = 1;
              break;
            }
            return _context13.a(2);
          case 1:
            _context13.p = 1;
            _context13.n = 2;
            return plugin.nativeSetPlayMode({
              mode: String(mode || 'loop')
            });
          case 2:
            _context13.n = 4;
            break;
          case 3:
            _context13.p = 3;
            _t12 = _context13.v;
          case 4:
            return _context13.a(2);
        }
      }, _callee13, null, [[1, 3]]);
    }))();
  },
  clearPreloadedNext: function clearPreloadedNext() {
    var _this14 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee14() {
      var plugin, _t13;
      return _regenerator().w(function (_context14) {
        while (1) switch (_context14.p = _context14.n) {
          case 0:
            plugin = _this14.getPlugin();
            if (!(!plugin || typeof plugin.nativeClearPreload !== 'function')) {
              _context14.n = 1;
              break;
            }
            return _context14.a(2);
          case 1:
            _context14.p = 1;
            _context14.n = 2;
            return plugin.nativeClearPreload();
          case 2:
            _context14.n = 4;
            break;
          case 3:
            _context14.p = 3;
            _t13 = _context14.v;
          case 4:
            return _context14.a(2);
        }
      }, _callee14, null, [[1, 3]]);
    }))();
  },
  setSmartTransition: function setSmartTransition(sec) {
    var _this15 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee15() {
      var plugin, _t14;
      return _regenerator().w(function (_context15) {
        while (1) switch (_context15.p = _context15.n) {
          case 0:
            plugin = _this15.getPlugin();
            if (!(!plugin || typeof plugin.setSmartTransition !== 'function')) {
              _context15.n = 1;
              break;
            }
            return _context15.a(2);
          case 1:
            _context15.p = 1;
            _context15.n = 2;
            return plugin.setSmartTransition({
              durationSec: Math.max(-1, Math.min(12, Number(sec || 0)))
            });
          case 2:
            _context15.n = 4;
            break;
          case 3:
            _context15.p = 3;
            _t14 = _context15.v;
          case 4:
            return _context15.a(2);
        }
      }, _callee15, null, [[1, 3]]);
    }))();
  },
  preloadNextNativeTrack: function preloadNextNativeTrack(track, url) {
    var _this16 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee16() {
      var plugin, durSec, _t15;
      return _regenerator().w(function (_context16) {
        while (1) switch (_context16.p = _context16.n) {
          case 0:
            plugin = _this16.getPlugin();
            if (!(!plugin || typeof plugin.nativePreloadNextTrack !== 'function' || !track || !url)) {
              _context16.n = 1;
              break;
            }
            return _context16.a(2);
          case 1:
            _context16.p = 1;
            durSec = Number(track.duration || track.originDuration || 210);
            _context16.n = 2;
            return plugin.nativePreloadNextTrack({
              id: track.id,
              title: track.title,
              artist: track.artist || '',
              album: track.album || 'JoeFree Music',
              url: url,
              artwork: track.cover && /^https?:\/\//.test(track.cover) ? track.cover : '',
              referer: track.audioReferer || '',
              userAgent: track.audioUserAgent || '',
              durationMs: Math.max(10000, Math.round(durSec * 1000))
            });
          case 2:
            _context16.n = 4;
            break;
          case 3:
            _context16.p = 3;
            _t15 = _context16.v;
          case 4:
            return _context16.a(2);
        }
      }, _callee16, null, [[1, 3]]);
    }))();
  },
  syncNativeQueue: function syncNativeQueue(queue, currentIndex, playMode, accounts, preferredQuality) {
    var _this17 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee17() {
      var plugin, total, curIdx, MAX_NATIVE_Q, start, end, slice, i, t, durSec, neAcc, qqAcc, payload, _t16;
      return _regenerator().w(function (_context17) {
        while (1) switch (_context17.p = _context17.n) {
          case 0:
            plugin = _this17.getPlugin();
            if (!(!plugin || typeof plugin.nativeSyncQueue !== 'function' || !Array.isArray(queue) || !queue.length)) {
              _context17.n = 1;
              break;
            }
            return _context17.a(2);
          case 1:
            _context17.p = 1;
            total = queue.length;
            curIdx = Math.max(0, Math.min(total - 1, Number(currentIndex || 0)));
            MAX_NATIVE_Q = 220;
            start = 0;
            end = total;
            if (total > MAX_NATIVE_Q) {
              start = Math.max(0, curIdx - 60);
              end = Math.min(total, start + MAX_NATIVE_Q);
              start = Math.max(0, end - MAX_NATIVE_Q);
            }
            slice = [];
            i = start;
          case 2:
            if (!(i < end)) {
              _context17.n = 5;
              break;
            }
            t = queue[i];
            if (!(!t || !t.id)) {
              _context17.n = 3;
              break;
            }
            return _context17.a(3, 4);
          case 3:
            if (typeof applyUserPinToTrack === 'function') applyUserPinToTrack(t);
            durSec = Number(t.duration || t.originDuration || 210);
            slice.push({
              id: String(t.id),
              title: String(t.title || 'JoeFree'),
              artist: String(t.artist || ''),
              album: String(t.album || 'JoeFree Music'),
              artwork: t.cover && /^https?:\/\//.test(t.cover) ? t.cover : '',
              durationMs: Math.max(10000, Math.round(durSec * 1000)),
              provider: String(t.pinnedProvider || t.provider || ''),
              providerTrackId: String(t.pinnedTrackId || t.providerTrackId || ''),
              neteaseId: String(t.neteaseId || ''),
              jooxId: String(t.jooxId || ''),
              tencentId: String(t.tencentId || ''),
              tencentMid: String(t.tencentMid || ''),
              bvid: String(t.bvid || ''),
              audioUrl: t.audioUrl && /^https?:\/\//.test(t.audioUrl) ? t.audioUrl : '',
              referer: String(t.audioReferer || ''),
              userAgent: String(t.audioUserAgent || ''),
              liked: !!t.liked,
              isLocal: !!t.isLocal
            });
          case 4:
            i++;
            _context17.n = 2;
            break;
          case 5:
            neAcc = Array.isArray(accounts) ? accounts.find(function (a) {
              return a && a.id === 'netease' && a.connected && a.localToken;
            }) : null;
            qqAcc = Array.isArray(accounts) ? accounts.find(function (a) {
              return a && a.id === 'qqmusic' && a.connected && a.localToken;
            }) : null;
            payload = JSON.stringify({
              tracks: slice,
              currentIndex: Math.max(0, curIdx - start),
              playMode: playMode || 'loop',
              neteaseCookie: neAcc ? String(neAcc.localToken) : '',
              qqCookie: qqAcc ? String(qqAcc.localToken) : '',
              preferredQuality: String(preferredQuality || '320')
            });
            _context17.n = 6;
            return plugin.nativeSyncQueue({
              payload: payload
            });
          case 6:
            _context17.n = 8;
            break;
          case 7:
            _context17.p = 7;
            _t16 = _context17.v;
          case 8:
            return _context17.a(2);
        }
      }, _callee17, null, [[1, 7]]);
    }))();
  },
  getBatteryOptimizationStatus: function getBatteryOptimizationStatus() {
    var _this18 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee18() {
      var plugin, _t17;
      return _regenerator().w(function (_context18) {
        while (1) switch (_context18.p = _context18.n) {
          case 0:
            plugin = _this18.getPlugin();
            if (!(!plugin || typeof plugin.getBatteryOptimizationStatus !== 'function')) {
              _context18.n = 1;
              break;
            }
            return _context18.a(2, {
              ignoring: true,
              manufacturer: ''
            });
          case 1:
            _context18.p = 1;
            _context18.n = 2;
            return plugin.getBatteryOptimizationStatus();
          case 2:
            return _context18.a(2, _context18.v);
          case 3:
            _context18.p = 3;
            _t17 = _context18.v;
            return _context18.a(2, {
              ignoring: false,
              manufacturer: ''
            });
        }
      }, _callee18, null, [[1, 3]]);
    }))();
  },
  requestIgnoreBatteryOptimizations: function requestIgnoreBatteryOptimizations() {
    var _this19 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee19() {
      var plugin, _t18;
      return _regenerator().w(function (_context19) {
        while (1) switch (_context19.p = _context19.n) {
          case 0:
            plugin = _this19.getPlugin();
            if (!(!plugin || typeof plugin.requestIgnoreBatteryOptimizations !== 'function')) {
              _context19.n = 1;
              break;
            }
            return _context19.a(2, {
              ignoring: false,
              opened: false
            });
          case 1:
            _context19.p = 1;
            _context19.n = 2;
            return plugin.requestIgnoreBatteryOptimizations();
          case 2:
            return _context19.a(2, _context19.v);
          case 3:
            _context19.p = 3;
            _t18 = _context19.v;
            return _context19.a(2, {
              ignoring: false,
              opened: false
            });
        }
      }, _callee19, null, [[1, 3]]);
    }))();
  },
  setNotificationStyle: function setNotificationStyle(style) {
    var _this20 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee20() {
      var plugin, _t19;
      return _regenerator().w(function (_context20) {
        while (1) switch (_context20.p = _context20.n) {
          case 0:
            plugin = _this20.getPlugin();
            if (!(!plugin || typeof plugin.setNotificationStyle !== 'function')) {
              _context20.n = 1;
              break;
            }
            return _context20.a(2, {
              style: style || 'auto',
              isVivo: false
            });
          case 1:
            _context20.p = 1;
            _context20.n = 2;
            return plugin.setNotificationStyle({
              style: style || 'auto'
            });
          case 2:
            return _context20.a(2, _context20.v);
          case 3:
            _context20.p = 3;
            _t19 = _context20.v;
            return _context20.a(2, {
              style: style || 'auto',
              isVivo: false
            });
        }
      }, _callee20, null, [[1, 3]]);
    }))();
  },
  getNotificationStyle: function getNotificationStyle() {
    var _this21 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee21() {
      var plugin, _t20;
      return _regenerator().w(function (_context21) {
        while (1) switch (_context21.p = _context21.n) {
          case 0:
            plugin = _this21.getPlugin();
            if (!(!plugin || typeof plugin.getNotificationStyle !== 'function')) {
              _context21.n = 1;
              break;
            }
            return _context21.a(2, {
              style: 'auto',
              isVivo: false
            });
          case 1:
            _context21.p = 1;
            _context21.n = 2;
            return plugin.getNotificationStyle();
          case 2:
            return _context21.a(2, _context21.v);
          case 3:
            _context21.p = 3;
            _t20 = _context21.v;
            return _context21.a(2, {
              style: 'auto',
              isVivo: false
            });
        }
      }, _callee21, null, [[1, 3]]);
    }))();
  },
  canUseNativeExoPlayer: function canUseNativeExoPlayer() {
    var plugin = this.getPlugin();
    return !!(this.isNativeAndroid() && plugin && typeof plugin.nativePlayTrack === 'function');
  },
  playNativeTrack: function playNativeTrack(track, url, startPosSec, volume, clientSeq) {
    var _this22 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee22() {
      var plugin, durSec, _t21;
      return _regenerator().w(function (_context22) {
        while (1) switch (_context22.p = _context22.n) {
          case 0:
            plugin = _this22.getPlugin();
            if (!(!plugin || typeof plugin.nativePlayTrack !== 'function')) {
              _context22.n = 1;
              break;
            }
            return _context22.a(2, false);
          case 1:
            _context22.p = 1;
            durSec = Number(track.duration || track.originDuration || state.duration || 210);
            _context22.n = 2;
            return plugin.nativePlayTrack({
              id: track.id,
              title: track.title,
              artist: track.artist || '',
              album: track.album || 'JoeFree Music',
              url: url,
              artwork: track.cover && /^https?:\/\//.test(track.cover) ? track.cover : '',
              referer: track.audioReferer || '',
              userAgent: track.audioUserAgent || '',
              startPositionMs: Math.max(0, Math.round((startPosSec || 0) * 1000)),
              durationMs: Math.max(10000, Math.round(durSec * 1000)),
              volume: Math.max(0, Math.min(1, volume == null ? 1.0 : volume)),
              liked: !!track.liked,
              clientSeq: Number(clientSeq || 0)
            });
          case 2:
            return _context22.a(2, true);
          case 3:
            _context22.p = 3;
            _t21 = _context22.v;
            return _context22.a(2, false);
        }
      }, _callee22, null, [[1, 3]]);
    }))();
  },
  setNativePlaying: function setNativePlaying(playing, clientSeq) {
    var _this23 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee23() {
      var plugin, res, _t22;
      return _regenerator().w(function (_context23) {
        while (1) switch (_context23.p = _context23.n) {
          case 0:
            plugin = _this23.getPlugin();
            if (!(!plugin || typeof plugin.nativeSetPlaying !== 'function')) {
              _context23.n = 1;
              break;
            }
            return _context23.a(2, {
              serviceAlive: false,
              accepted: false
            });
          case 1:
            _context23.p = 1;
            _context23.n = 2;
            return plugin.nativeSetPlaying({
              isPlaying: !!playing,
              clientSeq: Number(clientSeq || 0)
            });
          case 2:
            res = _context23.v;
            return _context23.a(2, res || {
              serviceAlive: true,
              accepted: true
            });
          case 3:
            _context23.p = 3;
            _t22 = _context23.v;
            return _context23.a(2, {
              serviceAlive: false,
              accepted: false
            });
        }
      }, _callee23, null, [[1, 3]]);
    }))();
  },
  getPlaybackSnapshot: function getPlaybackSnapshot() {
    var _this24 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee24() {
      var plugin, _t23;
      return _regenerator().w(function (_context24) {
        while (1) switch (_context24.p = _context24.n) {
          case 0:
            plugin = _this24.getPlugin();
            if (!(!plugin || typeof plugin.getPlaybackSnapshot !== 'function')) {
              _context24.n = 1;
              break;
            }
            return _context24.a(2, null);
          case 1:
            _context24.p = 1;
            _context24.n = 2;
            return plugin.getPlaybackSnapshot();
          case 2:
            return _context24.a(2, _context24.v);
          case 3:
            _context24.p = 3;
            _t23 = _context24.v;
            return _context24.a(2, null);
        }
      }, _callee24, null, [[1, 3]]);
    }))();
  },
  getSafeAreaInsets: function getSafeAreaInsets() {
    var _this25 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee25() {
      var plugin, _t24;
      return _regenerator().w(function (_context25) {
        while (1) switch (_context25.p = _context25.n) {
          case 0:
            plugin = _this25.getPlugin();
            if (!(!plugin || typeof plugin.getSafeAreaInsets !== 'function')) {
              _context25.n = 1;
              break;
            }
            return _context25.a(2, null);
          case 1:
            _context25.p = 1;
            _context25.n = 2;
            return plugin.getSafeAreaInsets();
          case 2:
            return _context25.a(2, _context25.v);
          case 3:
            _context25.p = 3;
            _t24 = _context25.v;
            return _context25.a(2, null);
        }
      }, _callee25, null, [[1, 3]]);
    }))();
  },
  setDisplayFpsMode: function setDisplayFpsMode(mode) {
    var _this26 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee26() {
      var plugin, _t25;
      return _regenerator().w(function (_context26) {
        while (1) switch (_context26.p = _context26.n) {
          case 0:
            plugin = _this26.getPlugin();
            if (!(!plugin || typeof plugin.setDisplayFpsMode !== 'function')) {
              _context26.n = 1;
              break;
            }
            return _context26.a(2, null);
          case 1:
            _context26.p = 1;
            _context26.n = 2;
            return plugin.setDisplayFpsMode({
              mode: String(mode || 'max')
            });
          case 2:
            return _context26.a(2, _context26.v);
          case 3:
            _context26.p = 3;
            _t25 = _context26.v;
            return _context26.a(2, null);
        }
      }, _callee26, null, [[1, 3]]);
    }))();
  },
  setSystemBarTheme: function setSystemBarTheme(isLight) {
    var _this27 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee27() {
      var plugin, _t26;
      return _regenerator().w(function (_context27) {
        while (1) switch (_context27.p = _context27.n) {
          case 0:
            plugin = _this27.getPlugin();
            if (!(!plugin || typeof plugin.setSystemBarTheme !== 'function')) {
              _context27.n = 1;
              break;
            }
            return _context27.a(2);
          case 1:
            _context27.p = 1;
            _context27.n = 2;
            return plugin.setSystemBarTheme({
              isLight: !!isLight
            });
          case 2:
            _context27.n = 4;
            break;
          case 3:
            _context27.p = 3;
            _t26 = _context27.v;
          case 4:
            return _context27.a(2);
        }
      }, _callee27, null, [[1, 3]]);
    }))();
  },
  seekNativeTo: function seekNativeTo(sec) {
    var _this28 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee28() {
      var plugin, _t27;
      return _regenerator().w(function (_context28) {
        while (1) switch (_context28.p = _context28.n) {
          case 0:
            plugin = _this28.getPlugin();
            if (!(!plugin || typeof plugin.nativeSeekTo !== 'function')) {
              _context28.n = 1;
              break;
            }
            return _context28.a(2);
          case 1:
            _context28.p = 1;
            _context28.n = 2;
            return plugin.nativeSeekTo({
              positionMs: Math.max(0, Math.round((sec || 0) * 1000))
            });
          case 2:
            _context28.n = 4;
            break;
          case 3:
            _context28.p = 3;
            _t27 = _context28.v;
          case 4:
            return _context28.a(2);
        }
      }, _callee28, null, [[1, 3]]);
    }))();
  },
  stopNative: function stopNative() {
    var _this29 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee29() {
      var plugin, _t28;
      return _regenerator().w(function (_context29) {
        while (1) switch (_context29.p = _context29.n) {
          case 0:
            plugin = _this29.getPlugin();
            if (!(!plugin || typeof plugin.nativeStop !== 'function')) {
              _context29.n = 1;
              break;
            }
            return _context29.a(2);
          case 1:
            _context29.p = 1;
            _context29.n = 2;
            return plugin.nativeStop();
          case 2:
            _context29.n = 4;
            break;
          case 3:
            _context29.p = 3;
            _t28 = _context29.v;
          case 4:
            return _context29.a(2);
        }
      }, _callee29, null, [[1, 3]]);
    }))();
  },
  bindPlaybackTick: function bindPlaybackTick(cb) {
    var plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('playbackTick', function (evt) {
        if (typeof cb === 'function') cb(evt || {});
      });
    } catch (_) {}
  },
  haptic: function haptic(style) {
    var plugin = this.getPlugin();
    if (plugin && typeof plugin.hapticFeedback === 'function') {
      try {
        plugin.hapticFeedback({
          style: style || 'click'
        });
        return;
      } catch (_) {}
    }
    try {
      if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
        navigator.vibrate(style === 'tick' ? 8 : 14);
      }
    } catch (_) {}
  },
  openExternalUrl: function openExternalUrl(url) {
    var _this30 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee30() {
      var plugin, _t29;
      return _regenerator().w(function (_context30) {
        while (1) switch (_context30.p = _context30.n) {
          case 0:
            plugin = _this30.getPlugin();
            if (!(plugin && typeof plugin.openExternalUrl === 'function')) {
              _context30.n = 4;
              break;
            }
            _context30.p = 1;
            _context30.n = 2;
            return plugin.openExternalUrl({
              url: url
            });
          case 2:
            return _context30.a(2, true);
          case 3:
            _context30.p = 3;
            _t29 = _context30.v;
          case 4:
            try {
              window.open(url, '_blank');
            } catch (_) {}
            return _context30.a(2, false);
        }
      }, _callee30, null, [[1, 3]]);
    }))();
  },
  pickAndInstallLocalApk: function pickAndInstallLocalApk() {
    var _this31 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee31() {
      var plugin;
      return _regenerator().w(function (_context31) {
        while (1) switch (_context31.n) {
          case 0:
            plugin = _this31.getPlugin();
            if (!(!plugin || typeof plugin.pickAndInstallLocalApk !== 'function')) {
              _context31.n = 1;
              break;
            }
            return _context31.a(2, null);
          case 1:
            _context31.n = 2;
            return plugin.pickAndInstallLocalApk();
          case 2:
            return _context31.a(2, _context31.v);
        }
      }, _callee31);
    }))();
  },
  saveUserDataBackup: function saveUserDataBackup(key, payload) {
    var _this32 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee32() {
      var plugin, _t30;
      return _regenerator().w(function (_context32) {
        while (1) switch (_context32.p = _context32.n) {
          case 0:
            plugin = _this32.getPlugin();
            if (!(!plugin || typeof plugin.saveUserDataBackup !== 'function')) {
              _context32.n = 1;
              break;
            }
            return _context32.a(2);
          case 1:
            _context32.p = 1;
            _context32.n = 2;
            return plugin.saveUserDataBackup({
              key: key || 'vault_v1',
              payload: String(payload || '')
            });
          case 2:
            _context32.n = 4;
            break;
          case 3:
            _context32.p = 3;
            _t30 = _context32.v;
          case 4:
            return _context32.a(2);
        }
      }, _callee32, null, [[1, 3]]);
    }))();
  },
  loadUserDataBackup: function loadUserDataBackup(key) {
    var _this33 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee33() {
      var plugin, res, _t31;
      return _regenerator().w(function (_context33) {
        while (1) switch (_context33.p = _context33.n) {
          case 0:
            plugin = _this33.getPlugin();
            if (!(!plugin || typeof plugin.loadUserDataBackup !== 'function')) {
              _context33.n = 1;
              break;
            }
            return _context33.a(2, '');
          case 1:
            _context33.p = 1;
            _context33.n = 2;
            return plugin.loadUserDataBackup({
              key: key || 'vault_v1'
            });
          case 2:
            res = _context33.v;
            return _context33.a(2, res && res.payload ? String(res.payload) : '');
          case 3:
            _context33.p = 3;
            _t31 = _context33.v;
            return _context33.a(2, '');
        }
      }, _callee33, null, [[1, 3]]);
    }))();
  },
  saveQrAndLaunchApp: function saveQrAndLaunchApp(opts) {
    var _this34 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee34() {
      var plugin, _t32;
      return _regenerator().w(function (_context34) {
        while (1) switch (_context34.p = _context34.n) {
          case 0:
            plugin = _this34.getPlugin();
            if (!(!plugin || typeof plugin.saveQrAndLaunchApp !== 'function')) {
              _context34.n = 1;
              break;
            }
            return _context34.a(2, null);
          case 1:
            _context34.p = 1;
            _context34.n = 2;
            return plugin.saveQrAndLaunchApp({
              packageName: opts.packageName || '',
              fallbackPackage: opts.fallbackPackage || '',
              base64Png: opts.base64Png || '',
              deepLink: opts.deepLink || ''
            });
          case 2:
            return _context34.a(2, _context34.v);
          case 3:
            _context34.p = 3;
            _t32 = _context34.v;
            return _context34.a(2, null);
        }
      }, _callee34, null, [[1, 3]]);
    }))();
  },
  downloadAndInstallApk: function downloadAndInstallApk(url) {
    var _this35 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee35() {
      var plugin;
      return _regenerator().w(function (_context35) {
        while (1) switch (_context35.n) {
          case 0:
            plugin = _this35.getPlugin();
            if (!(!plugin || typeof plugin.downloadAndInstallApk !== 'function')) {
              _context35.n = 1;
              break;
            }
            return _context35.a(2, null);
          case 1:
            _context35.n = 2;
            return plugin.downloadAndInstallApk({
              url: url
            });
          case 2:
            return _context35.a(2, _context35.v);
        }
      }, _callee35);
    }))();
  },
  bindUpdateProgress: function bindUpdateProgress(cb) {
    var plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('updateProgress', function (evt) {
        if (typeof cb === 'function') cb(evt || {});
      });
    } catch (_) {}
  },
  saveAudioFile: function saveAudioFile(filename, mimeType, base64Data) {
    var _this36 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee36() {
      var plugin, _t33;
      return _regenerator().w(function (_context36) {
        while (1) switch (_context36.p = _context36.n) {
          case 0:
            plugin = _this36.getPlugin();
            if (!(!plugin || typeof plugin.saveAudioFile !== 'function')) {
              _context36.n = 1;
              break;
            }
            return _context36.a(2, null);
          case 1:
            _context36.p = 1;
            _context36.n = 2;
            return plugin.saveAudioFile({
              filename: filename,
              mimeType: mimeType,
              base64: base64Data
            });
          case 2:
            return _context36.a(2, _context36.v);
          case 3:
            _context36.p = 3;
            _t33 = _context36.v;
            return _context36.a(2, null);
        }
      }, _callee36, null, [[1, 3]]);
    }))();
  },
  bindNativeMediaEvents: function bindNativeMediaEvents() {
    var plugin = this.getPlugin();
    if (!plugin || typeof plugin.addListener !== 'function') return;
    try {
      plugin.addListener('mediaAction', function (evt) {
        var action = evt && evt.action;
        if (action === 'play' && !state.isPlaying) togglePlayPause();else if (action === 'pause' && state.isPlaying) togglePlayPause();else if (action === 'toggle') togglePlayPause();else if (action === 'next') playNextTrack(true);else if (action === 'prev') playPrevTrack();else if (action === 'toggleLike') toggleCurrentLike();else if (action === 'rehydrate') {
          var posSec = typeof evt.positionMs === 'number' && evt.positionMs >= 0 ? evt.positionMs / 1000 : state.currentTime || 0;
          rehydrateCurrentTrackPlayback(posSec, 'native-rehydrate');
        } else if (action === 'networkRestored') {
          var curTrack = state.queue[state.currentIndex];
          if (curTrack) curTrack._failedProviders = {};
          if (state.nativeExoErrored || state.nativeExoStalled) {
            var _posSec = typeof evt.positionMs === 'number' && evt.positionMs >= 0 ? evt.positionMs / 1000 : state.currentTime || 0;
            if (state.isPlaying) {
              rehydrateCurrentTrackPlayback(_posSec, 'network-restored');
            }
          }
        } else if (action === 'seek' && typeof evt.positionMs === 'number') {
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
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/6f/ea/f0/6feaf05d-1c45-a7ac-479e-f294d0ca4b70/8806197910472.jpg/500x500bb.jpg',
  tint: '#c8321e',
  secondary: '#5c2818',
  source: 'JOOX 亚太全球 320K',
  provider: 'joox',
  providerTrackId: '',
  audioUrl: '',
  searchQuery: 'Black G-DRAGON',
  duration: 204,
  originDuration: 204,
  isPreview: false,
  genre: 'kpop',
  energy: 'mid',
  liked: false,
  matchReason: '常听韩流精选 · 98% 契合',
  lyrics: []
}, {
  id: 'jay-wuding',
  title: '屋顶',
  artist: '周杰伦/温岚',
  album: '男女情歌对唱',
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/56/60/a8/5660a842-a60f-f4b1-f3ce-b347b9e97e75/dj.vlstgdwl.jpg/500x500bb.jpg',
  tint: '#2e6b4e',
  secondary: '#173829',
  source: '网易云全曲 320K',
  provider: 'netease',
  providerTrackId: '5257138',
  audioUrl: '',
  searchQuery: '屋顶 周杰伦',
  duration: 319,
  originDuration: 319,
  isPreview: false,
  genre: 'chinese',
  energy: 'chill',
  liked: false,
  matchReason: '全华语经典偏好 · 96% 契合',
  lyrics: []
}, {
  id: 'yoasobi-yoru',
  title: '夜に駆ける',
  artist: 'YOASOBI',
  album: 'THE BOOK',
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/fe/58/79/fe58795c-1628-230a-9ffe-300c04b6627c/194491717186.jpg/500x500bb.jpg',
  tint: '#be185d',
  secondary: '#4c0519',
  source: 'JOOX 亚太全球 320K',
  provider: 'joox',
  providerTrackId: '',
  audioUrl: '',
  searchQuery: 'YOASOBI 夜に駆ける',
  duration: 261,
  originDuration: 261,
  isPreview: false,
  genre: 'jpop',
  energy: 'high',
  liked: false,
  matchReason: '日本 J-Pop 热门必听 · 95% 契合',
  lyrics: []
}, {
  id: 'ts-cruel-summer',
  title: 'Cruel Summer',
  artist: 'Taylor Swift',
  album: 'Lover',
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/49/3d/ab/493dab54-f920-9043-6181-80993b8116c9/19UMGIM53909.rgb.jpg/500x500bb.jpg',
  tint: '#7c3aed',
  secondary: '#3b0764',
  source: 'JOOX 亚太全球 320K',
  provider: 'joox',
  providerTrackId: '',
  audioUrl: '',
  searchQuery: 'Cruel Summer Taylor Swift',
  duration: 178,
  originDuration: 178,
  isPreview: false,
  genre: 'ukus',
  energy: 'high',
  liked: false,
  matchReason: '美国 Billboard 热单 · 94% 契合',
  lyrics: []
}, {
  id: 'yonezu-lemon',
  title: 'Lemon',
  artist: '米津玄師',
  album: 'STRAY SHEEP',
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/86/b0/9d/86b09d63-367a-563a-1e24-d5d62c220ac8/jacket_SRCL09749B00Z_550.jpg/500x500bb.jpg',
  tint: '#0369a1',
  secondary: '#0f172a',
  source: '网易云全曲 320K',
  provider: 'netease',
  providerTrackId: '',
  audioUrl: '',
  searchQuery: '米津玄师 Lemon',
  duration: 256,
  originDuration: 256,
  isPreview: false,
  genre: 'jpop',
  energy: 'chill',
  liked: false,
  matchReason: '25% 跨语种精品探索',
  lyrics: []
}];

/* 六大音乐平台账号定义：严格初始全部未连接（无假默认已连接），酷狗概念版排首位并主推扫码登录 */
var DEFAULT_ACCOUNTS = [{
  id: 'soda',
  name: '汽水音乐',
  shortTag: '汽水',
  color: '#2fb888',
  secondary: '#164e63',
  featuredQr: false,
  connected: false,
  enabled: true,
  user: '',
  avatar: '',
  vipLabel: '',
  authMethod: '',
  localToken: '',
  playlistName: '汽水抖音热歌同步榜',
  query: '热门流行单曲'
}, {
  id: 'qqmusic',
  name: 'QQ 音乐',
  shortTag: 'QQ',
  color: '#22c55e',
  secondary: '#0b3c2d',
  featuredQr: false,
  connected: false,
  enabled: true,
  user: '',
  avatar: '',
  vipLabel: '',
  authMethod: '',
  localToken: '',
  playlistName: 'QQ臻品无损私藏歌单',
  query: '周杰伦 林俊杰'
}, {
  id: 'spotify',
  name: 'Spotify',
  shortTag: 'SP',
  color: '#22c55e',
  secondary: '#14532d',
  featuredQr: false,
  connected: false,
  enabled: false,
  user: '',
  avatar: '',
  vipLabel: '',
  authMethod: '',
  localToken: '',
  playlistName: 'Spotify Global Likes',
  query: 'Billboard Hot Pop'
}, {
  id: 'netease',
  name: '网易云音乐',
  shortTag: '网易',
  color: '#e11d48',
  secondary: '#5b1025',
  featuredQr: false,
  connected: false,
  enabled: true,
  user: '',
  avatar: '',
  vipLabel: '',
  authMethod: '',
  localToken: '',
  playlistName: '网易云红心与日推合集',
  query: '华语独立流行'
}, {
  id: 'kugou',
  name: '酷狗音乐',
  shortTag: '酷狗',
  color: '#3b82f6',
  secondary: '#172554',
  featuredQr: false,
  connected: false,
  enabled: true,
  user: '',
  avatar: '',
  vipLabel: '',
  authMethod: '',
  localToken: '',
  playlistName: '酷狗无损经典收藏',
  query: '陈奕迅 邓紫棋'
}, {
  id: 'kugou_concept',
  name: '酷狗概念版',
  shortTag: '概念',
  color: '#00d4ff',
  secondary: '#0e3a5c',
  featuredQr: true,
  connected: false,
  enabled: true,
  user: '',
  avatar: '',
  vipLabel: '',
  authMethod: '',
  localToken: '',
  playlistName: '酷狗概念版红心与概念日推',
  query: '华语流行 酷狗热歌'
}];

/* 内置 Apple Music 风格高清大封面精选歌单（挂接真实官方榜单 ID + 多歌手独立并发搜索，每张立出 20~30 首原唱） */
var CURATED_PLAYLISTS = [{
  id: 'curated-chinese-classic',
  title: '华语金曲原唱馆',
  desc: '实时华语热歌榜与周杰伦、陈奕迅、林俊杰经典原唱',
  badge: '华语精选',
  neteasePlaylistId: '3778678',
  queries: ['周杰伦', '陈奕迅', '林俊杰', '王力宏'],
  region: 'chinese',
  tint: '#2e6b4e',
  secondary: '#10291e',
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/56/60/a8/5660a842-a60f-f4b1-f3ce-b347b9e97e75/dj.vlstgdwl.jpg/500x500bb.jpg'
}, {
  id: 'curated-jpop-acg',
  title: '日音 J-Pop & ACG',
  desc: '日语官方热榜 · YOASOBI · 米津玄師 · 藤井風 · Ado',
  badge: '日音精选',
  neteasePlaylistId: '5059644681',
  queries: ['YOASOBI', '米津玄師', '藤井風', 'Ado'],
  region: 'jpop',
  tint: '#be185d',
  secondary: '#4c0519',
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/fe/58/79/fe58795c-1628-230a-9ffe-300c04b6627c/194491717186.jpg/500x500bb.jpg'
}, {
  id: 'curated-global-pop',
  title: '欧美流行与摇滚榜',
  desc: '欧美热歌榜 · Taylor Swift · Linkin Park · The Weeknd',
  badge: '欧美热单',
  neteasePlaylistId: '2809513713',
  queries: ['Taylor Swift', 'The Weeknd', 'Linkin Park', 'Coldplay'],
  region: 'ukus',
  tint: '#7c3aed',
  secondary: '#2e1065',
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/49/3d/ab/493dab54-f920-9043-6181-80993b8116c9/19UMGIM53909.rgb.jpg/500x500bb.jpg'
}, {
  id: 'curated-vinyl-night',
  title: '实时飙升与深夜氛围',
  desc: '每日飙升榜与 R&B、黑胶轻柔夜曲精选',
  badge: '飙升氛围',
  neteasePlaylistId: '19723756',
  queries: ['G-DRAGON', '方大同', 'keshi', '陈粒'],
  region: 'chill',
  tint: '#c8321e',
  secondary: '#451412',
  cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/6f/ea/f0/6feaf05d-1c45-a7ac-479e-f294d0ca4b70/8806197910472.jpg/500x500bb.jpg'
}];
var state = {
  activeTab: 0,
  tabHistory: [0],
  searchHistory: [],
  theme: 'dark',
  surfaceStyle: 'solid',
  // 'solid' | 'glass'
  nativeExoActive: false,
  nativeExoBuffering: false,
  nativeExoErrored: false,
  nativeExoEnded: false,
  nativeExoStalled: false,
  fpsMode: 'max',
  // '30' | '60' | 'max'
  rocketExhaustOn: true,
  originIslandNativeEnabled: false,
  lyricSweepMode: 'vocal',
  // 'vocal' (智能人声时长渐进) | 'solid' (整行清晰高亮)
  lyricOffsets: {},
  // { trackKey: offsetSec }
  volumeTier: 100,
  // 100 | 50 | 20
  actualGain: 1.0,
  playMode: 'loop',
  // 'loop' | 'one' | 'shuffle'
  isPlaying: false,
  fullPlayerOpen: false,
  lyricsViewOpen: false,
  lyricsImmersiveHidden: false,
  lyricsSpectrumEnabled: true,
  lyricTransEnabled: false,
  lyricTransLang: 'zh-CN',
  // 'zh-CN' | 'en' | 'ja' | 'ko' | 'fr' | 'es' | 'roma'
  lyricTranslating: false,
  notifStyle: 'auto',
  // 'auto' | 'custom_centered' | 'system_media'
  isScrubbing: false,
  currentTime: 0,
  duration: 204,
  vinylAngle: 0,
  heroFlightToken: 0,
  trackStartTimestamp: 0,
  activeLyricIndex: -1,
  selectedPluginFilter: 'ALL',
  lastSearchQuery: '',
  searchChannelPools: {},
  activeSearchViewList: [],
  searchChannelLoading: false,
  onlyOriginalFilter: true,
  preferredQuality: '320',
  // '999' | '740' | '320' | '192' | '128'
  librarySegment: 'ALL',
  libraryExpanded: false,
  sleepTimerMode: 0,
  // 0 | number(mins)
  sleepTimerEndTs: 0,
  sleepTimerStopAfterTrack: false,
  sleepLastMinutes: function () {
    try {
      var p = JSON.parse(localStorage.getItem('joefree_sleep_prefs_v1') || '{}');
      var m = parseInt(p.lastMinutes, 10);
      return isFinite(m) && m >= 1 && m <= 360 ? m : 20;
    } catch (_) {
      return 20;
    }
  }(),
  sleepFinishCurrentTrack: function () {
    try {
      var p = JSON.parse(localStorage.getItem('joefree_sleep_prefs_v1') || '{}');
      return p.finishTrack !== false;
    } catch (_) {
      return true;
    }
  }(),
  sleepSmartMode: function () {
    try {
      var p = JSON.parse(localStorage.getItem('joefree_sleep_prefs_v1') || '{}');
      return p.smartMode === true;
    } catch (_) {
      return false;
    }
  }(),
  smartTransitionSec: 0,
  // -1=AutoMix | 0=关闭 | 6 | 8 | 10 秒（支持随机与循环无缝衔接）
  discoverLoadingMore: false,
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
  likedTracks: [],
  localTracks: [],
  downloadedTracks: [],
  recentTracks: [],
  // 真实听歌档案（今日在线时长、近 7 天热听次数、本月听歌、年度 Replay 总结，双端持久化不丢失）
  listeningStats: {
    dailySeconds: {},
    hourBuckets: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    playLog: [],
    seededFromRecent: false
  },
  // JoeRec V3 短期会话意图上下文（最近 30 分钟实时情绪/歌手/语种漂移捕捉）
  sessionContext: [],
  customPlaylists: [],
  pinnedPlaylistIds: [],
  playlistOrder: [],
  libraryGridCols: function () {
    try {
      var c = parseInt(localStorage.getItem('joefree_lib_cols_v1') || '2', 10);
      return c === 3 || c === 4 ? c : 2;
    } catch (_) {
      return 2;
    }
  }(),
  libraryReorderMode: false,
  importedPlaylists: [],
  accountSyncedPlaylists: {},
  accountSyncedTrackCache: {},
  /* 单曲专属音源锁定字典：用户手动切换音源后永久绑定（跨列表/收藏/重启/升级均不回默认） */
  userPinnedSources: {},
  plugins: [{
    id: 'netease-direct',
    provider: 'netease',
    name: '网易云官方',
    desc: '几千万全曲风直连检索 · 320K 完整版',
    version: 'v3.0',
    enabled: true,
    url: 'https://music.163.com'
  }, {
    id: 'vkeys-qq',
    provider: 'tencent',
    name: 'QQ音乐',
    desc: '全华语正版曲库与精准同步 LRC 歌词',
    version: 'v2.4',
    enabled: true,
    url: 'https://api.vkeys.cn'
  }, {
    id: 'gd-joox',
    provider: 'joox',
    name: 'JOOX 亚太',
    desc: '港台华语 · 日本 J-Pop · 美国 · 韩流 320K',
    version: 'v2.6',
    enabled: true,
    url: 'https://music-api.gdstudio.xyz'
  }, {
    id: 'deezer-global',
    provider: 'deezer',
    name: 'Deezer 全球',
    desc: '欧美摇滚 · 电子 · 说唱 · 古典 · 影视原声',
    version: 'v2.5',
    enabled: true,
    url: 'https://api.deezer.com'
  }, {
    id: 'gd-bilibili',
    provider: 'bilibili',
    name: 'B站音乐',
    desc: '内置 B站直连高品纯音频 DASH（Live/ACG/翻唱）',
    version: 'v2.3',
    enabled: true,
    url: 'https://www.bilibili.com'
  }, {
    id: 'audius-global',
    provider: 'audius',
    name: 'Audius 全球',
    desc: '欧美独立音乐 · Remix · 纯音乐全曲流',
    version: 'v2.1',
    enabled: true,
    url: 'https://discoveryprovider.audius.co'
  }],
  accounts: DEFAULT_ACCOUNTS.map(function (a) {
    return Object.assign({}, a);
  }),
  /* JoeRec V2 协同图谱 + 隐式完播反馈 + Thompson Bandit 推荐画像（持久化于 localStorage） */
  tasteProfile: {
    artists: {
      'G-DRAGON': 8,
      'JENNIE': 7,
      '周杰伦': 8,
      'ROSÉ': 5,
      'Taylor Swift': 5,
      '陈粒': 4
    },
    artistStats: {},
    // { artist: { alpha: 1, beta: 1, lastTs: 0 } }
    genres: {
      kpop: 8,
      chinese: 8,
      ukus: 6,
      chill: 5,
      jpop: 4
    },
    periodArtists: {
      morning: {},
      afternoon: {},
      evening: {},
      night: {}
    },
    skippedIds: {},
    dislikedIds: {},
    lastUpdated: Date.now()
  }
};
function serializeTrackForVault(t) {
  if (!t) return null;
  return {
    id: t.id,
    title: t.title,
    artist: t.artist,
    album: t.album || '',
    cover: t.cover || '',
    tint: t.tint || '#c8321e',
    source: t.source || '聚合源',
    provider: t.provider || '',
    providerTrackId: t.providerTrackId || '',
    pinnedProvider: t.pinnedProvider || '',
    pinnedTrackId: t.pinnedTrackId || '',
    manualPinned: !!t.manualPinned,
    customPluginId: t.customPluginId || '',
    neteaseId: t.neteaseId || '',
    jooxId: t.jooxId || '',
    tencentId: t.tencentId || '',
    tencentMid: t.tencentMid || '',
    bvid: t.bvid || '',
    lyricId: t.lyricId || '',
    qualityTag: t.qualityTag || '',
    searchQuery: t.searchQuery || t.title + ' ' + (t.artist || '').split('/')[0],
    duration: t.duration || t.originDuration || 210,
    originDuration: t.originDuration || t.duration || 210,
    isPreview: false,
    genre: t.genre || 'global',
    liked: !!t.liked
  };
}
function buildVaultSnapshotJson() {
  var accMap = {};
  state.accounts.forEach(function (acc) {
    if (acc.connected && acc.localToken || typeof acc.enabled === 'boolean') {
      accMap[acc.id] = {
        connected: !!(acc.connected && acc.localToken),
        user: acc.user || '',
        uid: acc.uid || '',
        avatar: acc.avatar || '',
        vipLabel: acc.vipLabel || '',
        enabled: acc.enabled !== false,
        authMethod: acc.authMethod || '',
        localToken: acc.localToken || ''
      };
    }
  });
  return JSON.stringify({
    v: 3,
    savedAt: Date.now(),
    likedTracks: (state.likedTracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 1000),
    recentTracks: (state.recentTracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 120),
    lastQueue: (state.queue || []).map(serializeTrackForVault).filter(Boolean).slice(0, 80),
    lastCurrentIndex: Math.max(0, Number(state.currentIndex || 0)),
    lastPositionSec: Math.max(0, Math.round(state.currentTime || 0)),
    importedPlaylists: (state.importedPlaylists || []).slice(0, 30).map(function (pl) {
      return {
        id: pl.id,
        title: pl.title,
        desc: pl.desc || '',
        badge: pl.badge || '导入歌单',
        cover: pl.cover || '',
        tint: pl.tint || '#2563eb',
        tracks: (pl.tracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 1000)
      };
    }),
    customPlaylists: (state.customPlaylists || []).slice(0, 30).map(function (pl) {
      return {
        id: pl.id,
        title: pl.title,
        desc: pl.desc || '',
        cover: pl.cover || '',
        tint: pl.tint || '#fa233b',
        tracks: (pl.tracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 1000)
      };
    }),
    pinnedPlaylistIds: (state.pinnedPlaylistIds || []).slice(0, 50),
    playlistOrder: (state.playlistOrder || []).slice(0, 100),
    accounts: accMap,
    searchHistory: (state.searchHistory || []).slice(0, 12),
    userPinnedSources: state.userPinnedSources || {},
    tasteProfile: state.tasteProfile,
    listeningStats: {
      epochKey: FOOTPRINT_EPOCH_KEY,
      dailySeconds: state.listeningStats && state.listeningStats.dailySeconds || {},
      hourBuckets: state.listeningStats && Array.isArray(state.listeningStats.hourBuckets) && state.listeningStats.hourBuckets.length === 24 ? state.listeningStats.hourBuckets : new Array(24).fill(0),
      playLog: (state.listeningStats && Array.isArray(state.listeningStats.playLog) ? state.listeningStats.playLog : []).slice(0, 2000),
      seededFromRecent: false
    }
  });
}
var nativeVaultReady = !nativeBridge.isNativeAndroid();
var vaultWritePending = false;
function persistUserVault() {
  try {
    ensureListeningStatsSchema();
    var jsonStr = buildVaultSnapshotJson();
    localStorage.setItem('joefree_user_vault_v2', jsonStr);
    try {
      localStorage.setItem('joefree_user_source_pins_v1', JSON.stringify(state.userPinnedSources || {}));
    } catch (_) {}
    // 写门禁：在冷启动完成 Android 原生双保险恢复与单调合并前，严禁拿空内存覆盖手机原生备份！
    if (nativeBridge.isNativeAndroid()) {
      if (!nativeVaultReady) {
        vaultWritePending = true;
        return;
      }
      nativeBridge.saveUserDataBackup('vault_v2', jsonStr);
    }
  } catch (_) {}
}
function mergeTracksById(primaryArr, incomingArr, maxLen, forceLiked) {
  var out = [];
  var seen = new Set();
  var addList = function addList(arr) {
    if (!Array.isArray(arr)) return;
    for (var i = 0; i < arr.length; i++) {
      var t = arr[i];
      if (!t || !t.title) continue;
      var k = t.id || normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(Object.assign({}, t, forceLiked ? {
        liked: true,
        lyrics: []
      } : {
        lyrics: []
      }));
      if (out.length >= maxLen) break;
    }
  };
  addList(primaryArr);
  addList(incomingArr);
  return out;
}
function mergePlaylistsById(primaryArr, incomingArr, maxLen) {
  var out = [];
  var seen = new Set();
  var addList = function addList(arr) {
    if (!Array.isArray(arr)) return;
    for (var i = 0; i < arr.length; i++) {
      var pl = arr[i];
      if (!pl || !pl.id) continue;
      var k = String(pl.id);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(pl);
      if (out.length >= maxLen) break;
    }
  };
  addList(primaryArr);
  addList(incomingArr);
  return out;
}
function applyVaultSnapshot(rawJson) {
  if (!rawJson) return false;
  try {
    var vault = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!vault || typeof vault !== 'object') return false;
    // CRDT 单调并集合并：无论在线 OTA 还是本地 APK 覆盖安装，歌单、红心、账号和听歌时间只增不减、绝不清零！
    if (Array.isArray(vault.likedTracks) && vault.likedTracks.length > 0) {
      state.likedTracks = mergeTracksById(state.likedTracks, vault.likedTracks, 300, true);
    }
    if (Array.isArray(vault.recentTracks) && vault.recentTracks.length > 0) {
      state.recentTracks = mergeTracksById(state.recentTracks, vault.recentTracks, 80, false);
    }
    if (Array.isArray(vault.lastQueue) && vault.lastQueue.length > 0 && (!state.queue.length || state.queue[0].id === DEFAULT_TRACKS[0].id)) {
      state.queue = vault.lastQueue.map(function (t) {
        return Object.assign({}, t, {
          lyrics: []
        });
      });
      var idx = Number(vault.lastCurrentIndex || 0);
      state.currentIndex = idx >= 0 && idx < state.queue.length ? idx : 0;
      var cur = state.queue[state.currentIndex];
      if (cur) {
        state.duration = cur.duration || cur.originDuration || 210;
        var savedPos = Number(vault.lastPositionSec || 0);
        state.currentTime = savedPos > 0 && savedPos < state.duration - 2 ? savedPos : 0;
      }
    } else if (state.recentTracks.length > 0 && (!state.queue.length || state.queue[0].id === DEFAULT_TRACKS[0].id)) {
      state.queue = state.recentTracks.slice(0, 30).map(function (t) {
        return Object.assign({}, t);
      });
      state.currentIndex = 0;
    }
    if (Array.isArray(vault.importedPlaylists) && vault.importedPlaylists.length > 0) {
      state.importedPlaylists = mergePlaylistsById(state.importedPlaylists, vault.importedPlaylists, 40);
    }
    if (Array.isArray(vault.customPlaylists) && vault.customPlaylists.length > 0) {
      state.customPlaylists = mergePlaylistsById(state.customPlaylists, vault.customPlaylists, 40);
    }
    if (Array.isArray(vault.pinnedPlaylistIds) && vault.pinnedPlaylistIds.length > 0) {
      state.pinnedPlaylistIds = Array.from(new Set([].concat((state.pinnedPlaylistIds || []).slice(), vault.pinnedPlaylistIds))).slice(0, 50);
    }
    if (Array.isArray(vault.playlistOrder) && vault.playlistOrder.length > 0) {
      state.playlistOrder = Array.from(new Set([].concat((state.playlistOrder || []).slice(), vault.playlistOrder))).slice(0, 100);
    }
    if (Array.isArray(vault.searchHistory) && vault.searchHistory.length > 0) {
      state.searchHistory = Array.from(new Set([].concat((state.searchHistory || []).slice(), vault.searchHistory))).slice(0, 12);
    }
    if (vault.accounts && typeof vault.accounts === 'object') {
      state.accounts.forEach(function (acc) {
        var stored = vault.accounts[acc.id];
        if (!stored) return;
        if (typeof stored.enabled === 'boolean') acc.enabled = stored.enabled;
        if (!acc.connected && stored.connected === true && stored.localToken) {
          acc.connected = true;
          acc.user = stored.user || acc.name + '本地用户';
          acc.uid = stored.uid || '';
          acc.avatar = stored.avatar || acc.avatar || '';
          acc.vipLabel = stored.vipLabel || acc.vipLabel || '';
          acc.authMethod = stored.authMethod || 'local';
          acc.localToken = stored.localToken;
        }
      });
    }
    if (vault.userPinnedSources && typeof vault.userPinnedSources === 'object') {
      mergeUserPinnedSources(vault.userPinnedSources);
    }
    if (vault.tasteProfile && vault.tasteProfile.artists) {
      if (!state.tasteProfile || Number(vault.tasteProfile.lastUpdated || 0) >= Number(state.tasteProfile.lastUpdated || 0)) {
        state.tasteProfile = vault.tasteProfile;
      }
    }
    if (vault.listeningStats && typeof vault.listeningStats === 'object') {
      ensureListeningStatsSchema();
      var curDs = state.listeningStats.dailySeconds || {};
      var inDs = vault.listeningStats.dailySeconds || {};
      Object.keys(inDs).forEach(function (k) {
        if (k >= FOOTPRINT_EPOCH_KEY) {
          curDs[k] = Math.max(Number(curDs[k] || 0), Math.max(0, Number(inDs[k] || 0)));
        }
      });
      state.listeningStats.dailySeconds = curDs;
      if (Array.isArray(vault.listeningStats.hourBuckets) && vault.listeningStats.hourBuckets.length === 24) {
        for (var h = 0; h < 24; h++) {
          state.listeningStats.hourBuckets[h] = Math.max(Number(state.listeningStats.hourBuckets[h] || 0), Math.max(0, Number(vault.listeningStats.hourBuckets[h] || 0)));
        }
      }
      if (Array.isArray(vault.listeningStats.playLog) && vault.listeningStats.playLog.length > 0) {
        var mergedLog = [];
        var seenLog = new Set();
        var addLog = function addLog(arr) {
          for (var i = 0; i < arr.length; i++) {
            var e = arr[i];
            if (!e || !e.title) continue;
            var ts = Number(e.ts || 0);
            if (ts < FOOTPRINT_EPOCH_MS) continue;
            var lk = (e.id || e.title) + '@' + Math.floor(ts / 10000);
            if (seenLog.has(lk)) continue;
            seenLog.add(lk);
            mergedLog.push(Object.assign({}, e, {
              real: true
            }));
          }
        };
        addLog(state.listeningStats.playLog || []);
        addLog(vault.listeningStats.playLog || []);
        mergedLog.sort(function (a, b) {
          return Number(b.ts || 0) - Number(a.ts || 0);
        });
        state.listeningStats.playLog = mergedLog.slice(0, 2000);
      }
      state.listeningStats.epochKey = FOOTPRINT_EPOCH_KEY;
      state.listeningStats.seededFromRecent = false;
    }
    ensureListeningStatsSchema();
    syncLikedFlagsAcrossLists();
    return true;
  } catch (_) {
    return false;
  }
}
function syncLikedFlagsAcrossLists() {
  var likedIdSet = new Set((state.likedTracks || []).map(function (t) {
    return t.id;
  }));
  var likedNameSet = new Set((state.likedTracks || []).map(function (t) {
    return normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
  }));
  var applyTo = function applyTo(arr) {
    if (!Array.isArray(arr)) return;
    arr.forEach(function (t) {
      if (!t) return;
      var k = normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
      t.liked = likedIdSet.has(t.id) || k && likedNameSet.has(k);
    });
  };
  applyTo(state.queue);
  applyTo(state.discoverList);
  applyTo(state.searchResults);
  applyTo(state.recentTracks);
  if (state.activePlaylistDetail && Array.isArray(state.activePlaylistDetail.tracks)) {
    applyTo(state.activePlaylistDetail.tracks);
  }
}

/* 本地持久化加载（严禁塞假收藏！从 localStorage + 原生 SharedPreferences 双端恢复） */
(function loadLocalPersistedState() {
  try {
    var savedTheme = localStorage.getItem('coda_theme_v3');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      state.theme = savedTheme;
    }
    var savedSurface = localStorage.getItem('joefree_surface_v1');
    if (savedSurface === 'solid' || savedSurface === 'glass') {
      state.surfaceStyle = savedSurface;
    }
    var savedVault = localStorage.getItem('joefree_user_vault_v2');
    if (savedVault) {
      applyVaultSnapshot(savedVault);
    }
    var savedPins = localStorage.getItem('joefree_user_source_pins_v1');
    if (savedPins) {
      try {
        var parsedPins = JSON.parse(savedPins);
        if (parsedPins && typeof parsedPins === 'object') mergeUserPinnedSources(parsedPins);
      } catch (_) {}
    }
    var savedSearchHist = localStorage.getItem('joefree_search_history_v1');
    if (savedSearchHist && state.searchHistory.length === 0) {
      var parsedHist = JSON.parse(savedSearchHist);
      if (Array.isArray(parsedHist)) {
        state.searchHistory = parsedHist.map(function (s) {
          return String(s || '').trim();
        }).filter(Boolean).slice(0, 12);
      }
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
          if (!stored) return;
          if (typeof stored.enabled === 'boolean') acc.enabled = stored.enabled;
          if (!acc.connected && stored.connected === true && stored.localToken) {
            acc.connected = true;
            acc.user = stored.user || acc.name + '本地用户';
            acc.uid = stored.uid || '';
            acc.avatar = stored.avatar || '';
            acc.vipLabel = stored.vipLabel || '';
            acc.authMethod = stored.authMethod || 'local';
            acc.localToken = stored.localToken;
          }
        });
      }
    }
    var savedDiscover = localStorage.getItem('joefree_discover_cache_v1');
    if (savedDiscover) {
      var parsedDisc = JSON.parse(savedDiscover);
      if (Array.isArray(parsedDisc) && parsedDisc.length >= 3) {
        state.discoverList = parsedDisc;
      }
    }
    syncLikedFlagsAcrossLists();
  } catch (_) {}
})();
function saveSpotifyProfile() {
  try {
    state.tasteProfile.lastUpdated = Date.now();
    localStorage.setItem('coda_spotify_profile_v2', JSON.stringify(state.tasteProfile));
    persistUserVault();
  } catch (_) {}
}
function saveAccountsToLocal() {
  try {
    var payload = {};
    state.accounts.forEach(function (acc) {
      payload[acc.id] = {
        connected: !!(acc.connected && acc.localToken),
        user: acc.user || '',
        uid: acc.uid || '',
        avatar: acc.avatar || '',
        vipLabel: acc.vipLabel || '',
        enabled: acc.enabled !== false,
        authMethod: acc.authMethod || '',
        localToken: acc.localToken || ''
      };
    });
    localStorage.setItem('coda_accounts_v3', JSON.stringify(payload));
    persistUserVault();
    if (typeof syncQueueToNativeService === 'function') syncQueueToNativeService();
  } catch (_) {}
}
var FOOTPRINT_EPOCH_KEY = '2026-12-19';
var FOOTPRINT_EPOCH_MS = new Date(2026, 11, 19, 0, 0, 0, 0).getTime();
function getLocalDateKey(ts) {
  var d = ts ? new Date(ts) : new Date();
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}
function ensureListeningStatsSchema() {
  if (!state.listeningStats || typeof state.listeningStats !== 'object') {
    state.listeningStats = {
      dailySeconds: {},
      hourBuckets: new Array(24).fill(0),
      playLog: [],
      epochKey: FOOTPRINT_EPOCH_KEY
    };
  }
  if (!state.listeningStats.dailySeconds || typeof state.listeningStats.dailySeconds !== 'object') {
    state.listeningStats.dailySeconds = {};
  }
  if (!Array.isArray(state.listeningStats.hourBuckets) || state.listeningStats.hourBuckets.length !== 24) {
    state.listeningStats.hourBuckets = new Array(24).fill(0);
  }
  if (!Array.isArray(state.listeningStats.playLog)) {
    state.listeningStats.playLog = [];
  }
  // 严格真实统计口径：从 2026-12-19 起按秒实时累计，彻底清除早期版本曾回填的模拟记录
  if (state.listeningStats.epochKey !== FOOTPRINT_EPOCH_KEY || state.listeningStats.seededFromRecent) {
    state.listeningStats.playLog = state.listeningStats.playLog.filter(function (e) {
      if (!e || !e.title) return false;
      var ts = Number(e.ts || 0);
      return (e.real === true || ts >= FOOTPRINT_EPOCH_MS) && ts >= FOOTPRINT_EPOCH_MS;
    });
    Object.keys(state.listeningStats.dailySeconds).forEach(function (k) {
      if (k < FOOTPRINT_EPOCH_KEY) delete state.listeningStats.dailySeconds[k];
    });
    state.listeningStats.seededFromRecent = false;
    state.listeningStats.epochKey = FOOTPRINT_EPOCH_KEY;
  }
}
var lastPlayLogTrackId = '';
var lastPlayLogTs = 0;
function recordListeningPlayEvent(track) {
  if (!track || !track.title) return;
  ensureListeningStatsSchema();
  var now = Date.now();
  if (track.id === lastPlayLogTrackId && now - lastPlayLogTs < 25000) return;
  lastPlayLogTrackId = track.id;
  lastPlayLogTs = now;
  state.listeningStats.playLog.unshift({
    id: track.id,
    title: track.title,
    artist: track.artist || '未知歌手',
    album: track.album || '',
    cover: track.cover || '',
    provider: track.provider || '',
    providerTrackId: track.providerTrackId || '',
    neteaseId: track.neteaseId || '',
    jooxId: track.jooxId || '',
    duration: Number(track.duration || track.originDuration || 210),
    ts: now,
    dateKey: getLocalDateKey(now),
    sec: 0,
    completed: false,
    real: true
  });
  if (state.listeningStats.playLog.length > 2000) {
    state.listeningStats.playLog.length = 2000;
  }
  updateMineListeningInsightTiles();
  if (footprintState.open && footprintState.offset === 0) {
    openListeningInsightPage(footprintState.period, 0, footprintState.selectedIdx, true);
  }
}
function updateLatestPlayLogDuration(trackId, listenedSec, completed) {
  if (!trackId) return;
  ensureListeningStatsSchema();
  var entry = state.listeningStats.playLog.find(function (e) {
    return e && e.id === trackId;
  });
  if (entry) {
    entry.sec = Math.max(Number(entry.sec || 0), Math.round(listenedSec || 0));
    if (completed) entry.completed = true;
  }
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
  if (state.recentTracks.length > 60) {
    state.recentTracks.length = 60;
  }
  recordListeningPlayEvent(track);
  persistUserVault();
}
function getCumulativeListeningSeconds() {
  ensureListeningStatsSchema();
  var ds = state.listeningStats.dailySeconds || {};
  var total = 0;
  Object.keys(ds).forEach(function (k) {
    if (k >= FOOTPRINT_EPOCH_KEY) total += Math.max(0, Number(ds[k] || 0));
  });
  return Math.round(total);
}
function formatTotalHoursMins(totalSec) {
  var s = Math.max(0, Math.round(Number(totalSec || 0)));
  var h = Math.floor(s / 3600);
  var m = Math.floor(s % 3600 / 60);
  if (h > 0) return h + '小时' + (m > 0 ? m + '分' : '');
  return m + '分钟';
}
function formatHeroDurationHtml(totalSec) {
  var s = Math.max(0, Math.round(Number(totalSec || 0)));
  var h = Math.floor(s / 3600);
  var m = Math.floor(s % 3600 / 60);
  if (h > 0) {
    return '<span class="text-[36px] font-extrabold tracking-tight tabular-nums leading-none">' + h + '</span>' + '<span class="text-[15px] font-bold mx-1">小时</span>' + '<span class="text-[36px] font-extrabold tracking-tight tabular-nums leading-none">' + m + '</span>' + '<span class="text-[15px] font-bold ml-1">分</span>';
  }
  var displayMin = s > 0 && m === 0 ? 1 : m;
  return '<span class="text-[36px] font-extrabold tracking-tight tabular-nums leading-none">' + (s > 0 && m === 0 ? '&lt;1' : displayMin) + '</span>' + '<span class="text-[15px] font-bold ml-1">分钟</span>';
}
function formatBarTooltipDuration(sec) {
  var s = Math.max(0, Math.round(Number(sec || 0)));
  if (s === 0) return '<strong>0</strong> 分钟';
  if (s < 60) return '<strong>&lt;1</strong> 分钟';
  var h = Math.floor(s / 3600);
  var m = Math.floor(s % 3600 / 60);
  if (h > 0) return '<strong>' + h + '</strong> 小时 <strong>' + m + '</strong> 分';
  return '<strong>' + m + '</strong> 分钟';
}
function formatDurationBadge(sec) {
  var s = Math.max(0, Math.round(Number(sec || 0)));
  if (s === 0) return '0 分钟';
  if (s < 60) return '<1 分钟';
  var mins = Math.floor(s / 60);
  if (mins < 60) return mins + ' 分钟';
  var hrs = (s / 3600).toFixed(1);
  return hrs + ' 小时';
}
function formatYAxisTick(sec) {
  if (sec <= 0) return '0分钟';
  if (sec < 3600) return Math.round(sec / 60) + '分钟';
  var hrs = sec / 3600;
  return (Number.isInteger(hrs) ? hrs : Number(hrs.toFixed(1))) + '小时';
}
function rankPlayLogsToTracks(logs) {
  var trackMap = new Map();
  (logs || []).forEach(function (e) {
    if (!e || !e.title) return;
    var key = normalizeMusicText((e.title || '') + '|' + (e.artist || '').split(/[\/,&、]/)[0]) || e.id;
    var prev = trackMap.get(key);
    if (!prev) {
      trackMap.set(key, {
        id: e.id,
        title: e.title,
        artist: e.artist || '未知歌手',
        album: e.album || '',
        cover: e.cover || buildFallbackCoverForProvider(e.provider || 'netease', e.title),
        provider: e.provider || 'netease',
        providerTrackId: e.providerTrackId || '',
        neteaseId: e.neteaseId || '',
        jooxId: e.jooxId || '',
        duration: Number(e.duration || 210),
        originDuration: Number(e.duration || 210),
        searchQuery: (e.title || '') + ' ' + (e.artist || '').split(/[\/,&、]/)[0],
        playCount: 1,
        totalSec: Number(e.sec || 0),
        lastTs: Number(e.ts || 0),
        lyrics: []
      });
    } else {
      prev.playCount += 1;
      prev.totalSec += Number(e.sec || 0);
      if (Number(e.ts || 0) > prev.lastTs) prev.lastTs = Number(e.ts || 0);
      if (isPlaceholderCover(prev.cover) && e.cover && !isPlaceholderCover(e.cover)) prev.cover = e.cover;
    }
  });
  return Array.from(trackMap.values()).sort(function (a, b) {
    if (b.playCount !== a.playCount) return b.playCount - a.playCount;
    return b.lastTs - a.lastTs;
  });
}
function buildFootprintModel(period, offset) {
  ensureListeningStatsSchema();
  var p = period === 'month' || period === 'year' ? period : 'week';
  var off = Math.min(0, parseInt(offset || 0, 10) || 0);
  var now = new Date();
  var todayKey = getLocalDateKey(now.getTime());
  var ds = state.listeningStats.dailySeconds || {};
  var allLogs = (state.listeningStats.playLog || []).filter(function (e) {
    return e && Number(e.ts || 0) >= FOOTPRINT_EPOCH_MS;
  });
  var buckets = [];
  var rangeLabel = '';
  var watermarkTitle = '';
  var activeSummary = '';
  var totalSec = 0;
  var rangeStartMs = 0;
  var rangeEndMs = 0;
  var canGoPrev = false;
  var canGoNext = off < 0;
  if (p === 'week') {
    // 标准自然周（周日 ~ 周六，2026-12-19 为周六，对应 12.13 - 12.19 & 日一二三四五今）
    var weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + off * 7, 0, 0, 0, 0);
    var weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6, 23, 59, 59, 999);
    rangeStartMs = weekStart.getTime();
    rangeEndMs = weekEnd.getTime();
    canGoPrev = rangeStartMs - 1 >= FOOTPRINT_EPOCH_MS;
    var wkNames = ['日', '一', '二', '三', '四', '五', '六'];
    var activeDays = 0;
    var _loop = function _loop() {
      var d = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i, 0, 0, 0, 0);
      var dEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
      var key = getLocalDateKey(d.getTime());
      var sec = key >= FOOTPRINT_EPOCH_KEY ? Math.max(0, Number(ds[key] || 0)) : 0;
      var dayLogs = allLogs.filter(function (e) {
        return (e.dateKey || getLocalDateKey(e.ts)) === key;
      });
      if (sec > 0 || dayLogs.length > 0) activeDays++;
      totalSec += sec;
      var isToday = key === todayKey;
      buckets.push({
        idx: i,
        key: key,
        axisLabel: isToday ? '今' : wkNames[i],
        tooltipTitle: isToday ? '今日' : '周' + wkNames[i] + ' ' + (d.getMonth() + 1) + '.' + d.getDate(),
        shelfTitle: isToday ? '今日收听' : d.getMonth() + 1 + '月' + d.getDate() + '日收听',
        sec: sec,
        isToday: isToday,
        startMs: d.getTime(),
        endMs: dEnd.getTime(),
        tracks: rankPlayLogsToTracks(dayLogs)
      });
    };
    for (var i = 0; i < 7; i++) {
      _loop();
    }
    var fmtMD = function fmtMD(dt) {
      return String(dt.getMonth() + 1).padStart(2, '0') + '.' + String(dt.getDate()).padStart(2, '0');
    };
    rangeLabel = fmtMD(weekStart) + ' - ' + fmtMD(weekEnd);
    watermarkTitle = off === 0 ? '本周收听时长' : '该周收听时长';
    activeSummary = '已听 ' + activeDays + '/7 天';
  } else if (p === 'month') {
    var mStart = new Date(now.getFullYear(), now.getMonth() + off, 1, 0, 0, 0, 0);
    var yr = mStart.getFullYear();
    var mo = mStart.getMonth();
    var daysInMonth = new Date(yr, mo + 1, 0).getDate();
    var mEnd = new Date(yr, mo, daysInMonth, 23, 59, 59, 999);
    rangeStartMs = mStart.getTime();
    rangeEndMs = mEnd.getTime();
    canGoPrev = rangeStartMs - 1 >= FOOTPRINT_EPOCH_MS;
    var slices = [[1, 5], [6, 10], [11, 15], [16, 20], [21, 25], [26, daysInMonth]];
    var _activeDays = 0;
    for (var day = 1; day <= daysInMonth; day++) {
      var k = yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      if (k >= FOOTPRINT_EPOCH_KEY && Number(ds[k] || 0) > 0) _activeDays++;
    }
    slices.forEach(function (pair, idx) {
      var d1 = pair[0];
      var d2 = pair[1];
      var sec = 0;
      var hasToday = false;
      var keySet = new Set();
      for (var d = d1; d <= d2; d++) {
        var _k = yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        keySet.add(_k);
        if (_k === todayKey) hasToday = true;
        if (_k >= FOOTPRINT_EPOCH_KEY) sec += Math.max(0, Number(ds[_k] || 0));
      }
      totalSec += sec;
      var segLogs = allLogs.filter(function (e) {
        return keySet.has(e.dateKey || getLocalDateKey(e.ts));
      });
      buckets.push({
        idx: idx,
        key: yr + '-' + (mo + 1) + '-' + d1 + '-' + d2,
        axisLabel: hasToday ? '今' : d1 + '-' + d2,
        tooltipTitle: mo + 1 + '月' + d1 + '日-' + d2 + '日',
        shelfTitle: mo + 1 + '月' + d1 + '-' + d2 + '日收听',
        sec: sec,
        isToday: hasToday,
        tracks: rankPlayLogsToTracks(segLogs)
      });
    });
    rangeLabel = yr + '年' + (mo + 1) + '月';
    watermarkTitle = off === 0 ? '本月收听时长' : mo + 1 + '月收听时长';
    activeSummary = '已听 ' + _activeDays + '/' + daysInMonth + ' 天';
  } else {
    var _yr = now.getFullYear() + off;
    var yStart = new Date(_yr, 0, 1, 0, 0, 0, 0);
    var yEnd = new Date(_yr, 11, 31, 23, 59, 59, 999);
    rangeStartMs = yStart.getTime();
    rangeEndMs = yEnd.getTime();
    canGoPrev = rangeStartMs - 1 >= FOOTPRINT_EPOCH_MS;
    var curMonthIdx = _yr === now.getFullYear() ? now.getMonth() : -1;
    var activeMonths = 0;
    var _activeDays2 = 0;
    var _loop2 = function _loop2() {
      var prefix = _yr + '-' + String(m + 1).padStart(2, '0') + '-';
      var sec = 0;
      Object.keys(ds).forEach(function (k) {
        if (k.indexOf(prefix) === 0 && k >= FOOTPRINT_EPOCH_KEY) {
          var v = Math.max(0, Number(ds[k] || 0));
          sec += v;
          if (v > 0) _activeDays2++;
        }
      });
      var mLogs = allLogs.filter(function (e) {
        return (e.dateKey || getLocalDateKey(e.ts)).indexOf(prefix) === 0;
      });
      if (sec > 0 || mLogs.length > 0) activeMonths++;
      totalSec += sec;
      var isNowMonth = m === curMonthIdx;
      buckets.push({
        idx: m,
        key: prefix,
        axisLabel: isNowMonth ? '今' : String(m + 1),
        tooltipTitle: _yr + '年' + (m + 1) + '月',
        shelfTitle: m + 1 + '月收听',
        sec: sec,
        isToday: isNowMonth,
        tracks: rankPlayLogsToTracks(mLogs)
      });
    };
    for (var m = 0; m < 12; m++) {
      _loop2();
    }
    rangeLabel = _yr + '年';
    watermarkTitle = off === 0 ? '本年收听时长' : _yr + '年收听时长';
    activeSummary = '已听 ' + _activeDays2 + ' 天 · ' + activeMonths + '/12 月';
  }
  var periodLogs = allLogs.filter(function (e) {
    return Number(e.ts || 0) >= rangeStartMs && Number(e.ts || 0) <= rangeEndMs;
  });
  var periodTracks = rankPlayLogsToTracks(periodLogs);
  var maxSec = _callSpread(Math.max, Math, [0].concat(buckets.map(function (b) {
    return b.sec;
  })));
  var niceMaxSec = 1800; // 默认 30 分钟标尺，数据涨高自动平滑升档
  if (maxSec <= 600) niceMaxSec = 600;else if (maxSec <= 1800) niceMaxSec = 1800;else if (maxSec <= 3600) niceMaxSec = 3600;else if (maxSec <= 7200) niceMaxSec = 7200;else if (maxSec <= 10800) niceMaxSec = 10800;else niceMaxSec = Math.ceil(maxSec / 7200) * 7200;
  var defaultSel = buckets.findIndex(function (b) {
    return b.isToday;
  });
  if (defaultSel < 0) {
    var bestIdx = buckets.length - 1;
    var bestSec = -1;
    buckets.forEach(function (b, i) {
      if (b.sec > bestSec) {
        bestSec = b.sec;
        bestIdx = i;
      }
    });
    defaultSel = bestIdx;
  }
  return {
    period: p,
    offset: off,
    rangeLabel: rangeLabel,
    watermarkTitle: watermarkTitle,
    activeSummary: activeSummary,
    totalSec: totalSec,
    totalAllSec: getCumulativeListeningSeconds(),
    buckets: buckets,
    niceMaxSec: niceMaxSec,
    defaultSel: defaultSel,
    periodTracks: periodTracks,
    totalPlays: periodLogs.length,
    canGoPrev: canGoPrev,
    canGoNext: canGoNext
  };
}
function aggregateListeningPeriod(period) {
  var m = buildFootprintModel(period === 'month' || period === 'year' ? period : 'week', 0);
  var artistMap = {};
  (m.periodTracks || []).forEach(function (t) {
    var art = (t.artist || '').split(/[\/,&、]/)[0].trim();
    if (art && art !== '未知歌手') {
      artistMap[art] = (artistMap[art] || 0) + (t.playCount || 1);
    }
  });
  var topArtists = Object.entries(artistMap).sort(function (a, b) {
    return b[1] - a[1];
  }).slice(0, 6);
  return {
    period: m.period,
    uniqueTracks: m.periodTracks.length,
    totalPlays: m.totalPlays,
    onlineSec: m.totalSec,
    rankedTracks: m.periodTracks,
    topArtists: topArtists
  };
}
function updateMineListeningInsightTiles() {
  ensureListeningStatsSchema();
  var numEl = document.getElementById('mineTotalDurationNum');
  var subEl = document.getElementById('mineTotalDurationSub');
  if (!numEl && !subEl) return;
  var totalAllSec = getCumulativeListeningSeconds();
  var todayKey = getLocalDateKey();
  var todaySec = Math.max(0, Number((state.listeningStats.dailySeconds || {})[todayKey] || 0));
  if (numEl) {
    var h = Math.floor(totalAllSec / 3600);
    var m = Math.floor(totalAllSec % 3600 / 60);
    if (h > 0) {
      numEl.textContent = m > 0 ? h + ' 小时 ' + m + ' 分' : h + ' 小时';
    } else if (m > 0) {
      numEl.textContent = m + ' 分钟';
    } else if (totalAllSec > 0) {
      numEl.textContent = '<1 分钟';
    } else {
      numEl.textContent = '0 分钟';
    }
  }
  if (subEl) {
    var todayMins = Math.floor(todaySec / 60);
    var todayText = todaySec >= 60 ? todayMins + ' 分钟' : todaySec > 0 ? '<1 分钟' : '0 分钟';
    subEl.textContent = (state.isPlaying ? '实时累计中 · ' : '') + '今日已听 ' + todayText + ' · 2026.12.19 起';
  }
}
var footprintState = {
  open: false,
  period: 'week',
  offset: 0,
  selectedIdx: -1,
  model: null
};
var FP_PERIOD_ORDER = ['week', 'month', 'year'];
function showFootprintRuleTip() {
  nativeBridge.haptic('tick');
  showMiniNotice('自 2026年12月19日 起按秒实时本地统计，完全离线不丢数据');
}
function stepFootprintDate(delta) {
  if (!footprintState.model) return;
  if (delta < 0 && !footprintState.model.canGoPrev) {
    showMiniNotice('已到达统计起始日（2026年12月19日）');
    return;
  }
  if (delta > 0 && !footprintState.model.canGoNext) return;
  nativeBridge.haptic('tick');
  openListeningInsightPage(footprintState.period, footprintState.offset + delta, -1, false, delta > 0 ? 'right' : 'left');
}
function playFootprintTrack(scope, idx) {
  var m = footprintState.model;
  if (!m) return;
  var list = m.periodTracks || [];
  if (scope === 'bucket') {
    var b = m.buckets[footprintState.selectedIdx];
    if (b && b.tracks && b.tracks.length) list = b.tracks;
  }
  var picked = list[idx];
  if (!picked) return;
  state.queue = list.map(function (t) {
    return Object.assign({}, t);
  });
  state.currentIndex = idx;
  shuffleBagQueue = [];
  plannedShuffleNextIdx = -1;
  crossfadePreloadedForTrackId = '';
  closeSubReaderPage();
  loadAndPlayCurrent(true, 'next');
}
function playInsightTrack(period, idx) {
  playFootprintTrack('period', idx);
}
function saveFootprintPlaylistToLibrary() {
  var m = footprintState.model || buildFootprintModel(footprintState.period || 'week', footprintState.offset || 0);
  if (!m.periodTracks.length) {
    showMiniNotice('该时段还没有听歌记录，先听几首歌吧');
    return;
  }
  var plTitle = '听歌足迹 · ' + m.rangeLabel;
  var topTracks = m.periodTracks.slice(0, 50).map(function (t) {
    return Object.assign({}, t, {
      lyrics: []
    });
  });
  var firstCover = topTracks[0] && topTracks[0].cover || makeSvgCover('#fa233b', '#4c0519', '#fda4af', '足迹');
  state.customPlaylists.unshift({
    id: 'footprint-' + m.period + '-' + Date.now(),
    title: plTitle,
    desc: '来自 JoeFree 听歌足迹（' + m.rangeLabel + '）· 共 ' + topTracks.length + ' 首，播放 ' + m.totalPlays + ' 次',
    cover: firstCover,
    tint: '#fa233b',
    tracks: topTracks
  });
  persistUserVault();
  renderAllLists();
  nativeBridge.haptic('click');
  showMiniNotice('已将「' + plTitle + '」存入音乐库！');
}
function saveInsightPlaylistToLibrary() {
  saveFootprintPlaylistToLibrary();
}
function renderFootprintShelfAndTooltip(selIdx) {
  var m = footprintState.model;
  if (!m || !m.buckets.length) return;
  var idx = Math.max(0, Math.min(m.buckets.length - 1, selIdx));
  footprintState.selectedIdx = idx;
  var bucket = m.buckets[idx];
  document.querySelectorAll('#fpBarsArea .fp-bar-col').forEach(function (col, i) {
    col.classList.toggle('selected', i === idx);
  });
  var tip = document.querySelector('#fpBarTooltip');
  if (tip) {
    var pct = (idx + 0.5) / m.buckets.length * 100;
    var clampedPct = Math.max(18, Math.min(82, pct));
    tip.style.left = clampedPct.toFixed(1) + '%';
    tip.style.transform = 'translateX(-50%)';
    tip.innerHTML = '<div class="flex items-center gap-1 font-semibold" style="color: var(--text-main);">' + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fa233b" stroke-width="2.3" stroke-linecap="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>' + '<span>' + escapeHTML(bucket.tooltipTitle) + '</span>' + '</div>' + '<div class="mt-0.5 tabular-nums" style="color: var(--text-sub);">听歌 ' + formatBarTooltipDuration(bucket.sec) + '</div>';
  }
  var shelf = document.querySelector('#fpSelectedShelf');
  if (shelf) {
    var tracks = bucket.tracks || [];
    var thumbsHtml = tracks.length > 0 ? '<div class="flex items-center gap-2.5 overflow-x-auto no-scrollbar pt-2.5">' + tracks.slice(0, 12).map(function (t, tIdx) {
      return '<button type="button" onclick="playFootprintTrack(\'bucket\', ' + tIdx + ')" class="shrink-0 w-[62px] text-left active:scale-95 transition-transform">' + '<img src="' + escapeHTML(t.cover) + '" referrerpolicy="no-referrer" alt="" class="w-[62px] h-[62px] rounded-xl object-cover shadow-sm bg-white/5" loading="lazy" />' + '<div class="text-[10.5px] font-medium truncate mt-1">' + escapeHTML(t.title) + '</div>' + '</button>';
    }).join('') + '</div>' : '<div class="text-[11.5px] mt-1.5" style="color: var(--text-muted);">该时段暂无播放曲目，开始播放将立即出现在这里</div>';
    shelf.innerHTML = '<div class="flex items-center gap-1.5 text-[12.5px] font-bold">' + '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>' + '<span>' + escapeHTML(bucket.shelfTitle) + '</span>' + '</div>' + '<div class="mt-1 flex items-baseline gap-1">' + '<span class="text-[24px] font-extrabold tabular-nums leading-none">' + tracks.length + '</span>' + '<span class="text-[13px] font-semibold" style="color: var(--text-sub);">首歌曲</span>' + '</div>' + thumbsHtml;
  }
}
function selectFootprintBar(idx) {
  nativeBridge.haptic('tick');
  renderFootprintShelfAndTooltip(idx);
}
function bindFootprintInteractiveGestures() {
  // 1. 柱状图横向指尖划选：滑动经过每一根柱子丝滑跟随气泡与下方歌单
  var barsArea = document.querySelector('#fpBarsArea');
  if (barsArea && barsArea.dataset.scrubBound !== '1') {
    barsArea.dataset.scrubBound = '1';
    var scrubbing = false;
    var lastColIdx = -1;
    var pickAtClientX = function pickAtClientX(clientX) {
      var m = footprintState.model;
      if (!m || !m.buckets.length) return;
      var rect = barsArea.getBoundingClientRect();
      if (rect.width < 20) return;
      var ratio = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
      var idx = Math.floor(ratio * m.buckets.length);
      if (idx !== lastColIdx) {
        lastColIdx = idx;
        renderFootprintShelfAndTooltip(idx);
      }
    };
    barsArea.addEventListener('pointerdown', function (e) {
      scrubbing = true;
      lastColIdx = -1;
      try {
        barsArea.setPointerCapture(e.pointerId);
      } catch (_) {}
      pickAtClientX(e.clientX);
    });
    barsArea.addEventListener('pointermove', function (e) {
      if (!scrubbing) return;
      pickAtClientX(e.clientX);
    });
    var endScrub = function endScrub() {
      scrubbing = false;
    };
    barsArea.addEventListener('pointerup', endScrub);
    barsArea.addEventListener('pointercancel', endScrub);
  }

  // 2. 整页左右丝滑滑动切换 周 ↔ 月 ↔ 年（避开柱状图区域，互不干扰）
  var stage = document.querySelector('#fpSwipeBody');
  if (stage && stage.dataset.swipeBound !== '1') {
    stage.dataset.swipeBound = '1';
    var sx = 0;
    var sy = 0;
    var tracking = false;
    stage.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && (e.target.closest('#fpBarsArea') || e.target.closest('button'))) return;
      sx = e.clientX;
      sy = e.clientY;
      tracking = true;
    }, {
      passive: true
    });
    stage.addEventListener('pointerup', function (e) {
      if (!tracking) return;
      tracking = false;
      var dx = e.clientX - sx;
      var dy = e.clientY - sy;
      if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.45) {
        var curIdx = FP_PERIOD_ORDER.indexOf(footprintState.period);
        var nextIdx = dx < 0 ? Math.min(2, curIdx + 1) : Math.max(0, curIdx - 1);
        if (nextIdx !== curIdx) {
          nativeBridge.haptic('tick');
          openListeningInsightPage(FP_PERIOD_ORDER[nextIdx], 0, -1, false, dx < 0 ? 'right' : 'left');
        }
      }
    }, {
      passive: true
    });
    stage.addEventListener('pointercancel', function () {
      tracking = false;
    }, {
      passive: true
    });
  }
}
function refreshOpenFootprintLive() {
  if (!footprintState.open || !state.subReaderOpen) return;
  var subEl = document.getElementById('subReaderSubtitle');
  var totalAllSec = getCumulativeListeningSeconds();
  if (subEl) subEl.textContent = '总时长 ' + formatTotalHoursMins(totalAllSec);
  var liveClock = document.querySelector('#fpLiveClockText');
  if (liveClock) {
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, '0');
    var mm = String(now.getMinutes()).padStart(2, '0');
    var ss = String(now.getSeconds()).padStart(2, '0');
    liveClock.textContent = '实时同步 · ' + hh + ':' + mm + ':' + ss;
  }
  if (footprintState.offset !== 0) return;
  var m = buildFootprintModel(footprintState.period, 0);
  footprintState.model = m;
  var heroDur = document.querySelector('#fpHeroDurationVal');
  if (heroDur) heroDur.innerHTML = formatHeroDurationHtml(m.totalSec);
  var activeTxt = document.querySelector('#fpActiveSummaryVal');
  if (activeTxt) activeTxt.textContent = m.activeSummary;
  var yTop = document.querySelector('#fpYTop');
  var yMid = document.querySelector('#fpYMid');
  if (yTop) yTop.textContent = formatYAxisTick(m.niceMaxSec);
  if (yMid) yMid.textContent = formatYAxisTick(m.niceMaxSec / 2);
  m.buckets.forEach(function (b, i) {
    var pill = document.querySelector('#fpBarPill-' + i);
    if (!pill) return;
    var hPct = b.sec > 0 ? Math.max(16, Math.min(100, Math.round(b.sec / m.niceMaxSec * 100))) : 11;
    pill.style.height = hPct + '%';
    pill.classList.toggle('empty', b.sec <= 0);
  });
  var sel = footprintState.selectedIdx >= 0 ? footprintState.selectedIdx : m.defaultSel;
  if (m.buckets[sel]) {
    var tip = document.querySelector('#fpBarTooltip');
    if (tip) {
      tip.innerHTML = '<div class="flex items-center gap-1 font-semibold" style="color: var(--text-main);">' + '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fa233b" stroke-width="2.3" stroke-linecap="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>' + '<span>' + escapeHTML(m.buckets[sel].tooltipTitle) + '</span>' + '</div>' + '<div class="mt-0.5 tabular-nums" style="color: var(--text-sub);">听歌 ' + formatBarTooltipDuration(m.buckets[sel].sec) + '</div>';
    }
  }
}
function openListeningInsightPage(period, offset, selectedIdx, silent, slideDir) {
  var p = period === 'month' || period === 'year' ? period : 'week';
  var prevPeriod = footprintState.period;
  var prevOpen = footprintState.open && state.subReaderOpen;
  var off = typeof offset === 'number' ? Math.min(0, offset) : 0;
  var titleEl = document.getElementById('subReaderTitle');
  var subEl = document.getElementById('subReaderSubtitle');
  var rightSlot = document.getElementById('subReaderRightSlot');
  var contentEl = document.getElementById('subReaderContent');
  var pageEl = document.getElementById('subReaderPage');
  if (!titleEl || !contentEl || !pageEl) return;
  var m = buildFootprintModel(p, off);
  var chosenIdx = typeof selectedIdx === 'number' && selectedIdx >= 0 && selectedIdx < m.buckets.length ? selectedIdx : m.defaultSel;
  footprintState.open = true;
  footprintState.period = p;
  footprintState.offset = off;
  footprintState.selectedIdx = chosenIdx;
  footprintState.model = m;
  titleEl.textContent = '听歌足迹';
  if (subEl) {
    subEl.textContent = '总时长 ' + formatTotalHoursMins(m.totalAllSec);
    subEl.classList.remove('hidden');
  }
  if (rightSlot) {
    rightSlot.innerHTML = '<button type="button" onclick="saveFootprintPlaylistToLibrary()" class="px-2.5 py-1 rounded-full text-[11.5px] font-semibold active:scale-95 transition-transform" style="background: rgba(250,35,59,0.14); color: #fa233b;">存歌单</button>';
  }
  var tabIdx = Math.max(0, FP_PERIOD_ORDER.indexOf(p));
  var colsCount = m.buckets.length;
  var barsHtml = m.buckets.map(function (b, i) {
    var hPct = b.sec > 0 ? Math.max(16, Math.min(100, Math.round(b.sec / m.niceMaxSec * 100))) : 11;
    var narrowStyle = colsCount >= 12 ? 'width:72%; max-width:14px;' : '';
    return '<div class="fp-bar-col' + (i === chosenIdx ? ' selected' : '') + '" onclick="selectFootprintBar(' + i + ')">' + '<div class="fp-bar-track">' + '<div id="fpBarPill-' + i + '" class="fp-bar-pill' + (b.sec <= 0 ? ' empty' : '') + '" style="height:' + hPct + '%; ' + narrowStyle + '"></div>' + '</div>' + '<span class="fp-day-label' + (b.isToday ? ' today' : '') + '" style="' + (colsCount >= 12 ? 'font-size:10px;' : '') + '">' + escapeHTML(b.axisLabel) + '</span>' + '</div>';
  }).join('');
  var now = new Date();
  var liveStamp = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ':' + String(now.getSeconds()).padStart(2, '0');
  var rankedListHtml = m.periodTracks.length > 0 ? '<div class="space-y-2.5">' + '<div class="flex items-center justify-between px-1">' + '<h3 class="text-[13.5px] font-bold">' + (p === 'week' ? '本周听歌排行' : p === 'month' ? '本月听歌排行' : '本年听歌排行') + '</h3>' + '<span class="text-[11px]" style="color: var(--text-muted);">共 ' + m.periodTracks.length + ' 首 · ' + m.totalPlays + ' 次</span>' + '</div>' + '<div class="fp-rank-list">' + m.periodTracks.slice(0, 30).map(function (t, idx) {
    return '<button type="button" onclick="playFootprintTrack(\'period\', ' + idx + ')" class="fp-rank-row w-full px-3.5 py-2.5 flex items-center gap-3 text-left active:opacity-75 transition-opacity">' + '<span class="w-5 text-center text-[12px] font-bold tabular-nums shrink-0" style="color:' + (idx < 3 ? '#fa233b' : 'var(--text-muted)') + ';">' + (idx + 1) + '</span>' + '<img src="' + escapeHTML(t.cover) + '" referrerpolicy="no-referrer" alt="" class="w-10 h-10 rounded-xl object-cover shrink-0 bg-white/5" loading="lazy" />' + '<div class="min-w-0 flex-1">' + '<div class="text-[13.5px] font-semibold truncate">' + escapeHTML(t.title) + '</div>' + '<div class="text-[11.5px] truncate mt-0.5" style="color: var(--text-sub);">' + escapeHTML(t.artist) + '</div>' + '</div>' + '<span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums shrink-0" style="background: rgba(250,35,59,0.12); color: #fa233b;">' + t.playCount + ' 次</span>' + '</button>';
  }).join('') + '</div>' + '</div>' : '';
  var html = '<div id="fpSwipeBody" class="space-y-4 pb-12">' +
  // 周 | 月 | 年 弹簧分段滑轨
  '<div class="fp-seg-bar">' + '<div id="footprintSegGlider" class="fp-seg-glider" style="transform: translate3d(' + tabIdx * 100 + '%, 0, 0);"></div>' + '<button type="button" onclick="openListeningInsightPage(\'week\', 0)" class="fp-seg-btn' + (p === 'week' ? ' active' : '') + '">周</button>' + '<button type="button" onclick="openListeningInsightPage(\'month\', 0)" class="fp-seg-btn' + (p === 'month' ? ' active' : '') + '">月</button>' + '<button type="button" onclick="openListeningInsightPage(\'year\', 0)" class="fp-seg-btn' + (p === 'year' ? ' active' : '') + '">年</button>' + '</div>' +
  // 日期范围步进器 ◀ 12.13 - 12.19 ▶
  '<div class="flex items-center justify-between px-4 py-0.5">' + '<button type="button" onclick="stepFootprintDate(-1)" aria-label="上一周期" class="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform" style="opacity:' + (m.canGoPrev ? '0.9' : '0.28') + '; color: var(--text-main);">' + '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="15 5 7 12 15 19"></polygon></svg>' + '</button>' + '<span class="text-[15px] font-bold tracking-tight tabular-nums">' + escapeHTML(m.rangeLabel) + '</span>' + '<button type="button" onclick="stepFootprintDate(1)" aria-label="下一周期" class="w-8 h-8 rounded-full flex items-center justify-center active:scale-90 transition-transform" style="opacity:' + (m.canGoNext ? '0.9' : '0.28') + '; color: var(--text-main);">' + '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="9 5 17 12 9 19"></polygon></svg>' + '</button>' + '</div>' +
  // 核心大圆角数据卡片（图六同款：顶部浅色水印 + 右侧粗体时长 + 红橙圆头胶囊柱状图 + 悬浮气泡 + 底部封面架）
  '<div id="fpHeroCard" class="fp-hero-card space-y-3">' + '<div class="flex items-start justify-between">' + '<div class="text-[24px] font-extrabold tracking-tight leading-none select-none" style="color: var(--text-main); opacity: 0.16;">' + escapeHTML(m.watermarkTitle) + '</div>' + '<button type="button" onclick="showFootprintRuleTip()" aria-label="统计说明" class="w-6 h-6 rounded-full flex items-center justify-center active:scale-90" style="border: 1px solid var(--card-border); color: var(--text-muted); font-size: 11px; font-weight: 700;">i</button>' + '</div>' + '<div class="text-right pr-1">' + '<div id="fpHeroDurationVal" class="inline-flex items-baseline justify-end">' + formatHeroDurationHtml(m.totalSec) + '</div>' + '<div id="fpActiveSummaryVal" class="text-[12.5px] font-medium mt-1 tabular-nums" style="color: var(--text-sub);">' + escapeHTML(m.activeSummary) + '</div>' + '</div>' +
  // 渐变圆头胶囊柱状图 + 交互式悬浮气泡
  '<div class="fp-chart-stage">' + '<div class="fp-y-axis tabular-nums">' + '<span id="fpYTop">' + formatYAxisTick(m.niceMaxSec) + '</span>' + '<span id="fpYMid">' + formatYAxisTick(m.niceMaxSec / 2) + '</span>' + '<span>0分钟</span>' + '</div>' + '<div id="fpBarsArea" class="fp-bars-area" style="grid-template-columns: repeat(' + colsCount + ', minmax(0, 1fr)); gap:' + (colsCount >= 12 ? '4px' : '8px') + ';">' + '<div class="fp-grid-line" style="top: 0;"></div>' + '<div class="fp-grid-line" style="top: 67px;"></div>' + '<div class="fp-grid-line" style="top: 134px;"></div>' + '<div id="fpBarTooltip" class="fp-bar-tooltip"></div>' + barsHtml + '</div>' + '</div>' +
  // 卡片底部：选中日期 / 今日收听歌曲封面架
  '<div id="fpSelectedShelf" class="pt-3" style="border-top: 0.5px solid var(--divider);"></div>' + '</div>' + rankedListHtml +
  // 底部实时状态脚标
  '<div class="text-center pt-2 space-y-1">' + '<div class="inline-flex items-center gap-1.5 text-[12px] font-semibold" style="color: var(--text-sub);">' + '<span class="w-1.5 h-1.5 rounded-full" style="background: #22c55e;"></span>' + '<span>2026年12月19日起实时记录中</span>' + '</div>' + '<div id="fpLiveClockText" class="text-[11px] tabular-nums" style="color: var(--text-muted);">实时同步 · ' + liveStamp + '</div>' + '</div>' + '</div>';
  contentEl.innerHTML = html;
  renderFootprintShelfAndTooltip(chosenIdx);
  bindFootprintInteractiveGestures();

  // 丝滑滑动进场反馈（高刷屏同步）
  if (!silent && prevOpen) {
    var heroCard = document.querySelector('#fpHeroCard');
    var dir = slideDir || (FP_PERIOD_ORDER.indexOf(p) >= FP_PERIOD_ORDER.indexOf(prevPeriod) ? 'right' : 'left');
    if (heroCard && typeof heroCard.animate === 'function') {
      var fromX = dir === 'right' ? 28 : -28;
      var dur = state.fpsMode === '30' ? 200 : state.fpsMode === 'max' ? 300 : 250;
      heroCard.animate([{
        opacity: 0.55,
        transform: 'translate3d(' + fromX + 'px, 0, 0)'
      }, {
        opacity: 1,
        transform: 'translate3d(0, 0, 0)'
      }], {
        duration: dur,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
      });
    }
    var prevIdx = FP_PERIOD_ORDER.indexOf(prevPeriod);
    var glider = document.querySelector('#footprintSegGlider');
    if (glider && prevIdx >= 0 && prevIdx !== tabIdx && typeof glider.animate === 'function') {
      var _dur = state.fpsMode === '30' ? 200 : state.fpsMode === 'max' ? 320 : 260;
      glider.animate([{
        transform: 'translate3d(' + prevIdx * 100 + '%, 0, 0)'
      }, {
        transform: 'translate3d(' + tabIdx * 100 + '%, 0, 0)'
      }], {
        duration: _dur,
        easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)'
      });
    }
  }
  if (!prevOpen) {
    contentEl.scrollTop = 0;
    closeAllDrawers();
    state.subReaderOpen = true;
    pageEl.classList.add('open');
    syncFloatingGearVisibility();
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
    var _this37 = this;
    this.stop();
    this.active = true;
    this.virtualTime = fromTime || 0;
    this.virtualDuration = totalDur || 30;
    var chords = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
    var triggerArp = function triggerArp() {
      if (!_this37.active) return;
      var chord = chords[_this37.step % chords.length];
      chord.forEach(function (f, idx) {
        setTimeout(function () {
          if (_this37.active) _this37.playChordNote(f, 1.35);
        }, idx * 140);
      });
      _this37.step++;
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
var PLAY_SINGLE_SOLID_PATH = 'M6.8,4.6 L19.8,12.0 L19.8,12.0 L6.8,19.4 Z';
function applyPlayPauseMorphFrame(t) {
  var ml = document.getElementById('miniMorphLeft');
  var mr = document.getElementById('miniMorphRight');
  var fl = document.getElementById('fullMorphLeft');
  var fr = document.getElementById('fullMorphRight');
  var cl = document.getElementById('collapsedMorphLeft');
  var cr = document.getElementById('collapsedMorphRight');
  var morphStateTag = t >= 0.98 ? 'pause' : t <= 0.025 ? 'play' : 'anim';
  if (t <= 0.025) {
    // 静止播放态：单路径一体化实心三角形，从数学上彻底消灭中间竖直抗锯齿裂缝！
    if (ml) {
      ml.setAttribute('d', PLAY_SINGLE_SOLID_PATH);
      ml.dataset.morphState = 'play';
    }
    if (fl) {
      fl.setAttribute('d', PLAY_SINGLE_SOLID_PATH);
      fl.dataset.morphState = 'play';
    }
    if (cl) {
      cl.setAttribute('d', PLAY_SINGLE_SOLID_PATH);
      cl.dataset.morphState = 'play';
    }
    if (mr) mr.setAttribute('opacity', '0');
    if (fr) fr.setAttribute('opacity', '0');
    if (cr) cr.setAttribute('opacity', '0');
    return;
  }
  var leftPts = lerpPts(PLAY_LEFT_PTS, PAUSE_LEFT_PTS, t);
  var rightPts = lerpPts(PLAY_RIGHT_PTS, PAUSE_RIGHT_PTS, t);
  // 形变过渡前半程：给左半接缝外扩微重叠，确保动画任意一帧都绝不出现白缝/裂缝
  if (t < 0.55) {
    var overlap = 0.72 * (1 - t / 0.55);
    leftPts[1][0] += overlap;
    leftPts[2][0] += overlap;
  }
  var leftD = ptsToPath(leftPts);
  var rightD = ptsToPath(rightPts);
  if (ml) {
    ml.setAttribute('d', leftD);
    ml.dataset.morphState = morphStateTag;
  }
  if (mr) {
    mr.setAttribute('d', rightD);
    mr.setAttribute('opacity', '1');
  }
  if (fl) {
    fl.setAttribute('d', leftD);
    fl.dataset.morphState = morphStateTag;
  }
  if (fr) {
    fr.setAttribute('d', rightD);
    fr.setAttribute('opacity', '1');
  }
  if (cl) {
    cl.setAttribute('d', leftD);
    cl.dataset.morphState = morphStateTag;
  }
  if (cr) {
    cr.setAttribute('d', rightD);
    cr.setAttribute('opacity', '1');
  }
}
var morphSafetyTimer = null;
var morphAnimToken = 0;
function reconcilePlayPauseIconDom() {
  if (morphAnimRaf) return;
  var expectedTag = state.isPlaying ? 'pause' : 'play';
  var expectedProg = state.isPlaying ? 1 : 0;
  var ml = document.getElementById('miniMorphLeft');
  var fl = document.getElementById('fullMorphLeft');
  if (ml && ml.dataset.morphState !== expectedTag || fl && fl.dataset.morphState !== expectedTag) {
    currentMorphProgress = expectedProg;
    applyPlayPauseMorphFrame(expectedProg);
  }
}
function animatePlayPauseMorph(toPlaying) {
  var fullOverlayEl = document.getElementById('fullPlayerOverlay');
  if (fullOverlayEl) fullOverlayEl.classList.toggle('mesh-playing', !!toPlaying);
  var target = toPlaying ? 1 : 0;
  var startVal = currentMorphProgress;
  var myToken = ++morphAnimToken;
  if (morphSafetyTimer) {
    clearTimeout(morphSafetyTimer);
    morphSafetyTimer = null;
  }
  if (morphAnimRaf) {
    cancelAnimationFrame(morphAnimRaf);
    morphAnimRaf = null;
  }
  if (Math.abs(target - startVal) < 0.01) {
    currentMorphProgress = target;
    applyPlayPauseMorphFrame(target);
    return;
  }
  var startTs = performance.now();
  var dur = 210;
  function step(now) {
    if (myToken !== morphAnimToken) return;
    var p = Math.max(0, Math.min(1, (now - startTs) / dur));
    var eased = 1 - Math.pow(1 - p, 3);
    currentMorphProgress = startVal + (target - startVal) * eased;
    applyPlayPauseMorphFrame(currentMorphProgress);
    if (p < 1) {
      morphAnimRaf = requestAnimationFrame(step);
    } else {
      morphAnimRaf = null;
      currentMorphProgress = target;
      applyPlayPauseMorphFrame(target);
    }
  }
  morphAnimRaf = requestAnimationFrame(step);
  // 兜底防 WebView 后台限帧卡死：取消可能滞后的僵尸 RAF 并强行校准到与 state.isPlaying 100% 一致的最终图标
  morphSafetyTimer = setTimeout(function () {
    morphSafetyTimer = null;
    if (morphAnimRaf) {
      cancelAnimationFrame(morphAnimRaf);
      morphAnimRaf = null;
    }
    morphAnimToken++;
    var finalTarget = state.isPlaying ? 1 : 0;
    currentMorphProgress = finalTarget;
    applyPlayPauseMorphFrame(finalTarget);
  }, dur + 55);
}

/* =========================================================================
   6. 列表歌曲卡片、音乐库 2×2 + 封面歌单、六大平台账号中心统一渲染
   ========================================================================= */
function createTrackRowHTML(track, listType, idx) {
  var current = state.queue[state.currentIndex];
  var isCurrent = current && current.id === track.id;
  var durSec = track.isPreview ? track.duration || 30 : track.duration || track.originDuration || 210;
  var durLabel = formatTime(durSec);
  var activeColor = isCurrent ? 'color: #fa233b;' : '';
  var fallbackCover = buildFallbackCoverForProvider(track.provider || '', track.title);
  var subParts = [track.artist || '未知歌手'];
  if (track.album && !/单曲|电台/.test(track.album)) subParts.push(track.album);else if (track.source) subParts.push(track.source);
  var reasonTag = listType === 'discover' && track.recReason ? '<span class="discover-reason-tag">' + escapeHTML(track.recReason) + '</span>' : '';
  var dislikeBtn = listType === 'discover' ? '<button type="button" onclick="dislikeDiscoverTrack(\'' + escapeHTML(track.id) + '\', event)" aria-label="不感兴趣" class="discover-dislike-btn" title="减少此类推荐">' + '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' + '</button>' : '';
  var isLikedRow = !!track.liked || Array.isArray(state.likedTracks) && state.likedTracks.some(function (lt) {
    if (!lt) return false;
    if (lt.id === track.id) return true;
    var lk = normalizeMusicText(lt.title + '|' + (lt.artist || '').split('/')[0]);
    var tk = normalizeMusicText(track.title + '|' + (track.artist || '').split('/')[0]);
    return !!(lk && tk && lk === tk);
  });
  var likedHeartHtml = isLikedRow ? '<svg class="row-liked-heart" viewBox="0 0 24 24" fill="currentColor" aria-label="已收藏"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>' : '';
  return '<div data-track-id="' + escapeHTML(track.id) + '" onclick="playTrackFromList(\'' + escapeHTML(listType) + '\', ' + idx + ')" class="am-track-row">' + '<img src="' + escapeHTML(track.cover || fallbackCover) + '" referrerpolicy="no-referrer" onerror="handleTrackCoverError(this, \'' + escapeHTML(track.id) + '\', \'' + fallbackCover + '\')" alt="" class="w-12 h-12 rounded-[10px] object-cover shrink-0 shadow-sm bg-white/5" loading="lazy" />' + '<div class="min-w-0 flex-1">' + '<div class="text-[14.5px] font-semibold leading-snug truncate" style="' + activeColor + '">' + escapeHTML(track.title) + '</div>' + '<div class="text-[12px] truncate mt-0.5" style="color: var(--text-sub);">' + reasonTag + escapeHTML(subParts.join(' · ')) + '</div>' + '</div>' + '<div class="flex items-center gap-1.5 shrink-0 pl-1">' + likedHeartHtml + '<span class="text-[11.5px] font-medium tabular-nums" style="color: var(--text-muted);">' + durLabel + '</span>' + (isCurrent && state.isPlaying ? '<div class="flex items-end gap-[2px] h-3.5 playing"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></div>' : '') + dislikeBtn + '</div>' + '</div>';
}
function syncSearchStageMode() {
  var navWrap = document.getElementById('floatingNavWrap');
  var filterBar = document.getElementById('searchPluginFilterBar');
  var emptyWrap = document.getElementById('searchEmptyWrap');
  var hasResults = state.searchResults.length > 0;
  var inSearch = state.activeTab === 1 && !state.activePlaylistDetail && !state.fullPlayerOpen && !state.subReaderOpen;
  if (navWrap) {
    navWrap.classList.toggle('search-morphed', inSearch);
  }
  if (filterBar) {
    filterBar.classList.toggle('hidden', !hasResults);
  }
  if (emptyWrap) {
    emptyWrap.classList.toggle('hidden', hasResults);
  }
}
function exitSearchMorphMode() {
  var inp = document.getElementById('globalSearchInput');
  if (inp) inp.blur();
  if (Array.isArray(state.tabHistory) && state.tabHistory.length > 1) {
    state.tabHistory.pop();
    var prevTab = state.tabHistory[state.tabHistory.length - 1];
    switchTab(prevTab !== 1 ? prevTab : 0, true);
  } else {
    switchTab(0, true);
  }
}
function getLikedTracks() {
  return Array.isArray(state.likedTracks) ? state.likedTracks.slice() : [];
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
    syncSearchStageMode();
    var filterKey = state.selectedPluginFilter || 'ALL';
    var pools = state.searchChannelPools || {};
    var filtered = state.searchResults;
    if (filterKey !== 'ALL') {
      if (Array.isArray(pools[filterKey]) && pools[filterKey].length > 0) {
        filtered = pools[filterKey];
      } else if (filterKey.indexOf('custom:') === 0) {
        var cid = filterKey.slice(7);
        filtered = state.searchResults.filter(function (t) {
          return t.customPluginId === cid;
        });
      } else {
        filtered = state.searchResults.filter(function (t) {
          return getCanonicalChannelInfo(t).key === filterKey || t.provider === filterKey || t.source === filterKey || filterKey === 'joox' && !!t.jooxId || filterKey === 'tencent' && !!t.tencentId || filterKey === 'netease' && !!t.neteaseId;
        });
      }
    }
    var skipOriginalGate = filterKey === 'bilibili' || filterKey.indexOf('custom:') === 0 || filterKey.indexOf('ext:') === 0;
    if (state.onlyOriginalFilter && !skipOriginalGate) {
      var pure = filtered.filter(function (t) {
        return !isLikelyAiOrCover(t);
      });
      if (pure.length > 0) filtered = pure;
    }
    state.activeSearchViewList = filtered.slice();
    if (state.searchChannelLoading) {
      searchEl.innerHTML = '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">正在向该音源通道直连检索全量结果...</div>';
    } else if (state.searchResults.length === 0 && filtered.length === 0) {
      searchEl.innerHTML = '';
    } else if (filtered.length === 0) {
      searchEl.innerHTML = '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">该通道暂无匹配曲目，可点此切换「全部音源」或检查插件网络状态</div>';
    } else {
      searchEl.innerHTML = filtered.map(function (t, viewIdx) {
        return createTrackRowHTML(t, 'search-filtered', viewIdx);
      }).join('');
    }
  }

  /* 音乐库 & 我的页面 资产统计同步刷新 */
  var likedTracks = getLikedTracks();
  var localAndDl = getLocalAndDownloadedTracks();
  var likedLabel = document.getElementById('likedCountLabel');
  if (likedLabel) likedLabel.textContent = likedTracks.length + ' 首';
  var recentLabel = document.getElementById('recentCountLabel');
  if (recentLabel) recentLabel.textContent = state.recentTracks.length + ' 首';
  var localLabel = document.getElementById('localCountLabel');
  if (localLabel) localLabel.textContent = localAndDl.length + ' 首';
  updateMineListeningInsightTiles();
  renderDiscoverFooter();
  renderSearchFilterBar();
  renderLibraryPlaylists();
  renderAccountsAndPlugins();
  renderQueueDrawerList();
  if (state.activePlaylistDetail) {
    refreshActivePlaylistDetailRows();
  }
  updateLocatePlayingFab();
}
function renderDiscoverFooter() {
  var footer = document.getElementById('discoverFooterArea');
  if (!footer) return;
  var count = state.discoverList.length;
  if (state.discoverLoadingMore) {
    footer.innerHTML = '<div class="inline-flex items-center gap-2 px-4 py-2 rounded-full coda-card text-[12px]" style="color: var(--text-sub);">' + '<span>正在根据你的听歌偏好发现更多原唱 (' + count + '/50)...</span>' + '</div>';
  } else if (count >= 50) {
    footer.innerHTML = '<div class="space-y-2.5 pt-1">' + '<p class="text-[11.5px]" style="color: var(--text-muted);">已为你呈现满 50 首专属推荐</p>' + '<button type="button" onclick="runSpotifySmartRecommend(false, true)" ' + 'class="px-6 py-2.5 rounded-full text-[13px] font-semibold text-white shadow-lg active:scale-95 transition-transform" ' + 'style="background: linear-gradient(135deg, #fa233b, #e11d48);">' + '换一批全新 50 首推荐' + '</button>' + '</div>';
  } else {
    footer.innerHTML = '<button type="button" onclick="loadMoreSpotifyRecommendations()" class="px-4 py-2 rounded-full coda-card text-[12px] font-medium active:scale-95 transition-transform" style="color: var(--text-sub);">' + '继续加载更多推荐 (' + count + '/50) ↓' + '</button>';
  }
}
function toggleOnlyOriginalFilter() {
  state.onlyOriginalFilter = !state.onlyOriginalFilter;
  renderAllLists();
  showMiniNotice(state.onlyOriginalFilter ? '已开启纯原唱过滤（自动拦截 AI 与翻唱）' : '已显示全部版本（含翻唱 / Live）');
}

/* 平台规范化归类整合器：自动将内置源与第三方插件（如 B站 / 网易云 / QQ / 酷狗 / 酷我 / JOOX）合并至唯一对应入口，杜绝双 B站空标签！ */
var CANONICAL_CHANNEL_META = {
  netease: {
    key: 'netease',
    label: '网易云音乐'
  },
  tencent: {
    key: 'tencent',
    label: 'QQ音乐'
  },
  joox: {
    key: 'joox',
    label: 'JOOX 亚太'
  },
  kugou: {
    key: 'kugou',
    label: '酷狗音乐'
  },
  kuwo: {
    key: 'kuwo',
    label: '酷我音乐'
  },
  bilibili: {
    key: 'bilibili',
    label: 'B站音乐'
  },
  deezer: {
    key: 'deezer',
    label: 'Deezer 全球'
  },
  audius: {
    key: 'audius',
    label: 'Audius 全球'
  }
};
function getCanonicalChannelInfo(obj) {
  if (!obj) return {
    key: 'netease',
    label: '网易云音乐'
  };
  var rawProv = String(obj.provider || '').toLowerCase().trim();
  var hay = (rawProv + ' ' + String(obj.name || '') + ' ' + String(obj.id || '') + ' ' + String(obj.url || '') + ' ' + String(obj.source || '')).toLowerCase();
  if (rawProv === 'bilibili' || obj.bvid || /bilibili|bili|b站|哔哩/.test(hay)) {
    return CANONICAL_CHANNEL_META.bilibili;
  }
  if (rawProv === 'netease' || /netease|网易|cloudmusic|\bncm\b|\bwy\b/.test(hay)) {
    return CANONICAL_CHANNEL_META.netease;
  }
  if (rawProv === 'tencent' || /tencent|qq音乐|qqmusic|\bqq\b|\btx\b/.test(hay)) {
    return CANONICAL_CHANNEL_META.tencent;
  }
  if (rawProv === 'joox' || /joox/.test(hay)) {
    return CANONICAL_CHANNEL_META.joox;
  }
  if (rawProv === 'kugou' || /kugou|酷狗|\bkg\b/.test(hay)) {
    return CANONICAL_CHANNEL_META.kugou;
  }
  if (rawProv === 'kuwo' || /kuwo|酷我|\bkw\b/.test(hay)) {
    return CANONICAL_CHANNEL_META.kuwo;
  }
  if (rawProv === 'deezer' || /deezer/.test(hay)) {
    return CANONICAL_CHANNEL_META.deezer;
  }
  if (rawProv === 'audius' || /audius/.test(hay)) {
    return CANONICAL_CHANNEL_META.audius;
  }
  var cleanLabel = String(obj.name || obj.source || rawProv || '第三方源').replace(/^插件\s*[·•-]\s*/i, '').trim() || '第三方源';
  var normKey = normalizeMusicText(cleanLabel) || String(obj.id || 'ext');
  return {
    key: 'ext:' + normKey,
    label: cleanLabel
  };
}
function getCustomPluginsForCanonicalKey(canonicalKey) {
  return (state.plugins || []).filter(function (p) {
    if (!p || !p.enabled || !p.isCustomPlugin || !runtimePlugins.has(p.id)) return false;
    return getCanonicalChannelInfo(p).key === canonicalKey;
  });
}
function renderSearchFilterBar() {
  var bar = document.getElementById('searchPluginFilterBar');
  if (!bar) return;
  var enabledPlugins = state.plugins.filter(function (p) {
    return p.enabled;
  });
  var groupedOrder = [];
  var groupedMap = new Map();
  enabledPlugins.forEach(function (p) {
    var info = getCanonicalChannelInfo(p);
    if (!groupedMap.has(info.key)) {
      groupedMap.set(info.key, {
        key: info.key,
        label: info.label,
        count: 1
      });
      groupedOrder.push(info.key);
    } else {
      groupedMap.get(info.key).count += 1;
    }
  });
  var html = '<button type="button" onclick="toggleOnlyOriginalFilter()" class="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ' + (state.onlyOriginalFilter ? 'text-white' : 'coda-card') + '" style="' + (state.onlyOriginalFilter ? 'background: #fa233b;' : 'color: var(--text-sub);') + '">' + (state.onlyOriginalFilter ? '纯原唱 ✓' : '含翻唱') + '</button>' + '<button type="button" onclick="setPluginSearchFilter(\'ALL\')" class="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ' + (state.selectedPluginFilter === 'ALL' ? 'bg-amber-500 text-black font-semibold' : 'coda-card') + '">全部音源</button>';
  groupedOrder.forEach(function (key) {
    var g = groupedMap.get(key);
    var active = state.selectedPluginFilter === g.key;
    var tip = g.count > 1 ? '已自动整合 ' + g.count + ' 个同类音源' : g.label;
    html += '<button type="button" title="' + escapeHTML(tip) + '" onclick="setPluginSearchFilter(\'' + escapeHTML(g.key).replace(/'/g, '&#39;') + '\')" class="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ' + (active ? 'bg-amber-500 text-black font-semibold' : 'coda-card') + '">' + escapeHTML(g.label) + '</button>';
  });
  bar.innerHTML = html;
}
function runSingleChannelSearch(_x, _x2) {
  return _runSingleChannelSearch.apply(this, arguments);
}
function _runSingleChannelSearch() {
  _runSingleChannelSearch = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee42(filterKey, query) {
    var q, tasks, matchedCustom, settled, merged, seen;
    return _regenerator().w(function (_context42) {
      while (1) switch (_context42.n) {
        case 0:
          q = String(query || '').trim();
          if (q) {
            _context42.n = 1;
            break;
          }
          return _context42.a(2, []);
        case 1:
          tasks = [];
          if (filterKey === 'bilibili') {
            tasks.push(searchBilibiliDirect(q, 24, '').then(function (direct) {
              return direct && direct.length ? direct : searchGdSource('bilibili', q, 20, '');
            }));
          } else if (filterKey === 'netease') {
            tasks.push(searchNeteaseDirect(q, 28, ''));
            tasks.push(searchVkeysNetease(q, 14, ''));
          } else if (filterKey === 'tencent') {
            tasks.push(searchTencentOfficial(q, 24, ''));
            tasks.push(searchVkeysTencent(q, 18, ''));
          } else if (filterKey === 'joox') {
            tasks.push(searchGdSource('joox', q, 25, ''));
          } else if (filterKey === 'kugou') {
            tasks.push(searchGdSource('kugou', q, 20, ''));
          } else if (filterKey === 'kuwo') {
            tasks.push(searchGdSource('kuwo', q, 20, ''));
          } else if (filterKey === 'deezer') {
            tasks.push(searchDeezerGlobal(q, 20, ''));
          } else if (filterKey === 'audius') {
            tasks.push(searchAudiusTracks(q, 16, ''));
          } else if (filterKey.indexOf('custom:') === 0) {
            tasks.push(searchSingleCustomPlugin(filterKey.slice(7), q, 24));
          }

          // 自动合并同平台的全部第三方自定义插件（如用户导入的 B站/QQ/酷狗/网易云/YouTube 插件全部统一进该通道！）
          matchedCustom = getCustomPluginsForCanonicalKey(filterKey);
          matchedCustom.forEach(function (p) {
            tasks.push(searchSingleCustomPlugin(p.id, q, 24));
          });
          if (tasks.length) {
            _context42.n = 2;
            break;
          }
          return _context42.a(2, []);
        case 2:
          _context42.n = 3;
          return Promise.allSettled(tasks);
        case 3:
          settled = _context42.v;
          merged = [];
          seen = new Set();
          settled.forEach(function (s) {
            if (s.status !== 'fulfilled' || !Array.isArray(s.value)) return;
            s.value.forEach(function (item) {
              if (!item || !item.title) return;
              var bv = extractBvidFromTrack(item);
              if (bv && !item.bvid) item.bvid = bv;
              var dk = bv ? 'bv:' + bv : normalizeMusicText(item.title) + '|' + normalizeMusicText((item.artist || '').split(/[\/,&、]/)[0]);
              if (!seen.has(dk)) {
                seen.add(dk);
                merged.push(item);
              }
            });
          });
          return _context42.a(2, merged);
      }
    }, _callee42);
  }));
  return _runSingleChannelSearch.apply(this, arguments);
}
function setPluginSearchFilter(_x3) {
  return _setPluginSearchFilter.apply(this, arguments);
}
function _setPluginSearchFilter() {
  _setPluginSearchFilter = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee43(filterName) {
    var pools, fetched, _t36;
    return _regenerator().w(function (_context43) {
      while (1) switch (_context43.p = _context43.n) {
        case 0:
          state.selectedPluginFilter = filterName;
          pools = state.searchChannelPools || {};
          if (!(filterName !== 'ALL' && state.lastSearchQuery && (!Array.isArray(pools[filterName]) || pools[filterName].length < 4))) {
            _context43.n = 5;
            break;
          }
          state.searchChannelLoading = true;
          renderAllLists();
          _context43.p = 1;
          _context43.n = 2;
          return runSingleChannelSearch(filterName, state.lastSearchQuery);
        case 2:
          fetched = _context43.v;
          if (fetched && fetched.length) {
            state.searchChannelPools[filterName] = fetched;
            hydrateMissingCovers(fetched);
          }
          _context43.n = 4;
          break;
        case 3:
          _context43.p = 3;
          _t36 = _context43.v;
        case 4:
          state.searchChannelLoading = false;
        case 5:
          renderAllLists();
        case 6:
          return _context43.a(2);
      }
    }, _callee43, null, [[1, 3]]);
  }));
  return _setPluginSearchFilter.apply(this, arguments);
}
/* 音乐库下方 Apple Music 2 列大封面正方形歌单网格 */
var curatedPlaylistCache = {};
function setLibrarySegment(seg) {
  state.librarySegment = seg || 'ALL';
  state.libraryExpanded = false;
  renderLibraryPlaylists();
}
function toggleLibraryExpand() {
  state.libraryExpanded = !state.libraryExpanded;
  renderLibraryPlaylists();
}
var CUSTOM_PLAYLIST_SWATCHES = [{
  c1: '#fa233b',
  c2: '#5b0f26',
  label: '红莓',
  tint: '#fa233b'
}, {
  c1: '#0284c7',
  c2: '#0f172a',
  label: '深海',
  tint: '#0284c7'
}, {
  c1: '#7c3aed',
  c2: '#1e1038',
  label: '星夜',
  tint: '#7c3aed'
}, {
  c1: '#10b981',
  c2: '#064e3b',
  label: '森林',
  tint: '#10b981'
}, {
  c1: '#f59e0b',
  c2: '#451a03',
  label: '落日',
  tint: '#f59e0b'
}, {
  c1: '#ec4899',
  c2: '#4a044e',
  label: '霓虹',
  tint: '#ec4899'
}];
var playlistEditorState = {
  editId: '',
  editKind: 'custom',
  coverDataUrl: '',
  tint: '#fa233b',
  pendingAddCurrentTrack: false
};
var managedPlaylistCtx = {
  id: '',
  title: '',
  kind: ''
};
var longPressJustFiredTs = 0;
function getOrderedLibraryPlaylists(allItems) {
  var pinnedSet = new Set(state.pinnedPlaylistIds || []);
  var orderMap = {};
  (state.playlistOrder || []).forEach(function (id, idx) {
    orderMap[id] = idx;
  });
  return allItems.slice().sort(function (a, b) {
    var aPin = pinnedSet.has(a.id) ? 1 : 0;
    var bPin = pinnedSet.has(b.id) ? 1 : 0;
    if (aPin !== bPin) return bPin - aPin;
    var aOrd = orderMap[a.id] !== undefined ? orderMap[a.id] : 99999;
    var bOrd = orderMap[b.id] !== undefined ? orderMap[b.id] : 99999;
    if (aOrd !== bOrd) return aOrd - bOrd;
    return 0;
  });
}
function toggleLibraryMorePopover(e) {
  if (e) e.stopPropagation();
  var pop = document.getElementById('libraryMorePopover');
  if (!pop) return;
  var open = !pop.classList.contains('open');
  pop.classList.toggle('open', open);
  if (open) syncLibraryLayoutMenuUI();
}
function closeLibraryMorePopover() {
  var pop = document.getElementById('libraryMorePopover');
  if (pop) pop.classList.remove('open');
}
function syncLibraryLayoutMenuUI() {
  var cols = state.libraryGridCols === 3 || state.libraryGridCols === 4 ? state.libraryGridCols : 2;
  document.querySelectorAll('.lib-col-btn').forEach(function (btn) {
    btn.classList.toggle('active', parseInt(btn.getAttribute('data-lib-col') || '2', 10) === cols);
  });
  var doneBtn = document.getElementById('libraryReorderDoneBtn');
  var lbl = document.getElementById('libraryReorderMenuLabel');
  if (doneBtn) doneBtn.classList.toggle('hidden', !state.libraryReorderMode);
  if (lbl) lbl.textContent = state.libraryReorderMode ? '退出拖拽排序' : '拖动调整顺序';
}
function setLibraryGridCols(cols) {
  var target = cols === 3 || cols === 4 ? cols : 2;
  state.libraryGridCols = target;
  try {
    localStorage.setItem('joefree_lib_cols_v1', String(target));
  } catch (_) {}
  nativeBridge.haptic('tick');
  syncLibraryLayoutMenuUI();
  renderLibraryPlaylists();
  closeLibraryMorePopover();
}
function toggleLibraryReorderMode(forceVal) {
  var next = typeof forceVal === 'boolean' ? forceVal : !state.libraryReorderMode;
  state.libraryReorderMode = next;
  if (next) state.libraryExpanded = true;
  nativeBridge.haptic('tick');
  closeLibraryMorePopover();
  syncLibraryLayoutMenuUI();
  renderLibraryPlaylists();
  if (next) showMiniNotice('按住任意歌单卡片拖动即可调换位置，完成后点右上角「完成」');
}
document.addEventListener('click', function (e) {
  var pop = document.getElementById('libraryMorePopover');
  if (!pop || !pop.classList.contains('open')) return;
  if (!pop.contains(e.target) && !e.target.closest('#libraryMoreMenuBtn')) {
    pop.classList.remove('open');
  }
});
function renderLibraryPlaylists() {
  document.querySelectorAll('.pl-drag-floating-clone').forEach(function (n) {
    return n.remove();
  });
  var container = document.getElementById('libraryPlaylistsGrid');
  var countLabel = document.getElementById('libraryPlaylistCountLabel');
  var segBar = document.getElementById('libraryPlaylistSegments');
  var expandWrap = document.getElementById('libraryPlaylistsExpandWrap');
  if (!container) return;
  var cols = state.libraryGridCols === 3 || state.libraryGridCols === 4 ? state.libraryGridCols : 2;
  container.className = cols === 4 ? 'lib-grid-4' : cols === 3 ? 'lib-grid-3' : 'lib-grid-2';
  container.classList.toggle('pl-reorder-mode', !!state.libraryReorderMode);
  syncLibraryLayoutMenuUI();
  var allItems = [];
  var segCounts = {
    ALL: 0,
    custom: 0,
    curated: 0
  };
  var segLabels = {
    ALL: '全部',
    custom: '自创歌单',
    curated: '官方精选'
  };

  // 0. 用户自创歌单（支持自定义名字、自定义相册封面、自由收藏歌曲）
  var customList = state.customPlaylists || [];
  customList.forEach(function (pl) {
    segCounts.custom++;
    allItems.push({
      id: 'custom-' + pl.id,
      kind: 'custom',
      rawId: pl.id,
      seg: 'custom',
      title: pl.title,
      subtitle: '自创 · ' + (pl.tracks ? pl.tracks.length : 0) + ' 首',
      cover: pl.cover || makeSvgCover(pl.tint || '#fa233b', '#1a1018', '#ffffff', pl.title.slice(0, 2))
    });
  });

  // 1. 按各已同步平台归类真实个人歌单
  Object.keys(state.accountSyncedPlaylists || {}).forEach(function (accId) {
    var arr = state.accountSyncedPlaylists[accId];
    if (!Array.isArray(arr) || !arr.length) return;
    var acc = state.accounts.find(function (a) {
      return a.id === accId;
    });
    var segKey = 'acc_' + accId;
    segLabels[segKey] = acc ? acc.name.replace('音乐', '') : accId;
    segCounts[segKey] = arr.length;
    arr.forEach(function (pl) {
      allItems.push({
        id: 'synced-' + accId + '-' + pl.id,
        kind: 'synced',
        rawId: pl.id,
        seg: segKey,
        title: pl.title,
        subtitle: (pl.badge || '账号同步') + ' · ' + (pl.trackCount || (pl.tracks ? pl.tracks.length : 0)) + ' 首',
        cover: pl.cover || DEFAULT_TRACKS[0].cover
      });
    });
  });

  // 2. 用户通过分享链接 / 酷狗码永久导入的真实歌单
  var imported = state.importedPlaylists || [];
  if (imported.length) {
    segLabels.imported = '已导入';
    segCounts.imported = imported.length;
    imported.forEach(function (pl) {
      allItems.push({
        id: 'imported-' + pl.id,
        kind: 'imported',
        rawId: pl.id,
        seg: 'imported',
        title: pl.title,
        subtitle: '已导入 · ' + (pl.tracks ? pl.tracks.length : 0) + ' 首',
        cover: pl.cover || DEFAULT_TRACKS[1].cover
      });
    });
  }

  // 3. 四大实时官方精选歌单
  CURATED_PLAYLISTS.forEach(function (pl) {
    var cached = curatedPlaylistCache[pl.id];
    segCounts.curated++;
    allItems.push({
      id: pl.id,
      kind: 'curated',
      rawId: pl.id,
      seg: 'curated',
      title: pl.title,
      subtitle: pl.badge + (cached && cached.length ? ' · ' + cached.length + ' 首' : ' · 官方实时'),
      cover: pl.cover
    });
  });
  var orderedAll = getOrderedLibraryPlaylists(allItems);
  segCounts.ALL = orderedAll.length;
  if (!segCounts[state.librarySegment]) state.librarySegment = 'ALL';
  if (segBar) {
    var segKeys = Object.keys(segCounts).filter(function (k) {
      return segCounts[k] > 0;
    });
    segBar.innerHTML = segKeys.map(function (k) {
      var active = state.librarySegment === k;
      return '<button type="button" onclick="setLibrarySegment(\'' + k + '\')" ' + 'class="px-3 py-1 rounded-full text-[11.5px] font-medium shrink-0 transition-colors ' + (active ? 'text-white font-semibold' : 'coda-card') + '" ' + 'style="' + (active ? 'background: var(--contrast-btn-bg); color: var(--contrast-btn-fg);' : 'color: var(--text-sub);') + '">' + escapeHTML(segLabels[k] || k) + ' (' + segCounts[k] + ')' + '</button>';
    }).join('');
  }
  var filtered = state.librarySegment === 'ALL' ? orderedAll : orderedAll.filter(function (it) {
    return it.seg === state.librarySegment;
  });
  if (countLabel) {
    countLabel.textContent = filtered.length + ' 个歌单';
  }
  var pinnedSet = new Set(state.pinnedPlaylistIds || []);
  var limitShow = state.libraryExpanded || state.libraryReorderMode ? filtered.length : Math.max(cols === 4 ? 8 : cols === 3 ? 6 : 4, Math.min(cols === 4 ? 12 : cols === 3 ? 9 : 6, filtered.length));
  var visible = filtered.slice(0, limitShow);
  var coverRadius = cols === 4 ? 'rounded-[10px]' : cols === 3 ? 'rounded-[12px]' : 'rounded-[16px]';
  var titleClass = cols === 4 ? 'text-[10.5px] font-semibold leading-tight truncate mt-1.5' : cols === 3 ? 'text-[12px] font-semibold leading-snug truncate mt-1.5' : 'text-[13.5px] font-semibold leading-snug truncate mt-2';
  var showSub = cols < 4;
  var showDot = cols < 4;
  container.innerHTML = visible.map(function (item) {
    var isPinned = pinnedSet.has(item.id);
    var safeId = escapeHTML(item.id);
    var safeTitle = escapeHTML(item.title).replace(/'/g, '&#39;');
    return '<div data-pl-card-id="' + safeId + '" data-pl-card-title="' + safeTitle + '" data-pl-card-kind="' + escapeHTML(item.kind || '') + '" ' + 'onclick="handlePlaylistCardTap(\'' + safeId + '\')" ' + 'class="group cursor-pointer active:scale-[0.97] transition-transform select-none relative">' + '<div class="relative aspect-square w-full ' + coverRadius + ' overflow-hidden shadow-md bg-white/5">' + '<img src="' + escapeHTML(item.cover) + '" referrerpolicy="no-referrer" alt="" class="w-full h-full object-cover pointer-events-none" loading="lazy" />' + (isPinned ? '<span class="playlist-pin-badge">置顶</span>' : '') + (showDot ? '<button type="button" onclick="event.stopPropagation(); openPlaylistManageDrawer(\'' + safeId + '\', \'' + safeTitle + '\', \'' + escapeHTML(item.kind || '') + '\')" aria-label="管理歌单" class="playlist-more-dot">' + '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.9"></circle><circle cx="12" cy="12" r="1.9"></circle><circle cx="18.5" cy="12" r="1.9"></circle></svg>' + '</button>' : '') + '</div>' + '<div class="px-0.5">' + '<div class="' + titleClass + '">' + escapeHTML(item.title) + '</div>' + (showSub ? '<div class="text-[11px] truncate mt-0.5" style="color: var(--text-muted);">' + escapeHTML(item.subtitle) + '</div>' : '') + '</div>' + '</div>';
  }).join('');

  // iOS Springboard 级 FLIP 悬浮跟手拖拽换位引擎：
  // 1) 克隆体 fixed 精准锁定抓手偏移量，绝不漂移或闪跳；2) 换位时全体兄弟卡片 FLIP 丝滑让位；3) 松手平滑飞落归槽 + 边缘自动滚屏！
  var persistCurrentDomOrder = function persistCurrentDomOrder() {
    var domIds = Array.from(container.querySelectorAll('[data-pl-card-id]')).map(function (el) {
      return el.getAttribute('data-pl-card-id');
    }).filter(Boolean);
    var fullIds = getAllCurrentLibraryCardIds();
    var rest = fullIds.filter(function (id) {
      return !domIds.includes(id);
    });
    state.playlistOrder = domIds.concat(rest);
    persistUserVault();
  };
  var animateFlipGridSwap = function animateFlipGridSwap(draggedPlaceholder, targetCard) {
    var siblings = Array.from(container.querySelectorAll('[data-pl-card-id]')).filter(function (el) {
      return el !== draggedPlaceholder;
    });
    var beforeRects = new Map();
    siblings.forEach(function (el) {
      return beforeRects.set(el, el.getBoundingClientRect());
    });
    var allCards = Array.from(container.children);
    var myIdx = allCards.indexOf(draggedPlaceholder);
    var tIdx = allCards.indexOf(targetCard);
    if (myIdx < 0 || tIdx < 0 || myIdx === tIdx) return false;
    if (myIdx < tIdx) container.insertBefore(draggedPlaceholder, targetCard.nextSibling);else container.insertBefore(draggedPlaceholder, targetCard);
    siblings.forEach(function (el) {
      var prev = beforeRects.get(el);
      var next = el.getBoundingClientRect();
      if (!prev) return;
      var dx = prev.left - next.left;
      var dy = prev.top - next.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        if (typeof el.animate === 'function') {
          el.animate([{
            transform: 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)'
          }, {
            transform: 'translate3d(0,0,0)'
          }], {
            duration: 260,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
          });
        }
      }
    });
    return true;
  };
  container.querySelectorAll('[data-pl-card-id]').forEach(function (card) {
    var holdTimer = null;
    var menuTimer = null;
    var dragging = false;
    var moved = false;
    var grabOffX = 0;
    var grabOffY = 0;
    var downX = 0;
    var downY = 0;
    var lastX = 0;
    var lastY = 0;
    var lastSwapTs = 0;
    var floatingClone = null;
    var autoScrollRaf = null;
    var clearTimers = function clearTimers() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      if (menuTimer) {
        clearTimeout(menuTimer);
        menuTimer = null;
      }
    };
    var stopAutoScroll = function stopAutoScroll() {
      if (autoScrollRaf) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = null;
      }
    };
    var cleanupFloating = function cleanupFloating() {
      stopAutoScroll();
      if (floatingClone) {
        floatingClone.remove();
        floatingClone = null;
      }
      card.classList.remove('pl-drag-placeholder');
    };
    var startSpringboardDrag = function startSpringboardDrag(e) {
      if (dragging) return;
      dragging = true;
      moved = false;
      var rect = card.getBoundingClientRect();
      grabOffX = e.clientX - rect.left;
      grabOffY = e.clientY - rect.top;
      lastX = e.clientX;
      lastY = e.clientY;
      floatingClone = card.cloneNode(true);
      floatingClone.classList.remove('active:scale-[0.97]', 'transition-transform');
      floatingClone.classList.add('pl-drag-floating-clone');
      floatingClone.style.width = rect.width + 'px';
      floatingClone.style.height = rect.height + 'px';
      floatingClone.style.left = rect.left + 'px';
      floatingClone.style.top = rect.top + 'px';
      floatingClone.style.transform = 'translate3d(0,0,0) scale(1.06)';
      document.body.appendChild(floatingClone);
      card.classList.add('pl-drag-placeholder');
      nativeBridge.haptic('heavy');
      longPressJustFiredTs = Date.now();
      // 关键：把移动与松手监听挂在 window 上而非被 insertBefore 重排的 card 上，彻底避免 DOM 换位触发 lostpointercapture 丢松手事件！
      window.addEventListener('pointermove', onWindowMove, {
        passive: false
      });
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);
      var scrollHost = document.getElementById('mainScrollArea');
      var _tickScroll = function tickScroll() {
        if (!dragging || !scrollHost) {
          autoScrollRaf = null;
          return;
        }
        var sRect = scrollHost.getBoundingClientRect();
        if (lastY < sRect.top + 72) scrollHost.scrollTop -= 6;else if (lastY > sRect.bottom - 120) scrollHost.scrollTop += 6;
        autoScrollRaf = requestAnimationFrame(_tickScroll);
      };
      autoScrollRaf = requestAnimationFrame(_tickScroll);
    };
    var detachWindowDrag = function detachWindowDrag() {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
    var onWindowMove = function onWindowMove(e) {
      var cx = e.clientX;
      var cy = e.clientY;
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();
      var vx = cx - lastX;
      lastX = cx;
      lastY = cy;
      if (Math.abs(cx - downX) > 6 || Math.abs(cy - downY) > 6) {
        moved = true;
        if (menuTimer) {
          clearTimeout(menuTimer);
          menuTimer = null;
        }
      }
      if (floatingClone) {
        var curLeft = parseFloat(floatingClone.style.left) || 0;
        var curTop = parseFloat(floatingClone.style.top) || 0;
        var tx = cx - grabOffX - curLeft;
        var ty = cy - grabOffY - curTop;
        var tilt = Math.max(-5.5, Math.min(5.5, vx * 0.35));
        floatingClone.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0) scale(1.06) rotate(' + tilt.toFixed(2) + 'deg)';
      }
      var now = Date.now();
      if (now - lastSwapTs > 110) {
        var overEl = document.elementFromPoint(cx, cy);
        var targetCard = overEl ? overEl.closest('[data-pl-card-id]') : null;
        if (targetCard && targetCard !== card && targetCard.parentNode === container) {
          if (animateFlipGridSwap(card, targetCard)) {
            lastSwapTs = now;
            nativeBridge.haptic('tick');
          }
        }
      }
    };
    var endDrag = function endDrag() {
      clearTimers();
      detachWindowDrag();
      if (!dragging) return;
      dragging = false;
      stopAutoScroll();
      var didMove = moved;
      var cloneRef = floatingClone;
      floatingClone = null;
      if (cloneRef && typeof cloneRef.animate === 'function') {
        var destRect = card.getBoundingClientRect();
        var curRect = cloneRef.getBoundingClientRect();
        var curCx = curRect.left + curRect.width * 0.5;
        var curCy = curRect.top + curRect.height * 0.5;
        var destCx = destRect.left + destRect.width * 0.5;
        var destCy = destRect.top + destRect.height * 0.5;
        var dx = destCx - curCx;
        var dy = destCy - curCy;
        cloneRef.style.left = curCx - destRect.width * 0.5 + 'px';
        cloneRef.style.top = curCy - destRect.height * 0.5 + 'px';
        cloneRef.style.transform = 'translate3d(0,0,0) scale(1.05)';
        var land = cloneRef.animate([{
          transform: 'translate3d(0,0,0) scale(1.05)'
        }, {
          transform: 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(1)'
        }], {
          duration: 220,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards'
        });
        var doneLand = function doneLand() {
          cloneRef.remove();
          card.classList.remove('pl-drag-placeholder');
        };
        land.onfinish = doneLand;
        setTimeout(doneLand, 250);
      } else {
        cleanupFloating();
      }
      if (didMove) {
        longPressJustFiredTs = Date.now();
        persistCurrentDomOrder();
        showMiniNotice('已保存歌单新排序');
      }
    };
    card.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      downX = lastX = e.clientX;
      downY = lastY = e.clientY;
      dragging = false;
      moved = false;
      clearTimers();
      if (state.libraryReorderMode) {
        e.preventDefault();
        startSpringboardDrag(e);
        return;
      }
      holdTimer = setTimeout(function () {
        holdTimer = null;
        startSpringboardDrag(e);
      }, 280);
      menuTimer = setTimeout(function () {
        menuTimer = null;
        if (dragging && !moved) {
          dragging = false;
          detachWindowDrag();
          cleanupFloating();
          longPressJustFiredTs = Date.now();
          nativeBridge.haptic('heavy');
          openPlaylistManageDrawer(card.getAttribute('data-pl-card-id') || '', card.getAttribute('data-pl-card-title') || '', card.getAttribute('data-pl-card-kind') || '');
        }
      }, 600);
    });
    card.addEventListener('pointermove', function (e) {
      if (!dragging && holdTimer && (Math.abs(e.clientX - downX) > 10 || Math.abs(e.clientY - downY) > 10)) {
        clearTimers();
      }
    }, {
      passive: true
    });
    card.addEventListener('pointerup', function () {
      if (!dragging) clearTimers();
    }, {
      passive: true
    });
    card.addEventListener('pointercancel', function () {
      if (!dragging) clearTimers();
    }, {
      passive: true
    });
  });
  if (expandWrap) {
    if (filtered.length > limitShow || state.libraryExpanded) {
      expandWrap.classList.remove('hidden');
      expandWrap.innerHTML = '<button type="button" onclick="toggleLibraryExpand()" class="px-4 py-1.5 rounded-full coda-card text-[12px] font-medium active:scale-95 transition-transform" style="color: var(--text-sub);">' + (state.libraryExpanded ? '收起部分歌单 ∧' : '展开全部 ' + filtered.length + ' 个歌单 ⌄') + '</button>';
    } else {
      expandWrap.classList.add('hidden');
      expandWrap.innerHTML = '';
    }
  }
}
function handlePlaylistCardTap(playlistId) {
  if (Date.now() - longPressJustFiredTs < 500) return;
  openPlaylistDetail(playlistId);
}

/* 新建 / 编辑自定义歌单（支持自定义名字 + 手机相册图片自动压缩封面 + 预设艺术渐变封面） */
function renderCustomCoverSwatches() {
  var row = document.getElementById('createPlaylistSwatchRow');
  if (!row) return;
  row.innerHTML = CUSTOM_PLAYLIST_SWATCHES.map(function (sw, idx) {
    var svgCover = makeSvgCover(sw.c1, sw.c2, '#ffffff', sw.label);
    var active = playlistEditorState.tint === sw.tint && playlistEditorState.coverDataUrl === svgCover;
    return '<button type="button" onclick="selectCustomCoverSwatch(' + idx + ')" class="playlist-cover-swatch ' + (active ? 'active' : '') + '">' + '<img src="' + svgCover + '" alt="" class="w-full h-full object-cover" />' + '</button>';
  }).join('');
}
function selectCustomCoverSwatch(idx) {
  var sw = CUSTOM_PLAYLIST_SWATCHES[idx] || CUSTOM_PLAYLIST_SWATCHES[0];
  var nameVal = (document.getElementById('createPlaylistNameInput') || {}).value || '';
  var cover = makeSvgCover(sw.c1, sw.c2, '#ffffff', nameVal.trim().slice(0, 2) || sw.label);
  playlistEditorState.coverDataUrl = cover;
  playlistEditorState.tint = sw.tint;
  var img = document.getElementById('createPlaylistCoverPreview');
  if (img) img.src = cover;
  renderCustomCoverSwatches();
}
function handlePlaylistCoverFile(e) {
  var file = e && e.target && e.target.files && e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function () {
    var imgObj = new Image();
    imgObj.onload = function () {
      try {
        var size = 360;
        var canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext('2d');
        var min = Math.min(imgObj.width, imgObj.height);
        var sx = Math.max(0, (imgObj.width - min) / 2);
        var sy = Math.max(0, (imgObj.height - min) / 2);
        ctx.drawImage(imgObj, sx, sy, min, min, 0, 0, size, size);
        var compressed = canvas.toDataURL('image/jpeg', 0.82);
        playlistEditorState.coverDataUrl = compressed;
        var preview = document.getElementById('createPlaylistCoverPreview');
        if (preview) preview.src = compressed;
        renderCustomCoverSwatches();
      } catch (_) {}
    };
    imgObj.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}
function openCreatePlaylistDrawer(editTarget, addCurrentAfter) {
  closeAllDrawers();
  var isEdit = !!(editTarget && editTarget.id);
  var sw = CUSTOM_PLAYLIST_SWATCHES[0];
  var defaultCover = makeSvgCover(sw.c1, sw.c2, '#ffffff', '歌单');
  playlistEditorState = {
    editId: isEdit ? editTarget.id : '',
    editKind: editTarget && editTarget.kind || 'custom',
    coverDataUrl: isEdit && editTarget.cover ? editTarget.cover : defaultCover,
    tint: isEdit && editTarget.tint ? editTarget.tint : sw.tint,
    pendingAddCurrentTrack: !!addCurrentAfter
  };
  var titleEl = document.getElementById('createPlaylistDrawerTitle');
  var submitBtn = document.getElementById('createPlaylistSubmitBtn');
  var nameInp = document.getElementById('createPlaylistNameInput');
  var descInp = document.getElementById('createPlaylistDescInput');
  var preview = document.getElementById('createPlaylistCoverPreview');
  if (titleEl) titleEl.textContent = isEdit ? '编辑歌单信息' : '新建自创歌单';
  if (submitBtn) submitBtn.textContent = isEdit ? '保存修改' : addCurrentAfter ? '创建并收藏当前歌曲' : '创建歌单';
  if (nameInp) nameInp.value = isEdit ? editTarget.title || '' : '';
  if (descInp) descInp.value = isEdit ? editTarget.desc || '' : '';
  if (preview) preview.src = playlistEditorState.coverDataUrl;
  renderCustomCoverSwatches();
  openBackdrop();
  var drawer = document.getElementById('createPlaylistDrawer');
  if (drawer) drawer.classList.add('open');
  if (state.fullPlayerOpen) {
    var ov = document.getElementById('fullPlayerOverlay');
    if (ov) ov.classList.add('recessed');
  }
}
function confirmSaveCustomPlaylist() {
  var nameInp = document.getElementById('createPlaylistNameInput');
  var descInp = document.getElementById('createPlaylistDescInput');
  var name = (nameInp ? nameInp.value : '').trim();
  var desc = (descInp ? descInp.value : '').trim();
  if (!name) {
    showMiniNotice('请先输入歌单名称');
    return;
  }
  nativeBridge.haptic('click');
  if (playlistEditorState.editId) {
    var list = playlistEditorState.editKind === 'imported' ? state.importedPlaylists || [] : state.customPlaylists || [];
    var target = list.find(function (p) {
      return String(p.id) === String(playlistEditorState.editId);
    });
    if (target) {
      target.title = name;
      target.desc = desc || target.desc || '';
      target.cover = playlistEditorState.coverDataUrl || target.cover;
      target.tint = playlistEditorState.tint || target.tint;
    }
    persistUserVault();
    closeAllDrawers();
    renderAllLists();
    showMiniNotice('已保存歌单「' + name + '」');
    return;
  }
  var newPl = {
    id: 'my-' + Date.now().toString(36),
    title: name,
    desc: desc || '我在 JoeFree 创建的私人歌单',
    cover: playlistEditorState.coverDataUrl || makeSvgCover('#fa233b', '#4c0519', '#ffffff', name.slice(0, 2)),
    tint: playlistEditorState.tint || '#fa233b',
    tracks: []
  };
  if (playlistEditorState.pendingAddCurrentTrack) {
    var cur = state.queue[state.currentIndex];
    if (cur) newPl.tracks.push(Object.assign({}, cur));
  }
  state.customPlaylists = state.customPlaylists || [];
  state.customPlaylists.unshift(newPl);
  persistUserVault();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice(playlistEditorState.pendingAddCurrentTrack ? '已创建「' + name + '」并收藏当前歌曲' : '已创建新歌单「' + name + '」');
}

/* 播放页三个点 -> 「收藏到歌单」（支持自创歌单与已导入歌单双向加入/移除） */
function openAddToPlaylistDrawer() {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  closeUtilityPopovers();
  closeAllDrawers();
  var hintEl = document.getElementById('addToPlaylistTrackHint');
  if (hintEl) hintEl.textContent = track.title + ' - ' + (track.artist || '未知歌手');
  renderAddToPlaylistDrawerList();
  openBackdrop();
  var d = document.getElementById('addToPlaylistDrawer');
  if (d) d.classList.add('open');
  if (state.fullPlayerOpen) {
    var ov = document.getElementById('fullPlayerOverlay');
    if (ov) ov.classList.add('recessed');
  }
}
function renderAddToPlaylistDrawerList() {
  var container = document.getElementById('addToPlaylistList');
  var track = state.queue[state.currentIndex];
  if (!container || !track) return;
  var trackKey = normalizeMusicText(track.title + '|' + (track.artist || '').split(/[\/,&、]/)[0]);
  var targets = [];
  (state.customPlaylists || []).forEach(function (pl) {
    targets.push({
      kind: 'custom',
      id: pl.id,
      title: pl.title,
      cover: pl.cover,
      badge: '自创歌单',
      tracks: pl.tracks || []
    });
  });
  (state.importedPlaylists || []).forEach(function (pl) {
    targets.push({
      kind: 'imported',
      id: pl.id,
      title: pl.title,
      cover: pl.cover,
      badge: pl.badge || '已导入歌单',
      tracks: pl.tracks || []
    });
  });
  if (!targets.length) {
    container.innerHTML = '<div class="py-8 text-center text-[12px]" style="color: var(--text-muted);">还没有自创或导入歌单，点击上方立即新建一个吧</div>';
    return;
  }
  container.innerHTML = targets.map(function (pl) {
    var exists = pl.tracks.some(function (t) {
      return t && (t.id === track.id || normalizeMusicText(t.title + '|' + (t.artist || '').split(/[\/,&、]/)[0]) === trackKey);
    });
    return '<button type="button" onclick="toggleTrackInTargetPlaylist(\'' + escapeHTML(pl.kind) + '\', \'' + escapeHTML(pl.id) + '\')" ' + 'class="w-full p-2.5 rounded-2xl coda-card flex items-center gap-3 text-left active:scale-[0.985] transition-transform">' + '<img src="' + escapeHTML(pl.cover || DEFAULT_TRACKS[0].cover) + '" referrerpolicy="no-referrer" alt="" class="w-11 h-11 rounded-xl object-cover shrink-0 bg-white/5" />' + '<div class="min-w-0 flex-1">' + '<div class="text-[13.5px] font-semibold truncate">' + escapeHTML(pl.title) + '</div>' + '<div class="text-[11px] mt-0.5" style="color: var(--text-muted);">' + escapeHTML(pl.badge) + ' · ' + pl.tracks.length + ' 首</div>' + '</div>' + '<span class="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0" style="' + (exists ? 'background: rgba(16, 185, 129, 0.18); color: #34d399;' : 'background: rgba(250, 35, 59, 0.14); color: #fa233b;') + '">' + (exists ? '已收藏 ✓' : '+ 收藏') + '</span>' + '</button>';
  }).join('');
}
function toggleTrackInTargetPlaylist(kind, plId) {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  var list = kind === 'custom' ? state.customPlaylists || [] : state.importedPlaylists || [];
  var pl = list.find(function (p) {
    return String(p.id) === String(plId);
  });
  if (!pl) return;
  pl.tracks = pl.tracks || [];
  var trackKey = normalizeMusicText(track.title + '|' + (track.artist || '').split(/[\/,&、]/)[0]);
  var existIdx = pl.tracks.findIndex(function (t) {
    return t && (t.id === track.id || normalizeMusicText(t.title + '|' + (t.artist || '').split(/[\/,&、]/)[0]) === trackKey);
  });
  nativeBridge.haptic('click');
  if (existIdx >= 0) {
    pl.tracks.splice(existIdx, 1);
    showMiniNotice('已从「' + pl.title + '」移除');
  } else {
    pl.tracks.unshift(Object.assign({}, track));
    showMiniNotice('已收藏到「' + pl.title + '」');
  }
  persistUserVault();
  renderAllLists();
  renderAddToPlaylistDrawerList();
}

/* 长按歌单管理抽屉：置顶 / 上下移位排序 / 编辑 / 删除 */
function openPlaylistManageDrawer(cardId, title, kind) {
  if (!cardId) return;
  managedPlaylistCtx = {
    id: cardId,
    title: title || '歌单',
    kind: kind || ''
  };
  closeAllDrawers();
  var titleEl = document.getElementById('pmDrawerTitle');
  var pinLabel = document.getElementById('pmPinLabel');
  var editBtn = document.getElementById('pmEditBtn');
  var delBtn = document.getElementById('pmDeleteBtn');
  var isPinned = (state.pinnedPlaylistIds || []).includes(cardId);
  var canEditOrDel = kind === 'custom' || kind === 'imported';
  if (titleEl) titleEl.textContent = managedPlaylistCtx.title;
  if (pinLabel) pinLabel.textContent = isPinned ? '取消置顶' : '置顶该歌单（固定在最前）';
  if (editBtn) editBtn.classList.toggle('hidden', !canEditOrDel);
  if (delBtn) delBtn.classList.toggle('hidden', !canEditOrDel);
  openBackdrop();
  var d = document.getElementById('playlistManageDrawer');
  if (d) d.classList.add('open');
}
function toggleManagedPlaylistPin() {
  var id = managedPlaylistCtx.id;
  if (!id) return;
  nativeBridge.haptic('click');
  state.pinnedPlaylistIds = state.pinnedPlaylistIds || [];
  var idx = state.pinnedPlaylistIds.indexOf(id);
  if (idx >= 0) {
    state.pinnedPlaylistIds.splice(idx, 1);
    showMiniNotice('已取消置顶「' + managedPlaylistCtx.title + '」');
  } else {
    state.pinnedPlaylistIds.unshift(id);
    showMiniNotice('已置顶「' + managedPlaylistCtx.title + '」');
  }
  persistUserVault();
  closeAllDrawers();
  renderLibraryPlaylists();
}
function getAllCurrentLibraryCardIds() {
  var ids = [];
  (state.customPlaylists || []).forEach(function (p) {
    return ids.push('custom-' + p.id);
  });
  Object.keys(state.accountSyncedPlaylists || {}).forEach(function (accId) {
    (state.accountSyncedPlaylists[accId] || []).forEach(function (p) {
      return ids.push('synced-' + accId + '-' + p.id);
    });
  });
  (state.importedPlaylists || []).forEach(function (p) {
    return ids.push('imported-' + p.id);
  });
  CURATED_PLAYLISTS.forEach(function (p) {
    return ids.push(p.id);
  });
  var ordered = getOrderedLibraryPlaylists(ids.map(function (id) {
    return {
      id: id
    };
  }));
  return ordered.map(function (x) {
    return x.id;
  });
}
function moveManagedPlaylist(delta) {
  var id = managedPlaylistCtx.id;
  if (!id) return;
  nativeBridge.haptic('tick');
  var currentIds = getAllCurrentLibraryCardIds();
  var idx = currentIds.indexOf(id);
  if (idx < 0) return;
  var targetIdx = Math.max(0, Math.min(currentIds.length - 1, idx + delta));
  if (targetIdx === idx) {
    showMiniNotice(delta < 0 ? '已在最前面' : '已在最后面');
    return;
  }
  currentIds.splice(idx, 1);
  currentIds.splice(targetIdx, 0, id);
  state.playlistOrder = currentIds;
  persistUserVault();
  renderLibraryPlaylists();
  showMiniNotice(delta < 0 ? '已向前移动一位' : '已向后移动一位');
}
function editManagedPlaylist() {
  var id = managedPlaylistCtx.id;
  var kind = managedPlaylistCtx.kind;
  if (kind === 'custom') {
    var rawId = id.replace('custom-', '');
    var pl = (state.customPlaylists || []).find(function (p) {
      return String(p.id) === String(rawId);
    });
    if (pl) openCreatePlaylistDrawer(Object.assign({
      kind: 'custom'
    }, pl), false);
  } else if (kind === 'imported') {
    var _rawId = id.replace('imported-', '');
    var _pl = (state.importedPlaylists || []).find(function (p) {
      return String(p.id) === String(_rawId);
    });
    if (_pl) openCreatePlaylistDrawer(Object.assign({
      kind: 'imported'
    }, _pl), false);
  }
}
function deleteManagedPlaylist() {
  var id = managedPlaylistCtx.id;
  var kind = managedPlaylistCtx.kind;
  nativeBridge.haptic('heavy');
  if (kind === 'custom') {
    var rawId = id.replace('custom-', '');
    state.customPlaylists = (state.customPlaylists || []).filter(function (p) {
      return String(p.id) !== String(rawId);
    });
  } else if (kind === 'imported') {
    var _rawId2 = id.replace('imported-', '');
    state.importedPlaylists = (state.importedPlaylists || []).filter(function (p) {
      return String(p.id) !== String(_rawId2);
    });
  }
  state.pinnedPlaylistIds = (state.pinnedPlaylistIds || []).filter(function (x) {
    return x !== id;
  });
  state.playlistOrder = (state.playlistOrder || []).filter(function (x) {
    return x !== id;
  });
  persistUserVault();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice('已删除歌单「' + managedPlaylistCtx.title + '」');
}

/* 真实拉取网易云官方歌单全量曲目（自动通过 trackIds + /api/v3/song/detail 分批拉齐 600~1000 首，告别只显示 100 首！） */
function fetchNeteasePlaylistById(_x4, _x5, _x6) {
  return _fetchNeteasePlaylistById.apply(this, arguments);
}
function _fetchNeteasePlaylistById() {
  _fetchNeteasePlaylistById = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee44(playlistId, cookieStr, limitCount) {
    var maxTracks, headers, url, res, raw, r, pl, rawList, loadedIdSet, allTrackIds, missingIds, BATCH, i, chunk, cParam, detailUrl, formBody, dJson, dr, _dr, byIdMap, orderedRaw, tracks, _t37;
    return _regenerator().w(function (_context44) {
      while (1) switch (_context44.p = _context44.n) {
        case 0:
          maxTracks = Math.max(20, Math.min(1000, Number(limitCount || 1000)));
          headers = {
            Referer: 'https://music.163.com/'
          };
          if (cookieStr) headers.Cookie = cookieStr;
          url = 'https://music.163.com/api/v6/playlist/detail?id=' + encodeURIComponent(playlistId) + '&n=' + Math.min(1000, maxTracks);
          res = null;
          if (!nativeBridge.isNativeAndroid()) {
            _context44.n = 2;
            break;
          }
          _context44.n = 1;
          return nativeBridge.httpRequest({
            url: url,
            method: 'POST',
            headers: headers,
            timeoutMs: 11000
          });
        case 1:
          raw = _context44.v;
          if (raw && raw.ok && raw.body) {
            try {
              res = JSON.parse(raw.body);
            } catch (_) {}
          }
          _context44.n = 4;
          break;
        case 2:
          _context44.n = 3;
          return smartFetchJson(url, 8000, headers);
        case 3:
          r = _context44.v;
          if (r.ok) res = r.data;
        case 4:
          if (!(!res || res.code !== 200 || !res.playlist)) {
            _context44.n = 5;
            break;
          }
          return _context44.a(2, null);
        case 5:
          pl = res.playlist;
          rawList = Array.isArray(pl.tracks) ? pl.tracks.slice() : [];
          loadedIdSet = new Set(rawList.filter(function (s) {
            return s && s.id;
          }).map(function (s) {
            return String(s.id);
          })); // 关键全量补齐：网易云 detail 往往只返回前 10~100 首完整对象，但 trackIds 包含全部 600+ 首 ID！
          allTrackIds = Array.isArray(pl.trackIds) ? pl.trackIds.map(function (x) {
            return x && x.id ? String(x.id) : '';
          }).filter(Boolean).slice(0, maxTracks) : [];
          missingIds = allTrackIds.filter(function (id) {
            return !loadedIdSet.has(id);
          });
          if (!(missingIds.length > 0)) {
            _context44.n = 15;
            break;
          }
          BATCH = 200;
          i = 0;
        case 6:
          if (!(i < missingIds.length)) {
            _context44.n = 15;
            break;
          }
          chunk = missingIds.slice(i, i + BATCH);
          cParam = JSON.stringify(chunk.map(function (id) {
            return {
              id: Number(id) || id
            };
          }));
          detailUrl = 'https://music.163.com/api/v3/song/detail';
          formBody = 'c=' + encodeURIComponent(cParam);
          dJson = null;
          _context44.p = 7;
          if (!nativeBridge.isNativeAndroid()) {
            _context44.n = 9;
            break;
          }
          _context44.n = 8;
          return nativeBridge.httpRequest({
            url: detailUrl,
            method: 'POST',
            body: formBody,
            headers: Object.assign({
              'Content-Type': 'application/x-www-form-urlencoded'
            }, headers),
            timeoutMs: 10000
          });
        case 8:
          dr = _context44.v;
          if (dr && dr.ok && dr.body) dJson = JSON.parse(dr.body);
          _context44.n = 11;
          break;
        case 9:
          _context44.n = 10;
          return smartFetchJson(detailUrl + '?c=' + encodeURIComponent(cParam), 8000, headers);
        case 10:
          _dr = _context44.v;
          if (_dr && _dr.ok) dJson = _dr.data;
        case 11:
          _context44.n = 13;
          break;
        case 12:
          _context44.p = 12;
          _t37 = _context44.v;
        case 13:
          if (dJson && Array.isArray(dJson.songs)) {
            dJson.songs.forEach(function (s) {
              if (s && s.id && !loadedIdSet.has(String(s.id))) {
                loadedIdSet.add(String(s.id));
                rawList.push(s);
              }
            });
          }
        case 14:
          i += BATCH;
          _context44.n = 6;
          break;
        case 15:
          // 严格按 trackIds 原始歌单顺序重排，避免分批后乱序
          byIdMap = new Map();
          rawList.forEach(function (s) {
            if (s && s.id && s.name) byIdMap.set(String(s.id), s);
          });
          orderedRaw = allTrackIds.length > 0 ? allTrackIds.map(function (id) {
            return byIdMap.get(id);
          }).filter(Boolean) : rawList.filter(function (s) {
            return s && s.id && s.name;
          });
          tracks = orderedRaw.slice(0, maxTracks).map(function (s) {
            var artistStr = Array.isArray(s.ar) ? s.ar.map(function (a) {
              return a.name;
            }).filter(Boolean).join('/') : '未知歌手';
            var sec = s.dt ? Math.round(s.dt / 1000) : 210;
            var pic = s.al && s.al.picUrl ? normalizeHttpCover(s.al.picUrl) + '?param=640y640' : DEFAULT_TRACKS[0].cover;
            return {
              id: 'netease-' + s.id,
              title: s.name,
              artist: artistStr,
              album: s.al && s.al.name || pl.name || '',
              cover: pic,
              tint: '#c8321e',
              source: '网易云全曲 320K',
              provider: 'netease',
              providerTrackId: String(s.id),
              neteaseId: String(s.id),
              lyricId: String(s.id),
              pop: Number(s.pop || 0),
              audioUrl: '',
              searchQuery: s.name + ' ' + artistStr.split('/')[0],
              duration: sec > 20 ? sec : 210,
              originDuration: sec > 20 ? sec : 210,
              isPreview: false,
              genre: /[\u4e00-\u9fa5]/.test(s.name + artistStr) ? 'chinese' : 'global',
              liked: false,
              lyrics: []
            };
          });
          return _context44.a(2, {
            id: String(pl.id),
            title: pl.name || '歌单 #' + playlistId,
            desc: pl.description ? String(pl.description).slice(0, 80) : '共 ' + tracks.length + ' 首歌曲',
            cover: normalizeHttpCover(pl.coverImgUrl) || (tracks[0] ? tracks[0].cover : DEFAULT_TRACKS[0].cover),
            trackCount: pl.trackCount || tracks.length,
            tracks: tracks
          });
      }
    }, _callee44, null, [[7, 12]]);
  }));
  return _fetchNeteasePlaylistById.apply(this, arguments);
}
/* 网易云登录后自动拉取该账号真实的「我喜欢的音乐」和全部个人歌单 */
function syncRealNeteaseUserPlaylists(_x7) {
  return _syncRealNeteaseUserPlaylists.apply(this, arguments);
}
function _syncRealNeteaseUserPlaylists() {
  _syncRealNeteaseUserPlaylists = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee45(acc) {
    var cookieHeader, uid, accRes, accJson, vt, plRes, plJson, syncedList, _t38;
    return _regenerator().w(function (_context45) {
      while (1) switch (_context45.p = _context45.n) {
        case 0:
          if (!(!acc || acc.id !== 'netease' || !acc.localToken || !nativeBridge.isNativeAndroid())) {
            _context45.n = 1;
            break;
          }
          return _context45.a(2);
        case 1:
          _context45.p = 1;
          cookieHeader = acc.localToken.includes('=') ? acc.localToken : 'MUSIC_U=' + acc.localToken;
          uid = acc.uid || ''; // 1. 通过真实 Cookie 查询当前登录用户的真实 UID 与昵称
          _context45.n = 2;
          return nativeBridge.httpRequest({
            url: 'https://music.163.com/api/w/nuser/account/get',
            method: 'POST',
            headers: {
              Referer: 'https://music.163.com/',
              Cookie: cookieHeader
            },
            timeoutMs: 8500
          });
        case 2:
          accRes = _context45.v;
          if (accRes && accRes.ok && accRes.body) {
            accJson = JSON.parse(accRes.body);
            if (accJson && accJson.profile && accJson.profile.userId) {
              uid = String(accJson.profile.userId);
              acc.uid = uid;
              if (accJson.profile.nickname) acc.user = accJson.profile.nickname;
              if (accJson.profile.avatarUrl) acc.avatar = normalizeHttpCover(accJson.profile.avatarUrl);
              vt = Number(accJson.profile.vipType || 0);
              acc.vipLabel = vt >= 11 ? '黑胶 VIP' : vt > 0 ? 'VIP 会员' : '普通用户';
              saveAccountsToLocal();
              renderAccountsAndPlugins();
            }
          }
          if (uid) {
            _context45.n = 3;
            break;
          }
          return _context45.a(2);
        case 3:
          _context45.n = 4;
          return nativeBridge.httpRequest({
            url: 'https://music.163.com/api/user/playlist?uid=' + encodeURIComponent(uid) + '&limit=20&offset=0',
            method: 'POST',
            headers: {
              Referer: 'https://music.163.com/',
              Cookie: cookieHeader
            },
            timeoutMs: 8500
          });
        case 4:
          plRes = _context45.v;
          if (plRes && plRes.ok && plRes.body) {
            plJson = JSON.parse(plRes.body);
            if (plJson && Array.isArray(plJson.playlist) && plJson.playlist.length > 0) {
              syncedList = plJson.playlist.slice(0, 12).map(function (p) {
                return {
                  id: String(p.id),
                  title: p.name || '我的歌单',
                  desc: p.description || '网易云真实同步 · ' + (p.trackCount || 0) + ' 首',
                  badge: '网易云同步',
                  cover: normalizeHttpCover(p.coverImgUrl) || DEFAULT_TRACKS[0].cover,
                  trackCount: p.trackCount || 0,
                  tracks: null
                };
              });
              state.accountSyncedPlaylists[acc.id] = syncedList;
              renderAllLists();
              showMiniNotice('已真实同步 ' + acc.user + ' 的 ' + syncedList.length + ' 张网易云个人歌单');
            }
          }
          _context45.n = 6;
          break;
        case 5:
          _context45.p = 5;
          _t38 = _context45.v;
        case 6:
          return _context45.a(2);
      }
    }, _callee45, null, [[1, 5]]);
  }));
  return _syncRealNeteaseUserPlaylists.apply(this, arguments);
}
/* 独立并发拉取多歌手原唱集合（彻底解决拼串搜不出歌的 BUG） */
function fetchMultiArtistCollection(_x8, _x9, _x0, _x1) {
  return _fetchMultiArtistCollection.apply(this, arguments);
}
function _fetchMultiArtistCollection() {
  _fetchMultiArtistCollection = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee46(artists, limitTotal, badge, region) {
    var list, settled, buckets, merged, seen, maxLen, i, b, t, k;
    return _regenerator().w(function (_context46) {
      while (1) switch (_context46.n) {
        case 0:
          list = Array.isArray(artists) ? artists : [];
          if (list.length) {
            _context46.n = 1;
            break;
          }
          return _context46.a(2, []);
        case 1:
          _context46.n = 2;
          return Promise.allSettled(list.map(function (a) {
            return fetchMultiSourceTracks(a, 10, badge, region);
          }));
        case 2:
          settled = _context46.v;
          buckets = settled.filter(function (s) {
            return s.status === 'fulfilled' && Array.isArray(s.value);
          }).map(function (s) {
            return s.value.filter(function (t) {
              return !isLikelyAiOrCover(t);
            });
          });
          merged = [];
          seen = new Set();
          maxLen = buckets.reduce(function (m, arr) {
            return Math.max(m, arr.length);
          }, 0);
          i = 0;
        case 3:
          if (!(i < maxLen)) {
            _context46.n = 10;
            break;
          }
          b = 0;
        case 4:
          if (!(b < buckets.length)) {
            _context46.n = 8;
            break;
          }
          t = buckets[b][i];
          if (t) {
            _context46.n = 5;
            break;
          }
          return _context46.a(3, 7);
        case 5:
          k = normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
          if (!seen.has(k)) {
            _context46.n = 6;
            break;
          }
          return _context46.a(3, 7);
        case 6:
          seen.add(k);
          merged.push(t);
          if (!(merged.length >= (limitTotal || 24))) {
            _context46.n = 7;
            break;
          }
          return _context46.a(3, 8);
        case 7:
          b++;
          _context46.n = 4;
          break;
        case 8:
          if (!(merged.length >= (limitTotal || 24))) {
            _context46.n = 9;
            break;
          }
          return _context46.a(3, 10);
        case 9:
          i++;
          _context46.n = 3;
          break;
        case 10:
          syncLikedFlagsAcrossLists();
          return _context46.a(2, merged);
      }
    }, _callee46);
  }));
  return _fetchMultiArtistCollection.apply(this, arguments);
}
/* Apple Music 风格精致系统歌单渐变图标封面（彻底消灭图 2/3/4 丑陋斜杠圆圈 LOVE/HIST/LOCAL） */
function makeAppleSystemCover(type) {
  var c1 = '#fa233b',
    c2 = '#6d1227',
    iconPath = '';
  if (type === 'liked') {
    c1 = '#fb3b56';
    c2 = '#6b1025';
    iconPath = '<path d="M100 144l-8.4-7.6C62 109.6 44 93.2 44 73.5 44 57.2 56.8 44.5 73 44.5c9.2 0 18.1 4.3 23.8 11.1L100 59.5l3.2-3.9c5.7-6.8 14.6-11.1 23.8-11.1 16.2 0 29 12.7 29 29 0 19.7-18 36.1-47.6 62.9L100 144z" fill="#ffffff" opacity="0.94"/>';
  } else if (type === 'recent') {
    c1 = '#7c3aed';
    c2 = '#24124d';
    iconPath = '<circle cx="100" cy="100" r="46" fill="none" stroke="#ffffff" stroke-width="11" opacity="0.92"/><polyline points="100,72 100,102 122,116" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>';
  } else {
    c1 = '#059669';
    c2 = '#0b382a';
    iconPath = '<path d="M62 128v10a14 14 0 0 0 14 14h48a14 14 0 0 0 14-14v-10" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round"/><polyline points="74,98 100,124 126,98" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><line x1="100" y1="54" x2="100" y2="120" stroke="#ffffff" stroke-width="11" stroke-linecap="round"/>';
  }
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">' + '<defs><linearGradient id="ag" x1="0%" y1="0%" x2="100%" y2="100%">' + '<stop offset="0%" stop-color="' + c1 + '"/>' + '<stop offset="100%" stop-color="' + c2 + '"/>' + '</linearGradient></defs>' + '<rect width="200" height="200" fill="url(#ag)"/>' + iconPath + '</svg>';
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/* 歌单详情页：打开、动态封面取色氛围底色、歌单内搜索过滤、播放全部 / 随机播放 */
var plDetailSearchKeyword = '';
function togglePlaylistDetailSearch() {
  var wrap = document.getElementById('plDetailSearchWrap');
  var inp = document.getElementById('plDetailSearchInput');
  if (!wrap) return;
  var hidden = wrap.classList.toggle('hidden');
  if (!hidden && inp) {
    inp.focus();
  } else {
    clearPlaylistDetailSearch();
  }
}
function handlePlaylistDetailSearch(val) {
  plDetailSearchKeyword = String(val || '').trim().toLowerCase();
  refreshActivePlaylistDetailRows();
}
function clearPlaylistDetailSearch() {
  plDetailSearchKeyword = '';
  var inp = document.getElementById('plDetailSearchInput');
  if (inp) inp.value = '';
  refreshActivePlaylistDetailRows();
}
function openPlaylistDetail(_x10) {
  return _openPlaylistDetail.apply(this, arguments);
}
function _openPlaylistDetail() {
  _openPlaylistDetail = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee48(playlistId) {
    var sw, si, detail, tracks, firstRealCover, _tracks, _firstRealCover, _tracks2, _firstRealCover2, parts, accId, plId, arr, pl, acc, cookieStr, authObj, gcid, customId, _pl2, impId, _pl3, _accId, _acc, syncedList, _tracks3, _pl4, cached;
    return _regenerator().w(function (_context48) {
      while (1) switch (_context48.n) {
        case 0:
          plDetailSearchKeyword = '';
          sw = document.getElementById('plDetailSearchWrap');
          si = document.getElementById('plDetailSearchInput');
          if (sw) sw.classList.add('hidden');
          if (si) si.value = '';
          detail = null;
          if (!(playlistId === 'liked')) {
            _context48.n = 1;
            break;
          }
          tracks = getLikedTracks();
          firstRealCover = tracks.find(function (t) {
            return t && !isPlaceholderCover(t.cover);
          });
          detail = {
            id: 'liked',
            title: '我喜欢的音乐',
            desc: '点亮红心的跨音源单曲都会永久收藏于此',
            badge: '红心收藏',
            cover: firstRealCover && firstRealCover.cover || makeAppleSystemCover('liked'),
            tint: '#e11d48',
            secondary: '#4c0519',
            tracks: tracks
          };
          _context48.n = 14;
          break;
        case 1:
          if (!(playlistId === 'recent')) {
            _context48.n = 2;
            break;
          }
          _tracks = state.recentTracks.slice();
          _firstRealCover = _tracks.find(function (t) {
            return t && !isPlaceholderCover(t.cover);
          });
          detail = {
            id: 'recent',
            title: '最近播放',
            desc: '按聆听时间倒序记录你最近播放过的曲目',
            badge: '播放足迹',
            cover: _firstRealCover && _firstRealCover.cover || makeAppleSystemCover('recent'),
            tint: '#9333ea',
            secondary: '#2e1065',
            tracks: _tracks
          };
          _context48.n = 14;
          break;
        case 2:
          if (!(playlistId === 'local')) {
            _context48.n = 3;
            break;
          }
          _tracks2 = getLocalAndDownloadedTracks();
          _firstRealCover2 = _tracks2.find(function (t) {
            return t && !isPlaceholderCover(t.cover);
          });
          detail = {
            id: 'local',
            title: '本地与已下载',
            desc: '手机本地文件夹导入的无损音乐与已下载离线曲目',
            badge: '本地离线',
            cover: _firstRealCover2 && _firstRealCover2.cover || makeAppleSystemCover('local'),
            tint: '#10b981',
            secondary: '#064e3b',
            tracks: _tracks2
          };
          _context48.n = 14;
          break;
        case 3:
          if (!playlistId.startsWith('synced-')) {
            _context48.n = 5;
            break;
          }
          parts = playlistId.split('-');
          accId = parts[1];
          plId = parts.slice(2).join('-');
          arr = state.accountSyncedPlaylists[accId] || [];
          pl = arr.find(function (x) {
            return String(x.id) === String(plId);
          });
          if (pl) {
            _context48.n = 4;
            break;
          }
          return _context48.a(2);
        case 4:
          acc = state.accounts.find(function (a) {
            return a.id === accId;
          });
          detail = {
            id: playlistId,
            title: pl.title,
            desc: pl.desc || '账号真实同步歌单',
            badge: pl.badge || '账号同步',
            cover: pl.cover || DEFAULT_TRACKS[0].cover,
            tint: acc && acc.color || '#e11d48',
            secondary: '#1f1018',
            loading: !pl.tracks,
            tracks: pl.tracks || []
          };
          if (!pl.tracks && accId === 'netease') {
            cookieStr = acc && acc.localToken ? acc.localToken.includes('=') ? acc.localToken : 'MUSIC_U=' + acc.localToken : '';
            fetchNeteasePlaylistById(pl.id, cookieStr, 1000).then(function (loaded) {
              if (loaded && loaded.tracks.length) {
                pl.tracks = loaded.tracks;
                syncLikedFlagsAcrossLists();
                if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
                  state.activePlaylistDetail.loading = false;
                  state.activePlaylistDetail.tracks = loaded.tracks;
                  refreshActivePlaylistDetailRows();
                }
              }
            });
          } else if (!pl.tracks && accId === 'qqmusic') {
            fetchQqPlaylistById(pl.id).then(function (loaded) {
              if (loaded && loaded.tracks.length) {
                pl.tracks = loaded.tracks;
                syncLikedFlagsAcrossLists();
                if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
                  state.activePlaylistDetail.loading = false;
                  state.activePlaylistDetail.tracks = loaded.tracks;
                  refreshActivePlaylistDetailRows();
                }
              }
            });
          } else if (!pl.tracks && (accId === 'kugou' || accId === 'kugou_concept')) {
            authObj = parseKugouLocalAuth(acc ? acc.localToken : '');
            gcid = pl.globalCollectionId || pl.id;
            fetchKugouByGlobalCollectionId(gcid, pl.title, pl.cover, authObj).then(function (loaded) {
              if (loaded && loaded.tracks.length) {
                pl.tracks = loaded.tracks;
                syncLikedFlagsAcrossLists();
                if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
                  state.activePlaylistDetail.loading = false;
                  state.activePlaylistDetail.tracks = loaded.tracks;
                  refreshActivePlaylistDetailRows();
                }
              } else if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
                state.activePlaylistDetail.loading = false;
                refreshActivePlaylistDetailRows();
              }
            });
          }
          _context48.n = 14;
          break;
        case 5:
          if (!playlistId.startsWith('custom-')) {
            _context48.n = 7;
            break;
          }
          customId = playlistId.replace('custom-', '');
          _pl2 = (state.customPlaylists || []).find(function (p) {
            return String(p.id) === String(customId);
          });
          if (_pl2) {
            _context48.n = 6;
            break;
          }
          return _context48.a(2);
        case 6:
          detail = {
            id: playlistId,
            title: _pl2.title,
            desc: _pl2.desc || '我在 JoeFree 创建的私人歌单',
            badge: '自创歌单',
            cover: _pl2.cover || makeSvgCover(_pl2.tint || '#fa233b', '#1f1018', '#ffffff', _pl2.title.slice(0, 2)),
            tint: _pl2.tint || '#fa233b',
            secondary: '#1f1018',
            tracks: _pl2.tracks || []
          };
          hydrateMissingCovers(detail.tracks, 24);
          _context48.n = 14;
          break;
        case 7:
          if (!playlistId.startsWith('imported-')) {
            _context48.n = 9;
            break;
          }
          impId = playlistId.replace('imported-', '');
          _pl3 = (state.importedPlaylists || []).find(function (p) {
            return String(p.id) === String(impId);
          });
          if (_pl3) {
            _context48.n = 8;
            break;
          }
          return _context48.a(2);
        case 8:
          detail = {
            id: playlistId,
            title: _pl3.title,
            desc: _pl3.desc || '永久本地导入歌单',
            badge: _pl3.badge || '导入歌单',
            cover: _pl3.cover || DEFAULT_TRACKS[1].cover,
            tint: _pl3.tint || '#2563eb',
            secondary: '#0f172a',
            tracks: _pl3.tracks || []
          };
          hydrateMissingCovers(detail.tracks, 24);
          _context48.n = 14;
          break;
        case 9:
          if (!playlistId.startsWith('account-')) {
            _context48.n = 12;
            break;
          }
          _accId = playlistId.replace('account-', '');
          _acc = state.accounts.find(function (a) {
            return a.id === _accId;
          });
          if (_acc) {
            _context48.n = 10;
            break;
          }
          return _context48.a(2);
        case 10:
          syncedList = state.accountSyncedPlaylists[_acc.id];
          if (!(Array.isArray(syncedList) && syncedList.length > 0)) {
            _context48.n = 11;
            break;
          }
          openPlaylistDetail('synced-' + _acc.id + '-' + syncedList[0].id);
          return _context48.a(2);
        case 11:
          _tracks3 = state.accountSyncedTrackCache[_acc.id] || [];
          detail = {
            id: playlistId,
            title: _acc.playlistName,
            desc: _acc.name + ' · 已登录账号：' + _acc.user,
            badge: _acc.name + '同步',
            cover: makeSvgCover(_acc.color, _acc.secondary || '#0f172a', '#ffffff', _acc.shortTag),
            tint: _acc.color,
            secondary: _acc.secondary || '#0f172a',
            loading: !_tracks3.length,
            tracks: _tracks3
          };
          if (!_tracks3.length) {
            fetchMultiSourceTracks(_acc.query, 18, _acc.name + '同步', 'all').then(function (remoteTracks) {
              if (remoteTracks && remoteTracks.length) {
                state.accountSyncedTrackCache[_acc.id] = remoteTracks;
                if (state.activePlaylistDetail && state.activePlaylistDetail.id === playlistId) {
                  state.activePlaylistDetail.loading = false;
                  state.activePlaylistDetail.tracks = remoteTracks;
                  refreshActivePlaylistDetailRows();
                }
              }
            });
          }
          _context48.n = 14;
          break;
        case 12:
          _pl4 = CURATED_PLAYLISTS.find(function (p) {
            return p.id === playlistId;
          });
          if (_pl4) {
            _context48.n = 13;
            break;
          }
          return _context48.a(2);
        case 13:
          cached = curatedPlaylistCache[_pl4.id];
          detail = {
            id: _pl4.id,
            title: _pl4.title,
            desc: _pl4.desc,
            badge: _pl4.badge,
            cover: _pl4.cover,
            tint: _pl4.tint,
            secondary: _pl4.secondary,
            loading: !(cached && cached.length >= 6),
            tracks: cached && cached.length >= 6 ? cached : []
          };
          if (!cached || cached.length < 6) {
            _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee47() {
              var loadedTracks, official, extra, seen;
              return _regenerator().w(function (_context47) {
                while (1) switch (_context47.n) {
                  case 0:
                    loadedTracks = [];
                    if (!_pl4.neteasePlaylistId) {
                      _context47.n = 2;
                      break;
                    }
                    _context47.n = 1;
                    return fetchNeteasePlaylistById(_pl4.neteasePlaylistId, '', 30);
                  case 1:
                    official = _context47.v;
                    if (official && official.tracks && official.tracks.length) {
                      loadedTracks = official.tracks;
                    }
                  case 2:
                    if (!(loadedTracks.length < 15 && Array.isArray(_pl4.queries))) {
                      _context47.n = 4;
                      break;
                    }
                    _context47.n = 3;
                    return fetchMultiArtistCollection(_pl4.queries, 24, _pl4.badge, _pl4.region || 'all');
                  case 3:
                    extra = _context47.v;
                    seen = new Set(loadedTracks.map(function (t) {
                      return normalizeMusicText(t.title + '|' + t.artist.split('/')[0]);
                    }));
                    extra.forEach(function (t) {
                      var k = normalizeMusicText(t.title + '|' + t.artist.split('/')[0]);
                      if (!seen.has(k)) {
                        seen.add(k);
                        loadedTracks.push(t);
                      }
                    });
                  case 4:
                    if (loadedTracks.length) {
                      curatedPlaylistCache[_pl4.id] = loadedTracks.slice(0, 30);
                      syncLikedFlagsAcrossLists();
                      renderLibraryPlaylists();
                      if (state.activePlaylistDetail && state.activePlaylistDetail.id === _pl4.id) {
                        state.activePlaylistDetail.loading = false;
                        state.activePlaylistDetail.tracks = curatedPlaylistCache[_pl4.id];
                        refreshActivePlaylistDetailRows();
                      }
                    } else if (state.activePlaylistDetail && state.activePlaylistDetail.id === _pl4.id) {
                      state.activePlaylistDetail.loading = false;
                      refreshActivePlaylistDetailRows();
                    }
                  case 5:
                    return _context47.a(2);
                }
              }, _callee47);
            }))();
          }
        case 14:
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
          syncFloatingGearVisibility();
          syncSearchStageMode();
        case 15:
          return _context48.a(2);
      }
    }, _callee48);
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
  if (metaEl) metaEl.textContent = detail.loading ? '正在实时拉取完整原唱歌单...' : '共 ' + detail.tracks.length + ' 首歌曲';
  var box = document.getElementById('plDetailTrackList');
  if (!box) return;
  if (detail.loading && !detail.tracks.length) {
    box.innerHTML = '<div class="py-12 text-center space-y-2">' + '<p class="text-[13px] font-semibold" style="color: var(--text-sub);">正在聚合真实原唱歌单曲目...</p>' + '<p class="text-[11px]" style="color: var(--text-muted);">请稍候 1~2 秒</p>' + '</div>';
    return;
  }
  var allTracks = detail.tracks || [];
  var kw = plDetailSearchKeyword;
  var displayEntries = kw ? allTracks.map(function (t, i) {
    return {
      t: t,
      idx: i
    };
  }).filter(function (x) {
    return ((x.t.title || '') + ' ' + (x.t.artist || '') + ' ' + (x.t.album || '')).toLowerCase().includes(kw);
  }) : allTracks.map(function (t, i) {
    return {
      t: t,
      idx: i
    };
  });
  if (!displayEntries.length) {
    box.innerHTML = '<div class="py-12 text-center space-y-2">' + '<p class="text-[13px] font-semibold" style="color: var(--text-sub);">' + (kw ? '当前歌单里未找到匹配歌曲' : '当前歌单还没有曲目') + '</p>' + '<p class="text-[11px]" style="color: var(--text-muted);">' + (kw ? '换个关键词试试，或清空搜索查看全部' : detail.id === 'local' ? '点击「导入本地音频」或下载单曲后会自动收入这里' : '在播放页点亮红心或播放单曲后会自动同步') + '</p>' + '</div>';
    return;
  }
  box.innerHTML = displayEntries.map(function (entry) {
    return createTrackRowHTML(entry.t, 'playlist', entry.idx);
  }).join('');
}
function syncFloatingGearVisibility() {
  var gear = document.getElementById('mineSettingsGearBtn');
  if (!gear) return;
  var shouldHide = !!(state.activePlaylistDetail || state.fullPlayerOpen || state.subReaderOpen);
  gear.classList.toggle('hidden-overlay', shouldHide);
}

/* 播放页点击歌手名字 -> 打开 Apple Music 风格「该歌手全部歌曲」专题页 */
var artistTracksCache = {};
function openCurrentArtistPage() {
  return _openCurrentArtistPage.apply(this, arguments);
}
function _openCurrentArtistPage() {
  _openCurrentArtistPage = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee49() {
    var track, primaryArtist, cacheKey, cached, detail, sw, si, fetched, artistNorm, pureArtistTracks, finalList;
    return _regenerator().w(function (_context49) {
      while (1) switch (_context49.n) {
        case 0:
          track = state.queue[state.currentIndex];
          if (!(!track || !track.artist)) {
            _context49.n = 1;
            break;
          }
          return _context49.a(2);
        case 1:
          primaryArtist = String(track.artist).split(/[\/,&、]/)[0].trim();
          if (!(!primaryArtist || primaryArtist === '未知歌手' || primaryArtist === '本地无损音频')) {
            _context49.n = 2;
            break;
          }
          showMiniNotice('暂无该歌手的在线曲库信息');
          return _context49.a(2);
        case 2:
          nativeBridge.haptic('click');
          if (state.fullPlayerOpen) {
            closeFullPlayer();
          }
          cacheKey = normalizeMusicText(primaryArtist);
          cached = artistTracksCache[cacheKey];
          detail = {
            id: 'artist-' + cacheKey,
            title: primaryArtist,
            desc: primaryArtist + ' · 全部热门原唱与专辑单曲',
            badge: '歌手主页',
            cover: !isPlaceholderCover(track.cover) ? track.cover : DEFAULT_TRACKS[0].cover,
            tint: track.tint || '#fa233b',
            secondary: track.secondary || '#241219',
            loading: !(cached && cached.length >= 4),
            tracks: cached && cached.length >= 4 ? cached : []
          };
          plDetailSearchKeyword = '';
          sw = document.getElementById('plDetailSearchWrap');
          si = document.getElementById('plDetailSearchInput');
          if (sw) sw.classList.add('hidden');
          if (si) si.value = '';
          state.activePlaylistDetail = detail;
          document.documentElement.style.setProperty('--pl-tint', detail.tint);
          document.documentElement.style.setProperty('--pl-secondary', detail.secondary);
          extractPlaylistCoverTint(detail.cover, detail.tint);
          document.getElementById('plDetailTopTitle').textContent = primaryArtist;
          document.getElementById('plDetailCover').src = detail.cover;
          document.getElementById('plDetailBadge').textContent = '歌手主页';
          document.getElementById('plDetailTitle').textContent = primaryArtist;
          document.getElementById('plDetailDesc').textContent = detail.desc;
          refreshActivePlaylistDetailRows();
          document.getElementById('playlistDetailPage').classList.add('open');
          syncFloatingGearVisibility();
          syncSearchStageMode();
          if (!(!cached || cached.length < 4)) {
            _context49.n = 4;
            break;
          }
          _context49.n = 3;
          return fetchMultiSourceTracks(primaryArtist, 32, '', 'all');
        case 3:
          fetched = _context49.v;
          artistNorm = normalizeMusicText(primaryArtist); // 严格筛选属于该歌手本人的原唱作品（排除无关同名翻唱/AI）
          pureArtistTracks = fetched.filter(function (t) {
            return !isLikelyAiOrCover(t) && normalizeMusicText(t.artist || '').includes(artistNorm);
          });
          finalList = pureArtistTracks.length >= 4 ? pureArtistTracks : fetched.filter(function (t) {
            return !isLikelyAiOrCover(t);
          });
          if (finalList.length) {
            artistTracksCache[cacheKey] = finalList;
            syncLikedFlagsAcrossLists();
          }
          if (state.activePlaylistDetail && state.activePlaylistDetail.id === detail.id) {
            state.activePlaylistDetail.loading = false;
            state.activePlaylistDetail.tracks = artistTracksCache[cacheKey] || [];
            refreshActivePlaylistDetailRows();
          }
        case 4:
          return _context49.a(2);
      }
    }, _callee49);
  }));
  return _openCurrentArtistPage.apply(this, arguments);
}
function closePlaylistDetail() {
  document.getElementById('playlistDetailPage').classList.remove('open');
  state.activePlaylistDetail = null;
  var appRootClose = document.getElementById('appRoot');
  if (appRootClose) appRootClose.classList.remove('pills-scrolled-down');
  syncFloatingGearVisibility();
  syncSearchStageMode();
  updateLocatePlayingFab();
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

/* 六大音乐平台账号中心（图一同款渐变横幅卡片 + 默认折叠摘要预览）与插件列表渲染 */
function renderAccountsAndPlugins() {
  var accGrid = document.getElementById('accountCardsGrid');
  var connectedAccs = state.accounts.filter(function (a) {
    return a.connected;
  });
  var connectedCount = connectedAccs.length;
  var connBadge = document.getElementById('connectedAccountBadge');
  if (connBadge) {
    connBadge.textContent = connectedCount + '/' + state.accounts.length + ' 已连接';
  }
  var drawerBadge = document.getElementById('accountManagerCountBadge');
  if (drawerBadge) {
    drawerBadge.textContent = connectedCount + '/' + state.accounts.length + ' 已连接';
  }
  var dotsEl = document.getElementById('mineAccountsPreviewDots');
  if (dotsEl) {
    var previewList = connectedCount > 0 ? connectedAccs.slice(0, 4) : state.accounts.slice(0, 4);
    dotsEl.innerHTML = previewList.map(function (a) {
      if (a.connected && a.avatar) {
        return '<span class="acc-preview-dot" style="background:' + a.color + ';"><img src="' + escapeHTML(a.avatar) + '" alt="" class="w-full h-full object-cover" /></span>';
      }
      return '<span class="acc-preview-dot" style="background:' + a.color + ';' + (a.connected ? '' : 'opacity:0.65;') + '">' + escapeHTML(a.shortTag.slice(0, 1)) + '</span>';
    }).join('');
  }
  if (accGrid) {
    var glyphSvgMap = {
      soda: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M13 3.2v11.6a3.6 3.6 0 1 1-2.4-3.4V5.6l6.8-2.2c.6-.2 1.2.25 1.2.88v2.5c0 .4-.26.76-.64.88L13 9.2V3.2z"></path></svg>',
      qqmusic: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9.2"></circle><path d="M10.4 15.2V8.8l5.2-1.2v5.8" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="9" cy="15.3" r="1.5" fill="currentColor" stroke="none"></circle></svg>',
      spotify: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"></circle><path d="M7.8 10.2c3-.9 6.1-.7 8.6.7"></path><path d="M8.7 13.3c2.3-.6 4.7-.4 6.7.6"></path><path d="M9.6 16.2c1.6-.4 3.4-.3 4.8.5"></path></svg>',
      netease: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.8a8.2 8.2 0 1 0 8.2 8.2"></path><path d="M12 7.8v7.2a2.5 2.5 0 1 1-2.5-2.5"></path><path d="M12 7.8l5.2-1.6"></path></svg>',
      kugou: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2"></circle><path d="M9.4 8.2v7.6M9.4 12l5.2-3.8M11.6 10.9l3.6 4.9"></path></svg>',
      kugou_concept: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2"></circle><path d="M9.4 8.2v7.6M9.4 12l5.2-3.8M11.6 10.9l3.6 4.9"></path></svg>'
    };
    var guestPersonSvg = '<svg width="21" height="21" viewBox="0 0 24 24" fill="rgba(255,255,255,0.92)"><circle cx="12" cy="8.4" r="3.6"></circle><path d="M5.2 19.2c0-3.3 3.1-5.4 6.8-5.4s6.8 2.1 6.8 5.4v.6H5.2v-.6z"></path></svg>';
    var checkSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    var minusSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="6" y1="12" x2="18" y2="12"></line></svg>';
    accGrid.innerHTML = state.accounts.map(function (acc) {
      var glyph = glyphSvgMap[acc.id] || glyphSvgMap.qqmusic;
      var isEnabled = acc.enabled !== false;
      var isVip = !!(acc.vipLabel && /vip|黑胶|绿钻/i.test(acc.vipLabel));
      var syncedCount = state.accountSyncedPlaylists && Array.isArray(state.accountSyncedPlaylists[acc.id]) ? state.accountSyncedPlaylists[acc.id].length : 0;
      var statusSuffix = acc.vipLabel ? acc.vipLabel : syncedCount > 0 ? '已同步 ' + syncedCount + ' 歌单' : '本地已授权';
      var avatarHtml = acc.connected ? acc.avatar ? '<img src="' + escapeHTML(acc.avatar) + '" referrerpolicy="no-referrer" alt="" />' : '<span class="text-[16px] font-bold text-white">' + escapeHTML((acc.user || acc.shortTag).slice(0, 1)) + '</span>' : guestPersonSvg;
      var subHtml = acc.connected ? '<span class="acc-status-ring' + (isVip ? ' is-vip' : '') + '"></span>' + '<span class="truncate">' + escapeHTML(acc.user || acc.name + '用户') + ' · ' + escapeHTML(statusSuffix) + '</span>' : '<span class="truncate">未登录</span>';
      return '<div role="button" tabindex="0" onclick="handleAccountCardTap(\'' + acc.id + '\')" class="acc-banner-card acc-banner-' + acc.id + (acc.connected ? ' acc-connected' : '') + (!isEnabled ? ' acc-disabled' : '') + '">' + '<div class="acc-banner-avatar' + (acc.connected ? ' has-user' : '') + '">' + avatarHtml + '</div>' + '<div class="acc-banner-body">' + '<div class="acc-banner-title-row">' + '<span class="shrink-0 opacity-95">' + glyph + '</span>' + '<span class="acc-banner-name truncate">' + escapeHTML(acc.name) + '</span>' + '</div>' + '<div class="acc-banner-sub">' + subHtml + '</div>' + '</div>' + '<button type="button" onclick="toggleAccountSourceEnabled(\'' + acc.id + '\', event)" aria-label="切换平台同步启用状态" class="acc-banner-check' + (isEnabled ? '' : ' is-off') + '">' + (isEnabled ? checkSvg : minusSvg) + '</button>' + '</div>';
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
      var protoLabel = p.isCustomPlugin ? p.protocol === 'lx' ? 'LX 音源' : p.protocol === 'json-api' ? 'JSON API' : 'MF 插件' : '内置直连';
      var protoColor = p.isCustomPlugin ? p._compileError ? 'rgba(245,158,11,0.18); color:#fbbf24;' : 'rgba(56,189,248,0.16); color:#38bdf8;' : 'rgba(148,163,184,0.14); color:var(--text-muted);';
      var healthBadge = p._healthStatus === 'ok' ? '<span class="text-[9.5px] px-1.5 py-0.5 rounded-md font-semibold shrink-0" style="background:rgba(16,185,129,0.16); color:#34d399;">' + (p._healthMs ? p._healthMs + 'ms' : '在线') + '</span>' : p._healthStatus === 'down' ? '<span class="text-[9.5px] px-1.5 py-0.5 rounded-md font-semibold shrink-0" style="background:rgba(244,63,94,0.14); color:#fb7185;">波动</span>' : '';
      return '<div class="am-grouped-row gap-2">' + '<div class="min-w-0 flex-1">' + '<div class="flex items-center gap-1.5 min-w-0">' + '<span class="text-[14px] font-semibold truncate">' + escapeHTML(p.name) + '</span>' + '<span class="text-[9.5px] px-1.5 py-0.5 rounded-md font-semibold shrink-0" style="background:' + protoColor + '">' + protoLabel + '</span>' + healthBadge + '</div>' + '<div class="text-[11.5px] truncate mt-0.5" style="color: var(--text-muted);">' + escapeHTML(p.desc || '第三方扩展音源') + '</div>' + '</div>' + '<div class="flex items-center gap-1.5 shrink-0">' + (p.isCustomPlugin ? '<button type="button" onclick="testCustomPlugin(' + idx + ')" class="px-2 py-1 rounded-lg text-[10.5px] font-semibold active:scale-95 transition-transform" style="background: rgba(56,189,248,0.14); color:#38bdf8;">试搜</button>' + '<button type="button" onclick="removeCustomPlugin(' + idx + ')" aria-label="删除插件" class="w-7 h-7 rounded-lg flex items-center justify-center active:scale-90 transition-transform" style="background: rgba(239,68,68,0.12); color:#f87171;">' + '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6M14 11v6"></path></svg>' + '</button>' : '') + '<button type="button" onclick="togglePluginEnabled(' + idx + ')" aria-label="切换音源开关" class="w-11 rounded-full p-0.5 transition-colors shrink-0 flex items-center ' + (p.enabled ? 'bg-emerald-500 justify-end' : 'justify-start') + '" style="height:24px;' + (p.enabled ? '' : 'background: var(--input-bg); border: 1px solid var(--card-border);') + '">' + '<span class="w-5 h-5 rounded-full bg-white shadow"></span>' + '</button>' + '</div>' + '</div>';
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
    return '<div data-queue-idx="' + idx + '" onclick="playQueueIndex(' + idx + ')" class="queue-item-row px-2.5 py-2.5 rounded-xl flex items-center gap-3 cursor-pointer transition-colors" style="' + (isCur ? 'background: var(--nav-pill);' : '') + (idx < state.queue.length - 1 ? 'border-bottom: 0.5px solid var(--divider);' : '') + '">' + '<img src="' + escapeHTML(t.cover) + '" alt="" class="w-9 h-9 rounded-lg object-cover shrink-0" />' + '<div class="min-w-0 flex-1">' + '<div class="text-[13px] font-semibold truncate" style="' + (isCur ? 'color: #f59e0b;' : '') + '">' + escapeHTML(t.title) + '<span class="font-normal text-[12px]" style="color: var(--text-sub);"> - ' + escapeHTML(t.artist) + '</span>' + '</div>' + '<div class="flex items-center gap-2 mt-0.5 text-[10.5px]" style="color: var(--text-muted);">' + '<span>' + escapeHTML(t.source || '聚合源') + '</span>' + '<span>·</span>' + '<span class="tabular-nums">' + durLabel + '</span>' + '</div>' + '</div>' + (isCur ? '<div class="flex items-end gap-[2px] h-3.5 mr-1 ' + (state.isPlaying ? 'playing' : 'paused') + '"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></div>' : '') + '<button type="button" onclick="event.stopPropagation(); removeQueueTrack(' + idx + ')" aria-label="移出队列" class="w-7 h-7 rounded-full flex items-center justify-center" style="color: var(--text-muted);">' + '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' + '</button>' + '</div>';
  }).join('');
}

/* =========================================================================
   7. 核心音频播放、封面动态取色、LRCLIB 在线同步歌词、完整 MediaSession
   ========================================================================= */
var audioEl = document.getElementById('coreAudioPlayer');
function applyCoverPaletteVars(primary, secondary) {
  var root = document.documentElement;
  root.style.setProperty('--cover-tint', primary || '#c8321e');
  root.style.setProperty('--cover-secondary', secondary || primary || '#64748b');
}
function buildFallbackAlbumPalette(fallbackTint, seedStr) {
  if (fallbackTint && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(fallbackTint)) {
    return {
      primary: fallbackTint,
      secondary: fallbackTint
    };
  }
  var palettes = [{
    primary: '#c2410c',
    secondary: '#7c2d12'
  }, {
    primary: '#2563eb',
    secondary: '#4338ca'
  }, {
    primary: '#0f766e',
    secondary: '#155e75'
  }, {
    primary: '#9f1239',
    secondary: '#6b21a8'
  }, {
    primary: '#6d28d9',
    secondary: '#1d4ed8'
  }, {
    primary: '#b45309',
    secondary: '#9a3412'
  }, {
    primary: '#334155',
    secondary: '#475569'
  }];
  var h = 0;
  var s = String(seedStr || 'joefree');
  for (var i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0;
  return palettes[Math.abs(h) % palettes.length];
}
function extractCoverTint(imgUrl, fallbackTint) {
  var curTrack = state.queue[state.currentIndex];
  var seedKey = (curTrack ? curTrack.album || curTrack.title || '' : '') + '|' + (imgUrl || '');
  var fb = buildFallbackAlbumPalette(fallbackTint, seedKey);
  if (!imgUrl || imgUrl.startsWith('data:image/svg') || imgUrl.startsWith('data:image/gif')) {
    applyCoverPaletteVars(fb.primary, fb.secondary);
    return;
  }
  var img = new Image();
  img.crossOrigin = 'Anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onload = function () {
    try {
      var c = document.createElement('canvas');
      c.width = 24;
      c.height = 24;
      var ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 24, 24);
      var data = ctx.getImageData(0, 0, 24, 24).data;
      var r1 = 0,
        g1 = 0,
        b1 = 0,
        w1 = 0;
      var r2 = 0,
        g2 = 0,
        b2 = 0,
        w2 = 0;
      for (var py = 0; py < 24; py += 2) {
        for (var px = 0; px < 24; px += 2) {
          var idx = (py * 24 + px) * 4;
          var r = data[idx],
            g = data[idx + 1],
            b = data[idx + 2],
            a = data[idx + 3];
          if (a < 120) continue;
          var maxC = Math.max(r, g, b);
          var minC = Math.min(r, g, b);
          var chroma = maxC - minC;
          var luma = 0.299 * r + 0.587 * g + 0.114 * b;
          var weight = (chroma > 22 ? 1.5 + chroma / 48 : 0.45) * (luma > 24 && luma < 238 ? 1.2 : 0.45);
          if (py < 12) {
            r1 += r * weight;
            g1 += g * weight;
            b1 += b * weight;
            w1 += weight;
          } else {
            r2 += r * weight;
            g2 += g * weight;
            b2 += b * weight;
            w2 += weight;
          }
        }
      }
      if (w1 > 0) {
        var cr1 = Math.min(228, Math.max(46, Math.round(r1 / w1)));
        var cg1 = Math.min(212, Math.max(40, Math.round(g1 / w1)));
        var cb1 = Math.min(228, Math.max(46, Math.round(b1 / w1)));
        var cr2 = w2 > 0 ? Math.min(220, Math.max(42, Math.round(r2 / w2))) : cr1;
        var cg2 = w2 > 0 ? Math.min(208, Math.max(38, Math.round(g2 / w2))) : cg1;
        var cb2 = w2 > 0 ? Math.min(224, Math.max(44, Math.round(b2 / w2))) : cb1;
        applyCoverPaletteVars('rgb(' + cr1 + ',' + cg1 + ',' + cb1 + ')', 'rgb(' + cr2 + ',' + cg2 + ',' + cb2 + ')');
      } else {
        applyCoverPaletteVars(fb.primary, fb.secondary);
      }
    } catch (_) {
      applyCoverPaletteVars(fb.primary, fb.secondary);
    }
  };
  img.onerror = function () {
    applyCoverPaletteVars(fb.primary, fb.secondary);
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
  var offsetSec = 0;
  // 精准读取 LRC 标准头部 [offset:±ms] 校准标签（很多慢半拍/快半拍就是因为忽略了 offset！）
  var offMatch = lrcStr.match(/\[offset\s*:\s*([+-]?\d+)\]/i);
  if (offMatch) {
    offsetSec = Number(offMatch[1] || 0) / 1000;
  }
  var result = [];
  var timeReg = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  var wordReg = /<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>([^<]*)/g;
  lines.forEach(function (line) {
    var rawBody = line.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim();
    if (!rawBody) return;

    // 兼容逐字增强 LRC (<mm:ss.xx>词)
    var words = null;
    if (rawBody.indexOf('<') >= 0 && /<\d{1,2}:\d{2}/.test(rawBody)) {
      var parsedWords = [];
      var wm;
      wordReg.lastIndex = 0;
      while ((wm = wordReg.exec(rawBody)) !== null) {
        var wMin = parseInt(wm[1], 10);
        var wSec = parseInt(wm[2], 10);
        var wMs = wm[3] ? parseInt(wm[3].padEnd(3, '0'), 10) : 0;
        var wTime = Math.max(0, wMin * 60 + wSec + wMs / 1000 - offsetSec);
        if (wm[4]) parsedWords.push({
          time: wTime,
          text: wm[4]
        });
      }
      if (parsedWords.length >= 2) words = parsedWords;
    }
    var cleanText = rawBody.replace(/<\d{1,2}:\d{2}(?:\.\d{1,3})?>/g, '').trim();
    if (!cleanText) return;
    var match;
    timeReg.lastIndex = 0;
    while ((match = timeReg.exec(line)) !== null) {
      var min = parseInt(match[1], 10);
      var sec = parseInt(match[2], 10);
      var ms = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) : 0;
      var lineTime = Math.max(0, min * 60 + sec + ms / 1000 - offsetSec);
      var entry = {
        time: lineTime,
        text: cleanText
      };
      if (words) entry.words = words;
      result.push(entry);
    }
  });
  result.sort(function (a, b) {
    return a.time - b.time;
  });
  return result;
}

/* =========================================================================
   6.5 全球多音源无 CORS HTTP 调度、缓存与真实完整歌曲解析引擎
       支持：全华语 / 日本 J-Pop / 美国欧美 / 韩流 / 全球完整 320K 音频
       免费接口致谢：GD音乐台 (music.gdstudio.xyz)、Vkeys、Audius、LRCLIB
   ========================================================================= */
var GD_API_BASE = 'https://music-api.gdstudio.xyz/api.php';
var VKEYS_BASE = 'https://api.vkeys.cn/v2/music';
var AUDIUS_BASE = 'https://discoveryprovider.audius.co/v1';
var sourceCache = {
  search: new Map(),
  url: new Map(),
  pic: new Map(),
  lyric: new Map()
};
var gdLastReqTs = 0;
var gdCooldownUntil = 0;
function parseIntervalToSec(intervalStr) {
  if (!intervalStr || typeof intervalStr !== 'string') return 0;
  var mMatch = intervalStr.match(/(\d+)\s*分/);
  var sMatch = intervalStr.match(/(\d+)\s*秒/);
  if (mMatch || sMatch) {
    return (mMatch ? parseInt(mMatch[1], 10) * 60 : 0) + (sMatch ? parseInt(sMatch[1], 10) : 0);
  }
  var colon = intervalStr.match(/(\d+):(\d+)/);
  if (colon) {
    return parseInt(colon[1], 10) * 60 + parseInt(colon[2], 10);
  }
  return 0;
}
function normalizeHttpCover(url) {
  if (!url) return '';
  var u = String(url).trim();
  if (u.startsWith('//')) u = 'https:' + u;else if (u.startsWith('http://')) u = 'https://' + u.slice(7);
  return u;
}
function isProviderEnabled(provider) {
  var matched = state.plugins.filter(function (p) {
    return p.provider === provider;
  });
  if (!matched.length) return true;
  return matched.some(function (p) {
    return p.enabled;
  });
}
function smartFetchJson(_x11, _x12, _x13) {
  return _smartFetchJson.apply(this, arguments);
}
function _smartFetchJson() {
  _smartFetchJson = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee50(url, timeoutMs, headers) {
    var res, isLocalDev, fetchTarget, r, data, _t39, _t40;
    return _regenerator().w(function (_context50) {
      while (1) switch (_context50.p = _context50.n) {
        case 0:
          if (!nativeBridge.isNativeAndroid()) {
            _context50.n = 6;
            break;
          }
          _context50.n = 1;
          return nativeBridge.httpGet(url, timeoutMs || 9000, headers || {});
        case 1:
          res = _context50.v;
          if (res) {
            _context50.n = 2;
            break;
          }
          return _context50.a(2, {
            ok: false,
            status: 0,
            data: null
          });
        case 2:
          if (!(res.status === 429)) {
            _context50.n = 3;
            break;
          }
          return _context50.a(2, {
            ok: false,
            status: 429,
            data: null
          });
        case 3:
          if (!(!res.ok || !res.body)) {
            _context50.n = 4;
            break;
          }
          return _context50.a(2, {
            ok: false,
            status: res.status || 0,
            data: null
          });
        case 4:
          _context50.p = 4;
          return _context50.a(2, {
            ok: true,
            status: res.status,
            data: JSON.parse(res.body)
          });
        case 5:
          _context50.p = 5;
          _t39 = _context50.v;
          return _context50.a(2, {
            ok: false,
            status: res.status,
            data: null
          });
        case 6:
          _context50.p = 6;
          isLocalDev = (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') && window.location.protocol === 'http:';
          fetchTarget = url;
          if (isLocalDev && /^https:\/\/(music-api\.gdstudio\.xyz|music\.163\.com|api\.deezer\.com|rss\.applemarketingtools\.com)\//i.test(url)) {
            fetchTarget = '/__dev_proxy?url=' + encodeURIComponent(url);
          }
          _context50.n = 7;
          return fetchWithTimeout(fetchTarget, timeoutMs || 6500);
        case 7:
          r = _context50.v;
          if (!(r.status === 429)) {
            _context50.n = 8;
            break;
          }
          return _context50.a(2, {
            ok: false,
            status: 429,
            data: null
          });
        case 8:
          if (r.ok) {
            _context50.n = 9;
            break;
          }
          return _context50.a(2, {
            ok: false,
            status: r.status,
            data: null
          });
        case 9:
          _context50.n = 10;
          return r.json();
        case 10:
          data = _context50.v;
          return _context50.a(2, {
            ok: true,
            status: r.status,
            data: data
          });
        case 11:
          _context50.p = 11;
          _t40 = _context50.v;
          return _context50.a(2, {
            ok: false,
            status: 0,
            data: null
          });
      }
    }, _callee50, null, [[6, 11], [4, 5]]);
  }));
  return _smartFetchJson.apply(this, arguments);
}
function gdApiRequest(_x14) {
  return _gdApiRequest.apply(this, arguments);
}
function _gdApiRequest() {
  _gdApiRequest = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee51(params) {
    var now, gap, qs, url, res;
    return _regenerator().w(function (_context51) {
      while (1) switch (_context51.n) {
        case 0:
          now = Date.now();
          if (!(now < gdCooldownUntil)) {
            _context51.n = 1;
            break;
          }
          return _context51.a(2, null);
        case 1:
          // 温和节流，遵守 GD 音乐台频控
          gap = now - gdLastReqTs;
          if (!(gap < 380)) {
            _context51.n = 2;
            break;
          }
          _context51.n = 2;
          return new Promise(function (r) {
            return setTimeout(r, 380 - gap);
          });
        case 2:
          gdLastReqTs = Date.now();
          qs = Object.keys(params).map(function (k) {
            return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
          }).join('&');
          url = GD_API_BASE + '?' + qs;
          _context51.n = 3;
          return smartFetchJson(url, 9000);
        case 3:
          res = _context51.v;
          if (!(res.status === 429)) {
            _context51.n = 4;
            break;
          }
          gdCooldownUntil = Date.now() + 10000;
          return _context51.a(2, null);
        case 4:
          return _context51.a(2, res.ok ? res.data : null);
      }
    }, _callee51);
  }));
  return _gdApiRequest.apply(this, arguments);
}
function formatQualityBadge(br, sizeBytes, mimeType) {
  var n = Number(br || 320);
  var isFlac = /flac/i.test(String(mimeType || '')) || n >= 700;
  var mb = sizeBytes && sizeBytes > 300000 ? ' · ' + (sizeBytes / (1024 * 1024)).toFixed(1) + 'M' : '';
  if (n >= 900) return 'Hi-Res ' + Math.round(n) + 'K' + mb;
  if (isFlac) return 'FLAC ' + Math.round(n) + 'K' + mb;
  if (n >= 300) return '高品 320K' + mb;
  if (n >= 180) return '较高 ' + Math.round(n) + 'K' + mb;
  return '标准 ' + Math.max(96, Math.round(n)) + 'K' + mb;
}

/* 使用用户已登录的真实网易云 MUSIC_U 凭证直连网易云官方无损/高品播放接口（零第三方限流、100% 官方原版） */
function resolveNeteaseAuthenticatedUrl(_x15, _x16) {
  return _resolveNeteaseAuthenticatedUrl.apply(this, arguments);
}
function _resolveNeteaseAuthenticatedUrl() {
  _resolveNeteaseAuthenticatedUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee52(neteaseId, preferredBr) {
    var neAcc, cookieHeader, levelMap, targetLevel, res, json, item, actualBr, _t41;
    return _regenerator().w(function (_context52) {
      while (1) switch (_context52.p = _context52.n) {
        case 0:
          if (!(!neteaseId || !nativeBridge.isNativeAndroid())) {
            _context52.n = 1;
            break;
          }
          return _context52.a(2, null);
        case 1:
          neAcc = state.accounts.find(function (a) {
            return a.id === 'netease' && a.connected && a.localToken;
          });
          if (neAcc) {
            _context52.n = 2;
            break;
          }
          return _context52.a(2, null);
        case 2:
          cookieHeader = neAcc.localToken.includes('=') ? neAcc.localToken : 'MUSIC_U=' + neAcc.localToken;
          levelMap = {
            '999': 'hires',
            '740': 'lossless',
            '320': 'exhigh',
            '192': 'higher',
            '128': 'standard'
          };
          targetLevel = levelMap[String(preferredBr || state.preferredQuality || '320')] || 'exhigh';
          _context52.p = 3;
          _context52.n = 4;
          return nativeBridge.httpRequest({
            url: 'https://music.163.com/api/song/enhance/player/url/v1?ids=[' + encodeURIComponent(String(neteaseId)) + ']&level=' + targetLevel + '&encodeType=mp3',
            method: 'POST',
            headers: {
              Referer: 'https://music.163.com/',
              Cookie: 'os=pc; ' + cookieHeader
            },
            timeoutMs: 8000
          });
        case 4:
          res = _context52.v;
          if (!(res && res.ok && res.body)) {
            _context52.n = 5;
            break;
          }
          json = JSON.parse(res.body);
          item = json && Array.isArray(json.data) ? json.data[0] : null;
          if (!(item && item.url && typeof item.url === 'string' && item.url.startsWith('http') && !item.freeTrialInfo)) {
            _context52.n = 5;
            break;
          }
          actualBr = item.br ? Math.round(item.br / 1000) : Number(preferredBr || 320);
          return _context52.a(2, {
            url: item.url.replace(/^http:\/\//, 'https://'),
            br: actualBr,
            size: Number(item.size || 0),
            source: 'netease-official'
          });
        case 5:
          _context52.n = 7;
          break;
        case 6:
          _context52.p = 6;
          _t41 = _context52.v;
        case 7:
          return _context52.a(2, null);
      }
    }, _callee52, null, [[3, 6]]);
  }));
  return _resolveNeteaseAuthenticatedUrl.apply(this, arguments);
}
/* QQ 音乐四阶真实完整曲直连解析器（彻底告别已停服返回 400 的 GD tencent 通道！）
   1) 官方 CgiGetVkey（带用户已登录 QQ Cookie 直接解锁绿钻无损 / 免登录免费全曲）
   2) Vkeys QQ mid 精准通道（严格剔除 RS02 试听片段）
   3) 已安装的第三方 LX / MusicFree QQ 插件
   4) 腾讯系姊妹母带库 JOOX 原唱严格匹配桥接（周杰伦/王力宏/林俊杰/陈奕迅同源母带 320K/FLAC） */
function resolveTencentTrackUrl(_x17, _x18, _x19) {
  return _resolveTencentTrackUrl.apply(this, arguments);
}
function _resolveTencentTrackUrl() {
  _resolveTencentTrackUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee53(trackOrMid, overrideBr, metaHint) {
    var pref, isObj, track, songMid, title, artist, primaryArtist, album, q, found, best, cacheKey, cached, qqAcc, ck, uinMatch, uin, wantLossless, specs, bodyStr, headers, respJson, nr, wr, data, sip, infos, i, purl, fullUrl, result, qNum, vr, vd, isTrial, _result, _q, jList, mapped, sorted, _i7, resolved, bridged, _t42, _t43, _t44, _t45;
    return _regenerator().w(function (_context53) {
      while (1) switch (_context53.p = _context53.n) {
        case 0:
          pref = String(overrideBr || state.preferredQuality || '320');
          isObj = trackOrMid && typeof trackOrMid === 'object';
          track = isObj ? trackOrMid : null;
          songMid = isObj ? String(track.tencentMid || '') : /^[0-9A-Za-z]{12,18}$/.test(String(trackOrMid || '')) ? String(trackOrMid) : '';
          title = track && track.title || metaHint && metaHint.title || '';
          artist = track && track.artist || metaHint && metaHint.artist || '';
          primaryArtist = String(artist || '').split(/[/,&、]/)[0].trim();
          album = track && track.album || metaHint && metaHint.album || ''; // 若仅有数字 songid 或歌名，先通过实测可用的 vkeys QQ 通道拿到标准 14 位 songmid（避免 c.y.qq.com 500 拖慢 6 秒）
          if (!(!songMid && title)) {
            _context53.n = 6;
            break;
          }
          _context53.p = 1;
          q = (cleanTrackSearchTitle(title) + ' ' + primaryArtist).trim();
          _context53.n = 2;
          return searchVkeysTencent(q, 8, '');
        case 2:
          found = _context53.v;
          if (found.length) {
            _context53.n = 4;
            break;
          }
          _context53.n = 3;
          return searchTencentOfficial(q, 8, '');
        case 3:
          found = _context53.v;
        case 4:
          best = pickBestOriginalMatch(found, title, primaryArtist, album, track ? track.duration : 0);
          if (best && best.tencentMid) {
            songMid = best.tencentMid;
            if (track) {
              track.tencentMid = songMid;
              if (best.tencentId && !track.tencentId) track.tencentId = best.tencentId;
              if (best.cover && isPlaceholderCover(track.cover)) track.cover = best.cover;
            }
          }
          _context53.n = 6;
          break;
        case 5:
          _context53.p = 5;
          _t42 = _context53.v;
        case 6:
          cacheKey = 'tencent:' + (songMid || title) + ':' + pref;
          cached = sourceCache.url.get(cacheKey);
          if (!(cached && Date.now() - cached.ts < 12 * 60 * 1000)) {
            _context53.n = 7;
            break;
          }
          return _context53.a(2, cached.value);
        case 7:
          if (!songMid) {
            _context53.n = 22;
            break;
          }
          _context53.p = 8;
          qqAcc = state.accounts.find(function (a) {
            return a.id === 'qqmusic' && a.connected && a.localToken;
          });
          ck = qqAcc ? String(qqAcc.localToken) : '';
          uinMatch = ck.match(/(?:^|;\s*)(?:p_uin|uin)=o?0*(\d+)/i);
          uin = uinMatch ? uinMatch[1] : '0';
          wantLossless = pref === '999' || pref === '740';
          specs = wantLossless ? [{
            p: 'F000',
            e: '.flac',
            br: 999
          }, {
            p: 'M800',
            e: '.mp3',
            br: 320
          }, {
            p: 'M500',
            e: '.mp3',
            br: 128
          }, {
            p: 'C400',
            e: '.m4a',
            br: 128
          }] : [{
            p: 'M800',
            e: '.mp3',
            br: 320
          }, {
            p: 'M500',
            e: '.mp3',
            br: 128
          }, {
            p: 'C400',
            e: '.m4a',
            br: 128
          }];
          bodyStr = JSON.stringify({
            req_0: {
              module: 'vkey.GetVkeyServer',
              method: 'CgiGetVkey',
              param: {
                guid: '10000',
                songmid: specs.map(function () {
                  return songMid;
                }),
                songtype: specs.map(function () {
                  return 0;
                }),
                filename: specs.map(function (s) {
                  return s.p + songMid + songMid + s.e;
                }),
                uin: uin,
                loginflag: 1,
                platform: '20'
              }
            },
            comm: {
              uin: uin,
              format: 'json',
              ct: 24,
              cv: 0
            }
          });
          headers = {
            'Content-Type': 'application/json',
            Referer: 'https://y.qq.com/'
          };
          if (ck) headers.Cookie = ck;
          respJson = null;
          if (!nativeBridge.isNativeAndroid()) {
            _context53.n = 10;
            break;
          }
          _context53.n = 9;
          return nativeBridge.httpRequest({
            url: 'https://u.y.qq.com/cgi-bin/musicu.fcg',
            method: 'POST',
            body: bodyStr,
            headers: headers,
            timeoutMs: 7500
          });
        case 9:
          nr = _context53.v;
          if (nr && nr.ok && nr.body) respJson = JSON.parse(nr.body);
          _context53.n = 13;
          break;
        case 10:
          _context53.n = 11;
          return fetch('https://u.y.qq.com/cgi-bin/musicu.fcg', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: bodyStr
          });
        case 11:
          wr = _context53.v;
          if (!(wr && wr.ok)) {
            _context53.n = 13;
            break;
          }
          _context53.n = 12;
          return wr.json();
        case 12:
          respJson = _context53.v;
        case 13:
          data = respJson && respJson.req_0 && respJson.req_0.data;
          sip = data && Array.isArray(data.sip) && data.sip[0] ? data.sip[0] : 'https://aqqmusic.tc.qq.com/';
          infos = data && Array.isArray(data.midurlinfo) ? data.midurlinfo : [];
          i = 0;
        case 14:
          if (!(i < infos.length)) {
            _context53.n = 16;
            break;
          }
          purl = infos[i] && infos[i].purl ? String(infos[i].purl) : '';
          if (!(purl && !purl.startsWith('RS02'))) {
            _context53.n = 15;
            break;
          }
          fullUrl = (sip.endsWith('/') ? sip : sip + '/') + purl;
          result = {
            url: fullUrl.replace(/^http:\/\//, 'https://'),
            br: specs[i] && specs[i].br || 320,
            size: 0,
            source: 'tencent-official',
            referer: 'https://y.qq.com/',
            mid: songMid
          };
          sourceCache.url.set(cacheKey, {
            ts: Date.now(),
            value: result
          });
          return _context53.a(2, result);
        case 15:
          i++;
          _context53.n = 14;
          break;
        case 16:
          _context53.n = 18;
          break;
        case 17:
          _context53.p = 17;
          _t43 = _context53.v;
        case 18:
          _context53.p = 18;
          qNum = pref === '999' || pref === '740' ? 10 : pref === '128' ? 4 : 8;
          _context53.n = 19;
          return smartFetchJson(VKEYS_BASE + '/tencent?mid=' + encodeURIComponent(songMid) + '&quality=' + qNum, 6500);
        case 19:
          vr = _context53.v;
          vd = vr && vr.ok && vr.data && vr.data.data;
          if (!(vd && vd.url && /^https?:\/\//i.test(vd.url))) {
            _context53.n = 20;
            break;
          }
          isTrial = /\/RS02/i.test(vd.url) || /试听/.test(String(vd.quality || ''));
          if (isTrial) {
            _context53.n = 20;
            break;
          }
          _result = {
            url: vd.url.replace(/^http:\/\//, 'https://'),
            br: qNum >= 10 ? 740 : qNum >= 8 ? 320 : 128,
            size: 0,
            source: 'vkeys-tencent',
            referer: 'https://y.qq.com/',
            mid: songMid
          };
          sourceCache.url.set(cacheKey, {
            ts: Date.now(),
            value: _result
          });
          return _context53.a(2, _result);
        case 20:
          _context53.n = 22;
          break;
        case 21:
          _context53.p = 21;
          _t44 = _context53.v;
        case 22:
          if (!title) {
            _context53.n = 32;
            break;
          }
          _context53.p = 23;
          _q = (cleanTrackSearchTitle(title) + ' ' + primaryArtist).trim();
          _context53.n = 24;
          return gdApiRequest({
            types: 'search',
            source: 'joox',
            name: _q,
            count: '14',
            pages: '1'
          });
        case 24:
          jList = _context53.v;
          if (!((!Array.isArray(jList) || !jList.length) && cleanTrackSearchTitle(title))) {
            _context53.n = 26;
            break;
          }
          _context53.n = 25;
          return gdApiRequest({
            types: 'search',
            source: 'joox',
            name: cleanTrackSearchTitle(title),
            count: '14',
            pages: '1'
          });
        case 25:
          jList = _context53.v;
        case 26:
          if (!(Array.isArray(jList) && jList.length > 0)) {
            _context53.n = 30;
            break;
          }
          mapped = jList.map(function (item) {
            return {
              id: String(item.id || ''),
              title: item.name || '',
              artist: Array.isArray(item.artist) ? item.artist.join('/') : item.artist || '',
              album: item.album || '',
              picId: item.pic_id || '',
              provider: 'joox'
            };
          });
          sorted = mapped.filter(function (c) {
            return scoreOriginalMatchPair(c, title, primaryArtist, album) >= 20 && !isLikelyAiOrCover(c);
          }).sort(function (a, b) {
            return scoreOriginalMatchPair(b, title, primaryArtist, album) - scoreOriginalMatchPair(a, title, primaryArtist, album);
          });
          _i7 = 0;
        case 27:
          if (!(_i7 < Math.min(2, sorted.length))) {
            _context53.n = 30;
            break;
          }
          _context53.n = 28;
          return resolveGdTrackUrl('joox', sorted[_i7].id, pref);
        case 28:
          resolved = _context53.v;
          if (!(resolved && resolved.url)) {
            _context53.n = 29;
            break;
          }
          if (track) track.jooxId = sorted[_i7].id;
          bridged = {
            url: resolved.url,
            br: resolved.br || 320,
            size: resolved.size || 0,
            source: 'tencent-joox-bridge',
            mid: songMid
          };
          sourceCache.url.set(cacheKey, {
            ts: Date.now(),
            value: bridged
          });
          return _context53.a(2, bridged);
        case 29:
          _i7++;
          _context53.n = 27;
          break;
        case 30:
          _context53.n = 32;
          break;
        case 31:
          _context53.p = 31;
          _t45 = _context53.v;
        case 32:
          return _context53.a(2, null);
      }
    }, _callee53, null, [[23, 31], [18, 21], [8, 17], [1, 5]]);
  }));
  return _resolveTencentTrackUrl.apply(this, arguments);
}
function resolveGdTrackUrl(_x20, _x21, _x22) {
  return _resolveGdTrackUrl.apply(this, arguments);
}
function _resolveGdTrackUrl() {
  _resolveGdTrackUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee54(source, trackId, overrideBr) {
    var pref, cacheKey, cached, official, allOrder, startIdx, bitrates, i, data, sizeBytes, minBytes, result, metingUrl, probe, cl, finalUrl, estBr, _result2, _t46;
    return _regenerator().w(function (_context54) {
      while (1) switch (_context54.p = _context54.n) {
        case 0:
          if (!(!source || !trackId)) {
            _context54.n = 1;
            break;
          }
          return _context54.a(2, null);
        case 1:
          if (!(source === 'tencent')) {
            _context54.n = 2;
            break;
          }
          return _context54.a(2, resolveTencentTrackUrl(trackId, overrideBr));
        case 2:
          if (!(source === 'kugou' || source === 'kuwo')) {
            _context54.n = 3;
            break;
          }
          return _context54.a(2, null);
        case 3:
          pref = String(overrideBr || state.preferredQuality || '320');
          cacheKey = source + ':' + trackId + ':' + pref;
          cached = sourceCache.url.get(cacheKey);
          if (!(cached && Date.now() - cached.ts < 15 * 60 * 1000)) {
            _context54.n = 4;
            break;
          }
          return _context54.a(2, cached.value);
        case 4:
          if (!(source === 'netease')) {
            _context54.n = 6;
            break;
          }
          _context54.n = 5;
          return resolveNeteaseAuthenticatedUrl(trackId, pref);
        case 5:
          official = _context54.v;
          if (!(official && official.url)) {
            _context54.n = 6;
            break;
          }
          sourceCache.url.set(cacheKey, {
            ts: Date.now(),
            value: official
          });
          return _context54.a(2, official);
        case 6:
          allOrder = ['999', '740', '320', '192', '128'];
          startIdx = Math.max(0, allOrder.indexOf(pref));
          bitrates = allOrder.slice(startIdx);
          i = 0;
        case 7:
          if (!(i < bitrates.length)) {
            _context54.n = 12;
            break;
          }
          _context54.n = 8;
          return gdApiRequest({
            types: 'url',
            source: source,
            id: String(trackId),
            br: bitrates[i]
          });
        case 8:
          data = _context54.v;
          if (!(data && data.url && typeof data.url === 'string' && data.url.startsWith('http'))) {
            _context54.n = 10;
            break;
          }
          sizeBytes = Number(data.size || 0); // 网易云 30 秒 VIP 试听约 0.45~0.95MB，提高门禁至 1.4MB 彻底拦掉试听片段、触发跨源全曲真原唱自动适配！
          minBytes = source === 'netease' ? 1400000 : 150000;
          if (!(sizeBytes > 0 && sizeBytes < minBytes)) {
            _context54.n = 9;
            break;
          }
          return _context54.a(3, 11);
        case 9:
          result = {
            url: data.url,
            br: Number(data.br || bitrates[i]),
            size: sizeBytes,
            source: source
          };
          sourceCache.url.set(cacheKey, {
            ts: Date.now(),
            value: result
          });
          return _context54.a(2, result);
        case 10:
          if (!(Date.now() < gdCooldownUntil)) {
            _context54.n = 11;
            break;
          }
          return _context54.a(3, 12);
        case 11:
          i++;
          _context54.n = 7;
          break;
        case 12:
          if (!(source === 'netease' && /^\d+$/.test(String(trackId)))) {
            _context54.n = 17;
            break;
          }
          _context54.p = 13;
          metingUrl = 'https://api.injahow.cn/meting/?server=netease&type=url&id=' + encodeURIComponent(String(trackId));
          if (!nativeBridge.isNativeAndroid()) {
            _context54.n = 15;
            break;
          }
          _context54.n = 14;
          return nativeBridge.httpRequest({
            url: metingUrl,
            method: 'HEAD',
            timeoutMs: 5500
          });
        case 14:
          probe = _context54.v;
          cl = Number(probe && probe.contentLength || 0);
          finalUrl = probe && probe.finalUrl && probe.finalUrl.startsWith('http') ? probe.finalUrl : ''; // 只放行真实完整版（> 1.5MB），跳过 30 秒 VIP 试听（通常 0.45~0.75MB）
          if (!(finalUrl && cl >= 1500000)) {
            _context54.n = 15;
            break;
          }
          estBr = cl > 15000000 ? 740 : cl > 6500000 ? 320 : 192;
          _result2 = {
            url: finalUrl,
            br: estBr,
            size: cl,
            source: 'meting-netease'
          };
          sourceCache.url.set(cacheKey, {
            ts: Date.now(),
            value: _result2
          });
          return _context54.a(2, _result2);
        case 15:
          _context54.n = 17;
          break;
        case 16:
          _context54.p = 16;
          _t46 = _context54.v;
        case 17:
          return _context54.a(2, null);
      }
    }, _callee54, null, [[13, 16]]);
  }));
  return _resolveGdTrackUrl.apply(this, arguments);
}
/* =========================================================================
   永久单曲音源锁定与跨表同步（用户手动切源后永久记住，切歌/收藏/搜索/重启/升级绝不回默认！）
   ========================================================================= */
var ARTIST_ALIAS_MAP = {
  jaychou: '周杰伦',
  leehomwang: '王力宏',
  jjlin: '林俊杰',
  easonchan: '陈奕迅',
  gem: '邓紫棋',
  gemtang: '邓紫棋',
  davidtao: '陶喆',
  khalilfong: '方大同',
  stefaniesun: '孙燕姿',
  jolintsai: '蔡依林',
  mayday: '五月天',
  jokerxue: '薛之谦',
  jackycheung: '张学友',
  lesliecheung: '张国荣',
  fayewong: '王菲',
  charliezhou: '周深',
  ericchou: '周兴哲',
  hebetien: '田馥甄',
  yoga: '林宥嘉',
  yogalin: '林宥嘉',
  ronan: 'ronan',
  ronghaoli: '李荣浩'
};
function canonicalizeArtistToken(raw) {
  var norm = normalizeMusicText(raw);
  if (!norm) return '';
  return ARTIST_ALIAS_MAP[norm] || norm;
}
function getTrackPinKey(track) {
  if (!track) return '';
  var tNorm = normalizeMusicText(track.title || '');
  var primary = String(track.artist || '').split(/[\/,&、]/)[0].trim();
  var aNorm = canonicalizeArtistToken(primary);
  if (tNorm) return tNorm + '|' + aNorm;
  return track.id ? 'id:' + String(track.id) : '';
}
function mergeUserPinnedSources(incoming) {
  if (!incoming || typeof incoming !== 'object') return;
  if (!state.userPinnedSources || typeof state.userPinnedSources !== 'object') {
    state.userPinnedSources = {};
  }
  var keys = Object.keys(incoming);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var inc = incoming[k];
    if (!inc || !inc.provider) continue;
    var cur = state.userPinnedSources[k];
    if (!cur) {
      state.userPinnedSources[k] = Object.assign({}, inc);
    } else if (inc.manual && !cur.manual) {
      state.userPinnedSources[k] = Object.assign({}, inc);
    } else if (!inc.manual && cur.manual) {
      continue;
    } else if (Number(inc.pinnedAt || 0) >= Number(cur.pinnedAt || 0)) {
      state.userPinnedSources[k] = Object.assign({}, inc);
    }
  }
}
function getUserPinnedSource(track) {
  if (!track || !state.userPinnedSources) return null;
  var k = getTrackPinKey(track);
  var byKey = k ? state.userPinnedSources[k] : null;
  var byId = track.id ? state.userPinnedSources['id:' + String(track.id)] : null;
  if (byKey && byKey.manual) return byKey;
  if (byId && byId.manual) return byId;
  return byKey || byId || null;
}
function saveUserPinnedSource(track, pinObj, isManual) {
  if (!track || !pinObj || !pinObj.provider) return;
  if (!state.userPinnedSources || typeof state.userPinnedSources !== 'object') {
    state.userPinnedSources = {};
  }
  var k = getTrackPinKey(track);
  var existing = getUserPinnedSource(track);
  // 铁律：自动寻优缓存绝不覆盖用户已经手动锁定的专属音源！
  if (!isManual && existing && existing.manual) {
    return;
  }
  var record = {
    provider: String(pinObj.provider),
    trackId: String(pinObj.trackId || ''),
    tencentMid: String(pinObj.tencentMid || track.tencentMid || ''),
    bvid: String(pinObj.bvid || track.bvid || ''),
    customPluginId: String(pinObj.customPluginId || track.customPluginId || ''),
    sourceLabel: String(pinObj.sourceLabel || track.source || ''),
    qualityTag: String(pinObj.qualityTag || track.qualityTag || ''),
    br: Number(pinObj.br || track.actualBr || 0),
    sizeBytes: Number(pinObj.sizeBytes || track.actualSizeBytes || 0),
    manual: !!isManual,
    pinnedAt: Date.now()
  };
  if (k) state.userPinnedSources[k] = record;
  if (track.id) state.userPinnedSources['id:' + String(track.id)] = record;

  // 限制字典体积在 600 条内（优先保留 manual: true 条目）
  var allKeys = Object.keys(state.userPinnedSources);
  if (allKeys.length > 600) {
    allKeys.sort(function (a, b) {
      var pa = state.userPinnedSources[a];
      var pb = state.userPinnedSources[b];
      if ((pa && pa.manual) !== (pb && pb.manual)) return pa && pa.manual ? 1 : -1;
      return Number(pa && pa.pinnedAt || 0) - Number(pb && pb.pinnedAt || 0);
    }).slice(0, allKeys.length - 520).forEach(function (oldKey) {
      delete state.userPinnedSources[oldKey];
    });
  }
  try {
    localStorage.setItem('joefree_user_source_pins_v1', JSON.stringify(state.userPinnedSources));
  } catch (_) {}
}
function clearUserPinnedSource(track) {
  if (!track) return;
  var k = getTrackPinKey(track);
  if (state.userPinnedSources) {
    if (k) delete state.userPinnedSources[k];
    if (track.id) delete state.userPinnedSources['id:' + String(track.id)];
  }
  var clearOne = function clearOne(t) {
    if (!t) return;
    if (t === track || t.id === track.id || k && getTrackPinKey(t) === k) {
      t.manualPinned = false;
      t.pinnedProvider = '';
      t.pinnedTrackId = '';
      t.audioUrl = '';
      t._resolvedByProvider = '';
    }
  };
  clearOne(track);
  [state.queue, state.likedTracks, state.recentTracks, state.discoverList, state.searchResults].forEach(function (arr) {
    if (Array.isArray(arr)) arr.forEach(clearOne);
  });
  (state.importedPlaylists || []).forEach(function (pl) {
    if (pl && Array.isArray(pl.tracks)) pl.tracks.forEach(clearOne);
  });
  (state.customPlaylists || []).forEach(function (pl) {
    if (pl && Array.isArray(pl.tracks)) pl.tracks.forEach(clearOne);
  });
  persistUserVault();
}
function applyUserPinToTrack(track) {
  if (!track || track.isLocal) return null;
  var pin = getUserPinnedSource(track);
  if (!pin || !pin.provider) return null;
  // 手动锁定的音源拥有绝对最高优先级；若是自动缓存且曲目本身已切过其他源，则仅在曲目未手锁时补齐
  if (!pin.manual && track.manualPinned) return null;
  var prevProv = track._resolvedByProvider || track.provider || '';
  if (pin.manual && track.audioUrl && prevProv && prevProv !== pin.provider) {
    track.audioUrl = '';
  }
  track.pinnedProvider = pin.provider;
  track.pinnedTrackId = pin.trackId || track.pinnedTrackId || '';
  track.provider = pin.provider;
  if (pin.trackId) track.providerTrackId = pin.trackId;
  if (pin.provider === 'netease' && pin.trackId) track.neteaseId = pin.trackId;
  if (pin.provider === 'joox' && pin.trackId) track.jooxId = pin.trackId;
  if (pin.provider === 'tencent') {
    if (pin.tencentMid) track.tencentMid = pin.tencentMid;
    if (pin.trackId) track.tencentId = pin.trackId;
  }
  if (pin.provider === 'bilibili' && (pin.bvid || /^BV/i.test(pin.trackId || ''))) {
    track.bvid = pin.bvid || pin.trackId;
  }
  if (pin.provider === 'custom-plugin' && pin.customPluginId) {
    track.customPluginId = pin.customPluginId;
  }
  if (pin.sourceLabel) track.source = pin.sourceLabel;
  if (pin.qualityTag) track.qualityTag = pin.qualityTag;
  track.manualPinned = !!pin.manual;
  return pin;
}

/* 曲目原唱指纹锁定：成功解析或手动切源后，按 ID + 规范化歌名歌手同步回写进全局字典、收藏库、最近播放与全部歌单，永不回默认！ */
function pinResolvedSourceToTrack(track, prov, provId, br, sizeBytes, isManual) {
  if (!track || !prov) return;
  var existingPin = getUserPinnedSource(track);
  var manualFlag = !!(isManual || track.manualPinned || existingPin && existingPin.manual && existingPin.provider === prov);
  var safeId = String(provId || track.providerTrackId || track.bvid || track.tencentMid || track.id || '');
  track.pinnedProvider = prov;
  track.pinnedTrackId = safeId;
  track.provider = prov;
  if (safeId) track.providerTrackId = safeId;
  track._resolvedByProvider = prov;
  track.manualPinned = manualFlag;
  if (prov === 'netease' && safeId) track.neteaseId = safeId;
  if (prov === 'joox' && safeId) track.jooxId = safeId;
  if (prov === 'tencent' && safeId) {
    track.tencentId = safeId;
    if (/^[0-9A-Za-z]{12,18}$/.test(safeId) && !track.tencentMid) track.tencentMid = safeId;
  }
  if (prov === 'bilibili' && /^BV/i.test(safeId)) track.bvid = safeId;
  if (Number(br || 0) > 0) track.actualBr = Number(br);
  if (Number(sizeBytes || 0) > 0) track.actualSizeBytes = Number(sizeBytes);
  if (Number(br || 0) > 0 || Number(sizeBytes || 0) > 0) {
    track.qualityTag = formatQualityBadge(br, sizeBytes, '');
  }
  saveUserPinnedSource(track, {
    provider: prov,
    trackId: safeId,
    tencentMid: track.tencentMid || '',
    bvid: track.bvid || '',
    customPluginId: track.customPluginId || '',
    sourceLabel: track.source || '',
    qualityTag: track.qualityTag || '',
    br: br || track.actualBr || 0,
    sizeBytes: sizeBytes || track.actualSizeBytes || 0
  }, manualFlag);
  var pinKey = getTrackPinKey(track);
  var patchList = function patchList(arr) {
    if (!Array.isArray(arr)) return false;
    var changed = false;
    arr.forEach(function (t) {
      if (!t || t === track) return;
      var sameSong = t.id === track.id || pinKey && getTrackPinKey(t) === pinKey;
      if (!sameSong) return;
      var oldProv = t.pinnedProvider || t.provider || '';
      t.pinnedProvider = prov;
      t.pinnedTrackId = safeId;
      t.provider = prov;
      if (safeId) t.providerTrackId = safeId;
      t.manualPinned = manualFlag;
      if (oldProv && oldProv !== prov) t.audioUrl = '';
      if (prov === 'netease' && safeId) t.neteaseId = safeId;
      if (prov === 'joox' && safeId) t.jooxId = safeId;
      if (prov === 'tencent') {
        if (safeId) t.tencentId = safeId;
        if (track.tencentMid) t.tencentMid = track.tencentMid;
      }
      if (prov === 'bilibili' && track.bvid) t.bvid = track.bvid;
      if (prov === 'custom-plugin' && track.customPluginId) t.customPluginId = track.customPluginId;
      if (track.qualityTag) t.qualityTag = track.qualityTag;
      if (track.source) t.source = track.source;
      changed = true;
    });
    return changed;
  };
  var touched = false;
  if (patchList(state.likedTracks)) touched = true;
  if (patchList(state.recentTracks)) touched = true;
  if (patchList(state.queue)) touched = true;
  patchList(state.discoverList);
  patchList(state.searchResults);
  if (state.activePlaylistDetail && Array.isArray(state.activePlaylistDetail.tracks)) {
    patchList(state.activePlaylistDetail.tracks);
  }
  (state.importedPlaylists || []).forEach(function (pl) {
    if (patchList(pl && pl.tracks)) touched = true;
  });
  (state.customPlaylists || []).forEach(function (pl) {
    if (patchList(pl && pl.tracks)) touched = true;
  });
  if (touched || manualFlag) persistUserVault();
}
function resolveGdTrackPic(_x23, _x24) {
  return _resolveGdTrackPic.apply(this, arguments);
}
function _resolveGdTrackPic() {
  _resolveGdTrackPic = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee55(source, picId) {
    var cacheKey, cached, data, cover;
    return _regenerator().w(function (_context55) {
      while (1) switch (_context55.n) {
        case 0:
          if (!(!source || !picId)) {
            _context55.n = 1;
            break;
          }
          return _context55.a(2, '');
        case 1:
          if (!(String(picId).startsWith('http') || String(picId).startsWith('//'))) {
            _context55.n = 2;
            break;
          }
          return _context55.a(2, normalizeHttpCover(picId));
        case 2:
          cacheKey = source + ':' + picId;
          cached = sourceCache.pic.get(cacheKey);
          if (!cached) {
            _context55.n = 3;
            break;
          }
          return _context55.a(2, cached);
        case 3:
          _context55.n = 4;
          return gdApiRequest({
            types: 'pic',
            source: source,
            id: String(picId),
            size: '500'
          });
        case 4:
          data = _context55.v;
          if (!(data && data.url)) {
            _context55.n = 5;
            break;
          }
          cover = normalizeHttpCover(data.url);
          sourceCache.pic.set(cacheKey, cover);
          return _context55.a(2, cover);
        case 5:
          return _context55.a(2, '');
      }
    }, _callee55);
  }));
  return _resolveGdTrackPic.apply(this, arguments);
}
var LYRIC_LANG_META = {
  'zh-CN': {
    short: '中',
    name: '简体中文',
    youdaoTo: 'ZH_CN'
  },
  en: {
    short: 'EN',
    name: 'English',
    youdaoTo: 'EN'
  },
  ja: {
    short: '日',
    name: '日本語',
    youdaoTo: 'JA'
  },
  ko: {
    short: '韩',
    name: '한국어',
    youdaoTo: 'KR'
  },
  fr: {
    short: '法',
    name: 'Français',
    youdaoTo: 'FR'
  },
  es: {
    short: '西',
    name: 'Español',
    youdaoTo: 'SP'
  },
  roma: {
    short: '音',
    name: '音译/罗马音',
    youdaoTo: ''
  }
};
var LYRIC_TRANS_CACHE_KEY = 'joefree_lyric_trans_cache_v1';
var lyricTransDiskCache = null;
function loadLyricTransCache() {
  if (lyricTransDiskCache) return lyricTransDiskCache;
  try {
    var raw = localStorage.getItem(LYRIC_TRANS_CACHE_KEY);
    lyricTransDiskCache = raw ? JSON.parse(raw) || {} : {};
  } catch (_) {
    lyricTransDiskCache = {};
  }
  return lyricTransDiskCache;
}
function saveLyricTransCache(cacheKey, lines) {
  if (!cacheKey || !Array.isArray(lines) || !lines.length) return;
  var map = loadLyricTransCache();
  var keys = Object.keys(map);
  if (keys.length > 55) {
    delete map[keys[0]];
  }
  map[cacheKey] = lines;
  try {
    localStorage.setItem(LYRIC_TRANS_CACHE_KEY, JSON.stringify(map));
  } catch (_) {}
}
function attachSyncedSubLyrics(baseLyrics, subLrcStr, fieldName) {
  if (!Array.isArray(baseLyrics) || !baseLyrics.length || !subLrcStr) return false;
  var subParsed = parseLrcText(subLrcStr);
  if (!subParsed.length) return false;
  var matched = 0;
  for (var i = 0; i < baseLyrics.length; i++) {
    var t = Number(baseLyrics[i].time || 0);
    var best = null;
    var bestDiff = 0.85;
    for (var j = 0; j < subParsed.length; j++) {
      var diff = Math.abs(Number(subParsed[j].time || 0) - t);
      if (diff <= bestDiff) {
        bestDiff = diff;
        best = subParsed[j];
      }
    }
    if (best && best.text) {
      baseLyrics[i][fieldName] = best.text;
      matched++;
    }
  }
  return matched >= 2;
}
var LYRIC_META_LINE_RE = /^\s*(作词|作曲|编曲|词|曲|制作人|混音|母带|录音|出品|发行|监制|统筹|策划|吉他|钢琴|贝斯|鼓|弦乐|和声|演唱|原唱|翻唱|op|sp|lyricist|composer|arranged|producer|mixed|mastered)\s*[:：]/i;
function isLyricMetaCreditLine(text) {
  var s = String(text || '').trim();
  if (!s) return true;
  if (LYRIC_META_LINE_RE.test(s)) return true;
  if (!/[A-Za-z\u00c0-\u024f\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/.test(s)) return true;
  return false;
}
function detectLineLangCode(text) {
  var s = String(text || '').trim();
  if (!s || isLyricMetaCreditLine(s)) return 'meta';
  var kana = (s.match(/[\u3040-\u30ff]/g) || []).length;
  var hangul = (s.match(/[\uac00-\ud7af]/g) || []).length;
  var hanzi = (s.match(/[\u4e00-\u9fa5]/g) || []).length;
  var latin = (s.match(/[A-Za-z]/g) || []).length;
  if (kana >= 1) return 'ja';
  if (hangul >= 2) return 'ko';
  if (hanzi >= 2 && hanzi >= latin * 0.5) return 'zh-CN';
  if (latin >= 3) return 'en';
  if (hanzi >= 1) return 'zh-CN';
  return 'other';
}
function detectSongDominantLang(lines) {
  var counts = {
    'zh-CN': 0,
    en: 0,
    ja: 0,
    ko: 0
  };
  (lines || []).forEach(function (line) {
    var code = detectLineLangCode(line);
    if (counts[code] !== undefined) counts[code]++;
  });
  var best = 'en';
  var maxV = 0;
  Object.keys(counts).forEach(function (k) {
    if (counts[k] > maxV) {
      maxV = counts[k];
      best = k;
    }
  });
  return maxV > 0 ? best : 'en';
}
function detectLyricSourceLang(lines) {
  var dom = detectSongDominantLang(lines);
  if (dom === 'ja') return 'JA';
  if (dom === 'ko') return 'KR';
  if (dom === 'zh-CN') return 'ZH_CN';
  return 'EN';
}
function getActiveLyricTranslationArray(track) {
  if (!track || !state.lyricTransEnabled || !Array.isArray(track.lyrics) || !track.lyrics.length) return null;
  var lang = state.lyricTransLang || 'zh-CN';
  if (track.translations && Array.isArray(track.translations[lang]) && track.translations[lang].length) {
    return track.translations[lang];
  }
  if (lang === 'zh-CN' && track.hasOfficialTlyric) {
    return track.lyrics.map(function (l) {
      return detectLineLangCode(l.text) === 'zh-CN' ? '' : l.tlyric || '';
    });
  }
  if (lang === 'roma' && track.hasOfficialRoma) {
    return track.lyrics.map(function (l) {
      return l.roma || '';
    });
  }
  return null;
}
function translateLinesViaYoudao(_x25, _x26, _x27) {
  return _translateLinesViaYoudao.apply(this, arguments);
}
function _translateLinesViaYoudao() {
  _translateLinesViaYoudao = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee56(lines, targetLang, hintSrcCode) {
    var meta, srcLang, typeParam, joined, body, html, r, resp, ul, liMatches, liRe, lm, clean, merged, _t47;
    return _regenerator().w(function (_context56) {
      while (1) switch (_context56.p = _context56.n) {
        case 0:
          meta = LYRIC_LANG_META[targetLang];
          if (!(!meta || !meta.youdaoTo)) {
            _context56.n = 1;
            break;
          }
          return _context56.a(2, null);
        case 1:
          srcLang = hintSrcCode || detectLyricSourceLang(lines);
          if (!(srcLang === meta.youdaoTo)) {
            _context56.n = 2;
            break;
          }
          return _context56.a(2, null);
        case 2:
          typeParam = 'AUTO';
          if (!(srcLang === 'ZH_CN' && meta.youdaoTo !== 'ZH_CN')) {
            _context56.n = 3;
            break;
          }
          typeParam = 'ZH_CN2' + meta.youdaoTo;
          _context56.n = 5;
          break;
        case 3:
          if (!(meta.youdaoTo === 'ZH_CN' && srcLang !== 'ZH_CN')) {
            _context56.n = 4;
            break;
          }
          typeParam = srcLang + '2ZH_CN';
          _context56.n = 5;
          break;
        case 4:
          return _context56.a(2, null);
        case 5:
          joined = lines.join('\n');
          body = 'inputtext=' + encodeURIComponent(joined) + '&type=' + encodeURIComponent(typeParam);
          html = '';
          if (!nativeBridge.isNativeAndroid()) {
            _context56.n = 7;
            break;
          }
          _context56.n = 6;
          return nativeBridge.httpRequest({
            url: 'https://m.youdao.com/translate',
            method: 'POST',
            body: body,
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'User-Agent': 'Mozilla/5.0'
            },
            timeoutMs: 8500
          });
        case 6:
          r = _context56.v;
          if (r && r.ok && r.body) html = r.body;
          _context56.n = 12;
          break;
        case 7:
          _context56.p = 7;
          _context56.n = 8;
          return fetch('https://m.youdao.com/translate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: body
          });
        case 8:
          resp = _context56.v;
          if (!resp.ok) {
            _context56.n = 10;
            break;
          }
          _context56.n = 9;
          return resp.text();
        case 9:
          html = _context56.v;
        case 10:
          _context56.n = 12;
          break;
        case 11:
          _context56.p = 11;
          _t47 = _context56.v;
        case 12:
          if (html) {
            _context56.n = 13;
            break;
          }
          return _context56.a(2, null);
        case 13:
          ul = html.match(/id="translateResult"[^>]*>([\s\S]*?)<\/ul>/i);
          if (ul) {
            _context56.n = 14;
            break;
          }
          return _context56.a(2, null);
        case 14:
          liMatches = [];
          liRe = /<li>([\s\S]*?)<\/li>/gi;
          while ((lm = liRe.exec(ul[1])) !== null) {
            clean = lm[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
            if (clean) liMatches.push(clean);
          }
          merged = liMatches.join('\n').split('\n').map(function (s) {
            return s.trim();
          }).filter(Boolean);
          if (!(merged.length >= Math.max(1, Math.floor(lines.length * 0.5)))) {
            _context56.n = 15;
            break;
          }
          return _context56.a(2, lines.map(function (_, idx) {
            return merged[idx] || '';
          }));
        case 15:
          return _context56.a(2, null);
      }
    }, _callee56, null, [[7, 11]]);
  }));
  return _translateLinesViaYoudao.apply(this, arguments);
}
/* 跨源补查网易云官方人工精校双语 tlyric / 罗马音 romalrc（哪怕当前播的是 JOOX/QQ/Deezer/酷狗 也能拿到官方神翻译！） */
function tryHydrateOfficialNeteaseTlyric(_x28) {
  return _tryHydrateOfficialNeteaseTlyric.apply(this, arguments);
}
function _tryHydrateOfficialNeteaseTlyric() {
  _tryHydrateOfficialNeteaseTlyric = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee57(track) {
    var neId, primaryArt, hits, best, r, tStr, romaStr, gotAny, _t48;
    return _regenerator().w(function (_context57) {
      while (1) switch (_context57.p = _context57.n) {
        case 0:
          if (!(!track || track.officialTlyricProbed || track.hasOfficialTlyric)) {
            _context57.n = 1;
            break;
          }
          return _context57.a(2, false);
        case 1:
          track.officialTlyricProbed = true;
          _context57.p = 2;
          neId = track.neteaseId || (track.provider === 'netease' ? track.lyricId || track.providerTrackId : '');
          if (!(!neId || !/^\d+$/.test(String(neId)))) {
            _context57.n = 4;
            break;
          }
          primaryArt = (track.artist || '').split(/[\/,&、]/)[0].trim();
          _context57.n = 3;
          return searchNeteaseDirect((track.title + ' ' + primaryArt).trim(), 4, '');
        case 3:
          hits = _context57.v;
          best = pickBestOriginalMatch(hits.map(function (c) {
            return {
              id: c.neteaseId,
              title: c.title,
              artist: c.artist,
              duration: c.duration
            };
          }), track.title, primaryArt);
          if (best && best.id && scoreOriginalMatchPair(best, track.title, primaryArt) >= 25) {
            neId = String(best.id);
            track.neteaseId = neId;
          }
        case 4:
          if (!(!neId || !/^\d+$/.test(String(neId)))) {
            _context57.n = 5;
            break;
          }
          return _context57.a(2, false);
        case 5:
          _context57.n = 6;
          return smartFetchJson('https://music.163.com/api/song/lyric?id=' + encodeURIComponent(String(neId)) + '&lv=1&tv=1&rv=1', 6000, {
            Referer: 'https://music.163.com/'
          });
        case 6:
          r = _context57.v;
          if (!(!r.ok || !r.data)) {
            _context57.n = 7;
            break;
          }
          return _context57.a(2, false);
        case 7:
          tStr = r.data.tlyric && r.data.tlyric.lyric ? r.data.tlyric.lyric : '';
          romaStr = r.data.romalrc && r.data.romalrc.lyric ? r.data.romalrc.lyric : '';
          gotAny = false;
          if (tStr && attachSyncedSubLyrics(track.lyrics, tStr, 'tlyric')) {
            track.hasOfficialTlyric = true;
            gotAny = true;
          }
          if (romaStr && attachSyncedSubLyrics(track.lyrics, romaStr, 'roma')) {
            track.hasOfficialRoma = true;
            gotAny = true;
          }
          return _context57.a(2, gotAny);
        case 8:
          _context57.p = 8;
          _t48 = _context57.v;
          return _context57.a(2, false);
      }
    }, _callee57, null, [[2, 8]]);
  }));
  return _tryHydrateOfficialNeteaseTlyric.apply(this, arguments);
}
function translateLinesViaGoogleGtx(_x29, _x30) {
  return _translateLinesViaGoogleGtx.apply(this, arguments);
}
function _translateLinesViaGoogleGtx() {
  _translateLinesViaGoogleGtx = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee58(lines, targetLang) {
    var tl, q, url, r, full, split, url2, r2, split2;
    return _regenerator().w(function (_context58) {
      while (1) switch (_context58.n) {
        case 0:
          tl = targetLang === 'roma' ? 'en' : targetLang;
          q = lines.join('\n');
          url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(q);
          _context58.n = 1;
          return smartFetchJson(url, 7500);
        case 1:
          r = _context58.v;
          if (!(r.ok && Array.isArray(r.data) && Array.isArray(r.data[0]))) {
            _context58.n = 2;
            break;
          }
          full = r.data[0].map(function (seg) {
            return Array.isArray(seg) && seg[0] ? String(seg[0]) : '';
          }).join('');
          split = full.split('\n').map(function (s) {
            return s.trim();
          }).filter(Boolean);
          if (!(split.length >= Math.max(1, Math.floor(lines.length * 0.5)))) {
            _context58.n = 2;
            break;
          }
          return _context58.a(2, lines.map(function (_, idx) {
            return split[idx] || '';
          }));
        case 2:
          url2 = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=' + encodeURIComponent(tl) + '&q=' + encodeURIComponent(q);
          _context58.n = 3;
          return smartFetchJson(url2, 7000);
        case 3:
          r2 = _context58.v;
          if (!(r2.ok && Array.isArray(r2.data) && Array.isArray(r2.data[0]) && typeof r2.data[0][0] === 'string')) {
            _context58.n = 4;
            break;
          }
          split2 = r2.data[0][0].split('\n').map(function (s) {
            return s.trim();
          }).filter(Boolean);
          if (!split2.length) {
            _context58.n = 4;
            break;
          }
          return _context58.a(2, lines.map(function (_, idx) {
            return split2[idx] || '';
          }));
        case 4:
          return _context58.a(2, null);
      }
    }, _callee58);
  }));
  return _translateLinesViaGoogleGtx.apply(this, arguments);
}
function ensureTrackLyricTranslation(_x31) {
  return _ensureTrackLyricTranslation.apply(this, arguments);
}
function _ensureTrackLyricTranslation() {
  _ensureTrackLyricTranslation = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee59(track) {
    var lang, rawTexts, translatableGlobalIdx, cacheKey, disk, out, songSrcCode, anyTranslated, batches, curBatchIdx, curChars, k, gIdx, txt, _loop3, b;
    return _regenerator().w(function (_context60) {
      while (1) switch (_context60.p = _context60.n) {
        case 0:
          if (!(!track || !state.lyricTransEnabled || !Array.isArray(track.lyrics) || !track.lyrics.length)) {
            _context60.n = 1;
            break;
          }
          return _context60.a(2);
        case 1:
          lang = state.lyricTransLang || 'zh-CN';
          track.translations = track.translations || {};
          rawTexts = track.lyrics.map(function (l) {
            return String(l.text || '').trim();
          }); // 智能同语种跳过规则：若用户选了翻译成中文且当前整首就是中文歌，自动静默不翻译（只翻译目标语种之外的歌词！）
          translatableGlobalIdx = [];
          rawTexts.forEach(function (txt, idx) {
            var lineLang = detectLineLangCode(txt);
            if (lineLang === 'meta' || lineLang === 'other') return;
            if (lang !== 'roma' && lineLang === lang) return;
            translatableGlobalIdx.push(idx);
          });
          if (!(lang !== 'roma' && translatableGlobalIdx.length === 0)) {
            _context60.n = 2;
            break;
          }
          // 整首歌本身就是用户所选目标语言：静默保持纯净原词，绝不报错、绝不重复翻译
          track.translations[lang] = new Array(rawTexts.length).fill('');
          if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            renderLyricsStage();
          }
          return _context60.a(2);
        case 2:
          if (!((lang === 'zh-CN' || lang === 'roma') && !track.hasOfficialTlyric && !track.officialTlyricProbed)) {
            _context60.n = 3;
            break;
          }
          _context60.n = 3;
          return tryHydrateOfficialNeteaseTlyric(track);
        case 3:
          if (!(lang === 'zh-CN' && track.hasOfficialTlyric)) {
            _context60.n = 4;
            break;
          }
          track.translations['zh-CN'] = track.lyrics.map(function (l) {
            return detectLineLangCode(l.text) === 'zh-CN' ? '' : l.tlyric || '';
          });
          if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            renderLyricsStage();
          }
          return _context60.a(2);
        case 4:
          if (!(lang === 'roma')) {
            _context60.n = 5;
            break;
          }
          if (track.hasOfficialRoma) {
            track.translations.roma = track.lyrics.map(function (l) {
              return l.roma || '';
            });
            if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
              renderLyricsStage();
            }
          } else {
            showMiniNotice('该歌曲暂无官方音译/罗马音，可切换为中文或英文翻译');
          }
          return _context60.a(2);
        case 5:
          if (!(Array.isArray(track.translations[lang]) && track.translations[lang].length === track.lyrics.length)) {
            _context60.n = 6;
            break;
          }
          renderLyricsStage();
          return _context60.a(2);
        case 6:
          cacheKey = normalizeMusicText((track.title || '') + '|' + (track.artist || '')) + '::v2::' + lang;
          disk = loadLyricTransCache();
          if (!(Array.isArray(disk[cacheKey]) && disk[cacheKey].length === track.lyrics.length)) {
            _context60.n = 7;
            break;
          }
          track.translations[lang] = disk[cacheKey];
          renderLyricsStage();
          return _context60.a(2);
        case 7:
          // 3. 小分片精准翻译（每批 6 行 / ≤240 字符，实测有道英/日→中 6/6 100% 精准对齐，零长文本截断！）
          state.lyricTranslating = true;
          updateLyricTranslationUI();
          _context60.p = 8;
          out = new Array(rawTexts.length).fill('');
          songSrcCode = detectLyricSourceLang(translatableGlobalIdx.map(function (idx) {
            return rawTexts[idx];
          }));
          anyTranslated = false;
          batches = [];
          curBatchIdx = [];
          curChars = 0;
          for (k = 0; k < translatableGlobalIdx.length; k++) {
            gIdx = translatableGlobalIdx[k];
            txt = rawTexts[gIdx];
            if (curBatchIdx.length >= 6 || curChars + txt.length > 230 && curBatchIdx.length > 0) {
              batches.push(curBatchIdx);
              curBatchIdx = [];
              curChars = 0;
            }
            curBatchIdx.push(gIdx);
            curChars += txt.length + 1;
          }
          if (curBatchIdx.length) batches.push(curBatchIdx);
          _loop3 = /*#__PURE__*/_regenerator().m(function _loop3() {
            var idxBatch, txtBatch, batchSrc, res;
            return _regenerator().w(function (_context59) {
              while (1) switch (_context59.n) {
                case 0:
                  idxBatch = batches[b];
                  txtBatch = idxBatch.map(function (i) {
                    return rawTexts[i];
                  });
                  batchSrc = detectLyricSourceLang(txtBatch) || songSrcCode;
                  _context59.n = 1;
                  return translateLinesViaYoudao(txtBatch, lang, batchSrc);
                case 1:
                  res = _context59.v;
                  if (res) {
                    _context59.n = 3;
                    break;
                  }
                  _context59.n = 2;
                  return translateLinesViaGoogleGtx(txtBatch, lang);
                case 2:
                  res = _context59.v;
                case 3:
                  if (Array.isArray(res)) {
                    idxBatch.forEach(function (gIdx, pos) {
                      var translated = String(res[pos] || '').trim();
                      if (translated && translated.toLowerCase() !== rawTexts[gIdx].toLowerCase()) {
                        out[gIdx] = translated;
                        anyTranslated = true;
                      }
                    });
                    // 边翻边渐进展示，首屏歌词 1 秒内立刻出译文，不等整首翻完！
                    if (b === 0 && anyTranslated && state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
                      track.translations[lang] = out.slice();
                      renderLyricsStage();
                    }
                  }
                case 4:
                  return _context59.a(2);
              }
            }, _loop3);
          });
          b = 0;
        case 9:
          if (!(b < batches.length)) {
            _context60.n = 11;
            break;
          }
          return _context60.d(_regeneratorValues(_loop3()), 10);
        case 10:
          b++;
          _context60.n = 9;
          break;
        case 11:
          if (anyTranslated) {
            track.translations[lang] = out;
            saveLyricTransCache(cacheKey, out);
            if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
              renderLyricsStage();
            }
          } else if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            showMiniNotice('当前网络翻译波动，请稍后点「译」重试');
          }
        case 12:
          _context60.p = 12;
          state.lyricTranslating = false;
          updateLyricTranslationUI();
          return _context60.f(12);
        case 13:
          return _context60.a(2);
      }
    }, _callee59, null, [[8,, 12, 13]]);
  }));
  return _ensureTrackLyricTranslation.apply(this, arguments);
}
function updateLyricTranslationUI() {
  var btn = document.getElementById('lyricTranslateBtn');
  var langLabel = document.getElementById('lyricLangLabel');
  var transCheck = document.getElementById('lyricTransCheckSvg');
  var romaCheck = document.getElementById('lyricRomaCheckSvg');
  var meta = LYRIC_LANG_META[state.lyricTransLang] || LYRIC_LANG_META['zh-CN'];
  if (btn) {
    btn.classList.toggle('active', !!state.lyricTransEnabled);
    btn.classList.toggle('loading', !!state.lyricTranslating);
  }
  if (langLabel) {
    langLabel.textContent = meta.short;
  }
  if (transCheck) {
    transCheck.style.opacity = state.lyricTransEnabled && state.lyricTransLang !== 'roma' ? '1' : '0';
  }
  if (romaCheck) {
    romaCheck.style.opacity = state.lyricTransEnabled && state.lyricTransLang === 'roma' ? '1' : '0';
  }
  document.querySelectorAll('.lyric-lang-opt').forEach(function (el) {
    var l = el.getAttribute('data-lang');
    el.classList.toggle('active', l === state.lyricTransLang);
  });
}
function toggleLyricRomaQuick() {
  nativeBridge.haptic('tick');
  if (state.lyricTransEnabled && state.lyricTransLang === 'roma') {
    state.lyricTransEnabled = false;
    try {
      localStorage.setItem('joefree_lyric_trans_on_v1', '0');
    } catch (_) {}
    updateLyricTranslationUI();
    renderLyricsStage();
    closeUtilityPopovers();
    scheduleLyricsImmersiveHide();
    return;
  }
  selectLyricTargetLang('roma');
}
function handleLyricTranslateTap(e) {
  if (e) e.stopPropagation();
  toggleLyricLangPopover(e);
}
function toggleLyricTranslation() {
  nativeBridge.haptic('tick');
  wakeLyricsControls();
  if (state.lyricTransEnabled && state.lyricTransLang === 'roma') {
    state.lyricTransLang = 'zh-CN';
    try {
      localStorage.setItem('joefree_lyric_trans_lang_v1', 'zh-CN');
    } catch (_) {}
  } else {
    state.lyricTransEnabled = !state.lyricTransEnabled;
    if (state.lyricTransEnabled && state.lyricTransLang === 'roma') {
      state.lyricTransLang = 'zh-CN';
      try {
        localStorage.setItem('joefree_lyric_trans_lang_v1', 'zh-CN');
      } catch (_) {}
    }
  }
  try {
    localStorage.setItem('joefree_lyric_trans_on_v1', state.lyricTransEnabled ? '1' : '0');
  } catch (_) {}
  updateLyricTranslationUI();
  var track = state.queue[state.currentIndex];
  if (state.lyricTransEnabled && track) {
    ensureTrackLyricTranslation(track);
  }
  renderLyricsStage();
}
function toggleLyricLangPopover(e) {
  if (e) e.stopPropagation();
  nativeBridge.haptic('tick');
  wakeLyricsControls();
  var pop = document.getElementById('lyricLangPopover');
  if (!pop) return;
  var willOpen = !pop.classList.contains('open');
  closeUtilityPopovers();
  if (willOpen) {
    pop.classList.add('open');
    updateLyricTranslationUI();
    clearLyricsImmersiveTimer();
  } else {
    scheduleLyricsImmersiveHide();
  }
}
function selectLyricTargetLang(lang) {
  if (!LYRIC_LANG_META[lang]) return;
  nativeBridge.haptic('tick');
  state.lyricTransLang = lang;
  state.lyricTransEnabled = true;
  try {
    localStorage.setItem('joefree_lyric_trans_lang_v1', lang);
    localStorage.setItem('joefree_lyric_trans_on_v1', '1');
  } catch (_) {}
  closeUtilityPopovers();
  updateLyricTranslationUI();
  wakeLyricsControls();
  var track = state.queue[state.currentIndex];
  if (track) ensureTrackLyricTranslation(track);
  renderLyricsStage();
}
function fetchRealLyricsIfNeeded(_x32) {
  return _fetchRealLyricsIfNeeded.apply(this, arguments);
}
function _fetchRealLyricsIfNeeded() {
  _fetchRealLyricsIfNeeded = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee60(track) {
    var applyParsedLyrics, neId, r, tStr, romaStr, qqLrcUrl, _r, _r2, lrcData, q, _r3, arr, best, plainLines, dur, _t49, _t50, _t51, _t52;
    return _regenerator().w(function (_context61) {
      while (1) switch (_context61.p = _context61.n) {
        case 0:
          if (!(!track || track.lyricsFetched)) {
            _context61.n = 1;
            break;
          }
          return _context61.a(2);
        case 1:
          track.lyricsFetched = true;
          if (!isInstrumentalTrack(track)) {
            _context61.n = 2;
            break;
          }
          track.lyrics = [];
          track.isInstrumental = true;
          if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            renderLyricsStage();
          }
          return _context61.a(2);
        case 2:
          applyParsedLyrics = function applyParsedLyrics(lrcStr, tlyricStr, romaStr) {
            var parsed = parseLrcText(lrcStr);
            if (parsed.length >= 3) {
              if (tlyricStr && attachSyncedSubLyrics(parsed, tlyricStr, 'tlyric')) {
                track.hasOfficialTlyric = true;
              }
              if (romaStr && attachSyncedSubLyrics(parsed, romaStr, 'roma')) {
                track.hasOfficialRoma = true;
              }
              track.lyrics = parsed;
              if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
                renderLyricsStage();
                if (state.lyricTransEnabled) ensureTrackLyricTranslation(track);
              }
              return true;
            }
            return false;
          }; // 0. 最高优先：网易云官方直连歌词接口（同步返回原词 + 官方人工中文翻译 tlyric + 日韩官方罗马音 romalrc）
          _context61.p = 3;
          neId = track.neteaseId || (track.provider === 'netease' ? track.lyricId || track.providerTrackId : '');
          if (!(neId && /^\d+$/.test(String(neId)))) {
            _context61.n = 5;
            break;
          }
          _context61.n = 4;
          return smartFetchJson('https://music.163.com/api/song/lyric?id=' + encodeURIComponent(String(neId)) + '&lv=1&tv=1&rv=1', 6000, {
            Referer: 'https://music.163.com/'
          });
        case 4:
          r = _context61.v;
          if (!(r.ok && r.data && r.data.lrc && r.data.lrc.lyric)) {
            _context61.n = 5;
            break;
          }
          tStr = r.data.tlyric && r.data.tlyric.lyric ? r.data.tlyric.lyric : '';
          romaStr = r.data.romalrc && r.data.romalrc.lyric ? r.data.romalrc.lyric : '';
          if (!applyParsedLyrics(r.data.lrc.lyric, tStr, romaStr)) {
            _context61.n = 5;
            break;
          }
          return _context61.a(2);
        case 5:
          _context61.n = 7;
          break;
        case 6:
          _context61.p = 6;
          _t49 = _context61.v;
        case 7:
          _context61.p = 7;
          if (!track.tencentMid) {
            _context61.n = 9;
            break;
          }
          qqLrcUrl = 'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=' + encodeURIComponent(track.tencentMid) + '&format=json&nobase64=1&g_tk=5381';
          _context61.n = 8;
          return smartFetchJson(qqLrcUrl, 5500, {
            Referer: 'https://y.qq.com/'
          });
        case 8:
          _r = _context61.v;
          if (!(_r.ok && _r.data && _r.data.lyric && applyParsedLyrics(_r.data.lyric, _r.data.trans || '', ''))) {
            _context61.n = 9;
            break;
          }
          return _context61.a(2);
        case 9:
          if (!track.tencentId) {
            _context61.n = 11;
            break;
          }
          _context61.n = 10;
          return smartFetchJson(VKEYS_BASE + '/tencent/lyric?id=' + encodeURIComponent(track.tencentId), 5500);
        case 10:
          _r2 = _context61.v;
          if (!(_r2.ok && _r2.data && _r2.data.data && _r2.data.data.lrc && applyParsedLyrics(_r2.data.data.lrc, _r2.data.data.trans || '', _r2.data.data.roma || ''))) {
            _context61.n = 11;
            break;
          }
          return _context61.a(2);
        case 11:
          _context61.n = 13;
          break;
        case 12:
          _context61.p = 12;
          _t50 = _context61.v;
        case 13:
          _context61.p = 13;
          if (!((track.provider === 'netease' || track.provider === 'joox') && (track.lyricId || track.providerTrackId))) {
            _context61.n = 15;
            break;
          }
          _context61.n = 14;
          return gdApiRequest({
            types: 'lyric',
            source: track.provider,
            id: String(track.lyricId || track.providerTrackId)
          });
        case 14:
          lrcData = _context61.v;
          if (!(lrcData && lrcData.lyric && applyParsedLyrics(lrcData.lyric, lrcData.tlyric || '', ''))) {
            _context61.n = 15;
            break;
          }
          return _context61.a(2);
        case 15:
          _context61.n = 17;
          break;
        case 16:
          _context61.p = 16;
          _t51 = _context61.v;
        case 17:
          _context61.p = 17;
          q = encodeURIComponent((track.title + ' ' + track.artist.split('/')[0]).trim());
          _context61.n = 18;
          return smartFetchJson('https://lrclib.net/api/search?q=' + q, 4500);
        case 18:
          _r3 = _context61.v;
          arr = _r3.ok ? _r3.data : null;
          if (!(Array.isArray(arr) && arr.length > 0)) {
            _context61.n = 22;
            break;
          }
          best = arr.find(function (item) {
            return item.syncedLyrics;
          }) || arr[0];
          if (!best.instrumental) {
            _context61.n = 19;
            break;
          }
          track.lyrics = [];
          track.isInstrumental = true;
          _context61.n = 21;
          break;
        case 19:
          if (!(best.syncedLyrics && applyParsedLyrics(best.syncedLyrics, '', ''))) {
            _context61.n = 20;
            break;
          }
          return _context61.a(2);
        case 20:
          if (best.plainLyrics) {
            plainLines = best.plainLyrics.split('\n').map(function (s) {
              return s.trim();
            }).filter(Boolean).slice(0, 36);
            if (plainLines.length) {
              dur = track.duration || 210;
              track.lyrics = plainLines.map(function (line, idx) {
                return {
                  time: idx / plainLines.length * dur,
                  text: line
                };
              });
            }
          }
        case 21:
          if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            renderLyricsStage();
            if (state.lyricTransEnabled) ensureTrackLyricTranslation(track);
          }
        case 22:
          _context61.n = 24;
          break;
        case 23:
          _context61.p = 23;
          _t52 = _context61.v;
        case 24:
          return _context61.a(2);
      }
    }, _callee60, null, [[17, 23], [13, 16], [7, 12], [3, 6]]);
  }));
  return _fetchRealLyricsIfNeeded.apply(this, arguments);
}
/* 真实 B 站指纹 Cookie（桌面 Chrome UA + buvid3/buvid4 缓存 + 多镜像预检 + HTML5 渐进 MP4 兜底，彻底消灭 B 站无限转圈加载！） */
var BILI_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
var biliCookieCache = '';
var biliCookieFetchTs = 0;
function extractBvidFromTrack(track) {
  if (!track) return '';
  var candidates = [track.bvid, track.customRawItem && track.customRawItem.bvid, track.providerTrackId, track.id, track.artist, track.customRawItem && track.customRawItem.id];
  for (var i = 0; i < candidates.length; i++) {
    var raw = String(candidates[i] || '');
    var m = raw.match(/BV[0-9A-Za-z]{10}/);
    if (m) return m[0];
  }
  return '';
}
function getBilibiliHeaders() {
  return _getBilibiliHeaders.apply(this, arguments);
}
function _getBilibiliHeaders() {
  _getBilibiliHeaders = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee61() {
    var spi, b3, b4, cookie, _t53;
    return _regenerator().w(function (_context62) {
      while (1) switch (_context62.p = _context62.n) {
        case 0:
          if (!(!biliCookieCache || Date.now() - biliCookieFetchTs > 45 * 60 * 1000)) {
            _context62.n = 4;
            break;
          }
          _context62.p = 1;
          _context62.n = 2;
          return smartFetchJson('https://api.bilibili.com/x/frontend/finger/spi', 4500, {
            'User-Agent': BILI_UA,
            Referer: 'https://www.bilibili.com/'
          });
        case 2:
          spi = _context62.v;
          b3 = spi.ok && spi.data && spi.data.data && spi.data.data.b_3 ? spi.data.data.b_3 : '';
          b4 = spi.ok && spi.data && spi.data.data && spi.data.data.b_4 ? spi.data.data.b_4 : '';
          if (b3) {
            biliCookieCache = 'buvid3=' + b3 + (b4 ? '; buvid4=' + b4 : '');
            biliCookieFetchTs = Date.now();
          }
          _context62.n = 4;
          break;
        case 3:
          _context62.p = 3;
          _t53 = _context62.v;
        case 4:
          cookie = biliCookieCache || 'buvid3=JOEFREE-' + Date.now() + 'infoc';
          return _context62.a(2, {
            'User-Agent': BILI_UA,
            Referer: 'https://www.bilibili.com/',
            Cookie: cookie
          });
      }
    }, _callee61, null, [[1, 3]]);
  }));
  return _getBilibiliHeaders.apply(this, arguments);
}
function probeBiliStreamReachable(_x33) {
  return _probeBiliStreamReachable.apply(this, arguments);
}
function _probeBiliStreamReachable() {
  _probeBiliStreamReachable = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee62(streamUrl) {
    var res, st, _t54;
    return _regenerator().w(function (_context63) {
      while (1) switch (_context63.p = _context63.n) {
        case 0:
          if (!(!streamUrl || !streamUrl.startsWith('http'))) {
            _context63.n = 1;
            break;
          }
          return _context63.a(2, false);
        case 1:
          if (nativeBridge.isNativeAndroid()) {
            _context63.n = 2;
            break;
          }
          return _context63.a(2, true);
        case 2:
          _context63.p = 2;
          _context63.n = 3;
          return nativeBridge.httpRequest({
            url: streamUrl,
            method: 'GET',
            headers: {
              Referer: 'https://www.bilibili.com/',
              'User-Agent': BILI_UA,
              Range: 'bytes=0-1023'
            },
            timeoutMs: 3600
          });
        case 3:
          res = _context63.v;
          st = Number(res && res.status || 0);
          return _context63.a(2, st === 200 || st === 206);
        case 4:
          _context63.p = 4;
          _t54 = _context63.v;
          return _context63.a(2, false);
      }
    }, _callee62, null, [[2, 4]]);
  }));
  return _probeBiliStreamReachable.apply(this, arguments);
}
function resolveBilibiliAudioByBvid(_x34, _x35) {
  return _resolveBilibiliAudioByBvid.apply(this, arguments);
}
function _resolveBilibiliAudioByBvid() {
  _resolveBilibiliAudioByBvid = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee63(bvid, skipUrls) {
    var deadSet, gd, headers, viewRes, vData, cid, durSec, playRes, audios, aacRank, sorted, mirrorList, i, cand, ok, h5Res, durl, h5Urls, j, u;
    return _regenerator().w(function (_context64) {
      while (1) switch (_context64.n) {
        case 0:
          if (bvid) {
            _context64.n = 1;
            break;
          }
          return _context64.a(2, null);
        case 1:
          deadSet = skipUrls || {};
          if (nativeBridge.isNativeAndroid()) {
            _context64.n = 4;
            break;
          }
          _context64.n = 2;
          return resolveGdTrackUrl('bilibili', bvid);
        case 2:
          gd = _context64.v;
          if (!(gd && gd.url && !deadSet[gd.url])) {
            _context64.n = 3;
            break;
          }
          return _context64.a(2, {
            url: gd.url,
            br: gd.br || 192,
            duration: 0,
            referer: '',
            userAgent: ''
          });
        case 3:
          return _context64.a(2, null);
        case 4:
          _context64.n = 5;
          return getBilibiliHeaders();
        case 5:
          headers = _context64.v;
          _context64.n = 6;
          return smartFetchJson('https://api.bilibili.com/x/web-interface/view?bvid=' + encodeURIComponent(bvid), 6000, headers);
        case 6:
          viewRes = _context64.v;
          vData = viewRes.ok && viewRes.data && viewRes.data.data ? viewRes.data.data : null;
          cid = vData ? vData.cid || (Array.isArray(vData.pages) && vData.pages[0] ? vData.pages[0].cid : 0) : 0;
          durSec = vData && Number(vData.duration || 0) > 20 ? Number(vData.duration) : 0;
          if (cid) {
            _context64.n = 7;
            break;
          }
          return _context64.a(2, null);
        case 7:
          _context64.n = 8;
          return smartFetchJson('https://api.bilibili.com/x/player/playurl?bvid=' + encodeURIComponent(bvid) + '&cid=' + encodeURIComponent(String(cid)) + '&qn=80&fnval=16&fnver=0&fourk=0&try_look=1', 7000, headers);
        case 8:
          playRes = _context64.v;
          audios = playRes.ok && playRes.data && playRes.data.data && playRes.data.data.dash && Array.isArray(playRes.data.data.dash.audio) ? playRes.data.data.dash.audio : [];
          if (!audios.length) {
            _context64.n = 12;
            break;
          }
          aacRank = {
            30280: 100,
            30232: 90,
            30216: 80
          };
          sorted = audios.slice().sort(function (a, b) {
            var ra = aacRank[Number(a && a.id)] || 40;
            var rb = aacRank[Number(b && b.id)] || 40;
            if (rb !== ra) return rb - ra;
            return Number(b && b.bandwidth || 0) - Number(a && a.bandwidth || 0);
          });
          mirrorList = [];
          sorted.forEach(function (a) {
            if (!a) return;
            var kbps = a.bandwidth ? Math.round(Number(a.bandwidth) / 1000) : 192;
            var urls = [];
            if (a.baseUrl) urls.push(a.baseUrl);
            if (a.base_url && !urls.includes(a.base_url)) urls.push(a.base_url);
            var baks = a.backupUrl || a.backup_url || [];
            if (Array.isArray(baks)) baks.forEach(function (u) {
              if (u && !urls.includes(u)) urls.push(u);
            });
            urls.forEach(function (u) {
              if (u && u.startsWith('http') && !deadSet[u]) {
                mirrorList.push({
                  url: u,
                  br: kbps
                });
              }
            });
          });

          // 探活前 5 个可用 CDN 镜像，命中首个返回 200/206 的健康节点立即秒播！
          i = 0;
        case 9:
          if (!(i < Math.min(5, mirrorList.length))) {
            _context64.n = 12;
            break;
          }
          cand = mirrorList[i];
          _context64.n = 10;
          return probeBiliStreamReachable(cand.url);
        case 10:
          ok = _context64.v;
          if (!ok) {
            _context64.n = 11;
            break;
          }
          return _context64.a(2, {
            url: cand.url,
            br: cand.br,
            duration: durSec,
            referer: 'https://www.bilibili.com/',
            userAgent: BILI_UA
          });
        case 11:
          i++;
          _context64.n = 9;
          break;
        case 12:
          _context64.n = 13;
          return smartFetchJson('https://api.bilibili.com/x/player/playurl?bvid=' + encodeURIComponent(bvid) + '&cid=' + encodeURIComponent(String(cid)) + '&qn=64&fnval=1&platform=html5&high_quality=1', 7000, headers);
        case 13:
          h5Res = _context64.v;
          durl = h5Res.ok && h5Res.data && h5Res.data.data && Array.isArray(h5Res.data.data.durl) ? h5Res.data.data.durl : [];
          if (!(durl.length && durl[0])) {
            _context64.n = 18;
            break;
          }
          h5Urls = [];
          if (durl[0].url) h5Urls.push(durl[0].url);
          if (Array.isArray(durl[0].backup_url)) durl[0].backup_url.forEach(function (u) {
            if (u) h5Urls.push(u);
          });
          j = 0;
        case 14:
          if (!(j < h5Urls.length)) {
            _context64.n = 18;
            break;
          }
          u = h5Urls[j];
          if (!(!u || !u.startsWith('http') || deadSet[u])) {
            _context64.n = 15;
            break;
          }
          return _context64.a(3, 17);
        case 15:
          _context64.n = 16;
          return probeBiliStreamReachable(u);
        case 16:
          if (!_context64.v) {
            _context64.n = 17;
            break;
          }
          return _context64.a(2, {
            url: u,
            br: 192,
            duration: durSec,
            referer: 'https://www.bilibili.com/',
            userAgent: BILI_UA
          });
        case 17:
          j++;
          _context64.n = 14;
          break;
        case 18:
          return _context64.a(2, null);
      }
    }, _callee63);
  }));
  return _resolveBilibiliAudioByBvid.apply(this, arguments);
}
/* 零登录完整音频原唱兜底：B 站纯音频流（严格校验原唱歌手名 + 排除翻唱/AI/鬼畜，周杰伦/王力宏/小众歌手免 VIP 完整原版！） */
function resolveBilibiliDirectAudio(_x36, _x37, _x38) {
  return _resolveBilibiliDirectAudio.apply(this, arguments);
}
function _resolveBilibiliDirectAudio() {
  _resolveBilibiliDirectAudio = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee64(title, artist, skipUrls) {
    var cleanArtist, kw, headers, sr, list, normTitle, normArtist, biliCoverPat, cleanCandidates, i, best, resolved;
    return _regenerator().w(function (_context65) {
      while (1) switch (_context65.n) {
        case 0:
          if (!(!title || !nativeBridge.isNativeAndroid())) {
            _context65.n = 1;
            break;
          }
          return _context65.a(2, null);
        case 1:
          cleanArtist = String(artist || '').split(/[\/,&、]/)[0].trim();
          kw = (title + ' ' + cleanArtist + ' 原唱').trim();
          _context65.n = 2;
          return getBilibiliHeaders();
        case 2:
          headers = _context65.v;
          _context65.n = 3;
          return smartFetchJson('https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' + encodeURIComponent(kw), 7000, headers);
        case 3:
          sr = _context65.v;
          list = sr.ok && sr.data && sr.data.data && Array.isArray(sr.data.data.result) ? sr.data.data.result : [];
          if (list.length) {
            _context65.n = 4;
            break;
          }
          return _context65.a(2, null);
        case 4:
          normTitle = normalizeMusicText(title);
          normArtist = normalizeMusicText(cleanArtist);
          biliCoverPat = /翻唱|cover|吉他弹唱|钢琴版|钢琴曲|纯音乐|伴奏|卡拉ok|dj版|remix|鬼畜|ai翻唱|女声版|男声版|烟嗓|翻弹|教学/i;
          cleanCandidates = list.map(function (v) {
            var cleanT = decodeHtmlEntitiesSafe(v.title || '');
            var parts = String(v.duration || '0:0').split(':').map(Number);
            var durSec = parts.length === 2 ? parts[0] * 60 + parts[1] : parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : 210;
            return {
              bvid: v.bvid,
              title: cleanT,
              artist: decodeHtmlEntitiesSafe(v.author || ''),
              duration: durSec
            };
          }).filter(function (v) {
            if (!v.bvid || v.duration < 95 || v.duration > 460) return false;
            if (isLikelyAiOrCover(v) || biliCoverPat.test(v.title)) return false;
            var nt = normalizeMusicText(v.title);
            var na = normalizeMusicText(v.artist);
            if (normTitle && !nt.includes(normTitle)) return false;
            // 已知原唱歌手（如周杰伦）时，强要求标题或作者命中原唱歌手名，绝不拿路人翻唱顶替！
            if (normArtist && normArtist.length >= 2 && !nt.includes(normArtist) && !na.includes(normArtist)) return false;
            return true;
          });
          i = 0;
        case 5:
          if (!(i < Math.min(2, cleanCandidates.length))) {
            _context65.n = 8;
            break;
          }
          best = cleanCandidates[i];
          _context65.n = 6;
          return resolveBilibiliAudioByBvid(best.bvid, skipUrls);
        case 6:
          resolved = _context65.v;
          if (!(resolved && resolved.url)) {
            _context65.n = 7;
            break;
          }
          if (!resolved.duration) resolved.duration = best.duration;
          resolved.bvid = best.bvid;
          return _context65.a(2, resolved);
        case 7:
          i++;
          _context65.n = 5;
          break;
        case 8:
          return _context65.a(2, null);
      }
    }, _callee64);
  }));
  return _resolveBilibiliDirectAudio.apply(this, arguments);
}
function hydrateTrackAudioIfNeeded(_x39, _x40) {
  return _hydrateTrackAudioIfNeeded.apply(this, arguments);
}
function _hydrateTrackAudioIfNeeded() {
  _hydrateTrackAudioIfNeeded = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee68(track, forceRetry) {
    var strictProv, forceAutoOpt, activeUserPin, failedProviders, primaryArtist, baseCleanTitle, searchTerm, altSearchTerm, pinManualFlag, pinnedProbe, pinnedUrl, pluginId, mod, pMeta, hit, found, mediaRes, mHeaders, lxUrl, direct, candidates, mapped, best, bestScore, resolved, _direct, gdList, _mapped, sorted, j, item, _resolved, _resolved2, bRes, biliRes, gdBili, _mapped2, _best, _resolved3, _gdList, _mapped3, _sorted, _j4, _item, _resolved4, audId, audList, normT, _hit, origProviderAtStart, deadUrlSet, markHealedIfSwitched, _mod, _mediaRes, _mHeaders, mRef, mUa, trackBvid, _bRes, directCandidates, triedDirect, d, cand, key, _resolved5, provNames, _lxUrl, customHealPlugins, cp, p, _mod2, _found, _best2, _bestScore, _mediaRes2, _mHeaders2, qqConnected, raceTasks, racedBuckets, scoredPool, b, arr, _j5, c, sc, neConnected, triedRaceKeys, r, _item2, rk, qqRes, _resolved6, _resolved7, jooxCover, _biliRes, res, data, _hit2, _t58, _t59, _t60, _t61, _t62, _t63, _t64;
    return _regenerator().w(function (_context69) {
      while (1) switch (_context69.p = _context69.n) {
        case 0:
          if (!(!track || track.isLocal)) {
            _context69.n = 1;
            break;
          }
          return _context69.a(2, track ? track.audioUrl : '');
        case 1:
          strictProv = String(track._strictSingleProvider || '').trim();
          forceAutoOpt = !!track._forceAutoOptimize; // 绝对铁律：只要不是手动强制切新源或点击「智能自动寻优」，一律先读取并套用用户为此曲锁定的专属音源！
          activeUserPin = !strictProv && !forceAutoOpt ? applyUserPinToTrack(track) : null;
          if (!(!forceRetry && !forceAutoOpt && track.audioUrl && !track.isPreview)) {
            _context69.n = 3;
            break;
          }
          if (!(!activeUserPin || !activeUserPin.manual || track._resolvedByProvider === activeUserPin.provider)) {
            _context69.n = 2;
            break;
          }
          return _context69.a(2, track.audioUrl);
        case 2:
          track.audioUrl = '';
        case 3:
          failedProviders = track._failedProviders || {};
          track._failedProviders = failedProviders;
          primaryArtist = (track.artist || '').split(/[\/,&、]/)[0].trim();
          baseCleanTitle = String(track.title || '').replace(/[\(（\[【][^\)）\]】]*[\)）\]】]/g, '').trim();
          searchTerm = (track.searchQuery || track.title + ' ' + primaryArtist).trim();
          altSearchTerm = baseCleanTitle && baseCleanTitle !== String(track.title || '').trim() ? (baseCleanTitle + ' ' + primaryArtist).trim() : '';
          pinManualFlag = !!track._pinManualOnSuccess; // 若用户已手动锁定此曲到 B站 / 自定义插件 / LX / Audius / QQ / JOOX / 网易云，在非定向探测模式下也优先精确走锁定源！
          if (!(!strictProv && !forceAutoOpt && activeUserPin && activeUserPin.manual && activeUserPin.provider)) {
            _context69.n = 6;
            break;
          }
          pinnedProbe = Object.assign({}, track, {
            audioUrl: '',
            _failedProviders: Object.assign({}, failedProviders),
            _strictSingleProvider: activeUserPin.provider === 'custom-plugin' && activeUserPin.customPluginId ? 'custom:' + activeUserPin.customPluginId : activeUserPin.provider,
            _pinManualOnSuccess: true
          });
          _context69.n = 4;
          return hydrateTrackAudioIfNeeded(pinnedProbe, true);
        case 4:
          pinnedUrl = _context69.v;
          if (!(pinnedUrl && !(track._deadUrls && track._deadUrls[pinnedUrl]))) {
            _context69.n = 5;
            break;
          }
          track.audioUrl = pinnedUrl;
          track.audioReferer = pinnedProbe.audioReferer || '';
          track.audioUserAgent = pinnedProbe.audioUserAgent || '';
          track.isPreview = false;
          track.provider = pinnedProbe.provider || activeUserPin.provider;
          track.providerTrackId = pinnedProbe.providerTrackId || activeUserPin.trackId || '';
          track.pinnedProvider = track.provider;
          track.pinnedTrackId = track.providerTrackId;
          track._resolvedByProvider = track.provider;
          track.manualPinned = true;
          track.customPluginId = pinnedProbe.customPluginId || activeUserPin.customPluginId || '';
          track.source = pinnedProbe.source || activeUserPin.sourceLabel || track.source;
          track.qualityTag = pinnedProbe.qualityTag || activeUserPin.qualityTag || track.qualityTag;
          if (pinnedProbe.bvid) track.bvid = pinnedProbe.bvid;
          if (pinnedProbe.tencentMid) track.tencentMid = pinnedProbe.tencentMid;
          if (pinnedProbe.neteaseId) track.neteaseId = pinnedProbe.neteaseId;
          if (pinnedProbe.jooxId) track.jooxId = pinnedProbe.jooxId;
          if (pinnedProbe.duration > 35) {
            track.duration = pinnedProbe.duration;
            track.originDuration = pinnedProbe.duration;
          }
          return _context69.a(2, track.audioUrl);
        case 5:
          failedProviders[activeUserPin.provider] = true;
        case 6:
          if (!strictProv) {
            _context69.n = 62;
            break;
          }
          _context69.p = 7;
          if (!(strictProv.indexOf('custom:') === 0)) {
            _context69.n = 12;
            break;
          }
          pluginId = strictProv.slice(7);
          mod = runtimePlugins.get(pluginId);
          pMeta = (state.plugins || []).find(function (p) {
            return p.id === pluginId;
          });
          if (!(mod && typeof mod.getMediaSource === 'function')) {
            _context69.n = 11;
            break;
          }
          hit = track.customPluginId === pluginId && track.customRawItem ? track : null;
          if (hit) {
            _context69.n = 9;
            break;
          }
          _context69.n = 8;
          return searchSingleCustomPlugin(pluginId, searchTerm, 8);
        case 8:
          found = _context69.v;
          hit = pickBestOriginalMatch(found, track.title, primaryArtist) || found[0] || null;
        case 9:
          if (!hit) {
            _context69.n = 11;
            break;
          }
          _context69.n = 10;
          return mod.getMediaSource(hit.customRawItem || hit, 'high');
        case 10:
          mediaRes = _context69.v;
          if (!(mediaRes && mediaRes.url && /^https?:\/\//.test(mediaRes.url))) {
            _context69.n = 11;
            break;
          }
          track.audioUrl = mediaRes.url;
          mHeaders = mediaRes.headers && typeof mediaRes.headers === 'object' ? mediaRes.headers : {};
          track.audioReferer = String(mHeaders.Referer || mHeaders.referer || '');
          track.audioUserAgent = String(mediaRes.userAgent || mHeaders['User-Agent'] || mHeaders['user-agent'] || '');
          track.isPreview = false;
          track.provider = 'custom-plugin';
          track.customPluginId = pluginId;
          track.customRawItem = hit.customRawItem || hit;
          track.source = (pMeta ? pMeta.name : '自定义插件') + ' 插件源';
          track.qualityTag = '插件直链';
          pinResolvedSourceToTrack(track, 'custom-plugin', String(hit.id || pluginId), 320, 0, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 11:
          return _context69.a(2, '');
        case 12:
          if (!(strictProv === 'lx-custom')) {
            _context69.n = 15;
            break;
          }
          _context69.n = 13;
          return tryResolveUrlViaLxPlugins(track);
        case 13:
          lxUrl = _context69.v;
          if (!(lxUrl && lxUrl.url)) {
            _context69.n = 14;
            break;
          }
          track.audioUrl = lxUrl.url;
          track.audioReferer = lxUrl.referer || '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.provider = 'lx-custom';
          track.customPluginId = '';
          track.source = lxUrl.sourceName || 'LX 第三方音源';
          track.qualityTag = lxUrl.qualityTag || 'LX 高品';
          pinResolvedSourceToTrack(track, 'lx-custom', track.id || 'lx', 320, 0, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 14:
          return _context69.a(2, '');
        case 15:
          if (!(strictProv === 'netease')) {
            _context69.n = 26;
            break;
          }
          if (!track.neteaseId) {
            _context69.n = 17;
            break;
          }
          _context69.n = 16;
          return resolveGdTrackUrl('netease', track.neteaseId);
        case 16:
          direct = _context69.v;
          if (!(direct && direct.url)) {
            _context69.n = 17;
            break;
          }
          track.audioUrl = direct.url;
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.customPluginId = '';
          track.source = direct.source === 'netease-official' ? '网易云官方直连' : '网易云 ' + formatQualityBadge(direct.br);
          pinResolvedSourceToTrack(track, 'netease', track.neteaseId, direct.br, direct.size, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 17:
          _context69.n = 18;
          return searchNeteaseDirect(searchTerm, 10, '');
        case 18:
          candidates = _context69.v;
          if (candidates.length) {
            _context69.n = 20;
            break;
          }
          _context69.n = 19;
          return searchVkeysNetease(searchTerm, 10, '');
        case 19:
          candidates = _context69.v;
        case 20:
          if (!(!candidates.length && altSearchTerm)) {
            _context69.n = 23;
            break;
          }
          _context69.n = 21;
          return searchNeteaseDirect(altSearchTerm, 10, '');
        case 21:
          candidates = _context69.v;
          if (candidates.length) {
            _context69.n = 23;
            break;
          }
          _context69.n = 22;
          return searchVkeysNetease(altSearchTerm, 10, '');
        case 22:
          candidates = _context69.v;
        case 23:
          mapped = candidates.map(function (c) {
            return {
              id: String(c.neteaseId || c.providerTrackId || ''),
              title: c.title,
              artist: c.artist,
              album: c.album,
              cover: c.cover,
              duration: c.duration,
              provider: 'netease'
            };
          });
          best = pickBestOriginalMatch(mapped, track.title, primaryArtist, track.album, track.duration);
          bestScore = best ? scoreOriginalMatchPair(best, track.title, primaryArtist, track.album, track.duration) : -999;
          if (!(best && best.id && bestScore >= 20 && !isLikelyAiOrCover(best))) {
            _context69.n = 25;
            break;
          }
          _context69.n = 24;
          return resolveGdTrackUrl('netease', best.id);
        case 24:
          resolved = _context69.v;
          if (!(resolved && resolved.url)) {
            _context69.n = 25;
            break;
          }
          track.lyricId = best.id;
          track.audioUrl = resolved.url;
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.customPluginId = '';
          track.source = resolved.source === 'netease-official' ? '网易云官方直连' : '网易云 ' + formatQualityBadge(resolved.br);
          if (best.duration > 35) {
            track.duration = best.duration;
            track.originDuration = best.duration;
          }
          if (best.cover && isPlaceholderCover(track.cover)) track.cover = best.cover;
          pinResolvedSourceToTrack(track, 'netease', best.id, resolved.br, resolved.size, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 25:
          return _context69.a(2, '');
        case 26:
          if (!(strictProv === 'joox')) {
            _context69.n = 36;
            break;
          }
          if (!track.jooxId) {
            _context69.n = 28;
            break;
          }
          _context69.n = 27;
          return resolveGdTrackUrl('joox', track.jooxId);
        case 27:
          _direct = _context69.v;
          if (!(_direct && _direct.url)) {
            _context69.n = 28;
            break;
          }
          track.audioUrl = _direct.url;
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.customPluginId = '';
          track.source = 'JOOX 腾讯母带 ' + formatQualityBadge(_direct.br);
          pinResolvedSourceToTrack(track, 'joox', track.jooxId, _direct.br, _direct.size, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 28:
          _context69.n = 29;
          return gdApiRequest({
            types: 'search',
            source: 'joox',
            name: searchTerm,
            count: '20',
            pages: '1'
          });
        case 29:
          gdList = _context69.v;
          if (!((!Array.isArray(gdList) || !gdList.length) && altSearchTerm)) {
            _context69.n = 31;
            break;
          }
          _context69.n = 30;
          return gdApiRequest({
            types: 'search',
            source: 'joox',
            name: altSearchTerm,
            count: '20',
            pages: '1'
          });
        case 30:
          gdList = _context69.v;
        case 31:
          if (!(Array.isArray(gdList) && gdList.length > 0)) {
            _context69.n = 35;
            break;
          }
          _mapped = gdList.map(function (item) {
            return {
              id: String(item.id || ''),
              title: item.name || '',
              artist: Array.isArray(item.artist) ? item.artist.join('/') : item.artist || '',
              album: item.album || '',
              picId: item.pic_id || '',
              lyricId: item.lyric_id || item.id,
              provider: 'joox'
            };
          });
          sorted = _mapped.filter(function (c) {
            return scoreOriginalMatchPair(c, track.title, primaryArtist, track.album, track.duration) >= 20 && !isLikelyAiOrCover(c);
          }).sort(function (a, b) {
            return scoreOriginalMatchPair(b, track.title, primaryArtist, track.album, track.duration) - scoreOriginalMatchPair(a, track.title, primaryArtist, track.album, track.duration);
          });
          j = 0;
        case 32:
          if (!(j < Math.min(2, sorted.length))) {
            _context69.n = 35;
            break;
          }
          item = sorted[j];
          _context69.n = 33;
          return resolveGdTrackUrl('joox', item.id);
        case 33:
          _resolved = _context69.v;
          if (!(_resolved && _resolved.url)) {
            _context69.n = 34;
            break;
          }
          track.lyricId = String(item.lyricId || item.id);
          track.picId = item.picId || '';
          track.audioUrl = _resolved.url;
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.customPluginId = '';
          track.source = 'JOOX 腾讯母带 ' + formatQualityBadge(_resolved.br);
          pinResolvedSourceToTrack(track, 'joox', item.id, _resolved.br, _resolved.size, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 34:
          j++;
          _context69.n = 32;
          break;
        case 35:
          return _context69.a(2, '');
        case 36:
          if (!(strictProv === 'tencent')) {
            _context69.n = 39;
            break;
          }
          _context69.n = 37;
          return resolveTencentTrackUrl(track);
        case 37:
          _resolved2 = _context69.v;
          if (!(_resolved2 && _resolved2.url)) {
            _context69.n = 38;
            break;
          }
          track.audioUrl = _resolved2.url;
          track.audioReferer = _resolved2.referer || '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.customPluginId = '';
          track.source = _resolved2.source === 'tencent-joox-bridge' ? 'QQ/JOOX 腾讯母带 ' + formatQualityBadge(_resolved2.br) : 'QQ音乐官方 ' + formatQualityBadge(_resolved2.br);
          pinResolvedSourceToTrack(track, 'tencent', track.tencentMid || track.tencentId || _resolved2.mid || track.id, _resolved2.br, _resolved2.size, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 38:
          return _context69.a(2, '');
        case 39:
          if (!(strictProv === 'bilibili')) {
            _context69.n = 47;
            break;
          }
          if (!(track.bvid && nativeBridge.isNativeAndroid())) {
            _context69.n = 41;
            break;
          }
          _context69.n = 40;
          return resolveBilibiliAudioByBvid(track.bvid);
        case 40:
          bRes = _context69.v;
          if (!(bRes && bRes.url)) {
            _context69.n = 41;
            break;
          }
          track.audioUrl = bRes.url;
          track.audioReferer = bRes.referer || 'https://www.bilibili.com/';
          track.audioUserAgent = bRes.userAgent || BILI_UA;
          track.isPreview = false;
          track.provider = 'bilibili';
          track.customPluginId = '';
          track.source = 'B站高品音频流';
          track.qualityTag = formatQualityBadge(bRes.br || 192, 0, 'audio/mp4');
          if (bRes.duration > 35) {
            track.duration = bRes.duration;
            track.originDuration = bRes.duration;
          }
          pinResolvedSourceToTrack(track, 'bilibili', track.bvid, bRes.br || 192, 0, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 41:
          if (!nativeBridge.isNativeAndroid()) {
            _context69.n = 43;
            break;
          }
          _context69.n = 42;
          return resolveBilibiliDirectAudio(track.title, primaryArtist);
        case 42:
          biliRes = _context69.v;
          if (!(biliRes && biliRes.url)) {
            _context69.n = 43;
            break;
          }
          track.audioUrl = biliRes.url;
          track.audioReferer = biliRes.referer || 'https://www.bilibili.com/';
          track.audioUserAgent = biliRes.userAgent || BILI_UA;
          track.isPreview = false;
          track.provider = 'bilibili';
          track.customPluginId = '';
          track.source = 'B站高品完整流';
          track.qualityTag = formatQualityBadge(biliRes.br || 192, 0, 'audio/mp4');
          if (biliRes.duration > 35) {
            track.duration = biliRes.duration;
            track.originDuration = biliRes.duration;
          }
          if (biliRes.bvid) track.bvid = biliRes.bvid;
          pinResolvedSourceToTrack(track, 'bilibili', biliRes.bvid || track.bvid || track.id, biliRes.br || 192, 0, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 43:
          _context69.n = 44;
          return gdApiRequest({
            types: 'search',
            source: 'bilibili',
            name: searchTerm,
            count: '12',
            pages: '1'
          });
        case 44:
          gdBili = _context69.v;
          if (!(Array.isArray(gdBili) && gdBili.length > 0)) {
            _context69.n = 46;
            break;
          }
          _mapped2 = gdBili.map(function (item) {
            return {
              id: String(item.id || ''),
              title: item.name || '',
              artist: Array.isArray(item.artist) ? item.artist.join('/') : item.artist || '',
              provider: 'bilibili'
            };
          });
          _best = _mapped2.find(function (c) {
            return !isLikelyAiOrCover(c);
          }) || _mapped2[0];
          if (!(_best && _best.id)) {
            _context69.n = 46;
            break;
          }
          _context69.n = 45;
          return resolveGdTrackUrl('bilibili', _best.id);
        case 45:
          _resolved3 = _context69.v;
          if (!(_resolved3 && _resolved3.url)) {
            _context69.n = 46;
            break;
          }
          track.audioUrl = _resolved3.url;
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.provider = 'bilibili';
          track.providerTrackId = _best.id;
          track.customPluginId = '';
          track.source = 'B站音乐 ' + formatQualityBadge(_resolved3.br);
          track.qualityTag = formatQualityBadge(_resolved3.br);
          pinResolvedSourceToTrack(track, 'bilibili', _best.id, _resolved3.br, _resolved3.size, pinManualFlag);
          return _context69.a(2, track.audioUrl);
        case 46:
          return _context69.a(2, '');
        case 47:
          if (!(strictProv === 'kuwo' || strictProv === 'kugou')) {
            _context69.n = 55;
            break;
          }
          _context69.n = 48;
          return gdApiRequest({
            types: 'search',
            source: strictProv,
            name: searchTerm,
            count: '18',
            pages: '1'
          });
        case 48:
          _gdList = _context69.v;
          if (!((!Array.isArray(_gdList) || !_gdList.length) && altSearchTerm)) {
            _context69.n = 50;
            break;
          }
          _context69.n = 49;
          return gdApiRequest({
            types: 'search',
            source: strictProv,
            name: altSearchTerm,
            count: '18',
            pages: '1'
          });
        case 49:
          _gdList = _context69.v;
        case 50:
          if (!(Array.isArray(_gdList) && _gdList.length > 0)) {
            _context69.n = 54;
            break;
          }
          _mapped3 = _gdList.map(function (item) {
            return {
              id: String(item.id || ''),
              title: item.name || '',
              artist: Array.isArray(item.artist) ? item.artist.join('/') : item.artist || '',
              album: item.album || '',
              provider: strictProv
            };
          });
          _sorted = _mapped3.filter(function (c) {
            return scoreOriginalMatchPair(c, track.title, primaryArtist, track.album) >= 20 && !isLikelyAiOrCover(c);
          }).sort(function (a, b) {
            return scoreOriginalMatchPair(b, track.title, primaryArtist, track.album) - scoreOriginalMatchPair(a, track.title, primaryArtist, track.album);
          });
          _j4 = 0;
        case 51:
          if (!(_j4 < Math.min(2, _sorted.length))) {
            _context69.n = 54;
            break;
          }
          _item = _sorted[_j4];
          _context69.n = 52;
          return resolveGdTrackUrl(strictProv, _item.id);
        case 52:
          _resolved4 = _context69.v;
          if (!(_resolved4 && _resolved4.url)) {
            _context69.n = 53;
            break;
          }
          track.audioUrl = _resolved4.url;
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.customPluginId = '';
          track.source = (strictProv === 'kuwo' ? '酷我 ' : '酷狗 ') + formatQualityBadge(_resolved4.br);
          pinResolvedSourceToTrack(track, strictProv, _item.id, _resolved4.br, _resolved4.size);
          return _context69.a(2, track.audioUrl);
        case 53:
          _j4++;
          _context69.n = 51;
          break;
        case 54:
          return _context69.a(2, '');
        case 55:
          if (!(strictProv === 'audius')) {
            _context69.n = 59;
            break;
          }
          audId = track.audiusId || (track.provider === 'audius' ? track.providerTrackId : '');
          if (audId) {
            _context69.n = 57;
            break;
          }
          _context69.n = 56;
          return searchAudiusTracks(searchTerm, 8, '');
        case 56:
          audList = _context69.v;
          normT = normalizeMusicText(track.title);
          _hit = audList.find(function (x) {
            return normalizeMusicText(x.title).includes(normT) || normT.includes(normalizeMusicText(x.title));
          }) || null;
          if (_hit && _hit.providerTrackId) audId = _hit.providerTrackId;
        case 57:
          if (!audId) {
            _context69.n = 58;
            break;
          }
          track.audiusId = String(audId);
          track.audioUrl = AUDIUS_BASE + '/tracks/' + encodeURIComponent(audId) + '/stream?app_name=JoeFree';
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.provider = 'audius';
          track.providerTrackId = String(audId);
          track.customPluginId = '';
          track.source = 'Audius 全球独立源';
          track.qualityTag = '全球全曲流';
          return _context69.a(2, track.audioUrl);
        case 58:
          return _context69.a(2, '');
        case 59:
          _context69.n = 61;
          break;
        case 60:
          _context69.p = 60;
          _t58 = _context69.v;
        case 61:
          return _context69.a(2, '');
        case 62:
          origProviderAtStart = track.pinnedProvider || track.provider || '';
          deadUrlSet = track._deadUrls || {};
          track._deadUrls = deadUrlSet;
          markHealedIfSwitched = function markHealedIfSwitched(newProv) {
            if (origProviderAtStart && newProv && origProviderAtStart !== newProv) {
              track._autoHealedNotice = '原音源无完整可用版，已自动切至 ' + (track.source || newProv) + ' 原唱';
            }
          }; // 0. 若该曲目来自用户导入的真实 MusicFree 插件，优先调用插件自带的 getMediaSource（显式点「智能自动寻优」时跳过旧快车道，重新多池比选）
          if (!(!forceAutoOpt && track.provider === 'custom-plugin' && track.customPluginId && runtimePlugins.has(track.customPluginId) && !failedProviders['custom-plugin'])) {
            _context69.n = 68;
            break;
          }
          _context69.p = 63;
          _mod = runtimePlugins.get(track.customPluginId);
          if (!(_mod && typeof _mod.getMediaSource === 'function')) {
            _context69.n = 65;
            break;
          }
          _context69.n = 64;
          return _mod.getMediaSource(track.customRawItem || track, 'high');
        case 64:
          _mediaRes = _context69.v;
          if (!(_mediaRes && _mediaRes.url && /^https?:\/\//.test(_mediaRes.url) && !deadUrlSet[_mediaRes.url])) {
            _context69.n = 65;
            break;
          }
          track.audioUrl = _mediaRes.url;
          _mHeaders = _mediaRes.headers && typeof _mediaRes.headers === 'object' ? _mediaRes.headers : {};
          mRef = _mHeaders.Referer || _mHeaders.referer || '';
          mUa = _mediaRes.userAgent || _mHeaders['User-Agent'] || _mHeaders['user-agent'] || '';
          if (mRef) track.audioReferer = String(mRef);
          if (mUa) track.audioUserAgent = String(mUa);
          track.isPreview = false;
          track.qualityTag = '插件直链';
          return _context69.a(2, track.audioUrl);
        case 65:
          _context69.n = 67;
          break;
        case 66:
          _context69.p = 66;
          _t59 = _context69.v;
        case 67:
          failedProviders['custom-plugin'] = true;
        case 68:
          // 0.5 只要曲目携带 B 站 BV 号（含内置 B 站搜索 与 第三方 B 站插件失效救援！），直接走多镜像探活 + HTML5 渐进流秒播！
          trackBvid = !forceAutoOpt ? extractBvidFromTrack(track) : '';
          if (!(trackBvid && !failedProviders.bilibili)) {
            _context69.n = 74;
            break;
          }
          _context69.p = 69;
          track.bvid = trackBvid;
          _context69.n = 70;
          return resolveBilibiliAudioByBvid(trackBvid, deadUrlSet);
        case 70:
          _bRes = _context69.v;
          if (!(_bRes && _bRes.url)) {
            _context69.n = 71;
            break;
          }
          track.audioUrl = _bRes.url;
          track.audioReferer = _bRes.referer || 'https://www.bilibili.com/';
          track.audioUserAgent = _bRes.userAgent || BILI_UA;
          track.isPreview = false;
          track.provider = 'bilibili';
          track.providerTrackId = trackBvid;
          track.source = 'B站高品音频流';
          track.qualityTag = formatQualityBadge(_bRes.br || 192, 0, 'audio/mp4');
          if (_bRes.duration > 35) {
            track.duration = _bRes.duration;
            track.originDuration = _bRes.duration;
          }
          return _context69.a(2, track.audioUrl);
        case 71:
          _context69.n = 73;
          break;
        case 72:
          _context69.p = 72;
          _t60 = _context69.v;
        case 73:
          failedProviders.bilibili = true;
        case 74:
          if (!(!forceAutoOpt && track.provider === 'audius' && track.providerTrackId && !failedProviders.audius && isProviderEnabled('audius'))) {
            _context69.n = 75;
            break;
          }
          track.audioUrl = AUDIUS_BASE + '/tracks/' + encodeURIComponent(track.providerTrackId) + '/stream?app_name=JoeFree';
          track.isPreview = false;
          track.qualityTag = '全球全曲流';
          return _context69.a(2, track.audioUrl);
        case 75:
          directCandidates = [];
          if (!forceAutoOpt) {
            if (track.pinnedProvider && track.pinnedTrackId) {
              directCandidates.push({
                prov: track.pinnedProvider,
                id: track.pinnedTrackId
              });
            }
            if (track.provider === 'netease' && track.providerTrackId) directCandidates.push({
              prov: 'netease',
              id: track.providerTrackId
            });
            if (track.provider === 'joox' && track.providerTrackId) directCandidates.push({
              prov: 'joox',
              id: track.providerTrackId
            });
            if (track.provider === 'tencent' && track.providerTrackId) directCandidates.push({
              prov: 'tencent',
              id: track.providerTrackId
            });
            if (track.provider === 'kugou' && track.providerTrackId) directCandidates.push({
              prov: 'kugou',
              id: track.providerTrackId
            });
            if (track.provider === 'kuwo' && track.providerTrackId) directCandidates.push({
              prov: 'kuwo',
              id: track.providerTrackId
            });
            if (track.neteaseId && (!track.providerTrackId || track.provider !== 'netease')) directCandidates.push({
              prov: 'netease',
              id: track.neteaseId
            });
            if (track.jooxId && (!track.providerTrackId || track.provider !== 'joox')) directCandidates.push({
              prov: 'joox',
              id: track.jooxId
            });
            if (track.tencentId && (!track.providerTrackId || track.provider !== 'tencent')) directCandidates.push({
              prov: 'tencent',
              id: track.tencentId
            });
            if (track.provider === 'bilibili' && track.providerTrackId) directCandidates.push({
              prov: 'bilibili',
              id: track.providerTrackId
            });
          }
          triedDirect = new Set();
          d = 0;
        case 76:
          if (!(d < directCandidates.length)) {
            _context69.n = 85;
            break;
          }
          cand = directCandidates[d];
          key = cand.prov + ':' + cand.id;
          if (!(triedDirect.has(key) || failedProviders[cand.prov])) {
            _context69.n = 77;
            break;
          }
          return _context69.a(3, 84);
        case 77:
          if (!(cand.prov !== 'kugou' && cand.prov !== 'kuwo' && !isProviderEnabled(cand.prov))) {
            _context69.n = 78;
            break;
          }
          return _context69.a(3, 84);
        case 78:
          triedDirect.add(key);
          if (!(cand.prov === 'tencent')) {
            _context69.n = 80;
            break;
          }
          _context69.n = 79;
          return resolveTencentTrackUrl(track);
        case 79:
          _t61 = _context69.v;
          _context69.n = 82;
          break;
        case 80:
          _context69.n = 81;
          return resolveGdTrackUrl(cand.prov, cand.id);
        case 81:
          _t61 = _context69.v;
        case 82:
          _resolved5 = _t61;
          if (!(_resolved5 && _resolved5.url && !deadUrlSet[_resolved5.url])) {
            _context69.n = 83;
            break;
          }
          track.audioUrl = _resolved5.url;
          if (_resolved5.referer) track.audioReferer = _resolved5.referer;
          track.isPreview = false;
          provNames = {
            netease: '网易云',
            joox: 'JOOX 腾讯母带',
            tencent: 'QQ音乐',
            kugou: '酷狗',
            kuwo: '酷我',
            bilibili: 'B站音乐'
          };
          track.source = _resolved5.source === 'netease-official' ? '网易云官方直连' : _resolved5.source === 'tencent-joox-bridge' ? 'QQ/JOOX 腾讯母带 ' + formatQualityBadge(_resolved5.br) : (provNames[cand.prov] || cand.prov) + ' ' + formatQualityBadge(_resolved5.br);
          pinResolvedSourceToTrack(track, cand.prov, cand.id, _resolved5.br, _resolved5.size, false);
          ensureTrackRealCover(track);
          markHealedIfSwitched(cand.prov);
          return _context69.a(2, track.audioUrl);
        case 83:
          failedProviders[cand.prov] = true;
        case 84:
          d++;
          _context69.n = 76;
          break;
        case 85:
          if (!(!failedProviders['lx-custom'] && lxCustomSourceResolvers.size > 0 && track.provider !== 'bilibili' && track.provider !== 'audius')) {
            _context69.n = 88;
            break;
          }
          _context69.n = 86;
          return tryResolveUrlViaLxPlugins(track);
        case 86:
          _lxUrl = _context69.v;
          if (!(_lxUrl && _lxUrl.url && !deadUrlSet[_lxUrl.url])) {
            _context69.n = 87;
            break;
          }
          track.audioUrl = _lxUrl.url;
          if (_lxUrl.referer) track.audioReferer = _lxUrl.referer;
          track.isPreview = false;
          track.source = _lxUrl.sourceName || 'LX 高品原唱源';
          track.qualityTag = _lxUrl.qualityTag || 'LX 插件高品';
          markHealedIfSwitched('lx-custom');
          return _context69.a(2, track.audioUrl);
        case 87:
          failedProviders['lx-custom'] = true;
        case 88:
          customHealPlugins = (state.plugins || []).filter(function (p) {
            return p && p.enabled && p.isCustomPlugin && runtimePlugins.has(p.id);
          });
          if (!(customHealPlugins.length > 0 && !failedProviders['custom-heal'])) {
            _context69.n = 98;
            break;
          }
          cp = 0;
        case 89:
          if (!(cp < Math.min(4, customHealPlugins.length))) {
            _context69.n = 97;
            break;
          }
          p = customHealPlugins[cp];
          _context69.p = 90;
          _mod2 = runtimePlugins.get(p.id);
          if (!(!_mod2 || typeof _mod2.getMediaSource !== 'function')) {
            _context69.n = 91;
            break;
          }
          return _context69.a(3, 96);
        case 91:
          _context69.n = 92;
          return searchSingleCustomPlugin(p.id, searchTerm, 8);
        case 92:
          _found = _context69.v;
          _best2 = pickBestOriginalMatch(_found, track.title, primaryArtist);
          _bestScore = _best2 ? scoreOriginalMatchPair(_best2, track.title, primaryArtist, track.album) : -999;
          if (!(_best2 && _bestScore >= 25 && !isLikelyAiOrCover(_best2))) {
            _context69.n = 94;
            break;
          }
          _context69.n = 93;
          return _mod2.getMediaSource(_best2.customRawItem || _best2, 'high');
        case 93:
          _mediaRes2 = _context69.v;
          if (!(_mediaRes2 && _mediaRes2.url && /^https?:\/\//.test(_mediaRes2.url) && !deadUrlSet[_mediaRes2.url])) {
            _context69.n = 94;
            break;
          }
          track.audioUrl = _mediaRes2.url;
          _mHeaders2 = _mediaRes2.headers && typeof _mediaRes2.headers === 'object' ? _mediaRes2.headers : {};
          track.audioReferer = String(_mHeaders2.Referer || _mHeaders2.referer || '');
          track.audioUserAgent = String(_mediaRes2.userAgent || _mHeaders2['User-Agent'] || _mHeaders2['user-agent'] || '');
          track.isPreview = false;
          track.source = (p.name || '自定义插件') + ' 原唱源';
          track.qualityTag = '插件直链';
          markHealedIfSwitched('custom:' + p.id);
          return _context69.a(2, track.audioUrl);
        case 94:
          _context69.n = 96;
          break;
        case 95:
          _context69.p = 95;
          _t62 = _context69.v;
        case 96:
          cp++;
          _context69.n = 89;
          break;
        case 97:
          failedProviders['custom-heal'] = true;
        case 98:
          // 2. 智能自动寻优 V2（并发多池比选引擎）：同时检索网易云 + JOOX 腾讯母带 + QQ（已登录绿钻直连），
          //    按「原唱精确度 + 录音室专辑 + 时长一致度 + 防翻唱硬门禁」统一打分排序，优先命中最高质量真实原唱完整版，减少用户手动切源！
          qqConnected = state.accounts.some(function (a) {
            return a.id === 'qqmusic' && a.connected && a.localToken;
          });
          raceTasks = [];
          if (isProviderEnabled('netease') && !failedProviders.netease) {
            raceTasks.push(_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee65() {
              var _candidates, _t55;
              return _regenerator().w(function (_context66) {
                while (1) switch (_context66.p = _context66.n) {
                  case 0:
                    _context66.p = 0;
                    _context66.n = 1;
                    return searchNeteaseDirect(searchTerm, 10, '');
                  case 1:
                    _candidates = _context66.v;
                    if (_candidates.length) {
                      _context66.n = 3;
                      break;
                    }
                    _context66.n = 2;
                    return searchVkeysNetease(searchTerm, 10, '');
                  case 2:
                    _candidates = _context66.v;
                  case 3:
                    if (!(!_candidates.length && altSearchTerm)) {
                      _context66.n = 5;
                      break;
                    }
                    _context66.n = 4;
                    return searchNeteaseDirect(altSearchTerm, 10, '');
                  case 4:
                    _candidates = _context66.v;
                  case 5:
                    return _context66.a(2, _candidates.map(function (c) {
                      return {
                        id: String(c.neteaseId || c.providerTrackId || ''),
                        title: c.title,
                        artist: c.artist,
                        album: c.album,
                        cover: c.cover,
                        duration: c.duration,
                        provider: 'netease'
                      };
                    }));
                  case 6:
                    _context66.p = 6;
                    _t55 = _context66.v;
                    return _context66.a(2, []);
                }
              }, _callee65, null, [[0, 6]]);
            }))());
          }
          if (isProviderEnabled('joox') && !failedProviders.joox) {
            raceTasks.push(_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee66() {
              var _gdList2, _t56;
              return _regenerator().w(function (_context67) {
                while (1) switch (_context67.p = _context67.n) {
                  case 0:
                    _context67.p = 0;
                    _context67.n = 1;
                    return gdApiRequest({
                      types: 'search',
                      source: 'joox',
                      name: searchTerm,
                      count: '18',
                      pages: '1'
                    });
                  case 1:
                    _gdList2 = _context67.v;
                    if (!((!Array.isArray(_gdList2) || !_gdList2.length) && altSearchTerm)) {
                      _context67.n = 3;
                      break;
                    }
                    _context67.n = 2;
                    return gdApiRequest({
                      types: 'search',
                      source: 'joox',
                      name: altSearchTerm,
                      count: '18',
                      pages: '1'
                    });
                  case 2:
                    _gdList2 = _context67.v;
                  case 3:
                    if (Array.isArray(_gdList2)) {
                      _context67.n = 4;
                      break;
                    }
                    return _context67.a(2, []);
                  case 4:
                    return _context67.a(2, _gdList2.map(function (item) {
                      return {
                        id: String(item.id || ''),
                        title: item.name || '',
                        artist: Array.isArray(item.artist) ? item.artist.join('/') : item.artist || '',
                        album: item.album || '',
                        picId: item.pic_id || '',
                        lyricId: item.lyric_id || item.id,
                        provider: 'joox'
                      };
                    }));
                  case 5:
                    _context67.p = 5;
                    _t56 = _context67.v;
                    return _context67.a(2, []);
                }
              }, _callee66, null, [[0, 5]]);
            }))());
          }
          if (isProviderEnabled('tencent') && !failedProviders.tencent && qqConnected) {
            raceTasks.push(_asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee67() {
              var list, _t57;
              return _regenerator().w(function (_context68) {
                while (1) switch (_context68.p = _context68.n) {
                  case 0:
                    _context68.p = 0;
                    _context68.n = 1;
                    return searchVkeysTencent(searchTerm, 8, '');
                  case 1:
                    list = _context68.v;
                    return _context68.a(2, list.map(function (c) {
                      return {
                        id: String(c.tencentMid || c.tencentId || ''),
                        tencentMid: String(c.tencentMid || ''),
                        tencentId: String(c.tencentId || ''),
                        title: c.title,
                        artist: c.artist,
                        album: c.album,
                        cover: c.cover,
                        duration: c.duration,
                        provider: 'tencent'
                      };
                    }));
                  case 2:
                    _context68.p = 2;
                    _t57 = _context68.v;
                    return _context68.a(2, []);
                }
              }, _callee67, null, [[0, 2]]);
            }))());
          }
          _context69.n = 99;
          return Promise.all(raceTasks);
        case 99:
          racedBuckets = _context69.v;
          scoredPool = [];
          b = 0;
        case 100:
          if (!(b < racedBuckets.length)) {
            _context69.n = 107;
            break;
          }
          arr = racedBuckets[b];
          if (Array.isArray(arr)) {
            _context69.n = 101;
            break;
          }
          return _context69.a(3, 106);
        case 101:
          _j5 = 0;
        case 102:
          if (!(_j5 < arr.length)) {
            _context69.n = 106;
            break;
          }
          c = arr[_j5];
          if (!(!c || !c.id || isLikelyAiOrCover(c))) {
            _context69.n = 103;
            break;
          }
          return _context69.a(3, 105);
        case 103:
          sc = scoreOriginalMatchPair(c, track.title, primaryArtist, track.album, track.duration);
          if (!(sc < 24)) {
            _context69.n = 104;
            break;
          }
          return _context69.a(3, 105);
        case 104:
          // 已登录网易云/QQ时官方直连小幅加分，免登录时 JOOX 腾讯母带对华语正版无VIP试听截断更有优势
          neConnected = state.accounts.some(function (a) {
            return a.id === 'netease' && a.connected && a.localToken;
          });
          if (c.provider === 'netease' && neConnected) sc += 12;else if (c.provider === 'tencent' && qqConnected) sc += 14;else if (c.provider === 'joox') sc += 8;
          scoredPool.push({
            cand: c,
            score: sc
          });
        case 105:
          _j5++;
          _context69.n = 102;
          break;
        case 106:
          b++;
          _context69.n = 100;
          break;
        case 107:
          scoredPool.sort(function (a, b) {
            return b.score - a.score;
          });
          triedRaceKeys = new Set();
          r = 0;
        case 108:
          if (!(r < Math.min(6, scoredPool.length))) {
            _context69.n = 118;
            break;
          }
          _item2 = scoredPool[r].cand;
          rk = _item2.provider + ':' + _item2.id;
          if (!triedRaceKeys.has(rk)) {
            _context69.n = 109;
            break;
          }
          return _context69.a(3, 117);
        case 109:
          triedRaceKeys.add(rk);
          if (!(_item2.provider === 'tencent')) {
            _context69.n = 112;
            break;
          }
          _context69.n = 110;
          return resolveTencentTrackUrl(Object.assign({}, track, {
            tencentMid: _item2.tencentMid,
            tencentId: _item2.tencentId
          }));
        case 110:
          qqRes = _context69.v;
          if (!(qqRes && qqRes.url && !deadUrlSet[qqRes.url])) {
            _context69.n = 111;
            break;
          }
          track.tencentMid = _item2.tencentMid || qqRes.mid || track.tencentMid;
          track.audioUrl = qqRes.url;
          if (qqRes.referer) track.audioReferer = qqRes.referer;
          track.isPreview = false;
          track.source = qqRes.source === 'tencent-joox-bridge' ? 'QQ/JOOX 腾讯母带 ' + formatQualityBadge(qqRes.br) : 'QQ音乐官方 ' + formatQualityBadge(qqRes.br);
          pinResolvedSourceToTrack(track, 'tencent', _item2.tencentMid || _item2.id, qqRes.br, qqRes.size, false);
          markHealedIfSwitched('tencent');
          return _context69.a(2, track.audioUrl);
        case 111:
          _context69.n = 117;
          break;
        case 112:
          if (!(_item2.provider === 'netease')) {
            _context69.n = 115;
            break;
          }
          _context69.n = 113;
          return resolveGdTrackUrl('netease', _item2.id);
        case 113:
          _resolved6 = _context69.v;
          if (!(_resolved6 && _resolved6.url && !deadUrlSet[_resolved6.url])) {
            _context69.n = 114;
            break;
          }
          track.lyricId = _item2.id;
          track.audioUrl = _resolved6.url;
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.source = _resolved6.source === 'netease-official' ? '网易云官方直连' : '网易云 ' + formatQualityBadge(_resolved6.br);
          if (_item2.duration > 35) {
            track.duration = _item2.duration;
            track.originDuration = _item2.duration;
          }
          if (_item2.cover && isPlaceholderCover(track.cover)) track.cover = _item2.cover;
          pinResolvedSourceToTrack(track, 'netease', _item2.id, _resolved6.br, _resolved6.size, false);
          markHealedIfSwitched('netease');
          return _context69.a(2, track.audioUrl);
        case 114:
          _context69.n = 117;
          break;
        case 115:
          if (!(_item2.provider === 'joox')) {
            _context69.n = 117;
            break;
          }
          _context69.n = 116;
          return resolveGdTrackUrl('joox', _item2.id);
        case 116:
          _resolved7 = _context69.v;
          if (!(_resolved7 && _resolved7.url && !deadUrlSet[_resolved7.url])) {
            _context69.n = 117;
            break;
          }
          track.lyricId = String(_item2.lyricId || _item2.id);
          track.picId = _item2.picId || '';
          jooxCover = _item2.picId ? buildJooxDirectCover(_item2.picId) : '';
          if (jooxCover && isPlaceholderCover(track.cover)) track.cover = jooxCover;
          track.audioUrl = _resolved7.url;
          track.audioReferer = '';
          track.audioUserAgent = '';
          track.isPreview = false;
          track.source = 'JOOX 腾讯母带 ' + formatQualityBadge(_resolved7.br);
          pinResolvedSourceToTrack(track, 'joox', _item2.id, _resolved7.br, _resolved7.size, false);
          markHealedIfSwitched('joox');
          return _context69.a(2, track.audioUrl);
        case 117:
          r++;
          _context69.n = 108;
          break;
        case 118:
          failedProviders.netease = true;
          failedProviders.joox = true;
          if (qqConnected) failedProviders.tencent = true;

          // 2.5 零登录完整曲目强力兜底：B 站官方纯音频流（严格核对原唱歌手名 + 多镜像探活 + HTML5 渐进兜底！）
          if (!(!track.audioUrl && nativeBridge.isNativeAndroid() && isProviderEnabled('bilibili') && !failedProviders.bilibili)) {
            _context69.n = 124;
            break;
          }
          _context69.p = 119;
          _context69.n = 120;
          return resolveBilibiliDirectAudio(track.title, primaryArtist, deadUrlSet);
        case 120:
          _biliRes = _context69.v;
          if (!(_biliRes && _biliRes.url)) {
            _context69.n = 121;
            break;
          }
          track.audioUrl = _biliRes.url;
          track.audioReferer = _biliRes.referer || 'https://www.bilibili.com/';
          track.audioUserAgent = _biliRes.userAgent || BILI_UA;
          track.isPreview = false;
          track.source = 'B站高品完整流';
          track.qualityTag = formatQualityBadge(_biliRes.br || 192, 0, 'audio/mp4');
          if (_biliRes.duration > 35) {
            track.duration = _biliRes.duration;
            track.originDuration = _biliRes.duration;
          }
          if (_biliRes.bvid) pinResolvedSourceToTrack(track, 'bilibili', _biliRes.bvid, _biliRes.br || 192, 0);
          markHealedIfSwitched('bilibili');
          return _context69.a(2, track.audioUrl);
        case 121:
          _context69.n = 123;
          break;
        case 122:
          _context69.p = 122;
          _t63 = _context69.v;
        case 123:
          failedProviders.bilibili = true;
        case 124:
          if (track.audioUrl) {
            _context69.n = 129;
            break;
          }
          _context69.p = 125;
          _context69.n = 126;
          return smartFetchJson('https://itunes.apple.com/search?term=' + encodeURIComponent(searchTerm) + '&media=music&limit=3', 4500);
        case 126:
          res = _context69.v;
          data = res.ok ? res.data : null;
          if (!(data && data.results && data.results.length > 0)) {
            _context69.n = 127;
            break;
          }
          _hit2 = data.results.find(function (x) {
            return x.previewUrl;
          }) || data.results[0];
          if (!(_hit2 && _hit2.previewUrl)) {
            _context69.n = 127;
            break;
          }
          track.audioUrl = _hit2.previewUrl;
          track.isPreview = true;
          track.duration = 30;
          track.source = 'iTunes 30秒试听';
          track.qualityTag = '30秒试听 · 点此换源';
          if (_hit2.trackTimeMillis) track.originDuration = Math.round(_hit2.trackTimeMillis / 1000);
          if (_hit2.artworkUrl100 && isPlaceholderCover(track.cover)) {
            track.cover = _hit2.artworkUrl100.replace('100x100bb', '500x500bb');
          }
          return _context69.a(2, track.audioUrl);
        case 127:
          _context69.n = 129;
          break;
        case 128:
          _context69.p = 128;
          _t64 = _context69.v;
        case 129:
          return _context69.a(2, track.audioUrl || '');
      }
    }, _callee68, null, [[125, 128], [119, 122], [90, 95], [69, 72], [63, 66], [7, 60]]);
  }));
  return _hydrateTrackAudioIfNeeded.apply(this, arguments);
}
var vinylHandoffBusyAnims = [];
function cancelVinylHandoffAnims() {
  vinylHandoffBusyAnims.forEach(function (a) {
    try {
      a.cancel();
    } catch (_) {}
  });
  vinylHandoffBusyAnims = [];
  document.querySelectorAll('.vinyl-handoff-ghost').forEach(function (n) {
    return n.remove();
  });
}
function animateFullVinylHandoff(prevCoverSrc, slideDir) {
  if (!slideDir || !state.fullPlayerOpen) return;
  var dir = slideDir === 'prev' ? -1 : 1; // next: outgoing goes left (-), incoming from right (+)
  var stage = document.getElementById('fullStageArea');
  var carrier = document.getElementById('fullVinylCarrier');
  var metaBlock = document.querySelector('#fullPlayerOverlay .vinyl-meta-block');
  var compactHead = document.querySelector('#fullPlayerOverlay .lyrics-compact-header');
  var lyricsStage = document.getElementById('lyricsScrollStage');
  if (state.lyricsViewOpen) {
    if (compactHead && typeof compactHead.animate === 'function') {
      var a = compactHead.animate([{
        opacity: 0.25,
        transform: 'translate3d(' + dir * 18 + 'px, 0, 0)'
      }, {
        opacity: 1,
        transform: 'translate3d(0, 0, 0)'
      }], {
        duration: 300,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
      });
      vinylHandoffBusyAnims.push(a);
    }
    if (lyricsStage && typeof lyricsStage.animate === 'function') {
      var _a = lyricsStage.animate([{
        opacity: 0.15,
        transform: 'translate3d(0, ' + dir * 16 + 'px, 0)'
      }, {
        opacity: 1,
        transform: 'translate3d(0, 0, 0)'
      }], {
        duration: 340,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
      });
      vinylHandoffBusyAnims.push(_a);
    }
    return;
  }
  if (!stage || !carrier || typeof carrier.animate !== 'function') return;
  cancelVinylHandoffAnims();
  var stageRect = stage.getBoundingClientRect();
  var cRect = carrier.getBoundingClientRect();
  if (cRect.width > 80 && prevCoverSrc && prevCoverSrc.indexOf('data:image/gif') !== 0) {
    var ghost = document.createElement('div');
    ghost.className = 'vinyl-handoff-ghost vinyl-disc-shell p-[13.5%]';
    ghost.style.width = cRect.width + 'px';
    ghost.style.height = cRect.height + 'px';
    ghost.style.left = cRect.left - stageRect.left + 'px';
    ghost.style.top = cRect.top - stageRect.top + 'px';
    var gRotor = document.createElement('div');
    gRotor.className = 'w-full h-full rounded-full overflow-hidden shadow-inner';
    gRotor.style.transform = 'rotate(' + state.vinylAngle.toFixed(1) + 'deg)';
    var gImg = document.createElement('img');
    gImg.src = prevCoverSrc;
    gImg.alt = '';
    gImg.className = 'w-full h-full object-cover rounded-full';
    gImg.referrerPolicy = 'no-referrer';
    gRotor.appendChild(gImg);
    ghost.appendChild(gRotor);
    stage.appendChild(ghost);
    var outAnim = ghost.animate([{
      transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
      opacity: 1
    }, {
      transform: 'translate3d(' + -dir * 136 + 'px, 10px, 0) scale(0.76) rotate(' + -dir * 16 + 'deg)',
      opacity: 0
    }], {
      duration: 360,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      fill: 'forwards'
    });
    vinylHandoffBusyAnims.push(outAnim);
    outAnim.onfinish = function () {
      ghost.remove();
    };
    setTimeout(function () {
      if (ghost.parentNode) ghost.remove();
    }, 420);
  }
  var inAnim = carrier.animate([{
    transform: 'translate3d(' + dir * 140 + 'px, 10px, 0) scale(0.78) rotate(' + dir * 14 + 'deg)',
    opacity: 0
  }, {
    transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
    opacity: 1
  }], {
    duration: 420,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
  });
  vinylHandoffBusyAnims.push(inAnim);
  if (metaBlock) {
    var cls = dir > 0 ? 'meta-handoff-next' : 'meta-handoff-prev';
    metaBlock.classList.remove('meta-handoff-next', 'meta-handoff-prev');
    void metaBlock.offsetWidth;
    metaBlock.classList.add(cls);
  }
}
function syncAppleMeshCover(coverUrl) {
  var mesh = document.getElementById('fullAppleMeshBg');
  if (!mesh || !coverUrl) return;
  var safeUrl = String(coverUrl).replace(/"/g, '\\"');
  mesh.style.setProperty('--apple-mesh-cover', 'url("' + safeUrl + '")');
  var blobIds = ['appleMeshBlob1', 'appleMeshBlob2', 'appleMeshBlob3'];
  for (var i = 0; i < blobIds.length; i++) {
    var imgEl = document.getElementById(blobIds[i]);
    if (imgEl && imgEl.tagName === 'IMG') {
      imgEl.style.visibility = '';
      imgEl.onerror = function () {
        this.style.visibility = 'hidden';
      };
      if (imgEl.getAttribute('src') !== coverUrl) {
        imgEl.src = coverUrl;
      }
    }
  }
}
function syncTrackMetaToUI(slideDir) {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  var fullCoverEl = document.getElementById('fullCoverImg');
  var prevCoverSrc = fullCoverEl ? fullCoverEl.getAttribute('src') || '' : '';
  var miniDiscEl = document.getElementById('miniVinylDisc');
  document.getElementById('miniCoverImg').src = track.cover;
  var colCover = document.getElementById('collapsedCoverImg');
  if (colCover) colCover.src = track.cover;
  var pCover = document.getElementById('personalizePreviewCover');
  if (pCover) pCover.src = track.cover;
  if (fullCoverEl) fullCoverEl.src = track.cover;
  document.getElementById('heroCoverImg').src = track.cover;
  syncAppleMeshCover(track.cover);
  document.getElementById('miniTitleText').textContent = track.title;
  document.getElementById('miniArtistText').textContent = ' - ' + track.artist;
  var colTitle = document.getElementById('collapsedTitleText');
  var colArtist = document.getElementById('collapsedArtistText');
  if (colTitle) colTitle.textContent = track.title;
  if (colArtist) colArtist.textContent = track.artist;
  var pTitle = document.getElementById('personalizePreviewTitle');
  var pArtist = document.getElementById('personalizePreviewArtist');
  if (pTitle) pTitle.textContent = track.title;
  if (pArtist) pArtist.textContent = track.artist;
  if (slideDir) {
    var line = document.getElementById('capsuleTextLine');
    line.classList.remove('capsule-slide-next', 'capsule-slide-prev');
    void line.offsetWidth;
    line.classList.add(slideDir === 'next' ? 'capsule-slide-next' : 'capsule-slide-prev');
    if (miniDiscEl) {
      miniDiscEl.classList.remove('capsule-cover-pop');
      void miniDiscEl.offsetWidth;
      miniDiscEl.classList.add('capsule-cover-pop');
    }
    if (prevCoverSrc !== track.cover) {
      animateFullVinylHandoff(prevCoverSrc, slideDir);
    }
  }
  document.getElementById('fullTitleText').textContent = track.title;
  document.getElementById('fullArtistText').textContent = track.artist + (track.album ? ' · ' + track.album : '');
  document.getElementById('compactTitleText').textContent = track.title;
  document.getElementById('compactArtistText').textContent = track.artist;
  var badgeSrc = track.source || '聚合音源';
  document.getElementById('fullSourceBadge').textContent = track.manualPinned ? '已锁 · ' + badgeSrc : badgeSrc;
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
  state.duration = track.duration || track.originDuration || 210;
  document.getElementById('seekTotalTime').textContent = formatTime(state.duration);
  var hintEl = document.getElementById('seekCenterHint');
  if (hintEl) {
    if (track.isPreview && track.originDuration && track.originDuration > 35) {
      hintEl.textContent = '试听片段';
    } else {
      hintEl.textContent = track.qualityTag || formatQualityBadge(state.preferredQuality);
    }
  }
  var moreQ = document.getElementById('moreQualitySummary');
  if (moreQ) moreQ.textContent = track.qualityTag || formatQualityBadge(state.preferredQuality);
  extractCoverTint(track.cover, track.tint);
  state.activeLyricIndex = -1;
  currentMorphProgress = state.isPlaying ? 1 : 0;
  applyPlayPauseMorphFrame(currentMorphProgress);
  updateLyricCalibrationUI();
  renderLyricsStage();
  renderAllLists();
  updateMediaSession(track);
}
function renderLyricsStage() {
  var track = state.queue[state.currentIndex];
  var stage = document.getElementById('lyricsScrollStage');
  var singleLine = document.getElementById('vinylSingleLyricLine');
  var singleTrans = document.getElementById('vinylSingleLyricTrans');
  var nextLine = document.getElementById('vinylNextLyricLine');
  if (!track || !stage) return;
  updateLyricTranslationUI();
  var lyrics = Array.isArray(track.lyrics) ? track.lyrics : [];
  if (isInstrumentalTrack(track) || track.isInstrumental || lyrics.length === 0) {
    if (singleLine) singleLine.textContent = isInstrumentalTrack(track) || track.isInstrumental ? '纯音乐 · 静享旋律' : '';
    if (singleTrans) {
      singleTrans.textContent = '';
      singleTrans.classList.add('hidden');
    }
    if (nextLine) nextLine.textContent = '';
    var msg = isInstrumentalTrack(track) || track.isInstrumental ? '纯音乐，暂无歌词' : '暂无歌词';
    stage.innerHTML = '<div class="h-full flex flex-col items-center justify-center text-center pb-12">' + '<div class="w-11 h-11 rounded-2xl coda-card flex items-center justify-center mb-3" style="color: var(--text-muted);">' + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>' + '</div>' + '<p class="text-[14px] font-semibold" style="color: var(--text-sub);">' + msg + '</p>' + '<p class="text-[11px] mt-1" style="color: var(--text-muted);">轻触此处返回黑胶唱片视图</p>' + '</div>';
    return;
  }
  var transArr = getActiveLyricTranslationArray(track);
  var idx = Math.max(0, state.activeLyricIndex);
  if (singleLine) {
    singleLine.textContent = lyrics[idx] ? lyrics[idx].text : lyrics[0].text;
  }
  if (singleTrans) {
    var curTrans = transArr && transArr[idx] ? transArr[idx] : '';
    singleTrans.textContent = curTrans;
    singleTrans.classList.toggle('hidden', !curTrans);
  }
  if (nextLine) {
    nextLine.textContent = lyrics[idx + 1] ? lyrics[idx + 1].text : '';
  }
  stage.innerHTML = lyrics.map(function (item, i) {
    var tSec = Number(item.time || 0).toFixed(2);
    var transText = transArr && transArr[i] ? String(transArr[i]).trim() : '';
    var transHtml = transText ? '<span class="lyric-line-trans" onclick="event.stopPropagation(); wakeLyricsControls(); seekToTime(' + tSec + ')">' + escapeHTML(transText) + '</span>' : '';
    return '<div class="lyric-line" data-lyric-idx="' + i + '">' + '<span class="lyric-line-text" onclick="event.stopPropagation(); wakeLyricsControls(); seekToTime(' + tSec + ')">' + escapeHTML(item.text) + '</span>' + transHtml + '</div>';
  }).join('');
  updateActiveLyricHighlight(true);
}
function getTrackLyricOffsetKey(track) {
  if (!track) return '';
  return normalizeMusicText((track.title || '') + '|' + (track.artist || '').split(/[\/,&、]/)[0]);
}
function getTrackLyricOffset(track) {
  var k = getTrackLyricOffsetKey(track);
  if (!k || !state.lyricOffsets) return 0;
  var v = Number(state.lyricOffsets[k] || 0);
  return isFinite(v) ? v : 0;
}
function updateLyricCalibrationUI() {
  var track = state.queue[state.currentIndex];
  var off = getTrackLyricOffset(track);
  var offEl = document.getElementById('lyricOffsetLabel');
  if (offEl) offEl.textContent = (off > 0 ? '+' : '') + off.toFixed(1) + 's';
  var modeEl = document.getElementById('lyricSweepModeLabel');
  if (modeEl) modeEl.textContent = state.lyricSweepMode === 'solid' ? '整行高亮' : '逐句渐进';
}
function adjustLyricOffset(delta) {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  nativeBridge.haptic('tick');
  wakeLyricsControls();
  var k = getTrackLyricOffsetKey(track);
  if (!k) return;
  state.lyricOffsets = state.lyricOffsets || {};
  var next = delta === 0 ? 0 : Math.max(-5, Math.min(5, Number((getTrackLyricOffset(track) + delta).toFixed(1))));
  if (next === 0) delete state.lyricOffsets[k];else state.lyricOffsets[k] = next;
  try {
    localStorage.setItem('joefree_lyric_offsets_v1', JSON.stringify(state.lyricOffsets));
  } catch (_) {}
  updateLyricCalibrationUI();
  updateActiveLyricHighlight(true);
  showMiniNotice(next === 0 ? '已恢复歌词原始时间轴' : '歌词已校准 ' + (next > 0 ? '提前 +' : '延后 ') + next.toFixed(1) + 's');
}
function toggleLyricSweepMode() {
  nativeBridge.haptic('tick');
  wakeLyricsControls();
  state.lyricSweepMode = state.lyricSweepMode === 'solid' ? 'vocal' : 'solid';
  try {
    localStorage.setItem('joefree_lyric_sweep_mode_v1', state.lyricSweepMode);
  } catch (_) {}
  updateLyricCalibrationUI();
  updateActiveLyricHighlight(true);
  showMiniNotice(state.lyricSweepMode === 'solid' ? '已切换为「整行清晰高亮」模式' : '已切换为「智能人声时长渐进」模式');
}

/* 人声实际演唱时长估算：避免短句后面接 10 秒间奏时渐变被拉长 5 倍显得“慢半拍”！ */
function estimateVocalDurationSec(text, gapSec) {
  var clean = String(text || '').trim();
  var cjkCount = (clean.match(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
  var enWords = (clean.replace(/[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/g, ' ').match(/[A-Za-z0-9']+/g) || []).length;
  var est = cjkCount * 0.28 + enWords * 0.36 + 0.55;
  var maxAllowed = Math.max(0.8, Math.min(gapSec * 0.92, 6.2));
  return Math.max(Math.min(1.15, maxAllowed), Math.min(est, maxAllowed));
}
function updateActiveLyricHighlight(instant) {
  var track = state.queue[state.currentIndex];
  if (!track || !Array.isArray(track.lyrics) || track.lyrics.length === 0) return;
  var t = Math.max(0, state.currentTime + getTrackLyricOffset(track));
  var newIdx = 0;
  for (var i = 0; i < track.lyrics.length; i++) {
    if (t >= track.lyrics[i].time) newIdx = i;else break;
  }
  if (newIdx === state.activeLyricIndex && !instant) return;
  state.activeLyricIndex = newIdx;
  var singleLine = document.getElementById('vinylSingleLyricLine');
  var singleTrans = document.getElementById('vinylSingleLyricTrans');
  var nextLine = document.getElementById('vinylNextLyricLine');
  var transArr = getActiveLyricTranslationArray(track);
  var isSolidMode = state.lyricSweepMode === 'solid';
  if (singleLine && track.lyrics[newIdx]) {
    singleLine.textContent = track.lyrics[newIdx].text;
    singleLine.classList.toggle('solid-highlight', isSolidMode);
    singleLine.style.setProperty('--lyric-pct', isSolidMode ? '100%' : '0%');
    if (!instant) {
      singleLine.classList.remove('lyric-line-shift');
      void singleLine.offsetWidth;
      singleLine.classList.add('lyric-line-shift');
    }
    // 同步当前行歌词到 vivo OriginOS 6 系统原生原子岛
    if (state.isPlaying && !isLyricMetaCreditLine(track.lyrics[newIdx].text)) {
      nativeBridge.updateLiveLyric(track.lyrics[newIdx].text);
    }
  }
  if (singleTrans) {
    var curTrans = transArr && transArr[newIdx] ? transArr[newIdx] : '';
    singleTrans.textContent = curTrans;
    singleTrans.classList.toggle('hidden', !curTrans);
  }
  if (nextLine) {
    nextLine.textContent = track.lyrics[newIdx + 1] ? track.lyrics[newIdx + 1].text : '';
  }
  var stage = document.getElementById('lyricsScrollStage');
  if (!stage) return;
  var nodes = stage.querySelectorAll('.lyric-line');
  nodes.forEach(function (node, idx) {
    var dist = Math.abs(idx - newIdx);
    node.classList.toggle('active', idx === newIdx);
    node.classList.toggle('solid-highlight', idx === newIdx && isSolidMode);
    node.classList.toggle('near', dist === 1);
    node.classList.toggle('far', dist >= 2);
    if (idx !== newIdx) {
      var sp = node.querySelector('.lyric-line-text');
      if (sp) sp.style.removeProperty('--lyric-pct');
    }
  });
  var activeNode = nodes[newIdx];
  if (activeNode && state.lyricsViewOpen && !lyricsUserTouchActive && Date.now() > lyricsUserScrollIntentUntil) {
    var targetTop = activeNode.offsetTop - stage.clientHeight * 0.34 + activeNode.clientHeight * 0.5;
    lyricsAutoScrollUntil = Date.now() + (instant ? 260 : 1150);
    stage.scrollTo({
      top: Math.max(0, targetTop),
      behavior: instant ? 'auto' : 'smooth'
    });
  }
  updateLyricSweepProgress();
}

/* 精准歌词扫色进度：优先逐字增强时间戳 -> 智能人声时长估测（杜绝间奏拖慢半拍）-> 可一键切整行高亮 */
function updateLyricSweepProgress() {
  var track = state.queue[state.currentIndex];
  if (!track || !Array.isArray(track.lyrics) || track.lyrics.length === 0) return;
  var idx = state.activeLyricIndex;
  if (idx < 0 || !track.lyrics[idx]) return;
  var singleLine = document.getElementById('vinylSingleLyricLine');
  if (state.lyricSweepMode === 'solid') {
    if (singleLine) singleLine.style.setProperty('--lyric-pct', '100%');
    if (state.lyricsViewOpen) {
      var activeText = document.querySelector('#lyricsScrollStage .lyric-line.active .lyric-line-text');
      if (activeText) activeText.style.setProperty('--lyric-pct', '100%');
    }
    return;
  }
  var lineObj = track.lyrics[idx];
  var calibratedT = Math.max(0, state.currentTime + getTrackLyricOffset(track));
  var startT = Number(lineObj.time || 0);
  var nextT = track.lyrics[idx + 1] ? Number(track.lyrics[idx + 1].time) : Math.max(startT + 3.5, state.duration || startT + 4);
  var gapSpan = Math.max(0.6, nextT - startT);
  var pct = 0;
  if (Array.isArray(lineObj.words) && lineObj.words.length >= 2) {
    // 真正逐字增强时间戳精准插值
    var totalChars = lineObj.words.reduce(function (s, w) {
      return s + (w.text ? w.text.length : 1);
    }, 0) || 1;
    var passedChars = 0;
    for (var i = 0; i < lineObj.words.length; i++) {
      var w = lineObj.words[i];
      var wNextT = lineObj.words[i + 1] ? lineObj.words[i + 1].time : nextT;
      var wLen = w.text ? w.text.length : 1;
      if (calibratedT >= wNextT) {
        passedChars += wLen;
      } else if (calibratedT >= w.time) {
        var wSpan = Math.max(0.08, wNextT - w.time);
        passedChars += wLen * Math.max(0, Math.min(1, (calibratedT - w.time) / wSpan));
        break;
      } else {
        break;
      }
    }
    pct = Math.max(0, Math.min(100, passedChars / totalChars * 100));
  } else {
    // 行级 LRC 采用人声演唱时长估算 + 轻缓声乐曲线，唱完即满格，绝不拖到下一段间奏！
    var vocalDur = estimateVocalDurationSec(lineObj.text, gapSpan);
    var rawP = Math.max(0, Math.min(1, (calibratedT - startT) / vocalDur));
    var smoothP = rawP * 0.68 + (0.5 - 0.5 * Math.cos(Math.PI * rawP)) * 0.32;
    pct = smoothP * 100;
  }
  var pctStr = pct.toFixed(1) + '%';
  if (singleLine) singleLine.style.setProperty('--lyric-pct', pctStr);
  if (state.lyricsViewOpen) {
    var _activeText = document.querySelector('#lyricsScrollStage .lyric-line.active .lyric-line-text');
    if (_activeText) _activeText.style.setProperty('--lyric-pct', pctStr);
  }
}
var loadTrackToken = 0;
function syncQueueToNativeService() {
  try {
    if (nativeBridge.canUseNativeExoPlayer() && Array.isArray(state.queue) && state.queue.length > 0) {
      nativeBridge.syncNativeQueue(state.queue, state.currentIndex, state.playMode, state.accounts, state.preferredQuality);
    }
  } catch (_) {}
}
function resetRootScrollOffsets() {
  try {
    if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollLeft = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
      document.body.scrollLeft = 0;
    }
    var appRoot = document.getElementById('appRoot');
    if (appRoot) {
      appRoot.scrollTop = 0;
      appRoot.scrollLeft = 0;
    }
    var outer = document.querySelector('.outer-stage');
    if (outer) {
      outer.scrollTop = 0;
      outer.scrollLeft = 0;
    }
  } catch (_) {}
}
function scrollChildToCenter(container, row, smooth) {
  if (!container || !row) return;
  try {
    var cRect = container.getBoundingClientRect();
    var rRect = row.getBoundingClientRect();
    if (!cRect || cRect.height <= 0) return;
    var delta = rRect.top - cRect.top - (cRect.height - rRect.height) / 2;
    var maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
    var targetTop = Math.max(0, Math.min(maxTop, container.scrollTop + delta));
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({
        top: targetTop,
        behavior: smooth ? 'smooth' : 'auto'
      });
    } else {
      container.scrollTop = targetTop;
    }
    resetRootScrollOffsets();
  } catch (_) {}
}
function loadAndPlayCurrent(_x41, _x42, _x43) {
  return _loadAndPlayCurrent.apply(this, arguments);
}
function _loadAndPlayCurrent() {
  _loadAndPlayCurrent = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee69(autoPlay, slideDir, resumeTimeSec) {
    var track, myToken, initialSec, willStayNative, url, cmdSeq, started, _applyOnce, badHost, retryUrl, retrySeq, started2, _t65, _t66, _t67;
    return _regenerator().w(function (_context70) {
      while (1) switch (_context70.p = _context70.n) {
        case 0:
          track = state.queue[state.currentIndex];
          if (track) {
            _context70.n = 1;
            break;
          }
          return _context70.a(2);
        case 1:
          applyUserPinToTrack(track);
          myToken = ++loadTrackToken;
          recordPlayTransitionSignal();
          recordRecentTrack(track);
          initialSec = typeof resumeTimeSec === 'number' && isFinite(resumeTimeSec) && resumeTimeSec > 0 ? resumeTimeSec : 0;
          state.currentTime = initialSec;
          state.trackStartTimestamp = Date.now();
          willStayNative = !!(autoPlay && nativeBridge.canUseNativeExoPlayer() && !track.isLocal);
          state.nativeExoActive = willStayNative;
          synthEngine.stop();
          audioEl.pause();
          audioEl.removeAttribute('src');
          try {
            audioEl.load();
          } catch (_) {}
          // 切歌保活：留在原生 ExoPlayer 续播时不先发送 ACTION_STOP（避免中途退出前台服务导致锁屏被杀！）
          if (!willStayNative) {
            nativeBridge.stopNative();
          }
          syncQueueToNativeService();
          syncTrackMetaToUI(slideDir);
          fetchRealLyricsIfNeeded(track);
          if (autoPlay) {
            _context70.n = 2;
            break;
          }
          setPlayingState(false);
          return _context70.a(2);
        case 2:
          setPlayingState(true);
          _context70.n = 3;
          return hydrateTrackAudioIfNeeded(track, false);
        case 3:
          url = _context70.v;
          if (!(myToken !== loadTrackToken || state.queue[state.currentIndex] !== track || !state.isPlaying)) {
            _context70.n = 4;
            break;
          }
          return _context70.a(2);
        case 4:
          if (track._autoHealedNotice) {
            showMiniNotice(track._autoHealedNotice);
            track._autoHealedNotice = '';
          }
          syncTrackMetaToUI();
          if (!url) {
            _context70.n = 21;
            break;
          }
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url))) {
            _context70.n = 6;
            break;
          }
          syncQueueToNativeService();
          cmdSeq = ++playbackCommandSeq;
          lastCommandWallMs = Date.now();
          _context70.n = 5;
          return nativeBridge.playNativeTrack(track, url, initialSec, state.actualGain, cmdSeq);
        case 5:
          started = _context70.v;
          if (!started) {
            _context70.n = 6;
            break;
          }
          state.nativeExoActive = true;
          state.nativeExoErrored = false;
          state.nativeExoEnded = false;
          state.nativeExoStalled = false;
          lastNativeConfirmPlayingTs = Date.now();
          lastRealProgressPosMs = -1;
          lastRealProgressWallMs = 0;
          crossfadePreloadedForTrackId = '';
          nativeBridge.setPlayMode(state.playMode);
          // 即使关闭 AutoMix，也在起播 2.2s 后提前把下一首预加载进原生副 Deck，彻底解决后台/息屏播完一首就停！
          setTimeout(function () {
            if (state.nativeExoActive && state.isPlaying && state.queue[state.currentIndex] === track && !state.sleepTimerStopAfterTrack && state.playMode !== 'one') {
              preloadNextTrackForCrossfade();
            }
          }, 2200);
          return _context70.a(2);
        case 6:
          audioEl.muted = false;
          audioEl.volume = state.actualGain;
          ensureWebAudioAnalyserForUrl(url);
          audioEl.src = url;
          _context70.p = 7;
          _context70.n = 8;
          return audioEl.play();
        case 8:
          resumeWebAudioIfSuspended();
          if (initialSec > 1 && isFinite(audioEl.duration) && initialSec < audioEl.duration - 1) {
            try {
              audioEl.currentTime = initialSec;
            } catch (_) {}
          } else if (initialSec > 1) {
            _applyOnce = function applyOnce() {
              if (isFinite(audioEl.duration) && initialSec < audioEl.duration - 1) {
                try {
                  audioEl.currentTime = initialSec;
                } catch (_) {}
              }
              audioEl.removeEventListener('loadedmetadata', _applyOnce);
            };
            audioEl.addEventListener('loadedmetadata', _applyOnce);
          }
          updateMediaSessionPositionState(true);
          nativeBridge.setPlaybackState(true, state.currentTime, state.duration);
          return _context70.a(2);
        case 9:
          _context70.p = 9;
          _t65 = _context70.v;
          if (!audioEl.hasAttribute('crossorigin')) {
            _context70.n = 13;
            break;
          }
          try {
            badHost = new URL(url).hostname.toLowerCase();
            webAudioCorsFailedHosts[badHost] = true;
          } catch (_) {}
          if (webAudioSourceNode) {
            _context70.n = 13;
            break;
          }
          audioEl.removeAttribute('crossorigin');
          audioEl.src = url;
          _context70.p = 10;
          _context70.n = 11;
          return audioEl.play();
        case 11:
          updateMediaSessionPositionState(true);
          nativeBridge.setPlaybackState(true, state.currentTime, state.duration);
          return _context70.a(2);
        case 12:
          _context70.p = 12;
          _t66 = _context70.v;
        case 13:
          if (track.provider) {
            track._failedProviders = track._failedProviders || {};
            track._failedProviders[track.provider] = true;
          }
          track.audioUrl = '';
          _context70.n = 14;
          return hydrateTrackAudioIfNeeded(track, true);
        case 14:
          retryUrl = _context70.v;
          if (!(myToken !== loadTrackToken || state.queue[state.currentIndex] !== track || !state.isPlaying)) {
            _context70.n = 15;
            break;
          }
          return _context70.a(2);
        case 15:
          if (!retryUrl) {
            _context70.n = 21;
            break;
          }
          syncTrackMetaToUI();
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(retryUrl))) {
            _context70.n = 17;
            break;
          }
          retrySeq = ++playbackCommandSeq;
          lastCommandWallMs = Date.now();
          _context70.n = 16;
          return nativeBridge.playNativeTrack(track, retryUrl, initialSec, state.actualGain, retrySeq);
        case 16:
          started2 = _context70.v;
          if (!started2) {
            _context70.n = 17;
            break;
          }
          state.nativeExoActive = true;
          state.nativeExoErrored = false;
          state.nativeExoEnded = false;
          state.nativeExoStalled = false;
          lastRealProgressPosMs = -1;
          lastRealProgressWallMs = 0;
          return _context70.a(2);
        case 17:
          audioEl.muted = false;
          audioEl.volume = state.actualGain;
          ensureWebAudioAnalyserForUrl(retryUrl);
          audioEl.src = retryUrl;
          _context70.p = 18;
          _context70.n = 19;
          return audioEl.play();
        case 19:
          resumeWebAudioIfSuspended();
          updateMediaSessionPositionState(true);
          nativeBridge.setPlaybackState(true, state.currentTime, state.duration);
          return _context70.a(2);
        case 20:
          _context70.p = 20;
          _t67 = _context70.v;
        case 21:
          showMiniNotice('在线音源暂忙，已启用本地合成保底播放');
          synthEngine.start(initialSec, track.duration || 180);
          updateMediaSessionPositionState(true);
        case 22:
          return _context70.a(2);
      }
    }, _callee69, null, [[18, 20], [10, 12], [7, 9]]);
  }));
  return _loadAndPlayCurrent.apply(this, arguments);
}
function setPlayingState(playing) {
  state.isPlaying = playing;
  animatePlayPauseMorph(playing);
  var locateFab = document.getElementById('locatePlayingFab');
  if (locateFab) locateFab.classList.toggle('is-playing', !!playing);
  renderAllLists();
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch (_) {}
  }
  updateMediaSessionPositionState(true);
  nativeBridge.setPlaybackState(playing, state.currentTime, state.duration);
}
var lastNativeConfirmPlayingTs = 0;
var playResumeWatchdog = null;
var playbackCommandSeq = 0;
var lastCommandWallMs = 0;
var lastNativeSeqSeen = 0;
var lastRealProgressPosMs = -1;
var lastRealProgressWallMs = 0;
var rehydrateInFlightTrackId = '';
var lastRehydrateWallMs = 0;
function rehydrateCurrentTrackPlayback(resumeSec, reason) {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  var now = Date.now();
  if (rehydrateInFlightTrackId === track.id && now - lastRehydrateWallMs < 2600) {
    return;
  }
  rehydrateInFlightTrackId = track.id;
  lastRehydrateWallMs = now;
  if (playResumeWatchdog) {
    clearTimeout(playResumeWatchdog);
    playResumeWatchdog = null;
  }
  state.nativeExoErrored = false;
  state.nativeExoEnded = false;
  state.nativeExoStalled = false;
  // 将卡顿/报错的失效直链拉黑（避免 B 站同一死镜像反复重试转圈），再让解析器无缝切换备用镜像或下一完整源！
  if (!track.isLocal) {
    if (track.audioUrl) {
      track._deadUrls = track._deadUrls || {};
      track._deadUrls[track.audioUrl] = true;
    }
    track._failedProviders = {};
    track.audioUrl = '';
  }
  var safeResume = typeof resumeSec === 'number' && isFinite(resumeSec) && resumeSec > 0 ? resumeSec : 0;
  loadAndPlayCurrent(true, '', safeResume).finally(function () {
    if (rehydrateInFlightTrackId === track.id) rehydrateInFlightTrackId = '';
  });
}
function triggerApplePlayButtonSpring(fromFullMainBtn) {
  var ids = fromFullMainBtn ? ['fullPlayMainBtn', 'miniPlayPauseBtn'] : ['miniPlayPauseBtn', 'fullPlayMainBtn'];
  ids.forEach(function (id) {
    var btn = document.getElementById(id);
    if (!btn) return;
    btn.classList.remove('pulsing');
    void btn.offsetWidth;
    btn.classList.add('pulsing');
    clearTimeout(btn._pulseCleanTimer);
    btn._pulseCleanTimer = setTimeout(function () {
      btn.classList.remove('pulsing');
    }, 460);
    try {
      btn.blur();
    } catch (_) {}
  });
}
function togglePlayPause(fromFullMainBtn) {
  nativeBridge.haptic('click');
  triggerApplePlayButtonSpring(fromFullMainBtn);
  var track = state.queue[state.currentIndex];
  if (!track) return;
  if (playResumeWatchdog) {
    clearTimeout(playResumeWatchdog);
    playResumeWatchdog = null;
  }
  var cmdSeq = ++playbackCommandSeq;
  lastCommandWallMs = Date.now();
  if (state.isPlaying) {
    if (state.nativeExoActive) {
      nativeBridge.setNativePlaying(false, cmdSeq);
    } else if (audioEl.src && !synthEngine.active && isFinite(audioEl.currentTime)) {
      state.currentTime = audioEl.currentTime;
    }
    audioEl.pause();
    synthEngine.stop();
    setPlayingState(false);
    persistUserVault();
  } else {
    // 人工点击播放时重置临时断网/切 VPN 导致的音源失败标记，绝不让按钮变成死键
    if (!track.isLocal && (state.nativeExoErrored || state.nativeExoStalled || !track.audioUrl)) {
      track._failedProviders = {};
    }
    if (state.nativeExoActive && track.audioUrl && !state.nativeExoErrored && !state.nativeExoEnded && !state.nativeExoStalled) {
      var clickWall = Date.now();
      var resumeAt = state.currentTime || 0;
      var startPosMsSnapshot = lastRealProgressPosMs;
      setPlayingState(true);
      nativeBridge.setNativePlaying(true, cmdSeq).then(function (res) {
        if (res && res.serviceAlive === false && state.isPlaying && state.queue[state.currentIndex] === track && playbackCommandSeq === cmdSeq) {
          state.nativeExoActive = false;
          rehydrateCurrentTrackPlayback(resumeAt, 'service-dead');
        }
      });
      // 真实进度推进看门狗（2.8s）：不再轻信 STATE_BUFFERING 假在线，必须检测到真实播放进度推进，否则自动刷新直链原位续播！
      playResumeWatchdog = setTimeout(function () {
        playResumeWatchdog = null;
        var actuallyAdvanced = lastRealProgressWallMs > clickWall && lastRealProgressPosMs !== startPosMsSnapshot;
        if (state.isPlaying && state.nativeExoActive && !actuallyAdvanced && state.queue[state.currentIndex] === track && playbackCommandSeq === cmdSeq) {
          rehydrateCurrentTrackPlayback(resumeAt, 'progress-watchdog');
        }
      }, 2800);
    } else if (state.nativeExoActive && (state.nativeExoErrored || state.nativeExoEnded || state.nativeExoStalled || !track.audioUrl)) {
      var restartPos = state.nativeExoEnded ? 0 : state.currentTime || 0;
      rehydrateCurrentTrackPlayback(restartPos, 'recover-click');
    } else if (audioEl.src && track.audioUrl && audioEl.src === track.audioUrl && !synthEngine.active && !audioEl.error && audioEl.networkState !== 3) {
      audioEl.muted = false;
      audioEl.volume = state.actualGain;
      if (isFinite(audioEl.currentTime) && Math.abs(audioEl.currentTime - state.currentTime) > 1.2 && state.currentTime > 0) {
        try {
          audioEl.currentTime = state.currentTime;
        } catch (_) {}
      }
      setPlayingState(true);
      resumeWebAudioIfSuspended();
      audioEl.play().catch(function () {
        rehydrateCurrentTrackPlayback(state.currentTime || 0, 'web-audio-recover');
      });
    } else {
      rehydrateCurrentTrackPlayback(state.currentTime || 0, 'fresh-load');
    }
  }
}
function seekToTime(sec) {
  var clamped = Math.max(0, Math.min(state.duration || 30, sec));
  state.currentTime = clamped;
  if (state.nativeExoActive) {
    nativeBridge.seekNativeTo(clamped);
  } else if (audioEl.src && !synthEngine.active && isFinite(audioEl.duration)) {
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

/* 真随机洗牌袋（Fisher-Yates 无重复队列）：让随机播放与列表循环一样能提前 14 秒精准预加载下一首实现无缝智能过渡！ */
var shuffleBagQueue = [];
var plannedShuffleNextIdx = -1;
var playHistoryStack = [];
function refillShuffleBag(excludeIdx) {
  var len = state.queue ? state.queue.length : 0;
  if (len <= 1) {
    shuffleBagQueue = [];
    return;
  }
  var arr = [];
  for (var i = 0; i < len; i++) {
    if (i !== excludeIdx) arr.push(i);
  }
  for (var _i = arr.length - 1; _i > 0; _i--) {
    var j = Math.floor(Math.random() * (_i + 1));
    var tmp = arr[_i];
    arr[_i] = arr[j];
    arr[j] = tmp;
  }
  shuffleBagQueue = arr;
}
function peekNextShuffleIndex() {
  var len = state.queue ? state.queue.length : 0;
  if (len <= 1) return -1;
  if (plannedShuffleNextIdx >= 0 && plannedShuffleNextIdx < len && plannedShuffleNextIdx !== state.currentIndex) {
    return plannedShuffleNextIdx;
  }
  if (!shuffleBagQueue.length) refillShuffleBag(state.currentIndex);
  while (shuffleBagQueue.length) {
    var cand = shuffleBagQueue.shift();
    if (cand >= 0 && cand < len && cand !== state.currentIndex) {
      plannedShuffleNextIdx = cand;
      return cand;
    }
  }
  var fallback = (state.currentIndex + 1) % len;
  plannedShuffleNextIdx = fallback;
  return fallback;
}
function playNextTrack(manual) {
  if (!state.queue.length) return;
  if (manual) touchSleepInteractionActivity();
  // 若开启了「播完本曲自动定时关闭」，自然播完时自动温和停止
  if (!manual && state.sleepTimerStopAfterTrack) {
    state.sleepTimerStopAfterTrack = false;
    state.sleepTimerMode = 0;
    updateSleepTimerUI();
    audioEl.pause();
    synthEngine.stop();
    setPlayingState(false);
    showMiniNotice('已播完本曲，定时自动暂停');
    return;
  }
  if (!manual && state.playMode === 'one') {
    seekToTime(0);
    if (audioEl.src && !synthEngine.active) {
      audioEl.play().catch(function () {});
    }
    return;
  }
  var prevIdx = state.currentIndex;
  if (prevIdx >= 0 && prevIdx < state.queue.length) {
    playHistoryStack.push(prevIdx);
    if (playHistoryStack.length > 30) playHistoryStack.shift();
  }
  if (state.playMode === 'shuffle' && state.queue.length > 1) {
    var nextIdx = peekNextShuffleIndex();
    plannedShuffleNextIdx = -1;
    state.currentIndex = nextIdx >= 0 ? nextIdx : (state.currentIndex + 1) % state.queue.length;
  } else {
    plannedShuffleNextIdx = -1;
    state.currentIndex = (state.currentIndex + 1) % state.queue.length;
  }
  loadAndPlayCurrent(true, 'next');
}
function playPrevTrack() {
  if (!state.queue.length) return;
  plannedShuffleNextIdx = -1;
  crossfadePreloadedForTrackId = '';
  // 真正的上一首：不再先归零进度条，直接切回上一曲（随机模式下优先回溯真实听歌历史）
  if (state.playMode === 'shuffle' && playHistoryStack.length > 0) {
    var histIdx = playHistoryStack.pop();
    if (histIdx >= 0 && histIdx < state.queue.length && histIdx !== state.currentIndex) {
      state.currentIndex = histIdx;
      loadAndPlayCurrent(true, 'prev');
      return;
    }
  }
  state.currentIndex = (state.currentIndex - 1 + state.queue.length) % state.queue.length;
  loadAndPlayCurrent(true, 'prev');
}
function playTrackFromList(listType, idx) {
  var sourceArr = state.discoverList;
  if (listType === 'search-filtered') {
    sourceArr = state.activeSearchViewList && state.activeSearchViewList.length ? state.activeSearchViewList : state.searchResults;
  } else if (listType === 'search') {
    sourceArr = state.searchResults;
  } else if (listType === 'playlist' && state.activePlaylistDetail) {
    sourceArr = state.activePlaylistDetail.tracks || [];
  }
  var picked = sourceArr[idx];
  if (!picked) return;

  // 彻底修复队列错乱：无论是推荐列表、搜索结果还是歌单/歌手页，点击播放即以当前所看列表为播放队列，下一首永远是本列表的下一首！
  if (sourceArr.length > 0) {
    state.queue = sourceArr.map(function (t) {
      return Object.assign({}, t);
    });
    state.currentIndex = idx;
    shuffleBagQueue = [];
    plannedShuffleNextIdx = -1;
    crossfadePreloadedForTrackId = '';
  }
  loadAndPlayCurrent(true, 'next');
}
function playQueueIndex(idx) {
  if (idx < 0 || idx >= state.queue.length) return;
  plannedShuffleNextIdx = -1;
  crossfadePreloadedForTrackId = '';
  state.currentIndex = idx;
  loadAndPlayCurrent(true);
}
function removeQueueTrack(idx) {
  if (state.queue.length <= 1) return;
  state.queue.splice(idx, 1);
  shuffleBagQueue = [];
  plannedShuffleNextIdx = -1;
  crossfadePreloadedForTrackId = '';
  if (state.currentIndex >= state.queue.length) {
    state.currentIndex = 0;
  }
  syncTrackMetaToUI();
  syncQueueToNativeService();
}
audioEl.addEventListener('loadedmetadata', function () {
  var track = state.queue[state.currentIndex];
  if (track && isFinite(audioEl.duration) && audioEl.duration > 0) {
    var loadedDur = Math.round(audioEl.duration);
    // 智能 30 秒 VIP 试听自动识破与跨源原唱纠偏：原曲 >75 秒但实际只返回 18~42 秒片段时自动切全曲真原唱！
    if (!track.isLocal && !track.isPreview && !track._trialHealedOnce && loadedDur >= 18 && loadedDur <= 42 && Number(track.originDuration || 0) >= 75) {
      track._trialHealedOnce = true;
      track._deadUrls = track._deadUrls || {};
      if (track.audioUrl) track._deadUrls[track.audioUrl] = true;
      track._failedProviders = track._failedProviders || {};
      if (track.provider) track._failedProviders[track.provider] = true;
      track.audioUrl = '';
      audioEl.pause();
      hydrateTrackAudioIfNeeded(track, true).then(function (fullUrl) {
        if (fullUrl && state.queue[state.currentIndex] === track && state.isPlaying) {
          syncTrackMetaToUI();
          audioEl.src = fullUrl;
          audioEl.play().catch(function () {});
        }
      }).catch(function () {});
      return;
    }
    track.duration = loadedDur;
    if (track.duration > 40) {
      track.originDuration = track.duration;
      track.isPreview = false;
    }
    state.duration = audioEl.duration;
    document.getElementById('seekTotalTime').textContent = formatTime(state.duration);
    renderAllLists();
    updateMediaSessionPositionState(true);
    // 拿到真实音频总时长后立刻推送给原生 Media3 SimpleBasePlayer，确保锁屏和通知中心显示完整进度条
    nativeBridge.setPlaybackState(state.isPlaying, audioEl.currentTime || state.currentTime, state.duration);
  }
});
var audioErrorRetryingId = '';
audioEl.addEventListener('error', function () {
  var track = state.queue[state.currentIndex];
  if (!track || !state.isPlaying || track.isLocal || synthEngine.active) return;
  if (audioErrorRetryingId === track.id) return;
  audioErrorRetryingId = track.id;
  if (track.provider) {
    track._failedProviders = track._failedProviders || {};
    track._failedProviders[track.provider] = true;
  }
  track.audioUrl = '';
  hydrateTrackAudioIfNeeded(track, true).then(function (nextUrl) {
    audioErrorRetryingId = '';
    if (state.queue[state.currentIndex] !== track || !state.isPlaying) return;
    if (nextUrl) {
      syncTrackMetaToUI();
      audioEl.muted = false;
      audioEl.volume = state.actualGain;
      audioEl.src = nextUrl;
      audioEl.play().catch(function () {
        synthEngine.start(0, track.duration || 180);
      });
    } else {
      synthEngine.start(0, track.duration || 180);
    }
  }).catch(function () {
    audioErrorRetryingId = '';
  });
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
function updateMediaSession(_x44) {
  return _updateMediaSession.apply(this, arguments);
}
function _updateMediaSession() {
  _updateMediaSession = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee70(track) {
    var nativeArtwork, artworkList, _t68;
    return _regenerator().w(function (_context71) {
      while (1) switch (_context71.n) {
        case 0:
          if (track) {
            _context71.n = 1;
            break;
          }
          return _context71.a(2);
        case 1:
          if (!(track.cover && /^https?:\/\//.test(track.cover))) {
            _context71.n = 2;
            break;
          }
          _t68 = track.cover;
          _context71.n = 4;
          break;
        case 2:
          _context71.n = 3;
          return buildRasterArtworkDataUrl(track.cover, track.tint);
        case 3:
          _t68 = _context71.v;
        case 4:
          nativeArtwork = _t68;
          nativeBridge.syncTrack(track, nativeArtwork);

          // 原生 Android 由 Media3 ExoPlayer + MediaSessionService 统一接管系统媒体会话，禁止 WebView 注册重复的竞争会话
          if (!nativeBridge.canUseNativeExoPlayer()) {
            _context71.n = 5;
            break;
          }
          return _context71.a(2);
        case 5:
          if ('mediaSession' in navigator) {
            _context71.n = 6;
            break;
          }
          return _context71.a(2);
        case 6:
          try {
            artworkList = [];
            if (track.cover && /^https?:\/\//.test(track.cover)) {
              artworkList.push({
                src: track.cover,
                sizes: '500x500',
                type: 'image/jpeg'
              });
            } else if (nativeArtwork) {
              artworkList.push({
                src: nativeArtwork,
                sizes: '256x256',
                type: 'image/png'
              });
            }
            navigator.mediaSession.metadata = new MediaMetadata({
              title: track.title,
              artist: track.artist,
              album: track.album || 'JoeFree Music',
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
        case 7:
          return _context71.a(2);
      }
    }, _callee70);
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
  var isArtwork = state.coverStyle === 'artwork';
  var degStr = isArtwork ? 'none' : 'rotate(' + state.vinylAngle.toFixed(2) + 'deg)';
  var miniRotor = document.getElementById('miniVinylRotor');
  var fullRotor = document.getElementById('fullVinylRotor');
  var colRotor = document.getElementById('collapsedVinylRotor');
  if (miniRotor) miniRotor.style.transform = degStr;
  if (fullRotor) fullRotor.style.transform = degStr;
  if (colRotor) colRotor.style.transform = degStr;
}
var listeningSecAccum = 0;
var lastListeningStatsFlushTs = 0;
function trackRealOnlineListeningSec(elapsedSec) {
  if (!state.isPlaying || state.nativeExoBuffering || state.nativeExoStalled) return;
  listeningSecAccum += elapsedSec;
  if (listeningSecAccum >= 1.0) {
    var whole = Math.floor(listeningSecAccum);
    listeningSecAccum -= whole;
    ensureListeningStatsSchema();
    var todayKey = getLocalDateKey();
    state.listeningStats.dailySeconds[todayKey] = Number(state.listeningStats.dailySeconds[todayKey] || 0) + whole;
    var h = new Date().getHours();
    state.listeningStats.hourBuckets[h] = Number(state.listeningStats.hourBuckets[h] || 0) + whole;
    var curTrack = state.queue[state.currentIndex];
    if (curTrack && curTrack.id) {
      var hasTodayEntry = state.listeningStats.playLog.some(function (e) {
        return e && e.id === curTrack.id && (e.dateKey || getLocalDateKey(e.ts)) === todayKey;
      });
      if (!hasTodayEntry) {
        recordListeningPlayEvent(curTrack);
      }
      if (state.listeningStats.playLog.length > 0 && state.listeningStats.playLog[0].id === curTrack.id) {
        state.listeningStats.playLog[0].sec = Number(state.listeningStats.playLog[0].sec || 0) + whole;
      }
    }
    updateMineListeningInsightTiles();
    refreshOpenFootprintLive();
    var nowWall = Date.now();
    if (nowWall - lastListeningStatsFlushTs >= 15000) {
      lastListeningStatsFlushTs = nowWall;
      persistUserVault();
    }
  }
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

  // 每帧零开销单源状态和解：杜绝底部胶囊或全屏播放按钮与真实播放态脱节（图一播放态误显 ▶ 彻底根除）
  reconcilePlayPauseIconDom();
  if (state.isPlaying) {
    trackRealOnlineListeningSec(elapsedSec);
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
      } else if (state.nativeExoActive) {
        // 仅在 ExoPlayer 真正出声且未缓冲时插值推进时钟，彻底消除缓冲期歌词抢跑半拍又回弹的问题！
        if (!state.nativeExoBuffering) {
          state.currentTime = Math.min(state.duration || 999, state.currentTime + elapsedSec);
        }
      } else if (audioEl.src && !audioEl.paused) {
        state.currentTime = audioEl.currentTime || 0;
        if (isFinite(audioEl.duration) && audioEl.duration > 0) {
          state.duration = audioEl.duration;
        }
      }
    }
  }
  var ratio = state.duration > 0 ? Math.max(0, Math.min(1, state.currentTime / state.duration)) : 0;
  var dashVal = (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2);
  var miniCircle = document.getElementById('miniProgressCircle');
  if (miniCircle) miniCircle.style.strokeDashoffset = dashVal;
  var colCircle = document.getElementById('collapsedProgressCircle');
  if (colCircle) colCircle.style.strokeDashoffset = dashVal;
  if (!state.isScrubbing) {
    var pct = (ratio * 100).toFixed(3) + '%';
    var fill = document.getElementById('smoothSeekFill');
    var thumb = document.getElementById('smoothSeekThumb');
    if (fill) fill.style.width = pct;
    if (thumb) thumb.style.left = pct;
    var curEl = document.getElementById('seekCurrentTime');
    if (curEl) curEl.textContent = formatTime(state.currentTime);
  }
  if (state.isPlaying) {
    updateActiveLyricHighlight(false);
    updateLyricSweepProgress();
    updateMediaSessionPositionState(false);
  } else {
    updateLyricSweepProgress();
  }

  // 歌词全屏沉浸态（底栏自动隐藏后）· 渲染图二高阶升级版双层实时音频跃动波浪
  if (state.fullPlayerOpen && state.lyricsViewOpen && state.lyricsImmersiveHidden && state.lyricsSpectrumEnabled) {
    renderLyricsSpectrumFrame(now);
  }
}

/* =========================================================================
   真·低/中/高频独立响应声波仪表（左 40Hz 低鼓 → 中 人声 → 右 16kHz 高频镲片）
   - 接入滚动峰值 AGC（自动增益控制），轻柔民谣与重低音电子都能鲜明起伏，绝不再压成固定小山丘！
   - 可在播放页「更多操作」里一键开启 / 关闭并持久化保存
   ========================================================================= */
var SPECTRUM_BAR_COUNT = 56;
var liveNativeBands = new Float32Array(16);
var lastNativeSpectrumTs = 0;
var spectrumAgcPeak = 0.55;
var spectrumFrontBars = new Float32Array(SPECTRUM_BAR_COUNT);
var spectrumPeakDots = new Float32Array(SPECTRUM_BAR_COUNT);
var spectrumPeakVel = new Float32Array(SPECTRUM_BAR_COUNT);
var spectrumPrevBands = new Float32Array(16);
var spectrumCanvasDpr = 0;
var liveNativeRmsDb = -24;
function onNativeSpectrumFrame(evt) {
  if (!evt || !Array.isArray(evt.bands)) return;
  for (var i = 0; i < 16 && i < evt.bands.length; i++) {
    liveNativeBands[i] = Math.max(0, Math.min(1, Number(evt.bands[i] || 0)));
  }
  if (typeof evt.rmsDb === 'number' && isFinite(evt.rmsDb)) {
    liveNativeRmsDb = evt.rmsDb;
  }
  lastNativeSpectrumTs = performance.now();
}
function updateLyricsSpectrumToggleUI() {
  var wrap = document.getElementById('lyricsSpectrumWrap');
  var label = document.getElementById('lyricsSpectrumToggleLabel');
  var sw = document.getElementById('lyricsSpectrumSwitch');
  var on = state.lyricsSpectrumEnabled !== false;
  if (wrap) wrap.classList.toggle('spectrum-off', !on);
  if (sw) sw.classList.toggle('on', on);
  if (label) {
    label.textContent = on ? '已开启' : '已关闭';
  }
  if (typeof updatePersonalizeSummaryUI === 'function') {
    updatePersonalizeSummaryUI();
  }
}
function toggleLyricsSpectrum() {
  nativeBridge.haptic('tick');
  state.lyricsSpectrumEnabled = !state.lyricsSpectrumEnabled;
  try {
    localStorage.setItem('joefree_lyrics_spectrum_v1', state.lyricsSpectrumEnabled ? '1' : '0');
  } catch (_) {}
  updateLyricsSpectrumToggleUI();
  showMiniNotice(state.lyricsSpectrumEnabled ? '已开启歌词沉浸律动频谱（隐藏底栏后显示）' : '已关闭歌词沉浸律动频谱');
}

/* 桌面端真实音频节奏分析引擎（JOOX / 网易云 / iTunes CDN 均支持 ACAO:*，直连 Web Audio 1024 点实时 FFT！） */
var webAudioCtx = null;
var webAudioAnalyser = null;
var webAudioSourceNode = null;
var webAudioFreqData = null;
var webAudioReady = false;
var webAudioCorsFailedHosts = {};
function isCorsSafeAudioUrl(url) {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    var h = new URL(url).hostname.toLowerCase();
    if (webAudioCorsFailedHosts[h]) return false;
    return /(^|\.)(joox\.com|music\.126\.net|126\.net|itunes\.apple\.com|mzstatic\.com|127\.0\.0\.1|localhost)$/.test(h);
  } catch (_) {
    return false;
  }
}
function resumeWebAudioIfSuspended() {
  if (webAudioCtx && webAudioCtx.state === 'suspended') {
    webAudioCtx.resume().catch(function () {});
  }
}
function ensureWebAudioAnalyserForUrl(url) {
  if (nativeBridge.isNativeAndroid() || !audioEl) return false;
  if (!isCorsSafeAudioUrl(url)) {
    if (!webAudioSourceNode) audioEl.removeAttribute('crossorigin');
    return false;
  }
  audioEl.crossOrigin = 'anonymous';
  try {
    if (!webAudioCtx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      webAudioCtx = new AudioCtx();
    }
    if (!webAudioSourceNode) {
      webAudioSourceNode = webAudioCtx.createMediaElementSource(audioEl);
      webAudioAnalyser = webAudioCtx.createAnalyser();
      webAudioAnalyser.fftSize = 1024;
      webAudioAnalyser.smoothingTimeConstant = 0.66;
      webAudioAnalyser.minDecibels = -86;
      webAudioAnalyser.maxDecibels = -16;
      webAudioSourceNode.connect(webAudioAnalyser);
      webAudioAnalyser.connect(webAudioCtx.destination);
      webAudioFreqData = new Uint8Array(webAudioAnalyser.frequencyBinCount);
      webAudioReady = true;
    }
    resumeWebAudioIfSuspended();
    return true;
  } catch (_) {
    return false;
  }
}
function readWebAudioBands16(outBands) {
  if (!webAudioReady || !webAudioAnalyser || !webAudioFreqData || !state.isPlaying || audioEl.paused) {
    return 0;
  }
  resumeWebAudioIfSuspended();
  webAudioAnalyser.getByteFrequencyData(webAudioFreqData);
  var sampleRate = webAudioCtx.sampleRate || 44100;
  var binHz = sampleRate / webAudioAnalyser.fftSize;
  var minF = 42;
  var maxF = 11500;
  var logMin = Math.log(minF);
  var logMax = Math.log(maxF);
  var maxVal = 0;
  for (var b = 0; b < 16; b++) {
    var f0 = Math.exp(logMin + (logMax - logMin) * b / 16);
    var f1 = Math.exp(logMin + (logMax - logMin) * (b + 1) / 16);
    var i0 = Math.max(1, Math.floor(f0 / binHz));
    var i1 = Math.min(webAudioFreqData.length - 1, Math.max(i0, Math.ceil(f1 / binHz)));
    var sum = 0;
    var cnt = 0;
    for (var k = i0; k <= i1; k++) {
      sum += webAudioFreqData[k];
      cnt++;
    }
    // 对中高音做轻度人耳等响度补偿，避免只有中心鼓点在动
    var tilt = 1.0 + b / 15 * 0.42;
    var v = Math.min(1, (cnt ? sum / cnt : 0) / 255 * tilt);
    outBands[b] = v;
    if (v > maxVal) maxVal = v;
  }
  return maxVal;
}
function getTrackVisualizerProfile(track) {
  var key = track && (track.id || track.title + '|' + track.artist) || 'default';
  var h = 2166136261;
  for (var i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  var text = (track && track.title || '') + ' ' + (track && track.artist || '') + ' ' + (track && track.genre || '');
  var isChill = /chill|轻柔|晚安|钢琴|民谣|失眠|安静|夜|雨|泪|慢|ballad|acoustic/i.test(text);
  var isHighEnergy = /dj|rock|rap|hip|dance|electronic|edm|kpop|jpop|black|g-dragon|yoasobi|ado|摇滚|说唱|电音|燃/i.test(text);
  var baseBpm = isChill ? 66 + h % 18 : isHighEnergy ? 116 + h % 28 : 84 + h % 32;
  return {
    bpm: baseBpm,
    bassBias: isChill ? 0.55 : isHighEnergy ? 1.18 : 0.72 + (h >>> 4) % 45 / 100,
    midBias: isChill ? 0.95 : 0.76 + (h >>> 9) % 35 / 100,
    highBias: isChill ? 0.42 : isHighEnergy ? 1.12 : 0.55 + (h >>> 14) % 50 / 100,
    syncopation: (h >>> 19) % 4,
    phaseShift: (h >>> 22) % 314 / 100
  };
}
function renderLyricsSpectrumFrame(now) {
  if (!state.lyricsSpectrumEnabled) return;
  var canvas = document.getElementById('lyricsSpectrumCanvas');
  if (!canvas) return;
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  var cssW = canvas.clientWidth || 320;
  var cssH = canvas.clientHeight || 58;
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr) || spectrumCanvasDpr !== dpr) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    spectrumCanvasDpr = dpr;
  }
  var ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);
  var curTrack = state.queue && state.queue[state.currentIndex];
  var hasNativePcm = state.isPlaying && now - lastNativeSpectrumTs < 420;
  var activeColor = getComputedStyle(document.documentElement).getPropertyValue('--cover-tint').trim() || '#fa233b';
  var isLightTheme = state.theme === 'light';

  // 优先读取真实歌曲 FFT：手机端走 ExoPlayer 1024 点原生 PCM；桌面预览端走 Web Audio AnalyserNode！
  var bands16 = new Float32Array(16);
  var frameMax = 0.08;
  var usingRealAudio = false;
  if (hasNativePcm) {
    usingRealAudio = true;
    for (var b = 0; b < 16; b++) {
      bands16[b] = liveNativeBands[b];
      if (bands16[b] > frameMax) frameMax = bands16[b];
    }
  } else if (state.isPlaying && !state.nativeExoActive && !synthEngine.active) {
    var waMax = readWebAudioBands16(bands16);
    if (waMax > 0.025) {
      usingRealAudio = true;
      frameMax = waMax;
    }
  }
  var kickEnv = 0;
  var vocalFlux = 0;
  var trebleSpark = 0;
  if (usingRealAudio) {
    // 保留真实响度差异：提高 AGC 底线至 0.62 并叠加原生 RMS 能量门控，让轻柔民谣舒缓低伏、重鼓/副歌剧烈冲顶！
    if (frameMax > spectrumAgcPeak) {
      spectrumAgcPeak = spectrumAgcPeak * 0.42 + frameMax * 0.58;
    } else {
      spectrumAgcPeak = Math.max(0.62, spectrumAgcPeak * 0.994);
    }
    var rmsFactor = hasNativePcm ? Math.max(0.28, Math.min(1.15, (liveNativeRmsDb + 46) / 34)) : 1.0;
    var dLow = 0;
    var dMid = 0;
    var dHigh = 0;
    for (var _b = 0; _b < 16; _b++) {
      var diff = Math.max(0, bands16[_b] - spectrumPrevBands[_b]);
      spectrumPrevBands[_b] = bands16[_b];
      if (_b <= 3) dLow += diff;else if (_b <= 10) dMid += diff;else dHigh += diff;
    }
    var prevK = renderLyricsSpectrumFrame._kickEnv || 0;
    var prevM = renderLyricsSpectrumFrame._midEnv || 0;
    var prevH = renderLyricsSpectrumFrame._highEnv || 0;
    kickEnv = Math.max(dLow > 0.11 ? Math.min(1, dLow * 2.1) : 0, prevK * 0.80);
    vocalFlux = Math.max(dMid > 0.10 ? Math.min(1, dMid * 1.45) : 0, prevM * 0.84);
    trebleSpark = Math.max(dHigh > 0.08 ? Math.min(1, dHigh * 1.75) : 0, prevH * 0.78);
    renderLyricsSpectrumFrame._kickEnv = kickEnv;
    renderLyricsSpectrumFrame._midEnv = vocalFlux;
    renderLyricsSpectrumFrame._highEnv = trebleSpark;
    for (var _b2 = 0; _b2 < 16; _b2++) {
      var norm = Math.min(1, bands16[_b2] / spectrumAgcPeak * rmsFactor);
      var lift = _b2 <= 3 ? 1 + kickEnv * 0.42 : _b2 <= 10 ? 1 + vocalFlux * 0.26 : 1 + trebleSpark * 0.34;
      bands16[_b2] = Math.min(1, Math.pow(norm, 1.35) * lift);
    }
  } else if (state.isPlaying) {
    // 桌面浏览器跨域音频无法读 PCM 时的单曲指纹律动（每首歌独立 BPM/低鼓/人声/高频配比 + 歌词段落强弱，绝不千篇一律）
    var prof = getTrackVisualizerProfile(curTrack);
    var t = Number(state.currentTime || 0);
    var beatHz = prof.bpm / 60;
    var beatPhase = t * beatHz % 1;
    var barPhase = t * beatHz / 4 % 1;
    // 副歌/主歌自然起伏（按曲目进度呈现前奏渐起 → 副歌高潮 → 尾奏渐落）
    var dur = Math.max(30, Number(state.duration || 210));
    var songProg = Math.max(0, Math.min(1, t / dur));
    var sectionEnv = songProg < 0.08 ? 0.32 + songProg / 0.08 * 0.48 : songProg > 0.90 ? Math.max(0.22, 1 - (songProg - 0.90) / 0.10 * 0.78) : 0.68 + 0.32 * Math.sin(songProg * Math.PI * 5 + prof.phaseShift);
    var kickHit = Math.exp(-beatPhase * (prof.syncopation === 0 ? 7.5 : 9.2));
    var snareHit = Math.exp(-((beatPhase + 0.5) % 1 * 11.0)) * (prof.syncopation >= 2 ? 0.92 : 0.65);
    var hihatTick = Math.exp(-(t * beatHz * 2 % 1 * 14.0));
    kickEnv = Math.min(1, kickHit * prof.bassBias * sectionEnv);
    vocalFlux = Math.min(1, (0.35 + 0.65 * Math.abs(Math.sin(t * (1.8 + prof.syncopation * 0.5) + prof.phaseShift))) * prof.midBias * sectionEnv);
    trebleSpark = Math.min(1, (hihatTick * 0.65 + snareHit * 0.55) * prof.highBias * sectionEnv);
    for (var _b3 = 0; _b3 < 16; _b3++) {
      var val = 0.04;
      if (_b3 <= 3) {
        val = (0.14 + kickHit * 0.82) * prof.bassBias * (1 - _b3 * 0.08);
      } else if (_b3 <= 10) {
        var wave = 0.5 + 0.5 * Math.sin(t * (2.4 + _b3 * 0.42) + prof.phaseShift + barPhase * Math.PI * 2);
        val = (0.12 + wave * 0.56 + snareHit * 0.32) * prof.midBias;
      } else {
        var shimmer = 0.5 + 0.5 * Math.cos(t * (4.1 + _b3 * 0.75) + prof.phaseShift * 2);
        val = (0.06 + shimmer * 0.36 + hihatTick * 0.48) * prof.highBias;
      }
      bands16[_b3] = Math.max(0.03, Math.min(1, val * sectionEnv));
    }
  } else {
    renderLyricsSpectrumFrame._kickEnv = 0;
    renderLyricsSpectrumFrame._midEnv = 0;
    renderLyricsSpectrumFrame._highEnv = 0;
    for (var _b4 = 0; _b4 < 16; _b4++) {
      spectrumPrevBands[_b4] = 0;
      bands16[_b4] = 0.022;
    }
  }

  // 高辨识度全频段映射（低音重鼓中心发力 + 人声中频自然舒展 + 高频镲片灵动跳尖，不再强行压成同一座钟形山丘）
  var half = (SPECTRUM_BAR_COUNT - 1) * 0.5;
  var rawBars = new Float32Array(SPECTRUM_BAR_COUNT);
  for (var i = 0; i < SPECTRUM_BAR_COUNT; i++) {
    var dist = Math.abs(i - half) / half;
    var sideOffset = i < half ? 0 : 0.38;
    var bandPos = Math.min(15, Math.pow(dist, 0.92) * 14.6 + sideOffset);
    var b0 = Math.min(15, Math.floor(bandPos));
    var b1 = Math.min(15, b0 + 1);
    var mu = bandPos - b0;
    var energy = bands16[b0] * (1 - mu) + bands16[b1] * mu;
    var edgeTaper = 0.42 + 0.58 * Math.pow(Math.cos(dist * Math.PI * 0.46), 0.52);
    rawBars[i] = Math.max(0.022, Math.min(1, energy * edgeTaper));
  }

  // 锐利独立阻尼 + 重力加速度峰值珠点（收紧相邻平滑权重 0.10/0.80/0.10，每根柱子的律动棱角清晰可辨！）
  for (var _i2 = 0; _i2 < SPECTRUM_BAR_COUNT; _i2++) {
    var l = Math.max(0, _i2 - 1);
    var r = Math.min(SPECTRUM_BAR_COUNT - 1, _i2 + 1);
    var target = rawBars[l] * 0.10 + rawBars[_i2] * 0.80 + rawBars[r] * 0.10;
    var cur = spectrumFrontBars[_i2];
    spectrumFrontBars[_i2] = cur + (target - cur) * (target > cur ? 0.72 : 0.19);
    if (spectrumFrontBars[_i2] >= spectrumPeakDots[_i2]) {
      spectrumPeakDots[_i2] = spectrumFrontBars[_i2];
      spectrumPeakVel[_i2] = 0;
    } else {
      spectrumPeakVel[_i2] = Math.min(0.036, spectrumPeakVel[_i2] + 0.0022);
      spectrumPeakDots[_i2] = Math.max(spectrumFrontBars[_i2], spectrumPeakDots[_i2] - spectrumPeakVel[_i2]);
    }
  }
  var secondaryColor = getComputedStyle(document.documentElement).getPropertyValue('--cover-secondary').trim() || '#38bdf8';
  var baseY = cssH - 13;
  var maxH = cssH - 18;
  var stepX = cssW / SPECTRUM_BAR_COUNT;
  var barW = Math.max(1.7, Math.min(2.4, stepX * 0.46));

  // 第 1 层：低鼓呼吸中央光晕（随踢鼓能量在正中地平线柔光扩散）
  if (kickEnv > 0.04) {
    ctx.save();
    var bloomR = cssW * (0.22 + kickEnv * 0.14);
    var bloomGrad = ctx.createRadialGradient(cssW * 0.5, baseY, 2, cssW * 0.5, baseY, bloomR);
    bloomGrad.addColorStop(0, activeColor);
    bloomGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = (isLightTheme ? 0.16 : 0.26) * kickEnv;
    ctx.fillStyle = bloomGrad;
    ctx.fillRect(0, 0, cssW, baseY);
    ctx.restore();
  }

  // 第 2 层：双波段交错流光浪幕（主封面色基波 + 副色调泛音错位波）
  var drawWaveRibbon = function drawWaveRibbon(color, alpha, scaleH, shiftPx) {
    var g = ctx.createLinearGradient(0, baseY - maxH, 0, baseY);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (var _i3 = 0; _i3 < SPECTRUM_BAR_COUNT; _i3++) {
      var x = _i3 * stepX + stepX * 0.5 + shiftPx;
      var y = baseY - Math.max(2, spectrumFrontBars[_i3] * maxH * scaleH);
      if (_i3 === 0) {
        ctx.lineTo(x, y);
      } else {
        var px = (_i3 - 1) * stepX + stepX * 0.5 + shiftPx;
        var py = baseY - Math.max(2, spectrumFrontBars[_i3 - 1] * maxH * scaleH);
        ctx.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
      }
    }
    ctx.lineTo(cssW, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawWaveRibbon(secondaryColor, isLightTheme ? 0.12 : 0.20, 0.78, 3);
  drawWaveRibbon(activeColor, isLightTheme ? 0.18 : 0.28, 0.96, 0);

  // 第 3 层：56 根高精居中对称律动音柱（珍珠白冠顶 → 封面色中腰 → 透明微雾）
  var barGrad = ctx.createLinearGradient(0, baseY - maxH, 0, baseY);
  if (isLightTheme) {
    barGrad.addColorStop(0, activeColor);
    barGrad.addColorStop(0.58, 'rgba(24, 28, 38, 0.44)');
    barGrad.addColorStop(1, 'rgba(24, 28, 38, 0.08)');
  } else {
    barGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    barGrad.addColorStop(0.42, activeColor);
    barGrad.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
  }
  ctx.fillStyle = barGrad;
  for (var _i4 = 0; _i4 < SPECTRUM_BAR_COUNT; _i4++) {
    var h = Math.max(2.0, spectrumFrontBars[_i4] * maxH);
    var x = _i4 * stepX + (stepX - barW) * 0.5;
    var y = baseY - h;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, barW, h, 2) : ctx.rect(x, y, barW, h);
    ctx.fill();
  }

  // 第 4 层：0.5px 极细发光地平线
  var floorGrad = ctx.createLinearGradient(0, baseY, cssW, baseY);
  floorGrad.addColorStop(0, 'rgba(255,255,255,0)');
  floorGrad.addColorStop(0.5, isLightTheme ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.24)');
  floorGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, baseY + 0.5, cssW, 0.6);

  // 第 5 层：物理渐变玻璃桌面镜面倒影
  ctx.save();
  var refGrad = ctx.createLinearGradient(0, baseY + 1.5, 0, baseY + 11.5);
  refGrad.addColorStop(0, isLightTheme ? activeColor : 'rgba(255, 255, 255, 0.44)');
  refGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.globalAlpha = isLightTheme ? 0.24 : 0.34;
  ctx.fillStyle = refGrad;
  for (var _i5 = 0; _i5 < SPECTRUM_BAR_COUNT; _i5++) {
    var rh = Math.min(10, Math.max(1.2, spectrumFrontBars[_i5] * maxH * 0.24));
    var _x45 = _i5 * stepX + (stepX - barW) * 0.5;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(_x45, baseY + 1.8, barW, rh, 1.5) : ctx.rect(_x45, baseY + 1.8, barW, rh);
    ctx.fill();
  }
  ctx.restore();

  // 第 6 层：带重力下落与高频微闪的峰值珠点
  for (var _i6 = 0; _i6 < SPECTRUM_BAR_COUNT; _i6++) {
    var pVal = spectrumPeakDots[_i6];
    if (pVal > 0.14) {
      var py = baseY - Math.max(4, pVal * maxH) - 2.6;
      var px = _i6 * stepX + (stepX - barW) * 0.5;
      if (py >= 1.5) {
        var spark = Math.min(1, 0.58 + trebleSpark * 0.35 + (pVal - spectrumFrontBars[_i6]) * 2.2);
        ctx.fillStyle = isLightTheme ? activeColor : 'rgba(255, 255, 255, ' + spark.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(px + barW * 0.5, py, 0.95 + (spark > 0.85 ? 0.2 : 0), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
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
var LYRICS_IMMERSIVE_DELAY_MS = 1000;
var lyricsImmersiveTimer = null;
var lyricsAutoScrollUntil = 0;
var lyricsUserTouchActive = false;
var lyricsUserScrollIntentUntil = 0;
function clearLyricsImmersiveTimer() {
  if (lyricsImmersiveTimer) {
    clearTimeout(lyricsImmersiveTimer);
    lyricsImmersiveTimer = null;
  }
}
function setLyricsImmersiveHidden(hidden) {
  var overlay = document.getElementById('fullPlayerOverlay');
  var ctrl = document.getElementById('fullPlayerControls');
  state.lyricsImmersiveHidden = !!(hidden && state.lyricsViewOpen && state.fullPlayerOpen);
  if (overlay) {
    if (ctrl && ctrl.offsetHeight > 40) {
      overlay.style.setProperty('--full-controls-h', Math.round(ctrl.offsetHeight) + 'px');
    }
    overlay.classList.toggle('lyrics-immersive', state.lyricsImmersiveHidden);
  }
}
function scheduleLyricsImmersiveHide() {
  clearLyricsImmersiveTimer();
  if (!state.fullPlayerOpen || !state.lyricsViewOpen) return;
  var langPop = document.getElementById('lyricLangPopover');
  var volPop = document.getElementById('volumePopover');
  if (state.isScrubbing || langPop && langPop.classList.contains('open') || volPop && volPop.classList.contains('open')) {
    return;
  }
  lyricsImmersiveTimer = setTimeout(function () {
    if (!state.fullPlayerOpen || !state.lyricsViewOpen || state.isScrubbing) return;
    var lp = document.getElementById('lyricLangPopover');
    var vp = document.getElementById('volumePopover');
    if (lp && lp.classList.contains('open') || vp && vp.classList.contains('open')) return;
    setLyricsImmersiveHidden(true);
  }, LYRICS_IMMERSIVE_DELAY_MS);
}
function wakeLyricsControls() {
  var wasHidden = state.lyricsImmersiveHidden;
  setLyricsImmersiveHidden(false);
  if (state.fullPlayerOpen && state.lyricsViewOpen) {
    scheduleLyricsImmersiveHide();
  }
  return wasHidden;
}
function applyLyricsViewTransform(instant) {
  var overlay = document.getElementById('fullPlayerOverlay');
  var carrier = document.getElementById('fullVinylCarrier');
  if (!overlay || !carrier) return;
  if (instant) carrier.classList.add('no-anim');
  if (state.lyricsViewOpen) {
    overlay.classList.add('lyrics-mode');
    setLyricsImmersiveHidden(false);
    carrier.style.transform = computeLyricsCornerTransform();
    var curTrack = state.queue[state.currentIndex];
    if (state.lyricTransEnabled && curTrack) {
      ensureTrackLyricTranslation(curTrack);
    }
    setTimeout(function () {
      return updateActiveLyricHighlight(true);
    }, 40);
    scheduleLyricsImmersiveHide();
  } else {
    clearLyricsImmersiveTimer();
    setLyricsImmersiveHidden(false);
    overlay.classList.remove('lyrics-mode', 'lyrics-immersive');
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
  if (state.lyricsViewOpen) {
    var langPop = document.getElementById('lyricLangPopover');
    if (langPop && langPop.classList.contains('open')) {
      closeUtilityPopovers();
      scheduleLyricsImmersiveHide();
      return;
    }
    // 歌词沉浸态下：点顶部小黑胶或右侧/空白区直接一击返回黑胶页；仅轻触最底部隐藏控制栏热区时先唤起控制栏
    var overlay = document.getElementById('fullPlayerOverlay');
    var tappedBottomDock = !!(state.lyricsImmersiveHidden && overlay && e && typeof e.clientY === 'number' && !e.target.closest('#fullVinylCarrier') && overlay.getBoundingClientRect().bottom - e.clientY < 92);
    if (tappedBottomDock) {
      wakeLyricsControls();
      return;
    }
  }
  toggleLyricsMode();
}
(function initLyricsImmersiveInteractionListeners() {
  var overlay = document.getElementById('fullPlayerOverlay');
  var stage = document.getElementById('lyricsScrollStage');
  var controls = document.getElementById('fullPlayerControls');
  if (controls) {
    controls.addEventListener('pointerdown', function () {
      if (state.lyricsViewOpen) wakeLyricsControls();
    }, {
      passive: true
    });
  }
  if (stage) {
    var scrollWakeThrottle = 0;
    var touchStartY = 0;
    var touchMoved = false;
    stage.addEventListener('touchstart', function (e) {
      if (!state.lyricsViewOpen) return;
      lyricsUserTouchActive = true;
      touchMoved = false;
      touchStartY = e.touches && e.touches[0] ? e.touches[0].clientY : 0;
    }, {
      passive: true
    });
    stage.addEventListener('touchmove', function (e) {
      if (!state.lyricsViewOpen) return;
      var y = e.touches && e.touches[0] ? e.touches[0].clientY : touchStartY;
      if (Math.abs(y - touchStartY) > 10) {
        touchMoved = true;
        lyricsUserScrollIntentUntil = Date.now() + 1400;
        if (state.lyricsImmersiveHidden) {
          wakeLyricsControls();
        } else {
          scheduleLyricsImmersiveHide();
        }
      }
    }, {
      passive: true
    });
    var endLyricsTouch = function endLyricsTouch() {
      lyricsUserTouchActive = false;
      if (touchMoved) {
        lyricsUserScrollIntentUntil = Date.now() + 850;
        if (state.lyricsViewOpen) scheduleLyricsImmersiveHide();
      }
      touchMoved = false;
    };
    stage.addEventListener('touchend', endLyricsTouch, {
      passive: true
    });
    stage.addEventListener('touchcancel', endLyricsTouch, {
      passive: true
    });
    stage.addEventListener('wheel', function () {
      if (!state.lyricsViewOpen) return;
      lyricsUserScrollIntentUntil = Date.now() + 1200;
      var now = Date.now();
      if (now - scrollWakeThrottle > 450) {
        scrollWakeThrottle = now;
        if (state.lyricsImmersiveHidden) {
          wakeLyricsControls();
        } else {
          scheduleLyricsImmersiveHide();
        }
      }
    }, {
      passive: true
    });
    stage.addEventListener('scroll', function () {
      if (!state.lyricsViewOpen) return;
      var now = Date.now();
      // 严禁程序自动跟随歌词滚动(stage.scrollTo)唤醒底部控制栏！仅响应真实用户手指滑动/滚轮
      if (!lyricsUserTouchActive && now >= lyricsUserScrollIntentUntil) return;
      if (now < lyricsAutoScrollUntil && !touchMoved && !lyricsUserTouchActive) return;
      if (now - scrollWakeThrottle > 450) {
        scrollWakeThrottle = now;
        if (state.lyricsImmersiveHidden) {
          wakeLyricsControls();
        } else {
          scheduleLyricsImmersiveHide();
        }
      }
    }, {
      passive: true
    });
  }
  if (overlay) {
    overlay.addEventListener('pointerup', function () {
      if (state.lyricsViewOpen && !state.lyricsImmersiveHidden) {
        scheduleLyricsImmersiveHide();
      }
    }, {
      passive: true
    });
  }
})();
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
  var rootRect = appRoot.getBoundingClientRect();
  var miniRect = miniDisc.getBoundingClientRect();
  if (opening) {
    state.lyricsViewOpen = false;
    clearLyricsImmersiveTimer();
    setLyricsImmersiveHidden(false);
    overlay.classList.remove('lyrics-mode', 'lyrics-immersive');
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
var activeFlightAnims = [];

/* Apple Music 级全同步液态展开/收回编舞：黑胶飞向中央 + 播放页以胶囊岛为原点向四周扩散（收回时严格原路折叠回胶囊岛） */
function runSmoothGpuVinylFlight(opening) {
  var appRoot = document.getElementById('appRoot');
  var overlay = document.getElementById('fullPlayerOverlay');
  var miniDisc = document.getElementById('miniVinylDisc');
  var fullCarrier = document.getElementById('fullVinylCarrier');
  var fullDisc = document.getElementById('fullVinylDisc');
  var heroFloater = document.getElementById('heroVinylFloater');
  var heroInner = document.getElementById('heroVinylInner');
  var capsule = document.getElementById('capsuleMiniPlayer');
  var topHeader = document.getElementById('fullTopHeader');
  var metaBlock = overlay ? overlay.querySelector('.vinyl-meta-block') : null;
  var ctrlBlock = overlay ? overlay.querySelector('.full-player-controls') : null;
  if (!appRoot || !overlay || !miniDisc || !fullCarrier || !fullDisc || !heroFloater) return;
  cancelVinylHandoffAnims();
  if (currentHeroAnim) {
    try {
      currentHeroAnim.cancel();
    } catch (_) {}
    currentHeroAnim = null;
  }
  activeFlightAnims.forEach(function (a) {
    try {
      a.cancel();
    } catch (_) {}
  });
  activeFlightAnims = [];
  var wasCollapsed = appRoot.classList.contains('pills-scrolled-down');
  var collapsedCover = document.getElementById('collapsedCoverImg');
  var collapsedPill = document.getElementById('collapsedMiniPill');
  var launchDiscEl = opening && wasCollapsed && collapsedCover ? collapsedCover : miniDisc;
  var launchCapEl = opening && wasCollapsed && collapsedPill ? collapsedPill : capsule;
  var rootRect = appRoot.getBoundingClientRect();
  var miniRect = launchDiscEl.getBoundingClientRect();
  var capRect = launchCapEl ? launchCapEl.getBoundingClientRect() : miniRect;
  var token = ++state.heroFlightToken;
  state.fullPlayerOpen = opening;
  state.lyricsViewOpen = false;
  appRoot.classList.remove('pills-scrolled-down');
  appRoot.classList.toggle('full-player-open-state', opening);
  closeUtilityPopovers();
  syncFloatingGearVisibility();
  syncSearchStageMode();
  updateLocatePlayingFab();

  // 胶囊岛在 appRoot 内的精确 inset 边界，让播放页真正从胶囊轮廓向四周扩散/原路收回！
  var capTop = Math.max(0, capRect.top - rootRect.top);
  var capRight = Math.max(0, rootRect.right - capRect.right);
  var capBottom = Math.max(0, rootRect.bottom - capRect.bottom);
  var capLeft = Math.max(0, capRect.left - rootRect.left);
  var capInset = 'inset(' + capTop.toFixed(1) + 'px ' + capRight.toFixed(1) + 'px ' + capBottom.toFixed(1) + 'px ' + capLeft.toFixed(1) + 'px round 30px)';
  var fullInset = 'inset(0px 0px 0px 0px round 0px)';
  clearLyricsImmersiveTimer();
  setLyricsImmersiveHidden(false);
  overlay.classList.remove('lyrics-mode', 'lyrics-immersive', 'recessed');

  // 实测真实 #fullVinylDisc 终态坐标（绝不再用估算值导致落位卡顿瞬移归正！）
  var fullRect;
  if (opening) {
    fullCarrier.classList.add('no-anim');
    fullCarrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
    fullCarrier.style.opacity = '0';
    var prevOvTrans = overlay.style.transition;
    overlay.style.transition = 'none';
    overlay.style.transform = 'translate3d(0, 0, 0) scale(1)';
    overlay.classList.add('open');
    overlay.style.visibility = 'hidden';
    fullRect = fullDisc.getBoundingClientRect();
    overlay.style.visibility = 'visible';
    overlay.style.transform = '';
    void overlay.offsetWidth;
    overlay.style.transition = prevOvTrans;
    fullCarrier.classList.remove('no-anim');
  } else {
    fullRect = fullDisc.getBoundingClientRect();
    overlay.classList.remove('open');
  }
  var fromRect = opening ? miniRect : fullRect;
  var toRect = opening ? fullRect : miniRect;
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
  var dur = opening ? 500 : 410;
  var springEase = opening ? 'cubic-bezier(0.32, 0.72, 0, 1)' : 'cubic-bezier(0.36, 0.72, 0, 1)';
  var startAngle = state.vinylAngle;
  var spinDelta = state.isPlaying ? dur / 1000 * 30 : 0;
  var endAngle = startAngle + spinDelta;
  if (heroInner) {
    heroInner.style.transform = 'rotate(' + startAngle.toFixed(2) + 'deg)';
  }
  fullCarrier.style.opacity = '0';
  miniDisc.style.opacity = '0';
  overlay.style.transform = '';
  overlay.style.borderRadius = '';
  overlay.style.visibility = 'visible';
  overlay.style.pointerEvents = opening ? 'auto' : 'none';
  var settled = false;
  var settle = function settle() {
    if (settled || token !== state.heroFlightToken) return;
    settled = true;
    var prevHeroAnim = currentHeroAnim;
    var prevFlightAnims = activeFlightAnims;
    currentHeroAnim = null;
    activeFlightAnims = [];
    // 0.00° 角度连续交接 + 0px 落位误差，彻底消灭归正卡顿！
    state.vinylAngle = (endAngle % 360 + 360) % 360;
    applyVinylSpinAngles();
    heroFloater.style.opacity = '0';
    heroFloater.style.boxShadow = '';
    overlay.style.clipPath = '';
    overlay.style.opacity = '';
    overlay.style.transform = '';
    overlay.style.borderRadius = '';
    overlay.style.visibility = '';
    overlay.style.pointerEvents = '';
    if (capsule) {
      capsule.style.opacity = '';
      capsule.style.transform = '';
    }
    [topHeader, metaBlock, ctrlBlock].filter(Boolean).forEach(function (el) {
      el.style.opacity = '';
      el.style.transform = '';
    });
    var capText = document.getElementById('capsuleTextLine');
    var capPlay = document.getElementById('miniPlayPauseBtn');
    var capQueue = document.getElementById('miniQueueBtn');
    [capText, capPlay, capQueue].forEach(function (el) {
      if (el) {
        el.style.opacity = '';
        el.style.transform = '';
      }
    });
    if (prevHeroAnim) {
      try {
        prevHeroAnim.cancel();
      } catch (_) {}
    }
    prevFlightAnims.forEach(function (a) {
      try {
        a.cancel();
      } catch (_) {}
    });
    if (opening) {
      fullCarrier.style.opacity = '1';
      fullCarrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
    } else {
      miniDisc.style.opacity = '1';
      fullCarrier.style.opacity = '1';
      applyLyricsViewTransform(true);
    }
  };
  if (typeof heroFloater.animate === 'function' && typeof overlay.animate === 'function') {
    // 1. 黑胶圆盘（Apple Music 级 30 帧平滑贝塞尔飞跃 + 滞空微浮阴影 + 落位缓冲，零卡顿零折角）
    var ctrlX = (x0 + x1) * 0.5 - (opening ? 14 : 10);
    var ctrlY = opening ? y0 * 0.30 + y1 * 0.70 : y0 * 0.68 + y1 * 0.32;
    var steps = 28;
    var discFrames = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var inv = 1 - t;
      var bx = inv * inv * x0 + 2 * inv * t * ctrlX + t * t * x1;
      var by = inv * inv * y0 + 2 * inv * t * ctrlY + t * t * y1;
      // 展开末尾带极轻 1.012x 柔性缓冲（类似 iOS UISpringTimingParameters），收回直落卡槽
      var cushion = opening && t > 0.72 && t < 1 ? 1 + Math.sin((t - 0.72) / 0.28 * Math.PI) * 0.012 : 1;
      var sc = (s0 + (s1 - s0) * t) * cushion;
      var liftShadow = Math.sin(t * Math.PI);
      discFrames.push({
        transform: 'translate3d(' + bx.toFixed(2) + 'px,' + by.toFixed(2) + 'px,0) scale(' + sc.toFixed(4) + ')',
        boxShadow: '0 ' + (10 + liftShadow * 20).toFixed(0) + 'px ' + (24 + liftShadow * 32).toFixed(0) + 'px rgba(0,0,0,' + (0.34 + liftShadow * 0.24).toFixed(2) + ')'
      });
    }
    currentHeroAnim = heroFloater.animate(discFrames, {
      duration: dur,
      easing: springEase,
      fill: 'forwards'
    });
    currentHeroAnim.onfinish = settle;
    if (heroInner && Math.abs(spinDelta) > 0.01 && typeof heroInner.animate === 'function') {
      var spinAnim = heroInner.animate([{
        transform: 'rotate(' + startAngle.toFixed(2) + 'deg)'
      }, {
        transform: 'rotate(' + endAngle.toFixed(2) + 'deg)'
      }], {
        duration: dur,
        easing: 'linear',
        fill: 'forwards'
      });
      activeFlightAnims.push(spinAnim);
    }

    // 2. 全屏播放页本体：纯 GPU transform + 圆角展开（彻底淘汰掉帧的 clip-path，1:1 复刻 Apple Music 卡片从底部升起铺满！）
    var startSheetY = Math.max(120, Math.round((capTop || rootRect.height * 0.76) * 0.72));
    var ovAnim = overlay.animate(opening ? [{
      transform: 'translate3d(0, ' + startSheetY + 'px, 0) scale(0.92)',
      borderRadius: '34px',
      opacity: 0.08
    }, {
      transform: 'translate3d(0, 0, 0) scale(1)',
      borderRadius: '18px',
      opacity: 1,
      offset: 0.62
    }, {
      transform: 'translate3d(0, 0, 0) scale(1)',
      borderRadius: '0px',
      opacity: 1
    }] : [{
      transform: 'translate3d(0, 0, 0) scale(1)',
      borderRadius: '0px',
      opacity: 1
    }, {
      transform: 'translate3d(0, ' + Math.round(startSheetY * 0.45) + 'px, 0) scale(0.96)',
      borderRadius: '26px',
      opacity: 0.92,
      offset: 0.42
    }, {
      transform: 'translate3d(0, ' + startSheetY + 'px, 0) scale(0.90)',
      borderRadius: '34px',
      opacity: 0
    }], {
      duration: dur,
      easing: springEase,
      fill: 'forwards'
    });
    activeFlightAnims.push(ovAnim);

    // 3. 迷你黑胶胶囊：展开时顺势上浮淡融进播放页；收回时柔韧承接黑胶回弹落位！
    var capText = document.getElementById('capsuleTextLine');
    var capPlay = document.getElementById('miniPlayPauseBtn');
    var capQueue = document.getElementById('miniQueueBtn');
    if (capsule) {
      var capAnim = capsule.animate(opening ? [{
        transform: 'translate3d(0, 0, 0) scale(1)',
        opacity: 1
      }, {
        transform: 'translate3d(0, -34px, 0) scale(1.04)',
        opacity: 0,
        offset: 0.36
      }, {
        transform: 'translate3d(0, -34px, 0) scale(1.04)',
        opacity: 0
      }] : [{
        transform: 'translate3d(0, -24px, 0) scale(1.03)',
        opacity: 0
      }, {
        transform: 'translate3d(0, -8px, 0) scale(1.015)',
        opacity: 0.28,
        offset: 0.48
      }, {
        transform: 'translate3d(0, 2px, 0) scale(0.986)',
        opacity: 1,
        offset: 0.84
      }, {
        transform: 'translate3d(0, 0, 0) scale(1)',
        opacity: 1
      }], {
        duration: dur,
        easing: springEase,
        fill: 'forwards'
      });
      activeFlightAnims.push(capAnim);
    }
    [capText, capPlay, capQueue].forEach(function (el) {
      if (!el) return;
      var innerAnim = el.animate(opening ? [{
        opacity: 1,
        transform: 'translate3d(0, 0, 0)'
      }, {
        opacity: 0,
        transform: 'translate3d(10px, 0, 0)',
        offset: 0.22
      }, {
        opacity: 0,
        transform: 'translate3d(10px, 0, 0)'
      }] : [{
        opacity: 0,
        transform: 'translate3d(-8px, 0, 0)'
      }, {
        opacity: 0,
        transform: 'translate3d(-8px, 0, 0)',
        offset: 0.56
      }, {
        opacity: 1,
        transform: 'translate3d(0, 0, 0)'
      }], {
        duration: dur,
        easing: springEase,
        fill: 'forwards'
      });
      activeFlightAnims.push(innerAnim);
    });

    // 4. Apple Music 分层错峰进退场编排（歌名爱心先到 → 进度条主控随后 → 顶栏轻落；收回时整体先行退场让位黑胶）
    var stagedChrome = [{
      el: metaBlock,
      enterFrom: 0.16,
      enterTo: 0.86,
      dy: 20
    }, {
      el: ctrlBlock,
      enterFrom: 0.24,
      enterTo: 0.94,
      dy: 30
    }, {
      el: topHeader,
      enterFrom: 0.28,
      enterTo: 0.96,
      dy: -12
    }];
    stagedChrome.forEach(function (item) {
      if (!item.el) return;
      var cAnim = item.el.animate(opening ? [{
        opacity: 0,
        transform: 'translate3d(0, ' + item.dy + 'px, 0)'
      }, {
        opacity: 0,
        transform: 'translate3d(0, ' + item.dy + 'px, 0)',
        offset: item.enterFrom
      }, {
        opacity: 1,
        transform: 'translate3d(0, 0, 0)',
        offset: item.enterTo
      }, {
        opacity: 1,
        transform: 'translate3d(0, 0, 0)'
      }] : [{
        opacity: 1,
        transform: 'translate3d(0, 0, 0)'
      }, {
        opacity: 0,
        transform: 'translate3d(0, ' + Math.round(item.dy * 0.65) + 'px, 0)',
        offset: 0.28
      }, {
        opacity: 0,
        transform: 'translate3d(0, ' + Math.round(item.dy * 0.65) + 'px, 0)'
      }], {
        duration: dur,
        easing: springEase,
        fill: 'forwards'
      });
      activeFlightAnims.push(cAnim);
    });
    setTimeout(settle, dur + 55);
  } else {
    settle();
  }
}
function openFullPlayer() {
  if (state.fullPlayerOpen) return;
  nativeBridge.haptic('tick');
  currentMorphProgress = state.isPlaying ? 1 : 0;
  applyPlayPauseMorphFrame(currentMorphProgress);
  runSmoothGpuVinylFlight(true);
}
function closeFullPlayer() {
  if (!state.fullPlayerOpen) return;
  runSmoothGpuVinylFlight(false);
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
      if (dx <= -36) {
        nativeBridge.haptic('click');
        playNextTrack(true);
      } else if (dx >= 36) {
        nativeBridge.haptic('click');
        playPrevTrack();
      }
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
var navLastDragTs = 0;
function handleNavTabTap(idx) {
  if (Date.now() - navLastDragTs < 260) return;
  switchTab(idx);
}

/* Apple Music iOS 26 液态玻璃底栏：长按 / 按住拖动水滴胶囊实时跟手滑行 + 速度拉伸 + 触觉刻度磁吸切换 */
(function initLiquidNavDrag() {
  var navBar = document.getElementById('iosTabBar');
  var glider = document.getElementById('iosNavGlider');
  if (!navBar || !glider) return;
  var pointerActive = false;
  var isDragging = false;
  var longPressTimer = null;
  var startX = 0;
  var lastX = 0;
  var lastMoveTs = 0;
  var hoverIdx = state.activeTab;
  function triggerDetentHaptic() {
    nativeBridge.haptic('tick');
  }
  function highlightTabButtons(idx) {
    navBar.querySelectorAll('.ios-tab-btn').forEach(function (btn, bIdx) {
      btn.classList.toggle('active', bIdx === idx);
    });
  }
  function moveGliderToClientX(clientX, velocity) {
    var rect = navBar.getBoundingClientRect();
    var innerWidth = Math.max(1, rect.width - 10);
    var slotW = innerWidth / 4;
    var relX = Math.max(0, Math.min(innerWidth, clientX - rect.left - 5));
    var maxOffset = slotW * 3;
    var rawOffset = Math.max(0, Math.min(maxOffset, relX - slotW * 0.5));
    var stretch = Math.min(0.14, Math.abs(velocity || 0) * 0.08);
    var sx = (1.06 + stretch).toFixed(3);
    var sy = (1.05 - stretch * 0.35).toFixed(3);
    glider.style.transform = 'translate3d(' + rawOffset.toFixed(1) + 'px, 0, 0) scale(' + sx + ', ' + sy + ')';
    var nextHover = Math.max(0, Math.min(3, Math.floor(relX / slotW)));
    if (nextHover !== hoverIdx) {
      hoverIdx = nextHover;
      highlightTabButtons(hoverIdx);
      triggerDetentHaptic();
    }
  }
  function activateDrag(clientX, pointerId) {
    if (isDragging) return;
    isDragging = true;
    hoverIdx = state.activeTab;
    glider.classList.add('dragging');
    try {
      navBar.setPointerCapture(pointerId);
    } catch (_) {}
    triggerDetentHaptic();
    moveGliderToClientX(clientX, 0);
  }
  navBar.addEventListener('pointerdown', function (e) {
    if (e.button && e.button !== 0) return;
    pointerActive = true;
    isDragging = false;
    startX = e.clientX;
    lastX = e.clientX;
    lastMoveTs = performance.now();
    hoverIdx = state.activeTab;
    var pid = e.pointerId;
    if (longPressTimer) clearTimeout(longPressTimer);
    longPressTimer = setTimeout(function () {
      if (pointerActive && !isDragging) {
        activateDrag(lastX, pid);
      }
    }, 145);
  });
  navBar.addEventListener('pointermove', function (e) {
    if (!pointerActive) return;
    var now = performance.now();
    var dxTotal = Math.abs(e.clientX - startX);
    var dt = Math.max(8, now - lastMoveTs);
    var velocity = (e.clientX - lastX) / dt;
    lastX = e.clientX;
    lastMoveTs = now;
    if (!isDragging && dxTotal > 8) {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
      activateDrag(e.clientX, e.pointerId);
    }
    if (isDragging) {
      moveGliderToClientX(e.clientX, velocity);
    }
  });
  function finishDrag() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    if (!pointerActive) return;
    pointerActive = false;
    if (!isDragging) return;
    isDragging = false;
    navLastDragTs = Date.now();
    glider.classList.remove('dragging');
    var targetIdx = hoverIdx;
    // 弹簧磁吸回标准百分比槽位
    glider.style.transform = 'translate3d(' + targetIdx * 100 + '%, 0, 0)';
    highlightTabButtons(targetIdx);
    if (targetIdx !== state.activeTab) {
      switchTab(targetIdx, false, true);
    }
  }
  navBar.addEventListener('pointerup', finishDrag);
  navBar.addEventListener('pointercancel', finishDrag);
})();
function handleSearchInputTyping() {
  var inp = document.getElementById('globalSearchInput');
  var clearBtn = document.getElementById('searchClearBtn');
  if (!inp || !clearBtn) return;
  clearBtn.classList.toggle('hidden', !inp.value.trim());
}
function clearSearchInputText() {
  var inp = document.getElementById('globalSearchInput');
  var clearBtn = document.getElementById('searchClearBtn');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  if (clearBtn) clearBtn.classList.add('hidden');
  state.searchResults = [];
  state.selectedPluginFilter = 'ALL';
  renderAllLists();
}
function setSearchKeyboardFocus(focused) {
  var appRoot = document.getElementById('appRoot');
  if (appRoot) {
    appRoot.classList.toggle('keyboard-focused', !!focused);
  }
  try {
    window.scrollTo(0, 0);
  } catch (_) {}
  if (focused && state.activeTab === 1 && state.searchResults.length === 0) {
    // 软键盘弹出时确保顶部「搜索 + 最近搜索」历史词条立刻复位到可视区顶部，直接可点！
    var scrollArea = document.getElementById('mainScrollArea');
    if (scrollArea) scrollArea.scrollTop = 0;
  }
}
window.__onNativeImeChange = function onNativeImeChange(isOpen, imeDp) {
  try {
    window.scrollTo(0, 0);
    var appRoot = document.getElementById('appRoot');
    if (appRoot && !isOpen) {
      appRoot.classList.remove('keyboard-focused');
    }
    if (isOpen && state.activeTab === 1 && state.searchResults.length === 0) {
      var scrollArea = document.getElementById('mainScrollArea');
      if (scrollArea) scrollArea.scrollTop = 0;
    }
  } catch (_) {}
};

/* 桌面端鼠标左键按住横向拖拽 + 滚轮横划控制器（修复电脑端横向音源胶囊条划不动问题） */
function initDesktopHorizontalDragScroll() {
  if (document.documentElement.dataset.hDragBound === '1') return;
  document.documentElement.dataset.hDragBound = '1';
  var dragTarget = null;
  var startX = 0;
  var startScrollLeft = 0;
  var dragged = false;
  var suppressClickUntil = 0;
  document.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    var scroller = e.target && e.target.closest ? e.target.closest('.overflow-x-auto') : null;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 2) return;
    dragTarget = scroller;
    startX = e.clientX;
    startScrollLeft = scroller.scrollLeft;
    dragged = false;
  });
  window.addEventListener('mousemove', function (e) {
    if (!dragTarget) return;
    var dx = e.clientX - startX;
    if (!dragged && Math.abs(dx) > 5) {
      dragged = true;
      dragTarget.classList.add('mouse-dragging');
    }
    if (dragged) {
      e.preventDefault();
      dragTarget.scrollLeft = startScrollLeft - dx;
    }
  });
  window.addEventListener('mouseup', function () {
    if (!dragTarget) return;
    if (dragged) {
      suppressClickUntil = Date.now() + 180;
    }
    dragTarget.classList.remove('mouse-dragging');
    dragTarget = null;
    dragged = false;
  });
  document.addEventListener('click', function (e) {
    if (Date.now() < suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  document.addEventListener('wheel', function (e) {
    var scroller = e.target && e.target.closest ? e.target.closest('.overflow-x-auto') : null;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 2) return;
    var delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (delta !== 0) {
      scroller.scrollLeft += delta;
      e.preventDefault();
    }
  }, {
    passive: false
  });
}

/* 全球音源引擎 5 秒无操作自动收起（租约续期：展开内点击/滚动立即重置 5s；打开插件安装抽屉时暂停收起） */
var mineSourcesAutoFoldTimer = null;
var MINE_SOURCES_IDLE_MS = 5000;
function clearMineSourcesAutoFoldTimer() {
  if (mineSourcesAutoFoldTimer) {
    clearTimeout(mineSourcesAutoFoldTimer);
    mineSourcesAutoFoldTimer = null;
  }
}
function collapseMineSourcesFold() {
  clearMineSourcesAutoFoldTimer();
  var body = document.getElementById('mineSourcesBody');
  var arrow = document.getElementById('mineSourcesArrow');
  if (body) body.classList.remove('open');
  if (arrow) arrow.style.transform = 'rotate(0deg)';
}
function scheduleMineSourcesAutoFold() {
  clearMineSourcesAutoFoldTimer();
  var body = document.getElementById('mineSourcesBody');
  if (!body || !body.classList.contains('open')) return;
  mineSourcesAutoFoldTimer = setTimeout(function () {
    mineSourcesAutoFoldTimer = null;
    var installDrawer = document.getElementById('pluginInstallDrawer');
    if (installDrawer && installDrawer.classList.contains('open')) {
      scheduleMineSourcesAutoFold();
      return;
    }
    collapseMineSourcesFold();
  }, MINE_SOURCES_IDLE_MS);
}
function bindMineSourcesIdleLeaseOnce() {
  var body = document.getElementById('mineSourcesBody');
  if (!body || body.dataset.idleLeaseBound === '1') return;
  body.dataset.idleLeaseBound = '1';
  var renew = function renew() {
    if (body.classList.contains('open')) scheduleMineSourcesAutoFold();
  };
  body.addEventListener('pointerdown', renew, {
    passive: true
  });
  body.addEventListener('click', renew, {
    passive: true
  });
  body.addEventListener('touchstart', renew, {
    passive: true
  });
  body.addEventListener('scroll', renew, {
    passive: true
  });
}
function openAccountManagerDrawer() {
  nativeBridge.haptic('tick');
  resetRootScrollOffsets();
  closeUtilityPopovers();
  closeAllDrawers();
  renderAccountsAndPlugins();
  openBackdrop();
  var drawer = document.getElementById('accountManagerDrawer');
  if (drawer) drawer.classList.add('open');
}
var liveSourceHealthProbing = false;
function refreshLiveSourceHealth(_x46) {
  return _refreshLiveSourceHealth.apply(this, arguments);
}
function _refreshLiveSourceHealth() {
  _refreshLiveSourceHealth = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee72(silent) {
    var btn, probeUrls, okCount;
    return _regenerator().w(function (_context73) {
      while (1) switch (_context73.p = _context73.n) {
        case 0:
          if (!liveSourceHealthProbing) {
            _context73.n = 1;
            break;
          }
          return _context73.a(2);
        case 1:
          liveSourceHealthProbing = true;
          btn = document.getElementById('probeSourcesBtn');
          if (btn && !silent) {
            btn.style.opacity = '0.6';
          }
          probeUrls = {
            netease: 'https://music.163.com/api/cloudsearch/pc?s=%E5%91%A8%E6%9D%B0%E4%BC%A6&type=1&limit=1',
            tencent: 'https://api.vkeys.cn/v2/music/tencent?word=%E5%91%A8%E6%9D%B0%E4%BC%A6&num=1',
            joox: 'https://music-api.gdstudio.xyz/api.php?types=search&source=joox&name=Jay&count=1',
            bilibili: 'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=music&page=1&page_size=1',
            deezer: 'https://api.deezer.com/search?q=pop&limit=1',
            audius: AUDIUS_BASE + '/tracks/search?query=pop&app_name=JoeFree'
          };
          okCount = 0;
          _context73.p = 2;
          _context73.n = 3;
          return Promise.all((state.plugins || []).map(/*#__PURE__*/function () {
            var _ref5 = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee71(p) {
              var u, t0, res, ms, _t69;
              return _regenerator().w(function (_context72) {
                while (1) switch (_context72.p = _context72.n) {
                  case 0:
                    if (!(!p || p.isCustomPlugin)) {
                      _context72.n = 1;
                      break;
                    }
                    return _context72.a(2);
                  case 1:
                    u = probeUrls[p.provider];
                    if (u) {
                      _context72.n = 2;
                      break;
                    }
                    return _context72.a(2);
                  case 2:
                    t0 = Date.now();
                    _context72.p = 3;
                    _context72.n = 4;
                    return smartFetchJson(u, 4500);
                  case 4:
                    res = _context72.v;
                    ms = Math.max(12, Date.now() - t0);
                    if (res && res.ok) {
                      p._healthStatus = 'ok';
                      p._healthMs = ms;
                      okCount++;
                    } else {
                      p._healthStatus = 'down';
                      p._healthMs = 0;
                    }
                    _context72.n = 6;
                    break;
                  case 5:
                    _context72.p = 5;
                    _t69 = _context72.v;
                    p._healthStatus = 'down';
                    p._healthMs = 0;
                  case 6:
                    return _context72.a(2);
                }
              }, _callee71, null, [[3, 5]]);
            }));
            return function (_x125) {
              return _ref5.apply(this, arguments);
            };
          }()));
        case 3:
          renderAccountsAndPlugins();
          if (!silent) {
            showMiniNotice('实时探活完成：' + okCount + ' 条内置音源节点响应正常');
          }
        case 4:
          _context73.p = 4;
          liveSourceHealthProbing = false;
          if (btn) btn.style.opacity = '';
          return _context73.f(4);
        case 5:
          return _context73.a(2);
      }
    }, _callee72, null, [[2,, 4, 5]]);
  }));
  return _refreshLiveSourceHealth.apply(this, arguments);
}
function toggleAccountSourceEnabled(accId, evt) {
  if (evt && typeof evt.stopPropagation === 'function') evt.stopPropagation();
  var acc = state.accounts.find(function (a) {
    return a.id === accId;
  });
  if (!acc) return;
  nativeBridge.haptic('tick');
  acc.enabled = acc.enabled === false ? true : false;
  saveAccountsToLocal();
  renderAccountsAndPlugins();
  showMiniNotice(acc.name + (acc.enabled ? ' 已启用同步与关联' : ' 已暂时停用'));
}
function refreshBatteryOptStatus() {
  return _refreshBatteryOptStatus.apply(this, arguments);
}
function _refreshBatteryOptStatus() {
  _refreshBatteryOptStatus = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee73() {
    var statusEl, st;
    return _regenerator().w(function (_context74) {
      while (1) switch (_context74.n) {
        case 0:
          statusEl = document.getElementById('batteryOptStatus');
          if (statusEl) {
            _context74.n = 1;
            break;
          }
          return _context74.a(2);
        case 1:
          if (nativeBridge.isNativeAndroid()) {
            _context74.n = 2;
            break;
          }
          statusEl.textContent = '仅安卓端';
          statusEl.className = 'text-[11px] font-semibold';
          statusEl.style.color = 'var(--text-muted)';
          return _context74.a(2);
        case 2:
          _context74.n = 3;
          return nativeBridge.getBatteryOptimizationStatus();
        case 3:
          st = _context74.v;
          if (st && st.ignoring) {
            statusEl.textContent = '已开启不受限';
            statusEl.className = 'text-[11px] font-semibold text-emerald-400';
            statusEl.style.color = '';
          } else {
            statusEl.textContent = '去开启';
            statusEl.className = 'text-[11px] font-semibold text-amber-400';
            statusEl.style.color = '';
          }
        case 4:
          return _context74.a(2);
      }
    }, _callee73);
  }));
  return _refreshBatteryOptStatus.apply(this, arguments);
}
function handleBatteryOptTap() {
  return _handleBatteryOptTap.apply(this, arguments);
}
function _handleBatteryOptTap() {
  _handleBatteryOptTap = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee74() {
    var res;
    return _regenerator().w(function (_context75) {
      while (1) switch (_context75.n) {
        case 0:
          nativeBridge.haptic('click');
          if (nativeBridge.isNativeAndroid()) {
            _context75.n = 1;
            break;
          }
          showMiniNotice('请在安卓手机端开启「允许后台高耗电 / 忽略电池优化」以保证锁屏整晚不断播');
          return _context75.a(2);
        case 1:
          _context75.n = 2;
          return nativeBridge.requestIgnoreBatteryOptimizations();
        case 2:
          res = _context75.v;
          if (res && res.ignoring) {
            showMiniNotice('已开启后台不受限保护，锁屏与息屏可连续自动播放');
          } else if (res && res.opened) {
            showMiniNotice('请在系统弹窗中点击「允许」，防止系统息屏杀后台');
          } else {
            showMiniNotice('请到系统设置 → 应用管理 → JoeFree → 耗电管理中允许后台高耗电');
          }
          setTimeout(refreshBatteryOptStatus, 900);
        case 3:
          return _context75.a(2);
      }
    }, _callee74);
  }));
  return _handleBatteryOptTap.apply(this, arguments);
}
function toggleMineSourcesFold() {
  var body = document.getElementById('mineSourcesBody');
  var arrow = document.getElementById('mineSourcesArrow');
  if (!body) return;
  bindMineSourcesIdleLeaseOnce();
  var open = body.classList.toggle('open');
  if (arrow) arrow.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
  if (open) {
    scheduleMineSourcesAutoFold();
  } else {
    clearMineSourcesAutoFoldTimer();
  }
}
function switchTab(idx, fromBack, fromDrag) {
  if (idx !== 3) {
    collapseMineSourcesFold();
  }
  resetRootScrollOffsets();
  var appRootTab = document.getElementById('appRoot');
  if (appRootTab) appRootTab.classList.remove('pills-scrolled-down');
  if (state.activePlaylistDetail) {
    closePlaylistDetail();
  }
  setTimeout(updateLocatePlayingFab, 60);
  if (idx === state.activeTab) {
    if (idx === 0 && !fromBack) {
      // 主流大厂直觉：在「推荐」页再点一次底栏推荐图标 = 平滑回顶并刷新一批全新推荐
      var _scrollArea = document.getElementById('mainScrollArea');
      if (_scrollArea && _scrollArea.scrollTop > 40) {
        _scrollArea.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      } else {
        runSpotifySmartRecommend(false, true);
      }
    } else if (idx === 1 && !fromBack) {
      var inp = document.getElementById('globalSearchInput');
      if (inp) {
        inp.focus();
        try {
          inp.select();
        } catch (_) {}
      }
    }
    return;
  }
  var prevTabIdx = state.activeTab;
  var dirClass = idx > state.activeTab ? 'page-enter-right' : 'page-enter-left';
  state.activeTab = idx;
  if (!fromBack) {
    if (!Array.isArray(state.tabHistory)) state.tabHistory = [0];
    if (state.tabHistory[state.tabHistory.length - 1] !== idx) {
      state.tabHistory.push(idx);
      if (state.tabHistory.length > 10) state.tabHistory.shift();
    }
  }
  var glider = document.getElementById('iosNavGlider');
  if (glider) {
    var fromPct = prevTabIdx * 100;
    var toPct = idx * 100;
    var midPct = (fromPct + toPct) * 0.5;
    glider.style.transform = 'translate3d(' + toPct + '%, 0, 0)';
    if (!fromDrag && typeof glider.animate === 'function' && prevTabIdx !== idx) {
      var span = Math.abs(idx - prevTabIdx);
      var sx = (1.10 + Math.min(0.10, (span - 1) * 0.045)).toFixed(3);
      glider.animate([{
        transform: 'translate3d(' + fromPct + '%, 0, 0) scale(1, 1)'
      }, {
        transform: 'translate3d(' + midPct + '%, 0, 0) scale(' + sx + ', 0.90)',
        offset: 0.45
      }, {
        transform: 'translate3d(' + toPct + '%, 0, 0) scale(0.97, 1.03)',
        offset: 0.80
      }, {
        transform: 'translate3d(' + toPct + '%, 0, 0) scale(1, 1)'
      }], {
        duration: 360,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
      });
    }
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
  syncSearchStageMode();
  syncCollapsedTabIcon(idx);

  // 点击进入搜索时平滑聚焦输入框，长按拖拽滑入搜索不突兀拉起键盘
  if (idx === 1 && !fromBack && !fromDrag && state.searchResults.length === 0) {
    setTimeout(function () {
      var inp = document.getElementById('globalSearchInput');
      if (inp && state.activeTab === 1) inp.focus();
    }, 260);
  }
}

/* Android 10+ 物理返回键 / 边缘侧滑手势分层导航栈拦截（逐级返回，根首页二次确认才后台挂起） */
var lastRootBackTs = 0;
window.__handleHardwareBack = function handleHardwareBack() {
  try {
    // 1. 音量浮层
    var volPop = document.getElementById('volumePopover');
    if (volPop && volPop.classList.contains('open')) {
      closeUtilityPopovers();
      return 'handled';
    }

    // 2. 独立二级全屏阅读页（开发者的话 / 隐私条款）
    if (state.subReaderOpen) {
      closeSubReaderPage();
      return 'handled';
    }

    // 3. 底部抽屉 & 右侧设置抽屉
    var backdrop = document.getElementById('globalDrawerBackdrop');
    if (backdrop && backdrop.classList.contains('open')) {
      closeAllDrawers();
      return 'handled';
    }

    // 4. 全屏播放页内的「歌词模式」-> 返回「黑胶唱片视图」
    if (state.fullPlayerOpen && state.lyricsViewOpen) {
      toggleLyricsMode();
      return 'handled';
    }

    // 5. 全屏播放页 -> 收回到底部黑胶胶囊
    if (state.fullPlayerOpen) {
      closeFullPlayer();
      return 'handled';
    }

    // 6. 歌单详情页 -> 返回音乐库 / 上一页
    if (state.activePlaylistDetail) {
      closePlaylistDetail();
      return 'handled';
    }

    // 7. 非首页 Tab -> 按历史栈回退，最终回到首页「推荐」
    if (state.activeTab !== 0) {
      if (Array.isArray(state.tabHistory) && state.tabHistory.length > 1) {
        state.tabHistory.pop();
        var prevTab = state.tabHistory[state.tabHistory.length - 1];
        switchTab(typeof prevTab === 'number' ? prevTab : 0, true);
      } else {
        state.tabHistory = [0];
        switchTab(0, true);
      }
      return 'handled';
    }

    // 8. 已经在根首页 -> 二次按返回键才退至后台保活不断播
    var now = Date.now();
    if (now - lastRootBackTs < 2000) {
      lastRootBackTs = 0;
      return 'exit';
    }
    lastRootBackTs = now;
    showMiniNotice('再按一次返回桌面（音乐将在后台继续播放）');
    return 'handled';
  } catch (_) {
    return 'exit';
  }
};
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
    nativeBridge.clearPreloadedNext();
  }
  nativeBridge.setPlayMode(next);
  syncQueueToNativeService();
  renderPlayModeIcon(true);
}
var volumeRampRaf = null;
var VOL_TIER_ORDER = [100, 50, 20];
function updateVolumePopoverUI(animateIcon) {
  var activeIdx = Math.max(0, VOL_TIER_ORDER.indexOf(state.volumeTier));
  var glider = document.getElementById('volTierGlider');
  if (glider) {
    glider.style.transform = 'translate3d(' + activeIdx * 100 + '%, 0, 0)';
  }
  VOL_TIER_ORDER.forEach(function (tier) {
    var btn = document.getElementById('volTierBtn-' + tier);
    if (!btn) return;
    btn.classList.toggle('active', state.volumeTier === tier);
    btn.style.background = '';
    btn.style.color = '';
  });
  var pct = Math.round(Math.max(0, Math.min(1, state.actualGain)) * 100);
  var slider = document.getElementById('volumeRangeSlider');
  if (slider) slider.value = String(pct);
  var pctBadge = document.getElementById('volumePctBadge');
  if (pctBadge) pctBadge.textContent = pct + '%';
  var triggerBtn = document.getElementById('volumeTriggerBtn');
  var icon = document.getElementById('volumeIconSvg');
  if (icon) {
    if (pct >= 65) {
      if (triggerBtn) triggerBtn.style.color = 'var(--text-main)';
      icon.innerHTML = '<polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.18"></polygon>' + '<path d="M15.2 8.6a4.8 4.8 0 0 1 0 6.8" stroke-width="2.1"></path>' + '<path d="M18.6 5.4a9.4 9.4 0 0 1 0 13.2" stroke-width="2.1"></path>';
    } else if (pct >= 28) {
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
}
function handleVolumeSliderInput(rawVal) {
  var pct = Math.max(0, Math.min(100, Number(rawVal || 0)));
  if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);
  state.actualGain = pct / 100;
  state.volumeTier = pct >= 85 ? 100 : pct >= 35 ? 50 : 20;
  audioEl.volume = state.actualGain;
  synthEngine.setGain(state.actualGain);
  nativeBridge.setVolume(state.actualGain);
  updateVolumePopoverUI(false);
}
function setAppVolumeTier(tier) {
  nativeBridge.haptic('tick');
  state.volumeTier = tier;
  var targetGain = tier === 100 ? 1.0 : tier === 50 ? 0.5 : 0.2;
  var startGain = state.actualGain;
  if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);
  var startTs = performance.now();
  var dur = state.fpsMode === '30' ? 180 : state.fpsMode === 'max' ? 300 : 250;
  var minStepMs = state.fpsMode === '30' ? 32 : state.fpsMode === '60' ? 15.5 : 0;
  var lastStepTs = 0;
  function rampStep(now) {
    if (minStepMs > 0 && lastStepTs > 0 && now - lastStepTs < minStepMs && now - startTs < dur) {
      volumeRampRaf = requestAnimationFrame(rampStep);
      return;
    }
    lastStepTs = now;
    var p = Math.min(1, (now - startTs) / dur);
    // Apple 风格立方缓出，高刷屏下数值与滑块丝滑跟手
    var eased = 1 - Math.pow(1 - p, 3);
    state.actualGain = startGain + (targetGain - startGain) * eased;
    audioEl.volume = Math.max(0, Math.min(1, state.actualGain));
    synthEngine.setGain(state.actualGain);
    nativeBridge.setVolume(state.actualGain);
    updateVolumePopoverUI(false);
    if (p < 1) {
      volumeRampRaf = requestAnimationFrame(rampStep);
    }
  }
  volumeRampRaf = requestAnimationFrame(rampStep);
  updateVolumePopoverUI(true);
}
function toggleVolumePopover() {
  var icon = document.getElementById('volumeIconSvg');
  if (icon) {
    icon.classList.remove('vol-icon-feedback');
    void icon.getBoundingClientRect();
    icon.classList.add('vol-icon-feedback');
  }
  var volPop = document.getElementById('volumePopover');
  if (volPop) volPop.classList.toggle('open');
}
function closeUtilityPopovers() {
  var volPop = document.getElementById('volumePopover');
  if (volPop) volPop.classList.remove('open');
  var langPop = document.getElementById('lyricLangPopover');
  if (langPop) langPop.classList.remove('open');
}

/* =========================================================================
   播放页「更多操作（含定时关闭）」&「音质与音源通道无缝切换」底部半屏面板
   ========================================================================= */
var sleepTimerInterval = null;
var crossfadePreloadedForTrackId = '';
var ST_SEG_ORDER = [0, -1, 6, 8, 10];
function updateSmartTransitionUI() {
  var label = document.getElementById('smartTransitionStatusLabel');
  var thumb = document.getElementById('smartTransitionThumb');
  var sec = Number(state.smartTransitionSec || 0);
  var activeIdx = Math.max(0, ST_SEG_ORDER.indexOf(sec));
  if (thumb) {
    thumb.style.transform = 'translate3d(' + activeIdx * 100 + '%, 0, 0)';
  }
  document.querySelectorAll('.st-opt-btn').forEach(function (btn) {
    var v = Number(btn.getAttribute('data-st-sec') || 0);
    btn.classList.toggle('active', v === sec);
    btn.style.background = '';
    btn.style.color = '';
  });
  if (label) {
    if (sec === -1) {
      label.textContent = 'AutoMix 自适应';
      label.style.color = '#38bdf8';
    } else if (sec > 0) {
      label.textContent = '已开启 · ' + sec + ' 秒无缝衔接';
      label.style.color = '#38bdf8';
    } else {
      label.textContent = '已关闭';
      label.style.color = 'var(--text-muted)';
    }
  }
}
function setSmartTransition(sec) {
  nativeBridge.haptic('tick');
  var raw = Number(sec || 0);
  var cleanSec = raw === -1 ? -1 : Math.max(0, Math.min(12, raw));
  state.smartTransitionSec = cleanSec;
  crossfadePreloadedForTrackId = '';
  try {
    localStorage.setItem('joefree_smart_transition_v1', String(cleanSec));
  } catch (_) {}
  nativeBridge.setSmartTransition(cleanSec);
  updateSmartTransitionUI();
  if (cleanSec === -1) {
    showMiniNotice('已开启 AutoMix 智能过渡（随机/循环通用 · 实时尾奏响度自适应衔接）');
  } else if (cleanSec > 0) {
    showMiniNotice('已开启智能过渡（' + cleanSec + ' 秒等功率淡入淡出）');
  } else {
    showMiniNotice('已关闭智能过渡');
  }
}
function getPredictedNextTrackIndex() {
  if (!state.queue || state.queue.length <= 1 || state.playMode === 'one') return -1;
  if (state.playMode === 'shuffle') {
    return peekNextShuffleIndex();
  }
  return (state.currentIndex + 1) % state.queue.length;
}
function preloadNextTrackForCrossfade() {
  return _preloadNextTrackForCrossfade.apply(this, arguments);
}
function _preloadNextTrackForCrossfade() {
  _preloadNextTrackForCrossfade = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee75() {
    var cur, nextIdx, nextTrack, nextUrl, _t70;
    return _regenerator().w(function (_context76) {
      while (1) switch (_context76.p = _context76.n) {
        case 0:
          if (!(!state.nativeExoActive || state.sleepTimerStopAfterTrack || state.playMode === 'one')) {
            _context76.n = 1;
            break;
          }
          return _context76.a(2);
        case 1:
          cur = state.queue[state.currentIndex];
          if (!(!cur || crossfadePreloadedForTrackId === cur.id)) {
            _context76.n = 2;
            break;
          }
          return _context76.a(2);
        case 2:
          nextIdx = getPredictedNextTrackIndex();
          if (!(nextIdx < 0 || nextIdx === state.currentIndex)) {
            _context76.n = 3;
            break;
          }
          return _context76.a(2);
        case 3:
          nextTrack = state.queue[nextIdx];
          if (!(!nextTrack || nextTrack.isLocal)) {
            _context76.n = 4;
            break;
          }
          return _context76.a(2);
        case 4:
          crossfadePreloadedForTrackId = cur.id;
          _context76.p = 5;
          _context76.n = 6;
          return hydrateTrackAudioIfNeeded(nextTrack, false);
        case 6:
          nextUrl = _context76.v;
          if (!(nextUrl && /^https?:\/\//i.test(nextUrl) && state.queue[state.currentIndex] === cur)) {
            _context76.n = 7;
            break;
          }
          _context76.n = 7;
          return nativeBridge.preloadNextNativeTrack(nextTrack, nextUrl);
        case 7:
          _context76.n = 9;
          break;
        case 8:
          _context76.p = 8;
          _t70 = _context76.v;
        case 9:
          return _context76.a(2);
      }
    }, _callee75, null, [[5, 8]]);
  }));
  return _preloadNextTrackForCrossfade.apply(this, arguments);
}
var lastSleepUserInteractTs = Date.now();
var sleepSmartExtCount = 0;
function persistSleepPrefs() {
  try {
    localStorage.setItem('joefree_sleep_prefs_v1', JSON.stringify({
      lastMinutes: state.sleepLastMinutes || 20,
      finishTrack: !!state.sleepFinishCurrentTrack,
      smartMode: !!state.sleepSmartMode
    }));
  } catch (_) {}
}
function touchSleepInteractionActivity() {
  lastSleepUserInteractTs = Date.now();
}
function openMoreActionDrawer() {
  closeUtilityPopovers();
  closeAllDrawers();
  updateSleepTimerUI();
  updateSmartTransitionUI();
  updateLyricsSpectrumToggleUI();
  openBackdrop();
  var d = document.getElementById('moreActionDrawer');
  if (d) d.classList.add('open');
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
}
function openSleepTimerDrawer() {
  nativeBridge.haptic('tick');
  closeUtilityPopovers();
  closeAllDrawers();
  updateSleepTimerUI();
  openBackdrop();
  var d = document.getElementById('sleepTimerDrawer');
  if (d) d.classList.add('open');
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
}
var SLEEP_SEG_ORDER = [10, 20, 30, 45, 60, 90];
function syncSleepSegmentedVisual(mins, isActive) {
  var thumb = document.getElementById('sleepSegThumb');
  var target = Number(mins || state.sleepLastMinutes || 20);
  var idx = SLEEP_SEG_ORDER.indexOf(target);
  if (idx < 0) {
    // 自定义分钟数自动贴靠最近刻度，滑块始终丝滑居中
    var bestI = 1;
    var bestDiff = 9999;
    SLEEP_SEG_ORDER.forEach(function (v, i) {
      var d = Math.abs(v - target);
      if (d < bestDiff) {
        bestDiff = d;
        bestI = i;
      }
    });
    idx = bestI;
  }
  if (thumb) {
    thumb.style.transform = 'translate3d(' + idx * 100 + '%, 0, 0)';
    thumb.style.opacity = isActive ? '1' : '0.72';
  }
  document.querySelectorAll('.sleep-seg-btn').forEach(function (btn, i) {
    btn.classList.toggle('active', i === idx);
  });
}
(function initSleepSegmentedDrag() {
  var ctrl = document.getElementById('sleepSegControl');
  if (!ctrl || ctrl.dataset.dragBound === '1') return;
  ctrl.dataset.dragBound = '1';
  var dragging = false;
  var lastIdx = -1;
  var pickIndex = function pickIndex(clientX) {
    var rect = ctrl.getBoundingClientRect();
    if (!rect.width) return -1;
    var ratio = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    return Math.floor(ratio * SLEEP_SEG_ORDER.length);
  };
  ctrl.addEventListener('pointerdown', function (e) {
    dragging = true;
    lastIdx = pickIndex(e.clientX);
    if (lastIdx >= 0) syncSleepSegmentedVisual(SLEEP_SEG_ORDER[lastIdx], true);
  });
  window.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var idx = pickIndex(e.clientX);
    if (idx >= 0 && idx !== lastIdx) {
      lastIdx = idx;
      nativeBridge.haptic('tick');
      syncSleepSegmentedVisual(SLEEP_SEG_ORDER[idx], true);
      var lastLabel = document.getElementById('sleepTimerLastLabel');
      if (lastLabel && state.sleepTimerEndTs <= Date.now()) {
        lastLabel.textContent = String(SLEEP_SEG_ORDER[idx]).padStart(2, '0') + ':00';
      }
    }
  });
  window.addEventListener('pointerup', function () {
    if (!dragging) return;
    dragging = false;
    if (lastIdx >= 0 && SLEEP_SEG_ORDER[lastIdx]) {
      setSleepTimer(SLEEP_SEG_ORDER[lastIdx]);
    }
  });
})();
function updateSleepTimerUI() {
  var label = document.getElementById('sleepTimerStatusLabel');
  var badge = document.getElementById('sleepTimerMiniBadge');
  var primaryTitle = document.getElementById('sleepDrawerPrimaryTitle');
  var lastLabel = document.getElementById('sleepTimerLastLabel');
  var masterSw = document.getElementById('sleepMasterSwitch');
  var smartSw = document.getElementById('sleepSmartSwitch');
  var finishChk = document.getElementById('sleepFinishTrackCheck');
  var isCounting = state.sleepTimerEndTs > Date.now();
  var isActive = isCounting || !!state.sleepTimerStopAfterTrack;
  if (masterSw) masterSw.classList.toggle('on', isActive);
  if (smartSw) smartSw.classList.toggle('on', !!state.sleepSmartMode);
  if (finishChk) finishChk.classList.toggle('checked', !!state.sleepFinishCurrentTrack);
  if (state.sleepTimerStopAfterTrack) {
    if (primaryTitle) primaryTitle.textContent = '定时将止';
    if (lastLabel) lastLabel.textContent = '本曲播完';
    if (label) {
      label.textContent = '播完本曲后关闭';
      label.style.color = '#fa233b';
    }
    if (badge) {
      badge.textContent = '1曲';
      badge.classList.remove('hidden');
    }
    syncSleepSegmentedVisual(state.sleepLastMinutes || 20, true);
    return;
  }
  if (isCounting) {
    var remainSec = Math.max(0, Math.ceil((state.sleepTimerEndTs - Date.now()) / 1000));
    var m = Math.floor(remainSec / 60);
    var s = remainSec % 60;
    var txt = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    if (primaryTitle) primaryTitle.textContent = state.sleepSmartMode ? '智能定时' : '剩余定时';
    if (lastLabel) lastLabel.textContent = txt;
    if (label) {
      label.textContent = txt + ' 后关闭';
      label.style.color = '#fa233b';
    }
    if (badge) {
      badge.textContent = m > 0 ? m + 'm' : s + 's';
      badge.classList.remove('hidden');
    }
    syncSleepSegmentedVisual(state.sleepTimerMode || state.sleepLastMinutes || 20, true);
  } else {
    var lastM = Math.max(1, Math.min(360, Number(state.sleepLastMinutes || 20)));
    if (primaryTitle) primaryTitle.textContent = '上次定时';
    if (lastLabel) lastLabel.textContent = String(lastM).padStart(2, '0') + ':00';
    if (label) {
      label.textContent = '未开启';
      label.style.color = 'var(--text-muted)';
    }
    if (badge) badge.classList.add('hidden');
    syncSleepSegmentedVisual(lastM, false);
  }
}
function toggleSleepTimerMaster() {
  var isActive = state.sleepTimerEndTs > Date.now() || !!state.sleepTimerStopAfterTrack;
  if (isActive) {
    setSleepTimer(0);
  } else {
    setSleepTimer(state.sleepLastMinutes || 20);
  }
}
function toggleCustomSleepBox() {
  nativeBridge.haptic('tick');
  var box = document.getElementById('customSleepBox');
  if (!box) return;
  var hiddenNow = box.classList.toggle('hidden');
  if (!hiddenNow) {
    var inp = document.getElementById('customSleepMinInput');
    if (inp) {
      inp.value = String(state.sleepLastMinutes || 20);
      setTimeout(function () {
        try {
          inp.focus();
          inp.select();
        } catch (_) {}
      }, 60);
    }
  }
}
function toggleSmartSleepMode() {
  nativeBridge.haptic('tick');
  state.sleepSmartMode = !state.sleepSmartMode;
  sleepSmartExtCount = 0;
  persistSleepPrefs();
  if (state.sleepSmartMode && state.sleepTimerEndTs <= Date.now() && !state.sleepTimerStopAfterTrack) {
    setSleepTimer(state.sleepLastMinutes || 20);
    showMiniNotice('已开启智能关闭 · 将按互动与助眠状态动态调节');
    return;
  }
  updateSleepTimerUI();
  showMiniNotice(state.sleepSmartMode ? '已开启智能关闭（夜间静默动态调节）' : '已关闭智能动态调节');
}
function toggleSleepFinishTrack() {
  nativeBridge.haptic('tick');
  state.sleepFinishCurrentTrack = !state.sleepFinishCurrentTrack;
  persistSleepPrefs();
  updateSleepTimerUI();
  showMiniNotice(state.sleepFinishCurrentTrack ? '到点后将播完整首当前歌曲再暂停' : '到点后将柔和淡出并立即暂停');
}
function setSleepTimer(mode) {
  nativeBridge.haptic('tick');
  if (sleepTimerInterval) {
    clearInterval(sleepTimerInterval);
    sleepTimerInterval = null;
  }
  state.sleepTimerStopAfterTrack = false;
  state.sleepTimerEndTs = 0;
  sleepSmartExtCount = 0;
  if (!mode || mode === 0 || mode === '0') {
    state.sleepTimerMode = 0;
    audioEl.volume = state.actualGain;
    nativeBridge.setVolume(state.actualGain);
    updateSleepTimerUI();
    showMiniNotice('已关闭定时关闭');
    return;
  }
  var mins = Math.max(1, Math.min(360, Number(mode) || 20));
  state.sleepTimerMode = mins;
  state.sleepLastMinutes = mins;
  persistSleepPrefs();
  state.sleepTimerEndTs = Date.now() + mins * 60 * 1000;
  touchSleepInteractionActivity();
  updateSleepTimerUI();
  showMiniNotice('已开启 ' + mins + ' 分钟定时关闭' + (state.sleepFinishCurrentTrack ? '（播完整首停止）' : ''));
  sleepTimerInterval = setInterval(function () {
    var nowMs = Date.now();
    var remainMs = state.sleepTimerEndTs - nowMs;

    // 智能关闭：若距结束不足 2 分钟且用户最近 90 秒仍在操作切歌，自动顺延 10 分钟（最多 2 次）
    if (state.sleepSmartMode && remainMs > 0 && remainMs <= 120000 && sleepSmartExtCount < 2) {
      if (nowMs - lastSleepUserInteractTs < 90000) {
        sleepSmartExtCount += 1;
        state.sleepTimerEndTs += 10 * 60 * 1000;
        remainMs = state.sleepTimerEndTs - nowMs;
        showMiniNotice('智能关闭检测到您仍在听歌，已自动顺延 10 分钟');
      }
    }
    if (remainMs <= 0) {
      clearInterval(sleepTimerInterval);
      sleepTimerInterval = null;
      state.sleepTimerEndTs = 0;
      var trackRemainSec = Math.max(0, Number(state.duration || 0) - Number(state.currentTime || 0));
      if (state.sleepFinishCurrentTrack && state.isPlaying && trackRemainSec > 3) {
        state.sleepTimerStopAfterTrack = true;
        nativeBridge.clearPreloadedNext();
        audioEl.volume = state.actualGain;
        nativeBridge.setVolume(state.actualGain);
        updateSleepTimerUI();
        showMiniNotice('定时时间到，将在播完当前歌曲后自动暂停');
        return;
      }
      state.sleepTimerMode = 0;
      audioEl.pause();
      synthEngine.stop();
      nativeBridge.setNativePlaying(false);
      audioEl.volume = state.actualGain;
      nativeBridge.setVolume(state.actualGain);
      setPlayingState(false);
      updateSleepTimerUI();
      showMiniNotice('定时时间到，已自动暂停播放 · 晚安');
      return;
    }

    // 柔和淡出：未选播完整首时最后 5 秒线性渐弱；智能助眠且深夜静默 10 分钟以上最后 60 秒轻度降音
    if (!state.sleepFinishCurrentTrack && remainMs <= 5000 && state.isPlaying) {
      var fadeRatio = Math.max(0.05, remainMs / 5000);
      audioEl.volume = state.actualGain * fadeRatio;
      nativeBridge.setVolume(state.actualGain * fadeRatio);
    } else if (state.sleepSmartMode && remainMs <= 60000 && nowMs - lastSleepUserInteractTs > 10 * 60 * 1000 && state.isPlaying) {
      var gentle = Math.max(0.68, 0.68 + 0.32 * (remainMs / 60000));
      audioEl.volume = state.actualGain * gentle;
      nativeBridge.setVolume(state.actualGain * gentle);
    }
    updateSleepTimerUI();
  }, 1000);
}
function applyCustomSleepTimer() {
  var inp = document.getElementById('customSleepMinInput');
  var mins = parseInt((inp ? inp.value : '').trim(), 10);
  if (!isFinite(mins) || mins < 1 || mins > 360) {
    showMiniNotice('请输入 1 ~ 360 之间的分钟数');
    return;
  }
  var box = document.getElementById('customSleepBox');
  if (box) box.classList.add('hidden');
  if (inp) inp.value = '';
  setSleepTimer(mins);
}
function openQualitySourceDrawer() {
  closeUtilityPopovers();
  closeAllDrawers();
  var track = state.queue[state.currentIndex];
  if (track) applyUserPinToTrack(track);
  var detailEl = document.getElementById('qualityCurrentDetail');
  if (detailEl && track) {
    detailEl.textContent = (track.manualPinned ? '已锁定此曲音源：' : '当前：') + (track.qualityTag || formatQualityBadge(state.preferredQuality)) + ' · ' + (track.source || '聚合源');
  }
  var lockHintEl = document.getElementById('qualitySourceLockHint');
  if (lockHintEl && track) {
    lockHintEl.textContent = track.manualPinned ? '已记住此曲 · 切歌/重进均保留' : '切换后自动永久记住此曲';
  }
  var activeProv = track ? track.pinnedProvider || track.provider || '' : '';
  document.querySelectorAll('.source-channel-btn').forEach(function (btn) {
    var p = btn.getAttribute('data-src-prov');
    var isHit = !!(track && (track.manualPinned && p === activeProv || !track.manualPinned && p === 'auto'));
    btn.classList.toggle('active-locked', isHit);
  });
  document.querySelectorAll('.quality-opt-row').forEach(function (row) {
    var br = row.getAttribute('data-br');
    var chk = row.querySelector('.quality-check');
    if (chk) chk.textContent = br === String(state.preferredQuality) ? '✓' : '';
  });
  openBackdrop();
  var d = document.getElementById('qualitySourceDrawer');
  if (d) d.classList.add('open');
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
}
function selectAudioQuality(_x47) {
  return _selectAudioQuality.apply(this, arguments);
}
function _selectAudioQuality() {
  _selectAudioQuality = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee76(br) {
    var track, resumeSec, wasPlaying, url, ok, _t71;
    return _regenerator().w(function (_context77) {
      while (1) switch (_context77.p = _context77.n) {
        case 0:
          state.preferredQuality = String(br || '320');
          try {
            localStorage.setItem('joefree_preferred_br_v1', state.preferredQuality);
          } catch (_) {}
          closeAllDrawers();
          track = state.queue[state.currentIndex];
          if (!(!track || track.isLocal)) {
            _context77.n = 1;
            break;
          }
          showMiniNotice('已将首选音质设为 ' + formatQualityBadge(state.preferredQuality));
          return _context77.a(2);
        case 1:
          resumeSec = state.currentTime || 0;
          wasPlaying = state.isPlaying;
          track.audioUrl = '';
          track._failedProviders = {};
          showMiniNotice('正在切换至 ' + formatQualityBadge(state.preferredQuality) + '...');
          _context77.n = 2;
          return hydrateTrackAudioIfNeeded(track, true);
        case 2:
          url = _context77.v;
          if (!(url && state.queue[state.currentIndex] === track)) {
            _context77.n = 9;
            break;
          }
          syncTrackMetaToUI();
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url))) {
            _context77.n = 4;
            break;
          }
          _context77.n = 3;
          return nativeBridge.playNativeTrack(track, url, resumeSec, state.actualGain);
        case 3:
          ok = _context77.v;
          if (!ok) {
            _context77.n = 4;
            break;
          }
          state.nativeExoActive = true;
          if (!wasPlaying) nativeBridge.setNativePlaying(false);
          showMiniNotice('已切换为 ' + (track.qualityTag || formatQualityBadge(state.preferredQuality)));
          return _context77.a(2);
        case 4:
          audioEl.src = url;
          audioEl.volume = state.actualGain;
          _context77.p = 5;
          _context77.n = 6;
          return audioEl.play();
        case 6:
          if (resumeSec > 1) seekToTime(resumeSec);
          if (!wasPlaying) audioEl.pause();
          showMiniNotice('已切换为 ' + (track.qualityTag || formatQualityBadge(state.preferredQuality)));
          _context77.n = 8;
          break;
        case 7:
          _context77.p = 7;
          _t71 = _context77.v;
        case 8:
          _context77.n = 10;
          break;
        case 9:
          showMiniNotice('该曲暂不支持更高音质，已保持当前最佳音质');
        case 10:
          return _context77.a(2);
      }
    }, _callee76, null, [[5, 7]]);
  }));
  return _selectAudioQuality.apply(this, arguments);
}
function switchCurrentTrackProvider(_x48) {
  return _switchCurrentTrackProvider.apply(this, arguments);
}
function _switchCurrentTrackProvider() {
  _switchCurrentTrackProvider = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee77(targetProv) {
    var track, resumeSec, wasPlaying, prevState, isResetAuto, tempProbe, url, cmdSeq, ok, _t72;
    return _regenerator().w(function (_context78) {
      while (1) switch (_context78.p = _context78.n) {
        case 0:
          track = state.queue[state.currentIndex];
          closeAllDrawers();
          if (!(!track || track.isLocal)) {
            _context78.n = 1;
            break;
          }
          return _context78.a(2);
        case 1:
          resumeSec = state.currentTime || 0;
          wasPlaying = state.isPlaying;
          prevState = {
            audioUrl: track.audioUrl,
            audioReferer: track.audioReferer,
            audioUserAgent: track.audioUserAgent,
            provider: track.provider,
            providerTrackId: track.providerTrackId,
            pinnedProvider: track.pinnedProvider,
            pinnedTrackId: track.pinnedTrackId,
            customPluginId: track.customPluginId,
            source: track.source,
            qualityTag: track.qualityTag,
            isPreview: track.isPreview
          };
          isResetAuto = targetProv === 'auto';
          if (isResetAuto) {
            clearUserPinnedSource(track);
          }
          tempProbe = Object.assign({}, track, {
            audioUrl: '',
            pinnedProvider: '',
            pinnedTrackId: '',
            manualPinned: false,
            _failedProviders: {},
            _strictSingleProvider: isResetAuto ? '' : targetProv,
            _forceAutoOptimize: isResetAuto,
            _pinManualOnSuccess: !isResetAuto
          });
          showMiniNotice(isResetAuto ? '正在多源比选最佳原唱...' : '正在切换并锁定该曲音源...');
          _context78.n = 2;
          return hydrateTrackAudioIfNeeded(tempProbe, true);
        case 2:
          url = _context78.v;
          if (!(url && state.queue[state.currentIndex] === track)) {
            _context78.n = 9;
            break;
          }
          track.audioUrl = url;
          track.audioReferer = tempProbe.audioReferer || '';
          track.audioUserAgent = tempProbe.audioUserAgent || '';
          track.source = tempProbe.source || targetProv;
          track.provider = tempProbe.provider || (isResetAuto ? track.provider : targetProv);
          track.providerTrackId = tempProbe.providerTrackId || '';
          track.pinnedProvider = tempProbe.pinnedProvider || track.provider;
          track.pinnedTrackId = tempProbe.pinnedTrackId || track.providerTrackId;
          track._resolvedByProvider = track.provider;
          track.manualPinned = !isResetAuto;
          track.customPluginId = tempProbe.customPluginId || '';
          track.qualityTag = tempProbe.qualityTag || '';
          track.isPreview = !!tempProbe.isPreview;
          if (tempProbe.neteaseId) track.neteaseId = tempProbe.neteaseId;
          if (tempProbe.jooxId) track.jooxId = tempProbe.jooxId;
          if (tempProbe.tencentId) track.tencentId = tempProbe.tencentId;
          if (tempProbe.tencentMid) track.tencentMid = tempProbe.tencentMid;
          if (tempProbe.bvid) track.bvid = tempProbe.bvid;
          pinResolvedSourceToTrack(track, track.provider, track.pinnedTrackId || track.providerTrackId || track.id, tempProbe.actualBr || 0, tempProbe.actualSizeBytes || 0, !isResetAuto);
          syncQueueToNativeService();
          syncTrackMetaToUI();
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url))) {
            _context78.n = 4;
            break;
          }
          cmdSeq = ++playbackCommandSeq;
          lastCommandWallMs = Date.now();
          _context78.n = 3;
          return nativeBridge.playNativeTrack(track, url, resumeSec, state.actualGain, cmdSeq);
        case 3:
          ok = _context78.v;
          if (!ok) {
            _context78.n = 4;
            break;
          }
          state.nativeExoActive = true;
          state.nativeExoErrored = false;
          state.nativeExoEnded = false;
          if (!wasPlaying) nativeBridge.setNativePlaying(false, ++playbackCommandSeq);
          showMiniNotice(isResetAuto ? '已智能寻优至 ' + (track.source || '') : '已锁定 ' + (track.source || targetProv) + '（切歌/重进均记住）');
          return _context78.a(2);
        case 4:
          audioEl.src = url;
          audioEl.volume = state.actualGain;
          _context78.p = 5;
          _context78.n = 6;
          return audioEl.play();
        case 6:
          if (resumeSec > 1) seekToTime(resumeSec);
          if (!wasPlaying) audioEl.pause();
          showMiniNotice(isResetAuto ? '已智能寻优至 ' + (track.source || '') : '已锁定 ' + (track.source || targetProv) + '（切歌/重进均记住）');
          _context78.n = 8;
          break;
        case 7:
          _context78.p = 7;
          _t72 = _context78.v;
          Object.assign(track, prevState);
          syncTrackMetaToUI();
          showMiniNotice('目标源起播失败，已保留原通道');
        case 8:
          _context78.n = 10;
          break;
        case 9:
          showMiniNotice('目标源道暂无原唱完整流，已自动保留原通道');
        case 10:
          return _context78.a(2);
      }
    }, _callee77, null, [[5, 7]]);
  }));
  return _switchCurrentTrackProvider.apply(this, arguments);
}
document.addEventListener('click', function () {
  closeUtilityPopovers();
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
  _downloadCurrentTrack = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee78() {
    var track, iconEl, blob, ext, url, resp, safeName, savedMsg, b64, saved, objUrl, a, _t73, _t74;
    return _regenerator().w(function (_context79) {
      while (1) switch (_context79.p = _context79.n) {
        case 0:
          if (!downloadingBusy) {
            _context79.n = 1;
            break;
          }
          return _context79.a(2);
        case 1:
          track = state.queue[state.currentIndex];
          if (track) {
            _context79.n = 2;
            break;
          }
          return _context79.a(2);
        case 2:
          downloadingBusy = true;
          iconEl = document.getElementById('downloadIconSvg');
          if (iconEl) {
            iconEl.classList.add('animate-pulse');
          }
          _context79.p = 3;
          blob = null;
          ext = '.m4a';
          _t73 = track.audioUrl;
          if (_t73) {
            _context79.n = 5;
            break;
          }
          _context79.n = 4;
          return hydrateTrackAudioIfNeeded(track);
        case 4:
          _t73 = _context79.v;
        case 5:
          url = _t73;
          if (!url) {
            _context79.n = 11;
            break;
          }
          _context79.p = 6;
          _context79.n = 7;
          return fetch(url);
        case 7:
          resp = _context79.v;
          if (!resp.ok) {
            _context79.n = 9;
            break;
          }
          _context79.n = 8;
          return resp.blob();
        case 8:
          blob = _context79.v;
          if (blob.type.includes('mpeg') || url.includes('.mp3')) ext = '.mp3';else if (blob.type.includes('flac')) ext = '.flac';else if (blob.type.includes('wav')) ext = '.wav';
        case 9:
          _context79.n = 11;
          break;
        case 10:
          _context79.p = 10;
          _t74 = _context79.v;
        case 11:
          if (!blob) {
            blob = generateFallbackWavBlob(6);
            ext = '.wav';
          }
          safeName = (track.title + ' - ' + track.artist).replace(/[\\/:*?"<>|]/g, '_') + ext;
          savedMsg = '已下载至本地：' + safeName;
          if (!nativeBridge.isNativeAndroid()) {
            _context79.n = 14;
            break;
          }
          _context79.n = 12;
          return blobToBase64(blob);
        case 12:
          b64 = _context79.v;
          _context79.n = 13;
          return nativeBridge.saveAudioFile(safeName, blob.type || 'audio/mpeg', b64);
        case 13:
          saved = _context79.v;
          if (saved && saved.savedPath) {
            savedMsg = '已保存到手机：' + saved.savedPath;
          }
          _context79.n = 15;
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
          _context79.p = 16;
          setTimeout(function () {
            downloadingBusy = false;
            if (iconEl) {
              iconEl.classList.remove('animate-pulse');
              iconEl.innerHTML = '<path d="M20 15v3.2a2.2 2.2 0 0 1-2.2 2.2H6.2A2.2 2.2 0 0 1 4 18.2V15"></path>' + '<polyline points="7.5 10.2 12 14.8 16.5 10.2"></polyline>' + '<line x1="12" y1="14.8" x2="12" y2="3.8"></line>';
            }
          }, 1800);
          return _context79.f(16);
        case 17:
          return _context79.a(2);
      }
    }, _callee78, null, [[6, 10], [3,, 16, 17]]);
  }));
  return _downloadCurrentTrack.apply(this, arguments);
}
function toggleCurrentLike() {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  nativeBridge.haptic('click');
  var nowLiked = !track.liked;
  track.liked = nowLiked;
  nativeBridge.setTrackLiked(nowLiked);
  var key = getTrackPinKey(track) || normalizeMusicText(track.title + '|' + (track.artist || '').split('/')[0]);
  if (nowLiked) {
    var existIdx = state.likedTracks.findIndex(function (t) {
      return t.id === track.id || getTrackPinKey(t) && getTrackPinKey(t) === key;
    });
    if (existIdx < 0) {
      state.likedTracks.unshift(Object.assign({}, track, {
        liked: true
      }));
    } else {
      // 若已在喜欢列表，同步写入当前已锁定的音源与音质，防止收藏里仍残留旧默认源
      Object.assign(state.likedTracks[existIdx], {
        liked: true,
        provider: track.provider || state.likedTracks[existIdx].provider,
        providerTrackId: track.providerTrackId || state.likedTracks[existIdx].providerTrackId,
        pinnedProvider: track.pinnedProvider || state.likedTracks[existIdx].pinnedProvider,
        pinnedTrackId: track.pinnedTrackId || state.likedTracks[existIdx].pinnedTrackId,
        manualPinned: !!(track.manualPinned || state.likedTracks[existIdx].manualPinned),
        source: track.source || state.likedTracks[existIdx].source,
        qualityTag: track.qualityTag || state.likedTracks[existIdx].qualityTag
      });
    }
    spotifyRecordSignal(track, +5);
    showMiniNotice(track.manualPinned ? '已收藏到「我喜欢的音乐」（同步保留当前锁定音源）' : '已收藏到「我喜欢的音乐」');
  } else {
    state.likedTracks = state.likedTracks.filter(function (t) {
      return t.id !== track.id && getTrackPinKey(t) !== key;
    });
  }
  syncLikedFlagsAcrossLists();
  persistUserVault();
  syncTrackMetaToUI();
}
var switchingSourceBusy = false;
function cycleTrackPluginSource() {
  return _cycleTrackPluginSource.apply(this, arguments);
}
function _cycleTrackPluginSource() {
  _cycleTrackPluginSource = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee79() {
    var track, candidates, labelMap, curKey, curIdx, startIdx, orderedToTry, i, key, prevState, resumeSec, wasPlaying, skippedLabels, winnerProbe, winnerKey, k, targetKey, tempProbe, _nextUrl, isSameStream, isDowngradePreview, nextUrl, cmdSeq, ok, _t75;
    return _regenerator().w(function (_context80) {
      while (1) switch (_context80.p = _context80.n) {
        case 0:
          track = state.queue[state.currentIndex];
          if (!(!track || track.isLocal || switchingSourceBusy)) {
            _context80.n = 1;
            break;
          }
          return _context80.a(2);
        case 1:
          // 动态构建全量可用通道环（内置全音源 + 已启用的第三方自定义插件 + LX 音源），断路器式顺序级联跳过无源通道
          candidates = [];
          labelMap = {
            netease: '网易云官方',
            joox: 'JOOX 亚太',
            tencent: 'QQ音乐',
            kuwo: '酷我音乐',
            kugou: '酷狗音乐',
            bilibili: 'B站高品',
            audius: 'Audius 独立',
            'lx-custom': 'LX 第三方源'
          };
          ['netease', 'tencent', 'joox', 'bilibili', 'audius'].forEach(function (prov) {
            if (isProviderEnabled(prov)) candidates.push(prov);
          });
          (state.plugins || []).forEach(function (p) {
            if (p && p.enabled && p.isCustomPlugin && runtimePlugins.has(p.id)) {
              var key = 'custom:' + p.id;
              candidates.push(key);
              labelMap[key] = p.name || '自定义插件';
            }
          });
          if (lxCustomSourceResolvers.size > 0) {
            candidates.push('lx-custom');
          }
          if (!(candidates.length < 2)) {
            _context80.n = 2;
            break;
          }
          showMiniNotice('当前仅开启 1 个可播音源，可在「我的 → 全球音源引擎」开启更多通道');
          return _context80.a(2);
        case 2:
          curKey = track.customPluginId ? 'custom:' + track.customPluginId : track.pinnedProvider || track.provider || '';
          curIdx = candidates.indexOf(curKey);
          startIdx = curIdx >= 0 ? (curIdx + 1) % candidates.length : 0;
          orderedToTry = [];
          for (i = 0; i < candidates.length; i++) {
            key = candidates[(startIdx + i) % candidates.length];
            if (key !== curKey) orderedToTry.push(key);
          }
          if (orderedToTry.length) {
            _context80.n = 3;
            break;
          }
          showMiniNotice('当前已是唯一可用音源');
          return _context80.a(2);
        case 3:
          switchingSourceBusy = true;
          nativeBridge.haptic('tick');
          prevState = {
            audioUrl: track.audioUrl,
            audioReferer: track.audioReferer,
            audioUserAgent: track.audioUserAgent,
            provider: track.provider,
            providerTrackId: track.providerTrackId,
            pinnedProvider: track.pinnedProvider,
            pinnedTrackId: track.pinnedTrackId,
            customPluginId: track.customPluginId,
            source: track.source,
            qualityTag: track.qualityTag,
            isPreview: track.isPreview
          };
          resumeSec = state.currentTime || 0;
          wasPlaying = state.isPlaying;
          skippedLabels = [];
          showMiniNotice('正在探测下一个可用音源（' + (labelMap[orderedToTry[0]] || orderedToTry[0]) + '）...');
          _context80.p = 4;
          winnerProbe = null;
          winnerKey = '';
          k = 0;
        case 5:
          if (!(k < orderedToTry.length)) {
            _context80.n = 10;
            break;
          }
          if (!(state.queue[state.currentIndex] !== track)) {
            _context80.n = 6;
            break;
          }
          return _context80.a(2);
        case 6:
          targetKey = orderedToTry[k];
          tempProbe = Object.assign({}, track, {
            audioUrl: '',
            audioReferer: '',
            audioUserAgent: '',
            pinnedProvider: '',
            pinnedTrackId: '',
            manualPinned: false,
            source: '',
            isPreview: false,
            _failedProviders: {},
            _strictSingleProvider: targetKey,
            _pinManualOnSuccess: true
          });
          _context80.n = 7;
          return hydrateTrackAudioIfNeeded(tempProbe, true);
        case 7:
          _nextUrl = _context80.v;
          isSameStream = _nextUrl && prevState.audioUrl && _nextUrl === prevState.audioUrl;
          isDowngradePreview = tempProbe.isPreview && !prevState.isPreview;
          if (!(_nextUrl && !isSameStream && !isDowngradePreview)) {
            _context80.n = 8;
            break;
          }
          winnerProbe = tempProbe;
          winnerKey = targetKey;
          return _context80.a(3, 10);
        case 8:
          skippedLabels.push(labelMap[targetKey] || targetKey);
        case 9:
          k++;
          _context80.n = 5;
          break;
        case 10:
          if (!(!winnerProbe || !winnerProbe.audioUrl)) {
            _context80.n = 11;
            break;
          }
          showMiniNotice('已探测 ' + skippedLabels.slice(0, 4).join(' / ') + '，暂未找到其他完整音源，已保持当前通道');
          return _context80.a(2);
        case 11:
          nextUrl = winnerProbe.audioUrl;
          track.audioUrl = nextUrl;
          track.audioReferer = winnerProbe.audioReferer || '';
          track.audioUserAgent = winnerProbe.audioUserAgent || '';
          track.source = winnerProbe.source || labelMap[winnerKey] || winnerKey;
          track.provider = winnerProbe.provider || (winnerKey.indexOf('custom:') === 0 ? 'custom-plugin' : winnerKey);
          track.providerTrackId = winnerProbe.providerTrackId || '';
          track.pinnedProvider = winnerProbe.pinnedProvider || track.provider;
          track.pinnedTrackId = winnerProbe.pinnedTrackId || winnerProbe.providerTrackId || '';
          track._resolvedByProvider = track.provider;
          track.manualPinned = true;
          track.customPluginId = winnerProbe.customPluginId || '';
          track.qualityTag = winnerProbe.qualityTag || '';
          track.isPreview = !!winnerProbe.isPreview;
          if (winnerProbe.neteaseId) track.neteaseId = winnerProbe.neteaseId;
          if (winnerProbe.jooxId) track.jooxId = winnerProbe.jooxId;
          if (winnerProbe.tencentId) track.tencentId = winnerProbe.tencentId;
          if (winnerProbe.tencentMid) track.tencentMid = winnerProbe.tencentMid;
          if (winnerProbe.bvid) track.bvid = winnerProbe.bvid;
          pinResolvedSourceToTrack(track, track.provider, track.pinnedTrackId || track.providerTrackId || track.id, winnerProbe.actualBr || 0, winnerProbe.actualSizeBytes || 0, true);
          syncQueueToNativeService();
          syncTrackMetaToUI();
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(nextUrl))) {
            _context80.n = 13;
            break;
          }
          cmdSeq = ++playbackCommandSeq;
          lastCommandWallMs = Date.now();
          _context80.n = 12;
          return nativeBridge.playNativeTrack(track, nextUrl, resumeSec, state.actualGain, cmdSeq);
        case 12:
          ok = _context80.v;
          if (!ok) {
            _context80.n = 13;
            break;
          }
          state.nativeExoActive = true;
          state.nativeExoErrored = false;
          state.nativeExoEnded = false;
          if (!wasPlaying) nativeBridge.setNativePlaying(false, ++playbackCommandSeq);
          showMiniNotice('已锁定 ' + track.source + '（切歌/收藏/重启均记住）');
          return _context80.a(2);
        case 13:
          audioEl.src = nextUrl;
          audioEl.volume = state.actualGain;
          _context80.p = 14;
          _context80.n = 15;
          return audioEl.play();
        case 15:
          if (resumeSec > 1) seekToTime(resumeSec);
          if (!wasPlaying) audioEl.pause();
          showMiniNotice('已锁定 ' + track.source + '（切歌/收藏/重启均记住）');
          _context80.n = 17;
          break;
        case 16:
          _context80.p = 16;
          _t75 = _context80.v;
          Object.assign(track, prevState);
          syncTrackMetaToUI();
          showMiniNotice('目标音源起播失败，已恢复原通道');
        case 17:
          _context80.p = 17;
          switchingSourceBusy = false;
          return _context80.f(17);
        case 18:
          return _context80.a(2);
      }
    }, _callee79, null, [[14, 16], [4,, 17, 18]]);
  }));
  return _cycleTrackPluginSource.apply(this, arguments);
}
/* =========================================================================
   11. JoeRec V3 混合推荐引擎（升级自 Spotify BaRT + SASRec 双时间尺度会话感知）：
       ① 长期口味图谱 + 30 分钟短期会话即时意图（45% 此刻心境 + 55% 长期偏好）
       ② 连续完播率平滑回报曲线 + 近期高频重听疲劳衰减（防听腻歌刷屏，改为推同好延伸曲）
       ③ 真实千万级协同图谱（网易云 simiSong/simiPlaylist + Deezer Related）+ UCB/Thompson Bandit
       ④ 多维 MMR V3（歌手去重 + 语种均衡 + 疲劳冷却 + 可解释推荐理由）
   ========================================================================= */
function getCurrentRecPeriodKey() {
  var hour = new Date().getHours();
  if (state.volumeTier === 20 || hour >= 23 || hour < 6) return 'night';
  if (hour < 11) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}
function pushSessionContextEvent(track, ratio) {
  if (!track || !track.title) return;
  var now = Date.now();
  var primaryArtist = (track.artist || '').split(/[\/,&、]/)[0].trim();
  var list = Array.isArray(state.sessionContext) ? state.sessionContext : [];
  state.sessionContext = list.filter(function (x) {
    return x && now - x.ts < 30 * 60 * 1000;
  });
  state.sessionContext.unshift({
    id: track.id,
    title: track.title,
    artist: primaryArtist,
    genre: track.genre || (/[\u4e00-\u9fa5]/.test(track.title + primaryArtist) ? 'chinese' : 'ukus'),
    period: getCurrentRecPeriodKey(),
    ratio: Number(ratio || 0),
    ts: now,
    track: Object.assign({}, track)
  });
  if (state.sessionContext.length > 8) state.sessionContext.length = 8;
}
function recordPlayTransitionSignal() {
  if (!state.trackStartTimestamp) return;
  var listenedSec = (Date.now() - state.trackStartTimestamp) / 1000;
  var prevTrack = state.queue[state.currentIndex];
  if (!prevTrack) return;
  var total = Math.max(25, prevTrack.duration || 180);
  var ratio = Math.min(1.5, listenedSec / total);
  updateLatestPlayLogDuration(prevTrack.id, listenedSec, ratio >= 0.8);
  if (listenedSec > 1.5 && listenedSec < 8 && ratio < 0.08) {
    // 8 秒内极速快切 -> 强负采样
    spotifyRecordSignal(prevTrack, -5);
  } else if (listenedSec >= 8 && ratio < 0.25) {
    // 前 25% 放弃 -> 轻负采样
    spotifyRecordSignal(prevTrack, -2.2);
  } else if (ratio >= 0.85) {
    // 完整收听 -> 强正反馈 + 写入短期意图
    spotifyRecordSignal(prevTrack, +4.5);
    pushSessionContextEvent(prevTrack, ratio);
  } else if (ratio >= 0.5) {
    // 平滑线性回报（0.5 ~ 0.85 -> +1.6 ~ +3.6）
    var smoothDelta = Number((1.6 + (ratio - 0.5) / 0.35 * 2.0).toFixed(2));
    spotifyRecordSignal(prevTrack, smoothDelta);
    pushSessionContextEvent(prevTrack, ratio);
  } else if (ratio >= 0.25) {
    spotifyRecordSignal(prevTrack, +0.5);
  }
}
function ensureTasteProfileSchema() {
  if (!state.tasteProfile) state.tasteProfile = {};
  if (!state.tasteProfile.artists) state.tasteProfile.artists = {};
  if (!state.tasteProfile.artistStats) state.tasteProfile.artistStats = {};
  if (!state.tasteProfile.genres) state.tasteProfile.genres = {};
  if (!state.tasteProfile.periodArtists) {
    state.tasteProfile.periodArtists = {
      morning: {},
      afternoon: {},
      evening: {},
      night: {}
    };
  }
  if (!state.tasteProfile.skippedIds) state.tasteProfile.skippedIds = {};
  if (!state.tasteProfile.dislikedIds) state.tasteProfile.dislikedIds = {};
}
function applySpotifyTimeDecay() {
  ensureTasteProfileSchema();
  var now = Date.now();
  var hoursElapsed = Math.max(0, (now - (state.tasteProfile.lastUpdated || now)) / 3600000);
  if (hoursElapsed < 0.5) return;
  var decay = Math.exp(-0.012 * hoursElapsed);
  Object.keys(state.tasteProfile.artists).forEach(function (k) {
    state.tasteProfile.artists[k] = Number((state.tasteProfile.artists[k] * decay).toFixed(2));
  });
  Object.keys(state.tasteProfile.genres).forEach(function (k) {
    state.tasteProfile.genres[k] = Number((state.tasteProfile.genres[k] * decay).toFixed(2));
  });
  Object.keys(state.tasteProfile.artistStats).forEach(function (k) {
    var st = state.tasteProfile.artistStats[k];
    if (st) {
      st.alpha = Math.max(1, Number((1 + (st.alpha - 1) * decay).toFixed(2)));
      st.beta = Math.max(1, Number((1 + (st.beta - 1) * decay).toFixed(2)));
    }
  });
  state.tasteProfile.lastUpdated = now;
}
function spotifyRecordSignal(track, delta) {
  if (!track) return;
  applySpotifyTimeDecay();
  var primaryArtist = (track.artist || '').split(/[\/,&、]/)[0].trim();
  var periodKey = getCurrentRecPeriodKey();
  if (primaryArtist) {
    state.tasteProfile.artists[primaryArtist] = Math.max(0, Number(((state.tasteProfile.artists[primaryArtist] || 3) + delta).toFixed(2)));
    var st = state.tasteProfile.artistStats[primaryArtist] || {
      alpha: 1.5,
      beta: 1.5,
      lastTs: 0
    };
    if (delta > 0) st.alpha = Number((st.alpha + Math.min(4, delta * 0.65)).toFixed(2));else st.beta = Number((st.beta + Math.min(6, Math.abs(delta) * 0.85)).toFixed(2));
    st.lastTs = Date.now();
    state.tasteProfile.artistStats[primaryArtist] = st;
    var pMap = state.tasteProfile.periodArtists[periodKey] || {};
    pMap[primaryArtist] = Math.max(0, Number(((pMap[primaryArtist] || 0) + delta).toFixed(2)));
    state.tasteProfile.periodArtists[periodKey] = pMap;
  }
  var g = track.genre || 'ukus';
  state.tasteProfile.genres[g] = Math.max(0, Number(((state.tasteProfile.genres[g] || 3) + delta * 0.8).toFixed(2)));
  if (delta <= -2) {
    state.tasteProfile.skippedIds[track.id] = Date.now();
  }
  if (delta <= -8) {
    state.tasteProfile.dislikedIds[track.id] = Date.now();
  }
  saveSpotifyProfile();
  updateSpotifySummaryText();
}
function dislikeDiscoverTrack(trackId, e) {
  if (e) e.stopPropagation();
  nativeBridge.haptic('tick');
  var target = (state.discoverList || []).find(function (t) {
    return t.id === trackId;
  });
  if (target) {
    spotifyRecordSignal(target, -10);
    state.discoverList = state.discoverList.filter(function (t) {
      return t.id !== trackId;
    });
    renderAllLists();
    showMiniNotice('已减少「' + (target.artist || target.title) + '」同类推荐');
  }
}
function updateSpotifySummaryText() {
  ensureTasteProfileSchema();
  var el = document.getElementById('spotifyProfileSummary');
  if (!el) return;
  var sortedArtists = Object.entries(state.tasteProfile.artists).filter(function (x) {
    return x[1] > 1.5;
  }).sort(function (a, b) {
    return b[1] - a[1];
  }).slice(0, 2).map(function (x) {
    return x[0];
  });
  var sessionActive = (state.sessionContext || []).find(function (x) {
    return x && x.ratio >= 0.45 && Date.now() - x.ts < 30 * 60 * 1000;
  });
  var periodKey = getCurrentRecPeriodKey();
  var likedCnt = (state.likedTracks || []).length;
  if (sessionActive && sessionActive.artist) {
    el.textContent = 'JoeRec V3 即时意图 · 正围绕「' + sessionActive.artist + '」与近期热听延伸推荐';
  } else if (periodKey === 'night') {
    el.textContent = 'JoeRec V3 深夜氛围图谱 · 结合完播与近 7 天热听推荐 ' + (sortedArtists.join(' / ') || '舒缓原唱');
  } else if (likedCnt > 0 || sortedArtists.length > 0) {
    el.textContent = 'JoeRec V3 双尺度图谱：' + (sortedArtists.join(' · ') || '个性雷达') + '（抗疲劳 + Bandit 破圈）';
  } else {
    el.textContent = 'JoeRec V3 即时意图 + 协同图谱 · 听歌/红心后越推越懂你';
  }
}
var DISCOVER_SEED_POOL = {
  morning: ['周杰伦', 'Taylor Swift', 'YOASOBI', '林俊杰', 'Coldplay', '藤井風', '陶喆', 'Bruno Mars', '孙燕姿', 'Ed Sheeran', '五月天', 'Aimer'],
  afternoon: ['陈奕迅', 'Billie Eilish', '米津玄師', '邓紫棋', 'The Weeknd', 'G-DRAGON', '王力宏', 'Sabrina Carpenter', 'Linkin Park', 'Ado', '李荣浩', 'Dua Lipa'],
  evening: ['方大同', 'keshi', '薛之谦', 'Lana Del Rey', 'IU', '王菲', 'John Mayer', 'RADWIMPS', '张学友', 'Post Malone', '莫文蔚', '宇多田光'],
  night: ['陈粒', '窦靖童', 'Cigarettes After Sex', '毛不易', 'Joji', '蔡健雅', '赵雷', 'Frank Ocean', '坂本龙一', '林忆莲', 'Billie Eilish', '陈绮贞']
};
var lastRecommendBatchIds = new Set();
var discoverUsedSeeds = new Set();

/* JoeRec V3：UCB1 + Thompson Sampling + 30 分钟短期会话动量融合采样 */
function sampleBanditScore(artistName, periodKey) {
  ensureTasteProfileSchema();
  var baseScore = Number(state.tasteProfile.artists[artistName] || 2.5);
  var st = state.tasteProfile.artistStats[artistName] || {
    alpha: 1.5,
    beta: 1.5
  };
  var pBonus = Number((state.tasteProfile.periodArtists[periodKey] || {})[artistName] || 0) * 0.45;
  var mean = st.alpha / (st.alpha + st.beta);
  var totalTrials = Math.max(1, st.alpha + st.beta);
  var ucbExplore = Math.sqrt(1.8 / (totalTrials + 1));
  var noise = (Math.random() - 0.32) * ucbExplore * 3.0;
  // 短期会话动量：30 分钟内刚听完同一歌手，短期相关性立刻提升
  var now = Date.now();
  var sessionHit = (state.sessionContext || []).some(function (x) {
    return x && x.artist === artistName && x.ratio >= 0.4 && now - x.ts < 30 * 60 * 1000;
  });
  var sessionBoost = sessionHit ? 2.4 : 0;
  return baseScore * 0.34 + mean * 6.2 + pBonus + sessionBoost + noise;
}

/* 通道 1：真实千万级用户协同过滤图谱召回（网易云 simiSong + simiPlaylist，听过这首歌的同好也在听！） */
function fetchNeteaseSimilarGraphTracks(_x49) {
  return _fetchNeteaseSimilarGraphTracks.apply(this, arguments);
}
function _fetchNeteaseSimilarGraphTracks() {
  _fetchNeteaseSimilarGraphTracks = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee80(seedTrack) {
    var neId, searched, results, seedShortTitle, _yield$Promise$all, simiSongRes, simiPlRes, simiSongs, simiPls, pickedPl, plData, shuffled, _t76, _t77;
    return _regenerator().w(function (_context81) {
      while (1) switch (_context81.p = _context81.n) {
        case 0:
          if (seedTrack) {
            _context81.n = 1;
            break;
          }
          return _context81.a(2, []);
        case 1:
          neId = seedTrack.neteaseId || (seedTrack.provider === 'netease' ? seedTrack.providerTrackId || seedTrack.lyricId : '');
          if (!(!neId || !/^\d+$/.test(String(neId)))) {
            _context81.n = 5;
            break;
          }
          _context81.p = 2;
          _context81.n = 3;
          return searchNeteaseDirect(seedTrack.title + ' ' + (seedTrack.artist || '').split(/[\/,&、]/)[0], 3, '');
        case 3:
          searched = _context81.v;
          if (searched && searched[0] && searched[0].neteaseId) neId = searched[0].neteaseId;
          _context81.n = 5;
          break;
        case 4:
          _context81.p = 4;
          _t76 = _context81.v;
        case 5:
          if (!(!neId || !/^\d+$/.test(String(neId)))) {
            _context81.n = 6;
            break;
          }
          return _context81.a(2, []);
        case 6:
          results = [];
          seedShortTitle = String(seedTrack.title || '').slice(0, 10);
          _context81.p = 7;
          _context81.n = 8;
          return Promise.all([smartFetchJson('https://music.163.com/api/v1/discovery/simiSong?songid=' + encodeURIComponent(String(neId)) + '&limit=8', 6000, {
            Referer: 'https://music.163.com/'
          }), smartFetchJson('https://music.163.com/api/discovery/simiPlaylist?songid=' + encodeURIComponent(String(neId)) + '&limit=3', 6000, {
            Referer: 'https://music.163.com/'
          })]);
        case 8:
          _yield$Promise$all = _context81.v;
          simiSongRes = _yield$Promise$all[0];
          simiPlRes = _yield$Promise$all[1];
          simiSongs = simiSongRes.ok && simiSongRes.data && Array.isArray(simiSongRes.data.songs) ? simiSongRes.data.songs : [];
          simiSongs.forEach(function (s) {
            if (!s || !s.id || !s.name) return;
            var artist = Array.isArray(s.artists) ? s.artists.map(function (a) {
              return a.name;
            }).filter(Boolean).join('/') : '未知歌手';
            var cover = s.album && s.album.picUrl ? normalizeHttpCover(s.album.picUrl) : '';
            var durSec = Math.round(Number(s.duration || 210000) / 1000);
            results.push({
              id: 'ne-cf-' + s.id,
              title: s.name,
              artist: artist,
              album: s.album && s.album.name || '',
              cover: cover || buildFallbackCoverForProvider('netease', s.name),
              tint: '#fa233b',
              source: '网易云协同图谱',
              recReason: seedShortTitle ? '听过《' + seedShortTitle + '》同好推荐' : '同好协同推荐',
              recScore: 95,
              provider: 'netease',
              providerTrackId: String(s.id),
              neteaseId: String(s.id),
              lyricId: String(s.id),
              pop: Number(s.pop || 0),
              audioUrl: '',
              searchQuery: s.name + ' ' + artist.split('/')[0],
              duration: durSec > 25 ? durSec : 210,
              originDuration: durSec > 25 ? durSec : 210,
              isPreview: false,
              genre: /[\u4e00-\u9fa5]/.test(s.name + artist) ? 'chinese' : /[\u3040-\u30ff]/.test(s.name + artist) ? 'jpop' : 'ukus',
              liked: false,
              lyrics: []
            });
          });

          // 从真实同好歌单中再随机抽取 1 张高匹配歌单的共现曲目（歌单共现图谱召回）
          simiPls = simiPlRes.ok && simiPlRes.data && Array.isArray(simiPlRes.data.playlists) ? simiPlRes.data.playlists : [];
          if (!(simiPls.length > 0)) {
            _context81.n = 10;
            break;
          }
          pickedPl = simiPls[Math.floor(Math.random() * simiPls.length)];
          if (!(pickedPl && pickedPl.id)) {
            _context81.n = 10;
            break;
          }
          _context81.n = 9;
          return fetchNeteasePlaylistById(String(pickedPl.id), '', 18);
        case 9:
          plData = _context81.v;
          if (plData && Array.isArray(plData.tracks) && plData.tracks.length) {
            shuffled = plData.tracks.slice().sort(function () {
              return Math.random() - 0.5;
            }).slice(0, 5);
            shuffled.forEach(function (t) {
              t.recReason = '相似歌单共现';
              t.recScore = 88;
              results.push(t);
            });
          }
        case 10:
          _context81.n = 12;
          break;
        case 11:
          _context81.p = 11;
          _t77 = _context81.v;
        case 12:
          return _context81.a(2, results);
      }
    }, _callee80, null, [[7, 11], [2, 4]]);
  }));
  return _fetchNeteaseSimilarGraphTracks.apply(this, arguments);
}
/* 通道 2：Deezer 真实相似音乐人图谱召回（欧美 / 日韩 / 全球跨歌手发现） */
function fetchDeezerRelatedGraphTracks(_x50) {
  return _fetchDeezerRelatedGraphTracks.apply(this, arguments);
}
function _fetchDeezerRelatedGraphTracks() {
  _fetchDeezerRelatedGraphTracks = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee81(artistName) {
    var sr, firstArtist, rel, relatedList, chosenRel, topRes, topTracks, _t78;
    return _regenerator().w(function (_context82) {
      while (1) switch (_context82.p = _context82.n) {
        case 0:
          if (artistName) {
            _context82.n = 1;
            break;
          }
          return _context82.a(2, []);
        case 1:
          _context82.p = 1;
          _context82.n = 2;
          return smartFetchJson('https://api.deezer.com/search/artist?q=' + encodeURIComponent(artistName) + '&limit=2', 5500);
        case 2:
          sr = _context82.v;
          firstArtist = sr.ok && sr.data && Array.isArray(sr.data.data) ? sr.data.data[0] : null;
          if (!(!firstArtist || !firstArtist.id)) {
            _context82.n = 3;
            break;
          }
          return _context82.a(2, []);
        case 3:
          _context82.n = 4;
          return smartFetchJson('https://api.deezer.com/artist/' + encodeURIComponent(String(firstArtist.id)) + '/related?limit=6', 5500);
        case 4:
          rel = _context82.v;
          relatedList = rel.ok && rel.data && Array.isArray(rel.data.data) ? rel.data.data : [];
          if (relatedList.length) {
            _context82.n = 5;
            break;
          }
          return _context82.a(2, []);
        case 5:
          chosenRel = relatedList[Math.floor(Math.random() * Math.min(4, relatedList.length))];
          if (!(!chosenRel || !chosenRel.id)) {
            _context82.n = 6;
            break;
          }
          return _context82.a(2, []);
        case 6:
          _context82.n = 7;
          return smartFetchJson('https://api.deezer.com/artist/' + encodeURIComponent(String(chosenRel.id)) + '/top?limit=4', 5500);
        case 7:
          topRes = _context82.v;
          topTracks = topRes.ok && topRes.data && Array.isArray(topRes.data.data) ? topRes.data.data : [];
          return _context82.a(2, topTracks.map(function (d) {
            return {
              id: 'dz-rel-' + d.id,
              title: d.title_short || d.title,
              artist: d.artist && d.artist.name || chosenRel.name || 'Artist',
              album: d.album && d.album.title || '',
              cover: normalizeHttpCover(d.album && (d.album.cover_big || d.album.cover_medium) || chosenRel.picture_big || ''),
              tint: '#8b5cf6',
              source: '相似歌手图谱',
              recReason: '相似音乐人 · ' + artistName.slice(0, 8),
              recScore: 84,
              provider: 'deezer',
              providerTrackId: String(d.id),
              audioUrl: '',
              searchQuery: (d.title_short || d.title) + ' ' + (d.artist && d.artist.name || ''),
              duration: Number(d.duration || 210),
              originDuration: Number(d.duration || 210),
              isPreview: false,
              genre: 'ukus',
              liked: false,
              lyrics: []
            };
          }));
        case 8:
          _context82.p = 8;
          _t78 = _context82.v;
          return _context82.a(2, []);
      }
    }, _callee81, null, [[1, 8]]);
  }));
  return _fetchDeezerRelatedGraphTracks.apply(this, arguments);
}
/* 多维 MMR V3 多样性 + 疲劳冷却重排：综合相关度、歌手去重、语种均衡、近期高频听厌冷却与通道多样性 */
function applyMmrDiversitySort(tracks, weekFreqMap) {
  var pool = tracks.slice();
  var ordered = [];
  var artistCounts = {};
  var genreCounts = {};
  var lastArtist = '';
  var lastGenre = '';
  var lastReason = '';
  var freq = weekFreqMap || {};
  while (pool.length > 0) {
    var bestIdx = 0;
    var bestVal = -9999;
    for (var i = 0; i < pool.length; i++) {
      var t = pool[i];
      var artKey = normalizeMusicText((t.artist || '').split(/[\/,&、]/)[0]);
      var trackKey = normalizeMusicText((t.title || '') + '|' + (t.artist || '').split(/[\/,&、]/)[0]);
      var genreKey = t.genre || 'global';
      var relevance = Number(t.recScore || 70) + Math.random() * 5.5;
      var sameLastPenalty = artKey && artKey === lastArtist ? 58 : 0;
      var repeatPenalty = (artistCounts[artKey] || 0) * 30;
      var genreClumpPenalty = genreKey === lastGenre && (genreCounts[genreKey] || 0) >= 2 ? 11 : 0;
      // 疲劳衰减：近 7 天已经循环 >= 5 次的歌降权，把位置留给它的同好延伸新歌！
      var recentPlays = Number(freq[trackKey] || 0);
      var fatiguePenalty = recentPlays >= 5 ? 26 : recentPlays >= 3 ? 10 : 0;
      var reasonPenalty = t.recReason && t.recReason === lastReason ? 9 : 0;
      var val = relevance - sameLastPenalty - repeatPenalty - genreClumpPenalty - fatiguePenalty - reasonPenalty;
      if (val > bestVal) {
        bestVal = val;
        bestIdx = i;
      }
    }
    var chosen = pool.splice(bestIdx, 1)[0];
    ordered.push(chosen);
    var chosenArt = normalizeMusicText((chosen.artist || '').split(/[\/,&、]/)[0]);
    var chosenGenre = chosen.genre || 'global';
    if (chosenArt) {
      lastArtist = chosenArt;
      artistCounts[chosenArt] = (artistCounts[chosenArt] || 0) + 1;
    }
    lastGenre = chosenGenre;
    genreCounts[chosenGenre] = (genreCounts[chosenGenre] || 0) + 1;
    lastReason = chosen.recReason || '';
  }
  return ordered;
}
function fetchSpotifyHybridBatch(_x51) {
  return _fetchSpotifyHybridBatch.apply(this, arguments);
}
function _fetchSpotifyHybridBatch() {
  _fetchSpotifyHybridBatch = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee82(batchSize) {
    var periodKey, isChillMode, periodLabel, allPool, weekAgg, weekFreqMap, now, sessionSeeds, weeklyTopSeeds, likedSeeds, roll, chosenSeedTrack, fallbackSeeds, sessionArtists, weeklyArtists, likedArtists, profileArtists, candidateArtists, exploitSeed, scored, freshTop, pickFreshSeed, top3Set, exploreCandidates, exploreSeed, _yield$Promise$all2, cfGraph, relGraph, exploitTracks, exploreTracks, raw, dedup, seen, diversified;
    return _regenerator().w(function (_context83) {
      while (1) switch (_context83.n) {
        case 0:
          applySpotifyTimeDecay();
          ensureListeningStatsSchema();
          periodKey = getCurrentRecPeriodKey();
          isChillMode = periodKey === 'night';
          periodLabel = isChillMode ? '深夜氛围' : periodKey === 'morning' ? '早安通勤' : periodKey === 'afternoon' ? '午后节奏' : '傍晚放松';
          allPool = [].concat(DISCOVER_SEED_POOL.morning.slice(), DISCOVER_SEED_POOL.afternoon.slice(), DISCOVER_SEED_POOL.evening.slice(), DISCOVER_SEED_POOL.night); // JoeRec V3：联动近 7 天真实听歌频率图谱 + 30 分钟即时会话意图选种
          weekAgg = aggregateListeningPeriod('week');
          weekFreqMap = {};
          (weekAgg.rankedTracks || []).forEach(function (wt) {
            var k = normalizeMusicText((wt.title || '') + '|' + (wt.artist || '').split(/[\/,&、]/)[0]);
            if (k) weekFreqMap[k] = wt.playCount || 1;
          });
          now = Date.now();
          sessionSeeds = (state.sessionContext || []).filter(function (s) {
            return s && s.track && s.ratio >= 0.45 && now - s.ts < 30 * 60 * 1000;
          }).map(function (s) {
            return s.track;
          });
          weeklyTopSeeds = (weekAgg.rankedTracks || []).slice(0, 8);
          likedSeeds = (state.likedTracks || []).slice(0, 16);
          roll = Math.random();
          chosenSeedTrack = null;
          if (sessionSeeds.length > 0 && roll < 0.45) {
            chosenSeedTrack = sessionSeeds[0];
          } else if (weeklyTopSeeds.length > 0 && roll < 0.8) {
            chosenSeedTrack = weeklyTopSeeds[Math.floor(Math.random() * Math.min(5, weeklyTopSeeds.length))];
          } else {
            fallbackSeeds = [].concat(likedSeeds.slice(), (state.recentTracks || []).slice(0, 10)).filter(function (t) {
              return t && t.title && !state.tasteProfile.dislikedIds[t.id];
            });
            chosenSeedTrack = fallbackSeeds.length ? fallbackSeeds[Math.floor(Math.random() * Math.min(10, fallbackSeeds.length))] : null;
          }

          // Bandit 采样挑选高置信度偏好歌手（Exploit 通道：融合短期会话 + 周报热听 + 长期红心）
          sessionArtists = sessionSeeds.map(function (t) {
            return (t.artist || '').split(/[\/,&、]/)[0].trim();
          }).filter(Boolean);
          weeklyArtists = (weekAgg.topArtists || []).map(function (x) {
            return x[0];
          }).filter(Boolean);
          likedArtists = (state.likedTracks || []).map(function (t) {
            return (t.artist || '').split(/[\/,&、]/)[0].trim();
          }).filter(Boolean);
          profileArtists = Object.keys(state.tasteProfile.artists || {}).filter(function (a) {
            return (state.tasteProfile.artists[a] || 0) > 1.2;
          });
          candidateArtists = Array.from(new Set([].concat(sessionArtists, weeklyArtists, likedArtists, profileArtists)));
          exploitSeed = '';
          if (candidateArtists.length > 0) {
            scored = candidateArtists.map(function (a) {
              return {
                artist: a,
                score: sampleBanditScore(a, periodKey)
              };
            }).sort(function (x, y) {
              return y.score - x.score;
            });
            freshTop = scored.filter(function (x) {
              return !discoverUsedSeeds.has(x.artist);
            });
            exploitSeed = (freshTop[0] || scored[0]).artist;
            discoverUsedSeeds.add(exploitSeed);
          }
          pickFreshSeed = function pickFreshSeed(arr, fallbackArr) {
            var unused = arr.filter(function (x) {
              return x && !discoverUsedSeeds.has(x);
            });
            var source = unused.length ? unused : fallbackArr || arr;
            var chosen = source[Math.floor(Math.random() * source.length)] || '周杰伦';
            discoverUsedSeeds.add(chosen);
            if (discoverUsedSeeds.size > 36) discoverUsedSeeds.clear();
            return chosen;
          };
          if (!exploitSeed) exploitSeed = pickFreshSeed(DISCOVER_SEED_POOL[periodKey], allPool);
          // Explore 20% 刻意避开现有 Top3 歌手，打破信息茧房
          top3Set = new Set(candidateArtists.slice(0, 3).map(function (a) {
            return normalizeMusicText(a);
          }));
          exploreCandidates = allPool.filter(function (a) {
            return !top3Set.has(normalizeMusicText(a));
          });
          exploreSeed = pickFreshSeed(exploreCandidates.length ? exploreCandidates : allPool, allPool); // 五路并行召回：
          // 1) 网易云千万级同好协同图谱 (simiSong + simiPlaylist)
          // 2) Deezer 真实相似音乐人图谱 (related artists)
          // 3) Thompson Bandit 偏好开发 (Exploit)
          // 4) 反信息茧房新鲜探索 (Explore 20%)
          _context83.n = 1;
          return Promise.all([chosenSeedTrack ? fetchNeteaseSimilarGraphTracks(chosenSeedTrack) : Promise.resolve([]), fetchDeezerRelatedGraphTracks(exploitSeed), fetchMultiSourceTracks(exploitSeed, 6, periodLabel + ' · 偏好契合', isChillMode ? 'chill' : 'all'), fetchMultiSourceTracks(exploreSeed, 5, '新鲜风格探索', 'global')]);
        case 1:
          _yield$Promise$all2 = _context83.v;
          cfGraph = _yield$Promise$all2[0];
          relGraph = _yield$Promise$all2[1];
          exploitTracks = _yield$Promise$all2[2];
          exploreTracks = _yield$Promise$all2[3];
          exploitTracks.forEach(function (t) {
            if (!t.recReason) t.recReason = periodLabel + '匹配';
            t.recScore = 80;
          });
          exploreTracks.forEach(function (t) {
            if (!t.recReason) t.recReason = '破圈探索';
            t.recScore = 72;
          });
          raw = [].concat(cfGraph, relGraph, exploitTracks, exploreTracks).filter(function (t) {
            return t && !state.tasteProfile.skippedIds[t.id] && !state.tasteProfile.dislikedIds[t.id] && !isLikelyAiOrCover(t);
          });
          dedup = [];
          seen = new Set();
          raw.forEach(function (t) {
            var k = normalizeMusicText(t.title + '|' + (t.artist || '').split(/[\/,&、]/)[0]);
            if (!seen.has(k)) {
              seen.add(k);
              dedup.push(t);
            }
          });
          diversified = applyMmrDiversitySort(dedup, weekFreqMap);
          return _context83.a(2, diversified.slice(0, batchSize || 12));
      }
    }, _callee82);
  }));
  return _fetchSpotifyHybridBatch.apply(this, arguments);
}
function runSpotifySmartRecommend(_x52, _x53) {
  return _runSpotifySmartRecommend.apply(this, arguments);
}
function _runSpotifySmartRecommend() {
  _runSpotifySmartRecommend = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee83(isAutoBoot, scrollToTop) {
    var icon, batch, freshFirst, scroller;
    return _regenerator().w(function (_context84) {
      while (1) switch (_context84.p = _context84.n) {
        case 0:
          icon = document.getElementById('spotifyRefreshIcon');
          if (icon && !isAutoBoot) icon.classList.add('animate-spin');
          state.discoverLoadingMore = true;
          renderDiscoverFooter();
          _context84.p = 1;
          _context84.n = 2;
          return fetchSpotifyHybridBatch(14);
        case 2:
          batch = _context84.v;
          freshFirst = [].concat(batch.filter(function (t) {
            return !lastRecommendBatchIds.has(t.id);
          }).slice(), batch.filter(function (t) {
            return lastRecommendBatchIds.has(t.id);
          })).slice(0, 12);
          if (freshFirst.length >= 3) {
            lastRecommendBatchIds = new Set(freshFirst.map(function (t) {
              return t.id;
            }));
            state.discoverList = freshFirst;
            syncLikedFlagsAcrossLists();
            try {
              localStorage.setItem('joefree_discover_cache_v1', JSON.stringify(freshFirst));
            } catch (_) {}
            updateSpotifySummaryText();
            renderAllLists();
            if (scrollToTop) {
              scroller = document.getElementById('mainScrollArea');
              if (scroller) scroller.scrollTo({
                top: 0,
                behavior: 'smooth'
              });
              showMiniNotice('已为你刷新全新一批原唱推荐');
            }
          }
        case 3:
          _context84.p = 3;
          state.discoverLoadingMore = false;
          renderDiscoverFooter();
          if (icon) setTimeout(function () {
            return icon.classList.remove('animate-spin');
          }, 280);
          return _context84.f(3);
        case 4:
          return _context84.a(2);
      }
    }, _callee83, null, [[1,, 3, 4]]);
  }));
  return _runSpotifySmartRecommend.apply(this, arguments);
}
function loadMoreSpotifyRecommendations() {
  return _loadMoreSpotifyRecommendations.apply(this, arguments);
}
function _loadMoreSpotifyRecommendations() {
  _loadMoreSpotifyRecommendations = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee84() {
    var existingKeys, batch, additions;
    return _regenerator().w(function (_context85) {
      while (1) switch (_context85.p = _context85.n) {
        case 0:
          if (!(state.discoverLoadingMore || state.discoverList.length >= 50)) {
            _context85.n = 1;
            break;
          }
          return _context85.a(2);
        case 1:
          state.discoverLoadingMore = true;
          renderDiscoverFooter();
          _context85.p = 2;
          existingKeys = new Set(state.discoverList.map(function (t) {
            return normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
          }));
          _context85.n = 3;
          return fetchSpotifyHybridBatch(14);
        case 3:
          batch = _context85.v;
          additions = [];
          batch.forEach(function (t) {
            var k = normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
            if (!existingKeys.has(k) && state.discoverList.length + additions.length < 50) {
              existingKeys.add(k);
              additions.push(t);
            }
          });
          if (additions.length > 0) {
            state.discoverList = [].concat(state.discoverList, additions).slice(0, 50);
            syncLikedFlagsAcrossLists();
            renderAllLists();
          }
        case 4:
          _context85.p = 4;
          state.discoverLoadingMore = false;
          renderDiscoverFooter();
          return _context85.f(4);
        case 5:
          return _context85.a(2);
      }
    }, _callee84, null, [[2,, 4, 5]]);
  }));
  return _loadMoreSpotifyRecommendations.apply(this, arguments);
}
/* 推荐页下滑无限自动加载监听（最多 50 首，到顶后底部展示优雅「换一批」大胶囊） */
(function initDiscoverInfiniteScroll() {
  var scroller = document.getElementById('mainScrollArea');
  if (!scroller) return;
  scroller.addEventListener('scroll', function () {
    if (state.activeTab !== 0 || state.discoverLoadingMore || state.discoverList.length >= 50) return;
    var remaining = scroller.scrollHeight - (scroller.scrollTop + scroller.clientHeight);
    if (remaining < 260) {
      loadMoreSpotifyRecommendations();
    }
  }, {
    passive: true
  });
})();

/* =========================================================================
   12. 全球完整曲库聚合检索（原唱优先重排引擎 + 高清专辑图补齐 + 真实用户搜索历史）
   ========================================================================= */
function buildFallbackCoverForProvider(provider, title) {
  var tag = (title || 'M').slice(0, 3).toUpperCase();
  if (provider === 'netease') return makeSvgCover('#e11d48', '#4c0519', '#fda4af', 'WYY');
  if (provider === 'joox') return makeSvgCover('#0ea5e9', '#0f172a', '#7dd3fc', 'JOOX');
  if (provider === 'tencent') return makeSvgCover('#10b981', '#064e3b', '#86efac', 'QQ');
  if (provider === 'bilibili') return makeSvgCover('#ec4899', '#500724', '#f9a8d4', 'BILI');
  if (provider === 'audius') return makeSvgCover('#7c3aed', '#2e1065', '#ddd6fe', 'US');
  return makeSvgCover('#2563eb', '#0f172a', '#93c5fd', tag);
}
function isPlaceholderCover(url) {
  return !url || String(url).startsWith('data:image/svg');
}
function buildJooxDirectCover(picId) {
  if (!picId) return '';
  var s = String(picId).trim();
  if (s.startsWith('http') || s.startsWith('//')) {
    return normalizeHttpCover(s);
  }
  // 严格校验 JOOX albummid 格式，拒绝脏 ID 拼接出 404 裂图
  if (!/^[0-9A-Za-z]{12,18}$/.test(s)) return '';
  return 'https://image.joox.com/JOOXcover/0/' + encodeURIComponent(s) + '/500';
}

/* 跨领域借用：反垃圾内容风控 + 音乐元数据「AI 翻唱 & 网红翻唱强拦截」+ BM25 原唱置信度重排 */
var AI_SING_PATTERN = /\bAI\b|AI翻唱|AI演唱|AI版|AI合成|AI翻|Suno|RVC|克隆声|人工智能演唱|AI孙燕姿|AI周杰伦/i;
var NON_ORIGINAL_PATTERN = /翻唱|cover|live|现场|演唱会|音乐节|dj|remix|电音版|伴奏|纯音乐|karaoke|instrumental|off\s*vocal|吉他版|钢琴版|古筝版|笛子版|二胡版|萨克斯|小提琴|八音盒|铃声|变速|加快版|慢放|0\.8x|1\.2x|串烧|合集|精选\d+首|电台|中国新歌声|中国好声音|我是歌手|蒙面唱将|天赐的声音|声生不息|抖音版|网红版|热播版|烟嗓|女声版|男声版|童声|戏腔|弹唱|翻弹|完整版\)|（男声|（女声|\(男声|\(女声|纯享/i;
function isLikelyAiOrCover(track) {
  if (!track) return false;
  var rawTitle = String(track.title || '');
  var rawArtist = String(track.artist || '');
  var rawAlbum = String(track.album || '');
  var combined = rawTitle + ' ' + rawArtist + ' ' + rawAlbum;
  if (AI_SING_PATTERN.test(combined)) return true;
  if (NON_ORIGINAL_PATTERN.test(rawTitle) || NON_ORIGINAL_PATTERN.test(rawArtist)) return true;
  if (/翻唱|合集|电台|新歌声|好声音|我是歌手|天赐的声音|抖音热歌/.test(rawAlbum)) return true;
  return false;
}

/* 轻量繁→简字符折叠（解决 QQ「爱错」与 JOOX「愛錯」无法合并/匹配导致播成翻唱或Live的根因！） */
var TRAD_CHARS = '愛錯聽說説聲傷夢戀遺離開關飛雲風淚還沒這為與雙獨溫暖紅藍黃歲舊樂語華國體覺變轉遠精選單純紀念專輯臺馬龍區廣東粵會場動畫面電頭髮發願邊界際時間長樣閃陽陰隨難無過給裡裏總斷寫讀認識試謝誰該調談賣買輕載連遲達適錄鏡鎖鐘鐵鋼鑽寶貝煙塵霧橋樹葉島灣櫻蘭鈴銀萬學寧實審寬寵尋導層崗嵐嶺帳帶幫莊慶廢廟張強歸當徹恆悅惡驚懼慘慣應懷懸戲戶擴擔擁換據捲擇擋損採搶護擊數決淨滿激濃濤燈煉煩燒營燦環現產瘋療監盤眾確碼禮種穩窮競筆節範簡類緊級紙細絡經統絲絕維網編練緣縱繼續繩繪職腸臉臨舉艦裝補觀規視覽觸訂記設許評詳誇誌誤請論諾議譯負財責質貨貴費資賞賠賺賽贊贏躍蹤車軍軟輝輩輸辭辦農郵鄭鄰閒閱隊階閉隱靈靜頂項順須預領頻題額顏顯飄飾養館驅駛驕驗鮮鳥鳳鳴麗麥點黨齊齡龜藝億僅從儀們價優傳倫側偵倆個備劃劇創勁勞勢勵勸醫員啞喚喪喬嘗嚴壞堅塊報執墊墜墮墳牆處複夠獎奧奮妝媽姊婦娛嬌嬰爭習鄉亂虧壓厭厲參叢嘆啟吳吶孫陳周鄧蔡蘇楊羅劉趙蕭盧蔣韓韋譚鍾鄺許賴鄒竇顧伊傑澤凱瑋駿軒鵬榮偉穎韻潔瑩瑤珊薇蓮樺楓銘鈞鴻鶴鷹鷗嶼嶽巔峽淵溪淺遙迴覓晝曉惜憐恨哭笑悲祕擱謙憶後';
var SIMP_CHARS = '爱错听说说声伤梦恋遗离开关飞云风泪还没这为与双独温暖红蓝黄岁旧乐语华国体觉变转远精选单纯纪念专辑台马龙区广东粤会场动画面电头发发愿边界际时间长样闪阳阴随难无过给里里总断写读认识试谢谁该调谈买卖轻载连迟达适录镜锁钟铁钢钻宝贝烟尘雾桥树叶岛湾樱兰铃银万学宁实审宽宠寻导层岗岚岭账带帮庄庆废庙张强归当彻恒悦恶惊惧惨惯应怀悬戏户扩担拥换据卷择挡损采抢护击数决净满激浓涛灯炼烦烧营灿环现产疯疗监盘众确码礼种稳穷竞笔节范简类紧级纸细络经统丝绝维网编练缘纵继续绳绘职肠脸临举舰装补观规视览触订记设许评详夸志误请论诺议译负财责质货贵费资赏赔赚赛赞赢跃踪车军软辉辈输辞办农邮郑邻闲阅队阶闭隐灵静顶项顺须预领频题额颜显飘饰养馆驱驶骄验鲜鸟凤鸣丽麦点党齐龄龟艺亿仅从仪们价优传伦侧侦俩个备划剧创劲劳势励劝医员哑唤丧乔尝严坏坚块报执垫坠堕坟墙处复够奖奥奋妆妈姊妇娱娇婴争习乡乱亏压厌厉参丛叹启吴呐孙陈周邓蔡苏杨罗刘赵萧卢蒋韩韦谭钟邝许赖邹窦顾伊杰泽凯玮骏轩鹏荣伟颖韵洁莹瑶珊薇莲桦枫铭钧鸿鹤鹰鸥屿岳巅峡渊溪浅遥回觅昼晓惜怜恨哭笑悲秘搁谦忆后';
function toSimplifiedMusicText(str) {
  var s = String(str || '');
  var out = '';
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    var idx = TRAD_CHARS.indexOf(ch);
    out += idx >= 0 ? SIMP_CHARS.charAt(idx) : ch;
  }
  return out;
}
function normalizeMusicText(str) {
  return toSimplifiedMusicText(str).toLowerCase().replace(/（[^）]*）|\([^)]*\)|【[^】]*】|\[[^\]]*\]/g, '').replace(/[\s\-_·.,!?'’"“”《》]+/g, '').trim();
}
function scoreOriginalMatchPair(candidate, targetTitle, targetArtist, targetAlbum, expectedDurationSec) {
  if (!candidate) return -999;
  var rawTitle = String(candidate.title || '');
  var rawArtist = String(candidate.artist || '');
  var rawAlbum = String(candidate.album || '');
  var combined = rawTitle + ' ' + rawArtist + ' ' + rawAlbum;
  var cTitle = normalizeMusicText(rawTitle);
  var tTitle = normalizeMusicText(targetTitle);
  var cArtist = canonicalizeArtistToken(rawArtist);
  var tArtist = canonicalizeArtistToken(targetArtist);

  // 铁血防翻唱硬门禁：支持简繁与中英双语歌手别名映射，若完全无交集直接判 -999 绝不冒充原唱播放！
  var isUnknownArtist = !tArtist || tArtist === '未知歌手' || tArtist === 'globalartist' || tArtist === 'artist';
  if (!isUnknownArtist && cArtist) {
    var targetTokens = String(targetArtist || '').split(/[\/,&、·\s]+/).map(canonicalizeArtistToken).filter(Boolean);
    var candTokens = String(rawArtist || '').split(/[\/,&、·\s]+/).map(canonicalizeArtistToken).filter(Boolean);
    var exactOrSub = cArtist === tArtist || cArtist.includes(tArtist) || tArtist.includes(cArtist);
    var tokenOverlap = targetTokens.some(function (tt) {
      return candTokens.some(function (ct) {
        return ct === tt || tt.length >= 2 && ct.length >= 2 && (ct.includes(tt) || tt.includes(ct));
      });
    });
    if (!exactOrSub && !tokenOverlap) {
      return -999;
    }
  }
  var score = 0;
  if (NON_ORIGINAL_PATTERN.test(combined)) score -= 75;
  if (/[（(][^）)]*(live|翻唱|cover|dj|remix|伴奏|版)/i.test(rawTitle)) score -= 45;
  if (tTitle && cTitle === tTitle) score += 60;else if (tTitle && cTitle.includes(tTitle)) score += 28;
  if (!isUnknownArtist) {
    if (cArtist === tArtist) score += 55;else if (cArtist.includes(tArtist) || tArtist.includes(cArtist)) score += 38;
  }

  // 真实录音室专辑（专辑名 != 单曲名）强加分，且若精确命中目标专辑再额外加分（压制精选辑与单曲翻唱）
  var cAlbum = normalizeMusicText(rawAlbum);
  var tAlbum = normalizeMusicText(targetAlbum);
  if (cAlbum && tTitle && cAlbum !== tTitle && !/翻唱|合集|电台|新歌声|好声音|live/i.test(rawAlbum)) {
    score += 24;
  }
  if (cAlbum && tAlbum && cAlbum === tAlbum) {
    score += 20;
  }

  // 多人拼盘合唱往往是综艺翻唱（若原唱不是合唱则降权）
  if (rawArtist.split(/[\/,&、]/).length >= 3 && (!targetArtist || targetArtist.split(/[\/,&、]/).length < 2)) {
    score -= 22;
  }
  var dur = Number(candidate.duration || 0);
  if (dur >= 120 && dur <= 390) score += 15;else if (dur > 600 || dur > 0 && dur < 60) score -= 35;

  // 时长一致性核验：若已知原曲准确时长，±12 秒内强加分，偏差过大（如 30s 试听或慢放翻唱）重扣分
  var expDur = Number(expectedDurationSec || 0);
  if (dur > 35 && expDur > 60) {
    var diff = Math.abs(dur - expDur);
    if (diff <= 12) score += 22;else if (diff > 45) score -= 28;
  }
  return score;
}
function pickBestOriginalMatch(list, targetTitle, targetArtist, targetAlbum, expectedDurationSec) {
  if (!Array.isArray(list) || !list.length) return null;
  var best = list[0];
  var bestScore = -9999;
  for (var i = 0; i < list.length; i++) {
    var sc = scoreOriginalMatchPair(list[i], targetTitle, targetArtist, targetAlbum, expectedDurationSec);
    if (sc > bestScore) {
      bestScore = sc;
      best = list[i];
    }
  }
  return best;
}
function scoreTrackOriginality(track, query) {
  var rawTitle = String(track.title || '');
  var rawArtist = String(track.artist || '');
  var rawAlbum = String(track.album || '');
  var combined = rawTitle + ' ' + rawArtist + ' ' + rawAlbum;
  var qNorm = normalizeMusicText(query);
  var titleNorm = normalizeMusicText(rawTitle);
  var artistNorm = normalizeMusicText(rawArtist);
  var primaryArtistNorm = normalizeMusicText(rawArtist.split(/[\/,&、]/)[0]);
  var userAskedLiveOrCover = /live|现场|翻唱|cover|dj|remix|伴奏/i.test(query || '');
  var score = 0;

  // 1. AI 翻唱 & 网红翻唱 / 综艺 / Live / DJ 强降权（除非用户主动搜 Live/翻唱）
  if (!userAskedLiveOrCover) {
    if (AI_SING_PATTERN.test(combined)) score -= 140;
    if (NON_ORIGINAL_PATTERN.test(rawTitle)) score -= 85;
    if (NON_ORIGINAL_PATTERN.test(rawAlbum)) score -= 60;
    if (NON_ORIGINAL_PATTERN.test(rawArtist)) score -= 75;
    if (/[（(【\[]/.test(rawTitle)) score -= 16;else score += 24;
  }
  // 接口官方热度序加分（靠前结果大概率为正版原唱）
  if (typeof track._apiRank === 'number' && track._apiRank >= 0) {
    score += Math.max(0, 24 - track._apiRank * 2.5);
  }

  // 2. 歌名与歌手精确命中加权（原唱核心特征）
  if (qNorm) {
    if (titleNorm === qNorm) score += 65;else if (titleNorm.startsWith(qNorm) || titleNorm.includes(qNorm)) score += 32;
    if (primaryArtistNorm === qNorm && artistNorm === qNorm) score += 55; // 单人纯原唱
    else if (primaryArtistNorm === qNorm) score += 34;else if (artistNorm.includes(qNorm)) score += 20;

    // 空格分词命中（如 "周杰伦 晴天"）
    var tokens = String(query || '').trim().split(/\s+/).map(normalizeMusicText).filter(Boolean);
    if (tokens.length >= 2) {
      var matchedTokens = 0;
      tokens.forEach(function (tk) {
        if (titleNorm.includes(tk) || artistNorm.includes(tk)) matchedTokens++;
      });
      if (matchedTokens === tokens.length) score += 40;
    }
  }

  // 3. 多人拼盘合唱（常见综艺翻唱）轻微降权
  var artistCount = rawArtist.split(/[\/,&、]/).filter(Boolean).length;
  if (artistCount === 1) score += 14;else if (artistCount >= 3) score -= 24;

  // 4. 录音室正版单曲时长区间（2~6.5 分钟）加权，过滤 30s 片段和 1 小时串烧
  var dur = Number(track.duration || track.originDuration || 0);
  if (dur >= 120 && dur <= 390) score += 18;else if (dur > 600 || dur > 0 && dur < 50) score -= 45;

  // 5. 正版录音室专辑信号 + 官方热度 pop + 正版曲库加权（精准识别《心中的日月》王力宏原唱 vs 专辑同名的网红翻唱！）
  var albumNorm = normalizeMusicText(rawAlbum);
  if (albumNorm && titleNorm && albumNorm !== titleNorm && !/单曲|翻唱|合集|电台|新歌声|好声音|歌手第|天赐的声音|声生不息|音你而来/.test(rawAlbum)) {
    score += 30;
  } else if (albumNorm && titleNorm && albumNorm === titleNorm && !userAskedLiveOrCover) {
    // 网红翻唱单曲常见特征：专辑名与翻唱歌名完全相同（如 en/刘大拿/听潮阁的《爱错》）
    score -= 18;
  }
  if (typeof track.pop === 'number' && track.pop > 0) {
    score += Math.round(track.pop * 0.22);
  }
  if (track._consensusOriginalBoost) {
    score += Number(track._consensusOriginalBoost);
  }
  if (track.provider === 'tencent' || track.provider === 'joox') score += 20;else if (track.provider === 'netease') score += 16;else if (track.provider === 'bilibili') score -= 18;
  if (!isPlaceholderCover(track.cover)) score += 12;
  return score;
}

/* 异步高清原曲专辑封面补齐器（修复导入歌单重复占位封面，优先网易云官方正版专辑封面 + iTunes 兜底并回写持久化） */
var DEFAULT_COVER_URL_SET = new Set(DEFAULT_TRACKS.map(function (t) {
  return t.cover;
}));
function trackNeedsRealCover(track) {
  if (!track) return false;
  if (track.needsCoverHydrate) return true;
  if (!track.cover || isPlaceholderCover(track.cover)) return true;
  // 识别旧版酷狗导入歌单错误套用的 5 张内置默认封面（如周杰伦/G-DRAGON封面被套在其他歌手上）
  if (DEFAULT_COVER_URL_SET.has(track.cover)) {
    var isBuiltIn = DEFAULT_TRACKS.some(function (d) {
      return normalizeMusicText(d.title) === normalizeMusicText(track.title) && normalizeMusicText(d.artist) === normalizeMusicText(track.artist);
    });
    if (!isBuiltIn) return true;
  }
  return false;
}
function ensureTrackRealCover(_x54) {
  return _ensureTrackRealCover.apply(this, arguments);
}
function _ensureTrackRealCover() {
  _ensureTrackRealCover = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee85(track) {
    var validJooxCover, primaryArt, cacheKey, cached, foundCover, q, hits, best, _q2, r, list, hit, _t79, _t80;
    return _regenerator().w(function (_context86) {
      while (1) switch (_context86.p = _context86.n) {
        case 0:
          if (!(!track || !trackNeedsRealCover(track))) {
            _context86.n = 1;
            break;
          }
          return _context86.a(2, false);
        case 1:
          if (!(track.picId && track.provider === 'joox')) {
            _context86.n = 2;
            break;
          }
          validJooxCover = buildJooxDirectCover(track.picId);
          if (!validJooxCover) {
            _context86.n = 2;
            break;
          }
          track.cover = validJooxCover;
          track.needsCoverHydrate = false;
          if (state.queue[state.currentIndex] === track) syncTrackMetaToUI();
          return _context86.a(2, true);
        case 2:
          primaryArt = (track.artist || '').split(/[\/,&、]/)[0].trim();
          cacheKey = normalizeMusicText((track.title || '') + '|' + primaryArt);
          if (cacheKey) {
            _context86.n = 3;
            break;
          }
          return _context86.a(2, false);
        case 3:
          cached = sourceCache.pic.get(cacheKey);
          if (!cached) {
            _context86.n = 4;
            break;
          }
          track.cover = cached;
          track.needsCoverHydrate = false;
          return _context86.a(2, true);
        case 4:
          foundCover = ''; // 1. 最高优先：网易云官方搜索匹配原曲正版高清专辑封面（华语/日音/欧美覆盖率最高、零重复！）
          _context86.p = 5;
          q = (track.title + ' ' + primaryArt).trim();
          _context86.n = 6;
          return searchNeteaseDirect(q, 5, '');
        case 6:
          hits = _context86.v;
          if (hits && hits.length) {
            best = pickBestOriginalMatch(hits.map(function (c) {
              return {
                id: c.neteaseId,
                title: c.title,
                artist: c.artist,
                duration: c.duration,
                cover: c.cover
              };
            }), track.title, primaryArt);
            if (best && best.cover && !isPlaceholderCover(best.cover) && scoreOriginalMatchPair(best, track.title, primaryArt) >= 25) {
              foundCover = best.cover;
              if (best.id && !track.neteaseId) track.neteaseId = String(best.id);
            }
          }
          _context86.n = 8;
          break;
        case 7:
          _context86.p = 7;
          _t79 = _context86.v;
        case 8:
          if (foundCover) {
            _context86.n = 12;
            break;
          }
          _context86.p = 9;
          _q2 = encodeURIComponent((track.title + ' ' + primaryArt).trim());
          _context86.n = 10;
          return smartFetchJson('https://itunes.apple.com/search?term=' + _q2 + '&media=music&limit=3', 4200);
        case 10:
          r = _context86.v;
          list = r.ok && r.data && Array.isArray(r.data.results) ? r.data.results : [];
          hit = list.find(function (it) {
            return it && it.artworkUrl100;
          }) || null;
          if (hit && hit.artworkUrl100) {
            foundCover = hit.artworkUrl100.replace('100x100bb', '500x500bb');
          }
          _context86.n = 12;
          break;
        case 11:
          _context86.p = 11;
          _t80 = _context86.v;
        case 12:
          if (!foundCover) {
            _context86.n = 13;
            break;
          }
          sourceCache.pic.set(cacheKey, foundCover);
          track.cover = foundCover;
          track.needsCoverHydrate = false;
          if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            syncTrackMetaToUI();
          }
          return _context86.a(2, true);
        case 13:
          return _context86.a(2, false);
      }
    }, _callee85, null, [[9, 11], [5, 7]]);
  }));
  return _ensureTrackRealCover.apply(this, arguments);
}
/* 任意歌曲封面加载 404/403 防裂图自愈器：立刻切美观占位图并后台补齐网易云/iTunes 正版高清封面 */
var coverErrorRetriedIds = new Set();
function handleTrackCoverError(imgEl, trackId, fallbackCover) {
  if (!imgEl) return;
  imgEl.onerror = null;
  imgEl.src = fallbackCover || buildFallbackCoverForProvider('netease', 'JoeFree');
  if (!trackId || coverErrorRetriedIds.has(trackId)) return;
  coverErrorRetriedIds.add(trackId);
  var pool = [].concat((state.searchResults || []).slice(), (state.discoverList || []).slice(), (state.queue || []).slice(), state.activePlaylistDetail ? state.activePlaylistDetail.tracks || [] : []);
  var found = pool.find(function (t) {
    return t && t.id === trackId;
  });
  if (found) {
    found.needsCoverHydrate = true;
    found.cover = fallbackCover || buildFallbackCoverForProvider('netease', found.title);
    ensureTrackRealCover(found).then(function (ok) {
      if (ok && found.cover) {
        imgEl.src = found.cover;
      }
    }).catch(function () {});
  }
}
function handleActiveCoverError(imgEl, role) {
  if (!imgEl) return;
  if (role === 'playlist' && state.activePlaylistDetail) {
    var _fb = buildFallbackCoverForProvider('netease', state.activePlaylistDetail.title || 'JoeFree');
    imgEl.onerror = null;
    imgEl.src = _fb;
    return;
  }
  var cur = state.queue && state.queue[state.currentIndex];
  var fb = buildFallbackCoverForProvider(cur ? cur.provider : 'netease', cur ? cur.title : 'JoeFree');
  handleTrackCoverError(imgEl, cur ? cur.id : '', fb);
}
var coverHydratePersistTimer = null;
function hydrateMissingCovers(_x55, _x56) {
  return _hydrateMissingCovers.apply(this, arguments);
}
function _hydrateMissingCovers() {
  _hydrateMissingCovers = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee86(list, maxCount) {
    var targets, updatedAny, concurrency, i, slice, res;
    return _regenerator().w(function (_context87) {
      while (1) switch (_context87.n) {
        case 0:
          if (!(!Array.isArray(list) || !list.length)) {
            _context87.n = 1;
            break;
          }
          return _context87.a(2);
        case 1:
          targets = list.filter(function (t) {
            return trackNeedsRealCover(t);
          }).slice(0, maxCount || 24);
          if (targets.length) {
            _context87.n = 2;
            break;
          }
          return _context87.a(2);
        case 2:
          // 4 并发温和补齐原曲真实封面，每补齐一批即刷新当前列表并异步持久化
          updatedAny = false;
          concurrency = 4;
          i = 0;
        case 3:
          if (!(i < targets.length)) {
            _context87.n = 6;
            break;
          }
          slice = targets.slice(i, i + concurrency);
          _context87.n = 4;
          return Promise.all(slice.map(function (t) {
            return ensureTrackRealCover(t).catch(function () {
              return false;
            });
          }));
        case 4:
          res = _context87.v;
          if (res.some(Boolean)) {
            updatedAny = true;
            renderAllLists();
          }
        case 5:
          i += concurrency;
          _context87.n = 3;
          break;
        case 6:
          if (updatedAny) {
            if (coverHydratePersistTimer) clearTimeout(coverHydratePersistTimer);
            coverHydratePersistTimer = setTimeout(function () {
              coverHydratePersistTimer = null;
              persistUserVault();
            }, 600);
          }
        case 7:
          return _context87.a(2);
      }
    }, _callee86);
  }));
  return _hydrateMissingCovers.apply(this, arguments);
}
/* 真实用户搜索历史管理（新安装默认为空，只记录用户主动搜索的词） */
function saveSearchHistory() {
  try {
    localStorage.setItem('joefree_search_history_v1', JSON.stringify(state.searchHistory || []));
  } catch (_) {}
}
function addSearchHistory(keyword) {
  var kw = String(keyword || '').trim();
  if (!kw) return;
  if (!Array.isArray(state.searchHistory)) state.searchHistory = [];
  var exist = state.searchHistory.findIndex(function (x) {
    return x.toLowerCase() === kw.toLowerCase();
  });
  if (exist >= 0) state.searchHistory.splice(exist, 1);
  state.searchHistory.unshift(kw);
  if (state.searchHistory.length > 12) state.searchHistory.length = 12;
  saveSearchHistory();
  renderSearchHistory();
}
function removeSearchHistory(idx) {
  if (!Array.isArray(state.searchHistory)) return;
  state.searchHistory.splice(idx, 1);
  saveSearchHistory();
  renderSearchHistory();
}
function clearSearchHistory() {
  state.searchHistory = [];
  saveSearchHistory();
  renderSearchHistory();
}
function renderSearchHistory() {
  var section = document.getElementById('searchHistorySection');
  var container = document.getElementById('searchHistoryTags');
  if (!section || !container) return;
  var list = Array.isArray(state.searchHistory) ? state.searchHistory : [];
  if (!list.length) {
    section.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  section.classList.remove('hidden');
  container.innerHTML = list.map(function (kw, idx) {
    return '<div class="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-xl coda-card text-[12.5px] font-medium" style="color: var(--text-sub);">' + '<button type="button" onclick="quickSearch(\'' + escapeHTML(kw).replace(/'/g, '&#39;') + '\')" class="max-w-[155px] truncate">' + escapeHTML(kw) + '</button>' + '<button type="button" onclick="removeSearchHistory(' + idx + ')" aria-label="删除记录" class="w-4 h-4 rounded-full flex items-center justify-center opacity-60 active:opacity-100">×</button>' + '</div>';
  }).join('');
}
function searchVkeysNetease(_x57, _x58, _x59) {
  return _searchVkeysNetease.apply(this, arguments);
}
function _searchVkeysNetease() {
  _searchVkeysNetease = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee87(query, limit, reasonTag) {
    var res;
    return _regenerator().w(function (_context88) {
      while (1) switch (_context88.n) {
        case 0:
          _context88.n = 1;
          return smartFetchJson(VKEYS_BASE + '/netease?word=' + encodeURIComponent(query) + '&num=' + (limit || 12), 6500);
        case 1:
          res = _context88.v;
          if (!(!res.ok || !res.data || !Array.isArray(res.data.data))) {
            _context88.n = 2;
            break;
          }
          return _context88.a(2, []);
        case 2:
          return _context88.a(2, res.data.data.filter(function (item) {
            return item && item.id && item.song;
          }).map(function (item) {
            var sec = parseIntervalToSec(item.interval) || 210;
            return {
              id: 'netease-' + item.id,
              title: item.song,
              artist: item.singer || '未知歌手',
              album: item.album || '',
              cover: normalizeHttpCover(item.cover) || buildFallbackCoverForProvider('netease', item.song),
              tint: '#c8321e',
              source: '网易云全曲 320K',
              provider: 'netease',
              providerTrackId: String(item.id),
              neteaseId: String(item.id),
              lyricId: String(item.id),
              audioUrl: '',
              searchQuery: item.song + ' ' + (item.singer || '').split('/')[0],
              duration: sec,
              originDuration: sec,
              isPreview: false,
              genre: /[\u4e00-\u9fa5]/.test(item.song + (item.singer || '')) ? 'chinese' : 'global',
              liked: false,
              matchReason: reasonTag || '',
              lyrics: []
            };
          }));
      }
    }, _callee87);
  }));
  return _searchVkeysNetease.apply(this, arguments);
}
/* QQ 音乐搜索（优先实测 200 OK 的 vkeys QQ 索引，c.y.qq.com 已经常 500 仅作极短超时兜底） */
function searchTencentOfficial(_x60, _x61, _x62) {
  return _searchTencentOfficial.apply(this, arguments);
}
function _searchTencentOfficial() {
  _searchTencentOfficial = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee88(query, limit, reasonTag) {
    var vk, url, res, list;
    return _regenerator().w(function (_context89) {
      while (1) switch (_context89.n) {
        case 0:
          _context89.n = 1;
          return searchVkeysTencent(query, limit || 16, reasonTag);
        case 1:
          vk = _context89.v;
          if (!(vk && vk.length > 0)) {
            _context89.n = 2;
            break;
          }
          return _context89.a(2, vk);
        case 2:
          url = 'https://c.y.qq.com/soso/fcgi-bin/client_search_cp?w=' + encodeURIComponent(query) + '&p=1&n=' + (limit || 20) + '&format=json&aggr=1&cr=1&lossless=1';
          _context89.n = 3;
          return smartFetchJson(url, 2600, {
            Referer: 'https://y.qq.com/'
          });
        case 3:
          res = _context89.v;
          list = res && res.ok && res.data && res.data.data && res.data.data.song && Array.isArray(res.data.data.song.list) ? res.data.data.song.list : [];
          if (list.length) {
            _context89.n = 4;
            break;
          }
          return _context89.a(2, []);
        case 4:
          return _context89.a(2, list.filter(function (s) {
            return s && s.songmid && s.songname;
          }).map(function (s) {
            var artists = Array.isArray(s.singer) ? s.singer.map(function (a) {
              return a && a.name;
            }).filter(Boolean).join('/') : '未知歌手';
            var albMid = String(s.albummid || '').trim();
            var coverUrl = albMid && /^[0-9A-Za-z]{10,18}$/.test(albMid) ? 'https://y.gtimg.cn/music/photo_new/T002R500x500M000' + albMid + '.jpg' : buildFallbackCoverForProvider('tencent', s.songname);
            var sec = Number(s.interval || 0) > 20 ? Number(s.interval) : 220;
            var songIdStr = String(s.songid || s.songmid);
            return {
              id: 'qq-' + songIdStr,
              title: String(s.songname).replace(/&#\d+;/g, ''),
              artist: artists || '未知歌手',
              album: String(s.albumname || '').replace(/&#\d+;/g, ''),
              cover: coverUrl,
              tint: '#10b981',
              source: 'QQ音乐官方曲库',
              provider: 'tencent',
              providerTrackId: songIdStr,
              tencentId: songIdStr,
              tencentMid: String(s.songmid),
              audioUrl: '',
              searchQuery: s.songname + ' ' + (artists.split('/')[0] || ''),
              duration: sec,
              originDuration: sec,
              isPreview: false,
              genre: /[\u4e00-\u9fa5]/.test(s.songname + artists) ? 'chinese' : 'global',
              liked: false,
              matchReason: reasonTag || '',
              lyrics: []
            };
          }));
      }
    }, _callee88);
  }));
  return _searchTencentOfficial.apply(this, arguments);
}
function searchVkeysTencent(_x63, _x64, _x65) {
  return _searchVkeysTencent.apply(this, arguments);
}
function _searchVkeysTencent() {
  _searchVkeysTencent = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee89(query, limit, reasonTag) {
    var res;
    return _regenerator().w(function (_context90) {
      while (1) switch (_context90.n) {
        case 0:
          _context90.n = 1;
          return smartFetchJson(VKEYS_BASE + '/tencent?word=' + encodeURIComponent(query) + '&num=' + (limit || 12), 6500);
        case 1:
          res = _context90.v;
          if (!(!res.ok || !res.data || !Array.isArray(res.data.data))) {
            _context90.n = 2;
            break;
          }
          return _context90.a(2, []);
        case 2:
          return _context90.a(2, res.data.data.filter(function (item) {
            return item && (item.id || item.mid) && item.song;
          }).map(function (item) {
            var sec = parseIntervalToSec(item.interval) || 220;
            var idStr = String(item.id || item.mid);
            return {
              id: 'qq-' + idStr,
              title: item.song,
              artist: item.singer || '未知歌手',
              album: item.album || '',
              cover: normalizeHttpCover(item.cover) || buildFallbackCoverForProvider('tencent', item.song),
              tint: '#10b981',
              source: 'QQ音乐全华语曲库',
              provider: 'tencent',
              providerTrackId: idStr,
              tencentId: idStr,
              tencentMid: String(item.mid || ''),
              audioUrl: '',
              searchQuery: item.song + ' ' + (item.singer || '').split('/')[0],
              duration: sec,
              originDuration: sec,
              isPreview: false,
              genre: 'chinese',
              liked: false,
              matchReason: reasonTag || '',
              lyrics: []
            };
          }));
      }
    }, _callee89);
  }));
  return _searchVkeysTencent.apply(this, arguments);
}
function searchGdSource(_x66, _x67, _x68, _x69) {
  return _searchGdSource.apply(this, arguments);
}
function _searchGdSource() {
  _searchGdSource = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee90(source, query, limit, reasonTag) {
    var list, labelMap;
    return _regenerator().w(function (_context91) {
      while (1) switch (_context91.n) {
        case 0:
          _context91.n = 1;
          return gdApiRequest({
            types: 'search',
            source: source,
            name: query,
            count: String(limit || 10),
            pages: '1'
          });
        case 1:
          list = _context91.v;
          if (Array.isArray(list)) {
            _context91.n = 2;
            break;
          }
          return _context91.a(2, []);
        case 2:
          labelMap = {
            joox: 'JOOX 亚太全球 320K',
            netease: '网易云全曲 320K',
            bilibili: 'B站音乐 / ACG / Live'
          };
          return _context91.a(2, list.filter(function (item) {
            return item && item.id && item.name;
          }).map(function (item) {
            var artistStr = Array.isArray(item.artist) ? item.artist.join('/') : item.artist || '未知歌手';
            // 严格校验 JOOX pic_id（实际为 12–18 位十六进制 albummid，如 8bd6fe4136096207 共 16 位）避免丢掉真封面！
            var coverUrl = '';
            if (source === 'joox' && item.pic_id && /^[0-9A-Za-z]{12,18}$/.test(String(item.pic_id).trim())) {
              coverUrl = buildJooxDirectCover(item.pic_id);
            } else if (item.pic_id && (String(item.pic_id).startsWith('http') || String(item.pic_id).startsWith('//'))) {
              coverUrl = normalizeHttpCover(item.pic_id);
            }
            return {
              id: source + '-' + item.id,
              title: item.name,
              artist: artistStr,
              album: item.album || '',
              cover: coverUrl || buildFallbackCoverForProvider(source, item.name),
              needsCoverHydrate: !coverUrl,
              picId: item.pic_id || '',
              tint: source === 'joox' ? '#0ea5e9' : source === 'bilibili' ? '#ec4899' : '#c8321e',
              source: labelMap[source] || source,
              provider: source,
              providerTrackId: String(item.id),
              jooxId: source === 'joox' ? String(item.id) : '',
              neteaseId: source === 'netease' ? String(item.id) : '',
              lyricId: String(item.lyric_id || item.id),
              audioUrl: '',
              searchQuery: item.name + ' ' + artistStr.split('/')[0],
              duration: 225,
              originDuration: 225,
              isPreview: false,
              genre: source === 'joox' ? 'global' : 'chinese',
              liked: false,
              matchReason: reasonTag || '',
              lyrics: []
            };
          }));
      }
    }, _callee90);
  }));
  return _searchGdSource.apply(this, arguments);
}
function searchAudiusTracks(_x70, _x71, _x72) {
  return _searchAudiusTracks.apply(this, arguments);
}
function _searchAudiusTracks() {
  _searchAudiusTracks = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee91(query, limit, reasonTag) {
    var res;
    return _regenerator().w(function (_context92) {
      while (1) switch (_context92.n) {
        case 0:
          _context92.n = 1;
          return smartFetchJson(AUDIUS_BASE + '/tracks/search?query=' + encodeURIComponent(query) + '&app_name=JoeFree', 6500);
        case 1:
          res = _context92.v;
          if (!(!res.ok || !res.data || !Array.isArray(res.data.data))) {
            _context92.n = 2;
            break;
          }
          return _context92.a(2, []);
        case 2:
          return _context92.a(2, res.data.data.filter(function (item) {
            return item && item.id && item.title && (!item.duration || item.duration >= 45);
          }).slice(0, limit || 6).map(function (item) {
            var cover = item.artwork && (item.artwork['480x480'] || item.artwork['150x150']) || buildFallbackCoverForProvider('audius', item.title);
            var sec = item.duration ? Math.round(item.duration) : 210;
            return {
              id: 'audius-' + item.id,
              title: item.title,
              artist: item.user && item.user.name || 'Global Artist',
              album: item.genre || 'Audius Global',
              cover: normalizeHttpCover(cover),
              tint: '#7c3aed',
              source: 'Audius 美国全球源',
              provider: 'audius',
              providerTrackId: String(item.id),
              audioUrl: AUDIUS_BASE + '/tracks/' + encodeURIComponent(item.id) + '/stream?app_name=JoeFree',
              searchQuery: item.title + ' ' + (item.user && item.user.name || ''),
              duration: sec,
              originDuration: sec,
              isPreview: false,
              genre: 'ukus',
              liked: false,
              matchReason: reasonTag || '',
              lyrics: []
            };
          }));
      }
    }, _callee91);
  }));
  return _searchAudiusTracks.apply(this, arguments);
}
/* 真正内置的 B 站全量直连搜歌引擎（对齐 MusicFree bilibili 插件：24 首全召回、自动补 buvid3 防 412、保留所有 Live / Hi-Res / 录音棚 / 翻唱 BV！） */
function decodeHtmlEntitiesSafe(raw) {
  return String(raw || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x([0-9a-fA-F]+);/g, function (_, hex) {
    try {
      return String.fromCodePoint(parseInt(hex, 16));
    } catch (_) {
      return '';
    }
  }).replace(/&#(\d+);/g, function (_, dec) {
    try {
      return String.fromCodePoint(parseInt(dec, 10));
    } catch (_) {
      return '';
    }
  }).trim();
}
function searchBilibiliDirect(_x73, _x74, _x75) {
  return _searchBilibiliDirect.apply(this, arguments);
}
function _searchBilibiliDirect() {
  _searchBilibiliDirect = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee92(query, limit, reasonTag) {
    var wantCount, searchUrl, headers, sr, list, seenBv, out, i, v, cleanTitle, parts, sec, pic, _t81;
    return _regenerator().w(function (_context93) {
      while (1) switch (_context93.p = _context93.n) {
        case 0:
          if (query) {
            _context93.n = 1;
            break;
          }
          return _context93.a(2, []);
        case 1:
          wantCount = Math.max(10, Math.min(30, limit || 24));
          searchUrl = 'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword=' + encodeURIComponent(query) + '&page=1&page_size=' + wantCount;
          _context93.n = 2;
          return getBilibiliHeaders();
        case 2:
          headers = _context93.v;
          _context93.n = 3;
          return smartFetchJson(searchUrl, 7500, headers);
        case 3:
          sr = _context93.v;
          list = sr.ok && sr.data && sr.data.data && Array.isArray(sr.data.data.result) ? sr.data.data.result : []; // 若首次被 B 站 412 风控拦截，强制刷新一次 buvid3 指纹 Cookie 重试！
          if (!(!list.length && nativeBridge.isNativeAndroid())) {
            _context93.n = 8;
            break;
          }
          _context93.p = 4;
          biliCookieCache = '';
          _context93.n = 5;
          return getBilibiliHeaders();
        case 5:
          headers = _context93.v;
          _context93.n = 6;
          return smartFetchJson(searchUrl, 7500, headers);
        case 6:
          sr = _context93.v;
          list = sr.ok && sr.data && sr.data.data && Array.isArray(sr.data.data.result) ? sr.data.data.result : [];
          _context93.n = 8;
          break;
        case 7:
          _context93.p = 7;
          _t81 = _context93.v;
        case 8:
          if (list.length) {
            _context93.n = 9;
            break;
          }
          return _context93.a(2, []);
        case 9:
          seenBv = new Set();
          out = [];
          i = 0;
        case 10:
          if (!(i < list.length && out.length < wantCount)) {
            _context93.n = 14;
            break;
          }
          v = list[i];
          if (!(!v || !v.bvid || !v.title || seenBv.has(v.bvid))) {
            _context93.n = 11;
            break;
          }
          return _context93.a(3, 13);
        case 11:
          seenBv.add(v.bvid);
          cleanTitle = decodeHtmlEntitiesSafe(v.title);
          if (cleanTitle) {
            _context93.n = 12;
            break;
          }
          return _context93.a(3, 13);
        case 12:
          parts = String(v.duration || '3:30').split(':').map(Number);
          sec = parts.length === 2 ? parts[0] * 60 + parts[1] : parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : 210;
          pic = v.pic ? normalizeHttpCover(v.pic) : '';
          out.push({
            id: 'bili-' + v.bvid,
            bvid: v.bvid,
            title: cleanTitle,
            artist: (decodeHtmlEntitiesSafe(v.author) || 'UP主') + ' · ' + v.bvid,
            album: 'B站高品音频',
            cover: pic || buildFallbackCoverForProvider('bilibili', cleanTitle),
            tint: '#ec4899',
            source: 'B站音乐',
            provider: 'bilibili',
            providerTrackId: v.bvid,
            audioUrl: '',
            audioReferer: 'https://www.bilibili.com/',
            audioUserAgent: BILI_UA,
            searchQuery: cleanTitle,
            duration: sec > 15 ? sec : 210,
            originDuration: sec > 15 ? sec : 210,
            isPreview: false,
            genre: 'chinese',
            liked: false,
            matchReason: reasonTag || '',
            lyrics: []
          });
        case 13:
          i++;
          _context93.n = 10;
          break;
        case 14:
          return _context93.a(2, out);
      }
    }, _callee92, null, [[4, 7]]);
  }));
  return _searchBilibiliDirect.apply(this, arguments);
}
/* =========================================================================
   通用多协议第三方插件沙箱运行时：
   同时兼容 ① MusicFree (.js / plugins.json) ② 洛雪 LX Music 自定义音源 (globalThis.lx) ③ 自定义 JSON REST API
   （补全 axios interceptors / form-urlencoded / cookie jar / cheerio 遍历 / crypto-js SHA256 & HmacSHA256 / he / qs / dayjs / Buffer / env）
   ========================================================================= */
var runtimePlugins = new Map();
var lxCustomSourceResolvers = new Map();
var CUSTOM_PLUGINS_STORAGE_KEY = 'joefree_custom_plugins_v1';
function createPluginAxiosBridge(baseDefaults) {
  var def = Object.assign({
    headers: {}
  }, baseDefaults || {});
  var reqInterceptors = [];
  var resInterceptors = [];
  function request(_x76) {
    return _request.apply(this, arguments);
  }
  function _request() {
    _request = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee37(cfg) {
      var merged, i, _fn, next, finalUrl, qsStr, method, headers, contentType, body, responseObj, res, rawBody, parsed, setCookies, r, txt, _parsed, j, rfn, nextRes, _t34, _t35;
      return _regenerator().w(function (_context37) {
        while (1) switch (_context37.p = _context37.n) {
          case 0:
            merged = typeof cfg === 'string' ? Object.assign({}, def, {
              url: cfg
            }) : Object.assign({}, def, cfg || {});
            merged.headers = Object.assign({}, def.headers || {}, cfg && cfg.headers || {});
            i = 0;
          case 1:
            if (!(i < reqInterceptors.length)) {
              _context37.n = 6;
              break;
            }
            _fn = reqInterceptors[i];
            if (!(_fn && typeof _fn.fulfilled === 'function')) {
              _context37.n = 5;
              break;
            }
            _context37.p = 2;
            _context37.n = 3;
            return _fn.fulfilled(merged);
          case 3:
            next = _context37.v;
            if (next) merged = next;
            _context37.n = 5;
            break;
          case 4:
            _context37.p = 4;
            _t34 = _context37.v;
          case 5:
            i++;
            _context37.n = 1;
            break;
          case 6:
            finalUrl = merged.url || '';
            if (merged.baseURL && finalUrl && !/^https?:\/\//i.test(finalUrl)) {
              finalUrl = String(merged.baseURL).replace(/\/+$/, '') + '/' + finalUrl.replace(/^\/+/, '');
            }
            if (merged.params && typeof merged.params === 'object') {
              qsStr = '';
              if (typeof merged.paramsSerializer === 'function') {
                try {
                  qsStr = String(merged.paramsSerializer(merged.params) || '');
                } catch (_) {}
              }
              if (!qsStr) {
                qsStr = Object.keys(merged.params).filter(function (k) {
                  return merged.params[k] !== undefined && merged.params[k] !== null;
                }).map(function (k) {
                  return encodeURIComponent(k) + '=' + encodeURIComponent(String(merged.params[k]));
                }).join('&');
              }
              if (qsStr) {
                if (finalUrl.includes('%s')) finalUrl = finalUrl.replace('%s', qsStr);else finalUrl += (finalUrl.includes('?') ? '&' : '?') + qsStr;
              }
            }
            method = (merged.method ? String(merged.method) : 'GET').toUpperCase();
            headers = Object.assign({}, merged.headers || {});
            contentType = headers['Content-Type'] || headers['content-type'] || '';
            body = '';
            if (merged.data != null) {
              if (typeof merged.data === 'string') {
                body = merged.data;
              } else if (/application\/x-www-form-urlencoded/i.test(contentType)) {
                body = Object.keys(merged.data).map(function (k) {
                  return encodeURIComponent(k) + '=' + encodeURIComponent(String(merged.data[k] == null ? '' : merged.data[k]));
                }).join('&');
              } else {
                body = JSON.stringify(merged.data);
              }
            }
            if (!nativeBridge.isNativeAndroid()) {
              _context37.n = 8;
              break;
            }
            _context37.n = 7;
            return nativeBridge.httpRequest({
              url: finalUrl,
              method: method,
              body: body,
              headers: headers,
              timeoutMs: merged.timeout || 10000
            });
          case 7:
            res = _context37.v;
            rawBody = res ? res.body || '' : '';
            parsed = rawBody;
            if (merged.responseType !== 'text') {
              try {
                parsed = JSON.parse(rawBody);
              } catch (_) {}
            }
            setCookies = res && res.cookies ? String(res.cookies).split(/;\s*(?=[^;]+=)/).filter(Boolean) : [];
            responseObj = {
              status: res ? res.status : 0,
              data: parsed,
              headers: {
                'set-cookie': setCookies
              },
              config: merged
            };
            _context37.n = 11;
            break;
          case 8:
            _context37.n = 9;
            return fetchWithTimeout(finalUrl, Math.min(9000, merged.timeout || 7000));
          case 9:
            r = _context37.v;
            _context37.n = 10;
            return r.text();
          case 10:
            txt = _context37.v;
            _parsed = txt;
            if (merged.responseType !== 'text') {
              try {
                _parsed = JSON.parse(txt);
              } catch (_) {}
            }
            responseObj = {
              status: r.status,
              data: _parsed,
              headers: {
                'set-cookie': []
              },
              config: merged
            };
          case 11:
            j = 0;
          case 12:
            if (!(j < resInterceptors.length)) {
              _context37.n = 17;
              break;
            }
            rfn = resInterceptors[j];
            if (!(rfn && typeof rfn.fulfilled === 'function')) {
              _context37.n = 16;
              break;
            }
            _context37.p = 13;
            _context37.n = 14;
            return rfn.fulfilled(responseObj);
          case 14:
            nextRes = _context37.v;
            if (nextRes !== undefined) responseObj = nextRes;
            _context37.n = 16;
            break;
          case 15:
            _context37.p = 15;
            _t35 = _context37.v;
          case 16:
            j++;
            _context37.n = 12;
            break;
          case 17:
            return _context37.a(2, responseObj);
        }
      }, _callee37, null, [[13, 15], [2, 4]]);
    }));
    return _request.apply(this, arguments);
  }
  var fn = function fn(cfg) {
    return request(cfg);
  };
  fn.request = function (cfg) {
    return request(cfg);
  };
  fn.get = function (url, cfg) {
    return request(Object.assign({}, cfg, {
      url: url,
      method: 'GET'
    }));
  };
  fn.post = function (url, data, cfg) {
    return request(Object.assign({}, cfg, {
      url: url,
      data: data,
      method: 'POST'
    }));
  };
  fn.put = function (url, data, cfg) {
    return request(Object.assign({}, cfg, {
      url: url,
      data: data,
      method: 'PUT'
    }));
  };
  fn.patch = function (url, data, cfg) {
    return request(Object.assign({}, cfg, {
      url: url,
      data: data,
      method: 'PATCH'
    }));
  };
  fn.delete = function (url, cfg) {
    return request(Object.assign({}, cfg, {
      url: url,
      method: 'DELETE'
    }));
  };
  fn.head = function (url, cfg) {
    return request(Object.assign({}, cfg, {
      url: url,
      method: 'HEAD'
    }));
  };
  fn.create = function (customDef) {
    return createPluginAxiosBridge(customDef);
  };
  fn.interceptors = {
    request: {
      use: function use(fulfilled, rejected) {
        reqInterceptors.push({
          fulfilled: fulfilled,
          rejected: rejected
        });
        return reqInterceptors.length - 1;
      },
      eject: function eject(id) {
        if (reqInterceptors[id]) reqInterceptors[id] = null;
      }
    },
    response: {
      use: function use(fulfilled, rejected) {
        resInterceptors.push({
          fulfilled: fulfilled,
          rejected: rejected
        });
        return resInterceptors.length - 1;
      },
      eject: function eject(id) {
        if (resInterceptors[id]) resInterceptors[id] = null;
      }
    }
  };
  fn.defaults = def;
  fn.default = fn;
  return fn;
}
function createCheerioShim() {
  function wrapNodes(nodes) {
    var arr = Array.from(nodes || []);
    var api = {
      length: arr.length,
      each: function each(cb) {
        arr.forEach(function (el, idx) {
          return cb(idx, el);
        });
        return api;
      },
      map: function map(cb) {
        return {
          get: function get() {
            return arr.map(function (el, idx) {
              return cb(idx, el);
            });
          },
          toArray: function toArray() {
            return arr.map(function (el, idx) {
              return cb(idx, el);
            });
          }
        };
      },
      toArray: function toArray() {
        return arr.slice();
      },
      get: function get(i) {
        return typeof i === 'number' ? arr[i] : arr.slice();
      },
      text: function text() {
        return arr.map(function (el) {
          return el && el.textContent || '';
        }).join('').trim();
      },
      html: function html() {
        return arr[0] ? arr[0].innerHTML : '';
      },
      val: function val() {
        return arr[0] && 'value' in arr[0] ? arr[0].value : '';
      },
      attr: function attr(name) {
        return arr[0] && arr[0].getAttribute ? arr[0].getAttribute(name) : undefined;
      },
      data: function data(name) {
        return arr[0] && arr[0].getAttribute ? arr[0].getAttribute('data-' + name) : undefined;
      },
      children: function children(sel) {
        var out = [];
        arr.forEach(function (el) {
          if (el && el.children) {
            Array.from(el.children).forEach(function (c) {
              if (!sel || c.matches && c.matches(sel)) out.push(c);
            });
          }
        });
        return wrapNodes(out);
      },
      parent: function parent() {
        return wrapNodes(arr.map(function (el) {
          return el && el.parentElement;
        }).filter(Boolean));
      },
      next: function next() {
        return wrapNodes(arr.map(function (el) {
          return el && el.nextElementSibling;
        }).filter(Boolean));
      },
      prev: function prev() {
        return wrapNodes(arr.map(function (el) {
          return el && el.previousElementSibling;
        }).filter(Boolean));
      },
      find: function find(sel) {
        var found = [];
        arr.forEach(function (el) {
          if (el && el.querySelectorAll) {
            try {
              el.querySelectorAll(sel).forEach(function (c) {
                return found.push(c);
              });
            } catch (_) {}
          }
        });
        return wrapNodes(found);
      },
      first: function first() {
        return wrapNodes(arr.slice(0, 1));
      },
      last: function last() {
        return wrapNodes(arr.length ? [arr[arr.length - 1]] : []);
      },
      eq: function eq(i) {
        return wrapNodes(arr[i] ? [arr[i]] : []);
      }
    };
    return api;
  }
  return {
    load: function load(htmlStr) {
      var parser = new DOMParser();
      var doc = parser.parseFromString(String(htmlStr || ''), 'text/html');
      var $ = function $(sel) {
        if (!sel) return wrapNodes([]);
        if (typeof sel === 'string') {
          try {
            return wrapNodes(doc.querySelectorAll(sel));
          } catch (_) {
            return wrapNodes([]);
          }
        }
        return wrapNodes([sel]);
      };
      $.html = function () {
        return doc.documentElement ? doc.documentElement.outerHTML : '';
      };
      return $;
    }
  };
}
function createCryptoJsShim() {
  var encUtf8 = {
    parse: function parse(s) {
      return {
        _str: String(s || ''),
        toString: function toString(e) {
          return e === encBase64 ? btoa(unescape(encodeURIComponent(String(s || '')))) : String(s || '');
        }
      };
    },
    stringify: function stringify(w) {
      return w && w._str != null ? String(w._str) : String(w || '');
    }
  };
  var encBase64 = {
    parse: function parse(b) {
      var decoded = '';
      try {
        decoded = decodeURIComponent(escape(atob(String(b || ''))));
      } catch (_) {}
      return {
        _str: decoded,
        toString: function toString() {
          return decoded;
        }
      };
    },
    stringify: function stringify(w) {
      var raw = w && w._str != null ? String(w._str) : String(w || '');
      try {
        return btoa(unescape(encodeURIComponent(raw)));
      } catch (_) {
        return raw;
      }
    }
  };
  var encHex = {
    parse: function parse(h) {
      return {
        _str: String(h || ''),
        toString: function toString() {
          return String(h || '');
        }
      };
    },
    stringify: function stringify(w) {
      return w && w._str != null ? String(w._str) : String(w || '');
    }
  };
  var encLatin1 = {
    parse: function parse(s) {
      return {
        _str: String(s || ''),
        toString: function toString() {
          return String(s || '');
        }
      };
    },
    stringify: function stringify(w) {
      return w && w._str != null ? String(w._str) : String(w || '');
    }
  };
  return {
    MD5: function MD5(input) {
      var raw = input && input._str != null ? input._str : String(input || '');
      var hex = joefreeMd5(raw);
      return {
        _str: hex,
        toString: function toString() {
          return hex;
        }
      };
    },
    enc: {
      Utf8: encUtf8,
      Base64: encBase64,
      Hex: encHex,
      Latin1: encLatin1
    }
  };
}
function persistCustomPluginsToLocal() {
  try {
    var customs = (state.plugins || []).filter(function (p) {
      return p && p.isCustomPlugin && p._code;
    }).slice(0, 24).map(function (p) {
      return {
        id: p.id,
        name: p.name,
        version: p.version,
        protocol: p.protocol || 'musicfree',
        enabled: p.enabled,
        url: p.url,
        code: p._code
      };
    });
    localStorage.setItem(CUSTOM_PLUGINS_STORAGE_KEY, JSON.stringify(customs));
  } catch (_) {}
}
function restoreCustomPluginsFromLocal() {
  try {
    var raw = localStorage.getItem(CUSTOM_PLUGINS_STORAGE_KEY);
    if (!raw) return;
    var list = JSON.parse(raw);
    if (!Array.isArray(list)) return;
    list.forEach(function (item) {
      if (!item || !item.id || !item.code) return;
      if (state.plugins.some(function (p) {
        return p.id === item.id || p.name === item.name;
      })) return;
      var meta = {
        id: item.id,
        name: item.name || '自定义插件',
        desc: '第三方实时插件 · 已自动恢复挂载',
        version: item.version || 'v1.0',
        protocol: item.protocol || 'musicfree',
        enabled: item.enabled !== false,
        isCustomPlugin: true,
        url: item.url || '',
        _code: item.code
      };
      var compiled = compileMusicFreePlugin(meta, item.code);
      if (compiled) {
        if (meta.protocol === 'lx') meta.desc = '洛雪 LX 音源脚本 · 已挂载高品取流';else if (meta.protocol === 'json-api') meta.desc = '自定义 JSON 接口 · 已挂载检索与取流';else meta.desc = 'MusicFree 实时插件 · 已挂载检索与取流';
        state.plugins.unshift(meta);
      }
    });
  } catch (_) {}
}
function tryResolveUrlViaLxPlugins(_x77) {
  return _tryResolveUrlViaLxPlugins.apply(this, arguments);
}
function _tryResolveUrlViaLxPlugins() {
  _tryResolveUrlViaLxPlugins = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee93(track) {
    var provMap, lxSrc, enabledLx, songId, musicInfo, qMap, lxQuality, i, p, handler, res, url, _t82;
    return _regenerator().w(function (_context94) {
      while (1) switch (_context94.p = _context94.n) {
        case 0:
          provMap = {
            netease: 'wy',
            tencent: 'tx',
            kugou: 'kg',
            kuwo: 'kw',
            migu: 'mg'
          };
          lxSrc = provMap[track.provider] || (track.neteaseId ? 'wy' : track.tencentId ? 'tx' : '');
          if (lxSrc) {
            _context94.n = 1;
            break;
          }
          return _context94.a(2, null);
        case 1:
          enabledLx = state.plugins.filter(function (p) {
            return p.enabled && p.isCustomPlugin && p.protocol === 'lx' && lxCustomSourceResolvers.has(p.id);
          });
          if (enabledLx.length) {
            _context94.n = 2;
            break;
          }
          return _context94.a(2, null);
        case 2:
          songId = track.providerTrackId || track.neteaseId || track.tencentId || track.id;
          musicInfo = {
            songmid: String(songId),
            id: String(songId),
            hash: String(songId),
            name: track.title || '',
            singer: track.artist || '',
            albumName: track.album || '',
            source: lxSrc
          };
          qMap = {
            '999': 'flac',
            '740': 'flac',
            '320': '320k',
            '192': '320k',
            '128': '128k'
          };
          lxQuality = qMap[String(state.preferredQuality || '320')] || '320k';
          i = 0;
        case 3:
          if (!(i < enabledLx.length)) {
            _context94.n = 9;
            break;
          }
          p = enabledLx[i];
          handler = lxCustomSourceResolvers.get(p.id);
          if (!(typeof handler !== 'function')) {
            _context94.n = 4;
            break;
          }
          return _context94.a(3, 8);
        case 4:
          _context94.p = 4;
          _context94.n = 5;
          return Promise.race([Promise.resolve(handler({
            source: lxSrc,
            action: 'musicUrl',
            info: {
              type: lxQuality,
              musicInfo: musicInfo
            }
          })), new Promise(function (resolve) {
            return setTimeout(function () {
              return resolve(null);
            }, 6500);
          })]);
        case 5:
          res = _context94.v;
          url = typeof res === 'string' ? res : res && res.url ? res.url : '';
          if (!(url && /^https?:\/\//i.test(url))) {
            _context94.n = 6;
            break;
          }
          return _context94.a(2, {
            url: url,
            qualityTag: p.name + ' · ' + lxQuality.toUpperCase()
          });
        case 6:
          _context94.n = 8;
          break;
        case 7:
          _context94.p = 7;
          _t82 = _context94.v;
        case 8:
          i++;
          _context94.n = 3;
          break;
        case 9:
          return _context94.a(2, null);
      }
    }, _callee93, null, [[4, 7]]);
  }));
  return _tryResolveUrlViaLxPlugins.apply(this, arguments);
}
function getNestedJsonPath(obj, pathStr) {
  if (!obj || !pathStr) return obj;
  return String(pathStr).split('.').reduce(function (acc, part) {
    return acc && acc[part] !== undefined ? acc[part] : undefined;
  }, obj);
}
function compileMusicFreePlugin(pluginMeta, codeStr) {
  var _this38 = this;
  if (!codeStr || typeof codeStr !== 'string') return null;
  var trimmed = codeStr.trim();

  // 协议 A：自定义 JSON 接口配置 ({ searchUrl: "...{keyword}...", itemsPath, titleField, artistField, urlField })
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      var cfg = JSON.parse(trimmed);
      if (cfg && cfg.searchUrl) {
        pluginMeta.protocol = 'json-api';
        if (cfg.name && (!pluginMeta.name || pluginMeta.name.indexOf('自定义') >= 0)) pluginMeta.name = String(cfg.name);
        var axiosBridge = createPluginAxiosBridge({
          headers: cfg.headers || {}
        });
        var adapter = {
          platform: pluginMeta.name || cfg.name || 'JSON 音源',
          search: function search(query) {
            return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee38() {
              var u, r, rawList, arr;
              return _regenerator().w(function (_context38) {
                while (1) switch (_context38.n) {
                  case 0:
                    u = String(cfg.searchUrl).replace(/\{keyword\}|\{q\}/gi, encodeURIComponent(query));
                    _context38.n = 1;
                    return axiosBridge.get(u);
                  case 1:
                    r = _context38.v;
                    rawList = cfg.itemsPath ? getNestedJsonPath(r.data, cfg.itemsPath) : r.data;
                    arr = Array.isArray(rawList) ? rawList : [];
                    return _context38.a(2, {
                      isEnd: true,
                      data: arr.map(function (it, idx) {
                        return {
                          id: String(getNestedJsonPath(it, cfg.idField || 'id') || 'api-' + idx),
                          title: String(getNestedJsonPath(it, cfg.titleField || 'title') || getNestedJsonPath(it, 'name') || ''),
                          artist: String(getNestedJsonPath(it, cfg.artistField || 'artist') || getNestedJsonPath(it, 'singer') || '未知歌手'),
                          album: String(getNestedJsonPath(it, cfg.albumField || 'album') || ''),
                          artwork: String(getNestedJsonPath(it, cfg.coverField || 'cover') || getNestedJsonPath(it, 'pic') || ''),
                          url: String(getNestedJsonPath(it, cfg.urlField || 'url') || ''),
                          duration: Number(getNestedJsonPath(it, cfg.durationField || 'duration') || 210)
                        };
                      }).filter(function (x) {
                        return x.title;
                      })
                    });
                }
              }, _callee38);
            }))();
          },
          getMediaSource: function getMediaSource(item) {
            return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee39() {
              var pu, r, resolvedUrl;
              return _regenerator().w(function (_context39) {
                while (1) switch (_context39.n) {
                  case 0:
                    if (!(item && item.url && /^https?:\/\//i.test(item.url))) {
                      _context39.n = 1;
                      break;
                    }
                    return _context39.a(2, {
                      url: item.url
                    });
                  case 1:
                    if (!(cfg.playUrl && item && item.id)) {
                      _context39.n = 3;
                      break;
                    }
                    pu = String(cfg.playUrl).replace(/\{id\}/gi, encodeURIComponent(item.id));
                    _context39.n = 2;
                    return axiosBridge.get(pu);
                  case 2:
                    r = _context39.v;
                    resolvedUrl = cfg.playUrlField ? getNestedJsonPath(r.data, cfg.playUrlField) : r.data && r.data.url;
                    if (!resolvedUrl) {
                      _context39.n = 3;
                      break;
                    }
                    return _context39.a(2, {
                      url: String(resolvedUrl)
                    });
                  case 3:
                    return _context39.a(2, null);
                }
              }, _callee39);
            }))();
          }
        };
        runtimePlugins.set(pluginMeta.id, adapter);
        pluginMeta._compileError = '';
        return adapter;
      }
    } catch (_) {}
  }

  // 协议 B：洛雪 LX Music 自定义音源脚本（检测 globalThis.lx / lx.EVENT_NAMES / @name）
  if (/\blx\s*\.\s*(on|send|EVENT_NAMES|request)\b/.test(trimmed) || /globalThis\.lx/.test(trimmed)) {
    try {
      var nameMatch = trimmed.match(/@name\s+([^\r\n]+)/i);
      var verMatch = trimmed.match(/@version\s+([^\r\n]+)/i);
      if (nameMatch && nameMatch[1]) pluginMeta.name = nameMatch[1].trim().slice(0, 28);
      if (verMatch && verMatch[1]) pluginMeta.version = verMatch[1].trim().slice(0, 14);
      pluginMeta.protocol = 'lx';
      var capturedRequestHandler = null;
      var _axiosBridge = createPluginAxiosBridge();
      var lxShim = {
        EVENT_NAMES: {
          request: 'request',
          inited: 'inited',
          updateAlert: 'updateAlert'
        },
        version: '2.0.0',
        env: 'mobile',
        currentScriptInfo: {
          name: pluginMeta.name,
          version: pluginMeta.version || '1.0.0'
        },
        on: function on(ev, fn) {
          if (ev === 'request' && typeof fn === 'function') capturedRequestHandler = fn;
        },
        send: function send() {
          return Promise.resolve();
        },
        request: function request(url, opts, cb) {
          var o = opts || {};
          _axiosBridge.request({
            url: url,
            method: (o.method || 'GET').toUpperCase(),
            headers: o.headers || {},
            data: o.body || o.form || o.formData,
            timeout: o.timeout || 9500
          }).then(function (res) {
            if (typeof cb === 'function') cb(null, {
              statusCode: res.status,
              headers: res.headers || {},
              body: res.data
            }, res.data);
          }).catch(function (err) {
            if (typeof cb === 'function') cb(err, null, null);
          });
          return function () {};
        },
        utils: {
          crypto: {
            md5: function md5(s) {
              return joefreeMd5(String(s || ''));
            }
          },
          buffer: {
            from: function from(s, enc) {
              return {
                toString: function toString(out) {
                  return out === 'base64' ? btoa(unescape(encodeURIComponent(String(s || '')))) : String(s || '');
                }
              };
            }
          }
        }
      };
      var prevLx = globalThis.lx;
      globalThis.lx = lxShim;
      try {
        var lxRunner = new Function('lx', 'globalThis', trimmed);
        lxRunner(lxShim, globalThis);
      } finally {
        if (prevLx === undefined) {
          try {
            delete globalThis.lx;
          } catch (_) {
            globalThis.lx = undefined;
          }
        } else globalThis.lx = prevLx;
      }
      if (typeof capturedRequestHandler === 'function') {
        lxCustomSourceResolvers.set(pluginMeta.id, capturedRequestHandler);
        var lxMetaAdapter = {
          platform: pluginMeta.name,
          isLxSource: true
        };
        runtimePlugins.set(pluginMeta.id, lxMetaAdapter);
        pluginMeta._compileError = '';
        return lxMetaAdapter;
      }
      pluginMeta._compileError = 'LX 脚本未注册 request 音源解析回调';
      return null;
    } catch (lxErr) {
      pluginMeta._compileError = 'LX 编译异常：' + (lxErr && lxErr.message ? String(lxErr.message).slice(0, 64) : '脚本不兼容');
      return null;
    }
  }

  // 协议 C：MusicFree 通用 CJS 音源插件沙箱
  try {
    pluginMeta.protocol = 'musicfree';
    var moduleObj = {
      exports: {}
    };
    var _axiosBridge2 = createPluginAxiosBridge();
    var cheerioShim = createCheerioShim();
    var cryptoJsShim = createCryptoJsShim();
    var qsShim = {
      stringify: function stringify(obj) {
        return Object.keys(obj || {}).map(function (k) {
          return encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]);
        }).join('&');
      },
      parse: function parse(str) {
        var out = {};
        String(str || '').replace(/^\?/, '').split('&').forEach(function (pair) {
          var idx = pair.indexOf('=');
          if (idx > 0) out[decodeURIComponent(pair.slice(0, idx))] = decodeURIComponent(pair.slice(idx + 1));
        });
        return out;
      }
    };
    var heShim = {
      decode: decodeHtmlEntitiesSafe
    };
    var dayjsShim = function dayjsShim(v) {
      var d = v ? new Date(v) : new Date();
      return {
        unix: function unix() {
          return Math.floor(d.getTime() / 1000);
        },
        valueOf: function valueOf() {
          return d.getTime();
        },
        format: function format() {
          return d.toISOString().slice(0, 10);
        }
      };
    };
    dayjsShim.unix = function (sec) {
      return dayjsShim(Number(sec || 0) * 1000);
    };
    var bufferShim = {
      from: function from(str, enc) {
        return {
          toString: function toString(outEnc) {
            try {
              if (outEnc === 'base64') return btoa(unescape(encodeURIComponent(String(str || ''))));
              if (enc === 'base64') return decodeURIComponent(escape(atob(String(str || ''))));
            } catch (_) {}
            return String(str || '');
          }
        };
      }
    };
    var cryptoNodeShim = {
      createHash: function createHash() {
        var acc = '';
        return {
          update: function update(chunk) {
            acc += String(chunk || '');
            return _this38;
          },
          digest: function digest() {
            return joefreeMd5(acc);
          }
        };
      }
    };
    var envShim = {
      getUserVariables: function getUserVariables() {
        return {};
      },
      os: 'android',
      appVersion: '1.0.13'
    };
    var mockRequire = function mockRequire(modName) {
      if (modName === 'axios') return _axiosBridge2;
      if (modName === 'qs' || modName === 'querystring') return qsShim;
      if (modName === 'he') return heShim;
      if (modName === 'dayjs') return dayjsShim;
      if (modName === 'cheerio') return cheerioShim;
      if (modName === 'crypto-js') return cryptoJsShim;
      if (modName === 'crypto') return cryptoNodeShim;
      if (modName === 'url') return {
        URL: URL,
        URLSearchParams: URLSearchParams
      };
      if (modName === 'big-integer') return function (n) {
        return {
          toString: function toString() {
            return String(n || 0);
          }
        };
      };
      return {};
    };
    var runner = new Function('module', 'exports', 'require', 'Buffer', 'env', trimmed);
    runner(moduleObj, moduleObj.exports, mockRequire, bufferShim, envShim);
    var exported = moduleObj.exports && (moduleObj.exports.default || moduleObj.exports);
    if (exported && (typeof exported.search === 'function' || typeof exported.getMediaSource === 'function')) {
      runtimePlugins.set(pluginMeta.id, exported);
      if (exported.platform && (!pluginMeta.name || pluginMeta.name.indexOf('插件 ·') === 0 || pluginMeta.name === '自定义插件')) {
        pluginMeta.name = String(exported.platform);
      }
      pluginMeta._compileError = '';
      return exported;
    }
    pluginMeta._compileError = '插件未导出 search 或 getMediaSource 接口';
  } catch (err) {
    pluginMeta._compileError = err && err.message ? String(err.message).slice(0, 80) : '脚本语法或依赖不兼容';
  }
  return null;
}
function searchSingleCustomPlugin(_x78, _x79, _x80) {
  return _searchSingleCustomPlugin.apply(this, arguments);
}
function _searchSingleCustomPlugin() {
  _searchSingleCustomPlugin = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee94(pluginId, query, limit) {
    var p, mod, res, arr, _t83;
    return _regenerator().w(function (_context95) {
      while (1) switch (_context95.p = _context95.n) {
        case 0:
          p = state.plugins.find(function (x) {
            return x && x.id === pluginId && x.enabled && x.isCustomPlugin;
          });
          if (p) {
            _context95.n = 1;
            break;
          }
          return _context95.a(2, []);
        case 1:
          mod = runtimePlugins.get(p.id);
          if (!(!mod || typeof mod.search !== 'function')) {
            _context95.n = 2;
            break;
          }
          return _context95.a(2, []);
        case 2:
          _context95.p = 2;
          _context95.n = 3;
          return mod.search(query, 1, 'music');
        case 3:
          res = _context95.v;
          arr = res && Array.isArray(res.data) ? res.data : Array.isArray(res) ? res : [];
          return _context95.a(2, arr.slice(0, limit || 24).map(function (item, idx) {
            if (!item || !item.title) return null;
            var sec = Number(item.duration || 210);
            return {
              id: 'mf-' + p.id + '-' + (item.id || item.bvid || idx),
              bvid: item.bvid || '',
              title: decodeHtmlEntitiesSafe(item.title),
              artist: decodeHtmlEntitiesSafe(item.artist || '未知歌手'),
              album: decodeHtmlEntitiesSafe(item.album || ''),
              cover: normalizeHttpCover(item.artwork || item.cover) || buildFallbackCoverForProvider('netease', item.title),
              tint: '#0ea5e9',
              source: p.name,
              provider: 'custom-plugin',
              customPluginId: p.id,
              customRawItem: item,
              audioUrl: item.url || '',
              searchQuery: item.title + ' ' + (item.artist || ''),
              duration: sec > 10 ? Math.round(sec) : 210,
              originDuration: sec > 10 ? Math.round(sec) : 210,
              isPreview: false,
              genre: 'global',
              liked: false,
              matchReason: '',
              lyrics: []
            };
          }).filter(Boolean));
        case 4:
          _context95.p = 4;
          _t83 = _context95.v;
          return _context95.a(2, []);
      }
    }, _callee94, null, [[2, 4]]);
  }));
  return _searchSingleCustomPlugin.apply(this, arguments);
}
function searchCustomPlugins(_x81, _x82) {
  return _searchCustomPlugins.apply(this, arguments);
}
function _searchCustomPlugins() {
  _searchCustomPlugins = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee96(query, limit) {
    var results, customEnabled;
    return _regenerator().w(function (_context97) {
      while (1) switch (_context97.n) {
        case 0:
          results = [];
          customEnabled = state.plugins.filter(function (p) {
            return p.enabled && p.isCustomPlugin && runtimePlugins.has(p.id);
          });
          if (customEnabled.length) {
            _context97.n = 1;
            break;
          }
          return _context97.a(2, results);
        case 1:
          _context97.n = 2;
          return Promise.allSettled(customEnabled.map(/*#__PURE__*/function () {
            var _ref6 = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee95(p) {
              var chunk;
              return _regenerator().w(function (_context96) {
                while (1) switch (_context96.n) {
                  case 0:
                    _context96.n = 1;
                    return searchSingleCustomPlugin(p.id, query, limit || 24);
                  case 1:
                    chunk = _context96.v;
                    chunk.forEach(function (it) {
                      return results.push(it);
                    });
                  case 2:
                    return _context96.a(2);
                }
              }, _callee95);
            }));
            return function (_x126) {
              return _ref6.apply(this, arguments);
            };
          }()));
        case 2:
          return _context97.a(2, results);
      }
    }, _callee96);
  }));
  return _searchCustomPlugins.apply(this, arguments);
}
/* 网易云官方直连全曲库检索（几千万全曲风，自带精准 ID、高清封面与真实时长） */
function searchNeteaseDirect(_x83, _x84, _x85) {
  return _searchNeteaseDirect.apply(this, arguments);
}
function _searchNeteaseDirect() {
  _searchNeteaseDirect = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee97(query, limit, reasonTag) {
    var url, res, songs;
    return _regenerator().w(function (_context98) {
      while (1) switch (_context98.n) {
        case 0:
          url = 'https://music.163.com/api/cloudsearch/pc?s=' + encodeURIComponent(query) + '&type=1&limit=' + (limit || 22);
          _context98.n = 1;
          return smartFetchJson(url, 6500, {
            Referer: 'https://music.163.com/'
          });
        case 1:
          res = _context98.v;
          songs = res.ok && res.data && res.data.result && Array.isArray(res.data.result.songs) ? res.data.result.songs : [];
          if (songs.length) {
            _context98.n = 2;
            break;
          }
          return _context98.a(2, []);
        case 2:
          return _context98.a(2, songs.filter(function (s) {
            return s && s.id && s.name;
          }).map(function (s) {
            var artistStr = Array.isArray(s.ar) ? s.ar.map(function (a) {
              return a.name;
            }).filter(Boolean).join('/') : '未知歌手';
            var sec = s.dt ? Math.round(s.dt / 1000) : 210;
            var pic = s.al && s.al.picUrl ? normalizeHttpCover(s.al.picUrl) + '?param=500y500' : '';
            return {
              id: 'netease-' + s.id,
              title: s.name,
              artist: artistStr,
              album: s.al && s.al.name || '',
              cover: pic || buildFallbackCoverForProvider('netease', s.name),
              tint: '#c8321e',
              source: '网易云官方全曲库',
              provider: 'netease',
              providerTrackId: String(s.id),
              neteaseId: String(s.id),
              lyricId: String(s.id),
              pop: Number(s.pop || 0),
              audioUrl: '',
              searchQuery: s.name + ' ' + artistStr.split('/')[0],
              duration: sec > 20 ? sec : 210,
              originDuration: sec > 20 ? sec : 210,
              isPreview: false,
              genre: /[\u4e00-\u9fa5]/.test(s.name + artistStr) ? 'chinese' : 'global',
              liked: false,
              matchReason: reasonTag || '',
              lyrics: []
            };
          }));
      }
    }, _callee97);
  }));
  return _searchNeteaseDirect.apply(this, arguments);
}
/* Deezer 全球 9000 万曲库检索（欧美摇滚 / 电音 / 说唱 / 古典 / 爵士 / 影视原声海量覆盖） */
function searchDeezerGlobal(_x86, _x87, _x88) {
  return _searchDeezerGlobal.apply(this, arguments);
}
function _searchDeezerGlobal() {
  _searchDeezerGlobal = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee98(query, limit, reasonTag) {
    var url, res, arr;
    return _regenerator().w(function (_context99) {
      while (1) switch (_context99.n) {
        case 0:
          url = 'https://api.deezer.com/search?q=' + encodeURIComponent(query) + '&limit=' + (limit || 15);
          _context99.n = 1;
          return smartFetchJson(url, 6000);
        case 1:
          res = _context99.v;
          arr = res.ok && res.data && Array.isArray(res.data.data) ? res.data.data : [];
          if (arr.length) {
            _context99.n = 2;
            break;
          }
          return _context99.a(2, []);
        case 2:
          return _context99.a(2, arr.filter(function (item) {
            return item && item.id && item.title;
          }).map(function (item) {
            var artistStr = item.artist && item.artist.name || 'Global Artist';
            var cover = item.album && (item.album.cover_big || item.album.cover_medium) || '';
            var sec = Number(item.duration || 210);
            return {
              id: 'deezer-' + item.id,
              title: item.title,
              artist: artistStr,
              album: item.album && item.album.title || '',
              cover: normalizeHttpCover(cover) || buildFallbackCoverForProvider('joox', item.title),
              tint: '#7c3aed',
              source: 'Deezer 全球曲库',
              provider: 'deezer',
              providerTrackId: String(item.id),
              audioUrl: '',
              searchQuery: item.title + ' ' + artistStr,
              duration: sec > 20 ? sec : 210,
              originDuration: sec > 20 ? sec : 210,
              isPreview: false,
              genre: 'ukus',
              liked: false,
              matchReason: reasonTag || '',
              lyrics: []
            };
          }));
      }
    }, _callee98);
  }));
  return _searchDeezerGlobal.apply(this, arguments);
}
function fetchMultiSourceTracks(_x89, _x90, _x91, _x92, _x93) {
  return _fetchMultiSourceTracks.apply(this, arguments);
}
function _fetchMultiSourceTracks() {
  _fetchMultiSourceTracks = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee99(query, limit, reasonTag, region, options) {
    var q, targetLimit, cacheKey, cached, tasks, wantChinese, settled, allItems, channelPools, pushToPool, OFFICIAL_CONSENSUS_PROVIDERS, mergedMap, providerConsensusMap, ranked;
    return _regenerator().w(function (_context100) {
      while (1) switch (_context100.n) {
        case 0:
          q = String(query || '').trim();
          if (q) {
            _context100.n = 1;
            break;
          }
          return _context100.a(2, []);
        case 1:
          targetLimit = limit || 26;
          cacheKey = (region || 'all') + '|' + q + '|' + targetLimit;
          cached = sourceCache.search.get(cacheKey);
          if (!(cached && Date.now() - cached.ts < 12 * 60 * 1000)) {
            _context100.n = 2;
            break;
          }
          if (options && options.capturePools && cached.pools) {
            state.searchChannelPools = cached.pools;
          }
          return _context100.a(2, cached.tracks.map(function (t) {
            return Object.assign({}, t);
          }));
        case 2:
          tasks = [];
          wantChinese = region === 'chinese' || /[\u4e00-\u9fa5]/.test(q); // 1. 网易云官方全曲库直连（几千万全曲风，扩大召回至 30 首覆盖更多小众独立与冷门原唱）+ Vkeys 网易云双通道
          if (isProviderEnabled('netease')) {
            tasks.push(searchNeteaseDirect(q, 30, reasonTag));
            tasks.push(searchVkeysNetease(q, 16, reasonTag));
          }
          // 2. QQ 音乐官方全华语正版曲库（官方 soso 搜索 + Vkeys 双路并进，永不空结果！）
          if (isProviderEnabled('tencent')) {
            tasks.push(searchTencentOfficial(q, 22, reasonTag));
            tasks.push(searchVkeysTencent(q, 14, reasonTag));
          }
          // 3. JOOX 亚太与全球 320K 曲库（扩大至 25 首，强化港台/日韩/海外原唱）
          if (isProviderEnabled('joox')) {
            tasks.push(searchGdSource('joox', q, 25, reasonTag));
          }
          // 4. Deezer 全球 9000 万全曲风曲库（欧美摇滚/电音/爵士/古典/影视原声/冷门外语全补齐）
          if (isProviderEnabled('deezer') && (!wantChinese || region === 'all' || region === 'global' || region === 'ukus')) {
            tasks.push(searchDeezerGlobal(q, 14, reasonTag));
          }
          // 5. Audius 全球免费独立全曲流（开放全检索，实测 200 ACAO:*，补齐小众电子/Lo-Fi/独立原创）
          if (isProviderEnabled('audius')) {
            tasks.push(searchAudiusTracks(q, wantChinese ? 4 : 10, reasonTag));
          }
          // 6. B站音乐 / ACG / Live（全量 24 首直连并独立保底进分栏池，彻底解决「图三只显示2首」被截断的问题！）
          if (isProviderEnabled('bilibili')) {
            tasks.push(searchBilibiliDirect(q, 24, reasonTag).then(function (arr) {
              if (arr && arr.length) return arr;
              return searchGdSource('bilibili', q, 18, reasonTag);
            }));
          }
          // 7. 用户自行安装的第三方多协议音源插件（每插件独立召回 24 首不截断）
          tasks.push(searchCustomPlugins(q, 24));
          if (!tasks.length) {
            tasks.push(searchVkeysNetease(q, 14, reasonTag));
          }
          _context100.n = 3;
          return Promise.allSettled(tasks);
        case 3:
          settled = _context100.v;
          allItems = [];
          channelPools = {};
          pushToPool = function pushToPool(poolKey, item) {
            if (!poolKey || !item) return;
            if (!channelPools[poolKey]) channelPools[poolKey] = [];
            var arr = channelPools[poolKey];
            var dedupKey = item.bvid ? 'bv:' + item.bvid : item.id || item.title + '|' + item.artist;
            if (!arr.some(function (x) {
              return (x.bvid ? 'bv:' + x.bvid : x.id || x.title + '|' + x.artist) === dedupKey;
            })) {
              arr.push(item);
            }
          };
          settled.forEach(function (s) {
            if (s.status === 'fulfilled' && Array.isArray(s.value)) {
              s.value.forEach(function (item, rankIdx) {
                if (item) {
                  item._apiRank = rankIdx;
                  var bv = extractBvidFromTrack(item);
                  if (bv && !item.bvid) item.bvid = bv;
                  allItems.push(item);
                  // 自动按规范平台归类整合（第三方 B站/网易云/QQ/酷狗/JOOX 插件全部并入对应统一通道，永不出现重复空标签！）
                  var canon = getCanonicalChannelInfo(item);
                  pushToPool(canon.key, item);
                }
              });
            }
          });

          // 同曲多源合并 + 跨源官方共识度加权 + 原唱置信度重排
          OFFICIAL_CONSENSUS_PROVIDERS = new Set(['netease', 'tencent', 'joox', 'deezer']);
          mergedMap = new Map();
          providerConsensusMap = new Map();
          allItems.forEach(function (item) {
            if (!item || !item.title) return;
            var key = normalizeMusicText(item.title) + '|' + normalizeMusicText((item.artist || '').split(/[\/,&、]/)[0]);
            if (!providerConsensusMap.has(key)) providerConsensusMap.set(key, new Set());
            if (OFFICIAL_CONSENSUS_PROVIDERS.has(item.provider)) {
              providerConsensusMap.get(key).add(item.provider);
            }
            var itemScore = scoreTrackOriginality(item, q);
            item._rankScore = itemScore;
            var existing = mergedMap.get(key);
            if (!existing) {
              mergedMap.set(key, item);
              return;
            }
            if (item.neteaseId && !existing.neteaseId) existing.neteaseId = item.neteaseId;
            if (item.jooxId && !existing.jooxId) existing.jooxId = item.jooxId;
            if (item.tencentId && !existing.tencentId) existing.tencentId = item.tencentId;
            if (item.tencentMid && !existing.tencentMid) existing.tencentMid = item.tencentMid;
            if (Number(item.pop || 0) > Number(existing.pop || 0)) existing.pop = Number(item.pop || 0);
            if (isPlaceholderCover(existing.cover) && !isPlaceholderCover(item.cover)) existing.cover = item.cover;
            if ((existing.duration === 225 || existing.duration === 210) && item.duration > 60 && item.duration !== 225) {
              existing.duration = item.duration;
              existing.originDuration = item.duration;
            }
            if (itemScore > (existing._rankScore || -999)) {
              var winner = Object.assign({}, item, {
                neteaseId: existing.neteaseId || item.neteaseId,
                jooxId: existing.jooxId || item.jooxId,
                tencentId: existing.tencentId || item.tencentId,
                tencentMid: existing.tencentMid || item.tencentMid,
                pop: Math.max(Number(existing.pop || 0), Number(item.pop || 0)),
                cover: !isPlaceholderCover(item.cover) ? item.cover : existing.cover
              });
              mergedMap.set(key, winner);
            }
          });
          mergedMap.forEach(function (entry, key) {
            var provCount = providerConsensusMap.has(key) ? providerConsensusMap.get(key).size : 0;
            var boost = Math.min(36, Math.max(0, (provCount - 1) * 18));
            entry._consensusOriginalBoost = boost;
            // 若 QQ 曲库（Vkeys 仅返回 32K 试听）与 JOOX 原唱曲库命中同一首（如 爱错 / 愛錯），自动优先挂接 JOOX 320K 完整版直链 ID！
            if (entry.provider === 'tencent' && entry.jooxId && isProviderEnabled('joox')) {
              entry.provider = 'joox';
              entry.providerTrackId = entry.jooxId;
              entry.source = 'JOOX 亚太';
            }
            entry._rankScore = scoreTrackOriginality(entry, q);
          });
          ranked = Array.from(mergedMap.values()).sort(function (a, b) {
            return (b._rankScore || 0) - (a._rankScore || 0);
          }).slice(0, targetLimit);
          if (ranked.length > 0 || Object.keys(channelPools).length > 0) {
            sourceCache.search.set(cacheKey, {
              ts: Date.now(),
              tracks: ranked,
              pools: channelPools
            });
            hydrateMissingCovers(ranked);
            Object.keys(channelPools).forEach(function (k) {
              if (Array.isArray(channelPools[k]) && channelPools[k].length) hydrateMissingCovers(channelPools[k].slice(0, 12));
            });
          }
          if (options && options.capturePools) {
            state.searchChannelPools = channelPools;
          }
          return _context100.a(2, ranked.map(function (t) {
            return Object.assign({}, t);
          }));
      }
    }, _callee99);
  }));
  return _fetchMultiSourceTracks.apply(this, arguments);
}
/* 实时获取 Apple Music 官方地区 Top 25 实时榜（全球 US / 华语 CN / 日本 JP / 韩国 KR，带真实更新时间！） */
function fetchAppleMusicLiveChart(_x94, _x95) {
  return _fetchAppleMusicLiveChart.apply(this, arguments);
}
function _fetchAppleMusicLiveChart() {
  _fetchAppleMusicLiveChart = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee100(regionCode, label) {
    var url, r, feed, items, tracks;
    return _regenerator().w(function (_context101) {
      while (1) switch (_context101.n) {
        case 0:
          url = 'https://rss.applemarketingtools.com/api/v2/' + encodeURIComponent(regionCode) + '/music/most-played/25/songs.json';
          _context101.n = 1;
          return smartFetchJson(url, 7000);
        case 1:
          r = _context101.v;
          feed = r.ok && r.data ? r.data.feed : null;
          items = feed && Array.isArray(feed.results) ? feed.results : [];
          if (items.length) {
            _context101.n = 2;
            break;
          }
          return _context101.a(2, {
            tracks: [],
            updatedAt: ''
          });
        case 2:
          tracks = items.map(function (it) {
            return {
              id: 'amchart-' + regionCode + '-' + it.id,
              title: String(it.name || '').trim(),
              artist: String(it.artistName || 'Artist').trim(),
              album: '',
              cover: normalizeHttpCover(String(it.artworkUrl100 || '').replace(/\d+x\d+bb/, '600x600bb')) || buildFallbackCoverForProvider('joox', it.name),
              tint: '#fa233b',
              source: label || 'Apple Music 实时榜',
              recReason: '实时热榜',
              provider: 'netease',
              providerTrackId: '',
              audioUrl: '',
              searchQuery: String(it.name || '') + ' ' + String(it.artistName || '').split(/[&,/]/)[0],
              duration: 210,
              originDuration: 210,
              isPreview: false,
              genre: regionCode === 'cn' ? 'chinese' : regionCode === 'jp' ? 'jpop' : regionCode === 'kr' ? 'kpop' : 'ukus',
              liked: false,
              lyrics: []
            };
          });
          return _context101.a(2, {
            tracks: tracks,
            updatedAt: feed.updated || ''
          });
      }
    }, _callee100);
  }));
  return _fetchAppleMusicLiveChart.apply(this, arguments);
}
/* 实时获取 Deezer 官方全球热歌榜（api.deezer.com/chart/0/tracks，真正全球实时！） */
function fetchDeezerLiveChart(_x96) {
  return _fetchDeezerLiveChart.apply(this, arguments);
}
function _fetchDeezerLiveChart() {
  _fetchDeezerLiveChart = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee101(limit) {
    var r, items;
    return _regenerator().w(function (_context102) {
      while (1) switch (_context102.n) {
        case 0:
          _context102.n = 1;
          return smartFetchJson('https://api.deezer.com/chart/0/tracks?limit=' + (limit || 25), 6500);
        case 1:
          r = _context102.v;
          items = r.ok && r.data && Array.isArray(r.data.data) ? r.data.data : [];
          return _context102.a(2, items.map(function (d) {
            return {
              id: 'dzchart-' + d.id,
              title: d.title_short || d.title,
              artist: d.artist && d.artist.name || 'Global Artist',
              album: d.album && d.album.title || '',
              cover: normalizeHttpCover(d.album && (d.album.cover_xl || d.album.cover_big || d.album.cover_medium) || '') || buildFallbackCoverForProvider('joox', d.title),
              tint: '#7c3aed',
              source: 'Deezer 全球实时榜',
              recReason: '全球实时热歌',
              provider: 'deezer',
              providerTrackId: String(d.id),
              audioUrl: '',
              searchQuery: (d.title_short || d.title) + ' ' + (d.artist && d.artist.name || ''),
              duration: Number(d.duration || 210),
              originDuration: Number(d.duration || 210),
              isPreview: false,
              genre: 'ukus',
              liked: false,
              lyrics: []
            };
          }));
      }
    }, _callee101);
  }));
  return _fetchDeezerLiveChart.apply(this, arguments);
}
function formatLiveChartTimestamp(rawDateStr) {
  var d = rawDateStr ? new Date(rawDateStr) : new Date();
  if (isNaN(d.getTime())) return '刚刚同步';
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  var dd = String(d.getDate()).padStart(2, '0');
  var hh = String(d.getHours()).padStart(2, '0');
  var mi = String(d.getMinutes()).padStart(2, '0');
  return mm + '/' + dd + ' ' + hh + ':' + mi;
}
var liveChartPageCache = {};
function loadQuickChart(_x97) {
  return _loadQuickChart.apply(this, arguments);
}
function _loadQuickChart() {
  _loadQuickChart = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee102(type) {
    var chartConfig, cfg, chartId, cached, sw, si, initCover, detail, _yield$Promise$all3, appleRes, deezerTracks, neOfficial, merged, seen, pushUnique, sourcesUsed, extra, finalTracks, stamp, srcText, liveDesc, firstReal, liveCover, thumbImg;
    return _regenerator().w(function (_context103) {
      while (1) switch (_context103.n) {
        case 0:
          chartConfig = {
            global: {
              appleRegion: 'us',
              useDeezerGlobal: true,
              neteaseId: '2809513713',
              queries: ['Taylor Swift', 'Bruno Mars', 'The Weeknd', 'Billie Eilish'],
              region: 'global',
              label: '全球热歌榜',
              badge: 'GLOBAL TOP 50',
              tint: '#e11d48',
              secondary: '#2c0a18',
              thumbId: 'globalChartThumbImg',
              fallbackCover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/49/3d/ab/493dab54-f920-9043-6181-80993b8116c9/19UMGIM53909.rgb.jpg/600x600bb.jpg'
            },
            chinese: {
              appleRegion: 'cn',
              neteaseId: '3778678',
              queries: ['周杰伦', '陈奕迅', '邓紫棋', '林俊杰'],
              region: 'chinese',
              label: '全华语热榜',
              badge: 'MANDOPOP',
              tint: '#4f46e5',
              secondary: '#141534',
              thumbId: 'chineseChartThumbImg',
              fallbackCover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/56/60/a8/5660a842-a60f-f4b1-f3ce-b347b9e97e75/dj.vlstgdwl.jpg/600x600bb.jpg'
            },
            jpop: {
              appleRegion: 'jp',
              neteaseId: '5059644681',
              queries: ['YOASOBI', '米津玄師', '藤井風', 'Ado'],
              region: 'jpop',
              label: '日本 J-Pop 榜',
              badge: 'J-POP LIVE',
              tint: '#ec4899',
              secondary: '#2b0f22',
              fallbackCover: ''
            },
            ukus: {
              appleRegion: 'us',
              neteaseId: '2809513713',
              queries: ['Taylor Swift', 'Billie Eilish', 'The Weeknd', 'Linkin Park'],
              region: 'ukus',
              label: '欧美热歌榜',
              badge: 'US / UK LIVE',
              tint: '#2563eb',
              secondary: '#0f1c3d',
              fallbackCover: ''
            },
            kpop: {
              appleRegion: 'kr',
              neteaseId: '745956260',
              queries: ['G-DRAGON', 'JENNIE', 'ROSÉ', 'aespa'],
              region: 'kpop',
              label: '韩流 K-Pop 榜',
              badge: 'K-POP LIVE',
              tint: '#a855f7',
              secondary: '#221036',
              fallbackCover: ''
            },
            chill: {
              neteaseId: '19723756',
              queries: ['方大同', '陈粒', 'keshi', '毛不易'],
              region: 'chill',
              label: '深夜轻柔榜',
              badge: 'CHILL LIVE',
              tint: '#0ea5e9',
              secondary: '#0b2236',
              fallbackCover: ''
            }
          };
          cfg = chartConfig[type] || chartConfig.global;
          chartId = 'livechart-' + (type || 'global');
          cached = liveChartPageCache[chartId]; // 点击榜单卡片直接推入独立榜单详情页（绝不覆盖首页「为你推荐」歌单！）
          plDetailSearchKeyword = '';
          sw = document.getElementById('plDetailSearchWrap');
          si = document.getElementById('plDetailSearchInput');
          if (sw) sw.classList.add('hidden');
          if (si) si.value = '';
          initCover = cached && cached.cover || cfg.fallbackCover || makeSvgCover(cfg.tint, cfg.secondary, '#ffffff', cfg.label.slice(0, 2));
          detail = {
            id: chartId,
            title: cfg.label,
            desc: cached && cached.desc || '正在同步最新官方实时榜单...',
            badge: cfg.badge,
            cover: initCover,
            tint: cfg.tint,
            secondary: cfg.secondary,
            loading: !(cached && cached.tracks && cached.tracks.length),
            tracks: cached && cached.tracks ? cached.tracks.slice() : []
          };
          state.activePlaylistDetail = detail;
          document.documentElement.style.setProperty('--pl-tint', detail.tint);
          document.documentElement.style.setProperty('--pl-secondary', detail.secondary);
          document.getElementById('plDetailTopTitle').textContent = detail.title;
          document.getElementById('plDetailCover').src = detail.cover;
          document.getElementById('plDetailBadge').textContent = detail.badge;
          document.getElementById('plDetailTitle').textContent = detail.title;
          document.getElementById('plDetailDesc').textContent = detail.desc;
          refreshActivePlaylistDetailRows();
          document.getElementById('playlistDetailPage').classList.add('open');
          syncFloatingGearVisibility();
          syncSearchStageMode();
          if (!(typeof navigator !== 'undefined' && navigator.onLine === false)) {
            _context103.n = 1;
            break;
          }
          if (state.activePlaylistDetail && state.activePlaylistDetail.id === chartId) {
            state.activePlaylistDetail.loading = false;
            state.activePlaylistDetail.desc = '当前离线 · 展示上次缓存榜单';
            document.getElementById('plDetailDesc').textContent = state.activePlaylistDetail.desc;
            refreshActivePlaylistDetailRows();
          }
          return _context103.a(2);
        case 1:
          _context103.n = 2;
          return Promise.all([cfg.appleRegion ? fetchAppleMusicLiveChart(cfg.appleRegion, cfg.label).catch(function () {
            return {
              tracks: [],
              updatedAt: ''
            };
          }) : Promise.resolve({
            tracks: [],
            updatedAt: ''
          }), cfg.useDeezerGlobal ? fetchDeezerLiveChart(25).catch(function () {
            return [];
          }) : Promise.resolve([]), cfg.neteaseId ? fetchNeteasePlaylistById(cfg.neteaseId, '', 30).catch(function () {
            return null;
          }) : Promise.resolve(null)]);
        case 2:
          _yield$Promise$all3 = _context103.v;
          appleRes = _yield$Promise$all3[0];
          deezerTracks = _yield$Promise$all3[1];
          neOfficial = _yield$Promise$all3[2];
          merged = [];
          seen = new Set();
          pushUnique = function pushUnique(arr) {
            (arr || []).forEach(function (t) {
              if (!t || !t.title) return;
              var k = normalizeMusicText(t.title + '|' + (t.artist || '').split(/[\/,&、]/)[0]);
              if (!seen.has(k)) {
                seen.add(k);
                merged.push(t);
              }
            });
          };
          sourcesUsed = [];
          if (appleRes.tracks && appleRes.tracks.length) {
            pushUnique(appleRes.tracks);
            sourcesUsed.push('Apple Music');
          }
          if (deezerTracks.length) {
            pushUnique(deezerTracks);
            sourcesUsed.push('Deezer');
          }
          if (neOfficial && neOfficial.tracks && neOfficial.tracks.length) {
            pushUnique(neOfficial.tracks);
            sourcesUsed.push('网易云');
          }
          if (!(merged.length < 16)) {
            _context103.n = 4;
            break;
          }
          _context103.n = 3;
          return fetchMultiArtistCollection(cfg.queries, 20, cfg.label, cfg.region);
        case 3:
          extra = _context103.v;
          pushUnique(extra);
        case 4:
          if (merged.length) {
            finalTracks = merged.slice(0, 50);
            stamp = formatLiveChartTimestamp(appleRes.updatedAt || '');
            srcText = sourcesUsed.length ? sourcesUsed.join(' + ') : '在线多源';
            liveDesc = '实时更新 · ' + stamp + ' · ' + srcText;
            firstReal = finalTracks.find(function (t) {
              return t && t.cover && !isPlaceholderCover(t.cover);
            });
            liveCover = firstReal && firstReal.cover || initCover;
            liveChartPageCache[chartId] = {
              tracks: finalTracks,
              desc: liveDesc,
              cover: liveCover,
              updatedAt: Date.now()
            };
            if (cfg.thumbId && liveCover) {
              thumbImg = document.getElementById(cfg.thumbId);
              if (thumbImg) thumbImg.src = liveCover;
            }
            if (state.activePlaylistDetail && state.activePlaylistDetail.id === chartId) {
              state.activePlaylistDetail.loading = false;
              state.activePlaylistDetail.tracks = finalTracks;
              state.activePlaylistDetail.desc = liveDesc;
              state.activePlaylistDetail.cover = liveCover;
              syncLikedFlagsAcrossLists();
              document.getElementById('plDetailCover').src = liveCover;
              document.getElementById('plDetailDesc').textContent = liveDesc;
              if (liveCover && !liveCover.startsWith('data:image/svg')) {
                extractPlaylistCoverTint(liveCover, cfg.tint);
              }
              refreshActivePlaylistDetailRows();
            }
          } else if (state.activePlaylistDetail && state.activePlaylistDetail.id === chartId) {
            state.activePlaylistDetail.loading = false;
            state.activePlaylistDetail.desc = '网络波动，暂未获取到实时榜单';
            document.getElementById('plDetailDesc').textContent = state.activePlaylistDetail.desc;
            refreshActivePlaylistDetailRows();
          }
        case 5:
          return _context103.a(2);
      }
    }, _callee102);
  }));
  return _loadQuickChart.apply(this, arguments);
}
function handleSearchSubmit(_x98) {
  return _handleSearchSubmit.apply(this, arguments);
}
function _handleSearchSubmit() {
  _handleSearchSubmit = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee103(e) {
    var input, q;
    return _regenerator().w(function (_context104) {
      while (1) switch (_context104.n) {
        case 0:
          if (e) e.preventDefault();
          input = document.getElementById('globalSearchInput');
          q = (input ? input.value : '').trim();
          if (q) {
            _context104.n = 1;
            break;
          }
          return _context104.a(2);
        case 1:
          quickSearch(q);
        case 2:
          return _context104.a(2);
      }
    }, _callee103);
  }));
  return _handleSearchSubmit.apply(this, arguments);
}
function quickSearch(_x99) {
  return _quickSearch.apply(this, arguments);
}
function _quickSearch() {
  _quickSearch = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee104(keyword) {
    var kwClean, input, searchBox, results, kw, extra;
    return _regenerator().w(function (_context105) {
      while (1) switch (_context105.n) {
        case 0:
          kwClean = String(keyword || '').trim();
          if (kwClean) {
            _context105.n = 1;
            break;
          }
          return _context105.a(2);
        case 1:
          input = document.getElementById('globalSearchInput');
          if (input) input.value = kwClean;
          addSearchHistory(kwClean);
          handleSearchInputTyping();
          searchBox = document.getElementById('searchResultList');
          if (searchBox) {
            searchBox.innerHTML = '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">正在优先检索原唱完整版...</div>';
          }
          state.lastSearchQuery = kwClean;
          state.searchChannelPools = {};
          _context105.n = 2;
          return fetchMultiSourceTracks(kwClean, 30, '', 'all', {
            capturePools: true
          });
        case 2:
          results = _context105.v;
          if (!results.length) {
            kw = kwClean.toLowerCase();
            results = [].concat(state.localTracks, DEFAULT_TRACKS).filter(function (t) {
              return (t.title || '').toLowerCase().includes(kw) || (t.artist || '').toLowerCase().includes(kw) || (t.album || '').toLowerCase().includes(kw);
            });
          }
          state.searchResults = results;
          if (!(state.selectedPluginFilter !== 'ALL' && (!state.searchChannelPools[state.selectedPluginFilter] || !state.searchChannelPools[state.selectedPluginFilter].length))) {
            _context105.n = 4;
            break;
          }
          _context105.n = 3;
          return runSingleChannelSearch(state.selectedPluginFilter, kwClean);
        case 3:
          extra = _context105.v;
          if (extra && extra.length) state.searchChannelPools[state.selectedPluginFilter] = extra;
        case 4:
          renderAllLists();
        case 5:
          return _context105.a(2);
      }
    }, _callee104);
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
   13. vivo 系统原生原子岛向导（Shizuku 自动检测 + 一键直达无线调试 + 用完关闭）、方案 B 独立阅读页
   ========================================================================= */
function openOriginIslandGuideDrawer() {
  closeAllDrawers();
  openBackdrop();
  var drawer = document.getElementById('originIslandGuideDrawer');
  if (drawer) drawer.classList.add('open');
  refreshOriginOsNativeIslandStatus();
}
function launchDevSettingsFromGuide() {
  return _launchDevSettingsFromGuide.apply(this, arguments);
}
function _launchDevSettingsFromGuide() {
  _launchDevSettingsFromGuide = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee105() {
    var ok;
    return _regenerator().w(function (_context106) {
      while (1) switch (_context106.n) {
        case 0:
          nativeBridge.haptic('click');
          if (nativeBridge.isNativeAndroid()) {
            _context106.n = 1;
            break;
          }
          showMiniNotice('请在安卓手机上打开开发者选项');
          return _context106.a(2);
        case 1:
          _context106.n = 2;
          return nativeBridge.openDeveloperSettings('wireless');
        case 2:
          ok = _context106.v;
          showMiniNotice(ok ? '已跳转至开发者选项并尝试高亮「无线调试」' : '无法自动打开系统设置，请手动前往设置 → 系统管理 → 开发者选项');
        case 3:
          return _context106.a(2);
      }
    }, _callee105);
  }));
  return _launchDevSettingsFromGuide.apply(this, arguments);
}
function launchShizukuFromGuide() {
  return _launchShizukuFromGuide.apply(this, arguments);
}
function _launchShizukuFromGuide() {
  _launchShizukuFromGuide = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee106() {
    var launched;
    return _regenerator().w(function (_context107) {
      while (1) switch (_context107.n) {
        case 0:
          nativeBridge.haptic('click');
          if (nativeBridge.isNativeAndroid()) {
            _context107.n = 1;
            break;
          }
          showMiniNotice('请在安卓手机上安装 Shizuku v13.6+');
          return _context107.a(2);
        case 1:
          _context107.n = 2;
          return nativeBridge.openShizukuApp();
        case 2:
          launched = _context107.v;
          if (launched) {
            showMiniNotice('已打开 Shizuku，请在无线调试配对启动后返回 JoeFree');
          } else {
            showMiniNotice('未检测到 Shizuku，正在打开官方 Releases（请下 v13.6+）');
            nativeBridge.openExternalUrl('https://github.com/RikkaApps/Shizuku/releases/latest');
          }
        case 3:
          return _context107.a(2);
      }
    }, _callee106);
  }));
  return _launchShizukuFromGuide.apply(this, arguments);
}
function finishShizukuFromGuide() {
  return _finishShizukuFromGuide.apply(this, arguments);
}
function _finishShizukuFromGuide() {
  _finishShizukuFromGuide = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee107() {
    var info, res;
    return _regenerator().w(function (_context108) {
      while (1) switch (_context108.n) {
        case 0:
          nativeBridge.haptic('click');
          if (nativeBridge.isNativeAndroid()) {
            _context108.n = 1;
            break;
          }
          showMiniNotice('请在安卓手机上使用此功能');
          return _context108.a(2);
        case 1:
          _context108.n = 2;
          return nativeBridge.getOriginIslandStatus();
        case 2:
          info = _context108.v;
          if (!(!info || !info.shizukuRunning)) {
            _context108.n = 3;
            break;
          }
          showMiniNotice('Shizuku 未在运行，无法代关系统开关；请点①手动关闭无线调试');
          return _context108.a(2);
        case 3:
          showMiniNotice('正在通过 Shizuku 安全关闭调试开关...');
          _context108.n = 4;
          return nativeBridge.finishShizukuSession(true);
        case 4:
          res = _context108.v;
          if (res && res.ok) {
            showMiniNotice('已下发关闭无线调试 / USB 调试 / 开发者选项（Shizuku 将同步停止）');
            setTimeout(function () {
              refreshOriginOsNativeIslandStatus();
            }, 1100);
          } else {
            showMiniNotice(res && res.message || '自动关闭未完成，可点①手动关闭');
          }
        case 5:
          return _context108.a(2);
      }
    }, _callee107);
  }));
  return _finishShizukuFromGuide.apply(this, arguments);
}
function refreshOriginOsNativeIslandStatus() {
  return _refreshOriginOsNativeIslandStatus.apply(this, arguments);
}
function _refreshOriginOsNativeIslandStatus() {
  _refreshOriginOsNativeIslandStatus = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee108() {
    var statusEl, hintEl, chkInstalled, chkRunning, chkReg, chkDev, activateBtn, finishBtn, info, inst, run, reg, devOn, wifiOn, canAutoClose;
    return _regenerator().w(function (_context109) {
      while (1) switch (_context109.n) {
        case 0:
          statusEl = document.getElementById('originIslandNativeStatus');
          hintEl = document.getElementById('originIslandNativeHint');
          chkInstalled = document.getElementById('oiCheckInstalled');
          chkRunning = document.getElementById('oiCheckRunning');
          chkReg = document.getElementById('oiCheckRegistered');
          chkDev = document.getElementById('oiCheckDevStatus');
          activateBtn = document.getElementById('oiActivateMainBtn');
          finishBtn = document.getElementById('oiFinishCloseBtn');
          _context109.n = 1;
          return nativeBridge.getOriginIslandStatus();
        case 1:
          info = _context109.v;
          state.originIslandNativeEnabled = !!(info && info.enabled);
          if (chkInstalled) {
            inst = !!(info && info.shizukuInstalled);
            chkInstalled.textContent = !nativeBridge.isNativeAndroid() ? '仅安卓端' : inst ? '已安装 ✓' : '未安装';
            chkInstalled.style.color = inst ? '#34d399' : '#fb7185';
          }
          if (chkRunning) {
            run = !!(info && info.shizukuRunning);
            chkRunning.textContent = !nativeBridge.isNativeAndroid() ? '仅安卓端' : run ? '运行中 ✓' : '未启动';
            chkRunning.style.color = run ? '#34d399' : '#f59e0b';
          }
          if (chkReg) {
            reg = !!(info && info.registered);
            chkReg.textContent = reg ? info.enabled ? '已注册并开启 ✓' : '已注册（已暂停）' : '未注册';
            chkReg.style.color = reg ? info.enabled ? '#34d399' : '#38bdf8' : 'var(--text-muted)';
          }
          if (chkDev) {
            if (!nativeBridge.isNativeAndroid()) {
              chkDev.textContent = '仅安卓端';
              chkDev.style.color = 'var(--text-muted)';
            } else {
              devOn = !!(info && info.developerOptionsOn);
              wifiOn = !!(info && info.wirelessDebuggingOn);
              if (devOn && wifiOn) {
                chkDev.textContent = '开发者/无线调试 均开启';
                chkDev.style.color = '#f59e0b';
              } else if (devOn) {
                chkDev.textContent = '开发者开 · 无线调试关';
                chkDev.style.color = '#38bdf8';
              } else {
                chkDev.textContent = '已全部关闭 ✓';
                chkDev.style.color = '#34d399';
              }
            }
          }
          if (activateBtn) {
            if (info && info.enabled) {
              activateBtn.textContent = '③ 关闭 vivo 系统原生原子岛';
            } else if (info && info.registered) {
              activateBtn.textContent = '③ 立即开启 vivo 系统原生原子岛';
            } else {
              activateBtn.textContent = '③ 一键激活 vivo 系统原生原子岛';
            }
          }
          if (finishBtn) {
            canAutoClose = !!(info && info.shizukuRunning && (info.developerOptionsOn || info.wirelessDebuggingOn));
            finishBtn.style.opacity = canAutoClose ? '1' : '0.58';
          }
          if (statusEl) {
            _context109.n = 2;
            break;
          }
          return _context109.a(2);
        case 2:
          if (nativeBridge.isNativeAndroid()) {
            _context109.n = 3;
            break;
          }
          statusEl.textContent = '仅安卓';
          return _context109.a(2);
        case 3:
          if (!(!info || !info.supported)) {
            _context109.n = 4;
            break;
          }
          statusEl.textContent = '非 vivo 15+';
          if (hintEl) hintEl.textContent = '当前机型非 vivo / iQOO Android 15/16，已使用系统通知栏居中进度卡片';
          return _context109.a(2);
        case 4:
          if (info.enabled) {
            statusEl.textContent = '已激活 ✓';
            statusEl.style.color = '#34d399';
            if (hintEl) hintEl.textContent = '已接入 vivo 系统原生原子岛 (SuperX)，切后台播放自动上系统岛并显示实时歌词';
          } else if (info.registered) {
            statusEl.textContent = '已注册·点开';
            statusEl.style.color = '#38bdf8';
            if (hintEl) hintEl.textContent = '白名单已永久注册，点击即可重新开启系统原生原子岛（无需再开 Shizuku）';
          } else if (info.shizukuRunning) {
            statusEl.textContent = '一键注册';
            statusEl.style.color = '#fa233b';
            if (hintEl) hintEl.textContent = '检测到 Shizuku 正在运行！点击打开向导即可一次性注册 vivo 系统原生原子岛';
          } else {
            statusEl.textContent = '去配置';
            statusEl.style.color = '#fb7185';
            if (hintEl) hintEl.textContent = '真正进入 OriginOS 6 系统原子岛（含实时歌词），点此查看自动检测状态与一键直达向导';
          }
        case 5:
          return _context109.a(2);
      }
    }, _callee108);
  }));
  return _refreshOriginOsNativeIslandStatus.apply(this, arguments);
}
function handleOriginOsNativeIslandToggle() {
  return _handleOriginOsNativeIslandToggle.apply(this, arguments);
}
function _handleOriginOsNativeIslandToggle() {
  _handleOriginOsNativeIslandToggle = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee109() {
    var nextEnable, res;
    return _regenerator().w(function (_context110) {
      while (1) switch (_context110.n) {
        case 0:
          nativeBridge.haptic('click');
          if (nativeBridge.isNativeAndroid()) {
            _context110.n = 1;
            break;
          }
          showMiniNotice('请在 vivo / iQOO 安卓手机上激活系统原生原子岛');
          return _context110.a(2);
        case 1:
          nextEnable = !state.originIslandNativeEnabled;
          showMiniNotice(nextEnable ? '正在连接 vivo OriginOS 系统原子岛接口...' : '正在关闭系统原生原子岛...');
          _context110.n = 2;
          return nativeBridge.toggleOriginOsNativeIsland(nextEnable);
        case 2:
          res = _context110.v;
          _context110.n = 3;
          return refreshOriginOsNativeIslandStatus();
        case 3:
          if (res && res.message) {
            showMiniNotice(res.message);
          }
        case 4:
          return _context110.a(2);
      }
    }, _callee109);
  }));
  return _handleOriginOsNativeIslandToggle.apply(this, arguments);
}
function refreshNotificationStyleUI() {
  return _refreshNotificationStyleUI.apply(this, arguments);
}
function _refreshNotificationStyleUI() {
  _refreshNotificationStyleUI = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee110() {
    var el, res, style;
    return _regenerator().w(function (_context111) {
      while (1) switch (_context111.n) {
        case 0:
          el = document.getElementById('notifStyleSummary');
          _context111.n = 1;
          return nativeBridge.getNotificationStyle();
        case 1:
          res = _context111.v;
          style = res && res.style || state.notifStyle || 'auto';
          state.notifStyle = style;
          if (el) {
            _context111.n = 2;
            break;
          }
          return _context111.a(2);
        case 2:
          if (style === 'custom_centered') el.textContent = '居中进度卡';else if (style === 'system_media') el.textContent = '系统原生';else el.textContent = res && res.isVivo ? '自动(居中进度卡)' : '自动适配';
        case 3:
          return _context111.a(2);
      }
    }, _callee110);
  }));
  return _refreshNotificationStyleUI.apply(this, arguments);
}
function cycleNotificationStyle() {
  return _cycleNotificationStyle.apply(this, arguments);
}
function _cycleNotificationStyle() {
  _cycleNotificationStyle = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee111() {
    var order, idx, next, label;
    return _regenerator().w(function (_context112) {
      while (1) switch (_context112.n) {
        case 0:
          nativeBridge.haptic('tick');
          order = ['auto', 'custom_centered', 'system_media'];
          idx = order.indexOf(state.notifStyle || 'auto');
          next = order[(idx + 1) % order.length];
          state.notifStyle = next;
          _context112.n = 1;
          return nativeBridge.setNotificationStyle(next);
        case 1:
          _context112.n = 2;
          return refreshNotificationStyleUI();
        case 2:
          label = next === 'custom_centered' ? '居中进度卡片（按钮居中 + 实时进度条）' : next === 'system_media' ? '系统原生 MediaStyle' : '自动按机型适配';
          showMiniNotice('通知栏样式已切换为：' + label);
        case 3:
          return _context112.a(2);
      }
    }, _callee111);
  }));
  return _cycleNotificationStyle.apply(this, arguments);
}
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') {
    refreshOriginOsNativeIslandStatus();
  }
});
window.addEventListener('focus', function () {
  refreshOriginOsNativeIslandStatus();
});

/* 方案 B：独立全屏二级阅读页（「开发者的话」原文一字不差保留 + 「隐私条款」） */
function openSubReaderPage(type) {
  var titleEl = document.getElementById('subReaderTitle');
  var subEl = document.getElementById('subReaderSubtitle');
  var rightSlot = document.getElementById('subReaderRightSlot');
  var contentEl = document.getElementById('subReaderContent');
  var pageEl = document.getElementById('subReaderPage');
  if (!titleEl || !contentEl || !pageEl) return;
  footprintState.open = false;
  if (subEl) {
    subEl.textContent = '';
    subEl.classList.add('hidden');
  }
  if (rightSlot) rightSlot.innerHTML = '';
  if (type === 'devnotes') {
    titleEl.textContent = '开发者的话';
    contentEl.innerHTML = '<div class="rounded-3xl coda-card p-5 space-y-4">' + '<div class="flex items-center gap-3">' + '<div class="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-md">' + '<svg width="28" height="28" viewBox="0 0 100 100" fill="none">' + '<path d="M52 25.5 L63 18 L63 59.5 C63 76.8, 49.2 85, 36.8 82 C24.8 79, 20.8 66.8, 24.8 55.8 C25.6 53.8, 26.8 55.8, 27.4 58 C30 68, 37 73, 44 72 C50 71, 52 64.8, 52 57 Z" fill="#0a58ed"></path>' + '<path d="M38.5 55 L38.5 27.6 L63 18 L63 28.4 L42.6 36.2 L42.6 55 Z" fill="#009dff"></path>' + '<ellipse cx="34.4" cy="56.5" rx="8.3" ry="6.6" transform="rotate(-24 34.4 56.5)" fill="#1326b5"></ellipse>' + '</svg>' + '</div>' + '<div>' + '<div class="text-[15px] font-bold">JoeFree · V1.0.13</div>' + '<div class="text-[11px]" style="color: var(--text-muted);">Coda × MusicFree 整合 · 致敬开源社区</div>' + '</div>' + '</div>' + '<p class="text-[15px] leading-8 font-medium" style="color: var(--text-main);">' + '首先感谢coda和MusicFree开发者给的开源项目，这个项目是基于这两位开发者项目整合到一起的一款安卓软件。' + '</p>' + '<p class="text-[14px] leading-7" style="color: var(--text-sub);">' + '设计这款软件主页是开发者本人的平时操作和使用习惯。参考设计有Apple Music的方案。' + '</p>' + '<p class="text-[13px] leading-7" style="color: var(--text-sub);">' + 'JoeFree 是一款完全免费、无广告、本地优先的开源整合学习播放器，不自建私服、不追踪个人隐私。下面完整列出本项目使用或参考的开源项目、组件与公开接口，在此向所有开源作者与维护者致以诚挚感谢。' + '</p>' + '</div>' + '<div class="rounded-3xl coda-card p-5 space-y-3">' + '<div class="text-[13px] font-bold" style="color: var(--text-main);">核心开源项目与致谢</div>' + '<div class="space-y-2.5 text-[12.5px] leading-relaxed" style="color: var(--text-sub);">' + '<div><strong style="color: var(--text-main);">• Coda</strong>：感谢 Coda 开发者，黑胶唱片胶囊、沉浸歌词与极简播放交互的核心灵感来源。</div>' + '<div><strong style="color: var(--text-main);">• MusicFree</strong>（maotoumao / 猫头猫）：感谢 MusicFree 开发者，插件化多源架构与自定义音源沙箱协议的核心来源。</div>' + '<div><strong style="color: var(--text-main);">• LX Music / 洛雪音乐</strong>（lyswhut）：参考兼容其自定义音源脚本协议（<code>globalThis.lx</code>），方便用户灵活扩展多源。</div>' + '<div><strong style="color: var(--text-main);">• KuGouMusicApi</strong>（MakcRe）：参考其公开接口分析，实现酷狗概念版官方扫码登录与外部歌单解析。</div>' + '<div><strong style="color: var(--text-main);">• Shizuku</strong>（RikkaApps）：用于 vivo OriginOS 6 原生原子岛（SuperX）白名单授权桥接与安全会话管理。</div>' + '</div>' + '</div>' + '<div class="rounded-3xl coda-card p-5 space-y-3">' + '<div class="text-[13px] font-bold" style="color: var(--text-main);">底层框架、依赖库与界面参考</div>' + '<div class="space-y-2.5 text-[12.5px] leading-relaxed" style="color: var(--text-sub);">' + '<div><strong style="color: var(--text-main);">• AndroidX Media3</strong>（ExoPlayer / MediaSessionService）：原生硬件音频解码、后台保活续播、锁屏媒体卡片、双甲板 AutoMix 智能过渡与 FFT 实时频谱管线。</div>' + '<div><strong style="color: var(--text-main);">• Capacitor</strong>（Ionic Team）：跨端 WebView 与 Android 原生插件通信框架（高刷屏率适配、文件 SAF、线性马达触感、应用内覆盖更新）。</div>' + '<div><strong style="color: var(--text-main);">• qrcode-generator</strong>（Kazuhiko Arase）：标准 ISO/IEC 18004 二维码本地渲染引擎，用于官方扫码登录。</div>' + '<div><strong style="color: var(--text-main);">• Tailwind CSS / Babel / Guava</strong>：离线样式构建、Android 10+ 兼容转译与基础工具库。</div>' + '<div><strong style="color: var(--text-main);">• 交互设计参考</strong>：参考 <strong>Apple Music</strong>（液态玻璃导航、播放页骨架与动态切换）及 <strong>网易云音乐</strong>（极简定时关闭与听歌足迹可视化灵感）。</div>' + '</div>' + '</div>' + '<div class="rounded-3xl coda-card p-5 space-y-2.5">' + '<div class="text-[13px] font-bold" style="color: var(--text-main);">公开数据源与社区接口致谢</div>' + '<div class="flex flex-wrap gap-2">' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">GD音乐台 (music.gdstudio.xyz)</span>' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">Vkeys 公开接口</span>' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">LRCLIB 同步歌词</span>' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">Audius 开放独立音乐</span>' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">Deezer / Apple 公开榜单</span>' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">B站 / 网易云 / QQ 公开接口</span>' + '</div>' + '<p class="text-[11.5px] leading-relaxed pt-1" style="color: var(--text-muted);">如您在使用中发现问题、希望补充致谢名单或有任何版权反馈，欢迎通过「设置 → 问题反馈」前往 GitHub 联系。</p>' + '</div>';
  } else {
    titleEl.textContent = '隐私条款';
    contentEl.innerHTML = '<div class="rounded-3xl coda-card p-5 space-y-4">' + '<div class="flex items-center justify-between pb-1" style="border-bottom: 0.5px solid var(--divider);">' + '<span class="text-[12px] font-semibold" style="color: var(--text-sub);">JoeFree 隐私政策与本地数据声明</span>' + '<span class="text-[11px] px-2 py-0.5 rounded-full coda-card" style="color: var(--text-muted);">V1.0.13 · 2026-12-22</span>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">1. 本地优先、免费无广告与零追踪承诺</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">JoeFree 遵循本地优先与开源透明原则，完全免费且不含广告追踪 SDK。您的听歌偏好模型、红心收藏、最近播放、自建与导入歌单、定时关闭偏好、自定义壁纸与本地音频均<strong>仅存储于您的手机本地</strong>，不向任何开发者私服上传个人画像或设备唯一标识。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">2. 实时听歌足迹与本地推荐算法（V1.0.20 更新）</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">① <strong>真实听歌足迹</strong>：自 2026 年 12 月 19 日起，本机按真实播放秒数与播放记录实时生成「周 / 月 / 年」听歌足迹与时长统计（零虚构历史回填、零云端上传）。<br/>② <strong>JoeRec V3 混合推荐</strong>：您的短期 30 分钟收听会话意图、7 日频率疲劳度冷却、完播率、跳过记录、红心偏好与「不感兴趣」负反馈均 100% 存储在本地，仅使用公开单曲 ID 或歌手名向公开相似曲目接口请求推荐列表。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">3. 账号授权、扫码通道与本地凭证保护</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">六大音乐平台（酷狗概念版、网易云音乐、QQ音乐、酷狗音乐、汽水音乐、Spotify）的官方扫码登录（采用官方公开 PC/Web 扫码协议）与 Cookie 凭证均<strong>仅保存在您的当前设备本地存储空间</strong>，绝不经过或上传任何第三方开发者服务器。您可随时在「我的」中点击对应平台一键退出并彻底清空本地凭证。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">4. 歌词翻译、多协议插件中心与公开接口说明</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">① <strong>歌词翻译</strong>：优先获取网易云/QQ 官方同步译文；需要机器翻译时，仅发送纯歌词文本至有道或 Google 公共翻译接口，不附带任何账号或设备身份信息，结果缓存在本地。<br/>② <strong>多协议外部插件</strong>：支持用户自主导入、启用、测搜与删除 <strong>MusicFree / LX Music（globalThis.lx）/ 标准 JSON REST</strong> 音源插件，插件代码与配置仅存本机。请仅安装您信任的来源插件。<br/>③ <strong>直连公开音频流</strong>：内置多源与 B 站纯音频 DASH 通道仅发起只读公开播放与检索请求，不会写入或修改您的第三方账号数据。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">5. 安卓系统权限、零麦克风频谱、高刷适配与原子岛边界</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">① <strong>零全盘扫描（SAF）</strong>：导入本地音频、选取自定义壁纸或歌单封面均采用 Android 10+ SAF 系统文件选择器，仅读取您亲手点选的单个文件。<br/>② <strong>实时律动频谱（零麦克风）</strong>：歌词沉浸频谱在安卓端直接读取 ExoPlayer 解码管线内存 PCM（桌面预览经 Web Audio），仅在瞬时内存中做 FFT 运算，<strong>绝不调用麦克风、绝不录音、绝不上传任何音频波形</strong>。<br/>③ <strong>刷新率与震动反馈</strong>：帧率设置仅调用系统 <code>Display.Mode</code> 调整本应用窗口目标刷新率，震动权限仅用于按钮微触感。<br/>④ <strong>Shizuku 与 vivo OriginOS 6 原生原子岛</strong>：已彻底移除全局悬浮窗（<code>SYSTEM_ALERT_WINDOW</code>）权限；Shizuku 通道仅用于向系统注册本地媒体胶囊与实时歌词，绝不读取通讯录、短信、剪贴板或其他应用隐私，配置完成后可随时关闭开发者选项与无线调试。<br/>⑤ <strong>通知与后台续播</strong>：仅用于媒体播放保活、居中进度卡片、AutoMix 预加载与耳机线控。本应用绝不申请通讯录、定位、相机、麦克风、短信等无关权限。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">6. 本地双写备份、数据清除权与更新安全</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">您的红心收藏、自创歌单（含封面与排版排序）、导入歌单、实时听歌足迹、最后播放记录与设置参数均采用本地双写容灾保护，固定签名覆盖升级不丢失；卸载应用或清除应用数据即可 100% 彻底抹除全部记录，零云端留痕。使用「云端更新」或「本地安装包更新」时均交由安卓系统原生安装器校验安装，绝不静默安装。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">7. 开源技术整合与版权免责声明（V1.0.13 更新）</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">JoeFree 为非商业开源学习整合客户端，完整开源致谢清单请见「设置 → 开发者的话」，包含 <strong>Coda</strong>、<strong>MusicFree</strong>、<strong>LX Music</strong>、<strong>KuGouMusicApi</strong>、<strong>Shizuku</strong>、<strong>Capacitor</strong>、<strong>AndroidX Media3</strong>、<strong>qrcode-generator</strong>、<strong>Tailwind CSS / Babel</strong> 及 GD音乐台 / Vkeys / LRCLIB / Audius / Deezer 等公开接口。本软件不自建曲库、不存储或分发受版权保护的音频内容，如有侵权、隐私或改进建议请通过「设置 → 问题反馈」前往 GitHub 联系。</p>' + '</div>' + '</div>';
  }
  state.subReaderOpen = true;
  pageEl.classList.add('open');
  syncFloatingGearVisibility();
}
function closeSubReaderPage() {
  state.subReaderOpen = false;
  footprintState.open = false;
  var pageEl = document.getElementById('subReaderPage');
  if (pageEl) pageEl.classList.remove('open');
  syncFloatingGearVisibility();
}

/* =========================================================================
   六大平台标准 ISO/IEC 18004 二维码（Reed-Solomon H 级容错）
   + 网易云官方真扫码实时轮询 + QQ 官方二维码 + 原生官方网页登录自动提取 Cookie
   ========================================================================= */
var PLATFORM_AUTH_URLS = {
  netease: {
    url: 'https://music.163.com/#/login',
    domain: 'https://music.163.com',
    pkg: 'com.netease.cloudmusic',
    deepLink: 'orpheus://'
  },
  kugou_concept: {
    url: 'https://m.kugou.com/',
    domain: 'https://m.kugou.com',
    pkg: 'com.kugou.android.lite',
    fallbackPkg: 'com.kugou.viper',
    deepLink: 'kugou://'
  },
  qqmusic: {
    url: 'https://y.qq.com/m/index.html',
    domain: 'https://y.qq.com',
    pkg: 'com.tencent.qqmusic',
    fallbackPkg: 'com.tencent.mobileqq',
    deepLink: 'qqmusic://'
  },
  kugou: {
    url: 'https://m.kugou.com/',
    domain: 'https://m.kugou.com',
    pkg: 'com.kugou.android',
    fallbackPkg: 'com.kugou.android.lite',
    deepLink: 'kugou://'
  },
  soda: {
    url: 'https://music.douyin.com/',
    domain: 'https://music.douyin.com',
    pkg: 'com.luna.music',
    deepLink: 'luna://'
  },
  spotify: {
    url: 'https://accounts.spotify.com/login',
    domain: 'https://open.spotify.com',
    pkg: 'com.spotify.music',
    deepLink: 'spotify://'
  }
};
var qrCountdownInterval = null;
var qrPollTimer = null;
var qrRemainSec = 120;
var qrSessionToken = 0;
var activeNeteaseQr = {
  unikey: '',
  cookie: '',
  nickname: '',
  token: 0
};
var activeKugouQr = {
  qrcode: '',
  appid: 3116,
  clientver: 11440,
  mid: '',
  isLite: true,
  accId: '',
  token: 0
};
var lastRenderedQrPayload = '';
var lastRenderedQrImageBase64 = '';

/* 纯 UTF-8 零依赖标准 MD5（兼容 Android 10 Chrome 74，用于酷狗概念版 / 酷狗官方接口协议签名） */
function joefreeMd5(str) {
  function add32(a, b) {
    return a + b & 0xFFFFFFFF;
  }
  function cmn(q, a, b, x, s, t) {
    a = add32(add32(a, q), add32(x, t));
    return add32(a << s | a >>> 32 - s, b);
  }
  function ff(a, b, c, d, x, s, t) {
    return cmn(b & c | ~b & d, a, b, x, s, t);
  }
  function gg(a, b, c, d, x, s, t) {
    return cmn(b & d | c & ~d, a, b, x, s, t);
  }
  function hh(a, b, c, d, x, s, t) {
    return cmn(b ^ c ^ d, a, b, x, s, t);
  }
  function ii(a, b, c, d, x, s, t) {
    return cmn(c ^ (b | ~d), a, b, x, s, t);
  }
  function md5cycle(x, k) {
    var a = x[0],
      b = x[1],
      c = x[2],
      d = x[3];
    a = ff(a, b, c, d, k[0], 7, -680876936);
    d = ff(d, a, b, c, k[1], 12, -389564586);
    c = ff(c, d, a, b, k[2], 17, 606105819);
    b = ff(b, c, d, a, k[3], 22, -1044525330);
    a = ff(a, b, c, d, k[4], 7, -176418897);
    d = ff(d, a, b, c, k[5], 12, 1200080426);
    c = ff(c, d, a, b, k[6], 17, -1473231341);
    b = ff(b, c, d, a, k[7], 22, -45705983);
    a = ff(a, b, c, d, k[8], 7, 1770035416);
    d = ff(d, a, b, c, k[9], 12, -1958414417);
    c = ff(c, d, a, b, k[10], 17, -42063);
    b = ff(b, c, d, a, k[11], 22, -1990404162);
    a = ff(a, b, c, d, k[12], 7, 1804603682);
    d = ff(d, a, b, c, k[13], 12, -40341101);
    c = ff(c, d, a, b, k[14], 17, -1502002290);
    b = ff(b, c, d, a, k[15], 22, 1236535329);
    a = gg(a, b, c, d, k[1], 5, -165796510);
    d = gg(d, a, b, c, k[6], 9, -1069501632);
    c = gg(c, d, a, b, k[11], 14, 643717713);
    b = gg(b, c, d, a, k[0], 20, -373897302);
    a = gg(a, b, c, d, k[5], 5, -701558691);
    d = gg(d, a, b, c, k[10], 9, 38016083);
    c = gg(c, d, a, b, k[15], 14, -660478335);
    b = gg(b, c, d, a, k[4], 20, -405537848);
    a = gg(a, b, c, d, k[9], 5, 568446438);
    d = gg(d, a, b, c, k[14], 9, -1019803690);
    c = gg(c, d, a, b, k[3], 14, -187363961);
    b = gg(b, c, d, a, k[8], 20, 1163531501);
    a = gg(a, b, c, d, k[13], 5, -1444681467);
    d = gg(d, a, b, c, k[2], 9, -51403784);
    c = gg(c, d, a, b, k[7], 14, 1735328473);
    b = gg(b, c, d, a, k[12], 20, -1926607734);
    a = hh(a, b, c, d, k[5], 4, -378558);
    d = hh(d, a, b, c, k[8], 11, -2022574463);
    c = hh(c, d, a, b, k[11], 16, 1839030562);
    b = hh(b, c, d, a, k[14], 23, -35309556);
    a = hh(a, b, c, d, k[1], 4, -1530992060);
    d = hh(d, a, b, c, k[4], 11, 1272893353);
    c = hh(c, d, a, b, k[7], 16, -155497632);
    b = hh(b, c, d, a, k[10], 23, -1094730640);
    a = hh(a, b, c, d, k[13], 4, 681279174);
    d = hh(d, a, b, c, k[0], 11, -358537222);
    c = hh(c, d, a, b, k[3], 16, -722521979);
    b = hh(b, c, d, a, k[6], 23, 76029189);
    a = hh(a, b, c, d, k[9], 4, -640364487);
    d = hh(d, a, b, c, k[12], 11, -421815835);
    c = hh(c, d, a, b, k[15], 16, 530742520);
    b = hh(b, c, d, a, k[2], 23, -995338651);
    a = ii(a, b, c, d, k[0], 6, -198630844);
    d = ii(d, a, b, c, k[7], 10, 1126891415);
    c = ii(c, d, a, b, k[14], 15, -1416354905);
    b = ii(b, c, d, a, k[5], 21, -57434055);
    a = ii(a, b, c, d, k[12], 6, 1700485571);
    d = ii(d, a, b, c, k[3], 10, -1894986606);
    c = ii(c, d, a, b, k[10], 15, -1051523);
    b = ii(b, c, d, a, k[1], 21, -2054922799);
    a = ii(a, b, c, d, k[8], 6, 1873313359);
    d = ii(d, a, b, c, k[15], 10, -30611744);
    c = ii(c, d, a, b, k[6], 15, -1560198380);
    b = ii(b, c, d, a, k[13], 21, 1309151649);
    a = ii(a, b, c, d, k[4], 6, -145523070);
    d = ii(d, a, b, c, k[11], 10, -1120210379);
    c = ii(c, d, a, b, k[2], 15, 718787259);
    b = ii(b, c, d, a, k[9], 21, -343485551);
    x[0] = add32(a, x[0]);
    x[1] = add32(b, x[1]);
    x[2] = add32(c, x[2]);
    x[3] = add32(d, x[3]);
  }
  var s = String(str || '');
  var bytes = [];
  for (var i = 0; i < s.length; i++) {
    var code = s.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      var next = s.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = (code - 0xd800 << 10) + (next - 0xdc00) + 0x10000;
        i++;
      }
    }
    if (code <= 0x7f) {
      bytes.push(code);
    } else if (code <= 0x7ff) {
      bytes.push(0xc0 | code >> 6, 0x80 | code & 0x3f);
    } else if (code <= 0xffff) {
      bytes.push(0xe0 | code >> 12, 0x80 | code >> 6 & 0x3f, 0x80 | code & 0x3f);
    } else {
      bytes.push(0xf0 | code >> 18, 0x80 | code >> 12 & 0x3f, 0x80 | code >> 6 & 0x3f, 0x80 | code & 0x3f);
    }
  }
  var n = bytes.length;
  var st = [1732584193, -271733879, -1732584194, 271733878];
  var idx;
  for (idx = 64; idx <= n; idx += 64) {
    var blk = [];
    for (var j = 0; j < 64; j += 4) {
      blk[j >> 2] = bytes[idx - 64 + j] | bytes[idx - 64 + j + 1] << 8 | bytes[idx - 64 + j + 2] << 16 | bytes[idx - 64 + j + 3] << 24;
    }
    md5cycle(st, blk);
  }
  var tail = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  var rem = n - (idx - 64);
  for (var _j = 0; _j < rem; _j++) tail[_j >> 2] |= bytes[idx - 64 + _j] << (_j % 4 << 3);
  tail[rem >> 2] |= 0x80 << (rem % 4 << 3);
  if (rem > 55) {
    md5cycle(st, tail);
    for (var _j2 = 0; _j2 < 16; _j2++) tail[_j2] = 0;
  }
  tail[14] = n * 8 & 0xFFFFFFFF;
  tail[15] = Math.floor(n * 8 / 4294967296);
  md5cycle(st, tail);
  var hex = '0123456789abcdef';
  var out = '';
  for (var w = 0; w < 4; w++) {
    for (var _j3 = 0; _j3 < 4; _j3++) {
      out += hex.charAt(st[w] >> _j3 * 8 + 4 & 0xF) + hex.charAt(st[w] >> _j3 * 8 & 0xF);
    }
  }
  return out;
}
function kugouSignWeb(paramsObj, bodyStr) {
  var salt = 'NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt';
  var joined = Object.keys(paramsObj).sort().map(function (k) {
    return k + '=' + paramsObj[k];
  }).join('');
  return joefreeMd5(salt + joined + (bodyStr || '') + salt);
}
function kugouSignAndroid(paramsObj, bodyStr, isLite) {
  var salt = isLite ? 'LnT6xpN3khm36zse0QzvmgTZ3waWdRSA' : 'OIlwieks28dk2k092lksi2UIkp';
  var joined = Object.keys(paramsObj).sort().map(function (k) {
    return k + '=' + paramsObj[k];
  }).join('');
  return joefreeMd5(salt + joined + (bodyStr || '') + salt);
}
function kugouBuildQuery(paramsObj) {
  return Object.keys(paramsObj).map(function (k) {
    return encodeURIComponent(k) + '=' + encodeURIComponent(String(paramsObj[k]));
  }).join('&');
}
function parseKugouLocalAuth(rawToken) {
  if (!rawToken) return null;
  try {
    var parsed = JSON.parse(rawToken);
    if (parsed && parsed.token && parsed.userid) return parsed;
  } catch (_) {}
  var tM = String(rawToken).match(/token=([^;\s]+)/i);
  var uM = String(rawToken).match(/userid=(\d+)/i);
  if (tM && uM) {
    return {
      token: tM[1],
      userid: Number(uM[1]),
      appid: 3116,
      clientver: 11440,
      isLite: true,
      mid: String(Date.now()),
      dfid: '-'
    };
  }
  return null;
}
function renderInlineQrSvg(text, accentColor) {
  var svg = document.getElementById('accountQrSvg');
  var img = document.getElementById('accountQrImg');
  var badge = document.getElementById('qrCenterBadge');
  if (!svg) return;
  if (img) img.classList.add('hidden');
  svg.classList.remove('hidden');
  if (badge) badge.classList.remove('hidden');
  var payload = String(text || 'https://music.163.com/');
  lastRenderedQrPayload = payload;
  lastRenderedQrImageBase64 = '';
  try {
    // 使用标准 ISO/IEC 18004 编码器，ECC-H (30% 高容错)，保证中心放置小徽章也能 100% 瞬间扫出
    var qr = qrcode(0, 'H');
    qr.addData(payload);
    qr.make();
    var count = qr.getModuleCount();
    var margin = 2;
    var total = count + margin * 2;
    svg.setAttribute('viewBox', '0 0 ' + total + ' ' + total);
    var rects = '<rect width="' + total + '" height="' + total + '" fill="#ffffff"></rect>';
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          var isFinderCore = r >= 2 && r <= 4 && c >= 2 && c <= 4 || r >= 2 && r <= 4 && c >= count - 5 && c <= count - 3 || r >= count - 5 && r <= count - 3 && c >= 2 && c <= 4;
          rects += '<rect x="' + (c + margin) + '" y="' + (r + margin) + '" width="1" height="1" fill="' + (isFinderCore ? accentColor || '#0f172a' : '#0f172a') + '"></rect>';
        }
      }
    }
    svg.innerHTML = rects;
  } catch (_) {}
}
function showOfficialQrImage(dataUrl, rawBase64) {
  var svg = document.getElementById('accountQrSvg');
  var img = document.getElementById('accountQrImg');
  var badge = document.getElementById('qrCenterBadge');
  if (!img) return;
  if (svg) svg.classList.add('hidden');
  if (badge) badge.classList.add('hidden');
  img.src = dataUrl;
  img.classList.remove('hidden');
  lastRenderedQrImageBase64 = rawBase64 || '';
}
function setQrStatusUI(text, tone) {
  var statusEl = document.getElementById('qrStatusPill');
  if (!statusEl) return;
  statusEl.textContent = text;
  if (tone === 'ok') {
    statusEl.style.background = 'rgba(16, 185, 129, 0.2)';
    statusEl.style.color = '#34d399';
  } else if (tone === 'warn') {
    statusEl.style.background = 'rgba(245, 158, 11, 0.18)';
    statusEl.style.color = '#fbbf24';
  } else if (tone === 'err') {
    statusEl.style.background = 'rgba(244, 63, 94, 0.18)';
    statusEl.style.color = '#fb7185';
  } else {
    statusEl.style.background = 'rgba(0, 212, 255, 0.14)';
    statusEl.style.color = '#38bdf8';
  }
}
function stopQrCountdown() {
  if (qrCountdownInterval) {
    clearInterval(qrCountdownInterval);
    qrCountdownInterval = null;
  }
  if (qrPollTimer) {
    clearTimeout(qrPollTimer);
    qrPollTimer = null;
  }
  qrSessionToken++;
  activeNeteaseQr = {
    unikey: '',
    cookie: '',
    nickname: '',
    token: 0
  };
  activeKugouQr = {
    qrcode: '',
    appid: 3116,
    clientver: 11440,
    mid: '',
    isLite: true,
    accId: '',
    token: 0
  };
}
function startQrCountdown() {
  if (qrCountdownInterval) clearInterval(qrCountdownInterval);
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
function pollNeteaseQrStatus(_x100, _x101) {
  return _pollNeteaseQrStatus.apply(this, arguments);
}
function _pollNeteaseQrStatus() {
  _pollNeteaseQrStatus = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee112(unikey, myToken) {
    var acc, cookieHeader, res, m, hasMusicU, data, cookieStr, finalNick, who, _t84;
    return _regenerator().w(function (_context113) {
      while (1) switch (_context113.p = _context113.n) {
        case 0:
          if (!(myToken !== qrSessionToken)) {
            _context113.n = 1;
            break;
          }
          return _context113.a(2);
        case 1:
          acc = state.pendingAccountPlatform;
          if (!(!acc || acc.id !== 'netease')) {
            _context113.n = 2;
            break;
          }
          return _context113.a(2);
        case 2:
          _context113.p = 2;
          cookieHeader = 'os=pc; appver=2.9.7' + (activeNeteaseQr.cookie ? '; ' + activeNeteaseQr.cookie : '');
          _context113.n = 3;
          return nativeBridge.httpRequest({
            url: 'https://music.163.com/api/login/qrcode/client/login?type=3&key=' + encodeURIComponent(unikey) + '&timestamp=' + Date.now(),
            method: 'POST',
            timeoutMs: 8000,
            headers: {
              Referer: 'https://music.163.com/',
              Cookie: cookieHeader
            }
          });
        case 3:
          res = _context113.v;
          if (!(myToken !== qrSessionToken)) {
            _context113.n = 4;
            break;
          }
          return _context113.a(2);
        case 4:
          if (res && res.cookies && res.cookies.includes('NMTID=')) {
            m = res.cookies.match(/NMTID=[^;]+/);
            if (m) activeNeteaseQr.cookie = m[0];
          }
          // 只要响应头已经种下真实 MUSIC_U 登录态，立即判定登录成功（不卡死在 802）
          hasMusicU = !!(res && res.cookies && res.cookies.includes('MUSIC_U='));
          data = null;
          if (res && res.body) {
            try {
              data = JSON.parse(res.body);
            } catch (_) {}
          }
          if (!(hasMusicU || data && data.code === 803)) {
            _context113.n = 5;
            break;
          }
          cookieStr = res && res.cookies && res.cookies.trim() || 'NETEASE_QR_' + unikey;
          finalNick = data && data.nickname || activeNeteaseQr.nickname || '网易云音乐用户';
          setQrStatusUI('网易云授权成功（' + finalNick + '）！', 'ok');
          confirmConnectAccount('qr', cookieStr, finalNick);
          return _context113.a(2);
        case 5:
          if (!data) {
            _context113.n = 8;
            break;
          }
          if (!(data.code === 801)) {
            _context113.n = 6;
            break;
          }
          setQrStatusUI('等待网易云音乐 App 扫描二维码', 'info');
          _context113.n = 8;
          break;
        case 6:
          if (!(data.code === 802)) {
            _context113.n = 7;
            break;
          }
          if (data.nickname) activeNeteaseQr.nickname = data.nickname;
          who = activeNeteaseQr.nickname ? '（' + activeNeteaseQr.nickname + '）' : '';
          setQrStatusUI('已扫码' + who + '，等待确认（确认后自动登录）', 'warn');
          _context113.n = 8;
          break;
        case 7:
          if (!(data.code === 800)) {
            _context113.n = 8;
            break;
          }
          setQrStatusUI('二维码已过期，点击刷新重新获取', 'err');
          return _context113.a(2);
        case 8:
          _context113.n = 10;
          break;
        case 9:
          _context113.p = 9;
          _t84 = _context113.v;
        case 10:
          if (myToken === qrSessionToken) {
            qrPollTimer = setTimeout(function () {
              return pollNeteaseQrStatus(unikey, myToken);
            }, 1800);
          }
        case 11:
          return _context113.a(2);
      }
    }, _callee112, null, [[2, 9]]);
  }));
  return _pollNeteaseQrStatus.apply(this, arguments);
} // 用户切到本机网易云 / 酷狗概念版 App 点完确认再切回 JoeFree 时，立刻主动触发一次状态校验（绝不卡死）
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') {
    if (activeNeteaseQr.unikey && activeNeteaseQr.token === qrSessionToken) {
      if (qrPollTimer) {
        clearTimeout(qrPollTimer);
        qrPollTimer = null;
      }
      pollNeteaseQrStatus(activeNeteaseQr.unikey, activeNeteaseQr.token);
    } else if (activeKugouQr.qrcode && activeKugouQr.token === qrSessionToken) {
      if (qrPollTimer) {
        clearTimeout(qrPollTimer);
        qrPollTimer = null;
      }
      pollKugouQrStatus(activeKugouQr.token);
    }
  }
});
function pollKugouQrStatus(_x102) {
  return _pollKugouQrStatus.apply(this, arguments);
}
function _pollKugouQrStatus() {
  _pollKugouQrStatus = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee113(myToken) {
    var acc, pParams, res, json, d, st, nick, authPayload, _t85;
    return _regenerator().w(function (_context114) {
      while (1) switch (_context114.p = _context114.n) {
        case 0:
          if (!(myToken !== qrSessionToken)) {
            _context114.n = 1;
            break;
          }
          return _context114.a(2);
        case 1:
          acc = state.pendingAccountPlatform;
          if (!(!acc || acc.id !== 'kugou_concept' && acc.id !== 'kugou')) {
            _context114.n = 2;
            break;
          }
          return _context114.a(2);
        case 2:
          if (activeKugouQr.qrcode) {
            _context114.n = 3;
            break;
          }
          return _context114.a(2);
        case 3:
          _context114.p = 3;
          pParams = {
            plat: 4,
            appid: activeKugouQr.appid,
            srcappid: 2919,
            qrcode: activeKugouQr.qrcode,
            clientver: activeKugouQr.clientver,
            clienttime: Date.now(),
            mid: activeKugouQr.mid,
            uuid: activeKugouQr.mid,
            dfid: '-'
          };
          pParams.signature = kugouSignWeb(pParams, '');
          _context114.n = 4;
          return nativeBridge.httpRequest({
            url: 'https://login-user.kugou.com/v2/get_userinfo_qrcode?' + kugouBuildQuery(pParams),
            method: 'GET',
            timeoutMs: 8000,
            headers: {
              Referer: 'https://h5.kugou.com/'
            }
          });
        case 4:
          res = _context114.v;
          if (!(myToken !== qrSessionToken)) {
            _context114.n = 5;
            break;
          }
          return _context114.a(2);
        case 5:
          if (!(res && res.ok && res.body)) {
            _context114.n = 9;
            break;
          }
          json = JSON.parse(res.body);
          d = json && json.data ? json.data : null;
          if (!d) {
            _context114.n = 9;
            break;
          }
          st = Number(d.status);
          if (!(st === 1)) {
            _context114.n = 6;
            break;
          }
          setQrStatusUI('等待' + acc.name + ' App 扫描二维码', 'info');
          _context114.n = 9;
          break;
        case 6:
          if (!(st === 2)) {
            _context114.n = 7;
            break;
          }
          setQrStatusUI('已扫码，请在' + acc.name + '中点击确认登录', 'warn');
          _context114.n = 9;
          break;
        case 7:
          if (!(st === 4 && d.token && d.userid)) {
            _context114.n = 8;
            break;
          }
          nick = d.nickname || acc.name + '用户';
          authPayload = JSON.stringify({
            token: d.token,
            userid: Number(d.userid),
            nickname: nick,
            pic: d.pic || '',
            appid: activeKugouQr.appid,
            clientver: activeKugouQr.clientver,
            isLite: activeKugouQr.isLite,
            mid: activeKugouQr.mid,
            dfid: '-'
          });
          setQrStatusUI(acc.name + '官方授权成功（' + nick + '）！', 'ok');
          confirmConnectAccount('qr', authPayload, nick);
          return _context114.a(2);
        case 8:
          if (!(st === 0)) {
            _context114.n = 9;
            break;
          }
          setQrStatusUI('二维码已过期，点击刷新重新获取', 'err');
          return _context114.a(2);
        case 9:
          _context114.n = 11;
          break;
        case 10:
          _context114.p = 10;
          _t85 = _context114.v;
        case 11:
          if (myToken === qrSessionToken) {
            qrPollTimer = setTimeout(function () {
              return pollKugouQrStatus(myToken);
            }, 2000);
          }
        case 12:
          return _context114.a(2);
      }
    }, _callee113, null, [[3, 10]]);
  }));
  return _pollKugouQrStatus.apply(this, arguments);
}
function refreshAccountQr() {
  return _refreshAccountQr.apply(this, arguments);
}
function _refreshAccountQr() {
  _refreshAccountQr = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee115() {
    var acc, myToken, authInfo, guideEl, confirmBtn, res, data, nmtMatch, officialQrUrl, pollQqQrStatus, _pollQqQrStatus, _res, qrsigMatch, qrsig, hash, i, ptqrtoken, isLite, kgAppid, kgVer, midStr, qrParams, _res2, json, d, rawB64, _t87, _t88, _t89;
    return _regenerator().w(function (_context116) {
      while (1) switch (_context116.p = _context116.n) {
        case 0:
          _pollQqQrStatus = function _pollQqQrStatus3() {
            _pollQqQrStatus = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee114(qrsig, ptqrtoken, myToken) {
              var acc, pollUrl, _res3, m, code, jumpUrl, nick, finalCookie, jRes, _t86;
              return _regenerator().w(function (_context115) {
                while (1) switch (_context115.p = _context115.n) {
                  case 0:
                    if (!(myToken !== qrSessionToken)) {
                      _context115.n = 1;
                      break;
                    }
                    return _context115.a(2);
                  case 1:
                    acc = state.pendingAccountPlatform;
                    if (!(!acc || acc.id !== 'qqmusic')) {
                      _context115.n = 2;
                      break;
                    }
                    return _context115.a(2);
                  case 2:
                    _context115.p = 2;
                    pollUrl = 'https://ssl.ptlogin2.qq.com/ptqrlogin?u1=https%3A%2F%2Fgraph.qq.com%2Foauth2.0%2Flogin_jump' + '&ptqrtoken=' + encodeURIComponent(String(ptqrtoken)) + '&ptredirect=0&h=1&t=1&g=1&from_ui=1&ptlang=2052&action=0-0-' + Date.now() + '&js_ver=23111510&js_type=1&login_sig=&pt_uistyle=40&aid=716027609&daid=383&pt_3rd_aid=100497308';
                    _context115.n = 3;
                    return nativeBridge.httpRequest({
                      url: pollUrl,
                      method: 'GET',
                      timeoutMs: 8000,
                      headers: {
                        Referer: 'https://xui.ptlogin2.qq.com/',
                        Cookie: 'qrsig=' + qrsig
                      }
                    });
                  case 3:
                    _res3 = _context115.v;
                    if (!(myToken !== qrSessionToken)) {
                      _context115.n = 4;
                      break;
                    }
                    return _context115.a(2);
                  case 4:
                    if (!(_res3 && _res3.ok && _res3.body)) {
                      _context115.n = 10;
                      break;
                    }
                    m = _res3.body.match(/ptuiCB\('([^']*)','([^']*)','([^']*)','([^']*)','([^']*)','([^']*)'\)/);
                    if (!m) {
                      _context115.n = 10;
                      break;
                    }
                    code = m[1];
                    jumpUrl = m[3];
                    nick = m[6] || 'QQ音乐用户';
                    if (!(code === '66')) {
                      _context115.n = 5;
                      break;
                    }
                    setQrStatusUI('等待手机 QQ / QQ音乐 扫描二维码', 'info');
                    _context115.n = 10;
                    break;
                  case 5:
                    if (!(code === '67')) {
                      _context115.n = 6;
                      break;
                    }
                    setQrStatusUI('已扫码，请在手机端确认登录', 'warn');
                    _context115.n = 10;
                    break;
                  case 6:
                    if (!(code === '65')) {
                      _context115.n = 7;
                      break;
                    }
                    setQrStatusUI('二维码已过期，点击刷新重新获取', 'err');
                    return _context115.a(2);
                  case 7:
                    if (!(code === '0')) {
                      _context115.n = 10;
                      break;
                    }
                    finalCookie = _res3.cookies || '';
                    if (!(jumpUrl && jumpUrl.startsWith('http'))) {
                      _context115.n = 9;
                      break;
                    }
                    _context115.n = 8;
                    return nativeBridge.httpRequest({
                      url: jumpUrl,
                      method: 'GET',
                      timeoutMs: 8000,
                      headers: {
                        Cookie: finalCookie
                      }
                    });
                  case 8:
                    jRes = _context115.v;
                    if (jRes && jRes.cookies) finalCookie = (finalCookie ? finalCookie + '; ' : '') + jRes.cookies;
                  case 9:
                    setQrStatusUI('QQ 音乐官方授权成功（' + nick + '）！', 'ok');
                    confirmConnectAccount('qr', finalCookie || 'QQ_QR_' + Date.now(), nick);
                    return _context115.a(2);
                  case 10:
                    _context115.n = 12;
                    break;
                  case 11:
                    _context115.p = 11;
                    _t86 = _context115.v;
                  case 12:
                    if (myToken === qrSessionToken) {
                      qrPollTimer = setTimeout(function () {
                        return pollQqQrStatus(qrsig, ptqrtoken, myToken);
                      }, 2000);
                    }
                  case 13:
                    return _context115.a(2);
                }
              }, _callee114, null, [[2, 11]]);
            }));
            return _pollQqQrStatus.apply(this, arguments);
          };
          pollQqQrStatus = function _pollQqQrStatus2(_x127, _x128, _x129) {
            return _pollQqQrStatus.apply(this, arguments);
          };
          acc = state.pendingAccountPlatform;
          if (acc) {
            _context116.n = 1;
            break;
          }
          return _context116.a(2);
        case 1:
          stopQrCountdown();
          myToken = qrSessionToken;
          startQrCountdown();
          authInfo = PLATFORM_AUTH_URLS[acc.id] || {
            url: 'https://music.163.com/',
            domain: 'https://music.163.com'
          };
          guideEl = document.getElementById('qrAppGuideText');
          confirmBtn = document.getElementById('qrConfirmBtn'); // 1. 网易云音乐：升级 type=3 + NMTID 会话 Cookie 签发真实登录二维码 + 1.8秒实时轮询
          if (!(acc.id === 'netease' && nativeBridge.isNativeAndroid())) {
            _context116.n = 7;
            break;
          }
          setQrStatusUI('正在向网易云官方请求登录二维码...', 'info');
          renderInlineQrSvg(authInfo.url, acc.color);
          _context116.p = 2;
          _context116.n = 3;
          return nativeBridge.httpRequest({
            url: 'https://music.163.com/api/login/qrcode/unikey?type=3&timestamp=' + Date.now(),
            method: 'POST',
            timeoutMs: 8000,
            headers: {
              Referer: 'https://music.163.com/',
              Cookie: 'os=pc; appver=2.9.7'
            }
          });
        case 3:
          res = _context116.v;
          if (!(myToken !== qrSessionToken)) {
            _context116.n = 4;
            break;
          }
          return _context116.a(2);
        case 4:
          if (!(res && res.ok && res.body)) {
            _context116.n = 5;
            break;
          }
          data = JSON.parse(res.body);
          if (!(data && data.code === 200 && data.unikey)) {
            _context116.n = 5;
            break;
          }
          nmtMatch = (res.cookies || '').match(/NMTID=[^;]+/);
          activeNeteaseQr = {
            unikey: data.unikey,
            cookie: nmtMatch ? nmtMatch[0] : '',
            nickname: '',
            token: myToken
          };
          officialQrUrl = 'https://music.163.com/login?codekey=' + encodeURIComponent(data.unikey);
          renderInlineQrSvg(officialQrUrl, acc.color);
          setQrStatusUI('官方真二维码就绪 · 请用网易云 App 扫码', 'ok');
          if (guideEl) guideEl.textContent = '点下方按钮自动存图并直接打开本机「网易云音乐」，扫一扫选相册第一张即可授权登录';
          if (confirmBtn) confirmBtn.textContent = '保存二维码并直接打开网易云 App';
          qrPollTimer = setTimeout(function () {
            return pollNeteaseQrStatus(data.unikey, myToken);
          }, 1800);
          return _context116.a(2);
        case 5:
          _context116.n = 7;
          break;
        case 6:
          _context116.p = 6;
          _t87 = _context116.v;
        case 7:
          if (!(acc.id === 'qqmusic' && nativeBridge.isNativeAndroid())) {
            _context116.n = 14;
            break;
          }
          setQrStatusUI('正在获取 QQ 音乐官方二维码...', 'info');
          _context116.p = 8;
          _context116.n = 9;
          return nativeBridge.httpRequest({
            url: 'https://ssl.ptlogin2.qq.com/ptqrshow?appid=716027609&e=2&l=M&s=3&d=72&v=4&t=' + Math.random() + '&daid=383&pt_3rd_aid=100497308',
            method: 'GET',
            binary: true,
            timeoutMs: 8000,
            headers: {
              Referer: 'https://xui.ptlogin2.qq.com/'
            }
          });
        case 9:
          _res = _context116.v;
          if (!(myToken !== qrSessionToken)) {
            _context116.n = 10;
            break;
          }
          return _context116.a(2);
        case 10:
          if (!(_res && _res.ok && _res.base64)) {
            _context116.n = 12;
            break;
          }
          showOfficialQrImage('data:image/png;base64,' + _res.base64, _res.base64);
          qrsigMatch = (_res.cookies || '').match(/qrsig=([^;]+)/);
          qrsig = qrsigMatch ? qrsigMatch[1] : '';
          if (!qrsig) {
            _context116.n = 11;
            break;
          }
          hash = 0;
          for (i = 0; i < qrsig.length; i++) hash += (hash << 5) + qrsig.charCodeAt(i);
          ptqrtoken = hash & 2147483647;
          setQrStatusUI('QQ 官方码就绪（请用手机 QQ 扫码）', 'ok');
          if (guideEl) guideEl.textContent = '注意：此码需用「手机 QQ」扫一扫（非 QQ 音乐 App）；若用微信登录请切右侧「Cookie 本地凭证直连 → 官方网页登录」或直接用歌单链接导入';
          if (confirmBtn) confirmBtn.textContent = '打开本机 QQ / QQ音乐（并保存二维码）';
          qrPollTimer = setTimeout(function () {
            return pollQqQrStatus(qrsig, ptqrtoken, myToken);
          }, 2000);
          return _context116.a(2);
        case 11:
          setQrStatusUI('QQ 音乐官方二维码已就绪', 'ok');
          if (guideEl) guideEl.textContent = '点下方按钮保存二维码并直接拉起本机「QQ音乐」App，或在下方选择网页登录提取凭证';
          if (confirmBtn) confirmBtn.textContent = '保存二维码并直接打开 QQ 音乐 App';
          return _context116.a(2);
        case 12:
          _context116.n = 14;
          break;
        case 13:
          _context116.p = 13;
          _t88 = _context116.v;
        case 14:
          if (!((acc.id === 'kugou_concept' || acc.id === 'kugou') && nativeBridge.isNativeAndroid())) {
            _context116.n = 20;
            break;
          }
          isLite = acc.id === 'kugou_concept';
          kgAppid = isLite ? 3116 : 1005;
          kgVer = isLite ? 11440 : 20489;
          midStr = String(Date.now());
          setQrStatusUI('正在向酷狗官方申请真登录二维码...', 'info');
          _context116.p = 15;
          qrParams = {
            appid: 1001,
            type: 1,
            plat: 4,
            qrcode_txt: 'https://h5.kugou.com/apps/loginQRCode/html/index.html?appid=' + kgAppid + '&',
            srcappid: 2919,
            clientver: kgVer,
            clienttime: Date.now(),
            mid: midStr,
            uuid: midStr,
            dfid: '-'
          };
          qrParams.signature = kugouSignWeb(qrParams, '');
          _context116.n = 16;
          return nativeBridge.httpRequest({
            url: 'https://login-user.kugou.com/v2/qrcode?' + kugouBuildQuery(qrParams),
            method: 'GET',
            timeoutMs: 8500,
            headers: {
              Referer: 'https://h5.kugou.com/'
            }
          });
        case 16:
          _res2 = _context116.v;
          if (!(myToken !== qrSessionToken)) {
            _context116.n = 17;
            break;
          }
          return _context116.a(2);
        case 17:
          if (!(_res2 && _res2.ok && _res2.body)) {
            _context116.n = 18;
            break;
          }
          json = JSON.parse(_res2.body);
          d = json && json.data ? json.data : null;
          if (!(d && d.qrcode && d.qrcode_img)) {
            _context116.n = 18;
            break;
          }
          activeKugouQr = {
            qrcode: d.qrcode,
            appid: kgAppid,
            clientver: kgVer,
            mid: midStr,
            isLite: isLite,
            accId: acc.id,
            token: myToken
          };
          rawB64 = String(d.qrcode_img).replace(/^data:image\/[^;]+;base64,/, '');
          showOfficialQrImage(d.qrcode_img, rawB64);
          setQrStatusUI(acc.name + '官方真二维码就绪 · 请扫码授权', 'ok');
          if (guideEl) guideEl.textContent = '点下方按钮存图并打开本机「' + acc.name + '」，在 App 内扫相册第一张二维码确认后自动同步全部歌单';
          if (confirmBtn) confirmBtn.textContent = '保存二维码并打开「' + acc.name + '」App';
          qrPollTimer = setTimeout(function () {
            return pollKugouQrStatus(myToken);
          }, 2000);
          return _context116.a(2);
        case 18:
          _context116.n = 20;
          break;
        case 19:
          _context116.p = 19;
          _t89 = _context116.v;
        case 20:
          // 3. 汽水 / Spotify 等其他平台：标准 ISO 二维码 + 一键拉起手机已安装官方 App
          renderInlineQrSvg(authInfo.url, acc.color);
          setQrStatusUI('标准官方二维码已就绪', 'info');
          if (guideEl) {
            guideEl.textContent = '点下方按钮直接打开本机「' + acc.name + '」App（同时保存二维码到相册）';
          }
          if (confirmBtn) {
            confirmBtn.textContent = '直接打开本机「' + acc.name + '」App';
          }
        case 21:
          return _context116.a(2);
      }
    }, _callee115, null, [[15, 19], [8, 13], [2, 6]]);
  }));
  return _refreshAccountQr.apply(this, arguments);
}
function buildCurrentQrPngBase64() {
  if (lastRenderedQrImageBase64) return lastRenderedQrImageBase64;
  try {
    var qr = qrcode(0, 'H');
    qr.addData(lastRenderedQrPayload || 'https://music.163.com/');
    qr.make();
    var count = qr.getModuleCount();
    var scale = 10;
    var margin = 3;
    var dim = (count + margin * 2) * scale;
    var canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = '#0f172a';
    for (var r = 0; r < count; r++) {
      for (var c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
        }
      }
    }
    var dataUrl = canvas.toDataURL('image/png');
    var idx = dataUrl.indexOf(',');
    return idx >= 0 ? dataUrl.slice(idx + 1) : '';
  } catch (_) {
    return '';
  }
}
function launchNativeAppQrAuth() {
  return _launchNativeAppQrAuth.apply(this, arguments);
}
function _launchNativeAppQrAuth() {
  _launchNativeAppQrAuth = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee116() {
    var acc, authInfo, base64Png, res;
    return _regenerator().w(function (_context117) {
      while (1) switch (_context117.n) {
        case 0:
          acc = state.pendingAccountPlatform;
          if (acc) {
            _context117.n = 1;
            break;
          }
          return _context117.a(2);
        case 1:
          authInfo = PLATFORM_AUTH_URLS[acc.id] || {
            url: 'https://music.163.com/',
            domain: 'https://music.163.com'
          };
          if (nativeBridge.isNativeAndroid()) {
            _context117.n = 2;
            break;
          }
          showMiniNotice('请在安卓手机 App 内直接拉起本机音乐软件');
          return _context117.a(2);
        case 2:
          base64Png = buildCurrentQrPngBase64();
          _context117.n = 3;
          return nativeBridge.saveQrAndLaunchApp({
            packageName: authInfo.pkg || '',
            fallbackPackage: authInfo.fallbackPkg || '',
            base64Png: base64Png,
            deepLink: authInfo.deepLink || ''
          });
        case 3:
          res = _context117.v;
          if (res && res.launched) {
            showMiniNotice(res.savedToGallery ? '已存二维码到相册并打开「' + acc.name + '」，扫相册首图确认后切回即可' : '已打开本机「' + acc.name + '」App');
          } else {
            showMiniNotice('未检测到本机安装「' + acc.name + '」，已自动为你打开官方网页登录');
            launchOfficialWebAuth();
          }
        case 4:
          return _context117.a(2);
      }
    }, _callee116);
  }));
  return _launchNativeAppQrAuth.apply(this, arguments);
}
function launchOfficialWebAuth() {
  return _launchOfficialWebAuth.apply(this, arguments);
}
function _launchOfficialWebAuth() {
  _launchOfficialWebAuth = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee117() {
    var acc, authInfo, res, cookieStr;
    return _regenerator().w(function (_context118) {
      while (1) switch (_context118.n) {
        case 0:
          acc = state.pendingAccountPlatform;
          if (acc) {
            _context118.n = 1;
            break;
          }
          return _context118.a(2);
        case 1:
          authInfo = PLATFORM_AUTH_URLS[acc.id] || {
            url: 'https://music.163.com/',
            domain: 'https://music.163.com'
          };
          if (nativeBridge.isNativeAndroid()) {
            _context118.n = 2;
            break;
          }
          showMiniNotice('请在安卓手机 App 内使用官方网页登录自动提取 Cookie');
          switchAccountAuthTab('cookie');
          return _context118.a(2);
        case 2:
          _context118.n = 3;
          return nativeBridge.openWebAuth(authInfo.url, authInfo.domain, acc.name + ' 官方登录');
        case 3:
          res = _context118.v;
          if (!(!res || res.cancelled)) {
            _context118.n = 4;
            break;
          }
          return _context118.a(2);
        case 4:
          cookieStr = String(res.cookies || '').trim();
          if (cookieStr) {
            _context118.n = 5;
            break;
          }
          showMiniNotice('未检测到登录凭证，请确认已登录后再点右上角「我已登录·导入」');
          return _context118.a(2);
        case 5:
          confirmConnectAccount('cookie', cookieStr, acc.name + '官方授权用户');
        case 6:
          return _context118.a(2);
      }
    }, _callee117);
  }));
  return _launchOfficialWebAuth.apply(this, arguments);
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
    document.getElementById('connectedAccMethod').textContent = '登录方式：' + (acc.authMethod === 'qr' ? '官方扫码授权' : '官方网页 / Cookie 本地凭证');
    var tok = acc.localToken || '';
    document.getElementById('connectedAccTokenMask').textContent = tok.length > 8 ? tok.slice(0, 4) + '••••' + tok.slice(-4) : 'LOCAL-AUTH';
  } else {
    if (unconnBox) unconnBox.classList.remove('hidden');
    if (connBox) connBox.classList.add('hidden');
    document.getElementById('accountDrawerDesc').textContent = '授权后将自动聚合 ' + acc.name + ' 个人歌单，凭证仅保存在当前设备本地。';
    document.getElementById('qrCenterLabel').textContent = acc.shortTag;
    document.getElementById('qrCenterLabel').style.color = acc.color;
    var aurora = document.getElementById('qrAuroraBox');
    if (aurora) aurora.style.setProperty('--qr-accent', acc.color);
    var confirmBtn = document.getElementById('qrConfirmBtn');
    if (confirmBtn) {
      confirmBtn.style.background = 'linear-gradient(135deg, ' + acc.color + ', #2563eb)';
    }
    document.getElementById('accountNickInput').value = '';
    document.getElementById('accountCookieInput').value = '';
    // 网易云 & 酷狗概念版 & 酷狗均支持官方真二维码实时轮询同步；其他平台优先展示官方网页直登/Cookie
    var preferQr = acc.id === 'netease' || acc.id === 'kugou_concept' || acc.id === 'kugou';
    switchAccountAuthTab(preferQr ? 'qr' : 'cookie');
  }
  var accMgr = document.getElementById('accountManagerDrawer');
  if (accMgr) accMgr.classList.remove('open');
  openBackdrop();
  document.getElementById('accountLoginDrawer').classList.add('open');
}
function confirmConnectAccount(mode, presetToken, presetNick) {
  var acc = state.pendingAccountPlatform;
  if (!acc) return;
  if (mode === 'cookie') {
    var cookieVal = presetToken || document.getElementById('accountCookieInput').value.trim();
    var nickVal = presetNick || document.getElementById('accountNickInput').value.trim();
    if (!cookieVal) {
      showMiniNotice('请先登录官方网页或粘贴 Cookie 凭证');
      return;
    }
    acc.connected = true;
    acc.authMethod = 'cookie';
    acc.localToken = cookieVal;
    acc.user = nickVal || acc.name + '本地凭证用户';
  } else {
    acc.connected = true;
    acc.authMethod = 'qr';
    acc.localToken = presetToken || 'QR_' + acc.id.toUpperCase() + '_' + Date.now().toString(36).toUpperCase();
    acc.user = presetNick || acc.name + '扫码用户';
  }
  stopQrCountdown();
  saveAccountsToLocal();
  closeAllDrawers();
  renderAllLists();
  showMiniNotice('已连接 ' + acc.name + ' 账号（' + acc.user + '）');
  syncRealPlatformPlaylists(acc);
}

/* 统一多平台真实歌单同步调度（网易云 / QQ音乐 / 酷狗 / 酷狗概念版，均直接展示在音乐库对应平台分栏！） */
function syncRealPlatformPlaylists(_x103) {
  return _syncRealPlatformPlaylists.apply(this, arguments);
}
function _syncRealPlatformPlaylists() {
  _syncRealPlatformPlaylists = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee118(acc) {
    var ck, uinMatch, uin, res, j, creator, isGreenVip, myDiss, synced, _t90;
    return _regenerator().w(function (_context119) {
      while (1) switch (_context119.p = _context119.n) {
        case 0:
          if (!(!acc || !acc.connected || !acc.localToken)) {
            _context119.n = 1;
            break;
          }
          return _context119.a(2);
        case 1:
          if (!(acc.id === 'netease')) {
            _context119.n = 3;
            break;
          }
          _context119.n = 2;
          return syncRealNeteaseUserPlaylists(acc);
        case 2:
          return _context119.a(2);
        case 3:
          if (!(acc.id === 'qqmusic' && nativeBridge.isNativeAndroid())) {
            _context119.n = 8;
            break;
          }
          _context119.p = 4;
          ck = acc.localToken;
          uinMatch = ck.match(/(?:^|;\s*)(?:p_uin|uin)=o?0*(\d+)/i);
          uin = uinMatch ? uinMatch[1] : '';
          if (!uin) {
            _context119.n = 6;
            break;
          }
          _context119.n = 5;
          return nativeBridge.httpRequest({
            url: 'https://c.y.qq.com/rsc/fcgi-bin/fcg_get_profile_homepage.fcg?loginUin=' + encodeURIComponent(uin) + '&hostUin=0&format=json&inCharset=utf8&outCharset=utf-8&cid=205360838&userid=' + encodeURIComponent(uin) + '&reqfrom=1&reqtype=0',
            method: 'GET',
            headers: {
              Referer: 'https://y.qq.com/',
              Cookie: ck
            },
            timeoutMs: 8500
          });
        case 5:
          res = _context119.v;
          if (!(res && res.ok && res.body)) {
            _context119.n = 6;
            break;
          }
          j = JSON.parse(res.body);
          creator = j && j.data && j.data.creator;
          if (creator) {
            if (creator.nick) acc.user = String(creator.nick).replace(/&#\d+;/g, '');
            if (creator.headpic) acc.avatar = normalizeHttpCover(creator.headpic);
            isGreenVip = !!(creator.lvinfo && Array.isArray(creator.lvinfo) && creator.lvinfo.some(function (x) {
              return x && Number(x.level || 0) > 0;
            }));
            acc.vipLabel = isGreenVip ? '绿钻 VIP' : '非会员';
            saveAccountsToLocal();
            renderAccountsAndPlugins();
          }
          myDiss = j && j.data && j.data.mydiss && Array.isArray(j.data.mydiss.list) ? j.data.mydiss.list : [];
          if (!(myDiss.length > 0)) {
            _context119.n = 6;
            break;
          }
          state.accountSyncedPlaylists.qqmusic = myDiss.slice(0, 12).map(function (d) {
            return {
              id: String(d.dissid),
              title: String(d.title || 'QQ音乐歌单').replace(/&#\d+;/g, ''),
              desc: 'QQ音乐真实同步 · ' + (d.subtitle || ''),
              badge: 'QQ音乐同步',
              cover: normalizeHttpCover(d.picurl) || DEFAULT_TRACKS[1].cover,
              trackCount: Number(d.song_cnt || 0),
              tracks: null
            };
          });
          renderAllLists();
          showMiniNotice('已真实同步 ' + state.accountSyncedPlaylists.qqmusic.length + ' 张 QQ 音乐个人歌单');
          return _context119.a(2);
        case 6:
          _context119.n = 8;
          break;
        case 7:
          _context119.p = 7;
          _t90 = _context119.v;
        case 8:
          if (!((acc.id === 'kugou' || acc.id === 'kugou_concept') && nativeBridge.isNativeAndroid())) {
            _context119.n = 11;
            break;
          }
          _context119.n = 9;
          return syncRealKugouUserPlaylists(acc);
        case 9:
          synced = _context119.v;
          if (!synced) {
            _context119.n = 10;
            break;
          }
          return _context119.a(2);
        case 10:
          showMiniNotice('未能拉取到该酷狗账号歌单，请用「酷狗概念版扫码登录」或在下方粘贴歌单分享链接 / 酷狗码导入');
          return _context119.a(2);
        case 11:
          if (acc.id === 'qqmusic') {
            showMiniNotice('若 QQ 音乐私密歌单未自动同步，请直接粘贴 QQ 歌单分享链接一键导入');
          }
        case 12:
          return _context119.a(2);
      }
    }, _callee118, null, [[4, 7]]);
  }));
  return _syncRealPlatformPlaylists.apply(this, arguments);
}
/* =========================================================================
   酷狗 / 酷狗概念版 全协议真实解析引擎（借鉴 LX Music + KuGouMusicApi 实证签名协议）：
   1. 酷狗概念版 / 酷狗真扫码后直拉个人全部歌单（gateway.kugou.com/v7/get_all_list）
   2. 6 路歌单分享链接 & 短链重定向（t1/t3/t4.kugou.com finalUrl -> gcid_ / chain / global_collection_id / zlist.html / specialid）
   3. 酷狗码（t.kugou.com/command/ 四分支完整兼容新版 global_collection_id）
   ========================================================================= */
function kugouHttpJson(_x104, _x105) {
  return _kugouHttpJson.apply(this, arguments);
}
function _kugouHttpJson() {
  _kugouHttpJson = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee119(url, opts) {
    var method, bodyStr, headers, r, cleaned, jsonpMatch, _t91;
    return _regenerator().w(function (_context120) {
      while (1) switch (_context120.p = _context120.n) {
        case 0:
          method = opts && opts.method || 'GET';
          bodyStr = opts && opts.body != null ? typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body) : '';
          headers = Object.assign(method === 'POST' ? {
            'Content-Type': 'application/json'
          } : {}, opts && opts.headers || {});
          if (!nativeBridge.isNativeAndroid()) {
            _context120.n = 5;
            break;
          }
          _context120.n = 1;
          return nativeBridge.httpRequest({
            url: url,
            method: method,
            body: bodyStr,
            headers: headers,
            timeoutMs: opts && opts.timeoutMs || 9500
          });
        case 1:
          r = _context120.v;
          if (!(r && r.ok && r.body)) {
            _context120.n = 4;
            break;
          }
          cleaned = String(r.body).trim();
          jsonpMatch = cleaned.match(/^[a-zA-Z0-9_$]+\(([\s\S]*)\);?$/);
          if (jsonpMatch) cleaned = jsonpMatch[1];
          _context120.p = 2;
          return _context120.a(2, {
            ok: true,
            data: JSON.parse(cleaned),
            finalUrl: r.finalUrl || url
          });
        case 3:
          _context120.p = 3;
          _t91 = _context120.v;
        case 4:
          return _context120.a(2, {
            ok: false,
            data: null,
            finalUrl: r && r.finalUrl || url,
            body: r && r.body || ''
          });
        case 5:
          return _context120.a(2, {
            ok: false,
            data: null,
            finalUrl: url,
            body: ''
          });
      }
    }, _callee119, null, [[2, 3]]);
  }));
  return _kugouHttpJson.apply(this, arguments);
}
function syncRealKugouUserPlaylists(_x106) {
  return _syncRealKugouUserPlaylists.apply(this, arguments);
}
function _syncRealKugouUserPlaylists() {
  _syncRealKugouUserPlaylists = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee120(acc) {
    var auth, isLite, clienttime, bodyObj, bodyStr, params, r, infoList, valid, _t92;
    return _regenerator().w(function (_context121) {
      while (1) switch (_context121.p = _context121.n) {
        case 0:
          auth = parseKugouLocalAuth(acc && acc.localToken);
          if (!(!auth || !auth.token || !auth.userid)) {
            _context121.n = 1;
            break;
          }
          return _context121.a(2, false);
        case 1:
          _context121.p = 1;
          isLite = acc.id === 'kugou_concept' || !!auth.isLite;
          clienttime = Math.floor(Date.now() / 1000);
          bodyObj = {
            userid: Number(auth.userid),
            token: String(auth.token),
            total_ver: 979,
            type: 2,
            page: 1,
            pagesize: 30
          };
          bodyStr = JSON.stringify(bodyObj);
          params = {
            dfid: auth.dfid || '-',
            mid: String(auth.mid || clienttime),
            uuid: '-',
            appid: isLite ? 3116 : 1005,
            clientver: isLite ? 11440 : 20489,
            clienttime: clienttime,
            plat: 1,
            userid: Number(auth.userid),
            token: String(auth.token)
          };
          params.signature = kugouSignAndroid(params, bodyStr, isLite);
          _context121.n = 2;
          return kugouHttpJson('https://gateway.kugou.com/v7/get_all_list?' + kugouBuildQuery(params), {
            method: 'POST',
            body: bodyStr,
            headers: {
              'x-router': 'cloudlist.service.kugou.com',
              dfid: params.dfid,
              mid: params.mid,
              clienttime: String(clienttime),
              'kg-rc': '1',
              'kg-thash': '5d816a0'
            }
          });
        case 2:
          r = _context121.v;
          infoList = r.ok && r.data && r.data.data && Array.isArray(r.data.data.info) ? r.data.data.info : [];
          valid = infoList.filter(function (p) {
            return p && (p.global_collection_id || p.listid) && p.name;
          });
          if (valid.length) {
            _context121.n = 3;
            break;
          }
          return _context121.a(2, false);
        case 3:
          state.accountSyncedPlaylists[acc.id] = valid.slice(0, 20).map(function (p) {
            return {
              id: String(p.global_collection_id || p.listid),
              globalCollectionId: String(p.global_collection_id || ''),
              title: String(p.name || '酷狗歌单'),
              desc: acc.name + '真实同步 · 共 ' + Number(p.count || 0) + ' 首',
              badge: acc.name + '同步',
              cover: normalizeHttpCover(String(p.pic || '').replace('{size}', '240')) || DEFAULT_TRACKS[1].cover,
              trackCount: Number(p.count || 0),
              tracks: null
            };
          });
          renderAllLists();
          persistUserVault();
          showMiniNotice('已真实同步 ' + state.accountSyncedPlaylists[acc.id].length + ' 张' + acc.name + '个人歌单');
          return _context121.a(2, true);
        case 4:
          _context121.p = 4;
          _t92 = _context121.v;
          return _context121.a(2, false);
      }
    }, _callee120, null, [[1, 4]]);
  }));
  return _syncRealKugouUserPlaylists.apply(this, arguments);
}
function buildKugouImportedTracks(rawItems, plTitle, idPrefix) {
  if (!Array.isArray(rawItems) || !rawItems.length) return [];
  var seen = new Set();
  var tracks = [];
  rawItems.forEach(function (s, idx) {
    if (!s) return;
    var title = '';
    var artist = '';
    var album = plTitle || '酷狗导入歌单';
    var durSec = 210;
    var cover = '';
    if (s.ori_audio_name || s.songname) {
      title = String(s.ori_audio_name || s.songname || '').trim();
      artist = String(s.author_name || s.singername || '未知歌手').trim();
      if (s.album_info && s.album_info.album_name) album = s.album_info.album_name;else if (s.album_name) album = s.album_name;
      var ms = Number(s.audio_info && s.audio_info.timelength || s.timelen || s.duration || 0);
      if (ms > 20000) durSec = Math.round(ms / 1000);else if (ms > 20 && ms < 1800) durSec = Math.round(ms);
      if (s.album_info && s.album_info.sizable_cover) {
        cover = normalizeHttpCover(String(s.album_info.sizable_cover).replace('{size}', '400'));
      }
    } else if (s.filename || s.name) {
      var cleanName = String(s.filename || s.name).replace(/\.(mp3|flac|m4a|wav)$/i, '').trim();
      var parts = cleanName.split(/\s*-\s*/);
      artist = parts.length > 1 ? parts[0].trim() : String(s.singer || '未知歌手').trim();
      title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;
      var _ms = Number(s.timelen || s.duration || 0);
      if (_ms > 20000) durSec = Math.round(_ms / 1000);else if (_ms > 20 && _ms < 1800) durSec = Math.round(_ms);
    }
    if (!title) return;
    var dedupKey = normalizeMusicText(title + '|' + artist);
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    tracks.push({
      id: (idPrefix || 'kg') + '-' + (s.hash || Date.now() + '-' + idx),
      title: title,
      artist: artist || '未知歌手',
      album: album,
      cover: cover || buildFallbackCoverForProvider('netease', title),
      needsCoverHydrate: !cover,
      tint: '#00a8ff',
      source: '酷狗歌单导入',
      provider: 'netease',
      providerTrackId: '',
      audioUrl: '',
      searchQuery: title + ' ' + (artist || '').split(/[\/,&、]/)[0],
      duration: durSec,
      originDuration: durSec,
      isPreview: false,
      genre: /[\u4e00-\u9fa5]/.test(title + artist) ? 'chinese' : 'global',
      liked: false,
      lyrics: []
    });
  });
  return tracks;
}
function fetchKugouMusicInfosByHashes(_x107, _x108, _x109) {
  return _fetchKugouMusicInfosByHashes.apply(this, arguments);
}
function _fetchKugouMusicInfosByHashes() {
  _fetchKugouMusicInfosByHashes = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee121(items, plTitle, idPrefix) {
    var directTracks, hashes, seenH, enriched, i, batch, bodyObj, r, parsed;
    return _regenerator().w(function (_context122) {
      while (1) switch (_context122.n) {
        case 0:
          if (!(!Array.isArray(items) || !items.length)) {
            _context122.n = 1;
            break;
          }
          return _context122.a(2, []);
        case 1:
          // 若条目已经直接带 filename/name（多数酷狗接口自带），无需再发额外 batch 请求即可瞬间解析！
          directTracks = buildKugouImportedTracks(items, plTitle, idPrefix);
          if (!(directTracks.length >= Math.max(1, Math.floor(items.length * 0.6)))) {
            _context122.n = 2;
            break;
          }
          return _context122.a(2, directTracks);
        case 2:
          // 仅包含 hash 时：按 100 首/批调用 gateway.kugou.com/v2/album_audio/audio 批量换取歌名/歌手/封面
          hashes = [];
          seenH = new Set();
          items.forEach(function (it) {
            var h = it && (it.hash || it.Hash);
            if (h && !seenH.has(h)) {
              seenH.add(h);
              hashes.push({
                hash: h
              });
            }
          });
          if (hashes.length) {
            _context122.n = 3;
            break;
          }
          return _context122.a(2, directTracks);
        case 3:
          enriched = [];
          i = 0;
        case 4:
          if (!(i < Math.min(1000, hashes.length))) {
            _context122.n = 7;
            break;
          }
          batch = hashes.slice(i, i + 100);
          bodyObj = {
            area_code: '1',
            show_privilege: 1,
            show_album_info: '1',
            is_publish: '',
            appid: 1005,
            clientver: 11451,
            mid: '1',
            dfid: '-',
            clienttime: Date.now(),
            key: 'OIlwieks28dk2k092lksi2UIkp',
            fields: 'album_info,author_name,audio_info,ori_audio_name,base,songname',
            data: batch
          };
          _context122.n = 5;
          return kugouHttpJson('https://gateway.kugou.com/v2/album_audio/audio', {
            method: 'POST',
            body: bodyObj,
            headers: {
              'KG-THash': '13a3164',
              'KG-RC': '1',
              'KG-Fake': '0',
              'KG-RF': '00869891',
              'User-Agent': 'Android712-AndroidPhone-11451-376-0-FeeCacheUpdate-wifi',
              'x-router': 'kmr.service.kugou.com'
            }
          });
        case 5:
          r = _context122.v;
          if (r.ok && r.data && Array.isArray(r.data.data)) {
            r.data.data.forEach(function (entry) {
              var obj = Array.isArray(entry) ? entry[0] : entry;
              if (obj) enriched.push(obj);
            });
          }
        case 6:
          i += 100;
          _context122.n = 4;
          break;
        case 7:
          parsed = buildKugouImportedTracks(enriched, plTitle, idPrefix);
          return _context122.a(2, parsed.length ? parsed : directTracks);
      }
    }, _callee121);
  }));
  return _fetchKugouMusicInfosByHashes.apply(this, arguments);
}
function decodeKugouGcid(_x110) {
  return _decodeKugouGcid.apply(this, arguments);
}
function _decodeKugouGcid() {
  _decodeKugouGcid = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee122(gcid) {
    var bodyObj, bodyStr, params, r, list;
    return _regenerator().w(function (_context123) {
      while (1) switch (_context123.n) {
        case 0:
          if (gcid) {
            _context123.n = 1;
            break;
          }
          return _context123.a(2, '');
        case 1:
          bodyObj = {
            ret_info: 1,
            data: [{
              id: String(gcid),
              id_type: 2
            }]
          };
          bodyStr = JSON.stringify(bodyObj);
          params = {
            dfid: '-',
            appid: 1005,
            mid: '0',
            clientver: 20109,
            clienttime: 640612895,
            uuid: '-'
          };
          params.signature = kugouSignAndroid(params, bodyStr, false);
          _context123.n = 2;
          return kugouHttpJson('https://t.kugou.com/v1/songlist/batch_decode?' + kugouBuildQuery(params), {
            method: 'POST',
            body: bodyStr,
            headers: {
              Referer: 'https://m.kugou.com/'
            }
          });
        case 2:
          r = _context123.v;
          list = r.ok && r.data && r.data.data && Array.isArray(r.data.data.list) ? r.data.data.list : [];
          return _context123.a(2, list[0] && list[0].global_collection_id ? String(list[0].global_collection_id) : '');
      }
    }, _callee122);
  }));
  return _decodeKugouGcid.apply(this, arguments);
}
function fetchKugouByGlobalCollectionId(_x111, _x112, _x113, _x114) {
  return _fetchKugouByGlobalCollectionId.apply(this, arguments);
}
function _fetchKugouByGlobalCollectionId() {
  _fetchKugouByGlobalCollectionId = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee123(gcid, fallbackTitle, fallbackCover, authInfo) {
    var plTitle, plCover, totalCount, infoParams, infoRes, info, rawSongs, maxPages, pg, listParams, listRes, arr, isLite, beginIdx, clienttime, p2, r2, arr2, tracks, _t93, _t94, _t95;
    return _regenerator().w(function (_context124) {
      while (1) switch (_context124.p = _context124.n) {
        case 0:
          if (gcid) {
            _context124.n = 1;
            break;
          }
          return _context124.a(2, null);
        case 1:
          plTitle = fallbackTitle || '酷狗导入歌单';
          plCover = normalizeHttpCover(fallbackCover) || DEFAULT_TRACKS[1].cover;
          totalCount = 150; // Step 1: 读取歌单标题、封面、曲目总数（mobiles.kugou.com/api/v5/special/info_v2）
          _context124.p = 2;
          infoParams = {
            appid: 1058,
            specialid: 0,
            global_specialid: gcid,
            format: 'jsonp',
            srcappid: 2919,
            clientver: 20000,
            clienttime: 1586163242519,
            mid: '1586163242519',
            uuid: '1586163242519',
            dfid: '-'
          };
          infoParams.signature = kugouSignWeb(infoParams, '');
          _context124.n = 3;
          return kugouHttpJson('https://mobiles.kugou.com/api/v5/special/info_v2?' + kugouBuildQuery(infoParams), {
            headers: {
              mid: '1586163242519',
              Referer: 'https://m3ws.kugou.com/share/index.php',
              dfid: '-',
              clienttime: '1586163242519'
            }
          });
        case 3:
          infoRes = _context124.v;
          info = infoRes.ok && infoRes.data ? infoRes.data.data || infoRes.data : null;
          if (info && info.specialname) plTitle = String(info.specialname);
          if (info && info.imgurl) plCover = normalizeHttpCover(String(info.imgurl).replace('{size}', '240')) || plCover;
          if (info && info.songcount) totalCount = Math.min(1000, Math.max(30, Number(info.songcount)));
          _context124.n = 5;
          break;
        case 4:
          _context124.p = 4;
          _t93 = _context124.v;
        case 5:
          // Step 2: 通道 A — pubsongscdn.tx.kugou.com/v2/get_other_list_file（自动分页拉齐至 1000 首，告别只导入 100 首！）
          rawSongs = [];
          _context124.p = 6;
          maxPages = Math.min(10, Math.max(1, Math.ceil(totalCount / 100)));
          pg = 1;
        case 7:
          if (!(pg <= maxPages)) {
            _context124.n = 11;
            break;
          }
          listParams = {
            specialid: 0,
            need_sort: 1,
            module: 'CloudMusic',
            clientver: 11409,
            pagesize: 100,
            global_collection_id: gcid,
            userid: authInfo && authInfo.userid ? Number(authInfo.userid) : 0,
            page: pg,
            type: 1,
            area_code: 1,
            appid: 1005
          };
          listParams.signature = kugouSignAndroid(listParams, '', false);
          _context124.n = 8;
          return kugouHttpJson('http://pubsongscdn.tx.kugou.com/v2/get_other_list_file?' + kugouBuildQuery(listParams));
        case 8:
          listRes = _context124.v;
          arr = listRes.ok && listRes.data && listRes.data.data && Array.isArray(listRes.data.data.info) ? listRes.data.data.info : [];
          if (arr.length) {
            _context124.n = 9;
            break;
          }
          return _context124.a(3, 11);
        case 9:
          rawSongs = rawSongs.concat(arr);
          if (!(arr.length < 100 || rawSongs.length >= totalCount)) {
            _context124.n = 10;
            break;
          }
          return _context124.a(3, 11);
        case 10:
          pg++;
          _context124.n = 7;
          break;
        case 11:
          _context124.n = 13;
          break;
        case 12:
          _context124.p = 12;
          _t94 = _context124.v;
        case 13:
          if (rawSongs.length) {
            _context124.n = 21;
            break;
          }
          _context124.p = 14;
          isLite = !!(authInfo && authInfo.isLite);
          beginIdx = 0;
        case 15:
          if (!(beginIdx < 1000)) {
            _context124.n = 19;
            break;
          }
          clienttime = Math.floor(Date.now() / 1000);
          p2 = {
            dfid: authInfo && authInfo.dfid || '-',
            mid: String(authInfo && authInfo.mid || clienttime),
            uuid: '-',
            appid: isLite ? 3116 : 1005,
            clientver: isLite ? 11440 : 20489,
            clienttime: clienttime,
            area_code: 1,
            begin_idx: beginIdx,
            plat: 1,
            type: 1,
            mode: 1,
            personal_switch: 1,
            pagesize: 100,
            global_collection_id: gcid
          };
          if (authInfo && authInfo.token) p2.token = String(authInfo.token);
          if (authInfo && authInfo.userid) p2.userid = Number(authInfo.userid);
          p2.signature = kugouSignAndroid(p2, '', isLite);
          _context124.n = 16;
          return kugouHttpJson('https://gateway.kugou.com/pubsongs/v2/get_other_list_file_nofilt?' + kugouBuildQuery(p2), {
            headers: {
              dfid: p2.dfid,
              mid: p2.mid,
              clienttime: String(clienttime),
              'kg-rc': '1'
            }
          });
        case 16:
          r2 = _context124.v;
          arr2 = r2.ok && r2.data && r2.data.data && (r2.data.data.songs || r2.data.data.info) || [];
          if (!(!Array.isArray(arr2) || !arr2.length)) {
            _context124.n = 17;
            break;
          }
          return _context124.a(3, 19);
        case 17:
          rawSongs = rawSongs.concat(arr2);
          if (!(arr2.length < 100)) {
            _context124.n = 18;
            break;
          }
          return _context124.a(3, 19);
        case 18:
          beginIdx += 100;
          _context124.n = 15;
          break;
        case 19:
          _context124.n = 21;
          break;
        case 20:
          _context124.p = 20;
          _t95 = _context124.v;
        case 21:
          if (rawSongs.length) {
            _context124.n = 22;
            break;
          }
          return _context124.a(2, null);
        case 22:
          _context124.n = 23;
          return fetchKugouMusicInfosByHashes(rawSongs, plTitle, 'kggcid');
        case 23:
          tracks = _context124.v;
          if (tracks.length) {
            _context124.n = 24;
            break;
          }
          return _context124.a(2, null);
        case 24:
          hydrateMissingCovers(tracks);
          return _context124.a(2, {
            id: 'kg-' + String(gcid).replace(/[^a-zA-Z0-9_]/g, '').slice(-24),
            title: plTitle,
            desc: '酷狗音乐真实导入 · 共 ' + tracks.length + ' 首',
            cover: plCover,
            tracks: tracks
          });
      }
    }, _callee123, null, [[14, 20], [6, 12], [2, 4]]);
  }));
  return _fetchKugouByGlobalCollectionId.apply(this, arguments);
}
function fetchKugouByGcidChain(_x115, _x116) {
  return _fetchKugouByGcidChain.apply(this, arguments);
}
function _fetchKugouByGcidChain() {
  _fetchKugouByGcidChain = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee124(gcid, chain) {
    var listInfo, allSongs, pg, params, r, d, songs, plTitle, tracks, _t96;
    return _regenerator().w(function (_context125) {
      while (1) switch (_context125.p = _context125.n) {
        case 0:
          if (!(!gcid || !chain)) {
            _context125.n = 1;
            break;
          }
          return _context125.a(2, null);
        case 1:
          _context125.p = 1;
          listInfo = {};
          allSongs = [];
          pg = 1;
        case 2:
          if (!(pg <= 10)) {
            _context125.n = 6;
            break;
          }
          params = {
            srcappid: 2919,
            clientver: 20000,
            clienttime: 1789566751657,
            mid: '1789566751657',
            uuid: '1789566751657',
            dfid: '-',
            listid: 15,
            type: 0,
            pagesize: 100,
            global_collection_id: gcid,
            page: pg,
            share_type: 'collect',
            appid: 1058,
            chain: chain
          };
          params.signature = kugouSignWeb(params, '');
          _context125.n = 3;
          return kugouHttpJson('https://m3ws.kugou.com/v2/zlist/list?' + kugouBuildQuery(params), {
            headers: {
              mid: '1586163263991',
              Referer: 'https://m3ws.kugou.com/share/index.php',
              dfid: '-',
              clienttime: '1586163263991'
            }
          });
        case 3:
          r = _context125.v;
          d = r.ok && r.data ? r.data.data || r.data : null;
          if (pg === 1 && d && d.info && d.info[0]) listInfo = d.info[0];
          songs = d && d.list && Array.isArray(d.list.info) ? d.list.info : [];
          if (songs.length) {
            _context125.n = 4;
            break;
          }
          return _context125.a(3, 6);
        case 4:
          allSongs = allSongs.concat(songs);
          if (!(songs.length < 100)) {
            _context125.n = 5;
            break;
          }
          return _context125.a(3, 6);
        case 5:
          pg++;
          _context125.n = 2;
          break;
        case 6:
          if (allSongs.length) {
            _context125.n = 7;
            break;
          }
          return _context125.a(2, null);
        case 7:
          plTitle = listInfo.name || '酷狗分享歌单';
          _context125.n = 8;
          return fetchKugouMusicInfosByHashes(allSongs, plTitle, 'kgchain');
        case 8:
          tracks = _context125.v;
          if (tracks.length) {
            _context125.n = 9;
            break;
          }
          return _context125.a(2, null);
        case 9:
          hydrateMissingCovers(tracks);
          return _context125.a(2, {
            id: 'kg-' + chain,
            title: plTitle,
            desc: '酷狗分享链接真实导入 · 共 ' + tracks.length + ' 首',
            cover: normalizeHttpCover(String(listInfo.pic || '').replace('{size}', '240')) || DEFAULT_TRACKS[1].cover,
            tracks: tracks
          });
        case 10:
          _context125.p = 10;
          _t96 = _context125.v;
          return _context125.a(2, null);
      }
    }, _callee124, null, [[1, 10]]);
  }));
  return _fetchKugouByGcidChain.apply(this, arguments);
}
function fetchKugouByChain(_x117) {
  return _fetchKugouByChain.apply(this, arguments);
}
function _fetchKugouByChain() {
  _fetchKugouByChain = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee125(chain) {
    var r, d, byChain, byGcid, plTitle, tracks, _t97;
    return _regenerator().w(function (_context126) {
      while (1) switch (_context126.p = _context126.n) {
        case 0:
          if (chain) {
            _context126.n = 1;
            break;
          }
          return _context126.a(2, null);
        case 1:
          _context126.p = 1;
          _context126.n = 2;
          return kugouHttpJson('http://m.kugou.com/schain/transfer?pagesize=100&chain=' + encodeURIComponent(chain) + '&su=1&page=1&n=0.7928855356604456', {
            headers: {
              'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
            }
          });
        case 2:
          r = _context126.v;
          d = r.ok && r.data ? r.data.data || r.data : null;
          if (d) {
            _context126.n = 3;
            break;
          }
          return _context126.a(2, null);
        case 3:
          if (!d.global_collection_id) {
            _context126.n = 7;
            break;
          }
          _context126.n = 4;
          return fetchKugouByGcidChain(d.global_collection_id, chain);
        case 4:
          byChain = _context126.v;
          if (!byChain) {
            _context126.n = 5;
            break;
          }
          return _context126.a(2, byChain);
        case 5:
          _context126.n = 6;
          return fetchKugouByGlobalCollectionId(d.global_collection_id, d.info && d.info.name || '', d.info && d.info.img || '', null);
        case 6:
          byGcid = _context126.v;
          if (!byGcid) {
            _context126.n = 7;
            break;
          }
          return _context126.a(2, byGcid);
        case 7:
          if (!(Array.isArray(d.list) && d.list.length)) {
            _context126.n = 9;
            break;
          }
          plTitle = d.info && d.info.name || '酷狗分享歌单';
          _context126.n = 8;
          return fetchKugouMusicInfosByHashes(d.list, plTitle, 'kgschain');
        case 8:
          tracks = _context126.v;
          if (!tracks.length) {
            _context126.n = 9;
            break;
          }
          hydrateMissingCovers(tracks);
          return _context126.a(2, {
            id: 'kg-' + chain,
            title: plTitle,
            desc: '酷狗分享真实导入 · 共 ' + tracks.length + ' 首',
            cover: normalizeHttpCover(d.info && d.info.img) || DEFAULT_TRACKS[1].cover,
            tracks: tracks
          });
        case 9:
          if (!d.id) {
            _context126.n = 11;
            break;
          }
          _context126.n = 10;
          return fetchKugouBySpecialId(String(d.id));
        case 10:
          return _context126.a(2, _context126.v);
        case 11:
          _context126.n = 13;
          break;
        case 12:
          _context126.p = 12;
          _t97 = _context126.v;
        case 13:
          return _context126.a(2, null);
      }
    }, _callee125, null, [[1, 12]]);
  }));
  return _fetchKugouByChain.apply(this, arguments);
}
function fetchKugouBySpecialId(_x118) {
  return _fetchKugouBySpecialId.apply(this, arguments);
}
function _fetchKugouBySpecialId() {
  _fetchKugouBySpecialId = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee126(specialId) {
    var allArr, pg, params, r, arr, tracks, _t98;
    return _regenerator().w(function (_context127) {
      while (1) switch (_context127.p = _context127.n) {
        case 0:
          if (specialId) {
            _context127.n = 1;
            break;
          }
          return _context127.a(2, null);
        case 1:
          _context127.p = 1;
          allArr = [];
          pg = 1;
        case 2:
          if (!(pg <= 10)) {
            _context127.n = 6;
            break;
          }
          params = {
            srcappid: 2919,
            clientver: 20000,
            appid: 1058,
            type: 0,
            module: 'playlist',
            page: pg,
            pagesize: 100,
            specialid: String(specialId)
          };
          params.signature = kugouSignWeb(params, '');
          _context127.n = 3;
          return kugouHttpJson('https://pubsongscdn.kugou.com/v2/get_other_list_file?' + kugouBuildQuery(params), {
            headers: {
              Referer: 'https://m3ws.kugou.com/share/index.php',
              dfid: '-'
            }
          });
        case 3:
          r = _context127.v;
          arr = r.ok && r.data && r.data.data && Array.isArray(r.data.data.info) ? r.data.data.info : [];
          if (arr.length) {
            _context127.n = 4;
            break;
          }
          return _context127.a(3, 6);
        case 4:
          allArr = allArr.concat(arr);
          if (!(arr.length < 100)) {
            _context127.n = 5;
            break;
          }
          return _context127.a(3, 6);
        case 5:
          pg++;
          _context127.n = 2;
          break;
        case 6:
          if (allArr.length) {
            _context127.n = 7;
            break;
          }
          return _context127.a(2, null);
        case 7:
          _context127.n = 8;
          return fetchKugouMusicInfosByHashes(allArr, '酷狗精选歌单 #' + specialId, 'kgsp');
        case 8:
          tracks = _context127.v;
          if (tracks.length) {
            _context127.n = 9;
            break;
          }
          return _context127.a(2, null);
        case 9:
          hydrateMissingCovers(tracks);
          return _context127.a(2, {
            id: 'kgsp-' + specialId,
            title: '酷狗歌单 #' + specialId,
            desc: '酷狗真实导入 · 共 ' + tracks.length + ' 首',
            cover: DEFAULT_TRACKS[1].cover,
            tracks: tracks
          });
        case 10:
          _context127.p = 10;
          _t98 = _context127.v;
          return _context127.a(2, null);
      }
    }, _callee126, null, [[1, 10]]);
  }));
  return _fetchKugouBySpecialId.apply(this, arguments);
}
/* 酷狗 / 酷狗概念版「酷狗码（纯数字分享码）」完整四分支解析（兼容 global_collection_id 新版协议！） */
function fetchKugouCodePlaylist(_x119) {
  return _fetchKugouCodePlaylist.apply(this, arguments);
}
function _fetchKugouCodePlaylist() {
  _fetchKugouCodePlaylist = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee127(rawCodeOrUrl) {
    var m, kgCode, step1, d1, info, byGcid, bySp, rawSongs, targetCnt, maxPages, pagedSongs, pg, step2, chunk, plTitle, tracks, _t99;
    return _regenerator().w(function (_context128) {
      while (1) switch (_context128.p = _context128.n) {
        case 0:
          m = String(rawCodeOrUrl || '').match(/(\d{5,12})/);
          if (m) {
            _context128.n = 1;
            break;
          }
          return _context128.a(2, null);
        case 1:
          kgCode = m[1];
          _context128.p = 2;
          _context128.n = 3;
          return kugouHttpJson('http://t.kugou.com/command/', {
            method: 'POST',
            headers: {
              'KG-RC': '1',
              'KG-THash': 'network_super_call.cpp:3676261689:379',
              'User-Agent': ''
            },
            body: {
              appid: 1001,
              clientver: 9020,
              mid: '21511157a05844bd085308bc76ef3343',
              clienttime: 640612895,
              key: '36164c4015e704673c588ee202b9ecb8',
              data: kgCode
            }
          });
        case 3:
          step1 = _context128.v;
          if (!(!step1.ok || !step1.data || step1.data.status !== 1 || !step1.data.data)) {
            _context128.n = 4;
            break;
          }
          return _context128.a(2, null);
        case 4:
          d1 = step1.data.data;
          info = d1.info || {}; // 分支 1：新版酷狗 & 酷狗概念版绝大多数歌单返回 global_collection_id！
          if (!info.global_collection_id) {
            _context128.n = 6;
            break;
          }
          _context128.n = 5;
          return fetchKugouByGlobalCollectionId(info.global_collection_id, info.name || '酷狗歌单 #' + kgCode, info.img_size && info.img_size.replace('{size}', '240') || info.img || '', null);
        case 5:
          byGcid = _context128.v;
          if (!byGcid) {
            _context128.n = 6;
            break;
          }
          return _context128.a(2, byGcid);
        case 6:
          if (!(Number(info.type) === 2 && info.id)) {
            _context128.n = 8;
            break;
          }
          _context128.n = 7;
          return fetchKugouBySpecialId(info.id);
        case 7:
          bySp = _context128.v;
          if (!bySp) {
            _context128.n = 8;
            break;
          }
          return _context128.a(2, bySp);
        case 8:
          // 分支 3：用户自建歌单（kucodeAndShare/app 自动分页至 1000 首！）
          rawSongs = Array.isArray(d1.list) ? d1.list.slice() : [];
          if (!(info.userid != null && info.id != null)) {
            _context128.n = 14;
            break;
          }
          targetCnt = Math.min(1000, Math.max(100, Number(info.count || 200)));
          maxPages = Math.min(10, Math.max(1, Math.ceil(targetCnt / 100)));
          pagedSongs = [];
          pg = 1;
        case 9:
          if (!(pg <= maxPages)) {
            _context128.n = 13;
            break;
          }
          _context128.n = 10;
          return kugouHttpJson('http://www2.kugou.kugou.com/apps/kucodeAndShare/app/', {
            method: 'POST',
            headers: {
              'KG-RC': '1',
              'KG-THash': 'network_super_call.cpp:3676261689:379',
              'User-Agent': ''
            },
            body: {
              appid: 1001,
              clientver: 9020,
              mid: '21511157a05844bd085308bc76ef3343',
              clienttime: 640612895,
              key: '36164c4015e704673c588ee202b9ecb8',
              data: {
                id: info.id,
                type: 3,
                userid: info.userid,
                collect_type: 0,
                page: pg,
                pagesize: 100
              }
            }
          });
        case 10:
          step2 = _context128.v;
          chunk = step2.ok && step2.data && Array.isArray(step2.data.data) ? step2.data.data : [];
          if (chunk.length) {
            _context128.n = 11;
            break;
          }
          return _context128.a(3, 13);
        case 11:
          pagedSongs = pagedSongs.concat(chunk);
          if (!(chunk.length < 100)) {
            _context128.n = 12;
            break;
          }
          return _context128.a(3, 13);
        case 12:
          pg++;
          _context128.n = 9;
          break;
        case 13:
          if (pagedSongs.length) rawSongs = pagedSongs;
        case 14:
          if (rawSongs.length) {
            _context128.n = 15;
            break;
          }
          return _context128.a(2, null);
        case 15:
          plTitle = info.name || '酷狗歌单 #' + kgCode;
          _context128.n = 16;
          return fetchKugouMusicInfosByHashes(rawSongs, plTitle, 'kgcode');
        case 16:
          tracks = _context128.v;
          if (tracks.length) {
            _context128.n = 17;
            break;
          }
          return _context128.a(2, null);
        case 17:
          hydrateMissingCovers(tracks);
          return _context128.a(2, {
            id: 'kg-' + kgCode,
            title: plTitle,
            desc: '酷狗码真实导入 · 共 ' + tracks.length + ' 首',
            cover: normalizeHttpCover(info.img_size && info.img_size.replace('{size}', '240') || info.img) || DEFAULT_TRACKS[1].cover,
            tracks: tracks
          });
        case 18:
          _context128.p = 18;
          _t99 = _context128.v;
          return _context128.a(2, null);
      }
    }, _callee127, null, [[2, 18]]);
  }));
  return _fetchKugouCodePlaylist.apply(this, arguments);
}
/* 酷狗 & 酷狗概念版分享链接 6 路全格式解析（短链 finalUrl 重定向追踪 + gcid_ + chain + zlist.html + global_collection_id + HTML 内嵌兜底） */
function fetchKugouSharePlaylist(_x120) {
  return _fetchKugouSharePlaylist.apply(this, arguments);
}
function _fetchKugouSharePlaylist() {
  _fetchKugouSharePlaylist = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee129(rawInput) {
    var text, urlMatch, startUrl, tryExtractFromUrlOrText, _tryExtractFromUrlOrText, direct, r, fromFinal, html, fromHtml, titleMatch, plTitle, pairs, _seen, fnReg, m, raw, k, tracks, _t100;
    return _regenerator().w(function (_context130) {
      while (1) switch (_context130.p = _context130.n) {
        case 0:
          _tryExtractFromUrlOrText = function _tryExtractFromUrlOrT2() {
            _tryExtractFromUrlOrText = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee128(str) {
              var clean, gcidParam, chainParam, res, _res4, _res5, gcidShort, decoded, _res6, collectionDirect, _res7, apiUrl, zr, zd, zInfo, zSongs, _plTitle, _tracks4, htmlChain, _res8, spM, _res9;
              return _regenerator().w(function (_context129) {
                while (1) switch (_context129.n) {
                  case 0:
                    if (str) {
                      _context129.n = 1;
                      break;
                    }
                    return _context129.a(2, null);
                  case 1:
                    clean = str.replace(/#.*$/, '');
                    gcidParam = clean.match(/global_collection_id=([A-Za-z0-9_]+)/);
                    chainParam = clean.match(/[?&]chain=([A-Za-z0-9]+)/);
                    if (!(gcidParam && chainParam)) {
                      _context129.n = 3;
                      break;
                    }
                    _context129.n = 2;
                    return fetchKugouByGcidChain(gcidParam[1], chainParam[1]);
                  case 2:
                    res = _context129.v;
                    if (!res) {
                      _context129.n = 3;
                      break;
                    }
                    return _context129.a(2, res);
                  case 3:
                    if (!gcidParam) {
                      _context129.n = 5;
                      break;
                    }
                    _context129.n = 4;
                    return fetchKugouByGlobalCollectionId(gcidParam[1], '', '', null);
                  case 4:
                    _res4 = _context129.v;
                    if (!_res4) {
                      _context129.n = 5;
                      break;
                    }
                    return _context129.a(2, _res4);
                  case 5:
                    if (!chainParam) {
                      _context129.n = 7;
                      break;
                    }
                    _context129.n = 6;
                    return fetchKugouByChain(chainParam[1]);
                  case 6:
                    _res5 = _context129.v;
                    if (!_res5) {
                      _context129.n = 7;
                      break;
                    }
                    return _context129.a(2, _res5);
                  case 7:
                    gcidShort = clean.match(/(gcid_[A-Za-z0-9_]+)/);
                    if (!gcidShort) {
                      _context129.n = 10;
                      break;
                    }
                    _context129.n = 8;
                    return decodeKugouGcid(gcidShort[1]);
                  case 8:
                    decoded = _context129.v;
                    if (!decoded) {
                      _context129.n = 10;
                      break;
                    }
                    _context129.n = 9;
                    return fetchKugouByGlobalCollectionId(decoded, '', '', null);
                  case 9:
                    _res6 = _context129.v;
                    if (!_res6) {
                      _context129.n = 10;
                      break;
                    }
                    return _context129.a(2, _res6);
                  case 10:
                    collectionDirect = clean.match(/(collection_[0-9]+_[0-9]+_[0-9]+)/);
                    if (!collectionDirect) {
                      _context129.n = 12;
                      break;
                    }
                    _context129.n = 11;
                    return fetchKugouByGlobalCollectionId(collectionDirect[1], '', '', null);
                  case 11:
                    _res7 = _context129.v;
                    if (!_res7) {
                      _context129.n = 12;
                      break;
                    }
                    return _context129.a(2, _res7);
                  case 12:
                    if (!clean.includes('zlist.html')) {
                      _context129.n = 15;
                      break;
                    }
                    apiUrl = clean.replace(/^.*zlist\.html/, 'https://m3ws.kugou.com/zlist/list');
                    apiUrl += (apiUrl.includes('?') ? '&' : '?') + 'pagesize=100&page=1';
                    _context129.n = 13;
                    return kugouHttpJson(apiUrl, {
                      headers: {
                        Referer: clean
                      }
                    });
                  case 13:
                    zr = _context129.v;
                    zd = zr.ok && zr.data ? zr.data.data || zr.data : null;
                    zInfo = zd && zd.info && zd.info['0'] ? zd.info['0'] : {};
                    zSongs = zd && zd.list && Array.isArray(zd.list.info) ? zd.list.info : [];
                    if (!zSongs.length) {
                      _context129.n = 15;
                      break;
                    }
                    _plTitle = zInfo.name || '酷狗导入歌单';
                    _context129.n = 14;
                    return fetchKugouMusicInfosByHashes(zSongs, _plTitle, 'kgzlist');
                  case 14:
                    _tracks4 = _context129.v;
                    if (!_tracks4.length) {
                      _context129.n = 15;
                      break;
                    }
                    hydrateMissingCovers(_tracks4);
                    return _context129.a(2, {
                      id: 'kgz-' + Date.now(),
                      title: _plTitle,
                      desc: '酷狗分享链接真实导入 · 共 ' + _tracks4.length + ' 首',
                      cover: normalizeHttpCover(String(zInfo.pic || '').replace('{size}', '240')) || DEFAULT_TRACKS[1].cover,
                      tracks: _tracks4
                    });
                  case 15:
                    htmlChain = clean.match(/\/([A-Za-z0-9]{4,16})\.html(?:\?|$)/);
                    if (!(htmlChain && !clean.includes('song.html') && !clean.includes('index.html'))) {
                      _context129.n = 17;
                      break;
                    }
                    _context129.n = 16;
                    return fetchKugouByChain(htmlChain[1]);
                  case 16:
                    _res8 = _context129.v;
                    if (!_res8) {
                      _context129.n = 17;
                      break;
                    }
                    return _context129.a(2, _res8);
                  case 17:
                    spM = clean.match(/special\/single\/(\d+)/);
                    if (!spM) {
                      _context129.n = 19;
                      break;
                    }
                    _context129.n = 18;
                    return fetchKugouBySpecialId(spM[1]);
                  case 18:
                    _res9 = _context129.v;
                    if (!_res9) {
                      _context129.n = 19;
                      break;
                    }
                    return _context129.a(2, _res9);
                  case 19:
                    return _context129.a(2, null);
                }
              }, _callee128);
            }));
            return _tryExtractFromUrlOrText.apply(this, arguments);
          };
          tryExtractFromUrlOrText = function _tryExtractFromUrlOrT(_x130) {
            return _tryExtractFromUrlOrText.apply(this, arguments);
          };
          if (nativeBridge.isNativeAndroid()) {
            _context130.n = 1;
            break;
          }
          return _context130.a(2, null);
        case 1:
          text = String(rawInput || '').trim();
          urlMatch = text.match(/https?:\/\/[^\s"'<>）)]+/i);
          startUrl = urlMatch ? urlMatch[0] : '';
          _context130.p = 2;
          _context130.n = 3;
          return tryExtractFromUrlOrText(startUrl || text);
        case 3:
          direct = _context130.v;
          if (!direct) {
            _context130.n = 4;
            break;
          }
          return _context130.a(2, direct);
        case 4:
          if (!startUrl) {
            _context130.n = 10;
            break;
          }
          _context130.n = 5;
          return nativeBridge.httpRequest({
            url: startUrl,
            method: 'GET',
            timeoutMs: 9500,
            headers: {
              'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
              Referer: 'https://m.kugou.com/'
            }
          });
        case 5:
          r = _context130.v;
          if (!r) {
            _context130.n = 10;
            break;
          }
          if (!(r.finalUrl && r.finalUrl !== startUrl)) {
            _context130.n = 7;
            break;
          }
          _context130.n = 6;
          return tryExtractFromUrlOrText(r.finalUrl);
        case 6:
          fromFinal = _context130.v;
          if (!fromFinal) {
            _context130.n = 7;
            break;
          }
          return _context130.a(2, fromFinal);
        case 7:
          html = String(r.body || '');
          if (!html) {
            _context130.n = 10;
            break;
          }
          _context130.n = 8;
          return tryExtractFromUrlOrText(html);
        case 8:
          fromHtml = _context130.v;
          if (!fromHtml) {
            _context130.n = 9;
            break;
          }
          return _context130.a(2, fromHtml);
        case 9:
          titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
          plTitle = titleMatch ? titleMatch[1].replace(/[-_].*酷狗.*$/i, '').trim() : '酷狗导入歌单';
          pairs = [];
          _seen = new Set();
          fnReg = /"filename"\s*:\s*"([^"]+)"/g;
          while ((m = fnReg.exec(html)) !== null && pairs.length < 100) {
            raw = m[1].replace(/\\u([0-9a-fA-F]{4})/g, function (_, h) {
              return String.fromCharCode(parseInt(h, 16));
            });
            k = normalizeMusicText(raw);
            if (raw && !_seen.has(k)) {
              _seen.add(k);
              pairs.push({
                filename: raw
              });
            }
          }
          if (!pairs.length) {
            _context130.n = 10;
            break;
          }
          tracks = buildKugouImportedTracks(pairs, plTitle, 'kghtml');
          if (!tracks.length) {
            _context130.n = 10;
            break;
          }
          hydrateMissingCovers(tracks);
          return _context130.a(2, {
            id: 'kg-' + Date.now(),
            title: plTitle,
            desc: '酷狗分享页真实导入 · 共 ' + tracks.length + ' 首',
            cover: DEFAULT_TRACKS[1].cover,
            tracks: tracks
          });
        case 10:
          _context130.n = 12;
          break;
        case 11:
          _context130.p = 11;
          _t100 = _context130.v;
        case 12:
          return _context130.a(2, null);
      }
    }, _callee129, null, [[2, 11]]);
  }));
  return _fetchKugouSharePlaylist.apply(this, arguments);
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
  if (typeof collapseAllSettingsAccordions === 'function') {
    collapseAllSettingsAccordions();
  }
  document.getElementById('globalDrawerBackdrop').classList.remove('open');
  document.getElementById('queueDrawer').classList.remove('open');
  document.getElementById('pluginInstallDrawer').classList.remove('open');
  var accMgrEl = document.getElementById('accountManagerDrawer');
  if (accMgrEl) accMgrEl.classList.remove('open');
  var persEl = document.getElementById('personalizeDrawer');
  if (persEl) persEl.classList.remove('open');
  var sysCapEl = document.getElementById('systemCapDrawer');
  if (sysCapEl) sysCapEl.classList.remove('open');
  document.getElementById('accountLoginDrawer').classList.remove('open');
  document.getElementById('rightSettingsDrawer').classList.remove('open');
  var aboutEl = document.getElementById('aboutUpdateDrawer');
  if (aboutEl) aboutEl.classList.remove('open');
  var impEl = document.getElementById('importPlaylistDrawer');
  if (impEl) impEl.classList.remove('open');
  var moreEl = document.getElementById('moreActionDrawer');
  if (moreEl) moreEl.classList.remove('open');
  var sleepEl = document.getElementById('sleepTimerDrawer');
  if (sleepEl) sleepEl.classList.remove('open');
  var qEl = document.getElementById('qualitySourceDrawer');
  if (qEl) qEl.classList.remove('open');
  var wpEl = document.getElementById('wallpaperStudioDrawer');
  if (wpEl) wpEl.classList.remove('open');
  var cpEl = document.getElementById('createPlaylistDrawer');
  if (cpEl) cpEl.classList.remove('open');
  var apEl = document.getElementById('addToPlaylistDrawer');
  if (apEl) apEl.classList.remove('open');
  var pmEl = document.getElementById('playlistManageDrawer');
  if (pmEl) pmEl.classList.remove('open');
  var oiEl = document.getElementById('originIslandGuideDrawer');
  if (oiEl) oiEl.classList.remove('open');
  document.getElementById('fullPlayerOverlay').classList.remove('recessed');
}
function openGithubFeedback() {
  closeAllDrawers();
  nativeBridge.haptic('click');
  nativeBridge.openExternalUrl('https://github.com/lanhuanjin/Joe/issues');
}

/* 免 VPN 本地 APK 更新（选取手机本地收到的 JoeFree.apk 一键覆盖升级） */
function startLocalApkUpdate() {
  return _startLocalApkUpdate.apply(this, arguments);
}
function _startLocalApkUpdate() {
  _startLocalApkUpdate = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee130() {
    var res, _t101;
    return _regenerator().w(function (_context131) {
      while (1) switch (_context131.p = _context131.n) {
        case 0:
          nativeBridge.haptic('click');
          persistUserVault();
          if (nativeBridge.isNativeAndroid()) {
            _context131.n = 1;
            break;
          }
          showMiniNotice('请在安卓手机 App 内使用本地安装包更新');
          return _context131.a(2);
        case 1:
          _context131.p = 1;
          _context131.n = 2;
          return nativeBridge.pickAndInstallLocalApk();
        case 2:
          res = _context131.v;
          if (!(!res || res.cancelled)) {
            _context131.n = 3;
            break;
          }
          return _context131.a(2);
        case 3:
          if (res.needPermission) {
            setUpdateStatusUI('需要安装权限', '请在系统设置中允许 JoeFree 安装未知应用，开启后回来再点一次即可本地更新。', 'err');
            showMiniNotice('请先允许 JoeFree 安装应用更新');
          } else if (res.startedInstall) {
            setUpdateStatusUI('已唤起本地安装', '本地 APK 校验通过，请在系统弹窗中点击「更新 / 安装」即可无损覆盖升级。', 'ok');
            showMiniNotice('正在调起系统安装器覆盖更新...');
          }
          _context131.n = 5;
          break;
        case 4:
          _context131.p = 4;
          _t101 = _context131.v;
          showMiniNotice('本地更新失败：' + (_t101 && _t101.message ? _t101.message : '请选择正确的 APK 文件'));
        case 5:
          return _context131.a(2);
      }
    }, _callee130, null, [[1, 4]]);
  }));
  return _startLocalApkUpdate.apply(this, arguments);
}
/* QQ 音乐公开歌单真实解析（支持粘贴 y.qq.com 歌单链接或数字 ID） */
function fetchQqPlaylistById(_x121) {
  return _fetchQqPlaylistById.apply(this, arguments);
}
function _fetchQqPlaylistById() {
  _fetchQqPlaylistById = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee131(disstid) {
    var url, r, cd, tracks;
    return _regenerator().w(function (_context132) {
      while (1) switch (_context132.n) {
        case 0:
          url = 'https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlysong=0&disstid=' + encodeURIComponent(disstid) + '&format=json';
          _context132.n = 1;
          return smartFetchJson(url, 8500, {
            Referer: 'https://y.qq.com/'
          });
        case 1:
          r = _context132.v;
          cd = r.ok && r.data && Array.isArray(r.data.cdlist) ? r.data.cdlist[0] : null;
          if (!(!cd || !Array.isArray(cd.songlist) || !cd.songlist.length)) {
            _context132.n = 2;
            break;
          }
          return _context132.a(2, null);
        case 2:
          tracks = cd.songlist.slice(0, 1000).filter(function (s) {
            return s && s.songname;
          }).map(function (s) {
            var singer = Array.isArray(s.singer) ? s.singer.map(function (a) {
              return a.name;
            }).filter(Boolean).join('/') : '未知歌手';
            var cover = s.albummid ? 'https://y.gtimg.cn/music/photo_new/T002R500x500M000' + s.albummid + '.jpg' : DEFAULT_TRACKS[1].cover;
            var sec = Number(s.interval || 210);
            return {
              id: 'qq-' + (s.songid || s.songmid),
              title: s.songname,
              artist: singer,
              album: s.albumname || '',
              cover: cover,
              tint: '#10b981',
              source: 'QQ音乐歌单导入',
              provider: 'tencent',
              providerTrackId: String(s.songid || s.songmid),
              tencentId: String(s.songid || ''),
              tencentMid: String(s.songmid || ''),
              audioUrl: '',
              searchQuery: s.songname + ' ' + singer.split('/')[0],
              duration: sec > 20 ? sec : 210,
              originDuration: sec > 20 ? sec : 210,
              isPreview: false,
              genre: /[\u4e00-\u9fa5]/.test(s.songname + singer) ? 'chinese' : 'global',
              liked: false,
              lyrics: []
            };
          });
          return _context132.a(2, {
            id: 'qq-' + disstid,
            title: String(cd.dissname || 'QQ歌单 #' + disstid).replace(/&#\d+;/g, ''),
            desc: 'QQ音乐真实导入 · 共 ' + tracks.length + ' 首',
            cover: normalizeHttpCover(cd.logo) || (tracks[0] ? tracks[0].cover : DEFAULT_TRACKS[1].cover),
            tracks: tracks
          });
      }
    }, _callee131);
  }));
  return _fetchQqPlaylistById.apply(this, arguments);
}
function openImportPlaylistDrawer() {
  closeAllDrawers();
  openBackdrop();
  var drawer = document.getElementById('importPlaylistDrawer');
  if (drawer) drawer.classList.add('open');
}
function confirmImportExternalPlaylist() {
  return _confirmImportExternalPlaylist.apply(this, arguments);
}
function _confirmImportExternalPlaylist() {
  _confirmImportExternalPlaylist = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee132() {
    var input, btn, raw, isQqLink, isKugouLink, idMatch, plId, loaded, acc, cookieStr;
    return _regenerator().w(function (_context133) {
      while (1) switch (_context133.n) {
        case 0:
          input = document.getElementById('importPlaylistInput');
          btn = document.getElementById('importPlaylistSubmitBtn');
          raw = (input ? input.value : '').trim();
          if (raw) {
            _context133.n = 1;
            break;
          }
          showMiniNotice('请先粘贴网易云或 QQ 音乐歌单链接 / 数字 ID');
          return _context133.a(2);
        case 1:
          isQqLink = /qq\.com|gtimg\.cn/i.test(raw);
          isKugouLink = /kugou\.com|酷狗|gcid_|collection_\d|global_collection_id|chain=/i.test(raw);
          idMatch = raw.match(/[?&](?:id|disstid)=(\d+)/) || raw.match(/playlist\/(\d+)/) || raw.match(/(\d{5,12})/);
          if (!(!isKugouLink && !idMatch)) {
            _context133.n = 2;
            break;
          }
          showMiniNotice('未识别到有效歌单链接或酷狗码，请复制网易云 / QQ / 酷狗概念版分享链接或酷狗码');
          return _context133.a(2);
        case 2:
          plId = idMatch ? idMatch[1] : '';
          if (btn) btn.textContent = '正在拉取真实歌单曲目...';
          loaded = null;
          if (!isKugouLink) {
            _context133.n = 7;
            break;
          }
          if (!/https?:\/\/|gcid_|collection_\d|chain=/i.test(raw)) {
            _context133.n = 4;
            break;
          }
          _context133.n = 3;
          return fetchKugouSharePlaylist(raw);
        case 3:
          loaded = _context133.v;
        case 4:
          if (loaded) {
            _context133.n = 6;
            break;
          }
          _context133.n = 5;
          return fetchKugouCodePlaylist(raw);
        case 5:
          loaded = _context133.v;
        case 6:
          _context133.n = 14;
          break;
        case 7:
          if (!isQqLink) {
            _context133.n = 9;
            break;
          }
          _context133.n = 8;
          return fetchQqPlaylistById(plId);
        case 8:
          loaded = _context133.v;
          _context133.n = 14;
          break;
        case 9:
          // 纯数字依次智能尝试：网易云歌单 -> QQ 音乐歌单 -> 酷狗码歌单
          acc = state.accounts.find(function (a) {
            return a.id === 'netease' && a.connected && a.localToken;
          });
          cookieStr = acc ? acc.localToken.includes('=') ? acc.localToken : 'MUSIC_U=' + acc.localToken : '';
          _context133.n = 10;
          return fetchNeteasePlaylistById(plId, cookieStr, 1000);
        case 10:
          loaded = _context133.v;
          if (loaded) {
            _context133.n = 12;
            break;
          }
          _context133.n = 11;
          return fetchQqPlaylistById(plId);
        case 11:
          loaded = _context133.v;
        case 12:
          if (loaded) {
            _context133.n = 14;
            break;
          }
          _context133.n = 13;
          return fetchKugouCodePlaylist(plId);
        case 13:
          loaded = _context133.v;
        case 14:
          if (btn) btn.textContent = '立即解析并永久导入';
          if (!(!loaded || !loaded.tracks || !loaded.tracks.length)) {
            _context133.n = 15;
            break;
          }
          if (isKugouLink || /^\d{5,12}$/.test(raw) && !isQqLink) {
            showMiniNotice('拉取失败：若填的是「酷狗个人号/UID」无法无授权读取，请改用酷狗概念版扫码登录或粘贴歌单分享链接/酷狗码');
          } else {
            showMiniNotice('拉取失败（请确认该歌单设为公开，或先连接对应账号）');
          }
          return _context133.a(2);
        case 15:
          state.importedPlaylists = (state.importedPlaylists || []).filter(function (p) {
            return String(p.id) !== String(loaded.id);
          });
          state.importedPlaylists.unshift({
            id: loaded.id,
            title: loaded.title,
            desc: loaded.desc,
            badge: isKugouLink ? '酷狗导入' : isQqLink ? 'QQ音乐导入' : '导入歌单',
            cover: loaded.cover,
            tint: isKugouLink ? '#00a8ff' : isQqLink ? '#10b981' : '#fa233b',
            tracks: loaded.tracks
          });
          persistUserVault();
          if (input) input.value = '';
          closeAllDrawers();
          renderAllLists();
          showMiniNotice('成功永久导入「' + loaded.title + '」(' + loaded.tracks.length + ' 首真歌)');
          switchTab(2);
          setTimeout(function () {
            return openPlaylistDetail('imported-' + loaded.id);
          }, 180);
        case 16:
          return _context133.a(2);
      }
    }, _callee132);
  }));
  return _confirmImportExternalPlaylist.apply(this, arguments);
}
/* =========================================================================
   GitHub Release 静态 Manifest (version.json) 自动检查更新 & 应用内一键覆盖升级
   ========================================================================= */
var GITHUB_VERSION_MANIFESTS = ['https://github.com/lanhuanjin/Joe/releases/latest/download/version.json', 'https://gh-proxy.com/https://github.com/lanhuanjin/Joe/releases/latest/download/version.json', 'https://ghfast.top/https://github.com/lanhuanjin/Joe/releases/latest/download/version.json'];
var GITHUB_DEFAULT_APK_URL = 'https://github.com/lanhuanjin/Joe/releases/latest/download/JoeFree.apk';
var latestRemoteRelease = null;
var autoUpdateDownloading = false;
function syncLocalVersionLabels() {
  return _syncLocalVersionLabels.apply(this, arguments);
}
function _syncLocalVersionLabels() {
  _syncLocalVersionLabels = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee133() {
    var info, badge, localTxt;
    return _regenerator().w(function (_context134) {
      while (1) switch (_context134.n) {
        case 0:
          _context134.n = 1;
          return nativeBridge.getAppVersion();
        case 1:
          info = _context134.v;
          badge = document.getElementById('aboutVersionBadge');
          localTxt = document.getElementById('aboutLocalVerText');
          if (badge) badge.textContent = 'V' + info.versionName;
          if (localTxt) localTxt.textContent = '当前版本 V' + info.versionName + ' (Build ' + info.versionCode + ')';
          return _context134.a(2, info);
      }
    }, _callee133);
  }));
  return _syncLocalVersionLabels.apply(this, arguments);
}
function setUpdateStatusUI(badgeText, detailText, tone) {
  var badge = document.getElementById('updateStatusBadge');
  var detail = document.getElementById('updateDetailText');
  if (detail && detailText != null) detail.textContent = detailText;
  if (!badge) return;
  badge.textContent = badgeText;
  if (tone === 'ok') {
    badge.style.background = 'rgba(16, 185, 129, 0.18)';
    badge.style.color = '#34d399';
  } else if (tone === 'new') {
    badge.style.background = 'rgba(250, 35, 59, 0.18)';
    badge.style.color = '#fb7185';
  } else if (tone === 'err') {
    badge.style.background = 'rgba(245, 158, 11, 0.18)';
    badge.style.color = '#fbbf24';
  } else {
    badge.style.background = 'rgba(56, 189, 248, 0.15)';
    badge.style.color = '#38bdf8';
  }
}
function openAboutUpdateDrawer() {
  closeAllDrawers();
  openBackdrop();
  var drawer = document.getElementById('aboutUpdateDrawer');
  if (drawer) drawer.classList.add('open');
  checkGithubUpdate(false);
}
function checkGithubUpdate(_x122) {
  return _checkGithubUpdate.apply(this, arguments);
}
function _checkGithubUpdate() {
  _checkGithubUpdate = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee134(manual) {
    var local, btn, manifest, i, r, remoteCode, remoteName, buildTag, hasNewer;
    return _regenerator().w(function (_context135) {
      while (1) switch (_context135.n) {
        case 0:
          _context135.n = 1;
          return syncLocalVersionLabels();
        case 1:
          local = _context135.v;
          btn = document.getElementById('startAutoUpdateBtn');
          setUpdateStatusUI('正在检查...', '正在从 GitHub Release 拉取最新版本号...', 'info');
          manifest = null;
          i = 0;
        case 2:
          if (!(i < GITHUB_VERSION_MANIFESTS.length)) {
            _context135.n = 5;
            break;
          }
          _context135.n = 3;
          return smartFetchJson(GITHUB_VERSION_MANIFESTS[i] + '?t=' + Date.now(), 7500);
        case 3:
          r = _context135.v;
          if (!(r.ok && r.data && (r.data.versionCode || r.data.versionName))) {
            _context135.n = 4;
            break;
          }
          manifest = r.data;
          return _context135.a(3, 5);
        case 4:
          i++;
          _context135.n = 2;
          break;
        case 5:
          if (manifest) {
            _context135.n = 6;
            break;
          }
          latestRemoteRelease = {
            apkUrl: GITHUB_DEFAULT_APK_URL
          };
          setUpdateStatusUI('检查受限', '无法读取版本清单，但你仍可直接点击「立即下载并更新」拉取 GitHub 最新 JoeFree.apk。', 'err');
          if (btn) btn.textContent = '直接下载最新版';
          return _context135.a(2);
        case 6:
          latestRemoteRelease = manifest;
          remoteCode = Number(manifest.versionCode || 0);
          remoteName = String(manifest.versionName || '1.0.5');
          buildTag = manifest.buildNumber ? ' · 构建 #' + manifest.buildNumber : '';
          hasNewer = remoteCode > local.versionCode;
          if (hasNewer) {
            setUpdateStatusUI('发现新版 V' + remoteName, '检测到新版本 V' + remoteName + buildTag + '，支持应用内一键下载并直接覆盖安装（无需卸载旧版，歌单与登录记录完整保留）。', 'new');
            if (btn) btn.textContent = '立即更新 V' + remoteName;
          } else {
            setUpdateStatusUI('已是最新版 ✓', '当前 V' + local.versionName + ' 已与 GitHub 云端（V' + remoteName + buildTag + '）同步。如需重装也可点击右侧按钮重新拉取。', 'ok');
            if (btn) btn.textContent = '重新下载最新版';
            if (manual) showMiniNotice('当前已是最新版本 V' + local.versionName);
          }
        case 7:
          return _context135.a(2);
      }
    }, _callee134);
  }));
  return _checkGithubUpdate.apply(this, arguments);
}
function startAutoDownloadUpdate() {
  return _startAutoDownloadUpdate.apply(this, arguments);
}
function _startAutoDownloadUpdate() {
  _startAutoDownloadUpdate = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee135() {
    var apkUrl, btn, progWrap, progFill, progStage, progPct, res, _t102;
    return _regenerator().w(function (_context136) {
      while (1) switch (_context136.p = _context136.n) {
        case 0:
          if (!autoUpdateDownloading) {
            _context136.n = 1;
            break;
          }
          return _context136.a(2);
        case 1:
          persistUserVault();
          apkUrl = latestRemoteRelease && latestRemoteRelease.apkUrl || GITHUB_DEFAULT_APK_URL;
          if (nativeBridge.isNativeAndroid()) {
            _context136.n = 2;
            break;
          }
          showMiniNotice('正在浏览器打开 GitHub Releases 最新安装包...');
          try {
            window.open('https://github.com/lanhuanjin/Joe/releases/latest', '_blank');
          } catch (_) {}
          return _context136.a(2);
        case 2:
          autoUpdateDownloading = true;
          btn = document.getElementById('startAutoUpdateBtn');
          progWrap = document.getElementById('updateProgressWrap');
          progFill = document.getElementById('updateProgressFill');
          progStage = document.getElementById('updateProgressStage');
          progPct = document.getElementById('updateProgressPct');
          if (progWrap) progWrap.classList.remove('hidden');
          if (progFill) progFill.style.width = '4%';
          if (progStage) progStage.textContent = '正在连接下载源...';
          if (progPct) progPct.textContent = '0%';
          if (btn) btn.textContent = '下载中...';
          _context136.p = 3;
          _context136.n = 4;
          return nativeBridge.downloadAndInstallApk(apkUrl);
        case 4:
          res = _context136.v;
          if (res && res.needPermission) {
            setUpdateStatusUI('需要安装权限', '请在系统设置中开启「允许 JoeFree 安装未知应用」，开启后返回再点一次即可自动更新。', 'err');
            showMiniNotice('请先允许 JoeFree 安装应用更新');
          } else if (res && res.startedInstall) {
            setUpdateStatusUI('已唤起安装', '安装包已就绪，请在系统弹窗中点击「更新 / 安装」即可无缝升级。', 'ok');
            showMiniNotice('已下载完成，正在调起安装...');
          }
          _context136.n = 6;
          break;
        case 5:
          _context136.p = 5;
          _t102 = _context136.v;
          setUpdateStatusUI('下载失败', '下载受阻（' + (_t102 && _t102.message ? _t102.message : '网络波动') + '），可稍后重试。', 'err');
          showMiniNotice('自动下载失败，请稍后重试');
        case 6:
          _context136.p = 6;
          autoUpdateDownloading = false;
          if (btn) btn.textContent = '立即下载并更新';
          return _context136.f(6);
        case 7:
          return _context136.a(2);
      }
    }, _callee135, null, [[3, 5, 6, 7]]);
  }));
  return _startAutoDownloadUpdate.apply(this, arguments);
}
function openQueueDrawer() {
  resetRootScrollOffsets();
  closeUtilityPopovers();
  renderQueueDrawerList();
  openBackdrop();
  var drawer = document.getElementById('queueDrawer');
  if (drawer) drawer.classList.add('open');
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
  // 使用容器局部 scrollTo 定位（彻底告别 scrollIntoView 拖动整个根视口卡出屏幕的元凶！）
  requestAnimationFrame(function () {
    locateTrackInQueueDrawer(true);
    resetRootScrollOffsets();
  });
}

/* =========================================================================
   智能磁吸「↑ / ↓ 定位当前播放歌曲」+ 滚动时底栏自动收拢腾出视野（Apple Music + 网易云优点融合超越版）
   ========================================================================= */
function getActiveScrollContainerAndRow() {
  var cur = state.queue && state.queue[state.currentIndex];
  if (!cur || !cur.id) return {
    container: null,
    row: null
  };
  var container = null;
  if (state.activePlaylistDetail) {
    container = document.querySelector('#playlistDetailPage .playlist-detail-scroll');
  } else {
    container = document.getElementById('mainScrollArea');
  }
  if (!container) return {
    container: null,
    row: null
  };
  var activeScope = state.activePlaylistDetail ? document.getElementById('plDetailTrackList') : document.querySelector('.tab-page.active');
  if (!activeScope) return {
    container: container,
    row: null
  };
  var safeId = String(cur.id).replace(/"/g, '\\"');
  var row = activeScope.querySelector('[data-track-id="' + safeId + '"]');
  return {
    container: container,
    row: row
  };
}
var locateAlignSettleTimer = null;
function syncLocateFabColumnAlignment() {
  var fab = document.getElementById('locatePlayingFab');
  var queueBtn = document.getElementById('miniQueueBtn');
  var appRoot = document.getElementById('appRoot');
  if (!fab || !queueBtn || !appRoot) return;
  var appRect = appRoot.getBoundingClientRect();
  var qRect = queueBtn.getBoundingClientRect();
  if (appRect.width < 120 || qRect.width < 10) return;
  var borderX = Math.max(0, (appRect.width - appRoot.clientWidth) / 2);
  var innerRight = appRect.right - borderX;
  var fabW = fab.offsetWidth || 36;
  var qCenterX = qRect.left + qRect.width / 2;
  var targetRight = Math.max(10, Math.round((innerRight - qCenterX - fabW / 2) * 10) / 10);
  fab.style.right = targetRight + 'px';
}
function scheduleLocateFabAlignSettle() {
  syncLocateFabColumnAlignment();
  if (locateAlignSettleTimer) clearTimeout(locateAlignSettleTimer);
  locateAlignSettleTimer = setTimeout(function () {
    locateAlignSettleTimer = null;
    syncLocateFabColumnAlignment();
  }, 360);
}
function updateLocatePlayingFab() {
  var fab = document.getElementById('locatePlayingFab');
  if (!fab) return;
  if (state.fullPlayerOpen || state.subReaderOpen) {
    fab.classList.remove('visible');
    return;
  }
  var res = getActiveScrollContainerAndRow();
  if (!res.container || !res.row) {
    fab.classList.remove('visible');
    return;
  }
  var cRect = res.container.getBoundingClientRect();
  var rRect = res.row.getBoundingClientRect();
  var topBound = cRect.top + 8;
  var bottomBound = cRect.bottom - 140;
  var inView = rRect.bottom > topBound && rRect.top < bottomBound;
  if (inView) {
    fab.classList.remove('visible');
  } else {
    scheduleLocateFabAlignSettle();
    fab.classList.toggle('dir-down', rRect.top >= topBound);
    fab.classList.toggle('is-playing', !!state.isPlaying);
    fab.classList.add('visible');
  }
}

/* 全屏播放页大黑胶左右拖拽切歌（像真正拨动唱片封套一样顺手，轻触仍进歌词模式） */
(function initFullVinylSwipe() {
  var carrier = document.getElementById('fullVinylCarrier');
  if (!carrier) return;
  var sx = 0;
  var sy = 0;
  var dx = 0;
  var active = false;
  var horizontalLock = false;
  carrier.addEventListener('pointerdown', function (e) {
    if (!state.fullPlayerOpen || state.lyricsViewOpen) return;
    sx = e.clientX;
    sy = e.clientY;
    dx = 0;
    active = true;
    horizontalLock = false;
  });
  carrier.addEventListener('pointermove', function (e) {
    if (!active) return;
    var mx = e.clientX - sx;
    var my = e.clientY - sy;
    if (!horizontalLock) {
      if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.35) {
        horizontalLock = true;
        carrier.classList.add('no-anim');
        try {
          carrier.setPointerCapture(e.pointerId);
        } catch (_) {}
      } else if (Math.abs(my) > 14) {
        active = false;
        return;
      } else {
        return;
      }
    }
    dx = mx;
    var damp = mx * 0.85;
    var rot = damp * 0.065;
    var sc = Math.max(0.88, 1 - Math.abs(damp) / 900);
    carrier.style.transform = 'translate3d(' + damp.toFixed(1) + 'px, 0, 0) rotate(' + rot.toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
  });
  var endSwipe = function endSwipe(e) {
    if (!active) return;
    active = false;
    if (!horizontalLock) return;
    horizontalLock = false;
    carrier.classList.remove('no-anim');
    carrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
    if (e && Math.abs(dx) > 58) {
      carrier.dataset.swipedAt = String(Date.now());
      nativeBridge.haptic('tick');
      if (dx < 0) playNextTrack(true);else playPrevTrack();
    }
    dx = 0;
  };
  carrier.addEventListener('pointerup', endSwipe);
  carrier.addEventListener('pointercancel', endSwipe);
  carrier.addEventListener('click', function (e) {
    var swipedAt = Number(carrier.dataset.swipedAt || 0);
    if (swipedAt && Date.now() - swipedAt < 320) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
})();
function flashLocatedRow(row) {
  if (!row) return;
  row.classList.remove('locate-flash');
  void row.offsetWidth;
  row.classList.add('locate-flash');
  setTimeout(function () {
    row.classList.remove('locate-flash');
  }, 1550);
}
function locateCurrentPlayingTrack() {
  nativeBridge.haptic('tick');
  var res = getActiveScrollContainerAndRow();
  if (!res.row || !res.container) {
    showMiniNotice('当前播放歌曲不在当前列表中');
    return;
  }
  scrollChildToCenter(res.container, res.row, true);
  flashLocatedRow(res.row);
  setTimeout(updateLocatePlayingFab, 380);
}
function locateTrackInQueueDrawer(silent) {
  var box = document.getElementById('queueListContainer');
  if (!box) return;
  var row = box.querySelector('[data-queue-idx="' + state.currentIndex + '"]');
  if (!row) return;
  scrollChildToCenter(box, row, !silent);
  if (!silent) {
    nativeBridge.haptic('tick');
    flashLocatedRow(row);
  }
}
function syncCollapsedTabIcon() {
  // 折叠态左侧圆标统一为 JoeFree 音乐库三层专辑图标（纯图标无文字）
}
function handleCollapsedLibraryTap() {
  nativeBridge.haptic('tick');
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.classList.remove('pills-scrolled-down');
  if (state.activeTab !== 2) {
    handleNavTabTap(2);
  }
}
function expandScrolledDock() {
  nativeBridge.haptic('tick');
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.classList.remove('pills-scrolled-down');
}
function openSearchFromCollapsed() {
  nativeBridge.haptic('tick');
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.classList.remove('pills-scrolled-down');
  handleNavTabTap(1);
}
function openFullPlayerFromCollapsed() {
  nativeBridge.haptic('tick');
  openFullPlayer();
}
(function initScrollCollapseAndLocator() {
  var appRoot = document.getElementById('appRoot');
  var scrollers = [document.getElementById('mainScrollArea'), document.querySelector('#playlistDetailPage .playlist-detail-scroll')].filter(Boolean);

  // 带方向滞后累积 + 触底弹性防误触 + 240ms 状态冷却锁的 120Hz 零抖动滚动折叠状态机
  var lastSwitchTs = 0;
  scrollers.forEach(function (sc) {
    var lastTop = sc.scrollTop || 0;
    var accumDown = 0;
    var accumUp = 0;
    var rafId = null;
    sc.addEventListener('scroll', function () {
      if (rafId) return;
      rafId = requestAnimationFrame(function () {
        rafId = null;
        var curTop = sc.scrollTop || 0;
        var delta = curTop - lastTop;
        var maxScroll = Math.max(0, (sc.scrollHeight || 0) - (sc.clientHeight || 0));
        var nearBottomBounce = maxScroll > 40 && curTop >= maxScroll - 14;
        var now = performance.now();
        if (appRoot && !state.fullPlayerOpen && !(state.activeTab === 1 && !state.activePlaylistDetail)) {
          if (curTop <= 20) {
            accumDown = 0;
            accumUp = 0;
            if (appRoot.classList.contains('pills-scrolled-down')) {
              appRoot.classList.remove('pills-scrolled-down');
              lastSwitchTs = now;
            }
          } else if (Math.abs(delta) >= 2 && !nearBottomBounce) {
            if (delta > 0) {
              accumDown += delta;
              accumUp = 0;
              if (accumDown >= 34 && curTop > 44 && now - lastSwitchTs > 240) {
                if (!appRoot.classList.contains('pills-scrolled-down')) {
                  appRoot.classList.add('pills-scrolled-down');
                  lastSwitchTs = now;
                }
                accumDown = 0;
              }
            } else {
              accumUp += -delta;
              accumDown = 0;
              if (accumUp >= 26 && now - lastSwitchTs > 240) {
                if (appRoot.classList.contains('pills-scrolled-down')) {
                  appRoot.classList.remove('pills-scrolled-down');
                  lastSwitchTs = now;
                }
                accumUp = 0;
              }
            }
          }
        }
        lastTop = curTop;
        updateLocatePlayingFab();
      });
    }, {
      passive: true
    });
  });
})();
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
  refreshOriginOsNativeIslandStatus();
  refreshBatteryOptStatus();
  openBackdrop();
  document.getElementById('rightSettingsDrawer').classList.add('open');
}
['queueDrawer', 'pluginInstallDrawer', 'accountManagerDrawer', 'accountLoginDrawer', 'personalizeDrawer', 'systemCapDrawer', 'aboutUpdateDrawer', 'importPlaylistDrawer', 'moreActionDrawer', 'sleepTimerDrawer', 'qualitySourceDrawer', 'originIslandGuideDrawer'].forEach(function (id) {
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

/* 设置折叠面板 5 秒无操作自动收起（租约续期机制：在面板内点击切换任意开关立即重置 5s 倒计时，绝不打断操作） */
var SETTINGS_ACCORDION_IDLE_MS = 5000;
var settingsAccordionTimers = {};
function clearSettingsAccordionTimer(key) {
  if (settingsAccordionTimers[key]) {
    clearTimeout(settingsAccordionTimers[key]);
    settingsAccordionTimers[key] = null;
  }
}
function collapseSettingsAccordion(key) {
  clearSettingsAccordionTimer(key);
  var body = document.getElementById('accBody-' + key);
  var arrow = document.getElementById('accArrow-' + key);
  if (body) body.classList.remove('open');
  if (arrow) arrow.style.transform = 'rotate(0deg)';
}
function collapseAllSettingsAccordions() {
  ['theme', 'fps'].forEach(function (k) {
    return collapseSettingsAccordion(k);
  });
}
function refreshSettingsAccordionTimer(key) {
  clearSettingsAccordionTimer(key);
  var body = document.getElementById('accBody-' + key);
  if (!body || !body.classList.contains('open')) return;
  settingsAccordionTimers[key] = setTimeout(function () {
    collapseSettingsAccordion(key);
  }, SETTINGS_ACCORDION_IDLE_MS);
}
function toggleSettingsAccordion(key) {
  var body = document.getElementById('accBody-' + key);
  var arrow = document.getElementById('accArrow-' + key);
  if (!body) return;
  var isOpen = body.classList.toggle('open');
  if (arrow) {
    arrow.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
  }
  if (isOpen) {
    refreshSettingsAccordionTimer(key);
  } else {
    clearSettingsAccordionTimer(key);
  }
}
(function initSettingsAccordionIdleRenew() {
  ['theme', 'fps'].forEach(function (key) {
    var body = document.getElementById('accBody-' + key);
    if (!body) return;
    ['pointerdown', 'click', 'change', 'input'].forEach(function (evt) {
      body.addEventListener(evt, function () {
        return refreshSettingsAccordionTimer(key);
      }, {
        passive: true
      });
    });
  });
})();
function applyThemeMetaAndDom(targetTheme) {
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-theme', targetTheme);
  var ts = document.getElementById('settingsThemeSummary');
  if (ts) ts.textContent = targetTheme === 'light' ? '浅色' : '深色';
  var schemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (schemeMeta) schemeMeta.content = targetTheme;
  var themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) themeColorMeta.content = targetTheme === 'light' ? '#f3f5fa' : '#0d0e13';
  try {
    nativeBridge.setSystemBarTheme(targetTheme === 'light');
  } catch (_) {}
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

/* =========================================================================
   自定义壁纸裁剪 + 缩放 + 模糊度 + 暗角遮罩实时编辑器（持久化不丢失）
   ========================================================================= */
var wpStudio = {
  rawDataUrl: '',
  imgEl: null,
  offsetX: 0,
  offsetY: 0,
  scale: 100,
  blur: 6,
  dim: 45
};
function applyWallpaperCssSettings(dataUrl, blurPx, dimPct) {
  var layer = document.getElementById('customWallpaperLayer');
  if (!layer) return;
  if (dataUrl) {
    layer.style.backgroundImage = 'url("' + dataUrl + '")';
    layer.classList.add('active');
    document.documentElement.style.setProperty('--wallpaper-blur', (Number(blurPx) || 0) + 'px');
    var alpha = Math.max(0.1, Math.min(0.85, (Number(dimPct) || 45) / 100)).toFixed(2);
    var veilColor = state.theme === 'light' ? 'rgba(244, 246, 251, ' + alpha + ')' : 'rgba(10, 11, 16, ' + alpha + ')';
    var veil = layer.querySelector('.custom-wallpaper-veil');
    if (veil) veil.style.background = veilColor;
    var clearBtn = document.getElementById('clearWallpaperBtn');
    if (clearBtn) clearBtn.classList.remove('hidden');
  }
}
function handleWallpaperFile(e) {
  var file = e.target && e.target.files && e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function () {
    var dataUrl = String(reader.result || '');
    if (!dataUrl) return;
    wpStudio.rawDataUrl = dataUrl;
    wpStudio.offsetX = 0;
    wpStudio.offsetY = 0;
    wpStudio.scale = 100;
    wpStudio.blur = 6;
    wpStudio.dim = 45;
    var previewImg = document.getElementById('wpCropPreviewImg');
    if (previewImg) {
      previewImg.onload = function () {
        wpStudio.imgEl = previewImg;
        updateWallpaperStudioPreview();
      };
      previewImg.src = dataUrl;
    }
    var sSlider = document.getElementById('wpScaleSlider');
    var bSlider = document.getElementById('wpBlurSlider');
    var dSlider = document.getElementById('wpDimSlider');
    if (sSlider) sSlider.value = '100';
    if (bSlider) bSlider.value = '6';
    if (dSlider) dSlider.value = '45';
    closeAllDrawers();
    openBackdrop();
    var drawer = document.getElementById('wallpaperStudioDrawer');
    if (drawer) drawer.classList.add('open');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}
function updateWallpaperStudioPreview() {
  var sSlider = document.getElementById('wpScaleSlider');
  var bSlider = document.getElementById('wpBlurSlider');
  var dSlider = document.getElementById('wpDimSlider');
  wpStudio.scale = Number(sSlider ? sSlider.value : 100);
  wpStudio.blur = Number(bSlider ? bSlider.value : 6);
  wpStudio.dim = Number(dSlider ? dSlider.value : 45);
  var sVal = document.getElementById('wpScaleVal');
  var bVal = document.getElementById('wpBlurVal');
  var dVal = document.getElementById('wpDimVal');
  if (sVal) sVal.textContent = wpStudio.scale + '%';
  if (bVal) bVal.textContent = wpStudio.blur + 'px';
  if (dVal) dVal.textContent = wpStudio.dim + '%';
  var img = document.getElementById('wpCropPreviewImg');
  var vp = document.getElementById('wpCropViewport');
  var veil = document.getElementById('wpCropPreviewVeil');
  if (img && vp && img.naturalWidth && img.naturalHeight) {
    var vpW = vp.clientWidth || 166;
    var vpH = vp.clientHeight || 300;
    var baseScale = Math.max(vpW / img.naturalWidth, vpH / img.naturalHeight);
    var drawW = img.naturalWidth * baseScale * (wpStudio.scale / 100);
    var drawH = img.naturalHeight * baseScale * (wpStudio.scale / 100);
    var maxOffX = Math.max(0, (drawW - vpW) / 2);
    var maxOffY = Math.max(0, (drawH - vpH) / 2);
    wpStudio.offsetX = Math.max(-maxOffX, Math.min(maxOffX, wpStudio.offsetX));
    wpStudio.offsetY = Math.max(-maxOffY, Math.min(maxOffY, wpStudio.offsetY));
    img.style.width = drawW.toFixed(1) + 'px';
    img.style.height = drawH.toFixed(1) + 'px';
    img.style.transform = 'translate(calc(-50% + ' + wpStudio.offsetX.toFixed(1) + 'px), calc(-50% + ' + wpStudio.offsetY.toFixed(1) + 'px))';
  }
  if (veil) {
    veil.style.backdropFilter = 'blur(' + wpStudio.blur + 'px)';
    veil.style.webkitBackdropFilter = 'blur(' + wpStudio.blur + 'px)';
    veil.style.background = 'rgba(10, 11, 16, ' + (wpStudio.dim / 100).toFixed(2) + ')';
  }
}
function resetWallpaperCrop() {
  wpStudio.offsetX = 0;
  wpStudio.offsetY = 0;
  wpStudio.scale = 100;
  wpStudio.blur = 6;
  wpStudio.dim = 45;
  var s = document.getElementById('wpScaleSlider');
  if (s) s.value = '100';
  var b = document.getElementById('wpBlurSlider');
  if (b) b.value = '6';
  var d = document.getElementById('wpDimSlider');
  if (d) d.value = '45';
  updateWallpaperStudioPreview();
}
function applyWallpaperFromStudio() {
  var img = document.getElementById('wpCropPreviewImg');
  var vp = document.getElementById('wpCropViewport');
  if (!img || !vp || !img.naturalWidth) {
    closeAllDrawers();
    return;
  }
  try {
    // 按 720×1300 高清手机纵横比将用户裁剪构图渲染为紧凑 JPEG 持久化保存
    var outW = 720;
    var outH = 1300;
    var canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    var ctx = canvas.getContext('2d');
    var vpW = vp.clientWidth || 166;
    var vpH = vp.clientHeight || 300;
    var ratio = outW / vpW;
    var baseScale = Math.max(vpW / img.naturalWidth, vpH / img.naturalHeight);
    var drawW = img.naturalWidth * baseScale * (wpStudio.scale / 100) * ratio;
    var drawH = img.naturalHeight * baseScale * (wpStudio.scale / 100) * ratio;
    var dx = (outW - drawW) / 2 + wpStudio.offsetX * ratio;
    var dy = (outH - drawH) / 2 + wpStudio.offsetY * ratio;
    ctx.fillStyle = '#0d0e13';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, dx, dy, drawW, drawH);
    var croppedDataUrl = canvas.toDataURL('image/jpeg', 0.84);
    state.customWallpaperUrl = croppedDataUrl;
    applyWallpaperCssSettings(croppedDataUrl, wpStudio.blur, wpStudio.dim);
    try {
      localStorage.setItem('joefree_wallpaper_v1', JSON.stringify({
        dataUrl: croppedDataUrl,
        blur: wpStudio.blur,
        dim: wpStudio.dim
      }));
    } catch (_) {}
    nativeBridge.haptic('click');
    closeAllDrawers();
    showMiniNotice('自定义壁纸已裁剪应用');
  } catch (_) {
    closeAllDrawers();
  }
}
(function initWallpaperCropDrag() {
  var vp = document.getElementById('wpCropViewport');
  if (!vp) return;
  var dragging = false;
  var sx = 0,
    sy = 0,
    ox = 0,
    oy = 0;
  vp.addEventListener('pointerdown', function (e) {
    dragging = true;
    sx = e.clientX;
    sy = e.clientY;
    ox = wpStudio.offsetX;
    oy = wpStudio.offsetY;
    try {
      vp.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  vp.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    wpStudio.offsetX = ox + (e.clientX - sx);
    wpStudio.offsetY = oy + (e.clientY - sy);
    updateWallpaperStudioPreview();
  });
  var end = function end() {
    dragging = false;
  };
  vp.addEventListener('pointerup', end);
  vp.addEventListener('pointercancel', end);
})();
function clearCustomWallpaper() {
  state.customWallpaperUrl = '';
  var layer = document.getElementById('customWallpaperLayer');
  if (layer) {
    layer.classList.remove('active');
    layer.style.backgroundImage = '';
  }
  var clearBtn = document.getElementById('clearWallpaperBtn');
  if (clearBtn) clearBtn.classList.add('hidden');
  try {
    localStorage.removeItem('joefree_wallpaper_v1');
  } catch (_) {}
}
function updatePersonalizeSummaryUI() {
  var sum = document.getElementById('settingsPersonalizeSummary');
  if (sum) {
    var cLabel = state.coverStyle === 'artwork' ? '封面' : '黑胶';
    var rLabel = state.playRingMode === 'hide' ? '无进度环' : '进度环';
    sum.textContent = cLabel + ' · ' + rLabel;
  }
  var specSw = document.getElementById('personalizeSpectrumSwitch');
  if (specSw) {
    var on = !!state.lyricsSpectrumEnabled;
    specSw.classList.toggle('on', on);
    specSw.setAttribute('aria-checked', on ? 'true' : 'false');
  }
}
function selectCoverStyle(style, silent) {
  var target = style === 'artwork' ? 'artwork' : 'vinyl';
  state.coverStyle = target;
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-cover-style', target);
  var thumb = document.getElementById('coverStyleThumb');
  if (thumb) thumb.style.transform = 'translate3d(' + (target === 'artwork' ? '100%' : '0%') + ', 0, 0)';
  document.querySelectorAll('[data-cover-opt]').forEach(function (btn) {
    btn.classList.toggle('active', btn.getAttribute('data-cover-opt') === target);
  });
  var hint = document.getElementById('coverStyleHint');
  if (hint) hint.textContent = target === 'artwork' ? '圆角封面' : '经典黑胶';
  applyVinylSpinAngles();
  updatePersonalizeSummaryUI();
  try {
    localStorage.setItem('joefree_cover_style_v1', target);
  } catch (_) {}
  if (!silent) nativeBridge.haptic('tick');
}
function selectPlayRingMode(mode, silent) {
  var target = mode === 'hide' ? 'hide' : 'show';
  state.playRingMode = target;
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-play-ring', target);
  var thumb = document.getElementById('playRingThumb');
  if (thumb) thumb.style.transform = 'translate3d(' + (target === 'hide' ? '100%' : '0%') + ', 0, 0)';
  document.querySelectorAll('[data-ring-opt]').forEach(function (btn) {
    btn.classList.toggle('active', btn.getAttribute('data-ring-opt') === target);
  });
  var hint = document.getElementById('playRingHint');
  if (hint) hint.textContent = target === 'hide' ? '已隐藏' : '已显示';
  updatePersonalizeSummaryUI();
  try {
    localStorage.setItem('joefree_play_ring_v1', target);
  } catch (_) {}
  if (!silent) nativeBridge.haptic('tick');
}
function openPersonalizeDrawer() {
  nativeBridge.haptic('tick');
  closeAllDrawers();
  var track = state.queue && state.queue[state.currentIndex];
  if (track) {
    var pCover = document.getElementById('personalizePreviewCover');
    var pTitle = document.getElementById('personalizePreviewTitle');
    var pArtist = document.getElementById('personalizePreviewArtist');
    if (pCover && track.cover) pCover.src = track.cover;
    if (pTitle) pTitle.textContent = track.title || 'JoeFree';
    if (pArtist) pArtist.textContent = track.artist || '';
  }
  selectCoverStyle(state.coverStyle || 'vinyl', true);
  selectPlayRingMode(state.playRingMode || 'show', true);
  selectSurfaceStyle(state.surfaceStyle || 'solid', true);
  updatePersonalizeSummaryUI();
  openBackdrop();
  var drawer = document.getElementById('personalizeDrawer');
  if (drawer) drawer.classList.add('open');
}
function openSystemCapDrawer() {
  nativeBridge.haptic('tick');
  closeAllDrawers();
  try {
    refreshOriginOsNativeIslandStatus();
  } catch (_) {}
  try {
    refreshNotificationStyleUI();
  } catch (_) {}
  openBackdrop();
  var drawer = document.getElementById('systemCapDrawer');
  if (drawer) drawer.classList.add('open');
}
function selectSurfaceStyle(style, silent) {
  var target = style === 'glass' ? 'glass' : 'solid';
  state.surfaceStyle = target;
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-surface', target);
  var pHint = document.getElementById('personalizeSurfaceHint');
  if (pHint) pHint.textContent = target === 'glass' ? '液态玻璃' : '沉稳哑光';
  var pThumb = document.getElementById('personalizeSurfaceThumb');
  if (pThumb) pThumb.style.transform = 'translate3d(' + (target === 'glass' ? '100%' : '0%') + ', 0, 0)';
  document.querySelectorAll('[data-psurf-opt]').forEach(function (btn) {
    btn.classList.toggle('active', btn.getAttribute('data-psurf-opt') === target);
  });
  try {
    localStorage.setItem('joefree_surface_v1', target);
  } catch (_) {}
  if (!silent) nativeBridge.haptic('tick');
}
function selectFpsMode(mode, silent) {
  var maxBtn = document.getElementById('fpsMaxBtn');
  var hint = document.getElementById('rocketExhaustHint');
  if (!silent && mode === 'max' && state.fpsMode === 'max') {
    state.rocketExhaustOn = !state.rocketExhaustOn;
  } else {
    state.fpsMode = mode === '30' || mode === '60' || mode === 'max' ? mode : 'max';
    if (state.fpsMode === 'max' && !silent) {
      state.rocketExhaustOn = true;
    }
  }
  try {
    localStorage.setItem('joefree_fps_mode_v1', state.fpsMode);
  } catch (_) {}
  var rootEl = document.getElementById('appRoot');
  if (rootEl) rootEl.setAttribute('data-fps', state.fpsMode);
  var vs = document.getElementById('settingsVisualSummary');
  if (vs) vs.textContent = state.fpsMode === 'max' ? '最高' : state.fpsMode + 'fps';
  document.querySelectorAll('.fps-btn').forEach(function (btn) {
    btn.classList.toggle('active', btn.getAttribute('data-fps') === state.fpsMode);
  });
  if (maxBtn) {
    maxBtn.classList.toggle('exhaust-on', state.fpsMode === 'max' && state.rocketExhaustOn);
  }
  if (hint) {
    if (state.fpsMode === 'max') {
      hint.textContent = state.rocketExhaustOn ? '已解锁屏幕最高刷新率 · 再点「最高」关尾气' : '满帧高刷已启用 · 尾气已关闭';
    } else if (state.fpsMode === '60') {
      hint.textContent = '60fps 均衡丝滑 · 点击「最高」解锁原生高刷';
    } else {
      hint.textContent = '30fps 省电模式 · 已限频并降低模糊功耗';
    }
  }
  if (!silent) nativeBridge.haptic('tick');
  // 真正绑定 Android 物理屏幕 Display.Mode（90Hz/120Hz/144Hz 满帧解锁！）
  nativeBridge.setDisplayFpsMode(state.fpsMode).then(function (res) {
    if (!res || !res.appliedHz) return;
    var hz = Number(res.appliedHz || 60);
    if (vs) {
      var fpsTxt = state.fpsMode === 'max' ? hz > 65 ? hz + 'Hz 最高' : '最高' : state.fpsMode + 'fps';
      vs.textContent = fpsTxt + ' · ' + (state.surfaceStyle === 'glass' ? '玻璃' : '实体');
    }
    if (hint && state.fpsMode === 'max') {
      hint.textContent = '已解锁原生 ' + hz + 'Hz 满帧高刷 · ' + (state.rocketExhaustOn ? '再点可关尾气' : '尾气已关');
    }
  }).catch(function () {});
}
var samplePluginAlias = '';
function fillSamplePlugin(url, alias) {
  var input = document.getElementById('pluginUrlInput');
  if (input) input.value = url;
  samplePluginAlias = alias || '';
}
function switchPluginInstallTab(tab) {
  var safeTab = tab === 'file' || tab === 'paste' ? tab : 'url';
  ['url', 'file', 'paste'].forEach(function (k) {
    var btn = document.getElementById('plugTabBtn-' + k);
    var panel = document.getElementById('plugTabPanel-' + k);
    var active = k === safeTab;
    if (btn) {
      btn.style.background = active ? 'var(--contrast-btn-bg)' : 'transparent';
      btn.style.color = active ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
    }
    if (panel) panel.classList.toggle('hidden', !active);
  });
}
function triggerLocalPluginFileImport() {
  var inp = document.getElementById('localPluginFileInput');
  if (inp) inp.click();
}
function installSinglePluginCode(pName, pUrl, pVersion, code) {
  var meta = {
    id: 'net-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    name: pName || '自定义插件',
    desc: code ? '第三方音源插件 · 正在编译' : '远程插件拉取失败（网络不可达或链接失效）',
    version: pVersion || 'v1.0',
    protocol: 'musicfree',
    enabled: true,
    isCustomPlugin: true,
    url: pUrl || '',
    _code: code || ''
  };
  var activated = false;
  if (code) {
    var compiled = compileMusicFreePlugin(meta, code);
    if (compiled) {
      if (meta.protocol === 'lx') meta.desc = '洛雪 LX 音源脚本 · 已挂载高品取流';else if (meta.protocol === 'json-api') meta.desc = '自定义 JSON 接口 · 已挂载搜索与取流';else meta.desc = 'MusicFree 实时插件 · 已挂载搜索与取流';
      activated = true;
    } else {
      meta.desc = '编译未通过：' + (meta._compileError || '插件依赖不兼容');
    }
  }
  var existingIdx = state.plugins.findIndex(function (p) {
    return p.isCustomPlugin && p.name === meta.name;
  });
  if (existingIdx >= 0) {
    state.plugins[existingIdx] = meta;
  } else {
    state.plugins.unshift(meta);
  }
  return {
    meta: meta,
    activated: activated
  };
}
function handleLocalPluginFiles(_x123) {
  return _handleLocalPluginFiles.apply(this, arguments);
}
function _handleLocalPluginFiles() {
  _handleLocalPluginFiles = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee136(evt) {
    var files, activeCount, addedCount, i, file, text, baseName, parsed, _r4, r, _t103, _t104;
    return _regenerator().w(function (_context137) {
      while (1) switch (_context137.p = _context137.n) {
        case 0:
          files = Array.from(evt && evt.target && evt.target.files || []);
          if (files.length) {
            _context137.n = 1;
            break;
          }
          return _context137.a(2);
        case 1:
          activeCount = 0;
          addedCount = 0;
          i = 0;
        case 2:
          if (!(i < files.length)) {
            _context137.n = 11;
            break;
          }
          file = files[i];
          _context137.p = 3;
          _context137.n = 4;
          return file.text();
        case 4:
          text = _context137.v;
          baseName = file.name.replace(/\.(js|json|txt)$/i, '') || '本地插件';
          if (!file.name.toLowerCase().endsWith('.json')) {
            _context137.n = 8;
            break;
          }
          _context137.p = 5;
          parsed = JSON.parse(text);
          if (!(parsed && parsed.searchUrl)) {
            _context137.n = 6;
            break;
          }
          _r4 = installSinglePluginCode(parsed.name || baseName, 'local://' + file.name, parsed.version || 'v1.0', text);
          addedCount++;
          if (_r4.activated) activeCount++;
          return _context137.a(3, 10);
        case 6:
          _context137.n = 8;
          break;
        case 7:
          _context137.p = 7;
          _t103 = _context137.v;
        case 8:
          r = installSinglePluginCode(baseName, 'local://' + file.name, 'v1.0', text);
          addedCount++;
          if (r.activated) activeCount++;
          _context137.n = 10;
          break;
        case 9:
          _context137.p = 9;
          _t104 = _context137.v;
        case 10:
          i++;
          _context137.n = 2;
          break;
        case 11:
          if (evt && evt.target) evt.target.value = '';
          persistCustomPluginsToLocal();
          sourceCache.search.clear();
          closeAllDrawers();
          renderAllLists();
          showMiniNotice(activeCount > 0 ? '已导入并激活 ' + activeCount + ' 个本地音源插件' : '已导入 ' + addedCount + ' 个文件，但未通过编译校验');
        case 12:
          return _context137.a(2);
      }
    }, _callee136, null, [[5, 7], [3, 9]]);
  }));
  return _handleLocalPluginFiles.apply(this, arguments);
}
function confirmInstallPluginFromPaste() {
  var nameInp = document.getElementById('pluginPasteNameInput');
  var codeInp = document.getElementById('pluginPasteCodeInput');
  var code = (codeInp ? codeInp.value : '').trim();
  if (!code) {
    showMiniNotice('请先粘贴 MusicFree / LX Music / JSON 音源脚本内容');
    return;
  }
  var customName = (nameInp ? nameInp.value : '').trim() || '自定义脚本音源';
  var r = installSinglePluginCode(customName, 'paste://local', 'v1.0', code);
  if (nameInp) nameInp.value = '';
  if (codeInp) codeInp.value = '';
  persistCustomPluginsToLocal();
  sourceCache.search.clear();
  closeAllDrawers();
  renderAllLists();
  if (r.activated) {
    showMiniNotice('插件「' + r.meta.name + '」已成功激活，搜索页可直接切换使用');
  } else {
    showMiniNotice('脚本未能激活：' + (r.meta._compileError || '格式不兼容'));
  }
}
function testCustomPlugin(_x124) {
  return _testCustomPlugin.apply(this, arguments);
}
function _testCustomPlugin() {
  _testCustomPlugin = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee137(idx) {
    var p, res;
    return _regenerator().w(function (_context138) {
      while (1) switch (_context138.n) {
        case 0:
          p = state.plugins[idx];
          if (!(!p || !p.isCustomPlugin)) {
            _context138.n = 1;
            break;
          }
          return _context138.a(2);
        case 1:
          if (!(p.protocol === 'lx')) {
            _context138.n = 2;
            break;
          }
          showMiniNotice('「' + p.name + '」为 LX 取流音源，切歌播放时将自动优先解析无损直链');
          return _context138.a(2);
        case 2:
          if (runtimePlugins.has(p.id)) {
            _context138.n = 3;
            break;
          }
          showMiniNotice('该插件未通过编译：' + (p._compileError || '不可执行'));
          return _context138.a(2);
        case 3:
          showMiniNotice('正在试跑「' + p.name + '」搜索测试...');
          _context138.n = 4;
          return searchSingleCustomPlugin(p.id, '爱错', 12);
        case 4:
          res = _context138.v;
          if (res.length > 0) {
            p.desc = '试搜通过（返回 ' + res.length + ' 首）· 已挂载搜索与取流';
            renderAccountsAndPlugins();
            showMiniNotice('「' + p.name + '」可用！实测搜到 ' + res.length + ' 首曲目');
          } else {
            showMiniNotice('「' + p.name + '」当前返回 0 首（可能是该插件接口失效或需要 VPN/Cookie）');
          }
        case 5:
          return _context138.a(2);
      }
    }, _callee137);
  }));
  return _testCustomPlugin.apply(this, arguments);
}
function removeCustomPlugin(idx) {
  var p = state.plugins[idx];
  if (!p || !p.isCustomPlugin) return;
  runtimePlugins.delete(p.id);
  lxCustomSourceResolvers.delete(p.id);
  state.plugins.splice(idx, 1);
  if (state.selectedPluginFilter === 'custom:' + p.id) {
    state.selectedPluginFilter = 'ALL';
  }
  persistCustomPluginsToLocal();
  sourceCache.search.clear();
  renderAllLists();
  showMiniNotice('已移除插件「' + p.name + '」');
}
function confirmInstallPluginFromUrl() {
  return _confirmInstallPluginFromUrl.apply(this, arguments);
}
function _confirmInstallPluginFromUrl() {
  _confirmInstallPluginFromUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee140() {
    var input, url, addedCount, activeCount, fetchRawText, _fetchRawText, installSingleJsPlugin, _installSingleJsPlugin, txt, json, r, list, i, item, pName, cleanSeg, finalName, latest, reason, _t107;
    return _regenerator().w(function (_context141) {
      while (1) switch (_context141.p = _context141.n) {
        case 0:
          _installSingleJsPlugin = function _installSingleJsPlugi2() {
            _installSingleJsPlugin = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee139(pName, pUrl, pVersion) {
              var code, r;
              return _regenerator().w(function (_context140) {
                while (1) switch (_context140.n) {
                  case 0:
                    _context140.n = 1;
                    return fetchRawText(pUrl);
                  case 1:
                    code = _context140.v;
                    r = installSinglePluginCode(pName, pUrl, pVersion, code);
                    addedCount++;
                    if (r.activated) activeCount++;
                  case 2:
                    return _context140.a(2);
                }
              }, _callee139);
            }));
            return _installSingleJsPlugin.apply(this, arguments);
          };
          installSingleJsPlugin = function _installSingleJsPlugi(_x132, _x133, _x134) {
            return _installSingleJsPlugin.apply(this, arguments);
          };
          _fetchRawText = function _fetchRawText3() {
            _fetchRawText = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee138(targetUrl) {
              var _r5, _r6, _t105, _t106;
              return _regenerator().w(function (_context139) {
                while (1) switch (_context139.p = _context139.n) {
                  case 0:
                    if (!nativeBridge.isNativeAndroid()) {
                      _context139.n = 2;
                      break;
                    }
                    _context139.n = 1;
                    return nativeBridge.httpGet(targetUrl, 9500);
                  case 1:
                    _r5 = _context139.v;
                    return _context139.a(2, _r5 && _r5.ok ? _r5.body : '');
                  case 2:
                    _context139.p = 2;
                    _context139.n = 3;
                    return fetchWithTimeout(targetUrl, 7000);
                  case 3:
                    _r6 = _context139.v;
                    if (!_r6.ok) {
                      _context139.n = 5;
                      break;
                    }
                    _context139.n = 4;
                    return _r6.text();
                  case 4:
                    _t105 = _context139.v;
                    _context139.n = 6;
                    break;
                  case 5:
                    _t105 = '';
                  case 6:
                    return _context139.a(2, _t105);
                  case 7:
                    _context139.p = 7;
                    _t106 = _context139.v;
                    return _context139.a(2, '');
                }
              }, _callee138, null, [[2, 7]]);
            }));
            return _fetchRawText.apply(this, arguments);
          };
          fetchRawText = function _fetchRawText2(_x131) {
            return _fetchRawText.apply(this, arguments);
          };
          input = document.getElementById('pluginUrlInput');
          url = (input ? input.value : '').trim();
          if (!(!url || !/^https?:\/\//i.test(url))) {
            _context141.n = 1;
            break;
          }
          showMiniNotice('请输入有效的 http/https 插件或订阅源链接');
          return _context141.a(2);
        case 1:
          showMiniNotice('正在拉取并编译第三方音源插件...');
          addedCount = 0;
          activeCount = 0;
          if (!url.toLowerCase().includes('.json')) {
            _context141.n = 11;
            break;
          }
          _context141.n = 2;
          return fetchRawText(url);
        case 2:
          txt = _context141.v;
          if (!txt) {
            _context141.n = 10;
            break;
          }
          _context141.p = 3;
          json = JSON.parse(txt);
          if (!(json && json.searchUrl)) {
            _context141.n = 4;
            break;
          }
          r = installSinglePluginCode(json.name || samplePluginAlias || '自定义 JSON 音源', url, json.version || 'v1.0', txt);
          addedCount++;
          if (r.activated) activeCount++;
          _context141.n = 8;
          break;
        case 4:
          list = Array.isArray(json.plugins) ? json.plugins : Array.isArray(json) ? json : [];
          i = 0;
        case 5:
          if (!(i < Math.min(20, list.length))) {
            _context141.n = 8;
            break;
          }
          item = list[i];
          if (!(!item || !item.url)) {
            _context141.n = 6;
            break;
          }
          return _context141.a(3, 7);
        case 6:
          pName = item.name || '远程音源 #' + (i + 1);
          _context141.n = 7;
          return installSingleJsPlugin(pName, item.url, item.version);
        case 7:
          i++;
          _context141.n = 5;
          break;
        case 8:
          _context141.n = 10;
          break;
        case 9:
          _context141.p = 9;
          _t107 = _context141.v;
        case 10:
          _context141.n = 12;
          break;
        case 11:
          cleanSeg = url.split('/').pop().replace(/\.(js|json)$/i, '') || '自定义插件';
          finalName = samplePluginAlias || '插件 · ' + cleanSeg;
          _context141.n = 12;
          return installSingleJsPlugin(finalName, url, 'v1.0');
        case 12:
          samplePluginAlias = '';
          if (input) input.value = '';
          persistCustomPluginsToLocal();
          sourceCache.search.clear();
          closeAllDrawers();
          renderAllLists();
          if (activeCount > 0) {
            showMiniNotice('成功安装并激活 ' + activeCount + ' 个第三方音源插件');
          } else if (addedCount > 0) {
            latest = state.plugins[0];
            reason = latest && latest._compileError ? '（' + latest._compileError + '）' : '';
            showMiniNotice('已添加 ' + addedCount + ' 个插件，但未能激活执行' + reason);
          } else {
            showMiniNotice('未能从该链接读取到有效插件清单，请检查链接是否可访问');
          }
        case 13:
          return _context141.a(2);
      }
    }, _callee140, null, [[3, 9]]);
  }));
  return _confirmInstallPluginFromUrl.apply(this, arguments);
}
function togglePluginEnabled(idx) {
  var p = state.plugins[idx];
  if (!p) return;
  p.enabled = !p.enabled;
  persistCustomPluginsToLocal();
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
    restoreCustomPluginsFromLocal();
  } catch (_) {}
  try {
    applyThemeMetaAndDom(state.theme);
  } catch (_) {}
  try {
    selectSurfaceStyle(state.surfaceStyle, true);
  } catch (_) {}
  try {
    var savedCover = localStorage.getItem('joefree_cover_style_v1');
    var savedRing = localStorage.getItem('joefree_play_ring_v1');
    selectCoverStyle(savedCover === 'artwork' ? 'artwork' : 'vinyl', true);
    selectPlayRingMode(savedRing === 'hide' ? 'hide' : 'show', true);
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
    renderSearchHistory();
  } catch (_) {}
  try {
    state.lyricTransEnabled = localStorage.getItem('joefree_lyric_trans_on_v1') === '1';
    var savedLang = localStorage.getItem('joefree_lyric_trans_lang_v1');
    if (savedLang && LYRIC_LANG_META[savedLang]) state.lyricTransLang = savedLang;
    var savedSt = Number(localStorage.getItem('joefree_smart_transition_v1') || 0);
    if (isFinite(savedSt) && savedSt >= -1 && savedSt <= 12) state.smartTransitionSec = savedSt;
    var savedSweep = localStorage.getItem('joefree_lyric_sweep_mode_v1');
    if (savedSweep === 'solid' || savedSweep === 'vocal') state.lyricSweepMode = savedSweep;
    state.lyricsSpectrumEnabled = localStorage.getItem('joefree_lyrics_spectrum_v1') !== '0';
    var savedOff = localStorage.getItem('joefree_lyric_offsets_v1');
    if (savedOff) {
      var parsedOff = JSON.parse(savedOff);
      if (parsedOff && typeof parsedOff === 'object') state.lyricOffsets = parsedOff;
    }
  } catch (_) {}
  try {
    updateLyricTranslationUI();
  } catch (_) {}
  try {
    updateLyricCalibrationUI();
  } catch (_) {}
  try {
    updateSmartTransitionUI();
  } catch (_) {}
  try {
    updateLyricsSpectrumToggleUI();
  } catch (_) {}
  try {
    nativeBridge.setSmartTransition(state.smartTransitionSec);
  } catch (_) {}
  try {
    refreshOriginOsNativeIslandStatus();
  } catch (_) {}
  try {
    refreshNotificationStyleUI();
  } catch (_) {}
  try {
    nativeBridge.bindSpectrumFrame(onNativeSpectrumFrame);
  } catch (_) {}
  try {
    nativeBridge.bindNativeMediaEvents();
  } catch (_) {}
  try {
    nativeBridge.bindPlaybackTick(function (evt) {
      if (!state.nativeExoActive) return;

      // 智能过渡双 Deck 无缝切换完成回调：直接将前端切到已起播的下一曲，并立即预加载再下一曲！
      if (evt.crossfadedToId) {
        var nextIdx = state.queue.findIndex(function (t) {
          return t && t.id === evt.crossfadedToId;
        });
        if (nextIdx >= 0) {
          spotifyRecordSignal(state.queue[state.currentIndex], +4);
          if (state.currentIndex >= 0 && state.currentIndex !== nextIdx) {
            playHistoryStack.push(state.currentIndex);
            if (playHistoryStack.length > 30) playHistoryStack.shift();
          }
          state.currentIndex = nextIdx;
          state.currentTime = (evt.positionMs || 0) / 1000;
          state.trackStartTimestamp = Date.now();
          state.nativeExoErrored = false;
          state.nativeExoEnded = false;
          lastNativeConfirmPlayingTs = Date.now();
          plannedShuffleNextIdx = -1;
          crossfadePreloadedForTrackId = '';
          var newTrack = state.queue[state.currentIndex];
          nativeBridge.setTrackLiked(!!newTrack.liked);
          recordRecentTrack(newTrack);
          syncTrackMetaToUI('next');
          fetchRealLyricsIfNeeded(newTrack);
          state.isPlaying = true;
          animatePlayPauseMorph(true);
          renderAllLists();
          setTimeout(function () {
            if (state.nativeExoActive && state.isPlaying && state.queue[state.currentIndex] === newTrack && !state.sleepTimerStopAfterTrack && state.playMode !== 'one') {
              preloadNextTrackForCrossfade();
            }
          }, 2200);
          return;
        }
      }
      var track = state.queue[state.currentIndex];
      // 严防上一首 stopNative 延迟到达的旧事件把新起播曲目的播放按钮误翻回 ▶
      if (evt.trackId && track && evt.trackId !== track.id) return;

      // Lamport 单调世代时钟：丢弃本地下发播放/暂停指令前在 IPC 管道里排队的旧 tick，杜绝连点时按钮闪回反转！
      var evtAckSeq = Number(evt.ackClientSeq || 0);
      var evtNativeSeq = Number(evt.nativeSeq || 0);
      var withinCmdLease = Date.now() - lastCommandWallMs < 1600;
      if (withinCmdLease && evtAckSeq < playbackCommandSeq && !evt.ended && !evt.needsRehydrate) {
        return;
      }
      if (evtNativeSeq > 0) lastNativeSeqSeen = Math.max(lastNativeSeqSeen, evtNativeSeq);
      if (evt.durationMs && evt.durationMs > 1000) {
        var durSec = evt.durationMs / 1000;
        // 原生 ExoPlayer 同样执行 30 秒 VIP 试听自动识破与跨源真原唱纠偏！
        if (track && !track.isLocal && !track.isPreview && !track._trialHealedOnce && durSec >= 18 && durSec <= 42 && Number(track.originDuration || 0) >= 75) {
          track._trialHealedOnce = true;
          track._deadUrls = track._deadUrls || {};
          if (track.audioUrl) track._deadUrls[track.audioUrl] = true;
          track._failedProviders = track._failedProviders || {};
          if (track.provider) track._failedProviders[track.provider] = true;
          track.audioUrl = '';
          hydrateTrackAudioIfNeeded(track, true).then(function (fullUrl) {
            if (fullUrl && state.queue[state.currentIndex] === track && state.isPlaying) {
              syncTrackMetaToUI();
              var healSeq = ++playbackCommandSeq;
              lastCommandWallMs = Date.now();
              nativeBridge.playNativeTrack(track, fullUrl, 0, state.actualGain, healSeq);
            }
          }).catch(function () {});
          return;
        }
        state.duration = durSec;
        if (track && durSec > 40) {
          track.duration = Math.round(durSec);
          track.originDuration = track.duration;
          track.isPreview = false;
        }
        var totEl = document.getElementById('seekTotalTime');
        if (totEl) totEl.textContent = formatTime(durSec);
      }

      // 读取 ExoPlayer 硬件解码真实码率与编码格式，杜绝虚标音质！
      if (track && evt.audioBitrate && evt.audioBitrate > 32000) {
        var realKbps = Math.round(evt.audioBitrate / 1000);
        var realTag = formatQualityBadge(realKbps, track.actualSizeBytes || 0, evt.audioMime || '');
        if (realTag && track.qualityTag !== realTag) {
          track.qualityTag = realTag;
          var hintEl = document.getElementById('seekCenterHint');
          if (hintEl && !track.isPreview) hintEl.textContent = realTag;
          var moreQ = document.getElementById('moreQualitySummary');
          if (moreQ) moreQ.textContent = realTag;
        }
      }
      var posMsNow = typeof evt.positionMs === 'number' && evt.positionMs >= 0 ? evt.positionMs : -1;
      if (!state.isScrubbing && posMsNow >= 0) {
        state.currentTime = posMsNow / 1000;
      }
      state.nativeExoBuffering = !!evt.isBuffering;
      state.nativeExoStalled = !!evt.stalled;

      // 真实进度推进心跳：只有实际播放位置在走动且非卡顿缓冲时才算「真正在播放」
      if (evt.isPlaying && !evt.isBuffering && !evt.stalled && posMsNow >= 0) {
        if (lastRealProgressPosMs < 0 || Math.abs(posMsNow - lastRealProgressPosMs) >= 180) {
          lastRealProgressPosMs = posMsNow;
          lastRealProgressWallMs = Date.now();
        }
      }

      // 无论是否开启 AutoMix，后台均提前预加载下一首（保证看小说/息屏时也能零间歇自动连播！）
      if (!state.sleepTimerStopAfterTrack && state.playMode !== 'one' && state.isPlaying && state.duration > 20) {
        var remSec = state.duration - state.currentTime;
        var preloadWindow = state.smartTransitionSec === -1 ? 18 : Math.max(18, state.smartTransitionSec + 6);
        if (remSec > 2 && remSec <= preloadWindow) {
          preloadNextTrackForCrossfade();
        }
      }
      if (evt.isPlaying && !evt.stalled) {
        lastNativeConfirmPlayingTs = Date.now();
        state.nativeExoEnded = false;
        state.nativeExoErrored = false;
      }
      if (typeof evt.isPlaying === 'boolean' && evt.isPlaying !== state.isPlaying && !evt.ended) {
        state.isPlaying = evt.isPlaying;
        animatePlayPauseMorph(state.isPlaying);
        var locateFab = document.getElementById('locatePlayingFab');
        if (locateFab) locateFab.classList.toggle('is-playing', !!state.isPlaying);
        renderAllLists();
      }
      if (evt.ended) {
        state.nativeExoEnded = true;
        spotifyRecordSignal(track, +4);
        playNextTrack(false);
        return;
      }
      if ((evt.error || evt.needsRehydrate) && track && !track.isLocal) {
        state.nativeExoErrored = true;
        if (audioErrorRetryingId !== track.id && (state.isPlaying || evt.needsRehydrate)) {
          var nowMs = Date.now();
          if (rehydrateInFlightTrackId === track.id && nowMs - lastRehydrateWallMs < 2600) {
            return;
          }
          // 原生 ExoPlayer 播流报错/断网/直链失效：统一走单飞自愈并保留进度续播
          audioErrorRetryingId = track.id;
          rehydrateInFlightTrackId = track.id;
          lastRehydrateWallMs = nowMs;
          var retryPosSec = state.currentTime || 0;
          if (track.audioUrl) {
            track._deadUrls = track._deadUrls || {};
            track._deadUrls[track.audioUrl] = true;
          }
          if (track.provider && !evt.needsRehydrate) {
            track._failedProviders = track._failedProviders || {};
            track._failedProviders[track.provider] = true;
          } else {
            track._failedProviders = {};
          }
          track.audioUrl = '';
          hydrateTrackAudioIfNeeded(track, true).then(function (retryUrl) {
            audioErrorRetryingId = '';
            if (rehydrateInFlightTrackId === track.id) rehydrateInFlightTrackId = '';
            if (retryUrl && state.queue[state.currentIndex] === track) {
              state.nativeExoErrored = false;
              state.nativeExoStalled = false;
              if (track._autoHealedNotice) {
                showMiniNotice(track._autoHealedNotice);
                track._autoHealedNotice = '';
              }
              syncTrackMetaToUI();
              var retrySeq = ++playbackCommandSeq;
              lastCommandWallMs = Date.now();
              setPlayingState(true);
              nativeBridge.playNativeTrack(track, retryUrl, retryPosSec, state.actualGain, retrySeq);
            } else if (state.queue[state.currentIndex] === track) {
              setPlayingState(false);
              showMiniNotice('当前网络波动，联网后点击播放即可续播');
            }
          }).catch(function () {
            audioErrorRetryingId = '';
            if (rehydrateInFlightTrackId === track.id) rehydrateInFlightTrackId = '';
            if (state.queue[state.currentIndex] === track) {
              setPlayingState(false);
              showMiniNotice('当前网络波动，联网后点击播放即可续播');
            }
          });
        }
      }
    });
  } catch (_) {}
  try {
    nativeBridge.bindUpdateProgress(function (evt) {
      var pct = Math.max(0, Math.min(100, Number(evt.percent || 0)));
      var progFill = document.getElementById('updateProgressFill');
      var progStage = document.getElementById('updateProgressStage');
      var progPct = document.getElementById('updateProgressPct');
      if (progFill) progFill.style.width = pct + '%';
      if (progPct) progPct.textContent = pct + '%';
      if (progStage) {
        if (evt.stage === 'connecting') progStage.textContent = '正在连接下载节点...';else if (evt.stage === 'downloading') progStage.textContent = '正在高速下载 JoeFree.apk...';else if (evt.stage === 'installing') progStage.textContent = '下载完成，正在调起系统安装器...';else if (evt.stage === 'error') progStage.textContent = '当前线路异常，请重试';
      }
    });
  } catch (_) {}
  try {
    syncLocalVersionLabels();
  } catch (_) {}
  try {
    var savedWp = localStorage.getItem('joefree_wallpaper_v1');
    if (savedWp) {
      var parsedWp = JSON.parse(savedWp);
      if (parsedWp && parsedWp.dataUrl) {
        state.customWallpaperUrl = parsedWp.dataUrl;
        applyWallpaperCssSettings(parsedWp.dataUrl, parsedWp.blur, parsedWp.dim);
      }
    }
    var savedBr = localStorage.getItem('joefree_preferred_br_v1');
    if (savedBr) state.preferredQuality = savedBr;
    var savedFps = localStorage.getItem('joefree_fps_mode_v1');
    if (savedFps === '30' || savedFps === '60' || savedFps === 'max') {
      state.fpsMode = savedFps;
    }
    selectFpsMode(state.fpsMode, true);
    updateMineListeningInsightTiles();
  } catch (_) {}
  try {
    syncTrackMetaToUI();
  } catch (_) {}
  try {
    initDesktopHorizontalDragScroll();
  } catch (_) {}
  if (window.visualViewport) {
    try {
      var handleVv = function handleVv() {
        if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
      };
      window.visualViewport.addEventListener('resize', handleVv);
      window.visualViewport.addEventListener('scroll', handleVv);
    } catch (_) {}
  }
  requestAnimationFrame(masterRenderLoop);

  // 切后台静默落盘；回到前台立即做「安全区 Pull 注水 + 原生播放状态强和解」，彻底杜绝全机型刘海重叠与按钮错乱！
  function syncNativeSafeAreaInsets() {
    return _syncNativeSafeAreaInsets.apply(this, arguments);
  }
  function _syncNativeSafeAreaInsets() {
    _syncNativeSafeAreaInsets = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee40() {
      var ins, rootStyle, imeOpen;
      return _regenerator().w(function (_context40) {
        while (1) switch (_context40.n) {
          case 0:
            if (nativeBridge.isNativeAndroid()) {
              _context40.n = 1;
              break;
            }
            return _context40.a(2);
          case 1:
            document.documentElement.classList.add('is-native-android');
            _context40.n = 2;
            return nativeBridge.getSafeAreaInsets();
          case 2:
            ins = _context40.v;
            if (ins) {
              _context40.n = 3;
              break;
            }
            return _context40.a(2);
          case 3:
            rootStyle = document.documentElement.style;
            if (typeof ins.top === 'number' && ins.top > 0) rootStyle.setProperty('--safe-top', ins.top + 'px');
            if (typeof ins.bottom === 'number' && ins.bottom >= 0) rootStyle.setProperty('--safe-bottom', ins.bottom + 'px');
            if (typeof ins.left === 'number' && ins.left >= 0) rootStyle.setProperty('--safe-left', ins.left + 'px');
            if (typeof ins.right === 'number' && ins.right >= 0) rootStyle.setProperty('--safe-right', ins.right + 'px');
            if (typeof ins.imeBottom === 'number' && ins.imeBottom >= 0) {
              imeOpen = !!ins.imeOpen && ins.imeBottom > 40;
              rootStyle.setProperty('--ime-bottom', (imeOpen ? ins.imeBottom : 0) + 'px');
              document.documentElement.classList.toggle('ime-open', imeOpen);
            }
            if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
          case 4:
            return _context40.a(2);
        }
      }, _callee40);
    }));
    return _syncNativeSafeAreaInsets.apply(this, arguments);
  }
  function reconcileNativePlaybackState() {
    return _reconcileNativePlaybackState.apply(this, arguments);
  }
  function _reconcileNativePlaybackState() {
    _reconcileNativePlaybackState = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee41() {
      var snap, track, nativeIdx, syncedTrack, activeTrack, realPlaying, locateFab;
      return _regenerator().w(function (_context41) {
        while (1) switch (_context41.n) {
          case 0:
            if (nativeBridge.isNativeAndroid()) {
              _context41.n = 1;
              break;
            }
            return _context41.a(2);
          case 1:
            _context41.n = 2;
            return nativeBridge.getPlaybackSnapshot();
          case 2:
            snap = _context41.v;
            if (snap) {
              _context41.n = 3;
              break;
            }
            return _context41.a(2);
          case 3:
            track = state.queue[state.currentIndex];
            if (!(!snap.serviceAlive || !snap.hasTrack)) {
              _context41.n = 4;
              break;
            }
            state.nativeExoActive = false;
            state.nativeExoBuffering = false;
            state.nativeExoStalled = false;
            if (state.isPlaying) {
              setPlayingState(false);
            } else {
              reconcilePlayPauseIconDom();
            }
            return _context41.a(2);
          case 4:
            if (snap.trackId && (!track || snap.trackId !== track.id)) {
              // 锁屏/息屏期间原生 CodaPlaybackService 已在后台自主连播多首曲目：唤醒前台立即无感追平队列索引、封面与歌词！
              nativeIdx = state.queue.findIndex(function (t) {
                return t && t.id === snap.trackId;
              });
              if (nativeIdx >= 0) {
                state.currentIndex = nativeIdx;
                syncedTrack = state.queue[nativeIdx];
                recordRecentTrack(syncedTrack);
                syncTrackMetaToUI('next');
                fetchRealLyricsIfNeeded(syncedTrack);
                renderAllLists();
              }
            }
            activeTrack = state.queue[state.currentIndex];
            if (activeTrack && snap.trackId && snap.trackId === activeTrack.id) {
              state.nativeExoActive = true;
              state.nativeExoBuffering = !!snap.isBuffering;
              state.nativeExoErrored = !!snap.hasError;
              state.nativeExoEnded = !!snap.ended;
              state.nativeExoStalled = !!snap.stalled;
              if (!state.isScrubbing && typeof snap.positionMs === 'number' && snap.positionMs >= 0) {
                state.currentTime = snap.positionMs / 1000;
              }
              if (typeof snap.durationMs === 'number' && snap.durationMs > 1000) {
                state.duration = snap.durationMs / 1000;
              }
              realPlaying = !!snap.isPlaying && !snap.hasError && !snap.stalled && !snap.ended;
              if (realPlaying !== state.isPlaying) {
                state.isPlaying = realPlaying;
                animatePlayPauseMorph(realPlaying);
                locateFab = document.getElementById('locatePlayingFab');
                if (locateFab) locateFab.classList.toggle('is-playing', realPlaying);
                renderAllLists();
              } else {
                reconcilePlayPauseIconDom();
              }
            }
          case 5:
            return _context41.a(2);
        }
      }, _callee41);
    }));
    return _reconcileNativePlaybackState.apply(this, arguments);
  } // 每 4 秒轻量和解一次原生播放器与胶囊图标，彻底杜绝前台偶发不同步
  if (nativeBridge.isNativeAndroid()) {
    setInterval(function () {
      if (document.visibilityState === 'visible' && state.nativeExoActive) {
        reconcileNativePlaybackState();
      }
    }, 4000);
  }
  if (nativeBridge.isNativeAndroid()) {
    document.documentElement.classList.add('is-native-android');
    syncNativeSafeAreaInsets();
    setTimeout(syncNativeSafeAreaInsets, 260);
    setTimeout(syncNativeSafeAreaInsets, 900);
    try {
      nativeBridge.setSystemBarTheme(state.theme === 'light');
    } catch (_) {}
    try {
      refreshBatteryOptStatus();
    } catch (_) {}
    try {
      syncQueueToNativeService();
    } catch (_) {}
  }
  window.addEventListener('resize', function () {
    resetRootScrollOffsets();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      persistUserVault();
      syncQueueToNativeService();
    } else if (document.visibilityState === 'visible') {
      resetRootScrollOffsets();
      syncNativeSafeAreaInsets();
      reconcileNativePlaybackState();
      refreshBatteryOptStatus();
    }
  });
  window.addEventListener('focus', function () {
    syncNativeSafeAreaInsets();
    reconcileNativePlaybackState();
  });
  window.addEventListener('pageshow', function () {
    syncNativeSafeAreaInsets();
    reconcileNativePlaybackState();
  });
  window.addEventListener('resize', function () {
    syncNativeSafeAreaInsets();
    scheduleLocateFabAlignSettle();
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(syncNativeSafeAreaInsets, 140);
  });
  window.addEventListener('online', function () {
    syncNativeSafeAreaInsets();
    var curTrack = state.queue[state.currentIndex];
    if (curTrack && !curTrack.isLocal) curTrack._failedProviders = {};
    if (state.nativeExoErrored || state.nativeExoStalled) {
      if (state.isPlaying) {
        rehydrateCurrentTrackPlayback(state.currentTime || 0, 'window-online');
      }
    }
  });
  window.addEventListener('pagehide', function () {
    persistUserVault();
  });

  // 冷启动从 Android 原生原子文件 + SharedPreferences 双端容灾恢复红心收藏/歌单/听歌足迹/账号（覆盖更新永不丢！）
  if (nativeBridge.isNativeAndroid()) {
    nativeBridge.loadUserDataBackup('vault_v2').then(function (raw) {
      var merged = !!(raw && applyVaultSnapshot(raw));
      nativeVaultReady = true;
      if (merged) {
        renderAllLists();
        renderSearchHistory();
        syncTrackMetaToUI();
      }
      if (vaultWritePending || merged) {
        vaultWritePending = false;
        persistUserVault();
      }
      state.accounts.forEach(function (acc) {
        if (acc.connected && acc.localToken) syncRealPlatformPlaylists(acc);
      });
    }).catch(function () {
      nativeVaultReady = true;
      if (vaultWritePending) {
        vaultWritePending = false;
        persistUserVault();
      }
    });
  }
  var firstTrack = state.queue[0];
  if (firstTrack) {
    fetchRealLyricsIfNeeded(firstTrack);
  }

  // 主流音乐 App 风格：每次重新打开软件立即在后台静默刷新一批全新的原唱推荐歌单
  setTimeout(function () {
    runSpotifySmartRecommend(true, false);
  }, 120);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootCodaApp);
} else {
  bootCodaApp();
}
window.addEventListener('load', bootCodaApp);