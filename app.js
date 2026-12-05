let chart, cSeries, e20Series, e50Series;
let tfInt = '15', tLeft = 15, tId;
let isDemo = true, bDemo = parseFloat(localStorage.getItem('b_demo'))||10000, bReal = parseFloat(localStorage.getItem('b_real'))||500;
let d = { sig:'WAIT', entry:0, sl:0, tp1:0, tp2:0, exp:'Ожидание данных' };

window.onload = () => {
    lucide.createIcons(); bgStars(); setGreet(); updateBalUI(); initChart(); loadTickers(); setInterval(loadTickers, 5000);
    setTimeout(loadData, 500);
};

function initChart() {
    chart = LightweightCharts.createChart(document.getElementById('chart'), {
        layout: { background: { type: 'solid', color: 'transparent' }, textColor: '#94a3b8' },
        grid: { vertLines: { color: 'rgba(255,255,255,0.03)' }, horzLines: { color: 'rgba(255,255,255,0.03)' } },
        rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' }, timeScale: { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true },
    });
    cSeries = chart.addCandlestickSeries({ upColor: '#10B981', downColor: '#F43F5E', borderVisible: false, wickUpColor: '#10B981', wickDownColor: '#F43F5E' });
    e20Series = chart.addLineSeries({ color: '#06B6D4', lineWidth: 1, crosshairMarkerVisible: false });
    e50Series = chart.addLineSeries({ color: '#8B5CF6', lineWidth: 1, crosshairMarkerVisible: false });
    new ResizeObserver(e => { if(e[0].target.clientWidth) chart.applyOptions({ width: e[0].target.clientWidth }); }).observe(document.getElementById('chart'));
}

async function loadData() {
    const sym = document.getElementById('sym').value;
    try {
        const r = await fetch(`https://api.bybit.com/v5/market/kline?category=spot&symbol=${sym}&interval=${tfInt}&limit=150`);
        const j = await r.json();
        if (j.retCode === 0 && j.result.list.length > 0) {
            process(j.result.list.reverse().map(i => ({time: Math.floor(Number(i[0])/1000), open: parseFloat(i[1]), high: parseFloat(i[2]), low: parseFloat(i[3]), close: parseFloat(i[4])})));
        } else throw new Error();
    } catch { 
        let m=[], p=50000, t=Math.floor(Date.now()/1000)-(150*900);
        for(let i=0;i<150;i++){const o=p,cl=p+(Math.random()-0.5)*500,h=Math.max(o,cl)+Math.random()*100,l=Math.min(o,cl)-Math.random()*100;m.push({time:t,open:o,high:h,low:l,close:cl});p=cl;t+=900;}
        process(m); 
    }
    resetT();
}

function process(c) {
    cSeries.setData(c); const cl = c.map(x => x.close);
    const ema = (p) => { const k=2/(p+1); return cl.reduce((a,v,i)=>i?a.concat(v*k+a[i-1]*(1-k)):a,[cl[0]]); };
    const e20 = ema(20), e50 = ema(50);
    e20Series.setData(c.map((x,i) => ({time:x.time,value:e20[i]})));
    e50Series.setData(c.map((x,i) => ({time:x.time,value:e50[i]})));
    let rsi = 0, g=0, l=0; for(let i=1;i<=14;i++){const dif=cl[i]-cl[i-1];dif>=0?g+=dif:l-=dif;} rsi = 100 - (100/(1+(g/14)/((l/14)||0.0001)));
    let atr = 0; for(let i=c.length-14;i<c.length;i++){atr+=Math.max(c[i].high-c[i].low,Math.abs(c[i].high-c[i-1].close),Math.abs(c[i].low-c[i-1].close));} atr/=14;
    const lp = cl[cl.length-1], l20 = e20[e20.length-1], l50 = e50[e50.length-1];
    let sig = 'WAIT', exp = `Флэт. RSI: ${rsi.toFixed(1)}`;
    if (l20 > l50 && lp > l20 && rsi < 70) { sig='LONG'; exp=`Тренд вверх. RSI: ${rsi.toFixed(1)}.`; }
    else if (l20 < l50 && lp < l20 && rsi > 30) { sig='SHORT'; exp=`Тренд вниз. RSI: ${rsi.toFixed(1)}.`; }
    const dist = atr * 1.5; let sl, tp1, tp2;
    if(sig==='LONG'){sl=lp-dist;tp1=lp+dist*2;tp2=lp+dist*3;} else if(sig==='SHORT'){sl=lp+dist;tp1=lp-dist*2;tp2=lp-dist*3;} else {sl=lp-dist;tp1=lp+dist;tp2=lp+dist*2;}
    d = {sig, entry: lp, sl, tp1, tp2, exp}; updateUI();
}

