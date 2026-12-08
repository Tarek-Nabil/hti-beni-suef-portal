const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const canManageClassrooms = requireRoles('admin', 'secretariat');
const { requireString, requirePositiveInt } = require('../utils/validators');

router.get('/', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT
      c.Room_ID,
      c.Room_Name,
      c.Capacity,
      c.Building,
      (SELECT COUNT(*) FROM dbo.Equipment e WHERE e.Room_ID = c.Room_ID) AS Equipment_Count
    FROM dbo.Classrooms c
    ORDER BY c.Room_ID ASC
  `);
  res.json({ success: true, data: result.recordset });
}));

router.post('/', canManageClassrooms, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Room_Name, 'اسم القاعة / المعمل', 100);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const capCheck = requirePositiveInt(req.body?.Capacity, 'السعة');
  if (capCheck.error) return res.status(400).json({ success: false, message: capCheck.error });

  const bldgCheck = requireString(req.body?.Building, 'المبنى', 100);
  if (bldgCheck.error) return res.status(400).json({ success: false, message: bldgCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Room_Name', sql.NVarChar(100), nameCheck.value)
      .input('Capacity', sql.Int, capCheck.value)
      .input('Building', sql.NVarChar(100), bldgCheck.value)
      .query(`
        INSERT INTO dbo.Classrooms (Room_Name, Capacity, Building)
        OUTPUT INSERTED.*
        VALUES (@Room_Name, @Capacity, @Building)
      `);
    return res.status(201).json({ success: true, message: 'تمت إضافة القاعة/المعمل بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.put('/:id', canManageClassrooms, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف القاعة غير صالح.' });

  const nameCheck = requireString(req.body?.Room_Name, 'اسم القاعة / المعمل', 100);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const capCheck = requirePositiveInt(req.body?.Capacity, 'السعة');
  if (capCheck.error) return res.status(400).json({ success: false, message: capCheck.error });

  const bldgCheck = requireString(req.body?.Building, 'المبنى', 100);
  if (bldgCheck.error) return res.status(400).json({ success: false, message: bldgCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Room_ID', sql.Int, id)
      .input('Room_Name', sql.NVarChar(100), nameCheck.value)
      .input('Capacity', sql.Int, capCheck.value)
      .input('Building', sql.NVarChar(100), bldgCheck.value)
      .query(`
        UPDATE dbo.Classrooms
        SET Room_Name = @Room_Name, Capacity = @Capacity, Building = @Building
        OUTPUT INSERTED.*
        WHERE Room_ID = @Room_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'القاعة غير موجودة.' });
    }
    return res.json({ success: true, message: 'تم تحديث بيانات القاعة بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/:id', canManageClassrooms, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف القاعة غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Room_ID', sql.Int, id)
      .query('DELETE FROM dbo.Classrooms WHERE Room_ID = @Room_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'القاعة غير موجودة.' });
    }
    return res.json({ success: true, message: 'تم حذف القاعة بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err, 'لا يمكن حذف القاعة لوجود جداول دراسية أو أجهزة مرتبطة بها.');
  }
}));

module.exports = router;
