'use strict';

let onlineMode = false,
  online = null,
  connection,
  clockTimer;

function memberAt(seat) {
  return online.members[(online.me + seat) % online.members.length];
}
function onlineCaption(id) {
  const label = {
    xidach: 'Xì dách',
    poker: 'Hold’em',
    tienlen: 'Miền Nam',
    taixiu: 'Ba viên',
    baucua: 'Sáu cửa',
    bass: 'Trái cây',
    duangua: 'Đường đua',
    sam: 'Đếm lá', bala: 'So nút', catte: 'Sáu vòng', maubinh: 'Ba chi', phom: 'Hạ phỏm',
  };
  return label[id] + ' · 2–' + Rooms.capacity(id) + ' người';
}
function roomUnit(id){return ClassicRules.has(id)?'xu phòng':'điểm';}
function onlineRules(id) {
  const amount = online ? money(online.stake) + ' ' + roomUnit(id) : 'mức cược phòng';
  const common = [
    'Chơi online',
    'Chủ phòng chọn mức cược khi tạo phòng và bắt đầu khi có ít nhất hai người. Mỗi lượt có 30 giây. Lãi/lỗ ảo chỉ tính trong phòng, không ảnh hưởng đến ví xu tài khoản.',
  ];
  if (ClassicRules.has(id)) return [common, ['Luật phòng', {sam:'Mỗi người 10 lá, người hết bài nhận '+amount+' mỗi lá còn lại. Báo Sâm trước ván được hoặc mất 20 mức mỗi đối thủ. Đền làng trả thay tiền lá. Dấu ! báo nguy cơ đền khi người kế tiếp còn một lá. Chặt và thối heo tính riêng 5 mức mỗi lá.',bala:'Đến lượt, vuốt hoặc chạm để xem riêng từng lá. Hé đủ ba lá, bấm Lật cả bộ hoặc hết giờ thì cả bàn thấy bài. Nút cao nhất thắng, Ba tây cao hơn 9. Người thua trả '+amount+', chia đều nếu đồng hạng.',catte:'Mỗi người 6 lá. Mũi tên gợi ý lá chặn, bạn vẫn có thể úp bỏ. Chạm số vòng để xem lại. Đồng hồ vẫn chạy. Sau vòng 4, ai chưa có tùng sẽ gục. Vòng 5 và 6 lần lượt trưng từng lá, lá bỏ được lật nhưng không chặn. Người thắng vòng 5 dẫn vòng 6. Người thắng vòng 6 hoặc người duy nhất có tùng thắng ván, mỗi người thua trả '+amount+'.',maubinh:'Kéo thả hoặc chạm hai lá để đổi chỗ. Thử hai bản A/B và hoàn tác riêng. Xếp 3–5–5, lần lượt nộp bài hợp lệ. So từng chi với từng đối thủ, mỗi chi thắng/thua '+amount+', hòa không đổi.',phom:'Mỗi người 9 lá, người đầu 10. Chọn phỏm để ăn lá trước hoặc bốc nọc. Chạm lá để xem điểm rác rồi đánh. Ù hoặc so bài rác sau 4 lượt; móm thua có phỏm. Người thua trả '+amount+', chia nếu đồng hạng.'}[id]], ['Hết giờ','Máy tự thực hiện một nước hợp lệ. Sâm có báo Sâm, đền làng, chặt/thối heo. Các biến thể khác chỉ áp dụng luật đã nêu.']];
  if (Cards.isBetting(id))
    return [
      common,
      [
        'Cùng đặt trong 30 giây',
        `Mỗi phỉnh bằng ${amount}. Nhấn ${id === 'bass' ? 'START' : 'Chốt cược'} để xác nhận. Khi tất cả đã chốt hoặc hết giờ, cả phòng nhận chung một kết quả. Ai chưa chốt sẽ không mất điểm. Mỗi người tính kết quả riêng với nhà cái ảo.`,
      ],
      ...rules[id],
    ];
  if (id === 'xidach')
    return [
      common,
      [
        'Bàn 2–10 người',
        'Hai người đấu tay đôi. Từ 3 người, nhà cái đổi sau mỗi ván, chơi cuối cùng và so riêng với từng người. Người chơi dằn từ 16 điểm. Từ 15 điểm, nhà cái bấm Xét dưới từng cửa, có thể rút thêm rồi xét tiếp. Xét tất cả chốt các cửa còn lại. Kết quả đã xét không đổi. Đạt 21, quắc hoặc đủ 5 lá thì dừng. Dù người khác đã quắc, nhà cái vẫn phải chơi đủ điểm. Cùng quắc thì hòa.',
      ],
      rules.xidach[1],
      rules.xidach[3],
      [
        'Hết giờ và tính điểm',
        `Hết giờ, máy rút đến khi được dằn hoặc đủ 5 lá. Mỗi cửa thắng hoặc thua bằng ${amount}, hòa giữ nguyên.`,
      ],
    ];
  if (id === 'poker')
    return [
      common,
      [
        'Texas Hold’em',
        'Ghép 2 lá riêng với 5 lá chung để lấy bộ 5 lá mạnh nhất. Thắng nếu tất cả đối thủ bỏ bài. Những người có bộ mạnh nhất ngang nhau chia đều tổng cược, điểm dư chia lần lượt từ sau vị trí D.',
      ],
      [
        'Vị trí và lượt',
        `Vị trí D đổi mỗi ván. Cược lớn bằng ${amount}, cược nhỏ bằng một nửa. Từ 3 người, hai ghế sau D lần lượt đặt cược nhỏ và lớn. Với 2 người, D đặt cược nhỏ. Người sau cược lớn đi trước vòng đầu, các vòng sau bắt đầu từ người còn chơi ngay sau D.`,
      ],
      ...rules.poker.slice(2, -1),
      [
        'Hết giờ và tính điểm',
        'Máy tự xem khi hết giờ, hoặc bỏ bài nếu phải theo. Mỗi người có 20 lần mức cược lớn mỗi ván. Lãi hoặc lỗ được cộng vào điểm phòng.',
      ],
    ];
  return [
    common,
    [
      'Tiến lên miền Nam',
      'Từ 2 đến 4 người, mỗi người 13 lá. Chạm từng lá hoặc vuốt ngang để chọn nhiều lá. Người hết bài đầu tiên thắng.',
    ],
    rules.tienlen[1],
    [
      'Mở vòng',
      'Ván đầu đánh bộ có 3 bích. Ván sau người thắng đi trước. Chặn bằng cùng loại, cùng số lá và lá cao nhất lớn hơn. Bỏ lượt thì đợi vòng mới. Khi tất cả đối thủ bỏ lượt, người đánh cuối mở vòng mới.',
    ],
    ...rules.tienlen.slice(3, -1),
    rules.tienlen.at(-1),
    [
      'Hết giờ và tính điểm',
      `Không có bài chặn thì tự bỏ lượt ngay. Hết giờ, máy bỏ lượt hoặc đánh lá thấp nhất nếu mở vòng. Mức tính phòng là ${amount}; người về nhất được ghi 1 ván thắng. Điểm ván, chặt, thối và tới trắng cộng riêng vào điểm phòng.`,
    ],
  ];
}

