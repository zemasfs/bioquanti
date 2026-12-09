(function () {
  "use strict";

  // ============================================================
  // JSCOND - Simulador Interativo de Condutometria
  // JSPlotly | Bioquanti | CBIE 2026
  // ============================================================

  if (
    window.__JSCOND_APP__ &&
    typeof window.__JSCOND_APP__.destroy === "function"
  ) {
    try {
      window.__JSCOND_APP__.destroy();
    } catch (e) {}
  }

  // ------------------------------------------------------------
  // Estado
  // ------------------------------------------------------------

  let destruido = false;
  let rodando = true;

  let tempo0 = performance.now();
  let ultimoTick = performance.now();

  let kappaAtual = 0.015;
  let kappaAlvo = 0.015;

  let volumeRelativo = 1.0;

  let contribuicaoNaCl = 0;
  let contribuicaoCaCl2 = 0;

  let dados = [];
  let eventos = [];

  const intervaloMs = 250;
  const tauSeg = 2.2;

  // ------------------------------------------------------------
  // Materiais dos eletrodos
  // sigmaMSm = condutividade eletrica aproximada do material
  // fator = fator instrumental/interface simplificado
  // ------------------------------------------------------------

  const materiais = {

    "Platina": {
      sigmaMSm: 9.4,
      fator: 1.00,
      nota:
        "referência estável; baixa polarização simulada"
    },

    "Grafite": {
      sigmaMSm: 0.10,
      fator: 0.94,
      nota:
        "boa opção didática; superfície variável"
    },

    "Aço inox": {
      sigmaMSm: 1.4,
      fator: 0.90,
      nota:
        "robusto; resposta interfacial moderada"
    },

    "Latão": {
      sigmaMSm: 15.0,
      fator: 0.86,
      nota:
        "alta condutividade metálica; interface menos ideal"
    },

    "Zinco": {
      sigmaMSm: 17.0,
      fator: 0.78,
      nota:
        "mais reativo; maior perturbação interfacial simulada"
    },

    "Cobre": {
      sigmaMSm: 58.0,
      fator: 0.84,
      nota:
        "excelente condutor metálico; superfície reativa"
    }
  };

  // ------------------------------------------------------------
  // Reagentes
  // deltas em mS/cm no modelo didático
  // ------------------------------------------------------------

  const reagentes = {

    naclBaixo: {
      rotulo:
        "+ NaCl (baixo teor)",
      delta:
        0.18
    },

    naclAlto: {
      rotulo:
        "+ NaCl (alto teor)",
      delta:
        0.65
    },

    cacl2: {
      rotulo:
        "+ CaCl2",
      delta:
        0.90
    }
  };

  // ------------------------------------------------------------
  // Limpeza visual anterior
  // ------------------------------------------------------------

  [
    "jscond-dashboard",
    "jscond-style"
  ].forEach(
    function (id) {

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

  // ============================================================
  // CSS
  // ============================================================

  const style =
    document.createElement(
      "style"
    );

  style.id =
    "jscond-style";

  style.textContent = `

    #jscond-dashboard {
      margin: 26px 0 18px 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #263238;
    }

    #jscond-dashboard * {
      box-sizing: border-box;
    }

    .jsc-shell {
      border: 1px solid #d7dde2;
      border-radius: 16px;
      overflow: hidden;

      background:
        linear-gradient(
          180deg,
          #ffffff 0%,
          #f8fafb 100%
        );

      box-shadow:
        0 8px 26px
        rgba(0,0,0,.08);
    }

    .jsc-head {
      padding: 16px 18px;

      display: flex;
      justify-content: space-between;
      align-items: center;

      gap: 12px;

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

    .jsc-title {
      font-size: 21px;
      font-weight: 800;
      letter-spacing: .2px;
    }

    .jsc-subtitle {
      margin-top: 3px;

      font-size: 12px;

      color: #66757f;
    }

    .jsc-badge {
      padding: 6px 10px;

      border-radius: 999px;

      border:
        1px solid #cbd5db;

      background: #fff;

      font-size: 11px;
      font-weight: 800;

      white-space: nowrap;
    }

    .jsc-grid {
      display: grid;

      grid-template-columns:
        repeat(12,1fr);

      gap: 14px;

      padding: 14px;
    }

    .jsc-card {
      grid-column: span 12;

      border:
        1px solid #dde3e7;

      border-radius: 12px;

      background:
        rgba(255,255,255,.97);

      padding: 14px;

      box-shadow:
        0 2px 8px
        rgba(0,0,0,.035);
    }

    .jsc-card h3 {
      margin:
        0 0 4px 0;

      font-size: 15px;
    }

    .jsc-note {
      margin:
        0 0 12px 0;

      color: #687780;

      font-size: 12px;

      line-height: 1.4;
    }

    .jsc-controls {
      display: flex;

      flex-wrap: wrap;

      gap: 9px;

      align-items: end;
    }

    .jsc-field {
      display: flex;

      flex-direction: column;

      gap: 4px;

      min-width: 110px;
    }

    .jsc-field label {
      font-size: 11px;

      color: #65737c;

      font-weight: 700;
    }

    .jsc-input,
    .jsc-select {

      height: 35px;

      padding:
        6px 8px;

      border:
        1px solid #bcc8cf;

      border-radius: 8px;

      background:
        #fff;

      font-size: 13px;

      outline: none;
    }

    .jsc-btn {

      min-height: 35px;

      padding:
        7px 11px;

      border:
        1px solid #aebbc3;

      border-radius: 8px;

      background:
        linear-gradient(
          180deg,
          #fff,
          #f0f3f5
        );

      color:
        #263238;

      cursor:
        pointer;

      font-size:
        12px;

      font-weight:
        800;
    }

    .jsc-btn:hover {

      transform:
        translateY(-1px);

      box-shadow:
        0 2px 6px
        rgba(0,0,0,.10);
    }

    .jsc-btn-primary {

      background:
        linear-gradient(
          180deg,
          #e8f5ee,
          #d8eee2
        );

      border-color:
        #a9cfb8;
    }

    .jsc-btn-ion {

      background:
        linear-gradient(
          180deg,
          #eef4fb,
          #dceaf7
        );

      border-color:
        #b4cce2;
    }

    .jsc-btn-premium {

      background:
        linear-gradient(
          180deg,
          #fff8e8,
          #f7ebc8
        );

      border-color:
        #dccb9b;
    }

    .jsc-readouts {
      display: grid;

      grid-template-columns:
        repeat(
          6,
          minmax(120px,1fr)
        );

      gap:
        10px;

      margin-top:
        12px;
    }

    .jsc-readout {

      padding:
        10px;

      border:
        1px solid #d8e0e4;

      border-radius:
        10px;

      background:
        #f7f9fa;

      min-height:
        72px;
    }

    .jsc-readout .lab {

      font-size:
        10px;

      color:
        #697983;

      font-weight:
        800;

      text-transform:
        uppercase;

      letter-spacing:
        .4px;
    }

    .jsc-readout .val {

      margin-top:
        6px;

      font-size:
        20px;

      font-weight:
        800;

      font-family:
        ui-monospace,
        Menlo,
        Consolas,
        monospace;
    }

    .jsc-material {

      margin-top:
        10px;

      padding:
        9px 11px;

      border-radius:
        9px;

      background:
        #f5f8fa;

      border:
        1px solid #d7e0e5;

      font-size:
        12px;

      line-height:
        1.5;
    }

    #jscond-grafico {

      width:
        100%;

      height:
        470px;
    }

    .jsc-modelo {

      display:
        none;

      margin-top:
        12px;

      padding:
        12px 14px;

      border:
        1px solid #d7e0e5;

      border-radius:
        10px;

      background:
        #f7f9fa;

      font-family:
        ui-monospace,
        Menlo,
        Consolas,
        monospace;

      font-size:
        12px;

      line-height:
        1.65;
    }

    .jsc-modelo.show {
      display: block;
    }

    .jsc-eventos {

      margin-top:
        10px;

      display:
        flex;

      flex-wrap:
        wrap;

      gap:
        6px;
    }

    .jsc-chip {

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

    .jsc-footer {

      padding:
        0 16px 14px 16px;

      text-align:
        right;

      color:
        #819099;

      font-size:
        10px;
    }

    body.dark-mode
    #jscond-dashboard {
      color:
        #e6ecef;
    }

    body.dark-mode
    .jsc-shell,

    body.dark-mode
    .jsc-card {

      background:
        #25292c;

      border-color:
        #444c51;
    }

    body.dark-mode
    .jsc-head {

      background:
        #2b3033;

      border-color:
        #444c51;
    }

    body.dark-mode
    .jsc-input,

    body.dark-mode
    .jsc-select,

    body.dark-mode
    .jsc-badge,

    body.dark-mode
    .jsc-readout,

    body.dark-mode
    .jsc-material,

    body.dark-mode
    .jsc-modelo,

    body.dark-mode
    .jsc-chip {

      background:
        #1f2325;

      color:
        #e8edef;

      border-color:
        #4d585e;
    }

    @media
    (max-width:900px) {

      .jsc-readouts {

        grid-template-columns:
          repeat(
            2,
            minmax(120px,1fr)
          );
      }

      .jsc-head {

        flex-direction:
          column;

        align-items:
          flex-start;
      }
    }

  `;

  document.head.appendChild(
    style
  );


  // ============================================================
  // HELPERS DOM
  // ============================================================

  function el(
    tag,
    classe,
    texto
  ) {

    const e =
      document.createElement(
        tag
      );

    if (
      classe
    ) {
      e.className =
        classe;
    }

    if (
      texto !==
      undefined
    ) {
      e.textContent =
        texto;
    }

    return e;
  }


  function campo(
    rotulo,
    elemento
  ) {

    const c =
      el(
        "div",
        "jsc-field"
      );

    c.appendChild(
      el(
        "label",
        "",
        rotulo
      )
    );

    c.appendChild(
      elemento
    );

    return c;
  }


  function botao(
    texto,
    classe
  ) {

    const b =
      el(
        "button",
        "jsc-btn" +
        (
          classe
            ?
            " " + classe
            :
            ""
        ),
        texto
      );

    b.type =
      "button";

    return b;
  }


  function readout(
    rotulo,
    id,
    unidade
  ) {

    const c =
      el(
        "div",
        "jsc-readout"
      );

    c.innerHTML =
      '<div class="lab">' +
      rotulo +
      '</div>' +

      '<div class="val" id="' +
      id +
      '">--</div>' +

      '<div class="lab">' +
      unidade +
      '</div>';

    return c;
  }
  
    // ============================================================
  // ESTRUTURA DO PAINEL
  // ============================================================

  const dashboard =
    el("div");

  dashboard.id =
    "jscond-dashboard";


  const shell =
    el(
      "div",
      "jsc-shell"
    );


  const head =
    el(
      "div",
      "jsc-head"
    );


  const headLeft =
    el("div");


  headLeft.appendChild(
    el(
      "div",
      "jsc-title",
      "JSCond | Simulador Interativo de Condutometria"
    )
  );


  headLeft.appendChild(
    el(
      "div",
      "jsc-subtitle",
      "Geometria da célula, material dos eletrodos, frequência, composição iônica e resposta temporal"
    )
  );


  head.appendChild(
    headLeft
  );


  head.appendChild(
    el(
      "div",
      "jsc-badge",
      "JSPlotly | Bioquanti | CBIE 2026"
    )
  );


  shell.appendChild(
    head
  );


  const grid =
    el(
      "div",
      "jsc-grid"
    );


  shell.appendChild(
    grid
  );


  // ============================================================
  // CARD INSTRUMENTO
  // ============================================================

  const cardInst =
    el(
      "section",
      "jsc-card"
    );


  cardInst.appendChild(
    el(
      "h3",
      "",
      "Configuração da célula e do instrumento"
    )
  );


  cardInst.appendChild(
    el(
      "p",
      "jsc-note",
      "Escolha a geometria, o material dos eletrodos e a frequência. A constante de célula é calculada automaticamente como K = L/A."
    )
  );


  const controlesInst =
    el(
      "div",
      "jsc-controls"
    );


  const selMaterial =
    el(
      "select",
      "jsc-select"
    );


  Object.keys(
    materiais
  ).forEach(
    function (nome) {

      const op =
        document.createElement(
          "option"
        );

      op.value =
        nome;

      op.textContent =
        nome;

      selMaterial.appendChild(
        op
      );
    }
  );


  selMaterial.value =
    "Platina";


  const inpArea =
    el(
      "input",
      "jsc-input"
    );


  inpArea.type =
    "number";

  inpArea.min =
    "0.10";

  inpArea.max =
    "10";

  inpArea.step =
    "0.10";

  inpArea.value =
    "1.00";

  inpArea.style.width =
    "90px";


  const inpDist =
    el(
      "input",
      "jsc-input"
    );


  inpDist.type =
    "number";

  inpDist.min =
    "0.10";

  inpDist.max =
    "10";

  inpDist.step =
    "0.10";

  inpDist.value =
    "1.00";

  inpDist.style.width =
    "90px";


  const inpFreq =
    el(
      "input",
      "jsc-input"
    );


  inpFreq.type =
    "number";

  inpFreq.min =
    "50";

  inpFreq.max =
    "10000";

  inpFreq.step =
    "50";

  inpFreq.value =
    "1000";

  inpFreq.style.width =
    "100px";


  controlesInst.appendChild(
    campo(
      "Material",
      selMaterial
    )
  );


  controlesInst.appendChild(
    campo(
      "Área (cm²)",
      inpArea
    )
  );


  controlesInst.appendChild(
    campo(
      "Distância (cm)",
      inpDist
    )
  );


  controlesInst.appendChild(
    campo(
      "Frequência (Hz)",
      inpFreq
    )
  );


  const btnModelo =
    botao(
      "Mostrar modelo"
    );


  controlesInst.appendChild(
    btnModelo
  );


  cardInst.appendChild(
    controlesInst
  );


  const materialInfo =
    el(
      "div",
      "jsc-material"
    );


  cardInst.appendChild(
    materialInfo
  );


  const readouts =
    el(
      "div",
      "jsc-readouts"
    );


  readouts.appendChild(
    readout(
      "Constante da célula",
      "jsc-k",
      "cm⁻¹"
    )
  );


  readouts.appendChild(
    readout(
      "Condutividade",
      "jsc-kappa",
      "mS/cm"
    )
  );


  readouts.appendChild(
    readout(
      "TDS simulado",
      "jsc-tds",
      "ppm"
    )
  );


  readouts.appendChild(
    readout(
      "Condutância",
      "jsc-g",
      "mS"
    )
  );


  readouts.appendChild(
    readout(
      "Fator material",
      "jsc-fm",
      "relativo"
    )
  );


  readouts.appendChild(
    readout(
      "Fator frequência",
      "jsc-ff",
      "relativo"
    )
  );


  cardInst.appendChild(
    readouts
  );


  const modelo =
    el(
      "div",
      "jsc-modelo"
    );


  modelo.innerHTML =

    "<b>Modelo didático</b><br>" +

    "K = L / A<br>" +

    "G = κ / K = κ·A/L<br>" +

    "S = G · F<sub>M</sub> · F<sub>f</sub><br>" +

    "TDS ≈ 640 · κ &nbsp; " +
    "(κ em mS/cm; fator apenas didático)<br><br>" +

    "<b>Resposta temporal</b><br>" +

    "κ(t+Δt) = κ(t) + " +
    "[κ<sub>alvo</sub> − κ(t)]·" +
    "(1 − e<sup>−Δt/τ</sup>)<br><br>" +

    "<b>Precipitação simplificada</b><br>" +

    "Ca²⁺ + CO₃²⁻ → CaCO₃(s)<br>" +

    "O modelo remove parte da contribuição associada ao CaCl₂ " +
    "e mantém uma pequena contribuição residual dos íons adicionados.";


  cardInst.appendChild(
    modelo
  );


  grid.appendChild(
    cardInst
  );


  // ============================================================
  // CARD REAGENTES
  // ============================================================

  const cardReag =
    el(
      "section",
      "jsc-card"
    );


  cardReag.appendChild(
    el(
      "h3",
      "",
      "Bancada virtual"
    )
  );


  cardReag.appendChild(
    el(
      "p",
      "jsc-note",
      "Adicione água, eletrólitos ou um precipitante. Cada ação gera uma transição temporal e uma marcação automática no gráfico."
    )
  );


  const controlesReag =
    el(
      "div",
      "jsc-controls"
    );


  const btnAgua =
    botao(
      "+ Água DI",
      "jsc-btn-primary"
    );


  const btnNaClB =
    botao(
      "+ NaCl baixo",
      "jsc-btn-ion"
    );


  const btnNaClA =
    botao(
      "+ NaCl alto",
      "jsc-btn-ion"
    );


  const btnCaCl2 =
    botao(
      "+ CaCl₂",
      "jsc-btn-ion"
    );


  const btnPrecip =
    botao(
      "+ Na₂CO₃ | precipitar Ca²⁺",
      "jsc-btn-premium"
    );


  const btnPausa =
    botao(
      "Pausar"
    );


  const btnReset =
    botao(
      "Reset"
    );


  [
    btnAgua,
    btnNaClB,
    btnNaClA,
    btnCaCl2,
    btnPrecip,
    btnPausa,
    btnReset
  ].forEach(
    function (b) {

      controlesReag.appendChild(
        b
      );
    }
  );


  cardReag.appendChild(
    controlesReag
  );


  const eventosDiv =
    el(
      "div",
      "jsc-eventos"
    );


  cardReag.appendChild(
    eventosDiv
  );


  grid.appendChild(
    cardReag
  );


  // ============================================================
  // CARD GRAFICO
  // ============================================================

  const cardGraf =
    el(
      "section",
      "jsc-card"
    );


  cardGraf.appendChild(
    el(
      "h3",
      "",
      "Resposta simulada em tempo real"
    )
  );


  cardGraf.appendChild(
    el(
      "p",
      "jsc-note",
      "O traçado principal mostra TDS simulado. A resposta instrumental é calculada a partir da condutância, geometria, material e frequência."
    )
  );


  const graf =
    el("div");


  graf.id =
    "jscond-grafico";


  cardGraf.appendChild(
    graf
  );


  grid.appendChild(
    cardGraf
  );


  shell.appendChild(
    el(
      "div",
      "jsc-footer",
      "JSCond | JSPlotly | Bioquanti | CBIE 2026"
    )
  );


  dashboard.appendChild(
    shell
  );


  const containerPrincipal =
    document.querySelector(
      ".container"
    );


  if (
    containerPrincipal &&
    containerPrincipal.parentNode
  ) {

    containerPrincipal
      .parentNode
      .insertBefore(
        dashboard,
        containerPrincipal.nextSibling
      );

  } else {

    document.body.appendChild(
      dashboard
    );
  }


  // ============================================================
  // MODELO NUMERICO
  // ============================================================

  function numeroValido(
    elemento,
    fallback
  ) {

    const v =
      parseFloat(
        elemento.value
      );

    return Number.isFinite(v)
      ?
      v
      :
      fallback;
  }


  function areaAtual() {

    return Math.max(
      0.10,
      numeroValido(
        inpArea,
        1.0
      )
    );
  }


  function distanciaAtual() {

    return Math.max(
      0.10,
      numeroValido(
        inpDist,
        1.0
      )
    );
  }


  function frequenciaAtual() {

    return Math.max(
      50,
      numeroValido(
        inpFreq,
        1000
      )
    );
  }


  function constanteCelula() {

    return (
      distanciaAtual() /
      areaAtual()
    );
  }


  function fatorFrequencia() {

    const f =
      frequenciaAtual();


    const afastamento =
      Math.abs(
        Math.log10(
          f /
          1000
        )
      );


    return Math.max(
      0.62,
      Math.min(
        1.04,
        1.02 -
        0.16 *
        afastamento
      )
    );
  }


  function materialAtual() {

    return (
      materiais[
        selMaterial.value
      ] ||
      materiais["Platina"]
    );
  }


  function condutanciaAtual() {

    return (
      kappaAtual /
      constanteCelula()
    );
  }


  function sinalInstrumentalAtual() {

    return (
      condutanciaAtual() *
      materialAtual().fator *
      fatorFrequencia()
    );
  }


  function tdsAtual() {

    return (
      640 *
      kappaAtual
    );
  }


  function tempoAtual() {

    return (
      performance.now() -
      tempo0
    ) /
    1000;
  }


  function registrarEvento(
    texto
  ) {

    eventos.push({

      t:
        tempoAtual(),

      texto:
        texto
    });


    atualizarEventos();
  }


  function atualizarEventos() {

    eventosDiv.innerHTML =
      "";


    eventos
      .slice(-14)
      .forEach(
        function (ev) {

          const chip =
            el(
              "span",
              "jsc-chip",
              ev.t.toFixed(1) +
              " s · " +
              ev.texto
            );


          eventosDiv.appendChild(
            chip
          );
        }
      );
  }
  
    // ============================================================
  // TEMA E ANOTACOES
  // ============================================================

  function temaEscuro() {

    return document.body
      .classList
      .contains(
        "dark-mode"
      );
  }


  function annotations() {

    return eventos
      .map(
        function (
          ev,
          indice
        ) {

          let maisProximo =
            null;

          let dist =
            Infinity;


          dados.forEach(
            function (p) {

              const d =
                Math.abs(
                  p.t -
                  ev.t
                );


              if (
                d <
                dist
              ) {

                dist =
                  d;

                maisProximo =
                  p;
              }
            }
          );


          if (
            !maisProximo
          ) {
            return null;
          }


          return {

            x:
              maisProximo.t,

            y:
              maisProximo.tds,

            text:
              ev.texto,

            showarrow:
              true,

            arrowhead:
              2,

            arrowsize:
              1,

            arrowwidth:
              1.2,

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
              temaEscuro()
                ?
                "rgba(40,45,48,0.96)"
                :
                "rgba(255,255,255,0.94)",

            bordercolor:
              temaEscuro()
                ?
                "#718087"
                :
                "#b0bec5",

            font: {

              size:
                10,

              color:
                temaEscuro()
                  ?
                  "#ffffff"
                  :
                  "#263238"
            },

            arrowcolor:
              temaEscuro()
                ?
                "#d5dde1"
                :
                "#607d8b"
          };
        }
      )
      .filter(
        function (a) {
          return (
            a !==
            null
          );
        }
      );
  }


  // ============================================================
  // GRAFICO
  // ============================================================

  function layoutGrafico() {

    const escuro =
      temaEscuro();


    const fundo =
      escuro
        ?
        "#25292c"
        :
        "#ffffff";


    const texto =
      escuro
        ?
        "#e6ecef"
        :
        "#263238";


    const grade =
      escuro
        ?
        "#465057"
        :
        "#e2e8eb";


    const xmax =

      dados.length >
      0

        ?

        Math.max(
          30,
          dados[
            dados.length -
            1
          ].t *
          1.05
        )

        :

        30;


    return {

      title:
        "JSCond - TDS simulado ao longo do tempo",

      paper_bgcolor:
        fundo,

      plot_bgcolor:
        fundo,

      font: {
        color:
          texto
      },

      xaxis: {

        title:
          "Tempo (s)",

        range: [
          0,
          xmax
        ],

        autorange:
          false,

        gridcolor:
          grade,

        zerolinecolor:
          grade
      },

      yaxis: {

        title:
          "TDS simulado (ppm)",

        autorange:
          true,

        rangemode:
          "tozero",

        gridcolor:
          grade,

        zerolinecolor:
          grade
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
        annotations()
    };
  }


  function tracesGrafico() {

    return [

      {

        x:
          dados.map(
            function (p) {
              return p.t;
            }
          ),

        y:
          dados.map(
            function (p) {
              return p.tds;
            }
          ),

        mode:
          "lines",

        name:
          "TDS simulado"
      },

      {

        x:
          dados.map(
            function (p) {
              return p.t;
            }
          ),

        y:
          dados.map(
            function (p) {
              return (
                p.sinal *
                640
              );
            }
          ),

        mode:
          "lines",

        name:
          "Resposta instrumental (escala visual)",

        line: {
          dash:
            "dot"
        }
      }
    ];
  }


  function atualizarGrafico() {

    Plotly.react(
      "jscond-grafico",
      tracesGrafico(),
      layoutGrafico(),
      {

        responsive:
          true,

        displaylogo:
          false,

        scrollZoom:
          true
      }
    );
  }


  // ============================================================
  // PAINEL DE LEITURA
  // ============================================================

  function atualizarPainel() {

    const k =
      constanteCelula();


    const m =
      materialAtual();


    const ff =
      fatorFrequencia();


    const g =
      condutanciaAtual();


    document.getElementById(
      "jsc-k"
    ).textContent =
      k.toFixed(3);


    document.getElementById(
      "jsc-kappa"
    ).textContent =
      kappaAtual.toFixed(3);


    document.getElementById(
      "jsc-tds"
    ).textContent =
      tdsAtual().toFixed(0);


    document.getElementById(
      "jsc-g"
    ).textContent =
      g.toFixed(3);


    document.getElementById(
      "jsc-fm"
    ).textContent =
      m.fator.toFixed(2);


    document.getElementById(
      "jsc-ff"
    ).textContent =
      ff.toFixed(2);


    materialInfo.innerHTML =

      "<b>" +
      selMaterial.value +
      "</b> · " +

      "σ<sub>metal</sub> ≈ " +

      m.sigmaMSm.toFixed(2) +

      " MS/m · " +

      "F<sub>M</sub> = " +

      m.fator.toFixed(2) +

      "<br>" +

      "<span style='opacity:.78'>" +

      m.nota +

      ". A condutividade do metal é exibida como referência; " +

      "o efeito instrumental é representado separadamente por " +

      "F<sub>M</sub>." +

      "</span>";
  }


  // ============================================================
  // AQUISICAO SIMULADA
  // ============================================================

  function adicionarPonto() {

    const ruidoRel =

      1 +

      (
        (
          Math.random() -
          0.5
        ) *
        0.012
      );


    const t =
      tempoAtual();


    const tds =
      tdsAtual() *
      ruidoRel;


    const sinal =
      sinalInstrumentalAtual() *
      ruidoRel;


    dados.push({

      t:
        t,

      tds:
        tds,

      sinal:
        sinal,

      kappa:
        kappaAtual
    });


    if (
      dados.length >
      4000
    ) {

      dados.shift();
    }
  }


  function tick() {

    if (
      destruido ||
      !rodando
    ) {

      ultimoTick =
        performance.now();

      return;
    }


    const agora =
      performance.now();


    const dt =
      Math.max(
        0.001,
        (
          agora -
          ultimoTick
        ) /
        1000
      );


    ultimoTick =
      agora;


    const alpha =

      1 -

      Math.exp(
        -dt /
        tauSeg
      );


    kappaAtual +=

      (
        kappaAlvo -
        kappaAtual
      ) *

      alpha;


    adicionarPonto();

    atualizarPainel();

    atualizarGrafico();
  }


  // ============================================================
  // ACOES QUIMICAS
  // ============================================================

  function adicionarSal(
    tipo
  ) {

    const r =
      reagentes[tipo];


    if (
      !r
    ) {
      return;
    }


    if (
      tipo ===
      "naclBaixo"
    ) {

      contribuicaoNaCl +=
        r.delta;
    }


    if (
      tipo ===
      "naclAlto"
    ) {

      contribuicaoNaCl +=
        r.delta;
    }


    if (
      tipo ===
      "cacl2"
    ) {

      contribuicaoCaCl2 +=
        r.delta;
    }


    kappaAlvo +=
      r.delta;


    registrarEvento(
      r.rotulo
    );
  }


  btnAgua.onclick =
    function () {

      const fatorDil =

        volumeRelativo /
        (
          volumeRelativo +
          0.25
        );


      volumeRelativo +=
        0.25;


      kappaAlvo *=
        fatorDil;


      contribuicaoNaCl *=
        fatorDil;


      contribuicaoCaCl2 *=
        fatorDil;


      registrarEvento(
        "+ Água DI | diluição"
      );
    };


  btnNaClB.onclick =
    function () {

      adicionarSal(
        "naclBaixo"
      );
    };


  btnNaClA.onclick =
    function () {

      adicionarSal(
        "naclAlto"
      );
    };


  btnCaCl2.onclick =
    function () {

      adicionarSal(
        "cacl2"
      );
    };


  btnPrecip.onclick =
    function () {

      if (
        contribuicaoCaCl2 <=
        0.01
      ) {

        registrarEvento(
          "+ Na2CO3 | sem Ca2+ relevante"
        );

        return;
      }


      const removido =

        contribuicaoCaCl2 *
        0.55;


      contribuicaoCaCl2 -=
        removido;


      kappaAlvo -=
        removido;


      kappaAlvo +=
        0.06;


      registrarEvento(
        "+ Na2CO3 | precipitação de CaCO3"
      );
    };
    
      // ============================================================
  // CONTROLES
  // ============================================================

  btnPausa.onclick =
    function () {

      rodando =
        !rodando;


      btnPausa.textContent =

        rodando
          ?
          "Pausar"
          :
          "Retomar";


      ultimoTick =
        performance.now();
    };


  btnReset.onclick =
    function () {

      kappaAtual =
        0.015;

      kappaAlvo =
        0.015;

      volumeRelativo =
        1.0;


      contribuicaoNaCl =
        0;

      contribuicaoCaCl2 =
        0;


      dados =
        [];

      eventos =
        [];


      tempo0 =
        performance.now();

      ultimoTick =
        performance.now();


      atualizarEventos();

      atualizarPainel();

      atualizarGrafico();


      registrarEvento(
        "Nova água DI"
      );
    };


  btnModelo.onclick =
    function () {

      modelo.classList.toggle(
        "show"
      );


      btnModelo.textContent =

        modelo.classList.contains(
          "show"
        )

          ?

          "Ocultar modelo"

          :

          "Mostrar modelo";
    };


  // ============================================================
  // ALTERACOES INSTRUMENTAIS
  // ============================================================

  function instrumentoMudou(
    texto
  ) {

    atualizarPainel();

    registrarEvento(
      texto
    );

    atualizarGrafico();
  }


  selMaterial.onchange =
    function () {

      instrumentoMudou(

        "Eletrodos: " +
        selMaterial.value
      );
    };


  inpArea.onchange =
    function () {

      instrumentoMudou(

        "Área = " +
        areaAtual().toFixed(2) +
        " cm2"
      );
    };


  inpDist.onchange =
    function () {

      instrumentoMudou(

        "Distância = " +
        distanciaAtual().toFixed(2) +
        " cm"
      );
    };


  inpFreq.onchange =
    function () {

      instrumentoMudou(

        "f = " +
        frequenciaAtual().toFixed(0) +
        " Hz"
      );
    };


  // ============================================================
  // TEMA
  // ============================================================

  const observerTema =

    new MutationObserver(
      function () {

        atualizarGrafico();
      }
    );


  observerTema.observe(

    document.body,

    {

      attributes:
        true,

      attributeFilter:
        [
          "class"
        ]
    }
  );


  // ============================================================
  // INICIALIZACAO
  // ============================================================

  atualizarPainel();


  registrarEvento(
    "Água DI inicial"
  );


  adicionarPonto();


  atualizarGrafico();


  const timer =

    setInterval(

      tick,

      intervaloMs
    );


  // ============================================================
  // DESTRUICAO SEGURA
  // ============================================================

  window.__JSCOND_APP__ = {

    destroy:
      function () {

        destruido =
          true;


        try {

          clearInterval(
            timer
          );

        } catch (e) {}


        try {

          observerTema.disconnect();

        } catch (e) {}


        [
          "jscond-dashboard",
          "jscond-style"
        ].forEach(
          function (id) {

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