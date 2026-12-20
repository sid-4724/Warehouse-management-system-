const ReportTools = (function () {
  function godownLabel(g) {
    return g.chamber_no ? `${g.godown_name} – Ch.${g.chamber_no}` : g.godown_name;
  }
  function commodityLabel(c) {
    return c.variety ? `${c.commodity_name} / ${c.variety}` : c.commodity_name;
  }

  async function wireCompanyGodownCascade(companySelId, godownSelId) {
    const companySel = document.getElementById(companySelId);
    const godownSel = document.getElementById(godownSelId);
    await App.populateSelect(companySel, 'warehousing_companies', 'company_id', 'company_name');
    companySel.addEventListener('change', async function () {
      const companyId = parseInt(this.value) || null;
      if (!companyId) {
        SafeHTML.set(godownSel, '<option value="">All Godowns</option>');
        godownSel.disabled = true;
        return;
      }
      const godowns = await DB.getGodownsForCompany(companyId);
      SafeHTML.set(godownSel, '<option value="">All Godowns (this company)</option>');
      godowns.forEach(g => {
        const opt = document.createElement('option');
        opt.value = g.godown_id;
        opt.textContent = godownLabel(g);
        godownSel.appendChild(opt);
      });
      godownSel.disabled = godowns.length === 0;
    });
  }

  return { commodityLabel, godownLabel, wireCompanyGodownCascade };
})();
