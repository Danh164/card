'use strict';

// Render only committed turns. The referee and client derive the same rounds
// and transfers from the public cards, without reconstructing hidden hands.
const TienReview = (() => {
  const history = () => Cards.TienLen.review(game.turns, game.hands.length, game.stake)?.steps ?? [];
  const who = i => safe(player(i));
  const unit = () => online ? 'điểm' : 'xu';
  const lastIndex = () => Math.max(0,(game.turns?.length ?? 0) - 1);

  function heading(content) {
    if (!game.turns && !game.white) return content;
    const last = history().at(-1);
    const round = last ? last.round + Number(last.opens != null) : 1;
    const label = game.white ? 'Tới trắng' : 'Vòng ' + round;
    return `<div class="tien-bar">${content}
      <button type="button" data-do="tien-review" aria-label="Xem nhật ký Tiến lên" ${last || game.white ? '' : 'disabled'}>
        ${icon('replay')}${label}</button></div>`;
  }
  function seatLabel(i,label) {
    if (game.table || game.turn !== i) return label;
    return '<em class="tien-lead">Mở vòng</em>' + label;
  }
  function cards(values) {
    return `<span class="tien-faces">${values.map(c=>
      `<i class="${c%4>=2?'red':''}">${Cards.ranks[Cards.rank(c)]}<small>${Cards.suits[c%4]}</small></i>`
    ).join('')}</span>`;
  }
  const label = step => !step.move ? 'Bỏ lượt' : step.chop ? 'Chặt ' + step.chop.label
    : (step.lead ? 'Mở · ' : '') + (step.move.n === 1 ? 'Lẻ' : step.move.name);
  function charges(step,done) {
    if (step.chop) return `<div class="tien-charge">${who(step.from)} → ${who(step.i)}
      <strong>+${money(step.chop.amount)} ${unit()}</strong></div>`;
    if (step.opens != null) return `<div class="tien-charge">${who(step.opens)} được mở vòng ${step.round + 1}</div>`;
    if (done) return `<div class="tien-charge">${who(step.i)} về nhất</div>`;
    return '';
  }
  function panel(index,rot) {
    const steps = history();
    if (game.white) return `<div class="tien-journey"><div class="tien-review-hero">
      <small>Tới trắng</small><strong>${who(game.owner)} · ${safe(game.white.label)}</strong>
      ${cards(game.white.cards)}
      <b>+${money(game.whiteDeltas[game.owner])} ${unit()}</b></div>
      <button class="tien-return" data-do="scores">Xem bảng điểm</button></div>`;
    const active = steps[index];
    if (!active) return '';
    const rounds = steps.filter(x=>x.lead);
    const penalty = index === lastIndex() ? game.rots[rot] : null;
    const rows = steps.filter(x=>x.round===active.round).map(step=>{
      const done = game.turn<0 && step.index===lastIndex();
      return `<button class="tien-turn ${step.chop?'awarded':''}" data-do="tien-step" data-i="${step.index}"
        aria-pressed="${step.index===index}" aria-label="Lượt ${step.index+1} · ${who(step.i)} · ${label(step)}">
        <span class="tien-turn-n">${step.index+1}</span>
        <span class="tien-turn-main"><b>${who(step.i)}</b><small>${label(step)}</small></span>
        ${step.move ? cards(step.move.cards) : '<span class="tien-pass">—</span>'}
        ${charges(step,done)}
      </button>`;
    }).join('');
    const strip = rounds.map(s=>`<button data-do="tien-round" data-i="${s.index}"
      aria-pressed="${s.round===active.round}">Vòng ${s.round}</button>`).join('');
    const status = game.turn<0 ? 'Đã kết thúc' : game.turn===0 ? 'Lượt bạn · Đồng hồ vẫn chạy' : 'Lượt ' + who(game.turn);
    return `<div class="tien-journey" data-at="${index}" data-rot="${rot??''}">
      <div class="tien-caption"><b>${status}</b><span>Lượt ${index+1}/${steps.length}</span></div>
      <div class="tien-rounds" role="group" aria-label="Vòng đã đánh">${strip}</div>
      ${penalty ? `<div class="tien-review-hero"><strong>${who(penalty.from)} thối ${safe(penalty.label)}</strong>
        ${cards(penalty.cards)}<b>−${money(penalty.amount)} ${unit()} khi ${who(penalty.to)} về nhất</b></div>` : ''}
      <div class="tien-turns">${rows}</div>
      <div class="tien-nav">
        <button data-do="tien-step" data-i="${index-1}" ${index===0?'disabled':''}>‹ Trước</button>
        <button data-do="close" class="tien-return">Về bàn</button>
        <button data-do="tien-step" data-i="${index+1}" ${index>=lastIndex()?'disabled':''}>Sau ›</button>
      </div>
      <button class="tien-to-score" data-do="scores">Xem bảng điểm ↗</button>
    </div>`;
  }
  function center(list) {
    const el = list?.querySelector('[aria-pressed=true]');
    if (!el) return;
    const a = list.getBoundingClientRect(), b = el.getBoundingClientRect();
    list.scrollLeft += b.left - a.left + (b.width - a.width)/2;
    list.scrollTop += b.top - a.top + (b.height - a.height)/2;
  }
  function show(index,rot,focus) {
    const content = panel(index,rot);
    if (!content) return;
    if (dialog.open && dialog.classList.contains('tien-book')) {
      dialog.querySelector('.modal-content').innerHTML = content;
    } else {
      if (dialog.open) dialog.close();
      popup('Nhật ký Tiến lên',content,'tien-book');
    }
    center(dialog.querySelector('.tien-rounds'));
    center(dialog.querySelector('.tien-turns'));
    if (focus) dialog.querySelector(focus)?.focus({preventScroll:true});
  }
  function click(action,el) {
    if (game?.id !== 'tienlen') return;
    const index = Number(el.dataset.i ?? lastIndex());
    if (!Number.isInteger(index) || index < 0 || index > lastIndex()) return;
    const focus = action === 'tien-round' ? '.tien-rounds [aria-pressed=true]'
      : action === 'tien-step' ? '.tien-turns [aria-pressed=true]' : null;
    show(index,el.dataset.rot,focus);
  }

  function route(last,initial) {
    const table = main.querySelector('.felt');
    if (!table || !last) return;
    const source = last.opens != null ? last.i : last.from;
    const target = last.opens ?? last.i;
    if (source == null || source === target) return;
    const at = i => table.querySelector('[data-seat="'+i+'"]');
    const start = at(source), end = at(target);
    if (!start || !end) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','tien-route'+(last.chop?' cut':''));
    const arc = document.createElementNS(ns,'path');
    arc.setAttribute('pathLength','1');
    svg.append(arc);
    table.append(svg);
    function draw() {
      const box = svg.getBoundingClientRect();
      const point = el => {
        // Landscape mode replaces our seat with the hand and a floating clock.
        const anchor = !el.offsetWidth && el.dataset.seat === '0' ? table.querySelector('.own .hand') : el;
        const r=anchor.getBoundingClientRect();
        return [r.left+r.width/2-box.left,r.top+r.height/2-box.top];
      };
      const [x,y]=point(start), [u,v]=point(end);
      const mx=box.width/2, my=box.height/2;
      // Arc outward a little even if two seats face each other directly.
      arc.setAttribute('d',`M${x} ${y} Q${mx+(v-y)*.11} ${my+(x-u)*.06} ${u} ${v}`);
    }
    draw();
    if (!initial && profile.motion) svg.classList.add('flow');
    if (typeof ResizeObserver !== 'undefined') {
      const observer=new ResizeObserver(()=>table.isConnected?draw():observer.disconnect());
      observer.observe(table);
      observer.observe(start);
      observer.observe(end);
    }
  }
  function mount(initial) {
    const old = dialog.open && dialog.querySelector('.tien-journey');
    if (old) {
      if (initial || game.turn===0 || game.turn<0) dialog.close();
      else show(Number(old.dataset.at));
    }
    route(history().at(-1),initial);
  }
  return {heading,seatLabel,history,click,mount,panel};
})();
