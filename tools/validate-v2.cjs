// Frozen validation protocol: no tuning against seeds 3001–3100.
const fs = require('node:fs');
const crypto = require('node:crypto');
const P = require('../src/maze.js');
const out = 'results/v2';
const mean = values => values.reduce((a,b)=>a+b,0)/values.length;
function saveCsv(name,rows){const fields=Object.keys(rows[0]).filter(k=>k!=='frames');fs.writeFileSync(`${out}/${name}.csv`,fields.join(',')+'\n'+rows.map(r=>fields.map(k=>r[k]).join(',')).join('\n')+'\n');}
function interval(values){const random=P.rng(7791),sample=[];for(let b=0;b<5000;b++){let sum=0;for(let i=0;i<values.length;i++)sum+=values[Math.floor(random()*values.length)];sample.push(sum/values.length);}sample.sort((a,b)=>a-b);return [sample[125],sample[4874]];}
const rows=[],summary=[],paired=[];
for(let level=1;level<=5;level++){
 for(let seed=3001;seed<=3100;seed++){
  const world=P.scenario(seed,level);
  for(const on of [false,true])rows.push({...P.run(world,on),penalizedTime:0});
 }
 const subset=rows.filter(r=>r.level===level);
 for(const r of subset)r.penalizedTime=r.success?r.time:210;
 for(const on of [false,true]){const r=subset.filter(r=>r.on===on),ok=r.filter(r=>r.success);summary.push({level,on,n:r.length,successRate:ok.length/r.length,collisionFree:r.filter(r=>r.success&&r.collisions===0).length/r.length,collisions:mean(r.map(r=>r.collisions)),wallHits:mean(r.map(r=>r.wallHits)),moverHits:mean(r.map(r=>r.moverHits)),projectileHits:mean(r.map(r=>r.projectileHits)),successfulTime:ok.length?mean(ok.map(r=>r.time)):null,penalizedTime:mean(r.map(r=>r.penalizedTime)),intervention:mean(r.map(r=>r.intervention))});}
 const pairs=Array.from({length:100},(_,i)=>({off:subset.find(r=>r.seed===3001+i&&!r.on),on:subset.find(r=>r.seed===3001+i&&r.on)}));
 const collisionDiff=pairs.map(p=>p.on.collisions-p.off.collisions),timeDiff=pairs.map(p=>p.on.penalizedTime-p.off.penalizedTime);
 paired.push({level,n:100,collisionDifference:mean(collisionDiff),collisionCI95:interval(collisionDiff),penalizedTimeDifference:mean(timeDiff),timeCI95:interval(timeDiff),onWorse:collisionDiff.filter(x=>x>0).length,onBetter:collisionDiff.filter(x=>x<0).length,tied:collisionDiff.filter(x=>x===0).length,worseSeeds:pairs.filter(p=>p.on.collisions>p.off.collisions).map(p=>p.on.seed)});
 console.log('validated level',level);
}
saveCsv('validation-trials',rows);
for(const [name,data] of [['validation-summary',summary],['paired-analysis',paired]])fs.writeFileSync(`${out}/${name}.json`,JSON.stringify(data,null,2));
fs.writeFileSync(`${out}/validation-summary.js`,'window.VALIDATION_SUMMARY='+JSON.stringify(summary)+';');
const integration=[];
for(const dt of [1/30,1/60,1/120,1/240]){const world=P.scenario(2001,1,{wind:false,movers:false,projectiles:false});world.walls=[];const s=P.initial(),exact=s.x+100/P.DRAG*(2-(1-Math.exp(-P.DRAG*2))/P.DRAG);for(let i=0;i<Math.round(2/dt);i++)P.step(s,world,{x:100,y:0},false,dt);integration.push({dt,x:s.x,exact,error:Math.abs(s.x-exact)});}
fs.writeFileSync(`${out}/integration.json`,JSON.stringify(integration,null,2));
const sensitivity=[];
for(const dt of [1/30,1/60,1/120,1/240])for(const on of [false,true]){const r=[];for(let seed=3001;seed<=3030;seed++){const world=P.scenario(seed,5),s=P.initial();while(!s.done)P.step(s,world,P.pilot(s,world),on,dt);r.push(s);}sensitivity.push({dt,on,n:r.length,successRate:r.filter(s=>s.success).length/r.length,collisions:mean(r.map(s=>s.collisions)),time:mean(r.map(s=>s.t))});}
fs.writeFileSync(`${out}/dt-sensitivity.json`,JSON.stringify(sensitivity,null,2));
const cases=paired.flatMap(p=>p.worseSeeds.slice(0,1).map(seed=>({level:p.level,seed,off:P.run(P.scenario(seed,p.level),false,true),on:P.run(P.scenario(seed,p.level),true,true)})));
fs.writeFileSync(`${out}/worse-cases.json`,JSON.stringify(cases));
const files=['src/physics.js','src/maze.js','tools/validate-v2.cjs'];
fs.writeFileSync(`${out}/provenance.json`,JSON.stringify({node:process.version,platform:process.platform,validationSeeds:[3001,3100],developmentSeeds:[2001,2010],contactGrace:P.CONTACT_GRACE,bootstrapReplicates:5000,bootstrapSeed:7791,files:files.map(file=>({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')}))},null,2));
fs.writeFileSync('data/v2-scenarios.json',JSON.stringify({version:2,developmentSeeds:[2001,2010],validationSeeds:[3001,3100],levels:[1,2,3,4,5],examples:[1,3,5].map(level=>{const {fields,...sc}=P.scenario(2001,level);return sc;})},null,2));
console.table(summary);console.table(paired.map(({worseSeeds,...p})=>p));
