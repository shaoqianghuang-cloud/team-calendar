/* 团队日历 · 本地服务器（静态托管 + CloudBase API 同源代理）
 * 用法：node server.js  然后访问 http://<本机IP>:8765/
 * 原理：网页里 /api/... 的请求由本服务器转发到 CloudBase 网关，
 *       浏览器看到的是同源请求，不受 CORS / CSP / 安全域名限制。
 */
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8765;
// 仅用于本地联调测试：置 1 才允许 CalDAV 访问本机/内网地址（生产必须关闭）
const ALLOW_PRIVATE_DAV = process.env.TEAM_CAL_ALLOW_PRIVATE_DAV === '1';
const ENV = process.env.TCB_ENV || process.env.CLOUD_ENV || 'team-calendar-d3g9v44pne9dddae4';
// CloudBase 网关地址：云托管内可用环境变量指向内网域名（免绕公网），默认走公网网关
const CLOUD_HOST = process.env.CLOUD_API_HOST || ENV + '.api.tcloudbasegateway.com';
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  let file = path.normalize(path.join(ROOT, rel));
  if (file.indexOf(ROOT) !== 0) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found: ' + rel); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}

function proxy(req, res, pathname, query) {
  const target = (pathname === '/api' ? '' : pathname.replace(/^\/api/, '')) || '/';
  const urlPath = target + (query ? '?' + query : '');
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const headers = Object.assign({}, req.headers);
    // 浏览器会带 Origin/Referer，原样转发会触发云端 CORS 校验（403）。
    // 这是服务器到服务器的转发，必须剥掉这些浏览器专属头。
    delete headers.host;
    delete headers.origin;
    delete headers.referer;
    delete headers['sec-fetch-mode'];
    delete headers['sec-fetch-site'];
    delete headers['sec-fetch-dest'];
    headers.host = CLOUD_HOST;
    const opts = { hostname: CLOUD_HOST, port: 443, method: req.method, path: urlPath, headers: headers };
    if (body.length) headers['content-length'] = body.length;
    const upstream = https.request(opts, ur => {
      const out = Object.assign({}, ur.headers);
      delete out['content-encoding'];   // 避免压缩体二次处理
      delete out['content-length'];
      res.writeHead(ur.statusCode || 502, out);
      ur.pipe(res);
    });
    upstream.on('error', e => {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'proxy_error', message: e.message }));
    });
    if (body.length) upstream.write(body);
    upstream.end();
  });
}

/* ---------- 订阅链接抓取：把手机日历的 webcal/https .ics 链接取回给前端解析 ----------
 * 用途：iPhone 无法直接导出 .ics，但 iCloud/Google 日历可生成订阅链接。
 * 由服务器抓取（浏览器跨域无法直接读），再交给前端 ICS.parse 本地解析。
 * 安全：仅允许 http/https，禁止访问本机/内网地址，限制大小与重定向次数。 */
