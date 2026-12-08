const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const {
  requireString,
  requireDate,
  requirePositiveInt,
  optionalPositiveId,
  requireDecimal
} = require('../utils/validators');

const canAccessControl = requireRoles('admin', 'control');

router.get('/overview', canAccessControl, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const [summaryRes, officesRes, resultsRes, appealsRes, coursesRes] = await Promise.all([
    pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Control_Office) AS officesCount,
        (SELECT COUNT(*) FROM dbo.Exam_Results) AS resultsCount,
        (SELECT ISNULL(AVG(CAST(Grade AS FLOAT)), 0) FROM dbo.Exam_Results) AS avgGrade,
        (SELECT COUNT(*) FROM dbo.Grade_Appeals) AS appealsCount,
        (SELECT COUNT(*) FROM dbo.Grade_Appeals WHERE Status = N'Pending') AS pendingAppeals
    `),
    pool.request().query('SELECT Control_ID, Office_Name, Manager, Location FROM dbo.Control_Office ORDER BY Control_ID ASC'),
    pool.request().query(`
      SELECT
        r.Result_ID, r.Grade, r.Exam_Date, r.Status, r.Student_ID, r.Course_ID, r.Control_ID,
        s.Name AS Student_Name,
        c.Course_Name,
        co.Office_Name AS Control_Office_Name
      FROM dbo.Exam_Results r
      INNER JOIN dbo.Students s ON s.Student_ID = r.Student_ID
      INNER JOIN dbo.Courses c ON c.Course_ID = r.Course_ID
      LEFT JOIN dbo.Control_Office co ON co.Control_ID = r.Control_ID
      ORDER BY r.Exam_Date DESC, r.Result_ID DESC
    `),
    pool.request().query(`
      SELECT
        g.Appeal_ID, g.Reason, g.Submit_Date, g.Status, g.Result_ID, g.Student_ID,
        s.Name AS Student_Name,
        r.Grade,
        c.Course_Name
      FROM dbo.Grade_Appeals g
      INNER JOIN dbo.Students s ON s.Student_ID = g.Student_ID
      INNER JOIN dbo.Exam_Results r ON r.Result_ID = g.Result_ID
      INNER JOIN dbo.Courses c ON c.Course_ID = r.Course_ID
      ORDER BY g.Submit_Date DESC, g.Appeal_ID DESC
    `),
    pool.request().query('SELECT Course_ID, Course_Name FROM dbo.Courses ORDER BY Course_Name ASC')
  ]);

  res.json({
    success: true,
    data: {
      summary: summaryRes.recordset[0],
      offices: officesRes.recordset,
      results: resultsRes.recordset,
      appeals: appealsRes.recordset,
      courses: coursesRes.recordset
    }
  });
}));

/* Control Offices CRUD */
router.post('/offices', canAccessControl, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Office_Name, 'اسم لجنة / مكتب الكنترول', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const mgrCheck = requireString(req.body?.Manager, 'رئيس الكنترول', 150);
  if (mgrCheck.error) return res.status(400).json({ success: false, message: mgrCheck.error });

  const locCheck = requireString(req.body?.Location, 'المقر', 150);
  if (locCheck.error) return res.status(400).json({ success: false, message: locCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Office_Name', sql.NVarChar(150), nameCheck.value)
      .input('Manager', sql.NVarChar(150), mgrCheck.value)
      .input('Location', sql.NVarChar(150), locCheck.value)
      .query(`
        INSERT INTO dbo.Control_Office (Office_Name, Manager, Location)
        OUTPUT INSERTED.*
        VALUES (@Office_Name, @Manager, @Location)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة مكتب الكنترول بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/offices/:id', canAccessControl, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الكنترول غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Control_Office WHERE Control_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'مكتب الكنترول غير موجود.' });
    return res.json({ success: true, message: 'تم حذف مكتب الكنترول بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن الحذف لوجود نتائج امتحانات مرتبطة بهذا الكنترول.');
  }
}));

