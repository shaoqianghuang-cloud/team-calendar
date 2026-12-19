// 由 apply-cloud-config.js 自动生成
App({
  globalData: { env: 'team-calendar-d3g9v44pne9dddae4', openid: '', userInfo: null },
  onLaunch() {
    if (!wx.cloud) { console.error('请使用 2.2.3 或以上的基础库以使用云能力'); return; }
    wx.cloud.init({ env: this.globalData.env, traceUser: true });
  }
});
