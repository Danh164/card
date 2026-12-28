'use strict';

const classicTable = (() => {
  let selected = [], botTimer, owner;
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
  function stop(){clearTimeout(botTimer);owner=null;selected=[];}
  function start(id){
    stop();tableFX.stop();clearSoloClock();clearTimeout(timer);faceDown.clear();selection=[];
    if(dialog.open)dialog.close();
    game=new ClassicRules.Game(id);owner=game;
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
    if(done){message=g.winner===null?'Hòa · '+g.notice:g.winner===0?'Bạn thắng · '+g.notice:'Máy thắng · '+g.notice;actions=act('new','Ván mới','gold')+button('home','Về sảnh','secondary');}
    else if(g.turn===1)message='Máy đang đánh…';
    main.innerHTML=`<section class="classic-cabinet"><header class="classic-heading"><div><h1>${name}</h1><small>Chơi luyện tập · Không dùng xu</small></div><span class="classic-status ${active?'active':''}">${done?'Kết thúc':active?'Lượt bạn':'Lượt máy'}</span></header>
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
  function click(action,i){
    const g=game;if(!g||!ClassicRules.has(g.id))return;
    if(action==='new')return start(g.id);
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
  return {start,render,schedule,click,stop};
})();
