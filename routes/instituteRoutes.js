const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, sendSqlError, getDefaultInstituteId } = require('../utils/dbHelpers');
const { requireAdmin, requireRoles } = require('../middleware/auth');
const canManageDean = requireRoles('admin', 'dean');
const canManageWebsite = requireRoles('admin', 'pr_media');
const { requireString, optionalString, requireEmail } = require('../utils/validators');

router.get('/institute', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const [instRes, deanRes, siteRes, libRes, clinicRes, cafeRes, itRes, ctrlRes, affairsRes] = await Promise.all([
    pool.request().query('SELECT TOP (1) Institute_ID, Name, Address, Phone FROM dbo.Institute ORDER BY Institute_ID ASC'),
    pool.request().query('SELECT TOP (1) Dean_ID, Name, Phone, Email, Institute_ID FROM dbo.Dean ORDER BY Dean_ID ASC'),
    pool.request().query('SELECT TOP (1) Site_ID, URL, Admin_Contact, Last_Update, Institute_ID FROM dbo.Institute_Website ORDER BY Site_ID ASC'),
    pool.request().query('SELECT Library_ID, Name, Location, Opening_Hours FROM dbo.Library ORDER BY Library_ID ASC'),
    pool.request().query('SELECT Clinic_ID, Doctor_Name, Location, Working_Hours FROM dbo.Medical_Clinic ORDER BY Clinic_ID ASC'),
    pool.request().query('SELECT Cafeteria_ID, Name, Location, Opening_Hours FROM dbo.Cafeteria ORDER BY Cafeteria_ID ASC'),
    pool.request().query('SELECT IT_Office_ID, Office_Name, Manager, Location FROM dbo.IT_Office ORDER BY IT_Office_ID ASC'),
    pool.request().query('SELECT Control_ID, Office_Name, Manager, Location FROM dbo.Control_Office ORDER BY Control_ID ASC'),
    pool.request().query('SELECT Affairs_ID, Office_Name, Manager, Phone FROM dbo.Student_Affairs ORDER BY Affairs_ID ASC')
  ]);

  res.json({
    success: true,
    data: {
      institute: instRes.recordset[0] || null,
      dean: deanRes.recordset[0] || null,
      website: siteRes.recordset[0] || null,
      facilities: {
        libraries: libRes.recordset,
        clinics: clinicRes.recordset,
        cafeterias: cafeRes.recordset,
        itOffices: itRes.recordset,
        controlOffices: ctrlRes.recordset,
        studentAffairs: affairsRes.recordset
      }
    }
  });
}));

