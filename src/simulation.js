// Pure, deterministic arcade simulation. No browser or rendering dependencies.
export const CONFIG = Object.freeze({ duration: 75, launchDuration: 8, lunarAt: 43, worldSpeed: 15, xScale: 4, yScale: 2.6, gateRadius: 1.08, rockRadius: 0.79, invulnerability: 1, scorePerGate: 100, finishBonus: 500, courseVersion: 'orbital-relay-v1' });

export function phaseAt(t) { return t < CONFIG.launchDuration ? 'launch' : t < CONFIG.lunarAt ? 'orbit' : 'lunar'; }
const points = [[0,0],[.56,.32],[-.52,.18],[0,-.42],[.64,.4],[-.26,.16],[-.65,-.3],[.3,.42],[.62,-.22],[-.52,.38],[0,-.38],[.6,.25],[-.58,-.15],[.22,.46],[.63,-.3],[-.5,.28],[0,.05],[.52,-.32],[-.45,.3],[0,0]];
export function makeCourse() {
  const gates = points.map(([x,y], i) => ({ id: `signal-${i+1}`, kind:'gate', at: i === points.length-1 ? 72 : 12 + i*3.15, x, y, resolved:false, z:-200 }));
  const rocks = [];
  const corners = [[-.9,-.62],[.9,.62],[-.9,.62],[.9,-.62]];
  for(let i=1;i<gates.length-1;i++) {
    const a=gates[i], b=gates[i+1];
    const candidates = corners.map(([x,y]) => ({x,y,clear:Math.min(Math.hypot((x-a.x)*4,(y-a.y)*2.6),Math.hypot((x-b.x)*4,(y-b.y)*2.6))})).sort((a,b)=>b.clear-a.clear);
    const p=candidates[0];
    rocks.push({id:`debris-${i}`,kind:'rock',at:(a.at+b.at)*.5,x:p.x,y:p.y,resolved:false,z:-200});
    if(i%3===0) { const q=candidates[1]; rocks.push({id:`debris-${i}-b`,kind:'rock',at:(a.at+b.at)*.5+.45,x:q.x,y:q.y,resolved:false,z:-200}); }
  }
  return [...gates,...rocks].sort((a,b)=>a.at-b.at);
}
export function createRun() { return { elapsed:0,x:0,y:0,vx:0,vy:0,shield:3,fuel:100,rcs:100,score:0,collected:0,missed:0,invulnerableUntil:0,hitFlash:0,boost:false,phase:'launch',outcome:null,entities:makeCourse(),events:[],bonus:0 }; }
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function segmentDistanceSquared(ax,ay,az,bx,by,bz) { const dx=bx-ax,dy=by-ay,dz=bz-az; const len=dx*dx+dy*dy+dz*dz; const u=len>0?clamp(-(ax*dx+ay*dy+az*dz)/len,0,1):0; return (ax+u*dx)**2+(ay+u*dy)**2+(az+u*dz)**2; }

export function advance(run,dt,input={}) {
  run.events.length=0;
  if(run.outcome || dt<=0) return run.events;
  dt=Math.min(dt,1/30);
  const oldTime=run.elapsed,oldX=run.x,oldY=run.y;
  run.elapsed=Math.min(CONFIG.duration,run.elapsed+dt);
  const newPhase=phaseAt(run.elapsed);
  if(newPhase!==run.phase) {run.phase=newPhase;run.events.push({type:'phase',phase:newPhase});}
  run.hitFlash=Math.max(0,run.hitFlash-dt*3);
  const flying=run.elapsed>=CONFIG.launchDuration;
  run.boost=!!input.boost && flying && run.fuel>0;
  let dx=flying?Number(!!input.right)-Number(!!input.left):0;
  let dy=flying?Number(!!input.up)-Number(!!input.down):0;
  const mag=Math.hypot(dx,dy); if(mag>1){dx/=mag;dy/=mag;}
  const speed=(run.boost?1.9:1.25)*(run.rcs<=0?.65:1);
  const ease=1-Math.exp(-14*dt);
  run.vx+=(dx*speed-run.vx)*ease; run.vy+=(dy*speed-run.vy)*ease;
  run.x=clamp(run.x+run.vx*dt,-1,1);run.y=clamp(run.y+run.vy*dt,-.88,.88);
  run.fuel=clamp(run.fuel-dt*(run.boost?3.1:.48),0,100);
  run.rcs=clamp(run.rcs+dt*(mag>0?-.85:.7),0,100);
  for(const entity of run.entities) entity.z=(run.elapsed-entity.at)*CONFIG.worldSpeed;
  for(const entity of run.entities) {
    if(entity.kind!=='rock'||entity.resolved)continue;
    const oldZ=(oldTime-entity.at)*CONFIG.worldSpeed;
    if(oldZ>2||entity.z<-2)continue;
    const distance=segmentDistanceSquared((oldX-entity.x)*4,(oldY-entity.y)*2.6,-oldZ,(run.x-entity.x)*4,(run.y-entity.y)*2.6,-entity.z);
    if(distance<CONFIG.rockRadius**2 && run.elapsed>=run.invulnerableUntil){
      entity.resolved=true;run.shield--;run.fuel=Math.max(0,run.fuel-5);run.hitFlash=1;run.invulnerableUntil=run.elapsed+CONFIG.invulnerability;
      run.events.push({type:'damage',x:run.x,y:run.y,shield:run.shield});
    }else if(entity.z>2)entity.resolved=true;
  }
  if(run.shield<=0||run.fuel<=0){run.outcome=run.shield<=0?'shield':'fuel';run.events.push({type:'fail',reason:run.outcome});return run.events;}
  for(const entity of run.entities) {
    if(entity.kind!=='gate'||entity.resolved||oldTime>=entity.at||run.elapsed<entity.at)continue;
    entity.resolved=true;
    const f=clamp((entity.at-oldTime)/(run.elapsed-oldTime),0,1);
    const px=oldX+(run.x-oldX)*f,py=oldY+(run.y-oldY)*f;
    if(Math.hypot((px-entity.x)*4,(py-entity.y)*2.6)<=CONFIG.gateRadius){
      run.collected++;run.score+=CONFIG.scorePerGate;run.fuel=Math.min(100,run.fuel+3);run.rcs=Math.min(100,run.rcs+5);
      run.events.push({type:'pickup',x:entity.x,y:entity.y,score:run.score});
    } else {run.missed++;run.events.push({type:'miss'});}
  }
  if(run.elapsed>=CONFIG.duration){run.outcome='completed';run.bonus=CONFIG.finishBonus;run.score+=run.bonus;run.events.push({type:'finish'});}
  return run.events;
}

export function snapshot(run){return Object.freeze({outcome:run.outcome,score:run.score,collected:run.collected,missed:run.missed,bonus:run.bonus,elapsed:run.elapsed,shield:run.shield,courseVersion:CONFIG.courseVersion});}
