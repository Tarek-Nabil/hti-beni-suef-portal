/* Strict Schema-Aligned Input Validators (matching Database-i.sql) */

function requireString(val, label, maxLen) {
  if (typeof val !== 'string') {
    return { error: `حقل "${label}" مطلوب.` };
  }
  const trimmed = val.trim();
  if (!trimmed) {
    return { error: `حقل "${label}" لا يمكن أن يكون فارغاً.` };
  }
  if (maxLen && trimmed.length > maxLen) {
    return { error: `حقل "${label}" يجب ألا يتجاوز ${maxLen} حرفاً.` };
  }
  return { value: trimmed };
}

function optionalString(val, label, maxLen) {
  if (val === null || val === undefined || String(val).trim() === '') {
    return { value: null };
  }
  if (typeof val !== 'string') {
    return { error: `حقل "${label}" غير صالح.` };
  }
  const trimmed = val.trim();
  if (maxLen && trimmed.length > maxLen) {
    return { error: `حقل "${label}" يجب ألا يتجاوز ${maxLen} حرفاً.` };
  }
  return { value: trimmed };
}

function requireDate(val, label) {
  if (typeof val !== 'string') {
    return { error: `حقل "${label}" مطلوب بصيغة تاريخ صحيحة (YYYY-MM-DD).` };
  }
  const trimmed = val.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return { error: `صيغة "${label}" غير صحيحة. المطلوب YYYY-MM-DD.` };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() + 1 !== month ||
    d.getUTCDate() !== day
  ) {
    return { error: `تاريخ "${label}" غير صحيح.` };
  }
  return { value: trimmed };
}

function requirePositiveInt(val, label, max = 2147483647) {
  const str = String(val ?? '').trim();
  if (!/^\d+$/.test(str)) {
    return { error: `حقل "${label}" يجب أن يكون رقماً صحيحاً موجباً.` };
  }
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num <= 0 || num > max) {
    return { error: `قيمة "${label}" خارج النطاق المسموح.` };
  }
  return { value: num };
}

function optionalSmallInt(val, label, defaultVal = 0) {
  if (val === null || val === undefined || String(val).trim() === '') {
    return { value: defaultVal };
  }
  const str = String(val).trim();
  if (!/^-?\d+$/.test(str)) {
    return { error: `حقل "${label}" يجب أن يكون رقماً صحيحاً.` };
  }
  const num = Number(str);
  if (!Number.isInteger(num) || num < -32768 || num > 32767) {
    return { error: `قيمة "${label}" خارج نطاق SmallInt (-32768 إلى 32767).` };
  }
  return { value: num };
}

function optionalPositiveId(val, label) {
  if (val === null || val === undefined || String(val).trim() === '') {
    return { value: null };
  }
  return requirePositiveInt(val, label);
}

function requireEmail(val, label, maxLen = 150) {
  const res = requireString(val, label, maxLen);
  if (res.error) return res;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(res.value)) {
    return { error: `صيغة "${label}" غير صحيحة.` };
  }
  return res;
}

function escapeLike(val) {
  return String(val).replace(/[\\%_\[\]]/g, '\\$&');
}

function requireDecimal(val, label, { min = 0, exclusiveMin = false, max = 99999999.99 } = {}) {
  const str = String(val ?? '').trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(str)) {
    return { error: `حقل "${label}" يجب أن يكون رقماً عشرياً صالحاً (بحد أقصى منزلتين عشريتين).` };
  }
  const num = Number(str);
  if (!Number.isFinite(num) || (exclusiveMin ? num <= min : num < min) || num > max) {
    return { error: `قيمة "${label}" خارج النطاق المسموح (${exclusiveMin ? `أكبر من ${min}` : `من ${min}`} إلى ${max}).` };
  }
  return { value: num };
}

function requireTinyInt(val, label, min = 1, max = 255) {
  const str = String(val ?? '').trim();
  if (!/^\d+$/.test(str)) {
    return { error: `حقل "${label}" يجب أن يكون رقماً صحيحاً.` };
  }
  const num = Number(str);
  if (!Number.isInteger(num) || num < min || num > max) {
    return { error: `قيمة "${label}" يجب أن تكون بين ${min} و ${max}.` };
  }
  return { value: num };
}

function requireYear(val, label, min = 1980, max = 2100) {
  const str = String(val ?? '').trim();
  if (!/^\d{4}$/.test(str)) {
    return { error: `حقل "${label}" يجب أن يكون سنة من 4 أرقام.` };
  }
  const num = Number(str);
  if (num < min || num > max) {
    return { error: `قيمة "${label}" يجب أن تكون بين ${min} و ${max}.` };
  }
  return { value: num };
}

module.exports = {
  requireString,
  optionalString,
  requireDate,
  requirePositiveInt,
  optionalSmallInt,
  optionalPositiveId,
  requireEmail,
  escapeLike,
  requireDecimal,
  requireTinyInt,
  requireYear
};
