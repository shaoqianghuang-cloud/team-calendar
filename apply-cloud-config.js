/* ============================================================
 * 团队日历 · 一键写入云配置
 * 用法（在本目录打开命令行）：
 *   node apply-cloud-config.js "环境ID" "PublishableKey" "小程序AppID(可留空)"
 * 例：
 *   node apply-cloud-config.js "team-calendar-1gx1234567" "eyJhbGci..." "wx1234567890abcdef"
 *
 * 作用：自动改写 web/js/config.js、miniprogram/app.js、miniprogram/project.config.json
 * 安全：只写 Publishable Key（anon）；绝不接收/保存 service_role 或 API Key。
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const env = args[0], pkey = args[1], appid = args[2] || '';
if (!env || !pkey) {
  console.error('缺少参数。用法：node apply-cloud-config.js "环境ID" "PublishableKey" "小程序AppID(可留空)"');
  process.exit(1);
}
if (!/^[a-zA-Z0-9-]+$/.test(env)) {
  console.error('环境 ID 格式不对（只允许字母数字和连字符）：' + env);
  process.exit(1);
}
if (/service_role|secret/i.test(pkey)) {
  console.error('检测到疑似管理员密钥！本工具只接受 Publishable Key（anon 权限），已拒绝写入。');
  process.exit(1);
}

const root = __dirname;
const configAbs = path.join(root, 'web', 'js', 'config.js');
const appAbs = path.join(root, 'miniprogram', 'app.js');
const projAbs = path.join(root, 'miniprogram', 'project.config.json');

function backup(p) { if (fs.existsSync(p)) fs.copyFileSync(p, p + '.bak'); }
[configAbs, appAbs, projAbs].forEach(backup);

const configContent = `/* ============================================================
 * 团队日历协作工具 —— 全局配置（由 apply-cloud-config.js 生成）
 * MODE: cloud = 真实多人协作；demo = 本机演示
 * ============================================================ */
window.APP_CONFIG = {
  MODE: 'cloud',
  CLOUD: { env: '${env}', publishableKey: '${pkey}', region: 'shanghai' },
  WORK: { startMin: 540, endMin: 1080, lunchStart: 720, lunchEnd: 780,
          fullDayBusyStatuses: ['out','trip','leave'] },
  MEETING_DURATIONS: [30, 60], DEFAULT_DURATION: 60,
  STORAGE_KEY: 'team_calendar_demo_v1', SESSION_KEY: 'team_calendar_session_v1'
};
`;

const appContent = `// 由 apply-cloud-config.js 自动生成
App({
  globalData: { env: '${env}', openid: '', userInfo: null },
  onLaunch() {
    if (!wx.cloud) { console.error('请使用 2.2.3 或以上的基础库以使用云能力'); return; }
    wx.cloud.init({ env: this.globalData.env, traceUser: true });
  }
});
`;

let proj = {};
try { proj = JSON.parse(fs.readFileSync(projAbs, 'utf8')); } catch (e) { proj = {}; }
proj.appid = appid || 'touristappid';
proj.projectname = proj.projectname || 'team-calendar';
proj.compileType = 'miniprogram';
proj.miniprogramRoot = './';
if (!proj.setting) proj.setting = {};
proj.setting.urlCheck = false;

fs.writeFileSync(configAbs, configContent, 'utf8');
fs.writeFileSync(appAbs, appContent, 'utf8');
fs.writeFileSync(projAbs, JSON.stringify(proj, null, 2) + '\n', 'utf8');

console.log('已写入云配置：');
console.log('  - web/js/config.js  (MODE=cloud, env=' + env + ')');
console.log('  - miniprogram/app.js  (env=' + env + ')');
console.log('  - miniprogram/project.config.json  (appid=' + (appid || 'touristappid') + ')');
console.log('原文件已备份为 *.bak。下一步：在控制台执行 database/schema.sql，然后建团队账号。');
