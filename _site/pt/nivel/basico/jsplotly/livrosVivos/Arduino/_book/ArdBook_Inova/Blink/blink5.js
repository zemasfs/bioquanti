// JSBlink - ArdBook - Capitulo 1
// LED digital + Web Serial + Plotly
// Sketch Arduino original, 9600 baud

// Remove paineis de tentativas anteriores
["painelTopoJSBlink", "painelSerial"].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.remove();
});

const grafico = document.getElementById("grafico");

// Faz o grafico ocupar apenas a area da esquerda
grafico.style.width = "560px";
grafico.style.maxWidth = "100%";
grafico.style.margin = "0";
grafico.style.boxSizing = "border-box";

// Painel acima do grafico
const painel = document.createElement("div");
painel.id = "painelTopoJSBlink";
painel.style.cssText = `
  width:100%;
  max-width:560px;
  box-sizing:border-box;
  display:flex;
  flex-direction:column;
  align-items:flex-start;
  gap:10px;
  padding:8px 0 8px 0;
  font:14px Arial,sans-serif;
`;

// Linha 1: botao conectar + status
const linha1 = document.createElement("div");
linha1.style.cssText = `
  display:flex;
  align-items:center;
  gap:12px;
  flex-wrap:wrap;
`;

linha1.innerHTML = `
  <button id="conectarNano" type="button">Conectar Arduino</button>
  <span id="statusNano" style="color:#666;font-weight:600;">Desconectado</span>
`;

// Linha 2: badge centralizado acima do grafico
const linha2 = document.createElement("div");
linha2.style.cssText = `
  width:100%;
  display:flex;
  justify-content:center;
  align-items:center;
  gap:14px;
`;

linha2.innerHTML = `
  <span style="font-size:16px;font-weight:600;">Estado do LED</span>
  <span id="ledBadge" style="
    display:inline-flex;
    align-items:center;
    justify-content:center;
    width:78px;
    height:48px;
    border-radius:12px;
    background:#c0392b;
    color:white;
    font-size:28px;
    font-weight:bold;
    box-shadow:0 2px 6px rgba(0,0,0,0.15);
  ">0</span>
`;

painel.appendChild(linha1);
painel.appendChild(linha2);

grafico.parentNode.insertBefore(painel, grafico);

const statusNano = document.getElementById("statusNano");
const botaoNano = document.getElementById("conectarNano");
const ledBadge = document.getElementById("ledBadge");

function atualizarLED(valor) {
  ledBadge.textContent = String(valor);
  ledBadge.style.background = valor === 1 ? "#2e8b57" : "#c0392b";
}

const data = [{
  type: "scatter",
  mode: "lines",
  name: "Estado digital",
  x: [],
  y: [],
  line: {
    shape: "hv",
    width: 3,
    color: "#27864c"
  },
  hovertemplate: "Tempo: %{x:.2f} s<br>Estado: %{y:.0f}<extra></extra>"
}];

const layout = {
  autosize: false,
  width: 560,
  height: 390,
  paper_bgcolor: "white",
  plot_bgcolor: "white",
  margin: { t: 28, r: 20, b: 60, l: 65 },
  showlegend: false,

  title: {
    text: "Estado digital do LED",
    x: 0.5
  },

  xaxis: {
    title: "Tempo de recepcao (s)",
    range: [0, 10],
    zeroline: false,
    automargin: true
  },

  yaxis: {
    title: "Estado digital",
    range: [-0.15, 1.15],
    tickvals: [0, 1],
    fixedrange: true,
    automargin: true
  }
};

let porta = null;
let leitor = null;
let inicio = null;
const MAX_PONTOS = 180;

botaoNano.onclick = async function () {
  if (!navigator.serial) {
    statusNano.textContent = "Web Serial indisponivel";
    statusNano.style.color = "#c0392b";
    return;
  }

  if (porta) return;

  try {
    const novaPorta = await navigator.serial.requestPort();
    await novaPorta.open({ baudRate: 9600 });
    porta = novaPorta;

    inicio = null;
    atualizarLED(0);

    Plotly.restyle(grafico, { x: [[]], y: [[]] }, [0]);
    Plotly.relayout(grafico, { "xaxis.range": [0, 10] });

    botaoNano.disabled = true;
    statusNano.textContent = "Conectado";
    statusNano.style.color = "#27864c";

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

        const estado = Number(texto);
        const agora = performance.now();

        if (inicio === null) inicio = agora;
        const tempo = (agora - inicio) / 1000;

        atualizarLED(estado);

        Plotly.extendTraces(
          grafico,
          { x: [[tempo]], y: [[estado]] },
          [0],
          MAX_PONTOS
        );

        Plotly.relayout(grafico, {
          "xaxis.range": [Math.max(0, tempo - 15), Math.max(10, tempo)]
        });
      }
    }

  } catch (erro) {
    console.error("JSBlink:", erro);
    statusNano.textContent = erro.message;
    statusNano.style.color = "#c0392b";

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
    statusNano.textContent = "Desconectado";
    statusNano.style.color = "#666";
  }
};

const output = { data, layout };