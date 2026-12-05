// app.js
let chart, cSeries, e20Series, e50Series;
let tfInt = '15', tLeft = 15, tId;
let isDemo = true;
let d = { sig:'WAIT', entry:0, sl:0, tp1:0, tp2:0, exp:'' };

// Инициализация балансов
if(!localStorage.getItem('b_demo')) localStorage.setItem('b_demo', '10000');
if(!localStorage.getItem('b_real')) localStorage.setItem('b_real', '500');

window.onload = () => {
    lucide.createIcons(); drawStars(); initChart(); updateBalUI(); renderJ();
    generateFakeData(); 
    setTimeout(loadRealData, 1000);
    // Запускаем следящего за сделками (проверка каждые 2 сек)
    setInterval(checkActiveTrades, 2000);
};

function initChart() {
    const el = document.getElementById('chart');
    if(!el) return;
    chart = LightweightCharts.createChart(el, {
        layout: { background: { type: 'solid', color: 'transparent' }, textColor: '#94a3b8' },
        grid: { vertLines: { color: 'rgba(255,255,255,0.03)' }, horzLines: { color: 'rgba(255,255,255,0.03)' } },
        rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' }, 
        timeScale: { borderColor: 'rgba(255,255,255,0.1)', timeVisible: true },
    });
    cSeries = chart.addCandlestickSeries({ upColor: '#10B981', downColor: '#F43F5E', borderVisible: false, wickUpColor: '#10B981', wickDownColor: '#F43F5E' });
    e20Series = chart.addLineSeries({ color: '#06B6D4', lineWidth: 1, crosshairMarkerVisible: false });
    e50Series = chart.addLineSeries({ color: '#8B5CF6', lineWidth: 1, crosshairMarkerVisible: false });
    new ResizeObserver(e => { if(e[0].target.clientWidth) chart.applyOptions({ width: e[0].target.clientWidth }); }).observe(el);
}

function generateFakeData() {
    let c = [], p = 50000, t = Math.floor(Date.now()/1000) - (100 * 900);
    for(let i=0; i<100; i++) {
        let o = p, cl = p + (Math.random() - 0.5) * 600;
        let h = Math.max(o, cl) + Math.random() * 100;
        let l = Math.min(o, cl) - Math.random() * 100;
        c.push({ time: t, open: o, high: h, low: l, close: cl });
        p = cl; t += 900;
    }
    updateChart(c);
}

async function loadRealData() {
    const sym = document.getElementById('sym').value;
    try {
        const r = await fetch(`https://api.bybit.com/v5/market/kline?category=spot&symbol=${sym}&interval=${tfInt}&limit=100`);
        const j = await r.json();
        if (j.retCode === 0 && j.result.list.length > 0) {
            let c = j.result.list.reverse().map(i => ({
                time: Math.floor(Number(i[0])/1000), open: parseFloat(i[1]), high: parseFloat(i[2]), low: parseFloat(i[3]), close: parseFloat(i[4])
            }));
            updateChart(c);
        }
    } catch(e) {}
    resetT();
}

function updateChart(c) {
    cSeries.setData(c); 
    let cl = c.map(x => x.close);
    let ema = (p) => { let k=2/(p+1); let arr=[cl[0]]; for(let i=1;i<cl.length;i++) arr.push(cl[i]*k + arr[i-1]*(1-k)); return arr; };
    let e20 = ema(20), e50 = ema(50);
    e20Series.setData(c.map((x,i) => ({time:x.time, value:e20[i]})));
    e50Series.setData(c.map((x,i) => ({time:x.time, value:e50[i]})));
    
    let lp = cl[cl.length-1], l20 = e20[e20.length-1], l50 = e50[e50.length-1];
    let sig = 'WAIT', exp = "Флэт. Ждем тренд.";
    let dist = lp * 0.005; // Стоп и тейк примерно 0.5% от цены

    if (l20 > l50 && lp > l20) { sig='LONG'; exp="Тренд вверх. EMA20 > EMA50."; }
    if (l20 < l50 && lp < l20) { sig='SHORT'; exp="Тренд вниз. EMA20 < EMA50."; }

    let sl, tp1;
    if(sig==='LONG'){ sl=lp-dist; tp1=lp+dist*2; }
    else if(sig==='SHORT'){ sl=lp+dist; tp1=lp-dist*2; }
    else { sl=0; tp1=0; }

    d = { sig, entry: lp, sl, tp1, exp };

    document.getElementById('sig-box').className = 'text-center py-2 rounded-xl f-orb font-bold text-sm mb-3 ' + (sig==='LONG'?'sig-l':sig==='SHORT'?'sig-s':'sig-w');
    document.getElementById('sig-box').innerText = sig==='LONG'?'🚀 LONG':sig==='SHORT'?'🔻 SHORT':'⏳ ОЖИДАНИЕ';
    document.getElementById('v-entry').innerText = lp.toFixed(2);
    document.getElementById('v-sl').innerText = sl > 0 ? sl.toFixed(2) : '--';
    document.getElementById('v-tp1').innerText = tp1 > 0 ? tp1.toFixed(2) : '--';
    document.getElementById('ai-exp').innerText = exp;
}

function resetT() { clearInterval(tId); tLeft=15; if(document.getElementById('timer')) document.getElementById('timer').innerText=tLeft; tId=setInterval(()=>{tLeft--;if(document.getElementById('timer')) document.getElementById('timer').innerText=tLeft;if(tLeft<=0)loadRealData();},1000); }

