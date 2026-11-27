// DiffSpeed — a faster drop-in for makefun-diff 1.0.0 (own implementation).
// Strategy: intern lines to integer ids (exact string equality via Map),
// trim the common prefix/suffix, then Myers's greedy search with the
// reference's exact tie-break (deletion wins ties, no edge pruning),
// over a single in-place V array (descending diagonals) with per-cell
// snapshots for the backtrack; then format the patch exactly as the
// reference does.

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  // One fresh intern table per case: each case is answered alone, nothing
  // cached from one case to the next.
  const table = new Map();
  const a = internLines(input.old, table);
  const b = internLines(input.new, table);
  const n = a.ids.length;
  const m = b.ids.length;
  // Common prefix, then common suffix of what is left.
  let prefix = 0;
  while (prefix < n && prefix < m && a.ids[prefix] === b.ids[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && a.ids[n - 1 - suffix] === b.ids[m - 1 - suffix]) suffix++;
  const runs = [];
  if (prefix > 0) runs.push([0, prefix]); // [kind, count] kind 0=keep 1=del 2=ins
  const mid = myersRuns(a.ids, b.ids, prefix, n - suffix, prefix, m - suffix);
  for (const r of mid) runs.push(r);
  if (suffix > 0) runs.push([0, suffix]);
  return formatPatch(a, b, runs, n, m);
}

// Split text into lines (after every \n; a last line with no \n is a line
// too; the empty text has no lines) and intern each distinct line to an id
// shared between the two texts. Returns { ids, starts, ends, text } where
// starts/ends are the offsets of each line in the text.
function internLines(text, table) {
  const starts = [];
  const ends = [];
  let s = 0;
  while (true) {
    const nl = text.indexOf('\n', s);
    if (nl === -1) {
      if (s < text.length) { starts.push(s); ends.push(text.length); }
      break;
    }
    starts.push(s);
    ends.push(nl + 1);
    s = nl + 1;
    if (s === text.length) break; // trailing \n: no extra empty line
  }
  const count = starts.length;
  const ids = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const line = text.slice(starts[i], ends[i]);
    let id = table.get(line);
    if (id === undefined) { id = table.size; table.set(line, id); }
    ids[i] = id;
  }
  return { ids, starts: Int32Array.from(starts), ends: Int32Array.from(ends), text };
}

// Myers's greedy search on ids[ax0..ax1) into ids[bx0..bx1), the reference's
// rule: for d=0,1,2,... and k=-d..d step 2, x = max(V[k-1]+1, V[k+1]),
// deletion wins ties; a move past either end is no candidate; no edge
// pruning; the snake follows every run of equal lines as far as it goes.
// Returns the middle runs as [kind,count] (kind 0=keep 1=del 2=ins).
function myersRuns(aIds, bIds, ax0, ax1, bx0, bx1) {
  const aM = aIds.subarray(ax0, ax1);
  const bM = bIds.subarray(bx0, bx1);
  const N = aM.length;
  const M = bM.length;
  if (N === 0 && M === 0) return [];
  // One V array, diagonals indexed by k+OFF; descending k keeps both parents
  // at the previous level (a diagonal's neighbours are never written at its
  // own level, they have the other parity). Snapshots: level d at offset d*d.
  const OFF = N + M + 2;
  const V = new Int32Array(2 * OFF + 1).fill(-1);
  let cap = 4096;
  let snap = new Int32Array(cap * cap);
  // d = 0: initial snake from (0,0).
  let x = 0;
  const xLim0 = N < M ? N : M;
  while (x < xLim0 && aM[x] === bM[x]) x++;
  V[OFF] = x;
  snap[0] = x;
  if (x >= N && x >= M) return x > 0 ? [[0, x]] : [];
  let D = 0, kEnd = 0;
  outer:
  for (let d = 1; ; d++) {
    if ((d + 1) * (d + 1) > snap.length) {
      const ncap = cap * 2;
      const ns = new Int32Array(ncap * ncap);
      ns.set(snap);
      snap = ns; cap = ncap;
    }
    const base = d * d;
    for (let k = d, ki = d + OFF, j = d; k >= -d; k -= 2, ki -= 2, j--) {
      const dn = V[ki - 1];
      const up = V[ki + 1];
      const delX = (dn >= 0 && dn < N) ? dn + 1 : -1;
      const insX = (up >= 0 && up - k - 1 < M) ? up : -1;
      let xv = delX >= insX ? delX : insX;
      if (xv < N && xv - k < M && aM[xv] === bM[xv - k]) {
        do { xv++; } while (xv < N && xv - k < M && aM[xv] === bM[xv - k]);
      }
      V[ki] = xv;
      snap[base + j] = xv;
      if (xv >= N && xv - k >= M) { D = d; kEnd = k; break outer; }
    }
  }
  // Backtrack from (D, kEnd) to runs (reversed), using stored V levels.
  const at = (d, k) => snap[d * d + ((k + d) >> 1)];
  const rev = [];
  let k = kEnd;
  for (let d = D; d >= 1; d--) {
    const xv = at(d, k);
    const dn = (k - 1 >= -(d - 1)) ? at(d - 1, k - 1) : -1;
    const up = (k + 1 <= d - 1) ? at(d - 1, k + 1) : -1;
    const canDel = dn >= 0 && dn < N;
    const canIns = up >= 0 && (up - (k + 1)) < M;
    const delX = canDel ? dn + 1 : -1;
    const insX = canIns ? up : -1;
    const isDel = delX >= insX;
    const xp = isDel ? dn : up;
    const kp = isDel ? k - 1 : k + 1;
    const xPre = isDel ? xp + 1 : xp;
    const snake = xv - xPre;
    if (snake > 0) rev.push([0, snake]);
    rev.push([isDel ? 1 : 2, 1]);
    k = kp;
  }
  const x0 = snap[0];
  if (x0 > 0) rev.push([0, x0]);
  rev.reverse();
  // Coalesce consecutive runs of the same kind.
  const runs = [];
  for (const r of rev) {
    const last = runs[runs.length - 1];
    if (last && last[0] === r[0]) last[1] += r[1];
    else runs.push([r[0], r[1]]);
  }
  return runs;
}

// Format the patch exactly as the reference: header, hunks with 3 lines of
// context, deletions before insertions in each change run, '%' after a line
// that ends its text with no newline.
function formatPatch(a, b, runs, n, m) {
  const changes = [];
  let o = 0, p = 0, deleted = 0, inserted = 0;
  for (const [kind, count] of runs) {
    if (kind === 0) { o += count; p += count; continue; }
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (kind === 1) { c.dels += count; o += count; deleted += count; }
    else { c.ins += count; p += count; inserted += count; }
  }
  const hunks = [];
  for (const c of changes) {
    const h = hunks[hunks.length - 1];
    const prev = h ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 6) h.push(c);
    else hunks.push([c]);
  }
  const out = [`makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  const written = (op, text, s, e) => {
    const line = text.slice(s, e);
    if (line.endsWith('\n')) out.push(op, line);
    else out.push(op, line, '\n%\n');
  };
  for (const h of hunks) {
    const first = h[0];
    const last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - 3);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(3, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const c of h) {
      for (; at < c.o; at++) written('=', a.text, a.starts[at], a.ends[at]);
      for (let i = 0; i < c.dels; i++) written('-', a.text, a.starts[c.o + i], a.ends[c.o + i]);
      for (let i = 0; i < c.ins; i++) written('+', b.text, b.starts[c.p + i], b.ends[c.p + i]);
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) written('=', a.text, a.starts[at], a.ends[at]);
  }
  return out.join('');
}
