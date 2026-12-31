import { changeKinds, changeStates, faqs, languages, modalities, queueLanes, requestStates, sources, steps, topics } from './content.mjs';

export const escapeHtml = (value = '') => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const e = escapeHtml;
const formatPrice = (price) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
const formatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const formatTime = (date) => date ? `${formatter.format(new Date(date))} (giờ Việt Nam)` : '—';
const selected = (left, right) => left === right ? ' selected' : '';
const checked = (value) => value ? ' checked' : '';
const actionLink = (url, label, style = 'primary') => `<a class="button button--${style}" href="${e(url)}">${e(label)}</a>`;
const go = (slug, source = 'direct') => `/experts/${slug}${source !== 'direct' ? `?source=${source}` : ''}`;
const book = (slug = '', source = 'direct') => `/dat-hen?${new URLSearchParams({ ...(slug && { expert: slug }), source })}`;
const navLinks = { '/experts': 'Chuyên gia', '/buoi-dau': 'Buổi đầu', '/articles': 'Bài viết', '/ve-chung-toi': 'Về chúng tôi' };
const preferences = { '': 'Chưa có ưu tiên', morning: 'Buổi sáng', afternoon: 'Buổi chiều', evening: 'Buổi tối' };
const notices = { follow_up: 'Liên hệ yêu cầu mới', confirmation: 'Gửi xác nhận', reschedule: 'Báo đổi lịch', cancellation: 'Báo hủy lịch', change_declined: 'Báo kết quả đề nghị đổi hoặc hủy' };
const actions = {
  reviewing: 'Nhận xử lý', responded: 'Ghi nhận đã liên hệ', completed: 'Đã diễn ra', no_show: 'Không tham dự',
  canceled: 'Hủy lịch / yêu cầu', closed: 'Đóng yêu cầu', customer_reschedule: 'Khách đề nghị đổi giờ',
  customer_cancel: 'Khách đề nghị hủy', decline_change: 'Từ chối đề nghị đổi hoặc hủy', rotate_tracking: 'Cấp lại liên kết theo dõi',
};

function brand() {
  return '<a class="brand" href="/" aria-label="Trị Liệu, trang chủ"><span class="brand-mark" aria-hidden="true"></span><span>Trị Liệu</span></a>';
}

function siteNav(path) {
  return Object.entries(navLinks).map(([url, name]) =>
    `<a href="${url}"${path === url || path.startsWith(`${url}/`) ? ' aria-current="page"' : ''}>${name}</a>`).join('');
}

