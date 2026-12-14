/* Fruit Expedition: deterministic rules, independent of the classic save. */
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FruitExpedition = api;
})(globalThis, () => {
  'use strict';
  const W = 7, H = 8, SIZE = W * H, BOMB = 4;
  const ROUTES = {
    ice: {name:'霜冻果窟', icon:'❄️', target:8, moves:18},
    storm: {name:'风暴果桥', icon:'⚡', target:8, moves:17}
  };
  const RELICS = {
    fuse:{name:'短引信', icon:'🧨', detail:'终战：连消 4 个就生成炸弹，通常要 6 个。'},
    flint:{name:'暖阳石', icon:'☀️', detail:'终战：阻挡巨兽的冻结反击。'},
    pack:{name:'远征口粮', icon:'🎒', detail:'终战：额外获得 5 步。'}
  };
  const point = i => [Math.floor(i / W), i % W];
  function neighbors(i) {
    const [r,c] = point(i);
    return [r ? i-W : -1, r+1<H ? i+W : -1, c ? i-1 : -1, c+1<W ? i+1 : -1].filter(n => n>=0);
  }
  function random(s) {
    let n = s.rng;
    n ^= n << 13; n ^= n >>> 17; n ^= n << 5;
    s.rng = n >>> 0;
    return s.rng / 4294967296;
  }
  const choose = (s, array) => array[Math.floor(random(s) * array.length)];
  const fruit = s => Math.floor(random(s) * 4);

  function group(s,i) {
    const tile = s.board[i];
    if (!tile || tile.ice || tile.kind >= BOMB) return [];
    const seen = new Set([i]), queue = [i];
    while (queue.length) {
      for (const j of neighbors(queue.pop())) {
        if (!seen.has(j) && s.board[j]?.kind === tile.kind && !s.board[j].ice) {
          seen.add(j); queue.push(j);
        }
      }
    }
    return [...seen];
  }

  function moveIndices(s) {
    const used = new Set(), options = [];
    for (let i=0;i<SIZE;i++) {
      if (used.has(i)) continue;
      const tile = s.board[i];
      if (!tile || tile.ice) continue;
      if (tile.kind === BOMB) { options.push(i); continue; }
      const cells = group(s,i);
      cells.forEach(j => used.add(j));
      if (cells.length >= 2) options.push(i);
    }
    return options;
  }

  function ensureMove(s) {
    if (moveIndices(s).length) return false;
    const candidates = s.board.map((t,i) => t && !t.ice ? i : -1).filter(i=>i>=0);
    const spots = new Set(candidates);
    for (const i of candidates) {
      const j = neighbors(i).find(n=>spots.has(n));
      if (j === undefined) continue;
      const donor = candidates.find(n=>n!==i && s.board[n].kind===s.board[i].kind);
      if (donor !== undefined) [s.board[j],s.board[donor]]=[s.board[donor],s.board[j]];
      else s.board[j]={kind:s.board[i].kind,ice:false};
      return true;
    }
    return false;
  }

  function setup(s, stage) {
    s.stage=stage; s.status='playing'; s.progress=0; s.turn=0; s.biggest=0;
    if (stage===1) { s.target=16; s.moves=15; s.targetFruit=fruit(s); }
    if (stage===2) { s.target=ROUTES[s.route].target; s.moves=ROUTES[s.route].moves; }
    if (stage===3) { s.target=30; s.moves=18+(s.relic==='pack'?5:0); s.targetFruit=fruit(s); }
    s.board=[];
    for (let i=0;i<SIZE;i++) {
      const [r,c]=point(i), roll=random(s);
      const above=r&&s.board[i-W].kind, left=c&&s.board[i-1].kind;
      const kind=c&&roll<.34 ? left : r&&roll<.54 ? above : fruit(s);
      s.board.push({kind,ice:false});
    }
    if(stage===1) s.board[SIZE-W+3]={kind:BOMB,ice:false};
    if (stage===2 && s.route==='ice') {
      const spots=Array.from({length:SIZE-2*W},(_,i)=>i+W);
      for (let n=0;n<s.target;n++) {
        const pos=Math.floor(random(s)*spots.length);
        s.board[spots.splice(pos,1)[0]].ice=true;
      }
    }
    ensureMove(s);
    return s;
  }

  function start(seed) {
    const id=(Number(seed)>>>0)||1;
    return setup({version:1,seed:id,rng:id,route:null,relic:null,score:0,totalMoves:0,largest:0},1);
  }

  function select(s, name) {
    if (s.status==='route' && Object.hasOwn(ROUTES,name)) { s.route=name; setup(s,2); return true; }
    if (s.status==='relic' && Object.hasOwn(RELICS,name)) { s.relic=name; setup(s,3); return true; }
    return false;
  }

  function refill(s) {
    for (let c=0;c<W;c++) {
      let write=c+W*(H-1);
      for (let i=write;i>=0;i-=W) if (s.board[i]) {s.board[write]=s.board[i];write-=W;}
      for (let i=write;i>=0;i-=W) {
        const below=s.board[i+W];
        s.board[i]={kind:below && below.kind<BOMB && random(s)<.38 ? below.kind : fruit(s),ice:false};
      }
    }
  }

  function preview(s,i,land=i) {
    if(!Number.isInteger(i)||i<0||i>=SIZE||!Number.isInteger(land)||land<0||land>=SIZE) return null;
    const tile=s.board[i];
    if (!tile || tile.ice || (tile.kind!==BOMB&&land!==i)) return null;
    const direct=tile.kind===BOMB ? [] : group(s,i);
    if (tile.kind!==BOMB && direct.length<2) return null;
    const popped=new Set(direct), thaw=new Set(), fired=new Set(), waves=[];
    const pending=[];
    const merged=tile.kind===BOMB&&land!==i&&s.board[land].kind===BOMB;
    if(tile.kind===BOMB) {
      popped.add(i);fired.add(i);
      if(merged) {popped.add(land);fired.add(land);}
      pending.push({center:land,radius:merged?2:1,merge:merged});
    }
    while(pending.length) {
      const wave=pending.shift(), j=wave.center;
      waves.push(wave);
      const [r,c]=point(j), rad=wave.radius;
      for(let nr=Math.max(0,r-rad);nr<=Math.min(H-1,r+rad);nr++) {
        for(let nc=Math.max(0,c-rad);nc<=Math.min(W-1,c+rad);nc++) {
          const k=nr*W+nc, t=s.board[k];
          if(t.ice) thaw.add(k);
          else {
            popped.add(k);
            if(t.kind===BOMB&&!fired.has(k)) {
              fired.add(k);
              pending.push({center:k,radius:1,merge:false});
            }
          }
        }
      }
    }
    for(const j of popped) for(const k of neighbors(j)) if(s.board[k].ice) thaw.add(k);
    let gain=0;
    const targetCount=[...popped].filter(j=>s.board[j].kind===s.targetFruit).length;
    if (s.stage===1) gain=targetCount;
    else if (s.stage===2) gain=s.route==='ice' ? thaw.size : (direct.length>=8?2:direct.length>=5?1:0)+fired.size;
    else gain=targetCount+(direct.length>=5?2:0)+fired.size*2;
    const threshold=s.relic==='fuse'?4:6;
    return {popped:[...popped],thaw:[...thaw],fired:fired.size,waves,merged,from:i,land,gain,direct:direct.length,bomb:direct.length>=threshold,
      points:popped.size*10+gain*20+fired.size*65+(direct.length>=5?30:0)};
  }

  function play(s,i,land=i) {
    if (s.status!=='playing' || !Number.isInteger(i) || i<0 || i>=SIZE) return null;
    const effect=preview(s,i,land);
    if (!effect) return null;
    s.turn++;s.totalMoves++;s.moves--;
    s.progress+=effect.gain;
    s.score+=effect.points;
    s.biggest=Math.max(s.biggest,effect.direct);
    s.largest=Math.max(s.largest,effect.direct);
    effect.thaw.forEach(j=>{s.board[j].ice=false;});
    effect.popped.forEach(j=>{s.board[j]=null;});
    if (effect.bomb) s.board[i]={kind:BOMB,ice:false};
    refill(s);
    if (s.progress>=s.target) {
      s.score+=s.moves*25;
      s.status=['','route','relic','won'][s.stage];
    } else if (s.moves<=0) s.status='lost';
    else if (s.stage===3 && s.turn%3===0) {
      s.targetFruit=(s.targetFruit+1+Math.floor(random(s)*3))%4;
      if(s.relic!=='flint') {
        const choices=s.board.map((t,j)=>t.kind<BOMB&&!t.ice?j:-1).filter(j=>j>=0);
        // Keep the boss from locking more than half the board.
        if(s.board.filter(t=>t.ice).length<18 && choices.length) {
          s.board[choose(s,choices)].ice=true;
          effect.froze=true;
        }
      }
      effect.shield=true;
    }
    if(s.status==='playing') effect.recovered=ensureMove(s);
    return effect;
  }

  function valid(s) {
    return Boolean(s && s.version===1 && Number.isInteger(s.seed) && s.seed>0 && s.seed<=0xffffffff && Number.isInteger(s.rng) && s.rng>0 && s.rng<=0xffffffff &&
      [1,2,3].includes(s.stage) && ['playing','route','relic','won','lost'].includes(s.status) &&
      (s.stage===1 || Object.hasOwn(ROUTES,s.route)) && (s.stage<3 || Object.hasOwn(RELICS,s.relic)) &&
      !(s.status==='route'&&s.stage!==1) && !(s.status==='relic'&&s.stage!==2) && !(s.status==='won'&&s.stage!==3) &&
      ['moves','turn','totalMoves','score','progress','largest','biggest','target','targetFruit'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0) &&
      s.target>0 && s.targetFruit<4 && s.moves<=23 && (s.status!=='playing'||s.moves>0) &&
      Array.isArray(s.board)&&s.board.length===SIZE&&s.board.every(t=>t&&Number.isInteger(t.kind)&&t.kind>=0&&t.kind<=BOMB&&typeof t.ice==='boolean'&&!(t.kind===BOMB&&t.ice)));
  }

  return {W,H,SIZE,BOMB,ROUTES,RELICS,neighbors,group,moveIndices,preview,play,select,start,valid};
});