function trade(type) {
    if(d.entry === 0) return alert("Нет данных о цене. Подождите.");
    const a = parseFloat(document.getElementById('amt').value)||10;
    const t = { 
        id: Date.now(), 
        type: type, 
        entry: d.entry, 
        sl: d.sl, 
        tp: d.tp1, 
        amt: a, 
        date: new Date().toLocaleTimeString(), 
        res: 'OPEN' 
    };
    let j = JSON.parse(localStorage.getItem('j_91'))||[]; 
    j.push(t); 
    localStorage.setItem('j_91',JSON.stringify(j)); 
    
    alert(`Ордер ${type} открыт на $${a} по цене ${d.entry.toFixed(2)}. Ожидайте закрытия.`); 
    goTab('journal',document.querySelectorAll('.n-item')[2]);
}

function checkActiveTrades() {
    let j = JSON.parse(localStorage.getItem('j_91'))||[];
    let updated = false;
    
    // Берем текущую цену с экрана (или последнюю)
    let curPrice = d.entry; 
    if(curPrice === 0) return;

    j.forEach(t => {
        if(t.res === 'OPEN') {
            // Проверка на LONG
            if(t.type === 'LONG') {
                if(curPrice >= t.tp) { t.res = 'WIN'; updated = true; changeBalance(t.amt * 2); }
                else if(curPrice <= t.sl) { t.res = 'LOSS'; updated = true; changeBalance(-t.amt); }
            }
            // Проверка на SHORT
            if(t.type === 'SHORT') {
                if(curPrice <= t.tp) { t.res = 'WIN'; updated = true; changeBalance(t.amt * 2); }
                else if(curPrice >= t.sl) { t.res = 'LOSS'; updated = true; changeBalance(-t.amt); }
            }
        }
    });

    if(updated) {
        localStorage.setItem('j_91',JSON.stringify(j));
        renderJ();
        updateBalUI();
    }
}

function changeBalance(val) {
    let b = parseFloat(localStorage.getItem(isDemo?'b_demo':'b_real')) || 0;
    b += val;
    localStorage.setItem(isDemo?'b_demo':'b_real', b);
}

function renderJ() {
    const l=document.getElementById('j-list'); 
    if(!l) return;
    let j=JSON.parse(localStorage.getItem('j_91'))||[];
    
    if(!j.length) {
        l.innerHTML='<div class="text-center text-gray-500 text-sm mt-10">Журнал пуст</div>';
        updateStats(0,0,0);
        return;
    }
    
    let closed = j.filter(x=>x.res!=='OPEN');
    let wins = closed.filter(x=>x.res==='WIN').length;
    let pnl = closed.reduce((a,x)=>a+(x.res==='WIN'?x.amt:-x.amt),0);
    updateStats(closed.length, closed.length?Math.round(wins/closed.length*100):0, pnl);

    l.innerHTML=j.reverse().map(t=>`
        <div class="glass p-3 border-l-4 ${t.type==='LONG'?'border-green-500':'border-pink-500'} flex justify-between items-center mb-2">
            <div>
                <div class="font-bold text-sm ${t.type==='LONG'?'text-green-500':'text-pink-500'}">${t.type} $${t.amt}</div>
                <div class="text-[9px] text-gray-500 f-mono">${t.date}</div>
                <div class="text-[10px]">Вход: ${t.entry.toFixed(2)} | TP: ${t.tp.toFixed(2)}</div>
            </div>
            <div class="font-bold ${t.res==='WIN'?'text-green-500':t.res==='LOSS'?'text-pink-500':'text-yellow-500'}">
                ${t.res}
            </div>
        </div>
    `).join('');
}

function updateStats(total, winrate, pnl) {
    if(document.getElementById('st-tot')) document.getElementById('st-tot').innerText=total;
    if(document.getElementById('st-win')) document.getElementById('st-win').innerText=winrate+'%';
    if(document.getElementById('st-pnl')) { 
        document.getElementById('st-pnl').innerText=(pnl>=0?'+':'')+pnl.toFixed(2)+'$'; 
        document.getElementById('st-pnl').className=`f-mono font-bold ${pnl>=0?'text-green-400':'text-pink-400'}`; 
    }
}

function updateBalUI() {
    const b = parseFloat(localStorage.getItem(isDemo?'b_demo':'b_real')) || 0;
    if(document.getElementById('bal-val')) document.getElementById('bal-val').innerText = b.toLocaleString('ru-RU',{minimumFractionDigits:2});
    
    let j=JSON.parse(localStorage.getItem('j_91'))||[]; 
    let closed = j.filter(x=>x.res!=='OPEN');
    let pnl = closed.reduce((a,x)=>a+(x.res==='WIN'?x.amt:-x.amt),0);
    
    if(document.getElementById('pnl-val')) { 
        document.getElementById('pnl-val').innerText=(pnl>=0?'+':'')+pnl.toFixed(2)+'$'; 
        document.getElementById('pnl-val').className=pnl>=0?'text-green-400':'text-pink-400'; 
    }
}

function goTab(id, el) {
    document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active')); 
    document.getElementById('t-'+id).classList.add('active');
    if(el){document.querySelectorAll('.n-item').forEach(n=>n.classList.remove('active'));el.classList.add('active');}
    if(id==='terminal' && chart) setTimeout(()=>chart.timeScale().fitContent(), 100);
    if(id==='journal') renderJ();
}
