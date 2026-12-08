
require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const { getPool } = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const instituteRoutes = require('./routes/instituteRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const teachingStaffRoutes = require('./routes/teachingStaffRoutes');
const studentRoutes = require('./routes/studentRoutes');
const adminStaffRoutes = require('./routes/adminStaffRoutes');
const classroomRoutes = require('./routes/classroomRoutes');
const newsRoutes = require('./routes/newsRoutes');
const eventsRoutes = require('./routes/eventsRoutes');
const statsRoutes = require('./routes/statsRoutes');
const deanPortalRoutes = require('./routes/deanPortalRoutes');
const studentAffairsPortalRoutes = require('./routes/studentAffairsPortalRoutes');
const financePortalRoutes = require('./routes/financePortalRoutes');
const controlPortalRoutes = require('./routes/controlPortalRoutes');
const hrPortalRoutes = require('./routes/hrPortalRoutes');
const operationsPortalRoutes = require('./routes/operationsPortalRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Support multiple allowed origins separated by commas in .env
const allowedOrigins = (process.env.ALLOWED_ORIGIN || `http://localhost:${PORT}`)
    .split(',')
    .map(origin => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
});

// CORS configuration
app.use(cors({
    origin: (origin, callback) => {
        // Allow requests without an Origin header (e.g. server-to-server)
        if (!origin) {
            return callback(null, true);
        }

        const normalizedOrigin = origin.replace(/\/$/, '');

        if (allowedOrigins.includes(normalizedOrigin)) {
            return callback(null, true);
        }

        console.log('Blocked Origin:', origin);
        return callback(new Error('CORS policy blocked this origin'));
    },
    credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Static assets & HTML pages
app.use(express.static(path.join(__dirname, 'public')));

// REST API endpoints
app.use('/api/auth', authRoutes);
app.use('/api', instituteRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/teaching-staff', teachingStaffRoutes);
app.use('/api/students', studentRoutes);
app.use('/api', adminStaffRoutes);
app.use('/api/classrooms', classroomRoutes);
app.use('/api/news', newsRoutes);
app.use('/api', eventsRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/portals/dean', deanPortalRoutes);
app.use('/api/portals/student-affairs', studentAffairsPortalRoutes);
app.use('/api/portals/finance', financePortalRoutes);
app.use('/api/portals/control', controlPortalRoutes);
app.use('/api/portals/hr', hrPortalRoutes);
app.use('/api/portals/operations', operationsPortalRoutes);

// Health check
app.get('/api/health', async (req, res) => {
    try {
        const pool = await getPool();
        await pool.request().query('SELECT 1 AS ok');

        res.json({
            success: true,
            status: 'ok'
        });
    } catch (err) {
        console.error('Health check failed:', err);

        res.status(503).json({
            success: false,
            status: 'unavailable',
            message: 'تعذر الاتصال بقاعدة البيانات.'
        });
    }
});

// Admin Dashboard shortcut
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
    if (err && err.message && err.message.includes('CORS')) {
        return res.status(403).json({
            success: false,
            message: 'مصدر الطلب غير مسموح به.'
        });
    }

    console.error('Unhandled error:', err);

    return res.status(500).json({
        success: false,
        message: 'حدث خطأ غير متوقع في الخادم.'
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`HTI Beni Suef server running on http://localhost:${PORT}`);
    console.log('Allowed Origins:', allowedOrigins);
});
