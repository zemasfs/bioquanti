
 // JSBlink - ArdBook, Capitulo 1
 // Arduino (LED_BUILTIN) + Web Serial + JSPlotly
 // Mantem o sketch original: Serial.println(1/0), 9600 baud.
 // Os tempos sao registrados na chegada das mensagens ao navegador.

 const grafico = document.getElementById("grafico");
 let painelSerial = document.getElementById("painelSerial");

 if (!painelSerial) {
   painelSerial = document.createElement("div");
   painelSerial.id = "painelSerial";
   painelSerial.style.cssText = "margin-bottom:10px;font:14px Arial,sans-serif;display:flex;align-items:center;gap:10px;flex-wrap:wrap";
   painelSerial.innerHTML = '<button id="conectarNano" type="button">Conectar Arduino</button><span id="statusNano">Arduino desconectado</span>';
   grafico.parentNode.insertBefore(painelSerial, grafico);
 }

 const statusNano = document.getElementById("statusNano");
 const botaoNano = document.getElementById("conectarNano");

 const data = [
   {
     type: "indicator", mode: "number", value: 0,
     title: { text: "Estado digital do LED (0 / 1)", font: { size: 18 } },
     number: { font: { size: 82 }, valueformat: ".0f" },
     domain: { x: [0, 1], y: [0.61, 1] }
   },
   {
     type: "scatter", mode: "lines", name: "Estado do LED",
     x: [], y: [], line: { shape: "hv", width: 3 },
     xaxis: "x", yaxis: "y", hovertemplate: "%{x:.2f} s: %{y:.0f}<extra></extra>"
   }
 ];

 const layout = {
   paper_bgcolor: "white", plot_bgcolor: "white",
   height: 480, margin: { t: 45, r: 30, b: 65, l: 65 },
   showlegend: false,
   xaxis: { title: "Tempo de recepcao (s)", range: [0, 10], zeroline: false },
   yaxis: { title: "Estado", domain: [0, 0.51], range: [-0.15, 1.15], tickvals: [0, 1], fixedrange: true },
   annotations: [{ xref: "paper", yref: "paper", x: 0.5, y: 0.54, showarrow: false,
     text: "Historico digital", font: { size: 15 } }]
 };

 let porta = null;
 let leitor = null;
 let inicio = null;
 let tempoAnterior = -1;
 const MAX_PONTOS = 180;

 botaoNano.onclick = async function () {
   if (!navigator.serial) {
     statusNano.textContent = "Web Serial indisponivel: use Chrome/Edge em localhost ou HTTPS";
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
         Plotly.restyle("grafico", { value: [valor] }, [0]);
         Plotly.extendTraces("grafico", { x: [[tempo]], y: [[valor]] }, [1], MAX_PONTOS);
         Plotly.relayout("grafico", {
           "xaxis.range": [Math.max(0, tempo - 15), Math.max(10, tempo)]
         });
         statusNano.textContent = valor ? "Arduino conectado - LED ligado" : "Arduino conectado - LED desligado";
       }
     }
   } catch (erro) {
     statusNano.textContent = "Conexao encerrada: " + erro.message;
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
     }
   }
 };

 const output = { data, layout };
