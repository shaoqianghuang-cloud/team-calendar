/* ============================================================
 * 共用数据契约 + 纯算法（网页与小程序共用同一套口径）
 * 双端同步铁律：字段名、枚举、UTC 时间戳口径一致
 * ============================================================ */
(function (global) {
  'use strict';

  const STATUS = {
    busy: '忙碌',
    tentative: '待定',
    out: '外出',
    trip: '出差',
    leave: '请假',
    wfh: '居家办公'
  };
  const VISIBILITY = { private: '仅自己', shared: '共享给授权同事', public: '全体可见' };

  // 外出类状态（进入外出看板）
  const OUTDOOR_STATUSES = ['out', 'trip', 'wfh', 'leave'];

  // 颜色映射（前端展示用，与状态一一对应）
  const STATUS_COLOR = {
    busy: '#2563eb', tentative: '#8b5cf6', out: '#0ea5e9',
    trip: '#0f9b8e', leave: '#e11d48', wfh: '#f59e0b'
  };

  /** 生成本地 UUID 风格的 id（varchar(64) 兼容） */
  function uid(prefix) {
    return (prefix || 'e') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  /** YYYY-MM-DD（本地时区） */
  function dateKey(d) {
    const dt = d ? new Date(d) : new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  /** 由日期字符串 + 本地“分钟数”生成 UTC ISO 字符串（存储口径） */
  function toISO(dayKey, minutes) {
    const [y, m, d] = dayKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
    dt.setMinutes(minutes);
    return dt.toISOString();
  }

  /** 由 ISO 取本地“当天分钟数” */
  function minutesOfDay(iso) {
    const dt = new Date(iso);
    return dt.getHours() * 60 + dt.getMinutes();
  }

  /** 格式化 HH:mm */
  function fmtTime(iso) {
    const dt = new Date(iso);
    return String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0');
  }

  /** 格式化日期：中文 M月D日 / 越南语 M/D */
  function fmtDay(dayKey) {
    const [y, m, d] = dayKey.split('-').map(Number);
    return global.I18N ? global.I18N.t('view.fmtDay', { m: m, d: d }) : (m + '月' + d + '日');
  }

  /** 星期（随语言切换） */
  function weekdayCN(dayKey) {
    const [y, m, d] = dayKey.split('-').map(Number);
    const wd = new Date(y, m - 1, d).getDay();
    return global.I18N ? global.I18N.t('view.weekday.' + wd) : ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][wd];
  }

  /** 短星期（表头用，随语言切换） */
  function weekdayShort(dayKey) {
    const [y, m, d] = dayKey.split('-').map(Number);
    const wd = new Date(y, m - 1, d).getDay();
    return global.I18N ? global.I18N.t('view.wd.' + wd) : ['日', '一', '二', '三', '四', '五', '六'][wd];
  }

  /** 状态/可见范围文案随当前语言变化 */
  function localized(map, prefix) {
    if (!global.I18N) return map;
    const out = {};
    Object.keys(map).forEach(function (k) { out[k] = global.I18N.t(prefix + k); });
    return out;
  }

  /** 取某一天所在周的周一（返回 dateKey） */
  function mondayOf(dayKey) {
    const [y, m, d] = dayKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const wd = (dt.getDay() + 6) % 7; // 周一=0
    dt.setDate(dt.getDate() - wd);
    return dateKey(dt);
  }

  /** 日期加减天数（返回 dateKey） */
  function addDays(dayKey, n) {
    const [y, m, d] = dayKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + n);
    return dateKey(dt);
  }

  /**
   * 多人空档算法（核心）
   * @param events  [{owner_id,start_at,end_at,all_day,status}] 全部相关人的日程
   * @param people  [{id,name}] 参与对比的人
   * @param dayKey  'YYYY-MM-DD'
   * @param work    {startMin,endMin,lunchStart,lunchEnd,fullDayBusyStatuses}
   * @param duration 会议时长（分钟）
   * @returns { slots:[{start,end,startMin,endMin,score}], busyByPerson:{id:[[s,e]]} }
   */
  function computeFreeSlots(events, people, dayKey, work, duration) {
    work = work || { startMin: 540, endMin: 1080, lunchStart: 720, lunchEnd: 780, fullDayBusyStatuses: ['out', 'trip', 'leave'] };
    duration = duration || 60;

    const dayEvents = events.filter(e => {
      // 跨天日程占用区间内的每一天（YYYY-MM-DD 字符串比较即日期序）
      const sd = dateKey(e.start_at), ed = dateKey(e.end_at);
      return dayKey >= sd && dayKey <= ed;
    });
    const busyByPerson = {};
    people.forEach(p => (busyByPerson[p.id] = []));

    dayEvents.forEach(e => {
      if (!busyByPerson[e.owner_id]) return;
      let s, en;
      const sd = dateKey(e.start_at), ed = dateKey(e.end_at);
      if (e.all_day || (e.status && work.fullDayBusyStatuses.indexOf(e.status) >= 0)) {
        s = 0; en = 1440;
      } else if (sd === ed) {
        s = Math.max(0, minutesOfDay(e.start_at));
        en = Math.min(1440, minutesOfDay(e.end_at));
        if (en <= s) en = s + duration;
      } else if (sd === dayKey) {
        // 开始当天：从开始时刻到当天结束
        s = Math.max(0, minutesOfDay(e.start_at));
        en = 1440;
      } else if (ed === dayKey) {
        // 结束当天：从 0 点到结束时刻
        s = 0;
        en = Math.min(1440, minutesOfDay(e.end_at));
        if (en <= s) en = s + duration;
      } else {
        // 中间的整日
        s = 0; en = 1440;
      }
      busyByPerson[e.owner_id].push([s, en]);
    });

    // 每个人忙碌区间合并
    const mergedByPerson = {};
    people.forEach(p => { mergedByPerson[p.id] = mergeIntervals(busyByPerson[p.id]); });

    // 全体忙碌并集
    let allBusy = [];
    people.forEach(p => { allBusy = allBusy.concat(mergedByPerson[p.id]); });
    allBusy = mergeIntervals(allBusy);

    // 工作时间窗（扣除午休）
    let windows = [[work.startMin, work.endMin]];
    windows = subtractIntervals(windows, [[work.lunchStart, work.lunchEnd]]);
    // 扣除全体忙碌
    windows = subtractIntervals(windows, allBusy);

    // 切成 duration 的候选段
    const slots = [];
    windows.forEach(([ws, we]) => {
      for (let s = ws; s + duration <= we; s += 30) { // 每 30 分钟一个候选起点
        slots.push({ startMin: s, endMin: s + duration, score: scoreSlot(s, work) });
      }
    });
    slots.sort((a, b) => b.score - a.score);

    return { slots, busyByPerson: mergedByPerson };
  }

  /** 合并重叠区间 */
  function mergeIntervals(list) {
    if (!list.length) return [];
    const arr = list.slice().sort((a, b) => a[0] - b[0]);
    const out = [arr[0].slice()];
    for (let i = 1; i < arr.length; i++) {
      const last = out[out.length - 1];
      if (arr[i][0] <= last[1]) last[1] = Math.max(last[1], arr[i][1]);
      else out.push(arr[i].slice());
    }
    return out;
  }

  /** 从区间集合 A 中扣除 B */
  function subtractIntervals(A, B) {
    let result = A.map(x => x.slice());
    B.forEach(([bs, be]) => {
      const next = [];
      result.forEach(([as, ae]) => {
        if (be <= as || bs >= ae) { next.push([as, ae]); return; }
        if (as < bs) next.push([as, bs]);
        if (be < ae) next.push([be, ae]);
      });
      result = next;
    });
    return result.filter(([s, e]) => e - s > 0);
  }

  /** 时段打分：上午黄金时段优先，避开刚上班与午休前后 */
  function scoreSlot(startMin, work) {
    let score = 100;
    const hour = startMin / 60;
    if (hour >= 10 && hour < 12) score += 30;        // 上午黄金
    else if (hour >= 14 && hour < 16) score += 20;    // 下午较好
    if (startMin <= work.startMin + 30) score -= 15;  // 刚上班
    if (Math.abs(startMin - work.lunchEnd) <= 30) score -= 10; // 午休后
    return score;
  }

  function minToHHMM(min) {
    return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
  }

  /** 月份加减，自动处理大小月与月末 */
  function addMonths(dayKey, n) {
    const [y, m, d] = dayKey.split('-').map(Number);
    const first = new Date(y, m - 1 + n, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    first.setDate(Math.min(d, last));
    return dateKey(first);
  }

  /** 月视图 6×7 网格（周一为首），每格 {key,day,inMonth} */
  function monthMatrix(dayKey) {
    const [y, m] = dayKey.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const offset = first.getDay(); // 周日=0，与 iPhone 日历一致（日一二三四五六）
    const start = new Date(y, m - 1, 1 - offset);
    const out = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      out.push({ key: dateKey(d), day: d.getDate(), inMonth: d.getMonth() === m - 1 });
    }
    return out;
  }

  /* ============ 农历 / 节日 / 节气（iPhone 日历风格月视图用） ============ */
  // 1900-2050 农历压缩表：位运算取闰月与各月大小
  const LUNAR_TABLE = [
    0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2,
    0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977,
    0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970,
    0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950,
    0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557,
    0x06ca0,0x0b550,0x15355,0x04da0,0x0a5d0,0x14573,0x052d0,0x0a9a8,0x0e950,0x06aa0,
    0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0,
    0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b5a0,0x195a6,
    0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570,
    0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x055c0,0x0ab60,0x096d5,0x092e0,
    0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5,
    0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930,
    0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530,
    0x05aa0,0x076a3,0x096d0,0x04bd7,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45,
    0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0
  ];
  const L_MONTHS = ['正','二','三','四','五','六','七','八','九','十','冬','腊'];
  const L_DAYS = ['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十',
    '十一','十二','十三','十四','十五','十六','十七','十八','十九','二十',
    '廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
  const L_FEST = { '1-1':'春节','1-15':'元宵','2-2':'龙抬头','5-5':'端午','7-7':'七夕',
    '7-15':'中元','8-15':'中秋','9-9':'重阳','12-8':'腊八','12-23':'小年' };
  const S_FEST = { '1-1':'元旦','2-14':'情人节','3-8':'妇女节','3-12':'植树节','4-1':'愚人节',
    '5-1':'劳动节','5-4':'青年节','6-1':'儿童节','7-1':'建党节','8-1':'建军节',
    '9-10':'教师节','10-1':'国庆','11-11':'双十一','12-24':'平安夜','12-25':'圣诞' };
  const SOLAR_TERMS = [
    [1,5,'小寒'],[1,20,'大寒'],[2,4,'立春'],[2,19,'雨水'],[3,5,'惊蛰'],[3,20,'春分'],
    [4,5,'清明'],[4,20,'谷雨'],[5,5,'立夏'],[5,21,'小满'],[6,5,'芒种'],[6,21,'夏至'],
    [7,6,'小暑'],[7,23,'大暑'],[8,7,'立秋'],[8,23,'处暑'],[9,7,'白露'],[9,23,'秋分'],
    [10,8,'寒露'],[10,23,'霜降'],[11,7,'立冬'],[11,22,'小雪'],[12,7,'大雪'],[12,21,'冬至']
  ];
  function leapMonth(y) { return LUNAR_TABLE[y - 1900] & 0xf; }
  function leapDays(y) { return leapMonth(y) ? ((LUNAR_TABLE[y - 1900] & 0x10000) ? 30 : 29) : 0; }
  function monthDays(y, m) { return (LUNAR_TABLE[y - 1900] & (0x10000 >> m)) ? 30 : 29; }
  function lunarYearDays(y) {
    let sum = 348;
    for (let i = 0x8000; i > 0x8; i >>= 1) sum += (LUNAR_TABLE[y - 1900] & i) ? 1 : 0;
    return sum + leapDays(y);
  }
  function solarToLunar(dayKey) {
    const [y, m, d] = dayKey.split('-').map(Number);
    if (y < 1900 || y > 2050) return null;
    let offset = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 31)) / 86400000);
    let ly = 1900, temp = 0;
    for (; ly < 2051 && offset > 0; ly++) { temp = lunarYearDays(ly); offset -= temp; }
    if (offset < 0) { offset += temp; ly--; }
    const leap = leapMonth(ly);
    let isLeap = false, lm = 1;
    for (; lm < 13 && offset > 0; lm++) {
      if (leap > 0 && lm === leap + 1 && !isLeap) { --lm; isLeap = true; temp = leapDays(ly); }
      else temp = monthDays(ly, lm);
      if (isLeap && lm === leap + 1) isLeap = false;
      offset -= temp;
    }
    if (offset === 0 && leap > 0 && lm === leap + 1) { if (isLeap) isLeap = false; else { isLeap = true; --lm; } }
    if (offset < 0) { offset += temp; --lm; }
    return { year: ly, month: lm, day: offset + 1, isLeap: isLeap };
  }
  /** 某天的农历/节日短标签（iPhone 日历格子下方的灰字） */
  function lunarLabelRaw(dayKey) {
    const [y, m, d] = dayKey.split('-').map(Number);
    const sf = S_FEST[m + '-' + d];
    if (sf) return sf;
    const term = SOLAR_TERMS.find(t => t[0] === m && t[1] === d);
    if (term) return term[2];
    const l = solarToLunar(dayKey);
    if (!l) return '';
    const lf = L_FEST[l.month + '-' + l.day];
    if (lf && !l.isLeap) return lf;
    if (l.day === 1) return (l.isLeap ? '闰' : '') + L_MONTHS[l.month - 1] + '月';
    return L_DAYS[l.day - 1] || '';
  }

  /** 农历标签本地化（越南语） */
  function lunarLabel(dayKey) {
    const s = lunarLabelRaw(dayKey);
    if (!s || !global.I18N || global.I18N.getLang() !== 'vi') return s;
    if (s.charAt(0) === '闰') {
      const base = global.I18N.lunar(s.slice(1));
      if (base !== s.slice(1)) return base + ' nhuận';
    }
    return global.I18N.lunar(s);
  }

  /** 一周 7 天（周一起） */
  function weekDays(dayKey) {
    const s = mondayOf(dayKey);
    return [0, 1, 2, 3, 4, 5, 6].map(n => addDays(s, n));
  }

  /** 从 startKey 到 endKey 的日期列表（上限 cap 天，超出时末位直接取结束日） */
  function daysBetween(startKey, endKey, cap) {
    cap = cap || 60;
    const out = [];
    let cur = startKey, guard = 0;
    while (cur <= endKey && guard++ < cap) {
      out.push(cur);
      cur = addDays(cur, 1);
    }
    if (out.length && out[out.length - 1] !== endKey) out.push(endKey);
    return out;
  }

  global.Contract = {
    get STATUS() { return localized(STATUS, 'status.'); },
    get VISIBILITY() { return localized(VISIBILITY, 'vis.'); },
    OUTDOOR_STATUSES, STATUS_COLOR,
    uid, dateKey, toISO, minutesOfDay, fmtTime, fmtDay, weekdayCN, weekdayShort,
    mondayOf, addDays, addMonths, monthMatrix, weekDays, lunarLabel, daysBetween,
    computeFreeSlots, mergeIntervals, subtractIntervals, minToHHMM
  };
})(window);
