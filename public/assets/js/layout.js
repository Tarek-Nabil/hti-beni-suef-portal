/* Shared Header, Navigation, and Footer Renderer (Public Pages) */

(function () {
  const NAV_ITEMS = [
    { href: 'index.html', label: 'الرئيسية', id: 'home' },
    { href: 'about.html', label: 'عن المعهد', id: 'about' },
    { href: 'departments.html', label: 'الأقسام العلمية', id: 'departments' },
    { href: 'teaching-staff.html', label: 'هيئة التدريس', id: 'teaching-staff' },
    { href: 'administrations.html', label: 'الإدارات', id: 'administrations' },
    { href: 'classrooms.html', label: 'القاعات والمعامل', id: 'classrooms' },
    {
      label: 'الحياة الطلابية',
      id: 'more',
      children: [
        { href: 'activities.html', label: 'الأنشطة الطلابية', id: 'activities', icon: 'fa-users' },
        { href: 'competitions.html', label: 'المسابقات والفعاليات', id: 'competitions', icon: 'fa-trophy' },
        { href: 'news.html', label: 'الأخبار والإعلانات', id: 'news', icon: 'fa-newspaper' }
      ]
    },
    { href: 'contact.html', label: 'تواصل معنا', id: 'contact' }
  ];

  function renderHeader(activePage) {
    const headerHost = document.getElementById('hti-header');
    if (!headerHost) return;

    const navHtml = NAV_ITEMS.map((item) => {
      if (item.children) {
        const isGroupActive = item.children.some((c) => c.id === activePage);
        const childLinks = item.children
          .map(
            (child) => `
              <li>
                <a class="dropdown-item ${child.id === activePage ? 'active' : ''}" href="${child.href}">
                  <i class="fa-solid ${child.icon} text-muted"></i><span>${child.label}</span>
                </a>
              </li>
            `
          )
          .join('');
        return `
          <li class="nav-item dropdown">
            <a class="nav-link dropdown-toggle ${isGroupActive ? 'active' : ''}" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false">
              ${item.label}
            </a>
            <ul class="dropdown-menu dropdown-menu-end">${childLinks}</ul>
          </li>
        `;
      }
      return `
        <li class="nav-item">
          <a class="nav-link ${item.id === activePage ? 'active' : ''}" href="${item.href}">${item.label}</a>
        </li>
      `;
    }).join('');

    headerHost.innerHTML = `
      <div class="hti-topbar">
        <div class="container d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div class="d-flex align-items-center gap-3 min-width-0">
            <span class="d-inline-flex align-items-center gap-2 text-truncate"><i class="fa-solid fa-location-dot text-warning flex-shrink-0"></i> <span id="topbar-address" class="text-truncate">جاري التحميل...</span></span>
            <span class="d-none d-md-inline-flex align-items-center gap-2 text-nowrap" id="topbar-phone-wrap" style="display:none !important;">
              <i class="fa-solid fa-phone"></i> <span id="topbar-phone"></span>
            </span>
          </div>
          <div class="d-flex align-items-center gap-3 flex-shrink-0">
            <a href="/portals/" class="d-none d-sm-inline-flex"><i class="fa-solid fa-building-user"></i> <span>بوابات الإدارات</span></a>
            <a href="/admin/" class="fw-bold"><i class="fa-solid fa-sliders"></i> <span>لوحة التحكم</span></a>
          </div>
        </div>
      </div>

      <nav class="navbar navbar-expand-xl hti-navbar sticky-top" aria-label="التنقل الرئيسي">
        <div class="container">
          <a class="navbar-brand hti-brand" href="index.html">
            <div class="hti-brand-logo-wrap">
              <img src="assets/images/hti-logo.jpg" alt="شعار المعهد التكنولوجي العالي ببني سويف">
            </div>
            <div class="hti-brand-text">
              <span class="hti-brand-title" id="navbar-inst-name">المعهد التكنولوجي العالي ببني سويف</span>
              <span class="hti-brand-subtitle">HIGHER TECHNOLOGICAL INSTITUTE - BENI SUEF</span>
            </div>
          </a>

          <button class="navbar-toggler border-0 shadow-none" type="button" data-bs-toggle="collapse" data-bs-target="#htiMainNav" aria-controls="htiMainNav" aria-expanded="false" aria-label="تبديل القائمة">
            <span class="navbar-toggler-icon"></span>
          </button>

          <div class="collapse navbar-collapse" id="htiMainNav">
            <ul class="navbar-nav me-auto mb-2 mb-xl-0 gap-1 align-items-xl-center">
              ${navHtml}
            </ul>
          </div>
        </div>
      </nav>
    `;

    window.addEventListener('scroll', () => {
      const nav = headerHost.querySelector('.hti-navbar');
      if (nav) nav.classList.toggle('scrolled', window.scrollY > 12);
    });
  }

  function renderFooter() {
    const footerHost = document.getElementById('hti-footer');
    if (!footerHost) return;

    footerHost.innerHTML = `
      <footer class="hti-footer">
        <div class="container">
          <div class="row g-4">
            <div class="col-lg-4">
              <div class="d-flex align-items-center gap-3 mb-3">
                <div class="hti-footer-logo">
                  <img src="assets/images/hti-logo.jpg" alt="شعار المعهد التكنولوجي العالي ببني سويف">
                </div>
                <div>
                  <h5 class="fw-bold text-white mb-1" id="footer-inst-name">المعهد التكنولوجي العالي ببني سويف</h5>
                  <span class="small text-white-50">Higher Technological Institute - Beni Suef</span>
                </div>
              </div>
              <p class="small text-white-50 mb-2" id="footer-address"></p>
              <p class="small text-white-50 mb-0" id="footer-phone"></p>
            </div>

            <div class="col-6 col-md-4 col-lg-2">
              <h6>روابط سريعة</h6>
              <ul class="hti-footer-links">
                <li><a href="index.html">الصفحة الرئيسية</a></li>
                <li><a href="about.html">عن المعهد</a></li>
                <li><a href="departments.html">الأقسام العلمية</a></li>
                <li><a href="teaching-staff.html">أعضاء هيئة التدريس</a></li>
                <li><a href="contact.html">تواصل معنا</a></li>
              </ul>
            </div>

            <div class="col-6 col-md-4 col-lg-3">
              <h6>الحياة الأكاديمية</h6>
              <ul class="hti-footer-links">
                <li><a href="administrations.html">الإدارات المختلفة</a></li>
                <li><a href="classrooms.html">القاعات والمدرجات والمعامل</a></li>
                <li><a href="activities.html">الأنشطة الطلابية</a></li>
                <li><a href="competitions.html">المسابقات والفعاليات</a></li>
                <li><a href="news.html">الأخبار والإعلانات</a></li>
              </ul>
            </div>

            <div class="col-md-4 col-lg-3">
              <h6>الإدارة والنظام</h6>
              <p class="small text-white-50 mb-3">بوابة إدارة المحتوى والأقسام وهيئة التدريس والقاعات المرتبطة بقاعدة البيانات الرسمية للمعهد.</p>
              <a href="/admin/" class="btn btn-hti-accent btn-sm">
                <i class="fa-solid fa-gauge-high ms-1"></i> دخول لوحة التحكم
              </a>
            </div>
          </div>

          <div class="hti-footer-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span>© <span id="footer-year"></span> المعهد التكنولوجي العالي ببني سويف. جميع الحقوق محفوظة.</span>
            <span>نظام متصل مباشرة بقاعدة بيانات المعهد الرسمية</span>
          </div>
        </div>
      </footer>
    `;

    const yearEl = document.getElementById('footer-year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  }

  async function hydrateInstituteIdentity() {
    try {
      const res = await HTI.fetchJSON('/api/institute');
      const inst = res.data?.institute;
      if (!inst) return;
      const nameEl = document.getElementById('navbar-inst-name');
      const footerNameEl = document.getElementById('footer-inst-name');
      const topAddrEl = document.getElementById('topbar-address');
      const footAddrEl = document.getElementById('footer-address');
      const topPhoneWrap = document.getElementById('topbar-phone-wrap');
      const topPhoneEl = document.getElementById('topbar-phone');
      const footPhoneEl = document.getElementById('footer-phone');

      if (nameEl) nameEl.textContent = inst.Name;
      if (footerNameEl) footerNameEl.textContent = inst.Name;
      if (topAddrEl && inst.Address) topAddrEl.textContent = inst.Address;
      if (footAddrEl && inst.Address) {
        footAddrEl.innerHTML = `<span class="d-inline-flex align-items-start gap-2"><i class="fa-solid fa-location-dot text-warning mt-1"></i><span>${HTI.escapeHtml(inst.Address)}</span></span>`;
      }
      if (inst.Phone) {
        if (topPhoneWrap && topPhoneEl) {
          topPhoneWrap.style.removeProperty('display');
          topPhoneEl.textContent = inst.Phone;
        }
        if (footPhoneEl) {
          footPhoneEl.innerHTML = `<span class="d-inline-flex align-items-center gap-2"><i class="fa-solid fa-phone text-warning"></i><span>${HTI.escapeHtml(inst.Phone)}</span></span>`;
        }
      }
      window.__HTI_INSTITUTE_CACHE = res.data;
      document.dispatchEvent(new CustomEvent('hti:institute-loaded', { detail: res.data }));
    } catch (err) {
      console.warn('Could not load institute metadata:', err.message);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const activePage = document.body.dataset.page || 'home';
    renderHeader(activePage);
    renderFooter();
    hydrateInstituteIdentity();
  });
})();
