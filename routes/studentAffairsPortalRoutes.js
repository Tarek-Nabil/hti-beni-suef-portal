const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const {
  requireString,
  optionalString,
  requirePositiveInt,
  requireTinyInt,
  requireYear
} = require('../utils/validators');

const canAccessAffairs = requireRoles('admin', 'student_affairs');

router.get('/overview', canAccessAffairs, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const [summaryRes, coursesRes, regsRes, alumniRes] = await Promise.all([
    pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Students) AS students,
        (SELECT COUNT(*) FROM dbo.Courses) AS courses,
        (SELECT COUNT(*) FROM dbo.Course_Registrations) AS registrations,
        (SELECT COUNT(*) FROM dbo.Alumni_Affairs) AS alumni,
        (SELECT COUNT(*) FROM dbo.Activities) AS activities
    `),
    pool.request().query(`
      SELECT c.Course_ID, c.Course_Name, c.Credit_Hours, c.Level, c.Dept_ID, d.Dept_Name
      FROM dbo.Courses c
      INNER JOIN dbo.Departments d ON d.Dept_ID = c.Dept_ID
      ORDER BY c.Level ASC, c.Course_Name ASC
    `),
    pool.request().query(`
      SELECT
        cr.Student_ID, cr.Course_ID,
        s.Name AS Student_Name,
        c.Course_Name,
        d.Dept_Name
      FROM dbo.Course_Registrations cr
      INNER JOIN dbo.Students s ON s.Student_ID = cr.Student_ID
      INNER JOIN dbo.Courses c ON c.Course_ID = cr.Course_ID
      INNER JOIN dbo.Departments d ON d.Dept_ID = c.Dept_ID
      ORDER BY cr.Student_ID DESC, cr.Course_ID ASC
    `),
    pool.request().query(`
      SELECT a.Alumni_ID, a.Graduate_Name, a.Graduation_Year, a.Current_Job, a.Student_ID, s.Email
      FROM dbo.Alumni_Affairs a
      INNER JOIN dbo.Students s ON s.Student_ID = a.Student_ID
      ORDER BY a.Graduation_Year DESC, a.Alumni_ID DESC
    `)
  ]);

  res.json({
    success: true,
    data: {
      summary: summaryRes.recordset[0],
      courses: coursesRes.recordset,
      registrations: regsRes.recordset,
      alumni: alumniRes.recordset
    }
  });
}));

/* Courses CRUD */
router.post('/courses', canAccessAffairs, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Course_Name, 'اسم المقرر', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const hoursCheck = requireTinyInt(req.body?.Credit_Hours, 'الساعات المعتمدة', 1, 20);
  if (hoursCheck.error) return res.status(400).json({ success: false, message: hoursCheck.error });

  const levelCheck = requireTinyInt(req.body?.Level, 'المستوى الدراسي', 1, 10);
  if (levelCheck.error) return res.status(400).json({ success: false, message: levelCheck.error });

  const deptCheck = requirePositiveInt(req.body?.Dept_ID, 'القسم العلمي');
  if (deptCheck.error) return res.status(400).json({ success: false, message: deptCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Course_Name', sql.NVarChar(150), nameCheck.value)
      .input('Credit_Hours', sql.TinyInt, hoursCheck.value)
      .input('Level', sql.TinyInt, levelCheck.value)
      .input('Dept_ID', sql.Int, deptCheck.value)
      .query(`
        INSERT INTO dbo.Courses (Course_Name, Credit_Hours, Level, Dept_ID)
        OUTPUT INSERTED.*
        VALUES (@Course_Name, @Credit_Hours, @Level, @Dept_ID)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة المقرر الدراسي بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'القسم العلمي المحدد غير موجود.');
  }
}));