function roomForm(id, code = '', anchor, options = {}) {
  const { invite, stake, mode } = options;
  popup(
    id ? 'Tạo phòng ' + games[id][0] : 'Vào phòng online',
    `<form id="room-form" data-invite="${safe(invite || '')}">
      ${
        id
          ? `${stakePicker(id, true, stake, mode)}
      <input name="game" type="hidden" value="${id}">`
          : `<label class="field">Mã phòng<input required name="code" placeholder="Nhập 6 ký tự" autocapitalize="characters" autocomplete="off" minlength="6" maxlength="6" value="${safe(code)}"></label>`
      }
      ${
        social.me
          ? `<input type="hidden" name="name" value="${safe(profile.name)}">`
          : `<label class="field">Tên hiển thị<input required name="name" maxlength="18" autocomplete="off" value="${safe(profile.name)}"></label>`
      }
      ${id && social.enabled ? `<label class="room-public">
        <input type="checkbox" name="listed" ${(options.listed ?? !invite) ? 'checked' : ''}>
        <span>Hiện trong danh sách phòng<small>Bỏ chọn để chỉ vào bằng mã hoặc lời mời.</small></span>
      </label>` : ''}
      <p class="note">Xu/điểm phòng tách biệt với ví xu tài khoản. ${social.enabled ? '' : 'Chỉ chia sẻ mã với bạn bè.'}</p>
      <p class="form-error" role="alert"></p>
      <button class="btn gold" type="submit">${invite ? 'Tạo và mời @' + safe(invite) : id ? icon('plus') + 'Tạo phòng' : icon('people') + 'Vào phòng'}</button>
      ${social.enabled && !social.me ? '<button class="sign-link" type="button" data-social="room-login">Đăng nhập để mời bạn vào phòng</button>' : ''}
    </form>`,
    'room-panel',
    anchor
  );
  updateStakeInfo();
  dialog.querySelector('[name=code]')?.select();
}

