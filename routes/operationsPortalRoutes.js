const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const {
  requireString,
  optionalString,
  requireDate,
  requirePositiveInt,
  optionalPositiveId
} = require('../utils/validators');

const canAccessOps = requireRoles('admin', 'operations');

router.get('/overview', canAccessOps, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const [summaryRes, itOfficesRes, ticketsRes, equipRes, maintRes] = await Promise.all([
    pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.IT_Office) AS itOfficesCount,
        (SELECT COUNT(*) FROM dbo.IT_Tickets) AS ticketsCount,
        (SELECT COUNT(*) FROM dbo.IT_Tickets WHERE Status = N'Open') AS openTickets,
        (SELECT COUNT(*) FROM dbo.Equipment) AS equipmentCount,
        (SELECT COUNT(*) FROM dbo.Maintenance) AS maintenanceCount,
        (SELECT COUNT(*) FROM dbo.Maintenance WHERE Status = N'Pending') AS pendingMaintenance
    `),
    pool.request().query('SELECT IT_Office_ID, Office_Name, Manager, Location FROM dbo.IT_Office ORDER BY IT_Office_ID ASC'),
    pool.request().query(`
      SELECT
        t.Ticket_ID, t.Issue_Type, t.Priority, t.Status, t.IT_Office_ID,
        t.Student_ID, t.Teacher_ID, t.Admin_ID,
        io.Office_Name AS IT_Office_Name,
        COALESCE(s.Name, ts.Name, a.Name) AS Submitter_Name
      FROM dbo.IT_Tickets t
      INNER JOIN dbo.IT_Office io ON io.IT_Office_ID = t.IT_Office_ID
      LEFT JOIN dbo.Students s ON s.Student_ID = t.Student_ID
      LEFT JOIN dbo.Teaching_Staff ts ON ts.Teacher_ID = t.Teacher_ID
      LEFT JOIN dbo.Administrative_Staff a ON a.Admin_ID = t.Admin_ID
      ORDER BY t.Ticket_ID DESC
    `),
    pool.request().query(`
      SELECT e.Equipment_ID, e.Name, e.Type, e.Purchase_Date, e.Room_ID, c.Room_Name
      FROM dbo.Equipment e
      LEFT JOIN dbo.Classrooms c ON c.Room_ID = e.Room_ID
      ORDER BY e.Equipment_ID DESC
    `),
    pool.request().query(`
      SELECT m.Maintenance_ID, m.Description, m.Request_Date, m.Status, m.Office_ID, m.Equipment_ID,
             o.Office_Name, eq.Name AS Equipment_Name
      FROM dbo.Maintenance m
      INNER JOIN dbo.Administrative_Offices o ON o.Office_ID = m.Office_ID
      LEFT JOIN dbo.Equipment eq ON eq.Equipment_ID = m.Equipment_ID
      ORDER BY m.Request_Date DESC, m.Maintenance_ID DESC
    `)
  ]);

  res.json({
    success: true,
    data: {
      summary: summaryRes.recordset[0],
      itOffices: itOfficesRes.recordset,
      tickets: ticketsRes.recordset,
      equipment: equipRes.recordset,
      maintenance: maintRes.recordset
    }
  });
}));

/* IT Offices */
router.post('/it-offices', canAccessOps, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Office_Name, 'اسم مكتب تكنولوجيا المعلومات', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });
  const mgrCheck = requireString(req.body?.Manager, 'المدير', 150);
  if (mgrCheck.error) return res.status(400).json({ success: false, message: mgrCheck.error });
  const locCheck = requireString(req.body?.Location, 'المقر', 150);
  if (locCheck.error) return res.status(400).json({ success: false, message: locCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Office_Name', sql.NVarChar(150), nameCheck.value)
      .input('Manager', sql.NVarChar(150), mgrCheck.value)
      .input('Location', sql.NVarChar(150), locCheck.value)
      .query('INSERT INTO dbo.IT_Office (Office_Name, Manager, Location) OUTPUT INSERTED.* VALUES (@Office_Name, @Manager, @Location)');
    return res.status(201).json({ success: true, message: 'تمت إضافة مكتب تكنولوجيا المعلومات بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/it-offices/:id', canAccessOps, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف المكتب غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.IT_Office WHERE IT_Office_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'المكتب غير موجود.' });
    return res.json({ success: true, message: 'تم حذف مكتب تكنولوجيا المعلومات بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن الحذف لوجود تذاكر دعم مرتبطة بهذا المكتب.');
  }
}));

/* IT Tickets (respects CK_IT_Tickets_Submitter) */
router.post('/tickets', canAccessOps, asyncHandler(async (req, res) => {
  const issueCheck = requireString(req.body?.Issue_Type, 'نوع المشكلة', 100);
  if (issueCheck.error) return res.status(400).json({ success: false, message: issueCheck.error });
  const prioCheck = requireString(req.body?.Priority, 'الأولوية', 20);
  if (prioCheck.error) return res.status(400).json({ success: false, message: prioCheck.error });
  const itCheck = requirePositiveInt(req.body?.IT_Office_ID, 'مكتب تكنولوجيا المعلومات');
  if (itCheck.error) return res.status(400).json({ success: false, message: itCheck.error });

  const submitterType = req.body?.submitterType;
  const subIdCheck = requirePositiveInt(req.body?.submitterId, 'مقدم الطلب');
  if (subIdCheck.error) return res.status(400).json({ success: false, message: subIdCheck.error });
  if (!['student', 'teacher', 'admin'].includes(submitterType)) {
    return res.status(400).json({ success: false, message: 'يجب تحديد نوع مقدم الطلب (طالب / هيئة تدريس / إداري).' });
  }

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Issue_Type', sql.NVarChar(100), issueCheck.value)
      .input('Priority', sql.NVarChar(20), prioCheck.value)
      .input('IT_Office_ID', sql.Int, itCheck.value)
      .input('Student_ID', sql.Int, submitterType === 'student' ? subIdCheck.value : null)
      .input('Teacher_ID', sql.Int, submitterType === 'teacher' ? subIdCheck.value : null)
      .input('Admin_ID', sql.Int, submitterType === 'admin' ? subIdCheck.value : null)
      .query(`
        INSERT INTO dbo.IT_Tickets (Issue_Type, Priority, IT_Office_ID, Student_ID, Teacher_ID, Admin_ID)
        OUTPUT INSERTED.*
        VALUES (@Issue_Type, @Priority, @IT_Office_ID, @Student_ID, @Teacher_ID, @Admin_ID)
      `);
    return res.status(201).json({ success: true, message: 'تم فتح تذكرة الدعم الفني بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'مكتب تكنولوجيا المعلومات أو مقدم الطلب غير موجود.');
  }
}));

router.put('/tickets/:id', canAccessOps, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف التذكرة غير صالح.' });
  const statusCheck = requireString(req.body?.Status, 'حالة التذكرة', 30);
  if (statusCheck.error) return res.status(400).json({ success: false, message: statusCheck.error });
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('id', sql.Int, id)
      .input('Status', sql.NVarChar(30), statusCheck.value)
      .query('UPDATE dbo.IT_Tickets SET Status = @Status OUTPUT INSERTED.* WHERE Ticket_ID = @id');
    if (result.recordset.length === 0) return res.status(404).json({ success: false, message: 'التذكرة غير موجودة.' });
    return res.json({ success: true, message: 'تم تحديث حالة التذكرة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/tickets/:id', canAccessOps, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف التذكرة غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.IT_Tickets WHERE Ticket_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'التذكرة غير موجودة.' });
    return res.json({ success: true, message: 'تم حذف التذكرة بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

/* Equipment */
router.post('/equipment', canAccessOps, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Name, 'اسم الجهاز / المعدة', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });
  const typeCheck = requireString(req.body?.Type, 'النوع', 100);
  if (typeCheck.error) return res.status(400).json({ success: false, message: typeCheck.error });
  const dateCheck = requireDate(req.body?.Purchase_Date, 'تاريخ الشراء');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });
  const roomCheck = optionalPositiveId(req.body?.Room_ID, 'القاعة / المعمل');
  if (roomCheck.error) return res.status(400).json({ success: false, message: roomCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Type', sql.NVarChar(100), typeCheck.value)
      .input('Purchase_Date', sql.Date, dateCheck.value)
      .input('Room_ID', sql.Int, roomCheck.value)
      .query('INSERT INTO dbo.Equipment (Name, Type, Purchase_Date, Room_ID) OUTPUT INSERTED.* VALUES (@Name, @Type, @Purchase_Date, @Room_ID)');
    return res.status(201).json({ success: true, message: 'تمت إضافة الجهاز بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'القاعة المحددة غير موجودة.');
  }
}));

router.delete('/equipment/:id', canAccessOps, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الجهاز غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Equipment WHERE Equipment_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'الجهاز غير موجود.' });
    return res.json({ success: true, message: 'تم حذف الجهاز بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن الحذف لوجود طلبات صيانة مرتبطة بهذا الجهاز.');
  }
}));

/* Maintenance */
router.post('/maintenance', canAccessOps, asyncHandler(async (req, res) => {
  const descCheck = optionalString(req.body?.Description, 'وصف الصيانة');
  if (descCheck.error) return res.status(400).json({ success: false, message: descCheck.error });
  const dateCheck = requireDate(req.body?.Request_Date, 'تاريخ الطلب');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });
  const offCheck = requirePositiveInt(req.body?.Office_ID, 'الإدارة الطالبة');
  if (offCheck.error) return res.status(400).json({ success: false, message: offCheck.error });
  const eqCheck = optionalPositiveId(req.body?.Equipment_ID, 'الجهاز');
  if (eqCheck.error) return res.status(400).json({ success: false, message: eqCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Description', sql.NVarChar(sql.MAX), descCheck.value)
      .input('Request_Date', sql.Date, dateCheck.value)
      .input('Office_ID', sql.Int, offCheck.value)
      .input('Equipment_ID', sql.Int, eqCheck.value)
      .query('INSERT INTO dbo.Maintenance (Description, Request_Date, Office_ID, Equipment_ID) OUTPUT INSERTED.* VALUES (@Description, @Request_Date, @Office_ID, @Equipment_ID)');
    return res.status(201).json({ success: true, message: 'تم تسجيل طلب الصيانة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'الإدارة أو الجهاز المحدد غير موجود.');
  }
}));

router.put('/maintenance/:id', canAccessOps, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الطلب غير صالح.' });
  const statusCheck = requireString(req.body?.Status, 'حالة الصيانة', 30);
  if (statusCheck.error) return res.status(400).json({ success: false, message: statusCheck.error });
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('id', sql.Int, id)
      .input('Status', sql.NVarChar(30), statusCheck.value)
      .query('UPDATE dbo.Maintenance SET Status = @Status OUTPUT INSERTED.* WHERE Maintenance_ID = @id');
    if (result.recordset.length === 0) return res.status(404).json({ success: false, message: 'طلب الصيانة غير موجود.' });
    return res.json({ success: true, message: 'تم تحديث حالة الصيانة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/maintenance/:id', canAccessOps, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الطلب غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Maintenance WHERE Maintenance_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'طلب الصيانة غير موجود.' });
    return res.json({ success: true, message: 'تم حذف طلب الصيانة بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