function isPrivateHost(host) {
  const h = (host || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h === '::1' || h.endsWith('.localhost')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  const m = /^172\.(\d+)\./.exec(h);
  if (m && +m[1] >= 16 && +m[1] <= 31) return true;
  return false;
}

function fetchICal(reqUrl, res, redirectsLeft) {
  let target;
  try {
    // webcal:// 与 webcals:// 是日历订阅协议，等价于 http/https
    if (/^webcals?:\/\//i.test(reqUrl)) reqUrl = reqUrl.replace(/^webcals:/i, 'https:').replace(/^webcal:/i, 'https:');
    target = new URL(reqUrl);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: 'bad_url', message: '链接格式不正确' }));
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: 'bad_protocol', message: '只支持 http/https/webcal 链接' }));
  }
  if (isPrivateHost(target.hostname)) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: 'blocked_host', message: '不允许访问本机或内网地址' }));
  }
  const mod = target.protocol === 'https:' ? https : http;
  const opts = {
    hostname: target.hostname,
    port: target.port || (target.protocol === 'https:' ? 443 : 80),
    path: target.pathname + target.search,
    method: 'GET',
    headers: { 'User-Agent': 'TeamCalendar/1.0 (+ics-subscribe)', 'Accept': 'text/calendar, text/plain, */*' }
  };
  const up = mod.request(opts, ur => {
    if ([301, 302, 303, 307, 308].indexOf(ur.statusCode) >= 0 && ur.headers.location) {
      ur.resume();
      if ((redirectsLeft || 0) <= 0) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'too_many_redirects', message: '重定向次数过多' }));
      }
      const next = new URL(ur.headers.location, reqUrl).toString();
      return fetchICal(next, res, (redirectsLeft || 0) - 1);
    }
    if (ur.statusCode !== 200) {
      ur.resume();
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'upstream_status', status: ur.statusCode, message: '订阅链接返回 ' + ur.statusCode }));
    }
    const chunks = [];
    let size = 0;
    ur.on('data', c => {
      size += c.length;
      if (size > 15 * 1024 * 1024) { up.destroy(); return; }
      chunks.push(c);
    });
    ur.on('end', () => {
      if (size > 15 * 1024 * 1024) {
        res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'too_large', message: '日历文件过大（>15MB）' }));
      }
      const body = Buffer.concat(chunks).toString('utf8');
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(body);
    });
  });
  up.setTimeout(15000, () => up.destroy(new Error('timeout')));
  up.on('error', e => {
    if (res.headersSent) return res.end();
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'fetch_error', message: '抓取订阅链接失败：' + e.message }));
  });
  up.end();
}

/* ============================================================
 * CalDAV 客户端（供网页端连接外部日历服务器，只读导入）
 *   discover：PROPFIND 发现该账号下可用的日历集合
 *   fetch   ：REPORT calendar-query 拉取 VEVENT → 交前端按 ICS 解析
 * 密码只在本次请求内存中使用，不落盘、不写日志；禁止访问本机/内网地址。
 * ============================================================ */
const CALDAV_MAX_BYTES = 8 * 1024 * 1024;

