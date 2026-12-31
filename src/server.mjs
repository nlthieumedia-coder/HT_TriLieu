import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { readFile } from 'node:fs/promises';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { loadConfig } from './config.mjs';
import { modalities, sources, topics } from './content.mjs';
import { createStore, FormError } from './store.mjs';
import * as view from './views.mjs';

const assets = {
  '/assets/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/assets/site.js': ['site.js', 'text/javascript; charset=utf-8'],
  '/assets/room.webp': ['room.webp', 'image/webp'],
};
const simplePages = new Set(['/ve-chung-toi', '/quyen-rieng-tu', '/tu-danh-gia', '/screening']);
const isOwn = (key, object) => typeof key === 'string' && Object.hasOwn(object, key);
const clean = (value) => typeof value === 'string' ? value.trim() : '';
const originHeaders = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function send(res, status, body, contentType, headers = {}) {
  res.writeHead(status, { 'Content-Type': contentType, ...headers });
  res.end(body);
}
function html(res, body, status = 200) {
  return send(res, status, body, 'text/html; charset=utf-8');
}
function json(res, status, body) {
  return send(res, status, JSON.stringify(body), 'application/json; charset=utf-8');
}
function redirect(res, location, headers = {}) {
  res.writeHead(303, { Location: location, ...headers });
  res.end();
}
function cookie(config, token, maxAge) {
  return `tri_staff=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${config.demo ? '' : '; Secure'}`;
}
function getCookie(req) {
  return (req.headers.cookie ?? '').split(';').map((item) => item.trim()).find((item) => item.startsWith('tri_staff='))?.slice(10);
}
function compareToken(expected, actual) {
  return typeof actual === 'string' && expected.length === actual.length &&
    Buffer.byteLength(actual) === expected.length && timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

function checkOrigin(req, config) {
  const origin = req.headers.origin;
  if (req.headers['sec-fetch-site'] === 'cross-site') throw new FormError(403, 'Yêu cầu ngoài website bị từ chối.');
  if (!origin || origin === config.origin) return;
  if (config.demo) {
    try {
      const parsed = new URL(origin);
      if (['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) && parsed.host === req.headers.host) return;
    } catch {
      // Origin không hợp lệ được xử lý giống yêu cầu ngoài website.
    }
  }
  throw new FormError(403, 'Yêu cầu ngoài website bị từ chối.');
}

async function readBody(req, kind) {
  const limit = 12_000;
  const type = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (type !== kind) throw new FormError(415, 'Định dạng dữ liệu không được hỗ trợ.');
  if (Number(req.headers['content-length']) > limit) throw new FormError(413, 'Dữ liệu gửi vượt giới hạn.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      req.resume();
      throw new FormError(413, 'Dữ liệu gửi vượt giới hạn.');
    }
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString('utf8');
  if (kind === 'application/json') {
    try {
      const parsed = JSON.parse(body);
      if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error();
      return parsed;
    } catch {
      throw new FormError(422, 'Dữ liệu JSON không hợp lệ.');
    }
  }
  return Object.fromEntries(new URLSearchParams(body));
}

const formBody = (req) => readBody(req, 'application/x-www-form-urlencoded');
const sourceOf = (input) => isOwn(input, sources) ? input : 'direct';
const searchable = (input) => input.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('vi').replaceAll('đ', 'd');
const eligible = (store) => store.listExperts().filter((expert) => expert.open);

function clientAddress(req, config) {
  const direct = req.socket.remoteAddress?.replace(/^::ffff:/, '') || 'unknown';
  if (config.trustProxyIp && direct === config.trustProxyIp) {
    const forwarded = req.headers['x-forwarded-for']?.split(',').at(-1)?.trim();
    if (forwarded && isIP(forwarded)) return forwarded;
  }
  return direct;
}

export function makeApp(config) {
  const store = createStore(config);

  async function publicRoute(req, res, url, address) {
    const { pathname: path, searchParams } = url;
    const active = store.bookingEnabled();
    const booking = active && eligible(store).length > 0;
    if (req.method === 'POST' && (path === '/dat-hen' || path === '/api/booking-requests')) {
      const api = path.startsWith('/api/');
      const raw = api ? await readBody(req, 'application/json') : await formBody(req);
      const input = { ...raw, source: sourceOf(raw.source), expertSlug: raw.expertSlug === 'matching' ? '' : raw.expertSlug };
      if (!config.matching && !clean(input.expertSlug)) {
        if (api) throw new FormError(422, 'Chọn một chuyên gia.', { expertSlug: 'Chọn một chuyên gia.' });
        return html(res, view.bookingPage(config, {
          experts: eligible(store), booking, key: raw.requestKey, values: raw,
          error: new FormError(422, 'Chọn một chuyên gia.', { expertSlug: 'Chọn một chuyên gia.' }),
        }), 422);
      }
      try {
        const result = store.newBooking(input, address);
        if (!result) throw new FormError(429, 'Đã gửi nhiều yêu cầu. Vui lòng thử lại sau.');
        if (api) return json(res, result.created ? 201 : 200, result);
        return html(res, view.receipt(config, result, booking), result.created ? 201 : 200);
      } catch (error) {
        if (api || !(error instanceof FormError)) throw error;
        return html(res, view.bookingPage(config, { experts: eligible(store), booking, key: raw.requestKey, values: raw, error }), error.status);
      }
    }
    if (req.method !== 'GET') throw new FormError(405, 'Phương thức này không được hỗ trợ.');
    const source = sourceOf(searchParams.get('source'));
    if (path === '/') return html(res, view.home(config, store.listExperts(), store.publicArticles(), booking));
    if (path === '/experts' || path === '/api/experts') {
      const filters = {
        q: clean(searchParams.get('q')).slice(0, 80),
        topic: isOwn(searchParams.get('topic'), topics) ? searchParams.get('topic') : '',
        modality: isOwn(searchParams.get('modality'), modalities) ? searchParams.get('modality') : '',
      };
      const list = store.listExperts().filter((item) =>
        (!filters.q || searchable(item.name).includes(searchable(filters.q))) &&
        (!filters.topic || item.topics.includes(filters.topic)) &&
        (!filters.modality || item.modalities.includes(filters.modality)));
      if (path.startsWith('/api/')) return json(res, 200, { experts: list.map(publicExpert) });
      return html(res, view.expertsPage(config, list, filters, source, booking));
    }
    const profile = /^\/(api\/)?experts\/([a-z0-9-]+)$/.exec(path);
    if (profile) {
      const expert = store.getExpert(profile[2]);
      if (!expert) throw new FormError(404, 'Hồ sơ này chưa được công khai hoặc không còn tồn tại.');
      if (profile[1]) return json(res, 200, { expert: publicExpert(expert) });
      store.addMetric('profile_view', source);
      return html(res, view.profilePage(config, expert, source, booking, active && expert.open));
    }
    if (path === '/buoi-dau') return html(res, view.firstVisit(config, booking));
    if (path === '/dat-hen') {
      const experts = eligible(store);
      const expert = experts.find((item) => item.slug === searchParams.get('expert'));
      return html(res, view.bookingPage(config, { experts, booking, key: randomUUID(), values: {
        expertSlug: expert?.slug || '', modality: expert?.modalities[0] || '', source,
      } }));
    }
    if (path === '/articles') return html(res, view.articlesPage(config, store.publicArticles(), booking));
    if (path.startsWith('/articles/')) {
      const article = store.publicArticles().find((item) => path === `/articles/${item.slug}`);
      if (!article) throw new FormError(404, 'Bài viết chưa được công khai hoặc không còn tồn tại.');
      return html(res, view.readArticle(config, article, booking));
    }
    if (simplePages.has(path)) return html(res, view.simple(config, path, booking));
    if (path === '/register' || path === '/login') return redirect(res, '/buoi-dau');
    if (path === '/healthz') return json(res, 200, { status: 'ok' });
    if (path === '/robots.txt') return send(res, 200, config.demo ? 'User-agent: *\nDisallow: /\n' :
      `User-agent: *\nDisallow: /dieu-phoi\nDisallow: /api/\nSitemap: ${config.origin}/sitemap.xml\n`, 'text/plain; charset=utf-8');
    if (path === '/sitemap.xml') {
      const pages = ['/', '/experts', '/buoi-dau', '/ve-chung-toi', '/quyen-rieng-tu', ...store.listExperts().map((item) => `/experts/${item.slug}`)];
      const articles = store.publicArticles();
      if (articles.length) pages.push('/articles', ...articles.map((item) => `/articles/${item.slug}`));
      const urls = config.demo ? [] : pages.map((page) => `<url><loc>${view.escapeHtml(config.origin + page)}</loc></url>`);
      return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`, 'application/xml; charset=utf-8');
    }
    throw new FormError(404, 'Dùng danh sách chuyên gia hoặc quay về trang chủ.');
  }

  async function staffRoute(req, res, url, address) {
    const path = url.pathname;
    const token = getCookie(req);
    const session = store.session(token);
    const base = '/dieu-phoi';
    if (!session) {
      if (path === base && req.method === 'POST') {
        const data = await formBody(req);
        try {
          const newToken = store.login(clean(data.username).slice(0, 40).toLowerCase(), data.password || '', address);
          if (!newToken) return html(res, view.loginPage(config, 'Thông tin đăng nhập chưa đúng.'), 401);
          return redirect(res, base, { 'Set-Cookie': cookie(config, newToken, 28_800) });
        } catch (error) {
          if (!(error instanceof FormError)) throw error;
          return html(res, view.loginPage(config, error.message), error.status);
        }
      }
      return path === base && req.method === 'GET' ? html(res, view.loginPage(config)) : redirect(res, base);
    }
    const isOwner = session.role === 'owner';
    const data = req.method === 'POST' ? await formBody(req) : null;
    if (data && !compareToken(session.csrf, data.csrf)) throw new FormError(403, 'Phiên biểu mẫu đã hết hiệu lực. Vui lòng tải lại trang.');
    if (path === `${base}/logout` && data) {
      store.logout(token);
      return redirect(res, base, { 'Set-Cookie': cookie(config, '', 0) });
    }
    if (session.role === 'expert') {
      if (path !== base || data) throw new FormError(403, 'Tài khoản này chỉ xem lịch được phân công.');
      store.auditRead(session.username, `agenda:${session.expert_slug}`);
      return html(res, view.agendaPage(config, session, store.agenda(session.expert_slug)));
    }
    if (path === base) {
      if (data) return redirect(res, base);
      const filter = url.searchParams.get('status') || '';
      return html(res, view.dashboardPage(config, session, { stats: store.dashboard(), rows: store.queue(filter), filter, booking: store.bookingEnabled() }));
    }
    const bookingMatch = /^\/dieu-phoi\/yeu-cau\/(TL-[A-F0-9]{16})$/.exec(path);
    if (bookingMatch) {
      const code = bookingMatch[1];
      if (data) {
        try {
          store.updateBooking(code, data, session.username);
          return redirect(res, path);
        } catch (error) {
          if (!(error instanceof FormError) || error.status === 404) throw error;
          store.auditRead(session.username, code);
          return html(res, view.detailPage(config, session, store.requestDetail(code), store.listExperts({ publicOnly: false }), error.message), error.status);
        }
      }
      const detail = store.requestDetail(code);
      if (!detail) throw new FormError(404, 'Yêu cầu không tồn tại.');
      store.auditRead(session.username, code);
      return html(res, view.detailPage(config, session, detail, store.listExperts({ publicOnly: false })));
    }
    if (!isOwner) throw new FormError(403, 'Thao tác này cần quyền quản trị.');
    if (path === `${base}/tiep-nhan` && data) {
      store.setPaused(data.paused === '1');
      return redirect(res, base);
    }
    if (path === `${base}/chuyen-gia` && !data) return html(res, view.profilesAdmin(config, session, store.listExperts({ publicOnly: false })));
    const profileMatch = /^\/dieu-phoi\/chuyen-gia\/([a-z0-9-]+)$/.exec(path);
    if (profileMatch) {
      const slug = profileMatch[1];
      const existing = slug === 'moi' ? null : store.getExpert(slug, false);
      if (slug !== 'moi' && !existing) throw new FormError(404, 'Hồ sơ không tồn tại.');
      if (!data) return html(res, view.profileEdit(config, session, existing));
      try {
        store.saveExpert(data, existing?.slug);
        return redirect(res, `${base}/chuyen-gia`);
      } catch (error) {
        if (!(error instanceof FormError)) throw error;
        return html(res, view.profileEdit(config, session, existing, data, error.message), error.status);
      }
    }
    if (path === `${base}/bai-viet` && !data) return html(res, view.articlesAdmin(config, session, store.publicArticles(true)));
    const articleMatch = /^\/dieu-phoi\/bai-viet\/([a-z0-9-]+)$/.exec(path);
    if (articleMatch && data) {
      try {
        store.reviewArticle(articleMatch[1], data);
        return redirect(res, `${base}/bai-viet`);
      } catch (error) {
        if (!(error instanceof FormError)) throw error;
        return html(res, view.articlesAdmin(config, session, store.publicArticles(true), error.message), error.status);
      }
    }
    throw new FormError(404, 'Mục điều phối không tồn tại.');
  }

  const server = createServer({ maxHeaderSize: 12_000, requestTimeout: 30_000 }, async (req, res) => {
    const requestUrl = req.url ?? '/';
    const adminArea = requestUrl === '/dieu-phoi' || /^\/dieu-phoi[/?]/.test(requestUrl);
    const privacyPage = adminArea || /^\/(?:api\/|dat-hen(?:[/?]|$)|screening(?:[/?]|$)|tu-danh-gia(?:[/?]|$))/.test(requestUrl);
    for (const [name, value] of Object.entries(originHeaders)) res.setHeader(name, value);
    res.setHeader('Cache-Control', 'no-store');
    if (privacyPage || config.demo) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    try {
      if (!requestUrl.startsWith('/') || requestUrl.startsWith('//') || requestUrl.length > 2000) throw new FormError(400, 'Địa chỉ yêu cầu không hợp lệ.');
      if (!['GET', 'POST'].includes(req.method)) throw new FormError(405, 'Phương thức này không được hỗ trợ.');
      if (req.method === 'POST') checkOrigin(req, config);
      const url = new URL(requestUrl, config.origin);
      if (req.method === 'GET' && isOwn(url.pathname, assets)) {
        const [file, mime] = assets[url.pathname];
        let content;
        try {
          content = await readFile(new URL(`../public/${file}`, import.meta.url));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          throw new FormError(404, 'Tài nguyên không tồn tại.');
        }
        return send(res, 200, content, mime, { 'Cache-Control': 'public, max-age=3600' });
      }
      const photo = /^\/assets\/experts\/([a-z0-9-]+)\.webp$/.exec(url.pathname);
      if (req.method === 'GET' && photo && store.getExpert(photo[1])?.photo) {
        const data = await readFile(new URL(`../public/experts/${photo[1]}.webp`, import.meta.url));
        return send(res, 200, data, 'image/webp', { 'Cache-Control': 'public, max-age=3600' });
      }
      const address = clientAddress(req, config);
      return adminArea ? await staffRoute(req, res, url, address) : await publicRoute(req, res, url, address);
    } catch (error) {
      const known = error instanceof FormError;
      if (!known) console.error('Request failed', error.code || error.name);
      if (res.writableEnded || res.destroyed) return;
      const status = known ? error.status : 500;
      const message = known ? error.message : 'Hệ thống chưa thể xử lý yêu cầu. Vui lòng thử lại sau.';
      if (requestUrl.startsWith('/api/')) return json(res, status, { error: message, fields: known ? error.fields : {} });
      return html(res, view.errorPage(config, status, message), status);
    }
  });
  server.on('close', () => store.close());
  return { server, store };
}

function publicExpert(expert) {
  const { slug, name, role, summary, credentials, price, minutes, modalities, languages, topics, open, demo, photo } = expert;
  return { slug, name, role, summary, credentials, price, minutes, modalities, languages, topics, open, demo, photo };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const config = loadConfig();
  const { server } = makeApp(config);
  server.listen(config.port, config.host, () => {
    const host = config.host === '::1' ? '[::1]' : config.host;
    console.log(`Trị Liệu (${config.demo ? 'demo' : 'production'}): http://${host}:${server.address().port}`);
  });
  for (const name of ['SIGINT', 'SIGTERM']) process.once(name, () => server.close());
}
