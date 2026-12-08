/* Student Affairs Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  const cache = { departments: [], students: [], courses: [], registrations: [], alumni: [] };

  const portal = HTIPortal.init({
    allowedRoles: ['student_affairs'],
    portalTitle: 'بوابة شؤون الطلبة',
    onReady: loadData
  });

  function deptOpts(sel) {
    return cache.departments.map((d) => `<option value="${d.Dept_ID}" ${String(d.Dept_ID) === String(sel) ? 'selected' : ''}>${HTI.escapeHtml(d.Dept_Name)}</option>`).join('');
  }

  async function loadData(ctx) {
    try {
      const [ovRes, deptsRes, studentsRes] = await Promise.all([
        HTI.fetchJSON('/api/portals/student-affairs/overview'),
        HTI.fetchJSON('/api/departments'),
        HTI.fetchJSON('/api/students')
      ]);

      cache.departments = deptsRes.data || [];
      cache.students = studentsRes.data || [];
      cache.courses = ovRes.data.courses || [];
      cache.registrations = ovRes.data.registrations || [];
      cache.alumni = ovRes.data.alumni || [];
      const sum = ovRes.data.summary || {};

      document.getElementById('sa-kpi-grid').innerHTML = [
        { label: 'الطلاب المسجلون', val: sum.students ?? 0, accent: false },
        { label: 'المقررات الدراسية', val: sum.courses ?? 0, accent: true },
        { label: 'التسجيلات بالمقررات', val: sum.registrations ?? 0, accent: false },
        { label: 'سجلات الخريجين', val: sum.alumni ?? 0, accent: true }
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

      // Students table
      const sBody = document.getElementById('sa-students-tbody');
      sBody.innerHTML = cache.students.length
        ? cache.students
            .map(
              (s) => `
              <tr>
                <td>${s.Student_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(s.Name)}</td>
                <td dir="ltr" class="text-end">${HTI.escapeHtml(s.Email)}</td>
                <td>${HTI.formatDate(s.Birth_Date)}</td>
                <td><span class="hti-badge-orange">${HTI.escapeHtml(s.Dept_Name)}</span></td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-st" data-id="${s.Student_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-st" data-id="${s.Student_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا يوجد طلاب مسجلون حالياً.</td></tr>';

      sBody.querySelectorAll('.btn-edit-st').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = cache.students.find((x) => String(x.Student_ID) === btn.dataset.id);
          if (!s) return;
          ctx.openModal(
            'تعديل بيانات الطالب',
            `
              <div class="mb-3"><label class="form-label fw-bold">اسم الطالب</label><input class="form-control" name="Name" required value="${HTI.escapeHtml(s.Name)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">البريد الإلكتروني</label><input type="email" dir="ltr" class="form-control" name="Email" required value="${HTI.escapeHtml(s.Email)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">تاريخ الميلاد</label><input type="date" class="form-control" name="Birth_Date" required value="${HTI.toInputDate(s.Birth_Date)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">القسم</label><select class="form-select" name="Dept_ID" required>${deptOpts(s.Dept_ID)}</select></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/students/${s.Student_ID}`, {
                method: 'PUT',
                body: JSON.stringify(Object.fromEntries(new FormData(form)))
              });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      sBody.querySelectorAll('.btn-del-st').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('هل تريد حذف هذا الطالب؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/students/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      // Courses table
      const cBody = document.getElementById('sa-courses-tbody');
      cBody.innerHTML = cache.courses.length
        ? cache.courses
            .map(
              (c) => `
              <tr>
                <td>${c.Course_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(c.Course_Name)}</td>
                <td>${c.Credit_Hours}</td>
                <td>المستوى ${c.Level}</td>
                <td><span class="hti-badge-green">${HTI.escapeHtml(c.Dept_Name)}</span></td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-crs" data-id="${c.Course_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-crs" data-id="${c.Course_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد مقررات دراسية مسجلة حالياً.</td></tr>';

      cBody.querySelectorAll('.btn-edit-crs').forEach((btn) => {
        btn.addEventListener('click', () => {
          const c = cache.courses.find((x) => String(x.Course_ID) === btn.dataset.id);
          if (!c) return;
          ctx.openModal(
            'تعديل المقرر الدراسي',
            `
              <div class="mb-3"><label class="form-label fw-bold">اسم المقرر</label><input class="form-control" name="Course_Name" required value="${HTI.escapeHtml(c.Course_Name)}"></div>
              <div class="row g-2 mb-3">
                <div class="col-6"><label class="form-label fw-bold">الساعات المعتمدة</label><input type="number" min="1" max="20" class="form-control" name="Credit_Hours" required value="${c.Credit_Hours}"></div>
                <div class="col-6"><label class="form-label fw-bold">المستوى</label><input type="number" min="1" max="10" class="form-control" name="Level" required value="${c.Level}"></div>
              </div>
              <div class="mb-3"><label class="form-label fw-bold">القسم</label><select class="form-select" name="Dept_ID" required>${deptOpts(c.Dept_ID)}</select></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/portals/student-affairs/courses/${c.Course_ID}`, {
                method: 'PUT',
                body: JSON.stringify(Object.fromEntries(new FormData(form)))
              });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      cBody.querySelectorAll('.btn-del-crs').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('هل تريد حذف هذا المقرر؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/student-affairs/courses/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      // Registrations table
      const rBody = document.getElementById('sa-regs-tbody');
      rBody.innerHTML = cache.registrations.length
        ? cache.registrations
            .map(
              (r) => `
              <tr>
                <td class="fw-bold">${HTI.escapeHtml(r.Student_Name)}</td>
                <td>${HTI.escapeHtml(r.Course_Name)}</td>
                <td><span class="hti-badge-green">${HTI.escapeHtml(r.Dept_Name)}</span></td>
                <td><button class="btn btn-sm btn-outline-danger btn-del-reg" data-st="${r.Student_ID}" data-cr="${r.Course_ID}"><i class="fa-solid fa-trash"></i></button></td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="4" class="text-center py-3 text-muted">لا توجد تسجيلات مقررات حالياً.</td></tr>';

      rBody.querySelectorAll('.btn-del-reg').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('إلغاء تسجيل الطالب في هذا المقرر؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/student-affairs/registrations/${btn.dataset.st}/${btn.dataset.cr}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      // Alumni table
      const alBody = document.getElementById('sa-alumni-tbody');
      alBody.innerHTML = cache.alumni.length
        ? cache.alumni
            .map(
              (a) => `
              <tr>
                <td>${a.Alumni_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(a.Graduate_Name)}</td>
                <td>${a.Graduation_Year}</td>
                <td>${HTI.escapeHtml(HTI.formatText(a.Current_Job))}</td>
                <td dir="ltr" class="text-end">${HTI.escapeHtml(a.Email)}</td>
                <td><button class="btn btn-sm btn-outline-danger btn-del-al" data-id="${a.Alumni_ID}"><i class="fa-solid fa-trash"></i></button></td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد سجلات خريجين حالياً.</td></tr>';

      alBody.querySelectorAll('.btn-del-al').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف سجل الخريج؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/student-affairs/alumni/${btn.dataset.id}`, { method: 'DELETE' });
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

  document.getElementById('btn-sa-add-student').addEventListener('click', () => {
    portal.openModal(
      'إضافة طالب جديد',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم الطالب</label><input class="form-control" name="Name" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">البريد الإلكتروني</label><input type="email" dir="ltr" class="form-control" name="Email" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ الميلاد</label><input type="date" class="form-control" name="Birth_Date" required></div>
        <div class="mb-3"><label class="form-label fw-bold">القسم العلمي</label><select class="form-select" name="Dept_ID" required>${deptOpts()}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/students', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-sa-add-course').addEventListener('click', () => {
    portal.openModal(
      'إضافة مقرر دراسي',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم المقرر</label><input class="form-control" name="Course_Name" required maxlength="150"></div>
        <div class="row g-2 mb-3">
          <div class="col-6"><label class="form-label fw-bold">الساعات المعتمدة</label><input type="number" min="1" max="20" class="form-control" name="Credit_Hours" required value="3"></div>
          <div class="col-6"><label class="form-label fw-bold">المستوى</label><input type="number" min="1" max="10" class="form-control" name="Level" required value="1"></div>
        </div>
        <div class="mb-3"><label class="form-label fw-bold">القسم العلمي</label><select class="form-select" name="Dept_ID" required>${deptOpts()}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/student-affairs/courses', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-sa-add-reg').addEventListener('click', () => {
    if (!cache.students.length || !cache.courses.length) {
      portal.showToast('يرجى إضافة طالب واحد ومقرر واحد على الأقل أولاً.', 'danger');
      return;
    }
    const sOpts = cache.students.map((s) => `<option value="${s.Student_ID}">${HTI.escapeHtml(s.Name)}</option>`).join('');
    const cOpts = cache.courses.map((c) => `<option value="${c.Course_ID}">${HTI.escapeHtml(c.Course_Name)}</option>`).join('');
    portal.openModal(
      'تسجيل مقرر لطالب',
      `
        <div class="mb-3"><label class="form-label fw-bold">الطالب</label><select class="form-select" name="Student_ID" required>${sOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">المقرر الدراسي</label><select class="form-select" name="Course_ID" required>${cOpts}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/student-affairs/registrations', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-sa-add-alumni').addEventListener('click', () => {
    if (!cache.students.length) {
      portal.showToast('يرجى تسجيل الطالب في جدول الطلاب أولاً.', 'danger');
      return;
    }
    const sOpts = cache.students.map((s) => `<option value="${s.Student_ID}">${HTI.escapeHtml(s.Name)}</option>`).join('');
    portal.openModal(
      'تسجيل خريج',
      `
        <div class="mb-3"><label class="form-label fw-bold">الطالب</label><select class="form-select" name="Student_ID" required>${sOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">اسم الخريج</label><input class="form-control" name="Graduate_Name" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">سنة التخرج</label><input type="number" min="1980" max="2100" class="form-control" name="Graduation_Year" required value="${new Date().getFullYear()}"></div>
        <div class="mb-3"><label class="form-label fw-bold">الوظيفة الحالية</label><input class="form-control" name="Current_Job" maxlength="150"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/student-affairs/alumni', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });
});
