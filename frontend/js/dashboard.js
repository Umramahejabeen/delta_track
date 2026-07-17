/**
 * Delta Track - Dashboard Module
 * Main application logic for the dashboard view.
 * Handles product management, navigation, data loading, and UI interactions.
 */

// ═══ Global State ═══
let currentProducts = [];
let currentFilter = 'all';
let currentView = 'dashboard';

// ═══ Initialization ═══
document.addEventListener('DOMContentLoaded', async () => {
    // Check authentication
    if (!api.isAuthenticated()) {
        window.location.href = 'index.html';
        return;
    }

    try {
        await initializeDashboard();
    } catch (error) {
        console.error('Dashboard init error:', error);
        showToast('Failed to load dashboard: ' + error.message, 'error');
    }
});

/**
 * Initialize the dashboard with user data and stats.
 */
async function initializeDashboard() {
    const user = api.getUser();
    
    // Set user info in sidebar
    if (user) {
        document.getElementById('userName').textContent = user.username || 'User';
        document.getElementById('userEmail').textContent = user.email || '';
        document.getElementById('userAvatar').textContent = 
            (user.username || 'U').charAt(0).toUpperCase();
    }

    // Load all data in parallel
    await Promise.all([
        loadDashboardStats(),
        loadProducts(),
        loadRecentActivity(),
        loadSchedulerStatus(),
    ]);

    // Show dashboard
    document.getElementById('loadingScreen').style.display = 'none';
    document.getElementById('dashboardLayout').style.display = 'flex';

    // Initialize empty chart
    showEmptyChart('priceChart');
}

// ═══ Navigation ═══

/**
 * Navigate between dashboard views.
 */
function navigateTo(view) {
    // Update nav items
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    
    const navMap = {
        dashboard: 'navDashboard',
        products: 'navProducts',
        analytics: 'navAnalytics',
        scheduler: 'navScheduler',
        settings: 'navSettings',
    };
    
    const navId = navMap[view];
    if (navId) document.getElementById(navId).classList.add('active');

    // Hide all views
    const views = ['dashboardView', 'watchlistView', 'analyticsView', 'schedulerView', 'settingsView'];
    views.forEach(v => {
        const el = document.getElementById(v);
        if (el) el.style.display = 'none';
    });

    // Show selected view
    switch (view) {
        case 'dashboard':
            document.getElementById('dashboardView').style.display = 'block';
            break;
        case 'products':
            document.getElementById('watchlistView').style.display = 'block';
            renderWatchlistProducts(currentProducts);
            break;
        case 'analytics':
            document.getElementById('analyticsView').style.display = 'block';
            populateAnalyticsDropdown();
            renderComparisonTable();
            showEmptyChart('analyticsChart');
            break;
        case 'scheduler':
            document.getElementById('schedulerView').style.display = 'block';
            loadSchedulerStatus();
            break;
        case 'settings':
            document.getElementById('settingsView').style.display = 'block';
            loadSettingsData();
            break;
    }

    currentView = view;
    closeSidebar();
}

/**
 * Toggle mobile sidebar.
 */
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
}

function closeSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
}

// ═══ Dashboard Stats ═══

/**
 * Load and display dashboard statistics.
 */
async function loadDashboardStats() {
    try {
        const stats = await api.getDashboardStats();
        
        document.getElementById('statTotalProducts').textContent = stats.total_products;
        document.getElementById('statActiveProducts').textContent = stats.active_products;
        document.getElementById('statAlerts').textContent = stats.alerts_triggered;
        document.getElementById('statTargetsMet').textContent = stats.targets_met;

        // Analytics stats
        document.getElementById('analyticsSavings').textContent = 
            stats.total_savings ? `₹${stats.total_savings.toLocaleString('en-IN')}` : '₹0';
        document.getElementById('analyticsAvgDelta').textContent = 
            stats.avg_price_delta ? `₹${Math.abs(stats.avg_price_delta).toLocaleString('en-IN')}` : '₹0';
    } catch (error) {
        console.error('Failed to load stats:', error);
    }
}

// ═══ Products ═══

/**
 * Load products list from API.
 */
