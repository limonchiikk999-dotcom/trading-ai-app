
// --- КОНФИГУРАЦИЯ ---
const THEME = {
    bg: '#050608', panel: '#0D1118', panelSec: '#121923',
    accent: '#FF6B35', red: '#FF3B45', green: '#10B981',
    text: '#FFFFFF', textMuted: '#8E8EA0'
};

let chart, candleSeries, volumeSeries, ema50Series;
let currentSymbol = 'BTCUSDT';
let currentTF = '15';
let currentPrice = 65432.10;

// --- ИНИЦИАЛИЗАЦИЯ ГРАФИКА ---
window.onload = () => {
    lucide.createIcons();
    initChart();
    updateUI();
};

function initChart() {
    const container = document.getElementById('chart-container');
    if (!container) return;

    chart = LightweightCharts.createChart(container, {
        layout: { background: { type: 'solid', color: 'transparent' }, textColor: THEME.textMuted },
        grid: { vertLines: { color: 'rgba(255, 255, 255, 0.03)' }, horzLines: { color: 'rgba(255, 255, 255, 0.03)' } },
        crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
        rightPriceScale: { borderColor: 'rgba(255, 255, 255, 0.1)' },
        timeScale: { borderColor: 'rgba(255, 255, 255, 0.1)', timeVisible: true },
    });

    candleSeries = chart.addCandlestickSeries({
        upColor: THEME.green, downColor: THEME.red, borderVisible: false, wickUpColor: THEME.green, wickDownColor: THEME.red
    });

    volumeSeries = chart.addHistogramSeries({
        color: '#26a69a', priceFormat: { type: 'volume' }, priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });

    ema50Series = chart.addLineSeries({ color: THEME.accent, lineWidth: 2, crosshairMarkerVisible: false });

    new ResizeObserver(entries => {
        if (entries.length === 0 || entries[0].target.clientWidth === 0) return;
        chart.applyOptions({ width: entries[0].target.clientWidth });
    }).observe(container);

    fetchMarketData();
}

// --- ЗАГРУЗКА РЕАЛЬНЫХ ДАННЫХ С BYBIT ---
async function fetchMarketData() {
    try {
        const res = await fetch(`https://api.bybit.com/v5/market/kline?category=spot&symbol=${currentSymbol}&interval=${currentTF}&limit=150`);
        const data = await res.json();
        
        if (data.retCode === 0 && data.result.list.length > 0) {
            const raw = data.result.list.reverse();
            const candles = raw.map(i => ({
                time: Math.floor(Number(i[0]) / 1000),
                open: parseFloat(i[1]), high: parseFloat(i[2]), 
                low: parseFloat(i[3]), close: parseFloat(i[4])
            }));
            
            const volumes = raw.map(i => ({
                time: Math.floor(Number(i[0]) / 1000),
                value: parseFloat(i[5]),
                color: parseFloat(i[4]) >= parseFloat(i[1]) ? 'rgba(16, 185, 129, 0.4)' : 'rgba(255, 59, 69, 0.4)'
            }));

            candleSeries.setData(candles);
            volumeSeries.setData(volumes);
            
            // Считаем EMA 50 (упрощенно для визуала)
            let emaData = [];
            let k = 2 / (50 + 1);
            let ema = candles[0].close;
            candles.forEach((c, idx) => {
                ema = c.close * k + ema * (1 - k);
                if(idx > 20) emaData.push({ time: c.time, value: ema });
            });
            ema50Series.setData(emaData);

            currentPrice = candles[candles.length - 1].close;
            updateUI();
        } else {
            generateMockData();
        }
    } catch (e) {
        generateMockData(); // Если API заблокирован, рисуем заглушку
    }
}

// --- МОК-ДАННЫЕ (ЕСЛИ API НЕ РАБОТАЕТ) ---
function generateMockData() {
    let data = [], volumeData = [], emaData = [];
    let time = Math.floor(Date.now() / 1000) - (150 * 900);
    let open = 65000;
    let ema = open;

    for (let i = 0; i < 150; i++) {
        let close = open + (Math.random() - 0.5) * 800;
        let high = Math.max(open, close) + Math.random() * 150;
        let low = Math.min(open, close) - Math.random() * 150;

        data.push({ time: time, open: open, high: high, low: low, close: close });
        volumeData.push({ time: time, value: Math.random() * 500, color: close >= open ? 'rgba(16,185,129,0.4)' : 'rgba(255,59,69,0.4)' });
        
        ema = close * (2/51) + ema * (1 - 2/51);
        if(i > 20) emaData.push({ time: time, value: ema });

        open = close;
        time += 900;
    }
    
    candleSeries.setData(data);
    volumeSeries.setData(volumeData);
    ema50Series.setData(emaData);
    currentPrice = data[data.length - 1].close;
    updateUI();
}

// --- ОБНОВЛЕНИЕ ИНТЕРФЕЙСА ---
function updateUI() {
    const symName = currentSymbol.replace('USDT', '/USDT');
    document.getElementById('current-pair-title').innerText = symName;
    document.getElementById('current-pair-price').innerText = currentPrice.toLocaleString('en-US', {minimumFractionDigits: 2});
    
    // Симуляция AI Аналитики
    const signals = [
        { type: 'BUY', color: THEME.green, conf: 85, desc: "Сильный бычий импульс. Цена пробила EMA 50 на высоком объеме." },
        { type: 'SELL', color: THEME.red, conf: 72, desc: "Медвежье расхождение на RSI. Цена отскочила от уровня сопротивления." },
        { type: 'NEUTRAL', color: THEME.accent, conf: 50, desc: "Рынок в консолидации. Ожидаем пробоя." }
    ];
    const sig = signals[Math.floor(Math.random() * signals.length)];
    
    const sigEl = document.getElementById('ai-signal-badge');
    sigEl.innerText = sig.type;
    sigEl.style.color = sig.color;
    sigEl.style.borderColor = sig.color;
    sigEl.style.boxShadow = `0 0 15px ${sig.color}40`;

    document.getElementById('ai-confidence').innerText = sig.conf + '%';
    document.getElementById('ai-confidence-bar').style.width = sig.conf + '%';
    document.getElementById('ai-explanation').innerText = sig.desc;

    document.getElementById('val-entry').innerText = currentPrice.toFixed(2);
    document.getElementById('val-sl').innerText = (currentPrice * 0.98).toFixed(2);
    document.getElementById('val-tp').innerText = (currentPrice * 1.05).toFixed(2);
}

// --- СОБЫТИЯ ---
document.addEventListener('DOMContentLoaded', () => {
    // Смена пары
    document.querySelectorAll('.pair-item').forEach(item => {
        item.addEventListener('click', function() {
            document.querySelectorAll('.pair-item').forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            currentSymbol = this.dataset.symbol;
            fetchMarketData();
        });
    });

    // Смена таймфрейма
    document.querySelectorAll('.tf-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.tf-btn').forEach(b => {
                b.classList.remove('bg-[#FF6B35]', 'text-white');
                b.classList.add('text-gray-400');
            });
            this.classList.add('bg-[#FF6B35]', 'text-white');
            this.classList.remove('text-gray-400');
            currentTF = this.innerText.replace('m','').replace('H','60').replace('D','D');
            fetchMarketData();
        });
    });

    // Кнопки Buy/Sell
    document.getElementById('btn-buy').addEventListener('click', () => alert(`Ордер BUY на ${currentSymbol} по ${currentPrice}`));
    document.getElementById('btn-sell').addEventListener('click', () => alert(`Ордер SELL на ${currentSymbol} по ${currentPrice}`));
});
