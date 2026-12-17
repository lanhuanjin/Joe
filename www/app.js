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
  httpGet: function httpGet(url, timeoutMs, headers) {
    var _this5 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5() {
      return _regenerator().w(function (_context5) {
        while (1) switch (_context5.n) {
          case 0:
            return _context5.a(2, _this5.httpRequest({
              url: url,
              method: 'GET',
              timeoutMs: timeoutMs || 9000,
              headers: headers || {}
            }));
        }
      }, _callee5);
    }))();
  },
  httpRequest: function httpRequest(opts) {
    var _this6 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6() {
      var plugin, fn, _t5;
      return _regenerator().w(function (_context6) {
        while (1) switch (_context6.p = _context6.n) {
          case 0:
            plugin = _this6.getPlugin();
            if (plugin) {
              _context6.n = 1;
              break;
            }
            return _context6.a(2, null);
          case 1:
            fn = plugin.httpRequest || plugin.httpGet;
            if (!(typeof fn !== 'function')) {
              _context6.n = 2;
              break;
            }
            return _context6.a(2, null);
          case 2:
            _context6.p = 2;
            _context6.n = 3;
            return fn.call(plugin, {
              url: opts.url,
              method: opts.method || 'GET',
              body: opts.body || '',
              binary: !!opts.binary,
              timeoutMs: opts.timeoutMs || 9000,
              headers: opts.headers || {}
            });
          case 3:
            return _context6.a(2, _context6.v);
          case 4:
            _context6.p = 4;
            _t5 = _context6.v;
            return _context6.a(2, null);
        }
      }, _callee6, null, [[2, 4]]);
    }))();
  },
  openWebAuth: function openWebAuth(url, cookieDomain, title) {
    var _this7 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7() {
      var plugin, _t6;
      return _regenerator().w(function (_context7) {
        while (1) switch (_context7.p = _context7.n) {
          case 0:
            plugin = _this7.getPlugin();
            if (!(!plugin || typeof plugin.openWebAuth !== 'function')) {
              _context7.n = 1;
              break;
            }
            return _context7.a(2, null);
          case 1:
            _context7.p = 1;
            _context7.n = 2;
            return plugin.openWebAuth({
              url: url,
              cookieDomain: cookieDomain || url,
              title: title || '官方账号登录'
            });
          case 2:
            return _context7.a(2, _context7.v);
          case 3:
            _context7.p = 3;
            _t6 = _context7.v;
            return _context7.a(2, null);
        }
      }, _callee7, null, [[1, 3]]);
    }))();
  },
  moveToBackground: function moveToBackground() {
    var _this8 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8() {
      var plugin, _t7;
      return _regenerator().w(function (_context8) {
        while (1) switch (_context8.p = _context8.n) {
          case 0:
            plugin = _this8.getPlugin();
            if (!(!plugin || typeof plugin.moveToBackground !== 'function')) {
              _context8.n = 1;
              break;
            }
            return _context8.a(2);
          case 1:
            _context8.p = 1;
            _context8.n = 2;
            return plugin.moveToBackground();
          case 2:
            _context8.n = 4;
            break;
          case 3:
            _context8.p = 3;
            _t7 = _context8.v;
          case 4:
            return _context8.a(2);
        }
      }, _callee8, null, [[1, 3]]);
    }))();
  },
  getAppVersion: function getAppVersion() {
    var _this9 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9() {
      var plugin, res, _t8;
      return _regenerator().w(function (_context9) {
        while (1) switch (_context9.p = _context9.n) {
          case 0:
            plugin = _this9.getPlugin();
            if (!(!plugin || typeof plugin.getAppVersion !== 'function')) {
              _context9.n = 1;
              break;
            }
            return _context9.a(2, {
              versionName: '1.0.13',
              versionCode: 13,
              isWebPreview: true
            });
          case 1:
            _context9.p = 1;
            _context9.n = 2;
            return plugin.getAppVersion();
          case 2:
            res = _context9.v;
            return _context9.a(2, {
              versionName: res && res.versionName || '1.0.13',
              versionCode: Number(res && res.versionCode || 13),
              isWebPreview: false
            });
          case 3:
            _context9.p = 3;
            _t8 = _context9.v;
            return _context9.a(2, {
              versionName: '1.0.13',
              versionCode: 13,
              isWebPreview: false
            });
        }
      }, _callee9, null, [[1, 3]]);
    }))();
  },
  canUseNativeExoPlayer: function canUseNativeExoPlayer() {
    var plugin = this.getPlugin();
    return !!(this.isNativeAndroid() && plugin && typeof plugin.nativePlayTrack === 'function');
  },
  playNativeTrack: function playNativeTrack(track, url, startPosSec, volume) {
    var _this0 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee0() {
      var plugin, _t9;
      return _regenerator().w(function (_context0) {
        while (1) switch (_context0.p = _context0.n) {
          case 0:
            plugin = _this0.getPlugin();
            if (!(!plugin || typeof plugin.nativePlayTrack !== 'function')) {
              _context0.n = 1;
              break;
            }
            return _context0.a(2, false);
          case 1:
            _context0.p = 1;
            _context0.n = 2;
            return plugin.nativePlayTrack({
              id: track.id,
              title: track.title,
              artist: track.artist || '',
              album: track.album || 'JoeFree Music',
              url: url,
              artwork: track.cover && /^https?:\/\//.test(track.cover) ? track.cover : '',
              startPositionMs: Math.max(0, Math.round((startPosSec || 0) * 1000)),
              volume: Math.max(0, Math.min(1, volume == null ? 1.0 : volume))
            });
          case 2:
            return _context0.a(2, true);
          case 3:
            _context0.p = 3;
            _t9 = _context0.v;
            return _context0.a(2, false);
        }
      }, _callee0, null, [[1, 3]]);
    }))();
  },
  setNativePlaying: function setNativePlaying(playing) {
    var _this1 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee1() {
      var plugin, _t0;
      return _regenerator().w(function (_context1) {
        while (1) switch (_context1.p = _context1.n) {
          case 0:
            plugin = _this1.getPlugin();
            if (!(!plugin || typeof plugin.nativeSetPlaying !== 'function')) {
              _context1.n = 1;
              break;
            }
            return _context1.a(2);
          case 1:
            _context1.p = 1;
            _context1.n = 2;
            return plugin.nativeSetPlaying({
              isPlaying: !!playing
            });
          case 2:
            _context1.n = 4;
            break;
          case 3:
            _context1.p = 3;
            _t0 = _context1.v;
          case 4:
            return _context1.a(2);
        }
      }, _callee1, null, [[1, 3]]);
    }))();
  },
  seekNativeTo: function seekNativeTo(sec) {
    var _this10 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee10() {
      var plugin, _t1;
      return _regenerator().w(function (_context10) {
        while (1) switch (_context10.p = _context10.n) {
          case 0:
            plugin = _this10.getPlugin();
            if (!(!plugin || typeof plugin.nativeSeekTo !== 'function')) {
              _context10.n = 1;
              break;
            }
            return _context10.a(2);
          case 1:
            _context10.p = 1;
            _context10.n = 2;
            return plugin.nativeSeekTo({
              positionMs: Math.max(0, Math.round((sec || 0) * 1000))
            });
          case 2:
            _context10.n = 4;
            break;
          case 3:
            _context10.p = 3;
            _t1 = _context10.v;
          case 4:
            return _context10.a(2);
        }
      }, _callee10, null, [[1, 3]]);
    }))();
  },
  stopNative: function stopNative() {
    var _this11 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee11() {
      var plugin, _t10;
      return _regenerator().w(function (_context11) {
        while (1) switch (_context11.p = _context11.n) {
          case 0:
            plugin = _this11.getPlugin();
            if (!(!plugin || typeof plugin.nativeStop !== 'function')) {
              _context11.n = 1;
              break;
            }
            return _context11.a(2);
          case 1:
            _context11.p = 1;
            _context11.n = 2;
            return plugin.nativeStop();
          case 2:
            _context11.n = 4;
            break;
          case 3:
            _context11.p = 3;
            _t10 = _context11.v;
          case 4:
            return _context11.a(2);
        }
      }, _callee11, null, [[1, 3]]);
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
    var _this12 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee12() {
      var plugin, _t11;
      return _regenerator().w(function (_context12) {
        while (1) switch (_context12.p = _context12.n) {
          case 0:
            plugin = _this12.getPlugin();
            if (!(plugin && typeof plugin.openExternalUrl === 'function')) {
              _context12.n = 4;
              break;
            }
            _context12.p = 1;
            _context12.n = 2;
            return plugin.openExternalUrl({
              url: url
            });
          case 2:
            return _context12.a(2, true);
          case 3:
            _context12.p = 3;
            _t11 = _context12.v;
          case 4:
            try {
              window.open(url, '_blank');
            } catch (_) {}
            return _context12.a(2, false);
        }
      }, _callee12, null, [[1, 3]]);
    }))();
  },
  pickAndInstallLocalApk: function pickAndInstallLocalApk() {
    var _this13 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee13() {
      var plugin;
      return _regenerator().w(function (_context13) {
        while (1) switch (_context13.n) {
          case 0:
            plugin = _this13.getPlugin();
            if (!(!plugin || typeof plugin.pickAndInstallLocalApk !== 'function')) {
              _context13.n = 1;
              break;
            }
            return _context13.a(2, null);
          case 1:
            _context13.n = 2;
            return plugin.pickAndInstallLocalApk();
          case 2:
            return _context13.a(2, _context13.v);
        }
      }, _callee13);
    }))();
  },
  saveUserDataBackup: function saveUserDataBackup(key, payload) {
    var _this14 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee14() {
      var plugin, _t12;
      return _regenerator().w(function (_context14) {
        while (1) switch (_context14.p = _context14.n) {
          case 0:
            plugin = _this14.getPlugin();
            if (!(!plugin || typeof plugin.saveUserDataBackup !== 'function')) {
              _context14.n = 1;
              break;
            }
            return _context14.a(2);
          case 1:
            _context14.p = 1;
            _context14.n = 2;
            return plugin.saveUserDataBackup({
              key: key || 'vault_v1',
              payload: String(payload || '')
            });
          case 2:
            _context14.n = 4;
            break;
          case 3:
            _context14.p = 3;
            _t12 = _context14.v;
          case 4:
            return _context14.a(2);
        }
      }, _callee14, null, [[1, 3]]);
    }))();
  },
  loadUserDataBackup: function loadUserDataBackup(key) {
    var _this15 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee15() {
      var plugin, res, _t13;
      return _regenerator().w(function (_context15) {
        while (1) switch (_context15.p = _context15.n) {
          case 0:
            plugin = _this15.getPlugin();
            if (!(!plugin || typeof plugin.loadUserDataBackup !== 'function')) {
              _context15.n = 1;
              break;
            }
            return _context15.a(2, '');
          case 1:
            _context15.p = 1;
            _context15.n = 2;
            return plugin.loadUserDataBackup({
              key: key || 'vault_v1'
            });
          case 2:
            res = _context15.v;
            return _context15.a(2, res && res.payload ? String(res.payload) : '');
          case 3:
            _context15.p = 3;
            _t13 = _context15.v;
            return _context15.a(2, '');
        }
      }, _callee15, null, [[1, 3]]);
    }))();
  },
  saveQrAndLaunchApp: function saveQrAndLaunchApp(opts) {
    var _this16 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee16() {
      var plugin, _t14;
      return _regenerator().w(function (_context16) {
        while (1) switch (_context16.p = _context16.n) {
          case 0:
            plugin = _this16.getPlugin();
            if (!(!plugin || typeof plugin.saveQrAndLaunchApp !== 'function')) {
              _context16.n = 1;
              break;
            }
            return _context16.a(2, null);
          case 1:
            _context16.p = 1;
            _context16.n = 2;
            return plugin.saveQrAndLaunchApp({
              packageName: opts.packageName || '',
              fallbackPackage: opts.fallbackPackage || '',
              base64Png: opts.base64Png || '',
              deepLink: opts.deepLink || ''
            });
          case 2:
            return _context16.a(2, _context16.v);
          case 3:
            _context16.p = 3;
            _t14 = _context16.v;
            return _context16.a(2, null);
        }
      }, _callee16, null, [[1, 3]]);
    }))();
  },
  downloadAndInstallApk: function downloadAndInstallApk(url) {
    var _this17 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee17() {
      var plugin;
      return _regenerator().w(function (_context17) {
        while (1) switch (_context17.n) {
          case 0:
            plugin = _this17.getPlugin();
            if (!(!plugin || typeof plugin.downloadAndInstallApk !== 'function')) {
              _context17.n = 1;
              break;
            }
            return _context17.a(2, null);
          case 1:
            _context17.n = 2;
            return plugin.downloadAndInstallApk({
              url: url
            });
          case 2:
            return _context17.a(2, _context17.v);
        }
      }, _callee17);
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
  checkOverlayPermission: function checkOverlayPermission() {
    var _this18 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee18() {
      var plugin, res, _t15;
      return _regenerator().w(function (_context18) {
        while (1) switch (_context18.p = _context18.n) {
          case 0:
            plugin = _this18.getPlugin();
            if (plugin) {
              _context18.n = 1;
              break;
            }
            return _context18.a(2, false);
          case 1:
            _context18.p = 1;
            _context18.n = 2;
            return plugin.checkOverlayPermission();
          case 2:
            res = _context18.v;
            return _context18.a(2, !!(res && res.granted));
          case 3:
            _context18.p = 3;
            _t15 = _context18.v;
            return _context18.a(2, false);
        }
      }, _callee18, null, [[1, 3]]);
    }))();
  },
  getOverlayStatus: function getOverlayStatus() {
    var _this19 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee19() {
      var plugin, res, _t16;
      return _regenerator().w(function (_context19) {
        while (1) switch (_context19.p = _context19.n) {
          case 0:
            plugin = _this19.getPlugin();
            if (plugin) {
              _context19.n = 1;
              break;
            }
            return _context19.a(2, {
              granted: false,
              enabled: false
            });
          case 1:
            _context19.p = 1;
            _context19.n = 2;
            return plugin.checkOverlayPermission();
          case 2:
            res = _context19.v;
            return _context19.a(2, {
              granted: !!(res && res.granted),
              enabled: !!(res && res.enabled)
            });
          case 3:
            _context19.p = 3;
            _t16 = _context19.v;
            return _context19.a(2, {
              granted: false,
              enabled: false
            });
        }
      }, _callee19, null, [[1, 3]]);
    }))();
  },
  requestOverlayPermission: function requestOverlayPermission() {
    var _this20 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee20() {
      var plugin, _t17;
      return _regenerator().w(function (_context20) {
        while (1) switch (_context20.p = _context20.n) {
          case 0:
            plugin = _this20.getPlugin();
            if (plugin) {
              _context20.n = 1;
              break;
            }
            return _context20.a(2, false);
          case 1:
            _context20.p = 1;
            _context20.n = 2;
            return plugin.requestOverlayPermission();
          case 2:
            return _context20.a(2, true);
          case 3:
            _context20.p = 3;
            _t17 = _context20.v;
            return _context20.a(2, false);
        }
      }, _callee20, null, [[1, 3]]);
    }))();
  },
  saveAudioFile: function saveAudioFile(filename, mimeType, base64Data) {
    var _this21 = this;
    return _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee21() {
      var plugin, _t18;
      return _regenerator().w(function (_context21) {
        while (1) switch (_context21.p = _context21.n) {
          case 0:
            plugin = _this21.getPlugin();
            if (!(!plugin || typeof plugin.saveAudioFile !== 'function')) {
              _context21.n = 1;
              break;
            }
            return _context21.a(2, null);
          case 1:
            _context21.p = 1;
            _context21.n = 2;
            return plugin.saveAudioFile({
              filename: filename,
              mimeType: mimeType,
              base64: base64Data
            });
          case 2:
            return _context21.a(2, _context21.v);
          case 3:
            _context21.p = 3;
            _t18 = _context21.v;
            return _context21.a(2, null);
        }
      }, _callee21, null, [[1, 3]]);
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
  fpsMode: 'max',
  // '30' | '60' | 'max'
  rocketExhaustOn: true,
  nativeOverlayEnabled: false,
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
  duration: 204,
  vinylAngle: 0,
  heroFlightToken: 0,
  trackStartTimestamp: 0,
  activeLyricIndex: -1,
  selectedPluginFilter: 'ALL',
  onlyOriginalFilter: true,
  preferredQuality: '320',
  // '999' | '740' | '320' | '192' | '128'
  librarySegment: 'ALL',
  libraryExpanded: false,
  sleepTimerMode: 0,
  // 0 | number(mins) | 'track'
  sleepTimerEndTs: 0,
  sleepTimerStopAfterTrack: false,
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
  importedPlaylists: [],
  accountSyncedPlaylists: {},
  accountSyncedTrackCache: {},
  plugins: [{
    id: 'netease-direct',
    provider: 'netease',
    name: '网易云官方全曲库',
    desc: '几千万全曲风直连检索 · 320K 完整版',
    version: 'v3.0',
    enabled: true,
    url: 'https://music.163.com'
  }, {
    id: 'gd-joox',
    provider: 'joox',
    name: 'JOOX 亚太全球 320K',
    desc: '港台华语 · 日本 J-Pop · 美国 · 韩流',
    version: 'v2.6',
    enabled: true,
    url: 'https://music-api.gdstudio.xyz'
  }, {
    id: 'deezer-global',
    provider: 'deezer',
    name: 'Deezer 全球9000万曲库',
    desc: '欧美摇滚 · 电子 · 说唱 · 古典 · 影视原声',
    version: 'v2.5',
    enabled: true,
    url: 'https://api.deezer.com'
  }, {
    id: 'vkeys-qq',
    provider: 'tencent',
    name: 'QQ音乐全华语曲库',
    desc: '全华语正版曲库与精准同步 LRC 歌词',
    version: 'v2.4',
    enabled: true,
    url: 'https://api.vkeys.cn'
  }, {
    id: 'gd-bilibili',
    provider: 'bilibili',
    name: 'B站音乐 / ACG / Live',
    desc: '日本二次元 · 现场 Live 演出全曲',
    version: 'v2.2',
    enabled: true,
    url: 'https://music-api.gdstudio.xyz'
  }, {
    id: 'audius-global',
    provider: 'audius',
    name: 'Audius 独立电子全曲',
    desc: '欧美独立音乐 · Remix · 纯音乐全曲流',
    version: 'v2.1',
    enabled: true,
    url: 'https://discoveryprovider.audius.co'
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
    neteaseId: t.neteaseId || '',
    jooxId: t.jooxId || '',
    tencentId: t.tencentId || '',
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
    if (acc.connected && acc.localToken) {
      accMap[acc.id] = {
        connected: true,
        user: acc.user,
        uid: acc.uid || '',
        authMethod: acc.authMethod,
        localToken: acc.localToken
      };
    }
  });
  return JSON.stringify({
    v: 3,
    savedAt: Date.now(),
    likedTracks: (state.likedTracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 300),
    recentTracks: (state.recentTracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 80),
    lastQueue: (state.queue || []).map(serializeTrackForVault).filter(Boolean).slice(0, 50),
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
        tracks: (pl.tracks || []).map(serializeTrackForVault).filter(Boolean).slice(0, 120)
      };
    }),
    accounts: accMap,
    searchHistory: (state.searchHistory || []).slice(0, 12),
    tasteProfile: state.tasteProfile
  });
}
function persistUserVault() {
  try {
    var jsonStr = buildVaultSnapshotJson();
    localStorage.setItem('joefree_user_vault_v2', jsonStr);
    // 同步双写进 Android 原生 SharedPreferences（覆盖更新 / WebView 清理永不丢失！）
    nativeBridge.saveUserDataBackup('vault_v2', jsonStr);
  } catch (_) {}
}
function applyVaultSnapshot(rawJson) {
  if (!rawJson) return false;
  try {
    var vault = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (!vault || typeof vault !== 'object') return false;
    if (Array.isArray(vault.likedTracks) && vault.likedTracks.length > 0 && state.likedTracks.length === 0) {
      state.likedTracks = vault.likedTracks.map(function (t) {
        return Object.assign({}, t, {
          liked: true,
          lyrics: []
        });
      });
    }
    if (Array.isArray(vault.recentTracks) && vault.recentTracks.length > 0 && state.recentTracks.length === 0) {
      state.recentTracks = vault.recentTracks.map(function (t) {
        return Object.assign({}, t, {
          lyrics: []
        });
      });
    }
    // 精准恢复退出前最后播放的队列、最后一首歌和进度（彻底解决图 1 每次重进变回 Black）
    if (Array.isArray(vault.lastQueue) && vault.lastQueue.length > 0) {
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
    } else if (state.recentTracks.length > 0) {
      state.queue = state.recentTracks.slice(0, 30).map(function (t) {
        return Object.assign({}, t);
      });
      state.currentIndex = 0;
    }
    if (Array.isArray(vault.importedPlaylists) && vault.importedPlaylists.length > 0 && state.importedPlaylists.length === 0) {
      state.importedPlaylists = vault.importedPlaylists;
    }
    if (Array.isArray(vault.searchHistory) && vault.searchHistory.length > 0 && state.searchHistory.length === 0) {
      state.searchHistory = vault.searchHistory;
    }
    if (vault.accounts && typeof vault.accounts === 'object') {
      state.accounts.forEach(function (acc) {
        var stored = vault.accounts[acc.id];
        if (!acc.connected && stored && stored.connected === true && stored.localToken) {
          acc.connected = true;
          acc.user = stored.user || acc.name + '本地用户';
          acc.uid = stored.uid || '';
          acc.authMethod = stored.authMethod || 'local';
          acc.localToken = stored.localToken;
        }
      });
    }
    if (vault.tasteProfile && vault.tasteProfile.artists) {
      state.tasteProfile = vault.tasteProfile;
    }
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
    var savedOverlay = localStorage.getItem('coda_native_overlay_v1');
    if (savedOverlay === '1') {
      state.nativeOverlayEnabled = true;
    }
    var savedVault = localStorage.getItem('joefree_user_vault_v2');
    if (savedVault) {
      applyVaultSnapshot(savedVault);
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
          if (!acc.connected && stored && stored.connected === true && stored.localToken) {
            acc.connected = true;
            acc.user = stored.user || acc.name + '本地用户';
            acc.uid = stored.uid || '';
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
      if (acc.connected && acc.localToken) {
        payload[acc.id] = {
          connected: true,
          user: acc.user,
          uid: acc.uid || '',
          authMethod: acc.authMethod,
          localToken: acc.localToken
        };
      }
    });
    localStorage.setItem('coda_accounts_v3', JSON.stringify(payload));
    persistUserVault();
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
  if (state.recentTracks.length > 60) {
    state.recentTracks.length = 60;
  }
  persistUserVault();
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
    var _this22 = this;
    this.stop();
    this.active = true;
    this.virtualTime = fromTime || 0;
    this.virtualDuration = totalDur || 30;
    var chords = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
    var triggerArp = function triggerArp() {
      if (!_this22.active) return;
      var chord = chords[_this22.step % chords.length];
      chord.forEach(function (f, idx) {
        setTimeout(function () {
          if (_this22.active) _this22.playChordNote(f, 1.35);
        }, idx * 140);
      });
      _this22.step++;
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
  var durSec = track.isPreview ? track.duration || 30 : track.duration || track.originDuration || 210;
  var durLabel = formatTime(durSec);
  var activeColor = isCurrent ? 'color: #fa233b;' : '';
  var fallbackCover = buildFallbackCoverForProvider(track.provider || '', track.title);
  var subParts = [track.artist || '未知歌手'];
  if (track.album && !/单曲|电台/.test(track.album)) subParts.push(track.album);else if (track.source) subParts.push(track.source);
  return '<div onclick="playTrackFromList(\'' + escapeHTML(listType) + '\', ' + idx + ')" class="am-track-row">' + '<img src="' + escapeHTML(track.cover || fallbackCover) + '" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src=\'' + fallbackCover + '\'" alt="" class="w-12 h-12 rounded-[10px] object-cover shrink-0 shadow-sm bg-white/5" loading="lazy" />' + '<div class="min-w-0 flex-1">' + '<div class="text-[14.5px] font-semibold leading-snug truncate" style="' + activeColor + '">' + escapeHTML(track.title) + '</div>' + '<div class="text-[12px] truncate mt-0.5" style="color: var(--text-sub);">' + escapeHTML(subParts.join(' · ')) + '</div>' + '</div>' + '<div class="flex items-center gap-2 shrink-0 pl-1">' + '<span class="text-[11.5px] font-medium tabular-nums" style="color: var(--text-muted);">' + durLabel + '</span>' + (isCurrent && state.isPlaying ? '<div class="flex items-end gap-[2px] h-3.5 playing"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></div>' : '') + '</div>' + '</div>';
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
    var filtered = state.selectedPluginFilter === 'ALL' ? state.searchResults : state.searchResults.filter(function (t) {
      return t.source === state.selectedPluginFilter;
    });
    if (state.onlyOriginalFilter) {
      var pure = filtered.filter(function (t) {
        return !isLikelyAiOrCover(t);
      });
      if (pure.length > 0) filtered = pure;
    }
    if (state.searchResults.length === 0) {
      searchEl.innerHTML = '';
    } else if (filtered.length === 0) {
      searchEl.innerHTML = '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">该通道暂无原唱匹配，可关闭「纯原唱」或切换「全部音源」</div>';
    } else {
      searchEl.innerHTML = filtered.map(function (t) {
        var realIdx = state.searchResults.indexOf(t);
        return createTrackRowHTML(t, 'search', realIdx);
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
  var mineLikedStat = document.getElementById('mineLikedStat');
  if (mineLikedStat) mineLikedStat.textContent = String(likedTracks.length);
  var mineRecentStat = document.getElementById('mineRecentStat');
  if (mineRecentStat) mineRecentStat.textContent = String(state.recentTracks.length);
  var minePlaylistStat = document.getElementById('minePlaylistStat');
  var syncedPlCount = Object.values(state.accountSyncedPlaylists || {}).reduce(function (s, arr) {
    return s + (Array.isArray(arr) ? arr.length : 0);
  }, 0);
  if (minePlaylistStat) minePlaylistStat.textContent = String((state.importedPlaylists || []).length + syncedPlCount);
  renderDiscoverFooter();
  renderSearchFilterBar();
  renderLibraryPlaylists();
  renderAccountsAndPlugins();
  renderQueueDrawerList();
  if (state.activePlaylistDetail) {
    refreshActivePlaylistDetailRows();
  }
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
function renderSearchFilterBar() {
  var bar = document.getElementById('searchPluginFilterBar');
  if (!bar) return;
  var enabledPlugins = state.plugins.filter(function (p) {
    return p.enabled;
  });
  var html = '<button type="button" onclick="toggleOnlyOriginalFilter()" class="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ' + (state.onlyOriginalFilter ? 'text-white' : 'coda-card') + '" style="' + (state.onlyOriginalFilter ? 'background: #fa233b;' : 'color: var(--text-sub);') + '">' + (state.onlyOriginalFilter ? '纯原唱 ✓' : '含翻唱') + '</button>' + '<button type="button" onclick="setPluginSearchFilter(\'ALL\')" class="px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ' + (state.selectedPluginFilter === 'ALL' ? 'bg-amber-500 text-black font-semibold' : 'coda-card') + '">全部音源</button>';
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
function renderLibraryPlaylists() {
  var container = document.getElementById('libraryPlaylistsGrid');
  var countLabel = document.getElementById('libraryPlaylistCountLabel');
  var segBar = document.getElementById('libraryPlaylistSegments');
  var expandWrap = document.getElementById('libraryPlaylistsExpandWrap');
  if (!container) return;
  var allItems = [];
  var segCounts = {
    ALL: 0,
    curated: 0
  };
  var segLabels = {
    ALL: '全部',
    curated: '官方精选'
  };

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
        seg: segKey,
        title: pl.title,
        subtitle: (pl.badge || '账号同步') + ' · ' + (pl.trackCount || (pl.tracks ? pl.tracks.length : 0)) + ' 首',
        cover: pl.cover || DEFAULT_TRACKS[0].cover
      });
    });
  });

  // 2. 用户通过分享链接 / 歌单 ID 永久导入的真实歌单
  var imported = state.importedPlaylists || [];
  if (imported.length) {
    segLabels.imported = '已导入';
    segCounts.imported = imported.length;
    imported.forEach(function (pl) {
      allItems.push({
        id: 'imported-' + pl.id,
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
      seg: 'curated',
      title: pl.title,
      subtitle: pl.badge + (cached && cached.length ? ' · ' + cached.length + ' 首' : ' · 官方实时'),
      cover: pl.cover
    });
  });
  segCounts.ALL = allItems.length;
  if (!segCounts[state.librarySegment]) state.librarySegment = 'ALL';

  // 渲染平台分段筛选胶囊（导入再多平台歌单也能按平台一秒筛选不杂乱）
  if (segBar) {
    var segKeys = Object.keys(segCounts).filter(function (k) {
      return segCounts[k] > 0;
    });
    segBar.innerHTML = segKeys.map(function (k) {
      var active = state.librarySegment === k;
      return '<button type="button" onclick="setLibrarySegment(\'' + k + '\')" ' + 'class="px-3 py-1 rounded-full text-[11.5px] font-medium shrink-0 transition-colors ' + (active ? 'text-white font-semibold' : 'coda-card') + '" ' + 'style="' + (active ? 'background: var(--contrast-btn-bg); color: var(--contrast-btn-fg);' : 'color: var(--text-sub);') + '">' + escapeHTML(segLabels[k] || k) + ' (' + segCounts[k] + ')' + '</button>';
    }).join('');
  }
  var filtered = state.librarySegment === 'ALL' ? allItems : allItems.filter(function (it) {
    return it.seg === state.librarySegment;
  });
  if (countLabel) {
    countLabel.textContent = filtered.length + ' 个歌单';
  }

  // 折叠预览策略：默认展示前 4 张最常用大封面，超过 4 张底部展示优雅展开按钮
  var limitShow = state.libraryExpanded ? filtered.length : 4;
  var visible = filtered.slice(0, limitShow);
  container.innerHTML = visible.map(function (item) {
    return '<div onclick="openPlaylistDetail(\'' + escapeHTML(item.id) + '\')" class="group cursor-pointer active:scale-[0.97] transition-transform">' + '<div class="aspect-square w-full rounded-[16px] overflow-hidden shadow-md bg-white/5">' + '<img src="' + escapeHTML(item.cover) + '" referrerpolicy="no-referrer" alt="" class="w-full h-full object-cover" loading="lazy" />' + '</div>' + '<div class="mt-2 px-0.5">' + '<div class="text-[13.5px] font-semibold leading-snug truncate">' + escapeHTML(item.title) + '</div>' + '<div class="text-[11.5px] truncate mt-0.5" style="color: var(--text-muted);">' + escapeHTML(item.subtitle) + '</div>' + '</div>' + '</div>';
  }).join('');
  if (expandWrap) {
    if (filtered.length > 4) {
      expandWrap.classList.remove('hidden');
      expandWrap.innerHTML = '<button type="button" onclick="toggleLibraryExpand()" class="px-4 py-1.5 rounded-full coda-card text-[12px] font-medium active:scale-95 transition-transform" style="color: var(--text-sub);">' + (state.libraryExpanded ? '收起部分歌单 ∧' : '展开全部 ' + filtered.length + ' 个歌单 ⌄') + '</button>';
    } else {
      expandWrap.classList.add('hidden');
      expandWrap.innerHTML = '';
    }
  }
}

/* 真实拉取网易云官方歌单详情（支持传入用户登录 Cookie，返回完整真实曲目数组） */
function fetchNeteasePlaylistById(_x, _x2, _x3) {
  return _fetchNeteasePlaylistById.apply(this, arguments);
}
function _fetchNeteasePlaylistById() {
  _fetchNeteasePlaylistById = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee23(playlistId, cookieStr, limitCount) {
    var headers, url, res, raw, r, pl, tracks;
    return _regenerator().w(function (_context23) {
      while (1) switch (_context23.n) {
        case 0:
          headers = {
            Referer: 'https://music.163.com/'
          };
          if (cookieStr) headers.Cookie = cookieStr;
          url = 'https://music.163.com/api/v6/playlist/detail?id=' + encodeURIComponent(playlistId) + '&n=' + (limitCount || 60);
          res = null;
          if (!nativeBridge.isNativeAndroid()) {
            _context23.n = 2;
            break;
          }
          _context23.n = 1;
          return nativeBridge.httpRequest({
            url: url,
            method: 'POST',
            headers: headers,
            timeoutMs: 9000
          });
        case 1:
          raw = _context23.v;
          if (raw && raw.ok && raw.body) {
            try {
              res = JSON.parse(raw.body);
            } catch (_) {}
          }
          _context23.n = 4;
          break;
        case 2:
          _context23.n = 3;
          return smartFetchJson(url, 6500, headers);
        case 3:
          r = _context23.v;
          if (r.ok) res = r.data;
        case 4:
          if (!(!res || res.code !== 200 || !res.playlist || !Array.isArray(res.playlist.tracks))) {
            _context23.n = 5;
            break;
          }
          return _context23.a(2, null);
        case 5:
          pl = res.playlist;
          tracks = pl.tracks.filter(function (s) {
            return s && s.id && s.name;
          }).map(function (s) {
            var artistStr = Array.isArray(s.ar) ? s.ar.map(function (a) {
              return a.name;
            }).filter(Boolean).join('/') : '未知歌手';
            var sec = s.dt ? Math.round(s.dt / 1000) : 210;
            var pic = s.al && s.al.picUrl ? normalizeHttpCover(s.al.picUrl) + '?param=500y500' : DEFAULT_TRACKS[0].cover;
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
          return _context23.a(2, {
            id: String(pl.id),
            title: pl.name || '歌单 #' + playlistId,
            desc: pl.description ? String(pl.description).slice(0, 80) : '共 ' + tracks.length + ' 首歌曲',
            cover: normalizeHttpCover(pl.coverImgUrl) || (tracks[0] ? tracks[0].cover : DEFAULT_TRACKS[0].cover),
            trackCount: pl.trackCount || tracks.length,
            tracks: tracks
          });
      }
    }, _callee23);
  }));
  return _fetchNeteasePlaylistById.apply(this, arguments);
}
/* 网易云登录后自动拉取该账号真实的「我喜欢的音乐」和全部个人歌单 */
function syncRealNeteaseUserPlaylists(_x4) {
  return _syncRealNeteaseUserPlaylists.apply(this, arguments);
}
function _syncRealNeteaseUserPlaylists() {
  _syncRealNeteaseUserPlaylists = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee24(acc) {
    var cookieHeader, uid, accRes, accJson, plRes, plJson, syncedList, _t19;
    return _regenerator().w(function (_context24) {
      while (1) switch (_context24.p = _context24.n) {
        case 0:
          if (!(!acc || acc.id !== 'netease' || !acc.localToken || !nativeBridge.isNativeAndroid())) {
            _context24.n = 1;
            break;
          }
          return _context24.a(2);
        case 1:
          _context24.p = 1;
          cookieHeader = acc.localToken.includes('=') ? acc.localToken : 'MUSIC_U=' + acc.localToken;
          uid = acc.uid || ''; // 1. 通过真实 Cookie 查询当前登录用户的真实 UID 与昵称
          _context24.n = 2;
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
          accRes = _context24.v;
          if (accRes && accRes.ok && accRes.body) {
            accJson = JSON.parse(accRes.body);
            if (accJson && accJson.profile && accJson.profile.userId) {
              uid = String(accJson.profile.userId);
              acc.uid = uid;
              if (accJson.profile.nickname) acc.user = accJson.profile.nickname;
              saveAccountsToLocal();
            }
          }
          if (uid) {
            _context24.n = 3;
            break;
          }
          return _context24.a(2);
        case 3:
          _context24.n = 4;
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
          plRes = _context24.v;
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
          _context24.n = 6;
          break;
        case 5:
          _context24.p = 5;
          _t19 = _context24.v;
        case 6:
          return _context24.a(2);
      }
    }, _callee24, null, [[1, 5]]);
  }));
  return _syncRealNeteaseUserPlaylists.apply(this, arguments);
}
/* 独立并发拉取多歌手原唱集合（彻底解决拼串搜不出歌的 BUG） */
function fetchMultiArtistCollection(_x5, _x6, _x7, _x8) {
  return _fetchMultiArtistCollection.apply(this, arguments);
}
function _fetchMultiArtistCollection() {
  _fetchMultiArtistCollection = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee25(artists, limitTotal, badge, region) {
    var list, settled, buckets, merged, seen, maxLen, i, b, t, k;
    return _regenerator().w(function (_context25) {
      while (1) switch (_context25.n) {
        case 0:
          list = Array.isArray(artists) ? artists : [];
          if (list.length) {
            _context25.n = 1;
            break;
          }
          return _context25.a(2, []);
        case 1:
          _context25.n = 2;
          return Promise.allSettled(list.map(function (a) {
            return fetchMultiSourceTracks(a, 10, badge, region);
          }));
        case 2:
          settled = _context25.v;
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
            _context25.n = 10;
            break;
          }
          b = 0;
        case 4:
          if (!(b < buckets.length)) {
            _context25.n = 8;
            break;
          }
          t = buckets[b][i];
          if (t) {
            _context25.n = 5;
            break;
          }
          return _context25.a(3, 7);
        case 5:
          k = normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
          if (!seen.has(k)) {
            _context25.n = 6;
            break;
          }
          return _context25.a(3, 7);
        case 6:
          seen.add(k);
          merged.push(t);
          if (!(merged.length >= (limitTotal || 24))) {
            _context25.n = 7;
            break;
          }
          return _context25.a(3, 8);
        case 7:
          b++;
          _context25.n = 4;
          break;
        case 8:
          if (!(merged.length >= (limitTotal || 24))) {
            _context25.n = 9;
            break;
          }
          return _context25.a(3, 10);
        case 9:
          i++;
          _context25.n = 3;
          break;
        case 10:
          syncLikedFlagsAcrossLists();
          return _context25.a(2, merged);
      }
    }, _callee25);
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
function openPlaylistDetail(_x9) {
  return _openPlaylistDetail.apply(this, arguments);
}
function _openPlaylistDetail() {
  _openPlaylistDetail = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee27(playlistId) {
    var sw, si, detail, tracks, firstRealCover, _tracks, _firstRealCover, _tracks2, _firstRealCover2, parts, accId, plId, arr, pl, acc, cookieStr, impId, _pl, _accId, _acc, syncedList, _tracks3, _pl2, cached;
    return _regenerator().w(function (_context27) {
      while (1) switch (_context27.n) {
        case 0:
          plDetailSearchKeyword = '';
          sw = document.getElementById('plDetailSearchWrap');
          si = document.getElementById('plDetailSearchInput');
          if (sw) sw.classList.add('hidden');
          if (si) si.value = '';
          detail = null;
          if (!(playlistId === 'liked')) {
            _context27.n = 1;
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
          _context27.n = 12;
          break;
        case 1:
          if (!(playlistId === 'recent')) {
            _context27.n = 2;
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
          _context27.n = 12;
          break;
        case 2:
          if (!(playlistId === 'local')) {
            _context27.n = 3;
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
          _context27.n = 12;
          break;
        case 3:
          if (!playlistId.startsWith('synced-')) {
            _context27.n = 5;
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
            _context27.n = 4;
            break;
          }
          return _context27.a(2);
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
            fetchNeteasePlaylistById(pl.id, cookieStr, 100).then(function (loaded) {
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
          }
          _context27.n = 12;
          break;
        case 5:
          if (!playlistId.startsWith('imported-')) {
            _context27.n = 7;
            break;
          }
          impId = playlistId.replace('imported-', '');
          _pl = (state.importedPlaylists || []).find(function (p) {
            return String(p.id) === String(impId);
          });
          if (_pl) {
            _context27.n = 6;
            break;
          }
          return _context27.a(2);
        case 6:
          detail = {
            id: playlistId,
            title: _pl.title,
            desc: _pl.desc || '永久本地导入歌单',
            badge: _pl.badge || '导入歌单',
            cover: _pl.cover || DEFAULT_TRACKS[1].cover,
            tint: _pl.tint || '#2563eb',
            secondary: '#0f172a',
            tracks: _pl.tracks || []
          };
          _context27.n = 12;
          break;
        case 7:
          if (!playlistId.startsWith('account-')) {
            _context27.n = 10;
            break;
          }
          _accId = playlistId.replace('account-', '');
          _acc = state.accounts.find(function (a) {
            return a.id === _accId;
          });
          if (_acc) {
            _context27.n = 8;
            break;
          }
          return _context27.a(2);
        case 8:
          syncedList = state.accountSyncedPlaylists[_acc.id];
          if (!(Array.isArray(syncedList) && syncedList.length > 0)) {
            _context27.n = 9;
            break;
          }
          openPlaylistDetail('synced-' + _acc.id + '-' + syncedList[0].id);
          return _context27.a(2);
        case 9:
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
          _context27.n = 12;
          break;
        case 10:
          _pl2 = CURATED_PLAYLISTS.find(function (p) {
            return p.id === playlistId;
          });
          if (_pl2) {
            _context27.n = 11;
            break;
          }
          return _context27.a(2);
        case 11:
          cached = curatedPlaylistCache[_pl2.id];
          detail = {
            id: _pl2.id,
            title: _pl2.title,
            desc: _pl2.desc,
            badge: _pl2.badge,
            cover: _pl2.cover,
            tint: _pl2.tint,
            secondary: _pl2.secondary,
            loading: !(cached && cached.length >= 6),
            tracks: cached && cached.length >= 6 ? cached : []
          };
          if (!cached || cached.length < 6) {
            _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee26() {
              var loadedTracks, official, extra, seen;
              return _regenerator().w(function (_context26) {
                while (1) switch (_context26.n) {
                  case 0:
                    loadedTracks = [];
                    if (!_pl2.neteasePlaylistId) {
                      _context26.n = 2;
                      break;
                    }
                    _context26.n = 1;
                    return fetchNeteasePlaylistById(_pl2.neteasePlaylistId, '', 30);
                  case 1:
                    official = _context26.v;
                    if (official && official.tracks && official.tracks.length) {
                      loadedTracks = official.tracks;
                    }
                  case 2:
                    if (!(loadedTracks.length < 15 && Array.isArray(_pl2.queries))) {
                      _context26.n = 4;
                      break;
                    }
                    _context26.n = 3;
                    return fetchMultiArtistCollection(_pl2.queries, 24, _pl2.badge, _pl2.region || 'all');
                  case 3:
                    extra = _context26.v;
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
                      curatedPlaylistCache[_pl2.id] = loadedTracks.slice(0, 30);
                      syncLikedFlagsAcrossLists();
                      renderLibraryPlaylists();
                      if (state.activePlaylistDetail && state.activePlaylistDetail.id === _pl2.id) {
                        state.activePlaylistDetail.loading = false;
                        state.activePlaylistDetail.tracks = curatedPlaylistCache[_pl2.id];
                        refreshActivePlaylistDetailRows();
                      }
                    } else if (state.activePlaylistDetail && state.activePlaylistDetail.id === _pl2.id) {
                      state.activePlaylistDetail.loading = false;
                      refreshActivePlaylistDetailRows();
                    }
                  case 5:
                    return _context26.a(2);
                }
              }, _callee26);
            }))();
          }
        case 12:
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
        case 13:
          return _context27.a(2);
      }
    }, _callee27);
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
  _openCurrentArtistPage = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee28() {
    var track, primaryArtist, cacheKey, cached, detail, sw, si, fetched, artistNorm, pureArtistTracks, finalList;
    return _regenerator().w(function (_context28) {
      while (1) switch (_context28.n) {
        case 0:
          track = state.queue[state.currentIndex];
          if (!(!track || !track.artist)) {
            _context28.n = 1;
            break;
          }
          return _context28.a(2);
        case 1:
          primaryArtist = String(track.artist).split(/[\/,&、]/)[0].trim();
          if (!(!primaryArtist || primaryArtist === '未知歌手' || primaryArtist === '本地无损音频')) {
            _context28.n = 2;
            break;
          }
          showMiniNotice('暂无该歌手的在线曲库信息');
          return _context28.a(2);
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
            _context28.n = 4;
            break;
          }
          _context28.n = 3;
          return fetchMultiSourceTracks(primaryArtist, 32, '', 'all');
        case 3:
          fetched = _context28.v;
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
          return _context28.a(2);
      }
    }, _callee28);
  }));
  return _openCurrentArtistPage.apply(this, arguments);
}
function closePlaylistDetail() {
  document.getElementById('playlistDetailPage').classList.remove('open');
  state.activePlaylistDetail = null;
  syncFloatingGearVisibility();
  syncSearchStageMode();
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
    // 苹果 HIG 极简单色线性微图标（彻底告别图 2 五颜六色粗暴方块）
    var glyphSvgMap = {
      kugou_concept: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"></circle><path d="M9.5 8.5v7M9.5 12l5-3.5M11.5 11l3.5 4.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
      netease: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 4a8 8 0 1 0 8 8" stroke-linecap="round"></path><path d="M12 8v7a2.5 2.5 0 1 1-2.5-2.5" stroke-linecap="round" stroke-linejoin="round"></path><path d="M12 8l5-1.5" stroke-linecap="round"></path></svg>',
      qqmusic: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 18V6l10-2v12" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="6.5" cy="18" r="2.5"></circle><circle cx="16.5" cy="16" r="2.5"></circle></svg>',
      kugou: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="6 4 20 12 6 20 6 4" stroke-linejoin="round"></polygon></svg>',
      soda: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3v12.5a3.5 3.5 0 1 1-2.5-3.35" stroke-linecap="round"></path><path d="M12 6c2.5 0 4.5 1.2 5.5 3" stroke-linecap="round"></path></svg>',
      spotify: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"></circle><path d="M8 10.2c2.8-.8 5.8-.6 8.2.7"></path><path d="M8.8 13.3c2.2-.6 4.6-.4 6.5.6"></path><path d="M9.6 16.2c1.6-.4 3.4-.3 4.8.5"></path></svg>'
    };
    accGrid.innerHTML = state.accounts.map(function (acc) {
      var glyph = glyphSvgMap[acc.id] || glyphSvgMap.qqmusic;
      return '<button type="button" onclick="handleAccountCardTap(\'' + acc.id + '\')" class="am-grouped-row w-full text-left active:opacity-70 transition-opacity">' + '<div class="flex items-center gap-3 min-w-0 flex-1">' + '<span class="am-platform-glyph' + (acc.connected ? ' connected' : '') + '">' + glyph + '</span>' + '<span class="text-[14.5px] font-medium truncate">' + escapeHTML(acc.name) + '</span>' + '</div>' + '<div class="flex items-center gap-1.5 shrink-0">' + (acc.connected ? '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>' : '') + '<span class="text-[12px] ' + (acc.connected ? 'text-emerald-400 font-medium' : '') + '" style="' + (acc.connected ? '' : 'color: var(--text-muted);') + '">' + (acc.connected ? escapeHTML(acc.user) : '未连接') + '</span>' + '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color: var(--text-muted);"><polyline points="9 18 15 12 9 6"></polyline></svg>' + '</div>' + '</button>';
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
      return '<div class="am-grouped-row">' + '<div class="min-w-0 flex-1">' + '<div class="text-[14px] font-semibold truncate">' + escapeHTML(p.name) + '</div>' + '<div class="text-[11.5px] truncate mt-0.5" style="color: var(--text-muted);">' + escapeHTML(p.desc || '自定义扩展音源') + '</div>' + '</div>' + '<button type="button" onclick="togglePluginEnabled(' + idx + ')" aria-label="切换音源开关" class="w-11 rounded-full p-0.5 transition-colors shrink-0 flex items-center ' + (p.enabled ? 'bg-emerald-500 justify-end' : 'justify-start') + '" style="height:24px;' + (p.enabled ? '' : 'background: var(--input-bg); border: 1px solid var(--card-border);') + '">' + '<span class="w-5 h-5 rounded-full bg-white shadow"></span>' + '</button>' + '</div>';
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
function smartFetchJson(_x0, _x1, _x10) {
  return _smartFetchJson.apply(this, arguments);
}
function _smartFetchJson() {
  _smartFetchJson = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee29(url, timeoutMs, headers) {
    var res, r, data, _t20, _t21;
    return _regenerator().w(function (_context29) {
      while (1) switch (_context29.p = _context29.n) {
        case 0:
          if (!nativeBridge.isNativeAndroid()) {
            _context29.n = 6;
            break;
          }
          _context29.n = 1;
          return nativeBridge.httpGet(url, timeoutMs || 9000, headers || {});
        case 1:
          res = _context29.v;
          if (res) {
            _context29.n = 2;
            break;
          }
          return _context29.a(2, {
            ok: false,
            status: 0,
            data: null
          });
        case 2:
          if (!(res.status === 429)) {
            _context29.n = 3;
            break;
          }
          return _context29.a(2, {
            ok: false,
            status: 429,
            data: null
          });
        case 3:
          if (!(!res.ok || !res.body)) {
            _context29.n = 4;
            break;
          }
          return _context29.a(2, {
            ok: false,
            status: res.status || 0,
            data: null
          });
        case 4:
          _context29.p = 4;
          return _context29.a(2, {
            ok: true,
            status: res.status,
            data: JSON.parse(res.body)
          });
        case 5:
          _context29.p = 5;
          _t20 = _context29.v;
          return _context29.a(2, {
            ok: false,
            status: res.status,
            data: null
          });
        case 6:
          _context29.p = 6;
          _context29.n = 7;
          return fetchWithTimeout(url, timeoutMs || 6500);
        case 7:
          r = _context29.v;
          if (!(r.status === 429)) {
            _context29.n = 8;
            break;
          }
          return _context29.a(2, {
            ok: false,
            status: 429,
            data: null
          });
        case 8:
          if (r.ok) {
            _context29.n = 9;
            break;
          }
          return _context29.a(2, {
            ok: false,
            status: r.status,
            data: null
          });
        case 9:
          _context29.n = 10;
          return r.json();
        case 10:
          data = _context29.v;
          return _context29.a(2, {
            ok: true,
            status: r.status,
            data: data
          });
        case 11:
          _context29.p = 11;
          _t21 = _context29.v;
          return _context29.a(2, {
            ok: false,
            status: 0,
            data: null
          });
      }
    }, _callee29, null, [[6, 11], [4, 5]]);
  }));
  return _smartFetchJson.apply(this, arguments);
}
function gdApiRequest(_x11) {
  return _gdApiRequest.apply(this, arguments);
}
function _gdApiRequest() {
  _gdApiRequest = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee30(params) {
    var now, gap, qs, url, res;
    return _regenerator().w(function (_context30) {
      while (1) switch (_context30.n) {
        case 0:
          now = Date.now();
          if (!(now < gdCooldownUntil)) {
            _context30.n = 1;
            break;
          }
          return _context30.a(2, null);
        case 1:
          // 温和节流，遵守 GD 音乐台频控
          gap = now - gdLastReqTs;
          if (!(gap < 380)) {
            _context30.n = 2;
            break;
          }
          _context30.n = 2;
          return new Promise(function (r) {
            return setTimeout(r, 380 - gap);
          });
        case 2:
          gdLastReqTs = Date.now();
          qs = Object.keys(params).map(function (k) {
            return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
          }).join('&');
          url = GD_API_BASE + '?' + qs;
          _context30.n = 3;
          return smartFetchJson(url, 9000);
        case 3:
          res = _context30.v;
          if (!(res.status === 429)) {
            _context30.n = 4;
            break;
          }
          gdCooldownUntil = Date.now() + 10000;
          return _context30.a(2, null);
        case 4:
          return _context30.a(2, res.ok ? res.data : null);
      }
    }, _callee30);
  }));
  return _gdApiRequest.apply(this, arguments);
}
function formatQualityBadge(br) {
  var n = Number(br || 320);
  if (n >= 900) return 'Hi-Res 母带';
  if (n >= 700) return '无损 FLAC';
  if (n >= 300) return '高品 320K';
  if (n >= 180) return '较高 192K';
  return '标准 128K';
}