function enterRoom(data) {
  if (connection) return;
  const id = data.get('game'),
    code = data.get('code')?.trim().toUpperCase();
  const name = data.get('name').trim();
  const form = dialog.querySelector('form');
  const error = form.querySelector('.form-error');
  const stake = Number(data.get('stake'));
  if (id && !Rooms.stakes.includes(stake)) return;
  if (!name) {
    error.textContent = 'Hãy nhập tên hiển thị.';
    return;
  }
  if (!id && !Rooms.validCode(code)) {
    error.textContent = 'Mã gồm 6 chữ cái hoặc số từ 2 đến 9.';
    return;
  }
  const submit = form.querySelector('button[type=submit]');
  const label = submit.textContent;
  submit.disabled = true;
  submit.textContent = 'Đang kết nối…';
  error.textContent = '';
  sound();
  const person = { name, avatar: profile.avatar };
  const request = id
    ? { type: 'create', id, person, stake, listed: data.has('listed'), mode: data.get('mode') }
    : { type: 'join', code, person };
  openRoom(
    request,
    (text) => {
      error.textContent = text;
      submit.disabled = false;
      submit.textContent = label;
    },
    form.dataset.invite ? (code) => social.sendInvite(form.dataset.invite, code) : undefined
  );
}
function openRoom(request, fail, onJoin) {
  if (connection) return;
  if (request.type !== 'resume' && social.cloud && social.me) request.person = { name: social.me.name, avatar: social.me.avatar };
  connection = connectRoom(request, (packet) => {
    if (packet.type === 'end' && !online) {
      disconnectRoom();
      return fail(packet.text);
    }
    const joined = packet.type === 'state' && !online;
    if (joined) {
      if (!social.me && request.person) {
        profile.name = request.person.name;
        save();
      }
      onlineMode = true;
      dialog.close();
    }
    receiveRoom(packet);
    if (joined) onJoin?.(packet.code);
  }, social.me?.id ?? null);
}

