const express = require('express');
const router = express.Router();
const {
  sql,
  getPool,
  asyncHandler,
  parseId,
  sendSqlError,
  getDefaultInstituteId,
  getDefaultDeanId
} = require('../utils/dbHelpers');
const { requireAdmin } = require('../middleware/auth');
const { requireString, optionalString, optionalPositiveId } = require('../utils/validators');

router.get('/', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT
      d.Dept_ID,
      d.Dept_Name,
      d.Head_Name,
      d.Building,
      d.Institute_ID,
      d.Dean_ID,
      dn.Name AS Dean_Name,
      (SELECT COUNT(*) FROM dbo.Teaching_Staff ts WHERE ts.Dept_ID = d.Dept_ID) AS Staff_Count,
      (SELECT COUNT(*) FROM dbo.Courses c WHERE c.Dept_ID = d.Dept_ID) AS Courses_Count,
      (SELECT COUNT(*) FROM dbo.Students st WHERE st.Dept_ID = d.Dept_ID) AS Students_Count
    FROM dbo.Departments d
    LEFT JOIN dbo.Dean dn ON dn.Dean_ID = d.Dean_ID
    ORDER BY d.Dept_ID ASC
  `);
  res.json({ success: true, data: result.recordset });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف القسم غير صالح.' });

  const pool = await getPool();
  const [deptRes, staffRes, coursesRes] = await Promise.all([
    pool.request().input('id', sql.Int, id).query(`
      SELECT d.*, dn.Name AS Dean_Name
      FROM dbo.Departments d
      LEFT JOIN dbo.Dean dn ON dn.Dean_ID = d.Dean_ID
      WHERE d.Dept_ID = @id
    `),
    pool.request().input('id', sql.Int, id).query(`
      SELECT Teacher_ID, Name, Specialization, Hire_Date, Dept_ID
      FROM dbo.Teaching_Staff
      WHERE Dept_ID = @id
      ORDER BY Teacher_ID ASC
    `),
    pool.request().input('id', sql.Int, id).query(`
      SELECT Course_ID, Course_Name, Credit_Hours, Level, Dept_ID
      FROM dbo.Courses
      WHERE Dept_ID = @id
      ORDER BY Level ASC, Course_Name ASC
    `)
  ]);

  if (deptRes.recordset.length === 0) {
    return res.status(404).json({ success: false, message: 'القسم غير موجود.' });
  }

  res.json({
    success: true,
    data: {
      ...deptRes.recordset[0],
      staff: staffRes.recordset,
      courses: coursesRes.recordset
    }
  });
}));

router.post('/', requireAdmin, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Dept_Name, 'اسم القسم', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const headCheck = optionalString(req.body?.Head_Name, 'رئيس القسم', 150);
  if (headCheck.error) return res.status(400).json({ success: false, message: headCheck.error });

  const bldgCheck = requireString(req.body?.Building, 'المبنى', 100);
  if (bldgCheck.error) return res.status(400).json({ success: false, message: bldgCheck.error });

  const deanCheck = optionalPositiveId(req.body?.Dean_ID, 'معرف العميد');
  if (deanCheck.error) return res.status(400).json({ success: false, message: deanCheck.error });

  const instituteId = await getDefaultInstituteId();
  if (!instituteId) {
    return res.status(400).json({ success: false, message: 'لا يوجد سجل معهد في قاعدة البيانات.' });
  }
  const deanId = deanCheck.value !== null ? deanCheck.value : await getDefaultDeanId();

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Dept_Name', sql.NVarChar(150), nameCheck.value)
      .input('Head_Name', sql.NVarChar(150), headCheck.value)
      .input('Building', sql.NVarChar(100), bldgCheck.value)
      .input('Institute_ID', sql.Int, instituteId)
      .input('Dean_ID', sql.Int, deanId)
      .query(`
        INSERT INTO dbo.Departments (Dept_Name, Head_Name, Building, Institute_ID, Dean_ID)
        OUTPUT INSERTED.*
        VALUES (@Dept_Name, @Head_Name, @Building, @Institute_ID, @Dean_ID)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة القسم العلمي بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'تعذر إضافة القسم بسبب مرجع غير موجود في قاعدة البيانات.');
  }
}));

router.put('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف القسم غير صالح.' });

  const nameCheck = requireString(req.body?.Dept_Name, 'اسم القسم', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const headCheck = optionalString(req.body?.Head_Name, 'رئيس القسم', 150);
  if (headCheck.error) return res.status(400).json({ success: false, message: headCheck.error });

  const bldgCheck = requireString(req.body?.Building, 'المبنى', 100);
  if (bldgCheck.error) return res.status(400).json({ success: false, message: bldgCheck.error });

  const deanCheck = optionalPositiveId(req.body?.Dean_ID, 'معرف العميد');
  if (deanCheck.error) return res.status(400).json({ success: false, message: deanCheck.error });

  try {
    const pool = await getPool();
    const deanId = deanCheck.value !== null ? deanCheck.value : await getDefaultDeanId();
    const result = await pool.request()
      .input('Dept_ID', sql.Int, id)
      .input('Dept_Name', sql.NVarChar(150), nameCheck.value)
      .input('Head_Name', sql.NVarChar(150), headCheck.value)
      .input('Building', sql.NVarChar(100), bldgCheck.value)
      .input('Dean_ID', sql.Int, deanId)
      .query(`
        UPDATE dbo.Departments
        SET Dept_Name = @Dept_Name,
            Head_Name = @Head_Name,
            Building = @Building,
            Dean_ID = @Dean_ID
        OUTPUT INSERTED.*
        WHERE Dept_ID = @Dept_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'القسم غير موجود.' });
    }
    return res.json({ success: true, message: 'تم تحديث بيانات القسم بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'تعذر تحديث القسم بسبب مرجع غير موجود في قاعدة البيانات.');
  }
}));

router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف القسم غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Dept_ID', sql.Int, id)
      .query('DELETE FROM dbo.Departments WHERE Dept_ID = @Dept_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'القسم غير موجود.' });
    }
    return res.json({ success: true, message: 'تم حذف القسم بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن حذف القسم لوجود أعضاء هيئة تدريس أو مقررات أو طلاب مرتبطين به.');
  }
}));

module.exports = router;
