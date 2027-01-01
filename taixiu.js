'use strict';

// Practice and live results use the same 39 net rates. The practice picker owns
// a private copy of three faces and never creates a wager or calls finish().
const TaiXiu = ((cards) => {
  const names = ['Cơ bản', 'Tổng', 'Đôi', 'Bộ ba', 'Mặt số'];
  function results(dice) {
    if (!cards.validResult('taixiu', dice)) return null;
    const groups = names.map(() => []);
    const hits = [];
    const sum = dice.reduce((a,b) => a+b, 0);
    const rates = cards.betRates('taixiu', dice);
    for (const [i, rate] of rates.entries()) {
      if (rate <= 0) continue;
      const spot = cards.spots.taixiu[i];
      const group = spot.group || 0;
      const sources = [0,1,2].filter(j => group < 2 || dice[j] === spot.face);
      const hit = {i, rate, name:spot.name, sources};
      groups[group].push(hit);
      hits.push(hit);
    }
    return {groups, hits, sum, rates};
  }

  // Route the threads behind the labels. One junction combines all dice for
  // sum and parity; specific faces and pairs keep their own paths.
  let observer;
  function connect(main, report, group) {
    const arena = main.querySelector('.felt');
    observer?.disconnect();
    arena.querySelector('.tx-links')?.remove();
    if (!report.groups[group]?.length) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','tx-links');
    arena.append(svg);
    let shape = '';
    const draw = () => {
      const bounds = svg.getBoundingClientRect();
      const dice = [...arena.querySelectorAll('.die')];
      const chips = report.groups[group].map(hit => ({
        hit, tile:arena.querySelector('.bet-tile[data-i="'+hit.i+'"]')
      }));
      if (dice.length !== 3 || !bounds.width || chips.some(c => !c.tile)) return;
      const horizontal = matchMedia('(min-width:541px) and (max-height:540px)').matches;
      function point(el, start) {
        const box = el.getBoundingClientRect();
        const x = box.left - bounds.left, y = box.top - bounds.top;
        if (horizontal) return start ? [x + box.width/2, y] : [x, y + box.height/2];
        return [x + box.width/2, y + (start ? box.height : 0)];
      }
      const paths = [];
      function path(a,b) {
        const [x,y] = a, [u,v] = b;
        const mid = horizontal ? [(x+u)/2, y, (x+u)/2, v] : [x,(y+v)/2,u,(y+v)/2];
        paths.push(`<path pathLength="1" d="M${x} ${y} C${mid.join(' ')} ${u} ${v}"/>`);
      }
      const start = dice.map(d => point(d,true));
      if (horizontal) {
        // The dice are side by side in landscape. Exit above the row so
        // lines from the first two dice do not cross the faces to their right.
        const top = Math.min(...start.map(p => p[1])) - 12;
        const right = point(chips[0].tile,false)[0];
        const bend = (right + start[2][0] + dice[2].offsetWidth/2) / 2;
        start.forEach(([x,y], i) => {
          if (!chips.some(c => c.hit.sources.includes(i))) return;
          const lane = top - (2-i)*5;
          paths.push(`<path pathLength="1" d="M${x} ${y} Q${x} ${lane} ${x+12} ${lane} H${bend}"/>`);
          start[i] = [bend,lane];
        });
      }
      if (group <= 1) {
        const [x,y] = start[1];
        const [u,v] = point(chips[0].tile,false);
        const hub = horizontal ? [x + Math.min(16,(u-x)/2),y+8] : [x,y+(v-y)*.32];
        start.forEach(p => path(p,hub));
        chips.forEach(c => path(hub,point(c.tile,false)));
      } else {
        for (const {hit,tile} of chips) for (const i of hit.sources) path(start[i],point(tile,false));
      }
      const next = paths.join('');
      if (shape !== next) {
        svg.innerHTML = next;
        shape = next;
      }
    };
    draw();
    if (profile.motion && !online?.resumed) svg.classList.add('tx-flow');
    observer = new ResizeObserver((_, current) => svg.isConnected ? draw() : current.disconnect());
    observer.observe(arena);
    observer.observe(arena.querySelector('.bet-grid'));
  }

  function list(report) {
    return report.groups.map((hits,i) => {
      const pieces = hits.map(hit =>
        `<span class="tx-hit">${hit.name} <b>×${hit.rate}</b></span>`).join('');
      return `<div class="tx-row ${hits.length ? 'has-hits' : ''}">
        <strong>${names[i]} <i aria-label="${hits.length} cửa trúng">${hits.length}</i></strong>
        <div>${pieces || '<small>Không trúng</small>'}</div>
      </div>`;
    }).join('');
  }

  function open(cube) {
    const dice = game?.dice?.slice() ?? [5,5,5];
    const picker = dice.map((_,i) =>
      `<div class="tx-pick" role="group" aria-label="Viên ${i+1}">
        <b>Viên ${i+1}</b>
        ${[1,2,3,4,5,6].map(n=>`<button type="button" data-index="${i}" data-face="${n}"
            aria-label="Viên ${i+1}, mặt ${n}">${n}</button>`).join('')}
      </div>`).join('');
    if (dialog.open) dialog.close();
    popup('Bàn thử Tài xỉu',`<div class="tx-lab">
      <div class="tx-demo">
        <div class="taixiu"><div class="dice-tray"></div></div>
        <div class="tx-outcome"></div>
        <div class="tx-picker">${picker}</div>
      </div>
      <div class="tx-report" role="status">
        <div class="tx-caption"><strong></strong><span>Không tính xu</span></div>
        <div class="tx-groups"></div>
      </div>
      <div class="tx-examples">
        <button type="button" data-example="235">Khác mặt</button>
        <button type="button" data-example="442">Một đôi</button>
        <button type="button" data-example="555">Bộ ba 5</button>
      </div>
    </div>`, 'tx-dialog');
    const lab = dialog.querySelector('.tx-lab');
    const tray = lab.querySelector('.dice-tray');
    const buttons = lab.querySelectorAll('[data-face]');
    function update() {
      const report = results(dice);
      for (const el of buttons) el.setAttribute('aria-pressed', dice[el.dataset.index] === +el.dataset.face);
      for (const el of lab.querySelectorAll('[data-example]'))
        el.setAttribute('aria-pressed', el.dataset.example === dice.join(''));
      const current = [...tray.children];
      dice.forEach((n,i) => {
        if (current[i]?.dataset.face === String(n)) return;
        if (current[i]) current[i].outerHTML = cube(n,i);
        else tray.insertAdjacentHTML('beforeend',cube(n,i));
        const die = tray.children[i];
        die.dataset.face = n;
        if (current[i] && profile.motion) die.classList.add('tx-changing');
      });
      const sum = report.sum;
      lab.querySelector('.tx-outcome').textContent =
        (sum >= 11 ? 'Tài' : 'Xỉu') + ' · ' + sum + ' điểm · ' + (sum % 2 ? 'Lẻ' : 'Chẵn');
      lab.querySelector('.tx-caption strong').textContent = report.hits.length + ' cửa trúng';
      lab.querySelector('.tx-groups').innerHTML = list(report);
    }
    lab.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target) return;
      if (target.dataset.example) dice.splice(0,3,...Array.from(target.dataset.example, Number));
      else dice[+target.dataset.index] = +target.dataset.face;
      sound('tap');
      update();
    });
    update();
  }
  return {results, connect, open, list};
})(typeof module === 'undefined' ? Cards : require('./games'));
if (typeof module !== 'undefined') module.exports = TaiXiu;
