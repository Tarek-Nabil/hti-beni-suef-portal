const express = require('express');
const router = express.Router();
const {
  sql,
  getPool,
  asyncHandler,
  parseId,
  sendSqlError,
  getDefaultDeanId
} = require('../utils/dbHelpers');
const { requireAdmin } = require('../middleware/auth');
const {
  requireString,
  requireDate,
  requirePositiveInt,
  optionalPositiveId,
  escapeLike
} = require('../utils/validators');

router.get('/', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const request = pool.request();
  const filters = [];

  if (req.query.deptId !== undefined && String(req.query.deptId).trim() !== '') {
    const deptId = parseId(req.query.deptId);
    if (!deptId) {
      return res.status(400).json({ success: false, message: 'معرف القسم غير صالح.' });
    }
    request.input('deptId', sql.Int, deptId);
    filters.push('ts.Dept_ID = @deptId');
  }
  if (req.query.q && typeof req.query.q === 'string' && req.query.q.trim()) {
    const safeQ = escapeLike(req.query.q.trim().slice(0, 100));
    request.input('q', sql.NVarChar(150), `%${safeQ}%`);
    filters.push("(ts.Name LIKE @q ESCAPE '\\' OR ts.Specialization LIKE @q ESCAPE '\\' OR d.Dept_Name LIKE @q ESCAPE '\\')");
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const result = await request.query(`
    SELECT
      ts.Teacher_ID,
      ts.Name,
      ts.Specialization,
      ts.Hire_Date,
      ts.Dept_ID,
      ts.Dean_ID,
      d.Dept_Name,
      dn.Name AS Dean_Name
    FROM dbo.Teaching_Staff ts
    INNER JOIN dbo.Departments d ON d.Dept_ID = ts.Dept_ID
    LEFT JOIN dbo.Dean dn ON dn.Dean_ID = ts.Dean_ID
    ${whereClause}
    ORDER BY d.Dept_ID ASC, ts.Teacher_ID ASC
  `);

  return res.json({ success: true, data: result.recordset });
}));

router.post('/', requireAdmin, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Name, 'الاسم', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const specCheck = requireString(req.body?.Specialization, 'التخصص', 150);
  if (specCheck.error) return res.status(400).json({ success: false, message: specCheck.error });

  const dateCheck = requireDate(req.body?.Hire_Date, 'تاريخ التعيين');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const deptCheck = requirePositiveInt(req.body?.Dept_ID, 'القسم العلمي');
  if (deptCheck.error) return res.status(400).json({ success: false, message: deptCheck.error });

  const deanCheck = optionalPositiveId(req.body?.Dean_ID, 'معرف العميد');
  if (deanCheck.error) return res.status(400).json({ success: false, message: deanCheck.error });

  try {
    const pool = await getPool();
    const deanId = deanCheck.value !== null ? deanCheck.value : await getDefaultDeanId();
    const result = await pool.request()
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Specialization', sql.NVarChar(150), specCheck.value)
      .input('Hire_Date', sql.Date, dateCheck.value)
      .input('Dept_ID', sql.Int, deptCheck.value)
      .input('Dean_ID', sql.Int, deanId)
      .query(`
        INSERT INTO dbo.Teaching_Staff (Name, Specialization, Hire_Date, Dept_ID, Dean_ID)
        OUTPUT INSERTED.*
        VALUES (@Name, @Specialization, @Hire_Date, @Dept_ID, @Dean_ID)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة عضو هيئة التدريس بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'القسم العلمي أو العميد المحدد غير موجود.');
  }
}));

router.put('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف العضو غير صالح.' });

  const nameCheck = requireString(req.body?.Name, 'الاسم', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const specCheck = requireString(req.body?.Specialization, 'التخصص', 150);
  if (specCheck.error) return res.status(400).json({ success: false, message: specCheck.error });

  const dateCheck = requireDate(req.body?.Hire_Date, 'تاريخ التعيين');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const deptCheck = requirePositiveInt(req.body?.Dept_ID, 'القسم العلمي');
  if (deptCheck.error) return res.status(400).json({ success: false, message: deptCheck.error });

  const deanCheck = optionalPositiveId(req.body?.Dean_ID, 'معرف العميد');
  if (deanCheck.error) return res.status(400).json({ success: false, message: deanCheck.error });

  try {
    const pool = await getPool();
    const deanId = deanCheck.value !== null ? deanCheck.value : await getDefaultDeanId();
    const result = await pool.request()
      .input('Teacher_ID', sql.Int, id)
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Specialization', sql.NVarChar(150), specCheck.value)
      .input('Hire_Date', sql.Date, dateCheck.value)
      .input('Dept_ID', sql.Int, deptCheck.value)
      .input('Dean_ID', sql.Int, deanId)
      .query(`
        UPDATE dbo.Teaching_Staff
        SET Name = @Name,
            Specialization = @Specialization,
            Hire_Date = @Hire_Date,
            Dept_ID = @Dept_ID,
            Dean_ID = @Dean_ID
        OUTPUT INSERTED.*
        WHERE Teacher_ID = @Teacher_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'عضو هيئة التدريس غير موجود.' });
    }
    return res.json({ success: true, message: 'تم تحديث بيانات عضو هيئة التدريس بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'القسم العلمي أو العميد المحدد غير موجود.');
  }
}));

router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف العضو غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Teacher_ID', sql.Int, id)
      .query('DELETE FROM dbo.Teaching_Staff WHERE Teacher_ID = @Teacher_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'عضو هيئة التدريس غير موجود.' });
    }
    return res.json({ success: true, message: 'تم حذف عضو هيئة التدريس بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن الحذف لوجود سجلات مشاريع أو تقييمات أو حضور مرتبطة بهذا العضو.');
  }
}));

module.exports = router;
