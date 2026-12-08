const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const {
  requireString,
  optionalString,
  requireDate,
  requirePositiveInt,
  optionalPositiveId,
  requireDecimal
} = require('../utils/validators');

const canAccessDean = requireRoles('admin', 'dean');

router.get('/overview', canAccessDean, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const [deanRes, summaryRes, deptBreakdownRes, evalRes, projRes] = await Promise.all([
    pool.request().query('SELECT TOP (1) Dean_ID, Name, Phone, Email FROM dbo.Dean ORDER BY Dean_ID ASC'),
    pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Departments) AS departments,
        (SELECT COUNT(*) FROM dbo.Teaching_Staff) AS teachingStaff,
        (SELECT COUNT(*) FROM dbo.Students) AS students,
        (SELECT COUNT(*) FROM dbo.Courses) AS courses,
        (SELECT COUNT(*) FROM dbo.Evaluations) AS evaluations,
        (SELECT COUNT(*) FROM dbo.Student_Projects) AS projects,
        (SELECT ISNULL(AVG(CAST(Score AS FLOAT)), 0) FROM dbo.Evaluations) AS avgEvaluation
    `),
    pool.request().query(`
      SELECT
        d.Dept_ID, d.Dept_Name, d.Head_Name, d.Building,
        (SELECT COUNT(*) FROM dbo.Teaching_Staff ts WHERE ts.Dept_ID = d.Dept_ID) AS Staff_Count,
        (SELECT COUNT(*) FROM dbo.Students s WHERE s.Dept_ID = d.Dept_ID) AS Students_Count,
        (SELECT COUNT(*) FROM dbo.Courses c WHERE c.Dept_ID = d.Dept_ID) AS Courses_Count
      FROM dbo.Departments d
      ORDER BY d.Dept_ID ASC
    `),
    pool.request().query(`
      SELECT
        e.Evaluation_ID, e.Score, e.Eval_Date, e.Comments,
        e.Teacher_ID, e.Student_ID,
        t.Name AS Teacher_Name,
        s.Name AS Student_Name
      FROM dbo.Evaluations e
      INNER JOIN dbo.Teaching_Staff t ON t.Teacher_ID = e.Teacher_ID
      INNER JOIN dbo.Students s ON s.Student_ID = e.Student_ID
      ORDER BY e.Eval_Date DESC, e.Evaluation_ID DESC
    `),
    pool.request().query(`
      SELECT
        p.Project_ID, p.Title, p.Description, p.Submission_Date, p.Teacher_ID,
        t.Name AS Supervisor_Name
      FROM dbo.Student_Projects p
      LEFT JOIN dbo.Teaching_Staff t ON t.Teacher_ID = p.Teacher_ID
      ORDER BY p.Submission_Date DESC, p.Project_ID DESC
    `)
  ]);

  res.json({
    success: true,
    data: {
      dean: deanRes.recordset[0] || null,
      summary: summaryRes.recordset[0],
      departments: deptBreakdownRes.recordset,
      evaluations: evalRes.recordset,
      projects: projRes.recordset
    }
  });
}));

router.post('/evaluations', canAccessDean, asyncHandler(async (req, res) => {
  const scoreCheck = requireDecimal(req.body?.Score, 'درجة التقييم', { min: 0, max: 100 });
  if (scoreCheck.error) return res.status(400).json({ success: false, message: scoreCheck.error });

  const dateCheck = requireDate(req.body?.Eval_Date, 'تاريخ التقييم');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const commentsCheck = optionalString(req.body?.Comments, 'الملاحظات', 500);
  if (commentsCheck.error) return res.status(400).json({ success: false, message: commentsCheck.error });

  const teacherCheck = requirePositiveInt(req.body?.Teacher_ID, 'عضو هيئة التدريس');
  if (teacherCheck.error) return res.status(400).json({ success: false, message: teacherCheck.error });

  const studentCheck = requirePositiveInt(req.body?.Student_ID, 'الطالب');
  if (studentCheck.error) return res.status(400).json({ success: false, message: studentCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Score', sql.Decimal(5, 2), scoreCheck.value)
      .input('Eval_Date', sql.Date, dateCheck.value)
      .input('Comments', sql.NVarChar(500), commentsCheck.value)
      .input('Teacher_ID', sql.Int, teacherCheck.value)
      .input('Student_ID', sql.Int, studentCheck.value)
      .query(`
        INSERT INTO dbo.Evaluations (Score, Eval_Date, Comments, Teacher_ID, Student_ID)
        OUTPUT INSERTED.*
        VALUES (@Score, @Eval_Date, @Comments, @Teacher_ID, @Student_ID)
      `);
    return res.status(201).json({ success: true, message: 'تم تسجيل التقييم بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'عضو هيئة التدريس أو الطالب المحدد غير موجود.');
  }
}));

router.delete('/evaluations/:id', canAccessDean, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف التقييم غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Evaluations WHERE Evaluation_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'التقييم غير موجود.' });
    return res.json({ success: true, message: 'تم حذف التقييم بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.post('/projects', canAccessDean, asyncHandler(async (req, res) => {
  const titleCheck = requireString(req.body?.Title, 'عنوان المشروع', 200);
  if (titleCheck.error) return res.status(400).json({ success: false, message: titleCheck.error });

  const descCheck = optionalString(req.body?.Description, 'وصف المشروع');
  if (descCheck.error) return res.status(400).json({ success: false, message: descCheck.error });

  const dateCheck = requireDate(req.body?.Submission_Date, 'تاريخ التسليم');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const teacherCheck = optionalPositiveId(req.body?.Teacher_ID, 'المشرف');
  if (teacherCheck.error) return res.status(400).json({ success: false, message: teacherCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Title', sql.NVarChar(200), titleCheck.value)
      .input('Description', sql.NVarChar(sql.MAX), descCheck.value)
      .input('Submission_Date', sql.Date, dateCheck.value)
      .input('Teacher_ID', sql.Int, teacherCheck.value)
      .query(`
        INSERT INTO dbo.Student_Projects (Title, Description, Submission_Date, Teacher_ID)
        OUTPUT INSERTED.*
        VALUES (@Title, @Description, @Submission_Date, @Teacher_ID)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة مشروع الطالب بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'المشرف المحدد غير موجود.');
  }
}));

router.delete('/projects/:id', canAccessDean, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف المشروع غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Student_Projects WHERE Project_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'المشروع غير موجود.' });
    return res.json({ success: true, message: 'تم حذف المشروع بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