async function loadProducts() {
    try {
        const data = await api.getProducts(1, 100);
        currentProducts = data.products;
        
        document.getElementById('navProductCount').textContent = data.total;
        
        // Populate chart dropdowns
        populateChartDropdown();
        
        // Calculate total checks for analytics
        const totalChecks = currentProducts.reduce((sum, p) => sum + (p.check_count || 0), 0);
        document.getElementById('analyticsTotalChecks').textContent = totalChecks;

        renderProducts(currentProducts);

        // Also update watchlist view if it's currently visible
        if (currentView === 'products') {
            renderWatchlistProducts(currentProducts);
        }
    } catch (error) {
        console.error('Failed to load products:', error);
        showToast('Failed to load products', 'error');
    }
}

/**
 * Render products to the dashboard grid (shows latest 6).
 */
function renderProducts(products) {
    const grid = document.getElementById('productsGrid');
    const empty = document.getElementById('emptyState');

    if (products.length === 0) {
        grid.innerHTML = '';
        empty.style.display = 'block';
        return;
    }

    empty.style.display = 'none';
    // Show only the latest 6 on the dashboard
    const display = products.slice(0, 6);
    grid.innerHTML = display.map(product => createProductCard(product)).join('');
}

/**
 * Create HTML for a product card.
 */
function createProductCard(product) {
    const currency = product.currency === 'INR' ? '₹' : product.currency === 'USD' ? '$' : product.currency;
    const currentPrice = product.current_price 
        ? `${currency}${product.current_price.toLocaleString('en-IN')}` 
        : 'Fetching...';
    const targetPrice = `${currency}${product.target_price.toLocaleString('en-IN')}`;
    
    // Calculate progress percentage
    let progressPct = 0;
    let progressClass = 'negative';
    if (product.current_price && product.target_price) {
        if (product.current_price <= product.target_price) {
            progressPct = 100;
            progressClass = 'positive';
        } else {
            const diff = product.current_price - product.target_price;
            const range = product.highest_price ? product.highest_price - product.target_price : diff * 2;
            progressPct = Math.max(5, Math.min(95, ((range - diff) / range) * 100));
        }
    }

    const statusMap = {
        active: 'Active',
        paused: 'Paused',
        error: 'Error',
        price_met: '🎯 Target Met',
    };

    const platformEmojis = {
        amazon: '🛒',
        flipkart: '🛍️',
        myntra: '👗',
        meesho: '📱',
        other: '🌐',
    };

    const platformEmoji = platformEmojis[product.platform] || '🌐';
    const platformName = product.platform ? product.platform.charAt(0).toUpperCase() + product.platform.slice(1) : 'Website';

    const lowestPrice = product.lowest_price ? `${currency}${product.lowest_price.toLocaleString('en-IN')}` : '-';
    const highestPrice = product.highest_price ? `${currency}${product.highest_price.toLocaleString('en-IN')}` : '-';
    const lastChecked = product.last_checked 
        ? new Date(product.last_checked).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })
        : 'Never';

    return `
        <div class="product-card animate-fade-in">
            <div class="product-card-header">
                ${product.image_url 
                    ? `<img src="${product.image_url}" alt="${product.name}" class="product-image" onerror="this.outerHTML='<div class=\\'product-image-placeholder\\'>${platformEmoji}</div>'">`
                    : `<div class="product-image-placeholder">${platformEmoji}</div>`
                }
                <div class="product-meta">
                    <div class="product-name" title="${product.name}">${product.name}</div>
                    <div class="product-platform">${platformEmoji} ${platformName} · ${lastChecked}</div>
                </div>
                <span class="product-status ${product.status}">${statusMap[product.status] || product.status}</span>
            </div>
            <div class="product-card-body">
                <div class="price-display">
                    <span class="price-current">${currentPrice}</span>
                    <span class="price-target">Target: ${targetPrice}</span>
                </div>
                <div class="price-delta-bar">
                    <div class="price-delta-fill ${progressClass}" style="width: ${progressPct}%"></div>
                </div>
                <div class="product-stats">
                    <div class="product-stat">
                        <div class="product-stat-label">Lowest</div>
                        <div class="product-stat-value">${lowestPrice}</div>
                    </div>
                    <div class="product-stat">
                        <div class="product-stat-label">Highest</div>
                        <div class="product-stat-value">${highestPrice}</div>
                    </div>
                    <div class="product-stat">
                        <div class="product-stat-label">Checks</div>
                        <div class="product-stat-value">${product.check_count}</div>
                    </div>
                </div>
            </div>
            <div class="product-card-actions">
                <button class="btn btn-ghost btn-sm" onclick="viewProductDetail(${product.id})">📋 Details</button>
                <button class="btn btn-ghost btn-sm" onclick="openEditProductModal(${product.id})">✏️ Edit</button>
                <button class="btn btn-ghost btn-sm" onclick="scrapeProduct(${product.id})">🔄 Scrape</button>
                <button class="btn btn-ghost btn-sm" onclick="confirmDeleteProduct(${product.id})" style="color: var(--danger-400);">🗑️</button>
            </div>
        </div>
    `;
}

