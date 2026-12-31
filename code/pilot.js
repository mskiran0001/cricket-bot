// AUTO-PILOT (desktop only): keeps every live cricket match on Vegas open in a tab so the bot sees and records every call.
// Each open Vegas tab takes one live match; when its match ends (and you are not using the tab) it moves on to the next live match.
// It only navigates; it never clicks a bet.
(function () {
  if (/Mobi|Android|iPhone/i.test(navigator.userAgent)) return;
  if (GM_getValue('ap_off')) return;
  const TAB = sessionStorage.getItem('ap_tab') || (() => { const t = Math.random().toString(36).slice(2, 9); sessionStorage.setItem('ap_tab', t); return t; })();
  let lastInput = Date.now(); for (const ev of ['mousedown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { lastInput = Date.now(); }, true);
  const idle = () => Date.now() - lastInput > 120e3;
  const claims = () => { try { return JSON.parse(GM_getValue('ap_claims') || '{}'); } catch (e) { return {}; } };
  const putClaims = c => { const now = Date.now(); for (const k in c) if (now - c[k].t > 90e3) delete c[k]; GM_setValue('ap_claims', JSON.stringify(c)); };
  const skips = () => { try { return JSON.parse(GM_getValue('ap_skip') || '{}'); } catch (e) { return {}; } };
  const midOf = href => { const m = String(href).match(/fullMarket\/([0-9-]+)/); return m ? m[1] : null; };
  const pill = t => { let b = document.getElementById('cb_ap'); if (!b) { b = document.createElement('div'); b.id = 'cb_ap'; b.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:2147483646;background:#122;color:#7cf;font:12px Arial;padding:4px 8px;border-radius:6px;opacity:.85'; (document.body || document.documentElement).appendChild(b); } b.textContent = 'Auto-pilot: ' + t; };
  const isCricketLink = a => { const h = a.getAttribute('href') || ''; if (!/fullMarket\//.test(h)) return false; const box = (a.closest('li,tr,div') || a); const t = (box.innerText || a.innerText || '') + ' ' + h;
    return /^#?\/?fullMarket\/4-/.test(h.replace(/^.*#/, '')) || /cricket|t20|odi|test|league|bash|trophy|cup| v /i.test(t); };
  // the match's own row on a list page (the largest box around the link that holds no other match link)
  const rowOf = a => { let p = a, best = a; while (p.parentElement) { p = p.parentElement; if (p.querySelectorAll('a[href*="fullMarket"]').length > 1) break; best = p; } return best; };
  const liveLinks = () => { const seen = new Set(), out = [];
    for (const a of document.querySelectorAll('a[href*="fullMarket"]')) { if (!isCricketLink(a)) continue; const mid = midOf(a.getAttribute('href')); if (!mid || seen.has(mid)) continue;
      if (!/ v | vs /i.test(' ' + (a.innerText || a.title || '') + ' ')) continue;   // the match link itself, not the competition link next to it
      if (skips()[mid] && Date.now() - skips()[mid] < 6 * 3600e3) continue;   // a match the bot could not follow (no CREX page)
      const row = (rowOf(a).innerText || '').replace(/\s+/g, ' '); if (!/in-?play/i.test(row) || /\(V\)|virtual/i.test(row)) continue;   // live matches only, never virtual cricket
      const amt = +((row.match(/\b[A-Z]{3}\s*([\d,]+(?:\.\d+)?)/) || [])[1] || '0').replace(/,/g, ''); seen.add(mid); out.push({ mid, a, amt }); }
    const big = out.filter(x => x.amt >= 5e6); return (big.length ? big : out).sort((x, y) => y.amt - x.amt); };   // real markets first; tiny ones only when nothing else is live   // the biggest markets first (best data, real lines)
  const tick = () => {
    const txt = (document.body && document.body.innerText) || '', here = midOf(location.href), c = claims();
    if (here) {   // on a match page: keep the claim; move on when the match is over and nobody is using this tab
      c[here] = { tab: TAB, t: Date.now() }; putClaims(c);
      const over = /\b(won by \d+ (runs?|wickets?)|match (tied|abandoned)|no result)\b/i.test(txt.slice(0, 4000)) || /need 0\b/.test((document.getElementById('cb_st') || {}).textContent || '') || !/Fancy|Bookmaker|Match Odds|Premium Cricket/.test(txt);
      const stx = (document.getElementById('cb_st') || {}).textContent || '';
      if (/no match \(or paste/.test(stx)) { const since = +sessionStorage.getItem('ap_nocrex') || Date.now(); sessionStorage.setItem('ap_nocrex', String(since));
        if (Date.now() - since > 240e3 && idle()) { const k = skips(); k[here] = Date.now(); GM_setValue('ap_skip', JSON.stringify(k)); delete c[here]; putClaims(c); sessionStorage.removeItem('ap_nocrex'); location.href = GM_getValue('ap_list') || location.origin + '/'; return; } }
      else sessionStorage.removeItem('ap_nocrex');
      if (over) { const since = +sessionStorage.getItem('ap_over') || Date.now(); sessionStorage.setItem('ap_over', String(since));
        if (Date.now() - since > 180e3 && idle()) { delete c[here]; putClaims(c); sessionStorage.removeItem('ap_over'); const L = GM_getValue('ap_list'); if (L) location.href = L; else location.href = location.origin + '/'; return; }
        pill('match over — moving to the next live match soon'); }
      else { sessionStorage.removeItem('ap_over'); pill('watching this match'); }
      return; }
    // a list page: remember it, then take the first live match no other tab is watching
    const links = liveLinks(); if (links.length) GM_setValue('ap_list', location.href);
    const free = links.filter(l => !c[l.mid] || c[l.mid].tab === TAB);
    pill(links.length ? `${links.length} live matches seen, ${links.length - free.length} watched in other tabs` + (free.length ? (idle() ? ' — opening one' : ' — opens one when you leave this tab idle 2 min') : '') : 'no live cricket links on this page');
    if (free.length && idle()) { const l = free[0]; c[l.mid] = { tab: TAB, t: Date.now() }; putClaims(c); location.href = l.a.href; }
  };
  setTimeout(tick, 5000); setInterval(tick, 20000);
})();
