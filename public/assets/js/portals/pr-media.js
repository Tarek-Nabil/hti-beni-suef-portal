/* PR & Media Portal Controller */
document.addEventListener('DOMContentLoaded', () => {
  let newsList = [];

  const portal = HTIPortal.init({
    allowedRoles: ['pr_media'],
    portalTitle: 'بوابة العلاقات العامة والتسويق',
    onReady: loadData
  });

  async function loadData(ctx) {
    try {
      const [newsRes, instRes] = await Promise.all([
        HTI.fetchJSON('/api/news'),
        HTI.fetchJSON('/api/institute')
      ]);

      newsList = newsRes.data || [];
      const site = instRes.data?.website;
      const warn = document.getElementById('pr-site-warning');
      if (!site) {
        warn.classList.remove('d-none');
        warn.innerHTML = 'يرجى حفظ رابط الموقع الإلكتروني في تبويب «إعدادات الموقع الرسمي» أولاً لتتمكن من نشر الأخبار.';
      } else {
        warn.classList.add('d-none');
        document.getElementById('pr-site-url').value = site.URL || '';
        document.getElementById('pr-site-contact').value = site.Admin_Contact || '';
      }

      const tbody = document.getElementById('pr-news-tbody');
      tbody.innerHTML = newsList.length
        ? newsList
            .map(
              (n) => `
              <tr>
                <td>${n.News_ID}</td>
                <td class="fw-bold">${HTI.escapeHtml(n.Title)}</td>
                <td>${HTI.formatDate(n.Publish_Date)}</td>
                <td class="small text-muted">${HTI.escapeHtml(n.Content.length > 70 ? `${n.Content.slice(0, 70)}...` : n.Content)}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-success me-1 btn-edit-n" data-id="${n.News_ID}"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn btn-sm btn-outline-danger btn-del-n" data-id="${n.News_ID}"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-3 text-muted">لا توجد أخبار منشورة حالياً.</td></tr>';

      tbody.querySelectorAll('.btn-edit-n').forEach((btn) => {
        btn.addEventListener('click', () => {
          const n = newsList.find((x) => String(x.News_ID) === btn.dataset.id);
          if (!n) return;
          ctx.openModal(
            'تعديل الخبر',
            `
              <div class="mb-3"><label class="form-label fw-bold">العنوان</label><input class="form-control" name="Title" required value="${HTI.escapeHtml(n.Title)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">تاريخ النشر</label><input type="date" class="form-control" name="Publish_Date" required value="${HTI.toInputDate(n.Publish_Date)}"></div>
              <div class="mb-3"><label class="form-label fw-bold">المحتوى</label><textarea class="form-control" name="Content" rows="5" required>${HTI.escapeHtml(n.Content)}</textarea></div>
            `,
            async (form) => {
              const res = await HTI.fetchJSON(`/api/news/${n.News_ID}`, { method: 'PUT', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
              ctx.showToast(res.message);
              await loadData(ctx);
            }
          );
        });
      });

      tbody.querySelectorAll('.btn-del-n').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('هل تريد حذف هذا الخبر؟')) return;
          try {
            const res = await HTI.fetchJSON(`/api/news/${btn.dataset.id}`, { method: 'DELETE' });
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

  document.getElementById('btn-pr-add-news').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    portal.openModal(
      'نشر خبر جديد',
      `
        <div class="mb-3"><label class="form-label fw-bold">العنوان</label><input class="form-control" name="Title" required maxlength="200"></div>
        <div class="mb-3"><label class="form-label fw-bold">تاريخ النشر</label><input type="date" class="form-control" name="Publish_Date" required value="${today}"></div>
        <div class="mb-3"><label class="form-label fw-bold">المحتوى</label><textarea class="form-control" name="Content" rows="5" required></textarea></div>
      `,
      async (form) => {
        const res = await HTI.fetchJSON('/api/news', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        portal.showToast(res.message);
        await loadData(portal);
      }
    );
  });

  document.getElementById('pr-site-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await HTI.fetchJSON('/api/website', {
        method: 'PUT',
        body: JSON.stringify({
          URL: document.getElementById('pr-site-url').value,
          Admin_Contact: document.getElementById('pr-site-contact').value
        })
      });
      portal.showToast(res.message);
      await loadData(portal);
    } catch (err) {
      portal.showToast(err.message, 'danger');
    }
  });
});
