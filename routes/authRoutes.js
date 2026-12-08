const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const {
  ROLE_LABELS,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  requireRoles
} = require('../middleware/auth');

const loginAttempts = new Map();
const MAX_ATTEMPTS = 15;
const WINDOW_MS = 15 * 60 * 1000;

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function getConfiguredAccounts() {
  const specs = [
    { role: 'admin', userEnv: 'ADMIN_USERNAME', hashEnv: 'ADMIN_PASSWORD_HASH' },
    { role: 'dean', userEnv: 'DEAN_USERNAME', hashEnv: 'DEAN_PASSWORD_HASH' },
    { role: 'student_affairs', userEnv: 'STUDENT_AFFAIRS_USERNAME', hashEnv: 'STUDENT_AFFAIRS_PASSWORD_HASH' },
    { role: 'finance', userEnv: 'FINANCE_USERNAME', hashEnv: 'FINANCE_PASSWORD_HASH' },
    { role: 'control', userEnv: 'CONTROL_USERNAME', hashEnv: 'CONTROL_PASSWORD_HASH' },
    { role: 'hr', userEnv: 'HR_USERNAME', hashEnv: 'HR_PASSWORD_HASH' },
    { role: 'youth_care', userEnv: 'YOUTH_CARE_USERNAME', hashEnv: 'YOUTH_CARE_PASSWORD_HASH' },
    { role: 'pr_media', userEnv: 'PR_MEDIA_USERNAME', hashEnv: 'PR_MEDIA_PASSWORD_HASH' },
    { role: 'secretariat', userEnv: 'SECRETARIAT_USERNAME', hashEnv: 'SECRETARIAT_PASSWORD_HASH' },
    { role: 'operations', userEnv: 'OPERATIONS_USERNAME', hashEnv: 'OPERATIONS_PASSWORD_HASH' }
  ];
  return specs
    .map((s) => ({
      role: s.role,
      username: process.env[s.userEnv],
      hash: process.env[s.hashEnv]
    }))
    .filter((a) => a.username && a.hash);
}

router.post('/login', (req, res) => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      success: false,
      message: 'تم تجاوز الحد الأقصى لمحاولات تسجيل الدخول. يرجى المحاولة بعد 15 دقيقة.'
    });
  }

  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    return res.status(400).json({
      success: false,
      message: 'يرجى إدخال اسم المستخدم وكلمة المرور.'
    });
  }

  const accounts = getConfiguredAccounts();
  if (accounts.length === 0) {
    return res.status(500).json({
      success: false,
      message: 'بيانات الحسابات غير مهيأة في إعدادات الخادم (.env).'
    });
  }

  const cleanUser = username.trim();
  const inputUserBuf = Buffer.from(cleanUser, 'utf8');
  let matchedAccount = null;

  for (const acc of accounts) {
    const accBuf = Buffer.from(acc.username, 'utf8');
    const sameUser = inputUserBuf.length === accBuf.length && crypto.timingSafeEqual(inputUserBuf, accBuf);
    if (sameUser && verifyPassword(password, acc.hash)) {
      matchedAccount = acc;
      break;
    }
  }

  if (!matchedAccount) {
    return res.status(401).json({
      success: false,
      message: 'اسم المستخدم أو كلمة المرور غير صحيحة.'
    });
  }

  loginAttempts.delete(ip);
  setSessionCookie(res, matchedAccount.username, matchedAccount.role);
  return res.json({
    success: true,
    message: 'تم تسجيل الدخول بنجاح.',
    data: {
      username: matchedAccount.username,
      role: matchedAccount.role,
      roleLabel: ROLE_LABELS[matchedAccount.role] || matchedAccount.role
    }
  });
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  return res.json({ success: true, message: 'تم تسجيل الخروج بنجاح.' });
});

router.get('/me', requireRoles('admin', 'dean', 'student_affairs', 'finance', 'control', 'hr', 'youth_care', 'pr_media', 'secretariat', 'operations'), (req, res) => {
  return res.json({
    success: true,
    data: {
      username: req.user.username,
      role: req.user.role,
      roleLabel: req.user.roleLabel
    }
  });
});

module.exports = router;
