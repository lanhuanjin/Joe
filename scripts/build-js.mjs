import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import babel from '@babel/core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const polyfills = fs.readFileSync(path.join(root, 'src/polyfills.js'), 'utf8');
const source = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');

// 适配 Android 10+（Chrome 74+）的稳定转译，避免老旧 WebView 语法报错
const result = babel.transformSync(source, {
  babelrc: false,
  configFile: false,
  sourceType: 'script',
  compact: false,
  comments: true,
  presets: [
    [
      '@babel/preset-env',
      {
        targets: { chrome: '74', android: '10' },
        modules: false,
        loose: true,
        exclude: ['transform-typeof-symbol']
      }
    ]
  ]
});

if (!result || !result.code) {
  console.error('Babel transpile failed: empty output');
  process.exit(1);
}

const output = polyfills + '\n\n' + result.code;
fs.writeFileSync(path.join(root, 'www/app.js'), output, 'utf8');
console.log('Transpiled src/app.js -> www/app.js (ES5,', output.length, 'bytes).');
