'use strict';
const main = document.querySelector('#main');
const header = document.querySelector('#header');
const dialog = document.querySelector('#dialog');
const games = {
  xidach: ['Xì dách', 'Tay đôi · Làm cái'],
  poker: ['Poker', 'Hold’em · 2–6 ghế'],
  tienlen: ['Tiến lên', 'Theo ván · Đếm lá'],
  taixiu: ['Tài xỉu', '39 cửa cược'],
  baucua: ['Bầu cua', 'Sáu linh vật'],
  bass: ['Bass', 'Xèng trái cây'],
  duangua: ['Đua ngựa', 'Sáu chiến mã'],
  sam: ['Sâm', 'Đánh hết 10 lá'],
  bala: ['Ba lá', 'So điểm ba lá'],
  catte: ['Cát tê', 'Sáu vòng bài'],
  maubinh: ['Mậu binh', 'Xếp ba chi'],
  phom: ['Phỏm', 'Ăn bài · Hạ phỏm'],
};
const covers = {
  xidach: 'assets/xidach.webp',
  poker: 'assets/poker.webp',
  tienlen: 'assets/tienlen.webp',
  taixiu: 'assets/taixiu.webp',
  baucua: 'assets/baucua.webp',
  bass: 'assets/bass-retro.webp',
  duangua: 'assets/duangua.webp',
  sam: 'assets/sam.webp',
  bala: 'assets/bala.webp',
  catte: 'assets/catte.webp',
  maubinh: 'assets/maubinh.webp',
  phom: 'assets/phom.webp',
};
const icons = {
  replay: '<path d="M3 11a9 9 0 1 1 2.5 7M3 5v6h6M12 7v5l3 2"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  cloud:
    '<path d="M7 19a5 5 0 1 1-1-10 6.5 6.5 0 0 1 12.5 1A4.5 4.5 0 0 1 18 19H7Z"/><path d="m9 13 2 2 4-4"/>',
  sound:
    '<path fill="currentColor" stroke-width="1.5" d="M3 9h4l5-4v14l-5-4H3Z"/><path d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
  mute: '<path fill="currentColor" stroke-width="1.5" d="M3 9h4l5-4v14l-5-4H3Z"/><path d="m16 10 5 5m0-5-5 5"/>',
  settings:
    '<path fill="currentColor" fill-rule="evenodd" stroke-width="1.4" d="m10 2-.5 2.2-2 1.2-2.2-.7-2.2 3.7L4.8 10v3.6l-1.7 1.8 2.2 3.8 2.2-.7 2 1.2.5 2.2h4l.5-2.2 2-1.2 2.2.7 2.2-3.8-1.7-1.8V10l1.7-1.6-2.2-3.7-2.2.7-2-1.2L14 2Zm2 5.9a4.1 4.1 0 1 0 .01 0Z"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  plus: '<path stroke-width="3.2" d="M5 12h14M12 5v14"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
  info: '<circle cx="12" cy="12" r="9" stroke-width="1.8"/><path d="M12 11v5M12 7.5v.1" stroke-width="2.4"/>',
  play: '<path d="M6 4.7Q6 2 8.5 3.5l12 7q2.5 1.5 0 3l-12 7Q6 22 6 19.3Z" fill="currentColor" stroke="none"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  hint: '<path d="M10 21h4M9 17c0-4-4-3-4-9a7 7 0 0 1 14 0c0 6-4 5-4 9Z"/>',
  sort: '<path d="M4 6h8M4 12h6M4 18h4M17 4v16m-4-4 4 4 4-4"/>',
  cards:
    '<rect x="9" y="4" width="11" height="16" rx="2" transform="rotate(10 14 12)"/><path d="M6 18 2 6l4-1.5"/>',
  bot: '<rect x="3" y="7" width="18" height="14" rx="5"/><path d="M12 3v4M9 3h6M1 12v4m22-4v4M8 12v2m8-2v2m-6 3h4"/>',
  people:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1M16 5a3.5 3.5 0 0 1 0 6.5M18 14q4 1 4 6"/>',
  ticket: '<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM14 6v2m0 3v2m0 3v2M7 12h3"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M4 16q-1-1-1-3V6q0-3 3-3h7q2 0 3 1"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14q4 5 8 0M9 9v1m6-1v1"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 0Q13 10 23 12Q13 14 12 24Q11 14 1 12Q11 10 12 0"/>',
};
function icon(id) {
  return (
    '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    icons[id] +
    '</svg>'
  );
}
const money = (v) => Number(v).toLocaleString('vi-VN');
const signed = (v) => (v > 0 ? '+' : '') + money(v);
const coin = '<i class="coin" aria-hidden="true"></i>';
const mascot = (n, extra = '') => '<i class="avatar a' + n + ' ' + extra + '" aria-hidden="true"></i>';
const art = (type) => '<i class="art ' + type + '" aria-hidden="true"></i>';
const today = () => new Date().toLocaleDateString('sv-SE');
function safe(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
function tool(action, glyph, label) {
  return `<button class="tool" data-do="${action}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
}
function button(action, label, cls = '', disabled = false) {
  return `<button data-do="${action}" class="btn ${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}

let storeKey, profile;
function loadProfile(account, remote) {
  storeKey =
    'baivui.v1' + (account ? (social.cloud ? '.cloud.' + account.id : '.user.' + account.username) : window.gameShelfProfile ? '.shelf.'+window.gameShelfProfile.id : '');
  profile = {
    name: 'Người chơi',
    avatar: 0,
    coins: 10000,
    stake: 100,
    history: [],
    lastDiceBets: {},
    played: 0,
    wins: {},
    sound: true,
    music: true,
    effects: true,
    fast: false,
    coach: true,
    handOrder: 'rank',
    manualReveal: false,
    motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    gift: '',
  };
  try {
    const saved = remote ?? JSON.parse(localStorage.getItem(storeKey));
    if (saved) Object.assign(profile, saved);
  } catch {
    /* Keep playing if this browser blocks local storage. */
  }
  for (const id of Object.keys(games)) profile.wins[id] ??= 0;
  if (!account && window.gameShelfProfile) {
    profile.name=window.gameShelfProfile.name.slice(0,16);
    profile.nameChosen=true;
  }
  if (account) {
    profile.name = account.name;
    profile.avatar = account.avatar;
  }
}
loadProfile(null);
function save(localOnly = false) {
  try {
    localStorage.setItem(storeKey, JSON.stringify(profile));
  } catch {
    /* Session only. */
  }
  if (!localOnly) social.saveProgress();
}
let game = null,
  timer,
  toastTimer,
  pendingGame;
// Manual opening is local. The rules engine keeps the original hand.
const faceDown = new Set();
let selection = [],
  anchorCard,
  cardOffers = [],
  turnOptions = [],
  guide,
  suggestedMove;
function notify(message) {
  const el = document.querySelector('#toast');
  clearTimeout(toastTimer);
  el.textContent = message;
  el.classList.add('show');
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function renderHeader() {
  social.status();
  document.body.classList.toggle('still', !profile.motion);
  document.body.classList.toggle('in-game', !!game);
  const title = game ? games[game.id][0] : online ? 'Phòng chờ' : 'Sảnh trò chơi';
  header.classList.toggle('connected', !!online);
  document.title = 'Casino TechNews · ' + title;
  header.innerHTML = `<div class="topbar">
    ${
      game || online
        ? `<div class="table-heading">${tool('home', 'back', 'Về sảnh')}<strong>${title}</strong>${tool('help', 'info', 'Luật chơi')}</div>`
        : '<div class="brand"><img src="assets/mark.svg" alt=""><span>Casino <b>TechNews</b></span></div>'
    }
    ${online ? '<div class="turn-strip" role="status" hidden></div>' : ''}
    <div class="controls">
      ${online ? onlineControls() : `<button class="balance" title="Nhận xu miễn phí" data-do="gift">${coin}<b>${money(profile.coins)}</b><span>${icon('plus')}</span></button>`}
      ${game || online ? '' : social.header()}
      ${game || online ? '' : `<button class="profile" data-do="profile" aria-label="Hồ sơ người chơi">${mascot(profile.avatar)}<span>${safe(profile.name)}</span>${icon('down')}</button>`}
      <div class="tools">${tool('sound', profile.sound ? 'sound' : 'mute', profile.sound ? 'Tắt âm thanh' : 'Bật âm thanh')}${tool('settings', 'settings', 'Cài đặt')}</div>
    </div>
  </div>`;
  if (online) roomLink.render();
  positionPanel();
  // Match the background track to the current solo or online game.
  soundtrack.sync();
}
function lobby() {
  classicTable.stop();
  clearSoloClock();
  tableFX.stop();
  faceDown.clear();
  clearTimeout(timer);
  game = null;
  pendingGame = null;
  renderHeader();
  main.className = 'lobby expanded-lobby' + (onlineMode ? ' multiplayer' : '');
  const recent = profile.history[0]?.id;
  const lastBet = diceTable.savedBet(recent);
  const quick =
    !onlineMode && recent && Object.hasOwn(games, recent)
      ? `<button class="quick-game" data-do="${lastBet ? 'replay-dice' : 'start'}" data-id="${recent}">${icon('replay')}Chơi lại ${games[recent][0]}${lastBet ? ' · ' + money(diceTable.total(lastBet)) + ' xu' : ''}</button>`
      : onlineMode
        ? 'Tạo phòng hoặc nhập mã của bạn bè'
        : 'Chọn trò bạn thích để bắt đầu';
  const title = onlineMode
    ? 'Chơi cùng bạn'
    : social.me
      ? 'Chào, ' + safe(profile.name) + '!'
      : 'Sảnh trò chơi';
  main.innerHTML = `
    <div class="welcome">
      <div class="greeting">
        <img src="assets/dealer-cat.webp" alt="" draggable="false">
        <div><h1>${title}</h1><div class="quick-line">${quick}</div></div>
      </div>
    <nav class="modes" aria-label="Chế độ chơi">
      <div class="switcher">
        <button data-do="solo" aria-pressed="${!onlineMode}">${icon('bot')}Chơi với máy</button>
        <button data-do="online" aria-pressed="${onlineMode}">${icon('people')}Chơi online<i class="signal"></i></button>
      </div>
      <button class="enter-code" data-do="join">${icon('ticket')}Nhập mã</button>
    </nav>
    </div>
    ${onlineMode && social.enabled ? `<section class="room-browser" aria-label="Danh sách phòng">
      <div class="room-toolbar"><h2>Phòng đang chờ</h2>
        <button data-do="refresh-rooms">${icon('replay')}Làm mới</button>
      </div>
      <div class="room-entries"><p>Đang tìm phòng…</p></div>
    </section>` : ''}
    <section class="covers" aria-label="Trò chơi">
      ${Object.entries(games)
        .map(
          ([id, [name, subtitle]]) => `
        <article class="cover ${id}">
          <button class="launch" data-do="start" data-id="${id}" aria-label="${onlineMode ? 'Tạo phòng' : 'Chơi ngay'} ${name}">
            <img src="${covers[id]}" alt="" draggable="false">
            <span class="shade"></span>
            <span class="shimmer">${icon('star')}</span>
            <span class="cover-text"><strong>${name}</strong><span class="subtitle">${onlineMode ? onlineCaption(id) : subtitle}</span></span>
            <span class="play gold">${onlineMode ? icon('plus') + 'Tạo phòng' : icon('play') + 'Chơi ngay'}</span>
          </button>
          <button class="info" data-do="help" data-id="${id}" aria-label="Cách chơi ${name}" title="Cách chơi ${name}">${icon('info')}</button>
        </article>`
        )
        .join('')}
    </section>
    <div class="lobby-foot"><nav class="dock" aria-label="Tiện ích">
      ${[
        ['gift', 'Quà hằng ngày'],
        ['awards', 'Thành tích'],
        ['history', 'Lịch sử'],
        ['help', 'Hướng dẫn'],
      ]
        .map(
          ([key, name]) =>
            `<button data-do="${key}">${art(key)}<span>${name}</span>${key === 'gift' && today() !== profile.gift ? '<i class="badge"></i>' : ''}</button>`
        )
        .join('')}
    </nav>
    <div class="desk-summary">
      ${social.cloud && social.me ? `<button class="cloud-state" data-social="sync">${icon('cloud')}<span data-save-label>${social.saveLabel()}</span></button>` : ''}
      ${
        onlineMode
          ? `<button data-social="open" class="quick-settings">${icon('people')}${social.me ? 'Mời bạn chơi' : 'Đăng nhập để mời bạn'}</button>`
          : ''
      }
    </div></div>`;
  if (onlineMode && social.enabled) browseRooms(main.querySelector('.room-browser'));
}

function stakePicker(id, room = false, preferred = profile.stake, mode = 'round') {
  const currency = room ? (ClassicRules.has(id)?'xu phòng':'điểm') : 'xu';
  const selected = Rooms.stakes.includes(preferred) ? preferred : 100;
  const chips = Rooms.stakes
    .map(
      (n) => `<label>
    <input type="radio" name="stake" aria-label="${n} ${currency}" value="${n}" ${selected === n ? 'checked' : ''}>
    <span class="stake-chip">${n}</span>
  </label>`
    )
    .join('');
  const scoring =
    id === 'tienlen'
      ? `<div class="scoring-pick">
    <label><input type="radio" name="mode" value="round" ${mode !== 'count' ? 'checked' : ''}><span>Theo ván</span></label>
    <label><input type="radio" name="mode" value="count" ${mode === 'count' ? 'checked' : ''}><span>Đếm lá</span></label>
  </div>`
      : '';
  return `<fieldset class="stake-picker" data-game="${id}">
    <legend>Mức cược <small>· ${currency}</small></legend>
    <div class="stake-options">${chips}</div>
    ${scoring}
    <output aria-live="polite"></output>
  </fieldset>`;
}
function updateStakeInfo() {
  const picker = dialog.querySelector('.stake-picker');
  if (!picker) return;
  const { game: id } = picker.dataset;
  const form = picker.form;
  const room = form.id === 'room-form';
  const stake = Number(form.elements.stake.value);
  const unit = room ? (ClassicRules.has(id)?' xu phòng':' điểm') : ' xu';
  const amount = money(stake) + unit;
  let text;
  if (id === 'bass') text = 'Mỗi phỉnh ' + amount + (room ? ' · Không giới hạn phỉnh' : ' · Đặt theo số dư');
  else if (Cards.isBetting(id)) text = 'Mỗi phỉnh ' + amount + ' · Tối đa 10 phỉnh';
  else if (!room && Practice.supports(id))
    text = Practice.preview(form, id, Number(form.elements.seats.value), stake);
  else if (id === 'poker') text = 'Cược nhỏ ' + money(stake / 2) + ' · Cược lớn ' + amount;
  else if (id === 'tienlen')
    text = (form.elements.mode.value === 'count' ? amount + ' mỗi lá' : amount + ' mỗi ván') + ' · Tính chặt riêng' + (room?'':' · Cần '+money(Cards.tienMinimum(stake,form.elements.mode.value))+' xu');
  else if (ClassicRules.has(id)) {
    text = amount + (id==='sam'?' mỗi lá còn lại':id==='maubinh'?' mỗi chi so với từng đối thủ':' mỗi người thua');
    if(!room) text += ' · '+(ClassicRoom.soloSeats(id)-1)+' máy · Cần '+money(ClassicRoom.soloMinimum(id,stake))+' xu';
  }
  else text = room ? 'Mỗi cửa ' + amount : 'Thắng hoặc thua ' + amount + ' mỗi ván';
  picker.querySelector('output').textContent = text;
}
function chooseStake(id, anchor) {
  const last = profile.lastDiceBets[id]?.stake;
  popup(
    games[id][0],
    `<form id="stake-form" data-id="${id}">
      ${Practice.supports(id) ? Practice.picker(id) : ''}
      ${stakePicker(id, false, last ?? profile.stake)}
      ${id === 'bass' && profile.lastDiceBets.bass?.bet?.[0] && !diceTable.savedBet(id) ? '<p class="note">Máy mới thay Anh đào bằng Đu đủ. Hãy chọn lại các cửa ở ván đầu tiên.</p>' : ''}
      <button type="submit" class="btn gold">${icon('play')}Vào bàn</button>
      ${id === 'taixiu' ? '<button type="button" class="tx-open" data-do="dice-try">' + icon('hint') + ' Bàn thử · Không tính xu</button>' : ''}
    </form>`,
    'stake-panel',
    anchor
  );
  updateStakeInfo();
}
function start(id, replay = false, mode = replay ? game.mode : 'round', lastBet = null, seats = replay ? game.hands?.length : 2) {
  document.querySelector('#toast').classList.remove('show');
  const minimum = lastBet
    ? diceTable.total(lastBet)
    : Practice.supports(id) ? Practice.minimum(id,profile.stake,seats)
    : ClassicRules.has(id) ? ClassicRoom.soloMinimum(id,profile.stake) : id==='tienlen' ? Cards.tienMinimum(profile.stake,mode) : profile.stake;
  if (profile.coins < minimum) {
    pendingGame = { id, replay, mode, minimum, lastBet, seats };
    showGift();
    return;
  }
  if (ClassicRules.has(id)) return classicTable.start(id,replay);
  if (dialog.open) dialog.close();
  clearSoloClock();
  clearTimeout(timer);
  if (Practice.supports(id))
    game = Practice.deal(id, profile.stake, profile.coins, seats, replay ? game : null);
  if (id === 'tienlen')
    game = new Cards.TienLen(profile.stake, replay ? game.owner : null, undefined, 4, mode);
  if (Cards.isBetting(id)) {
    if (lastBet) profile.stake = lastBet.stake;
    game = new Cards.BettingGame(id, profile.stake);
    if (lastBet) game.place(0, lastBet.bet);
  }
  faceDown.clear();
  if (profile.manualReveal && game.turn !== -1 && Practice.supports(id))
    game.hands[0].forEach((c) => faceDown.add(c));
  selection = [];
  window.scrollTo(0, 0);
  if (game.turn === -1) settle();
  else renderHeader();
  main.className = 'room ' + id;
  renderGame(true);
}
function settle() {
  document.querySelector('#toast').classList.remove('show');
  profile.coins += game.delta;
  if (Cards.isBetting(game.id)) profile.lastDiceBets[game.id] = { stake: game.stake, bet: game.bets[0] };
  if (game.id === 'bass') profile.lastDiceBets.bass.bassVersion = Cards.bass.version;
  profile.played++;
  if (game.id==='tienlen'?game.owner===0:game.delta>0) profile.wins[game.id]++;
  profile.history.unshift({
    id: game.id,
    mode: game.mode,
    ...(Practice.supports(game.id) ? { seats: game.hands.length } : {}),
    dice: game.dice,
    bassVersion: game.id === 'bass' ? Cards.bass.version : undefined,
    delta: game.delta,
    ...(game.id==='sam'?{baseDelta:game.samBase[0],reportDelta:game.samReport[0],denDelta:game.samDenDeltas[0],chopDelta:game.samChopDeltas[0],rotDelta:game.samRotDeltas[0]}:{}),
    ...(game.id==='tienlen'?{baseDelta:game.baseDeltas[0],chopDelta:game.chopDeltas[0],rotDelta:game.rotDeltas[0],whiteDelta:game.whiteDeltas[0],white:game.white?.label}:{}),
    at: Date.now(),
  });
  profile.history.length = Math.min(50, profile.history.length);
  save();
  renderHeader();
}
// A decision has one deadline. Opening a panel, revealing cards or sorting
// the hand redraws the UI without buying extra time.
let soloDeadline = 0,
  soloTimer;
function clearSoloClock() {
  clearTimeout(soloTimer);
  clearInterval(clockTimer);
  soloDeadline = 0;
}
function expireSoloTurn() {
  if (!soloDeadline || online || !game) return false;
  const remaining = soloDeadline - Date.now();
  if (remaining > 0) return false;
  const forced = game.id === 'tienlen' && !turnOptions.length;
  clearSoloClock();
  faceDown.clear();
  selection = [];
  if (dialog.open) dialog.close();
  const message = game.turn === 0 ? Cards.expireTurn(game) : 'Đã lật bài';
  updateGame();
  if (!forced) notify('Hết giờ · ' + message);
  return true;
}
function startSoloClock() {
  if (game.turn !== 0 && !faceDown.size) return clearSoloClock();
  if (!soloDeadline) {
    const forced = game.id === 'tienlen' && game.table && !turnOptions.length;
    const delay = forced ? Rooms.passTime : Rooms.turnTime;
    soloDeadline = Date.now() + delay;
    soloTimer = setTimeout(function checkDeadline() {
      if (!expireSoloTurn() && soloDeadline) {
        soloTimer = setTimeout(checkDeadline, Math.max(1, soloDeadline - Date.now()));
      }
    }, delay);
  }
  startClock(soloDeadline);
}
function schedule() {
  clearTimeout(timer);
  if (ClassicRules.has(game?.id)) return online ? undefined : classicTable.schedule();
  if (online || !game || faceDown.size || game.turn <= 0 || dialog.open || document.hidden) return;
  const forced = game.id === 'tienlen' && game.mustPass();
  timer = setTimeout(
    () => {
      game.bot();
      updateGame();
    },
    Math.max(
      tableFX.remaining() + (profile.fast ? 25 : 155),
      profile.fast ? 300 : forced ? Rooms.passTime : game.id === 'tienlen' ? 840 : 960
    )
  );
}
function updateGame() {
  clearSoloClock();
  if (game.turn === -1) {
    selection = [];
    settle();
  }
  renderGame();
}
function player(i) {
  if (i === 0) return 'Bạn';
  if (online) return memberAt(i).name;
  if (game.id === 'xidach' && !game.practice) return 'Nhà cái';
  if (game.practice && i >= 4) return i === 4 ? 'Sói Bạc' : 'Hổ Vàng';
  return ['Mèo Cam', 'Gấu Trúc', 'Cáo Đỏ', 'Thỏ Trắng'][(profile.avatar + i) % 4];
}
function seat(i, label, extra = '') {
  const current = game.turn === i;
  const avatar = online ? Number(memberAt(i).avatar) : (profile.avatar + i) % 4;
  return `<div class="seat ${current ? 'current' : ''} ${extra}" data-seat="${i}"${current ? ' aria-current="true"' : ''}>
    ${mascot(avatar)}
    <span><b><span class="seat-name">${safe(player(i))}</span>${game.button === i ? ' <em title="Người chia bài">D</em>' : ''}${game.banker === i ? '<em class="banker">Cái</em>' : ''}</b>
    <small>${label}</small></span>
    ${(online ? current : i === 0 && (current || faceDown.size)) ? '<time class="clock"></time>' : ''}
  </div>`;
}
const suitNames = ['bích', 'tép', 'rô', 'cơ'];
// Positions on a playing card, in percent. Keep overlapped hands simple.
function cardCenter(r, suit, compact) {
  if (['K', 'Q', 'J'].includes(r)) return '<span class="pip"><span class="royal ' + r + '"></span></span>';
  if (r === 'A' || compact) return '<span class="pip">' + suit + '</span>';
  const count = Number(r),
    locations = [];
  if (count < 4) locations.push([50, 22], [50, 78]);
  else {
    const rows = count >= 9 ? [14, 38, 62, 86] : count >= 6 ? [14, 50, 86] : [14, 86];
    for (const y of rows) locations.push([38, y], [62, y]);
  }
  if ([3, 5, 9].includes(count)) locations.push([50, 50]);
  if (count === 7 || count === 8) locations.push([50, 32]);
  if (count === 8) locations.push([50, 68]);
  if (count === 10) locations.push([50, 26], [50, 74]);
  return (
    '<span class="pip pattern">' +
    locations
      .map(
        ([x, y]) =>
          '<i class="' +
          (y > 50 ? 'down' : '') +
          '" style="left:' +
          x +
          '%;top:' +
          y +
          '%">' +
          suit +
          '</i>'
      )
      .join('') +
    '</span>'
  );
}
function card(c, clickable = false, options = null) {
  if (faceDown.has(c)) {
    const index = game.hands[0].indexOf(c);
    return `<button class="card back sealed" data-do="reveal" data-i="${index}" aria-label="Lật lá thứ ${index + 1}"></button>`;
  }
  if (c === null) return '<i class="card back" aria-label="Bài úp"></i>';
  if (c === undefined) return '<i class="card empty"></i>';
  const r = Cards.ranks[Cards.rank(c)],
    suit = Cards.suits[c % 4];
  const red = c % 4 >= 2 ? 'red' : '';
  const tag = clickable ? 'button' : 'span';
  const selected = options?.selected ?? selection.includes(c);
  const action = clickable ? `data-do="${options?.classic?'classic-select':'select'}" ${options?.classic?'data-i':'data-c'}="${Number(c)}" aria-pressed="${selected}" ${options?.disabled?'disabled':''}` : '';
  const corner = `<span class="corner">${r}<small>${suit}</small></span>`;
  const pip = cardCenter(r, suit, options?.compact || game.id === 'tienlen');
  return `<${tag} class="card ${options?.classic?'classic-select':''} ${options?.hintClass||''} ${red} ${r === '10' ? 'ten' : r === 'A' ? 'ace' : ''}" data-value="${Number(c)}" aria-label="${r} ${suitNames[c % 4]}" ${action}>${corner}${pip}${corner}</${tag}>`;
}
function hand(cards, cls = '', clickable = false) {
  return `<div class="hand ${cls} ${cards.length >= 8 ? 'dense' : cards.length === 5 ? 'five' : ''}" style="--n:${cards.length}">${cards.map((c) => card(c, clickable)).join('')}</div>`;
}
function stakeLabel(label, n) {
  return `<span class="stake" data-amount="${Number(n)}">${label} ${coin}<b>${money(n)}</b></span>`;
}
function otherSeats(render) {
  if (game.hands.length === 2) return render(1);
  return (
    '<div class="opponents">' +
    game.hands
      .slice(1)
      .map((_, i) => render(i + 1))
      .join('') +
    '</div>'
  );
}
function xiScore(score, hidden) {
  if (hidden) return '<div class="xi-score"><span>Điểm của bạn</span><b>—</b><div class="xi-meter"><i></i></div></div>';
  const value = Math.min(score.total, 21);
  return `<div class="xi-score ${score.total > 21 ? 'over' : score.score >= 90 ? 'special' : ''}">
    <span>Điểm của bạn</span><b>${score.total}<small>/21</small></b>
    <div class="xi-meter" role="meter" aria-label="Điểm bài" aria-valuemin="0" aria-valuemax="21" aria-valuenow="${value}" aria-valuetext="${safe(score.label)}"><i style="--score:${value / 21}"></i><em></em></div></div>`;
}
function pokerStreet(round) {
  return `<div class="poker-streets" aria-label="Vòng chia bài">${['Pre-flop', 'Flop', 'Turn', 'River'].map((label, i) =>
    `<span class="${i === round ? 'active' : i < round ? 'past' : ''}"${i === round ? ' aria-current="step"' : ''}>${label}</span>`).join('')}</div>`;
}
function tienProgress(n) {
  return `<div class="tien-progress" aria-label="Đã đánh ${13 - n} trên 13 lá"><span>Đã đánh ${13 - n}/13</span><div class="mini-meter"><i style="--played:${(13 - n) / 13}"></i></div></div>`;
}
function renderXiDach() {
  if (game.practice && !online) return XiPractice.render();
  const [you, dealer] = game.hands;
  const yourScore = Cards.points(you);
  const banker = game.banker === 0;
  const canSettle = banker && game.turn === 0 && game.canStand;
  const ownResult = game.settled?.[0];
  function opponent(i) {
    const settled = game.settled?.[i];
    const label = game.hidden && !settled ? 'Bài úp' : Cards.points(game.hands[i]).label;
    const cards = game.hidden && !online ? [dealer[0], null] : game.hands[i];
    const control = settled
      ? `<span class="xi-settled">Cái ${settled.total} · ${signed(settled.delta)}</span>`
      : canSettle
        ? `<button class="xi-check" data-do="xi-check" data-i="${i}" aria-label="Xét bài ${safe(player(i))}">Xét</button>`
        : '';
    return `<div class="spot">${seat(i, label)}${hand(cards, 'dealers')}${control}</div>`;
  }
  const message =
    ownResult ? `Đã xét · Cái ${ownResult.total} điểm · Bạn ${signed(ownResult.delta)} điểm`
    : game.turn > 0
      ? online
        ? player(game.turn) + (game.turn === game.banker ? ' đang làm cái…' : ' đang rút bài…')
        : game.hidden
          ? 'Nhà cái đang lật bài…'
          : dealer.length < 5 && Cards.points(dealer).total < 17
            ? 'Nhà cái dưới 17 điểm, rút thêm…'
            : 'Đang so bài…'
      : banker
        ? canSettle ? 'Chọn Xét dưới từng cửa hoặc rút thêm.' : 'Cần ít nhất 15 điểm để xét bài.'
        : !game.canStand
          ? 'Bạn cần ít nhất 16 điểm để dằn.'
          : 'Bạn có '+yourScore.total+' điểm · Rút thêm hoặc dằn để so bài.';
  return {
    table:
      otherSeats(opponent) +
      `
      <div class="middle">${xiScore(yourScore, faceDown.size > 0)}${stakeLabel(game.banker != null ? 'Mỗi cửa' : 'Mức chơi', game.stake)}</div>
      <div class="spot mine">${hand(you)}${seat(0, faceDown.size ? 'Bài úp' : yourScore.label)}</div>`,
    message,
    actions:
      button('stand', banker ? 'Xét tất cả' : 'Dằn bài', 'secondary', game.turn !== 0 || !game.canStand) +
      button('hit', icon('plus') + 'Rút bài', 'gold', game.turn !== 0),
  };
}
function renderPoker() {
  function playerArea(i) {
    const hide = i !== 0 && (game.turn !== -1 || game.out[i] || game.folded !== undefined);
    const holding = hide ? [null, null] : game.hands[i];
    const action =
      game.turn < 0
        ? signed(game.deltas[i]) + (online ? ' điểm' : ' xu')
        : safe(game.last[i]) + (!game.out[i] && game.bets[i] ? ' ' + money(game.bets[i]) : '');
    const winner = game.turn < 0 && game.winners.includes(i);
    const wager = game.turn >= 0 && game.bets[i] > 0;
    const contribution = wager ? ' data-committed="' + i + '"' : '';
    return `<div class="spot ${i ? '' : 'mine'} ${game.out[i] ? 'folded' : ''}${winner ? ' poker-won' : ''}">
        ${seat(i, coin + money(game.stack - game.paid[i]))}
        ${hand(holding)}
        <div class="hand-label"><b>${game.out[i] && game.turn < 0 ? 'Bỏ bài' : hide || (i === 0 && faceDown.size) ? '' : game.label(i)}</b><small${contribution} class="${wager && !game.out[i] ? 'poker-in' : ''}">${action}</small></div>
      </div>`;
  }
  const board = [...game.board];
  while (board.length < 5) board.push(undefined);
  const call = game.turn === 0 && game.cost ? 'Theo ' + money(game.cost) : 'Xem';
  const message =
    game.turn === game.hands.length
      ? game.round === 3
        ? 'Đang so bài…'
        : 'Đang chia bài…'
      : game.turn > 0
        ? player(game.turn) + ' đang suy nghĩ…'
        : 'Lượt của bạn' +
          (game.cost
            ? ' · Cần thêm ' + money(game.cost) + (online ? ' điểm' : ' xu') + ' để theo'
            : ' · Bạn có thể xem hoặc cược');
  return {
    table:
      otherSeats(playerArea) +
      `<div class="middle">${pokerStreet(game.round)}<div class="pot" data-round="${game.round}" data-done="${game.turn === -1}">${stakeLabel('Tổng cược', game.pot)}${PokerPractice.controls(game)}</div>${hand(board, 'board')}</div>` +
      playerArea(0),
    message,
    actions:
      button('fold', 'Bỏ bài', 'danger-btn', game.turn !== 0) +
      button('call', call, 'secondary', game.turn !== 0) +
      button('raise', Math.max(...game.bets) ? 'Tố' : 'Cược', 'gold', game.turn !== 0 || !game.canRaise),
  };
}
const handOrders = {
  rank: 'Tăng dần',
  descending: 'Giảm dần',
  pairs: 'Gom đôi',
  runs: 'Gom sảnh',
  suit: 'Theo chất',
};
function handOrderControl() {
  return `<button class="btn hand-order" data-do="sort" title="Bấm để đổi cách xếp bài">
    <span>${icon('sort')}Xếp bài</span>
    <span class="order-name" aria-live="polite">${handOrders[profile.handOrder] || handOrders.rank}</span>
  </button>`;
}
function moveLabel(move) {
  const first = Cards.ranks[Cards.rank(move.cards[0])];
  const high = Cards.ranks[Cards.rank(move.high)];
  if (move.n === 1) return 'Lẻ ' + high + Cards.suits[move.high % 4];
  const ranks = first === high ? first : first + '–' + high;
  return move.name + ' ' + ranks;
}
function tienMessage(move) {
  if (game.turn > 0)
    return game.passed.has(0) ? 'Bạn đã bỏ lượt · Đợi vòng mới' : player(game.turn) + ' đang đánh…';
  if (!turnOptions.length) return 'Không có bài chặn · Tự bỏ lượt…';
  if (move) return moveLabel(move) + ' · ' + move.n + ' lá';
  if (guide.suggestions.length) return 'Chạm tên bộ phía trên để đánh ngay';
  if (game.opening && !selection.includes(0)) return 'Chọn bộ có 3 bích để mở đầu';
  if (selection.length) return game.table ? 'Bộ này không chặn được' : 'Các lá này không ghép được';
  return game.table ? 'Chọn lá sáng để chặn hoặc bỏ lượt' : 'Chọn một lá để xem cách ghép bộ';
}
function renderTienLen() {
  // Recompute for each table state, never from an opponent’s hidden hand.
  turnOptions = game.turn === 0 ? game.options() : [];
  const others = game.hands
    .slice(1)
    .map((_, index) => {
      const i = index + 1;
      const count = game.hands[i].length;
      const out = game.passed.has(i);
      const label = out && game.turn >= 0 ? 'Bỏ lượt' : count ? count + ' lá' : 'Về nhất';
      return `<div class="bot ${out ? 'passed' : ''}">
      ${seat(i, TienReview.seatLabel(i, label))}
      <div class="mini">${Array.from({ length: Math.min(5, count) }, () => card(null)).join('')}</div>
    </div>`;
    })
    .join('');
  const headline = game.white
    ? `<div class="last-play tien-white">⚡ Tới trắng · ${safe(player(game.owner))} · ${safe(game.white.label)}</div>`
    : game.table
    ? `<div class="last-play">${safe(player(game.owner))} · ${safe(game.table.name)}</div>`
    : '<span class="lead">' +
      (game.opening ? 'Mở đầu với 3♠' : safe(player(game.turn)) + ' đi trước') +
      '</span>';
  const pile = game.white?.cards || game.table?.cards;
  return {
    table: `<div class="others">${others}</div>
      <div class="middle">${TienReview.heading(headline)}${pile ? hand(pile,'spread') : ''}${tienChopBadge()}</div>
      <div class="own">
        ${hand(Cards.arrangeHand(game.hands[0], profile.handOrder), 'spread', game.turn !== -1)}
        <div class="card-choices" hidden><div class="combinations" role="group" aria-label="Chạm vào bộ gợi ý để đánh ngay"></div></div>
        <div class="own-info">${seat(0, TienReview.seatLabel(0, game.hands[0].length + ' lá'))}${tienProgress(game.hands[0].length)}${stakeLabel(game.mode === 'count' ? 'Mỗi lá' : 'Theo ván', game.stake)}</div>
      </div>`,
    message: '',
    actions:
      handOrderControl() +
      button('hint', '<span>' + icon('hint') + 'Đánh gợi ý</span><small></small>', 'tien-hint', true) +
      button('pass', 'Bỏ lượt', 'danger-btn', game.turn !== 0 || !game.table) +
      button('play', 'Đánh bài', 'gold', true),
  };
}
function detailButton() {
  if (!online && game.id !== 'tienlen') return '';
  return '<button class="details" data-do="scores">Chi tiết</button>';
}
function tienChopBadge(){
  const unit=online?'điểm':'xu';
  if(game.turn===-1&&(game.white||game.rots?.length)){
    const text=game.white?'Tới trắng · '+game.white.label:'Phạt thối · '+game.rots.length+' bộ';
    const value=game.white?game.whiteDeltas[0]:game.rotDeltas[0];
    return `<button class="tien-chop" data-do="scores"><b>${safe(text)} · Bạn ${signed(value)} ${unit}</b><small>Xem chi tiết tiền ván, chặt, thối và tới trắng</small></button>`;
  }
  if(!game.chops?.length)return '';
  const last=game.chops.at(-1);
  return `<button class="tien-chop" data-do="scores" title="Xem chi tiết tiền chặt"><b>Chặt ${safe(last.label)} · ${money(last.amount)} ${unit}</b><small>${safe(player(last.to))} nhận từ ${safe(player(last.from))} · Bạn ${signed(game.chopDeltas[0])}</small></button>`;
}
function tienChopLog(){
  const unit=online?'điểm':'xu';
  const cuts = TienReview.history().filter(step => step.chop);
  const row = (c, kind, index) => {
    const cut = kind === 'Chặt';
    const at = cut ? cuts[index]?.index : game.turns?.length - 1;
    const faces = c.cards?.map(n => Cards.ranks[Cards.rank(n)] + Cards.suits[n % 4]).join(' ');
    const text = `<span>${safe(player(c.to))} ${cut ? 'chặt' : 'nhận từ'} ${safe(player(c.from))}
        <small>${safe(c.label)}${faces ? ' · ' + faces : ''}</small></span><b>+${money(c.amount)} ${unit}</b>`;
    if (!(at >= 0)) return '<div>' + text + '</div>';
    return `<button data-do="tien-review" data-i="${at}" ${cut ? '' : 'data-rot="'+index+'"'}>
        ${text}<small>Lượt ${at+1} ›</small></button>`;
  };
  const section = (title, events, kind) => events.length
    ? `<div class="tien-chop-log"><h3>${title}</h3>${events.map((c,i) => row(c,kind,i)).join('')}</div>` : '';
  return section('Tiền chặt từng lượt',game.chops||[],'Chặt')+
    section('Tiền phạt thối',game.rots||[],'Thối')+
    (game.white?`<div class="tien-chop-log"><h3>Tới trắng · ${safe(game.white.label)}</h3><button data-do="tien-review">Xem bộ bài tới trắng ›</button>${game.whiteDeltas.map((n,i)=>`<div><span>${safe(player(i))}</span><b>${signed(n)} ${unit}</b></div>`).join('')}</div>`:'')+
    (!game.chops?.length&&!game.rots?.length&&!game.white?'<p class="note">Chưa có khoản chặt, thối hoặc tới trắng.</p>':'')+
    (game.turn===-1&&!game.white?`<div class="tien-remaining"><h3>Bài còn lại</h3>${game.hands.map((h,i)=>`<div><b>${safe(player(i))}</b><span>${h.length?h.map(c=>`<i class="${c%4>=2?'red':''}">${Cards.ranks[Cards.rank(c)]}${Cards.suits[c%4]}</i>`).join(''):'Về nhất'}</span></div>`).join('')}</div>`:'');
}
function tienBreakdown(i) {
  const n=game.hands[i].length,base=!n?'Về nhất':n+' lá'+(game.mode==='count'?' × '+money(game.stake):'');
  return game.baseDeltas?base+' · Ván '+signed(game.baseDeltas[i])+' · Chặt '+signed(game.chopDeltas[i])+' · Thối '+signed(game.rotDeltas[i])+' · Trắng '+signed(game.whiteDeltas[i]):base+' · Chặt '+signed(game.chopDeltas?.[i]||0);
}
function soloScores(anchor) {
  const rows = game.hands
    .map(
      (_, i) => `<div class="member">
    ${mascot((profile.avatar + i) % 4)}<div><b>${player(i)}</b><small>${tienBreakdown(i)}</small></div>
    <strong>${signed(game.deltas?.[i]??game.chopDeltas[i])} xu</strong></div>`
    )
    .join('');
  popup('Tiến lên · ' + (game.mode === 'count' ? 'Đếm lá' : 'Theo ván'), rows+tienChopLog(), '', anchor);
}
function result() {
  const won = game.delta > 0,
    lost = game.delta < 0;
  let heading = won ? 'Bạn thắng!' : lost ? 'Bạn thua' : 'Hòa bài';
  if (game.id === 'xidach' && !game.delta && game.hands.every((h) => Cards.points(h).score === 0))
    heading = 'Cùng quắc · Hòa';
  if (game.id === 'tienlen' && game.white) heading = (game.owner===0?'Bạn':player(game.owner))+' tới trắng · '+game.white.label;
  else if (game.id === 'tienlen') heading = game.owner===0?'Bạn về nhất!':player(game.owner)+' về nhất';
  if (game.id === 'poker' && game.folded !== undefined) heading = player(game.folded) + ' bỏ bài';
  if (game.id === 'poker' && game.hands.length > 2)
    heading =
      game.winners.length > 1
        ? game.winners.length + ' người chia cược'
        : player(game.winners[0]) + ' thắng';
  if (game.banker === 0)
    heading = 'Nhà cái · ' + game.deltas.slice(1).filter((n) => n < 0).length + ' cửa thắng';
  return `<div class="result ${won ? 'won' : ''}"><strong>${safe(heading)}</strong>
    <span class="${lost ? 'minus' : 'plus'}">${online ? '' : coin}${signed(game.delta)} ${online ? 'điểm' : 'xu'}</span></div>`;
}
// Measure layout positions rather than animated transforms so the pointer
// follows the visible part of the card even in an overlapping, reordered hand.
function positionCardChoices() {
  const box = main.querySelector('.card-choices:not([hidden])');
  if (!box) return;
  const card = main.querySelector(`.own [data-c="${anchorCard}"]`);
  if (!card) return;
  const next = card.nextElementSibling;
  const visible = next ? Math.min(card.offsetWidth, next.offsetLeft - card.offsetLeft) : card.offsetWidth;
  const center = card.offsetLeft + visible / 2;
  const width = box.offsetWidth;
  const edge = box.parentElement.getBoundingClientRect().left;
  const left = Math.max(
    8 - edge,
    Math.min(center - width / 2, document.documentElement.clientWidth - edge - width - 8)
  );
  box.style.left = left + 'px';
  box.style.setProperty('--tip', center - left + 'px');
}
window.addEventListener('resize', positionCardChoices);
function showCardChoices(move) {
  const box = main.querySelector('.card-choices');
  const list = box.querySelector('.combinations');
  const replies =
    move && move.name === game.table?.name
      ? Cards.matchingReplies(turnOptions, game.table, anchorCard)
      : [];
  cardOffers = guide.suggestions;
  if (replies.length) {
    // Keep one choice per run, but allow changing the exact suits of a pair.
    const byLabel = new Map();
    for (const m of [move, ...replies]) {
      const key = m.n <= 3 && m.name !== 'Sảnh' ? m.cards.join() : moveLabel(m);
      if (!byLabel.has(key)) byLabel.set(key, m);
    }
    cardOffers = [...byLabel.values()];
  }
  box.hidden = !cardOffers.length;
  if (box.hidden) {
    list.replaceChildren();
    return;
  }
  list.innerHTML = cardOffers
    .map((m, i) => {
      const suits =
        replies.length && ['Đôi', 'Bộ ba'].includes(m.name)
          ? m.cards.map((c) => Cards.suits[c % 4]).join('')
          : '';
      const label = moveLabel(m) + (suits ? ' ' + suits : '');
      return `<button data-do="complete" data-i="${i}" class="${m === move ? 'chosen-move' : ''}"
        aria-label="Đánh ngay ${label}" title="Đánh ngay ${label}">${icon('play')}${label}</button>`;
    })
    .join('');
  list.scrollLeft = 0;
  positionCardChoices();
}
function updateSelection() {
  const active = game.turn === 0;
  if (!selection.includes(anchorCard)) anchorCard = selection.at(-1);
  guide = Cards.guideSelection(turnOptions, selection);
  const move = guide.matches.find((m) => m.n === selection.length);
  // With no selection the matches are already ranked by the rules engine.
  // Never substitute an unrelated play when the selected cards cannot combine.
  suggestedMove = guide.suggestions[0] ?? guide.matches[0];
  const hint = main.querySelector('[data-do="hint"]');
  const label = suggestedMove ? moveLabel(suggestedMove) : '';
  hint.disabled = !suggestedMove;
  hint.title = label ? 'Đánh ngay ' + label : 'Chưa có gợi ý';
  hint.querySelector('small').textContent = label.replace('Ba đôi thông', '3 đôi').replace('Bốn đôi thông', '4 đôi');
  const canSwitch = move && move.name === game.table?.name && move.n > 1;
  const otherReplies = canSwitch
    ? new Set(turnOptions.filter((m) => m.name === move.name).flatMap((m) => m.cards))
    : null;
  const play = main.querySelector('[data-do="play"]');
  play.disabled = !move;
  play.textContent = selection.length ? `Đánh (${selection.length})` : 'Đánh bài';
  const message = main.querySelector('.message');
  message.textContent = tienMessage(move);
  if (selection.length)
    message.insertAdjacentHTML(
      'beforeend',
      `<button data-do="clear" title="Bỏ chọn" aria-label="Bỏ chọn">${icon('close')}</button>`
    );
  main.querySelectorAll('[data-do="select"]').forEach((el) => {
    const c = +el.dataset.c;
    const selected = selection.includes(c);
    const possible = guide.next.has(c);
    const alternate = !selected && otherReplies?.has(c);
    el.setAttribute('aria-pressed', selected);
    el.classList.toggle('playable', !!alternate || (active && possible && !selection.length));
    el.classList.toggle('complement', active && possible && !!selection.length);
    el.classList.toggle('muted', active && !possible && !alternate && !selected);
    const status =
      !active || selected
        ? ''
        : possible
          ? selection.length
            ? 'Có thể ghép thêm'
            : 'Có thể đánh'
          : selection.length
            ? 'Không ghép được với các lá đã chọn'
            : 'Không có nước đánh';
    el.setAttribute('aria-description', alternate ? 'Chọn bộ khác để chặn' : status);
  });
  showCardChoices(move);
}
// Only newly committed chop events make a sound. Online snapshots are
// replaced on each packet, so use the room/round key instead of object identity.
let chopRoundKey=null, heardChops=0;
function tienChopSound(initial=false) {
  if(game?.id!=='tienlen'){chopRoundKey=null;heardChops=0;return;}
  const key=online?online.code+':'+online.round:game, events=game.chops||[];
  if(initial||chopRoundKey!==key){chopRoundKey=key;heardChops=events.length;return;}
  const levels={'Heo đen':1,'Heo đỏ':2,'Đôi heo':3,'Ba đôi thông':3,'Tứ quý':4,'Bốn đôi thông':5};
  const fresh=events.slice(heardChops);
  heardChops=events.length;
  // A reconnect can deliver several actions in a single snapshot. Play only
  // the latest, rather than bursting multiple samples at once.
  if(fresh.length){const last=fresh.at(-1),level=levels[last.label];if(level)sound('tien-chop-'+level);}
}
function renderGame(initial = false) {
  if (ClassicRules.has(game.id)) return online ? classicTable.renderOnline(initial) : classicTable.render();
  if (Cards.isBetting(game.id)) return diceTable.render(initial);
  main.classList.toggle('crowded', game.id !== 'tienlen' && game.hands.length > 2);
  main.classList.toggle('xi-practice', game.id === 'xidach' && !!game.practice);
  main.classList.toggle('poker-practice', game.id === 'poker' && !!game.practice);
  const previous = tableFX.capture(initial);
  const view = { xidach: renderXiDach, poker: renderPoker, tienlen: renderTienLen }[game.id]();
  if (faceDown.size) {
    view.message = 'Chạm từng lá để lật bài';
    view.actions = button(
      'reveal',
      icon('cards') + (faceDown.size === 2 ? 'Lật cả hai lá' : 'Lật lá còn lại'),
      'gold'
    );
  }
  const done = game.turn === -1;
  const actions =
    done && online
      ? rematchActions()
      : done
        ? button('home', icon('back') + 'Về sảnh', 'secondary') +
          button('again', icon('play') + 'Ván mới', 'gold')
        : view.actions;
  main.innerHTML = `<section class="felt" aria-label="Bàn ${games[game.id][0]}">
      ${view.table}
      ${tableFX.decor()}
      </section>
    <div class="bottom-panel">
      <div class="message" aria-live="polite">${done ? result() + detailButton() : safe(view.message)}</div>
      <div class="actions">${actions}</div>
    </div>`;
  if (game.id === 'tienlen' && !done) updateSelection();
  if (!online && profile.coach && !faceDown.size && Practice.canCoach(game)) {
    const message = main.querySelector('.message');
    const xi = game.id === 'xidach';
    const banker = game.banker === 0;
    const stat = xi
      ? 'Rút thêm · ' + Practice.drawRisk(game) + '% quắc'
      : game.cost
        ? 'Hòa vốn · ' + Math.ceil((100 * game.cost) / (game.pot + game.cost)) + '%'
        : 'Phân tích bài';
    message.innerHTML = `<span>${
      banker ? safe(view.message) : xi
        ? game.canStand
          ? 'Bạn có thể dằn'
          : 'Dưới 16 · Cần rút thêm'
        : game.cost
          ? 'Theo thêm ' + money(game.cost) + ' xu'
          : 'Bạn có thể xem hoặc cược'
    }</span>
      <button data-do="coach" class="coach">${icon('hint')}${stat}</button>`;
  }
  if (game.id === 'poker' && done && game.folded === undefined) {
    const best = game.winners.flatMap((i) => Cards.bestFive(game.hands[i].concat(game.board)));
    main.querySelectorAll('.card[data-value]').forEach((el) => {
      if (best.includes(+el.dataset.value)) el.classList.add('winner');
    });
  }
  if (!online?.resumed) tableFX.play(previous, initial);
  tienChopSound(initial || online?.resumed);
  if (game.id === 'tienlen') TienReview.mount(initial || online?.resumed);
  if (online) startClock();
  else startSoloClock();
  schedule();
}

function showCoach(anchor) {
  if (online || !Practice.canCoach(game) || faceDown.size) return;
  const xi = game.id === 'xidach';
  const value = xi
    ? Practice.drawRisk(game)
    : Math.round(100 * Cards.estimateEquity(game.hands[0], game.board));
  const title = xi ? 'Khả năng quắc khi rút' : 'Tỷ lệ hưởng tổng cược ước tính';
  const detail = game.banker === 0
    ? game.canStand
      ? 'Bạn có thể xét từng cửa, xét tất cả hoặc rút thêm. Những cửa đã xét giữ nguyên kết quả.'
      : 'Bạn cần đủ 15 điểm để xét cửa. Mọi lá Át tính 1 điểm từ lá thứ tư.'
    : xi
    ? game.canStand
      ? 'Bạn đã đủ điểm dằn. Rút thêm có thể cải thiện điểm hoặc khiến tổng vượt 21.'
      : 'Bạn cần rút đến ít nhất 16 điểm hoặc đủ 5 lá.'
    : game.cost
      ? 'Bạn cần thêm ' +
        money(game.cost) +
        ' xu để theo. Mức hòa vốn nếu không cược thêm là ' +
        Math.ceil((100 * game.cost) / (game.pot + game.cost)) +
        '%.'
      : 'Bạn có thể xem miễn phí hoặc cược thêm.';
  const method = game.banker === 0
    ? 'Tính từ những lá chưa nhìn thấy, chỉ loại bài của bạn và các cửa đã xét.'
    : xi
    ? 'Tính từ những lá chưa nhìn thấy, dựa trên bài của bạn và lá ngửa của nhà cái.'
    : (game.board.length === 5
        ? 'Tính trên tất cả các cặp lá đối thủ có thể cầm.'
        : 'Ước tính từ 320 lần chia ngẫu nhiên các lá chưa lộ.') +
      ' Giả định đối thủ có bài ngẫu nhiên và ván đi đến so bài. Hòa tính nửa phần.';
  popup(
    'Gợi ý tại bàn',
    `<div class="coach-meter" style="--value:${value}%"><b>${value}%</b></div>
    <h3 class="centered">${title}</h3><p>${detail}</p><p class="note">${method}</p>${button('close', 'Tiếp tục', 'gold')}`,
    '',
    anchor
  );
}

const repeatBetRule = [
  'Chơi lại và đặt mới',
  'Chơi lại giữ đúng số phỉnh từng cửa và bắt đầu ngay. Trong phòng online, cược cũ tự chốt khi ván mới bắt đầu. Muốn chỉnh cược, chọn Đặt mới rồi bấm Cược lại để lấy phỉnh cũ trước khi chốt.',
];
const rules = {
  sam: [['Sâm','Mỗi người 10 lá. Lá cùng số bằng nhau, không phân biệt chất. Đánh hết bài thắng, thu 1 mức mỗi lá đối thủ còn lại.'],['Bộ bài','Bài lẻ, đôi, sám, tứ quý, sảnh từ 3 lá không có 2. Chặn bằng cùng loại và số lá, tứ quý chặn 2 đơn. Bỏ lượt mở vòng mới cho người vừa đánh.'],['Báo Sâm','Trước khi đánh, từng ghế chọn báo hoặc không báo. Người báo được đánh trước; phải đánh hết và không bị chặn, kể cả bộ cuối. Thành công nhận 20 mức/đối thủ, thất bại trả 20 mức/đối thủ. Thay tiền lá và thối, khoản chặt đã phát sinh vẫn tính.'],['Đền làng','Nếu người kế tiếp còn 1 lá và thắng ngay vì bạn đánh lẻ quá nhỏ hoặc bỏ lượt dù có lá chặn cao hơn lá thắng, bạn trả thay tiền lá của toàn bộ người thua. Không trả thay phạt thối hoặc chặt. Dấu ! cảnh báo nước đi có rủi ro. Nút chọn lá cao nhất chỉ chọn bài, bạn vẫn cần bấm Đánh.'],['Thối và chặt heo','Tứ quý chặt một heo: người bị chặt trả 5 mức. Khi kết thúc ván thường, mỗi heo còn lại của người thua trả 5 mức cho người thắng. Khoản này tính riêng.']],
  bala: [['Ba lá','Mỗi người 3 lá. Át là 1, lá 2–10 theo số, J Q K là 10. Lấy hàng đơn vị của tổng. Ba lá đều thuộc nhóm J, Q, K được tính Ba tây, cao hơn 9. Bằng điểm cao nhất thì chia phần thắng.'],['Hé bài','Khi đến lượt, vuốt hoặc chạm để tự xem từng lá. Hé lá cuối hoặc bấm Lật cả bộ để công khai cả ba lá. Vương miện đánh dấu những người đang dẫn đầu.']],
  catte: [['Cát tê','Mỗi người 6 lá. Mũi tên đánh dấu lá cùng chất cao hơn lá đang dẫn. Bạn có thể chặn hoặc úp một lá. Thắng một vòng được một tùng và dẫn vòng tiếp theo.'],['Tùng và vòng cuối','Sau vòng 4, người chưa có tùng bị gục. Nếu còn nhiều người, từng người trưng một lá ở vòng 5 rồi một lá ở vòng 6. Lá bỏ cũng được lật nhưng không chặn. Người thắng vòng 5 dẫn vòng 6. Thắng vòng 6 là thắng ván.'],['Xem lại','Chạm vào một vòng đã xong để xem ai thắng. Lá úp trong bốn vòng đầu vẫn được giữ kín. Đồng hồ tiếp tục chạy khi xem lại.']],
  maubinh: [['Xếp ba chi','Ba chi xếp từ trên xuống 3–5–5 lá. Kéo thả hoặc chạm hai lá để đổi chỗ. Chuyển giữa bản A và B để thử cách xếp khác. Mỗi bản có nút Hoàn tác riêng. Nhấn Xong khi đến lượt. Chi cuối phải mạnh hơn hoặc bằng chi giữa, chi giữa không yếu hơn chi đầu.'],['So chi','So từng chi với từng đối thủ, mỗi chi thắng/thua một mức xu. Mở lần lượt chi đầu, giữa, cuối; có thể tạm dừng, xem lại hoặc chuyển chi thủ công. Tự xếp để gợi ý cách hợp lệ. Không áp dụng thưởng đặc biệt.']],
  phom: [['Phỏm luyện tập','Người đi trước có 10 lá, các ghế còn lại có 9. Mỗi lượt ăn lá vừa đánh nếu ghép được phỏm, hoặc bốc nọc rồi đánh một lá. Phỏm gồm ít nhất 3 lá cùng số hoặc liên tiếp cùng chất (Át thấp). Nếu có nhiều cách ăn, chọn bộ rồi xác nhận. Chạm một lá để xem trước điểm rác sau khi đánh.'],['Hạ phỏm','Các ghế tự hạ nhóm tối ưu sau 4 lượt mỗi người; còn ít điểm rác hơn thắng, móm thua người có phỏm. Ù khi không còn bài rác. Bản nhiều người chưa có gửi bài, tái hay đền.']],
  taixiu: [
    [
      'Đặt cửa',
      'Mỗi lần chạm thêm một phỉnh. Đặt tối đa 10 phỉnh trên tất cả các nhóm. Đổi nhóm vẫn giữ cược. Trước khi lắc, số cạnh tên nhóm là số phỉnh đã đặt. Sau khi lắc, số này cho biết có bao nhiêu cửa trúng. Chọn nhóm để xem đường nối đến các cửa trúng. Số × trên mỗi cửa là mức lãi khi trúng.',
    ],
    repeatBetRule,
    [
      'Bàn thử',
      'Chọn mặt cho từng viên để xem tất cả cửa trúng ở năm nhóm. Bàn thử giữ nguyên số xu và các phỉnh đang đặt.',
    ],
    [
      'Tài, Xỉu và chẵn lẻ',
      'Xỉu từ 3 đến 10 điểm, Tài từ 11 đến 18 điểm, kể cả bộ ba. Chẵn hoặc Lẻ cũng tính theo tổng. Mỗi cửa đúng lãi ×1. Ví dụ 5–5–5 là Tài, Lẻ và tổng 15.',
    ],
    [
      'Tổng và mặt số',
      'Chọn đúng tổng 3–18 để nhận mức lãi ghi trên ô. Cửa Mặt số trả lãi theo số lần mặt đó xuất hiện, từ ×1 đến ×3.',
    ],
    [
      'Đôi và bộ ba',
      'Đôi cần ít nhất hai viên cùng số đã chọn. Bộ ba bất kỳ cần ba viên giống nhau. Bộ ba theo số cần cả ba viên đúng số đã chọn. Mỗi cửa được tính riêng. Cửa trượt mất phần đã đặt.',
    ],
  ],
  bass: [
    [
      'Bấm phím máy xèng',
      'Chọn một hoặc nhiều hình, không giới hạn số phỉnh ngoài số dư khi chơi với máy. Các số đỏ đếm phỉnh từng cửa. Bấm −1 để rút một phỉnh, XÓA để xóa hết, WIN để xem bảng thưởng và START để quay hoặc chốt online. Trên máy tính, phím 1–8 chọn cửa từ trái qua phải, phím cách để quay.',
    ],
    [
      'Đèn và hệ số trả thưởng',
      'Ô lớn trả theo số trên bảng, ô ba viên nhỏ trả ×3, riêng BAR nhỏ ×50. Hệ số đã gồm vốn. Ví dụ đặt 100 xu vào Táo, trúng ô lớn nhận 500 xu, lãi 400. Ba ô LED hiển thị vốn, tổng nhận và lãi ròng. Sau ván, chạm từng đèn để xem thưởng hoặc bấm Xem lại đèn để xem thứ tự dừng.',
    ],
    [
      'Cơ hội và Vận may',
      'Đèn dừng ở ? hoặc ! sẽ tặng 1–3 ô khác nhau. Mỗi đèn trúng đều trả thưởng. Các ô có xác suất khác nhau. Máy chọn theo trọng số cố định, độc lập với cửa bạn đặt.',
    ],
    [
      'Giữ lãi hoặc đoán một lần',
      'Bấm PAY, chơi tiếp hoặc rời bàn để giữ lãi. Sau khi thắng, bạn có thể dùng riêng phần lãi để đoán SMALL (1–6) hoặc BIG (8–13). Đúng gấp đôi lãi. Sai hoặc ra 7 thì hòa vốn. Mỗi người tự quyết định.',
    ],
    repeatBetRule,
  ],
  duangua: [
    [
      'Chọn ngựa',
      'Sáu ngựa có cơ hội như nhau. Chạm vào làn hoặc ô vé để thêm một phỉnh. Chạm bảng thứ hạng để ghim ngựa. Có thể đặt nhiều ngựa và cả hai loại vé, tối đa 10 phỉnh mỗi cuộc đua.',
    ],
    [
      'Theo dõi và xem lại',
      'Bấm Xem kết quả để bỏ qua đoạn đua. Sau ván, xem chậm lúc cán đích hoặc xem ảnh tĩnh khi tắt chuyển động. Xem lại chỉ dùng kết quả đã có.',
    ],
    [
      'Về nhất và Top 3',
      'Vé Về nhất lãi ×5 nếu ngựa cán đích đầu tiên. Vé Top 3 lãi ×1 nếu ngựa về nhất, nhì hoặc ba. Vé trượt mất phần đã đặt. Hai loại vé tính riêng.',
    ],
    repeatBetRule,
  ],
  baucua: [
    [
      'Đặt cửa',
      'Chạm một hoặc nhiều hình để đặt phỉnh. Mỗi lần chạm thêm một phỉnh bằng mức chơi. Tối đa 10 phỉnh cho cả bàn của bạn.',
    ],
    repeatBetRule,
    ['Chuyển phỉnh', 'Chạm vào phỉnh đã đặt rồi chọn linh vật khác, hoặc kéo phỉnh sang ô mới. Mỗi lần chuyển một phỉnh. Hoàn tác đưa phỉnh về ô cũ.'],
    ['Mở bát', 'Vuốt bát lên hoặc chạm để mở. Trong phòng, thao tác này chốt phiếu của bạn. Khi cả bàn chốt hoặc hết giờ, từng viên sẽ hiện kết quả.'],
    [
      'Tính thưởng',
      'Mỗi lần hình đã đặt xuất hiện, bạn lãi thêm một lần số đặt ở ô đó. Nếu hình không xuất hiện, bạn mất phần đặt tại ô đó. Ví dụ đặt 100 vào Cua và 100 vào Cá, ra hai Cua và một Gà thì lãi 100.',
    ],
  ],
  xidach: [
    [
      'Mục tiêu',
      'Chọn 1 máy để đấu với nhà cái, hoặc 2–5 máy để tự làm cái. Cố gắng đạt gần 21 điểm nhất. Quá 21 là quắc. Nếu cả hai cùng quắc thì hòa.',
    ],
    [
      'Cách tính điểm',
      'Các lá 2–10 tính theo số trên lá. J, Q, K tính 10 điểm. Khi có 2 hoặc 3 lá, Át (A) tính 1, 10 hoặc 11 để đạt tổng cao nhất không quá 21. Từ lá thứ 4, tất cả các lá Át đều tính 1 điểm.',
    ],
    [
      'Đến lượt bạn',
      'Bạn được dằn từ 16 điểm. Đạt 21, quắc hoặc đủ 5 lá thì dừng rút. Kể cả khi bạn quắc, nhà cái vẫn rút đến ít nhất 17 điểm hoặc đủ 5 lá rồi mới so bài. Nếu có Xì bàng hoặc Xì dách thì so ngay hai lá đầu.',
    ],
    [
      'Bài đặc biệt',
      'Xì bàng (hai Át) thắng Xì dách (một Át và một lá 10 điểm trong hai lá đầu). Tiếp theo là ngũ linh (5 lá không quá 21), rồi mới so điểm thường. Nếu cùng ngũ linh, tổng thấp hơn thắng.',
    ],
    ['Khi làm cái', 'Bạn chơi sau các cửa. Từ 15 điểm, bấm Xét để so riêng một cửa, rút thêm hoặc chọn Xét tất cả. Cửa đã xét giữ nguyên kết quả kể cả khi bạn quắc sau đó. Đạt 21, quắc hoặc đủ 5 lá sẽ tự xét các cửa còn lại.'],
    ['Tính xu', 'Mỗi cửa thắng hoặc thua một lần mức chơi. Hòa không đổi xu. Khi làm cái, bạn cần đủ xu cho mọi cửa trước khi chia.'],
  ],
  poker: [
    [
      'Texas Hold’em',
      'Mỗi bên có 2 lá riêng. Ghép với 5 lá chung để lấy bộ 5 lá mạnh nhất. Bạn cũng thắng nếu đối thủ bỏ bài.',
    ],
    [
      'Chia bài và cược',
      'D là người chia bài và đổi sau mỗi ván. Từ 3 ghế, hai người sau D đặt cược nhỏ và lớn. Khi đấu tay đôi, D đặt cược nhỏ. Người sau cược lớn đi trước ở vòng đầu. Các vòng sau bắt đầu từ người còn chơi kế tiếp D.',
    ],
    [
      'Lựa chọn',
      'Xem để chuyển lượt nếu không cần theo. Theo để trả đủ mức cược của đối thủ. Cược hoặc tố để tăng mức đối thủ cần theo. Bỏ bài sẽ mất số xu đã đưa vào bàn.',
    ],
    [
      'Bài chung',
      'Sau vòng đầu (Pre-flop), lần lượt mở 3 lá (Flop), lá thứ 4 (Turn) và lá thứ 5 (River). Mỗi lần mở bài có một vòng cược. Khi mọi người còn chơi đều tất tay, bàn chia nốt bài rồi so.',
    ],
    [
      'Từ mạnh đến yếu',
      'Sảnh chúa (10 đến Át đồng chất), thùng phá sảnh (sảnh đồng chất), tứ quý, cù lũ (bộ ba và đôi), thùng (5 lá cùng chất), sảnh (5 lá liên tiếp), bộ ba, hai đôi, một đôi, mậu thầu. Át có thể đứng đầu sảnh A–5.',
    ],
    [
      'Tính xu',
      'Mỗi ghế bắt đầu với số phỉnh bằng nhau, tối đa 20 lần cược lớn và không quá số xu bạn có. Người có bộ mạnh nhất chia đều tổng cược nếu đồng hạng. Phỉnh dư chia lần lượt từ sau D.',
    ],
  ],
  tienlen: [
    [
      'Tiến lên miền Nam',
      'Bốn người, mỗi người 13 lá. Chạm từng lá hoặc vuốt ngang để chọn nhiều lá. Chạm lại để bỏ chọn. Người hết bài đầu tiên thắng.',
    ],
    [
      'Thứ tự lá',
      'Tăng dần từ 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A đến 2 (heo). Nếu cùng số thì so chất từ thấp đến cao là bích ♠, tép ♣, rô ♦, cơ ♥.',
    ],
    [
      'Bắt đầu và chặn bài',
      'Ván đầu phải đánh 3 bích, có thể kèm trong một bộ. Ván sau người thắng đi trước. Chặn bằng cùng loại, cùng số lá và lá cao nhất lớn hơn. Bỏ lượt thì chờ vòng mới. Nếu cả ba người kia đều bỏ, người đánh cuối mở vòng mới.',
    ],
    [
      'Các bộ',
      'Đánh lẻ, đôi, bộ ba, tứ quý hoặc sảnh từ 3 lá liên tiếp. Ba hoặc bốn đôi có số liên tiếp là đôi thông. Sảnh và đôi thông không chứa heo.',
    ],
    [
      'Chặt theo lượt',
      'Ba đôi thông chặt một heo. Tứ quý chặt một heo, đôi heo hoặc ba đôi thông. Bốn đôi thông chặt được các bộ trên và tứ quý.',
    ],
    [
      'Ghép bộ',
      'Chạm một lá sáng để xem gợi ý ngay trên lá đó. Khi chặn đôi, bộ ba hoặc sảnh, chạm một lá là game chọn cả bộ hợp lệ. Chạm tên bộ phía trên hoặc bấm Đánh gợi ý để đánh ngay bộ hiển thị. Muốn tự chọn, chạm hoặc vuốt qua các lá rồi bấm Đánh bài. Nhấn × để bỏ chọn.',
    ],
    [
      'Xếp bài',
      'Bấm Xếp bài để đổi lần lượt giữa các kiểu tăng dần, giảm dần, gom đôi, gom sảnh, theo chất rồi quay lại tăng dần. Game nhớ kiểu xếp và giữ nguyên các lá đang chọn.',
    ],
    [
      'Xem lại từng vòng',
      'Bấm tên vòng trên bàn để xem ai đã đánh, bỏ lượt và giành quyền mở vòng. Chọn một khoản chặt hoặc thối trong bảng điểm để xem lại đúng lượt đó. Đồng hồ vẫn chạy khi bạn xem nhật ký.',
    ],
    [
      'Tính xu',
      'Theo ván, mỗi người thua trả một lần mức chơi. Đếm lá, mỗi người thua trả số lá còn lại nhân mức chơi. Người về nhất nhận tổng số xu đó. Tiền chặt tính riêng từng lần: heo đen ½ mức, heo đỏ 1 mức, đôi heo cộng hai lá; chặt ba đôi thông/tứ quý 2 mức, bốn đôi thông 3 mức. Người chặt nhận từ người vừa đánh bộ bị chặt. Thối: khi có người về nhất, mỗi người còn heo, tứ quý hoặc ba/bốn đôi thông trả riêng theo cùng mức chặt cho người về nhất; một lá chỉ tính trong một bộ. Tới trắng: sảnh rồng, 6 đôi, 5 đôi thông, tứ quý heo, 12 lá đồng chất, 4 sám; ván đầu thêm tứ quý 3 hoặc ba đôi thông chứa 3 bích. Tới trắng nhận 5 mức mỗi đối thủ và không tính tiền ván/thối.',
    ],
  ],
};
// Keep quick controls next to their trigger, even when a new turn redraws the header.
let panelAnchor, headerSelector;
function positionPanel() {
  if (!dialog.open || !panelAnchor) return;
  if (headerSelector) panelAnchor = header.querySelector(headerSelector);
  // Signing in from the room form redraws the lobby before returning to the form.
  else if (!panelAnchor.isConnected && panelAnchor.dataset.do === 'start')
    panelAnchor = main.querySelector(`.launch[data-id="${panelAnchor.dataset.id}"]`);
  else if (!panelAnchor.isConnected && panelAnchor.dataset.do === 'join')
    panelAnchor = main.querySelector('[data-do=join]');
  if (!panelAnchor?.isConnected) return dialog.close();
  panelAnchor.setAttribute('aria-expanded', 'true');
  panelAnchor.setAttribute('aria-controls', dialog.id);
  const target = panelAnchor.querySelector('.play') || panelAnchor;
  const rect = target.getBoundingClientRect();
  const gap = 9;
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const below = height - rect.bottom - gap * 2;
  const above = rect.top - gap * 2;
  const up = !headerSelector && below < dialog.offsetHeight && above > below;
  const x = headerSelector
    ? rect.right - dialog.offsetWidth
    : (rect.left + rect.right - dialog.offsetWidth) / 2;
  const y = up ? rect.top - gap - dialog.offsetHeight : rect.bottom + gap;
  dialog.style.left = Math.max(gap, Math.min(x, width - dialog.offsetWidth - gap)) + 'px';
  dialog.style.top = Math.max(gap, Math.min(y, height - dialog.offsetHeight - gap)) + 'px';
  dialog.style.setProperty('--anchor-x', (rect.left + rect.right) / 2 - dialog.offsetLeft + 'px');
  dialog.classList.toggle('opens-up', up);
}
function clearAnchor() {
  panelAnchor?.removeAttribute('aria-expanded');
  panelAnchor?.removeAttribute('aria-controls');
  panelAnchor = headerSelector = null;
  dialog.style.removeProperty('top');
  dialog.style.removeProperty('left');
  dialog.style.removeProperty('--anchor-x');
}
function popup(title, content, cls = '', anchor) {
  clearTimeout(timer);
  if (!dialog.open) {
    clearAnchor();
    panelAnchor = anchor;
    if (anchor && header.contains(anchor)) {
      headerSelector = anchor.dataset.do ? `[data-do="${anchor.dataset.do}"]` : '.social-entry';
    }
  }
  dialog.className = cls;
  dialog.classList.toggle('attached', !!panelAnchor);
  dialog.innerHTML = `<div class="modal-heading"><h2 id="dialog-title">${title}</h2>${tool('close', 'close', 'Đóng')}</div>
    <div class="modal-content">${content}</div>`;
  if (!dialog.open) {
    if (panelAnchor) dialog.show();
    else dialog.showModal();
  }
  dialog.scrollTop = 0;
  positionPanel();
  if (panelAnchor) requestAnimationFrame(positionPanel);
}
new ResizeObserver(positionPanel).observe(dialog);
window.addEventListener('resize', positionPanel);
window.addEventListener('scroll', positionPanel, { passive: true });
document.addEventListener(
  'click',
  (event) => {
    if (!dialog.open || !panelAnchor || dialog.contains(event.target)) return;
    const toggle = panelAnchor.contains(event.target);
    pendingGame = null;
    dialog.close();
    if (toggle) {
      event.preventDefault();
      event.stopPropagation();
    }
  },
  true
);
document.addEventListener('visibilitychange', () => {
  if (!expireSoloTurn()) schedule();
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  clearAnchor();
  pendingGame = null;
  schedule();
});
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (
    event.clientX < r.left ||
    event.clientX > r.right ||
    event.clientY < r.top ||
    event.clientY > r.bottom
  )
    dialog.close();
});
function showHelp(id = game?.id || online?.id || 'xidach', anchor) {
  const tabs = Object.entries(games)
    .map(
      ([k, [name]]) =>
        `<button class="${id === k ? 'active' : ''}" data-do="help" data-id="${k}">${name}</button>`
    )
    .join('');
  const guides = online || onlineMode ? onlineRules(id) : [...rules[id]];
  if (!online && !onlineMode && !Cards.isBetting(id) && !ClassicRules.has(id)) {
    const timeouts = {
      tienlen:
        'Không có bài chặn thì tự bỏ lượt ngay. Hết giờ, máy bỏ lượt hoặc đánh lá nhỏ nhất nếu bạn mở vòng.',
      poker: 'Hết giờ, máy tự xem nếu được xem miễn phí, hoặc bỏ bài nếu phải theo.',
      xidach: 'Hết giờ, máy dằn nếu đủ điểm, hoặc rút thêm đến khi được dằn, đủ 5 lá hay quắc.',
    };
    if (id === 'poker') guides.push(['Nhật ký và phân tích', 'Mở nhật ký để xem hành động theo từng vòng cược. Phân tích bài chỉ hiện khi bạn và một đối thủ còn tranh tổng cược.']);
    guides.push(['Mỗi lượt 30 giây', timeouts[id]]);
  }
  const body = guides.map(([label, text]) => `<section><h3>${label}</h3><p>${text}</p></section>`).join('');
  popup('Hướng dẫn', `<div class="tabs">${tabs}</div><div class="rules">${body}</div>`, 'wide', anchor);
}
function showSettings(anchor) {
  const toggles = [
    ['sound', 'Âm thanh'],
    ['music', 'Nhạc nền'],
    ['effects', 'Hiệu ứng âm thanh'],
    ['motion', 'Chuyển động'],
  ];
  if (!online && (!game || game.id === 'xidach' || game.id === 'poker')) {
    toggles.push(['manualReveal', 'Chạm để lật bài'], ['coach', 'Gợi ý Xì dách và Poker']);
  }
  if (!online || (game && Cards.isBetting(game.id))) toggles.push(['fast', 'Tăng tốc máy và hiệu ứng']);
  popup(
    'Cài đặt',
    toggles
      .map(
        ([key, name]) => `
    <label class="setting">${name}<input type="checkbox" role="switch" data-key="${key}" ${profile[key] ? 'checked' : ''}></label>`
      )
      .join(''),
    'settings-panel',
    anchor
  );
}
function showProfile(anchor) {
  popup(
    'Hồ sơ người chơi',
    `${social.profileHeader()}${social.cloud && social.me ? `<button class="cloud-state" data-social="sync">${icon('cloud')}<span data-save-label>${social.saveLabel()}</span></button>` : ''}<form id="edit-profile"><div class="avatars">
    ${[0, 1, 2, 3]
      .map(
        (
          i
        ) => `<label><input type="radio" name="avatar" value="${i}" ${profile.avatar === i ? 'checked' : ''}
    aria-label="${['Mèo Cam', 'Gấu Trúc', 'Cáo Đỏ', 'Thỏ Trắng'][i]}">${mascot(i)}</label>`
      )
      .join('')}
    </div><label class="field">Tên người chơi<input name="name" maxlength="18" autocomplete="off" required value="${safe(profile.name)}"></label>
    <p class="form-error" role="alert"></p>
    <button class="btn gold" type="submit">Lưu thay đổi</button></form>`,
    '',
    anchor
  );
}
function giftAmount() {
  return Math.max(1000, (pendingGame?.minimum ?? profile.stake) - profile.coins);
}
function showGift(anchor) {
  const rescue = !!pendingGame || profile.coins < profile.stake;
  const claimed = !rescue && profile.gift === today();
  popup(
    rescue ? 'Bổ sung xu' : 'Quà hằng ngày',
    `
    <div class="prize">${art('gift')}<h3>${claimed ? 'Đã nhận quà hôm nay' : '+' + money(giftAmount()) + ' xu'}</h3>
    <p>${claimed ? 'Hẹn bạn quay lại vào ngày mai!' : rescue ? 'Bạn chưa đủ xu cho ván mới. Nhận thêm xu miễn phí để chơi tiếp.' : 'Mỗi ngày bạn có thể nhận một phần quà miễn phí.'}</p></div>
    ${button(claimed ? 'close' : 'claim', claimed ? 'Đã hiểu' : pendingGame?.lastBet ? 'Nhận xu và chơi lại' : 'Nhận xu', 'gold')}
    <p class="note centered">Xu ảo chỉ dùng trong trò chơi.</p>`,
    '',
    anchor
  );
}
function showAwards(anchor) {
  const wins = Object.values(profile.wins).reduce((a, b) => a + b, 0);
  const rows = [
    ['Ván đầu tiên', profile.played, 1, 'Hoàn thành 1 ván bất kỳ'],
    [
      'Đủ bộ',
      ['xidach', 'poker', 'tienlen'].filter((id) => profile.wins[id]).length,
      3,
      'Thắng cả 3 trò chơi bài',
    ],
    [
      'Tay lắc may mắn',
      ['taixiu', 'baucua'].filter((id) => profile.wins[id]).length,
      2,
      'Thắng cả Tài xỉu và Bầu cua',
    ],
    ['Tay bài cừ khôi', wins, 10, 'Thắng tổng cộng 10 ván'],
    ['Cao thủ', wins, 50, 'Thắng tổng cộng 50 ván'],
  ];
  const badges = rows
    .map(
      ([name, n, total, condition]) => `
    <div class="award ${n >= total ? 'earned' : ''}">${art('awards')}
      <div><b>${name}</b><small>${condition}</small><progress max="${total}" value="${n}"></progress></div>
      <strong>${n >= total ? icon('check') : n + '/' + total}</strong>
    </div>`
    )
    .join('');
  popup(
    'Thành tích',
    `<div class="stats"><span><b>${profile.played}</b>Số ván</span><span><b>${wins}</b>Ván thắng</span>
    <span><b>${Math.round((wins / Math.max(1, profile.played)) * 100)}%</b>Tỉ lệ thắng</span></div>${badges}`,
    '',
    anchor
  );
}
function showHistory(anchor) {
  const items = profile.history
    .map((item) => {
      const date = new Date(item.at).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      });
      const roll =
        Practice.supports(item.id) && Practice.validSeats(item.seats)
          ? item.seats === 2 ? 'Tay đôi' : item.id === 'xidach' ? 'Làm cái · '+(item.seats-1)+' cửa' : 'Bàn '+item.seats+' người'
          : item.id==='sam'&&Number.isSafeInteger(item.reportDelta)?'Tiền lá '+signed(item.baseDelta)+' · Báo Sâm '+signed(item.reportDelta)+' · Đền làng '+signed(item.denDelta)+' · Chặt '+signed(item.chopDelta)+' · Thối '+signed(item.rotDelta):
        item.id==='tienlen'&&Number.isSafeInteger(item.chopDelta)?'Tiền ván '+signed(item.baseDelta)+' · Chặt '+signed(item.chopDelta)+' · Thối '+signed(item.rotDelta||0)+' · Trắng '+signed(item.whiteDelta||0):
        item.id === 'bass' && Array.isArray(item.dice)
          ? Cards.bass.history(item)
          : Cards.validResult(item.id, item.dice)
            ? diceTable.history(item.id, item.dice)
            : '';
      return `<div class="record"><img src="${covers[item.id]}" alt=""><div><b>${games[item.id][0]}${item.mode === 'count' ? ' · Đếm lá' : ''}</b>${roll ? '<small class="past-roll">' + safe(roll) + '</small>' : ''}<small>${date}</small></div>
      <span>${item.delta > 0 ? 'Thắng' : item.delta < 0 ? 'Thua' : 'Hòa'}</span>
      <strong class="${item.delta < 0 ? 'minus' : 'plus'}">${signed(item.delta)} ${coin}</strong></div>`;
    })
    .join('');
  popup(
    'Lịch sử chơi',
    items
      ? '<p class="note">Tối đa 50 ván chơi với máy gần nhất.</p>' + items
      : `<div class="prize">${art('history')}<h3>Chưa có ván nào</h3><p>Kết quả sẽ xuất hiện ở đây khi bạn chơi xong ván đầu tiên.</p></div>`,
    '',
    anchor
  );
}
function showRaise() {
  const min = game.minBet,
    max = game.maxBet;
  const potBet = (scale) =>
    Math.max(min, Math.min(max, Math.max(...game.bets) + Math.floor((game.pot + game.cost) * scale)));
  popup(
    Math.max(...game.bets) ? 'Tố lên' : 'Đặt cược',
    `
    <div class="bet-amount">${coin}<output id="amount">${money(min)}</output></div>
    <div class="raise-entry"><label for="raise-number">Nhập mức chính xác</label><input id="raise-number" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" value="${min}"></div>
    <input id="size" type="range" min="${min}" max="${max}" value="${min}" step="1" aria-label="Tổng cược của bạn trong vòng"><div class="raise-range"><small>${money(min)}</small><small>${money(max)}</small></div>
    <div class="tabs presets">${[
      ['Tối thiểu', min],
      ['½ Pot', potBet(0.5)],
      ['Pot', potBet(1)],
      ['Tất tay', max],
    ]
      .map(([label, n]) => `<button data-do="preset" data-n="${n}">${label}</button>`)
      .join('')}</div>
    <p id="price" class="note centered"></p>${button('confirm', 'Xác nhận', 'gold')}`
  );
  refreshBet();
}
function refreshBet() {
  const amount = +dialog.querySelector('#size').value;
  dialog.querySelector('#amount').textContent = money(amount);
  const entry=dialog.querySelector('#raise-number');if(entry)entry.value=amount;
  dialog.querySelector('#price').textContent =
    'Bạn sẽ đặt thêm ' + money(amount - game.bets[0]) + (online ? ' điểm' : ' xu') + ' trong vòng này.';
}
dialog.addEventListener('input', (e) => {
  if (e.target.id === 'size') refreshBet();
  if(e.target.id==='raise-number'){const n=Number(e.target.value),range=dialog.querySelector('#size');if(e.target.value!==''&&Number.isInteger(n)&&n>=+range.min&&n<=+range.max){range.value=n;dialog.querySelector('#amount').textContent=money(n);dialog.querySelector('#price').textContent='Bạn sẽ đặt thêm '+money(n-game.bets[0])+(online?' điểm':' xu')+' trong vòng này.';}}
});
dialog.addEventListener('change', (e) => {
  if(e.target.id==='raise-number'){const range=dialog.querySelector('#size');range.value=Math.max(+range.min,Math.min(+range.max,Math.round(Number(e.target.value)||+range.min)));return refreshBet();}
  if (e.target.closest('.stake-picker, .practice-count')) return updateStakeInfo();
  const key = e.target.dataset.key;
  if (!key) return;
  profile[key] = e.target.checked;
  if (key === 'sound' && profile.sound && !profile.music && !profile.effects) {
    profile.effects = true;
    dialog.querySelector('[data-key=effects]').checked = true;
  }
  if (key === 'music' || key === 'effects') {
    profile.sound = profile.music || profile.effects;
    dialog.querySelector('[data-key=sound]').checked = profile.sound;
  }
  if (!profile.motion) tableFX.stop();
  soundtrack.sync();
  save();
  renderHeader();
  if (!online && game?.turn === 0 && !faceDown.size) {
    if (key === 'coach' && ['xidach', 'poker'].includes(game.id)) renderGame();
  }
  sound();
});
dialog.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  if (e.target.id === 'welcome-name') {
    if (!social.me) {
      profile.name = data.get('name').trim();
      profile.nameChosen = true;
      save(true);
      lobby();
    }
    dialog.close();
    return;
  }
  if (e.target.id === 'stake-form') {
    const stake = Number(data.get('stake'));
    const seats = Practice.supports(e.target.dataset.id) ? Number(data.get('seats')) : 2;
    if (!Rooms.stakes.includes(stake) || !Practice.validSeats(seats)) return;
    if (stake !== profile.stake) {
      profile.stake = stake;
      save();
    }
    return start(e.target.dataset.id, false, data.get('mode') || 'round', null, seats);
  }
  if (e.target.matches('#room-form')) return enterRoom(data);
  if (!e.target.matches('#edit-profile') || social.me) return social.submit(e.target, data);
  profile.name = data.get('name').trim() || 'Người chơi';
  profile.avatar = +data.get('avatar');
  save();
  dialog.close();
  renderHeader();
  notify('Đã lưu hồ sơ');
});
function chooseCard(c) {
  const replies = Cards.matchingReplies(turnOptions, game.table, c);
  if (selection.includes(c)) {
    const wholeReply = replies.some(
      (m) => m.n === selection.length && m.cards.every((n) => selection.includes(n))
    );
    selection = wholeReply ? [] : selection.filter((n) => n !== c);
  } else {
    const reply = replies.find((m) => m.cards.includes(anchorCard)) || replies[0];
    anchorCard = c;
    if (reply) selection = [...reply.cards];
    else selection.push(c);
  }
  updateSelection();
}

