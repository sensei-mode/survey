(() => {
  'use strict';
  const S = window.SURVEY_SCHEMA;
  const CFG = window.SURVEY_CONFIG || {};
  const STORE = 'checkin_v1';
  const TOUCH = matchMedia('(hover: none)').matches;

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function h(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'html') n.innerHTML = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null) n.append(k.nodeType ? k : document.createTextNode(k));
    return n;
  }
  const letter = (i) => String.fromCharCode(65 + i);

  // ───────── State ─────────
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  const fresh = () => ({ id: rid(), answers: {}, step: 'intro', startedAt: null, status: 'new' });
  function load() { try { return JSON.parse(localStorage.getItem(STORE)); } catch (_) { return null; } }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (_) {} }
  let state = load() || fresh();
  const A = () => state.answers;

  // ───────── Branching helpers ─────────
  const picked = (a) => (a.q1_challenges || []).filter((x) => x !== 'none');
  const noneMode = (a) => (a.q1_challenges || []).includes('none');
  const tried = (a) => (a.q6_tried || []).length > 0 && !(a.q6_tried || []).includes('none');
  function labelOf(a, id) {
    if (id === 'other') return (a.q1_other || '').trim() || 'your challenge';
    return S.challengeLabel[id] || id;
  }
  // The challenges we ask follow-up questions about: their ranked top 3, or their only pick.
  const rated = (a) => ((a.q2_top3 || []).length ? a.q2_top3 : picked(a)).slice(0, 3);
  // Follow-ups only make sense for people whose efforts actually helped.
  const IMPROVED = ['a_lot', 'somewhat', 'a_little'];
  const someEffect = (a) => tried(a) && a.q7_effectiveness !== 'not_at_all';
  const improved = (a) => someEffect(a) && IMPROVED.includes(a.q8_improvement);
  const needRank = (a) => Math.min(3, picked(a).length);

  const SECTIONS = ['Your challenges', 'What you’ve tried', 'What gets in the way', 'About you'];

  const STEPS = [
    { id: 'q1', sec: 0, kind: 'multi', key: 'q1_challenges', groups: S.challengeGroups, exclusive: ['none'], otherKey: 'q1_other',
      otherPlaceholder: 'What else do you find hard?',
      title: () => 'Which of these do you consistently find hard?',
      help: 'Select all that apply. Nobody will see your name.',
      valid: (a) => (a.q1_challenges || []).length > 0 && (!(a.q1_challenges || []).includes('other') || !!(a.q1_other || '').trim()) },

    { id: 'q2', sec: 0, kind: 'rank', key: 'q2_top3',
      show: (a) => !noneMode(a) && picked(a).length > 1,
      title: (a) => needRank(a) === 3 ? 'Pick the three you’d most like to get better at.' : 'Which one matters more to you?',
      help: 'Tap them in order. Your first tap is number one.',
      valid: (a) => (a.q2_top3 || []).length === needRank(a) },

    { id: 'q3', sec: 0, kind: 'text', key: 'q3_story', optional: true,
      show: (a) => !noneMode(a),
      title: () => 'Think of a recent time one of these came up. What happened, and what do you wish you’d done differently?',
      help: 'A few sentences is plenty. Please leave out names.',
      starters: ['I froze when…', 'I said yes even though…', 'I wish I had said…'],
      placeholder: 'Type your answer here' },

    { id: 'q4', sec: 0, kind: 'matrix', prefix: 'freq_', options: S.options.q4_frequency,
      show: (a) => !noneMode(a),
      title: (a) => rated(a).length > 1 ? 'How often does each of these come up?' : 'How often does this come up?',
      help: 'A rough guess is fine.' },

    { id: 'q5', sec: 0, kind: 'matrix', prefix: 'impact_', options: S.options.q5_impact, numeric: true,
      show: (a) => !noneMode(a),
      title: (a) => rated(a).length > 1 ? 'How much does each one hold you back?' : 'How much does it hold you back?',
      help: 'From 1, very little, to 5, a lot. Think work, relationships, how you feel.' },

    { id: 'q6', sec: 1, kind: 'multi', key: 'q6_tried', options: S.options.q6_tried, exclusive: ['none'], otherKey: 'q6_other',
      otherPlaceholder: 'What else have you tried?',
      show: (a) => !noneMode(a),
      title: (a) => rated(a).length > 1 ? 'Have you tried to get better at any of these? What have you tried?' : 'Have you tried to get better at it? What have you tried?',
      help: 'Select all that apply.',
      valid: (a) => (a.q6_tried || []).length > 0 },

    { id: 'q7', sec: 1, kind: 'single', key: 'q7_effectiveness', options: S.options.q7_effectiveness,
      show: (a) => !noneMode(a) && tried(a),
      title: () => 'How well has that worked?' },

    { id: 'q8', sec: 1, kind: 'single', key: 'q8_improvement', options: S.options.q8_improvement,
      show: (a) => !noneMode(a) && someEffect(a),
      title: () => 'How much have you improved since you started?' },

    { id: 'q9', sec: 1, kind: 'multi', key: 'q9_assess', options: S.options.q9_assess, otherKey: 'q9_other',
      otherPlaceholder: 'How else do you tell?',
      show: (a) => !noneMode(a) && improved(a),
      title: () => 'How do you know whether you’ve improved?',
      help: 'Select all that apply.',
      valid: (a) => (a.q9_assess || []).length > 0 },

    { id: 'q10', sec: 1, kind: 'text', key: 'q10_improved_story', optional: true,
      show: (a) => !noneMode(a) && improved(a),
      title: () => 'Was there a moment you noticed you’d got better? What gave it away?',
      help: 'Optional, but these stories help us a lot.',
      starters: ['I realised it when…', 'Someone told me…', 'I didn’t panic when…'],
      placeholder: 'Type your answer here' },

    { id: 'q11', sec: 1, kind: 'single', key: 'q11_assess_confidence', options: S.options.q11_assess_confidence,
      show: (a) => !noneMode(a),
      title: () => 'How confident are you that you can judge your own progress objectively?' },

    { id: 'q12', sec: 2, kind: 'multi', key: 'q12_barriers', options: S.options.q12_barriers, exclusive: ['nothing'], otherKey: 'q12_other',
      otherPlaceholder: 'What else gets in the way?',
      show: (a) => !noneMode(a),
      title: () => 'What’s stopped you from working on this more?',
      help: 'Select all that apply.',
      valid: (a) => (a.q12_barriers || []).length > 0 },

    { id: 'q13', sec: 2, kind: 'single', key: 'q13_spend', options: S.options.q13_spend,
      show: (a) => !noneMode(a),
      title: () => 'Have you spent money on improving any of these in the last 12 months?' },

    { id: 'q15', sec: 3, kind: 'single', key: 'q15_age', options: S.options.q15_age,
      title: () => 'What’s your age group?' },

    { id: 'q16', sec: 3, kind: 'single', key: 'q16_gender', options: S.options.q16_gender, otherOn: 'self', otherKey: 'q16_self',
      otherPlaceholder: 'How do you describe yourself?',
      title: () => 'What’s your gender?' },

    { id: 'q17', sec: 3, kind: 'single', key: 'q17_occupation', options: S.options.q17_occupation, optional: true,
      title: () => 'Last one. What best describes you right now?' },
  ];

  const visible = () => STEPS.filter((s) => !s.show || s.show(A()));
  const stepById = (id) => STEPS.find((s) => s.id === id);
  const matrixKeys = (s, a) => rated(a).map((id) => s.prefix + id);
  function isValid(s, a = A()) {
    if (s.valid) return s.valid(a);
    if (s.kind === 'matrix') return matrixKeys(s, a).every((k) => a[k]);
    if (s.optional) return true;
    if (s.kind === 'single' || s.kind === 'scale') {
      if (!a[s.key]) return false;
      if (s.otherOn && a[s.key] === s.otherOn) return !!(a[s.otherKey] || '').trim();
      return true;
    }
    return true;
  }
  function hasAnswer(s, a = A()) {
    if (s.kind === 'matrix') return matrixKeys(s, a).some((k) => a[k]);
    const v = a[s.key];
    return Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim());
  }

  // Answers for steps that are now hidden (because of branching) are dropped before sending.
  function prunedAnswers() {
    const a = A();
    const out = {};
    for (const s of visible()) {
      const keys = s.kind === 'matrix' ? matrixKeys(s, a) : [s.key];
      if (s.otherKey) keys.push(s.otherKey);
      for (const k of keys) if (a[k] != null && a[k] !== '' && !(Array.isArray(a[k]) && !a[k].length)) out[k] = a[k];
    }
    if (out.q1_challenges && !out.q1_challenges.includes('other')) delete out.q1_other;
    if (out.q6_tried && !out.q6_tried.includes('other')) delete out.q6_other;
    if (out.q9_assess && !out.q9_assess.includes('other')) delete out.q9_other;
    if (out.q12_barriers && !out.q12_barriers.includes('other')) delete out.q12_other;
    if (out.q16_gender !== 'self') delete out.q16_self;
    // If only one challenge was picked, it is the top priority.
    if (!out.q2_top3 && picked(a).length === 1) out.q2_top3 = picked(a).slice();
    return out;
  }

  // ───────── Sync (anonymous; upsert by random id) ─────────
  const device = () => (/Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : /iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' : 'desktop');
  function payload(status) {
    const started = Date.parse(state.startedAt) || Date.now();
    return JSON.stringify({
      id: state.id, status, step: state.step, startedAt: state.startedAt,
      durationSec: Math.round((Date.now() - started) / 1000),
      device: device(), version: CFG.version || 'v1', answers: prunedAnswers(),
    });
  }
  let syncTimer = null;
  function queueSync() {
    if (!CFG.endpoint || state.status === 'complete' || !A().q1_challenges) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => send('partial'), 1500);
  }
  async function send(status) {
    if (!CFG.endpoint) return 'local';
    const body = payload(status);
    try {
      const r = await fetch(CFG.endpoint, { method: 'POST', body, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
      const j = await r.json();
      return j.ok ? 'ok' : 'err';
    } catch (_) {
      // Opaque fallback: the server upserts by id, so a duplicate send is harmless.
      try { await fetch(CFG.endpoint, { method: 'POST', mode: 'no-cors', body, headers: { 'Content-Type': 'text/plain;charset=utf-8' } }); return 'ok'; }
      catch (__) { return 'err'; }
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden' || !CFG.endpoint || state.status === 'complete' || !A().q1_challenges) return;
    clearTimeout(syncTimer);
    try { navigator.sendBeacon(CFG.endpoint, new Blob([payload('partial')], { type: 'text/plain' })); } catch (_) {}
  });

  // ───────── UI chrome ─────────
  const stage = $('#stage'), navbar = $('#navbar'), nextBtn = $('#next'), backBtn = $('#back'), skipBtn = $('#skip');
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }
  const TICK = '<svg class="tick" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
  function setNext(label, kbd) {
    nextBtn.replaceChildren(label, kbd && !TOUCH ? h('span', { class: 'kbd' }, kbd) : '');
  }
  function refreshChrome() {
    const s = stepById(state.step);
    const inQ = !!s;
    navbar.hidden = !inQ;
    $('#progressBar').hidden = !inQ && state.step !== 'done';
    const vis = visible();
    const i = inQ ? vis.indexOf(s) : (state.step === 'done' ? vis.length : 0);
    $('#progressBar > i').style.width = `${Math.round((i / vis.length) * 100)}%`;
    // A count like "4 / 13" jumps around as branches open, so show a rough time left instead.
    const left = inQ ? vis.slice(i).reduce((t, st) => t + (st.kind === 'text' ? 40 : st.kind === 'single' || st.kind === 'scale' ? 8 : st.kind === 'matrix' ? 18 : 15), 0) : 0;
    $('#progressMeta').textContent = !inQ ? '' : left < 45 ? 'Almost done' : `${Math.max(1, Math.round(left / 60))} min left`;
    if (!inQ) return;
    const last = i === vis.length - 1;
    const answered = hasAnswer(s);
    nextBtn.disabled = !isValid(s);
    setNext(last ? 'Submit' : 'Continue', s.kind === 'text' ? '⌘↵' : '↵');
    skipBtn.hidden = !(s.optional && !answered);
    nextBtn.hidden = s.optional && !answered && !last;
    if (s.optional && !answered && last) setNext('Skip and submit', '↵');
    backBtn.style.visibility = i === 0 ? 'hidden' : 'visible';
  }

  // ───────── Renderers ─────────
  function header(s) {
    const frag = document.createDocumentFragment();
    const n = visible().indexOf(s) + 1;
    frag.append(h('div', { class: 'q-meta' }, h('span', { class: 'q-num' }, `${String(n).padStart(2, '0')} →`), h('span', { class: 'mono' }, SECTIONS[s.sec])));
    frag.append(h('h1', { class: 'q-title', id: 'qtitle', html: s.title(A()) }));
    if (s.help || s.optional) {
      frag.append(h('p', { class: 'q-help', html: (s.help ? esc(s.help) : '') + (s.optional ? '<span class="opt">Optional</span>' : '') }));
    }
    return frag;
  }

  function otherInput(s, visibleNow) {
    const wrap = h('div', { class: 'other-wrap', hidden: !visibleNow });
    const inp = h('input', { class: 'field short', type: 'text', maxlength: 200, placeholder: s.otherPlaceholder || 'Tell us more', 'aria-label': s.otherPlaceholder || 'Other', value: A()[s.otherKey] || '' });
    inp.addEventListener('input', () => { A()[s.otherKey] = inp.value; save(); refreshChrome(); });
    wrap.append(inp);
    return wrap;
  }

  function optRow(i, label, attrs, extraClass = '') {
    const b = h('button', Object.assign({ type: 'button', class: 'opt-row ' + extraClass }, attrs),
      h('span', { class: 'key', 'aria-hidden': 'true' }, letter(i)), h('span', {}, label));
    b.insertAdjacentHTML('beforeend', TICK);
    return b;
  }

  function renderMulti(s) {
    const a = A();
    const groups = s.groups || [{ items: s.options }];
    const box = h('div', { role: 'group', 'aria-labelledby': 'qtitle' });
    const all = groups.flatMap((g) => g.items);
    let other;
    const toggle = (id) => {
      let sel = (a[s.key] || []).slice();
      if (sel.includes(id)) sel = sel.filter((x) => x !== id);
      else if ((s.exclusive || []).includes(id)) sel = [id];
      else sel = sel.filter((x) => !(s.exclusive || []).includes(x)).concat(id);
      a[s.key] = sel;
      if (s.key === 'q1_challenges' && a.q2_top3) a.q2_top3 = a.q2_top3.filter((x) => sel.includes(x));
      save(); sync();
    };
    const sync = () => {
      const sel = new Set(a[s.key] || []);
      box.querySelectorAll('.opt-row').forEach((b) => b.setAttribute('aria-pressed', sel.has(b.dataset.id)));
      if (other) {
        const was = !other.hidden;
        other.hidden = !sel.has('other');
        if (!other.hidden && !was) other.querySelector('input').focus();
      }
      refreshChrome();
    };
    let idx = 0;
    for (const g of groups) {
      if (g.title) box.append(h('div', { class: 'group-title mono' }, g.title));
      const list = h('div', { class: 'opts' + (all.length > 6 ? ' two' : '') });
      for (const it of g.items) list.append(optRow(idx++, it.label, { 'data-id': it.id, 'aria-pressed': 'false', onclick: () => toggle(it.id) }));
      box.append(list);
    }
    if (s.otherKey) { other = otherInput(s, (a[s.key] || []).includes('other')); box.append(other); }
    s._choose = (i) => all[i] && toggle(all[i].id);
    setTimeout(sync);
    return box;
  }

  function renderRank(s) {
    const a = A();
    const box = h('div', { class: 'opts', role: 'group', 'aria-labelledby': 'qtitle' });
    const ids = picked(a);
    const sync = () => {
      const order = a.q2_top3 || [];
      box.querySelectorAll('.opt-row').forEach((b, i) => {
        const r = order.indexOf(b.dataset.id);
        b.setAttribute('aria-pressed', r >= 0);
        b.querySelector('.key').textContent = r >= 0 ? r + 1 : letter(i);
      });
      refreshChrome();
    };
    const tap = (id) => {
      let order = (a.q2_top3 || []).slice();
      if (order.includes(id)) order = order.filter((x) => x !== id);
      else if (order.length < needRank(a)) order.push(id);
      else { toast(`You can pick ${needRank(a)}. Tap one to remove it.`); return; }
      a.q2_top3 = order; save(); sync();
      if (order.length === needRank(a)) setTimeout(() => { if (state.step === s.id && isValid(s)) next(); }, 450);
    };
    ids.forEach((id, i) => box.append(optRow(i, labelOf(a, id), { 'data-id': id, onclick: () => tap(id) }, 'rank-row')));
    s._choose = (i) => ids[i] && tap(ids[i]);
    setTimeout(sync);
    return box;
  }

  function renderSingle(s) {
    const a = A();
    const box = h('div', { class: 'opts', role: 'radiogroup', 'aria-labelledby': 'qtitle' });
    let other;
    s.options.forEach((opt, i) => box.append(optRow(i, opt.label, { 'data-id': opt.id, role: 'radio', 'aria-pressed': String(a[s.key] === opt.id), 'aria-checked': String(a[s.key] === opt.id), onclick: () => choose(opt.id) })));
    function choose(id) {
      a[s.key] = id; save();
      box.querySelectorAll('.opt-row').forEach((b) => { const on = b.dataset.id === id; b.setAttribute('aria-pressed', on); b.setAttribute('aria-checked', on); });
      if (other) { other.hidden = id !== s.otherOn; if (!other.hidden) other.querySelector('input').focus(); }
      refreshChrome();
      if (!(s.otherOn && id === s.otherOn)) setTimeout(() => { if (state.step === s.id && isValid(s)) next(); }, 320);
    }
    s._choose = (i) => s.options[i] && choose(s.options[i].id);
    const wrap = h('div', {}, box);
    if (s.otherKey) { other = otherInput(s, a[s.key] === s.otherOn); wrap.append(other); }
    return wrap;
  }

  function renderScale(s) {
    const a = A();
    const box = h('div', { class: 'scale', role: 'radiogroup', 'aria-labelledby': 'qtitle' });
    const choose = (id) => {
      a[s.key] = id; save();
      box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id));
      refreshChrome();
      setTimeout(() => { if (state.step === s.id) next(); }, 380);
    };
    s.options.forEach((opt) => box.append(h('button', {
      type: 'button', 'data-id': opt.id, 'aria-pressed': String(a[s.key] === opt.id), 'aria-label': `${opt.id}, ${opt.label}`, onclick: () => choose(opt.id),
    }, h('span', { class: 'n' }, opt.id), h('span', { class: 'l' }, opt.label))));
    s._choose = (i) => s.options[i] && choose(s.options[i].id);
    return h('div', {}, box, h('div', { class: 'scale-axis mono' }, h('span', {}, s.axis[0]), h('span', {}, s.axis[1])));
  }

  function renderMatrix(s) {
    const a = A();
    const box = h('div', { class: 'matrix' });
    for (const id of rated(a)) {
      const k = s.prefix + id;
      const opts = h('div', { class: 'mx-opts' + (s.numeric ? ' num' : '') });
      for (const opt of s.options) {
        opts.append(h('button', {
          type: 'button', 'data-id': opt.id, 'aria-pressed': String(a[k] === opt.id), 'aria-label': opt.label, title: opt.label,
          onclick: () => {
            const wasDone = isValid(s);
            a[k] = opt.id; save();
            opts.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === opt.id));
            refreshChrome();
            // Move on only when this tap completed the grid, not when someone revises an answer.
            if (!wasDone && isValid(s)) setTimeout(() => { if (state.step === s.id && isValid(s)) next(); }, 450);
          },
        }, s.numeric ? opt.id : opt.short || opt.label));
      }
      box.append(h('div', { class: 'mx-row', role: 'radiogroup', 'aria-label': labelOf(a, id) }, h('div', { class: 'mx-label' }, labelOf(a, id)), opts));
    }
    if (s.numeric) box.append(h('div', { class: 'mx-axis mono' }, h('span', {}, '1 · Very little'), h('span', {}, '5 · A lot')));
    return box;
  }

  // Voice answers: the browser's speech-to-text fills the text box. We keep only the words, never audio.
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let activeRec = null;
  function stopVoice() { if (activeRec) { try { activeRec.stop(); } catch (_) {} activeRec = null; } }
  const MIC = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="5.5" y="1.5" width="5" height="8.5" rx="2.5"/><path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2"/></svg>';
  function micButton(ta) {
    if (!SpeechRec) return null;
    const label = h('span', {}, 'Answer by voice');
    const btn = h('button', { type: 'button', class: 'mic', 'aria-pressed': 'false' }, label);
    btn.insertAdjacentHTML('afterbegin', MIC);
    const idle = () => { btn.setAttribute('aria-pressed', 'false'); label.textContent = 'Answer by voice'; };
    btn.addEventListener('click', () => {
      if (activeRec) { stopVoice(); idle(); return; }
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = true;
      rec.continuous = true;
      const base = ta.value.trim() ? ta.value.trim() + ' ' : '';
      rec.onresult = (e) => {
        let text = '';
        for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
        ta.value = base + text.trim();
        ta.dispatchEvent(new Event('input'));
      };
      rec.onend = () => { if (activeRec === rec) activeRec = null; idle(); };
      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Microphone access is blocked. You can type instead.');
        else if (e.error === 'no-speech') toast('Didn’t catch that. Try again?');
      };
      try { rec.start(); } catch (_) { return; }
      activeRec = rec;
      btn.setAttribute('aria-pressed', 'true');
      label.textContent = 'Listening… tap to stop';
    });
    return btn;
  }

  function renderText(s) {
    const a = A();
    const ta = h('textarea', { class: 'field area', maxlength: 2000, placeholder: s.placeholder || '', 'aria-labelledby': 'qtitle' });
    ta.value = a[s.key] || '';
    const count = h('span', {});
    const upd = () => { count.textContent = ta.value.length ? `${ta.value.length} / 2000` : ''; };
    ta.addEventListener('input', () => { a[s.key] = ta.value; save(); upd(); refreshChrome(); });
    upd();
    const wrap = h('div', {});
    if (s.starters) {
      wrap.append(h('div', { class: 'starters' }, h('span', { class: 'mono' }, 'Start with'), s.starters.map((t) => h('button', {
        type: 'button', class: 'starter',
        onclick: () => {
          const base = ta.value.trim();
          ta.value = (base ? base + ' ' : '') + t.replace('…', ' ');
          ta.dispatchEvent(new Event('input')); ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
        },
      }, t))));
    }
    const mic = micButton(ta);
    wrap.append(h('div', { class: 'ta-wrap' + (mic ? ' has-mic' : '') }, ta, mic), h('div', { class: 'field-meta mono' }, h('span', {}, mic ? 'Type or speak. Please skip names.' : 'Anonymous. Please skip names.'), count));
    if (!TOUCH) setTimeout(() => ta.focus({ preventScroll: true }), 350);
    return wrap;
  }

  function renderIntro() {
    const resumable = !!resumeTo;
    return h('section', { class: 'hero' },
      h('div', { class: 'mono' }, h('span', {}, 'A short study'), h('span', {}, '4 minutes'), h('span', {}, 'Anonymous')),
      h('h1', {}, 'Which conversations do you find hard?'),
      h('p', { class: 'lead' }, 'Asking for a raise. Saying no. Talking to someone new. We’re studying which everyday conversations people struggle with, and what actually helps them get better. Most questions are a single tap.'),
      h('div', { class: 'actions' },
        h('button', { class: 'btn btn-primary', id: 'start', onclick: start }, resumable ? 'Continue where you left off' : 'Start', TOUCH ? '' : h('span', { class: 'kbd' }, '↵')),
        resumable ? h('button', { class: 'btn btn-ghost', onclick: restart }, 'Start over') : null),
      h('p', { class: 'fine' }, 'We don’t ask for your name, email or any contact details, and nothing tracks you. Answers are stored under a random ID and used only for this research.'));
  }

  function renderDone(result) {
    const wrap = h('section', { class: 'hero' });
    const tag = result === 'err' ? 'Not sent yet' : result === 'local' ? 'Demo mode' : 'Response recorded';
    wrap.append(h('div', { class: 'mono' }, h('span', {}, tag)));
    wrap.append(h('h1', {}, result === 'err' ? 'Almost there.' : 'Thank you. That’s everything.'));
    let lead = 'If you know someone who’d have something to say about this, sending them the link helps us more than anything.';
    if (result === 'local') lead = 'This copy of the survey isn’t connected to a backend yet, so your answers stayed on this device.';
    if (result === 'err') lead = 'We couldn’t reach the server. Your answers are saved on this device, so you can retry once you’re back online.';
    wrap.append(h('p', { class: 'lead' }, lead));
    const actions = h('div', { class: 'actions' });
    if (result === 'err') actions.append(h('button', { class: 'btn btn-primary', onclick: () => submit() }, 'Retry'));
    const url = location.href.split('#')[0].split('?')[0];
    actions.append(h('button', {
      class: 'btn ' + (result === 'err' ? 'btn-ghost' : 'btn-primary'),
      onclick: async () => {
        try {
          if (navigator.share && TOUCH) await navigator.share({ title: 'Hard Conversations Study', text: 'A 4-minute anonymous study on the conversations people find hard.', url });
          else { await navigator.clipboard.writeText(url); toast('Link copied'); }
        } catch (_) {}
      },
    }, TOUCH && navigator.share ? 'Share the link' : 'Copy link'));
    wrap.append(actions);
    wrap.append(h('p', { class: 'fine' }, 'Filling this in for someone else on the same device?', h('button', { class: 'linkish', onclick: restart }, 'Start a new response')));
    return wrap;
  }

  // ───────── Navigation ─────────
  let lastResult = null;
  let resumeTo = null; // question to return to when someone comes back mid-survey
  function render(dir = 1) {
    stopVoice();
    const s = stepById(state.step);
    let node;
    if (state.step === 'intro') node = renderIntro();
    else if (state.step === 'done') node = renderDone(lastResult);
    else {
      node = document.createDocumentFragment();
      node.append(header(s));
      node.append(({ multi: renderMulti, rank: renderRank, single: renderSingle, scale: renderScale, matrix: renderMatrix, text: renderText })[s.kind](s));
    }
    stage.replaceChildren(node);
    stage.classList.remove('anim-fwd', 'anim-back');
    void stage.offsetWidth;
    stage.classList.add(dir >= 0 ? 'anim-fwd' : 'anim-back');
    window.scrollTo({ top: 0 });
    refreshChrome();
  }

  function goto(id, dir) { state.step = id; save(); render(dir); }

  function next() {
    const s = stepById(state.step);
    if (!s) return;
    if (!isValid(s)) { nextBtn.classList.remove('shake'); void nextBtn.offsetWidth; nextBtn.classList.add('shake'); return; }
    const vis = visible();
    const i = vis.indexOf(s);
    if (i === vis.length - 1) return submit();
    const n = vis[i + 1];
    goto(n.id, 1);
    queueSync();
  }
  function back() {
    const vis = visible();
    const i = vis.indexOf(stepById(state.step));
    if (i > 0) goto(vis[i - 1].id, -1);
  }
  function start() {
    if (!state.startedAt) state.startedAt = new Date().toISOString();
    state.status = 'started';
    const r = resumeTo && stepById(resumeTo);
    resumeTo = null;
    goto(r && visible().includes(r) ? r.id : visible()[0].id, 1);
  }
  function restart() { clearTimeout(syncTimer); state = fresh(); save(); lastResult = null; resumeTo = null; render(-1); }

  let submitting = false;
  async function submit() {
    if (submitting) return;
    submitting = true;
    clearTimeout(syncTimer);
    nextBtn.disabled = true; setNext('Sending…');
    const r = await send('complete');
    submitting = false;
    lastResult = r;
    if (r !== 'err') state.status = 'complete';
    state.step = 'done'; save();
    render(1);
  }

  nextBtn.addEventListener('click', next);
  skipBtn.addEventListener('click', next);
  backBtn.addEventListener('click', back);

  document.addEventListener('keydown', (e) => {
    if (e.metaKey && e.key !== 'Enter') return;
    if (e.ctrlKey && e.key !== 'Enter') return;
    if (e.altKey) return;
    const s = stepById(state.step);
    const inField = /^(INPUT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName);
    if (state.step === 'intro' && e.key === 'Enter' && !inField) { e.preventDefault(); start(); return; }
    if (!s) return;
    if (e.key === 'Enter') {
      const el = document.activeElement;
      if (el && el.tagName === 'TEXTAREA' && !(e.metaKey || e.ctrlKey)) return;
      if (el && el.tagName === 'BUTTON' && el !== nextBtn && stage.contains(el)) return; // Enter clicks the focused option
      e.preventDefault(); next(); return;
    }
    if (inField) return;
    if (/^(single|multi|rank)$/.test(s.kind) && /^[a-z]$/i.test(e.key)) { s._choose && s._choose(e.key.toUpperCase().charCodeAt(0) - 65); }
    if (s.kind === 'scale' && /^[1-5]$/.test(e.key)) { s._choose && s._choose(Number(e.key) - 1); }
  });

  // ───────── Boot ─────────
  if (state.status === 'complete') { state.step = 'done'; lastResult = 'ok'; }
  else if (state.step === 'done') lastResult = 'err';
  else if (stepById(state.step) && A().q1_challenges) { resumeTo = state.step; state.step = 'intro'; }
  else state.step = 'intro';
  render(1);
})();
