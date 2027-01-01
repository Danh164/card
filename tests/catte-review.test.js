'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Cards = require('../games');
const ClassicRules = require('../classic-games');
const ClassicRoom = require('../classic-room');
const CatteReview = require('../catte-review');

const who = i => 'Ghế ' + i;
const card = (c, clickable, options) => c === null ? '<i>back</i>'
  : '<span class="card ' + (options?.hintClass || '') + '">' + c + '</span>';
function fixture() {
  const g = new ClassicRoom.Table('catte', 100, 3);
  g.hands = [[0,4,8,12,16,24],[1,5,20,9,13,2],[3,7,11,15,19,23]];
  const play = (c, action='play') => assert.ok(g.move(g.turn, {action,c}));
  const drop = c => play(c,'discard');
  return {g,play,drop};
}

test('Cát tê uses the best public card, not the opening card, for every legal block', () => {
  const g = new ClassicRoom.Table('catte',100,3);
  g.hands = [[0,2,3,5,6,7], [12,13,14,16,17,18], [4,8,20,44,48,51]];
  assert.equal(CatteReview.guide(g.view(0)),null);
  assert.ok(g.move(0,{action:'play',c:0}));
  assert.ok(g.move(1,{action:'play',c:12}));
  const visible = g.view(2);
  assert.deepEqual([...CatteReview.guide(visible).next],[20,44]);
  assert.equal(CatteReview.guide(g.view(1)),null);
  for (const c of visible.hands[0]) {
    const copy = Object.assign(Object.create(ClassicRoom.Table.prototype),structuredClone(g));
    assert.equal(CatteReview.legal(visible,c),copy.move(2,{action:'play',c}));
  }
  assert.ok(g.move(2,{action:'discard',c:44}));
  assert.equal(g.catteHistory[0].plays[2].c,null);
});

test('Cát tê marks every seat still at risk in round four and ends the timeline if only one survives', () => {
  const {g,play,drop}=fixture();
  play(0);drop(1);drop(3);
  play(4);drop(5);drop(7);
  assert.equal(CatteReview.atRisk(g.view(0),1),false);
  play(8);drop(20);drop(11);
  const view = g.view(1);
  assert.deepEqual(view.hands.map((_,i)=>CatteReview.atRisk(view,i)),[true,true,false]);
  assert.equal(CatteReview.timeline(view,who,0).match(/class="catte-step/g).length,6);
  play(12);drop(9);drop(15);
  const final = g.view(1);
  assert.equal(final.turn,-1);
  assert.equal(CatteReview.atRisk(final,0),false);
  const timeline=CatteReview.timeline(final,who,4);
  assert.equal(timeline.match(/class="catte-step/g).length,4);
  assert.doesNotMatch(timeline,/aria-current|Trưng|Chốt/);
  assert.match(CatteReview.panel(final,who,card,4),/Về kết quả/);
});

test('The first four recaps keep discards hidden, including after settlement. Final discards are public', () => {
  const {g,play,drop}=fixture();
  play(0);drop(1);drop(3);
  play(4);drop(5);drop(7);
  play(8);play(20);drop(11);
  play(9);drop(15);drop(12);
  play(13);drop(16);
  play(2);drop(24);
  const final = g.view(2);
  assert.ok(ClassicRoom.valid(final,3));
  for (const round of final.history) {
    const html = CatteReview.panel(final,who,card,round.round);
    assert.equal((html.match(/✓ Thắng/g)||[]).length,1);
    for (const p of round.plays.filter(p=>p.c===null)) {
      if (round.round < 5) {
        assert.match(html,/back<\/i><small>Úp/);
        // A bogus extra field must never make an early discard visible.
        p.shown=41;
        assert.equal(CatteReview.panel(final,who,card,round.round),html);
      } else assert.ok(html.includes('>'+p.shown+'</span><small>Bỏ'));
    }
  }
});

test('Local review keeps the deadline, cannot submit an accidental move and closes on arrival of the viewer turn', () => {
  const {g,play,drop}=fixture();
  const moves=[],clocks=[];
  const main={};
  const ctx=vm.createContext({
    Cards,ClassicRules,ClassicRoom,CatteReview,main,game:null,document:{},
    online:{code:'ABCDEF',round:1,revision:2,remaining:22800},
    Rooms:{turnTime:30000}, games:{catte:['Cát tê']},
    tableFX:{capture(){},stop(){},play(){},decor(){return '';}},
    card,memberAt:i=>({name:'P'+i,avatar:i,score:0}),
    roomAction:(_type,m)=>moves.push(m),startClock:deadline=>clocks.push(deadline),
    clearTimeout(){},sound(){},safe:String,mascot:()=>'',money:String,signed:String
  });
  const api=vm.runInContext(fs.readFileSync(require.resolve('../classic-table'),'utf8')+'\nclassicTable',ctx);
  const refresh=()=>{ctx.game=g.view(1);api.renderOnline(true);};
  play(0);drop(1);drop(3);
  refresh();
  api.click('catte-round',1);
  assert.match(main.innerHTML,/Xem lại vòng 1/);
  assert.equal(clocks[0],clocks.at(-1));
  play(4);
  refresh();
  assert.doesNotMatch(main.innerHTML,/catte-recap/);
  assert.match(main.innerHTML,/card playable">20</);
  api.click('select',20);
  api.click('catte-round',1);
  api.click('play');
  api.click('discard');
  assert.deepEqual(moves,[]);
  api.click('catte-round',0);
  api.click('discard');
  assert.deepEqual(moves.map(m=>[m.action,m.c]),[['discard',20]]);
});