/**
 * Filter products by status (dashboard).
 */
function filterByStatus(status, element) {
    currentFilter = status;
    
    // Update active pill
    document.querySelectorAll('#filterPills .filter-pill').forEach(p => p.classList.remove('active'));
    element.classList.add('active');

    const filtered = status === 'all' 
        ? currentProducts 
        : currentProducts.filter(p => p.status === status);
    
    renderProducts(filtered);
}

/**
 * Search/filter products by name (dashboard).
 */
function filterProducts() {
    const search = document.getElementById('productSearch').value.toLowerCase();
    
    let filtered = currentFilter === 'all' 
        ? currentProducts 
        : currentProducts.filter(p => p.status === currentFilter);
    
    if (search) {
        filtered = filtered.filter(p => p.name.toLowerCase().includes(search));
    }
    
    renderProducts(filtered);
}

// ═══ Watchlist View ═══

let watchlistFilter = 'all';

/**
 * Render products to the watchlist grid (shows ALL products).
 */
function renderWatchlistProducts(products) {
    const grid = document.getElementById('watchlistGrid');
    const empty = document.getElementById('watchlistEmptyState');
    const countEl = document.getElementById('watchlistCount');

    if (countEl) countEl.textContent = products.length;

    if (products.length === 0) {
        grid.innerHTML = '';
        empty.style.display = 'block';
        return;
    }

    empty.style.display = 'none';
    grid.innerHTML = products.map(product => createProductCard(product)).join('');
}

/**
 * Filter watchlist products by status.
 */
function filterWatchlistByStatus(status, element) {
    watchlistFilter = status;

    document.querySelectorAll('#watchlistFilterPills .filter-pill').forEach(p => p.classList.remove('active'));
    element.classList.add('active');

    let filtered = status === 'all'
        ? currentProducts
        : currentProducts.filter(p => p.status === status);

    renderWatchlistProducts(filtered);
}

/**
 * Search/filter watchlist products by name.
 */
function filterWatchlistProducts() {
    const search = document.getElementById('watchlistSearch').value.toLowerCase();

    let filtered = watchlistFilter === 'all'
        ? currentProducts
        : currentProducts.filter(p => p.status === watchlistFilter);

    if (search) {
        filtered = filtered.filter(p => p.name.toLowerCase().includes(search));
    }

    renderWatchlistProducts(filtered);
}

/**
 * Sort watchlist products.
 */
function sortWatchlistProducts() {
    const sort = document.getElementById('watchlistSort').value;
    let sorted = [...currentProducts];

    switch (sort) {
        case 'newest':
            sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            break;
        case 'oldest':
            sorted.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
            break;
        case 'name_asc':
            sorted.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'name_desc':
            sorted.sort((a, b) => b.name.localeCompare(a.name));
            break;
        case 'price_low':
            sorted.sort((a, b) => (a.current_price || Infinity) - (b.current_price || Infinity));
            break;
        case 'price_high':
            sorted.sort((a, b) => (b.current_price || 0) - (a.current_price || 0));
            break;
        case 'delta_low':
            sorted.sort((a, b) => (a.price_delta || Infinity) - (b.price_delta || Infinity));
            break;
    }

    // Apply current filter 
    if (watchlistFilter !== 'all') {
        sorted = sorted.filter(p => p.status === watchlistFilter);
    }

    const search = document.getElementById('watchlistSearch').value.toLowerCase();
    if (search) {
        sorted = sorted.filter(p => p.name.toLowerCase().includes(search));
    }

    renderWatchlistProducts(sorted);
}

// ═══ Product Actions ═══

/**
 * Open the Add Product modal.
 */
function openAddProductModal() {
    document.getElementById('addProductForm').reset();
    openModal('addProductModal');
}

/**
 * Handle add product form submission.
 */
