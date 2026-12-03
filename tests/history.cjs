const assert = require('node:assert/strict');
const D = require('../dist/engine.js');
const LabHistory = require('../dist/history.js');
let checks=0;
function equal(a,b,message){assert.deepEqual(a,b,message);checks++;}
const w=(a,b)=>({a,b});
function tick(sim,history,s,time){s.time=time;const r=sim.solve(s);history.record(s,time);return r;}
{
 const sim=D.createSimulator(),history=new LabHistory(sim);
 const s={power:true,chips:{},wires:[w('pulse','scope1.tip'),w('gnd5','scope1.gnd')],pulse:0,time:0};
 tick(sim,history,s,0);tick(sim,history,s,.01);s.pulse=1;tick(sim,history,s,.015);s.time=.016;sim.solve(s);
 const before=JSON.stringify(sim.exportState()),out=history.waveform(s,['scope1.tip','scope1.gnd'],[.012,.014,.015,.016,.018]);
 equal(out.values['scope1.tip'],[0,0,1,1,1],'captures actual manual rising edge and predicts held high');
 equal(out.analog['scope1.tip'],[0,0,5,5,5],'voltage history follows the actual edge');
 equal(out.values['scope1.gnd'],[0,0,0,0,0],'scope ground stays connected');
 equal(JSON.stringify(sim.exportState()),before,'scope history leaves main simulation state unchanged');
 equal(out.base,.012,'absolute window base');equal(out.span,.018-.012,'actual window span');
 s.pulse=0;tick(sim,history,s,.020);
 const fall=history.waveform(s,['scope1.tip'],[.014,.015,.019,.020,.021]);
 equal(fall.values['scope1.tip'],[0,1,1,0,0],'preserves both manual pulse edges');
 equal(history.records[0].snapshot.pulse,0,'saved snapshots are independent of later input mutation');
}
{
 const sim=D.createSimulator(),history=new LabHistory(sim),s={power:true,chips:{ic4:'74LS74'},switches:[0,1],pulse:0,time:0,
  wires:[w('vcc1','ic4.14'),w('gnd5','ic4.7'),w('sw1','ic4.1'),w('sw2','ic4.2'),w('pulse','ic4.3'),w('vcc1','ic4.4'),w('ic4.5','scope1.tip'),w('gnd5','scope1.gnd')]};
 tick(sim,history,s,0);s.switches[0]=1;tick(sim,history,s,.001);tick(sim,history,s,.002);s.pulse=1;tick(sim,history,s,.003);
 equal(sim.solve(s).values['ic4.5'],1,'main DFF has captured D');
 const before=JSON.stringify(sim.exportState());
 const out=history.waveform(s,['scope1.tip'],[.0015,.0025,.003,.0035,.004]);
 equal(out.values['scope1.tip'],[0,0,1,1,1],'DFF replay uses the post-solve Q at each event');
 equal(JSON.stringify(sim.exportState()),before,'past/future DFF scope reconstruction never changes main Q or clock state');
 s.switches[1]=0;tick(sim,history,s,.005);s.pulse=0;tick(sim,history,s,.006);s.pulse=1;tick(sim,history,s,.007);
 equal(history.waveform(s,['scope1.tip'],[.0049,.005,.006,.007,.0071]).values['scope1.tip'],[1,1,1,0,0],'historical D changes respect clocked rather than combinational behavior');
}
{
 const sim=D.createSimulator(),history=new LabHistory(sim),s={power:true,chips:{},wires:[w('pulse','scope1.tip')],pulse:0,time:0};
 for(let i=0;i<120;i++){s.pulse=i%2;tick(sim,history,s,i/1000);}
 equal(history.size,100,'history retains at most one hundred checkpoints');
 const out=history.waveform(s,['scope1.tip'],[.001,.020,.021,.119,.120]);
 equal(out.values['scope1.tip'],['X',0,1,1,1],'expired past is unknown; retained and future values remain real');
 equal(out.warnings.some(w=>w.includes('真实历史')),true,'expired history has an explicit limitation');
 tick(sim,history,s,0);equal(history.size,1,'a restarted simulated clock resets the old timeline');
 history.reset();equal(history.size,0,'explicit reset clears checkpoints');
}
{
 const sim=D.createSimulator(),history=new LabHistory(sim),s={power:true,chips:{},wires:[],time:0};sim.solve(s);
 assert.throws(()=>history.record(s,1),/after sim.solve/);checks++;
 assert.throws(()=>history.waveform(s,['pulse'],[1,.5]),/ascending/);checks++;
 equal(history.waveform(s,['pulse'],[]).values.pulse,[],'empty capture is safe');
}
{
 const sim=D.createSimulator(),history=new LabHistory(sim),s={power:true,chips:{ic7:'74LS161'},switches:[0],freq:1000,pulse:0,time:0,
  wires:[w('vcc1','ic7.16'),w('gnd5','ic7.8'),w('sw1','ic7.1'),w('clock','ic7.2'),w('vcc1','ic7.7'),w('vcc1','ic7.9'),w('vcc1','ic7.10')]};
 tick(sim,history,s,0);s.switches[0]=1;tick(sim,history,s,.001);tick(sim,history,s,.005);tick(sim,history,s,.010);
 equal(history.size,4,'unchanged input ticks retain separate clock-state checkpoints');
 const before=JSON.stringify(sim.exportState()),ports=[14,13,12,11].map(p=>'ic7.'+p),out=history.waveform(s,ports,[.0084,.0086,.0096,.0106,.0116]);
 equal(out.times.map((_,j)=>ports.reduce((n,p,i)=>n+out.values[p][j]*2**i,0)),[7,8,9,10,11],'counter uses actual past checkpoint and correct future edge prediction');
 equal(JSON.stringify(sim.exportState()),before,'clocked history prediction also leaves main counter unchanged');
}
console.log('LabHistory checks passed:',checks);
