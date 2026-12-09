
 // =====================================================
 // Arduino + Web Serial + JSPlotly
 //
 // Ecra adaptativo, sem deslocar o Ace
 // Conexao e desconexao reversiveis
 // =====================================================
 //
 // Sketch Arduino:
 //
 // void setup() {
 //   pinMode(LED_BUILTIN, OUTPUT);
 //   Serial.begin(9600);
 // }
 //
 // void loop() {
 //   digitalWrite(LED_BUILTIN, HIGH);
 //   Serial.println(1);
 //   delay(300);
 //
 //   digitalWrite(LED_BUILTIN, LOW);
 //   Serial.println(0);
 //   delay(1000);
 // }
 //
 // =====================================================

 const grafico = document.getElementById("grafico");

 if (!grafico) {
   throw new Error("Ecra JSPlotly nao encontrado.");
 }

 // -----------------------------------------------------
 // 1. Recuperacao de layout anterior
 // -----------------------------------------------------

 const areaAntiga =
   document.getElementById("jsblinkArea");

 if (areaAntiga && areaAntiga.contains(grafico)) {
   areaAntiga.parentNode.insertBefore(
     grafico, areaAntiga
   );
   areaAntiga.remove();
 }

 ["painelTopoJSBlink", "painelSerial"].forEach(id => {
   document.getElementById(id)?.remove();
 });

 // Guardamos o conteiner original do JSPlotly.
 const colunaOriginal = grafico.parentElement;

 // -----------------------------------------------------
 // 2. Dimensoes adaptativas
 // -----------------------------------------------------

 // Nao alteramos a largura da coluna original.
 // O conteudo utiliza o espaco que ela ja possui.

 const ALTURA = 500;

 const area = document.createElement("div");
 area.id = "jsblinkArea";

 area.style.cssText = `
   width:100%;
   max-width:100%;
   min-width:0;
   box-sizing:border-box;
   margin:0;
   padding:0 6px;
   display:flex;
   flex-direction:column;
   align-items:stretch;
   font:13px Arial,sans-serif;
 `;

 colunaOriginal.insertBefore(area, grafico);
 area.appendChild(grafico);

 grafico.style.width = "100%";
 grafico.style.maxWidth = "100%";
 grafico.style.height = ALTURA + "px";
 grafico.style.margin = "0";
 grafico.style.boxSizing = "border-box";

 // Obtem a largura interna realmente disponivel.
 function larguraEcra() {
   return Math.max(
     280,
     Math.floor(area.clientWidth - 12)
   );
 }

 // -----------------------------------------------------
 // 3. Barra compacta de conexao
 // -----------------------------------------------------

 const painel = document.createElement("div");
 painel.id = "painelTopoJSBlink";

 painel.style.cssText = `
   width:100%;
   box-sizing:border-box;
   display:flex;
   align-items:center;
   justify-content:center;
   gap:12px;
   padding:5px 0;
   margin:0;
   min-height:38px;
 `;

 painel.innerHTML = `
   <button id="conectarNano" type="button"
     style="
       padding:7px 12px;
       border:1px solid #cbd5e1;
       border-radius:7px;
       background:#f1f5f9;
       color:#334155;
       cursor:pointer;
       font:13px Arial,sans-serif;
     ">
     Conectar Arduino
   </button>

   <span id="statusNano"
     style="color:#777;font-size:12px">
     ● Desconectado
   </span>
 `;

 area.insertBefore(painel, grafico);

 const botaoNano =
   painel.querySelector("#conectarNano");

 const statusNano =
   painel.querySelector("#statusNano");

 // -----------------------------------------------------
 // 4. Cores e estado do LED
 // -----------------------------------------------------

 const VERDE = "#2e8b57";
 const VERMELHO = "#c0392b";
 const CINZA = "#777777";

 function corEstado(valor) {
   return valor === 1 ? VERDE : VERMELHO;
 }

 function atualizarStatus(texto, cor) {
   statusNano.textContent = "● " + texto;
   statusNano.style.color = cor;
 }

 // -----------------------------------------------------
 // 5. Dados Plotly
 // -----------------------------------------------------

 const data = [
   {
     type: "indicator",
     mode: "number",
     value: 0,

     number: {
       font: {
         size: 80,
         color: "#ffffff"
       },
       valueformat: ".0f"
     },

     domain: {
       x: [0.37, 0.63],
       y: [0.75, 0.96]
     }
   },

   {
     type: "scatter",
     mode: "lines",
     name: "Estado digital",

     x: [],
     y: [],

     line: {
       shape: "hv",
       width: 3,
       color: VERDE
     },

     xaxis: "x",
     yaxis: "y",

     hovertemplate:
       "Tempo: %{x:.2f} s<br>" +
       "Estado: %{y:.0f}<extra></extra>"
   }
 ];

 // -----------------------------------------------------
 // 6. Layout Plotly
 // -----------------------------------------------------

 const layout = {
   autosize: false,
   width: larguraEcra(),
   height: ALTURA,

   paper_bgcolor: "#ffffff",
   plot_bgcolor: "#ffffff",

   margin: {
     t: 45,
     r: 20,
     b: 65,
     l: 60
   },

   showlegend: false,

   title: {
     text: "JSBlink - Estado digital do LED",
     x: 0.5,
     font: { size: 18 }
   },

   xaxis: {
     title: {
       text: "Tempo de recepcao (s)",
       font: { size: 14 }
     },

     domain: [0, 1],
     range: [0, 10],
     zeroline: false,
     tickfont: { size: 12 }
   },

   yaxis: {
     title: {
       text: "Estado digital",
       font: { size: 14 }
     },

     domain: [0, 0.69],
     range: [-0.12, 1.12],
     tickvals: [0, 1],
     tickfont: { size: 12 },
     fixedrange: true
   },

   annotations: [
     {
       xref: "paper",
       yref: "paper",
       x: 0.5,
       y: 0.99,
       showarrow: false,
       text: "Estado do LED",
       font: {
         size: 15,
         color: "#444444"
       }
     }
   ],

   shapes: [
     {
       type: "rect",
       xref: "paper",
       yref: "paper",

       x0: 0.365,
       x1: 0.635,
       y0: 0.745,
       y1: 0.965,

       fillcolor: VERMELHO,
       line: { width: 0 },
       layer: "below",
       opacity: 1
     }
   ]
 };

 // -----------------------------------------------------
 // 7. Ajuste de largura responsivo
 // -----------------------------------------------------

 // O JSPlotly faz a primeira renderizacao.
 // Depois acompanhamos alteracoes da coluna.

 if (window.ResizeObserver) {

   const observador = new ResizeObserver(() => {

     if (!grafico.classList.contains(
       "js-plotly-plot"
     )) return;

     const novaLargura = larguraEcra();

     if (
       Math.abs(
         grafico.getBoundingClientRect().width -
         novaLargura
       ) < 2
     ) return;

     Plotly.relayout(grafico, {
       width: novaLargura
     });

   });

   observador.observe(colunaOriginal);
 }

 // -----------------------------------------------------
 // 8. Atualizacao do indicador
 // -----------------------------------------------------

 function atualizarLED(valor) {

   Plotly.restyle(
     grafico,
     { value: [valor] },
     [0]
   );

   Plotly.relayout(
     grafico,
     {
       "shapes[0].fillcolor": corEstado(valor)
     }
   );
 }

 // -----------------------------------------------------
 // 9. Web Serial
 // -----------------------------------------------------

 let porta = null;
 let leitor = null;
 let inicio = null;
 let encerrando = false;

 const MAX_PONTOS = 180;

 botaoNano.onclick = async function () {

   // Desconectar caso ja esteja conectado
   if (porta) {

     if (encerrando) return;

     encerrando = true;
     botaoNano.disabled = true;

     atualizarStatus(
       "Desconectando...",
       CINZA
     );

     try {
       if (leitor) {
         await leitor.cancel();
       }
     } catch (erro) {
       console.warn("Desconexao:", erro);
     }

     return;
   }

   if (!navigator.serial) {

     atualizarStatus(
       "Web Serial indisponivel",
       VERMELHO
     );
     return;
   }

   botaoNano.disabled = true;
   atualizarStatus("Conectando...", CINZA);

   try {

     const novaPorta =
       await navigator.serial.requestPort();

     await novaPorta.open({
       baudRate: 9600
     });

     porta = novaPorta;
     inicio = null;
     encerrando = false;

     botaoNano.textContent =
       "Desconectar Arduino";

     botaoNano.disabled = false;
     botaoNano.style.background = "#fee2e2";
     botaoNano.style.color = "#991b1b";

     atualizarStatus("Conectado", VERDE);

     // Limpa os dados anteriores
     Plotly.restyle(
       grafico,
       {
         x: [[]],
         y: [[]]
       },
       [1]
     );

     Plotly.relayout(
       grafico,
       {
         "xaxis.range": [0, 10]
       }
     );

     atualizarLED(0);

     // Leitura serial
     leitor = porta.readable.getReader();

     const decoder = new TextDecoder();
     let buffer = "";

     while (true) {

       const { value, done } =
         await leitor.read();

       if (done) break;

       buffer += decoder.decode(
         value,
         { stream: true }
       );

       const linhas = buffer.split(/\r?\n/);
       buffer = linhas.pop();

       for (const linha of linhas) {

         if (encerrando) break;

         const texto = linha.trim();

         if (
           texto !== "0" &&
           texto !== "1"
         ) continue;

         const estado = Number(texto);
         const agora = performance.now();

         if (inicio === null) {
           inicio = agora;
         }

         const tempo =
           (agora - inicio) / 1000;

         atualizarLED(estado);

         Plotly.extendTraces(
           grafico,
           {
             x: [[tempo]],
             y: [[estado]]
           },
           [1],
           MAX_PONTOS
         );

         Plotly.relayout(
           grafico,
           {
             "xaxis.range": [
               Math.max(0, tempo - 15),
               Math.max(10, tempo)
             ]
           }
         );
       }
     }

   } catch (erro) {

     if (!encerrando) {
       console.error("JSBlink:", erro);

       atualizarStatus(
         "Erro: " + erro.message,
         VERMELHO
       );
     }

   } finally {

     if (leitor) {
       try {
         leitor.releaseLock();
       } catch (_) {}
       leitor = null;
     }

     if (porta) {
       try {
         await porta.close();
       } catch (_) {}
       porta = null;
     }

     botaoNano.textContent =
       "Conectar Arduino";

     botaoNano.disabled = false;
     botaoNano.style.background = "#f1f5f9";
     botaoNano.style.color = "#334155";

     atualizarStatus("Desconectado", CINZA);
     encerrando = false;
   }
 };

 // -----------------------------------------------------
 // 10. Saida padrao do JSPlotly
 // -----------------------------------------------------

 const output = { data, layout };
