/* Operations (IT, Security & Maintenance) Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  const cache = { itOffices: [], tickets: [], equipment: [], maintenance: [], rooms: [], offices: [], students: [], teachers: [], admins: [] };

  const portal = HTIPortal.init({
    allowedRoles: ['operations'],
    portalTitle: 'بوابة الأمن وتكنولوجيا المعلومات',
    onReady: loadData
  });

  async function loadData(ctx) {
    try {
      const [ovRes, rmRes, offRes, stRes, tsRes, adRes] = await Promise.all([
        HTI.fetchJSON('/api/portals/operations/overview'),
        HTI.fetchJSON('/api/classrooms'),
        HTI.fetchJSON('/api/offices'),
        HTI.fetchJSON('/api/students'),
        HTI.fetchJSON('/api/teaching-staff'),
        HTI.fetchJSON('/api/admin-staff')
      ]);

      cache.itOffices = ovRes.data.itOffices || [];
      cache.tickets = ovRes.data.tickets || [];
      cache.equipment = ovRes.data.equipment || [];
      cache.maintenance = ovRes.data.maintenance || [];
      cache.rooms = rmRes.data || [];
      cache.offices = offRes.data || [];
      cache.students = stRes.data || [];
      cache.teachers = tsRes.data || [];
      cache.admins = adRes.data || [];
      const sum = ovRes.data.summary || {};

      document.getElementById('ops-kpi-grid').innerHTML = [
        { label: 'تذاكر مفتوحة', val: sum.openTickets ?? 0, accent: true },
        { label: 'طلبات صيانة معلقة', val: sum.pendingMaintenance ?? 0, accent: false },
        { label: 'الأجهزة والمعدات', val: sum.equipmentCount ?? 0, accent: true },
        { label: 'مكاتب تكنولوجيا المعلومات', val: sum.itOfficesCount ?? 0, accent: false }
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

      const tBody = document.getElementById('ops-tickets-tbody');
      tBody.innerHTML = cache.tickets.length
        ? cache.tickets
            .map(
              (t) => `
              <tr>
                <td>${t.Ticket_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(t.Issue_Type)}</td>
                <td><span class="hti-badge-orange">${HTI.escapeHtml(t.Priority)}</span></td>
                <td><span class="hti-badge-green">${HTI.escapeHtml(t.Status)}</span></td>
                <td>${HTI.escapeHtml(t.Submitter_Name || '-')}</td>
                <td>${HTI.escapeHtml(t.IT_Office_Name)}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-tk" data-id="${t.Ticket_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-tk" data-id="${t.Ticket_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="7" class="text-center py-3 text-muted">لا توجد تذاكر دعم فني حالياً.</td></tr>';

      tBody.querySelectorAll('.btn-edit-tk').forEach((btn) => {
        btn.addEventListener('click', () => {
          const t = cache.tickets.find((x) => String(x.Ticket_ID) === btn.dataset.id);
          if (!t) return;
          ctx.openModal(
            'تحديث حالة التذكرة',
            `
              <div class="mb-3"><label class="form-label fw-bold">الحالة</label>
                <select class="form-select" name="Status" required>
                  <option value="Open" ${t.Status === 'Open' ? 'selected' : ''}>Open</option>
                  <option value="In Progress" ${t.Status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                  <option value="Closed" ${t.Status === 'Closed' ? 'selected' : ''}>Closed</option>
                </select>
              </div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/portals/operations/tickets/${t.Ticket_ID}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      tBody.querySelectorAll('.btn-del-tk').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف التذكرة؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/operations/tickets/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const mBody = document.getElementById('ops-maint-tbody');
      mBody.innerHTML = cache.maintenance.length
        ? cache.maintenance
            .map(
              (m) => `
              <tr>
                <td>${m.Maintenance_ID}</td>
                <td class="small">${HTI.escapeHtml(HTI.formatText(m.Description, '-'))}</td>
                <td>${HTI.formatDate(m.Request_Date)}</td>
                <td>${HTI.escapeHtml(m.Office_Name)}</td>
                <td>${HTI.escapeHtml(HTI.formatText(m.Equipment_Name, '-'))}</td>
                <td><span class="hti-badge-orange">${HTI.escapeHtml(m.Status)}</span></td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-mn" data-id="${m.Maintenance_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-mn" data-id="${m.Maintenance_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="7" class="text-center py-3 text-muted">لا توجد طلبات صيانة حالياً.</td></tr>';

      mBody.querySelectorAll('.btn-edit-mn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const m = cache.maintenance.find((x) => String(x.Maintenance_ID) === btn.dataset.id);
          if (!m) return;
          ctx.openModal(
            'تحديث حالة الصيانة',
            `
              <div class="mb-3"><label class="form-label fw-bold">الحالة</label>
                <select class="form-select" name="Status" required>
                  <option value="Pending" ${m.Status === 'Pending' ? 'selected' : ''}>Pending</option>
                  <option value="In Progress" ${m.Status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                  <option value="Completed" ${m.Status === 'Completed' ? 'selected' : ''}>Completed</option>
                </select>
              </div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/portals/operations/maintenance/${m.Maintenance_ID}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      mBody.querySelectorAll('.btn-del-mn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف طلب الصيانة؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/operations/maintenance/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const eBody = document.getElementById('ops-equip-tbody');
      eBody.innerHTML = cache.equipment.length
        ? cache.equipment
            .map(
              (e) => `
              <tr>
                <td>${e.Equipment_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(e.Name)}</td>
                <td>${HTI.escapeHtml(e.Type)}</td>
                <td>${HTI.formatDate(e.Purchase_Date)}</td>
                <td>${HTI.escapeHtml(HTI.formatText(e.Room_Name))}</td>
                <td><button class="btn btn-sm btn-outline-danger btn-del-eq" data-id="${e.Equipment_ID}"><i class="fa-solid fa-trash"></i></button></td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد أجهزة مسجلة حالياً.</td></tr>';

      eBody.querySelectorAll('.btn-del-eq').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف هذا الجهاز؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/operations/equipment/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const ioBody = document.getElementById('ops-itoffices-tbody');
      ioBody.innerHTML = cache.itOffices.length
        ? cache.itOffices
            .map(
              (io) => `
              <tr>
                <td>${io.IT_Office_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(io.Office_Name)}</td>
                <td>${HTI.escapeHtml(io.Manager)}</td>
                <td>${HTI.escapeHtml(io.Location)}</td>
                <td><button class="btn btn-sm btn-outline-danger btn-del-io" data-id="${io.IT_Office_ID}"><i class="fa-solid fa-trash"></i></button></td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-3 text-muted">لا توجد مكاتب IT مسجلة حالياً.</td></tr>';

      ioBody.querySelectorAll('.btn-del-io').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('حذف مكتب الـ IT؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/operations/it-offices/${btn.dataset.id}`, { method: 'DELETE' });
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

  document.getElementById('btn-ops-add-ticket').addEventListener('click', () => {
    if (!cache.itOffices.length) {
      portal.showToast('يرجى إضافة مكتب IT واحد على الأقل أولاً.', 'danger');
      return;
    }
    const itOpts = cache.itOffices.map((o) => `<option value="${o.IT_Office_ID}">${HTI.escapeHtml(o.Office_Name)}</option>`).join('');
    const lists = {
      admin: cache.admins.map((a) => `<option value="${a.Admin_ID}">${HTI.escapeHtml(a.Name)}</option>`).join(''),
      teacher: cache.teachers.map((t) => `<option value="${t.Teacher_ID}">${HTI.escapeHtml(t.Name)}</option>`).join(''),
      student: cache.students.map((s) => `<option value="${s.Student_ID}">${HTI.escapeHtml(s.Name)}</option>`).join('')
    };
    portal.openModal(
      'فتح تذكرة دعم فني',
      `
        <div class="mb-3"><label class="form-label fw-bold">نوع المشكلة</label><input class="form-control" name="Issue_Type" required maxlength="100"></div>
        <div class="mb-3"><label class="form-label fw-bold">الأولوية</label><select class="form-select" name="Priority"><option value="Low">Low</option><option value="Medium" selected>Medium</option><option value="High">High</option></select></div>
        <div class="mb-3"><label class="form-label fw-bold">مكتب تكنولوجيا المعلومات</label><select class="form-select" name="IT_Office_ID" required>${itOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">فئة مقدم الطلب</label><select class="form-select" id="tk-sub-type" name="submitterType"><option value="admin">إداري</option><option value="teacher">عضو هيئة تدريس</option><option value="student">طالب</option></select></div>
        <div class="mb-3"><label class="form-label fw-bold">مقدم الطلب</label><select class="form-select" id="tk-sub-id" name="submitterId" required>${lists.admin}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/operations/tickets', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
    const typeSel = document.getElementById('tk-sub-type');
    const idSel = document.getElementById('tk-sub-id');
    typeSel.addEventListener('change', () => { idSel.innerHTML = lists[typeSel.value] || ''; });
  });

  document.getElementById('btn-ops-add-maint').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    const offOpts = cache.offices.map((o) => `<option value="${o.Office_ID}">${HTI.escapeHtml(o.Office_Name)}</option>`).join('');
    const eqOpts = '<option value="">بدون جهاز محدد</option>' + cache.equipment.map((e) => `<option value="${e.Equipment_ID}">${HTI.escapeHtml(e.Name)}</option>`).join('');
    portal.openModal(
      'تسجيل طلب صيانة',
      `
        <div class="mb-3"><label class="form-label fw-bold">الإدارة</label><select class="form-select" name="Office_ID" required>${offOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">الجهاز (اختياري)</label><select class="form-select" name="Equipment_ID">${eqOpts}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ الطلب</label><input type="date" class="form-control" name="Request_Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">الوصف</label><textarea class="form-control" name="Description" rows="3"></textarea></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/operations/maintenance', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-ops-add-equip').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    const rmOpts = '<option value="">غير مخصص لقاعة</option>' + cache.rooms.map((r) => `<option value="${r.Room_ID}">${HTI.escapeHtml(r.Room_Name)}</option>`).join('');
    portal.openModal(
      'إضافة جهاز أو معدة',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم الجهاز</label><input class="form-control" name="Name" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">النوع</label><input class="form-control" name="Type" required maxlength="100"></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ الشراء</label><input type="date" class="form-control" name="Purchase_Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">القاعة / المعمل</label><select class="form-select" name="Room_ID">${rmOpts}</select></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/operations/equipment', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('btn-ops-add-itoffice').addEventListener('click', () => {
    portal.openModal(
      'إضافة مكتب تكنولوجيا المعلومات',
      `
        <div class="mb-3"><label class="form-label fw-bold">اسم المكتب</label><input class="form-control" name="Office_Name" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">المدير</label><input class="form-control" name="Manager" required maxlength="150"></div>
        <div class="mb-3"><label class="form-label fw-bold">المقر</label><input class="form-control" name="Location" required maxlength="150"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/operations/it-offices', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });
});
