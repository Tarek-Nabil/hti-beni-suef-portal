/* Contact Page Controller */
document.addEventListener('DOMContentLoaded', async () => {
  try {
    const [instRes, officesRes, staffRes] = await Promise.all([
      HTI.fetchJSON('/api/institute'),
      HTI.fetchJSON('/api/offices'),
      HTI.fetchJSON('/api/admin-staff')
    ]);

    const { institute, dean, website } = instRes.data;
    document.getElementById('contact-address').textContent = institute ? HTI.formatText(institute.Address) : 'غير مسجل';
    document.getElementById('contact-phone').textContent = institute?.Phone ? `هاتف المعهد: ${institute.Phone}` : 'هاتف المعهد: غير مسجل حالياً';
    document.getElementById('contact-dean-phone').textContent = dean?.Phone ? `مكتب العميد: ${dean.Phone}` : '';

    const isPlaceholderEmail = dean?.Email && dean.Email.includes('invalid.example');
    document.getElementById('contact-dean-email').textContent =
      dean?.Email && !isPlaceholderEmail ? `البريد الرسمي للعمادة: ${dean.Email}` : 'البريد الرسمي للعمادة: بانتظار التحديث من الإدارة';

    document.getElementById('contact-website-info').textContent = website
      ? `الموقع الإلكتروني: ${website.URL}${website.Admin_Contact ? ` • مسؤول الموقع: ${website.Admin_Contact}` : ''}`
      : '';

    const offices = officesRes.data || [];
    const staff = staffRes.data || [];
    const tbody = document.getElementById('contact-offices-tbody');

    if (offices.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-muted">لا توجد مكاتب إدارية مسجلة.</td></tr>';
      return;
    }

    tbody.innerHTML = offices
      .map((o) => {
        const assigned = staff.filter((s) => s.Office_ID === o.Office_ID).map((s) => s.Name);
        return `
          <tr>
            <td class="fw-bold">${HTI.escapeHtml(o.Office_Name)}</td>
            <td>${o.Floor && Number(o.Floor) > 0 ? `الدور ${o.Floor}` : 'غير محدد'}</td>
            <td>${HTI.escapeHtml(HTI.formatText(o.Phone, 'غير مسجل'))}</td>
            <td>${assigned.length ? HTI.escapeHtml(assigned.join('، ')) : '<span class="text-muted">غير محدد</span>'}</td>
          </tr>
        `;
      })
      .join('');
  } catch (err) {
    document.getElementById('contact-offices-tbody').innerHTML = `<tr><td colspan="4">${HTI.errorAlert(err.message)}</td></tr>`;
  }
});
