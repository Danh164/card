'use strict';

// The referee still sees exactly one reveal per seat. Looking under a corner
// and opening individual cards only affect this browser's copy of the hand.
const BaLa = (() => {
  const crown = '<svg class="ba-crown" viewBox="0 0 38 29" aria-hidden="true"><path d="M2 6l9 7L19 2l8 11 9-7-4 16H6zM7 25h24v3H7z" fill="currentColor"/><path d="m19 11 3 5-3 4-3-4z" fill="#7a4b18"/></svg>';
  const score = n => n === 10 ? 'Ba tây' : n + ' nút';
  function breakdown(hand, points) {
    if (points === 10) return hand.map(c => Cards.ranks[Cards.rank(c)]).join(' · ') + ' → Ba tây';
    const values = hand.map(c => Cards.value(c) === 14 ? 1 : Math.min(Cards.value(c), 10));
    const total = values.reduce((a,b) => a+b, 0);
    return values.join(' + ') + ' = ' + total + (total >= 10 ? ' → ' + score(points) : ' nút');
  }
  function leaders(g) {
    const visible = g.scores.filter((_,i) => g.revealed[i]);
    if (!visible.length) return [];
    const top = Math.max(...visible);
    return g.scores.flatMap((s,i) => g.revealed[i] && s === top ? [i] : []);
  }

  function create() {
    const open = new Set();
    let pending = false;
    return {
      open,
      get pending() { return pending; },
      submit(send) {
        if (pending) return;
        pending = true;
        send({action:'reveal'});
      },
      peek(i) {
        if (pending || ![0,1,2].includes(i) || open.has(i)) return false;
        open.add(i);
        return true;
      }
    };
  }

  function layout(g, draft, who, member, faces, chip) {
    const top = leaders(g);
    const done = g.turn === -1;
    const count = g.revealed.filter(Boolean).length;
    const title = !count ? 'Chờ lật bài' : top.length > 1 ? (done ? 'Đồng hạng nhất' : 'Đồng dẫn đầu')
      : (done ? 'Về nhất' : 'Đang dẫn đầu');
    const names = top.length > 2 ? top.length + ' người cùng điểm' : top.map(who).join(' · ');
    const context = `<div class="ba-medal ${count ? 'ba-ranked' : ''}" role="status">
        <div class="ba-heading">${count ? crown : ''}${title}</div>
        <strong>${count ? score(g.scores[top[0]]) : 'Ba lá'}</strong>
        <b>${names || 'Lật lần lượt theo vòng'}</b>
        <div class="ba-progress" aria-label="Đã lật ${count} trên ${g.hands.length} bộ">
          ${g.revealed.map((_,i)=>'<i class="'+(i<count?'lit':'')+'"></i>').join('')}
          <span>${count}/${g.hands.length}</span>
        </div>
      </div>`;
    function seat(i) {
      const player = member(i);
      const leading = top.includes(i);
      const current = g.turn === i;
      const detail = g.revealed[i] ? score(g.scores[i]) : current ? 'Đến lượt' : 'Chưa lật';
      return `<div data-seat="${i}" class="seat${current?' current':''}${leading?' ba-leader':''}"${current?' aria-current="true"':''}>
        ${mascot(Number(player.avatar))}<span><b class="seat-name">${who(i)}</b>
        <small>${detail}${i === 0 ? ' · ' + (online ? signed(player.score) : money(profile.coins)) + ' xu' : ''}</small></span>
        ${leading ? crown : ''}</div>`;
    }
    function opponent(i) {
      const detail = g.revealed[i] ? breakdown(g.hands[i],g.scores[i]) : '';
      const extra = done ? chip(g.deltas[i]) : online ? '<small class="classic-running">'+signed(member(i).score)+' xu</small>' : '';
      return `<section class="classic-seat ${g.turn===i?'current':''}" data-pos="${i}">
        ${seat(i)}${faces(g.hands[i],String(i))}
        <div class="ba-summary"><span>${detail}</span>${extra}</div></section>`;
    }
    // Clockwise from the local seat. At ten players each edge has three opponents.
    const n = g.hands.length - 1;
    const side = n < 4 ? Math.floor(n/3) : Math.floor((n-2)/2);
    const rivals = Array.from({length:n}, (_,i) => opponent(i+1));
    const group = (position, seats) => seats.length ?
      '<div class="ba-rivals ba-'+position+'">'+seats.join('')+'</div>' : '';
    const roster = '<div class="ba-orbit">' + group('left',rivals.slice(0,side)) +
      group('top',rivals.slice(side,n-side)) + group('right',rivals.slice(n-side)) + '</div>';
    const canPeek = g.turn === 0 && !draft.pending;
    const cards = g.hands[0].map((c,i) => {
      if (g.revealed[0] || draft.open.has(i)) return card(c);
      return canPeek ? `<button type="button" class="ba-peek" data-peek="${i}" aria-label="Hé lá thứ ${i+1}">
        ${card(null)}<span class="ba-fold"></span></button>` : card(null);
    }).join('');
    const own = `<div class="classic-cards ba-hand" data-fx-zone="0">${cards}</div>
      <div class="ba-math" aria-live="polite">${g.revealed[0] ? breakdown(g.hands[0],g.scores[0])
        : canPeek ? progress(draft) : draft.pending ? 'Đang lật bài…' : 'Bài của bạn'}</div>`;
    return { roster, context, own, seat:seat(0) };
  }

  const progress = draft => draft.open.size ? 'Đã hé ' + draft.open.size + '/3 lá' : 'Vuốt hoặc chạm từng lá';
  function mount(root, g, draft, submit) {
    const hand = root.querySelector?.('.ba-hand');
    if (!hand || g.turn !== 0 || draft.pending) return;
    const live = () => hand.isConnected && !root.inert && !draft.pending && game === g;
    let drag;
    function reveal(button) {
      const i = Number(button.dataset.peek);
      if (!live() || !draft.peek(i)) return;
      const keyboard = button.matches(':focus-visible');
      tableFX.skip();
      const value = g.hands[0][i];
      button.outerHTML = card(value);
      const face = hand.children[i];
      if (profile.motion) face.animate?.([{transform:'perspective(400px) rotateY(75deg)'},{transform:'none'}],
        {duration:profile.fast ? 110 : 240, easing:'ease-out'});
      sound('flip');
      root.querySelector('.ba-math').textContent = progress(draft);
      if (draft.open.size === 3) submit();
      else if (keyboard) hand.querySelector('.ba-peek')?.focus({preventScroll:true});
    }
    hand.addEventListener('click', e => {
      const button = e.target.closest('.ba-peek');
      if (button && !drag) reveal(button);
    });
    hand.addEventListener('pointerdown', e => {
      const button = e.target.closest('.ba-peek');
      if (!live() || !button || drag || e.button !== 0 || !e.isPrimary) return;
      tableFX.skip();
      button.setPointerCapture(e.pointerId);
      drag = {button, id:e.pointerId, x:e.clientX, y:e.clientY, width:button.offsetWidth};
    });
    hand.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id || !live()) return;
      const {button,x,y,width} = drag;
      const d = Math.hypot(e.clientX-x,e.clientY-y);
      if (!drag.face && d < 6) return;
      if (!drag.face) {
        button.insertAdjacentHTML('afterbegin',card(g.hands[0][+button.dataset.peek]));
        drag.face = button.firstElementChild;
        drag.face.setAttribute('aria-hidden','true');
        button.classList.add('peeling');
      }
      drag.distance = d;
      button.style.setProperty('--lift',Math.min(width*.94,d*1.45)+'px');
    });
    function finish(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const {button,face,distance,width} = drag;
      drag = null;
      if (!face) return; // A tap, handled by click.
      face.remove();
      button.classList.remove('peeling');
      button.style.removeProperty('--lift');
      // A partial swipe can be released to cover the card again.
      const suppress = click => click.stopPropagation();
      button.addEventListener('click',suppress,{once:true});
      setTimeout(()=>button.removeEventListener('click',suppress),0);
      if (e.type === 'pointerup' && distance >= width*.38) reveal(button);
    }
    for (const event of ['pointerup','pointercancel','lostpointercapture']) hand.addEventListener(event,finish);
  }
  return { create, layout, mount, breakdown, leaders };
})();