async function handleAddProduct(event) {
    event.preventDefault();
    
    const btn = document.getElementById('addProductBtn');
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Adding...';

    try {
        const productData = {
            name: document.getElementById('productName').value.trim(),
            url: document.getElementById('productUrl').value.trim(),
            target_price: parseFloat(document.getElementById('productTargetPrice').value),
            currency: document.getElementById('productCurrency').value,
            scraper_type: document.getElementById('productScraperType').value,
            css_selector: document.getElementById('productSelector').value.trim() || null,
        };

        const product = await api.addProduct(productData);
        
        showToast(`"${product.name}" added to watchlist!`, 'success');
        closeModal('addProductModal');
        
        // Reload data
        await Promise.all([loadProducts(), loadDashboardStats()]);
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '🚀 Start Tracking';
    }
}

/**
 * Open the Edit Product modal.
 */
function openEditProductModal(productId) {
    const product = currentProducts.find(p => p.id === productId);
    if (!product) return;

    document.getElementById('editProductId').value = product.id;
    document.getElementById('editProductName').value = product.name;
    document.getElementById('editTargetPrice').value = product.target_price;
    document.getElementById('editProductStatus').value = product.status === 'price_met' ? 'active' : product.status;
    document.getElementById('editScraperType').value = product.scraper_type;
    document.getElementById('editCssSelector').value = product.css_selector || '';
    document.getElementById('editAlertEnabled').checked = product.alert_enabled;

    closeModal('productDetailModal');
    openModal('editProductModal');
}

/**
 * Handle edit product form submission.
 */
async function handleEditProduct(event) {
    event.preventDefault();

    const btn = document.getElementById('editProductBtn');
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Saving...';

    try {
        const productId = parseInt(document.getElementById('editProductId').value);
        const updateData = {
            name: document.getElementById('editProductName').value.trim(),
            target_price: parseFloat(document.getElementById('editTargetPrice').value),
            status: document.getElementById('editProductStatus').value,
            scraper_type: document.getElementById('editScraperType').value,
            css_selector: document.getElementById('editCssSelector').value.trim() || null,
            alert_enabled: document.getElementById('editAlertEnabled').checked,
        };

        await api.updateProduct(productId, updateData);
        showToast('Product updated successfully', 'success');
        closeModal('editProductModal');

        await Promise.all([loadProducts(), loadDashboardStats()]);
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '💾 Save Changes';
    }
}

/**
 * Manually scrape a product.
 */
async function scrapeProduct(productId) {
    showToast('Scraping price... This may take a moment.', 'info');

    try {
        const result = await api.scrapeProduct(productId);
        
        if (result.success) {
            showToast(
                `Price found: ₹${result.price.toLocaleString('en-IN')} (via ${result.scraper_used})`,
                'success'
            );
            await loadProducts();
        } else {
            showToast(`Scrape failed: ${result.error}`, 'error');
        }
    } catch (error) {
        showToast(`Scrape error: ${error.message}`, 'error');
    }
}

/**
 * Confirm and delete a product from watchlist.
 */
function confirmDeleteProduct(productId) {
    const product = currentProducts.find(p => p.id === productId);
    if (!product) return;

    showConfirm(
        'Remove Product',
        `Are you sure you want to remove "${product.name}" from your watchlist? This will delete all price history for this product.`,
        async () => {
            try {
                await api.deleteProduct(productId);
                showToast('Product removed from watchlist', 'success');
                await Promise.all([loadProducts(), loadDashboardStats()]);
            } catch (error) {
                showToast(error.message, 'error');
            }
        }
    );
}

/**
 * View product details in modal.
 */
