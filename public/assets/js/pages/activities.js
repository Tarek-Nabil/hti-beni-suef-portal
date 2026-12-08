/* Student Activities Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('activities-grid');
  const affairsBanner = document.getElementById('student-affairs-banner');

  try {
    const [actRes, affairsRes] = await Promise.all([
      HTI.fetchJSON('/api/activities'),
      HTI.fetchJSON('/api/student-affairs')
    ]);

    const affairsList = affairsRes.data || [];
    if (affairsList.length > 0) {
      const sa = affairsList[0];
      affairsBanner.innerHTML = `
        <div class="hti-card hti-card-accent-top p-3 d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div class="d-flex align-items-center gap-3">
            <div class="hti-icon-box hti-icon-green"><i class="fa-solid fa-hands-helping"></i></div>
            <div>
              <div class="fw-bold">${HTI.escapeHtml(sa.Office_Name)}</div>
              <div class="small text-muted">المدير المسؤول: ${HTI.escapeHtml(sa.Manager)} ${sa.Phone ? `• هاتف: ${HTI.escapeHtml(sa.Phone)}` : ''}</div>
            </div>
          </div>
          <span class="hti-badge-orange">إدارة رعاية الطلاب</span>
        </div>
      `;
    }

    const activities = actRes.data || [];
    if (activities.length === 0) {
      grid.innerHTML = `<div class="col-12">${HTI.emptyState('fa-users', 'لا توجد أنشطة طلابية مسجلة حالياً', 'يمكن لإدارة المعهد إضافة الأنشطة الطلابية من لوحة التحكم لتظهر هنا مباشرة.')}</div>`;
      return;
    }

    grid.innerHTML = activities
      .map(
        (a) => `
        <div class="col-md-6 col-lg-4">
          <div class="hti-card hti-card-accent-top p-4 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <div class="hti-icon-box hti-icon-green"><i class="fa-solid fa-calendar-check"></i></div>
              <span class="hti-badge-orange">${HTI.formatDate(a.Date)}</span>
            </div>
            <h5 class="fw-bold mb-2">${HTI.escapeHtml(a.Activity_Name)}</h5>
            <p class="small text-muted mb-2 d-flex align-items-center gap-2">
              <i class="fa-solid fa-location-dot text-success"></i>
              <span>المكان: <strong class="text-dark">${HTI.escapeHtml(a.Location)}</strong></span>
            </p>
            ${a.Affairs_Office ? `<p class="small text-muted mb-2 d-flex align-items-center gap-2"><i class="fa-solid fa-building-user"></i><span>الجهة المنظمة: ${HTI.escapeHtml(a.Affairs_Office)}</span></p>` : ''}
            <div class="mt-auto pt-3 border-top small text-muted d-flex align-items-center gap-2">
              <i class="fa-solid fa-user-check"></i><span>المشاركون المسجلون: <strong>${a.Participants_Count || 0}</strong></span>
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