export function layout(config, { title, description, path = '/', main, privatePage = false, booking = false }) {
  const pageTitle = path === '/' ? 'Trị Liệu — Tìm chuyên gia tâm lý' : `${title} — Trị Liệu`;
  const summary = description || 'Xem chuyên gia, chi phí và gửi yêu cầu hẹn tư vấn tâm lý.';
  const canonical = new URL(path, config.origin).href;
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(pageTitle)}</title><meta name="description" content="${e(summary)}">
${privatePage || config.demo ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${e(canonical)}"><meta property="og:url" content="${e(canonical)}">`}
<meta property="og:type" content="website"><meta property="og:locale" content="vi_VN"><meta property="og:site_name" content="Trị Liệu">
<meta property="og:title" content="${e(pageTitle)}"><meta property="og:description" content="${e(summary)}">
<meta property="og:image" content="${e(new URL('/assets/room.webp', config.origin).href)}">
<meta name="theme-color" content="#f7f6ef"><link rel="stylesheet" href="/assets/style.css"><script src="/assets/site.js" defer></script></head>
<body><a href="#main" class="skip">Đến nội dung chính</a>
<header class="header"><div class="wrap header__row">${brand()}<nav class="nav" aria-label="Chính">${siteNav(path)}</nav>
${booking ? actionLink('/dat-hen', 'Gửi yêu cầu hẹn') : actionLink('/experts', 'Xem chuyên gia', 'secondary')}
<details class="mobile-nav"><summary>Menu</summary><nav aria-label="Menu di động">${siteNav(path)}</nav></details>
</div></header>
${config.demo ? '<aside class="demo-band"><div class="wrap">Bản minh họa · Dùng thông tin giả khi gửi thử.</div></aside>' : ''}
<main id="main">${main}</main>
<footer class="footer"><div class="wrap footer__grid"><div>${brand()}<p>Thông tin về chuyên gia, chi phí và cách chuẩn bị cho buổi tư vấn đầu tiên.</p></div>
<nav aria-label="Thông tin website">${siteNav('')}<a href="/theo-doi">Theo dõi yêu cầu</a><a href="/quyen-rieng-tu">Quyền riêng tư</a></nav>
<div><h2>Liên hệ</h2>${config.supportEmail ? `<p><a href="mailto:${e(config.supportEmail)}">${e(config.supportEmail)}</a></p>` : '<p>Kênh hỗ trợ sẽ được công bố khi mở dịch vụ.</p>'}<a href="/dieu-phoi">Khu vực điều phối</a></div>
</div></footer></body></html>`;
}

function heading(title, description = '', crumbs = '') {
  return `<section class="page-head"><div class="wrap">${crumbs}<h1>${e(title)}</h1>${description ? `<p>${e(description)}</p>` : ''}</div></section>`;
}

function crumb(url, name) {
  return `<p class="back"><a href="${e(url)}">← ${e(name)}</a></p>`;
}

function avatar(expert) {
  if (expert.photo) return `<img class="avatar avatar--photo" src="${e(expert.photo)}" alt="" width="66" height="66" loading="lazy">`;
  const initials = expert.name.trim().split(/\s+/).slice(-2).map((part) => Array.from(part)[0]).join('').toUpperCase();
  const tone = expert.slug.length % 3;
  return `<span class="avatar avatar--${tone}" aria-hidden="true">${e(initials)}</span>`;
}

function card(expert, source = 'direct', booking = false) {
  return `<article class="expert-card">
<div class="expert-card__top">${avatar(expert)}<div><h3><a href="${e(go(expert.slug, source))}">${e(expert.name)}</a></h3><p>${e(expert.role)}</p></div></div>
<ul class="pills" aria-label="Lĩnh vực">${expert.topics.map((key) => `<li>${e(topics[key])}</li>`).join('')}</ul>
<p class="expert-card__desc">${e(expert.summary)}</p>
<div class="expert-card__meta"><strong>${e(formatPrice(expert.price))}<small> / buổi</small></strong><span>${expert.minutes} phút · ${expert.modalities.map((key) => e(modalities[key])).join(', ')}</span></div>
<div class="expert-card__foot"><span class="availability${expert.open && booking ? ' availability--open' : ''}">${expert.open && booking ? 'Đang nhận yêu cầu' : 'Tạm dừng nhận lịch'}</span><a href="${e(go(expert.slug, source))}">Xem hồ sơ <span aria-hidden="true">↗</span></a></div>
</article>`;
}

function stepList() {
  return `<ol class="steps">${steps.map(([title, body], index) => `<li><span class="step-no" aria-hidden="true">0${index + 1}</span><div><h3>${e(title)}</h3><p>${e(body)}</p></div></li>`).join('')}</ol>`;
}

function articleCards(list) {
  return `<div class="card-grid">${list.map((article) => `<article class="article-card"><p class="article-tag">${e(article.category)} · ${e(article.reading)}</p>
<h3><a href="/articles/${e(article.slug)}">${e(article.title)}</a></h3><p>${e(article.description)}</p>
<a class="article-link" href="/articles/${e(article.slug)}" aria-label="${e(`Đọc bài: ${article.title}`)}">Đọc bài <span aria-hidden="true">↗</span></a></article>`).join('')}</div>`;
}

export function home(config, experts, articles, booking) {
  const featured = experts.filter((item) => item.open).slice(0, 3);
  const firstPrice = featured.length ? Math.min(...featured.map((item) => item.price)) : null;
  const online = featured.some((item) => item.modalities.includes('online'));
  return layout(config, { path: '/', booking, main: `
<section class="hero"><div class="wrap hero__grid"><div class="hero__text">
<p class="eyebrow"><span></span>${online ? 'Tư vấn tâm lý trực tuyến' : 'Hỗ trợ tìm chuyên gia tâm lý'}</p>
<h1>Tìm chuyên gia phù hợp cho <em>buổi đầu tiên</em></h1>
<p>Xem chuyên môn, chi phí và cách gặp trước khi gửi yêu cầu hẹn. Bạn có thể bắt đầu theo nhịp của mình.</p>
<div class="actions">${actionLink('/experts', 'Xem chuyên gia và chi phí')}${actionLink('/buoi-dau', 'Tìm hiểu buổi đầu', 'secondary')}</div>
${firstPrice === null ? '' : `<p class="hero__note">Mức phí công bố từ <strong>${e(formatPrice(firstPrice))}</strong> mỗi buổi${config.demo ? ' trong bản minh họa' : ''}.</p>`}
</div><figure class="hero__visual"><img src="/assets/room.webp" alt="Phòng tư vấn với hai ghế bành, bàn gỗ và ánh sáng tự nhiên" width="1200" height="900" fetchpriority="high"></figure></div></section>
<section class="section"><div class="wrap"><div class="section-head"><div><h2>Chuyên gia đang nhận lịch</h2><p>Xem lĩnh vực, hình thức và phí theo từng buổi.</p></div><a class="plain-link" href="/experts">Xem toàn bộ hồ sơ <span aria-hidden="true">↗</span></a></div>
${featured.length && booking ? `<div class="card-grid">${featured.map((item) => card(item, 'direct', booking)).join('')}</div>`
      : '<div class="empty"><p>Hiện chưa có lịch nhận mới. Bạn có thể xem cách chuẩn bị cho buổi đầu.</p><a href="/buoi-dau">Xem hướng dẫn</a></div>'}
</div></section>
<section class="process"><div class="wrap process__grid"><div><h2>Buổi đầu bắt đầu thế nào?</h2><p>Biết trước từng bước, từ xem thông tin đến lúc chốt lịch.</p>${actionLink('/buoi-dau', 'Xem hướng dẫn buổi đầu', 'light')}</div>${stepList()}</div></section>
${articles.length ? `<section class="section"><div class="wrap"><div class="section-head"><div><h2>Đọc trước khi đặt hẹn</h2></div><a class="plain-link" href="/articles">Xem bài viết <span aria-hidden="true">↗</span></a></div>${articleCards(articles)}</div></section>` : ''}
` });
}

export function expertsPage(config, list, filters, source, booking) {
  return layout(config, { title: 'Chuyên gia và chi phí', path: '/experts', booking, main:
    heading('Chuyên gia và chi phí', 'Xem thông tin công khai rồi chọn hồ sơ phù hợp với nhu cầu và lịch của bạn.') +
    `<section class="section section--tight"><div class="wrap"><form class="filters" action="/experts" method="get" aria-label="Tìm chuyên gia">
<input type="hidden" name="source" value="${e(source)}">
<label>Tìm theo tên<input type="search" name="q" maxlength="80" value="${e(filters.q)}" placeholder="Nhập tên chuyên gia"></label>
<label>Lĩnh vực<select name="topic"><option value="">Tất cả lĩnh vực</option>
${Object.entries(topics).map(([key, label]) => `<option value="${key}"${selected(filters.topic, key)}>${e(label)}</option>`).join('')}</select></label>
<label>Hình thức<select name="modality"><option value="">Tất cả hình thức</option>
${Object.entries(modalities).map(([key, label]) => `<option value="${key}"${selected(filters.modality, key)}>${e(label)}</option>`).join('')}</select></label>
<button class="button button--primary" type="submit">Tìm chuyên gia</button></form>
<h2 class="result-count">${list.length} hồ sơ${filters.q || filters.topic || filters.modality ? ' phù hợp' : ''}</h2>
${list.length ? `<div class="card-grid">${list.map((expert) => card(expert, source, booking)).join('')}</div>`
      : `<div class="empty"><p>${filters.q || filters.topic || filters.modality ? 'Chưa tìm thấy hồ sơ phù hợp với bộ lọc.' : 'Danh sách công khai đang được chuẩn bị.'}</p>
${filters.q || filters.topic || filters.modality ? `<a href="/experts?source=${e(source)}">Xóa bộ lọc</a>` : '<a href="/buoi-dau">Xem hướng dẫn buổi đầu</a>'}</div>`}</div></section>` });
}

export function profilePage(config, expert, source, booking, contactable) {
  return layout(config, { title: expert.name, description: expert.summary, path: `/experts/${expert.slug}`, booking,
    main: `<section class="page-head"><div class="wrap">${crumb('/experts', 'Tất cả chuyên gia')}<div class="profile-title">${avatar(expert)}<div><h1>${e(expert.name)}</h1><p>${e(expert.role)}</p></div></div></div></section>
<section class="section section--tight"><div class="wrap split"><div class="prose">
${expert.demo ? '<p class="callout">Hồ sơ minh họa, dùng để kiểm thử giao diện và luồng đặt hẹn.</p>' : ''}
<h2>Giới thiệu</h2><p>${e(expert.summary)}</p><h2>Lĩnh vực hỗ trợ</h2>
<ul>${expert.topics.map((key) => `<li>${e(topics[key])}</li>`).join('')}</ul><h2>Đào tạo và thông tin chuyên môn</h2><p>${e(expert.credentials)}</p>
<h2>Buổi gặp đầu tiên</h2><p>Bạn có thể hỏi về hướng trao đổi, chi phí và quy tắc đổi hoặc hủy khi điều phối liên hệ.</p><a href="/buoi-dau">Đọc hướng dẫn buổi đầu</a></div>
<aside class="panel"><h2>Thông tin buổi gặp</h2><dl class="facts"><div><dt>Chi phí</dt><dd>${e(formatPrice(expert.price))} / buổi</dd></div><div><dt>Thời lượng</dt><dd>${expert.minutes} phút</dd></div>
<div><dt>Hình thức</dt><dd>${expert.modalities.map((key) => e(modalities[key])).join(', ')}</dd></div><div><dt>Ngôn ngữ</dt><dd>${expert.languages.map((key) => e(languages[key])).join(', ')}</dd></div></dl>
${contactable ? `${actionLink(book(expert.slug, source), 'Gửi yêu cầu hẹn')}<p class="hint">Đội ngũ phản hồi trong ${config.slaHours} giờ kể từ khi tiếp nhận.</p>`
      : `<p class="callout">Hồ sơ hiện chưa nhận yêu cầu hẹn mới.</p>${actionLink('/experts', 'Xem chuyên gia khác', 'secondary')}`}</aside></div></section>` });
}

export function firstVisit(config, booking) {
  return layout(config, { title: 'Buổi tư vấn đầu tiên', path: '/buoi-dau', booking, main:
    heading('Buổi tư vấn đầu tiên', 'Từ lúc tìm hiểu chuyên gia tới khi nhận xác nhận, bạn có thể xem trước từng bước.') +
    `<section class="section section--tight"><div class="wrap split"><div class="prose"><h2>Quy trình đặt hẹn</h2>${stepList()}
<h2>Câu hỏi thường gặp</h2><div class="faq">${faqs.map(([question, answer]) => `<details><summary>${e(question)}</summary><p>${e(answer)}</p></details>`).join('')}</div></div>
<aside class="panel"><h2>Sẵn sàng xem hồ sơ?</h2><p>Mỗi hồ sơ hiển thị thời lượng, hình thức và giá mỗi buổi.</p>${actionLink('/experts', 'Xem chuyên gia và chi phí')}</aside></div></section>` });
}

function fieldError(errors, key) {
  return errors[key] ? `<span class="field-error" id="err-${key}">${e(errors[key])}</span>` : '';
}
function invalid(errors, key) {
  return errors[key] ? ` aria-invalid="true" aria-describedby="err-${key}"` : '';
}

export function bookingPage(config, { experts, booking, key, values = {}, error }) {
  const errors = error?.fields ?? {};
  const current = experts.find((item) => item.slug === values.expertSlug);
  const applicable = current ? current.modalities : Array.from(new Set(experts.flatMap((expert) => expert.modalities)));
  const choices = Object.entries(modalities).filter(([id]) => applicable.includes(id));
  const body = !booking || !experts.length ? `<div class="empty"><h2>Đang tạm dừng nhận lịch</h2><p>Bạn có thể xem hồ sơ hoặc tìm hiểu cách chuẩn bị cho buổi đầu.</p>${actionLink('/experts', 'Xem chuyên gia', 'secondary')}</div>` :
    `<form class="form panel" action="/dat-hen" method="post" aria-label="Gửi yêu cầu hẹn">
<input type="hidden" name="requestKey" value="${e(key)}"><input type="hidden" name="source" value="${e(values.source || 'direct')}">
${error ? `<p class="form-error" role="alert">${e(error.message)}</p>` : ''}
<label for="expertSlug">Chuyên gia</label><select id="expertSlug" name="expertSlug"${invalid(errors, 'expertSlug')} required>
${config.matching ? `<option value="matching"${selected(!current, true)}>Nhờ điều phối gợi ý</option>` : '<option value="">Chọn hồ sơ</option>'}
${experts.map((item) => `<option value="${e(item.slug)}" data-modes="${e(item.modalities.join(' '))}"${selected(values.expertSlug, item.slug)}>${e(item.name)} · ${e(formatPrice(item.price))} / buổi</option>`).join('')}</select>${fieldError(errors, 'expertSlug')}
<label for="modality">Hình thức gặp</label><select id="modality" name="modality"${invalid(errors, 'modality')} required>
${Object.entries(modalities).map(([id, name]) => `<option value="${id}"${selected(values.modality || choices[0]?.[0], id)}>${e(name)}</option>`).join('')}</select>${fieldError(errors, 'modality')}
<label for="contactMode">Phương thức liên hệ</label><select id="contactMode" name="contactMode"${invalid(errors, 'contactMode')}>
<option value="email"${selected(values.contactMode, 'email')}>Email</option><option value="phone"${selected(values.contactMode, 'phone')}>Điện thoại</option></select>${fieldError(errors, 'contactMode')}
<label for="contact">Email hoặc số điện thoại</label><input id="contact" name="contact" required maxlength="180" value="${e(values.contact)}"${invalid(errors, 'contact')}>${fieldError(errors, 'contact')}
${config.demo ? '<p class="hint">Dữ liệu thử dùng ban@example.com hoặc 0900000000.</p>' : ''}
<label for="displayName">Tên xưng hô <span class="hint">(tùy chọn)</span></label><input id="displayName" name="displayName" maxlength="60" value="${e(values.displayName)}"${invalid(errors, 'displayName')}>${fieldError(errors, 'displayName')}
<label for="timePreference">Khoảng giờ mong muốn <span class="hint">(tùy chọn)</span></label><select id="timePreference" name="timePreference"${invalid(errors, 'timePreference')}>
${Object.entries(preferences).map(([id, name]) => `<option value="${e(id)}"${selected(values.timePreference || '', id)}>${e(name)}</option>`).join('')}</select>${fieldError(errors, 'timePreference')}
<p class="hint">Thông tin dùng để liên hệ và sắp lịch. Chi tiết tại trang <a href="/quyen-rieng-tu">quyền riêng tư</a>.</p>
<label class="check"><input type="checkbox" name="acknowledge" value="1" required${checked(values.acknowledge === '1')}${invalid(errors, 'acknowledge')}> Tôi đã đọc thông tin về việc sử dụng dữ liệu.</label>${fieldError(errors, 'acknowledge')}
<button type="submit" class="button button--primary">Gửi yêu cầu hẹn</button></form>`;
  return layout(config, { title: 'Gửi yêu cầu hẹn', path: '/dat-hen', privatePage: true, booking,
    main: heading('Gửi yêu cầu hẹn', 'Chọn cách gặp và để lại thông tin để điều phối liên hệ xác nhận.', crumb('/experts', 'Xem chuyên gia')) +
    `<section class="section section--tight"><div class="wrap split">${body}<aside class="panel panel--soft"><h2>Sau khi gửi</h2>
<p>Giữ mã yêu cầu để đối soát. Đội ngũ phản hồi trong ${config.slaHours} giờ từ lúc tiếp nhận và xác nhận thời điểm gặp qua phương thức bạn chọn.</p>
<a href="/buoi-dau">Tìm hiểu buổi đầu</a></aside></div></section>` });
}

export function receipt(config, result, booking) {
  return layout(config, { title: 'Đã tiếp nhận yêu cầu', path: '/dat-hen', privatePage: true, booking,
    main: `<section class="section"><div class="wrap narrow panel"><h1>Đã tiếp nhận yêu cầu</h1><p>Mã yêu cầu</p>
<p class="request-code">${e(result.code)}</p><p>Thời hạn phản hồi dự kiến <strong>${e(formatTime(result.dueAt))}</strong>.</p>
<p>Điều phối sẽ liên hệ để xác nhận giờ và cách gặp. Giữ mã này để đối soát khi cần trao đổi.</p>
${result.trackingPath ? `<h2>Theo dõi yêu cầu</h2><p>Lưu liên kết riêng để xem trạng thái hoặc gửi đề nghị đổi, hủy. Liên kết có hiệu lực ${config.trackingDays} ngày kể từ khi cấp.</p>${trackingLink(result.trackingPath, true)}`
  : '<p><a href="/theo-doi">Xem cách lấy lại liên kết theo dõi</a></p>'}
${config.demo ? '<p class="callout">Đây là yêu cầu mẫu. Có thể xem và xử lý thử trong khu vực điều phối.</p>' : ''}
<div class="actions">${actionLink('/', 'Về trang chủ')}${actionLink('/buoi-dau', 'Xem hướng dẫn buổi đầu', 'secondary')}</div></div></section>` });
}

function trackingLink(path, openLink = false) {
  return `<div class="tracking-link">
<div class="actions">${openLink ? actionLink(path, 'Mở trang theo dõi') : ''}
<button class="button button--secondary" type="button" data-copy-tracking hidden>Sao chép liên kết riêng</button></div>
<label>Liên kết theo dõi riêng
<input type="text" readonly value="${e(path)}" data-tracking-url autocomplete="off" spellcheck="false"></label>
<p class="hint" data-copy-status role="status"></p></div>`;
}

export function trackingHelp(config) {
  return layout(config, { title: 'Theo dõi yêu cầu', path: '/theo-doi', privatePage: true, main:
    heading('Theo dõi yêu cầu', 'Mở liên kết riêng được cung cấp sau khi gửi yêu cầu hẹn.') +
    `<section class="section section--tight"><div class="wrap narrow panel"><h2>Bạn chưa có liên kết?</h2>
<p>Điều phối có thể cấp lại sau khi đối chiếu thông tin liên hệ đã dùng để gửi yêu cầu. Chuẩn bị mã yêu cầu nếu bạn còn lưu.</p>
${config.supportEmail ? `<a href="mailto:${e(config.supportEmail)}">Liên hệ điều phối</a>` :
  '<p class="hint">Ở bản minh họa, dùng liên kết từ màn hình tiếp nhận hoặc cấp lại trong khu vực điều phối.</p>'}
</div></section>` });
}

export function trackingUnlock(config, path, error = '') {
  return layout(config, { title: 'Mở trang theo dõi', path, privatePage: true, main:
    heading('Mở trang theo dõi', 'Dùng liên kết riêng đã lưu để mở chi tiết yêu cầu.') +
    `<section class="section section--tight"><div class="wrap narrow"><form class="form panel" method="post" action="${e(path)}" data-tracking-unlock>
${hidden('action', 'unlock')}
${error ? `<p role="alert" class="form-error">${e(error)}</p>` : ''}
<label for="accessKey">Khóa trong liên kết riêng</label>
<input id="accessKey" type="password" name="accessKey" required maxlength="64" pattern="[a-f0-9]{64}" autocomplete="off">
<p class="hint">Nếu trình duyệt không tự mở, nhập phần khóa nằm sau dấu # trong liên kết.</p>
<button class="button button--primary">Mở yêu cầu</button>
<a href="/theo-doi">Tôi cần lấy lại liên kết</a></form></div></section>` });
}

function meetingDetails(value) {
  if (value?.startsWith('https://') && !/\s/.test(value)) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) {
        return `<a href="${e(url.href)}" rel="noreferrer noopener" target="_blank">Mở liên kết tham gia</a>`;
      }
    } catch {
      // Điều phối cũng có thể lưu tên phòng hoặc hướng dẫn dạng văn bản.
    }
  }
  return e(value || 'Điều phối sẽ gửi thông tin tham gia.');
}

export function trackingPage(config, path, item, sent = false, error = '', requestedSlot = '') {
  const openChange = item.changes.find((change) => change.status === 'pending');
  const canSubmit = !openChange && (item.canCancel || item.canReschedule);
  const formBase = `${hidden('action', 'change')}${hidden('csrf', item.csrf)}${hidden('version', item.version)}`;
  const response = item.first_response_at ? `<div><dt>Đã liên hệ lần đầu</dt><dd>${e(formatTime(item.first_response_at))}</dd></div>` :
    ['new', 'reviewing'].includes(item.status) ? `<div><dt>Hạn phản hồi</dt><dd>${e(formatTime(item.due_at))}</dd></div>` : '';
  const appointment = item.status === 'confirmed' && item.start_at ? `<h2>Lịch đã xác nhận</h2><dl class="facts">
<div><dt>Bắt đầu</dt><dd>${e(formatTime(item.start_at))}</dd></div><div><dt>Kết thúc dự kiến</dt><dd>${e(formatTime(item.end_at))}</dd></div>
<div><dt>Phí khi chốt</dt><dd>${e(formatPrice(item.price))}</dd></div><div><dt>Cách tham gia</dt><dd>${meetingDetails(item.meeting)}</dd></div></dl>` : '';
  return layout(config, { title: 'Theo dõi yêu cầu', path, privatePage: true, main:
    heading('Theo dõi yêu cầu', 'Xem tình trạng yêu cầu và thông tin buổi hẹn.') +
    `<section class="section section--tight"><div class="wrap split"><section class="panel">
<h2>Yêu cầu của bạn</h2><p class="request-code">${e(item.code)}</p><p>${badge(item.status)}</p>
<dl class="facts"><div><dt>Ngày gửi</dt><dd>${e(formatTime(item.created_at))}</dd></div>
<div><dt>Chuyên gia</dt><dd>${e(item.expert_name || 'Đang chờ điều phối gợi ý')}</dd></div>
<div><dt>Hình thức</dt><dd>${e(modalities[item.modality])}</dd></div>${response}</dl>${appointment}
<form method="post" action="${e(path)}">${hidden('action', 'lock')}${hidden('csrf', item.csrf)}
<button class="text-button">Đóng quyền xem trên thiết bị này</button></form></section>
<section class="panel"><h2>Đổi hoặc hủy</h2>
${sent && openChange ? '<p class="callout" role="status">Đã gửi đề nghị cho điều phối.</p>' : ''}
${error ? `<p class="form-error" role="alert">${e(error)}</p>` : ''}
${openChange ? `<p><strong>${e(changeKinds[openChange.kind])}</strong> · Đang chờ xử lý.</p>
${item.status === 'confirmed' ? '<p>Giữ kế hoạch theo giờ đã xác nhận cho đến khi điều phối cập nhật kết quả.</p>' : ''}` :
  canSubmit ? '<p>Điều phối sẽ xem đề nghị và cập nhật kết quả tại đây.</p>' : '<p>Yêu cầu hiện không nhận thêm đề nghị đổi hoặc hủy.</p>'}
${canSubmit && item.canReschedule ? `<form method="post" action="${e(path)}" class="form change-form">
${formBase}${hidden('kind', 'reschedule')}<label for="requested-slot">Giờ mới mong muốn (giờ Việt Nam)</label>
<input type="datetime-local" id="requested-slot" name="requestedSlot" value="${e(requestedSlot)}" required>
<button class="button button--primary">Gửi đề nghị đổi giờ</button></form>` : ''}
${canSubmit && item.canCancel ? `<details class="change-form"><summary>Đề nghị hủy</summary><p>Điều phối sẽ kiểm tra và xác nhận kết quả hủy.</p>
<form method="post" action="${e(path)}">${formBase}${hidden('kind', 'cancel')}
<button class="button button--secondary">Gửi đề nghị hủy</button></form></details>` : ''}
${item.changes.length ? `<h3 class="admin-heading">Lịch sử đề nghị</h3><ul class="history">
${item.changes.map((change) => `<li><strong>${e(changeKinds[change.kind])} · ${e(changeStates[change.status])}</strong>
<span>Gửi ${e(formatTime(change.created_at))}${change.requested_start_at ? ` · Giờ mong muốn ${e(formatTime(change.requested_start_at))}` : ''}</span>
${change.resolved_at ? `<span>Cập nhật ${e(formatTime(change.resolved_at))}</span>` : ''}</li>`).join('')}</ul>` : ''}
</section></div></section>` });
}

export function articlesPage(config, list, booking) {
  return layout(config, { title: 'Bài viết', path: '/articles', booking, main:
    heading('Bài viết', 'Đọc cách chuẩn bị, tìm chuyên gia và hiểu chi phí trước khi đặt hẹn.') +
    `<section class="section section--tight"><div class="wrap">${list.length ? articleCards(list) : '<div class="empty"><p>Bài viết đang được biên tập và duyệt.</p><a href="/buoi-dau">Xem hướng dẫn buổi đầu</a></div>'}</div></section>` });
}

export function readArticle(config, article, booking) {
  return layout(config, { title: article.title, path: `/articles/${article.slug}`, description: article.description, booking,
    main: heading(article.title, article.description, crumb('/articles', 'Tất cả bài viết')) +
    `<section class="section section--tight"><article class="wrap narrow prose">
${article.review?.published ? `<p class="hint">Tác giả ${e(article.review.writer)} · Người duyệt ${e(article.review.reviewer)} · Cập nhật ${e(article.review.updated_at.slice(0, 10))}</p>` :
      '<p class="callout">Nội dung minh họa để duyệt trước khi xuất bản.</p>'}
${article.sections.map(([title, body]) => `<h2>${e(title)}</h2><p>${e(body)}</p>`).join('')}
${actionLink('/experts?source=article', 'Xem chuyên gia và chi phí')}</article></section>` });
}

export function simple(config, path, booking) {
  const page = {
    '/ve-chung-toi': ['Về Trị Liệu', 'Trị Liệu giúp người lần đầu tìm tư vấn tâm lý dễ xem hồ sơ, chi phí và cách gửi yêu cầu hẹn.',
      `<h2>Ai vận hành?</h2><p>${e(config.operator)} phụ trách nội dung công khai và tiếp nhận yêu cầu đặt hẹn.</p>
<h2>Cách buổi hẹn được sắp xếp</h2><p>Điều phối làm việc với người gửi và chuyên gia để thống nhất giờ, phí và hình thức gặp. Luồng thử nghiệm hướng tới người trưởng thành muốn tìm hiểu buổi tư vấn đầu tiên.</p>
<p>Nếu có tình huống khẩn cấp, hãy liên hệ dịch vụ cấp cứu tại địa phương hoặc đến cơ sở y tế gần nhất.</p>
      <p><a href="/quyen-rieng-tu">Tìm hiểu quyền riêng tư</a></p>`],
    '/quyen-rieng-tu': ['Quyền riêng tư', 'Thông tin cần cung cấp khi gửi yêu cầu hẹn và cách sử dụng.',
      `<p>Đơn vị vận hành <strong>${e(config.operator)}</strong>. Phiên bản thông báo <strong>${e(config.policyVersion)}</strong>.</p>
      <h2>Thông tin được dùng để làm gì?</h2><p>Chúng tôi xử lý một phương thức liên hệ, lựa chọn chuyên gia hoặc hình thức, tên xưng hô và khoảng giờ nếu bạn cung cấp. Đội điều phối dùng thông tin để phản hồi, sắp lịch và hỗ trợ đổi hoặc hủy.</p>
      <h2>Ai có thể truy cập?</h2><p>Điều phối phụ trách công việc đặt hẹn. Chuyên gia được xem thông tin lịch mình phụ trách. Người quản trị được phân quyền theo nhiệm vụ.</p>
      <h2>Liên kết theo dõi riêng</h2><p>Liên kết cho phép xem tình trạng, thông tin lịch và gửi đề nghị đổi hoặc hủy. Giữ liên kết riêng và đóng quyền xem khi dùng thiết bị chung.</p>
      <h2>Thời gian lưu</h2><p>Đội vận hành lên lịch ẩn danh dữ liệu liên hệ của yêu cầu đã kết thúc sau ${config.retentionDays} ngày, theo chính sách áp dụng. Số liệu vận hành tổng hợp chỉ dùng để theo dõi dịch vụ.</p>
      <h2>Liên hệ về dữ liệu</h2><p>${config.privacyEmail ? `<a href="mailto:${e(config.privacyEmail)}">${e(config.privacyEmail)}</a>` : 'Phiên bản minh họa sử dụng dữ liệu mẫu. Kênh liên hệ sẽ được công bố trước khi mở dịch vụ.'}</p>`],
    '/tu-danh-gia': ['Tự đánh giá tâm trạng', 'Công cụ đang chờ thẩm định chuyên môn.',
      `<p>Khi sẵn sàng, trang sẽ công bố phạm vi sử dụng, cách đọc kết quả và bước theo dõi. Bạn có thể đọc hướng dẫn cho buổi tư vấn đầu tiên.</p>${actionLink('/buoi-dau', 'Xem hướng dẫn buổi đầu')}`],
    '/screening': ['Tiếp nhận trước buổi hẹn', 'Điều phối sẽ hướng dẫn bước tiếp nhận nếu cần để chuẩn bị buổi gặp.',
      `<p>Hãy xem trước hồ sơ, chi phí và thông tin buổi đầu.</p>${actionLink('/experts', 'Xem chuyên gia và chi phí')}`],
  }[path];
  return layout(config, { title: page[0], path, privatePage: path === '/tu-danh-gia' || path === '/screening', booking,
    main: heading(page[0], page[1]) + `<section class="section section--tight"><div class="wrap narrow prose">${page[2]}</div></section>` });
}

export function errorPage(config, status, message) {
  return layout(config, { title: 'Không thể mở trang', privatePage: true, main:
    `<section class="section"><div class="wrap narrow panel"><h1>${status === 404 ? 'Không tìm thấy trang' : 'Chưa thể thực hiện'}</h1>
<p>${e(message)}</p>${actionLink('/', 'Về trang chủ', 'secondary')}</div></section>` });
}

export function loginPage(config, message = '') {
  return layout(config, { title: 'Đăng nhập điều phối', path: '/dieu-phoi', privatePage: true, main:
    heading('Đăng nhập điều phối', 'Khu vực dành cho người được phân công quản lý lịch.') +
    `<section class="section section--tight"><div class="wrap narrow"><form action="/dieu-phoi" method="post" class="form panel">
${message ? `<p class="form-error" role="alert">${e(message)}</p>` : ''}
<label for="username">Tên đăng nhập</label><input id="username" name="username" autocomplete="username" required maxlength="40">
<label for="password">Mật khẩu</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="512">
<button class="button button--primary">Đăng nhập</button>
${config.demo ? '<p class="hint">Tài khoản mẫu mặc định xem trong README.md.</p>' : ''}</form></div></section>` });
}

const hidden = (name, value) => `<input type="hidden" name="${name}" value="${e(value)}">`;
const csrf = (session) => hidden('csrf', session.csrf);
const badge = (state) => `<span class="badge badge--${e(state)}">${e(requestStates[state])}</span>`;
const adminTabs = (session) => `<div class="admin-tabs"><a href="/dieu-phoi">Yêu cầu hẹn</a>
${session.role === 'owner' ? '<a href="/dieu-phoi/chuyen-gia">Hồ sơ chuyên gia</a><a href="/dieu-phoi/bai-viet">Duyệt bài viết</a>' : ''}
<form method="post" action="/dieu-phoi/logout">${csrf(session)}<button class="text-button">Đăng xuất</button></form></div>`;

function admin(config, session, title, body, { description = '', error = '' } = {}) {
  return layout(config, { title, path: '/dieu-phoi', privatePage: true, main:
    heading(title, description) + `<section class="section section--tight"><div class="wrap">${adminTabs(session)}
${error ? `<p role="alert" class="form-error">${e(error)}</p>` : ''}${body}</div></section>` });
}

export function dashboardPage(config, session, { stats, rows, filter, lane, counts, booking }) {
  const labels = [['requests', 'Yêu cầu tuần này'], ['confirmed', 'Xác nhận tuần này'], ['completed', 'Buổi đã diễn ra'], ['overdue', 'Yêu cầu quá hạn']];
  const laneQuery = (key) => new URLSearchParams({ lane: key, ...(filter ? { status: filter } : {}) });
  return admin(config, session, 'Điều phối lịch hẹn', `<div class="stats">${labels.map(([key, label]) => `<div><span>${e(label)}</span><strong>${stats[key]}</strong></div>`).join('')}</div>
<h2 class="admin-heading">Hàng đợi ưu tiên</h2>
<nav class="queue-tabs" aria-label="Nhóm ưu tiên">${Object.entries(queueLanes).map(([key, label]) =>
  `<a href="/dieu-phoi?${e(laneQuery(key))}"${lane === key ? ' aria-current="page"' : ''}>${e(label)} <strong>${counts[key]}</strong></a>`).join('')}</nav>
<p class="hint">Bộ đếm tính trên toàn bộ yêu cầu. Nhóm sắp quá hạn gồm yêu cầu chưa phản hồi và còn tối đa ${config.queueSoonHours} giờ.</p>
<div class="admin-filter"><form action="/dieu-phoi" method="get">${hidden('lane', lane)}<label for="status">Trạng thái</label><select id="status" name="status"><option value="">Tất cả</option>
${Object.entries(requestStates).map(([key, label]) => `<option value="${key}"${selected(filter, key)}>${e(label)}</option>`).join('')}</select> <button class="button button--secondary">Lọc</button></form>
${session.role === 'owner' ? `<form action="/dieu-phoi/tiep-nhan" method="post">${csrf(session)}${hidden('paused', booking ? '1' : '0')}
<button class="button button--secondary">${booking ? 'Tạm dừng nhận mới' : 'Gỡ tạm dừng'}</button></form>` : ''}</div>
${rows.length ? `<div class="table-wrap"><table class="queue-table"><caption>${e(queueLanes[lane])} · Hiển thị tối đa 100 yêu cầu</caption><thead><tr><th scope="col">Mã yêu cầu</th><th scope="col">Chuyên gia</th><th scope="col">Trạng thái</th><th scope="col">Hạn phản hồi</th><th scope="col">Phụ trách</th><th scope="col">Việc tiếp theo</th></tr></thead><tbody>
${rows.map((row) => `<tr><td><a href="/dieu-phoi/yeu-cau/${e(row.code)}">${e(row.code)}</a></td><td>${e(row.expert_name || 'Nhờ gợi ý')}</td>
<td>${badge(row.status)}</td><td>${e(formatTime(row.due_at))}${row.overdue ? '<span class="queue-alert">Quá hạn</span>' : row.soon ? '<span class="queue-soon">Sắp quá hạn</span>' : row.first_response_at ? '<span class="hint queue-alert-neutral">Đã phản hồi</span>' : ''}</td>
<td>${e(row.assigned_to || 'Chưa phân công')}</td><td>${row.change_kind ? e(changeKinds[row.change_kind]) : row.waiting ? 'Phản hồi khách' : row.needs_contact ? 'Xử lý thông báo' : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Chưa có yêu cầu phù hợp với bộ lọc này.</div>'}
<h2 class="admin-heading">Số lần xem và gửi theo kênh trong tuần</h2>
${stats.channels.length ? `<div class="table-wrap"><table><thead><tr><th>Kênh</th><th>Hành động</th><th>Số lần</th></tr></thead><tbody>
${stats.channels.map((row) => `<tr><td>${e(sources[row.source])}</td><td>${row.event === 'booking_sent' ? 'Gửi yêu cầu' : 'Xem hồ sơ'}</td><td>${row.value}</td></tr>`).join('')}</tbody></table></div>` : '<p>Chưa có số liệu trong tuần.</p>'}`,
  { description: booking ? 'Đang nhận yêu cầu mới theo cấu hình.' : 'Hiện đang tạm dừng nhận yêu cầu mới.' });
}

export function detailPage(config, session, booking, experts, error = '', newTrackingPath = '') {
  const endpoint = `/dieu-phoi/yeu-cau/${booking.code}`;
  const beginning = `${csrf(session)}${hidden('version', booking.version)}`;
  const allowed = {
    new: ['reviewing', 'responded', 'canceled', 'closed'], reviewing: ['responded', 'canceled', 'closed'],
    confirmed: ['completed', 'no_show', 'canceled'],
  }[booking.status] || [];
  const change = booking.pendingChange;
  const date = change?.requested_start_at || booking.appointment?.start_at;
  const dateValue = date ? new Date(Date.parse(date) + 7 * 3_600_000).toISOString().slice(0, 16) : '';
  const noticesList = booking.notices.filter((item) => item.status === 'pending');
  return admin(config, session, booking.code, `<p class="back"><a href="/dieu-phoi">← Về hàng đợi ưu tiên</a></p>
${change ? `<section class="panel change-panel"><h2>Khách đang chờ xử lý</h2><p><strong>${e(changeKinds[change.kind])}</strong> · Gửi ${e(formatTime(change.created_at))}</p>
${change.requested_start_at ? `<p>Giờ mong muốn <strong>${e(formatTime(change.requested_start_at))}</strong>. Xác nhận bằng biểu mẫu lịch bên dưới.</p>` : ''}
<form action="${endpoint}" method="post" class="actions">${beginning}${hidden('changeId', change.id)}
${change.kind === 'cancel' ? '<button class="button button--primary" name="action" value="canceled">Chấp nhận hủy</button>' : ''}
<button class="button button--secondary" name="action" value="decline_change">Từ chối đề nghị</button></form></section>` : ''}
<div class="split"><section class="panel">
<h2>Chi tiết yêu cầu</h2><p>${badge(booking.status)}</p><dl class="facts">
<div><dt>Liên hệ</dt><dd>${e(booking.contact || 'Đã ẩn danh')}${booking.contact ? ` (${booking.contact_mode === 'email' ? 'email' : 'điện thoại'})` : ''}</dd></div>
<div><dt>Tên xưng hô</dt><dd>${e(booking.display_name || '—')}</dd></div><div><dt>Hình thức</dt><dd>${e(modalities[booking.modality])}</dd></div>
<div><dt>Khoảng giờ</dt><dd>${e(preferences[booking.time_preference] || '—')}</dd></div><div><dt>Hạn phản hồi</dt><dd>${e(formatTime(booking.due_at))}</dd></div>
<div><dt>Lần liên hệ đầu</dt><dd>${e(formatTime(booking.first_response_at))}</dd></div>
${booking.appointment ? `<div><dt>Giờ hẹn</dt><dd>${e(formatTime(booking.appointment.start_at))}</dd></div><div><dt>Phí khi chốt</dt><dd>${e(formatPrice(booking.appointment.price))}</dd></div>` : ''}</dl>
${allowed.length ? `<form method="post" action="${endpoint}" class="actions" aria-label="Cập nhật trạng thái">${beginning}
${allowed.filter((id) => (id !== 'responded' || !booking.first_response_at) && (id !== 'canceled' || change?.kind !== 'cancel'))
  .map((id) => `<button class="button button--secondary" name="action" value="${id}">${e(actions[id])}</button>`).join('')}</form>` : ''}
<h2>Việc cần liên hệ</h2>${noticesList.length ? noticesList.map((notice) => `<form action="${endpoint}" method="post" class="notice-row">
${beginning}${hidden('action', 'notice_done')}${hidden('noticeId', notice.id)}<span>${e(notices[notice.kind])}</span><button class="text-button">Đã thực hiện</button></form>`).join('') : '<p>Không còn thông báo chờ xử lý.</p>'}
<h2>Liên kết theo dõi của khách</h2>
${newTrackingPath ? `<p class="callout" role="status">Đã cấp liên kết mới. Gửi qua kênh liên hệ đã đối chiếu. Liên kết này chỉ hiện ở lần cấp.</p>${trackingLink(newTrackingPath)}`
  : booking.contact ? `<p class="hint">${booking.trackingExpiresAt > Date.now() ? `Có hiệu lực đến ${e(formatTime(booking.trackingExpiresAt))}.` : 'Chưa có liên kết còn hiệu lực.'} Cấp lại sẽ vô hiệu hóa liên kết trước.</p>
<details><summary>Cấp liên kết mới</summary><form action="${endpoint}" method="post" class="form change-form">
${beginning}${hidden('action', 'rotate_tracking')}<label class="check"><input type="checkbox" name="verifiedRecipient" value="1" required> Đã đối chiếu người nhận.</label>
<button class="button button--secondary">Cấp lại liên kết</button></form></details>` : '<p>Thông tin liên hệ đã ẩn danh.</p>'}
</section><section class="panel"><h2>${booking.appointment ? 'Đổi giờ hẹn' : 'Xác nhận lịch'}</h2>
${['reviewing', 'confirmed'].includes(booking.status) && booking.first_response_at && change?.kind !== 'cancel' ?
    `<form class="form" method="post" action="${endpoint}">${beginning}${hidden('action', 'confirmed')}
<label for="assigned-expert">Chuyên gia</label><select id="assigned-expert" name="expertSlug" required><option value="">Chọn chuyên gia</option>
${experts.filter((item) => item.modalities.includes(booking.modality)).map((item) => `<option value="${e(item.slug)}"${selected(booking.expert_slug, item.slug)}>${e(item.name)}</option>`).join('')}</select>
<label for="slot">Giờ hẹn theo giờ Việt Nam</label><input id="slot" type="datetime-local" name="slot" required value="${e(dateValue)}">
<label for="meeting">Nơi gặp hoặc thông tin tham gia</label><textarea id="meeting" name="meeting" maxlength="500" required>${e(booking.appointment?.meeting)}</textarea>
<button class="button button--primary">${booking.appointment ? 'Lưu giờ mới' : 'Xác nhận lịch'}</button></form>`
    : `<p>${change?.kind === 'cancel' ? 'Xử lý đề nghị hủy trước khi cập nhật giờ.' : booking.status === 'new' || booking.status === 'reviewing' ? 'Ghi nhận đã liên hệ trước khi xác nhận.' : 'Yêu cầu đã kết thúc.'}</p>`}
<h2>Lịch sử</h2><ul class="history">${booking.history.map((event) => `<li><strong>${e(actions[event.action] || (event.action === 'notice_done' ? 'Đã thực hiện thông báo' : requestStates[event.to_status]))}</strong>
<span>${e(event.actor)} · ${e(formatTime(event.created_at))}</span></li>`).join('')}</ul></section></div>`, { error });
}

export function profilesAdmin(config, session, experts) {
  return admin(config, session, 'Quản lý chuyên gia', `<div class="actions">${actionLink('/dieu-phoi/chuyen-gia/moi', 'Thêm hồ sơ')}</div>
<div class="table-wrap"><table><thead><tr><th>Hồ sơ</th><th>Xuất bản</th><th>Nhận lịch</th></tr></thead>
<tbody>${experts.map((item) => `<tr><td><a href="/dieu-phoi/chuyen-gia/${e(item.slug)}">${e(item.name)}</a></td>
<td>${item.published ? 'Đã xuất bản' : 'Bản nháp'}</td><td>${item.open ? 'Đang mở' : 'Tạm dừng'}</td></tr>`).join('')}</tbody></table></div>`);
}

export function profileEdit(config, session, existing, raw = {}, error = '') {
  const item = existing ?? {};
  const value = (key) => raw[key] ?? item[key] ?? '';
  const flag = (key, list, id) => Object.keys(raw).length ? raw[key] === '1' : list?.includes(id);
  const checks = (label, entries, prefix, list) => `<fieldset><legend>${label}</legend>${Object.entries(entries).map(([key, name]) =>
    `<label class="check"><input type="checkbox" name="${prefix}_${key}" value="1"${checked(flag(`${prefix}_${key}`, list, key))}> ${e(name)}</label>`).join('')}</fieldset>`;
  return admin(config, session, existing ? 'Chỉnh sửa hồ sơ' : 'Thêm hồ sơ', `<form class="form panel admin-form" method="post"
action="/dieu-phoi/chuyen-gia/${e(existing?.slug || 'moi')}">${csrf(session)}
<label for="slug">Slug công khai</label><input id="slug" name="slug" value="${e(value('slug'))}"${existing ? ' readonly' : ''} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="65">
<label for="name">Tên hiển thị</label><input id="name" name="name" value="${e(value('name'))}" required maxlength="80">
<label for="role">Vai trò hiển thị</label><input id="role" name="role" value="${e(value('role'))}" required maxlength="120">
<label for="summary">Giới thiệu</label><textarea id="summary" name="summary" required maxlength="1200">${e(value('summary'))}</textarea>
<label for="credentials">Thông tin đào tạo và chuyên môn công khai</label><textarea id="credentials" name="credentials" maxlength="1500">${e(value('credentials'))}</textarea>
<div class="input-row"><label>Giá / buổi (VND)<input name="price" type="number" required min="0" max="100000000" value="${e(value('price'))}"></label>
<label>Thời lượng (phút)<input name="minutes" type="number" required min="15" max="240" value="${e(value('minutes'))}"></label></div>
${checks('Lĩnh vực', topics, 'topic', item.topics)}${checks('Ngôn ngữ', languages, 'lang', item.languages)}${checks('Hình thức', modalities, 'mode', item.modalities)}
<label class="check"><input type="checkbox" name="verified" value="1"${checked(flag('verified', item.verified ? ['1'] : [], '1'))}> Hồ sơ đã đối chiếu</label>
<label class="check"><input type="checkbox" name="published" value="1"${checked(flag('published', item.published ? ['1'] : [], '1'))}> Xuất bản</label>
<label class="check"><input type="checkbox" name="open" value="1"${checked(flag('open', item.open ? ['1'] : [], '1'))}> Nhận lịch mới</label>
<button class="button button--primary">Lưu hồ sơ</button></form>`, { error });
}

export function articlesAdmin(config, session, list, error = '') {
  return admin(config, session, 'Duyệt bài viết', `<p>Nội dung bài nằm trong src/content.mjs. Lưu tác giả và người duyệt trước khi đưa bài lên bản công khai.</p>
<div class="card-grid">${list.map((item) => `<form class="form panel" action="/dieu-phoi/bai-viet/${e(item.slug)}" method="post">
${csrf(session)}<h2>${e(item.title)}</h2>
<label>Tác giả<input name="writer" maxlength="100" value="${e(item.review?.writer)}"></label>
<label>Người duyệt<input name="reviewer" maxlength="100" value="${e(item.review?.reviewer)}"></label>
<label class="check"><input type="checkbox" name="published" value="1"${checked(item.review?.published)}> Xuất bản</label>
<button class="button button--secondary">Lưu trạng thái</button></form>`).join('')}</div>`, { error });
}

export function agendaPage(config, session, rows) {
  return admin(config, session, 'Lịch của tôi', `<p>Các buổi đã xác nhận và được phân công cho hồ sơ của bạn.</p>
${rows.length ? `<ul class="agenda">${rows.map((row) => `<li class="panel"><strong>${e(formatTime(row.start_at))}</strong>
<p>${e(modalities[row.modality])} · ${e(row.meeting || '')}</p></li>`).join('')}</ul>` : '<div class="empty">Chưa có lịch sắp tới.</div>'}`);
}
