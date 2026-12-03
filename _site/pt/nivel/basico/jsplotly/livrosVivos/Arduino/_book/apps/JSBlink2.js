
 // =====================================================
 // ArdBook - Capitulo 1 - JSBlink v5
 // Arduino + Web Serial + JSPlotly
 // =====================================================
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

 // Limpeza de paineis anteriores
 ["painelTopoJSBlink", "painelSerial"].forEach(id => {
   const el = document.getElementById(id);
   if (el) el.remove();
 });

 // Dimensoes do painel
 const LARGURA = 560;
 const ALTURA = 460;

 grafico.style.width = LARGURA + "px";
 grafico.style.maxWidth = "100%";
 grafico.style.margin = "0";
 grafico.style.boxSizing = "border-box";

 // -----------------------------------------------------
 // Controles de conexao
 // -----------------------------------------------------

 const painel = document.createElement("div");
 painel.id = "painelTopoJSBlink";

 painel.style.cssText = `
   width:560px;
   max-width:100%;
   box-sizing:border-box;
   display:flex;
   align-items:center;
   gap:12px;
   padding:8px 0;
   font:14px Arial,sans-serif;
 `;

 painel.innerHTML = `
   <button id="conectarNano" type="button">
     Conectar Arduino
   </button>
   <span id="statusNano" style="color:#666;">
     Desconectado
   </span>
 `;

 grafico.parentNode.insertBefore(painel, grafico);

 const botaoNano = document.getElementById("conectarNano");
 const statusNano = document.getElementById("statusNano");

 // -----------------------------------------------------
 // Cores dos estados digitais
 // -----------------------------------------------------

 const VERDE = "#2e8b57";
 const VERMELHO = "#c0392b";

 function corEstado(valor) {
   return valor === 1 ? VERDE : VERMELHO;
 }

 // -----------------------------------------------------
 // Dados Plotly
 // -----------------------------------------------------

 const data = [
   {
     type: "indicator",
     mode: "number",
     value: 0,

     number: {
       font: {
         size: 68,
         color: "#ffffff"
       },
       valueformat: ".0f"
     },

     domain: {
       x: [0.38, 0.62],
       y: [0.70, 0.94]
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
 // Layout Plotly
 // -----------------------------------------------------

 const layout = {
   autosize: false,
   width: LARGURA,
   height: ALTURA,

   paper_bgcolor: "#ffffff",
   plot_bgcolor: "#ffffff",

   margin: {
     t: 30,
     r: 25,
     b: 65,
     l: 65
   },

   showlegend: false,

   title: {
     text: "JSBlink - Estado digital do LED",
     x: 0.5,
     font: { size: 18 }
   },

   xaxis: {
     title: "Tempo de recepcao (s)",
     domain: [0, 1],
     range: [0, 10],
     zeroline: false
   },

   yaxis: {
     title: "Estado digital",
     domain: [0, 0.56],
     range: [-0.15, 1.15],
     tickvals: [0, 1],
     fixedrange: true
   },

   annotations: [
     {
       xref: "paper",
       yref: "paper",
       x: 0.5,
       y: 1.0,
       yanchor: "top",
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
       y0: 0.69,
       y1: 0.95,

       fillcolor: VERMELHO,
       line: { width: 0 },

       layer: "below",
       opacity: 1
     }
   ]
 };

 // -----------------------------------------------------
 // Atualizacao do indicador
 // -----------------------------------------------------

 function atualizarLED(valor) {
   const cor = corEstado(valor);

   Plotly.restyle(grafico, {
     value: [valor]
   }, [0]);

   Plotly.relayout(grafico, {
     "shapes[0].fillcolor": cor
   });
 }

 // -----------------------------------------------------
 // Web Serial
 // -----------------------------------------------------

 let porta = null;
 let leitor = null;
 let inicio = null;

 const MAX_PONTOS = 180;

 botaoNano.onclick = async function () {

   if (!navigator.serial) {
     statusNano.textContent =
       "Web Serial indisponivel";
     statusNano.style.color = VERMELHO;
     return;
   }

   if (porta) return;

   try {
     const novaPorta =
       await navigator.serial.requestPort();

     await novaPorta.open({
       baudRate: 9600
     });

     porta = novaPorta;
     inicio = null;

     botaoNano.disabled = true;

     statusNano.textContent = "Conectado";
     statusNano.style.color = VERDE;

     // Limpa historico
     Plotly.restyle(grafico, {
       x: [[]],
       y: [[]]
     }, [1]);

     Plotly.relayout(grafico, {
       "xaxis.range": [0, 10]
     });

     atualizarLED(0);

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

         const texto = linha.trim();

         if (texto !== "0" && texto !== "1") {
           continue;
         }

         const estado = Number(texto);
         const agora = performance.now();

         if (inicio === null) {
           inicio = agora;
         }

         const tempo =
           (agora - inicio) / 1000;

         // Atualiza indicador
         atualizarLED(estado);

         // Atualiza grafico temporal
         Plotly.extendTraces(
           grafico,
           {
             x: [[tempo]],
             y: [[estado]]
           },
           [1],
           MAX_PONTOS
         );

         // Janela temporal movel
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

     statusNano.textContent =
       "Erro: " + erro.message;

     statusNano.style.color = VERMELHO;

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

     botaoNano.disabled = false;

     statusNano.textContent =
       "Desconectado";

     statusNano.style.color = "#666666";
   }
 };

 // O JSPlotly realiza a renderizacao inicial.
 const output = { data, layout };
