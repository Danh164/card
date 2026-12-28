'use strict';

const diceTable = (() => {
  const pips = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  // The inverse of each face's rotation brings it to the front of the cube.
  const faces = [
    [0, 0],
    [0, 90],
    [-90, 0],
    [90, 0],
    [0, -90],
    [0, 180],
  ];
  let picks = [];
  let roomBet;
  const labels = () => (game.id === 'taixiu' ? ['Tài', 'Xỉu'] : Cards.symbols);
  const symbol = (i) => `<i class="animal a-${i}" aria-hidden="true"></i>`;
  const limit = () => (online ? 10 : Math.min(10, Math.floor(profile.coins / game.stake)));
  const draft = () => labels().map((_, i) => picks.filter((n) => n === i).length);
  const amount = (n) => money(n * game.stake) + (online ? ' điểm' : ' xu');

  // Room bets stay local to this connection. Solo bets belong to the active profile.
  function savedBet(id) {
    if (!Cards.isDice(id)) return;
    const last = profile.lastDiceBets[id];
    if (Rooms.stakes.includes(last?.stake) && Cards.Dice.validBet(id, last.bet)) return last;
  }
  function total(last) {
    return last.bet.reduce((sum, n) => sum + n * last.stake, 0);
  }
  function previousBet() {
    return online ? roomBet?.connection === connection && roomBet : savedBet(game.id);
  }
  function playAgain(id) {
    const last = savedBet(id);
    if (!online && last) start(id, false, 'round', last);
  }
  function repeatButton() {
    const last = previousBet();
    if (!last) return '';
    const done = game.turn < 0;
    const label =
      (done ? 'Chơi lại' : 'Cược lại') +
      '<small>' +
      money(total(last)) +
      (online ? ' điểm' : ' xu') +
      '</small>';
    return button('dice-repeat', label, done ? 'gold replay-bet' : 'repeat-bet');
  }
  function repeat() {
    const last = previousBet();
    const done = game.turn < 0;
    if (!last || (!done && game.bets[0]) || (online && done && memberAt(0).ready)) return;
    if (done) return online ? roomAction('ready', { repeat: true }) : playAgain(game.id);
    // A change of chip denomination must never silently change the amount wagered.
    const stake = game.stake;
    const bet = last.bet.map((n) => (n * last.stake) / stake);
    if (!Cards.Dice.validBet(game.id, bet)) {
      return notify('Về sảnh và chọn lại mức ' + money(last.stake) + ' xu để cược lại đúng từng cửa.');
    }
    if (!online && total(last) > profile.coins)
      return notify('Không đủ xu để cược lại ' + money(total(last)) + ' xu.');
    picks = bet.flatMap((n, i) => Array(n).fill(i));
    sound('chips');
    panel();
  }

  function cube(n, index) {
    const [x, y] = faces[n - 1];
    const sides = faces
      .map(([rx, ry], i) => {
        const art =
          game.id === 'baucua'
            ? symbol(i)
            : pips[i + 1]
                .map((p) => `<i style="grid-column:${1 + (p % 3)};grid-row:${1 + Math.floor(p / 3)}"></i>`)
                .join('');
        return `<span class="die-side" style="transform:rotateX(${rx}deg) rotateY(${ry}deg) translateZ(calc(var(--die)/2))">${art}</span>`;
      })
      .join('');
    return `<div class="die" style="--x:${-x}deg;--y:${-y}deg;--idx:${index}" aria-hidden="true">
      <div class="cube">${sides}</div></div>`;
  }

  function outcome() {
    if (game.id === 'baucua') return game.dice.map((n) => Cards.symbols[n - 1]).join(' · ');
    const sum = game.dice.reduce((a, b) => a + b, 0);
    return (new Set(game.dice).size === 1 ? 'Bộ ba' : sum >= 11 ? 'Tài' : 'Xỉu') + ' · ' + sum + ' điểm';
  }
  function summary(seat) {
    const bet = game.bets[seat];
    if (!bet) return 'Không đặt';
    return labels()
      .flatMap((name, i) => (bet[i] ? [name + ' ' + money(bet[i] * game.stake)] : []))
      .join(' · ');
  }
  function choices() {
    const done = game.turn < 0;
    const locked = game.bets[0] !== null;
    const bet = game.bets[0] || (done ? [] : draft());
    const rates = done && Cards.diceRates(game.id, game.dice);
    return labels()
      .map((name, i) => {
        const won = done && rates[i] > 0;
        const art = game.id === 'baucua' ? symbol(i) : '';
        const range = game.id === 'taixiu' ? `<small>${i ? '4 – 10' : '11 – 17'} điểm</small>` : '';
        return `<button class="bet-tile ${won ? 'hit' : ''} ${bet[i] ? 'placed' : ''}" data-do="dice-pick" data-i="${i}" ${done || locked ? 'disabled' : ''}>
        ${art}<b>${name}</b>${range}
        ${bet[i] ? `<span class="bet-chip">${money(bet[i] * game.stake)}</span>` : ''}
        ${won ? `<span class="multiplier">×${rates[i]}</span>` : ''}
      </button>`;
      })
      .join('');
  }
  function panel() {
    const status = main.querySelector('.message');
    const controls = main.querySelector('.actions');
    const done = game.turn < 0;
    const locked = game.bets[0] !== null;
    main.querySelector('.bet-grid').innerHTML = choices();
    if (done) {
      const heading = !locked
        ? 'Không đặt'
        : game.delta > 0
          ? 'Bạn thắng!'
          : game.delta < 0
            ? 'Bạn thua'
            : 'Hòa vốn';
      status.innerHTML =
        `<div class="result ${game.delta > 0 ? 'won' : ''}"><strong>${heading}</strong>
        <span class="${game.delta < 0 ? 'minus' : 'plus'}">${online ? '' : coin}${signed(game.delta)} ${online ? 'điểm' : 'xu'}</span></div>` +
        detailButton();
      controls.innerHTML = online
        ? rematchActions()
        : button('home', icon('back') + 'Về sảnh', 'secondary') +
          button('again', 'Đặt mới', 'secondary') +
          repeatButton();
    } else if (locked) {
      status.textContent =
        'Đã chốt ' + amount(game.bets[0].reduce((a, b) => a + b, 0)) + ' · Chờ người chơi khác';
      controls.innerHTML = button(
        'dice-roll',
        'Đã chốt ' + game.locked.filter(Boolean).length + '/' + game.locked.length,
        'secondary',
        true
      );
    } else {
      status.textContent = picks.length
        ? 'Đã đặt ' + amount(picks.length) + ' · ' + picks.length + '/' + limit() + ' phỉnh'
        : 'Chạm vào cửa để đặt ' + amount(1) + ' mỗi lần';
      if (picks.length > 1)
        status.insertAdjacentHTML(
          'beforeend',
          '<button class="clear-chips" data-do="dice-clear">Xóa hết</button>'
        );
      controls.innerHTML =
        button('dice-undo', 'Hoàn tác', 'secondary', !picks.length) +
        repeatButton() +
        button('dice-roll', online ? 'Chốt cược' : 'Lắc ngay', 'gold', !picks.length);
    }
  }
  function render(initial) {
    if (initial) {
      tableFX.stop();
      picks = [];
      if (game.turn >= 0) sound('turn');
    }
    const done = game.turn < 0;
    if (done) {
      picks = [];
      if (online) roomBet = game.bets[0] && { connection, stake: game.stake, bet: game.bets[0] };
    }
    const rolling = done && profile.motion && !document.hidden;
    const players = online
      ? game.locked
          .map(
            (locked, i) =>
              `<span class="dice-person ${locked ? 'locked' : ''}" data-seat="${i}" title="${safe(player(i))}">${mascot(memberAt(i).avatar)}<b>${safe(player(i))}</b></span>`
          )
          .join('')
      : '';
    main.classList.add('dice-table');
    main.classList.toggle('rolling', rolling);
    main.innerHTML = `<section class="felt" aria-label="Bàn ${games[game.id][0]}">
      <div class="rail" aria-hidden="true"></div><div class="cloth" aria-hidden="true"></div>
      ${online ? `<div class="dice-players">${players}${done ? '' : '<time class="clock"></time>'}</div>` : ''}
      <div class="dice-tray">${(game.dice || [2, 3, 5]).map(cube).join('')}</div>
      <div class="roll-label" aria-live="polite">${rolling ? 'Đang lắc…' : done ? outcome() : game.id === 'taixiu' ? 'Bộ ba · Cả hai cửa thua' : 'Có thể đặt nhiều cửa'}</div>
      <div class="bet-grid"></div>
      </section>
      <div class="bottom-panel"><div class="message" aria-live="polite"></div><div class="actions"></div></div>`;
    panel();
    if (online) startClock();
    if (!done) return;
    const result = game;
    function reveal() {
      if (game !== result) return;
      main.classList.remove('rolling');
      main.querySelector('.roll-label').textContent = outcome();
      sound(game.delta > 0 ? 'win' : game.delta < 0 ? 'lose' : 'tap');
    }
    if (rolling) {
      sound('roll');
      const wallet = header.querySelector('.balance b');
      if (wallet && game.delta) {
        wallet.dataset.previous = money(profile.coins - game.delta);
        wallet.animate?.(
          [
            { color: 'transparent', '--prior': '1' },
            { color: 'transparent', '--prior': '1' },
          ],
          1050
        );
      }
      setTimeout(reveal, 1050);
    } else reveal();
  }
  function click(action, i) {
    if (!game || !Cards.isDice(game.id)) return;
    if (action === 'dice-repeat') return repeat();
    if (game.turn < 0 || game.bets[0]) return;
    if (action === 'dice-roll') {
      if (!picks.length || picks.length > limit()) return;
      if (online) return roomAction('move', { action: 'bet', bet: draft() });
      if (game.place(0, draft())) updateGame();
      return;
    }
    if (action === 'dice-pick') {
      if (picks.length >= limit()) return notify('Đã đạt mức tối đa ' + limit() + ' phỉnh');
      picks.push(i);
      sound('chips');
    } else if (action === 'dice-clear') {
      picks = [];
      sound('tap');
    } else if (action === 'dice-undo') {
      picks.pop();
      sound('tap');
    }
    panel();
  }
  return { render, click, summary, repeatButton, savedBet, total, playAgain };
})();
