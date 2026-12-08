/* Home Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const [instRes, statsRes, deptsRes, newsRes, actRes, compRes] = await Promise.all([
      HTI.fetchJSON('/api/institute'),
      HTI.fetchJSON('/api/stats'),
      HTI.fetchJSON('/api/departments'),
      HTI.fetchJSON('/api/news'),
      HTI.fetchJSON('/api/activities'),
      HTI.fetchJSON('/api/competitions')
    ]);

    // Institute & Dean
    const inst = instRes.data?.institute;
    const dean = instRes.data?.dean;
    if (inst) {
      document.getElementById('hero-inst-name').textContent = inst.Name;
      document.getElementById('hero-inst-address').textContent = inst.Address;
    }
    document.getElementById('hero-dean-name').textContent = dean ? dean.Name : 'غير محدد';

    // KPIs
    const counts = statsRes.data?.counts || {};
    document.getElementById('kpi-departments').textContent = counts.departments ?? 0;
    document.getElementById('kpi-teaching').textContent = counts.teachingStaff ?? 0;
    document.getElementById('kpi-rooms').textContent = counts.classrooms ?? 0;
    document.getElementById('kpi-offices').textContent = counts.offices ?? 0;

    // Departments grid
    const depts = deptsRes.data || [];
    const deptsEl = document.getElementById('home-departments-grid');
    if (depts.length === 0) {
      deptsEl.innerHTML = `<div class="col-12">${HTI.emptyState('fa-sitemap', 'لا توجد أقسام مسجلة حالياً', 'يمكن إضافة الأقسام العلمية من لوحة التحكم.')}</div>`;
    } else {
      deptsEl.innerHTML = depts
        .map(
          (d, idx) => `
          <div class="col-md-6 col-lg-3">
            <div class="hti-card ${idx % 2 === 0 ? 'hti-card-accent-top' : 'hti-card-orange-top'} p-4 d-flex flex-column">
              <div class="hti-icon-box ${idx % 2 === 0 ? 'hti-icon-green' : 'hti-icon-orange'} mb-3">
                <i class="fa-solid fa-microchip"></i>
              </div>
              <h5 class="fw-bold mb-2">${HTI.escapeHtml(d.Dept_Name)}</h5>
              <p class="small text-muted mb-1 d-flex align-items-center gap-2">
                <i class="fa-solid fa-user-tie"></i>
                <span>رئيس القسم: <strong class="text-dark">${HTI.escapeHtml(HTI.formatText(d.Head_Name))}</strong></span>
              </p>
              <p class="small text-muted mb-3 d-flex align-items-center gap-2">
                <i class="fa-solid fa-building"></i>
                <span>المبنى: ${HTI.escapeHtml(HTI.formatText(d.Building))}</span>
              </p>
              <div class="mt-auto pt-3 border-top d-flex justify-content-between align-items-center">
                <span class="hti-badge-green">${d.Staff_Count} عضو تدريس</span>
                <a href="departments.html?deptId=${d.Dept_ID}" class="small fw-bold d-inline-flex align-items-center gap-1"><span>التفاصيل</span><i class="fa-solid fa-angle-left"></i></a>
              </div>
            </div>
          </div>
        `
        )
        .join('');
    }

    // Rooms summary
    const roomsByCat = statsRes.data?.roomsByCategory || [];
    const roomsEl = document.getElementById('home-rooms-summary');
    if (roomsByCat.length === 0) {
      roomsEl.innerHTML = `<div class="col-12">${HTI.emptyState('fa-door-open', 'لا توجد قاعات أو معامل مسجلة', 'لم يتم تسجيل مرافق تعليمية بعد.')}</div>`;
    } else {
      const iconMap = {
        'مدرجات': 'fa-landmark',
        'قاعات': 'fa-door-open',
        'صالات': 'fa-chalkboard',
        'معامل': 'fa-flask',
        'أخرى': 'fa-building'
      };
      roomsEl.innerHTML = roomsByCat
        .map(
          (item) => `
          <div class="col-6 col-lg-3">
            <div class="hti-card p-4 text-center">
              <div class="hti-icon-box hti-icon-green mx-auto mb-3">
                <i class="fa-solid ${iconMap[item.category] || 'fa-building'}"></i>
              </div>
              <h5 class="fw-bold mb-1">${HTI.escapeHtml(item.category)}</h5>
              <div class="fs-3 fw-black" style="color: var(--hti-orange);">${item.count}</div>
              <div class="small text-muted">السعة الإجمالية: <strong>${item.capacity}</strong> طالب</div>
            </div>
          </div>
        `
        )
        .join('');
    }

    // Latest News (up to 3)
    const news = (newsRes.data || []).slice(0, 3);
    const newsEl = document.getElementById('home-news-list');
    if (news.length === 0) {
      newsEl.innerHTML = HTI.emptyState('fa-newspaper', 'لا توجد أخبار منشورة حالياً', 'ستظهر الأخبار والإعلانات الرسمية هنا فور نشرها من لوحة التحكم.');
    } else {
      newsEl.innerHTML = news
        .map(
          (n) => `
          <div class="hti-card p-3 mb-3">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
              <h6 class="fw-bold mb-0">${HTI.escapeHtml(n.Title)}</h6>
              <span class="hti-badge-orange text-nowrap">${HTI.formatDate(n.Publish_Date)}</span>
            </div>
            <p class="small text-muted mb-2">${HTI.escapeHtml(n.Content.length > 140 ? `${n.Content.slice(0, 140)}...` : n.Content)}</p>
            <a href="news.html" class="small fw-bold d-inline-flex align-items-center gap-1"><span>اقرأ المزيد</span><i class="fa-solid fa-angle-left"></i></a>
          </div>
        `
        )
        .join('');
    }

    // Activities & Competitions (up to 4 combined)
    const acts = (actRes.data || []).slice(0, 2).map((a) => ({
      title: a.Activity_Name,
      date: a.Date,
      meta: a.Location,
      type: 'نشاط طلابي',
      href: 'activities.html',
      badge: 'hti-badge-green'
    }));
    const comps = (compRes.data || []).slice(0, 2).map((c) => ({
      title: c.Name,
      date: c.Date,
      meta: c.Prize ? `الجائزة: ${c.Prize}` : 'مسابقة طلابية',
      type: 'مسابقة',
      href: 'competitions.html',
      badge: 'hti-badge-orange'
    }));
    const events = [...acts, ...comps];
    const eventsEl = document.getElementById('home-events-list');

    if (events.length === 0) {
      eventsEl.innerHTML = HTI.emptyState('fa-trophy', 'لا توجد أنشطة أو مسابقات مسجلة حالياً', 'يمكن إضافة الأنشطة الطلابية والمسابقات من لوحة التحكم.');
    } else {
      eventsEl.innerHTML = events
        .map(
          (ev) => `
          <a href="${ev.href}" class="hti-card p-3 mb-3 d-block text-decoration-none text-reset">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="${ev.badge}">${ev.type}</span>
              <span class="small text-muted">${HTI.formatDate(ev.date)}</span>
            </div>
            <h6 class="fw-bold mb-1">${HTI.escapeHtml(ev.title)}</h6>
            <div class="small text-muted">${HTI.escapeHtml(ev.meta)}</div>
          </a>
        `
        )
        .join('');
    }
  } catch (err) {
    console.error(err);
    const deptsEl = document.getElementById('home-departments-grid');
    if (deptsEl) {
      deptsEl.innerHTML = `<div class="col-12">${HTI.errorAlert(err.message)}</div>`;
    }
    document.getElementById('hero-inst-address').textContent = 'تعذر تحميل البيانات من الخادم.';
    document.getElementById('hero-dean-name').textContent = 'غير متاح';
  }
});
