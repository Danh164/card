'use strict';

let onlineMode = false,
  online = null,
  connection,
  clockTimer;

function memberAt(seat) {
  return online.members[(online.me + seat) % online.members.length];
}
function onlineCaption(id) {
  const label = {xidach:'Xì dách', poker:'Hold’em', tienlen:'Miền Nam', taixiu:'Ba viên', baucua:'Sáu cửa'};
  return label[id] + ' · 2–' + Rooms.capacity(id) + ' người';
}
function onlineRules(id) {
  const common = [
    'Chơi online',
    'Chia sẻ mã phòng với bạn bè. Chủ phòng bắt đầu khi có ít nhất hai người. Mỗi lượt có 30 giây. Điểm chỉ tính trong phòng, không ảnh hưởng đến ví xu.',
  ];
  if (Cards.isDice(id)) return [common,
    ['Cùng đặt trong 30 giây', 'Mỗi phỉnh là 100 điểm. Nhấn Chốt cược để xác nhận. Khi tất cả đã chốt hoặc hết giờ, phòng lắc một lần cho mọi người. Ai chưa chốt sẽ không mất điểm. Mỗi người tính kết quả riêng với nhà cái ảo.'],
    ...rules[id]];
  if (id === 'xidach')
    return [
      common,
      [
        'Bàn 2–6 người',
        'Hai người đấu tay đôi. Từ 3 người, nhà cái đổi sau mỗi ván, chơi cuối cùng và so riêng với từng người. Người chơi dằn từ 16 điểm, nhà cái từ 17. Đạt 21, quắc hoặc đủ 5 lá thì dừng. Dù người khác đã quắc, nhà cái vẫn phải chơi đủ điểm. Cùng quắc thì hòa.',
      ],
      rules.xidach[1],
      rules.xidach[3],
      [
        'Hết giờ và tính điểm',
        'Hết giờ, máy rút đến khi được dằn hoặc đủ 5 lá. Mỗi cửa thắng hoặc thua 100 điểm, hòa giữ nguyên.',
      ],
    ];
  if (id === 'poker')
    return [
      common,
      ['Texas Hold’em', 'Ghép 2 lá riêng với 5 lá chung để lấy bộ 5 lá mạnh nhất. Thắng nếu tất cả đối thủ bỏ bài. Những người có bộ mạnh nhất ngang nhau chia đều tổng cược, điểm dư chia lần lượt từ sau vị trí D.'],
      ['Vị trí và lượt', 'Vị trí D đổi mỗi ván. Từ 3 người, hai ghế sau D lần lượt đặt 50 và 100 điểm. Với 2 người, D đặt 50. Người sau cược lớn đi trước vòng đầu, các vòng sau bắt đầu từ người còn chơi ngay sau D.'],
      ...rules.poker.slice(2, -1),
      [
        'Hết giờ và tính điểm',
        'Máy tự xem khi hết giờ, hoặc bỏ bài nếu phải theo. Mỗi người có 2.000 điểm để cược mỗi ván. Lãi hoặc lỗ được cộng vào điểm phòng.',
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
    [
      'Hết giờ và tính điểm',
      'Máy tự bỏ lượt khi hết giờ, hoặc đánh lá thấp nhất nếu mở vòng. Chủ phòng chọn theo ván (mỗi người thua trả 100 điểm) hoặc đếm lá (trả 100 điểm cho mỗi lá còn lại). Người về nhất nhận toàn bộ và được ghi 1 ván thắng.',
    ],
  ];
}

function roomForm(id, code = '') {
  popup(
    id ? 'Tạo phòng ' + games[id][0] : 'Vào phòng online',
    `<form id="room-form">
      ${
        id
          ? `<div class="game-summary"><img src="${covers[id]}" alt=""><div><b>${onlineCaption(id)}</b><small>30 giây mỗi lượt</small></div></div>
      <input name="game" type="hidden" value="${id}">`
          : `<label class="field">Mã phòng<input required name="code" placeholder="Nhập 6 ký tự" autocapitalize="characters" autocomplete="off" minlength="6" maxlength="6" value="${safe(code)}"></label>`
      }
      <label class="field">Tên hiển thị<input required name="name" maxlength="18" autocomplete="off" value="${safe(profile.name)}" ${social.me?'readonly':''}></label>
      <p class="note">Điểm phòng không ảnh hưởng đến ví xu. ${document.querySelector('meta[name=bai-vui-socket]') ? '' : 'Phòng kết nối trực tiếp qua PeerJS. Chỉ chia sẻ mã với bạn bè.'}</p>
      <p class="form-error" role="alert"></p>
      <button class="btn gold" type="submit">${id ? icon('plus') + 'Tạo phòng' : icon('people') + 'Vào phòng'}</button>
      ${social.enabled && !social.me ? '<button class="sign-link" type="button" data-social="room-login">Đăng nhập để mời bạn vào phòng</button>':''}
    </form>`
  );
  dialog.querySelector('input:not([type=hidden])').select();
}

function enterRoom(data) {
  if (connection) return;
  const id = data.get('game'),
    code = data.get('code')?.trim().toUpperCase();
  const name = data.get('name').trim();
  const form = dialog.querySelector('form');
  const error = form.querySelector('.form-error');
  if (!name) {
    error.textContent = 'Hãy nhập tên hiển thị.';
    return;
  }
  if (!id && !Rooms.validCode(code)) {
    error.textContent = 'Mã gồm 6 chữ cái hoặc số từ 2 đến 9.';
    return;
  }
  const submit = form.querySelector('button[type=submit]');
  submit.disabled = true;
  submit.textContent = 'Đang kết nối…';
  error.textContent = '';
  sound();
  const person = { name, avatar: profile.avatar };
  const request = id ? { type: 'create', id, person } : { type: 'join', code, person };
  openRoom(request,(text)=>{
    error.textContent = text;
    submit.disabled = false;
    submit.textContent = id ? 'Tạo phòng' : 'Vào phòng';
  });
}
function openRoom(request,fail,onJoin) {
  if (connection) return;
  if (social.cloud && social.me) request.person = {name:social.me.name,avatar:social.me.avatar};
  connection = connectRoom(request, (packet) => {
    if (packet.type === 'end' && !online) {
      disconnectRoom();
      return fail(packet.text);
    }
    const joined=packet.type === 'state' && !online;
    if (joined) {
      if (!social.me && request.person) {
        profile.name = request.person.name;
        save();
      }
      onlineMode = true;
      dialog.close();
    }
    receiveRoom(packet);
    if(joined) onJoin?.(packet.code);
  });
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
}
function disconnectRoom() {
  clearInterval(clockTimer);
  connection?.close();
  connection = null;
  online = null;
}
function roomAction(type, data = {}) {
  if (online) connection.send({ type, revision: online.revision, ...data });
}

function receiveRoom(packet) {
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
  if (packet.note) notify(packet.note);
  if (game?.turn === -1 && packet.game && previous.revision === online.revision) {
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
  renderGame(initial);
}

function onlineControls() {
  return `<button class="room-number" data-do="scores" title="Điểm phòng"><i class="signal"></i>${online.code}</button>
    ${tool('emoji', 'smile', 'Gửi biểu cảm')}`;
}
function playersList(showFree = false) {
  const rows = online.members.map((m, i) => {
    const seat = (i - online.me + online.members.length) % online.members.length;
    const done = game?.turn === -1;
    let detail = i === 0 ? 'Chủ phòng' : 'Người chơi ' + (i + 1);
    if (done) {
      if (game.id === 'tienlen') detail = tienBreakdown(seat);
      if (game.id === 'xidach') detail = (seat === game.banker ? 'Cái · ' : '') + Cards.points(game.hands[seat]).label;
      if (game.id === 'poker') detail = game.out[seat] ? 'Bỏ bài' : game.winners.includes(seat) ? 'Thắng' : 'So bài';
      if (Cards.isDice(game.id)) detail = diceTable.summary(seat);
    }
    return `<div class="member" data-seat="${seat}">${mascot(Number(m.avatar))}
      <div><b>${safe(m.name)}${online.me === i ? ' (Bạn)' : ''}</b>
      <small>${detail}</small></div>
      <strong>${done ? signed(game.deltas[seat]) : signed(m.score)} điểm
      ${showFree ? '' : `<small>${done ? 'Tổng ' + signed(m.score) + ' · ' : ''}${m.wins} thắng</small>`}</strong></div>`;
  });
  if (showFree)
    while (rows.length < Rooms.capacity(online.id))
      rows.push(`<div class="member vacant"><i>${icon('people')}</i>Đang chờ bạn vào…</div>`);
  return rows.join('');
}
function roomScoring() {
  const count = online.mode === 'count';
  return `<div class="scoring">
    ${online.me === 0 ? `<div class="switcher">
       <button data-do="room-mode" data-mode="round" aria-pressed="${!count}">Theo ván</button>
       <button data-do="room-mode" data-mode="count" aria-pressed="${count}">Đếm lá</button>
     </div>` : `<b>${count ? 'Đếm lá' : 'Theo ván'}</b>`}
    <small>${count ? '100 điểm mỗi lá còn lại' : '100 điểm mỗi người thua'}</small>
  </div>`;
}
function renderWaitingRoom() {
  const { id, members, code, me } = online;
  main.className = 'waiting ' + id;
  main.innerHTML = `<section class="party">
    <div class="game-summary"><img src="${covers[id]}" alt=""><div><h2>${games[id][0]}</h2>
      <small>${onlineCaption(id)} · 30 giây/lượt</small></div></div>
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
            members.length < 2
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
function showScores() {
  popup(
    'Phòng ' + online.code,
    `<p class="note">Ván ${Number(online.round)}${online.id === 'tienlen' ? (online.mode === 'count' ? ' · Đếm lá' : ' · Theo ván') : ''} · Điểm chỉ tính trong phòng.</p>
    ${playersList()}${button('close', 'Quay lại', 'gold')}`
  );
}
function reactionsMenu() {
  popup(
    'Gửi biểu cảm',
    `<div class="emojis">${Rooms.reactions
      .map((x) => `<button data-do="react" data-emoji="${x}">${x}</button>`)
      .join('')}</div>`
  );
}
function rematchActions() {
  const players = online.members;
  const ready = players.filter((m) => m.ready).length;
  return (
    button('home', icon('back') + 'Rời phòng', 'secondary') +
    (Cards.isDice(game.id) && !memberAt(0).ready ? diceTable.repeatButton() : '') +
    button(
      'ready',
      (memberAt(0).ready ? 'Đang chờ' : 'Chơi tiếp') + ' ' + ready + '/' + players.length,
      'gold',
      memberAt(0).ready
    )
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
function startClock() {
  const clock = main.querySelector('.clock');
  if (!clock) return;
  const until = Date.now() + Math.min(Rooms.turnTime, Number(online.remaining));
  function tick() {
    const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    clock.textContent = seconds;
    clock.style.setProperty('--time', (seconds * 1000) / Rooms.turnTime);
    clock.classList.toggle('urgent', seconds <= 5);
  }
  tick();
  clockTimer = setInterval(tick, 250);
}
