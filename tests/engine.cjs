const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = {console}; vm.createContext(context);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../dist/engine.js'),'utf8'),context);
const D = context.DigitalSim;
let checks = 0;
function eq(a,b,msg){assert.equal(a,b,msg);checks++;}
function wire(a,b){return {a,b};}
function circuit(type,ps=[],sw=Array(12).fill(0)) {
 const m=D.chips[type];return {power:true,chips:{ic4:type},switches:sw,time:0,pulse:0,freq:10,
  wires:[wire('vcc1','ic4.'+m.power.vcc),wire('gnd1','ic4.'+m.power.gnd),...ps.map(([a,b])=>wire(a,b))]};
}
for(const [n,fn] of [['74LS00',(a,b)=>1-(a&b)],['74LS08',(a,b)=>a&b],['74LS32',(a,b)=>a|b],['74LS86',(a,b)=>a^b],['74LS02',(a,b)=>1-(a|b)]]){
 const m=D.chips[n],g=m.gates[0],s=circuit(n,[['sw1','ic4.'+g.ins[0]],['sw2','ic4.'+g.ins[1]],['ic4.'+g.out,'led1']]);
 const sim=D.createSimulator();for(let a=0;a<2;a++)for(let b=0;b<2;b++){s.switches[0]=a;s.switches[1]=b;eq(sim.solve(s).values.led1,fn(a,b),n+' truth table');}
}
{
 const s=circuit('74LS00',[['sw1','ic4.1'],['sw2','ic4.2'],['ic4.3','led1']]);s.wires=s.wires.filter(w=>!w.a.startsWith('vcc'));
 eq(D.createSimulator().solve(s).values.led1,'Z','unpowered output is not fabricated');
}
{
 const s=circuit('74LS00',[['vcc1','gnd1'],['ic4.3','led1']]);const r=D.createSimulator().solve(s);
 eq(r.values.vcc1,'X','supply short');eq(r.warnings.some(w=>w.includes('短路')),true,'short diagnostic');
}
{
 const s=circuit('74LS125',[['sw1','ic4.1'],['sw2','ic4.2'],['ic4.3','led1']]);const sim=D.createSimulator();
 s.switches[0]=1;s.switches[1]=1;eq(sim.solve(s).values.led1,'Z','tristate disabled');
 s.switches[0]=0;eq(sim.solve(s).values.led1,1,'tristate enabled');
}
{
 const s=circuit('74LS74',[['sw1','ic4.1'],['sw2','ic4.2'],['pulse','ic4.3'],['vcc1','ic4.4'],['ic4.5','led1']]);
 const sim=D.createSimulator();eq(sim.solve(s).values.led1,0,'DFF async clear without a clock');
 s.switches[0]=1;s.switches[1]=1;eq(sim.solve(s).values.led1,0,'DFF holds before edge');
 s.pulse=1;eq(sim.solve(s).values.led1,1,'DFF captures D on rising edge');
 s.switches[1]=0;eq(sim.solve(s).values.led1,1,'DFF does not follow D while CLK high');
 s.pulse=0;eq(sim.solve(s).values.led1,1,'DFF ignores falling edge');
 s.pulse=1;eq(sim.solve(s).values.led1,0,'DFF captures zero');
}
{
 const s=circuit('74LS161',[['sw1','ic4.1'],['pulse','ic4.2'],['vcc1','ic4.7'],['vcc1','ic4.9'],['vcc1','ic4.10']]);const sim=D.createSimulator();
 const n=r=>[14,13,12,11].reduce((a,p,i)=>a+r.values['ic4.'+p]*2**i,0);
 eq(n(sim.solve(s)),0,'counter async reset');s.switches[0]=1;sim.solve(s);
 for(let count=1;count<=18;count++){s.pulse=1;eq(n(sim.solve(s)),count%16,'counter increment '+count);s.pulse=0;sim.solve(s);}
}
{
 const s=circuit('74LS161',[['sw1','ic4.1'],['clock','ic4.2'],['vcc1','ic4.7'],['vcc1','ic4.9'],['vcc1','ic4.10']]);const sim=D.createSimulator();
 sim.solve(s);s.switches[0]=1;sim.solve(s);s.time=1;
 const r=sim.solve(s),n=[14,13,12,11].reduce((a,p,i)=>a+r.values['ic4.'+p]*2**i,0);
 eq(n,10,'counter integrates ten clocks between UI frames');
 const before=JSON.stringify(sim.exportState());sim.waveform(s,['ic4.14'],[1,1.01,1.05,1.1]);eq(JSON.stringify(sim.exportState()),before,'scope prediction isolates main state');
}
{
 const s=circuit('74LS194',[['sw1','ic4.1'],['pulse','ic4.11'],['sw2','ic4.9'],['sw3','ic4.10'],['sw4','ic4.2'],['sw5','ic4.7'],['sw6','ic4.3'],['sw7','ic4.4'],['sw8','ic4.5'],['sw9','ic4.6']]);
 const sim=D.createSimulator();sim.solve(s);s.switches[0]=1;s.switches[1]=1;s.switches[2]=1;s.switches[5]=1;s.pulse=1;
 let r=sim.solve(s);eq(r.values['ic4.15'],1,'shift parallel load QA');eq(r.values['ic4.14'],0,'shift parallel load QB');
 s.pulse=0;sim.solve(s);s.switches[2]=0;s.pulse=1;r=sim.solve(s);eq(r.values['ic4.14'],1,'shift right moves QA to QB');
}
{
 const s=circuit('NE555',[['vcc1','ic4.4'],['ic4.2','ic4.6'],['ic4.3','led1']]);s.components={ic4:{RA:10000,RB:10000,C:1e-7}};
 const sim=D.createSimulator();eq(sim.solve(s).values.led1,1,'555 starts charging');s.time=.0015;eq(sim.solve(s).values.led1,0,'555 discharge phase');
 const r=sim.solve(s);eq(r.analog['ic4.6']>1.66&&r.analog['ic4.6']<3.34,true,'555 capacitor analytical voltage');
}
{
 const s=circuit('74LS138',[['sw1','ic4.1'],['sw2','ic4.2'],['sw3','ic4.3'],['gnd1','ic4.4'],['gnd1','ic4.5'],['vcc1','ic4.6']]);
 const sim=D.createSimulator();for(let n=0;n<8;n++){for(let i=0;i<3;i++)s.switches[i]=(n>>i)&1;const r=sim.solve(s);[15,14,13,12,11,10,9,7].forEach((p,i)=>eq(r.values['ic4.'+p],i===n?0:1,'decoder one-hot '+n));}
}
{
 const s=circuit('74LS00',[['sw1','ic4.1'],['ic4.6','ic4.2'],['sw2','ic4.4'],['ic4.3','ic4.5']]);const sim=D.createSimulator();
 s.switches[0]=0;s.switches[1]=1;let r=sim.solve(s);eq(r.values['ic4.3'],1,'NAND latch set Q');eq(r.values['ic4.6'],0,'NAND latch set /Q');
 s.switches[0]=1;r=sim.solve(s);eq(r.values['ic4.3'],1,'NAND latch retains Q after release');eq(r.values['ic4.6'],0,'NAND latch retains /Q');
 s.switches[1]=0;r=sim.solve(s);eq(r.values['ic4.3'],0,'NAND latch reset Q');s.switches[1]=1;r=sim.solve(s);eq(r.values['ic4.3'],0,'NAND latch retains reset');
}
{
 const s=circuit('74LS112',[['sw1','ic4.15'],['vcc1','ic4.4'],['vcc1','ic4.3'],['vcc1','ic4.2'],['pulse','ic4.1']]);const sim=D.createSimulator();
 sim.solve(s);s.switches[0]=1;sim.solve(s);s.pulse=1;eq(sim.solve(s).values['ic4.5'],0,'JK ignores rising edge');s.pulse=0;eq(sim.solve(s).values['ic4.5'],1,'JK toggles on falling edge');
}
{
 const s=circuit('74LS151',[['sw1','ic4.11'],['sw2','ic4.10'],['sw3','ic4.9'],['gnd1','ic4.7'],['vcc1','ic4.4'],['gnd1','ic4.3'],['vcc1','ic4.2'],['gnd1','ic4.1'],['vcc1','ic4.15'],['gnd1','ic4.14'],['vcc1','ic4.13'],['gnd1','ic4.12']]);const sim=D.createSimulator();
 for(let n=0;n<8;n++){for(let i=0;i<3;i++)s.switches[i]=(n>>i)&1;const r=sim.solve(s);eq(r.values['ic4.5'],n%2?0:1,'151 select input '+n);eq(r.values['ic4.6'],n%2?1:0,'151 inverted output '+n);}
}
{
 const s=circuit('74LS192',[['sw1','ic4.14'],['vcc1','ic4.11'],['pulse','ic4.5'],['vcc1','ic4.4']]);s.switches[0]=1;const sim=D.createSimulator();eq(sim.solve(s).values['ic4.3'],0,'192 high clear');s.switches[0]=0;sim.solve(s);
 for(let n=1;n<=10;n++){s.pulse=1;const r=sim.solve(s),v=[3,2,6,7].reduce((a,p,i)=>a+r.values['ic4.'+p]*2**i,0);eq(v,n%10,'192 decade '+n);s.pulse=0;sim.solve(s);}
}
{
 const s=circuit('74LS90',[['sw1','ic4.2'],['sw1','ic4.3'],['gnd1','ic4.6'],['gnd1','ic4.7'],['pulse','ic4.14'],['ic4.12','ic4.1']]);s.switches[0]=1;const sim=D.createSimulator();sim.solve(s);s.switches[0]=0;sim.solve(s);
 for(let n=1;n<=10;n++){s.pulse=1;sim.solve(s);s.pulse=0;const r=sim.solve(s),v=[12,9,8,11].reduce((a,p,i)=>a+r.values['ic4.'+p]*2**i,0);eq(v,n%10,'90 decade ripple '+n);}
}
{
 const s=circuit('CD4511',[['sw1','ic4.7'],['gnd1','ic4.1'],['gnd1','ic4.2'],['gnd1','ic4.6'],['vcc1','ic4.3'],['vcc1','ic4.4'],['sw2','ic4.5']]);const sim=D.createSimulator();s.switches[0]=1;eq(sim.solve(s).values['ic4.13'],0,'4511 digit1 segment a off');eq(sim.solve(s).values['ic4.12'],1,'4511 digit1 segment b on');s.switches[1]=1;s.switches[0]=0;eq(sim.solve(s).values['ic4.13'],0,'4511 latch holds digit1');
}
{
 const s={power:true,chips:{},wires:[wire('scope1.gnd','gnd1'),wire('scope2.gnd','sw1')],switches:[1],time:0};
 const r=D.createSimulator().solve(s);eq(r.values['scope4.gnd'],'X','scope grounds internally common');eq(r.warnings.some(w=>w.includes('短路')),true,'ground clip error produces conflict');
 s.power=false;eq(D.createSimulator().solve(s).values['scope2.gnd'],0,'scope ground common persists with kit power off');
}
{
 const sim=D.createSimulator(),s={power:true,bcd:10,wires:[wire('bcd.A','led1')],time:0};let r=sim.solve(s);
 eq(r.values['bcd.A'],0,'BCD A bit');eq(r.values['bcd.B'],1,'BCD B bit');eq(r.values['bcd.C'],0,'BCD C bit');eq(r.values['bcd.D'],1,'BCD D bit');
 s.power=false;eq(sim.solve(s).values['bcd.A'],'Z','BCD output follows kit power');
}
{
 const sim=D.createSimulator(),s={power:true,chips:{},wires:[wire('vcc1','r1.a'),wire('r1.b','r2.a'),wire('r2.b','led1')],time:0};
 eq(sim.solve(s).values.led1,1,'two resistor digital transmission');
 s.wires.push(wire('gnd1','led1'));const r=sim.solve(s);eq(r.values.led1,0,'strong low overrides resistive pullup');eq(r.warnings.some(w=>w.includes('短路')),false,'resistor is not a short');
}
{
 const s=circuit('74LS47',[['sw1','ic4.7'],['gnd1','ic4.1'],['gnd1','ic4.2'],['gnd1','ic4.6'],['vcc1','ic4.3'],['vcc1','ic4.4'],['vcc1','ic4.5'],['vcc1','r1.a'],['r1.b','ic4.13'],['vcc1','r2.a'],['r2.b','ic4.12']]);s.switches[0]=1;const r=D.createSimulator().solve(s);
 eq(r.values['ic4.13'],1,'47 open-collector inactive output with pullup');eq(r.values['ic4.12'],0,'47 active low output sinks pullup');eq(r.warnings.some(w=>w.includes('短路')),false,'OC pullup is not short');
}
{
 for(const g of D.chips['74LS27'].gates){const s=circuit('74LS27',g.ins.map((p,i)=>['sw'+(i+1),'ic4.'+p]));const sim=D.createSimulator();for(let n=0;n<8;n++){for(let i=0;i<3;i++)s.switches[i]=(n>>i)&1;eq(sim.solve(s).values['ic4.'+g.out],n===0?1:0,'27 NOR truth table '+n);}}
}
{
 const s={power:false,wires:[wire('gnd5','scope1.gnd')],chips:{},time:0},r=D.createSimulator().solve(s);
 eq(r.values['scope4.gnd'],0,'fifth GND terminal is common');
}
{
 const s=circuit('74LS161',[['sw1','ic4.1'],['clock','ic4.2'],['vcc1','ic4.7'],['vcc1','ic4.9'],['vcc1','ic4.10']]),sim=D.createSimulator();s.freq=1000;
 sim.solve(s);s.switches[0]=1;sim.solve(s);const baseline=D.createSimulator();baseline.importState(sim.exportState());
 const times=Array.from({length:201},(_,i)=>i*.00001),wave=sim.waveform(s,['ic4.14','ic4.11'],times);
 times.forEach((time,i)=>{const r=baseline.solve({...s,time});eq(wave.values['ic4.14'][i],r.values['ic4.14'],'cached waveform agrees with full solve QA');eq(wave.values['ic4.11'][i],r.values['ic4.11'],'cached waveform agrees with full solve QD');});
}
{
 const s=circuit('74LS161',[['sw1','ic4.1'],['pulse','ic4.2'],['vcc1','ic4.7'],['vcc1','ic4.9'],['vcc1','ic4.10']]),sim=D.createSimulator();sim.solve(s);s.switches[0]=1;sim.solve(s);s.pulse=1;eq(sim.solve(s).values['ic4.14'],1,'counter at one before topology edit');
 s.wires.push(wire('ic4.14','scope1.tip'));eq(sim.solve(s).values['ic4.14'],1,'probe attachment does not reset counter');
}
{
 const s=circuit('NE555',[['vcc1','ic4.4'],['pulseN','ic4.2']]),sim=D.createSimulator();s.components={ic4:{mode:'monostable',RA:10000,C:1e-7}};
 eq(sim.solve(s).values['ic4.3'],0,'555 monostable idle');s.time=.0001;s.pulse=1;eq(sim.solve(s).values['ic4.3'],1,'555 monostable immediate trigger');s.time=.0013;s.pulse=0;eq(sim.solve(s).values['ic4.3'],0,'555 monostable timeout');
}
{
 const s={power:true,chips:{ic4:'74LS00'},switches:[1,0],wires:[wire('sw1','ic4.14'),wire('sw2','ic4.7'),wire('sw2','ic4.1'),wire('sw2','ic4.2')],time:0};const r=D.createSimulator().solve(s);
 eq(r.powered.ic4,false,'logic switches are not accepted as IC supply rails');eq(r.values['ic4.3'],'Z','no fabricated output with switch power');
}
{
 const sim=D.createSimulator(),s={power:true,bcd1:0,bcd2:0,wires:[],chips:{},time:0};
 for(let digit=0;digit<=9;digit++){s.bcd1=digit;s.bcd2=9-digit;const r=sim.solve(s);
  ['A','B','C','D'].forEach((p,i)=>{eq(r.values['bcd1.'+p],(digit>>i)&1,'left thumbwheel BCD '+digit);eq(r.values['bcd.'+p],(digit>>i)&1,'legacy endpoint aliases left thumbwheel '+digit);eq(r.values['bcd2.'+p],((9-digit)>>i)&1,'right thumbwheel BCD '+(9-digit));});}
 s.bcd=15;s.bcd1=3;s.bcd2=7;let r=sim.solve(s);eq(r.values['bcd1.C'],0,'explicit left wheel overrides legacy bcd');eq(r.values['bcd2.C'],1,'right wheel is independent');
 s.power=false;r=sim.solve(s);eq(r.values['bcd1.A'],'Z','left wheel unpowered');eq(r.values['bcd2.A'],'Z','right wheel unpowered');
}
console.log('DigitalSim checks passed:',checks);
