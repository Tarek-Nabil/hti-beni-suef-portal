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
const { requireRoles } = require('../middleware/auth');
const canReadStudents = requireRoles('admin', 'dean', 'student_affairs', 'finance', 'control', 'operations');
const canManageStudents = requireRoles('admin', 'student_affairs');
const {
  requireString,
  requireEmail,
  requireDate,
  requirePositiveInt,
  optionalPositiveId,
  escapeLike
} = require('../utils/validators');

router.get('/', canReadStudents, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const request = pool.request();
  const filters = [];

  if (req.query.deptId !== undefined && String(req.query.deptId).trim() !== '') {
    const deptId = parseId(req.query.deptId);
    if (!deptId) {
      return res.status(400).json({ success: false, message: 'معرف القسم غير صالح.' });
    }
    request.input('deptId', sql.Int, deptId);
    filters.push('s.Dept_ID = @deptId');
  }

  if (req.query.q && typeof req.query.q === 'string' && req.query.q.trim()) {
    const safeQ = escapeLike(req.query.q.trim().slice(0, 100));
    request.input('q', sql.NVarChar(150), `%${safeQ}%`);
    filters.push("(s.Name LIKE @q ESCAPE '\\' OR s.Email LIKE @q ESCAPE '\\' OR d.Dept_Name LIKE @q ESCAPE '\\')");
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const result = await request.query(`
    SELECT
      s.Student_ID,
      s.Name,
      s.Email,
      s.Birth_Date,
      s.Dept_ID,
      s.Dean_ID,
      d.Dept_Name,
      dn.Name AS Dean_Name
    FROM dbo.Students s
    INNER JOIN dbo.Departments d ON d.Dept_ID = s.Dept_ID
    LEFT JOIN dbo.Dean dn ON dn.Dean_ID = s.Dean_ID
    ${whereClause}
    ORDER BY s.Student_ID DESC
  `);

  return res.json({ success: true, data: result.recordset });
}));

router.post('/', canManageStudents, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Name, 'اسم الطالب', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const emailCheck = requireEmail(req.body?.Email, 'البريد الإلكتروني', 150);
  if (emailCheck.error) return res.status(400).json({ success: false, message: emailCheck.error });

  const birthCheck = requireDate(req.body?.Birth_Date, 'تاريخ الميلاد');
  if (birthCheck.error) return res.status(400).json({ success: false, message: birthCheck.error });

  const deptCheck = requirePositiveInt(req.body?.Dept_ID, 'القسم العلمي');
  if (deptCheck.error) return res.status(400).json({ success: false, message: deptCheck.error });

  const deanCheck = optionalPositiveId(req.body?.Dean_ID, 'معرف العميد');
  if (deanCheck.error) return res.status(400).json({ success: false, message: deanCheck.error });

  try {
    const pool = await getPool();
    const deanId = deanCheck.value !== null ? deanCheck.value : await getDefaultDeanId();
    const result = await pool.request()
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Email', sql.NVarChar(150), emailCheck.value)
      .input('Birth_Date', sql.Date, birthCheck.value)
      .input('Dept_ID', sql.Int, deptCheck.value)
      .input('Dean_ID', sql.Int, deanId)
      .query(`
        INSERT INTO dbo.Students (Name, Email, Birth_Date, Dept_ID, Dean_ID)
        OUTPUT INSERTED.*
        VALUES (@Name, @Email, @Birth_Date, @Dept_ID, @Dean_ID)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة الطالب بنجاح.', data: result.recordset[0] });
  } catch (err) {
    if (err && (err.number === 2627 || err.number === 2601)) {
      return res.status(409).json({ success: false, message: 'البريد الإلكتروني مسجل لطالب آخر بالفعل.' });
    }
    return sendSqlError(res, err, 'القسم العلمي أو العميد المحدد غير موجود.');
  }
}));

router.put('/:id', canManageStudents, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الطالب غير صالح.' });

  const nameCheck = requireString(req.body?.Name, 'اسم الطالب', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const emailCheck = requireEmail(req.body?.Email, 'البريد الإلكتروني', 150);
  if (emailCheck.error) return res.status(400).json({ success: false, message: emailCheck.error });

  const birthCheck = requireDate(req.body?.Birth_Date, 'تاريخ الميلاد');
  if (birthCheck.error) return res.status(400).json({ success: false, message: birthCheck.error });

  const deptCheck = requirePositiveInt(req.body?.Dept_ID, 'القسم العلمي');
  if (deptCheck.error) return res.status(400).json({ success: false, message: deptCheck.error });

  const deanCheck = optionalPositiveId(req.body?.Dean_ID, 'معرف العميد');
  if (deanCheck.error) return res.status(400).json({ success: false, message: deanCheck.error });

  try {
    const pool = await getPool();
    const deanId = deanCheck.value !== null ? deanCheck.value : await getDefaultDeanId();
    const result = await pool.request()
      .input('Student_ID', sql.Int, id)
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Email', sql.NVarChar(150), emailCheck.value)
      .input('Birth_Date', sql.Date, birthCheck.value)
      .input('Dept_ID', sql.Int, deptCheck.value)
      .input('Dean_ID', sql.Int, deanId)
      .query(`
        UPDATE dbo.Students
        SET Name = @Name,
            Email = @Email,
            Birth_Date = @Birth_Date,
            Dept_ID = @Dept_ID,
            Dean_ID = @Dean_ID
        OUTPUT INSERTED.*
        WHERE Student_ID = @Student_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'الطالب غير موجود.' });
    }
    return res.json({ success: true, message: 'تم تحديث بيانات الطالب بنجاح.', data: result.recordset[0] });
  } catch (err) {
    if (err && (err.number === 2627 || err.number === 2601)) {
      return res.status(409).json({ success: false, message: 'البريد الإلكتروني مسجل لطالب آخر بالفعل.' });
    }
    return sendSqlError(res, err, 'القسم العلمي أو العميد المحدد غير موجود.');
  }
}));

router.delete('/:id', canManageStudents, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الطالب غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Student_ID', sql.Int, id)
      .query('DELETE FROM dbo.Students WHERE Student_ID = @Student_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'الطالب غير موجود.' });
    }
    return res.json({ success: true, message: 'تم حذف الطالب بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن حذف الطالب لوجود سجلات حضور أو نتائج امتحانات أو مدفوعات مرتبطة به.');
  }
}));

module.exports = router;
