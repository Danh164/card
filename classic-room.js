'use strict';
// Multiplayer-only referee. Keeps private cards on the room host/server.
const ClassicRoom = ((C,R)=>{
  const capacity=id=>({bala:10,catte:8,sam:5,maubinh:4,phom:4})[id];
  const soloSeats=id=>id==='bala'?6:4;
  const samRates=Object.freeze({report:20,heo:5});
  const samReserve=n=>Math.max(10*(n-1),samRates.report*(n-1))+4*samRates.heo;
  // Reserve the maximum possible loss before dealing a paid practice hand.
  const soloMinimum=(id,stake)=>stake*(id==='sam'?samReserve(soloSeats(id)):id==='maubinh'?3*(soloSeats(id)-1):1);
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
      if(id==='sam'){
        this.samPhase='declare';this.samFirst=this.turn;this.samDeclined=[];
        this.samReporter=null;this.samReportResult=null;this.samDen=null;this.samLiability=null;
        this.samChops=[];this.samRots=[];
        this.samBase=Array(count).fill(0);this.samReport=Array(count).fill(0);
        this.samDenDeltas=Array(count).fill(0);this.samChopDeltas=Array(count).fill(0);this.samRotDeltas=Array(count).fill(0);
      }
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
    samRecordChop(i,combo){
      if(combo.type!=='Tứ quý'||this.table?.type!=='Lẻ'||this.table.high!==12||this.owner===i)return;
      const e={from:this.owner,to:i,c:this.table.cards[0],amount:this.stake*samRates.heo};
      this.samChops.push(e);transfer(this.samChopDeltas,e.to,e.from,e.amount);
    }
    samFinish(winner,reportResult=null,den=null){
      this.turn=-1;this.winners=[winner];this.samPhase='done';this.samReportResult=reportResult;this.samDen=den;
      if(reportResult){
        const r=this.samReporter;
        for(const j of this.activeAll())if(j!==r)
          transfer(this.samReport,reportResult==='win'?r:j,reportResult==='win'?j:r,this.stake*samRates.report);
        this.notice=reportResult==='win'?'Báo Sâm thành công':'Báo Sâm bị chặn';
        // Báo thất bại pays everyone; no ordinary remaining-card/rot settlement.
      }else{
        for(const j of this.activeAll())if(j!==winner){
          const amount=this.stake*this.hands[j].length;
          if(amount)transfer(this.samBase,winner,j,amount);
          if(den!==null&&j!==den&&amount)transfer(this.samDenDeltas,j,den,amount);
          for(const c of this.hands[j])if(C.rank(c)===12){
            const e={from:j,to:winner,c,amount:this.stake*samRates.heo};
            this.samRots.push(e);transfer(this.samRotDeltas,winner,j,e.amount);
          }
        }
        this.notice=den!==null?'Hết bài · Đền làng':'Hết bài';
      }
      this.deltas=this.deltas.map((_,j)=>this.samBase[j]+this.samReport[j]+this.samDenDeltas[j]+this.samChopDeltas[j]+this.samRotDeltas[j]);
    }
    sam(i,action,cs){
      if(this.samPhase==='declare'){
        if(action==='report'){
          this.samReporter=i;this.samPhase='play';this.owner=i;this.notice='Báo Sâm';return true;
        }
        if(action!=='decline')return false;
        this.samDeclined.push(i);
        if(this.samDeclined.length===this.count){this.samPhase='play';this.turn=this.samFirst;this.owner=this.turn;this.notice='Không ai báo Sâm';}
        else this.turn=this.next(i);
        return true;
      }
      if(this.samPhase!=='play')return false;
      const before=this.table,previousLiability=this.samLiability;
      this.samLiability=null;
      let combo=null;
      if(action==='play'&&own(this.hands[i],cs)){
        combo=R.samCombo(cs);if(!R.samBeats(combo,before)){this.samLiability=previousLiability;return false;}
        this.samRecordChop(i,combo);
        this.hands[i]=remove(this.hands[i],cs);this.table=combo;this.owner=i;
        this.notice='Đánh '+combo.type;
        if(this.samReporter!==null&&i!==this.samReporter){this.samFinish(i,'fail');return true;}
        if(!this.hands[i].length&&this.samReporter===null){
          const den=combo.n===1&&previousLiability?.target===i&&previousLiability.high>combo.high?previousLiability.payer:null;
          this.samFinish(i,null,den);return true;
        }
      }else if(action==='pass'&&before){this.passed.push(i);this.notice='Bỏ lượt';}
      else {this.samLiability=previousLiability;return false;}
      const remain=this.active.filter(s=>!this.passed.includes(s)&&s!==this.owner);
      if(!remain.length){
        if(this.samReporter!==null&&!this.hands[this.samReporter].length){this.samFinish(this.samReporter,'win');return true;}
        this.table=null;this.passed=[];this.turn=this.owner;this.notice='Mở vòng mới';
      }else this.turn=this.next(i,this.active.filter(s=>!this.passed.includes(s)));
      // Đền làng: if the next acting player has one card and wins immediately,
      // the previous player is liable when a stronger legal single was held.
      // Only voluntary pass on a single, or playing a lower single, qualifies.
      if(this.samReporter===null&&this.turn!==i&&this.hands[this.turn].length===1&&
         (combo?.n===1||(action==='pass'&&before?.n===1))){
        const high=Math.max(-1,...this.hands[i].map(C.rank));
        if(high>(combo?.high??before.high))this.samLiability={payer:i,target:this.turn,high};
      }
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
      // A final-round discard is shown, but cannot beat the leading card.
      const play={i,c:action==='discard'?null:c};
      if(action==='discard'&&this.round>=5)play.shown=c;
      this.trick.push(play);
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
    eatOptions(i){return R.phomOptions(this.hands[i],this.discard);}
    phom(i,action,c,hand){
      if(this.phase==='draw'){
        if(action==='eat'){
          const cs=R.phomPick(this.eatOptions(i),hand);
          if(!cs)return false;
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
      if(this.id==='phom')return this.phom(i,action,c,hand);
      return false;
    }
    bot(){
      const i=this.turn;if(i<0)return false;const h=this.hands[i];
      if(this.id==='sam'){
        if(this.samPhase==='declare')return this.sam(i,R.samCombo(h)?'report':'decline');
        const moves=R.samMoves(h,this.table);
        const next=this.next(i,this.active.filter(s=>!this.passed.includes(s)));
        // Prevent avoidable đền làng: when the next player has a single,
        // use the strongest legal single whenever the current lead is single/free.
        const move=this.samReporter===null&&this.hands[next].length===1&&(!this.table||this.table.n===1)
          ? moves.filter(m=>m.n===1).sort((a,b)=>b.high-a.high)[0]||moves[0]:moves[0];
        return move?this.sam(i,'play',move.cards):this.sam(i,'pass');
      }
      if(this.id==='catte'){
        if(!this.lead)return this.catte(i,'play',[...h].sort((a,b)=>C.value(b)-C.value(a))[0]);
        const c=h.filter(x=>x%4===this.lead.c%4&&C.value(x)>C.value(this.best.c)).sort((a,b)=>C.value(a)-C.value(b))[0];
        return c==null?this.catte(i,'discard',[...h].sort((a,b)=>C.value(a)-C.value(b))[0]):this.catte(i,'play',c);
      }
      if(this.id==='phom'){
        if(this.phase==='draw'){
          const options=this.eatOptions(i);
          if(!options.length)return this.phom(i,'draw');
          const best=options.map(cs=>({cs,points:R.phomPreview(remove(h,cs)).points})).sort((a,b)=>a.points-b.points)[0];
          return this.phom(i,'eat',undefined,best.cs);
        }
        return this.phom(i,'discard',R.phomPreview(h).discard);
      }
      return this.expire();
    }
    expire(){
      const i=this.turn,h=this.hands[i];if(i<0)return;
      if(this.id==='sam'){
        if(this.samPhase==='declare')return this.sam(i,'decline');
        const next=this.next(i,this.active.filter(s=>!this.passed.includes(s)));
        const single=this.samReporter===null&&this.hands[next].length===1&&(!this.table||this.table.n===1)
          ?R.samMoves(h,this.table).filter(m=>m.n===1).sort((a,b)=>b.high-a.high)[0]:null;
        return single?this.sam(i,'play',single.cards):this.table?this.sam(i,'pass'):this.sam(i,'play',[h[0]]);
      }
      if(this.id==='bala')return this.bala(i,'reveal');
      if(this.id==='catte'){
        const c=this.best?h.find(x=>x%4===this.lead.c%4&&C.value(x)>C.value(this.best.c)):h[0];
        return c==null?this.catte(i,'discard',h[0]):this.catte(i,'play',c);
      }
      if(this.id==='maubinh')return this.binh(i,'submit',R.binhArrange(h));
      if(this.id==='phom'){
        if(this.phase==='draw'&&!this.bot())return false;
        return this.turn!==i||this.bot();
      }
    }
    view(seat,delta){
      const rotate=a=>a.slice(seat).concat(a.slice(0,seat));
      const rel=i=>i==null||i<0?i:(i-seat+this.count)%this.count;
      // Copy only public fields. Discards in rounds one to four stay face-down
      // even when the remaining hands are shown at settlement.
      const trick=(plays,round)=>plays.map(({i,c,shown})=>
        round>=5&&c===null?{i:rel(i),c,shown}:{i:rel(i),c});
      const done=this.turn<0;
      const s={id:this.id,stake:this.stake,turn:rel(this.turn),delta,deltas:rotate(this.deltas),
        hands:rotate(this.hands).map((h,i)=>i===0||done||(this.id==='bala'&&this.revealed[(seat+i)%this.count])?h.slice():h.map(()=>null)),
        notice:this.notice,winners:this.winners.map(rel)};
      if(this.id==='sam')Object.assign(s,{table:this.table,owner:rel(this.owner),passed:this.passed.map(rel),
        samPhase:this.samPhase,declined:this.samDeclined.map(rel),reporter:rel(this.samReporter),reportResult:this.samReportResult,den:rel(this.samDen),
        samBase:rotate(this.samBase),samReport:rotate(this.samReport),samDenDeltas:rotate(this.samDenDeltas),samChopDeltas:rotate(this.samChopDeltas),samRotDeltas:rotate(this.samRotDeltas),
        samChops:this.samChops.map(e=>({...e,from:rel(e.from),to:rel(e.to)})),samRots:this.samRots.map(e=>({...e,from:rel(e.from),to:rel(e.to)}))});
      if(this.id==='bala')Object.assign(s,{revealed:rotate(this.revealed),scores:rotate(this.hands.map((h,i)=>this.revealed[i]?R.baScore(h):null))});
      if(this.id==='catte')Object.assign(s,{round:this.round,taken:rotate(this.taken),active:this.active.map(rel),lead:this.lead&&{i:rel(this.lead.i),c:this.lead.c},best:this.best&&{i:rel(this.best.i),c:this.best.c},trick:trick(this.trick,this.round),history:this.catteHistory.map(x=>({round:x.round,winner:rel(x.winner),plays:trick(x.plays,x.round)}))});
      if(this.id==='maubinh')Object.assign(s,{groups:rotate(this.groups).map((g,i)=>i===0||done?g:null),submitted:rotate(this.groups).map(Boolean),chiDeltas:done?this.chiDeltas.map(rotate):null});
      if(this.id==='phom')Object.assign(s,{phase:this.phase,throws:rotate(this.throws),discard:this.discard,discardOwner:rel(this.discardOwner),discardHistory:rotate(this.phomHistory).map(h=>h.map(e=>({c:e.c,eaten:rel(e.eaten)}))),deckCount:this.deck.length,melds:rotate(this.melds),canEat:this.turn===seat&&this.phase==='draw'&&!!this.eatOptions(seat).length,results:done?rotate(this.active.map(i=>this.phomResult(i))):null});
      return s;
    }
  }
  function distinctCards(list){
    const visible=list.filter(c=>c!==null);
    return new Set(visible).size===visible.length;
  }
  // Seat numbers rotate per recipient, but the published winner order controls
  // which tied players get the remainder of each losing seat's stake.
  function validSplit(g,won){
    const count=g.winners.length;
    if(!count||new Set(g.winners).size!==count||won.some((win,i)=>win!==g.winners.includes(i))||
        g.delta!==undefined&&g.delta!==g.deltas[0])return false;
    const share=Math.floor(g.stake/count), remainder=g.stake%count;
    return g.deltas.every((d,i)=>d===(won[i]
      ?(won.length-count)*(share+(g.winners.indexOf(i)<remainder?1:0))
      :-g.stake));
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
    if(g.id==='sam'){
      const unique=a=>new Set(a).size===a.length;
      const balanced=a=>arr(a,n,int)&&a.reduce((x,y)=>x+y,0)===0;
      const fields=[g.samBase,g.samReport,g.samDenDeltas,g.samChopDeltas,g.samRotDeltas];
      const cmp=g.table&&list(g.table.cards,10,card)&&R.samCombo(g.table.cards);
      const event=e=>e&&seat(e.from)&&seat(e.to)&&e.from!==e.to&&card(e.c)&&C.rank(e.c)===12&&e.amount===g.stake*samRates.heo;
      const ledger=(d,events)=>d.every((x,i)=>x===events.reduce((v,e)=>v+(e.to===i?e.amount:e.from===i?-e.amount:0),0));
      if(!seat(g.owner)||!list(g.passed,n,seat)||!unique(g.passed)||!list(g.declined,n,seat)||!unique(g.declined)||
        !['declare','play','done'].includes(g.samPhase)||(g.samPhase==='done')!==done||
        !(g.reporter===null||seat(g.reporter))||!(g.den===null||seat(g.den))||
        ![null,'win','fail'].includes(g.reportResult)||!fields.every(balanced)||
        !list(g.samChops,4,event)||!list(g.samRots,4,event)||!unique([...g.samChops,...g.samRots].map(e=>e.c))||
        !ledger(g.samChopDeltas,g.samChops)||!ledger(g.samRotDeltas,g.samRots)||
        (g.table&&(!cmp||cmp.type!==g.table.type||cmp.n!==g.table.n||cmp.high!==g.table.high))||
        g.hands.some(h=>h.length>10))return false;
      if(!done){
        if(g.reportResult!==null||g.den!==null||g.samRots.length||[g.samBase,g.samReport,g.samDenDeltas,g.samRotDeltas,g.deltas].some(a=>a.some(Boolean)))return false;
        if(g.samPhase==='declare')return g.reporter===null&&!g.table&&!g.samChops.length&&g.hands.every(h=>h.length===10)&&g.declined.length<n&&!g.declined.includes(g.turn);
        return g.reporter===null?g.declined.length===n:!g.declined.includes(g.reporter)&&g.owner===g.reporter;
      }
      if(g.hands.some(h=>!h.every(card))||!unique(g.hands.flat())||g.samChops.some(e=>g.hands.flat().includes(e.c))||g.winners.length!==1||g.delta!==g.deltas[0]||!g.deltas.every((x,i)=>x===fields.reduce((v,a)=>v+a[i],0)))return false;
      const winner=g.winners[0];
      if(g.reportResult){
        return seat(g.reporter)&&g.den===null&&!g.samRots.length&&g.samBase.every(x=>x===0)&&g.samDenDeltas.every(x=>x===0)&&
          (g.reportResult==='win'?winner===g.reporter&&g.hands[winner].length===0:winner!==g.reporter)&&
          g.samReport.every((x,i)=>x===g.stake*samRates.report*(g.reportResult==='win'?1:-1)*(i===g.reporter?n-1:-1));
      }
      if(g.reporter!==null||g.samReport.some(Boolean)||g.hands[winner].length!==0||g.den===winner)return false;
      const base=g.hands.map((h,i)=>i===winner?0:-g.stake*h.length);
      base[winner]=-base.reduce((a,b)=>a+b,0);
      if(!base.every((x,i)=>x===g.samBase[i]))return false;
      const den=g.hands.map((h,i)=>g.den!==null&&i!==winner&&i!==g.den?g.stake*h.length:0);
      if(g.den!==null)den[g.den]=-den.reduce((a,b)=>a+b,0);
      if(!den.every((x,i)=>x===g.samDenDeltas[i]))return false;
      const expected=g.hands.flatMap((h,i)=>i===winner?[]:h.filter(c=>C.rank(c)===12).map(c=>i+':'+c)).sort();
      return g.samRots.every(e=>e.to===winner&&g.hands[e.from].includes(e.c))&&JSON.stringify(expected)===JSON.stringify(g.samRots.map(e=>e.from+':'+e.c).sort());
    }
    if(g.id==='bala'){
      if(!arr(g.revealed,n,x=>typeof x==='boolean')||!arr(g.scores,n,x=>x===null||int(x))||
          !g.hands.every(h=>h.length===3)||!distinctCards(g.hands.flat()))return false;
      if(!g.revealed.every((open,i)=>open
        ?g.hands[i].every(card)&&g.scores[i]===R.baScore(g.hands[i])
        :g.scores[i]===null))return false;
      if(!done)return seat(g.turn)&&!g.revealed[g.turn]&&!g.winners.length&&!g.deltas.some(Boolean);
      const high=Math.max(...g.scores);
      return g.revealed.every(Boolean)&&validSplit(g,g.scores.map(s=>s===high));
    }
    if(g.id==='catte'){
      if(!int(g.round)||g.round<1||g.round>6||!arr(g.taken,n,int)||
         !list(g.active,n,seat)||new Set(g.active).size!==g.active.length||
         !arr(g.history,done?g.round:g.round-1,(r,i)=>r&&r.round===i+1&&seat(r.winner))||
         !list(g.trick,n,x=>!!x)||!g.active.length||g.trick.length>=g.active.length)return false;
      const taken=Array(n).fill(0), remaining=Array(n).fill(6), visible=g.hands.flat();
      let eligible=Array.from({length:n},(_,i)=>i);
      function checkPlays(plays,round){
        let best=null;
        const seen=new Set();
        for(const p of plays){
          if(!p||!eligible.includes(p.i)||seen.has(p.i))return false;
          seen.add(p.i);
          remaining[p.i]--;
          if(p.c===null){
            if(!best||(round<=4?p.shown!==undefined:!card(p.shown)))return false;
            if(round>=5)visible.push(p.shown);
          }else{
            if(!card(p.c)||p.shown!==undefined)return false;
            if(best&&(p.c%4!==best.c%4||C.value(p.c)<=C.value(best.c)))return false;
            best=p;
            visible.push(p.c);
          }
        }
        return best;
      }
      for(const r of g.history){
        if(!arr(r.plays,eligible.length,p=>!!p)||checkPlays(r.plays,r.round)?.i!==r.winner)return false;
        taken[r.winner]++;
        if(r.round===4)eligible=eligible.filter(i=>taken[i]>0);
      }
      if(eligible.length!==g.active.length||!eligible.every(i=>g.active.includes(i))||
         !taken.every((x,i)=>x===g.taken[i]))return false;
      if(done){
        if(g.trick.length||!(g.round===4&&eligible.length===1||g.round===6&&eligible.length>=2)||
           !validSplit(g,taken.map((_,i)=>i===g.history.at(-1).winner)))return false;
      }else if(eligible.length<2||!eligible.includes(g.turn)||g.trick.some(x=>x.i===g.turn)||
               g.winners.length||g.deltas.some(Boolean))return false;
      const best=checkPlays(g.trick,g.round);
      const matches=(a,b)=>b?a?.i===b.i&&a.c===b.c&&a.shown===undefined:a===null;
      return best!==false&&matches(g.lead,g.trick[0])&&matches(g.best,best)&&distinctCards(visible)&&
        g.hands.every((h,i)=>h.length===remaining[i]&&(!done||h.every(card)));
    }
    if(g.id==='maubinh')return arr(g.submitted,n,x=>typeof x==='boolean')&&arr(g.groups,n,x=>x===null||groups(x))&&(!done?g.groups.slice(1).every(x=>x===null)&&g.chiDeltas===null:g.groups.every((x,i)=>groups(x)&&R.binhValid(x)&&x.flat().every(c=>g.hands[i].includes(c)))&&arr(g.chiDeltas,3,x=>arr(x,n,int))&&JSON.stringify(g.chiDeltas)===JSON.stringify(binhChiScores(g.groups,g.stake))&&g.deltas.every((d,i)=>d===g.chiDeltas.reduce((v,x)=>v+x[i],0)));
    const meld=a=>list(a,13,h=>list(h,13,card));
    return ['draw','discard'].includes(g.phase)&&arr(g.throws,n,int)&&arr(g.discardHistory,n,h=>list(h,4,e=>e&&card(e.c)&&(e.eaten===null||seat(e.eaten))))&&g.discardHistory.every((h,i)=>h.length===g.throws[i])&&(g.discard===null?g.discardOwner===null:card(g.discard)&&seat(g.discardOwner))&&int(g.deckCount)&&g.deckCount>=0&&g.deckCount<=52&&arr(g.melds,n,meld)&&typeof g.canEat==='boolean'&&(!done||arr(g.results,n,x=>x&&int(x.points)&&meld(x.groups)&&list(x.deadwood,13,card)));
  }
  return {Table,capacity,valid,soloSeats,soloMinimum,binhChiScores,samRates};
})(typeof module==='undefined'?Cards:require('./games'),typeof module==='undefined'?ClassicRules:require('./classic-games'));
if(typeof module!=='undefined')module.exports=ClassicRoom;
