'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const Cards=require('../games'), ClassicRules=require('../classic-games'), ClassicRoom=require('../classic-room');
const code=['ba-la.js','classic-table.js'].map(file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')).join('\n');

function setup(){
  const table=new ClassicRoom.Table('bala',100,3);
  const main={innerHTML:'',className:''}, moves=[];
  const ctx=vm.createContext({
    main,document:{},window:{scrollTo(){}},Cards,ClassicRules,ClassicRoom,games:{bala:['Ba lá']},
    game:table.view(0),online:{round:1,code:'AAA222',revision:1,remaining:30000},
    Rooms:{turnTime:30000},memberAt:i=>({name:'P'+i,avatar:0,score:0}),
    startClock(){},roomAction:(type,data)=>moves.push({type,...data}),renderHeader(){},
    tableFX:{stop(){},capture(){},play(){},decor(){return ''}},
    clearTimeout,card:c=>c===null?'<i>back</i>':'<span>'+c+'</span>',
    safe:String,mascot:()=>'',signed:String,profile:{motion:false},money:String
  });
  vm.runInContext(code+'\nthis.ba=BaLa;this.api=classicTable;',ctx);
  return {ctx,table,ba:ctx.ba,api:ctx.api,main,moves};
}
test('Ba lá shows the actual sum and ranks only public hands including ties',()=>{
  const {ba}=setup();
  assert.equal(ba.breakdown([44,48,24],2),'1 + 2 + 9 = 12 → 2 nút');
  assert.equal(ba.breakdown([32,36,40],10),'J · Q · K → Ba tây');
  const visible={revealed:[false,false,false],scores:[10,0,0]};
  assert.deepEqual([...ba.leaders(visible)],[]);
  visible.revealed=[false,true,true];
  assert.deepEqual([...ba.leaders(visible)],[1,2]);
  visible.revealed[0]=true;
  assert.deepEqual([...ba.leaders(visible)],[0]);
});

test('Peeking is local, ignores repeated or unknown cards and locks after submitting',()=>{
  const {ba,table,moves}=setup(), draft=ba.create();
  const state=table.view(0);
  const render=()=>ba.layout(state,draft,String,()=>({avatar:0,score:0}),()=>'',()=>{}).own;
  assert.equal((render().match(/data-peek=/g)||[]).length,3);
  assert.equal(draft.peek(9),false);
  assert.equal(draft.peek(0),true);
  assert.equal(draft.peek(0),false);
  assert.equal(draft.peek(2),true);
  assert.equal((render().match(/data-peek=/g)||[]).length,1);
  assert.match(render(),/Đã hé 2\/3/);
  assert.deepEqual(table.view(1).hands[2],[null,null,null]);
  assert.equal(table.revealed[0],false);
  draft.submit(move=>moves.push(move));
  draft.submit(move=>moves.push(move));
  assert.equal(draft.peek(1),false);
  assert.equal(moves.length,1);
  assert.deepEqual(Object.keys(moves[0]),['action']);
  assert.equal(moves[0].action,'reveal');
});

test('Ba lá submits only once even on rerender and unlocks a lost submission on reconnect',()=>{
  const {ctx,api,moves,main}=setup();
  api.renderOnline(true);
  api.click('reveal');api.click('reveal');
  api.renderOnline(false);api.click('reveal');
  assert.equal(moves.length,1);
  assert.doesNotMatch(main.innerHTML,/data-peek=/);
  ctx.online.resumed=true;
  api.renderOnline(true);
  assert.equal((main.innerHTML.match(/data-peek=/g)||[]).length,3);
  api.click('reveal');
  assert.equal(moves.length,2);
});

test('Ba lá ignores late clicks and does not reveal another seat after timeout',()=>{
  const {ctx,api,table,moves}=setup();
  ctx.online.remaining=0;
  api.renderOnline(true);api.click('reveal');
  assert.equal(moves.length,0);
  table.expire();ctx.game=table.view(0);
  ctx.online.revision++;ctx.online.remaining=30000;
  api.renderOnline(true);api.click('reveal');
  assert.equal(moves.length,0);
  assert.equal(table.turn,1);
});
