
/* JSLDR 1.1 — Arduino Nano + LDR + JSPlotly
   Leitura analógica em tempo real.
   Serial: 115200 baud.
   Formatos aceitos: LDR:512 ou 512.
*/

(async function () {

  // Encerra eventual execução anterior.
  if (window.encerrarJSLDR) {
    await window.encerrarJSLDR();
  }

  const area = document.getElementById("grafico");
  if (!area) return;

  Plotly.purge(area);

  // Interface dentro da área original do gráfico.
  area.innerHTML = `
    <div id="ldrPainel" style="
      font-family:Arial,sans-serif;
      box-sizing:border-box;
      width:100%;
      padding:10px;
    ">
      <h3 style="text-align:center;margin:4px 0 12px">
        JSLDR — Sensor de luminosidade
      </h3>

      <div style="
        display:flex;
        justify-content:center;
        align-items:center;
        flex-wrap:wrap;
        gap:8px;
        margin-bottom:10px;
      ">
        <button id="ldrConectar">Conectar Arduino</button>
        <button id="ldrLimpar">Limpar</button>
        <span id="ldrStatus"
          style="color:#b33;font-size:13px">
          ● Desconectado
        </span>
      </div>

      <div style="text-align:center;margin:10px 0">
        <div style="font-size:13px;color:#777">
          Leitura instantânea (ADC)
        </div>
        <div id="ldrValor" style="
          font-size:52px;
          font-weight:bold;
          color:#2475ae;
          line-height:1.2;
        ">---</div>
      </div>

      <div id="ldrGrafico"
        style="width:100%;height:260px">
      </div>
    </div>
  `;

  const botao = document.getElementById("ldrConectar");
  const limpar = document.getElementById("ldrLimpar");
  const status = document.getElementById("ldrStatus");
  const visor = document.getElementById("ldrValor");
  const grafico = document.getElementById("ldrGrafico");

  let porta = null;
  let leitor = null;
  let conectado = false;
  let iniciando = false;
  let ativo = true;
  let inicio = null;
  let dados = [];
  let graficoPronto = false;

  // Gráfico inicial.
  const pronto = Plotly.newPlot(grafico, [{
    x: [],
    y: [],
    type: "scatter",
    mode: "lines",
    line: { color: "#287eb5", width: 2 }
  }], {
    margin: { t: 10, r: 15, b: 50, l: 65 },
    xaxis: { title: "Tempo (s)" },
    yaxis: {
      title: "Leitura ADC",
      range: [0, 1023]
    },
    showlegend: false
  }, {
    responsive: true,
    displaylogo: false
  });

  pronto.then(() => {
    graficoPronto = true;
  });

  function atualizarStatus() {
    botao.textContent = conectado
      ? "Desconectar Arduino"
      : "Conectar Arduino";

    status.textContent = conectado
      ? "● Conectado"
      : "● Desconectado";

    status.style.color = conectado
      ? "#198754"
      : "#b33";
  }

  // Recebe uma leitura do Arduino.
  function adicionarLeitura(adc) {

    if (!ativo || !conectado) return;
    if (!Number.isInteger(adc)) return;
    if (adc < 0 || adc > 1023) return;

    if (inicio === null) {
      inicio = performance.now();
    }

    const tempo =
      (performance.now() - inicio) / 1000;

    dados.push({ tempo, adc });

    // Mostrador numérico.
    visor.textContent = adc;

    // Gráfico temporal.
    if (graficoPronto) {
      Plotly.extendTraces(grafico, {
        x: [[tempo]],
        y: [[adc]]
      }, [0], 600);
    }
  }

  async function desconectar() {
    conectado = false;
    atualizarStatus();

    if (leitor) {
      try {
        await leitor.cancel();
      } catch (e) {}
    }
  }

  async function conectar() {

    if (!("serial" in navigator)) {
      alert(
        "Use Chrome ou Edge com suporte a Web Serial."
      );
      return;
    }

    if (iniciando) return;
    iniciando = true;

    try {
      porta = await navigator.serial.requestPort();
      await porta.open({ baudRate: 115200 });

      leitor = porta.readable.getReader();
      conectado = true;
      atualizarStatus();

      const decoder = new TextDecoder();
      let buffer = "";

      while (conectado && ativo) {

        const resultado = await leitor.read();
        if (resultado.done) break;

        buffer += decoder.decode(
          resultado.value, { stream: true }
        );

        const linhas = buffer.split(/\r?\n/);
        buffer = linhas.pop() || "";

        for (const linha of linhas) {

          const match = linha.trim().match(
            /^(?:LDR\s*:\s*)?(\d+)$/i
          );

          if (match) {
            adicionarLeitura(Number(match[1]));
          }
        }
      }

    } catch (erro) {
      if (erro.name !== "NotFoundError") {
        console.error(erro);
        alert("Erro na conexão: " + erro.message);
      }

    } finally {

      conectado = false;

      if (leitor) {
        try { leitor.releaseLock(); }
        catch (e) {}
        leitor = null;
      }

      if (porta) {
        try { await porta.close(); }
        catch (e) {}
        porta = null;
      }

      iniciando = false;
      if (ativo) atualizarStatus();
    }
  }

  botao.onclick = function () {
    if (conectado) desconectar();
    else conectar();
  };

  limpar.onclick = async function () {

    dados = [];
    inicio = null;
    visor.textContent = "---";

    await pronto;
    if (!ativo) return;

    Plotly.restyle(grafico, {
      x: [[]],
      y: [[]]
    }, [0]);
  };

  window.encerrarJSLDR = async function () {
    ativo = false;
    await desconectar();
  };

})();
