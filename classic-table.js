'use strict';

const classicTable = (() => {
  let selected = [], botTimer, owner, roomKey, roomGroups=[[],[],[]], roomUntil=0, lastOnlineRound=-1, lastRoomRevision=null, settled=null, localRound=0, localFirst=0;
  const config = {
    sam: {hint:'Chọn bài lẻ, đôi, sám, tứ quý hoặc sảnh để đánh.'},
    bala: {hint:'Lật ba lá và so điểm cả bàn.'},
    catte: {hint:'Đánh lá cùng chất lớn hơn hoặc úp bỏ một lá.'},
    maubinh: {hint:'Xếp 3 chi: 3 • 5 • 5 lá, chi sau không yếu hơn chi trước.'},
    phom: {hint:'Ăn bài hoặc bốc bài, sau đó đánh một lá rác.'},
  };
  const act = (action,label,cls='secondary',disabled=false,extra='') =>
    `<button class="btn ${cls}" data-do="classic-${action}" ${disabled?'disabled':''} ${extra}>${label}</button>`;
  const faces = (list,zone='') => `<div class="classic-cards ${list.length&&list.every(c=>c===null)?'classic-hidden':''}" ${zone!==''?'data-fx-zone="'+zone+'"':''}>${list.map(c=>card(c)).join('')}</div>`;
  const score = n=> n===10?'Ba tây':n+' nút';
  function stop(){
    clearTimeout(botTimer);botTimer=null;owner=null;selected=[];roomKey=null;
    roomGroups=[[],[],[]];lastOnlineRound=-1;lastRoomRevision=null;settled=null;
    localRound=0;localFirst=0;
  }
  function start(id,replay=false){
    const same=replay&&owner?.id===id, round=same?localRound+1:1, count=ClassicRoom.soloSeats(id);
    const first=same?(localFirst+1)%count:0;
    stop();tableFX.stop();clearSoloClock();clearTimeout(timer);faceDown.clear();selection=[];
    if(dialog.open)dialog.close();
    localRound=round;localFirst=first;owner=new ClassicRoom.Table(id,profile.stake,count,first);
    syncSolo(false);renderHeader();window.scrollTo(0,0);render(true);
  }
  function hand(h,enabled){
    return `<div class="classic-cards classic-hand own" data-fx-zone="0" style="--n:${h.length}">${h.map(c=>card(c,true,{classic:true,selected:selected.includes(c),disabled:!enabled})).join('')}</div>`;
  }
  const pill=(label,value)=>`<div class="classic-pill"><small>${label}</small><b>${value}</b></div>`;
  function melds(r){return r.groups.length?r.groups.map(g=>faces(g)).join(''):'<span class="classic-empty">Chưa có phỏm</span>';}
  function syncSolo(redraw=true){
    if(!owner)return;
    game=owner.view(0,owner.deltas[0]);
    if(owner.turn<0&&settled!==owner){
      settled=owner;settle();
    }
    if(redraw)render(true);
  }
  function schedule(){
    if(online||!owner||owner.turn<=0||dialog.open||document.hidden){clearTimeout(botTimer);botTimer=null;return;}
    if(botTimer!=null)return;
    const current=owner;
    botTimer=setTimeout(()=>{
      botTimer=null;
      if(current!==owner||online||current.turn<=0||dialog.open||document.hidden)return;
      if(!current.bot())return;
      syncSolo();
    },Math.max(profile.fast?210:650,tableFX.remaining()+90));
  }
  function nextSolo(id){
    const minimum=ClassicRoom.soloMinimum(id,profile.stake);
    if(profile.coins<minimum){pendingGame={id,replay:true,mode:'round',minimum,lastBet:null};return showGift();}
    return start(id,true);
  }
  function render(changed=false){if(online)return renderTable(false,changed);renderTable(changed);schedule();}
  function renderOnline(packet=false){return renderTable(packet);}
  function click(action,i){
    if(!online&&action==='new'&&game?.turn===-1)return nextSolo(game.id);
    return clickShared(action,i);
  }
  function sendMove(data){
    if(online)return roomAction('move',data);
    if(!owner||!owner.move(0,data)){notify('Thao tác chưa hợp lệ');return;}
    selected=[];syncSolo();
  }
  function botMember(i){
    const name=i===0?'Bạn':i<4?['Mèo Cam','Gấu Trúc','Cáo Đỏ','Thỏ Trắng'][((profile.avatar||0)+i)%4]:['Sói Bạc','Hổ Vàng'][i-4];
    return {name,avatar:((profile.avatar||0)+i)%4,score:0};
  }
  function renderTable(packet=false,localAnimation=false){
    const g=game;if(!g||!ClassicRules.has(g.id))return;
    const live=!!online, member=live?memberAt:botMember, currentRound=live?online.round:localRound;
    if(live){clearTimeout(botTimer);botTimer=null;owner=null;}
    const key=live?online.code+':'+online.round:'bot:'+g.id+':'+localRound;
    const initial=key!==roomKey;
    const animate=initial||packet||localAnimation;
    const before=animate?tableFX.capture(initial):(tableFX.stop(),undefined);
    if(initial){roomKey=key;roomGroups=[[],[],[]];selected=[];lastOnlineRound=-1;lastRoomRevision=null;}
    if(packet&&live){roomUntil=Date.now()+Math.max(0,Math.min(Rooms.turnTime,Number(online.remaining)||0));selected=[];}
    if(packet&&live)lastRoomRevision=online.revision;
    const done=g.turn===-1, active=g.turn===0, name=games[g.id][0], who=i=>i===0?'Bạn':safe(member(i).name);
    const title=done?'Kết thúc':active?'Lượt bạn':'Lượt '+who(g.turn);
    let context='', own='', actions='', showdown='', message=done?'':active?config[g.id].hint:'Chờ '+who(g.turn)+'…';
    const roster=g.hands.slice(1).map((h,i)=>{
      const seat=i+1,m=member(seat), info=g.id==='bala'&&done?score(g.scores[seat]):g.id==='maubinh'?(g.submitted[seat]?'Đã xếp':'Đang xếp'):g.id==='catte'&&!g.active.includes(seat)?'Đã bị loại':h.length+' lá';
      const display=done?h:h.slice(0,g.id==='bala'?3:5);
      return `<section class="classic-seat ${g.turn===seat?'current':''}" data-pos="${seat}"><div class="seat ${g.turn===seat?'current':''}" data-seat="${seat}">${mascot(Number(m.avatar))}<span><b class="seat-name">${who(seat)}</b><small>${info}</small></span></div>${g.id==='maubinh'&&done?'':faces(display,String(seat))}${done?`<strong class="classic-delta ${g.deltas[seat]>=0?'plus':'minus'}">${signed(g.deltas[seat])} xu</strong>`:live?`<small class="classic-running">${signed(m.score)} xu phòng</small>`:''}</section>`;
    }).join('');
    if(g.id==='sam'){
      context=g.table?`<div class="classic-caption">${who(g.owner)} · ${safe(g.table.type)}</div>${faces(g.table.cards,'pile')}`:'<div class="classic-empty">Vòng mới · Ra bài trước</div>';
      own=hand(g.hands[0],active);
      const valid=ClassicRules.samBeats(ClassicRules.samCombo(selected),g.table);
      actions=act('hint','Gợi ý','secondary',!active)+act('pass','Bỏ lượt','secondary',!active||!g.table)+act('play','Đánh'+(selected.length?' ('+selected.length+')':''),'gold',!active||!valid);
    }else if(g.id==='bala'){
      own=(!live&&!done&&!g.revealed[0])?faces(g.hands[0].map(()=>null),'0'):faces(g.hands[0],'0');
      context=done?`<div class="classic-meters">${g.scores.map((s,i)=>pill(who(i),score(s))).join('')}</div>`:`<div class="classic-meters">${g.revealed.map((s,i)=>pill(who(i),s?'Đã lật':'Chờ lật')).join('')}</div>`;
      actions=act('reveal','Lật bài','gold',!active);
    }else if(g.id==='catte'){
      context=`<div class="classic-meters">${pill('Vòng',g.round+'/6')}${g.taken.map((x,i)=>pill(who(i),x+' tùng')).join('')}</div><div class="classic-trick">${g.trick.map(x=>`<div><span>${who(x.i)}</span>${faces([x.c],'trick'+x.i)}</div>`).join('')}</div>`;
      own=hand(g.hands[0],active);
      const c=selected[0],beats=selected.length===1&&(!g.lead||(c%4===g.lead.c%4&&Cards.value(c)>Cards.value(g.best.c)));
      actions=act('discard','Úp bài','secondary',!active||!g.lead||selected.length!==1)+act('play','Đánh bài','gold',!active||!beats);
    }else if(g.id==='maubinh'){
      const mine=g.groups[0]||roomGroups;
      const remaining=g.hands[0].filter(c=>!mine.flat().includes(c));
      context=`<div class="classic-groups">${mine.map((cs,i)=>`<section class="classic-group"><div class="classic-group-head"><b>Chi ${['đầu','giữa','cuối'][i]} · ${cs.length}/${[3,5,5][i]}</b>${!done&&!g.submitted[0]?act('return','Trả về','secondary',!cs.length,'data-i="'+i+'"'):''}</div> ${cs.length?faces(cs,'group'+i):'<span class="classic-empty">Chưa xếp</span>'}${cs.length===[3,5,5][i]?`<small>${Cards.pokerLabel(cs)}</small>`:''} ${done?'':g.submitted[0]?'':act('group','Xếp vào chi','secondary',!selected.length||cs.length+selected.length>[3,5,5][i],'data-i="'+i+'"')}</section>`).join('')}</div>`;
      if(done)showdown=`<div class="classic-showdown">${g.groups.slice(1).map((gs,j)=>`<details><summary>${who(j+1)} · ${signed(g.deltas[j+1])} xu</summary><div class="classic-groups">${gs.map((cs,i)=>`<div class="classic-group"><small>Chi ${['đầu','giữa','cuối'][i]} · ${Cards.pokerLabel(cs)}</small>${faces(cs)}</div>`).join('')}</div></details>`).join('')}</div>`;
      own=done?'':hand(remaining,!g.submitted[0]);
      if(!g.submitted[0]&&mine.every((cs,i)=>cs.length===[3,5,5][i])&&!ClassicRules.binhValid(mine))message='Binh lủng · Hãy xếp lại';
      actions=act('auto','Tự xếp','secondary',g.submitted[0])+act('submit','So chi','gold',!active||g.submitted[0]||!ClassicRules.binhValid(mine));
    }else if(g.id==='phom'){
      context=`<div class="classic-meters">${pill('Nọc',g.deckCount+' lá')}${g.throws.map((x,i)=>pill(who(i),x+'/4')).join('')}</div><div class="classic-phom-center"><div><span class="classic-caption">Lá vừa đánh</span>${g.discard==null?'<span>—</span>':faces([g.discard],'pile')}</div><div><span class="classic-caption">Phỏm của bạn</span><div class="classic-melds">${melds({groups:done?g.results[0].groups:g.melds[0]})}</div></div></div>`;
      own=done?`<div class="classic-caption">Bài rác · ${g.results[0].points} điểm</div>${faces(g.results[0].deadwood,'0')}`:hand(g.hands[0],active&&g.phase==='discard');
      actions=act('eat','Ăn bài','secondary',!active||!g.canEat)+act('draw','Bốc bài','secondary',!active||g.phase!=='draw')+act('discard','Đánh bài','gold',!active||g.phase!=='discard'||selected.length!==1);
    }
    if(done){message=(g.deltas[0]>0?'Bạn thắng':g.deltas[0]<0?'Bạn thua':'Hòa')+' · '+g.notice;actions=live?rematchActions():act('new','Ván mới','gold')+button('home','Về sảnh','secondary');}
    main.className='room classic-room classic-around '+(live?'classic-online':'classic-bots')+' '+g.id;
    main.innerHTML=`<header class="classic-table-head"><div><h1>${name}</h1><small>${live?'Phòng '+online.code:'Chơi với máy · '+(g.hands.length-1)+' AI'} · Ván ${currentRound}</small></div><span class="stake" data-amount="${g.stake}">Mức chơi <b>${money(g.stake)} xu</b></span><div class="classic-status ${active?'active':''}">${title}${done||!live?'':' <time class="clock"></time>'}</div></header>
    <section class="felt classic-felt" data-seats="${g.hands.length}" aria-label="Bàn ${name}">
    ${roster}<div class="classic-center classic-middle">${context}</div><div class="classic-self classic-player"><div class="classic-player-hand">${own}</div><div class="seat ${active?'current':''}" data-seat="0">${mascot(Number(member(0).avatar))}<span><b class="seat-name">Bạn</b><small>${g.hands[0].length} lá · ${live?signed(member(0).score):money(profile.coins)} xu</small></span></div></div>
    ${tableFX.decor()}</section>
    <div class="bottom-panel classic-panel"><div class="message" aria-live="polite">${done?`<div class="result ${g.deltas[0]>0?'won':''}"><strong>${safe(message)}</strong><span class="${g.deltas[0]<0?'minus':'plus'}">${signed(g.deltas[0])} xu</span></div>`:safe(message)}</div><div class="classic-actions actions">${actions}</div></div>
    ${showdown}`;
    if(animate)tableFX.play(before,initial);
    if(live&&!done)startClock(roomUntil);
  }
  function clickShared(action,i){
    const g=game;if(!g||g.turn<0)return;
    const active=g.turn===0, arrange=g.id==='maubinh'&&!g.submitted[0];
    if(action==='select'&&(active||arrange)&&g.hands[0].includes(i)){
      if(arrange&&roomGroups.flat().includes(i))return;
      if(['catte','phom'].includes(g.id))selected=selected.includes(i)?[]:[i];
      else selected=selected.includes(i)?selected.filter(c=>c!==i):[...selected,i];
      sound('select');return render();
    }
    if(arrange){
      if(action==='auto'){roomGroups=ClassicRules.binhArrange(g.hands[0])||[[],[],[]];selected=[];return render(true);}
      if(action==='return'&&[0,1,2].includes(i)){roomGroups[i]=[];selected=[];return render(true);}
      if(action==='group'&&[0,1,2].includes(i)&&selected.length&&roomGroups[i].length+selected.length<=[3,5,5][i]){roomGroups[i].push(...selected);selected=[];return render(true);}
    }
    if(!active)return;
    if(action==='hint'&&g.id==='sam'){selected=ClassicRules.samMoves(g.hands[0],g.table)[0]?.cards||[];return render();}
    if(action==='submit'&&arrange)return sendMove({action,groups:roomGroups});
    if(g.id==='sam'&&['play','pass'].includes(action))return sendMove({action,hand:selected});
    if(g.id==='bala'&&action==='reveal')return sendMove({action});
    if(g.id==='catte'&&['play','discard'].includes(action))return sendMove({action,c:selected[0]});
    if(g.id==='phom'&&['eat','draw','discard'].includes(action))return sendMove({action,c:selected[0]});
  }
  return {start,render,renderOnline,schedule,click,stop};

})();
