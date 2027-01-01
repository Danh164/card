'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Cards = require('../games');
const Rules = require('../classic-games');
const Room = require('../classic-room');
const SamGuide = require('../sam-guide');

function table(hands, owner = 0, lead = null, passed = []) {
  const g = new Room.Table('sam', 100, hands.length);
  for (let i = 0; i < hands.length; i++) assert.ok(g.move(i, { action: 'decline' }));
  Object.assign(g, { hands, owner, table:lead && Rules.samCombo(lead), passed });
  return g;
}
function assess(view) {
  return SamGuide.assess(view, Rules.samMoves(view.hands[0], view.table));
}

test('Sâm skips folded seats, respects rotated views and uses only public information', () => {
  const g = table([[4,8,12,40,41],[17,21],[20],[24,26]],3,[0],[1]);
  const view = g.view(0);
  const watch = assess(view);
  assert.deepEqual(watch, { target:2, highest:[40,41], risky:[4,8,12], pass:true });
  g.hands[2] = [51];
  assert.deepEqual(assess(g.view(0)),watch);
  assert.equal(assess(g.view(2)),null);
  g.turn=3; g.owner=2; g.passed=[0];
  g.hands=[[17,21],[51],[24,26],[4,8,12,40,41]];
  assert.deepEqual(assess(g.view(3)),watch);
  g.passed=[];
  assert.equal(assess(g.view(3)),null);
});

test('Sâm flags only moves for which some legal last single can trigger actual đền làng', () => {
  // Compare public guidance with every possible hidden rank, both on a fresh
  // lead and when passing resets play to the current owner of the pile.
  for (const reset of [false,true]) {
    for (const lead of [null,0,20,36,44]) {
      if (reset && lead===null) continue;
      const fixture = c => table([[4,8,24,28,32,40,44],[c],[13,17]],reset?1:2,
        lead===null?null:[lead],reset?[2]:[]);
      const v = fixture(1).view(0);
      const watch = assess(v);
      const singles = Rules.samMoves(v.hands[0],v.table).filter(m=>m.n===1);
      const actions = singles.map(m=>({action:'play',hand:m.cards}));
      if (v.table) actions.push({action:'pass'});
      for (const action of actions) {
        let possible=false;
        for (let c=3;c<52;c+=4) {
          const g=fixture(c);
          assert.ok(g.move(0,action));
          assert.equal(g.turn,1);
          if (g.move(1,{action:'play',hand:[c]}) && g.samDen===0) possible=true;
        }
        const risk = action.action==='pass'?watch?.pass:watch?.risky.includes(action.hand[0]);
        assert.equal(!!risk,possible,JSON.stringify({lead,reset,action}));
      }
    }
  }
});

test('Sâm suppresses impossible single warnings and preserves multi-card hints', () => {
  const g=table([[4,5,8,9,10,11,12],[13],[22,23]]);
  const watch=assess(g.view(0));
  assert.deepEqual(watch.risky,[]); // the whole intervening rank is in this hand
  assert.equal(watch.pass,false);
  assert.equal(SamGuide.mark(watch,[4,5])(12,'muted'),'muted');
  g.table=Rules.samCombo([0,1]);
  assert.equal(assess(g.view(0)),null);
  g.table=Rules.samCombo([20]);
  assert.equal(assess(g.view(0)),null);
  g.table=null;
  g.samReporter=0;
  assert.equal(assess(g.view(0)),null);
  g.samReporter=null;
  g.samPhase='declare';
  assert.equal(assess(g.view(0)),null);
  const winning=table([[4,8,12],[1],[20,30]]).view(0);
  const choices=Rules.samMoves(winning.hands[0],null);
  const prioritized=SamGuide.prioritize(choices,assess(winning),3);
  assert.equal(prioritized[0].n,3);
  assert.equal(prioritized[1].high,3);
  assert.deepEqual(new Set(prioritized),new Set(choices));
});

test('The strongest Sâm hint changes only local selection, preserving the explicit play action', () => {
  const g=table([[4,5,8,12,24,37,40,44],[15,19],[20],[26,30]],3,[0],[1]);
  const sent=[];
  const ctx=vm.createContext({
    Cards,ClassicRules:Rules,ClassicRoom:Room,SamGuide,game:g.view(0),main:{},document:{},
    profile:{avatar:0},games:{sam:['Sâm']},online:{code:'SAMABC',round:1,remaining:30000,revision:1},
    tableFX:{capture(){},stop(){},decor:()=>'',play(){}},
    clearTimeout(){},Rooms:{turnTime:30000},startClock(){},memberAt:i=>({name:'P'+i,avatar:i,score:0}),
    sound(){},mascot:()=>'',safe:String,signed:String,money:String,
    card:(c,on,opts)=>'<i class="'+(opts?.hintClass||'')+'" id="'+c+'"></i>',
    roomAction:(type,msg)=>sent.push(msg)
  });
  vm.runInContext(fs.readFileSync(require.resolve('../classic-table'),'utf8')+'\nthis.table=classicTable;',ctx);
  ctx.table.renderOnline(true);
  const html=()=>ctx.main.innerHTML;
  const click=(action,c)=>ctx.table.click(action,c);
  assert.match(html(),/data-target="2"/);
  assert.match(html(),/sam-pass-risk/);
  assert.match(html(),/sam-risk" id="8"/);
  assert.match(html(),/sam-highest" id="44"/);
  click('select',8);
  assert.match(html(),/sam-play-risk/);
  click('sam-high');
  assert.doesNotMatch(html(),/sam-play-risk/);
  assert.equal(sent.length,0);
  click('play');
  assert.deepEqual(Array.from(sent[0].hand),[44]);
  click('clear');
  click('hint');
  click('play');
  assert.deepEqual(Array.from(sent[1].hand),[44]);
});
