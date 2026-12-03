// ===============================================================
// ArdBook — JSServo v2 — compacto (Arduino Nano + SG90)
// Posição comandada no ecrã #grafico do JSPlotly, Ace ao lado.
// Sketch original: 115200 baud; comando "S,angulo\n";
// resposta: "ms,angulo_deg" (o SG90 não mede a posição real).
// ===============================================================
(async function () {
  'use strict';

  const plotEl = document.getElementById('grafico');
  if (!plotEl || !window.Plotly) {
    alert('JSServo: não encontrei #grafico ou Plotly no JSPlotly.');
    return;
  }

  // Reexecução segura: libera a porta anterior e recupera #grafico.
  if (window.JSServo?.dispose) await window.JSServo.dispose();
  if (window.JSMotion?.dispose) await window.JSMotion.dispose();
  if (window.JSDist?.dispose) await window.JSDist.dispose();
  for (const id of ['jsservo-wrap', 'jsmotion-wrap', 'jsdist-wrap']) {
    const old = document.getElementById(id);
    if (old) {
      if (old.contains(plotEl)) old.parentNode.insertBefore(plotEl, old);
      old.remove();
    }
  }
  document.getElementById('jsservo-panel')?.remove(); // versão antiga (embaixo)
  for (const id of ['jsservo-style','jsmotion-style','jsdist-style']) {
    document.getElementById(id)?.remove();
  }

  const parent = plotEl.parentElement;
  if (!parent) return;
  const style = document.createElement('style');
  style.id = 'jsservo-style';
  style.textContent = `
    #jsservo-wrap{box-sizing:border-box;display:flex;flex-direction:column;
      flex:1 1 0;width:100%;max-width:100%;min-width:0;overflow-x:hidden;
      overflow-y:auto;padding:3px 5px;font:12px Arial,sans-serif;color:#143654}
    #jsservo-wrap #grafico{box-sizing:border-box!important;width:100%!important;
      max-width:100%!important;min-width:0!important;height:350px!important;
      min-height:0!important;max-height:350px!important;flex:0 0 350px!important;
      margin:0!important;padding:0!important}
    #jsservo-controls{background:#f3f7fc;border:1px solid #d7e4f3;
      border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:7px}
    #jsservo-wrap .sv-row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    #jsservo-wrap button{background:#1762a6;color:#fff;border:0;border-radius:5px;
      padding:6px 10px;cursor:pointer;font:12px Arial,sans-serif}
    #jsservo-wrap button:disabled{opacity:.5;cursor:default}
    #jsservo-wrap .sv-preset{background:#dceafb;color:#174f81;border:1px solid #b4cce7}
    #jsservo-wrap #sv-angle{flex:1 1 130px;min-width:100px;accent-color:#1762a6}
    #jsservo-wrap #sv-value{color:#1762a6;font-size:16px;min-width:43px}
    #jsservo-wrap #sv-status{margin-left:auto;font-size:11px;color:#627286}
    #jsservo-wrap #sv-last{font-size:11px;color:#627286}
    #jsservo-wrap .sv-note{padding:4px 7px;font-size:10px;color:#657487}
  `;
  document.head.appendChild(style);

  const wrap=document.createElement('div');
  wrap.id='jsservo-wrap';
  parent.insertBefore(wrap,plotEl);
  const controls=document.createElement('div');
  controls.id='jsservo-controls';
  controls.innerHTML=`
    <div class="sv-row">
      <strong style="font-size:15px;color:#155fa4">JSServo · SG90</strong>
      <span id="sv-status">● Desconectado</span>
    </div>
    <div class="sv-row">
      <button id="sv-connect">Conectar</button>
      <button id="sv-disconnect" disabled>Desconectar</button>
      <button id="sv-clear">Limpar</button>
      <span id="sv-last">Serial: aguardando dados</span>
    </div>
    <div class="sv-row">
      <label for="sv-angle">Ângulo:</label><strong id="sv-value">90°</strong>
      <input id="sv-angle" type="range" min="0" max="180" step="1" value="90">
      <button id="sv-send">Enviar</button>
    </div>
    <div class="sv-row">
      <button class="sv-preset" data-angle="0">0°</button>
      <button class="sv-preset" data-angle="45">45°</button>
      <button class="sv-preset" data-angle="90">90°</button>
      <button class="sv-preset" data-angle="135">135°</button>
      <button class="sv-preset" data-angle="180">180°</button>
    </div>`;
  wrap.append(controls,plotEl);
  const note=document.createElement('div');
  note.className='sv-note';
  note.textContent='Ângulo solicitado e confirmado pelo Nano; não há realimentação da posição do eixo.';
  wrap.appendChild(note);
  const $ = id => controls.querySelector('#'+id);

  let port=null,reader=null,writer=null,running=false,disposed=false;
  let session=0,buffer='',firstMs=null,lastMs=null;
  let xs=[],ys=[],width=0,plotBusy=false,redrawPending=false;
  const widthNow=()=>Math.max(260,Math.floor(wrap.clientWidth-10||500));
  const config={responsive:false,displaylogo:false,displayModeBar:false};
  const layout=w=>({
    title:{text:'JSServo — posição × tempo',font:{size:14}},
    autosize:false,width:w,height:350,margin:{l:57,r:15,t:45,b:47},
    xaxis:{title:'Tempo (s)',automargin:true},
    yaxis:{title:'Ângulo (°)',range:[-5,185],dtick:45,automargin:true},
    paper_bgcolor:'#fff',plot_bgcolor:'#fff',showlegend:false
  });
  const trace=()=>({x:xs.slice(),y:ys.slice(),type:'scatter',mode:'lines+markers',
    name:'Posição comandada',line:{color:'#1762a6',width:2,shape:'hv'},
    marker:{size:6,color:'#1762a6'}});
  try {
    width=widthNow();
    await Plotly.newPlot(plotEl,[trace()],layout(width),config);
  } catch(e) {
    console.error('JSServo — gráfico:',e);
    note.textContent='Erro ao criar o gráfico: '+e.message;
    return;
  }

  const status=(message,ok=false)=>{
    if(disposed)return;
    $('sv-status').textContent='● '+message;
    $('sv-status').style.color=ok?'#18803e':'#627286';
  };
  function receive(line) {
    if(disposed)return;
    line=line.trim();
    if(!line||/^ms,angulo_deg$/i.test(line))return;
    $('sv-last').textContent='Serial: '+line.slice(0,70);
    const m=line.match(/^(\d+),(\d+)$/);
    if(!m)return;
    const ms=Number(m[1]),angle=Number(m[2]);
    if(!Number.isFinite(ms)||angle>180)return;
    if(firstMs===null||(lastMs!==null&&ms<lastMs))firstMs=ms;
    lastMs=ms;
    xs.push((ms-firstMs)/1000);ys.push(angle);
    if(xs.length>500){xs.shift();ys.shift();}
    redrawPending=true;
  }
  async function refresh() {
    if(disposed||plotBusy)return;
    const w=widthNow();
    if(!redrawPending&&w===width)return;
    plotBusy=true;
    try {
      if(redrawPending){
        redrawPending=false;
        await Plotly.react(plotEl,[trace()],layout(w),config);
      } else if(w!==width) {
        await Plotly.relayout(plotEl,{width:w});
      }
      width=w;
    }catch(e){console.error('JSServo — atualização:',e);}
    finally{plotBusy=false;}
  }
  const timer=setInterval(refresh,160);
  async function send(v){
    const a=Math.round(Number(v));
    if(!Number.isFinite(a)||a<0||a>180)return;
    $('sv-angle').value=String(a);
    $('sv-value').textContent=a+'°';
    if(!writer){status('Conecte para enviar');return;}
    try {await writer.write(new TextEncoder().encode('S,'+a+'\n'));}
    catch(e){status('Erro de envio: '+e.message);}
  }
  async function disconnect(){
    running=false;++session;
    const r=reader;
    if(r){try{await r.cancel();}catch(_){}}
    for(let i=0;reader&&i<40;i++)await new Promise(ok=>setTimeout(ok,15));
    if(reader){try{reader.releaseLock();}catch(_){} reader=null;}
    if(writer){try{writer.releaseLock();}catch(_){} writer=null;}
    const p=port;port=null;
    if(p){try{await p.close();}catch(e){console.warn('JSServo: fechar',e);}}
    if(!disposed){$('sv-connect').disabled=false;$('sv-disconnect').disabled=true;status('Desconectado');}
  }
  async function connect(){
    if(disposed||running)return;
    if(!navigator.serial){status('Web Serial requer Chrome/Edge (HTTPS/localhost)');return;}
    const token=++session;
    try {
      const chosen=await navigator.serial.requestPort();
      if(token!==session||disposed)return;
      port=chosen;
      await port.open({baudRate:115200});
      writer=port.writable.getWriter();
      reader=port.readable.getReader();
      running=true;buffer='';firstMs=null;lastMs=null;
      $('sv-connect').disabled=true;$('sv-disconnect').disabled=false;
      status('Conectado',true);
      const decoder=new TextDecoder();
      while(running&&token===session&&!disposed){
        const {value,done}=await reader.read();
        if(done)break;
        buffer+=decoder.decode(value,{stream:true});
        if(buffer.length>8192)buffer=buffer.slice(-2048);
        const lines=buffer.split(/\r\n|\n|\r/);
        buffer=lines.pop()||'';
        lines.forEach(receive);
      }
    }catch(e){if(!disposed){status('Serial: '+e.message);console.error('JSServo Serial:',e);}}
    finally {
      if(reader){try{reader.releaseLock();}catch(_){}reader=null;}
      if(token===session&&!disposed)await disconnect();
    }
  }
  async function clear(){
    xs=[];ys=[];firstMs=null;lastMs=null;redrawPending=true;
    $('sv-last').textContent='Serial: aguardando dados';
    await refresh();
  }
  async function dispose(){
    if(disposed)return;
    disposed=true;
    clearInterval(timer);
    await disconnect();
    while(plotBusy)await new Promise(r=>setTimeout(r,20));
    if(wrap.contains(plotEl))wrap.parentNode.insertBefore(plotEl,wrap);
    wrap.remove();style.remove();
    if(window.JSServo?.dispose===dispose)delete window.JSServo;
  }
  $('sv-connect').onclick=connect;
  $('sv-disconnect').onclick=disconnect;
  $('sv-clear').onclick=()=>clear().catch(console.error);
  $('sv-angle').addEventListener('input',e=>{$('sv-value').textContent=e.target.value+'°';});
  $('sv-angle').addEventListener('change',e=>send(e.target.value));
  $('sv-send').onclick=()=>send($('sv-angle').value);
  controls.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>send(b.dataset.angle));
  window.JSServo={disconnect,dispose};
})();
