
/*
 JSBlink - PWM interativo
 Controles no proprio ecra do JSPlotly.
 Requer Plotly.js.
*/
(async function () {

  // IDENTIFICADOR DO ECRA JSPLOTLY
  // Altere apenas se o seu ecra usar outro ID.
  const alvo = document.getElementById("grafico");

  if (!alvo) {
    console.error("Ecrã 'grafico' não encontrado.");
    return;
  }

  if (typeof Plotly === "undefined") {
    console.error("Plotly.js não está carregado.");
    return;
  }

  // Valores iniciais do JSBlink
  let ton = 1000;
  let toff = 1000;
  const V = 5;
  const ciclos = 4;

  // Remove o conteúdo anterior, inclusive eventual Plotly.
  if (alvo.classList.contains("js-plotly-plot")) {
    Plotly.purge(alvo);
  }
  alvo.replaceChildren();

  // Monta interface somente dentro do ecrã.
  const app = document.createElement("div");
  app.style.cssText = `
    width:100%;
    box-sizing:border-box;
    padding:10px;
    font:13px Arial,sans-serif;
    color:#243449;
    background:#f7f9fc;
  `;

  app.innerHTML = `
    <h3 style="text-align:center;margin:4px 0 12px">
      JSBlink — Explorando PWM
    </h3>

    <div id="pwm-controles"></div>

    <div id="pwm-plot"
      style="width:100%;height:290px"></div>

    <div id="pwm-info" style="
      text-align:center;
      padding:8px;
      background:white;
      border-radius:7px;
      line-height:1.8;
    "></div>

    <div style="text-align:center;margin-top:9px">
      <button id="pwm-reset" style="
        padding:7px 14px;
        border:1px solid #b9c5d5;
        border-radius:6px;
        background:white;
        color:#243449;
        cursor:pointer">
        Restaurar valores
      </button>
    </div>
  `;

  alvo.appendChild(app);

  const $ = id => app.querySelector("#" + id);

  function controle(nome, id, valor) {
    return `
      <div style="margin-bottom:12px">
        <label for="${id}-range">
          <b>${nome}</b>
        </label>
        <div style="
          display:flex;
          gap:10px;
          align-items:center;
          margin-top:5px">

          <input type="range"
            id="${id}-range"
            min="0" max="2000" step="10"
            value="${valor}"
            style="flex:1;min-width:0">

          <input type="number"
            id="${id}-num"
            min="0" max="2000" step="10"
            value="${valor}"
            style="
              width:72px;
              padding:5px;
              border:1px solid #b9c5d5;
              border-radius:5px">
          <span>ms</span>
        </div>
      </div>
    `;
  }

  $("pwm-controles").innerHTML =
    controle("Tempo ligado (HIGH)", "on", ton) +
    controle("Tempo desligado (LOW)", "off", toff);

  function desenhar() {

    const T = ton + toff;

    if (T <= 0) {
      $("pwm-info").textContent =
        "Pelo menos um tempo deve ser maior que zero.";
      Plotly.purge($("pwm-plot"));
      return;
    }

    const duty = 100 * ton / T;
    const freq = 1000 / T;
    const media = V * ton / T;

    const x = [];
    const y = [];

    for (let i = 0; i < ciclos; i++) {
      let a = i * T;

      if (ton === 0) {
        x.push(a, a + T);
        y.push(0, 0);
      } else if (toff === 0) {
        x.push(a, a + T);
        y.push(V, V);
      } else {
        x.push(a, a + ton, a + ton, a + T);
        y.push(V, V, 0, 0);
      }
    }

    const traces = [
      {
        x, y,
        type:"scatter",
        mode:"lines",
        name:"Sinal digital",
        line:{
          color:"#2563eb",
          width:3
        }
      },
      {
        x:[0,ciclos*T],
        y:[media,media],
        type:"scatter",
        mode:"lines",
        name:"Tensão média",
        line:{
          color:"#ea580c",
          width:2,
          dash:"dash"
        }
      }
    ];

    const layout = {
      margin:{l:48,r:12,t:15,b:60},
      paper_bgcolor:"rgba(0,0,0,0)",
      plot_bgcolor:"#ffffff",
      xaxis:{
        title:"Tempo (ms)",
        range:[0,ciclos*T],
        zeroline:false
      },
      yaxis:{
        title:"Tensão (V)",
        range:[-0.5,5.7],
        zeroline:false
      },
      legend:{
        orientation:"h",
        x:0.5,
        xanchor:"center",
        y:-0.28
      },
      font:{size:11},
      showlegend:true
    };

    Plotly.react(
      $("pwm-plot"),
      traces,
      layout,
      {
        responsive:true,
        displaylogo:false
      }
    );

    $("pwm-info").innerHTML = `
      <b>Duty:</b> ${duty.toFixed(1)}% &nbsp;|&nbsp;
      <b>f:</b> ${freq.toFixed(2)} Hz
      <br>
      <b>Período:</b> ${T} ms &nbsp;|&nbsp;
      <b>V média:</b> ${media.toFixed(2)} V
    `;
  }

  function vincular(id, atualizarVariavel) {
    const slider = $(id + "-range");
    const numero = $(id + "-num");

    function mudar(valor) {
      const n = Math.max(0, Math.min(2000,
        Number(valor) || 0
      ));

      slider.value = n;
      numero.value = n;
      atualizarVariavel(n);
      desenhar();
    }

    slider.addEventListener("input", () => mudar(slider.value));
    numero.addEventListener("input", () => mudar(numero.value));
  }

  vincular("on", n => ton = n);
  vincular("off", n => toff = n);

  $("pwm-reset").addEventListener("click", () => {
    ton = 300;
    toff = 1000;
    $("on-range").value = ton;
    $("on-num").value = ton;
    $("off-range").value = toff;
    $("off-num").value = toff;
    desenhar();
  });

  desenhar();

})();