/* 使用用户已登录的真实网易云 MUSIC_U 凭证直连网易云官方无损/高品播放接口（零第三方限流、100% 官方原版） */
function resolveNeteaseAuthenticatedUrl(_x12, _x13) {
  return _resolveNeteaseAuthenticatedUrl.apply(this, arguments);
}
function _resolveNeteaseAuthenticatedUrl() {
  _resolveNeteaseAuthenticatedUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee31(neteaseId, preferredBr) {
    var neAcc, cookieHeader, levelMap, targetLevel, res, json, item, actualBr, _t22;
    return _regenerator().w(function (_context31) {
      while (1) switch (_context31.p = _context31.n) {
        case 0:
          if (!(!neteaseId || !nativeBridge.isNativeAndroid())) {
            _context31.n = 1;
            break;
          }
          return _context31.a(2, null);
        case 1:
          neAcc = state.accounts.find(function (a) {
            return a.id === 'netease' && a.connected && a.localToken;
          });
          if (neAcc) {
            _context31.n = 2;
            break;
          }
          return _context31.a(2, null);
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
          _context31.p = 3;
          _context31.n = 4;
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
          res = _context31.v;
          if (!(res && res.ok && res.body)) {
            _context31.n = 5;
            break;
          }
          json = JSON.parse(res.body);
          item = json && Array.isArray(json.data) ? json.data[0] : null;
          if (!(item && item.url && typeof item.url === 'string' && item.url.startsWith('http') && !item.freeTrialInfo)) {
            _context31.n = 5;
            break;
          }
          actualBr = item.br ? Math.round(item.br / 1000) : Number(preferredBr || 320);
          return _context31.a(2, {
            url: item.url.replace(/^http:\/\//, 'https://'),
            br: actualBr,
            size: Number(item.size || 0),
            source: 'netease-official'
          });
        case 5:
          _context31.n = 7;
          break;
        case 6:
          _context31.p = 6;
          _t22 = _context31.v;
        case 7:
          return _context31.a(2, null);
      }
    }, _callee31, null, [[3, 6]]);
  }));
  return _resolveNeteaseAuthenticatedUrl.apply(this, arguments);
}
function resolveGdTrackUrl(_x14, _x15, _x16) {
  return _resolveGdTrackUrl.apply(this, arguments);
}
function _resolveGdTrackUrl() {
  _resolveGdTrackUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee32(source, trackId, overrideBr) {
    var pref, cacheKey, cached, official, allOrder, startIdx, bitrates, i, data, sizeBytes, result;
    return _regenerator().w(function (_context32) {
      while (1) switch (_context32.n) {
        case 0:
          if (!(!source || !trackId)) {
            _context32.n = 1;
            break;
          }
          return _context32.a(2, null);
        case 1:
          pref = String(overrideBr || state.preferredQuality || '320');
          cacheKey = source + ':' + trackId + ':' + pref;
          cached = sourceCache.url.get(cacheKey);
          if (!(cached && Date.now() - cached.ts < 15 * 60 * 1000)) {
            _context32.n = 2;
            break;
          }
          return _context32.a(2, cached.value);
        case 2:
          if (!(source === 'netease')) {
            _context32.n = 4;
            break;
          }
          _context32.n = 3;
          return resolveNeteaseAuthenticatedUrl(trackId, pref);
        case 3:
          official = _context32.v;
          if (!(official && official.url)) {
            _context32.n = 4;
            break;
          }
          sourceCache.url.set(cacheKey, {
            ts: Date.now(),
            value: official
          });
          return _context32.a(2, official);
        case 4:
          allOrder = ['999', '740', '320', '192', '128'];
          startIdx = Math.max(0, allOrder.indexOf(pref));
          bitrates = allOrder.slice(startIdx);
          i = 0;
        case 5:
          if (!(i < bitrates.length)) {
            _context32.n = 10;
            break;
          }
          _context32.n = 6;
          return gdApiRequest({
            types: 'url',
            source: source,
            id: String(trackId),
            br: bitrates[i]
          });
        case 6:
          data = _context32.v;
          if (!(data && data.url && typeof data.url === 'string' && data.url.startsWith('http'))) {
            _context32.n = 8;
            break;
          }
          sizeBytes = Number(data.size || 0);
          if (!(sizeBytes > 0 && sizeBytes < 150000)) {
            _context32.n = 7;
            break;
          }
          return _context32.a(3, 9);
        case 7:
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
          return _context32.a(2, result);
        case 8:
          if (!(Date.now() < gdCooldownUntil)) {
            _context32.n = 9;
            break;
          }
          return _context32.a(3, 10);
        case 9:
          i++;
          _context32.n = 5;
          break;
        case 10:
          return _context32.a(2, null);
      }
    }, _callee32);
  }));
  return _resolveGdTrackUrl.apply(this, arguments);
}
/* 曲目原唱指纹锁定：成功解析出原版完整流后，把精准 provider + id 回写进收藏库，以后回去听永不变翻唱！ */
function pinResolvedSourceToTrack(track, prov, provId, br) {
  if (!track || !prov || !provId) return;
  track.pinnedProvider = prov;
  track.pinnedTrackId = String(provId);
  track.provider = prov;
  track.providerTrackId = String(provId);
  if (prov === 'netease') track.neteaseId = String(provId);
  if (prov === 'joox') track.jooxId = String(provId);
  track.qualityTag = formatQualityBadge(br);

  // 同步回写到红心喜欢列表并持久化
  var likedHit = (state.likedTracks || []).find(function (t) {
    return t.id === track.id;
  });
  if (likedHit) {
    likedHit.pinnedProvider = prov;
    likedHit.pinnedTrackId = String(provId);
    likedHit.provider = prov;
    likedHit.providerTrackId = String(provId);
    if (prov === 'netease') likedHit.neteaseId = String(provId);
    if (prov === 'joox') likedHit.jooxId = String(provId);
    likedHit.qualityTag = track.qualityTag;
    persistUserVault();
  }
}
function resolveGdTrackPic(_x17, _x18) {
  return _resolveGdTrackPic.apply(this, arguments);
}
function _resolveGdTrackPic() {
  _resolveGdTrackPic = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee33(source, picId) {
    var cacheKey, cached, data, cover;
    return _regenerator().w(function (_context33) {
      while (1) switch (_context33.n) {
        case 0:
          if (!(!source || !picId)) {
            _context33.n = 1;
            break;
          }
          return _context33.a(2, '');
        case 1:
          if (!(String(picId).startsWith('http') || String(picId).startsWith('//'))) {
            _context33.n = 2;
            break;
          }
          return _context33.a(2, normalizeHttpCover(picId));
        case 2:
          cacheKey = source + ':' + picId;
          cached = sourceCache.pic.get(cacheKey);
          if (!cached) {
            _context33.n = 3;
            break;
          }
          return _context33.a(2, cached);
        case 3:
          _context33.n = 4;
          return gdApiRequest({
            types: 'pic',
            source: source,
            id: String(picId),
            size: '500'
          });
        case 4:
          data = _context33.v;
          if (!(data && data.url)) {
            _context33.n = 5;
            break;
          }
          cover = normalizeHttpCover(data.url);
          sourceCache.pic.set(cacheKey, cover);
          return _context33.a(2, cover);
        case 5:
          return _context33.a(2, '');
      }
    }, _callee33);
  }));
  return _resolveGdTrackPic.apply(this, arguments);
}
function fetchRealLyricsIfNeeded(_x19) {
  return _fetchRealLyricsIfNeeded.apply(this, arguments);
}
function _fetchRealLyricsIfNeeded() {
  _fetchRealLyricsIfNeeded = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee34(track) {
    var applyParsedLyrics, r, lrcData, q, _r, arr, best, plainLines, dur, _t23, _t24, _t25;
    return _regenerator().w(function (_context34) {
      while (1) switch (_context34.p = _context34.n) {
        case 0:
          if (!(!track || track.lyricsFetched)) {
            _context34.n = 1;
            break;
          }
          return _context34.a(2);
        case 1:
          track.lyricsFetched = true;
          if (!isInstrumentalTrack(track)) {
            _context34.n = 2;
            break;
          }
          track.lyrics = [];
          track.isInstrumental = true;
          if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            renderLyricsStage();
          }
          return _context34.a(2);
        case 2:
          applyParsedLyrics = function applyParsedLyrics(lrcStr) {
            var parsed = parseLrcText(lrcStr);
            if (parsed.length >= 3) {
              track.lyrics = parsed;
              if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
                renderLyricsStage();
              }
              return true;
            }
            return false;
          }; // 1. 优先尝试 Vkeys QQ/网易云歌词（全华语/日音/欧美精准同步，零限流）
          _context34.p = 3;
          if (!track.tencentId) {
            _context34.n = 5;
            break;
          }
          _context34.n = 4;
          return smartFetchJson(VKEYS_BASE + '/tencent/lyric?id=' + encodeURIComponent(track.tencentId), 5500);
        case 4:
          r = _context34.v;
          if (!(r.ok && r.data && r.data.data && r.data.data.lrc && applyParsedLyrics(r.data.data.lrc))) {
            _context34.n = 5;
            break;
          }
          return _context34.a(2);
        case 5:
          _context34.n = 7;
          break;
        case 6:
          _context34.p = 6;
          _t23 = _context34.v;
        case 7:
          _context34.p = 7;
          if (!((track.provider === 'netease' || track.provider === 'joox') && (track.lyricId || track.providerTrackId))) {
            _context34.n = 9;
            break;
          }
          _context34.n = 8;
          return gdApiRequest({
            types: 'lyric',
            source: track.provider,
            id: String(track.lyricId || track.providerTrackId)
          });
        case 8:
          lrcData = _context34.v;
          if (!(lrcData && lrcData.lyric && applyParsedLyrics(lrcData.lyric))) {
            _context34.n = 9;
            break;
          }
          return _context34.a(2);
        case 9:
          _context34.n = 11;
          break;
        case 10:
          _context34.p = 10;
          _t24 = _context34.v;
        case 11:
          _context34.p = 11;
          q = encodeURIComponent((track.title + ' ' + track.artist.split('/')[0]).trim());
          _context34.n = 12;
          return smartFetchJson('https://lrclib.net/api/search?q=' + q, 4500);
        case 12:
          _r = _context34.v;
          arr = _r.ok ? _r.data : null;
          if (!(Array.isArray(arr) && arr.length > 0)) {
            _context34.n = 16;
            break;
          }
          best = arr.find(function (item) {
            return item.syncedLyrics;
          }) || arr[0];
          if (!best.instrumental) {
            _context34.n = 13;
            break;
          }
          track.lyrics = [];
          track.isInstrumental = true;
          _context34.n = 15;
          break;
        case 13:
          if (!(best.syncedLyrics && applyParsedLyrics(best.syncedLyrics))) {
            _context34.n = 14;
            break;
          }
          return _context34.a(2);
        case 14:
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
        case 15:
          if (state.queue[state.currentIndex] && state.queue[state.currentIndex].id === track.id) {
            renderLyricsStage();
          }
        case 16:
          _context34.n = 18;
          break;
        case 17:
          _context34.p = 17;
          _t25 = _context34.v;
        case 18:
          return _context34.a(2);
      }
    }, _callee34, null, [[11, 17], [7, 10], [3, 6]]);
  }));
  return _fetchRealLyricsIfNeeded.apply(this, arguments);
}
function hydrateTrackAudioIfNeeded(_x20, _x21) {
  return _hydrateTrackAudioIfNeeded.apply(this, arguments);
}
function _hydrateTrackAudioIfNeeded() {
  _hydrateTrackAudioIfNeeded = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee35(track, forceRetry) {
    var failedProviders, primaryArtist, searchTerm, mod, mediaRes, directCandidates, triedDirect, d, cand, key, resolved, preferChinese, fallbackOrder, i, prov, candidates, mapped, best, bestScore, _resolved, gdList, _mapped, sorted, j, item, _resolved2, res, data, hit, _t26, _t27;
    return _regenerator().w(function (_context35) {
      while (1) switch (_context35.p = _context35.n) {
        case 0:
          if (!(!track || track.isLocal)) {
            _context35.n = 1;
            break;
          }
          return _context35.a(2, track ? track.audioUrl : '');
        case 1:
          if (!(!forceRetry && track.audioUrl && !track.isPreview)) {
            _context35.n = 2;
            break;
          }
          return _context35.a(2, track.audioUrl);
        case 2:
          failedProviders = track._failedProviders || {};
          track._failedProviders = failedProviders;
          primaryArtist = (track.artist || '').split(/[\/,&、]/)[0].trim();
          searchTerm = (track.searchQuery || track.title + ' ' + primaryArtist).trim(); // 0. 若该曲目来自用户导入的真实 MusicFree 插件，优先调用插件自带的 getMediaSource
          if (!(track.provider === 'custom-plugin' && track.customPluginId && runtimePlugins.has(track.customPluginId) && !failedProviders['custom-plugin'])) {
            _context35.n = 8;
            break;
          }
          _context35.p = 3;
          mod = runtimePlugins.get(track.customPluginId);
          if (!(mod && typeof mod.getMediaSource === 'function')) {
            _context35.n = 5;
            break;
          }
          _context35.n = 4;
          return mod.getMediaSource(track.customRawItem || track, 'high');
        case 4:
          mediaRes = _context35.v;
          if (!(mediaRes && mediaRes.url && /^https?:\/\//.test(mediaRes.url))) {
            _context35.n = 5;
            break;
          }
          track.audioUrl = mediaRes.url;
          track.isPreview = false;
          track.qualityTag = '插件直链';
          return _context35.a(2, track.audioUrl);
        case 5:
          _context35.n = 7;
          break;
        case 6:
          _context35.p = 6;
          _t26 = _context35.v;
        case 7:
          failedProviders['custom-plugin'] = true;
        case 8:
          if (!(track.provider === 'audius' && track.providerTrackId && !failedProviders.audius && isProviderEnabled('audius'))) {
            _context35.n = 9;
            break;
          }
          track.audioUrl = AUDIUS_BASE + '/tracks/' + encodeURIComponent(track.providerTrackId) + '/stream?app_name=JoeFree';
          track.isPreview = false;
          track.qualityTag = '全球全曲流';
          return _context35.a(2, track.audioUrl);
        case 9:
          directCandidates = []; // 最高优先级：使用之前已成功锁定验证过的原唱指纹通道（绝不变翻唱！）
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
          if (track.neteaseId && (!track.providerTrackId || track.provider !== 'netease')) directCandidates.push({
            prov: 'netease',
            id: track.neteaseId
          });
          if (track.jooxId && (!track.providerTrackId || track.provider !== 'joox')) directCandidates.push({
            prov: 'joox',
            id: track.jooxId
          });
          if (track.provider === 'bilibili' && track.providerTrackId) directCandidates.push({
            prov: 'bilibili',
            id: track.providerTrackId
          });
          triedDirect = new Set();
          d = 0;
        case 10:
          if (!(d < directCandidates.length)) {
            _context35.n = 15;
            break;
          }
          cand = directCandidates[d];
          key = cand.prov + ':' + cand.id;
          if (!(triedDirect.has(key) || failedProviders[cand.prov] || !isProviderEnabled(cand.prov))) {
            _context35.n = 11;
            break;
          }
          return _context35.a(3, 14);
        case 11:
          triedDirect.add(key);
          _context35.n = 12;
          return resolveGdTrackUrl(cand.prov, cand.id);
        case 12:
          resolved = _context35.v;
          if (!(resolved && resolved.url)) {
            _context35.n = 13;
            break;
          }
          track.audioUrl = resolved.url;
          track.isPreview = false;
          pinResolvedSourceToTrack(track, cand.prov, cand.id, resolved.br);
          ensureTrackRealCover(track);
          return _context35.a(2, track.audioUrl);
        case 13:
          failedProviders[cand.prov] = true;
        case 14:
          d++;
          _context35.n = 10;
          break;
        case 15:
          // 2. 跨源智能原唱完整版解析：严格原唱置信度门禁（>= 25 且排除翻唱/AI，绝不误播别人唱的！）
          preferChinese = /[\u4e00-\u9fa5]/.test(searchTerm) || track.genre === 'chinese';
          fallbackOrder = preferChinese ? ['netease', 'joox'] : ['joox', 'netease'];
          i = 0;
        case 16:
          if (!(i < fallbackOrder.length)) {
            _context35.n = 30;
            break;
          }
          prov = fallbackOrder[i];
          if (!(failedProviders[prov] || !isProviderEnabled(prov))) {
            _context35.n = 17;
            break;
          }
          return _context35.a(3, 29);
        case 17:
          if (!(prov === 'netease')) {
            _context35.n = 23;
            break;
          }
          _context35.n = 18;
          return searchNeteaseDirect(searchTerm, 10, '');
        case 18:
          candidates = _context35.v;
          if (candidates.length) {
            _context35.n = 20;
            break;
          }
          _context35.n = 19;
          return searchVkeysNetease(searchTerm, 10, '');
        case 19:
          candidates = _context35.v;
        case 20:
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
          best = pickBestOriginalMatch(mapped, track.title, primaryArtist);
          bestScore = best ? scoreOriginalMatchPair(best, track.title, primaryArtist) : -999;
          if (!(best && best.id && bestScore >= 25 && !isLikelyAiOrCover(best))) {
            _context35.n = 22;
            break;
          }
          _context35.n = 21;
          return resolveGdTrackUrl('netease', best.id);
        case 21:
          _resolved = _context35.v;
          if (!(_resolved && _resolved.url)) {
            _context35.n = 22;
            break;
          }
          track.lyricId = best.id;
          track.audioUrl = _resolved.url;
          track.isPreview = false;
          track.source = _resolved.source === 'netease-official' ? '网易云官方直连' : '网易云 ' + formatQualityBadge(_resolved.br);
          if (best.duration > 35) {
            track.duration = best.duration;
            track.originDuration = best.duration;
          }
          if (best.cover && isPlaceholderCover(track.cover)) track.cover = best.cover;
          pinResolvedSourceToTrack(track, 'netease', best.id, _resolved.br);
          return _context35.a(2, track.audioUrl);
        case 22:
          failedProviders.netease = true;
          _context35.n = 29;
          break;
        case 23:
          if (!(prov === 'joox')) {
            _context35.n = 29;
            break;
          }
          _context35.n = 24;
          return gdApiRequest({
            types: 'search',
            source: 'joox',
            name: searchTerm,
            count: '8',
            pages: '1'
          });
        case 24:
          gdList = _context35.v;
          if (!(Array.isArray(gdList) && gdList.length > 0)) {
            _context35.n = 28;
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
            return scoreOriginalMatchPair(c, track.title, primaryArtist) >= 25 && !isLikelyAiOrCover(c);
          }).sort(function (a, b) {
            return scoreOriginalMatchPair(b, track.title, primaryArtist) - scoreOriginalMatchPair(a, track.title, primaryArtist);
          });
          j = 0;
        case 25:
          if (!(j < Math.min(2, sorted.length))) {
            _context35.n = 28;
            break;
          }
          item = sorted[j];
          _context35.n = 26;
          return resolveGdTrackUrl('joox', item.id);
        case 26:
          _resolved2 = _context35.v;
          if (!(_resolved2 && _resolved2.url)) {
            _context35.n = 27;
            break;
          }
          track.lyricId = String(item.lyricId || item.id);
          track.picId = item.picId || '';
          track.audioUrl = _resolved2.url;
          track.isPreview = false;
          track.source = 'JOOX ' + formatQualityBadge(_resolved2.br);
          if (item.picId && isPlaceholderCover(track.cover)) {
            track.cover = buildJooxDirectCover(item.picId);
          }
          pinResolvedSourceToTrack(track, 'joox', item.id, _resolved2.br);
          return _context35.a(2, track.audioUrl);
        case 27:
          j++;
          _context35.n = 25;
          break;
        case 28:
          failedProviders.joox = true;
        case 29:
          i++;
          _context35.n = 16;
          break;
        case 30:
          if (track.audioUrl) {
            _context35.n = 35;
            break;
          }
          _context35.p = 31;
          _context35.n = 32;
          return smartFetchJson('https://itunes.apple.com/search?term=' + encodeURIComponent(searchTerm) + '&media=music&limit=3', 4500);
        case 32:
          res = _context35.v;
          data = res.ok ? res.data : null;
          if (!(data && data.results && data.results.length > 0)) {
            _context35.n = 33;
            break;
          }
          hit = data.results.find(function (x) {
            return x.previewUrl;
          }) || data.results[0];
          if (!(hit && hit.previewUrl)) {
            _context35.n = 33;
            break;
          }
          track.audioUrl = hit.previewUrl;
          track.isPreview = true;
          track.duration = 30;
          if (hit.trackTimeMillis) track.originDuration = Math.round(hit.trackTimeMillis / 1000);
          if (hit.artworkUrl100 && isPlaceholderCover(track.cover)) {
            track.cover = hit.artworkUrl100.replace('100x100bb', '500x500bb');
          }
          return _context35.a(2, track.audioUrl);
        case 33:
          _context35.n = 35;
          break;
        case 34:
          _context35.p = 34;
          _t27 = _context35.v;
        case 35:
          return _context35.a(2, track.audioUrl || '');
      }
    }, _callee35, null, [[31, 34], [3, 6]]);
  }));
  return _hydrateTrackAudioIfNeeded.apply(this, arguments);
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
  renderLyricsStage();
  renderAllLists();
  updateMediaSession(track);
}
function renderLyricsStage() {
  var track = state.queue[state.currentIndex];
  var stage = document.getElementById('lyricsScrollStage');
  var singleLine = document.getElementById('vinylSingleLyricLine');
  var nextLine = document.getElementById('vinylNextLyricLine');
  if (!track || !stage) return;
  var lyrics = Array.isArray(track.lyrics) ? track.lyrics : [];
  if (isInstrumentalTrack(track) || track.isInstrumental || lyrics.length === 0) {
    if (singleLine) singleLine.textContent = isInstrumentalTrack(track) || track.isInstrumental ? '纯音乐 · 静享旋律' : '';
    if (nextLine) nextLine.textContent = '';
    var msg = isInstrumentalTrack(track) || track.isInstrumental ? '纯音乐，暂无歌词' : '暂无歌词';
    stage.innerHTML = '<div class="h-full flex flex-col items-center justify-center text-center pb-12">' + '<div class="w-11 h-11 rounded-2xl coda-card flex items-center justify-center mb-3" style="color: var(--text-muted);">' + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>' + '</div>' + '<p class="text-[14px] font-semibold" style="color: var(--text-sub);">' + msg + '</p>' + '<p class="text-[11px] mt-1" style="color: var(--text-muted);">轻触此处返回黑胶唱片视图</p>' + '</div>';
    return;
  }
  var idx = Math.max(0, state.activeLyricIndex);
  if (singleLine) {
    singleLine.textContent = lyrics[idx] ? lyrics[idx].text : lyrics[0].text;
  }
  if (nextLine) {
    nextLine.textContent = lyrics[idx + 1] ? lyrics[idx + 1].text : '';
  }
  stage.innerHTML = lyrics.map(function (item, i) {
    return '<div class="lyric-line" data-lyric-idx="' + i + '">' + '<span class="lyric-line-text" onclick="event.stopPropagation(); seekToTime(' + Number(item.time || 0).toFixed(2) + ')">' + escapeHTML(item.text) + '</span>' + '</div>';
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
  var nextLine = document.getElementById('vinylNextLyricLine');
  if (singleLine && track.lyrics[newIdx]) {
    singleLine.textContent = track.lyrics[newIdx].text;
    singleLine.style.setProperty('--lyric-pct', '0%');
    if (!instant) {
      singleLine.classList.remove('lyric-line-shift');
      void singleLine.offsetWidth;
      singleLine.classList.add('lyric-line-shift');
    }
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
    node.classList.toggle('near', dist === 1);
    node.classList.toggle('far', dist >= 2);
    if (idx !== newIdx) {
      var sp = node.querySelector('.lyric-line-text');
      if (sp) sp.style.removeProperty('--lyric-pct');
    }
  });
  var activeNode = nodes[newIdx];
  if (activeNode && state.lyricsViewOpen) {
    var targetTop = activeNode.offsetTop - stage.clientHeight * 0.34 + activeNode.clientHeight * 0.5;
    stage.scrollTo({
      top: Math.max(0, targetTop),
      behavior: instant ? 'auto' : 'smooth'
    });
  }
  updateLyricSweepProgress();
}

/* 卡拉OK 实时逐句时间插值扫色进度（每帧平滑推进当前句点亮比例 0% -> 100%，方便精准跟唱） */
function updateLyricSweepProgress() {
  var track = state.queue[state.currentIndex];
  if (!track || !Array.isArray(track.lyrics) || track.lyrics.length === 0) return;
  var idx = state.activeLyricIndex;
  if (idx < 0 || !track.lyrics[idx]) return;
  var startT = Number(track.lyrics[idx].time || 0);
  var nextT = track.lyrics[idx + 1] ? Number(track.lyrics[idx + 1].time) : Math.max(startT + 3.5, state.duration || startT + 4);
  var span = Math.max(0.6, nextT - startT);
  var pct = Math.max(0, Math.min(100, (state.currentTime - startT) / span * 100));
  var pctStr = pct.toFixed(1) + '%';
  var singleLine = document.getElementById('vinylSingleLyricLine');
  if (singleLine) singleLine.style.setProperty('--lyric-pct', pctStr);
  if (state.lyricsViewOpen) {
    var activeText = document.querySelector('#lyricsScrollStage .lyric-line.active .lyric-line-text');
    if (activeText) activeText.style.setProperty('--lyric-pct', pctStr);
  }
}
var loadTrackToken = 0;
function loadAndPlayCurrent(_x22, _x23, _x24) {
  return _loadAndPlayCurrent.apply(this, arguments);
}
function _loadAndPlayCurrent() {
  _loadAndPlayCurrent = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee36(autoPlay, slideDir, resumeTimeSec) {
    var track, myToken, initialSec, url, started, _applyOnce, retryUrl, started2, _t28, _t29;
    return _regenerator().w(function (_context36) {
      while (1) switch (_context36.p = _context36.n) {
        case 0:
          track = state.queue[state.currentIndex];
          if (track) {
            _context36.n = 1;
            break;
          }
          return _context36.a(2);
        case 1:
          myToken = ++loadTrackToken;
          recordPlayTransitionSignal();
          recordRecentTrack(track);
          initialSec = typeof resumeTimeSec === 'number' && isFinite(resumeTimeSec) && resumeTimeSec > 0 ? resumeTimeSec : 0;
          state.currentTime = initialSec;
          state.trackStartTimestamp = Date.now();
          state.nativeExoActive = false;
          synthEngine.stop();
          audioEl.pause();
          audioEl.removeAttribute('src');
          try {
            audioEl.load();
          } catch (_) {}
          nativeBridge.stopNative();
          syncTrackMetaToUI(slideDir);
          fetchRealLyricsIfNeeded(track);
          if (autoPlay) {
            _context36.n = 2;
            break;
          }
          setPlayingState(false);
          return _context36.a(2);
        case 2:
          setPlayingState(true);
          _context36.n = 3;
          return hydrateTrackAudioIfNeeded(track, false);
        case 3:
          url = _context36.v;
          if (!(myToken !== loadTrackToken || state.queue[state.currentIndex] !== track || !state.isPlaying)) {
            _context36.n = 4;
            break;
          }
          return _context36.a(2);
        case 4:
          syncTrackMetaToUI();
          if (!url) {
            _context36.n = 17;
            break;
          }
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url))) {
            _context36.n = 6;
            break;
          }
          _context36.n = 5;
          return nativeBridge.playNativeTrack(track, url, initialSec, state.actualGain);
        case 5:
          started = _context36.v;
          if (!started) {
            _context36.n = 6;
            break;
          }
          state.nativeExoActive = true;
          return _context36.a(2);
        case 6:
          audioEl.muted = false;
          audioEl.volume = state.actualGain;
          audioEl.src = url;
          _context36.p = 7;
          _context36.n = 8;
          return audioEl.play();
        case 8:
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
          return _context36.a(2);
        case 9:
          _context36.p = 9;
          _t28 = _context36.v;
          if (track.provider) {
            track._failedProviders = track._failedProviders || {};
            track._failedProviders[track.provider] = true;
          }
          track.audioUrl = '';
          _context36.n = 10;
          return hydrateTrackAudioIfNeeded(track, true);
        case 10:
          retryUrl = _context36.v;
          if (!(myToken !== loadTrackToken || state.queue[state.currentIndex] !== track || !state.isPlaying)) {
            _context36.n = 11;
            break;
          }
          return _context36.a(2);
        case 11:
          if (!retryUrl) {
            _context36.n = 17;
            break;
          }
          syncTrackMetaToUI();
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(retryUrl))) {
            _context36.n = 13;
            break;
          }
          _context36.n = 12;
          return nativeBridge.playNativeTrack(track, retryUrl, initialSec, state.actualGain);
        case 12:
          started2 = _context36.v;
          if (!started2) {
            _context36.n = 13;
            break;
          }
          state.nativeExoActive = true;
          return _context36.a(2);
        case 13:
          audioEl.muted = false;
          audioEl.volume = state.actualGain;
          audioEl.src = retryUrl;
          _context36.p = 14;
          _context36.n = 15;
          return audioEl.play();
        case 15:
          updateMediaSessionPositionState(true);
          nativeBridge.setPlaybackState(true, state.currentTime, state.duration);
          return _context36.a(2);
        case 16:
          _context36.p = 16;
          _t29 = _context36.v;
        case 17:
          showMiniNotice('在线音源暂忙，已启用本地合成保底播放');
          synthEngine.start(initialSec, track.duration || 180);
          updateMediaSessionPositionState(true);
        case 18:
          return _context36.a(2);
      }
    }, _callee36, null, [[14, 16], [7, 9]]);
  }));
  return _loadAndPlayCurrent.apply(this, arguments);
}
function setPlayingState(playing) {
  state.isPlaying = playing;
  animatePlayPauseMorph(playing);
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
  nativeBridge.haptic('click');
  var pulseBtn = document.getElementById(fromFullMainBtn ? 'fullPlayMainBtn' : 'miniPlayPauseBtn');
  if (pulseBtn) {
    pulseBtn.classList.remove('pulsing');
    void pulseBtn.offsetWidth;
    pulseBtn.classList.add('pulsing');
    try {
      pulseBtn.blur();
    } catch (_) {}
  }
  var track = state.queue[state.currentIndex];
  if (!track) return;
  if (state.isPlaying) {
    if (state.nativeExoActive) {
      nativeBridge.setNativePlaying(false);
    } else if (audioEl.src && !synthEngine.active && isFinite(audioEl.currentTime)) {
      state.currentTime = audioEl.currentTime;
    }
    audioEl.pause();
    synthEngine.stop();
    setPlayingState(false);
    persistUserVault();
  } else {
    if (state.nativeExoActive && track.audioUrl) {
      setPlayingState(true);
      nativeBridge.setNativePlaying(true);
    } else if (audioEl.src && track.audioUrl && audioEl.src === track.audioUrl && !synthEngine.active) {
      audioEl.muted = false;
      audioEl.volume = state.actualGain;
      if (isFinite(audioEl.currentTime) && Math.abs(audioEl.currentTime - state.currentTime) > 1.2 && state.currentTime > 0) {
        try {
          audioEl.currentTime = state.currentTime;
        } catch (_) {}
      }
      setPlayingState(true);
      audioEl.play().catch(function () {
        loadAndPlayCurrent(true, '', state.currentTime);
      });
    } else {
      loadAndPlayCurrent(true, '', state.currentTime);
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
function playNextTrack(manual) {
  if (!state.queue.length) return;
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
  if (listType === 'search') {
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
function updateMediaSession(_x25) {
  return _updateMediaSession.apply(this, arguments);
}
function _updateMediaSession() {
  _updateMediaSession = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee37(track) {
    var nativeArtwork, artworkList, _t30;
    return _regenerator().w(function (_context37) {
      while (1) switch (_context37.n) {
        case 0:
          if (track) {
            _context37.n = 1;
            break;
          }
          return _context37.a(2);
        case 1:
          if (!(track.cover && /^https?:\/\//.test(track.cover))) {
            _context37.n = 2;
            break;
          }
          _t30 = track.cover;
          _context37.n = 4;
          break;
        case 2:
          _context37.n = 3;
          return buildRasterArtworkDataUrl(track.cover, track.tint);
        case 3:
          _t30 = _context37.v;
        case 4:
          nativeArtwork = _t30;
          nativeBridge.syncTrack(track, nativeArtwork);

          // 原生 Android 由 Media3 ExoPlayer + MediaSessionService 统一接管系统媒体会话，禁止 WebView 注册重复的竞争会话
          if (!nativeBridge.canUseNativeExoPlayer()) {
            _context37.n = 5;
            break;
          }
          return _context37.a(2);
        case 5:
          if ('mediaSession' in navigator) {
            _context37.n = 6;
            break;
          }
          return _context37.a(2);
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
          return _context37.a(2);
      }
    }, _callee37);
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
  if (miniRotor) miniRotor.style.transform = degStr;
  if (fullRotor) fullRotor.style.transform = degStr;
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
      } else if (state.nativeExoActive) {
        // 原生 Media3 ExoPlayer 每 250ms 校准精准硬件时钟，帧间平滑插值确保 120Hz 满帧流畅
        state.currentTime = Math.min(state.duration || 999, state.currentTime + elapsedSec);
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
  }
  if (state.isPlaying) {
    updateActiveLyricHighlight(false);
    updateLyricSweepProgress();
    updateMediaSessionPositionState(false);
  } else {
    updateLyricSweepProgress();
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

/* 120Hz 纯 GPU 双层合成黑胶飞入 + 四周扩散（0 同步回流、保留你的黑胶飞盘核心灵魂！） */
function runSmoothGpuVinylFlight(opening) {
  var appRoot = document.getElementById('appRoot');
  var overlay = document.getElementById('fullPlayerOverlay');
  var miniDisc = document.getElementById('miniVinylDisc');
  var fullCarrier = document.getElementById('fullVinylCarrier');
  var fullDisc = document.getElementById('fullVinylDisc');
  var heroFloater = document.getElementById('heroVinylFloater');
  var heroInner = document.getElementById('heroVinylInner');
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
  state.lyricsViewOpen = false;
  closeUtilityPopovers();
  syncFloatingGearVisibility();
  syncSearchStageMode();
  var rootRect = appRoot.getBoundingClientRect();
  var miniRect = miniDisc.getBoundingClientRect();

  // 目标中央黑胶坐标由视口几何解析推算（0 次强制重排 offsetWidth，确保 Android 120Hz 满帧丝滑！）
  var targetDiscSize = window.innerHeight <= 720 ? 208 : 252;
  var fullRect = !opening && fullDisc.getBoundingClientRect().width > 80 ? fullDisc.getBoundingClientRect() : {
    width: targetDiscSize,
    height: targetDiscSize,
    left: rootRect.left + (rootRect.width - targetDiscSize) / 2,
    top: rootRect.top + Math.max(108, rootRect.height * 0.21)
  };
  var fromRect = opening ? miniRect : fullRect;
  var toRect = opening ? fullRect : miniRect;
  var baseSize = Math.max(targetDiscSize, toRect.width, fromRect.width);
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
  if (heroInner) {
    heroInner.style.transform = 'rotate(' + state.vinylAngle.toFixed(1) + 'deg)';
  }
  fullCarrier.style.opacity = '0';
  miniDisc.style.opacity = '0';
  overlay.classList.remove('lyrics-mode', 'recessed');
  overlay.style.transform = '';
  if (opening) {
    overlay.classList.add('open');
    if (capsule) {
      capsule.style.opacity = '0.35';
    }
  } else {
    overlay.classList.remove('open');
    if (capsule) {
      capsule.style.opacity = '1';
    }
  }
  var settled = false;
  var settle = function settle() {
    if (settled || token !== state.heroFlightToken) return;
    settled = true;
    currentHeroAnim = null;
    heroFloater.style.opacity = '0';
    if (opening) {
      fullCarrier.style.opacity = '1';
      fullCarrier.style.transform = 'translate3d(0, 0, 0) scale(1)';
      if (capsule) capsule.style.opacity = '';
    } else {
      miniDisc.style.opacity = '1';
      fullCarrier.style.opacity = '1';
      applyLyricsViewTransform(true);
    }
  };
  var duration = opening ? 360 : 320;
  var easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
  var midX = (x0 + x1) * 0.5 - (opening ? 18 : 14);
  var midY = (y0 + y1) * 0.5 - (opening ? 20 : 12);
  var midS = (s0 + s1) * 0.54;
  if (typeof heroFloater.animate === 'function') {
    // 仅 3 个纯 GPU transform 关键帧，100% 跑在合成线程，清晰丝滑无掉帧
    currentHeroAnim = heroFloater.animate([{
      transform: 'translate3d(' + x0.toFixed(1) + 'px,' + y0.toFixed(1) + 'px,0) scale(' + s0.toFixed(3) + ')'
    }, {
      transform: 'translate3d(' + midX.toFixed(1) + 'px,' + midY.toFixed(1) + 'px,0) scale(' + midS.toFixed(3) + ')',
      offset: 0.48
    }, {
      transform: 'translate3d(' + x1.toFixed(1) + 'px,' + y1.toFixed(1) + 'px,0) scale(' + s1.toFixed(3) + ')'
    }], {
      duration: duration,
      easing: easing,
      fill: 'forwards'
    });
    currentHeroAnim.onfinish = settle;
    setTimeout(settle, duration + 45);
  } else {
    settle();
  }
}
function openFullPlayer() {
  if (state.fullPlayerOpen) return;
  nativeBridge.haptic('tick');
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
}
function toggleMineSourcesFold() {
  var body = document.getElementById('mineSourcesBody');
  var arrow = document.getElementById('mineSourcesArrow');
  if (!body) return;
  var open = body.classList.toggle('open');
  if (arrow) arrow.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
}
function switchTab(idx, fromBack, fromDrag) {
  if (state.activePlaylistDetail) {
    closePlaylistDetail();
  }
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
  syncSearchStageMode();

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
  }
  renderPlayModeIcon(true);
}
var volumeRampRaf = null;
function updateVolumePopoverUI(animateIcon) {
  [100, 50, 20].forEach(function (tier) {
    var btn = document.getElementById('volTierBtn-' + tier);
    if (!btn) return;
    var active = state.volumeTier === tier;
    btn.style.background = active ? 'var(--contrast-btn-bg)' : 'var(--input-bg)';
    btn.style.color = active ? 'var(--contrast-btn-fg)' : 'var(--text-sub)';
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
  state.volumeTier = tier;
  var targetGain = tier === 100 ? 1.0 : tier === 50 ? 0.5 : 0.2;
  var startGain = state.actualGain;
  if (volumeRampRaf) cancelAnimationFrame(volumeRampRaf);
  var startTs = performance.now();
  var dur = 260;
  function rampStep(now) {
    var p = Math.min(1, (now - startTs) / dur);
    var eased = p * (2 - p);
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
}

/* =========================================================================
   播放页「更多操作（含定时关闭）」&「音质与音源通道无缝切换」底部半屏面板
   ========================================================================= */
var sleepTimerInterval = null;
function openMoreActionDrawer() {
  closeUtilityPopovers();
  closeAllDrawers();
  updateSleepTimerUI();
  openBackdrop();
  var d = document.getElementById('moreActionDrawer');
  if (d) d.classList.add('open');
  if (state.fullPlayerOpen) {
    document.getElementById('fullPlayerOverlay').classList.add('recessed');
  }
}
function updateSleepTimerUI() {
  var label = document.getElementById('sleepTimerStatusLabel');
  var badge = document.getElementById('sleepTimerMiniBadge');
  document.querySelectorAll('.sleep-opt-btn').forEach(function (btn) {
    var v = btn.getAttribute('data-sleep');
    var active = String(state.sleepTimerMode) === String(v);
    btn.style.background = active ? '#fa233b' : 'var(--card-bg)';
    btn.style.color = active ? '#ffffff' : 'var(--text-main)';
  });
  if (state.sleepTimerStopAfterTrack) {
    if (label) {
      label.textContent = '播完当前单曲后暂停';
      label.style.color = '#fa233b';
    }
    if (badge) {
      badge.textContent = '1曲';
      badge.classList.remove('hidden');
    }
    return;
  }
  if (state.sleepTimerEndTs > Date.now()) {
    var remainSec = Math.max(0, Math.ceil((state.sleepTimerEndTs - Date.now()) / 1000));
    var m = Math.floor(remainSec / 60);
    var s = remainSec % 60;
    var txt = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    if (label) {
      label.textContent = '剩余 ' + txt + ' 后自动关闭';
      label.style.color = '#fa233b';
    }
    if (badge) {
      badge.textContent = m > 0 ? m + 'm' : s + 's';
      badge.classList.remove('hidden');
    }
  } else {
    if (label) {
      label.textContent = '未开启';
      label.style.color = 'var(--text-muted)';
    }
    if (badge) badge.classList.add('hidden');
  }
}
function setSleepTimer(mode) {
  if (sleepTimerInterval) {
    clearInterval(sleepTimerInterval);
    sleepTimerInterval = null;
  }
  state.sleepTimerStopAfterTrack = false;
  state.sleepTimerEndTs = 0;
  if (!mode || mode === 0 || mode === '0') {
    state.sleepTimerMode = 0;
    updateSleepTimerUI();
    showMiniNotice('已关闭定时关闭');
    return;
  }
  if (mode === 'track') {
    state.sleepTimerMode = 'track';
    state.sleepTimerStopAfterTrack = true;
    updateSleepTimerUI();
    showMiniNotice('将在播完当前歌曲后自动暂停');
    return;
  }
  var mins = Math.max(1, Math.min(360, Number(mode) || 15));
  state.sleepTimerMode = mins;
  state.sleepTimerEndTs = Date.now() + mins * 60 * 1000;
  updateSleepTimerUI();
  showMiniNotice('已设定 ' + mins + ' 分钟后温柔淡出并暂停播放');
  sleepTimerInterval = setInterval(function () {
    var remainMs = state.sleepTimerEndTs - Date.now();
    if (remainMs <= 0) {
      clearInterval(sleepTimerInterval);
      sleepTimerInterval = null;
      state.sleepTimerMode = 0;
      state.sleepTimerEndTs = 0;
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
    // 到点前 5 秒温和线性淡出音量，避免突然静音惊醒入睡
    if (remainMs <= 5000 && state.isPlaying) {
      var fadeRatio = Math.max(0.05, remainMs / 5000);
      audioEl.volume = state.actualGain * fadeRatio;
      nativeBridge.setVolume(state.actualGain * fadeRatio);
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
  if (inp) inp.value = '';
  setSleepTimer(mins);
}
function openQualitySourceDrawer() {
  closeUtilityPopovers();
  closeAllDrawers();
  var track = state.queue[state.currentIndex];
  var detailEl = document.getElementById('qualityCurrentDetail');
  if (detailEl && track) {
    detailEl.textContent = '当前：' + (track.qualityTag || formatQualityBadge(state.preferredQuality)) + ' · ' + (track.source || '聚合源');
  }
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
function selectAudioQuality(_x26) {
  return _selectAudioQuality.apply(this, arguments);
}
function _selectAudioQuality() {
  _selectAudioQuality = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee38(br) {
    var track, resumeSec, wasPlaying, url, ok, _t31;
    return _regenerator().w(function (_context38) {
      while (1) switch (_context38.p = _context38.n) {
        case 0:
          state.preferredQuality = String(br || '320');
          try {
            localStorage.setItem('joefree_preferred_br_v1', state.preferredQuality);
          } catch (_) {}
          closeAllDrawers();
          track = state.queue[state.currentIndex];
          if (!(!track || track.isLocal)) {
            _context38.n = 1;
            break;
          }
          showMiniNotice('已将首选音质设为 ' + formatQualityBadge(state.preferredQuality));
          return _context38.a(2);
        case 1:
          resumeSec = state.currentTime || 0;
          wasPlaying = state.isPlaying;
          track.audioUrl = '';
          track._failedProviders = {};
          showMiniNotice('正在切换至 ' + formatQualityBadge(state.preferredQuality) + '...');
          _context38.n = 2;
          return hydrateTrackAudioIfNeeded(track, true);
        case 2:
          url = _context38.v;
          if (!(url && state.queue[state.currentIndex] === track)) {
            _context38.n = 9;
            break;
          }
          syncTrackMetaToUI();
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url))) {
            _context38.n = 4;
            break;
          }
          _context38.n = 3;
          return nativeBridge.playNativeTrack(track, url, resumeSec, state.actualGain);
        case 3:
          ok = _context38.v;
          if (!ok) {
            _context38.n = 4;
            break;
          }
          state.nativeExoActive = true;
          if (!wasPlaying) nativeBridge.setNativePlaying(false);
          showMiniNotice('已切换为 ' + (track.qualityTag || formatQualityBadge(state.preferredQuality)));
          return _context38.a(2);
        case 4:
          audioEl.src = url;
          audioEl.volume = state.actualGain;
          _context38.p = 5;
          _context38.n = 6;
          return audioEl.play();
        case 6:
          if (resumeSec > 1) seekToTime(resumeSec);
          if (!wasPlaying) audioEl.pause();
          showMiniNotice('已切换为 ' + (track.qualityTag || formatQualityBadge(state.preferredQuality)));
          _context38.n = 8;
          break;
        case 7:
          _context38.p = 7;
          _t31 = _context38.v;
        case 8:
          _context38.n = 10;
          break;
        case 9:
          showMiniNotice('该曲暂不支持更高音质，已保持当前最佳音质');
        case 10:
          return _context38.a(2);
      }
    }, _callee38, null, [[5, 7]]);
  }));
  return _selectAudioQuality.apply(this, arguments);
}
function switchCurrentTrackProvider(_x27) {
  return _switchCurrentTrackProvider.apply(this, arguments);
}
function _switchCurrentTrackProvider() {
  _switchCurrentTrackProvider = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee39(targetProv) {
    var track, resumeSec, url, ok, _t32;
    return _regenerator().w(function (_context39) {
      while (1) switch (_context39.p = _context39.n) {
        case 0:
          track = state.queue[state.currentIndex];
          closeAllDrawers();
          if (!(!track || track.isLocal)) {
            _context39.n = 1;
            break;
          }
          return _context39.a(2);
        case 1:
          resumeSec = state.currentTime || 0;
          track.audioUrl = '';
          track._failedProviders = {};
          if (targetProv !== 'auto') {
            track.pinnedProvider = '';
            track.pinnedTrackId = '';
            track.provider = targetProv;
            if (targetProv === 'netease' && track.neteaseId) track.providerTrackId = track.neteaseId;else if (targetProv === 'joox' && track.jooxId) track.providerTrackId = track.jooxId;else track.providerTrackId = '';
          } else {
            track.pinnedProvider = '';
            track.pinnedTrackId = '';
          }
          showMiniNotice('正在切换播放源道...');
          _context39.n = 2;
          return hydrateTrackAudioIfNeeded(track, true);
        case 2:
          url = _context39.v;
          if (!(url && state.queue[state.currentIndex] === track)) {
            _context39.n = 9;
            break;
          }
          syncTrackMetaToUI();
          if (!(nativeBridge.canUseNativeExoPlayer() && /^https?:\/\//i.test(url))) {
            _context39.n = 4;
            break;
          }
          _context39.n = 3;
          return nativeBridge.playNativeTrack(track, url, resumeSec, state.actualGain);
        case 3:
          ok = _context39.v;
          if (!ok) {
            _context39.n = 4;
            break;
          }
          state.nativeExoActive = true;
          showMiniNotice('已切至 ' + (track.source || targetProv));
          return _context39.a(2);
        case 4:
          audioEl.src = url;
          audioEl.volume = state.actualGain;
          _context39.p = 5;
          _context39.n = 6;
          return audioEl.play();
        case 6:
          if (resumeSec > 1) seekToTime(resumeSec);
          showMiniNotice('已切至 ' + (track.source || targetProv));
          _context39.n = 8;
          break;
        case 7:
          _context39.p = 7;
          _t32 = _context39.v;
        case 8:
          _context39.n = 10;
          break;
        case 9:
          showMiniNotice('目标源道暂无原唱完整流，已自动保留原通道');
        case 10:
          return _context39.a(2);
      }
    }, _callee39, null, [[5, 7]]);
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
  _downloadCurrentTrack = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee40() {
    var track, iconEl, blob, ext, url, resp, safeName, savedMsg, b64, saved, objUrl, a, _t33, _t34;
    return _regenerator().w(function (_context40) {
      while (1) switch (_context40.p = _context40.n) {
        case 0:
          if (!downloadingBusy) {
            _context40.n = 1;
            break;
          }
          return _context40.a(2);
        case 1:
          track = state.queue[state.currentIndex];
          if (track) {
            _context40.n = 2;
            break;
          }
          return _context40.a(2);
        case 2:
          downloadingBusy = true;
          iconEl = document.getElementById('downloadIconSvg');
          if (iconEl) {
            iconEl.classList.add('animate-pulse');
          }
          _context40.p = 3;
          blob = null;
          ext = '.m4a';
          _t33 = track.audioUrl;
          if (_t33) {
            _context40.n = 5;
            break;
          }
          _context40.n = 4;
          return hydrateTrackAudioIfNeeded(track);
        case 4:
          _t33 = _context40.v;
        case 5:
          url = _t33;
          if (!url) {
            _context40.n = 11;
            break;
          }
          _context40.p = 6;
          _context40.n = 7;
          return fetch(url);
        case 7:
          resp = _context40.v;
          if (!resp.ok) {
            _context40.n = 9;
            break;
          }
          _context40.n = 8;
          return resp.blob();
        case 8:
          blob = _context40.v;
          if (blob.type.includes('mpeg') || url.includes('.mp3')) ext = '.mp3';else if (blob.type.includes('flac')) ext = '.flac';else if (blob.type.includes('wav')) ext = '.wav';
        case 9:
          _context40.n = 11;
          break;
        case 10:
          _context40.p = 10;
          _t34 = _context40.v;
        case 11:
          if (!blob) {
            blob = generateFallbackWavBlob(6);
            ext = '.wav';
          }
          safeName = (track.title + ' - ' + track.artist).replace(/[\\/:*?"<>|]/g, '_') + ext;
          savedMsg = '已下载至本地：' + safeName;
          if (!nativeBridge.isNativeAndroid()) {
            _context40.n = 14;
            break;
          }
          _context40.n = 12;
          return blobToBase64(blob);
        case 12:
          b64 = _context40.v;
          _context40.n = 13;
          return nativeBridge.saveAudioFile(safeName, blob.type || 'audio/mpeg', b64);
        case 13:
          saved = _context40.v;
          if (saved && saved.savedPath) {
            savedMsg = '已保存到手机：' + saved.savedPath;
          }
          _context40.n = 15;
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
          _context40.p = 16;
          setTimeout(function () {
            downloadingBusy = false;
            if (iconEl) {
              iconEl.classList.remove('animate-pulse');
              iconEl.innerHTML = '<path d="M20 15v3.2a2.2 2.2 0 0 1-2.2 2.2H6.2A2.2 2.2 0 0 1 4 18.2V15"></path>' + '<polyline points="7.5 10.2 12 14.8 16.5 10.2"></polyline>' + '<line x1="12" y1="14.8" x2="12" y2="3.8"></line>';
            }
          }, 1800);
          return _context40.f(16);
        case 17:
          return _context40.a(2);
      }
    }, _callee40, null, [[6, 10], [3,, 16, 17]]);
  }));
  return _downloadCurrentTrack.apply(this, arguments);
}
function toggleCurrentLike() {
  var track = state.queue[state.currentIndex];
  if (!track) return;
  nativeBridge.haptic('click');
  var nowLiked = !track.liked;
  track.liked = nowLiked;
  var key = normalizeMusicText(track.title + '|' + (track.artist || '').split('/')[0]);
  if (nowLiked) {
    var exists = state.likedTracks.some(function (t) {
      return t.id === track.id || normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]) === key;
    });
    if (!exists) {
      state.likedTracks.unshift(Object.assign({}, track, {
        liked: true
      }));
    }
    spotifyRecordSignal(track, +5);
    showMiniNotice('已收藏到「我喜欢的音乐」');
  } else {
    state.likedTracks = state.likedTracks.filter(function (t) {
      return t.id !== track.id && normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]) !== key;
    });
  }
  syncLikedFlagsAcrossLists();
  persistUserVault();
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
var DISCOVER_SEED_POOL = {
  morning: ['周杰伦', 'Taylor Swift', 'YOASOBI', '林俊杰', 'Coldplay', '藤井風', '陶喆', 'Bruno Mars', '孙燕姿', 'Ed Sheeran', '五月天', 'Aimer'],
  afternoon: ['陈奕迅', 'Billie Eilish', '米津玄師', '邓紫棋', 'The Weeknd', 'G-DRAGON', '王力宏', 'Sabrina Carpenter', 'Linkin Park', 'Ado', '李荣浩', 'Dua Lipa'],
  evening: ['方大同', 'keshi', '薛之谦', 'Lana Del Rey', 'IU', '王菲', 'John Mayer', 'RADWIMPS', '张学友', 'Post Malone', '莫文蔚', '宇多田光'],
  night: ['陈粒', '窦靖童', 'Cigarettes After Sex', '毛不易', 'Joji', '蔡健雅', '赵雷', 'Frank Ocean', '坂本龙一', '林忆莲', 'Billie Eilish', '陈绮贞']
};
var lastRecommendBatchIds = new Set();
var discoverUsedSeeds = new Set();

/* MMR 多样性重排：避免同一位歌手连续霸屏，还原真正的 Spotify Daily Mix 听感节奏 */
function applyMmrDiversitySort(tracks) {
  var pool = tracks.slice();
  var ordered = [];
  var lastArtist = '';
  while (pool.length > 0) {
    var pickIdx = pool.findIndex(function (t) {
      return normalizeMusicText((t.artist || '').split('/')[0]) !== lastArtist;
    });
    if (pickIdx < 0) pickIdx = 0;
    var chosen = pool.splice(pickIdx, 1)[0];
    ordered.push(chosen);
    lastArtist = normalizeMusicText((chosen.artist || '').split('/')[0]);
  }
  return ordered;
}
function fetchSpotifyHybridBatch(_x28) {
  return _fetchSpotifyHybridBatch.apply(this, arguments);
}
function _fetchSpotifyHybridBatch() {
  _fetchSpotifyHybridBatch = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee41(batchSize) {
    var hour, isChillMode, periodKey, periodLabel, allPool, likedArtists, topProfileArtists, interestPool, pickFreshSeed, exploitSeed, exploreSeed, periodSeed, _yield$Promise$all, b1, b2, b3, raw, dedup, seen, diversified;
    return _regenerator().w(function (_context41) {
      while (1) switch (_context41.n) {
        case 0:
          applySpotifyTimeDecay();
          hour = new Date().getHours();
          isChillMode = state.volumeTier === 20 || hour >= 23 || hour < 6;
          periodKey = isChillMode ? 'night' : hour < 11 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
          periodLabel = isChillMode ? '深夜轻柔' : hour < 11 ? '早安通勤' : hour < 17 ? '午后热播' : '傍晚放松';
          allPool = [].concat(DISCOVER_SEED_POOL.morning.slice(), DISCOVER_SEED_POOL.afternoon.slice(), DISCOVER_SEED_POOL.evening.slice(), DISCOVER_SEED_POOL.night); // 从红心喜欢 + 搜索历史 + 听歌画像动态汇总真实兴趣种子（Exploit 70%）
          likedArtists = (state.likedTracks || []).map(function (t) {
            return (t.artist || '').split(/[\/,&、]/)[0].trim();
          }).filter(Boolean);
          topProfileArtists = Object.entries(state.tasteProfile.artists).sort(function (a, b) {
            return b[1] - a[1];
          }).map(function (e) {
            return e[0];
          });
          interestPool = Array.from(new Set([].concat(likedArtists, topProfileArtists)));
          pickFreshSeed = function pickFreshSeed(arr, fallbackArr) {
            var unused = arr.filter(function (x) {
              return x && !discoverUsedSeeds.has(x);
            });
            var source = unused.length ? unused : fallbackArr || arr;
            var chosen = source[Math.floor(Math.random() * source.length)] || '周杰伦';
            discoverUsedSeeds.add(chosen);
            if (discoverUsedSeeds.size > 32) discoverUsedSeeds.clear();
            return chosen;
          }; // Spotify 三路召回：兴趣开发(Exploit) + 跨风格探索(Explore) + 当前时段热门(Trending)
          exploitSeed = interestPool.length ? pickFreshSeed(interestPool, DISCOVER_SEED_POOL[periodKey]) : pickFreshSeed(DISCOVER_SEED_POOL[periodKey], allPool);
          exploreSeed = pickFreshSeed(allPool, DISCOVER_SEED_POOL.afternoon);
          periodSeed = pickFreshSeed(DISCOVER_SEED_POOL[periodKey], allPool);
          _context41.n = 1;
          return Promise.all([fetchMultiSourceTracks(exploitSeed, 8, periodLabel + ' · 兴趣契合', isChillMode ? 'chill' : 'all'), fetchMultiSourceTracks(exploreSeed, 6, '跨风格探索', 'global'), fetchMultiSourceTracks(periodSeed, 6, periodLabel + '精选', 'all')]);
        case 1:
          _yield$Promise$all = _context41.v;
          b1 = _yield$Promise$all[0];
          b2 = _yield$Promise$all[1];
          b3 = _yield$Promise$all[2];
          raw = [].concat(b1, b2, b3).filter(function (t) {
            return t && !state.tasteProfile.skippedIds[t.id] && !isLikelyAiOrCover(t);
          });
          dedup = [];
          seen = new Set();
          raw.forEach(function (t) {
            var k = normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
            if (!seen.has(k)) {
              seen.add(k);
              dedup.push(t);
            }
          });
          diversified = applyMmrDiversitySort(dedup);
          return _context41.a(2, diversified.slice(0, batchSize || 12));
      }
    }, _callee41);
  }));
  return _fetchSpotifyHybridBatch.apply(this, arguments);
}
function runSpotifySmartRecommend(_x29, _x30) {
  return _runSpotifySmartRecommend.apply(this, arguments);
}
function _runSpotifySmartRecommend() {
  _runSpotifySmartRecommend = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee42(isAutoBoot, scrollToTop) {
    var icon, batch, freshFirst, scroller;
    return _regenerator().w(function (_context42) {
      while (1) switch (_context42.p = _context42.n) {
        case 0:
          icon = document.getElementById('spotifyRefreshIcon');
          if (icon && !isAutoBoot) icon.classList.add('animate-spin');
          state.discoverLoadingMore = true;
          renderDiscoverFooter();
          _context42.p = 1;
          _context42.n = 2;
          return fetchSpotifyHybridBatch(14);
        case 2:
          batch = _context42.v;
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
          _context42.p = 3;
          state.discoverLoadingMore = false;
          renderDiscoverFooter();
          if (icon) setTimeout(function () {
            return icon.classList.remove('animate-spin');
          }, 280);
          return _context42.f(3);
        case 4:
          return _context42.a(2);
      }
    }, _callee42, null, [[1,, 3, 4]]);
  }));
  return _runSpotifySmartRecommend.apply(this, arguments);
}
function loadMoreSpotifyRecommendations() {
  return _loadMoreSpotifyRecommendations.apply(this, arguments);
}
function _loadMoreSpotifyRecommendations() {
  _loadMoreSpotifyRecommendations = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee43() {
    var existingKeys, batch, additions;
    return _regenerator().w(function (_context43) {
      while (1) switch (_context43.p = _context43.n) {
        case 0:
          if (!(state.discoverLoadingMore || state.discoverList.length >= 50)) {
            _context43.n = 1;
            break;
          }
          return _context43.a(2);
        case 1:
          state.discoverLoadingMore = true;
          renderDiscoverFooter();
          _context43.p = 2;
          existingKeys = new Set(state.discoverList.map(function (t) {
            return normalizeMusicText(t.title + '|' + (t.artist || '').split('/')[0]);
          }));
          _context43.n = 3;
          return fetchSpotifyHybridBatch(14);
        case 3:
          batch = _context43.v;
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
          _context43.p = 4;
          state.discoverLoadingMore = false;
          renderDiscoverFooter();
          return _context43.f(4);
        case 5:
          return _context43.a(2);
      }
    }, _callee43, null, [[2,, 4, 5]]);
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
  if (String(picId).startsWith('http') || String(picId).startsWith('//')) {
    return normalizeHttpCover(picId);
  }
  return 'https://image.joox.com/JOOXcover/0/' + encodeURIComponent(String(picId)) + '/500';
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
function normalizeMusicText(str) {
  return String(str || '').toLowerCase().replace(/（[^）]*）|\([^)]*\)|【[^】]*】|\[[^\]]*\]/g, '').replace(/[\s\-_·.,!?'’"“”《》]+/g, '').trim();
}
function scoreOriginalMatchPair(candidate, targetTitle, targetArtist) {
  if (!candidate) return -999;
  var rawTitle = String(candidate.title || '');
  var rawArtist = String(candidate.artist || '');
  var rawAlbum = String(candidate.album || '');
  var combined = rawTitle + ' ' + rawArtist + ' ' + rawAlbum;
  var score = 0;
  if (NON_ORIGINAL_PATTERN.test(combined)) score -= 75;
  if (/[（(][^）)]*(live|翻唱|cover|dj|remix|伴奏|版)/i.test(rawTitle)) score -= 45;
  var cTitle = normalizeMusicText(rawTitle);
  var tTitle = normalizeMusicText(targetTitle);
  if (tTitle && cTitle === tTitle) score += 60;else if (tTitle && cTitle.includes(tTitle)) score += 28;
  var cArtist = normalizeMusicText(rawArtist);
  var tArtist = normalizeMusicText(targetArtist);
  if (tArtist && cArtist === tArtist) score += 50;else if (tArtist && cArtist.includes(tArtist)) score += 32;else if (tArtist && cArtist) score -= 25;

  // 多人合唱往往是综艺翻唱（若原唱不是合唱则略微降权）
  if (rawArtist.split(/[\/,&、]/).length >= 3 && (!targetArtist || targetArtist.split(/[\/,&、]/).length < 2)) {
    score -= 22;
  }
  var dur = Number(candidate.duration || 0);
  if (dur >= 120 && dur <= 390) score += 15;else if (dur > 600 || dur > 0 && dur < 60) score -= 35;
  return score;
}
function pickBestOriginalMatch(list, targetTitle, targetArtist) {
  if (!Array.isArray(list) || !list.length) return null;
  var best = list[0];
  var bestScore = -9999;
  for (var i = 0; i < list.length; i++) {
    var sc = scoreOriginalMatchPair(list[i], targetTitle, targetArtist);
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

  // 5. 正版录音室曲库源与真实专辑封面加权
  if (track.provider === 'tencent' || track.provider === 'joox') score += 18;else if (track.provider === 'netease') score += 16;else if (track.provider === 'bilibili') score -= 35;
  if (!isPlaceholderCover(track.cover)) score += 12;
  if (rawAlbum && !/单曲|翻唱|合集|电台|新歌声|好声音|歌手第/.test(rawAlbum)) score += 10;
  return score;
}

/* 异步高清专辑封面补齐器（零额度消耗，自动修复占位图并持久化缓存） */
function ensureTrackRealCover(_x31) {
  return _ensureTrackRealCover.apply(this, arguments);
}
function _ensureTrackRealCover() {
  _ensureTrackRealCover = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee44(track) {
    var cacheKey, cached, q, r, hit, hiRes, _t35;
    return _regenerator().w(function (_context44) {
      while (1) switch (_context44.p = _context44.n) {
        case 0:
          if (!(!track || !isPlaceholderCover(track.cover))) {
            _context44.n = 1;
            break;
          }
          return _context44.a(2);
        case 1:
          if (!(track.picId && track.provider === 'joox')) {
            _context44.n = 2;
            break;
          }
          track.cover = buildJooxDirectCover(track.picId);
          if (state.queue[state.currentIndex] === track) syncTrackMetaToUI();
          return _context44.a(2);
        case 2:
          cacheKey = normalizeMusicText(track.title + '|' + (track.artist || '').split('/')[0]);
          if (cacheKey) {
            _context44.n = 3;
            break;
          }
          return _context44.a(2);
        case 3:
          cached = sourceCache.pic.get(cacheKey);
          if (!cached) {
            _context44.n = 4;
            break;
          }
          track.cover = cached;
          return _context44.a(2);
        case 4:
          _context44.p = 4;
          q = encodeURIComponent((track.title + ' ' + (track.artist || '').split('/')[0]).trim());
          _context44.n = 5;
          return smartFetchJson('https://itunes.apple.com/search?term=' + q + '&media=music&limit=1', 4200);
        case 5:
          r = _context44.v;
          hit = r.ok && r.data && Array.isArray(r.data.results) ? r.data.results[0] : null;
          if (hit && hit.artworkUrl100) {
            hiRes = hit.artworkUrl100.replace('100x100bb', '500x500bb');
            sourceCache.pic.set(cacheKey, hiRes);
            track.cover = hiRes;
            if (state.queue[state.currentIndex] === track) syncTrackMetaToUI();
            renderAllLists();
          }
          _context44.n = 7;
          break;
        case 6:
          _context44.p = 6;
          _t35 = _context44.v;
        case 7:
          return _context44.a(2);
      }
    }, _callee44, null, [[4, 6]]);
  }));
  return _ensureTrackRealCover.apply(this, arguments);
}
function hydrateMissingCovers(list) {
  if (!Array.isArray(list)) return;
  var missing = list.filter(function (t) {
    return t && isPlaceholderCover(t.cover);
  }).slice(0, 6);
  missing.forEach(function (t) {
    ensureTrackRealCover(t);
  });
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
function searchVkeysNetease(_x32, _x33, _x34) {
  return _searchVkeysNetease.apply(this, arguments);
}
function _searchVkeysNetease() {
  _searchVkeysNetease = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee45(query, limit, reasonTag) {
    var res;
    return _regenerator().w(function (_context45) {
      while (1) switch (_context45.n) {
        case 0:
          _context45.n = 1;
          return smartFetchJson(VKEYS_BASE + '/netease?word=' + encodeURIComponent(query) + '&num=' + (limit || 12), 6500);
        case 1:
          res = _context45.v;
          if (!(!res.ok || !res.data || !Array.isArray(res.data.data))) {
            _context45.n = 2;
            break;
          }
          return _context45.a(2, []);
        case 2:
          return _context45.a(2, res.data.data.filter(function (item) {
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
    }, _callee45);
  }));
  return _searchVkeysNetease.apply(this, arguments);
}
function searchVkeysTencent(_x35, _x36, _x37) {
  return _searchVkeysTencent.apply(this, arguments);
}
function _searchVkeysTencent() {
  _searchVkeysTencent = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee46(query, limit, reasonTag) {
    var res;
    return _regenerator().w(function (_context46) {
      while (1) switch (_context46.n) {
        case 0:
          _context46.n = 1;
          return smartFetchJson(VKEYS_BASE + '/tencent?word=' + encodeURIComponent(query) + '&num=' + (limit || 12), 6500);
        case 1:
          res = _context46.v;
          if (!(!res.ok || !res.data || !Array.isArray(res.data.data))) {
            _context46.n = 2;
            break;
          }
          return _context46.a(2, []);
        case 2:
          return _context46.a(2, res.data.data.filter(function (item) {
            return item && item.id && item.song;
          }).map(function (item) {
            var sec = parseIntervalToSec(item.interval) || 220;
            return {
              id: 'qq-' + item.id,
              title: item.song,
              artist: item.singer || '未知歌手',
              album: item.album || '',
              cover: normalizeHttpCover(item.cover) || buildFallbackCoverForProvider('tencent', item.song),
              tint: '#10b981',
              source: 'QQ音乐全华语曲库',
              provider: 'tencent',
              providerTrackId: String(item.id),
              tencentId: String(item.id),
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
    }, _callee46);
  }));
  return _searchVkeysTencent.apply(this, arguments);
}
function searchGdSource(_x38, _x39, _x40, _x41) {
  return _searchGdSource.apply(this, arguments);
}
function _searchGdSource() {
  _searchGdSource = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee47(source, query, limit, reasonTag) {
    var list, labelMap;
    return _regenerator().w(function (_context47) {
      while (1) switch (_context47.n) {
        case 0:
          _context47.n = 1;
          return gdApiRequest({
            types: 'search',
            source: source,
            name: query,
            count: String(limit || 10),
            pages: '1'
          });
        case 1:
          list = _context47.v;
          if (Array.isArray(list)) {
            _context47.n = 2;
            break;
          }
          return _context47.a(2, []);
        case 2:
          labelMap = {
            joox: 'JOOX 亚太全球 320K',
            netease: '网易云全曲 320K',
            bilibili: 'B站音乐 / ACG / Live'
          };
          return _context47.a(2, list.filter(function (item) {
            return item && item.id && item.name;
          }).map(function (item) {
            var artistStr = Array.isArray(item.artist) ? item.artist.join('/') : item.artist || '未知歌手';
            // 关键优化：JOOX 直接用静态 CDN 公式拼出 500x500 真高清专辑封面，0 额度消耗！
            var coverUrl = '';
            if (source === 'joox' && item.pic_id) {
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
    }, _callee47);
  }));
  return _searchGdSource.apply(this, arguments);
}
function searchAudiusTracks(_x42, _x43, _x44) {
  return _searchAudiusTracks.apply(this, arguments);
}
function _searchAudiusTracks() {
  _searchAudiusTracks = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee48(query, limit, reasonTag) {
    var res;
    return _regenerator().w(function (_context48) {
      while (1) switch (_context48.n) {
        case 0:
          _context48.n = 1;
          return smartFetchJson(AUDIUS_BASE + '/tracks/search?query=' + encodeURIComponent(query) + '&app_name=JoeFree', 6500);
        case 1:
          res = _context48.v;
          if (!(!res.ok || !res.data || !Array.isArray(res.data.data))) {
            _context48.n = 2;
            break;
          }
          return _context48.a(2, []);
        case 2:
          return _context48.a(2, res.data.data.filter(function (item) {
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
    }, _callee48);
  }));
  return _searchAudiusTracks.apply(this, arguments);
}
/* =========================================================================
   真实 MusicFree 动态插件沙箱运行时（支持导入的 .js 插件真实参与搜歌与取流）
   ========================================================================= */
var runtimePlugins = new Map();
function createPluginAxiosBridge() {
  function request(_x45) {
    return _request.apply(this, arguments);
  }
  function _request() {
    _request = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee22(cfg) {
      var url, finalUrl, qs, method, headers, body, res, _parsed, r, txt, parsed;
      return _regenerator().w(function (_context22) {
        while (1) switch (_context22.n) {
          case 0:
            url = typeof cfg === 'string' ? cfg : cfg && cfg.url ? cfg.url : '';
            finalUrl = url;
            if (cfg && cfg.params && typeof cfg.params === 'object') {
              qs = Object.keys(cfg.params).map(function (k) {
                return encodeURIComponent(k) + '=' + encodeURIComponent(cfg.params[k]);
              }).join('&');
              if (qs) finalUrl += (finalUrl.includes('?') ? '&' : '?') + qs;
            }
            method = (cfg && cfg.method ? String(cfg.method) : 'GET').toUpperCase();
            headers = cfg && cfg.headers || {};
            body = cfg && cfg.data ? typeof cfg.data === 'string' ? cfg.data : JSON.stringify(cfg.data) : '';
            if (!nativeBridge.isNativeAndroid()) {
              _context22.n = 2;
              break;
            }
            _context22.n = 1;
            return nativeBridge.httpRequest({
              url: finalUrl,
              method: method,
              body: body,
              headers: headers,
              timeoutMs: 9000
            });
          case 1:
            res = _context22.v;
            _parsed = res ? res.body : '';
            try {
              _parsed = JSON.parse(res.body);
            } catch (_) {}
            return _context22.a(2, {
              status: res ? res.status : 0,
              data: _parsed,
              headers: {}
            });
          case 2:
            _context22.n = 3;
            return fetchWithTimeout(finalUrl, 6500);
          case 3:
            r = _context22.v;
            _context22.n = 4;
            return r.text();
          case 4:
            txt = _context22.v;
            parsed = txt;
            try {
              parsed = JSON.parse(txt);
            } catch (_) {}
            return _context22.a(2, {
              status: r.status,
              data: parsed,
              headers: {}
            });
        }
      }, _callee22);
    }));
    return _request.apply(this, arguments);
  }
  var fn = function fn(cfg) {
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
  fn.default = fn;
  return fn;
}
function compileMusicFreePlugin(pluginMeta, codeStr) {
  if (!codeStr || typeof codeStr !== 'string') return null;
  try {
    var moduleObj = {
      exports: {}
    };
    var axiosBridge = createPluginAxiosBridge();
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
      decode: function decode(s) {
        return String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      }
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
    var mockRequire = function mockRequire(modName) {
      if (modName === 'axios') return axiosBridge;
      if (modName === 'qs' || modName === 'querystring') return qsShim;
      if (modName === 'he') return heShim;
      if (modName === 'dayjs') return dayjsShim;
      return {};
    };
    var runner = new Function('module', 'exports', 'require', 'Buffer', codeStr);
    runner(moduleObj, moduleObj.exports, mockRequire, bufferShim);
    var exported = moduleObj.exports && (moduleObj.exports.default || moduleObj.exports);
    if (exported && (typeof exported.search === 'function' || typeof exported.getMediaSource === 'function')) {
      runtimePlugins.set(pluginMeta.id, exported);
      return exported;
    }
  } catch (_) {}
  return null;
}
function searchCustomPlugins(_x46, _x47) {
  return _searchCustomPlugins.apply(this, arguments);
}
function _searchCustomPlugins() {
  _searchCustomPlugins = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee50(query, limit) {
    var results, customEnabled;
    return _regenerator().w(function (_context50) {
      while (1) switch (_context50.n) {
        case 0:
          results = [];
          customEnabled = state.plugins.filter(function (p) {
            return p.enabled && p.isCustomPlugin && runtimePlugins.has(p.id);
          });
          if (customEnabled.length) {
            _context50.n = 1;
            break;
          }
          return _context50.a(2, results);
        case 1:
          _context50.n = 2;
          return Promise.allSettled(customEnabled.map(/*#__PURE__*/function () {
            var _ref2 = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee49(p) {
              var mod, res, arr, _t36;
              return _regenerator().w(function (_context49) {
                while (1) switch (_context49.p = _context49.n) {
                  case 0:
                    mod = runtimePlugins.get(p.id);
                    if (!(!mod || typeof mod.search !== 'function')) {
                      _context49.n = 1;
                      break;
                    }
                    return _context49.a(2);
                  case 1:
                    _context49.p = 1;
                    _context49.n = 2;
                    return mod.search(query, 1, 'music');
                  case 2:
                    res = _context49.v;
                    arr = res && Array.isArray(res.data) ? res.data : Array.isArray(res) ? res : [];
                    arr.slice(0, limit || 8).forEach(function (item, idx) {
                      if (!item || !item.title) return;
                      var sec = Number(item.duration || 210);
                      results.push({
                        id: 'mf-' + p.id + '-' + (item.id || idx),
                        title: item.title,
                        artist: item.artist || '未知歌手',
                        album: item.album || '',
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
                      });
                    });
                    _context49.n = 4;
                    break;
                  case 3:
                    _context49.p = 3;
                    _t36 = _context49.v;
                  case 4:
                    return _context49.a(2);
                }
              }, _callee49, null, [[1, 3]]);
            }));
            return function (_x68) {
              return _ref2.apply(this, arguments);
            };
          }()));
        case 2:
          return _context50.a(2, results);
      }
    }, _callee50);
  }));
  return _searchCustomPlugins.apply(this, arguments);
}
/* 网易云官方直连全曲库检索（几千万全曲风，自带精准 ID、高清封面与真实时长） */
function searchNeteaseDirect(_x48, _x49, _x50) {
  return _searchNeteaseDirect.apply(this, arguments);
}
function _searchNeteaseDirect() {
  _searchNeteaseDirect = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee51(query, limit, reasonTag) {
    var url, res, songs;
    return _regenerator().w(function (_context51) {
      while (1) switch (_context51.n) {
        case 0:
          url = 'https://music.163.com/api/cloudsearch/pc?s=' + encodeURIComponent(query) + '&type=1&limit=' + (limit || 22);
          _context51.n = 1;
          return smartFetchJson(url, 6500, {
            Referer: 'https://music.163.com/'
          });
        case 1:
          res = _context51.v;
          songs = res.ok && res.data && res.data.result && Array.isArray(res.data.result.songs) ? res.data.result.songs : [];
          if (songs.length) {
            _context51.n = 2;
            break;
          }
          return _context51.a(2, []);
        case 2:
          return _context51.a(2, songs.filter(function (s) {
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
    }, _callee51);
  }));
  return _searchNeteaseDirect.apply(this, arguments);
}
/* Deezer 全球 9000 万曲库检索（欧美摇滚 / 电音 / 说唱 / 古典 / 爵士 / 影视原声海量覆盖） */
function searchDeezerGlobal(_x51, _x52, _x53) {
  return _searchDeezerGlobal.apply(this, arguments);
}
function _searchDeezerGlobal() {
  _searchDeezerGlobal = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee52(query, limit, reasonTag) {
    var url, res, arr;
    return _regenerator().w(function (_context52) {
      while (1) switch (_context52.n) {
        case 0:
          url = 'https://api.deezer.com/search?q=' + encodeURIComponent(query) + '&limit=' + (limit || 15);
          _context52.n = 1;
          return smartFetchJson(url, 6000);
        case 1:
          res = _context52.v;
          arr = res.ok && res.data && Array.isArray(res.data.data) ? res.data.data : [];
          if (arr.length) {
            _context52.n = 2;
            break;
          }
          return _context52.a(2, []);
        case 2:
          return _context52.a(2, arr.filter(function (item) {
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
    }, _callee52);
  }));
  return _searchDeezerGlobal.apply(this, arguments);
}
function fetchMultiSourceTracks(_x54, _x55, _x56, _x57) {
  return _fetchMultiSourceTracks.apply(this, arguments);
}
function _fetchMultiSourceTracks() {
  _fetchMultiSourceTracks = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee53(query, limit, reasonTag, region) {
    var q, targetLimit, cacheKey, cached, tasks, wantChinese, settled, allItems, mergedMap, ranked;
    return _regenerator().w(function (_context53) {
      while (1) switch (_context53.n) {
        case 0:
          q = String(query || '').trim();
          if (q) {
            _context53.n = 1;
            break;
          }
          return _context53.a(2, []);
        case 1:
          targetLimit = limit || 26;
          cacheKey = (region || 'all') + '|' + q + '|' + targetLimit;
          cached = sourceCache.search.get(cacheKey);
          if (!(cached && Date.now() - cached.ts < 12 * 60 * 1000)) {
            _context53.n = 2;
            break;
          }
          return _context53.a(2, cached.tracks.map(function (t) {
            return Object.assign({}, t);
          }));
        case 2:
          tasks = [];
          wantChinese = region === 'chinese' || /[\u4e00-\u9fa5]/.test(q); // 1. 网易云官方全曲库直连（几千万全曲风，原生无 CORS 优先）+ Vkeys 网易云双通道
          if (isProviderEnabled('netease')) {
            tasks.push(searchNeteaseDirect(q, 24, reasonTag));
            tasks.push(searchVkeysNetease(q, 14, reasonTag));
          }
          // 2. QQ 音乐全华语正版曲库
          if (isProviderEnabled('tencent')) {
            tasks.push(searchVkeysTencent(q, 14, reasonTag));
          }
          // 3. JOOX 亚太与全球 320K 曲库
          if (isProviderEnabled('joox')) {
            tasks.push(searchGdSource('joox', q, 12, reasonTag));
          }
          // 4. Deezer 全球 9000 万全曲风曲库（欧美摇滚/电音/爵士/古典/影视原声/冷门外语全补齐）
          if (isProviderEnabled('deezer') && (!wantChinese || region === 'all' || region === 'global' || region === 'ukus')) {
            tasks.push(searchDeezerGlobal(q, 14, reasonTag));
          }
          // 5. Audius 独立电子全曲流
          if (isProviderEnabled('audius') && (region === 'ukus' || region === 'global' || region === 'chill' || !wantChinese)) {
            tasks.push(searchAudiusTracks(q, 6, reasonTag));
          }
          // 6. B站音乐 / ACG / Live
          if (isProviderEnabled('bilibili') && (/live|acg|翻唱|现场|动漫|b站|二次元|游戏|ost/i.test(q) || !isProviderEnabled('netease') && !isProviderEnabled('joox') && !isProviderEnabled('tencent'))) {
            tasks.push(searchGdSource('bilibili', q, 8, reasonTag));
          }
          // 7. 用户自行安装的真实 MusicFree 插件沙箱
          tasks.push(searchCustomPlugins(q, 10));
          if (!tasks.length) {
            tasks.push(searchVkeysNetease(q, 14, reasonTag));
          }
          _context53.n = 3;
          return Promise.allSettled(tasks);
        case 3:
          settled = _context53.v;
          allItems = [];
          settled.forEach(function (s) {
            if (s.status === 'fulfilled' && Array.isArray(s.value)) {
              s.value.forEach(function (item, rankIdx) {
                if (item) {
                  item._apiRank = rankIdx;
                  allItems.push(item);
                }
              });
            }
          });

          // 同曲多源合并 + 原唱置信度重排
          mergedMap = new Map();
          allItems.forEach(function (item) {
            if (!item || !item.title) return;
            var key = normalizeMusicText(item.title) + '|' + normalizeMusicText((item.artist || '').split(/[\/,&、]/)[0]);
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
                cover: !isPlaceholderCover(item.cover) ? item.cover : existing.cover
              });
              mergedMap.set(key, winner);
            }
          });
          ranked = Array.from(mergedMap.values()).sort(function (a, b) {
            return (b._rankScore || 0) - (a._rankScore || 0);
          }).slice(0, targetLimit);
          if (ranked.length > 0) {
            sourceCache.search.set(cacheKey, {
              ts: Date.now(),
              tracks: ranked
            });
            hydrateMissingCovers(ranked);
          }
          return _context53.a(2, ranked.map(function (t) {
            return Object.assign({}, t);
          }));
      }
    }, _callee53);
  }));
  return _fetchMultiSourceTracks.apply(this, arguments);
}
function loadQuickChart(_x58) {
  return _loadQuickChart.apply(this, arguments);
}
function _loadQuickChart() {
  _loadQuickChart = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee54(type) {
    var chartConfig, cfg, tracks, official, extra, seen;
    return _regenerator().w(function (_context54) {
      while (1) switch (_context54.n) {
        case 0:
          chartConfig = {
            global: {
              neteaseId: '3778678',
              queries: ['Taylor Swift', 'Bruno Mars', 'YOASOBI', '周杰伦'],
              region: 'global',
              label: '全球热歌实时榜'
            },
            chinese: {
              neteaseId: '3778678',
              queries: ['周杰伦', '陈奕迅', '邓紫棋', '林俊杰'],
              region: 'chinese',
              label: '全华语原唱热榜'
            },
            jpop: {
              neteaseId: '5059644681',
              queries: ['YOASOBI', '米津玄師', '藤井風', 'Ado'],
              region: 'jpop',
              label: '日本 J-Pop 原唱榜'
            },
            ukus: {
              neteaseId: '2809513713',
              queries: ['Taylor Swift', 'Billie Eilish', 'The Weeknd', 'Linkin Park'],
              region: 'ukus',
              label: '美国欧美原唱榜'
            },
            kpop: {
              queries: ['G-DRAGON', 'JENNIE', 'ROSÉ', 'aespa'],
              region: 'kpop',
              label: '韩流 K-Pop 原唱榜'
            },
            chill: {
              queries: ['方大同', '陈粒', 'keshi', '毛不易'],
              region: 'chill',
              label: '深夜轻柔原唱榜'
            }
          };
          cfg = chartConfig[type] || chartConfig.global;
          showMiniNotice('正在刷新 ' + cfg.label + '...');
          tracks = [];
          if (!cfg.neteaseId) {
            _context54.n = 2;
            break;
          }
          _context54.n = 1;
          return fetchNeteasePlaylistById(cfg.neteaseId, '', 25);
        case 1:
          official = _context54.v;
          if (official && official.tracks && official.tracks.length) {
            tracks = official.tracks;
          }
        case 2:
          if (!(tracks.length < 16)) {
            _context54.n = 4;
            break;
          }
          _context54.n = 3;
          return fetchMultiArtistCollection(cfg.queries, 24, cfg.label, cfg.region);
        case 3:
          extra = _context54.v;
          seen = new Set(tracks.map(function (t) {
            return normalizeMusicText(t.title + '|' + t.artist.split('/')[0]);
          }));
          extra.forEach(function (t) {
            var k = normalizeMusicText(t.title + '|' + t.artist.split('/')[0]);
            if (!seen.has(k)) {
              seen.add(k);
              tracks.push(t);
            }
          });
        case 4:
          if (tracks.length) {
            state.discoverList = tracks.slice(0, 30);
            syncLikedFlagsAcrossLists();
            renderAllLists();
          } else {
            showMiniNotice('当前网络波动，请稍后再试');
          }
        case 5:
          return _context54.a(2);
      }
    }, _callee54);
  }));
  return _loadQuickChart.apply(this, arguments);
}
function handleSearchSubmit(_x59) {
  return _handleSearchSubmit.apply(this, arguments);
}
function _handleSearchSubmit() {
  _handleSearchSubmit = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee55(e) {
    var input, q;
    return _regenerator().w(function (_context55) {
      while (1) switch (_context55.n) {
        case 0:
          if (e) e.preventDefault();
          input = document.getElementById('globalSearchInput');
          q = (input ? input.value : '').trim();
          if (q) {
            _context55.n = 1;
            break;
          }
          return _context55.a(2);
        case 1:
          quickSearch(q);
        case 2:
          return _context55.a(2);
      }
    }, _callee55);
  }));
  return _handleSearchSubmit.apply(this, arguments);
}
function quickSearch(_x60) {
  return _quickSearch.apply(this, arguments);
}
function _quickSearch() {
  _quickSearch = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee56(keyword) {
    var kwClean, input, searchBox, results, kw;
    return _regenerator().w(function (_context56) {
      while (1) switch (_context56.n) {
        case 0:
          kwClean = String(keyword || '').trim();
          if (kwClean) {
            _context56.n = 1;
            break;
          }
          return _context56.a(2);
        case 1:
          input = document.getElementById('globalSearchInput');
          if (input) input.value = kwClean;
          addSearchHistory(kwClean);
          handleSearchInputTyping();
          searchBox = document.getElementById('searchResultList');
          if (searchBox) {
            searchBox.innerHTML = '<div class="py-10 text-center text-[12px]" style="color: var(--text-muted);">正在优先检索原唱完整版...</div>';
          }
          _context56.n = 2;
          return fetchMultiSourceTracks(kwClean, 30, '', 'all');
        case 2:
          results = _context56.v;
          if (!results.length) {
            kw = kwClean.toLowerCase();
            results = [].concat(state.localTracks, DEFAULT_TRACKS).filter(function (t) {
              return (t.title || '').toLowerCase().includes(kw) || (t.artist || '').toLowerCase().includes(kw) || (t.album || '').toLowerCase().includes(kw);
            });
          }
          state.searchResults = results;
          renderAllLists();
        case 3:
          return _context56.a(2);
      }
    }, _callee56);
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
   13. 安卓全局系统悬浮岛权限、方案 B 独立二级阅读页、六大平台动态扫码 & Cookie 凭证管理
   ========================================================================= */
function refreshNativeOverlayStatus() {
  return _refreshNativeOverlayStatus.apply(this, arguments);
}
function _refreshNativeOverlayStatus() {
  _refreshNativeOverlayStatus = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee57() {
    var st, hint, info;
    return _regenerator().w(function (_context57) {
      while (1) switch (_context57.n) {
        case 0:
          st = document.getElementById('nativeIslandPermStatus');
          hint = document.getElementById('nativeIslandHintText');
          if (st) {
            _context57.n = 1;
            break;
          }
          return _context57.a(2);
        case 1:
          if (nativeBridge.isNativeAndroid()) {
            _context57.n = 2;
            break;
          }
          st.textContent = '仅安卓端';
          if (hint) hint.textContent = '适配 Android 10+ · 安装 APK 后可授权开启系统全局悬浮岛';
          return _context57.a(2);
        case 2:
          _context57.n = 3;
          return nativeBridge.getOverlayStatus();
        case 3:
          info = _context57.v;
          if (!info.granted) {
            st.textContent = '去开启';
            if (hint) hint.textContent = '适配 Android 10+ · 授权「显示在其他应用上层」后即可启用';
          } else if (state.nativeOverlayEnabled) {
            st.textContent = '已开启';
            if (hint) hint.textContent = '全局系统悬浮岛运行中 · 点击可暂时关闭';
          } else {
            st.textContent = '已授权';
            if (hint) hint.textContent = '权限已就绪 · 点击立即显示系统级全局悬浮岛';
          }
        case 4:
          return _context57.a(2);
      }
    }, _callee57);
  }));
  return _refreshNativeOverlayStatus.apply(this, arguments);
}
function requestNativeOverlayIsland() {
  return _requestNativeOverlayIsland.apply(this, arguments);
}
function _requestNativeOverlayIsland() {
  _requestNativeOverlayIsland = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee58() {
    var granted;
    return _regenerator().w(function (_context58) {
      while (1) switch (_context58.n) {
        case 0:
          if (nativeBridge.isNativeAndroid()) {
            _context58.n = 1;
            break;
          }
          showMiniNotice('安装安卓 APK 后可开启系统级全局悬浮岛');
          return _context58.a(2);
        case 1:
          _context58.n = 2;
          return nativeBridge.checkOverlayPermission();
        case 2:
          granted = _context58.v;
          if (granted) {
            _context58.n = 4;
            break;
          }
          _context58.n = 3;
          return nativeBridge.requestOverlayPermission();
        case 3:
          showMiniNotice('请在系统设置中允许 JoeFree 显示在其他应用上层');
          return _context58.a(2);
        case 4:
          state.nativeOverlayEnabled = !state.nativeOverlayEnabled;
          try {
            localStorage.setItem('coda_native_overlay_v1', state.nativeOverlayEnabled ? '1' : '0');
          } catch (_) {}
          _context58.n = 5;
          return nativeBridge.setFloatingIslandEnabled(state.nativeOverlayEnabled);
        case 5:
          _context58.n = 6;
          return refreshNativeOverlayStatus();
        case 6:
          showMiniNotice(state.nativeOverlayEnabled ? '已开启安卓全局系统悬浮岛' : '已关闭安卓全局系统悬浮岛');
        case 7:
          return _context58.a(2);
      }
    }, _callee58);
  }));
  return _requestNativeOverlayIsland.apply(this, arguments);
}
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') {
    refreshNativeOverlayStatus();
  }
});
window.addEventListener('focus', function () {
  refreshNativeOverlayStatus();
});

/* 方案 B：独立全屏二级阅读页（「开发者的话」原文一字不差保留 + 「隐私条款」） */
function openSubReaderPage(type) {
  var titleEl = document.getElementById('subReaderTitle');
  var contentEl = document.getElementById('subReaderContent');
  var pageEl = document.getElementById('subReaderPage');
  if (!titleEl || !contentEl || !pageEl) return;
  if (type === 'devnotes') {
    titleEl.textContent = '开发者的话';
    contentEl.innerHTML = '<div class="rounded-3xl coda-card p-5 space-y-4">' + '<div class="flex items-center gap-3">' + '<div class="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-md">' + '<svg width="28" height="28" viewBox="0 0 100 100" fill="none">' + '<path d="M52 25.5 L63 18 L63 59.5 C63 76.8, 49.2 85, 36.8 82 C24.8 79, 20.8 66.8, 24.8 55.8 C25.6 53.8, 26.8 55.8, 27.4 58 C30 68, 37 73, 44 72 C50 71, 52 64.8, 52 57 Z" fill="#0a58ed"></path>' + '<path d="M38.5 55 L38.5 27.6 L63 18 L63 28.4 L42.6 36.2 L42.6 55 Z" fill="#009dff"></path>' + '<ellipse cx="34.4" cy="56.5" rx="8.3" ry="6.6" transform="rotate(-24 34.4 56.5)" fill="#1326b5"></ellipse>' + '</svg>' + '</div>' + '<div>' + '<div class="text-[15px] font-bold">Coda × MusicFree 整合版</div>' + '<div class="text-[11px]" style="color: var(--text-muted);">致敬开源社区 · Android 原生客户端</div>' + '</div>' + '</div>' + '<p class="text-[15px] leading-8 font-medium" style="color: var(--text-main);">' + '首先感谢coda和MusicFree开发者给的开源项目，这个项目是基于这两位开发者项目整合到一起的一款安卓软件。' + '</p>' + '<p class="text-[14px] leading-7" style="color: var(--text-sub);">' + '设计这款软件主页是开发者本人的平时操作和使用习惯。参考设计有Apple Music的方案。' + '</p>' + '</div>' + '<div class="rounded-2xl coda-card p-4 space-y-2">' + '<div class="text-[12px] font-semibold" style="color: var(--text-sub);">开源致谢</div>' + '<div class="flex flex-wrap gap-2">' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">Coda 极简黑胶交互理念</span>' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">MusicFree 插件化音源架构</span>' + '<span class="text-[11px] px-2.5 py-1 rounded-full coda-card">GD音乐台 (music.gdstudio.xyz)</span>' + '</div>' + '</div>';
  } else {
    titleEl.textContent = '隐私条款';
    contentEl.innerHTML = '<div class="rounded-3xl coda-card p-5 space-y-4">' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">1. 本地优先与零追踪承诺</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">本软件遵循本地优先与开源透明原则：您的听歌偏好算法数据、红心收藏记录、最近播放历史、自定义背景壁纸与本地导入音频均仅存储于手机本地，不向任何私服上传个人画像或设备标识。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">2. 账号授权与本地凭证保护</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">六大音乐平台（酷狗概念版、网易云音乐、QQ音乐、酷狗音乐、汽水音乐、Spotify）的扫码会话与 Cookie 凭证仅保存在当前设备本机存储空间中，用于直接同步您的个人歌单；您可随时在「我的」中点击对应平台一键退出并彻底清空本地凭证。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">3. 音源插件与网络请求</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">外部音源插件基于 MusicFree 协议由用户自主导入、启用或停用；在线歌词检索与封面元数据仅在您触发播放或搜索时按需请求公开接口。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">4. 安卓系统权限与零文件窥探安全说明（SAF 沙箱）</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">您可能会好奇为何不开启“存储权限”就能导入本地音乐或选择壁纸——这正是 Android 10+ 最高安全等级的 <strong>SAF（系统存储访问框架）</strong>：应用从不申请读取手机全盘文件的敏感权限，也绝无能力扫描您手机里的任何照片或文档；只有当您亲手在安卓系统文件选择器中点选某个文件时，系统才会临时仅放行这 1 个文件给 JoeFree 读取。此外应用不申请通讯录、定位、相机、麦克风、短信等任何无关隐私权限，绝无任何后台数据盗取或上传行为。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">5. 本地双写备份与本地更新安全</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">您的收藏、导入歌单、最后播放记录与壁纸参数仅保存在本机应用私有目录中以保障版本覆盖升级不丢失；使用「本地安装包更新」时，应用仅读取您主动选中的 APK 文件并交由安卓系统原生安装器校验安装，绝不后台静默安装。</p>' + '</div>' + '<div class="space-y-1.5">' + '<h3 class="text-[14px] font-bold">6. 开源技术整合与版权免责声明</h3>' + '<p class="text-[13px] leading-relaxed" style="color: var(--text-sub);">JoeFree 为非商业开源学习整合客户端，公开致谢并整合借鉴了以下开源项目与公开技术：<strong>Coda</strong>（黑胶极简交互理念）、<strong>MusicFree</strong>（插件化音源协议架构）、<strong>Capacitor</strong>（跨端安卓原生桥接）、<strong>AndroidX MediaSessionCompat / MediaBrowserServiceCompat</strong>（锁屏与原子岛媒体控制）及 <strong>GD音乐台 (music.gdstudio.xyz)</strong> 公开学习接口。本软件不自建曲库、不存储或分发受版权保护的音频内容，如有任何问题或建议，请通过「设置 → 问题反馈」前往 GitHub 讨论区留言。</p>' + '</div>' + '</div>';
  }
  state.subReaderOpen = true;
  pageEl.classList.add('open');
  syncFloatingGearVisibility();
}
function closeSubReaderPage() {
  state.subReaderOpen = false;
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
var lastRenderedQrPayload = '';
var lastRenderedQrImageBase64 = '';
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
function pollNeteaseQrStatus(_x61, _x62) {
  return _pollNeteaseQrStatus.apply(this, arguments);
}
function _pollNeteaseQrStatus() {
  _pollNeteaseQrStatus = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee59(unikey, myToken) {
    var acc, cookieHeader, res, m, hasMusicU, data, cookieStr, finalNick, who, _t37;
    return _regenerator().w(function (_context59) {
      while (1) switch (_context59.p = _context59.n) {
        case 0:
          if (!(myToken !== qrSessionToken)) {
            _context59.n = 1;
            break;
          }
          return _context59.a(2);
        case 1:
          acc = state.pendingAccountPlatform;
          if (!(!acc || acc.id !== 'netease')) {
            _context59.n = 2;
            break;
          }
          return _context59.a(2);
        case 2:
          _context59.p = 2;
          cookieHeader = 'os=pc; appver=2.9.7' + (activeNeteaseQr.cookie ? '; ' + activeNeteaseQr.cookie : '');
          _context59.n = 3;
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
          res = _context59.v;
          if (!(myToken !== qrSessionToken)) {
            _context59.n = 4;
            break;
          }
          return _context59.a(2);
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
            _context59.n = 5;
            break;
          }
          cookieStr = res && res.cookies && res.cookies.trim() || 'NETEASE_QR_' + unikey;
          finalNick = data && data.nickname || activeNeteaseQr.nickname || '网易云音乐用户';
          setQrStatusUI('网易云授权成功（' + finalNick + '）！', 'ok');
          confirmConnectAccount('qr', cookieStr, finalNick);
          return _context59.a(2);
        case 5:
          if (!data) {
            _context59.n = 8;
            break;
          }
          if (!(data.code === 801)) {
            _context59.n = 6;
            break;
          }
          setQrStatusUI('等待网易云音乐 App 扫描二维码', 'info');
          _context59.n = 8;
          break;
        case 6:
          if (!(data.code === 802)) {
            _context59.n = 7;
            break;
          }
          if (data.nickname) activeNeteaseQr.nickname = data.nickname;
          who = activeNeteaseQr.nickname ? '（' + activeNeteaseQr.nickname + '）' : '';
          setQrStatusUI('已扫码' + who + '，等待确认（确认后自动登录）', 'warn');
          _context59.n = 8;
          break;
        case 7:
          if (!(data.code === 800)) {
            _context59.n = 8;
            break;
          }
          setQrStatusUI('二维码已过期，点击刷新重新获取', 'err');
          return _context59.a(2);
        case 8:
          _context59.n = 10;
          break;
        case 9:
          _context59.p = 9;
          _t37 = _context59.v;
        case 10:
          if (myToken === qrSessionToken) {
            qrPollTimer = setTimeout(function () {
              return pollNeteaseQrStatus(unikey, myToken);
            }, 1800);
          }
        case 11:
          return _context59.a(2);
      }
    }, _callee59, null, [[2, 9]]);
  }));
  return _pollNeteaseQrStatus.apply(this, arguments);
} // 用户切到本机网易云 App 点完确认再切回 JoeFree 时，立刻主动触发一次状态校验（绝不卡死）
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && activeNeteaseQr.unikey && activeNeteaseQr.token === qrSessionToken) {
    if (qrPollTimer) {
      clearTimeout(qrPollTimer);
      qrPollTimer = null;
    }
    pollNeteaseQrStatus(activeNeteaseQr.unikey, activeNeteaseQr.token);
  }
});
function refreshAccountQr() {
  return _refreshAccountQr.apply(this, arguments);
}
function _refreshAccountQr() {
  _refreshAccountQr = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee61() {
    var acc, myToken, authInfo, guideEl, confirmBtn, res, data, nmtMatch, officialQrUrl, pollQqQrStatus, _pollQqQrStatus, _res, qrsigMatch, qrsig, hash, i, ptqrtoken, _t39, _t40;
    return _regenerator().w(function (_context61) {
      while (1) switch (_context61.p = _context61.n) {
        case 0:
          _pollQqQrStatus = function _pollQqQrStatus3() {
            _pollQqQrStatus = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee60(qrsig, ptqrtoken, myToken) {
              var acc, pollUrl, _res2, m, code, jumpUrl, nick, finalCookie, jRes, _t38;
              return _regenerator().w(function (_context60) {
                while (1) switch (_context60.p = _context60.n) {
                  case 0:
                    if (!(myToken !== qrSessionToken)) {
                      _context60.n = 1;
                      break;
                    }
                    return _context60.a(2);
                  case 1:
                    acc = state.pendingAccountPlatform;
                    if (!(!acc || acc.id !== 'qqmusic')) {
                      _context60.n = 2;
                      break;
                    }
                    return _context60.a(2);
                  case 2:
                    _context60.p = 2;
                    pollUrl = 'https://ssl.ptlogin2.qq.com/ptqrlogin?u1=https%3A%2F%2Fgraph.qq.com%2Foauth2.0%2Flogin_jump' + '&ptqrtoken=' + encodeURIComponent(String(ptqrtoken)) + '&ptredirect=0&h=1&t=1&g=1&from_ui=1&ptlang=2052&action=0-0-' + Date.now() + '&js_ver=23111510&js_type=1&login_sig=&pt_uistyle=40&aid=716027609&daid=383&pt_3rd_aid=100497308';
                    _context60.n = 3;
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
                    _res2 = _context60.v;
                    if (!(myToken !== qrSessionToken)) {
                      _context60.n = 4;
                      break;
                    }
                    return _context60.a(2);
                  case 4:
                    if (!(_res2 && _res2.ok && _res2.body)) {
                      _context60.n = 10;
                      break;
                    }
                    m = _res2.body.match(/ptuiCB\('([^']*)','([^']*)','([^']*)','([^']*)','([^']*)','([^']*)'\)/);
                    if (!m) {
                      _context60.n = 10;
                      break;
                    }
                    code = m[1];
                    jumpUrl = m[3];
                    nick = m[6] || 'QQ音乐用户';
                    if (!(code === '66')) {
                      _context60.n = 5;
                      break;
                    }
                    setQrStatusUI('等待手机 QQ / QQ音乐 扫描二维码', 'info');
                    _context60.n = 10;
                    break;
                  case 5:
                    if (!(code === '67')) {
                      _context60.n = 6;
                      break;
                    }
                    setQrStatusUI('已扫码，请在手机端确认登录', 'warn');
                    _context60.n = 10;
                    break;
                  case 6:
                    if (!(code === '65')) {
                      _context60.n = 7;
                      break;
                    }
                    setQrStatusUI('二维码已过期，点击刷新重新获取', 'err');
                    return _context60.a(2);
                  case 7:
                    if (!(code === '0')) {
                      _context60.n = 10;
                      break;
                    }
                    finalCookie = _res2.cookies || '';
                    if (!(jumpUrl && jumpUrl.startsWith('http'))) {
                      _context60.n = 9;
                      break;
                    }
                    _context60.n = 8;
                    return nativeBridge.httpRequest({
                      url: jumpUrl,
                      method: 'GET',
                      timeoutMs: 8000,
                      headers: {
                        Cookie: finalCookie
                      }
                    });
                  case 8:
                    jRes = _context60.v;
                    if (jRes && jRes.cookies) finalCookie = (finalCookie ? finalCookie + '; ' : '') + jRes.cookies;
                  case 9:
                    setQrStatusUI('QQ 音乐官方授权成功（' + nick + '）！', 'ok');
                    confirmConnectAccount('qr', finalCookie || 'QQ_QR_' + Date.now(), nick);
                    return _context60.a(2);
                  case 10:
                    _context60.n = 12;
                    break;
                  case 11:
                    _context60.p = 11;
                    _t38 = _context60.v;
                  case 12:
                    if (myToken === qrSessionToken) {
                      qrPollTimer = setTimeout(function () {
                        return pollQqQrStatus(qrsig, ptqrtoken, myToken);
                      }, 2000);
                    }
                  case 13:
                    return _context60.a(2);
                }
              }, _callee60, null, [[2, 11]]);
            }));
            return _pollQqQrStatus.apply(this, arguments);
          };
          pollQqQrStatus = function _pollQqQrStatus2(_x69, _x70, _x71) {
            return _pollQqQrStatus.apply(this, arguments);
          };
          acc = state.pendingAccountPlatform;
          if (acc) {
            _context61.n = 1;
            break;
          }
          return _context61.a(2);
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
            _context61.n = 7;
            break;
          }
          setQrStatusUI('正在向网易云官方请求登录二维码...', 'info');
          renderInlineQrSvg(authInfo.url, acc.color);
          _context61.p = 2;
          _context61.n = 3;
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
          res = _context61.v;
          if (!(myToken !== qrSessionToken)) {
            _context61.n = 4;
            break;
          }
          return _context61.a(2);
        case 4:
          if (!(res && res.ok && res.body)) {
            _context61.n = 5;
            break;
          }
          data = JSON.parse(res.body);
          if (!(data && data.code === 200 && data.unikey)) {
            _context61.n = 5;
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
          return _context61.a(2);
        case 5:
          _context61.n = 7;
          break;
        case 6:
          _context61.p = 6;
          _t39 = _context61.v;
        case 7:
          if (!(acc.id === 'qqmusic' && nativeBridge.isNativeAndroid())) {
            _context61.n = 14;
            break;
          }
          setQrStatusUI('正在获取 QQ 音乐官方二维码...', 'info');
          _context61.p = 8;
          _context61.n = 9;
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
          _res = _context61.v;
          if (!(myToken !== qrSessionToken)) {
            _context61.n = 10;
            break;
          }
          return _context61.a(2);
        case 10:
          if (!(_res && _res.ok && _res.base64)) {
            _context61.n = 12;
            break;
          }
          showOfficialQrImage('data:image/png;base64,' + _res.base64, _res.base64);
          qrsigMatch = (_res.cookies || '').match(/qrsig=([^;]+)/);
          qrsig = qrsigMatch ? qrsigMatch[1] : '';
          if (!qrsig) {
            _context61.n = 11;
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
          return _context61.a(2);
        case 11:
          setQrStatusUI('QQ 音乐官方二维码已就绪', 'ok');
          if (guideEl) guideEl.textContent = '点下方按钮保存二维码并直接拉起本机「QQ音乐」App，或在下方选择网页登录提取凭证';
          if (confirmBtn) confirmBtn.textContent = '保存二维码并直接打开 QQ 音乐 App';
          return _context61.a(2);
        case 12:
          _context61.n = 14;
          break;
        case 13:
          _context61.p = 13;
          _t40 = _context61.v;
        case 14:
          // 3. 酷狗概念版 / 酷狗 / 汽水 / Spotify：标准 ISO 二维码 + 一键拉起手机已安装官方 App
          renderInlineQrSvg(authInfo.url, acc.color);
          setQrStatusUI('标准官方二维码已就绪', 'info');
          if (guideEl) {
            guideEl.textContent = '点下方按钮直接打开本机「' + acc.name + '」App（同时保存二维码到相册）';
          }
          if (confirmBtn) {
            confirmBtn.textContent = '直接打开本机「' + acc.name + '」App';
          }
        case 15:
          return _context61.a(2);
      }
    }, _callee61, null, [[8, 13], [2, 6]]);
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
  _launchNativeAppQrAuth = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee62() {
    var acc, authInfo, base64Png, res;
    return _regenerator().w(function (_context62) {
      while (1) switch (_context62.n) {
        case 0:
          acc = state.pendingAccountPlatform;
          if (acc) {
            _context62.n = 1;
            break;
          }
          return _context62.a(2);
        case 1:
          authInfo = PLATFORM_AUTH_URLS[acc.id] || {
            url: 'https://music.163.com/',
            domain: 'https://music.163.com'
          };
          if (nativeBridge.isNativeAndroid()) {
            _context62.n = 2;
            break;
          }
          showMiniNotice('请在安卓手机 App 内直接拉起本机音乐软件');
          return _context62.a(2);
        case 2:
          base64Png = buildCurrentQrPngBase64();
          _context62.n = 3;
          return nativeBridge.saveQrAndLaunchApp({
            packageName: authInfo.pkg || '',
            fallbackPackage: authInfo.fallbackPkg || '',
            base64Png: base64Png,
            deepLink: authInfo.deepLink || ''
          });
        case 3:
          res = _context62.v;
          if (res && res.launched) {
            showMiniNotice(res.savedToGallery ? '已存二维码到相册并打开「' + acc.name + '」，扫相册首图确认后切回即可' : '已打开本机「' + acc.name + '」App');
          } else {
            showMiniNotice('未检测到本机安装「' + acc.name + '」，已自动为你打开官方网页登录');
            launchOfficialWebAuth();
          }
        case 4:
          return _context62.a(2);
      }
    }, _callee62);
  }));
  return _launchNativeAppQrAuth.apply(this, arguments);
}
function launchOfficialWebAuth() {
  return _launchOfficialWebAuth.apply(this, arguments);
}
function _launchOfficialWebAuth() {
  _launchOfficialWebAuth = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee63() {
    var acc, authInfo, res, cookieStr;
    return _regenerator().w(function (_context63) {
      while (1) switch (_context63.n) {
        case 0:
          acc = state.pendingAccountPlatform;
          if (acc) {
            _context63.n = 1;
            break;
          }
          return _context63.a(2);
        case 1:
          authInfo = PLATFORM_AUTH_URLS[acc.id] || {
            url: 'https://music.163.com/',
            domain: 'https://music.163.com'
          };
          if (nativeBridge.isNativeAndroid()) {
            _context63.n = 2;
            break;
          }
          showMiniNotice('请在安卓手机 App 内使用官方网页登录自动提取 Cookie');
          switchAccountAuthTab('cookie');
          return _context63.a(2);
        case 2:
          _context63.n = 3;
          return nativeBridge.openWebAuth(authInfo.url, authInfo.domain, acc.name + ' 官方登录');
        case 3:
          res = _context63.v;
          if (!(!res || res.cancelled)) {
            _context63.n = 4;
            break;
          }
          return _context63.a(2);
        case 4:
          cookieStr = String(res.cookies || '').trim();
          if (cookieStr) {
            _context63.n = 5;
            break;
          }
          showMiniNotice('未检测到登录凭证，请确认已登录后再点右上角「我已登录·导入」');
          return _context63.a(2);
        case 5:
          confirmConnectAccount('cookie', cookieStr, acc.name + '官方授权用户');
        case 6:
          return _context63.a(2);
      }
    }, _callee63);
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
    // 网易云默认扫码（原生实测 100% 真实轮询同步）；其他 5 大平台优先展示官方网页直登/Cookie（避免跳转下错 App 或官方私有签名失效）
    switchAccountAuthTab(acc.id === 'netease' ? 'qr' : 'cookie');
  }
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
function syncRealPlatformPlaylists(_x63) {
  return _syncRealPlatformPlaylists.apply(this, arguments);
}
function _syncRealPlatformPlaylists() {
  _syncRealPlatformPlaylists = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee64(acc) {
    var ck, uinMatch, uin, res, j, myDiss, _t41;
    return _regenerator().w(function (_context64) {
      while (1) switch (_context64.p = _context64.n) {
        case 0:
          if (!(!acc || !acc.connected || !acc.localToken)) {
            _context64.n = 1;
            break;
          }
          return _context64.a(2);
        case 1:
          if (!(acc.id === 'netease')) {
            _context64.n = 3;
            break;
          }
          _context64.n = 2;
          return syncRealNeteaseUserPlaylists(acc);
        case 2:
          return _context64.a(2);
        case 3:
          if (!(acc.id === 'qqmusic' && nativeBridge.isNativeAndroid())) {
            _context64.n = 8;
            break;
          }
          _context64.p = 4;
          ck = acc.localToken;
          uinMatch = ck.match(/(?:^|;\s*)(?:p_uin|uin)=o?0*(\d+)/i);
          uin = uinMatch ? uinMatch[1] : '';
          if (!uin) {
            _context64.n = 6;
            break;
          }
          _context64.n = 5;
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
          res = _context64.v;
          if (!(res && res.ok && res.body)) {
            _context64.n = 6;
            break;
          }
          j = JSON.parse(res.body);
          myDiss = j && j.data && j.data.mydiss && Array.isArray(j.data.mydiss.list) ? j.data.mydiss.list : [];
          if (!(myDiss.length > 0)) {
            _context64.n = 6;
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
          return _context64.a(2);
        case 6:
          _context64.n = 8;
          break;
        case 7:
          _context64.p = 7;
          _t41 = _context64.v;
        case 8:
          // 绝不塞任何假歌充数！若酷狗/QQ私密接口加密无法自动直拉，如实提示使用「酷狗码 / 歌单分享链接」一首不差真导入
          if (acc.id === 'kugou' || acc.id === 'kugou_concept') {
            showMiniNotice('酷狗网页版未开放私密歌单接口，请复制「酷狗码」在下方导入歌单');
          } else if (acc.id === 'qqmusic') {
            showMiniNotice('若 QQ 音乐私密歌单未自动同步，请直接粘贴 QQ 歌单分享链接一键导入');
          }
        case 9:
          return _context64.a(2);
      }
    }, _callee64, null, [[4, 7]]);
  }));
  return _syncRealPlatformPlaylists.apply(this, arguments);
}
/* 酷狗 / 酷狗概念版官方「酷狗码（纯数字分享码）」两步真实歌单解析（借鉴 LX Music / MusicFree 实证协议） */
function fetchKugouCodePlaylist(_x64) {
  return _fetchKugouCodePlaylist.apply(this, arguments);
}
function _fetchKugouCodePlaylist() {
  _fetchKugouCodePlaylist = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee66(rawCodeOrUrl) {
    var m, kgCode, postJson, _postJson, step1, info, step2, plTitle, tracks, _t43;
    return _regenerator().w(function (_context66) {
      while (1) switch (_context66.p = _context66.n) {
        case 0:
          _postJson = function _postJson3() {
            _postJson = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee65(url, bodyObj, extraHeaders) {
              var headers, bodyStr, r, _t42;
              return _regenerator().w(function (_context65) {
                while (1) switch (_context65.p = _context65.n) {
                  case 0:
                    headers = Object.assign({
                      'Content-Type': 'application/json'
                    }, extraHeaders || {});
                    bodyStr = JSON.stringify(bodyObj);
                    if (!nativeBridge.isNativeAndroid()) {
                      _context65.n = 5;
                      break;
                    }
                    _context65.n = 1;
                    return nativeBridge.httpRequest({
                      url: url,
                      method: 'POST',
                      body: bodyStr,
                      headers: headers,
                      timeoutMs: 9000
                    });
                  case 1:
                    r = _context65.v;
                    if (!(r && r.ok && r.body)) {
                      _context65.n = 4;
                      break;
                    }
                    _context65.p = 2;
                    return _context65.a(2, JSON.parse(r.body));
                  case 3:
                    _context65.p = 3;
                    _t42 = _context65.v;
                  case 4:
                    return _context65.a(2, null);
                  case 5:
                    return _context65.a(2, null);
                }
              }, _callee65, null, [[2, 3]]);
            }));
            return _postJson.apply(this, arguments);
          };
          postJson = function _postJson2(_x72, _x73, _x74) {
            return _postJson.apply(this, arguments);
          };
          m = String(rawCodeOrUrl || '').match(/(\d{5,12})/);
          if (m) {
            _context66.n = 1;
            break;
          }
          return _context66.a(2, null);
        case 1:
          kgCode = m[1];
          _context66.p = 2;
          _context66.n = 3;
          return postJson('http://t.kugou.com/command/', {
            appid: 1001,
            clientver: 9020,
            mid: '21511157a05844bd085308bc76ef3343',
            clienttime: 640612895,
            key: '36164c4015e704673c588ee202b9ecb8',
            data: kgCode
          }, {
            'KG-RC': '1',
            'KG-THash': 'network_super_call.cpp:3676261689:379'
          });
        case 3:
          step1 = _context66.v;
          if (!(!step1 || step1.status !== 1 || !step1.data || !step1.data.info)) {
            _context66.n = 4;
            break;
          }
          return _context66.a(2, null);
        case 4:
          info = step1.data.info; // 第 2 步：通过 www2.kugou.kugou.com/apps/kucodeAndShare/app/ 拉取整张歌单的全部歌曲名与歌手
          _context66.n = 5;
          return postJson('http://www2.kugou.kugou.com/apps/kucodeAndShare/app/', {
            appid: 1001,
            clientver: 10112,
            mid: '70a02aad1ce4648e7dca77f2afa7b182',
            clienttime: 722219501,
            key: '381d7062030e8a5a94cfbe50bfe65433',
            data: {
              id: info.id,
              type: 3,
              userid: info.userid,
              collect_type: info.collect_type,
              page: 1,
              pagesize: Math.min(200, Number(info.count || 100))
            }
          });
        case 5:
          step2 = _context66.v;
          if (!(!step2 || step2.status !== 1 || !Array.isArray(step2.data) || !step2.data.length)) {
            _context66.n = 6;
            break;
          }
          return _context66.a(2, null);
        case 6:
          plTitle = info.name || '酷狗歌单 #' + kgCode;
          tracks = step2.data.filter(function (s) {
            return s && s.filename;
          }).map(function (s, idx) {
            var cleanName = String(s.filename).replace(/\.(mp3|flac|m4a|wav)$/i, '').trim();
            var parts = cleanName.split(/\s*-\s*/);
            var artist = parts.length > 1 ? parts[0].trim() : '未知歌手';
            var title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName;
            return {
              id: 'kgcode-' + (s.hash || kgCode + '-' + idx),
              title: title,
              artist: artist,
              album: plTitle,
              cover: DEFAULT_TRACKS[idx % DEFAULT_TRACKS.length].cover,
              tint: '#00a8ff',
              source: '酷狗码歌单导入',
              provider: 'netease',
              providerTrackId: '',
              audioUrl: '',
              searchQuery: title + ' ' + artist.split(/[\/,&、]/)[0],
              duration: 210,
              originDuration: 210,
              isPreview: false,
              genre: 'chinese',
              liked: false,
              lyrics: []
            };
          });
          if (tracks.length) {
            _context66.n = 7;
            break;
          }
          return _context66.a(2, null);
        case 7:
          hydrateMissingCovers(tracks);
          return _context66.a(2, {
            id: 'kg-' + kgCode,
            title: plTitle,
            desc: '酷狗码真实导入 · 共 ' + tracks.length + ' 首',
            cover: normalizeHttpCover(info.img) || DEFAULT_TRACKS[1].cover,
            tracks: tracks
          });
        case 8:
          _context66.p = 8;
          _t43 = _context66.v;
          return _context66.a(2, null);
      }
    }, _callee66, null, [[2, 8]]);
  }));
  return _fetchKugouCodePlaylist.apply(this, arguments);
}
/* 酷狗分享歌单链接真实解析（解析分享页内嵌歌单曲目，一首不差同步到音乐库） */
function fetchKugouSharePlaylist(_x65) {
  return _fetchKugouSharePlaylist.apply(this, arguments);
}
function _fetchKugouSharePlaylist() {
  _fetchKugouSharePlaylist = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee67(shareUrl) {
    var r, html, titleMatch, plTitle, pairs, seen, fnReg, m, raw, parts, artist, title, k, tracks, _t44;
    return _regenerator().w(function (_context67) {
      while (1) switch (_context67.p = _context67.n) {
        case 0:
          if (nativeBridge.isNativeAndroid()) {
            _context67.n = 1;
            break;
          }
          return _context67.a(2, null);
        case 1:
          _context67.p = 1;
          _context67.n = 2;
          return nativeBridge.httpGet(shareUrl, 9000, {
            Referer: 'https://m.kugou.com/'
          });
        case 2:
          r = _context67.v;
          if (!(!r || !r.ok || !r.body)) {
            _context67.n = 3;
            break;
          }
          return _context67.a(2, null);
        case 3:
          html = r.body;
          titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
          plTitle = titleMatch ? titleMatch[1].replace(/_酷狗.*$/i, '').trim() : '酷狗导入歌单'; // 兼容酷狗分享页 JSON 曲目字段 (filename / songname + singername)
          pairs = [];
          seen = new Set();
          fnReg = /"filename"\s*:\s*"([^"]+)"/g;
          while ((m = fnReg.exec(html)) !== null && pairs.length < 80) {
            raw = m[1].replace(/\\u([0-9a-fA-F]{4})/g, function (_, h) {
              return String.fromCharCode(parseInt(h, 16));
            });
            parts = raw.split(/\s*-\s*/);
            artist = parts.length > 1 ? parts[0].trim() : '未知歌手';
            title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : raw.trim();
            k = normalizeMusicText(title + '|' + artist);
            if (title && !seen.has(k)) {
              seen.add(k);
              pairs.push({
                title: title,
                artist: artist
              });
            }
          }
          if (pairs.length) {
            _context67.n = 4;
            break;
          }
          return _context67.a(2, null);
        case 4:
          tracks = pairs.map(function (p, idx) {
            return {
              id: 'kugou-imp-' + Date.now() + '-' + idx,
              title: p.title,
              artist: p.artist,
              album: plTitle,
              cover: DEFAULT_TRACKS[idx % DEFAULT_TRACKS.length].cover,
              tint: '#00a8ff',
              source: '酷狗歌单导入',
              provider: 'netease',
              providerTrackId: '',
              audioUrl: '',
              searchQuery: p.title + ' ' + p.artist.split('/')[0],
              duration: 210,
              originDuration: 210,
              isPreview: false,
              genre: 'chinese',
              liked: false,
              lyrics: []
            };
          });
          hydrateMissingCovers(tracks);
          return _context67.a(2, {
            id: 'kg-' + Date.now(),
            title: plTitle,
            desc: '酷狗音乐真实导入 · 共 ' + tracks.length + ' 首',
            cover: DEFAULT_TRACKS[1].cover,
            tracks: tracks
          });
        case 5:
          _context67.p = 5;
          _t44 = _context67.v;
          return _context67.a(2, null);
      }
    }, _callee67, null, [[1, 5]]);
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
  document.getElementById('globalDrawerBackdrop').classList.remove('open');
  document.getElementById('queueDrawer').classList.remove('open');
  document.getElementById('pluginInstallDrawer').classList.remove('open');
  document.getElementById('accountLoginDrawer').classList.remove('open');
  document.getElementById('rightSettingsDrawer').classList.remove('open');
  var aboutEl = document.getElementById('aboutUpdateDrawer');
  if (aboutEl) aboutEl.classList.remove('open');
  var impEl = document.getElementById('importPlaylistDrawer');
  if (impEl) impEl.classList.remove('open');
  var moreEl = document.getElementById('moreActionDrawer');
  if (moreEl) moreEl.classList.remove('open');
  var qEl = document.getElementById('qualitySourceDrawer');
  if (qEl) qEl.classList.remove('open');
  var wpEl = document.getElementById('wallpaperStudioDrawer');
  if (wpEl) wpEl.classList.remove('open');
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
  _startLocalApkUpdate = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee68() {
    var res, _t45;
    return _regenerator().w(function (_context68) {
      while (1) switch (_context68.p = _context68.n) {
        case 0:
          nativeBridge.haptic('click');
          if (nativeBridge.isNativeAndroid()) {
            _context68.n = 1;
            break;
          }
          showMiniNotice('请在安卓手机 App 内使用本地安装包更新');
          return _context68.a(2);
        case 1:
          _context68.p = 1;
          _context68.n = 2;
          return nativeBridge.pickAndInstallLocalApk();
        case 2:
          res = _context68.v;
          if (!(!res || res.cancelled)) {
            _context68.n = 3;
            break;
          }
          return _context68.a(2);
        case 3:
          if (res.needPermission) {
            setUpdateStatusUI('需要安装权限', '请在系统设置中允许 JoeFree 安装未知应用，开启后回来再点一次即可本地更新。', 'err');
            showMiniNotice('请先允许 JoeFree 安装应用更新');
          } else if (res.startedInstall) {
            setUpdateStatusUI('已唤起本地安装', '本地 APK 校验通过，请在系统弹窗中点击「更新 / 安装」即可无损覆盖升级。', 'ok');
            showMiniNotice('正在调起系统安装器覆盖更新...');
          }
          _context68.n = 5;
          break;
        case 4:
          _context68.p = 4;
          _t45 = _context68.v;
          showMiniNotice('本地更新失败：' + (_t45 && _t45.message ? _t45.message : '请选择正确的 APK 文件'));
        case 5:
          return _context68.a(2);
      }
    }, _callee68, null, [[1, 4]]);
  }));
  return _startLocalApkUpdate.apply(this, arguments);
}
/* QQ 音乐公开歌单真实解析（支持粘贴 y.qq.com 歌单链接或数字 ID） */
function fetchQqPlaylistById(_x66) {
  return _fetchQqPlaylistById.apply(this, arguments);
}
function _fetchQqPlaylistById() {
  _fetchQqPlaylistById = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee69(disstid) {
    var url, r, cd, tracks;
    return _regenerator().w(function (_context69) {
      while (1) switch (_context69.n) {
        case 0:
          url = 'https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlysong=0&disstid=' + encodeURIComponent(disstid) + '&format=json';
          _context69.n = 1;
          return smartFetchJson(url, 8500, {
            Referer: 'https://y.qq.com/'
          });
        case 1:
          r = _context69.v;
          cd = r.ok && r.data && Array.isArray(r.data.cdlist) ? r.data.cdlist[0] : null;
          if (!(!cd || !Array.isArray(cd.songlist) || !cd.songlist.length)) {
            _context69.n = 2;
            break;
          }
          return _context69.a(2, null);
        case 2:
          tracks = cd.songlist.slice(0, 100).filter(function (s) {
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
          return _context69.a(2, {
            id: 'qq-' + disstid,
            title: String(cd.dissname || 'QQ歌单 #' + disstid).replace(/&#\d+;/g, ''),
            desc: 'QQ音乐真实导入 · 共 ' + tracks.length + ' 首',
            cover: normalizeHttpCover(cd.logo) || (tracks[0] ? tracks[0].cover : DEFAULT_TRACKS[1].cover),
            tracks: tracks
          });
      }
    }, _callee69);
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
  _confirmImportExternalPlaylist = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee70() {
    var input, btn, raw, isQqLink, isKugouLink, idMatch, plId, loaded, urlMatch, acc, cookieStr;
    return _regenerator().w(function (_context70) {
      while (1) switch (_context70.n) {
        case 0:
          input = document.getElementById('importPlaylistInput');
          btn = document.getElementById('importPlaylistSubmitBtn');
          raw = (input ? input.value : '').trim();
          if (raw) {
            _context70.n = 1;
            break;
          }
          showMiniNotice('请先粘贴网易云或 QQ 音乐歌单链接 / 数字 ID');
          return _context70.a(2);
        case 1:
          isQqLink = /qq\.com|gtimg\.cn/i.test(raw);
          isKugouLink = /kugou\.com|酷狗码/i.test(raw);
          idMatch = raw.match(/[?&](?:id|disstid)=(\d+)/) || raw.match(/playlist\/(\d+)/) || raw.match(/(\d{5,12})/);
          if (!(!isKugouLink && !idMatch)) {
            _context70.n = 2;
            break;
          }
          showMiniNotice('未识别到有效歌单链接或酷狗码，请复制网易云 / QQ 歌单链接或酷狗码');
          return _context70.a(2);
        case 2:
          plId = idMatch ? idMatch[1] : '';
          if (btn) btn.textContent = '正在拉取真实歌单曲目...';
          loaded = null;
          if (!isKugouLink) {
            _context70.n = 6;
            break;
          }
          _context70.n = 3;
          return fetchKugouCodePlaylist(raw);
        case 3:
          loaded = _context70.v;
          if (loaded) {
            _context70.n = 5;
            break;
          }
          urlMatch = raw.match(/https?:\/\/[^\s]+/i);
          if (!urlMatch) {
            _context70.n = 5;
            break;
          }
          _context70.n = 4;
          return fetchKugouSharePlaylist(urlMatch[0]);
        case 4:
          loaded = _context70.v;
        case 5:
          _context70.n = 13;
          break;
        case 6:
          if (!isQqLink) {
            _context70.n = 8;
            break;
          }
          _context70.n = 7;
          return fetchQqPlaylistById(plId);
        case 7:
          loaded = _context70.v;
          _context70.n = 13;
          break;
        case 8:
          // 纯数字 ID 依次智能尝试：网易云歌单 -> QQ 音乐歌单 -> 酷狗码歌单
          acc = state.accounts.find(function (a) {
            return a.id === 'netease' && a.connected && a.localToken;
          });
          cookieStr = acc ? acc.localToken.includes('=') ? acc.localToken : 'MUSIC_U=' + acc.localToken : '';
          _context70.n = 9;
          return fetchNeteasePlaylistById(plId, cookieStr, 100);
        case 9:
          loaded = _context70.v;
          if (loaded) {
            _context70.n = 11;
            break;
          }
          _context70.n = 10;
          return fetchQqPlaylistById(plId);
        case 10:
          loaded = _context70.v;
        case 11:
          if (loaded) {
            _context70.n = 13;
            break;
          }
          _context70.n = 12;
          return fetchKugouCodePlaylist(plId);
        case 12:
          loaded = _context70.v;
        case 13:
          if (btn) btn.textContent = '立即解析并永久导入';
          if (!(!loaded || !loaded.tracks || !loaded.tracks.length)) {
            _context70.n = 14;
            break;
          }
          showMiniNotice('拉取失败（请确认该歌单设为公开，或先连接对应账号）');
          return _context70.a(2);
        case 14:
          state.importedPlaylists = (state.importedPlaylists || []).filter(function (p) {
            return String(p.id) !== String(loaded.id);
          });
          state.importedPlaylists.unshift({
            id: loaded.id,
            title: loaded.title,
            desc: loaded.desc,
            badge: isQqLink ? 'QQ音乐导入' : '导入歌单',
            cover: loaded.cover,
            tint: isQqLink ? '#10b981' : '#fa233b',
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
        case 15:
          return _context70.a(2);
      }
    }, _callee70);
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
  _syncLocalVersionLabels = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee71() {
    var info, badge, localTxt;
    return _regenerator().w(function (_context71) {
      while (1) switch (_context71.n) {
        case 0:
          _context71.n = 1;
          return nativeBridge.getAppVersion();
        case 1:
          info = _context71.v;
          badge = document.getElementById('aboutVersionBadge');
          localTxt = document.getElementById('aboutLocalVerText');
          if (badge) badge.textContent = 'V' + info.versionName;
          if (localTxt) localTxt.textContent = '当前版本 V' + info.versionName + ' (Build ' + info.versionCode + ')';
          return _context71.a(2, info);
      }
    }, _callee71);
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
function checkGithubUpdate(_x67) {
  return _checkGithubUpdate.apply(this, arguments);
}
function _checkGithubUpdate() {
  _checkGithubUpdate = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee72(manual) {
    var local, btn, manifest, i, r, remoteCode, remoteName, buildTag, hasNewer;
    return _regenerator().w(function (_context72) {
      while (1) switch (_context72.n) {
        case 0:
          _context72.n = 1;
          return syncLocalVersionLabels();
        case 1:
          local = _context72.v;
          btn = document.getElementById('startAutoUpdateBtn');
          setUpdateStatusUI('正在检查...', '正在从 GitHub Release 拉取最新版本号...', 'info');
          manifest = null;
          i = 0;
        case 2:
          if (!(i < GITHUB_VERSION_MANIFESTS.length)) {
            _context72.n = 5;
            break;
          }
          _context72.n = 3;
          return smartFetchJson(GITHUB_VERSION_MANIFESTS[i] + '?t=' + Date.now(), 7500);
        case 3:
          r = _context72.v;
          if (!(r.ok && r.data && (r.data.versionCode || r.data.versionName))) {
            _context72.n = 4;
            break;
          }
          manifest = r.data;
          return _context72.a(3, 5);
        case 4:
          i++;
          _context72.n = 2;
          break;
        case 5:
          if (manifest) {
            _context72.n = 6;
            break;
          }
          latestRemoteRelease = {
            apkUrl: GITHUB_DEFAULT_APK_URL
          };
          setUpdateStatusUI('检查受限', '无法读取版本清单，但你仍可直接点击「立即下载并更新」拉取 GitHub 最新 JoeFree.apk。', 'err');
          if (btn) btn.textContent = '直接下载最新版';
          return _context72.a(2);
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
          return _context72.a(2);
      }
    }, _callee72);
  }));
  return _checkGithubUpdate.apply(this, arguments);
}
function startAutoDownloadUpdate() {
  return _startAutoDownloadUpdate.apply(this, arguments);
}
function _startAutoDownloadUpdate() {
  _startAutoDownloadUpdate = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee73() {
    var apkUrl, btn, progWrap, progFill, progStage, progPct, res, _t46;
    return _regenerator().w(function (_context73) {
      while (1) switch (_context73.p = _context73.n) {
        case 0:
          if (!autoUpdateDownloading) {
            _context73.n = 1;
            break;
          }
          return _context73.a(2);
        case 1:
          apkUrl = latestRemoteRelease && latestRemoteRelease.apkUrl || GITHUB_DEFAULT_APK_URL;
          if (nativeBridge.isNativeAndroid()) {
            _context73.n = 2;
            break;
          }
          showMiniNotice('正在浏览器打开 GitHub Releases 最新安装包...');
          try {
            window.open('https://github.com/lanhuanjin/Joe/releases/latest', '_blank');
          } catch (_) {}
          return _context73.a(2);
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
          _context73.p = 3;
          _context73.n = 4;
          return nativeBridge.downloadAndInstallApk(apkUrl);
        case 4:
          res = _context73.v;
          if (res && res.needPermission) {
            setUpdateStatusUI('需要安装权限', '请在系统设置中开启「允许 JoeFree 安装未知应用」，开启后返回再点一次即可自动更新。', 'err');
            showMiniNotice('请先允许 JoeFree 安装应用更新');
          } else if (res && res.startedInstall) {
            setUpdateStatusUI('已唤起安装', '安装包已就绪，请在系统弹窗中点击「更新 / 安装」即可无缝升级。', 'ok');
            showMiniNotice('已下载完成，正在调起安装...');
          }
          _context73.n = 6;
          break;
        case 5:
          _context73.p = 5;
          _t46 = _context73.v;
          setUpdateStatusUI('下载失败', '下载受阻（' + (_t46 && _t46.message ? _t46.message : '网络波动') + '），可稍后重试。', 'err');
          showMiniNotice('自动下载失败，请稍后重试');
        case 6:
          _context73.p = 6;
          autoUpdateDownloading = false;
          if (btn) btn.textContent = '立即下载并更新';
          return _context73.f(6);
        case 7:
          return _context73.a(2);
      }
    }, _callee73, null, [[3, 5, 6, 7]]);
  }));
  return _startAutoDownloadUpdate.apply(this, arguments);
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
  refreshNativeOverlayStatus();
  openBackdrop();
  document.getElementById('rightSettingsDrawer').classList.add('open');
}
['queueDrawer', 'pluginInstallDrawer', 'accountLoginDrawer', 'aboutUpdateDrawer', 'importPlaylistDrawer', 'moreActionDrawer', 'qualitySourceDrawer'].forEach(function (id) {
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
  var ts = document.getElementById('settingsThemeSummary');
  if (ts) ts.textContent = targetTheme === 'light' ? '浅色' : '深色';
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
function selectSurfaceStyle(style, silent) {
  var target = style === 'glass' ? 'glass' : 'solid';
  state.surfaceStyle = target;
  var appRoot = document.getElementById('appRoot');
  if (appRoot) appRoot.setAttribute('data-surface', target);
  var hint = document.getElementById('surfaceStyleHint');
  if (hint) hint.textContent = target === 'glass' ? 'Apple 液态通透' : '沉稳清晰';
  var vs = document.getElementById('settingsVisualSummary');
  if (vs) vs.textContent = (state.fpsMode === 'max' ? '最高' : state.fpsMode + 'fps') + ' · ' + (target === 'glass' ? '玻璃' : '实体');
  try {
    localStorage.setItem('joefree_surface_v1', target);
  } catch (_) {}
  if (!silent) nativeBridge.haptic('tick');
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
  var vs = document.getElementById('settingsVisualSummary');
  if (vs) vs.textContent = (state.fpsMode === 'max' ? '最高' : state.fpsMode + 'fps') + ' · ' + (state.surfaceStyle === 'glass' ? '玻璃' : '实体');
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
  _confirmInstallPluginFromUrl = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee76() {
    var input, url, addedCount, activeCount, fetchRawText, _fetchRawText, installSingleJsPlugin, _installSingleJsPlugin, txt, json, list, _loop, i, cleanSeg, finalName, _t49;
    return _regenerator().w(function (_context77) {
      while (1) switch (_context77.p = _context77.n) {
        case 0:
          _installSingleJsPlugin = function _installSingleJsPlugi2() {
            _installSingleJsPlugin = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee75(pName, pUrl, pVersion) {
              var code, meta, compiled;
              return _regenerator().w(function (_context76) {
                while (1) switch (_context76.n) {
                  case 0:
                    _context76.n = 1;
                    return fetchRawText(pUrl);
                  case 1:
                    code = _context76.v;
                    meta = {
                      id: 'net-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
                      name: pName,
                      desc: code ? 'MusicFree 动态插件 · 已编译生效' : '远程插件配置（当前网络未能拉取脚本）',
                      version: pVersion || 'v1.0',
                      enabled: true,
                      isCustomPlugin: true,
                      url: pUrl
                    };
                    if (code) {
                      compiled = compileMusicFreePlugin(meta, code);
                      if (compiled) {
                        meta.desc = 'MusicFree 实时插件 · 已挂载搜索与取流';
                        activeCount++;
                      } else {
                        meta.desc = '已下载脚本（该插件需要 Node 专有依赖，将由内置全曲库兜底）';
                      }
                    }
                    state.plugins.unshift(meta);
                    addedCount++;
                  case 2:
                    return _context76.a(2);
                }
              }, _callee75);
            }));
            return _installSingleJsPlugin.apply(this, arguments);
          };
          installSingleJsPlugin = function _installSingleJsPlugi(_x76, _x77, _x78) {
            return _installSingleJsPlugin.apply(this, arguments);
          };
          _fetchRawText = function _fetchRawText3() {
            _fetchRawText = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee74(targetUrl) {
              var r, _r2, _t47, _t48;
              return _regenerator().w(function (_context75) {
                while (1) switch (_context75.p = _context75.n) {
                  case 0:
                    if (!nativeBridge.isNativeAndroid()) {
                      _context75.n = 2;
                      break;
                    }
                    _context75.n = 1;
                    return nativeBridge.httpGet(targetUrl, 9000);
                  case 1:
                    r = _context75.v;
                    return _context75.a(2, r && r.ok ? r.body : '');
                  case 2:
                    _context75.p = 2;
                    _context75.n = 3;
                    return fetchWithTimeout(targetUrl, 6500);
                  case 3:
                    _r2 = _context75.v;
                    if (!_r2.ok) {
                      _context75.n = 5;
                      break;
                    }
                    _context75.n = 4;
                    return _r2.text();
                  case 4:
                    _t47 = _context75.v;
                    _context75.n = 6;
                    break;
                  case 5:
                    _t47 = '';
                  case 6:
                    return _context75.a(2, _t47);
                  case 7:
                    _context75.p = 7;
                    _t48 = _context75.v;
                    return _context75.a(2, '');
                }
              }, _callee74, null, [[2, 7]]);
            }));
            return _fetchRawText.apply(this, arguments);
          };
          fetchRawText = function _fetchRawText2(_x75) {
            return _fetchRawText.apply(this, arguments);
          };
          input = document.getElementById('pluginUrlInput');
          url = (input ? input.value : '').trim();
          if (!(!url || !/^https?:\/\//i.test(url))) {
            _context77.n = 1;
            break;
          }
          showMiniNotice('请输入有效的 http/https 插件或订阅源链接');
          return _context77.a(2);
        case 1:
          showMiniNotice('正在拉取并编译 MusicFree 音源插件...');
          addedCount = 0;
          activeCount = 0;
          if (!url.toLowerCase().includes('.json')) {
            _context77.n = 10;
            break;
          }
          _context77.n = 2;
          return fetchRawText(url);
        case 2:
          txt = _context77.v;
          if (!txt) {
            _context77.n = 9;
            break;
          }
          _context77.p = 3;
          json = JSON.parse(txt);
          list = Array.isArray(json.plugins) ? json.plugins : Array.isArray(json) ? json : [];
          _loop = /*#__PURE__*/_regenerator().m(function _loop() {
            var item, pName;
            return _regenerator().w(function (_context74) {
              while (1) switch (_context74.n) {
                case 0:
                  item = list[i];
                  if (!(!item || !item.url)) {
                    _context74.n = 1;
                    break;
                  }
                  return _context74.a(2, 1);
                case 1:
                  pName = item.name || '远程音源 #' + (i + 1);
                  if (state.plugins.some(function (p) {
                    return p.name === pName;
                  })) {
                    _context74.n = 2;
                    break;
                  }
                  _context74.n = 2;
                  return installSingleJsPlugin(pName, item.url, item.version);
                case 2:
                  return _context74.a(2);
              }
            }, _loop);
          });
          i = 0;
        case 4:
          if (!(i < Math.min(5, list.length))) {
            _context77.n = 7;
            break;
          }
          return _context77.d(_regeneratorValues(_loop()), 5);
        case 5:
          if (!_context77.v) {
            _context77.n = 6;
            break;
          }
          return _context77.a(3, 6);
        case 6:
          i++;
          _context77.n = 4;
          break;
        case 7:
          _context77.n = 9;
          break;
        case 8:
          _context77.p = 8;
          _t49 = _context77.v;
        case 9:
          _context77.n = 11;
          break;
        case 10:
          cleanSeg = url.split('/').pop().replace(/\.(js|json)$/i, '') || '自定义插件';
          finalName = samplePluginAlias || '插件 · ' + cleanSeg;
          _context77.n = 11;
          return installSingleJsPlugin(finalName, url, 'v1.0');
        case 11:
          samplePluginAlias = '';
          if (input) input.value = '';
          closeAllDrawers();
          renderAllLists();
          if (activeCount > 0) {
            showMiniNotice('成功安装并激活 ' + activeCount + ' 个可执行音源插件');
          } else if (addedCount > 0) {
            showMiniNotice('已添加 ' + addedCount + ' 个源（内置 6 大全曲库已同时生效）');
          } else {
            showMiniNotice('未能从该链接读取到有效插件清单，请检查链接是否可访问');
          }
        case 12:
          return _context77.a(2);
      }
    }, _callee76, null, [[3, 8]]);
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
    selectSurfaceStyle(state.surfaceStyle, true);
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
    refreshNativeOverlayStatus();
  } catch (_) {}
  try {
    if (state.nativeOverlayEnabled && nativeBridge.isNativeAndroid()) {
      nativeBridge.checkOverlayPermission().then(function (granted) {
        if (granted) nativeBridge.setFloatingIslandEnabled(true);
      });
    }
  } catch (_) {}
  try {
    nativeBridge.bindNativeMediaEvents();
  } catch (_) {}
  try {
    nativeBridge.bindPlaybackTick(function (evt) {
      if (!state.nativeExoActive) return;
      var track = state.queue[state.currentIndex];
      if (evt.durationMs && evt.durationMs > 1000) {
        var durSec = evt.durationMs / 1000;
        state.duration = durSec;
        if (track && durSec > 40) {
          track.duration = Math.round(durSec);
          track.originDuration = track.duration;
          track.isPreview = false;
        }
        var totEl = document.getElementById('seekTotalTime');
        if (totEl) totEl.textContent = formatTime(durSec);
      }
      if (!state.isScrubbing && typeof evt.positionMs === 'number' && evt.positionMs >= 0) {
        state.currentTime = evt.positionMs / 1000;
      }
      if (typeof evt.isPlaying === 'boolean' && evt.isPlaying !== state.isPlaying && !evt.ended) {
        state.isPlaying = evt.isPlaying;
        animatePlayPauseMorph(state.isPlaying);
        renderAllLists();
      }
      if (evt.ended) {
        spotifyRecordSignal(track, +3);
        playNextTrack(false);
        return;
      }
      if (evt.error && track && !track.isLocal && state.isPlaying) {
        // 原生 ExoPlayer 播流报错，自动切备用完整音源重试一次
        if (audioErrorRetryingId !== track.id) {
          audioErrorRetryingId = track.id;
          if (track.provider) {
            track._failedProviders = track._failedProviders || {};
            track._failedProviders[track.provider] = true;
          }
          track.audioUrl = '';
          hydrateTrackAudioIfNeeded(track, true).then(function (retryUrl) {
            audioErrorRetryingId = '';
            if (retryUrl && state.queue[state.currentIndex] === track && state.isPlaying) {
              syncTrackMetaToUI();
              nativeBridge.playNativeTrack(track, retryUrl, 0, state.actualGain);
            }
          }).catch(function () {
            audioErrorRetryingId = '';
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
  } catch (_) {}
  try {
    syncTrackMetaToUI();
  } catch (_) {}
  requestAnimationFrame(masterRenderLoop);

  // 切后台或关闭前静默落盘当前播放歌曲与进度，保证下次重进胶囊停在最后一首
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      persistUserVault();
    }
  });
  window.addEventListener('pagehide', function () {
    persistUserVault();
  });

  // 冷启动从 Android 原生 SharedPreferences 双端容灾恢复红心收藏/歌单/账号（覆盖更新永不丢！）
  if (nativeBridge.isNativeAndroid()) {
    nativeBridge.loadUserDataBackup('vault_v2').then(function (raw) {
      if (raw && applyVaultSnapshot(raw)) {
        renderAllLists();
        renderSearchHistory();
        syncTrackMetaToUI();
      }
      state.accounts.forEach(function (acc) {
        if (acc.connected && acc.localToken) syncRealPlatformPlaylists(acc);
      });
    }).catch(function () {});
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