async function viewProductDetail(productId) {
    const product = currentProducts.find(p => p.id === productId);
    if (!product) return;

    const currency = product.currency === 'INR' ? '₹' : product.currency;

    document.getElementById('detailProductName').textContent = product.name;
    document.getElementById('detailScrapeBtn').onclick = () => {
        closeModal('productDetailModal');
        scrapeProduct(productId);
    };
    document.getElementById('detailEditBtn').onclick = () => {
        openEditProductModal(productId);
    };

    const body = document.getElementById('productDetailBody');
    body.innerHTML = `
        <div style="display: grid; gap: 16px;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div style="background: var(--surface-glass); padding: 16px; border-radius: var(--radius-md);">
                    <div style="font-size: 12px; color: var(--dark-500); text-transform: uppercase; letter-spacing: 1px;">Current Price</div>
                    <div style="font-size: 24px; font-weight: 800; color: var(--dark-100); margin-top: 4px;">
                        ${product.current_price ? `${currency}${product.current_price.toLocaleString('en-IN')}` : 'N/A'}
                    </div>
                </div>
                <div style="background: var(--surface-glass); padding: 16px; border-radius: var(--radius-md);">
                    <div style="font-size: 12px; color: var(--dark-500); text-transform: uppercase; letter-spacing: 1px;">Target Price</div>
                    <div style="font-size: 24px; font-weight: 800; color: var(--warning-400); margin-top: 4px;">
                        ${currency}${product.target_price.toLocaleString('en-IN')}
                    </div>
                </div>
            </div>
            
            <div style="background: var(--surface-glass); padding: 16px; border-radius: var(--radius-md);">
                <div style="font-size: 12px; color: var(--dark-500); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">Price Delta</div>
                <div style="font-size: 20px; font-weight: 700; color: ${product.is_target_met ? 'var(--accent-400)' : 'var(--danger-400)'};">
                    ${product.price_delta !== null ? `${product.price_delta >= 0 ? '+' : ''}${currency}${Math.abs(product.price_delta).toLocaleString('en-IN')}` : 'N/A'}
                    ${product.price_delta_percentage !== null ? `<span style="font-size: 14px;">(${product.price_delta_percentage >= 0 ? '+' : ''}${product.price_delta_percentage.toFixed(1)}%)</span>` : ''}
                </div>
                ${product.is_target_met ? '<div style="color: var(--accent-400); font-size: 14px; margin-top: 4px;">🎯 Target price has been met!</div>' : ''}
            </div>

            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
                <div style="background: var(--surface-glass); padding: 12px; border-radius: var(--radius-md); text-align: center;">
                    <div style="font-size: 11px; color: var(--dark-500);">LOWEST</div>
                    <div style="font-size: 16px; font-weight: 700; color: var(--accent-400);">
                        ${product.lowest_price ? `${currency}${product.lowest_price.toLocaleString('en-IN')}` : '-'}
                    </div>
                </div>
                <div style="background: var(--surface-glass); padding: 12px; border-radius: var(--radius-md); text-align: center;">
                    <div style="font-size: 11px; color: var(--dark-500);">HIGHEST</div>
                    <div style="font-size: 16px; font-weight: 700; color: var(--danger-400);">
                        ${product.highest_price ? `${currency}${product.highest_price.toLocaleString('en-IN')}` : '-'}
                    </div>
                </div>
                <div style="background: var(--surface-glass); padding: 12px; border-radius: var(--radius-md); text-align: center;">
                    <div style="font-size: 11px; color: var(--dark-500);">CHECKS</div>
                    <div style="font-size: 16px; font-weight: 700; color: var(--dark-200);">${product.check_count}</div>
                </div>
            </div>

            <div style="font-size: 13px; color: var(--dark-400);">
                <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-subtle);">
                    <span>Platform</span>
                    <span style="color: var(--dark-200);">${product.platform || 'Unknown'}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-subtle);">
                    <span>Scraper</span>
                    <span style="color: var(--dark-200);">${product.scraper_type}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-subtle);">
                    <span>Status</span>
                    <span class="product-status ${product.status}" style="font-size: 11px;">${product.status}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-subtle);">
                    <span>Alerts</span>
                    <span style="color: var(--dark-200);">${product.alert_enabled ? '✅ Enabled' : '❌ Disabled'}</span>
                </div>
                <div style="display: flex; justify-content: space-between; padding: 8px 0;">
                    <span>Last Checked</span>
                    <span style="color: var(--dark-200);">
                        ${product.last_checked ? new Date(product.last_checked).toLocaleString('en-IN') : 'Never'}
                    </span>
                </div>
            </div>

            <a href="${product.url}" target="_blank" class="btn btn-ghost btn-full" style="text-align: center;">
                🔗 Open Product Page
            </a>
            
            ${product.last_error ? `
                <div style="background: rgba(244, 63, 94, 0.1); border: 1px solid rgba(244, 63, 94, 0.2); padding: 12px; border-radius: var(--radius-md); font-size: 13px; color: var(--danger-400);">
                    ⚠️ Last Error: ${product.last_error}
                </div>
            ` : ''}
        </div>
    `;

    openModal('productDetailModal');
}

// ═══ Charts ═══

/**
 * Populate the chart product dropdown.
 */
function populateChartDropdown() {
    const select = document.getElementById('chartProductSelect');
    const current = select.value;
    
    select.innerHTML = '<option value="">Select product...</option>';
    currentProducts.forEach(p => {
        select.innerHTML += `<option value="${p.id}">${p.name}</option>`;
    });
    
    if (current) select.value = current;
}

