import { readdirSync, readFileSync, openSync, writeSync, closeSync } from 'node:fs';

// Fastest nested JSON flattener to dotted CSV.
// One JSON.parse, a path trie so each distinct key path is named and
// column-indexed once (dotted keys and nested paths that spell the same
// column share one index), cells kept as ready-to-write CSV text in
// per-row index/value pairs, then rows rendered sparse (comma-gap slices)
// when most columns are empty and dense (native join) when they are not.

function esc(s) {
  if (s.indexOf(',') < 0 && s.indexOf('"') < 0 && s.indexOf('\n') < 0 && s.indexOf('\r') < 0) return s;
  return '"' + (s.indexOf('"') < 0 ? s : s.replace(/"/g, '""')) + '"';
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const inName = readdirSync(inDir)[0];
const rows = JSON.parse(readFileSync(inDir + '/' + inName, 'utf8'));

const colIdx = Object.create(null);
const cols = [];
const root = { ch: Object.create(null), name: '', idx: -1 };
const rowIdx = new Array(rows.length);
const rowVal = new Array(rows.length);
let idxs = null;
let vals = null;
let totalCells = 0;

function leaf(nd, text) {
  if (nd.idx < 0) {
    let id = colIdx[nd.name];
    if (id === undefined) {
      id = cols.length;
      colIdx[nd.name] = id;
      cols.push(nd.name);
    }
    nd.idx = id;
  }
  idxs.push(nd.idx);
  vals.push(text);
}

function walk(o, node) {
  for (const k in o) {
    let nd = node.ch[k];
    if (nd === undefined) {
      nd = { ch: Object.create(null), name: node.name ? node.name + '.' + k : k, idx: -1 };
      node.ch[k] = nd;
    }
    const v = o[k];
    if (v !== null && typeof v === 'object') {
      if (Array.isArray(v)) leaf(nd, esc(JSON.stringify(v)));
      else walk(v, nd);
    } else if (typeof v === 'string') {
      leaf(nd, esc(v));
    } else {
      leaf(nd, v === null ? '' : '' + v);
    }
  }
}

for (let i = 0; i < rows.length; i++) {
  idxs = [];
  vals = [];
  rowIdx[i] = idxs;
  rowVal[i] = vals;
  walk(rows[i], root);
  totalCells += idxs.length;
}

const sorted = cols.slice().sort();
const C = cols.length;
const pos = new Int32Array(C);
for (let j = 0; j < C; j++) pos[colIdx[sorted[j]]] = j;

const fd = openSync(outDir + '/' + inName.replace(/\.in$/, '.out'), 'w');
let parts = [];
let head = '';
for (let j = 0; j < C; j++) head += (j ? ',' : '') + esc(sorted[j]);
parts.push(head + '\n');

// Sparse render wins when a row fills under a third of the columns
// (practice: ~11 of 912); dense native join wins on log-like rows.
const avg = rows.length ? totalCells / rows.length : 0;
if (avg * 3 < C) {
  const commas = ','.repeat(C + 1);
  for (let i = 0; i < rows.length; i++) {
    const ix = rowIdx[i];
    const vl = rowVal[i];
    const n = ix.length;
    for (let a = 1; a < n; a++) {
      const id = ix[a];
      const s = vl[a];
      const p = pos[id];
      let b = a - 1;
      while (b >= 0 && pos[ix[b]] > p) {
        ix[b + 1] = ix[b];
        vl[b + 1] = vl[b];
        b--;
      }
      ix[b + 1] = id;
      vl[b + 1] = s;
    }
    let line = '';
    let cur = 0;
    for (let a = 0; a < n; a++) {
      const p = pos[ix[a]];
      line += commas.slice(0, a === 0 ? p : p - cur + 1) + vl[a];
      cur = p + 1;
    }
    if (cur < C) line += commas.slice(0, cur === 0 ? C - 1 : C - cur);
    parts.push(line + '\n');
    if (parts.length >= 512) {
      writeSync(fd, parts.join(''));
      parts = [];
    }
  }
} else {
  const buf = new Array(C);
  for (let i = 0; i < rows.length; i++) {
    const ix = rowIdx[i];
    const vl = rowVal[i];
    const n = ix.length;
    for (let a = 0; a < n; a++) buf[pos[ix[a]]] = vl[a];
    parts.push(buf.join(',') + '\n');
    for (let a = 0; a < n; a++) buf[pos[ix[a]]] = undefined;
    if (parts.length >= 512) {
      writeSync(fd, parts.join(''));
      parts = [];
    }
  }
}
if (parts.length) writeSync(fd, parts.join(''));
closeSync(fd);
