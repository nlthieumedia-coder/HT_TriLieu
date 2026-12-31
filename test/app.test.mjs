import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { makeApp } from '../src/server.mjs';
import { loadConfig } from '../src/config.mjs';

function booking(overrides = {}) {
  return {
    requestKey: randomUUID(), expertSlug: 'an-nhien', modality: 'online',
    contactMode: 'email', contact: 'ban@example.com', displayName: 'Người thử',
    timePreference: 'morning', source: 'expert', acknowledge: '1', ...overrides,
  };
}

async function start(t, options = {}) {
  const config = loadConfig({ DB_PATH: ':memory:', PORT: '0', ...options });
  const { server, store } = makeApp(config);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise((done) => server.close(done)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const get = (route, headers = {}) => fetch(origin + route, { headers, redirect: 'manual' });
  const form = (route, fields, headers = {}) => fetch(origin + route, { method: 'POST',
    headers: { Origin: origin, ...headers }, body: new URLSearchParams(fields), redirect: 'manual' });
  const api = (input, headers = {}) => fetch(origin + '/api/booking-requests', { method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(input) });
  return { get, form, api, store };
}

async function signIn(app, username = 'admin', password = 'tri-lieu-demo-2026') {
  const login = await app.form('/dieu-phoi', { username, password });
  assert.equal(login.status, 303);
  return { Cookie: login.headers.get('set-cookie').split(';')[0] };
}

async function detail(app, code, headers) {
  const path = `/dieu-phoi/yeu-cau/${code}`;
  const res = await app.get(path, headers);
  assert.equal(res.status, 200);
  const content = await res.text();
  return {
    content,
    update: (fields) => app.form(path, {
      csrf: content.match(/name="csrf" value="([^"]+)"/)[1],
      version: content.match(/name="version" value="(\d+)"/)[1],
      ...fields,
    }, headers),
  };
}

async function unlockTracking(app, link) {
  const [path, accessKey] = link.split('#');
  const response = await app.form(path, { action: 'unlock', accessKey });
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), path);
  const cookie = response.headers.get('set-cookie');
  assert.ok(cookie.includes(`Path=${path};`));
  assert.ok(cookie.includes('HttpOnly; SameSite=Strict'));
  return { path, accessKey, headers: { Cookie: cookie.split(';')[0] } };
}

async function trackingForm(app, session) {
  const response = await app.get(session.path, session.headers);
  assert.equal(response.status, 200);
  const content = await response.text();
  const csrf = content.match(/name="csrf" value="([^"]+)"/)[1];
  const version = content.match(/name="version" value="(\d+)"/)?.[1];
  const submit = (fields) => app.form(session.path, { action: 'change', version, csrf, ...fields }, session.headers);
  return { content, submit };
}

const futureSlot = (hours) => new Date(Date.now() + hours * 3_600_000).toISOString().slice(0, 16);

test('Trang công khai, bộ lọc, link cũ và tài nguyên trả kết quả đúng', async (t) => {
  const app = await start(t);
  const home = await app.get('/');
  assert.equal(home.headers.get('referrer-policy'), 'same-origin');
  assert.match(await home.text(), /Tìm chuyên gia phù hợp/);
  const list = await app.get('/api/experts?q=an%20nhien&modality=online');
  const content = await list.json();
  assert.equal(content.experts.length, 1);
  assert.equal(content.experts[0].slug, 'an-nhien');
  assert.equal(content.experts[0].verified, undefined);
  assert.equal((await app.get('/experts/khong-co')).status, 404);
  assert.equal((await app.get('/api/experts/khong-co')).status, 404);
  assert.match(await (await app.get('/tu-danh-gia')).text(), /chờ thẩm định chuyên môn/);
  assert.equal((await app.get('/assets/room.webp')).headers.get('content-type'), 'image/webp');
  assert.equal((await app.get('/articles/chi-phi-tu-van-online')).status, 200);
  assert.match(await (await app.get('/robots.txt')).text(), /Disallow: \//);
});

test('Biểu mẫu HTML gửi được khi không dùng JavaScript và trả mã tiếp nhận', async (t) => {
  const app = await start(t);
  const page = await (await app.get('/dat-hen?expert=an-nhien')).text();
  const requestKey = page.match(/name="requestKey" value="([^"]+)"/)[1];
  const posted = await app.form('/dat-hen', booking({ requestKey }));
  assert.equal(posted.status, 201);
  assert.match(await posted.text(), /Đã tiếp nhận yêu cầu/);
  assert.equal(posted.headers.get('cache-control'), 'no-store');
  assert.equal(app.store.queue('').length, 1);
});

