/* Youth Care Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  const cache = { activities: [], competitions: [], affairs: [] };

  const portal = HTIPortal.init({
    allowedRoles: ['youth_care'],
    portalTitle: 'بوابة رعاية الشباب',
    onReady: loadData
  });

  function affairsOpts(sel) {
    return (
      '<option value="">بدون تحديد مكتب</option>' +
      cache.affairs.map((a) => `<option value="${a.Affairs_ID}" ${String(a.Affairs_ID) === String(sel) ? 'selected' : ''}>${HTI.escapeHtml(a.Office_Name)}</option>`).join('')
    );
  }

  async function loadData(ctx) {
    try {
      const [actRes, compRes, affRes] = await Promise.all([
        HTI.fetchJSON('/api/activities'),
        HTI.fetchJSON('/api/competitions'),
        HTI.fetchJSON('/api/student-affairs')
      ]);
      cache.activities = actRes.data || [];
      cache.competitions = compRes.data || [];
      cache.affairs = affRes.data || [];

      document.getElementById('yc-kpi-grid').innerHTML = [
        { label: 'الأنشطة الطلابية', val: cache.activities.length, accent: false },
        { label: 'المسابقات والفعاليات', val: cache.competitions.length, accent: true },
        { label: 'مكاتب رعاية الطلاب', val: cache.affairs.length, accent: false }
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

      const aBody = document.getElementById('yc-act-tbody');
      aBody.innerHTML = cache.activities.length
        ? cache.activities
            .map(
              (a) => `
              <tr>
                <td>${a.Activity_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(a.Activity_Name)}</td>
                <td>${HTI.formatDate(a.Date)}</td>
                <td>${HTI.escapeHtml(a.Location)}</td>
                <td>${HTI.escapeHtml(HTI.formatText(a.Affairs_Office))}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-act" data-id="${a.Activity_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-act" data-id="${a.Activity_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد أنشطة طلابية مسجلة حالياً.</td></tr>';

      aBody.querySelectorAll('.btn-edit-act').forEach((btn) => {
        btn.addEventListener('click', () => {
          const a = cache.activities.find((x) => String(x.Activity_ID) === btn.dataset.id);
          if (!a) return;
          ctx.openModal(
            'تعديل النشاط',
            `
              <div class="mb-3"><label class="form-label fw-bold">اسم النشاط</label><input class="form-control" name="Activity_Name" required value="${HTI.escapeHtml(a.Activity_Name)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${HTI.toInputDate(a.Date)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">المكان</label><input class="form-control" name="Location" required value="${HTI.escapeHtml(a.Location)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">المكتب المشرف</label><select class="form-select" name="Affairs_ID">${affairsOpts(a.Affairs_ID)}</select></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/activities/${a.Activity_ID}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      aBody.querySelectorAll('.btn-del-act').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف هذا النشاط؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/activities/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const cBody = document.getElementById('yc-comp-tbody');
      cBody.innerHTML = cache.competitions.length
        ? cache.competitions
            .map(
              (c) => `
              <tr>
                <td>${c.Competition_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(c.Name)}</td>
                <td>${HTI.formatDate(c.Date)}</td>
                <td>${HTI.escapeHtml(HTI.formatText(c.Prize))}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-cmp" data-id="${c.Competition_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-cmp" data-id="${c.Competition_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-3 text-muted">لا توجد مسابقات مسجلة حالياً.</td></tr>';

      cBody.querySelectorAll('.btn-edit-cmp').forEach((btn) => {
        btn.addEventListener('click', () => {
          const c = cache.competitions.find((x) => String(x.Competition_ID) === btn.dataset.id);
          if (!c) return;
          ctx.openModal(
            'تعديل المسابقة',
            `
              <div class="mb-3"><label class="form-label fw-bold">اسم المسابقة</label><input class="form-control" name="Name" required value="${HTI.escapeHtml(c.Name)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${HTI.toInputDate(c.Date)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">الجائزة</label><input class="form-control" name="Prize" value="${HTI.escapeHtml(c.Prize || '')}"></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/competitions/${c.Competition_ID}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      cBody.querySelectorAll('.btn-del-cmp').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف هذه المسابقة؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/competitions/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const fBody = document.getElementById('yc-aff-tbody');
      fBody.innerHTML = cache.affairs.length
        ? cache.affairs
            .map(
              (f) => `
              <tr>
                <td>${f.Affairs_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(f.Office_Name)}</td>
                <td>${HTI.escapeHtml(f.Manager)}</td>
                <td>${HTI.escapeHtml(HTI.formatText(f.Phone, 'غير مسجل'))}</td>
                <td><button class="btn btn-sm btn-outline-danger btn-del-aff" data-id="${f.Affairs_ID}"><i class="fa-solid fa-trash"></i></button></td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-3 text-muted">لا توجد مكاتب مسجلة حالياً.</td></tr>';

      fBody.querySelectorAll('.btn-del-aff').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف هذا المكتب؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/student-affairs/${btn.dataset.id}`, { method: 'DELETE' });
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

  document.getElementById('btn-yc-add-act').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    portal.openModal(
      'إضافة نشاط طلابي',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم النشاط</label><input class="form-control" name="Activity_Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">المكان</label><input class="form-control" name="Location" required></div>
        <div class="mb-3"><label class="form-label fw-bold">المكتب المشرف</label><select class="form-select" name="Affairs_ID">${affairsOpts()}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/activities', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-yc-add-comp').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    portal.openModal(
      'إضافة مسابقة',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم المسابقة</label><input class="form-control" name="Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">الجائزة</label><input class="form-control" name="Prize"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/competitions', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-yc-add-aff').addEventListener('click', () => {
    portal.openModal(
      'إضافة مكتب رعاية طلاب',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم المكتب</label><input class="form-control" name="Office_Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">المدير</label><input class="form-control" name="Manager" required></div>
        <div class="mb-3"><label class="form-label fw-bold">الهاتف</label><input class="form-control" name="Phone"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/student-affairs', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });
});
