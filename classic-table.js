'use strict';

const classicTable = (() => {
  let selected = [], botTimer, owner, roomKey, binhDrafts, roomUntil=0, lastOnlineRound=-1, lastRoomRevision=null, settled=null, localRound=0, localFirst=0;
  let reviewStage=-1,reviewAuto=true,reviewTimer=null,reviewPaid=false,handSort='rank',hintIndex=0;
  let samAnchor, samOffers=[], samCacheKey='', samOptions=[], samHints=null, samCueKey=null,samCueCount=0,samCueReporter=null,samCueDone=false;
  const chiNames=['Chi đầu','Chi giữa','Chi cuối'];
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
  let baDraft;
  function resetSam(all=false){
    samAnchor=undefined;samOffers=[];samHints=null;hintIndex=0;
    if(all){samCacheKey='';samOptions=[];}
  }
  function samLegal(){
    if(game?.id!=='sam'||game.turn!==0||game.samPhase!=='play')return [];
    const key=game.hands[0].join()+':'+JSON.stringify(game.table);
    if(key!==samCacheKey){samCacheKey=key;samOptions=ClassicRules.samMoves(game.hands[0],game.table);samHints=null;hintIndex=0;}
    return samOptions;
  }
  const samLabel=m=>{
    const low=Cards.ranks[Cards.rank(m.cards[0])],high=Cards.ranks[m.high];
    if(m.n===1)return 'Lẻ '+high+Cards.suits[m.cards[0]%4];
    return m.type+' '+(low===high?high:low+'–'+high);
  };
  function samChoices(guide){
    samOffers=guide.choices;
    if(!samOffers.length)return '';
    return '<div class="sam-choices"><span>Ghép bài</span><div class="combinations" role="group" aria-label="Gợi ý ghép bài Sâm">'+samOffers.map((m,i)=>'<button data-do="classic-complete" data-i="'+i+'">'+safe(samLabel(m))+(['Đôi','Sám'].includes(m.type)?' '+m.cards.map(c=>Cards.suits[c%4]).join(''):'')+'</button>').join('')+'</div></div>';
  }
  function stop(){
    resetSam(true);samCueKey=null;samCueCount=0;samCueReporter=null;samCueDone=false;
    clearTimeout(botTimer);clearTimeout(reviewTimer);reviewTimer=null;reviewStage=-1;reviewAuto=true;reviewPaid=false;handSort='rank';hintIndex=0;botTimer=null;owner=null;selected=[];roomKey=null;
    baDraft=null;binhDrafts=null;lastOnlineRound=-1;lastRoomRevision=null;settled=null;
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
  function hand(h,enabled,guide=null){
    h=Cards.arrangeHand(h,handSort);
    return `<div class="classic-cards classic-hand own" data-fx-zone="0" style="--n:${h.length}">${h.map(c=>{
      const picked=selected.includes(c),possible=guide?.next.has(c),alternate=guide?.alternatives.has(c);
      const hintClass=!guide||picked?'':alternate?'playable':possible?(selected.length?'complement':'playable'):'muted';
      return card(c,true,{classic:true,selected:picked,disabled:!enabled,hintClass:guide?.samMark?guide.samMark(c,hintClass):hintClass});
    }).join('')}</div>`;
  }
  const pill=(label,value)=>`<div class="classic-pill"><small>${label}</small><b>${value}</b></div>`;
  function syncSolo(redraw=true){
    if(!owner)return;
    game=owner.view(0,owner.deltas[0]);
    if(owner.turn<0&&settled!==owner){
      settled=owner;settle();
    }
    if(redraw)render(true);
  }
  function schedule(){
    scheduleReview();
    if(online||!owner||owner.turn<=0||dialog.open||document.hidden){clearTimeout(botTimer);botTimer=null;return;}
    if(botTimer!=null)return;
    const current=owner;
    botTimer=setTimeout(()=>{
      botTimer=null;
      if(current!==owner||online||current.turn<=0||dialog.open||document.hidden)return;
      if(!current.bot())return;
      syncSolo();
    },Math.max(profile.fast?210:current.id==='catte'&&current.round>=5?1250:650,tableFX.remaining()+90));
  }
  function nextSolo(id){
    const minimum=ClassicRoom.soloMinimum(id,profile.stake);
    if(profile.coins<minimum){pendingGame={id,replay:true,mode:'round',minimum,lastBet:null};return showGift();}
    return start(id,true);
  }
  function render(changed=false){if(online)return renderTable(false,changed);renderTable(changed);schedule();}
  function renderOnline(packet=false){return renderTable(packet);}
  function click(action,i){
    if(action.startsWith('review-')&&game?.id==='maubinh'&&game.turn===-1){
      if(action==='review-next')return advanceReview(1);
      if(action==='review-skip')return advanceReview(3);
      if(action==='review-prev')return advanceReview(-1);
      if(action==='review-toggle'){reviewAuto=!reviewAuto;clearTimeout(reviewTimer);reviewTimer=null;return renderTable();}
      if(action==='review-replay'){reviewStage=0;reviewAuto=false;return renderTable();}
    }
    if(!online&&action==='new'&&game?.turn===-1)return nextSolo(game.id);
    return clickShared(action,i);
  }
  function sendMove(data){
    if(online)return roomAction('move',data);
    if(!owner||!owner.move(0,data)){notify('Thao tác chưa hợp lệ');return;}
    selected=[];resetSam();syncSolo();
  }
  function botMember(i){
    const name=i===0?'Bạn':i<4?['Mèo Cam','Gấu Trúc','Cáo Đỏ','Thỏ Trắng'][((profile.avatar||0)+i)%4]:['Sói Bạc','Hổ Vàng'][i-4];
    return {name,avatar:((profile.avatar||0)+i)%4,score:0};
  }
  function advanceReview(step){
    clearTimeout(reviewTimer);reviewTimer=null;
    const next=Math.max(0,Math.min(3,reviewStage+step));
    if(next===reviewStage)return;
    reviewStage=next;
    if(step<0)reviewAuto=false;
    if(next<3)sound('flip');
    renderTable(false,true);
  }
  function scheduleReview(){
    if(reviewTimer!=null||reviewStage<0||reviewStage>=3||!reviewAuto||game?.id!=='maubinh'||game.turn!==-1||document.hidden||dialog.open)return;
    const key=roomKey;
    reviewTimer=setTimeout(()=>{
      reviewTimer=null;
      if(key!==roomKey||!reviewAuto||document.hidden||dialog.open)return;
      advanceReview(1);
    },profile.fast?1050:2300);
  }
  document.addEventListener?.('visibilitychange',()=>{if(!document.hidden)scheduleReview();});
  const chip=(n)=>`<strong class="classic-delta ${n>=0?'plus':'minus'}">${signed(n)} xu</strong>`;
  function suggestedGroups(hand) {
    return ClassicRules.binhArrange(hand).map(row => row.sort((a,b)=>Cards.value(b)-Cards.value(a)));
  }
  function binhEditor(groups, locked, info) {
    const rows = groups.map((cs,k)=>{
      const weak = info.weak[k];
      const [type, high] = Cards.evaluate(cs);
      const cards = cs.map(c=>{
        const highlight = type===0 ? Cards.value(c)===high : [4,5,6,8].includes(type) ||
          cs.some(other=>other!==c && Cards.value(other)===Cards.value(c));
        return card(c,true,{classic:true,compact:true,selected:selected.includes(c),
          disabled:locked,hintClass:highlight?'binh-match':''});
      }).join('');
      return `<section class="arrange-row${weak?' weak':''}" aria-label="${chiNames[k]}">
        <div class="arrange-cards" data-fx-zone="${k?'chi'+k:'0'}">${cards}</div>
        <div class="arrange-label"><span>${chiNames[k]}</span><b>${info.labels[k]}</b></div>
      </section>`;
    });
    return `<div class="binh-editor">${rows.join('')}
      <div class="arrange-side">${locked ? '<b>Đã xếp xong</b>' : BinhEditor.tabs(binhDrafts,info.warning)}</div>
    </div>`;
  }
  function binhRows(g,i){
    return `<div class="binh-rows" data-review-seat="${i}">${g.groups[i].map((cs,k)=>{
      const opened=k<=reviewStage,now=k===reviewStage,delta=g.chiDeltas[k][i];
      const duel=i&&opened?Cards.compare(Cards.evaluate(g.groups[0][k]),Cards.evaluate(cs)):0;
      return `<div class="binh-row ${opened?'opened':'sealed'} ${now?'current-chi':''}" data-chi="${k}"><div class="binh-line"><span>${chiNames[k]}</span>${opened?chip(delta):'<small>Úp</small>'}</div>${faces(opened?cs:cs.map(()=>null),'binh'+i+'-'+k)}${opened?`<small class="binh-type">${Cards.pokerLabel(cs)}${i&&now?` <span class="${duel>0?'plus':duel<0?'minus':''}">· ${duel>0?'Bạn thắng':duel<0?'Bạn thua':'Hòa'}</span>`:''}</small>`:''}</div>`;
    }).join('')}</div>`;
  }
  let catteRound=0;
  function catteStatus(g,i) {
    const out=!g.active.includes(i);
    const count=g.history.filter(r=>r.round<=4&&r.winner===i).length;
    if(CatteReview.atRisk(g,i))return '<span class="catte-state catte-risk">Cần tùng</span>';
    const text=out?'Gục':count?count+' tùng':'Chưa có tùng';
    return `<span class="catte-state ${out?'out':count?'qualified':'waiting-tung'}">${text}</span>`;
  }
  function catteFinal(g,who) {
    const last=g.history.at(-1);
    const done=g.turn===-1;
    const title=done?who(g.winners[0])+' thắng ván'
      :g.best?who(g.best.i)+' đang dẫn · '+Cards.ranks[Cards.rank(g.best.c)]+Cards.suits[g.best.c%4]
      :who(g.turn)+' ra lá đầu';
    const seats=g.active.slice().sort((a,b)=>a-b);
    const columns=seats.map(i=>{
      const plays=[5,6].map(round=>{
        const result=g.history.find(r=>r.round===round);
        const current=!result&&g.round===round;
        const entry=(result?.plays||(current?g.trick:[])).find(p=>p.i===i);
        const winner=result?.winner===i;
        const leading=current&&g.best?.i===i;
        const turn=current&&g.turn===i;
        const value=entry?.c??entry?.shown??null;
        const label=winner?(round===6?'Thắng ván':'Thắng V5'):leading?'Đang dẫn':
          !entry?(turn?'Đến lượt':'Chờ'):entry.c===null?'Bỏ':'Bị chặn';
        return `<div class="duel-play ${winner?'won-trick':entry?.c===null?'duel-dropped':leading?'leading':turn?'next-play':''}">
          <small>Vòng ${round}</small>
          <div data-fx-zone="duel-${i}-${round}">${card(value,false,{compact:true})}</div>
          <b>${label}</b></div>`;
      }).join('');
      return `<div class="duel-seat"><strong>${who(i)}</strong>${plays}</div>`;
    }).join('');
    return `<div class="catte-round-status" aria-live="polite"><small>${done?'Kết quả':'Vòng '+g.round+' · '+(g.round===5?'Trưng bài':'Lá quyết định')}</small><b>${title}</b></div>
      <div class="catte-duel">${columns}</div>
      ${last?.round===5?`<small class="classic-caption">${who(last.winner)} thắng vòng 5, dẫn vòng 6</small>`:''}`;
  }
  function catteTrail(g,i){
    const rounds=g.turn<0?g.history.length:6;
    return `<div class="catte-trail" aria-label="Bài qua từng vòng" style="--rounds:${rounds}">${Array.from({length:rounds},(_,j)=>{
      const r=j+1,done=g.history.find(x=>x.round===r),entry=(done?.plays||(r===g.round?g.trick:[])).find(x=>x.i===i);
      const label=entry?(entry.c===null?'Úp bài':'Đánh ngửa'):'Chưa đánh';
      return `<div class="catte-slot ${done?.winner===i?'tung':''} ${r===g.round?'now':''}" title="Vòng ${r}: ${label}"><small>${r}${done?.winner===i?' ✓':''}</small>${entry?faces([entry.c],'trick'+i+'-'+r):'<span class="catte-empty">–</span>'}</div>`;
    }).join('')}</div>`;
  }
  const phomLabel=c=>Cards.ranks[Cards.rank(c)]+Cards.suits[c%4];
  const phomOptions=g=>g.turn===0&&g.phase==='draw'&&g.canEat?ClassicRules.phomOptions(g.hands[0],g.discard):[];
  function phomTrail(g,i,who){
    const cards=g.discardHistory[i].map(e=>{
      const eaten=e.eaten!==null;
      const title=eaten?'Đã ăn · '+who(e.eaten):'Bài đã đánh';
      return `<span class="${eaten?'eaten':e.c===g.discard&&g.phase==='draw'?'phom-source':''}" title="${title}">${card(e.c)}${eaten?'<i>Ăn</i>':''}</span>`;
    });
    return `<div class="phom-trail" aria-label="Bài đã đánh">${cards.join('')||'<small>Chưa đánh</small>'}</div>`;
  }
  function phomRoute(g,who,animate){
    if(g.turn<0||(g.phase!=='draw'&&g.discard!==null))return '';
    const draw=g.phase==='draw',last=g.melds[g.turn].at(-1);
    let source=g.discardOwner,c=g.discard;
    if(!draw){
      // The public ledger and exposed meld identify the source even after the pile clears.
      source=g.discardHistory.findIndex(h=>h.at(-1)?.eaten===g.turn&&last?.includes(h.at(-1).c));
      c=source<0?null:g.discardHistory[source].at(-1).c;
    }
    if(c==null)return '';
    return `<div class="phom-route ${animate?'arrived':''}" data-from="${source}" data-to="${g.turn}">
      <span><small>Vừa đánh</small><b>${who(source)}</b></span>${faces([c],'pile')}<i aria-hidden="true">→</i>
      <span><small>${draw?'Đến lượt':'Đã ăn'}</small><b>${who(g.turn)}</b></span></div>`;
  }
  function phomChoices(g,options,picked){
    const multi=options.length>1;
    const choices=options.map((cs,i)=>{
      const r=ClassicRules.phomPreview(g.hands[0].filter(c=>!cs.includes(c)));
      const score=r.discard===null?'Ù ngay':'Đánh '+phomLabel(r.discard)+' · '+(r.points?r.points+' điểm rác':'Ù');
      const label=Cards.rank(cs[0])===Cards.rank(cs[1])?'Cùng số':'Dây';
      const cards=cs.map(c=>card(c,false,{compact:true,hintClass:c===g.discard?'phom-incoming':''})).join('');
      const inner=`<span class="phom-option-cards" style="--size:${cs.length}">${cards}</span><small>${score}</small>`;
      return multi?`<button class="phom-option" data-do="classic-phom-choice" data-i="${i}" aria-pressed="${picked===cs}" aria-label="${label} ${cs.map(phomLabel).join(' ')}. ${score}">${inner}</button>`:`<div class="phom-option">${inner}</div>`;
    });
    return `<div class="phom-choices" role="group" aria-label="Chọn phỏm để ăn">${choices.join('')}</div>`;
  }
  function phomCenter(g,who,options,picked,animate){
    const done=g.turn<0,open=done?g.results[0].groups:g.melds[0];
    const preview=g.turn===0&&g.phase==='discard'&&selected.length===1?ClassicRules.phomPreview(g.hands[0],selected[0]):null;
    const meters=`<div class="classic-meters">${pill('Nọc',g.deckCount+' lá')}${g.throws.map((x,i)=>pill(who(i),x+'/4')).join('')}</div>`;
    const melds=open.length?`<div class="phom-open"><small>Phỏm của bạn</small><div class="classic-melds">${open.map(cs=>faces(cs)).join('')}</div></div>`:'';
    let action='';
    if(options.length)action=phomChoices(g,options,picked);
    if(preview){
      const count=open.length+preview.groups.length;
      const status=preview.points?(count?count+' phỏm':'Móm')+' · '+preview.points+' điểm rác':'Ù';
      action=`<div class="phom-preview" role="status"><small>Nếu đánh ${phomLabel(preview.discard)}</small><b>${status}</b>
        <div class="classic-melds">${preview.groups.map(cs=>faces(cs)).join('')}${preview.deadwood.length?`<div class="phom-deadwood" aria-label="Bài rác">${faces(preview.deadwood)}</div>`:''}</div></div>`;
    }
    if(!action&&!done&&g.phase==='discard')action=`<span class="classic-caption">${g.turn===0?'Chọn một lá để xem điểm rác':who(g.turn)+' đang chọn bài'}</span>`;
    return meters+phomRoute(g,who,animate)+action+melds;
  }
  function samSpecial(g,who,done){
    const has=g.samChops.length||g.samRots.length||g.reporter!==null||g.den!==null;
    if(!has&&!done)return '';
    const last=g.samChops.at(-1),rate=ClassicRoom.samRates;
    const status=!has?'':g.reportResult?'Báo Sâm '+(g.reportResult==='win'?'thành công':'bị chặn'):g.den!==null?who(g.den)+' đền làng':last?who(last.to)+' chặt heo '+Cards.ranks[Cards.rank(last.c)]+Cards.suits[last.c%4]:g.reporter!==null?who(g.reporter)+' báo Sâm':'';
    const rows=[['Tiền lá',g.samBase],['Báo Sâm',g.samReport],['Đền làng',g.samDenDeltas],['Chặt heo',g.samChopDeltas],['Thối heo',g.samRotDeltas]];
    const lines=rows.map(([label,a])=>pill(label,signed(a[0])+' xu')).join('');
    return `<div class="sam-special">${has?`<b>${safe(status)}</b>`:''}<div class="classic-meters">${done?lines:last?pill('Tiền chặt',signed(g.samChopDeltas[0])+' xu'):pill('Báo Sâm',rate.report+' mức/ghế')}</div><button class="sam-detail" data-do="classic-sam-detail">Chi tiết xu</button></div>`;
  }
  function samDetail(g){
    const who=i=>i===0?'Bạn':safe((online?memberAt:botMember)(i).name);
    const ledger=[['Tiền lá',g.samBase],['Báo Sâm',g.samReport],['Đền làng',g.samDenDeltas],['Chặt heo',g.samChopDeltas],['Thối heo',g.samRotDeltas]];
    const events=(title,es)=>es.length?`<div class="tien-chop-log"><h3>${title}</h3>${es.map(e=>`<div><span>${who(e.to)} nhận từ ${who(e.from)}<small>Heo ${Cards.suits[e.c%4]}</small></span><b>+${money(e.amount)} xu</b></div>`).join('')}</div>`:'';
    popup('Chi tiết xu Sâm',ledger.map(([label,a])=>`<div class="tien-chop-log"><h3>${label}</h3>${a.map((n,i)=>`<div><span>${who(i)}</span><b>${signed(n)} xu</b></div>`).join('')}</div>`).join('')+events('Lịch sử chặt heo',g.samChops)+events('Lịch sử thối heo',g.samRots),'');
  }
  function samCues(g,key,initial){
    if(g.id!=='sam')return;
    SamGuide.mount(main);
    if(samCueKey!==key||initial){samCueKey=key;samCueCount=g.samChops.length;samCueReporter=g.reporter;samCueDone=g.turn<0;return;}
    if(g.samChops.length>samCueCount){sound('tien-chop-3');samCueCount=g.samChops.length;}
    if(g.reporter!==null&&samCueReporter===null)sound('sam-report');
    samCueReporter=g.reporter;
    if(g.turn<0&&!samCueDone){samCueDone=true;if(g.reportResult)sound(g.reportResult==='win'?'sam-report-win':'sam-report-fail');else if(g.den!==null)sound('sam-penalty');else if(g.samRots.length)sound('sam-penalty');}
  }
  function renderTable(packet=false,localAnimation=false){
    const g=game;if(!g||!ClassicRules.has(g.id))return;
    const live=!!online, member=live?memberAt:botMember, currentRound=live?online.round:localRound;
    if(live){clearTimeout(botTimer);botTimer=null;owner=null;}
    const key=live?online.code+':'+online.round:'bot:'+g.id+':'+localRound;
    const initial=key!==roomKey;
    const animate=localAnimation||((initial||packet)&&!online?.resumed);
    const before=animate?tableFX.capture(initial):(tableFX.stop(),undefined);
    if(initial){resetSam(true);clearTimeout(reviewTimer);reviewTimer=null;reviewStage=-1;reviewAuto=true;reviewPaid=false;hintIndex=0;roomKey=key;binhDrafts=null;selected=[];lastOnlineRound=-1;lastRoomRevision=null;}
    if(packet&&live){resetSam();roomUntil=Date.now()+Math.max(0,Math.min(Rooms.turnTime,Number(online.remaining)||0));if(g.id!=='maubinh'||g.submitted[0])selected=[];}
    if(packet&&live)lastRoomRevision=online.revision;
    const done=g.turn===-1, active=g.turn===0, name=games[g.id][0], who=i=>i===0?'Bạn':safe(member(i).name);
    const review=g.id==='maubinh'&&done;
    if(review&&reviewStage<0){if(online?.resumed){reviewStage=3;reviewPaid=true;}else{reviewStage=0;sound('flip');}}
    const showing=review&&reviewStage<3;
    const reviewSubtotal=review?g.chiDeltas.slice(0,Math.min(reviewStage+1,3)).reduce((v,x)=>v+x[0],0):0;
    const title=g.id==='sam'&&g.samPhase==='declare'?'Báo Sâm':showing?'So '+chiNames[reviewStage].toLowerCase():done?'Kết thúc':active?'Lượt bạn':'Lượt '+who(g.turn);
    let context='', own='', actions='', showdown='', message=done?'':active?config[g.id].hint:'Chờ '+who(g.turn)+'…';
    const finalCatte=g.id==='catte'&&g.round>=5;
    if (g.id==='bala' && (initial || !baDraft || (live && packet && online.resumed && active && baDraft.pending))) baDraft=BaLa.create();
    const ba=g.id==='bala'?BaLa.layout(g,baDraft,who,member,faces,chip):null;
    const roster=ba?ba.roster:g.hands.slice(1).map((h,i)=>{
      const seat=i+1,m=member(seat),info=g.id==='maubinh'?(g.submitted[seat]?'Đã xếp':'Đang xếp'):g.id==='catte'?catteStatus(g,seat):g.id==='sam'&&g.reporter===seat?'Báo Sâm':g.id==='sam'&&g.den===seat?'Đền làng':g.id==='sam'&&g.passed.includes(seat)?'Bỏ lượt':g.id==='sam'&&h.length===1?'Báo 1 lá':g.id==='phom'&&done?(g.results[seat].groups.length?g.results[seat].points+' điểm':'Móm') : h.length+' lá';
      const display=done?h:h.slice(0,5);
      const cards=finalCatte?'':review?binhRows(g,seat):faces(display,String(seat));
      const trail=g.id==='catte'?(finalCatte?'':catteTrail(g,seat)):g.id==='phom'?phomTrail(g,seat,who)+((done?g.results[seat].groups:g.melds[seat]).length?`<div class="phom-public-melds">${(done?g.results[seat].groups:g.melds[seat]).map(cs=>faces(cs)).join('')}</div>`:''):'';
      const delta=review?g.chiDeltas.slice(0,Math.min(reviewStage+1,3)).reduce((v,x)=>v+x[seat],0):g.deltas[seat];
      return `<section class="classic-seat ${g.turn===seat?'current':''}" data-pos="${seat}"><div class="seat ${g.turn===seat?'current':''}" data-seat="${seat}">${mascot(Number(m.avatar))}<span><b class="seat-name">${who(seat)}</b><small>${info}</small></span></div>${cards}${trail}${done?chip(delta):live?`<small class="classic-running">${signed(m.score)} xu phòng</small>`:''}</section>`;
    }).join('');
    if(g.id==='sam'){
      const declaring=g.samPhase==='declare';
      context=declaring?`<div class="sam-special sam-declare"><b>Báo Sâm?</b><small>${who(g.turn)} đang quyết định · ${g.declined.length}/${g.hands.length} bỏ báo</small><strong>${ClassicRoom.samRates.report} mức mỗi đối thủ</strong><small>Thắng nếu đánh hết mà không bị chặn. Bị chặn phải đền báo Sâm.</small></div>`:g.table?`<div class="classic-caption">${who(g.owner)} · ${safe(g.table.type)}</div>${faces(g.table.cards,'pile')}`:'<div class="classic-empty">Vòng mới · Ra bài trước</div>';
      if(!declaring)context+=samSpecial(g,who,done);
      const moves=samLegal(),guide=ClassicRules.samGuide(moves,g.table,selected,samAnchor),valid=!!guide.exact;
      const watch=SamGuide.assess(g,moves);
      const risk=watch&&guide.exact?.n===1&&watch.risky.includes(selected[0]);
      if(watch){
        guide.samMark=SamGuide.mark(watch,selected);
        context=SamGuide.banner(watch,who,risk)+context;
      }
      own=(active&&!declaring?samChoices(guide):'')+hand(g.hands[0],active&&!declaring,active&&!declaring?guide:null);
      if(declaring){
        message=active?'Bạn có muốn báo Sâm trước khi đánh?':'Chờ '+who(g.turn)+' quyết định báo Sâm…';
        actions=act('sort','Xếp bài')+act('decline','Không báo','secondary',!active)+act('report','Báo Sâm','gold',!active);
      }else{
        if(active){
          if(!moves.length)message='Không có bài chặn · Bỏ lượt để tiếp tục';
          else if(valid)message=samLabel(guide.exact)+' · '+selected.length+' lá · Có thể đánh';
          else if(guide.choices.length)message='Chọn cách ghép bài hoặc lá đang sáng';
          else if(selected.length)message=g.table?'Bộ này không chặn được':'Các lá này không ghép được';
          else message=g.table?'Chọn lá sáng để chặn hoặc bấm Gợi ý':'Chọn một lá để xem cách ghép bộ';
          if(risk)message=samLabel(guide.exact)+' · Có nguy cơ đền làng';
          else if(watch&&valid&&guide.exact.n===1)message=samLabel(guide.exact)+' · Không đền làng';
        }
        if(g.passed.includes(0)&&!done)message='Bạn đã bỏ lượt · Chờ vòng mới';
        actions=act('hint','Gợi ý','secondary',!active)+act('sort','Xếp bài')+act('clear','Bỏ chọn','secondary',!selected.length)+act('pass','Bỏ lượt',watch?.pass?'secondary sam-pass-risk':'secondary',!active||!g.table,watch?.pass?'aria-description="Bỏ lượt có nguy cơ đền làng"':'')+
          act('play','Đánh'+(selected.length?' ('+selected.length+')':' bài'),risk?'gold sam-play-risk':'gold',!active||!valid);
      }
    }else if(ba){
      own=ba.own;
      context=ba.context;
      if(active)message=baDraft.pending?'Đang lật bài…':'Hé lá cuối để cả bàn cùng xem';
      actions=act('reveal','Lật cả bộ','gold',!active||baDraft.pending);
    }else if(g.id==='catte'){
      if(initial||(packet&&(active||done)))catteRound=0;
      const guide=CatteReview.guide(g);
      context=CatteReview.timeline(g,who,catteRound)+(finalCatte&&!catteRound
        ?catteFinal(g,who):CatteReview.panel(g,who,card,catteRound));
      if(finalCatte&&active&&g.hands[0].length===1)selected=g.hands[0].slice();
      own=(finalCatte?'':catteTrail(g,0))+(g.active.includes(0)?hand(g.hands[0],active,guide):'');
      const beats=selected.length===1&&CatteReview.legal(g,selected[0]);
      if(!g.active.includes(0))message='Bạn đã gục · Đang xem so bài';
      else if(active){
        if(catteRound)message='Lượt bạn · Chọn lá để trở lại bàn';
        else if(selected.length)message=beats?'Có thể đánh ngửa':finalCatte?'Không chặn được · Bỏ lá này':'Không chặn được · Có thể úp lá này';
        else if(!guide)message=finalCatte?'Chọn lá để trưng':'Bạn mở vòng · Chọn lá đánh ngửa';
        else if(guide.next.size)message=guide.next.size+' lá sáng có thể chặn · '+(finalCatte?'Có thể bỏ lá':'Có thể úp lá bất kỳ');
        else message='Không có lá chặn · '+(finalCatte?'Chọn một lá để bỏ':'Chọn một lá để úp');
      }
      actions=!g.active.includes(0)?'':(finalCatte?'':act('sort','Xếp bài'))+
        act('discard',finalCatte?'Bỏ lá':'Úp bài','secondary',!!catteRound||!active||!g.lead||selected.length!==1)+
        act('play',finalCatte?'Trưng bài':'Đánh ngửa','gold',!!catteRound||!beats);
    }else if(g.id==='maubinh'){
      if(review){
        const stage=Math.min(reviewStage,2),delta=g.chiDeltas[stage][0],total=g.chiDeltas.slice(0,stage+1).reduce((v,x)=>v+x[0],0);
        context=`<div class="binh-review-center"><div class="binh-stepper">${chiNames.map((n,k)=>`<span class="${k<=stage?'open':''} ${k===reviewStage?'live':''}">${n}</span>`).join('')}</div><small>${showing?'Đang so '+chiNames[stage].toLowerCase():'Tổng kết 3 chi'}</small><strong class="${(showing?delta:total)>=0?'plus':'minus'}">${signed(showing?delta:total)} xu</strong><small>${showing?'Tạm tính: '+signed(total)+' xu':'Mỗi chi đã được so với từng đối thủ'}</small></div>`;
        own=binhRows(g,0);
      }else{
        const locked=g.submitted[0];
        if(!locked&&!binhDrafts?.matches(g.hands[0])){
          binhDrafts=BinhEditor.create(suggestedGroups(g.hands[0]));
          selected=[];
        }
        const groups=locked?g.groups[0]:binhDrafts.groups;
        const info=BinhEditor.describe(groups);
        context=binhEditor(groups,locked,info);
        message=locked?'Đã xếp xong · Chờ người chơi khác'
          : info.warning?'Binh lủng · '+info.warning
          : selected.length?'Chọn lá thứ hai để đổi chỗ'
          : active?'Kéo thả hoặc chọn hai lá để đổi chỗ':'Có thể xếp bài trước khi đến lượt';
        actions=locked?'':act('undo','↶ Hoàn tác','secondary',!binhDrafts.canUndo)+act('swap','⇅ Đổi chi 2 và 3')+
          act('auto','Tự xếp')+act('submit',active?'Xong':'Chờ lượt','gold',!active||!ClassicRules.binhValid(groups));
      }
    }else if(g.id==='phom'){
      const options=phomOptions(g),picked=ClassicRules.phomPick(options,selected.length?selected:undefined);
      const draw=active&&g.phase==='draw',discard=active&&g.phase==='discard';
      context=phomCenter(g,who,options,picked,animate);
      own=phomTrail(g,0,who)+(done?`<div class="classic-caption">Bài rác · ${g.results[0].points} điểm</div>${faces(g.results[0].deadwood,'0')}`:hand(g.hands[0],discard));
      if(draw)message=options.length>1?(picked?'Đã chọn phỏm '+(options.indexOf(picked)+1)+'/'+options.length:'Chọn 1 trong '+options.length+' phỏm hoặc bốc nọc'):options.length?'Ăn lá vừa đánh hoặc bốc nọc':'Bốc bài từ nọc';
      if(discard)message=selected.length?'Đánh '+phomLabel(selected[0])+' hoặc chọn lá khác':'Chọn một lá rác để đánh';
      actions=act('sort','Xếp bài')+(draw?
        (options.length?act('eat',options.length>1?'Ăn phỏm đã chọn':'Ăn bài','gold',!picked):'')+act('draw','Bốc nọc',options.length?'secondary':'gold'):
        act('hint','Gợi ý','secondary',!discard)+act('discard','Đánh bài','gold',!discard||selected.length!==1));
    }
    if(done){
      message=(g.deltas[0]>0?'Bạn thắng':g.deltas[0]<0?'Bạn thua':'Hòa')+' · '+g.notice;
      if(g.id==='catte'){
        const winner=g.winners[0];
        message=winner===0?'Bạn thắng ván':(g.active.includes(0)?'Bạn thua':'Bạn gục')+' · '+member(winner).name+' thắng';
      }
      actions=(review?act('review-replay','Xem lại 3 chi'):'')+(live?rematchActions():act('new','Ván mới','gold')+button('home','Về sảnh','secondary'));
      if(showing){message='So '+chiNames[reviewStage].toLowerCase()+' của tất cả người chơi';actions=act('review-prev','Chi trước','secondary',reviewStage===0)+act('review-toggle',reviewAuto?'Tạm dừng':'Tự động')+act('review-next',reviewStage===2?'Tổng kết':'Chi tiếp','gold')+act('review-skip','Xem kết quả');}
    }
    const editingBinh=g.id==='maubinh'&&!done&&!g.submitted[0];
    const binhFocus=editingBinh&&!initial?BinhEditor.focused(main):null;
    main.className='room classic-room classic-around '+(live?'classic-online':'classic-bots')+' '+g.id+(finalCatte?' catte-final':review?' binh-show':g.id==='maubinh'?' binh-edit':'');
    main.innerHTML=`<header class="classic-table-head"><div><h1>${name}</h1><small>${live?'Phòng '+online.code:'Chơi với máy · '+(g.hands.length-1)+' AI'} · Ván ${currentRound}</small></div><span class="stake" data-amount="${g.stake}">Mức chơi <b>${money(g.stake)} xu</b></span><div class="classic-status ${active?'active':''}">${title}${done||!live?'':' <time class="clock"></time>'}</div></header>
    <section class="felt classic-felt" data-seats="${g.hands.length}" aria-label="Bàn ${name}">
    ${roster}<div class="classic-center classic-middle">${context}</div><div class="classic-self classic-player"><div class="classic-player-hand">${own}</div>${ba?ba.seat:`<div class="seat ${active?'current':''}" data-seat="0">${mascot(Number(member(0).avatar))}<span><b class="seat-name">Bạn</b><small>${g.id==='catte'?catteStatus(g,0):review?'13 lá':g.hands[0].length+' lá'} · ${live?signed(member(0).score-(showing?g.delta-reviewSubtotal:0)):money(profile.coins-(showing&&!reviewPaid?g.delta-reviewSubtotal:0))} xu</small></span></div>`}</div>
    ${tableFX.decor()}</section>
    <div class="bottom-panel classic-panel"><div class="message" aria-live="polite">${done&&!showing?`<div class="result ${g.deltas[0]>0?'won':''}"><strong>${safe(message)}</strong><span class="${g.deltas[0]<0?'minus':'plus'}">${signed(g.deltas[0])} xu</span></div>`:safe(message)}</div><div class="classic-actions actions">${actions}</div></div>
    ${showdown}`;
    if(review){
      if(!live&&!reviewPaid&&typeof header!=='undefined'){
        const balance=header.querySelector('.balance b');
        if(balance)balance.textContent=money(showing?profile.coins-g.delta+g.chiDeltas.slice(0,reviewStage+1).reduce((v,x)=>v+x[0],0):profile.coins);
      }
      if(!showing&&!reviewPaid){reviewPaid=true;tableFX.play(tableFX.capture(false),false);}
      scheduleReview();
    }else if(animate)tableFX.play(before,initial);
    if(ba&&active)BaLa.mount(main,g,baDraft,()=>click('reveal'));
    if(editingBinh)BinhEditor.mount(main,binhDrafts.groups,selected[0],click,binhFocus);
    samCues(g,key,initial);
    if(live&&!done)startClock(roomUntil);
  }
  function clickShared(action,i){
    const g=game;if(!g)return;
    if(g.id==='catte'){
      if(action==='catte-round'){
        if(i!==0&&!g.history.some(r=>r.round===i))return;
        const focusRound=i||catteRound;
        catteRound=i===catteRound?0:i;
        sound('select');render();
        main.querySelector?.('.catte-step[data-i="'+focusRound+'"]')?.focus({preventScroll:true});
        return;
      }
      if(catteRound&&action==='select'&&g.turn===0){catteRound=0;selected=[];}
      if(catteRound&&['play','discard'].includes(action))return;
    }
    if(action==='sam-detail'&&g.id==='sam')return samDetail(g);
    if(g.turn<0)return;
    const active=g.turn===0, arrange=g.id==='maubinh'&&!g.submitted[0];
    if(action==='sort'){handSort=handSort==='rank'?'suit':'rank';sound('tap');return render();}
    if(action==='clear'){selected=[];resetSam();return render();}
    if(g.id==='sam'&&g.samPhase==='declare'){if(active&&['report','decline'].includes(action)){sound('table-play');return sendMove({action});}return;}
    if(g.id==='phom'&&g.phase==='draw'){
      if(action==='draw'&&active)return sendMove({action});
      const options=phomOptions(g);
      if(action==='phom-choice'&&options[i]){
        const offset=main.querySelector?.('.phom-choices')?.scrollTop;
        selected=options[i];sound('select');render();
        if(offset)main.querySelector('.phom-choices').scrollTop=offset;
        main.querySelector?.('.phom-option[aria-pressed="true"]')?.focus({preventScroll:true});
      }
      if(action==='eat'){
        const hand=ClassicRules.phomPick(options,selected.length?selected:undefined);
        if(hand)return sendMove({action,hand});
      }
      return;
    }
    if(action==='select'&&(active||arrange)&&g.hands[0].includes(i)){
      if(arrange){
        if(!selected.length||selected[0]===i)selected=selected.length?[]:[i];
        else {
          binhDrafts.edit(BinhEditor.swapped(binhDrafts.groups,selected[0],i));
          selected=[];
        }
        sound('select');
        return render();
      }
      if(g.id==='sam'){
        const moves=samLegal(),replies=g.table&&g.table.n>1?moves.filter(m=>m.type===g.table.type&&m.n===g.table.n&&m.cards.includes(i)):[];
        if(selected.includes(i)){
          const whole=replies.some(m=>m.n===selected.length&&m.cards.every(c=>selected.includes(c)));
          selected=whole?[]:selected.filter(c=>c!==i);
        }else{
          const reply=replies.find(m=>m.cards.includes(samAnchor))||replies[0];
          selected=reply?[...reply.cards]:[...selected,i];
        }
        resetSam();samAnchor=selected.includes(i)?i:selected.at(-1);
      }else if(['catte','phom'].includes(g.id))selected=selected.includes(i)?[]:[i];
      else selected=selected.includes(i)?selected.filter(c=>c!==i):[...selected,i];
      sound('select');return render();
    }
    if(arrange&&['drop','draft','undo','auto','swap'].includes(action)){
      const rows=binhDrafts.groups;
      if(action==='drop'){
        if(!Array.isArray(i)||i.length!==2||!i.every(c=>g.hands[0].includes(c)))return;
        binhDrafts.edit(BinhEditor.swapped(rows,i[0],i[1]));
      }else if(action==='draft')binhDrafts.activate(i);
      else if(action==='undo')binhDrafts.undo();
      else if(action==='auto')binhDrafts.edit(suggestedGroups(g.hands[0]));
      else binhDrafts.edit([rows[0],rows[2],rows[1]]);
      selected=[];sound(action==='drop'?'select':'tap');
      return render();
    }
    if(!active)return;
    if(action==='complete'&&g.id==='sam'){
      const move=samOffers[i];if(!move||!samLegal().some(m=>m.cards.join()===move.cards.join()))return;
      selected=[...move.cards];resetSam();samAnchor=selected[0];sound('select');return render();
    }
    if(action==='sam-high'&&g.id==='sam'){
      const watch=SamGuide.assess(g,samLegal());
      if(!watch)return;
      resetSam();samAnchor=watch.highest[0];selected=[samAnchor];
      sound('table-hint');return render();
    }
    if(action==='hint'&&g.id==='sam'){
      const moves=samLegal();
      if(!samHints){
        const guide=ClassicRules.samGuide(moves,g.table,selected,samAnchor);
        const others=moves.filter(m=>!guide.matches.includes(m));
        samHints=guide.exact&&guide.matches.length===1?[...others,guide.exact]:[...guide.choices,...guide.matches,...others];
        const unique=[...new Map(samHints.map(m=>[m.cards.join(),m])).values()];
        samHints=SamGuide.prioritize(unique,SamGuide.assess(g,moves),g.hands[0].length);
        hintIndex=0;
      }
      selected=samHints.length?[...samHints[hintIndex++%samHints.length].cards]:[];
      samAnchor=selected.includes(samAnchor)?samAnchor:selected[0];sound('table-hint');return render();
    }
    if(action==='hint'&&g.id==='phom'&&active&&g.phase==='discard'){selected=[ClassicRules.phomPreview(g.hands[0]).discard];return render();}
    if(action==='submit'&&arrange&&ClassicRules.binhValid(binhDrafts.groups))return sendMove({action,groups:binhDrafts.groups});
    if(g.id==='sam'&&['play','pass'].includes(action))return sendMove({action,hand:selected});
    if(g.id==='bala'&&action==='reveal'){
      if(g.revealed[0]||(online&&Date.now()>=roomUntil))return;
      return baDraft.submit(move=>{
        const openButton=main.querySelector?.('[data-do="classic-reveal"]');
        if(openButton)openButton.disabled=true;
        sendMove(move);
      });
    }
    if(g.id==='catte'&&selected.length===1){
      const c=selected[0];
      if((action==='play'&&CatteReview.legal(g,c))||(action==='discard'&&g.lead&&g.hands[0].includes(c)))return sendMove({action,c});
    }
    if(g.id==='phom'&&active&&action==='discard'&&selected.length===1)return sendMove({action,c:selected[0]});
  }
  return {start,render,renderOnline,schedule,click,stop};

})();
