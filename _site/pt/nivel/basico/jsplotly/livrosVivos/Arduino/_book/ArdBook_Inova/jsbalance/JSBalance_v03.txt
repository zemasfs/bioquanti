/* JSBalance v03 — Nano + HX711 | painel no #grafico, ao lado do Ace.
   Sketch INALTERADO: Serial 115200; ms,raw.
   Calibracao: tara + massa conhecida OU dois pontos quaisquer.
   Ao substituir um script antigo que deixou a serial aberta, recarregue
   a pagina uma vez antes de conectar novamente.
*/
(async function () {
  'use strict';
  if (typeof window.encerrarJSBalance === 'function') {
    try { await window.encerrarJSBalance(); } catch (e) { console.warn('Encerramento anterior:', e); }
  }
  const area = document.getElementById('grafico');
  if (!area || typeof Plotly === 'undefined') {
    console.error('JSBalance: #grafico ou Plotly indisponivel.'); return;
  }
  try { Plotly.purge(area); } catch (_) {}
  area.innerHTML = `
  <div id="jbPainel" style="font:12px Arial,sans-serif;width:100%;box-sizing:border-box;padding:8px;color:#293e50;overflow:hidden">
    <h3 style="font-size:17px;text-align:center;margin:3px 0 9px;color:#3e5265">⚖ JSBalance — Massa e força (HX711)</h3>
    <div style="display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;margin-bottom:7px">
      <button id="jbConectar">Conectar Arduino</button><button id="jbTara">Tara</button><button id="jbCalibrar">Calibrar (tara + massa)</button>
      <label>Massa padrão (g): <input id="jbPadrao" type="number" value="23" step="any" style="width:65px"></label>
      <button id="jbLimpar">Limpar</button><button id="jbCSV">CSV</button>
    </div>
    <details style="margin:4px 0 7px;border:1px solid #d4dce5;border-radius:6px;padding:5px 8px;background:#f5f8fb">
      <summary style="font-weight:bold;cursor:pointer">Calibração alternativa: dois pontos</summary>
      <div style="display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin-top:8px">
        <label>Massa 1 (g): <input id="jbM1" type="number" value="0" step="any" style="width:58px"></label>
        <button id="jbP1">Capturar ponto 1</button><span id="jbInfo1">—</span>
      </div>
      <div style="display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin-top:5px">
        <label>Massa 2 (g): <input id="jbM2" type="number" value="23" step="any" style="width:58px"></label>
        <button id="jbP2">Capturar ponto 2</button><span id="jbInfo2">—</span>
        <button id="jbAplicar2">Aplicar 2 pontos</button>
      </div>
    </details>
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px">
      <span id="jbStatus" style="color:#a33">● Desconectado</span>
      <label>g (m/s²): <input id="jbGravidade" type="number" value="9.80665" min="0.01" step="any" style="width:78px"></label>
    </div>
    <div style="display:flex;gap:7px;flex-wrap:wrap;padding:7px;background:#f2f6fa;border-radius:7px;border:1px solid #d8e0e8;margin-bottom:6px">
      <div style="text-align:center;flex:1;min-width:90px"><div style="color:#607489">Massa</div><div id="jbMassa" style="font-size:23px;color:#187bb2;font-weight:bold">---</div><small>g</small></div>
      <div style="text-align:center;flex:1;min-width:90px"><div style="color:#607489">Força</div><div id="jbForca" style="font-size:23px;color:#bd6125;font-weight:bold">---</div><small>N</small></div>
      <div style="text-align:center;flex:1;min-width:90px"><div style="color:#607489">HX711</div><div id="jbBruta" style="font-size:20px;color:#34677e;font-weight:bold">---</div><small>contagens</small></div>
    </div>
    <div id="jbGrafico" style="width:100%;height:285px;min-width:0"></div>
    <div id="jbInfo" style="text-align:center;color:#607489;margin-top:3px">Conecte o Nano a 115200 baud. Com leitura ativa, faça a tara e calibre.</div>
  </div>`;

  const $ = id => area.querySelector('#' + id);
  const graph = $('jbGrafico');
  let port = null, reader = null, connected = false, opening = false, active = true;
  let serialBuffer = '', raw = null, millis = null, zero = null, slope = null;
  let points = [], history = [], firstMs = null, lastMs = null, lastDraw = -Infinity;
  let p1 = null, p2 = null, plotReady = false, serialLines = 0;
  const maxPoints = 1500;
  const cfg = {responsive:true, displaylogo:false};

  function status(message, good = connected) {
    if (!active) return;
    $('jbStatus').textContent = '● ' + message;
    $('jbStatus').style.color = good ? '#198754' : '#a33';
  }
  function gvalue() {
    const v = Number($('jbGravidade').value);
    return Number.isFinite(v) && v > 0 ? v : 9.80665;
  }
  function mass(r) { return slope === null || zero === null ? null : (r - zero)/slope; }
  function refresh() {
    const m = raw === null ? null : mass(raw);
    $('jbBruta').textContent = raw === null ? '---' : String(Math.round(raw));
    $('jbMassa').textContent = m === null ? '---' : m.toFixed(2);
    $('jbForca').textContent = m === null ? '---' : (m*gvalue()/1000).toFixed(4);
  }
  function traces() {
    const valid = points.filter(p => p.m !== null);
    return [
      {x:valid.map(p=>p.t), y:valid.map(p=>p.m), type:'scatter', mode:'lines+markers',name:'Massa (g)',line:{color:'#187bb2',width:2},marker:{size:3},hovertemplate:'%{x:.2f} s<br>%{y:.3f} g<extra></extra>'},
      {x:valid.map(p=>p.t), y:valid.map(p=>p.m*gvalue()/1000), type:'scatter', mode:'lines+markers',name:'Força (N)',yaxis:'y2',line:{color:'#cb702c',width:2},marker:{size:3},hovertemplate:'%{x:.2f} s<br>%{y:.5f} N<extra></extra>'}
    ];
  }
  function layout() {return {
    margin:{t:32,r:55,b:45,l:55},showlegend:true,
    legend:{orientation:'h',x:0.5,xanchor:'center',y:1.17,yanchor:'top',font:{size:10}},
    xaxis:{title:'Tempo (s)',automargin:true},
    yaxis:{title:'Massa (g)',zeroline:true,automargin:true},
    yaxis2:{title:'Força (N)',overlaying:'y',side:'right',showgrid:false,automargin:true},
    paper_bgcolor:'#fff',plot_bgcolor:'#f8fbfe',uirevision:'JSBalance-v03'
  };}
  function plot() {
    if (!active || !plotReady) return;
    Plotly.react(graph,traces(),layout(),cfg).catch(e=>console.error('JSBalance gráfico:',e));
  }
  Plotly.newPlot(graph,traces(),layout(),cfg)
    .then(()=>{plotReady=true;plot();})
    .catch(e=>console.error('JSBalance inicialização:',e));
  function clearData() { points=[];firstMs=null;lastMs=null;lastDraw=-Infinity;plot(); }
  function onSample(ms,r) {
    if (!active || !connected || !Number.isFinite(ms) || !Number.isFinite(r) || ms < 0) return;
    if (lastMs !== null && ms < lastMs-1000) clearData();
    else if (lastMs !== null && ms <= lastMs) return;
    lastMs=ms;millis=ms;raw=r;
    history.push(r); if(history.length>20)history.shift();
    if(firstMs===null)firstMs=ms;
    points.push({t:(ms-firstMs)/1000,raw:r,m:mass(r)});
    if(points.length>maxPoints)points.shift();
    refresh();
    if(ms-lastDraw >= 200){lastDraw=ms;plot();}
    if(serialLines===1)status('Conectado — recebendo dados do HX711');
  }
  function parseLine(line) {
    const parts=line.trim().split(/[;,\s]+/);
    if(parts.length!==2)return;
    const t=Number(parts[0]),r=Number(parts[1]);
    if(Number.isFinite(t)&&Number.isFinite(r)) {serialLines++;onSample(t,r);}
  }
  async function disconnect() {
    connected=false;
    if(reader){try{await reader.cancel();}catch(_){}}
  }
  async function connect() {
    if(opening || connected) return;
    if(!('serial' in navigator))return status('Web Serial indisponível: Chrome/Edge em HTTPS ou localhost',false);
    opening=true;serialLines=0;
    try {
      status('Selecione a porta do Arduino...',false);
      port=await navigator.serial.requestPort();
      status('Abrindo porta a 115200 baud...',false);
      await port.open({baudRate:115200});
      reader=port.readable.getReader();
      serialBuffer='';history=[];lastMs=null;connected=true;
      $('jbConectar').textContent='Desconectar Arduino';
      status('Porta aberta — aguardando dados do HX711');
      const dec=new TextDecoder();
      while(connected && active) {
        const {value,done}=await reader.read();
        if(done)break;
        serialBuffer+=dec.decode(value,{stream:true});
        const lines=serialBuffer.split(/\r?\n/);
        serialBuffer=lines.pop()||'';
        if(serialBuffer.length>2000)serialBuffer='';
        for(const line of lines)parseLine(line);
      }
    } catch(e) {
      if(e.name==='NotFoundError')status('Seleção de porta cancelada',false);
      else {
        console.error('JSBalance serial:',e);
        status('Erro serial: '+e.message+' (feche Monitor Serial e recarregue a página)',false);
        alert('JSBalance: '+e.message+'\n\nSe a porta estiver ocupada, feche o Monitor Serial/Plotter da IDE e recarregue a página.');
      }
    } finally {
      connected=false;
      if(reader){try{reader.releaseLock();}catch(_){}reader=null;}
      if(port){try{await port.close();}catch(e){console.warn('JSBalance fechamento:',e);}port=null;}
      opening=false;
      if(active){$('jbConectar').textContent='Conectar Arduino';
        if(!$('jbStatus').textContent.includes('Erro serial'))status('Desconectado',false);}
    }
  }
  function meanReading(){
    if(!connected || history.length<3){status('Aguarde ao menos 3 leituras reais do HX711',false);return null;}
    return history.reduce((a,b)=>a+b,0)/history.length;
  }
  function calibrate(r1,m1,r2,m2,label){
    if(!Number.isFinite(r1)||!Number.isFinite(r2)||!Number.isFinite(m1)||!Number.isFinite(m2)||m1===m2||Math.abs(r2-r1)<1){
      status('Pontos inválidos: use duas massas diferentes e leituras distintas',false);return;
    }
    slope=(r2-r1)/(m2-m1); // contagens por grama, pode ser negativo
    zero=r1-slope*m1;    // leitura bruta correspondente a 0 g
    clearData();refresh();
    status(label+': '+slope.toFixed(3)+' contagens/g');
    $('jbInfo').textContent='Equação: massa (g) = (leitura − '+zero.toFixed(1)+') / ('+slope.toFixed(3)+')';
  }
  $('jbConectar').onclick=()=>connected?disconnect():connect();
  $('jbTara').onclick=()=>{const r=meanReading();if(r===null)return;
    zero=r;slope=null;clearData();refresh();status('Tara registrada — coloque a massa padrão e calibre');};
  $('jbCalibrar').onclick=()=>{const r=meanReading();if(r===null)return;
    const m=Number($('jbPadrao').value);
    if(zero===null||!(m>0)){status('Primeiro faça tara sem carga e informe uma massa > 0',false);return;}
    calibrate(zero,0,r,m,'Calibração por tara');};
  $('jbP1').onclick=()=>{const r=meanReading();if(r===null)return;
    const m=Number($('jbM1').value);if(!Number.isFinite(m))return status('Massa 1 inválida',false);
    p1={m,r};$('jbInfo1').textContent=m+' g → '+r.toFixed(1)+' contagens';status('Ponto 1 capturado');};
  $('jbP2').onclick=()=>{const r=meanReading();if(r===null)return;
    const m=Number($('jbM2').value);if(!Number.isFinite(m))return status('Massa 2 inválida',false);
    p2={m,r};$('jbInfo2').textContent=m+' g → '+r.toFixed(1)+' contagens';status('Ponto 2 capturado');};
  $('jbAplicar2').onclick=()=>{if(!p1||!p2)return status('Capture os dois pontos primeiro',false);
    calibrate(p1.r,p1.m,p2.r,p2.m,'Calibração por 2 pontos');};
  $('jbLimpar').onclick=()=>{clearData();status('Gráfico limpo — calibração mantida');};
  $('jbGravidade').onchange=()=>{refresh();plot();};
  $('jbCSV').onclick=()=>{if(!points.length)return status('Não há dados para exportar',false);
    const csv='tempo_s,raw,massa_g,forca_N\n'+points.map(p=>
      [p.t.toFixed(3),p.raw,p.m===null?'':p.m.toFixed(4),p.m===null?'':(p.m*gvalue()/1000).toFixed(6)].join(',')).join('\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='JSBalance.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  window.encerrarJSBalance=async()=>{active=false;await disconnect();if(plotReady)try{Plotly.purge(graph);}catch(_){}};
})();
