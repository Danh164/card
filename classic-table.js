'use strict';

const classicTable = (() => {
  let selected = [], botTimer, owner, roomKey, roomGroups=[[],[],[]], roomUntil=0, lastOnlineRound=-1, lastRoomRevision=null, settled=null;
  const config = {
    sam: {hint:'Chọn bài lẻ, đôi, sám, tứ quý hoặc sảnh để đánh.'},
    bala: {hint:'Lật ba lá và so điểm với máy.'},
    catte: {hint:'Đánh lá cùng chất lớn hơn hoặc úp bỏ một lá.'},
    maubinh: {hint:'Xếp 3 chi: 3 • 5 • 5 lá, chi sau không yếu hơn chi trước.'},
    phom: {hint:'Ăn bài hoặc bốc bài, sau đó đánh một lá rác.'},
  };
  const act = (action,label,cls='secondary',disabled=false,extra='') =>
    `<button class="btn ${cls}" data-do="classic-${action}" ${disabled?'disabled':''} ${extra}>${label}</button>`;
  const faces = (list) => `<div class="classic-cards">${list.map(c=>card(c)).join('')}</div>`;
  const backs = n => faces(Array(n).fill(null));
  const score = n=> n===10?'Ba tây':n+' nút';
  function stop(){clearTimeout(botTimer);owner=null;selected=[];roomKey=null;roomGroups=[[],[],[]];lastOnlineRound=-1;lastRoomRevision=null;settled=null;}
  function start(id){
    stop();tableFX.stop();clearSoloClock();clearTimeout(timer);faceDown.clear();selection=[];
    if(dialog.open)dialog.close();
    game=new ClassicRules.Game(id);owner=game;game.stake=profile.stake;
    main.className='classic-room '+id;
    renderHeader();window.scrollTo(0,0);render();
  }
  function hand(h,enabled){
    return `<div class="classic-cards classic-hand">${h.map(c=>`<button class="classic-select ${selected.includes(c)?'picked':''}" data-do="classic-select" data-i="${c}" aria-pressed="${selected.includes(c)}" ${enabled?'':'disabled'}>${card(c)}</button>`).join('')}</div>`;
  }
  const pill = (label, value) => `<div class="classic-pill"><small>${label}</small><b>${value}</b></div>`;
  function melds(r){return r.groups.length?r.groups.map(g=>faces(g)).join(''):'<span class="classic-empty">Chưa có phỏm</span>';}
  function render(){
    const g=game;if(!g||!ClassicRules.has(g.id))return;
    clearTimeout(botTimer);
    const done=g.turn===-1, active=g.turn===0, name=games[g.id][0];
    let context='', opponent=done?faces(g.hands[1]):backs(g.hands[1].length), own='', actions='', message=g.notice||config[g.id].hint;
    if(g.id==='sam'){
      context=g.table? `<div class="classic-caption">${g.owner?'Máy':'Bạn'} · ${g.table.type}</div>${faces(g.table.cards)}`:'<div class="classic-empty">Vòng mới · Ra bài trước</div>';
      const move=ClassicRules.samCombo(selected), valid=ClassicRules.samBeats(move,g.table);
      own=hand(g.hands[0],active);actions=act('hint','Gợi ý','secondary',!active)+act('pass','Bỏ lượt','secondary',!active||!g.table)+act('play','Đánh'+(selected.length?' ('+selected.length+')':''),'gold',!active||!valid);
      if(active&&selected.length)message=move?(valid?move.type+' · Hợp lệ':'Bộ này chưa chặn được'):'Chọn bộ bài hợp lệ';
    }else if(g.id==='bala'){
      opponent=done?faces(g.hands[1]):backs(3);own=done?faces(g.hands[0]):backs(3);
      context=done?`<div class="classic-meters">${pill('Máy',score(g.scores[1]))}${pill('Bạn',score(g.scores[0]))}</div>`:'<div class="classic-empty">Ba lá đã chia · Chờ lật</div>';
      actions=act('reveal','Lật bài','gold',!active);
    }else if(g.id==='catte'){
      const cards=g.lead?[g.lead]:g.last;
      context=`<div class="classic-meters">${pill('Vòng',g.round+'/6')}${pill('Tùng bạn',g.taken[0])}${pill('Tùng máy',g.taken[1])}</div>`+
        (cards.length?faces(cards.map(x=>x.c)):'<div class="classic-empty">Chờ ra lá đầu</div>');
      own=hand(g.hands[0],active);
      const c=selected[0], beats=selected.length===1&&(!g.lead||(c%4===g.lead.c%4&&Cards.value(c)>Cards.value(g.lead.c)));
      actions=act('discard','Úp bài','secondary',!active||!g.lead||selected.length!==1)+act('play','Đánh bài','gold',!active||!beats);
    }else if(g.id==='maubinh'){
      const remaining=g.hands[0].filter(c=>!g.groups.flat().includes(c));
      opponent=done?'':`<div class="classic-empty">Máy đã xếp 13 lá · Chờ so chi</div>`;
      context=`<div class="classic-groups">${g.groups.map((cards,i)=>`<section class="classic-group">
        <div class="classic-group-head"><b>Chi ${['đầu','giữa','cuối'][i]} · ${cards.length}/${[3,5,5][i]}</b>
        ${done?`<span>${g.scores[i]>0?'Thắng':g.scores[i]<0?'Thua':'Hòa'}</span>`:act('return','Trả về','secondary',!cards.length,'data-i="'+i+'"')}</div>
        ${cards.length?faces(cards):'<span class="classic-empty">Chưa xếp</span>'}
        ${cards.length===[3,5,5][i]?`<small>${Cards.pokerLabel(cards)}</small>`:''}
        ${done?`<div class="classic-compare"><small>Máy · ${Cards.pokerLabel(g.botGroups[i])}</small>${faces(g.botGroups[i])}</div>`:act('group','Xếp vào chi này','secondary',!selected.length||cards.length+selected.length>[3,5,5][i],'data-i="'+i+'"')}
        </section>`).join('')}</div>`;
      own=done?'':hand(remaining,active);
      const complete=g.groups.every((a,i)=>a.length===[3,5,5][i]),valid=ClassicRules.binhValid(g.groups);
      if(complete&&!valid)message='Binh lủng · Xếp lại để chi sau không yếu hơn chi trước';
      actions=act('auto','Tự xếp','secondary',!active)+act('submit','So chi','gold',!active||!valid);
    }else if(g.id==='phom'){
      const yours=done?g.phomResult(0):{groups:g.melds[0]},theirs=done?g.phomResult(1):{groups:g.melds[1]};
      opponent=done?`<div class="classic-melds">${melds(theirs)}${faces(theirs.deadwood)}</div>`:backs(g.hands[1].length);
      context=`<div class="classic-meters">${pill('Nọc',g.deck.length+' lá')}${pill('Bạn đã đánh',g.throws[0]+'/4')}${pill('Máy đã đánh',g.throws[1]+'/4')}</div>
      <div class="classic-phom-center"><div><span class="classic-caption">Lá vừa đánh</span>${g.discard==null?'<div class="classic-empty">—</div>':faces([g.discard])}</div><div><span class="classic-caption">Phỏm của bạn</span><div class="classic-melds">${melds(yours)}</div></div></div>`;
      if(done){own=`<div class="classic-caption">Bài rác · ${yours.points} điểm / Máy: ${theirs.points} điểm</div>${faces(yours.deadwood)}`;}
      else own=hand(g.hands[0],active&&g.phase==='discard');
      actions=act('eat','Ăn bài','secondary',!active||!g.canEat(0))+act('draw','Bốc bài','secondary',!active||g.phase!=='draw')+act('discard','Đánh bài','gold',!active||g.phase!=='discard'||selected.length!==1);
      if(active&&!done)message=g.phase==='draw'?'Ăn lá hợp lệ hoặc bốc từ nọc':'Chọn một lá để đánh';
    }
    if(done&&settled!==g){settled=g;g.delta=g.winner===null?0:g.winner===0?g.stake:-g.stake;settle();}
    if(done){message=g.winner===null?'Hòa · '+g.notice:g.winner===0?'Bạn thắng · '+g.notice:'Máy thắng · '+g.notice;message+=' · '+signed(g.delta)+' xu';actions=act('new','Ván mới','gold')+button('home','Về sảnh','secondary');}
    else if(g.turn===1)message='Máy đang đánh…';
    main.innerHTML=`<section class="classic-cabinet"><header class="classic-heading"><div><h1>${name}</h1><small>Chơi với máy · ${money(g.stake)} xu ảo / ván</small></div><span class="classic-status ${active?'active':''}">${done?'Kết thúc':active?'Lượt bạn':'Lượt máy'}</span></header>
      <div class="classic-side"><div class="classic-caption">Máy${g.id==='maubinh'?'':' · '+g.hands[1].length+' lá'}</div>${opponent}</div>
      <div class="classic-center">${context}</div>
      <div class="classic-side"><div class="classic-caption">Bạn${g.id==='maubinh'?'':' · '+g.hands[0].length+' lá'}</div>${own}</div>
      <div class="classic-controls"><div class="classic-message" aria-live="polite">${message}</div><div class="classic-actions">${actions}</div></div></section>`;
    if(g.turn===1)schedule();
  }
  function schedule(){
    clearTimeout(botTimer);
    if(game!==owner||!owner||owner.turn!==1||document.hidden||dialog.open)return;
    const g=owner;
    botTimer=setTimeout(()=>{
      if(g!==game||g!==owner||g.turn!==1||document.hidden||dialog.open)return;
      if(g.bot()){sound(g.turn<0?(g.winner===0?'win':g.winner===1?'lose':'tap'):'card');render();}
    },profile.fast?140:480);
  }
  function globalStartClassic(id){if(profile.coins<profile.stake){pendingGame={id,replay:false,mode:'round',minimum:profile.stake,lastBet:null};return showGift();}return start(id);}
  function click(action,i){
    if(online)return clickOnline(action,i);
    const g=game;if(!g||!ClassicRules.has(g.id))return;
    if(action==='new')return globalStartClassic(g.id);
    if(g.turn!==0)return;
    let ok=false;
    if(action==='select'&&g.hands[0].includes(i)){
      if(g.id==='maubinh'&&g.groups.flat().includes(i))return;
      if(['catte','phom'].includes(g.id))selected=selected.includes(i)?[]:[i];
      else selected=selected.includes(i)?selected.filter(c=>c!==i):[...selected,i];
      sound('select');render();return;
    }
    if(g.id==='sam'){
      if(action==='hint'){selected=ClassicRules.samMoves(g.hands[0],g.table)[0]?.cards||[];sound('select');render();return;}
      if(action==='play')ok=g.samPlay(0,selected);
      if(action==='pass')ok=g.samPass(0);
    }else if(g.id==='bala'&&action==='reveal')ok=g.reveal();
    else if(g.id==='catte'&&selected.length===1){
      if(action==='play'||action==='discard')ok=g.catPlay(0,selected[0],action==='discard');
    }else if(g.id==='maubinh'){
      if(action==='group')ok=g.putGroup(i,selected);
      if(action==='return')ok=g.returnGroup(i);
      if(action==='auto')ok=g.auto();
      if(action==='submit')ok=g.binhSubmit();
    }else if(g.id==='phom'){
      if(action==='eat'||action==='draw')ok=g.phomDraw(0,action==='eat');
      if(action==='discard'&&selected.length===1)ok=g.phomDiscard(0,selected[0]);
    }
    if(!ok){notify('Thao tác chưa hợp lệ');return;}
    selected=[];sound(g.turn<0?(g.winner===0?'win':g.winner===1?'lose':'tap'):'card');render();
  }
  function renderOnline(packet=false){
    const g=game;if(!g||!online||!ClassicRules.has(g.id))return;
    clearTimeout(botTimer);owner=null;
    const key=online.code+':'+online.round;
    if(key!==roomKey){roomKey=key;roomGroups=[[],[],[]];selected=[];lastOnlineRound=-1;lastRoomRevision=null;}
    if(packet){roomUntil=Date.now()+Math.max(0,Math.min(Rooms.turnTime,Number(online.remaining)||0));selected=[];}
    if(packet&&g.turn>=0&&lastRoomRevision!==null&&lastRoomRevision!==online.revision)sound(g.turn===0?'turn':'card');
    if(packet)lastRoomRevision=online.revision;
    const done=g.turn===-1, active=g.turn===0, name=games[g.id][0], who=i=>i===0?'Bạn':safe(memberAt(i).name);
    const title=done?'Kết thúc':active?'Lượt bạn':'Lượt '+who(g.turn);
    let context='', own='', actions='', message=active?config[g.id].hint:'Chờ '+who(g.turn)+'…';
    const roster=g.hands.slice(1).map((h,i)=>{
      const seat=i+1,m=memberAt(seat), info=g.id==='bala'&&done?score(g.scores[seat]):g.id==='maubinh'?(g.submitted[seat]?'Đã xếp':'Đang xếp'):g.id==='catte'&&!g.active.includes(seat)?'Đã bị loại':h.length+' lá';
      return `<section class="classic-seat ${g.turn===seat?'current':''}" data-seat="${seat}"><div class="classic-person">${mascot(Number(m.avatar))}<div><b>${who(seat)}</b><small>${info} · ${signed(m.score)} xu phòng</small></div></div>${g.id==='maubinh'&&done?'':faces(h.slice(0,13))}${done?`<strong class="${g.deltas[seat]>=0?'plus':'minus'}">${signed(g.deltas[seat])} xu</strong>`:''}</section>`;
    }).join('');
    if(g.id==='sam'){
      context=g.table?`<div class="classic-caption">${who(g.owner)} · ${safe(g.table.type)}</div>${faces(g.table.cards)}`:'<div class="classic-empty">Vòng mới · Ra bài trước</div>';
      own=hand(g.hands[0],active);
      const valid=ClassicRules.samBeats(ClassicRules.samCombo(selected),g.table);
      actions=act('hint','Gợi ý','secondary',!active)+act('pass','Bỏ lượt','secondary',!active||!g.table)+act('play','Đánh'+(selected.length?' ('+selected.length+')':''),'gold',!active||!valid);
    }else if(g.id==='bala'){
      own=faces(g.hands[0]);
      context=done?`<div class="classic-meters">${g.scores.map((s,i)=>pill(who(i),score(s))).join('')}</div>`:`<div class="classic-meters">${g.revealed.map((s,i)=>pill(who(i),s?'Đã lật':'Chờ lật')).join('')}</div>`;
      actions=act('reveal','Lật bài','gold',!active);
    }else if(g.id==='catte'){
      context=`<div class="classic-meters">${pill('Vòng',g.round+'/6')}${g.taken.map((x,i)=>pill(who(i),x+' tùng')).join('')}</div><div class="classic-trick">${g.trick.map(x=>`<div><span>${who(x.i)}</span>${faces([x.c])}</div>`).join('')}</div>`;
      own=hand(g.hands[0],active);
      const c=selected[0],beats=selected.length===1&&(!g.lead||(c%4===g.lead.c%4&&Cards.value(c)>Cards.value(g.best.c)));
      actions=act('discard','Úp bài','secondary',!active||!g.lead||selected.length!==1)+act('play','Đánh bài','gold',!active||!beats);
    }else if(g.id==='maubinh'){
      const mine=g.groups[0]||roomGroups;
      const remaining=g.hands[0].filter(c=>!mine.flat().includes(c));
      context=`<div class="classic-groups">${mine.map((cs,i)=>`<section class="classic-group"><div class="classic-group-head"><b>Chi ${['đầu','giữa','cuối'][i]} · ${cs.length}/${[3,5,5][i]}</b>${!done&&!g.submitted[0]?act('return','Trả về','secondary',!cs.length,'data-i="'+i+'"'):''}</div>${cs.length?faces(cs):'<span class="classic-empty">Chưa xếp</span>'}${cs.length===[3,5,5][i]?`<small>${Cards.pokerLabel(cs)}</small>`:''}${done?g.groups.slice(1).map((gs,j)=>`<div class="classic-compare"><small>${who(j+1)} · ${Cards.pokerLabel(gs[i])}</small>${faces(gs[i])}</div>`).join(''):g.submitted[0]?'':act('group','Xếp vào chi','secondary',!selected.length||cs.length+selected.length>[3,5,5][i],'data-i="'+i+'"')}</section>`).join('')}</div>`;
      own=done?'':hand(remaining,!g.submitted[0]);
      if(!g.submitted[0]&&mine.every((cs,i)=>cs.length===[3,5,5][i])&&!ClassicRules.binhValid(mine))message='Binh lủng · Hãy xếp lại';
      actions=act('auto','Tự xếp','secondary',g.submitted[0])+act('submit','So chi','gold',!active||g.submitted[0]||!ClassicRules.binhValid(mine));
    }else if(g.id==='phom'){
      context=`<div class="classic-meters">${pill('Nọc',g.deckCount+' lá')}${g.throws.map((x,i)=>pill(who(i),x+'/4')).join('')}</div><div class="classic-phom-center"><div><span class="classic-caption">Lá vừa đánh</span>${g.discard==null?'<span>—</span>':faces([g.discard])}</div><div><span class="classic-caption">Phỏm của bạn</span><div class="classic-melds">${melds({groups:done?g.results[0].groups:g.melds[0]})}</div></div></div>`;
      own=done?`<div class="classic-caption">Bài rác · ${g.results[0].points} điểm</div>${faces(g.results[0].deadwood)}`:hand(g.hands[0],active&&g.phase==='discard');
      actions=act('eat','Ăn bài','secondary',!active||!g.canEat)+act('draw','Bốc bài','secondary',!active||g.phase!=='draw')+act('discard','Đánh bài','gold',!active||g.phase!=='discard'||selected.length!==1);
    }
    if(done){message=(g.deltas[0]>0?'Bạn thắng':g.deltas[0]<0?'Bạn thua':'Hòa')+' · '+g.notice+' · '+signed(g.deltas[0])+' xu phòng';actions=rematchActions();if(packet&&lastOnlineRound!==online.round){lastOnlineRound=online.round;sound(g.deltas[0]>0?'win':g.deltas[0]<0?'lose':'tap');}}
    main.className='classic-room classic-online '+g.id;
    main.innerHTML=`<section class="classic-cabinet"><header class="classic-heading"><div><h1>${name}</h1><small>Phòng ${online.code} · ${money(g.stake)} xu phòng · Ván ${online.round}</small></div><div class="classic-status ${active?'active':''}">${title}${done?'':' <time class="clock"></time>'}</div></header>
    <div class="classic-roster">${roster}</div><div class="classic-center">${context}</div><div class="classic-side classic-self" data-seat="0"><div class="classic-caption">Bạn · ${signed(memberAt(0).score)} xu phòng · ${g.hands[0].length} lá</div>${own}</div>
    <div class="classic-controls"><div class="classic-message" aria-live="polite">${safe(message)}</div><div class="classic-actions actions">${actions}</div></div></section>`;
    if(!done)startClock(roomUntil);
  }
  function clickOnline(action,i){
    const g=game;if(!g||g.turn<0)return;
    const active=g.turn===0, arrange=g.id==='maubinh'&&!g.submitted[0];
    if(action==='select'&&(active||arrange)&&g.hands[0].includes(i)){
      if(arrange&&roomGroups.flat().includes(i))return;
      if(['catte','phom'].includes(g.id))selected=selected.includes(i)?[]:[i];
      else selected=selected.includes(i)?selected.filter(c=>c!==i):[...selected,i];
      sound('select');return renderOnline();
    }
    if(arrange){
      if(action==='auto'){roomGroups=ClassicRules.binhArrange(g.hands[0])||[[],[],[]];selected=[];return renderOnline();}
      if(action==='return'&&[0,1,2].includes(i)){roomGroups[i]=[];selected=[];return renderOnline();}
      if(action==='group'&&[0,1,2].includes(i)&&selected.length&&roomGroups[i].length+selected.length<=[3,5,5][i]){roomGroups[i].push(...selected);selected=[];return renderOnline();}
    }
    if(!active)return;
    if(action==='hint'&&g.id==='sam'){selected=ClassicRules.samMoves(g.hands[0],g.table)[0]?.cards||[];return renderOnline();}
    if(action==='submit'&&arrange)return roomAction('move',{action,groups:roomGroups});
    if(g.id==='sam'&&['play','pass'].includes(action))return roomAction('move',{action,hand:selected});
    if(g.id==='bala'&&action==='reveal')return roomAction('move',{action});
    if(g.id==='catte'&&['play','discard'].includes(action))return roomAction('move',{action,c:selected[0]});
    if(g.id==='phom'&&['eat','draw','discard'].includes(action))return roomAction('move',{action,c:selected[0]});
  }
  return {start,render,renderOnline,schedule,click,stop};

})();
