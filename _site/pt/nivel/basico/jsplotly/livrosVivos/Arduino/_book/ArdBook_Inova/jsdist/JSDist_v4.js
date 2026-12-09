// ArdBook — Capitulo 3 — JSDist v4
// Nano + HC-SR04: TRIG D9, ECHO D10, 115200 baud
// Mantem ecrã e Ace lado a lado; sem dashboard extra.
(function () {
  'use strict';
  const plot = document.getElementById('grafico');
  if (!plot || !window.Plotly) { alert('Ecrã #grafico/Plotly não encontrado.'); return; }
  if (window.JSDist?.stop) window.JSDist.stop();
  window.JSDistResize?.disconnect();
  document.getElementById('jsdist-bar')?.remove();
  document.getElementById('jsdist-style')?.remove();
  // Restaurar a estrutura quando o script e executado novamente.
  const oldWrap = document.getElementById('jsdist-wrap');
  if (oldWrap && oldWrap.contains(plot)) {
    oldWrap.parentNode.insertBefore(plot, oldWrap);
    oldWrap.remove();
  }

  const css = document.createElement('style');
  css.id = 'jsdist-style';
  css.textContent = `
    #jsdist-wrap { box-sizing:border-box; display:flex; flex-direction:column;
      flex:1 1 0; min-width:0; max-width:100%; width:100%; overflow:hidden; }
    #jsdist-wrap #grafico { box-sizing:border-box; width:100% !important;
      max-width:100% !important; min-width:0 !important; }
    #jsdist-bar { box-sizing:border-box; width:100%; max-width:100%; font:12px Arial,sans-serif;
      display:flex; flex-wrap:wrap; align-items:center; gap:6px; padding:7px;
      background:#f3f7fc; border:1px solid #dbe4ef; border-radius:7px; margin-bottom:6px; }
    #jsdist-bar * { box-sizing:border-box; }
    #jsdist-bar button { border:0; border-radius:5px; padding:6px 8px;
      background:#1762a6; color:white; cursor:pointer; }
    #jsdist-bar button:disabled { opacity:.5; cursor:default; }
    #jsdist-bar input { width:58px; min-width:0; padding:5px 3px;
      border:1px solid #bdc9d6; border-radius:4px; }
    #jsdist-bar .value { font-size:19px; font-weight:bold; color:#155fa4; }
    #jsdist-bar .meta { font-size:11px; color:#526376; }
    #grafico { box-sizing:border-box; max-width:100% !important; min-width:0 !important; }
  `;
  document.head.appendChild(css);

  const bar = document.createElement('div');
  bar.id = 'jsdist-bar';
  bar.innerHTML = `
    <button id="jd-connect">Conectar</button>
    <button id="jd-disconnect" disabled>Desconectar</button>
    <span id="jd-status" class="meta">● Desconectado</span>
    <span class="value" id="jd-value">— cm</span>
    <span class="meta">Régua (cm):</span>
    <input id="jd-r1" type="number" step="any" value="10">
    <button id="jd-p1">Ponto 1</button>
    <input id="jd-r2" type="number" step="any" value="30">
    <button id="jd-p2">Ponto 2</button>
    <button id="jd-reset">Zerar</button>
    <span id="jd-eq" class="meta">Sem calibração</span>
    <span id="jd-serial" class="meta" style="flex-basis:100%;overflow-wrap:anywhere">Serial: aguardando dados</span>`;
  // FUNDAMENTAL: nao inserir a barra como irma do grafico num flex horizontal.
  // Envolve o grafico e empilha barra + plot no MESMO espaco.
  const wrap = document.createElement('div');
  wrap.id = 'jsdist-wrap';
  const originalParent = plot.parentElement;
  originalParent.insertBefore(wrap, plot);
  wrap.appendChild(bar);
  wrap.appendChild(plot);
  const $ = id => document.getElementById(id);
  let port = null, reader = null, running = false, buffer = '';
  let last = NaN, start = null, points = [null, null], a = 1, b = 0;
  let updating = false, chartReady = false, session = 0;
  const x = [], y = [], yc = [];

  const traces = () => [
    { x, y, type:'scatter', mode:'lines+markers', name:'Bruta', line:{color:'#2563eb',width:2} },
    { x, y:yc, type:'scatter', mode:'lines+markers', name:'Calibrada',
      line:{color:'#ea580c',width:2,dash:'dot'}, visible:points.every(Boolean)?true:'legendonly' }
  ];

  function plotWidth() {
    // A largura e determinada somente pelo contêiner esquerdo.
    // Nunca usar a largura do pai horizontal ou o x do Ace.
    return Math.max(1, Math.floor(wrap.clientWidth || 500));
  }

  const layout = {
    title:{text:'JSDist — distância × tempo',font:{size:15}},
    autosize:false, height:390, width:plotWidth(),
    margin:{l:56,r:14,t:50,b:58},
    xaxis:{title:'Tempo (s)',automargin:true},
    yaxis:{title:'Distância (cm)',rangemode:'tozero',automargin:true},
    showlegend:true, legend:{orientation:'h',x:0,y:1.12},
    paper_bgcolor:'#fff', plot_bgcolor:'#fff'
  };

  function draw() {
    updating = false;
    const w = plotWidth();
    plot.style.width = '100%';
    plot.style.maxWidth = '100%';
    layout.width = w;
    const job = chartReady ? Plotly.react(plot,traces(),layout,{responsive:false,displaylogo:false})
                           : Plotly.newPlot(plot,traces(),layout,{responsive:false,displaylogo:false});
    chartReady = true;
    Promise.resolve(job).catch(e => console.warn('JSDist Plotly:', e));
  }
  function refresh() {
    if (!updating) { updating = true; requestAnimationFrame(draw); }
  }

  function onLine(line) {
    line = line.trim();
    if (!line) return;
    $('jd-serial').textContent = 'Serial: ' + line.slice(0,110);
    if (/sem eco/i.test(line)) { $('jd-value').textContent = 'Sem eco'; return; }
    // Sketch original: "Echo: 988 us   Distancia: 16.9 cm"
    const m = line.match(/dist[aâ]ncia\s*:\s*(-?\d+(?:[.,]\d+)?)/i);
    let d = m ? Number(m[1].replace(',','.')) : NaN;
    // Outras saídas didáticas: CSV tempo,eco,distancia OU número isolado.
    if (!Number.isFinite(d)) {
      const csv = line.match(/^\s*\d+\s*[,;]\s*\d+\s*[,;]\s*(-?\d+(?:\.\d+)?)\s*$/);
      if (csv) d = Number(csv[1]);
      else if (/^\d+(?:[.,]\d+)?$/.test(line)) d = Number(line.replace(',','.'));
    }
    if (!Number.isFinite(d) || d <= 0 || d > 500) return;
    last = d;
    const now = performance.now();
    if (start === null) start = now;
    x.push((now-start)/1000); y.push(d); yc.push(a*d+b);
    if (x.length > 300) { x.shift(); y.shift(); yc.shift(); }
    $('jd-value').textContent = (a*d+b).toFixed(1) + ' cm';
    refresh();
  }

  async function connect() {
    if (!navigator.serial) { alert('Web Serial requer Chrome/Edge e HTTPS ou localhost.'); return; }
    const token = ++session;
    try {
      port = await navigator.serial.requestPort();
      if (token !== session) return;
      await port.open({baudRate:115200});
      running = true; buffer = '';
      $('jd-connect').disabled = true;
      $('jd-disconnect').disabled = false;
      $('jd-status').textContent = '● Conectado';
      $('jd-status').style.color = '#16803c';
      $('jd-serial').textContent = 'Serial: esperando mensagem do Arduino...';
      reader = port.readable.getReader();
      const decoder = new TextDecoder();
      while (running && token === session) {
        const {value,done} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value || new Uint8Array(),{stream:true});
        const lines = buffer.split(/\r\n|\n|\r/);
        buffer = lines.pop() || '';
        for (const line of lines) onLine(line);
      }
    } catch (e) {
      $('jd-serial').textContent = 'Serial: ' + e.message;
      console.error('JSDist serial:',e);
    } finally {
      if (token === session) await stop();
    }
  }

  async function stop() {
    running = false; ++session;
    const r = reader; reader = null;
    try { if (r) await r.cancel(); } catch (_) {}
    try { if (r) r.releaseLock(); } catch (_) {}
    const p = port; port = null;
    try { if (p) await p.close(); } catch (_) {}
    $('jd-connect').disabled = false;
    $('jd-disconnect').disabled = true;
    $('jd-status').textContent = '● Desconectado';
    $('jd-status').style.color = '#526376';
  }

  function capture(i) {
    const reference = Number($('jd-r'+(i+1)).value);
    if (!Number.isFinite(last) || !Number.isFinite(reference) || reference <= 0) {
      alert('Aguarde uma leitura válida e informe a distância da régua.'); return;
    }
    points[i] = { measured:last, real:reference };
    if (points.every(Boolean)) {
      const delta = points[1].measured - points[0].measured;
      if (Math.abs(delta) < .1) {
        points[i] = null; alert('As leituras estão muito próximas. Afaste o objeto.'); return;
      }
      const slope = (points[1].real-points[0].real)/delta;
      if (slope <= 0) {
        points[i] = null; alert('Confira a ordem das distâncias.'); return;
      }
      a = slope; b = points[0].real-a*points[0].measured;
      for (let j=0;j<y.length;j++) yc[j]=a*y[j]+b;
      $('jd-eq').textContent = `d = ${a.toFixed(3)} × bruta ${b<0?'−':'+'} ${Math.abs(b).toFixed(2)} cm`;
      $('jd-value').textContent = (a*last+b).toFixed(1)+' cm';
      refresh();
    } else $('jd-eq').textContent = `Ponto ${i+1} registrado`;
  }
  $('jd-connect').onclick = connect;
  $('jd-disconnect').onclick = stop;
  $('jd-p1').onclick = () => capture(0);
  $('jd-p2').onclick = () => capture(1);
  $('jd-reset').onclick = () => {
    points=[null,null]; a=1; b=0;
    for(let i=0;i<y.length;i++) yc[i]=y[i];
    $('jd-eq').textContent = 'Sem calibração';
    if (Number.isFinite(last)) $('jd-value').textContent=last.toFixed(1)+' cm';
    refresh();
  };
  window.addEventListener('resize',refresh);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(refresh);
    ro.observe(wrap);
    window.JSDistResize = ro;
  }
  window.JSDist={stop};
  draw();
})();
