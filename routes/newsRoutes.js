const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const canManageNews = requireRoles('admin', 'pr_media');
const { requireString, requireDate, optionalPositiveId } = require('../utils/validators');

router.get('/', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT
      n.News_ID,
      n.Title,
      n.Content,
      n.Publish_Date,
      n.Site_ID,
      w.URL AS Site_URL
    FROM dbo.Institute_News n
    INNER JOIN dbo.Institute_Website w ON w.Site_ID = n.Site_ID
    ORDER BY n.Publish_Date DESC, n.News_ID DESC
  `);
  res.json({ success: true, data: result.recordset });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الخبر غير صالح.' });

  const pool = await getPool();
  const result = await pool.request()
    .input('News_ID', sql.Int, id)
    .query(`
      SELECT n.*, w.URL AS Site_URL
      FROM dbo.Institute_News n
      INNER JOIN dbo.Institute_Website w ON w.Site_ID = n.Site_ID
      WHERE n.News_ID = @News_ID
    `);
  if (result.recordset.length === 0) {
    return res.status(404).json({ success: false, message: 'الخبر غير موجود.' });
  }
  res.json({ success: true, data: result.recordset[0] });
}));

router.post('/', canManageNews, asyncHandler(async (req, res) => {
  const titleCheck = requireString(req.body?.Title, 'عنوان الخبر', 200);
  if (titleCheck.error) return res.status(400).json({ success: false, message: titleCheck.error });

  const contentCheck = requireString(req.body?.Content, 'محتوى الخبر');
  if (contentCheck.error) return res.status(400).json({ success: false, message: contentCheck.error });

  const dateCheck = requireDate(req.body?.Publish_Date, 'تاريخ النشر');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const siteCheck = optionalPositiveId(req.body?.Site_ID, 'معرف الموقع');
  if (siteCheck.error) return res.status(400).json({ success: false, message: siteCheck.error });

  const pool = await getPool();
  let siteId = siteCheck.value;
  if (!siteId) {
    const siteRes = await pool.request().query('SELECT TOP (1) Site_ID FROM dbo.Institute_Website ORDER BY Site_ID ASC');
    siteId = siteRes.recordset[0]?.Site_ID || null;
  }

  if (!siteId) {
    return res.status(400).json({
      success: false,
      message: 'يرجى تسجيل بيانات الموقع الإلكتروني للمعهد في قسم "بيانات المعهد" أولاً قبل نشر الأخبار (بسبب ارتباط جدول الأخبار بجدول Institute_Website).'
    });
  }

  try {
    const result = await pool.request()
      .input('Title', sql.NVarChar(200), titleCheck.value)
      .input('Content', sql.NVarChar(sql.MAX), contentCheck.value)
      .input('Publish_Date', sql.Date, dateCheck.value)
      .input('Site_ID', sql.Int, siteId)
      .query(`
        INSERT INTO dbo.Institute_News (Title, Content, Publish_Date, Site_ID)
        OUTPUT INSERTED.*
        VALUES (@Title, @Content, @Publish_Date, @Site_ID)
      `);
    return res.status(201).json({ success: true, message: 'تم نشر الخبر بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'معرف الموقع الإلكتروني المحدد غير موجود.');
  }
}));

router.put('/:id', canManageNews, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الخبر غير صالح.' });

  const titleCheck = requireString(req.body?.Title, 'عنوان الخبر', 200);
  if (titleCheck.error) return res.status(400).json({ success: false, message: titleCheck.error });

  const contentCheck = requireString(req.body?.Content, 'محتوى الخبر');
  if (contentCheck.error) return res.status(400).json({ success: false, message: contentCheck.error });

  const dateCheck = requireDate(req.body?.Publish_Date, 'تاريخ النشر');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('News_ID', sql.Int, id)
      .input('Title', sql.NVarChar(200), titleCheck.value)
      .input('Content', sql.NVarChar(sql.MAX), contentCheck.value)
      .input('Publish_Date', sql.Date, dateCheck.value)
      .query(`
        UPDATE dbo.Institute_News
        SET Title = @Title, Content = @Content, Publish_Date = @Publish_Date
        OUTPUT INSERTED.*
        WHERE News_ID = @News_ID
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'الخبر غير موجود.' });
    }
    return res.json({ success: true, message: 'تم تحديث الخبر بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

router.delete('/:id', canManageNews, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الخبر غير صالح.' });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('News_ID', sql.Int, id)
      .query('DELETE FROM dbo.Institute_News WHERE News_ID = @News_ID');
    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({ success: false, message: 'الخبر غير موجود.' });
    }
    return res.json({ success: true, message: 'تم حذف الخبر بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
