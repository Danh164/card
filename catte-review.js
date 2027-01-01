'use strict';

// Only the viewer's hand and the public trick ledger are needed for Cát tê.
const CatteReview = (C => {
  const label = c => C.ranks[C.rank(c)] + C.suits[c % 4];
  function legal(g, c) {
    return g.turn === 0 && g.hands[0].includes(c) && (!g.lead ||
      (c % 4 === g.lead.c % 4 && C.value(c) > C.value(g.best.c)));
  }
  function guide(g) {
    if (g.turn !== 0 || !g.lead) return null;
    return { next: new Set(g.hands[0].filter(c => legal(g, c))), alternatives: new Set() };
  }
  function atRisk(g, seat) {
    return g.turn >= 0 && g.round === 4 && g.taken[seat] === 0;
  }

  // A round is selectable only after the referee has recorded its winner.
  function timeline(g, who, selected) {
    const done = g.turn === -1;
    const steps = Array.from({ length: done ? g.history.length : 6 }, (_, k) => {
      const r = k + 1, result = g.history[k];
      const current = !done && g.round === r;
      const caption = result ? who(result.winner) : current ? 'Đang chơi' : r < 5 ? 'Tùng' : r === 5 ? 'Trưng' : 'Chốt';
      const attrs = result ? 'data-do="classic-catte-round" data-i="' + r + '" aria-pressed="' + (selected === r) + '"'
        : current && selected ? 'data-do="classic-catte-round" data-i="0"' : 'disabled';
      const text = result ? 'Xem vòng ' + r + ' · ' + caption + ' thắng' : 'Vòng ' + r + ' · ' + caption;
      return `<button type="button" ${attrs} class="catte-step${result ? ' complete' : ''}" ${current ? 'aria-current="step"' : ''} aria-label="${text}" title="${text}">
        <b>${r}</b><small>${caption}</small></button>`;
    });
    return `<div class="catte-rounds" role="group" aria-label="Các vòng Cát tê">${steps.join('')}</div>`;
  }

  function playRow(plays, round, leader, who, card, reviewing) {
    if (!plays.length) return '';
    const cells = plays.map(({ i, c, shown }) => {
      // Ignore any unexpected 'shown' value from the first four rounds.
      const value = c ?? (round >= 5 ? shown : null) ?? null;
      const won = i === leader;
      const state = won ? 'leading' : c === null ? 'discarded' : '';
      const caption = won ? reviewing ? '✓ Thắng' : 'Dẫn' : c === null ? round < 5 ? 'Úp' : 'Bỏ' : 'Bị chặn';
      return `<div class="catte-play ${state}">
        <b>${who(i)}</b>${card(value, false, {compact: true})}<small>${caption}</small>
      </div>`;
    });
    return `<div class="catte-plays" style="--players:${plays.length}">${cells.join('')}</div>`;
  }

  function panel(g, who, card, selected) {
    const result = g.history.find(t => t.round === selected);
    if (result) {
      const back = g.turn === -1 ? 'Về kết quả' : 'Về vòng ' + g.round;
      return `<div class="catte-recap">
        <div class="catte-recap-head"><strong>Xem lại vòng ${selected}</strong>
        <button type="button" data-do="classic-catte-round" data-i="0">${back} ↗</button></div>
        ${playRow(result.plays, selected, result.winner, who, card, true)}
      </div>`;
    }
    if (g.turn === -1) return `<div class="catte-round-status"><small>Kết thúc vòng 4</small>
      <b>Chỉ ${who(g.winners[0])} có tùng</b></div>`;
    const riskCount = g.active.filter(s => atRisk(g, s)).length;
    const title = g.best ? who(g.best.i) + ' đang dẫn · ' + label(g.best.c)
      : who(g.turn) + ' mở vòng ' + g.round;
    const note = riskCount ? riskCount + ' ghế viền đỏ cần thắng vòng này để tránh gục'
      : g.history.length ? 'Chạm số vòng đã qua để xem lại' : 'Thắng một vòng trong bốn vòng đầu để có tùng';
    return `<div class="catte-live">
      <strong>${title}</strong>
      ${playRow(g.trick, g.round, g.best?.i, who, card, false)}
      <small class="${riskCount ? 'catte-alert' : ''}">${note}</small>
    </div>`;
  }
  return { legal, guide, atRisk, timeline, panel };
})(typeof module === 'undefined' ? Cards : require('./games'));
if (typeof module !== 'undefined') module.exports = CatteReview;
