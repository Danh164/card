'use strict';

const XiPractice = (() => {
  // Re-evaluate the original three cards so a fourth-card draw can explain
  // the drop in the house score. In a three-card hand an ace can also be 10.
  function aceHint(cards) {
    const isAce = c => Cards.value(c) === 14;
    if (cards.length < 4 || !cards.some(isAce)) return '';
    const before = cards.slice(0, 3);
    const aces = before.filter(isAce).length;
    if (aces === 1) {
      const rest = before.reduce((sum, c) => sum + (isAce(c) ? 0 : Math.min(10, Cards.value(c))), 0);
      const old = Cards.points(before).total - rest;
      if (old > 1) return 'Lá thứ 4 · Át ' + old + ' → 1 điểm';
    }
    return 'Từ lá thứ 4, mỗi Át tính 1 điểm';
  }

  function render() {
    const done = game.turn === -1;
    const house = game.hands[0];
    const hidden = faceDown.size > 0;
    const score = hidden ? null : Cards.points(house);
    const ready = !hidden && game.turn === 0 && game.canStand;
    const doors = game.hands.length - 1;
    const closed = done ? doors : game.settled.filter(Boolean).length;
    const total = done ? game.delta : game.settled.reduce((sum, result) => sum - (result?.delta ?? 0), 0);
    const ace = hidden ? '' : aceHint(house);
    const tone = n => n > 0 ? 'gain' : n < 0 ? 'loss' : 'even';

    function opponent(i) {
      // Keep seats in the same physical positions after a check. For a
      // pending player the hand length, but never the values, is public.
      const result = game.settled[i];
      const open = !!result || done;
      const cards = open ? game.hands[i] : Array(game.hands[i].length).fill(null);
      const label = open ? Cards.points(cards).label : game.turn === i ? 'Đang chơi' : cards.length + ' lá úp';
      let status;
      if (open) {
        // Duel records the player's result. Show the opposite amount for
        // the banker, preserving the total at the moment of settlement.
        const delta = 0 - (result ? result.delta : game.deltas[i]);
        status = `<div class="xi-locked ${tone(delta)}">
            <span>Cái ${result?.total ?? score?.total ?? "—"}</span><b>${signed(delta)} xu</b>
          </div>`;
      } else if (ready) {
        status = `<button class="xi-check" data-do="xi-check" data-i="${i}" aria-label="Xét cửa ${i} của ${safe(player(i))}">Xét cửa ${i}</button>`;
      } else {
        status = `<span class="xi-wait">Cửa ${i}</span>`;
      }
      return `<section class="spot xi-door ${open ? 'closed' : ready ? 'ready' : 'xi-pending'}">
        ${seat(i, label)}${hand(cards, 'dealers')}${status}
      </section>`;
    }

    const summary = `<div class="xi-ledger" aria-live="polite">
      <span>Chờ xét <b>${doors - closed}</b></span>
      <span>Đã xét <b>${closed}</b></span>
      <span class="${tone(total)}">Nhà cái <b>${signed(total)} xu</b></span>
    </div>`;
    const message = done ? '' : game.turn > 0
      ? player(game.turn) + ' đang chơi · Bạn làm cái'
      : ready ? 'Xét từng cửa hoặc rút thêm.'
      : 'Đủ 15 điểm mới được xét cửa.';
    return {
      table: `<div class="xi-doors" data-count="${doors}">${game.hands.slice(1).map((_, j) => opponent(j + 1)).join('')}</div>
        ${summary}
        <div class="middle xi-house">${xiScore(score, hidden)}${stakeLabel('Mỗi cửa', game.stake)}</div>
        <div class="spot mine">
          ${hand(house, 'xi-bank-hand')}
          ${ace ? '<div class="xi-ace-note" role="status">' + ace + '</div>' : ''}
          ${seat(0, hidden ? 'Bài úp' : score.label)}
        </div>`,
      message,
      actions: button('stand', 'Xét tất cả', 'secondary', !ready) +
        button('hit', icon('plus') + 'Rút bài', 'gold', hidden || game.turn !== 0),
    };
  }
  return { render, aceHint };
})();
