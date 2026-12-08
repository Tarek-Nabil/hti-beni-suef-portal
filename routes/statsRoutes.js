const express = require('express');
const router = express.Router();
const { getPool, asyncHandler } = require('../utils/dbHelpers');

router.get('/', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const [countsRes, staffByDeptRes, roomsRes, adminByOfficeRes] = await Promise.all([
    pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Departments) AS departments,
        (SELECT COUNT(*) FROM dbo.Teaching_Staff) AS teachingStaff,
        (SELECT COUNT(*) FROM dbo.Administrative_Staff) AS adminStaff,
        (SELECT COUNT(*) FROM dbo.Administrative_Offices) AS offices,
        (SELECT COUNT(*) FROM dbo.Classrooms) AS classrooms,
        (SELECT ISNULL(SUM(Capacity), 0) FROM dbo.Classrooms) AS totalCapacity,
        (SELECT COUNT(*) FROM dbo.Activities) AS activities,
        (SELECT COUNT(*) FROM dbo.Competitions) AS competitions,
        (SELECT COUNT(*) FROM dbo.Institute_News) AS news,
        (SELECT COUNT(*) FROM dbo.Courses) AS courses,
        (SELECT COUNT(*) FROM dbo.Students) AS students,
        (SELECT COUNT(*) FROM dbo.Student_Projects) AS projects
    `),
    pool.request().query(`
      SELECT d.Dept_ID, d.Dept_Name, COUNT(ts.Teacher_ID) AS Staff_Count
      FROM dbo.Departments d
      LEFT JOIN dbo.Teaching_Staff ts ON ts.Dept_ID = d.Dept_ID
      GROUP BY d.Dept_ID, d.Dept_Name
      ORDER BY d.Dept_ID ASC
    `),
    pool.request().query(`
      SELECT Room_Name, Capacity
      FROM dbo.Classrooms
    `),
    pool.request().query(`
      SELECT o.Office_ID, o.Office_Name, COUNT(a.Admin_ID) AS Staff_Count
      FROM dbo.Administrative_Offices o
      LEFT JOIN dbo.Administrative_Staff a ON a.Office_ID = o.Office_ID
      GROUP BY o.Office_ID, o.Office_Name
      ORDER BY o.Office_ID ASC
    `)
  ]);

  const roomCategories = {
    'مدرجات': { count: 0, capacity: 0 },
    'قاعات': { count: 0, capacity: 0 },
    'صالات': { count: 0, capacity: 0 },
    'معامل': { count: 0, capacity: 0 },
    'أخرى': { count: 0, capacity: 0 }
  };

  for (const r of roomsRes.recordset) {
    const name = r.Room_Name || '';
    let key = 'أخرى';
    if (name.includes('مدرج')) key = 'مدرجات';
    else if (name.includes('معمل')) key = 'معامل';
    else if (name.includes('صالة')) key = 'صالات';
    else if (name.includes('قاعة')) key = 'قاعات';
    roomCategories[key].count += 1;
    roomCategories[key].capacity += Number(r.Capacity || 0);
  }

  const roomsByCategory = Object.entries(roomCategories)
    .filter(([, val]) => val.count > 0)
    .map(([category, val]) => ({ category, count: val.count, capacity: val.capacity }));

  res.json({
    success: true,
    data: {
      counts: countsRes.recordset[0],
      staffByDepartment: staffByDeptRes.recordset,
      roomsByCategory,
      adminByOffice: adminByOfficeRes.recordset
    }
  });
}));

module.exports = router;
