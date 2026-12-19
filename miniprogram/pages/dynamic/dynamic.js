const C = require('../../utils/contract.js');
const api = require('../../utils/cloud.js');

Page({
  data: {
    anchor: '', mode: 'day', label: '', today: '',
    modes: [{key:'day',label:'日'},{key:'week',label:'周'},{key:'month',label:'月'}],
    allEvents: [], people: [], loading: true, meId: '',
    weekLabels: ['日','一','二','三','四','五','六'], legend: [],
    dayRows: [], weekHeads: [], weekRows: [], monthCells: []
  },
  onShow() {
    if (!api.token()) return wx.showToast({ title: '请先在"我的"页登录', icon: 'none' });
    if (!this.data.anchor) this.setData({ anchor: C.dateKey(), today: C.dateKey() });
    this.load();
  },
  async load() {
    this.setData({ loading: true });
    try {
      const [events, people] = await Promise.all([api.listEvents(), api.listPeople()]);
      const meId = wx.getStorageSync('cal_openid') || '';
      const outdoor = events.filter(e => C.OUTDOOR_STATUSES.indexOf(e.status) >= 0 && e.visibility !== 'private');
      this.setData({ allEvents: outdoor, people, meId, loading: false }, () => this.renderView());
    } catch (e) { this.setData({ loading: false }); wx.showToast({ title: e.message, icon: 'none' }); }
  },
  renderView() {
    const { mode, anchor, allEvents, people, meId } = this.data;
    const items = C.toGridItems(allEvents, people, meId, true);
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
    // 图例只列当前视图里实际出现的人
    const visibleDays = mode === 'day' ? [anchor]
      : mode === 'week' ? C.weekDays(anchor)
      : C.monthMatrix(anchor).filter(c => c.inMonth).map(c => c.key);
    const ids = items.filter(it => visibleDays.indexOf(it.day) >= 0).map(it => it.owner);
    const legend = people.filter(p => ids.indexOf(p.id) >= 0);
    this.setData({ label, dayRows, weekHeads, weekRows, monthCells, legend });
  },
  switchMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }, () => this.renderView()); },
  prev() { this.step(-1); },
  next() { this.step(1); },
  step(s) {
    const { mode, anchor } = this.data;
    let a = mode==='day' ? C.addDays(anchor,s) : mode==='week' ? C.addDays(anchor,s*7) : C.addMonths(anchor,s);
    this.setData({ anchor: a }, () => this.renderView());
  },
  today() { this.setData({ anchor: C.dateKey() }, () => this.renderView()); },
  tapDay(e) { this.setData({ mode:'day', anchor:e.currentTarget.dataset.day }, () => this.renderView()); }
});
