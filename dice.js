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
  const crab = typeof crabTable === 'undefined' ? null : crabTable;
  let picks = [];
  let pickCount = 0;
  let roomBet;
  let group = 0;
  const spots = () => Cards.spots[game.id];
  const symbol = (i) => `<i class="animal a-${i}" aria-hidden="true"></i>`;
  const limit = () => {
    const cap = Cards.BettingGame.chipLimit(game.id);
    return online ? cap : Math.min(cap, Math.floor(profile.coins / game.stake));
  };
  // Store consecutive picks as runs. Repeating a large Bass ticket must not
  // allocate an array with one entry per chip.
  function draft() {
    const bet = spots().map(() => 0);
    for (const { i, n, from } of picks) {
      bet[i] += n;
      if (from != null) bet[from] -= n;
    }
    return bet;
  }
  function clearPicks() {
    picks = [];
    pickCount = 0;
  }
  function addPick(i, n = 1) {
    if (picks.at(-1)?.i === i && picks.at(-1).from == null) picks.at(-1).n += n;
    else picks.push({ i, n });
    pickCount += n;
  }
  function undoPick() {
    if (!pickCount) return;
    // A transfer is one reversible action and adds no chips to the ticket.
    if (picks.at(-1).from != null) return picks.pop();
    if (--picks.at(-1).n === 0) picks.pop();
    pickCount--;
  }
  const amount = (n) => money(n * game.stake) + (online ? ' điểm' : ' xu');

  // Room bets stay local to this connection. Solo bets belong to the active profile.
  function savedBet(id) {
    if (!Cards.isBetting(id)) return;
    const last = profile.lastDiceBets[id];
    if (id === 'bass' && last?.bet?.[0] && last.bassVersion !== Cards.bass.version) return;
    if (Rooms.stakes.includes(last?.stake) && Cards.BettingGame.validBet(id, last.bet)) return last;
  }
  function total(last) {
    return last.bet.reduce((sum, n) => sum + n * last.stake, 0);
  }
  function previousBet() {
    return online
      ? roomBet?.id === game.id && roomBet.connection === connection && roomBet
      : savedBet(game.id);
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
    if (!Cards.BettingGame.validBet(game.id, bet)) {
      return notify('Về sảnh và chọn lại mức ' + money(last.stake) + ' xu để cược lại đúng từng cửa.');
    }
    if (!online && total(last) > profile.coins)
      return notify('Không đủ xu để cược lại ' + money(total(last)) + ' xu.');
    group = spots()[bet.findIndex(Boolean)].group || 0;
    clearPicks();
    bet.forEach((n, i) => { if (n) addPick(i, n); });
    if (!['bass', 'duangua'].includes(game.id)) sound('chips');
    panel();
  }

  function cube(n, index) {
    const [x, y] = faces[n - 1];
    const sides = faces
      .map(([rx, ry], i) => {
        const art =
          game?.id === 'baucua'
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

  function history(id, dice) {
    if (id === 'duangua') return 'Nhất · ' + Cards.horses[dice[0] - 1];
    if (id === 'baucua') return dice.map((n) => Cards.symbols[n - 1]).join(' · ');
    const sum = dice.reduce((a, b) => a + b, 0);
    return dice.join('–') + ' · ' + (sum >= 11 ? 'Tài ' : 'Xỉu ') + sum;
  }
  function outcome() {
    if (game.id === 'duangua') return 'Nhất · ' + Cards.horses[game.dice[0] - 1] + '  #' + game.dice[0];
    if (game.id === 'bass') return Cards.bass.describe(game.dice);
    if (game.id === 'baucua') return history(game.id, game.dice);
    const sum = game.dice.reduce((a, b) => a + b, 0);
    return (
      (sum >= 11 ? 'Tài' : 'Xỉu') +
      ' · ' +
      sum +
      ' điểm · ' +
      (sum % 2 ? 'Lẻ' : 'Chẵn') +
      (new Set(game.dice).size === 1 ? ' · Bộ ba' : '')
    );
  }
  function spotName(s) {
    return game.id === 'duangua' ? (s.group ? 'Top 3 · ' : 'Nhất · ') + s.name : s.name;
  }
  function summary(seat) {
    const bet = game.bets[seat];
    if (!bet) return 'Không đặt';
    return spots()
      .flatMap((s, i) => (bet[i] ? [spotName(s) + ' ' + money(bet[i] * game.stake)] : []))
      .join(' · ');
  }
  function preview(anchor) {
    const bet=draft(),rows=bet.map((n,i)=>n?`<div class="bet-line"><div>${spotName(spots()[i])}<small>${money(n)} phỉnh</small></div><strong>${amount(n)}</strong></div>`:'').join('');
    popup('Phiếu đã chọn',`<p class="note">Kiểm tra tất cả cửa trước khi xác nhận. Phiếu chưa được chốt.</p>${rows||'<p class="note">Chưa chọn cửa</p>'}<div class="bet-line">Tổng đã chọn <strong>${amount(pickCount)}</strong></div>`,'',anchor);
  }
  function slip(anchor) {
    const rates = Cards.betRates(game.id, game.dice);
    const rows = game.bets[0]
      .map((n, i) => {
        if (!n) return '';
        const gain = n * game.stake * rates[i];
        return `<div class="bet-line"><div>${spotName(spots()[i])}<small>Đặt ${amount(n)}</small></div>
        <strong class="${gain > 0 ? 'plus' : 'minus'}">${signed(gain)}</strong></div>`;
      })
      .join('');
    popup(
      'Kết quả từng cửa',
      `<p class="note">${outcome()}</p>${rows}${game.id === 'bass' ? bassMachine.guessLine() : ''}<div class="bet-line">Tổng cộng <strong>${signed(game.delta)} ${online ? 'điểm' : 'xu'}</strong></div>`,
      '',
      anchor
    );
  }
  function wager(s, i) {
    if (game.id === 'baucua') return symbol(i) + '<b>' + s.name + '</b>';
    if (game.id === 'duangua') return arcade.bib(s.face) + '<b>' + s.name + '</b>';
    const label =
      s.group === 1
        ? s.face
        : s.group === 2
          ? String(s.face).repeat(2)
          : s.group === 3
            ? String(s.face).repeat(3)
            : s.name;
    return `<b>${label}</b><small>${s.range ? s.range + ' · ' : ''}×${s.rate || '1–3'}</small>`;
  }
  function choices() {
    const id = game.id;
    const done = game.turn < 0;
    const locked = game.bets[0] !== null;
    const bet = game.bets[0] || (done ? [] : draft());
    const showHits = done && (id !== 'taixiu' || !main.classList.contains('rolling'));
    const report = showHits && id === 'taixiu' ? TaiXiu.results(game.dice) : null;
    const rates = report?.rates ?? (showHits && Cards.betRates(id, game.dice));
    const grid = main.querySelector('.bet-grid');
    if (id === 'duangua') arcade.markBets(main, bet, group, locked || done);
    const groups =
      id === 'taixiu'
        ? ['Cơ bản', 'Tổng', 'Đôi', 'Bộ ba', 'Mặt số']
        : id === 'duangua'
          ? ['Về nhất ×5', 'Top 3 ×1']
          : null;
    if (groups) {
      main.querySelector('.bet-groups').innerHTML = groups
        .map((label, k) => {
          const n = spots().reduce((sum, s, j) => sum + ((s.group || 0) === k ? bet[j] || 0 : 0), 0);
          if (report) {
            const hits = report.groups[k].length;
            return `<button data-do="dice-group" data-i="${k}" aria-pressed="${group === k}"
              title="${hits} cửa trúng · ${n} phỉnh đã đặt" aria-label="${label} · ${hits} cửa trúng · ${n} phỉnh đã đặt">${label}<span class="tx-total">${hits}</span></button>`;
          }
          return `<button data-do="dice-group" data-i="${k}" aria-pressed="${group === k}">${label}${n ? `<i>${n}</i>` : ''}</button>`;
        })
        .join('');
    }
    grid.dataset.group = group;
    grid.innerHTML = spots()
      .map((s, i) => {
        if ((s.group || 0) !== group) return '';
        const won = showHits && rates[i] > 0;
        const label =
          spotName(s) + (s.rate ? ' · Lãi ×' + s.rate : '') + (bet[i] ? ' · Đặt ' + amount(bet[i]) : '') +
          (won ? ' · Trúng ×' + rates[i] : '');
        return `<button class="bet-tile ${won ? 'hit' : ''} ${bet[i] ? 'placed' : ''}" data-do="dice-pick" data-i="${i}" aria-pressed="${!!bet[i]}" aria-label="${label}" title="${label}" ${done || locked ? 'disabled' : ''}>
        ${wager(s, i)}
        ${bet[i] ? `<span class="bet-chip">${money(bet[i] * game.stake)}</span>` : ''}
        ${won ? `<span class="multiplier">${s.rate ? '✓' : '×' + rates[i]}</span>` : ''}
      </button>`;
      })
      .join('');
    if (id === 'baucua') crab?.board(main, bet, !locked && !done, (from, to) => {
      if (game?.id !== 'baucua' || game.turn < 0 || game.bets[0]) return;
      if (crab.move(picks, draft(), from, to)) {
        sound('chips');
        panel();
      }
    }, () => click('dice-roll'));
    if (report) TaiXiu.connect(main, report, group);
  }
  function refreshBass(guess = false) {
    const bet = game.bets[0] || (game.turn < 0 ? spots().map(() => 0) : draft());
    bassMachine.update(bet, previousBet(), limit(), guess);
    if (guess && (game.guess || game.guesses?.[0])?.number) celebrate();
  }
  function panel() {
    if (game.id === 'bass') return refreshBass();
    const status = main.querySelector('.message');
    const controls = main.querySelector('.actions');
    const done = game.turn < 0;
    const locked = game.bets[0] !== null;
    choices();
    const meta = main.querySelector('.dice-meta');
    if (meta) {
      const n = game.bets[0]?.reduce((sum, v) => sum + v, 0) ?? pickCount;
      meta.querySelector('.dice-count').textContent = n + (done || locked ? '' : ' / ' + limit()) + ' phỉnh';
      meta.querySelector('.dice-spent').textContent = amount(n);
    }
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
        (locked
          ? '<button class="details" data-do="dice-slip">Phiếu cược</button>'
          : '') +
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
      status.textContent = pickCount
        ? 'Đã đặt ' + amount(pickCount) + ' · ' + pickCount + '/' + limit() + ' phỉnh'
        : 'Chạm vào cửa để đặt ' + amount(1) + ' mỗi lần';
      if (pickCount > 0)
        status.insertAdjacentHTML(
          'beforeend',
          '<button class="clear-chips" data-do="dice-clear">Xóa hết</button>'
        );
      controls.innerHTML =
        button('dice-undo', 'Hoàn tác', 'secondary', !pickCount) +
        (pickCount?button('dice-preview','Xem phiếu','secondary'):'') + repeatButton() +
        button(
          'dice-roll',
          online ? 'Chốt cược' : game.id === 'duangua' ? 'Đua ngay' : game.id === 'baucua' ? 'Mở bát' : 'Lắc ngay',
          'gold',
          !pickCount
        );
    }
  }
  function render(initial) {
    const id = game.id;
    if (initial) {
      tableFX.stop();
      clearPicks();
      group = 0;
      if (game.turn >= 0 && !online?.resumed) sound('turn');
    }
    const done = game.turn < 0;
    if (done) {
      clearPicks();
      if (online) roomBet = game.bets[0] && { id, connection, stake: game.stake, bet: game.bets[0] };
    }
    const bet = game.bets[0];
    if (bet && !bet.some((n, i) => n && (spots()[i].group || 0) === group))
      group = spots()[bet.findIndex(Boolean)].group || 0;
    const rolling = done && !online?.resumed && profile.motion && !document.hidden;
    const players = online
      ? game.locked
          .map(
            (locked, i) =>
              `<span class="dice-person ${locked ? 'locked' : ''}" data-seat="${i}" title="${safe(player(i))}">${mascot(memberAt(i).avatar)}<b>${safe(player(i))}</b></span>`
          )
          .join('')
      : '';
    if (id === 'bass') return bassMachine.mount(players, rolling, refreshBass, celebrate);
    const display =
      id === 'duangua'
        ? arcade.track()
        : `<div class="dice-tray">${(game.dice || [2, 3, 5]).map(cube).join('')}</div>`;
    const ready = {
      taixiu: 'Tính cả bộ ba · Lãi theo từng cửa',
      baucua: 'Có thể đặt nhiều cửa',
      duangua: 'Chọn loại vé rồi chạm vào ngựa',
    };
    const running = { duangua: 'Đang đua…' };
    main.classList.add('dice-table');
    main.classList.toggle('rolling', rolling);
    const lab = id === 'taixiu' && (!online || done)
      ? '<button type="button" data-do="dice-try" class="tx-open" aria-haspopup="dialog">Bàn thử</button>' : '';
    const diceMeta = id === 'duangua' ? '' : `<div class="dice-meta"><span>Mỗi phỉnh <b>${amount(1)}</b></span><span class="dice-count">0 phỉnh</span><strong class="dice-spent">${amount(0)}</strong>${lab}</div>`;
    main.innerHTML = `<section class="felt" aria-label="Bàn ${games[id][0]}">
      <div class="rail" aria-hidden="true"></div><div class="cloth" aria-hidden="true"></div>
      ${online ? `<div class="dice-players">${players}${done ? '' : '<time class="clock"></time>'}</div>` : ''}
      ${display}
      <div class="roll-label" aria-live="polite">${rolling ? running[id] || 'Đang lắc…' : done ? outcome() : ready[id]}</div>
      <div class="bet-deck">${diceMeta}<div class="bet-groups" role="group" aria-label="Nhóm cửa cược"></div><div class="bet-grid"></div></div>
      </section>
      <div class="bottom-panel"><div class="message" aria-live="polite"></div><div class="actions"></div></div>`;
    panel();
    if (online) startClock();
    if (!done) return;
    const arena = main.querySelector('.felt');
    const duration = !rolling ? 0
      : id === 'duangua' ? (profile.fast ? 4100 : 7600)
      : id === 'baucua' ? (profile.fast ? 950 : 1650)
      : profile.fast ? 620 : 1050;
    let walletMask;
    function reveal() {
      if (!arena.isConnected || arena.classList.contains('dice-revealed')) return;
      walletMask?.cancel();
      main.classList.remove('rolling');
      main.querySelector('.roll-label').textContent = outcome();
      arena.classList.add('dice-revealed');
      if (id === 'taixiu' && rolling) choices();
      if (online?.resumed) return;
      if (id === 'taixiu' || id === 'baucua') sound('table-tick');
      sound(id === 'duangua' ? (game.delta > 0 ? 'horse-win' : game.delta < 0 ? 'horse-loss' : 'horse-even') : (game.delta > 0 ? 'win' : game.delta < 0 ? 'lose' : 'tap'));
      if (game.delta > 0) {
        sound('collect');
        celebrate();
      }
    }
    if (rolling) {
      const wallet = header.querySelector('.balance b');
      if (wallet && game.delta) {
        wallet.dataset.previous = money(profile.coins - game.delta);
        walletMask = wallet.animate?.(
          [
            { color: 'transparent', '--prior': '1' },
            { color: 'transparent', '--prior': '1' },
          ],
          duration
        );
      }
    }
    if (id === 'baucua' && crab) return crab.reveal(main, game.dice, rolling, reveal, duration);
    if (id === 'duangua') arcade.animate(arena, game.dice, duration, reveal);
    else if (rolling) {
      if (profile.fast) arena.classList.add('tx-fast');
      sound('roll');
      setTimeout(reveal, duration);
    } else reveal();
  }
  function click(action, i, anchor) {
    if (action === 'dice-try' && (!game || (game.id === 'taixiu' && (!online || game.turn < 0)))) {
      if (!main.classList.contains('rolling')) TaiXiu.open(cube);
      return;
    }
    if (!game || !Cards.isBetting(game.id)) return;
    if (game.id === 'duangua' && arcade.click(action, i, anchor)) return;
    if (main.classList.contains('rolling')) return;
    if (action === 'dice-group') {
      group = i;
      const refocus = anchor && document.activeElement === anchor;
      choices();
      if (refocus) main.querySelector('.bet-groups [aria-pressed=true]')?.focus({preventScroll:true});
      sound(game.id === 'duangua' ? 'horse-key' : 'tap');
      return;
    }
    if (game.id === 'bass') {
      sound('bass-key');
      if (action === 'dice-light') return bassMachine.light(i);
      if (action === 'dice-replay') return bassMachine.replay();
      if (action === 'dice-table') return bassMachine.paytable(anchor);
      if (action === 'dice-choice') return bassMachine.decide(anchor.dataset.side, refreshBass);
    }
    if (game.id === 'duangua' && ['dice-pick', 'dice-roll', 'dice-clear', 'dice-undo', 'dice-repeat'].includes(action)) sound('horse-key');
    if (action === 'dice-slip') return slip(anchor);
    if (action === 'dice-preview' && game.turn>=0&&!game.bets[0]) return preview(anchor);
    if (action === 'dice-repeat') return repeat();
    if (game.turn < 0 || game.bets[0]) return;
    if (action === 'dice-roll') {
      if (!pickCount || pickCount > limit()) return;
      if (online) return roomAction('move', { action: 'bet', bet: draft() });
      if (game.place(0, draft())) updateGame();
      return;
    }
    if (action === 'dice-pick') {
      if (!spots()[i]) return;
      if (pickCount >= limit())
        return notify(game.id === 'bass' && !online && (pickCount + 1) * game.stake > profile.coins
          ? 'Không đủ xu để đặt thêm'
          : 'Đã đạt mức tối đa ' + money(limit()) + ' phỉnh');
      addPick(i);
      if (!['bass', 'duangua'].includes(game.id)) sound('chips');
    } else if (action === 'dice-clear') {
      clearPicks();
      if (!['bass', 'duangua'].includes(game.id)) sound('tap');
    } else if (action === 'dice-undo') {
      undoPick();
      if (!['bass', 'duangua'].includes(game.id)) sound('tap');
    }
    panel();
  }
  return { render, click, history, summary, repeatButton, savedBet, total, playAgain, refreshBass };
})();