function jsonOut(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function caldavRequest(url, method, body, user, pass, extraHeaders) {
  return new Promise(resolve => {
    let target;
    try { target = new URL(url); }
    catch (e) { return resolve({ status: 0, error: 'bad_url', message: '服务器地址格式不正确' }); }
    if (target.protocol !== 'https:' && target.protocol !== 'http:') {
      return resolve({ status: 0, error: 'bad_protocol', message: '只支持 http/https 地址' });
    }
    if (!ALLOW_PRIVATE_DAV && isPrivateHost(target.hostname)) {
      return resolve({ status: 0, error: 'blocked_host', message: '不允许访问本机或内网地址' });
    }
    const mod = target.protocol === 'https:' ? https : http;
    const headers = {
      'User-Agent': 'TeamCalendar/1.0 (+caldav-client)',
      'Content-Type': 'application/xml; charset=utf-8',
      'Accept': 'application/xml, text/xml, */*'
    };
    if (user) headers['Authorization'] = 'Basic ' + Buffer.from(String(user) + ':' + String(pass || '')).toString('base64');
    Object.keys(extraHeaders || {}).forEach(k => { headers[k] = extraHeaders[k]; });
    const opts = {
      hostname: target.hostname,
      port: target.port || (target.protocol === 'https:' ? 443 : 80),
      path: target.pathname + target.search,
      method: method,
      headers: headers
    };
    const up = mod.request(opts, ur => {
      const chunks = [];
      let size = 0;
      ur.on('data', c => {
        size += c.length;
        if (size <= CALDAV_MAX_BYTES) chunks.push(c);
        else up.destroy();
      });
      ur.on('end', () => resolve({ status: ur.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    up.setTimeout(20000, () => up.destroy(new Error('timeout')));
    up.on('error', e => resolve({ status: 0, error: 'network', message: '连接 CalDAV 服务器失败：' + e.message }));
    if (body) up.write(body);
    up.end();
  });
}

function decodeXml(s) {
  return String(s || '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&amp;/g, '&');
}
function stripCdata(s) {
  return String(s || '').replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '');
}

/** 解析 207 Multi-Status，返回 [{href,name,isCalendar}] */
function parseCalDavProps(xml) {
  const out = [];
  const blocks = String(xml || '').match(/<[A-Za-z0-9]*:?response\b[\s\S]*?<\/[A-Za-z0-9]*:?response>/g) || [];
  blocks.forEach(b => {
    const hrefM = /<[A-Za-z0-9]*:?href[^>]*>([\s\S]*?)<\/[A-Za-z0-9]*:?href>/i.exec(b);
    if (!hrefM) return;
    const href = decodeXml(stripCdata(hrefM[1]).trim());
    const isCalendar = /<[A-Za-z0-9]*:?calendar\s*\/>/i.test(b);
    const isCollection = /<[A-Za-z0-9]*:?collection\s*\/>/i.test(b);
    const nameM = /<[A-Za-z0-9]*:?displayname[^>]*>([\s\S]*?)<\/[A-Za-z0-9]*:?displayname>/i.exec(b);
    const principalM = /<[A-Za-z0-9]*:?current-user-principal[^>]*>[\s\S]*?<[A-Za-z0-9]*:?href[^>]*>([\s\S]*?)<\/[A-Za-z0-9]*:?href>/i.exec(b);
    const homeM = /<[A-Za-z0-9]*:?calendar-home-set[^>]*>[\s\S]*?<[A-Za-z0-9]*:?href[^>]*>([\s\S]*?)<\/[A-Za-z0-9]*:?href>/i.exec(b);
    out.push({
      href: href,
      name: nameM ? decodeXml(stripCdata(nameM[1]).trim()) : '',
      isCalendar: isCalendar,
      isCollection: isCollection,
      principal: principalM ? decodeXml(stripCdata(principalM[1]).trim()) : '',
      homeSet: homeM ? decodeXml(stripCdata(homeM[1]).trim()) : ''
    });
  });
  return out;
}

/** 拼接绝对 URL */
function absUrl(base, href) {
  try {
    if (/^https?:\/\//i.test(href)) return href;
    return new URL(href, base).toString();
  } catch (e) { return href; }
}

/**
 * 发现可同步的日历集合。
 * 策略：① 标准三步（current-user-principal → calendar-home-set → 列日历）
 *      ② 常见 SabreDAV 布局候选路径兜底
 *      ③ 逐个 collection 用 Depth:0 验证是否真是日历
 * 返回 { calendars:[{name,path,url}], diag:[{url,status,note}] }
 */
async function davDiscoverCalendars(baseUrl, user, pass) {
  const diag = [];
  const found = [];
  const seen = {};
  const pushCal = function (name, url) {
    if (!url || seen[url]) return;
    seen[url] = true;
    found.push({ name: name || decodeURIComponent(String(url).split('/').filter(Boolean).pop() || url), path: url, url: url });
  };

  const listAt = async function (url, depth) {
    const body = '<?xml version="1.0" encoding="utf-8"?>' +
      '<D:propfind xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">' +
      '<D:prop><D:resourcetype/><D:displayname/><D:current-user-principal/><C:calendar-home-set/></D:prop></D:propfind>';
    const r = await caldavRequest(url, 'PROPFIND', body, user, pass, { Depth: depth || '1' });
    return r;
  };

  // ① 标准流程
  try {
    const r0 = await listAt(baseUrl, '0');
    diag.push({ url: baseUrl, status: r0.status, note: 'root Depth:0' });
    if (r0.status === 207 || r0.status === 200) {
      const items = parseCalDavProps(r0.body);
      const principal = items.find(x => x.principal);
      const home = items.find(x => x.homeSet);
      const selfCal = items.find(x => x.isCalendar);
      if (selfCal) pushCal(selfCal.name, absUrl(baseUrl, selfCal.href));
      let homeUrl = home ? absUrl(baseUrl, home.homeSet) : '';
      if (!homeUrl && principal) {
        // 用 principal 再找 calendar-home-set
        const rp = await listAt(absUrl(baseUrl, principal.principal), '0');
        diag.push({ url: absUrl(baseUrl, principal.principal), status: rp.status, note: 'principal Depth:0' });
        if (rp.status === 207 || rp.status === 200) {
          const pi = parseCalDavProps(rp.body);
          const ph = pi.find(x => x.homeSet);
          if (ph) homeUrl = absUrl(baseUrl, ph.homeSet);
        }
      }
      if (homeUrl) {
        const rh = await listAt(homeUrl, '1');
        diag.push({ url: homeUrl, status: rh.status, note: 'home-set Depth:1' });
        if (rh.status === 207 || rh.status === 200) {
          parseCalDavProps(rh.body).forEach(x => { if (x.isCalendar) pushCal(x.name, absUrl(homeUrl, x.href)); });
        }
      }
    }
  } catch (e) {
    diag.push({ url: baseUrl, status: 0, note: 'standard flow error: ' + e.message });
  }

  // ② 候选路径兜底
  if (!found.length) {
    let origin = '', pathname = '/';
    try {
      const u = new URL(baseUrl);
      origin = u.origin;
      pathname = u.pathname.endsWith('/') ? u.pathname : u.pathname + '/';
    } catch (e) {}
    const segs = pathname.split('/').filter(Boolean);
    const userSeg = user ? '/' + encodeURIComponent(user) : '';
    const cands = [origin + '/calendars/' + userSeg + '/', origin + '/dav/calendars/' + userSeg + '/',
                   origin + '/calendars/', origin + '/dav/calendars/', origin + '/dav/', origin + '/caldav/'];
    if (segs.length) cands.push(origin + '/' + segs[0] + '/');
    for (const c of cands) {
      if (c === baseUrl) continue;
      const r = await listAt(c, '1');
      diag.push({ url: c, status: r.status, note: 'candidate' });
      if (r.status === 207 || r.status === 200) {
        const items = parseCalDavProps(r.body);
        items.filter(x => x.isCalendar).forEach(x => pushCal(x.name, absUrl(c, x.href)));
        // 若返回的是 collection，逐个验证
        const collections = items.filter(x => x.isCollection && !x.isCalendar);
        for (const col of collections.slice(0, 12)) {
          const cu = absUrl(c, col.href);
          const rc = await listAt(cu, '0');
          const ci = parseCalDavProps(rc.body);
          ci.filter(x => x.isCalendar).forEach(x => pushCal(x.name, absUrl(cu, x.href)));
        }
      }
    }
  }

  return { calendars: found, diag: diag };
}


function parseCalDavMultistatus(xml) {
  const out = [];
  const blocks = String(xml || '').match(/<([A-Za-z0-9]+:)?response[\s\S]*?<\/\1?response>/g) || [];
  blocks.forEach(b => {
    const hrefM = /<([A-Za-z0-9]+:)?href[^>]*>([\s\S]*?)<\/\1?href>/i.exec(b);
    if (!hrefM) return;
    const href = decodeXml(stripCdata(hrefM[2]).trim());
    const isCalendar = /<([A-Za-z0-9]+:)?calendar\s*\/>/i.test(b);
    const nameM = /<([A-Za-z0-9]+:)?displayname[^>]*>([\s\S]*?)<\/\1?displayname>/i.exec(b);
    const name = nameM ? decodeXml(stripCdata(nameM[2]).trim()) : '';
    out.push({ href: href, name: name, isCalendar: isCalendar });
  });
  return out;
}

/** 从 207 响应里抽出所有 calendar-data，拼成 ICS 文本 */
function extractCalendarData(xml) {
  const re = /<([A-Za-z0-9]+:)?calendar-data[^>]*>([\s\S]*?)<\/\1?calendar-data>/gi;
  const parts = [];
  let m;
  while ((m = re.exec(String(xml || ''))) !== null) {
    let t = decodeXml(stripCdata(m[2]).trim());
    if (t.indexOf('BEGIN:VCALENDAR') >= 0) parts.push(t);
  }
  return parts.join('\n');
}

async function handleCalDav(req, res) {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', async () => {
    let p = {};
    try { p = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (e) {}
    const action = p.action || 'discover';
    const url = String(p.url || '').trim();
    if (!url) return jsonOut(res, 400, { error: 'missing_url', message: '缺少 CalDAV 服务器地址' });

    if (action === 'discover') {
      const r = await caldavRequest(url, 'PROPFIND',
        '<?xml version="1.0" encoding="utf-8"?><D:propfind xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">' +
        '<D:prop><D:resourcetype/><D:displayname/></D:prop></D:propfind>', p.user, p.pass, { Depth: '0' });
      if (r.status === 401 || r.status === 403) {
        return jsonOut(res, 401, { error: 'auth', message: '认证失败：用户名或应用专用密码不正确' });
      }
      if (!r.status) return jsonOut(res, 502, { error: r.error || 'network', message: r.message || '连接失败' });
      const out = await davDiscoverCalendars(url, p.user, p.pass);
      return jsonOut(res, 200, { calendars: out.calendars, diag: out.diag });
    }

    if (action === 'fetch') {
      const calPath = String(p.calendarPath || url);
      let target;
      try { target = /^https?:\/\//i.test(calPath) ? calPath : new URL(calPath, url).toString(); }
      catch (e) { return jsonOut(res, 400, { error: 'bad_path', message: '日历路径不正确' }); }
      const body = '<?xml version="1.0" encoding="utf-8"?>' +
        '<C:calendar-query xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">' +
        '<D:prop><D:getetag/><C:calendar-data/></D:prop>' +
        '<C:filter><C:comp-filter name="VCALENDAR"><C:comp-filter name="VEVENT"/></C:comp-filter></C:filter>' +
        '</C:calendar-query>';
      const r = await caldavRequest(target, 'REPORT', body, p.user, p.pass, { Depth: '1' });
      if (r.status === 401 || r.status === 403) {
        return jsonOut(res, 401, { error: 'auth', message: '认证失败：用户名或应用专用密码不正确' });
      }
      if (!r.status) return jsonOut(res, 502, { error: r.error || 'network', message: r.message || '连接失败' });
      if (r.status !== 207 && r.status !== 200) {
        return jsonOut(res, 502, { error: 'upstream', message: '服务器返回 ' + r.status });
      }
      const ics = extractCalendarData(r.body);
      return jsonOut(res, 200, { ics: ics });
    }

    return jsonOut(res, 400, { error: 'bad_action', message: '未知操作' });
  });
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/api/ics-fetch') {
    const url = u.searchParams.get('url') || '';
    if (!url) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'missing_url', message: '缺少订阅链接' }));
    }
    return fetchICal(url, res, 5);
  }
  if (u.pathname === '/api/caldav') {
    return handleCalDav(req, res);
  }
  if (u.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, env: ENV, cloud: CLOUD_HOST, port: PORT, time: new Date().toISOString() }));
  }
  if (u.pathname === '/api' || u.pathname.indexOf('/api/') === 0) {
    return proxy(req, res, u.pathname, u.search ? u.search.slice(1) : '');
  }
  serveStatic(req, res, u.pathname);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('团队日历服务已启动，监听 0.0.0.0:' + PORT);
  const os = require('os');
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach(name => {
    (nets[name] || []).forEach(a => {
      if (a.family === 'IPv4' && !a.internal) console.log('  局域网地址: http://' + a.address + ':' + PORT + '/');
    });
  });
});
