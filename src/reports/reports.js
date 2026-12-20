(function () {
  const PAGE = 'reports';
  let activeReportTab = 'inward-report';

  const TABS = [
    { id: 'inward-report',  label: '📥 Inward Report' },
    { id: 'outward-report', label: '📤 Outward Report' },
    { id: 'kanta-report',   label: '⚖️ Kanta Report' },
    { id: 'labour-report',  label: '👷 Labour Report' },
    { id: 'rent-report', label: 'Rent Report' },
    { id: 'trolley-report', label: '🚛 Trolley Report' },
    { id: 'stock-summary-report', label: '📊 Stock Summary Report' },
  ];

  function buildHTML() {
    return `
      <div class="page-header">
        <span class="page-icon">📑</span>
        <h2>Reports</h2>
      </div>

      <div class="tabs no-print" id="rp-tabs">
        ${TABS.map(t => `<button class="tab-btn" data-tab="${SafeHTML.text(t.id)}">${SafeHTML.text(t.label)}</button>`).join('')}
      </div>

      <div id="rp-tab-content"></div>
    `;
  }

  async function init() {
    SafeHTML.set(document.getElementById('page-' + PAGE), buildHTML());
    document.getElementById('rp-tabs').querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    await switchTab(activeReportTab);
  }

  async function show(selectedTab) {
    await switchTab(selectedTab || activeReportTab);
  }

  async function switchTab(tabId) {
    activeReportTab = tabId;
    document.getElementById('rp-tabs').querySelectorAll('.tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    const content = document.getElementById('rp-tab-content');
    if (tabId === 'inward-report')       await MovementReport.render(content, 'inward');
    else if (tabId === 'outward-report') await MovementReport.render(content, 'outward');
    else if (tabId === 'kanta-report')   await KantaReport.render(content);
    else if (tabId === 'labour-report')  await LabourReport.render(content);
    else if (tabId === 'rent-report') await RentReport.render(content);
    else if (tabId === 'trolley-report') await TrolleyReport.render(content);
    else if (tabId === 'stock-summary-report') await StockSummaryReport.render(content);
  }

  App.registerPage(PAGE, { init, show });
})();
