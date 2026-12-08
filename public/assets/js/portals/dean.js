/* Dean Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  let deptChart = null;
  let cache = { teachers: [], students: [] };

  const portal = HTIPortal.init({
    allowedRoles: ['dean'],
    portalTitle: 'بوابة عميد المعهد',
    onReady: loadDeanData
  });

  async function loadDeanData(ctx) {
    try {
      const [ovRes, teachersRes, studentsRes] = await Promise.all([
        HTI.fetchJSON('/api/portals/dean/overview'),
        HTI.fetchJSON('/api/teaching-staff'),
        HTI.fetchJSON('/api/students')
      ]);

      cache.teachers = teachersRes.data || [];
      cache.students = studentsRes.data || [];

      const { summary, departments, evaluations, projects } = ovRes.data;
      const kpis = [
        { label: 'الأقسام العلمية', val: summary.departments ?? 0, accent: false },
        { label: 'أعضاء هيئة التدريس', val: summary.teachingStaff ?? 0, accent: true },
        { label: 'الطلاب المسجلون', val: summary.students ?? 0, accent: false },
        { label: 'المقررات', val: summary.courses ?? 0, accent: true },
        { label: 'تقييمات الأداء', val: summary.evaluations ?? 0, accent: false },
        { label: 'مشاريع الطلاب', val: summary.projects ?? 0, accent: true }
      ];

      document.getElementById('dean-kpi-grid').innerHTML = kpis
        .map(
          (k) => `
          <div class="col-6 col-md-4 col-lg-2">
            <div class="admin-stat-card ${k.accent ? 'accent' : ''}">
              <div class="fs-3 fw-black" style="color: ${k.accent ? 'var(--hti-orange)' : 'var(--hti-green)'};">${k.val}</div>
              <div class="small fw-semibold text-muted">${k.label}</div>
            </div>
          </div>
        `
        )
        .join('');

      document.getElementById('dean-depts-tbody').innerHTML = departments
        .map(
          (d) => `
          <tr>
            <td class="fw-bold">${HTI.escapeHtml(d.Dept_Name)}</td>
            <td>${HTI.escapeHtml(HTI.formatText(d.Head_Name))}</td>
            <td><span class="hti-badge-green">${d.Staff_Count}</span></td>
            <td><span class="hti-badge-orange">${d.Students_Count}</span></td>
            <td>${d.Courses_Count}</td>
          </tr>
        `
        )
        .join('');

      Chart.defaults.font.family = "'Cairo', 'Tajawal', sans-serif";
      if (deptChart) deptChart.destroy();
      deptChart = new Chart(document.getElementById('deanDeptChart'), {
        type: 'bar',
        data: {
          labels: departments.map((d) => d.Dept_Name),
          datasets: [
            { label: 'هيئة التدريس', data: departments.map((d) => d.Staff_Count), backgroundColor: '#15532D', borderRadius: 6 },
            { label: 'الطلاب', data: departments.map((d) => d.Students_Count), backgroundColor: '#CF5F05', borderRadius: 6 }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false, animation: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
      });

      const evalBody = document.getElementById('dean-evals-tbody');
      if (evaluations.length === 0) {
        evalBody.innerHTML = '<tr><td colspan="7" class="text-center py-3 text-muted">لا توجد تقييمات مسجلة حالياً.</td></tr>';
      } else {
        evalBody.innerHTML = evaluations
          .map(
            (e) => `
            <tr>
              <td>${e.Evaluation_ID}</td>
              <td class="fw-bold">${HTI.escapeHtml(e.Teacher_Name)}</td>
              <td>${HTI.escapeHtml(e.Student_Name)}</td>
              <td><span class="hti-badge-green">${e.Score}</span></td>
              <td>${HTI.formatDate(e.Eval_Date)}</td>
              <td class="small text-muted">${HTI.escapeHtml(HTI.formatText(e.Comments, '-'))}</td>
              <td><button class="btn btn-sm btn-outline-danger btn-del-eval" data-id="${e.Evaluation_ID}"><i class="fa-solid fa-trash"></i></button></td>
            </tr>
          `
          )
          .join('');
        evalBody.querySelectorAll('.btn-del-eval').forEach((b) => {
          b.addEventListener('click', async () => {
            if (!confirm('هل تريد حذف هذا التقييم؟')) return;
            try {
              const res = await HTI.fetchJSON(`/api/portals/dean/evaluations/${b.dataset.id}`, { method: 'DELETE' });
              ctx.showToast(res.message);
              await loadDeanData(ctx);
            } catch (err) {
              ctx.showToast(err.message, 'danger');
            }
          });
        });
      }

      const projBody = document.getElementById('dean-projects-tbody');
      if (projects.length === 0) {
        projBody.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد مشاريع مسجلة حالياً.</td></tr>';
      } else {
        projBody.innerHTML = projects
          .map(
            (p) => `
            <tr>
              <td>${p.Project_ID}</td>
              <td class="fw-bold">${HTI.escapeHtml(p.Title)}</td>
              <td>${HTI.escapeHtml(HTI.formatText(p.Supervisor_Name))}</td>
              <td>${HTI.formatDate(p.Submission_Date)}</td>
              <td class="small text-muted">${HTI.escapeHtml(HTI.formatText(p.Description, '-'))}</td>
              <td><button class="btn btn-sm btn-outline-danger btn-del-proj" data-id="${p.Project_ID}"><i class="fa-solid fa-trash"></i></button></td>
            </tr>
          `
          )
          .join('');
        projBody.querySelectorAll('.btn-del-proj').forEach((b) => {
          b.addEventListener('click', async () => {
            if (!confirm('هل تريد حذف هذا المشروع؟')) return;
            try {
              const res = await HTI.fetchJSON(`/api/portals/dean/projects/${b.dataset.id}`, { method: 'DELETE' });
              ctx.showToast(res.message);
              await loadDeanData(ctx);
            } catch (err) {
              ctx.showToast(err.message, 'danger');
            }
          });
        });
      }
    } catch (err) {
      ctx.showToast(err.message, 'danger');
    }
  }

  document.getElementById('btn-add-eval').addEventListener('click', () => {
    if (!cache.teachers.length || !cache.students.length) {
      portal.showToast('يتطلب تسجيل عضو هيئة تدريس واحد وطالب واحد على الأقل لإضافة تقييم.', 'danger');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const tOpts = cache.teachers.map((t) => `<option value="${t.Teacher_ID}">${HTI.escapeHtml(t.Name)}</option>`).join('');
    const sOpts = cache.students.map((s) => `<option value="${s.Student_ID}">${HTI.escapeHtml(s.Name)}</option>`).join('');
    portal.openModal(
      'تسجيل تقييم أداء',
      `
        <div class="mb-3"><label class="form-label fw-bold">عضو هيئة التدريس</label><select class="form-select" name="Teacher_ID" required>${tOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">الطالب</label><select class="form-select" name="Student_ID" required>${sOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">الدرجة (0 - 100)</label><input type="number" step="0.01" min="0" max="100" class="form-control" name="Score" required></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ التقييم</label><input type="date" class="form-control" name="Eval_Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">ملاحظات</label><textarea class="form-control" name="Comments" rows="2" maxlength="500"></textarea></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/dean/evaluations', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        portal.showToast(res.message);
        await loadDeanData(portal);
      }
    );
  });

  document.getElementById('btn-add-project').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    const tOpts = '<option value="">بدون مشرف محدد</option>' + cache.teachers.map((t) => `<option value="${t.Teacher_ID}">${HTI.escapeHtml(t.Name)}</option>`).join('');
    portal.openModal(
      'إضافة مشروع طلابي',
      `
        <div class="mb-3"><label class="form-label fw-bold">عنوان المشروع</label><input class="form-control" name="Title" required maxlength="200"></div>
        <div class="mb-3"><label class="form-label fw-bold">المشرف</label><select class="form-select" name="Teacher_ID">${tOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ التسليم</label><input type="date" class="form-control" name="Submission_Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">الوصف</label><textarea class="form-control" name="Description" rows="3"></textarea></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/dean/projects', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        portal.showToast(res.message);
        await loadDeanData(portal);
      }
    );
  });
});
