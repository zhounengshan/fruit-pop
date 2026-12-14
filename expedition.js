(() => {
  'use strict';
  const E=globalThis.FruitExpedition, $=id=>document.getElementById(id);
  const KEY='fruit-pop-expedition-v1';
  const FRUIT=['🍎','🍊','🥝','🍇','💣'], NAME=['苹果','橙子','猕猴桃','葡萄','炸弹'];
  const ROUTE_COPY={
    ice:'让相邻水果消除，敲碎 8 块冰。炸弹也能破冰。',
    storm:'连消 5 个攒 1 格；8 个攒 2 格；每引爆 1 颗炸弹再攒 1 格。'
  };
  let aim=null, finishing=false, hitTimer=0;
  let game=null, record={best:0,wins:0}, sound=false, hintCells=new Set(), audio, persisted=true;
  try {
    const data=JSON.parse(localStorage.getItem(KEY));
    if(E.valid(data?.game)) game=data.game;
    if(Number.isSafeInteger(data?.best)&&data.best>=0) record.best=data.best;
    if(Number.isSafeInteger(data?.wins)&&data.wins>=0) record.wins=data.wins;
    sound=data?.sound===true;
  } catch {}
  const fmt=n=>n.toLocaleString('zh-CN');
  function save(){
    try {localStorage.setItem(KEY,JSON.stringify({game,best:record.best,wins:record.wins,sound}));persisted=true;}
    catch {persisted=false;}
    document.querySelector('footer').textContent=persisted ? '远征独立存档 · 退出再打开，可从原处继续' : '当前浏览器无法保存，离开后可能丢失这趟远征。';
  }
  function tone(big){
    if(!sound)return;
    try {
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      audio??=new Audio();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      const t=audio.currentTime;
      for(const [i,pitch] of (big?[277,415,554]:[392,523]).entries()){
        const osc=audio.createOscillator(), amp=audio.createGain(), at=t+i*.05;
        osc.frequency.value=pitch;
        amp.gain.setValueAtTime(.035,at);amp.gain.exponentialRampToValueAtTime(.001,at+.13);
        osc.connect(amp);amp.connect(audio.destination);osc.start(at);osc.stop(at+.14);
      }
    } catch {}
  }
  function say(text) { $('status').textContent=text; }
  function seed(){
    return (globalThis.crypto?.getRandomValues(new Uint32Array(1))[0] ?? (Math.random()*2**32))>>>0 || 1;
  }
  function launch(){
    game=E.start(seed());aim=null;hintCells.clear();save();render(true);
  }
  function render(focus=false){
    $('sound').textContent=sound?'🔊':'🔇';
    $('sound').setAttribute('aria-pressed',String(sound));
    $('records').textContent=`最高 ${fmt(record.best)} 分 · 完成 ${record.wins} 趟`;
    $('cover').hidden=!!game;
    $('field').hidden=!game||(game.status!=='playing'&&!finishing);
    $('story').hidden=!game||game.status==='playing'||finishing;
    if(!game){if(focus)$('start').focus({preventScroll:true});return;}
    if(game.status!=='playing'&&!finishing){drawStory();if(focus)$('story').focus({preventScroll:true});return;}
    const target=FRUIT[game.targetFruit];
    const mode=game.stage===1 ? '果实营地' : game.stage===2 ? E.ROUTES[game.route].name : '终战巨兽';
    $('stage').textContent=`第 ${game.stage} / 3 站 · ${mode}`;
    $('points').textContent=`${fmt(game.score)} 分`;
    $('moves').textContent=`余 ${game.moves} 步`;
    $('moves').style.color=game.moves<=3?'#ffafa8':'';
    $('objective').textContent=game.stage===1?`收集 ${target} ${NAME[game.targetFruit]}`:game.stage===2?(game.route==='ice'?'❄️ 敲碎冰块':'⚡ 攒满风暴能量'):`👾 破巨兽护盾 ${target}`;
    $('tally').textContent=`${Math.min(game.progress,game.target)} / ${game.target}`;
    $('bar').style.width=`${Math.min(100,game.progress/game.target*100)}%`;
    const track=$('bar').parentElement;
    track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',game.target);track.setAttribute('aria-valuenow',Math.min(game.target,game.progress));
    $('rules').textContent=game.stage===1?'连消 6 个得炸弹。点💣再点任意格；投中另一颗会合成大爆炸。':
      game.stage===2?ROUTE_COPY[game.route]:
        `消 ${target} 破盾；任意大组和炸弹也能打。每 3 步换盾。${E.RELICS[game.relic].icon} ${E.RELICS[game.relic].name}生效。`;
    drawBoard();
    if(focus){
      say(game.stage===1&&game.turn===0?'底排送你一颗💣，点它再选落点。':'点一组同色水果开始。');
      $('board').querySelector('button')?.focus({preventScroll:true});
    }
  }
  function drawBoard(){
    const board=$('board');
    board.classList.toggle('aiming',aim!==null);
    $('aimCancel').hidden=aim===null; $('hint').hidden=aim!==null;
    if(board.children.length!==E.SIZE){
      const fragment=document.createDocumentFragment();
      for(let i=0;i<E.SIZE;i++){
        const b=document.createElement('button');
        b.type='button';b.dataset.index=i;
        const art=document.createElement('span');art.setAttribute('aria-hidden','true');
        const flake=document.createElement('span');flake.className='flake';flake.textContent='❄';flake.setAttribute('aria-hidden','true');
        b.append(art,flake);fragment.append(b);
      }
      board.append(fragment);
    }
    game.board.forEach((tile,i)=>{
      const b=board.children[i];const k=tile.kind;
      b.className=`tile t${k}${tile.ice?' ice':''}${hintCells.has(i)?' hint':''}${aim===i?' armed':''}`;
      b.children[0].textContent=FRUIT[k];b.children[1].hidden=!tile.ice;
      b.setAttribute('aria-label',`第${Math.floor(i/E.W)+1}行第${i%E.W+1}列，${tile.ice?'冰冻':''}${NAME[k]}`);
    });
  }
  function drawStory(){
    const wrap=$('story');wrap.replaceChildren();
    const title=document.createElement('h2');title.id='storyTitle';
    const subtitle=document.createElement('p'), stamp=document.createElement('p');stamp.className='stamp';stamp.setAttribute('aria-hidden','true');
    const choices=document.createElement('div');choices.className='choices';
    const card=(name,detail,fn)=>{
      const b=document.createElement('button');b.type='button';b.className='choice';
      const h=document.createElement('b');h.textContent=name;const d=document.createElement('small');d.textContent=detail;
      b.append(h,d);b.addEventListener('click',fn);choices.append(b);
    };
    const route=game.status==='route', relic=game.status==='relic';
    if(route||relic){
      stamp.textContent=route?'🧭':'✨';
      title.textContent=route?'接下来，走哪条路？':'终战前，只带一样';
      subtitle.textContent=route?'营地过关。两条路各有一套目标。':'这一站过了。选一件遗物，改变对付巨兽的办法。';
      for(const [key,item] of Object.entries(route?E.ROUTES:E.RELICS)){
        card(`${item.icon} ${item.name}`,route?ROUTE_COPY[key]:item.detail,()=>{
          if(!E.select(game,key))return;
          hintCells.clear();save();render(true);
        });
      }
    } else {
      const win=game.status==='won';
      stamp.textContent=win?'🏆':'🌱';
      title.textContent=win?'远征成功！':'这趟到这里';
      subtitle.textContent=`${fmt(game.score)} 分 · 最大一组 ${game.largest} 个 · 共用 ${game.totalMoves} 步。`+
        (win?` 本机最高 ${fmt(record.best)} 分。`:` 第 ${game.stage} 站完成 ${game.progress} / ${game.target}。`);
      card('再来一趟','随机新棋盘，可以换路线和遗物。',launch);
      card('用同一开局再试','保留这一趟的初始棋盘，试试另一种消法。',()=>{
        game=E.start(game.seed);hintCells.clear();save();render(true);
      });
    }
    wrap.append(stamp,title,subtitle,choices);
  }
  $('start').addEventListener('click',launch);
  $('sound').addEventListener('click',()=>{sound=!sound;save();render();if(sound)tone(false);});
  $('hint').addEventListener('click',()=>{
    if(!game||game.status!=='playing')return;
    const options=[];
    for(const i of E.moveIndices(game)){
      if(game.board[i].kind===E.BOMB) {
        let best=null;
        for(let j=0;j<E.SIZE;j++){
          const effect=E.preview(game,i,j);
          if(!best||effect.gain>best[1].gain||effect.gain===best[1].gain&&effect.points>best[1].points)best=[i,effect];
        }
        options.push(best);
      } else options.push([i,E.preview(game,i)]);
    }
    options.sort((a,b)=>b[1].gain-a[1].gain||b[1].points-a[1].points);
    if(!options.length){say('没有可消组合。');return;}
    const [i,move]=options[0];
    hintCells=new Set(game.board[i].kind===E.BOMB?[i]:move.popped);
    drawBoard();if(game.board[i].kind===E.BOMB){say('试试发亮的炸弹，点它再选落点。');return;}say(move.gain?`发亮的这步能推进目标 +${move.gain}`:'发亮的这组可打开局面。');
  });
  function cancelAim() {
    if(aim===null)return;
    aim=null;hintCells.clear();drawBoard();say('投弹已取消，没用步数。');
  }
  $('aimCancel').addEventListener('click',cancelAim);
  document.addEventListener('keydown',event=>{if(event.key==='Escape')cancelAim();});
  $('board').addEventListener('pointerover',ev=>{
    if(aim===null||ev.pointerType==='touch')return;
    const b=ev.target.closest('button[data-index]');if(!b)return;
    const effect=E.preview(game,aim,Number(b.dataset.index));
    if(effect){hintCells=new Set([...effect.popped,...effect.thaw]);drawBoard();}
  });
  $('board').addEventListener('click',ev=>{
    const b=ev.target.closest('button[data-index]');
    if(!b||!game||game.status!=='playing'||finishing)return;
    const i=Number(b.dataset.index);
    if(aim===null&&game.board[i].kind===E.BOMB){
      aim=i;const mark=E.preview(game,i);
      hintCells=new Set(mark.popped);drawBoard();say('已瞄准：点任意格投弹，点另一颗💣合成大爆炸。');return;
    }
    const origin=aim??i, previous=game.board.slice();
    const result=E.play(game,origin,i);
    if(!result){say(game.board[i].ice?'消掉紧邻的水果就能破冰。':'至少要有 2 个相邻的同色水果。');return;}
    aim=null;hintCells.clear();
    if(game.status==='won')record.wins++;
    if(game.status==='won'||game.status==='lost')record.best=Math.max(record.best,game.score);
    const ended=game.status!=='playing';
    finishing=ended;
    save();render();
    const board=$('board'), fx=globalThis.ExpeditionFX;
    fx.fall(board,previous,game.board,E.W);
    const duration=fx.blast($('effects'),board,result,previous)||220;
    const label=$('hit');
    clearTimeout(hitTimer);
    label.hidden=false;
    label.textContent=result.merged?`双弹合爆 · +${result.points}`:result.fired>1?`${result.fired} 连爆 · +${result.points}`:
      result.fired?`爆破 · +${result.points}`:result.bomb?`${result.direct} 连消 · 生成炸弹`:`+${result.points}`;
    label.classList.remove('flash','mega');void label.offsetWidth;
    label.classList.add('flash');if(result.merged||result.fired>1)label.classList.add('mega');
    hitTimer=setTimeout(()=>{label.hidden=true;},650);
    if(result.waves.length&&!fx.reduced())board.animate([{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:190,delay:result.from===result.land?0:105});
    tone(result.bomb||result.fired||result.gain>=5);
    if(ended){setTimeout(()=>{finishing=false;render(true);},Math.min(620,Math.max(215,duration)));return;}
    say(result.merged?'双弹合爆！扩到 5×5，还能引爆范围内其他炸弹。':result.froze?'巨兽换盾，还冻住了一个格！':
      result.shield?'巨兽换盾了，看看新的水果颜色。':
      result.fired?`引爆 ${result.fired} 颗炸弹！`:
      result.bomb?`连消 ${result.direct} 个，留下一颗炸弹！`:
      result.recovered?'已接出一组，不另外扣步。':result.gain?`目标进度 +${result.gain}`:`消掉 ${result.popped.length} 个，为下一步铺路。`);
  });
  if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js?v=23').catch(()=>{}));
  render();save();
  if(game?.status==='playing')say(game.board.some(tile=>tile.kind===E.BOMB)?'点💣再点落点。两颗炸弹对撞，会合成大爆炸。':'远征已续上。连消 6 个能生成可投掷的炸弹。');
})();
