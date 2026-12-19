/* ============================================================
 * ICS 日历解析器（纯前端，本地解析，不上传原始日历文件）
 * 支持：VEVENT 常规字段、RRULE 重复规则、TZID 时区、全天事件
 * 产出统一交给 Contract.toISO / C.dateKey 的本地时间口径
 * ============================================================ */
(function (global) {
  'use strict';

  // ICS 折行：以空格/制表符开头的行是上一行的续行
  function unfold(lines) {
    const out = [];
    lines.forEach(function (raw) {
      const line = raw.replace(/\r$/, '');
      if (/^[ \t]/.test(line) && out.length) out[out.length - 1] += line.slice(1);
      else out.push(line);
    });
    return out;
  }

  // 解析属性行：NAME;PARAM=VAL:VALUE
  function parseLine(line) {
    const idx = line.indexOf(':');
    if (idx < 0) return null;
    const head = line.slice(0, idx);
    const value = line.slice(idx + 1);
    const seg = head.split(';');
    const name = seg.shift().toUpperCase();
    const params = {};
    seg.forEach(function (s) {
      const p = s.indexOf('=');
      if (p < 0) return;
      params[s.slice(0, p).toUpperCase()] = s.slice(p + 1).replace(/^"|"$/g, '');
    });
    return { name: name, params: params, value: value };
  }

  function unescape(s) {
    return String(s || '')
      .replace(/\\n/gi, '\n')
      .replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
  }

  // ICS 时间 → { y,m,d,min, allDay }
  // 支持 Z(UTC)、TZID=Asia/Shanghai(视为本地墙钟时间)、VALUE=DATE(全天)
  function parseTime(prop) {
    if (!prop) return null;
    const v = prop.value.trim();
    const isDate = (prop.params && prop.params.VALUE === 'DATE') || /^\d{8}$/.test(v);
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(v);
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (isDate || !m[4]) return { y: y, m: mo, d: d, min: 0, allDay: true, endExclusive: true };
    const h = +m[4], mi = +m[5], se = +m[6], utc = !!m[7];
    let date;
    if (utc) date = new Date(Date.UTC(y, mo - 1, d, h, mi, se));
    else date = new Date(y, mo - 1, d, h, mi, se); // 带 TZID 但按本地墙钟解释
    return {
      y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate(),
      min: date.getHours() * 60 + date.getMinutes(), allDay: false, endExclusive: false,
      utc: utc
    };
  }

  const WD = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

  function parseRRULE(str) {
    const r = {};
    String(str || '').split(';').forEach(function (p) {
      const i = p.indexOf('=');
      if (i < 0) return;
      r[p.slice(0, i).toUpperCase()] = p.slice(i + 1).toUpperCase();
    });
    return r;
  }

  function addMonthsClamped(dt, n) {
    const y = dt.getFullYear(), m = dt.getMonth() + n, d = dt.getDate();
    const last = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(d, last), dt.getHours(), dt.getMinutes(), dt.getSeconds());
  }

  // 展开重复规则，返回若干 DTSTART 的 {y,m,d,min,allDay}（已过滤到 [from,to] 区间）
  function expandRule(start, ruleStr, fromDay, toDay, cap) {
    cap = cap || 400;
    const rule = parseRRULE(ruleStr);
    const freq = rule.FREQ || '';
    if (!freq) return [start];
    const interval = Math.max(1, parseInt(rule.INTERVAL || '1', 10) || 1);
    const count = rule.COUNT ? parseInt(rule.COUNT, 10) : Infinity;
    let until = null;
    if (rule.UNTIL) {
      const u = parseTime({ value: rule.UNTIL, params: {} });
      if (u) until = new Date(u.y, u.m - 1, u.d, 23, 59, 59);
    }
    const byday = rule.BYDAY ? rule.BYDAY.split(',').map(function (x) { return WD[x]; }).filter(function (x) { return x != null; }) : null;
    const base = new Date(start.y, start.m - 1, start.d);
    base.setMinutes(start.min);
    const lo = new Date(fromDay + 'T00:00:00');
    const hi = new Date(toDay + 'T23:59:59');
    const out = [];
    let produced = 0; // 已产出的实例总数（含被区间过滤掉的），用于 COUNT 计数
    let step = 0;     // 周期步长（独立于 produced，避免 WEEKLY 多天跳周）
    const MAXSTEP = 20000;

    function pushDate(dt) {
      if (until && dt > until) return 'stop';
      produced++;
      if (produced > count) return 'stop';
      if (dt >= lo && dt <= hi) {
        out.push({ y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate(),
          min: dt.getHours() * 60 + dt.getMinutes(), allDay: !!start.allDay });
        if (out.length >= cap) return 'stop';
      }
      return 'go';
    }

    while (step < MAXSTEP && produced < count) {
      let signal = 'go';
      if (freq === 'DAILY') {
        const dt = new Date(base);
        dt.setDate(dt.getDate() + step * interval);
        signal = pushDate(dt);
        step++;
      } else if (freq === 'WEEKLY') {
        const weekStart = new Date(base);
        weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
        const days = byday && byday.length ? byday : [base.getDay()];
        days.sort(function (a, b) { return a - b; });
        for (let k = 0; k < days.length; k++) {
          const dt = new Date(weekStart);
          dt.setDate(dt.getDate() + step * 7 * interval + ((days[k] - weekStart.getDay() + 7) % 7));
          dt.setHours(base.getHours(), base.getMinutes(), 0, 0);
          if (dt < base) continue; // 早于 DTSTART 的实例跳过，不计入
          signal = pushDate(dt);
          if (signal === 'stop') break;
        }
        step++;
      } else if (freq === 'MONTHLY') {
        const dt = addMonthsClamped(base, step * interval);
        signal = pushDate(dt);
        step++;
      } else if (freq === 'YEARLY') {
        const dt = new Date(base);
        dt.setFullYear(dt.getFullYear() + step * interval);
        signal = pushDate(dt);
        step++;
      } else break;
      if (signal === 'stop') break;
    }
    return out.length ? out : [start];
  }

  /**
   * 解析 ICS 文本
   * @param {string} text .ics 文件内容
   * @param {object} opts { fromDay:'YYYY-MM-DD', toDay:'YYYY-MM-DD', maxPerRule:400 }
   * @returns {Array} [{uid,title,start:ISO,end:ISO,allDay,location,description,status}]
   */
  function parse(text, opts) {
    opts = opts || {};
    const fromDay = opts.fromDay || '1970-01-01';
    const toDay = opts.toDay || '2999-12-31';
    const lines = unfold(String(text || '').split(/\r\n|\n|\r/));
    const C = global.Contract;
    const events = [];
    let cur = null;

    function flush() {
      if (!cur) return;
      const st = parseTime(cur.DTSTART);
      if (!st) { cur = null; return; }
      let en = parseTime(cur.DTEND);
      if (!en) {
        // 无 DTEND：全天按 1 天，定时按 1 小时
        en = Object.assign({}, st);
        if (st.allDay) { const d = new Date(st.y, st.m - 1, st.d + 1); en = { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), min: 0, allDay: true }; }
        else en.min = Math.min(1439, st.min + 60);
      }
      const uid = unescape(cur.UID && cur.UID.value) || ('ics_' + events.length + '_' + st.y + st.m + st.d);
      const title = unescape(cur.SUMMARY && cur.SUMMARY.value) || '（无标题日程）';
      const location = unescape(cur.LOCATION && cur.LOCATION.value) || '';
      let description = unescape(cur.DESCRIPTION && cur.DESCRIPTION.value) || '';
      const rrule = cur.RRULE && cur.RRULE.value;
      const durationMin = st.allDay ? 0 : Math.max(30, (en.y * 1440 + en.m * 31 + en.d) === (st.y * 1440 + st.m * 31 + st.d) ? en.min - st.min : 60);

      const starts = rrule ? expandRule(st, rrule, fromDay, toDay, opts.maxPerRule) : [st];
      const seen = {};
      starts.forEach(function (s, idx) {
        // 非重复事件也按导入区间过滤：订阅链接常含多年历史日程，只需近30天~未来一年
        const thisDay = s.y + '-' + String(s.m).padStart(2, '0') + '-' + String(s.d).padStart(2, '0');
        if (thisDay < fromDay || thisDay > toDay) return;
        const key = s.y + '-' + s.m + '-' + s.d + '-' + s.min;
        if (seen[key]) return; seen[key] = 1;
        const dayKey = C.dateKey(new Date(s.y, s.m - 1, s.d));
        const startISO = s.allDay ? C.toISO(dayKey, 0) : C.toISO(dayKey, s.min);
        let endISO;
        if (s.allDay) endISO = C.toISO(dayKey, 1439);
        else {
          const em = Math.min(1439, s.min + Math.max(30, durationMin));
          endISO = C.toISO(dayKey, em);
        }
        // 重复实例在 UID 后加序号，保证去重稳定
        const eventUid = (starts.length > 1 ? uid + '_' + key : uid);
        events.push({
          uid: eventUid, title: title, start_at: startISO, end_at: endISO,
          allDay: !!s.allDay, location: location, description: description
        });
      });
      cur = null;
    }

    lines.forEach(function (line) {
      if (/^BEGIN:VEVENT/i.test(line)) { cur = {}; return; }
      if (/^END:VEVENT/i.test(line)) { flush(); return; }
      if (!cur) return;
      const p = parseLine(line);
      if (!p) return;
      if (['SUMMARY', 'LOCATION', 'DESCRIPTION', 'UID', 'DTSTART', 'DTEND', 'RRULE'].indexOf(p.name) >= 0) {
        cur[p.name] = p;
      }
    });
    return events;
  }

  global.ICS = { parse: parse, parseTime: parseTime, expandRule: expandRule };
})(window);
