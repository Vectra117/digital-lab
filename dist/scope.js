/* RIGOL DS1104Z Plus teaching simulator. Original implementation; not RIGOL firmware. */
(function (global) {
  'use strict';
  const COLORS = ['#ffdc3a', '#42ccff', '#fa73cb', '#6395ff'];
  const TIMES = [5e-9,1e-8,2e-8,5e-8,1e-7,2e-7,5e-7,1e-6,2e-6,5e-6,1e-5,2e-5,5e-5,1e-4,2e-4,5e-4,1e-3,2e-3,5e-3,.01,.02,.05,.1,.2,.5,1,2,5,10,20,50];
  const VOLTS = [.001,.002,.005,.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100];
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const clone = x => JSON.parse(JSON.stringify(x));
  function format(v, unit) {
    if (!Number.isFinite(v)) return '—';
    if (v === 0) return '0 ' + unit;
    const a = Math.abs(v), e = a < 1e-6 ? -9 : a < 1e-3 ? -6 : a < 1 ? -3 : a >= 1e6 ? 6 : a >= 1e3 ? 3 : 0;
    return Number((v/Math.pow(10,e)).toPrecision(4)) + ' ' + ({'-9':'n','-6':'μ','-3':'m','0':'','3':'k','6':'M'}[e]) + unit;
  }
  function advance(values, v, d) {
    let i = 0;
    for(let j=1;j<values.length;j++) if(Math.abs(Math.log(values[j]/v))<Math.abs(Math.log(values[i]/v))) i=j;
    return values[clamp(i+d,0,values.length-1)];
  }
  class LabScope {
    constructor(container, options) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      this.options = options || {};
      this.state = {power:true,running:true,single:false,selected:0,timebase:.001,horizontal:0,trigger:{source:0,level:2.5,edge:'Rise',mode:'Auto'},menu:'channel',menuPage:0,intensity:60,grid:true,dots:false,measurement:true,measureSource:0,measureItem:'Frequency',cursor:{enabled:false,type:'Time',a:.3,b:.65,selected:'a'},math:false,mathOperator:'A-B',reference:false,channels:COLORS.map((_,i)=>({enabled:i<2,scale:2,offset:i===0?1:i===1?-1:0,coupling:'DC',probe:10,physicalProbe:10,invert:false,bandwidth:false,fine:false}))};
      this.frame = null; this.referenceFrame = null; this.sequence = 0; this.lastUpdate = 0; this.focusParameter = null; this.message = '探头地夹接实验箱 GND，探针接被测插孔。'; this.messageUntil = 0; this.triggered = false;
      this.render();
    }
    getState() {return clone(this.state);}
    setState(next) {
      if(!next || typeof next !== 'object') return;
      const previous=this.state, suppliedChannels=Array.isArray(next.channels)?next.channels:[];
      this.state={...previous,...clone(next),trigger:{...previous.trigger,...(next.trigger&&typeof next.trigger==='object'?next.trigger:{})},cursor:{...previous.cursor,...(next.cursor&&typeof next.cursor==='object'?next.cursor:{})},channels:previous.channels.map((c,i)=>({...c,...(suppliedChannels[i]&&typeof suppliedChannels[i]==='object'?suppliedChannels[i]:{})}))};
      this.state.selected=clamp(Math.trunc(Number(this.state.selected)||0),0,3); this.state.measureSource=clamp(Math.trunc(Number(this.state.measureSource)||0),0,3);
      this.state.timebase=clamp(Number(this.state.timebase)||.001,5e-9,50);
      this.state.horizontal=clamp(Number(this.state.horizontal)||0,-6*this.state.timebase,6*this.state.timebase);
      this.state.intensity=clamp(Number(this.state.intensity)||60,5,100);
      this.state.trigger.source=clamp(Math.trunc(Number(this.state.trigger.source)||0),0,3);
      this.state.trigger.level=clamp(Number(this.state.trigger.level)||0,-100,100);
      if(!['Rise','Fall'].includes(this.state.trigger.edge))this.state.trigger.edge='Rise';
      if(!['Auto','Normal','Single'].includes(this.state.trigger.mode))this.state.trigger.mode='Auto';
      if(!['Time','Voltage'].includes(this.state.cursor.type))this.state.cursor.type='Time';
      this.state.cursor.a=clamp(Number(this.state.cursor.a)||0,0,1);this.state.cursor.b=clamp(Number(this.state.cursor.b)||0,0,1);
      if(!['a','b'].includes(this.state.cursor.selected))this.state.cursor.selected='a';
      this.state.channels.forEach(c=>{c.scale=clamp(Number(c.scale)||2,.001,100);c.offset=clamp(Number(c.offset)||0,-1000,1000);c.probe=c.probe===1?1:10;c.physicalProbe=c.physicalProbe===1?1:10;if(!['DC','AC','GND'].includes(c.coupling))c.coupling='DC';});
      this.frame=null; this.update(true); this.sync();
    }
    notice(message) {
      this.message=message;this.messageUntil=Date.now()+6500;
      if(this.options.onNotice)this.options.onNotice(message);
      const status=this.container.querySelector('.scope-live');if(status)status.textContent=message;
      this.draw();
    }
    render() {
      const key=(id,label,x,y,w=5.3,h=5.8,extra='')=>`<button type="button" class="scope-key ${extra}" data-key="${id}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%" aria-label="${label.replace(/<[^>]*>/g,' ')}">${label}</button>`;
      const knob=(id,label,x,y,size=7)=>`<div class="scope-knob-unit" style="left:${x}%;top:${y}%;width:${size}%"><button type="button" class="scope-knob" data-knob="${id}" aria-label="${label}：滚轮或拖动调节，点击按下" title="${label}：滚轮 / 上下拖动；点击按下；方向键微调"><i></i></button><span>${label}</span></div>`;
      let html=`<div class="scope-overflow"><div class="scope-machine"><div class="scope-brand"><strong>RIGOL</strong> <b>DS1104<span>Z</span><sup>Plus</sup></b><small>OSCILLOSCOPE &nbsp; UltraVision</small></div><div class="scope-spec">4 Channel<br>100 MHz &nbsp;1 GSa/s</div><div class="scope-lcd"><canvas width="960" height="576" aria-label="四通道示波器波形显示"></canvas></div>`;
      html+=key('leftMenu','MENU',1.1,13,5.2,6,'scope-soft');
      for(let i=0;i<6;i++){html+=key('left'+i,'',1.1,23+i*8.4,5.2,6,'scope-soft');html+=key('soft'+i,'',62.8,23+i*8.4,4.8,6,'scope-soft');}
      html+=key('pageUp','△',62.8,13,4.8,6,'scope-soft')+key('pageDown','▽',62.8,74,4.8,6,'scope-soft');
      html+=key('measureUp','△',1.1,75,5.2,5,'scope-soft')+key('measureDown','▽',1.1,81,5.2,5,'scope-soft');
      html+=key('clear','CLEAR',72.2,7,6.4,6.8)+key('auto','AUTO',79.4,7,6.4,6.8)+key('run','RUN<br>STOP',86.6,7,6.4,6.8)+key('single','SINGLE',93.8,7,5.3,6.8);
      html+=knob('multi','Intensity',69.6,21,6.4);
      html+=`<div class="scope-outline scope-function-outline"></div>`;
      ['Measure','Acquire','Storage','Cursor','Display','Utility'].forEach((label,i)=>html+=key(label.toLowerCase(),label,78.1+(i%3)*5.9,20.4+Math.floor(i/3)*9,5.4,6.4));
      html+=key('help','Help',95.9,20.3,4.2,6.5,'scope-green')+key('print','▤',95.9,29.2,4.2,6.5,'scope-green');
      html+=`<div class="scope-outline scope-vertical-outline"><span>VERTICAL</span></div><div class="scope-outline scope-horizontal-outline"><span>HORIZONTAL</span></div><div class="scope-outline scope-trigger-outline"><span>TRIGGER</span></div>`;
      COLORS.forEach((c,i)=>html+=key('ch'+i,'CH'+(i+1),70.1,43+i*8.3,5.3,6.6,'scope-ch scope-ch'+(i+1)));
      html+=key('la','LA',70.1,76.3,5.3,6.6);
      html+=knob('vpos','POSITION',77.3,44,6.3)+knob('vscale','SCALE',77,69.7,7.2);
      html+=key('math','MATH',76.4,59.2,5,5.8)+key('ref','REF',82,59.2,4.5,5.8);
      html+=knob('hpos','POSITION',86.9,44,6.7)+key('horizontal','MENU',87.7,61.2,5.2,5.8)+knob('hscale','SCALE',86.6,72,7.4);
      html+=`<div class="scope-mode-label">Auto &nbsp;Normal &nbsp;Single</div>`;
      html+=key('mode','MODE',95,46,4.8,5.8)+knob('level','LEVEL',94.3,57,6.7)+key('trigger','MENU',95,73,4.8,5.8)+key('force','FORCE',95,81,4.8,5.8);
      html+=key('power','⏻',7.5,88,6.4,7.3)+`<div class="scope-usb">▯<small>USB</small></div><div class="scope-logic"><i></i><small>LOGIC D0–D15 · RPL1116</small></div><div class="scope-input-note">All Inputs 1 MΩ // 13 pF &nbsp; CAT I</div>`;
      COLORS.forEach((color,i)=>html+=`<div class="scope-probe-port" style="left:${55.5+i*10.5}%;--channel-color:${color}"><span>CH${i+1}</span><button type="button" class="scope-bnc" data-key="tip${i}" aria-label="连接CH${i+1}探针" title="选择 CH${i+1} 探针，再点击实验箱插孔"><i></i></button></div>`);
      html+=`</div></div><div class="scope-probe-tray">${COLORS.map((color,i)=>`<div class="scope-probe" style="--channel-color:${color}"><b>CH${i+1}</b><button type="button" data-key="tip${i}">探针</button><button type="button" data-key="gnd${i}">地夹</button><button type="button" data-key="physical${i}" class="scope-attenuation" title="探头实体开关，需与通道菜单倍率一致">探头 10×</button><span class="scope-probe-status" data-status="${i}">未接信号</span></div>`).join('')}</div><div class="scope-live" role="status">${this.message}</div><div class="scope-footnote">旋钮：滚轮或上下拖动调节，点击执行按下功能。面板依据 DS1104Z Plus 照片与 DS1000Z 官方手册复现；当前仿真为理想逻辑 / RC 教学模型，采样率、模拟带宽与硬件固件并未等效。</div>`;
      this.container.classList.add('lab-scope');this.container.innerHTML=html;
      this.canvas=this.container.querySelector('canvas');this.ctx=this.canvas.getContext('2d');
      this.container.querySelectorAll('[data-key]').forEach(el=>el.addEventListener('click',()=>this.key(el.dataset.key)));
      this.container.querySelectorAll('[data-knob]').forEach(el=>this.bindKnob(el));
      this.canvas.addEventListener('pointerdown',event=>{
        if(!this.state.cursor.enabled)return;
        const rect=this.canvas.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width*960,y=(event.clientY-rect.top)/rect.height*576;
        const v=this.state.cursor.type==='Time'?clamp((x-52)/732,0,1):clamp((y-45)/440,0,1);
        const cur=this.state.cursor;cur.selected=Math.abs(v-cur.a)<Math.abs(v-cur.b)?'a':'b';cur[cur.selected]=v;this.focusParameter='cursor';this.draw();
        const move=e=>{const px=(e.clientX-rect.left)/rect.width*960,py=(e.clientY-rect.top)/rect.height*576;cur[cur.selected]=this.state.cursor.type==='Time'?clamp((px-52)/732,0,1):clamp((py-45)/440,0,1);this.draw();};
        this.canvas.setPointerCapture(event.pointerId);this.canvas.addEventListener('pointermove',move);this.canvas.addEventListener('pointerup',()=>this.canvas.removeEventListener('pointermove',move),{once:true});
      });
      this.update(true);this.sync();
    }
    bindKnob(el) {
      let down=null,moved=false;
      el.addEventListener('wheel',e=>{e.preventDefault();this.rotate(el.dataset.knob,e.deltaY<0?1:-1);},{passive:false});
      el.addEventListener('pointerdown',e=>{down=e.clientY;moved=false;el.setPointerCapture(e.pointerId);});
      el.addEventListener('pointermove',e=>{if(down===null)return;const steps=Math.trunc((down-e.clientY)/7);if(steps){moved=true;down=e.clientY;this.rotate(el.dataset.knob,steps);}});
      el.addEventListener('pointerup',()=>{down=null;});
      el.addEventListener('click',()=>{if(!moved)this.pressKnob(el.dataset.knob);});
      el.addEventListener('keydown',e=>{if(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].includes(e.key)){e.preventDefault();this.rotate(el.dataset.knob,['ArrowUp','ArrowRight'].includes(e.key)?1:-1);}});
    }
    rotate(id,delta) {
      const s=this.state,c=s.channels[s.selected];
      if(id==='vscale') c.scale=c.fine?clamp(c.scale*Math.pow(1.05,-delta),.001,100):advance(VOLTS,c.scale,-delta);
      if(id==='vpos') c.offset=clamp(c.offset+delta*c.scale/5,-1000,1000);
      if(id==='hscale')s.timebase=advance(TIMES,s.timebase,-delta);
      if(id==='hpos')s.horizontal=clamp(s.horizontal+delta*s.timebase/5,-6*s.timebase,6*s.timebase);
      if(id==='level')s.trigger.level=clamp(s.trigger.level+delta*c.scale/5,-100,100);
      if(id==='multi'){
        if(this.focusParameter==='cursor'){const cur=s.cursor;cur[cur.selected]=clamp(cur[cur.selected]+delta*.005,0,1);}
        else s.intensity=clamp(s.intensity+delta*3,5,100);
      }
      this.update(true);this.sync();
    }
    pressKnob(id) {
      const s=this.state,c=s.channels[s.selected];
      if(id==='vpos')c.offset=0;if(id==='hpos')s.horizontal=0;if(id==='level')s.trigger.level=0;
      if(id==='vscale'){c.fine=!c.fine;this.notice(c.fine?'垂直刻度：微调 Fine':'垂直刻度：粗调 Coarse（1–2–5）');}
      if(id==='hscale')this.notice('水平延迟扫描未建模；可用时基旋钮缩放波形。');
      if(id==='multi'){if(this.focusParameter==='cursor')s.cursor.selected=s.cursor.selected==='a'?'b':'a';else s.intensity=60;}
      this.update(true);this.sync();
    }
    key(id) {
      const s=this.state;
      if(id==='power'){s.power=!s.power;this.draw();this.sync();return;}
      if(!s.power){this.notice('请先按示波器左下角电源键。');return;}
      if(id.startsWith('tip')||id.startsWith('gnd')){const ch=Number(id.slice(3))+1;this.options.onProbeSelect?.(ch,id.startsWith('tip')?'tip':'gnd');return;}
      if(id.startsWith('physical')){const ch=Number(id.slice(8));s.channels[ch].physicalProbe=s.channels[ch].physicalProbe===10?1:10;this.notice(`CH${ch+1} 探头实体开关已设为 ${s.channels[ch].physicalProbe}×；通道菜单 Probe 仍为 ${s.channels[ch].probe}×。`);}
      else if(id.startsWith('ch')){const ch=Number(id.slice(2));if(s.selected===ch&&s.menu==='channel'&&s.channels[ch].enabled)s.channels[ch].enabled=false;else{s.channels[ch].enabled=true;s.selected=ch;s.menu='channel';s.menuPage=0;}this.focusParameter=null;}
      else if(id==='run'){s.running=!s.running;s.single=false;this.notice(s.running?'RUN：继续采样。':'STOP：已冻结当前采样。');}
      else if(id==='single'){s.trigger.mode='Single';s.single=true;s.running=true;this.frame=null;this.notice('SINGLE：等待符合条件的边沿，触发后停止。');}
      else if(id==='mode'){s.trigger.mode=['Auto','Normal','Single'][(['Auto','Normal','Single'].indexOf(s.trigger.mode)+1)%3];s.single=s.trigger.mode==='Single';if(s.single)s.running=true;}
      else if(id==='force'){this.capture(true);if(s.single){s.running=false;s.single=false;}this.notice('FORCE：已强制捕获当前波形。');}
      else if(id==='clear'){this.frame=null;this.triggered=false;this.notice(s.running?'CLEAR：已清除，RUN 时将重新采样。':'CLEAR：已清除冻结波形。');}
      else if(id==='auto'){this.auto();return;}
      else if(id==='leftMenu'){s.measurement=!s.measurement;}
      else if(id.startsWith('left')){const i=Number(id.slice(4));s.measureItem=['Frequency','Period','Vpp','Duty','HighWidth','LowWidth'][i];s.measurement=true;this.notice(`已选择 ${s.measureItem}，测量源 CH${s.measureSource+1}。`);}
      else if(id.startsWith('soft'))this.soft(Number(id.slice(4)));
      else if(id==='pageUp'||id==='pageDown'){s.menuPage=s.menuPage?0:1;}
      else if(id==='measureUp'||id==='measureDown'){s.measureSource=(s.measureSource+1)%4;}
      else if(id==='help'){s.menu=s.menu==='help'?'channel':'help';this.notice('Help：接好探头与地夹，开启通道，AUTO 后用刻度旋钮调节。');}
      else if(id==='print')this.exportImage();
      else if(['measure','acquire','storage','cursor','display','utility','horizontal','trigger','math','ref','la'].includes(id)){s.menu=id;s.menuPage=0;this.focusParameter=id==='cursor'?'cursor':null;}
      this.update(true);this.sync();
    }
    menuItems() {
      const s=this.state,c=s.channels[s.selected],item=(label,value,act)=>({label,value,act});
      if(s.menu==='channel')return s.menuPage===0?[item('Coupling / 耦合',c.coupling,'coupling'),item('BW Limit',c.bandwidth?'20 MHz':'OFF','bandwidth'),item('Probe / 倍率',c.probe+'×','probe'),item('Invert / 反相',c.invert?'ON':'OFF','invert'),item('Volts/Div',c.fine?'Fine':'Coarse','fine'),item('下一页','1 / 2','page')]:[item('当前通道','CH'+(s.selected+1),'none'),item('垂直位置',format(c.offset,'V'),'none'),item('实体探头',c.physicalProbe+'×','physical'),item('输入阻抗','1 MΩ','none'),item('延迟校正','未建模','unsupported'),item('上一页','2 / 2','page')];
      if(s.menu==='trigger')return[item('Type / 类型','Edge','edgeType'),item('Source / 来源','CH'+(s.trigger.source+1),'triggerSource'),item('Slope / 斜率',s.trigger.edge==='Rise'?'上升沿':'下降沿','edge'),item('Sweep / 扫描',s.trigger.mode,'mode'),item('Level / 电平',format(s.trigger.level,'V'),'level'),item('Holdoff','未建模','unsupported')];
      if(s.menu==='measure')return[item('Source / 来源','CH'+(s.measureSource+1),'measureSource'),item('All Measure',s.measurement?'ON':'OFF','measureEnable'),item('Counter',s.measurement?'ON':'OFF','measureEnable'),item('Statistic','未建模','unsupported'),item('测量项目',s.measureItem,'measureItem'),item('说明','屏幕采样估算','measureHelp')];
      if(s.menu==='cursor')return[item('Mode / 模式',s.cursor.enabled?'Manual':'OFF','cursorEnable'),item('Type / 类型',s.cursor.type==='Time'?'X / 时间':'Y / 电压','cursorType'),item('Source / 来源','CH'+(s.selected+1),'cursorSource'),item('Cursor A',s.cursor.selected==='a'?'选中':'','cursorA'),item('Cursor B',s.cursor.selected==='b'?'选中':'','cursorB'),item('调节方式','多功能旋钮 / 拖动','none')];
      if(s.menu==='display')return[item('Type / 类型',s.dots?'Dots':'Vectors','dots'),item('Persist / 余辉','未建模','unsupported'),item('Intensity',s.intensity+'%','intensity'),item('Grid / 网格',s.grid?'Full':'None','grid'),item('Grid Bright','固定 25%','unsupported'),item('Clear','清除波形','clear')];
      if(s.menu==='acquire')return[item('Acquisition','Normal','normal'),item('Sample Points','960 / 预采样','sampleHelp'),item('Mem Depth','教学缓冲区','sampleHelp'),item('Anti-aliasing','未建模','unsupported'),item('Average / HiRes','未建模','unsupported'),item('说明','与真实硬件有差异','sampleHelp')];
      if(s.menu==='storage')return[item('Storage','PNG 图片','image'),item('Waveform','CSV 采样点','csv'),item('Setups','JSON 设置','setup'),item('Recall','平台存档中恢复','recall'),item('Disk','浏览器下载','none'),item('说明','没有虚拟U盘','none')];
      if(s.menu==='horizontal')return[item('Time Base','Main','none'),item('Scale',format(s.timebase,'s/div'),'none'),item('Offset',format(s.horizontal,'s'),'none'),item('Delayed Sweep','未建模','unsupported'),item('XY / Roll','未建模','unsupported'),item('Reset Offset','归零','hzero')];
      if(s.menu==='math')return[item('Operation',s.math?'ON':'OFF','mathEnable'),item('Operator',s.mathOperator,'mathOperator'),item('Source A','CH1','none'),item('Source B','CH2','none'),item('Scale','随 CH1','none'),item('FFT / 其他','未建模','unsupported')];
      if(s.menu==='ref')return[item('Reference',s.reference?'ON':'OFF','refEnable'),item('Save','当前通道','refSave'),item('Source','CH'+(s.selected+1),'cursorSource'),item('Color','白色虚线','none'),item('Clear','移除参考','refClear'),item('说明','保存当前显示采样','none')];
      if(s.menu==='la')return[item('Logic Analyzer','RPL1116 选件','none'),item('D0–D15','当前未建模','unsupported'),item('数字波形','使用四路模拟探头','none'),item('阈值','理想 TTL','none'),item('连接','底部模拟 CH1–4','none'),item('手册','见平台资料','none')];
      if(s.menu==='utility')return[item('Language','中文 / 英文键帽','none'),item('Sound','OFF','unsupported'),item('System Info','教学模拟器','none'),item('Self-Cal','未建模','unsupported'),item('Default Setup','恢复示波器','defaults'),item('型号','DS1104Z Plus','none')];
      if(s.menu==='help')return[item('探头连接','地夹 GND / 探针信号','none'),item('倍率匹配','实体开关 = Probe','none'),item('稳定波形','设置触发源和电平','none'),item('幅度 / 周期','SCALE 调节','none'),item('冻结 / 单次','RUN/STOP / SINGLE','none'),item('测量','Measure / Cursor','none')];
      if(s.menu==='auto')return[item('Single Period','显示 1 周期','onePeriod'),item('Multi Period','显示 3 周期','multiPeriod'),item('Undo','撤销自动设置','undoAuto'),item('Back','返回通道菜单','back'),item('Source','CH'+(s.selected+1),'none'),item('注意','低频时请手动调节','none')];
      return [];
    }
    soft(index) {
      const s=this.state,c=s.channels[s.selected],act=this.menuItems()[index]?.act;
      if(act==='coupling')c.coupling=['DC','AC','GND'][(['DC','AC','GND'].indexOf(c.coupling)+1)%3];
      else if(act==='bandwidth'){c.bandwidth=!c.bandwidth;this.notice('20 MHz 单极点低通近似；不是 DS1104Z Plus 的完整模拟前端。');}
      else if(act==='probe')c.probe=c.probe===10?1:10;
      else if(act==='physical'){c.physicalProbe=c.physicalProbe===10?1:10;}
      else if(act==='invert')c.invert=!c.invert;
      else if(act==='fine')c.fine=!c.fine;
      else if(act==='page')s.menuPage=s.menuPage?0:1;
      else if(act==='triggerSource')s.trigger.source=(s.trigger.source+1)%4;
      else if(act==='edge')s.trigger.edge=s.trigger.edge==='Rise'?'Fall':'Rise';
      else if(act==='mode')this.key('mode');
      else if(act==='level'){s.trigger.level=2.5;this.notice('触发电平设为 2.5 V；继续旋转 LEVEL 可微调，按下归零。');}
      else if(act==='measureSource')s.measureSource=(s.measureSource+1)%4;
      else if(act==='measureEnable')s.measurement=!s.measurement;
      else if(act==='measureItem'){const names=['Frequency','Period','Vpp','Duty','HighWidth','LowWidth'];s.measureItem=names[(names.indexOf(s.measureItem)+1)%names.length];}
      else if(act==='measureHelp')this.notice('频率、周期、占空比来自屏幕采样的50%阈值交越；请让屏幕包含至少两个完整周期。');
      else if(act==='cursorEnable'){s.cursor.enabled=!s.cursor.enabled;this.focusParameter='cursor';}
      else if(act==='cursorType')s.cursor.type=s.cursor.type==='Time'?'Voltage':'Time';
      else if(act==='cursorSource')s.selected=(s.selected+1)%4;
      else if(act==='cursorA'||act==='cursorB'){s.cursor.selected=act==='cursorA'?'a':'b';this.focusParameter='cursor';}
      else if(act==='dots')s.dots=!s.dots;
      else if(act==='intensity'){this.focusParameter=null;this.notice('旋转左上方 Intensity 多功能旋钮调整波形亮度。');}
      else if(act==='grid')s.grid=!s.grid;
      else if(act==='clear')this.key('clear');
      else if(act==='image')this.exportImage();
      else if(act==='csv')this.exportCSV();
      else if(act==='setup')this.download(JSON.stringify(this.getState(),null,2),'scope-setup.json','application/json');
      else if(act==='recall')this.notice('示波器设置已包含在整个平台的保存 / 导入存档中。');
      else if(act==='hzero')s.horizontal=0;
      else if(act==='mathEnable')s.math=!s.math;
      else if(act==='mathOperator')s.mathOperator=['A-B','A+B','A×B'][(['A-B','A+B','A×B'].indexOf(s.mathOperator)+1)%3];
      else if(act==='refEnable')s.reference=!s.reference;
      else if(act==='refSave'){this.referenceFrame=this.frame?clone(this.frame):null;s.reference=true;this.referenceChannel=s.selected;this.notice(this.frame?'当前显示已保存为参考波形。':'尚无采样可保存。');}
      else if(act==='refClear'){this.referenceFrame=null;s.reference=false;}
      else if(act==='defaults'){const running=s.running;this.setState({selected:0,timebase:.001,horizontal:0,trigger:{source:0,level:2.5,edge:'Rise',mode:'Auto'},channels:s.channels.map((c,i)=>({...c,scale:2,offset:i===0?1:i===1?-1:0,coupling:'DC',probe:10,invert:false,enabled:i<2})),menu:'channel',running});}
      else if(act==='onePeriod'||act==='multiPeriod'){if(this.autoPeriod)s.timebase=this.autoPeriod*(act==='onePeriod'?1:3)/12;}
      else if(act==='undoAuto'){if(this.beforeAuto)this.setState(this.beforeAuto);}
      else if(act==='back')s.menu='channel';
      else if(act==='sampleHelp')this.notice('教学采样缓冲区为两屏共960点，实际有效采样率随时基变化；不模拟1 GSa/s ADC、存储深度或噪声。');
      else if(act==='edgeType')this.notice('当前实现 Edge 边沿触发；脉宽、视频、串行触发未建模。');
      else if(act==='unsupported')this.notice('此硬件功能当前未建模。已保留真实按键位置，实验核心操作可继续使用。');
    }
    readVoltage(ch,t) {
      const c=this.state.channels[ch];
      let raw=this.options.sample?.('scope'+(ch+1)+'.tip',t), ground=this.options.sample?.('scope'+(ch+1)+'.gnd',t);
      if(ground!==0)return null;
      if(raw==='X'||raw==='Z'||raw===null||raw===undefined||!Number.isFinite(Number(raw)))return null;
      // Default preserves the original 0/1 logic API. A voltage adapter must opt
      // in so a real analog value of exactly 1 V is not mistaken for logic HIGH.
      raw=Number(raw);if(!this.options.sampleVoltage&&raw===1)raw=5;
      if(c.coupling==='GND')return 0;
      return raw*c.probe/c.physicalProbe*(c.invert?-1:1);
    }
    capture(force) {
      const s=this.state, n=960, span=s.timebase*24,dt=span/(n-1), times=Array.from({length:n},(_,i)=>i*dt), values=[];
      for(let ch=0;ch<4;ch++){
        const c=s.channels[ch]; let vals=times.map(t=>this.readVoltage(ch,t));
        if(c.coupling==='AC'){const finite=vals.filter(v=>v!==null);const mean=finite.length?finite.reduce((a,b)=>a+b,0)/finite.length:0;vals=vals.map(v=>v===null?null:v-mean);}
        if(c.bandwidth){const alpha=1-Math.exp(-2*Math.PI*20e6*dt);let last=vals.find(v=>v!==null)||0;vals=vals.map(v=>{if(v===null)return null;last+=alpha*(v-last);return last;});}
        values.push(vals);
      }
      const trig=values[s.trigger.source],crossings=[];
      for(let i=1;i<n;i++)if(trig[i-1]!==null&&trig[i]!==null&&((s.trigger.edge==='Rise'&&trig[i-1]<s.trigger.level&&trig[i]>=s.trigger.level)||(s.trigger.edge==='Fall'&&trig[i-1]>s.trigger.level&&trig[i]<=s.trigger.level)))crossings.push(i);
      let triggerIndex=crossings.find(i=>i>=n/4&&i<=n*3/4);
      this.triggered=triggerIndex!==undefined;
      if(!force&&!this.triggered&&s.trigger.mode!=='Auto')return false;
      const mid=triggerIndex??n/2, count=480,start=clamp(Math.round(mid-count/2+s.horizontal/dt),0,n-count);
      this.frame={times:times.slice(start,start+count),values:values.map(v=>v.slice(start,start+count)),dt,timebase:s.timebase,triggered:this.triggered,selected:s.selected,sequence:++this.sequence};
      if(s.single){s.running=false;s.single=false;}
      return true;
    }
    update(force=false) {
      const now=typeof performance!=='undefined'?performance.now():Date.now();
      if(!force&&now-this.lastUpdate<120)return;
      this.lastUpdate=now;
      if(this.state.power&&this.state.running)this.capture(false);
      this.draw(); this.sync();
    }
    auto() {
      this.beforeAuto=this.getState();
      const s=this.state;let found=null;
      // Search time scales rather than inventing a default-frequency waveform.
      for(const scale of [...new Set([s.timebase,.00001,.0001,.001,.01,.1,1])]){
        s.timebase=scale;this.capture(true);
        for(let ch=0;ch<4;ch++){const m=this.measure(ch);if(m.vpp>.02&&m.period&&m.period>0){found={ch,m};break;}}
        if(found)break;
      }
      if(!found){this.setState(this.beforeAuto);this.notice('AUTO 未识别有效周期信号：检查地夹、探针与电源，直流 / 低频信号请手动调节。');return;}
      s.selected=found.ch;s.channels[found.ch].enabled=true;s.channels[found.ch].scale=advance(VOLTS,found.m.vpp/4,0);s.channels[found.ch].offset=-(found.m.max+found.m.min)/2;
      s.timebase=advance(TIMES,found.m.period/4,0);this.autoPeriod=found.m.period;s.trigger.source=found.ch;s.trigger.level=(found.m.min+found.m.max)/2;s.trigger.mode='Auto';s.running=true;s.single=false;s.horizontal=0;s.menu='auto';s.measurement=true;s.measureSource=found.ch;
      this.update(true);this.notice(`AUTO：CH${found.ch+1} 已调整垂直刻度、时基和触发；采样估算频率 ${format(1/found.m.period,'Hz')}。`);this.sync();
    }
    measure(ch) {
      const v=this.frame?.values[ch]||[],dt=this.frame?.dt||0,valid=v.filter(x=>x!==null);
      if(!valid.length)return {min:NaN,max:NaN,vpp:NaN,period:NaN,freq:NaN,duty:NaN,high:NaN,low:NaN};
      const min=Math.min(...valid),max=Math.max(...valid),mid=(min+max)/2,rises=[],falls=[];
      if(max-min>.001)for(let i=1;i<v.length;i++)if(v[i-1]!==null&&v[i]!==null){if(v[i-1]<mid&&v[i]>=mid)rises.push(i*dt);if(v[i-1]>mid&&v[i]<=mid)falls.push(i*dt);}
      const period=rises.length>=2?(rises.at(-1)-rises[0])/(rises.length-1):NaN,highs=[];
      rises.forEach((r,i)=>{const f=falls.find(f=>f>r&&(i===rises.length-1||f<rises[i+1]));if(f!==undefined)highs.push(f-r);});
      const high=highs.length?highs.reduce((a,b)=>a+b,0)/highs.length:NaN;
      return {min,max,vpp:max-min,period,freq:1/period,duty:high/period*100,high,low:period-high};
    }
    draw() {
      if(!this.ctx)return;const ctx=this.ctx,s=this.state,W=960,H=576;
      ctx.clearRect(0,0,W,H);ctx.fillStyle=s.power?'#10181c':'#131719';ctx.fillRect(0,0,W,H);
      if(!s.power){ctx.fillStyle='#3a4244';ctx.font='22px sans-serif';ctx.textAlign='center';ctx.fillText('RIGOL',W/2,H/2);return;}
      ctx.textAlign='left';ctx.font='15px Consolas, monospace';
      ctx.fillStyle=s.running?'#74f288':'#ff6968';ctx.fillText(s.running?(this.triggered?'T’D':s.trigger.mode==='Auto'?'AUTO':'WAIT'):'STOP',15,25);
      ctx.fillStyle='#e1e8eb';ctx.fillText('H '+format(s.timebase,'s')+'/div',118,25);ctx.fillText('T '+format(s.horizontal,'s'),365,25);ctx.fillStyle=COLORS[s.trigger.source];ctx.fillText('CH'+(s.trigger.source+1)+' '+(s.trigger.edge==='Rise'?'↗':'↘')+' '+format(s.trigger.level,'V'),580,25);
      const left=52,top=45,gw=732,gh=440;
      ctx.fillStyle='#0b1014';ctx.fillRect(left,top,gw,gh);
      if(s.grid){ctx.lineWidth=1;ctx.strokeStyle='#35424a';ctx.beginPath();for(let i=0;i<=12;i++){const x=left+i*gw/12;ctx.moveTo(x,top);ctx.lineTo(x,top+gh);}for(let i=0;i<=8;i++){const y=top+i*gh/8;ctx.moveTo(left,y);ctx.lineTo(left+gw,y);}ctx.stroke();ctx.strokeStyle='#79818a';ctx.setLineDash([2,5]);ctx.beginPath();ctx.moveTo(left+gw/2,top);ctx.lineTo(left+gw/2,top+gh);ctx.moveTo(left,top+gh/2);ctx.lineTo(left+gw,top+gh/2);ctx.stroke();ctx.setLineDash([]);}
      ctx.save();ctx.beginPath();ctx.rect(left,top,gw,gh);ctx.clip();
      const trace=(vals,ch,color,dash=[])=>{
        if(!vals||vals.length<2)return;const c=s.channels[ch];ctx.strokeStyle=color;ctx.fillStyle=color;ctx.globalAlpha=s.intensity/100*.65+.35;ctx.lineWidth=1.8;ctx.setLineDash(dash);ctx.beginPath();let begun=false;
        vals.forEach((v,i)=>{if(v===null){begun=false;return;}const x=left+i*gw/(vals.length-1),y=top+gh/2-(v+c.offset)/c.scale*gh/8;if(s.dots)ctx.fillRect(x-1,y-1,2,2);else{if(begun)ctx.lineTo(x,y);else ctx.moveTo(x,y);begun=true;}});if(!s.dots)ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
      };
      s.channels.forEach((c,ch)=>{if(c.enabled)trace(this.frame?.values[ch],ch,COLORS[ch]);});
      if(s.math&&this.frame){const [a,b]=this.frame.values,vals=a.map((v,i)=>v===null||b[i]===null?null:s.mathOperator==='A-B'?v-b[i]:s.mathOperator==='A+B'?v+b[i]:v*b[i]);trace(vals,0,'#ff973d');}
      if(s.reference&&this.referenceFrame)trace(this.referenceFrame.values[this.referenceChannel||0],this.referenceChannel||0,'#d7dee8',[5,4]);
      const tc=s.channels[s.trigger.source],ty=top+gh/2-(s.trigger.level+tc.offset)/tc.scale*gh/8;
      ctx.strokeStyle='#a1a8b266';ctx.setLineDash([3,6]);ctx.beginPath();ctx.moveTo(left,ty);ctx.lineTo(left+gw,ty);ctx.stroke();ctx.setLineDash([]);
      if(s.cursor.enabled){const cur=s.cursor;['a','b'].forEach(k=>{ctx.strokeStyle=k===cur.selected?'#ffffff':'#b4b8bc';ctx.setLineDash([6,4]);ctx.beginPath();if(cur.type==='Time'){const x=left+gw*cur[k];ctx.moveTo(x,top);ctx.lineTo(x,top+gh);}else{const y=top+gh*cur[k];ctx.moveTo(left,y);ctx.lineTo(left+gw,y);}ctx.stroke();ctx.setLineDash([]);});}
      ctx.restore();
      s.channels.forEach((c,ch)=>{if(c.enabled){const y=clamp(top+gh/2-c.offset/c.scale*gh/8,top+10,top+gh-3);ctx.fillStyle=COLORS[ch];ctx.font='bold 16px monospace';ctx.fillText((ch+1)+'▸',12,y);}});
      const items=this.menuItems();ctx.fillStyle='#26343e';ctx.fillRect(796,45,158,440);ctx.fillStyle='#d5e3ed';ctx.font='bold 16px sans-serif';ctx.fillText(s.menu==='channel'?'CH'+(s.selected+1):s.menu.toUpperCase(),809,65);
      items.forEach((item,i)=>{const y=79+i*66;ctx.fillStyle=i%2?'#23313b':'#2a3944';ctx.fillRect(800,y,150,61);ctx.fillStyle='#dae4ec';ctx.font='14px sans-serif';ctx.fillText(item.label,807,y+23,139);ctx.fillStyle=actColor(item.act);ctx.font='bold 15px sans-serif';ctx.fillText(item.value,807,y+46,139);});
      if(s.measurement){const m=this.measure(s.measureSource),list=[['Frequency',format(m.freq,'Hz')],['Period',format(m.period,'s')],['Vpp',format(m.vpp,'V')],['Duty',Number.isFinite(m.duty)?m.duty.toFixed(2)+'%':'—'],['HighWidth',format(m.high,'s')],['LowWidth',format(m.low,'s')]];ctx.fillStyle='#10181ce8';ctx.fillRect(left+8,top+8,185,130);list.forEach(([label,value],i)=>{ctx.fillStyle=label===s.measureItem?COLORS[s.measureSource]:'#aebbc3';ctx.font='13px Consolas, monospace';ctx.fillText(label+' '+value,left+16,top+28+i*19);});}
      if(s.cursor.enabled){const cur=s.cursor,c=s.channels[s.selected],dt=Math.abs(cur.a-cur.b)*s.timebase*12,dv=Math.abs(cur.a-cur.b)*c.scale*8;ctx.fillStyle='#eef3f9';ctx.font='15px Consolas, monospace';ctx.fillText(cur.type==='Time'?'Δt '+format(dt,'s')+'    1/Δt '+format(dt?1/dt:NaN,'Hz'):'ΔV '+format(dv,'V'),left+230,top+20);}
      s.channels.forEach((c,ch)=>{const x=16+ch*195;ctx.fillStyle=c.enabled?COLORS[ch]:'#5a6269';ctx.font='bold 16px Consolas, monospace';ctx.fillText((ch+1)+' '+format(c.scale,'V')+' '+(c.coupling==='AC'?'~':c.coupling==='GND'?'⊥':'⎓')+(c.bandwidth?' B':''),x,515);ctx.font='12px sans-serif';ctx.fillText(c.enabled?'Probe '+c.probe+'× · 实体 '+c.physicalProbe+'×':'OFF',x,537);});
      ctx.fillStyle='#8194a2';ctx.font='13px sans-serif';ctx.fillText('教学采样 '+format(1/(this.frame?.dt||s.timebase*24/959),'Sa/s')+' · 12 div × 8 div · 理想信号',16,565);
      if(Date.now()<this.messageUntil){ctx.fillStyle='#344c62ee';ctx.fillRect(62,450,714,31);ctx.fillStyle='#f4f7fb';ctx.font='13px sans-serif';ctx.fillText(this.message,72,471,694);}
      if(!this.frame){ctx.fillStyle='#9faeb9';ctx.font='20px sans-serif';ctx.textAlign='center';ctx.fillText(s.running&&s.trigger.mode!=='Auto'?'等待满足条件的触发':'请连接探针与地夹',left+gw/2,top+gh/2);ctx.textAlign='left';}
      function actColor(act){return act==='unsupported'?'#8b969e':'#83caec';}
    }
    sync() {
      if(!this.container)return;const s=this.state;
      const run=this.container.querySelector('[data-key="run"]');if(run){run.classList.toggle('scope-running',s.running);run.classList.toggle('scope-stopped',!s.running);}
      const single=this.container.querySelector('[data-key="single"]');if(single)single.classList.toggle('scope-active',s.single);
      s.channels.forEach((c,ch)=>{
        const el=this.container.querySelector('[data-key="ch'+ch+'"]');if(el){el.classList.toggle('scope-active',c.enabled);el.setAttribute('aria-pressed',c.enabled);}
        const p=this.container.querySelector('[data-key="physical'+ch+'"]');if(p)p.textContent='探头 '+c.physicalProbe+'×';
        const status=this.container.querySelector('[data-status="'+ch+'"]');if(status){const m=this.measure(ch);status.textContent=Number.isFinite(m.vpp)?(c.probe!==c.physicalProbe?'倍率不匹配 · ':'')+(m.vpp>.001?format(m.vpp,'Vpp'):'直流 '+format(m.min,'V')):'未接信号 / 地夹';}
      });
      const items=this.menuItems();this.container.querySelectorAll('[data-key^="soft"]').forEach((el,i)=>{el.title=(items[i]?.label||'')+' '+(items[i]?.value||'');el.setAttribute('aria-label',el.title||'功能软键');});
    }
    exportImage() {if(!this.canvas)return;const a=document.createElement('a');a.href=this.canvas.toDataURL('image/png');a.download='scope-waveform.png';a.click();this.notice('当前示波器屏幕已导出 PNG。');}
    exportCSV() {if(!this.frame){this.notice('尚无采样数据可导出。');return;}const f=this.frame;const rows=['time_s,CH1_V,CH2_V,CH3_V,CH4_V'];f.times.forEach((t,i)=>rows.push([t,...f.values.map(v=>v[i]===null?'':v[i])].join(',')));this.download('\uFEFF'+rows.join('\r\n'),'scope-waveform.csv','text/csv;charset=utf-8');}
    download(content,name,type) {const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
  }
  LabScope.format=format;
  global.LabScope=LabScope;
})(typeof window!=='undefined'?window:globalThis);
