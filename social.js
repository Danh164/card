'use strict';

const social = (() => {
  const local = !!document.querySelector('meta[name=bai-vui-socket]');
  const cloud =
    !local && location.protocol !== 'file:' && !!document.querySelector('meta[name=bai-vui-cloud]');
  const enabled = local || cloud;
  const banner = document.querySelector('#room-alert');
  const empty = () => ({ contacts: [], others: [], invites: [], sent: [] });
  let me = null,
    data = empty(),
    socket,
    retry,
    statusSent,
    tab = 'friends',
    resumeRoom,
    pendingRestore = false;
  let connected = false,
    restoring = 0;
  let syncing = false,
    refreshAgain = false,
    serviceEpoch = 0,
    backup;

  let shelfToken, exchange;
  function requestShelfSession() {
    if (exchange) return exchange;
    exchange = new Promise(resolve => {
      const origins=['https://game-shelf-brown.vercel.app','https://localhost','capacitor://localhost'];
      function done(token) {
        clearTimeout(timer);
        window.removeEventListener('message', receive);
        shelfToken=token;
        resolve(token);
      }
      function receive(e) {
        if (e.source!==parent || !origins.includes(e.origin) || e.data?.type!=='CARD_SESSION' || e.data.version!==1) return;
        done(/^[a-f0-9]{64}$/.test(e.data.token) ? e.data.token : null);
      }
      const timer=setTimeout(()=>done(null),14000);
      window.addEventListener('message',receive);
      parent.postMessage({type:'CARD_SESSION_REQUEST',version:1},window.shelfOrigin);
    }).finally(()=>{exchange=null});
    return exchange;
  }
  async function api(action, fields = {}, retry=true) {
    const shelf=cloud && window.gameShelfProfile;
    if (shelf && !shelfToken && !await requestShelfSession()) throw new Error('Chưa kết nối được Game Shelf.');
    const token=shelfToken;
    const response = await fetch('/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(shelf ? {Authorization:'Bearer '+token} : {}) },
      credentials: shelf ? 'omit' : 'same-origin',
      body: JSON.stringify({ ...fields, player: me?.id, action }),
      signal: AbortSignal.timeout(15000),
      keepalive: action === 'progress',
    });
    const reply = await response.json();
    if(shelf && retry && (response.status===401 || (action==='session' && response.ok && !reply.me))){
      if(token===shelfToken)shelfToken=null;
      return api(action,fields,false);
    }
    if (!response.ok) {
      if (response.status === 401 && me && action !== 'session') restore();
      throw Object.assign(new Error(reply.error), { status: response.status });
    }
    if (
      cloud &&
      me &&
      ['request', 'accept', 'decline', 'cancel', 'remove', 'invite', 'dismiss', 'profile'].includes(action)
    )
      poll();
    return reply;
  }
  function saveLabel() {
    if (!cloud || !me) return '';
    if (backup?.conflict) return 'Có bản lưu mới · Tải lại trang';
    if (backup?.failed) return 'Chưa đồng bộ · Thử lại';
    return backup?.pending || backup?.writing ? 'Đang lưu…' : 'Đã đồng bộ';
  }
  function updateSaveLabel() {
    for (const el of document.querySelectorAll('[data-save-label]')) el.textContent = saveLabel();
  }
  // Recover a pending save after a reload in this tab. Never replay an older
  // version on top of progress that was saved by another device.
  function rememberPending(state) {
    try {
      if (state.pending)
        sessionStorage.setItem(
          state.key,
          JSON.stringify({ version: state.version, progress: state.pending })
        );
      else sessionStorage.removeItem(state.key);
    } catch {
      /* Private browsing can disable storage. */
    }
  }
  function unsent(state) {
    try {
      const queued = JSON.parse(sessionStorage.getItem(state.key));
      if (queued?.version === state.version) return queued.progress;
      sessionStorage.removeItem(state.key);
    } catch {
      /* Fall back to the server copy. */
    }
  }
  async function flush(state) {
    if (!state || state !== backup || state.conflict || state.writing || !state.pending) return;
    state.writing = true;
    state.failed = false;
    updateSaveLabel();
    try {
      while (state === backup && state.pending) {
        const progress = state.pending;
        const reply = await api('progress', { version: state.version, progress });
        state.version = reply.version;
        if (progress === state.pending) state.pending = null;
        if (state === backup) rememberPending(state);
      }
    } catch (err) {
      if (state !== backup) return;
      state.failed = true;
      state.conflict = err.status === 409;
      notify(state.conflict ? err.message : 'Chưa đồng bộ được tiến độ. Đã giữ bản trên máy.');
    } finally {
      state.writing = false;
      updateSaveLabel();
    }
  }
  function saveProgress() {
    if (!cloud || !me || !backup) return;
    backup.pending = JSON.parse(JSON.stringify(profile));
    rememberPending(backup);
    if (!backup.writing) backup.saving = flush(backup);
  }
  function roomStatus() {
    const waiting = online && !game && online.members.length < Rooms.capacity(online.id);
    return {
      busy: !!(game || online),
      code: waiting ? online.code : null,
      game: waiting ? online.id : null,
    };
  }
  async function poll() {
    if (!cloud || !me) return;
    if (syncing) {
      refreshAgain = true;
      return;
    }
    clearTimeout(retry);
    const epoch = serviceEpoch;
    syncing = true;
    try {
      const packet = await api('sync', roomStatus());
      if (epoch === serviceEpoch) receiveSocial(packet);
    } catch {
      if (epoch === serviceEpoch) {
        connected = false;
        refresh();
      }
    } finally {
      syncing = false;
      if (me && cloud) {
        const active = dialog.open && dialog.classList.contains('social-panel');
        retry = setTimeout(
          poll,
          refreshAgain ? 50 : document.hidden ? 40000 : active ? 4000 : game ? 20000 : 10000
        );
      }
      refreshAgain = false;
    }
  }
  function errorText(err) {
    return err instanceof TypeError || err instanceof SyntaxError || err.name === 'TimeoutError'
      ? 'Không thể kết nối máy chủ. Hãy thử lại.'
      : err.message;
  }
  function showError(message) {
    const target = dialog.open && dialog.querySelector('.form-error');
    if (target) target.textContent = message;
    else notify(message);
  }
  function header() {
    const label = me ? 'Bạn bè' : window.gameShelfProfile ? 'Game Shelf' : 'Đăng nhập';
    const pending = data.invites.length + data.contacts.filter((p) => p.relation === 'received').length;
    return `<button class="social-entry" data-social="open">${icon('people')}<span>${label}</span>
      ${pending ? `<b aria-label="${pending} lời mời">${pending}</b>` : me ? `<i class="${connected ? 'signal' : 'offline'}"></i>` : ''}</button>`;
  }
  function profileHeader() {
    if(window.gameShelfProfile)return '<div class="account-line">Game Shelf · '+safe(me?.username||'Chơi trên máy')+'</div>';
    return me
      ? `<div class="account-line"><b>@${safe(me.username)}</b><button data-social="logout">Đăng xuất</button></div>`
      : `<button data-social="open" class="sign-link">Đăng nhập hoặc tạo tài khoản</button>`;
  }
  function auth(register = false, anchor) {
    if(window.gameShelfProfile)return notify('Đăng nhập bằng Game Shelf. Tải lại để kết nối lại.');
    if (!enabled) {
      const server =
        document.querySelector('meta[name=bai-vui-server]')?.content || 'https://card-mu-amber.vercel.app/';
      popup(
        'Tài khoản Casino TechNews',
        `<p>Mở bản trực tuyến để đăng nhập, kết bạn và mời nhau vào phòng.</p>
      <a class="btn gold" href="${safe(server)}#taikhoan">Mở Casino TechNews trực tuyến</a>
      <p class="note">Bản này vẫn chơi được với máy hoặc qua mã phòng. Tiến độ khách được lưu riêng trên thiết bị này.</p>`,
        '',
        anchor
      );
      return;
    }
    popup(
      register ? 'Tạo tài khoản' : 'Chào mừng trở lại',
      `<div class="auth-intro"><img src="assets/dealer-cat.webp" alt=""><span>${cloud ? 'Lưu tiến độ chơi và gặp bạn bè trên mọi thiết bị.' : 'Kết bạn và mời nhau vào phòng chơi.'}</span></div><div class="tabs">
      <button data-social="login" class="${register ? '' : 'active'}">Đăng nhập</button>
      <button data-social="register" class="${register ? 'active' : ''}">Tạo tài khoản</button>
    </div>
    <form id="account-form" data-mode="${register ? 'register' : 'login'}">
      <label class="field">Tên đăng nhập<input required minlength="3" maxlength="18" name="username"
        autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="minhanh_99"></label>
      ${
        register
          ? `<small class="input-hint">3–18 ký tự, dùng chữ không dấu, số hoặc dấu gạch dưới.</small>
        <label class="field">Tên hiển thị<input name="name" maxlength="18" placeholder="Tên bạn dùng khi chơi" autocomplete="nickname"></label>`
          : ''
      }
      <label class="field" for="account-password">Mật khẩu</label>
      <div class="field secret"><input id="account-password" required type="password" minlength="8" maxlength="128" name="password"
        autocomplete="${register ? 'new' : 'current'}-password" placeholder="Ít nhất 8 ký tự">
        <button type="button" data-social="reveal-password" aria-label="Hiện mật khẩu" aria-pressed="false">${icon('eye')}</button></div>
      <p class="form-error" role="alert"></p>
      <button class="btn gold" type="submit">${register ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
    </form>
    <p class="note">${register ? 'Tên, ảnh đại diện và trạng thái online hiển thị với người chơi khác.' : 'Bạn có thể chơi với máy hoặc nhập mã phòng khi chưa đăng nhập.'}</p>`,
      'auth-panel',
      anchor
    );
    dialog.querySelector('input').focus();
  }
  function actionButton(action, text, who, style = '') {
    return `<button class="person-action ${style}" data-social="${action}" data-target="${safe(who)}">${text}</button>`;
  }
  function inviteActions(inv) {
    return (
      actionButton('join-invite', 'Vào phòng', inv.id, 'affirm') +
      actionButton('dismiss', 'Từ chối', inv.id)
    );
  }
  function inviteRow(inv) {
    return `<div class="person room-offer">
      <img src="${covers[inv.game]}" alt="">
      <div class="person-text"><b>${safe(inv.from.name)} mời chơi ${games[inv.game][0]}</b>
      <small>@${safe(inv.from.username)} · Phòng đang chờ</small></div>
      <div class="row-actions">${inviteActions(inv)}</div></div>`;
  }
  function row(p) {
    const relation = p.relation || data.contacts.find((c) => c.id === p.id)?.relation;
    const action = (key, label, style) => actionButton(key, label, p.username, style);
    let buttons = '';
    if (online && !game && p.status === 'online') {
      buttons += data.sent.includes(p.id)
        ? '<small class="invited">Đã mời</small>'
        : action('invite', 'Mời vào phòng', 'affirm');
    } else if (!online && p.status === 'online' && tab !== 'requests') {
      buttons += action('pick-game', 'Mời chơi', 'affirm');
    }
    if (!relation) buttons += action('request', 'Kết bạn');
    else if (relation === 'received')
      buttons += action('accept', 'Đồng ý', 'affirm') + action('decline', 'Từ chối');
    else if (relation === 'sent') buttons += action('cancel', 'Hủy yêu cầu');
    else if (!online && tab === 'friends') buttons += action('ask-remove', 'Hủy kết bạn', 'quiet');
    else if (!buttons) buttons = '<small>Bạn bè</small>';
    const status = { online: 'Online', busy: 'Đang chơi', offline: 'Ngoại tuyến' }[p.status];
    return `<div class="person">
      <div class="portrait ${p.status}">${mascot(p.avatar)}</div>
      <div class="person-text"><b>${safe(p.name)}</b><small>@${safe(p.username)} · <span>${status}</span></small></div>
      <div class="row-actions">${buttons}</div>
    </div>`;
  }
  function showPanel(next = 'friends', anchor) {
    if (!me) return auth(false, anchor);
    tab = next;
    popup(
      online ? 'Mời người chơi' : 'Bạn bè',
      `<div class="account-line">
      ${mascot(me.avatar)}<div><b>${safe(me.name)}</b><small>@${safe(me.username)}</small></div>
      ${online ? `<strong>${games[online.id][0]}</strong>` : '<button data-social="account">Hồ sơ</button>'}
    </div><div class="tabs social-tabs"></div>
    <form id="friend-form">
      <input name="username" required maxlength="19" aria-label="Tên đăng nhập của bạn bè"
        autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Tên đăng nhập">
      <button class="person-action" type="submit">${icon('plus')} Kết bạn</button>
    </form><p class="form-error" role="alert"></p><p class="social-feedback" role="status"></p>
    <div class="people"></div>`,
      'wide social-panel',
      anchor
    );
    refreshPanel();
    if (cloud) poll();
  }
  function pickGame(username) {
    const player = data.others.find((p) => p.username === username);
    if (!player || player.status !== 'online') return showError('Người chơi không còn ở sảnh.');
    const options = Object.keys(games)
      .filter(id=>Rooms.validGame(id))
      .map(
        (id) => `<button data-social="create-invite" data-id="${id}"
      data-target="${safe(username)}" class="choose-table">
      <img src="${covers[id]}" alt=""><span><b>${games[id][0]}</b><small>${onlineCaption(id)}</small></span>
      ${icon('play')}</button>`
      )
      .join('');
    popup(
      'Mời chơi',
      `<div class="account-line">${mascot(player.avatar)}
      <div><b>${safe(player.name)}</b><small>@${safe(username)}</small></div>
      <button data-social="open">Quay lại</button></div>
      <p class="note">Chọn trò rồi chọn mức cược trước khi mời.</p>
      ${options}<p class="form-error" role="alert"></p>`
    );
  }
  function refreshPanel() {
    if (!dialog.open || !dialog.classList.contains('social-panel')) return;
    const friends = data.contacts.filter((p) => p.relation === 'friend');
    const incoming = data.contacts.filter((p) => p.relation === 'received');
    const outgoing = data.contacts.filter((p) => p.relation === 'sent');
    const count = incoming.length + data.invites.length;
    const tabs = [
      ['friends', 'Bạn bè', friends.length],
      ['online', 'Online', data.others.length],
      ['requests', 'Lời mời', count],
    ];
    const nav = dialog.querySelector('.social-tabs');
    const markup = tabs
      .map(
        ([key, label, n]) =>
          `<button data-social="tab" data-target="${key}" class="${tab === key ? 'active' : ''}">${label}${n ? ' (' + n + ')' : ''}</button>`
      )
      .join('');
    if (nav.innerHTML !== markup) nav.innerHTML = markup;
    const people = dialog.querySelector('.people');
    const score = { online: 0, busy: 1, offline: 2 };
    const list = (entries) =>
      [...entries]
        .sort((a, b) => score[a.status] - score[b.status])
        .map(row)
        .join('');
    const group = (heading, entries) => (entries.length ? `<h3>${heading}</h3>` + list(entries) : '');
    const emptyList = {
      friends: 'Thêm bạn bằng tên đăng nhập hoặc xem mục Online.',
      online: 'Chưa có người chơi nào khác online.',
      requests: 'Bạn chưa có lời mời nào.',
    };
    const contents =
      tab === 'requests'
        ? data.invites.map(inviteRow).join('') + group('Muốn kết bạn', incoming) + group('Đã gửi', outgoing)
        : tab === 'online'
          ? list(data.others)
          : list(friends);
    people.innerHTML = !connected
      ? '<p class="note centered">Đang kết nối lại…</p>'
      : contents || `<p class="empty-social">${icon('people')}${emptyList[tab]}</p>`;
  }
  function refresh() {
    const entry = document.querySelector('#header .social-entry');
    if (entry) entry.outerHTML = header();
    positionPanel();
    refreshPanel();
    refreshBanner();
  }
  function refreshBanner() {
    const inv = data.invites[0];
    banner.hidden = !!(game || online || !inv || dialog.open);
    banner.innerHTML = banner.hidden ? '' : inviteRow(inv);
  }
  function status() {
    if (cloud && me) {
      const next = JSON.stringify(roomStatus());
      if (statusSent !== next) {
        statusSent = next;
        poll();
      }
    }
    const state = game && !online ? 'busy' : 'online';
    if (socket?.readyState === WebSocket.OPEN && statusSent !== state) {
      statusSent = state;
      socket.send(state);
    }
    if (!game && !online && pendingRestore) {
      pendingRestore = false;
      restore();
    }
    refreshBanner();
  }

  function listen() {
    clearTimeout(retry);
    const url = new URL('/social', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = (socket = new WebSocket(url));
    statusSent = null;
    ws.onopen = () => status();
    ws.onmessage = (event) => {
      if (ws !== socket) return;
      receiveSocial(JSON.parse(event.data));
    };
    ws.onclose = (e) => {
      if (ws !== socket) return;
      socket = null;
      connected = false;
      data = empty();
      refresh();
      if (e.code === 4001) restore();
      else retry = setTimeout(listen, 3000);
    };
  }
  function receiveSocial(packet) {
    if (packet.type === 'notice') {
      if (dialog.open && dialog.classList.contains('social-panel'))
        dialog.querySelector('.social-feedback').textContent = packet.message;
      else notify(packet.message);
      return;
    }
    if (packet.me.id !== me.id) return restore();
    const fresh = packet.invites.some((inv) => !data.invites.some((old) => old.id === inv.id));
    connected = true;
    me = packet.me;
    data = packet;
    if (profile.name !== me.name || profile.avatar !== me.avatar) {
      profile.name = me.name;
      profile.avatar = me.avatar;
      save(true);
      if (!game && !online) lobby();
      else renderHeader();
    }
    if (fresh) {
      sound('turn');
      if (dialog.open && dialog.classList.contains('social-panel')) tab = 'requests';
    }
    refresh();
  }
  function applyAccount(account, reply = {}) {
    ++restoring;
    ++serviceEpoch;
    statusSent = null;
    clearTimeout(retry);
    socket?.close();
    socket = null;
    connected = false;
    data = empty();
    me = account;
    backup = me && cloud ? { version: reply.version, key: 'baivui.pending.' + me.id } : null;
    const queued = backup && unsent(backup);
    loadProfile(me, queued || reply.progress);
    if (backup) save(!queued);
    soundtrack.sync();
    if (!game && !online) lobby();
    else renderHeader();
    if (me && local) listen();
    if (dialog.open && dialog.classList.contains('social-panel')) dialog.close();
  }
  async function restore() {
    const turn = ++restoring;
    try {
      const reply = await api('session');
      if (turn !== restoring) return;
      if (game || online || connection) {
        pendingRestore = true;
        return;
      }
      if (
        reply.me?.id !== me?.id ||
        (me && local && !socket) ||
        (backup && !backup.pending && reply.version > backup.version)
      )
        applyAccount(reply.me, reply);
      return true;
    } catch {
      notify('Chưa kết nối được tài khoản. Bạn vẫn có thể chơi với máy.');
    }
  }
  function announceLogin() {
    try {
      localStorage.setItem('baivui.auth', String(Date.now()));
    } catch {}
  }
  function feedback(message) {
    if (dialog.open && dialog.classList.contains('social-panel')) {
      dialog.querySelector('.form-error').textContent = '';
      dialog.querySelector('.social-feedback').textContent = message;
    } else notify(message);
  }
  async function submit(form, fields) {
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    dialog.querySelector('.form-error').textContent = '';
    const values = Object.fromEntries(fields);
    try {
      if (form.id === 'account-form') {
        const reply = await api(form.dataset.mode, { ...values, avatar: profile.avatar });
        const account = reply.me;
        announceLogin();
        if (game || online || connection) {
          pendingRestore = true;
          return;
        }
        applyAccount(account, reply);
        if (!dialog.open || !form.isConnected) return;
        const resume = resumeRoom;
        resumeRoom = null;
        if (resume) roomForm(resume.id, resume.code, undefined, resume);
        else dialog.close();
        notify('Xin chào, ' + account.name + '!');
      } else if (form.id === 'friend-form') {
        await api('request', { username: values.username.trim().replace(/^@/, '') });
        form.reset();
        tab = 'requests';
        refreshPanel();
        feedback('Đã gửi lời mời kết bạn.');
      } else if (form.id === 'edit-profile') {
        const reply = await api('profile', { name: values.name, avatar: Number(values.avatar) });
        me = reply.me;
        profile.name = me.name;
        profile.avatar = me.avatar;
        save(true);
        dialog.close();
        if (!game && !online) lobby();
        else renderHeader();
        notify('Đã lưu hồ sơ');
      }
    } catch (err) {
      showError(errorText(err));
    } finally {
      submit.disabled = false;
    }
  }
  async function sendInvite(username, code) {
    try {
      await api('invite', { username, code, game: online?.id });
      if (online?.code === code) notify('Đã mời @' + username + ' vào phòng.');
    } catch (err) {
      showError(errorText(err));
    }
  }
  async function click(el) {
    const { social: action, target } = el.dataset;
    sound();
    if (action === 'open') {
      resumeRoom = null;
      return showPanel(
        data.invites.length || data.contacts.some((p) => p.relation === 'received')
          ? 'requests'
          : 'friends',
        el
      );
    }
    if (action === 'room-login') {
      if (connection) return;
      const fields = new FormData(dialog.querySelector('#room-form'));
      resumeRoom = {
        id: fields.get('game'),
        code: fields.get('code') || '',
        stake: Number(fields.get('stake')),
        mode: fields.get('mode'),
        listed: fields.has('listed'),
      };
      return auth();
    }
    if (action === 'account') return showProfile();
    if (action === 'sync') {
      if (backup?.conflict) return location.reload();
      if (!backup || backup.writing) return;
      if (backup.pending) backup.saving = flush(backup);
      else {
        const synced = await restore();
        if (synced && me && backup && !backup.pending)
          notify('Đã lưu xu, lịch sử và cài đặt chơi với máy.');
      }
      return;
    }
    if (action === 'pick-game') return pickGame(target);
    if (action === 'create-invite') {
      if (game || connection || !me) return;
      return roomForm(el.dataset.id, '', undefined, { invite: target });
    }
    if (action === 'invite-menu') return showPanel('online', el);
    if (action === 'tab') {
      tab = target;
      dialog.querySelector('.form-error').textContent = '';
      dialog.querySelector('.social-feedback').textContent = '';
      return refreshPanel();
    }
    if (action === 'reveal-password') {
      const field = dialog.querySelector('#account-password');
      const show = field.type === 'password';
      field.type = show ? 'text' : 'password';
      el.setAttribute('aria-pressed', String(show));
      el.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
      return;
    }
    if (action === 'register' || action === 'login') {
      const name = dialog.querySelector('[name=username]')?.value;
      auth(action === 'register');
      if (name) dialog.querySelector('[name=username]').value = name;
      return;
    }
    if (action === 'join-invite') {
      if (game || online || connection) return;
      el.disabled = true;
      if (cloud) {
        try {
          const { code } = await api('join', { invite: target });
          poll();
          return openRoom({ type: 'join', code }, (text) => {
            el.disabled = false;
            showError(text);
          });
        } catch (err) {
          el.disabled = false;
          return showError(errorText(err));
        }
      }
      return openRoom({ type: 'acceptInvite', invite: target }, (text) => {
        el.disabled = false;
        showError(text);
      });
    }
    if (action === 'ask-remove') {
      el.dataset.social = 'remove';
      el.textContent = 'Xác nhận hủy';
      el.classList.remove('quiet');
      return;
    }
    el.disabled = true;
    try {
      if (action === 'logout') {
        if (backup?.saving) await backup.saving;
        await api('logout');
        applyAccount(null);
        announceLogin();
        dialog.close();
        return notify('Đã đăng xuất');
      }
      await api(
        action,
        action === 'dismiss'
          ? { invite: target }
          : { username: target, code: online?.code, game: online?.id }
      );
      const messages = {
        invite: 'Đã mời vào phòng.',
        request: 'Đã gửi lời mời kết bạn.',
        accept: 'Đã kết bạn.',
        cancel: 'Đã hủy yêu cầu.',
        decline: 'Đã từ chối kết bạn.',
        dismiss: 'Đã từ chối vào phòng.',
        remove: 'Đã hủy kết bạn.',
      };
      feedback(messages[action]);
    } catch (err) {
      showError(errorText(err));
    } finally {
      el.disabled = false;
    }
  }
  async function init() {
    const shelf=await window.shelfReady;
    if(shelf){
      window.addEventListener('pagehide', e=>{
        if(e.persisted || !shelfToken)return;
        fetch('/api/account',{method:'POST',credentials:'omit',keepalive:true,
          headers:{'Content-Type':'application/json',Authorization:'Bearer '+shelfToken},
          body:JSON.stringify({action:'logout'})}).catch(()=>{});
        shelfToken=null;
      });
      loadProfile(null);
      lobby();
    }
    document.addEventListener('click', (e) => {
      const el = e.target.closest('button[data-social]');
      if (el && !el.disabled) click(el);
    });
    if (!enabled || (shelf && !cloud)) return;
    if (cloud) {
      window.addEventListener('online', () => {
        if (!me) return restore();
        poll();
        if (backup && !backup.writing) backup.saving = flush(backup);
      });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          poll();
          if (!game && !online) restore();
        }
      });
    }
    dialog.addEventListener('close', status);
    window.addEventListener('storage', (e) => {
      if (e.key === 'baivui.auth') restore();
    });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) restore();
    });
    await restore();
    if (location.hash === '#taikhoan') {
      history.replaceState(null, '', location.href.split('#')[0]);
      showPanel();
    }
  }
  return {
    enabled,
    cloud,
    init,
    header,
    profileHeader,
    status,
    submit,
    sendInvite,
    saveProgress,
    saveLabel,
    get me() {
      return me;
    },
  };
})();
