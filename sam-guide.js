'use strict';

// All seats in this view are relative to the player. Never inspect a rival's cards.
const SamGuide = ((cards) => {
  function assess(g, moves) {
    if (g.turn !== 0 || g.samPhase !== 'play' || g.reporter !== null ||
        (g.table && g.table.n !== 1)) return null;

    const waiting = g.hands.map((_, i) => i).slice(1).filter(i => !g.passed.includes(i));
    const target = waiting[0];
    if (g.hands[target]?.length !== 1) return null;
    const singles = moves.filter(m => m.n === 1);
    if (!singles.length) return null;
    const high = Math.max(...singles.map(m => m.high));
    const highest = singles.filter(m => m.high === high).map(m => m.cards[0]);

    // The next single must beat the lead but be strictly lower than one kept
    // by the payer. A pass that gives the owner a new lead removes the floor.
    const available = Array(13).fill(4);
    for (const c of g.hands[0]) available[cards.rank(c)]--;
    if (g.table) available[g.table.high]--;
    const possible = floor => available.some((left, r) => left > 0 && floor < r && r < high);
    const risky = singles.filter(m => possible(m.high)).map(m => m.cards[0]);
    const reset = waiting.length === 1 && target === g.owner;
    const pass = !!g.table && possible(reset ? -1 : g.table.high);
    return { target, highest, risky, pass };
  }

  // Keep cycling through the legal choices. Prefer going out immediately,
  // then the strongest single, with avoidable liability at the end.
  function prioritize(moves, alert, count) {
    if (!alert) return moves;
    const tier = m => m.n === count ? 0 :
      m.n !== 1 ? 2 : alert.highest.includes(m.cards[0]) ? 1 :
      alert.risky.includes(m.cards[0]) ? 3 : 2;
    return moves.slice().sort((a,b) => tier(a) - tier(b));
  }

  function mark(alert, selected) {
    return (c, style) => {
      if (selected.length > 1 || (selected.length && selected[0] !== c && style === 'complement'))
        return style;
      if (alert.highest.includes(c)) return 'sam-highest';
      if (alert.risky.includes(c)) return style + ' sam-risk';
      return style;
    };
  }

  function banner(alert, who, selectedRisk) {
    const c = alert.highest[0];
    const label = cards.ranks[cards.rank(c)] + cards.suits[c % 4];
    const status = selectedRisk ? 'Đánh lá này có thể đền làng'
      : alert.pass ? 'Bỏ lượt có thể đền làng'
      : alert.risky.length ? 'Lá có dấu ! dễ đền làng' : 'Ưu tiên lá lẻ cao nhất';
    return `<div class="sam-watch${selectedRisk ? ' danger' : ''}" data-target="${alert.target}">
      <div><b>${who(alert.target)} còn 1 lá</b><small>${status}</small></div>
      <button data-do="classic-sam-high" aria-label="Chọn lá lẻ cao nhất ${label}">Chọn ${label}</button>
    </div>`;
  }

  function mount(main) {
    const banner = main.querySelector?.('.sam-watch');
    if (!banner) return;
    const target = main.querySelector('[data-seat="' + banner.dataset.target + '"]');
    target.classList.add('sam-target');
    for (const el of main.querySelectorAll('.sam-risk,.sam-highest')) {
      el.title = el.classList.contains('sam-highest') ? 'Lá lẻ cao nhất' : 'Đánh lẻ có nguy cơ đền làng';
      el.setAttribute('aria-description', el.title);
    }

    // Draw beneath the cards; recalculate after resizing or changing orientation.
    const felt = main.querySelector('.classic-felt');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'sam-route');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    svg.append(path);
    felt.append(svg);
    function draw() {
      const a = banner.getBoundingClientRect(), b = target.getBoundingClientRect();
      const box = svg.getBoundingClientRect();
      const left = b.right < a.left;
      const side = left || b.left > a.right;
      const x1 = (side ? left ? a.left : a.right : a.left + a.width / 2) - box.left;
      const y1 = (side ? a.top + a.height / 2 : a.top) - box.top;
      // On a phone, route through the empty middle column between the two
      // rows of players, so the line cannot terminate behind another seat.
      const across = !side && (b.right < a.left + a.width / 2 || b.left > a.left + a.width / 2);
      const x2 = (side ? left ? b.right : b.left
        : across ? b.right < a.left + a.width / 2 ? b.right : b.left
        : b.left + b.width / 2) - box.left;
      const y2 = (side || across ? b.top + b.height / 2 : b.bottom) - box.top;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      path.setAttribute('d', across
        ? `M${x1} ${y1} C${x1} ${my},${x1} ${y2},${x2} ${y2}`
        : side
        ? `M${x1} ${y1} C${mx} ${y1},${mx} ${y2},${x2} ${y2}`
        : `M${x1} ${y1} C${x1} ${my},${x2} ${my},${x2} ${y2}`);
    }
    draw();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => felt.isConnected ? draw() : observer.disconnect());
      observer.observe(felt);
    }
  }
  return { assess, prioritize, mark, banner, mount };
})(typeof module === 'undefined' ? Cards : require('./games'));
if (typeof module !== 'undefined') module.exports = SamGuide;
