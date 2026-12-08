/* News & Announcements Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('news-grid');
  const searchInput = document.getElementById('news-search');
  const countBadge = document.getElementById('news-count-badge');
  const modal = new bootstrap.Modal(document.getElementById('newsModal'));

  let allNews = [];

  function openNewsModal(item) {
    document.getElementById('newsModalTitle').textContent = item.Title;
    document.getElementById('newsModalBody').innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 pb-2 border-bottom">
        <span class="hti-badge-orange"><i class="fa-regular fa-calendar"></i><span>${HTI.formatDate(item.Publish_Date)}</span></span>
        <span class="small text-muted">الموقع الرسمي للمعهد</span>
      </div>
      <div class="fs-6 lh-lg" style="white-space: pre-line;">${HTI.escapeHtml(item.Content)}</div>
    `;
    modal.show();
  }

  function renderNews() {
    const q = searchInput.value.trim().toLowerCase();
    const filtered = allNews.filter(
      (n) => !q || n.Title.toLowerCase().includes(q) || n.Content.toLowerCase().includes(q)
    );

    countBadge.textContent = `${filtered.length} خبر`;

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="col-12">${HTI.emptyState('fa-newspaper', 'لا توجد أخبار منشورة حالياً', 'ستظهر الأخبار والإعلانات الرسمية هنا فور نشرها من لوحة التحكم.')}</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map(
        (n) => `
        <div class="col-md-6 col-lg-4">
          <article class="hti-card hti-card-accent-top p-4 d-flex flex-column">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <span class="hti-badge-orange"><i class="fa-regular fa-calendar"></i><span>${HTI.formatDate(n.Publish_Date)}</span></span>
              <i class="fa-solid fa-bullhorn text-muted"></i>
            </div>
            <h5 class="fw-bold mb-2">${HTI.escapeHtml(n.Title)}</h5>
            <p class="small text-muted mb-3">${HTI.escapeHtml(n.Content.length > 160 ? `${n.Content.slice(0, 160)}...` : n.Content)}</p>
            <button type="button" class="btn btn-hti-outline btn-sm mt-auto align-self-start btn-read-news" data-news-id="${n.News_ID}">
              <span>قراءة التفاصيل</span> <i class="fa-solid fa-angle-left"></i>
            </button>
          </article>
        </div>
      `
      )
      .join('');

    grid.querySelectorAll('.btn-read-news').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = allNews.find((x) => String(x.News_ID) === btn.dataset.newsId);
        if (found) openNewsModal(found);
      });
    });
  }

  searchInput.addEventListener('input', renderNews);

  try {
    const res = await HTI.fetchJSON('/api/news');
    allNews = res.data || [];
    renderNews();
  } catch (err) {
    grid.innerHTML = `<div class="col-12">${HTI.errorAlert(err.message)}</div>`;
  }
});
