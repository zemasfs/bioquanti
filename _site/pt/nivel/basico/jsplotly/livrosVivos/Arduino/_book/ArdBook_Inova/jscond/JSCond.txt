(function () {
  "use strict";

  // ==========================================================
  // JSPLOTLY - CONDUTIVIMETRIA
  // Arduino UNO R4 + Web Serial
  //
  // Aquisicao
  // Visualizacao
  // Calibracao
  // Eventos experimentais
  // Analise
  // Exportacao
  //
  // CBIE 2026
  // ==========================================================

  // ----------------------------------------------------------
  // Remove instancia anterior
  // ----------------------------------------------------------

  if (
    window.__JSPL_TDS_APP__ &&
    typeof window.__JSPL_TDS_APP__.destroy === "function"
  ) {
    try {
      window.__JSPL_TDS_APP__.destroy();
    } catch (e) {}
  }


  // ==========================================================
  // ESTADO
  // ==========================================================

  let portaTDS = null;
  let readerTDS = null;

  let conectadoTDS = false;
  let adquirindoTDS = true;
  let destruidoTDS = false;

  let t0TDS = null;
  let inicioPausaTDS = null;
  let tempoPausadoTDS = 0;

  let ultimoPlotTDS = null;

  let dadosTDS = [];
  let dadosSuavizadosTDS = [];

  let eventosTDS = [];

  let janelaMediaTDS = 5;
  let intervaloPlotagemTDS = 0.5;

  let modoTDS = "ppm";

  // ----------------------------------------------------------
  // Conversao instrumental ADC -> TDS
  //
  // Por enquanto:
  // ppm = adc
  //
  // Mantemos internamente apenas para separar
  // resposta eletrica e calibracao quimica.
  // ----------------------------------------------------------

  let aInstrumentalTDS = 1.0;
  let bInstrumentalTDS = 0.0;


  // ----------------------------------------------------------
  // Calibracao quimica
  //
  // TDS = a * teor + b
  //
  // Para desconhecido:
  //
  // teor = (TDS - b) / a
  // ----------------------------------------------------------

  let resultadoCalTDS = null;

  let calibracaoAtivaTDS = false;

  let aSolutoTDS = null;
  let bSolutoTDS = null;
  let r2SolutoTDS = null;

  let unidadeSolutoTDS = "g/L";

  let linhasCalTDS = 4;


  // UNO R4 em 14 bits
  const ADC_MAX_R4 = 16383;

  const maxPontosTDS = 5000;


  // ==========================================================
  // LIMPEZA VISUAL
  // ==========================================================

  [
    "tds-dashboard",
    "tds-display",
    "tds-style-cbie"
  ].forEach(function (id) {

    const elemento =
      document.getElementById(id);

    if (elemento) {
      elemento.remove();
    }
  });


  // ==========================================================
  // CSS
  // ==========================================================

  const styleTDS =
    document.createElement("style");

  styleTDS.id =
    "tds-style-cbie";

  styleTDS.textContent = `

    #tds-dashboard {
      margin: 26px 0 15px 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #263238;
    }

    #tds-dashboard * {
      box-sizing: border-box;
    }

    .tds-shell {
      border: 1px solid #d7dde2;
      border-radius: 16px;

      background:
        linear-gradient(
          180deg,
          #ffffff 0%,
          #f8fafb 100%
        );

      box-shadow:
        0 8px 26px rgba(0,0,0,.08);

      overflow: hidden;
    }

    .tds-head {
      display: flex;
      justify-content: space-between;
      align-items: center;

      gap: 12px;

      padding: 16px 18px;

      border-bottom:
        1px solid #e1e6ea;

      background:
        linear-gradient(
          90deg,
          #eef6f3 0%,
          #f8fbfa 55%,
          #f4f7f8 100%
        );
    }

    .tds-title {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: .2px;
    }

    .tds-subtitle {
      margin-top: 3px;

      font-size: 12px;

      color: #66757f;
    }

    .tds-badge {
      padding: 6px 10px;

      border-radius: 999px;

      border:
        1px solid #cbd5db;

      background: #fff;

      font-size: 12px;
      font-weight: 700;

      white-space: nowrap;
    }

    .tds-grid {
      display: grid;

      grid-template-columns:
        repeat(12,1fr);

      gap: 14px;

      padding: 14px;
    }

    .tds-card {
      grid-column: span 12;

      border:
        1px solid #dde3e7;

      border-radius: 12px;

      background:
        rgba(255,255,255,.96);

      padding: 14px;

      box-shadow:
        0 2px 8px rgba(0,0,0,.035);
    }

    .tds-card h3 {
      margin:
        0 0 4px 0;

      font-size: 15px;
      font-weight: 700;
    }

    .tds-card-note {
      margin:
        0 0 12px 0;

      color: #687780;

      font-size: 12px;

      line-height: 1.4;
    }

    .tds-controls {
      display: flex;

      flex-wrap: wrap;

      gap: 9px;

      align-items: end;
    }

    .tds-field {
      display: flex;

      flex-direction: column;

      gap: 4px;

      min-width: 78px;
    }

    .tds-field label {
      font-size: 11px;

      color: #65737c;

      font-weight: 700;
    }

    .tds-input,
    .tds-select {

      height: 35px;

      padding: 6px 8px;

      border:
        1px solid #bcc8cf;

      border-radius: 8px;

      background: #fff;

      font-size: 13px;

      outline: none;
    }

    .tds-input:focus,
    .tds-select:focus {

      border-color:
        #78909c;

      box-shadow:
        0 0 0 2px
        rgba(120,144,156,.14);
    }

    .tds-readonly {

      height: 35px;

      min-width: 88px;

      display: flex;

      align-items: center;

      justify-content: center;

      padding: 6px 10px;

      border:
        1px solid #d0d9de;

      border-radius: 8px;

      background: #f6f8f9;

      font-family:
        ui-monospace,
        Menlo,
        Consolas,
        monospace;

      font-size: 12px;
    }

    .tds-btn {

      min-height: 35px;

      padding:
        7px 12px;

      border:
        1px solid #aebbc3;

      border-radius: 8px;

      background:
        linear-gradient(
          180deg,
          #fff,
          #f0f3f5
        );

      color: #263238;

      cursor: pointer;

      font-size: 12px;

      font-weight: 700;
    }

    .tds-btn:hover {

      transform:
        translateY(-1px);

      box-shadow:
        0 2px 6px
        rgba(0,0,0,.10);
    }

    .tds-btn:disabled {

      opacity: .45;

      cursor:
        not-allowed;

      transform: none;

      box-shadow: none;
    }

    .tds-btn-primary {

      background:
        linear-gradient(
          180deg,
          #e8f5ee,
          #d8eee2
        );

      border-color:
        #a9cfb8;
    }

    .tds-btn-export {

      background:
        linear-gradient(
          180deg,
          #eef4fb,
          #dceaf7
        );

      border-color:
        #b4cce2;
    }

    .tds-btn-evento {

      background:
        linear-gradient(
          180deg,
          #fff8e8,
          #f7ebc8
        );

      border-color:
        #dccb9b;
    }

    .tds-status {

      display:
        inline-flex;

      align-items:
        center;

      gap: 6px;

      height: 35px;

      padding:
        0 10px;

      border:
        1px solid #d2d9dd;

      border-radius:
        8px;

      background:
        #fafcfc;

      font-size:
        12px;

      font-weight:
        700;
    }

    .tds-dot {

      width: 8px;
      height: 8px;

      border-radius:
        50%;

      background:
        #a7b0b5;
    }

    #grafico-painel-tds {

      width:
        100%;

      height:
        445px;
    }

    .tds-eventos-lista {

      margin-top:
        10px;

      display:
        flex;

      flex-wrap:
        wrap;

      gap:
        6px;
    }

    .tds-evento-chip {

      padding:
        5px 8px;

      border:
        1px solid #d4dce0;

      border-radius:
        999px;

      background:
        #f5f8fa;

      font-size:
        11px;
    }

    .tds-cal-wrap {

      display:
        grid;

      grid-template-columns:
        minmax(290px,.95fr)
        minmax(380px,1.55fr);

      gap:
        14px;

      align-items:
        stretch;
    }

    .tds-cal-row {

      display:
        grid;

      grid-template-columns:
        1fr 1fr;

      gap:
        8px;

      margin-bottom:
        7px;
    }

    .tds-cal-row input {
      width: 100%;
    }

    .tds-cal-headrow {

      display:
        grid;

      grid-template-columns:
        1fr 1fr;

      gap:
        8px;

      margin-bottom:
        5px;

      color:
        #60717b;

      font-size:
        11px;

      font-weight:
        700;
    }

    .tds-result {

      margin-top:
        10px;

      padding:
        10px 12px;

      border:
        1px solid #d6e0e5;

      border-radius:
        9px;

      background:
        #f5f8fa;

      font-family:
        ui-monospace,
        Menlo,
        Consolas,
        monospace;

      font-size:
        12px;

      line-height:
        1.55;
    }

    #grafico-calibracao-tds {

      width:
        100%;

      height:
        355px;
    }

    .tds-footer {

      padding:
        0 16px 14px 16px;

      color:
        #819099;

      font-size:
        10px;

      text-align:
        right;
    }

    body.dark-mode
    #tds-dashboard {

      color:
        #e6ecef;
    }

    body.dark-mode
    .tds-shell,

    body.dark-mode
    .tds-card {

      background:
        #25292c;

      border-color:
        #444c51;
    }

    body.dark-mode
    .tds-head {

      background:
        #2b3033;

      border-color:
        #444c51;
    }

    body.dark-mode
    .tds-input,

    body.dark-mode
    .tds-select,

    body.dark-mode
    .tds-status,

    body.dark-mode
    .tds-badge,

    body.dark-mode
    .tds-result,

    body.dark-mode
    .tds-readonly {

      background:
        #1f2325;

      color:
        #e8edef;

      border-color:
        #4d585e;
    }

    @media
    (max-width:900px) {

      .tds-cal-wrap {
        grid-template-columns:
          1fr;
      }

      .tds-head {
        flex-direction:
          column;

        align-items:
          flex-start;
      }
    }

  `;

  document.head.appendChild(
    styleTDS
  );


  // ==========================================================
  // HELPERS
  // ==========================================================

  function elTDS(
    tag,
    classe,
    texto
  ) {

    const elemento =
      document.createElement(
        tag
      );

    if (classe) {
      elemento.className =
        classe;
    }

    if (
      texto !==
      undefined
    ) {
      elemento.textContent =
        texto;
    }

    return elemento;
  }


  function botaoTDS(
    texto,
    classeExtra
  ) {

    const b =
      elTDS(
        "button",
        "tds-btn" +
        (
          classeExtra
            ?
            " " + classeExtra
            :
            ""
        ),
        texto
      );

    b.type =
      "button";

    return b;
  }


  function campoTDS(
    rotulo,
    elemento
  ) {

    const caixa =
      elTDS(
        "div",
        "tds-field"
      );

    caixa.appendChild(
      elTDS(
        "label",
        "",
        rotulo
      )
    );

    caixa.appendChild(
      elemento
    );

    return caixa;
  }


  // ==========================================================
  // CONTAINER PRINCIPAL
  // ==========================================================

  const dashboardTDS =
    elTDS("div");

  dashboardTDS.id =
    "tds-dashboard";


  const shellTDS =
    elTDS(
      "div",
      "tds-shell"
    );


  const cabecalhoTDS =
    elTDS(
      "div",
      "tds-head"
    );


  const cabecalhoEsqTDS =
    elTDS("div");


  cabecalhoEsqTDS.appendChild(
    elTDS(
      "div",
      "tds-title",
      "Condutivimetria | Painel Instrumental"
    )
  );


  cabecalhoEsqTDS.appendChild(
    elTDS(
      "div",
      "tds-subtitle",
      "Aquisição, visualização, calibração, análise e exportação"
    )
  );


  const badgeTDS =
    elTDS(
      "div",
      "tds-badge",
      "JSPlotly + Arduino R4"
    );


  cabecalhoTDS.appendChild(
    cabecalhoEsqTDS
  );


  cabecalhoTDS.appendChild(
    badgeTDS
  );


  shellTDS.appendChild(
    cabecalhoTDS
  );


  const gridTDS =
    elTDS(
      "div",
      "tds-grid"
    );


  shellTDS.appendChild(
    gridTDS
  );


  // ==========================================================
  // CARD AQUISICAO
  // ==========================================================

  const cardAquisicaoTDS =
    elTDS(
      "section",
      "tds-card"
    );


  cardAquisicaoTDS.appendChild(
    elTDS(
      "h3",
      "",
      "Aquisição e tratamento do sinal"
    )
  );


  cardAquisicaoTDS.appendChild(
    elTDS(
      "p",
      "tds-card-note",
      "A leitura digital acompanha continuamente o Arduino. O intervalo define apenas a frequência de inclusão de pontos no experimento."
    )
  );


  const controlesTDS =
    elTDS(
      "div",
      "tds-controls"
    );


  const btnSerialTDS =
    botaoTDS(
      "Conectar Arduino",
      "tds-btn-primary"
    );


  const statusTDS =
    elTDS(
      "div",
      "tds-status"
    );


  const dotTDS =
    elTDS(
      "span",
      "tds-dot"
    );


  const statusTextoTDS =
    elTDS(
      "span",
      "",
      "Desconectado"
    );


  statusTDS.appendChild(
    dotTDS
  );


  statusTDS.appendChild(
    statusTextoTDS
  );


  const btnPausaTDS =
    botaoTDS(
      "Pausar aquisição"
    );


  btnPausaTDS.disabled =
    true;


  const inputMediaTDS =
    elTDS(
      "input",
      "tds-input"
    );


  inputMediaTDS.type =
    "number";

  inputMediaTDS.min =
    "1";

  inputMediaTDS.max =
    "100";

  inputMediaTDS.value =
    janelaMediaTDS;

  inputMediaTDS.style.width =
    "70px";


  const inputIntervaloTDS =
    elTDS(
      "input",
      "tds-input"
    );


  inputIntervaloTDS.type =
    "number";

  inputIntervaloTDS.min =
    "0.5";

  inputIntervaloTDS.step =
    "0.5";

  inputIntervaloTDS.value =
    intervaloPlotagemTDS;

  inputIntervaloTDS.style.width =
    "70px";


  const seletorModoTDS =
    elTDS(
      "select",
      "tds-select"
    );


  [
    [
      "ppm",
      "TDS (ppm)"
    ],

    [
      "teor",
      "Teor do soluto"
    ],

    [
      "adc",
      "ADC bruto"
    ],

    [
      "volts",
      "Tensão (V)"
    ]

  ].forEach(
    function (item) {

      const option =
        document.createElement(
          "option"
        );

      option.value =
        item[0];

      option.textContent =
        item[1];

      seletorModoTDS.appendChild(
        option
      );
    }
  );


  // ----------------------------------------------------------
  // Coeficientes exibidos
  // ----------------------------------------------------------

  const displayA =
    elTDS(
      "div",
      "tds-readonly",
      "--"
    );


  const displayB =
    elTDS(
      "div",
      "tds-readonly",
      "--"
    );


  const displayR2 =
    elTDS(
      "div",
      "tds-readonly",
      "--"
    );


  const btnLimparTDS =
    botaoTDS(
      "Limpar"
    );


  const btnCSV =
    botaoTDS(
      "CSV",
      "tds-btn-export"
    );


  const btnHTML =
    botaoTDS(
      "HTML",
      "tds-btn-export"
    );


  [
    btnSerialTDS,
    statusTDS,
    btnPausaTDS,

    campoTDS(
      "Média móvel",
      inputMediaTDS
    ),

    campoTDS(
      "Intervalo (s)",
      inputIntervaloTDS
    ),

    campoTDS(
      "Visualização",
      seletorModoTDS
    ),

    campoTDS(
      "a calib.",
      displayA
    ),

    campoTDS(
      "b calib.",
      displayB
    ),

    campoTDS(
      "R²",
      displayR2
    ),

    btnLimparTDS,
    btnCSV,
    btnHTML

  ].forEach(
    function (elemento) {

      controlesTDS.appendChild(
        elemento
      );
    }
  );


  cardAquisicaoTDS.appendChild(
    controlesTDS
  );


  gridTDS.appendChild(
    cardAquisicaoTDS
  );


  // ==========================================================
  // CARD GRAFICO
  // ==========================================================

  const cardGraficoTDS =
    elTDS(
      "section",
      "tds-card"
    );


  cardGraficoTDS.appendChild(
    elTDS(
      "h3",
      "",
      "Aquisição experimental"
    )
  );


  cardGraficoTDS.appendChild(
    elTDS(
      "p",
      "tds-card-note",
      "O eixo do tempo permanece ancorado em zero, preservando toda a história do experimento."
    )
  );


  const graficoPainelTDS =
    elTDS("div");


  graficoPainelTDS.id =
    "grafico-painel-tds";


  cardGraficoTDS.appendChild(
    graficoPainelTDS
  );


  // ----------------------------------------------------------
  // Widget de evento experimental
  // ----------------------------------------------------------

  const controlesEventoTDS =
    elTDS(
      "div",
      "tds-controls"
    );


  const inputEventoTDS =
    elTDS(
      "input",
      "tds-input"
    );


  inputEventoTDS.type =
    "text";


  inputEventoTDS.placeholder =
    "Ex.: + 1 mL NaCl";


  inputEventoTDS.style.width =
    "260px";


  const inputTempoEventoTDS =
    elTDS(
      "input",
      "tds-input"
    );


  inputTempoEventoTDS.type =
    "number";


  inputTempoEventoTDS.min =
    "0";


  inputTempoEventoTDS.step =
    "any";


  inputTempoEventoTDS.placeholder =
    "agora";


  inputTempoEventoTDS.style.width =
    "90px";


  const btnEventoTDS =
    botaoTDS(
      "Marcar no gráfico",
      "tds-btn-evento"
    );


  const btnLimparEventosTDS =
    botaoTDS(
      "Limpar marcações"
    );


  controlesEventoTDS.appendChild(
    campoTDS(
      "Evento / observação",
      inputEventoTDS
    )
  );


  controlesEventoTDS.appendChild(
    campoTDS(
      "Tempo (s)",
      inputTempoEventoTDS
    )
  );


  controlesEventoTDS.appendChild(
    btnEventoTDS
  );


  controlesEventoTDS.appendChild(
    btnLimparEventosTDS
  );


  cardGraficoTDS.appendChild(
    controlesEventoTDS
  );


  const listaEventosTDS =
    elTDS(
      "div",
      "tds-eventos-lista"
    );


  cardGraficoTDS.appendChild(
    listaEventosTDS
  );


  gridTDS.appendChild(
    cardGraficoTDS
  );


  // ==========================================================
  // CARD CALIBRACAO
  // ==========================================================

  const cardCalTDS =
    elTDS(
      "section",
      "tds-card"
    );


  cardCalTDS.appendChild(
    elTDS(
      "h3",
      "",
      "Calibração pelo teor do soluto"
    )
  );


  cardCalTDS.appendChild(
    elTDS(
      "p",
      "tds-card-note",
      "Informe o teor conhecido dos padrões e a resposta TDS correspondente. O ajuste fornece TDS = a·teor + b."
    )
  );


  const calWrapTDS =
    elTDS(
      "div",
      "tds-cal-wrap"
    );


  const calLeftTDS =
    elTDS("div");


  const unidadeCalTDS =
    elTDS(
      "input",
      "tds-input"
    );


  unidadeCalTDS.type =
    "text";


  unidadeCalTDS.value =
    unidadeSolutoTDS;


  unidadeCalTDS.style.width =
    "90px";


  calLeftTDS.appendChild(
    campoTDS(
      "Unidade do teor",
      unidadeCalTDS
    )
  );


  const cabecalhoTabelaCalTDS =
    elTDS(
      "div",
      "tds-cal-headrow"
    );


  cabecalhoTabelaCalTDS.innerHTML =
    "<span>Teor conhecido</span>" +
    "<span>TDS medido (ppm)</span>";


  calLeftTDS.appendChild(
    cabecalhoTabelaCalTDS
  );


  const tabelaCalTDS =
    elTDS("div");


  tabelaCalTDS.id =
    "tds-cal-tabela";


  calLeftTDS.appendChild(
    tabelaCalTDS
  );


  const botoesCalTDS =
    elTDS(
      "div",
      "tds-controls"
    );


  const btnMaisCalTDS =
    botaoTDS(
      "+ padrão"
    );


  const btnMenosCalTDS =
    botaoTDS(
      "− padrão"
    );


  const btnCalcularCalTDS =
    botaoTDS(
      "Calcular regressão",
      "tds-btn-primary"
    );


  const btnAplicarCalTDS =
    botaoTDS(
      "Usar calibração",
      "tds-btn-evento"
    );


  btnAplicarCalTDS.disabled =
    true;


  const btnLimparCalTDS =
    botaoTDS(
      "Limpar calibração"
    );


  [
    btnMaisCalTDS,
    btnMenosCalTDS,
    btnCalcularCalTDS,
    btnAplicarCalTDS,
    btnLimparCalTDS

  ].forEach(
    function (botao) {

      botoesCalTDS.appendChild(
        botao
      );
    }
  );


  calLeftTDS.appendChild(
    botoesCalTDS
  );


  const resultadoCalDivTDS =
    elTDS(
      "div",
      "tds-result"
    );


  resultadoCalDivTDS.innerHTML =
    "Insira pelo menos dois padrões e clique em <b>Calcular regressão</b>.";


  calLeftTDS.appendChild(
    resultadoCalDivTDS
  );


  const calRightTDS =
    elTDS("div");


  const graficoCalTDS =
    elTDS("div");


  graficoCalTDS.id =
    "grafico-calibracao-tds";


  calRightTDS.appendChild(
    graficoCalTDS
  );


  calWrapTDS.appendChild(
    calLeftTDS
  );


  calWrapTDS.appendChild(
    calRightTDS
  );


  cardCalTDS.appendChild(
    calWrapTDS
  );


  gridTDS.appendChild(
    cardCalTDS
  );


  // ----------------------------------------------------------
  // Rodape
  // ----------------------------------------------------------

  shellTDS.appendChild(
    elTDS(
      "div",
      "tds-footer",
      "JSPlotly | Bioquanti | CBIE 2026"
    )
  );


  dashboardTDS.appendChild(
    shellTDS
  );


  // ==========================================================
  // COLOCA TODO O PAINEL DEBAIXO DO JSPLOTLY
  // ==========================================================

  const containerPrincipalTDS =
    document.querySelector(
      ".container"
    );


  if (
    containerPrincipalTDS &&
    containerPrincipalTDS.parentNode
  ) {

    containerPrincipalTDS
      .parentNode
      .insertBefore(
        dashboardTDS,
        containerPrincipalTDS.nextSibling
      );

  } else {

    document.body.appendChild(
      dashboardTDS
    );
  }


  // ==========================================================
  // DISPLAY DIGITAL
  // ==========================================================

  const displayTDS =
    document.createElement(
      "div"
    );


  displayTDS.id =
    "tds-display";


  displayTDS.style.position =
    "absolute";


  displayTDS.style.zIndex =
    "30";


  displayTDS.style.padding =
    "9px 16px";


  displayTDS.style.border =
    "1px solid #bcc8cf";


  displayTDS.style.borderRadius =
    "11px";


  displayTDS.style.background =
    "rgba(255,255,255,.95)";


  displayTDS.style.boxShadow =
    "0 3px 10px rgba(0,0,0,.12)";


  displayTDS.style.fontFamily =
    "Arial,sans-serif";


  displayTDS.style.textAlign =
    "center";


  displayTDS.innerHTML =
    '<div style="font-size:11px;color:#687780;">Leitura instantânea</div>' +

    '<div id="tds-valor" ' +
    'style="font-size:30px;font-weight:bold;line-height:1.1;">' +
    '--</div>' +

    '<div id="tds-unidade" ' +
    'style="font-size:11px;color:#687780;">' +
    'ppm</div>';


  document.body.appendChild(
    displayTDS
  );


  function posicionarDisplayTDS() {

    const grafico =
      document.getElementById(
        "grafico-painel-tds"
      );


    if (!grafico) {
      return;
    }


    const rect =
      grafico.getBoundingClientRect();


    displayTDS.style.left =
      (
        window.scrollX +
        rect.left +
        18
      ) +
      "px";


    displayTDS.style.top =
      (
        window.scrollY +
        rect.top +
        12
      ) +
      "px";
  }


  window.addEventListener(
    "resize",
    posicionarDisplayTDS
  );


  window.addEventListener(
    "scroll",
    posicionarDisplayTDS
  );


  // ==========================================================
  // CONVERSOES
  // ==========================================================

  function ppmTDS(adc) {

    return (
      aInstrumentalTDS *
      adc +
      bInstrumentalTDS
    );
  }


  function teorSolutoTDS(
    ppm
  ) {

    if (
      !calibracaoAtivaTDS ||
      aSolutoTDS === null ||
      Math.abs(
        aSolutoTDS
      ) < 1e-12
    ) {
      return NaN;
    }

    return (
      ppm -
      bSolutoTDS
    ) /
    aSolutoTDS;
  }


  function valorTDS(
    ponto
  ) {

    if (
      modoTDS ===
      "adc"
    ) {

      return ponto.adc;
    }


    if (
      modoTDS ===
      "volts"
    ) {

      return ponto.volts;
    }


    const ppm =
      ppmTDS(
        ponto.adc
      );


    if (
      modoTDS ===
      "teor"
    ) {

      return teorSolutoTDS(
        ppm
      );
    }


    return ppm;
  }


  function unidadeTDS() {

    if (
      modoTDS ===
      "adc"
    ) {

      return "ADC";
    }


    if (
      modoTDS ===
      "volts"
    ) {

      return "V";
    }


    if (
      modoTDS ===
      "teor"
    ) {

      return unidadeSolutoTDS;
    }


    return "ppm";
  }


  function tituloEixoYTDS() {

    if (
      modoTDS ===
      "adc"
    ) {

      return "Leitura analógica (ADC)";
    }


    if (
      modoTDS ===
      "volts"
    ) {

      return "Tensão de saída (V)";
    }


    if (
      modoTDS ===
      "teor"
    ) {

      return (
        "Teor do soluto (" +
        unidadeSolutoTDS +
        ")"
      );
    }


    return "TDS (ppm)";
  }


  // ==========================================================
  // DISPLAY DIGITAL
  // ==========================================================

  let ultimoPontoInstantaneoTDS =
    null;


  function atualizarDisplayTDS(
    ponto
  ) {

    const valor =
      document.getElementById(
        "tds-valor"
      );


    const unidade =
      document.getElementById(
        "tds-unidade"
      );


    if (
      !valor ||
      !unidade
    ) {
      return;
    }


    if (
      !ponto
    ) {

      valor.textContent =
        "--";

      unidade.textContent =
        unidadeTDS();

      return;
    }


    ultimoPontoInstantaneoTDS =
      ponto;


    const v =
      valorTDS(
        ponto
      );


    if (
      modoTDS ===
      "teor" &&
      !Number.isFinite(v)
    ) {

      valor.textContent =
        "--";

    } else if (
      modoTDS ===
      "adc"
    ) {

      valor.textContent =
        v.toFixed(1);

    } else if (
      modoTDS ===
      "volts"
    ) {

      valor.textContent =
        v.toFixed(4);

    } else {

      valor.textContent =
        v.toFixed(2);
    }


    unidade.textContent =
      unidadeTDS();
  }


  // ==========================================================
  // MEDIA MOVEL
  // ==========================================================

  function mediaMovelTDS(
    indice
  ) {

    const inicio =
      Math.max(
        0,
        indice -
        janelaMediaTDS +
        1
      );


    let somaADC = 0;
    let somaV = 0;


    for (
      let i = inicio;
      i <= indice;
      i++
    ) {

      somaADC +=
        dadosTDS[i].adc;

      somaV +=
        dadosTDS[i].volts;
    }


    const n =
      indice -
      inicio +
      1;


    return {

      x:
        dadosTDS[indice].x,

      adc:
        somaADC / n,

      volts:
        somaV / n
    };
  }


  function recalcularMediaTDS() {

    dadosSuavizadosTDS =
      dadosTDS.map(
        function (
          ponto,
          indice
        ) {

          return mediaMovelTDS(
            indice
          );
        }
      );


    atualizarGraficoTDS();
  }


  // ==========================================================
  // ANOTACOES DE EVENTOS
  // ==========================================================

  function encontrarPontoMaisProximoTDS(
    tempo
  ) {

    if (
      dadosTDS.length === 0
    ) {
      return null;
    }


    let melhor =
      dadosTDS[0];


    let menorDist =
      Math.abs(
        melhor.x -
        tempo
      );


    for (
      let i = 1;
      i < dadosTDS.length;
      i++
    ) {

      const dist =
        Math.abs(
          dadosTDS[i].x -
          tempo
        );


      if (
        dist <
        menorDist
      ) {

        menorDist =
          dist;

        melhor =
          dadosTDS[i];
      }
    }


    return melhor;
  }


  function annotationsTDS() {

    return eventosTDS
      .map(
        function (
          evento,
          indice
        ) {

          const ponto =
            encontrarPontoMaisProximoTDS(
              evento.tempo
            );


          if (
            !ponto
          ) {
            return null;
          }


          const y =
            valorTDS(
              ponto
            );


          if (
            !Number.isFinite(y)
          ) {
            return null;
          }


          return {

            x:
              ponto.x,

            y:
              y,

            text:
              evento.texto,

            showarrow:
              true,

            arrowhead:
              2,

            arrowsize:
              1,

            arrowwidth:
              1.3,

            ax:
              0,

            ay:
              -45 -

              (
                indice %
                3
              ) *
              12,

bgcolor:
  temaEscuroTDS()
    ? "rgba(40,45,48,0.96)"
    : "rgba(255,255,255,0.94)",

bordercolor:
  temaEscuroTDS()
    ? "#718087"
    : "#b0bec5",

borderwidth:
  1,

borderpad:
  5,

font: {
  size:
    11,

  color:
    temaEscuroTDS()
      ? "#ffffff"
      : "#263238"
},

arrowcolor:
  temaEscuroTDS()
    ? "#d5dde1"
    : "#607d8b"
          };
        }
      )
      .filter(
        function (
          anotacao
        ) {

          return anotacao !==
            null;
        }
      );
  }


  function atualizarListaEventosTDS() {

    listaEventosTDS.innerHTML =
      "";


    eventosTDS.forEach(
      function (
        evento
      ) {

        const chip =
          elTDS(
            "span",
            "tds-evento-chip",
            evento.tempo.toFixed(1) +
            " s · " +
            evento.texto
          );


        listaEventosTDS.appendChild(
          chip
        );
      }
    );
  }


  btnEventoTDS.onclick =
    function () {

      const texto =
        inputEventoTDS
          .value
          .trim();


      if (
        !texto
      ) {

        alert(
          "Digite o evento ou observação que deseja marcar."
        );

        return;
      }


      if (
        dadosTDS.length === 0
      ) {

        alert(
          "Ainda não há dados experimentais para marcar."
        );

        return;
      }


      let tempo =
        parseFloat(
          inputTempoEventoTDS.value
        );


      if (
        !Number.isFinite(
          tempo
        )
      ) {

        tempo =
          dadosTDS[
            dadosTDS.length -
            1
          ].x;
      }


      if (
        tempo <
        0
      ) {

        tempo =
          0;
      }


      const ponto =
        encontrarPontoMaisProximoTDS(
          tempo
        );


      if (
        !ponto
      ) {
        return;
      }


      eventosTDS.push({

        tempo:
          ponto.x,

        texto:
          texto
      });


      inputEventoTDS.value =
        "";


      inputTempoEventoTDS.value =
        "";


      atualizarListaEventosTDS();

      atualizarGraficoTDS();
    };


  btnLimparEventosTDS.onclick =
    function () {

      eventosTDS =
        [];

      atualizarListaEventosTDS();

      atualizarGraficoTDS();
    };


  // ==========================================================
  // GRAFICO PRINCIPAL
  // ==========================================================

  function criarTracesTDS() {

    const xBruto =
      dadosTDS.map(
        function (
          p
        ) {

          return p.x;
        }
      );


    const yBruto =
      dadosTDS.map(
        valorTDS
      );


    const xMedia =
      dadosSuavizadosTDS.map(
        function (
          p
        ) {

          return p.x;
        }
      );


    const yMedia =
      dadosSuavizadosTDS.map(
        valorTDS
      );


    return [

      {
        x:
          xBruto,

        y:
          yBruto,

        mode:
          "lines",

        name:
          "Sinal bruto"
      },

      {
        x:
          xMedia,

        y:
          yMedia,

        mode:
          "lines",

        name:
          "Média móvel"
      }
    ];
  }

function temaEscuroTDS() {
  return document.body.classList.contains(
    "dark-mode"
  );
}

function aplicarTemaLayoutTDS(
  layout
) {

  const escuro =
    temaEscuroTDS();

  const fundo =
    escuro
      ? "#25292c"
      : "#ffffff";

  const texto =
    escuro
      ? "#e6ecef"
      : "#263238";

  const grade =
    escuro
      ? "#465057"
      : "#e2e8eb";

  layout.paper_bgcolor =
    fundo;

  layout.plot_bgcolor =
    fundo;

  layout.font = {
    color:
      texto
  };

  if (
    layout.xaxis
  ) {

    layout.xaxis.gridcolor =
      grade;

    layout.xaxis.zerolinecolor =
      grade;

    layout.xaxis.tickfont = {
      color:
        texto
    };
  }

  if (
    layout.yaxis
  ) {

    layout.yaxis.gridcolor =
      grade;

    layout.yaxis.zerolinecolor =
      grade;

    layout.yaxis.tickfont = {
      color:
        texto
    };
  }

  return layout;
}


  function criarLayoutTDS() {

    let tempoMax =
      10;


    if (
      dadosTDS.length >
      0
    ) {

      tempoMax =
        Math.max(
          10,
          dadosTDS[
            dadosTDS.length -
            1
          ].x *
          1.05
        );
    }


    const layout = {

      title:
        "Condutivimetria - aquisição em tempo real",

      xaxis: {

        title:
          "Tempo (s)",

        range: [
          0,
          tempoMax
        ],

        autorange:
          false,

        rangemode:
          "tozero"
      },

      yaxis: {

        title:
          tituloEixoYTDS(),

        autorange:
          true
      },

      margin: {

        t:
          60,

        r:
          30,

        b:
          60,

        l:
          75
      },

      showlegend:
        true,

      legend: {

        orientation:
          "h",

        x:
          0.5,

        xanchor:
          "center",

        y:
          1.08,

        yanchor:
          "bottom"
      },

      annotations:
        annotationsTDS()
    };


    // --------------------------------------------------------
    // Para ADC e volts, podemos usar uma escala fixa coerente.
    // Para ppm e teor, deixamos autoescala.
    // --------------------------------------------------------

layout.yaxis.autorange =
  true;
    
if (
  temaEscuroTDS()
) {

  layout.paper_bgcolor =
    "#25292c";

  layout.plot_bgcolor =
    "#25292c";

  layout.font = {
    color: "#e6ecef"
  };

  layout.xaxis.gridcolor =
    "#465057";

  layout.xaxis.zerolinecolor =
    "#66757f";

  layout.yaxis.gridcolor =
    "#465057";

  layout.yaxis.zerolinecolor =
    "#66757f";

} else {

  layout.paper_bgcolor =
    "#ffffff";

  layout.plot_bgcolor =
    "#ffffff";

  layout.font = {
    color: "#263238"
  };

  layout.xaxis.gridcolor =
    "#e2e8eb";

  layout.yaxis.gridcolor =
    "#e2e8eb";
}


    return layout;
  }


  function atualizarGraficoTDS() {

    Plotly.react(
      "grafico-painel-tds",
      criarTracesTDS(),
      criarLayoutTDS(),
      {
        responsive:
          true,

        displaylogo:
          false,

        scrollZoom:
          true
      }
    );


    posicionarDisplayTDS();
  }


  // ----------------------------------------------------------
  // Inicializa gráfico
  // ----------------------------------------------------------

  atualizarGraficoTDS();


  // ==========================================================
  // TEMPO
  // ==========================================================

  function tempoAtualTDS() {

    if (
      t0TDS ===
      null
    ) {

      t0TDS =
        performance.now();
    }


    return (
      performance.now() -
      t0TDS -
      tempoPausadoTDS
    ) /
    1000;
  }


  // ==========================================================
  // AQUISICAO
  // ==========================================================

  function adicionarTDS(
    adc,
    volts
  ) {

    // --------------------------------------------------------
    // Mostrador sempre recebe cada leitura serial,
    // independentemente do intervalo de plotagem.
    // --------------------------------------------------------

    const pontoInstantaneo = {

      x:
        0,

      adc:
        adc,

      volts:
        volts
    };


    atualizarDisplayTDS(
      pontoInstantaneo
    );


    // --------------------------------------------------------
    // Se pausado, o mostrador continua vivo,
    // mas não entram novos pontos.
    // --------------------------------------------------------

    if (
      !adquirindoTDS
    ) {
      return;
    }


    const agora =
      tempoAtualTDS();


    // --------------------------------------------------------
    // O intervalo define apenas quando entra novo ponto.
    // --------------------------------------------------------

    if (
      ultimoPlotTDS !==
      null &&
      agora -
      ultimoPlotTDS <
      intervaloPlotagemTDS
    ) {
      return;
    }


    ultimoPlotTDS =
      agora;


    const ponto = {

      x:
        agora,

      adc:
        adc,

      volts:
        volts
    };


    dadosTDS.push(
      ponto
    );


    dadosSuavizadosTDS.push(
      mediaMovelTDS(
        dadosTDS.length -
        1
      )
    );


    if (
      dadosTDS.length >
      maxPontosTDS
    ) {

      dadosTDS.shift();

      dadosSuavizadosTDS.shift();
    }


    atualizarGraficoTDS();
  }


  // ==========================================================
  // LIMPAR EXPERIMENTO
  // ==========================================================

  function limparTDS() {

    dadosTDS =
      [];


    dadosSuavizadosTDS =
      [];


    eventosTDS =
      [];


    t0TDS =
      null;


    inicioPausaTDS =
      null;


    tempoPausadoTDS =
      0;


    ultimoPlotTDS =
      null;


    ultimoPontoInstantaneoTDS =
      null;


    atualizarListaEventosTDS();

    atualizarDisplayTDS(
      null
    );

    atualizarGraficoTDS();
  }


  btnLimparTDS.onclick =
    limparTDS;


  // ==========================================================
  // INTERFACE
  // ==========================================================

  function atualizarInterfaceTDS() {

    if (
      conectadoTDS
    ) {

      btnSerialTDS.textContent =
        "Desconectar Arduino";


      statusTextoTDS.textContent =
        "Conectado";


      dotTDS.style.background =
        "#43a047";


      btnPausaTDS.disabled =
        false;

    } else {

      btnSerialTDS.textContent =
        "Conectar Arduino";


      statusTextoTDS.textContent =
        "Desconectado";


      dotTDS.style.background =
        "#a7b0b5";


      btnPausaTDS.disabled =
        true;
    }


    btnPausaTDS.textContent =
      adquirindoTDS
        ?
        "Pausar aquisição"
        :
        "Retomar aquisição";
  }


  // ----------------------------------------------------------
  // Media movel
  // ----------------------------------------------------------

  inputMediaTDS.onchange =
    function () {

      const valor =
        parseInt(
          this.value,
          10
        );


      if (
        Number.isFinite(
          valor
        ) &&
        valor >=
        1
      ) {

        janelaMediaTDS =
          valor;

        recalcularMediaTDS();
      }
    };


  // ----------------------------------------------------------
  // Intervalo de plotagem
  // ----------------------------------------------------------

  inputIntervaloTDS.onchange =
    function () {

      const valor =
        parseFloat(
          this.value
        );


      if (
        Number.isFinite(
          valor
        ) &&
        valor >=
        0.5
      ) {

        intervaloPlotagemTDS =
          valor;

      } else {

        intervaloPlotagemTDS =
          0.5;

        this.value =
          "0.5";
      }
    };


  // ----------------------------------------------------------
  // Mudanca de modo
  // ----------------------------------------------------------

  seletorModoTDS.onchange =
    function () {

      const novoModo =
        this.value;


      if (
        novoModo ===
        "teor" &&
        !calibracaoAtivaTDS
      ) {

        alert(
          "Ainda não há calibração química ativa."
        );


        modoTDS =
          "ppm";


        this.value =
          "ppm";

      } else {

        modoTDS =
          novoModo;
      }


      // ------------------------------------------------------
      // Recalcula imediatamente mostrador e escala
      // ------------------------------------------------------

      if (
        ultimoPontoInstantaneoTDS
      ) {

        atualizarDisplayTDS(
          ultimoPontoInstantaneoTDS
        );

      } else if (
        dadosTDS.length >
        0
      ) {

        atualizarDisplayTDS(
          dadosTDS[
            dadosTDS.length -
            1
          ]
        );

      } else {

        atualizarDisplayTDS(
          null
        );
      }


      atualizarGraficoTDS();
    };


  // ==========================================================
  // PAUSA
  // ==========================================================

  btnPausaTDS.onclick =
    function () {

      if (
        !conectadoTDS
      ) {
        return;
      }


      if (
        adquirindoTDS
      ) {

        adquirindoTDS =
          false;


        inicioPausaTDS =
          performance.now();

      } else {

        adquirindoTDS =
          true;


        if (
          inicioPausaTDS !==
          null
        ) {

          tempoPausadoTDS +=
            performance.now() -
            inicioPausaTDS;
        }


        inicioPausaTDS =
          null;
      }


      atualizarInterfaceTDS();
    };


  // ==========================================================
  // CALIBRACAO - LINHAS
  // ==========================================================

  function criarLinhaCalTDS(
    teor,
    ppm
  ) {

    const linha =
      elTDS(
        "div",
        "tds-cal-row"
      );


    const inputTeor =
      elTDS(
        "input",
        "tds-input"
      );


    inputTeor.type =
      "number";


    inputTeor.step =
      "any";


    inputTeor.placeholder =
      "ex.: 0.50";


    if (
      teor !==
      undefined
    ) {

      inputTeor.value =
        teor;
    }


    const inputPPM =
      elTDS(
        "input",
        "tds-input"
      );


    inputPPM.type =
      "number";


    inputPPM.step =
      "any";


    inputPPM.placeholder =
      "ex.: 420";


    if (
      ppm !==
      undefined
    ) {

      inputPPM.value =
        ppm;
    }


    linha.appendChild(
      inputTeor
    );


    linha.appendChild(
      inputPPM
    );


    tabelaCalTDS.appendChild(
      linha
    );
  }


  function redesenharTabelaCalTDS() {

    const anteriores =
      Array.from(
        tabelaCalTDS.querySelectorAll(
          ".tds-cal-row"
        )
      ).map(
        function (
          linha
        ) {

          const inputs =
            linha.querySelectorAll(
              "input"
            );


          return {

            teor:
              inputs[0]
                ?
                inputs[0].value
                :
                "",

            ppm:
              inputs[1]
                ?
                inputs[1].value
                :
                ""
          };
        }
      );


    tabelaCalTDS.innerHTML =
      "";


    for (
      let i = 0;
      i < linhasCalTDS;
      i++
    ) {

      const ant =
        anteriores[i] ||
        {};


      criarLinhaCalTDS(
        ant.teor,
        ant.ppm
      );
    }
  }


  redesenharTabelaCalTDS();


  btnMaisCalTDS.onclick =
    function () {

      linhasCalTDS++;

      redesenharTabelaCalTDS();
    };


  btnMenosCalTDS.onclick =
    function () {

      if (
        linhasCalTDS <=
        2
      ) {
        return;
      }


      linhasCalTDS--;

      redesenharTabelaCalTDS();
    };


  // ==========================================================
  // LEITURA DOS PADROES
  // ==========================================================

  function obterPadroesCalTDS() {

    const linhas =
      tabelaCalTDS.querySelectorAll(
        ".tds-cal-row"
      );


    const dados =
      [];


    linhas.forEach(
      function (
        linha
      ) {

        const inputs =
          linha.querySelectorAll(
            "input"
          );


        if (
          inputs.length <
          2
        ) {
          return;
        }


        const teor =
          parseFloat(
            inputs[0].value
          );


        const ppm =
          parseFloat(
            inputs[1].value
          );


        if (
          Number.isFinite(
            teor
          ) &&
          Number.isFinite(
            ppm
          )
        ) {

          dados.push({

            teor:
              teor,

            ppm:
              ppm
          });
        }
      }
    );


    return dados;
  }


  // ==========================================================
  // REGRESSAO LINEAR
  // ==========================================================

  function regressaoLinearTDS(
    dados
  ) {

    const n =
      dados.length;


    if (
      n <
      2
    ) {
      return null;
    }


    let sx = 0;
    let sy = 0;

    let sxx = 0;
    let syy = 0;
    let sxy = 0;


    dados.forEach(
      function (
        ponto
      ) {

        const x =
          ponto.teor;


        const y =
          ponto.ppm;


        sx += x;
        sy += y;

        sxx +=
          x *
          x;

        syy +=
          y *
          y;

        sxy +=
          x *
          y;
      }
    );


    const denominador =
      n *
      sxx -
      sx *
      sx;


    if (
      Math.abs(
        denominador
      ) <
      1e-15
    ) {
      return null;
    }


    const a =
      (
        n *
        sxy -
        sx *
        sy
      ) /
      denominador;


    const b =
      (
        sy -
        a *
        sx
      ) /
      n;


    const denominadorR =
      Math.sqrt(
        (
          n *
          sxx -
          sx *
          sx
        ) *
        (
          n *
          syy -
          sy *
          sy
        )
      );


    let r =
      0;


    if (
      denominadorR >
      0
    ) {

      r =
        (
          n *
          sxy -
          sx *
          sy
        ) /
        denominadorR;
    }


    return {

      a:
        a,

      b:
        b,

      r2:
        r *
        r
    };
  }


  // ==========================================================
  // GRAFICO DE CALIBRACAO
  // ==========================================================

function desenharCalibracaoTDS(
  dados,
  resultado
) {

  // ----------------------------------------------------------
  // Sem dados
  // ----------------------------------------------------------

  if (
    !dados ||
    dados.length === 0
  ) {

    const layoutVazio =
      aplicarTemaLayoutTDS({

        title:
          "Curva de calibração",

        xaxis: {
          title:
            "Teor do soluto (" +
            unidadeSolutoTDS +
            ")"
        },

        yaxis: {
          title:
            "TDS medido (ppm)"
        },

        margin: {
          t: 45,
          r: 20,
          b: 60,
          l: 70
        }
      });

    Plotly.react(
      "grafico-calibracao-tds",
      [],
      layoutVazio,
      {
        responsive:
          true,

        displaylogo:
          false
      }
    );

    return;
  }


  // ----------------------------------------------------------
  // Pontos experimentais
  // ----------------------------------------------------------

  const xs =
    dados.map(
      function (p) {
        return p.teor;
      }
    );


  const ys =
    dados.map(
      function (p) {
        return p.ppm;
      }
    );


  const traces = [

    {
      x:
        xs,

      y:
        ys,

      mode:
        "markers",

      type:
        "scatter",

      name:
        "Padrões",

      marker: {
        size:
          9
      }
    }
  ];


  // ----------------------------------------------------------
  // Reta de regressão
  // ----------------------------------------------------------

  if (
    resultado
  ) {

    const xmin =
      Math.min.apply(
        null,
        xs
      );


    const xmax =
      Math.max.apply(
        null,
        xs
      );


    const margem =
      (
        xmax -
        xmin
      ) *
      0.08 ||
      1;


    const xreta = [

      xmin -
      margem,

      xmax +
      margem
    ];


    const yreta =
      xreta.map(
        function (x) {

          return (
            resultado.a *
            x +
            resultado.b
          );
        }
      );


    traces.push({

      x:
        xreta,

      y:
        yreta,

      mode:
        "lines",

      type:
        "scatter",

      name:
        "Ajuste linear"
    });
  }


  // ----------------------------------------------------------
  // Layout com tema
  // ----------------------------------------------------------

  const layoutCal =
    aplicarTemaLayoutTDS({

      title:
        "Curva de calibração",

      xaxis: {

        title:
          "Teor do soluto (" +
          unidadeSolutoTDS +
          ")"
      },

      yaxis: {

        title:
          "TDS medido (ppm)"
      },

      margin: {

        t:
          45,

        r:
          20,

        b:
          60,

        l:
          70
      },

      legend: {

        orientation:
          "h",

        x:
          0.5,

        xanchor:
          "center",

        y:
          1.08
      }
    });


  Plotly.react(
    "grafico-calibracao-tds",
    traces,
    layoutCal,
    {

      responsive:
        true,

      displaylogo:
        false
    }
  );
}


  desenharCalibracaoTDS(
    [],
    null
  );


  // ==========================================================
  // CALCULAR REGRESSAO
  // ==========================================================

  btnCalcularCalTDS.onclick =
    function () {

      unidadeSolutoTDS =
        unidadeCalTDS
          .value
          .trim() ||
        "unid.";


      const dados =
        obterPadroesCalTDS();


      if (
        dados.length <
        2
      ) {

        alert(
          "Informe pelo menos dois padrões válidos."
        );

        return;
      }


      const resultado =
        regressaoLinearTDS(
          dados
        );


      if (
        !resultado
      ) {

        alert(
          "Não foi possível calcular a regressão. Verifique os valores informados."
        );

        return;
      }


      resultadoCalTDS = {

        dados:
          dados,

        a:
          resultado.a,

        b:
          resultado.b,

        r2:
          resultado.r2
      };


      btnAplicarCalTDS.disabled =
        false;


      resultadoCalDivTDS.innerHTML =

        "<b>Reta de calibração</b><br>" +

        "TDS = " +
        resultado.a.toFixed(6) +
        " × teor + " +
        resultado.b.toFixed(6) +

        "<br>" +

        "R² = " +
        resultado.r2.toFixed(6) +

        "<br><br>" +

        "<b>Para amostra desconhecida</b><br>" +

        "teor = (TDS − " +
        resultado.b.toFixed(6) +
        ") / " +
        resultado.a.toFixed(6);


      desenharCalibracaoTDS(
        dados,
        resultado
      );
    };


  // ==========================================================
  // USAR CALIBRACAO
  // ==========================================================

  btnAplicarCalTDS.onclick =
    function () {

      if (
        !resultadoCalTDS
      ) {
        return;
      }


      aSolutoTDS =
        resultadoCalTDS.a;


      bSolutoTDS =
        resultadoCalTDS.b;


      r2SolutoTDS =
        resultadoCalTDS.r2;


      calibracaoAtivaTDS =
        true;


      unidadeSolutoTDS =
        unidadeCalTDS
          .value
          .trim() ||
        "unid.";


      // ------------------------------------------------------
      // Atualiza os indicadores a, b e R²
      // ------------------------------------------------------

      displayA.textContent =
        aSolutoTDS.toFixed(
          5
        );


      displayB.textContent =
        bSolutoTDS.toFixed(
          5
        );


      displayR2.textContent =
        r2SolutoTDS.toFixed(
          5
        );


      badgeTDS.textContent =
        "Calibração ativa | R² = " +
        r2SolutoTDS.toFixed(
          4
        );


      btnAplicarCalTDS.textContent =
        "Calibração em uso";


      // ------------------------------------------------------
      // Muda automaticamente para teor
      // ------------------------------------------------------

      modoTDS =
        "teor";


      seletorModoTDS.value =
        "teor";


      // ------------------------------------------------------
      // Importante:
      // recalcula também o mostrador instantâneo
      // ------------------------------------------------------

      if (
        ultimoPontoInstantaneoTDS
      ) {

        atualizarDisplayTDS(
          ultimoPontoInstantaneoTDS
        );

      } else if (
        dadosTDS.length >
        0
      ) {

        atualizarDisplayTDS(
          dadosTDS[
            dadosTDS.length -
            1
          ]
        );
      }


      atualizarGraficoTDS();
    };


  // ==========================================================
  // LIMPAR CALIBRACAO
  // ==========================================================

  btnLimparCalTDS.onclick =
    function () {

      resultadoCalTDS =
        null;


      calibracaoAtivaTDS =
        false;


      aSolutoTDS =
        null;


      bSolutoTDS =
        null;


      r2SolutoTDS =
        null;


      displayA.textContent =
        "--";


      displayB.textContent =
        "--";


      displayR2.textContent =
        "--";


      badgeTDS.textContent =
        "JSPlotly + Arduino R4";


      btnAplicarCalTDS.disabled =
        true;


      btnAplicarCalTDS.textContent =
        "Usar calibração";


      modoTDS =
        "ppm";


      seletorModoTDS.value =
        "ppm";


      resultadoCalDivTDS.innerHTML =
        "Insira pelo menos dois padrões e clique em <b>Calcular regressão</b>.";


      tabelaCalTDS
        .querySelectorAll(
          "input"
        )
        .forEach(
          function (
            input
          ) {

            input.value =
              "";
          }
        );


      desenharCalibracaoTDS(
        [],
        null
      );


      if (
        ultimoPontoInstantaneoTDS
      ) {

        atualizarDisplayTDS(
          ultimoPontoInstantaneoTDS
        );

      } else {

        atualizarDisplayTDS(
          null
        );
      }


      atualizarGraficoTDS();
    };
    
  // ==========================================================
  // CSV
  // ==========================================================

  function exportarCSVTDS() {

    if (
      dadosTDS.length ===
      0
    ) {

      alert(
        "Não há dados para exportar."
      );

      return;
    }


    let csv =
      "tempo_s,adc,volts,tds_ppm";


    if (
      calibracaoAtivaTDS
    ) {

      csv +=
        ",teor_" +
        unidadeSolutoTDS.replace(
          /[^a-zA-Z0-9]/g,
          "_"
        );
    }


    csv +=
      ",adc_media,volts_media,tds_ppm_media";


    if (
      calibracaoAtivaTDS
    ) {

      csv +=
        ",teor_media_" +
        unidadeSolutoTDS.replace(
          /[^a-zA-Z0-9]/g,
          "_"
        );
    }


    csv +=
      "\n";


    for (
      let i = 0;
      i < dadosTDS.length;
      i++
    ) {

      const p =
        dadosTDS[i];


      const m =
        dadosSuavizadosTDS[i];


      const ppm =
        ppmTDS(
          p.adc
        );


      const ppmMedia =
        ppmTDS(
          m.adc
        );


      csv +=
        p.x.toFixed(3) +
        "," +
        p.adc.toFixed(2) +
        "," +
        p.volts.toFixed(4) +
        "," +
        ppm.toFixed(4);


      if (
        calibracaoAtivaTDS
      ) {

        const teor =
          teorSolutoTDS(
            ppm
          );


        csv +=
          "," +
          (
            Number.isFinite(
              teor
            )
              ?
              teor.toFixed(6)
              :
              ""
          );
      }


      csv +=
        "," +
        m.adc.toFixed(2) +
        "," +
        m.volts.toFixed(4) +
        "," +
        ppmMedia.toFixed(4);


      if (
        calibracaoAtivaTDS
      ) {

        const teorMedia =
          teorSolutoTDS(
            ppmMedia
          );


        csv +=
          "," +
          (
            Number.isFinite(
              teorMedia
            )
              ?
              teorMedia.toFixed(6)
              :
              ""
          );
      }


      csv +=
        "\n";
    }


    // --------------------------------------------------------
    // Eventos no final do CSV
    // --------------------------------------------------------

    if (
      eventosTDS.length >
      0
    ) {

      csv +=
        "\nEVENTOS\n";


      csv +=
        "tempo_s,descricao\n";


      eventosTDS.forEach(
        function (
          evento
        ) {

          const textoSeguro =
            String(
              evento.texto
            )
              .replace(
                /"/g,
                '""'
              );


          csv +=
            evento.tempo.toFixed(3) +
            ',"' +
            textoSeguro +
            '"\n';
        }
      );
    }


    const blob =
      new Blob(
        [csv],
        {
          type:
            "text/csv;charset=utf-8;"
        }
      );


    const url =
      URL.createObjectURL(
        blob
      );


    const link =
      document.createElement(
        "a"
      );


    link.href =
      url;


    link.download =
      "condutivimetria_JSPlotly.csv";


    document.body.appendChild(
      link
    );


    link.click();


    document.body.removeChild(
      link
    );


    setTimeout(
      function () {

        URL.revokeObjectURL(
          url
        );

      },
      500
    );
  }


  btnCSV.onclick =
    exportarCSVTDS;


  // ==========================================================
  // ESCAPE HTML
  // ==========================================================

  function escaparHTMLTDS(
    texto
  ) {

    return String(
      texto
    )
      .replace(
        /&/g,
        "&amp;"
      )
      .replace(
        /</g,
        "&lt;"
      )
      .replace(
        />/g,
        "&gt;"
      )
      .replace(
        /"/g,
        "&quot;"
      )
      .replace(
        /'/g,
        "&#039;"
      );
  }


  // ==========================================================
  // EXPORTACAO HTML
  // ==========================================================

  function exportarHTMLTDS() {

    if (
      dadosTDS.length ===
      0
    ) {

      alert(
        "Não há dados experimentais para exportar."
      );

      return;
    }


    // --------------------------------------------------------
    // Dados do gráfico principal
    // --------------------------------------------------------

    const dataExp =
      criarTracesTDS();


    const layoutExp =
      criarLayoutTDS();


    // --------------------------------------------------------
    // Eventos também no HTML
    // --------------------------------------------------------

    layoutExp.annotations =
      annotationsTDS();


    // --------------------------------------------------------
    // Calibração
    // --------------------------------------------------------

    let dataCal =
      [];


    let layoutCal =
      null;


    if (
      resultadoCalTDS
    ) {

      const dadosCal =
        resultadoCalTDS.dados;


      const xs =
        dadosCal.map(
          function (
            p
          ) {

            return p.teor;
          }
        );


      const ys =
        dadosCal.map(
          function (
            p
          ) {

            return p.ppm;
          }
        );


      const xmin =
        Math.min.apply(
          null,
          xs
        );


      const xmax =
        Math.max.apply(
          null,
          xs
        );


      const margem =
        (
          xmax -
          xmin
        ) *
        0.08 ||
        1;


      const xreta = [

        xmin -
        margem,

        xmax +
        margem
      ];


      const yreta =
        xreta.map(
          function (
            x
          ) {

            return (
              resultadoCalTDS.a *
              x +
              resultadoCalTDS.b
            );
          }
        );


      dataCal = [

        {
          x:
            xs,

          y:
            ys,

          mode:
            "markers",

          type:
            "scatter",

          name:
            "Padrões",

          marker: {
            size:
              9
          }
        },

        {
          x:
            xreta,

          y:
            yreta,

          mode:
            "lines",

          type:
            "scatter",

          name:
            "Ajuste linear"
        }
      ];


      layoutCal = {

        title:
          "Curva de calibração",

        xaxis: {

          title:
            "Teor do soluto (" +
            unidadeSolutoTDS +
            ")"
        },

        yaxis: {

          title:
            "TDS medido (ppm)"
        },

        margin: {

          t:
            55,

          r:
            25,

          b:
            65,

          l:
            75
        },

        showlegend:
          true
      };
    }


    // --------------------------------------------------------
    // Tabela experimental
    // --------------------------------------------------------

    let tabelaHTML =

      "<table>" +

      "<thead>" +

      "<tr>" +

      "<th>Tempo (s)</th>" +

      "<th>ADC</th>" +

      "<th>V</th>" +

      "<th>TDS (ppm)</th>";


    if (
      calibracaoAtivaTDS
    ) {

      tabelaHTML +=

        "<th>Teor (" +

        escaparHTMLTDS(
          unidadeSolutoTDS
        ) +

        ")</th>";
    }


    tabelaHTML +=

      "<th>ADC média</th>" +

      "<th>V média</th>" +

      "<th>TDS média (ppm)</th>";


    if (
      calibracaoAtivaTDS
    ) {

      tabelaHTML +=

        "<th>Teor médio (" +

        escaparHTMLTDS(
          unidadeSolutoTDS
        ) +

        ")</th>";
    }


    tabelaHTML +=

      "</tr>" +

      "</thead>" +

      "<tbody>";


    for (
      let i = 0;
      i < dadosTDS.length;
      i++
    ) {

      const p =
        dadosTDS[i];


      const m =
        dadosSuavizadosTDS[i];


      const ppm =
        ppmTDS(
          p.adc
        );


      const ppmMedia =
        ppmTDS(
          m.adc
        );


      tabelaHTML +=

        "<tr>" +

        "<td>" +
        p.x.toFixed(3) +
        "</td>" +

        "<td>" +
        p.adc.toFixed(2) +
        "</td>" +

        "<td>" +
        p.volts.toFixed(4) +
        "</td>" +

        "<td>" +
        ppm.toFixed(4) +
        "</td>";


      if (
        calibracaoAtivaTDS
      ) {

        const teor =
          teorSolutoTDS(
            ppm
          );


        tabelaHTML +=

          "<td>" +

          (
            Number.isFinite(
              teor
            )
              ?
              teor.toFixed(6)
              :
              ""
          ) +

          "</td>";
      }


      tabelaHTML +=

        "<td>" +
        m.adc.toFixed(2) +
        "</td>" +

        "<td>" +
        m.volts.toFixed(4) +
        "</td>" +

        "<td>" +
        ppmMedia.toFixed(4) +
        "</td>";


      if (
        calibracaoAtivaTDS
      ) {

        const teorMedia =
          teorSolutoTDS(
            ppmMedia
          );


        tabelaHTML +=

          "<td>" +

          (
            Number.isFinite(
              teorMedia
            )
              ?
              teorMedia.toFixed(6)
              :
              ""
          ) +

          "</td>";
      }


      tabelaHTML +=
        "</tr>";
    }


    tabelaHTML +=

      "</tbody>" +

      "</table>";


    // --------------------------------------------------------
    // Tabela de eventos
    // --------------------------------------------------------

    let blocoEventosHTML =
      "";


    if (
      eventosTDS.length >
      0
    ) {

      let linhasEventos =
        "";


      eventosTDS.forEach(
        function (
          evento
        ) {

          linhasEventos +=

            "<tr>" +

            "<td>" +
            evento.tempo.toFixed(2) +
            "</td>" +

            "<td style=\"text-align:left;\">" +
            escaparHTMLTDS(
              evento.texto
            ) +
            "</td>" +

            "</tr>";
        }
      );


      blocoEventosHTML =

        '<section class="card">' +

        "<h2>Eventos experimentais</h2>" +

        '<div class="table-wrap">' +

        "<table>" +

        "<thead>" +

        "<tr>" +

        "<th>Tempo (s)</th>" +

        "<th>Evento / observação</th>" +

        "</tr>" +

        "</thead>" +

        "<tbody>" +

        linhasEventos +

        "</tbody>" +

        "</table>" +

        "</div>" +

        "</section>";
    }


    // --------------------------------------------------------
    // Bloco de calibração
    // --------------------------------------------------------

    let blocoCalHTML =
      "";


    if (
      resultadoCalTDS
    ) {

      blocoCalHTML =

        '<section class="card">' +

        "<h2>Calibração</h2>" +

        '<div class="eq">' +

        "TDS = " +

        resultadoCalTDS
          .a
          .toFixed(
            6
          ) +

        " × teor + " +

        resultadoCalTDS
          .b
          .toFixed(
            6
          ) +

        "<br>" +

        "R² = " +

        resultadoCalTDS
          .r2
          .toFixed(
            6
          ) +

        "<br><br>" +

        "teor = (TDS − " +

        resultadoCalTDS
          .b
          .toFixed(
            6
          ) +

        ") / " +

        resultadoCalTDS
          .a
          .toFixed(
            6
          ) +

        "</div>" +

        '<div id="grafico-cal" class="grafico"></div>' +

        "</section>";
    }


    // --------------------------------------------------------
    // HTML completo
    // --------------------------------------------------------

    const html =

      '<!DOCTYPE html>' +

      '<html lang="pt-BR">' +

      "<head>" +

      '<meta charset="UTF-8">' +

      '<meta name="viewport" content="width=device-width,initial-scale=1.0">' +

      "<title>Condutivimetria - JSPlotly</title>" +

'<script src="https://cdn.plot.ly/plotly-2.20.0.min.js"><\/script>' +

      "<style>" +

      "body{" +

      "font-family:Arial,Helvetica,sans-serif;" +

      "margin:0;" +

      "padding:28px;" +

      "background:#f4f7f8;" +

      "color:#263238;" +

      "}" +

      ".container{" +

      "max-width:1200px;" +

      "margin:auto;" +

      "}" +

      ".top{" +

      "margin-bottom:20px;" +

      "}" +

      ".top h1{" +

      "margin:0 0 5px 0;" +

      "font-size:26px;" +

      "}" +

      ".top p{" +

      "margin:0;" +

      "color:#6b7a82;" +

      "}" +

      ".meta{" +

      "display:flex;" +

      "flex-wrap:wrap;" +

      "gap:8px;" +

      "margin-top:10px;" +

      "}" +

      ".pill{" +

      "padding:6px 9px;" +

      "border:1px solid #d5dde1;" +

      "border-radius:999px;" +

      "background:#fff;" +

      "font-size:11px;" +

      "}" +

      ".card{" +

      "background:#fff;" +

      "border:1px solid #d8e0e4;" +

      "border-radius:14px;" +

      "padding:18px;" +

      "margin-bottom:18px;" +

      "box-shadow:0 5px 18px rgba(0,0,0,.06);" +

      "}" +

      ".grafico{" +

      "width:100%;" +

      "height:460px;" +

      "}" +

      ".eq{" +

      "padding:12px 14px;" +

      "background:#f5f8fa;" +

      "border:1px solid #dbe3e7;" +

      "border-radius:9px;" +

      "font-family:monospace;" +

      "line-height:1.6;" +

      "margin-bottom:12px;" +

      "}" +

      ".table-wrap{" +

      "overflow:auto;" +

      "max-height:520px;" +

      "border:1px solid #dde4e8;" +

      "border-radius:9px;" +

      "}" +

      "table{" +

      "border-collapse:collapse;" +

      "width:100%;" +

      "font-size:12px;" +

      "}" +

      "th,td{" +

      "padding:7px 9px;" +

      "border-bottom:1px solid #e4e9ec;" +

      "text-align:right;" +

      "white-space:nowrap;" +

      "}" +

      "th{" +

      "position:sticky;" +

      "top:0;" +

      "background:#edf2f4;" +

      "z-index:2;" +

      "}" +

      ".footer{" +

      "text-align:right;" +

      "font-size:10px;" +

      "color:#819099;" +

      "margin-top:16px;" +

      "}" +

      "</style>" +

      "</head>" +

      "<body>" +

      '<div class="container">' +

      '<div class="top">' +

      "<h1>Condutivimetria</h1>" +

      "<p>Aquisição, visualização, calibração, análise e exportação de dados</p>" +

      '<div class="meta">' +

      '<span class="pill">JSPlotly</span>' +

      '<span class="pill">Intervalo: ' +

      intervaloPlotagemTDS +

      " s</span>" +

      '<span class="pill">Média móvel: ' +

      janelaMediaTDS +

      "</span>" +

      '<span class="pill">Modo: ' +

      escaparHTMLTDS(
        unidadeTDS()
      ) +

      "</span>" +

      (
        calibracaoAtivaTDS
          ?
          (
            '<span class="pill">R² = ' +

            r2SolutoTDS.toFixed(
              5
            ) +

            "</span>"
          )
          :
          ""
      ) +

      "</div>" +

      "</div>" +

      '<section class="card">' +

      "<h2>Experimento</h2>" +

      '<div id="grafico-exp" class="grafico"></div>' +

      "</section>" +

      blocoCalHTML +

      blocoEventosHTML +

      '<section class="card">' +

      "<h2>Dados experimentais</h2>" +

      '<div class="table-wrap">' +

      tabelaHTML +

      "</div>" +

      "</section>" +

      '<div class="footer">' +

      "JSPlotly | Bioquanti | CBIE 2026" +

      "</div>" +

      "</div>" +

      "<script>" +

      "const dataExp=" +

      JSON.stringify(
        dataExp
      ) +

      ";" +

      "const layoutExp=" +

      JSON.stringify(
        layoutExp
      ) +

      ";" +

      'Plotly.newPlot("grafico-exp",dataExp,layoutExp,{responsive:true,displaylogo:false});' +

      (
        resultadoCalTDS
          ?
          (
            "const dataCal=" +

            JSON.stringify(
              dataCal
            ) +

            ";" +

            "const layoutCal=" +

            JSON.stringify(
              layoutCal
            ) +

            ";" +

            'Plotly.newPlot("grafico-cal",dataCal,layoutCal,{responsive:true,displaylogo:false});'
          )
          :
          ""
      ) +

"<\/script>" +
      "</body>" +

      "</html>";


    // --------------------------------------------------------
    // Faz o download
    // --------------------------------------------------------

    const blob =
      new Blob(
        [html],
        {
          type:
            "text/html;charset=utf-8"
        }
      );


    const url =
      URL.createObjectURL(
        blob
      );


    const link =
      document.createElement(
        "a"
      );


    link.href =
      url;


    link.download =
      "condutivimetria_JSPlotly.html";


    document.body.appendChild(
      link
    );


    link.click();


    document.body.removeChild(
      link
    );


    // importante:
    // não revoga imediatamente para evitar arquivo vazio
    setTimeout(
      function () {

        URL.revokeObjectURL(
          url
        );

      },
      1500
    );
  }


  btnHTML.onclick =
    exportarHTMLTDS;


  // ==========================================================
  // WEB SERIAL
  // ==========================================================

  async function conectarTDS() {

    try {

      if (
        !(
          "serial" in
          navigator
        )
      ) {

        alert(
          "Web Serial não está disponível neste navegador."
        );

        return;
      }


      portaTDS =
        await navigator
          .serial
          .requestPort();


      await portaTDS.open({

        baudRate:
          115200
      });


      conectadoTDS =
        true;


      adquirindoTDS =
        true;


      atualizarInterfaceTDS();


      const decoder =
        new TextDecoderStream();


      portaTDS
        .readable
        .pipeTo(
          decoder.writable
        )
        .catch(
          function () {}
        );


      readerTDS =
        decoder
          .readable
          .getReader();


      let buffer =
        "";


      while (
        conectadoTDS &&
        !destruidoTDS
      ) {

        const resultado =
          await readerTDS.read();


        if (
          resultado.done
        ) {
          break;
        }


        if (
          !resultado.value
        ) {
          continue;
        }


        buffer +=
          resultado.value;


        const linhas =
          buffer.split(
            "\n"
          );


        buffer =
          linhas.pop();


        for (
          const linhaBruta
          of linhas
        ) {

          const linha =
            linhaBruta.trim();


          // --------------------------------------------------
          // Formato esperado:
          //
          // TDSRAW:8354.2,V:2.5500
          // --------------------------------------------------

          const match =
            linha.match(
              /^TDSRAW\s*:\s*([0-9.+-]+)\s*,\s*V\s*:\s*([0-9.+-]+)$/i
            );


          if (
            match
          ) {

            const adc =
              parseFloat(
                match[1]
              );


            const volts =
              parseFloat(
                match[2]
              );


            if (
              Number.isFinite(
                adc
              ) &&
              Number.isFinite(
                volts
              )
            ) {

              adicionarTDS(
                adc,
                volts
              );
            }
          }
        }
      }

    } catch (
      erro
    ) {

      console.error(
        "Erro na conexão serial:",
        erro
      );


      if (
        erro.name !==
        "NotFoundError"
      ) {

        alert(
          "Erro na conexão serial: " +
          erro.message
        );
      }

    } finally {

      if (
        conectadoTDS
      ) {

        await desconectarTDS();
      }
    }
  }


  async function desconectarTDS() {

    conectadoTDS =
      false;


    adquirindoTDS =
      false;


    if (
      readerTDS
    ) {

      try {

        await readerTDS.cancel();

      } catch (e) {}


      try {

        readerTDS.releaseLock();

      } catch (e) {}


      readerTDS =
        null;
    }


    if (
      portaTDS
    ) {

      try {

        await portaTDS.close();

      } catch (e) {}


      portaTDS =
        null;
    }


    atualizarInterfaceTDS();
  }


  btnSerialTDS.onclick =
    async function () {

      if (
        conectadoTDS
      ) {

        await desconectarTDS();

      } else {

        await conectarTDS();
      }
    };


  // ==========================================================
  // ESTADO INICIAL
  // ==========================================================

  atualizarInterfaceTDS();


  atualizarDisplayTDS(
    null
  );


  atualizarListaEventosTDS();


  setTimeout(
    posicionarDisplayTDS,
    150
  );

const observerTemaTDS =
  new MutationObserver(
    function () {

      atualizarGraficoTDS();

      if (
        resultadoCalTDS
      ) {

        desenharCalibracaoTDS(
          resultadoCalTDS.dados,
          resultadoCalTDS
        );

      } else {

        desenharCalibracaoTDS(
          [],
          null
        );
      }
    }
  );

observerTemaTDS.observe(
  document.body,
  {
    attributes: true,
    attributeFilter: [
      "class"
    ]
  }
);

  // ==========================================================
  // DESTRUICAO SEGURA
  // ==========================================================

  window.__JSPL_TDS_APP__ = {

    destroy:
      function () {

        destruidoTDS =
          true;


        conectadoTDS =
          false;


        window.removeEventListener(
          "resize",
          posicionarDisplayTDS
        );


        window.removeEventListener(
          "scroll",
          posicionarDisplayTDS
        );


        try {

          if (
            readerTDS
          ) {

            readerTDS.cancel();
          }

        } catch (e) {}

try {
  observerTemaTDS.disconnect();
} catch (e) {}

        try {

          if (
            readerTDS
          ) {

            readerTDS.releaseLock();
          }

        } catch (e) {}


        try {

          if (
            portaTDS
          ) {

            portaTDS.close();
          }

        } catch (e) {}


        [
          "tds-dashboard",
          "tds-display",
          "tds-style-cbie"
        ].forEach(
          function (
            id
          ) {

            const elemento =
              document.getElementById(
                id
              );


            if (
              elemento
            ) {

              elemento.remove();
            }
          }
        );
      }
  };

})();
