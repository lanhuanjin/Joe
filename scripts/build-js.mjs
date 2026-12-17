import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import babel from '@babel/core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const polyfills = fs.readFileSync(path.join(root, 'src/polyfills.js'), 'utf8');
const source = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');

// 将全部现代语法（async/await、箭头函数、const/let、展开运算符、模板字符串等）
// 降级为 ES5，确保任意老旧 Android WebView 都能执行，不会出现“初始化未完成、全部点不动”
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
        targets: { chrome: '44', android: '5' },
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