function updateUI() {
    const el = document.getElementById('sig-box');
    el.className = 'text-center py-2 rounded-xl f-orb font-bold text-sm mb-3 ' + (d.sig==='LONG'?'sig-l':d.sig==='SHORT'?'sig-s':'sig-w');
    el.innerText = d.sig==='LONG'?'🚀 LONG':d.sig==='SHORT'?'🔻 SHORT':'⏳ ОЖИДАНИЕ';
    ['v-entry','v-sl','v-tp1','v-tp2'].forEach((id,i) => document.getElementById(id).innerText = [d.entry,d.sl,d.tp1,d.tp2][i].toFixed(4));
    document.getElementById('ai-exp').innerText = d.exp;
}

function resetT() { clearInterval(tId); tLeft=15; document.getElementById('timer').innerText=tLeft; tId=setInterval(()=>{tLeft--;document.getElementById('timer').innerText=tLeft;if(tLeft<=0)loadData();},1000); }

function goTab(id, el) {
    document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active')); document.getElementById('t-'+id).classList.add('active');
    if(el){document.querySelectorAll('.n-item').forEach(n=>n.classList.remove('active'));el.classList.add('active');}
    if(id==='terminal' && chart) setTimeout(()=>chart.timeScale().fitContent(), 100); if(id==='journal') renderJ();
}
function setMode(m) { isDemo = (m==='DEMO'); document.querySelectorAll('.t-btn').forEach(b=>{b.className='t-btn';if(b.innerText===m)b.classList.add(isDemo?'a-demo':'a-real');}); document.getElementById('m-label').innerText=m; document.getElementById('m-label').className=isDemo?'text-yellow-500':'text-green-500'; updateBalUI(); }
function updateBalUI() { const b = isDemo?bDemo:bReal; document.getElementById('bal-val').innerText = b.toLocaleString('ru-RU',{minimumFractionDigits:2}); updateStats(); }
function editBal() { const a=document.getElementById('edit-area'), d=document.getElementById('bal-val'); if(a.classList.contains('hidden')){a.classList.remove('hidden');a.classList.add('flex');document.getElementById('new-bal').value=isDemo?bDemo:bReal;}else{a.classList.add('hidden');a.classList.remove('flex');} }
function saveBal() { const v=parseFloat(document.getElementById('new-bal').value); if(!isNaN(v)&&v>=0){if(isDemo){bDemo=v;localStorage.setItem('b_demo',v)}else{bReal=v;localStorage.setItem('b_real',v)}updateBalUI();} editBal(); }
function setTF(i,b) { document.querySelectorAll('#tf button').forEach(x=>{x.classList.remove('bg-purple-600','text-white');x.classList.add('text-gray-400');}); b.classList.remove('text-gray-400');b.classList.add('bg-purple-600','text-white');tfInt=i;loadData(); }
function acc(el) { const c=el.nextElementSibling,i=el.querySelector('i'); if(c.classList.contains('hidden')){c.classList.remove('hidden');i.style.transform='rotate(180deg)'}else{c.classList.add('hidden');i.style.transform='rotate(0deg)'} }
function setAmt(p) { const b=isDemo?bDemo:bReal; document.getElementById('amt').value=(b*(p/100)).toFixed(2); }
function trade(type) { const a = parseFloat(document.getElementById('amt').value)||10; const t = { id:Date.now(), type, entry:d.entry, amt:a, date:new Date().toLocaleString(), res:'OPEN' }; let j = JSON.parse(localStorage.getItem('j_91'))||[]; j.push(t); localStorage.setItem('j_91',JSON.stringify(j)); alert(`Сделка ${type} на $${a} открыта!`); goTab('journal',document.querySelectorAll('.n-item')[2]); }
function renderJ() { const l=document.getElementById('j-list'); let j=JSON.parse(localStorage.getItem('j_91'))||[]; if(!j.length){l.innerHTML='<div class="text-center text-gray-500 text-sm mt-10">Журнал пуст</div>';return;} l.innerHTML=j.reverse().map(t=>`<div class="glass p-3 border-l-4 ${t.type==='LONG'?'border-green-500':'border-pink-500'} flex justify-between items-center mb-2"><div><div class="font-bold text-sm ${t.type==='LONG'?'text-green-500':'text-pink-500'}">${t.type} $${t.amt}</div><div class="text-[9px] text-gray-500 f-mono">${t.date}</div><div class="text-[10px]">Вход: ${t.entry.toFixed(4)}</div></div><div class="flex flex-col gap-1">${t.res==='OPEN'?`<button class="bg-green-900/50 text-green-400 text-[10px] px-2 py-1 rounded" onclick="closeT(${t.id},'WIN')">WIN</button><button class="bg-pink-900/50 text-pink-400 text-[10px] px-2 py-1 rounded" onclick="closeT(${t.id},'LOSS')">LOSS</button>`:`<div class="font-bold ${t.res==='WIN'?'text-green-500':'text-pink-500'}">${t.res}</div>`}</div></div>`).join(''); updateStats(); }
function closeT(id, res) { let j=JSON.parse(localStorage.getItem('j_91'))||[]; const i=j.findIndex(x=>x.id===id); if(i!==-1){j[i].res=res;localStorage.setItem('j_91',JSON.stringify(j));renderJ();} }
function updateStats() { let j=JSON.parse(localStorage.getItem('j_91'))||[]; const c=j.filter(x=>x.res!=='OPEN'), w=c.filter(x=>x.res==='WIN').length, pnl=c.reduce((a,x)=>a+(x.res==='WIN'?x.amt:-x.amt),0); if(document.getElementById('st-tot')) document.getElementById('st-tot').innerText=c.length; if(document.getElementById('st-win')) document.getElementById('st-win').innerText=c.length?Math.round(w/c.length*100)+'%':'0%'; if(document.getElementById('st-pnl')) { document.getElementById('st-pnl').innerText=(pnl>=0?'+':'')+pnl.toFixed(2)+'$'; document.getElementById('st-pnl').className=`f-mono font-bold ${pnl>=0?'text-green-400':'text-pink-400'}`; } if(document.getElementById('pnl-val')) { document.getElementById('pnl-val').innerText=(pnl>=0?'+':'')+pnl.toFixed(2)+'$'; document.getElementById('pnl-val').className=pnl>=0?'text-green-400':'text-pink-400'; } }
async function loadTickers() { const c=document.getElementById('pulse'); if(!c.children.length) ['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','DOGEUSDT'].forEach(s=>c.innerHTML+=`<div class="glass p-2 cursor-pointer" onclick="goTab('terminal',document.querySelectorAll('.n-item')[1]);document.getElementById('sym').value='${s}';loadData()"><div class="text-[9px] font-bold">${s.replace('USDT','')}</div><div class="f-mono text-xs" id="p-${s}">--</div><div class="f-mono text-[8px]" id="c-${s}">--%</div></div>`); try { const r=await fetch('https://api.bybit.com/v5/market/tickers?category=spot'), j=await r.json(); if(j.retCode===0) j.result.list.forEach(t=>{const el=document.getElementById('p-'+t.symbol);if(el){el.innerText=parseFloat(t.lastPrice).toFixed(2);const ce=document.getElementById('c-'+t.symbol),ch=parseFloat(t.price24hPcnt*100);ce.innerText=(ch>=0?'+':'')+ch.toFixed(2)+'%';ce.className=`f-mono text-[8px] ${ch>=0?'text-green-400':'text-pink-400'}`;}}); } catch(e){} }
function bgStars() { const c=document.getElementById('bg-c'),x=c.getContext('2d');let w,h,s=[]; const r=()=>{w=c.width=innerWidth;h=c.height=innerHeight;s=Array.from({length:50},()=>({x:Math.random()*w,y:Math.random()*h,r:Math.random()*1.5,s:Math.random()*0.5+0.1}));}; const a=()=>{x.clearRect(0,0,w,h);x.fillStyle="rgba(255,255,255,0.6)";s.forEach(p=>{x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill();p.y-=p.s;if(p.y<0)p.y=h});requestAnimationFrame(a);}; addEventListener('resize',r);r();a(); }
function setGreet() { const h=new Date().getHours(); document.getElementById('greet').innerText=h<12?"Доброе утро":h>=18?"Добрый вечер":"Добрый день"; }
function refreshData() { loadTickers(); loadData(); }
