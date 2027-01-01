'use strict';

// Mậu binh drafts belong to one local hand. Only the selected 3/5/5 goes to the table.
const BinhEditor = ((rules, cards) => {
  const copy = rows => rows.map(row => row.slice());
  const swapped = (rows, a, b) => rows.map(row => row.map(c => c === a ? b : c === b ? a : c));

  function create(initial) {
    const hand = new Set(initial.flat());
    const matches = list => list.length === 13 && new Set(list).size === 13 && list.every(c => hand.has(c));
    const drafts = [{ rows: copy(initial), history: [] }, null];
    let active = 0;
    return {
      matches,
      get index() { return active; },
      get groups() { return copy(drafts[active].rows); },
      get canUndo() { return drafts[active].history.length > 0; },
      activate(index) {
        if (index !== 0 && index !== 1) return;
        // The first visit to B branches from A. Subsequent visits resume B as edited.
        if (!drafts[index]) drafts[index] = { rows: this.groups, history: [] };
        active = index;
      },
      edit(rows) {
        const draft = drafts[active];
        if (rows.map(row => row.length).join() !== '3,5,5' || !matches(rows.flat())) return;
        if (rows.flat().join() === draft.rows.flat().join()) return;
        draft.history.push(draft.rows);
        if (draft.history.length > 30) draft.history.shift();
        draft.rows = copy(rows);
      },
      undo() {
        const draft = drafts[active];
        if (this.canUndo) draft.rows = draft.history.pop();
      }
    };
  }

  function describe(groups) {
    const weak = groups.map((row, i) => i > 0 && rules.weakerChi(row, groups[i - 1]));
    const labels = groups.map((row, i) => (weak[i] ? '! ' : '') + cards.pokerLabel(row));
    const warning = weak[1] && weak[2] ? 'Chi giữa và chi cuối đều yếu hơn chi trước'
      : weak[1] ? 'Chi giữa yếu hơn chi đầu' : weak[2] ? 'Chi cuối yếu hơn chi giữa' : '';
    return { weak, labels, warning };
  }

  function tabs(drafts, warning) {
    const choices = ['A', 'B'].map((name, i) =>
      '<button data-do="classic-draft" data-i="' + i + '" aria-pressed="' + (drafts.index === i) +
      '" aria-label="Bản ' + name + '"><span>Bản </span>' + name + '</button>').join('');
    return '<div class="binh-tabs" role="group" aria-label="Cách xếp bài">' + choices +
      '</div><b class="binh-status' + (warning ? ' foul' : '') + '">' +
      (warning ? 'Binh lủng' : '✓ Hợp lệ') + '</b>';
  }

  const selector = 'button[data-do="classic-select"]';
  function focused(main) {
    const el = main.querySelector?.('button[data-do]:focus-visible');
    if (el) return '[data-do="' + el.dataset.do + '"]' +
      (el.dataset.i === undefined ? '' : '[data-i="' + el.dataset.i + '"]');
  }

  function mount(main, groups, selected, click, focus) {
    const editor = main.querySelector?.('.binh-editor');
    if (!editor) return;
    const rows = Array.from(editor.querySelectorAll('.arrange-row'));
    const status = editor.querySelector('.binh-status');
    const message = main.querySelector('.classic-panel .message');
    const prompt = message.textContent;
    let drag, target;

    // Preview never changes card data, the selected draft, or its undo history.
    function preview(source, destination) {
      if (!destination || !editor.contains(destination) || +destination.dataset.i === source) destination = null;
      if (destination === target) return;
      target?.classList.remove('binh-target');
      target = destination;
      target?.classList.add('binh-target');
      const next = target ? swapped(groups, source, +target.dataset.i) : groups;
      const { weak, labels, warning } = describe(next);
      rows.forEach((row, i) => {
        row.classList.toggle('weak', weak[i]);
        row.classList.toggle('binh-preview', !!target && groups[i].join() !== next[i].join());
        row.querySelector('.arrange-label b').textContent = labels[i];
      });
      status.classList.toggle('foul', !!warning);
      status.textContent = warning ? 'Binh lủng' : '✓ Hợp lệ';
      message.textContent = !target ? prompt : warning ? 'Sẽ lủng · ' + warning : 'Sau khi đổi · Hợp lệ';
    }
    function hover(e) {
      if (!drag && selected !== undefined) preview(selected, e.target.closest(selector));
    }
    editor.addEventListener('focusin', hover);
    editor.addEventListener('pointerover', hover);
    editor.addEventListener('pointerleave', () => { if (!drag) preview(); });
    editor.addEventListener('focusout', () => { if (!drag) preview(); });

    editor.addEventListener('pointerdown', e => {
      const card = e.target.closest(selector);
      if (!card || drag || !e.isPrimary || e.button !== 0) return;
      card.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, card, x: e.clientX, y: e.clientY, moving: false };
    });
    function move(e) {
      const x = e.clientX - drag.x, y = e.clientY - drag.y;
      if (!drag.moving) {
        if (Math.hypot(x, y) < 7) return;
        drag.moving = true;
        preview();
        drag.card.classList.add('binh-moving');
      }
      drag.card.style.translate = x + 'px ' + y + 'px';
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      preview(+drag.card.dataset.i, hit?.closest(selector));
    }
    editor.addEventListener('pointermove', e => { if (e.pointerId === drag?.id) move(e); });
    function finish(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const { card, moving } = drag;
      const drop = e.type === 'pointerup' && moving;
      if (drop) move(e);
      drag = null;
      if (!moving) return; // Browser dispatches the normal tap or click.
      const destination = target;
      preview();
      card.classList.remove('binh-moving');
      card.style.translate = '';
      // A captured drag can generate a click even when released outside the cards.
      const suppress = event => event.stopPropagation();
      card.addEventListener('click', suppress, { once: true });
      setTimeout(() => card.removeEventListener('click', suppress), 0);
      if (drop && destination && editor.isConnected) click('drop', [+card.dataset.i, +destination.dataset.i]);
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) editor.addEventListener(event, finish);

    function shortcut(e) {
      if (e.key === 'Escape' && (selected !== undefined || drag)) {
        e.preventDefault();
        e.stopPropagation();
        click('clear');
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        click('undo');
      }
    }
    editor.addEventListener('keydown', shortcut);
    main.querySelector('.classic-panel').addEventListener('keydown', shortcut);
    if (focus) main.querySelector(focus)?.focus({ preventScroll: true });
  }

  return { create, swapped, describe, tabs, focused, mount };
})(typeof module === 'undefined' ? ClassicRules : require('./classic-games'),
   typeof module === 'undefined' ? Cards : require('./games'));
if (typeof module !== 'undefined') module.exports = BinhEditor;