test('API ngăn gửi trùng đồng thời, phát hiện khóa trùng nội dung khác', async (t) => {
  const app = await start(t);
  const input = booking();
  const results = await Promise.all([app.api(input), app.api(input)]);
  assert.deepEqual(results.map((res) => res.status).sort(), [200, 201]);
  const [first, second] = await Promise.all(results.map((res) => res.json()));
  assert.equal(first.code, second.code);
  assert.equal(app.store.queue('').length, 1);
  assert.equal((await app.api({ ...input, displayName: 'Khác' })).status, 409);
  assert.equal(app.store.dashboard().channels.find((item) => item.event === 'booking_sent').value, 1);
});

test('Từ chối dữ liệu sai, hồ sơ hết lịch, yêu cầu từ website khác và nhận mới khi đã tạm dừng', async (t) => {
  const app = await start(t);
  assert.equal((await app.api(booking({ contact: 'nguoidung@khac.vn' }))).status, 422);
  assert.equal((await app.api(booking({ expertSlug: 'gia-han' }))).status, 409);
  assert.equal((await app.api(booking({ modality: 'offline' }))).status, 409);
  assert.equal((await app.api(booking(), { Origin: 'https://outside.invalid' })).status, 403);
  app.store.setPaused(true);
  assert.equal((await app.api(booking())).status, 503);
  assert.equal(app.store.queue('').length, 0);
});

test('Điều phối ghi phản hồi, cập nhật chống ghi đè, phát hiện trùng giờ và giải phóng giờ khi hủy', async (t) => {
  const app = await start(t);
  const headers = await signIn(app);
  const first = await (await app.api(booking())).json();
  const second = await (await app.api(booking())).json();
  assert.equal((await app.get(`/dieu-phoi/yeu-cau/${first.code}`)).status, 303);
  const initial = await detail(app, first.code, headers);
  assert.equal((await initial.update({ action: 'responded' })).status, 303);
  assert.equal((await initial.update({ action: 'reviewing' })).status, 409);
  assert.equal((await (await detail(app, second.code, headers)).update({ action: 'responded' })).status, 303);
  const slot = new Date(Date.now() + 48 * 3_600_000).toISOString().slice(0, 16);
  const confirmation = { action: 'confirmed', expertSlug: 'an-nhien', slot, meeting: 'Phòng thử' };
  assert.equal((await (await detail(app, first.code, headers)).update(confirmation)).status, 303);
  assert.equal((await (await detail(app, second.code, headers)).update(confirmation)).status, 409);
  assert.equal((await (await detail(app, first.code, headers)).update({ action: 'completed' })).status, 422);
  assert.equal((await (await detail(app, first.code, headers)).update({ action: 'canceled' })).status, 303);
  assert.equal((await (await detail(app, second.code, headers)).update(confirmation)).status, 303);
  assert.equal(app.store.requestDetail(second.code).appointment.price, 450000);
  assert.ok(app.store.requestDetail(second.code).first_response_at);
});

