/* Shared Portal Shell, Auth Gate, Modal & Toast Controller */

window.HTIPortal = {
  init({ allowedRoles, portalTitle, onReady }) {
    const loginScreen = document.getElementById('portal-login-screen');
    const appShell = document.getElementById('portal-app-shell');
    const loginForm = document.getElementById('portal-login-form');
    const loginError = document.getElementById('portal-login-error');
    const userBadge = document.getElementById('portal-user-badge');
    const toastArea = document.getElementById('portal-toast-area');

    const crudModalEl = document.getElementById('portalCrudModal');
    const crudModal = new bootstrap.Modal(crudModalEl);
    const crudForm = document.getElementById('portalCrudForm');
    let activeSubmit = null;

    function showToast(message, type = 'success') {
      if (type === 'danger' && message && message.includes('غير مصرح')) {
        showLogin(message);
        return;
      }
      const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
      const cls = type === 'success' ? 'alert-success' : 'alert-danger';
      toastArea.innerHTML = `
        <div class="alert ${cls} alert-dismissible fade show d-flex align-items-center gap-2 rounded-3 shadow-sm" role="alert">
          <i class="fa-solid ${icon}"></i>
          <span>${HTI.escapeHtml(message)}</span>
          <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="إغلاق"></button>
        </div>
      `;
    }

    function showLogin(msg = '') {
      appShell.classList.add('d-none');
      loginScreen.classList.remove('d-none');
      loginScreen.classList.add('d-flex');
      loginError.innerHTML = msg ? HTI.errorAlert(msg) : '';
    }

    const ROLE_PORTAL_URLS = {
      admin: '/admin/index.html',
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

    function showApp(user) {
      if (user.role !== 'admin' && !allowedRoles.includes(user.role)) {
        const myUrl = ROLE_PORTAL_URLS[user.role] || '/portals/';
        showLogin(`حسابك (${user.roleLabel || user.role}) غير مخول لدخول ${portalTitle}.`);
        loginError.innerHTML += `<div class="mt-2 d-flex gap-2"><a href="${myUrl}" class="btn btn-sm btn-hti-outline">الانتقال إلى بوابتك</a></div>`;
        return false;
      }
      loginScreen.classList.remove('d-flex');
      loginScreen.classList.add('d-none');
      appShell.classList.remove('d-none');
      if (userBadge) {
        userBadge.textContent = `${user.roleLabel || user.role}: ${user.username}`;
      }
      const adminLink = document.getElementById('portal-back-admin');
      if (adminLink && user.role !== 'admin') {
        adminLink.classList.add('d-none');
      }
      return true;
    }

    function openModal(title, bodyHtml, onSubmit) {
      document.getElementById('portalModalTitle').textContent = title;
      document.getElementById('portalModalBody').innerHTML = bodyHtml;
      activeSubmit = onSubmit;
      crudModal.show();
    }

    crudForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!activeSubmit) return;
      try {
        await activeSubmit(crudForm);
        crudModal.hide();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    // Sidebar mobile drawer & tabs
    const sidebar = document.getElementById('portal-sidebar');
    const backdrop = document.getElementById('portal-backdrop');
    const toggleBtn = document.getElementById('portal-sidebar-toggle');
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
    if (backdrop) backdrop.addEventListener('click', closeSidebar);

    document.querySelectorAll('.admin-nav-btn[data-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.admin-nav-btn[data-panel]').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.admin-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        const panel = document.getElementById(btn.dataset.panel);
        if (panel) panel.classList.add('active');
        document.getElementById('portal-page-title').textContent = btn.textContent.trim();
        closeSidebar();
      });
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginError.innerHTML = '';
      try {
        const res = await HTI.fetchJSON('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('portal-username').value,
            password: document.getElementById('portal-password').value
          })
        });
        document.getElementById('portal-password').value = '';
        if (showApp(res.data)) {
          await onReady(ctx);
        }
      } catch (err) {
        loginError.innerHTML = HTI.errorAlert(err.message);
      }
    });

    document.getElementById('portal-logout-btn').addEventListener('click', async () => {
      try {
        await HTI.fetchJSON('/api/auth/logout', { method: 'POST' });
      } catch {}
      showLogin();
    });

    const ctx = { showToast, openModal };

    document.getElementById('portal-refresh-btn').addEventListener('click', () => onReady(ctx));

    (async () => {
      try {
        const auth = await HTI.fetchJSON('/api/auth/me');
        if (showApp(auth.data)) {
          await onReady(ctx);
        }
      } catch {
        showLogin();
      }
    })();

    return ctx;
  }
};
