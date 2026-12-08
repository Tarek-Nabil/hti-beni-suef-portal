/* About Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const [instRes, statsRes] = await Promise.all([
      HTI.fetchJSON('/api/institute'),
      HTI.fetchJSON('/api/stats')
    ]);

    const { institute, dean, facilities } = instRes.data;
    if (institute) {
      document.getElementById('about-inst-name').textContent = institute.Name;
      document.getElementById('about-inst-address').textContent = HTI.formatText(institute.Address);
      document.getElementById('about-inst-phone').textContent = HTI.formatText(institute.Phone, 'غير مسجل');
    }
    if (dean) {
      document.getElementById('about-dean-name').textContent = dean.Name;
      const isPlaceholderEmail = dean.Email && dean.Email.includes('invalid.example');
      document.getElementById('about-dean-email').textContent = isPlaceholderEmail ? 'بانتظار التحديث الرسمي' : HTI.formatText(dean.Email);
    } else {
      document.getElementById('about-dean-name').textContent = 'غير محدد';
      document.getElementById('about-dean-email').textContent = 'غير محدد';
    }

    const c = statsRes.data?.counts || {};
    const statCards = [
      { label: 'الأقسام العلمية', value: c.departments ?? 0, icon: 'fa-sitemap', cls: 'hti-icon-green' },
      { label: 'أعضاء هيئة التدريس', value: c.teachingStaff ?? 0, icon: 'fa-chalkboard-user', cls: 'hti-icon-orange' },
      { label: 'الإدارات والمكاتب', value: c.offices ?? 0, icon: 'fa-building-user', cls: 'hti-icon-charcoal' },
      { label: 'القاعات والمعامل', value: c.classrooms ?? 0, icon: 'fa-door-open', cls: 'hti-icon-green' },
      { label: 'السعة الاستيعابية الإجمالية', value: c.totalCapacity ?? 0, icon: 'fa-users', cls: 'hti-icon-orange' },
      { label: 'الموظفون الإداريون', value: c.adminStaff ?? 0, icon: 'fa-user-tie', cls: 'hti-icon-charcoal' }
    ];

    document.getElementById('about-stats-grid').innerHTML = statCards
      .map(
        (s) => `
        <div class="col-6 col-md-4 col-lg-2">
          <div class="hti-card p-3 text-center">
            <div class="hti-icon-box ${s.cls} mx-auto mb-2"><i class="fa-solid ${s.icon}"></i></div>
            <div class="fs-4 fw-black" style="color: var(--hti-green-dark);">${s.value}</div>
            <div class="small text-muted fw-semibold">${s.label}</div>
          </div>
        </div>
      `
      )
      .join('');

    // Render any recorded campus facilities (Library, Medical_Clinic, Cafeteria, IT_Office, Control_Office, Student_Affairs)
    const facilityItems = [];
    (facilities?.libraries || []).forEach((l) => facilityItems.push({ title: l.Name, type: 'المكتبة', info: `${l.Location} • ${l.Opening_Hours}`, icon: 'fa-book' }));
    (facilities?.clinics || []).forEach((cl) => facilityItems.push({ title: `العيادة الطبية (${cl.Doctor_Name})`, type: 'الرعاية الطبية', info: `${cl.Location} • ${cl.Working_Hours}`, icon: 'fa-kit-medical' }));
    (facilities?.cafeterias || []).forEach((cf) => facilityItems.push({ title: cf.Name, type: 'الكافيتريا', info: `${cf.Location} • ${cf.Opening_Hours}`, icon: 'fa-mug-hot' }));
    (facilities?.itOffices || []).forEach((it) => facilityItems.push({ title: it.Office_Name, type: 'تكنولوجيا المعلومات', info: `${it.Location} • المسؤول: ${it.Manager}`, icon: 'fa-server' }));
    (facilities?.controlOffices || []).forEach((co) => facilityItems.push({ title: co.Office_Name, type: 'الكنترول', info: `${co.Location} • المدير: ${co.Manager}`, icon: 'fa-clipboard-check' }));
    (facilities?.studentAffairs || []).forEach((sa) => facilityItems.push({ title: sa.Office_Name, type: 'رعاية الطلاب', info: `المدير: ${sa.Manager}`, icon: 'fa-user-graduate' }));

    if (facilityItems.length > 0) {
      document.getElementById('about-facilities-section').style.display = 'block';
      document.getElementById('about-facilities-grid').innerHTML = facilityItems
        .map(
          (f) => `
          <div class="col-md-6 col-lg-4">
            <div class="hti-card p-4">
              <div class="d-flex align-items-center gap-3 mb-2">
                <div class="hti-icon-box hti-icon-green"><i class="fa-solid ${f.icon}"></i></div>
                <div>
                  <span class="hti-badge-orange">${HTI.escapeHtml(f.type)}</span>
                  <h5 class="fw-bold mt-1 mb-0">${HTI.escapeHtml(f.title)}</h5>
                </div>
              </div>
              <p class="small text-muted mb-0">${HTI.escapeHtml(f.info)}</p>
            </div>
          </div>
        `
        )
        .join('');
    }
  } catch (err) {
    document.getElementById('about-stats-grid').innerHTML = `<div class="col-12">${HTI.errorAlert(err.message)}</div>`;
  }
});
