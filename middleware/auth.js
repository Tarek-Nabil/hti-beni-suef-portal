const crypto = require('crypto');

const COOKIE_NAME = 'hti_admin_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

const ROLE_LABELS = {
  admin: 'مدير النظام',
  dean: 'عميد المعهد',
  student_affairs: 'شؤون الطلبة',
  finance: 'الشؤون المالية',
  control: 'الكنترول',
  hr: 'الموارد البشرية',
  youth_care: 'رعاية الشباب',
  pr_media: 'العلاقات العامة والتسويق',
  secretariat: 'الأمانة العامة',
  operations: 'الأمن وتكنولوجيا المعلومات'
};

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET غير مضبوط أو غير آمن في ملف .env');
  }
  return secret;
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      cookies[key] = decodeURIComponent(val);
    }
  });
  return cookies;
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function verifyPassword(password, storedHash) {
  if (!password || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const stored = Buffer.from(keyHex, 'hex');
    return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function setSessionCookie(res, username, role) {
  const token = signToken({
    username,
    role,
    exp: Date.now() + SESSION_TTL_MS
  });
  const isProd = process.env.NODE_ENV === 'production';
  const flags = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  ];
  if (isProd) flags.push('Secure');
  res.setHeader('Set-Cookie', flags.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const session = verifyToken(cookies[COOKIE_NAME]);
      if (!session) {
        return res.status(401).json({
          success: false,
          message: 'غير مصرح: يرجى تسجيل الدخول أولاً.'
        });
      }
      if (session.role !== 'admin' && !allowedRoles.includes(session.role)) {
        return res.status(403).json({
          success: false,
          message: 'صلاحيات غير كافية للوصول إلى هذا القسم.'
        });
      }
      req.user = {
        ...session,
        roleLabel: ROLE_LABELS[session.role] || session.role
      };
      return next();
    } catch (err) {
      console.error('Auth error:', err.message);
      return res.status(500).json({
        success: false,
        message: 'خطأ في إعدادات المصادقة على الخادم.'
      });
    }
  };
}

const requireAdmin = requireRoles('admin');

module.exports = {
  ROLE_LABELS,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  requireRoles,
  requireAdmin
};
