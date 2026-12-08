/* Departments Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('departments-grid');
  const modalEl = document.getElementById('deptDetailModal');
  const modal = new bootstrap.Modal(modalEl);

  async function openDeptModal(deptId) {
    document.getElementById('deptModalTitle').textContent = 'جاري التحميل...';
    document.getElementById('deptModalBody').innerHTML = '<div class="text-center py-4 text-muted">جاري تحميل بيانات القسم...</div>';
    modal.show();
    try {
      const res = await HTI.fetchJSON(`/api/departments/${deptId}`);
      const d = res.data;
      document.getElementById('deptModalTitle').textContent = d.Dept_Name;

      const staffHtml =
        d.staff && d.staff.length > 0
          ? `<div class="list-group list-group-flush border rounded-3">
              ${d.staff
                .map(
                  (s) => `
                <div class="list-group-item d-flex justify-content-between align-items-center">
                  <div>
                    <div class="fw-bold">${HTI.escapeHtml(s.Name)}</div>
                    <div class="small text-muted">${HTI.escapeHtml(s.Specialization)}</div>
                  </div>
                  <span class="hti-badge-green">${HTI.formatDate(s.Hire_Date)}</span>
                </div>
              `
                )
                .join('')}
            </div>`
          : '<p class="text-muted small mb-0">لا يوجد أعضاء هيئة تدريس مسجلون في هذا القسم حالياً.</p>';

      const coursesHtml =
        d.courses && d.courses.length > 0
          ? `<div class="table-responsive">
              <table class="table table-sm hti-table mb-0">
                <thead><tr><th>المقرر</th><th>الساعات المعتمدة</th><th>المستوى</th></tr></thead>
                <tbody>
                  ${d.courses
                    .map(
                      (c) => `<tr><td>${HTI.escapeHtml(c.Course_Name)}</td><td>${c.Credit_Hours}</td><td>المستوى ${c.Level}</td></tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : '<p class="text-muted small mb-0">لا توجد مقررات دراسية مسجلة لهذا القسم حالياً.</p>';

      document.getElementById('deptModalBody').innerHTML = `
        <div class="row g-3 mb-4">
          <div class="col-md-4"><div class="p-3 bg-light rounded-3 border"><div class="small text-muted">رئيس القسم</div><div class="fw-bold">${HTI.escapeHtml(HTI.formatText(d.Head_Name))}</div></div></div>
          <div class="col-md-4"><div class="p-3 bg-light rounded-3 border"><div class="small text-muted">المبنى</div><div class="fw-bold">${HTI.escapeHtml(HTI.formatText(d.Building))}</div></div></div>
          <div class="col-md-4"><div class="p-3 bg-light rounded-3 border"><div class="small text-muted">العميد المشرف</div><div class="fw-bold">${HTI.escapeHtml(HTI.formatText(d.Dean_Name))}</div></div></div>
        </div>
        <h6 class="fw-bold mb-2 d-flex align-items-center gap-2"><i class="fa-solid fa-chalkboard-user text-success"></i><span>أعضاء هيئة التدريس (${d.staff?.length || 0})</span></h6>
        <div class="mb-4">${staffHtml}</div>
        <h6 class="fw-bold mb-2 d-flex align-items-center gap-2"><i class="fa-solid fa-book-open text-warning"></i><span>المقررات الدراسية (${d.courses?.length || 0})</span></h6>
        <div>${coursesHtml}</div>
      `;
    } catch (err) {
      document.getElementById('deptModalBody').innerHTML = HTI.errorAlert(err.message);
    }
  }

  try {
    const res = await HTI.fetchJSON('/api/departments');
    const depts = res.data || [];
    if (depts.length === 0) {
      grid.innerHTML = `<div class="col-12">${HTI.emptyState('fa-sitemap', 'لا توجد أقسام علمية مسجلة', 'يمكن إضافة الأقسام من لوحة التحكم.')}</div>`;
      return;
    }

    grid.innerHTML = depts
      .map(
        (d, idx) => `
        <div class="col-md-6">
          <div class="hti-card ${idx % 2 === 0 ? 'hti-card-accent-top' : 'hti-card-orange-top'} p-4 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-start gap-3 mb-3">
              <div class="d-flex align-items-center gap-3">
                <div class="hti-icon-box ${idx % 2 === 0 ? 'hti-icon-green' : 'hti-icon-orange'}">
                  <i class="fa-solid fa-laptop-code"></i>
                </div>
                <div>
                  <h4 class="fw-bold mb-1">${HTI.escapeHtml(d.Dept_Name)}</h4>
                  <span class="small text-muted d-inline-flex align-items-center gap-1"><i class="fa-solid fa-building"></i><span>${HTI.escapeHtml(HTI.formatText(d.Building))}</span></span>
                </div>
              </div>
              <span class="hti-badge-charcoal">#${d.Dept_ID}</span>
            </div>

            <div class="row g-2 mb-3">
              <div class="col-12">
                <div class="p-2 px-3 rounded-3 bg-light border d-flex justify-content-between">
                  <span class="small text-muted">رئيس القسم</span>
                  <strong class="small">${HTI.escapeHtml(HTI.formatText(d.Head_Name))}</strong>
                </div>
              </div>
              <div class="col-4 text-center">
                <div class="p-2 rounded-3 bg-light border">
                  <div class="fw-black fs-5" style="color: var(--hti-green);">${d.Staff_Count}</div>
                  <div class="small text-muted">هيئة التدريس</div>
                </div>
              </div>
              <div class="col-4 text-center">
                <div class="p-2 rounded-3 bg-light border">
                  <div class="fw-black fs-5" style="color: var(--hti-orange);">${d.Courses_Count}</div>
                  <div class="small text-muted">المقررات</div>
                </div>
              </div>
              <div class="col-4 text-center">
                <div class="p-2 rounded-3 bg-light border">
                  <div class="fw-black fs-5 text-dark">${d.Students_Count}</div>
                  <div class="small text-muted">الطلاب</div>
                </div>
              </div>
            </div>

            <div class="mt-auto d-flex gap-2">
              <button type="button" class="btn btn-hti-primary flex-grow-1 btn-dept-details" data-dept-id="${d.Dept_ID}">
                <i class="fa-solid fa-eye ms-1"></i> عرض التفاصيل والأعضاء
              </button>
              <a href="teaching-staff.html?deptId=${d.Dept_ID}" class="btn btn-hti-outline">هيئة التدريس</a>
            </div>
          </div>
        </div>
      `
      )
      .join('');

    grid.querySelectorAll('.btn-dept-details').forEach((btn) => {
      btn.addEventListener('click', () => openDeptModal(btn.dataset.deptId));
    });

    const params = new URLSearchParams(window.location.search);
    const targetDeptId = params.get('deptId');
    if (targetDeptId) {
      openDeptModal(targetDeptId);
    }
  } catch (err) {
    grid.innerHTML = `<div class="col-12">${HTI.errorAlert(err.message)}</div>`;
  }
});
