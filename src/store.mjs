import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { contactEmail } from './config.mjs';
import { articles, changeKinds, demoExperts, languages, modalities, queueLanes, sources, topics } from './content.mjs';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const terminal = ['completed', 'no_show', 'canceled', 'closed'];
const transitions = {
  new: ['reviewing', 'canceled', 'closed'],
  reviewing: ['confirmed', 'canceled', 'closed'],
  confirmed: ['confirmed', 'completed', 'no_show', 'canceled'],
};
const freshWeek = (now) => {
  const date = new Date(now + 7 * HOUR);
  const weekday = (date.getUTCDay() + 6) % 7;
  const start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - weekday) - 7 * HOUR;
  return [new Date(start).toISOString(), new Date(start + 7 * DAY).toISOString()];
};
const contactModes = ['email', 'phone'];
const usernamePattern = /^[a-z0-9][a-z0-9._-]{2,39}$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const accessTokenPattern = /^[0-9a-f]{64}$/;
const iso = (time = Date.now()) => new Date(time).toISOString();
const text = (value) => typeof value === 'string' ? value.trim() : '';
const oneOf = (value, options) => Object.hasOwn(options, value);
const hashPassword = (password, salt) => scryptSync(password, salt, 64);

export class FormError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

function profileFromRow(row) {
  if (!row) return null;
  return {
    ...row, topics: JSON.parse(row.topics), modalities: JSON.parse(row.modalities),
    languages: JSON.parse(row.languages), open: Boolean(row.open), published: Boolean(row.published),
    verified: Boolean(row.verified), demo: Boolean(row.demo),
    photo: existsSync(new URL(`../public/experts/${row.slug}.webp`, import.meta.url)) ? `/assets/experts/${row.slug}.webp` : null,
  };
}

