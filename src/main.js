import {SpaceScene} from './scene.js';
import {CanvasSpaceScene} from './software-scene.js';
import {AudioEngine} from './audio.js';
import {CONFIG,createRun,advance,snapshot,phaseAt} from './simulation.js';

const $=id=>document.getElementById(id);
const number=new Intl.NumberFormat('en-US');
const storage={available:true,get(key,fallback){try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback;}catch{this.available=false;return fallback;}},set(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{this.available=false;}}};
const defaults={volume:.35,muted:false,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,quality:'balanced'};
const stored=storage.get('aerova.orbital.settings.v1',{});
const settings={volume:typeof stored?.volume==='number'&&Number.isFinite(stored.volume)?Math.max(0,Math.min(1,stored.volume)):defaults.volume,muted:typeof stored?.muted==='boolean'?stored.muted:defaults.muted,reducedMotion:typeof stored?.reducedMotion==='boolean'?stored.reducedMotion:defaults.reducedMotion,quality:stored?.quality==='low'?'low':'balanced'};
const bestKey=`aerova.best.${CONFIG.courseVersion}`;
let best=storage.get(bestKey,0);if(!Number.isInteger(best)||best<0||best>2500)best=0;
let mode='boot',run=createRun(),scene,rendererType='webgl',visualTime=0,countdownLeft=3,countdownType='start',lastCount=3,cameraMode='chase',accumulator=0,lastTime=performance.now(),hudTime=0,lastResult=null;
let dialogReturnPause=false,noticeTimer,eventTimer,frames=[],lastInputStamp=0,lastResponse=0;
const input={left:false,right:false,up:false,down:false,boost:false};
const keyDown=new Set(),touchDown=new Map();
const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Space:'boost',ShiftLeft:'boost',ShiftRight:'boost'};
const audio=new AudioEngine({volume:settings.volume,muted:settings.muted});