router.put('/courses/:id', canAccessAffairs, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف المقرر غير صالح.' });

  const nameCheck = requireString(req.body?.Course_Name, 'اسم المقرر', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const hoursCheck = requireTinyInt(req.body?.Credit_Hours, 'الساعات المعتمدة', 1, 20);
  if (hoursCheck.error) return res.status(400).json({ success: false, message: hoursCheck.error });

  const levelCheck = requireTinyInt(req.body?.Level, 'المستوى الدراسي', 1, 10);
  if (levelCheck.error) return res.status(400).json({ success: false, message: levelCheck.error });

  const deptCheck = requirePositiveInt(req.body?.Dept_ID, 'القسم العلمي');
  if (deptCheck.error) return res.status(400).json({ success: false, message: deptCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Course_ID', sql.Int, id)
      .input('Course_Name', sql.NVarChar(150), nameCheck.value)
      .input('Credit_Hours', sql.TinyInt, hoursCheck.value)
      .input('Level', sql.TinyInt, levelCheck.value)
      .input('Dept_ID', sql.Int, deptCheck.value)
      .query(`
        UPDATE dbo.Courses
        SET Course_Name = @Course_Name, Credit_Hours = @Credit_Hours, Level = @Level, Dept_ID = @Dept_ID
        OUTPUT INSERTED.*
        WHERE Course_ID = @Course_ID
      `);
    if (result.recordset.length === 0) return res.status(404).json({ success: false, message: 'المقرر غير موجود.' });
    return res.json({ success: true, message: 'تم تحديث المقرر الدراسي بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/courses/:id', canAccessAffairs, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف المقرر غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Courses WHERE Course_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'المقرر غير موجود.' });
    return res.json({ success: true, message: 'تم حذف المقرر بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن حذف المقرر لوجود نتائج أو محاضرات أو جداول مرتبطة به.');
  }
}));

/* Course Registrations */
router.post('/registrations', canAccessAffairs, asyncHandler(async (req, res) => {
  const studentCheck = requirePositiveInt(req.body?.Student_ID, 'الطالب');
  if (studentCheck.error) return res.status(400).json({ success: false, message: studentCheck.error });

  const courseCheck = requirePositiveInt(req.body?.Course_ID, 'المقرر الدراسي');
  if (courseCheck.error) return res.status(400).json({ success: false, message: courseCheck.error });

  try {
    const pool = await getPool();
    await pool.request()
      .input('Student_ID', sql.Int, studentCheck.value)
      .input('Course_ID', sql.Int, courseCheck.value)
      .query('INSERT INTO dbo.Course_Registrations (Student_ID, Course_ID) VALUES (@Student_ID, @Course_ID)');
    return res.status(201).json({ success: true, message: 'تم تسجيل الطالب في المقرر بنجاح.' });
  } catch (err) {
    if (err && (err.number === 2627 || err.number === 2601)) {
      return res.status(409).json({ success: false, message: 'الطالب مسجل في هذا المقرر بالفعل.' });
    }
    return sendSqlError(res, err, 'الطالب أو المقرر المحدد غير موجود.');
  }
}));

router.delete('/registrations/:studentId/:courseId', canAccessAffairs, asyncHandler(async (req, res) => {
  const studentId = parseId(req.params.studentId);
  const courseId = parseId(req.params.courseId);
  if (!studentId || !courseId) return res.status(400).json({ success: false, message: 'معرفات التسجيل غير صالحة.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .input('Course_ID', sql.Int, courseId)
      .query('DELETE FROM dbo.Course_Registrations WHERE Student_ID = @Student_ID AND Course_ID = @Course_ID');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'التسجيل غير موجود.' });
    return res.json({ success: true, message: 'تم إلغاء تسجيل المقرر بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

/* Alumni Affairs */
router.post('/alumni', canAccessAffairs, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Graduate_Name, 'اسم الخريج', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const yearCheck = requireYear(req.body?.Graduation_Year, 'سنة التخرج');
  if (yearCheck.error) return res.status(400).json({ success: false, message: yearCheck.error });

  const jobCheck = optionalString(req.body?.Current_Job, 'الوظيفة الحالية', 150);
  if (jobCheck.error) return res.status(400).json({ success: false, message: jobCheck.error });

  const studentCheck = requirePositiveInt(req.body?.Student_ID, 'رقم الطالب');
  if (studentCheck.error) return res.status(400).json({ success: false, message: studentCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Graduate_Name', sql.NVarChar(150), nameCheck.value)
      .input('Graduation_Year', sql.SmallInt, yearCheck.value)
      .input('Current_Job', sql.NVarChar(150), jobCheck.value)
      .input('Student_ID', sql.Int, studentCheck.value)
      .query(`
        INSERT INTO dbo.Alumni_Affairs (Graduate_Name, Graduation_Year, Current_Job, Student_ID)
        OUTPUT INSERTED.*
        VALUES (@Graduate_Name, @Graduation_Year, @Current_Job, @Student_ID)
      `);
    return res.status(201).json({ success: true, message: 'تم تسجيل الخريج بنجاح.', data: result.recordset[0] });
  } catch (err) {
    if (err && (err.number === 2627 || err.number === 2601)) {
      return res.status(409).json({ success: false, message: 'هذا الطالب مسجل في سجل الخريجين مسبقاً.' });
    }
    return sendSqlError(res, err, 'الطالب المحدد غير موجود.');
  }
}));

router.delete('/alumni/:id', canAccessAffairs, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الخريج غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Alumni_Affairs WHERE Alumni_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'سجل الخريج غير موجود.' });
    return res.json({ success: true, message: 'تم حذف سجل الخريج بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