function parseSlot(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+07:00`);
  if (!Number.isFinite(date.valueOf()) || new Date(date.valueOf() + 7 * HOUR).toISOString().slice(0, 16) !== value) return null;
  return date;
}

const schema = `
CREATE TABLE IF NOT EXISTS experts (
  slug TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, topics TEXT NOT NULL,
  modalities TEXT NOT NULL, languages TEXT NOT NULL, price INTEGER NOT NULL, minutes INTEGER NOT NULL,
  summary TEXT NOT NULL, credentials TEXT NOT NULL, open INTEGER NOT NULL, published INTEGER NOT NULL,
  verified INTEGER NOT NULL, demo INTEGER NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS booking_requests (
  code TEXT PRIMARY KEY, request_key TEXT NOT NULL UNIQUE, fingerprint TEXT NOT NULL,
  expert_slug TEXT REFERENCES experts(slug), modality TEXT NOT NULL, contact_mode TEXT NOT NULL,
  contact TEXT, display_name TEXT, time_preference TEXT NOT NULL, source TEXT NOT NULL,
  status TEXT NOT NULL, assigned_to TEXT, due_at TEXT NOT NULL, first_response_at TEXT,
  policy_version TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1, demo INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS booking_queue ON booking_requests(demo,status,due_at);
CREATE TABLE IF NOT EXISTS appointments (
  code TEXT PRIMARY KEY REFERENCES booking_requests(code), expert_slug TEXT NOT NULL REFERENCES experts(slug),
  start_at TEXT NOT NULL, end_at TEXT NOT NULL, price INTEGER NOT NULL, meeting TEXT, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS appointment_overlap ON appointments(expert_slug,start_at,end_at);
CREATE TABLE IF NOT EXISTS booking_events (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL REFERENCES booking_requests(code), actor TEXT NOT NULL,
  from_status TEXT, to_status TEXT NOT NULL, action TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL REFERENCES booking_requests(code), kind TEXT NOT NULL,
  status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notification_queue ON notifications(code,status);
CREATE TABLE IF NOT EXISTS staff (
  username TEXT PRIMARY KEY, role TEXT NOT NULL, expert_slug TEXT REFERENCES experts(slug),
  salt TEXT NOT NULL, password_hash BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES staff(username), csrf TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS limits (
  bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS metrics (
  day TEXT NOT NULL, event TEXT NOT NULL, source TEXT NOT NULL, demo INTEGER NOT NULL, value INTEGER NOT NULL,
  PRIMARY KEY(day,event,source,demo)
);
CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS article_reviews (
  slug TEXT PRIMARY KEY, writer TEXT NOT NULL, reviewer TEXT NOT NULL, published INTEGER NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS access_events (
  id INTEGER PRIMARY KEY, actor TEXT NOT NULL, resource TEXT NOT NULL, action TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tracking_access (
  code TEXT PRIMARY KEY REFERENCES booking_requests(code), token_hash TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS booking_changes (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL REFERENCES booking_requests(code), kind TEXT NOT NULL,
  requested_start_at TEXT, status TEXT NOT NULL, created_at TEXT NOT NULL, resolved_at TEXT, resolved_by TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_change ON booking_changes(code) WHERE status='pending';
CREATE INDEX IF NOT EXISTS booking_changes_history ON booking_changes(code,id DESC);
`;

export function createStore(config) {
  if (config.dbPath !== ':memory:') mkdirSync(dirname(config.dbPath), { recursive: true });
  const db = new DatabaseSync(config.dbPath);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  db.exec(schema);
  const demoFlag = Number(config.demo);
  const mode = config.demo ? 'demo' : 'production';
  db.prepare("INSERT OR IGNORE INTO settings VALUES ('mode',?)").run(mode);
  if (db.prepare("SELECT value FROM settings WHERE name='mode'").get().value !== mode) {
    db.close();
    throw new Error('Demo và production phải dùng hai kho dữ liệu khác nhau.');
  }
  const digest = (value) => createHmac('sha256', config.secret).update(value).digest('hex');
  const dummySalt = randomBytes(16).toString('hex');

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  const expertInsert = db.prepare(`
    INSERT INTO experts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(slug) DO UPDATE SET name=excluded.name,role=excluded.role,topics=excluded.topics,
      modalities=excluded.modalities,languages=excluded.languages,price=excluded.price,
      minutes=excluded.minutes,summary=excluded.summary,credentials=excluded.credentials,open=excluded.open,
      published=excluded.published,verified=excluded.verified,updated_at=excluded.updated_at
    WHERE experts.demo=excluded.demo
  `);
  function insertExpert(item) {
    expertInsert.run(item.slug, item.name, item.role, JSON.stringify(item.topics), JSON.stringify(item.modalities),
      JSON.stringify(item.languages), item.price, item.minutes, item.summary, item.credentials,
      Number(item.open), Number(item.published), Number(item.verified), Number(item.demo), iso());
  }
  if (config.demo) {
    for (const item of demoExperts) {
      if (!db.prepare('SELECT 1 FROM experts WHERE slug=?').get(item.slug)) {
        insertExpert({ ...item, published: true, verified: false, demo: true });
      }
    }
  }
  const candidateOwner = db.prepare('SELECT * FROM staff WHERE username=?').get('admin');
  if (!candidateOwner || !timingSafeEqual(Buffer.from(candidateOwner.password_hash), hashPassword(config.adminPassword, candidateOwner.salt))) {
    setStaff('admin', config.adminPassword, 'owner');
  }

  function getExpert(slug, publicOnly = true) {
    const result = profileFromRow(db.prepare('SELECT * FROM experts WHERE slug=? AND demo=?').get(slug, demoFlag));
    if (publicOnly && (!result?.published || (!config.demo && !result.verified))) return null;
    return result;
  }

  function listExperts({ publicOnly = true } = {}) {
    const filter = publicOnly ? 'AND published=1 AND (verified=1 OR demo=1)' : '';
    return db.prepare(`SELECT * FROM experts WHERE demo=? ${filter} ORDER BY open DESC, name`).all(demoFlag).map(profileFromRow);
  }

  function saveExpert(raw, previousSlug) {
    const slug = text(raw.slug);
    const existing = previousSlug ? getExpert(previousSlug, false) : null;
    if (previousSlug && !existing) throw new FormError(404, 'Không tìm thấy hồ sơ.');
    const item = {
      slug, name: text(raw.name), role: text(raw.role), summary: text(raw.summary), credentials: text(raw.credentials),
      price: Number(raw.price), minutes: Number(raw.minutes), open: raw.open === '1',
      published: raw.published === '1', verified: raw.verified === '1', demo: config.demo,
      topics: Object.keys(topics).filter((key) => raw[`topic_${key}`] === '1'),
      languages: Object.keys(languages).filter((key) => raw[`lang_${key}`] === '1'),
      modalities: Object.keys(modalities).filter((key) => raw[`mode_${key}`] === '1'),
    };
    if (!slugPattern.test(slug) || slug.length > 65 || slug === 'moi' || (existing && existing.slug !== slug)) {
      throw new FormError(422, 'Slug cần dùng chữ thường không dấu, số và dấu gạch ngang. Slug đã tạo được giữ cố định.');
    }
    if (!existing && db.prepare('SELECT 1 FROM experts WHERE slug=?').get(slug)) throw new FormError(409, 'Slug đã được sử dụng.');
    if (!item.name || item.name.length > 80 || !item.role || item.role.length > 120 || !item.summary ||
        item.summary.length > 1200 || item.credentials.length > 1500 || !text(raw.price) ||
        !Number.isInteger(item.price) || item.price < 0 || item.price > 100_000_000 ||
        !Number.isInteger(item.minutes) || item.minutes < 15 || item.minutes > 240 ||
        !item.topics.length || !item.languages.length || !item.modalities.length) {
      throw new FormError(422, 'Kiểm tra tên, vai trò, mô tả, giá, thời lượng, lĩnh vực, ngôn ngữ và hình thức.');
    }
    if (!config.demo && item.published && (!item.verified || !item.credentials)) {
      throw new FormError(422, 'Hồ sơ công khai cần được xác minh và có thông tin chuyên môn.');
    }
    insertExpert(item);
    return getExpert(slug, false);
  }

  function bookingEnabled() {
    return config.bookingOpen && db.prepare("SELECT value FROM settings WHERE name='paused'").get()?.value !== 'yes';
  }

  function setPaused(paused) {
    db.prepare("INSERT INTO settings VALUES ('paused',?) ON CONFLICT(name) DO UPDATE SET value=excluded.value").run(paused ? 'yes' : 'no');
  }

  function rateLimit(namespace, identity, limit, window) {
    const now = Date.now();
    const expiration = (Math.floor(now / window) + 1) * window;
    const key = digest(`${namespace}:${identity}:${expiration}`);
    const result = db.prepare(`
      INSERT INTO limits VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits
    `).get(key, expiration);
    db.prepare('DELETE FROM limits WHERE expires_at<=?').run(now);
    return result.hits <= limit;
  }

  function addMetric(event, source = 'direct', now = Date.now()) {
    const day = iso(now + 7 * HOUR).slice(0, 10);
    db.prepare(`INSERT INTO metrics VALUES (?,?,?,?,1)
      ON CONFLICT(day,event,source,demo) DO UPDATE SET value=value+1`).run(day, event, source, demoFlag);
  }

  function addHistory(code, actor, from, to, action, at) {
    db.prepare('INSERT INTO booking_events(code,actor,from_status,to_status,action,created_at) VALUES (?,?,?,?,?,?)')
      .run(code, actor, from, to, action, at);
  }

  function queueNotification(code, kind, at) {
    db.prepare('INSERT INTO notifications(code,kind,status,created_at,updated_at) VALUES (?,?,\'pending\',?,?)').run(code, kind, at, at);
  }

  function trackingHash(token) {
    return digest(`tracking-token:${token}`);
  }

  function trackingPath(code, token) {
    return `/theo-doi/${code}#${token}`;
  }

  function saveTracking(code, token, now) {
    db.prepare(`INSERT INTO tracking_access VALUES (?,?,?) ON CONFLICT(code)
      DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at`)
      .run(code, trackingHash(token), now + config.trackingDays * DAY);
  }

  function trackingAccess(code, token) {
    if (typeof token !== 'string' || !accessTokenPattern.test(token)) return null;
    return db.prepare(`SELECT t.expires_at FROM tracking_access t JOIN booking_requests r USING(code)
      WHERE t.code=? AND t.token_hash=? AND t.expires_at>? AND r.demo=? AND r.contact IS NOT NULL`)
      .get(code, trackingHash(token), Date.now(), demoFlag) ?? null;
  }

  function customerView(code, token) {
    if (!trackingAccess(code, token)) return null;
    const row = db.prepare(`SELECT r.code,r.status,r.modality,r.due_at,r.first_response_at,r.created_at,r.version,
      e.name AS expert_name,a.start_at,a.end_at,a.meeting,a.price FROM booking_requests r
      LEFT JOIN experts e ON e.slug=r.expert_slug LEFT JOIN appointments a USING(code) WHERE r.code=?`).get(code);
    const changes = db.prepare(`SELECT kind,requested_start_at,status,created_at,resolved_at FROM booking_changes
      WHERE code=? ORDER BY id DESC LIMIT 8`).all(code);
    return { ...row, changes, csrf: digest(`tracking-form:${code}:${token}`),
      canCancel: ['new', 'reviewing', 'confirmed'].includes(row.status) && (!row.start_at || row.start_at > iso()),
      canReschedule: row.status === 'confirmed' && row.start_at > iso() };
  }

  function requestChange(code, token, raw) {
    return transaction(() => {
      const view = customerView(code, token);
      if (!view) throw new FormError(404, 'Liên kết theo dõi không còn hiệu lực.');
      const kind = text(raw.kind);
      if (!oneOf(kind, changeKinds)) throw new FormError(422, 'Chọn đổi giờ hoặc hủy.');
      const suggested = kind === 'reschedule' ? parseSlot(text(raw.requestedSlot)) : null;
      if (kind === 'reschedule' && (!suggested || suggested <= new Date() || suggested.toISOString() === view.start_at)) {
        throw new FormError(422, 'Chọn một giờ mới trong tương lai theo giờ Việt Nam.');
      }
      const suggestedAt = suggested?.toISOString() ?? null;
      const pending = view.changes.find((change) => change.status === 'pending');
      if (pending) {
        if (pending.kind === kind && pending.requested_start_at === suggestedAt) return;
        throw new FormError(409, 'Điều phối đang xử lý một đề nghị của bạn.');
      }
      if (view.version !== Number(raw.version)) throw new FormError(409, 'Lịch vừa thay đổi. Vui lòng xem lại trước khi gửi.');
      if ((kind === 'reschedule' && !view.canReschedule) || (kind === 'cancel' && !view.canCancel)) {
        throw new FormError(409, 'Trạng thái lịch hiện tại không cho phép gửi đề nghị này.');
      }
      const now = iso();
      db.prepare(`INSERT INTO booking_changes(code,kind,requested_start_at,status,created_at)
        VALUES (?,?,?,'pending',?)`).run(code, kind, suggestedAt, now);
      db.prepare('UPDATE booking_requests SET version=version+1,updated_at=? WHERE code=?').run(now, code);
      addHistory(code, 'customer', view.status, view.status, `customer_${kind}`, now);
    });
  }

  function newBooking(raw, address) {
    const key = text(raw.requestKey);
    const expertSlug = text(raw.expertSlug) || null;
    const modality = text(raw.modality);
    const contactMode = text(raw.contactMode);
    const contact = contactMode === 'phone' ? text(raw.contact).replace(/[ .()-]/g, '') : text(raw.contact).toLowerCase();
    const displayName = text(raw.displayName);
    const preference = text(raw.timePreference);
    const source = oneOf(text(raw.source), sources) ? text(raw.source) : 'direct';
    const fields = {};
    if (!uuidPattern.test(key)) throw new FormError(422, 'Phiên gửi đã hết hiệu lực. Vui lòng mở lại biểu mẫu.');
    if (expertSlug && (!slugPattern.test(expertSlug) || expertSlug.length > 65)) fields.expertSlug = 'Chọn một hồ sơ hợp lệ.';
    if (!oneOf(modality, modalities)) fields.modality = 'Chọn hình thức tư vấn.';
    if (!contactModes.includes(contactMode)) fields.contactMode = 'Chọn email hoặc điện thoại.';
    if (contactMode === 'email' && (!contactEmail.test(contact) || contact.length > 180)) fields.contact = 'Nhập địa chỉ email hợp lệ.';
    if (contactMode === 'phone' && !/^\+?[0-9]{9,15}$/.test(contact)) fields.contact = 'Nhập số điện thoại hợp lệ.';
    if (config.demo && contactMode === 'email' && !/@(?:example\.(?:com|net|org)|[^@]+\.test|[^@]+\.invalid)$/.test(contact)) {
      fields.contact = 'Bản demo chỉ nhận email mẫu, ví dụ ban@example.com.';
    }
    if (config.demo && contactMode === 'phone' && contact !== '0900000000') fields.contact = 'Bản demo chỉ nhận số mẫu 0900000000.';
    if (displayName.length > 60) fields.displayName = 'Tên xưng hô tối đa 60 ký tự.';
    if (!['', 'morning', 'afternoon', 'evening'].includes(preference)) fields.timePreference = 'Chọn một khoảng giờ hợp lệ.';
    if (raw.acknowledge !== '1' && raw.acknowledge !== true) fields.acknowledge = 'Xác nhận đã đọc thông tin trước khi gửi.';
    if (Object.keys(fields).length) throw new FormError(422, 'Kiểm tra các trường được đánh dấu.', fields);
    const fingerprint = digest(JSON.stringify([expertSlug, modality, contactMode, contact, displayName, preference, source]));
    return transaction(() => {
      const prior = db.prepare('SELECT code,fingerprint,due_at,demo FROM booking_requests WHERE request_key=?').get(key);
      if (prior) {
        if (prior.fingerprint !== fingerprint || prior.demo !== demoFlag) throw new FormError(409, 'Nội dung khác yêu cầu trước. Hãy mở lại biểu mẫu để gửi yêu cầu mới.');
        const token = digest(`tracking-initial:${prior.code}:${key}`);
        const path = trackingAccess(prior.code, token) ? trackingPath(prior.code, token) : null;
        return { code: prior.code, status: 'new', dueAt: prior.due_at, created: false, trackingPath: path };
      }
      if (!bookingEnabled()) throw new FormError(503, 'Trị Liệu đang tạm dừng nhận yêu cầu mới.');
      const candidates = listExperts().filter((item) => item.open && item.modalities.includes(modality));
      if (expertSlug ? !candidates.some((item) => item.slug === expertSlug) : !config.matching || candidates.length === 0) {
        throw new FormError(409, 'Lựa chọn này hiện chưa nhận yêu cầu. Vui lòng xem lại danh sách chuyên gia.');
      }
      if (!rateLimit('booking', address, 12, HOUR)) return null;
      const now = Date.now();
      const code = `TL-${randomBytes(8).toString('hex').toUpperCase()}`;
      const dueAt = iso(now + config.slaHours * HOUR);
      db.prepare(`INSERT INTO booking_requests(
        code,request_key,fingerprint,expert_slug,modality,contact_mode,contact,display_name,time_preference,
        source,status,due_at,policy_version,created_at,updated_at,demo
      ) VALUES (?,?,?,?,?,?,?,?,?,?,'new',?,?,?,?,?)`).run(code, key, fingerprint, expertSlug, modality, contactMode,
        contact, displayName, preference, source, dueAt, config.policyVersion, iso(now), iso(now), demoFlag);
      addHistory(code, 'system', null, 'new', 'received', iso(now));
      queueNotification(code, 'follow_up', iso(now));
      addMetric('booking_sent', source, now);
      const token = digest(`tracking-initial:${code}:${key}`);
      saveTracking(code, token, now);
      return { code, status: 'new', dueAt, created: true, trackingPath: trackingPath(code, token) };
    });
  }

  function requestDetail(code) {
    const booking = db.prepare('SELECT * FROM booking_requests WHERE code=? AND demo=?').get(code, demoFlag);
    if (!booking) return null;
    return {
      ...booking,
      appointment: db.prepare('SELECT * FROM appointments WHERE code=?').get(code),
      history: db.prepare('SELECT * FROM booking_events WHERE code=? ORDER BY id DESC').all(code),
      notices: db.prepare('SELECT * FROM notifications WHERE code=? ORDER BY id DESC').all(code),
      pendingChange: db.prepare("SELECT * FROM booking_changes WHERE code=? AND status='pending'").get(code) ?? null,
      trackingExpiresAt: db.prepare('SELECT expires_at FROM tracking_access WHERE code=?').get(code)?.expires_at ?? null,
    };
  }

  function workQueueSql() {
    return `WITH work AS (
      SELECT r.code,r.status,r.first_response_at,r.due_at,r.assigned_to,e.name AS expert_name,
        c.kind AS change_kind,c.created_at AS change_at,
        EXISTS(SELECT 1 FROM notifications n WHERE n.code=r.code AND n.status='pending') AS needs_contact,
        (r.status IN ('new','reviewing') AND r.first_response_at IS NULL) AS waiting
      FROM booking_requests r LEFT JOIN experts e ON e.slug=r.expert_slug
      LEFT JOIN booking_changes c ON c.code=r.code AND c.status='pending'
      WHERE r.demo=?
    ), classified AS (
      SELECT *, waiting AND due_at<=? AS overdue, waiting AND due_at>? AND due_at<=? AS soon FROM work
    )`;
  }

  function queue(filter, lane = 'all', at = Date.now()) {
    const statusFilter = ['new', 'reviewing', 'confirmed', ...terminal].includes(filter) ? filter : null;
    const condition = {
      all: '1', priority: '(waiting OR change_kind IS NOT NULL OR needs_contact)', overdue: 'overdue',
      changes: 'change_kind IS NOT NULL', soon: 'soon', waiting: 'waiting', notices: 'needs_contact',
    };
    const where = condition[oneOf(lane, queueLanes) ? lane : 'all'];
    return db.prepare(`${workQueueSql()} SELECT * FROM classified
      WHERE (${where}) AND (? IS NULL OR status=?) ORDER BY
      CASE WHEN overdue THEN 0 WHEN change_kind IS NOT NULL THEN 1 WHEN soon THEN 2
        WHEN waiting THEN 3 WHEN needs_contact THEN 4 ELSE 5 END,
      CASE WHEN NOT overdue AND change_kind IS NOT NULL THEN change_at ELSE due_at END ASC, code ASC LIMIT 100`)
      .all(demoFlag, iso(at), iso(at), iso(at + config.queueSoonHours * HOUR), statusFilter, statusFilter);
  }

  function queueCounts(at = Date.now()) {
    return db.prepare(`${workQueueSql()} SELECT
      count(*) AS "all",count(*) FILTER(WHERE waiting OR change_kind IS NOT NULL OR needs_contact) AS priority,
      count(*) FILTER(WHERE overdue) AS overdue,count(*) FILTER(WHERE soon) AS soon,
      count(*) FILTER(WHERE waiting) AS waiting,count(*) FILTER(WHERE change_kind IS NOT NULL) AS changes,
      count(*) FILTER(WHERE needs_contact) AS notices FROM classified`)
      .get(demoFlag, iso(at), iso(at), iso(at + config.queueSoonHours * HOUR));
  }

  function resolveChange(booking, actor, status, now) {
    db.prepare('UPDATE booking_changes SET status=?,resolved_at=?,resolved_by=? WHERE id=? AND status=\'pending\'')
      .run(status, now, actor, booking.pendingChange.id);
  }

  function updateBooking(code, raw, actor) {
    return transaction(() => {
      const booking = requestDetail(code);
      if (!booking) throw new FormError(404, 'Không tìm thấy yêu cầu.');
      if (booking.version !== Number(raw.version)) throw new FormError(409, 'Yêu cầu vừa được cập nhật. Tải lại dữ liệu trước khi thao tác.');
      const action = text(raw.action);
      const now = iso();
      if (action === 'rotate_tracking') {
        if (!booking.contact || raw.verifiedRecipient !== '1') throw new FormError(422, 'Đối chiếu người nhận với thông tin liên hệ trước khi cấp lại liên kết.');
        const token = randomBytes(32).toString('hex');
        saveTracking(code, token, Date.now());
        db.prepare('UPDATE booking_requests SET version=version+1 WHERE code=?').run(code);
        addHistory(code, actor, booking.status, booking.status, 'rotate_tracking', now);
        return { trackingPath: trackingPath(code, token) };
      }
      if (action === 'decline_change') {
        if (!booking.pendingChange || booking.pendingChange.id !== Number(raw.changeId)) {
          throw new FormError(409, 'Đề nghị đã được cập nhật hoặc không còn tồn tại.');
        }
        resolveChange(booking, actor, 'declined', now);
        queueNotification(code, 'change_declined', now);
        db.prepare('UPDATE booking_requests SET version=version+1,updated_at=? WHERE code=?').run(now, code);
        addHistory(code, actor, booking.status, booking.status, action, now);
        return;
      }
      if (action === 'notice_done') {
        const notice = db.prepare("UPDATE notifications SET status='done',updated_at=? WHERE code=? AND id=? AND status='pending'")
          .run(now, code, Number(raw.noticeId));
        if (!notice.changes) throw new FormError(409, 'Thông báo đã được xử lý hoặc không còn tồn tại.');
        db.prepare('UPDATE booking_requests SET version=version+1,updated_at=? WHERE code=?').run(now, code);
        addHistory(code, actor, booking.status, booking.status, 'notice_done', now);
        return;
      }
      const next = action === 'responded' ? 'reviewing' : action;
      const canRespond = action === 'responded' && ['new', 'reviewing'].includes(booking.status) && !booking.first_response_at;
      if (!canRespond && (action === 'responded' || !transitions[booking.status]?.includes(next))) {
        throw new FormError(409, 'Trạng thái hiện tại không cho phép thao tác này.');
      }
      if (next === 'confirmed' && !booking.first_response_at) throw new FormError(422, 'Ghi nhận lần liên hệ đầu trước khi xác nhận.');
      if (['completed', 'no_show'].includes(next) && (!booking.appointment || booking.appointment.start_at > now)) {
        throw new FormError(422, 'Chỉ ghi kết quả sau khi lịch đã tới giờ.');
      }
      let expertSlug = booking.expert_slug;
      if (next === 'confirmed') {
        if (booking.pendingChange?.kind === 'cancel') throw new FormError(409, 'Xử lý đề nghị hủy trước khi xác nhận hoặc đổi giờ.');
        const expert = getExpert(text(raw.expertSlug) || expertSlug || '', false);
        const date = parseSlot(text(raw.slot));
        const meeting = text(raw.meeting);
        if (!expert || !expert.modalities.includes(booking.modality) || !date || date <= new Date() ||
            meeting.length > 500 || !meeting) {
          throw new FormError(422, 'Chọn chuyên gia có hình thức phù hợp, thời gian tương lai và nơi hoặc cách tham gia.');
        }
        const existingExpert = booking.appointment?.expert_slug === expert.slug;
        if (!existingExpert && (!expert.published || !expert.open || (!expert.demo && !expert.verified))) {
          throw new FormError(409, 'Chuyên gia này hiện không tiếp nhận lịch mới.');
        }
        expertSlug = expert.slug;
        const start = date.toISOString();
        if (booking.pendingChange?.kind === 'reschedule' && booking.appointment?.start_at === start) {
          throw new FormError(422, 'Cần chọn giờ khác để xử lý đề nghị đổi lịch.');
        }
        const end = iso(date.valueOf() + expert.minutes * 60_000);
        const overlap = db.prepare(`SELECT 1 FROM appointments a JOIN booking_requests r ON a.code=r.code
          WHERE a.expert_slug=? AND a.code<>? AND r.status='confirmed' AND a.start_at<? AND a.end_at>?`)
          .get(expertSlug, code, end, start);
        if (overlap) throw new FormError(409, 'Khung giờ bị trùng. Chọn giờ khác trước khi xác nhận.');
        const price = existingExpert ? booking.appointment.price : expert.price;
        db.prepare(`INSERT INTO appointments VALUES (?,?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET
          expert_slug=excluded.expert_slug,start_at=excluded.start_at,end_at=excluded.end_at,
          price=excluded.price,meeting=excluded.meeting,updated_at=excluded.updated_at`)
          .run(code, expertSlug, start, end, price, meeting, now);
        db.prepare(`UPDATE notifications SET status='superseded',updated_at=?
          WHERE code=? AND kind IN ('confirmation','reschedule') AND status='pending'`).run(now, code);
        queueNotification(code, booking.status === 'confirmed' ? 'reschedule' : 'confirmation', now);
      }
      if (terminal.includes(next)) {
        db.prepare(`UPDATE notifications SET status='superseded',updated_at=?
          WHERE code=? AND kind IN ('confirmation','reschedule') AND status='pending'`).run(now, code);
      }
      if (next === 'canceled' && booking.appointment) queueNotification(code, 'cancellation', now);
      if (booking.pendingChange) {
        const kind = booking.pendingChange.kind;
        if ((kind === 'reschedule' && next === 'confirmed') || (kind === 'cancel' && next === 'canceled')) {
          resolveChange(booking, actor, 'accepted', now);
          if (next === 'canceled' && !booking.appointment) queueNotification(code, 'cancellation', now);
        } else if (terminal.includes(next)) {
          resolveChange(booking, actor, 'closed', now);
        }
      }
      if (canRespond || terminal.includes(next)) {
        db.prepare(`UPDATE notifications SET status='done',updated_at=? WHERE code=? AND kind='follow_up' AND status='pending'`).run(now, code);
      }
      const assigned = booking.assigned_to || actor;
      const firstResponse = canRespond ? now : booking.first_response_at;
      db.prepare(`UPDATE booking_requests SET status=?,expert_slug=?,assigned_to=?,first_response_at=?,updated_at=?,
        version=version+1 WHERE code=?`).run(next, expertSlug, assigned, firstResponse, now, code);
      addHistory(code, actor, booking.status, next, action, now);
    });
  }

  function setStaff(username, password, role, expertSlug = null) {
    if (!usernamePattern.test(username) || !['owner', 'coordinator', 'expert'].includes(role) ||
        typeof password !== 'string' || password.length < 16 || password.length > 512 ||
        (role === 'expert' && !getExpert(expertSlug || '', false))) {
      throw new Error('Kiểm tra tên đăng nhập, mật khẩu tối thiểu 16 ký tự, vai trò và hồ sơ được phân công.');
    }
    const salt = randomBytes(16).toString('hex');
    transaction(() => {
      db.prepare(`INSERT INTO staff VALUES (?,?,?,?,?) ON CONFLICT(username) DO UPDATE SET
        role=excluded.role,expert_slug=excluded.expert_slug,salt=excluded.salt,password_hash=excluded.password_hash`)
        .run(username, role, expertSlug, salt, hashPassword(password, salt));
      db.prepare('DELETE FROM sessions WHERE username=?').run(username);
    });
  }

  function login(username, password, address) {
    if (!rateLimit('login-ip', address, 12, HOUR) || !rateLimit('login-account', username, 20, HOUR)) {
      throw new FormError(429, 'Bạn đã thử đăng nhập nhiều lần. Vui lòng thử lại sau.');
    }
    const account = db.prepare('SELECT * FROM staff WHERE username=?').get(username);
    if (password.length > 512) return null;
    const candidate = hashPassword(password, account?.salt || dummySalt);
    if (!account || !timingSafeEqual(candidate, Buffer.from(account.password_hash))) return null;
    const token = randomBytes(32).toString('hex');
    const csrf = randomBytes(24).toString('hex');
    db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?,?,?,?)').run(digest(token), username, csrf, Date.now() + 8 * HOUR);
    return token;
  }

  function session(token) {
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
    return db.prepare(`SELECT staff.username,staff.role,staff.expert_slug,sessions.csrf FROM sessions
      JOIN staff USING(username) WHERE token_hash=? AND expires_at>?`).get(digest(token), Date.now()) ?? null;
  }

  function logout(token) {
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token));
  }

  function publicArticles(all = false) {
    const entries = db.prepare('SELECT * FROM article_reviews').all();
    return articles.map((item) => ({ ...item, review: entries.find((entry) => entry.slug === item.slug) }))
      .filter((item) => all || config.demo || item.review?.published);
  }

  function reviewArticle(slug, raw) {
    if (!articles.some((item) => item.slug === slug)) throw new FormError(404, 'Không tìm thấy bài.');
    const writer = text(raw.writer);
    const reviewer = text(raw.reviewer);
    const published = raw.published === '1';
    if (writer.length > 100 || reviewer.length > 100 || (published && (!writer || !reviewer))) {
      throw new FormError(422, 'Cần tên người viết và người duyệt trước khi xuất bản.');
    }
    db.prepare(`INSERT INTO article_reviews VALUES (?,?,?,?,?) ON CONFLICT(slug) DO UPDATE SET
      writer=excluded.writer,reviewer=excluded.reviewer,published=excluded.published,updated_at=excluded.updated_at`)
      .run(slug, writer, reviewer, Number(published), iso());
  }

  function dashboard() {
    const [start, end] = freshWeek(Date.now());
    const now = iso();
    return {
      requests: db.prepare('SELECT count(*) AS n FROM booking_requests WHERE demo=? AND created_at>=? AND created_at<?').get(demoFlag, start, end).n,
      confirmed: db.prepare(`SELECT count(DISTINCT h.code) AS n FROM booking_events h JOIN booking_requests r USING(code)
        WHERE r.demo=? AND h.to_status='confirmed' AND h.from_status<>'confirmed' AND h.created_at>=? AND h.created_at<?`).get(demoFlag, start, end).n,
      completed: db.prepare(`SELECT count(*) AS n FROM appointments a JOIN booking_requests r USING(code)
        WHERE r.demo=? AND r.status='completed' AND a.start_at>=? AND a.start_at<?`).get(demoFlag, start, end).n,
      overdue: db.prepare("SELECT count(*) AS n FROM booking_requests WHERE demo=? AND first_response_at IS NULL AND status IN ('new','reviewing') AND due_at<?").get(demoFlag, now).n,
      channels: db.prepare(`SELECT source,event,SUM(value) AS value FROM metrics WHERE demo=? AND day>=? AND day<?
        GROUP BY source,event ORDER BY source,event`).all(demoFlag, iso(Date.parse(start) + 7 * HOUR).slice(0, 10), iso(Date.parse(end) + 7 * HOUR).slice(0, 10)),
    };
  }

  function agenda(slug) {
    return db.prepare(`SELECT a.start_at,a.end_at,a.meeting,r.modality,r.status FROM appointments a
      JOIN booking_requests r USING(code) WHERE a.expert_slug=? AND r.demo=? AND r.status='confirmed'
      AND a.end_at>=? ORDER BY a.start_at LIMIT 100`).all(slug, demoFlag, iso());
  }

  function auditRead(actor, resource) {
    db.prepare("INSERT INTO access_events(actor,resource,action,created_at) VALUES (?,?,'read',?)").run(actor, resource, iso());
  }

  function redact(apply) {
    const cutoff = iso(Date.now() - config.retentionDays * DAY);
    const criteria = "(contact IS NOT NULL OR display_name IS NOT NULL) AND status IN ('completed','no_show','canceled','closed') AND updated_at<? AND demo=?";
    return transaction(() => {
      const count = db.prepare(`SELECT count(*) AS total FROM booking_requests WHERE ${criteria}`).get(cutoff, demoFlag).total;
      if (apply) {
        db.prepare(`DELETE FROM tracking_access WHERE code IN (SELECT code FROM booking_requests WHERE ${criteria})`).run(cutoff, demoFlag);
        db.prepare(`UPDATE booking_changes SET requested_start_at=NULL WHERE code IN (SELECT code FROM booking_requests WHERE ${criteria})`).run(cutoff, demoFlag);
        db.prepare(`UPDATE appointments SET meeting=NULL WHERE code IN (SELECT code FROM booking_requests WHERE ${criteria})`).run(cutoff, demoFlag);
        db.prepare(`UPDATE booking_requests SET contact=NULL,display_name=NULL,time_preference='',fingerprint='',request_key=code WHERE ${criteria}`).run(cutoff, demoFlag);
      }
      return count;
    });
  }

  return {
    getExpert, listExperts, saveExpert, bookingEnabled, setPaused, addMetric, rateLimit, newBooking, requestDetail,
    queue, queueCounts, updateBooking, trackingAccess, customerView, requestChange,
    login, logout, session, setStaff, publicArticles, reviewArticle, dashboard, agenda, auditRead, redact,
    close: () => db.close(),
  };
}
