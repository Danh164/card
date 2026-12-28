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
      </g></g></svg>`;
  }
  function track() {
    return `<div class="race-screen" data-stage="ready">
      <div class="race-marquee"><span class="race-lights" aria-hidden="true"><i></i><i></i><i></i></span>
        <strong>ĐUA NGỰA <small>• TURBO DERBY</small></strong>
        <span class="race-stage">READY</span></div>
      <div class="race-monitor">
        <div class="race-info"><span>ĐƯỜNG ĐUA 6 NGỰA</span><div class="race-progress" role="progressbar" aria-label="Tiến độ cuộc đua" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><span class="race-percent">0%</span></div>
        <div class="track" aria-label="Đường đua">${Cards.horses.map((name, i) =>
          `<button class="lane" tabindex="-1" data-do="dice-pick" aria-label="${name}">${bib(i + 1)}<span class="course"><span class="pace">${runner(i)}</span></span><strong class="rank-flag"></strong></button>`
        ).join('')}<div class="race-countdown" aria-hidden="true"></div></div>
        <div class="race-podium" aria-label="Ba ngựa về đầu"><span>TOP 3</span>${[1, 2, 3].map(n => `<span class="podium-place"><b>${n}</b><span class="podium-horse">—</span></span>`).join('')}</div>
      </div>
    </div>`;
  }
  function markBets(arena, bet, group, locked) {
    arena.querySelectorAll('.lane').forEach((el, i) => {
      const index = i + 6 * group;
      el.dataset.i = index;
      el.disabled = locked;
      el.classList.toggle('backed', !!(bet[i] || bet[i + 6]));
      el.setAttribute('aria-pressed', String(!!bet[index]));
    });
  }
  function raceFrame(arena, result) {
    const screen = arena.querySelector('.race-screen');
    const stage = screen.querySelector('.race-stage');
    const countdown = screen.querySelector('.race-countdown');
    const progress = screen.querySelector('.race-progress');
    const bar = progress.querySelector('i');
    const percent = screen.querySelector('.race-percent');
    const podium = [...screen.querySelectorAll('.podium-horse')];
    const lanes = [...screen.querySelectorAll('.lane')].map((lane, i) => ({
      lane, pace: lane.querySelector('.pace'), rank: result.indexOf(i + 1),
    }));
    let beat = -1, leader = -1, crossed = 0, previousCount = 0, started = false, finished = false, lastPct = -1;
    return (elapsed, audible) => {
      if (elapsed < 0.24) {
        const count = 3 - Math.floor(elapsed / 0.08);
        if (count !== previousCount) {
          previousCount = count;
          screen.dataset.stage = 'countdown';
          stage.textContent = 'START';
          screen.dataset.count = count;
          countdown.textContent = count;
          arena.querySelector('.roll-label').textContent = 'Chuẩn bị xuất phát…';
          if (audible) sound('horse-count');
        }
        return;
      }
      const t = Math.min(1, (elapsed - 0.24) / 0.76);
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
      let front = -1, leading = -1;
      for (const [i, {lane, pace, rank}] of lanes.entries()) {
        const f = Math.min(1, t / (0.80 + rank * 0.038));
        const surge = Math.sin(f * Math.PI) * (0.072 * Math.sin(f * 6 + i * 2) + 0.03 * Math.sin(f * 12 + i));
        const position = Math.max(0, Math.min(1, f + surge));
        pace.style.transform = `translateX(${position * 100}%)`;
        if (position > front) { front = position; leading = i; }
        if (f === 1 && !lane.classList.contains('arrived')) {
          lane.classList.add('arrived');
          lane.querySelector('.rank-flag').textContent = rank + 1;
          if (rank === 0) lane.classList.add('champion');
          if (rank < 3) podium[rank].innerHTML = bib(i + 1);
          crossed++;
        }
      }
      if (t < 0.80 && leader !== leading) {
        leader = leading;
        arena.querySelector('.roll-label').textContent = 'Dẫn đầu · ' + Cards.horses[leader] + ' #' + (leader + 1);
      }
      if (crossed && !finished) {
        finished = true;
        stage.textContent = 'FINISH';
        arena.querySelector('.roll-label').textContent = 'Cán đích · ' + Cards.horses[result[0] - 1];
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
    const frame = raceFrame(arena, result);
    const start = performance.now();
    function draw(now) {
      if (!arena.isConnected) return;
      const animated = duration && !document.hidden && profile.motion;
      const t = animated ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      frame(t, !!animated);
      if (t < 1) requestAnimationFrame(draw);
      else finish();
    }
    draw(start);
  }
  return { track, bib, markBets, animate };
})();
