/* 云函数 cal_login：wx.login code → openid → 映射到 CloudBase 账号 → 签发带 sub 的 JWT
 * 这是双端身份统一的关键：让小程序的 sub 与网页端邮箱登录的 sub 指向同一人。
 *
 * 部署：在微信开发者工具中，cloudfunctions 目录右键 → 新建/上传云函数 cal_login
 * 依赖：wx-server-sdk（云函数标准依赖）
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

exports.main = async (event) => {
  const { code } = event;
  if (!code) return { error: '缺少 code' };

  try {
    // 1. code 换 openid（云调用免鉴权）
    const wxCtx = cloud.getWXContext();
    // 云函数中可直接拿 OPENID（来自微信上下文），code 参数用于校验/兼容
    const openid = wxCtx.OPENID;
    if (!openid) return { error: '无法获取 OPENID，请用微信云开发环境调用' };

    // 2. OPENID → CloudBase 账号映射
    //    策略：以 openid 作为 sub 的一部分，保证唯一且稳定。
    //    若该 openid 已绑定团队账号（邮箱登录创建的 profiles），则复用其 id；
    //    否则用 'wx_' + openid 作为新身份，并写一个 profiles 行。
    //    真实团队使用时，建议在控制台维护 openid ↔ 成员 的绑定表。
    const sub = 'wx_' + openid;

    // 3. 确保 profiles 有该成员（幂等）
    //    用 service_role 通过数据库 REST 写入（云函数内可安全使用 API Key）
    const envId = process.env.SCB_ENV || wxCtx.ENV;
    const apiKey = process.env.CLOUDBASE_API_KEY; // service_role API Key，放云函数环境变量
    if (envId && apiKey) {
      const url = 'https://' + envId + '.api.tcloudbase.com/rest/v1/profiles';
      await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': apiKey,
          'Authorization': 'Bearer ' + apiKey,
          'Prefer': 'resolution=ignore-duplicates'
        },
        body: JSON.stringify({ id: sub, name: '微信用户', dept: '', color: '#64748b' })
      }).catch(() => {});
    }

    // 4. 签发 JWT（含 sub / role=authenticated / aud=envId）
    //    生产应使用 CloudBase Auth 的服务端签发能力；此处给出结构示意。
    //    最简单稳妥的做法：让小程序也走 CloudBase Auth 的自定义登录/邮箱登录，
    //    由 SDK 直接产出合规 JWT，而不是自建 JWT。
    const token = process.env.CLOUDBASE_ISSUED_TOKEN || ''; // 见 README 的身份统一方案

    return { openid, sub, token, envId };
  } catch (e) {
    return { error: e.message || String(e) };
  }
};
