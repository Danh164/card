'use strict';

// Ticket indices stay independent of the physical order of the keys.
// Index zero replaces cherry. Never replay an old ticket for that symbol.
const BassRules = (() => {
  const version = 2;
  const keys = [7, 6, 5, 3, 4, 0, 2, 1];
  const spots = ['Đu đủ', 'Táo', 'Cam', 'Dưa hấu', 'Chuông', 'Sao đôi', '77', 'BAR'].map((name, i) => ({
    name,
    big: [15, 5, 10, 20, 20, 30, 40, 120][i],
    small: i === 7 ? 50 : 3,
  }));
  const bigWeight = [220, 330, 330, 330, 165, 220, 165, 36];
  function tile(id, small = false) {
    const weight = small ? (id === 7 ? 96 : 840) : bigWeight[id];
    return { id, small, weight, pay: small ? spots[id].small : spots[id].big };
  }
  const mini = (id) => tile(id, true);
  // Clockwise from the orange in the top-left corner.
  const ring = [
    tile(2),
    tile(4),
    mini(7),
    tile(7),
    tile(1),
    mini(1),
    tile(0),
    tile(3),
    mini(3),
    { bonus: 'Cơ hội', sign: '?', weight: 200 },
    tile(1),
    mini(2),
    tile(2),
    tile(4),
    mini(6),
    tile(6),
    tile(1),
    mini(0),
    tile(0),
    tile(5),
    mini(5),
    { bonus: 'Vận may', sign: '!', weight: 200 },
    tile(1),
    mini(4),
  ];
  const all = ring.map((_, i) => i);
  const ordinary = all.filter((i) => !ring[i].bonus);
  // Draw independently of the player and their ticket. Bonus draws remove the
  // awarded light, so a single physical light can never pay twice.
  function weighted(pool, randomIndex) {
    let n = randomIndex(pool.reduce((sum, i) => sum + ring[i].weight, 0));
    for (const i of pool) {
      n -= ring[i].weight;
      if (n < 0) return i;
    }
  }
  function draw(randomIndex) {
    const stop = weighted(all, randomIndex);
    if (!ring[stop].bonus) return [stop];
    const result = [stop];
    const count = 1 + randomIndex(3);
    for (let i = 0; i < count; i++)
      result.push(
        weighted(
          ordinary.filter((n) => !result.includes(n)),
          randomIndex
        )
      );
    return result;
  }
  function valid(result) {
    if (!Array.isArray(result) || result.length < 1 || result.length > 4 || !Number.isInteger(result[0]))
      return false;
    const first = ring[result[0]];
    if (!first) return false;
    if (!first.bonus) return result.length === 1;
    return (
      result.length >= 2 &&
      new Set(result).size === result.length &&
      Array.from(result.slice(1)).every((i) => ordinary.includes(i))
    );
  }
  function rates(result) {
    // The cabinet shows the gross return. Charge each chip exactly once.
    const net = spots.map(() => -1);
    for (const i of result) {
      const { id, pay, bonus } = ring[i];
      if (!bonus) net[id] += pay;
    }
    return net;
  }
  function describe(result) {
    return result
      .map((i) => {
        const tile = ring[i];
        return tile.bonus || spots[tile.id].name + ' ×' + tile.pay;
      })
      .join(' · ');
  }
  function history(item) {
    if (!Array.isArray(item.dice)) return '';
    if (item.bassVersion === version) {
      if (!valid(item.dice)) return '';
      const guess = item.guess;
      return (
        describe(item.dice) +
        (guess?.number ? ' · ' + (guess.side === 'small' ? 'Nhỏ' : 'Lớn') + ' ' + guess.number : '')
      );
    }
    const old = ['Anh đào', 'Táo', 'Cam', 'Dưa hấu', 'Chuông', 'Ngôi sao', 'Số 7', 'BAR'];
    return (
      old[[7, 0, 3, 5, 1, 4, 2, 0, 1, 4, 2, 0, 6, 3, 1, 0, 5, 2, 4, 0, 2, 1, 3, 0][item.dice[0]]] || ''
    );
  }
  const validGuess = (g) =>
    !!g &&
    (g.side === 'pay'
      ? g.number === 0
      : ['small', 'big'].includes(g.side) && Number.isInteger(g.number) && g.number >= 1 && g.number <= 13);
  function multiplier({ side, number }) {
    if (side === 'pay') return 1;
    return (side === 'small' ? number < 7 : number > 7) ? 2 : 0;
  }
  return { version, keys, spots, ring, draw, valid, rates, describe, history, validGuess, multiplier };
})();
if (typeof module !== 'undefined') module.exports = BassRules;
