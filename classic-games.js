'use strict';
// Self-contained solo practice variants. No wallet, betting or online state is modified.
const ClassicRules = ((C) => {
  const ids = ['sam','bala','catte','maubinh','phom'];
  const has = id => ids.includes(id);
  const rank = C.rank;
  const value = c => C.value(c) === 14 ? 1 : C.value(c);
  const sorted = h => [...h].sort((a,b)=>a-b);
  const total = h => h.reduce((n,c)=>n+value(c),0);
  const remove = (h, cs) => h.filter(c=>!cs.includes(c));
  const owns = (h, cs) => Array.isArray(cs) && cs.length > 0 && new Set(cs).size===cs.length && cs.every(c=>h.includes(c));
  const combos = (h, n) => {
    const r=[]; function go(i,a){if(a.length===n){r.push(a);return;}for(let j=i;j<=h.length-(n-a.length);j++)go(j+1,[...a,h[j]]);}go(0,[]);return r;
  };
  function samCombo(cs) {
    if(!cs.length || new Set(cs).size!==cs.length)return null;
    const rs=cs.map(rank).sort((a,b)=>a-b), n=rs.length, high=rs.at(-1);
    if(n===1)return {type:'Lẻ',n,high,cards:sorted(cs)};
    if(n<=4 && rs.every(r=>r===rs[0]))return {type:['','','Đôi','Sám','Tứ quý'][n],n,high,cards:sorted(cs)};
    if(n>=3 && high<12 && rs.every((r,i)=>i===0||r===rs[i-1]+1))return {type:'Sảnh',n,high,cards:sorted(cs)};
    return null;
  }
  function samBeats(a,b){return !!a && (!b || (a.type===b.type&&a.n===b.n&&a.high>b.high) || (a.type==='Tứ quý'&&b.type==='Lẻ'&&b.high===12));}
  function samMoves(h,b){
    const out=[];for(let mask=1;mask<(1<<h.length);mask++){
      const cs=h.filter((_,i)=>mask&(1<<i)),a=samCombo(cs);
      if(samBeats(a,b))out.push(a);
    }return out.sort((a,b)=>b.n-a.n||a.high-b.high);
  }
  // Same guide semantics as Tiến Lên, with Sâm's own rank/combination rules.
  function samGuide(moves,table,selected,anchor){
    const matches=moves.filter(m=>selected.every(c=>m.cards.includes(c)));
    const exact=matches.find(m=>m.n===selected.length);
    const next=new Set(matches.flatMap(m=>m.cards).filter(c=>!selected.includes(c)));
    const replies=table&&table.n>1?moves.filter(m=>m.type===table.type&&m.n===table.n&&m.cards.includes(anchor)):[];
    const alternatives=exact&&table&&exact.type===table.type&&table.n>1?new Set(moves.filter(m=>m.type===table.type&&m.n===table.n).flatMap(m=>m.cards)):new Set();
    const options=new Map();
    if(selected.length){
      for(const m of matches){
        if(m===exact)continue;
        const key=m.type+':'+m.n+':'+m.high;
        if(!options.has(key))options.set(key,m);
      }
      for(const m of replies){
        if(m===exact)continue;
        const key=m.type+':'+m.n+':'+m.high+':'+(m.type==='Sảnh'?'':m.cards.join());
        if(!options.has(key)&&![...options.values()].includes(m))options.set(key,m);
      }
    }
    return {matches,exact,next,alternatives,choices:[...options.values()].sort((a,b)=>a.n-b.n||a.high-b.high)};
  }
  function baScore(h){return h.every(c=>[11,12,13].includes(C.value(c))) ? 10 : h.reduce((n,c)=>n+Math.min(10,value(c)),0)%10;}
  function lex(a,b){for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]||0)-(b[i]||0);if(d)return Math.sign(d);}return 0;}
  const weakerChi=(row,previous)=>lex(C.evaluate(row),C.evaluate(previous))<0;
  function binhValid(groups){return groups.map(g=>g.length).join()==='3,5,5' && new Set(groups.flat()).size===13 && !weakerChi(groups[2],groups[1]) && !weakerChi(groups[1],groups[0]);}
  function binhArrange(h){
    const maskFor=cs=>cs.reduce((m,c)=>m|(1<<h.indexOf(c)),0);
    const fives=combos(h,5).map(cs=>({cs,m:maskFor(cs),s:C.evaluate(cs)})).sort((a,b)=>lex(b.s,a.s));
    const triples=new Map(combos(h,3).map(cs=>[maskFor(cs),{cs,s:C.evaluate(cs)}]));
    let best=null, bestScore=-1;
    const strength=s=>s[0]*1000+s.slice(1).reduce((n,r,i)=>n+r/Math.pow(16,i),0);
    for(let i=0;i<fives.length;i++){
      const back=fives[i];
      for(let j=i;j<fives.length;j++){
        const mid=fives[j];if(mid.m&back.m)continue;
        const front=triples.get(8191^(mid.m|back.m));
        if(!front||lex(mid.s,front.s)<0)continue;
        const score=strength(back.s)+strength(mid.s)+strength(front.s);
        if(score>bestScore){bestScore=score;best=[front.cs,mid.cs,back.cs];}
      }
    }
    return best;
  }
  function isMeld(cs){
    if(cs.length<3)return false;
    if(cs.length<=4&&cs.every(c=>rank(c)===rank(cs[0])))return true;
    if(!cs.every(c=>c%4===cs[0]%4))return false;
    const rs=cs.map(value).sort((a,b)=>a-b);return rs.every((r,i)=>!i||r===rs[i-1]+1);
  }
  function meldOptions(h){
    const out=[];for(let mask=1;mask<(1<<h.length);mask++){
      const cs=h.filter((_,i)=>mask&(1<<i));if(isMeld(cs))out.push({mask,cs,score:total(cs)});
    }return out;
  }
  // Both the referee and the active player's private view can derive these sets.
  function phomOptions(h,discard){
    if(discard==null)return [];
    return meldOptions([...h,discard]).filter(o=>o.cs.includes(discard))
      .sort((a,b)=>b.cs.length-a.cs.length||b.score-a.score)
      .map(o=>o.cs.sort((a,b)=>value(a)-value(b)||a-b));
  }
  function phomPick(options,hand){
    if(hand===undefined)return options.length===1?options[0]:null;
    // Match an exact legal set, irrespective of the client's current sort order.
    if(!Array.isArray(hand))return null;
    return options.find(cs=>cs.length===hand.length&&cs.every(c=>hand.includes(c)));
  }
  function phomBest(h){
    const options=meldOptions(h),memo=new Map();
    function best(mask){
      if(memo.has(mask))return memo.get(mask);
      let r={score:0,groups:[],used:0};
      for(const a of options){if((a.mask&mask)!==a.mask)continue;const rest=best(mask^a.mask),score=rest.score+a.score;
        if(score>r.score)r={score,groups:[a.cs,...rest.groups],used:a.mask|rest.used};
      }memo.set(mask,r);return r;
    }
    const r=best((1<<h.length)-1);
    return {groups:r.groups,deadwood:h.filter((_,i)=>!(r.used&(1<<i))),points:total(h)-r.score};
  }
  // Evaluate each discard once. An empty hand after eating means an immediate Ù.
  function phomPreview(h,discard){
    if(!h.length)return {...phomBest(h),discard:null};
    let best;
    for(const c of discard===undefined?h:[discard]){
      const r=phomBest(remove(h,[c]));
      if(!best||r.points<best.points||(r.points===best.points&&value(c)>value(best.discard)))best={...r,discard:c};
    }
    return best;
  }
  class Game {
    constructor(id,deck=C.shuffle()){
      if(!has(id))throw Error('Unknown game');
      this.id=id;this.deck=[...deck];this.turn=0;this.winner=null;this.notice='';
      const n={sam:10,bala:3,catte:6,maubinh:13,phom:9}[id];
      this.hands=[this.deck.splice(0,n),this.deck.splice(0,n)].map(sorted);
      if(id==='sam'){this.table=null;this.owner=0;}
      if(id==='catte'){this.round=1;this.lead=null;this.taken=[0,0];this.last=[];}
      if(id==='maubinh'){this.groups=[[],[],[]];this.botGroups=binhArrange(this.hands[1]);}
      if(id==='phom'){this.hands[0].push(this.deck.pop());this.hands[0]=sorted(this.hands[0]);this.phase='discard';this.throws=[0,0];this.melds=[[],[]];this.discard=null;}
    }
    finish(winner,notice){this.winner=winner;this.notice=notice;this.turn=-1;}
    samPlay(i,cs){
      if(this.turn!==i||!owns(this.hands[i],cs))return false;
      const a=samCombo(cs);if(!samBeats(a,this.table))return false;
      this.hands[i]=remove(this.hands[i],cs);this.owner=i;this.table=a;this.notice=(i?'Máy':'Bạn')+' đánh '+a.type;
      if(!this.hands[i].length)this.finish(i,'Hết bài');else this.turn=1-i;return true;
    }
    samPass(i){if(this.turn!==i||!this.table)return false;this.notice=(i?'Máy':'Bạn')+' bỏ lượt';this.table=null;this.turn=this.owner;return true;}
    reveal(){if(this.id!=='bala'||this.turn<0)return false;const scores=this.hands.map(baScore);this.scores=scores;this.finish(scores[0]===scores[1]?null:+(scores[1]>scores[0]),'So điểm ba lá');return true;}
    catPlay(i,c,discard=false){
      if(this.turn!==i||!this.hands[i].includes(c))return false;
      if(!this.lead){if(discard)return false;this.hands[i]=remove(this.hands[i],[c]);this.lead={i,c};this.turn=1-i;this.notice='Vòng '+this.round+' · '+(i?'Máy':'Bạn')+' ra bài';return true;}
      const beats=c%4===this.lead.c%4&&C.value(c)>C.value(this.lead.c);
      if(!discard&&!beats)return false;
      this.hands[i]=remove(this.hands[i],[c]);const winner=discard?this.lead.i:i;
      this.last=[{...this.lead},{i,c:discard?null:c}];this.lead=null;this.taken[winner]++;
      this.notice=(winner?'Máy':'Bạn')+' thắng vòng '+this.round;
      if(this.round===4&&this.taken[1-winner]===0){this.finish(winner,'Đối thủ không có tùng sau 4 vòng');return true;}
      if(this.round===6){this.finish(winner,'Thắng vòng 6');return true;}
      this.round++;this.turn=winner;return true;
    }
    putGroup(g,cs){
      if(this.id!=='maubinh'||this.turn<0||![0,1,2].includes(g))return false;
      const free=remove(this.hands[0],this.groups.flat());
      if(!owns(free,cs)||this.groups[g].length+cs.length>[3,5,5][g])return false;
      this.groups[g].push(...cs);return true;
    }
    returnGroup(g){if(this.id!=='maubinh'||this.turn<0||![0,1,2].includes(g))return false;this.groups[g]=[];return true;}
    auto(){if(this.id!=='maubinh'||this.turn<0)return false;this.groups=binhArrange(this.hands[0]);return !!this.groups;}
    binhSubmit(){
      if(this.id!=='maubinh'||this.turn<0||!binhValid(this.groups))return false;
      this.scores=this.groups.map((g,i)=>lex(C.evaluate(g),C.evaluate(this.botGroups[i])));
      const n=this.scores.reduce((a,b)=>a+b,0);this.finish(n===0?null:n>0?0:1,'So ba chi · '+this.scores.filter(x=>x>0).length+' chi thắng');return true;
    }
    canEat(i){return this.id==='phom'&&this.turn===i&&this.phase==='draw'&&!!phomOptions(this.hands[i],this.discard).length;}
    phomDraw(i,eat=false,hand){
      if(this.turn!==i||this.phase!=='draw')return false;
      if(eat){
        if(this.id!=='phom')return false;
        const options=phomOptions(this.hands[i],this.discard);
        const cs=hand===undefined?options[0]:phomPick(options,hand);
        if(!cs)return false;
        this.melds[i].push(cs);this.hands[i]=remove(this.hands[i],cs);this.discard=null;this.notice=(i?'Máy':'Bạn')+' ăn bài';
      }else{
        if(!this.deck.length)return false;
        this.hands[i]=sorted([...this.hands[i],this.deck.pop()]);this.notice=(i?'Máy':'Bạn')+' bốc bài';
      }
      this.phase='discard';
      if(this.hands[i].length===0){this.finish(i,'Ù');return true;}
      return true;
    }
    phomResult(i){const r=phomBest(this.hands[i]);return {...r,groups:[...this.melds[i],...r.groups]};}
    phomDiscard(i,c){
      if(this.turn!==i||this.phase!=='discard'||!this.hands[i].includes(c))return false;
      this.hands[i]=remove(this.hands[i],[c]);this.discard=c;this.throws[i]++;this.notice=(i?'Máy':'Bạn')+' đánh một lá';
      const mine=this.phomResult(i);if(mine.points===0&&mine.groups.length){this.finish(i,'Ù');return true;}
      if(this.throws.every(n=>n>=4)){
        const r=[this.phomResult(0),this.phomResult(1)];
        const score=r.map(x=>x.groups.length?x.points:1000+x.points);
        this.finish(score[0]===score[1]?null:+(score[1]<score[0]),'Hạ phỏm · So bài rác');return true;
      }
      this.turn=1-i;this.phase='draw';return true;
    }
    bot(){
      if(this.turn!==1)return false;
      const h=this.hands[1];
      if(this.id==='sam'){const a=samMoves(h,this.table)[0];return a?this.samPlay(1,a.cards):this.samPass(1);}
      if(this.id==='catte'){
        if(!this.lead)return this.catPlay(1,[...h].sort((a,b)=>C.value(b)-C.value(a))[0]);
        const beats=h.filter(c=>c%4===this.lead.c%4&&C.value(c)>C.value(this.lead.c)).sort((a,b)=>C.value(a)-C.value(b));
        return beats.length?this.catPlay(1,beats[0]):this.catPlay(1,[...h].sort((a,b)=>C.value(a)-C.value(b))[0],true);
      }
      if(this.id==='phom'){
        if(this.phase==='draw')this.phomDraw(1,this.canEat(1));
        if(this.turn<0)return true;
        return this.phomDiscard(1,phomPreview(this.hands[1]).discard);
      }
      return false;
    }
  }
  return {ids,has,Game,samCombo,samBeats,samMoves,samGuide,baScore,weakerChi,binhValid,binhArrange,phomBest,phomOptions,phomPick,phomPreview,isMeld};
})(typeof module==='undefined'?Cards:require('./games'));
if(typeof module!=='undefined')module.exports=ClassicRules;
