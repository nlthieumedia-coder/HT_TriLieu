import { resolve } from 'node:path';
import { isIP } from 'node:net';

export const contactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function boundedInt(value, fallback, min, max, name) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(`Cấu hình ${name} phải là số nguyên trong khoảng ${min}–${max}.`);
  }
  return number;
}

export function loadConfig(env = process.env) {
  const mode = env.APP_MODE ?? 'demo';
  if (!['demo', 'production'].includes(mode)) throw new Error('APP_MODE không hợp lệ.');
  const demo = mode === 'demo';
  const host = env.HOST ?? '127.0.0.1';
  const port = boundedInt(env.PORT, 3000, 0, 65535, 'PORT');
  const origin = env.APP_ORIGIN || `http://localhost:${port}`;
  const url = new URL(origin);
  if (url.origin !== origin || (!demo && url.protocol !== 'https:')) {
    throw new Error('APP_ORIGIN phải là origin, dùng HTTPS trong production.');
  }
  if (demo && !['127.0.0.1', '::1', 'localhost'].includes(host)) {
    throw new Error('Chế độ demo chỉ chạy trên loopback.');
  }
  if (!demo && (!env.APP_SECRET || env.APP_SECRET.length < 32 || !env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 16)) {
    throw new Error('Production cần APP_SECRET tối thiểu 32 ký tự và ADMIN_PASSWORD tối thiểu 16 ký tự.');
  }
  if (!demo && (!env.OPERATOR_NAME?.trim() || !contactEmail.test(env.PRIVACY_EMAIL ?? '') ||
      !contactEmail.test(env.SUPPORT_EMAIL ?? '') || !env.POLICY_VERSION?.trim())) {
    throw new Error('Production cần đơn vị vận hành, email hỗ trợ, email quyền riêng tư và phiên bản chính sách.');
  }
  if (env.TRUST_PROXY_IP && !isIP(env.TRUST_PROXY_IP)) throw new Error('TRUST_PROXY_IP phải là địa chỉ IP.');
  return {
    demo, host, port, origin,
    dbPath: env.DB_PATH === ':memory:' ? ':memory:' : resolve(env.DB_PATH ?? './data/tri-lieu.sqlite'),
    secret: env.APP_SECRET || 'local-demo-key-only-never-use-in-production',
    adminPassword: env.ADMIN_PASSWORD || 'tri-lieu-demo-2026',
    operator: env.OPERATOR_NAME?.trim() || 'Trị Liệu',
    supportEmail: env.SUPPORT_EMAIL || '',
    privacyEmail: env.PRIVACY_EMAIL || '',
    policyVersion: env.POLICY_VERSION?.trim() || 'demo-v1',
    retentionDays: boundedInt(env.RETENTION_DAYS, 90, 1, 3650, 'RETENTION_DAYS'),
    slaHours: boundedInt(env.SLA_HOURS, 24, 1, 168, 'SLA_HOURS'),
    trackingDays: boundedInt(env.TRACKING_DAYS, 30, 1, 365, 'TRACKING_DAYS'),
    queueSoonHours: boundedInt(env.QUEUE_SOON_HOURS, 2, 1, 48, 'QUEUE_SOON_HOURS'),
    bookingOpen: env.BOOKING_OPEN === undefined ? demo : env.BOOKING_OPEN === 'true',
    matching: env.ALLOW_MATCHING === undefined ? demo : env.ALLOW_MATCHING === 'true',
    trustProxyIp: env.TRUST_PROXY_IP || '',
  };
}
