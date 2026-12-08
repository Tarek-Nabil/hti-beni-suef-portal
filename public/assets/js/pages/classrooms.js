/* Classrooms, Lecture Halls & Labs Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.getElementById('classrooms-grid');
  const summaryStrip = document.getElementById('rooms-summary-strip');
  const searchInput = document.getElementById('room-search');
  const pills = document.querySelectorAll('#room-filter-pills .hti-filter-btn');

  let allRooms = [];
  let activeFilter = 'all';

  function renderSummary() {
    const groups = { hall: 0, room: 0, studio: 0, lab: 0 };
    let totalCapacity = 0;
    allRooms.forEach((r) => {
      const cat = HTI.classifyRoom(r.Room_Name);
      if (groups[cat.key] !== undefined) groups[cat.key] += 1;
      totalCapacity += Number(r.Capacity || 0);
    });

    const items = [
      { label: 'إجمالي المرافق', value: allRooms.length, icon: 'fa-building-columns', cls: 'hti-icon-green' },
      { label: 'السعة الاستيعابية الكلية', value: totalCapacity, icon: 'fa-users', cls: 'hti-icon-orange' },
      { label: 'المدرجات', value: groups.hall, icon: 'fa-landmark', cls: 'hti-icon-green' },
      { label: 'القاعات والمعامل والصالات', value: groups.room + groups.lab + groups.studio, icon: 'fa-flask', cls: 'hti-icon-charcoal' }
    ];

    summaryStrip.innerHTML = items
      .map(
        (it) => `
        <div class="col-6 col-lg-3">
          <div class="hti-kpi-card">
            <div class="hti-icon-box ${it.cls}"><i class="fa-solid ${it.icon}"></i></div>
            <div>
              <div class="hti-kpi-value">${it.value}</div>
              <div class="hti-kpi-label">${it.label}</div>
            </div>
          </div>
        </div>
      `
      )
      .join('');
  }

  function renderRooms() {
    const q = searchInput.value.trim().toLowerCase();
    const filtered = allRooms.filter((r) => {
      const cat = HTI.classifyRoom(r.Room_Name);
      const matchFilter = activeFilter === 'all' || cat.key === activeFilter;
      const matchSearch =
        !q ||
        r.Room_Name.toLowerCase().includes(q) ||
        (r.Building || '').toLowerCase().includes(q);
      return matchFilter && matchSearch;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="col-12">${HTI.emptyState('fa-door-open', 'لا توجد قاعات مطابقة', 'جرّب اختيار تصنيف آخر أو تغيير عبارة البحث.')}</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((r) => {
        const cat = HTI.classifyRoom(r.Room_Name);
        return `
          <div class="col-sm-6 col-lg-4">
            <div class="hti-card p-4">
              <div class="d-flex justify-content-between align-items-start mb-3">
                <div class="hti-icon-box ${cat.key === 'lab' ? 'hti-icon-orange' : 'hti-icon-green'}">
                  <i class="fa-solid ${cat.icon}"></i>
                </div>
                <span class="${cat.badge}">${cat.label}</span>
              </div>
              <h5 class="fw-bold mb-2">${HTI.escapeHtml(r.Room_Name)}</h5>
              <div class="d-flex justify-content-between text-muted small pt-2 border-top">
                <span class="d-inline-flex align-items-center gap-1"><i class="fa-solid fa-building"></i><span>${HTI.escapeHtml(HTI.formatText(r.Building))}</span></span>
                <span class="d-inline-flex align-items-center gap-1"><i class="fa-solid fa-users text-success"></i><span>السعة: <strong class="text-dark">${r.Capacity}</strong></span></span>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  pills.forEach((btn) => {
    btn.addEventListener('click', () => {
      pills.forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter;
      renderRooms();
    });
  });

  searchInput.addEventListener('input', renderRooms);

  try {
    const res = await HTI.fetchJSON('/api/classrooms');
    allRooms = res.data || [];
    renderSummary();
    renderRooms();
  } catch (err) {
    grid.innerHTML = `<div class="col-12">${HTI.errorAlert(err.message)}</div>`;
  }
});
