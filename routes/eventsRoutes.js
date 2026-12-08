const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const canManageYouthCare = requireRoles('admin', 'youth_care');
const {
  requireString,
  optionalString,
  requireDate,
  optionalPositiveId
} = require('../utils/validators');

/* Student Affairs */
router.get('/student-affairs', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query('SELECT Affairs_ID, Office_Name, Manager, Phone FROM dbo.Student_Affairs ORDER BY Affairs_ID ASC');
  res.json({ success: true, data: result.recordset });
}));

router.post('/student-affairs', canManageYouthCare, asyncHandler(async (req, res) => {
  const officeCheck = requireString(req.body?.Office_Name, 'اسم مكتب رعاية الطلاب', 150);
  if (officeCheck.error) return res.status(400).json({ success: false, message: officeCheck.error });

  const mgrCheck = requireString(req.body?.Manager, 'اسم المدير', 150);
  if (mgrCheck.error) return res.status(400).json({ success: false, message: mgrCheck.error });

  const phoneCheck = optionalString(req.body?.Phone, 'الهاتف', 20);
  if (phoneCheck.error) return res.status(400).json({ success: false, message: phoneCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Office_Name', sql.NVarChar(150), officeCheck.value)
      .input('Manager', sql.NVarChar(150), mgrCheck.value)
      .input('Phone', sql.NVarChar(20), phoneCheck.value)
      .query(`
        INSERT INTO dbo.Student_Affairs (Office_Name, Manager, Phone)
        OUTPUT INSERTED.*
        VALUES (@Office_Name, @Manager, @Phone)
      `);
    return res.status(201).json({ success: true, message: 'تم حفظ مكتب رعاية الطلاب بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.put('/student-affairs/:id', canManageYouthCare, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف مكتب رعاية الطلاب غير صالح.' });

  const officeCheck = requireString(req.body?.Office_Name, 'اسم مكتب رعاية الطلاب', 150);
  if (officeCheck.error) return res.status(400).json({ success: false, message: officeCheck.error });

  const mgrCheck = requireString(req.body?.Manager, 'اسم المدير', 150);
  if (mgrCheck.error) return res.status(400).json({ success: false, message: mgrCheck.error });

  const phoneCheck = optionalString(req.body?.Phone, 'الهاتف', 20);
  if (phoneCheck.error) return res.status(400).json({ success: false, message: phoneCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Affairs_ID', sql.Int, id)
      .input('Office_Name', sql.NVarChar(150), officeCheck.value)
      .input('Manager', sql.NVarChar(150), mgrCheck.value)
      .input('Phone', sql.NVarChar(20), phoneCheck.value)
      .query(`
        UPDATE dbo.Student_Affairs
        SET Office_Name = @Office_Name, Manager = @Manager, Phone = @Phone
        OUTPUT INSERTED.*
        WHERE Affairs_ID = @Affairs_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'مكتب رعاية الطلاب غير موجود.' });
    }
    return res.json({ success: true, message: 'تم تحديث بيانات مكتب رعاية الطلاب بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/student-affairs/:id', canManageYouthCare, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف مكتب رعاية الطلاب غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Affairs_ID', sql.Int, id)
      .query('DELETE FROM dbo.Student_Affairs WHERE Affairs_ID = @Affairs_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'مكتب رعاية الطلاب غير موجود.' });
    }
    return res.json({ success: true, message: 'تم حذف مكتب رعاية الطلاب بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن حذف المكتب لوجود أنشطة مرتبطة به.');
  }
}));

/* Activities */
router.get('/activities', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT
      a.Activity_ID,
      a.Activity_Name,
      a.Date,
      a.Location,
      a.Affairs_ID,
      sa.Office_Name AS Affairs_Office,
      sa.Manager AS Affairs_Manager,
      (SELECT COUNT(*) FROM dbo.Student_Activities st WHERE st.Activity_ID = a.Activity_ID) AS Participants_Count
    FROM dbo.Activities a
    LEFT JOIN dbo.Student_Affairs sa ON sa.Affairs_ID = a.Affairs_ID
    ORDER BY a.Date DESC, a.Activity_ID DESC
  `);
  res.json({ success: true, data: result.recordset });
}));

router.post('/activities', canManageYouthCare, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Activity_Name, 'اسم النشاط', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const dateCheck = requireDate(req.body?.Date, 'التاريخ');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const locCheck = requireString(req.body?.Location, 'المكان', 150);
  if (locCheck.error) return res.status(400).json({ success: false, message: locCheck.error });

  const affairsCheck = optionalPositiveId(req.body?.Affairs_ID, 'مكتب رعاية الطلاب');
  if (affairsCheck.error) return res.status(400).json({ success: false, message: affairsCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Activity_Name', sql.NVarChar(150), nameCheck.value)
      .input('Date', sql.Date, dateCheck.value)
      .input('Location', sql.NVarChar(150), locCheck.value)
      .input('Affairs_ID', sql.Int, affairsCheck.value)
      .query(`
        INSERT INTO dbo.Activities (Activity_Name, Date, Location, Affairs_ID)
        OUTPUT INSERTED.*
        VALUES (@Activity_Name, @Date, @Location, @Affairs_ID)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة النشاط الطلابي بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'مكتب رعاية الطلاب المحدد غير موجود.');
  }
}));

router.put('/activities/:id', canManageYouthCare, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف النشاط غير صالح.' });

  const nameCheck = requireString(req.body?.Activity_Name, 'اسم النشاط', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const dateCheck = requireDate(req.body?.Date, 'التاريخ');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const locCheck = requireString(req.body?.Location, 'المكان', 150);
  if (locCheck.error) return res.status(400).json({ success: false, message: locCheck.error });

  const affairsCheck = optionalPositiveId(req.body?.Affairs_ID, 'مكتب رعاية الطلاب');
  if (affairsCheck.error) return res.status(400).json({ success: false, message: affairsCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Activity_ID', sql.Int, id)
      .input('Activity_Name', sql.NVarChar(150), nameCheck.value)
      .input('Date', sql.Date, dateCheck.value)
      .input('Location', sql.NVarChar(150), locCheck.value)
      .input('Affairs_ID', sql.Int, affairsCheck.value)
      .query(`
        UPDATE dbo.Activities
        SET Activity_Name = @Activity_Name,
            Date = @Date,
            Location = @Location,
            Affairs_ID = @Affairs_ID
        OUTPUT INSERTED.*
        WHERE Activity_ID = @Activity_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'النشاط غير موجود.' });
    }
    return res.json({ success: true, message: 'تم تحديث النشاط بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'مكتب رعاية الطلاب المحدد غير موجود.');
  }
}));

router.delete('/activities/:id', canManageYouthCare, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف النشاط غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Activity_ID', sql.Int, id)
      .query('DELETE FROM dbo.Activities WHERE Activity_ID = @Activity_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'النشاط غير موجود.' });
    }
    return res.json({ success: true, message: 'تم حذف النشاط بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

/* Competitions */
router.get('/competitions', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT
      c.Competition_ID,
      c.Name,
      c.Date,
      c.Prize,
      (SELECT COUNT(*) FROM dbo.Student_Competitions sc WHERE sc.Competition_ID = c.Competition_ID) AS Participants_Count
    FROM dbo.Competitions c
    ORDER BY c.Date DESC, c.Competition_ID DESC
  `);
  res.json({ success: true, data: result.recordset });
}));

router.post('/competitions', canManageYouthCare, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Name, 'اسم المسابقة', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const dateCheck = requireDate(req.body?.Date, 'التاريخ');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const prizeCheck = optionalString(req.body?.Prize, 'الجائزة', 100);
  if (prizeCheck.error) return res.status(400).json({ success: false, message: prizeCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Date', sql.Date, dateCheck.value)
      .input('Prize', sql.NVarChar(100), prizeCheck.value)
      .query(`
        INSERT INTO dbo.Competitions (Name, Date, Prize)
        OUTPUT INSERTED.*
        VALUES (@Name, @Date, @Prize)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة المسابقة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.put('/competitions/:id', canManageYouthCare, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف المسابقة غير صالح.' });

  const nameCheck = requireString(req.body?.Name, 'اسم المسابقة', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const dateCheck = requireDate(req.body?.Date, 'التاريخ');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const prizeCheck = optionalString(req.body?.Prize, 'الجائزة', 100);
  if (prizeCheck.error) return res.status(400).json({ success: false, message: prizeCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Competition_ID', sql.Int, id)
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Date', sql.Date, dateCheck.value)
      .input('Prize', sql.NVarChar(100), prizeCheck.value)
      .query(`
        UPDATE dbo.Competitions
        SET Name = @Name, Date = @Date, Prize = @Prize
        OUTPUT INSERTED.*
        WHERE Competition_ID = @Competition_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'المسابقة غير موجودة.' });
    }
    return res.json({ success: true, message: 'تم تحديث المسابقة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/competitions/:id', canManageYouthCare, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف المسابقة غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Competition_ID', sql.Int, id)
      .query('DELETE FROM dbo.Competitions WHERE Competition_ID = @Competition_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'المسابقة غير موجودة.' });
    }
    return res.json({ success: true, message: 'تم حذف المسابقة بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
