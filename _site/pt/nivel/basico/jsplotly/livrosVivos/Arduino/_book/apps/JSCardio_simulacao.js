/* JSCardio v1.0 — ArdBook / JSPlotly
   Cole no Ace e clique em Add/Adicionar.
   Sketch: JSCardio.ino, Serial 115200, ms,adc,loPlus,loMinus,modo
   SIMULACAO=true no firmware: onda didática artificial, sem eletrodos em pessoas.
   O painel usa somente a área #grafico (ao lado do Ace).
*/
(async function () {
  'use strict';
  if (typeof window.__JSCardioStop === 'function') {
    try { await window.__JSCardioStop(); } catch (_) {}
  }
  const host = document.getElementById('grafico');
  if (!host) { alert('JSCardio: não encontrei #grafico no JSPlotly.'); return; }
  if (typeof Plotly === 'undefined') { alert('JSCardio: Plotly.js não está disponível.'); return; }

  // Não altera nem reposiciona o editor Ace.
  host.replaceChildren();
  const oldStyle = document.getElementById('jscardio-css');
  if (oldStyle) oldStyle.remove();
  const style = document.createElement('style');
  style.id = 'jscardio-css';
  style.textContent = `
    #grafico{min-width:0!important;overflow-x:hidden!important;}
    #jscardio{font:13px system-ui,Arial,sans-serif;color:#233541;box-sizing:border-box;
      width:100%;min-width:0;max-width:100%;padding:10px 12px 12px;
      background:linear-gradient(135deg,#f6f8f9,#dfe5e9);border:1px solid #a9b5bf;
      border-radius:13px;box-shadow:inset 0 1px 0 #fff;}
    #jscardio *{box-sizing:border-box;}
    #jscardio .jc-title{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:10px;}
    #jscardio .jc-title strong{color:#174b64;font-size:18px;letter-spacing:.2px;}
    #jscardio .jc-sub{font-size:11px;color:#526b78;}
    #jscardio .jc-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:7px 0;}
    #jscardio button{background:linear-gradient(#fff,#d9e3e9);border:1px solid #98a9b5;
      border-radius:7px;padding:6px 10px;font:600 12px system-ui;cursor:pointer;color:#274b60;}
    #jscardio button:hover{background:#fff;} #jscardio button:disabled{opacity:.5;cursor:default;}
    #jscardio .jc-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:8px 0;}
    #jscardio .jc-card{background:linear-gradient(#fff,#edf2f4);border:1px solid #c2cdd3;
      border-radius:9px;padding:8px;text-align:center;min-width:0;}
    #jscardio .jc-value{font-size:21px;font-weight:750;font-variant-numeric:tabular-nums;color:#17637d;}
    #jscardio .jc-label{font-size:11px;color:#5d747f;}
    #jscardio .jc-dot{display:inline-block;width:9px;height:9px;background:#9aa6ac;border-radius:50%;margin-right:5px;}
    #jscardio .jc-dot.on{background:#18a260;} #jscardio .jc-dot.err{background:#df8040;}
    #jscardio .jc-plot{width:100%;height:285px;min-width:0;background:#fff;border:1px solid #b9c7ce;border-radius:8px;overflow:hidden;}
    #jscardio .jc-foot{font-size:11px;color:#59707e;margin-top:6px;line-height:1.4;}
    @media(max-width:700px){#jscardio .jc-value{font-size:16px;}#jscardio .jc-card{padding:6px 3px;}}
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'jscardio';
  root.innerHTML = `
    <div class="jc-title"><strong>♥ JSCardio <span class="jc-sub">| ECG didático · ArdBook</span></strong>
      <span id="jc-state"><i class="jc-dot"></i>Desconectado</span></div>
    <div class="jc-row">
      <button id="jc-connect">Conectar Nano</button>
      <button id="jc-disconnect" disabled>Desconectar</button>
      <button id="jc-demo">Demo sem Arduino</button>
      <button id="jc-clear">Limpar</button>
      <button id="jc-csv">CSV</button>
    </div>
    <div class="jc-cards">
      <div class="jc-card"><div class="jc-label">Frequência simulada</div><div class="jc-value" id="jc-bpm">—</div><div class="jc-label">BPM</div></div>
      <div class="jc-card"><div class="jc-label">Intervalo R–R</div><div class="jc-value" id="jc-rr">—</div><div class="jc-label">ms</div></div>
      <div class="jc-card"><div class="jc-label">Última leitura</div><div class="jc-value" id="jc-adc">—</div><div class="jc-label">ADC / 1023</div></div>
    </div>
    <div class="jc-row" style="justify-content:space-between">
      <span id="jc-mode">Modo: aguardando</span><span id="jc-leads">LO+: — | LO−: —</span>
    </div>
    <div id="jc-plot" class="jc-plot"></div>
    <div class="jc-foot" id="jc-info">Janela de 8 s • 250 amostras/s • Valores ADC, não mV.
      Simulação sintética: não representa ECG clínico. Não conectar eletrodos a pessoas nesta montagem USB de bancada.</div>
  `;
  host.appendChild(root);
  const el = id => root.querySelector('#' + id);
  const plot = el('jc-plot');
  const MAX_POINTS = 2200, WIN_MS = 8000;
  let samples = [], records = [], rrHistory = [], lastPeak = null, armed = true;
  let prevAdc = null, port = null, reader = null, readTask = null, stopping = false;
  let demoTimer = null, demoStart = 0, lastDraw = 0, timerDraw = null;
  let mode = null, ready = false;

  function labelState(message, status='') {
    el('jc-state').innerHTML = `<i class="jc-dot ${status}"></i>${message}`;
  }
  function resetData() {
    samples = []; records = []; rrHistory = []; lastPeak = null; armed = true; prevAdc = null;
    el('jc-bpm').textContent = '—'; el('jc-rr').textContent = '—'; el('jc-adc').textContent = '—';
    render();
  }
  function setMode(m) {
    if (mode !== m) {
      mode = m;
      el('jc-mode').textContent = m === 1 ? 'Modo: ECG sintético' : 'Modo: leitura AD8232 (sem validação clínica)';
      el('jc-bpm').textContent = '—'; el('jc-rr').textContent = '—';
      lastPeak = null; rrHistory = []; armed = true; prevAdc = null;
      el('jc-info').textContent = m === 1
        ? 'SIMULADO: P–QRS–T artificial; BPM calculado entre picos R (~66,7 BPM esperados). Não usar como ECG clínico.'
        : 'AD8232: tensão de saída convertida em contagens ADC. Sem análise clínica ou BPM automático neste modo. Não conectar eletrodos a pessoas nesta montagem USB de bancada.';
    }
  }
  // Discriminador de pico R apenas para o pulso sintético do sketch, centro próximo de ADC 590.
  function detectPeak(ms, adc) {
    if (mode !== 1) return;
    if (adc < 390) armed = true; // rearme após voltar à linha de base
    if (armed && adc > 470 && (lastPeak === null || ms-lastPeak > 450)) {
      armed = false;
      if (lastPeak !== null) {
        const dt = ms-lastPeak;
        if (dt >= 450 && dt <= 2000) {
          rrHistory.push(dt); if (rrHistory.length > 5) rrHistory.shift();
          const mean = rrHistory.reduce((a,b)=>a+b,0)/rrHistory.length;
          el('jc-rr').textContent = mean.toFixed(0);
          el('jc-bpm').textContent = (60000/mean).toFixed(1);
        }
      }
      lastPeak = ms;
    }
  }
  function ingest(line) {
    line = line.trim();
    if (!line || line.startsWith('#')) return;
    const cols = line.split(',');
    if (cols.length < 5) return;
    const [ms, adc, loP, loM, m] = cols.map(s=>Number(s.trim()));
    if (![ms,adc,loP,loM,m].every(Number.isFinite) || adc < 0 || adc > 1023 || (m!==0 && m!==1)) return;
    setMode(m);
    el('jc-adc').textContent = String(Math.round(adc));
    el('jc-leads').textContent = `LO+: ${loP} | LO−: ${loM}`;
    samples.push({ms,adc});
    if (samples.length > MAX_POINTS) samples.splice(0,samples.length - MAX_POINTS);
    records.push([ms,adc,loP,loM,m]);
    if (records.length > 60000) records.splice(0,records.length - 60000);
    detectPeak(ms, adc);
  }
  const layout = {
    margin:{l:58,r:18,t:28,b:44},paper_bgcolor:'#fff',plot_bgcolor:'#fbfcfd',
    xaxis:{title:{text:'Tempo (s)',font:{size:11}},gridcolor:'#e5ebee',zeroline:false,range:[0,8]},
    yaxis:{title:{text:'ADC',font:{size:11}},gridcolor:'#e5ebee',zeroline:false,range:[200,650]},
    showlegend:false,hovermode:'closest',font:{family:'Arial, sans-serif',size:11,color:'#415865'},
    uirevision:'jscardio'
  };
  function render() {
    if (stopping) return;
    const last = samples.length ? samples[samples.length-1].ms : 0;
    const min = Math.max(0,last-WIN_MS);
    const visible = samples.filter(p=>p.ms>=min);
    const x=visible.map(p=>p.ms/1000), y=visible.map(p=>p.adc);
    const low = y.length ? Math.min(...y) : 200;
    const high = y.length ? Math.max(...y) : 650;
    const ymin = Math.max(0,Math.floor((low-45)/25)*25), ymax=Math.min(1023,Math.ceil((high+45)/25)*25);
    Plotly.react(plot,[{x,y,type:'scattergl',mode:'lines',line:{color:'#cc3151',width:2.1},
      name:'ECG',hovertemplate:'t=%{x:.3f} s<br>ADC=%{y}<extra></extra>'}],
      {...layout,xaxis:{...layout.xaxis,range:[Math.max(0,last/1000-8),Math.max(8,last/1000)]},
       yaxis:{...layout.yaxis,range:[ymin,ymax>ymin?ymax:ymin+100]}},
      {responsive:true,displaylogo:false,modeBarButtonsToRemove:['lasso2d','select2d']}
    ).then(()=>{ready=true;}).catch(()=>{});
  }
  function startRenderLoop() {
    if (timerDraw) clearInterval(timerDraw);
    timerDraw=setInterval(()=>{if (!stopping && samples.length) render();},120);
  }
  async function stopSerial() {
    const r=reader; reader=null;
    if (r) { try { await r.cancel(); } catch (_) {} }
    if (readTask) { try { await readTask; } catch (_) {} }
    readTask=null;
    if (port) { try { await port.close(); } catch (_) {} port=null; }
    el('jc-connect').disabled=false;el('jc-disconnect').disabled=true;
    if (!stopping) labelState('Desconectado');
  }
  function stopDemo() {
    if (demoTimer) {clearInterval(demoTimer); demoTimer=null;}
    el('jc-demo').textContent='Demo sem Arduino';
  }
  async function connect() {
    if (!navigator.serial) { labelState('WebSerial indisponível','err'); alert('Use Chrome/Edge em HTTPS ou localhost: este navegador não expõe Web Serial. A demo local funciona mesmo assim.'); return; }
    stopDemo();
    if (port) await stopSerial();
    try {
      port = await navigator.serial.requestPort();
      await port.open({baudRate:115200});
      reader=port.readable.getReader();
      el('jc-connect').disabled=true;el('jc-disconnect').disabled=false;
      labelState('Nano conectado','on');
      let buffer='';
      const currentReader=reader;
      readTask=(async()=>{
        const decoder=new TextDecoder();
        try {
          while (true) {
            const {value,done}=await currentReader.read();
            if (done) break;
            buffer+=decoder.decode(value,{stream:true});
            let pos;
            while((pos=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,pos);buffer=buffer.slice(pos+1);ingest(line);}
            if(buffer.length>1024) buffer='';
          }
        } catch(e) { if(!stopping) labelState('Leitura interrompida','err'); }
        finally { try {currentReader.releaseLock();} catch (_){} }
      })();
    } catch(e) {
      labelState('Falha na conexão','err');
      el('jc-connect').disabled=false;
      el('jc-disconnect').disabled=true;
      if(port && !reader){try{await port.close();}catch(_){}port=null;}
      if(e.name!=='NotFoundError') alert('JSCardio: '+e.message);
    }
  }
  // Gera exatamente o mesmo modelo numérico (P, Q, R, S, T) do sketch para demo offline.
  function simulatedADC(ms) {
    const phase = Math.floor(ms)%900;
    const pulses=[[135,50,16],[310,14,-45],[330,12,250],[354,18,-75],[560,110,42]];
    let result=340;
    for (const [center,width,amp] of pulses){const d=Math.abs(phase-center);if(d<width)result+=Math.trunc(amp*(width-d)/width);}
    return Math.min(1023,Math.max(0,result));
  }
  async function toggleDemo() {
    if(demoTimer){stopDemo();labelState('Demo pausada');return;}
    if(port)await stopSerial();
    resetData(); mode=null;
    demoStart=performance.now();let idx=0;
    demoTimer=setInterval(()=>{
      const target=Math.floor((performance.now()-demoStart)/4);
      const n=Math.min(100,target-idx);
      for(let k=0;k<n;k++){const ms=idx*4;ingest(`${ms},${simulatedADC(ms)},0,0,1`);idx++;}
    },40);
    el('jc-demo').textContent='Pausar demo';labelState('Demo local ativa','on');
  }
  function exportCSV() {
    if(!records.length){alert('JSCardio: nenhum dado para exportar.');return;}
    const csv='ms,adc,loPlus,loMinus,modo\n'+records.map(r=>r.join(',')).join('\n')+'\n';
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='JSCardio_dados.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  el('jc-connect').addEventListener('click',connect);
  el('jc-disconnect').addEventListener('click',stopSerial);
  el('jc-demo').addEventListener('click',toggleDemo);
  el('jc-clear').addEventListener('click',resetData);
  el('jc-csv').addEventListener('click',exportCSV);
  window.__JSCardioStop = async()=>{
    stopping=true; stopDemo(); if(timerDraw){clearInterval(timerDraw);timerDraw=null;}
    await stopSerial(); style.remove();
  };
  await Plotly.newPlot(plot,[{x:[],y:[],mode:'lines',type:'scattergl',line:{color:'#cc3151',width:2}}],layout,
    {responsive:true,displaylogo:false});
  startRenderLoop();
})();
