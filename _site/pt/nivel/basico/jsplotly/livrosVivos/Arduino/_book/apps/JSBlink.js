// BlinkNano
// Arduino Nano + Web Serial + JSPlotly

const grafico = document.getElementById("grafico");

// --------------------------------------------------
// CONTROLE SERIAL
// --------------------------------------------------

let painelSerial = document.getElementById("painelSerial");

if (!painelSerial) {

  painelSerial = document.createElement("div");
  painelSerial.id = "painelSerial";

  painelSerial.style.marginBottom = "10px";
  painelSerial.style.fontFamily = "Arial, sans-serif";
  painelSerial.style.fontSize = "14px";

  painelSerial.innerHTML = `
    <button id="conectarNano">
      Conectar 
    </button>

    <span id="statusNano" style="margin-left:10px;">
      desconectado
    </span>
  `;

  grafico.parentNode.insertBefore(
    painelSerial,
    grafico
  );
}


// --------------------------------------------------
// MOSTRADOR
// --------------------------------------------------

const data = [{
  type: "indicator",

  mode: "number",

  value: 0,

  title: {
    text: "Estado do LED"
  },

  number: {
    font: {
      size: 100
    }
  }
}];


const layout = {

  paper_bgcolor: "white",
  plot_bgcolor: "white",

  margin: {
    t: 100,
    r: 30,
    b: 40,
    l: 30
  }
};


// --------------------------------------------------
// CONEXÃO COM O NANO
// --------------------------------------------------

document.getElementById("conectarNano").onclick =
async function () {

  const status =
    document.getElementById("statusNano");

  try {

    const porta =
      await navigator.serial.requestPort();

    await porta.open({
      baudRate: 9600
    });

    status.textContent =
      "conectado";

    const reader =
      porta.readable.getReader();

    const decoder =
      new TextDecoder();

    let buffer = "";

    while (true) {

      const {
        value,
        done
      } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(
        value,
        {
          stream: true
        }
      );

      const linhas =
        buffer.split("\n");

      buffer =
        linhas.pop();

      for (const linha of linhas) {

        const valor =
          Number(
            linha.trim()
          );

        if (
          valor === 0 ||
          valor === 1
        ) {

          Plotly.restyle(
            "grafico",
            {
              value: [valor]
            }
          );

          status.textContent =
            valor === 1
            ? "conectado - LED ligado"
            : "conectado - LED desligado";
        }
      }
    }

  }

  catch (erro) {

    status.textContent =
      "Erro na conexão";

    console.log(erro);
  }
};


// --------------------------------------------------
// SAÍDA PARA O JSPLOTLY
// --------------------------------------------------

const output = {
  data: data,
  layout: layout
};