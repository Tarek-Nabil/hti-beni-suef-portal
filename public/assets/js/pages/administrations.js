/* Administrations Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  const officesGrid = document.getElementById('offices-grid');
  const tbody = document.getElementById('admin-staff-tbody');
  const officeFilter = document.getElementById('office-filter');

  let allStaff = [];

  function renderStaffTable() {
    const selectedOffice = officeFilter.value;
    const filtered = allStaff.filter((s) => !selectedOffice || String(s.Office_ID) === selectedOffice);

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">لا يوجد موظفون إداريون مطابقون للتصفية الحالية.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (s) => `
        <tr>
          <td class="fw-bold">${HTI.escapeHtml(s.Name)}</td>
          <td><span class="hti-badge-green">${HTI.escapeHtml(s.Job_Title)}</span></td>
          <td>${HTI.escapeHtml(HTI.formatText(s.Office_Name))}</td>
          <td>${s.Office_Floor && Number(s.Office_Floor) > 0 ? `الدور ${s.Office_Floor}` : 'غير محدد'}</td>
          <td>${HTI.escapeHtml(HTI.formatText(s.Office_Phone, 'غير مسجل'))}</td>
        </tr>
      `
      )
      .join('');
  }

  try {
    const [officesRes, staffRes] = await Promise.all([
      HTI.fetchJSON('/api/offices'),
      HTI.fetchJSON('/api/admin-staff')
    ]);

    const offices = officesRes.data || [];
    allStaff = staffRes.data || [];

    if (offices.length === 0) {
      officesGrid.innerHTML = `<div class="col-12">${HTI.emptyState('fa-building-user', 'لا توجد إدارات مسجلة', 'يمكن إضافة الإدارات من لوحة التحكم.')}</div>`;
    } else {
      officesGrid.innerHTML = offices
        .map(
          (o) => `
          <div class="col-sm-6 col-lg-4">
            <div class="hti-card p-3 d-flex align-items-center gap-3">
              <div class="hti-icon-box hti-icon-orange"><i class="fa-solid fa-briefcase"></i></div>
              <div class="flex-grow-1">
                <h6 class="fw-bold mb-1">${HTI.escapeHtml(o.Office_Name)}</h6>
                <div class="small text-muted">
                  الدور: ${o.Floor && Number(o.Floor) > 0 ? o.Floor : 'غير محدد'}
                  • الموظفون: <strong>${o.Staff_Count}</strong>
                </div>
              </div>
            </div>
          </div>
        `
        )
        .join('');

      offices.forEach((o) => {
        const opt = document.createElement('option');
        opt.value = String(o.Office_ID);
        opt.textContent = o.Office_Name;
        officeFilter.appendChild(opt);
      });
    }

    renderStaffTable();
    officeFilter.addEventListener('change', renderStaffTable);
  } catch (err) {
    officesGrid.innerHTML = `<div class="col-12">${HTI.errorAlert(err.message)}</div>`;
  }
});
