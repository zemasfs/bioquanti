#include <WiFi.h>
#include <WebServer.h>
const int PINO_PH=34, N_AMOSTRAS=32;
const unsigned long INTERVALO_MS=250;
unsigned long ultimoEnvio=0;
float adc=0,vADC=0,vPO=0,tempo=0;
WebServer server(80);
const char pagina[] PROGMEM=R"JSPH(
<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JSpH offline</title><body><div id="grafico"></div><script>
const output = (() => {
  // JSpH — ArdBook / Bioquanti — 2026
  // Firmware: t,adc,vADC,vPO; HTTP GET /data
  if (window.__jsphDispose) window.__jsphDispose();
  const host = document.getElementById('grafico');
  if (!host) throw Error('Ecrã JSPlotly não encontrado');
  const root = document.createElement('section');
  root.id = 'jsphLab';
  const ace = document.querySelector('.ace_editor');
  let anchor = host;
  if (ace) { while(anchor.parentElement && !anchor.parentElement.contains(ace)) anchor=anchor.parentElement; if(anchor.parentElement && anchor.parentElement.contains(ace)) anchor=anchor.parentElement; }
  anchor.insertAdjacentElement('afterend',root);
  root.innerHTML = `
  <style>#jsphLab{box-sizing:border-box;width:100%;clear:both;color:#263746;background:#eef2f5;padding:16px;border:1px solid #bac8d2;border-radius:12px;font:14px system-ui;margin:14px 0}#jsphLab *{box-sizing:border-box}#jsphLab .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}#jsphLab button,#jsphLab input{font:inherit;padding:8px;border:1px solid #a9bac8;border-radius:6px;background:white;color:#263746}#jsphLab button{cursor:pointer}#jsphLab .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px}#jsphLab .tile{background:white;padding:12px;border-radius:8px}#jsphLab .tile b{display:block;font-size:25px;color:#087f8c}#jsphLab .plots{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:8px}#jsphLab .plot{height:280px;background:white}#jsphLab .note{font-size:12px;color:#526575}</style>
  <h2>JSpH · Instrumentação potenciométrica IoT</h2>
  <div class="bar"><span id="jphStatus">🔴 Desconectado</span><input id="jphURL" value="http://192.168.4.1" aria-label="Endereço ESP32"><button id="jphWifi">Wi-Fi</button><button id="jphSerial">USB</button><button id="jphDemo">Demo</button><button id="jphStop">Parar</button><button id="jphClear">Limpar</button></div>
  <div class="tiles"><div class="tile">pH<b id="jphPH">—</b></div><div class="tile">ADC bruto<b id="jphADC">—</b></div><div class="tile">GPIO34 (V)<b id="jphV">—</b></div><div class="tile">PO estimado (V)<b id="jphPO">—</b></div><div class="tile">Média ± DP (pH)<b id="jphStats">—</b></div></div>
  <h3>Calibração instrumental</h3><div class="bar">${[4,7,10].map((p,i)=>`<input id="jphRef${i}" type="number" step="0.01" value="${p}" style="width:78px" aria-label="pH referência ${i+1}"><button id="jphCap${i}">Capturar ${i+1}</button><span id="jphPt${i}">—</span>`).join('')}<button id="jphFit">Calibrar</button><button id="jphReset">Zerar calibração</button></div>
  <div id="jphEq">Sem calibração — pH não disponível.</div><p class="note">Captura: média das últimas 10 leituras. Aguarde estabilização em cada tampão. Calibração específica da sessão e da fonte de dados.</p>
  <div class="plots"><div class="plot" id="jphPlotV"></div><div class="plot" id="jphPlotPH"></div><div class="plot" id="jphPlotCal"></div></div>
  <div class="bar"><button id="jphCSV">CSV</button><button id="jphHTML">HTML interativo</button></div>`;
  const $ = id => root.querySelector('#jph'+id);
  let mode='', generation=0, timer, reader, port, controller, serialTask, stopping=Promise.resolve(), rows=[], points=[null,null,null], fit=null, lastT=null, demoT=0, disposed=false;
  const mean = x => x.reduce((a,b)=>a+b,0)/x.length;
  const fmt=(x,n=3)=>Number.isFinite(x)?x.toFixed(n):'—';
  const status=s=>$('Status').textContent=s;
  const layout=(title,y)=>({title:{text:title,font:{size:14}},margin:{l:55,r:15,t:40,b:45},xaxis:{title:'Tempo (s)'},yaxis:{title:y},paper_bgcolor:'#fff',plot_bgcolor:'#fff',showlegend:false});
  function graph(el,data,l){
    if(window.Plotly) Plotly.react(el,data,l,{responsive:true,displaylogo:false});
    else {
      const w=340,h=240,m=40, all=data.flatMap(d=>d.x.map((x,i)=>[x,d.y[i]])).filter(p=>p.every(Number.isFinite));
      const bounds=a=>{let lo=Math.min(...a),hi=Math.max(...a);return lo===hi?[lo-0.5,hi+0.5]:[lo,hi]};
      let [x0,x1]=all.length?bounds(all.map(p=>p[0])):[0,1], [y0,y1]=all.length?bounds(all.map(p=>p[1])):[0,1];
      const X=x=>m+(x-x0)/(x1-x0)*(w-m-15),Y=y=>h-m-(y-y0)/(y1-y0)*(h-2*m);
      el.innerHTML=`<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><text x="170" y="20" text-anchor="middle" font-size="13">${l.title.text}</text><path d="M40 40 V200 H325" stroke="#64748b" fill="none"/><text x="170" y="235" font-size="11" text-anchor="middle">${l.xaxis.title}</text><text x="5" y="38" font-size="10">${fmt(y1,2)}</text><text x="5" y="200" font-size="10">${fmt(y0,2)}</text><text x="40" y="215" font-size="10">${fmt(x0,1)}</text><text x="300" y="215" font-size="10">${fmt(x1,1)}</text>${data.map((d,j)=>{let p=d.x.map((x,i)=>[x,d.y[i]]).filter(p=>p.every(Number.isFinite));return `<polyline points="${p.map(([x,y])=>`${X(x)},${Y(y)}`).join(' ')}" fill="none" stroke="${j?'#d97706':'#087f8c'}" stroke-width="2"/>`+(d.mode.includes('markers')?p.map(([x,y])=>`<circle cx="${X(x)}" cy="${Y(y)}" r="4" fill="#087f8c"/>`).join(''):'')}).join('')}</svg>`;
    }
  }
  function traces(){let r=rows.slice(-300);return [ {x:r.map(d=>d.t),y:r.map(d=>d.vPO),mode:'lines',type:'scatter'}, {x:r.map(d=>d.t),y:r.map(d=>fit?fit.a*d.vPO+fit.b:null),mode:'lines',type:'scatter'} ];}
  function draw(){const [v,p]=traces();graph($('PlotV'),[v],layout('Potencial condicionado (estimado)','PO (V)'));graph($('PlotPH'),[p],layout('pH ao longo do tempo','pH'));let pts=points.filter(Boolean),d=[{x:pts.map(p=>p.v),y:pts.map(p=>p.ph),mode:'markers',type:'scatter'}];if(fit){let x=pts.map(p=>p.v).sort((a,b)=>a-b);d.push({x,y:x.map(v=>fit.a*v+fit.b),mode:'lines',type:'scatter'});}let l=layout('Calibração','pH');l.xaxis.title='PO estimado (V)';graph($('PlotCal'),d,l);}
  function refresh(){let d=rows.at(-1);$('ADC').textContent=fmt(d?.adc,1);$('V').textContent=fmt(d?.vADC,4);$('PO').textContent=fmt(d?.vPO,4);$('PH').textContent=fmt(d&&fit?fit.a*d.vPO+fit.b:NaN,2);let a=fit?rows.slice(-20).map(d=>fit.a*d.vPO+fit.b):[];let m=a.length?mean(a):NaN;let sd=a.length>1?Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1)):NaN;$('Stats').textContent=fmt(m,2)+' ± '+fmt(sd,3);draw();}
  function accept(d){if(![d.t,d.adc,d.vADC,d.vPO].every(Number.isFinite))return;if(lastT!==null&&d.t<lastT){rows=[];}if(d.t===lastT)return;lastT=d.t;rows.push(d);if(rows.length>20000)rows.shift();refresh();}
  function resetCal(){points=[null,null,null];fit=null;for(let i=0;i<3;i++)$('Pt'+i).textContent='—';$('Eq').textContent='Sem calibração — pH não disponível.';refresh();}
  function stop(){generation++;mode='';clearTimeout(timer);controller?.abort();const r=reader,p=port,task=serialTask;reader=null;port=null;serialTask=null;stopping=stopping.then(async()=>{try{await r?.cancel()}catch{}try{await task}catch{}try{await p?.close()}catch{}});status('🔴 Desconectado');return stopping;}
  async function begin(m){const previous=mode;const done=stop();const g=generation;await done;if(g!==generation||disposed)return null;mode=m;if(previous!==m){rows=[];lastT=null;resetCal();}return g;}
  $('Wifi').onclick=async()=>{let g=await begin('wifi');if(g===null)return;let url=$('URL').value.trim().replace(/\/+$/,'')+'/data';async function poll(){if(g!==generation)return;controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),2500);try{let r=await fetch(url,{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);let d=await r.json();if(g!==generation)return;accept(d);status('🟢 Wi-Fi conectado');}catch(e){if(g===generation)status('🔴 Wi-Fi: '+e.message+' (verifique rede/HTTP)');}finally{clearTimeout(timeout);if(g===generation)timer=setTimeout(poll,500);}}poll();};
  $('Serial').onclick=async()=>{if(!navigator.serial){status('🔴 Web Serial indisponível');return;}let selected;try{selected=await navigator.serial.requestPort()}catch(e){status('🔴 '+e.message);return;}let g=await begin('serial');if(g===null)return;try{await selected.open({baudRate:115200});if(g!==generation){await selected.close();return;}port=selected;const r=port.readable.getReader();reader=r;status('🟢 USB conectado');serialTask=(async()=>{let buf='',decoder=new TextDecoder();try{while(g===generation){let {value,done}=await r.read();if(done)break;buf+=decoder.decode(value,{stream:true});let lines=buf.split(/\r?\n/);buf=lines.pop();for(let line of lines){let a=line.trim().split(',');if(a.length===4&&a.every(s=>s.trim()!=='')){let [t,adc,vADC,vPO]=a.map(Number);if(g===generation)accept({t,adc,vADC,vPO});}}}}catch(e){if(g===generation)status('🔴 USB: '+e.message);}finally{r.releaseLock();if(g===generation)status('🔴 USB encerrado');}})();}catch(e){status('🔴 '+e.message);}};
  $('Demo').onclick=async()=>{let g=await begin('demo');if(g===null)return;demoT=0;lastT=null;status('🟠 Demo — dados sintéticos');function tick(){if(g!==generation)return;demoT+=0.5;let vPO=2.4-0.14*Number($('Demo').dataset.ph||7)+(Math.random()-0.5)*0.008;accept({t:demoT,adc:Math.round(vPO/2/3.3*4095),vADC:vPO/2,vPO});timer=setTimeout(tick,500);}tick();};
  const demoSelect=document.createElement('select');demoSelect.innerHTML=[4,7,10].map(p=>`<option value="${p}" ${p===7?'selected':''}>Demo pH ${p}</option>`).join('');demoSelect.onchange=()=> $('Demo').dataset.ph=demoSelect.value;$('Demo').after(demoSelect);
  $('Stop').onclick=stop;$('Clear').onclick=()=>{rows=[];lastT=null;refresh();};$('Reset').onclick=resetCal;
  for(let i=0;i<3;i++)$('Cap'+i).onclick=()=>{let ph=$('Ref'+i).valueAsNumber;if(!Number.isFinite(ph)||rows.length<10){status('Aguarde 10 leituras e informe o pH de referência');return;}points[i]={ph,v:mean(rows.slice(-10).map(d=>d.vPO))};$('Pt'+i).textContent=fmt(points[i].v,4)+' V';fit=null;$('Eq').textContent='Pontos alterados — recalibre.';refresh();};
  $('Fit').onclick=()=>{let p=points.filter(Boolean);if(p.length<2){$('Eq').textContent='Capture pelo menos dois pontos.';return;}let x=mean(p.map(d=>d.v)),y=mean(p.map(d=>d.ph)),sxx=p.reduce((s,d)=>s+(d.v-x)**2,0),syy=p.reduce((s,d)=>s+(d.ph-y)**2,0);if(sxx<1e-10||syy===0){$('Eq').textContent='Referências ou tensões sem separação suficiente.';return;}let a=p.reduce((s,d)=>s+(d.v-x)*(d.ph-y),0)/sxx,b=y-a*x,r2=1-p.reduce((s,d)=>s+(d.ph-a*d.v-b)**2,0)/syy;fit={a,b,r2};$('Eq').textContent=`pH = ${fmt(a,5)} × PO + (${fmt(b,5)}) | R² = ${fmt(r2,5)} (${p.length} pontos)`;refresh();};
  function download(name,content,type){let u=URL.createObjectURL(new Blob([content],{type}));let a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  $('CSV').onclick=()=>download('JSpH.csv','t_s,adc,vADC_V,vPO_estimado_V,pH_recalculado\n'+rows.map(d=>[d.t,d.adc,d.vADC,d.vPO,fit?fit.a*d.vPO+fit.b:''].join(',')).join('\n'),'text/csv');
  $('HTML').onclick=()=>{let [v,p]=traces();download('JSpH.html',`<!doctype html><meta charset="utf-8"><title>JSpH</title><script src="https://cdn.plot.ly/plotly-2.35.2.min.js"></script><h1>JSpH — sessão exportada</h1><p>${$('Eq').textContent}</p><div id="v"></div><div id="p"></div><script>Plotly.newPlot('v',${JSON.stringify([v])},${JSON.stringify(layout('Potencial','V'))});Plotly.newPlot('p',${JSON.stringify([p])},${JSON.stringify(layout('pH','pH'))});</script>`,'text/html');};
  window.__jsphDispose=()=>{disposed=true;stop();if(window.Plotly)for(let id of ['PlotV','PlotPH','PlotCal'])Plotly.purge($(id));root.remove();};
  refresh();return 'JSpH pronto';
})();