test('Phiên đăng nhập, CSRF và phân quyền chủ hệ thống, điều phối, chuyên gia', async (t) => {
  const app = await start(t);
  assert.equal((await app.form('/dieu-phoi', { username: 'admin', password: 'sai' })).status, 401);
  const admin = await signIn(app);
  assert.equal((await app.form('/dieu-phoi/tiep-nhan', { paused: '1', csrf: 'sai' }, admin)).status, 403);
  assert.equal((await app.get('/dieu-phoi/chuyen-gia', admin)).status, 200);
  const password = 'doi-mat-khau-mau-2026';
  app.store.setStaff('dieu-phoi', password, 'coordinator');
  app.store.setStaff('chuyen-gia', password, 'expert', 'an-nhien');
  const staff = await signIn(app, 'dieu-phoi', password);
  assert.match(await (await app.get('/dieu-phoi', staff)).text(), /Điều phối lịch hẹn/);
  assert.equal((await app.get('/dieu-phoi/chuyen-gia', staff)).status, 403);
  const expert = await signIn(app, 'chuyen-gia', password);
  assert.match(await (await app.get('/dieu-phoi', expert)).text(), /Lịch của tôi/);
  assert.equal((await app.get('/dieu-phoi/yeu-cau/TL-0000000000000000', expert)).status, 403);
  const inSession = await (await app.get('/dieu-phoi', admin)).text();
  const csrf = inSession.match(/name="csrf" value="([^"]+)"/)[1];
  assert.equal((await app.form('/dieu-phoi/logout', { csrf }, admin)).status, 303);
  assert.equal((await app.get('/dieu-phoi/chuyen-gia', admin)).status, 303);
});

test('Production không dùng hồ sơ mẫu, yêu cầu hồ sơ đã xác minh và duyệt bài', async (t) => {
  assert.throws(() => loadConfig({ APP_MODE: 'production' }));
  const app = await start(t, {
    APP_MODE: 'production', APP_ORIGIN: 'https://demo.invalid',
    APP_SECRET: 'a'.repeat(36), ADMIN_PASSWORD: 'production-test-only',
    OPERATOR_NAME: 'Trị Liệu kiểm thử', PRIVACY_EMAIL: 'privacy@example.com',
    SUPPORT_EMAIL: 'help@example.com', POLICY_VERSION: 'test-v1', BOOKING_OPEN: 'true',
  });
  assert.equal((await (await app.get('/api/experts')).json()).experts.length, 0);
  const profile = { slug: 'thu-nghiem', name: 'Hồ sơ QA', role: 'Chuyên gia',
    summary: 'Chỉ dùng trong kiểm thử.', credentials: 'Đối chiếu thủ công', price: '700000', minutes: '50',
    open: '1', published: '1', topic_emotion: '1', lang_vi: '1', mode_online: '1' };
  assert.throws(() => app.store.saveExpert(profile), /xác minh/);
  app.store.saveExpert({ ...profile, verified: '1' });
  assert.equal((await app.get('/experts/thu-nghiem')).status, 200);
  assert.equal((await app.api(booking({ expertSlug: 'thu-nghiem' }))).status, 201);
  assert.equal((await app.get('/articles/buoi-tu-van-dau-tien')).status, 404);
  app.store.reviewArticle('buoi-tu-van-dau-tien', { writer: 'Tác giả QA', reviewer: 'Người duyệt QA', published: '1' });
  assert.equal((await app.get('/articles/buoi-tu-van-dau-tien')).status, 200);
  const sitemap = await (await app.get('/sitemap.xml')).text();
  assert.match(sitemap, /\/experts\/thu-nghiem/);
  assert.doesNotMatch(sitemap, /\/dat-hen|\/dieu-phoi|\/tu-danh-gia/);
});

