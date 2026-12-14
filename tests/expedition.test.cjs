const assert = require('node:assert/strict');
const E = require('../expedition-engine.js');
const clone = s => JSON.parse(JSON.stringify(s));
const best = s => E.moveIndices(s).sort((a,b)=>{
  const x=E.preview(s,a),y=E.preview(s,b);
  return y.gain-x.gain||y.points-x.points;
})[0];
assert.deepEqual(E.start(123),E.start(123));
assert.notDeepEqual(E.start(123).board,E.start(124).board);
assert.equal(E.valid({}),false);
assert.equal(E.valid({...E.start(1),route:'__proto__',stage:2}),false);
assert.equal(E.select(E.start(2),'ice'),false);
assert.equal(E.play(E.start(1),-1),null);
const hold=E.start(81);
const before=clone(hold);assert.equal(E.play(hold,1.5),null);assert.deepEqual(hold,before);

function playRun(seed,route,relic) {
  const state=E.start(seed);
  for(let step=0;step<70;step++){
    assert.ok(E.valid(clone(state)),`invalid state: ${seed}, ${state.stage}, ${state.status}`);
    if(state.status==='won'||state.status==='lost')return state;
    if(state.status==='route') {assert.ok(E.select(state,route));continue;}
    if(state.status==='relic') {assert.ok(E.select(state,relic));continue;}
    const idx=best(state);assert.notEqual(idx,undefined,'board must not deadlock');
    const restored=clone(state), effect=E.play(state,idx);
    assert.ok(effect);assert.deepEqual(E.play(restored,idx),effect);assert.deepEqual(restored,state);
    assert.ok(state.board.every(Boolean));
  }
  throw Error('run never finished');
}
for(const route of Object.keys(E.ROUTES))for(const relic of Object.keys(E.RELICS)){
  let wins=0;
  for(let seed=1;seed<=40;seed++)if(playRun(seed*125951,route,relic).status==='won')wins++;
  assert.ok(wins>=28,`${route} / ${relic}: only ${wins} of 40 winnable by useful moves`);
  console.log(route,relic,wins+'/40 complete with goal-aware moves');
}
function fixture(relic='flint'){
 const s=E.start(129);s.status='route';E.select(s,'ice');s.status='relic';E.select(s,relic);return s;
}
const normal=fixture(), packed=fixture('pack');
assert.equal(packed.moves-normal.moves,5);
for (const relic of ['flint','pack']){
  const s=fixture(relic);s.turn=2;s.target=1000;const old=s.targetFruit;
  const effect=E.play(s,best(s));
  assert.equal(effect.shield,true);assert.equal(!!effect.froze,relic!=='flint');assert.notEqual(s.targetFruit,old);
}
const s=fixture('fuse');
s.board=Array.from({length:E.SIZE},(_,i)=>({kind:1+((i+Math.floor(i/E.W))%2),ice:false}));
for(let i=0;i<5;i++)s.board[i].kind=0;
assert.equal(E.preview(s,0).bomb,true);assert.equal(E.preview({...s,relic:'pack'},0).bomb,false);
E.play(s,0);assert.ok(s.board.some(t=>t.kind===E.BOMB));
const chain=fixture();
chain.board[0]={kind:E.BOMB,ice:false};chain.board[1]={kind:E.BOMB,ice:false};chain.board[2]={kind:1,ice:true};
const effect=E.play(chain,0);assert.equal(effect.fired,2);assert.ok(effect.thaw.includes(2));
assert.equal(new Set(effect.popped).size,effect.popped.length);
const end=fixture();end.moves=1;end.progress=end.target-1;end.board[0]={kind:E.BOMB,ice:false};
E.play(end,0);assert.equal(end.status,'won');assert.equal(end.moves,0);assert.equal(E.play(end,0),null);
console.log('PASS: 240 runs, both routes, all relics, deterministic resume, boss shields, chain, last-move win');
