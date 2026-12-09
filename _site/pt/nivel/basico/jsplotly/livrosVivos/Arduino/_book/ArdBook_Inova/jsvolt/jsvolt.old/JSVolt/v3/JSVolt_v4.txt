// JSVolt v4 | ArdBook | painel frontal LabVIEW-like
// Protocolo: t,adc,ADS,fsr, 115200 baud.
// Dependência: Plotly já carregado no JSPlotly.
(function () {
  'use strict';
  if (window.__jsvoltDispose) window.__jsvoltDispose();
  const root = document.createElement('section');
  root.id = 'jsvolt-panel';
  root.innerHTML = `
  <style>
  #jsvolt-panel{box-sizing:border-box;max-width:1100px;margin:18px auto;padding:16px;background:linear-gradient(145deg,#dce2e6,#aab5bf);color:#182732;font:14px Arial,sans-serif;border:1px solid #82919d;border-radius:12px;box-shadow:0 5px 18px #0003}
  #jsvolt-panel *{box-sizing:border-box} #jsvolt-panel h2{margin:0 0 5px} #jsvolt-panel .jv-row{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin:9px 0}
  #jsvolt-panel .jv-grid{display:grid;grid-template-columns: minmax(220px,1fr) minmax(220px,1fr) minmax(220px,1fr);gap:12px}
  #jsvolt-panel .jv-box{background:#f3f6f8;border:1px solid #a4b0b9;border-radius:8px;padding:12px;min-width:0}
  #jsvolt-panel button,#jsvolt-panel select,#jsvolt-panel input{font:inherit;padding:7px;border:1px solid #85939e;border-radius:5px;color:#182732;background:white} #jsvolt-panel button{cursor:pointer} #jsvolt-panel input{width:100px}
  #jsvolt-panel .jv-display{background:#14251e;color:#9dffc1;padding:14px;border-radius:7px;font: bold 36px monospace;text-align:right;white-space:nowrap}
  #jsvolt-panel #jv-gauge,#jsvolt-panel #jv-knob{width:100%;max-height:180px;display:block}
  #jsvolt-panel #jv-plot{width:100%;height:360px;min-height:360px;position:relative;overflow:visible} #jv-knob{touch-action:none;cursor:grab} #jsvolt-panel .jv-led{display:inline-block;width:13px;height:13px;border-radius:50%;background:#a33;border:1px solid #555}
  #jsvolt-panel .jv-led.on{background:#26c35c;box-shadow:0 0 8px #26c35c} #jsvolt-panel .jv-small{font-size:12px;color:#43535e} #jsvolt-panel .jv-switch{background:#263742;color:white} #jsvolt-panel .jv-switch.active{background:#177648}
  #jsvolt-panel #jv-hold.active{background:#a65d10;color:white;border-color:#874b0b}
  #jsvolt-panel #jv-rel.active{background:#176a9c;color:white;border-color:#11557e}
  #jsvolt-panel button:disabled{opacity:.5;cursor:not-allowed}
  #jsvolt-panel #jv-relative{min-height:32px;line-height:1.4}
  @media(max-width:760px){#jsvolt-panel .jv-grid{grid-template-columns:1fr}}
  </style>
  <h2>JSVolt <small>· VI-01</small></h2><div>ArdBook | Voltímetro DC científico</div>
  <div class="jv-row"><span class="jv-led" id="jv-led"></span><b id="jv-status">Desconectado</b><button id="jv-connect">Conectar USB</button><button id="jv-run" class="jv-switch active">Aquisição ON</button><button id="jv-clear">Limpar</button></div>
  <div class="jv-grid">
    <div class="jv-box"><b>MEDIÇÃO DC</b><div class="jv-display" id="jv-display">— V</div><p id="jv-info">Sem dados</p><p id="jv-stats">Média / DP: —</p><div class="jv-row"><button id="jv-hold" aria-pressed="false" title="Congela apenas o display digital">HOLD</button><button id="jv-rel" aria-pressed="false" title="Captura a tensão atual como referência relativa">REL / Zero</button></div><div id="jv-relative" class="jv-small"></div></div>
    <div class="jv-box"><b>INDICADOR ANALÓGICO</b><svg id="jv-gauge" viewBox="0 0 200 170" aria-label="Indicador de tensão"><circle cx="100" cy="85" r="76" fill="#23313b" stroke="#84949e" stroke-width="5"/><g id="jv-ticks"></g><line id="jv-needle" x1="100" y1="85" x2="100" y2="25" stroke="#ff7856" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="85" r="7" fill="#c6d1d8"/><text x="100" y="120" text-anchor="middle" fill="white">V DC</text></svg><div id="jv-over" role="status"></div></div>
    <div class="jv-box"><b id="jv-knobtitle">ESCALA VISUAL</b><svg id="jv-knob" viewBox="0 0 160 150" tabindex="0" role="slider" aria-label="Escala visual" aria-valuemin="0" aria-valuemax="4" aria-valuenow="4"><defs><radialGradient id="jv-metal"><stop stop-color="#f4f6f7"/><stop offset="1" stop-color="#697783"/></radialGradient></defs><circle cx="80" cy="70" r="58" fill="#263742"/><circle cx="80" cy="70" r="46" fill="url(#jv-metal)" stroke="#bac4ca" stroke-width="3"/><g id="jv-knobticks"></g><line id="jv-pointer" x1="80" y1="70" x2="80" y2="34" stroke="#182732" stroke-width="7" stroke-linecap="round"/><text id="jv-knobval" x="80" y="143" text-anchor="middle" fill="#182732" font-size="13">5 V</text></svg><p class="jv-small">A escala não altera a faixa física do ADC.</p></div>
  </div>
  <div class="jv-row"><label>Média móvel <select id="jv-filter"><option value="1">OFF</option><option value="5">5 amostras</option><option value="10">10 amostras</option><option value="20">20 amostras</option></select></label><label>Janela <select id="jv-window"><option value="10">10 s</option><option value="30" selected>30 s</option><option value="60">60 s</option></select></label><button id="jv-auto">Autoescala</button><label>Visualização <select id="jv-view"><option value="trend">Tendência temporal</option><option value="hist">Histograma</option></select></label></div>
  <div id="jv-plot" style="height:360px;background:white;border-radius:8px"></div>
  <div class="jv-box"><b>CALIBRAÇÃO DE DOIS PONTOS</b><div class="jv-row"><label>Ref. 1 (V) <input id="jv-r1" type="number" step="any" value="0"></label><button id="jv-p1">Capturar 1</button><span id="jv-c1">—</span><label>Ref. 2 (V) <input id="jv-r2" type="number" step="any" value="3"></label><button id="jv-p2">Capturar 2</button><span id="jv-c2">—</span><button id="jv-apply">Aplicar = Add</button><button id="jv-reset">Remover calibração</button></div><div id="jv-cal">Vcal = Vbruta</div></div>
  <div class="jv-row"><button id="jv-csv">Exportar CSV</button><button id="jv-html">Exportar HTML</button><span id="jv-message" role="status"></span></div>`;
  // Posiciona após o contêiner do Ace, quando identificado; fallback no corpo.
  const ace = document.querySelector('.ace_editor');
  const anchor = ace && (ace.closest('.ace-container, #editor-container, .editor-container') || ace);
  if (anchor && anchor.parentElement && anchor.parentElement !== document.body) anchor.parentElement.insertAdjacentElement('afterend',root);
  else if (anchor) anchor.insertAdjacentElement('afterend',root);
  else document.body.appendChild(root);
  const $ = id => root.querySelector('#jv-' + id);
  const scales = [0.1,0.5,1,2,5];
  let scaleIndex=4, fsr=4.096, running=true, disposed=false;
  let source=null, records=[], points=[null,null], a=1,b=0, calibrated=false;
  let port=null, reader=null, readTask=null, busy=false, generation=0, lastT=null;
  let plotBusy=false, dirty=true, lastPaint=0;
  // HOLD congela somente o display; REL muda somente a indicação digital.
  let held=null, relative=null;
  const msg = s => { $('message').textContent=s; };
  const status = s => { $('status').textContent=s; $('led').classList.toggle('on',!!port); };
  const rawV = d => d*fsr/32768;
  const corrected = d => a*rawV(d)+b;
  const lsb = () => fsr/32768;
  const recent = () => records.slice(-20);
  function stats(values) {
    const mean=values.reduce((s,x)=>s+x,0)/values.length;
    return [mean,values.length>1?Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/(values.length-1)):NaN];
  }
  function resetCalibration(){ resetDisplayModes(); points=[null,null]; a=1;b=0;calibrated=false; $('c1').textContent=$('c2').textContent='—'; $('cal').textContent='Vcal = Vbruta';dirty=true; }
  function updateDisplayControls(){
    const h=held!==null, r=relative!==null;
    $('hold').classList.toggle('active',h);
    $('rel').classList.toggle('active',r);
    $('hold').setAttribute('aria-pressed',String(h));
    $('rel').setAttribute('aria-pressed',String(r));
    $('hold').textContent=h?'HOLD ON':'HOLD';
    $('rel').textContent=r?'REL ON':'REL / Zero';
    $('hold').disabled=!records.length;
    // Enquanto HOLD estiver ativo, não alterar a referência do display congelado.
    $('rel').disabled=h||!records.length;
  }
  function resetDisplayModes(){held=null;relative=null;updateDisplayControls();}
  function clearData(){resetDisplayModes();records=[];lastT=null;dirty=true;}
  function newSession(){clearData();resetCalibration();source=null;}
  function add(t,d,s,f=4.096){
    if(!running || !Number.isFinite(t)||!Number.isInteger(d)||s!=='ADS'||![6.144,4.096,2.048,1.024,.512,.256].includes(f))return;
    if(d < -32768 || d > 32767)return;
    if(source!==s || fsr!==f || (lastT!==null&&t<lastT)){newSession();source=s;fsr=f;}
    lastT=t;records.push({t,d});if(records.length>20000)records.shift();dirty=true;
  }
  function polar(cx,cy,r,deg){let x=deg*Math.PI/180;return [cx+r*Math.sin(x),cy-r*Math.cos(x)];}
  function svgLine(cx,cy,r1,r2,angle,color,width){const p=polar(cx,cy,r1,angle),q=polar(cx,cy,r2,angle);return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${color}" stroke-width="${width}"/>`;}
  $('knobticks').innerHTML=Array.from({length:21},(_,i)=>svgLine(80,70,49,55,-135+i*13.5,'#fff',i%5===0?2:1)).join('');
  function knobUpdate(){
    const f=scaleIndex/4;
    $('pointer').setAttribute('transform',`rotate(${-135+270*f} 80 70)`);
    $('knobtitle').textContent='ESCALA VISUAL';
    $('knobval').textContent=scales[scaleIndex]+' V';
    $('knob').setAttribute('aria-label','Escala visual');$('knob').setAttribute('aria-valuenow',scaleIndex);
    $('knob').setAttribute('aria-valuetext',$('knobval').textContent);dirty=true;
  }
  function knobSet(f){f=Math.max(0,Math.min(1,f));scaleIndex=Math.round(f*4);knobUpdate();}
  function pointer(e){const svg=$('knob');const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());const x=p.x-80,y=p.y-70;knobSet((Math.atan2(x,-y)*180/Math.PI+135)/270);}
  $('knob').onpointerdown=e=>{$('knob').setPointerCapture(e.pointerId);pointer(e);};
  $('knob').onpointermove=e=>{if($('knob').hasPointerCapture(e.pointerId))pointer(e);};
  $('knob').onkeydown=e=>{if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){e.preventDefault();const dir=['ArrowRight','ArrowUp'].includes(e.key)?1:-1;knobSet((scaleIndex+dir)/4);}};
  function gauge(v){const fs=scales[scaleIndex];let html='';for(let i=0;i<=20;i++){let angle=-135+i*13.5;html+=svgLine(100,85,i%4===0?55:61,67,angle,'#e7eef3',i%4===0?2:1);if(i%4===0){const p=polar(100,85,43,angle);html+=`<text x="${p[0]}" y="${p[1]+3}" fill="white" font-size="10" text-anchor="middle">${Number((i*fs/20).toFixed(3))}</text>`;}}$('ticks').innerHTML=html;$('needle').setAttribute('transform',`rotate(${Number.isFinite(v)?-135+270*Math.max(0,Math.min(1,v/fs)):-135} 100 85)`);$('over').textContent=Number.isFinite(v)&&(v<0||v>fs)?'Fora da escala visual': '';}
  // Média móvel causal; não atravessa pausas ou lacunas superiores a 0,25 s.
  // As primeiras N-1 leituras de cada segmento não produzem saída.
  function movingAverage() {
    const n=Number($('filter').value), out=[];
    let queue=[], sum=0, previous=null;
    for (const r of records) {
      if(previous!==null && r.t-previous>0.25){queue=[];sum=0;}
      previous=r.t;
      const v=corrected(r.d); queue.push(v); sum+=v;
      if(queue.length>n)sum-=queue.shift();
      out.push(queue.length===n?sum/n:null);
    }
    return out;
  }
  $('filter').onchange=()=>dirty=true;
  function paint(){
    if(disposed||!dirty||plotBusy)return;dirty=false;
    const last=records.at(-1),v=last?corrected(last.d):NaN, dp=6;
    const shown=held!==null?held:v;
    $('display').textContent=last?(shown-(relative??0)).toFixed(dp)+' V':'— V';gauge(v);updateDisplayControls();
    $('relative').textContent=(held!==null?'HOLD ativo · ':'')+(relative!==null?'REL: referência '+relative.toFixed(dp)+' V · ':'')+'Ponteiro, gráfico e estatísticas: tensão absoluta.';
    $('info').textContent=last?`${sessionMode} | ${source} | PGA ±${fsr} V | ADC ${last.d} | ${(lsb()*1e6).toFixed(4)} µV/LSB${last.d>=32767?' | SATURAÇÃO':''}`:'Sem dados';
    const values=recent().map(r=>corrected(r.d));const st=stats(values);$('stats').textContent=values.length?`Média ${st[0].toFixed(dp)} V | DP ${Number.isFinite(st[1])?(1000*st[1]).toFixed(3):'—'} mV | n=${values.length} | mín ${Math.min(...values).toFixed(dp)} V | máx ${Math.max(...values).toFixed(dp)} V`:'Média / DP: —';
    const end=last?last.t:0,windowSec=Number($('window').value), start=Math.max(0,end-windowSec), data=records.filter(r=>r.t>=start);
    const traces=[{x:data.map(r=>r.t),y:data.map(r=>rawV(r.d)),name:'Bruta',mode:'lines',line:{color:'#2974a9'}}];if(calibrated)traces.push({x:data.map(r=>r.t),y:data.map(r=>corrected(r.d)),name:'Calibrada',mode:'lines',line:{color:'#13864b'}});
    const filtered=movingAverage(), n=Number($('filter').value);
    const filteredWindow=filtered.slice(records.length-data.length);
    if(n>1)traces.push({x:data.map(r=>r.t),y:filteredWindow,name:`Média móvel (N=${n})`,mode:'lines',connectgaps:false,line:{color:'#bc6817',width:2}});
    if(n>1){const fv=filtered.slice(-20).filter(Number.isFinite);const sd=stats(fv)[1];$('stats').textContent+=` | DP filtrado: ${Number.isFinite(sd)?(1000*sd).toFixed(3)+' mV':'—'}`;}
    // A regra CSS dos instrumentos SVG não deve atingir os SVGs do Plotly.
    const histogram = $('view').value === 'hist';
    const plotTraces = histogram ? [{x:data.map(r=>corrected(r.d)),type:'histogram',name:calibrated?'Calibrada':'Bruta',marker:{color:'#2974a9'},nbinsx:30}] : traces;
    if(histogram&&n>1)plotTraces.push({x:filteredWindow.filter(Number.isFinite),type:'histogram',name:'Filtrada',marker:{color:'#bc6817'},opacity:.55,nbinsx:30});
    const layout = {
      autosize:true, height:360, margin:{l:65,r:24,t:30,b:65},
      xaxis: histogram ? {title:'Tensão (V)',autorange:true} : {title:'Tempo (s)',range:[start,Math.max(start+windowSec,end)]},
      yaxis: histogram ? {title:'Contagem',autorange:true,rangemode:'tozero'} : {title:'Tensão (V)',range:[0,scales[scaleIndex]]},
      barmode:'overlay', showlegend:n>1||(!histogram&&calibrated), legend:{orientation:'h',y:1.12},paper_bgcolor:'#fff',plot_bgcolor:'#f5f8fa'
    };
    plotBusy=true;
    Promise.resolve(Plotly.react($('plot'),plotTraces,layout,{responsive:true,displaylogo:false})).catch(e=>msg(e.message)).finally(()=>plotBusy=false);
  }
  async function disconnect(){generation++;const task=readTask; if(reader)try{await reader.cancel();}catch(e){} if(task)try{await task;}catch(e){} if(port)try{await port.close();}catch(e){msg(e.message);} port=null;reader=null;readTask=null; $('connect').textContent='Conectar USB';status('Desconectado');}
  async function readLoop(p,g){let buffer='';const dec=new TextDecoder();try{reader=p.readable.getReader();while(!disposed&&g===generation){const {value,done}=await reader.read();if(done)break;buffer+=dec.decode(value,{stream:true});const lines=buffer.split(/\r?\n/);buffer=lines.pop();if(buffer.length>4096)buffer='';for(const line of lines){const m=line.trim().match(/^(\d+(?:\.\d+)?),(-?\d+),(ADS)(?:,(\d+(?:\.\d+)?))?$/);if(m)add(Number(m[1]),Number(m[2]),m[3],m[4]?Number(m[4]):4.096);else if(line.startsWith('ERRO'))msg(line);}}}catch(e){if(g===generation)msg(e.message);}finally{if(reader){reader.releaseLock();reader=null;}if(g===generation&&!disposed){status('Serial encerrada');$('led').classList.remove('on');}}}
  $('connect').onclick=async()=>{if(busy)return;busy=true;try{if(port){await disconnect();return;}if(!navigator.serial)throw Error('Web Serial indisponível: use Chromium em HTTPS ou localhost.');const p=await navigator.serial.requestPort();await p.open({baudRate:115200});if(disposed){await p.close();return;}newSession();port=p;status('USB conectado');$('connect').textContent='Desconectar';const g=++generation;readTask=readLoop(p,g);}catch(e){msg(e.message);}finally{busy=false;}};
  $('view').onchange=()=>dirty=true;
  $('hold').onclick=()=>{
    if(!records.length)return msg('Sem dados.');
    held=held!==null?null:corrected(records.at(-1).d);
    updateDisplayControls();dirty=true;
    msg(held!==null?'Display congelado; aquisição continua.':'Display em tempo real.');
  };
  $('rel').onclick=()=>{
    if(held!==null||!records.length)return;
    relative=relative!==null?null:corrected(records.at(-1).d);
    updateDisplayControls();dirty=true;
    msg(relative!==null?'Referência REL capturada.':'Indicação absoluta restaurada.');
  };
  $('run').onclick=()=>{running=!running;$('run').classList.toggle('active',running);$('run').textContent='Aquisição '+(running?'ON':'OFF');};
  $('clear').onclick=()=>{clearData();points=[null,null];$('c1').textContent=$('c2').textContent='—';msg('Dados limpos; calibração aplicada preservada.');};

  function capture(i){const r=recent();if(r.length<20)return msg('Aguarde 20 leituras estáveis.');const ref=$('r'+(i+1)).valueAsNumber;if(!Number.isFinite(ref))return msg('Referência inválida.');points[i]={v:stats(r.map(x=>rawV(x.d)))[0],ref};$('c'+(i+1)).textContent=points[i].v.toFixed(6)+' V';msg('Ponto capturado.');}
  $('p1').onclick=()=>capture(0);$('p2').onclick=()=>capture(1);
  $('apply').onclick=()=>{const [p,q]=points;if(!p||!q||Math.abs(q.v-p.v)<10*lsb()||p.ref===q.ref)return msg('Capture dois pontos distintos, separados por pelo menos 10 LSB.');const gain=(q.ref-p.ref)/(q.v-p.v);if(!Number.isFinite(gain)||gain<=0)return msg('Ganho inválido.');resetDisplayModes();a=gain;b=p.ref-a*p.v;calibrated=true;$('cal').textContent=`Vcal = ${a.toFixed(7)} × Vbruta + (${b.toFixed(7)}) V`;dirty=true;msg('Calibração aplicada a toda a série.');};
  $('reset').onclick=resetCalibration;$('window').onchange=()=>dirty=true;
  $('auto').onclick=()=>{const max=records.length?Math.max(...recent().map(r=>corrected(r.d))):0;scaleIndex=scales.findIndex(s=>s>=max);if(scaleIndex<0)scaleIndex=4;knobUpdate();};
  function csv(){const f=movingAverage(),n=Number($('filter').value);return ['t_s,adc,fonte,modo,FSR_V,V_bruta,V_calibrada,N_media_movel,V_filtrada',...records.map((r,i)=>[r.t,r.d,source,sessionMode,fsr,rawV(r.d).toFixed(7),corrected(r.d).toFixed(7),n,n>1&&f[i]!==null?f[i].toFixed(7):''].join(','))].join('\n');}
  let sessionMode='USB';
  function download(name,data,type){const u=URL.createObjectURL(new Blob([data],{type}));const link=document.createElement('a');link.href=u;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  $('csv').onclick=()=>{if(!records.length)return msg('Sem dados.');download('JSVolt.csv',csv(),'text/csv');};
  $('html').onclick=async()=>{if(!records.length)return msg('Sem dados.');try{const table=csv(),meta=`Fonte: ${source}; modo: ${sessionMode}; PGA: ±${fsr} V; a: ${a}; b: ${b}; N média móvel: ${$('filter').value}`;const img=await Plotly.toImage($('plot'),{format:'png',width:1000,height:420});download('JSVolt.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>JSVolt</title><h1>JSVolt — relatório</h1><p>${meta}</p><img style="max-width:100%" src="${img}" alt="Gráfico da janela exibida"><pre>${table}</pre></html>`,'text/html');}catch(e){msg(e.message);}};
  const timer=setInterval(()=>{if(performance.now()-lastPaint>200){lastPaint=performance.now();paint();}},100);
  window.__jsvoltDispose=()=>{disposed=true;clearInterval(timer);disconnect();try{Plotly.purge($('plot'));}catch(e){}root.remove();};
  knobUpdate();paint();
})();
