/* 检查云端事件数据（手机同步的读书笔记日程是否已在云端） */
const http = require('http');
const HOST = 'team-calendar-368604-7-1561448023.sh.run.tcloudbase.com';

function req(m, p, b, t) {
  return new Promise(r => {
    const d = b ? JSON.stringify(b) : '';
    const h = { 'Content-Type': 'application/json' };
    if (d) h['Content-Length'] = Buffer.byteLength(d);
    if (t) h['Authorization'] = 'Bearer ' + t;
    const q = http.request({ hostname: HOST, port: 443, path: '/api' + p, method: m, headers: h, timeout: 30000 }, u => {
      let s = ''; u.on('data', c => s += c); u.on('end', () => r({ s: u.statusCode, b: s }));
    });
    q.on('error', e => r({ s: 0, b: e.message }));
    q.on('timeout', () => { q.destroy(); r({ s: 0, b: 'timeout' }); });
    if (d) q.write(d); q.end();
  });
}

(async () => {
  const l = await req('POST', '/auth/v1/signin', { username: 'huangshaoqiang', password: 'Tbvn@201' });
  if (l.s !== 200) { console.log('登录失败:', l.s, l.b.slice(0, 200)); return; }
  const t = JSON.parse(l.b).access_token;
  console.log('云端登录 OK  sub=', JSON.parse(l.b).sub);

  const tot = await req('GET', '/v1/rdb/rest/events?select=id&limit=5000', null, t);
  console.log('事件总数:', JSON.parse(tot.b).length);

  const recent = await req('GET', '/v1/rdb/rest/events?select=id,title,created_at,start_at,note&order=created_at.desc&limit=10', null, t);
  const rows = JSON.parse(recent.b);
  console.log('\n--- 最近创建的 10 条 ---');
  rows.forEach(r => console.log(' ', (r.created_at || '').slice(0, 16), '|', (r.start_at || '').slice(0, 10), '|', (r.title || '').slice(0, 30), '|', (r.note || '').slice(0, 24)));

  // 统计「手机日历同步」来源的事件数
  const sync = await req('GET', '/v1/rdb/rest/events?select=id,title,created_at&note=like.*%E6%89%8B%E6%9C%BA%E6%97%A5%E5%8E%86%E5%90%8C%E6%AD%A5*&order=created_at.desc&limit=500', null, t);
  const srows = JSON.parse(sync.b);
  console.log('\n「手机日历同步」来源事件数:', srows.length);
  srows.slice(0, 8).forEach(r => console.log('  ', (r.created_at || '').slice(0, 16), '|', (r.title || '').slice(0, 30)));
})().catch(e => console.error('失败:', e.message));
