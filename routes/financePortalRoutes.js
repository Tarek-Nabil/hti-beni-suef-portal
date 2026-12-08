const express = require('express');
const router = express.Router();
const { sql, getPool, asyncHandler, parseId, sendSqlError } = require('../utils/dbHelpers');
const { requireRoles } = require('../middleware/auth');
const {
  requireString,
  requireDate,
  requirePositiveInt,
  requireDecimal
} = require('../utils/validators');

const canAccessFinance = requireRoles('admin', 'finance');

router.get('/overview', canAccessFinance, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const [summaryRes, paymentsRes, byMethodRes] = await Promise.all([
    pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Payments) AS paymentsCount,
        (SELECT ISNULL(SUM(CAST(Amount AS DECIMAL(18,2))), 0) FROM dbo.Payments) AS totalRevenue,
        (SELECT ISNULL(AVG(CAST(Amount AS DECIMAL(18,2))), 0) FROM dbo.Payments) AS avgPayment,
        (SELECT COUNT(*) FROM dbo.Students) AS studentsCount
    `),
    pool.request().query(`
      SELECT p.Payment_ID, p.Amount, p.Payment_Date, p.Method, p.Student_ID, s.Name AS Student_Name, s.Email AS Student_Email
      FROM dbo.Payments p
      INNER JOIN dbo.Students s ON s.Student_ID = p.Student_ID
      ORDER BY p.Payment_Date DESC, p.Payment_ID DESC
    `),
    pool.request().query(`
      SELECT Method, COUNT(*) AS Count, SUM(CAST(Amount AS DECIMAL(18,2))) AS Total
      FROM dbo.Payments
      GROUP BY Method
    `)
  ]);

  res.json({
    success: true,
    data: {
      summary: summaryRes.recordset[0],
      payments: paymentsRes.recordset,
      byMethod: byMethodRes.recordset
    }
  });
}));

router.post('/payments', canAccessFinance, asyncHandler(async (req, res) => {
  const amountCheck = requireDecimal(req.body?.Amount, 'المبلغ', { min: 0, exclusiveMin: true, max: 99999999.99 });
  if (amountCheck.error) return res.status(400).json({ success: false, message: amountCheck.error });

  const dateCheck = requireDate(req.body?.Payment_Date, 'تاريخ السداد');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const methodCheck = requireString(req.body?.Method, 'طريقة الدفع', 50);
  if (methodCheck.error) return res.status(400).json({ success: false, message: methodCheck.error });

  const studentCheck = requirePositiveInt(req.body?.Student_ID, 'الطالب');
  if (studentCheck.error) return res.status(400).json({ success: false, message: studentCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Amount', sql.Decimal(10, 2), amountCheck.value)
      .input('Payment_Date', sql.Date, dateCheck.value)
      .input('Method', sql.NVarChar(50), methodCheck.value)
      .input('Student_ID', sql.Int, studentCheck.value)
      .query(`
        INSERT INTO dbo.Payments (Amount, Payment_Date, Method, Student_ID)
        OUTPUT INSERTED.*
        VALUES (@Amount, @Payment_Date, @Method, @Student_ID)
      `);
    return res.status(201).json({ success: true, message: 'تم تسجيل عملية السداد بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'الطالب المحدد غير موجود.');
  }
}));

router.put('/payments/:id', canAccessFinance, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الدفعة غير صالح.' });

  const amountCheck = requireDecimal(req.body?.Amount, 'المبلغ', { min: 0, exclusiveMin: true, max: 99999999.99 });
  if (amountCheck.error) return res.status(400).json({ success: false, message: amountCheck.error });

  const dateCheck = requireDate(req.body?.Payment_Date, 'تاريخ السداد');
  if (dateCheck.error) return res.status(400).json({ success: false, message: dateCheck.error });

  const methodCheck = requireString(req.body?.Method, 'طريقة الدفع', 50);
  if (methodCheck.error) return res.status(400).json({ success: false, message: methodCheck.error });

  const studentCheck = requirePositiveInt(req.body?.Student_ID, 'الطالب');
  if (studentCheck.error) return res.status(400).json({ success: false, message: studentCheck.error });

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('Payment_ID', sql.Int, id)
      .input('Amount', sql.Decimal(10, 2), amountCheck.value)
      .input('Payment_Date', sql.Date, dateCheck.value)
      .input('Method', sql.NVarChar(50), methodCheck.value)
      .input('Student_ID', sql.Int, studentCheck.value)
      .query(`
        UPDATE dbo.Payments
        SET Amount = @Amount, Payment_Date = @Payment_Date, Method = @Method, Student_ID = @Student_ID
        OUTPUT INSERTED.*
        WHERE Payment_ID = @Payment_ID
      `);
    if (result.recordset.length === 0) return res.status(404).json({ success: false, message: 'عملية السداد غير موجودة.' });
    return res.json({ success: true, message: 'تم تحديث عملية السداد بنجاح.', data: result.recordset[0] });
  } catch (err) {
    return sendSqlError(res, err, 'الطالب المحدد غير موجود.');
  }
}));

router.delete('/payments/:id', canAccessFinance, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'معرف الدفعة غير صالح.' });
  try {
    const pool = await getPool();
    const result = await pool.request().input('id', sql.Int, id).query('DELETE FROM dbo.Payments WHERE Payment_ID = @id');
    if (result.rowsAffected[0] === 0) return res.status(404).json({ success: false, message: 'عملية السداد غير موجودة.' });
    return res.json({ success: true, message: 'تم حذف عملية السداد بنجاح.' });
  } catch (err) {
    return sendSqlError(res, err);
  }
}));

module.exports = router;