function setupRoomInvite() {
  dialog.addEventListener('close', () => {
    if (connection && !online) disconnectRoom();
  });
  function showInvite() {
    const invite = new URLSearchParams(location.hash.slice(1)).get('phong')?.toUpperCase();
    if (!game && !connection && Rooms.validCode(invite)) {
      onlineMode = true;
      lobby();
      roomForm(null, invite);
      history.replaceState(null, '', location.href.split('#')[0]);
    }
  }
  window.addEventListener('hashchange', showInvite);
  showInvite();
  if (game || connection || dialog.open || location.hash) return;
  const resume = roomSession.restore(social.me?.id ?? null);
  if (resume) openRoom(resume, notify);
}
// Only the transport emits link events. The referee's turn timer keeps running.
const roomLink = (() => {
  const alert = document.querySelector('#link-alert');
  let timer, previousTurn;
  function update(until = 0) {
    clearInterval(timer);
    const blocked = !!until;
    main.inert = header.inert = blocked;
    alert.hidden = !blocked;
    if (!blocked) {
      alert.replaceChildren();
      return;
    }
    if (dialog.open && online) dialog.close();
    alert.innerHTML = `<section aria-labelledby="link-title" role="dialog" aria-modal="true">
      <div class="link-clock" role="timer"></div>
      <div><strong id="link-title">Đang kết nối lại…</strong>
        <p>Đang giữ ghế của bạn. Đồng hồ lượt vẫn chạy.</p></div>
      <button data-do="leave">Rời phòng</button>
    </section>`;
    const clock = alert.querySelector('.link-clock');
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      clock.textContent = seconds + 's';
      clock.setAttribute('aria-label', 'Thử kết nối lại trong ' + seconds + ' giây');
      clock.style.setProperty('--left', seconds / 30);
    };
    tick();
    timer = setInterval(tick, 500);
  }
  function track(before, current) {
    const g = current.game;
    if (!g || g.turn < 0 || current.round !== before?.round || current.resumed) previousTurn = null;
    else if (before.game && before.game.turn !== g.turn) previousTurn = before.game.turn;
  }
  function render() {
    const strip = header.querySelector('.turn-strip');
    if (!strip || !online) return;
    const away = online.members.filter(m => m.awayUntil);
    const g = online.game;
    const name = i => i === 0 ? 'Bạn' : memberAt(i).name;
    const line = (label, text, cls = '') =>
      `<span class="${cls}"><small>${label}</small><b>${safe(text)}</b></span>`;
    let content = '';
    if (g && g.turn >= 0) {
      if (Cards.isBetting(g.id)) {
        content = line('Đã chốt', g.locked.filter(Boolean).length + ' / ' + g.locked.length,
          g.locked[0] ? '' : 'mine');
      } else {
        if (previousTurn != null && previousTurn >= 0 && !away.length)
          content = line('Vừa chơi', name(previousTurn), 'prior') + '<i aria-hidden="true">→</i>';
        content += line('Đến lượt', name(g.turn), g.turn === 0 ? 'mine' : '');
      }
    }
    if (away.length) content += line('Giữ ghế', away[0].name + (away.length > 1 ? ' +' + (away.length-1) : ''), 'absent');
    strip.innerHTML = content;
    strip.hidden = !content;
    strip.title = away.length ? 'Đang kết nối lại · ' + away.map(m => m.name).join(', ') : '';
    header.classList.toggle('has-away', !!away.length);
  }
  return { update, track, render };
})();

// A second tap can arrive before the room acknowledges the first play.
let pendingTienRevision = null;
function disconnectRoom() {
  pendingTienRevision = null;
  roomLink.update();
  clearInterval(clockTimer);
  connection?.close();
  connection = null;
  online = null;
}
function roomAction(type, data = {}) {
  if (online) connection.send({ type, revision: online.revision, ...data });
}

