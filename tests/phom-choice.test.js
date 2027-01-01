'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const Cards=require('../games'),Rules=require('../classic-games'),Room=require('../classic-room');

// 7♥ can join either 5♥ 6♥ or 7♠ 7♦. 8♠ 9♠ 10♠ can still form a separate run.
const cards=[11,15,16,18,20,24,28,35,42];
function fixture(hand=cards){
  const g=new Room.Table('phom',100,4);
  const rest=Array.from({length:52},(_,c)=>c).filter(c=>c!==19&&!hand.includes(c));
  g.hands=[hand.slice(),rest.splice(0,9),rest.splice(0,9),rest.splice(0,9)];
  g.deck=rest;
  g.phase='draw';g.discard=19;g.discardOwner=3;
  g.phomHistory[3]=[{c:19,eaten:null}];g.throws[3]=1;
  return g;
}

test('Phỏm requires the exact chosen group, locks it once and rotates only the public outcome',()=>{
  const g=fixture();
  const options=g.eatOptions(0);
  assert.deepEqual(options,[[16,18,19],[11,15,19]]);
  assert.equal(g.view(0).canEat,true);
  const observer=g.view(1);
  assert.equal(observer.canEat,false);
  assert.ok(observer.hands[3].every(c=>c===null));
  assert.deepEqual(observer.melds[3],[]);
  assert.equal(observer.eatOptions,undefined);
  const original=JSON.stringify(g);
  for(const hand of [undefined,null,[],[11,15],[11,19,19],[11,15,19,42],[11,15,20],[16,18,17],[11,15,'19'],'11,15,19']){
    assert.equal(g.move(0,{action:'eat',hand}),false);
    assert.equal(JSON.stringify(g),original);
  }
  assert.equal(g.move(1,{action:'eat',hand:options[0]}),false);
  assert.ok(g.move(0,{action:'eat',hand:[19,15,11]}));
  assert.deepEqual(g.hands[0],cards.slice(2));
  assert.equal(g.phase,'discard');
  assert.equal(g.move(0,{action:'eat',hand:options[0]}),false);
  const after=g.view(1);
  assert.deepEqual(after.melds[3],[options[1]]);
  assert.deepEqual(after.discardHistory[2],[{c:19,eaten:3}]);
  assert.ok(after.hands[3].every(c=>c===null));
  assert.ok(Room.valid(after,4));
});

test('Phỏm offers every length of an Ace-low run and handles a unique option, bots and timeout',()=>{
  assert.deepEqual(Rules.phomOptions([44,48,0],4),[[44,48,0,4],[48,0,4]]);
  const solo=fixture([11,15,42]);
  assert.ok(solo.move(0,{action:'eat'}));
  assert.ok(solo.move(0,{action:'discard',c:42}));
  assert.equal(solo.turn,-1);
  const bot=fixture(),timed=fixture();
  assert.ok(bot.bot());
  assert.ok(bot.bot());
  assert.ok(timed.expire());
  assert.equal(timed.turn,1);
  assert.deepEqual(timed.hands,bot.hands);
  assert.deepEqual(timed.melds,bot.melds);
  assert.equal(timed.discard,bot.discard);
  const instant=fixture([11,15]);
  assert.ok(instant.expire());
  assert.equal(instant.notice,'Ù');
  assert.equal(instant.turn,-1);
});

test('Phỏm previews match the referee after either choice and never count locked cards again',()=>{
  for(const hand of fixture().eatOptions(0)){
    const g=fixture();
    const preview=Rules.phomPreview(cards.filter(c=>!hand.includes(c)));
    assert.ok(g.move(0,{action:'eat',hand}));
    assert.deepEqual(Rules.phomPreview(g.hands[0],preview.discard),preview);
    assert.ok(g.move(0,{action:'discard',c:preview.discard}));
    assert.deepEqual(g.phomResult(0),{groups:[hand,...preview.groups],points:preview.points,deadwood:preview.deadwood});
  }
});

test('Phỏm supports all 27 groups sharing the middle card of a ten-card run',()=>{
  const g=fixture([3,7,11,15,23,27,31,35,39]);
  const options=g.eatOptions(0);
  assert.equal(new Set(options.map(cs=>cs.join(','))).size,27);
  assert.ok(options.every(cs=>cs.includes(19)&&Rules.isMeld(cs)));
  assert.ok(g.move(0,{action:'eat',hand:options[0]}));
  assert.equal(g.notice,'Ù');
  assert.equal(g.turn,-1);
  for(let i=0;i<4;i++)assert.ok(Room.valid(g.view(i),4));
});

function renderRoom(g,seat=0){
  const moves=[];
  const ctx=vm.createContext({
    game:g.view(seat),online:{code:'ABCDEF',round:1,revision:1,remaining:30000},
    main:{},document:{},ClassicRules:Rules,ClassicRoom:Room,Cards,Rooms:{turnTime:30000},
    games:{phom:['Phỏm']},tableFX:{capture(){},stop(){},decor(){return '';},play(){}},
    memberAt:i=>({name:'P'+i,avatar:i,score:0}),money:String,signed:String,safe:String,
    card:(c,clickable,opt)=>'<span class="card '+(opt?.hintClass||'')+'">'+c+'</span>',
    sound(){},clearTimeout(){},startClock(){},mascot:()=>'',roomAction:(type,msg)=>moves.push({...msg}),
  });
  vm.runInContext(fs.readFileSync(require.resolve('../classic-table'),'utf8')+'\nthis.table=classicTable;',ctx);
  ctx.table.renderOnline(true);
  return {ctx,click:ctx.table.click,html:()=>ctx.main.innerHTML,moves};
}

test('Phỏm picker stays private, sorting preserves selection, previews do not send moves',()=>{
  const g=fixture(),m=renderRoom(g);
  assert.doesNotMatch(renderRoom(g,1).html(),/classic-phom-choice|phom-incoming|phom-preview/);
  assert.equal((m.html().match(/class="card phom-incoming"/g)||[]).length,2);
  assert.match(m.html(),/data-do="classic-eat" disabled/);
  m.click('eat');m.click('phom-choice',1);m.click('sort');
  assert.equal(m.moves.length,0);
  assert.match(m.html(),/data-i="1" aria-pressed="true"/);
  m.click('eat');
  assert.equal(m.moves.length,1);
  assert.deepEqual(m.moves[0],{action:'eat',hand:[11,15,19]});
  assert.ok(g.move(0,m.moves[0]));
  m.ctx.game=g.view(0);
  m.ctx.table.renderOnline(true);
  assert.match(m.html(),/data-from="3" data-to="0"/);
  m.click('select',42);
  assert.match(m.html(),/phom-preview/);
  assert.match(m.html(),new RegExp(Rules.phomPreview(g.hands[0],42).points+' điểm rác'));
  assert.equal(m.moves.length,1);
  m.click('discard');
  assert.deepEqual(m.moves[1],{action:'discard',c:42});
  const unique=renderRoom(fixture([11,15,42]));
  assert.doesNotMatch(unique.html(),/classic-phom-choice/);
  unique.click('eat');
  assert.deepEqual(unique.moves[0],{action:'eat',hand:[11,15,19]});
  const draw=renderRoom(fixture());
  draw.click('phom-choice',0);draw.click('draw');
  assert.deepEqual(draw.moves,[{action:'draw'}]);
});
