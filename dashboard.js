(() => {
  'use strict';
  const S = window.SURVEY_SCHEMA;
  const CFG = window.SURVEY_CONFIG || {};
  const KEY_STORE = 'checkin_dash_key';
  const $ = (s) => document.querySelector(s);
  function h(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'style') n.style.cssText = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null) n.append(k.nodeType ? k : document.createTextNode(k));
    return n;
  }
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
  const labelMap = (list) => Object.fromEntries(list.map((o) => [o.id, o.label]));
  const L = Object.fromEntries(Object.entries(S.options).map(([k, v]) => [k, labelMap(v)]));
  const STEP_ORDER = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9', 'q10', 'q11', 'q12', 'q13', 'q15', 'q16', 'q17'];
  const STEP_NAME = { q1: 'Challenges', q2: 'Top 3', q3: 'Story', q4: 'Frequency', q5: 'Impact', q6: 'Tried', q7: 'Effectiveness', q8: 'Improvement', q9: 'Assessing', q10: 'Improvement story', q11: 'Assess confidence', q12: 'Barriers', q13: 'Spend', q15: 'Age', q16: 'Gender', q17: 'Occupation' };

  let ALL = [];
  let source = '';
  const F = { status: 'complete', q15_age: '', q16_gender: '', q17_occupation: '', device: '', challenge: '' };
  let heatBy = 'q15_age';

  // ───────── Tooltip ─────────
  const tip = $('#tip');
  document.addEventListener('mousemove', (e) => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) { tip.classList.remove('show'); return; }
    tip.textContent = t.dataset.tip;
    tip.classList.add('show');
    const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
    const y = Math.min(e.clientY + 14, innerHeight - tip.offsetHeight - 8);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  });

  // ───────── Loading ─────────
  async function loadLive(key) {
    if (!CFG.endpoint) throw new Error('No endpoint set in config.js yet — see README.md.');
    const r = await fetch(CFG.endpoint + '?key=' + encodeURIComponent(key));
    const j = await r.json();
    if (!j.rows) throw new Error('That key didn’t work.');
    return j.rows.map((r) => ({ ...r, answers: S.normalize(r.answers) }));
  }
  async function connect(key) {
    $('#gateErr').textContent = '';
    try {
      ALL = await loadLive(key);
      try { localStorage.setItem(KEY_STORE, key); } catch (_) {}
      source = 'live';
      show();
    } catch (e) { $('#gateErr').textContent = e.message || 'Could not load data.'; }
  }
  function show() {
    $('#gate').hidden = true; $('#app').hidden = false; $('#headActions').hidden = false;
    $('#refresh').hidden = source !== 'live';
    $('#sourceNote').textContent = source === 'live'
      ? `Live · ${ALL.length} responses · updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : 'Sample data (made up, for previewing the layout)';
    renderAll();
  }

  $('#gateForm').addEventListener('submit', (e) => { e.preventDefault(); const k = $('#keyInput').value.trim(); if (k) connect(k); });
  $('#sample').addEventListener('click', () => { ALL = sample(180); source = 'sample'; show(); });
  $('#refresh').addEventListener('click', () => { let k = ''; try { k = localStorage.getItem(KEY_STORE) || ''; } catch (_) {} if (k) connect(k); });
  $('#logout').addEventListener('click', () => { try { localStorage.removeItem(KEY_STORE); } catch (_) {} location.reload(); });
  $('#csv').addEventListener('click', exportCSV);
  $('#json').addEventListener('click', () => download('checkin-responses.json', JSON.stringify(filtered(), null, 2), 'application/json'));

  // ───────── Filtering ─────────
  function filtered() {
    return ALL.filter((r) => {
      const a = r.answers || {};
      if (F.status === 'complete' && r.status !== 'complete') return false;
      if (F.q15_age && a.q15_age !== F.q15_age) return false;
      if (F.q16_gender && a.q16_gender !== F.q16_gender) return false;
      if (F.q17_occupation && a.q17_occupation !== F.q17_occupation) return false;
      if (F.device && r.device !== F.device) return false;
      if (F.challenge && !(a.q1_challenges || []).includes(F.challenge)) return false;
      return true;
    });
  }

  function renderFilters(n) {
    const box = $('#filters');
    box.replaceChildren();
    const sel = (key, label, opts) => {
      const s = h('select', { 'aria-label': label, onchange: (e) => { F[key] = e.target.value; renderAll(); } },
        opts.map(([v, t]) => { const o = h('option', { value: v }, t); if (F[key] === v) o.selected = true; return o; }));
      return h('label', {}, s);
    };
    box.append(
      sel('status', 'Status', [['complete', 'Completed only'], ['all', 'Include partial']]),
      sel('q15_age', 'Age', [['', 'All ages']].concat(S.options.q15_age.map((o) => [o.id, o.label]))),
      sel('q16_gender', 'Gender', [['', 'All genders']].concat(S.options.q16_gender.map((o) => [o.id, o.label]))),
      sel('q17_occupation', 'Occupation', [['', 'All occupations']].concat(S.options.q17_occupation.map((o) => [o.id, o.label]))),
      sel('challenge', 'Challenge', [['', 'Any challenge']].concat(Object.entries(S.challengeLabel).filter(([k]) => k !== 'none' && k !== 'other'))),
      sel('device', 'Device', [['', 'All devices'], ['mobile', 'Mobile'], ['desktop', 'Desktop'], ['tablet', 'Tablet']]),
      h('span', { class: 'count' }, `${n} response${n === 1 ? '' : 's'} in view`));
  }

  // ───────── Aggregation helpers ─────────
  function countMulti(rows, key, opts) {
    const c = Object.fromEntries(opts.map((o) => [o.id, 0]));
    let base = 0;
    for (const r of rows) { const v = r.answers[key]; if (!v || !v.length) continue; base++; for (const x of v) if (x in c) c[x]++; }
    return { base, items: opts.map((o) => ({ id: o.id, label: o.label, emoji: o.emoji, n: c[o.id] })) };
  }
  function countSingle(rows, key, opts) {
    const c = Object.fromEntries(opts.map((o) => [o.id, 0]));
    let base = 0;
    for (const r of rows) { const v = r.answers[key]; if (v == null || !(v in c)) continue; base++; c[v]++; }
    return { base, items: opts.map((o) => ({ id: o.id, label: o.label, emoji: o.emoji, n: c[o.id] })) };
  }
  // Q4 and Q5 are asked per challenge, stored as freq_<challenge> and impact_<challenge>.
  function countPooled(rows, prefix, opts) {
    const c = Object.fromEntries(opts.map((o) => [o.id, 0]));
    let base = 0;
    for (const r of rows) for (const [k, v] of Object.entries(r.answers)) if (k.startsWith(prefix) && v in c) { c[v]++; base++; }
    return { base, items: opts.map((o) => ({ id: o.id, label: o.label, n: c[o.id] })) };
  }
  const impactsOf = (a) => Object.entries(a).filter(([k]) => k.startsWith('impact_')).map(([, v]) => Number(v)).filter(Boolean);

  function painTable(rows, opts) {
    const stats = opts.filter((o) => o.id !== 'none').map((o) => {
      const fr = rows.map((r) => r.answers['freq_' + o.id]).filter(Boolean);
      const im = rows.map((r) => Number(r.answers['impact_' + o.id])).filter(Boolean);
      return { label: o.label, n: Math.max(fr.length, im.length), often: fr.filter((f) => f === 'daily' || f === 'weekly').length, fn: fr.length,
        avg: im.length ? im.reduce((x, y) => x + y, 0) / im.length : 0, severe: im.filter((x) => x >= 4).length, inn: im.length };
    }).filter((x) => x.n).sort((x, y) => y.avg - x.avg || y.n - x.n);
    if (!stats.length) return h('div', { class: 'empty' }, 'No answers yet in this view.');
    const tbl = h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Challenge'), h('th', {}, 'Rated by'), h('th', {}, 'Weekly or more'), h('th', {}, 'Impact 4–5'), h('th', { class: 'w' }, 'Avg. impact')));
    for (const x of stats) {
      tbl.append(h('tr', { 'data-tip': `${x.label}: rated by ${x.n}, avg impact ${x.avg.toFixed(1)} / 5` },
        h('td', {}, x.label), h('td', {}, String(x.n)), h('td', {}, x.fn ? `${pct(x.often, x.fn)}%` : '–'), h('td', {}, x.inn ? `${pct(x.severe, x.inn)}%` : '–'),
        h('td', { class: 'w' }, h('div', { class: 'mini' }, h('i', { style: `width:${(x.avg / 5) * 100}%` })), h('span', {}, x.avg ? x.avg.toFixed(1) : '–'))));
    }
    return h('div', { class: 'heat-wrap' }, tbl);
  }

  const median = (xs) => { if (!xs.length) return 0; const s = xs.slice().sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // ───────── Chart pieces ─────────
  function card(title, sub, body, wide) {
    return h('section', { class: 'card' + (wide ? ' wide' : '') }, h('h2', {}, title), sub ? h('p', { class: 'sub' }, sub) : null, body);
  }
  function bars({ base, items }, { sort = true, valueFmt, max } = {}) {
    if (!base) return h('div', { class: 'empty' }, 'No answers yet in this view.');
    const list = sort ? items.slice().sort((a, b) => b.n - a.n) : items;
    const top = max || Math.max(...list.map((i) => i.n), 1);
    return h('div', { class: 'bars' }, list.map((i) => {
      const p = pct(i.n, base);
      return h('div', { class: 'bar-row', 'data-tip': `${i.label}: ${i.n} of ${base} (${p}%)` },
        h('div', { class: 'lab' }, (i.emoji ? i.emoji + '  ' : '') + i.label),
        h('div', { class: 'trk' }, h('div', { class: 'fill', style: `width:${(i.n / top) * 100}%` })),
        h('div', { class: 'val' }, valueFmt ? valueFmt(i, base) : [h('b', {}, `${p}%`), ` · ${i.n}`]));
    }));
  }
  const SEQ = ['var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-4)'];
  function stacked(rowsDef, levels, colors) {
    const wrap = h('div', {});
    for (const rd of rowsDef) {
      const total = rd.counts.reduce((a, b) => a + b, 0);
      const st = h('div', { class: 'stack' });
      rd.counts.forEach((c, i) => { if (c) st.append(h('i', { style: `flex:${c};background:${colors[i]}`, 'data-tip': `${rd.label} — ${levels[i]}: ${c} (${pct(c, total)}%)` })); });
      if (!total) st.append(h('i', { style: 'flex:1;background:var(--line)' }));
      wrap.append(h('div', { class: 'stack-row' }, h('div', { class: 'top' }, h('span', {}, rd.label), h('span', {}, rd.note || `n=${total}`)), st));
    }
    wrap.append(h('div', { class: 'legend' }, levels.map((l, i) => h('span', {}, h('i', { style: `background:${colors[i]}` }), l))));
    return wrap;
  }

  // ───────── Render ─────────
  function renderAll() {
    const rows = filtered().map((r) => ({ ...r, answers: r.answers || {} }));
    renderFilters(rows.length);
    renderKpis(rows);
    const g = $('#grid');
    g.replaceChildren();
    const challengeOpts = S.challengeGroups.flatMap((grp) => grp.items);

    // Challenges & priorities
    g.append(card('Which conversations are hard?', '% of respondents who selected each challenge (Q1)', bars(countMulti(rows, 'q1_challenges', challengeOpts)), true));
    g.append(card('Top priorities', 'Weighted score: #1 = 3 pts, #2 = 2, #3 = 1 (Q2) — what people most want to fix', priorityBars(rows, challengeOpts)));
    g.append(card('Work vs. personal', 'Share of respondents who picked at least one challenge from each area', areaBars(rows)));
    g.append(card('How often and how much it hurts, by challenge', 'Each respondent rates their top 3. Sorted by average impact. “Weekly or more” means almost daily or a few times a week.', painTable(rows, challengeOpts), true));
    g.append(card('How often they come up', 'All ratings pooled across everyone’s top 3 (Q4)', bars(countPooled(rows, 'freq_', S.options.q4_frequency), { sort: false })));
    g.append(card('How much they hold people back', 'All ratings pooled, 1 = very little, 5 = a lot (Q5)', bars(countPooled(rows, 'impact_', S.options.q5_impact), { sort: false })));
    g.append(heatmapCard(rows, challengeOpts));

    // What they've tried
    g.append(card('What they’ve tried', '% of respondents (Q6)', bars(countMulti(rows, 'q6_tried', S.options.q6_tried))));
    g.append(card('Has it worked?', 'Effectiveness (Q7) and improvement (Q8), among those who tried something', h('div', {},
      stacked([
        { label: 'Effectiveness', counts: S.options.q7_effectiveness.map((o) => rows.filter((r) => r.answers.q7_effectiveness === o.id).length).reverse() },
      ], ['Not at all', 'Not particularly', 'Somewhat', 'Very'], SEQ),
      h('div', { style: 'height:16px' }),
      bars(countSingle(rows, 'q8_improvement', S.options.q8_improvement), { sort: false }))));
    g.append(card('How they judge progress', '% of those who tried something (Q9)', bars(countMulti(rows, 'q9_assess', S.options.q9_assess))));
    g.append(card('Confidence in self-assessment', 'Can they judge their progress objectively? (Q11)', bars(countSingle(rows, 'q11_assess_confidence', S.options.q11_assess_confidence), { sort: false })));

    // Barriers & money
    g.append(card('What gets in the way', '% of respondents (Q12)', bars(countMulti(rows, 'q12_barriers', S.options.q12_barriers))));
    g.append(card('Money spent in the last 12 months', 'Specifically on improving these skills (Q13)', bars(countSingle(rows, 'q13_spend', S.options.q13_spend), { sort: false })));

    // Demographics
    g.append(card('Age', null, bars(countSingle(rows, 'q15_age', S.options.q15_age), { sort: false })));
    g.append(card('Gender', null, bars(countSingle(rows, 'q16_gender', S.options.q16_gender), { sort: false })));
    g.append(card('Occupation', null, bars(countSingle(rows, 'q17_occupation', S.options.q17_occupation))));
    g.append(card('Where people drop off', 'Last question reached by people who didn’t finish (switch status filter to “Include partial”)', dropoff()));

    // Voices
    g.append(quotesCard(rows));
  }

  function renderKpis(rows) {
    const started = ALL.length, done = ALL.filter((r) => r.status === 'complete').length;
    const durs = rows.filter((r) => r.status === 'complete' && r.duration_sec > 0 && r.duration_sec < 3600).map((r) => r.duration_sec);
    const imp = rows.flatMap((r) => impactsOf(r.answers));
    const withC = rows.filter((r) => (r.answers.q1_challenges || []).some((x) => x !== 'none')).length;
    const triedBase = rows.filter((r) => (r.answers.q6_tried || []).length);
    const tried = triedBase.filter((r) => !r.answers.q6_tried.includes('none')).length;
    const spendBase = rows.filter((r) => r.answers.q13_spend && r.answers.q13_spend !== 'pna');
    const spent = spendBase.filter((r) => r.answers.q13_spend !== 'none').length;
    const m = median(durs);
    const tiles = [
      [done, 'completed responses'],
      [started ? `${pct(done, started)}%` : '—', `completion rate (${started} started)`],
      [m ? `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')}` : '—', 'median time to finish'],
      [rows.length ? `${pct(withC, rows.length)}%` : '—', 'report ≥1 challenge'],
      [imp.length ? (imp.reduce((a, b) => a + b, 0) / imp.length).toFixed(1) : '—', 'avg. impact (1–5)'],
      [triedBase.length ? `${pct(tried, triedBase.length)}%` : '—', 'actively tried to improve'],
      [spendBase.length ? `${pct(spent, spendBase.length)}%` : '—', 'spent money on it'],
    ];
    $('#kpis').replaceChildren(...tiles.map(([v, l]) => h('div', { class: 'kpi' }, h('div', { class: 'v' }, String(v)), h('div', { class: 'l' }, l))));
  }

  function priorityBars(rows, opts) {
    const score = Object.fromEntries(opts.map((o) => [o.id, 0]));
    const first = Object.fromEntries(opts.map((o) => [o.id, 0]));
    let base = 0;
    for (const r of rows) {
      const t = r.answers.q2_top3 || [];
      if (!t.length) continue;
      base++;
      t.forEach((id, i) => { if (id in score) score[id] += 3 - i; });
      if (t[0] in first) first[t[0]]++;
    }
    const items = opts.filter((o) => o.id !== 'none').map((o) => ({ ...o, n: score[o.id], first: first[o.id] })).filter((i) => i.n);
    if (!base) return h('div', { class: 'empty' }, 'No answers yet in this view.');
    return bars({ base, items: items.slice(0, 10) }, { valueFmt: (i) => [h('b', {}, `${i.n} pts`), ` · #1 for ${i.first}`] });
  }

  function areaBars(rows) {
    const base = rows.filter((r) => (r.answers.q1_challenges || []).length).length;
    const has = (r, grp) => (r.answers.q1_challenges || []).some((x) => S.challengeGroup[x] === grp);
    const w = rows.filter((r) => has(r, 'work')).length, p = rows.filter((r) => has(r, 'personal')).length;
    const both = rows.filter((r) => has(r, 'work') && has(r, 'personal')).length;
    return bars({ base, items: [
      { label: 'At work', n: w },
      { label: 'Personal and social', n: p },
      { label: 'Both', n: both },
    ] }, { sort: false });
  }

  function heatmapCard(rows, challengeOpts) {
    const dims = { q15_age: ['Age', S.options.q15_age], q16_gender: ['Gender', S.options.q16_gender], q17_occupation: ['Occupation', S.options.q17_occupation] };
    const [, cols] = dims[heatBy];
    const colsUsed = cols.filter((c) => c.id !== 'pna');
    const colN = Object.fromEntries(colsUsed.map((c) => [c.id, rows.filter((r) => r.answers[heatBy] === c.id).length]));
    const tbl = h('table', { class: 'heat' });
    tbl.append(h('tr', {}, h('th', {}), colsUsed.map((c) => h('th', {}, c.label, h('br'), h('span', { style: 'font-weight:500' }, `n=${colN[c.id]}`)))));
    const chs = challengeOpts.filter((o) => o.id !== 'none' && o.id !== 'other');
    const cnt = (ch, c) => rows.filter((r) => r.answers[heatBy] === c.id && (r.answers.q1_challenges || []).includes(ch.id)).length;
    const maxP = Math.max(1, ...chs.flatMap((ch) => colsUsed.map((c) => pct(cnt(ch, c), colN[c.id]))));
    for (const ch of chs) {
      const tr = h('tr', {}, h('th', { class: 'rowh', title: ch.label }, ch.label));
      for (const c of colsUsed) {
        const n = cnt(ch, c);
        const p = pct(n, colN[c.id]);
        const alpha = colN[c.id] ? p / maxP : 0;
        tr.append(h('td', {
          style: `background:color-mix(in srgb, var(--accent) ${Math.round(alpha * 85)}%, var(--surface-2));color:${alpha > .55 ? 'var(--accent-ink)' : 'var(--ink)'}`,
          'data-tip': `${ch.label} · ${c.label}: ${n} of ${colN[c.id]} (${p}%)`,
        }, colN[c.id] ? `${p}%` : '–'));
      }
      tbl.append(tr);
    }
    const ctl = h('div', { class: 'heat-ctl' }, 'Break down by',
      h('div', { class: 'filters', style: 'margin:0' }, h('label', {}, (() => {
        const s = h('select', { onchange: (e) => { heatBy = e.target.value; renderAll(); } }, Object.entries(dims).map(([k, [n]]) => { const o = h('option', { value: k }, n); if (k === heatBy) o.selected = true; return o; }));
        return s;
      })())));
    return card('Challenges by segment', '% of each group that picked the challenge — darker = more common. Look for groups with a distinctive pain.', h('div', {}, ctl, h('div', { class: 'heat-wrap' }, tbl)), true);
  }

  function dropoff() {
    const partial = ALL.filter((r) => r.status !== 'complete');
    if (!partial.length) return h('div', { class: 'empty' }, 'Nobody has abandoned the survey yet.');
    const c = {};
    for (const r of partial) c[r.last_step] = (c[r.last_step] || 0) + 1;
    const items = STEP_ORDER.filter((s) => c[s]).map((s) => ({ label: `${s.toUpperCase()} · ${STEP_NAME[s]}`, n: c[s] }));
    return bars({ base: partial.length, items }, { sort: false });
  }

  let quoteField = 'q3_story', quoteQuery = '';
  function quotesCard(rows) {
    const fields = { q3_story: 'Recent struggle (Q3)', q10_improved_story: 'Moment of improvement (Q10)', other: '“Other” write-ins' };
    const list = h('div', { class: 'quotes' });
    const fill = () => {
      list.replaceChildren();
      const q = quoteQuery.toLowerCase();
      const items = [];
      for (const r of rows) {
        const a = r.answers;
        const texts = quoteField === 'other'
          ? [a.q1_other && `Challenge: ${a.q1_other}`, a.q6_other && `Tried: ${a.q6_other}`, a.q9_other && `Assess: ${a.q9_other}`, a.q12_other && `Barrier: ${a.q12_other}`, a.q16_self && `Gender: ${a.q16_self}`].filter(Boolean)
          : [a[quoteField]].filter((t) => t && String(t).trim());
        for (const t of texts) if (!q || String(t).toLowerCase().includes(q)) items.push([t, a]);
      }
      if (!items.length) { list.append(h('div', { class: 'empty' }, 'No written answers match.')); return; }
      for (const [t, a] of items) {
        const top = (a.q2_top3 || [])[0];
        list.append(h('div', { class: 'quote' }, h('p', {}, String(t)), h('div', { class: 'meta' },
          top ? h('span', {}, top === 'other' ? (a.q1_other || 'Other') : S.challengeLabel[top]) : null,
          a.q15_age ? h('span', {}, L.q15_age[a.q15_age]) : null,
          a.q16_gender ? h('span', {}, L.q16_gender[a.q16_gender]) : null,
          top && a['impact_' + top] ? h('span', {}, `impact ${a['impact_' + top]}/5`) : null)));
      }
    };
    const fieldSel = h('select', { class: 'filters', onchange: (e) => { quoteField = e.target.value; fill(); } },
      Object.entries(fields).map(([k, v]) => { const o = h('option', { value: k }, v); if (k === quoteField) o.selected = true; return o; }));
    const search = h('input', { class: 'field short', placeholder: 'Search answers… (e.g. manager, froze, date)', value: quoteQuery, oninput: (e) => { quoteQuery = e.target.value; fill(); } });
    fill();
    return card('In their own words', 'Open-text answers — the richest signal for problem discovery. Tagged with #1 challenge, age, gender and impact.',
      h('div', {}, h('div', { class: 'quote-tools' }, h('div', { class: 'filters', style: 'margin:0' }, h('label', {}, fieldSel)), search), list), true);
  }

  // ───────── Export ─────────
  function download(name, text, type) {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    document.body.append(a); a.click(); a.remove();
  }
  function exportCSV() {
    const rows = filtered();
    const keys = new Set();
    rows.forEach((r) => Object.keys(r.answers || {}).forEach((k) => keys.add(k)));
    const ak = [...keys].sort();
    const head = ['id', 'status', 'last_step', 'started_at', 'updated_at', 'duration_sec', 'device'].concat(ak);
    const cell = (v) => { const s = Array.isArray(v) ? v.join(' | ') : v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [head.join(',')].concat(rows.map((r) => head.map((k) => cell(k in r ? r[k] : (r.answers || {})[k])).join(',')));
    download('checkin-responses.csv', lines.join('\n'), 'text/csv');
  }

  // ───────── Sample data (clearly fake; for previewing only) ─────────
  function sample(n) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = (arr, w) => { const t = w.reduce((a, b) => a + b, 0); let x = rnd() * t; for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; } return arr[arr.length - 1]; };
    const ids = (o) => o.map((x) => x.id);
    const youngBias = { dating: 2.4, small_talk: 2, friends: 1.8, interviews: 1.8, rejection: 1.6 };
    const olderBias = { salary: 2.2, speaking: 1.9, tough_talks: 2, influencing: 1.6, boundaries: 1.4 };
    const stories = ['I froze when my manager asked me to justify my rating and I just agreed with everything.', 'I said yes to extra weekend work even though I had plans. I wish I had said I could help on Monday.', 'At a networking event I stood near the snacks for an hour and left without talking to anyone.', 'On a date the conversation died after 10 minutes and I didn’t know how to restart it.', 'My friend kept making jokes about me and I laughed along instead of saying it hurt.', 'I asked for a raise but backed down the moment they said budgets were tight.'];
    const out = [];
    for (let i = 0; i < n; i++) {
      const age = pick(ids(S.options.q15_age), [3, 30, 38, 16, 9, 4]);
      const young = age === 'u18' || age === '18_24';
      const all = S.challengeGroups.slice(0, 2).flatMap((g) => g.items.map((x) => x.id));
      const w = all.map((id) => (young ? youngBias[id] || 1 : olderBias[id] || 1));
      const none = rnd() < 0.05;
      const ch = none ? ['none'] : [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => pick(all, w)))];
      const a = { q1_challenges: ch, q15_age: age,
        q16_gender: pick(ids(S.options.q16_gender), [48, 46, 2, 1, 3]),
        q17_occupation: pick(ids(S.options.q17_occupation), young ? [55, 35, 5, 5] : [3, 80, 14, 3]) };
      if (!none) {
        a.q2_top3 = ch.slice(0, 3);
        if (rnd() < 0.55) a.q3_story = stories[Math.floor(rnd() * stories.length)];
        for (const id of a.q2_top3) {
          a['freq_' + id] = pick(ids(S.options.q4_frequency), [20, 30, 28, 22]);
          a['impact_' + id] = pick(ids(S.options.q5_impact), olderBias[id] || youngBias[id] ? [4, 14, 30, 34, 18] : [8, 24, 36, 22, 10]);
        }
        const tried = rnd() < 0.72;
        a.q6_tried = tried ? [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => pick(ids(S.options.q6_tried).slice(0, 6), [8, 28, 30, 10, 14, 18])))] : ['none'];
        if (tried) {
          a.q7_effectiveness = pick(ids(S.options.q7_effectiveness), [10, 48, 32, 10]);
          if (a.q7_effectiveness !== 'not_at_all') a.q8_improvement = pick(ids(S.options.q8_improvement), [12, 34, 28, 12, 14]);
          if (['a_lot', 'somewhat', 'a_little'].includes(a.q8_improvement)) a.q9_assess = [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 2) }, () => pick(ids(S.options.q9_assess).slice(0, 5), [30, 25, 18, 8, 20])))];
        }
        a.q11_assess_confidence = pick(ids(S.options.q11_assess_confidence), [10, 40, 28, 12, 10]);
        a.q12_barriers = [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => pick(ids(S.options.q12_barriers).slice(0, 7), [16, 10, 18, 24, 18, 16, 14])))];
        a.q13_spend = pick(ids(S.options.q13_spend), [62, 14, 14, 6, 4]);
      }
      const complete = rnd() < 0.78;
      out.push({ id: 's' + i, status: complete ? 'complete' : 'partial', last_step: complete ? 'q17' : pick(STEP_ORDER, [2, 2, 6, 2, 2, 5, 1, 1, 3, 3, 1, 4, 2, 1, 1, 1]),
        duration_sec: 150 + Math.floor(rnd() * 260), device: pick(['mobile', 'desktop', 'tablet'], [72, 25, 3]), answers: a });
    }
    return out;
  }

  // ───────── Boot ─────────
  let saved = '';
  try { saved = localStorage.getItem(KEY_STORE) || ''; } catch (_) {}
  if (saved && CFG.endpoint) connect(saved);
  if (!CFG.endpoint) $('#gateErr').textContent = 'Backend not connected yet (config.js has no endpoint). You can still preview with sample data.';
})();
