// ===============================================================
// ArdBook — Capítulo 4 — JSMotion v4.1 — compacto
// Arduino Nano + MPU6050 | 115200 baud
// Gráficos no próprio #grafico do JSPlotly, Ace ao lado.
// Serial: ms,ax_g,ay_g,az_g,roll_deg,pitch_deg
// ===============================================================
(async function () {
  'use strict';

  const plotA = document.getElementById('grafico');
  if (!plotA || !window.Plotly) {
    alert('JSMotion: não encontrei #grafico ou Plotly no JSPlotly.');
    return;
  }

  // Remove JSMotion antigo (inclusive versões de janela flutuante).
  if (window.__jsmotionCleanup) await window.__jsmotionCleanup();
  if (window.JSMotion?.dispose) await window.JSMotion.dispose();

  // Caso tenha executado JSDist antes, libera o mesmo ecrã.
  if (window.JSDist?.dispose) await window.JSDist.dispose();
  const oldDistWrap = document.getElementById('jsdist-wrap');
  if (oldDistWrap?.contains(plotA)) {
    oldDistWrap.parentNode.insertBefore(plotA, oldDistWrap);
    oldDistWrap.remove();
  }
  document.getElementById('jsdist-style')?.remove();

  const oldWrap = document.getElementById('jsmotion-wrap');
  if (oldWrap?.contains(plotA)) {
    oldWrap.parentNode.insertBefore(plotA, oldWrap);
    oldWrap.remove();
  }
  document.getElementById('jsmotion-style')?.remove();

  const parent = plotA.parentElement;
  if (!parent) return;

  const style = document.createElement('style');
  style.id = 'jsmotion-style';
  style.textContent = `
    #jsmotion-wrap {box-sizing:border-box;display:flex;flex-direction:column;
      flex:1 1 0;width:100%;max-width:100%;min-width:0;overflow-y:auto;
      overflow-x:hidden;padding:2px}
    /* O JSPlotly pode impor altura grande ao #grafico. Aqui sobrescrevemos
       essa altura para não sobrar espaço entre os dois gráficos. */
    #jsmotion-wrap #grafico {
      box-sizing:border-box!important;width:100%!important;max-width:100%!important;
      min-width:0!important;height:250px!important;min-height:0!important;
      max-height:250px!important;flex:0 0 250px!important;
      margin:0!important;padding:0!important}
    #jsmotion-wrap #jsmotion-angulos {
      box-sizing:border-box!important;width:100%!important;max-width:100%!important;
      min-width:0!important;height:245px!important;min-height:0!important;
      max-height:245px!important;flex:0 0 245px!important;
      margin:0!important;padding:0!important}
    #jsmotion-bar{box-sizing:border-box;display:flex;align-items:center;
      flex-wrap:wrap;gap:7px;padding:7px 6px;background:#f3f7fc;
      border:1px solid #dbe4ef;border-radius:7px;font:12px Arial,sans-serif}
    #jsmotion-bar button{border:0;border-radius:5px;padding:6px 9px;
      background:#1762a6;color:white;cursor:pointer}
    #jsmotion-bar button:disabled{opacity:.5;cursor:default}
    #jsmotion-bar .jm-value{background:#fff;border:1px solid #dce5ef;
      padding:4px 7px;border-radius:5px;color:#526376;white-space:nowrap}
    #jsmotion-bar .jm-value strong{font-size:15px;color:#155fa4}
    #jsmotion-status{font-size:11px;color:#526376}
    #jsmotion-serial{font-size:10px;color:#64748b;flex-basis:100%;
      overflow-wrap:anywhere}
  `;
  document.head.appendChild(style);

  const wrap = document.createElement('div');
  wrap.id = 'jsmotion-wrap';
  parent.insertBefore(wrap, plotA);

  const bar = document.createElement('div');
  bar.id = 'jsmotion-bar';
  bar.innerHTML = `
    <button id="jm-connect">Conectar</button>
    <button id="jm-disconnect" disabled>Desconectar</button>
    <button id="jm-clear">Limpar</button>
    <span id="jsmotion-status">● Desconectado</span>
    <span class="jm-value">ax <strong id="jm-ax">—</strong> g</span>
    <span class="jm-value">ay <strong id="jm-ay">—</strong> g</span>
    <span class="jm-value">az <strong id="jm-az">—</strong> g</span>
    <span class="jm-value">Roll <strong id="jm-roll">—</strong> °</span>
    <span class="jm-value">Pitch <strong id="jm-pitch">—</strong> °</span>
    <span id="jsmotion-serial">Serial: aguardando dados</span>`;

  const plotB = document.createElement('div');
  plotB.id = 'jsmotion-angulos';
  wrap.append(bar, plotA, plotB);

  const $ = id => document.getElementById(id);
  const keys = ['ax','ay','az','roll','pitch'];
  const MAX_POINTS = 450;
  let port = null, reader = null, running = false, disposed = false;
  let session = 0, buffer = '', firstMs = null, lastMs = null;
  let plotReady = false, plotBusy = false, width = 0;
  let pending = [];
  const widthNow = () => Math.max(260, Math.floor(wrap.clientWidth - 4 || 500));

  const linesA = [
    {name:'ax',color:'#1b77c5'},
    {name:'ay',color:'#d17b13'},
    {name:'az',color:'#179165'}
  ];
  const linesB = [
    {name:'Roll',color:'#8348bc'},
    {name:'Pitch',color:'#d44361'}
  ];
  const traces = items => items.map(item => ({
    x:[],y:[],name:item.name,type:'scatter',mode:'lines',
    line:{color:item.color,width:2}
  }));
  const layout = (title, yTitle, height, w) => ({
    title:{text:title,font:{size:14}},
    autosize:false,width:w,height,
    margin:{l:55,r:12,t:48,b:48},
    xaxis:{title:'Tempo (s)',automargin:true},
    yaxis:{title:yTitle,automargin:true},
    legend:{orientation:'h',x:0,y:1.14},
    paper_bgcolor:'#fff',plot_bgcolor:'#fff'
  });
  const config = {responsive:false,displaylogo:false,displayModeBar:false};

  let ready;
  try {
    const w = widthNow();
    // Em vez de sobrepor o editor, desenha os dois gráficos no ecrã.
    await Plotly.newPlot(plotA,traces(linesA),
      layout('JSMotion — aceleração × tempo','Aceleração (g)',250,w),config);
    await Plotly.newPlot(plotB,traces(linesB),
      layout('Inclinação × tempo','Ângulo (°)',245,w),config);
    plotReady = true;
    width = w;
    ready = Promise.resolve();
  } catch (e) {
    console.error('JSMotion: inicialização gráfica:',e);
    $('jsmotion-serial').textContent='Erro ao criar gráficos: '+e.message;
    return;
  }

  function status(text, connected=false) {
    $('jsmotion-status').textContent = '● '+text;
    $('jsmotion-status').style.color = connected?'#16803c':'#526376';
  }
  function displayValues(v) {
    keys.forEach((key,i)=>{$('jm-'+key).textContent=v[i].toFixed(i<3?2:1);});
  }
  function receiveLine(line) {
    if (disposed) return;
    line = line.trim();
    if (!line || /^ms,ax_g/i.test(line)) return;
    $('jsmotion-serial').textContent = 'Serial: '+line.slice(0,105);
    if (/^ERRO:/i.test(line)) {status(line,false);return;}
    const cols = line.split(',');
    if (cols.length !== 6 || cols.some(s=>s.trim()==='')) return;
    const a = cols.map(Number);
    if (!a.every(Number.isFinite) || a[0]<0) return;
    if (firstMs===null || (lastMs!==null && a[0]<lastMs)) firstMs=a[0];
    lastMs=a[0];
    pending.push({t:(a[0]-firstMs)/1000, v:a.slice(1)});
    if (pending.length>1000) pending.splice(0,pending.length-1000);
    displayValues(a.slice(1));
  }

  // Serializa as operações Plotly para não bloquear a aquisição.
  async function flush() {
    if (disposed || !plotReady || plotBusy) return;
    const w = widthNow();
    if (!pending.length && w===width) return;
    plotBusy=true;
    try {
      const batch=pending.splice(0);
      if (batch.length) {
        const xa=[[],[],[]],ya=[[],[],[]],xb=[[],[]],yb=[[],[]];
        for (const p of batch) {
          for (let i=0;i<3;i++){xa[i].push(p.t);ya[i].push(p.v[i]);}
          for (let i=0;i<2;i++){xb[i].push(p.t);yb[i].push(p.v[i+3]);}
        }
        await Plotly.extendTraces(plotA,{x:xa,y:ya},[0,1,2],MAX_POINTS);
        await Plotly.extendTraces(plotB,{x:xb,y:yb},[0,1],MAX_POINTS);
      }
      if (w!==width) {
        await Plotly.relayout(plotA,{width:w});
        await Plotly.relayout(plotB,{width:w});
        width=w;
      }
    } catch(e){console.error('JSMotion: atualização gráfica:',e);}
    finally{plotBusy=false;}
  }
  const timer=setInterval(flush,180);

  async function disconnect() {
    running=false;
    ++session;
    const r=reader;
    if(r){try{await r.cancel();}catch(_){}}
    // Aguarda o laço liberar o lock antes de fechar a porta.
    for(let i=0;reader&&i<35;i++) await new Promise(ok=>setTimeout(ok,15));
    const p=port;port=null;
    if(p){try{await p.close();}catch(e){console.warn('JSMotion: fechar porta',e);}}
    if(!disposed){
      $('jm-connect').disabled=false;
      $('jm-disconnect').disabled=true;
      status('Desconectado');
    }
  }

  async function connect() {
    if(running || disposed)return;
    if(!navigator.serial){alert('Web Serial exige Chrome/Edge em HTTPS ou localhost.');return;}
    const token=++session;
    try {
      const chosen=await navigator.serial.requestPort();
      if(token!==session || disposed)return;
      port=chosen;
      await port.open({baudRate:115200});
      running=true;buffer='';firstMs=null;lastMs=null;
      $('jm-connect').disabled=true;
      $('jm-disconnect').disabled=false;
      status('Conectado — recebendo dados',true);
      reader=port.readable.getReader();
      const decoder=new TextDecoder();
      while(running && token===session && !disposed) {
        const {value,done}=await reader.read();
        if(done)break;
        buffer+=decoder.decode(value,{stream:true});
        if(buffer.length>8192)buffer=buffer.slice(-2048);
        const lines=buffer.split(/\r\n|\n|\r/);
        buffer=lines.pop()||'';
        for(const line of lines)receiveLine(line);
      }
    } catch(e){
      if(!disposed){$('jsmotion-serial').textContent='Serial: '+e.message;
        console.error('JSMotion Serial:',e);}
    } finally {
      if(reader){try{reader.releaseLock();}catch(_){}reader=null;}
      if(token===session && !disposed)await disconnect();
    }
  }

  async function clearGraph() {
    await ready;
    while(plotBusy) await new Promise(r=>setTimeout(r,25));
    plotBusy=true;
    try {
      pending=[];firstMs=null;lastMs=null;
      await Plotly.restyle(plotA,{x:[[],[],[]],y:[[],[],[]]},[0,1,2]);
      await Plotly.restyle(plotB,{x:[[],[]],y:[[],[]]},[0,1]);
      await Plotly.relayout(plotA,{'xaxis.autorange':true,'yaxis.autorange':true});
      await Plotly.relayout(plotB,{'xaxis.autorange':true,'yaxis.autorange':true});
      keys.forEach(k=>{$('jm-'+k).textContent='—';});
    } finally {plotBusy=false;}
  }

  async function dispose(){
    if(disposed)return;
    disposed=true;
    clearInterval(timer);
    await disconnect();
    while(plotBusy)await new Promise(r=>setTimeout(r,20));
    Plotly.purge(plotB);
    plotB.remove();
    // Mantém #grafico no DOM para o próximo script/Add.
    if(wrap.contains(plotA)){
      wrap.parentElement.insertBefore(plotA,wrap);
      wrap.remove();
    }
    style.remove();
    if(window.JSMotion?.dispose===dispose)delete window.JSMotion;
  }

  $('jm-connect').onclick=()=>connect();
  $('jm-disconnect').onclick=()=>disconnect();
  $('jm-clear').onclick=()=>clearGraph().catch(console.error);
  window.JSMotion={disconnect,dispose};
})();