/* Exam Results CRUD */
router.post('/results', canAccessControl, asyncHandler(async (req, res) => {
  const gradeCheck = requireDecimal(req.body?.Grade, 'الدرجة', { min: 0, max: 100 });
  if (gradeCheck.error) return res.status(400).json({ success: false, message: gradeCheck.error });

  const dateCheck = requireDate(req.body?.Exam_Date, 'تاريخ الامتحان');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const statusCheck = requireString(req.body?.Status, 'حالة النتيجة', 30);
  if (statusCheck.error) return res.status(400).json({ success: false, message: statusCheck.error });

  const studentCheck = requirePositiveInt(req.body?.Student_ID, 'الطالب');
  if (studentCheck.error) return res.status(400).json({ success: false, message: studentCheck.error });

  const courseCheck = requirePositiveInt(req.body?.Course_ID, 'المقرر الدراسي');
  if (courseCheck.error) return res.status(400).json({ success: false, message: courseCheck.error });

  const ctrlCheck = optionalPositiveId(req.body?.Control_ID, 'مكتب الكنترول');
  if (ctrlCheck.error) return res.status(400).json({ success: false, message: ctrlCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Grade', sql.Decimal(5, 2), gradeCheck.value)
      .input('Exam_Date', sql.Date, dateCheck.value)
      .input('Status', sql.NVarChar(30), statusCheck.value)
      .input('Student_ID', sql.Int, studentCheck.value)
      .input('Course_ID', sql.Int, courseCheck.value)
      .input('Control_ID', sql.Int, ctrlCheck.value)
      .query(`
        INSERT INTO dbo.Exam_Results (Grade, Exam_Date, Status, Student_ID, Course_ID, Control_ID)
        OUTPUT INSERTED.*
        VALUES (@Grade, @Exam_Date, @Status, @Student_ID, @Course_ID, @Control_ID)
      `);
    return res.status(201).json({ success: true, message: 'تم رصد النتيجة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'الطالب أو المقرر أو الكنترول المحدد غير موجود.');
  }
}));

router.put('/results/:id', canAccessControl, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف النتيجة غير صالح.' });

  const gradeCheck = requireDecimal(req.body?.Grade, 'الدرجة', { min: 0, max: 100 });
  if (gradeCheck.error) return res.status(400).json({ success: false, message: gradeCheck.error });

  const dateCheck = requireDate(req.body?.Exam_Date, 'تاريخ الامتحان');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const statusCheck = requireString(req.body?.Status, 'حالة النتيجة', 30);
  if (statusCheck.error) return res.status(400).json({ success: false, message: statusCheck.error });

  const ctrlCheck = optionalPositiveId(req.body?.Control_ID, 'مكتب الكنترول');
  if (ctrlCheck.error) return res.status(400).json({ success: false, message: ctrlCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Result_ID', sql.Int, id)
      .input('Grade', sql.Decimal(5, 2), gradeCheck.value)
      .input('Exam_Date', sql.Date, dateCheck.value)
      .input('Status', sql.NVarChar(30), statusCheck.value)
      .input('Control_ID', sql.Int, ctrlCheck.value)
      .query(`
        UPDATE dbo.Exam_Results
        SET Grade = @Grade, Exam_Date = @Exam_Date, Status = @Status, Control_ID = @Control_ID
        OUTPUT INSERTED.*
        WHERE Result_ID = @Result_ID
      `);
    if (result.recordset.length === 0) return res.status(404).json({ success: false, message: 'النتيجة غير موجودة.' });
    return res.json({ success: true, message: 'تم تعديل النتيجة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/results/:id', canAccessControl, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف النتيجة غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Exam_Results WHERE Result_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'النتيجة غير موجودة.' });
    return res.json({ success: true, message: 'تم حذف النتيجة بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن الحذف لوجود تظلمات مرتبطة بهذه النتيجة.');
  }
}));

/* Grade Appeals */
router.post('/appeals', canAccessControl, asyncHandler(async (req, res) => {
  const reasonCheck = requireString(req.body?.Reason, 'سبب التظلم', 500);
  if (reasonCheck.error) return res.status(400).json({ success: false, message: reasonCheck.error });

  const dateCheck = requireDate(req.body?.Submit_Date, 'تاريخ التقديم');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const resultCheck = requirePositiveInt(req.body?.Result_ID, 'النتيجة');
  if (resultCheck.error) return res.status(400).json({ success: false, message: resultCheck.error });

  const studentCheck = requirePositiveInt(req.body?.Student_ID, 'الطالب');
  if (studentCheck.error) return res.status(400).json({ success: false, message: studentCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Reason', sql.NVarChar(500), reasonCheck.value)
      .input('Submit_Date', sql.Date, dateCheck.value)
      .input('Result_ID', sql.Int, resultCheck.value)
      .input('Student_ID', sql.Int, studentCheck.value)
      .query(`
        INSERT INTO dbo.Grade_Appeals (Reason, Submit_Date, Result_ID, Student_ID)
        OUTPUT INSERTED.*
        VALUES (@Reason, @Submit_Date, @Result_ID, @Student_ID)
      `);
    return res.status(201).json({ success: true, message: 'تم تسجيل التظلم بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'النتيجة أو الطالب المحدد غير موجود.');
  }
}));

router.put('/appeals/:id', canAccessControl, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف التظلم غير صالح.' });

  const statusCheck = requireString(req.body?.Status, 'حالة التظلم', 30);
  if (statusCheck.error) return res.status(400).json({ success: false, message: statusCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Appeal_ID', sql.Int, id)
      .input('Status', sql.NVarChar(30), statusCheck.value)
      .query(`
        UPDATE dbo.Grade_Appeals
        SET Status = @Status
        OUTPUT INSERTED.*
        WHERE Appeal_ID = @Appeal_ID
      `);
    if (result.recordset.length === 0) return res.status(404).json({ success: false, message: 'التظلم غير موجود.' });
    return res.json({ success: true, message: 'تم تحديث حالة التظلم بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/appeals/:id', canAccessControl, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف التظلم غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Grade_Appeals WHERE Appeal_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'التظلم غير موجود.' });
    return res.json({ success: true, message: 'تم حذف التظلم بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
