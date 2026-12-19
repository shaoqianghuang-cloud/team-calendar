const C = require('../../utils/contract.js');
const api = require('../../utils/cloud.js');

const WORK = { startMin: 540, endMin: 1080, lunchStart: 720, lunchEnd: 780, fullDayBusyStatuses: ['out','trip','leave'] };

Page({
  data: {
    anchor: '', mode: 'day', label: '', today: '', duration: 60,
    modes: [{key:'day',label:'日'},{key:'week',label:'周'},{key:'month',label:'月'}],
    people: [], selected: [], allEvents: [], meId: '',
    slots: [], personCount: 1, weekLabels: ['日','一','二','三','四','五','六'],
    dayRows: [], weekHeads: [], weekRows: [], monthCells: [], legend: []
  },
  onShow() {
    if (!api.token()) return wx.showToast({ title: '请先在"我的"页登录', icon: 'none' });
    if (!this.data.anchor) this.setData({ anchor: C.dateKey(), today: C.dateKey() });
    this.loadBase();
  },
  async loadBase() {
    try {
      const [people, events] = await Promise.all([api.listPeople(), api.listEvents()]);
      const meId = wx.getStorageSync('cal_openid') || '';
      const selected = this.data.selected.length ? this.data.selected : [meId];
      this.setData({
        meId, allEvents: events, selected,
        people: people.map(p => ({ id:p.id, name:p.name, color:p.color, on: selected.indexOf(p.id)>=0 }))
      }, () => this.renderView());
    } catch (e) { wx.showToast({ title: e.message, icon: 'none' }); }
  },
  togglePerson(e) {
    const id = e.currentTarget.dataset.id;
    let sel = this.data.selected.slice();
    if (!sel.length) sel = [this.data.meId];
    const i = sel.indexOf(id);
    if (i >= 0) sel.splice(i, 1); else sel.push(id);
    if (!sel.length) sel = [this.data.meId];
    this.setData({ selected: sel, people: this.data.people.map(p => Object.assign({}, p, {on: sel.indexOf(p.id)>=0})) }, () => this.renderView());
  },
  selectedPeople() {
    const sel = this.data.selected.length ? this.data.selected : [this.data.meId];
    return sel.map(id => this.data.people.find(p => p.id === id) || {id:id, name:id, color:'#94a3b8'});
  },
  renderView() {
    const { mode, anchor, allEvents, duration, meId } = this.data;
    const people = this.selectedPeople();
    const ids = people.map(p => p.id);
    // 与网页端同一套网格：同一时间格 / 日期格里放多人的日程
    const items = C.toGridItems(allEvents.filter(e => ids.indexOf(e.owner_id) >= 0), people, meId, true);
    const r = C.computeFreeSlots(allEvents, people, anchor, WORK, duration);
    const slots = r.slots.slice(0,8).map(s => ({startMin:s.startMin, label:C.minToHHMM(s.startMin)+' – '+C.minToHHMM(s.endMin)}));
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
    this.setData({ label, slots, personCount: people.length, dayRows, weekHeads, weekRows, monthCells, legend: people });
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
