'use strict';

/**
 * @file tests/index.test.js
 * @description Tests for codecount package.
 * @author idirdev
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { LANGUAGES, detectLanguage, countFile, countDir, groupByLanguage, formatTable, formatJson, summary } = require('../src/index.js');

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'codecount-test-'));
}

function writeFile(dir, name, content) {
  const fp = path.join(dir, name);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, content);
  return fp;
}

test('LANGUAGES has 15+ entries', () => {
  assert.ok(Object.keys(LANGUAGES).length >= 15);
});

test('detectLanguage returns correct language for .js', () => {
  const lang = detectLanguage('/some/file.js');
  assert.ok(lang);
  assert.equal(lang.name, 'JavaScript');
});

test('detectLanguage returns correct language for .py', () => {
  const lang = detectLanguage('/some/file.py');
  assert.ok(lang);
  assert.equal(lang.name, 'Python');
});

test('detectLanguage returns null for unknown extension', () => {
  const lang = detectLanguage('/some/file.xyz123');
  assert.equal(lang, null);
});

test('countFile counts blank lines correctly', () => {
  const dir = makeTmpDir();
  const fp = writeFile(dir, 'a.js', 'const x = 1;\n\n\nconst y = 2;\n');
  const result = countFile(fp);
  assert.equal(result.blank, 3); // trailing newline adds one extra blank
  assert.equal(result.code, 2);
  assert.equal(result.comment, 0);
});

test('countFile counts line comments correctly', () => {
  const dir = makeTmpDir();
  const fp = writeFile(dir, 'b.js', '// this is a comment\nconst x = 1;\n// another\n');
  const result = countFile(fp);
  assert.equal(result.comment, 2);
  assert.equal(result.code, 1);
});

test('countFile counts block comments correctly', () => {
  const dir = makeTmpDir();
  const src = '/* start\n * middle\n */\nconst x = 1;\n';
  const fp = writeFile(dir, 'c.js', src);
  const result = countFile(fp);
  assert.equal(result.comment, 3);
  assert.equal(result.code, 1);
});

test('countFile handles Python # comments', () => {
  const dir = makeTmpDir();
  const fp = writeFile(dir, 'd.py', '# comment\nx = 1\n\ny = 2\n');
  const result = countFile(fp);
  assert.equal(result.comment, 1);
  assert.equal(result.code, 2);
  assert.equal(result.blank, 2); // blank line + trailing newline
});

test('countDir walks directory recursively', () => {
  const dir = makeTmpDir();
  writeFile(dir, 'src/a.js', 'const x = 1;\n');
  writeFile(dir, 'src/b.js', 'const y = 2;\n');
  writeFile(dir, 'node_modules/c.js', 'const z = 3;\n');
  const results = countDir(dir, { ignore: ['node_modules'] });
  assert.equal(results.length, 2);
});

test('groupByLanguage aggregates counts correctly', () => {
  const results = [
    { file: 'a.js', language: 'JavaScript', code: 10, comment: 2, blank: 3, total: 15 },
    { file: 'b.js', language: 'JavaScript', code: 5,  comment: 1, blank: 1, total: 7 },
    { file: 'c.py', language: 'Python',     code: 8,  comment: 0, blank: 2, total: 10 },
  ];
  const stats = groupByLanguage(results);
  const js = stats.find(s => s.language === 'JavaScript');
  assert.ok(js);
  assert.equal(js.files, 2);
  assert.equal(js.code, 15);
  assert.equal(js.total, 22);
});

test('formatTable produces output with headers', () => {
  const stats = [{ language: 'JavaScript', files: 3, code: 100, comment: 10, blank: 5, total: 115 }];
  const out = formatTable(stats);
  assert.ok(out.includes('Language'));
  assert.ok(out.includes('JavaScript'));
  assert.ok(out.includes('100'));
});

test('formatTable returns no-files message on empty input', () => {
  const out = formatTable([]);
  assert.ok(out.includes('No files'));
});

test('formatJson returns valid JSON array', () => {
  const stats = [{ language: 'Go', files: 1, code: 50, comment: 5, blank: 2, total: 57 }];
  const parsed = JSON.parse(formatJson(stats));
  assert.equal(parsed[0].language, 'Go');
});

test('summary returns totals string', () => {
  const stats = [
    { language: 'JavaScript', files: 2, code: 50, comment: 5, blank: 3, total: 58 },
    { language: 'Python',     files: 1, code: 30, comment: 2, blank: 1, total: 33 },
  ];
  const s = summary(stats);
  assert.ok(s.includes('3'));  // total files
  assert.ok(s.includes('80')); // total code
});
