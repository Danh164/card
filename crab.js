'use strict';

const crabTable = (() => {
  // A transfer is one undoable action, even when both spots already have chips.
  function move(picks, bet, from, to) {
    const valid = i => Number.isInteger(i) && i >= 0 && i < bet.length;
    if (!valid(from) || !valid(to) || from === to || !bet[from]) return false;
    picks.push({ from, i: to, n: 1 });
    return true;
  }

  // Leave taps and keyboard activation to native buttons. A drag ending outside
  // the grid must not also activate the button that captured the pointer.
  function drag(node, preview, release) {
    let start, dragged;
    node.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      start = event;
      dragged = false;
      node.setPointerCapture(event.pointerId);
    };
    node.onpointermove = event => {
      if (event.pointerId !== start?.pointerId) return;
      const dx = event.clientX - start.clientX, dy = event.clientY - start.clientY;
      if (Math.hypot(dx, dy) >= 7) dragged = true;
      if (dragged) preview(event, dx, dy);
    };
    node.onpointerup = event => {
      if (event.pointerId !== start?.pointerId) return;
      const dx = event.clientX - start.clientX, dy = event.clientY - start.clientY;
      start = null;
      if (Math.hypot(dx, dy) >= 7) dragged = true;
      if (dragged) release(event, dx, dy);
    };
    node.onlostpointercapture = node.onpointercancel = event => {
      if (event.pointerId !== start?.pointerId) return;
      start = null;
      if (dragged) release(null);
    };
    node.addEventListener('click', event => {
      if (dragged && event.detail) event.stopImmediatePropagation();
    }, true);
  }

  function bowl(tray, ready, open) {
    tray.querySelector('.crab-bowl')?.remove();
    const lid = document.createElement('button');
    lid.className = 'crab-bowl';
    lid.disabled = !ready;
    const action = online ? 'Chốt cược' : 'Mở bát';
    lid.innerHTML = `<svg viewBox="0 0 560 224" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <radialGradient id="crab-lacquer" cx=".42" cy=".1" r=".9">
          <stop stop-color="#ff955e"/><stop offset=".34" stop-color="#db3c24"/>
          <stop offset=".77" stop-color="#9c1521"/><stop offset="1" stop-color="#500c1a"/>
        </radialGradient>
        <linearGradient id="crab-brass">
          <stop stop-color="#a7571e"/><stop offset=".3" stop-color="#fff4ad"/>
          <stop offset=".65" stop-color="#e1993d"/><stop offset=".9" stop-color="#ffed97"/>
          <stop offset="1" stop-color="#a7571e"/>
        </linearGradient>
      </defs>
      <path d="M9 106C25 48 140 11 280 11S535 48 551 106C582 233 -22 233 9 106Z"
        fill="url(#crab-lacquer)" stroke="url(#crab-brass)" stroke-width="6"/>
      <path d="M14 90C-1 207 561 207 546 90M9 105C-6 219 566 219 551 105"
        fill="none" stroke="url(#crab-brass)" stroke-width="3"/>
      <ellipse cx="280" cy="36" rx="96" ry="24" fill="#8e171a" stroke="url(#crab-brass)" stroke-width="4"/>
      <ellipse cx="280" cy="28" rx="74" ry="22" fill="url(#crab-brass)"/>
      <ellipse cx="280" cy="28" rx="60" ry="14" fill="#a92b1f" stroke="#fff0a0" stroke-width="2"/>
      <path d="M61 103h36l15-14 15 14-15 14-15-14h58m250 0h58l-15-14-15 14 15 14 15-14h36"
        fill="none" stroke="url(#crab-brass)" stroke-width="4"/>
    </svg><span>${ready ? action : 'Bầu cua'}${ready ? '<small>Chạm hoặc vuốt lên</small>' : ''}</span>`;
    tray.append(lid);
    if (!ready) return;
    lid.onclick = open;
    drag(lid, (_, dx, dy) => {
      if (profile.motion) lid.style.translate = `0 ${Math.max(-36, Math.min(0, dy * .45))}px`;
    }, (event, dx, dy) => {
      lid.style.translate = '';
      if (event && dy <= -24 && -dy >= Math.abs(dx) && lid.isConnected) open();
    });
  }

  function board(main, bet, editable, transfer, open) {
    const tray = main.querySelector('.dice-tray');
    const label = main.querySelector('.roll-label');
    const placed = bet.some(Boolean);
    bowl(tray, editable && placed, open);
    if (!editable) return;
    const grid = main.querySelector('.bet-grid');
    const tiles = [...grid.querySelectorAll('.bet-tile')];
    const hint = placed ? 'Chạm hoặc kéo phỉnh để chuyển ô' : 'Chạm vào hình để đặt phỉnh';
    let source = null;
    label.textContent = hint;
    function select(i) {
      source = i;
      label.textContent = i === null ? hint : `Chọn ô nhận 1 phỉnh từ ${Cards.symbols[i]}`;
      for (const chip of grid.querySelectorAll('.crab-chip')) {
        chip.setAttribute('aria-pressed', String(+chip.dataset.i === i));
      }
    }
    grid.onkeydown = event => {
      if (event.key === 'Escape' && source !== null) {
        event.stopPropagation();
        select(null);
      }
    };
    function destination(event) {
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-i]');
      if (target && grid.contains(target)) return tiles[+target.dataset.i];
    }
    tiles.forEach((tile, i) => {
      function receive(event) {
        if (source === null) return;
        event.stopPropagation();
        if (source === i) return select(null);
        transfer(source, i);
        if (!event.detail) grid.querySelector(`.bet-tile[data-i="${i}"]`)?.focus();
      }
      tile.onclick = receive;
      if (!bet[i]) return;

      // Separate buttons let users add to a spot or move a single chip, with
      // the same two actions available on touchscreens and keyboards.
      const spot = document.createElement('div');
      spot.className = 'crab-spot';
      const amount = tile.querySelector('.bet-chip');
      const chip = document.createElement('button');
      chip.className = 'bet-chip crab-chip';
      chip.dataset.i = i;
      chip.textContent = amount.textContent;
      chip.setAttribute('aria-pressed', 'false');
      chip.title = `Chuyển 1 phỉnh từ ${Cards.symbols[i]} (${bet[i]} phỉnh)`;
      chip.setAttribute('aria-label', chip.title);
      amount.remove();
      tile.before(spot);
      spot.append(tile, chip);
      chip.onclick = event => source === null ? select(i) : receive(event);

      let ghost, hover;
      function preview(event) {
        if (!ghost) {
          select(null);
          ghost = document.createElement('span');
          ghost.className = 'crab-float';
          ghost.textContent = '1';
          ghost.setAttribute('aria-hidden', 'true');
          spot.append(ghost);
        }
        ghost.style.left = event.clientX + 'px';
        ghost.style.top = event.clientY + 'px';
        hover?.classList.remove('crab-target');
        hover = destination(event);
        if (hover !== tile) hover?.classList.add('crab-target');
      }
      function drop(event) {
        ghost?.remove();
        ghost = null;
        hover?.classList.remove('crab-target');
        const to = event && tile.isConnected && destination(event);
        if (to && to !== tile) transfer(i, +to.dataset.i);
      }
      drag(chip, preview, drop);
      drag(tile, preview, drop);
    });
  }

  function connect(arena, die, tile) {
    const box = arena.getBoundingClientRect();
    const start = die.getBoundingClientRect(), end = tile.getBoundingClientRect();
    const x = start.left + start.width / 2, y = start.top + start.height / 2;
    const dx = end.left + end.width / 2 - x, dy = end.top + end.height / 2 - y;
    const line = document.createElement('i');
    line.className = 'crab-trail';
    line.setAttribute('aria-hidden', 'true');
    line.style.cssText = `left:${x-box.left}px;top:${y-box.top}px;width:${Math.hypot(dx,dy)}px;
      transform:rotate(${Math.atan2(dy,dx)}rad)`;
    arena.append(line);
    return line;
  }

  function reveal(main, dice, rolling, finish, duration) {
    const arena = main.querySelector('.felt');
    const lid = arena.querySelector('.crab-bowl');
    const tiles = arena.querySelectorAll('.bet-tile');
    const diceNodes = arena.querySelectorAll('.die');
    const counts = Array(tiles.length).fill(0);
    const steps = dice.map((face, i) => ({
      die: diceNodes[i], tile: tiles[face - 1], n: ++counts[face - 1],
    }));
    function complete() {
      lid.remove();
      steps.forEach(({tile, trail}) => {
        trail?.remove();
        const n = counts[+tile.dataset.i];
        tile.querySelector('.multiplier').textContent = '×' + n;
      });
      finish();
    }
    if (!rolling) return complete();
    sound('roll');
    arena.style.setProperty('--crab-duration', duration + 'ms');
    const start = performance.now();
    function frame(now) {
      if (!arena.isConnected) return;
      const t = (now - start) / duration;
      if (t >= 1 || !profile.motion || document.hidden) return complete();
      steps.forEach((step, i) => {
        const elapsed = t - (.4 + i * .19);
        if (elapsed < 0 || step.arrived) return;
        if (elapsed < .15) {
          step.trail ??= connect(arena, step.die, step.tile);
          return;
        }
        step.arrived = true;
        step.trail?.remove();
        step.tile.classList.add('crab-counted');
        const counter = step.tile.querySelector('.multiplier');
        counter.textContent = '×' + step.n;
        counter.animate?.([{scale: '1.4'}, {scale: '1'}], {duration: duration * .13});
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  return { move, board, reveal };
})();
