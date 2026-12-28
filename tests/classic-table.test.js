'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const Cards=require('../games'),ClassicRules=require('../classic-games');
const code=fs.readFileSync(path.join(__dirname,'../classic-table.js'),'utf8');
function setup(){
  const main={innerHTML:'',className:''}, frames=[];
  const ctx=vm.createContext({main,game:null,online:null,ClassicRules,Cards,games:Object.fromEntries(ClassicRules.ids.map(id=>[id,[id]])),
    tableFX:{stop(){}}, clearSoloClock(){},clearTimeout(){},timer:null,faceDown:new Set(),selection:[],dialog:{open:false},
    window:{scrollTo(){}},document:{hidden:false},renderHeader(){},profile:{fast:true,stake:100,coins:10000},setTimeout:f=>{frames.push(f);return frames.length;},
    card:c=>'<span class="card">'+(c==null?'back':c)+'</span>',button:(a,b)=>'<button>'+b+'</button>',sound(){},notify(){},money:String,signed:n=>String(n),settle(){ctx.profile.coins+=ctx.game.delta;}});
  vm.runInContext(code+'\nthis.api=classicTable;',ctx);return {ctx,api:ctx.api,main,frames};
}
test('Each new game renders a playable initial state and dedicated action buttons',()=>{
  const m=setup();
  for(const id of ClassicRules.ids){
    m.api.start(id);
    assert.match(m.main.innerHTML,/Chơi với máy/);
    assert.match(m.main.innerHTML,/Lượt bạn/);
    assert.match(m.main.innerHTML,new RegExp('classic-'+({sam:'play',bala:'reveal',catte:'play',maubinh:'submit',phom:'discard'}[id])));
    assert.equal(m.ctx.game.id,id);
  }
});
test('Ba lá reveals, Mậu binh auto-arranges, and Phỏm discards through the interface',()=>{
  const m=setup();
  m.api.start('bala');m.api.click('reveal');assert.equal(m.ctx.game.turn,-1);assert.match(m.main.innerHTML,/Ván mới/);
  m.api.start('maubinh');m.api.click('auto');assert.ok(ClassicRules.binhValid(m.ctx.game.groups));m.api.click('submit');assert.equal(m.ctx.game.turn,-1);
  m.api.start('phom');const card=m.ctx.game.hands[0][0];
  m.api.click('select',card);m.api.click('discard');assert.equal(m.ctx.game.throws[0],1);
  m.api.stop();
});

test('3-device room views render opponent seats and send only moves, never cards from opponents',()=>{
  const m=setup(), Table=require('../classic-room').Table;
  const moves=[];
  Object.assign(m.ctx,{
    online:{code:'ABCDEF',round:1,remaining:30000}, memberAt:i=>({name:'P'+i,avatar:i%4,score:0}),
    safe:String, mascot:()=>'<i class="avatar"></i>', Rooms:{turnTime:30000}, startClock(){},
    roomAction:(type,msg)=>moves.push({type,...msg}), rematchActions:()=>'<button>Chơi tiếp</button>'
  });
  for(const id of ClassicRules.ids){
    m.ctx.online.round++;
    const game=new Table(id,100,3);
    m.ctx.game=game.view(0);
    m.api.renderOnline(true);
    assert.equal((m.main.innerHTML.match(/class="classic-seat /g)||[]).length,2);
    assert.match(m.main.innerHTML,/Phòng ABCDEF/);
    if(id==='sam'){
      m.api.click('hint');m.api.click('play');
      assert.equal(moves.at(-1).action,'play');
      assert.ok(moves.at(-1).hand.every(c=>game.hands[0].includes(c)));
    }
    if(id==='bala'){m.api.click('reveal');assert.equal(moves.at(-1).action,'reveal');}
    if(id==='maubinh'){m.api.click('auto');m.api.click('submit');assert.equal(moves.at(-1).action,'submit');assert.ok(ClassicRules.binhValid(moves.at(-1).groups));}
    if(id==='catte'||id==='phom'){m.api.click('select',game.hands[0][0]);m.api.click(id==='catte'?'play':'discard');assert.equal(moves.at(-1).c,game.hands[0][0]);}
    while(game.turn>=0)game.expire();
    m.ctx.game=game.view(0,game.deltas[0]);m.api.renderOnline(true);
    assert.match(m.main.innerHTML,/Chơi tiếp/);
  }
});

test('solo Ba lá settles virtual wallet only once even on rerender',()=>{
  const m=setup();m.api.start('bala');m.api.click('reveal');
  const expected=10000+m.ctx.game.delta;assert.equal(m.ctx.profile.coins,expected);
  m.api.render();assert.equal(m.ctx.profile.coins,expected);
});