</script></body></html>
)JSPH";
void adquirir(){
  uint32_t somaADC=0,somaMV=0;
  for(int i=0;i<N_AMOSTRAS;i++){
    somaADC+=analogRead(PINO_PH);
    somaMV+=analogReadMilliVolts(PINO_PH);
    delay(2);
  }
  adc=somaADC/(float)N_AMOSTRAS;
  vADC=somaMV/(1000.0*N_AMOSTRAS);
  vPO=2.0*vADC;
  tempo=millis()/1000.0;
}
void enviarDados(){
  String json="{\"t\":"+String(tempo,3)+",\"adc\":"+String(adc,2)+",\"vADC\":"+String(vADC,4)+",\"vPO\":"+String(vPO,4)+"}";
  server.sendHeader("Cache-Control","no-store");
  server.sendHeader("Access-Control-Allow-Origin","*");
  server.send(200,"application/json",json);
}
void setup(){
  Serial.begin(115200);
  analogReadResolution(12);
  analogSetPinAttenuation(PINO_PH,ADC_11db);
  WiFi.mode(WIFI_AP);
  WiFi.softAP("JSpH-ArdBook","ardbook123");
  Serial.print("IP: "); Serial.println(WiFi.softAPIP());
  adquirir();
  server.on("/",[](){server.send_P(200,"text/html; charset=utf-8",pagina);});
  server.on("/data",enviarDados);
  server.begin();
  Serial.println("t,adc,vADC,vPO");
}
void loop(){
  server.handleClient();
  if(millis()-ultimoEnvio>=INTERVALO_MS){
    ultimoEnvio=millis(); adquirir();
    Serial.printf("%.3f,%.2f,%.4f,%.4f\n",tempo,adc,vADC,vPO);
  }
}
