/* JSTurb — ArdBook | versão didática final
 * Arduino Nano + Sensor v1.1 + JSPlotly / Web Serial
 * Base funcional: v02, validada em bancada pelo autor.
 * Reorganização para leitura: lógica e protocolo preservados.
 * Índice relativo não equivale a NTU nem à concentração de leite.
 */
(async function JSTurb() {
    
    // 1. Integração com a área gráfica do JSPlotly
    const old = document.getElementById('jsturb-panel');
    if (old) {
        alert('JSTurb já aberto. Feche o painel antes de adicionar novamente.');
        return;
    }
    const area = document.getElementById('grafico');
    if (!area || typeof Plotly === 'undefined') {
        alert('JSTurb: #grafico ou Plotly indisponível.');
        return;
    }
    try {
        Plotly.purge(area);
    }
    catch (_) { }
    area.innerHTML = '';
    const p = document.createElement('section');
    p.id = 'jsturb-panel';
    p.style.cssText = 'background:#f5f8fb;color:#173047;padding:8px 10px;border:1px solid #b9cbd8;border-radius:8px;font:13px Arial,sans-serif;box-sizing:border-box;width:100%;min-width:0;overflow:hidden;';
    area.appendChild(p);
    p.innerHTML = `
    <h3 style="text-align:center;margin:4px 0 8px">JSTurb | Turbidimetria</h3>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
    <button id="usb">Conectar USB</button>
    <button id="stop">Desconectar</button>
    <button id="clear">Limpar</button>
    <button id="csv">CSV</button>
    <button id="html">HTML</button>
    <button id="close">Fechar</button>
    <b id="status" style="color:#b42318">● Desconectado</b>
    </div>
  <p>Vref (V) <input id="ref" type="number" value="5" min="0.1" max="5.5" step="0.01" style="width:70px"> <span id="metrics">Sem dados</span>
    </p>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
    <label>Referência clara (V) <input id="v0" type="number" step="0.001" style="width:90px">
    </label>
    <button id="cap0">Capturar clara</button>
    <label>Referência turva (V) <input id="v1" type="number" step="0.001" style="width:90px">
    </label>
    <button id="cap1">Capturar turva</button>
    <button id="apply">Aplicar = Add</button>
    </div>
    <p id="cal">Sem calibração: índice indisponível.</p>
    <div id="raw" style="height:230px;width:100%;min-width:0">
    </div>
    <div id="rel" style="height:230px;width:100%;min-width:0">
    </div>
  `;
    
    // 2. Estado interno e referências aos elementos do painel
    const $ = id => p.querySelector('#' + id);
    let port = null, reader = null, task = null, active = false, busy = false, rows = [], cal = null;
    const max = 20000;
    const status = (s, on) => {
        $('status').textContent = '● ' + s;
        $('status').style.color = on ? '#16803d' : '#b42318';
    };
    if (!window.Plotly) {
        status('Plotly não disponível', false);

        $('close').onclick = () => p.remove();
        return;
    }
    
    // 3. Gráficos, conversão ADC e estatística das últimas 20 leituras
    const layout = (title, y) => ({ title: { text: title, font: { size: 15 } }, margin: { l: 62, r: 12, t: 30, b: 42 }, xaxis: { title: 'Tempo (s)' }, yaxis: { title: y }, paper_bgcolor: '#fff', plot_bgcolor: '#fff' });
    
    // Conversão de código ADC em tensão estimada (aproximação de extremos).
    function voltage(a) {
        return a * Number($('ref').value) / 1023;
    }
    
    // A calibração é guardada em códigos ADC; a escala relativa é afim.
    function index(a) {
        return cal ? 100 * (a - cal.a) / (cal.b - cal.a) : null;
    }
    function draw() {
        const r = rows.slice(-1000), x = r.map(z => z.t);
        Plotly.react($('raw'), [{ x, y: r.map(z => voltage(z.a)), mode: 'lines', name: 'AO' }], layout('Sinal instrumental', 'Tensão estimada (V)'), { responsive: true });
        Plotly.react($('rel'), [{ x, y: r.map(z => index(z.a)), mode: 'lines', name: 'Índice' }], layout('Resposta relativa', 'Índice (%)'), { responsive: true });
    }
    function metrics() {
        if (!rows.length) {
            $('metrics').textContent = 'Sem dados';
            return;
        }
        const a = rows.slice(-20).map(z => voltage(z.a)), m = a.reduce((s, v) => s + v, 0) / a.length, sd = a.length > 1 ? Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)) : 0;
        $('metrics').textContent = `ADC: ${rows.at(-1).a.toFixed(2)} | Média: ${m.toFixed(3)} V | s: ${a.length > 1 ? sd.toFixed(4) : '—'} V | n=${a.length}`;
    }
    
    // 4. Aquisição e interpretação das mensagens seriais
    let origin = null;
    let pending = false;
    function refresh() {
        if (pending)
            return;
        pending = true;
        requestAnimationFrame(() => {
            pending = false;
            if (p.isConnected) {
                draw();
                metrics();
            }
        });
    }
    // Aceita tanto o sketch JSTurb (tempo em segundos, ADC) quanto
    // o formato legado observado no Monitor Serial: TDSRAW:407.1,V:1.9896.
    function line(s) {
        const text = s.trim();
        const legacy = text.match(/^(?:TDSRAW|TURBRAW|RAW)\s*:\s*(\d+(?:\.\d+)?)\s*,\s*V\s*:\s*(-?\d+(?:\.\d+)?)$/i);
        let t, a;
        if (legacy) {
            const now = performance.now();
            if (origin === null)
                origin = now;
            t = (now - origin) / 1000;
            a = Number(legacy[1]);
        }
        else {
            const m = text.match(/^(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)$/);
            if (!m)
                return;
            t = Number(m[1]);
            a = Number(m[2]);
        }
        if (!Number.isFinite(t) || !Number.isFinite(a) || a < 0 || a > 1023 || t < 0)
            return;
        if (rows.length && t < rows.at(-1).t)
            rows = [];
        rows.push({ t, a });
        if (rows.length > max)
            rows.shift();
        refresh();
    }
    
    // 5. Ciclo de vida da conexão Web Serial (115200 baud)
    async function disconnect() {
        active = false;
        if (reader)
            try {
                await reader.cancel();
            }
            catch (e) { }
        if (task)
            await task;
    }
    $('usb').onclick = async () => {
        if (busy || port)
            return;
        if (!navigator.serial) {
            status('Web Serial indisponível neste navegador', false);
            return;
        }
        busy = true;
        try {
            port = await navigator.serial.requestPort();
            await port.open({ baudRate: 115200 });
            active = true;
            rows = [];
            origin = null;
            status('Conectado', true);
            refresh();
            task = (async () => {
                let buf = '';
                const dec = new TextDecoder();
                try {
                    reader = port.readable.getReader();
                    while (active) {
                        const { value, done } = await reader.read();
                        if (done)
                            break;
                        buf += dec.decode(value, { stream: true });
                        let i;
                        while ((i = buf.indexOf('\n')) >= 0) {
                            line(buf.slice(0, i));
                            buf = buf.slice(i + 1);
                        }
                        if (buf.length > 8192)
                            buf = '';
                    }
                }
                catch (e) {
                    console.warn(e);
                }
                finally {
                    if (reader) {
                        reader.releaseLock();
                        reader = null;
                    }
                    try {
                        await port.close();
                    }
                    catch (e) { }
                    port = null;
                    active = false;
                    status('Desconectado', false);
                }
            })();
        }
        catch (e) {
            port = null;
            status('Falha: ' + e.message, false);
        }
        finally {
            busy = false;
        }
    };
    $('stop').onclick = disconnect;
    $('clear').onclick = () => {
        rows = [];
        origin = null;
        refresh();
    };
    
    // 6. Calibração: captura da média das últimas 20 amostras
    function capture(id) {
        if (rows.length < 20) {
            alert('Aguarde 20 leituras estáveis.');
            return;
        }
        const r = rows.slice(-20);
        $(id).value = (r.reduce((s, z) => s + voltage(z.a), 0) / r.length).toFixed(5);
    }
    $('cap0').onclick = () => capture('v0');
    $('cap1').onclick = () => capture('v1');
    
    // Aplicar recalcula a escala para os dados históricos e futuros.
    $('apply').onclick = () => {
        const a = Number($('v0').value), b = Number($('v1').value), v = Number($('ref').value);
        if (!$('v0').value || !$('v1').value || !(v > 0) || Math.abs(a - b) < v / 1023 || a < 0 || b < 0 || a > v || b > v) {
            alert('Referências inválidas ou muito próximas.');
            return;
        }
        cal = { a: a * 1023 / v, b: b * 1023 / v };
        $('cal').textContent = 'Calibração aplicada: 0% clara, 100% turva; extrapolação não limitada.';
        refresh();
    };
    $('ref').onchange = () => {
        cal = null;
        $('v0').value = '';
        $('v1').value = '';
        $('cal').textContent = 'Vref alterada: recalibre.';
        refresh();
    };
    
    // 7. Exportação dos dados e do relatório HTML
    const csv = () => 't_s,adc,V_estimado,indice_pct\n' + rows.map(z => [z.t, z.a, voltage(z.a).toFixed(6), cal ? index(z.a).toFixed(4) : ''].join(',')).join('\n');
    function save(name, data, type) {
        const u = URL.createObjectURL(new Blob([data], { type }));
        const a = document.createElement('a');
        a.href = u;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 1000);
    }
    $('csv').onclick = () => save('JSTurb.csv', csv(), 'text/csv');
    $('html').onclick = async () => {
        const images = await Promise.all(['raw', 'rel'].map(id => Plotly.toImage($(id), { format: 'png', width: 1000, height: 450 })));
        save('JSTurb.html', '<!doctype html><meta charset="utf-8"><title>JSTurb</title><h1>JSTurb — relatório</h1><p>' + $('cal').textContent + '</p><p>Vref=' + Number($('ref').value) + ' V</p>' + images.map(u => '<img style="max-width:100%" src="' + u + '">').join('') + '<pre>' + csv() + '</pre>', 'text/html');
    };

    // 8. Encerramento do painel e liberação da porta serial
    $('close').onclick = async () => {
        if (busy)
            return;
        await disconnect();
        p.remove();
    };
    draw();
})();
