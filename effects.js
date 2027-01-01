'use strict';

const sky = document.querySelector('.sky');
for (let i = 0; i < 56; i++) {
  const star = document.createElement('i');
  star.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 98}%;--delay:${-Math.random() * 9}s;--size:${1 + Math.random() * 3}px`;
  sky.append(star);
}

// Read the visible table before each redraw. Hidden cards are identified by
// position, never by the value of a card that the player is not allowed to see.
const tableFX = (() => {
  const animations = new Set();
  const sounds = new Set();
  let layer,
    finishAt = 0,
    rate = 1;

  function decor() {
    return `<div class="rail" aria-hidden="true"></div>
      <div class="cloth" aria-hidden="true"></div>
      <div class="shoe" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="bank" aria-hidden="true"></div>
      <div class="motion-layer" inert aria-hidden="true"></div>`;
  }

  function stop() {
    clearVictory();
    for (const anim of animations) anim.cancel();
    animations.clear();
    for (const timer of sounds) clearTimeout(timer);
    sounds.clear();
    layer?.replaceChildren();
    layer = null;
    finishAt = 0;
  }

  // The browser owns interpolation. All effects from one render share one
  // clock and can be interrupted by input, a new online state or navigation.
  function animate(node, frames, ms, delay = 0, easing = 'linear') {
    const animation = node.animate(frames, {
      duration: Math.max(1, ms * rate),
      delay: delay * rate,
      fill: 'backwards',
      easing,
    });
    animations.add(animation);
    animation.onfinish = () => animations.delete(animation);
    return animation;
  }
  function cue(kind, time = 0) {
    if (!time) return sound(kind);
    const timer = setTimeout(() => {
      sounds.delete(timer);
      sound(kind);
    }, time * rate);
    sounds.add(timer);
  }
  function coverUntil(node, time, fade = 0) {
    if (!node || time <= 0) return;
    if (fade) animate(node, [{ opacity: 0 }, { opacity: 1 }], fade, time);
    else animate(node, [{ opacity: 0 }, { opacity: 0 }], time);
  }
  function measure(el, bounds) {
    const rect = el.getBoundingClientRect();
    const angle = parseFloat(getComputedStyle(el).rotate) || 0;
    return {
      el,
      x: rect.left + rect.width / 2 - bounds.left,
      y: rect.top + rect.height / 2 - bounds.top,
      w: parseFloat(getComputedStyle(el).width),
      angle,
    };
  }
  function layout() {
    const table = main.querySelector('.felt');
    const bounds = table.getBoundingClientRect();
    const at = (el) => measure(el, bounds);
    const pot = table.querySelector('.pot[data-round]');
    const seats = [...table.querySelectorAll('.seat')].map((el) => [el.dataset.seat, at(el)]);
    const slots = new Map(),
      faces = new Map(),
      pile = [];
    const classic = table.classList.contains('classic-felt');
    for (const hand of table.querySelectorAll(classic ? '[data-fx-zone]' : '.hand, .mini')) {
      if (!hand.offsetWidth) continue;
      const seat = classic ? hand.dataset.fxZone : hand.closest('.spot, .bot, .own')?.querySelector('.seat')?.dataset.seat;
      const zone = seat ?? (hand.classList.contains('board') ? 'board' : 'pile');
      [...hand.children].forEach((el, i) => {
        if (el.classList.contains('empty')) return;
        const id = el.dataset.value;
        const item = { ...at(el), id, zone, i, key: zone + '/' + i };
        slots.set(item.key, item);
        if (id !== undefined) faces.set(id, item);
        if (zone === 'pile') pile.push(item);
      });
    }
    return {
      slots,
      faces,
      pile,
      seats: new Map(seats),
      shoe: at(table.querySelector('.shoe')),
      bank: at(table.querySelector('.bank')),
      // The room referee may deliver the closing call and the next street together.
      street: Number(pot?.dataset.round),
      done: pot?.dataset.done === 'true',
      potCenter: pot && at(pot.querySelector('.stake')),
      committed: pot && new Map([...table.querySelectorAll('[data-committed]')]
        .map(el => [el.dataset.committed,at(el)])),
      pot: Number(table.querySelector('.stake')?.dataset.amount),
      active: table.querySelector('.seat.current')?.dataset.seat,
    };
  }
  function capture(initial) {
    stop();
    if (!initial && profile.motion && !document.hidden && main.querySelector('.felt')) return layout();
  }

  // Model a card as two printed faces and a thin paper edge. The shadow stays
  // on the felt, contracting when the card turns edge-on and softening as it rises.
  function flight(target, frames, delay, { discard = false, inPlace = false } = {}) {
    const { el, w, x, y, angle } = target;
    const last = frames.at(-1).t;
    const sleeve = document.createElement('div');
    sleeve.className = 'flight';
    sleeve.style.cssText = `--cw:${w}px;left:${x - w / 2}px;top:${y - w * 0.7025}px`;
    const face = el.className.replace('winner', '');
    sleeve.innerHTML = `<div class="cast"></div><div class="paper">
      <div class="card back reverse"></div>
      ${target.id === undefined ? '' : `<div class="${face} obverse"><i class="reflection"></i>${el.innerHTML}</div>`}
    </div>`;
    layer.append(sleeve);
    const paper = sleeve.querySelector('.paper');
    const cast = sleeve.querySelector('.cast');
    const poses = [],
      shadows = [];
    for (const { t, dx = 0, dy = 0, z = 0, yaw = 0, pitch = 0, roll = 0, size = 1 } of frames) {
      const offset = t / last;
      const height = z * w;
      const edge = Math.abs(Math.cos((yaw * Math.PI) / 180));
      const rotation = angle + roll;
      const at = `translate3d(${dx}px,${dy}px,0) perspective(${w * 6}px) translateZ(${height}px) rotateZ(${rotation}deg)`;
      poses.push({ offset, transform: `${at} rotateX(${pitch}deg) rotateY(${yaw}deg) scale(${size})` });
      shadows.push({
        offset,
        opacity: 0.52 - 0.3 * z,
        transform: `translate(${dx + height * 0.23}px,${dy + height * 0.48 + w * 0.038}px) rotate(${rotation}deg) scale(${size * (0.19 + 0.81 * edge)},${size})`,
      });
    }
    animate(paper, poses, last, delay);
    animate(cast, shadows, last, delay);
    const glare = sleeve.querySelector('.reflection');
    if (glare)
      animate(
        glare,
        [{ transform: 'translateX(-130%)' }, { transform: 'translateX(130%)' }],
        Math.min(last, 260),
        delay + Math.max(0, last - 260)
      );
    if (!discard) coverUntil(el, delay + last);
    const fade = discard
      ? [{ opacity: 1 }, { opacity: 1, offset: 0.54 }, { opacity: 0 }]
      : [{ opacity: delay && !inPlace ? 0 : 1 }, { opacity: 1, offset: 0.015 }, { opacity: 1 }];
    const visible = animate(sleeve, fade, last, delay);
    visible.addEventListener('finish', () => sleeve.remove());
    return delay + last;
  }
  function flip(frames, at, duration) {
    // A corner lifts, rotates through the vertical and settles flat with a small rebound.
    const keys = [
      [0, 180, 0, 0, 0],
      [0.18, 158, 0.19, -7, -4],
      [0.35, 122, 0.45, -10, -6],
      [0.5, 90, 0.59, -8, -4],
      [0.68, 44, 0.45, -4, 2],
      [0.88, 5, 0.07, 2, 1],
      [0.94, -1, 0.018, 0, -0.4],
      [1, 0, 0, 0, 0],
    ];
    for (const [p, yaw, z, pitch, roll] of keys) {
      frames.push({ t: at + duration * p, yaw, z, pitch, roll, dx: -z * 11, dy: -z * 16 });
    }
  }
  function deal(item, shoe, delay, revealAt, travel = 310, turn = 420) {
    const dx = shoe.x - item.x,
      dy = shoe.y - item.y;
    const roll = shoe.angle - item.angle;
    const size = shoe.w / item.w;
    const frames = [
      { t: 0, dx, dy, yaw: 180, size, roll, z: 0.04 },
      {
        t: travel * 0.18,
        dx: dx * 0.79,
        dy: dy * 0.78 - 9,
        yaw: 180,
        size: 1 + (size - 1) * 0.77,
        roll: roll + 10,
        z: 0.22,
        pitch: -8,
      },
      {
        t: travel * 0.48,
        dx: dx * 0.32,
        dy: dy * 0.31 - 12,
        yaw: 180,
        size: 1 + (size - 1) * 0.31,
        roll: roll * 0.55 - 8,
        z: 0.32,
        pitch: -9,
      },
      { t: travel * 0.79, dx: dx * 0.033, dy: dy * 0.027 - 2, yaw: 180, roll: -3, z: 0.04, pitch: -1 },
      { t: travel, yaw: 180 },
    ];
    if (item.id !== undefined) flip(frames, Math.max(travel, revealAt - delay), turn);
    return flight(item, frames, delay);
  }
  function toss(item, source) {
    const dx = source.x - item.x,
      dy = source.y - item.y;
    const hidden = source.id === undefined;
    return flight(
      item,
      [
        {
          t: 0,
          dx,
          dy,
          yaw: hidden ? 180 : 0,
          size: Math.min(1, source.w / item.w),
          roll: source.angle - item.angle,
        },
        {
          t: 90,
          dx: dx * 0.68,
          dy: dy * 0.66 - 9,
          z: 0.34,
          pitch: 12,
          roll: -10,
          yaw: hidden ? 136 : 0,
          size: hidden ? 0.74 : 1,
        },
        { t: 173, dx: dx * 0.24, dy: dy * 0.19 - 10, z: 0.45, pitch: -6, roll: 7, yaw: hidden ? 45 : 0 },
        { t: 275, dx: dx * -0.018, dy: dy * -0.018, z: 0.03, roll: 1.4 },
        { t: 347 },
      ],
      item.i * 29
    );
  }
  function slide(item, source) {
    const x = source.x - item.x,
      y = source.y - item.y;
    if (Math.hypot(x, y) < 1 && source.angle === item.angle) return;
    animate(
      item.el,
      [
        {
          transform: `translate(${x}px,${y}px) rotate(${source.angle - item.angle}deg) scale(${source.w / item.w})`,
        },
        { transform: 'none' },
      ],
      245,
      0,
      'cubic-bezier(.2,.78,.25,1)'
    );
  }
  function reorder(cards) {
    const hand = main.querySelector('.own .hand');
    const nodes = new Map([...hand.children].map((el) => [+el.dataset.c, el]));
    const before = capture(false);
    hand.append(...cards.map((c) => nodes.get(c)));
    if (!before || !Element.prototype.animate) return;
    const after = layout();
    for (const [id, item] of after.faces) {
      if (item.zone === '0') slide(item, before.faces.get(id));
    }
  }
  function discardPile(before, now) {
    if (!before.pile.length || now.pile[0]?.id === before.pile[0].id) return;
    for (const old of before.pile) {
      const dx = now.shoe.x - old.x,
        dy = now.shoe.y - old.y;
      flight(
        old,
        [
          { t: 0 },
          { t: 90, dx: dx * 0.24, dy: dy * 0.2 - 5, yaw: 28, roll: -7 },
          { t: 275, dx, dy, size: 0.55, roll: -18, yaw: 180 },
        ],
        old.i * 8,
        { discard: true }
      );
    }
  }
  function opening(now) {
    const long = game.id === 'tienlen' || !!main.querySelector('.classic-felt');
    let duration = 0;
    for (const item of now.slots.values()) {
      const pos = Number(item.zone);
      const seats = game.hands.length;
      const delay = long ? item.i * 46 + (pos ? (pos - 1) * 12 : 35) :
        (seats * item.i + (pos ? pos - 1 : seats - 1)) * Math.min(120, 310 / seats);
      const reveal = long ? 655 + 28 * item.i : Math.max(delay + 280, 495 + item.i * 170 + (pos ? 0 : 80));
      duration = Math.max(duration, deal(item, now.shoe, delay, reveal, long ? 245 : 310, long ? 295 : 425));
    }
    const count = long ? 7 : 4;
    for (let i = 0; i < count; i++) cue('slide', i * (long ? 90 : 120));
    if (long) coverUntil(main.querySelector('.lead'), 780, 145);
    if (now.faces.size) cue('flip', long ? 787 : 690);
    if (long) {
      animate(now.shoe.el, [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], 780);
    }
    return duration;
  }
  function transition(before, now) {
    let duration = 0,
      flips = 0,
      draws = 0,
      played = false;
    const runout = [...now.slots.values()].filter(
      (c) => c.zone === 'board' && !before.slots.has(c.key)
    ).length;
    discardPile(before, now);
    for (const item of now.slots.values()) {
      const slot = before.slots.get(item.key);
      const old = item.id === undefined ? slot : before.faces.get(item.id);
      if ((item.zone === 'pile' || item.zone.startsWith('trick')) && old?.zone !== item.zone) {
        const owner = String(item.zone.startsWith('trick') ? Number(item.zone.slice(5).split('-')[0]) : game.owner ?? before.active);
        const source = old || before.slots.get(owner + '/2') || before.seats.get(owner);
        if (source) duration = Math.max(duration, toss(item, source));
        played = true;
      } else if (old) {
        slide(item, old);
      } else if (slot && slot.id === undefined) {
        // Showdown. Keep the backs on display until any remaining board cards have landed.
        const frames = [];
        flip(frames, 0, 520);
        const delay = (runout ? 760 + 102 * runout : 50) + flips++ * 152;
        duration = Math.max(duration, flight(item, frames, delay, { inPlace: true }));
        cue('flip', delay + 155);
      } else {
        const board = item.zone === 'board';
        const delay = draws++ * 102;
        const reveal = board ? 410 + delay : delay + 290;
        duration = Math.max(duration, deal(item, now.shoe, delay, reveal, 270, 385));
        cue('slide', delay);
        if (item.id !== undefined) cue('flip', reveal + 110);
      }
    }
    if (played) cue('card', 115);
    if (game.id === 'poker' && before.committed && !before.done) {
      const added = now.pot > before.pot;
      if (now.street > before.street || now.done) {
        const contributions = before.committed;
        if (added && !contributions.has(before.active))
          contributions.set(before.active, before.seats.get(before.active));
        let delay = 0;
        for (const from of contributions.values()) {
          chips(from, now.potCenter, delay, 3);
          duration = Math.max(duration, delay + 530);
          delay += 54;
        }
        if (delay) cue('chips', 210);
      } else if (added) {
        chips(before.seats.get(before.active), now.committed.get(before.active) || now.potCenter, 0, 3);
        cue('chips', 155);
        duration = Math.max(530, duration);
      }
    }
    if (!duration && game.turn !== -1) cue('tap');
    return duration;
  }

  function chips(start, end, delay, count) {
    if (!start || !end || !end.w || !start.w) return;
    for (let i = 0; i < count; i++) {
      const chip = document.createElement('i');
      chip.className = 'flying-chip';
      chip.textContent = '♠';
      const n = i - (count - 1) / 2;
      chip.style.cssText = `left:${start.x}px;top:${start.y}px;--chip:${['#be2129', '#006854', '#182d69'][i % 3]}`;
      layer.append(chip);
      const x = end.x - start.x,
        y = end.y - start.y;
      const move = animate(
        chip,
        [
          { transform: 'translate(-50%,-50%) scale(.45)', opacity: 0 },
          {
            transform: `translate(-50%,-50%) translate(${x * 0.2 + n * 5}px,${y * 0.2 - 18}px) rotateX(32deg)`,
            opacity: 1,
            offset: 0.19,
          },
          {
            transform: `translate(-50%,-50%) translate(${x * 0.65 + n * 13}px,${y * 0.65 - 30}px) rotateX(49deg) rotate(105deg)`,
            opacity: 1,
            offset: 0.56,
          },
          {
            transform: `translate(-50%,-50%) translate(${x + n * 3}px,${y}px) rotateX(25deg) rotate(170deg) scale(.7)`,
            opacity: 0,
          },
        ],
        440,
        delay + i * 43
      );
      move.addEventListener('finish', () => chip.remove());
    }
  }
  function finish(now, delay) {
    const won = game.delta > 0;
    // The wallet is already saved. Wait for the reveal to show the new amount.
    const amount = header.querySelector('.balance b');
    if (amount && game.delta) {
      if (delay) {
        amount.dataset.previous = money(profile.coins - game.delta);
        const conceal = { color: 'transparent', '--prior': '1' };
        animate(amount, [conceal, conceal], delay);
      }
      animate(amount, [{ scale: 1 }, { scale: 1.14, offset: 0.4 }, { scale: 1 }], 345, delay + 55);
    }
    const winners = game.winners ?? (game.deltas ? game.deltas.flatMap((n, i) => n > 0 ? [i] : []) : game.delta ? [won ? 0 : 1] : []);
    for (const winner of winners) {
      const seat = now.seats.get(String(winner));
      if (!seat) continue;
      chips(now.potCenter || now.bank, seat, delay, winner === 0 ? 7 : 4);
      animate(seat.el, [{ scale: 1 }, { scale: 1.08, offset: 0.45 }, { scale: 1 }], 435, delay + 280);
    }
    if (won) celebrate(delay * rate);
    for (const el of main.querySelectorAll('.winner')) {
      animate(
        el,
        [
          { translate: '0 0', boxShadow: 'var(--paper-shadow)' },
          { translate: '0 -6%', boxShadow: '0 0 0 3px #fff8c2,0 0 25px #ffbd00', offset: 0.58 },
          { translate: '0 0', boxShadow: getComputedStyle(el).boxShadow },
        ],
        440,
        delay,
        'ease-out'
      );
    }
    animate(
      main.querySelector('.result'),
      [
        { transform: 'translateY(10px) scale(.88)', opacity: 0 },
        { transform: 'translateY(-2px) scale(1.035)', opacity: 1, offset: 0.7 },
        { transform: 'none', opacity: 1 },
      ],
      360,
      delay
    );
    if (delay)
      animate(main.querySelector('.actions'), [{ visibility: 'hidden' }, { visibility: 'hidden' }], delay);
    coverUntil(main.querySelector('.details'), delay, 180);
    coverUntil(main.querySelector('.actions'), delay, 180);
  }
  function play(before, initial) {
    const done = game.turn === -1;
    const result = game.delta > 0 ? 'win' : game.delta < 0 ? 'lose' : 'tap';
    if (document.hidden) return;
    if (!profile.motion || !Element.prototype.animate || (!initial && !before)) {
      sound(done ? result : initial ? 'deal' : game.id === 'poker' ? 'chips' : 'card');
      if(done&&game.delta>0)sound('collect');
      return;
    }
    layer = main.querySelector('.motion-layer');
    rate = profile.fast ? 0.53 : 1;
    const now = layout();
    const length = initial ? opening(now) : transition(before, now);
    finishAt = performance.now() + length * rate;
    if (length > 0 && game.id !== 'tienlen' && (initial || now.faces.size !== before?.faces.size)) {
      for (const el of main.querySelectorAll(game.id === 'poker' ? '.hand-label b' : '.seat small, .xi-score')) {
        coverUntil(el, Math.max(0, length - 120), 140);
      }
      if (done) {
        for (const el of main.querySelectorAll('.hand-label small')) coverUntil(el, length, 140);
      }
    }
    if (done) {
      finish(now, length);
      cue(result, length + 30);
      if(game.delta>0)cue('collect',length+280);
    } else if (game.turn === 0 && before?.active !== '0') cue('turn', length);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  window.addEventListener('resize', stop);
  return {
    capture,
    reorder,
    play,
    decor,
    stop,
    skip: stop,
    remaining: () => Math.max(0, finishAt - performance.now()),
  };
})();

// Keep the celebration outside the felt so its edges never clip the fireworks.
let victory;
function clearVictory() {
  if (!victory) return;
  clearTimeout(victory.timer);
  if (victory.frame) cancelAnimationFrame(victory.frame);
  victory.node.remove();
  victory = null;
}

function celebrate(delay = 0) {
  clearVictory();
  if (!profile.motion || document.hidden || !(game.delta > 0)) return;
  const amount = signed(game.delta) + ' ' + (online ? roomUnit(game.id) : 'xu');
  const big = game.delta >= 5 * game.stake;
  const speed = profile.fast ? .6 : 1;
  const duration = big ? 3000 : 2350;
  const node = document.createElement('div');
  node.className = 'victory' + (big ? ' grand' : '');
  node.setAttribute('aria-hidden', 'true');
  node.style.setProperty('--show', duration * speed + 'ms');
  node.innerHTML = `<canvas></canvas><div class="victory-badge">
    <svg viewBox="0 0 120 60" fill="currentColor">
      <path d="M15 47 6 12l29 19L60 5l25 26 29-19-9 35zM16 51h88v6H16z"/>
      <circle cx="6" cy="11" r="5"/><circle cx="114" cy="11" r="5"/>
      <path fill="#bc4b20" d="m60 19 9 13-9 10-9-10z"/>
    </svg>
    <strong>${big ? 'Thắng lớn!' : 'Chiến thắng!'}</strong>
    <b>${amount}</b></div>`;
  const effect = victory = { node };
  effect.timer = setTimeout(() => {
    if (document.hidden || !profile.motion) return clearVictory();
    document.body.append(node);
    effect.timer = setTimeout(clearVictory, duration * speed + 50);
    victoryParticles(effect, big, speed, duration);
  }, delay);
}

function victoryParticles(effect, big, speed, duration) {
  const canvas = effect.node.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = innerWidth, h = innerHeight;
  const scale = Math.min(1.5, devicePixelRatio, 1600 / Math.max(w, h));
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.scale(scale, scale);
  const size = Math.min(w, h);
  const colors = ['#ffcb49', '#fff1ac', '#73ffdc', '#ff88ad', '#b39dff'];
  const particles = [];
  const tau = 2 * Math.PI;
  // Each firework fans out from a single origin, slows and falls under gravity.
  const bursts = [[.19,.28,0], [.81,.22,190], [.5,.14,510]];
  if (big) bursts.push([.13,.53,880], [.89,.49,1120]);
  for (const [x,y,start] of bursts) {
    for (let i = 0; i < 48; i++) {
      const angle = tau * i / 48;
      const radius = size * (.13 + Math.random() * .22);
      particles.push({ x: x*w, y: y*h, start, life: 820 + Math.random()*500,
        vx: Math.cos(angle)*radius, vy: Math.sin(angle)*radius,
        color: colors[i % 3 ? Math.floor(start/180) % colors.length : 1] });
    }
  }
  const count = (w < 600 ? 46 : 78) * (big ? 1.5 : 1);
  for (let i = 0; i < count; i++) {
    const side = i % 2;
    particles.push({ x: side ? w : 0, y: h * .84, start: Math.random() * (big ? 950 : 450),
      life: 1300 + 570 * Math.random(), vx: (side ? -1 : 1) * w * (.12 + Math.random() * .87),
      vy: -h * (1.55 + Math.random()*2.4), spin: Math.random()*tau,
      color: colors[i % colors.length], coin: i % 3 === 0, radius: 5 + Math.random()*6 });
  }
  const start = performance.now();
  function draw(now) {
    const elapsed = (now - start) / speed;
    if (elapsed >= duration) return clearVictory();
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) {
      const t = (elapsed - p.start) / p.life;
      if (t < 0 || t >= 1) continue;
      ctx.globalAlpha = Math.min(1, (1-t)*4, (duration-elapsed)/220);
      if (p.spin === undefined) {
        const r = 1 - (1-t)**3;
        const x = p.x + r*p.vx, y = p.y + r*p.vy + size*.17*t*t;
        ctx.beginPath();
        ctx.moveTo(x - p.vx*.16*(1-t), y - p.vy*.16*(1-t) - size*.012*t);
        ctx.lineTo(x, y);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5 - t*2;
        ctx.stroke();
        ctx.fillStyle = '#fffde3';
        ctx.fillRect(x-1, y-1, 2, 2);
        continue;
      }
      ctx.save();
      ctx.translate(p.x + t*p.vx, p.y + p.vy*t*(1-t) + h*.25*t*t);
      ctx.rotate(p.spin + t*9);
      ctx.scale(.15 + .85*Math.abs(Math.cos(p.spin + t*14)), 1);
      if (p.coin) {
        ctx.beginPath();
        ctx.arc(0,0,p.radius,0,tau);
        ctx.fillStyle = '#ffb71d';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fff3a3';
        ctx.stroke();
        ctx.fillStyle = '#c8730b';
        ctx.fillRect(-1.6,-p.radius/2,3.2,p.radius);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-3,-6,6,12);
      }
      ctx.restore();
    }
    effect.frame = requestAnimationFrame(draw);
  }
  effect.frame = requestAnimationFrame(draw);
}
