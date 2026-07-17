/**
 * Delta Track - Chart.js Visualization Module
 * Creates interactive time-series price charts with smooth gradients
 * and responsive design.
 */

let priceChartInstance = null;
let analyticsChartInstance = null;

/**
 * Create or update the main price trend chart.
 */
function createPriceChart(labels, prices, targetPrice, productName) {
    const ctx = document.getElementById('priceChart').getContext('2d');

    if (priceChartInstance) {
        priceChartInstance.destroy();
    }

    // Create gradient fill
    const gradient = ctx.createLinearGradient(0, 0, 0, 350);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.3)');
    gradient.addColorStop(0.5, 'rgba(99, 102, 241, 0.1)');
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');

    const targetGradient = ctx.createLinearGradient(0, 0, 0, 350);
    targetGradient.addColorStop(0, 'rgba(245, 158, 11, 0.1)');
    targetGradient.addColorStop(1, 'rgba(245, 158, 11, 0)');

    priceChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Price',
                    data: prices,
                    borderColor: '#6366f1',
                    backgroundColor: gradient,
                    borderWidth: 2.5,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#6366f1',
                    pointBorderColor: '#1e293b',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 7,
                    pointHoverBackgroundColor: '#818cf8',
                    pointHoverBorderColor: '#fff',
                    pointHoverBorderWidth: 2,
                },
                {
                    label: 'Target Price',
                    data: Array(labels.length).fill(targetPrice),
                    borderColor: '#f59e0b',
                    backgroundColor: targetGradient,
                    borderWidth: 2,
                    borderDash: [8, 4],
                    fill: true,
                    tension: 0,
                    pointRadius: 0,
                    pointHoverRadius: 0,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        color: '#94a3b8',
                        font: { family: "'Inter', sans-serif", size: 12, weight: 500 },
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 20,
                    },
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#e2e8f0',
                    bodyColor: '#cbd5e1',
                    borderColor: 'rgba(99, 102, 241, 0.3)',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    titleFont: { size: 13, weight: 600 },
                    bodyFont: { size: 12 },
                    displayColors: true,
                    callbacks: {
                        label: function (context) {
                            return ` ${context.dataset.label}: ₹${context.parsed.y.toLocaleString('en-IN')}`;
                        },
                    },
                },
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.04)',
                        drawBorder: false,
                    },
                    ticks: {
                        color: '#64748b',
                        font: { size: 11 },
                        maxTicksLimit: 8,
                    },
                },
                y: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.04)',
                        drawBorder: false,
                    },
                    ticks: {
                        color: '#64748b',
                        font: { size: 11 },
                        callback: function (value) {
                            return '₹' + value.toLocaleString('en-IN');
                        },
                    },
                },
            },
        },
    });
}

/**
 * Create the analytics comparison chart.
 */
function createAnalyticsChart(labels, prices, productName) {
    const ctx = document.getElementById('analyticsChart').getContext('2d');

    if (analyticsChartInstance) {
        analyticsChartInstance.destroy();
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.3)');
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0)');

    // Calculate price changes for bar chart
    const changes = prices.map((p, i) => i > 0 ? p - prices[i - 1] : 0);

    analyticsChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Price Change',
                    data: changes,
                    backgroundColor: changes.map(c =>
                        c >= 0 ? 'rgba(244, 63, 94, 0.6)' : 'rgba(16, 185, 129, 0.6)'
                    ),
                    borderColor: changes.map(c =>
                        c >= 0 ? '#f43f5e' : '#10b981'
                    ),
                    borderWidth: 1,
                    borderRadius: 4,
                    barPercentage: 0.6,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    labels: {
                        color: '#94a3b8',
                        font: { family: "'Inter', sans-serif", size: 12 },
                    },
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#e2e8f0',
                    bodyColor: '#cbd5e1',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: function (context) {
                            const val = context.parsed.y;
                            const sign = val >= 0 ? '+' : '';
                            return ` Change: ${sign}₹${Math.abs(val).toLocaleString('en-IN')}`;
                        },
                    },
                },
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
                    ticks: { color: '#64748b', font: { size: 11 }, maxTicksLimit: 10 },
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
                    ticks: {
                        color: '#64748b',
                        font: { size: 11 },
                        callback: (v) => (v >= 0 ? '+' : '') + '₹' + v.toLocaleString('en-IN'),
                    },
                },
            },
        },
    });
}

/**
 * Show empty chart state.
 */
function showEmptyChart(canvasId) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    
    const instance = canvasId === 'priceChart' ? priceChartInstance : analyticsChartInstance;
    if (instance) instance.destroy();

    const chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5'],
            datasets: [{
                label: 'No Data',
                data: [0, 0, 0, 0, 0],
                borderColor: 'rgba(100, 116, 139, 0.3)',
                borderWidth: 1,
                borderDash: [5, 5],
                fill: false,
                pointRadius: 0,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.02)' },
                    ticks: { color: '#475569', font: { size: 11 } },
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.02)' },
                    ticks: { display: false },
                },
            },
        },
    });

    if (canvasId === 'priceChart') priceChartInstance = chart;
    else analyticsChartInstance = chart;
}
