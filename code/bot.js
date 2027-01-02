// calls taken out of the record (30 Dec review): match-winner backs are no longer bets, and a session NO that today's rules would not make
// (set batters: the line needed less than 1.5/ov above their rate; or 2 overs or less left with the line under 6 runs above the current rate) is not counted
// ---- one name per team, and only national sides in international data (31 Dec) ----
const INTL = ['T20I Men', 'T20I Women', 'ODI Men', 'ODI Women'], NAT = new Set(['Uzbekistan']);
const bareTeam = t => String(t || '').replace(/ (Women|W)$/i, '').trim();
for (const k of INTL) if (T.P && T.P[k] && T.P[k].X) for (const r of T.P[k].X.r) if (r[0] < 9800) { NAT.add(bareTeam(T.P[k].X.t[r[1]])); NAT.add(bareTeam(T.P[k].X.t[r[2]])); }
for (const k of INTL) if (T.B && T.B[k]) for (const r of T.B[k].r) if (r[0] < 9800) { NAT.add(bareTeam(T.B[k].t[r[2]])); NAT.add(bareTeam(T.B[k].t[r[3]])); }
const RENAMED = { 'Central Districts': 'Central Stags', 'Central': 'Central Stags', 'Central Women': 'Central Stags', 'Northern Districts': 'Northern Brave', 'Kerala': 'Keralam' };   // same side, new name on CREX
const canonTeam = (list, t) => { t = RENAMED[t] || t; const b = RENAMED[bareTeam(t)] || bareTeam(t); return b !== t && list.includes(b) ? b : t; };   // "India Women" is stored as "India" inside a women's competition
const okTeams = (pk, a, b) => !INTL.includes(pk) || (NAT.has(bareTeam(a)) && NAT.has(bareTeam(b)));
const cleanRows = (pk, list, rows) => rows.filter(r => okTeams(pk, r.team, r.opp)).map(r => Object.assign({}, r, { team: canonTeam(list, r.team), opp: canonTeam(list, r.opp) }));
for (const pk of Object.keys(T.P || {})) for (const [X, a, b] of [[T.P[pk].X, 1, 2], [T.B && T.B[pk], 2, 3]]) { if (!X || !X.r || !X.t) continue;
  X.t = X.t.map(t => RENAMED[t] || t); const to = X.t.map(t => X.t.indexOf(canonTeam(X.t, t))); const seen = new Set();
  X.r = X.r.filter(r => { if (!okTeams(pk, X.t[r[a]], X.t[r[b]])) return false; r[a] = to[r[a]]; r[b] = to[r[b]]; const q = r[0] + '|' + r[1] + '|' + r[2] + '|' + (a === 1 ? r[4] + '|' + r.slice(6, 12).join() : r[5] + '|' + r[6]); if (seen.has(q)) return false; seen.add(q); return true; }); }