test('Liên kết theo dõi chỉ mở đúng yêu cầu, có khóa riêng và hỗ trợ đóng phiên', async (t) => {
  const app = await start(t);
  const input = booking({ contact: 'rieng-tu@example.com' });
  const result = await (await app.api(input)).json();
  const retry = await (await app.api(input)).json();
  assert.equal(retry.trackingPath, result.trackingPath);
  assert.match(result.trackingPath, /^\/theo-doi\/TL-[A-F0-9]{16}#[0-9a-f]{64}$/);
  const [path] = result.trackingPath.split('#');
  const publicPage = await app.get(path);
  assert.equal(publicPage.headers.get('cache-control'), 'no-store');
  assert.equal(publicPage.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.match(await publicPage.text(), /Mở trang theo dõi/);
  assert.equal((await app.form(path, { action: 'unlock', accessKey: '0'.repeat(64) })).status, 404);
  const session = await unlockTracking(app, result.trackingPath);
  const tracking = await trackingForm(app, session);
  assert.match(tracking.content, /Yêu cầu của bạn/);
  assert.match(tracking.content, /Hạn phản hồi/);
  assert.ok(!tracking.content.includes('rieng-tu@example.com'));
  assert.ok(!tracking.content.includes(session.accessKey));
  const other = await (await app.api(booking())).json();
  const otherPath = other.trackingPath.split('#')[0];
  assert.match(await (await app.get(otherPath, session.headers)).text(), /Mở trang theo dõi/);
  assert.equal((await app.form(otherPath, { action: 'unlock', accessKey: session.accessKey })).status, 404);
  assert.equal((await tracking.submit({ action: 'lock', csrf: 'sai' })).status, 403);
  const locked = await tracking.submit({ action: 'lock' });
  assert.equal(locked.status, 303);
  assert.match(locked.headers.get('set-cookie'), /Max-Age=0/);
});

test('Đổi giờ từ trang khách vào hàng đợi, giữ lịch cũ đến lúc điều phối xác nhận', async (t) => {
  const app = await start(t);
  const admin = await signIn(app);
  const row = await (await app.api(booking())).json();
  const session = await unlockTracking(app, row.trackingPath);
  const original = futureSlot(60);
  const proposed = futureSlot(72);
  const location = 'Phòng tư vấn minh họa';
  assert.equal((await (await detail(app, row.code, admin)).update({ action: 'responded' })).status, 303);
  assert.equal((await (await detail(app, row.code, admin)).update({ action: 'confirmed', slot: original, meeting: location })).status, 303);
  const snapshot = await detail(app, row.code, admin);
  const originalStart = app.store.requestDetail(row.code).appointment.start_at;
  const customer = await trackingForm(app, session);
  const submits = await Promise.all([
    customer.submit({ kind: 'reschedule', requestedSlot: proposed }),
    customer.submit({ kind: 'reschedule', requestedSlot: proposed }),
  ]);
  assert.deepEqual(submits.map((result) => result.status), [303, 303]);
  assert.equal(app.store.requestDetail(row.code).appointment.start_at, originalStart);
  assert.equal(app.store.queueCounts().changes, 1);
  const queue = await (await app.get('/dieu-phoi?lane=changes', admin)).text();
  assert.match(queue, /Hàng đợi ưu tiên/);
  assert.ok(queue.includes(row.code));
  assert.equal((await snapshot.update({ action: 'confirmed', slot: proposed, meeting: location })).status, 409);
  const changePage = await detail(app, row.code, admin);
  assert.match(changePage.content, /Khách đang chờ xử lý/);
  assert.equal((await changePage.update({ action: 'confirmed', slot: original, meeting: location })).status, 422);
  assert.equal((await changePage.update({ action: 'confirmed', slot: proposed, meeting: location })).status, 303);
  assert.equal(app.store.queueCounts().changes, 0);
  assert.notEqual(app.store.requestDetail(row.code).appointment.start_at, originalStart);
  const confirmed = await trackingForm(app, session);
  assert.match(confirmed.content, /Lịch đã xác nhận/);
  assert.match(confirmed.content, /Đã chấp nhận/);
  assert.deepEqual(app.store.requestDetail(row.code).notices.filter((item) => item.status === 'pending').map((item) => item.kind), ['reschedule']);
});

test('Điều phối có thể từ chối hoặc chấp nhận hủy và khách xem được kết quả', async (t) => {
  const app = await start(t);
  const admin = await signIn(app);
  const row = await (await app.api(booking())).json();
  const session = await unlockTracking(app, row.trackingPath);
  const customer = await trackingForm(app, session);
  assert.equal((await customer.submit({ kind: 'cancel', csrf: 'sai' })).status, 403);
  assert.equal((await customer.submit({ kind: 'cancel' })).status, 303);
  assert.equal(app.store.requestDetail(row.code).status, 'new');
  const change = app.store.requestDetail(row.code).pendingChange;
  assert.equal((await (await detail(app, row.code, admin)).update({ action: 'decline_change', changeId: change.id })).status, 303);
  const declined = await trackingForm(app, session);
  assert.match(declined.content, /Đã từ chối/);
  assert.equal((await declined.submit({ kind: 'cancel' })).status, 303);
  assert.equal((await (await detail(app, row.code, admin)).update({ action: 'canceled' })).status, 303);
  const canceled = await trackingForm(app, session);
  assert.match(canceled.content, /Đã hủy/);
  assert.match(canceled.content, /Đã chấp nhận/);
  assert.doesNotMatch(canceled.content, /Gửi đề nghị hủy/);
});

test('Hàng đợi sắp quá hạn và đề nghị đổi hoặc hủy theo thứ tự, có lọc riêng', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'tri-lieu-queue-'));
  const path = join(dir, 'queue.sqlite');
  const app = await start(t, { DB_PATH: path });
  t.after(() => rmSync(dir, { recursive: true }));
  const admin = await signIn(app);
  const data = await Promise.all(Array.from({ length: 4 }, async () => (await app.api(booking())).json()));
  const [late, change, soon, later] = data;
  const now = Date.now();
  const db = new DatabaseSync(path);
  try {
    const setDue = db.prepare('UPDATE booking_requests SET due_at=? WHERE code=?');
    [-1, 8, 1, 12].forEach((hours, i) => setDue.run(new Date(now + hours * 3_600_000).toISOString(), data[i].code));
  } finally {
    db.close();
  }
  const session = await unlockTracking(app, change.trackingPath);
  assert.equal((await (await trackingForm(app, session)).submit({ kind: 'cancel' })).status, 303);
  assert.deepEqual(app.store.queue('', 'priority', now).map((item) => item.code), [late.code, change.code, soon.code, later.code]);
  assert.deepEqual(app.store.queue('', 'soon', now).map((item) => item.code), [soon.code]);
  assert.deepEqual(app.store.queue('', 'overdue', now).map((item) => item.code), [late.code]);
  assert.equal(app.store.queueCounts(now).waiting, 4);
  const list = await (await app.get('/dieu-phoi?lane=soon', admin)).text();
  assert.ok(list.includes(soon.code));
  assert.ok(!list.includes(late.code));
});