function show(id,visible){const node=$(id);if(node)node.hidden=!visible;}
function text(id,value){const node=$(id);if(node&&node.textContent!==String(value))node.textContent=value;}
function setMode(value){mode=value;document.body.dataset.state=value;document.documentElement.dataset.gameState=value;show('menu',value==='menu');show('hud',['playing','countdown','paused'].includes(value));show('countdown',value==='countdown');show('results',value==='results');text('app-state-label',value==='menu'?'FLIGHT SYSTEMS READY':value==='playing'?'MISSION LIVE':value==='paused'?'MISSION PAUSED':value==='results'?'MISSION DEBRIEF':'AWAITING LAUNCH');}
function saveSettings(){storage.set('aerova.orbital.settings.v1',settings);}
function syncAudioUI(){
 document.querySelectorAll('[data-action="mute"]').forEach(button=>{button.setAttribute('aria-label',settings.muted?'Enable sound':'Mute sound');button.setAttribute('aria-pressed',String(settings.muted));button.dataset.muted=String(settings.muted);button.title=settings.muted?'Enable sound (M)':'Mute sound (M)';});
 if($('mute-control'))$('mute-control').checked=settings.muted;
 if($('volume-control'))$('volume-control').value=Math.round(settings.volume*100);
 text('volume-value',`${Math.round(settings.volume*100)}%`);
}
function notify(message){text('notice',message);show('notice',true);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>show('notice',false),2800);}
function eventLabel(message,type='normal'){text('event-label',message);if($('event-label')){$('event-label').dataset.kind=type;$('event-label').classList.add('is-visible');}clearTimeout(eventTimer);eventTimer=setTimeout(()=>$('event-label')?.classList.remove('is-visible'),1400);}
function clearInput(){keyDown.clear();touchDown.clear();Object.keys(input).forEach(k=>input[k]=false);document.querySelectorAll('[data-steer]').forEach(b=>b.classList.remove('is-pressed'));}
function updateInput(){Object.keys(input).forEach(k=>input[k]=false);for(const code of keyDown)if(keyMap[code])input[keyMap[code]]=true;for(const key of touchDown.values())input[key]=true;document.querySelectorAll('[data-steer]').forEach(b=>b.classList.toggle('is-pressed',!!input[b.dataset.steer]));}
function closeAllDialogs(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());}
function openDialog(id){closeAllDialogs();$(id)?.showModal();}
function pauseGame(showPanel=true){
 if(!['playing','countdown'].includes(mode))return;
 if(mode==='playing')countdownType='resume';
 clearInput();accumulator=0;setMode('paused');audio.setPaused(true);if(showPanel)openDialog('pause-dialog');
}
function beginRun(){
 closeAllDialogs();dialogReturnPause=false;clearInput();run=createRun();frames=[];lastResult=null;countdownLeft=3;lastCount=3;countdownType='start';accumulator=0;setMode('countdown');text('countdown-value','3');text('countdown-caption','PREPARE FOR LAUNCH');text('event-label','');audio.setPaused(true);audio.setPaused(false);audio.unlock().then(ok=>{if(ok)audio.cue('countdown');else if(!settings.muted)notify('Sound is unavailable. You can still fly.');});updateHUD();
}
function resumeGame(){closeAllDialogs();dialogReturnPause=false;clearInput();countdownLeft=countdownType==='start'?3:1;lastCount=Math.ceil(countdownLeft);text('countdown-value',lastCount);text('countdown-caption',countdownType==='start'?'PREPARE FOR LAUNCH':'RESUMING FLIGHT');accumulator=0;setMode('countdown');audio.setPaused(false);audio.unlock().then(()=>audio.cue('countdown'));}
function quitGame(){closeAllDialogs();dialogReturnPause=false;clearInput();run=createRun();accumulator=0;audio.setPaused(true);setMode('menu');updateHUD();$('menu')?.querySelector('[data-action="play"]')?.focus();}
function finishRun(){
 if(mode==='results')return;
 lastResult=snapshot(run);clearInput();setMode('results');
 const win=run.outcome==='completed',newBest=run.score>best;
 if(newBest){best=run.score;storage.set(bestKey,best);}
 text('result-eyebrow',win?'MISSION ACCOMPLISHED':'MISSION INTERRUPTED');text('result-title',win?'Signal delivered.':'A new flight awaits.');text('result-score',number.format(run.score));text('result-signals',`${run.collected} / 20`);text('result-bonus',`+${run.bonus}`);text('result-best',number.format(best));
 text('result-message',win?(newBest?'A new personal best. The Moon is a little closer.':'Lunar relay complete. Fly again and capture every signal.'):run.outcome==='fuel'?'Propellant depleted. Use thrust in short bursts and collect signal rings to refuel.':'Hull integrity lost. Give debris a wider berth on your next flight.');
 text('best-label',best?`${storage.available?'PERSONAL BEST':'SESSION BEST'}  ${number.format(best)}`:'YOUR FIRST MISSION AWAITS');
 audio.cue(win?'finish':'fail');setTimeout(()=>{if(mode==='results')$('results')?.querySelector('[data-action="restart"]')?.focus();},150);
 console.info('AEROVA flight report',JSON.stringify({renderer:rendererType,outcome:run.outcome,score:run.score,collected:run.collected,activeSeconds:run.elapsed,quality:settings.quality,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},frameTiming:window.AEROVA?.performance(),graphics:scene?.getStats(),audio:audio.getStats()}));
}
function onSimulationEvents(events){for(const event of events){
 if(event.type==='pickup'){audio.cue('pickup');scene?.burst('pickup',event.x,event.y);eventLabel('+100  SIGNAL CAPTURED','success');}
 if(event.type==='damage'){audio.cue('damage');scene?.burst('damage',event.x,event.y);eventLabel(event.shield===1?'LAST SHIELD — FLY CAREFULLY':'SHIELD IMPACT','danger');if(event.shield===1)audio.cue('warning');}
 if(event.type==='phase'){audio.cue('phase');eventLabel(event.phase==='orbit'?'EARTH ORBIT ESTABLISHED':'LUNAR APPROACH','success');}
 if(event.type==='finish'||event.type==='fail')finishRun();
}}
function updateHUD(){
 const remaining=Math.ceil(Math.max(0,CONFIG.duration-run.elapsed));
 text('fuel-value',Math.ceil(run.fuel));text('rcs-value',Math.ceil(run.rcs));text('score-value',number.format(run.score));text('time-value',`${String(Math.floor(remaining/60)).padStart(2,'0')}:${String(remaining%60).padStart(2,'0')}`);
 const phases={launch:['ASCENT','CLEAR THE ATMOSPHERE'],orbit:['EARTH ORBIT','CAPTURE THE SIGNALS'],lunar:['LUNAR APPROACH','BRING THE SIGNAL HOME']};
 const [title,caption]=phases[phaseAt(run.elapsed)];text('phase-label',title);text('phase-caption',caption);
 text('shield-value',run.shield);document.querySelectorAll('[data-shield]').forEach((el,i)=>el.classList.toggle('is-lost',i>=run.shield));
 const speed=run.elapsed<8?run.elapsed*400:28000+(run.elapsed-8)*125+(run.boost?1600:0);
 text('speed-value',number.format(Math.round(speed)));text('altitude-value',run.elapsed<8?Math.round(run.elapsed*23):Math.round(184+(run.elapsed-8)*5.4));text('distance-value',Math.min(100,Math.floor(run.elapsed/75*100)));text('thrust-value',mode==='paused'?0:run.elapsed<8?100:run.boost?100:64);
 for(const [id,value]of[['fuel-bar',run.fuel],['rcs-bar',run.rcs],['progress-bar',run.elapsed/75*100],['thrust-bar',mode==='paused'?0:run.elapsed<8?100:run.boost?100:64]]) {const el=$(id);if(el){el.style.setProperty('--value',`${value}%`);el.style.width=`${value}%`;el.setAttribute('aria-valuenow',String(Math.round(value)));}}
 document.body.dataset.boost=String(run.boost);document.body.dataset.damaged=String(run.hitFlash>.65);
 text('flight-hint',run.elapsed<8?'ASCENT GUIDANCE ACTIVE':run.elapsed<17?'WASD / ARROWS TO STEER · AIM THROUGH CYAN RINGS':run.fuel<20?'LOW FUEL · SIGNAL RINGS RESTORE PROPELLANT':'SPACE / SHIFT TO THRUST · WATCH YOUR FUEL');
 text('best-label',best?`${storage.available?'PERSONAL BEST':'SESSION BEST'}  ${number.format(best)}`:'YOUR FIRST MISSION AWAITS');
}

