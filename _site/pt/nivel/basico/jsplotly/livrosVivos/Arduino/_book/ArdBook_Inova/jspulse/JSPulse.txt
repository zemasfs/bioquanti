/* JSPulse 1.0 — Arduino Nano + MAX30102 + JSPlotly
   Adaptado da geometria do JSLDR: painel somente em #grafico.
   Sketch compatível: Serial 115200, linhas ms,ir,red.
   BPM é estimativa didática por picos do PPG, não uso clínico.
*/
(async function () {
  if (window.encerrarJSPulse) await window.encerrarJSPulse();

  const area = document.getElementById('grafico');
  if (!area || typeof Plotly === 'undefined') {
    console.error('JSPulse: área #grafico ou Plotly indisponível.');
    return;
  }
  try { Plotly.purge(area); } catch (_) {}
  area.innerHTML = `
  <div id="pulsePainel" style="font-family:Arial,sans-serif;width:100%;box-sizing:border-box;padding:8px 10px;color:#27384a">
    <h3 style="text-align:center;margin:3px 0 9px;font-size:18px;color:#3e5265">JSPulse — Fotopletismografia (MAX30102)</h3>
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:7px;margin-bottom:10px">
      <button id="pulseConectar">Conectar Arduino</button>
      <button id="pulseLimpar">Limpar</button>
      <label style="font-size:12px">Canal: <select id="pulseCanal"><option value="ir">Infravermelho (IR)</option><option value="red">Vermelho</option></select></label>
      <span id="pulseStatus" style="font-size:12px;color:#a33">● Desconectado</span>
    </div>
    <div style="display:flex;justify-content:center;align-items:center;gap:22px;flex-wrap:wrap;padding:6px;background:#f4f7fa;border:1px solid #d8e0e8;border-radius:7px">
      <div style="text-align:center"><div style="font-size:11px;color:#647384">Frequência estimada</div><div id="pulseBpm" style="font-weight:bold;font-size:39px;color:#2375a5;line-height:1.1">---</div><div style="font-size:11px;color:#647384">BPM</div></div>
      <div style="text-align:center"><div style="font-size:11px;color:#647384">IR bruto</div><div id="pulseIr" style="font-weight:bold;font-size:19px">---</div><div style="font-size:11px;color:#647384">contagens</div></div>
      <div style="text-align:center"><div style="font-size:11px;color:#647384">Vermelho bruto</div><div id="pulseRed" style="font-weight:bold;font-size:19px">---</div><div style="font-size:11px;color:#647384">contagens</div></div>
    </div>
    <div id="pulseQualidade" style="text-align:center;color:#8a6525;font-size:12px;margin:7px 0 0">Aguardando sensor e dedo...</div>
    <div id="pulseGrafico" style="height:265px;width:100%;min-width:0"></div>
    <div style="font-size:11px;color:#68798b;text-align:center;margin:0 0 2px">Sinal AC = leitura suavizada − linha de base. Escala relativa; não mede SpO₂.</div>
  </div>`;

  const $ = id => document.getElementById(id);
  const botao = $('pulseConectar'), limpar = $('pulseLimpar'), status = $('pulseStatus');
  const canal = $('pulseCanal'), bpmEl = $('pulseBpm'), irEl = $('pulseIr'), redEl = $('pulseRed');
  const qualidade = $('pulseQualidade'), grafico = $('pulseGrafico');
  let porta = null, leitor = null, conectado = false, iniciando = false, ativo = true;
  let inicio = null, mediaDC = null, mediaSuave = null, mediaAnt = null;
  let faseSubindo = false, ultimoPicoMs = null, picos = [], janela = [], dados = [];
  let bpm = null, ultimaAtualizacao = 0, graficoPronto = false, ultimaLeituraMs = null;
  const MAX_PONTOS = 650;

  const pronto = Plotly.newPlot(grafico, [
    { x: [], y: [], mode: 'lines', type: 'scatter', name: 'PPG (AC)', line: { color: '#187bb2', width: 2 } },
    { x: [], y: [], mode: 'markers', type: 'scatter', name: 'Picos detectados', marker: { color: '#d84d4b', size: 7, symbol: 'circle' } }
  ], {
    margin: { t: 12, r: 12, b: 44, l: 60 },
    xaxis: { title: 'Tempo (s)', automargin: true },
    yaxis: { title: 'Sinal PPG (AC, u.a.)', automargin: true, zeroline: true },
    showlegend: false, paper_bgcolor: '#ffffff', plot_bgcolor: '#ffffff'
  }, { responsive: true, displaylogo: false });
  pronto.then(() => { graficoPronto = true; }).catch(console.error);

  function statusConexao() {
    botao.textContent = conectado ? 'Desconectar Arduino' : 'Conectar Arduino';
    status.textContent = conectado ? '● Conectado' : '● Desconectado';
    status.style.color = conectado ? '#198754' : '#a33';
  }
  function resetar() {
    inicio = null; mediaDC = null; mediaSuave = null; mediaAnt = null;
    faseSubindo = false; ultimoPicoMs = null; picos = []; janela = []; dados = [];
    bpm = null; ultimaAtualizacao = 0; ultimaLeituraMs = null;
    bpmEl.textContent = '---'; irEl.textContent = '---'; redEl.textContent = '---';
    qualidade.textContent = 'Aguardando sensor e dedo...';
    if (graficoPronto) Plotly.react(grafico, [
      { x: [], y: [], mode: 'lines', type: 'scatter', line: { color: '#187bb2', width: 2 } },
      { x: [], y: [], mode: 'markers', type: 'scatter', marker: { color: '#d84d4b', size: 7 } }
    ], { margin: { t: 12, r: 12, b: 44, l: 60 }, xaxis: { title: 'Tempo (s)' }, yaxis: { title: 'Sinal PPG (AC, u.a.)' }, showlegend: false }, { responsive: true, displaylogo: false });
  }
  function plotar() {
    if (!graficoPronto || !ativo) return;
    const tipo = canal.value;
    const pontos = dados.map(d => ({ x: d.t, y: tipo === 'ir' ? d.irAC : d.redAC }));
    const marcados = dados.filter(d => d.pico && tipo === 'ir');
    Plotly.react(grafico, [
      { x: pontos.map(p => p.x), y: pontos.map(p => p.y), mode: 'lines', type: 'scatter', line: { color: tipo === 'ir' ? '#187bb2' : '#c44745', width: 2 }, hovertemplate: '%{x:.2f} s<br>%{y:.0f} u.a.<extra></extra>' },
      { x: marcados.map(d => d.t), y: marcados.map(d => d.irAC), mode: 'markers', type: 'scatter', marker: { color: '#e4a32b', size: 7 } }
    ], {
      margin: { t: 12, r: 12, b: 44, l: 60 },
      xaxis: { title: 'Tempo (s)', automargin: true },
      yaxis: { title: 'PPG ' + (tipo === 'ir' ? 'IR' : 'vermelho') + ' (AC, u.a.)', automargin: true, zeroline: true },
      showlegend: false, paper_bgcolor: '#ffffff', plot_bgcolor: '#ffffff'
    }, { responsive: true, displaylogo: false });
  }

  function adicionar(ms, ir, red) {
    if (!ativo || !conectado || ![ms, ir, red].every(Number.isFinite)) return;
    if (ms < 0 || ir < 0 || red < 0) return;
    // Evita misturar registros fora de sequência.
    if (ultimaLeituraMs !== null && ms <= ultimaLeituraMs) {
      if (ms < ultimaLeituraMs - 1000) resetar(); else return;
    }
    ultimaLeituraMs = ms;
    if (inicio === null) inicio = ms;
    const t = (ms - inicio) / 1000;
    irEl.textContent = Math.round(ir).toLocaleString('pt-BR');
    redEl.textContent = Math.round(red).toLocaleString('pt-BR');

    // Filtros recursivos simples (assumindo aproximadamente 50 Hz).
    if (mediaDC === null) mediaDC = ir;
    mediaDC += 0.012 * (ir - mediaDC);
    if (mediaSuave === null) mediaSuave = ir;
    mediaSuave += 0.28 * (ir - mediaSuave);
    const irAC = mediaSuave - mediaDC;
    // Para o canal vermelho, remove-se uma linha de base exponencial própria.
    if (!adicionar.redDC && adicionar.redDC !== 0) adicionar.redDC = red;
    if (!adicionar.redSuave && adicionar.redSuave !== 0) adicionar.redSuave = red;
    adicionar.redDC += 0.012 * (red - adicionar.redDC);
    adicionar.redSuave += 0.28 * (red - adicionar.redSuave);
    const redAC = adicionar.redSuave - adicionar.redDC;

    const contato = ir > 5000; // Limiar inicial didático, dependente do módulo/dedo.
    janela.push({ ms, ac: irAC });
    while (janela.length && ms - janela[0].ms > 4000) janela.shift();
    const amplitudes = janela.map(p => p.ac);
    const amplitude = amplitudes.length ? Math.max(...amplitudes) - Math.min(...amplitudes) : 0;
    const limiar = Math.max(70, amplitude * 0.22);
    let pico = false;
    if (contato && mediaAnt !== null && janela.length > 35) {
      const virou = faseSubindo && irAC < mediaAnt;
      if (virou && mediaAnt > limiar && (ultimoPicoMs === null || ms - ultimoPicoMs > 350)) {
        // Elimina transientes gigantes gerados por introduzir o dedo.
        if (ultimoPicoMs !== null) {
          const dt = ms - ultimoPicoMs;
          if (dt >= 350 && dt <= 1500) {
            picos.push(dt);
            if (picos.length > 5) picos.shift();
            const ordenados = [...picos].sort((a,b) => a-b);
            bpm = 60000 / ordenados[Math.floor(ordenados.length / 2)];
          } else { picos = []; bpm = null; }
        }
        ultimoPicoMs = ms;
        pico = true;
      }
    }
    faseSubindo = mediaAnt !== null && irAC > mediaAnt;
    mediaAnt = irAC;
    if (!contato) { bpm = null; picos = []; ultimoPicoMs = null; }
    if (ultimoPicoMs !== null && ms - ultimoPicoMs > 2500) { bpm = null; picos = []; ultimoPicoMs = null; }

    dados.push({ t, irAC, redAC, pico });
    if (dados.length > MAX_PONTOS) dados.shift();
    bpmEl.textContent = bpm && contato ? Math.round(bpm) : '---';
    qualidade.textContent = !contato ? 'Sinal IR baixo: posicione o dedo sobre o sensor.' :
      (!bpm ? 'Sinal presente. Mantenha o dedo imóvel para detectar os pulsos.' : 'Pulsos detectados — estimativa experimental, não clínica.');
    qualidade.style.color = !contato ? '#a33' : (bpm ? '#177546' : '#8a6525');
    if (ms - ultimaAtualizacao >= 110) { ultimaAtualizacao = ms; plotar(); }
  }
  // Os filtros do vermelho também devem ser reiniciados ao limpar.
  const resetAnterior = resetar;
  resetar = function () { adicionar.redDC = null; adicionar.redSuave = null; resetAnterior(); };

  async function desconectar() {
    conectado = false;
    statusConexao();
    if (leitor) try { await leitor.cancel(); } catch (_) {}
  }
  async function conectar() {
    if (!('serial' in navigator)) { alert('Web Serial exige Chrome/Edge e uma origem segura (HTTPS ou localhost).'); return; }
    if (iniciando || conectado) return;
    iniciando = true;
    try {
      porta = await navigator.serial.requestPort();
      await porta.open({ baudRate: 115200 });
      leitor = porta.readable.getReader();
      resetar(); conectado = true; statusConexao();
      const dec = new TextDecoder(); let buffer = '';
      while (conectado && ativo) {
        const resultado = await leitor.read();
        if (resultado.done) break;
        buffer += dec.decode(resultado.value, { stream: true });
        const linhas = buffer.split(/\r?\n/); buffer = linhas.pop() || '';
        if (buffer.length > 2000) buffer = '';
        for (const linha of linhas) {
          const m = linha.trim().match(/^(\d+)\s*,\s*(\d+)\s*,\s*(\d+)$/);
          if (m) adicionar(Number(m[1]), Number(m[2]), Number(m[3]));
        }
      }
    } catch (erro) {
      if (erro.name !== 'NotFoundError') { console.error(erro); alert('JSPulse: ' + erro.message); }
    } finally {
      conectado = false;
      if (leitor) { try { leitor.releaseLock(); } catch (_) {} leitor = null; }
      if (porta) { try { await porta.close(); } catch (_) {} porta = null; }
      iniciando = false;
      if (ativo) statusConexao();
    }
  }
  botao.onclick = () => conectado ? desconectar() : conectar();
  limpar.onclick = () => resetar();
  canal.onchange = () => plotar();
  window.encerrarJSPulse = async () => { ativo = false; await desconectar(); };
})();
