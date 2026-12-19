const C = require('../../utils/contract.js');
const api = require('../../utils/cloud.js');

Page({
  data: {
    logged: false, action: '', day: '',
    meName: '', meId: '', people: [], peopleNames: [],
    mine: [], toMe: [], targetId: '', targetName: '',
    statusList: ['忙碌','待定','外出','出差','请假','居家办公'],
    statusKeys: ['busy','tentative','out','trip','leave','wfh'],
    statusLabel: '忙碌', statusKey: 'busy',
    visList: ['仅自己','共享给授权同事','全体可见'],
    visKeys: ['private','shared','public'],
    visLabel: '共享给授权同事', visKey: 'shared',
    form: { title: '', day: '', start: '09:00', loc: '' }
  },
  onLoad(q) {
    if (q && q.action === 'addEvent') this.setData({ action: 'addEvent', day: q.day || C.dateKey() });
  },
  onShow() {
    if (api.token()) this.setData({ logged: true }, () => this.load());
  },
  async load() {
    try {
      const [people, shares] = await Promise.all([api.listPeople(), api.listShares()]);
      const meId = wx.getStorageSync('cal_openid') || '';
      const me = people.find(p => p.id === meId);
      const nameOf = id => { const p = people.find(x => x.id === id); return p ? p.name : id; };
      const mine = shares.filter(s => s.owner_id === meId).map(s => Object.assign({}, s, { viewerName: nameOf(s.viewer_id) }));
      const toMe = shares.filter(s => s.viewer_id === meId).map(s => Object.assign({}, s, { ownerName: nameOf(s.owner_id) }));
      const others = people.filter(p => p.id !== meId);
      this.setData({
        meId, meName: me ? me.name : '我', people,
        peopleNames: others.map(p => p.name),
        mine, toMe,
        _others: others
      });
    } catch (e) { wx.showToast({ title: e.message, icon: 'none' }); }
  },
  onLoginUser(e) { this._loginUser = e.detail.value; },
  onLoginPwd(e) { this._loginPwd = e.detail.value; },
  async doLogin() {
    if (!this._loginUser || !this._loginPwd) return wx.showToast({ title: '请输入用户名和密码', icon: 'none' });
    wx.showLoading({ title: '登录中' });
    try {
      await api.login(this._loginUser, this._loginPwd);
      wx.hideLoading();
      this.setData({ logged: true });
      this.load();
    } catch (e) { wx.hideLoading(); wx.showToast({ title: e.message, icon: 'none', duration: 5000 }); }
  },
  logout() { api.logout(); this.setData({ logged: false }); },

  onTitle(e) { this.setData({ 'form.title': e.detail.value }); },
  onDay(e) { this.setData({ 'form.day': e.detail.value }); },
  onStart(e) { this.setData({ 'form.start': e.detail.value }); },
  onLoc(e) { this.setData({ 'form.loc': e.detail.value }); },
  onStatus(e) { const i = Number(e.detail.value); this.setData({ statusKey: this.data.statusKeys[i], statusLabel: this.data.statusList[i] }); },
  onVis(e) { const i = Number(e.detail.value); this.setData({ visKey: this.data.visKeys[i], visLabel: this.data.visList[i] }); },
  onShareTarget(e) { const i = Number(e.detail.value); const p = this.data._others[i]; this.setData({ targetId: p.id, targetName: p.name }); },

  async saveEvent() {
    const f = this.data.form;
    if (!f.title.trim()) return wx.showToast({ title: '请填标题', icon: 'none' });
    const day = f.day || this.data.day;
    const [hh, mm] = f.start.split(':').map(Number);
    const startMin = (isNaN(hh) ? 9 : hh) * 60 + (isNaN(mm) ? 0 : mm);
    const ev = {
      id: C.uid('e'), owner_id: this.data.meId, title: f.title.trim(),
      start_at: C.toISO(day, startMin), end_at: C.toISO(day, startMin + 60),
      all_day: false, location_text: f.loc.trim(), status: this.data.statusKey,
      visibility: this.data.visKey, note: '', version: 1, _isNew: true
    };
    wx.showLoading({ title: '保存中' });
    try {
      await api.saveEvent(ev);
      wx.hideLoading();
      wx.showToast({ title: '已保存' });
      this.setData({ action: '', form: { title: '', day: '', start: '09:00', loc: '' } });
    } catch (e) { wx.hideLoading(); wx.showToast({ title: e.message, icon: 'none', duration: 4000 }); }
  },
  cancelAdd() { this.setData({ action: '' }); },
  async removeShare(e) {
    const id = e.currentTarget.dataset.id;
    if (!await new Promise(r => wx.showModal({ title: '确认撤销该共享？', success: x => r(x.confirm) }))) return;
    try { await api.removeShare(id); wx.showToast({ title: '已撤销' }); this.load(); }
    catch (err) { wx.showToast({ title: err.message, icon: 'none' }); }
  },
  async onAddShare() {
    if (!this.data.targetId) return wx.showToast({ title: '请先选择同事', icon: 'none' });
    try { await api.addShare(this.data.meId, this.data.targetId); wx.showToast({ title: '已授权' }); this.load(); }
    catch (e) { wx.showToast({ title: e.message, icon: 'none' }); }
  }
});
