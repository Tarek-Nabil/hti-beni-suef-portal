/* Financial Affairs Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  const cache = { students: [], payments: [], byMethod: [] };

  const portal = HTIPortal.init({
    allowedRoles: ['finance'],
    portalTitle: 'بوابة الشؤون المالية',
    onReady: loadData
  });

  function studentOpts(sel) {
    return cache.students.map((s) => `<option value="${s.Student_ID}" ${String(s.Student_ID) === String(sel) ? 'selected' : ''}>${HTI.escapeHtml(s.Name)}</option>`).join('');
  }

  async function loadData(ctx) {
    try {
      const [ovRes, studentsRes] = await Promise.all([
        HTI.fetchJSON('/api/portals/finance/overview'),
        HTI.fetchJSON('/api/students')
      ]);

      cache.students = studentsRes.data || [];
      cache.payments = ovRes.data.payments || [];
      cache.byMethod = ovRes.data.byMethod || [];
      const sum = ovRes.data.summary || {};

      document.getElementById('fin-kpi-grid').innerHTML = [
        { label: 'إجمالي المتحصلات (ج.م)', val: Number(sum.totalRevenue || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }), accent: false },
        { label: 'عدد عمليات السداد', val: sum.paymentsCount ?? 0, accent: true },
        { label: 'متوسط الدفعة (ج.م)', val: Number(sum.avgPayment || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }), accent: false },
        { label: 'الطلاب المسجلون', val: sum.studentsCount ?? 0, accent: true }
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

      const pBody = document.getElementById('fin-payments-tbody');
      pBody.innerHTML = cache.payments.length
        ? cache.payments
            .map(
              (p) => `
              <tr>
                <td>${p.Payment_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(p.Student_Name)}</td>
                <td><span class="hti-badge-green">${Number(p.Amount).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span></td>
                <td><span class="hti-badge-orange">${HTI.escapeHtml(p.Method)}</span></td>
                <td>${HTI.formatDate(p.Payment_Date)}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-pay" data-id="${p.Payment_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-pay" data-id="${p.Payment_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-muted">لا توجد عمليات سداد مسجلة حالياً.</td></tr>';

      pBody.querySelectorAll('.btn-edit-pay').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = cache.payments.find((x) => String(x.Payment_ID) === btn.dataset.id);
          if (!p) return;
          ctx.openModal(
            'تعديل عملية سداد',
            `
              <div class="mb-3"><label class="form-label fw-bold">الطالب</label><select class="form-select" name="Student_ID" required>${studentOpts(p.Student_ID)}</select></div>
              <div class="mb-3"><label class="form-label fw-bold">المبلغ (ج.م)</label><input type="number" step="0.01" min="0.01" class="form-control" name="Amount" required value="${p.Amount}"></div>
              <div class="mb-3"><label class="form-label fw-bold">طريقة الدفع</label><input class="form-control" name="Method" required maxlength="50" value="${HTI.escapeHtml(p.Method)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">تاريخ السداد</label><input type="date" class="form-control" name="Payment_Date" required value="${HTI.toInputDate(p.Payment_Date)}"></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/portals/finance/payments/${p.Payment_ID}`, {
                method: 'PUT',
                body: JSON.stringify(Object.fromEntries(new FormData(form)))
              });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      pBody.querySelectorAll('.btn-del-pay').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('هل تريد حذف عملية السداد؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/portals/finance/payments/${btn.dataset.id}`, { method: 'DELETE' });
            ctx.showToast(res.message);
            await loadData(ctx);
          } catch (err) {
            ctx.showToast(err.message, 'danger');
          }
        });
      });

      const mBody = document.getElementById('fin-methods-tbody');
      mBody.innerHTML = cache.byMethod.length
        ? cache.byMethod
            .map(
              (m) => `
              <tr>
                <td class="fw-bold">${HTI.escapeHtml(m.Method)}</td>
                <td><span class="hti-badge-orange">${m.Count}</span></td>
                <td><span class="hti-badge-green">${Number(m.Total).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span></td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="3" class="text-center py-3 text-muted">لا توجد بيانات حالياً.</td></tr>';
    } catch (err) {
      ctx.showToast(err.message, 'danger');
    }
  }

  document.getElementById('btn-fin-add-payment').addEventListener('click', () => {
    if (!cache.students.length) {
      portal.showToast('يرجى تسجيل طالب واحد على الأقل قبل تسجيل المدفوعات.', 'danger');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    portal.openModal(
      'تسجيل عملية سداد جديدة',
      `
        <div class="mb-3"><label class="form-label fw-bold">الطالب</label><select class="form-select" name="Student_ID" required>${studentOpts()}</select></div>
        <div class="mb-3"><label class="form-label fw-bold">المبلغ (ج.م)</label><input type="number" step="0.01" min="0.01" class="form-control" name="Amount" required></div>
        <div class="mb-3"><label class="form-label fw-bold">طريقة الدفع</label><input class="form-control" name="Method" required maxlength="50" placeholder="نقدي / فوري / تحويل بنكي"></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ السداد</label><input type="date" class="form-control" name="Payment_Date" required value="${today}"></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/portals/finance/payments', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });
});