// Reorder only the displayed cards. Do not restart the online clock or bot timer.
function cycleHandOrder() {
  if (game?.id !== 'tienlen' || game.turn < 0) return;
  const modes = Object.keys(handOrders);
  profile.handOrder = modes[(modes.indexOf(profile.handOrder) + 1) % modes.length];
  save();
  main.querySelector('.order-name').textContent = handOrders[profile.handOrder];
  swipe = null;
  tableFX.reorder(Cards.arrangeHand(game.hands[0], profile.handOrder));
  positionCardChoices();
  sound('slide');
}

// Keep native click and keyboard input for single cards. A horizontal drag
// selects a contiguous range, undoing its own changes when you drag back.
let swipe;
main.addEventListener('pointerdown', (event) => {
  const card = event.target.closest('[data-do=select]');
  if (!card || !event.isPrimary || event.button !== 0) return;
  tableFX.skip();
  const nodes = [...main.querySelectorAll('[data-do=select]')];
  const first = nodes.indexOf(card);
  swipe = {
    pointer: event.pointerId,
    card,
    game,
    first,
    last: first,
    original: [...selection],
    add: !selection.includes(+card.dataset.c),
    cards: nodes.map((node) => +node.dataset.c),
    left: nodes.map((node) => node.getBoundingClientRect().left),
  };
  card.setPointerCapture(event.pointerId);
});
main.addEventListener('pointermove', (event) => {
  if (event.pointerId !== swipe?.pointer || game !== swipe.game) return;
  const last = Math.max(
    0,
    swipe.left.findLastIndex((x) => event.clientX >= x)
  );
  if (last === swipe.last) return;
  swipe.last = last;
  swipe.dragged = true;
  const range = swipe.cards.slice(Math.min(swipe.first, last), Math.max(swipe.first, last) + 1);
  selection = swipe.add
    ? [...new Set([...swipe.original, ...range])]
    : swipe.original.filter((c) => !range.includes(c));
  anchorCard = swipe.cards[last];
  updateSelection();
  sound('select');
});
main.addEventListener('lostpointercapture', (event) => {
  if (event.pointerId !== swipe?.pointer) return;
  if (swipe.dragged) {
    const card = swipe.card;
    const suppress = (e) => e.stopPropagation();
    card.addEventListener('click', suppress, { once: true });
    setTimeout(() => card.removeEventListener('click', suppress), 0);
  }
  swipe = null;
});
function playTien(action, index) {
  if (game?.id !== 'tienlen' || game.turn !== 0) return;
  if (online && pendingTienRevision === online.revision) return;
  const pass = action === 'pass';
  let cards = selection;
  if (action === 'complete') cards = cardOffers[index]?.cards;
  if (action === 'hint') cards = suggestedMove?.cards;
  if (pass) {
    if (!game.table) return;
    cards = [];
  } else if (!cards?.length || !game.legal(Cards.combination(cards))) return;

  sound(pass ? 'table-pass' : 'table-play');
  if (online) {
    pendingTienRevision = online.revision;
    return roomAction('move', { action: pass ? 'pass' : 'play', hand: [...cards] });
  }
  game.play(cards);
  selection = [];
  updateGame();
}
function leave() {
  disconnectRoom();
  if (dialog.open) dialog.close();
  lobby();
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('button[data-do]');
  if (!el || el.disabled) return;
  if (expireSoloTurn()) return;
  const { do: action, id, c } = el.dataset;
  if (action.startsWith('classic-')) return classicTable.click(action.slice(8),Number(el.dataset.i));
  if (action.startsWith('dice-')) return diceTable.click(action, Number(el.dataset.i), el);
  if (main.contains(el)) {
    tableFX.skip();
    if (['complete', 'hint', 'play', 'pass'].includes(action)) return playTien(action, Number(el.dataset.i));
  }
  if (action === 'select') sound('select');
  else if (action !== 'sound' && action !== 'start' && action !== 'sort') {
    const cue = ['hit', 'stand', 'fold', 'call', 'confirm'].includes(action) ? 'table-' + action : 'tap';
    sound(game?.id === 'bass' && el.closest('.bass-unit') ? 'bass-key' : cue);
  }
  switch (action) {
    case 'solo':
    case 'online':
      onlineMode = action === 'online';
      return lobby();
    case 'quick-join':
      if (connection || game || online) return;
      roomForm(null, el.dataset.code);
      return dialog.querySelector('#room-form').requestSubmit();
    case 'join':
      return roomForm(null, '', el);
    case 'copy':
      return copyInvite();
    case 'scores':
      return online ? showScores(el) : soloScores(el);
    case 'tien-review':
    case 'tien-step':
    case 'tien-round':
      return TienReview.click(action, el);
    case 'poker-log':
      return PokerPractice.open(el);
    case 'room-mode':
      return roomAction('mode', { mode: el.dataset.mode });
    case 'emoji':
      return reactionsMenu(el);
    case 'react':
      dialog.close();
      return roomAction('reaction', { emoji: el.dataset.emoji });
    case 'begin':
      return roomAction('start');
    case 'ready':
      return roomAction('ready');
    case 'replay-dice':
      return diceTable.playAgain(id);
    case 'start':
      sound();
      if (onlineMode) return roomForm(id, '', el);
      return chooseStake(id, el);
    case 'reveal':
      if (!faceDown.size) return;
      if (el.dataset.i === undefined) faceDown.clear();
      else faceDown.delete(game.hands[0][Number(el.dataset.i)]);
      return renderGame();
    case 'again':
      return start(game.id, true);
    case 'home':
      if (online) return confirmExit();
      if (game.turn === -1) return leave();
      return popup(
        'Rời bàn?',
        '<p>Ván này chưa kết thúc. Nếu rời bàn, kết quả sẽ không được lưu và số xu của bạn giữ nguyên.</p>' +
          '<div class="choices">' +
          button('leave', 'Về sảnh', 'secondary') +
          button('close', 'Chơi tiếp', 'gold') +
          '</div>'
      );
    case 'leave':
      return leave();
    case 'close':
      return dialog.close();
    case 'sound':
      profile.sound = !profile.sound;
      if (profile.sound && !profile.effects && !profile.music) profile.effects = true;
      soundtrack.sync();
      save();
      renderHeader();
      sound();
      return notify(profile.sound ? 'Đã bật âm thanh' : 'Đã tắt âm thanh');
    case 'gift':
      return showGift(el);
    case 'claim': {
      const next = pendingGame;
      const rescue = !!next || profile.coins < profile.stake;
      if (!rescue && profile.gift === today()) return dialog.close();
      if (!rescue) profile.gift = today();
      const amount = giftAmount();
      profile.coins += amount;
      save();
      dialog.close();
      renderHeader();
      if (!rescue) document.querySelector('.badge')?.remove();
      notify('Đã nhận ' + money(amount) + ' xu');
      sound('win');
      if (next) start(next.id, next.replay, next.mode, next.lastBet, next.seats);
      pendingGame = null;
      return;
    }
    case 'settings':
      return showSettings(el);
    case 'profile':
      return showProfile(el);
    case 'help':
      return showHelp(id, el);
    case 'awards':
      return showAwards(el);
    case 'history':
      return showHistory(el);
    case 'select':
      return chooseCard(+c);
    case 'sort':
      return cycleHandOrder();
    case 'clear':
      selection = [];
      return updateSelection();
    case 'coach':
      return showCoach(el);
    case 'preset':
      dialog.querySelector('#size').value = el.dataset.n;
      return refreshBet();
    case 'raise':
      return showRaise();
    case 'confirm':
      if (online) {
        const amount = +dialog.querySelector('#size').value;
        dialog.close();
        return roomAction('move', { action: 'raise', amount });
      }
      game.play('raise', +dialog.querySelector('#size').value);
      dialog.close();
      break;
    case 'xi-check':
      if (online) return roomAction('move', { action: 'settle', seat: Number(el.dataset.i) });
      if (!game?.practice || game.id !== 'xidach' || faceDown.size || !game.settle(Number(el.dataset.i))) return;
      break;
    case 'fold':
    case 'call':
    case 'hit':
    case 'stand':
      if (online) return roomAction('move', { action });
      game.play(action);
      break;
    default:
      return;
  }
  updateGame();
});
document.addEventListener('keydown', (e) => {
  if (dialog.open && panelAnchor && e.key === 'Escape') {
    e.preventDefault();
    dialog.close();
    panelAnchor.focus({ preventScroll: true });
    return;
  }
  if (!dialog.open && (game || online) && e.key === 'Escape') {
    if (selection.length && game?.turn >= 0) {
      selection = [];
      updateSelection();
    } else header.querySelector('[data-do=home]').click();
  }
});

lobby();
social.init().finally(() => {
  if (social.me || profile.nameChosen || profile.name !== 'Người chơi' ||
      dialog.open || game || online || connection) return setupRoomInvite();

  popup('Chào mừng bạn!', `
    <form id="welcome-name">
      <div class="auth-intro"><img src="assets/dealer-cat.webp" alt="">
        <span>Bạn muốn mọi người gọi mình là gì?</span>
      </div>
      <label class="field">Tên hiển thị
        <input name="name" required autofocus maxlength="18" pattern=".*\\S.*"
          title="Nhập ít nhất một ký tự khác khoảng trắng" autocomplete="nickname"
          placeholder="Nhập tên của bạn">
      </label>
      <button type="submit" class="btn gold">${icon('play')}Vào sảnh</button>
    </form>
    ${social.enabled ? social.profileHeader() : ''}`, 'welcome-panel');
  dialog.addEventListener('close', setupRoomInvite, { once: true });
});
