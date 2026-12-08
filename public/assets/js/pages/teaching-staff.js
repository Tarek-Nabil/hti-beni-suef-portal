/* Teaching Staff Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('teaching-staff-grid');
  const deptSelect = document.getElementById('staff-dept-filter');
  const searchInput = document.getElementById('staff-search');
  const countBadge = document.getElementById('staff-count-badge');

  let allStaff = [];

  function renderStaff() {
    const q = searchInput.value.trim().toLowerCase();
    const deptId = deptSelect.value;

    const filtered = allStaff.filter((s) => {
      const matchDept = !deptId || String(s.Dept_ID) === deptId;
      const matchSearch =
        !q ||
        s.Name.toLowerCase().includes(q) ||
        s.Specialization.toLowerCase().includes(q) ||
        (s.Dept_Name || '').toLowerCase().includes(q);
      return matchDept && matchSearch;
    });

    countBadge.textContent = `${filtered.length} عضو`;

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="col-12">${HTI.emptyState('fa-user-tie', 'لا توجد نتائج مطابقة', 'جرّب تغيير معايير البحث أو القسم العلمي.')}</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map(
        (s) => `
        <div class="col-md-6 col-lg-4">
          <div class="hti-card hti-card-accent-top p-4">
            <div class="d-flex align-items-center gap-3 mb-3">
              <div class="hti-icon-box hti-icon-green"><i class="fa-solid fa-user-graduate"></i></div>
              <div>
                <h5 class="fw-bold mb-1">${HTI.escapeHtml(s.Name)}</h5>
                <span class="hti-badge-orange">${HTI.escapeHtml(s.Dept_Name)}</span>
              </div>
            </div>
            <div class="small text-muted mb-2 d-flex align-items-center gap-2">
              <i class="fa-solid fa-award text-success"></i>
              <span>التخصص: <strong class="text-dark">${HTI.escapeHtml(s.Specialization)}</strong></span>
            </div>
            <div class="small text-muted d-flex align-items-center gap-2">
              <i class="fa-regular fa-calendar"></i>
              <span>تاريخ التعيين: ${HTI.formatDate(s.Hire_Date)}</span>
            </div>
          </div>
        </div>
      `
      )
      .join('');
  }

  try {
    const [deptsRes, staffRes] = await Promise.all([
      HTI.fetchJSON('/api/departments'),
      HTI.fetchJSON('/api/teaching-staff')
    ]);

    const depts = deptsRes.data || [];
    depts.forEach((d) => {
      const opt = document.createElement('option');
      opt.value = String(d.Dept_ID);
      opt.textContent = d.Dept_Name;
      deptSelect.appendChild(opt);
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get('deptId')) {
      deptSelect.value = params.get('deptId');
    }

    allStaff = staffRes.data || [];
    renderStaff();

    searchInput.addEventListener('input', renderStaff);
    deptSelect.addEventListener('change', renderStaff);
  } catch (err) {
    grid.innerHTML = `<div class="col-12">${HTI.errorAlert(err.message)}</div>`;
  }
});
