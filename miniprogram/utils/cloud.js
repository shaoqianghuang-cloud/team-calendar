/* 云端数据访问封装 —— CloudBase PG 模式（HTTP API + JWT + RLS）
 * 接口核实（docs.cloudbase.net，2026-12-15）：
 *   REST: https://{env}.api.tcloudbasegateway.com/v1/rdb/rest/{table}
 *   登录: POST /auth/v1/signin  {username,password} -> {access_token,refresh_token,sub,expires_in}
 *   刷新: POST /auth/v1/token   {grant_type:'refresh_token',refresh_token,client_id}
 *   鉴权: Authorization: Bearer <token>；写操作 Prefer: return=representation
 * 双端身份统一：小程序与网页端使用同一个 CloudBase 账号（用户名/密码），sub 天然一致。
 */
const app = getApp();
const C = require('./contract.js');

const TOKEN_KEY = 'cal_token';
const REFRESH_KEY = 'cal_refresh';
const SUB_KEY = 'cal_sub';
const EXPIRES_KEY = 'cal_expires';
const USER_KEY = 'cal_username';

function env() { return app.globalData.env || ''; }
function token() { return wx.getStorageSync(TOKEN_KEY) || ''; }
function sub() { return wx.getStorageSync(SUB_KEY) || ''; }

function base() {
  if (!env()) throw new Error('请先在 miniprogram/app.js 填写 globalData.env（CloudBase 环境 ID）');
  return 'https://' + env() + '.api.tcloudbasegateway.com';
}
function restUrl(table, query) {
  let u = base() + '/v1/rdb/rest/' + table;
  if (query) u += '?' + query;
  return u;
}

/** 统一请求：自动带 JWT，401 时刷新令牌重试一次 */
function request(table, method, data, query) {
  return new Promise((resolve, reject) => {
    const write = ['POST', 'PATCH', 'PUT', 'DELETE'].indexOf(method || 'GET') >= 0;
    const header = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token()
    };
    if (write) header['Prefer'] = 'return=representation';
    wx.request({
      url: restUrl(table, query),
      method: method || 'GET',
      header: header,
      data: data || undefined,
      success(res) {
        if (res.statusCode === 401) {
          refresh().then(() => {
            header.Authorization = 'Bearer ' + token();
            wx.request({
              url: restUrl(table, query), method: method || 'GET', header: header,
              data: data || undefined,
              success(r2) {
                if (r2.statusCode >= 200 && r2.statusCode < 300) resolve(r2.data);
                else reject(new Error('云端请求失败 ' + r2.statusCode + '：' + JSON.stringify(r2.data)));
              },
              fail(e2) { reject(new Error('网络失败：' + e2.errMsg)); }
            });
          }).catch(() => reject(new Error('登录已过期，请重新登录')));
          return;
        }
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data);
        else reject(new Error('云端请求失败 ' + res.statusCode + '：' + JSON.stringify(res.data)));
      },
      fail(err) { reject(new Error('网络失败：' + err.errMsg)); }
    });
  });
}

/** 刷新 access_token */
function refresh() {
  return new Promise((resolve, reject) => {
    const rt = wx.getStorageSync(REFRESH_KEY);
    if (!rt) return reject(new Error('没有刷新令牌'));
    wx.request({
      url: base() + '/auth/v1/token',
      method: 'POST',
      header: { 'Content-Type': 'application/json' },
      data: { grant_type: 'refresh_token', refresh_token: rt, client_id: env() },
      success(res) {
        if (res.statusCode !== 200) return reject(new Error('刷新失败 ' + res.statusCode));
        const d = res.data;
        wx.setStorageSync(TOKEN_KEY, d.access_token);
        wx.setStorageSync(REFRESH_KEY, d.refresh_token || rt);
        wx.setStorageSync(EXPIRES_KEY, Date.now() + (d.expires_in || 7200) * 1000);
        if (d.sub) wx.setStorageSync('cal_openid', d.sub); // 兼容旧字段
        resolve(d);
      },
      fail(e) { reject(new Error('网络失败：' + e.errMsg)); }
    });
  });
}

/** 账号密码登录（与网页端同一账号） */
function login(username, password) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: base() + '/auth/v1/signin',
      method: 'POST',
      header: { 'Content-Type': 'application/json' },
      data: { username: username, password: password },
      success(res) {
        if (res.statusCode !== 200) {
          return reject(new Error('登录失败：' + (JSON.stringify(res.data) || res.statusCode) + '（请确认用户名密码正确）'));
        }
        const d = res.data;
        wx.setStorageSync(TOKEN_KEY, d.access_token);
        wx.setStorageSync(REFRESH_KEY, d.refresh_token);
        wx.setStorageSync(SUB_KEY, d.sub);
        wx.setStorageSync('cal_openid', d.sub); // 兼容旧字段
        wx.setStorageSync(USER_KEY, username);
        wx.setStorageSync(EXPIRES_KEY, Date.now() + (d.expires_in || 7200) * 1000);
        app.globalData.openid = d.sub;
        resolve(d);
      },
      fail(e) { reject(new Error('网络失败：' + e.errMsg)); }
    });
  });
}

/** 恢复会话：本地有 token 即可，过期由 request 自动刷新 */
function restore() {
  const t = token(), s = sub();
  if (!t || !s) return false;
  app.globalData.openid = s;
  return true;
}

function logout() {
  [TOKEN_KEY, REFRESH_KEY, SUB_KEY, USER_KEY, EXPIRES_KEY, 'cal_openid'].forEach(k => {
    try { wx.removeStorageSync(k); } catch (e) {}
  });
  app.globalData.openid = '';
}

function listPeople() { return request('profiles', 'GET', null, 'select=id,name,dept,color'); }
function listEvents() { return request('events', 'GET', null, 'select=*&order=start_at.asc'); }
function listShares() { return request('shares', 'GET', null, 'select=*'); }
function saveEvent(ev) {
  const clean = Object.assign({}, ev); delete clean._isNew;
  return ev._isNew ? request('events', 'POST', clean) : request('events?id=eq.' + ev.id, 'PATCH', clean);
}
function deleteEvent(id) { return request('events?id=eq.' + id, 'DELETE'); }
function addShare(ownerId, viewerId) { return request('shares', 'POST', { owner_id: ownerId, viewer_id: viewerId }); }
function removeShare(id) { return request('shares?id=eq.' + id, 'DELETE'); }

module.exports = {
  login, restore, logout, token, sub,
  listPeople, listEvents, listShares, saveEvent, deleteEvent, addShare, removeShare
};
