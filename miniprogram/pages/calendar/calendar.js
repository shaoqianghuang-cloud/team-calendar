const C = require('../../utils/contract.js');
const api = require('../../utils/cloud.js');

Page({
  data: {
    day: '', mode: 'week', anchor: '', label: '',
    modes: [{key:'day',label:'日'},{key:'week',label:'周'},{key:'month',label:'月'}],
    events: [], today: '', loading: true, meId: '',
    weekLabels: ['日','一','二','三','四','五','六'],
    dayRows: [], weekHeads: [], weekRows: [], monthCells: []
  },
  onShow() {
    if (!api.token()) return wx.showToast({ title: '请先在"我的"页登录', icon: 'none' });
    if (!this.data.anchor) this.setData({ anchor: C.dateKey(), day: C.dateKey(), today: C.dateKey() });
    this.load();
  },
  async load() {
    this.setData({ loading: true });
    try {
      const [events, people] = await Promise.all([api.listEvents(), api.listPeople()]);
      const meId = wx.getStorageSync('cal_openid') || '';
      this.setData({ meId, all: events.filter(e => e.owner_id === meId), loading: false }, () => this.renderView());
    } catch (e) { this.setData({ loading: false }); wx.showToast({ title: e.message, icon: 'none' }); }
  },
  renderView() {
    const { mode, anchor, all, meId } = this.data;
    // 与网页端"我的日历"同口径：状态颜色，不显示成员名
    const items = C.toGridItems(all, [], meId, false);
    let label = '', dayRows = [], weekHeads = [], weekRows = [], monthCells = [];
    if (mode === 'day') {
      label = C.fmtDay(anchor) + ' ' + C.weekdayCN(anchor);
      dayRows = C.gridDayRows(items, anchor);
    } else if (mode === 'week') {
      const w = C.gridWeekData(items, anchor);
      label = C.fmtDay(C.weekDays(anchor)[0]) + '–' + C.fmtDay(C.weekDays(anchor)[6]);
      weekHeads = w.heads; weekRows = w.rows;
    } else {
      label = anchor.slice(0,7).replace('-','年') + '月';
      monthCells = C.gridMonthCells(items, anchor, 3);
    }
    this.setData({ label, dayRows, weekHeads, weekRows, monthCells });
  },
  switchMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }, () => this.renderView()); },
  prev() { this.step(-1); },
  next() { this.step(1); },
  step(s) {
    const { mode, anchor } = this.data;
    let a;
    if (mode === 'day') a = C.addDays(anchor, s);
    else if (mode === 'week') a = C.addDays(anchor, s * 7);
    else a = C.addMonths(anchor, s);
    this.setData({ anchor: a }, () => this.renderView());
  },
  today() { this.setData({ anchor: C.dateKey() }, () => this.renderView()); },
  tapDay(e) { this.setData({ mode: 'day', anchor: e.currentTarget.dataset.day }, () => this.renderView()); },
  addEvent() { wx.navigateTo({ url: '/pages/mine/mine?action=addEvent&day=' + (this.data.mode==='day'?this.data.anchor:C.dateKey()) }); }
});
