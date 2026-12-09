
 // JSBlink - ArdBook - Capitulo 1
 // LED digital + Web Serial + Plotly
 // Sketch Arduino original, 9600 baud

 // Remove paineis de tentativas anteriores
 ["painelTopoJSBlink", "painelSerial"].forEach(id => {
   const el = document.getElementById(id);
   if (el) el.remove();
 });

 const grafico = document.getElementById("grafico");

 // Deixa o JSPlotly administrar a largura disponivel
 grafico.style.width = "100%";
 grafico.style.maxWidth = "100%";
 grafico.style.margin = "0";
 grafico.style.boxSizing = "border-box";

 // Painel superior compacto
 const painel = document.createElement("div");
 painel.id = "painelTopoJSBlink";
 painel.style.cssText = `
   width:100%;
   box-sizing:border-box;
   display:flex;
   align-items:center;
   justify-content:space-between;
   flex-wrap:wrap;
   gap:12px;
   padding:8px 12px 0 8px;
   font:14px Arial,sans-serif;
 `;

 painel.innerHTML = `
   <div style="display:flex;align-items:center;gap:10px;">
     <button id="conectarNano" type="button">
       Conectar Arduino
     </button>
     <span id="statusNano" style="color:#666;">
       Desconectado
     </span>
   </div>

   <div style="display:flex;align-items:center;gap:10px;">
     <span>Estado do LED</span>
     <span id="ledBadge" style="
       display:inline-flex;
       align-items:center;
       justify-content:center;
       width:65px;
       height:42px;
       border-radius:10px;
       background:#c0392b;
       color:white;
       font-size:24px;
       font-weight:bold;
     ">0</span>
   </div>
 `;

 grafico.parentNode.insertBefore(painel, grafico);

 const statusNano = document.getElementById("statusNano");
 const botaoNano = document.getElementById("conectarNano");
 const ledBadge = document.getElementById("ledBadge");

 function atualizarLED(valor) {
   ledBadge.textContent = String(valor);
   ledBadge.style.background =
     valor === 1 ? "#2e8b57" : "#c0392b";
 }

 // Um unico grafico, administrado pelo JSPlotly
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
   hovertemplate:
     "Tempo: %{x:.2f} s<br>Estado: %{y:.0f}<extra></extra>"
 }];

 const layout = {
   autosize: true,
   height: 390,
   paper_bgcolor: "white",
   plot_bgcolor: "white",
   margin: { t: 32, r: 38, b: 65, l: 65 },
   showlegend: false,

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
     return;
   }

   if (porta) return;

   try {
     const novaPorta = await navigator.serial.requestPort();
     await novaPorta.open({ baudRate: 9600 });
     porta = novaPorta;

     inicio = null;
     atualizarLED(0);

     Plotly.restyle(grafico, {
       x: [[]],
       y: [[]]
     }, [0]);

     Plotly.relayout(grafico, {
       "xaxis.range": [0, 10]
     });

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
           {
             x: [[tempo]],
             y: [[estado]]
           },
           [0],
           MAX_PONTOS
         );

         Plotly.relayout(grafico, {
           "xaxis.range": [
             Math.max(0, tempo - 15),
             Math.max(10, tempo)
           ]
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

 // A renderizacao inicial pertence ao JSPlotly
 const output = { data, layout };
