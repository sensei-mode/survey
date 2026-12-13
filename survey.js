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
  function biggest(a) {
    const id = (a.q2_top3 || [])[0] || picked(a)[0];
    if (!id) return 'this';
    const l = labelOf(a, id);
    return id === 'other' ? l : l.charAt(0).toLowerCase() + l.slice(1);
  }
  const needRank = (a) => Math.min(3, picked(a).length);

  const SECTIONS = ['Your challenges', "What you've tried", 'What gets in the way', 'Quick gut-check', 'About you'];

  const STEPS = [
    { id: 'q1', sec: 0, kind: 'multi', key: 'q1_challenges', groups: S.challengeGroups, exclusive: ['none'], otherKey: 'q1_other',
      otherPlaceholder: 'What else is hard for you?',
      title: () => 'Which of these do you <em>consistently</em> find hard — and wish you were better at?',
      help: 'Tap everything that feels true. There are no wrong answers.',
      valid: (a) => (a.q1_challenges || []).length > 0 && (!(a.q1_challenges || []).includes('other') || !!(a.q1_other || '').trim()) },

    { id: 'q2', sec: 0, kind: 'rank', key: 'q2_top3',
      show: (a) => !noneMode(a) && picked(a).length > 1,
      title: (a) => needRank(a) === 3 ? 'If you could only get better at <em>three</em>, which would they be?' : 'Which matters <em>most</em> to you?',
      help: 'Tap in order of priority — your first tap is #1.',
      valid: (a) => (a.q2_top3 || []).length === needRank(a) },

    { id: 'q3', sec: 0, kind: 'text', key: 'q3_story', optional: true,
      show: (a) => !noneMode(a),
      title: () => 'Think of a recent moment where one of these showed up. <em>What happened</em> — and what do you wish you’d done differently?',
      help: 'A few lines is plenty. Please leave out names or anything identifying.',
      starters: ['I froze when…', 'I said yes even though…', 'I wish I had said…', 'It went sideways because…'],
      placeholder: 'Last week, I…' },

    { id: 'q4', sec: 0, kind: 'single', key: 'q4_frequency', options: S.options.q4_frequency,
      show: (a) => !noneMode(a),
      title: (a) => `How often do you run into <em>${esc(biggest(a))}</em>?`,
      help: 'Your #1 pick. A rough guess is fine.' },

    { id: 'q5', sec: 0, kind: 'scale', key: 'q5_impact', options: S.options.q5_impact,
      show: (a) => !noneMode(a),
      title: () => 'How much does it <em>hold you back</em> in life?',
      help: 'Think career, relationships, peace of mind — whatever applies.',
      axis: ['Barely', 'A lot'] },

    { id: 'q6', sec: 1, kind: 'multi', key: 'q6_tried', options: S.options.q6_tried, exclusive: ['none'], otherKey: 'q6_other',
      otherPlaceholder: 'What else have you tried?',
      show: (a) => !noneMode(a),
      title: () => 'Have you actively tried to get better at it? <em>What have you tried?</em>',
      help: 'Select all that apply.',
      valid: (a) => (a.q6_tried || []).length > 0 },

    { id: 'q7', sec: 1, kind: 'single', key: 'q7_effectiveness', options: S.options.q7_effectiveness,
      show: (a) => !noneMode(a) && tried(a),
      title: () => 'Overall, how <em>effective</em> have those been?' },

    { id: 'q8', sec: 1, kind: 'single', key: 'q8_improvement', options: S.options.q8_improvement,
      show: (a) => !noneMode(a) && tried(a),
      title: () => 'Since you started working on it, how much have you <em>actually</em> improved?' },

    { id: 'q9', sec: 1, kind: 'multi', key: 'q9_assess', options: S.options.q9_assess, otherKey: 'q9_other',
      otherPlaceholder: 'How else do you tell?',
      show: (a) => !noneMode(a) && tried(a),
      title: () => 'How do you <em>tell</em> whether you’ve improved?',
      help: 'Select all that apply.',
      valid: (a) => (a.q9_assess || []).length > 0 },

    { id: 'q10', sec: 1, kind: 'text', key: 'q10_improved_story', optional: true,
      show: (a) => !noneMode(a) && tried(a) && ['significant', 'moderate', 'slight'].includes(a.q8_improvement),
      title: () => 'Was there a moment you <em>noticed</em> you’d got better? What tipped you off?',
      help: 'Totally optional — but these stories are gold for us.',
      starters: ['I realised it when…', 'Someone told me…', 'I didn’t panic when…'],
      placeholder: 'The moment I knew was…' },

    { id: 'q11', sec: 1, kind: 'single', key: 'q11_assess_confidence', options: S.options.q11_assess_confidence,
      show: (a) => !noneMode(a),
      title: () => 'How confident are you that you can judge your own progress <em>objectively</em>?' },

    { id: 'q12', sec: 2, kind: 'multi', key: 'q12_barriers', options: S.options.q12_barriers, exclusive: ['nothing'], otherKey: 'q12_other',
      otherPlaceholder: 'What else gets in the way?',
      show: (a) => !noneMode(a),
      title: () => 'What’s <em>stopped you</em> from working on this more?',
      help: 'Select all that apply.',
      valid: (a) => (a.q12_barriers || []).length > 0 },

    { id: 'q13', sec: 2, kind: 'single', key: 'q13_spend', options: S.options.q13_spend,
      show: (a) => !noneMode(a),
      title: () => 'In the last 12 months, have you <em>spent money</em> specifically to improve any of these skills?' },

    { id: 'q14', sec: 2, kind: 'text', key: 'q14_one_change', optional: true,
      title: () => 'If you could change <em>one thing</em> about how you communicate or connect with people, what would it be — and why?',
      help: 'One sentence is perfect.',
      placeholder: 'I’d love to be able to…' },

    { id: 'concepts', sec: 3, kind: 'concepts', optional: true,
      title: () => 'Three ideas we’re exploring. <em>Would you use them?</em>',
      help: 'Gut reactions only — no wrong answers.' },

    { id: 'q15', sec: 4, kind: 'single', key: 'q15_age', options: S.options.q15_age,
      title: () => 'Almost done. Which <em>age group</em> are you in?' },

    { id: 'q16', sec: 4, kind: 'single', key: 'q16_gender', options: S.options.q16_gender, otherOn: 'self', otherKey: 'q16_self',
      otherPlaceholder: 'How do you describe yourself?',
      title: () => 'What’s your <em>gender</em>?' },

    { id: 'q17', sec: 4, kind: 'single', key: 'q17_occupation', options: S.options.q17_occupation, optional: true,
      title: () => 'Last one! What best describes you <em>right now</em>?' },
  ];

  const visible = () => STEPS.filter((s) => !s.show || s.show(A()));
  const stepById = (id) => STEPS.find((s) => s.id === id);
  function isValid(s, a = A()) {
    if (s.valid) return s.valid(a);
    if (s.optional) return true;
    if (s.kind === 'single' || s.kind === 'scale') {
      if (!a[s.key]) return false;
      if (s.otherOn && a[s.key] === s.otherOn) return !!(a[s.otherKey] || '').trim();
      return true;
    }
    return true;
  }
  function hasAnswer(s, a = A()) {
    if (s.kind === 'concepts') return S.concepts.some((c) => a[c.id]);
    const v = a[s.key];
    return Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim());
  }

  // Answers for steps that are now hidden (because of branching) are dropped before sending.
  function prunedAnswers() {
    const a = A();
    const out = {};
    for (const s of visible()) {
      const keys = s.kind === 'concepts' ? S.concepts.map((c) => c.id) : [s.key];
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
  function refreshChrome() {
    const s = stepById(state.step);
    const inQ = !!s;
    navbar.hidden = !inQ;
    $('#progressBar').hidden = !inQ && state.step !== 'done';
    const vis = visible();
    const i = inQ ? vis.indexOf(s) : (state.step === 'done' ? vis.length : 0);
    $('#progressBar > i').style.width = `${Math.round((i / vis.length) * 100)}%`;
    // A count like "4 / 13" jumps around as branches open, so show a rough time left instead.
    const left = inQ ? vis.slice(i).reduce((t, st) => t + (st.kind === 'text' ? 40 : st.kind === 'single' || st.kind === 'scale' ? 8 : 15), 0) : 0;
    $('#progressMeta').textContent = !inQ ? '' : left < 45 ? 'almost done' : `~${Math.max(1, Math.round(left / 60))} min left`;
    if (!inQ) return;
    const last = i === vis.length - 1;
    const answered = hasAnswer(s);
    nextBtn.disabled = !isValid(s);
    nextBtn.textContent = last ? 'Submit ✓' : 'Continue';
    nextBtn.className = last ? 'btn btn-accent' : 'btn btn-primary';
    skipBtn.hidden = !(s.optional && !answered);
    nextBtn.hidden = s.optional && !answered && !last;
    if (s.optional && !answered && last) nextBtn.textContent = 'Skip & submit';
    backBtn.style.visibility = i === 0 ? 'hidden' : 'visible';
    $('#hint').innerHTML = s.kind === 'text' ? '<kbd>⌘</kbd> + <kbd>Enter ↵</kbd>' : s.kind === 'single' ? 'press <kbd>A</kbd>–<kbd>' + letter(s.options.length - 1) + '</kbd>' : s.kind === 'scale' ? 'press <kbd>1</kbd>–<kbd>5</kbd>' : 'press <kbd>Enter ↵</kbd>';
  }

  // ───────── Renderers ─────────
  function header(s) {
    const frag = document.createDocumentFragment();
    frag.append(h('div', { class: 'eyebrow' }, h('b', {}, `Part ${s.sec + 1} of ${SECTIONS.length}`), h('span', {}, SECTIONS[s.sec])));
    frag.append(h('h1', { class: 'q-title', id: 'qtitle', html: s.title(A()) }));
    if (s.help || s.optional) {
      frag.append(h('p', { class: 'q-help', html: (s.help ? esc(s.help) : '') + (s.optional ? ' <span class="tag">Optional</span>' : '') }));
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

  function renderMulti(s) {
    const a = A();
    const groups = s.groups || [{ items: s.options }];
    const box = h('div', { role: 'group', 'aria-labelledby': 'qtitle' });
    let other;
    const sync = () => {
      const sel = new Set(a[s.key] || []);
      box.querySelectorAll('.pill').forEach((b) => b.setAttribute('aria-pressed', sel.has(b.dataset.id)));
      if (other) {
        const show = sel.has('other');
        const was = !other.hidden;
        other.hidden = !show;
        if (show && !was) other.querySelector('input').focus();
      }
      refreshChrome();
    };
    for (const g of groups) {
      if (g.title) box.append(h('div', { class: 'group-title' }, g.title));
      const row = h('div', { class: 'pills' });
      for (const it of g.items) {
        row.append(h('button', {
          type: 'button', class: 'pill', 'data-id': it.id, 'aria-pressed': 'false',
          onclick: () => {
            let sel = (a[s.key] || []).slice();
            if (sel.includes(it.id)) sel = sel.filter((x) => x !== it.id);
            else if ((s.exclusive || []).includes(it.id)) sel = [it.id];
            else sel = sel.filter((x) => !(s.exclusive || []).includes(x)).concat(it.id);
            a[s.key] = sel;
            if (s.key === 'q1_challenges' && a.q2_top3) a.q2_top3 = a.q2_top3.filter((x) => sel.includes(x));
            save(); sync();
          },
        }, it.emoji ? h('span', { class: 'emo', 'aria-hidden': 'true' }, it.emoji) : null, it.label));
      }
      box.append(row);
    }
    if (s.otherKey) { other = otherInput(s, (a[s.key] || []).includes('other')); box.append(other); }
    setTimeout(sync);
    return box;
  }

  function renderRank(s) {
    const a = A();
    const box = h('div', { role: 'group', 'aria-labelledby': 'qtitle' });
    const row = h('div', { class: 'pills' });
    const sync = () => {
      const order = a.q2_top3 || [];
      row.querySelectorAll('.pill').forEach((b) => {
        const r = order.indexOf(b.dataset.id);
        b.setAttribute('aria-pressed', r >= 0);
        const badge = b.querySelector('.rank');
        badge.hidden = r < 0;
        badge.textContent = r >= 0 ? r + 1 : '';
        b.querySelector('.emo').hidden = r >= 0;
      });
      refreshChrome();
    };
    for (const id of picked(a)) {
      const item = S.challengeGroups.flatMap((g) => g.items).find((x) => x.id === id);
      row.append(h('button', {
        type: 'button', class: 'pill', 'data-id': id,
        onclick: () => {
          let order = (a.q2_top3 || []).slice();
          if (order.includes(id)) order = order.filter((x) => x !== id);
          else if (order.length < needRank(a)) order.push(id);
          else { toast(`Max ${needRank(a)} — tap one to remove it`); return; }
          a.q2_top3 = order; save(); sync();
          if (order.length === needRank(a)) setTimeout(() => { if (isValid(s)) next(); }, 450);
        },
      }, h('span', { class: 'rank', hidden: true }), h('span', { class: 'emo', 'aria-hidden': 'true' }, item.emoji), labelOf(a, id)));
    }
    box.append(row);
    setTimeout(sync);
    return box;
  }

  function renderSingle(s) {
    const a = A();
    const box = h('div', { class: 'rows', role: 'radiogroup', 'aria-labelledby': 'qtitle' });
    let other;
    s.options.forEach((opt, i) => {
      box.append(h('button', {
        type: 'button', class: 'row', role: 'radio', 'data-id': opt.id, 'aria-pressed': String(a[s.key] === opt.id), 'aria-checked': String(a[s.key] === opt.id),
        onclick: () => choose(opt.id),
      }, h('span', { class: 'key', 'aria-hidden': 'true' }, letter(i)), h('span', {}, opt.label), h('span', { class: 'check', 'aria-hidden': 'true' }, '✓')));
    });
    function choose(id) {
      a[s.key] = id; save();
      box.querySelectorAll('.row').forEach((b) => { const on = b.dataset.id === id; b.setAttribute('aria-pressed', on); b.setAttribute('aria-checked', on); });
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
      type: 'button', 'data-id': opt.id, 'aria-pressed': String(a[s.key] === opt.id), onclick: () => choose(opt.id),
    }, h('span', { class: 'emo', 'aria-hidden': 'true' }, opt.emoji), opt.label)));
    s._choose = (i) => s.options[i] && choose(s.options[i].id);
    return h('div', {}, box, h('div', { class: 'scale-axis' }, h('span', {}, '← ' + s.axis[0]), h('span', {}, s.axis[1] + ' →')));
  }

  function renderText(s) {
    const a = A();
    const ta = h('textarea', { class: 'field', maxlength: 2000, placeholder: s.placeholder || '', 'aria-labelledby': 'qtitle' });
    ta.value = a[s.key] || '';
    const count = h('span', {});
    const upd = () => { count.textContent = ta.value.length ? `${ta.value.length} / 2000` : ''; };
    ta.addEventListener('input', () => { a[s.key] = ta.value; save(); upd(); refreshChrome(); });
    upd();
    const wrap = h('div', {});
    if (s.starters) {
      wrap.append(h('div', { class: 'starters' }, s.starters.map((t) => h('button', {
        type: 'button', class: 'starter',
        onclick: () => {
          const base = ta.value.trim();
          ta.value = (base ? base + ' ' : '') + t.replace('…', ' ');
          ta.dispatchEvent(new Event('input')); ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
        },
      }, t))));
    }
    wrap.append(ta, h('div', { class: 'field-meta' }, h('span', {}, '🔒 Anonymous — please skip names'), count));
    if (!TOUCH) setTimeout(() => ta.focus({ preventScroll: true }), 350);
    return wrap;
  }

  function renderConcepts() {
    const a = A();
    const box = h('div', { class: 'concepts' });
    for (const c of S.concepts) {
      const card = h('div', { class: 'concept' + (a[c.id] ? ' answered' : ''), role: 'group', 'aria-label': c.name });
      const seg = h('div', { class: 'seg' });
      for (const opt of S.options.interest) {
        seg.append(h('button', {
          type: 'button', 'data-id': opt.id, 'aria-pressed': String(a[c.id] === opt.id),
          onclick: () => {
            a[c.id] = a[c.id] === opt.id ? undefined : opt.id; save();
            seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === a[c.id]));
            card.classList.toggle('answered', !!a[c.id]);
            refreshChrome();
          },
        }, opt.label));
      }
      card.append(h('div', { class: 'concept-head' }, h('div', { class: 'concept-emo', 'aria-hidden': 'true' }, c.emoji),
        h('div', {}, h('h3', {}, c.name), h('p', {}, c.line))), seg);
      box.append(card);
    }
    return box;
  }

  function renderIntro() {
    const resumable = !!resumeTo;
    return h('section', { class: 'hero' },
      h('div', { class: 'eyebrow' }, h('b', {}, 'A short study'), '· everyday conversations'),
      h('h1', { html: 'Which conversations do you <em>dread</em>?' }),
      h('p', { class: 'lead' }, 'Asking for a raise. Saying no. Talking to someone new. We’re trying to understand which everyday conversations people find hardest — and what actually helps them get better.'),
      h('div', { class: 'chips' },
        h('span', { class: 'chip' }, '⏱ ~4 minutes'),
        h('span', { class: 'chip' }, '👆 Mostly taps'),
        h('span', { class: 'chip' }, '🔒 100% anonymous')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn btn-accent', id: 'start', onclick: start }, resumable ? 'Pick up where I left off →' : 'Let’s go →'),
        resumable ? h('button', { class: 'btn btn-ghost', onclick: restart }, 'Start over') : null),
      h('p', { class: 'fine' }, 'We don’t ask for your name, email or contact details, and we don’t track you. Your answers are stored with a random ID and used only for research.'));
  }

  function renderDone(result) {
    const wrap = h('section', { class: 'hero' });
    wrap.append(h('div', { class: 'done-mark', 'aria-hidden': 'true' }, '✓'));
    wrap.append(h('h1', { html: 'Thank you. <em>Seriously.</em>' }));
    let lead = 'Your answers are in. Every response helps us understand what makes conversations hard — and what might genuinely help.';
    if (result === 'local') lead = 'Thanks for trying it out! (Demo mode — this survey isn’t connected to a backend yet, so answers stayed on this device.)';
    if (result === 'err') lead = 'Hmm — we couldn’t reach our server. Your answers are saved on this device; tap retry when you’re back online.';
    wrap.append(h('p', { class: 'lead' }, lead));
    const actions = h('div', { class: 'actions' });
    if (result === 'err') actions.append(h('button', { class: 'btn btn-accent', onclick: () => submit() }, 'Retry sending'));
    actions.append(h('button', {
      class: 'btn ' + (result === 'err' ? 'btn-ghost' : 'btn-primary'),
      onclick: async () => {
        const url = location.href.split('#')[0].split('?')[0];
        const data = { title: 'The Conversation Check-in', text: '4 minutes, anonymous — which conversations do you find hardest?', url };
        try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(url); toast('Link copied — thank you!'); } } catch (_) {}
      },
    }, 'Share with a friend ↗'));
    wrap.append(actions);
    wrap.append(h('p', { class: 'fine' }, 'Know someone who’d have a lot to say about this? Sharing the link is the biggest help.'));
    wrap.append(h('button', { class: 'linkish', onclick: restart }, 'Submit another response (e.g. on a shared device)'));
    return wrap;
  }

  // ───────── Navigation ─────────
  let lastResult = null;
  let resumeTo = null; // question to return to when someone comes back mid-survey
  function render(dir = 1) {
    const s = stepById(state.step);
    let node;
    if (state.step === 'intro') node = renderIntro();
    else if (state.step === 'done') node = renderDone(lastResult);
    else {
      node = document.createDocumentFragment();
      node.append(header(s));
      node.append(({ multi: renderMulti, rank: renderRank, single: renderSingle, scale: renderScale, text: renderText, concepts: renderConcepts })[s.kind](s));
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
    if (n.sec !== s.sec) toast(`Part ${n.sec + 1} of 5 · ${SECTIONS[n.sec]}`);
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
    nextBtn.disabled = true; nextBtn.textContent = 'Sending…';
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
    if (s.kind === 'single' && /^[a-z]$/i.test(e.key)) { s._choose && s._choose(e.key.toUpperCase().charCodeAt(0) - 65); }
    if (s.kind === 'scale' && /^[1-5]$/.test(e.key)) { s._choose && s._choose(Number(e.key) - 1); }
  });

  // ───────── Boot ─────────
  if (state.status === 'complete') { state.step = 'done'; lastResult = 'ok'; }
  else if (state.step === 'done') lastResult = 'err';
  else if (stepById(state.step) && A().q1_challenges) { resumeTo = state.step; state.step = 'intro'; }
  else state.step = 'intro';
  render(1);
})();
