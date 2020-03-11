#!/usr/bin/env node
'use strict';

/**
 * @file bin/cli.js
 * @description CLI for codecount — count lines of code by language.
 * @author idirdev
 */

const path = require('path');
const { countDir, groupByLanguage, formatTable, formatJson, summary } = require('../src/index.js');

const args = process.argv.slice(2);

function parseArgs(argv) {
  const opts = {
    dir: '.',
    ignore: ['node_modules', 'dist', '.git'],
    sort: 'lines',
    json: false,
    top: 0,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ignore' && argv[i + 1]) {
      opts.ignore = argv[++i].split(',').map(s => s.trim());
    } else if (a === '--sort' && argv[i + 1]) {
      opts.sort = argv[++i];
    } else if (a === '--json') {
      opts.json = true;
    } else if (a === '--top' && argv[i + 1]) {
      opts.top = parseInt(argv[++i], 10) || 0;
    } else if (a === '--help' || a === '-h') {
      console.log([
        'Usage: codecount [dir] [options]',
        '',
        'Options:',
        '  --ignore node_modules,dist   Patterns to ignore (default: node_modules,dist)',
        '  --sort lines|files|language  Sort order (default: lines)',
        '  --top 10                     Show only top N languages',
        '  --json                       Output as JSON',
        '  -h, --help                   Show help',
      ].join('\n'));
      process.exit(0);
    } else if (!a.startsWith('--')) {
      opts.dir = a;
    }
  }

  return opts;
}

const opts = parseArgs(args);
const absDir = path.resolve(opts.dir);

let results;
try {
  results = countDir(absDir, { ignore: opts.ignore });
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
}

const stats = groupByLanguage(results);

if (opts.json) {
  console.log(formatJson(stats));
} else {
  console.log(formatTable(stats, { sort: opts.sort, top: opts.top }));
  console.log(summary(stats));
}
