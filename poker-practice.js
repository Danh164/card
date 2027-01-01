'use strict';

// Journal data is public. In particular, do not use a hole card or hand label
// in the log, even after a showdown.
const PokerPractice = (() => {
  const streets = ['Pre-flop','Flop','Turn','River'];
  const labels = { small:'Cược nhỏ', big:'Cược lớn', call:'Theo', check:'Xem', raise:'Tố', bet:'Cược', fold:'Bỏ bài' };

  function journal(g) {
    const paid = g.paid.map(() => 0);
    const rows = Array.from({length:g.round + 1}, () => ({total:0, events:[]}));
    for (const entry of g.log) {
      const row = rows[entry.round];
      paid[entry.seat] += entry.amount;
      row.total += entry.amount;
      row.events.push({...entry, allIn:paid[entry.seat] === g.stack});
    }
    const groups = rows.map(({total, events}, round) => {
      const cards = g.board.slice(0, round ? 2 + round : 0).map(c =>
        `<i class="${c % 4 >= 2 ? 'red' : ''}">${Cards.ranks[Cards.rank(c)]}${Cards.suits[c % 4]}</i>`
      ).join('');
      const eventsList = events.map(({seat, action, amount, allIn}) =>
        `<li class="${seat === 0 ? 'mine' : ''}">
          <span>${safe(player(seat))}${g.button === seat ? ' <em title="Người chia bài">D</em>' : ''}</span>
          <span>${allIn ? 'Tất tay' : labels[action]}</span>
          <b>${amount ? '+' + money(amount) : '—'}</b>
        </li>`
      ).join('');
      return `<details ${round === g.round ? 'open' : ''} data-street="${round}">
        <summary><strong>${streets[round]}</strong><span>${cards}</span><b>+${money(total)}</b></summary>
        ${events.length ? '<ol>' + eventsList + '</ol>' :
          '<p>' + (round === g.round && g.turn >= 0 && g.turn < g.paid.length ? 'Chờ người đầu tiên' : 'Không phát sinh cược') + '</p>'}
      </details>`;
    });
    return `<div class="poker-street-log">
      <div class="poker-log-total">Tổng cược <strong>${money(g.pot)} ${online ? 'điểm' : 'xu'}</strong></div>
      <p>Mỗi dòng ghi số phỉnh thêm vào quỹ.${g.turn === 0 ? ' Đồng hồ lượt vẫn chạy.' : ''}</p>
      ${groups.reverse().join('')}
    </div>`;
  }

  function open() {
    if (game?.id === 'poker' && game.log) popup('Nhật ký cược', journal(game), 'wide poker-history');
  }

  function controls(g) {
    if (!g.log) return '';
    // A room can continue while the journal is open. Return the player's
    // attention to the table when they have to act.
    if (online && dialog.open && dialog.classList.contains('poker-history')) {
      if (g.turn === 0 || g.turn === -1) dialog.close();
      else {
        const content = dialog.querySelector('.modal-content');
        const opened = [...content.querySelectorAll('details[open]')].map(d => d.dataset.street);
        content.innerHTML = journal(g);
        for (const r of opened) content.querySelector('[data-street="' + r + '"]').open = true;
      }
    }
    return `<button class="poker-log-button" data-do="poker-log" aria-haspopup="dialog">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
        <path d="M4 4H16M4 10H16M4 16H11"/></svg>Nhật ký
    </button>`;
  }
  return {controls, journal, open};
})();
