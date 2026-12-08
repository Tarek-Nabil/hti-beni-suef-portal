/* Control Office Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  const cache = { students: [], courses: [], offices: [], results: [], appeals: [] };

  const portal = HTIPortal.init({
    allowedRoles: ['control'],
    portalTitle: 'بوابة الكنترول',
    onReady: loadData
  });

  function studentOpts(sel) {
    return cache.students.map((s) => `<option value="${s.Student_ID}" ${String(s.Student_ID) === String(sel) ? 'selected' : ''}>${HTI.escapeHtml(s.Name)}</option>`).join('');
  }
  function courseOpts(sel) {
    return cache.courses.map((c) => `<option value="${c.Course_ID}" ${String(c.Course_ID) === String(sel) ? 'selected' : ''}>${HTI.escapeHtml(c.Course_Name)}</option>`).join('');
  }
  function officeOpts(sel) {
    return (
      '<option value="">بدون مكتب محدد</option>' +
      cache.offices.map((o) => `<option value="${o.Control_ID}" ${String(o.Control_ID) === String(sel) ? 'selected' : ''}>${HTI.escapeHtml(o.Office_Name)}</option>`).join('')
    );
  }

  async function loadData(ctx) {
    try {
      const [ovRes, studentsRes] = await Promise.all([
        HTI.fetchJSON('/api/portals/control/overview'),
        HTI.fetchJSON('/api/students')
      ]);

      cache.students = studentsRes.data || [];
      cache.courses = ovRes.data.courses || [];
      cache.offices = ovRes.data.offices || [];
      cache.results = ovRes.data.results || [];
      cache.appeals = ovRes.data.appeals || [];
      const sum = ovRes.data.summary || {};

      document.getElementById('ctrl-kpi-grid').innerHTML = [
        { label: 'مكاتب الكنترول', val: sum.officesCount ?? 0, accent: false },
        { label: 'النتائج المرصودة', val: sum.resultsCount ?? 0, accent: true },
        { label: 'متوسط الدرجات', val: Number(sum.avgGrade || 0).toFixed(1), accent: false },
        { label: 'تظلمات قيد المراجعة', val: sum.pendingAppeals ?? 0, accent: true }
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

      const rBody = document.getElementById('ctrl-results-tbody');
      rBody.innerHTML = cache.results.length
        ? cache.results
            .map(
              (r) => `
              <tr>
                <td>${r.Result_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(r.Student_Name)}</td>
                <td>${HTI.escapeHtml(r.Course_Name)}</td>
                <td><span class="hti-badge-green">${r.Grade}</span></td>
                <td><span class="hti-badge-orange">${HTI.escapeHtml(r.Status)}</span></td>
                <td>${HTI.formatDate(r.Exam_Date)}</td>
                <td>${HTI.escapeHtml(HTI.formatText(r.Control_Office_Name))}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-res" data-id="${r.Result_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-res" data-id="${r.Result_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="8" class="text-center py-3 text-muted">لا توجد نتائج امتحانات مسجلة حالياً.</td></tr>';

      rBody.querySelectorAll('.btn-edit-res').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = cache.results.find((x) => String(x.Result_ID) === btn.dataset.id);
          if (!r) return;
          ctx.openModal(
            'تعديل نتيجة امتحان',
            `
              <div class="mb-3"><label class="form-label fw-bold">الدرجة (0 - 100)</label><input type="number" step="0.01" min="0" max="100" class="form-control" name="Grade" required value="${r.Grade}"></div>
              <div class="mb-3"><label class="form-label fw-bold">الحالة</label><input class="form-control" name="Status" required maxlength="30" value="${HTI.escapeHtml(r.Status)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">تاريخ الامتحان</label><input type="date" class="form-control" name="Exam_Date" required value="${HTI.toInputDate(r.Exam_Date)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">مكتب الكنترول</label><select class="form-select" name="Control_ID">${officeOpts(r.Control_ID)}</select></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/portals/control/results/${r.Result_ID}`, {
                method: 'PUT',
                body: JSON.stringify(Object.fromEntries(new FormData(form)))
              });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      rBody.querySelectorAll('.btn-del-res').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('هل تريد حذف هذه النتيجة؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/control/results/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const aBody = document.getElementById('ctrl-appeals-tbody');
      aBody.innerHTML = cache.appeals.length
        ? cache.appeals
            .map(
              (a) => `
              <tr>
                <td>${a.Appeal_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(a.Student_Name)}</td>
                <td>${HTI.escapeHtml(a.Course_Name)} (${a.Grade})</td>
                <td class="small">${HTI.escapeHtml(a.Reason)}</td>
                <td>${HTI.formatDate(a.Submit_Date)}</td>
                <td><span class="hti-badge-orange">${HTI.escapeHtml(a.Status)}</span></td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-app" data-id="${a.Appeal_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-app" data-id="${a.Appeal_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="7" class="text-center py-3 text-muted">لا توجد تظلمات مسجلة حالياً.</td></tr>';

      aBody.querySelectorAll('.btn-edit-app').forEach((btn) => {
        btn.addEventListener('click', () => {
          const a = cache.appeals.find((x) => String(x.Appeal_ID) === btn.dataset.id);
          if (!a) return;
          ctx.openModal(
            'تحديث حالة التظلم',
            `
              <div class="mb-3">
                <label class="form-label fw-bold">حالة التظلم</label>
                <select class="form-select" name="Status" required>
                  <option value="Pending" ${a.Status === 'Pending' ? 'selected' : ''}>Pending (قيد المراجعة)</option>
                  <option value="Approved" ${a.Status === 'Approved' ? 'selected' : ''}>Approved (مقبول)</option>
                  <option value="Rejected" ${a.Status === 'Rejected' ? 'selected' : ''}>Rejected (مرفوض)</option>
                </select>
              </div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/portals/control/appeals/${a.Appeal_ID}`, {
                method: 'PUT',
                body: JSON.stringify(Object.fromEntries(new FormData(form)))
              });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      aBody.querySelectorAll('.btn-del-app').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف هذا التظلم؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/control/appeals/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const oBody = document.getElementById('ctrl-offices-tbody');
      oBody.innerHTML = cache.offices.length
        ? cache.offices
            .map(
              (o) => `
              <tr>
                <td>${o.Control_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(o.Office_Name)}</td>
                <td>${HTI.escapeHtml(o.Manager)}</td>
                <td>${HTI.escapeHtml(o.Location)}</td>
                <td><button class="btn btn-sm btn-outline-danger btn-del-co" data-id="${o.Control_ID}"><i class="fa-solid fa-trash"></i></button></td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-3 text-muted">لا توجد مكاتب كنترول مسجلة حالياً.</td></tr>';

      oBody.querySelectorAll('.btn-del-co').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف مكتب الكنترول؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/control/offices/${btn.dataset.id}`, { method: 'DELETE' });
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

  document.getElementById('btn-ctrl-add-result').addEventListener('click', () => {
    if (!cache.students.length || !cache.courses.length) {
      portal.showToast('يرجى تسجيل طالب واحد ومقرر واحد على الأقل قبل رصد النتائج.', 'danger');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    portal.openModal(
      'رصد نتيجة امتحان',
      `
        <div class="mb-3"><label class="form-label fw-bold">الطالب</label><select class="form-select" name="Student_ID" required>${studentOpts()}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">المقرر</label><select class="form-select" name="Course_ID" required>${courseOpts()}</select></div>
        <div class="row g-2 mb-3">
          <div class="col-6"><label class="form-label fw-bold">الدرجة (0 - 100)</label><input type="number" step="0.01" min="0" max="100" class="form-control" name="Grade" required></div>
          <div class="col-6"><label class="form-label fw-bold">الحالة</label><input class="form-control" name="Status" required maxlength="30" placeholder="ناجح / راسب"></div>
        </div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ الامتحان</label><input type="date" class="form-control" name="Exam_Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">مكتب الكنترول</label><select class="form-select" name="Control_ID">${officeOpts()}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/control/results', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-ctrl-add-appeal').addEventListener('click', () => {
    if (!cache.results.length) {
      portal.showToast('يرجى رصد نتيجة امتحان أولاً لتسجيل تظلم عليها.', 'danger');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const resOpts = cache.results.map((r) => `<option value="${r.Result_ID}">${HTI.escapeHtml(r.Student_Name)} - ${HTI.escapeHtml(r.Course_Name)} (${r.Grade})</option>`).join('');
    portal.openModal(
      'تسجيل تظلم درجة',
      `
        <div class="mb-3"><label class="form-label fw-bold">الطالب</label><select class="form-select" name="Student_ID" required>${studentOpts()}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">النتيجة</label><select class="form-select" name="Result_ID" required>${resOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ التقديم</label><input type="date" class="form-control" name="Submit_Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">سبب التظلم</label><textarea class="form-control" name="Reason" rows="3" required maxlength="500"></textarea></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/control/appeals', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-ctrl-add-office').addEventListener('click', () => {
    portal.openModal(
      'إضافة مكتب كنترول',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم المكتب</label><input class="form-control" name="Office_Name" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">رئيس الكنترول</label><input class="form-control" name="Manager" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">المقر</label><input class="form-control" name="Location" required maxlength="150"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/control/offices', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });
});
