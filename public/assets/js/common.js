/* Shared Frontend Helpers for HTI Beni Suef */

window.HTI = {
  async fetchJSON(url, options = {}) {
    const config = {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    };
    const response = await fetch(url, config);
    const payload = await response.json().catch(() => ({
      success: false,
      message: 'استجابة غير متوقعة من الخادم.'
    }));
    if (!response.ok || payload.success === false) {
      const err = new Error(payload.message || `خطأ في الخادم (${response.status})`);
      err.status = response.status;
      throw err;
    }
    return payload;
  },

  escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  formatDate(value) {
    if (!value) return 'غير محدد';
    const str = String(value).slice(0, 10);
    if (str === '1900-01-01') return 'غير محدد';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return str;
    return date.toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  },

  toInputDate(value) {
    if (!value) return '';
    return String(value).slice(0, 10);
  },

  formatText(value, fallback = 'غير محدد') {
    if (value === null || value === undefined || String(value).trim() === '') {
      return fallback;
    }
    return String(value);
  },

  classifyRoom(roomName = '') {
    if (roomName.includes('مدرج')) return { key: 'hall', label: 'مدرج دراسي', icon: 'fa-landmark', badge: 'hti-badge-green' };
    if (roomName.includes('معمل')) return { key: 'lab', label: 'معمل تقني', icon: 'fa-flask', badge: 'hti-badge-orange' };
    if (roomName.includes('صالة')) return { key: 'studio', label: 'صالة دراسية', icon: 'fa-chalkboard', badge: 'hti-badge-charcoal' };
    if (roomName.includes('قاعة')) return { key: 'room', label: 'قاعة تدريس', icon: 'fa-door-open', badge: 'hti-badge-green' };
    return { key: 'other', label: 'مرفق تعليمي', icon: 'fa-building', badge: 'hti-badge-charcoal' };
  },

  emptyState(icon, title, subtitle) {
    return `
      <div class="hti-empty-state">
        <i class="fa-solid ${icon} d-block"></i>
        <h5 class="fw-bold text-dark mb-2">${this.escapeHtml(title)}</h5>
        <p class="mb-0">${this.escapeHtml(subtitle)}</p>
      </div>
    `;
  },

  errorAlert(message) {
    return `
      <div class="alert alert-danger d-flex align-items-center gap-2 rounded-3" role="alert">
        <i class="fa-solid fa-circle-exclamation"></i>
        <span>${this.escapeHtml(message)}</span>
      </div>
    `;
  }
};