document.addEventListener('click',event=>{
 const button=event.target.closest('[data-action]');if(!button)return;
 const action=button.dataset.action;
 if(!['play','restart','resume','mute'].includes(action))audio.cue('ui');
 if(action==='play'||action==='restart')beginRun();
 else if(action==='resume')resumeGame();
 else if(action==='quit')quitGame();
 else if(action==='pause')pauseGame();
 else if(['controls','settings','about'].includes(action)){
   dialogReturnPause=['playing','countdown','paused'].includes(mode);if(['playing','countdown'].includes(mode))pauseGame(false);openDialog(`${action}-dialog`);
 }else if(action==='close-dialog'){
   button.closest('dialog')?.close();if(dialogReturnPause&&mode==='paused')openDialog('pause-dialog');dialogReturnPause=false;
 }else if(action==='mute'){
   settings.muted=!settings.muted;audio.setMuted(settings.muted);if(!settings.muted)audio.unlock().then(ok=>{if(!ok)notify('Sound is unavailable in this browser.');});saveSettings();syncAudioUI();
 }else if(action==='fullscreen'){
   const promise=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();promise?.catch(()=>notify('Fullscreen is not available. The game still works in this window.'));if(!promise)notify('Fullscreen is unavailable on this device.');
 }else if(action==='camera'){
   cameraMode=cameraMode==='chase'?'wide':'chase';button.setAttribute('aria-pressed',String(cameraMode==='wide'));notify(cameraMode==='wide'?'Wide flight camera':'Chase flight camera');
 }else if(action==='reload')location.reload();
});
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('cancel',event=>{event.preventDefault();if(dialog.id==='pause-dialog')resumeGame();else{dialog.close();if(dialogReturnPause&&mode==='paused')openDialog('pause-dialog');dialogReturnPause=false;}}));
function inputTarget(target){return !!target.closest('input,select,textarea,[contenteditable="true"]');}
window.addEventListener('keydown',event=>{
 if(inputTarget(event.target))return;
 if(event.code==='KeyM'&&!event.repeat){document.querySelector('[data-action="mute"]')?.click();return;}
 if(event.code==='KeyP'&&!event.repeat&&mode==='paused'&&$('pause-dialog')?.open){event.preventDefault();resumeGame();return;}
 if((event.code==='Escape'||event.code==='KeyP')&&!event.repeat&&!document.querySelector('dialog[open]')){if(['playing','countdown'].includes(mode)){event.preventDefault();pauseGame();}else if(mode==='paused'){event.preventDefault();resumeGame();}return;}
 if(event.code==='KeyC'&&!event.repeat&&mode==='playing'){document.querySelector('[data-action="camera"]')?.click();return;}
 if(keyMap[event.code]&&mode==='playing'&&!document.querySelector('dialog[open]')){event.preventDefault();keyDown.add(event.code);updateInput();lastInputStamp=performance.now();}
});
window.addEventListener('keyup',event=>{keyDown.delete(event.code);updateInput();});
document.querySelectorAll('[data-steer]').forEach(button=>{
 button.addEventListener('pointerdown',event=>{if(mode!=='playing')return;event.preventDefault();button.setPointerCapture?.(event.pointerId);touchDown.set(event.pointerId,button.dataset.steer);updateInput();lastInputStamp=performance.now();});
 const release=event=>{touchDown.delete(event.pointerId);updateInput();};button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
});
window.addEventListener('blur',()=>{clearInput();pauseGame();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();pauseGame();audio.setPaused(true);}});
window.addEventListener('resize',()=>scene?.resize());
// A dynamic viewport can settle after the window resize event (orientation or an iframe).
// Observe the canvas box so its backing buffer and camera always use the final dimensions.
const canvasResizeObserver=new ResizeObserver(()=>scene?.resize());
canvasResizeObserver.observe($('space-canvas'));
$('volume-control')?.addEventListener('input',event=>{settings.volume=Number(event.target.value)/100;audio.setVolume(settings.volume);saveSettings();syncAudioUI();});
$('mute-control')?.addEventListener('change',event=>{settings.muted=event.target.checked;audio.setMuted(settings.muted);if(!settings.muted)audio.unlock();saveSettings();syncAudioUI();});
$('motion-control')?.addEventListener('change',event=>{settings.reducedMotion=event.target.checked;document.documentElement.dataset.reducedMotion=String(settings.reducedMotion);document.body.classList.toggle('reduced-motion',settings.reducedMotion);saveSettings();});
$('quality-control')?.addEventListener('change',event=>{settings.quality=event.target.value==='low'?'low':'balanced';scene?.setQuality(settings.quality);saveSettings();});
if($('motion-control'))$('motion-control').checked=settings.reducedMotion;
if($('quality-control'))$('quality-control').value=settings.quality;
document.documentElement.dataset.reducedMotion=String(settings.reducedMotion);document.body.classList.toggle('reduced-motion',settings.reducedMotion);syncAudioUI();

