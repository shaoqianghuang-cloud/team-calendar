/* ============================================================
 * 数据层：对上层 UI 暴露统一接口，底层在 demo / cloud 间切换
 *  - demo：localStorage + 种子数据（开箱体验）
 *  - cloud：CloudBase PostgreSQL（PostgREST + JWT + RLS）
 * ============================================================ */
(function (global) {
  'use strict';
  const C = global.Contract;
  const CFG = global.APP_CONFIG;
  const TE = function (k, p) { return global.I18N ? global.I18N.t(k, p) : k; };

  let mode = CFG.MODE;
  let cloudApp = null;
  let currentUser = null; // {id,name,dept,token,loginName}
  /** 管理员（登录名 huangshaoqiang）在云端 profiles 的 id */
  const ADMIN_ID = '2133819677384994817';
  const ADMIN_LOGIN = 'huangshaoqiang';
  function isAdmin() {
    if (!currentUser) return false;
    if (mode === 'demo') return currentUser.id === 'u_me';
    return currentUser.id === ADMIN_ID || currentUser.loginName === ADMIN_LOGIN;
  }

  /* ---------------- 种子数据（演示模式） ---------------- */
  function seedData() {
    const today = C.dateKey();
    const d = n => C.addDays(today, n);
    const people = [
      { id: 'u_me', name: '我（黄绍强）', dept: '人事行政', color: '#2563eb' },
      { id: 'u_zhang', name: '张伟', dept: '业务部', color: '#0f9b8e' },
      { id: 'u_li', name: '李娜', dept: '财务部', color: '#8b5cf6' },
      { id: 'u_wang', name: '王强', dept: '生产部', color: '#f59e0b' }
    ];
    const mk = (owner, title, day, s, e, status, loc, vis, note) => ({
      id: C.uid('e'), owner_id: owner, title,
      start_at: C.toISO(day, s), end_at: C.toISO(day, e),
      all_day: false, location_text: loc || '', status: status || 'busy',
      visibility: vis || 'shared', note: note || '', version: 1,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString()
    });
    const events = [
      mk('u_me', '部门周会', d(0), 9 * 60, 10 * 60, 'busy', '301会议室', 'shared'),
      mk('u_me', '客户电话', d(0), 14 * 60, 15 * 60, 'busy', '', 'private'),
      mk('u_me', '外出·供应商拜访', d(1), 10 * 60, 12 * 60, 'out', '苏州供应商工厂', 'shared', '洽谈Q4交期'),
      mk('u_zhang', '客户拜访', d(0), 9 * 60, 11 * 60, 'out', '上海客户A公司', 'shared'),
      mk('u_zhang', '部门周会', d(0), 9 * 60, 10 * 60, 'busy', '301会议室', 'shared'),
      mk('u_zhang', '项目评审', d(0), 15 * 60, 16 * 60 + 30, 'busy', '', 'shared'),
      mk('u_zhang', '出差·广交会', d(2), 8 * 60, 18 * 60, 'trip', '广州琶洲展馆', 'shared', '三天'),
      mk('u_li', '月度结账', d(0), 9 * 60, 12 * 60, 'busy', '', 'shared'),
      mk('u_li', '税务申报', d(1), 13 * 60, 15 * 60, 'busy', '', 'shared'),
      mk('u_li', '居家办公', d(3), 9 * 60, 18 * 60, 'wfh', '在家办公', 'shared'),
      mk('u_wang', '生产线巡检', d(0), 10 * 60, 11 * 60 + 30, 'out', '二车间', 'shared'),
      mk('u_wang', '请假', d(1), 0, 1440, 'leave', '年假', 'shared', '全天'),
      mk('u_wang', '供应商会议', d(0), 16 * 60, 17 * 60, 'busy', '', 'public')
    ];
    // 共享授权：所有人都把日历共享给我（演示 me 视角能看到大家）
    const shares = people.filter(p => p.id !== 'u_me').map(p => ({
      id: C.uid('s'), owner_id: p.id, viewer_id: 'u_me', created_at: new Date().toISOString()
    }));
    return { people, events, shares };
  }

  function loadDB() {
    let raw = null;
    try { raw = localStorage.getItem(CFG.STORAGE_KEY); } catch (e) {}
    if (raw) { try { return JSON.parse(raw); } catch (e) {} }
    const db = seedData();
    saveDB(db);
    return db;
  }
  function saveDB(db) {
    try { localStorage.setItem(CFG.STORAGE_KEY, JSON.stringify(db)); } catch (e) {}
  }

  /* ---------------- CloudBase PG 模式（纯 HTTP API，不依赖 JS SDK） ----------------
   * 实测核实（docs.cloudbase.net，2026-12-15）：
   *   REST 域名：https://{env}.api.tcloudbasegateway.com/v1/rdb/rest/{table}
   *   Auth 登录：POST https://{env}.api.tcloudbasegateway.com/auth/v1/signin
   *   刷新令牌：POST https://{env}.api.tcloudbasegateway.com/auth/v1/token
   *   鉴权头：Authorization: Bearer <access_token | publishable_key>
   *   写操作返回体：Prefer: return=representation
   * 注意：Publishable Key 只能以 anon 身份访问，业务表需登录用户（authenticated）。
   */
  const TOKEN_KEY = 'team_calendar_cloud_token_v1';

  function apiBase() {
    if (!CFG.CLOUD.env) {
      throw new Error(TE('err.noEnv'));
    }
    // 所有云端请求走本地同源代理（server.js 的 /api），
    // 浏览器看到的是同源请求，无跨域、无需在控制台配安全域名。
    return '/api';
  }

  async function initCloud() {
    if (mode !== 'cloud') return null;
    if (!CFG.CLOUD.publishableKey) {
      throw new Error(TE('err.noPk'));
    }
    // 恢复上次登录会话（含 token 刷新）
    if (!currentUser) {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null'); } catch (e) {}
      if (saved && saved.access_token) {
        currentUser = {
          id: saved.sub, name: saved.name || (saved.sub || '').slice(0, 8), dept: '',
          loginName: saved.loginName || '',
          avatar: saved.avatar || '', phone: saved.phone || '', email: saved.email || '',
          token: saved.access_token, refreshToken: saved.refresh_token,
          expiresAt: saved.expires_at || 0
        };
        // token 快过期（剩不到 5 分钟）就先刷新
        if (saved.refresh_token && saved.expires_at && Date.now() > saved.expires_at - 5 * 60 * 1000) {
          try { await refreshToken(); } catch (e) { signOutLocal(); }
        }
      }
    }
    return true;
  }

  function persistSession() {
    try {
      if (!currentUser) { localStorage.removeItem(TOKEN_KEY); return; }
      localStorage.setItem(TOKEN_KEY, JSON.stringify({
        sub: currentUser.id, name: currentUser.name, loginName: currentUser.loginName || '',
        avatar: currentUser.avatar || '', phone: currentUser.phone || '', email: currentUser.email || '',
        access_token: currentUser.token, refresh_token: currentUser.refreshToken,
        expires_at: currentUser.expiresAt
      }));
    } catch (e) {}
  }

  function signOutLocal() {
    currentUser = null;
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }

  async function refreshToken() {
    if (!currentUser || !currentUser.refreshToken) throw new Error(TE('err.noRefresh'));
    const resp = await fetch(apiBase() + '/auth/v1/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        refresh_token: currentUser.refreshToken,
        client_id: CFG.CLOUD.env
      })
    });
    if (!resp.ok) throw new Error(TE('err.expiredStatus', { n: resp.status }));
    const d = await resp.json();
    currentUser.token = d.access_token;
    currentUser.refreshToken = d.refresh_token || currentUser.refreshToken;
    currentUser.expiresAt = Date.now() + (d.expires_in || 7200) * 1000;
    persistSession();
    return currentUser;
  }

  /** 统一 REST 调用：写操作带 Prefer，读操作按 PostgREST 语法拼接 query */
  async function cloudFetch(table, method, body, query) {
    await initCloud();
    // 实测：业务表 REST 只认登录后的 access_token；Publishable Key 直接当 Bearer 会被 401 拒绝。
    // 所以未登录时明确提示，避免发出注定失败的请求。
    if (!currentUser || !currentUser.token) {
      throw new Error(TE('err.needLogin'));
    }
    const token = currentUser.token;
    const path = table.indexOf('/rpc/') === 0 ? table : '/v1/rdb/rest/' + table;
    const url = apiBase() + path + (query ? '?' + query : '');
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token
    };
    if (method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE') {
      headers['Prefer'] = 'return=representation';
    }
    const resp = await fetch(url, {
      method: method || 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    if (resp.status === 401 && currentUser && currentUser.refreshToken) {
      // token 过期自动刷新后重试一次
      try { await refreshToken(); return await cloudFetch(table, method, body, query); }
      catch (e) { signOutLocal(); throw new Error(TE('err.expired')); }
    }
    if (!resp.ok) throw new Error(TE('err.cloudFail', { n: resp.status, msg: await resp.text() }));
    if (resp.status === 204) return null;
    const text = await resp.text();
    return text ? JSON.parse(text) : null;
  }

  /* ============================================================
   * 统一对外接口
   * ============================================================ */

  /** 初始化：demo 读取本地；cloud 恢复会话 */
  async function init() {
    if (mode === 'demo') {
      const db = loadDB();
      let sid = null;
      try { sid = localStorage.getItem(CFG.SESSION_KEY); } catch (e) {}
      currentUser = db.people.find(p => p.id === sid) || null;
      return { mode, people: db.people };
    }
    await initCloud();
    return { mode, people: [] };
  }

  function getMode() { return mode; }
  function getCurrentUser() { return currentUser; }
  function signOut() { signOutLocal(); }

  /** 演示模式切换身份 */
  function demoSwitchUser(userId) {
    const db = loadDB();
    const p = db.people.find(x => x.id === userId);
    if (!p) throw new Error(TE('err.noPerson'));
    currentUser = p;
    try { localStorage.setItem(CFG.SESSION_KEY, userId); } catch (e) {}
    return p;
  }

  /** 归一化用户名：iOS 中文键盘/智能标点会把半角连字符 - 自动换成各种长横杠，
   *  云端正则只认 ASCII 字符，这里统一转回半角。 */
  function normalizeUsername(s) {
    return (s || '').trim()
      .replace(/[\u2010\u2011\u2012\u2013\u2014\u2212\uFF0D\uFE58\uFE63\uFF0F]/g, m => {
        return m === '\uFF0F' ? '/' : '-';
      })
      .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
      .replace(/\u3000/g, ' ');
  }

  /** 云模式登录（用户名/密码，CloudBase auth/v1/signin） */
  async function cloudSignIn(username, password) {
    if (!CFG.CLOUD.env) throw new Error(TE('err.noEnv'));
    username = normalizeUsername(username);
    const resp = await fetch(apiBase() + '/auth/v1/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    });
    if (!resp.ok) {
      const t = await resp.text();
      throw new Error(TE('err.loginFail', { msg: (t || resp.status) }));
    }
    const d = await resp.json();
    currentUser = {
      id: d.sub, name: username.split('@')[0], dept: '', loginName: username,
      token: d.access_token, refreshToken: d.refresh_token,
      expiresAt: Date.now() + (d.expires_in || 7200) * 1000
    };
    persistSession();
    // 登录后读取自己的档案：昵称/头像/手机/邮箱以档案值为准（用户设置里可改）
    try {
      const exist = await cloudFetch('profiles?id=eq.' + encodeURIComponent(d.sub), 'GET', null, 'select=id,name,avatar,phone,email');
      if (exist && exist.length) {
        const p = exist[0];
        if (p.name) currentUser.name = p.name;
        currentUser.avatar = p.avatar || '';
        currentUser.phone = p.phone || '';
        currentUser.email = p.email || '';
        persistSession();
      } else {
        // 没有档案则尝试自动补建（依赖 p_insert 策略；失败不阻断登录）
        try {
          await cloudFetch('profiles', 'POST', { id: d.sub, name: currentUser.name, dept: '', color: '#64748b' });
        } catch (e2) {}
      }
    } catch (e) { /* 档案读取失败不阻断登录，按控制台预置档案工作 */ }
    return currentUser;
  }

  /** 云模式自助注册：CloudBase 不支持纯用户名密码注册，改用邮箱验证码
   *  正确流程（官方文档核对 2026-12-17）：
   *   step1 POST /auth/v1/verification {email,target} → verification_id
   *   step2 POST /auth/v1/verification/verify {verification_id,verification_code} → verification_token
   *   step3 POST /auth/v1/signup {email,verification_token,username,password} → token */
  let pendingVerificationId = null;

  async function cloudSendCode(email) {
    if (!CFG.CLOUD.env) throw new Error(TE('err.noEnv'));
    const resp = await fetch(apiBase() + '/auth/v1/verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, target: 'ANY' })
    });
    const text = await resp.text();
    if (!resp.ok) {
      let msg = text;
      try { const d = JSON.parse(text); msg = d.error_description || d.message || d.error || text; } catch (e) {}
      // 把云端提示翻译得更可操作
      if (/provider email not found|LOGIN_TYPE_DISABLED/i.test(msg)) {
        msg = TE('err.noEmailLogin');
      }
      throw new Error(TE('err.codeSendFail', { msg: msg }));
    }
    let d = {};
    try { d = JSON.parse(text); } catch (e) {}
    pendingVerificationId = d.verification_id || null;
    return true;
  }

  async function cloudSignUp(email, code, username, password) {
    if (!CFG.CLOUD.env) throw new Error(TE('err.noEnv'));
    if (!pendingVerificationId) throw new Error(TE('err.needCode'));
    // step2: 用 verification_id + 验证码换取 verification_token
    const vresp = await fetch(apiBase() + '/auth/v1/verification/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verification_id: pendingVerificationId, verification_code: code })
    });
    const vtext = await vresp.text();
    if (!vresp.ok) throw new Error(TE('err.codeWrong', { msg: (vtext || vresp.status) }));
    const vd = JSON.parse(vtext);
    const verificationToken = vd.verification_token || vd.access_token;
    // step3: 注册并自动登录
    const resp = await fetch(apiBase() + '/auth/v1/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, verification_token: verificationToken, username: username, password: password, name: username })
    });
    if (!resp.ok) throw new Error(TE('err.signupFail', { msg: (await resp.text() || resp.status) }));
    const d = await resp.json();
    currentUser = {
      id: d.sub, name: username || email.split('@')[0], dept: '',
      token: d.access_token, refreshToken: d.refresh_token,
      expiresAt: Date.now() + (d.expires_in || 7200) * 1000
    };
    persistSession();
    try {
      await cloudFetch('profiles', 'POST', { id: d.sub, name: currentUser.name, dept: '', color: '#64748b' });
    } catch (e) {}
    return currentUser;
  }

  /** 获取成员列表 */
  async function listPeople() {
    if (mode === 'demo') return loadDB().people;
    try {
      return await cloudFetch('profiles', 'GET', null, 'select=id,name,dept,color,avatar,phone,email');
    } catch (e) {
      // 表结构未升级时逐级降级，保证页面可用
      try { return await cloudFetch('profiles', 'GET', null, 'select=id,name,dept,color,avatar'); }
      catch (e2) { return await cloudFetch('profiles', 'GET', null, 'select=id,name,dept,color'); }
    }
  }

  /** 可通过 PATCH 写入自己档案的字段（列级 GRANT 需覆盖这些列） */
  const PROFILE_PATCH_KEYS = ['name', 'phone', 'email', 'avatar',
    'dav_url', 'dav_user', 'dav_pass', 'dav_calendar', 'dav_label', 'dav_auto', 'dav_last'];

  /** 读取云端保存的 CalDAV 配置（实现多端一致）；表结构未升级时返回 null */
  async function getDavProfile() {
    if (mode !== 'cloud') return null;
    try {
      const rows = await cloudFetch('profiles?id=eq.' + encodeURIComponent(currentUser.id) +
        '&select=dav_url,dav_user,dav_pass,dav_calendar,dav_label,dav_auto,dav_last', 'GET', null);
      if (!rows || !rows.length) return null;
      const r = rows[0];
      if (!r.dav_url) return null;
      return r;
    } catch (e) { return null; }
  }

  /** 用户设置：更新自己的昵称/手机/邮箱/头像 + CalDAV 同步源（RLS 只允许改自己的档案） */
  async function updateMyProfile(fields) {
    if (mode === 'demo') {
      const db = loadDB();
      const p = db.people.find(x => x.id === currentUser.id);
      if (p) {
        if ('name' in fields) p.name = fields.name;
        if ('phone' in fields) p.phone = fields.phone;
        if ('email' in fields) p.email = fields.email;
        if ('avatar' in fields) p.avatar = fields.avatar;
        saveDB(db);
      }
    } else {
      const patch = {};
      PROFILE_PATCH_KEYS.forEach(k => {
        if (k in fields) patch[k] = (typeof fields[k] === 'boolean') ? fields[k] : (fields[k] || '');
      });
      try {
        await cloudFetch('profiles?id=eq.' + encodeURIComponent(currentUser.id), 'PATCH', patch);
      } catch (e) {
        // 表结构未升级（无 phone/email/avatar 列）时降级：只更新昵称
        if ('name' in patch) {
          await cloudFetch('profiles?id=eq.' + encodeURIComponent(currentUser.id), 'PATCH', { name: patch.name });
        } else {
          throw e;
        }
      }
    }
    if ('name' in fields && fields.name) currentUser.name = fields.name;
    if ('avatar' in fields) currentUser.avatar = fields.avatar || '';
    if ('phone' in fields) currentUser.phone = fields.phone || '';
    if ('email' in fields) currentUser.email = fields.email || '';
    persistSession();
    return getCurrentUser();
  }

  /** 获取“我可见”的日程：由 RLS 自动过滤；demo 按 visibility+shares 手动过滤 */
  async function listEvents() {
    if (mode === 'demo') {
      const db = loadDB();
      const me = currentUser ? currentUser.id : null;
      const sharedOwners = db.shares.filter(s => s.viewer_id === me).map(s => s.owner_id);
      return db.events.filter(e => {
        if (!me) return false;
        if (e.owner_id === me) return true;
        if (e.visibility === 'public') return true;
        if (e.visibility === 'shared' && sharedOwners.indexOf(e.owner_id) >= 0) return true;
        return false;
      });
    }
    return await cloudFetch('events', 'GET', null, 'select=*&order=start_at.asc');
  }

  /** 新增/更新日程 */
  async function saveEvent(ev) {
    if (mode === 'demo') {
      const db = loadDB();
      const idx = db.events.findIndex(e => e.id === ev.id);
      const rec = Object.assign({}, ev, {
        updated_at: new Date().toISOString(),
        version: (ev.version || 1) + 1
      });
      if (idx >= 0) db.events[idx] = rec; else db.events.push(rec);
      saveDB(db);
      return rec;
    }
    const method = ev._isNew ? 'POST' : 'PATCH';
    const clean = Object.assign({}, ev); delete clean._isNew;
    if (method === 'PATCH') {
      return await cloudFetch('events?id=eq.' + ev.id, 'PATCH', clean);
    }
    return await cloudFetch('events', 'POST', clean);
  }

  async function deleteEvent(id) {
    if (mode === 'demo') {
      const db = loadDB();
      db.events = db.events.filter(e => e.id !== id);
      saveDB(db);
      return;
    }
    return await cloudFetch('events?id=eq.' + id, 'DELETE');
  }

  /** 批量导入同步日程（手机日历等外部来源）
   *  约定：source_uid 存在 note 里做去重锚点；导入一律 visibility=private（仅自己可见），
   *  但用户仍可在编辑器里修改可见范围。批量覆盖已存在的同来源日程，避免重复同步产生副本。
   *  @param items [{id,title,start_at,end_at,all_day,location_text,status,visibility,note,...}]
   */
  async function importEvents(items) {
    if (mode === 'demo') {
      const db = loadDB();
      const byId = {};
      db.events.forEach(function (e) { byId[e.id] = e; });
      let added = 0, updated = 0;
      items.forEach(function (ev) {
        const exist = byId[ev.id];
        const rec = Object.assign({}, exist || {}, ev, {
          id: ev.id, owner_id: currentUser ? currentUser.id : ev.owner_id,
          visibility: ev.visibility || 'private',
          updated_at: new Date().toISOString()
        });
        if (exist) {
          const i = db.events.findIndex(function (e) { return e.id === ev.id; });
          db.events[i] = rec; updated++;
        } else { db.events.push(rec); byId[ev.id] = rec; added++; }
      });
      saveDB(db);
      return { added: added, updated: updated };
    }

    // cloud：逐条 upsert（按主键 id 冲突时 PATCH），保证重复同步不产生副本
    let added = 0, updated = 0;
    const existing = await cloudFetch('events', 'GET', null, 'select=id');
    const ids = {};
    (existing || []).forEach(function (e) { ids[e.id] = true; });
    for (let i = 0; i < items.length; i++) {
      // 注意：不能在这里引用 ev 自身（const 初始化中的暂时性死区会抛错）
      const src = items[i];
      const ev = Object.assign({}, src, {
        owner_id: currentUser.id,
        visibility: src.visibility || 'private'
      });
      delete ev._isNew;
      if (ids[ev.id]) {
        await cloudFetch('events?id=eq.' + ev.id, 'PATCH', ev);
        updated++;
      } else {
        await cloudFetch('events', 'POST', ev);
        ids[ev.id] = true; added++;
      }
    }
    return { added: added, updated: updated };
  }

  /** 共享授权列表 */
  async function listShares() {
    if (mode === 'demo') return loadDB().shares;
    return await cloudFetch('shares', 'GET', null, 'select=*');
  }

  async function addShare(ownerId, viewerId) {
    if (mode === 'demo') {
      const db = loadDB();
      if (!db.shares.some(s => s.owner_id === ownerId && s.viewer_id === viewerId)) {
        db.shares.push({ id: C.uid('s'), owner_id: ownerId, viewer_id: viewerId, created_at: new Date().toISOString() });
        saveDB(db);
      }
      return;
    }
    return await cloudFetch('shares', 'POST', { id: C.uid('s'), owner_id: ownerId, viewer_id: viewerId });
  }

  /** 一键共享给所有同事：以数据库回读结果为准，幂等（网关重放/重复点击都安全） */
  async function shareToAll(ownerId) {
    const people = await listPeople();
    const targets = people.filter(p => p.id !== ownerId);
    const readMine = async () => {
      const rows = await cloudFetch('shares?owner_id=eq.' + encodeURIComponent(ownerId), 'GET', null, 'select=viewer_id');
      return rows || [];
    };
    if (mode === 'demo') {
      const db = loadDB();
      let added = 0;
      targets.forEach(p => {
        if (!db.shares.some(s => s.owner_id === ownerId && s.viewer_id === p.id)) {
          db.shares.push({ id: C.uid('s'), owner_id: ownerId, viewer_id: p.id, created_at: new Date().toISOString() });
          added++;
        }
      });
      saveDB(db);
      return { added: added, total: targets.length };
    }
    const before = await readMine();
    const have = {};
    before.forEach(s => { have[s.viewer_id] = true; });
    for (const p of targets) {
      if (have[p.id]) continue;
      try {
        await cloudFetch('shares', 'POST', { id: C.uid('s'), owner_id: ownerId, viewer_id: p.id });
      } catch (e) {
        // 唯一键冲突 = 已经授权过（可能是网关重放），忽略即可
        if (!/23505|duplicate key/i.test(e.message || '')) throw e;
      }
    }
    const after = await readMine();
    return { added: Math.max(0, after.length - before.length), total: targets.length };
  }

  async function removeShare(id) {
    if (mode === 'demo') {
      const db = loadDB();
      db.shares = db.shares.filter(s => s.id !== id);
      saveDB(db);
      return;
    }
    return await cloudFetch('shares?id=eq.' + id, 'DELETE');
  }

  /** 成员档案写入（演示模式新增成员） */
  async function addPerson(name, dept) {
    if (mode === 'demo') {
      const db = loadDB();
      const p = { id: C.uid('u'), name, dept: dept || '', color: '#64748b' };
      db.people.push(p);
      saveDB(db);
      return p;
    }
    return await cloudFetch('profiles', 'POST', { name, dept: dept || '' });
  }

  /** 管理员：新增成员档案（id 可填已有云端账号 sub，留空则自动生成） */
  async function adminCreatePerson(fields) {
    const row = {
      id: (fields.id || '').trim() || C.uid('m'),
      name: fields.name,
      dept: fields.dept || '',
      color: fields.color || '#64748b',
      phone: fields.phone || '',
      email: fields.email || '',
      avatar: fields.avatar || ''
    };
    if (mode === 'demo') {
      const db = loadDB();
      if (db.people.some(p => p.id === row.id)) throw new Error(TE('members.idExists'));
      db.people.push(row);
      saveDB(db);
      return row;
    }
    return await cloudFetch('profiles', 'POST', row);
  }

  /** 管理员：编辑任意成员档案 */
  async function adminUpdatePerson(id, fields) {
    const patch = {};
    ['name', 'dept', 'color', 'phone', 'email', 'avatar'].forEach(k => {
      if (k in fields) patch[k] = fields[k] || '';
    });
    if (mode === 'demo') {
      const db = loadDB();
      const p = db.people.find(x => x.id === id);
      if (!p) throw new Error(TE('members.notFound'));
      Object.assign(p, patch);
      saveDB(db);
    } else {
      await cloudFetch('profiles?id=eq.' + encodeURIComponent(id), 'PATCH', patch);
    }
    if (currentUser && currentUser.id === id) {
      Object.assign(currentUser, patch);
      persistSession();
    }
    return patch;
  }

  /** 管理员：删除成员档案（保留其日程，避免误删历史数据） */
  async function adminDeletePerson(id) {
    if (mode === 'demo') {
      const db = loadDB();
      db.people = db.people.filter(p => p.id !== id);
      saveDB(db);
      return;
    }
    return await cloudFetch('profiles?id=eq.' + encodeURIComponent(id), 'DELETE');
  }

  global.Store = {
    init, getMode, getCurrentUser, isAdmin, demoSwitchUser, cloudSignIn, cloudSendCode, cloudSignUp, signOut,
    listPeople, listEvents, saveEvent, deleteEvent, importEvents,
    listShares, addShare, removeShare, addPerson, shareToAll,
    updateMyProfile, getDavProfile,
    adminCreatePerson, adminUpdatePerson, adminDeletePerson,
    resetDemo: function () { localStorage.removeItem(CFG.STORAGE_KEY); localStorage.removeItem(CFG.SESSION_KEY); }
  };
})(window);