function populateAnalyticsDropdown() {
    const select = document.getElementById('analyticsProductSelect');
    select.innerHTML = '<option value="">Select product...</option>';
    currentProducts.forEach(p => {
        select.innerHTML += `<option value="${p.id}">${p.name}</option>`;
    });
}

/**
 * Load and display price chart for selected product.
 */
async function loadProductChart() {
    const productId = document.getElementById('chartProductSelect').value;
    if (!productId) {
        showEmptyChart('priceChart');
        return;
    }

    try {
        const data = await api.getPriceHistory(productId);
        const product = currentProducts.find(p => p.id === parseInt(productId));

        if (data.history.length === 0) {
            showEmptyChart('priceChart');
            showToast('No price history available yet', 'info');
            return;
        }

        const labels = data.history.map(h => 
            new Date(h.checked_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
        );
        const prices = data.history.map(h => h.price);
        const targetPrice = product ? product.target_price : 0;

        createPriceChart(labels, prices, targetPrice, data.product_name);
    } catch (error) {
        console.error('Failed to load chart:', error);
        showToast('Failed to load price history', 'error');
    }
}

/**
 * Load analytics chart.
 */
async function loadAnalyticsChart() {
    const productId = document.getElementById('analyticsProductSelect').value;
    if (!productId) {
        showEmptyChart('analyticsChart');
        return;
    }

    try {
        const data = await api.getPriceHistory(productId);

        if (data.history.length < 2) {
            showEmptyChart('analyticsChart');
            showToast('Need at least 2 price points for analytics', 'info');
            return;
        }

        const labels = data.history.map(h =>
            new Date(h.checked_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
        );
        const prices = data.history.map(h => h.price);

        createAnalyticsChart(labels, prices, data.product_name);
    } catch (error) {
        showToast('Failed to load analytics', 'error');
    }
}

/**
 * Render the product comparison table in analytics.
 */
function renderComparisonTable() {
    const tbody = document.getElementById('comparisonTableBody');
    if (!currentProducts.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 24px; color: var(--dark-500);">No products tracked yet</td></tr>';
        return;
    }

    tbody.innerHTML = currentProducts.map(p => {
        const c = p.currency === 'INR' ? '₹' : p.currency === 'USD' ? '$' : p.currency;
        const delta = p.price_delta !== null ? p.price_delta : null;
        const deltaColor = delta !== null ? (delta <= 0 ? 'var(--accent-400)' : 'var(--danger-400)') : 'var(--dark-500)';
        return `
            <tr style="border-bottom: 1px solid var(--border-subtle);">
                <td style="padding: 12px 8px; color: var(--dark-200); font-weight: 500; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.name}</td>
                <td style="padding: 12px 8px; text-align: right; color: var(--dark-200);">${p.current_price ? `${c}${p.current_price.toLocaleString('en-IN')}` : '-'}</td>
                <td style="padding: 12px 8px; text-align: right; color: var(--warning-400);">${c}${p.target_price.toLocaleString('en-IN')}</td>
                <td style="padding: 12px 8px; text-align: right; color: ${deltaColor}; font-weight: 600;">
                    ${delta !== null ? `${delta >= 0 ? '+' : ''}${c}${Math.abs(delta).toLocaleString('en-IN')}` : '-'}
                </td>
                <td style="padding: 12px 8px; text-align: right; color: var(--accent-400);">${p.lowest_price ? `${c}${p.lowest_price.toLocaleString('en-IN')}` : '-'}</td>
                <td style="padding: 12px 8px; text-align: right; color: var(--danger-400);">${p.highest_price ? `${c}${p.highest_price.toLocaleString('en-IN')}` : '-'}</td>
                <td style="padding: 12px 8px; text-align: center;"><span class="product-status ${p.status}" style="font-size: 11px;">${p.status}</span></td>
            </tr>
        `;
    }).join('');
}

// ═══ Recent Activity ═══

/**
 * Load recent price activity feed.
 */
async function loadRecentActivity() {
    try {
        const data = await api.getRecentActivity(15);
        const list = document.getElementById('activityList');

        if (!data.activity || data.activity.length === 0) {
            return; // Keep the default empty state
        }

        list.innerHTML = data.activity.map(item => {
            const isDown = item.price_change && item.price_change < 0;
            const isUp = item.price_change && item.price_change > 0;
            const iconClass = isDown ? 'down' : isUp ? 'up' : 'neutral';
            const icon = isDown ? '📉' : isUp ? '📈' : '➖';
            const changeClass = isDown ? 'positive' : isUp ? 'negative' : '';
            const currency = item.currency === 'INR' ? '₹' : '$';

            return `
                <div class="activity-item">
                    <div class="activity-icon ${iconClass}">${icon}</div>
                    <div class="activity-content">
                        <div class="activity-name">${item.product_name}</div>
                        <div class="activity-detail">
                            ${item.checked_at ? new Date(item.checked_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : ''}
                            · via ${item.source || 'auto'}
                        </div>
                    </div>
                    <div class="activity-price">
                        <div class="activity-price-value">${currency}${item.price.toLocaleString('en-IN')}</div>
                        ${item.price_change ? `
                            <div class="activity-price-change ${changeClass}">
                                ${item.price_change > 0 ? '+' : ''}${currency}${Math.abs(item.price_change).toLocaleString('en-IN')}
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Failed to load activity:', error);
    }
}

// ═══ Scheduler ═══

/**
 * Load scheduler status.
 */
async function loadSchedulerStatus() {
    try {
        const status = await api.getSchedulerStatus();
        
        // Scheduler view elements
        const statusEl = document.getElementById('schedulerStatus');
        if (statusEl) {
            statusEl.textContent = status.is_running ? 'Running' : 'Stopped';
            statusEl.className = `product-status ${status.is_running ? 'active' : 'error'}`;
        }

        const statusLabel = document.getElementById('schedulerStatusLabel');
        if (statusLabel) statusLabel.textContent = status.is_running ? 'Running' : 'Stopped';

        const intervalEl = document.getElementById('schedulerInterval');
        if (intervalEl) intervalEl.textContent = `${status.interval_hours}h`;

        const intervalDetail = document.getElementById('schedulerIntervalDetail');
        if (intervalDetail) intervalDetail.textContent = `Every ${status.interval_hours} hours`;

        const lastRunEl = document.getElementById('schedulerLastRun');
        if (lastRunEl) lastRunEl.textContent = status.last_run ? new Date(status.last_run).toLocaleString('en-IN') : 'Never';

        const checkedEl = document.getElementById('schedulerChecked');
        if (checkedEl) checkedEl.textContent = status.products_checked;

        const checkedDetailEl = document.getElementById('schedulerCheckedDetail');
        if (checkedDetailEl) checkedDetailEl.textContent = status.products_checked;

        const alertsSentEl = document.getElementById('schedulerAlertsSent');
        if (alertsSentEl) alertsSentEl.textContent = status.alerts_sent;

        const alertsSentDetailEl = document.getElementById('schedulerAlertsSentDetail');
        if (alertsSentDetailEl) alertsSentDetailEl.textContent = status.alerts_sent;

        // Dashboard mini-scheduler
        const dashBadge = document.getElementById('dashSchedulerBadge');
        if (dashBadge) {
            dashBadge.textContent = status.is_running ? 'Running' : 'Stopped';
            dashBadge.className = `product-status ${status.is_running ? 'active' : 'error'}`;
        }

        const dashChecked = document.getElementById('dashChecked');
        if (dashChecked) dashChecked.textContent = status.products_checked;
    } catch (error) {
        console.error('Failed to load scheduler status:', error);
    }
}

/**
 * Trigger a manual scan.
 */
async function triggerManualScan() {
    const btn = document.getElementById('triggerScanBtn');
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Scanning...';
    showToast('Manual scan triggered. This may take a while...', 'info');

    try {
        await api.request('/dashboard/scheduler/trigger', { method: 'POST' });
        showToast('Manual scan completed!', 'success');
        await Promise.all([loadProducts(), loadDashboardStats(), loadSchedulerStatus(), loadRecentActivity()]);
    } catch (error) {
        showToast(`Scan error: ${error.message}`, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '🔄 Run Manual Scan';
    }
}

// ═══ Settings ═══

/**
 * Load user settings into the form.
 */
async function loadSettingsData() {
    try {
        const user = await api.getProfile();
        document.getElementById('settingsUsername').value = user.username || '';
        document.getElementById('settingsFullName').value = user.full_name || '';
        document.getElementById('settingsAlertEmail').value = user.alert_email || '';
        
        const memberSince = document.getElementById('settingsMemberSince');
        if (memberSince && user.created_at) {
            memberSince.textContent = new Date(user.created_at).toLocaleDateString('en-IN', { dateStyle: 'long' });
        }
    } catch (error) {
        showToast('Failed to load settings', 'error');
    }
}

/**
 * Handle profile update form.
 */
async function handleUpdateProfile(event) {
    event.preventDefault();

    try {
        const data = {
            username: document.getElementById('settingsUsername').value.trim(),
            full_name: document.getElementById('settingsFullName').value.trim(),
            alert_email: document.getElementById('settingsAlertEmail').value.trim() || null,
        };

        const user = await api.updateProfile(data);
        localStorage.setItem('dt_user', JSON.stringify(user));
        
        document.getElementById('userName').textContent = user.username;
        document.getElementById('userAvatar').textContent = user.username.charAt(0).toUpperCase();
        
        showToast('Profile updated successfully', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

/**
 * Handle password change form.
 */
async function handleChangePassword(event) {
    event.preventDefault();

    try {
        await api.changePassword(
            document.getElementById('currentPassword').value,
            document.getElementById('newPassword').value
        );
        
        document.getElementById('passwordForm').reset();
        showToast('Password changed successfully', 'success');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// ═══ Export Functions ═══

/**
 * Export watchlist products as CSV.
 */
function exportWatchlistCSV() {
    if (currentProducts.length === 0) {
        showToast('No products to export', 'warning');
        return;
    }

    const headers = ['Name', 'Platform', 'Current Price', 'Target Price', 'Lowest Price', 'Highest Price', 'Status', 'Checks', 'Last Checked', 'URL'];
    const rows = currentProducts.map(p => [
        `"${p.name}"`,
        p.platform || 'other',
        p.current_price || '',
        p.target_price,
        p.lowest_price || '',
        p.highest_price || '',
        p.status,
        p.check_count,
        p.last_checked ? new Date(p.last_checked).toLocaleString() : '',
        `"${p.url}"`,
    ]);

    downloadCSV([headers, ...rows], 'delta_track_watchlist.csv');
    showToast('Watchlist exported as CSV', 'success');
}

/**
 * Export analytics price history as CSV.
 */
async function exportAnalyticsCSV() {
    const productId = document.getElementById('analyticsProductSelect').value;
    if (!productId) {
        showToast('Select a product first to export its history', 'warning');
        return;
    }

    try {
        const data = await api.getPriceHistory(productId, 1000);
        if (data.history.length === 0) {
            showToast('No price history to export', 'warning');
            return;
        }

        const headers = ['Date', 'Price', 'Previous Price', 'Change', 'Change %', 'Source'];
        const rows = data.history.map(h => [
            new Date(h.checked_at).toLocaleString(),
            h.price,
            h.previous_price || '',
            h.price_change || '',
            h.price_change_pct ? h.price_change_pct.toFixed(2) : '',
            h.source || '',
        ]);

        downloadCSV([headers, ...rows], `price_history_${data.product_name.replace(/\s+/g, '_')}.csv`);
        showToast('Price history exported as CSV', 'success');
    } catch (error) {
        showToast('Failed to export: ' + error.message, 'error');
    }
}

/**
 * Export all data (products + recent activity).
 */
function exportAllData() {
    exportWatchlistCSV();
}

/**
 * Download data as CSV file.
 */
function downloadCSV(rows, filename) {
    const csv = rows.map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}

// ═══ Logout ═══

function handleLogout() {
    showConfirm('Sign Out', 'Are you sure you want to sign out?', () => {
        api.clearAuth();
        window.location.href = 'index.html';
    });
}

// ═══ Modal Utilities ═══

function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
    document.body.style.overflow = '';
}

/**
 * Show a styled confirmation dialog.
 */
function showConfirm(title, message, onConfirm) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmAction').onclick = () => {
        closeModal('confirmModal');
        onConfirm();
    };
    openModal('confirmModal');
}

// Close modal on overlay click
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay') && e.target.classList.contains('active')) {
        e.target.classList.remove('active');
        document.body.style.overflow = '';
    }
});

// Close modal on Escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(modal => {
            modal.classList.remove('active');
        });
        document.body.style.overflow = '';
    }
});

// ═══ Toast Notifications ═══

/**
 * Show a toast notification.
 */
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️',
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${icons[type]}</span>
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
    `;

    container.appendChild(toast);

    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(40px)';
            setTimeout(() => toast.remove(), 300);
        }
    }, 5000);
}
