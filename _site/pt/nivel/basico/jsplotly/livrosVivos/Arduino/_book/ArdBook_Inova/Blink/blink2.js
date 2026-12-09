// JSBlink - ArdBook, Capitulo 1
// Arduino (LED_BUILTIN) + Web Serial + JSPlotly
// Sketch original: envia 1 e 0 pela serial em 9600 baud.

const grafico = document.getElementById("grafico");
let painelSerial = document.getElementById("painelSerial");

// Ajuste de largura para nao "invadir" o editor Ace
grafico.style.width = "100%";
grafico.style.maxWidth = "760px";
grafico.style.margin = "0 auto";

if (!painelSerial) {
  painelSerial = document.createElement("div");
  painelSerial.id = "painelSerial";
  painelSerial.style.cssText =
    "margin-bottom:10px;font:14px Arial,sans-serif;display:flex;align-items:center;gap:10px;flex-wrap:wrap";
  painelSerial.innerHTML =
    '<button id="conectarNano" type="button">Conectar Arduino</button>' +
    '<span id="statusNano" style="font-weight:600;color:#666;">Arduino desconectado</span>';
  grafico.parentNode.insertBefore(painelSerial, grafico);
}

const statusNano = document.getElementById("statusNano");
const botaoNano = document.getElementById("conectarNano");

function corEstado(v) {
  return v === 1 ? "#2e8b57" : "#c0392b";
}

const data = [
  {
    type: "indicator",
    mode: "number",
    value: 0,
    title: {
      text: "Estado digital do LED",
      font: { size: 18 }
    },
    number: {
      font: { size: 82, color: corEstado(0) },
      valueformat: ".0f"
    },
    domain: { x: [0, 1], y: [0.63, 1] }
  },
  {
    type: "scatter",
    mode: "lines",
    name: "Estado do LED",
    x: [],
    y: [],
    line: {
      shape: "hv",
      width: 3,
      color: corEstado(1)
    },
    xaxis: "x",
    yaxis: "y",
    hovertemplate: "%{x:.2f} s: %{y:.0f}<extra></extra>"
  }
];

const layout = {
  paper_bgcolor: "white",
  plot_bgcolor: "white",
  height: 430,
  margin: { t: 35, r: 25, b: 55, l: 60 },
  showlegend: false,

  xaxis: {
    title: "Tempo de recepcao (s)",
    range: [0, 10],
    zeroline: false
  },

  yaxis: {
    title: "Estado",
    domain: [0, 0.50],
    range: [-0.15, 1.15],
    tickvals: [0, 1],
    fixedrange: true
  },

  annotations: [
    {
      xref: "paper",
      yref: "paper",
      x: 0.5,
      y: 0.56,
      showarrow: false,
      text: "Historico digital",
      font: { size: 15 }
    }
  ]
};

let porta = null;
let leitor = null;
let inicio = null;
let tempoAnterior = -1;
const MAX_PONTOS = 180;

function atualizarEstadoVisual(valor) {
  const cor = corEstado(valor);

  Plotly.restyle("grafico", {
    value: [valor],
    "number.font.color": [cor]
  }, [0]);

  statusNano.textContent = valor === 1
    ? "Arduino conectado - LED em nivel 1"
    : "Arduino conectado - LED em nivel 0";

  statusNano.style.color = cor;
}

botaoNano.onclick = async function () {
  if (!navigator.serial) {
    statusNano.textContent = "Web Serial indisponivel: use Chrome/Edge em localhost ou HTTPS";
    statusNano.style.color = "#c0392b";
    return;
  }

  if (porta) return;

  try {
    const novaPorta = await navigator.serial.requestPort();
    await novaPorta.open({ baudRate: 9600 });

    porta = novaPorta;
    inicio = null;
    tempoAnterior = -1;

    data[1].x = [];
    data[1].y = [];
    Plotly.restyle("grafico", { x: [[]], y: [[]] }, [1]);

    statusNano.textContent = "Arduino conectado";
    statusNano.style.color = "#2c3e50";
    botaoNano.disabled = true;

    leitor = porta.readable.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await leitor.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const linhas = buffer.split(/\r?\n/);
      buffer = linhas.pop();

      for (const linha of linhas) {
        const texto = linha.trim();
        if (texto !== "0" && texto !== "1") continue;

        const valor = Number(texto);
        const agora = performance.now();
        if (inicio === null) inicio = agora;

        const tempo = (agora - inicio) / 1000;
        if (tempo < tempoAnterior) continue;
        tempoAnterior = tempo;

        atualizarEstadoVisual(valor);

        Plotly.extendTraces(
          "grafico",
          { x: [[tempo]], y: [[valor]] },
          [1],
          MAX_PONTOS
        );

        Plotly.relayout("grafico", {
          "xaxis.range": [Math.max(0, tempo - 15), Math.max(10, tempo)]
        });
      }
    }
  } catch (erro) {
    statusNano.textContent = "Conexao encerrada: " + erro.message;
    statusNano.style.color = "#c0392b";
    console.error("JSBlink:", erro);
  } finally {
    if (leitor) {
      try { leitor.releaseLock(); } catch (_) {}
      leitor = null;
    }

    if (porta) {
      try { await porta.close(); } catch (_) {}
      porta = null;
    }

    botaoNano.disabled = false;

    if (statusNano.textContent.startsWith("Arduino conectado")) {
      statusNano.textContent = "Arduino desconectado";
      statusNano.style.color = "#666";
    }
  }
};

const output = { data, layout };