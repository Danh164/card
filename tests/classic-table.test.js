'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const Cards=require('../games'),ClassicRules=require('../classic-games');
const code=fs.readFileSync(path.join(__dirname,'../classic-table.js'),'utf8');
function setup(){
  const main={innerHTML:'',className:''}, frames=[];
  const ctx=vm.createContext({main,game:null,ClassicRules,Cards,games:Object.fromEntries(ClassicRules.ids.map(id=>[id,[id]])),
    tableFX:{stop(){}}, clearSoloClock(){},clearTimeout(){},timer:null,faceDown:new Set(),selection:[],dialog:{open:false},
    window:{scrollTo(){}},document:{hidden:false},renderHeader(){},profile:{fast:true},setTimeout:f=>{frames.push(f);return frames.length;},
    card:c=>'<span class="card">'+(c==null?'back':c)+'</span>',button:(a,b)=>'<button>'+b+'</button>',sound(){},notify(){}});
  vm.runInContext(code+'\nthis.api=classicTable;',ctx);return {ctx,api:ctx.api,main,frames};
}
test('Each new game renders a playable initial state and dedicated action buttons',()=>{
  const m=setup();
  for(const id of ClassicRules.ids){
    m.api.start(id);
    assert.match(m.main.innerHTML,/Chơi luyện tập/);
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
