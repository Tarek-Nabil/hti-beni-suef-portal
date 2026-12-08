/* Competitions Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('competitions-grid');

  try {
    const res = await HTI.fetchJSON('/api/competitions');
    const competitions = res.data || [];

    if (competitions.length === 0) {
      grid.innerHTML = `<div class="col-12">${HTI.emptyState('fa-trophy', 'لا توجد مسابقات مسجلة حالياً', 'يمكن لإدارة المعهد إضافة المسابقات والفعاليات من لوحة التحكم.')}</div>`;
      return;
    }

    grid.innerHTML = competitions
      .map(
        (c) => `
        <div class="col-md-6 col-lg-4">
          <div class="hti-card hti-card-orange-top p-4 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <div class="hti-icon-box hti-icon-orange"><i class="fa-solid fa-trophy"></i></div>
              <span class="hti-badge-green">${HTI.formatDate(c.Date)}</span>
            </div>
            <h5 class="fw-bold mb-2">${HTI.escapeHtml(c.Name)}</h5>
            <p class="small text-muted mb-3 d-flex align-items-center gap-2">
              <i class="fa-solid fa-award text-warning"></i>
              <span>الجائزة: <strong class="text-dark">${HTI.escapeHtml(HTI.formatText(c.Prize, 'غير محددة'))}</strong></span>
            </p>
            <div class="mt-auto pt-3 border-top small text-muted d-flex align-items-center gap-2">
              <i class="fa-solid fa-users"></i><span>عدد المتسابقين المسجلين: <strong>${c.Participants_Count || 0}</strong></span>
            </div>
          </div>
        </div>
      `
      )
      .join('');
  } catch (err) {
    grid.innerHTML = `<div class="col-12">${HTI.errorAlert(err.message)}</div>`;
  }
});
