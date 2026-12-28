'use strict';

const sky = document.querySelector('.sky');
for (let i = 0; i < 56; i++) {
  const star = document.createElement('i');
  star.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 98}%;--delay:${-Math.random() * 9}s;--size:${1 + Math.random() * 3}px`;
  sky.append(star);
}
function playMoveSound() {
  if (game.id === 'poker') sound(game.turn === 2 || game.paid.some(Boolean) ? 'chips' : 'card');
  else if (game.id !== 'tienlen' || game.table) sound('card');
  else sound('tap');
  if (!game.turn) sound('turn');
}

function tablePositions() {
  const pos = new Map();
  if (profile.motion) {
    main.querySelectorAll('.hand .card[aria-label], .seat').forEach((el) => {
      const key = el.dataset.seat ?? el.getAttribute('aria-label');
      pos.set(key, el.getBoundingClientRect());
    });
  }
  return pos;
}
function animateTable(previous, initial) {
  if (!profile.motion) return;
  const felt = main.querySelector('.felt').getBoundingClientRect();
  main.querySelectorAll('.hand').forEach((hand, row) => {
    [...hand.children].forEach((el, i) => {
      if (el.classList.contains('empty')) return;
      const r = el.getBoundingClientRect();
      const name = el.getAttribute('aria-label');
      const from = previous.get(name);
      if (initial) {
        const dx = felt.x + felt.width * 0.5 - r.x - r.width / 2;
        const dy = felt.y + felt.height * 0.45 - r.y - r.height / 2;
        el.animate(
          [
            { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.48) rotate(-22deg)` },
            { opacity: 1, offset: 0.3 },
            { transform: 'none' },
          ],
          {
            duration: 320,
            easing: 'cubic-bezier(.15,.74,.35,1)',
            delay: row * 65 + i * 32,
            fill: 'backwards',
          }
        );
        return;
      }
      // Follow a played card from the previous hand, or from its owner's seat.
      const source = from || (hand.closest('.middle') && previous.get(String(game.owner)));
      if (!source || name === 'Bài úp') return;
      const x = source.x - r.x,
        y = source.y - r.y;
      if (Math.abs(x) + Math.abs(y) < 4) return;
      el.classList.remove('revealed');
      el.animate(
        [
          { transform: `translate(${x}px,${y}px) rotate(${Math.sign(x) * 9}deg) scale(${from ? 1 : 0.4})` },
          { transform: 'none' },
        ],
        { duration: 290, easing: 'cubic-bezier(.2,.8,.3,1)' }
      );
    });
  });
  if (game.turn === -1 && game.delta > 0) celebrate();
}

function celebrate() {
  if (!profile.motion || document.hidden) return;
  const colors = ['#ffce41', '#f95e97', '#7adeff', '#fff6ba', '#63ffbc', '#aa77ff'];
  const burst = document.createElement('div');
  burst.className = 'confetti';
  burst.setAttribute('aria-hidden', 'true');
  document.body.append(burst);
  for (let i = 0; i < 68; i++) {
    const bit = document.createElement('i');
    const dir = i % 2 ? 1 : -1;
    const dx = dir * (5 + Math.random() * 45);
    const height = 15 + Math.random() * 65;
    bit.style.cssText = `background:${colors[i % colors.length]};left:${dir > 0 ? 8 : 92}%;bottom:10%`;
    burst.append(bit);
    bit.animate(
      Array.from({ length: 26 }, (_, frame) => {
        const t = frame / 25;
        return {
          transform: `translate(${dx * t}vw,${height * 4 * t * (t - 1) + t * 18}vh) rotateX(${t * 980}deg) rotateZ(${dir * t * 760}deg)`,
        };
      }),
      { duration: 1300 + Math.random() * 700, delay: Math.random() * 220, fill: 'forwards' }
    );
  }
  setTimeout(() => burst.remove(), 2300);
}