function receiveRoom(packet) {
  if (packet.type === 'error' || packet.type === 'link' || packet.resumed) pendingTienRevision = null;
  if (packet.type === 'link') {
    roomLink.update(packet.until);
    if (!packet.until) notify('Đã kết nối lại với phòng.');
    return;
  }
  if (packet.type === 'end') {
    leave();
    return notify(packet.text);
  }
  if (packet.type === 'error') return notify(packet.text);
  if (packet.type === 'reaction' && Rooms.reactions.includes(packet.emoji)) {
    const seat = (packet.from - online.me + online.members.length) % online.members.length;
    const el = main.querySelector('[data-seat="' + seat + '"]');
    if (!el) return;
    el.querySelector('.reaction')?.remove();
    const bubble = document.createElement('i');
    bubble.className = 'reaction';
    bubble.textContent = packet.emoji;
    el.append(bubble);
    setTimeout(() => bubble.remove(), 1600);
    sound('select');
    return;
  }
  if (packet.type !== 'state') return;
  const previous = online;
  online = packet;
  roomLink.track(previous, packet);
  roomLink.render();
  if (dialog.open && dialog.classList.contains('room-scores')) {
    queueMicrotask(() => {
      if (online === packet && dialog.open && dialog.classList.contains('room-scores'))
        dialog.querySelector('.modal-content').innerHTML = scoreContent();
    });
  }
  // Presence does not consume a move. Preserve local choices, draft bets and timers.
  if (game && previous && (packet.presenceOnly || packet.resumed) &&
      !(packet.resumed && game.id === 'bala' && game.turn === 0) &&
      previous.round === packet.round && previous.revision === packet.revision &&
      previous.members.every((m, i) => m.ready === packet.members[i]?.ready) &&
      JSON.stringify(previous.game) === JSON.stringify(packet.game)) return;
  if (packet.note) notify(packet.note);
  if (game?.turn === -1 && packet.game && previous.revision === online.revision) {
    if (game.id === 'bass') {
      const before = game.guess;
      game = Rooms.restore(packet.game);
      if (!main.classList.contains('rolling')) diceTable.refreshBass(!before && !!game.guess);
      return;
    }
    if (ClassicRules.has(game.id)) {game=Rooms.restore(packet.game);classicTable.renderOnline(false);return;}
    main.querySelector('.actions').innerHTML = rematchActions();
    return;
  }
  const initial = !game || previous?.round !== online.round;
  if (dialog.open && (initial || !packet.game || dialog.querySelector('#size'))) dialog.close();
  clearInterval(clockTimer);
  game = packet.game ? Rooms.restore(packet.game) : null;
  renderHeader();
  if (!game) {
    tableFX.stop();
    renderWaitingRoom();
    if (previous && previous.members.length < packet.members.length) sound('turn');
    return;
  }
  if (initial || previous?.game?.turn === 0 || game.turn === -1) selection = [];
  if (initial) window.scrollTo(0, 0);
  main.className = 'room live ' + online.id;
  if (ClassicRules.has(game.id)) return classicTable.renderOnline(true);
  renderGame(initial);
}

