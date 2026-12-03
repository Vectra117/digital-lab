/* Digital Lab - MIT license. Educational four-state, zero-delay digital model.
 * Pinouts: Texas Instruments manufacturer data sheets, linked per component.
 * X = indeterminate/conflicting; Z = undriven. Voltages and 555 timing are
 * educational approximations, not transistor-level or hardware certification.
 */
(function (root) {
  'use strict';
  const X = 'X', Z = 'Z';
  const bit = v => v === 0 || v === 1;
  const inv = v => bit(v) ? 1 - v : X;
  const and = a => a.includes(0) ? 0 : a.every(v => v === 1) ? 1 : X;
  const or = a => a.includes(1) ? 1 : a.every(v => v === 0) ? 0 : X;
  const xor = a => a.every(bit) ? a.reduce((v, b) => v ^ b, 0) : X;
  const clone = o => JSON.parse(JSON.stringify(o));
  const CHIPS = {};
  const source = s => 'https://www.ti.com/lit/ds/symlink/' + s + '.pdf';
  function define(name, pins, description, labels, extra) {
    CHIPS[name] = Object.assign({pins, description, labels: Object.assign({[pins]:'VCC', [pins/2]:'GND'}, labels),
      power:{vcc:pins,gnd:pins/2}, source:source('sn'+name.toLowerCase())}, extra || {});
  }
  const quad = [[1,2,3],[4,5,6],[9,10,8],[12,13,11]];
  [['74LS00','四组二输入与非门','nand'],['74LS08','四组二输入与门','and'],
    ['74LS32','四组二输入或门','or'],['74LS86','四组二输入异或门','xor']].forEach(([n,d,op]) => {
    const labels = {}; quad.forEach((g,i)=>{labels[g[0]]=(i+1)+'A';labels[g[1]]=(i+1)+'B';labels[g[2]]=(i+1)+'Y';});
    define(n,14,d,labels,{gates:quad.map(g=>({ins:g.slice(0,2),out:g[2],op}))});
  });
  const norPins = [[2,3,1],[5,6,4],[8,9,10],[11,12,13]], norLabels={};
  norPins.forEach((g,i)=>{norLabels[g[0]]=(i+1)+'A';norLabels[g[1]]=(i+1)+'B';norLabels[g[2]]=(i+1)+'Y';});
  define('74LS02',14,'四组二输入或非门',norLabels,{gates:norPins.map(g=>({ins:g.slice(0,2),out:g[2],op:'nor'}))});
  const notPins=[[1,2],[3,4],[5,6],[9,8],[11,10],[13,12]],notLabels={};
  notPins.forEach((g,i)=>{notLabels[g[0]]=(i+1)+'A';notLabels[g[1]]=(i+1)+'Y';});
  define('74LS04',14,'六组反相器',notLabels,{gates:notPins.map(g=>({ins:[g[0]],out:g[1],op:'not'}))});
  define('74LS20',14,'两组四输入与非门',{1:'1A',2:'1B',3:'NC',4:'1C',5:'1D',6:'1Y',8:'2Y',9:'2A',10:'2B',11:'NC',12:'2C',13:'2D'},
    {gates:[{ins:[1,2,4,5],out:6,op:'nand'},{ins:[9,10,12,13],out:8,op:'nand'}]});
  define('74LS27',14,'三组3输入或非门',
    {1:'1A',2:'1B',13:'1C',12:'1Y',3:'2A',4:'2B',5:'2C',6:'2Y',9:'3A',10:'3B',11:'3C',8:'3Y'},
    {gates:[{ins:[1,2,13],out:12,op:'nor'},{ins:[3,4,5],out:6,op:'nor'},{ins:[9,10,11],out:8,op:'nor'}]});
  ['74LS125','74LS126'].forEach(n=>define(n,14,'四组总线三态缓冲器（'+(n==='74LS125'?'低':'高')+'电平使能）',
    {1:'1/OE',2:'1A',3:'1Y',4:'2/OE',5:'2A',6:'2Y',8:'3Y',9:'3A',10:'3/OE',11:'4Y',12:'4A',13:'4/OE'},
    {buffers:[[1,2,3],[4,5,6],[10,9,8],[13,12,11]],enable:n==='74LS125'?0:1}));
  define('74LS138',16,'3线—8线译码器，输出低有效',{1:'A',2:'B',3:'C',4:'/G2A',5:'/G2B',6:'G1',7:'/Y7',9:'/Y6',10:'/Y5',11:'/Y4',12:'/Y3',13:'/Y2',14:'/Y1',15:'/Y0'});
  define('74LS151',16,'8选1数据选择器',{1:'D3',2:'D2',3:'D1',4:'D0',5:'Y',6:'/Y',7:'/G',9:'C',10:'B',11:'A',12:'D7',13:'D6',14:'D5',15:'D4'});
  define('74LS153',16,'双4选1数据选择器',{1:'/1G',2:'B',3:'1C3',4:'1C2',5:'1C1',6:'1C0',7:'1Y',9:'2Y',10:'2C0',11:'2C1',12:'2C2',13:'2C3',14:'A',15:'/2G'});
  define('74LS74',14,'双D触发器，上升沿，异步置位/清零低有效',{1:'/1CLR',2:'1D',3:'1CLK',4:'/1PRE',5:'1Q',6:'/1Q',8:'/2Q',9:'2Q',10:'/2PRE',11:'2CLK',12:'2D',13:'/2CLR'},
    {sequential:true,source:source('sn74ls74a'),ffs:[{clr:1,d:2,clk:3,pre:4,q:5,nq:6},{clr:13,d:12,clk:11,pre:10,q:9,nq:8}]});
  define('74LS112',16,'双JK触发器，下降沿，异步置位/清零低有效',{1:'1CLK',2:'1K',3:'1J',4:'/1PRE',5:'1Q',6:'/1Q',7:'/2Q',9:'2Q',10:'/2PRE',11:'2J',12:'2K',13:'2CLK',14:'/2CLR',15:'/1CLR'},
    {sequential:true,source:source('sn74ls112a'),ffs:[{clk:1,k:2,j:3,pre:4,q:5,nq:6,clr:15},{clk:13,k:12,j:11,pre:10,q:9,nq:7,clr:14}]});
  ['74LS160','74LS161','74LS162','74LS163'].forEach(n=>define(n,16,
    (n==='74LS160'||n==='74LS162'?'十进制':'四位二进制')+'同步计数器（'+(n==='74LS162'||n==='74LS163'?'同步':'异步')+'清零）',
    {1:'/CLR',2:'CLK',3:'A',4:'B',5:'C',6:'D',7:'ENP',9:'/LOAD',10:'ENT',11:'QD',12:'QC',13:'QB',14:'QA',15:'RCO'},
    {sequential:true,source:source('sn74ls161a'),mod:n==='74LS160'||n==='74LS162'?10:16,syncClear:n==='74LS162'||n==='74LS163'}));
  ['74LS192','74LS193'].forEach(n=>define(n,16,(n==='74LS192'?'十进制':'二进制')+'双时钟加减计数器，异步高有效清零',
    {1:'B',2:'QB',3:'QA',4:'DOWN',5:'UP',6:'QC',7:'QD',9:'D',10:'C',11:'/LOAD',12:'/CO',13:'/BO',14:'CLR',15:'A'},
    {sequential:true,source:source('sn74ls193'),mod:n==='74LS192'?10:16}));
  define('74LS194',16,'四位双向通用移位寄存器',{1:'/CLR',2:'SR',3:'A',4:'B',5:'C',6:'D',7:'SL',9:'S0',10:'S1',11:'CLK',12:'QD',13:'QC',14:'QB',15:'QA'},
    {sequential:true,source:source('sn74ls194a')});
  define('74LS90',14,'二/五分频异步十进制计数器；QA接CKB组成十进制',
    {1:'CKB',2:'R0(1)',3:'R0(2)',4:'NC',5:'VCC',6:'R9(1)',7:'R9(2)',8:'QC',9:'QB',10:'GND',11:'QD',12:'QA',13:'NC',14:'CKA'},
    {power:{vcc:5,gnd:10},sequential:true});
  ['74LS47','74LS48'].forEach(n=>define(n,16,'BCD七段译码器（'+(n==='74LS47'?'共阳，集电极开路低有效':'共阴，高有效')+'）',
    {1:'B',2:'C',3:'/LT',4:'/BI /RBO',5:'/RBI',6:'D',7:'A',9:'e',10:'d',11:'c',12:'b',13:'a',14:'g',15:'f'},
    {source:source('sn74ls47'),openCollector:n==='74LS47'}));
  define('CD4511',16,'BCD锁存七段译码驱动器，共阴极',{1:'B',2:'C',3:'/LT',4:'/BL',5:'LE',6:'D',7:'A',9:'e',10:'d',11:'c',12:'b',13:'a',14:'g',15:'f'},
    {source:source('cd4511b'),sequential:true});
  define('NE555',8,'555时基：RC参数化多谐/单稳态教学近似',{1:'GND',2:'TRIG',3:'OUT',4:'/RESET',5:'CTRL',6:'THRES',7:'DISCH',8:'VCC'},
    {power:{vcc:8,gnd:1},source:source('ne555'),sequential:true,approximate:true});
  const SEG = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
  CHIPS['74LS00'].labels[9]='3B';CHIPS['74LS00'].labels[10]='3A';
  CHIPS['74LS00'].labels[12]='4B';CHIPS['74LS00'].labels[13]='4A';
  CHIPS['74LS86'].source=source('sn74ls86a');
  function outputPins(name,m){
    if(m.gates)return m.gates.map(g=>g.out);
    if(m.buffers)return m.buffers.map(g=>g[2]);
    if(m.ffs)return m.ffs.flatMap(f=>[f.q,f.nq]);
    if(name==='74LS138')return [7,9,10,11,12,13,14,15];
    if(name==='74LS151')return [5,6];
    if(name==='74LS153')return [7,9];
    if(/^74LS16[0-3]$/.test(name))return [11,12,13,14,15];
    if(name==='74LS192'||name==='74LS193')return [2,3,6,7,12,13];
    if(name==='74LS194')return [12,13,14,15];
    if(name==='74LS90')return [8,9,11,12];
    if(name==='NE555')return [3,7];
    if(name==='74LS47'||name==='74LS48'||name==='CD4511')return [9,10,11,12,13,14,15];
    return [];
  }
  function canonical(n) {
    n=String(n||'').toUpperCase().replace(/^SN/,'').replace(/\s+/g,'');
    if (/^74LS(?:74|86|112|160|161|162|163|194)A$/.test(n))n=n.slice(0,-1);
    if(n==='555'||n==='LM555')n='NE555'; if(n==='CD4511B')n='CD4511';
    return n;
  }
  class UnionFind {
    constructor(){this.p=new Map();}
    find(x){if(!this.p.has(x))this.p.set(x,x);let p=this.p.get(x);if(p!==x){p=this.find(p);this.p.set(x,p);}return p;}
    join(a,b){this.p.set(this.find(a),this.find(b));}
  }
  function clock(t,f){if(!(f>0))return 0;return Math.floor((t*f+1e-10)*2)%2===0?0:1;}
  function sourceSpecs(s){const f=Number(s.freq??s.frequency??1000);return [
    ['clock',f],['q1',f/2],['q2',f/4],['q3',f/8],['q4',f/16],
    ['fixed1',1],['fixed1k',1000],['fixed10k',10000],['fixed20k',20000]];}
  function compileGraph(s,wires,key){
    const uf=new UnionFind(),installed=[],members={},warnings=[],resistors=[];
    for(const w of wires)if(w&&w.a&&w.b)uf.join(String(w.a),String(w.b));
    const add=x=>uf.find(x);
    for(let i=1;i<=12;i++){add('sw'+i);add('led'+i);}
    for(let i=1;i<=5;i++){uf.join('vcc1','vcc'+i);uf.join('gnd1','gnd'+i);}
    for(let i=1;i<=4;i++){add('scope'+i+'.tip');uf.join('scope1.gnd','scope'+i+'.gnd');}
    for(let i=1;i<=20;i++){add('r'+i+'.a');add('r'+i+'.b');resistors.push(['r'+i+'.a','r'+i+'.b']);}
    for(const p of ['A','B','C','D']){uf.join('bcd.'+p,'bcd1.'+p);add('bcd2.'+p);}
    for(let i=1;i<=6;i++)for(const p of ['A','B','C','D'])add('dec'+i+'.'+p);
    for(let i=1;i<=2;i++)for(const p of 'abcdefg'.split('').concat(['dp','com']))add('disp'+i+'.'+p);
    for(const n of ['neg','pulse','pulseN','clock','q1','q2','q3','q4','fixed1','fixed1k','fixed10k','fixed20k'])add(n);
    for(const [slot,raw] of Object.entries(s.chips||{})){
      const name=canonical(typeof raw==='object'?raw.type:raw),model=CHIPS[name];
      if(!model){warnings.push(slot+'：尚未实现芯片 '+name);continue;}
      installed.push({slot,name,model});for(let p=1;p<=model.pins;p++)add(slot+'.'+p);
    }
    const roots={};for(const e of uf.p.keys()){const r=uf.find(e);roots[e]=r;(members[r]||(members[r]=[])).push(e);}
    const passiveRoots=resistors.map(([a,b])=>[roots[a],roots[b]]).filter(([a,b])=>a!==b&&(members[a].length>1||members[b].length>1));
    return {key,uf,installed,members,roots,warnings,resistors:passiveRoots,memberEntries:Object.entries(members)};
  }
  // Recognize the trainer's standard timing networks; this is not a general analog solver.
  const PANEL_R=[100,510,1000,1000,3000,4700,4700,5100,5100,10000,10000,10000,30000,30000,47000,100000,100000,150000,1000000,22000000];
  const PANEL_C=[20e-12,300e-12,1e-9,4.7e-9,10e-9,10e-9,22e-9,47e-9,47e-9,100e-9,100e-9,220e-9,1e-6,10e-6,47e-6,100e-6];
  function timerConfig(graph,s,slot){
    const raw=(s.components||{})[slot]||{},root=e=>graph.uf.find(e),v=root('vcc1'),g=root('gnd1'),n=root(slot+'.6'),d=root(slot+'.7');
    const caps=PANEL_C.map((C,i)=>({C,a:root('c'+(i+1)+'.a'),b:root('c'+(i+1)+'.b'),id:i+1})).filter(c=>(c.a===n&&c.b===g)||(c.b===n&&c.a===g));
    if(raw.source==='parameters'||(raw.source!=='auto'&&!caps.length&&raw.RA&&raw.C))return {...raw,valid:true,source:'parameters'};
    const mode=root(slot+'.2')===n?'astable':'monostable';
    const fail=message=>({mode,source:'auto',valid:false,message});
    if(n===g||n===v||v===g)return fail('定时节点或电源被导线短接。');
    if(caps.length!==1)return fail('需将一只定时电容连接在6脚与GND之间。');
    if(caps[0].id>=14&&caps[0].a!==n)return fail('定时电解电容极性接反：左端正极接6脚，右端负极接GND。');
    const edges=PANEL_R.map((R,i)=>({R,a:root('r'+(i+1)+'.a'),b:root('r'+(i+1)+'.b')})).filter(e=>e.a!==e.b);
    function resistance(a,b,blocked){
      if(a===b)return null;const found=[];
      function walk(at,seen,total){if(found.length>1)return;if(at===b){found.push(total);return;}for(const e of edges){const next=e.a===at?e.b:e.b===at?e.a:null;if(next===null||seen.has(next)||(next!==b&&blocked.includes(next)))continue;walk(next,new Set([...seen,next]),total+e.R);}}
      walk(a,new Set([a]),0);return found.length===1?found[0]:null;
    }
    if(mode==='monostable'&&d!==n)return fail('单稳态需将6脚与7脚连接。');
    const RA=resistance(v,d,[g,n]),RB=mode==='astable'?resistance(d,n,[g,v]):1,C=caps[0].C;
    if(!RA||!RB)return fail('请检查定时电阻：单稳态为+5V→R→6/7脚；多谐为+5V→RA→7脚→RB→2/6脚。');
    return {mode,source:'auto',valid:true,RA,RB,C,width:1.1*RA*C,period:Math.LN2*(RA+2*RB)*C};
  }
  function makeSimulator(seed) {
    let state=seed?clone(seed):{},lastTime=null,lastSignature='',lastPower=false,previousValues={},compiled=null;
    function reset(){state={};lastTime=null;lastSignature='';lastPower=false;previousValues={};}
    function exportState(){return {state:clone(state),lastTime,lastSignature,lastPower,previousValues:clone(previousValues)};}
    function importState(v){state=clone(v.state||{});lastTime=v.lastTime;lastSignature=v.lastSignature;lastPower=v.lastPower;previousValues=clone(v.previousValues||{});}
    function solve(s,sampleEndpoints) {
      s=s||{}; const t=Number.isFinite(Number(s.time))?Math.max(0,Number(s.time)):0;
      const wires=Array.isArray(s.wires)?s.wires:[];
      const key=JSON.stringify([s.chips,wires.map(w=>[w.a,w.b])]);
      if(!compiled||compiled.key!==key)compiled=compileGraph(s,wires,key);
      const {uf,installed,members,resistors,memberEntries,roots}=compiled,warnings=new Set(compiled.warnings);
      const sampling=Array.isArray(sampleEndpoints),timers={};
      for(const c of installed)if(c.name==='NE555')timers[c.slot]=timerConfig(compiled,s,c.slot);
      for(const c of installed){const {slot,name,model}=c;
        c.retained=!!state[slot]&&state[slot].type===name;
        if(!c.retained)state[slot]={type:name,q:Array(model.ffs?2:4).fill(X),prev:{},latched:X,n:X,a:X,b:X};
      }
      Object.keys(state).forEach(slot=>{if(!installed.some(c=>c.slot===slot))delete state[slot];});
      const signature=JSON.stringify([s.chips,wires.map(w=>[w.a,w.b]),s.switches,s.pulse,s.bcd,s.bcd1,s.bcd2,s.components,s.freq??s.frequency,s.power]);
      const switched=lastSignature!==signature||lastPower!==!!s.power;
      // A topology/input edit is applied at the requested instant; no retroactive
      // simulation of a newly connected circuit over the preceding time interval.
      let values={},analog={},powered={},steps=0,settleCount=0;
      function atTime(now){
        const sourceDrivers=[];
        function drive(list,e,v,kind){list.push({e,r:roots[e],v,kind:kind||'logic'});}
        if(s.power){for(let i=1;i<=5;i++)drive(sourceDrivers,'vcc'+i,1,'supply');
          for(let i=1;i<=12;i++)drive(sourceDrivers,'sw'+i,(s.switches||[])[i-1]===1?1:0);
          // Two independent decimal thumbwheels. Old projects with only bcd
          // keep their 4-bit value; bcd.* is electrically the bcd1.* alias.
          const bcd1=Math.max(0,Math.min(s.bcd1===undefined?15:9,Math.floor(Number(s.bcd1??s.bcd)||0)));
          const bcd2=Math.max(0,Math.min(9,Math.floor(Number(s.bcd2)||0)));
          ['A','B','C','D'].forEach((p,i)=>{drive(sourceDrivers,'bcd1.'+p,(bcd1>>i)&1);drive(sourceDrivers,'bcd2.'+p,(bcd2>>i)&1);});
          for(const [e,f] of sourceSpecs(s))drive(sourceDrivers,e,clock(now,f),'clock');
          drive(sourceDrivers,'pulse',s.pulse===1?1:0);drive(sourceDrivers,'pulseN',s.pulse===1?0:1);
          drive(sourceDrivers,'neg',X,'negative');
        }
        for(let i=1;i<=5;i++)drive(sourceDrivers,'gnd'+i,0,'ground');
        function resolve(drivers){const nets={},out={},netValues={};
          for(const d of drivers){if(d.v===Z)continue;(nets[d.r]||(nets[d.r]=[])).push(d);}
          for(const [r] of memberEntries){
            const ds=nets[r]||[],vs=ds.map(d=>d.v);let v=Z;
            if(vs.includes(X))v=X; else if(vs.includes(0)&&vs.includes(1))v=X; else if(vs.length)v=vs[0];
            if(vs.includes(0)&&vs.includes(1))warnings.add('接线冲突/短路：'+ds.map(d=>d.e).join('、'));
            netValues[r]=v;
          }
          // Basic unloaded digital transmission through the panel resistors.
          // A strong gate output overrides a resistor pull. Opposing weak
          // sources become X: resistance-weighted analog division is not solved.
          for(let pass=0;pass<resistors.length+1;pass++){
            const pulls={};for(const [ra,rb] of resistors){
              if(netValues[ra]!==Z&&!nets[rb])(pulls[rb]||(pulls[rb]=[])).push(netValues[ra]);
              if(netValues[rb]!==Z&&!nets[ra])(pulls[ra]||(pulls[ra]=[])).push(netValues[rb]);}
            let change=false;for(const [r,vs] of Object.entries(pulls)){
              const v=vs.includes(X)||vs.includes(0)&&vs.includes(1)?X:vs[0];
              if(v===X)warnings.add('电阻网络存在不确定电平；本模型不计算电阻分压、输入负载或电流。');
              if(netValues[r]!==v){netValues[r]=v;change=true;}}
            if(!change)break;
          }
          for(const [r,es] of memberEntries)for(const e of es)out[e]=netValues[r];
          return out;
        }
        function readFor(c,v){return p=>v[c.slot+'.'+p]??Z;}
        function same(a,b){const ks=Object.keys(a);return ks.length===Object.keys(b).length&&ks.every(k=>a[k]===b[k]);}
        let current=resolve(sourceDrivers),allDrivers=[],stable=false;
        // A resolved, cross-coupled gate latch retains its previous stable
        // solution. At first power-up the same feedback remains X until set or
        // reset. Values are only an initial guess, never extra output drivers.
        const guesses={};
        if(s.power&&lastPower)for(const c of installed)if(c.retained)for(const p of outputPins(c.name,c.model)){
          const e=c.slot+'.'+p,old=previousValues[e],r=uf.find(e);if(bit(old))(guesses[r]||(guesses[r]=[])).push(old);
        }
        for(const [r,gs] of Object.entries(guesses))if((members[r]||[]).every(e=>current[e]===Z)){
          const v=gs.every(x=>x===gs[0])?gs[0]:X;for(const e of members[r]||[])current[e]=v;
        }
        function evalOutputs(v){const ds=sourceDrivers.slice();powered={};
          for(const c of installed){const {slot,name,model:m}=c,r=readFor(c,v),st=state[slot];
            const isPowered=!!s.power&&r(m.power.vcc)===1&&r(m.power.gnd)===0&&roots[slot+'.'+m.power.vcc]===roots.vcc1&&roots[slot+'.'+m.power.gnd]===roots.gnd1;powered[slot]=isPowered;
            if(!isPowered)continue;
            const put=(p,val)=>drive(ds,slot+'.'+p,val,'output');
            if(m.gates){for(const g of m.gates){const a=g.ins.map(r);let z=g.op==='nand'?inv(and(a)):g.op==='and'?and(a):g.op==='or'?or(a):g.op==='nor'?inv(or(a)):g.op==='xor'?xor(a):inv(a[0]);put(g.out,z);}}
            else if(m.buffers){for(const [en,i,o] of m.buffers)put(o,r(en)===m.enable?(bit(r(i))?r(i):X):bit(r(en))?Z:X);}
            else if(name==='74LS138'){
              const en=and([r(6),inv(r(4)),inv(r(5))]),sel=[r(1),r(2),r(3)];
              const n=sel.every(bit)?sel[0]+2*sel[1]+4*sel[2]:X;
              [15,14,13,12,11,10,9,7].forEach((p,i)=>put(p,en===0?1:en===1&&n!==X?(i===n?0:1):X));
            }else if(name==='74LS151'){
              const a=[r(11),r(10),r(9)],idx=a.every(bit)?a[0]+2*a[1]+4*a[2]:X;
              const out=r(7)===1?0:r(7)===0&&idx!==X?r([4,3,2,1,15,14,13,12][idx]):X;
              put(5,bit(out)?out:X);put(6,inv(out));
            }else if(name==='74LS153'){
              const a=[r(14),r(2)],idx=a.every(bit)?a[0]+2*a[1]:X;
              [[1,[6,5,4,3],7],[15,[10,11,12,13],9]].forEach(([en,ps,y])=>put(y,r(en)===1?0:r(en)===0&&idx!==X?(bit(r(ps[idx]))?r(ps[idx]):X):X));
            }else if(m.ffs){m.ffs.forEach((ff,i)=>{if(r(ff.pre)===0&&r(ff.clr)===0){put(ff.q,1);put(ff.nq,1);}else{put(ff.q,st.q[i]);put(ff.nq,inv(st.q[i]));}});
            }else if(/^74LS16[0-3]$/.test(name)){
              [14,13,12,11].forEach((p,i)=>put(p,st.q[i]));const max=st.q.every(bit)?st.q.reduce((n,b,i)=>n+b*2**i,0)===m.mod-1:X;
              put(15,and([r(10),max===X?X:Number(max)]));
            }else if(name==='74LS192'||name==='74LS193'){
              [3,2,6,7].forEach((p,i)=>put(p,st.q[i]));const n=st.q.every(bit)?st.q.reduce((a,b,i)=>a+b*2**i,0):X;
              put(12,n===X?X:or([r(5),Number(n!==m.mod-1)]));put(13,n===X?X:or([r(4),Number(n!==0)]));
            }else if(name==='74LS194'){
              [15,14,13,12].forEach((p,i)=>put(p,st.q[i]));
            }else if(name==='74LS90'){
              put(12,st.a);[9,8,11].forEach((p,i)=>put(p,st.b===X?X:(st.b>>i)&1));
            }else if(name==='74LS47'||name==='74LS48'||name==='CD4511'){
              const input=[r(7),r(1),r(2),r(6)],n=name==='CD4511'?(r(5)===0?(input.every(bit)?input.reduce((a,b,i)=>a+b*2**i,0):X):st.latched):(input.every(bit)?input.reduce((a,b,i)=>a+b*2**i,0):X);
              const blank=r(4)===0||name!=='CD4511'&&r(5)===0&&n===0;
              const lamp=r(3)===0,unknown=!bit(r(3))||!bit(r(4))||(name!=='CD4511'&&!bit(r(5)))||n===X;
              const pattern=blank?'':lamp?'abcdefg':n<10?SEG[n]:'';
              [13,12,11,10,9,15,14].forEach((p,i)=>{const on=pattern.includes('abcdefg'[i]);put(p,blank?(name==='74LS47'?Z:0):lamp?(name==='74LS47'?0:1):unknown?X:name==='74LS47'?(on?0:Z):Number(on));});
            }else if(name==='NE555'){
              const cfg=timers[slot],ra=Number(cfg.RA??10000),rb=Number(cfg.RB??10000),cap=Number(cfg.C??1e-7);
              if(st.epoch===undefined)st.epoch=now;
              let y=X;
              if(r(4)===0){y=0;st.capVoltage=null;}
              else if(r(4)===1&&cfg.valid&&ra>0&&rb>0&&cap>0){
                if(cfg.mode==='monostable'){y=(now<Number(st.until||0)||(st.until>0&&r(2)===0))?1:0;st.capVoltage=y?Math.min(10/3,5*(1-Math.exp(-Math.max(0,now-(st.start||0))/(ra*cap)))):0;}
                else if(uf.find(slot+'.2')===uf.find(slot+'.6')){
                  const th=Math.LN2*(ra+rb)*cap,tl=Math.LN2*rb*cap,phase=((now-(st.epoch||0))%(th+tl)+(th+tl))%(th+tl);y=phase<th?1:0;
                  st.capVoltage=y?5-(5-5/3)*Math.exp(-phase/((ra+rb)*cap)):10/3*Math.exp(-(phase-th)/(rb*cap));
                }
              }
              put(3,y);put(7,y===0?0:y===1?Z:X);
            }
          }
          return ds;
        }
        function settle(){
          for(let d=0;d<64;d++){allDrivers=evalOutputs(current);const nv=resolve(allDrivers);settleCount++;
            if(same(nv,current)){current=nv;return true;} current=nv;}
          warnings.add('电路未收敛：可能存在组合反馈或振荡；零延迟模型无法解析。');return false;
        }
        stable=settle();
        // Propagate sequential events by delta cycles. All flip-flops in one
        // delta sample their old inputs before any updated Q is published.
        for(let delta=0;delta<32;delta++){
          let changed=false; const updates=[];
          for(const c of installed){const {slot,name,model:m}=c,st=state[slot],r=readFor(c,current);
            if(!m.sequential)continue;
            if(!powered[slot]){if(st.on){st.q.fill(X);st.a=X;st.b=X;st.latched=X;delete st.epoch;st.until=0;st.capVoltage=null;}st.on=false;st.prev={};continue;}
            st.on=true;let q=st.q.slice(),a=st.a,b=st.b,latched=st.latched;
            const prev=Object.assign({},st.prev);
            const edge=(p,rising=true)=>{const old=st.prev[p],v=r(p);prev[p]=v;return rising?old===0&&v===1:old===1&&v===0;};
            if(m.ffs){m.ffs.forEach((ff,i)=>{
              const clkEdge=edge(ff.clk,name==='74LS74');
              if(r(ff.pre)===0&&r(ff.clr)===0){q[i]=X;warnings.add(slot+'：置位和清零同时有效，释放后的状态不确定。');}
              else if(r(ff.clr)===0)q[i]=0;else if(r(ff.pre)===0)q[i]=1;
              else if(r(ff.clr)!==1||r(ff.pre)!==1)q[i]=X;
              else if(clkEdge){if(name==='74LS74')q[i]=bit(r(ff.d))?r(ff.d):X;
                else{const j=r(ff.j),k=r(ff.k);q[i]=j===0&&k===0?q[i]:j===1&&k===0?1:j===0&&k===1?0:j===1&&k===1?inv(q[i]):X;}}
            });
            }else if(/^74LS16[0-3]$/.test(name)){
              const e=edge(2);
              if(!m.syncClear&&r(1)!==0&&r(1)!==1)q=[X,X,X,X];
              else if(r(1)===0&&(!m.syncClear||e))q=[0,0,0,0];
              else if(e){if(r(9)===0)q=[3,4,5,6].map(p=>bit(r(p))?r(p):X);
                else if(r(1)!==1||r(9)!==1)q=[X,X,X,X];
                else{const en=and([r(7),r(10)]);if(en===1){const n=q.every(bit)?q.reduce((a,b,i)=>a+b*2**i,0):X;q=n===X?[X,X,X,X]:Array.from({length:4},(_,i)=>(((n+1)%m.mod)>>i)&1);}else if(en!==0)q=[X,X,X,X];}}
            }else if(name==='74LS192'||name==='74LS193'){
              const up=edge(5),down=edge(4);
              if(r(14)===1)q=[0,0,0,0];else if(r(14)!==0)q=[X,X,X,X];
              else if(r(11)===0)q=[15,1,10,9].map(p=>bit(r(p))?r(p):X);
              else if(r(11)!==1)q=[X,X,X,X];
              else if(up&&r(4)===1||down&&r(5)===1){const n=q.every(bit)?q.reduce((a,b,i)=>a+b*2**i,0):X;
                const next=n===X?X:(n+(up?1:-1)+m.mod)%m.mod;q=next===X?[X,X,X,X]:Array.from({length:4},(_,i)=>(next>>i)&1);}
            }else if(name==='74LS194'){
              const e=edge(11);if(r(1)===0)q=[0,0,0,0];else if(r(1)!==1)q=[X,X,X,X];
              else if(e){const s0=r(9),s1=r(10);if(s0===1&&s1===1)q=[3,4,5,6].map(p=>bit(r(p))?r(p):X);
                else if(s0===1&&s1===0)q=[bit(r(2))?r(2):X,q[0],q[1],q[2]];
                else if(s0===0&&s1===1)q=[q[1],q[2],q[3],bit(r(7))?r(7):X];
                else if(!(s0===0&&s1===0))q=[X,X,X,X];}
            }else if(name==='74LS90'){
              const ea=edge(14,false),eb=edge(1,false),zero=and([r(2),r(3)]),nine=and([r(6),r(7)]);
              if(nine===1){a=1;b=4;}else if(zero===1){a=0;b=0;}
              else if(zero===X||nine===X){a=X;b=X;}else{if(ea)a=inv(a);if(eb)b=b===X?X:(b+1)%5;}
            }else if(name==='CD4511'){
              if(r(5)===0){const inp=[7,1,2,6].map(r);latched=inp.every(bit)?inp.reduce((n,b,i)=>n+b*2**i,0):X;}
              else if(r(5)!==1)latched=X;
            }else if(name==='NE555'){
              const cfg=timers[slot];if(st.epoch===undefined)st.epoch=now;
              const oldUntil=st.until,e=edge(2,false);if(r(4)===0)st.until=0;
              else if(cfg.valid&&cfg.mode==='monostable'&&e&&!(now<Number(st.until||0))){st.start=now;st.until=now+1.1*Number(cfg.RA||10000)*Number(cfg.C||1e-7);}
              if(st.until!==oldUntil)changed=true;
            }
            const different=q.some((v,i)=>v!==st.q[i])||a!==st.a||b!==st.b||latched!==st.latched;
            if(different)changed=true;updates.push({st,q,a,b,latched,prev});
          }
          for(const u of updates)Object.assign(u.st,{q:u.q,a:u.a,b:u.b,latched:u.latched,prev:u.prev});
          if(!changed)break;
          stable=settle()&&stable;
          if(delta===31)warnings.add('时序反馈未稳定，检查复位及反馈接线。');
        }
        if(!stable){for(const d of allDrivers)if(d.kind==='output')for(const e of members[d.r]||[])current[e]=X;}
        values=current;
      }
      // Integrate source edges between UI frames, including high-frequency
      // clocks. Only clocks attached to the installed circuit need events.
      const eventTimes=new Set();let capped=false;
      if(s.power&&!switched&&lastTime!==null&&t>lastTime&&installed.some(c=>c.model.sequential)){
        const activeRoots=new Set();for(const c of installed)for(let p=1;p<=c.model.pins;p++)activeRoots.add(uf.find(c.slot+'.'+p));
        const specs=sourceSpecs(s).filter(([e])=>activeRoots.has(uf.find(e)));
        for(const [e,f] of specs){if(!(f>0))continue;const h=1/(2*f);let k=Math.floor(lastTime/h+1e-8)+1;
          while(k*h<=t+1e-10){eventTimes.add(k*h);if(eventTimes.size>4096){capped=true;break;}k++;}if(capped)break;}
        for(const c of installed.filter(c=>c.name==='NE555')){
          const cfg=timers[c.slot],ra=Number(cfg.RA??10000),rb=Number(cfg.RB??10000),cap=Number(cfg.C??1e-7),period=Math.LN2*(ra+2*rb)*cap,high=Math.LN2*(ra+rb)*cap,epoch=state[c.slot].epoch||0;
          if(!cfg.valid)continue;if(cfg.mode==='monostable'){const end=state[c.slot].until;if(end>lastTime&&end<=t)eventTimes.add(end);continue;}if(!(period>0))continue;let k=Math.floor((lastTime-epoch)/period);
          for(;epoch+k*period<=t;k++){for(const edge of [epoch+k*period,epoch+k*period+high])if(edge>lastTime+1e-10&&edge<=t+1e-10)eventTimes.add(edge);if(eventTimes.size>4096){capped=true;break;}}
        }
      }
      if(capped){warnings.add('本次时间跨度超过4096个时钟边沿；时序已标为不确定。请降低时钟或缩短步长。');for(const st of Object.values(state)){st.q.fill(X);st.a=X;st.b=X;st.prev={};}}
      else for(const et of [...eventTimes].sort((a,b)=>a-b)){atTime(et+1e-12);steps++;}
      atTime(t);steps++;
      // Final diagnostics are based on settled nets, not transient deltas.
      if(!sampling)for(const c of installed){const m=c.model;
        if(s.power&&!powered[c.slot])warnings.add(c.slot+' '+c.name+'：未获得正确电源，请接 '+m.power.vcc+' 脚至+5V、'+m.power.gnd+' 脚至GND。');
        if(powered[c.slot]){
          const outs=new Set(outputPins(c.name,m));
          const floats=Object.keys(m.labels).map(Number).filter(p=>p!==m.power.vcc&&p!==m.power.gnd&&!(c.name==='NE555'&&p===5)&&m.labels[p]!=='NC'&&!outs.has(p)&&values[c.slot+'.'+p]===Z);
          if(floats.length)warnings.add(c.slot+'：输入悬空（'+floats.join('、')+'脚），相关输出可能为X。');
          if(c.name==='NE555'){if(!timers[c.slot].valid)warnings.add(c.slot+'：'+timers[c.slot].message);warnings.add(c.slot+'：555按标准定时网络作解析近似，不模拟通用模拟网络、器件公差或探头负载。');}
        }
      }
      for(const e of sampling?sampleEndpoints:Object.keys(values)){const v=values[e];analog[e]=v===0?0:v===1?5:null;}
      if(s.power)for(const e of members[uf.find('neg')]||[])analog[e]=-5;
      for(const c of installed.filter(c=>c.name==='NE555'&&powered[c.slot])){
        if(typeof state[c.slot].capVoltage==='number')for(const e of members[uf.find(c.slot+'.6')]||[])analog[e]=state[c.slot].capVoltage;
      }
      const displays=[];
      if(!sampling)for(let i=1;i<=2;i++){const com=values['disp'+i+'.com'];displays.push({type:'segments',index:i,segments:'abcdefg'.split('').filter(p=>com===0&&values['disp'+i+'.'+p]===1),dp:com===0&&values['disp'+i+'.dp']===1,valid:com===0});}
      if(!sampling)for(let i=1;i<=6;i++){const bits=['A','B','C','D'].map(p=>values['dec'+i+'.'+p]),n=bits.every(bit)?bits.reduce((v,b,j)=>v+b*2**j,0):null;displays.push({type:'decoded',index:i,value:n,segments:s.power&&n!==null&&n<10?SEG[n].split(''):[],valid:s.power&&n!==null});}
      lastTime=t;lastSignature=signature;lastPower=!!s.power;previousValues=values;
      return {values,analog,timers,warnings:[...warnings],powered,displays,segments:displays,nets:members,time:t,stats:{events:steps,settles:settleCount},approximation:'四态零延迟数字仿真；555为RC解析近似；不模拟真实器件损坏、噪声、负载或通用模拟网络。'};
    }
    function waveform(s,endpoints,times){
      if(typeof endpoints==='string')endpoints=[endpoints];endpoints=endpoints||[];times=times||[];
      const isolated=makeSimulator();isolated.importState(exportState());const vals={},analog={},warnings=new Set();endpoints.forEach(e=>{vals[e]=[];analog[e]=[];});
      if(lastTime!==null&&times.some(t=>t<lastTime))warnings.add('过去波形是独立重建，无法恢复未记录的开关历史。');
      if(times.length&&lastTime!==null&&times[0]<lastTime)isolated.reset();
      const graph=compileGraph(s,Array.isArray(s.wires)?s.wires:[],'waveform');
      const clocks=sourceSpecs(s).filter(([e])=>endpoints.includes(e)||(graph.members[graph.roots[e]]||[]).length>1);
      const continuous=graph.installed.some(c=>c.name==='NE555');
      // Digital circuits are constant between input clock transitions. Reuse
      // the resolved network until a clock edge is crossed; solve() integrates
      // every intervening edge, so counters remain exact at the sample times.
      // 555 capacitor voltage is continuous and therefore sampled every time.
      let prev=-Infinity,lastToken=null,v=null;
      for(const time of times){if(time<prev)throw new Error('waveform times 必须递增');prev=time;
        const token=clocks.map(([,f])=>Math.floor((time*f+1e-10)*2)).join(',');
        if(!v||continuous||token!==lastToken){v=isolated.solve(Object.assign({},s,{time}),endpoints);v.warnings.forEach(w=>warnings.add(w));lastToken=token;}
        for(const e of endpoints){vals[e].push(v.values[e]??Z);analog[e].push(v.analog[e]??null);}}
      return {times,values:vals,analog,warnings:[...warnings]};
    }
    return {solve,reset,waveform,exportState,importState};
  }
  const main=makeSimulator();
  root.DigitalSim=Object.assign({chips:CHIPS,createSimulator:makeSimulator,canonical,logic:{and,or,xor,inv},version:'1.0.0'},main);
  if(typeof module!=='undefined'&&module.exports)module.exports=root.DigitalSim;
})(typeof window!=='undefined'?window:globalThis);
