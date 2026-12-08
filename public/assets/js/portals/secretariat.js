/* Secretariat Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  const cache = { offices: [], staff: [], rooms: [] };

  const portal = HTIPortal.init({
    allowedRoles: ['secretariat'],
    portalTitle: 'بوابة الأمانة العامة',
    onReady: loadData
  });

  function officeOpts(sel) {
    return (
      '<option value="">بدون مكتب محدد</option>' +
      cache.offices.map((o) => `<option value="${o.Office_ID}" ${String(o.Office_ID) === String(sel) ? 'selected' : ''}>${HTI.escapeHtml(o.Office_Name)}</option>`).join('')
    );
  }

  async function loadData(ctx) {
    try {
      const [offRes, stRes, rmRes] = await Promise.all([
        HTI.fetchJSON('/api/offices'),
        HTI.fetchJSON('/api/admin-staff'),
        HTI.fetchJSON('/api/classrooms')
      ]);

      cache.offices = offRes.data || [];
      cache.staff = stRes.data || [];
      cache.rooms = rmRes.data || [];

      document.getElementById('sec-kpi-grid').innerHTML = [
        { label: 'الإدارات والمكاتب', val: cache.offices.length, accent: false },
        { label: 'الموظفون الإداريون', val: cache.staff.length, accent: true },
        { label: 'القاعات والمعامل', val: cache.rooms.length, accent: false }
      ]
        .map(
          (k) => `
          <div class="col-md-4">
            <div class="admin-stat-card ${k.accent ? 'accent' : ''}">
              <div class="fs-3 fw-black" style="color: ${k.accent ? 'var(--hti-orange)' : 'var(--hti-green)'};">${k.val}</div>
              <div class="small fw-semibold text-muted">${k.label}</div>
            </div>
          </div>
        `
        )
        .join('');

      const sBody = document.getElementById('sec-staff-tbody');
      sBody.innerHTML = cache.staff.length
        ? cache.staff
            .map(
              (a) => `
              <tr>
                <td>${a.Admin_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(a.Name)}</td>
                <td><span class="hti-badge-green">${HTI.escapeHtml(a.Job_Title)}</span></td>
                <td>${HTI.escapeHtml(HTI.formatText(a.Office_Name))}</td>
                <td>${HTI.formatDate(a.Hire_Date)}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-st" data-id="${a.Admin_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-st" data-id="${a.Admin_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا يوجد موظفون.</td></tr>';

      sBody.querySelectorAll('.btn-edit-st').forEach((btn) => {
        btn.addEventListener('click', () => {
          const a = cache.staff.find((x) => String(x.Admin_ID) === btn.dataset.id);
          if (!a) return;
          ctx.openModal(
            'تعديل موظف إداري',
            `
              <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Name" required value="${HTI.escapeHtml(a.Name)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">المسمى الوظيفي</label><input class="form-control" name="Job_Title" required value="${HTI.escapeHtml(a.Job_Title)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">الإدارة</label><select class="form-select" name="Office_ID">${officeOpts(a.Office_ID)}</select></div>
              <div class="mb-3"><label class="form-label fw-bold">تاريخ التعيين</label><input type="date" class="form-control" name="Hire_Date" required value="${HTI.toInputDate(a.Hire_Date)}"></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/admin-staff/${a.Admin_ID}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      sBody.querySelectorAll('.btn-del-st').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف الموظف الإداري؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/admin-staff/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const oBody = document.getElementById('sec-offices-tbody');
      oBody.innerHTML = cache.offices.length
        ? cache.offices
            .map(
              (o) => `
              <tr>
                <td>${o.Office_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(o.Office_Name)}</td>
                <td>${o.Floor && Number(o.Floor) > 0 ? o.Floor : 'غير محدد'}</td>
                <td>${HTI.escapeHtml(HTI.formatText(o.Phone, 'غير مسجل'))}</td>
                <td><span class="hti-badge-orange">${o.Staff_Count}</span></td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-of" data-id="${o.Office_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-of" data-id="${o.Office_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد إدارات.</td></tr>';

      oBody.querySelectorAll('.btn-edit-of').forEach((btn) => {
        btn.addEventListener('click', () => {
          const o = cache.offices.find((x) => String(x.Office_ID) === btn.dataset.id);
          if (!o) return;
          ctx.openModal(
            'تعديل إدارة',
            `
              <div class="mb-3"><label class="form-label fw-bold">اسم الإدارة</label><input class="form-control" name="Office_Name" required value="${HTI.escapeHtml(o.Office_Name)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">الدور</label><input type="number" class="form-control" name="Floor" value="${o.Floor || 0}"></div>
              <div class="mb-3"><label class="form-label fw-bold">الهاتف</label><input class="form-control" name="Phone" value="${HTI.escapeHtml(o.Phone || '')}"></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/offices/${o.Office_ID}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      oBody.querySelectorAll('.btn-del-of').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف هذه الإدارة؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/offices/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const rBody = document.getElementById('sec-rooms-tbody');
      rBody.innerHTML = cache.rooms.length
        ? cache.rooms
            .map((r) => {
              const cat = HTI.classifyRoom(r.Room_Name);
              return `
                <tr>
                  <td>${r.Room_ID}</td>
                  <td class="fw-bold">${HTI.escapeHtml(r.Room_Name)}</td>
                  <td><span class="${cat.badge}">${cat.label}</span></td>
                  <td>${r.Capacity}</td>
                  <td>${HTI.escapeHtml(r.Building)}</td>
                  <td class="text-nowrap">
                    <button class="btn btn-sm btn-outline-success me-1 btn-edit-rm" data-id="${r.Room_ID}"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-sm btn-outline-danger btn-del-rm" data-id="${r.Room_ID}"><i class="fa-solid fa-trash"></i></button>
                  </td>
                </tr>
              `;
            })
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد قاعات.</td></tr>';

      rBody.querySelectorAll('.btn-edit-rm').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = cache.rooms.find((x) => String(x.Room_ID) === btn.dataset.id);
          if (!r) return;
          ctx.openModal(
            'تعديل قاعة',
            `
              <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Room_Name" required value="${HTI.escapeHtml(r.Room_Name)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">السعة</label><input type="number" min="1" class="form-control" name="Capacity" required value="${r.Capacity}"></div>
              <div class="mb-3"><label class="form-label fw-bold">المبنى</label><input class="form-control" name="Building" required value="${HTI.escapeHtml(r.Building)}"></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/classrooms/${r.Room_ID}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      rBody.querySelectorAll('.btn-del-rm').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف هذه القاعة؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/classrooms/${btn.dataset.id}`, { method: 'DELETE' });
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

  document.getElementById('btn-sec-add-staff').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    portal.openModal(
      'إضافة موظف إداري',
      `
        <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">المسمى الوظيفي</label><input class="form-control" name="Job_Title" required></div>
        <div class="mb-3"><label class="form-label fw-bold">الإدارة</label><select class="form-select" name="Office_ID">${officeOpts()}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ التعيين</label><input type="date" class="form-control" name="Hire_Date" required value="${today}"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/admin-staff', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-sec-add-office').addEventListener('click', () => {
    portal.openModal(
      'إضافة إدارة جديدة',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم الإدارة</label><input class="form-control" name="Office_Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">الدور</label><input type="number" class="form-control" name="Floor" value="0"></div>
        <div class="mb-3"><label class="form-label fw-bold">الهاتف</label><input class="form-control" name="Phone"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/offices', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-sec-add-room').addEventListener('click', () => {
    portal.openModal(
      'إضافة قاعة أو معمل',
      `
        <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Room_Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">السعة</label><input type="number" min="1" class="form-control" name="Capacity" required></div>
        <div class="mb-3"><label class="form-label fw-bold">المبنى</label><input class="form-control" name="Building" required></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/classrooms', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });
});
