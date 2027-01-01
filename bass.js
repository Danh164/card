'use strict';

const bassMachine = (() => {
  const { keys, ring, spots } = Cards.bass;
  const guess = () => game.guess || game.guesses?.[0];
  const unit = () => (online ? ' điểm' : ' xu');
  // Original two-ink motifs. The same plate is scaled to the board, counters and keys.
  function plates() {
    const melon = (x) => `<g transform="translate(${x} 0)">
      <path fill="#175c41" d="M23 10C-1 7-3 63 23 60Z"/>
      <path d="M23 18L6 25M23 33L4 37M23 46L9 50" stroke="#92b959" fill="none"/>
      <ellipse cx="24" cy="35" rx="12" ry="25" fill="ivory"/>
      <ellipse cx="24" cy="35" rx="8" ry="20" fill="#ec2535" stroke-width="1.6"/>
      <path d="M23 25v3m4 5v3m-5 5v3" fill="none"/></g>`;
    const star = (x) =>
      `<path transform="translate(${x} 4)" fill="#ffdb30" d="M21 1L26 21H42L29 32L34 51L21 40L7 51L12 32L0 21H16Z"/>`;
    const seven = (x) =>
      `<path transform="translate(${x} 0)" fill="#ed1d2f" d="M2 10H34V18Q18 40 24 58H7Q4 40 25 20H11L8 28H2Z"/>`;
    const motifs = [
      '<g transform="rotate(-23 40 32)"><path fill="#00784d" d="M7 34C7 1 54 4 70 27V36C54 61 7 60 7 34Z"/><path fill="#fff7bb" d="M60 22L66 27L76 25V36L66 35L62 41L61 34L54 30L62 29Z"/><path fill="white" stroke="none" d="M15 27Q20 12 41 16Z"/></g>',
      '<path fill="#f0222c" d="M40 16C12 3 4 30 19 53Q30 67 40 58Q56 66 63 51C77 18 60 7 40 16Z"/><path d="M39 23Q40 13 31 4L36 2L42 12" fill="#6a291b"/><path d="M40 17Q46 -2 65 5Q56 16 40 17Z" fill="#1f8a41"/><path d="M21 36Q16 20 32 20Z" fill="white" stroke="none"/>',
      '<circle fill="#fa4820" cx="40" cy="32" r="28"/><circle fill="#fff4ba" cx="56" cy="27" r="3"/><path d="M20 42Q31 52 43 52Q27 59 20 42Z" fill="#a7241a"/><path d="M18 29Q19 10 49 10Q30 14 18 29Z" fill="white" stroke="none"/>',
      melon(1) + melon(40),
      '<path fill="#ffd022" d="M36 13V4H44V13M11 47C27 30 13 11 40 10S54 30 69 47V52H11Z"/><ellipse cx="40" cy="51" rx="29" ry="6" fill="#411f22"/><path fill="#ffdb33" d="M33 52H47Q41 68 33 52Z"/><path d="M16 40Q40 33 64 40" fill="none"/><path d="M25 35Q25 16 36 15Q29 25 31 35Z" fill="white" stroke="none"/>',
      star(1) + star(37),
      seven(3) + seven(42),
      [2, 23, 44]
        .map(
          (y) =>
            `<rect x="7" y="${y}" width="66" height="18" rx="1"/><text x="40" y="${y + 15}" text-anchor="middle" fill="white" stroke="none" font-size="17" font-family="Arial,sans-serif" font-weight="1000" letter-spacing="3">BAR</text>`
        )
        .join(''),
    ];
    return `<svg class="print-plates" aria-hidden="true"><defs>${motifs.map((m, i) => `<symbol id="print-${i}" viewBox="0 0 80 64" fill="#19111a" stroke="#1a1020" stroke-linejoin="round" stroke-width="3.1">${m}</symbol>`).join('')}</defs></svg>`;
  }
  function mark(id, small = false) {
    if (!small)
      return `<svg class="bass-icon" viewBox="0 0 80 64" aria-hidden="true"><use href="#print-${id}"/></svg>`;
    return `<svg class="bass-icon" viewBox="0 0 80 64" aria-hidden="true">${[
      [24, 1],
      [5, 31],
      [43, 31],
    ]
      .map(
        ([x, y]) => `<g transform="translate(${x} ${y})">
    <path d="M0 6L7 0H35V24L28 30H0Z" fill="#fff9e6" stroke="#19131c" stroke-width="1.8"/>
    <path d="M0 6H28L35 0M28 6V30" stroke="#19131c" fill="none"/>
    <circle cx="16" cy="3" r="1.6"/><circle cx="31.5" cy="10" r="1.5"/><circle cx="31.5" cy="19" r="1.5"/>
    <use href="#print-${id}" x="1" y="6" width="26" height="23"/></g>`
      )
      .join('')}</svg>`;
  }
  const segments = [
    'abcdef',
    'bc',
    'abdeg',
    'abcdg',
    'bcfg',
    'acdfg',
    'acdefg',
    'abc',
    'abcdefg',
    'abcdfg',
  ];
  function digits(n, pad = 2) {
    const value = String(n).padStart(pad, ' ');
    return `<span class="segments" aria-label="${n}">${[...value]
      .map((c) => {
        const live = c === '-' ? 'g' : segments[c] || '';
        return `<i aria-hidden="true">${[...'abcdefg'].map((s) => `<em class="s-${s} ${live.includes(s) ? 'on' : ''}"></em>`).join('')}</i>`;
      })
      .join('')}</span>`;
  }
  function lamp(tile, i) {
    const side = Math.floor(i / 6),
      o = i % 6;
    const row = [1, o + 1, 7, 7 - o][side],
      col = [o + 1, 7, 7 - o, 1][side];
    const label = tile.bonus || spots[tile.id].name + ' ×' + tile.pay;
    return `<button class="lamp edge-${side}" style="grid-area:${row}/${col};--seq:${i}" data-do="${tile.bonus ? 'dice-table' : 'dice-pick'}" ${tile.bonus ? '' : 'data-i="' + tile.id + '"'} tabindex="-1" aria-label="${label}" title="${label}">
    ${tile.bonus ? `<b class="fortune">${tile.sign}</b>` : mark(tile.id, tile.small)}<i class="bulb"></i></button>`;
  }
  function buttonKey(id) {
    return `<button class="plunger fruit-key bet-tile" data-do="dice-pick" data-i="${id}" title="${spots[id].name} • ×${spots[id].big}"><span class="key-label">${mark(id)}</span><i class="push-cap"></i></button>`;
  }
  function machine() {
    return `<section class="bass-unit" aria-label="Máy xèng trái cây">
      ${plates()}
      <div class="bass-glass">
        <i class="screws"></i>
        <div class="bass-meters">
        <div class="red-bezel"><b>BONUS-WIN</b><div class="readout win"></div></div>
        <div class="red-bezel"><b>CREDIT</b><div class="readout credit"></div></div>
        </div>
        <div class="machine">
          ${ring.map(lamp).join('')}
          <div class="marquee"><strong>BASS</strong><i class="lamp-glow"></i>
          <div class="guess-led"></div><div class="roll-label"></div></div>
        </div>
        <div class="bass-counters">${keys.map((id) => `<button class="counter" data-do="dice-pick" tabindex="-1" data-i="${id}" aria-label="${spots[id].name}"><b>×${spots[id].big}</b>${mark(id)}<span class="readout"></span></button>`).join('')}</div>
      </div>
      <div class="bass-deck">
        <div class="bass-functions"></div>
        <div class="bet-grid">${keys.map(buttonKey).join('')}</div>
      </div>
    </section>`;
  }
  function control(label, desc, action, disabled = false, side = '') {
    return `<button class="plunger function-key" data-do="${action}" data-side="${side}" title="${desc}" aria-label="${desc}" ${disabled ? 'disabled' : ''}><span class="key-label">${label}</span><i class="push-cap"></i></button>`;
  }

  function paytable(anchor) {
    const rows = keys
      .map(
        (id) =>
          `<div class="prize-row">${mark(id)}<b>${spots[id].name}</b><span>×${spots[id].big}</span><span>×${spots[id].small}</span></div>`
      )
      .join('');
    const weights = keys
      .map((id) => {
        const tiles = ring.filter((t) => t.id === id);
        return `<div class="prize-row">${mark(id)}<b>${spots[id].name}</b><span>${tiles.find((t) => !t.small).weight}</span><span>${tiles.find((t) => t.small).weight}</span></div>`;
      })
      .join('');
    const total = ring.reduce((sum, t) => sum + t.weight, 0);
    popup(
      'Bảng thưởng Bass',
      `<div class="prize-row"><b></b><b>Cửa</b><b>Ô lớn</b><b>Ô nhỏ</b></div>${rows}
      <p class="note">Hệ số đã gồm vốn. Ô nhỏ có ba viên xúc xắc. Dấu ? và ! tặng thêm 1–3 đèn. Bấm từng hình để đặt, START để quay.</p>
      <p class="note">Nếu có lãi, chọn PAY để giữ hoặc đoán một lần. SMALL là 1–6, BIG là 8–13. Đúng gấp đôi lãi, sai hoặc ra 7 mất lãi. Chơi tiếp sẽ giữ lãi.</p>
      <details class="bass-odds"><summary>Máy chọn ô dừng thế nào?</summary>
        <p class="note">Xác suất dừng ở từng ô bằng trọng số của ô chia cho ${money(total)}. Mỗi ô ? và ! có trọng số ${ring.find((t) => t.bonus).weight}. Cửa bạn đặt không ảnh hưởng đến kết quả.</p>
        <div class="prize-row"><b></b><b>Mỗi ô</b><b>Ô lớn</b><b>Ô nhỏ</b></div>${weights}
        <p class="note">Số đèn tặng từ 1 đến 3 có cơ hội như nhau. Mỗi lần chọn lại theo trọng số, bỏ qua ô ? và ! cùng các đèn đã trúng.</p>
      </details>`,
      '',
      anchor
    );
  }
  function guessLine() {
    const g = guess();
    if (!g?.number) return '';
    const rates = Cards.bass.rates(game.dice);
    const profit = game.bets[0].reduce((sum, n, i) => sum + n * rates[i] * game.stake, 0);
    return `<div class="bet-line">${g.side === 'big' ? 'Lớn' : 'Nhỏ'} · Ra ${g.number}<strong>${signed(game.delta - profit)}</strong></div>`;
  }
  function decide(side, refresh) {
    if (game.turn !== -1 || guess() || game.delta <= 0) return;
    if (online) return roomAction('bass-choice', { side });
    const initial = game.delta;
    if (!game.decide(0, side)) return;
    profile.coins += game.delta - initial;
    if (!game.delta) profile.wins.bass--;
    Object.assign(profile.history[0], { guess: guess(), delta: game.delta });
    save();
    renderHeader();
    refresh(true);
  }
  function refreshMeters(bet, spent, done, rolling) {
    const delta = done ? game.delta : 0;
    const credit = online ? memberAt(0).score : profile.coins;
    const paid = done && !rolling;
    const balance = paid ? credit : credit - delta - spent;
    main.querySelector('.readout.win').innerHTML = digits(paid ? Math.max(0, spent + delta) : 0, 6);
    main.querySelector('.readout.credit').innerHTML = digits(balance, 6);
    const rates = paid ? Cards.bass.rates(game.dice) : [];
    for (const el of main.querySelectorAll('.counter,.fruit-key,.lamp[data-i]')) {
      const i = +el.dataset.i;
      el.disabled = done || !!game.bets[0];
      el.classList.toggle('backed', !!bet[i]);
      if (el.matches('.lamp')) continue;
      el.setAttribute('aria-label', spots[i].name + ' · ' + bet[i] + ' phỉnh');
      el.classList.toggle('awarded', rates[i] > 0);
      if (el.matches('.counter')) el.querySelector('.readout').innerHTML = digits(bet[i]);
    }
  }
  function update(bet, last, limit, justGuessed = false) {
    const rolling = main.classList.contains('rolling');
    const done = game.turn === -1;
    const locked = !!game.bets[0];
    const ready = !!online && memberAt(0).ready;
    const count = bet.reduce((a, b) => a + b, 0);
    const spent = count * game.stake;
    const g = guess();
    const eligible = done && !ready && game.delta > 0 && !g && !rolling;
    const wait = rolling || ready || (!done && locked);
    refreshMeters(bet, spent, done, rolling);
    const command = done ? (last ? 'dice-repeat' : online ? 'ready' : 'again') : 'dice-roll';
    main.querySelector('.bass-functions').innerHTML = [
      eligible
        ? control('PAY', 'Giữ lãi', 'dice-choice', false, 'pay')
        : control('XÓA', 'Xóa hết', 'dice-clear', wait || done || !count),
      control('WIN', 'Bảng thưởng', 'dice-table', rolling),
      done
        ? control('MỚI', 'Đặt mới', online ? 'ready' : 'again', wait)
        : control('−1', 'Hoàn tác', 'dice-undo', wait || !count),
      control('SMALL', 'Đoán nhỏ 1–6', 'dice-choice', !eligible, 'small'),
      control('BIG', 'Đoán lớn 8–13', 'dice-choice', !eligible, 'big'),
      control(
        'START',
        done ? 'Chơi lại' : online ? 'Chốt cược' : 'Quay ngay',
        command,
        wait || (!done && !count),
        'start'
      ),
    ].join('');
    const label = main.querySelector('.roll-label');
    const status = main.querySelector('.bass-status');
    const actions = main.querySelector('.bass-links');
    const number = main.querySelector('.guess-led');
    actions.innerHTML = '';
    if (rolling) {
      status.textContent = 'Đang quay · ' + money(spent) + unit();
      return;
    }
    if (!done) {
      label.textContent = locked
        ? 'ĐÃ CHỐT'
        : count
          ? 'ĐẶT ' + money(spent)
          : '1 PHỈNH = ' + money(game.stake);
      status.textContent = locked
        ? 'Đã chốt · Chờ ' + game.locked.filter((x) => !x).length + ' người'
        : count
          ? money(count) + ' phỉnh · START để ' + (online ? 'chốt' : 'quay')
          : 'Bấm phím trái cây để đặt';
      if (last && !locked)
        actions.innerHTML = `<button data-do="dice-repeat">Cược lại ${money(diceTable.total(last))}</button>`;
      if(count&&!locked)actions.innerHTML+='<button data-do="dice-preview">Xem phiếu</button>';
      return;
    }
    const hits = game.dice.map((i) => ring[i]).filter((t) => !t.bonus);
    label.textContent =
      hits.length === 1 ? spots[hits[0].id].name + ' ×' + hits[0].pay : 'Thưởng ' + hits.length + ' đèn';
    if (g?.number) {
      number.innerHTML = digits(g.number);
      label.textContent =
        (g.side === 'small' ? 'Nhỏ' : 'Lớn') + ' · ' + (game.delta ? 'Đúng ×2' : 'Mất lãi');
    }
    if (justGuessed) sound(g.number ? (game.delta > 0 ? 'bass-win' : 'bass-loss') : 'bass-pay');
    const result = !locked ? 'Không đặt' : game.delta > 0 ? 'Lãi' : game.delta < 0 ? 'Lỗ' : 'Hòa vốn';
    status.innerHTML = `<strong class="${game.delta < 0 ? 'minus' : 'plus'}">${result} ${locked ? signed(game.delta) + unit() : ''}</strong>`;
    if (eligible) status.innerHTML += '<span>PAY giữ lãi · Nhỏ 1–6 / Lớn 8–13</span>';
    if (locked) actions.innerHTML = '<button data-do="dice-slip">Phiếu cược</button>';
    if (online) actions.innerHTML += '<button data-do="scores">Điểm phòng</button>';
    if (ready)
      actions.innerHTML +=
        'Đợi ' + online.members.filter((m) => m.ready).length + '/' + online.members.length;
    else if (last)
      actions.innerHTML += `<button class="replay" data-do="dice-repeat">Chơi lại ${money(spent)}</button>`;
  }

  function mount(players, rolling, refresh, onWin) {
    const done = game.turn === -1;
    main.classList.add('dice-table');
    main.classList.toggle('rolling', rolling);
    main.innerHTML = `${online ? `<div class="dice-players">${players}${done ? '' : '<time class="clock"></time>'}</div>` : ''}
      ${machine()}<div class="bass-footer"><div class="bass-status" aria-live="polite"></div><div class="bass-links"></div></div>`;
    if (online) startClock();
    if (!done) return refresh();
    const lights = [...main.querySelectorAll('.lamp')];
    const result = game.dice;
    const label = main.querySelector('.roll-label');
    const wallet = header.querySelector('.balance b');
    let stopped = false, revealed = false;
    function stopCircuit() {
      if (stopped) return;
      stopped = true;
      sound('bass-stop');
    }
    function reveal() {
      if (revealed || !lights[0].isConnected) return;
      revealed = true;
      if (!online?.resumed) stopCircuit();
      main.classList.remove('rolling');
      lights.forEach((el, i) => el.classList.toggle('lit', result.includes(i)));
      if (wallet?.isConnected) wallet.textContent = money(profile.coins);
      refresh();
      if (online?.resumed) return;
      sound(game.delta > 0 ? 'bass-win' : game.delta < 0 ? 'bass-loss' : 'bass-even');
      if (game.delta > 0) onWin?.();
    }
    if (!rolling) return reveal();
    sound('bass-start');
    refresh();
    if (wallet) wallet.textContent = money(profile.coins - game.delta);
    let index = -1,
      step = -1,
      extra = 0;
    const start = performance.now();
    const stop = result[0];
    const steps = 48 + stop;
    const duration = 3400 + stop * 22;
    function run(now) {
      if (!lights[0].isConnected) return;
      if (!profile.motion || document.hidden) return reveal();
      const x = Math.min(1, (now - start) / duration);
      // Ramp up from rest, run quickly, then linger on the last few clicks.
      const next = Math.min(
        steps,
        Math.floor((steps + 0.5) * (1 - (1 - x) ** 2.4) * (0.26 + 0.74 * Math.min(1, x * 4)))
      );
      if (next !== step) {
        if (index >= 0) lights[index].classList.remove('lit');
        step = next;
        index = step % 24;
        lights[index].classList.add('lit');
        label.textContent = ring[index].bonus || spots[ring[index].id].name;
        if (x < 1) sound(x > 0.72 || steps - step <= 6 ? 'bass-tick-slow' : 'bass-tick');
      }
      if (x === 1) {
        stopCircuit();
        if (extra === result.length - 1) return reveal();
        if (now - start - duration >= extra * 540) {
          extra++;
          lights[result[extra]].classList.add('lit');
          label.textContent = ring[stop].bonus + ' +' + extra;
          sound('bass-extra');
        }
      }
      requestAnimationFrame(run);
    }
    requestAnimationFrame(run);
  }
  document.addEventListener('keydown', (e) => {
    if (
      game?.id !== 'bass' ||
      dialog.open ||
      e.repeat ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      main.classList.contains('rolling') ||
      (e.code === 'Space' && e.target.closest('button:focus-visible'))
    )
      return;
    const i = Number(e.key) - 1;
    const el =
      Number.isInteger(i) && i >= 0 && i < 8
        ? main.querySelectorAll('.fruit-key')[i]
        : e.code === 'Space'
          ? main.querySelector('[data-side="start"]')
          : e.key === 'Backspace'
            ? main.querySelector('[data-do="dice-undo"]')
            : null;
    if (el) {
      e.preventDefault();
      el.click();
    }
  });
  return { mount, update, paytable, guessLine, decide };
})();
