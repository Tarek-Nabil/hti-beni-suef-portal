/* Admin Dashboard Controller (HTI Beni Suef) */

document.addEventListener('DOMContentLoaded', () => {
  const state = {
    stats: null,
    instituteData: null,
    departments: [],
    teachingStaff: [],
    students: [],
    offices: [],
    adminStaff: [],
    classrooms: [],
    news: [],
    activities: [],
    competitions: [],
    studentAffairs: []
  };

  const charts = {
    staffDept: null,
    roomsCap: null,
    adminOffice: null
  };

  const crudModalEl = document.getElementById('adminCrudModal');
  const crudModal = new bootstrap.Modal(crudModalEl);
  const crudForm = document.getElementById('crudModalForm');
  let activeSubmitHandler = null;

  const loginScreen = document.getElementById('admin-login-screen');
  const appShell = document.getElementById('admin-app-shell');
  const loginForm = document.getElementById('admin-login-form');
  const loginError = document.getElementById('admin-login-error');
  const userBadge = document.getElementById('admin-user-badge');

  function showLoginScreen(message) {
    appShell.classList.add('d-none');
    loginScreen.classList.remove('d-none');
    loginScreen.classList.add('d-flex');
    loginError.innerHTML = message ? HTI.errorAlert(message) : '';
  }

  const PORTAL_ROUTES = {
    dean: '/portals/dean.html',
    student_affairs: '/portals/student-affairs.html',
    finance: '/portals/finance.html',
    control: '/portals/control.html',
    hr: '/portals/hr.html',
    youth_care: '/portals/youth-care.html',
    pr_media: '/portals/pr-media.html',
    secretariat: '/portals/secretariat.html',
    operations: '/portals/operations.html'
  };

  function showDashboard(user) {
    if (user?.role && user.role !== 'admin' && PORTAL_ROUTES[user.role]) {
      window.location.replace(PORTAL_ROUTES[user.role]);
      return;
    }
    loginScreen.classList.remove('d-flex');
    loginScreen.classList.add('d-none');
    appShell.classList.remove('d-none');
    if (userBadge && user?.username) {
      userBadge.textContent = `المسؤول: ${user.username}`;
    }
    requestAnimationFrame(() => {
      Object.values(charts).forEach((ch) => ch && ch.resize());
    });
  }

  function showToast(message, type = 'success') {
    if (type === 'danger' && message && message.includes('غير مصرح')) {
      showLoginScreen(message);
      return;
    }
    const host = document.getElementById('admin-toast-area');
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
    const cls = type === 'success' ? 'alert-success' : 'alert-danger';
    host.innerHTML = `
      <div class="alert ${cls} alert-dismissible fade show d-flex align-items-center gap-2 rounded-3 shadow-sm" role="alert">
        <i class="fa-solid ${icon}"></i>
        <span>${HTI.escapeHtml(message)}</span>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="إغلاق"></button>
      </div>
    `;
  }

  function openModal(title, bodyHtml, onSubmit) {
    document.getElementById('crudModalTitle').textContent = title;
    document.getElementById('crudModalBody').innerHTML = bodyHtml;
    activeSubmitHandler = onSubmit;
    crudModal.show();
  }

  crudForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeSubmitHandler) return;
    try {
      await activeSubmitHandler(crudForm);
      crudModal.hide();
      await loadAllData();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });

  // Sidebar navigation
  const sidebar = document.getElementById('admin-sidebar');
  const backdrop = document.getElementById('admin-backdrop');
  const toggleBtn = document.getElementById('sidebar-toggle');

  function closeSidebar() {
    sidebar.classList.remove('open');
    backdrop.classList.remove('show');
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('show');
    });
  }
  backdrop.addEventListener('click', closeSidebar);

  document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-nav-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.admin-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      const panel = document.getElementById(btn.dataset.panel);
      if (panel) panel.classList.add('active');
      document.getElementById('admin-page-title').textContent = btn.textContent.trim();
      if (btn.dataset.panel === 'panel-stats') {
        requestAnimationFrame(() => Object.values(charts).forEach((ch) => ch && ch.resize()));
      }
      closeSidebar();
    });
  });

  // Render Statistics + Charts
  function renderStats() {
    const c = state.stats?.counts || {};
    const kpis = [
      { label: 'الأقسام العلمية', val: c.departments ?? 0, accent: false },
      { label: 'أعضاء هيئة التدريس', val: c.teachingStaff ?? 0, accent: true },
      { label: 'الطلاب المسجلون', val: c.students ?? 0, accent: false },
      { label: 'الموظفون الإداريون', val: c.adminStaff ?? 0, accent: true },
      { label: 'الإدارات والمكاتب', val: c.offices ?? 0, accent: false },
      { label: 'القاعات والمعامل', val: c.classrooms ?? 0, accent: true },
      { label: 'السعة الاستيعابية', val: c.totalCapacity ?? 0, accent: false },
      { label: 'الأخبار المنشورة', val: c.news ?? 0, accent: true },
      { label: 'الأنشطة والمسابقات', val: (c.activities ?? 0) + (c.competitions ?? 0), accent: false }
    ];

    document.getElementById('admin-kpi-grid').innerHTML = kpis
      .map(
        (k) => `
        <div class="col-6 col-md-4">
          <div class="admin-stat-card ${k.accent ? 'accent' : ''}">
            <div class="fs-3 fw-black" style="color: ${k.accent ? 'var(--hti-orange)' : 'var(--hti-green)'};">${k.val}</div>
            <div class="small fw-semibold text-muted">${k.label}</div>
          </div>
        </div>
      `
      )
      .join('');

    Chart.defaults.font.family = "'Cairo', 'Tajawal', sans-serif";

    // Chart 1: Teaching staff per department
    const staffDept = state.stats?.staffByDepartment || [];
    if (charts.staffDept) charts.staffDept.destroy();
    charts.staffDept = new Chart(document.getElementById('chartStaffDept'), {
      type: 'bar',
      data: {
        labels: staffDept.map((x) => x.Dept_Name),
        datasets: [
          {
            label: 'عدد أعضاء هيئة التدريس',
            data: staffDept.map((x) => x.Staff_Count),
            backgroundColor: '#15532D',
            borderRadius: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    // Chart 2: Classrooms capacity by category
    const roomsCat = state.stats?.roomsByCategory || [];
    if (charts.roomsCap) charts.roomsCap.destroy();
    charts.roomsCap = new Chart(document.getElementById('chartRoomsCap'), {
      type: 'doughnut',
      data: {
        labels: roomsCat.map((x) => `${x.category} (${x.count})`),
        datasets: [
          {
            data: roomsCat.map((x) => x.capacity),
            backgroundColor: ['#15532D', '#CF5F05', '#1A1B19', '#1E6E3E', '#E5741A']
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { position: 'bottom' } }
      }
    });

    // Chart 3: Admin staff per office
    const adminOff = state.stats?.adminByOffice || [];
    if (charts.adminOffice) charts.adminOffice.destroy();
    charts.adminOffice = new Chart(document.getElementById('chartAdminOffice'), {
      type: 'bar',
      data: {
        labels: adminOff.map((x) => x.Office_Name),
        datasets: [
          {
            label: 'عدد الموظفين',
            data: adminOff.map((x) => x.Staff_Count),
            backgroundColor: '#CF5F05',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
      }
    });

    requestAnimationFrame(() => {
      Object.values(charts).forEach((ch) => ch && ch.resize());
    });
  }

  // Render Departments
  function renderDepartments() {
    const tbody = document.getElementById('admin-dept-tbody');
    if (state.departments.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد أقسام مسجلة.</td></tr>';
      return;
    }
    tbody.innerHTML = state.departments
      .map(
        (d) => `
        <tr>
          <td>${d.Dept_ID}</td>
          <td class="fw-bold">${HTI.escapeHtml(d.Dept_Name)}</td>
          <td>${HTI.escapeHtml(HTI.formatText(d.Head_Name))}</td>
          <td>${HTI.escapeHtml(HTI.formatText(d.Building))}</td>
          <td><span class="hti-badge-green">${d.Staff_Count}</span></td>
          <td class="text-nowrap">
            <button class="btn btn-sm btn-outline-success me-1 btn-edit-dept" data-id="${d.Dept_ID}"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-sm btn-outline-danger btn-del-dept" data-id="${d.Dept_ID}"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('.btn-edit-dept').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = state.departments.find((x) => String(x.Dept_ID) === btn.dataset.id);
        if (!d) return;
        openModal(
          'تعديل القسم العلمي',
          `
            <div class="mb-3"><label class="form-label fw-bold">اسم القسم</label><input class="form-control" name="Dept_Name" required value="${HTI.escapeHtml(d.Dept_Name)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">رئيس القسم</label><input class="form-control" name="Head_Name" value="${HTI.escapeHtml(d.Head_Name || '')}"></div>
            <div class="mb-3"><label class="form-label fw-bold">المبنى</label><input class="form-control" name="Building" required value="${HTI.escapeHtml(d.Building)}"></div>
          `,
          async (form) => {
            const fd = new FormData(form);
            const res = await HTI.fetchJSON(`/api/departments/${d.Dept_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(fd))
            });
            showToast(res.message);
          }
        );
      });
    });

    tbody.querySelectorAll('.btn-del-dept').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذا القسم العلمي؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/departments/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });
  }

  document.getElementById('btn-add-dept').addEventListener('click', () => {
    openModal(
      'إضافة قسم علمي جديد',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم القسم</label><input class="form-control" name="Dept_Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">رئيس القسم</label><input class="form-control" name="Head_Name"></div>
        <div class="mb-3"><label class="form-label fw-bold">المبنى</label><input class="form-control" name="Building" required placeholder="أدخل اسم المبنى"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/departments', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  // Render Teaching Staff
  function deptOptionsHtml(selectedId) {
    return state.departments
      .map((d) => `<option value="${d.Dept_ID}" ${String(d.Dept_ID) === String(selectedId) ? 'selected' : ''}>${HTI.escapeHtml(d.Dept_Name)}</option>`)
      .join('');
  }

  function renderTeachingStaff() {
    const tbody = document.getElementById('admin-teacher-tbody');
    if (state.teachingStaff.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">لا يوجد أعضاء هيئة تدريس مسجلون.</td></tr>';
      return;
    }
    tbody.innerHTML = state.teachingStaff
      .map(
        (t) => `
        <tr>
          <td>${t.Teacher_ID}</td>
          <td class="fw-bold">${HTI.escapeHtml(t.Name)}</td>
          <td>${HTI.escapeHtml(t.Specialization)}</td>
          <td><span class="hti-badge-orange">${HTI.escapeHtml(t.Dept_Name)}</span></td>
          <td>${HTI.formatDate(t.Hire_Date)}</td>
          <td class="text-nowrap">
            <button class="btn btn-sm btn-outline-success me-1 btn-edit-teacher" data-id="${t.Teacher_ID}"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-sm btn-outline-danger btn-del-teacher" data-id="${t.Teacher_ID}"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('.btn-edit-teacher').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = state.teachingStaff.find((x) => String(x.Teacher_ID) === btn.dataset.id);
        if (!t) return;
        openModal(
          'تعديل بيانات عضو هيئة التدريس',
          `
            <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Name" required value="${HTI.escapeHtml(t.Name)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">التخصص</label><input class="form-control" name="Specialization" required value="${HTI.escapeHtml(t.Specialization)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">القسم العلمي</label><select class="form-select" name="Dept_ID" required>${deptOptionsHtml(t.Dept_ID)}</select></div>
            <div class="mb-3"><label class="form-label fw-bold">تاريخ التعيين</label><input type="date" class="form-control" name="Hire_Date" required value="${HTI.toInputDate(t.Hire_Date)}"></div>
          `,
          async (form) => {
            const res = await HTI.fetchJSON(`/api/teaching-staff/${t.Teacher_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            showToast(res.message);
          }
        );
      });
    });

    tbody.querySelectorAll('.btn-del-teacher').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذا العضو من هيئة التدريس؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/teaching-staff/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });
  }

  document.getElementById('btn-add-teacher').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      'إضافة عضو هيئة تدريس',
      `
        <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">التخصص</label><input class="form-control" name="Specialization" required></div>
        <div class="mb-3"><label class="form-label fw-bold">القسم العلمي</label><select class="form-select" name="Dept_ID" required>${deptOptionsHtml()}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ التعيين</label><input type="date" class="form-control" name="Hire_Date" required value="${today}"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/teaching-staff', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  // Render Students
  const studentSearchEl = document.getElementById('admin-student-search');
  const studentDeptFilterEl = document.getElementById('admin-student-dept-filter');

  function renderStudentsTableOnly() {
    const tbody = document.getElementById('admin-student-tbody');
    const countBadge = document.getElementById('admin-students-count-badge');
    const q = (studentSearchEl?.value || '').trim().toLowerCase();
    const deptFilter = studentDeptFilterEl?.value || '';

    const filtered = state.students.filter((s) => {
      const matchDept = !deptFilter || String(s.Dept_ID) === deptFilter;
      const matchQ =
        !q ||
        s.Name.toLowerCase().includes(q) ||
        s.Email.toLowerCase().includes(q) ||
        (s.Dept_Name || '').toLowerCase().includes(q);
      return matchDept && matchQ;
    });

    if (countBadge) countBadge.textContent = `${filtered.length} طالب`;

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">لا يوجد طلاب مسجلون مطابقون للتصفية الحالية.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(
        (s) => `
        <tr>
          <td>${s.Student_ID}</td>
          <td class="fw-bold">${HTI.escapeHtml(s.Name)}</td>
          <td dir="ltr" class="text-end">${HTI.escapeHtml(s.Email)}</td>
          <td>${HTI.formatDate(s.Birth_Date)}</td>
          <td><span class="hti-badge-orange">${HTI.escapeHtml(s.Dept_Name)}</span></td>
          <td class="text-nowrap">
            <button class="btn btn-sm btn-outline-success me-1 btn-edit-student" data-id="${s.Student_ID}"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-sm btn-outline-danger btn-del-student" data-id="${s.Student_ID}"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('.btn-edit-student').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = state.students.find((x) => String(x.Student_ID) === btn.dataset.id);
        if (!s) return;
        openModal(
          'تعديل بيانات الطالب',
          `
            <div class="mb-3"><label class="form-label fw-bold">اسم الطالب</label><input class="form-control" name="Name" required maxlength="150" value="${HTI.escapeHtml(s.Name)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">البريد الإلكتروني</label><input type="email" class="form-control" name="Email" required maxlength="150" dir="ltr" value="${HTI.escapeHtml(s.Email)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">تاريخ الميلاد</label><input type="date" class="form-control" name="Birth_Date" required value="${HTI.toInputDate(s.Birth_Date)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">القسم العلمي</label><select class="form-select" name="Dept_ID" required>${deptOptionsHtml(s.Dept_ID)}</select></div>
          `,
          async (form) => {
            const res = await HTI.fetchJSON(`/api/students/${s.Student_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            showToast(res.message);
          }
        );
      });
    });

    tbody.querySelectorAll('.btn-del-student').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذا الطالب؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/students/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });
  }

  function renderStudents() {
    if (studentDeptFilterEl) {
      const currentVal = studentDeptFilterEl.value;
      studentDeptFilterEl.innerHTML =
        '<option value="">جميع الأقسام العلمية</option>' +
        state.departments
          .map((d) => `<option value="${d.Dept_ID}">${HTI.escapeHtml(d.Dept_Name)}</option>`)
          .join('');
      studentDeptFilterEl.value = currentVal;
    }
    renderStudentsTableOnly();
  }

  if (studentSearchEl) studentSearchEl.addEventListener('input', renderStudentsTableOnly);
  if (studentDeptFilterEl) studentDeptFilterEl.addEventListener('change', renderStudentsTableOnly);

  document.getElementById('btn-add-student').addEventListener('click', () => {
    if (state.departments.length === 0) {
      showToast('يرجى إضافة قسم علمي واحد على الأقل قبل تسجيل الطلاب.', 'danger');
      return;
    }
    openModal(
      'إضافة طالب جديد',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم الطالب</label><input class="form-control" name="Name" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">البريد الإلكتروني</label><input type="email" class="form-control" name="Email" required maxlength="150" dir="ltr" placeholder="student@hti-bs.edu.eg"></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ الميلاد</label><input type="date" class="form-control" name="Birth_Date" required></div>
        <div class="mb-3"><label class="form-label fw-bold">القسم العلمي</label><select class="form-select" name="Dept_ID" required>${deptOptionsHtml()}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/students', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  // Render Administrative Staff & Offices
  function officeOptionsHtml(selectedId) {
    return (
      '<option value="">بدون مكتب محدد</option>' +
      state.offices
        .map((o) => `<option value="${o.Office_ID}" ${String(o.Office_ID) === String(selectedId) ? 'selected' : ''}>${HTI.escapeHtml(o.Office_Name)}</option>`)
        .join('')
    );
  }

  function renderAdminStaffAndOffices() {
    const staffTbody = document.getElementById('admin-staff-list-tbody');
    if (state.adminStaff.length === 0) {
      staffTbody.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">لا يوجد موظفون إداريون.</td></tr>';
    } else {
      staffTbody.innerHTML = state.adminStaff
        .map(
          (a) => `
          <tr>
            <td>${a.Admin_ID}</td>
            <td class="fw-bold">${HTI.escapeHtml(a.Name)}</td>
            <td><span class="hti-badge-green">${HTI.escapeHtml(a.Job_Title)}</span></td>
            <td>${HTI.escapeHtml(HTI.formatText(a.Office_Name))}</td>
            <td>${HTI.formatDate(a.Hire_Date)}</td>
            <td class="text-nowrap">
              <button class="btn btn-sm btn-outline-success me-1 btn-edit-admin" data-id="${a.Admin_ID}"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-sm btn-outline-danger btn-del-admin" data-id="${a.Admin_ID}"><i class="fa-solid fa-trash"></i></button>
            </td>
          </tr>
        `
        )
        .join('');
    }

    staffTbody.querySelectorAll('.btn-edit-admin').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = state.adminStaff.find((x) => String(x.Admin_ID) === btn.dataset.id);
        if (!a) return;
        openModal(
          'تعديل بيانات موظف إداري',
          `
            <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Name" required value="${HTI.escapeHtml(a.Name)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">المسمى الوظيفي</label><input class="form-control" name="Job_Title" required value="${HTI.escapeHtml(a.Job_Title)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">الإدارة</label><select class="form-select" name="Office_ID">${officeOptionsHtml(a.Office_ID)}</select></div>
            <div class="mb-3"><label class="form-label fw-bold">تاريخ التعيين</label><input type="date" class="form-control" name="Hire_Date" required value="${HTI.toInputDate(a.Hire_Date)}"></div>
          `,
          async (form) => {
            const res = await HTI.fetchJSON(`/api/admin-staff/${a.Admin_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            showToast(res.message);
          }
        );
      });
    });

    staffTbody.querySelectorAll('.btn-del-admin').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذا الموظف الإداري؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/admin-staff/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });

    const offTbody = document.getElementById('admin-offices-tbody');
    if (state.offices.length === 0) {
      offTbody.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد إدارات مسجلة.</td></tr>';
    } else {
      offTbody.innerHTML = state.offices
        .map(
          (o) => `
          <tr>
            <td>${o.Office_ID}</td>
            <td class="fw-bold">${HTI.escapeHtml(o.Office_Name)}</td>
            <td>${o.Floor && Number(o.Floor) > 0 ? o.Floor : 'غير محدد'}</td>
            <td>${HTI.escapeHtml(HTI.formatText(o.Phone, 'غير مسجل'))}</td>
            <td><span class="hti-badge-orange">${o.Staff_Count}</span></td>
            <td class="text-nowrap">
              <button class="btn btn-sm btn-outline-success me-1 btn-edit-office" data-id="${o.Office_ID}"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-sm btn-outline-danger btn-del-office" data-id="${o.Office_ID}"><i class="fa-solid fa-trash"></i></button>
            </td>
          </tr>
        `
        )
        .join('');
    }

    offTbody.querySelectorAll('.btn-edit-office').forEach((btn) => {
      btn.addEventListener('click', () => {
        const o = state.offices.find((x) => String(x.Office_ID) === btn.dataset.id);
        if (!o) return;
        openModal(
          'تعديل بيانات الإدارة',
          `
            <div class="mb-3"><label class="form-label fw-bold">اسم الإدارة</label><input class="form-control" name="Office_Name" required value="${HTI.escapeHtml(o.Office_Name)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">الدور</label><input type="number" class="form-control" name="Floor" value="${o.Floor || 0}"></div>
            <div class="mb-3"><label class="form-label fw-bold">الهاتف</label><input class="form-control" name="Phone" value="${HTI.escapeHtml(o.Phone || '')}"></div>
          `,
          async (form) => {
            const res = await HTI.fetchJSON(`/api/offices/${o.Office_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            showToast(res.message);
          }
        );
      });
    });

    offTbody.querySelectorAll('.btn-del-office').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذه الإدارة؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/offices/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });
  }

  document.getElementById('btn-add-admin').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      'إضافة موظف إداري',
      `
        <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">المسمى الوظيفي</label><input class="form-control" name="Job_Title" required></div>
        <div class="mb-3"><label class="form-label fw-bold">الإدارة</label><select class="form-select" name="Office_ID">${officeOptionsHtml()}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ التعيين</label><input type="date" class="form-control" name="Hire_Date" required value="${today}"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/admin-staff', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  document.getElementById('btn-add-office').addEventListener('click', () => {
    openModal(
      'إضافة إدارة جديدة',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم الإدارة</label><input class="form-control" name="Office_Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">الدور</label><input type="number" class="form-control" name="Floor" value="0"></div>
        <div class="mb-3"><label class="form-label fw-bold">الهاتف</label><input class="form-control" name="Phone"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/offices', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  // Render Classrooms
  function renderClassrooms() {
    const tbody = document.getElementById('admin-rooms-tbody');
    if (state.classrooms.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد قاعات مسجلة.</td></tr>';
      return;
    }
    tbody.innerHTML = state.classrooms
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
              <button class="btn btn-sm btn-outline-success me-1 btn-edit-room" data-id="${r.Room_ID}"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-sm btn-outline-danger btn-del-room" data-id="${r.Room_ID}"><i class="fa-solid fa-trash"></i></button>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('.btn-edit-room').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = state.classrooms.find((x) => String(x.Room_ID) === btn.dataset.id);
        if (!r) return;
        openModal(
          'تعديل قاعة / معمل',
          `
            <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Room_Name" required value="${HTI.escapeHtml(r.Room_Name)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">السعة</label><input type="number" min="1" class="form-control" name="Capacity" required value="${r.Capacity}"></div>
            <div class="mb-3"><label class="form-label fw-bold">المبنى</label><input class="form-control" name="Building" required value="${HTI.escapeHtml(r.Building)}"></div>
          `,
          async (form) => {
            const res = await HTI.fetchJSON(`/api/classrooms/${r.Room_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            showToast(res.message);
          }
        );
      });
    });

    tbody.querySelectorAll('.btn-del-room').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذه القاعة؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/classrooms/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });
  }

  document.getElementById('btn-add-room').addEventListener('click', () => {
    openModal(
      'إضافة قاعة أو مدرج أو معمل',
      `
        <div class="mb-3"><label class="form-label fw-bold">الاسم</label><input class="form-control" name="Room_Name" required placeholder="مثال: معمل 201"></div>
        <div class="mb-3"><label class="form-label fw-bold">السعة الاستيعابية</label><input type="number" min="1" class="form-control" name="Capacity" required placeholder="أدخل السعة"></div>
        <div class="mb-3"><label class="form-label fw-bold">المبنى</label><input class="form-control" name="Building" required placeholder="أدخل اسم المبنى"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/classrooms', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  // Render News
  function renderNews() {
    const warn = document.getElementById('news-site-warning');
    const hasSite = Boolean(state.instituteData?.website?.Site_ID);
    if (!hasSite) {
      warn.classList.remove('d-none');
      warn.innerHTML = '<i class="fa-solid fa-triangle-exclamation ms-1"></i> تنبيه: جدول الأخبار (Institute_News) مرتبط بجدول الموقع (Institute_Website). يرجى حفظ رابط الموقع أولاً في تبويب <strong>"بيانات المعهد"</strong> قبل نشر أي خبر.';
    } else {
      warn.classList.add('d-none');
    }

    const tbody = document.getElementById('admin-news-tbody');
    if (state.news.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center py-3 text-muted">لا توجد أخبار منشورة حالياً.</td></tr>';
      return;
    }

    tbody.innerHTML = state.news
      .map(
        (n) => `
        <tr>
          <td>${n.News_ID}</td>
          <td class="fw-bold">${HTI.escapeHtml(n.Title)}</td>
          <td>${HTI.formatDate(n.Publish_Date)}</td>
          <td class="small text-muted">${HTI.escapeHtml(n.Content.length > 70 ? `${n.Content.slice(0, 70)}...` : n.Content)}</td>
          <td class="text-nowrap">
            <button class="btn btn-sm btn-outline-success me-1 btn-edit-news" data-id="${n.News_ID}"><i class="fa-solid fa-pen"></i></button>
            <button class="btn btn-sm btn-outline-danger btn-del-news" data-id="${n.News_ID}"><i class="fa-solid fa-trash"></i></button>
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('.btn-edit-news').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = state.news.find((x) => String(x.News_ID) === btn.dataset.id);
        if (!n) return;
        openModal(
          'تعديل الخبر',
          `
            <div class="mb-3"><label class="form-label fw-bold">العنوان</label><input class="form-control" name="Title" required value="${HTI.escapeHtml(n.Title)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">تاريخ النشر</label><input type="date" class="form-control" name="Publish_Date" required value="${HTI.toInputDate(n.Publish_Date)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">المحتوى</label><textarea class="form-control" name="Content" rows="5" required>${HTI.escapeHtml(n.Content)}</textarea></div>
          `,
          async (form) => {
            const res = await HTI.fetchJSON(`/api/news/${n.News_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            showToast(res.message);
          }
        );
      });
    });

    tbody.querySelectorAll('.btn-del-news').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذا الخبر؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/news/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });
  }

  document.getElementById('btn-add-news').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      'نشر خبر أو إعلان جديد',
      `
        <div class="mb-3"><label class="form-label fw-bold">عنوان الخبر</label><input class="form-control" name="Title" required></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ النشر</label><input type="date" class="form-control" name="Publish_Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">محتوى الخبر</label><textarea class="form-control" name="Content" rows="5" required></textarea></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/news', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  // Render Activities & Competitions
  function affairsOptionsHtml(selectedId) {
    return (
      '<option value="">بدون تحديد مكتب</option>' +
      state.studentAffairs
        .map((sa) => `<option value="${sa.Affairs_ID}" ${String(sa.Affairs_ID) === String(selectedId) ? 'selected' : ''}>${HTI.escapeHtml(sa.Office_Name)}</option>`)
        .join('')
    );
  }

  function renderEvents() {
    const actBody = document.getElementById('admin-activities-tbody');
    if (state.activities.length === 0) {
      actBody.innerHTML = '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد أنشطة طلابية مسجلة.</td></tr>';
    } else {
      actBody.innerHTML = state.activities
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
        .join('');
    }

    actBody.querySelectorAll('.btn-edit-act').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = state.activities.find((x) => String(x.Activity_ID) === btn.dataset.id);
        if (!a) return;
        openModal(
          'تعديل النشاط الطلابي',
          `
            <div class="mb-3"><label class="form-label fw-bold">اسم النشاط</label><input class="form-control" name="Activity_Name" required value="${HTI.escapeHtml(a.Activity_Name)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${HTI.toInputDate(a.Date)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">المكان</label><input class="form-control" name="Location" required value="${HTI.escapeHtml(a.Location)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">مكتب رعاية الطلاب</label><select class="form-select" name="Affairs_ID">${affairsOptionsHtml(a.Affairs_ID)}</select></div>
          `,
          async (form) => {
            const res = await HTI.fetchJSON(`/api/activities/${a.Activity_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            showToast(res.message);
          }
        );
      });
    });

    actBody.querySelectorAll('.btn-del-act').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذا النشاط؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/activities/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });

    const compBody = document.getElementById('admin-competitions-tbody');
    if (state.competitions.length === 0) {
      compBody.innerHTML = '<tr><td colspan="5" class="text-center py-3 text-muted">لا توجد مسابقات مسجلة.</td></tr>';
    } else {
      compBody.innerHTML = state.competitions
        .map(
          (c) => `
          <tr>
            <td>${c.Competition_ID}</td>
            <td class="fw-bold">${HTI.escapeHtml(c.Name)}</td>
            <td>${HTI.formatDate(c.Date)}</td>
            <td>${HTI.escapeHtml(HTI.formatText(c.Prize))}</td>
            <td class="text-nowrap">
              <button class="btn btn-sm btn-outline-success me-1 btn-edit-comp" data-id="${c.Competition_ID}"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-sm btn-outline-danger btn-del-comp" data-id="${c.Competition_ID}"><i class="fa-solid fa-trash"></i></button>
            </td>
          </tr>
        `
        )
        .join('');
    }

    compBody.querySelectorAll('.btn-edit-comp').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = state.competitions.find((x) => String(x.Competition_ID) === btn.dataset.id);
        if (!c) return;
        openModal(
          'تعديل المسابقة',
          `
            <div class="mb-3"><label class="form-label fw-bold">اسم المسابقة</label><input class="form-control" name="Name" required value="${HTI.escapeHtml(c.Name)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${HTI.toInputDate(c.Date)}"></div>
            <div class="mb-3"><label class="form-label fw-bold">الجائزة</label><input class="form-control" name="Prize" value="${HTI.escapeHtml(c.Prize || '')}"></div>
          `,
          async (form) => {
            const res = await HTI.fetchJSON(`/api/competitions/${c.Competition_ID}`, {
              method: 'PUT',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            showToast(res.message);
          }
        );
      });
    });

    compBody.querySelectorAll('.btn-del-comp').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('هل تريد حذف هذه المسابقة؟')) return;
        try {
          const res = await HTI.fetchJSON(`/api/competitions/${btn.dataset.id}`, { method: 'DELETE' });
          showToast(res.message);
          await loadAllData();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });
  }

  document.getElementById('btn-add-activity').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      'إضافة نشاط طلابي جديد',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم النشاط</label><input class="form-control" name="Activity_Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">المكان</label><input class="form-control" name="Location" required></div>
        <div class="mb-3"><label class="form-label fw-bold">مكتب رعاية الطلاب</label><select class="form-select" name="Affairs_ID">${affairsOptionsHtml()}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/activities', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  document.getElementById('btn-add-competition').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      'إضافة مسابقة جديدة',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم المسابقة</label><input class="form-control" name="Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">التاريخ</label><input type="date" class="form-control" name="Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">الجائزة</label><input class="form-control" name="Prize"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/competitions', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  document.getElementById('btn-add-affairs').addEventListener('click', () => {
    openModal(
      'إضافة مكتب رعاية طلاب',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم المكتب</label><input class="form-control" name="Office_Name" required></div>
        <div class="mb-3"><label class="form-label fw-bold">اسم المدير</label><input class="form-control" name="Manager" required></div>
        <div class="mb-3"><label class="form-label fw-bold">الهاتف</label><input class="form-control" name="Phone"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/student-affairs', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });
        showToast(res.message);
      }
    );
  });

  // Render & Handle Institute Info forms
  function renderInstituteForms() {
    const { institute, dean, website } = state.instituteData || {};
    if (institute) {
      document.getElementById('inst-name').value = institute.Name || '';
      document.getElementById('inst-address').value = institute.Address || '';
      document.getElementById('inst-phone').value = institute.Phone || '';
    }
    if (dean) {
      document.getElementById('dean-name').value = dean.Name || '';
      document.getElementById('dean-phone').value = dean.Phone || '';
      document.getElementById('dean-email').value = dean.Email || '';
    }
    if (website) {
      document.getElementById('site-url').value = website.URL || '';
      document.getElementById('site-contact').value = website.Admin_Contact || '';
    }
  }

  document.getElementById('form-institute').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await HTI.fetchJSON('/api/institute', {
        method: 'PUT',
        body: JSON.stringify({
          Name: document.getElementById('inst-name').value,
          Address: document.getElementById('inst-address').value,
          Phone: document.getElementById('inst-phone').value
        })
      });
      showToast(res.message);
      await loadAllData();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });

  document.getElementById('form-dean').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await HTI.fetchJSON('/api/dean', {
        method: 'PUT',
        body: JSON.stringify({
          Name: document.getElementById('dean-name').value,
          Phone: document.getElementById('dean-phone').value,
          Email: document.getElementById('dean-email').value
        })
      });
      showToast(res.message);
      await loadAllData();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });

  document.getElementById('form-website').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await HTI.fetchJSON('/api/website', {
        method: 'PUT',
        body: JSON.stringify({
          URL: document.getElementById('site-url').value,
          Admin_Contact: document.getElementById('site-contact').value
        })
      });
      showToast(res.message);
      await loadAllData();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });

  async function loadAllData() {
    try {
      const [stats, inst, depts, teachers, students, offices, admins, rooms, news, acts, comps, affairs] = await Promise.all([
        HTI.fetchJSON('/api/stats'),
        HTI.fetchJSON('/api/institute'),
        HTI.fetchJSON('/api/departments'),
        HTI.fetchJSON('/api/teaching-staff'),
        HTI.fetchJSON('/api/students'),
        HTI.fetchJSON('/api/offices'),
        HTI.fetchJSON('/api/admin-staff'),
        HTI.fetchJSON('/api/classrooms'),
        HTI.fetchJSON('/api/news'),
        HTI.fetchJSON('/api/activities'),
        HTI.fetchJSON('/api/competitions'),
        HTI.fetchJSON('/api/student-affairs')
      ]);

      state.stats = stats.data;
      state.instituteData = inst.data;
      state.departments = depts.data || [];
      state.teachingStaff = teachers.data || [];
      state.students = students.data || [];
      state.offices = offices.data || [];
      state.adminStaff = admins.data || [];
      state.classrooms = rooms.data || [];
      state.news = news.data || [];
      state.activities = acts.data || [];
      state.competitions = comps.data || [];
      state.studentAffairs = affairs.data || [];

      renderStats();
      renderDepartments();
      renderTeachingStaff();
      renderStudents();
      renderAdminStaffAndOffices();
      renderClassrooms();
      renderNews();
      renderEvents();
      renderInstituteForms();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.innerHTML = '';
    try {
      const res = await HTI.fetchJSON('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: document.getElementById('login-username').value,
          password: document.getElementById('login-password').value
        })
      });
      document.getElementById('login-password').value = '';
      showDashboard(res.data);
      await loadAllData();
    } catch (err) {
      loginError.innerHTML = HTI.errorAlert(err.message);
    }
  });

  document.getElementById('btn-admin-logout').addEventListener('click', async () => {
    try {
      await HTI.fetchJSON('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.warn(err);
    }
    showLoginScreen();
  });

  async function initAdmin() {
    try {
      const auth = await HTI.fetchJSON('/api/auth/me');
      showDashboard(auth.data);
      await loadAllData();
    } catch {
      showLoginScreen();
    }
  }

  document.getElementById('btn-refresh-all').addEventListener('click', loadAllData);
  initAdmin();
});