// one name per ground ("Adelaide Oval" = "Adelaide Oval, Adelaide" = "Adelaide – Adelaide Oval"): new matches were cut off from the ground's own history
const VEN_SAME = [[/gabba/, 'brisbane cricket ground'], [/optus stadium/, 'perth stadium'], [/etihad stadium|docklands|marvel stadium/, 'marvel stadium']];
const venKey = v0 => { const v = String(v0 || '').toLowerCase().replace(/[.'’]/g, '').replace(/\s+/g, ' ').trim(); for (const [r, k] of VEN_SAME) if (r.test(v)) return k;
  const g = v.includes(',') ? v.split(',')[0].trim() : /\s[–-]\s/.test(v) ? v.split(/\s[–-]\s/).pop().trim() : v; return /^(national stadium|county ground|cricket stadium|international cricket stadium|national cricket stadium|the oval)$|yadavindra/.test(g) ? v : g; };
for (const pk of Object.keys(T.P || {})) for (const X of [T.P[pk].X, T.B && T.B[pk]]) { if (!X || !X.r || !X.v) continue; const at = X === (T.B || {})[pk] ? 4 : 3, cnt = {}, best = {}; for (const r of X.r) cnt[r[at]] = (cnt[r[at]] || 0) + 1;
  X.v.forEach((v, i) => { const k = venKey(v); if (k && (best[k] == null || (cnt[i] || 0) > (cnt[best[k]] || 0))) best[k] = i; }); const to = X.v.map((v, i) => { const k = venKey(v); return k ? best[k] : i; }); for (const r of X.r) if (to[r[at]] != null) r[at] = to[r[at]]; X.v = X.v.map((v, i) => to[i] === i ? v : ''); }
const canonVen = (list, v) => { const k = venKey(v); return (k && list.find(x => x && venKey(x) === k)) || v || ''; };
// every innings of every player across all leagues of one format, joined by name; built once per page
const POOLS = {};
function playerPool(pk, fmt, women, none) {
  if (T.P[pk]) { fmt = T.P[pk].fmt; women = /women|WBBL/i.test(pk); }   // the competition itself decides format and men / women
  const near = f => f === fmt || (fmt === 'T20' && f === 'Hundred') || (fmt === 'Hundred' && f === 'T20');
  const key = fmt + women + none + pk; if (POOLS[key]) return POOLS[key];
  const by = new Map(), here = [], all = []; let mx = 0;
  if (!none) for (const k of Object.keys(T.B || {})) { if (!T.P[k] || !near(T.P[k].fmt) || /women|WBBL/i.test(k) !== women) continue; const B = T.B[k];
    for (const r of B.r) { const n = B.p[r[1]], o = { d: r[0], r: r[6], o: !!r[7], k }; if (r[0] > mx) mx = r[0]; if (!by.has(n)) by.set(n, new Map()); by.get(n).set(r[0] + '|' + r[6], o); all.push(o); if (k === pk) here.push(o); } }
  const res = { mx, of: (n, p) => [...(by.get(n) || new Map()).values()].filter(x => /^[A-Z]{2,}/.test(n) || x.k === p).sort((a, b) => b.d - a.d),   // one-letter names can be two different men: this league only
    find: nm => { const w = nm.toLowerCase().trim().split(/\s+/), c = [...by.keys()].filter(x => { const y = x.toLowerCase().split(' '); return y[y.length - 1] === w[w.length - 1] && y[0].includes(w[0][0]); }); return c.length === 1 ? c[0] : null; },
    base: (cur, line) => { const go = L => { let y = 0, n = 0; for (const x of L) { if (x.r >= line) { y++; n++; } else if (x.r >= cur && x.o) n++; } return { p: n >= 30 ? y / n : 0.5, n }; }; const b = go(here); return b.n >= 100 ? b : go(all); } };   // a league with few stored innings uses every league of the format
  return POOLS[key] = res;
}
// ---- the user's method, 31 Dec 2026 (ADS v MLS): a few BIG questions side by side instead of dozens of small combinations ----
// tested walk-forward on 10 T20 competitions, last 4 seasons, old totals lifted to today's scoring level: calls that all agree at 65%+ won 71% (NO) / 76% (YES)
const cityV = v => venKey(v);
const _eraC = {};
function eraRows(pk, last) { const L = T.P[pk], X = L.X, i = 6 + L.cps.indexOf(last), k = pk + '|' + last + '|' + X.r.length; if (_eraC[k]) return _eraC[k];
  const F = X.r.filter(r => r[4] === 1 && r[i] != null && r[i] > last * 3).sort((a, b) => a[0] - b[0]), pre = [0]; F.forEach(r => pre.push(pre[pre.length - 1] + r[i])); const mx = F.length ? F[F.length - 1][0] : 0;
  const lo = d => { let a = 0, b = F.length; while (a < b) { const m = (a + b) >> 1; if (F[m][0] < d) a = m + 1; else b = m; } return a; }, mean = (a, b) => { const x = lo(a), y = lo(b + 1); return y - x >= 15 ? (pre[y] - pre[x]) / (y - x) : null; };
  const now = mean(mx - 540, mx); return (_eraC[k] = { X, mx, rows: F.map(r => { const m = mean(r[0] - 400, r[0] + 200); return { d: r[0], a: r[1], b: r[2], c: cityV(X.v[r[3]]), raw: r[i], v: r[i] + (m && now ? (now - m) * 0.85 : 0) }; }) }); }
// PITCH READ (the user's rule, 31 Dec): compare the ground's last 3 years with the years before, both against the league at that time.
// Same pitch -> old scores still count (0.6, lifted to today's scoring); changed pitch (Hyderabad: was slow, now 200+) -> last 3 years decide (old 0.2). Tested on 9 competitions: error 0.2280 (all history) -> 0.2213
const _gt = {};
function groundTrend(pk, last, pageText) { const L = T.P && T.P[pk]; if (!L || !L.X || !L.cps.includes(last)) return null; const E = eraRows(pk, last), vi = findVenue(E.X, pageText || ''); if (vi < 0) return null; const g = cityV(E.X.v[vi]), key = pk + '|' + last + '|' + g; if (_gt[key]) return _gt[key];
  const yrs = [3, 4, 5].find(t => E.rows.filter(x => x.c === g && x.d > E.mx - t * 365.25).length >= 5) || 5, cut = E.mx - yrs * 365.25, avg = q => q.reduce((a, x) => a + x.raw, 0) / q.length, G = E.rows.filter(x => x.c === g), rec = G.filter(x => x.d > cut), old = G.filter(x => x.d <= cut), lr = E.rows.filter(x => x.d > cut), lo = E.rows.filter(x => x.d <= cut); if (!G.length) return null;
  const u = last === 50 ? 1.8 : 1, dN = rec.length ? avg(rec) - avg(lr) : null, dO = old.length ? avg(old) - avg(lo) : null, word = d => d >= 6 * u ? 'batting' : d <= -6 * u ? 'bowling' : 'average';
  const can = rec.length >= 5 && old.length >= 8, se = 30 * u * Math.sqrt(1 / Math.max(1, rec.length) + 1 / Math.max(1, old.length)), changed = can && Math.abs(dN - dO) > Math.max(10 * u, 0.8 * se), wOld = changed ? 0.2 : 0.6;
  const srt = lr.map(x => x.raw).sort((a, b) => a - b), big = srt.length ? Math.round(srt[Math.floor(srt.length * 0.7)] / 10) * 10 : 180, cnt = q => q.filter(x => x.raw >= big).length + '/' + q.length;
  const now = rec.length >= 5 ? word(dN) : dO == null ? null : word(dO), txt = `${E.X.v[vi]}: <b>${changed ? `pitch has changed: ${word(dO)} before, now ${now === word(dO) ? (dN > dO ? 'higher scoring than it was' : 'lower scoring than it was') : now}` : now ? now + ' ground' + (can ? (now === word(dO) ? ', same as before' : ', no clear change from before') : ' (few recent or old matches)') : '?'}</b> · ${big}+ in ${cnt(rec)} in the last ${yrs} years (league ${cnt(lr)}), ${cnt(old)} before · newest: ${G.slice(-10).reverse().map(x => x.raw).join(', ')}`;
  return (_gt[key] = { cut, wOld, changed, now, txt }); }
// THE PITCH RULE FOR EVERY INNINGS TOTAL (user, 31 Dec): how many runs above / below the league is this ground now?
// last 3 years (4, then 5, when there are under 5 matches); if that differs clearly from the years before, only those years count; if not, the older years count too (60%).
// Tested walk-forward, 13 T20 competitions + ODIs, first innings: calls rated 90%+ won 89.1% -> 91.2% (T20) and 90.5% -> 92.7% (ODI), and there were more of them. It fades out late in the innings (no use after 15 of 20 / 38 of 50 overs), where wickets in hand decide.
const _gd = {};
function groundDev(pk, ven) { const L = T.P && T.P[pk]; if (!L || !L.X || ven < 0) return null; const X = L.X, g = cityV(X.v[ven]), key = pk + '|' + g + '|' + X.r.length; if (_gd[key] !== undefined) return _gd[key];
  const LAST = L.cps[L.cps.length - 1], i = 5 + L.cps.length, u = LAST === 50 ? 1.8 : LAST === 10 ? 0.6 : 1, F = X.r.filter(r => r[4] === 1 && r[i] != null && r[i] > LAST * 3).map(r => ({ d: r[0], s: r[i], g: cityV(X.v[r[3]]) })), mx = F.reduce((m, x) => Math.max(m, x.d), 0), G = F.filter(x => x.g === g), mean = q => q.reduce((a, x) => a + x.s, 0) / q.length;
  if (F.length < 100 || !G.length) return (_gd[key] = null); let y = 1095; for (const t of [1095, 1461, 1826]) { y = t; if (G.filter(x => x.d > mx - t).length >= 5) break; }
  const rec = G.filter(x => x.d > mx - y), old = G.filter(x => x.d <= mx - y), lr = F.filter(x => x.d > mx - y), lo = F.filter(x => x.d <= mx - y), a = rec.length && lr.length >= 15 ? mean(rec) - mean(lr) : null, b = old.length && lo.length >= 15 ? mean(old) - mean(lo) : null, sh = (v, n) => v * n / (n + 8);
  if (a == null && b == null) return (_gd[key] = null);
  const se = 30 * u * Math.sqrt(1 / Math.max(1, rec.length) + 1 / Math.max(1, old.length)), changed = rec.length >= 5 && old.length >= 8 && a != null && b != null && Math.abs(a - b) > Math.max(10 * u, 0.8 * se), w = old.length * 0.6;
  const dev = changed || b == null ? sh(a, rec.length) : a == null ? sh(b, w) : sh((a * rec.length + b * w) / (rec.length + w), rec.length + w);
  return (_gd[key] = { dev, changed, years: Math.round(y / 365), cut: mx - y, n: rec.length, old: old.length, LAST }); }
function bigChecks(st, no, yes, last, pageText) { const L = T.P && T.P[st.pk]; if (!L || !L.X || !L.cps.includes(last)) return null; const E = eraRows(st.pk, last), F = E.rows; if (F.length < 80) return null;
  const a = findTeam(E.X, st.team), b = findTeam(E.X, st.opp, st.opp), vi = findVenue(E.X, pageText || ''), g = vi >= 0 ? cityV(E.X.v[vi]) : null; if (a < 0 || b < 0) return null;
  const A = F.filter(x => x.a === a), B = F.filter(x => x.b === b), S = [['batting side at this ground', g ? A.filter(x => x.c === g) : [], 1.5], ['bowling side concedes', B, 1], ['head-to-head', A.filter(x => x.b === b), 1], ['this ground, all teams', g ? F.filter(x => x.c === g) : [], 1.5], ['batting side, last 10', A.slice(-10), 1.5], ['bowling side concedes, last 10', B.slice(-10), 1.5], ['league, last 3 years', F.filter(x => x.d > E.mx - 1095), 2]];
  const exact = g ? A.filter(x => x.b === b && x.c === g) : [], GT = groundTrend(st.pk, last, pageText), wOf = (n, x) => /ground/.test(n) && GT && x.d <= GT.cut ? GT.wOld : 1;
  const run = (side, line) => { const u = S.filter(x => x[1].length >= 5).map(([n, q, w]) => ({ n, w, k: q.reduce((a, x) => a + ((side === 'NO' ? x.v < line : x.v >= line) ? wOf(n, x) : 0), 0), t: q.reduce((a, x) => a + wOf(n, x), 0), kc: q.filter(x => side === 'NO' ? x.v < line : x.v >= line).length, tc: q.length, last: q.slice(-8).reverse().map(x => x.raw) })); if (u.length < 5) return null;
    let s = 0, t = 0; u.forEach(x => { s += x.w * x.k / x.t; t += x.w; }); return { side, line, p: s / t, u, agree: u.filter(x => x.k / x.t >= 0.6).length, against: u.some(x => x.k / x.t < 0.45) }; };
  const N = run('NO', no), Y = run('YES', yes); if (!N || !Y) return null; const best = N.p >= Y.p ? N : Y; best.ok = best.p >= 0.65 && best.agree >= 0.8 * best.u.length && !best.against;
  // THIS SEASON (the user's lesson, 31 Dec): the side's own scores this season can stop a call. Tested on 18 T20 competitions: calls the season disagreed with won 64% NO / 68% YES, agreed 74% / 79%. Chases won below the line say nothing.
  { const nc = L.cps.length, i = 6 + L.cps.indexOf(last), today = Math.floor((Date.now() + 5.5 * 3600e3) / 864e5) - 10957, win = /^(T20I|ODI)/.test(st.pk) ? 90 : 70;
    const s = E.X.r.filter(x => x[1] === a && x[0] > today - win && x[i] != null && x[i] > last * 3).sort((x, y) => y[0] - x[0]), u = s.filter(x => !(x[4] === 2 && x[6 + 2 * nc] === 1 && x[i] < best.line)), k = u.filter(x => best.side === 'NO' ? x[i] < best.line : x[i] >= best.line).length;
    best.season = { k, t: u.length, list: s.slice(0, 10).map(x => x[i] + (x[4] === 2 ? ' (chasing)' : '')) }; best.seasonNo = last === 20 && u.length >= 2 && k / u.length < 0.45; best.risky = best.ok && best.seasonNo; if (best.seasonNo) best.ok = false;
    best.allIn = best.ok && last === 20 && best.side === 'YES' && best.p >= 0.9 && u.length >= 3 && k / u.length >= 0.6; }   // tested: 36 of 39 won; a NO this early never got past 81%, so it is never all-in
  best.venue = vi >= 0 ? E.X.v[vi] : '?'; best.exact = exact.map(x => x.raw).reverse(); return best; }
// last 5 overs (last 10 in one-dayers): how often sides with the same wickets down added what the line still needs — league (last 4 years) + this ground. Tested: says 65% -> won 69%, 75% -> 80%
function lastOvers(st, line, last, pageText) { const L = T.P && T.P[st.pk]; if (!L || !L.X || st.inn !== 1) return null; const from = last === 20 ? 15 : last === 50 ? 40 : null; if (!from || !L.cps.includes(from) || !L.cps.includes(last)) return null;
  const left = last * 6 - st.balls, span = (last - from) * 6; if (left < span * 0.6 || left > span * 1.2) return null; const X = L.X, n = L.cps.length, a = 6 + L.cps.indexOf(from), b = 6 + L.cps.indexOf(last), need = (line - st.runs) * span / left;
  const bk = last === 20 ? (w => w <= 3 ? 0 : w <= 5 ? 1 : 2) : (w => w <= 4 ? 0 : w <= 6 ? 1 : 2), mx = X.r.reduce((m, r) => Math.max(m, r[0]), 0), vi = findVenue(X, pageText || ''), g = vi >= 0 ? cityV(X.v[vi]) : null;
  const F = X.r.filter(r => r[4] === 1 && r[a] != null && r[b] != null && r[b] - r[a] >= 0 && !(r[b] === r[a] && r[a + n] < 9) && !(r[b] - r[a] < 12 && (r[b + n] || 0) < 10) && bk(r[a + n]) === bk(st.wkts));   // rain-cut innings (0 runs added) left out
  const lg = F.filter(r => r[0] > mx - 1460), gr = g ? F.filter(r => cityV(X.v[r[3]]) === g).sort((x, y) => y[0] - x[0]) : []; if (lg.length < 20) return null; const hit = q => q.filter(r => r[b] - r[a] >= need).length, pl = hit(lg) / lg.length, GT = groundTrend(st.pk, last, pageText), wg = r => r[0] > mx - 1095 ? 1 : GT ? GT.wOld : 0.6, gT = gr.reduce((s, r) => s + wg(r), 0), gK = gr.reduce((s, r) => s + (r[b] - r[a] >= need ? wg(r) : 0), 0);
  return { p: (gK + pl * 15) / (gT + 15), need: Math.round(need), exactNeed: line - st.runs, left, lg: hit(lg) + '/' + lg.length, gr: hit(gr) + '/' + gr.length, list: gr.slice(0, 10).map(r => r[b] - r[a]), wk: st.wkts, span: last - from }; }
function betWon(b, f) { if (b.side === 'BOTH') return f >= b.line && f < b.hi ? 'won' : 'level'; return b.side === 'NO' ? (f < b.line ? 'won' : 'lost') : (f >= b.line ? 'won' : 'lost'); }
function voidBet(b) {
  if (!b) return null;
  if (/^(early|risky|death|lock)$/.test(b.tier || '')) return null;   // the user's own rules: every call counts
  if (b.type === 'match') return 'match winner is no longer a bet';
  if (/\b(Suspend|Any Odds)\b/.test(b.label || '')) return 'name misread (the same call is also saved under the right name)';
  if (b.type === 'session' && b.side === 'NO' && b.state) { const m = String(b.state).match(/(\d+)\/(\d+) \((\d+)\.(\d)\)/), ov = String(b.label || '').match(/(\d+) ov/);
    if (m && ov) { const runs = +m[1], balls = +m[3] * 6 + +m[4], e = +ov[1] * 6, left = e - balls; if (balls >= 12 && left > 0) { const cur = runs / balls * 6, req = (b.line - runs) / left * 6;
      if (req - cur < 1.5) return 'set batters'; if (left <= 12 && b.line - (runs + cur * left / 6) < 6) return 'short window'; } } }
  return null;
}
// ---- network guard (30 Dec): every request gets a timeout, and crex.com page reads share 4 slots with player pages first,
// so a slow history download can never freeze player form or the PC/phone sync ----
GM_xmlhttpRequest = (function (raw) { const q = [], slots = { n: 0 }, act = new Set();
  // 31 Dec (Strikers v Stars: the score stood still 13-20 min, three times): a request that never answers used to keep its slot for ever; four of them stopped every CREX read.
  // Now every request is given up after its own time limit + 3 s, whatever the browser does, and the live score page never waits in the queue.
  const send = (o, end) => { let done = false; const lim = o.timeout || 25000, w = { at: Date.now(), lim }, fin = f => function () { if (done) return; done = true; act.delete(w); if (end) end(); if (f) f.apply(this, arguments); }; w.kill = fin(o.ontimeout || o.onerror); act.add(w); setTimeout(() => { if (!done) w.kill({ status: 0, guard: 1 }); }, lim + 3000);
    try { raw(Object.assign({}, o, { timeout: lim, onload: fin(o.onload), onerror: fin(o.onerror), ontimeout: fin(o.ontimeout || o.onerror), onabort: fin(o.onabort || o.onerror) })); } catch (e) { fin(o.onerror)(e); } };
  const sweep = () => { for (const w of [...act]) if (Date.now() - w.at > w.lim + 3000) w.kill({ status: 0, guard: 1 }); };
  const run = () => { while (slots.n < 4 && q.length) { q.sort((a, b) => a.pr - b.pr); const it = q.shift(); slots.n++; send(it.o, () => { slots.n--; setTimeout(run, 0); }); } };
  return o => { sweep(); const u = String(o.url || ''); if (!/^https:\/\/crex\.com\//.test(u) || o.live) return send(o);
    q.push({ o, pr: /\/player\//.test(u) ? 0 : /cricket-live-score/.test(u) ? 1 : 2 }); run(); }; })(GM_xmlhttpRequest);
// ---- core logic (pure functions; testable in node) ----
const PCT = T.pct;

function parseVegas(text, title) {
  const t = text.replace(/\s+/g, ' ');
  const sessions = [];
  // the "Ball Running"/"Suspend" overlay can come before the numbers or between the No and Yes prices
  const reS = /(\d+(?:\.\d)?) Over ([A-Z][A-Z0-9]{1,9}(?: U\d{2}| [AW]| XI| LIONS| Lions)?) (?:Adv )?(?:\(?-?[\d,]+\.\d\d\)? )?(?:Book )?(?:(Suspend|Ball Running) )?(\d+) (\d+) (?:(Suspend|Ball Running) )?(\d+) (\d+)/g;
  while ((m = reS.exec(t))) sessions.push({ over: parseFloat(m[1]), team: m[2], status: m[3] || m[6] || 'open', no: +m[4], noRate: +m[5], yes: +m[7], yesRate: +m[8] });
  const players = [];
  const reP = /([A-Z][A-Za-z'.-]*(?: [A-Z][A-Za-z'.-]*){0,3}) Runs (?:\(?-?[\d,]+\.\d\d\)? )?(?:Book )?(?:(Suspend|Ball Running) )?(\d+) (\d+) (?:(Suspend|Ball Running) )?(\d+) (\d+)/g;  // a line you have a bet on shows your position + Book before the numbers
  while ((m = reP.exec(t))) {
    if (/Over Runs|Only/.test(m[1])) continue;
    const nm = m[1].replace(/^.*\b(?:Max|Min|Suspend|Running|Odds|Any|Fancy|Bet)\s+/, '').trim(); if (!nm || players.some(p => p.name === nm)) continue;   // "GG Suspend S Kalyan", "Any Odds H Klaasen" = the player only
    players.push({ name: nm, status: m[2] || m[5] || 'open', no: +m[3], noRate: +m[4], yes: +m[6], yesRate: +m[7] });
  }
  // other exchange layout: "1st inn 9 over ENG run(IND vs ENG) NO 45 100 YES 47 100" / "1st inn ENG run(...)" = innings total
  const reX = /(1st|2nd) inn (?:(\d+(?:\.\d)?) over )?([A-Z][A-Z0-9]{1,8}) run\([^)]*\)\s*(?:(Suspend(?:ed)?|Ball Running|SUSPENDED|BALL RUNNING)\s*)?(?:NO\s*)?(\d+)(?![a-z])(?:\s+(\d+)(?![a-z]))?\s*(?:YES\s*)?(\d+)(?![a-z])(?:\s+(\d+)(?![a-z]))?/g;
  while ((m = reX.exec(t))) sessions.push({ over: m[2] ? parseFloat(m[2]) : 'full', team: m[3], inns: m[1] === '1st' ? 1 : 2, status: m[4] || 'open', no: +m[5], noRate: m[6] ? +m[6] : 100, yes: +m[7], yesRate: m[8] ? +m[8] : 100 });
  // a batter's line can be on the page with no numbers while Vegas suspends it: keep the batter, mark it suspended (the bot reuses his last line)
  const reP2 = /([A-Z][A-Za-z'.-]*(?: [A-Z][A-Za-z'.-]*){0,3}) Runs (Suspend(?:ed)?|Ball Running|Closed)(?! \d)/g;
  while ((m = reP2.exec(t))) { const nm = m[1].replace(/^(?:(?:Max|Min|Suspend|Running|Fancy|Bet|All|Premium|Cricket|Khadda|Lottery|Odd|Even|Ball|By|Session|Over)\s+)+/, '').trim(); if (/Over Runs|Only/.test(nm) || players.some(p => p.name === nm)) continue; players.push({ name: nm, status: m[2], no: null, yes: null }); }
  // ---- Premium Cricket layout (smaller matches): Over/Under markets with decimal prices ----
  const prem = [], strip = x => x.replace(/\s+(ODI|T20I?|T10|Women|W)$/i, '').trim();
  const mw = t.match(/Match Winner ([A-Z][A-Za-z.'& -]+?) (\d+(?:\.\d+)?) ([A-Z][A-Za-z.'& -]+?) (\d+(?:\.\d+)?)(?= |$)/);
  const premTeams = mw ? [strip(mw[1]), strip(mw[3])] : [];
  const reO = /(1st|2nd) Innings ([A-Z][A-Za-z.' -]+?) (?:(\d+) Overs? )?(?:Total )?Runs Over\/Under (\d+(?:\.\d+)?) Over (\d+(?:\.\d+)?) Under (\d+(?:\.\d+)?)/g;
  const rate = { no: d => Math.round(100 / (d - 1)), yes: d => Math.round(100 * (d - 1)) };  // turn decimal prices into Vegas-style rates
  while ((m = reO.exec(t))) {
    const nm = strip(m[2]), ln = Math.ceil(+m[4]), ov = +m[5], un = +m[6], isTeam = premTeams.some(x => norm(x) === norm(nm)) || !!m[3];
    const row = { status: 'open', no: ln, yes: ln, noRate: rate.no(un), yesRate: rate.yes(ov), prem: true };
    if (isTeam) sessions.push(Object.assign(row, { over: m[3] ? +m[3] : 'full', team: nm.slice(0, 4).toUpperCase(), inns: m[1] === '1st' ? 1 : 2 }));
    else players.push(Object.assign(row, { name: nm }));
  }
  // 9Wickets Premium: "England A Women Team Total Runs Over/Under 269.50 Over 1.8 Under 1.8" = innings total ("Over 36 ... Total Runs" = one over only: skipped)
  const reO2 = /([A-Z][A-Za-z.' -]+?) (?:(\d+) Overs? )?Team Total Runs Over\/Under (\d+(?:\.\d+)?) Over (\d+(?:\.\d+)?) Under (\d+(?:\.\d+)?)/g;
  while ((m = reO2.exec(t))) { const nm = strip(m[1].replace(/^.*\b(?:Over|Under|Odd|Even|Winner|Draw)\s+/, '')), ln = Math.ceil(+m[3]);
    sessions.push({ status: 'open', no: ln, yes: ln, noRate: rate.no(+m[5]), yesRate: rate.yes(+m[4]), prem: true, over: m[2] ? +m[2] : 'full', team: nm.slice(0, 4).toUpperCase(), teamName: nm }); }
  // 1 Jan (Lucky Sports page): the 6, 10 and later-over totals were all read as the innings total (54, 86, 119 and 179 all "20 ov"), so YES 54 looked 100% sure.
  // One side has one line for the same overs. Innings total: only the biggest stays. Same over with lines far apart: none is trusted.
  { const g = {}; sessions.forEach(x => (g[[x.over, norm(x.teamName || x.team), x.inns || ''].join('|')] = g[[x.over, norm(x.teamName || x.team), x.inns || ''].join('|')] || []).push(x));
    for (const k in g) { const v = g[k], hi = Math.max(...v.map(x => x.no)), lo = Math.min(...v.map(x => x.no)); if (v.length < 2 || hi - lo <= 8) continue;
      for (const x of v) if (x.over !== 'full' || hi - x.no > 8) sessions.splice(sessions.indexOf(x), 1); } }
  const odds = [];
  if (mw) odds.push({ team: premTeams[0], back: +mw[2], lay: +mw[2] }, { team: premTeams[1], back: +mw[4], lay: +mw[4] });
  let teams = (title || '').split(/\s+v\s+/).map(s => s.trim()).filter(Boolean);
  if (teams.length < 2) { const hv = t.slice(0, 4000).match(/([A-Z][A-Za-z]+(?: [A-Z][A-Za-z]*){0,3}) vs ([A-Z][A-Za-z]+(?: [A-Z][A-Za-z]*){0,3})(?=,| Women|\s|$)/); if (hv) teams = [hv[1].replace(/^.*\b(?:Series|Trophy|Cup|League|Tour|Championship)\s+/, ''), hv[2]]; }
  if (!odds.length) for (const tm of teams) {
    const esc = tm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const r = new RegExp(esc + ' (\\d+(?:\\.\\d+)?) \\S+ (\\d+(?:\\.\\d+)?) \\S+ (\\d+(?:\\.\\d+)?) \\S+ (\\d+(?:\\.\\d+)?)');
    const mm = t.match(r);
    if (mm) odds.push({ team: tm, back: +mm[3], lay: +mm[4] });
  }
  if (odds.length < 2) { // title didn't name the teams: read the Match Odds block itself
    odds.length = 0; const mo = t.indexOf('Match Odds'), seg = mo >= 0 ? t.slice(mo, mo + 800) : '';
    const r2 = /([A-Z][A-Za-z.'&-]*(?: [A-Za-z.'&-]+){0,4}) (\d+(?:\.\d+)?) \S+ (\d+(?:\.\d+)?) \S+ (\d+(?:\.\d+)?) \S+ (\d+(?:\.\d+)?)/g; let q;
    while ((q = r2.exec(seg)) && odds.length < 2) { const nm = q[1].replace(/^(?:(?:Match Odds|Back|Lay|Min|Max|Suspend|Cash ?Out)\s*)+/i, '').trim(); if (nm && +q[4] > 1) odds.push({ team: nm, back: +q[4], lay: +q[5] }); }
    if (odds.length < 2) odds.length = 0;
  }
  if (odds.length < 2) { // Bookmaker market: "Rajasthan Suspend Andhra 46 47 48 52 53 54" (48 = 1.48), a suspended side is read off the other team's prices
    const bi = t.search(/Bookmaker/i); let seg = bi >= 0 ? t.slice(bi, bi + 600) : '';
    const li = seg.search(/\bBack Lay\b/i); if (li >= 0) seg = seg.slice(li + 8);
    const fi = seg.search(/\b(Fancy|Premium|Session|Toss)\b/); if (fi > 0) seg = seg.slice(0, fi);
    const bk = []; let name = [], nums = [];
    const flush = sus => { const nm = name.join(' ').trim(); name = []; if (!nm || /^(Min|Max|Back|Lay|Bookmaker|Zero|Commission)$/i.test(nm)) { nums = []; return; }
      if (sus) bk.push({ team: nm, sus: true });
      else if (nums.length >= 2) { const n = nums.length, pick = i => 1 + (+nums[i]) / 100; // Bookmaker prices are always rates per 100 (48 = 1.48, 2.5 = 1.025)
        bk.push({ team: nm, back: +pick(Math.floor(n / 2) - 1).toFixed(3), lay: +pick(Math.floor(n / 2)).toFixed(3) }); }
      nums = []; };
    for (const tok of seg.split(/\s+/)) {
      if (/^\(?-?\d{1,3}(,\d{3})+(\.\d+)?\)?$/.test(tok) || /^\(-?[\d.,]+\)$/.test(tok) || (/^-?\d+\.\d\d$/.test(tok) && Math.abs(+tok) >= 100)) continue;   // your position / exposure next to the team (38,500.00 or (175,000.00)): not a price
      if (/^\d+(\.\d+)?$/.test(tok)) { if (name.length) nums.push(tok); }
      else if (/^(Suspend(ed)?|Running)$/i.test(tok)) { flush(true); }
      else { if (nums.length) flush(false); if (/^(Min|Max|Back|Lay|Ball)$/i.test(tok)) { name = []; continue; } name.push(tok); }
    }
    if (nums.length) flush(false);
    while (bk.length > 2) bk.shift();
    if (bk.length === 2) { const live = bk.filter(x => !x.sus);
      if (live.length === 2) odds.push(...live);
      else if (live.length === 1) { const a = live[0], o = bk.find(x => x.sus);
        odds.push(a, { team: o.team, back: +(1 + 1 / (a.lay - 1)).toFixed(3), lay: +(1 + 1 / (a.back - 1)).toFixed(3), via: a.team }); } }
  }
  if (premTeams.length && !teams.length) teams.push(...premTeams);
  return { sessions, players, odds, teams, women: /\bW$/.test(teams[0] || '') || / W v /.test(title || '') || /vs [A-Z][A-Za-z ]+, Women\b/.test(t.slice(0, 4000)) };
}

function parseCrexTitle(title) {
  // "BH-W 38-1 (5.5) (Georgia Redmayne 7(6), Grace Harris 19(16)) vs Perth Scorchers Women 161-8 ((20.0)) ..."
  const m = title.match(/^(.+?) (\d+)-(\d+) \((\d+)\.(\d)\)(?: \((.*?)\))? vs (.+?)(?: (\d+)(?:-(\d+))? \(\((\d+)\.(\d)\)\))? \d*\w*[- ]?(?:Match|T20I?|ODI|T10|Final|Semi[- ]?Final|Qualifier|Eliminator|Unofficial|Warm)/i)
    || title.match(/^(.+?) (\d+)-(\d+) \((\d+)\.(\d)\)(?: \((.*?)\))? vs (.+?)(?: (\d+)(?:-(\d+))? \(\((\d+)\.(\d)\)\))?(?= \d+(?:st|nd|rd|th)\b(?! XI)| (?:Pre[- ]?|Super[- ]?|Quarter|Qtr|Play[- ]?Off|Knock[- ]?Out|Challenger|Only|Third)| *\|)/i);   // any other stage name CREX uses (2nd-Qtr-Final, 3rd-Place, Play-Off, Super 4...)
  if (!m) return null;
  const balls = (+m[4]) * 6 + (+m[5]);
  const batters = [];
  if (m[6]) for (const p of m[6].split(/,\s*/)) { const b = p.match(/^(.+?) (\d+)\((\d+)\)$/); if (b) batters.push({ name: b[1], runs: +b[2], balls: +b[3] }); }
  const st = { team: m[1], runs: +m[2], wkts: +m[3], balls, batters, opp: m[7] };
  if (m[8]) { st.inn = 2; st.target = (+m[8]) + 1; } else st.inn = 1;
  st.women = /Women/.test(title) || /-W\b/.test(m[1]);
  return st;
}

function qInterp(q, x) { // P(X >= x) from percentile points q (len PCT)
  if (x <= q[0]) return 1 - (PCT[0] / 100) * Math.max(0, (x - (q[0] - 10)) / 10);
  if (x > q[q.length - 1]) return Math.max(0.01, (1 - PCT[PCT.length - 1] / 100) * (1 - (x - q[q.length - 1]) / 15));
  for (let i = 1; i < q.length; i++) {
    if (x <= q[i]) {
      const f = q[i] === q[i - 1] ? 1 : (x - q[i - 1]) / (q[i] - q[i - 1]);
      return 1 - (PCT[i - 1] + f * (PCT[i] - PCT[i - 1])) / 100;
    }
  }
  return 0.05;
}

function band(g, o, r) { if (o === 0) return 0; const rr = r / o, lo = g === 'm' ? 7 : 6, hi = g === 'm' ? 8.5 : 7.5; return rr < lo ? 0 : (rr <= hi ? 1 : 2); }

function lookupAdded(g, inn, o, w, bd, c, lg) {
  if (lg) { const a = T.L[[lg, inn, o, Math.min(w, 6), bd, c].join('|')]; if (a) return a; const b2 = T.L[[lg, inn, o, Math.min(w, 6), c].join('|')]; if (b2) return b2; }
  const k1 = [g, inn, o, w, bd, c].join('|');
  if (T.S[k1]) return T.S[k1];
  const k2 = [g, inn, o, Math.min(w, 6), c].join('|');
  return T.C[k2] || null;
}

// distribution (percentile points) of final score at ball e, given state
function sessionDist(st, e, shiftPerOver) {
  const g = st.women ? 'w' : 'm', inn = st.inn;
  const b = st.balls; if (e <= b) return null;
  const o = Math.floor(b / 6), bd = band(g, o, st.runs);
  const cands = [o + 1, o + 2, 6, 8, 10, 12, 14, 15, 16, 17, 18, 20].filter(c => c > o && c <= 20);
  const ec = e / 6;
  let lo = null, hi = null;
  for (const c of cands) { if (c <= ec && (lo === null || c > lo)) lo = c; if (c >= ec && (hi === null || c < hi)) hi = c; }
  let q;
  const ql = lo !== null ? lookupAdded(g, inn, o, st.wkts, bd, lo, st.lg) : null, qh = hi !== null ? lookupAdded(g, inn, o, st.wkts, bd, hi, st.lg) : null;
  if (ql && qh && hi !== lo) { const f = (ec - lo) / (hi - lo); q = ql.slice(1).map((v, i) => v + f * (qh[i + 1] - v)); }
  else if (qh) { const f = (e - 6 * o) / (6 * hi - 6 * o); q = qh.slice(1).map(v => v * f); }
  else if (ql) q = ql.slice(1);
  else return null;
  const n = (qh || ql)[0];
  const span = e - 6 * o, rem = e - b; // part of the over already bowled
  const scale = span > 0 ? rem / span : 1;
  const remOv = (e - b) / 6;
  q = q.map(v => st.runs + v * scale + (shiftPerOver || 0) * remOv);
  if (st.inn === 2 && st.target) q = q.map(v => Math.min(v, st.target + 5));
  return { q, n };
}

function chaseWin(st) {
  if (st.inn !== 2 || !st.target) return null;
  const g = st.women ? 'w' : 'm', o = Math.floor(st.balls / 6), need = st.target - st.runs;
  if (need <= 0) return { p: 1, n: 0 };
  for (const d of [0, 1, -1, 2, -2]) { const k = [g, o, st.wkts, Math.min(Math.floor(need / 5) + d, 60)].join('|'); if (T.W[k]) return { p: T.W[k][0], n: T.W[k][1] }; }
  return null;
}

function judgeSession(line, dist) {
  const pYes = qInterp(dist.q, line.yes), pNo = 1 - qInterp(dist.q, line.no);
  const beNo = line.noRate / (line.noRate + 100), beYes = 100 / (100 + line.yesRate);
  const eNo = pNo - beNo, eYes = pYes - beYes;
  const median = dist.q[PCT.indexOf(50)];
  let call = 'skip', edge = Math.max(eNo, eYes);
  if (eNo >= eYes && eNo >= 0.07) call = 'NO ' + line.no; else if (eYes > eNo && eYes >= 0.07) call = 'YES ' + line.yes;
  // alert only when the fair line is 4+ runs away from the Vegas line (spec: session alert trigger = 4+ runs)
  const gap = call.startsWith('NO') ? line.no - median : call.startsWith('YES') ? median - line.yes : 0;
  let level = edge >= 0.12 ? 'green' : edge >= 0.07 ? 'amber' : 'none';
  if (call !== 'skip' && gap < 4) { level = 'none'; call = 'skip (gap ' + (+gap.toFixed(1)) + ')'; }
  return { pNo, pYes, median, edge, call, level, n: dist.n };
}

function parseForm(text, big) { // CREX "Batting Recent Form" text (big: the player's full /matches page)
  const t = text.replace(/\s+/g, ' ');
  const s = t.indexOf('Batting Recent Form'); if (s < 0) return [];
  const seg = t.slice(s, t.indexOf('Bowling Recent Form') > s ? t.indexOf('Bowling Recent Form') : s + (big ? 200000 : 600));
  // every format CREX lists (T20, T20I, Y. T20, The Hundred, ODI, Y. ODI, One Day, List A, Test...); the caller keeps the ones that match this match
  const out = []; const re = /vs ([^,]+), ([A-Za-z0-9. ]+?) (\d+) \((\d+)\)( \*)?/g; let m;
  while ((m = re.exec(seg))) out.push({ opp: m[1].trim(), runs: +m[3], balls: +m[4], hundred: /Hundred/.test(m[2]), fmt: m[2].trim(), notOut: !!m[5] });
  return out;
}

function judgePlayer(line, cur, form) {
  // form: recent completed innings (live one removed); conditional on reaching current score
  const pool = form.filter(f => f.runs >= cur);
  if (pool.length < 3) return { call: 'skip', note: `only ${pool.length} past inns >= ${cur}` };
  const yes = pool.filter(f => f.runs >= line.yes).length;
  const pYes = yes / pool.length, pNo = 1 - pool.filter(f => f.runs >= line.no).length / pool.length;
  const beNo = line.noRate / (line.noRate + 100), beYes = 100 / (100 + line.yesRate);
  const eNo = pNo - beNo, eYes = pYes - beYes; const edge = Math.max(eNo, eYes);
  let call = 'skip'; if (eNo >= eYes && eNo >= 0.1) call = 'NO ' + line.no; else if (eYes > eNo && eYes >= 0.1) call = 'YES ' + line.yes;
  return { call, edge, pYes, pNo, note: `${yes}/${pool.length} recent reached ${line.yes} from ${cur}`, level: edge >= 0.15 && pool.length >= 5 ? 'green' : edge >= 0.1 ? 'amber' : 'none' };
}


// ===== League phase tables (all 47 leagues, Cricsheet + CREX): T.P =====
function detectPhase(text, women) {
  if (!T.P) return null;
  const t = ' ' + text.toLowerCase() + ' ';
  const al = { 'IPL': /indian premier|\bipl\b/, 'BBL': /big bash(?! league.*women)|\bbbl\b/, 'WBBL': /women.?s big bash|\bwbbl\b/, 'BPL': /bangladesh premier|\bbpl\b/, 'CPL': /(?<!women.?s )caribbean premier|\bcpl\b/, 'PSL': /pakistan super|\bpsl\b/, 'LPL': /lanka premier|\blpl\b/, 'ILT20': /international league|ilt20/, 'SA20': /\bsa20\b/, 'Syed Mushtaq Ali Trophy': /mushtaq|\bsmat\b/, 'Major League Cricket': /major league cricket|\bmlc\b/, "Women's Premier League": /women.?s premier league|\bwpl\b/, "Women's CPL": /women.?s caribbean|\bwcpl\b/, 'Nepal Premier League': /nepal premier|\bnpl\b/, 'Tamil Nadu PL': /tamil nadu|\btnpl\b/, 'Maharaja Trophy': /maharaja/, 'UP T20': /uttar pradesh|\bup t20\b/, 'Kerala Cricket League': /kerala cricket/, 'Abu Dhabi T10': /abu dhabi t10/, 'Legends League': /legends league/, 'Shpageeza': /shpageeza/, 'Oman D20': /oman d20|\bd20\b/, 'Global T20 Canada': /global t20/, 'CSA T20 Challenge': /csa t20/, 'Pakistan National T20': /national t20/, 'Champions T20 Cup': /champions t20 cup/, 'Emerging Asia Cup': /emerging asia|rising stars/, "U19 Women's T20 World Cup": /u19 women/, 'Mumbai T20': /(?<!navi )mumbai t20|t20 mumbai/, 'Navi Mumbai PL': /navi mumbai/, 'Saurashtra Pro T20': /saurashtra/, 'Bengal T20': /bengal (pro )?t20/, 'Andhra Premier League': /andhra premier/, 'Uttarakhand Premier League': /uttarakhand/, 'European Cricket League': /european cricket league/, 'National Cricket T10': /national cricket t10/, 'Vincy Premier T10': /vincy/ };
  for (const [k, re] of Object.entries(al)) if (T.P[k] && T.P[k].w === !!women && re.test(t)) return k;
  const pairs = [['ODI', /\bodi\b|one[- ]day international/], ['Delhi Premier League', /delhi premier/], ['The Hundred', /hundred/], ['Super Smash', /super smash/], ['T20 Blast', /t20 blast|vitality blast/], ['T20I', /t20i|t20 international|international twenty20|twenty20 international|t20 world cup|tri-series|t20 series|tour of/]];
  for (const [base, re] of pairs) if (re.test(t)) { const k = base === 'Delhi Premier League' ? (women ? base + ' Women' : base) : base + (women ? ' Women' : ' Men'); if (T.P[k]) return k; }
  return null;
}
// distribution of score at ball e from the league's own checkpoint history (6/10/12/15/20; T10 3/5/6/8/10)
function phaseDist(st, e, shiftPerOver) {
  const L = T.P && T.P[st.pk]; if (!L) return null;
  const unit = L.fmt === 'Hundred' ? 5 : 6, inn = st.inn;
  const now = st.balls / unit, tgt = e / unit; if (tgt <= now) return null;
  const cps = L.cps, last = cps[cps.length - 1];
  const a = [0, ...cps].filter(c => c <= now).pop();
  const wb = a === 0 ? 0 : (st.wkts <= 1 ? 0 : st.wkts <= 3 ? 1 : 2);
  const A = (b, k = wb) => L.A[`${inn}|${a}|${k}|${b}`] || L.A[`${inn}|${a}|*|${b}`] || null;
  // added runs from checkpoint a to point x (interpolated between checkpoints, 0 at a)
  function addedAt(x) {
    x = Math.min(x, last);
    if (x <= a) return null;
    const hi = cps.find(c => c >= x), lo = [a, ...cps].filter(c => c <= x).pop();
    const qh = A(hi); if (!qh) return null;
    const ql = lo === a ? null : A(lo);
    const f = hi === lo ? 1 : (x - lo) / (hi - lo);
    return { n: qh[0], q: qh.slice(1).map((v, i) => (ql ? ql[i + 1] : 0) + f * (v - (ql ? ql[i + 1] : 0))) };
  }
  const T1 = addedAt(tgt); if (!T1) return null;
  const done = now > a ? addedAt(now) : null;
  const doneMed = done ? done.q[PCT.indexOf(50)] : 0;
  const remOv = (e - st.balls) / 6;
  let q = T1.q.map(v => st.runs + Math.max(0, v - doneMed) + (shiftPerOver || 0) * remOv);
  for (let i = 1; i < q.length; i++) q[i] = Math.max(q[i], q[i - 1]);
  if (st.inn === 2 && st.target) q = q.map(v => Math.min(v, st.target + 5));
  return { q, n: T1.n, src: 'league' };
}


function detectLeague(text, women) {
  const map = [[/Syed Mushtaq/i, 'sma_male'], [/International League|ILT20/i, 'ilt_male'], [/Women.?s Big Bash|WBBL/i, 'wbb_female'], [/Big Bash/i, 'bbl_male'],
    [/Indian Premier|\bIPL\b/i, 'ipl_male'], [/Pakistan Super|\bPSL\b/i, 'psl_male'], [/Bangladesh Premier|\bBPL\b/i, 'bpl_male'], [/Lanka Premier|\bLPL\b/i, 'lpl_male'],
    [/Caribbean Premier|\bCPL\b/i, 'cpl_male'], [/Super Smash/i, women ? 'ssm_female' : 'ssm_male'], [/Hundred/i, women ? 'hnd_female' : 'hnd_male']];
  for (const [re, c] of map) if (re.test(text)) return c;
  if (/T20I|International T20|Tri-Series|T20 Series/i.test(text)) return women ? 't20s_female' : 't20s_male';
  return null;
}


// ===== 9-angle check for a session line, from every past innings of this league =====
const norm = x => (x || '').toLowerCase().replace(/women|\(.*?\)|[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
function abbrMatch(ab, name) { // "RAJ" ~ "Rajasthan", "ADS-W" ~ "Adelaide Strikers"
  const a = ab.toLowerCase().replace(/-w$/, '').replace(/[^a-z]/g, ''), n = norm(name).replace(/ /g, ''); if (!a || !n || n[0] !== a[0]) return 0;
  let j = 0; for (const ch of n) if (ch === a[j]) j++;
  return j === a.length ? 1 + (norm(name).split(' ').map(w => w[0]).join('') === a ? 1 : 0) : 0;
}
// CREX short code -> the full name CREX itself gives for this match (MLR = Melbourne Renegades, never Melbourne Stars): filled in by the live page
const FULLN = {};
function findTeam(X, ab, full) {
  let best = -1, bs = 0; if (!full && FULLN[ab]) { const e = X.t.findIndex(t => t && norm(t) === norm(FULLN[ab])); if (e >= 0) return e; }
  if (!full && ab) { const e = X.t.findIndex(t => t && norm(t) === norm(ab)); if (e >= 0) return e; }
  X.t.forEach((nm, i) => { if (!nm) return; let sc = 0;
    if (full) { const A = norm(full), B = norm(nm); sc = A === B ? 3 : (A.includes(B) || B.includes(A)) ? 2 : 0; }
    else sc = abbrMatch(ab, nm);
    if (sc > bs) { bs = sc; best = i; } });
  return best;
}
// strong sides: Elo rating from every result in this competition (last 6 years); top 6 (internationals) / top 3 (leagues) of the sides that played 10+ games in the last 4 years
const _ss = {};
function strongSides(pk) {
  if (_ss[pk]) return _ss[pk]; const L = T.P && T.P[pk]; if (!L || !L.X) return (_ss[pk] = new Set());
  const X = L.X, RES = 6 + 2 * L.cps.length, mx = X.r.reduce((m, r) => r[0] > m ? r[0] : m, 0), E = {}, G = {};
  for (const r of X.r.filter(r => r[4] === 1 && r[RES] != null && r[0] > mx - 2190).sort((a, b) => a[0] - b[0])) {
    const a = r[1], b = r[2], ea = E[a] || 1500, eb = E[b] || 1500, pa = 1 / (1 + Math.pow(10, (eb - ea) / 400)), s = r[RES] === 1 ? 1 : 0;
    E[a] = ea + 24 * (s - pa); E[b] = eb - 24 * (s - pa); if (r[0] > mx - 1460) { G[a] = (G[a] || 0) + 1; G[b] = (G[b] || 0) + 1; } }
  const FM = /^(india|australia|england|south africa|new zealand|pakistan|sri lanka|west indies|bangladesh|afghanistan|ireland|zimbabwe)/;   // internationals: rank the full members (associates mostly play each other, which inflates their rating)
  const top = Object.keys(E).filter(k => (G[k] || 0) >= 10 && (!/^(ODI|T20I) /.test(pk) || FM.test(norm(X.t[k])))).sort((x, y) => E[y] - E[x]).slice(0, /^(ODI|T20I) /.test(pk) ? 6 : 3);
  return (_ss[pk] = new Set(top.map(i => norm(X.t[i]))));
}
// grounds you have told me about (your read wins over thin data)
const USER_GROUNDS = { visakhapatnam: 'batting' };
// is this ground a batting or bowling ground? its 1st-innings totals (all grounds in the same city, last 4 years) vs the whole competition
const _vp = {};
function venuePar(pk, pageText) {
  const L = T.P && T.P[pk]; if (!L || !L.X) return null; const X = L.X, nc = L.cps.length, ven = findVenue(X, pageText || ''); if (ven < 0) return null;
  const key = pk + '|' + ven; if (_vp[key]) return _vp[key];
  const cityOf = v => { v = String(v || ''); return norm(v.includes(',') ? v.split(',').pop() : /[–-]/.test(v) ? v.split(/\s[–-]\s/)[0] : v); }, city = cityOf(X.v[ven]);   // "..., Visakhapatnam" / "Bengaluru – M Chinnaswamy Stadium"
  const same = new Set(X.v.map((v, i) => [v, i]).filter(([v]) => cityOf(v) === city).map(([, i]) => i));
  const mx = X.r.reduce((m, r) => r[0] > m ? r[0] : m, 0), fin = r => { let s = null; for (let i = 0; i < nc; i++) if (r[6 + i] != null) s = r[6 + i]; return s; };
  const med = a => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
  const rec = X.r.filter(r => r[4] === 1 && r[0] > mx - 1460), all = rec.map(fin); let vs = rec.filter(r => same.has(r[3])).map(fin);
  if (vs.length < 4) vs = X.r.filter(r => r[4] === 1 && same.has(r[3]) && r[0] > mx - 3650).map(fin);   // few recent games there: last 10 years
  // COUNTS, not medians: how often big totals came here vs across the competition (ODI 300+, T20 180+, Hundred 160+)
  const v2 = vs.filter(x => x != null), a2 = all.filter(x => x != null), srt = a2.slice().sort((x, y) => x - y), big = srt.length ? Math.round(srt[Math.floor(srt.length * 0.7)] / 10) * 10 : 180;   // 'big total' = the top 30% of this competition (IPL ~210, BBL ~180, ODI ~300)
  const hv = v2.filter(x => x >= big).length, ha = a2.filter(x => x >= big).length, sv = v2.length ? hv / v2.length : null, sa = a2.length ? ha / a2.length : null;
  const txt = `${String(X.v[ven]).split(',')[0]}: ${big}+ in ${hv} of ${v2.length} first innings (${sv == null ? '-' : Math.round(sv * 100)}%) vs ${Math.round((sa || 0) * 100)}% across ${pk} · last: ${v2.slice(-8).join(', ')}`;
  const note = Object.keys(USER_GROUNDS).find(k => norm(X.v[ven]).includes(k)), nv = note && USER_GROUNDS[note];
  return (_vp[key] = { venue: X.v[ven], n: v2.length, big, hv, sv, sa, txt: txt + (nv ? ` · your read: ${nv} ground` : ''), list: v2.slice(-8), batting: nv ? nv === 'batting' : sv != null && v2.length >= 4 && sv >= sa + 0.1, bowling: nv ? nv === 'bowling' : sv != null && v2.length >= 4 && sv <= sa - 0.1 });
}
function findVenue(X, pageText) {
  { const h1 = norm(String(pageText || '').slice(0, 90)), hk = (VEN_SAME.find(([r]) => r.test(String(pageText || '').slice(0, 60).toLowerCase())) || [])[1]; let bi = -1, bl = 0;   // the page's own venue name comes first: same ground name = that ground
    X.v.forEach((v, i) => { const k = v && venKey(v); if (!k) return; const n = norm(k); if ((hk && k === hk) || (n.length > 7 && h1.startsWith(n) && n.length > bl)) { bi = i; bl = hk && k === hk ? 999 : n.length; } }); if (bi >= 0) return bi; }
  // the CREX venue name comes first in pageText ("The Gabba, Brisbane"); city words count too (Brisbane), nicknames are mapped (Gabba = Brisbane Cricket Ground)
  const AL = [[/gabba|woolloongabba/, 'brisbane cricket ground'], [/\bmcg\b/, 'melbourne cricket ground'], [/\bscg\b/, 'sydney cricket ground'], [/\bwaca\b/, 'w a c a ground'], [/optus|perth stadium/, 'perth stadium'],
    [/adelaide oval/, 'adelaide oval'], [/blundstone|bellerive/, 'bellerive oval hobart'], [/marvel|docklands/, 'docklands stadium melbourne'], [/showground|engie|sydney thunder/, 'sydney showground stadium'], [/manuka/, 'manuka oval canberra'],
    [/chinnaswamy/, 'chinnaswamy'], [/chepauk|chidambaram/, 'chidambaram chepauk'], [/eden gardens/, 'eden gardens'], [/kotla|arun jaitley/, 'arun jaitley feroz shah kotla'], [/wankhede/, 'wankhede'], [/narendra modi|motera/, 'narendra modi motera'], [/uppal|rajiv gandhi/, 'rajiv gandhi uppal']];
  const head0 = norm(String(pageText || '').slice(0, 150)); let head = head0; for (const [re, s] of AL) if (re.test(head0)) head += ' ' + s;
  const GEN = /^(stadium|cricket|ground|international|association|academy|national|memorial|county|the|oval|park|club|and|road|sports|complex)$/;
  const teamWords = new Set(X.t.flatMap(n => norm(n).split(' ')));
  let best = -1, bs = 0;
  X.v.forEach((v, i) => { const words = norm(v).split(' ').filter(w => w.length >= 4 && !GEN.test(w)); if (!words.length) return;
    const sc = words.reduce((a, w) => a + (head.split(' ').includes(w) ? (teamWords.has(w) ? 1 : 2) : 0), 0) / Math.max(1, Math.sqrt(words.length));
    if (sc > bs) { bs = sc; best = i; } });
  if (bs >= 1) return best;
  // fallback: the old whole-page match on distinctive words
  const t = norm(pageText); best = -1; bs = 0;
  X.v.forEach((v, i) => { const words = norm(v).split(' ').filter(w => w.length >= 6 && !teamWords.has(w) && !/stadium|cricket|ground|international|association|academy|national|memorial|county/.test(w)); const sc = words.filter(w => t.includes(w)).length; if (sc > bs) { bs = sc; best = i; } });
  return best;
}
function parseToss(pageText) { const m = pageText.replace(/\s+/g, ' ').match(/([A-Za-z .&'-]{2,40}?) (?:won|opt(?:ed)?|elected)[^.]{0,30}?toss[^.]{0,40}?\b(bat|bowl|field)/i) || pageText.match(/toss:?\s*([A-Za-z .&'-]{2,40}?),?\s*(?:chose|elected|opted) to (bat|bowl|field)/i); return m ? { who: m[1].trim(), dec: /bat/i.test(m[2]) ? 'bat' : 'field' } : null; }

function tossFor(st, pageText, teamName) { const tz = parseToss(pageText || ''); if (!tz) return null;
  // who won the toss: look only at the last words before "won" (page text can run on from the venue name)
  const w = norm(tz.who).split(' ').slice(-3).join(' '), tw = teamName ? norm(teamName).split(' ')[0] : '', ow = st.opp ? norm(st.opp).split(' ')[0] : '';
  const mine = ow && w.includes(ow) ? false : tw && w.includes(tw) ? true : abbrMatch(st.team, w.split(' ').pop());
  return mine ? (tz.dec === 'bat' ? 0 : 1) : 2; }
const TOSSN = ['toss won-bat', 'toss won-field', 'toss lost'];
// score & wickets of a past innings (league L) at over x, interpolated between its checkpoints
function histAtL(L, r, x) {
  const nc = L.cps.length; let lo = 0, ls = 0, lw = 0;
  for (let i = 0; i < nc; i++) { const c2 = L.cps[i], sc = r[6 + i], wk = r[6 + nc + i]; if (sc == null) return null;
    if (c2 >= x) { const f = (x - lo) / (c2 - lo); return { s: ls + f * (sc - ls), w: f < 0.5 ? lw : wk }; }
    lo = c2; ls = sc; lw = wk == null ? lw : wk; }
  return null;
}
// which position band a past innings falls in: 0 = ±tol & ±1 wkt, 1 = ±1.6 tol & ±1 wkt, 2 = ±2.5 tol & ±2 wkt, -1 = not near
const BANDS = [[1, 1], [1.6, 1], [2.5, 2]];
function bandOf(h, st, tol0) { if (!h) return -1; const ds = Math.abs(h.s - st.runs), dw = Math.abs(h.w - st.wkts); for (let b = 0; b < 3; b++) if (ds <= tol0 * BANDS[b][0] && dw <= BANDS[b][1]) return b; return -1; }
const _allCache = {};
// session line: every combination of team / opponent / venue / innings / toss, each in every time window, counted from this position
function angleCheck(st, line, c, pageText) {
  const L = T.P && T.P[st.pk]; if (!L || !L.X) return null;
  const X = L.X, j = L.cps.indexOf(c); if (j < 0) return null;
  const unit = L.fmt === 'Hundred' ? 5 : 6, now = st.balls / unit; if (now >= c) return null;
  const bat = findTeam(X, st.team), opp = findTeam(X, null, st.opp), ven = findVenue(X, pageText || '');
  const toss = tossFor(st, pageText, bat >= 0 ? X.t[bat] : '');
  const tol0 = Math.max(8, 0.07 * st.runs);
  const lineYes = line.yes != null ? line.yes : line, lineNo = line.no != null ? line.no : line;
  const mk = (LL, r, jj) => ({ d: r[0], t: r[1], o: r[2], v: r[3], inn: r[4], toss: r[5], b: bandOf(histAtL(LL, r, now), st, tol0), sc: r[6 + jj], tg: r[7 + 2 * LL.cps.length] });
  const items = X.r.map(r => mk(L, r, j)).filter(i => i.inn === st.inn);  // same innings only: batting 1st and chasing score differently
  const maxDay = Math.max(...items.map(i => i.d));
  // all leagues of the same format (men/women kept apart), same checkpoint
  const ck = [st.pk, st.inn, st.balls, st.runs, st.wkts, c].join('|');
  if (!_allCache[ck]) { const all = []; for (const k in T.P) { const L2 = T.P[k]; if (!L2.X || L2.fmt !== L.fmt || L2.w !== L.w || (st.second && k !== st.pk)) continue; const j2 = L2.cps.indexOf(c); if (j2 < 0) continue; for (const r of L2.X.r) { const it = mk(L2, r, j2); if (it.b >= 0 && it.inn === st.inn) { it.lg = k; all.push(it); } } } for (const k in _allCache) delete _allCache[k]; _allCache[ck] = all; }
  const allItems = _allCache[ck], allMax = allItems.reduce((m, i) => i.d > m ? i.d : m, maxDay);
  const out = [], seen = new Set();
  const evalRows = (name, rows, last10) => {
    let pr = [], band;
    for (band = 0; band < 3; band++) { pr = rows.filter(i => i.b >= 0 && i.b <= band && i.sc != null); if (pr.length >= 5) break; }
    if (band === 3) band = 2;
    if (last10) { pr = pr.sort((x, y) => x.d - y.d).slice(-10); }
    if (!pr.length) { out.push({ name, n: 0, under: null }); return; }
    const sig = pr.map(i => i.d + ':' + i.sc).sort().join(); if (seen.has(sig)) return; seen.add(sig);  // same innings as another check: don't count twice
    if (band > 0) name += ` [±${Math.round(tol0 * BANDS[band][0])} runs, ±${BANDS[band][1]} wkt]`;
    const sc = pr.map(i => i.sc), srt = pr.slice().sort((x, y) => x.d - y.d);
    out.push({ name, n: pr.length, small: pr.length < 5, under: sc.filter(x => x < lineNo).length / pr.length, over: sc.filter(x => x >= lineYes).length, uN: sc.filter(x => x < lineNo).length, recent: srt.slice(-6).map(i => i.sc) });
  };
  // filters known for this match
  const D = [];
  if (bat >= 0) D.push(['team', i => i.t === bat]);
  if (opp >= 0) D.push(['vs ' + X.t[opp], i => i.o === opp]);
  if (opp >= 0) { const SS = strongSides(st.pk), oppStrong = SS.has(norm(X.t[opp])); if (SS.size) D.push([oppStrong ? 'vs strong sides' : 'vs weaker sides', i => SS.has(norm(X.t[i.o])) === oppStrong]); }
  const GDv = groundDev(st.pk, ven);
  if (ven >= 0) D.push(['venue', GDv && GDv.changed ? i => i.v === ven && i.d > GDv.cut : i => i.v === ven]);   // pitch has changed: only the recent years at this ground vote
  D.push([st.inn === 2 ? '2nd inns' : '1st inns', i => i.inn === st.inn]);
  if (toss !== null) D.push([TOSSN[toss], i => i.toss === toss]);
  // match context: in a chase, past chases of a SIMILAR TARGET (a 195 target means a batting pitch / a team that bats deep: the chase scores differently from a 150 chase)
  if (st.inn === 2 && st.target) { const tolT = Math.max(12, 0.08 * st.target); D.push(['chasing ' + Math.round(st.target - tolT) + '–' + Math.round(st.target + tolT), i => i.tg != null && Math.abs(i.tg - st.target) <= tolT]); }
  const W = md => [['', null, false], ['this season', i => i.d > md - 120, false], ['last 3 seasons', i => i.d > md - 120 - 730, false], ['last 10 from here', null, true]];
  for (let m = 0; m < (1 << D.length); m++) {
    const pick = D.filter((_, i) => m & (1 << i)), base = items.filter(i => pick.every(p => p[1](i)));
    for (const [wn, wf, l10] of W(maxDay)) {
      const nm = [pick.map(p => p[0]).join(' + '), wn].filter(Boolean).join(' · ') || 'league, all';
      evalRows(nm, wf ? base.filter(wf) : base, l10);
    }
  }
  for (let k = 1; k <= 12; k++) { const lo = maxDay - 120 - 365 * k, hi = maxDay - 120 - 365 * (k - 1); const rs = items.filter(i => i.d > lo && i.d <= hi); if (rs.length) evalRows(`season ${k} back`, rs); }
  // all leagues: innings and toss combos, every window
  const DA = [[st.inn === 2 ? '2nd inns' : '1st inns', i => i.inn === st.inn]]; if (toss !== null) DA.push([TOSSN[toss], i => i.toss === toss]);
  for (let m = 0; m < (1 << DA.length); m++) { const pick = DA.filter((_, i) => m & (1 << i)), base = allItems.filter(i => pick.every(p => p[1](i)));
    for (const [wn, wf, l10] of W(allMax)) evalRows('all ' + L.fmt + ' leagues' + pick.map(p => ' + ' + p[0]).join('') + (wn ? ' · ' + wn : ''), wf ? base.filter(wf) : base, l10); }
  const used = out.filter(o => o.under !== null && !o.small), noVotes = used.filter(o => o.under >= 0.65).length, yesVotes = used.filter(o => o.over / o.n >= 0.65).length;
  // fair line = median finish of past innings from this position (this league; all leagues if too few)
  const md = Math.max(...items.map(i => i.d));
  // fair line: tightest position match first; within it, the most recent window that has enough innings
  const wins = [items.filter(i => i.d > md - 120), items.filter(i => i.d > md - 120 - 730), items, allItems];
  const finB = (rows, band) => { const pr = rows.filter(i => i.b >= 0 && i.b <= band && i.sc != null); return pr.length >= 15 ? pr.map(i => i.sc).sort((x, y) => x - y) : null; };
  let fs = null; for (let band = 0; band < 3 && !fs; band++) for (const w of wins) { fs = finB(w, band); if (fs) break; }
  const fin = rows => { for (let band = 0; band < 3; band++) { const f = finB(rows, band); if (f) return f; } return null; };
  let pitchAdj = 0; if (fs && st.inn === 1 && GDv) { const ramp = Math.max(0, Math.min(1, (GDv.LAST * 0.75 - now) / (GDv.LAST * 0.45))); pitchAdj = GDv.dev * ramp * (c - now) / GDv.LAST; fs = fs.map(x => x + pitchAdj); }
  const fairPos = fs ? Math.round(fs[Math.floor(fs.length / 2)]) : null;
  const fa = fin(items) || fin(allItems), fairAll = fa ? fa[Math.floor(fa.length / 2)] : null;
  const pNoPos = fs ? fs.filter(x => x < lineNo).length / fs.length : null, pYesPos = fs ? fs.filter(x => x >= lineYes).length / fs.length : null;
  return { fairPos, fairAll, pitchAdj, GD: GDv, pNoPos, pYesPos, fairN: fs ? fs.length : 0, pos: `${st.runs}/${st.wkts} at ${now.toFixed(1)} (±${Math.round(tol0)} runs, ±1 wkt)`, out, used: used.length, noVotes, yesVotes, team: bat >= 0 ? X.t[bat] : '?', opp: opp >= 0 ? X.t[opp] : '?', venue: ven >= 0 ? X.v[ven] : '?', toss };
}


// ===== match winner: from this position (and this target when chasing), how often did the batting team win — every combination =====

// win % of the batting side at a given checkpoint state (score, wickets, target), from that league's past matches — cached
const _pw = {};
function pWinAt(LL, lk, inn, ci, sc, wk, tg) {
  const k = [lk, inn, ci, Math.round(sc / 3), wk, tg ? Math.round(tg / 4) : 0].join('|'); if (k in _pw) return _pw[k];
  const nc = LL.cps.length, RES = 6 + 2 * nc, TGT = RES + 1, tol = Math.max(8, 0.07 * sc), tolT = Math.max(8, 0.05 * (tg || 0));
  let p = null;
  for (const [f, wt] of [[1, 1], [1.8, 1], [2.8, 2]]) {
    const rs = LL.X.r.filter(r => r[4] === inn && r[RES] != null && r[6 + ci] != null && Math.abs(r[6 + ci] - sc) <= tol * f && Math.abs((r[6 + nc + ci] || 0) - wk) <= wt && (inn === 1 || (r[TGT] && Math.abs(r[TGT] - tg) <= tolT * f)));
    if (rs.length >= 8) { p = rs.filter(r => r[RES] === 1).length / rs.length; break; }
  }
  return (_pw[k] = p);
}
function winCheck(st, pageText, opt) {
  const L = T.P && T.P[st.pk]; if (!L || !L.X) return null;
  const X = L.X, nc = L.cps.length, RES = 6 + 2 * nc, TGT = RES + 1;
  const unit = L.fmt === 'Hundred' ? 5 : 6, now = st.balls / unit; if (now >= L.cps[nc - 1]) return null;
  const bat = findTeam(X, st.team), opp = findTeam(X, null, st.opp), ven = findVenue(X, pageText || '');
  const toss = tossFor(st, pageText, bat >= 0 ? X.t[bat] : '');
  const tol0 = Math.max(8, 0.07 * st.runs), tolT = Math.max(8, 0.05 * (st.target || 0));
  const mk = (LL, r) => { const rs = r[6 + 2 * LL.cps.length]; if (rs == null || r[4] !== st.inn) return null;
    let b = bandOf(histAtL(LL, r, now), st, tol0);
    if (b >= 0 && st.inn === 2) { const tg = r[7 + 2 * LL.cps.length]; if (!tg || !st.target) return null; const dt = Math.abs(tg - st.target); const bt = dt <= tolT ? 0 : dt <= tolT * 1.6 ? 1 : dt <= tolT * 2.5 ? 2 : -1; b = bt < 0 ? -1 : Math.max(b, bt); }
    const it = { d: r[0], t: r[1], o: r[2], v: r[3], toss: r[5], b, sc: rs, r, LL };
    if (st.inn === 2) it.tg = r[7 + 2 * LL.cps.length];
    return it; };
  const items = X.r.map(r => mk(L, r)).filter(Boolean).map(i => (i.lk = st.pk, i)), maxDay = X.r.reduce((m, r) => r[0] > m ? r[0] : m, 0);
  const ck = 'w|' + [st.pk, st.inn, st.balls, st.runs, st.wkts, st.target].join('|');
  if (!_allCache[ck]) { const all = []; for (const k in T.P) { const L2 = T.P[k]; if (!L2.X || L2.fmt !== L.fmt || L2.w !== L.w) continue; for (const r of L2.X.r) { if (r.length < 8 + 2 * L2.cps.length) continue; const it = mk(L2, r); if (it && it.b >= 0) { it.lk = k; all.push(it); } } } _allCache[ck] = all; }
  const allItems = _allCache[ck], allMax = allItems.reduce((m, i) => i.d > m ? i.d : m, maxDay);
  const out = [], seen = new Set();
  const evalRows = (name, rows, last10) => {
    let pr = [], band;
    for (band = 0; band < 3; band++) { pr = rows.filter(i => i.b >= 0 && i.b <= band); if (pr.length >= 5) break; }
    if (band === 3) band = 2;
    if (last10) pr = pr.sort((x, y) => x.d - y.d).slice(-10);
    if (!pr.length) { out.push({ name, n: 0, p: null }); return; }
    const sig = pr.map(i => i.d + ':' + i.t).sort().join(); if (seen.has(sig)) return; seen.add(sig);
    if (band > 0) name += ' [wider match]';
    const w = pr.filter(i => i.sc === 1).length, srt = pr.slice().sort((x, y) => x.d - y.d);
    let sw = null, swN = 0;
    if (opt && opt.odds > 1) { let hit = 0;
      for (const i of pr) { const cps2 = i.LL.cps, ci = cps2.findIndex(c => c >= now + 2); if (ci < 0) continue; const r = i.r, n2 = cps2.length, sc2 = r[6 + ci], wk2 = r[6 + n2 + ci]; if (sc2 == null) continue;
        const p2 = pWinAt(i.LL, i.lk, st.inn, ci, sc2, wk2 || 0, i.tg); if (p2 == null) continue; swN++;
        const pSide = opt.side === 'bat' ? p2 : 1 - p2; if (pSide > 0 && 1 / pSide <= opt.odds / 2) hit++; }
      if (swN) sw = hit / swN; }
    out.push({ name, n: pr.length, small: pr.length < 5, w, p: w / pr.length, recent: srt.slice(-8).map(i => i.sc ? 'W' : 'L').join(''), sw, swN });
  };
  const D = [];
  if (bat >= 0) D.push(['team', i => i.t === bat]);
  if (opp >= 0) D.push(['vs ' + X.t[opp], i => i.o === opp]);
  if (ven >= 0) D.push(['venue', i => i.v === ven]);
  if (toss !== null) D.push([TOSSN[toss], i => i.toss === toss]);
  // pitch: is this a high- or low-scoring match compared with this venue (target vs venue's 1st-innings average; 1st innings: score now vs venue's score at this point)
  let pitch = null;
  if (ven >= 0) {
    const vr = X.r.filter(r => r[3] === ven && r[4] === 1), med = a => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length >= 6 ? b[Math.floor(b.length / 2)] : null; };
    const cls = (v, m, g) => v == null || m == null ? null : v >= m + g ? 1 : v <= m - g ? -1 : 0;
    if (st.inn === 2) { const vm = med(vr.map(r => r[6 + nc - 1])); const c = cls(st.target - 1, vm, 10); if (c) { pitch = (c > 0 ? 'batting pitch' : 'bowling pitch') + ` (target ${st.target} vs venue avg ${vm})`; D.push([c > 0 ? 'high-scoring match' : 'low-scoring match', i => cls((i.tg || 0) - 1, vm, 10) === c]); } }
    else if (now >= 3) { const vm = med(vr.map(r => { const h = histAtL(L, r, now); return h && h.s; })); const c = cls(st.runs, vm, Math.max(6, 0.12 * (vm || 0))); if (c) { pitch = (c > 0 ? 'scoring above' : 'scoring below') + ` venue par (${st.runs} vs ${Math.round(vm)} at this point)`; D.push([c > 0 ? 'above venue par' : 'below venue par', i => { if (i.v !== ven) return false; const h = histAtL(L, i.r, now); return h && cls(h.s, vm, Math.max(6, 0.12 * vm)) === c; }]); } }
  }
  const W = md => [['', null, false], ['this season', i => i.d > md - 120, false], ['last 3 seasons', i => i.d > md - 120 - 730, false], ['last 10 from here', null, true]];
  const innN = st.inn === 2 ? 'chasing' : 'batting 1st';
  for (let m = 0; m < (1 << D.length); m++) { const pick = D.filter((_, i) => m & (1 << i)), base = items.filter(i => pick.every(p => p[1](i)));
    for (const [wn, wf, l10] of W(maxDay)) evalRows([innN, ...pick.map(p => p[0])].join(' + ') + (wn ? ' · ' + wn : ''), wf ? base.filter(wf) : base, l10); }
  for (let k = 1; k <= 12; k++) { const lo = maxDay - 120 - 365 * k, hi = maxDay - 120 - 365 * (k - 1); const rs = items.filter(i => i.d > lo && i.d <= hi); if (rs.length) evalRows(`${innN} · season ${k} back`, rs); }
  const DA = toss !== null ? [[TOSSN[toss], i => i.toss === toss]] : [];
  for (let m = 0; m < (1 << DA.length); m++) { const pick = DA.filter((_, i) => m & (1 << i)), base = allItems.filter(i => pick.every(p => p[1](i)));
    for (const [wn, wf, l10] of W(allMax)) evalRows('all ' + L.fmt + ' leagues + ' + innN + pick.map(p => ' + ' + p[0]).join('') + (wn ? ' · ' + wn : ''), wf ? base.filter(wf) : base, l10); }
  const used = out.filter(o => o.p !== null && !o.small);
  const ps = used.map(o => o.p).sort((a, b) => a - b), medPos = ps.length ? Math.min(0.97, Math.max(0.03, ps[Math.floor(ps.length / 2)])) : null;
  // TEAM STRENGTH: the position alone says how teams in general do from here; who is playing matters as much (Australia v Sri Lanka women).
  // Strength = each side's recent win rate (last 2 years) and head-to-head (last 6 years), combined with the position on the log-odds scale.
  let med = medPos, strength = null;
  if (medPos != null && bat >= 0 && opp >= 0) {
    const rate = (sel, since) => { let w = 0, n = 0; for (const r of X.r) { if (r[0] < since || r[RES] == null) continue; const s = sel(r); if (s == null) continue; n++; if (s) w++; } return { w, n }; };
    const fA = rate(r => r[1] === bat ? r[RES] === 1 : null, maxDay - 730), fB = rate(r => r[1] === opp ? r[RES] === 1 : null, maxDay - 730);
    const hs = r => r[1] === bat && r[2] === opp ? r[RES] === 1 : r[1] === opp && r[2] === bat ? r[RES] !== 1 : null; let h = rate(hs, maxDay - 2190), hAll = false; if (h.n < 5) { h = rate(hs, 0); hAll = true; }
    const ra = (fA.w + 1) / (fA.n + 2), rb = (fB.w + 1) / (fB.n + 2), pf = (ra * (1 - rb)) / (ra * (1 - rb) + rb * (1 - ra)), ph = (h.w + 1) / (h.n + 2);
    const hw = h.n >= 3 ? Math.min(0.6, h.n / 20) : 0, prior = Math.min(0.97, Math.max(0.03, (1 - hw) * pf + hw * ph));
    const lg = p => Math.log(p / (1 - p)), lo = lg(medPos) + (/^(ODI|T20I) /.test(st.pk || "") ? 0.6 : 0.3) * lg(prior);
    med = Math.min(0.97, Math.max(0.03, 1 / (1 + Math.exp(-lo))));
    strength = { prior, formA: fA, formB: fB, h2h: h, txt: `strength: ${X.t[bat]} won ${fA.w}/${fA.n}, ${X.t[opp]} won ${fB.w}/${fB.n} (last 2 yrs), head-to-head ${h.w}/${h.n} (${hAll ? 'all time' : '6 yrs'}) → ${Math.round(prior * 100)}% before the position` };
  }
  const nextCp = L.cps.find(c => c >= now + 2);
  return { pitch, nextCp, out, used, med, medPos, strength, team: bat >= 0 ? X.t[bat] : st.team, opp: opp >= 0 ? X.t[opp] : st.opp, pos: st.inn === 2 ? `${st.runs}/${st.wkts} at ${Math.floor(now)}.${Math.round((now%1)*6)} ov chasing ${st.target}` : `${st.runs}/${st.wkts} at ${Math.floor(now)}.${Math.round((now%1)*6)} ov batting 1st` };
}
// back now, lock later: lay the same team when its price has come in to the fair price — equal profit either way
function lockPlan(entry, fair) { if (!(entry > 1 && fair > 1 && fair < entry)) return null; return { at: +fair.toFixed(2), layStake: entry / fair, profit: entry / fair - 1 }; }

// ===== batter run line: from his current score, how often did he go on to the line — every combination =====
// Vegas sometimes names a batter's line with one word only ("Lachlan Runs" = Lachlan Shaw, 1 Jan): give it his full CREX name when that word is the first name or surname of exactly one batter at the crease; mem keeps the link while the page shows other names
function fullNames(players, batters, mem, mid) {
  const w = x => String(x || '').toLowerCase().trim().split(/\s+/);
  for (const p of players) { const one = w(p.name); if (one.length !== 1 || one[0].length < 3) continue; const k = mid + '|' + one[0];
    const hit = (batters || []).filter(b => { const a = w(b.name); return a.length > 1 && (a[0] === one[0] || a[a.length - 1] === one[0]); }); if (hit.length === 1) mem[k] = hit[0].name; else if (hit.length) continue;
    const n = mem[k], a = w(n); if (n && !players.some(q => { const c = w(q.name); return q !== p && c.length > 1 && c[c.length - 1] === a[a.length - 1] && c[0][0] === a[0][0]; })) p.name = n; }
  return players; }
function findPlayer(Bl, name, teamIdx) {
  const parts = name.trim().split(/\s+/), sur = parts[parts.length - 1].toLowerCase(), ini = parts[0][0].toLowerCase();
  const cands = Bl.p.map((p, i) => [p, i]).filter(([p]) => p.toLowerCase().split(' ').pop() === sur);
  if (!cands.length) return -1;
  const withIni = cands.filter(([p]) => p[0].toLowerCase() === ini);
  const pool = withIni.length ? withIni : cands;
  if (pool.length === 1 || teamIdx < 0) return pool[0][1];
  let best = pool[0][1], bc = -1;
  for (const [, i] of pool) { const c = Bl.r.filter(r => r[1] === i && r[2] === teamIdx).length; if (c > bc) { bc = c; best = i; } }
  return best;
}
function playerAngles(st, p, cur, form, pageText) {
  const Bl = T.B && T.B[st.pk];
  const rows = [];   // [name, innings rows {d, runs}, last10?]
  let cname = null;
  if (Bl) {
    const ti = Bl.t.findIndex(t => abbrMatch(st.team, t)), oi = Bl.t.findIndex(t => norm(t) && (norm(st.opp).includes(norm(t)) || norm(t).includes(norm(st.opp))));
    const pi = findPlayer(Bl, p.name, ti);
    if (pi >= 0) {
      cname = Bl.p[pi];
      const mine = Bl.r.filter(r => r[1] === pi), maxDay = Bl.r.reduce((m, r) => r[0] > m ? r[0] : m, 0);
      const vt = norm(pageText || ''); const teamWords = new Set(Bl.t.flatMap(n => norm(n).split(' ')));
      const venOk = r => norm(Bl.v[r[4]]).split(' ').filter(w => w.length >= 6 && !teamWords.has(w) && !/stadium|cricket|ground|international|association|academy|national|memorial|county/.test(w)).some(w => vt.includes(w));
      const toss = tossFor(st, pageText, ti >= 0 ? Bl.t[ti] : '');
      const vIx = findVenue({ t: Bl.t, v: Bl.v }, pageText || ''), venOk2 = r => vIx >= 0 ? r[4] === vIx : venOk(r);
      const PD = [[st.inn === 2 ? 'chasing' : 'batting 1st', r => r[5] === st.inn], ['venue', venOk2]];
      if (oi >= 0) PD.push(['vs ' + Bl.t[oi], r => r[3] === oi]);
      if (oi >= 0) { const SS = strongSides(st.pk), oS = SS.has(norm(Bl.t[oi])); if (SS.size) PD.push([oS ? 'vs strong sides' : 'vs weaker sides', r => SS.has(norm(Bl.t[r[3]])) === oS]); }
      if (toss !== null) PD.push([TOSSN[toss], r => r[8] === toss]);
      const W = [['', null, false], ['this season', r => r[0] > maxDay - 150, false], ['last 3 seasons', r => r[0] > maxDay - 150 - 730, false], ['last 10 from here', null, true]];
      for (let m = 0; m < (1 << PD.length); m++) { const pick = PD.filter((_, i) => m & (1 << i)), base = mine.filter(r => pick.every(x => x[1](r)));
        for (const [wn, wf, l10] of W) rows.push([[pick.map(x => x[0]).join(' + '), wn].filter(Boolean).join(' · ') || 'all, this league', wf ? base.filter(wf) : base, l10]); }
      for (let k = 1; k <= 12; k++) { const lo = maxDay - 150 - 365 * k, hi = maxDay - 150 - 365 * (k - 1); const rs = mine.filter(r => r[0] > lo && r[0] <= hi); if (rs.length) rows.push([`season ${k} back`, rs, false]); }
      // the same player in every other league we hold (same Cricsheet name)
      const other = [];
      for (const k in T.B) { const B2 = T.B[k]; if (B2 === Bl) continue; const i2 = B2.p.indexOf(cname); if (i2 >= 0) for (const r of B2.r) if (r[1] === i2) other.push(r); }
      if (other.length) { const allR = mine.concat(other), inn = r => r[5] === st.inn;
        rows.push(['all leagues', allR, false], ['all leagues + ' + (st.inn === 2 ? 'chasing' : 'batting 1st'), allR.filter(inn), false], ['all leagues · last 10 from here', allR, true], ['all leagues + ' + (st.inn === 2 ? 'chasing' : 'batting 1st') + ' · last 10 from here', allR.filter(inn), true]);
        if (toss !== null) rows.push(['all leagues + ' + TOSSN[toss], allR.filter(r => r[8] === toss), false], ['all leagues + ' + (st.inn === 2 ? 'chasing' : 'batting 1st') + ' + ' + TOSSN[toss], allR.filter(r => inn(r) && r[8] === toss), false]); }
      rows.forEach(x => { x[1] = x[1].map(r => ({ d: r[0], runs: r[6] })); });
    }
  }
  const fr = (form || []).map((f, i) => ({ d: -i, runs: f.runs }));
  rows.push(['CREX last 10 (all T20s)', fr.slice(0, 10), false], ['CREX last 5', fr.slice(0, 5), false], ['CREX last 20', fr.slice(0, 20), false]);
  const seen = new Set();
  const out = rows.map(([name, inns, l10]) => {
    let pool = inns.filter(r => r.runs >= cur).sort((x, y) => x.d - y.d);
    if (l10) pool = pool.slice(-10);
    if (!pool.length) return { name, n: 0, pYes: null };
    const sig = name.startsWith('CREX') ? name : pool.map(r => r.d + ':' + r.runs).join(); if (seen.has(sig)) return null; seen.add(sig);
    const rr = pool.map(r => r.runs), yes = rr.filter(r => r >= p.yes).length, under = rr.filter(r => r < p.no).length;
    return { name, n: rr.length, small: rr.length < 4, yes, under, pYes: yes / rr.length, list: rr.slice(-8) };
  }).filter(Boolean);
  const used = out.filter(o => o.pYes !== null && !o.small);
  return { out, used: used.length, yesVotes: used.filter(o => o.pYes >= 0.65).length, noVotes: used.filter(o => o.pYes <= 0.35).length, found: !!Bl, cname };
}


// ===== turn one CREX ball-by-ball match (getBallFeeds docs) into history rows for a league =====
function crexMatchRows(docs, cps) {
  const name = {}, inT = {};
  for (const d of docs) {
    if (d.type === 'o' && d.team != null) { inT[d.inning] = d.team; if (d.tfkey) name[d.tfkey] = d.team; }
    if ((d.type === 'tm' || d.type === 'tc' || d.type === 'ic2') && d.tf && d.n) name[d.tf] = d.n;
    if (d.type === 'ic2' && d.n && inT[d.inning] == null) inT[d.inning] = d.n;
  }
  const wc = docs.find(d => d.type === 'wc'); if (!wc || wc.dls) return null;            // only finished, full-length matches
  const to = docs.find(d => d.type === 'to');
  const balls = docs.filter(d => d.type === 'b' && typeof d.s === 'string' && /^\d+\/\d+$/.test(d.s) && d.o != null).sort((a, b) => a.id - b.id);
  if (!balls.length || inT[0] == null || inT[1] == null) return null;
  const day = Math.floor((Math.min(...balls.map(b => b.id)) + 5.5 * 3600e3) / 864e5) - 10957;   // days since 2000-01-01 (India time)
  const maxOv = cps[cps.length - 1], out = [], tot = {};
  for (const inn of [0, 1]) {
    const bl = balls.filter(b => b.inning === inn).map(b => { const [o, x] = String(b.o).split('.'); const [r, w] = b.s.split('/').map(Number); return { i: (+o) * 6 + (+(x || 0)), r, w }; });
    if (!bl.length) return null;
    const last = bl[bl.length - 1]; tot[inn] = last.r;
    const ended = last.w >= 10 || (inn === 1 && last.r > tot[0]) || last.i >= maxOv * 6;
    const at = c => { let h = null; for (const b of bl) if (b.i <= c * 6) h = b; if (bl.some(b => b.i >= c * 6)) return h; return ended ? last : null; };
    const sc = cps.map(c => { const h = at(c); return h ? h.r : null; }), wk = cps.map(c => { const h = at(c); return h ? h.w : null; });
    const team = inT[inn], opp = inT[1 - inn];
    let toss = 3; if (to && to.toss_team) { const tn = name[to.toss_team]; const bat = /bat/i.test(to.c || '') ; toss = tn === team ? (bat ? 0 : 1) : tn ? 2 : 3; }
    const wn = name[wc.winner]; const res = wn ? (wn === team ? 1 : 0) : null;
    // batters of this innings: everyone dismissed (wicket docs) + the two not out at the end (last over doc)
    const pl = [], seenP = new Set();
    for (const d of docs) if (d.type === 'w' && d.inning === inn && d.player) { const k = d.player.toLowerCase(); if (!seenP.has(k)) { seenP.add(k); pl.push({ name: d.player, runs: +d.r || 0, out: 1 }); } }
    const lo = docs.filter(d => d.type === 'o' && d.inning === inn).sort((a, b) => b.id - a.id)[0];
    if (lo) for (const [p, s] of [[lo.p1, lo.s1], [lo.p2, lo.s2]]) if (p && !pl.some(x => x.name.split(' ').pop().toLowerCase() === p.split(' ').pop().toLowerCase())) pl.push({ name: p, runs: parseInt(s) || 0, out: 0 });
    out.push({ day, team, opp, inn: inn + 1, toss, sc, wk, res, tgt: inn === 1 ? tot[0] + 1 : null, pl });
  }
  return out;
}

// ---- UI / live loop (browser only) ----
(function () {
  'use strict';
  if (window.top !== window.self) return;
  // Premium Cricket (and some exchanges) draw their markets inside a frame: the small "frame reader" script sends that frame's text here
  let frameTxt = '', frameAt = 0;
  window.addEventListener('message', e => { if (e.data && typeof e.data.cbFrame === 'string') { frameTxt = e.data.cbFrame; frameAt = Date.now(); } });
  const bodyText = () => ((document.body && document.body.innerText) || '') + (Date.now() - frameAt < 15000 ? '\n' + frameTxt : '');
  // works on every Vegas-type site: wake up only when the page shows session lines like "10 Over ADSW"
  const looksLikeMarket = () => { const t = bodyText(); return /fullMarket|market|event|match|premium|sport|cricket|game/i.test(location.href) && /Match Odds|Bookmaker|Fancy|Session|Min\/Max|Premium Cricket|Match Winner/i.test(t) || /Premium Cricket[\s\S]{0,3000}(Match Winner|Over\/Under)/i.test(t) || /\b\d{1,2}(?:\.\d)? Over [A-Z]{2,6}\b/.test(t) || /(1st|2nd) inn [^\n]{0,30} run\(/.test(t); };
  // ---- separate window: one dashboard for every match tab ----
  // Vegas rewrites the address (#/404), so also know the Dashboard window by its name
  function dashboard() {
    document.title = 'Cricket bot – all matches';
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111;color:#eee;font:13px/1.4 Arial;overflow:auto;padding:10px';
    document.body.appendChild(d); let seen = new Set(), ac;
    const beepD = () => { try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination); g.gain.value = 0.15; o.start(); o.stop(ac.currentTime + 0.35); } catch (e) { } };
    const col = l => l === 'green' ? '#1f6f2f' : l === 'amber' ? '#8a7300' : '#1c1c1c';
    const render = () => { let hub = {}, bets = []; try { hub = JSON.parse(GM_getValue('hub') || '{}'); bets = JSON.parse(GM_getValue('bets') || '[]'); } catch (e) { }
      const live = Object.entries(hub).filter(([, h]) => Date.now() - h.t < 120000).sort((a, b) => (b[1].calls || []).length - (a[1].calls || []).length);
      const tl = t => { const x = bets.filter(b => !voidBet(b) && (b.tier || 'all-in') === t && (b.res === 'won' || b.res === 'lost')), w = x.filter(b => b.res === 'won').length; return `won ${w}, lost ${x.length - w}`; };
      let html = `<div style="color:#9c9;font-size:11px">${GM_getValue('daily_summary') || 'daily history update: not run yet today'}</div><div style="font-size:16px;margin-bottom:6px"><b>Cricket bot – all matches</b> <span style="color:#9cf">${live.length} match tab${live.length === 1 ? '' : 's'} running · ALL-IN: ${tl('all-in')} · GOOD BET: ${tl('good')}</span></div>`;
      if (!live.length) html += '<div style="color:#aaa">No match tabs running. Open each match on Vegas in its own tab (the bot panel must be showing there).</div>';
      for (const [k, h] of live) { const ag = Date.now() - h.t > 20000 ? ` <span style="color:#f88">(no update for ${Math.round((Date.now() - h.t) / 1000)}s – open that tab once)</span>` : '';
        html += `<div style="border:1px solid #333;border-radius:6px;margin:6px 0;padding:6px"><div style="font-size:14px"><b>${h.title || k}</b>${ag}</div><div style="color:#9cf;font-size:11px">${h.status || ''}</div>` +
          (h.rows || []).map(r => `<div style="background:${col(r.lvl)};padding:2px 4px;margin:2px 0;border-radius:4px">${r.t}</div>`).join('') + '</div>';
        for (const c of h.calls || []) { const key = k + '|' + c.split('·')[0]; if (!seen.has(key)) { seen.add(key); beepD(); } } }
      // Reports: full list of calls, only when asked
      html += `<div style="margin-top:8px"><button id="cb_rep" style="padding:4px 10px">${showRep ? 'Hide report' : 'Reports'}</button></div>`;
      if (showRep) { const rs = bets.slice().reverse();
        html += '<table style="border-collapse:collapse;margin-top:6px;font-size:12px"><tr style="color:#9cf"><td>result</td><td>tier</td><td>league</td><td>call</td><td>line</td><td>fair</td><td>final</td><td>when</td></tr>' +
          rs.map(b => `<tr style="border-top:1px solid #333"><td>${b.res === 'won' ? '✅' : b.res === 'lost' ? '❌' : b.res === 'missed' ? '·' : '⏳'}</td><td style="color:${(b.tier || 'all-in') === 'good' ? '#dc3' : '#5d5'}">${(b.tier || 'all-in') === 'good' ? 'GOOD' : 'ALL-IN'}</td><td>${b.pk || ''}</td><td>${b.label} ${b.side || ''}</td><td>${b.line || (b.odds ? '@ ' + b.odds : '')}</td><td>${b.fair ?? ''}</td><td>${b.final ?? ''}</td><td>${(b.t || '').slice(0, 16).replace('T', ' ')}</td></tr>`).join('') + '</table>'; }
      d.innerHTML = html; const rb = document.getElementById('cb_rep'); if (rb) rb.onclick = () => { showRep = !showRep; render(); }; };
    let showRep = false;
    render(); setInterval(render, 2000); setInterval(() => GM_setValue('pulse', Date.now()), 2500);  // keeps every hidden match tab checking
    if (typeof GM_addValueChangeListener === 'function') GM_addValueChangeListener('hub', () => render());
  }
  // ===== daily history update: add every finished match of this league since the built-in data ends, straight from CREX ball-by-ball =====
  const SERIES = {"IPL": "indian-premier-league-2026-1PW", "BBL": "big-bash-league-2025-26-1VD", "WBBL": "womens-big-bash-league-2026-2KG", "BPL": "bangladesh-premier-league-2025-26-1ZC", "CPL": "caribbean-premier-league-2025-1QO", "PSL": "pakistan-super-league-2026-2BK", "LPL": "lanka-premier-league-2026-1SY", "ILT20": "international-league-t20-2026-2GZ", "Syed Mushtaq Ali Trophy": "syed-mushtaq-ali-trophy-elite-2026-2K9", "SA20": "sa20-league-2025-26-1QU", "Major League Cricket": "major-league-cricket-2026-1YH", "CSA T20 Challenge": "csa-t20-challenge-2025-1ZE", "T20 Blast Women": "t20-blast-women-2025-1TV", "Women's Premier League": "womens-premier-league-2026-21I", "Women's CPL": "womens-caribbean-premier-league-2025-1UZ", "Nepal Premier League": "nepal-premier-league-2026-2LV", "Global T20 Canada": "global-t20-canada-2026-2O5", "Oman D20": "oman-d20-league-2025-26-28P", "Shpageeza": "shpageeza-cricket-league-2026-2K2", "Pakistan National T20": "pakistan-national-t20-2026-2EX", "Legends League": "legends-league-cricket-2026-2F1", "Champions T20 Cup": "champions-t20-cup-2024-1NO", "U19 Women's T20 World Cup": "u19-womens-t20-world-cup-2025-1NR", "Tamil Nadu PL": "tamil-nadu-premier-league-2026-2CX", "Kerala Cricket League": "kerala-cricket-league-t20-2026-2JO", "Mumbai T20": "mumbai-t20-league-2026-2C5", "Navi Mumbai PL": "navi-mumbai-premier-league-t20-2026-2GY", "Saurashtra Pro T20": "saurashtra-pro-t20-league-2025-1UL", "Bengal T20": "bengal-t20-league-2026-2EH", "Andhra Premier League": "andhra-premier-league-2026-2HM", "Uttarakhand Premier League": "uttarakhand-premier-league-2026-2N8", "Abu Dhabi T10": "abu-dhabi-t10-league-2026-2IO", "European Cricket League": "european-cricket-league-2025-1R4", "National Cricket T10": "national-cricket-t10-league-2025-1Y5", "Vincy Premier T10": "vincy-premier-t10-league-2025-1RJ", "Super Smash Men": "super-smash-2025-26-1XN", "Super Smash Women": "womens-super-smash-2025-26-1XM", "T20 Blast Men": "t20-blast-2025-1PJ", "Maharaja Trophy": "maharaja-t20-trophy-2026-2E3", "UP T20": "uttar-pradesh-t20-league-2026-2J2", "Delhi Premier League": "delhi-premier-t20-league-2026-2E4", "Delhi Premier League Women": "womens-delhi-premier-league-2026-2L9", "Emerging Asia Cup": "mens-asia-cup-rising-stars-2026-2O8"};
  const FEED = 'https://content.crickapi.com/commentary/v1/getBallFeeds';
  const FEED_H = { 'Version': '96.0.0', 'cc': 'IN', 'authorization': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCIsImV4cGlyZXNJbiI6IjM2NWQifQ.eyJ0aW1lIjoxNjYwMDQ2NjIwMDAwfQ.bTEmMWlR7hLRUHxPPq6-1TP7cuuW7m6sZ9jcdbYzLRA', 'Accept': 'application/json, text/plain, */*', 'Content-Type': 'application/json' };
  const FILT = { highlights: false, overs: false, wickets: false, sixes: false, fours: false, firstInning: false, secondInning: false, milestones: false, thirdInning: false, fourthInning: false };
  const gpost = (url, body) => new Promise((res, rej) => GM_xmlhttpRequest({ method: 'POST', url, headers: FEED_H, data: body, timeout: 15000, onload: r => { try { res(r.status === 200 ? JSON.parse(r.responseText) : null); } catch (e) { res(null); } }, onerror: () => res(null), ontimeout: () => res(null) }));
  const docIds = (o, out = []) => { if (o && typeof o === 'object') for (const k in o) { const v = o[k]; if (typeof v === 'number' && v > 1e12 && v < 3e12) out.push(v); else if (typeof v === 'string' && /^\d{13}$/.test(v)) out.push(+v); else docIds(v, out); } return out; };
  const bigArray = (o, best = null) => { if (Array.isArray(o)) { if (o.length && typeof o[0] === 'object' && (!best || o.length > best.length)) best = o; o.forEach(x => { best = bigArray(x, best); }); } else if (o && typeof o === 'object') for (const k in o) best = bigArray(o[k], best); return best; };
  async function matchDocs(key) {
    const docs = [], seen = new Set(); let last = null;
    for (let p = 0; p < 80; p++) {
      const j = await gpost(FEED, JSON.stringify({ matchKey: key, lastDocId: last, filters: last == null ? {} : FILT, lang: 'en' })); if (!j) break;
      const arr = bigArray(j) || []; const fresh = arr.filter(d => d && d.id && !seen.has(d.id)); if (!fresh.length) break;
      fresh.forEach(d => { seen.add(d.id); docs.push(d); });
      const ids = docIds(arr).filter(x => x !== last); if (!ids.length) break; const nx = Math.min(...ids); if (nx === last) break; last = nx;
    }
    return docs;
  }
  // ===== BOWLERS (user, 31 Dec): who are the bowling side's main bowlers this season, and is one of them missing today? A warning only: the % is not changed (no old bowler data to test it on) =====
  // CREX match info lists the playing XI (tp) and everyone left out (tb) after the toss, plus both sides' last 5 matches (t1f / t2f); each of those gives its bowling figures from the overs feed (5 small reads, kept)
  const BW = {}, crexKey = u => String(u || '').split('?')[0].split('#')[0].replace(/\/(match-[a-z]+|scorecard|live|info|commentary)\/?$/, '').split('-').pop();
  const pfKeys = x => String(x || '').split(/[/-]/).map(y => y.split('.')[0]).filter(Boolean);
  const formMatches = f => String(f || '').split('|').map(x => x.split('&')).map(x => ({ key: x[2], ser: x[3], a: x[4], b: x[5] })).filter(x => x.key && x.a && x.b);
  async function matchBowl(key) {
    let C = {}; try { C = JSON.parse(GM_getValue('bwlog') || '{}'); } catch (e) { } if (C[key]) return C[key];
    const seen = new Map(); let last = null, inn2 = false;
    for (let p = 0; p < 20; p++) { const j = await gpost(FEED, JSON.stringify({ matchKey: key, lastDocId: last, filters: Object.assign({}, FILT, { overs: true }), lang: 'en' })); if (!j) return null; const arr = bigArray(j) || [], fresh = arr.filter(d => d && d.id && !seen.has(d.type + d.id)); if (!fresh.length) break; fresh.forEach(d => seen.set(d.type + d.id, d)); const nx = Math.min(...arr.map(d => +d.id).filter(Boolean)); if (!nx || nx === last) break; last = nx; }
    const best = {}; for (const d of seen.values()) { if (d.type !== 'o' || !d.bowler || !d.bf) continue; const m = String(d.bd || '').match(/^(\d+)-(\d+)\((\d+)(?:\.(\d))?\)/); if (!m) continue; const b = +m[3] * 6 + +(m[4] || 0), k = d.inning + '|' + d.bf; if (!best[k] || b > best[k][5]) best[k] = [d.bowl_tfkey, d.bf, d.bowler, +m[1], +m[2], b]; if (d.inning === 1) inn2 = true; }
    const out = Object.values(best); if (!out.length) return null;
    if (inn2) { try { C = JSON.parse(GM_getValue('bwlog') || '{}'); } catch (e) { C = {}; } C[key] = out; const ks = Object.keys(C); if (ks.length > 200) ks.slice(0, ks.length - 200).forEach(k => delete C[k]); GM_setValue('bwlog', JSON.stringify(C)); }
    return out;
  }
  async function loadBowl(url) {
    const key = crexKey(url); if (!key) return null; const w = BW[key] || (BW[key] = { at: 0, busy: 0, xi: null, teams: null, hist: null }); if (w.busy || Date.now() - w.at < (w.xi && w.hist ? 30 * 60e3 : 60e3)) return w; w.busy = 1; w.at = Date.now();
    try { const j = await (await fetch('https://api.goscorer.com/api/v3/getIV4?key=' + encodeURIComponent(key))).json(); if (!j || !j.t) return w; w.teams = String(j.t).split('-'); const xi = pfKeys(j.tp); w.xi = xi.length >= 20 ? new Set(xi) : null; w.out = new Set(pfKeys(j.tb));
      if (!w.hist) { const H = {}; for (const [i, f] of [[0, j.t1f], [1, j.t2f]]) { let L = formMatches(f).filter(x => x.key !== key); const same = L.filter(x => x.ser === j.s); if (same.length >= 2) L = same; H[w.teams[i]] = []; for (const m of L.slice(-5).reverse()) { const b = await matchBowl(m.key); if (b) H[w.teams[i]].push(b.filter(x => x[0] === w.teams[i])); } } if (Object.values(H).some(x => x.length)) w.hist = H; }
    } catch (e) { w.err = 1; } finally { w.busy = 0; }
    return w;
  }
  function teamKeys(html) { const o = {}, t = String(html || '').replace(/&q;|&quot;/g, '"').replace(/&s;/g, "'").replace(/&a;/g, '&'); for (const m of t.matchAll(/"team[12]":\{"name":"([^"]+)","fkey":"([^"]+)"/g)) o[m[2]] = m[1]; for (const m of t.matchAll(/"team[12]":\{"fkey":"([^"]+)","name":"([^"]+)"/g)) o[m[1]] = m[2]; return o; }
  // ===== BET CHECK (user, 31 Dec: "when it shows a good bet I want to know the bot checked every aspect") =====
  // MUST-PASS checks: one failure (or no answer yet) holds the bet back. LOOKED-AT checks: named on the bet when they could not be done.
  const V2 = {};
  async function secondScore(url) { const key = crexKey(url); if (!key) return; const w = V2[key] || (V2[key] = { at: 0 }); if (w.busy || Date.now() - w.at < 12e3) return; w.busy = 1; w.at = Date.now();
    try { const j = await gpost(FEED, JSON.stringify({ matchKey: key, lastDocId: null, filters: {}, lang: 'en' })); const D = (bigArray(j) || []).filter(d => d && (d.type === 'b' || d.type === 'o') && /^\d+\/\d+$/.test(d.s || '')).sort((a, b) => b.id - a.id)[0]; if (D) { const [a, b] = D.s.split('/').map(Number); w.runs = a; w.wkts = b; w.inn = D.inning + 1; w.ok = Date.now(); } } finally { w.busy = 0; } }
  const pageStrip = html => { const m = String(html || '').replace(/&q;|&quot;/g, '"').match(/"stripInput":(\{[^{}]*\})/); if (!m) return null; try { return JSON.parse(m[1]); } catch (e) { return null; } };
  const sameSide = (a, b) => { const nw = z => String(z || '').replace(/\b(women|w)\b/gi, ' ').replace(/\s+/g, ' ').trim(); a = nw(a); b = nw(b); const x = norm(a), y = norm(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x) || !!abbrMatch(a, b) || !!abbrMatch(b, a)); };
  function betCheck(c) {   // c: {bet, st, vTeams, vWomen, crexTeams, strip, age, v2, line, venue, days, hist, season, bowl, form}
    const must = [], look = [], M = (n, ok, why) => must.push({ n, ok, why }), K = (n, ok, why) => look.push({ n, ok, why }), { bet: b, st } = c;
    { const A = c.crexTeams, B = (c.vTeams || []).slice(0, 2); M('same two teams on Vegas and CREX', A.length === 2 && B.length === 2 ? (sameSide(A[0], B[0]) && sameSide(A[1], B[1])) || (sameSide(A[0], B[1]) && sameSide(A[1], B[0])) : null, A.length === 2 && B.length === 2 ? `Vegas ${B.join(' v ')}, CREX ${A.join(' v ')}` : 'team names not read'); }
    M('men / women match', c.vWomen === !!st.women || c.crexTeams.some(x => /women/i.test(x)) === !!c.vWomen, 'men and women mixed up');
    M('full-length match (no rain cut)', c.strip ? !c.strip.revised && !c.strip.oversReduced : null, c.strip ? 'overs were cut: the history does not fit' : 'could not read the match length');
    M('score is live', c.age <= 45e3, `score is ${Math.round(c.age / 1000)} seconds old`);
    M('score confirmed by ball-by-ball', c.v2 && c.v2.ok && Date.now() - c.v2.ok < 45e3 ? c.v2.inn === st.inn && c.v2.wkts === st.wkts && Math.abs(c.v2.runs - st.runs) <= 7 : null, c.v2 && c.v2.ok ? `page ${st.runs}/${st.wkts}, ball-by-ball ${c.v2.runs}/${c.v2.wkts}` : 'waiting for the second score');
    if (!c.line) { if (b.type !== 'match') M('Vegas line open and sensible', false, 'the line is no longer on the page'); } else M('Vegas line open and sensible', c.line.status === 'open' && c.line.yes >= c.line.no && c.line.yes - c.line.no <= 8 && c.line.no > c.line.cur, c.line.status !== 'open' ? 'line is ' + c.line.status : `line ${c.line.no}/${c.line.yes} looks wrong`);
    if (b.type === 'session' && b.side !== 'BOTH' && b.p != null && b.e != null && b.e - st.balls >= 30) M('line fits the overs left', b.p < 0.97, `${b.side} ${b.line} looks ${Math.round(b.p * 100)}% sure with ${Math.round((b.e - st.balls) / 6)} overs left, so the line was probably read wrongly`);
    if (b.type === 'player') M("batter's own score is live", !st.fb, 'the page with his score is late');
    if (b.type === 'player') M('batter is at the crease', !!c.batter, `${b.name} is not batting now`);
    if (c.lag != null) M('score has caught up with the line', c.lag < 4, `the line moved ${c.lag} but the score is still the old one: wait for the ball to show`);
    M('match history found', c.hist >= 80, `only ${c.hist} past innings`);
    K('ground', !!c.venue, 'ground not recognised');
    K('history up to date', c.days <= 14, `last stored match is ${c.days} days old`);
    if (b.type === 'session') K("batting side's scores this season", c.season >= 2, `only ${c.season} full match${c.season === 1 ? '' : 'es'} this season`);
    if (b.type === 'player') K("batter's recent innings on CREX", c.form >= 5, `only ${c.form} innings`);
    K('main bowlers', c.bowl.list, 'bowling figures not found'); K('playing XI', c.bowl.xi, 'not published on CREX');
    const bad = must.filter(x => x.ok !== true), miss = look.filter(x => !x.ok);
    return { hold: bad.length > 0, wait: bad.length > 0 && bad.every(x => x.ok == null), bad, miss, done: must.length + look.length - bad.length - miss.length, all: must.length + look.length, must, look }; }
  // main bowlers: bowled in at least half of these matches and nearly their full overs; best first (wickets, then runs an over)
  function mainBowlers(w, tf, maxOv) { const M = (w.hist && w.hist[tf]) || [], P = {}; M.forEach(m => m.forEach(([, k, n, wk, rn, b]) => { const x = P[k] || (P[k] = { k, n, g: 0, wk: 0, rn: 0, b: 0, figs: [] }); x.g++; x.wk += wk; x.rn += rn; x.b += b; x.figs.push(wk + '-' + rn + (b < maxOv * 6 ? ` (${Math.floor(b / 6)}${b % 6 ? '.' + b % 6 : ''})` : '')); }));
    return { n: M.length, list: Object.values(P).filter(x => x.g >= Math.max(1, Math.ceil(M.length / 2)) && x.b / x.g >= maxOv * 6 * 0.6).sort((a, b) => b.wk / b.g - a.wk / a.g || a.rn / a.b - b.rn / b.b).slice(0, 6).map(x => Object.assign(x, { missing: !!w.xi && !w.xi.has(x.k) })) }; }
  // live bowling figures and power surge from the ball-by-ball feed (one small read every 40 s, only from the 12th over of a first innings)
  const LF = { key: '', m: new Map(), at: 0, busy: 0 };
  async function liveFeed(url, inn) { const key = String(url || '').split('?')[0].split('#')[0].replace(/\/(match-scorecard|scorecard|live|info|match-info|commentary)\/?$/, '').split('-').pop(); if (!key || LF.busy || (LF.key === key && Date.now() - LF.at < 40e3)) return; LF.busy = 1; if (LF.key !== key) { LF.key = key; LF.m = new Map(); } LF.at = Date.now();
    try { let last = null; for (let p = 0; p < 25; p++) { const j = await gpost(FEED, JSON.stringify({ matchKey: key, lastDocId: last, filters: last == null ? {} : FILT, lang: 'en' })); if (!j) break; const arr = bigArray(j) || [], fresh = arr.filter(d => d && d.id && !LF.m.has(d.type + d.id)); if (!fresh.length) break; fresh.forEach(d => LF.m.set(d.type + d.id, d)); const ids = docIds(arr).filter(x => x !== last); if (!ids.length) break; const nx = Math.min(...ids); if (nx === last) break; last = nx; } } finally { LF.busy = 0; } }
  function feedInfo(inn, maxOv, surgeLeague) { const D = [...LF.m.values()].filter(d => d.inning === inn - 1), bw = {}; D.filter(d => d.type === 'o' && d.bowler && /^\d+-\d+\(/.test(d.bd || '')).sort((a, b) => a.id - b.id).forEach(d => { const m = d.bd.match(/^(\d+)-(\d+)\((\d+)/); bw[d.bowler] = { n: d.bowler, fig: d.bd, r: +m[2], o: +m[3], left: maxOv - +m[3] }; });
    const q = Object.values(bw).filter(x => x.o >= 2).sort((a, b) => a.r / a.o - b.r / b.o); let surge = 0;
    if (surgeLeague && D.length) { const s = D.find(d => /power surge has been activated|power surge (?:is )?taken|activated the power surge/i.test(JSON.stringify(d))); if (!s) surge = 12; else surge = Math.max(0, 12 - new Set(D.filter(d => d.type === 'b' && d.id > s.id).map(d => String(d.o))).size); }
    return { best: q[0] || null, surge }; }
  function mergeRows(pk, rows) { const L = T.P[pk]; if (!L || !L.X) return 0; const X = L.X; let n = 0; rows = cleanRows(pk, X.t, rows); rows.forEach(r => { r.venue = canonVen(X.v, r.venue); });
    const have = new Set(X.r.map(r => r[0] + '|' + X.t[r[1]] + '|' + r[4]));
    const ti = t => { let i = X.t.indexOf(t); if (i < 0) { X.t.push(t); i = X.t.length - 1; } return i; }; const vix = n => { let i = X.v.indexOf(n || ''); if (i < 0) { X.v.push(n || ''); i = X.v.length - 1; } return i; };
    for (const r of rows) { if (have.has(r.day + '|' + r.team + '|' + r.inn) || have.has((r.day - 1) + '|' + r.team + '|' + r.inn) || have.has((r.day + 1) + '|' + r.team + '|' + r.inn)) continue;
      X.r.push([r.day, ti(r.team), ti(r.opp), vix(r.venue), r.inn, r.toss].concat(r.sc, r.wk, [r.res, r.tgt])); have.add(r.day + '|' + r.team + '|' + r.inn); n++; }
    if (n) { for (const k in _allCache) delete _allCache[k]; for (const k in _pw) delete _pw[k]; }
    return n; }
  // on start: put everything already fetched back into the history
  const BUILT_MAX = {}; for (const pk of ['ODI Men', 'ODI Women', 'T20I Men', 'T20I Women']) if (T.P[pk] && T.P[pk].X) { let m = 0; for (const r of T.P[pk].X.r) if (r[0] > m) m = r[0]; BUILT_MAX[pk] = m; }
  for (const pk in T.P) { try { const c = JSON.parse(GM_getValue('upd_' + pk) || 'null'); if (c && c.rows) { mergeRows(pk, c.rows); mergePlayers(pk, c.rows); } } catch (e) { } }
  const updRun = {};
  async function updateLeague(pk, force) {
    const L = T.P[pk]; if (!L || !L.X || !SERIES[pk] || L.fmt === 'Hundred' || updRun[pk]) return;
    let c = {}; try { c = JSON.parse(GM_getValue('upd_' + pk) || '{}'); } catch (e) { }
    if (!force && c.at && Date.now() - c.at < 3 * 3600e3) { upd.txt = c.txt || ''; return; }           // at most every 3 hours per league
    updRun[pk] = 1; c.done = c.done || {}; c.rows = c.rows || []; let added = 0;
    try {
      // newest season: the built-in one, or a newer one CREX lists for the same league
      let ser = SERIES[pk]; const pre = ser.replace(/-20\d\d.*$/, '');
      try { const home = await homePage(); for (const l of home.match(/\/series\/[a-z0-9-]+/gi) || []) { const sl = l.slice(8); if (sl.startsWith(pre + '-') && sl.replace(/[^0-9]/g, '').slice(0, 6) > ser.replace(/[^0-9]/g, '').slice(0, 6)) ser = sl; } } catch (e) { }
      const html = await gxa('https://crex.com/series/' + ser + '/matches');
      // newest matches first (by match number in the link); stop once we reach matches the built-in history already has
      const links = [...new Set(html.match(/\/cricket-live-score\/[a-z0-9-]+/gi) || [])];
      const num = l => +((l.match(/-(\d+)(?:st|nd|rd|th)-/) || [])[1] || 0);
      const linkOf = {}; links.forEach(l => { linkOf[l.split('-').pop()] = l; });
      const order = links.map((l, i) => ({ k: l.split('-').pop(), n: num(l), i })).sort((a, b) => (b.n - a.n) || (b.i - a.i));
      const keys = order.map(x => x.k).filter(k => !c.done[k]);
      if (!links.length) upd.txt = `couldn't list ${pk} matches on CREX`;
      const cps = L.cps, maxDay = L.X.r.reduce((m, r) => r[0] > m ? r[0] : m, 0);
      let fetched = 0;
      for (let q = 0; q < keys.length && fetched < (force ? 60 : 15); q++) { const k = keys[q];
        upd.txt = `updating ${pk} history from CREX… (${fetched + 1})`;
        const first = await gpost(FEED, JSON.stringify({ matchKey: k, lastDocId: null, filters: {}, lang: 'en' })); fetched++;
        const fa = (first && bigArray(first)) || []; const ids = docIds(fa); if (!ids.length) continue;
        const d0 = Math.floor((Math.max(...ids) + 5.5 * 3600e3) / 864e5) - 10957;
        if (fa.some(d => d.type === 'wc') && d0 <= maxDay - 1) { keys.slice(q).forEach(x => { c.done[x] = 1; }); break; }   // already in the built-in history
        const docs = await matchDocs(k); if (!docs.length) continue;
        if (!docs.some(d => d.type === 'wc')) continue;                 // not finished yet (or not started): try again next time
        const rows = crexMatchRows(docs, cps); c.done[k] = 1;
        if (rows) { const vn = await matchVenue(linkOf[k]); rows.forEach(r => { r.venue = vn; }); c.rows.push(...rows); added += mergeRows(pk, rows) / 2; mergePlayers(pk, rows); }
      }
      const last = c.rows.length ? Math.max(...c.rows.map(r => r.day)) : maxDay;
      c.txt = `history up to ${new Date((last + 10957) * 864e5).toISOString().slice(0, 10)}${c.rows.length ? ' (' + c.rows.length / 2 + ' new matches from CREX)' : ''}`;
      c.at = Date.now(); GM_setValue('upd_' + pk, JSON.stringify(c)); upd.txt = c.txt + (added ? ` · +${added} today` : '');
    } catch (e) { upd.txt = (e && e.message) ? 'history update failed: ' + e.message : ''; } finally { delete updRun[pk]; }
  }
  const upd = { txt: '' };

  const venueOf = h => ((h || '').match(/"location"\s*:\s*\{[^}]*?"name"\s*:\s*"([^"]+)"/) || [])[1] || '';
  async function matchVenue(link) { try { return venueOf(await gxa('https://crex.com' + link)); } catch (e) { return ''; } }
  function gxa(url) { return new Promise((res, rej) => GM_xmlhttpRequest({ method: 'GET', url, onload: r => res(r.responseText), onerror: rej, ontimeout: rej, timeout: 15000 })); }
  let homeC = null; const homePage = async () => { if (!homeC || Date.now() - homeC.t > 3600e3) homeC = { t: Date.now(), h: await gxa('https://crex.com/') }; return homeC.h; };
  // every morning (from 6 am), in whatever page Chrome opens first: bring EVERY league's history up to yesterday — no match needs to be open
  const dayKey = () => { const d = new Date(); if (d.getHours() < 6) d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  // ===== internationals (ODI / T20I, men + women): every series CREX lists on its front page, live page and the national teams' pages =====
  const NOT_INTL = /premier-league|super-league|big-bash|\bleague\b|-league-|t20-blast|smash|hundred|ranji|duleep|hazare|mushtaq|deodhar|county|plunket|sheffield|marsh-cup|u-?19|under-19|-a-tour|tour-of-[a-z-]+-a-|a-team|lions|emerging|legends|masters|academy|t10|sixty|-xi-|warm-?up|practice|unofficial|youth|-ncl-|trophy-elite|csa-|super-50|national-t20|cup-of-nations-a/i;
  async function intlUpdate(force) {
    const g = 'intl_upd'; let c = {}; try { c = JSON.parse(GM_getValue(g) || '{}'); } catch (e) { }
    if (!force && c.at && Date.now() - c.at < 3 * 3600e3) return; c.done = c.done || {}; c.teams = c.teams || []; c.at = Date.now(); GM_setValue(g, JSON.stringify(c));
    const series = new Set(), addSer = h => { for (const l of (h || '').match(/\/series\/[a-z0-9-]+/gi) || []) { const s = l.slice(8); if (!NOT_INTL.test(s)) series.add(s); } };
    try { addSer(await homePage()); } catch (e) { }
    try { addSer(await gxa('https://crex.com/cricket-live-score')); } catch (e) { }
    for (const tl of c.teams.slice(0, 30)) { try { const h = await gxa('https://crex.com' + tl + '/matches'); const ss = (h.match(/\/series\/[a-z0-9-]+/gi) || []).slice(0, 8); addSer(ss.join(' ')); } catch (e) { } }
    const today = Math.floor((Date.now() + 5.5 * 3600e3) / 864e5) - 10957; let fetched = 0, added = 0;
    for (const ser of series) { if (fetched >= 40) break; let html = ''; try { html = await gxa('https://crex.com/series/' + ser + '/matches'); } catch (e) { continue; }
      for (const tl of new Set(html.match(/\/team\/[a-z0-9-]+/gi) || [])) if (!/-a$|-a-|u-?19|lions|emerging|xi$/i.test(tl) && !c.teams.includes(tl)) c.teams.push(tl);   // remember national sides for tomorrow
      for (const l of new Set(html.match(/\/cricket-live-score\/[a-z0-9-]+/gi) || [])) { if (fetched >= 40) break; const key = l.split('-').pop(); if (c.done[key]) continue;
        const ms = l.slice(20), teams = (ms.match(/^(.+?)-vs-(.+?)-\d+(?:st|nd|rd|th|only)-/) || []).slice(1);
        const fm = /-odi-/i.test(ms) ? 'ODI' : /-t20i-/i.test(ms) || (/-t20-/i.test(ms) && teams.length === 2 && ms.includes('-tour-of-')) ? 'T20I' : null;   // "-t20-" alone is a club league
        if (!fm || teams.length < 2 || teams.some(t => /-a$|-l$|u19|-xi$/.test(t))) { c.done[key] = 1; continue; }
        const women = /women|wmn/i.test(ser + ms) || teams.every(t => /w$/.test(t)), pk = fm + (women ? ' Women' : ' Men'), L = T.P[pk]; if (!L || !L.X) { c.done[key] = 1; continue; }
        upd.txt = `updating ${pk} history from CREX… (${fetched + 1})`; fetched++;
        const first = await gpost(FEED, JSON.stringify({ matchKey: key, lastDocId: null, filters: {}, lang: 'en' }));
        const fa = (first && bigArray(first)) || [], ids = docIds(fa); if (!ids.length) continue;
        const d0 = Math.floor((Math.max(...ids) + 5.5 * 3600e3) / 864e5) - 10957;
        if (d0 <= (BUILT_MAX[pk] || 0) - 1 || d0 < today - 400) { if (fa.some(d => d.type === 'wc')) c.done[key] = 1; continue; }   // already in the built-in history
        const docs = await matchDocs(key); if (!docs.length || !docs.some(d => d.type === 'wc')) continue;   // not finished: next time
        const rows = crexMatchRows(docs, L.cps); c.done[key] = 1;
        if (rows) { const vn = await matchVenue(l); rows.forEach(r => { r.venue = vn; });
          let u2 = {}; try { u2 = JSON.parse(GM_getValue('upd_' + pk) || '{}'); } catch (e) { } u2.rows = (u2.rows || []).concat(rows); u2.done = u2.done || {}; u2.done[key] = 1;
          GM_setValue('upd_' + pk, JSON.stringify(u2)); added += mergeRows(pk, rows) / 2; mergePlayers(pk, rows); }
        GM_setValue(g, JSON.stringify(c)); } }
    c.txt = `internationals: +${added} matches from CREX`; GM_setValue(g, JSON.stringify(c)); if (added) upd.txt = c.txt;
    return added;
  }
  try { window.cbIntl = intlUpdate; } catch (e) { }
  async function dailyAll() {
    if (window.top !== window.self || GM_getValue('daily_done') === dayKey()) return;
    if (Date.now() - (+GM_getValue('daily_lock') || 0) < 20 * 60e3) return;          // another tab is already doing it
    GM_setValue('daily_lock', String(Date.now()));
    let n0 = 0, n1 = 0; for (const pk in SERIES) { try { n0 += (JSON.parse(GM_getValue('upd_' + pk) || '{}').rows || []).length; } catch (e) { } }
    try { await intlUpdate(true); } catch (e) { } GM_setValue('daily_lock', String(Date.now()));
    for (const pk of Object.keys(SERIES)) { await updateLeague(pk, true); GM_setValue('daily_lock', String(Date.now())); }
    for (const pk of Object.keys(PSEAS)) { await playerBackfill(pk, 40); GM_setValue('daily_lock', String(Date.now())); }
    for (const pk in SERIES) { try { n1 += (JSON.parse(GM_getValue('upd_' + pk) || '{}').rows || []).length; } catch (e) { } }
    GM_setValue('daily_done', dayKey()); GM_setValue('daily_summary', `history updated ${new Date().toLocaleString()} · +${(n1 - n0) / 2} new matches today · ${n1 / 2} added since the built-in data`);
  }

  // ===== player history from CREX: every batter's runs in this league's recent seasons (Cricsheet player data stops years ago for many leagues) =====
  const PSEAS = {"IPL": ["indian-premier-league-2008-8B", "indian-premier-league-2009-8F", "indian-premier-league-2010-8I", "indian-premier-league-2011-8Q", "indian-premier-league-2012-9O", "indian-premier-league-2013-AM", "indian-premier-league-2014-B0", "indian-premier-league-2015-D3", "indian-premier-league-2016-C1", "indian-premier-league-2017-CM", "indian-premier-league-2018-9", "indian-premier-league-2019-43", "indian-premier-league-2020-7W", "indian-premier-league-2021-L3", "indian-premier-league-2022-10I", "indian-premier-league-2023-19W", "indian-premier-league-2024-1IR", "indian-premier-league-2025-1PD", "indian-premier-league-2026-1PW"], "BBL": ["big-bash-league-2011-8D", "big-bash-league-2012-13-A5", "big-bash-league-2013-14-AF", "big-bash-league-2014-15-AZ", "big-bash-league-2015-16-B3", "big-bash-league-2016-17-BA", "big-bash-league-2017-18-CE", "big-bash-league-2018-19-32", "big-bash-league-2019-20-52", "big-bash-league-2020-21-IE", "big-bash-league-2021-22-NB", "big-bash-league-2022-23-13T", "big-bash-league-2023-24-1FN", "big-bash-league-2024-25-1MV", "big-bash-league-2025-26-1VD"], "WBBL": ["womens-big-bash-league-2015-2016-I6", "womens-big-bash-league-2017-18-HY", "womens-big-bash-league-2018-19-31", "womens-big-bash-league-2019-4L", "womens-big-bash-league-2020-J2", "womens-big-bash-league-2021-NC", "womens-big-bash-league-2022-147", "womens-big-bash-league-2023-1FO", "womens-big-bash-league-2024-1MS", "womens-big-bash-league-2025-1W0", "womens-big-bash-league-2026-2KG"], "BPL": ["bangladesh-premier-league-2012-D4", "bangladesh-premier-league-2013-DP", "bangladesh-premier-league-2015-EG", "bangladesh-premier-league-2016-EH", "bangladesh-premier-league-2017-EM", "bangladesh-premier-league-2019-7R", "bangladesh-premier-league-2019-20-3A", "bangladesh-premier-league-2022-ZL", "bangladesh-premier-league-2023-19Z", "bangladesh-premier-league-2024-1IE", "bangladesh-premier-league-2024-25-1OV", "bangladesh-premier-league-2025-26-1ZC"], "CPL": ["caribbean-premier-league-2013-DV", "caribbean-premier-league-2014-EN", "caribbean-premier-league-2015-EO", "caribbean-premier-league-2016-ES", "caribbean-premier-league-2017-ET", "caribbean-premier-league-2018-2C", "caribbean-premier-league-2019-4W", "caribbean-premier-league-2020-I4", "caribbean-premier-league-2021-M2", "caribbean-premier-league-2022-11H", "caribbean-premier-league-2023-1DG", "caribbean-premier-league-2024-1JH", "caribbean-premier-league-2025-1QO"], "PSL": ["pakistan-super-league-2016-F6", "pakistan-super-league-2017-F7", "pakistan-super-league-2018-1F", "pakistan-super-league-2019-3Q", "pakistan-super-league-2020-81", "pakistan-super-league-2021-K6", "pakistan-super-league-2022-XA", "pakistan-super-league-2023-15P", "pakistan-super-league-2024-1ID", "pakistan-super-league-2025-1NG", "pakistan-super-league-2026-2BK"], "LPL": ["lanka-premier-league-2020-I5", "lanka-premier-league-2021-NA", "lanka-premier-league-2022-13P", "lanka-premier-league-2023-1D9", "lanka-premier-league-2024-1JQ", "lanka-premier-league-2026-1SY"], "ILT20": ["international-league-t20-2023-16N", "international-league-t20-2024-1GO", "international-league-t20-2025-26-1U5", "international-league-t20-2025-1LL", "international-league-t20-2026-2GZ"], "Syed Mushtaq Ali Trophy": ["syed-mushtaq-ali-trophy-2022-15E", "syed-mushtaq-ali-trophy-2023-1G3", "syed-mushtaq-ali-trophy-2024-1M2", "syed-mushtaq-ali-trophy-elite-2025-1VB", "syed-mushtaq-ali-trophy-elite-2026-2K9"], "SA20": ["sa20-league-2023-171", "sa20-league-2024-1GP", "sa20-league-2025-26-1QU", "sa20-league-2025-1LZ"], "Major League Cricket": ["major-league-cricket-2023-1CI", "major-league-cricket-2024-1JP", "major-league-cricket-2025-1RT", "major-league-cricket-2026-1YH"], "CSA T20 Challenge": ["csa-t20-challenge-2022-23-17G", "csa-t20-challenge-2024-1JZ", "csa-t20-challenge-2024-25-1ND", "csa-t20-challenge-2025-1ZE"], "T20 Blast Women": ["t20-blast-women-2025-1TV"], "Women's Premier League": ["womens-premier-league-2023-1BJ", "womens-premier-league-2024-1IW", "womens-premier-league-2025-1PK", "womens-premier-league-2026-21I"], "Women's CPL": ["womens-caribbean-premier-league-2022-11I", "womens-caribbean-premier-league-2023-1FT", "womens-caribbean-premier-league-2025-1UZ"], "Nepal Premier League": ["nepal-premier-league-2024-1NY", "nepal-premier-league-2025-1XV", "nepal-premier-league-2026-2LV"], "Global T20 Canada": ["global-t20-canada-2019-4P", "global-t20-canada-2023-1FK", "global-t20-canada-2024-1M0", "global-t20-canada-2026-2O5"], "Oman D20": ["oman-d20-league-2021-22-XN", "oman-d20-league-2023-1B7", "oman-d20-league-2023-24-1HZ", "oman-d20-league-2025-1XC", "oman-d20-league-2025-26-28P"], "Shpageeza": ["shpageeza-cricket-league-2020-IM", "shpageeza-cricket-league-2022-13W", "shpageeza-cricket-league-2024-1NE", "shpageeza-cricket-league-2025-1W5", "shpageeza-cricket-league-2026-2K2"], "Pakistan National T20": ["pakistan-national-t20-2025-1NK", "pakistan-national-t20-2026-2EX"], "Legends League": ["legends-league-cricket-2022-Z1", "legends-league-cricket-2022-23-15D", "legends-league-cricket-2023-1BW", "legends-league-cricket-2023-24-1IH", "legends-league-cricket-2024-1O5", "legends-league-cricket-2026-2F1"], "Champions T20 Cup": ["champions-t20-cup-2024-1NO"], "U19 Women's T20 World Cup": ["u19-womens-t20-world-cup-2023-16X", "u19-womens-t20-world-cup-2025-1NR"], "Tamil Nadu PL": ["tamil-nadu-premier-league-2021-LV", "tamil-nadu-premier-league-2022-130", "tamil-nadu-premier-league-2023-1BU", "tamil-nadu-premier-league-2024-1JM", "tamil-nadu-premier-league-2025-1U9", "tamil-nadu-premier-league-2026-2CX"], "Kerala Cricket League": ["kerala-cricket-league-t20-2024-1O2", "kerala-cricket-league-t20-2025-1VJ", "kerala-cricket-league-t20-2026-2JO"], "Mumbai T20": ["mumbai-t20-league-2025-1TN", "mumbai-t20-league-2026-2C5"], "Navi Mumbai PL": ["navi-mumbai-premier-league-t20-2026-2GY"], "Saurashtra Pro T20": ["saurashtra-pro-t20-league-2025-1UL"], "Bengal T20": ["bengal-t20-league-2026-2EH"], "Andhra Premier League": ["andhra-premier-league-2026-2HM"], "Uttarakhand Premier League": ["uttarakhand-premier-league-2026-2N8"], "Abu Dhabi T10": ["abu-dhabi-t10-2021-SE", "abu-dhabi-t10-league-2023-1I8", "abu-dhabi-t10-league-2024-1M7", "abu-dhabi-t10-league-2025-1QT", "abu-dhabi-t10-league-2026-2IO"], "European Cricket League": ["european-cricket-league-2025-1R4"], "National Cricket T10": ["national-cricket-t10-league-2025-1Y5"], "Vincy Premier T10": ["vincy-premier-t10-league-2025-1RJ"], "Super Smash Men": ["super-smash-2025-26-1XN"], "Super Smash Women": ["womens-super-smash-2025-26-1XM"], "T20 Blast Men": ["t20-blast-2025-1PJ"], "Maharaja Trophy": ["maharaja-t20-trophy-2023-1GZ", "maharaja-t20-trophy-2024-1MF", "maharaja-t20-trophy-2025-1WC", "maharaja-t20-trophy-2026-2E3"], "UP T20": ["uttar-pradesh-t20-league-2023-1HI", "uttar-pradesh-t20-league-2024-1MT", "uttar-pradesh-t20-league-2025-1VI", "uttar-pradesh-t20-league-2026-2J2"], "Delhi Premier League": ["delhi-premier-t20-league-2024-1NF", "delhi-premier-t20-league-2025-1VL", "delhi-premier-t20-league-2026-2E4"], "Delhi Premier League Women": ["womens-delhi-premier-t20-league-2024-1NP", "womens-delhi-premier-league-2026-2L9"], "Emerging Asia Cup": ["mens-asia-cup-rising-stars-2026-2O8"]};
  function mergePlayers(pk, rows) {
    if (!T.B) T.B = {}; const Bl = T.B[pk] || (T.B[pk] = { p: [], t: [], v: [], r: [] }); let n = 0; rows = cleanRows(pk, Bl.t, rows); rows.forEach(r => { r.venue = canonVen(Bl.v, r.venue); });
    const have = new Set(Bl.r.map(r => r[0] + '|' + r[1] + '|' + r[5]));
    const ix = (arr, x) => { let i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; };
    const vi = ix(Bl.v, '');
    const pIndex = (name) => { const parts = name.trim().split(/\s+/), sur = parts[parts.length - 1].toLowerCase(), ini = parts[0][0].toLowerCase();
      let i = Bl.p.findIndex(p => { const q = p.split(' '); return q[q.length - 1].toLowerCase() === sur && p[0].toLowerCase() === ini; }); if (i < 0) { Bl.p.push(name); i = Bl.p.length - 1; } return i; };
    for (const r of rows) { if (!r.pl) continue; const ti = ix(Bl.t, r.team), oi = ix(Bl.t, r.opp);
      for (const b of r.pl) { const pi = pIndex(b.name), k = [r.day, pi, r.inn].join('|'), k2 = [r.day - 1, pi, r.inn].join('|'), k3 = [r.day + 1, pi, r.inn].join('|');
        if (have.has(k) || have.has(k2) || have.has(k3)) continue; have.add(k); Bl.r.push([r.day, pi, ti, oi, ix(Bl.v, r.venue || ''), r.inn, b.runs, b.out, r.toss]); n++; } }
    return n; }
  for (const pk in PSEAS) { try { const c = JSON.parse(GM_getValue('pupd_' + pk) || 'null'); if (c && c.rows) mergePlayers(pk, c.rows); } catch (e) { } }
  const pRun = {}, pLast = {};
  async function playerBackfill(pk, max) {
    if (!PSEAS[pk] || pRun[pk] || Date.now() - (pLast[pk] || 0) < 5 * 60e3) return; pRun[pk] = 1; pLast[pk] = Date.now();
    let c = {}; try { c = JSON.parse(GM_getValue('pupd_' + pk) || '{}'); } catch (e) { } c.done = c.done || {}; c.rows = c.rows || [];
    const cps = (T.P[pk] && T.P[pk].cps) || [6, 10, 12, 15, 20]; let got = 0;
    try {
      for (const ser of PSEAS[pk].slice().reverse()) { if (got >= max) break; let html = ''; try { html = await gxa('https://crex.com/series/' + ser + '/matches'); } catch (e) { continue; }
        for (const l of new Set(html.match(/\/cricket-live-score\/[a-z0-9-]+/gi) || [])) { if (got >= max) break; const k = l.split('-').pop(); if (c.done[k]) continue;
          const docs = await matchDocs(k); got++; if (!docs.length || !docs.some(d => d.type === 'wc')) continue;
          const rows = crexMatchRows(docs, cps); c.done[k] = 1;
          if (rows) { const vn = await matchVenue(l); const slim = rows.map(r => ({ day: r.day, team: r.team, opp: r.opp, inn: r.inn, toss: r.toss, pl: r.pl, venue: vn })); c.rows.push(...slim); mergePlayers(pk, slim); }
          if (got % 5 === 0) GM_setValue('pupd_' + pk, JSON.stringify(c)); } }
      GM_setValue('pupd_' + pk, JSON.stringify(c));
    } catch (e) { } finally { delete pRun[pk]; }
  }
  // every day: save yesterday's log + all calls + learned odds moves as ONE file in Downloads (cricket_bot_daily_<date>.json) for the daily analysis
  function dailyExport() {
    if (window.top !== window.self) return; const today = dayKey(); if (GM_getValue('exp_done') === today) return;
    if (Date.now() - (+GM_getValue('exp_lock') || 0) < 10 * 60e3) return; GM_setValue('exp_lock', String(Date.now()));
    const since = GM_getValue('exp_since') || '2000-01-01T00:00:00Z'; let log = GM_getValue('log') || []; if (typeof log === 'string') { try { log = JSON.parse(log); } catch (e) { log = []; } }
    const rows = log.filter(r => String(r[0]) > since), now = new Date().toISOString();
    const pick = k => { try { return JSON.parse(GM_getValue(k) || '[]'); } catch (e) { return []; } };
    const data = JSON.stringify({ v: 1, made: now, since, version: (typeof GM_info !== 'undefined' && GM_info.script.version) || '', logHeader: 'time,market,inn,balls,runs,wkts,target,kind,name,no,noRate,yes,yesRate,status,fair_median,p_no,p_yes,call', log: rows, calls: pick('bets'), moves: pick('moves'), sessMoves: pick('sessMoves') });
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = 'cricket_bot_daily_' + today + '.json'; (document.body || document.documentElement).appendChild(a); a.click(); a.remove();
      GM_setValue('exp_done', today); GM_setValue('exp_since', now); } catch (e) { }
  }
  
  



  // ---- settle calls whose tab was closed: read the result from CREX ball-by-ball (runs with the daily job and every 30 min) ----
  const nm2 = x => (x || '').toLowerCase().replace(/[^a-z ]/g, '').trim();
  const samePl = (a, b) => { const A = nm2(a).split(' '), B = nm2(b).split(' '); return A.length && B.length && A[A.length - 1] === B[B.length - 1] && A[0][0] === B[0][0]; };
  async function settleClosed() {
    let bets = []; try { bets = JSON.parse(GM_getValue('bets') || '[]'); } catch (e) { return; }
    let changed = 0;
    for (const b of bets) if (b.res === 'missed') { b.res = null; b.final = null; changed++; }
    for (const b of bets) if (b.type === 'session' && b.res && b.final != null && b.runs != null && b.final < b.runs) { b.res = null; b.final = null; b.fixed = 1; changed++; }   // impossible: the total can't be below the score when the call was made (settled from incomplete CREX data)   // 'missed' = the tab wasn't watching at that over: settle it exactly from CREX ball-by-ball instead
    const todo = bets.filter(b => !b.res && Date.now() - (Date.parse(b.t) || 0) > 20 * 60e3);
    const byKey = {};
    for (const b of todo) { const url = b.crex || GM_getValue('crex_' + b.mid); /* the call carries its CREX link, so either device can settle it */ if (!url) continue; const k = url.split('?')[0].split('#')[0].replace(/\/(match-scorecard|scorecard|live|info|match-info|commentary)\/?$/, '').split('-').pop(); (byKey[k] = byKey[k] || []).push(b); }
    for (const [k, list] of Object.entries(byKey)) {
      const docs = await matchDocs(k); if (!docs.length) continue;
      const done = docs.some(d => d.type === 'wc');
      const balls = inn => docs.filter(d => d.type === 'b' && d.inning === inn - 1 && typeof d.s === 'string' && /^\d+\/\d+$/.test(d.s)).map(d => { const [o, x] = String(d.o).split('.'); return { i: (+o) * 6 + (+(x || 0)), r: +d.s.split('/')[0], w: +d.s.split('/')[1], id: d.id }; }).sort((a, b) => a.id - b.id);
      for (const b of list) {
        if (b.type === 'session') { const bl = balls(b.inn); if (!bl.length) continue; const last = bl[bl.length - 1];
          const ended = done || docs.some(d => d.type === 'b' && d.inning === b.inn);   // later innings started = this one is over
          let h = null; for (const x of bl) if (x.i <= b.e) h = x; if (!(last.i >= b.e || ended)) continue;
          if (last.i < b.e && !(last.w >= 10 || b.inn === 2)) continue;   // innings 'ended' early but not all out and not a finished chase: CREX data incomplete, try again later
          const fin = last.i >= b.e ? h : last; if (!fin || (b.runs != null && fin.r < b.runs)) continue;
          b.final = fin.r; b.res = betWon(b, fin.r); changed++; }
        if (b.type === 'player') { const w = docs.find(d => d.type === 'w' && d.inning === b.inn - 1 && samePl(d.player, b.name));
          let runs = w ? +w.r : null;
          if (runs == null && (done || docs.some(d => d.type === 'b' && d.inning === b.inn))) { const os = docs.filter(d => d.type === 'o' && d.inning === b.inn - 1).sort((a, c) => c.id - a.id)[0];
            if (os) { if (samePl(os.p1, b.name)) runs = parseInt(os.s1); else if (samePl(os.p2, b.name)) runs = parseInt(os.s2); } }
          if (runs == null || isNaN(runs)) continue; b.final = runs; b.res = b.side === 'YES' ? (runs >= b.line ? 'won' : 'lost') : (runs < b.line ? 'won' : 'lost'); changed++; }
        if (b.type === 'match' && done) { const wc = docs.find(d => d.type === 'wc'); const nmT = {}; docs.forEach(d => { if (/^(tm|tc|ic2)$/.test(d.type) && d.tf && d.n) nmT[d.tf] = d.n; if (d.type === 'o' && d.tfkey && d.team) nmT[d.tfkey] = d.team; });
          const wn = nmT[wc.winner] || (wc.c || '').split(' won')[0]; if (!wn) continue; const t1 = nm2(wn), t2 = nm2(b.team);
          b.final = wn + ' won'; b.res = (t1 && t2 && (t1.includes(t2.split(' ')[0]) || t2.includes(t1.split(' ')[0]))) ? 'won' : 'lost'; changed++; }
      }
    }
    if (changed) { let cur = []; try { cur = JSON.parse(GM_getValue('bets') || '[]'); } catch (e) { }
      const map = new Map(bets.map(b => [b.k, b])); GM_setValue('bets', JSON.stringify(cur.map(b => { const n = map.get(b.k); const reopen = b.res === 'missed' && /tab closed/.test(b.final || ''); return n && (!b.res || b.res === 'missed' || reopen || n.fixed) ? n : b; }))); }
  }
  window.__cbSettle = settleClosed;
  setTimeout(() => { settleClosed().catch(() => { }); }, 45000);
  setInterval(() => { settleClosed().catch(() => { }); }, 30 * 60e3);
  // ===== SYNC: PC and phone share one record of GOOD BET / ALL-IN calls =====
  const bkey = b => b.k || [b.mid, b.type, b.label, b.side || '', b.tier || 'all-in'].join('|');
  const gx = (method, url, data) => new Promise((ok, no) => GM_xmlhttpRequest({ method, url, data, headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, timeout: 20000, onload: r => ok(r), onerror: no, ontimeout: no }));
  // shared channel for THIS user's PC + phone (built into both files, nothing to set up). ntfy.sh keeps messages 12 h, and each device keeps its own full copy,
  // so every call ends up on both devices as long as each is opened at least once every 12 h of the other's last change
  const DEVID = GM_getValue('dev_id') || (() => { const d = Math.random().toString(36).slice(2, 10); GM_setValue('dev_id', d); return d; })();
  const SYNC = 'https://ntfy.sh/' + (GM_getValue('sync_topic') || '');
  // ODDS RECORD (user, 31 Dec: "in mobile also it should record"): match odds + the innings-total line of every match, kept on the device that watched it and passed to the other one, so the laptop's exported file holds both
  // each match has its own store, so two tabs watching two matches never overwrite each other
  const odIdx = () => { try { return JSON.parse(GM_getValue('odidx') || '[]'); } catch (e) { return []; } }, odOne = k => { try { return JSON.parse(GM_getValue('odm_' + k) || 'null'); } catch (e) { return null; } };
  const odGet = () => { const O = {}; for (const k of odIdx()) { const m = odOne(k); if (m && m.r) O[k] = m; } return O; };
  function odPut(k, m) { GM_setValue('odm_' + k, JSON.stringify(m)); const I = odIdx(); if (!I.includes(k)) { I.push(k); while (I.length > 40) GM_setValue('odm_' + I.shift(), ''); GM_setValue('odidx', JSON.stringify(I)); } }
  // one row: [seconds, innings, balls, runs, wickets, price A, price B, line No, line Yes]
  function odRec(mid, crex, A, B, row) { const k = mid + '|' + DEVID, m = odOne(k) || { mid, from: DEVID, a: A, b: B, r: [] }; if (m.a !== A) row = [...row.slice(0, 5), row[6], row[5], ...row.slice(7)]; const l = m.r[m.r.length - 1];
    if (l) { const mv = Math.max(Math.abs(1 / row[5] - 1 / l[5]), Math.abs(1 / row[6] - 1 / l[6])), over = Math.floor(row[2] / 6) !== Math.floor(l[2] / 6); if (!(mv >= 0.015 || row[4] !== l[4] || row[1] !== l[1] || (over && (mv > 0 || row[7] !== l[7])))) return; }
    m.r.push(row); m.t = row[0]; m.crex = crex || m.crex; if (m.r.length > 900) m.r = m.r.slice(-900); odPut(k, m); }
  let wakeL = null, wakeBusy = 0; function keepAwake() { if (!/Mobi|Android|iPhone/i.test(navigator.userAgent) || !navigator.wakeLock || document.visibilityState !== 'visible' || wakeBusy || (wakeL && !wakeL.released)) return; wakeBusy = 1; navigator.wakeLock.request('screen').then(w => { wakeL = w; }).catch(() => { }).finally(() => { setTimeout(() => { wakeBusy = 0; }, 15000); }); }   // phone only: a locked screen stops the recording
  let odSent = 0;
  async function oddsSync(inp, ackT) { const O = odGet(), up = {};
    for (const o of inp) { const d = o.od, k = d.mid + '|' + o.from, m = O[k] || (O[k] = { mid: d.mid, from: o.from, a: d.a, b: d.b, crex: d.crex, r: [] }), have = new Set(m.r.map(x => x[0])); let n = 0; for (const x of d.r || []) if (!have.has(x[0])) { m.r.push(x); have.add(x[0]); n++; } if (n) { m.r.sort((x, y) => x[0] - y[0]); m.t = m.r[m.r.length - 1][0]; odPut(k, m); up[o.from] = Math.max(up[o.from] || 0, m.t); } }
    for (const f in up) await gx('POST', SYNC, JSON.stringify({ oack: f, upto: up[f], from: DEVID }));
    // send new rows every 5 minutes; rows the other device never confirmed are sent again after 10 h (the channel forgets after 12 h)
    if (ackT > (+GM_getValue('od_ack') || 0)) GM_setValue('od_ack', String(ackT));
    if (Date.now() - odSent < 5 * 60e3) return; odSent = Date.now(); let from = +GM_getValue('od_sent') || 0; const ack = +GM_getValue('od_ack') || 0; if (from > ack && Date.now() - (+GM_getValue('od_sentat') || 0) > 10 * 3600e3) from = ack;
    let mx = from, cnt = 0; for (const k in O) { const m = O[k]; if (m.from !== DEVID) continue; let q = m.r.filter(x => x[0] > from); while (q.length && cnt < 20) { const part = q.slice(0, 60); q = q.slice(60); await gx('POST', SYNC, JSON.stringify({ from: DEVID, od: { mid: m.mid, a: m.a, b: m.b, crex: m.crex, r: part } })); cnt++; mx = Math.max(mx, part[part.length - 1][0]); } }
    if (cnt) { GM_setValue('od_sent', String(mx)); GM_setValue('od_sentat', String(Date.now())); } }
  async function syncBets() {
    if (!/ntfy\.sh\/cbsync-/.test(SYNC)) { GM_setValue('sync_err', 'off on this device'); return; }
    let local = []; try { local = JSON.parse(GM_getValue('bets') || '[]'); } catch (e) { return; }
    const r = await gx('GET', SYNC + '/json?poll=1&since=all');
    if (r.status !== 200) { GM_setValue('sync_err', 'sync server answered ' + r.status); return; }
    let remote = [], needAt = 0, odIn = [], ackT = 0; for (const ln of (r.responseText || '').split('\n')) { try { const m = JSON.parse(ln); if (m.event === 'message' && m.message) { const o = JSON.parse(m.message); if (o.need && o.from !== DEVID) needAt = Math.max(needAt, (m.time || 0) * 1000); remote = remote.concat(o.b || []); if (o.od && o.from !== DEVID) odIn.push(o); if (o.oack === DEVID) ackT = Math.max(ackT, +o.upto || 0); } } catch (e) { } }
    try { await oddsSync(odIn, ackT); } catch (e) { }
    // a new device (or one that lost its records) asks once; every other device then resends its full list
    if (!local.length && !remote.length && !GM_getValue('sync_asked')) { await gx('POST', SYNC, JSON.stringify({ need: 1, from: DEVID })); GM_setValue('sync_asked', String(Date.now())); }
    if (needAt > (+GM_getValue('sync_pub') || 0)) GM_setValue('sync_hash', '');
    const M = new Map();
    const real = r => r === 'won' || r === 'lost';
    for (const b of remote.concat(local)) { const k = bkey(b); b.k = k; if (b.res === 'missed') { b.res = null; b.final = null; } const o = M.get(k); if (!o || (!real(o.res) && real(b.res))) M.set(k, b); else if (!o.crex && b.crex) o.crex = b.crex; { const q = M.get(k); if (o && q !== b && (b.more || []).length > (q.more || []).length) q.more = b.more; } }
    const merged = [...M.values()].sort((a, b) => (a.t || 0) - (b.t || 0)).slice(-1500);
    if (merged.length !== local.length || merged.filter(b => b.res).length !== local.filter(b => b.res).length) GM_setValue('bets', JSON.stringify(merged));
    // publish when something changed (or every 10 h so the other device always finds the full list)
    const hash = merged.length + ':' + merged.filter(b => b.res).length + ':' + (merged.length ? merged[merged.length - 1].k : '');
    if (hash !== GM_getValue('sync_hash') || Date.now() - (+GM_getValue('sync_pub') || 0) > 10 * 3600e3) {
      const send = needAt ? merged : merged.slice(-300), chunks = []; let cur = [];
      for (const b of send) { cur.push(b); if (JSON.stringify({ b: cur }).length > 3800) { cur.pop(); if (cur.length) chunks.push(cur); cur = [b]; } }
      if (cur.length) chunks.push(cur);
      for (const ch of chunks) await gx('POST', SYNC, JSON.stringify({ b: ch }));
      GM_setValue('sync_hash', hash); GM_setValue('sync_pub', String(Date.now())); }
    GM_setValue('sync_at', Date.now()); GM_setValue('sync_err', '');
  }
  setTimeout(() => { syncBets().catch(e => { GM_setValue('sync_err', 'no connection to the sync server'); }); }, 8000);
  setInterval(() => { syncBets().catch(e => { GM_setValue('sync_err', 'no connection to the sync server'); }); }, 60e3);
  // the dashboard page also syncs (no Vegas login needed), so records move between devices from crex.com alone
  if (/cricketbot-dashboard/.test(location.hash) || window.name === 'cricketbot_dash') { const go = () => dashboard(); if (document.body) go(); else addEventListener('DOMContentLoaded', go); return; }
  // ===== A / U19 / Lions / women's second-XI history: read BOTH sides' own CREX matches (any opponent, all years), 6 at a time =====
  function aSave(rows, done) {   // merge into the shared store (several tabs may read at once)
    let c = {}; try { c = JSON.parse(GM_getValue('ateam') || '{}'); } catch (e) { } if ((c.rows || []).some(r => !r.mk)) c = {};
    c.rows = c.rows || []; c.done = c.done || {}; const have = new Set(c.rows.map(r => r.mk + '|' + r.inn));
    for (const r of rows) if (!have.has(r.mk + '|' + r.inn)) { c.rows.push(r); have.add(r.mk + '|' + r.inn); }
    Object.assign(c.done, done); GM_setValue('ateam', JSON.stringify(c)); }
  async function aRead(k0, pageH, status, onAdd, budget) {
    budget = budget || 150;
    let c = {}; try { c = JSON.parse(GM_getValue('ateam') || '{}'); } catch (e) { } const done = Object.assign({}, c.done || {});
    const slug = (k0.match(/cricket-live-score\/(.+)$/) || [])[1] || '';
    const tour = ((slug.match(/-(?:\d+(?:st|nd|rd|th)|only)-(?:unofficial-)?(?:youth-)?(?:womens-)?(?:one-day|odi|t20i?|t20|test|match|four-day|list-a)-(.+)-[a-z0-9]+$/i) || [])[1] || '').replace(/-match-updates$/, '');
    const codes = (slug.match(/^(.+?)-vs-(.+?)-\d+(?:st|nd|rd|th)-/) || []).slice(1);
    if (!pageH) { try { pageH = await gxa(k0); } catch (e) { pageH = ''; } }
    const series = new Set(); if (tour) series.add(tour);
    const tls = [...new Set(pageH.match(/\/team\/[a-z0-9-]+/gi) || [])], tsel = tls.filter(x => /women|-a-|-a$|u-?19|lions|emerging|xi/i.test(x));
    await Promise.all((tsel.length ? tsel : tls).slice(0, tsel.length ? 4 : 8).map(async tl => { try { const th = await gxa('https://crex.com' + tl + '/matches'); for (const l of th.match(/\/series\/[a-z0-9-]+/gi) || []) series.add(l.slice(8)); } catch (e) { } }));
    // every match of these two sides in those series
    const todo = []; const seen = new Set();
    await Promise.all([...series].map(async ser => { let html = ''; try { html = await gxa('https://crex.com/series/' + ser + '/matches'); } catch (e) { return; }
      for (const l of new Set(html.match(/\/cricket-live-score\/[a-z0-9-]+/gi) || [])) { const key = l.split('-').pop(); if (done[key] || seen.has(key)) continue; seen.add(key);
        const ms = l.slice(20); if (codes.length && !codes.some(cd => ms.startsWith(cd + '-vs-') || ms.includes('-vs-' + cd + '-'))) { done[key] = 1; continue; }
        const fmt = /one-day|odi|list-a/i.test(l) ? 'one-day' : /t20/i.test(l) ? 'T20' : null; if (!fmt) { done[key] = 1; continue; }
        todo.push({ l, key, ms, fmt }); } }));
    let added = 0, n = 0; const batch = [];
    const work = async () => { while (todo.length && n < budget) { const m = todo.shift(); n++; status && status(`reading ${n}/${n + todo.length} matches of these sides on CREX…`);
      try { const docs = await matchDocs(m.key); if (!docs.length || !docs.some(d => d.type === 'wc')) continue;   // not finished
        const rows = crexMatchRows(docs, m.fmt === 'one-day' ? [5, 10, 15, 20, 25, 30, 35, 40, 45, 50] : [6, 10, 12, 15, 20]); done[m.key] = 1;
        if (rows) { const vn = await matchVenue(m.l); rows.forEach(r => { r.fmt = m.fmt; r.venue = vn; r.mk = m.ms; }); aSave(rows, { [m.key]: 1 }); added++; if (added % 3 === 0 && onAdd) onAdd(); } } catch (e) { } } };
    await Promise.all([work(), work(), work(), work(), work(), work()]);
    aSave([], done); if (onAdd && added) onAdd();
    return { added, more: todo.length > 0 };
  }
  // ===== background preload: every 30 min, read the history of every A / U19 / Lions / women-A side that is live or coming up on CREX, before you open the match =====
  async function aPreload() {
    if (Date.now() - (+GM_getValue('apre_lock') || 0) < 8 * 60e3) return; GM_setValue('apre_lock', String(Date.now()));
    let pre = {}; try { pre = JSON.parse(GM_getValue('apre_done') || '{}'); } catch (e) { }
    const links = new Set();
    await Promise.all(['https://crex.com/', 'https://crex.com/cricket-live-score', 'https://crex.com/fixtures/match-list', 'https://crex.com/cricket-schedule'].map(async p => { try { for (const l of (await gxa(p)).match(/\/cricket-live-score\/[a-z0-9-]+/gi) || []) links.add(l); } catch (e) { } }));
    const todo = [];
    for (const l of links) { const m = l.match(/cricket-live-score\/(.+?)-vs-(.+?)-\d+(?:st|nd|rd|th|only)-/); if (!m) continue;
      const pair = m[1] + '|' + m[2], words = l.replace(/[-/]/g, ' '), second = [m[1], m[2]].some(x => /(^|-)(a|l|lions)$|u-?19$/.test(x)) || /youth|u-?19|-a-tour|emerging/.test(l) || (!detectPhase(words, /women|wmn/.test(l)) && !/-(?:odi|t20i)-/.test(l));
      if (second && !(pre[pair] && Date.now() - pre[pair] < 12 * 3600e3)) todo.push([pair, l]); }
    GM_setValue('apre_txt', todo.length ? `preloading ${todo.length} upcoming/live matches' team history…` : '');
    // 3 matches at a time (each reads 6 of its matches at a time)
    const run = async () => { while (todo.length) { const [pair, l] = todo.shift(); try { await aRead('https://crex.com' + l, '', null, null, 300); pre[pair] = Date.now(); GM_setValue('apre_done', JSON.stringify(pre)); } catch (e) { } GM_setValue('apre_lock', String(Date.now())); } };
    await Promise.all([run(), run(), run()]); GM_setValue('apre_txt', '');
  }
  // ready-made own-team history, read on GitHub every 3 hours for every live/upcoming match (nothing to wait for when you open a match)
  const REPO_RAW = 'https://raw.githubusercontent.com/mskiran0001/cricket-bot/main/';
  async function pullATeam() { if (Date.now() - (+GM_getValue('ateam_pull') || 0) < 20 * 60e3) return; GM_setValue('ateam_pull', String(Date.now()));
    try { const j = JSON.parse(await gxa(REPO_RAW + 'data/ateam.json?t=' + Date.now())); if (j && j.rows && j.at > (+GM_getValue('ateam_at') || 0)) { aSave(j.rows, j.done || {}); GM_setValue('ateam_at', String(j.at)); } } catch (e) { } }
  setTimeout(() => { pullATeam(); }, 1500); setInterval(() => { pullATeam(); }, 20 * 60e3);
  try { window.cbARead = aRead; } catch (e) { }
  setTimeout(() => { aPreload().catch(() => { }); }, 5000);   // the moment any bot page opens: preload every live/upcoming match's team history
  setInterval(() => { aPreload().catch(() => { }); }, 15 * 60e3);
  let started = false;
  const waitT = setInterval(() => { if (!started && looksLikeMarket()) { started = true; clearInterval(waitT); start(); } }, 3000);
  function start() {
  window.addEventListener('hashchange', () => location.reload());
  const MID = (location.hash.match(/fullMarket\/([\w-]+)/) || [])[1] || (() => { let tn = ''; try { const v = parseVegas(bodyText(), document.title); tn = v.odds.map(o => o.team).concat(v.teams || []).slice(0, 2).join('_') || [...new Set(v.sessions.map(x => x.team).filter(Boolean))].join('_'); } catch (e) { }   // pages without a match id in the address: add the team names so two matches never share one id
    return ((location.host + location.pathname + location.hash).replace(/[^\w-]+/g, '_').slice(-40) + '_' + tn.replace(/[^\w-]+/g, '_')).slice(-80); })();
  const store = (k, v) => (v === undefined ? GM_getValue(k) : GM_setValue(k, v));
  const box = document.createElement('div');
  box.id = 'cbot';
  box.style.cssText = 'position:fixed;right:8px;bottom:8px;width:440px;max-height:70vh;overflow:auto;z-index:2147483647;background:#111;color:#eee;font:12px/1.35 Arial;border:2px solid #444;border-radius:8px;padding:8px;box-shadow:0 4px 18px #000a';
  box.innerHTML = `<div style="display:flex;gap:6px;align-items:center"><b>Cricket bot</b><span id="cb_st" style="flex:1;color:#9cf"></span><span id="cb_mini" style="display:none;color:#fc6;font-weight:bold;max-width:45vw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"></span><button id="cb_min">_</button></div>
  <div id="cb_body"><input id="cb_crex" placeholder="Paste CREX match URL" style="width:100%;margin:4px 0;color:#000;background:#fff;border:1px solid #888"/>
  <input id="cb_season" placeholder="Season 1st-inn totals of batting team (e.g. 185,202,124,179)" style="display:none;width:100%;margin:0 0 4px"/>
  <div id="cb_hub"></div><div id="cb_tally" style="margin:4px 0;padding:4px;border:1px solid #333;border-radius:4px"></div><div id="cb_sync" style="font-size:11px;color:#9cf;cursor:pointer;margin:-2px 0 4px"></div><div id="cb_calls" style="margin:4px 0;padding:4px;border:1px solid #2c5;border-radius:4px"></div><div id="cb_out"></div>
  <div style="margin-top:6px;display:flex;gap:6px"><button id="cb_dash">Dashboard</button><button id="cb_mute">Mute</button><button id="cb_csv">Export log CSV</button><button id="cb_bets">Export calls</button><button id="cb_clr">Clear log</button><button id="cb_sv">Save learning</button><button id="cb_ld">Load learning</button><span id="cb_n" style="color:#888"></span></div></div>`;
  document.body.appendChild(box);
  const $ = id => box.querySelector('#' + id);
  $('cb_crex').value = store('crex_' + MID) || '';
  $('cb_season').value = store('season_' + MID) || '';
  $('cb_crex').onchange = e => { store('crex_' + MID, e.target.value.trim()); crexState = null; };
  $('cb_season').onchange = e => store('season_' + MID, e.target.value.trim());
  // small mode: only a short bar (bot name + best call) so the betting buttons underneath stay free; remembered on this device. Drag the bar to move the panel.
  const setMin = on => { if (!$('cb_mini')) return; $('cb_body').style.display = on ? 'none' : ''; $('cb_st').style.display = on ? 'none' : ''; $('cb_mini').style.display = on ? '' : 'none';
    box.style.width = on ? 'auto' : ''; box.style.maxWidth = on ? '60vw' : ''; box.style.padding = on ? '4px 8px' : '8px'; $('cb_min').textContent = on ? '▢' : '_'; GM_setValue('cb_small', on ? 1 : 0); };
  $('cb_min').onclick = () => setMin($('cb_body').style.display !== 'none');
  { const hd = box.firstElementChild; if (hd && hd.addEventListener) { let d = null;
    const st0 = GM_getValue('cb_pos'); if (st0) { try { const p = JSON.parse(st0); box.style.bottom = p.b + 'px'; box.style.right = p.r + 'px'; } catch (e) { } }
    const start = (x, y, t) => { if (t && t.tagName === 'BUTTON') return; d = { x, y, b: parseFloat(box.style.bottom) || 8, r: parseFloat(box.style.right) || 8 }; };
    const move = (x, y, ev) => { if (!d) return; const b = Math.max(0, Math.min(innerHeight - 40, d.b - (y - d.y))), r = Math.max(0, Math.min(innerWidth - 60, d.r - (x - d.x))); box.style.bottom = b + 'px'; box.style.right = r + 'px'; if (ev && ev.cancelable) ev.preventDefault(); };
    const end = () => { if (d) GM_setValue('cb_pos', JSON.stringify({ b: parseFloat(box.style.bottom), r: parseFloat(box.style.right) })); d = null; };
    hd.addEventListener('touchstart', e => start(e.touches[0].clientX, e.touches[0].clientY, e.target), { passive: true });
    hd.addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
    hd.addEventListener('touchend', end); hd.addEventListener('mousedown', e => start(e.clientX, e.clientY, e.target));
    addEventListener('mousemove', e => move(e.clientX, e.clientY)); addEventListener('mouseup', end); hd.style.cursor = 'move'; hd.style.touchAction = 'none'; } }
  setTimeout(() => { if (GM_getValue('cb_small')) setMin(true); }, 0);
  let muted = false; $('cb_mute').onclick = e => { muted = !muted; e.target.textContent = muted ? 'Unmute' : 'Mute'; };

  // ---- logging ----
  let log = store('log') || []; const lastRow = {}; let lastSave = 0;
  const addLog = r => { const k = r[7] + '|' + r[8], sig = r.slice(2).join(','); if (lastRow[k] === sig) return; lastRow[k] = sig; log.push(r); };
  const saveLog = (force) => { if (!force && Date.now() - lastSave < 30000) return; lastSave = Date.now(); if (log.length > 100000) log = log.slice(-100000); store('log', log); $('cb_n').textContent = log.length + ' rows'; };
  $('cb_csv').onclick = () => {
    const hdr = 'time,market,inn,balls,runs,wkts,target,kind,name,no,noRate,yes,yesRate,status,fair_median,p_no,p_yes,call';
    // odds recorded on the other device (phone / other computer) go into the same file
    const more = []; try { const O = odGet(); for (const k in O) { const m = O[k]; if (m.from === DEVID) continue; for (const x of m.r) { const h = [new Date(x[0] * 1000).toISOString(), m.mid, x[1], x[2], x[3], x[4], '']; more.push([...h, 'match', m.a, x[5], '', x[6], '', '', '', '', '', 'recorded on the other device (' + m.a + ' v ' + m.b + ')']); if (x[7]) more.push([...h, 'session', 'innings total', x[7], '', x[8], '', 'open', '', '', '', 'recorded on the other device']); } } } catch (e) { }
    const blob = new Blob([hdr + '\n' + log.concat(more).map(r => r.map(x => (x === undefined || x === null) ? '' : String(x).replace(/,/g, ';')).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cricket_bot_log_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  };
  // move the bot's learning (odds moves + scoreboard) between computers: Save on one, Load on the other
  $('cb_sv').onclick = () => { const data = JSON.stringify({ v: 1, saved: new Date().toISOString(), moves: JSON.parse(GM_getValue('moves') || '[]'), sessMoves: JSON.parse(GM_getValue('sessMoves') || '[]'), bets: JSON.parse(GM_getValue('bets') || '[]') });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = 'cricket_bot_learning.json'; document.body.appendChild(a); a.click(); a.remove(); };
  $('cb_ld').onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { try { const d = JSON.parse(rd.result);
      const key = m => [m.mid, m.type, m.balls, m.before, m.label, m.k].join('|');
      const mm = JSON.parse(GM_getValue('moves') || '[]'), have = new Set(mm.map(key)); (d.moves || []).forEach(m => { if (!have.has(key(m))) mm.push(m); });
      const bb = JSON.parse(GM_getValue('bets') || '[]'), hb = new Set(bb.map(b => b.k)); (d.bets || []).forEach(b => { if (!hb.has(b.k)) bb.push(b); });
      GM_setValue('moves', JSON.stringify(mm.slice(-5000))); const sm = JSON.parse(GM_getValue('sessMoves') || '[]'); GM_setValue('sessMoves', JSON.stringify(sm.concat(d.sessMoves || []).slice(-5000))); GM_setValue('bets', JSON.stringify(bb.slice(-500))); alert('Loaded: ' + mm.length + ' odds moves, ' + bb.length + ' calls. Refresh the page.'); } catch (e) { alert('Not a bot learning file'); } }; rd.readAsText(f); };
    inp.click(); };
  $('cb_bets').onclick = () => { const cols = ['t', 'pk', 'tier', 'type', 'label', 'side', 'line', 'odds', 'fair', 'p', 'state', 'final', 'res', 'chk', 'alsoAt']; bets.forEach(b => { if (b.more && b.more.length) b.alsoAt = b.more.map(m => m.line + ' at ' + m.s).join(' | '); });
    const csv = cols.join(',') + '\n' + bets.map(b => cols.map(c => b[c] == null ? '' : String(b[c]).replace(/,/g, ';')).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'cricket_bot_calls_' + new Date().toISOString().slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); a.remove(); };
  // GitHub can hand out the new version number with the old code: if this code's number is not the saved one, forget the saved number so the next load downloads again
  { const CODE_V = '11.58', sv = (GM_getValue('botcode_ver') || '').split('-')[0]; if (sv && sv !== CODE_V) GM_setValue('botcode_ver', ''); }
  // self-update: every 5 min check GitHub; when a newer bot is published and nobody has touched this tab for 2 min, reload it (no F5 needed)
  { let li = Date.now(); for (const ev of ['mousedown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { li = Date.now(); }, true);
    setInterval(() => { GM_xmlhttpRequest({ method: 'GET', url: 'https://raw.githubusercontent.com/mskiran0001/cricket-bot/main/code/version.txt?t=' + Date.now(), timeout: 20000,
      onload: r => { const v = (r.responseText || '').trim(); if (r.status === 200 && v && v !== GM_getValue('botcode_ver') && Date.now() - li > 120e3) location.reload(); } }); }, 5 * 60e3); }
  // daily automatic export for the review: the first match page of each new day saves the calls list and the line log to Downloads (desktop only)
  { const day = new Date().toISOString().slice(0, 10); if (!/Mobi|Android|iPhone/i.test(navigator.userAgent) && GM_getValue('auto_exp_day') !== day) { GM_setValue('auto_exp_day', day); setTimeout(() => { try { $('cb_bets').onclick(); setTimeout(() => { try { $('cb_csv').onclick(); } catch (e) { } }, 1500); } catch (e) { } }, 30000); } }
  $('cb_dash').onclick = () => window.open(location.origin + location.pathname + '#cricketbot-dashboard', 'cricketbot_dash', 'width=560,height=900');
  $('cb_clr').onclick = () => { if (confirm('Clear the whole log?')) { log = []; saveLog(true); } };

  // ---- CREX fetch ----
  let crexState = null, crexHtml = '', lastCrex = 0, scoreHist = [];
  const form = {}; // player name -> {form, at}
  function gx(url) { return new Promise((res, rej) => GM_xmlhttpRequest({ method: 'GET', url, onload: r => res(r.responseText), onerror: rej, ontimeout: rej, timeout: 8000 })); }
  let autoAt = 0, forceFind = null;
  // side type from names ("India A", "England U19", "England Lions") or CREX codes (inda, indw-a, ind-u19, eng-l): senior, A, U19 and Lions sides must never be mixed
  const catOf = (s, code) => { if (code) { const t = s.toLowerCase().split('-'); return t.some(x => /u-?19$/.test(x)) ? 'u19' : t.some(x => x === 'l' || x === 'lions') ? 'lions' : t.some(x => x === 'a') ? 'a' : 'senior'; }
    s = ' ' + s.toLowerCase() + ' '; return /u-? ?19|under ?19/.test(s) ? 'u19' : / lions /.test(s) ? 'lions' : / a /.test(s) ? 'a' : 'senior'; };
  // team names read from a page can carry extra words ("Live Statement Hobart Hurricanes", "Brisbane Heat Cricket"): try every run of words in the name
  const JUNK = /^(live|statement|cricket|match|odds|bookmaker|market|in|play|inplay|fancy|premium|exchange|winner|vs|v)$/i;
  const nameVars = n => { const w = String(n || '').split(/\s+/).filter(x => x && !JUNK.test(x)), out = [w.join(' ')]; for (let a = 0; a < w.length; a++) for (let b = a + 1; b <= w.length; b++) if (b - a < w.length) out.push(w.slice(a, b).join(' ')); return out.filter(Boolean); };
  const codeQ = (x, n) => { let q = 0; for (const y0 of [x, x.replace(/W$/i, ''), x.replace(/W/gi, '')]) { const y = y0.toLowerCase().replace(/[^a-z0-9]/g, ''); if (y.length < 2) continue;
      for (const m of nameVars(n)) { const w = norm(m).split(' ').filter(Boolean); if (!w.length) continue; const ini = w.map(s => s[0]).join(''), flat = w.join('');
        if (ini === y || ini === y.replace(/u?19$/, '')) q = Math.max(q, 3); else if (flat.startsWith(y)) q = Math.max(q, 2); else if (y.length >= 3 && abbrMatch(y, m)) q = Math.max(q, 1); } } return q; };
  const okC = (x, n) => codeQ(x, n) > 0; const okC_old = (x, n) => [x, x.replace(/W/g, '')].some(y => y.length >= 2 && nameVars(n).some(m => abbrMatch(y, m) || norm(m).replace(/ /g, '').startsWith(y.toLowerCase())));
  // past chases of a similar target: score at checkpoint c (or the final score if the chase ended earlier). This league first; too few → every league of the same format
  function chaseList(pk, c, target, st) {
    const ov = st ? st.balls / 6 : 0;
    const one = (L, name, pos) => { if (!L || !L.X || !L.cps.includes(c)) return []; const n = L.cps.length, i = L.cps.indexOf(c), out = [];
      for (const r of L.X.r) { if (r[4] !== 2) continue; const tg = r[7 + 2 * n]; if (!(tg >= target - 15 && tg <= target + 15)) continue;
        // 1 Jan (38/0 after 3, "NO 93%"): before the 6th over there was no check of the score at all and every old chase counted. Now the chase must have been at about this score at this over
        if (pos && ov >= 1) { const h = histAtL(L, r, ov); if (!h || Math.abs(h.s - st.runs) > Math.max(8, st.runs * 0.12) || Math.abs(h.w - st.wkts) > 2) continue; }
        let v = r[6 + i]; if (v == null) { for (let k = i - 1; k >= 0; k--) if (r[6 + k] != null) { v = r[6 + k]; break; } } if (v != null) out.push([r[0], v]); }
      return out; };
    const L0 = T.P[pk]; if (!L0) return null;
    const build = pos => { let rows = one(L0, pk, pos), src = pk;
      if (rows.length < 12) { for (const k of Object.keys(T.P)) if (k !== pk && T.P[k].fmt === L0.fmt && /women|WBBL/i.test(k) === /women|WBBL/i.test(pk)) rows = rows.concat(one(T.P[k], k, pos).map(x => [x[0] - 1e5, x[1]])); src = pk + ' + other leagues'; }
      rows.sort((a, b) => b[0] - a[0]); return { list: rows.map(x => x[1]), src, pos }; };
    const P = st && ov >= 1 ? build(true) : null; return P && P.list.length >= 8 ? P : build(false);
  }
  async function autoCrex() {
    const v = parseVegas(bodyText(), document.title); const names = v.odds.map(o => o.team).concat(v.teams || []).filter(Boolean);
    { const cur = store('crex_' + MID), m = cur && cur.match(/cricket-live-score\/([a-z0-9-]+?)-vs-([a-z0-9-]+)/i);   // a saved link from a different match (same page address reused): drop it
      if (m && names.length < 2) { const ab = [...new Set(v.sessions.map(x => x.team).filter(Boolean))], a = m[1].replace(/-/g, '').toUpperCase(), bp = m[2].split('-'), codes = [a, bp[0].toUpperCase(), (bp[0] + (bp[1] || '')).toUpperCase()];
        const fit = x => codes.some(c => [c, c.replace(/W/g, '')].some(y => y.length >= 2 && (y === x.toUpperCase().replace(/[^A-Z0-9]/g, '') || x.toUpperCase().startsWith(y) || y.startsWith(x.toUpperCase().replace(/[^A-Z0-9]/g, '')))));
        if (ab.length && !ab.some(fit)) forceFind = ab; }   // re-search; the link is only replaced by a better one
      if (m && names.length >= 2) { const a = m[1].replace(/-/g, '').toUpperCase(), bp = m[2].split('-'), codes = [a, bp[0].toUpperCase(), (bp[0] + (bp[1] || '')).toUpperCase()];
        const [n0, n1] = names, fitB = n => codes.slice(1).some(c => okC(c, n)), aW = /(^|-)\w*w(-|$)/i.test(m[1] + '-' + m[2].split('-').slice(0, 2).join('-')), pW = names.some(n => /women|\bW$/i.test(n)) || / W$|women/i.test(document.title);
        if (!((okC(a, n0) && fitB(n1)) || (okC(a, n1) && fitB(n0))) || catOf(n0 + ' ' + n1) !== catOf(m[1] + '-' + m[2].split('-').slice(0, 2).join('-'), 1)) { store('crex_' + MID, ''); $('cb_crex').value = ''; auto.find = 'saved CREX link was for another match: finding this one…'; } } }
    const cur0 = store('crex_' + MID); if ((cur0 && !forceFind) || Date.now() - autoAt < 60000) return; autoAt = Date.now();
    const abbrs = [...new Set(v.sessions.map(x => x.team))];
    if (names.length < 2 && !abbrs.length) { auto.find = 'no team names read on this Vegas page yet'; return; }
    let nl = 0;
    for (const page of ['https://crex.com/', 'https://crex.com/cricket-live-score', 'https://crex.com/live-cricket-scores', 'https://crex.com/fixtures/match-list']) {
      let h; try { h = await gx(page); } catch (e) { continue; }
      const links = [...new Set((h.match(/\/cricket-live-score\/[a-z0-9-]+/gi) || []))]; nl += links.length; let best = null;
      for (const l of links) { const m = l.match(/cricket-live-score\/([a-z0-9-]+?)-vs-([a-z0-9-]+)$/i); if (!m) continue;
        // team codes can have hyphens (sa-a, eng-l): try the first one or two pieces after "vs"
        const a = m[1].replace(/-/g, '').toUpperCase(), bp = m[2].split('-'), bs = [bp[0], bp[0] + (bp[1] || '')].map(x => x.toUpperCase());
        // women's codes carry a W (indw-a, engw-u19): drop it when matching against "India A"
        const ok = okC;
        const hb = names.length >= 2 ? bs.filter(b => (ok(a, names[0]) && ok(b, names[1])) || (ok(a, names[1]) && ok(b, names[0]))) : (abbrs.some(x => x.startsWith(a.slice(0, 3)) || x.startsWith(bs[0].slice(0, 3))) ? [bs[0]] : []);
        // several matches can fit (South Africa v England and SA A v England Lions): keep the one whose team codes cover the most letters
        if (names.length >= 2 && catOf(m[1] + '-' + bp.slice(0, 2).join('-'), 1) !== catOf(names[0] + ' ' + names[1])) continue;
        if (names.length < 2) { const lw = /(^|-)\w*w(-|$)/i.test(m[1] + '-' + bp.slice(0, 2).join('-')), pw = abbrs.some(x => /W(U\d\d)?$/i.test(x)) || names.some(n => /women|\bW$/i.test(n)) || / W$|women/i.test(document.title);   // only THIS match's names: menus listing other (women's) matches don't count if (lw !== pw) continue;   // SL (men) never picks SL-W
          if ((catOf(m[1] + '-' + bp.slice(0, 2).join('-'), 1) === 'u19') !== abbrs.some(x => /U-?19$/i.test(x))) continue; }   // senior / A / U19 / Lions must agree
        const lwA = /(^|-)\w*w(-|$)/i.test(m[1] + '-' + bp.slice(0, 2).join('-')), pwA = abbrs.some(x => /W(U\d\d)?$/i.test(x)) || names.some(n => /women|\bW$/i.test(n)) || / W$|women/i.test(document.title);
        if (lwA !== pwA) continue;   // a men's page never takes a women's match (and the reverse)
        for (const b of hb) { const q = names.length >= 2 ? Math.max(codeQ(a, names[0]) + codeQ(b, names[1]), codeQ(a, names[1]) + codeQ(b, names[0])) : 1, n = q * 100 + a.length + b.length;
          if (!best || n > best.n) best = { n, l }; } }
      if (best) { const url = 'https://crex.com' + best.l; if (cur0 && url.split('?')[0] === cur0.split('?')[0]) { forceFind = null; auto.find = ''; return; } store('crex_' + MID, url); $('cb_crex').value = url; crexState = null; forceFind = null; auto.find = ''; return; }
    }
    if (cur0) { auto.find = ''; return; }   // nothing better found: keep the link that is set
    auto.find = `auto-find: teams ${names.slice(0, 2).join(' / ') || abbrs.join('/')}, ${nl} CREX live links checked, no match`;
  }
  // SECOND SCORE SOURCE: CREX's small live feed, read with the browser's own fetch (does not need Tampermonkey). When the score page is late, stuck or served from an old copy, this score is used
  const SV = { key: '', at: 0, busy: 0 }; let pageAt2 = 0, pageBusy = 0;
  const scoreOf = t => { const m = String(t || '').match(/^(\d+)\/(\d+)\((\d+)(?:\.(\d))?/); return m ? { runs: +m[1], wkts: +m[2], balls: +m[3] * 6 + +(m[4] || 0) } : null; };
  function liveState(j) { const a = scoreOf(j.j), b = scoreOf(j.k); if (!a) return null; if (b && (b.balls > 0 || b.runs > 0)) return Object.assign({ inn: 2, target: a.runs + 1 }, b); return a.balls > 0 || a.runs > 0 ? Object.assign({ inn: 1 }, a) : null; }   // j = first innings, k = second; the feed's team order is NOT the batting order (MLR v SYS, 22 Dec), so the sides come from the page
  const ahead = (x, y) => x.inn > y.inn || (x.inn === y.inn && (x.balls > y.balls || (x.balls === y.balls && (x.runs > y.runs || x.wkts > y.wkts))));
  async function pollLive() { const key = crexKey(store('crex_' + MID)); if (!key || (SV.busy && Date.now() - SV.busy < 9000) || Date.now() - SV.at < 6000) return; SV.busy = Date.now(); SV.at = Date.now();
    try { const c = new AbortController(), tm = setTimeout(() => c.abort(), 7000); let j; try { j = await (await fetch('https://api.goscorer.com/api/v3/getSV3?key=' + encodeURIComponent(key), { signal: c.signal, cache: 'no-store' })).json(); } finally { clearTimeout(tm); }
      const n = liveState(j), old = crexState; if (!n || crexKey(store('crex_' + MID)) !== key) return; SV.key = key; SV.last = n; SV.ok = Date.now();
      if (!old || old.test || /-(?:test|four-day|first-class|unofficial-test)-/i.test(store('crex_' + MID) || '')) return;   // Tests have more than two innings: the page stays the only source
      if (ahead(old, n)) return; const isNew = ahead(n, old), late = Date.now() - pageAt2 > 15000; if (!isNew) { scoreHist.push({ t: Date.now(), balls: old.balls, runs: old.runs, wkts: old.wkts }); if (scoreHist.length > 400) scoreHist.shift(); return; }
      if (SV.seen !== n.inn + ':' + n.balls + ':' + n.runs + ':' + n.wkts) { SV.seen = n.inn + ':' + n.balls + ':' + n.runs + ':' + n.wkts; SV.first = Date.now(); if (!late) return; }   // give the page (it also names the batters) one more read first
      if (!late && Date.now() - SV.first < 9000) return;
      const st = Object.assign({}, old, { runs: n.runs, wkts: n.wkts, balls: n.balls, inn: n.inn, fb: 1 }); if (n.inn !== old.inn) { const full = Object.values(teamKeys(crexHtml)).find(x => abbrMatch(old.team, x) && norm(x) !== norm(old.opp)); Object.assign(st, { target: n.target, team: old.opp, opp: full || old.team, batters: [] }); } else if (n.wkts !== old.wkts) st.batters = [];   // innings changed: the sides swap; wicket: who is in is not known until the page is read again, so the out batter is never shown as batting
      crexState = st; scoreHist.push({ t: Date.now(), balls: st.balls, runs: st.runs, wkts: st.wkts }); if (scoreHist.length > 400) scoreHist.shift();
    } catch (e) { SV.err = String(e && e.message || e); } finally { SV.busy = 0; } }
  const gxLive = url => new Promise((res, rej) => GM_xmlhttpRequest({ method: 'GET', url, live: 1, onload: x => res(x.responseText), onerror: rej, ontimeout: rej, timeout: 9000 }));
  async function pollCrex() {
    pollLive().catch(() => { }); if (pageBusy && Date.now() - pageBusy < 14000) return; pageBusy = Date.now(); try { await pollPage(); } finally { pageBusy = 0; } }
  async function pollPage() {
    autoCrex();
    let url = store('crex_' + MID); if (!url) return;
    url = url.split('#')[0].split('?')[0].replace(/\/(match-scorecard|scorecard|match-details|match-info|info|live|commentary|squads?|match-squads?)\/?$/i, '');
    try {
      const html = await gxLive(url + (url.includes('?') ? '&' : '?') + '_=' + Date.now());
      const tt = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
      if (!tt) return;
      const st = parseCrexTitle(tt.replace(/&amp;/g, '&').replace(/&#39;/g, "'"));
      if (st) { crexHtml = html; if (crexState && crexState.fb && SV.last && ahead(SV.last, st) && Date.now() - SV.ok < 60e3) return;   // an old copy of the page never replaces a newer score
        pageAt2 = Date.now(); crexState = st; scoreHist.push({ t: Date.now(), balls: st.balls, runs: st.runs, wkts: st.wkts }); if (scoreHist.length > 400) scoreHist.shift(); }
    } catch (e) { $('cb_st').textContent = 'CREX fetch failed'; }
  }
  // ---- CREX scorecard: who is yet to bat, and each bowler's overs (fetched every 45s) ----
  let sc = { at: 0, ytb: [], bowl: [], ok: false };
  async function pollScorecard() {
    let url = store('crex_' + MID); if (!url || Date.now() - sc.at < 45000) return; sc.at = Date.now();
    url = url.split('#')[0].split('?')[0].replace(/\/(match-scorecard|scorecard|match-details|match-info|info|live|commentary|squads?|match-squads?)\/?$/i, '');
    try { const h = await gx(url + '/match-scorecard?_=' + Date.now()); rawSc = h; sc = Object.assign(parseScorecard(h), { at: Date.now() }); } catch (e) { sc.ok = false; }
  }
  function parseScorecard(html) {
    const body = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
    const toks = body.replace(/<[^>]+>/g, '|').replace(/&amp;/g, '&').replace(/&#39;/g, "'").split('|').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const isName = x => /^[A-Z][A-Za-z.'-]*(?: [A-Za-z.'-]+){0,3}$/.test(x) && x.length <= 32 && !/^(Yet|Did|Not|Bat|Batting|Bowling|Bowler|Batter|Extras|Total|Fall|Wickets?|Overs?|Runs|Partnership|Scorecard|Info|Live|Squads?|Commentary|Match|Innings)\b/i.test(x);
    // yet to bat: names after the LAST "Yet to bat"/"Did not bat" heading (= current innings)
    let ytb = [];
    const yi = toks.map((x, i) => /^(yet to bat|did not bat|yet to bat:|did not bat:)$/i.test(x) || /^(yet to bat|did not bat)\b/i.test(x) ? i : -1).filter(i => i >= 0).pop();
    if (yi !== undefined) { const inl = toks[yi].replace(/^(yet to bat|did not bat):?/i, '').trim(); const seq = (inl ? inl.split(/,\s*/) : []).concat(toks.slice(yi + 1, yi + 40)); for (const x of seq) { const n = x.replace(/,$/, '').replace(/\s*\((c|wk|c & wk)\)$/i, '').trim(); if (!n) continue; if (!isName(n)) { if (ytb.length) break; else continue; } n.split(/,\s*/).forEach(p => { if (isName(p) && ytb.length < 10) ytb.push(p); }); } }
    // bowlers: rows "Name O M R W" in the LAST bowling table
    const bowl = []; const bi = toks.map((x, i) => /^(bowler|bowling)$/i.test(x) ? i : -1).filter(i => i >= 0).pop();
    if (bi !== undefined) for (let i = bi + 1; i < toks.length - 4 && bowl.length < 12; i++) {
      const n = toks[i].replace(/\s*\((c|wk)\)$/i, ''); if (!isName(n)) continue;
      const o = toks[i + 1], m = toks[i + 2], r = toks[i + 3], w = toks[i + 4];
      if (/^\d+(\.\d)?$/.test(o) && /^\d+$/.test(m) && /^\d+$/.test(r) && /^\d+$/.test(w)) { const bb = Math.floor(+o) * 6 + Math.round((+o % 1) * 10), lb = Math.max(0, 24 - bb); bowl.push({ name: n, overs: +o, left: lb / 6, leftTxt: Math.floor(lb / 6) + (lb % 6 ? '.' + (lb % 6) : ''), runs: +r, wkts: +w }); i += 4; }
      else if (bowl.length && /^(fall|partnership|extras|total|batter|batting)/i.test(toks[i])) break;
    }
    // everyone who has batted, per batting section (Batter ... until Bowler)
    const batted = []; toks.forEach((x, i) => { if (!/^(batter|batters|batting|batsman)$/i.test(x)) return; const set = []; for (let k = i + 1; k < toks.length && k < i + 400; k++) { if (/^(bowler|bowling|yet to bat|did not bat|fall of wickets)/i.test(toks[k])) break; const n = toks[k].replace(/\s*\((c|wk|c & wk)\)$/i, ''); if (isName(n) && [1, 2, 3].some(d => /^\d+$/.test(toks[k + d] || ''))) set.push(n); } if (set.length) batted.push(set); });
    return { ytb, bowl, batted, ok: ytb.length > 0 || bowl.length > 0 };
  }
  let xi = { at: 0, teams: [] }, rawSc = '', rawXi = '';
  async function pollXI() {
    let url = store('crex_' + MID); if (!url || Date.now() - xi.at < 600000) return; xi.at = Date.now();
    url = url.split('#')[0].split('?')[0].replace(/\/(match-scorecard|scorecard|match-details|match-info|info|live|commentary|squads?|match-squads?)\/?$/i, '');
    for (const tab of ['/match-info', '/match-squads', '/squads', '/info']) { try { const hx = await gx(url + tab); rawXi += hx; const t = parseXI(hx); if (t.length) { xi.teams = t; return; } } catch (e) { } }
  }
  function parseXI(html) {
    const body = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
    const toks = body.replace(/<[^>]+>/g, '|').replace(/&amp;/g, '&').replace(/&#39;/g, "'").split('|').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const skip = /^(batter|bowler|all ?rounder|wk|wicket ?keeper|c|captain|\(c\)|\(wk\)|\(c & wk\)|bench|substitutes?|impact player|playing xi|playing 11|squad|squads)$/i;
    const isName = x => /^[A-Z][A-Za-z.'-]*(?: [A-Za-z.'-]+){1,3}$/.test(x) && x.length <= 32;
    const teams = [];
    toks.forEach((x, i) => { if (!/^playing (xi|11)$/i.test(x)) return; const t = []; for (let k = i + 1; k < toks.length && t.length < 11 && k < i + 120; k++) { const n = toks[k].replace(/\s*\((c|wk|c & wk)\)$/i, '').trim(); if (/^(bench|substitutes?|squad|playing (xi|11))$/i.test(n)) break; if (skip.test(n)) continue; if (isName(n) && !t.includes(n)) t.push(n); } if (t.length >= 8) teams.push(t); });
    return teams;
  }
  const same = (a, b) => { const A = a.toLowerCase().split(' '), B = b.toLowerCase().split(' '); return A[A.length - 1] === B[B.length - 1] && A[0][0] === B[0][0]; }, samePl = same;   // samePl = players; inside tick() "same" means teams
  // yet to bat: from the live scorecard; if it isn't shown, playing XI minus everyone who has batted
  function yetToBat(st) {
    if (sc.ytb && sc.ytb.length) return { names: sc.ytb, src: 'scorecard' };
    const crease = (st.batters || []).map(b => b.name);
    const team = (xi.teams || []).find(t => crease.some(c => t.some(n => same(n, c))));
    if (!team) return { names: [], src: null };
    const set = (sc.batted || []).find(b => crease.some(c => b.some(n => same(n, c)))) || crease;
    return { names: team.filter(n => !set.some(b => same(b, n)) && !crease.some(c => same(c, n))), src: 'playing XI' };
  }
  // how many real batters are left: the ones at the crease + yet to bat, by their batting average in this league (CREX form if not in the data)
  function battingLeft(st) {
    const Y = yetToBat(st), names = Y.names; const info = names.map(n => ({ name: n, role: batterRole(st, n) }));
    const real = info.filter(x => x.role === 'top' || x.role === 'mid').length, tail = info.filter(x => x.role === 'tail').length, unk = info.length - real - tail;
    return { info, real, tail, unk, ok: names.length > 0 || Y.src === 'playing XI', src: Y.src };
  }
  const formBusy = {};
  async function getForm(name, full) {
    const parts = (full || name).toLowerCase().replace(/[^a-z ]/g, '').trim().split(/\s+/), sur = parts[parts.length - 1], ini = (name.trim()[0] || '').toLowerCase(), key = (full || name).toLowerCase();
    if (form[key] && Date.now() - form[key].at < 3600e3) return form[key].form;
    const links = [...new Set(((crexHtml || '') + (rawSc || '') + (rawXi || '')).match(/(?:https:\/\/crex\.com)?\/player\/[a-z0-9-]+/gi) || [])];
    const slugOf = l => l.replace(/^.*\/player\//, '').replace(/-[A-Za-z0-9]{2,4}$/, '').toLowerCase();
    // 1st choice: the full CREX name (kusal-mendis); 2nd: same surname AND same first initial; never just the surname
    let hit = full ? links.find(l => slugOf(l) === parts.join('-')) : null;
    if (!hit) { const c = links.filter(l => { const s = slugOf(l).split('-'); return s[s.length - 1] === sur && s[0][0] === ini; }); if (c.length === 1) hit = c[0]; }
    if (!hit) { form[key] = { form: null, at: Date.now() }; return null; }
    const base = hit.startsWith('http') ? hit : 'https://crex.com' + hit;
    // the player page shows only his last 10; his "/matches" page (the "Recent Form >" link) lists ALL his innings: read both, keep the longer list
    let f1 = [], f2 = [];
    try { f1 = parseForm((await gx(base)).replace(/<[^>]+>/g, ' ')); } catch (e) { }
    try { const h2 = (await gx(base + '/matches')).replace(/<[^>]+>/g, ' '); f2 = parseForm(h2, true); if (!f2.length) f2 = parseForm('Batting Recent Form ' + h2, true); } catch (e) { }
    // both lists together (the profile's last 10 first, then the rest of his innings from /matches)
    const fAll = f1.slice(), keyF = x => x.fmt + '|' + x.runs + '|' + x.balls + '|' + x.notOut, have = new Set(fAll.map(keyF)); for (const x of f2) if (!have.has(keyF(x))) { fAll.push(x); have.add(keyF(x)); } if (!fAll.length) { form[key] = { form: null, at: Date.now() }; return null; }
    form[key] = { form: fAll, at: Date.now(), link: hit, n: fAll.length }; return fAll;
  }
  // momentum: run rate over last ~18 balls vs innings run rate
  function momentumShift(st) {
    const past = scoreHist.filter(h => h.balls <= st.balls - 18 && h.wkts <= st.wkts);
    if (!past.length || st.balls < 30) return 0;
    const p = past[past.length - 1], recent = (st.runs - p.runs) / ((st.balls - p.balls) / 6), overall = st.runs / (st.balls / 6);
    return Math.max(-2, Math.min(2, 0.35 * (recent - overall)));
  }
  // ---- this season's scoring, fetched automatically from the CREX series page (no typing needed) ----
  let pageTxt = '', pageAt = 0;
  // market-move memory: odds of the batting team before/after each wicket, four and six, and 12 balls later (kept across matches)
  let prevS = null, pendEv = null, moves = []; try { moves = JSON.parse(store('moves') || '[]'); } catch (e) { moves = []; }
  const roleCache = {};
  function batterRole(st, name) { const k = st.pk + '|' + name; if (k in roleCache) return roleCache[k]; let r = null;
    const Bl = T.B && T.B[st.pk]; if (Bl) { const pi = findPlayer(Bl, name, -1); if (pi >= 0) { const rs = Bl.r.filter(x => x[1] === pi).map(x => x[6]); if (rs.length >= 5) { const avg = rs.reduce((a, b) => a + b, 0) / rs.length; r = avg < 12 ? 'tail' : avg >= 22 ? 'top' : 'mid'; } } }
    return (roleCache[k] = r); }
  let bets = []; try { bets = JSON.parse(store('bets') || '[]'); } catch (e) { bets = []; }
  { const seen = new Set(); bets = bets.filter(b => { const k = [b.mid, b.type, b.label, b.side || '', b.tier || 'all-in'].join('|'); if (seen.has(k)) return false; seen.add(k); b.k = k; return true; }); }  // old versions saved one call per line move
  if (!GM_getValue('fix43')) { bets = bets.filter(b => b.type !== 'match'); GM_setValue('fix43', 1); GM_setValue('entry_' + MID, ''); }
  if (!GM_getValue('fix69')) { bets = bets.filter(b => { const u = GM_getValue('crex_' + b.mid) || ''; return !/(^|\/)[a-z]+-a-vs-|-vs-[a-z]+-a-|lions/i.test(u); }); GM_setValue('bets', JSON.stringify(bets)); GM_setValue('fix69', 1); }
  const saveBets = () => store('bets', JSON.stringify(bets.slice(-3000)));
  const DSTY = '<div style="color:#aaa;font-size:11px;margin:2px 0 0 8px">', openRows = new Set();
  const saveMoves = () => { if (moves.length > 5000) moves = moves.slice(-5000); store('moves', JSON.stringify(moves)); };
  let auto = { at: 0, team: [], league: [], src: '' };
  async function autoSeason(st) {
    if (Date.now() - auto.at < 20 * 60e3 || !crexHtml) return;
    auto.at = Date.now();
    const m = crexHtml.match(/href="(\/series\/[^"#?]+?)(?:\/(?:matches|overview|points-table|squads|news|stats)[^"]*)?"/i); if (!m) { auto.err = 'no series link'; return; }
    try {
      const base = 'https://crex.com' + m[1].replace(/\/(matches|overview|points-table|squads|news|stats).*$/, '');
      const txt = (await gx(base + '/matches')).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
      const re = /\b([A-Z][A-Z0-9]{1,5}(?:-[AW])?)\s+(\d{2,3})(?:\/(\d{1,2}))?\s+\(?(\d{1,2})\.(\d)\)?/g; let r; const team = [], league = [];
      while ((r = re.exec(txt))) {
        const runs = +r[2], w = r[3] === undefined ? 10 : +r[3], ov = +r[4] + (+r[5]) / 6;
        if (runs < 40 || !(ov >= 19.9 || w >= 10)) continue;          // full innings only (not a chase that finished early)
        league.push(runs); if (st.team && r[1].replace(/-W$/, '') === st.team.replace(/-W$/, '')) team.push(runs);
      }
      auto.team = team; auto.league = league; auto.src = base.split('/series/')[1]; auto.err = league.length ? '' : 'no scores on series page';
    } catch (e) { }
  }
  function seasonList() {
    const manual = (store('season_' + MID) || '').split(/[ ,]+/).map(Number).filter(x => x > 40);
    if (manual.length >= 3) return { s: manual, how: 'typed' };
    if (auto.team.length >= 3) return { s: auto.team, how: 'auto team ' + auto.team.length };
    if (auto.league.length >= 6) return { s: auto.league, how: 'auto league ' + auto.league.length };
    return { s: [], how: '' };
  }
  function seasonShift(st) {
    const { s } = seasonList();
    if (st.inn !== 1) return 0;
    if (s.length < 3) {   // no live season list: use this season's games already in the bot's data (last 120 days of the league)
      const R = st.pk && T.P[st.pk] && T.P[st.pk].R && T.P[st.pk].R[1];
      return R ? Math.max(-2.5, Math.min(2.5, (R[1] - R[2]) / 20)) : 0;
    }
    const base = (st.pk && T.P[st.pk] && T.P[st.pk].D[1] && T.P[st.pk].D[1][T.P[st.pk].cps[4]]) || (st.lg && (T.L[[st.lg, 1, 0, 0, 0, 20].join('|')] || T.L[[st.lg, 1, 0, 0, 20].join('|')])) || T.S[[st.women ? 'w' : 'm', 1, 0, 0, 0, 20].join('|')]; if (!base) return 0;
    const hist = base[1 + PCT.indexOf(50)], mean = s.reduce((a, b) => a + b, 0) / s.length;
    return Math.max(-2.5, Math.min(2.5, (mean - hist) / 20));
  }

  // ---- beep ----
  let ac; const lastBeep = {};
  function beep(key) {
    if (muted || (lastBeep[key] && Date.now() - lastBeep[key] < 60000)) return; lastBeep[key] = Date.now();
    try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination); g.gain.value = 0.15; o.start(); o.stop(ac.currentTime + 0.35); } catch (e) { }
  }

  const pct = x => Math.round(x * 100) + '%';
  const color = l => l === 'green' ? '#1f6f2f' : l === 'amber' ? '#8a7300' : l === 'test' ? '#1d3f63' : 'transparent';

  $('cb_out').onclick = e => { let el = e.target; while (el && el !== $('cb_out') && !(el.dataset && el.dataset.k)) el = el.parentNode; if (!el || !el.dataset || !el.dataset.k) return; const k = el.dataset.k; openRows.has(k) ? openRows.delete(k) : openRows.add(k); el.querySelectorAll('.cbd').forEach(d => d.style.display = openRows.has(k) ? 'block' : 'none'); };
  const v0over20 = () => /\b(2[5-9]|[3-5]\d) Over\b/i.test(bodyText().slice(0, 20000));
  const SEEN = {}, ALIVE = {}, WHY = {};
  const lastPl = {}, nameMem = {}, LAG = { sk: '', base: {}, now: {}, at: 0 };
  let matchInsane = false, lastSS = null, sessEv = null; const sessPrev = {}; let sessMoves = []; try { sessMoves = JSON.parse(store('sessMoves') || '[]'); } catch (e) { }
  function showHub() { let hub = {}; try { hub = JSON.parse(GM_getValue('hub') || '{}'); } catch (e) { }
    const other = Object.entries(hub).filter(([k, h]) => k !== MID && h.calls && h.calls.length && Date.now() - h.t < 90000);
    $('cb_hub').innerHTML = other.length ? other.map(([k, h]) => `<div style="background:#1f6f2f;padding:3px;margin:2px 0;border-radius:4px">⚡ <b>other tab: ${h.title}</b><br>${h.calls.join('<br>')}</div>`).join('') : ''; }
  if (typeof GM_addValueChangeListener === 'function') GM_addValueChangeListener('hub', (n, o, nv, remote) => { if (remote) { showHub(); try { const h = JSON.parse(nv || '{}'); if (Object.entries(h).some(([k, x]) => k !== MID && x.calls && x.calls.length)) beep('hub'); } catch (e) { } } });
  // Vegas changes match inside the same tab without reloading: start fresh for the new match
  const midNow = () => (location.hash.match(/fullMarket\/([\w-]+)/) || [])[1] || (location.host + location.pathname + location.hash).replace(/[^\w-]+/g, '_').slice(-60);
  const URL_ID = midNow();   // the page address when the bot started (MID can also carry team names, so compare addresses only)
  window.addEventListener('hashchange', () => { if (midNow() !== URL_ID) location.reload(); });
  async function tick() {
    if (midNow() !== URL_ID) { location.reload(); return; }
    if (Date.now() - lastCrex > 5000) { lastCrex = Date.now(); pollCrex(); pollScorecard(); pollXI(); }
    const v = parseVegas(bodyText(), document.title);
    const st = crexState;
    if (st) { const ct = (crexHtml.match(/<title[^>]*>([^<]*)/) || [, ''])[1] + ' ' + (store('crex_' + MID) || '').replace(/[-/]/g, ' '), lt = bodyText().slice(0, 3000) + ' ' + ct;
      // the CREX title/link names the competition reliably; Vegas menus can mention other leagues (e.g. IPL markets) — use them only if CREX says nothing
      // ONE rule for every competition: the league/format comes from CREX only (never from the exchange's menus, e.g. "Twenty20 Big Bash" in the top bar)
      const link = store('crex_' + MID) || '';
      const fmtL = /-(?:odi|one-day|list-a|youth-odi|50-over)-/i.test(link) || /\b(one[- ]?day|odi|list[- ]a|50[- ]over|vijay hazare|hazare)\b/i.test(ct) ? 'one-day'
        : /-(?:t20i?|t10|100b|t20-blast)-/i.test(link) || /\bt20/i.test(ct) ? 'T20' : (st.balls > 120 || v0over20() ? 'one-day' : null);
      st.fmtL = fmtL;
      st.test = /-(?:test|four-day|first-class|unofficial-test)-/i.test(link) || /\b(Test|First[- ]Class|4[- ]Day|Sheffield Shield|Ranji|County Championship|Plunket|Quaid)\b/i.test(ct);   // multi-day match: players use Test/first-class form; sessions are not called
      st.lg = detectLeague(ct, st.women); st.pk = detectPhase(ct, st.women);
      if (st.pk && fmtL && T.P[st.pk] && ((T.P[st.pk].fmt === 'ODI') !== (fmtL === 'one-day'))) st.pk = null;   // a 50-over match never uses T20 history (and the reverse)
      if (fmtL === 'one-day') st.lg = null;
      const tx0 = st.opp + ' ' + ct + ' ' + (st.team || ''); st.second = /[a-z] A\b(?! [a-z])/.test(tx0) || /\b(Lions|Wolves|XI|Emerging|Development|Academy|Select|Invitational|U-?19|Under[- ]19|U-?23)\b/i.test(tx0) || catOf(((link.match(/cricket-live-score\/(.+?)-vs-(.+?)-\d+(?:st|nd|rd|th|only)-/) || []).slice(1).join('-')), 1) !== 'senior' || /-A$/.test(st.team || '');
      if (st.second) { st.lg = null; st.pk = null; }
      // national sides with no series name: ODI / T20I data, exact team names only
      if (!st.pk && !st.second) { const ik = (fmtL === 'one-day' ? 'ODI' : 'T20I') + (st.women ? ' Women' : ' Men'), XI = T.P[ik] && T.P[ik].X;
        const exact = n => [...NAT].some(t => norm(t) === norm(bareTeam(n)));   // real national sides only (Citizens Bank v Fortune is not a T20I)
        if (XI && exact(st.opp) && findTeam(XI, st.team) >= 0) st.pk = ik; }
      // anything else (A / U19 / Lions, Vijay Hazare, SMAT, county, any domestic league the bot has no built-in data for): these two sides' OWN CREX history
      if (!st.pk) { const oneDay = fmtL ? fmtL === 'one-day' : (st.balls > 120 || v0over20()); st.second = true; st.own = true; st.lg = null;
        { const sl = (link.match(/cricket-live-score\/(.+?)-vs-(.+?)-\d+(?:st|nd|rd|th|only)-/) || []).slice(1); if (sl.length && sl.join() !== (aT.codes || []).join()) { aT.codes = sl; aBuild(); } }
        aTeamHistory(link, oneDay);
        const key = oneDay ? 'A teams (one-day)' : 'A teams (T20)'; if (T.P[key]) st.pk = key; st.aKey = key; } }
    if (st && st.pk) { updateLeague(st.pk); if (/^(ODI|T20I) /.test(st.pk)) intlUpdate().catch(() => { }); }   // this season's newest matches of THIS competition, straight from CREX, while you watch
    if (!st) { $('cb_st').textContent = store('crex_' + MID) ? 'waiting for CREX…' : (auto.find || 'finding this match on CREX…') + ' (or paste the CREX link)'; return; }
    autoSeason(st);
    const shift = momentumShift(st) + seasonShift(st);
    const ov = Math.floor(st.balls / 6) + '.' + (st.balls % 6);
    $('cb_st').textContent = `${st.second ? 'own-team CREX history ' + (T.P[st.aKey] ? T.P[st.aKey].X.r.length + ' innings' : 'loading…') + (aT.txt ? ' (' + aT.txt + ')' : '') : st.pk || st.lg || 'all-T20'}${st.pk && !(st.lg && T.P[st.pk].fmt === 'T20') ? ' (league tables)' : ''} · ${st.team} ${st.runs}/${st.wkts} (${ov})${st.target ? ' need ' + (st.target - st.runs) : ''}  shift ${shift.toFixed(1)}/ov · season ${seasonList().how || (st.pk && T.P[st.pk] && T.P[st.pk].R && T.P[st.pk].R[1] ? 'this season ' + T.P[st.pk].R[1][0] + ' inns, median ' + Math.round(T.P[st.pk].R[1][1]) + ' vs all-time ' + Math.round(T.P[st.pk].R[1][2]) : 'none') }${upd.txt ? ' · ' + upd.txt : ''}`;
    { const tpN = crexHtml.replace(/&q;|&quot;/g, '"').replace(/&s;/g, "'").match(/"team1":\{"name":"([^"]+)"[^{}]*\},"team2":\{"name":"([^"]+)"/);
      if (tpN) { const A = tpN[1], B = tpN[2], is = (c, n) => norm(c) === norm(n), put = (c, o) => { if (!c || FULLN[c]) return; const f = is(o, A) ? B : is(o, B) ? A : abbrMatch(c, A) && !abbrMatch(c, B) ? A : abbrMatch(c, B) && !abbrMatch(c, A) ? B : null; if (f) FULLN[c] = f; }; put(st.team, st.opp); put(st.opp, st.team); } }
    const fullT = FULLN[st.team] || st.team, fullO = FULLN[st.opp] || st.opp;
    const rows = []; const now = new Date().toISOString();
    // ---- session line moves: after a wicket/boundary, how far did Vegas move each line vs how far the fair line really moved ----
    if (lastSS && lastSS.inn === st.inn && st.balls - lastSS.balls <= 2) { const dr = st.runs - lastSS.runs, ty = st.wkts > lastSS.wkts ? 'wicket' : dr >= 6 ? 'six' : dr >= 4 ? 'four' : null;
      if (ty) sessEv = { type: ty, balls: st.balls, inn: st.inn, wkts: st.wkts, before: JSON.parse(JSON.stringify(sessPrev)), done: {} }; }
    lastSS = { inn: st.inn, runs: st.runs, wkts: st.wkts, balls: st.balls };
    if (sessEv && (st.inn !== sessEv.inn || st.balls - sessEv.balls > 12)) sessEv = null;
    const isOD = (st.pk && T.P[st.pk] && T.P[st.pk].fmt === 'ODI') || /one-day/.test(st.aKey || '') || st.balls > 120 || v0over20();
    // whose line is it? Lines name the team (6 Over THAWU19). At the innings break the lines are for the CHASING side: analyse them from 0/0 with the target
    const cd = x => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/W/g, ''), same = (x, t) => { if (!t) return false; if (cd(x) === cd(t) || cd(t).startsWith(cd(x)) || cd(x).startsWith(cd(t)) || abbrMatch(x, t)) return true;
      const b0 = cd(x).replace(/U\d\d$/, ''), ws = String(t).split(/\s+/).filter(w => !/^(women|w|u\d\d|a|xi)$/i.test(w));   // THAWU19 ~ Thailand U19 Women, SLW ~ Sri Lanka Women, INDA ~ India A
      return ws.length > 0 && [b0, b0.replace(/A$/, '')].some(base => base.length >= 2 && (base === ws.map(w => w[0]).join('').toUpperCase() || (base.length >= 3 && ws[0].toUpperCase().startsWith(base.slice(0, 3))))); };
    { const ab = [...new Set(v.sessions.map(x => x.team).filter(Boolean))];
      const LT = st.pk && T.P[st.pk] && T.P[st.pk].X, full = c => { if (!LT || !c) return c; const k = findTeam(LT, c); return k >= 0 ? LT.t[k] : c; };
      const fits = x => [st.team, st.opp, full(st.team), full(st.opp)].some(t => same(x, t) || same(x.replace(/W$|U19$/i, ''), t)) || [st.team, st.opp].some(t => cd(t).slice(0, 1) === cd(x).slice(0, 1) && (abbrMatch(cd(t), full(x)) || abbrMatch(cd(x), full(t))));
      // the bot NEVER drops a working link on a name check any more: if the line codes don't fit, it searches CREX again and switches only when it finds a match that fits better
      if (ab.length && !ab.some(fits)) { forceFind = ab; } else forceFind = null; }
    const isBat = x => !x || same(x, st.team) || !same(x, st.opp);   // only a line that clearly names the other side counts as theirs
    const otherLines = v.sessions.filter(s => s.team && !isBat(s.team));
    if (st.inn === 1 && otherLines.length && (st.wkts >= 10 || st.balls >= (isOD ? 300 : 120))) {   // innings break
      const first = st.team; Object.assign(st, { inn: 2, target: st.runs + 1, team: st.opp, opp: first, runs: 0, wkts: 0, balls: 0, batters: [] });
    }
    for (const s of v.sessions) if (s.over === 'full') s.over = isOD ? 50 : 20;  // innings-total line = 20 / 50 overs
    // session bets only: T20 6/10/15/20, one-day 10/15/.../50 — over-by-over and odd lines are ignored
    const SESS = isOD ? [5, 10, 15, 20, 25, 30, 35, 40, 45, 50] : [6, 10, 15, 20];
    // a team-total line can never be below the runs already scored: small numbers (6/6 at 150/2) are 'runs in that one over' markets — not sessions
    v.sessions = v.sessions.filter(s => SESS.includes(+s.over) && !((s.inns || st.inn) === st.inn && Math.max(s.no, s.yes) < st.runs) && Math.max(s.no, s.yes) >= Math.max(20, s.over * 2.5));   // e.g. '36 over ENG run 6/6' = runs in that one over  // Premium 'innings total' = last checkpoint (20 / 50 overs)
    let PIT = null; try { const w0 = st.pk && winCheck(st, pageTxt || '', {}); PIT = w0 && w0.pitch; } catch (e) { }   // batting / bowling pitch read from the target or the scoring rate vs this venue
    const lastFair = {};
    for (const s of v.sessions) {
      if (s.inns && s.inns !== st.inn) continue;  // Premium line for the other innings
      if (s.team && !isBat(s.team)) { rows.push({ lvl: 'none', html: `<b>${s.over} ov ${s.team}</b> ${s.no}/${s.yes} → checked when ${s.team}'s innings starts`, key: 's' + s.over + s.team }); continue; }
      const e = Math.floor(s.over) * 6 + Math.round((s.over % 1) * 10);
      const useLeague = st.pk && T.P[st.pk] && (!st.lg || T.P[st.pk].fmt !== 'T20');
      if (st.second) { const Lp = st.pk && T.P[st.pk], A = Lp && Lp.cps.includes(s.over) ? angleCheck(st, { no: s.no, yes: s.yes }, s.over, pageTxt) : null;
        if (st.wkts >= 10 || st.balls >= s.over * 6) { rows.push({ lvl: 'none', html: `<b>${s.over} ov</b> ${s.no}/${s.yes} → innings/over already done`, key: 's' + s.over }); continue; }
        if (!A || A.fairPos == null) {   // few A-team matches: use EVERY innings they have — runs these sides added from this over to the line's over (same wickets ±2 if possible)
          const F = Lp && aFallback(Lp, st, s.over);
          if (!F) { rows.push({ lvl: 'none', html: `<b>${s.over} ov</b> ${s.no}/${s.yes} → skip (no own-team innings reached ${s.over} overs yet)`, key: 's' + s.over }); continue; }
          F.pNo = F.list.filter(x => x < s.no).length / F.n; F.pYes = F.list.filter(x => x > s.yes).length / F.n;
          const gN = s.no - F.fair, gY = F.fair - s.yes, side = gN >= 4 ? 'NO' : gY >= 4 ? 'YES' : null, p = side === 'NO' ? F.pNo : F.pYes;
          const good = side && p >= 0.7;
          rows.push({ lvl: good ? 'amber' : 'none', html: `<b>${s.over} ov</b> ${s.no}/${s.yes} · fair ${F.fair} (all ${F.n} own-team innings${F.wk ? ', similar wickets' : ''}) → <b>${good ? 'GOOD BET ' + side + ' ' + (side === 'NO' ? s.no : s.yes) + ' — ' + Math.round(p * 100) + '% (small sample, never all-in)' : side ? 'lean ' + side + ' ' + Math.round(p * 100) + '% (under 70%)' : 'skip (line is near fair)'}</b>${DSTY}from ${st.runs}/${st.wkts} they would have made: ${F.list.join(', ')}</div>`, key: 's' + s.over }); continue; }
        const sideA = s.no - A.fairPos >= 4 ? 'NO' : A.fairPos - s.yes >= 4 ? 'YES' : null, pA = sideA === 'NO' ? A.pNoPos : A.pYesPos;
        const good = sideA && pA >= 0.7 && (sideA === 'NO' ? A.noVotes : A.yesVotes) >= 0.7 * A.used && A.used >= 4;
        rows.push({ lvl: good ? 'amber' : 'none', html: `<b>${s.over} ov</b> ${s.no}/${s.yes} · fair ${A.fairPos} (own A-team history, ${A.fairN} inns) → <b>${good ? 'GOOD BET ' + sideA + ' ' + (sideA === 'NO' ? s.no : s.yes) + ' (A teams: never all-in)' : 'skip'}</b>`, key: 's' + s.over }); continue; }
      const d = (useLeague ? phaseDist(st, e, shift) : null) || sessionDist(st, e, shift);
      if (!d) { rows.push({ lvl: 'none', html: `<b>${s.over} ov</b> ${s.no}/${s.yes}${s.status !== 'open' ? ' <i>(' + s.status + ')</i>' : ''} → skip (no history for this line)`, key: 's' + s.over }); continue; }
      const j = judgeSession(s, d);
      // every combination (team, opponent, venue, innings, toss x all-time, this season, last 3 seasons, last 10 from here, each season, all leagues) — ALL-IN only when 8+ and 80% agree
      let angTxt = '', checked = false;
      const Lp = st.pk && T.P[st.pk], unitA = Lp && Lp.fmt === 'Hundred' ? 5 : 6, cA = e / unitA;
      if (Lp && Lp.cps.includes(cA)) {
        if (!pageTxt || Date.now() - pageAt > 60e3) { pageTxt = venueOf(crexHtml) + ' ' + crexHtml.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); pageAt = Date.now(); }
        const A = angleCheck(st, { no: s.no, yes: s.yes }, cA, pageTxt);
        if (A && A.fairPos != null) { j.median = A.fairPos; j.fairAll = A.fairAll; j.pNo = A.pNoPos; j.pYes = A.pYesPos; const gp = j.call.startsWith('NO') ? s.no - A.fairPos : j.call.startsWith('YES') ? A.fairPos - s.yes : 0;
          if (/^(NO|YES)/.test(j.call) && gp < 4) { j.call = 'skip (gap ' + (+gp.toFixed(1)) + ' from this position)'; j.level = 'none'; }
          if (/^skip/.test(j.call) && !/position/.test(j.call)) { const gN = s.no - A.fairPos, gY = A.fairPos - s.yes; if (gN >= 4) j.call = 'NO ' + s.no; else if (gY >= 4) j.call = 'YES ' + s.yes; } }
        if (A && A.used >= 5) { checked = true;
          const side = j.call.startsWith('NO') ? 'NO' : j.call.startsWith('YES') ? 'YES' : null;
          const agree = side === 'NO' ? A.noVotes : side === 'YES' ? A.yesVotes : Math.max(A.noVotes, A.yesVotes);
          // recent form must agree too (this season / last 3 seasons / last 10 from here): old seasons can't outvote what is happening now
          const rec = A.out.filter(o => o.under !== null && !o.small && /this season|last 3 seasons|last 10 from here/.test(o.name)), rAg = rec.filter(o => side === 'NO' ? o.under >= 0.65 : o.over / o.n >= 0.65).length, recT = rec.filter(o => /team|vs /.test(o.name)), rAgT = recT.filter(o => side === 'NO' ? o.under >= 0.65 : o.over / o.n >= 0.65).length, recOk = rec.length >= 3 && rAg >= 0.7 * rec.length && (recT.length < 3 || rAgT >= 0.7 * recT.length);
          A.recTxt = `recent ${rAg}/${rec.length}, this team/opponent recent ${rAgT}/${recT.length}`;
          if (side && agree >= 8 && agree >= 0.8 * A.used && recOk && st.generic) { j.call = 'GOOD BET ' + j.call + ' (general history only – no team data, not all-in)'; j.level = 'amber'; }
          // short lines (12 overs or less) swing on one big over: they need a 6-run gap for all-in (VID 12 ov NO 87 lost by 1 run with a 5-run gap)
          else if (side && agree >= 8 && agree >= 0.8 * A.used && recOk && s.over <= 12 && (side === 'NO' ? s.no - j.median : j.median - s.yes) < 6) { j.call = 'GOOD BET ' + j.call + ' (short line: all-in needs a 6-run gap)'; j.level = 'amber'; }
          else if (side && agree >= 8 && agree >= 0.8 * A.used && recOk) { j.call = 'ALL-IN OK ' + j.call; j.level = 'green'; }
          else if (side && (side === 'NO' ? j.pNo : j.pYes) >= 0.7 && rec.length >= 3 && rAg >= 0.7 * rec.length && agree >= 0.7 * A.used) { j.call = 'GOOD BET ' + side + ' ' + (side === 'NO' ? s.no : s.yes) + ' (not all-in: ' + agree + '/' + A.used + ' checks, recent ' + rAg + '/' + rec.length + ')'; j.level = 'amber'; }
          else if (side) { j.call = 'skip (' + agree + '/' + A.used + ' checks ' + side + ', recent ' + rAg + '/' + rec.length + ')'; j.level = 'none'; }
          // TESTED RULE (walk-forward replay of 82,998 lines, IPL/BBL/PSL/CPL/T20I, only data before each match): the from-position chance is honest —
          // calls at 90%+ won 91%, at 85%+ won 88%, at 80% won 85%. So ALL-IN needs 90%+, GOOD BET needs 85%+.
          { const pS = side === 'NO' ? j.pNo : side === 'YES' ? j.pYes : null, pc = pS == null ? '?' : Math.round(pS * 100) + '%';
            if (j.level === 'green' && !(pS >= 0.9)) { if (pS >= 0.85) { j.call = 'GOOD BET ' + j.call.replace(/^ALL-IN OK /, '') + ' (chance ' + pc + ': all-in needs 90%)'; j.level = 'amber'; } else { j.call = 'skip (chance ' + pc + ' from this position: under 85%)'; j.level = 'none'; } }
            else if (j.level === 'amber' && !(pS >= 0.85)) { j.call = 'skip (chance ' + pc + ' from this position: under 85%)'; j.level = 'none'; }
            else if (j.level === 'green' || j.level === 'amber') j.call += ' · chance ' + pc; }
          // CHASE RULE: in a chase the target decides how teams bat. The line must also hold in past chases of a similar target (±15), or it is no call.
          // (GG chasing 221 in the ILT20 Qualifier: 20 ov 192 looked NO 95% from all innings, but ILT20 chases of 206–236 made 210, 171, 188, 194, 191, 74, 163, 206, 108, 155 — 192+ in 3 of 10)
          if (st.inn === 2 && st.target) { const sideC = side || 'NO'; const CH = chaseList(st.pk, cA, st.target, st);
            if (CH && CH.list.length >= 6) { const pC = sideC === 'NO' ? CH.list.filter(x => x < s.no).length / CH.list.length : CH.list.filter(x => x > s.yes).length / CH.list.length, pcC = Math.round(pC * 100) + '%';
              const txtC = `chases of ${st.target - 15}–${st.target + 15}${CH.pos ? ' from a similar position' : ''} (${CH.src}, ${CH.list.length}): ${CH.list.slice(0, 12).join(', ')} → ${sideC} ${pcC}`;
              j.pNo = CH.list.filter(x => x < s.no).length / CH.list.length; j.pYes = CH.list.filter(x => x > s.yes).length / CH.list.length;   // the headline chance in a chase = what similar chases did
              if (j.level === 'green' && pC < 0.9) { j.level = pC >= 0.85 ? 'amber' : 'none'; j.call = (pC >= 0.85 ? 'GOOD BET ' + j.call.replace(/^ALL-IN OK /, '') : 'skip') + ' (' + txtC + ')'; }
              else if (j.level === 'amber' && pC < 0.85) { j.level = 'none'; j.call = 'skip (' + txtC + ')'; }
              else if (j.level === 'none' && /^WAIT/.test(j.call) === false && pC < 0.85) j.call = j.call.replace(/^skip \(/, 'skip (' + txtC + ' · ');
              else j.call += ' · ' + txtC;
              j.chaseTxt = txtC; } }
          // YOUR RULE (Visakhapatnam lesson): on a batting ground / batting pitch, a session NO is only taken right after 2–3 boundaries in a row, when the line has jumped
          if ((j.level === 'green' || j.level === 'amber') && side === 'NO') { const VP = venuePar(st.pk, pageTxt); const batGround = (VP && VP.batting) || /batting|scoring above/i.test(PIT || '');
            if (batGround) { const h12 = scoreHist.filter(x => x.balls <= st.balls - 12 && x.balls >= st.balls - 18).pop(), r12 = h12 ? st.runs - h12.runs : 0, burst = r12 >= (isOD ? 14 : 20);
              if (!burst) { j.call = `WAIT: ${VP && VP.batting ? 'batting ground (' + VP.txt + ')' : 'batting pitch'} — take NO only after 2–3 boundaries in a row, when the line jumps (now ${s.no})` + (j.chaseTxt ? ' · ' + j.chaseTxt : ''); j.level = 'none'; }
              else j.call += ' · after a boundary burst (' + r12 + ' in 2 overs)'; } }
          angTxt = `<div style="color:#aaa;font-size:11px;margin:2px 0 0 8px">${A.team} vs ${A.opp} · ${A.venue === '?' ? 'venue ?' : A.venue}${A.toss === null ? '' : ' · toss ' + ['won, bat', 'won, field', 'lost'][A.toss]}${A.GD ? `<br><b>pitch rule: ${A.GD.changed ? 'ground has changed, only the last ' + A.GD.years + ' years count' : 'ground is the same as before, all years count'} (${A.GD.n} recent, ${A.GD.old} older matches) → ${Math.abs(A.pitchAdj) < 0.5 ? 'no change to this line' : (A.pitchAdj > 0 ? '+' : 'minus ') + Math.abs(A.pitchAdj).toFixed(1) + ' runs on this line'}</b>` : ''}<br>past innings from ${A.pos} · ${A.out.length} combinations checked, ${A.out.filter(o => o.under === null).length} never happened from here:<br>` +
            A.out.filter(o => o.under !== null).sort((x, y) => y.name.split('+').length - x.name.split('+').length || y.n - x.n).map(o => o.under === null ? `${o.name}: never at this position` : (o.small ? '(small, not counted) ' : '') + `${o.name}: reached ${s.yes} ${o.over}/${o.n} · under ${s.no} ${o.uN}/${o.n} · last: ${o.recent.join(', ')}`).join('<br>') + '</div>';
        }
      }
      sessPrev[s.over] = { no: s.no, fair: j.median }; lastFair[+s.over] = { pNo: j.pNo, pYes: j.pYes };
      if (sessEv && sessEv.before[s.over] && s.status === 'open') { const b0 = sessEv.before[s.over], dL = s.no - b0.no, dF = j.median - b0.fair;
        if (dL !== 0 && !sessEv.done[s.over]) { sessEv.done[s.over] = { dL, dF }; sessMoves.push({ type: sessEv.type, pk: st.pk, inn: st.inn, wkts: sessEv.wkts, left: e - sessEv.balls, dL, dF, mid: MID }); store('sessMoves', JSON.stringify(sessMoves.slice(-5000))); }
        const d = sessEv.done[s.over];
        if (d) { const ov = d.dL - d.dF, past = sessMoves.filter(m => m.type === sessEv.type && m.pk === st.pk && m.mid !== MID && Math.abs(m.left - (e - sessEv.balls)) <= 12);
          const avgL = past.length >= 3 ? past.reduce((a, m) => a + m.dL, 0) / past.length : null;
          j.evTxt = `<br><b>after ${sessEv.type.toUpperCase()}</b>: Vegas moved ${b0.no} → ${s.no} (${d.dL > 0 ? '+' : ''}${d.dL}), fair moved ${Math.round(b0.fair)} → ${Math.round(j.median)} (${d.dF >= 0 ? '+' : ''}${Math.round(d.dF)})` +
            (Math.abs(ov) >= 3 ? ` → <b>market ${ov < 0 ? 'dropped' : 'jumped'} ${Math.abs(Math.round(ov))} too far → ${ov < 0 ? 'YES' : 'NO'} side</b>` : ' → move about right') +
            (avgL != null ? ` · Vegas usually moves ${avgL > 0 ? '+' : ''}${avgL.toFixed(1)} after a ${sessEv.type} here (${past.length})` : ''); } }
      if (!checked && j.level !== 'none') { j.level = 'none'; j.call = 'skip (history check not run)'; }  // green only through the full check
      const hasSeason = seasonList().s.length >= 3 || !!(st.pk && T.P[st.pk] && T.P[st.pk].R && T.P[st.pk].R[1]);
      if (st.balls < 18 && !hasSeason && st.inn === 1) { j.call = 'skip (add season totals)'; j.level = 'none'; }
      // paper calls from 65% up, so every match gives results to learn from (never ALL-IN)
      if (j.level === 'none' && /^skip/.test(j.call) && !/chases of|WAIT|Test match/.test(j.call) && j.pNo != null && Math.max(j.pNo, j.pYes) >= 0.65) { const sd = j.pNo >= j.pYes ? 'NO' : 'YES'; j.call = `GOOD BET ${sd} ${sd === 'NO' ? s.no : s.yes} · ${Math.round(Math.max(j.pNo, j.pYes) * 100)}%`; j.level = 'amber'; }
      if (st.test && j.level !== 'none') { j.level = 'none'; j.call = 'skip (Test match: session lines are not called)'; }
      // LESSONS FROM THE LOST CALLS (52 settled calls, 30 Dec):
      // A) SET BATTERS: every ODI NO loss came with 1–2 wickets down while the side scored at the rate the line needed (IND 83/1, 127/1, SL 175/2).
      //    A session NO now needs the line to ask for 1.5+ runs an over MORE than the side is scoring now — otherwise the market is right and set batters will get there.
      // B) SHORT WINDOW: with 2 overs or less left, one boundary decides it (VID 12 ov lost by 1–2 runs, SL 25 ov by 5). NO needs the line 6+ runs above the score at the current rate.
      if (/^(ALL-IN OK|GOOD BET) NO/.test(j.call) && st.balls >= 12 && e > st.balls) { const left = e - st.balls, cur = st.runs / st.balls * 6, req = (s.no - st.runs) / left * 6, proj = st.runs + cur * left / 6;
        if (req - cur < 1.5) { j.call = `skip (set batters: line needs ${req.toFixed(1)}/ov, they score ${cur.toFixed(1)}/ov — NO needs 1.5+ more)`; j.level = 'none'; }
        else if (left <= 12 && s.no - proj < 6) { j.call = `skip (only ${left} balls left: line is ${Math.round(s.no - proj)} above the current rate — one boundary decides it)`; j.level = 'none'; } }
      // ALL-IN must be solid, not lucky (NO 169 said 94% while NO 165 said 65% at the same score): 4 runs either way may not change it by more than 12 points, and the last-overs count may not disagree
      if (j.level === 'green' && Lp && Lp.cps.includes(cA)) { const sN = /^ALL-IN OK NO/.test(j.call), A2 = angleCheck(st, sN ? { no: s.no - 4, yes: s.yes } : { no: s.no, yes: s.yes + 4 }, cA, pageTxt), p1 = sN ? j.pNo : j.pYes, p2 = A2 && (sN ? A2.pNoPos : A2.pYesPos), LO = lastOvers(st, sN ? s.no : s.yes, +s.over, pageTxt), pL = LO ? (sN ? 1 - LO.p : LO.p) : null;
        if ((p2 != null && p1 - p2 > 0.12) || (pL != null && pL < 0.8)) { j.level = 'amber'; j.call = j.call.replace(/^ALL-IN OK/, 'GOOD BET') + (pL != null && pL < 0.8 ? ` · not all-in: last-overs count says ${Math.round(pL * 100)}%` : ` · not all-in: 4 runs change it to ${Math.round(p2 * 100)}%`); } }
      // 1 Jan (Renegades 38/0 after 3, the bot said NO 93%): while a pair with at most one wicket down scores 10+ an over over the last two overs, no NO
      if (/^(ALL-IN OK|GOOD BET) NO/.test(j.call)) { const h12 = scoreHist.filter(x => x.balls <= Math.max(0, st.balls - 12)).pop(), r2 = h12 ? st.runs - h12.runs : st.runs, b2 = Math.max(6, h12 ? st.balls - h12.balls : st.balls);
        if (st.wkts <= 1 && st.balls >= 6 && r2 / b2 * 6 >= (isOD ? 8 : 10)) { j.call = `skip (they are hitting: ${r2} off the last ${b2} balls with ${st.wkts} down, no NO now)`; j.level = 'none'; } }
      const cm = j.call.match(/^(ALL-IN OK|GOOD BET) (NO|YES)/);
      const sb = cm ? { tier: cm[1] === 'ALL-IN OK' ? 'all-in' : 'good', type: 'session', label: `${st.team} ${s.over} ov`, over: s.over, e, inn: st.inn, side: cm[2], line: cm[2] === 'NO' ? s.no : s.yes, fair: Math.round(j.median), p: +(cm[2] === 'NO' ? j.pNo : j.pYes).toFixed(2), state: `${st.runs}/${st.wkts} (${Math.floor(st.balls / 6)}.${st.balls % 6})`, pk: st.pk } : null;
      { const none = j.level === 'none', sd = j.pNo >= j.pYes ? 'NO' : 'YES', why = `bot's count from past matches: fair ${Math.round(j.median)}, NO ${pct(j.pNo)}, YES ${pct(j.pYes)}${none ? ' · why no bet: ' + j.call.replace(/^skip ?/, '') : ''}${(j.evTxt || '').replace(/<\/?b>/g, '').replace(/ → market (dropped|jumped) (\d+) too far → (YES|NO) side/, ' → line $1 $2 more than usual')}<br>`;
        rows.push({ bet: sb, lvl: j.level, html: `<b>${s.over} ov</b> ${s.no}/${s.yes}${s.status !== 'open' ? ' <i>(' + s.status + ')</i>' : ''} → <b>${none ? 'no bet, leans ' + sd : j.call}</b>` + (angTxt.includes(DSTY) ? angTxt.replace(DSTY, DSTY + why) : DSTY + why + '</div>' + angTxt), key: 's' + s.over }); }
      addLog([now, MID, st.inn, st.balls, st.runs, st.wkts, st.target, 'session', s.over, s.no, s.noRate, s.yes, s.yesRate, s.status, Math.round(j.median), j.pNo.toFixed(2), j.pYes.toFixed(2), j.call]);
    }
    try { userRules(); } catch (e) { console.log('user rules', e); }
    try { groundRow(); } catch (e) { console.log('ground lists', e); }
    try { bowlerRow(); } catch (e) { console.log('bowlers', e); }
    // the two lists that come first for every line: the batting side at THIS ground, and what the bowling side gives away at THIS ground (highest first)
    function groundRow() {
      const L = st.pk && T.P[st.pk], X = L && L.X; if (!X || st.test || st.second || st.own || st.wkts >= 10) return;
      if (!pageTxt) pageTxt = venueOf(crexHtml) + ' ' + crexHtml.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const vi = findVenue(X, pageTxt), bi = findTeam(X, st.team), oi = findTeam(X, st.opp); if (vi < 0 || bi < 0) return; const gk = x => { const k = venKey(X.v[x]); return k || X.v[x]; }, g0 = gk(vi), last = isOD ? 50 : 20, out = [];
      for (const s of v.sessions.filter(x => !(x.inns && x.inns !== st.inn) && !(x.team && !isBat(x.team)) && x.over * 6 > st.balls && L.cps.includes(+x.over) && (st.inn === 1 || +x.over !== last))) { const c = 6 + L.cps.indexOf(+s.over), w = c + L.cps.length;
        const list = f => X.r.filter(r => r[4] === st.inn && r[c] != null && gk(r[3]) === g0 && f(r)).sort((a, b) => b[0] - a[0]).slice(0, 8).sort((a, b) => b[c] - a[c]), show = q => q.length ? q.map(r => r[c] >= s.yes ? `<b style="color:#8f8">${r[c]}</b>` : r[c]).join(', ') : 'none yet', cnt = q => q.length ? ` (${q.filter(r => r[c] >= s.yes).length} of ${q.length} made ${s.yes})` : '';
        const A = list(r => r[1] === bi), B = list(r => r[2] === oi), G = list(r => r[1] !== bi && r[2] !== oi);
        out.push(`<b>${s.over} overs, line ${s.no}/${s.yes}</b><br>${X.t[bi]} here: ${show(A)}${cnt(A)}<br>${oi >= 0 ? X.t[oi] : st.opp} gave away here: ${show(B)}${cnt(B)}<br>others here: ${show(G)}${cnt(G)}`); }
      if (out.length) rows.push({ lvl: 'none', bet: null, key: 'uG', html: `<b>THIS GROUND</b>, highest first (last 8, ${st.inn === 1 ? 'batting first' : 'chasing'})<br>${out.slice(-1)[0]}${out.length > 1 ? DSTY + out.slice(0, -1).join('<br>') + '</div>' : ''}` });
    }
    function bowlerRow() {
      if (st.test || !store('crex_' + MID)) return; const key = crexKey(store('crex_' + MID)); loadBowl(store('crex_' + MID)).catch(() => { }); const w = BW[key]; if (!w || !w.hist || !w.teams) return;
      const F = teamKeys(crexHtml), tf = w.teams.find(k => F[k] && (abbrMatch(st.opp, F[k]) || norm(F[k]) === norm(st.opp))) || (() => { const b = w.teams.filter(k => F[k] && (abbrMatch(st.team, F[k]) || norm(F[k]) === norm(st.team))); return b.length === 1 ? w.teams.find(k => k !== b[0]) : null; })(); if (!tf) return;
      const B = mainBowlers(w, tf, isOD ? 10 : 4), dear = x => x.b && x.rn / x.b * 6 > (isOD ? 6.2 : 9), miss = B.list.slice(0, 3).filter(x => x.missing && !dear(x)), small = B.list.slice(3).filter(x => x.missing); if (!B.list.length) return; const f = x => `${x.n} ${x.figs.join(', ')}`;
      rows.push({ lvl: 'none', bet: null, key: 'uB', html: `<b>BOWLERS</b> ${st.opp}: ${miss.length ? `<b style="color:#f96">⚠ NOT PLAYING: ${miss.map(f).join(' · ')} → be careful with NO</b>` : w.xi ? 'best three are playing' + (small.length ? ` (${small.map(x => x.n).join(', ')} left out, not one of the best three)` : '') : 'playing XI not out yet'}${DSTY}last ${B.n} matches, newest first (wickets-runs, 4 overs unless shown)<br>`.replace('4 overs', isOD ? '10 overs' : '4 overs') + `${B.list.map(x => (x.missing ? '❌ ' : '') + f(x)).join('<br>')}<br>warning only: it does not change the %</div>` });
      if (miss.length) for (const r of rows) if (/^(uE|s\d+)$/.test(r.key || '') && /<b>[^<]*(?:ALL-IN OK|GOOD BET)[^<]*\bNO \d/.test(r.html)) { r.html = r.html.replace(/<\/b>/, ` <span style="color:#f96">⚠ ${miss[0].n} not bowling today</span></b>`); if (r.bet) r.bet.miss = miss.map(x => x.n).join(', '); }
    }
    function liveInfo() { if (!isOD) liveFeed(store('crex_' + MID), st.inn).catch(() => { }); return feedInfo(st.inn, isOD ? 10 : 4, /^(BBL|WBBL)$/.test(st.pk)); }
    function userRules() {
      if (st.test || st.second || st.own || !st.pk || !T.P[st.pk] || st.wkts >= 10) return; const last = isOD ? 50 : 20, s = v.sessions.find(x => +x.over === last && !(x.inns && x.inns !== st.inn) && !(x.team && !isBat(x.team))); if (!s || s.status !== 'open') return;
      if (!pageTxt) pageTxt = venueOf(crexHtml) + ' ' + crexHtml.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      { const G = groundTrend(st.pk, last, pageTxt); if (G) rows.push({ lvl: 'none', bet: null, key: 'uP', html: `<b>PITCH</b> ${G.txt}` }); }
      const stT = `${st.runs}/${st.wkts} (${Math.floor(st.balls / 6)}.${st.balls % 6})`, mk = (tier, side, line, p, x) => Object.assign({ tier, type: 'session', label: `${st.team} ${last} ov`, over: last, e: last * 6, inn: st.inn, side, line, p: p == null ? undefined : +p.toFixed(2), state: stT, pk: st.pk }, x || {});
      const lk = 'lh_' + MID + '_' + st.inn; let LH = []; try { LH = JSON.parse(store(lk) || '[]'); } catch (e) { } const l0 = LH[LH.length - 1]; if (!l0 || l0[1] !== s.no || l0[2] !== st.wkts) { LH.push([st.balls, s.no, st.wkts]); store(lk, JSON.stringify(LH.slice(-120))); }
      // 1) EARLY LINE: first 6 overs (15 in one-dayers), first innings
      if (st.inn === 1 && st.balls <= (isOD ? 90 : 36)) { const E = bigChecks(st, s.no, s.yes, last, pageTxt);
        if (E) { const pos = lastFair[last], bad = pos && (E.side === 'NO' ? pos.pNo : pos.pYes) < 0.45, go = (E.ok || E.risky) && !bad, tierE = E.risky ? 'risky' : E.allIn ? 'all-in' : 'early';
          rows.push({ lvl: go ? (tierE === 'all-in' ? 'green' : 'test') : 'none', bet: go ? mk(tierE, E.side, E.line, E.p) : null, key: 'uE', html: `<b>EARLY LINE ${last} ov</b> ${s.no}/${s.yes} → <b>${go ? `${E.risky ? 'RISKY (recorded only, no bet: their scores this season disagree)' : E.allIn ? 'ALL-IN OK (early)' : 'GOOD BET (ground and season agree)'} ${E.side} ${E.line} · ${Math.round(E.p * 100)}%` : `${E.side} ${Math.round(E.p * 100)}%: no call${bad ? ' (the score now says otherwise)' : E.seasonNo ? ' (their scores this season disagree)' : E.p >= 0.65 ? ' (checks do not all agree)' : ''}`}</b>${DSTY}${E.venue}<br>${E.season.list.length ? `<b>this season: ${E.season.list.join(', ')}</b> → ${E.side === 'NO' ? 'under' : 'reached'} ${E.line} in ${E.season.k}/${E.season.t}<br>` : ''}${E.u.map(x => `${x.n}: ${E.side === 'NO' ? 'under' : 'reached'} ${E.line} in ${x.kc}/${x.tc}${Math.abs(x.k / x.t - x.kc / x.tc) > 0.03 ? ' (' + Math.round(100 * x.k / x.t) + '% with recent years counting more)' : ''} · last ${x.last.join(', ')}`).join('<br>')}${E.exact.length ? `<br>this side v this side at this ground: ${E.exact.join(', ')}` : ''}<br>counts use old totals lifted to today's scoring; the lists are the real scores</div>` }); } }
      // 2) LAST OVERS YES: wickets in hand + ground + who is batting, who is left to bowl, surge, line drop
      { const D = lastOvers(st, s.yes, last, pageTxt); if (D) { const lv = liveInfo(), up = [];
          for (const b of st.batters || []) { const k = b.name.toLowerCase(); if (!(form[k] && form[k].form) && !formBusy[k]) { formBusy[k] = 1; getForm(b.name, b.name).finally(() => { delete formBusy[k]; }); }
            const f5 = ((form[k] && form[k].form) || []).filter(x => /T20|Hundred|T10|ODI|One Day/i.test(x.fmt || 'T20') && !(x.notOut && x.runs === b.runs)).slice(0, 5).map(x => x.runs), hot = f5.filter(x => x >= 35).length >= 2, set = b.runs >= 25 && b.balls && b.runs / b.balls >= 1.3; if (hot || set) up.push(`${b.name} ${b.runs}(${b.balls}) ${set ? 'set' : 'in form: ' + f5.join(', ')}`); }
          const tilt = []; if (up.length) tilt.push(up.join(' + ')); if (lv.best && lv.best.left <= 1) tilt.push(`best bowler ${lv.best.n} (${lv.best.fig}) has ${lv.best.left} over${lv.best.left === 1 ? '' : 's'} left`); if (lv.surge > 0) tilt.push(`${lv.surge} surge balls to come`);
          const wB = LH.filter(x => x[2] < st.wkts).pop(), dr = wB && LH.some(x => x[2] === st.wkts && x[0] >= st.balls - 9) && st.balls - wB[0] <= 12 ? wB[1] - s.no : 0; if (dr >= 3) tilt.push(`line dropped ${dr} after the wicket`);
          const go = D.p >= 0.65 || (D.p >= 0.55 && tilt.length >= 2);
          rows.push({ lvl: go ? 'test' : 'none', bet: go ? mk('death', 'YES', s.yes, D.p, { tilt: tilt.length }) : null, key: 'uD', html: `<b>LAST ${D.span} OVERS</b> need ${D.exactNeed} off ${D.left} for ${s.yes} → <b>${go ? 'LAST-OVERS call (paper) YES ' + s.yes : 'no YES call'} · ${Math.round(D.p * 100)}%</b>${tilt.length ? ' · ' + tilt.join(' · ') : ''}${DSTY}sides ${D.wk} down (same wickets group) added ${D.need}+ in the last ${D.span}: this ground ${D.gr}, league last 4 years ${D.lg}<br>this ground, newest first: ${D.list.join(', ') || '-'}</div>` }); } }
      // 3) LOCK: an open call on this total + a line that has moved far enough = both sides can win
      { const gap = isOD ? 20 : 10, op = bets.filter(b => b.mid === MID && b.type === 'session' && b.inn === st.inn && b.e === last * 6 && !b.res && b.tier !== 'risky' && (b.side === 'NO' || b.side === 'YES'));
        const n = op.filter(b => b.side === 'NO').sort((a, b) => b.line - a.line)[0], y = op.filter(b => b.side === 'YES').sort((a, b) => a.line - b.line)[0], lo = n && n.line - s.yes >= gap ? s.yes : y && s.no - y.line >= gap ? y.line : null, hi = lo == null ? null : n && lo === s.yes ? n.line : s.no;
        if (lo != null) rows.push({ lvl: 'test', bet: mk('lock', 'BOTH', lo, null, { hi, label: `${st.team} ${last} ov lock` }), key: 'uL', html: `<b>LOCK CHANCE (paper)</b>: ${lo === s.yes ? `you have NO ${hi}, now YES ${lo}` : `you have YES ${lo}, now NO ${hi}`} → <b>${lo} to ${hi - 1} wins both</b>, anything else is about level with equal stakes` }); }
    }
    fullNames(v.players, st.batters, nameMem, MID);
    { const sk = [st.inn, st.balls, st.runs, st.wkts].join(':'); if (LAG.sk !== sk) { LAG.sk = sk; LAG.base = {}; LAG.at = Date.now(); }
      for (const x of v.sessions) if (x.status === 'open' && !(x.team && !isBat(x.team))) { const k = 's' + x.over; if (!(k in LAG.base)) LAG.base[k] = x.no; LAG.now[k] = x.no; }
      for (const x of v.players) if (x.status === 'open' && x.no != null) { const k = 'p' + x.name; if (!(k in LAG.base)) LAG.base[k] = x.no; LAG.now[k] = x.no; } }
    function lagOf(b) { const k = b.type === 'session' ? 's' + b.over : b.type === 'player' ? 'p' + b.name : null; return k && k in LAG.base && k in LAG.now ? Math.abs(LAG.now[k] - LAG.base[k]) : null; }
    for (const p of v.players) if (p.no == null) { const lp = lastPl[MID + '|' + p.name]; if (lp) Object.assign(p, { no: lp.no, yes: lp.yes, noRate: lp.noRate, yesRate: lp.yesRate }); }
    v.players.forEach(p => { if (p.no != null && p.status === 'open') lastPl[MID + '|' + p.name] = { no: p.no, yes: p.yes, noRate: p.noRate, yesRate: p.yesRate }; });
    for (const p of v.players) {
      if (p.no == null) { rows.push({ lvl: 'none', html: `<b>${p.name}</b> · line ${p.status.toLowerCase()} → wait`, key: 'p' + p.name }); continue; }
      const sur = p.name.split(' ').slice(-1)[0].toLowerCase();
      const ini0 = p.name.trim()[0].toLowerCase(), live = st.batters.find(b => b.name.toLowerCase().endsWith(sur) && b.name.trim()[0].toLowerCase() === ini0) || st.batters.find(b => b.name.toLowerCase().endsWith(sur));
      const cur = live ? live.runs : 0;
      const oneDayM = !st.test && ((st.pk && T.P[st.pk] && T.P[st.pk].fmt === 'ODI') || st.balls > 120), testM = !!st.test;
      const fk = (live && live.name || p.name).toLowerCase(); if (!(form[fk] && form[fk].form) && !formBusy[fk]) { formBusy[fk] = 1; getForm(p.name, live && live.name).finally(() => { delete formBusy[fk]; }); }
      if (!(form[fk] && form[fk].form) && (formBusy[fk] || !form[fk])) { rows.push({ lvl: 'none', html: `<b>${p.name}</b> ${cur}* · line ${p.no}/${p.yes} · reading his CREX innings…`, key: 'p' + p.name }); continue; }
      const fRaw = (form[fk] && form[fk].form) || [];
      // FORM IS FORM: every recent innings counts, in any format. Other-format runs are converted (T20 runs x1.5 for a one-day line, one-day runs x0.67 for a T20 line); same-format innings count double.
      const isFC = x => /Class|Test|First|multi|4[- ]?day|^Match$/i.test(x.fmt || '');   // CREX writes county / first-class games as just "Match"
      const sameF = x => !x.fmt || (testM ? isFC(x) : oneDayM ? /ODI|One Day|List A/i.test(x.fmt) : /T20|Hundred|T10/i.test(x.fmt));
      // in a Test (Ben Stokes, ENG v SA): his Test / first-class innings are the same format; one-day and T20 innings still count as form, scaled to a Test innings
      const f = fRaw.filter(x => testM || !isFC(x)).map(x => sameF(x) ? Object.assign({}, x, { same: true, orig: x.runs }) : Object.assign({}, x, { same: false, orig: x.runs, runs: Math.round(x.runs * (testM ? (/T20|Hundred|T10/i.test(x.fmt) ? 1.5 : 1.0) : oneDayM ? 1.5 : 0.67)) }));
      let txt = `<b>${p.name}</b> ${cur}* · line ${p.no}/${p.yes}`;
      let lvl = 'none', pb = null;
      if ((f && f.length) || (T.B && T.B[st.pk])) {
        const past = f[0] && f[0].same && (live && f[0].orig === cur || f[0].notOut && f[0].orig <= cur && abbrMatch(f[0].opp || '', st.opp)) ? f.slice(1) : f;   // today's innings is not form (CREX can lag a few runs behind)
        const j = judgePlayer(p, cur, past.filter(x => !x.hundred).concat(past.filter(x => x.hundred)));
        if (!pageTxt) pageTxt = venueOf(crexHtml) + ' ' + crexHtml.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        const PA = playerAngles(st, p, cur, past, pageTxt);
        const side = j.call.startsWith('NO') ? 'NO' : j.call.startsWith('YES') ? 'YES' : (PA.yesVotes > PA.noVotes ? 'YES' : PA.noVotes > PA.yesVotes ? 'NO' : null);
        const agree = side === 'YES' ? PA.yesVotes : side === 'NO' ? PA.noVotes : 0;
        const recP = PA.out.filter(o => o.pYes !== null && !o.small && /this season|last 3 seasons|last 10 from here|CREX last/.test(o.name)), rAgP = recP.filter(o => side === 'YES' ? o.pYes >= 0.65 : o.pYes <= 0.35).length, recOkP = recP.length >= 3 && rAgP >= 0.7 * recP.length;
        if (side && agree >= 8 && agree >= 0.8 * PA.used && recOkP) { j.call = 'ALL-IN OK ' + side + ' ' + (side === 'YES' ? p.yes : p.no); j.level = 'green'; pb = { tier: 'all-in', type: 'player', label: p.name + ' runs', name: p.name, inn: st.inn, side, line: side === 'YES' ? p.yes : p.no, pk: st.pk }; }
        else if (side && PA.used >= 4 && agree >= 0.7 * PA.used && recOkP) { j.call = 'GOOD BET ' + side + ' ' + (side === 'YES' ? p.yes : p.no) + ' (not all-in: ' + agree + '/' + PA.used + ' checks)'; j.level = 'amber'; pb = { tier: 'good', type: 'player', label: p.name + ' runs', name: p.name, inn: st.inn, side, line: side === 'YES' ? p.yes : p.no, pk: st.pk }; }
        else if (side) { j.call = 'skip (' + agree + '/' + PA.used + ' checks ' + side + ')'; j.level = 'none'; }
        // his FULL history too (every innings in this format, all years), recent seasons weighted most — the right player found by matching his CREX scores (BKG vs PHKD Mendis)
        let fullH = null; { const Bl = !testM && T.B && T.B[st.pk]; if (Bl) { const cand0 = Bl.p.map((nm, i) => [nm, i]).filter(([nm]) => nm.toLowerCase().split(' ').pop() === sur), cand1 = cand0.filter(([nm]) => nm.trim()[0].toLowerCase() === ini0), cand = cand1.length ? cand1 : cand0;   // 1 Jan: Oliver Davies was given Joel Davies' innings
            const recentRuns = past.slice(0, 10).map(x => x.runs); let best = null, bs = 0, second = 0;
            for (const [nm, i] of cand) { const rs = Bl.r.filter(r => r[1] === i).sort((a, b) => b[0] - a[0]).slice(0, 15).map(r => r[6]); const sc = recentRuns.filter(x => rs.includes(x)).length; if (sc > bs) { second = bs; bs = sc; best = i; } else if (sc > second) second = sc; }
            if (best == null && cand.length === 1) best = cand[0][1];
            if (best == null && bs < 3) {   // initials: "V Gunaratne" = RMVD Gunaratne (the V is inside the initials) — of those, the one with most innings
              const i0 = p.name.trim()[0].toLowerCase(), ci = cand.filter(([nm]) => { const w = nm.toLowerCase().split(' '); return w.slice(0, -1).some(x => x[0] === i0 || (x === x.replace(/[^a-z]/g, '') && x.length <= 5 && x.includes(i0) && nm.split(' ')[0] === nm.split(' ')[0].toUpperCase())); });
              if (ci.length) { ci.sort((a, b) => Bl.r.filter(r => r[1] === b[1]).length - Bl.r.filter(r => r[1] === a[1]).length); best = ci[0][1]; bs = 3; second = 0; } }
            if (best != null && (bs >= 3 && bs > second || cand.length === 1)) { const rows = Bl.r.filter(r => r[1] === best && r[6] >= cur), mx = Bl.r.reduce((m, r) => r[0] > m ? r[0] : m, 0);
              let wy = 0, wn = 0, cy = 0, cn = 0; for (const r of rows) { const w = r[0] >= mx - 3 * 365 ? 1 : 0.5; if (r[6] >= p.yes) { wy += w; cy++; } else if (r[6] < p.no && r[7]) { wn += w; cn++; } }
              if (cy + cn) fullH = { name: Bl.p[best], p: wy / (wy + wn), y: cy, n: cy + cn, total: Bl.r.filter(r => r[1] === best).length, last: Bl.r.filter(r => r[1] === best).sort((a, b) => b[0] - a[0]).slice(0, 10).map(r => r[6] + (r[7] ? '' : '*')).join(', ') }; } } }
        { const ten = past, done = ten.filter(x => x.runs >= cur);        // innings in which he got to his current score
          const yesN = done.filter(x => x.runs >= p.yes).length, noN = done.filter(x => x.runs < p.no && !x.notOut).length, n = yesN + noN;   // runs here are format-converted
          const wOf = x => (x.same ? 2 : 1) * (ten.indexOf(x) < 10 ? 1 : 0.7), wY = done.filter(x => x.runs >= p.yes).reduce((a, x) => a + wOf(x), 0), wN = done.filter(x => x.runs < p.no && !x.notOut).reduce((a, x) => a + wOf(x), 0);   // last 10 innings count double   // a not-out under the line proves nothing: left out
          // CALIBRATED CHANCE (31 Dec, tested on 38,000 past T20 cases: says 60% -> won 60-62%, says 70% -> won 70-78%):
          // all his innings in every league of this format + CREX form, pulled towards what all batters in this league do from the same score
          const PP = playerPool(st.pk, oneDayM ? 'ODI' : 'T20', !!st.women, testM), pn = fullH ? fullH.name : PP.find(p.name), own = pn ? PP.of(pn, st.pk) : [], recent = own.slice(0, 12).map(x => x.r);
          let hy = 0, hn = 0, cY = 0, cN = 0; for (const x of own) { if (x.r < cur) continue; const w = x.d >= PP.mx - 1095 ? 1 : 0.5; if (x.r >= p.yes) { hy += w; cY++; } else if (x.o && x.r < p.no) { hn += w; cN++; } }
          for (const x of past) { if (x.runs < cur || (x.same && recent.includes(x.orig))) continue; const w = x.same ? 1 : 0.5; if (x.runs >= p.yes) hy += w; else if (x.runs < p.no && !x.notOut) hn += w; }
          const base = PP.base(cur, p.yes), pY = (hy + base.p * 12) / (hy + hn + 12);
          const sideC = pY >= 0.5 ? 'YES' : 'NO'; let pc = sideC === 'YES' ? pY : 1 - pY;
          const weakTxt = ` · him from ${cur}: reached ${p.yes} ${cY}/${cY + cN} (all leagues) · all batters: ${Math.round(base.p * 100)}% of ${base.n}`;
          const hist = sideC === 'YES' ? PA.yesVotes : PA.noVotes, histNo = sideC === 'YES' ? PA.noVotes : PA.yesVotes, histAgainst = PA.used >= 5 && histNo >= 0.7 * PA.used;
          const lst = ten.slice(0, 15).map(x => x.orig + (x.notOut ? '*' : '') + (x.same ? '' : ' (' + x.fmt + ')')).join(', ') + (ten.length > 15 ? ' …' : '');
          if (PIT && sideC && pc < 0.9 && ((/batting|scoring fast/i.test(PIT) && sideC === 'NO') || (/bowling|scoring slow/i.test(PIT) && sideC === 'YES'))) { pc = Math.min(pc, 0.74); }   // against the pitch: only a 90%+ case survives
          if (sideC && pc >= 0.9 && !histAgainst) { j.call = 'ALL-IN OK ' + sideC + ' ' + (sideC === 'YES' ? p.yes : p.no) + ' · CREX ' + (sideC === 'YES' ? yesN : noN) + '/' + n; j.level = 'green'; }
          else if (sideC && pc >= 0.6) { j.call = 'GOOD BET ' + sideC + ' ' + (sideC === 'YES' ? p.yes : p.no) + ' · ' + Math.round(pc * 100) + '%' + weakTxt; j.level = 'amber'; }
          else { j.call = sideC ? 'lean ' + sideC + ' ' + Math.round(pc * 100) + '% (too close: no bet)' + weakTxt : 'skip · no innings past ' + cur; j.level = 'none'; }
          pb = j.level === 'none' ? null : { tier: j.level === 'green' ? 'all-in' : 'good', type: 'player', label: p.name + ' runs', name: p.name, inn: st.inn, side: sideC, line: sideC === 'YES' ? p.yes : p.no, pk: st.pk };
          j.note = (PIT ? PIT + ' · ' : '') + (ten.length ? `CREX ${ten.length} innings (newest first): ${lst}` : fRaw.length ? `CREX: ${fRaw.length} innings read, none in this format` : 'CREX form not read') + (fullH ? ` · his last ${oneDayM ? 'one-day' : 'T20'} innings in history (${fullH.name}): ${fullH.last} · all ${fullH.total}: from ${cur} reached ${p.yes} ${fullH.y}/${fullH.n}` : ' · full history: not matched') + ` · chance ${Math.round(pc * 100)}% ${sideC || ''}` + (j.note ? ' · ' + j.note : ''); }
        const angP = `<div style="color:#aaa;font-size:11px;margin:2px 0 0 8px">innings where he reached ${cur} · ${PA.out.length} checks, ${PA.out.filter(o => o.pYes === null).length} never happened:<br>` + PA.out.filter(o => o.pYes !== null).sort((x, y) => y.name.split('+').length - x.name.split('+').length || y.n - x.n).map(o => (o.small ? '(small, not counted) ' : '') + `${o.name}: reached ${p.yes} ${o.yes}/${o.n} · under ${p.no} ${o.under}/${o.n} · scores: ${o.list.join(', ')}`).join('<br>') + '</div>';
        txt += ` · ${j.note} → <b>${j.call}</b>${angP}`; lvl = j.level;
        addLog([now, MID, st.inn, st.balls, st.runs, st.wkts, st.target, 'player', p.name, p.no, p.noRate, p.yes, p.yesRate, p.status, cur, j.pNo && j.pNo.toFixed(2), j.pYes && j.pYes.toFixed(2), j.call]);
      } else txt += ' · <b>CREX form not read</b> (' + (live ? live.name : p.name) + ': no matching CREX player link) → no call';
      rows.push({ bet: pb, lvl, html: txt, key: 'p' + p.name });
    }
    // match winner: every combination from this position (+ target when chasing); back now if the price is too big, lock later
    if (v.odds.length === 2) {
      if (!pageTxt) pageTxt = venueOf(crexHtml) + ' ' + crexHtml.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const batO = v.odds.find(o => norm(o.team).includes(norm(fullT))) || v.odds.find(o => abbrMatch(st.team, o.team)) || v.odds.find(o => o.team.split(' ')[0].toLowerCase().startsWith(st.team.split('-')[0].toLowerCase().slice(0, 2))) || v.odds[0];
      const othO = v.odds.find(o => o !== batO);
      // the long-priced side (2.50+): could its price halve soon? (back now, lock at half = +100% either way)
      const longO = [batO, othO].filter(o => o.back >= 2.5).sort((a, b) => b.back - a.back)[0];
      const WC = st.pk ? winCheck(st, pageTxt, longO ? { side: longO === batO ? 'bat' : 'bowl', odds: longO.back } : null) : null;
      let html = `<b>Match</b> ${batO.team} ${batO.back} / ${othO.team} ${othO.back}`, lvl = 'none', call = 'skip';
      const insane = WC && WC.med && Math.abs(1 / batO.back - WC.med) > 0.4;  // market and history 40+ points apart: price most likely misread
      if (insane) html += ` · <b>price looks wrong</b> (market ${batO.back} vs fair ${(1 / WC.med).toFixed(2)}) → no match calls`;
      if (WC && WC.used.length >= 5 && !insane) {
        const iB = 1 / batO.back, iO = 1 / othO.back;
        // a check counts for a side only if it beats that side's price by 8+ points; the win % leans on this team / opponent checks when there are enough
        const vB = WC.used.filter(o => o.p >= iB + 0.08).length, vO = WC.used.filter(o => 1 - o.p >= iO + 0.08).length;
        const tq = WC.used.filter(o => /team|vs /.test(o.name)).map(o => o.p).sort((a, b) => a - b), medT = tq.length >= 3 ? tq[Math.floor(tq.length / 2)] : null;
        const pB = medT != null ? (medT + WC.med) / 2 : WC.med;
        const side = vB >= vO ? batO : othO, pS = side === batO ? pB : 1 - pB, agree = side === batO ? vB : vO;
        const edge = pS - 1 / side.back, n = WC.used.length;
        const lp = lockPlan(side.back, 1 / pS);
        const recM = WC.used.filter(o => /this season|last 3 seasons|last 10 from here/.test(o.name)), fav = o => side === batO ? o.p >= 1 / batO.back + 0.08 : 1 - o.p >= 1 / othO.back + 0.08, rAgM = recM.filter(fav).length, recTM = recM.filter(o => /team|vs /.test(o.name)), rAgTM = recTM.filter(fav).length;
        const recOkM = recM.length >= 3 && rAgM >= 0.7 * recM.length && (recTM.length < 3 || rAgTM >= 0.7 * recTM.length);
        if (edge >= 0.08 && agree >= 8 && agree >= 0.8 * n && recOkM) { call = `ALL-IN OK BACK ${side.team} @ ${side.back}`; lvl = 'green'; if (!store('entry_' + MID)) store('entry_' + MID, JSON.stringify({ team: side.team, odds: side.back, fair: 1 / pS, t: now })); }
        else if (edge >= 0.08 && agree >= 0.7 * n && recOkM) { call = `GOOD BET BACK ${side.team} @ ${side.back} (not all-in: ${agree}/${n} checks)`; lvl = 'amber'; }
        else { call = `skip (${agree}/${n} checks favour ${side.team}, edge ${pct(edge)})`; lvl = 'none'; }
        html += ` · ${WC.team}: ${WC.medPos != null && WC.strength ? 'teams won ' + pct(WC.medPos) + ' from ' + WC.pos + ', with team strength ' + pct(WC.med) : 'won ' + pct(WC.med) + ' from ' + WC.pos} (fair ${(1 / WC.med).toFixed(2)} / ${(1 / (1 - WC.med)).toFixed(2)}) → <b>${call}</b>` + (WC.strength ? `<div style="color:#aaa;font-size:11px;margin:2px 0 0 8px">${WC.strength.txt}</div>` : '');
        if (lp && edge > 0) html += `<br>plan: back ${side.team} @ ${side.back}; lock by LAY ${side.team} when its price comes to ${lp.at} (lay stake ${lp.layStake.toFixed(2)}× your stake) → about +${pct(lp.profit)} whoever wins`;
        html += `<div style="color:#aaa;font-size:11px;margin:2px 0 0 8px">${n} checks counted · ${WC.team} wins from this position:<br>` + WC.out.filter(o => o.p !== null).sort((x, y) => y.name.split('+').length - x.name.split('+').length || y.n - x.n).map(o => (o.small ? '(small, not counted) ' : '') + `${o.name}: won ${o.w}/${o.n} · last ${o.recent}`).join('<br>') + '</div>';
        // swing check
        if (longO) {
          const swc = WC.used.filter(o => o.sw != null && o.swN >= 5), ag = swc.filter(o => o.sw >= 0.5).length, half = +(longO.back / 2).toFixed(2);
          const sws = swc.map(o => o.sw).sort((a, b) => a - b), mSw = sws.length ? sws[Math.floor(sws.length / 2)] : null;
          if (mSw != null) {
            const rs = swc.filter(o => /this season|last 3 seasons|last 10 from here/.test(o.name)), rsA = rs.filter(o => o.sw >= 0.5).length, rsT = rs.filter(o => /team|vs /.test(o.name)), rsTA = rsT.filter(o => o.sw >= 0.5).length;
            const ok = swc.length >= 5 && ag >= 8 && ag >= 0.8 * swc.length && rs.length >= 3 && rsA >= 0.7 * rs.length && (rsT.length < 3 || rsTA >= 0.7 * rsT.length);
            html += `<br><b>swing</b>: ${longO.team} @ ${longO.back} — price came in to ${half} or less by over ${WC.nextCp} in ${pct(mSw)} of similar past matches (${ag}/${swc.length} checks say 50%+) → ` + (ok ? `<b>ALL-IN OK BACK ${longO.team} @ ${longO.back}, lock by LAY @ ${half} (+100% either way)</b>` : 'SKIP');
            if (ok) { lvl = 'green'; call = 'ALL-IN OK SWING ' + longO.team; }
            html += `<div style="color:#aaa;font-size:11px;margin:2px 0 0 8px">price halved by over ${WC.nextCp}:<br>` + swc.sort((x, y) => y.swN - x.swN).slice(0, 25).map(o => `${o.name}: ${Math.round(o.sw * o.swN)}/${o.swN}`).join('<br>') + '</div>';
          }
        }
        if (WC.pitch) html += `<br>pitch: ${WC.pitch}`;
      } else if (st.second && st.pk && T.P[st.pk]) {   // few A-team matches: every innings of theirs near this score/wickets (wider band), else all at this stage
        const L = T.P[st.pk], now = st.balls / 6, sim = [];
        for (const r of L.X.r) { if (r[4] !== st.inn || r[6 + 2 * L.cps.length] == null) continue; const h = histAtL(L, r, now); if (!h) continue;
          const near = Math.abs(h.s - st.runs) <= Math.max(15, st.runs * 0.3) && Math.abs(h.w - st.wkts) <= 2; sim.push({ near, won: r[6 + 2 * L.cps.length] === 1 }); }
        const use = sim.filter(x => x.near).length >= 3 ? sim.filter(x => x.near) : sim;
        if (!use.length) html += ' · none of their matches has reached this stage yet';
        else { const w = use.filter(x => x.won).length, p = w / use.length, iB = 1 / batO.back, iO = 1 / othO.back;
          const side = p >= iB + 0.08 && p >= 0.7 ? batO : 1 - p >= iO + 0.08 && 1 - p >= 0.7 ? othO : null;
          html += ` · ${batO.team} won ${w}/${use.length} from ${use === sim ? 'this stage' : 'a similar position'} (all their own matches) → ` + (side ? `<b>GOOD BET BACK ${side.team} @ ${side.back} (small sample, not all-in)</b>` : 'skip');
          if (side) { lvl = 'amber'; call = 'GOOD BET BACK ' + side.team; } }
      } else html += ' · no past matches from this position';
      { const tt = (crexHtml.match(/<title>([^<]*)/) || [, ''])[1]; const stg = (tt.match(/\b(final|semi[- ]?final|qualifier ?\d?|eliminator|quarter[- ]?final|knockout)\b/i) || [])[1];
        if (stg) html += `<br>stage: <b>${stg}</b> (past data doesn't separate knockouts yet; pressure games can swing more)`; }
      // lock alert once a back was suggested
      // lock alert for EVERY back the bot suggested (ALL-IN, GOOD BET or swing, made on this device or the other): when the price comes in, LOCK NOW
      let en = store('entry_' + MID) && JSON.parse(store('entry_' + MID));
      if (!en) { const mbk = bets.filter(b => b.mid === MID && b.type === 'match' && !b.res && b.team && b.odds > 1).pop(); if (mbk) { const to = v.odds.find(o => norm(o.team).includes(norm(mbk.team).split(' ')[0])); en = { team: to ? to.team : mbk.team, odds: mbk.odds, fair: mbk.lockAt || mbk.odds / 2 }; } }
      if (en && !insane) { const cur = v.odds.find(o => o.team === en.team); if (cur && cur.lay > 1) { const pr = en.odds / cur.lay - 1;
        if (cur.lay <= en.fair || pr >= 0.25) { html = `<b>LOCK NOW</b>: LAY ${en.team} @ ${cur.lay}, lay stake ${(en.odds / cur.lay).toFixed(2)}× your back stake → +${pct(pr)} whoever wins (bot said back @ ${en.odds})<br>` + html; lvl = 'green'; call = 'LOCK'; }
        else html += `<br>bot said BACK ${en.team} @ ${en.odds} · lock target ${en.fair.toFixed(2)} (now ${cur.lay}${pr < 0 ? ', ' + pct(pr) + ' if locked now' : ''})`; } }
      // ---- market moves: catch the jump after a wicket / boundary, compare with the fair price, learn how far it moves ----
      const oB = batO.back, fx = x => x.toFixed(2);
      if (prevS && prevS.inn === st.inn && prevS.team === batO.team && st.balls - prevS.balls <= 2) {
        const dr = st.runs - prevS.runs, type = st.wkts > prevS.wkts ? 'wicket' : dr >= 6 ? 'six' : dr >= 4 ? 'four' : null;
        if (type) {
          const ov = st.balls / 6, ph = ov < 6 ? 'powerplay' : ov < 15 ? 'middle' : 'death';
          const lv = prevS.oB < 1.3 ? 'under 1.30' : prevS.oB < 1.8 ? '1.30-1.80' : prevS.oB < 3 ? '1.80-3.00' : '3.00+';
          const wb = st.wkts <= 3 ? '0-3 down' : st.wkts <= 5 ? '4-5 down' : st.wkts <= 7 ? '6-7 down' : '8-9 down';
          let who = null;
          if (type === 'wicket') { // who got out: set batter, new batter or a bowler/tail-ender
            const curN = (st.batters || []).map(b => b.name.toLowerCase()), out = curN.length && (prevS.batters || []).find(b => !curN.includes(b.name.toLowerCase()));
            const role = out ? batterRole(st, out.name) : null;
            who = out ? (out.runs >= 25 || out.balls >= 18 ? 'set batter' : role === 'tail' ? 'tail-ender' : 'new batter') : null;
            if (out) who += ` (${out.name} ${out.runs})`;
          }
          const BLx = battingLeft(st), bl = !BLx.ok ? null : BLx.real === 0 ? 'no real batter left' : BLx.real === 1 ? '1 real batter left' : BLx.real === 2 ? '2 real batters left' : '3+ real batters left';
          pendEv = { type, pk: st.pk, inn: st.inn, mid: MID, team: batO.team, balls: st.balls, before: prevS.oB, t: Date.now(), ph, lv, wb, who, bl };
        }
      }
      if (pendEv && pendEv.after == null && pendEv.team === batO.team && (oB !== pendEv.before || Date.now() - pendEv.t > 40000)) { pendEv.after = oB; moves.push(pendEv); saveMoves(); }
      for (const m of moves) if (m.mid === MID && m.later == null && m.inn === st.inn && m.team === batO.team && st.balls >= m.balls + 12) { m.later = oB; saveMoves(); }
      prevS = { inn: st.inn, runs: st.runs, wkts: st.wkts, balls: st.balls, oB, team: batO.team, batters: (st.batters || []).map(b => ({ name: b.name, runs: b.runs, balls: b.balls })) };
      if (WC && WC.med) {
        const nm = o => o.name.replace(' [wider match]', '');
        // fair price after a hypothetical ball: same checks before vs after, median change in win %, applied to the current fair price
        const hyp = (d, sign) => { const W2 = winCheck(Object.assign({}, st, d), pageTxt); if (!W2) return null; const m2 = new Map(W2.used.map(o => [nm(o), o.p]));
          const ds = WC.used.filter(o => m2.has(nm(o))).map(o => m2.get(nm(o)) - o.p).sort((a, b) => a - b); if (ds.length < 3) return null;
          let dd = ds[Math.floor(ds.length / 2)]; dd = sign < 0 ? Math.min(0, dd) : Math.max(0, dd); const p = Math.min(0.97, Math.max(0.03, WC.med + dd)); return 1 / p; };
        const fW = st.wkts < 9 ? hyp({ wkts: st.wkts + 1, balls: st.balls + 1 }, -1) : null, f6 = hyp({ runs: st.runs + 6, balls: st.balls + 1 }, 1);
        html += `<br>${batO.team} now ${oB} (fair ${fx(1 / WC.med)}) · if wicket next: fair ~${fW ? fx(fW) : '?'} · if six next: fair ~${f6 ? fx(f6) : '?'}`;
        if (pendEv && pendEv.after != null && pendEv.mid === MID && st.balls - pendEv.balls <= 6) {
          const fair = 1 / WC.med, over = pendEv.after - fair;
          html += `<br><b>after ${pendEv.type.toUpperCase()}${pendEv.who ? ' – ' + pendEv.who : ''}</b> (${pendEv.wb}${pendEv.bl ? ', ' + pendEv.bl : ''}, ${pendEv.ph}, odds ${pendEv.lv}): ${batO.team} ${pendEv.before} → ${pendEv.after}; fair now ${fx(fair)} → ` + (Math.abs(over) < 0.05 * fair ? 'market move is about right' : over > 0 ? `odds went too high by ${fx(over)} → value in BACKING ${batO.team}` : `odds came in too far by ${fx(-over)} → value in LAYING ${batO.team} / backing ${othO.team}`);
          // use what the bot has learned: does the price usually come back after this event? (this league, else all leagues)
          const done = m => m.type === pendEv.type && m.after != null && m.later != null && m.before > 1 && m.mid !== MID;
          const whoT = x => x ? x.split(' (')[0] : null;
          // same situation first (league, innings, wickets down, who got out, odds level, phase); drop the least important one at a time until 8+ past moves
          const dims = [['phase', m => m.ph === pendEv.ph, pendEv.ph], ['odds ' + pendEv.lv, m => m.lv === pendEv.lv], [pendEv.wb, m => m.wb === pendEv.wb], [pendEv.bl || '', m => !pendEv.bl || m.bl === pendEv.bl], [whoT(pendEv.who) || '', m => !pendEv.who || whoT(m.who) === whoT(pendEv.who)], [st.inn === 2 ? '2nd inns' : '1st inns', m => m.inn === pendEv.inn], [st.pk, m => m.pk === st.pk]];
          let ms = [], where = 'all leagues, any situation';
          for (let k = 0; k <= dims.length; k++) { const keep = dims.slice(k); const c = moves.filter(m => done(m) && keep.every(d => d[1](m))); if (c.length >= 8 || k === dims.length) { ms = c; where = keep.map(d => d[0]).filter(Boolean).join(', ') || 'all leagues, any situation'; break; } }
          const mv = pendEv.after - pendEv.before;
          if (ms.length >= 8 && Math.abs(mv) >= 0.03) {
            const same = ms.filter(m => Math.sign(m.after - m.before) === Math.sign(mv));
            const back = same.filter(m => Math.abs(m.later - m.before) < Math.abs(m.after - m.before) / 2).length, rate = same.length ? back / same.length : 0;
            const mid = +(pendEv.before + mv / 2).toFixed(2);
            html += `<br>learned (${where}, ${same.length} similar moves): price came back halfway within 12 balls ${back}/${same.length} (${pct(rate)})`;
            const fairAgrees = mv > 0 ? over > 0.05 * fair : over < -0.05 * fair;
            if (same.length >= 8 && rate >= 0.7) {
              const act = mv > 0 ? `BACK ${batO.team} @ ${oB}, lock by LAY @ ~${mid}` : `LAY ${batO.team} @ ${batO.lay}, lock by BACK @ ~${mid}`;
              if (fairAgrees) { call = 'ALL-IN OK ' + act; lvl = 'green'; html = `<b>ALL-IN OK: ${act}</b> (market overreacted + usually comes back)<br>` + html; }
              else { html = `<b>market usually comes back: ${act}</b> · but fair price doesn't confirm → SKIP for all-in<br>` + html; }
            }
          }
        }
        // what the market did in the past after the same event (this league, all matches the bot has watched)
        const learned = ['wicket', 'six', 'four'].map(ty => { const ms = moves.filter(m => m.type === ty && m.pk === st.pk && m.after != null && m.before > 1); if (ms.length < 3) return null;
          const avgB = ms.reduce((a, m) => a + m.before, 0) / ms.length, avgA = ms.reduce((a, m) => a + m.after, 0) / ms.length;
          const lt = ms.filter(m => m.later != null), back = lt.filter(m => Math.abs(m.later - m.before) < Math.abs(m.after - m.before) / 2).length;
          return `${ty}s ${ms.length}: avg ${fx(avgB)} → ${fx(avgA)}${lt.length ? `, came back halfway within 12 balls ${back}/${lt.length}` : ''}`; }).filter(Boolean);
        if (learned.length) html += `<div style="color:#aaa;font-size:11px;margin:2px 0 0 8px">past market moves seen by the bot (${st.pk}): ${learned.join(' · ')}</div>`;
      }
      { const BL = battingLeft(st);
        const crease = (st.batters || []).map(b => `${b.name} ${b.runs}(${b.balls})${b.runs >= 25 || b.balls >= 18 ? ' set' : ''}${batterRole(st, b.name) === 'tail' ? ' tail' : ''}`).join(', ');
        html += `<div style="color:#ccc;font-size:11px;margin:2px 0 0 8px">at crease: ${crease || '?'}<br>` + (BL.ok ? `yet to bat (${BL.src}): ${BL.info.map(x => x.name + (x.role === 'tail' ? ' (bowler)' : x.role ? ' (bat)' : ' (?)')).join(', ')} → <b>${BL.real} real batter${BL.real === 1 ? '' : 's'} left</b>${BL.real <= 1 && st.wkts >= 4 ? ' · if a set batter goes, expect a BIG odds move' : ''}` : 'yet to bat: not found on CREX (scorecard or playing XI)') +
          (sc.bowl && sc.bowl.length ? `<br>bowlers' overs left: ${sc.bowl.filter(b => b.left > 0).sort((a, b) => b.wkts - a.wkts || a.runs / Math.max(a.overs, 1) - b.runs / Math.max(b.overs, 1)).map(b => `${b.name} ${b.leftTxt} (${b.wkts}-${b.runs})`).join(', ') || 'none'}` : '') + '</div>'; }
      // never back the much weaker side: if team strength (recent results + head-to-head) gives it under 25%, a good position is not enough — the market is pricing the gap
      { const bm = html.match(/BACK ([^@<]+?) @ ([\d.]+)/);
        // consistency: never back the batting side to win while the bot has a NO call open on that same innings (GG lesson)
        if (bm && WC && bets.some(b => b.mid === MID && b.type === 'session' && b.side === 'NO' && b.inn === st.inn && !b.res)) { const nb = norm(bm[1]).replace(/ (w|women)$/, ''), nt = norm(WC.team);
          if (nb.includes(nt) || nt.includes(nb.split(' ')[0])) { call = 'skip'; lvl = 'none'; html = html.replace(/<b>swing<\/b>/gi, 'swing').replace(/<b>[^<]*BACK [^<]*<\/b>/g, '<b>skip (the bot has a NO call open on this innings: backing the same side to win contradicts it)</b>'); } }
        if (bm && (/^(null|undefined)$/i.test(bm[1].trim()) || bm[1].trim().length < 3)) { call = 'skip'; lvl = 'none'; html = html.replace(/<b>swing<\/b>/gi, 'swing').replace(/<b>[^<]*BACK [^<]*<\/b>/g, '<b>skip (team name not read: no call)</b>'); }
        if (bm && WC && WC.strength) { const nb = norm(bm[1]).replace(/ (w|women)$/, ''), nt = norm(WC.team); const backBat = nb.includes(nt) || nt.includes(nb.split(' ')[0]);
          const pr = backBat ? WC.strength.prior : 1 - WC.strength.prior;
          // YOUR RULE: back a big price only when BOTH sides are strong and close (then lock for profit either way); never on a mismatch, never all-in-and-leave
          const fr = x => x && x.n ? x.w / x.n : 0.5, bothStrong = fr(WC.strength.formA) >= 0.45 && fr(WC.strength.formB) >= 0.45 && pr >= 0.35 && pr <= 0.65;
          if (pr < 0.25) { call = 'skip'; lvl = 'none'; html = html.replace(/<b>swing<\/b>/gi, 'swing').replace(/<b>[^<]*BACK [^<]*<\/b>/g, `<b>skip (${bm[1].trim()} is the much weaker side: ${Math.round(pr * 100)}% on team strength — no back bet)</b>`); }
          else if (!bothStrong) { call = 'skip'; lvl = 'none'; html = html.replace(/<b>swing<\/b>/gi, 'swing').replace(/<b>[^<]*BACK [^<]*<\/b>/g, `<b>skip (not two strong, evenly matched sides: ${WC.strength.txt.replace(/^strength: /, '')} — back-and-lock only when both are strong)</b>`); } } }
      const mt = call.match(/ALL-IN OK (?:SWING |BACK )?(?:BACK )?(.+?)(?: @|$)/), mOdds = (call.match(/@ ([\d.]+)/) || [])[1];
      const mt2 = !mt ? call.match(/GOOD BET BACK (.+?) @/) : null;
      const mb = (call.startsWith('ALL-IN OK') || call.startsWith('GOOD BET')) && !/LAY/.test(call) ? { tier: call.startsWith('GOOD') ? 'good' : 'all-in', pk: st.pk, type: 'match', label: 'match: back ' + (longO && /SWING/.test(call) ? longO.team : (mt && mt[1]) || (mt2 && mt2[1])), team: longO && /SWING/.test(call) ? longO.team : (mt && mt[1]) || (mt2 && mt2[1]), odds: +(mOdds || (longO && longO.back) || 0), lockAt: longO && /SWING/.test(call) ? longO.back / 2 : null } : null;
      { const sus = v.odds.find(o => o.via); if (sus) { const vo = v.odds.find(o => o.team === sus.via), pz = x => Math.round((x - 1) * 100);
        html = html.split(`BACK ${sus.team} @ ${sus.back}`).join(`BACK ${sus.team} @ ${sus.back} (click LAY ${sus.via} @ ${pz(vo.lay)})`).split(`LAY ${sus.team} @`).join(`(click BACK ${sus.via}) LAY ${sus.team} @`);
        html += `<br><i>${sus.team} is suspended: to back ${sus.team} click LAY ${sus.via}; to lay ${sus.team} click BACK ${sus.via}. Prices: ${sus.via} ${pz(vo.back)}/${pz(vo.lay)} = ${vo.back}/${vo.lay}</i>`; } }
      matchInsane = !!insane;
      // keep the match line short like the others: first line + call visible, everything else behind the tap
      { const cut = html.search(/<br>|<div/); if (cut > 0) { const head = html.slice(0, cut), rest = html.slice(cut).replace(/^<br>/, '');
          const callTxt = (html.match(/<b>((?:ALL-IN OK|SKIP|LOCK NOW)[^<]*)<\/b>/) || [])[1];
          const swingOk = /<b>swing<\/b>[^<]*<b>ALL-IN OK/.test(html);
          const h2 = swingOk ? head.replace(/→ <b>skip[^<]*<\/b>/i, '') + ` → <b>SWING: ${callTxt}</b>` : head + (callTxt && !head.includes(callTxt) ? ` → <b>${callTxt}</b>` : '');
          html = h2 + DSTY + rest + '</div>'; } }
      rows.push({ bet: insane ? null : mb, lvl, html, key: 'm' + call, okey: 'm' });
      addLog([now, MID, st.inn, st.balls, st.runs, st.wkts, st.target, 'match', batO.team, batO.back, '', othO.back, '', '', '', '', WC && WC.med, call]);
    }
    try { winnerRow(); } catch (e) { console.log('winner', e); }
    // match winner, both sides named: what Vegas says, what history says, the chasing record here, and where to lock / get out
    function winnerRow() {
      if (v.odds.length !== 2 || matchInsane || v.odds.some(o => !(o.back > 1))) return; const last = isOD ? 300 : 120, left = last - st.balls;
      const nT = norm(fullT), nO = norm(fullO), batO = v.odds.find(o => norm(o.team).includes(nT)) || (v.odds.find(o => norm(o.team).includes(nO)) ? v.odds.find(o => !norm(o.team).includes(nO)) : null) || v.odds.find(o => abbrMatch(st.team, o.team) && !abbrMatch(st.opp, o.team)); if (!batO) return; const othO = v.odds.find(o => o !== batO);
      const sum = 1 / batO.back + 1 / othO.back, mB = 1 / batO.back / sum, W = st.pk ? winCheck(st, pageTxt, null) : null, hB = W && W.used.length >= 5 && W.med ? W.med : null;
      const X = st.pk && T.P[st.pk] && T.P[st.pk].X; let ch = ''; if (X) { const vi = findVenue(X, pageTxt || ''); if (vi >= 0) { const k0 = venKey(X.v[vi]) || X.v[vi], mx = X.r.reduce((m, r) => Math.max(m, r[0]), 0), n = 6 + 2 * T.P[st.pk].cps.length, q = X.r.filter(r => r[4] === 2 && r[n] != null && r[0] > mx - 1095 && (venKey(X.v[r[3]]) || X.v[r[3]]) === k0); if (q.length >= 4) ch = ` · chasing sides won ${q.filter(r => r[n] === 1).length} of ${q.length} here (3 years)`; } }
      const pick = hB == null ? null : hB - mB >= 0.05 ? [batO, hB, mB] : mB - hB >= 0.05 ? [othO, 1 - hB, 1 - mB] : null, P = x => Math.round(x * 100) + '%', notes = [];
      const sh = [batO, othO].sort((a, b) => a.back - b.back);
      if (sh[0].back <= 1.2 && left >= (isOD ? 150 : 60)) notes.push(`<b style="color:#fc6">${sh[0].team} ${sh[0].back} with ${left} balls left: if you have them, this is the time to lock</b>`);
      if (sh[1].back >= 15 && left >= (isOD ? 60 : 24)) notes.push(`<b style="color:#fc6">BIG PRICE: ${sh[1].team} ${sh[1].back}, ${left} balls left. Most of these lose, so only a very small stake</b>`);
      const pl = o => o.back < 1.4 ? `${o.team} at ${o.back}: price too short to gain from a lock` : `${o.team} at ${o.back}: lock at ${(o.back * 0.82).toFixed(2)}, out at ${(o.back * 1.44).toFixed(2)}`;
      rows.push({ lvl: 'none', bet: null, key: 'uW', html: `<b>WINNER</b> ${batO.team} ${batO.back} (Vegas ${P(mB)}${hB != null ? ', history ' + P(hB) : ''}) · ${othO.team} ${othO.back} (Vegas ${P(1 - mB)}${hB != null ? ', history ' + P(1 - hB) : ''}) → <b>${pick ? 'no bet, leans ' + pick[0].team : 'no bet, price is about fair'}</b>${ch}${notes.length ? '<br>' + notes.join('<br>') : ''}${DSTY}if you take one side, for a 4 in 5 price move:<br>${pl(batO)}<br>${pl(othO)}<br>lock = put (your stake × your price ÷ price now) on the opposite, then both sides pay the same</div>` });
    }
    try { const sb = JSON.parse(store('bets') || '[]'); if (sb.length >= bets.length) bets = sb; } catch (e) { }
    for (const r of rows) if (r.okey === 'm' && r.lvl === 'green' && !/LOCK NOW/.test(r.html)) { r.lvl = 'amber'; r.html = r.html.replace(/ALL-IN OK/g, 'GOOD BET (match odds: never all-in)'); if (r.bet) r.bet.tier = 'good'; }   // match winner / swing: value bets, not near-certain ones
    if (st.second) for (const r of rows) if (r.lvl === 'green') { r.lvl = 'amber'; r.html = r.html.replace(/ALL-IN OK/g, 'GOOD BET (no team data)'); if (r.bet) r.bet.tier = 'good'; }   // A-team: never all-in
    // ---- scoreboard: every ALL-IN OK call is recorded once and settled automatically ----
    // ALL-IN ONLY (30 Dec review: GOOD BET calls won 11, lost 22): a GOOD BET is shown as a lean and is not a bet
    // ...but they are still recorded as TEST calls (paper only), so we learn which of them beat Vegas; the TEST record is kept apart from ALL-IN
    // 1 Jan, tested on 1,928 real old lines (CREX): calls under 85% won about half, 85%+ won 26 of 41. So a session call at 85%+ is shown as a GOOD BET again; the rest is practice and is not shown as a call
    for (const r of rows) if (r.lvl === 'amber' && r.bet && r.bet.type === 'session' && r.bet.p >= 0.85 && !st.second) r.bet.tier = 'good2';
    for (const r of rows) if (r.lvl === 'amber' && !(r.bet && r.bet.tier === 'good2') && !/LOCK NOW/.test(r.html)) { r.lvl = 'test'; r.html = r.html.replace(/GOOD BET( BACK)?/g, 'TEST call (paper, not a bet)'); if (r.bet) r.bet.tier = 'test'; }
    // never both sides of one player or one session in the same match (O Davies NO 22 and YES 37, 15 Dec: both lost)
    for (const r of rows) if (r.bet && r.bet.side) { const o = bets.find(x => x.mid === MID && x.type === r.bet.type && x.label === r.bet.label && x.inn === r.bet.inn && x.side && x.side !== r.bet.side && !/^(early|risky|death|lock)$/.test(r.bet.tier || '') && !/^(early|risky|death|lock)$/.test(x.tier || '') && !voidBet(x));   // the user's NO-early then YES-after-a-wicket pair is meant to have both sides
      if (o) { r.bet = null; r.lvl = 'none'; r.html = r.html.replace(/TEST call \(paper, not a bet\)|ALL-IN OK/, `no new call (already ${o.side} ${o.line}); now leaning`); } }
    try { if (v.odds && v.odds.length >= 2 && v.odds[0].back > 1 && v.odds[1].back > 1 && !matchInsane) { const lS = v.sessions.find(x => +x.over === (isOD ? 50 : 20) && x.status === 'open' && !(x.inns && x.inns !== st.inn) && !(x.team && !isBat(x.team))); odRec(MID, store('crex_' + MID), v.odds[0].team, v.odds[1].team, [Math.floor(Date.now() / 1000), st.inn, st.balls, st.runs, st.wkts, v.odds[0].back, v.odds[1].back, lS ? lS.no : 0, lS ? lS.yes : 0]); } } catch (e) { console.log('odds record', e); }
    keepAwake();
    try { checkBets(); } catch (e) { console.log('bet check', e); for (const r of rows) if (r.bet && r.bet.tier !== 'risky') { r.bet = null; r.lvl = 'none'; r.html = `<b style="color:#f96">HOLD: the bet check itself failed, so no bet</b> · ` + r.html; } }
    function checkBets() {
      const todo = rows.filter(r => r.bet && r.bet.tier !== 'risky' && !/LOCK NOW/.test(r.html)); if (!todo.length) return; const url = store('crex_' + MID) || '', key = crexKey(url); secondScore(url).catch(() => { });
      const tp2 = crexHtml.replace(/&q;|&quot;/g, '"').replace(/&s;/g, "'").match(/"team1":\{"name":"([^"]+)"[^{}]*\},"team2":\{"name":"([^"]+)"/), crexTeams = tp2 ? [tp2[1], tp2[2]] : [], strip = pageStrip(crexHtml), age = scoreHist.length ? Date.now() - scoreHist[scoreHist.length - 1].t : 9e9, L = T.P && T.P[st.pk], X = L && L.X, today = Math.floor((Date.now() + 5.5 * 3600e3) / 864e5) - 10957, w = BW[key]; if (!st.test) loadBowl(url).catch(() => { });
      if (!pageTxt) pageTxt = venueOf(crexHtml) + ' ' + crexHtml.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const vi = X ? findVenue(X, pageTxt) : -1, mx = X ? X.r.reduce((m, x) => Math.max(m, x[0]), 0) : 0, bi = X ? findTeam(X, st.team) : -1, li = X ? 5 + L.cps.length : 0, sea = X && bi >= 0 ? X.r.filter(x => x[1] === bi && x[0] > today - 90 && x[li] != null).length : 0;
      const vT = (v.teams || []).length >= 2 ? v.teams : v.odds.map(o => o.team);
      for (const r of todo) { const b = r.bet, sl = b.type === 'session' ? v.sessions.find(x => String(x.over) === String(b.over) && !(x.inns && x.inns !== st.inn) && !(x.team && !isBat(x.team))) : null, pl = b.type === 'player' ? v.players.find(x => samePl(x.name, b.name)) : null, bt = b.type === 'player' ? (st.batters || []).find(x => samePl(x.name, b.name)) : null, fk = b.type === 'player' ? Object.keys(form).find(k => samePl(k, b.name)) : null;
        const C = betCheck({ bet: b, st, vTeams: vT, vWomen: !!v.women, crexTeams, strip, age, v2: V2[key], line: sl ? { status: sl.status, no: sl.no, yes: sl.yes, cur: st.runs } : pl ? { status: pl.status, no: pl.no, yes: pl.yes, cur: bt ? bt.runs : -1 } : null, batter: bt, lag: lagOf(b), venue: vi >= 0, days: mx ? today - mx : 999, hist: X ? X.r.length : (st.own ? 80 : 0), season: sea, form: fk && form[fk] && form[fk].form ? form[fk].form.length : 0, bowl: { list: !!(w && w.hist), xi: !!(w && w.xi) } });
        const lst = C.must.concat(C.look).map(x => `${x.ok ? '✅' : x.ok == null ? '⏳' : '❌'} ${x.n}${x.ok ? '' : ': ' + x.why}`).join('<br>');
        if (C.hold && !/^(all-in|good2)$/.test(b.tier || 'all-in')) { r.bet = null; r.lvl = 'none'; continue; }   // practice calls: not recorded, nothing to show
        if (C.hold) { r.bet = null; r.lvl = 'none'; r.html = `<b style="color:#f96">${C.wait ? '⏳ CHECKING, no bet yet' : '✋ HOLD, no bet'}: ${C.bad.map(x => x.why).join('; ')}</b><br><span style="color:#888">${r.html.replace(/ALL-IN OK|GOOD BET|TEST call \(paper, not a bet\)|LAST-OVERS call \(paper\)|LOCK CHANCE \(paper\)/g, 'would be')}</span>`; }
        else { b.chk = `${C.done}/${C.all}${C.miss.length ? ' missing: ' + C.miss.map(x => x.n).join(', ') : ''}`; const tag = C.miss.length ? `<span style="color:#fc6">☑ checked ${C.done} of ${C.all}, NOT checked: ${C.miss.map(x => x.n).join(', ')}</span>` : `<span style="color:#5d5">✅ all ${C.all} checks done</span>`;
          r.html = r.html.includes(DSTY) ? r.html.replace(DSTY, `<br>${tag}${DSTY}${lst}<br>`) : `${r.html}<br>${tag}${DSTY}${lst}</div>`; } }
    }
    for (const r of rows) if (r.bet) { const b = r.bet, k = [MID, b.type, b.label, b.side || '', b.tier || 'all-in'].join('|');  // one call per line per match (the first one)
      { const o = bets.find(x => x.k === k); if (o && !o.res && b.line && Date.now() - (SEEN[k] || 0) > 2500) { SEEN[k] = Date.now(); const m = o.more || (o.more = []), last = m.length ? m[m.length - 1].line : o.line; if (last !== b.line && m.length < 40) { m.push({ line: b.line, t: now, s: `${st.runs}/${st.wkts} (${Math.floor(st.balls / 6)}.${st.balls % 6})`, p: b.p }); saveBets(); } } ALIVE[k] = { at: Date.now(), line: b.line }; }
      if (!bets.some(x => x.k === k)) { bets.push(Object.assign({ k, mid: MID, crex: store('crex_' + MID) || '', t: now, balls: st.balls, runs: st.runs, wkts: st.wkts, res: null }, b)); saveBets(); } }
    for (const b of bets) { if (b.mid !== MID || b.res) continue;
      if (b.type === 'session' && st.inn === b.inn && st.balls >= b.e) { const h = scoreHist.find(x => x.balls >= b.e && x.balls <= b.e + 1) || (st.balls <= b.e + 1 ? { runs: st.runs } : null);
        if (h) { b.final = h.runs; b.res = betWon(b, h.runs); } }   // not seen exactly at that over: settled later from CREX
      if (b.type === 'session' && st.inn > b.inn && !b.res) { const h = scoreHist.filter(x => x.balls <= b.e).pop(); if (h) { b.final = h.runs; b.res = betWon(b, h.runs); } }
      if (b.type === 'player') { const live = (st.batters || []).find(x => samePl(x.name, b.name));
        if (live) { b.cur = live.runs; if (b.side === 'YES' && live.runs >= b.line) { b.res = 'won'; b.final = live.runs; } if (b.side === 'NO' && live.runs >= b.line) { b.res = 'lost'; b.final = live.runs; } }
        // out: the exact final score is settled from CREX (the last score seen here can be a ball behind)
        if (live) b.wk2 = st.wkts; }
      if (b.type === 'match') { const o = v.odds.find(x => x.team === b.team);
        if (!matchInsane && b.lockAt && o && o.lay > 1 && o.lay <= b.lockAt) { b.res = 'won'; b.final = 'locked @ ' + o.lay; }
        const tt = (crexHtml.match(/<title>([^<]*)/) || [, ''])[1] + ' ' + crexHtml.slice(0, 20000).replace(/<[^>]+>/g, ' ');
        const wm = tt.match(/([A-Z][A-Za-z .'-]{2,40}?) won by/); if (!b.res && wm) { b.final = wm[1].trim() + ' won'; b.res = (abbrMatch(wm[1], b.team) || norm(b.team).includes(norm(wm[1]).split(' ')[0])) ? 'won' : 'lost'; } }
      if (b.res) saveBets(); }
    { const tl = t => { const x = bets.filter(b => !voidBet(b) && (b.tier || 'all-in') === t), d = x.filter(b => b.res === 'won' || b.res === 'lost'), w = d.filter(b => b.res === 'won').length; return `won ${w}, lost ${d.length - w}${x.length - d.length ? ', open ' + (x.length - d.length) : ''}`; };
      $('cb_tally').innerHTML = `<b><span style="color:#5d5">ALL-IN</span>: ${tl('all-in')} · <span style="color:#dc3">GOOD BET</span>: ${tl('good2')}</b><div style="color:#777;font-size:11px">practice only, not bets: ${tl('test')} · early ${tl('early')}</div>`; }
    callsBox();
    // every ALL-IN / GOOD BET of this match stays here until it is settled (1 Jan: calls appeared and vanished)
    function callsBox() { const el = $('cb_calls'); if (!el) return; const mine = bets.filter(b => b.mid === MID && /^(all-in|good2)$/.test(b.tier || 'all-in') && !voidBet(b)).slice(-8).reverse(), hm = t => { try { return new Date(t).toLocaleTimeString('en-GB').slice(0, 5); } catch (e) { return ''; } };
      el.innerHTML = '<b style="color:#8f8">CALLS</b> ' + (mine.length ? mine.map(b => { const a = ALIVE[b.k], age = a ? Date.now() - a.at : 9e9, cur = rows.find(r => r.key === (b.type === 'session' ? 's' + b.over : 'p' + b.name)), say = cur ? ((cur.html.match(/→ <b>([^<]{3,60})/) || [])[1] || '') : '';
        const st1 = b.res === 'won' ? `<span style="color:#6e6">✅ WON (${b.final})</span>` : b.res === 'lost' ? `<span style="color:#f88">❌ LOST (${b.final})</span>` : b.res ? b.res : age < 12000 ? `<span style="color:#6e6">STILL GOOD${a.line !== b.line ? ', line now ' + a.line : ''}</span>` : age < 75000 ? '<span style="color:#fc6">ball running or line closed, wait</span>' : `<span style="color:#f99">TOO LATE${say ? ': bot now says ' + say : ': the line has moved or closed'}</span>`;
        return `<div style="border-top:1px solid #2a2a2a;padding:2px 0"><b>${b.tier === 'good2' ? 'GOOD BET' : 'ALL-IN'} ${b.label} ${b.side || ''} ${b.line || (b.odds ? '@ ' + b.odds : '')}</b> <small style="color:#999">${hm(b.t)} ${b.state || ''}${b.more && b.more.length ? ' · later also at ' + b.more.slice(-4).map(m => m.line).join(', ') : ''}</small><br>${st1}</div>`; }).join('') : '<span style="color:#999">none in this match yet</span>'); }
    // practice calls are saved but shown as what they are
    for (let n = rows.length - 1; n >= 0; n--) { const r = rows[n]; if (r.key === 'uE' && r.lvl !== 'green') { rows.splice(n, 1); continue; } if (r.key === 'uD' || r.okey === 'm' && r.lvl !== 'green') { r.lvl = 'none'; r.low = 1; }
      if (r.lvl === 'test' && r.key !== 'uL') r.lvl = 'none';
      r.html = r.html.replace(/TEST call \(paper, not a bet\)/g, 'no bet, leans').replace(/LAST-OVERS call \(paper\)/g, 'no bet, leans').replace(/<b>LOCK CHANCE \(paper\)<\/b>: you have/g, '<b>LOCK</b>: if you have').replace(/→ <b>skip ?/g, '→ <b>no bet ');
      if (r.lvl === 'none') r.html = r.html.replace(/<br><span style="color:#(?:5d5|fc6)">[✅☑][^<]*<\/span>/, '').replace(/(no bet, leans (?:NO|YES) \d+) · \d+%/, '$1'); }
    { const sa = GM_getValue('sync_at'), se = GM_getValue('sync_err');
      $('cb_sync').textContent = 'sync PC + phone: ' + (se ? se : sa ? 'on, last ' + Math.round((Date.now() - sa) / 60e3) + ' min ago' : 'starting…'); }
    { const ord = r => r.lvl === 'green' ? 0 : r.lvl === 'amber' ? 1 : r.key === 'uL' ? 2 : r.key === 'uG' ? 3 : /^s\d/.test(r.key || '') ? 4 : /^p/.test(r.key || '') ? 5 : r.key === 'uW' ? 6 : r.low ? 9 : 8; rows.forEach((r, i) => { r.ix = i; }); rows.sort((a, b) => ord(a) - ord(b) || a.ix - b.ix); }
    // compact: one line per bet; the long check lists stay hidden until you tap that line
    { const top = rows.find(r => r.lvl === 'green') || rows.find(r => r.lvl === 'amber'), mi = $('cb_mini');
      if (mi) { mi.textContent = top ? (top.lvl === 'green' ? '🟢 ALL-IN ' : '🟡 GOOD ') + top.html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').slice(0, 60) : 'no bet now'; mi.style.color = top ? (top.lvl === 'green' ? '#5d5' : '#fc6') : '#888'; } }
    $('cb_out').innerHTML = rows.map(r => { const ok = r.okey || r.key, op = openRows.has(ok), hasD = r.html.includes(DSTY);
      return `<div data-k="${ok.replace(/"/g, '')}" style="cursor:${hasD ? 'pointer' : 'default'};padding:3px 4px;margin:2px 0;border-radius:4px;background:${color(r.lvl)}">${hasD ? (op ? '▾ ' : '▸ ') : ''}${r.html.split(DSTY).join(`<div class="cbd" style="display:${op ? 'block' : 'none'};color:#aaa;font-size:11px;margin:2px 0 0 8px">`)}</div>`; }).join('') +
      '<div style="color:#888;margin-top:4px">"Leans" are not bets: on 1,928 real old lines they won about half the time. Only ALL-IN and GOOD BET are calls.</div>';
    if (rows.some(r => r.lvl === 'green')) beep(rows.find(r => r.lvl === 'green').key);
    // share this tab's green calls with the other match tabs
    { const g = rows.filter(r => r.lvl === 'green' && /ALL-IN OK|LOCK NOW/.test(r.html)).map(r => r.html.replace(/<div[\s\S]*$/, '').replace(/<[^>]+>/g, '').slice(0, 140));
      const hub = JSON.parse(GM_getValue('hub') || '{}'); const me = { title: (st.team || '') + ' v ' + (st.opp || '') + ' · ' + (st.runs + '/' + st.wkts) + ' (' + Math.floor(st.balls / 6) + '.' + (st.balls % 6) + ')', calls: g, t: Date.now(), status: $('cb_st').textContent.slice(0, 160), rows: rows.map(r => ({ lvl: r.lvl, t: r.html.replace(/<div[\s\S]*$/, '').replace(/<br>[\s\S]*$/, '').replace(/<[^>]+>/g, '').slice(0, 170) })) };
      if (JSON.stringify((hub[MID] || {}).rows) !== JSON.stringify(me.rows) || Date.now() - ((hub[MID] || {}).t || 0) > 10000) { hub[MID] = me; for (const k in hub) if (Date.now() - hub[k].t > 90000) delete hub[k]; GM_setValue('hub', JSON.stringify(hub)); } }
    showHub();
    saveLog();
  }


  // ===== A teams / Lions: their own matches from CREX (this tour's earlier games + any A-team series on CREX's front page), kept in Chrome =====
  const aT = { txt: '', at: {} };
  function aFallback(L, st, over) {   // every past innings of these A sides: runs added from the current over to 'over', scaled to the overs left
    const now = st.balls / 6, nc = L.cps.length, ti = L.cps.indexOf(over); if (ti < 0) return null;
    const val = (r, x) => { const h = histAtL(L, r, x); if (h) return h; let ls = null, lw = 0; for (let i = 0; i < nc; i++) { if (r[6 + i] == null) break; ls = r[6 + i]; lw = r[6 + nc + i]; } return ls == null ? null : { s: ls, w: lw, end: true }; };
    let pool = [];
    for (const r of L.X.r) { if (r[4] !== st.inn) continue; const a = val(r, now), b = val(r, over); if (!a || !b || a.end) continue; pool.push({ add: b.s - a.s, w: a.w }); }
    if (!pool.length) return null;
    const near = pool.filter(x => Math.abs(x.w - st.wkts) <= 2), wk = near.length >= 3; if (wk) pool = near;
    const tot = pool.map(x => Math.round(st.runs + x.add)).sort((a, b) => a - b), n = tot.length, fair = tot[Math.floor(n / 2)];
    return { n, wk, fair, list: tot }; }
  function aPool() { let c = {}; try { c = JSON.parse(GM_getValue('ateam') || '{}'); } catch (e) { }
    if ((c.rows || []).some(r => !r.mk)) { c = {}; GM_setValue('ateam', '{}'); }   // old pool had no match tags (all sides mixed): start clean
    return c; }
  const aOwn = r => !aT.codes || aT.codes.some(cd => r.mk && (r.mk.startsWith(cd + '-vs-') || r.mk.includes('-vs-' + cd + '-')));   // ONLY these two sides' matches (women's codes carry W, so men's sides never mix in)
  function aBuild() { const c = aPool(); for (const fmt of ['one-day', 'T20']) { const rows = (c.rows || []).filter(r => r.fmt === fmt && aOwn(r)); if (!rows.length) { const k = fmt === 'one-day' ? 'A teams (one-day)' : 'A teams (T20)'; delete T.P[k]; if (T.B) delete T.B[k]; continue; }
      const cps = fmt === 'one-day' ? [5, 10, 15, 20, 25, 30, 35, 40, 45, 50] : [6, 10, 12, 15, 20], key = fmt === 'one-day' ? 'A teams (one-day)' : 'A teams (T20)';
      const X = { t: [], v: [''], r: [] }, ti = t => { let i = X.t.indexOf(t); if (i < 0) { X.t.push(t); i = X.t.length - 1; } return i; }, vx = n => { let i = X.v.indexOf(n || ''); if (i < 0) { X.v.push(n || ''); i = X.v.length - 1; } return i; };
      for (const r of rows) X.r.push([r.day, ti(r.team), ti(r.opp), vx(r.venue), r.inn, r.toss].concat(r.sc, r.wk, [r.res, r.tgt]));
      T.P[key] = { name: key, fmt: fmt === 'one-day' ? 'ODI' : 'T20', cps, w: false, X };
      if (T.B) delete T.B[key]; mergePlayers(key, rows); }   // batters' scores from those same CREX matches
    for (const k in _allCache) delete _allCache[k]; }
  aBuild();
  async function aTeamHistory(url, oneDay) {
    const k0 = url.split('?')[0]; if (!k0 || aT.at[k0] && Date.now() - aT.at[k0] < (aT.more ? 60e3 : 3 * 3600e3)) return; aT.at[k0] = Date.now();
    try { const r = await aRead(k0, (crexHtml || '') + (rawSc || ''), t => { aT.txt = t; }, () => aBuild());
      aT.more = r.more; aT.txt = (r.added ? '+' + r.added + ' matches' : '') + (r.more ? ' (still reading)' : ''); aBuild();
    } catch (e) { aT.txt = 'CREX read failed'; }
  }
  // keep-awake: a tab that is playing sound is never slowed or frozen by Chrome, so play a near-silent tone once the tab has been clicked once
  let keep = null; const keepAwake = () => { if (keep) return; try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 30; g.gain.value = 0.001; o.connect(g); g.connect(c.destination); o.start(); keep = c; if (c.state !== 'running') c.resume(); } catch (e) { } };
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, keepAwake, { once: true, capture: true }));
  // background tabs: Chrome slows their timers, so any VISIBLE bot page (a match tab or the Dashboard) sends a "pulse" every 2.5s
  // through Tampermonkey storage; every match tab runs its check on that pulse, even when it is hidden
  let lastRun = 0, busy = false;
  const run = () => { if (busy || Date.now() - lastRun < 2000) return; lastRun = Date.now(); busy = true; tick().catch(e => { $('cb_st').textContent = 'error: ' + e.message; }).finally(() => { busy = false; }); };
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(1),2500)'], { type: 'text/javascript' }))); w.onmessage = run; } catch (e) { }
  setInterval(run, 2500);
  if (typeof GM_addValueChangeListener === 'function') GM_addValueChangeListener('pulse', (n, o, nv, remote) => { if (remote) run(); });
  setInterval(() => { if (document.visibilityState === 'visible') GM_setValue('pulse', Date.now()); }, 2500);
  }
})();

