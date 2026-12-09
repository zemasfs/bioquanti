// JSServo — Arduino Nano + SG90 — JSPlotly / Web Serial
// Cole no editor Ace do JSPlotly e clique em Adicionar.
(async function () {
  const old = document.getElementById('jsservo-panel');
  if (old) old.remove();
  const host = document.createElement('section');
  host.id = 'jsservo-panel';
  host.style.cssText = 'position:relative;box-sizing:border-box;width:100%;max-width:760px;margin:8px auto;padding:12px;border:1px solid #9bb3ce;border-radius:10px;background:#f6f9ff;color:#123;font:14px Arial;z-index:1';
  host.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><b style="font-size:19px;color:#124b91">JSServo · SG90</b><span id="sv-status">● Desconectado</span></div>
    <div style="display:flex;gap:7px;flex-wrap:wrap;margin:10px 0"><button id="sv-connect">Conectar</button><button id="sv-disconnect" disabled>Desconectar</button><button id="sv-clear">Limpar</button></div>
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><label for="sv-angle">Posição: <strong id="sv-value">90°</strong></label><input id="sv-angle" type="range" min="0" max="180" value="90" style="flex:1;min-width:160px"><button id="sv-send">Enviar</button></div>
    <div style="display:flex;gap:7px;flex-wrap:wrap;margin:10px 0"><button data-angle="0">0°</button><button data-angle="45">45°</button><button data-angle="90">90°</button><button data-angle="135">135°</button><button data-angle="180">180°</button></div>
    <div id="sv-plot" style="width:100%;height:285px"></div><small>Gráfico: posição comandada e confirmada pelo Arduino (não é medição do eixo).</small>`;
  const aceEl = document.querySelector('.ace_editor');
  const parent = aceEl?.parentElement?.parentElement;
  // Evita painéis flutuantes sobre o Ace: usa região de conteúdo do aplicativo.
  const candidates = [...document.querySelectorAll('main, #output, #resultado, #preview, .output, .preview, #plot, #grafico')].filter(e => e !== host && !e.contains(aceEl));
  const target = candidates.find(e => e.offsetWidth > 350) || document.body;
  target.appendChild(host);
  if (target === document.body) { host.style.margin = '12px auto'; }
  const $ = id => host.querySelector('#'+id);
  const styleButtons = host.querySelectorAll('button');
  styleButtons.forEach(b => b.style.cssText='padding:7px 11px;border:1px solid #8aaed0;border-radius:7px;background:#e3efff;color:#143b6b;cursor:pointer');
  let port, reader, writer, running=false, xs=[], ys=[];
  const status = s => $('sv-status').textContent=s;
  const plot = () => {
    if (!window.Plotly) { $('sv-plot').textContent='Plotly não encontrado nesta página.'; return; }
    Plotly.react($('sv-plot'), [{x:xs,y:ys,mode:'lines+markers',name:'Ângulo comandado',line:{color:'#1767bf',shape:'hv'}}],
      {margin:{l:52,r:15,t:15,b:45},xaxis:{title:'Tempo (s)'},yaxis:{title:'Ângulo (°)',range:[-5,185]},paper_bgcolor:'#f6f9ff',plot_bgcolor:'#fff',showlegend:false},
      {responsive:true,displaylogo:false});
  };
  plot();
  async function send(a) {
    a = Math.max(0,Math.min(180,Math.round(Number(a))));
    $('sv-angle').value=a; $('sv-value').textContent=a+'°';
    if (!writer) { status('● Conecte para enviar'); return; }
    try { await writer.write(new TextEncoder().encode('S,'+a+'\n')); }
    catch(e) {status('Erro ao enviar: '+e.message);}
  }
  $('sv-angle').addEventListener('input', e => $('sv-value').textContent=e.target.value+'°');
  $('sv-angle').addEventListener('change', e => send(e.target.value));
  $('sv-send').onclick=()=>send($('sv-angle').value);
  host.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>send(b.dataset.angle));
  $('sv-clear').onclick=()=>{xs=[];ys=[];plot();};
  async function disconnect() {
    running=false;
    try {await reader?.cancel();} catch(e){}
    try {reader?.releaseLock();} catch(e){}
    reader=null;
    try {writer?.releaseLock();} catch(e){}
    writer=null;
    try {await port?.close();} catch(e){}
    port=null; $('sv-connect').disabled=false; $('sv-disconnect').disabled=true; status('● Desconectado');
  }
  $('sv-disconnect').onclick=disconnect;
  $('sv-connect').onclick=async()=>{
    if (!('serial' in navigator)) {status('Web Serial requer Chrome/Edge em HTTPS ou localhost');return;}
    try {
      port=await navigator.serial.requestPort(); await port.open({baudRate:115200});
      writer=port.writable.getWriter(); reader=port.readable.getReader(); running=true;
      $('sv-connect').disabled=true; $('sv-disconnect').disabled=false; status('● Conectado');
      const decoder=new TextDecoder(); let buffer='';
      while(running) {
        const {value,done}=await reader.read(); if(done)break;
        buffer+=decoder.decode(value,{stream:true});
        let ix;
        while((ix=buffer.indexOf('\n'))>=0) {
          const line=buffer.slice(0,ix).trim(); buffer=buffer.slice(ix+1);
          const match=line.match(/^(\d+),(\d+)$/);
          if(match) {xs.push(Number(match[1])/1000);ys.push(Number(match[2]));if(xs.length>500){xs.shift();ys.shift();}plot();}
        }
      }
    } catch(e) {status('Erro: '+e.message);}
    finally {await disconnect();}
  };
})();
