const assert=require('node:assert/strict');
const D=require('../dist/engine.js');let checks=0;
const eq=(a,b)=>{assert.equal(a,b);checks++;};
function mono(r=16){return {power:true,chips:{ic1:'NE555'},time:0,pulse:0,wires:[['vcc1','ic1.8'],['vcc1','ic1.4'],['gnd1','ic1.1'],['pulseN','ic1.2'],['ic1.6','ic1.7'],['vcc1',`r${r}.a`],[`r${r}.b`,'ic1.7'],['c14.a','ic1.6'],['c14.b','gnd1'],['ic1.3','led1'],['ic1.5','c5.a'],['c5.b','gnd1']].map(([a,b])=>({a,b}))};}
let s=mono(),sim=D.createSimulator(),out=sim.solve(s);eq(out.timers.ic1.valid,true);eq(out.timers.ic1.RA,100000);eq(out.values.led1,0);
s.time=.1;s.pulse=1;eq(sim.solve(s).values.led1,1);s.time=.11;s.pulse=0;eq(sim.solve(s).values.led1,1);s.time=1.21;eq(sim.solve(s).values.led1,0);
s=mono(3);sim=D.createSimulator();eq(sim.solve(s).timers.ic1.RA,1000);s.pulse=1;s.time=.1;eq(sim.solve(s).values.led1,1);s.pulse=0;s.time=.102;eq(sim.solve(s).values.led1,1);s.time=.112;eq(sim.solve(s).values.led1,0);
s=mono();sim=D.createSimulator();sim.solve(s);s.pulse=1;s.time=.1;sim.solve(s);s.time=2;eq(sim.solve(s).values.led1,1);s.pulse=0;eq(sim.solve(s).values.led1,0);
s=mono();s.wires=s.wires.filter(w=>w.a!=='c14.a');eq(D.createSimulator().solve(s).timers.ic1.valid,false);
s=mono();s.wires.push({a:'ic1.6',b:'gnd1'});eq(D.createSimulator().solve(s).timers.ic1.valid,false);
s=mono();s.wires=s.wires.map(w=>({a:w.a==='c14.a'?'c14.b':w.a==='c14.b'?'c14.a':w.a,b:w.b}));eq(D.createSimulator().solve(s).timers.ic1.valid,false);
s=mono();s.wires=s.wires.filter(w=>!['ic1.6','pulseN'].includes(w.a));s.wires.push(...[['ic1.2','ic1.6'],['r13.a','ic1.7'],['r13.b','r14.a'],['r14.b','r10.a'],['r10.b','ic1.6']].map(([a,b])=>({a,b})));out=D.createSimulator().solve(s);eq(out.timers.ic1.valid,true);eq(out.timers.ic1.RB,70000);eq(out.timers.ic1.mode,'astable');
console.log('Wired timer checks passed:',checks);
