'use strict';

/**
 * @module codecount
 * @description Count lines of code, comments, and blanks by language.
 * @author idirdev
 */

const fs = require('fs');
const path = require('path');

/**
 * Language definitions map.
 * Keys are file extensions. Each entry has name, lineComment, optional blockStart/blockEnd.
 * @type {Object.<string, {name:string, lineComment?:string, blockStart?:string, blockEnd?:string}>}
 */
const LANGUAGES = {
  js:   { name: 'JavaScript',  lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  mjs:  { name: 'JavaScript',  lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  cjs:  { name: 'JavaScript',  lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  ts:   { name: 'TypeScript',  lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  tsx:  { name: 'TypeScript',  lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  jsx:  { name: 'JavaScript',  lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  py:   { name: 'Python',      lineComment: '#',  blockStart: '"""', blockEnd: '"""' },
  rb:   { name: 'Ruby',        lineComment: '#',  blockStart: '=begin', blockEnd: '=end' },
  java: { name: 'Java',        lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  go:   { name: 'Go',          lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  c:    { name: 'C',           lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  cpp:  { name: 'C++',         lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  cs:   { name: 'C#',          lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  rs:   { name: 'Rust',        lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  php:  { name: 'PHP',         lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  swift:{ name: 'Swift',       lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  kt:   { name: 'Kotlin',      lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  sh:   { name: 'Shell',       lineComment: '#' },
  bash: { name: 'Shell',       lineComment: '#' },
  css:  { name: 'CSS',         blockStart: '/*', blockEnd: '*/' },
  scss: { name: 'SCSS',        lineComment: '//', blockStart: '/*', blockEnd: '*/' },
  html: { name: 'HTML',        blockStart: '<!--', blockEnd: '-->' },
  xml:  { name: 'XML',         blockStart: '<!--', blockEnd: '-->' },
  json: { name: 'JSON' },
  yaml: { name: 'YAML',        lineComment: '#' },
  yml:  { name: 'YAML',        lineComment: '#' },
  md:   { name: 'Markdown' },
  sql:  { name: 'SQL',         lineComment: '--', blockStart: '/*', blockEnd: '*/' },
};

/**
 * Detect language config for a file path by extension.
 * @param {string} filePath
 * @returns {{name:string, lineComment?:string, blockStart?:string, blockEnd?:string}|null}
 */
function detectLanguage(filePath) {
  const ext = path.extname(filePath).replace('.', '').toLowerCase();
  return LANGUAGES[ext] || null;
}

/**
 * Count code, comment, and blank lines in a single file.
 * @param {string} filePath - Absolute file path.
 * @returns {{code:number, comment:number, blank:number, total:number, language:string, file:string}}
 */
function countFile(filePath) {
  const lang = detectLanguage(filePath);
  const langName = lang ? lang.name : 'Unknown';

  let src;
  try {
    src = fs.readFileSync(filePath, 'utf8');
  } catch (_) {
    return { file: filePath, language: langName, code: 0, comment: 0, blank: 0, total: 0 };
  }

  const lines = src.split('\n');
  let code = 0;
  let comment = 0;
  let blank = 0;
  let inBlock = false;

  const lineComment = lang && lang.lineComment;
  const blockStart  = lang && lang.blockStart;
  const blockEnd    = lang && lang.blockEnd;

  for (let raw of lines) {
    const trimmed = raw.trim();

    if (trimmed === '') {
      blank++;
      continue;
    }

    if (inBlock) {
      comment++;
      if (blockEnd && trimmed.includes(blockEnd)) {
        inBlock = false;
      }
      continue;
    }

    if (blockStart && trimmed.startsWith(blockStart)) {
      comment++;
      if (blockEnd && trimmed.includes(blockEnd) && trimmed.indexOf(blockEnd) > trimmed.indexOf(blockStart)) {
        // single-line block comment
      } else if (blockEnd && !trimmed.slice(blockStart.length).includes(blockEnd)) {
        inBlock = true;
      }
      continue;
    }

    if (lineComment && trimmed.startsWith(lineComment)) {
      comment++;
      continue;
    }

    code++;
  }

  const total = code + comment + blank;
  return { file: filePath, language: langName, code, comment, blank, total };
}

/**
 * Recursively count lines in all files in a directory.
 * @param {string} dir - Root directory.
 * @param {object} [opts={}] - Options.
 * @param {string[]} [opts.ignore=['node_modules','dist','.git']] - Names to ignore.
 * @returns {Array<{file:string, language:string, code:number, comment:number, blank:number, total:number}>}
 */
function countDir(dir, opts = {}) {
  const ignore = opts.ignore || ['node_modules', 'dist', '.git'];
  const results = [];

  function walk(current) {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch (_) {
      return;
    }
    for (const entry of entries) {
      if (ignore.includes(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const lang = detectLanguage(full);
        if (lang) {
          results.push(countFile(full));
        }
      }
    }
  }

  walk(path.resolve(dir));
  return results;
}

/**
 * Group file-level results by language and sum counts.
 * @param {Array<{language:string, code:number, comment:number, blank:number, total:number}>} results
 * @returns {Array<{language:string, files:number, code:number, comment:number, blank:number, total:number}>}
 */
function groupByLanguage(results) {
  const map = new Map();
  for (const r of results) {
    if (!map.has(r.language)) {
      map.set(r.language, { language: r.language, files: 0, code: 0, comment: 0, blank: 0, total: 0 });
    }
    const g = map.get(r.language);
    g.files++;
    g.code    += r.code;
    g.comment += r.comment;
    g.blank   += r.blank;
    g.total   += r.total;
  }
  return Array.from(map.values());
}

/**
 * Format grouped stats as a human-readable table.
 * @param {Array<object>} stats - Output of groupByLanguage.
 * @param {object} [opts={}]
 * @param {string} [opts.sort='lines'] - Sort by: lines, files, language.
 * @param {number} [opts.top=0] - Limit to top N languages (0 = all).
 * @returns {string}
 */
function formatTable(stats, opts = {}) {
  if (stats.length === 0) return 'No files found.\n';

  const sort = opts.sort || 'lines';
  let sorted = [...stats];
  if (sort === 'files') sorted.sort((a, b) => b.files - a.files);
  else if (sort === 'language') sorted.sort((a, b) => a.language.localeCompare(b.language));
  else sorted.sort((a, b) => b.code - a.code);

  if (opts.top && opts.top > 0) sorted = sorted.slice(0, opts.top);

  const header = ['Language', 'Files', 'Code', 'Comment', 'Blank', 'Total'];
  const rows = sorted.map(s => [
    s.language,
    String(s.files),
    String(s.code),
    String(s.comment),
    String(s.blank),
    String(s.total),
  ]);

  const cols = header.map((h, i) => Math.max(h.length, ...rows.map(r => r[i].length)));
  const fmt = row => row.map((cell, i) => cell.padEnd(cols[i])).join('  ');
  const sep = cols.map(c => '-'.repeat(c)).join('  ');

  return [fmt(header), sep, ...rows.map(fmt)].join('\n') + '\n';
}

/**
 * Format grouped stats as JSON.
 * @param {Array<object>} stats
 * @returns {string}
 */
function formatJson(stats) {
  return JSON.stringify(stats, null, 2);
}

/**
 * Return a summary string of the code count.
 * @param {Array<object>} stats - Output of groupByLanguage.
 * @returns {string}
 */
function summary(stats) {
  const totals = stats.reduce((acc, s) => {
    acc.files   += s.files;
    acc.code    += s.code;
    acc.comment += s.comment;
    acc.blank   += s.blank;
    acc.total   += s.total;
    return acc;
  }, { files: 0, code: 0, comment: 0, blank: 0, total: 0 });
  return `Total: ${totals.files} files, ${totals.code} code lines, ${totals.comment} comment lines, ${totals.blank} blank lines (${totals.total} total).`;
}

module.exports = { LANGUAGES, detectLanguage, countFile, countDir, groupByLanguage, formatTable, formatJson, summary };