function frame(now){
 requestAnimationFrame(frame);
 let delta=(now-lastTime)/1000;lastTime=now;
 if(document.hidden)return;
 if(delta>.6&&mode==='playing'){pauseGame();delta=0;}
 delta=Math.min(delta,.1);
 if(mode!=='paused')visualTime+=delta;
 if(mode==='countdown'){
   countdownLeft-=delta;const count=Math.max(1,Math.ceil(countdownLeft));if(count!==lastCount){lastCount=count;text('countdown-value',count);audio.cue('countdown');}
   if(countdownLeft<=0){clearInput();accumulator=0;setMode('playing');if(countdownType==='start')audio.cue('launch');}
 }
 if(mode==='playing'){
   accumulator+=delta;let steps=0;
   while(accumulator>=1/60&&steps++<6&&mode==='playing'){onSimulationEvents(advance(run,1/60,input));accumulator-=1/60;}
   if(steps>=6)accumulator=0;
   if(lastInputStamp){lastResponse=now-lastInputStamp;lastInputStamp=0;}
   if(delta>0){frames.push(delta*1000);if(frames.length>6000)frames.shift();}
 }
 audio.update({mode,elapsed:run.elapsed,boost:run.boost,active:mode==='playing',throttle:run.elapsed<8?1:run.boost?1:.64},delta);
 scene?.update({mode,elapsed:run.elapsed,visualTime,x:run.x,y:run.y,vx:run.vx,vy:run.vy,boost:run.boost,reducedMotion:settings.reducedMotion,cameraMode,shield:run.shield,hitFlash:run.hitFlash},delta,run.entities);
 hudTime+=delta;if(hudTime>.075){hudTime=0;updateHUD();}
}
try{
 const probe=document.createElement('canvas');
 let webglAvailable=false;
 try{const gl=probe.getContext('webgl2');webglAvailable=!!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}
 const callbacks={onContextLost:()=>{pauseGame(false);closeAllDialogs();setMode('recovery');show('unsupported',true);text('unsupported-message','The graphics connection was interrupted. Reload to start a fresh flight.');audio.setPaused(true);},onContextRestored:()=>notify('Graphics restored. Reload to start a fresh flight.')};
 rendererType=webglAvailable?'webgl':'software';
 scene=webglAvailable?new SpaceScene($('space-canvas'),callbacks):new CanvasSpaceScene($('space-canvas'),callbacks);
 document.documentElement.dataset.renderer=rendererType;
 const rendererNote=$('renderer-note');if(rendererNote)rendererNote.textContent=rendererType==='webgl'?'Rendering with Three.js / WebGL 2.':'Rendering with the Canvas 3D compatibility engine. The full mission remains playable.';
 scene.setQuality(settings.quality);scene.resize();setMode('menu');show('boot',false);updateHUD();requestAnimationFrame(frame);
}catch(error){show('boot',false);show('menu',false);show('unsupported',true);setMode('unsupported');text('unsupported-message','The graphics renderer could not start. Reload or try another browser.');console.error('AEROVA renderer:',error);}

// Read-only diagnostics for portfolio QA. No game commands or score overrides.
Object.defineProperty(window,'AEROVA',{value:Object.freeze({version:'1.0.0',status:()=>({mode,renderer:rendererType,elapsed:run.elapsed,phase:run.phase,score:run.score,collected:run.collected,shield:run.shield,fuel:run.fuel,rcs:run.rcs,x:run.x,y:run.y,result:lastResult,storage:storage.available,settings:{...settings},graphics:scene?.getStats(),audio:audio.getStats(),frameSamples:frames.length,inputToFrame:lastResponse}),performance:()=>{const sorted=[...frames].sort((a,b)=>a-b);return{samples:sorted.length,medianMs:sorted[Math.floor(sorted.length*.5)]||null,p95Ms:sorted[Math.floor(sorted.length*.95)]||null};}}),writable:false});