test('Cấp lại và hết hạn vô hiệu liên kết cũ, thử lại yêu cầu không khôi phục khóa cũ', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'tri-lieu-access-'));
  const path = join(dir, 'access.sqlite');
  const app = await start(t, { DB_PATH: path });
  t.after(() => rmSync(dir, { recursive: true }));
  const admin = await signIn(app);
  const input = booking();
  const row = await (await app.api(input)).json();
  const old = await unlockTracking(app, row.trackingPath);
  const db = new DatabaseSync(path);
  try {
    db.prepare('UPDATE tracking_access SET expires_at=0 WHERE code=?').run(row.code);
  } finally {
    db.close();
  }
  assert.match(await (await app.get(old.path, old.headers)).text(), /Mở trang theo dõi/);
  const operator = await detail(app, row.code, admin);
  assert.equal((await operator.update({ action: 'rotate_tracking' })).status, 422);
  const reissued = await operator.update({ action: 'rotate_tracking', verifiedRecipient: '1' });
  assert.equal(reissued.status, 200);
  const markup = await reissued.text();
  const newPath = markup.match(/value="(\/theo-doi\/TL-[A-F0-9]{16}#[0-9a-f]{64})"/)[1];
  assert.notEqual(newPath, row.trackingPath);
  assert.equal((await (await app.api(input)).json()).trackingPath, null);
  assert.equal((await app.form(old.path, { action: 'unlock', accessKey: old.accessKey })).status, 404);
  await unlockTracking(app, newPath);
});
