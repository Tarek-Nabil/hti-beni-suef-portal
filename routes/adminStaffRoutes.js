const express = require('express');
const router = express.Router();
const {
  sql,
  getPool,
  asyncHandler,
  parseId,
  sendSqlError,
  getDefaultInstituteId
} = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const canManageSecretariat = requireRoles('admin', 'secretariat');
const {
  requireString,
  optionalString,
  requireDate,
  optionalSmallInt,
  optionalPositiveId,
  escapeLike
} = require('../utils/validators');

/* Administrative Offices */
router.get('/offices', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT
      o.Office_ID,
      o.Office_Name,
      o.Floor,
      o.Phone,
      COUNT(a.Admin_ID) AS Staff_Count
    FROM dbo.Administrative_Offices o
    LEFT JOIN dbo.Administrative_Staff a ON a.Office_ID = o.Office_ID
    GROUP BY o.Office_ID, o.Office_Name, o.Floor, o.Phone
    ORDER BY o.Office_ID ASC
  `);
  res.json({ success: true, data: result.recordset });
}));

router.post('/offices', canManageSecretariat, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Office_Name, 'اسم الإدارة', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const floorCheck = optionalSmallInt(req.body?.Floor, 'الدور', 0);
  if (floorCheck.error) return res.status(400).json({ success: false, message: floorCheck.error });

  const phoneCheck = optionalString(req.body?.Phone, 'الهاتف', 20);
  if (phoneCheck.error) return res.status(400).json({ success: false, message: phoneCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Office_Name', sql.NVarChar(150), nameCheck.value)
      .input('Floor', sql.SmallInt, floorCheck.value)
      .input('Phone', sql.NVarChar(20), phoneCheck.value)
      .query(`
        INSERT INTO dbo.Administrative_Offices (Office_Name, Floor, Phone)
        OUTPUT INSERTED.*
        VALUES (@Office_Name, @Floor, @Phone)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة الإدارة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.put('/offices/:id', canManageSecretariat, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الإدارة غير صالح.' });

  const nameCheck = requireString(req.body?.Office_Name, 'اسم الإدارة', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const floorCheck = optionalSmallInt(req.body?.Floor, 'الدور', 0);
  if (floorCheck.error) return res.status(400).json({ success: false, message: floorCheck.error });

  const phoneCheck = optionalString(req.body?.Phone, 'الهاتف', 20);
  if (phoneCheck.error) return res.status(400).json({ success: false, message: phoneCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Office_ID', sql.Int, id)
      .input('Office_Name', sql.NVarChar(150), nameCheck.value)
      .input('Floor', sql.SmallInt, floorCheck.value)
      .input('Phone', sql.NVarChar(20), phoneCheck.value)
      .query(`
        UPDATE dbo.Administrative_Offices
        SET Office_Name = @Office_Name, Floor = @Floor, Phone = @Phone
        OUTPUT INSERTED.*
        WHERE Office_ID = @Office_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'الإدارة غير موجودة.' });
    }
    return res.json({ success: true, message: 'تم تحديث بيانات الإدارة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/offices/:id', canManageSecretariat, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الإدارة غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Office_ID', sql.Int, id)
      .query('DELETE FROM dbo.Administrative_Offices WHERE Office_ID = @Office_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'الإدارة غير موجودة.' });
    }
    return res.json({ success: true, message: 'تم حذف الإدارة بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن حذف الإدارة لوجود موظفين أو طلبات صيانة مرتبطة بها.');
  }
}));

/* Administrative Staff */
router.get('/admin-staff', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const request = pool.request();
  const filters = [];

  if (req.query.officeId !== undefined && String(req.query.officeId).trim() !== '') {
    const officeId = parseId(req.query.officeId);
    if (!officeId) {
      return res.status(400).json({ success: false, message: 'معرف الإدارة غير صالح.' });
    }
    request.input('officeId', sql.Int, officeId);
    filters.push('a.Office_ID = @officeId');
  }
  if (req.query.q && typeof req.query.q === 'string' && req.query.q.trim()) {
    const safeQ = escapeLike(req.query.q.trim().slice(0, 100));
    request.input('q', sql.NVarChar(150), `%${safeQ}%`);
    filters.push("(a.Name LIKE @q ESCAPE '\\' OR a.Job_Title LIKE @q ESCAPE '\\' OR o.Office_Name LIKE @q ESCAPE '\\')");
  }

  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const result = await request.query(`
    SELECT
      a.Admin_ID,
      a.Name,
      a.Job_Title,
      a.Hire_Date,
      a.Institute_ID,
      a.Office_ID,
      o.Office_Name,
      o.Floor AS Office_Floor,
      o.Phone AS Office_Phone
    FROM dbo.Administrative_Staff a
    LEFT JOIN dbo.Administrative_Offices o ON o.Office_ID = a.Office_ID
    ${whereClause}
    ORDER BY o.Office_Name ASC, a.Admin_ID ASC
  `);

  return res.json({ success: true, data: result.recordset });
}));

router.post('/admin-staff', canManageSecretariat, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Name, 'الاسم', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const jobCheck = requireString(req.body?.Job_Title, 'المسمى الوظيفي', 100);
  if (jobCheck.error) return res.status(400).json({ success: false, message: jobCheck.error });

  const dateCheck = requireDate(req.body?.Hire_Date, 'تاريخ التعيين');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const officeCheck = optionalPositiveId(req.body?.Office_ID, 'الإدارة');
  if (officeCheck.error) return res.status(400).json({ success: false, message: officeCheck.error });

  const instituteId = await getDefaultInstituteId();
  if (!instituteId) {
    return res.status(400).json({ success: false, message: 'لا يوجد سجل معهد في قاعدة البيانات.' });
  }

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Job_Title', sql.NVarChar(100), jobCheck.value)
      .input('Hire_Date', sql.Date, dateCheck.value)
      .input('Institute_ID', sql.Int, instituteId)
      .input('Office_ID', sql.Int, officeCheck.value)
      .query(`
        INSERT INTO dbo.Administrative_Staff (Name, Job_Title, Hire_Date, Institute_ID, Office_ID)
        OUTPUT INSERTED.*
        VALUES (@Name, @Job_Title, @Hire_Date, @Institute_ID, @Office_ID)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة الموظف الإداري بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'الإدارة المحددة غير موجودة.');
  }
}));

router.put('/admin-staff/:id', canManageSecretariat, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الموظف غير صالح.' });

  const nameCheck = requireString(req.body?.Name, 'الاسم', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const jobCheck = requireString(req.body?.Job_Title, 'المسمى الوظيفي', 100);
  if (jobCheck.error) return res.status(400).json({ success: false, message: jobCheck.error });

  const dateCheck = requireDate(req.body?.Hire_Date, 'تاريخ التعيين');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const officeCheck = optionalPositiveId(req.body?.Office_ID, 'الإدارة');
  if (officeCheck.error) return res.status(400).json({ success: false, message: officeCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Admin_ID', sql.Int, id)
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Job_Title', sql.NVarChar(100), jobCheck.value)
      .input('Hire_Date', sql.Date, dateCheck.value)
      .input('Office_ID', sql.Int, officeCheck.value)
      .query(`
        UPDATE dbo.Administrative_Staff
        SET Name = @Name,
            Job_Title = @Job_Title,
            Hire_Date = @Hire_Date,
            Office_ID = @Office_ID
        OUTPUT INSERTED.*
        WHERE Admin_ID = @Admin_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'الموظف غير موجود.' });
    }
    return res.json({ success: true, message: 'تم تحديث بيانات الموظف بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'الإدارة المحددة غير موجودة.');
  }
}));

router.delete('/admin-staff/:id', canManageSecretariat, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الموظف غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Admin_ID', sql.Int, id)
      .query('DELETE FROM dbo.Administrative_Staff WHERE Admin_ID = @Admin_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'الموظف غير موجود.' });
    }
    return res.json({ success: true, message: 'تم حذف الموظف بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن حذف الموظف لوجود سجلات حضور أو تذاكر دعم مرتبطة به.');
  }
}));

module.exports = router;