router.put('/institute', requireAdmin, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Name, 'اسم المعهد', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const addrCheck = requireString(req.body?.Address, 'العنوان', 250);
  if (addrCheck.error) return res.status(400).json({ success: false, message: addrCheck.error });

  const phoneCheck = optionalString(req.body?.Phone, 'رقم الهاتف', 20);
  if (phoneCheck.error) return res.status(400).json({ success: false, message: phoneCheck.error });

  const pool = await getPool();
  const instituteId = await getDefaultInstituteId();
  if (!instituteId) {
    return res.status(404).json({ success: false, message: 'لم يتم العثور على سجل المعهد في قاعدة البيانات.' });
  }

  try {
    await pool.request()
      .input('Institute_ID', sql.Int, instituteId)
      .input('Name', sql.NVarChar(150), nameCheck.value)
      .input('Address', sql.NVarChar(250), addrCheck.value)
      .input('Phone', sql.NVarChar(20), phoneCheck.value)
      .query(`
        UPDATE dbo.Institute
        SET Name = @Name, Address = @Address, Phone = @Phone
        WHERE Institute_ID = @Institute_ID
      `);

    return res.json({ success: true, message: 'تم تحديث بيانات المعهد بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.put('/dean', canManageDean, asyncHandler(async (req, res) => {
  const nameCheck = requireString(req.body?.Name, 'اسم العميد', 150);
  if (nameCheck.error) return res.status(400).json({ success: false, message: nameCheck.error });

  const emailCheck = requireEmail(req.body?.Email, 'البريد الإلكتروني', 150);
  if (emailCheck.error) return res.status(400).json({ success: false, message: emailCheck.error });

  const phoneCheck = optionalString(req.body?.Phone, 'الهاتف', 20);
  if (phoneCheck.error) return res.status(400).json({ success: false, message: phoneCheck.error });

  const pool = await getPool();
  const instituteId = await getDefaultInstituteId();
  if (!instituteId) {
    return res.status(404).json({ success: false, message: 'لم يتم العثور على سجل المعهد.' });
  }

  try {
    const existing = await pool.request()
      .input('Institute_ID', sql.Int, instituteId)
      .query('SELECT TOP (1) Dean_ID FROM dbo.Dean WHERE Institute_ID = @Institute_ID');

    if (existing.recordset.length > 0) {
      await pool.request()
        .input('Dean_ID', sql.Int, existing.recordset[0].Dean_ID)
        .input('Name', sql.NVarChar(150), nameCheck.value)
        .input('Phone', sql.NVarChar(20), phoneCheck.value)
        .input('Email', sql.NVarChar(150), emailCheck.value)
        .query(`
          UPDATE dbo.Dean
          SET Name = @Name, Phone = @Phone, Email = @Email
          WHERE Dean_ID = @Dean_ID
        `);
    } else {
      await pool.request()
        .input('Name', sql.NVarChar(150), nameCheck.value)
        .input('Phone', sql.NVarChar(20), phoneCheck.value)
        .input('Email', sql.NVarChar(150), emailCheck.value)
        .input('Institute_ID', sql.Int, instituteId)
        .query(`
          INSERT INTO dbo.Dean (Name, Phone, Email, Institute_ID)
          VALUES (@Name, @Phone, @Email, @Institute_ID)
        `);
    }
    return res.json({ success: true, message: 'تم حفظ بيانات عميد المعهد بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.put('/website', canManageWebsite, asyncHandler(async (req, res) => {
  const urlCheck = requireString(req.body?.URL, 'رابط الموقع (URL)', 255);
  if (urlCheck.error) return res.status(400).json({ success: false, message: urlCheck.error });

  const contactCheck = optionalString(req.body?.Admin_Contact, 'مسؤول الموقع', 150);
  if (contactCheck.error) return res.status(400).json({ success: false, message: contactCheck.error });

  const pool = await getPool();
  const instituteId = await getDefaultInstituteId();
  if (!instituteId) {
    return res.status(404).json({ success: false, message: 'لم يتم العثور على سجل المعهد.' });
  }

  try {
    const existing = await pool.request()
      .input('Institute_ID', sql.Int, instituteId)
      .query('SELECT TOP (1) Site_ID FROM dbo.Institute_Website WHERE Institute_ID = @Institute_ID');

    if (existing.recordset.length > 0) {
      await pool.request()
        .input('Site_ID', sql.Int, existing.recordset[0].Site_ID)
        .input('URL', sql.NVarChar(255), urlCheck.value)
        .input('Admin_Contact', sql.NVarChar(150), contactCheck.value)
        .query(`
          UPDATE dbo.Institute_Website
          SET URL = @URL, Admin_Contact = @Admin_Contact, Last_Update = SYSUTCDATETIME()
          WHERE Site_ID = @Site_ID
        `);
    } else {
      await pool.request()
        .input('URL', sql.NVarChar(255), urlCheck.value)
        .input('Admin_Contact', sql.NVarChar(150), contactCheck.value)
        .input('Institute_ID', sql.Int, instituteId)
        .query(`
          INSERT INTO dbo.Institute_Website (URL, Admin_Contact, Last_Update, Institute_ID)
          VALUES (@URL, @Admin_Contact, SYSUTCDATETIME(), @Institute_ID)
        `);
    }
    return res.json({ success: true, message: 'تم حفظ بيانات الموقع الإلكتروني بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
