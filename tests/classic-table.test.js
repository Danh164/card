'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const Cards=require('../games'),ClassicRules=require('../classic-games'),ClassicRoom=require('../classic-room');
const code=['binh-editor.js','ba-la.js','sam-guide.js','catte-review.js','classic-table.js'].map(file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')).join('\n');
function setup(){
  const main={innerHTML:'',className:''}, frames=new Map();let serial=0,settlements=0;
  const ctx=vm.createContext({main,game:null,online:null,ClassicRules,ClassicRoom,Cards,games:Object.fromEntries(ClassicRules.ids.map(id=>[id,[id]])),
    tableFX:{stop(){},capture(){},play(){},decor(){return '<div class="motion-layer"></div>';},remaining(){return 0;}}, clearSoloClock(){},clearTimeout:id=>frames.delete(id),timer:null,faceDown:new Set(),selection:[],dialog:{open:false},
    window:{scrollTo(){}},document:{hidden:false},renderHeader(){},profile:{fast:true,stake:100,coins:10000,avatar:0},setTimeout:f=>{frames.set(++serial,f);return serial;},
    card:(c,clickable,opts)=>clickable?'<button class="card classic-select" data-do="classic-select" data-i="'+c+'" aria-pressed="'+opts.selected+'">'+c+'</button>':'<span class="card">'+(c==null?'back':c)+'</span>',
    button:(a,b)=>'<button>'+b+'</button>',sound(){},notify(){},money:String,signed:n=>String(n),safe:String,mascot:()=>'<i class="avatar"></i>',
    settle(){settlements++;ctx.profile.coins+=ctx.game.delta;}});
  vm.runInContext(code+'\nthis.api=classicTable;',ctx);
  const botTurns=()=>{let guard=0;while(ctx.game.turn>0&&frames.size&&guard++<200){const [id,f]=frames.entries().next().value;frames.delete(id);f();}assert.ok(guard<200);};
  return {ctx,api:ctx.api,main,botTurns,settlements:()=>settlements};
}
test('Each game deals 4 seats or 6 for Ba lá and renders shared card actions',()=>{
  const m=setup();
  for(const id of ClassicRules.ids){
    m.api.start(id);
    assert.match(m.main.innerHTML,/Chơi với máy/);
    assert.match(m.main.innerHTML,/class="felt classic-felt"/);
    assert.match(m.main.innerHTML,/data-fx-zone="0"/);
    assert.match(m.main.innerHTML,/data-seat="0"/);
    assert.match(m.main.innerHTML,id==='sam'?/Báo Sâm/:/Lượt bạn/);
    assert.match(m.main.innerHTML,new RegExp('classic-'+({sam:'report',bala:'reveal',catte:'play',maubinh:'submit',phom:'discard'}[id])));
    const count=ClassicRoom.soloSeats(id);
    assert.equal(m.ctx.game.hands.length,count);
    assert.equal((m.main.innerHTML.match(/class="classic-seat /g)||[]).length,count-1);
    assert.ok(m.ctx.game.hands.slice(1).every(h=>h.every(c=>c===null)));
    if(id!=='bala')assert.match(m.main.innerHTML,/<button class="card classic-select"/);
  }
});
test('Ba lá and Mậu binh settle after all AI moves; Phỏm cycles several players',()=>{
  const m=setup();
  m.api.start('bala');m.api.click('reveal');assert.equal(m.ctx.game.turn,1);
  m.botTurns();assert.equal(m.ctx.game.turn,-1);assert.match(m.main.innerHTML,/Ván mới/);
  assert.equal(m.ctx.game.deltas.length,6);
  m.api.start('maubinh');m.api.click('auto');m.api.click('submit');assert.equal(m.ctx.game.turn,1);
  m.botTurns();assert.equal(m.ctx.game.turn,-1);assert.ok(m.ctx.game.groups.every(ClassicRules.binhValid));
  assert.match(m.main.innerHTML,/So chi đầu/);m.api.click('review-skip');assert.match(m.main.innerHTML,/Ván mới/);
  m.api.start('phom');const card=m.ctx.game.hands[0][0];
  m.api.click('select',card);m.api.click('discard');assert.equal(m.ctx.game.throws[0],1);
  m.botTurns();assert.ok(m.ctx.game.turn===0||m.ctx.game.turn===-1);
  assert.equal(m.ctx.game.hands.length,4);
  m.api.stop();
});
test('solo Ba lá settles virtual wallet only once even on rerender, rotates opening seat',()=>{
  const m=setup();m.api.start('bala');m.api.click('reveal');m.botTurns();
  const expected=10000+m.ctx.game.delta;assert.equal(m.ctx.profile.coins,expected);
  m.api.render();assert.equal(m.ctx.profile.coins,expected);assert.equal(m.settlements(),1);
  m.api.click('new');assert.equal(m.ctx.game.turn,1);assert.match(m.main.innerHTML,/Ván 2/);
  m.botTurns();assert.equal(m.ctx.game.turn,0);
});

test('3-device room views render opponent seats and send only legal move intents',()=>{
  const m=setup(), moves=[];
  Object.assign(m.ctx,{
    online:{code:'ABCDEF',round:1,remaining:30000,revision:1}, memberAt:i=>i<0?undefined:({name:'P'+i,avatar:i%4,score:0}),
    Rooms:{turnTime:30000}, startClock(){}, roomAction:(type,msg)=>moves.push({type,...msg}), rematchActions:()=>'<button>Chơi tiếp</button>'
  });
  for(const id of ClassicRules.ids){
    m.ctx.online.round++;
    const game=new ClassicRoom.Table(id,100,3);
    m.ctx.game=game.view(0);
    m.api.renderOnline(true);
    assert.equal((m.main.innerHTML.match(/class="classic-seat /g)||[]).length,2);
    assert.match(m.main.innerHTML,/Phòng ABCDEF/);
    if(id==='sam'){for(let i=0;i<3;i++)game.move(i,{action:'decline'});m.ctx.game=game.view(0);m.api.renderOnline(true);m.api.click('hint');m.api.click('play');assert.equal(moves.at(-1).action,'play');assert.ok(moves.at(-1).hand.every(c=>game.hands[0].includes(c)));}
    if(id==='bala'){m.api.click('reveal');assert.equal(moves.at(-1).action,'reveal');}
    if(id==='maubinh'){m.api.click('auto');m.api.click('submit');assert.equal(moves.at(-1).action,'submit');assert.ok(ClassicRules.binhValid(moves.at(-1).groups));}
    if(id==='catte'||id==='phom'){m.api.click('select',game.hands[0][0]);m.api.click(id==='catte'?'play':'discard');assert.equal(moves.at(-1).c,game.hands[0][0]);}
    while(game.turn>=0)game.expire();
    m.ctx.game=game.view(0,game.deltas[0]);m.api.renderOnline(true);
    if(id==='maubinh')m.api.click('review-skip');
    assert.match(m.main.innerHTML,/Chơi tiếp/);
  }
});
test('classic card buttons reuse the original royal image, pips, card back and pressed style',()=>{
  const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../salon.css'),'utf8');
  const ctx=vm.createContext({Cards,game:{id:'sam',hands:[[32]]},faceDown:new Set(),selection:[]});
  vm.runInContext(app.slice(app.indexOf('const suitNames ='),app.indexOf('function hand(cards'))+'\nthis.render=card;',ctx);
  const normal=ctx.render(32),classic=ctx.render(32,true,{classic:true,selected:true});
  assert.match(normal,/royal J/);assert.match(classic,/royal J/);
  assert.match(classic,/data-do="classic-select"/);assert.match(classic,/aria-pressed="true"/);
  assert.match(ctx.render(null),/card back/);
  assert.match(css,/:is\(\.room,\.classic-room\) \.back/);
  assert.match(css,/assets\/imperial-back.webp/);
});

test('Mậu binh staged reveal places three rows at each seat and final payout only once',()=>{
  const m=setup();
  m.api.start('maubinh');m.api.click('auto');m.api.click('submit');m.botTurns();
  assert.equal(m.settlements(),1);
  assert.equal((m.main.innerHTML.match(/data-review-seat=/g)||[]).length,4);
  assert.equal((m.main.innerHTML.match(/binh-row opened/g)||[]).length,4);
  assert.equal((m.main.innerHTML.match(/binh-row sealed/g)||[]).length,8);
  m.api.click('review-toggle');m.api.click('review-next');
  assert.equal((m.main.innerHTML.match(/binh-row opened/g)||[]).length,8);
  m.api.click('review-next');
  assert.equal((m.main.innerHTML.match(/binh-row opened/g)||[]).length,12);
  assert.doesNotMatch(m.main.innerHTML,/Ván mới/);
  m.api.click('review-next');assert.match(m.main.innerHTML,/Ván mới/);
  m.api.click('review-replay');assert.equal((m.main.innerHTML.match(/binh-row opened/g)||[]).length,4);
  m.api.click('review-skip');assert.equal(m.settlements(),1);
});
test('Cát Tê renders six separate public slots per player including card backs',()=>{
  const m=setup(),g=new ClassicRoom.Table('catte',100,3);
  g.hands=[[0,8,12,16,20,24],[5,9,13,17,21,25],[4,6,10,14,18,22]];
  g.move(0,{action:'play',c:0});g.move(1,{action:'discard',c:5});g.move(2,{action:'play',c:4});
  Object.assign(m.ctx,{online:{code:'ABCDEF',round:1,remaining:30000,revision:1},memberAt:i=>({name:'P'+i,avatar:0,score:0}),Rooms:{turnTime:30000},startClock(){},rematchActions:()=>''});
  m.ctx.game=g.view(0);m.api.renderOnline(true);
  assert.equal((m.main.innerHTML.match(/class="catte-slot /g)||[]).length,18);
  assert.match(m.main.innerHTML,/Vòng 1: Úp bài/);
  assert.match(m.main.innerHTML,/catte-slot tung/);
});

test('Sâm auto-completes a matching pair and sends a legal selected combination',()=>{
  const m=setup(),g=new ClassicRoom.Table('sam',100,3),moves=[];
  for(let i=0;i<3;i++)g.move(i,{action:'decline'});
  g.hands[0]=[4,5,8,9,10,12,16,20,24,48];g.table=ClassicRules.samCombo([0,1]);
  Object.assign(m.ctx,{online:{code:'SAMABC',round:1,remaining:30000,revision:1},memberAt:i=>({name:'P'+i,avatar:0,score:0}),Rooms:{turnTime:30000},startClock(){},roomAction:(type,msg)=>moves.push(msg),rematchActions:()=>''});
  m.ctx.game=g.view(0);m.api.renderOnline(true);
  m.api.click('select',8);
  assert.match(m.main.innerHTML,/Đôi 5 · 2 lá · Có thể đánh/);
  assert.match(m.main.innerHTML,/classic-complete/);
  m.api.click('play');assert.deepEqual(Array.from(moves[0].hand),[8,9]);
  m.api.click('hint');m.api.click('play');assert.ok(ClassicRules.samBeats(ClassicRules.samCombo(moves.at(-1).hand),g.table));
});

test('Mậu binh starts with 3/5/5 cards and supports individual and whole-row swaps',()=>{
  const m=setup();
  m.api.start('maubinh');
  const rows=()=>[...m.main.innerHTML.matchAll(/class="arrange-cards"[^>]*>(.*?)<\/div>/g)]
    .map(row=>[...row[1].matchAll(/data-i="(\d+)"/g)].map(c=>Number(c[1])));
  const original=rows();
  assert.deepEqual(original.map(row=>row.length),[3,5,5]);
  assert.ok(ClassicRules.binhValid(original));
  const a=original[0][0], b=original[2][4];
  m.api.click('select',a);
  m.api.click('select',b);
  assert.equal(rows()[0][0],b);
  assert.equal(rows()[2][4],a);
  m.api.click('auto');
  m.api.click('swap');
  assert.deepEqual(rows(),[original[0],original[2],original[1]]);
  if (!ClassicRules.binhValid(rows())) {
    assert.match(m.main.innerHTML,/Binh lủng/);
    m.api.click('submit');
    assert.equal(m.ctx.game.turn,0);
  }
  m.api.click('swap');
  m.api.click('submit');
  assert.deepEqual(Array.from(m.ctx.game.groups[0].flat()),original.flat());
});

test('Cát tê separates gục from waiting, then reveals one card per play and keeps both final tricks',()=>{
  const m=setup(),g=new ClassicRoom.Table('catte',100,3);
  Object.assign(m.ctx,{online:{code:'ABCDEF',round:1,remaining:30000,revision:1},
    memberAt:i=>({name:'P'+i,avatar:i,score:0}),Rooms:{turnTime:30000},startClock(){},rematchActions:()=>''});
  g.hands=[[0,4,8,12,16,24],[1,5,20,9,13,2],[3,7,11,15,19,23]];
  const draw=()=>{
    m.ctx.game=g.view(0);
    assert.ok(ClassicRoom.valid(m.ctx.game,3));
    m.api.renderOnline(true);
    return m.main.innerHTML;
  };
  const play=(c,action='play')=>assert.ok(g.move(g.turn,{action,c}));
  const drop=c=>play(c,'discard');
  assert.match(draw(),/Chưa có tùng/);
  play(0);drop(1);drop(3);
  play(4);drop(5);drop(7);
  play(8);play(20);drop(11);
  assert.doesNotMatch(draw(),/>Gục</);
  play(9);drop(15);drop(12);
  assert.deepEqual(g.active,[0,1]);
  assert.match(draw(),/>Gục</);
  assert.equal((draw().match(/class="duel-seat"/g)||[]).length,2);
  play(13);
  assert.match(draw(),/Đang dẫn/);
  assert.deepEqual(g.view(0).hands[1],[null]);
  drop(16);
  assert.equal(g.view(1).history[4].plays[1].shown,16);
  assert.match(draw(),/Thắng V5/);
  play(2);drop(24);
  assert.match(draw(),/P1 thắng ván/);
  assert.equal((draw().match(/won-trick/g)||[]).length,2);
  assert.deepEqual(g.deltas,[-100,200,-100]);
});
