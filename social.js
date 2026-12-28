'use strict';

const social = (() => {
  const enabled = !!document.querySelector('meta[name=bai-vui-socket]');
  const banner = document.querySelector('#room-alert');
  const empty = () => ({contacts:[],others:[],invites:[],sent:[]});
  let me=null, data=empty(), socket, retry, statusSent, tab='friends', resumeRoom, pendingRestore=false;
  let connected=false, restoring=0;

  async function api(action, fields={}) {
    const response=await fetch('/api/account',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...fields,action}),signal:AbortSignal.timeout(15000),
    });
    const reply=await response.json();
    if(!response.ok) {
      if(response.status===401 && me) restore();
      throw new Error(reply.error);
    }
    return reply;
  }
  function errorText(err) {
    return err instanceof TypeError || err instanceof SyntaxError || err.name==='TimeoutError'
      ? 'Không thể kết nối máy chủ. Hãy thử lại.' : err.message;
  }
  function showError(message) {
    const target=dialog.open && dialog.querySelector('.form-error');
    if(target) target.textContent=message;
    else notify(message);
  }
  function header() {
    const label=me?'Bạn bè':'Đăng nhập';
    const pending=data.invites.length + data.contacts.filter(p=>p.relation==='received').length;
    return `<button class="social-entry" data-social="open">${icon('people')}<span>${label}</span>
      ${pending ? `<b aria-label="${pending} lời mời">${pending}</b>` : me ? `<i class="${connected?'signal':'offline'}"></i>` : ''}</button>`;
  }
  function profileHeader() {
    return me ? `<div class="account-line"><b>@${safe(me.username)}</b><button data-social="logout">Đăng xuất</button></div>`
      : `<button data-social="open" class="sign-link">Đăng nhập hoặc tạo tài khoản</button>`;
  }
  function auth(register=false) {
    if(!enabled) {
      const server=document.querySelector('meta[name=bai-vui-server]')?.content ||
        (location.protocol==='file:' ? 'http://localhost:3000/' : '');
      popup('Tài khoản Bài Vui',`<p>Đăng nhập, kết bạn và mời người chơi cần máy chủ Bài Vui. Mọi người hãy cùng mở một địa chỉ máy chủ.</p>
      ${server?`<a class="btn gold" href="${safe(server)}#taikhoan">Mở Bài Vui trên máy chủ</a>`:''}
      <p class="note">Chủ bàn có thể chạy npm start trong thư mục game. Bản này vẫn chơi được với máy hoặc qua mã phòng.</p>`);
      return;
    }
    popup('Tài khoản Bài Vui',`<div class="tabs">
      <button data-social="login" class="${register?'':'active'}">Đăng nhập</button>
      <button data-social="register" class="${register?'active':''}">Tạo tài khoản</button>
    </div>
    <form id="account-form" data-mode="${register?'register':'login'}">
      <label class="field">Tên đăng nhập<input required minlength="3" maxlength="18" name="username"
        autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="minhanh_99"></label>
      ${register?`<small class="input-hint">3–18 ký tự, dùng chữ không dấu, số hoặc dấu gạch dưới.</small>
        <label class="field">Tên hiển thị<input name="name" maxlength="18" placeholder="Tên bạn dùng khi chơi" autocomplete="nickname"></label>`:''}
      <label class="field">Mật khẩu<input required type="password" minlength="8" maxlength="128" name="password"
        autocomplete="${register?'new':'current'}-password" placeholder="Ít nhất 8 ký tự"></label>
      <p class="form-error" role="alert"></p>
      <button class="btn gold" type="submit">${register?'Tạo tài khoản':'Đăng nhập'}</button>
    </form>
    <p class="note">${register?'Tên, ảnh đại diện và trạng thái online sẽ hiển thị với người chơi trên máy chủ này.':'Đăng nhập để kết bạn, xem ai đang online và nhận lời mời vào bàn.'}</p>`,'auth-panel');
    dialog.querySelector('input').focus();
  }
  function actionButton(action,text,who,style='') {
    return `<button class="person-action ${style}" data-social="${action}" data-target="${safe(who)}">${text}</button>`;
  }
  function inviteActions(inv) {
    return actionButton('join-invite','Vào phòng',inv.id,'affirm')+actionButton('dismiss','Từ chối',inv.id);
  }
  function inviteRow(inv) {
    return `<div class="person room-offer">
      <img src="${covers[inv.game]}" alt="">
      <div class="person-text"><b>${safe(inv.from.name)} mời chơi ${games[inv.game][0]}</b>
      <small>@${safe(inv.from.username)} · Phòng đang chờ</small></div>
      <div class="row-actions">${inviteActions(inv)}</div></div>`;
  }
  function row(p) {
    const relation=p.relation || data.contacts.find(c=>c.id===p.id)?.relation;
    const action=(key,label,style)=>actionButton(key,label,p.username,style);
    let buttons='';
    if(online && !game && p.status==='online') {
      buttons+=data.sent.includes(p.id)?'<small class="invited">Đã mời</small>':action('invite','Mời vào phòng','affirm');
    } else if(!online && p.status==='online' && tab!=='requests'){
      buttons+=action('pick-game','Mời chơi','affirm');
    }
    if(!relation) buttons+=action('request','Kết bạn');
    else if(relation==='received') buttons+=action('accept','Đồng ý','affirm')+action('decline','Từ chối');
    else if(relation==='sent') buttons+=action('cancel','Hủy yêu cầu');
    else if(!online && tab==='friends') buttons+=action('ask-remove','Hủy kết bạn','quiet');
    else if(!buttons) buttons='<small>Bạn bè</small>';
    const status={online:'Online',busy:'Đang chơi',offline:'Ngoại tuyến'}[p.status];
    return `<div class="person">
      <div class="portrait ${p.status}">${mascot(p.avatar)}</div>
      <div class="person-text"><b>${safe(p.name)}</b><small>@${safe(p.username)} · <span>${status}</span></small></div>
      <div class="row-actions">${buttons}</div>
    </div>`;
  }
  function showPanel(next='friends') {
    if(!me) return auth();
    tab=next;
    popup(online?'Mời người chơi':'Bạn bè',`<div class="account-line">
      ${mascot(me.avatar)}<div><b>${safe(me.name)}</b><small>@${safe(me.username)}</small></div>
      ${online?`<strong>${games[online.id][0]}</strong>`:'<button data-social="account">Hồ sơ</button>'}
    </div><div class="tabs social-tabs"></div>
    <form id="friend-form">
      <input name="username" required maxlength="19" aria-label="Tên đăng nhập của bạn bè"
        autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Tên đăng nhập">
      <button class="person-action" type="submit">${icon('plus')} Kết bạn</button>
    </form><p class="form-error" role="alert"></p><p class="social-feedback" role="status"></p>
    <div class="people"></div>`,'wide social-panel');
    refreshPanel();
  }
  function pickGame(username) {
    const player=data.others.find(p=>p.username===username);
    if(!player || player.status!=='online') return showError('Người chơi không còn ở sảnh.');
    const options=Object.keys(games).map(id=>`<button data-social="create-invite" data-id="${id}"
      data-target="${safe(username)}" class="choose-table">
      <img src="${covers[id]}" alt=""><span><b>${games[id][0]}</b><small>${onlineCaption(id)}</small></span>
      ${icon('play')}</button>`).join('');
    popup('Mời chơi',`<div class="account-line">${mascot(player.avatar)}
      <div><b>${safe(player.name)}</b><small>@${safe(username)}</small></div>
      <button data-social="open">Quay lại</button></div>
      <p class="note">Chọn trò để tạo phòng và gửi lời mời.</p>
      ${options}<p class="form-error" role="alert"></p>`);
  }
  function refreshPanel() {
    if(!dialog.open || !dialog.classList.contains('social-panel')) return;
    const friends=data.contacts.filter(p=>p.relation==='friend');
    const incoming=data.contacts.filter(p=>p.relation==='received');
    const outgoing=data.contacts.filter(p=>p.relation==='sent');
    const count=incoming.length+data.invites.length;
    const tabs=[['friends','Bạn bè',friends.length],['online','Online',data.others.length],['requests','Lời mời',count]];
    const nav=dialog.querySelector('.social-tabs');
    const markup=tabs.map(([key,label,n])=>`<button data-social="tab" data-target="${key}" class="${tab===key?'active':''}">${label}${n?' ('+n+')':''}</button>`).join('');
    if(nav.innerHTML!==markup) nav.innerHTML=markup;
    const people=dialog.querySelector('.people');
    const score={online:0,busy:1,offline:2};
    const list=entries=>[...entries].sort((a,b)=>score[a.status]-score[b.status]).map(row).join('');
    const group=(heading,entries)=>entries.length ? `<h3>${heading}</h3>`+list(entries):'';
    const emptyList={friends:'Thêm bạn bằng tên đăng nhập hoặc xem mục Online.',online:'Chưa có người chơi nào khác online.',requests:'Bạn chưa có lời mời nào.'};
    const contents=tab==='requests' ? data.invites.map(inviteRow).join('')+group('Muốn kết bạn',incoming)+group('Đã gửi',outgoing)
      : tab==='online' ? list(data.others) : list(friends);
    people.innerHTML=!connected?'<p class="note centered">Đang kết nối lại…</p>':contents||`<p class="empty-social">${icon('people')}${emptyList[tab]}</p>`;
  }
  function refresh() {
    const entry=document.querySelector('#header .social-entry');
    if(entry) entry.outerHTML=header();
    refreshPanel();
    refreshBanner();
  }
  function refreshBanner(){
    const inv=data.invites[0];
    banner.hidden=!!(game||online||!inv||dialog.open);
    banner.innerHTML=banner.hidden?'':inviteRow(inv);
  }
  function status() {
    const state=game && !online?'busy':'online';
    if(socket?.readyState===WebSocket.OPEN && statusSent!==state) {
      statusSent=state;
      socket.send(state);
    }
    if(!game && !online && pendingRestore) {
      pendingRestore=false;
      restore();
    }
    refreshBanner();
  }

  function listen() {
    clearTimeout(retry);
    const url=new URL('/social',location.href);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    const ws=socket=new WebSocket(url);
    statusSent=null;
    ws.onopen=()=>status();
    ws.onmessage=event=>{
      if(ws!==socket) return;
      const packet=JSON.parse(event.data);
      if(packet.type==='notice') {
        if(dialog.open && dialog.classList.contains('social-panel'))
          dialog.querySelector('.social-feedback').textContent=packet.message;
        else notify(packet.message);
        return;
      }
      if(packet.me.id!==me.id) return restore();
      const fresh=packet.invites.some(inv=>!data.invites.some(old=>old.id===inv.id));
      connected=true;
      me=packet.me;
      data=packet;
      if(profile.name!==me.name || profile.avatar!==me.avatar) {
        profile.name=me.name;profile.avatar=me.avatar;save();renderHeader();
      }
      if (fresh) {
        sound('turn');
        if(dialog.open && dialog.classList.contains('social-panel')) tab='requests';
      }
      refresh();
    };
    ws.onclose=e=>{
      if(ws!==socket) return;
      socket=null;
      connected=false;
      data=empty();
      refresh();
      if(e.code===4001) restore();
      else retry=setTimeout(listen,3000);
    };
  }
  function applyAccount(account) {
    ++restoring;
    clearTimeout(retry);
    socket?.close();
    socket=null;
    connected=false;
    data=empty();
    me=account;
    loadProfile(me);
    soundtrack.sync();
    renderHeader();
    if(me) listen();
    if(dialog.open && dialog.classList.contains('social-panel')) dialog.close();
  }
  async function restore() {
    const turn=++restoring;
    try {
      const reply=await api('session');
      if(turn!==restoring) return;
      if(game || online || connection) {
        pendingRestore=true;
        return;
      }
      if(reply.me?.id!==me?.id || (me && !socket)) applyAccount(reply.me);
    } catch {
      notify('Chưa kết nối được tài khoản. Bạn vẫn có thể chơi với máy.');
    }
  }
  function announceLogin() {
    try {localStorage.setItem('baivui.auth',String(Date.now()))} catch {}
  }
  function feedback(message) {
    if(dialog.open && dialog.classList.contains('social-panel')) {
      dialog.querySelector('.form-error').textContent='';
      dialog.querySelector('.social-feedback').textContent=message;
    } else notify(message);
  }
  async function submit(form,fields) {
    const submit=form.querySelector('[type=submit]');
    submit.disabled=true;
    dialog.querySelector('.form-error').textContent='';
    const values=Object.fromEntries(fields);
    try {
      if(form.id==='account-form') {
        const {me:account}=await api(form.dataset.mode,{...values,avatar:profile.avatar});
        announceLogin();
        if(game || online || connection) {
          pendingRestore=true;
          return;
        }
        applyAccount(account);
        if(!dialog.open || !form.isConnected) return;
        const resume=resumeRoom;
        resumeRoom=null;
        if(resume) roomForm(resume.id,resume.code);
        else dialog.close();
        notify('Xin chào, '+account.name+'!');
      } else if(form.id==='friend-form') {
        await api('request',{username:values.username.trim().replace(/^@/,'')});
        form.reset();
        tab='requests';
        refreshPanel();
        feedback('Đã gửi lời mời kết bạn.');
      } else if(form.id==='edit-profile') {
        const reply=await api('profile',{name:values.name,avatar:Number(values.avatar)});
        me=reply.me;
        profile.name=me.name; profile.avatar=me.avatar;
        save();
        dialog.close();
        renderHeader();
        notify('Đã lưu hồ sơ');
      }
    } catch(err) {showError(errorText(err))}
    finally {submit.disabled=false}
  }
  async function click(el) {
    const {social:action,target}=el.dataset;
    sound();
    if (action==='open') {
      resumeRoom=null;
      return showPanel(data.invites.length||data.contacts.some(p=>p.relation==='received')?'requests':'friends');
    }
    if(action==='room-login') {
      if(connection) return;
      const fields=new FormData(dialog.querySelector('#room-form'));
      resumeRoom={id:fields.get('game'),code:fields.get('code')||''};
      return auth();
    }
    if (action==='account') return showProfile();
    if (action==='pick-game') return pickGame(target);
    if (action==='create-invite') {
      if(game || connection || !me) return;
      el.disabled=true;
      openRoom({type:'create', id:el.dataset.id}, text=>{el.disabled=false;showError(text)}, async code=>{
        try {
          await api('invite',{username:target,code});
          if(online?.code===code) notify('Đã mời @'+target+' vào phòng.');
        } catch (err) {showError(errorText(err))}
      });
      return;
    }
    if (action==='invite-menu') return showPanel('online');
    if (action==='tab') {
      tab=target;
      dialog.querySelector('.form-error').textContent='';
      dialog.querySelector('.social-feedback').textContent='';
      return refreshPanel();
    }
    if (action==='register' || action==='login') return auth(action==='register');
    if (action==='join-invite') {
      if(game || online || connection) return;
      el.disabled=true;
      return openRoom({type:'acceptInvite',invite:target},text=>{el.disabled=false;showError(text)});
    }
    if(action==='ask-remove') {
      el.dataset.social='remove';
      el.textContent='Xác nhận hủy';
      el.classList.remove('quiet');
      return;
    }
    el.disabled=true;
    try {
      if(action==='logout') {
        await api('logout');
        applyAccount(null);
        announceLogin();
        dialog.close();
        return notify('Đã đăng xuất');
      }
      await api(action,action==='dismiss'?{invite:target}:{username:target,code:online?.code});
      const messages={invite:'Đã mời vào phòng.',request:'Đã gửi lời mời kết bạn.',accept:'Đã kết bạn.',cancel:'Đã hủy yêu cầu.',decline:'Đã từ chối kết bạn.',dismiss:'Đã từ chối vào phòng.',remove:'Đã hủy kết bạn.'};
      feedback(messages[action]);
    } catch(err) {showError(errorText(err))}
    finally{el.disabled=false}
  }
  async function init() {
    document.addEventListener('click',e=>{
      const el=e.target.closest('button[data-social]');
      if(el && !el.disabled) click(el);
    });
    if(!enabled) return;
    dialog.addEventListener('close',status);
    window.addEventListener('storage',e=>{if(e.key==='baivui.auth') restore()});
    window.addEventListener('pageshow',e=>{if(e.persisted) restore()});
    await restore();
    if(location.hash==='#taikhoan'){
      history.replaceState(null,'',location.href.split('#')[0]);
      showPanel();
    }
  }
  return {enabled,init,header,profileHeader,status,submit,get me(){return me}};
})();
