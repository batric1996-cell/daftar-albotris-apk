let dbReady = false;

function initApp() {
  openDB()
    .then(() => { dbReady = true; router(); })
    .catch((err) => { console.error('فشل فتح قاعدة البيانات', err); dbReady = false; router(); });
}

function parseHash(hash) {
  const cleaned = hash.replace(/^#/, '');
  const parts = cleaned.split('?');
  const path = parts[0] || '/';
  const query = {};
  if (parts[1]) {
    parts[1].split('&').forEach((pair) => {
      if (!pair) return;
      const kv = pair.split('=');
      const k = kv[0];
      const v = kv[1] || '';
      if (k) query[decodeURIComponent(k)] = decodeURIComponent(v);
    });
  }
  return { path: path, query: query };
}

function router() {
  const hash = location.hash || '#/';
  const app = document.getElementById('app');
  if (!app) return;
  const parsed = parseHash(hash);
  const path = parsed.path;
  const query = parsed.query;
  updateActiveNav(path);

  if (path === '/' || path === '') renderHome(app);
  else if (path === '/customers') renderCustomersScreen(app);
  else if (path === '/customer/new') renderCustomerForm(app, null);
  else if (/^\/customer\/\d+$/.test(path)) renderCustomerDetail(app, path.split('/')[2]);
  else if (/^\/customer\/\d+\/edit$/.test(path)) renderCustomerForm(app, path.split('/')[2]);
  else if (path === '/invoice/new') renderInvoiceForm(app, null, query.customer || null);
  else if (/^\/invoice\/\d+\/edit$/.test(path)) renderInvoiceForm(app, path.split('/')[2], null);
  else if (path === '/payment/new') renderPaymentForm(app, query.customer || null);
  else if (path === '/reports') renderReportsScreen(app);
  else if (path === '/reports/daily') {
    if (query.date) renderDailyReportWithDate(app, query.date);
    else renderDailyReportScreen(app);
  }
  else if (path === '/reports/monthly') renderMonthlyReportScreen(app, query.month || null);
  else if (path === '/reports/statement') renderCustomerStatementScreen(app, query);
  else if (path === '/settings') renderSettingsScreen(app);
  else if (path === '/products') renderProductsScreen(app);
  else renderHome(app);
}

function updateActiveNav(path) {
  document.querySelectorAll('.nav-item').forEach((el) => {
    const route = el.getAttribute('data-route');
    const cleanRoute = route ? route.replace(/^#/, '') : '';
    let active = (cleanRoute === path);
    if (cleanRoute === '/customers' && path.startsWith('/customer/')) active = true;
    if (cleanRoute === '/reports' && path.startsWith('/reports')) active = true;
    el.classList.toggle('active', active);
  });
}

function renderHome(app) {
  app.innerHTML = `
    <div class="page">
      <div class="dashboard-heading">
        <div>
          <span class="dashboard-kicker">نظرة اليوم</span>
          <h1>${formatDateDisplay(getTodayISO())}</h1>
        </div>
        <a href="#/customers" class="icon-link" aria-label="بحث الزبائن">⌕</a>
      </div>

      <div class="balance-hero">
        <div>
          <div class="balance-hero-label">إجمالي ديون الزبائن</div>
          <div class="balance-hero-value" id="home-total-balance">0</div>
          <div class="balance-hero-unit">ريال يمني</div>
        </div>
        <div class="balance-hero-ring" aria-hidden="true"><span id="home-customers-count">0</span><small>زبون</small></div>
      </div>

      <div class="home-metrics">
        <div class="metric-card"><span class="metric-icon invoice">▣</span><div><small>فواتير اليوم</small><strong id="home-today-invoices">0</strong></div></div>
        <div class="metric-card"><span class="metric-icon payment">✓</span><div><small>تسديدات اليوم</small><strong id="home-today-payments">0</strong></div></div>
        <div class="metric-card"><span class="metric-icon product">▤</span><div><small>الأصناف</small><strong id="home-products-count">0</strong></div></div>
      </div>

      <div class="section-heading">
        <h2>عمليات سريعة</h2>
        <span>الأكثر استخداماً</span>
      </div>
      <div class="quick-grid">
        <a href="#/invoice/new" class="quick-action quick-primary"><span class="quick-icon">＋</span><span><strong>فاتورة جديدة</strong><small>إضافة مشتريات</small></span></a>
        <a href="#/payment/new" class="quick-action"><span class="quick-icon">✓</span><span><strong>تسديد دفعة</strong><small>خفض رصيد زبون</small></span></a>
        <a href="#/products" class="quick-action"><span class="quick-icon">▤</span><span><strong>الأصناف</strong><small>الأسعار والباركود</small></span></a>
        <a href="#/reports" class="quick-action"><span class="quick-icon">▥</span><span><strong>التقارير</strong><small>يومي وشهري وكشف</small></span></a>
      </div>

      <div class="section-heading">
        <h2>أعلى الأرصدة</h2>
        <a href="#/customers">عرض الكل</a>
      </div>
      <div id="home-top-debtors" class="top-debtors"><div class="empty-state compact">جاري التحميل...</div></div>
    </div>`;
  if (dbReady) loadHomeStats();
}

function loadHomeStats() {
  Promise.all([dbGetAll('customers'), dbGetAll('invoices'), dbGetAll('invoice_items'), dbGetAll('payments'), dbGetAll('products')])
    .then(([customers, invoices, items, payments, products]) => {
      const stats = calcGlobalStats(customers, invoices, items, payments);
      const balEl = document.getElementById('home-total-balance');
      const custEl = document.getElementById('home-customers-count');
      const todayInvEl = document.getElementById('home-today-invoices');
      const todayPayEl = document.getElementById('home-today-payments');
      const productsEl = document.getElementById('home-products-count');
      if (balEl) balEl.textContent = formatNumber(stats.totalBalance);
      if (custEl) custEl.textContent = formatNumber(stats.customersCount);
      if (productsEl) productsEl.textContent = formatNumber(products.length);

      const today = getTodayISO();
      const todayInvoices = invoices.filter((inv) => inv.status !== 'voided' && inv.invoice_date === today);
      const todayInvoiceIds = new Set(todayInvoices.map((inv) => inv.id));
      const todayDebt = items.filter((it) => todayInvoiceIds.has(it.invoice_id) && !it.deleted)
        .reduce((sum, it) => sum + (Math.round(Number(it.price)) || 0), 0);
      const todayPaid = payments.filter((p) => p.payment_date === today)
        .reduce((sum, p) => sum + (Math.round(Number(p.amount)) || 0), 0);
      if (todayInvEl) todayInvEl.textContent = formatNumber(todayDebt);
      if (todayPayEl) todayPayEl.textContent = formatNumber(todayPaid);

      const enriched = customers.map((customer) => ({
        customer,
        balance: calcCustomerStats(customer.id, invoices, items, payments).balance
      })).filter((entry) => entry.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 5);

      const debtorsEl = document.getElementById('home-top-debtors');
      if (!debtorsEl) return;
      debtorsEl.innerHTML = enriched.length
        ? enriched.map((entry, index) => `
          <a href="#/customer/${entry.customer.id}" class="debtor-row">
            <span class="debtor-rank">${index + 1}</span>
            <span class="debtor-info"><strong>${escapeHtml(entry.customer.name)}</strong><small>${escapeHtml(entry.customer.phone || 'بدون رقم')}</small></span>
            <span class="debtor-balance"><strong>${formatNumber(entry.balance)}</strong><small>ريال</small></span>
          </a>`).join('')
        : '<div class="empty-state compact"><div class="empty-title">لا توجد ديون حالياً</div><div class="empty-desc">جميع الحسابات مسددة</div></div>';
    }).catch((err) => console.error('خطأ إحصائيات', err));
}

window.addEventListener('hashchange', router);
window.addEventListener('load', initApp);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' })
    .then((reg) => { reg.update(); })
    .catch(() => {});
}