function onlineControls() {
  return `<button class="room-number" data-do="scores" title="Bảng điểm phòng ${online.code}"><i class="signal"></i><span>Bảng điểm<small>${online.code}</small></span></button>
    ${tool('emoji', 'smile', 'Gửi biểu cảm')}`;
}
function playersList(showFree = false) {
  const rows = online.members.map((m, i) => {
    const seat = (i - online.me + online.members.length) % online.members.length;
    const done = game?.turn === -1;
    let detail = i === 0 ? 'Chủ phòng' : 'Người chơi ' + (i + 1);
    if(game?.id==='tienlen')detail=tienBreakdown(seat);
    if (m.awayUntil) detail = 'Đang kết nối lại…';
    if (done) {
      if (game.id === 'xidach')
        detail = (seat === game.banker ? 'Cái · ' : '') + Cards.points(game.hands[seat]).label + (game.settled?.[seat] ? ' · Xét lúc cái ' + game.settled[seat].total : '');
      if (game.id === 'poker')
        detail = game.out[seat] ? 'Bỏ bài' : game.winners.includes(seat) ? 'Thắng' : 'So bài';
      if (ClassicRules.has(game.id)) detail = game.deltas[seat]>0?'Thắng':game.deltas[seat]<0?'Thua':'Hòa';
      if (Cards.isBetting(game.id)) detail = diceTable.summary(seat);
    }
    return `<div class="member" data-seat="${seat}">${mascot(Number(m.avatar))}
      <div><b>${safe(m.name)}${online.me === i ? ' (Bạn)' : ''}</b>
      <small>${detail}</small></div>
      <strong>${done ? signed(game.deltas[seat]) : signed(m.score)} ${roomUnit(online.id)}
      ${showFree ? '' : `<small>${done ? 'Tổng ' + signed(m.score) + ' · ' : ''}${m.wins} thắng</small>`}</strong></div>`;
  });
  const free = Rooms.capacity(online.id) - rows.length;
  if (showFree && free)
    rows.push(`<div class="member vacant"><i>${icon('people')}</i>Còn ${free} ghế trống</div>`);
  return rows.join('');
}
function roomScoring() {
  const count = online.mode === 'count';
  return `<div class="scoring">
    ${
      online.me === 0
        ? `<div class="switcher">
       <button data-do="room-mode" data-mode="round" aria-pressed="${!count}">Theo ván</button>
       <button data-do="room-mode" data-mode="count" aria-pressed="${count}">Đếm lá</button>
     </div>`
        : `<b>${count ? 'Đếm lá' : 'Theo ván'}</b>`
    }
    <small>${money(online.stake)} điểm ${count ? 'mỗi lá còn lại' : 'mỗi người thua'}</small>
  </div>`;
}
function renderWaitingRoom() {
  const { id, members, code, me } = online;
  main.className = 'waiting ' + id;
  main.innerHTML = `<section class="party">
    <div class="game-summary"><img src="${covers[id]}" alt=""><div><h2>${games[id][0]}</h2>
      <small>${onlineCaption(id)} · 30 giây/lượt</small><small class="room-stake">Mức cược · ${money(online.stake)} ${roomUnit(id)}</small></div></div>
    <div class="invitation">
      <div><small>Mã phòng</small><b>${code}</b></div>
      <button data-do="copy">${icon('copy')}${location.protocol === 'file:' ? 'Sao chép mã' : 'Sao chép link'}</button>
    </div>
    ${id === 'tienlen' ? roomScoring() : ''}
    <div class="roster">${playersList(true)}</div>
    ${social.me && members.length < Rooms.capacity(id) ? `<button data-social="invite-menu" class="btn invite-menu">${icon('people')}Mời người chơi</button>` : ''}
    ${
      me === 0
        ? button(
            'begin',
            icon('play') + 'Bắt đầu' + ' (' + members.length + '/' + Rooms.capacity(id) + ')',
            'gold',
            members.length < 2 || members.some(m => m.awayUntil)
          )
        : '<p class="centered">Chờ chủ phòng bắt đầu…</p>'
    }
  </section>`;
}
async function copyInvite() {
  const file = location.protocol === 'file:';
  const base = document.querySelector('meta[name=bai-vui-invite]')?.content || location.href.split('#')[0];
  const invite = file ? online.code : base + '#phong=' + online.code;
  try {
    await navigator.clipboard.writeText(invite);
    notify(file ? 'Đã sao chép mã phòng' : 'Đã sao chép liên kết mời');
  } catch {
    popup(
      'Mời bạn vào phòng',
      `<label class="field">Sao chép và gửi cho bạn bè<input value="${safe(invite)}" readonly></label>`
    );
    dialog.querySelector('input').select();
  }
}
function scoreContent() {
  const ranked = online.members.map((member, index) => ({ ...member, index }))
    .sort((a, b) => b.score - a.score);
  let rank = 1;
  const amount = n => n == null ? '—' :
    `<span class="${n > 0 ? 'gain' : n < 0 ? 'loss' : ''}">${signed(n)}</span>`;
  const rows = ranked.map((m, i) => {
    if (i && ranked[i - 1].score !== m.score) rank = i + 1;
    const me = m.index === online.me;
    return `<tr${me ? ' class="mine"' : ''}><td>${rank}</td>
      <th scope="row">${safe(m.name)}${me ? ' (Bạn)' : ''}</th>
      <td>${m.wins}/${m.played ?? '—'}</td><td>${amount(m.lastDelta)}</td>
      <td><b>${amount(m.score)}</b></td></tr>`;
  }).join('');
  return `<p class="note">Phòng ${online.code} · Ván ${online.round} · Mức cược ${money(online.stake)} ${roomUnit(online.id)}${online.id === 'tienlen' ? (online.mode === 'count' ? ' · Đếm lá' : ' · Theo ván') : ''}</p>
    <div class="ranking"><table aria-label="Xếp hạng theo tổng điểm"><thead><tr>
    <th>#</th><th>Người chơi</th><th>Thắng/ván</th><th>Ván cuối</th><th>Tổng</th>
    </tr></thead><tbody>${rows}</tbody></table></div>
    ${game ? `<details><summary>Chi tiết ván này</summary>${playersList()}</details>` : ''}
    ${game?.id === 'tienlen' ? tienChopLog() : ''}`;
}
function showScores(anchor) {
  popup('Bảng điểm', scoreContent(), 'room-scores', anchor);
}
function reactionsMenu(anchor) {
  popup(
    'Gửi biểu cảm',
    `<div class="emojis">${Rooms.reactions
      .map((x) => `<button data-do="react" data-emoji="${x}">${x}</button>`)
      .join('')}</div>`,
    'reactions-panel',
    anchor
  );
}
function rematchActions() {
  const players = online.members;
  const ready = players.filter((m) => m.ready).length;
  const repeat = Cards.isBetting(game.id) && !memberAt(0).ready ? diceTable.repeatButton() : '';
  return (
    button('home', icon('back') + 'Rời phòng', 'secondary') +
    button(
      'ready',
      repeat
        ? 'Đặt mới'
        : (memberAt(0).ready ? 'Đang chờ' : 'Chơi tiếp') + ' ' + ready + '/' + players.length,
      repeat ? 'secondary' : 'gold',
      memberAt(0).ready
    ) +
    repeat
  );
}
function confirmExit() {
  const message =
    online.me === 0
      ? 'Bạn là chủ phòng. Rời bàn sẽ đóng phòng cho tất cả người chơi.'
      : 'Bạn sẽ mất điểm phòng. Ván đang chơi sẽ dừng và mọi người về phòng chờ.';
  popup(
    'Rời phòng?',
    '<p>' +
      message +
      '</p><div class="choices">' +
      button('leave', 'Rời phòng', 'secondary') +
      button('close', 'Ở lại', 'gold') +
      '</div>'
  );
}
function startClock(until = Date.now() + Math.min(Rooms.turnTime, Number(online.remaining))) {
  clearInterval(clockTimer);
  const clock = main.querySelector('.clock');
  if (!clock) return;
  function tick() {
    const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    clock.textContent = seconds;
    clock.setAttribute('aria-label', 'Còn ' + seconds + ' giây');
    clock.style.setProperty('--time', (seconds * 1000) / Rooms.turnTime);
    clock.classList.toggle('urgent', seconds <= 5);
  }
  tick();
  clockTimer = setInterval(tick, 250);
}

