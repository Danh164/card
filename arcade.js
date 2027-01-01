'use strict';

// The referee has already drawn one outcome. Only presentation changes during a round.
const arcade = (() => {
  const silks = ['#ee3651', '#2180fa', '#e28b0a', '#0aaf79', '#964bee', '#ed4d99'];
  const coats = ['#ae4e23', '#49302b', '#efa84f', '#f1e0cf', '#653021', '#bc6b33'];
  const bib = (n) => `<span class="bib" style="--silk:${silks[n - 1]}">${n}</span>`;
  // Each leg pivots at the shoulder or hip, with a second hinge at the knee.
  function leg(front, far) {
    return `<g transform="translate(${front ? 79 : 38} 51)" fill="${far ? '#442422' : 'var(--coat)'}">
      <g class="leg ${front ? 'fore' : 'hind'} ${far ? 'far' : ''}">
        <path d="M-7 -3Q-10 6 -3 20L2 20Q7 4 8 -3Z"/>
        <g class="shin"><path d="M-3 16L3 17L2 35L-2 35Z"/><path fill="#fff2d9" d="M-2 28H2V34H-2Z"/>
          <path d="M-3 33H2L6 37H-3Z" fill="#221b27"/></g>
      </g></g>`;
  }
  function runner(i) {
    return `<svg class="runner" viewBox="0 0 130 94" aria-hidden="true" style="--coat:${coats[i]};--silk:${silks[i]};--phase:${-i * 0.09}s">
      <ellipse cx="59" cy="89" rx="43" ry="4" fill="#05271b66"/>
      <g class="stride" stroke="#311928" stroke-width="1.6" stroke-linejoin="round">
      ${leg(false, true)}${leg(true, true)}
      <path fill="#241923" d="M32 44C16 23 10 47 0 36Q3 50 19 47L8 54Q20 54 32 44"/>
      <path fill="#301927" d="M65 45L78 28L77 32Q94 19 106 26L94 40Z"/>
      <path fill="var(--coat)" d="M24 51Q21 32 46 35Q64 41 79 34L98 25L107 35Q95 36 90 51Q87 69 61 64L43 61Q25 65 24 51"/>
      <path stroke="none" fill="#2811184d" d="M28 49Q58 65 84 51Q80 68 43 60Q31 62 28 49"/>
      ${leg(false, false)}${leg(true, false)}
      <path fill="var(--coat)" d="M96 31L96 20L104 25L111 20L111 26L126 38L122 45L109 39Q99 43 96 31"/>
      <path fill="#29202b" d="M104 26L112 28L117 34Z"/>
      <circle cx="109" cy="31" r="1.6" fill="#fff" stroke="none"/>
      <path d="M104 25L113 39L87 36M117 42L121 35" fill="none" stroke="#ffe5a6" stroke-width="2.4"/>
      <path d="M42 36Q55 39 68 36L65 55H44Z" fill="var(--silk)" stroke="white" stroke-width="2.4"/>
      <g class="jockey">
        <path d="M49 28Q52 12 73 12L80 21L60 32Z" fill="var(--silk)"/>
        <path d="M69 15L72 28L88 34" stroke="white" stroke-width="6" fill="none"/>
        <path d="M63 29Q49 22 47 32Q47 39 62 39L58 47L63 48L71 36Z" fill="white"/>
        <path d="M59 42L54 52L66 52L62 46L65 44Z" fill="#1c1929"/>
        <circle cx="80" cy="14" r="8.5" fill="#ffbd80"/>
        <path d="M70 13Q78 -6 89 11L93 14H71Z" fill="var(--silk)"/>
        <path d="M81 14H90L87 18H82Z" fill="#162346"/>
      </g></g>
      <g class="silk-marker" fill="var(--silk)" stroke="#e6fffb" stroke-width="3">
        <path d="M12 0H38V20L25 29L12 20Z"/>
        <text x="25" y="18" fill="white" stroke="none" text-anchor="middle" font-size="19" font-weight="1000">${i + 1}</text>
      </g></svg>`;
  }
  const pinIcon = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="M6 2h8l-1 6 3 3v1H4v-1l3-3zM10 12v6"/></svg>';
  // Local spectator controls survive the table redraw when the bets lock.
  let pinned = -1;
  const sessions = new WeakMap();
  function track() {
    return `<div class="race-screen" data-stage="ready">
      <div class="race-marquee"><span class="race-lights" aria-hidden="true"><i></i><i></i><i></i></span>
        <strong>ĐUA NGỰA <small>• TURBO DERBY</small></strong>
        <span class="race-stage">READY</span></div>
      <div class="race-monitor">
        <div class="race-info"><span class="race-follow" aria-live="polite">Đường đua 6 ngựa</span><div class="race-progress" role="progressbar" aria-label="Tiến độ cuộc đua" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><span class="race-percent">0%</span></div>
        <div class="race-rank-title">Thứ hạng</div>
        <div class="track" aria-label="Đường đua">${Cards.horses.map((name, i) =>
          `<button class="lane" tabindex="-1" data-do="dice-pick" aria-label="${name}" style="--silk:${silks[i]}">${bib(i + 1)}<span class="course"><span class="pace">${runner(i)}</span></span><strong class="rank-flag"></strong></button>`
        ).join('')}<div class="race-countdown" aria-hidden="true"></div></div>
        <div class="race-standings" role="group" aria-label="Thứ hạng · Ghim ngựa để theo dõi">${Cards.horses.map((name, i) =>
          `<button class="race-entry" data-do="dice-pin" data-i="${i}" aria-pressed="false" style="--silk:${silks[i]}"><b>–</b>${bib(i + 1)}<span>${name}</span>${pinIcon}</button>`
        ).join('')}</div>
        <div class="race-podium"><span>TOP 3</span>${[1, 2, 3].map(n => `<span class="podium-place"><b>${n}</b><span class="podium-horse">—</span></span>`).join('')}
          <span class="race-tip">${pinIcon} Chạm để ghim</span>
          <button data-do="dice-skip">Xem kết quả</button>
          <button data-do="dice-replay"><span class="race-slow">Xem chậm về đích</span><span class="race-photo">Ảnh về đích</span></button>
        </div>
      </div>
    </div>`;
  }
  function follow(screen, entry) {
    const label = screen.querySelector('.race-follow');
    const rank = entry?.dataset.rank;
    label.textContent = pinned < 0 ? 'Đường đua 6 ngựa' :
      `Ghim #${pinned + 1} · ${Cards.horses[pinned]}` + (rank ? ' · Hạng ' + rank : '');
  }
  function describe(entry, i) {
    const rank = entry.dataset.rank;
    const action = pinned === i ? 'Bỏ ghim' : 'Ghim';
    entry.title = `${action} #${i + 1} · ${Cards.horses[i]}` + (rank ? ' · Hạng ' + rank : '');
    entry.setAttribute('aria-label', entry.title);
  }
  function showPin(screen) {
    const entries = screen.querySelectorAll('.race-entry');
    entries.forEach((entry, i) => {
      entry.setAttribute('aria-pressed', String(i === pinned));
      describe(entry, i);
    });
    screen.querySelectorAll('.lane').forEach((lane, i) => lane.classList.toggle('pinned', i === pinned));
    follow(screen, entries[pinned]);
  }
  function markBets(arena, bet, group, locked) {
    arena.querySelectorAll('.lane').forEach((el, i) => {
      const index = i + 6 * group;
      el.dataset.i = index;
      el.disabled = locked;
      el.classList.toggle('backed', !!(bet[i] || bet[i + 6]));
      el.setAttribute('aria-pressed', String(!!bet[index]));
    });
    showPin(arena.querySelector('.race-screen'));
  }
  function click(action, i, anchor) {
    if (!['dice-pin', 'dice-skip', 'dice-replay'].includes(action)) return false;
    const screen = anchor.closest('.race-screen');
    if (action === 'dice-pin') {
      if (!Cards.horses[i]) return true;
      pinned = pinned === i ? -1 : i;
      showPin(screen);
    } else {
      const session = sessions.get(screen);
      if (action === 'dice-skip') session?.skip();
      else session?.replay();
    }
    return true;
  }

  const start = 0.24, first = 0.80, replayFrom = 0.70;
  // Race time excludes the countdown. The same curve drives both cameras.
  function position(t, i, arrival) {
    const f = Math.min(1, t / arrival);
    const surge = Math.sin(f * Math.PI) * (0.072 * Math.sin(f * 6 + i * 2) + 0.03 * Math.sin(f * 12 + i));
    return Math.max(0, Math.min(1, f + surge));
  }
  function raceFrame(arena, screen, result, duration) {
    const stage = screen.querySelector('.race-stage');
    const countdown = screen.querySelector('.race-countdown');
    const progress = screen.querySelector('.race-progress');
    const bar = progress.querySelector('i');
    const percent = screen.querySelector('.race-percent');
    const podium = [...screen.querySelectorAll('.podium-horse')];
    const board = screen.querySelector('.race-standings');
    const entries = board?.querySelectorAll('.race-entry');
    const track = screen.querySelector('.track');
    const label = arena.querySelector('.roll-label');
    const lanes = [...screen.querySelectorAll('.lane')].map((lane, i) => {
      const rank = result.indexOf(i + 1);
      return { i, lane, pace: lane.querySelector('.pace'), rank, arrival: first + rank * 0.038, arrived: false };
    });
    const order = lanes.slice();
    let beat = -1, leader = -1, previousCount = 0, started = false, finished = false, lastPct = -1;
    return (t, audible, replay = false) => {
      if (t < 0) {
        const count = Math.ceil(-t * (1 - start) / (start / 3));
        if (count !== previousCount) {
          previousCount = count;
          screen.dataset.stage = 'countdown';
          stage.textContent = 'START';
          screen.dataset.count = count;
          countdown.textContent = count;
          label.textContent = 'Chuẩn bị xuất phát…';
          if (audible) sound('horse-count');
        }
        return;
      }
      if (!started) {
        started = true;
        screen.dataset.stage = 'running';
        screen.dataset.count = '0';
        stage.textContent = 'RACE';
        countdown.textContent = '';
        if (audible) sound('horse-start');
      }
      const pct = Math.round(t * 100);
      if (pct !== lastPct) {
        lastPct = pct;
        bar.style.transform = `scaleX(${t})`;
        percent.textContent = pct + '%';
        progress.setAttribute('aria-valuenow', pct);
      }
      // Zoom around the finish stripe, keeping all six runners in view.
      const zoom = replay ? 2.5 : 1 + 0.45 * Math.min(1, Math.max(0, (t - 0.55) / 0.25)) ** 2;
      if (zoom > 1) screen.dataset.zoom = 'true';
      if (track) {
        track.style.setProperty('--zoom', zoom);
        track.style.setProperty('--race-time', -t * (1 - start) * duration + 'ms');
      }
      for (const runner of lanes) {
        const { i, lane, pace, rank, arrival } = runner;
        runner.x = position(t, i, arrival);
        pace.style.transform = `translateX(${(1 - (1 - runner.x) * zoom) * 100}%)`;
        const arrived = t >= arrival;
        if (runner.arrived === arrived) continue;
        runner.arrived = arrived;
        lane.classList.toggle('arrived', arrived);
        lane.classList.toggle('champion', arrived && rank === 0);
        lane.querySelector('.rank-flag').textContent = arrived ? rank + 1 : '';
        if (rank < 3) podium[rank].innerHTML = arrived ? bib(i + 1) : '—';
      }
      // Only break ties by official rank once runners have crossed the stripe.
      order.sort((a, b) => b.x - a.x || (a.arrived ? a.rank - b.rank : a.i - b.i));
      if (entries) order.forEach(({i}, k) => {
        const entry = entries[i], rank = String(k + 1);
        if (entry.dataset.rank === rank) return;
        entry.dataset.rank = rank;
        entry.style.gridRow = rank;
        entry.querySelector('b').textContent = rank;
        describe(entry, i);
        if (i === pinned) follow(screen, entry);
      });
      if (!replay && t < first && leader !== order[0].i) {
        leader = order[0].i;
        label.textContent = 'Dẫn đầu · ' + Cards.horses[leader] + ' #' + (leader + 1);
      }
      if (t >= first && !finished) {
        finished = true;
        stage.textContent = 'FINISH';
        label.textContent = 'Cán đích · ' + Cards.horses[result[0] - 1];
        if (audible) sound('horse-finish');
      }
      const step = Math.floor(t * 23);
      if (audible && t > 0.04 && t < 0.95 && step !== beat) sound('horse-hoof');
      beat = step;
      if (t >= 1) {
        screen.dataset.stage = 'finished';
        stage.textContent = 'RESULT';
      }
    };
  }
  function animate(arena, result, duration, finish) {
    const screen = arena.querySelector('.race-screen');
    const runTime = duration || 7600;
    const frame = raceFrame(arena, screen, result.slice(), runTime);
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const motion = () => profile.motion && !reduced?.matches;
    let active, revealed = false;
    function complete(audible = false) {
      if (!active || !arena.isConnected) return;
      active = null;
      frame(1, audible);
      if (!revealed) {
        revealed = true;
        finish();
      }
    }
    function play(replay) {
      const began = performance.now();
      active = draw;
      if (replay) {
        screen.dataset.stage = 'replay';
        screen.querySelector('.race-stage').textContent = motion() ? '0,5×' : 'ẢNH ĐÍCH';
      }
      function draw(now) {
        if (active !== draw || !arena.isConnected) return;
        if (document.hidden || (!replay && !duration)) return complete();
        if (!motion()) {
          // A static photo of the winning moment remains available without motion.
          if (replay) return frame(first, false, true);
          return complete();
        }
        const elapsed = Math.max(0, now - began) / runTime;
        const t = replay ? replayFrom + elapsed / (2 * (1 - start)) : (elapsed - start) / (1 - start);
        if (t >= 1) return complete(!replay);
        frame(t, !replay, replay);
        requestAnimationFrame(draw);
      }
      draw(began);
    }
    sessions.set(screen, {
      skip: () => complete(),
      replay: () => { if (revealed && !active) play(true); },
    });
    play(false);
  }
  return { track, bib, markBets, animate, click };
})();
