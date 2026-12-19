/* 本地 CalDAV 模拟服务器（仅用于联调测试，勿用于生产）
 * 按 SabreDAV 标准三步流程响应：
 *   PROPFIND /                       Depth:0 → current-user-principal + calendar-home-set
 *   PROPFIND /principals/users/<u>/  Depth:0 → calendar-home-set
 *   PROPFIND /calendars/<u>/         Depth:1 → 日历集合（C:calendar）
 *   REPORT 任意日历路径              → VEVENT
 */
const http = require('http');

const USER = 'tester';

const ICS = [
  'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Test//EN\r\nBEGIN:VEVENT\r\nUID:mock-evt-1@test\r\nDTSTAMP:20261218T000000Z\r\nDTSTART:20261219T020000Z\r\nDTEND:20261219T040000Z\r\nSUMMARY:模拟日程A\r\nLOCATION:测试地点\r\nEND:VEVENT\r\nEND:VCALENDAR',
  'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Test//EN\r\nBEGIN:VEVENT\r\nUID:mock-evt-2@test\r\nDTSTAMP:20261218T000000Z\r\nDTSTART:20261221T010000Z\r\nDTEND:20261223T020000Z\r\nSUMMARY:模拟跨天日程B\r\nEND:VEVENT\r\nEND:VCALENDAR'
].join('\r\n');

const xml = s => '<?xml version="1.0" encoding="utf-8"?>\r\n' +
  '<D:multistatus xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">' + s + '</D:multistatus>';

const resp = (href, inner) => '<D:response><D:href>' + href + '</D:href><D:propstat><D:prop>' + inner +
  '</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';

const PRINCIPAL_BODY = '<D:resourcetype><D:collection/><D:principal/></D:resourcetype>' +
  '<C:calendar-home-set><D:href>/calendars/' + USER + '/</D:href></C:calendar-home-set>';

const ROOT_BODY = xml(
  resp('/', '<D:resourcetype><D:collection/></D:resourcetype>' +
    '<D:current-user-principal><D:href>/principals/users/' + USER + '/</D:href></D:current-user-principal>') +
  resp('/principals/users/' + USER + '/', PRINCIPAL_BODY)
);

const HOME_BODY = xml(
  resp('/calendars/' + USER + '/', '<D:resourcetype><D:collection/></D:resourcetype>') +
  resp('/calendars/' + USER + '/work/', '<D:resourcetype><D:collection/><C:calendar/></D:resourcetype><D:displayname>工作日历</D:displayname>') +
  resp('/calendars/' + USER + '/private/', '<D:resourcetype><D:collection/><C:calendar/></D:resourcetype><D:displayname>私人日历</D:displayname>')
);

const REPORT = xml(
  '<D:response><D:href>/calendars/' + USER + '/work/mock1.ics</D:href><D:propstat><D:prop>' +
  '<C:calendar-data>' + ICS.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</C:calendar-data>' +
  '</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>'
);

http.createServer((req, res) => {
  let body = '';
  req.on('data', c => body += c);
  req.on('end', () => {
    const auth = req.headers['authorization'] || '';
    if (!/^Basic /i.test(auth)) {
      res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="SabreDAV"' });
      return res.end('unauthorized');
    }
    const p = req.url.split('?')[0];
    if (req.method === 'PROPFIND') {
      let out = ROOT_BODY;
      if (p === '/calendars/' + USER + '/') out = HOME_BODY;
      else if (p.indexOf('/principals/') === 0) out = xml(resp(p, PRINCIPAL_BODY));
      res.writeHead(207, { 'Content-Type': 'application/xml; charset=utf-8' });
      return res.end(out);
    }
    if (req.method === 'REPORT') {
      res.writeHead(207, { 'Content-Type': 'application/xml; charset=utf-8' });
      return res.end(REPORT);
    }
    res.writeHead(405);
    res.end('method not allowed');
  });
}).listen(8799, '127.0.0.1', () => console.log('mock caldav (sabre-style) on 8799'));
