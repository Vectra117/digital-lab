/* MIT. Actual connected circuit examples; no precomputed lamp/waveform results.
 * Sequential examples start with reset asserted. Release K1 as instructed.
 * 555 is explicitly the engine's parameterized RC educational approximation.
 */
(function(root) {
  'use strict';
  const quad=[[1,2],[4,5],[9,10],[12,13]], nots=[[1],[3],[5],[9],[11],[13]];
  function blank(){return {power:true,dc:true,chips:{},wires:[],switches:Array(12).fill(0),freq:1,components:{},pulse:0};}
  function link(s,a,b,color){s.wires.push({a,b,color:color||'#d3ce42'});return s;}
  function pin(c,p){return c+'.'+p;}
  function chip(s,c,type){
    s.chips[c]=type;const size=type==='NE555'?8:['74LS153','74LS112','74LS194','74LS192'].includes(type)?16:14;
    link(s,'vcc1',pin(c,size),'#d95145');link(s,'gnd1',pin(c,type==='NE555'?1:size/2),'#343c46');return s;
  }
  function inputs(s,c,pins,end){pins.forEach(p=>link(s,end||'gnd1',pin(c,p),end==='vcc1'?'#d95145':end?'#d3ce42':'#343c46'));}
  function gates(s,c,type,used){chip(s,c,type);(type==='74LS04'?nots:quad).forEach((g,i)=>{if(!used.includes(i))inputs(s,c,g);});}
  function probe(s,ch,source){link(s,source,'scope'+ch+'.tip',ch===1?'#d3ae32':ch===2?'#38bed1':ch===3?'#ca5eaa':'#557bdc');link(s,'gnd1','scope'+ch+'.gnd','#343c46');}
  function out(s,source,led){link(s,source,'led'+led);}
  function decoded(s,c,index,pins){pins.forEach((p,i)=>link(s,p===0?'gnd1':pin(c,p),'dec'+index+'.'+'ABCD'[i]));}
  function unusedD(s,c){inputs(s,c,[10],'vcc1');inputs(s,c,[13,12,11]);}
  function unusedJK(s,c){inputs(s,c,[10],'vcc1');inputs(s,c,[14,11,12,13]);}
  function half(){
    const s=blank();gates(s,'ic4','74LS86',[0]);gates(s,'ic5','74LS00',[0,1]);
    ['ic4','ic5'].forEach(c=>{link(s,'sw1',pin(c,1));link(s,'sw2',pin(c,2));});
    link(s,'ic5.3','ic5.4');link(s,'ic5.3','ic5.5');out(s,'ic4.3',1);out(s,'ic5.6',2);
    probe(s,1,'sw1');probe(s,2,'ic4.3');return s;
  }
  function full(){
    const s=blank();gates(s,'ic4','74LS86',[0,1]);gates(s,'ic5','74LS00',[0,1,2]);
    ['ic4','ic5'].forEach(c=>{link(s,'sw1',pin(c,1));link(s,'sw2',pin(c,2));});
    link(s,'ic4.3','ic4.4');link(s,'sw3','ic4.5');link(s,'ic4.3','ic5.4');link(s,'sw3','ic5.5');
    link(s,'ic5.3','ic5.9');link(s,'ic5.6','ic5.10');out(s,'ic4.6',1);out(s,'ic5.8',2);
    probe(s,1,'sw3');probe(s,2,'ic4.6');return s;
  }
  function judge(){
    const s=blank();gates(s,'ic4','74LS32',[0]);gates(s,'ic5','74LS08',[0]);
    link(s,'sw2','ic4.1');link(s,'sw3','ic4.2');link(s,'sw1','ic5.1');link(s,'ic4.3','ic5.2');
    out(s,'ic5.3',1);probe(s,1,'sw1');probe(s,2,'ic5.3');s.switches[0]=1;return s;
  }
  function rounding(){
    const s=blank();gates(s,'ic4','74LS32',[0,1]);gates(s,'ic5','74LS08',[0]);
    link(s,'sw3','ic4.1');link(s,'sw4','ic4.2');link(s,'sw2','ic5.1');link(s,'ic4.3','ic5.2');
    link(s,'sw1','ic4.4');link(s,'ic5.3','ic4.5');out(s,'ic4.6',1);
    ['sw4','sw3','sw2','sw1'].forEach((e,i)=>link(s,e,'dec1.'+'ABCD'[i]));
    probe(s,1,'sw4');probe(s,2,'ic4.6');return s;
  }
  function majority(){
    const s=blank();chip(s,'ic7','74LS153');gates(s,'ic4','74LS08',[0]);gates(s,'ic5','74LS32',[0]);
    link(s,'sw1','ic7.14');link(s,'sw2','ic7.2');inputs(s,'ic7',[1,6,10,11,12,13]);inputs(s,'ic7',[15],'vcc1');
    ['ic4','ic5'].forEach(c=>{link(s,'sw3',pin(c,1));link(s,'sw4',pin(c,2));});
    link(s,'ic4.3','ic7.5');link(s,'ic4.3','ic7.4');link(s,'ic5.3','ic7.3');
    out(s,'ic7.7',1);probe(s,1,'sw1');probe(s,2,'ic7.7');return s;
  }
  function subtractor(){
    const s=blank();chip(s,'ic7','74LS153');gates(s,'ic4','74LS04',[0]);
    link(s,'sw1','ic7.14');link(s,'sw2','ic7.2');link(s,'sw3','ic4.1');inputs(s,'ic7',[1,15,11]);inputs(s,'ic7',[12],'vcc1');
    [6,3,10,13].forEach(p=>link(s,'sw3',pin('ic7',p)));[5,4].forEach(p=>link(s,'ic4.2',pin('ic7',p)));
    out(s,'ic7.7',1);out(s,'ic7.9',2);probe(s,1,'ic7.7');probe(s,2,'ic7.9');return s;
  }
  function dFlip(toggle){
    const s=blank();chip(s,'ic4','74LS74');unusedD(s,'ic4');link(s,'sw1','ic4.1');inputs(s,'ic4',[4],'vcc1');link(s,'pulse','ic4.3');
    link(s,toggle?'ic4.6':'sw2','ic4.2');out(s,'ic4.5',1);out(s,'ic4.6',2);probe(s,1,'pulse');probe(s,2,'ic4.5');s.switches[1]=1;return s;
  }
  function jkFlip(){
    const s=blank();chip(s,'ic7','74LS112');unusedJK(s,'ic7');link(s,'sw1','ic7.15');inputs(s,'ic7',[4],'vcc1');
    link(s,'sw2','ic7.3');link(s,'sw3','ic7.2');link(s,'pulseN','ic7.1');out(s,'ic7.5',1);out(s,'ic7.6',2);
    probe(s,1,'pulseN');probe(s,2,'ic7.5');s.switches[1]=1;s.switches[2]=1;return s;
  }
  function jkMod4(){
    const s=blank();chip(s,'ic7','74LS112');inputs(s,'ic7',[4,10,2,3],'vcc1');[15,14].forEach(p=>link(s,'sw1',pin('ic7',p)));
    [1,13].forEach(p=>link(s,'pulseN',pin('ic7',p)));[11,12].forEach(p=>link(s,'ic7.5',pin('ic7',p)));
    out(s,'ic7.5',1);out(s,'ic7.9',2);decoded(s,'ic7',1,[5,9,0,0]);probe(s,1,'pulseN');probe(s,2,'ic7.5');probe(s,3,'ic7.9');return s;
  }
  function shift194(){
    const s=blank();chip(s,'ic7','74LS194');link(s,'sw1','ic7.1');link(s,'sw2','ic7.9');link(s,'sw3','ic7.10');
    [3,4,5,6].forEach((p,i)=>link(s,'sw'+(i+4),pin('ic7',p)));link(s,'sw8','ic7.2');link(s,'sw9','ic7.7');link(s,'pulse','ic7.11');
    [15,14,13,12].forEach((p,i)=>out(s,pin('ic7',p),i+1));decoded(s,'ic7',1,[12,13,14,15]);
    probe(s,1,'pulse');probe(s,2,'ic7.15');s.switches[1]=s.switches[2]=s.switches[3]=s.switches[6]=s.switches[7]=1;return s;
  }
  function counter192(){
    const s=blank();chip(s,'ic7','74LS192');link(s,'sw1','ic7.14');link(s,'sw2','ic7.11');link(s,'pulse','ic7.5');inputs(s,'ic7',[4],'vcc1');
    [15,1,10,9].forEach((p,i)=>link(s,'sw'+(i+3),pin('ic7',p)));[3,2,6,7].forEach((p,i)=>out(s,pin('ic7',p),i+1));
    decoded(s,'ic7',1,[3,2,6,7]);probe(s,1,'pulse');probe(s,2,'ic7.3');probe(s,3,'ic7.12');
    s.switches[0]=s.switches[1]=s.switches[2]=s.switches[4]=1;return s;
  }
  function mod6(){
    const s=blank();chip(s,'ic7','74LS192');gates(s,'ic4','74LS08',[0]);gates(s,'ic5','74LS32',[0]);
    inputs(s,'ic7',[15,1,10,9]);inputs(s,'ic7',[4,11],'vcc1');link(s,'clock','ic7.5');
    link(s,'ic7.2','ic4.1');link(s,'ic7.6','ic4.2');link(s,'ic4.3','ic5.1');link(s,'sw1','ic5.2');link(s,'ic5.3','ic7.14');
    [3,2,6,7].forEach((p,i)=>out(s,pin('ic7',p),i+1));decoded(s,'ic7',1,[3,2,6,7]);probe(s,1,'clock');probe(s,2,'ic7.6');
    s.switches[0]=1;s.freq=1000;return s;
  }
  function mod14(){
    const s=blank();['ic7','ic8'].forEach(c=>{chip(s,c,'74LS192');inputs(s,c,[15,1,10,9]);inputs(s,c,[4,11],'vcc1');});
    gates(s,'ic4','74LS08',[0]);gates(s,'ic5','74LS32',[0]);
    link(s,'pulse','ic7.5');link(s,'ic7.12','ic8.5');link(s,'ic8.3','ic4.1');link(s,'ic7.6','ic4.2');
    link(s,'ic4.3','ic5.1');link(s,'sw1','ic5.2');link(s,'ic5.3','ic7.14');link(s,'ic5.3','ic8.14');
    decoded(s,'ic7',1,[3,2,6,7]);decoded(s,'ic8',2,[3,2,6,7]);
    [3,2,6,7].forEach((p,i)=>{out(s,pin('ic7',p),i+1);out(s,pin('ic8',p),i+5);});
    probe(s,1,'pulse');probe(s,2,'ic7.12');probe(s,3,'ic8.3');s.switches[0]=1;return s;
  }
  function timer555(){
    const s=blank();chip(s,'ic1','NE555');inputs(s,'ic1',[4],'vcc1');link(s,'ic1.2','ic1.6');
    // The physical RC network is represented by these declared model parameters.
    // Pin 5 is left as the internal divider reference; no false 0/1 source applied.
    s.components.ic1={mode:'astable',RA:10000,RB:10000,C:1e-7};
    out(s,'ic1.3',1);probe(s,1,'ic1.3');probe(s,2,'ic1.6');return s;
  }
  function instruments(){
    const s=blank();probe(s,1,'fixed1k');probe(s,2,'clock');probe(s,3,'pulse');probe(s,4,'pulseN');
    out(s,'sw1',1);out(s,'pulse',2);out(s,'pulseN',3);out(s,'clock',4);return s;
  }
  root.LAB_PRESETS=[
    {id:'instruments',title:'仪器与脉冲',subtitle:'CH1 固定1kHz；CH2 可调连续脉冲；CH3/4 单次互补输出。',course:1,build:instruments},
    {id:'half-adder',title:'半加器',subtitle:'K1=A、K2=B；L1=和 S，L2=进位 C。74LS86+74LS00。',course:3,build:half},
    {id:'full-adder',title:'全加器',subtitle:'K1=A、K2=B、K3=Cin；L1=S，L2=Cout。',course:3,build:full},
    {id:'judge',title:'裁判判决',subtitle:'K1=主裁 A，K2/K3=副裁 B/C；L1=A(B+C)。',course:3,build:judge},
    {id:'rounding',title:'BCD 四舍五入',subtitle:'K1～K4=8/4/2/1；0～4灯灭、5～9灯亮；10～15为无关项。',course:3,build:rounding},
    {id:'majority153',title:'74LS153 多数表决',subtitle:'K1～K4=A/B/C/D；至少3人赞成 L1=1。',course:5,build:majority},
    {id:'subtractor153',title:'74LS153 全减器',subtitle:'K1=A、K2=B、K3=Bin；L1=差，L2=借位。',course:5,build:subtractor},
    {id:'d74',title:'74LS74 D 触发器',subtitle:'初始清零；K1拨1释放，K2=D；按单次按钮在上升沿采样，L1=Q。',course:6,build:()=>dFlip(false)},
    {id:'tprime74',title:'D 构成 T′',subtitle:'初始清零；K1拨1释放，每按一次单次按钮 Q 翻转；/Q 反馈至 D。',course:6,build:()=>dFlip(true)},
    {id:'jk112',title:'74LS112 JK 触发器',subtitle:'K1拨1释放清零；K2=J、K3=K；负脉冲下降沿动作，L1=Q。',course:6,build:jkFlip},
    {id:'jk-mod4',title:'JK 同步模4',subtitle:'K1拨1释放清零；逐按单次负脉冲，Q1Q0=00→01→10→11。',course:6,build:jkMod4},
    {id:'shift194',title:'74LS194 并装与移位',subtitle:'K1=1释放；K3K2=11装入、01右移、10左移、00保持；K4～7=ABCD，K8=SR、K9=SL。',course:7,build:shift194},
    {id:'counter192',title:'74LS192 十进制',subtitle:'K1拨0释放清零；单次按钮加1；K2拉低置数，K3=A最低位、K4=B、K5=C、K6=D最高位。',course:8,build:counter192},
    {id:'mod6',title:'74LS192 模6与测量',subtitle:'K1拨0释放清零；1kHz 时钟，CH2测 QC：理论周期6ms、占空比1/3。',course:8,build:mod6},
    {id:'mod14',title:'74LS192 级联模14',subtitle:'K1拨0释放；每按一次加1，数码管2为十位、1为个位，00～13循环。',course:8,build:mod14},
    {id:'555-astable',title:'555 多谐振荡参数示例',subtitle:'RC解析教学近似：R1=R2=10kΩ、C=0.1μF；CH1输出，CH2电容电压。非通用模拟网络。',course:9,build:timer555}
  ];
})(typeof window!=='undefined'?window:globalThis);