function browseRooms(panel) {
  const entries = panel.querySelector('.room-entries');
  const refresh = panel.querySelector('[data-do="refresh-rooms"]');
  let timer, lastList;
  async function update() {
    clearTimeout(timer);
    if (!panel.isConnected) return;
    if (document.hidden || connection || dialog.open) {
      timer = setTimeout(update, 5000);
      return;
    }
    refresh.disabled = true;
    try {
      const response = await fetch('/api/room', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error();
      const { rooms } = await response.json();
      const available = rooms.map(info => Rooms.listing(info.code, info)).filter(Boolean);
      available.sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
      const key = JSON.stringify(available);
      if (key === lastList) return;
      lastList = key;
      const html = available.map(({ code, id, stake, count }) =>
        `<button class="room-entry" data-do="quick-join" data-code="${code}">
          <img src="${covers[id]}" alt="">
          <span><strong>${games[id][0]}</strong><small>${code} · ${money(stake)} ${roomUnit(id)}</small></span>
          <span class="room-seats">${icon('people')}${count}/${Rooms.capacity(id)}</span>
          <b>Vào</b>
        </button>`).join('');
      const content = html || '<p>Chưa có phòng công khai. Chọn trò bên dưới để tạo phòng.</p>';
      entries.innerHTML = content;
    } catch {
      lastList = undefined;
      entries.innerHTML = '<p>Không tải được danh sách. Hãy thử làm mới hoặc nhập mã phòng.</p>';
    } finally {
      refresh.disabled = false;
      if (panel.isConnected) timer = setTimeout(update, 10000);
    }
  }
  refresh.addEventListener('click', update);
  update();
}
