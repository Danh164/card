'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../games'),R=require('../classic-games');
const deck=()=>Array.from({length:52},(_,i)=>i);
test('Sâm recognizes rank-only combinations, rejects 2 in a straight and permits quads to block a lone 2',()=>{
  assert.equal(R.samCombo([0,1]).type,'Đôi');
  assert.equal(R.samCombo([0,4,8]).type,'Sảnh');
  assert.equal(R.samCombo([40,44,48]),null);
  assert.equal(R.samBeats(R.samCombo([1]),R.samCombo([0])),false);
  assert.equal(R.samBeats(R.samCombo([0,1,2,3]),R.samCombo([48])),true);
});
test('Ba lá handles all 3-card score types and ties',()=>{
  assert.equal(R.baScore([32,36,40]),10);
  assert.equal(R.baScore([44,48,0]),6);
  assert.equal(R.baScore([28,29,30]),0);
  const g=new R.Game('bala',deck());g.reveal();assert.equal(g.turn,-1);
});
test('Mậu binh arranges all 13 distinct cards, rejects incomplete or foul partitions, resolves all three rows',()=>{
  for(let n=0;n<10;n++){
    const g=new R.Game('maubinh');
    assert.ok(R.binhValid(g.botGroups));assert.equal(g.binhSubmit(),false);
    assert.ok(g.putGroup(0,g.hands[0].slice(0,3)));assert.equal(g.putGroup(1,[g.hands[0][0]]),false);
    assert.ok(g.returnGroup(0));g.auto();assert.ok(R.binhValid(g.groups));
    assert.deepEqual([...g.groups.flat()].sort((a,b)=>a-b),g.hands[0]);
    assert.ok(g.binhSubmit());assert.equal(g.turn,-1);assert.equal(g.scores.length,3);
  }
});
test('Phỏm recognizes sets and same-suit consecutive runs, never reuses a meld card',()=>{
  assert.equal(R.isMeld([0,1,2]),true);assert.equal(R.isMeld([0,4,8]),true);assert.equal(R.isMeld([0,5,8]),false);
  const r=R.phomBest([0,1,2,4,8,20]);assert.equal(new Set(r.groups.flat()).size,r.groups.flat().length);
  assert.equal(r.groups.flat().length+r.deadwood.length,6);
});
test('Sâm, Cát tê and Phỏm finish many randomized solo rounds with legal actions',()=>{
  for(const id of ['sam','catte','phom']){
    for(let n=0;n<30;n++){
      const g=new R.Game(id);let steps=0;
      while(g.turn>=0&&steps++<100){
        if(g.turn===1){assert.ok(g.bot(),id);continue;}
        let ok;
        if(id==='sam'){
          const m=R.samMoves(g.hands[0],g.table)[0];ok=m?g.samPlay(0,m.cards):g.samPass(0);
        }else if(id==='catte'){
          const h=g.hands[0],c=g.lead?h.find(c=>c%4===g.lead.c%4&&C.value(c)>C.value(g.lead.c)):h[0];
          ok=g.catPlay(0,c??h[0],c==null);
        }else {
          if(g.phase==='draw'){assert.ok(g.phomDraw(0,g.canEat(0)));if(g.turn<0)break;}
          ok=g.phomDiscard(0,g.hands[0][0]);
        }
        assert.ok(ok,id);
      }
      assert.equal(g.turn,-1,id+' must finish');
      assert.ok(g.winner===null||g.winner===0||g.winner===1);
    }
  }
});

test('Sâm guide matches legal replies and suggests completions for a partial hand',()=>{
  const h=[0,4,5,8,9,10,12,16,48,49],table=R.samCombo([0,1]),moves=R.samMoves(h,table);
  const open=R.samGuide(moves,table,[],undefined);
  assert.equal(open.next.has(0),false);assert.equal(open.next.has(4),true);
  const partial=R.samGuide(moves,table,[8],8);
  assert.equal(partial.next.has(9),true);assert.equal(partial.next.has(10),true);
  assert.ok(partial.choices.every(m=>R.samBeats(m,table)&&m.cards.includes(8)));
  const exact=R.samGuide(moves,table,[8,9],8);
  assert.equal(exact.exact.type,'Đôi');assert.equal(exact.alternatives.has(4),true);
  const lead=R.samGuide(R.samMoves(h,null),null,[8],8);
  assert.ok(lead.choices.some(m=>m.type==='Sảnh'));assert.ok(lead.choices.some(m=>m.type==='Sám'));
});
