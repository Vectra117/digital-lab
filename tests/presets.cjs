// Run from any directory: node <path-to-this-file>/presets.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=require('node:path').resolve(__dirname,'../dist')+'/';
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(dir+'presets.js','utf8'),sandbox);
const simEngine=require(dir+'engine.js');
const presets=sandbox.window.LAB_PRESETS;
let checks=0;
const get=id=>presets.find(p=>p.id===id).build();
const eq=(actual,expected,msg)=>{assert.equal(actual,expected,msg);checks++;};
function solve(sim,s){return sim.solve(s);}
function bits(n,count){return Array.from({length:count},(_,i)=>(n>>i)&1);}
function comb(id,count,verify){const s=get(id),sim=simEngine.createSimulator();for(let n=0;n<2**count;n++){
  const inp=bits(n,count);inp.forEach((v,i)=>s.switches[i]=v);const r=solve(sim,s);verify(r,inp,n);
  assert.equal(r.warnings.length,0,id+' has warnings: '+r.warnings.join('; '));checks++;
}}
comb('half-adder',2,(r,[a,b])=>{eq(r.values.led1,a^b,'half sum');eq(r.values.led2,a&b,'half carry');});
comb('full-adder',3,(r,[a,b,c])=>{eq(r.values.led1,a^b^c,'full sum');eq(r.values.led2,Number(a+b+c>=2),'full carry');});
comb('judge',3,(r,[a,b,c])=>eq(r.values.led1,a&(b|c),'judge'));
comb('rounding',4,(r,[a,b,c,d])=>{const dec=8*a+4*b+2*c+d;if(dec<10)eq(r.values.led1,Number(dec>=5),'BCD rounding '+dec);});
comb('majority153',4,(r,a)=>eq(r.values.led1,Number(a.reduce((x,y)=>x+y,0)>=3),'majority'));
comb('subtractor153',3,(r,[a,b,c])=>{eq(r.values.led1,a^b^c,'subtractor difference');eq(r.values.led2,Number(a-b-c<0),'subtractor borrow');});
function seq(id,resetLevel,releaseLevel){const s=get(id),sim=simEngine.createSimulator();s.time=0;s.switches[0]=resetLevel;let r=solve(sim,s);s.switches[0]=releaseLevel;r=solve(sim,s);return {s,sim,r};}
function tick(c){c.s.time+=0.01;c.s.pulse=1;const r=solve(c.sim,c.s);c.s.time+=0.01;c.s.pulse=0;const tail=solve(c.sim,c.s);return {pressed:r,released:tail};}
const d=seq('d74',0,1);eq(d.r.values.led1,0,'D clear');for(const value of [1,0,1,1,0]){d.s.switches[1]=value;solve(d.sim,d.s);eq(tick(d).pressed.values.led1,value,'D sample');}
const t=seq('tprime74',0,1);for(let i=1;i<=6;i++)eq(tick(t).pressed.values.led1,i%2,'T prime');
const jk=seq('jk112',0,1);for(let i=1;i<=6;i++)eq(tick(jk).pressed.values.led1,i%2,'JK toggle');
for(const [j,k,expected] of [[0,0,0],[1,0,1],[0,0,1],[0,1,0]]){jk.s.switches[1]=j;jk.s.switches[2]=k;solve(jk.sim,jk.s);eq(tick(jk).pressed.values.led1,expected,'JK mode '+j+k);}
const j4=seq('jk-mod4',0,1);for(let n=1;n<=12;n++){const r=tick(j4).pressed;eq(r.values.led1+2*r.values.led2,n%4,'JK mod4');}
const sh=seq('shift194',0,1);eq(tick(sh).pressed.displays.find(x=>x.type==='decoded'&&x.index===1).value,9,'194 parallel 1001');
sh.s.switches[1]=1;sh.s.switches[2]=0;solve(sh.sim,sh.s);eq(tick(sh).pressed.displays.find(x=>x.type==='decoded'&&x.index===1).value,12,'194 right ->1100');
sh.s.switches[1]=0;sh.s.switches[2]=1;solve(sh.sim,sh.s);eq(tick(sh).pressed.displays.find(x=>x.type==='decoded'&&x.index===1).value,8,'194 left ->1000');
sh.s.switches[1]=0;sh.s.switches[2]=0;solve(sh.sim,sh.s);eq(tick(sh).pressed.displays.find(x=>x.type==='decoded'&&x.index===1).value,8,'194 hold');
const c=seq('counter192',1,0);for(let n=1;n<=25;n++)eq(tick(c).pressed.displays.find(x=>x.type==='decoded'&&x.index===1).value,n%10,'192 decimal');
c.s.switches[1]=0;eq(solve(c.sim,c.s).displays.find(x=>x.type==='decoded'&&x.index===1).value,5,'192 async parallel load 5');
const m=seq('mod14',1,0);for(let n=1;n<=42;n++){const r=tick(m).pressed;const digit=i=>r.displays.find(x=>x.type==='decoded'&&x.index===i).value;eq(digit(1)+10*digit(2),n%14,'mod14 step '+n);}
const six=seq('mod6',1,0);for(let n=1;n<=18;n++){six.s.time=(n-0.5)/1000;const r=solve(six.sim,six.s);eq(r.displays.find(x=>x.type==='decoded'&&x.index===1).value,n%6,'mod6 automatic edge '+n);}
const ast=get('555-astable'),as=simEngine.createSimulator();ast.time=0;const ar=solve(as,ast);eq(ar.values['ic1.3'],1,'555 initial charging output');
ast.time=0.0015;eq(solve(as,ast).values['ic1.3'],0,'555 discharging');ast.time=0.0022;eq(solve(as,ast).values['ic1.3'],1,'555 next cycle');
const instrument=get('instruments'),ins=simEngine.createSimulator();instrument.time=0.0005;eq(solve(ins,instrument).values['scope1.tip'],1,'instrument fixed 1k edge');
for(const p of presets){const state=p.build();for(const [c,type] of Object.entries(state.chips)){const pins=simEngine.chips[type].pins;const num=Number(c.slice(2));const capacity=num<=3?8:[4,5,6,10,11,12].includes(num)?14:16;eq(pins,capacity,'physical socket capacity '+p.id+' '+c);}
  const model=simEngine.createSimulator().solve(state);for(const w of model.warnings)assert(!/未获得正确电源|电源短路|驱动冲突|未收敛/.test(w),p.id+': '+w);
}
console.log(JSON.stringify({status:'passed',presets:presets.length,checks,coverage:['all combinational truth tables','D and JK modes','Tprime','synchronous mod4','194 load/right/left/hold','192 decimal and load','mod6 automatic clock','mod14 cascade','555 period phases','physical socket capacities']}));

