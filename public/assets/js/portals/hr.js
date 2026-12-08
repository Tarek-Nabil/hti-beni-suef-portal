/* HR Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  const cache = { hrRecords: [], attendance: [], teachers: [], admins: [] };

  const portal = HTIPortal.init({
    allowedRoles: ['hr'],
    portalTitle: 'بوابة الموارد البشرية',
    onReady: loadData
  });

  async function loadData(ctx) {
    try {
      const [ovRes, teachersRes, adminsRes] = await Promise.all([
        HTI.fetchJSON('/api/portals/hr/overview'),
        HTI.fetchJSON('/api/teaching-staff'),
        HTI.fetchJSON('/api/admin-staff')
      ]);

      cache.hrRecords = ovRes.data.hrRecords || [];
      cache.attendance = ovRes.data.attendance || [];
      cache.teachers = teachersRes.data || [];
      cache.admins = adminsRes.data || [];
      const sum = ovRes.data.summary || {};

      document.getElementById('hr-kpi-grid').innerHTML = [
        { label: 'سجلات HR', val: sum.hrCount ?? 0, accent: false },
        { label: 'إجمالي الرواتب (ج.م)', val: Number(sum.totalSalaries || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }), accent: true },
        { label: 'سجلات الحضور', val: sum.attendanceCount ?? 0, accent: false },
        { label: 'هيئة التدريس والإداريون', val: (sum.teachersCount ?? 0) + (sum.adminsCount ?? 0), accent: true }
      ]
        .map(
          (k) => `
          <div class="col-6 col-md-3">
            <div class="admin-stat-card ${k.accent ? 'accent' : ''}">
              <div class="fs-3 fw-black" style="color: ${k.accent ? 'var(--hti-orange)' : 'var(--hti-green)'};">${k.val}</div>
              <div class="small fw-semibold text-muted">${k.label}</div>
            </div>
          </div>
        `
        )
        .join('');

      const hBody = document.getElementById('hr-records-tbody');
      hBody.innerHTML = cache.hrRecords.length
        ? cache.hrRecords
            .map(
              (h) => `
              <tr>
                <td>${h.HR_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(h.Employee_Name)}</td>
                <td>${HTI.escapeHtml(h.Position)}</td>
                <td><span class="hti-badge-green">${Number(h.Salary).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span></td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-hr" data-id="${h.HR_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-hr" data-id="${h.HR_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-3 text-muted">لا توجد سجلات موارد بشرية حالياً.</td></tr>';

      hBody.querySelectorAll('.btn-edit-hr').forEach((btn) => {
        btn.addEventListener('click', () => {
          const h = cache.hrRecords.find((x) => String(x.HR_ID) === btn.dataset.id);
          if (!h) return;
          ctx.openModal(
            'تعديل سجل موظف',
            `
              <div class="mb-3"><label class="form-label fw-bold">اسم الموظف</label><input class="form-control" name="Employee_Name" required maxlength="150" value="${HTI.escapeHtml(h.Employee_Name)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">الوظيفة</label><input class="form-control" name="Position" required maxlength="100" value="${HTI.escapeHtml(h.Position)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">الراتب (ج.م)</label><input type="number" step="0.01" min="0" class="form-control" name="Salary" required value="${h.Salary}"></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/portals/hr/records/${h.HR_ID}`, {
                method: 'PUT',
                body: JSON.stringify(Object.fromEntries(new FormData(form)))
              });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      hBody.querySelectorAll('.btn-del-hr').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('هل تريد حذف هذا السجل؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/hr/records/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const aBody = document.getElementById('hr-att-tbody');
      aBody.innerHTML = cache.attendance.length
        ? cache.attendance
            .map(
              (a) => `
              <tr>
                <td>${a.StaffAtt_ID}</td>
                <td>${HTI.formatDate(a.Date)}</td>
                <td class="fw-bold">${HTI.escapeHtml(a.Teacher_Name || a.Admin_Name || '-')}</td>
                <td><span class="hti-badge-orange">${a.Teacher_Name ? 'هيئة تدريس' : 'إداري'}</span></td>
                <td>${HTI.escapeHtml(a.Check_In)}</td>
                <td>${HTI.escapeHtml(a.Check_Out || '-')}</td>
                <td>${HTI.escapeHtml(a.HR_Name)}</td>
                <td><button class="btn btn-sm btn-outline-danger btn-del-att" data-id="${a.StaffAtt_ID}"><i class="fa-solid fa-trash"></i></button></td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="8" class="text-center py-3 text-muted">لا توجد سجلات حضور مسجلة حالياً.</td></tr>';

      aBody.querySelectorAll('.btn-del-att').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف سجل الحضور؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/hr/attendance/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });
    } catch (err) {
      ctx.showToast(err.message, 'danger');
    }
  }

  document.getElementById('btn-hr-add').addEventListener('click', () => {
    portal.openModal(
      'إضافة سجل موارد بشرية',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم الموظف</label><input class="form-control" name="Employee_Name" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">الوظيفة</label><input class="form-control" name="Position" required maxlength="100"></div>
        <div class="mb-3"><label class="form-label fw-bold">الراتب (ج.م)</label><input type="number" step="0.01" min="0" class="form-control" name="Salary" required></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/hr/records', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-att-add').addEventListener('click', () => {
    if (!cache.hrRecords.length) {
      portal.showToast('يرجى إضافة سجل واحد في الموارد البشرية (HR) أولاً لتسجيل الحضور.', 'danger');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const hrOpts = cache.hrRecords.map((h) => `<option value="${h.HR_ID}">${HTI.escapeHtml(h.Employee_Name)}</option>`).join('');
    const tOpts = cache.teachers.map((t) => `<option value="${t.Teacher_ID}">${HTI.escapeHtml(t.Name)}</option>`).join('');
    const aOpts = cache.admins.map((a) => `<option value="${a.Admin_ID}">${HTI.escapeHtml(a.Name)}</option>`).join('');

    portal.openModal(
      'تسجيل حضور عاملين',
      `
        <div class="mb-3"><label class="form-label fw-bold">الفئة</label>
          <select class="form-select" id="att-person-type" name="personType">
            <option value="teacher">عضو هيئة تدريس</option>
            <option value="admin">موظف إداري</option>
          </select>
        </div>
        <div class="mb-3"><label class="form-label fw-bold">الاسم</label>
          <select class="form-select" id="att-person-id" name="personId" required>${tOpts}</select>
        </div>
        <div class="mb-3"><label class="form-label fw-bold">مسؤول HR</label><select class="form-select" name="HR_ID" required>${hrOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${today}"></div>
        <div class="row g-2 mb-3">
          <div class="col-6"><label class="form-label fw-bold">الحضور</label><input type="time" class="form-control" name="Check_In" required value="09:00"></div>
          <div class="col-6"><label class="form-label fw-bold">الانصراف (اختياري)</label><input type="time" class="form-control" name="Check_Out"></div>
        </div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/hr/attendance', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );

    const typeSel = document.getElementById('att-person-type');
    const personSel = document.getElementById('att-person-id');
    typeSel.addEventListener('change', () => {
      personSel.innerHTML = typeSel.value === 'teacher' ? tOpts : aOpts;
    });
  });
});
