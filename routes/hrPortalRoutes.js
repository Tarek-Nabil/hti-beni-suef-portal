const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const {
  requireString,
  requireDate,
  requirePositiveInt,
  requireDecimal
} = require('../utils/validators');

const canAccessHR = requireRoles('admin', 'hr');

function parseTimeStr(val, label, required = false) {
  if (val === null || val === undefined || String(val).trim() === '') {
    if (required) return { error: `حقل "${label}" مطلوب.` };
    return { value: null };
  }
  const str = String(val).trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(str);
  if (!match) return { error: `صيغة "${label}" غير صحيحة (HH:MM).` };
  return { value: `${match[1]}:${match[2]}:${match[3] || '00'}` };
}

router.get('/overview', canAccessHR, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const [summaryRes, hrRes, attRes] = await Promise.all([
    pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.HR) AS hrCount,
        (SELECT ISNULL(SUM(CAST(Salary AS DECIMAL(18,2))), 0) FROM dbo.HR) AS totalSalaries,
        (SELECT COUNT(*) FROM dbo.Staff_Attendance) AS attendanceCount,
        (SELECT COUNT(*) FROM dbo.Teaching_Staff) AS teachersCount,
        (SELECT COUNT(*) FROM dbo.Administrative_Staff) AS adminsCount
    `),
    pool.request().query('SELECT HR_ID, Employee_Name, Position, Salary FROM dbo.HR ORDER BY HR_ID DESC'),
    pool.request().query(`
      SELECT
        sa.StaffAtt_ID, sa.Date,
        CONVERT(VARCHAR(5), sa.Check_In, 108) AS Check_In,
        CONVERT(VARCHAR(5), sa.Check_Out, 108) AS Check_Out,
        sa.HR_ID, sa.Teacher_ID, sa.Admin_ID,
        h.Employee_Name AS HR_Name,
        t.Name AS Teacher_Name,
        a.Name AS Admin_Name
      FROM dbo.Staff_Attendance sa
      INNER JOIN dbo.HR h ON h.HR_ID = sa.HR_ID
      LEFT JOIN dbo.Teaching_Staff t ON t.Teacher_ID = sa.Teacher_ID
      LEFT JOIN dbo.Administrative_Staff a ON a.Admin_ID = sa.Admin_ID
      ORDER BY sa.Date DESC, sa.StaffAtt_ID DESC
    `)
  ]);

  res.json({
    success: true,
    data: {
      summary: summaryRes.recordset[0],
      hrRecords: hrRes.recordset,
      attendance: attRes.recordset
    }
  });
}));

router.post('/records', canAccessHR, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Employee_Name, 'اسم الموظف', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const posCheck = requireString(req.body?.Position, 'الوظيفة', 100);
  if (posCheck.error) return res.status(400).json({ success: false, message: posCheck.error });

  const salaryCheck = requireDecimal(req.body?.Salary, 'الراتب', { min: 0, max: 99999999.99 });
  if (salaryCheck.error) return res.status(400).json({ success: false, message: salaryCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Employee_Name', sql.NVarChar(150), nameCheck.value)
      .input('Position', sql.NVarChar(100), posCheck.value)
      .input('Salary', sql.Decimal(10, 2), salaryCheck.value)
      .query(`
        INSERT INTO dbo.HR (Employee_Name, Position, Salary)
        OUTPUT INSERTED.*
        VALUES (@Employee_Name, @Position, @Salary)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة سجل الموارد البشرية بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.put('/records/:id', canAccessHR, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف السجل غير صالح.' });

  const nameCheck = requireString(req.body?.Employee_Name, 'اسم الموظف', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const posCheck = requireString(req.body?.Position, 'الوظيفة', 100);
  if (posCheck.error) return res.status(400).json({ success: false, message: posCheck.error });

  const salaryCheck = requireDecimal(req.body?.Salary, 'الراتب', { min: 0, max: 99999999.99 });
  if (salaryCheck.error) return res.status(400).json({ success: false, message: salaryCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('HR_ID', sql.Int, id)
      .input('Employee_Name', sql.NVarChar(150), nameCheck.value)
      .input('Position', sql.NVarChar(100), posCheck.value)
      .input('Salary', sql.Decimal(10, 2), salaryCheck.value)
      .query(`
        UPDATE dbo.HR
        SET Employee_Name = @Employee_Name, Position = @Position, Salary = @Salary
        OUTPUT INSERTED.*
        WHERE HR_ID = @HR_ID
      `);
    if (result.recordset.length === 0) return res.status(404).json({ success: false, message: 'السجل غير موجود.' });
    return res.json({ success: true, message: 'تم تحديث السجل بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/records/:id', canAccessHR, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف السجل غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.HR WHERE HR_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'السجل غير موجود.' });
    return res.json({ success: true, message: 'تم حذف السجل بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن الحذف لوجود سجلات حضور مرتبطة بهذا السجل.');
  }
}));

/* Staff Attendance (respects CK_Staff_Attendance_1 & CK_Staff_Attendance_Person) */
router.post('/attendance', canAccessHR, asyncHandler(async (req, res) => {
  const dateCheck = requireDate(req.body?.Date, 'التاريخ');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const inCheck = parseTimeStr(req.body?.Check_In, 'وقت الحضور', true);
  if (inCheck.error) return res.status(400).json({ success: false, message: inCheck.error });

  const outCheck = parseTimeStr(req.body?.Check_Out, 'وقت الانصراف', false);
  if (outCheck.error) return res.status(400).json({ success: false, message: outCheck.error });

  if (outCheck.value && outCheck.value <= inCheck.value) {
    return res.status(400).json({ success: false, message: 'وقت الانصراف يجب أن يكون بعد وقت الحضور.' });
  }

  const hrCheck = requirePositiveInt(req.body?.HR_ID, 'مسؤول الموارد البشرية');
  if (hrCheck.error) return res.status(400).json({ success: false, message: hrCheck.error });

  const personType = req.body?.personType;
  const personIdCheck = requirePositiveInt(req.body?.personId, 'الموظف / عضو التدريس');
  if (personIdCheck.error) return res.status(400).json({ success: false, message: personIdCheck.error });

  if (personType !== 'teacher' && personType !== 'admin') {
    return res.status(400).json({ success: false, message: 'يجب تحديد نوع الموظف (هيئة تدريس أو إداري).' });
  }

  const teacherId = personType === 'teacher' ? personIdCheck.value : null;
  const adminId = personType === 'admin' ? personIdCheck.value : null;

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Date', sql.Date, dateCheck.value)
      .input('Check_In', sql.VarChar(8), inCheck.value)
      .input('Check_Out', sql.VarChar(8), outCheck.value)
      .input('HR_ID', sql.Int, hrCheck.value)
      .input('Teacher_ID', sql.Int, teacherId)
      .input('Admin_ID', sql.Int, adminId)
      .query(`
        INSERT INTO dbo.Staff_Attendance (Date, Check_In, Check_Out, HR_ID, Teacher_ID, Admin_ID)
        OUTPUT INSERTED.StaffAtt_ID, INSERTED.Date
        VALUES (@Date, CAST(@Check_In AS time(7)), CASE WHEN @Check_Out IS NULL THEN NULL ELSE CAST(@Check_Out AS time(7)) END, @HR_ID, @Teacher_ID, @Admin_ID)
      `);
    return res.status(201).json({ success: true, message: 'تم تسجيل الحضور بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'المرجع المحدد غير موجود في قاعدة البيانات.');
  }
}));

router.delete('/attendance/:id', canAccessHR, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف السجل غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Staff_Attendance WHERE StaffAtt_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'سجل الحضور غير موجود.' });
    return res.json({ success: true, message: 'تم حذف سجل الحضور بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
