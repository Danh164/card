'use strict';
// Multiplayer-only referee. Keeps private cards on the room host/server.
const ClassicRoom = ((C,R)=>{
  const capacity=id=>id==='bala'?6:4;
  const soloSeats=id=>capacity(id);
  // Reserve the maximum possible loss before dealing a paid practice hand.
  const soloMinimum=(id,stake)=>stake*(id==='sam'?10:id==='maubinh'?3*(soloSeats(id)-1):1);
  const card=n=>Number.isInteger(n)&&n>=0&&n<52;
  const own=(h,cs)=>Array.isArray(cs)&&cs.length>0&&cs.length<=13&&new Set(cs).size===cs.length&&cs.every(c=>card(c)&&h.includes(c));
  const remove=(h,cs)=>h.filter(c=>!cs.includes(c));
  const sort=h=>h.sort((a,b)=>a-b);
  const compare=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]||0)-(b[i]||0);if(d)return Math.sign(d);}return 0;};
  const transfer=(d,a,b,v)=>{d[a]+=v;d[b]-=v;};
  // Positive entries are won chips; compare every pair independently per chi.
  function binhChiScores(groups,stake){
    return [0,1,2].map(k=>{
      const d=groups.map(()=>0);
      for(let a=0;a<groups.length;a++)for(let b=a+1;b<groups.length;b++)
        transfer(d,a,b,stake*compare(C.evaluate(groups[a][k]),C.evaluate(groups[b][k])));
      return d;
    });
  }
  class Table {
    constructor(id,stake,count,first=0,deck=C.shuffle()){
      if(!R.has(id)||count<2||count>capacity(id))throw Error('Invalid classic table');
      this.id=id;this.stake=stake;this.count=count;this.turn=first%count;
      const n={sam:10,bala:3,catte:6,maubinh:13,phom:9}[id];
      this.deck=[...deck];this.hands=Array.from({length:count},()=>sort(this.deck.splice(0,n)));
      this.deltas=Array(count).fill(0);this.notice='';this.winners=[];
      this.owner=this.turn;this.table=null;this.passed=[];this.round=1;
      this.taken=Array(count).fill(0);this.active=Array.from({length:count},(_,i)=>i);
      this.lead=null;this.last=[];this.trick=[];this.best=null;this.catteHistory=[];
      this.groups=Array.from({length:count},()=>null);
      this.throws=Array(count).fill(0);this.melds=Array.from({length:count},()=>[]);
      this.discard=null;this.discardOwner=null;this.phomHistory=Array.from({length:count},()=>[]);this.phase='discard';this.revealed=Array(count).fill(false);
      if(id==='phom'){this.hands[this.turn].push(this.deck.pop());sort(this.hands[this.turn]);}
    }
    next(i,eligible=this.active){for(let k=1;k<=this.count;k++){const s=(i+k)%this.count;if(eligible.includes(s))return s;}return -1;}
    finish(winners,notice,units=()=>1){
      this.winners=winners;this.notice=notice;this.turn=-1;
      const losers=this.activeAll().filter(i=>!winners.includes(i));
      if(!winners.length||!losers.length)return;
      // One unit from each loser, divided deterministically among tied winners.
      for(const l of losers){const amount=this.stake*units(l),part=Math.floor(amount/winners.length);
        winners.forEach((w,j)=>transfer(this.deltas,w,l,part+(j<amount%winners.length?1:0)));}
    }
    activeAll(){return Array.from({length:this.count},(_,i)=>i);}
    sam(i,action,cs){
      if(action==='play'&&own(this.hands[i],cs)){
        const combo=R.samCombo(cs);if(!R.samBeats(combo,this.table))return false;
        this.hands[i]=remove(this.hands[i],cs);this.table=combo;this.owner=i;
        this.notice='Đánh '+combo.type;
        if(!this.hands[i].length){this.finish([i],'Hết bài',j=>this.hands[j].length);return true;}
      }else if(action==='pass'&&this.table){this.passed.push(i);this.notice='Bỏ lượt';}
      else return false;
      const remain=this.active.filter(s=>!this.passed.includes(s)&&s!==this.owner);
      if(!remain.length){this.table=null;this.passed=[];this.turn=this.owner;this.notice='Mở vòng mới';}
      else this.turn=this.next(i,this.active.filter(s=>!this.passed.includes(s)));
      return true;
    }
    bala(i,action){
      if(action!=='reveal')return false;this.revealed[i]=true;
      if(this.revealed.every(Boolean)){
        this.scores=this.hands.map(R.baScore);const top=Math.max(...this.scores);
        this.finish(this.active.filter(s=>this.scores[s]===top),'So điểm ba lá');
      }else this.turn=this.next(i,this.active.filter(s=>!this.revealed[s]));
      return true;
    }
    catte(i,action,c){
      if(!this.hands[i].includes(c)||!['play','discard'].includes(action))return false;
      if(!this.lead&&action!=='play')return false;
      if(this.lead&&action==='play'&&(c%4!==this.lead.c%4||C.value(c)<=C.value(this.best.c)))return false;
      this.hands[i]=remove(this.hands[i],[c]);
      this.trick.push({i,c:action==='discard'?null:c});
      if(action==='play'){if(!this.lead)this.lead={i,c};this.best={i,c};}
      if(this.trick.length<this.active.length){this.turn=this.next(i);return true;}
      const w=this.best.i;this.taken[w]++;this.last=this.trick;this.catteHistory.push({round:this.round,winner:w,plays:this.trick.slice()});this.trick=[];this.lead=null;this.best=null;
      this.notice='Kết thúc vòng '+this.round;
      if(this.round===4){this.active=this.active.filter(s=>this.taken[s]>0);
        if(this.active.length===1){this.finish([w],'Chỉ còn một người có tùng');return true;}}
      if(this.round===6){this.finish([w],'Thắng vòng 6');return true;}
      this.round++;this.turn=w;return true;
    }
    binh(i,action,groups){
      if(action!=='submit'||!Array.isArray(groups)||groups.length!==3||!groups.every(Array.isArray)||
        !own(this.hands[i],groups.flat())||!R.binhValid(groups))return false;
      this.groups[i]=groups.map(a=>a.slice());
      if(this.groups.every(Boolean)){
        this.chiDeltas=binhChiScores(this.groups,this.stake);
        this.deltas=this.deltas.map((_,j)=>this.chiDeltas.reduce((v,chi)=>v+chi[j],0));
        const top=Math.max(...this.deltas);this.winners=this.active.filter(s=>this.deltas[s]===top);
        this.turn=-1;this.notice='So ba chi với từng đối thủ';
      }else this.turn=this.next(i,this.active.filter(s=>!this.groups[s]));
      return true;
    }
    phomResult(i){const r=R.phomBest(this.hands[i]);return {...r,groups:[...this.melds[i],...r.groups]};}
    eatOptions(i){
      if(this.discard==null)return [];
      const h=[...this.hands[i],this.discard],out=[];
      for(let mask=1;mask<(1<<h.length);mask++){
        const cs=h.filter((_,j)=>mask&(1<<j));
        if(cs.includes(this.discard)&&R.isMeld(cs))out.push(cs);
      }
      return out.sort((a,b)=>b.length-a.length);
    }
    phom(i,action,c){
      if(this.phase==='draw'){
        if(action==='eat'){const cs=this.eatOptions(i)[0];if(!cs)return false;
          this.melds[i].push(cs);this.hands[i]=remove(this.hands[i],cs);
          if(this.discardOwner!==null&&this.phomHistory[this.discardOwner].length)this.phomHistory[this.discardOwner].at(-1).eaten=i;
          this.discard=null;this.discardOwner=null;this.notice='Ăn bài';
        }else if(action==='draw'&&this.deck.length){sort(this.hands[i]);this.hands[i].push(this.deck.pop());sort(this.hands[i]);this.notice='Bốc bài';}
        else return false;
        this.phase='discard';
        if(!this.hands[i].length)this.finish([i],'Ù');
        return true;
      }
      if(action!=='discard'||!this.hands[i].includes(c))return false;
      this.hands[i]=remove(this.hands[i],[c]);this.discard=c;this.discardOwner=i;this.phomHistory[i].push({c,eaten:null});this.throws[i]++;
      const r=this.phomResult(i);
      if(r.points===0&&r.groups.length){this.finish([i],'Ù');return true;}
      if(this.throws.every(n=>n>=4)){
        this.results=this.active.map(s=>this.phomResult(s));
        const scores=this.results.map(x=>x.groups.length?x.points:1000+x.points);
        this.finish(this.active.filter(s=>scores[s]===Math.min(...scores)),'Hạ phỏm · So bài rác');return true;
      }
      this.turn=this.next(i,this.active.filter(s=>this.throws[s]<4));this.phase='draw';
      this.notice='Đánh một lá';return true;
    }
    move(i,msg){
      if(i!==this.turn||this.turn<0)return false;
      const {action,hand,c,groups}=msg;
      if(this.id==='sam')return this.sam(i,action,hand);
      if(this.id==='bala')return this.bala(i,action);
      if(this.id==='catte')return this.catte(i,action,c);
      if(this.id==='maubinh')return this.binh(i,action,groups);
      if(this.id==='phom')return this.phom(i,action,c);
      return false;
    }
    bot(){
      const i=this.turn;if(i<0)return false;const h=this.hands[i];
      if(this.id==='sam'){const move=R.samMoves(h,this.table)[0];return move?this.sam(i,'play',move.cards):this.sam(i,'pass');}
      if(this.id==='catte'){
        if(!this.lead)return this.catte(i,'play',[...h].sort((a,b)=>C.value(b)-C.value(a))[0]);
        const c=h.filter(x=>x%4===this.lead.c%4&&C.value(x)>C.value(this.best.c)).sort((a,b)=>C.value(a)-C.value(b))[0];
        return c==null?this.catte(i,'discard',[...h].sort((a,b)=>C.value(a)-C.value(b))[0]):this.catte(i,'play',c);
      }
      if(this.id==='phom'){
        if(this.phase==='draw')return this.phom(i,this.eatOptions(i).length?'eat':'draw');
        const c=[...h].sort((a,b)=>R.phomBest(remove(h,[a])).points-R.phomBest(remove(h,[b])).points||C.value(b)-C.value(a))[0];
        return this.phom(i,'discard',c);
      }
      return this.expire();
    }
    expire(){
      const i=this.turn,h=this.hands[i];if(i<0)return;
      if(this.id==='sam')return this.table?this.sam(i,'pass'):this.sam(i,'play',[h[0]]);
      if(this.id==='bala')return this.bala(i,'reveal');
      if(this.id==='catte'){
        const c=this.best?h.find(x=>x%4===this.lead.c%4&&C.value(x)>C.value(this.best.c)):h[0];
        return c==null?this.catte(i,'discard',h[0]):this.catte(i,'play',c);
      }
      if(this.id==='maubinh')return this.binh(i,'submit',R.binhArrange(h));
      if(this.id==='phom'){
        if(this.phase==='draw')this.phom(i,this.eatOptions(i).length?'eat':'draw');
        if(this.turn===i)return this.phom(i,'discard',this.hands[i].at(-1));
      }
    }
    view(seat,delta){
      const rotate=a=>a.slice(seat).concat(a.slice(0,seat));
      const rel=i=>i==null||i<0?i:(i-seat+this.count)%this.count;
      const trick=a=>a.map(x=>({i:rel(x.i),c:x.c}));
      const done=this.turn<0;
      const s={id:this.id,stake:this.stake,turn:rel(this.turn),delta,deltas:rotate(this.deltas),
        hands:rotate(this.hands).map((h,i)=>i===0||done||(this.id==='bala'&&this.revealed[(seat+i)%this.count])?h.slice():h.map(()=>null)),
        notice:this.notice,winners:this.winners.map(rel)};
      if(this.id==='sam')Object.assign(s,{table:this.table,owner:rel(this.owner),passed:this.passed.map(rel)});
      if(this.id==='bala')Object.assign(s,{revealed:rotate(this.revealed),scores:rotate(this.hands.map((h,i)=>this.revealed[i]?R.baScore(h):null))});
      if(this.id==='catte')Object.assign(s,{round:this.round,taken:rotate(this.taken),active:this.active.map(rel),lead:this.lead&&{i:rel(this.lead.i),c:this.lead.c},best:this.best&&{i:rel(this.best.i),c:this.best.c},trick:trick(this.trick),history:this.catteHistory.map(x=>({round:x.round,winner:rel(x.winner),plays:trick(x.plays)}))});
      if(this.id==='maubinh')Object.assign(s,{groups:rotate(this.groups).map((g,i)=>i===0||done?g:null),submitted:rotate(this.groups).map(Boolean),chiDeltas:done?this.chiDeltas.map(rotate):null});
      if(this.id==='phom')Object.assign(s,{phase:this.phase,throws:rotate(this.throws),discard:this.discard,discardOwner:rel(this.discardOwner),discardHistory:rotate(this.phomHistory).map(h=>h.map(e=>({c:e.c,eaten:rel(e.eaten)}))),deckCount:this.deck.length,melds:rotate(this.melds),canEat:this.turn===seat&&this.phase==='draw'&&!!this.eatOptions(seat).length,results:done?rotate(this.active.map(i=>this.phomResult(i))):null});
      return s;
    }
  }
  // Validate bounded wire fields before rendering. Opponent hidden hands may only contain nulls.
  function valid(g,n){
    const arr=(a,len,p)=>Array.isArray(a)&&a.length===len&&a.every(p);
    const list=(a,max,p)=>Array.isArray(a)&&a.length<=max&&a.every(p);
    const seat=i=>Number.isInteger(i)&&i>=0&&i<n;
    const int=x=>Number.isSafeInteger(x);
    const done=g.turn===-1;
    if(!arr(g.hands,n,(h)=>list(h,13,c=>c===null||card(c)))||!g.hands[0].every(card)||
       (!done&&g.hands.slice(1).some((h,i)=>h.some(c=>c!==null)&&!(g.id==='bala'&&g.revealed?.[i+1]===true&&h.every(card))))||!arr(g.deltas,n,int)||!list(g.winners,n,seat)||
       typeof g.notice!=='string'||g.notice.length>100)return false;
    const groups=a=>Array.isArray(a)&&a.length===3&&a.every((h,i)=>arr(h,[3,5,5][i],card));
    const entry=x=>x&&seat(x.i)&&(card(x.c)||x.c===null);
    if(g.id==='sam')return seat(g.owner)&&list(g.passed,n,seat)&&(!g.table||(list(g.table.cards,10,card)&&!!R.samCombo(g.table.cards)&&typeof g.table.type==='string'&&int(g.table.high)&&int(g.table.n)));
    if(g.id==='bala')return arr(g.revealed,n,x=>typeof x==='boolean')&&arr(g.scores,n,x=>x===null||int(x)&&x>=0&&x<=10)&&g.revealed.every((r,i)=>r?g.hands[i].every(card)&&g.scores[i]===R.baScore(g.hands[i]):g.scores[i]===null)&&(!done||g.revealed.every(Boolean));
    if(g.id==='catte')return int(g.round)&&g.round>=1&&g.round<=6&&arr(g.taken,n,int)&&list(g.active,n,seat)&&(!g.lead||entry(g.lead))&&(!g.best||entry(g.best))&&list(g.trick,n,entry)&&list(g.history,6,x=>x&&int(x.round)&&x.round>=1&&x.round<=6&&seat(x.winner)&&list(x.plays,n,entry)&&new Set(x.plays.map(p=>p.i)).size===x.plays.length&&x.plays.some(p=>p.i===x.winner&&card(p.c)))&&g.history.every((x,i)=>x.round===i+1)&&g.taken.every((x,i)=>x===g.history.filter(r=>r.winner===i).length);
    if(g.id==='maubinh')return arr(g.submitted,n,x=>typeof x==='boolean')&&arr(g.groups,n,x=>x===null||groups(x))&&(!done?g.groups.slice(1).every(x=>x===null)&&g.chiDeltas===null:g.groups.every((x,i)=>groups(x)&&R.binhValid(x)&&x.flat().every(c=>g.hands[i].includes(c)))&&arr(g.chiDeltas,3,x=>arr(x,n,int))&&JSON.stringify(g.chiDeltas)===JSON.stringify(binhChiScores(g.groups,g.stake))&&g.deltas.every((d,i)=>d===g.chiDeltas.reduce((v,x)=>v+x[i],0)));
    const meld=a=>list(a,13,h=>list(h,13,card));
    return ['draw','discard'].includes(g.phase)&&arr(g.throws,n,int)&&arr(g.discardHistory,n,h=>list(h,4,e=>e&&card(e.c)&&(e.eaten===null||seat(e.eaten))))&&g.discardHistory.every((h,i)=>h.length===g.throws[i])&&(g.discard===null?g.discardOwner===null:card(g.discard)&&seat(g.discardOwner))&&int(g.deckCount)&&g.deckCount>=0&&g.deckCount<=52&&arr(g.melds,n,meld)&&typeof g.canEat==='boolean'&&(!done||arr(g.results,n,x=>x&&int(x.points)&&meld(x.groups)&&list(x.deadwood,13,card)));
  }
  return {Table,capacity,valid,soloSeats,soloMinimum,binhChiScores};
})(typeof module==='undefined'?Cards:require('./games'),typeof module==='undefined'?ClassicRules:require('./classic-games'));
if(typeof module!=='undefined')module.exports=ClassicRoom;
