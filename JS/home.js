// Home page: the recording demo, the parts of Offisen and the time calculator.
// Everything runs in the page; nothing the visitor enters is stored or sent.
(() => {
  'use strict';
  const root = document.querySelector('[data-demo]');
  if (!root) return;
  const $ = (selector) => root.querySelector(selector);
  const form = $('.demo-form'), records = $('[data-records]'), count = $('[data-count]');
  const list = $('[data-steps]'), status = $('[data-status]'), cursor = $('.demo-cursor'), repeat = $('#demo-repeat');
  const rec = $('[data-rec]'), play = $('[data-play]'), pause = $('[data-pause]'), stop = $('[data-stop]');
  const wait = $('[data-wait]'), sample = $('[data-sample]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const target = (name) => form.querySelector(`[data-target="${name}"]`);

  let state = 'idle'; // idle, recording, playing, paused
  let steps = [];
  let saved = 0;
  let wake = () => {};

  const say = (text) => { status.textContent = text; };
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function setState(next) {
    state = next;
    const running = state === 'playing' || state === 'paused';
    root.classList.toggle('is-recording', state === 'recording');
    root.classList.toggle('is-playing', running);
    rec.disabled = running || state === 'recording';
    play.disabled = state !== 'idle' || !steps.length;
    pause.disabled = !running;
    pause.textContent = state === 'paused' ? 'RESUME' : 'PAUSE';
    stop.disabled = state === 'idle';
    wait.disabled = state !== 'idle' || !steps.length;
    sample.disabled = repeat.disabled = state !== 'idle';
    form.inert = running;
    list.querySelectorAll('input, button').forEach((control) => { control.disabled = state !== 'idle'; });
  }

  function draw() {
    list.replaceChildren(...steps.map((step, index) => {
      const item = document.createElement('li');
      const label = document.createElement('span');
      item.append(label);
      if (step.type === 'text') {
        const input = document.createElement('input');
        label.textContent = 'Type';
        input.type = 'text';
        input.maxLength = 24;
        input.value = step.text;
        input.setAttribute('aria-label', `Text of step ${index + 1}`);
        input.addEventListener('input', () => { step.text = input.value; });
        item.append(input);
      } else {
        label.textContent = step.type === 'wait' ? 'Wait 1 second' : `Click ${step.target}`;
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Delete step ${index + 1}`);
      remove.addEventListener('click', () => {
        steps.splice(index, 1);
        draw();
        say(steps.length ? 'The step was deleted.' : 'The sequence has no steps. Select REC.');
        (list.querySelectorAll('button')[Math.min(index, steps.length - 1)] || rec).focus();
      });
      item.append(remove);
      return item;
    }));
    setState(state);
    list.scrollTop = state === 'recording' ? list.scrollHeight : 0;
  }

  function save() {
    const row = document.createElement('li');
    for (const input of form.querySelectorAll('input')) {
      const cell = document.createElement('span');
      cell.textContent = input.value || '–';
      row.append(cell);
      input.value = '';
    }
    records.prepend(row);
    if (records.children.length > 4) records.lastChild.remove();
    count.textContent = String(++saved);
  }

  // Recording
  form.addEventListener('focusin', (event) => {
    if (state !== 'recording' || event.target.tagName !== 'INPUT') return;
    steps.push({ type: 'click', target: event.target.dataset.target });
    draw();
  });
  form.addEventListener('input', (event) => {
    if (state !== 'recording') return;
    const name = event.target.dataset.target;
    const last = steps[steps.length - 1];
    if (last && last.type === 'text' && last.target === name) last.text = event.target.value;
    else steps.push({ type: 'text', target: name, text: event.target.value });
    draw();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (state === 'recording') {
      steps.push({ type: 'click', target: 'Save record' });
      draw();
      say('Recorded. Select STOP.');
    }
    save();
  });

  rec.addEventListener('click', () => {
    steps = [];
    form.reset();
    setState('recording');
    draw();
    say('Recording. Fill in the form and save the record.');
    stop.focus();
  });

  // Playback
  function pauseFor(ms) {
    return new Promise((resolve) => {
      let left = ms, started = performance.now(), timer;
      const tick = () => { timer = setTimeout(done, left); started = performance.now(); };
      const done = () => { clearTimeout(timer); wake = () => {}; resolve(); };
      wake = () => {
        clearTimeout(timer);
        if (state === 'idle') done();
        else if (state === 'paused') left -= performance.now() - started;
        else tick();
      };
      if (state === 'playing') tick();
    });
  }

  function moveTo(element) {
    const from = root.getBoundingClientRect(), to = element.getBoundingClientRect();
    cursor.style.transform = `translate(${to.left - from.left + Math.min(to.width / 2, 60)}px, ${to.top - from.top + to.height / 2}px)`;
  }

  function mark(element) {
    form.querySelectorAll('.is-target').forEach((old) => old.classList.remove('is-target'));
    if (element) element.classList.add('is-target');
  }

  async function run() {
    const rounds = Math.min(20, Math.max(1, Math.round(Number(repeat.value)) || 1));
    const before = saved;
    repeat.value = String(rounds);
    form.reset();
    setState('playing');
    const pace = rounds > 4 ? 0.5 : 1;
    for (let round = 1; round <= rounds && state !== 'idle'; round++) {
      say(`Playing ${round} of ${rounds}. Hold Esc to stop.`);
      for (let i = 0; i < steps.length && state !== 'idle'; i++) {
        const step = steps[i];
        list.querySelector('.is-current')?.classList.remove('is-current');
        const item = list.children[i];
        item.classList.add('is-current');
        list.scrollTop = item.offsetTop - list.offsetTop - 60;
        if (step.type === 'wait') {
          await pauseFor(1000);
          continue;
        }
        const element = target(step.target);
        mark(element);
        moveTo(element);
        await pauseFor(520 * pace);
        if (state === 'idle') break;
        if (step.type === 'text') {
          element.value = '';
          for (const letter of step.text) {
            await pauseFor(calm.matches ? 0 : 45 * pace);
            if (state === 'idle') break;
            element.value += letter;
          }
        } else if (element.type === 'submit') {
          save();
          await pauseFor(260 * pace);
        }
      }
    }
    const finished = state !== 'idle';
    mark(null);
    list.querySelector('.is-current')?.classList.remove('is-current');
    setState('idle');
    const added = saved - before;
    say(finished ? `Done. Offisen added ${plural(added, 'record')}.` : `Stopped. Records added: ${added}.`);
    play.focus({ preventScroll: true });
  }

  function halt() {
    if (state === 'recording') {
      setState('idle');
      say(steps.length ? 'Saved. Change a step if you like, then select PLAY.' : 'Nothing was recorded. Select REC and fill in the form.');
      (steps.length ? play : rec).focus({ preventScroll: true });
    } else if (state !== 'idle') {
      setState('idle');
      wake();
    }
  }
  function togglePause() {
    if (state !== 'playing' && state !== 'paused') return;
    setState(state === 'playing' ? 'paused' : 'playing');
    say(state === 'paused' ? 'Paused.' : 'Playing. Hold Esc to stop.');
    wake();
  }

  play.addEventListener('click', run);
  stop.addEventListener('click', halt);
  pause.addEventListener('click', togglePause);
  wait.addEventListener('click', () => {
    const at = steps.map((step) => step.target).lastIndexOf('Save record');
    steps.splice(at < 0 ? steps.length : at, 0, { type: 'wait' });
    draw();
    say('A wait was added before the record is saved.');
  });
  sample.addEventListener('click', () => {
    steps = [
      { type: 'click', target: 'Customer' }, { type: 'text', target: 'Customer', text: 'Green Garden Ltd' },
      { type: 'click', target: 'Order' }, { type: 'text', target: 'Order', text: 'Monthly service' },
      { type: 'click', target: 'Save record' },
    ];
    draw();
    run();
  });

  // The same shortcuts as in Offisen, only while the demo plays.
  let holding = 0;
  document.addEventListener('keydown', (event) => {
    if (state !== 'playing' && state !== 'paused') return;
    if (event.key === 'Escape' && !holding) holding = setTimeout(halt, 1000);
    if (event.code === 'Space' && event.ctrlKey && event.shiftKey) {
      event.preventDefault();
      togglePause();
    }
  });
  document.addEventListener('keyup', (event) => {
    if (event.key !== 'Escape') return;
    clearTimeout(holding);
    holding = 0;
  });
  setState('idle');
})();

(() => {
  'use strict';
  const tabs = [...document.querySelectorAll('[data-tabs] [role="tab"]')];
  if (!tabs.length) return;
  function select(tab, focus) {
    for (const other of tabs) {
      const on = other === tab;
      other.setAttribute('aria-selected', String(on));
      other.tabIndex = on ? 0 : -1;
      document.getElementById(other.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus();
  }
  tabs.forEach((tab, index) => {
    document.getElementById(tab.getAttribute('aria-controls')).setAttribute('role', 'tabpanel');
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (event) => {
      const to = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      select(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
  select(tabs[0]);

  const reminder = document.querySelector('[data-reminder]');
  document.querySelector('[data-presets]').addEventListener('click', (event) => {
    const minutes = Number(event.target.dataset.minutes);
    if (!minutes) return;
    const at = new Date(Date.now() + minutes * 60000);
    reminder.classList.add('is-new');
    const day = at.toDateString() === new Date().toDateString() ? 'Today' : 'Tomorrow';
    reminder.querySelector('small').textContent = `${day}, ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`;
  });

  const vault = document.querySelector('[data-vault]');
  vault.querySelector('[data-vault-toggle]').addEventListener('click', (event) => {
    const locked = vault.querySelector('[data-vault-items]').classList.toggle('is-locked');
    vault.querySelector('[data-vault-state]').textContent = locked ? 'The vault is locked' : 'The vault is unlocked';
    event.target.textContent = locked ? 'Unlock' : 'Lock vault';
  });

  const shot = document.querySelector('[data-shot]');
  const modes = document.querySelector('[data-shot-modes]');
  modes.addEventListener('click', (event) => {
    if (!event.target.dataset.mode) return;
    shot.dataset.shot = event.target.dataset.mode;
    for (const button of modes.children) button.setAttribute('aria-pressed', String(button === event.target));
  });

  const sync = document.querySelector('[data-sync]');
  let timer = 0;
  document.getElementById('mock-sync').addEventListener('input', (event) => {
    clearTimeout(timer);
    timer = setTimeout(() => { sync.textContent = event.target.value; }, 350);
  });
})();

(() => {
  'use strict';
  const box = document.querySelector('[data-calculator]');
  if (!box) return;
  const WEEKS = 46;
  const value = (id) => Number(document.getElementById(`calc-${id}`).value);
  const out = (id, text) => { box.querySelector(`[data-out="${id}"]`).textContent = text; };
  const result = document.querySelector('[data-result]'), note = document.querySelector('[data-result-note]');
  const unit = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
  function update() {
    const hand = value('hand'), play = value('play'), times = value('times');
    out('hand', unit(hand, 'minute'));
    out('play', unit(play, 'minute'));
    out('times', `${unit(times, 'time')} a week`);
    const hours = Math.max(0, hand - play) * times * WEEKS / 60;
    result.textContent = hours > 0 && hours < 1 ? 'under 1 hour' : unit(Math.round(hours), 'hour');
    note.textContent = hours > 0 ? 'a year' : 'but you do not have to do it by hand';
  }
  box.addEventListener('input', update);
  update();
})();
