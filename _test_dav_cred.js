/* 用云端保存的真实 CalDAV 凭据测试同步（不打印密码） */
const https = require('https');
const H = 'team-calendar-368604-7-1561448023.sh.run.tcloudbase.com';

function req(method, path, body, token) {
  return new Promise(res => {
    const d = body ? JSON.stringify(body) : '';
    const headers = { 'Content-Type': 'application/json' };
    if (d) headers['Content-Length'] = Buffer.byteLength(d);
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const r = https.request({ hostname: H, port: 443, path: '/api' + path, method, headers, timeout: 40000 }, u => {
      let t = ''; u.on('data', c => t += c); u.on('end', () => res({ s: u.statusCode, b: t }));
    });
    r.on('error', e => res({ s: 0, b: e.message }));
    r.on('timeout', () => { r.destroy(); res({ s: 0, b: 'timeout' }); });
    if (d) r.write(d); r.end();
  });
}

(async () => {
  const login = await req('POST', '/auth/v1/signin', { username: 'huangshaoqiang', password: 'Tbvn@201' });
  const token = JSON.parse(login.b).access_token;
  const me = JSON.parse((await req('GET', '/v1/rdb/rest/profiles?id=eq.2133819677384994817&select=dav_url,dav_user,dav_pass,dav_calendar', null, token)).b)[0];
  console.log('地址:', me.dav_url, '| 账号:', me.dav_user, '| 密码长度:', (me.dav_pass || '').length);
  console.log('路径:', me.dav_calendar);

  console.log('\n=== A) discover 根路径 ===');
  const a = await req('POST', '/caldav', { action: 'discover', url: me.dav_url, user: me.dav_user, pass: me.dav_pass });
  console.log(a.s, a.b.slice(0, 700));

  console.log('\n=== B) fetch 已保存路径 ===');
  const b = await req('POST', '/caldav', { action: 'fetch', url: me.dav_url, calendarPath: me.dav_calendar, user: me.dav_user, pass: me.dav_pass });
  console.log(b.s, b.b.slice(0, 400));
})().catch(e => console.error('失败:', e.message));
