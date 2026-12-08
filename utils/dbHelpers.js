const { getPool, sql } = require('../config/db');

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

function parseId(raw) {
  const id = Number.parseInt(raw, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function sendSqlError(res, err, conflictMessage) {
  if (err && (err.number === 547 || (err.message && err.message.includes('REFERENCE constraint')))) {
    return res.status(409).json({
      success: false,
      message: conflictMessage || 'لا يمكن الحذف لوجود سجلات مرتبطة بهذا العنصر في قاعدة البيانات.'
    });
  }
  if (err && (err.number === 2627 || err.number === 2601)) {
    return res.status(409).json({
      success: false,
      message: 'يوجد سجل مطابق مسجل مسبقاً (قيمة مكررة غير مسموح بها).'
    });
  }
  console.error('SQL Error:', err);
  return res.status(500).json({
    success: false,
    message: 'حدث خطأ أثناء الاتصال بقاعدة البيانات.'
  });
}

async function getDefaultInstituteId() {
  const pool = await getPool();
  const result = await pool.request().query('SELECT TOP (1) Institute_ID FROM dbo.Institute ORDER BY Institute_ID ASC');
  return result.recordset[0]?.Institute_ID || null;
}

async function getDefaultDeanId() {
  const pool = await getPool();
  const result = await pool.request().query('SELECT TOP (1) Dean_ID FROM dbo.Dean ORDER BY Dean_ID ASC');
  return result.recordset[0]?.Dean_ID || null;
}

module.exports = {
  sql,
  getPool,
  asyncHandler,
  parseId,
  sendSqlError,
  getDefaultInstituteId,
  getDefaultDeanId
};
