// JSAmp | JSPlotly | Web Serial | Arduino Nano + INA219
// Cole no Ace e pressione Add. Requer Plotly disponível no ambiente.
(async function () {
  if (window.__jsampDispose) await window.__jsampDispose();
  const root = document.createElement('section');
  root.style.cssText = 'background:linear-gradient(145deg,#f3f5f7,#cbd2d9);color:#182633;border:1px solid #8996a3;border-radius:12px;padding:16px;margin:12px 0;font:14px system-ui;box-sizing:border-box';
  const ace = document.querySelector('.ace_editor');
  const host = ace && (ace.closest('.card') || ace);
  if (host) host.insertAdjacentElement('afterend', root); else document.body.append(root);
  root.innerHTML = `
    <h2 style="margin:0 0 12px">JSAmp <small> | Instrumentação digital</small></h2>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button id="connect">Conectar USB</button><button id="clear">Limpar</button>
      <span id="status" style="color:#a21d24">● Desconectado</span>
      <label><input id="pause" type="checkbox"> Pausar aquisição</label>
      <button id="csv">Exportar CSV</button><button id="html">Exportar HTML</button>
    </div>
    <div id="meters" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:12px 0"></div>
    <div id="stats" style="padding:10px;background:#fff;border-radius:6px">Sem dados</div>
    <div style="display:flex;gap:12px;flex-wrap:wrap;margin:12px 0">
      <label>Janela temporal <select id="window"><option>10</option><option selected>30</option><option>60</option></select> s</label>
      <label>Média móvel <select id="filter"><option>1</option><option>5</option><option>10</option><option>20</option></select> amostras</label>
    </div>
    <details open><summary>Calibração de corrente (somente painel)</summary>
      <div style="display:flex;flex-wrap:wrap;gap:8px;padding:8px 0">
        <label>Ref. 1 (mA) <input id="r1" type="number" step="any" style="width:85px"></label><button id="c1">Capturar 1</button>
        <label>Ref. 2 (mA) <input id="r2" type="number" step="any" style="width:85px"></label><button id="c2">Capturar 2</button>
        <button id="apply">Aplicar = Add</button><button id="reset">Reset calibração</button>
      </div><div id="cal">a = 1; b = 0 mA</div><div id="notice" role="status"></div>
    </details>
    <div id="plot" style="height:650px;margin-top:12px"></div>`;
  const $ = id => root.querySelector('#'+id);
  const P = window.Plotly;
  if (!P) { $('status').textContent='Plotly indisponível'; return; }
  const MAX = 20000;
  let records = [], a = 1, b = 0, captures = [null,null];
  let port = null, reader = null, running = false, task = null, busy = false;
  let lastT = null, sessionStart = null, dirty = true, disposed = false;
  const mean = xs => xs.reduce((s,x)=>s+x,0)/xs.length;
  const sd = xs => xs.length>1 ? Math.sqrt(xs.reduce((s,x)=>s+(x-mean(xs))**2,0)/(xs.length-1)) : NaN;
  const fmt = (x,n=2) => Number.isFinite(x)?x.toFixed(n):'—';
  const message = s => $('notice').textContent=s;
  const corrected = r => a*r.raw+b;
  function resetData() { records=[]; captures=[null,null]; lastT=null; sessionStart=null; dirty=true; }
  function resetCalibration() { a=1;b=0;captures=[null,null]; $('cal').textContent='a = 1; b = 0 mA'; dirty=true; }
  function series() {
    const n=Number($('filter').value); let buf=[], prev=null;
    return records.map(r=>{
      if (prev!==null && r.t-prev>0.45) buf=[];
      prev=r.t; const i=corrected(r); buf.push(i); if(buf.length>n)buf.shift();
      return {...r,i,p:i*r.v,filtered:buf.length===n?mean(buf):null};
    });
  }
  function traces(data) {
    const last=data.at(-1)?.t ?? 0, w=Number($('window').value);
    const d=data.filter(r=>r.t>=last-w), x=d.map(r=>r.t);
    const trace=(name,key,axis,color)=>({name,x,y:d.map(r=>r[key]),type:'scatter',mode:'lines',xaxis:'x',yaxis:axis,line:{color,width:1.7},connectgaps:false});
    return [trace('Corrente corrigida','i','y','#1766ac'),trace('Média móvel','filtered','y','#d97706'),trace('Tensão na carga','v','y2','#16825d'),trace('Potência na carga','p','y3','#773f9b')];
  }
  const layout={margin:{l:65,r:20,t:25,b:50},paper_bgcolor:'#f9fafb',plot_bgcolor:'#fff',hovermode:'x unified',legend:{orientation:'h',y:1.10},xaxis:{title:'Tempo (s)',anchor:'y3'},yaxis:{title:'I (mA)',domain:[.70,1]},yaxis2:{title:'V (V)',domain:[.35,.64]},yaxis3:{title:'P (mW)',domain:[0,.29]}};
  function paint() {
    const d=series(), r=d.at(-1), tail=d.slice(-20), xs=tail.map(x=>x.i);
    const cards=[['CORRENTE',r?.i,'mA'],['TENSÃO',r?.v,'V'],['POTÊNCIA',r?.p,'mW']];
    $('meters').innerHTML=cards.map(([name,v,u])=>`<div style="background:#142b3b;color:#d7f5ff;padding:14px;border-radius:8px"><small>${name}</small><div style="font: bold 26px monospace">${fmt(v, name==='TENSÃO'?3:2)} <small>${u}</small></div></div>`).join('');
    $('stats').textContent=r?`Últimas ${xs.length}: média ${fmt(mean(xs),3)} mA | DP ${fmt(sd(xs),3)} mA | mín ${fmt(Math.min(...xs))} | máx ${fmt(Math.max(...xs))} mA | passo nominal 0,1 mA | shunt ${fmt(r.shunt,3)} mV | OLED ${fmt(r.local)} mA`:'Sem dados';
    return P.react($('plot'),traces(d),layout,{responsive:true,displaylogo:false});
  }
  const timer=setInterval(async()=>{if(dirty&&!busy&&!disposed){dirty=false;busy=true;try{await paint();}catch(e){message(e.message);}finally{busy=false;}}},300);
  function parse(line) {
    if(line.startsWith('ERRO')) {message(line);return;}
    if(line.trim()==='t,shunt_mV,raw_mA,bus_V,local_mA') {resetData();resetCalibration();return;}
    const fields=line.trim().split(','); if(fields.length!==5||fields.some(v=>!v.trim()))return;
    const [t,shunt,raw,v,local]=fields.map(Number); if(![t,shunt,raw,v,local].every(Number.isFinite)||t<0)return;
    if(lastT!==null&&t<lastT){resetData();resetCalibration();}
    lastT=t; if(sessionStart===null)sessionStart=t;
    if($('pause').checked)return;
    records.push({t:t-sessionStart,shunt,raw,v,local}); if(records.length>MAX)records.shift(); dirty=true;
  }
  async function disconnect() {
    running=false; if(reader)try{await reader.cancel();}catch(e){};
    if(task)await task; task=null;
    if(port)try{await port.close();}catch(e){}; port=null;
    $('status').textContent='● Desconectado';$('status').style.color='#a21d24';$('connect').textContent='Conectar USB';
  }
  $('connect').onclick=async()=>{
    $('connect').disabled=true;
    try {
      if(port){await disconnect();return;}
      if(!navigator.serial)throw Error('Web Serial requer Chromium em HTTPS ou localhost.');
      port=await navigator.serial.requestPort(); await port.open({baudRate:115200});
      resetData();resetCalibration();running=true;
      $('status').textContent='● Conectado';$('status').style.color='#08763d';$('connect').textContent='Desconectar';
      task=(async()=>{
        let buffer='';const decoder=new TextDecoder();
        try {reader=port.readable.getReader();while(running){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split('\n');buffer=lines.pop();lines.forEach(parse);if(buffer.length>4096)buffer='';}}
        catch(e){message(e.message);}finally{running=false;if(reader){reader.releaseLock();reader=null;} $('status').textContent='● Porta encerrada';$('status').style.color='#a21d24';}
      })();
    }catch(e){message(e.message);await disconnect();}finally{$('connect').disabled=false;}
  };
  $('clear').onclick=()=>{resetData();message('Dados limpos; calibração mantida.');};
  $('window').onchange=$('filter').onchange=()=>{dirty=true;};
  function capture(k){
    const input=$('r'+(k+1)), ref=Number(input.value), tail=records.slice(-20);
    if(!input.value.trim()||!Number.isFinite(ref)||tail.length<20||$('pause').checked){message('Informe referência e adquira 20 leituras estáveis.');return;}
    const xs=tail.map(r=>r.raw);captures[k]={ref,raw:mean(xs)};
    message(`Captura ${k+1}: média bruta ${fmt(mean(xs),3)} mA; DP ${fmt(sd(xs),3)} mA.`);
  }
  $('c1').onclick=()=>capture(0);$('c2').onclick=()=>capture(1);
  $('apply').onclick=()=>{
    if(captures.some(c=>!c)){message('Capture os dois pontos.');return;}
    const [u,v]=captures, delta=v.raw-u.raw;
    if(Math.abs(delta)<0.1||Math.abs(v.ref-u.ref)<0.1){message('Referências insuficientemente separadas.');return;}
    const slope=(v.ref-u.ref)/delta;if(!Number.isFinite(slope)||slope<=0){message('Inclinação inválida.');return;}
    a=slope;b=u.ref-a*u.raw;$('cal').textContent=`a = ${fmt(a,6)}; b = ${fmt(b,6)} mA`;message('Calibração aplicada a toda a sessão; OLED inalterado.');dirty=true;
  };
  $('reset').onclick=()=>{resetCalibration();message('Calibração removida.');};
  function csv(){return ['t_s,shunt_mV,raw_mA,bus_V,oled_mA,cal_mA,p_mW,filtered_mA',...series().map(r=>[r.t,r.shunt,r.raw,r.v,r.local,r.i,r.p,r.filtered??''].join(','))].join('\n');}
  function save(content,type,name){const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  $('csv').onclick=()=>save(csv(),'text/csv','JSAmp.csv');
  $('html').onclick=async()=>{try{await paint();const img=await P.toImage($('plot'),{format:'png',width:1000,height:650});save(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>JSAmp</title><h1>JSAmp — relatório</h1><p>Calibração: a=${a}; b=${b} mA; média móvel N=${Number($('filter').value)}</p><img style="max-width:100%" src="${img}"><h2>Dados CSV</h2><pre>${csv()}</pre></html>`,'text/html','JSAmp.html');}catch(e){message(e.message);}};
  window.__jsampDispose=async()=>{disposed=true;clearInterval(timer);await disconnect();P.purge($('plot'));root.remove();};
})();
