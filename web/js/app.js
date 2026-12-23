/* ============================================================
 * 主应用：四大页面 + 登录 + 交互
 * ============================================================ */
(function (global) {
  'use strict';
  const C = global.Contract, S = global.Store, CFG = global.APP_CONFIG;
  const T = function (k, p) { return global.I18N ? global.I18N.t(k, p) : k; };

  /* 静态区域（标题 / 品牌 / 页脚）随语言同步 */
  function applyStaticI18n() {
    document.title = T('app.title');
    try { document.documentElement.lang = global.I18N.getLang() === 'vi' ? 'vi' : 'zh-CN'; } catch (e) {}
    const brand = document.querySelector('.brand span:last-child');
    if (brand) brand.textContent = T('app.brand');
    const footer = document.querySelector('.footer');
    if (footer) footer.textContent = T('app.footer');
  }

  /* 语言选择器：登录卡片与右上角共用 */
  function langSelectHtml(scope) {
    const cur = global.I18N.getLang();
    return '<select id="langSelect_' + scope + '" class="sel lang-sel" aria-label="' + T('lang.label') + '">' +
      '<option value="zh"' + (cur === 'zh' ? ' selected' : '') + '>中文</option>' +
      '<option value="vi"' + (cur === 'vi' ? ' selected' : '') + '>Tiếng Việt</option></select>';
  }
  function bindLangSelect(root, onChanged) {
    $$('.lang-sel', root).forEach(function (el) {
      el.onchange = function () {
        global.I18N.setLang(el.value);
        applyStaticI18n();
        onChanged();
      };
    });
  }
  function onLangChanged() {
    const loginVisible = !document.getElementById('login').classList.contains('hidden');
    if (loginVisible) showLogin();
    else render();
  }

  const state = {
    people: [], events: [], shares: [], me: null,
    view: 'calendar',          // calendar | compare | outdoor | share | members
    // 每个模块独立的"日/周/月"模式与锚点日期
    // 手机端默认进入内容更丰富的月视图（与 iPhone 日历一致），桌面端保留原默认
    calMode: window.innerWidth <= 720 ? 'month' : 'week',   calAnchor: C.dateKey(),
    cmpMode: window.innerWidth <= 720 ? 'month' : 'day',    cmpAnchor: C.dateKey(),
    outMode: window.innerWidth <= 720 ? 'month' : 'day',    outAnchor: C.dateKey(),
    comparePeople: [],         // 选中的成员 id
    duration: CFG.DEFAULT_DURATION,
    editingId: null
  };

  /** 通用视图切换栏：modeKey 指向 state 里的模式字段，anchorKey 指向锚点字段 */
  function viewBar(title, subtitle, modeKey, anchorKey, rerender, extra) {
    const mode = state[modeKey], anchor = state[anchorKey];
    let label;
    if (mode === 'day') label = C.fmtDay(anchor) + ' ' + C.weekdayCN(anchor);
    else if (mode === 'week') { const s = C.mondayOf(anchor); label = C.fmtDay(s) + ' – ' + C.fmtDay(C.addDays(s, 6)); }
    else label = T('view.monthLabel', { y: anchor.slice(0, 4), m: Number(anchor.slice(5, 7)) });
    const seg = ['day', 'week', 'month'].map(m =>
      '<button class="seg-btn ' + (mode === m ? 'active' : '') + '" data-mode="' + m + '">' + T('view.' + m) + '</button>'
    ).join('');
    return '<div class="viewbar">' +
      '<div class="vb-title"><h3>' + title + '</h3><span class="muted">' + subtitle + '</span></div>' +
      '<div class="vb-actions">' + (extra || '') +
      '<div class="vb-nav"><button class="btn tiny" data-nav="prev">‹</button>' +
      '<button class="btn tiny" data-nav="today">' + T('view.today') + '</button>' +
      '<button class="btn tiny" data-nav="next">›</button></div>' +
      '<span class="vb-label">' + label + '</span>' +
      '<div class="seg">' + seg + '</div></div></div>';
  }

  /** 绑定通用切换栏事件 */
  function bindViewBar(modeKey, anchorKey, rerender) {
    $$('.seg-btn').forEach(b => b.onclick = () => { state[modeKey] = b.dataset.mode; rerender(); });
    $$('[data-nav]').forEach(b => b.onclick = () => {
      const nav = b.dataset.nav, mode = state[modeKey], a = state[anchorKey];
      if (nav === 'today') state[anchorKey] = C.dateKey();
      else {
        const step = nav === 'prev' ? -1 : 1;
        if (mode === 'day') state[anchorKey] = C.addDays(a, step);
        else if (mode === 'week') state[anchorKey] = C.addDays(a, step * 7);
        else state[anchorKey] = C.addMonths(a, step);
      }
      rerender();
    });
  }

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg, type) {
    const box = $('#toast');
    box.textContent = msg;
    box.className = 'toast show ' + (type || '');
    clearTimeout(box._t);
    box._t = setTimeout(() => box.className = 'toast', 2600);
  }

  async function refresh() {
    state.people = await S.listPeople();
    state.events = await S.listEvents();
    state.shares = await S.listShares();
    state.me = S.getCurrentUser();
    render();
  }

  function personName(id) {
    const p = state.people.find(x => x.id === id);
    return p ? p.name : (id === (state.me && state.me.id) ? T('view.me') : id);
  }
  function personColor(id) {
    const p = state.people.find(x => x.id === id);
    return p ? p.color : '#94a3b8';
  }

  /** 成员短名：自己统一显示"我"，其他成员去掉括号里的"我" */
  function shortName(id) {
    if (id === (state.me && state.me.id)) return T('view.me');
    const p = state.people.find(x => x.id === id);
    return p ? p.name.replace(/[（(]我[）)]/g, '').trim() : id;
  }

  /** 把日程转成"日历网格项"；showPerson=true 时用成员颜色并带人名（多人视图）
   *  跨天日程按天切片：区间内每天都出现，续段标记「（续）」 */
  function toGridItems(events, showPerson) {
    const out = [];
    events.forEach(e => {
      const sDay = C.dateKey(e.start_at), eDay = C.dateKey(e.end_at);
      const cross = sDay !== eDay;
      const fullAllDay = !!e.all_day || (C.minutesOfDay(e.start_at) === 0 && C.minutesOfDay(e.end_at) >= 1439);
      const sMin = fullAllDay ? 0 : C.minutesOfDay(e.start_at);
      const eMin = fullAllDay ? 1440 : C.minutesOfDay(e.end_at);
      const days = cross ? C.daysBetween(sDay, eDay, 60) : [sDay];
      days.forEach((day, i) => {
        const last = i === days.length - 1;
        let segStart = i === 0 ? sMin : 0;
        let segEnd = last ? eMin : 1440;
        if (segEnd <= segStart) segEnd = Math.min(1440, segStart + 30);
        const segAllDay = segStart === 0 && segEnd >= 1440;
        out.push({
          eid: e.id, owner: e.owner_id, short: shortName(e.owner_id),
          color: showPerson ? personColor(e.owner_id) : (C.STATUS_COLOR[e.status] || '#2563eb'),
          title: e.title,
          time: segAllDay ? T('view.allDay') : C.minToHHMM(segStart) + '–' + C.minToHHMM(segEnd),
          loc: e.location_text || '',
          allDay: segAllDay,
          startMin: segStart,
          endMin: segEnd,
          day: day,
          isCont: i > 0,
          crossDay: cross,
          startDay: sDay,
          endDay: eDay
        });
      });
    });
    return out;
  }

  /** 统一绑定日历网格的点击：自己的日程可编辑，别人的日程只读详情 + 空格新建 + 月格进日视图 */
  function bindGridItems() {
    $$('[data-eid]').forEach(el => el.onclick = ev => {
      ev.stopPropagation();
      const e = state.events.find(x => x.id === el.dataset.eid);
      if (!e) return;
      if (e.owner_id === (state.me && state.me.id)) openEditor(e, null);
      else openDetail(e);
    });
    if (state.view === 'calendar') {
      $$('.wk-cell[data-day], .cd-cell[data-day]').forEach(el => el.onclick = () => openEditor(null, el.dataset.day, Number(el.dataset.min)));
    }
    $$('.cm-cell[data-day]').forEach(el => el.onclick = () => {
      const mk = state.view === 'calendar' ? 'calMode' : state.view === 'compare' ? 'cmpMode' : 'outMode';
      const ak = state.view === 'calendar' ? 'calAnchor' : state.view === 'compare' ? 'cmpAnchor' : 'outAnchor';
      state[mk] = 'day'; state[ak] = el.dataset.day; render();
    });
  }

  /* ================= 渲染主框架 ================= */
  function render() {
    renderUserBar();
    renderNav();
    if (state.view === 'calendar') renderCalendar();
    else if (state.view === 'compare') renderCompare();
    else if (state.view === 'outdoor') renderOutdoor();
    else if (state.view === 'share') renderShare();
    else if (state.view === 'members') renderMembers();
  }

  /** 头像 HTML：有 avatar（base64）显示图片，否则用名字首字的圆形色块 */
  function avatarHtml(p) {
    if (p && p.avatar) return '<img class="u-avatar" src="' + p.avatar + '" alt="">';
    const ch = ((p && p.name) || '?').trim().slice(0, 1).toUpperCase() || '?';
    return '<span class="u-avatar u-avatar-fallback">' + esc(ch) + '</span>';
  }

  function renderUserBar() {
    const bar = $('#userbar');
    if (!state.me) {
      bar.innerHTML = '<span class="muted">' + T('app.notLoggedIn') + '</span>' + langSelectHtml('bar');
      bindLangSelect(bar, onLangChanged);
      return;
    }
    const mode = S.getMode();
    if (mode === 'demo') {
      bar.innerHTML = '<span class="badge">' + T('app.demo') + '</span>' +
        '<button class="user-chip" id="settingsBtn" title="' + T('user.settings') + '">' +
        avatarHtml(state.me) + '<span>' + esc(state.me.name) + '</span></button>' +
        '<select id="userSelect" class="sel">' +
        state.people.map(p => '<option value="' + esc(p.id) + '"' + (p.id === state.me.id ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') +
        '</select>' + langSelectHtml('bar');
      $('#userSelect').addEventListener('change', async e => {
        S.demoSwitchUser(e.target.value);
        await refresh();
        toast(T('share.switched') + ' ' + state.me.name);
      });
    } else {
      bar.innerHTML = '<span class="badge cloud">' + T('app.cloud') + '</span>' +
        '<button class="user-chip" id="settingsBtn" title="' + T('user.settings') + '">' +
        avatarHtml(state.me) + '<span>' + esc(state.me.name) + '</span></button>' +
        langSelectHtml('bar') +
        '<button class="btn ghost" id="logoutBtn">' + T('app.logout') + '</button>';
      $('#logoutBtn').addEventListener('click', () => { S.signOut && S.signOut(); location.reload(); });
    }
    $('#settingsBtn').addEventListener('click', () => openSettings());
    bindLangSelect(bar, onLangChanged);
  }

  /* ================= 用户设置弹窗（头像/昵称/手机/邮箱） ================= */
  function openSettings() {
    const me = state.me || {};
    $('#modal').innerHTML =
      '<div class="modal-mask" id="mask"></div><div class="modal">' +
      '<div class="modal-head"><h3>' + T('user.settings') + '</h3><button class="x" id="closeSettings">×</button></div>' +
      '<div class="settings-form">' +
      '<div class="avatar-wrap">' +
        '<label class="avatar-box" id="avatarBox" title="' + T('user.avatarHint') + '">' +
          '<input type="file" id="avatarFile" accept="image/*" hidden>' +
          avatarHtml(me) +
        '</label>' +
        '<span class="muted small">' + T('user.avatarHint') + '</span>' +
      '</div>' +
      '<label>' + T('user.name') + '<input id="sName" class="inp" value="' + esc(me.name || '') + '" placeholder="' + T('user.namePh') + '"></label>' +
      '<label>' + T('user.phone') + '<input id="sPhone" class="inp" value="' + esc(me.phone || '') + '" placeholder="' + T('user.phonePh') + '"></label>' +
      '<label>' + T('user.email') + '<input id="sEmail" class="inp" value="' + esc(me.email || '') + '" placeholder="' + T('user.emailPh') + '"></label>' +
      '</div>' +
      '<div class="settings-block"><h4>' + T('user.syncTitle') + '</h4>' +
      '<div id="davStatus">' + davStatusHtml() + '</div>' +
      '<div id="davSources" class="dav-src-list">' + davSourcesHtml() + '</div>' +
      '<p class="muted small" style="margin-top:8px">' + T('user.syncCloudTip') + '</p>' +
      '<label class="dav-field">' + T('user.syncPass') + '<input id="davResyncPass" type="password" class="inp"></label>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn ghost" id="cancelSettings">' + T('ed.cancel') + '</button>' +
      '<button class="btn primary" id="saveSettings">' + T('ed.save') + '</button></div>' +
      '</div>';

    const close = () => { $('#modal').innerHTML = ''; };
    $('#closeSettings').onclick = close;
    $('#mask').onclick = close;
    $('#cancelSettings').onclick = close;
    bindDavSources();

    let pendingAvatar = me.avatar || '';
    $('#avatarFile').onchange = function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          // 居中裁成正方形并缩到 128×128，转 JPEG base64（控制体积）
          const size = 128;
          const cv = document.createElement('canvas');
          cv.width = size; cv.height = size;
          const ctx = cv.getContext('2d');
          const s = Math.min(img.width, img.height);
          const sx = (img.width - s) / 2, sy = (img.height - s) / 2;
          ctx.drawImage(img, sx, sy, s, s, 0, 0, size, size);
          pendingAvatar = cv.toDataURL('image/jpeg', 0.85);
          const box = $('#avatarBox');
          const old = box.querySelector('.u-avatar');
          if (old) old.remove();
          box.insertAdjacentHTML('afterbegin', '<img class="u-avatar big" src="' + pendingAvatar + '" alt="">');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    };

    $('#saveSettings').onclick = async function () {
      const btn = this;
      const fields = {
        name: $('#sName').value.trim(),
        phone: $('#sPhone').value.trim(),
        email: $('#sEmail').value.trim(),
        avatar: pendingAvatar
      };
      if (!fields.name) return toast(T('share.enterName'), 'warn');
      btn.disabled = true;
      try {
        state.me = await S.updateMyProfile(fields);
        const p = state.people.find(x => x.id === state.me.id);
        if (p) { p.name = fields.name; p.avatar = fields.avatar; }
        toast(T('user.saved'));
        close();
        render();
      } catch (e) {
        btn.disabled = false;
        toast(e.message, 'warn');
      }
    };
  }


  /* ================= 页面：团队对比（日/周/月，多人同格） ================= */
  function renderCompare() {
    const selected = state.comparePeople.length ? state.comparePeople : [state.me.id];
    const people = selected.map(id => state.people.find(p => p.id === id)).filter(Boolean);
    const mode = state.cmpMode, anchor = state.cmpAnchor;

    // 只有被选中的人才进入网格；同一格里按成员颜色显示"人名+标题"
    const items = toGridItems(state.events.filter(e => selected.indexOf(e.owner_id) >= 0), true);
    let grid;
    if (mode === 'day') grid = calDayHtml(items, anchor);
    else if (mode === 'week') grid = calWeekHtml(items, anchor);
    else grid = calMonthHtml(items, anchor, { limit: 4 });

    const picker =
      '<div class="panel"><div class="panel-head"><h3>' + T('cmp.pickTitle') + '</h3>' +
      '<label>' + T('cmp.duration') + ' <select id="cmpDur" class="sel">' + CFG.MEETING_DURATIONS.map(m => '<option value="' + m + '"' + (m === state.duration ? ' selected' : '') + '>' + m + ' ' + T('cmp.minutes') + '</option>').join('') + '</select></label></div>' +
      '<div class="people-picker">' + state.people.map(p => {
        const on = selected.indexOf(p.id) >= 0;
        return '<button class="chip ' + (on ? 'on' : '') + '" data-pid="' + p.id + '" style="--chip:' + p.color + '">' +
          (on ? '✓ ' : '') + esc(p.name) + (p.id === state.me.id ? T('cmp.meTag') : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="legend" id="cmpLegend"></div></div>';

    $('#content').innerHTML = picker +
      '<div class="panel">' +
      viewBar(T('cmp.title'), T('cmp.subtitle'), 'cmpMode', 'cmpAnchor', renderCompare) +
      grid + '</div>' +
      cmpRecommendPanel(people, anchor);

    bindViewBar('cmpMode', 'cmpAnchor', renderCompare);
    $('#cmpDur').onchange = e => { state.duration = Number(e.target.value); renderCompare(); };
    $$('.chip').forEach(b => b.onclick = () => {
      if (!state.comparePeople.length) state.comparePeople = [state.me.id];
      const id = b.dataset.pid;
      const i = state.comparePeople.indexOf(id);
      if (i >= 0) state.comparePeople.splice(i, 1); else state.comparePeople.push(id);
      if (!state.comparePeople.length) state.comparePeople = [state.me.id];
      renderCompare();
    });
    renderLegend(people);
    bindGridItems();
  }

  /** 参与人颜色图例 */
  function renderLegend(people) {
    const el = $('#cmpLegend');
    if (!el) return;
    el.innerHTML = people.map(p => '<span class="legend-item"><span class="dot" style="background:' + p.color + '"></span>' + esc(shortName(p.id)) + '</span>').join('');
  }

  /** 推荐空档面板（沿用算法，展示锚点当天的共同空档） */
  function cmpRecommendPanel(people, anchor) {
    const day = anchor;
    const result = C.computeFreeSlots(state.events, people, day, CFG.WORK, state.duration);
    const topSlots = result.slots.slice(0, 8);
    return '<div class="panel"><div class="panel-head"><h3>' + T('cmp.recoTitle') + ' · ' + C.fmtDay(day) + '</h3>' +
      '<span class="muted">' + T('cmp.recoSub', { n: people.length }) + '</span></div>' +
      (topSlots.length
        ? '<div class="slot-grid">' + topSlots.map((s, i) =>
            '<div class="slot-card ' + (i === 0 ? 'best' : '') + '">' +
            (i === 0 ? '<span class="best-tag">' + T('cmp.best') + '</span>' : '') +
            '<div class="slot-time">' + C.minToHHMM(s.startMin) + ' – ' + C.minToHHMM(s.endMin) + '</div>' +
            '<div class="slot-dur">' + T('cmp.slotInfo', { d: state.duration, n: people.length }) + '</div></div>'
          ).join('') + '</div>'
        : '<p class="muted">' + T('cmp.none') + '</p>') +
      '</div>';
  }

  /* ================= 页面：外出看板（日/周/月，多人同格） ================= */
  function renderOutdoor() {
    const mode = state.outMode, anchor = state.outAnchor;
    // 外出日程：外出类状态 + 非 private；按成员颜色显示
    const outdoorEvents = state.events.filter(e =>
      C.OUTDOOR_STATUSES.indexOf(e.status) >= 0 && e.visibility !== 'private');
    const items = toGridItems(outdoorEvents, true);
    let grid;
    if (mode === 'day') grid = calDayHtml(items, anchor);
    else if (mode === 'week') grid = calWeekHtml(items, anchor);
    else grid = calMonthHtml(items, anchor, { limit: 4 });

    // 图例只列当前视图（日 / 周 / 月）里实际出现的人，避免误导
    const visibleDays = mode === 'day' ? [anchor]
      : mode === 'week' ? C.weekDays(anchor)
      : C.monthMatrix(anchor).filter(c => c.inMonth).map(c => c.key);
    const legendPeople = state.people.filter(p =>
      items.some(it => it.owner === p.id && visibleDays.indexOf(it.day) >= 0));
    $('#content').innerHTML =
      '<div class="panel">' +
      viewBar(T('out.title'), T('out.subtitle'), 'outMode', 'outAnchor', renderOutdoor) +
      '<div class="legend">' + legendPeople.map(p => '<span class="legend-item"><span class="dot" style="background:' + p.color + '"></span>' + esc(shortName(p.id)) + '</span>').join('') + '</div>' +
      grid + '</div>';
    bindViewBar('outMode', 'outAnchor', renderOutdoor);
    bindGridItems();
  }

  /* ================= 页面：共享设置 ================= */
  function renderShare() {
    const me = state.me.id;
    const mine = state.shares.filter(s => s.owner_id === me);
    const toMe = state.shares.filter(s => s.viewer_id === me);
    const peopleOpts = state.people.filter(p => p.id !== me);

    $('#content').innerHTML =
      '<div class="panel"><div class="panel-head"><h3>' + T('share.title') + '</h3><span class="muted">' + T('share.subtitle') + '</span></div>' +
      '<div class="share-two">' +
      '<div class="share-col"><h4>' + T('share.mine') + '</h4>' +
      (mine.length ? mine.map(s => '<div class="share-row"><span>' + esc(personName(s.viewer_id)) + '</span><button class="btn tiny danger" data-del="' + s.id + '">' + T('share.revoke') + '</button></div>').join('') : '<p class="muted small">' + T('share.none') + '</p>') +
      '<div class="share-add"><select id="shareTarget" class="sel"><option value="">' + T('share.select') + '</option>' +
      peopleOpts.filter(p => !mine.some(s => s.viewer_id === p.id)).map(p => '<option value="' + p.id + '">' + esc(p.name) + '</option>').join('') +
      '</select><button class="btn tiny" id="addShare">' + T('share.grant') + '</button>' +
      '<button class="btn tiny ghost" id="shareAll">' + T('share.grantAll') + '</button></div></div>' +

      '<div class="share-col"><h4>' + T('share.toMe') + '</h4>' +
      (toMe.length ? toMe.map(s => '<div class="share-row"><span>' + esc(personName(s.owner_id)) + '</span><span class="tag ok-tag">' + T('share.canView') + '</span></div>').join('') : '<p class="muted small">' + T('share.noneToMe') + '</p>') +
      '</div></div></div>' +

      '<div class="panel"><div class="panel-head"><h3>' + T('share.demoAdd') + '</h3></div>' +
      '<div class="share-add"><input id="newName" class="inp" placeholder="' + T('share.name') + '"><input id="newDept" class="inp" placeholder="' + T('share.dept') + '"><button class="btn tiny" id="addPerson">' + T('share.add') + '</button></div>' +
      '<p class="muted small">' + T('share.demoHint') + '</p></div>';

    $('#addShare').onclick = async () => {
      const t = $('#shareTarget').value;
      if (!t) return toast(T('share.selectFirst'), 'warn');
      await S.addShare(me, t);
      toast(T('share.granted') + ' ' + personName(t)); refresh();
    };
    $('#shareAll').onclick = async function () {
      const btn = this;
      btn.disabled = true;
      try {
        const r = await S.shareToAll(me);
        if (!r.total) toast(T('share.noOthers'), 'warn');
        else if (!r.added) toast(T('share.allGranted'));
        else toast(T('share.grantedMany', { n: r.added }));
        refresh();
      } catch (e) {
        btn.disabled = false;
        toast(e.message, 'warn');
      }
    };
    $$('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm(T('share.confirmRevoke'))) return;
      await S.removeShare(b.dataset.del); toast(T('share.revoked')); refresh();
    });
    $('#addPerson').onclick = async () => {
      const n = $('#newName').value.trim();
      if (!n) return toast(T('share.enterName'), 'warn');
      await S.addPerson(n, $('#newDept').value.trim());
      toast(T('share.added')); refresh();
    };
  }

  /* ================= 页面：成员维护（仅管理员 huangshaoqiang 可见） ================= */
  const MEMBER_COLORS = ['#2563eb', '#0f9b8e', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#a855f7', '#ef4444', '#64748b'];

  function renderMembers() {
    if (!S.isAdmin()) { state.view = 'calendar'; return render(); }
    const people = state.people.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh'));
    $('#content').innerHTML =
      '<div class="panel"><div class="panel-head"><div>' +
      '<h3>' + T('members.title') + '</h3><span class="muted">' + T('members.subtitle') + ' · ' + T('members.count', { n: people.length }) + '</span></div>' +
      '<button class="btn primary tiny" id="addMember">' + T('members.add') + '</button></div>' +
      '<div class="mem-head"><span></span><span>' + T('members.name') + '</span><span>' + T('members.dept') + '</span>' +
      '<span>' + T('members.phone') + '</span><span>' + T('members.email') + '</span><span>' + T('members.color') + '</span><span></span></div>' +
      people.map(p =>
        '<div class="mem-row">' +
        '<span>' + avatarHtml(p) + '</span>' +
        '<span class="mem-name">' + esc(p.name) + (p.id === (state.me && state.me.id) ? ' <em class="muted">(' + T('view.me') + ')</em>' : '') + '</span>' +
        '<span>' + esc(p.dept || '') + '</span>' +
        '<span>' + esc(p.phone || '') + '</span>' +
        '<span>' + esc(p.email || '') + '</span>' +
        '<span><i class="mem-dot" style="background:' + esc(p.color || '#64748b') + '"></i></span>' +
        '<span class="mem-ops"><button class="btn tiny" data-medit="' + esc(p.id) + '">' + T('members.edit') + '</button>' +
        '<button class="btn tiny danger" data-mdel="' + esc(p.id) + '">' + T('members.del') + '</button></span>' +
        '</div>'
      ).join('') +
      '<p class="muted small" style="margin-top:14px">' + T('members.tip') + '</p></div>';

    $('#addMember').onclick = () => openMemberEditor(null);
    $$('[data-medit]').forEach(b => b.onclick = () => {
      const p = state.people.find(x => x.id === b.dataset.medit);
      if (p) openMemberEditor(p);
    });
    $$('[data-mdel]').forEach(b => b.onclick = async () => {
      const p = state.people.find(x => x.id === b.dataset.mdel);
      if (!p) return;
      if (!confirm(T('members.confirmDel', { name: p.name }))) return;
      try { await S.adminDeletePerson(p.id); toast(T('members.deleted')); refresh(); }
      catch (e) { toast(e.message, 'warn'); }
    });
  }

  /** 成员新增 / 编辑弹窗 */
  function openMemberEditor(person) {
    const isNew = !person;
    const p = person || { id: '', name: '', dept: '', color: '#2563eb', phone: '', email: '', avatar: '' };
    let pendingAvatar = p.avatar || '';
    let pendingColor = p.color || '#2563eb';
    $('#modal').innerHTML =
      '<div class="modal-mask" id="mask"></div><div class="modal">' +
      '<div class="modal-head"><h3>' + (isNew ? T('members.add') : T('members.edit') + ' · ' + esc(p.name)) + '</h3><button class="x" id="closeMem">×</button></div>' +
      '<div class="settings-form">' +
      '<div class="avatar-wrap">' +
        '<label class="avatar-box" id="memAvatarBox" title="' + T('user.avatarHint') + '">' +
          '<input type="file" id="memAvatarFile" accept="image/*" hidden>' + avatarHtml(p) +
        '</label>' +
        '<span class="muted small">' + T('user.avatarHint') + '</span>' +
      '</div>' +
      (isNew ? '<label>' + T('members.id') + '<input id="mId" class="inp" placeholder="' + T('members.idHint') + '"></label>' +
        '<p class="muted small">' + T('members.idHint') + '</p>' : '') +
      '<label>' + T('members.name') + '<input id="mName" class="inp" value="' + esc(p.name) + '"></label>' +
      '<label>' + T('members.dept') + '<input id="mDept" class="inp" value="' + esc(p.dept || '') + '"></label>' +
      '<label>' + T('members.phone') + '<input id="mPhone" class="inp" value="' + esc(p.phone || '') + '"></label>' +
      '<label>' + T('members.email') + '<input id="mEmail" class="inp" value="' + esc(p.email || '') + '"></label>' +
      '<div class="mem-colors"><span>' + T('members.color') + '</span><div class="mem-swatches">' +
        MEMBER_COLORS.map(c => '<button type="button" class="mem-swatch' + (c === pendingColor ? ' on' : '') + '" data-color="' + c + '" style="background:' + c + '"></button>').join('') +
        '<input type="color" id="mColor" class="mem-color-inp" value="' + esc(pendingColor) + '"></div></div>' +
      '</div>' +
      '<div class="modal-foot">' +
        '<button class="btn ghost" id="cancelMem">' + T('ed.cancel') + '</button>' +
        '<button class="btn primary" id="saveMem">' + T('ed.save') + '</button></div>' +
      '</div>';

    const close = () => { $('#modal').innerHTML = ''; };
    $('#closeMem').onclick = close;
    $('#mask').onclick = close;
    $('#cancelMem').onclick = close;

    $('#memAvatarFile').onchange = function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          const size = 128, cv = document.createElement('canvas');
          cv.width = size; cv.height = size;
          const ctx = cv.getContext('2d');
          const s = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
          pendingAvatar = cv.toDataURL('image/jpeg', 0.85);
          const box = $('#memAvatarBox'), old = box.querySelector('.u-avatar');
          if (old) old.remove();
          box.insertAdjacentHTML('afterbegin', '<img class="u-avatar big" src="' + pendingAvatar + '" alt="">');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    };
    $$('.mem-swatch').forEach(b => b.onclick = () => {
      pendingColor = b.dataset.color;
      $('#mColor').value = pendingColor;
      $$('.mem-swatch').forEach(x => x.classList.toggle('on', x === b));
    });
    $('#mColor').oninput = e => {
      pendingColor = e.target.value;
      $$('.mem-swatch').forEach(x => x.classList.toggle('on', x.dataset.color === pendingColor));
    };

    $('#saveMem').onclick = async function () {
      const btn = this;
      const fields = {
        name: $('#mName').value.trim(), dept: $('#mDept').value.trim(),
        phone: $('#mPhone').value.trim(), email: $('#mEmail').value.trim(),
        color: pendingColor, avatar: pendingAvatar
      };
      if (!fields.name) return toast(T('share.enterName'), 'warn');
      btn.disabled = true;
      try {
        if (isNew) {
          fields.id = $('#mId').value.trim();
          await S.adminCreatePerson(fields);
          toast(T('members.added'));
        } else {
          await S.adminUpdatePerson(p.id, fields);
          toast(T('members.saved'));
        }
        close();
        refresh();
      } catch (err) { btn.disabled = false; toast(err.message, 'warn'); }
    };
  }

  /* ================= 我的日历（日/周/月） ================= */
  function renderCalendar() {
    const myEvents = state.events.filter(e => e.owner_id === state.me.id);
    const items = toGridItems(myEvents, false);
    const mode = state.calMode, anchor = state.calAnchor;
    let body = '';
    if (mode === 'day') body = calDayHtml(items, anchor);
    else if (mode === 'week') body = calWeekHtml(items, anchor);
    else body = calMonthHtml(items, anchor);

    $('#content').innerHTML =
      '<div class="panel">' +
      viewBar(T('cal.title'), T('cal.subtitle'), 'calMode', 'calAnchor', renderCalendar,
        '<button class="btn tiny" id="syncPhone">' + T('cal.sync') + '</button>' +
        '<button class="btn primary tiny" id="newEvent">' + T('cal.new') + '</button>') +
      body + '</div>';
    bindViewBar('calMode', 'calAnchor', renderCalendar);
    $('#newEvent').onclick = () => openEditor(null, anchor);
    $('#syncPhone').onclick = () => openPhoneSync();
    bindGridItems();
  }

  /* ================= 手机日历同步 ================= */
  let pendingICS = [];   // 待导入的解析结果

  /** 给文件选中后的解析：读取 .ics → 本地解析 → 预览 */
  async function onICSFile(file) {
    if (!file) return;
    if (!/\.ics$/i.test(file.name) && !/calendar/i.test(file.type)) {
      return toast(T('sync.badFile'), 'warn');
    }
    const hint = $('#syncHint');
    try {
      if (hint) { hint.textContent = T('sync.parsing'); hint.className = 'sync-hint'; }
      const text = await file.text();
      if (!global.ICS) throw new Error(T('sync.noIcs'));
      const today = C.dateKey();
      const fromDay = C.addDays(today, -30);
      const toDay = C.addDays(today, 365);
      pendingICS = global.ICS.parse(text, { fromDay: fromDay, toDay: toDay, maxPerRule: 400 });
      renderICSPreview();
    } catch (e) {
      pendingICS = [];
      if (hint) { hint.textContent = T('sync.parseFail') + e.message; hint.className = 'sync-hint err'; }
    }
  }

  function renderICSPreview() {
    const box = $('#icsPreview');
    if (!box) return;
    if (!pendingICS.length) {
      box.innerHTML = '<p class="muted small">' + T('sync.noEvents') + '</p>';
      return;
    }
    const meId = state.me && state.me.id;
    // 以来源 UID 生成稳定 id，重复同步覆盖同一条，不产生重复日程
    const rows = pendingICS.slice(0, 30).map(function (it) {
      const sDay = C.dateKey(it.start_at), eDay = C.dateKey(it.end_at);
      const when = it.allDay
        ? C.fmtDay(sDay) + ' ' + T('view.allDay')
        : (sDay === eDay
          ? C.fmtDay(sDay) + ' ' + C.fmtTime(it.start_at) + '–' + C.fmtTime(it.end_at)
          : C.fmtDay(sDay) + ' ' + C.fmtTime(it.start_at) + ' → ' + C.fmtDay(eDay) + ' ' + C.fmtTime(it.end_at));
      return '<div class="ics-row"><span class="ics-when">' + esc(when) + '</span>' +
        '<b>' + esc(it.title) + '</b>' +
        (it.location ? ' <span class="muted">📍' + esc(it.location) + '</span>' : '') + '</div>';
    }).join('');
    box.innerHTML =
      '<div class="ics-summary">' + T('sync.summaryFound', { n: pendingICS.length }) +
      (pendingICS.length > 30 ? T('sync.showTop') : '') + T('sync.summary') + '</div>' +
      '<div class="ics-list">' + rows + '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn ghost" id="icsCancel">' + T('ed.cancel') + '</button>' +
      '<button class="btn primary" id="icsDoImport">' + T('sync.confirm', { n: pendingICS.length }) + '</button></div>';

    $('#icsCancel').onclick = function () { pendingICS = []; box.innerHTML = ''; };
    $('#icsDoImport').onclick = async function () {
      const btn = this;
      btn.disabled = true; btn.textContent = T('sync.importing');
      try {
        const r = await S.importEvents(buildImportedItems(pendingICS));
        closeModal();
        toast(T('sync.done', { a: r.added, u: r.updated }));
        pendingICS = [];
        await refresh();
      } catch (e) {
        btn.disabled = false; btn.textContent = T('sync.confirm', { n: pendingICS.length });
        toast(T('sync.fail') + e.message, 'warn');
      }
    };
  }

  function closeModal() { $('#modal').innerHTML = ''; }

  /* ================= CalDAV 同步（服务端代理，密码不落盘） ================= */
  const DAV_KEY = 'team_calendar_dav_sources_v1';
  const DAV_STATUS_KEY = 'team_calendar_dav_status_v1';
  const DAV_CLOUD_ID = 'dav_cloud';

  /** 同步状态：最后一次尝试的结果，设置面板会显示，避免「静默失败」 */
  function davStatus() {
    try { const v = JSON.parse(localStorage.getItem(DAV_STATUS_KEY) || '{}'); return v || {}; } catch (e) { return {}; }
  }
  function davSetStatus(patch) {
    const s = Object.assign({ lastTry: '', ok: null, msg: '' }, davStatus(), patch);
    try { localStorage.setItem(DAV_STATUS_KEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }
  /** 把主源写入云端账号，实现「同一账号多端一致」 */
  async function davPushToCloud(src) {
    if (!src) return;
    try {
      const patch = {
        dav_url: src.url || '', dav_user: src.user || '',
        dav_calendar: src.calendarPath || '', dav_label: src.label || '',
        dav_auto: !!src.auto, dav_last: src.lastSync || ''
      };
      // 密码只在有值时写，避免任何一次误操作把云端已存的密码清空
      if (src.pass) patch.dav_pass = src.pass;
      await S.updateMyProfile(patch);
    } catch (e) { /* 表结构未升级时忽略，仍用本地配置 */ }
  }
  /** 登录后从云端拉取主源，覆盖本地缓存（多端一致的关键） */
  async function loadDavFromCloud() {
    const p = await S.getDavProfile();
    if (!p) return null;
    const src = {
      id: DAV_CLOUD_ID, cloud: true, label: p.dav_label || 'CalDAV',
      url: p.dav_url, user: p.dav_user || '', pass: p.dav_pass || '',
      calendarPath: p.dav_calendar || '', auto: !!p.dav_auto,
      remember: !!p.dav_pass, lastSync: p.dav_last || ''
    };
    const list = davSources().filter(x => x.id !== DAV_CLOUD_ID);
    list.unshift(src);
    davSaveSources(list);
    return src;
  }

  function davSources() {
    try {
      const v = JSON.parse(localStorage.getItem(DAV_KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function davSaveSources(list) {
    try { localStorage.setItem(DAV_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function davUpsertSource(src) {
    // 同一个服务器+日历视为同一个源；新增/修改的连接统一作为「云端主源」，
    // 这样同一账号的其它设备登录后能直接取到并自动同步。
    const list = davSources().filter(x => x.id !== DAV_CLOUD_ID);
    const i = list.findIndex(x => x.url === src.url && x.calendarPath === src.calendarPath);
    const item = Object.assign({}, src, { cloud: true, id: DAV_CLOUD_ID });
    if (i >= 0) list[i] = item; else list.unshift(item);
    davSaveSources(list);
    davPushToCloud(item);
  }
  async function davCall(action, payload) {
    const resp = await fetch('/api/caldav', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action: action }, payload))
    });
    const text = await resp.text();
    let j = {};
    try { j = JSON.parse(text); } catch (e) {}
    if (!resp.ok) {
      const msg = j.message || ('HTTP ' + resp.status);
      if (j.error === 'auth') throw new Error(msg + '（' + T('sync.dav.authTip') + '）');
      if (!j.message) throw new Error(T('sync.dav.altTip'));
      throw new Error(msg);
    }
    return j;
  }
  /** 地址补全协议头：用户只填域名时自动用 https:// */
  function davNormalizeUrl(raw) {
    let u = (raw || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u.replace(/\/+$/, '/');
  }
  /** 把解析出的日程转换成可写入的事件对象（按来源 UID 生成稳定 id） */
  function buildImportedItems(list) {
    const meId = state.me && state.me.id;
    const shortHash = function (str) {
      let h = 5381;
      for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
      return h.toString(36);
    };
    const makeId = function (uid) {
      const raw = 'sync_' + uid.replace(/[^A-Za-z0-9_-]/g, '_');
      return raw.length <= 64 ? raw : ('sync_' + shortHash(uid) + '_' + raw.slice(-16));
    };
    return (list || []).map(function (it) {
      const id = makeId(it.uid);
      const note = T('sync.notePrefix') + ' ' + (it.description ? T('sync.noteOriginal') + it.description : '') +
        '\n' + T('sync.noteUid') + it.uid;
      return {
        id: id, owner_id: meId, title: it.title,
        start_at: it.start_at, end_at: it.end_at, all_day: it.allDay,
        location_text: it.location || '', status: 'busy',
        visibility: 'private', note: note, version: 1,
        created_at: new Date().toISOString()
      };
    });
  }
  /** 解析 ICS 文本为日程数组（按近 30 天 ~ 未来 1 年过滤） */
  function parseIcsText(text) {
    if (!global.ICS) throw new Error(T('sync.noIcs'));
    const today = C.dateKey();
    return global.ICS.parse(text || '', {
      fromDay: C.addDays(today, -30), toDay: C.addDays(today, 365), maxPerRule: 400
    });
  }
  function bindDavSources() {
    const saveToggle = function (id, key, val) {
      davSaveSources(davSources().map(x => x.id === id ? Object.assign({}, x, { [key]: val }) : x));
      const box = $('#davSources');
      if (box) box.innerHTML = davSourcesHtml();
      bindDavSources();
    };
    $$('[data-auto]').forEach(cb => cb.onchange = () => {
      const src = davSources().find(x => x.id === cb.dataset.auto);
      if (cb.checked && src && !src.remember) {
        toast(T('user.syncAutoNeedPass'), 'warn');
        cb.checked = false;
        return;
      }
      saveToggle(cb.dataset.auto, 'auto', cb.checked);
      const upd = davSources().find(x => x.id === cb.dataset.auto);
      if (upd && (upd.cloud || upd.id === DAV_CLOUD_ID)) davPushToCloud(upd);
      toast(cb.checked ? T('user.syncAutoOn') : T('user.syncAuto'));
    });
    $$('[data-remember]').forEach(cb => cb.onchange = () => {
      const src = davSources().find(x => x.id === cb.dataset.remember);
      const pwd = ($('#davResyncPass') && $('#davResyncPass').value) || '';
      if (cb.checked && !pwd) {
        toast(T('user.syncPass'), 'warn');
        cb.checked = false;
        return;
      }
      saveToggle(cb.dataset.remember, 'remember', cb.checked);
      if (cb.checked && pwd) {
        // 记住密码：主源同时存到云端账号（同一账号的其它设备可直接用）
        const updated = davSources().map(x => x.id === cb.dataset.remember ? Object.assign({}, x, { pass: pwd }) : x);
        davSaveSources(updated);
        const box = $('#davSources');
        if (box) box.innerHTML = davSourcesHtml();
        bindDavSources();
        const target = updated.find(x => x.id === cb.dataset.remember);
        if (target && (target.cloud || target.id === DAV_CLOUD_ID)) davPushToCloud(target);
      }
    });
    $$('[data-delsrc]').forEach(b => b.onclick = () => {
      davSaveSources(davSources().filter(x => x.id !== b.dataset.delsrc));
      const box = $('#davSources');
      if (box) box.innerHTML = davSourcesHtml();
      bindDavSources();
    });
    $$('[data-resync]').forEach(b => b.onclick = async () => {
      const src = davSources().find(x => x.id === b.dataset.resync);
      if (!src) return;
      const pass = ($('#davResyncPass') && $('#davResyncPass').value) || src.pass || '';
      if (!pass) return toast(T('user.syncPass'), 'warn');
      const btn = b;
      btn.disabled = true;
      try {
        const r = await davCall('fetch', { url: src.url, calendarPath: src.calendarPath, user: src.user, pass: pass });
        const items = parseIcsText(r.ics);
        const res = await S.importEvents(buildImportedItems(items));
        src.lastSync = new Date().toLocaleString();
        davSaveSources(davSources().map(x => x.id === src.id ? src : x));
        davSetStatus({ lastTry: new Date().toLocaleString(), ok: true, msg: '' });
        if (src.cloud || src.id === DAV_CLOUD_ID) davPushToCloud(src);
        toast(T('user.syncDone', { a: res.added, u: res.updated }));
        const box = $('#davSources');
        if (box) box.innerHTML = davSourcesHtml();
        bindDavSources();
        await refresh();
      } catch (e) {
        davSetStatus({ lastTry: new Date().toLocaleString(), ok: false, msg: e.message });
        toast(T('user.syncFail', { msg: e.message }), 'warn');
      } finally {
        btn.disabled = false;
      }
    });
  }
  /** 自动同步：对开启自动且已记住密码的源拉取并增量导入 */
  async function davAutoSync(silent) {
    const all = davSources().filter(x => x.auto);
    const list = all.filter(x => x.remember && x.pass && x.calendarPath);
    if (all.length && !list.length) {
      // 开了自动同步却没有凭据 —— 明确提示，别静默跳过
      davSetStatus({ lastTry: new Date().toLocaleString(), ok: false, msg: T('user.syncNeedCred') });
      if (!silent) toast(T('user.syncNeedCred'), 'warn');
      return;
    }
    if (!list.length) return;
    let lastErr = null, done = 0, added = 0, updated = 0;
    for (const src of list) {
      try {
        const r = await davCall('fetch', { url: src.url, calendarPath: src.calendarPath, user: src.user, pass: src.pass });
        const items = parseIcsText(r.ics);
        const res = await S.importEvents(buildImportedItems(items));
        src.lastSync = new Date().toLocaleString();
        added += res.added; updated += res.updated; done++;
        davSaveSources(davSources().map(x => x.id === src.id ? src : x));
        if (src.cloud || src.id === DAV_CLOUD_ID) davPushToCloud(src);
        if (res.added || res.updated) toast(T('user.syncAutoDone', { a: res.added, u: res.updated }));
        await refresh();
      } catch (e) {
        lastErr = e.message;
        // 失败必须让人看见：静默失败会让用户误以为「同步过了」
        davSetStatus({ lastTry: new Date().toLocaleString(), ok: false, msg: e.message });
        toast(T('user.syncAutoErr', { msg: e.message }), 'warn');
      }
    }
    if (done) davSetStatus({ lastTry: new Date().toLocaleString(), ok: true, msg: '' });
    return { added: added, updated: updated, err: lastErr };
  }
  /** 启动定时自动同步：页面打开 20 秒后先同步一次，之后每 5 分钟 */
  function startDavAutoSync() {
    setTimeout(async function () {
      try { await loadDavFromCloud(); } catch (e) {}
      davAutoSync(true);
    }, 15000);
    setInterval(function () { davAutoSync(true); }, 5 * 60 * 1000);
  }
  function davStatusHtml() {
    const st = davStatus();
    if (!st.lastTry) return '';
    return '<div class="dav-status ' + (st.ok === false ? 'err' : 'ok') + '">' +
      (st.ok === false ? T('user.syncLastFail', { msg: st.msg || '' }) : T('user.syncLastOk', { time: st.lastTry })) + '</div>';
  }
  function davSourcesHtml() {
    const list = davSources();
    if (!list.length) return '<p class="muted small">' + T('user.syncNone') + '</p>';
    return list.map(s => '<div class="dav-src"><div>' +
      '<b>' + esc(s.label || s.url) + '</b>' +
      '<div class="muted small">' + esc(s.user ? s.user + ' · ' : '') + esc(s.url) + '</div>' +
      (s.lastSync ? '<div class="muted small">' + T('user.syncLast') + ' ' + esc(s.lastSync) + '</div>' : '') +
      '<div class="dav-src-toggles">' +
      '<label class="dav-toggle"><input type="checkbox" data-auto="' + esc(s.id) + '"' + (s.auto ? ' checked' : '') + '>' + T('user.syncAuto') + '</label>' +
      '<label class="dav-toggle"><input type="checkbox" data-remember="' + esc(s.id) + '"' + (s.remember ? ' checked' : '') + '>' + T('user.syncRemember') + '</label>' +
      '</div>' +
      '</div><span class="dav-src-ops">' +
      '<button class="btn tiny" data-resync="' + esc(s.id) + '">' + T('user.syncResync') + '</button>' +
      '<button class="btn tiny danger" data-delsrc="' + esc(s.id) + '">' + T('user.syncRemove') + '</button>' +
      '</span></div>').join('');
  }

  // 各设备/日历类型的同步指引配置：mode=link 走订阅链接，mode=file 走上传文件
  function syncGuides() { return {
    iphone: {
      title: T('sync.g.iphone'), icon: '🍎', mode: 'link',
      placeholder: T('sync.p.iphone'),
      steps: [T('sync.s.iphone.1'), T('sync.s.iphone.2'), T('sync.s.iphone.3')],
      tip: T('sync.t.iphone')
    },
    android: {
      title: T('sync.g.android'), icon: '🤖', mode: 'file',
      steps: [T('sync.s.android.1'), T('sync.s.android.2'), T('sync.s.android.3')],
      tip: T('sync.t.android')
    },
    other: {
      title: T('sync.g.other'), icon: '🌐', mode: 'link',
      placeholder: T('sync.p.other'),
      steps: [T('sync.s.other.1'), T('sync.s.other.2'), T('sync.s.other.3')],
      tip: T('sync.t.other')
    },
    outlook: {
      title: T('sync.g.outlook'), icon: '📧', mode: 'link',
      placeholder: T('sync.p.outlook'),
      steps: [T('sync.s.outlook.1'), T('sync.s.outlook.2'), T('sync.s.outlook.3')],
      tip: T('sync.t.outlook')
    },
    apple: {
      title: T('sync.g.apple'), icon: '💻', mode: 'link',
      placeholder: T('sync.p.apple'),
      steps: [T('sync.s.apple.1'), T('sync.s.apple.2'), T('sync.s.apple.3')],
      tip: T('sync.t.apple')
    },
    file: {
      title: T('sync.g.file'), icon: '📎', mode: 'file',
      steps: [T('sync.s.file.1'), T('sync.s.file.2'), T('sync.s.file.3')],
      tip: T('sync.t.file')
    },
    dav: {
      title: T('sync.g.dav'), icon: '🔗', mode: 'dav',
      tip: T('sync.t.dav')
    }
  }; }

  /** 第一级：选择日历类型 */
  function openPhoneSync() {
    const guides = syncGuides();
    const cards = Object.keys(guides).map(function (k) {
      const g = guides[k];
      return '<button class="sync-type" data-guide="' + k + '">' +
        '<span class="sync-type-icon">' + g.icon + '</span>' +
        '<span class="sync-type-name">' + esc(g.title) + '</span>' +
        '<span class="sync-type-sub">' + T(g.mode === 'link' ? 'sync.mode.link' : g.mode === 'dav' ? 'sync.mode.dav' : 'sync.mode.file') + '</span>' +
        '</button>';
    }).join('');
    $('#modal').innerHTML =
      '<div class="modal-mask" id="mask"></div><div class="modal">' +
      '<div class="modal-head"><h3>' + T('sync.title') + '</h3><button class="x" id="closeModal">×</button></div>' +
      '<div class="sync-intro"><p>' + T('sync.intro') + '</p></div>' +
      '<div class="sync-type-grid">' + cards + '</div>' +
      '<p class="muted small" style="margin-top:12px">' + T('sync.foot') + '</p>' +
      '</div>';
    $('#closeModal').onclick = closeModal;
    $('#mask').onclick = closeModal;
    $$('[data-guide]').forEach(function (b) {
      b.onclick = function () { openSyncGuide(b.dataset.guide); };
    });
  }

  /** 第二级：某类型的详细指引 + 链接/文件输入 */
  function openSyncGuide(key) {
    const g = syncGuides()[key];
    if (!g) return;
    const steps = (g.steps || []).map(function (s, i) {
      return '<li><span class="step-n">' + (i + 1) + '</span>' + esc(s) + '</li>';
    }).join('');
    let inputPane;
    if (g.mode === 'link') {
      inputPane = '<label style="display:block;margin:14px 0 6px;font-size:13px;font-weight:600">' + T('sync.paste') + '</label>' +
        '<input id="icsUrl" class="inp" placeholder="' + esc(g.placeholder) + '">' +
        '<p class="muted small" style="margin-top:6px">' + esc(g.tip) + '</p>' +
        '<div class="reg-actions"><button class="btn primary" id="btnFetchUrl">' + T('sync.fetch') + '</button></div>';
    } else if (g.mode === 'dav') {
      inputPane =
        '<label class="dav-field">' + T('sync.dav.url') + '<input id="davUrl" class="inp" placeholder="' + T('sync.dav.urlPh') + '"></label>' +
        '<label class="dav-field">' + T('sync.dav.user') + '<input id="davUser" class="inp" placeholder="name@company.com"></label>' +
        '<label class="dav-field">' + T('sync.dav.pass') + '<input id="davPass" type="password" class="inp"></label>' +
        '<label class="dav-field">' + T('sync.dav.path') + '<input id="davPath" class="inp" placeholder="' + T('sync.dav.pathPh') + '"></label>' +
        '<p class="muted small">' + T('sync.dav.hint') + '</p>' +
        '<p class="muted small">' + T('sync.dav.altTip') + '</p>' +
        '<div class="reg-actions"><button class="btn primary" id="btnDavDiscover">' + T('sync.dav.discover') + '</button></div>' +
        '<div id="davCals"></div>' +
        '<p class="muted small" style="margin-top:6px">' + esc(g.tip) + '</p>';
    } else {
      inputPane = '<label style="display:block;margin:14px 0 6px;font-size:13px;font-weight:600">' + T('sync.chooseFile') + '</label>' +
        '<label class="upload-box" id="uploadBox">' +
        '<input type="file" id="icsFile" accept=".ics,text/calendar" hidden>' +
        '<span class="upload-icon">📅</span><span>' + T('sync.clickFile') + '</span></label>' +
        '<p class="muted small" style="margin-top:6px">' + esc(g.tip) + '</p>';
    }

    $('#modal').innerHTML =
      '<div class="modal-mask" id="mask"></div><div class="modal">' +
      '<div class="modal-head"><h3>' + g.icon + ' ' + esc(g.title) + '</h3><button class="x" id="closeModal">×</button></div>' +
      '<button class="sync-back" id="syncBack">' + T('sync.back') + '</button>' +
      (g.mode === 'dav' ? '' : '<div class="link-guide"><b>' + T('sync.stepTitle') + '</b><ol class="sync-steps">' + steps + '</ol></div>') +
      inputPane +
      '<div id="syncHint" class="sync-hint"></div>' +
      '<div id="icsPreview"></div>' +
      '</div>';

    $('#closeModal').onclick = closeModal;
    $('#mask').onclick = closeModal;
    $('#syncBack').onclick = function () { pendingICS = []; openPhoneSync(); };
    if (g.mode === 'file') {
      $('#icsFile').onchange = function (e) { onICSFile(e.target.files[0]); };
    } else if (g.mode === 'dav') {
      $('#btnDavDiscover').onclick = async function () {
        const btn = this;
        const url = davNormalizeUrl($('#davUrl').value);
        const user = ($('#davUser').value || '').trim();
        const pass = $('#davPass').value || '';
        if (!url) return toast(T('sync.dav.url'), 'warn');
        $('#davUrl').value = url;   // 回填补全后的地址
        btn.disabled = true; btn.textContent = T('sync.fetching');
        const hint = $('#syncHint');
        hint.textContent = T('sync.dav.discovering'); hint.className = 'sync-hint';
        try {
          const j = await davCall('discover', { url: url, user: user, pass: pass });
          const cals = j.calendars || [];
          const diagHtml = (j.diag && j.diag.length)
            ? '<div class="dav-diag"><b>' + T('sync.dav.diag') + '</b>' +
              j.diag.map(d => '<div>' + esc(T('sync.dav.diagItem', { url: d.url, status: d.status + (d.note ? ' (' + d.note + ')' : '') })) + '</div>').join('') + '</div>'
            : '';
          if (!cals.length) {
            hint.textContent = T('sync.dav.diagHint'); hint.className = 'sync-hint err';
            $('#davCals').innerHTML = diagHtml;
            return;
          }
          hint.textContent = T('sync.dav.connected', { n: cals.length }); hint.className = 'sync-hint';
          $('#davCals').innerHTML =
            '<div class="dav-list"><b>' + T('sync.dav.pick') + '</b>' +
            cals.map((c, i) => '<label class="dav-item"><input type="radio" name="davCal" value="' + esc(c.path) + '"' + (i === 0 ? ' checked' : '') + '>' +
              '<span class="dav-item-name">' + esc(c.name || c.path) + '</span>' +
              '<span class="muted small">' + esc(c.path) + '</span></label>').join('') +
            '</div><div class="reg-actions"><button class="btn primary" id="btnDavFetch">' + T('sync.dav.fetch') + '</button></div>' + diagHtml;
          $('#btnDavFetch').onclick = async function () {
            const fb = this;
            const manual = ($('#davPath').value || '').trim();
            const picked = document.querySelector('input[name="davCal"]:checked');
            if (!manual && !picked) return toast(T('sync.dav.pick'), 'warn');
            fb.disabled = true; fb.textContent = T('sync.fetching');
            hint.textContent = T('sync.reading'); hint.className = 'sync-hint';
            try {
              const r = await davCall('fetch', { url: url, calendarPath: manual || picked.value, user: user, pass: pass });
              pendingICS = parseIcsText(r.ics);
              hint.textContent = pendingICS.length ? T('sync.readOk', { n: pendingICS.length }) : T('sync.readEmpty');
              hint.className = 'sync-hint';
              const usedPath = manual || picked.value;
              const cal = cals.find(c => c.path === picked.value);
              davUpsertSource({
                id: 'dav_' + Date.now().toString(36),
                label: (cal && cal.name) || url,
                url: url, user: user, pass: pass,          // ← 必须带上密码，否则自动同步拿不到凭据
                calendarPath: usedPath, lastSync: '', remember: true
              });
              toast(T('sync.dav.saved'));
              renderICSPreview();
            } catch (e) {
              pendingICS = [];
              hint.textContent = T('sync.readError') + e.message; hint.className = 'sync-hint err';
            } finally {
              fb.disabled = false; fb.textContent = T('sync.dav.fetch');
            }
          };
        } catch (e) {
          hint.textContent = T('sync.readError') + e.message; hint.className = 'sync-hint err';
        } finally {
          btn.disabled = false; btn.textContent = T('sync.dav.discover');
        }
      };
    } else {
      $('#btnFetchUrl').onclick = async function () {
        const url = ($('#icsUrl').value || '').trim();
        if (!url) return toast(T('sync.needUrl'), 'warn');
        const btn = this;
        btn.disabled = true; btn.textContent = T('sync.fetching');
        const hint = $('#syncHint');
        hint.textContent = T('sync.reading'); hint.className = 'sync-hint';
        try {
          const resp = await fetch('/api/ics-fetch?url=' + encodeURIComponent(url));
          const text = await resp.text();
          if (!resp.ok) {
            let msg = T('sync.readFail', { n: resp.status });
            try { const j = JSON.parse(text); msg = j.message || msg; } catch (e) {}
            throw new Error(msg);
          }
          if (!global.ICS) throw new Error(T('sync.noIcs'));
          const today = C.dateKey();
          pendingICS = global.ICS.parse(text, {
            fromDay: C.addDays(today, -30), toDay: C.addDays(today, 365), maxPerRule: 400
          });
          hint.textContent = pendingICS.length ? T('sync.readOk', { n: pendingICS.length }) : T('sync.readEmpty');
          hint.className = 'sync-hint';
          renderICSPreview();
        } catch (e) {
          pendingICS = [];
          hint.textContent = T('sync.readError') + e.message; hint.className = 'sync-hint err';
        } finally {
          btn.disabled = false; btn.textContent = T('sync.fetch');
        }
      };
    }
  }

  /** 通用周视图：7 列时间轴，同一格可显示多人的日程
   *  事件块高度 = 实际时长（占满对应的小时行），同格并发事件自动分列不重叠 */
  function calWeekHtml(items, anchor) {
    const days = C.weekDays(anchor);
    let grid = '<div class="week-header"><div class="wk-label"></div>' + days.map(d =>
      '<div class="wk-day ' + (d === C.dateKey() ? 'today' : '') + '">' + C.fmtDay(d) + '<div class="wk-wd">' + C.weekdayShort(d) + '</div></div>'
    ).join('') + '</div>';
    const ws = 6 * 60, we = 23 * 60; // 时间轴刻度 06:00–22:00（含 22:00 整点行）
    // 每天：计算可见事件的起止行 + 并发分列
    const perDay = days.map(d => {
      const list = items.filter(it => it.day === d && it.startMin < we && it.endMin > ws)
        .map(it => ({
          it: it,
          rowStart: (Math.max(it.startMin, ws) - ws) / 60,
          rowEnd: (Math.min(it.endMin, we) - ws) / 60
        }))
        .filter(x => x.rowEnd > x.rowStart)
        .sort((a, b) => a.rowStart - b.rowStart);
      const laneEnds = [];
      list.forEach(x => {
        let lane = 0;
        while (laneEnds[lane] !== undefined && laneEnds[lane] > x.rowStart) lane++;
        laneEnds[lane] = x.rowEnd;
        x.lane = lane;
      });
      return { day: d, list: list, lanes: Math.max(1, laneEnds.length) };
    });
    for (let m = ws; m < we; m += 60) {
      const rowIdx = (m - ws) / 60;
      grid += '<div class="week-row"><div class="wk-time">' + C.minToHHMM(m) + '</div>';
      perDay.forEach(info => {
        // 只在该事件起始行渲染一次，高度向下撑开
        const cell = info.list.filter(x => x.rowStart === rowIdx);
        grid += '<div class="wk-cell" data-day="' + info.day + '" data-min="' + m + '">' +
          cell.map(x => {
            const it = x.it;
            const h = Math.max(1, (x.rowEnd - x.rowStart)) * 46 - 4;
            return '<div class="wk-ev" data-eid="' + it.eid + '" style="background:' + it.color +
              ';--lane:' + x.lane + ';--lanes:' + info.lanes + ';height:' + h + 'px" title="' +
              esc(it.short + ' · ' + it.title + ' ' + it.time + (it.crossDay ? ' · ' + T('view.to') + ' ' + C.fmtDay(it.endDay) : '')) + '">' +
              '<span class="who">' + esc(it.short) + '</span>' + esc(it.title) + (it.isCont ? ' ' + T('view.cont') : '') + '</div>';
          }).join('') + '</div>';
      });
      grid += '</div>';
    }
    return '<div class="week-wrap">' + grid + '</div>';
  }

  /** 通用日视图：单日时间轴，同一格可显示多人的日程
   *  事件块高度 = 实际时长（占满对应的小时行），并发事件自动分列 */
  function calDayHtml(items, day) {
    const ws = 6 * 60, we = 23 * 60; // 时间轴刻度 06:00–22:00（含 22:00 整点行）
    const list = items.filter(it => it.day === day && it.startMin < we && it.endMin > ws)
      .map(it => ({
        it: it,
        rowStart: (Math.max(it.startMin, ws) - ws) / 60,
        rowEnd: (Math.min(it.endMin, we) - ws) / 60
      }))
      .filter(x => x.rowEnd > x.rowStart)
      .sort((a, b) => a.rowStart - b.rowStart);
    const laneEnds = [];
    list.forEach(x => {
      let lane = 0;
      while (laneEnds[lane] !== undefined && laneEnds[lane] > x.rowStart) lane++;
      laneEnds[lane] = x.rowEnd;
      x.lane = lane;
    });
    const lanes = Math.max(1, laneEnds.length);
    let grid = '';
    for (let m = ws; m < we; m += 60) {
      const rowIdx = (m - ws) / 60;
      const cell = list.filter(x => x.rowStart === rowIdx);
      grid += '<div class="cd-row"><div class="cd-time">' + C.minToHHMM(m) + '</div>' +
        '<div class="cd-cell" data-day="' + day + '" data-min="' + m + '">' +
        cell.map(x => {
          const it = x.it;
          const h = Math.max(1, (x.rowEnd - x.rowStart)) * 50 - 6;
          return '<div class="cd-ev" data-eid="' + it.eid + '" style="border-left-color:' + it.color +
            ';--lane:' + x.lane + ';--lanes:' + lanes + ';height:' + h + 'px">' +
            '<span class="who" style="color:' + it.color + '">' + esc(it.short) + '</span> <b>' + esc(it.title) + (it.isCont ? ' ' + T('view.cont') : '') + '</b>' +
            ' <span class="muted">' + it.time + '</span>' +
            (it.loc ? ' <span style="color:#0ea5e9">📍' + esc(it.loc) + '</span>' : '') + '</div>';
        }).join('') +
        '</div></div>';
    }
    return '<div class="cal-day">' + grid + '</div>';
  }

  /** 通用月视图：iPhone 日历风格 6×7 网格
   *  每格：日期数字（今天红色圆形）+ 农历/节日/节气 + 多条彩色日程 + 更多提示
   *  周日起始，周末日期与星期头用红色/灰色区分，与 iPhone 自带日历一致 */
  function calMonthHtml(items, anchor, options) {
    const cells = C.monthMatrix(anchor);
    const limit = options && options.limit ? options.limit : 4;
    const today = C.dateKey();
    const wds = [0, 1, 2, 3, 4, 5, 6].map(i => T('view.wd.' + i));
    let grid = '<div class="cm-weekdays">' + wds.map((w, i) =>
      '<div class="' + (i === 0 ? 'sun' : i === 6 ? 'sat' : '') + '">' + w + '</div>').join('') + '</div><div class="cm-grid">';
    cells.forEach(c => {
      const [yy, mm, dd] = c.key.split('-').map(Number);
      const wd = new Date(yy, mm - 1, dd).getDay();
      const wk = wd === 0 ? 'sun' : wd === 6 ? 'sat' : '';
      const evs = items.filter(it => it.day === c.key);
      const lunar = C.lunarLabel ? C.lunarLabel(c.key) : '';
      grid += '<div class="cm-cell ' + (c.inMonth ? '' : 'out') + ' ' + (c.key === today ? 'today' : '') + ' ' + wk + '" data-day="' + c.key + '">' +
        '<div class="cm-dayhead">' +
          '<span class="cm-num">' + c.day + '</span>' +
          (lunar ? '<span class="cm-lunar">' + esc(lunar) + '</span>' : '') +
        '</div>' +
        '<div class="cm-evs">' +
        evs.slice(0, limit).map(it =>
          '<div class="cm-ev" data-eid="' + it.eid + '" style="--ev:' + it.color + '" title="' + esc(it.short + ' · ' + it.title + ' ' + it.time + (it.loc ? ' · ' + it.loc : '') + (it.crossDay ? ' · ' + T('view.to') + ' ' + C.fmtDay(it.endDay) : '')) + '">' +
            '<span class="cm-ev-bar"></span><span class="who">' + esc(it.short) + '</span><span class="cm-ev-title">' + esc(it.title) + (it.isCont ? ' ' + T('view.cont') : '') + '</span>' +
          '</div>').join('') +
        (evs.length > limit ? '<div class="cm-more">' + T('view.more', { n: evs.length - limit }) + '</div>' : '') +
        '</div></div>';
    });
    grid += '</div>';
    return grid;
  }

  /* ================= 编辑器弹窗 ================= */
  /** 多人视图里查看他人日程：只读，不允许改动别人的数据 */
  function openDetail(e) {
    const color = personColor(e.owner_id);
    const sDay = C.dateKey(e.start_at), eDay = C.dateKey(e.end_at);
    const cross = sDay !== eDay;
    const allDay = e.all_day || (C.minutesOfDay(e.start_at) === 0 && C.minutesOfDay(e.end_at) >= 1439);
    let when;
    if (allDay) {
      when = cross
        ? C.fmtDay(sDay) + ' ' + T('view.to') + ' ' + C.fmtDay(eDay)
        : C.fmtDay(sDay) + ' ' + C.weekdayCN(sDay) + ' ' + T('dt.allDay');
    } else if (cross) {
      when = C.fmtDay(sDay) + ' ' + C.fmtTime(e.start_at) + ' → ' + C.fmtDay(eDay) + ' ' + C.fmtTime(e.end_at);
    } else {
      when = C.fmtDay(sDay) + ' ' + C.weekdayCN(sDay) + ' ' + C.fmtTime(e.start_at) + ' – ' + C.fmtTime(e.end_at);
    }
    $('#modal').innerHTML =
      '<div class="modal-mask" id="mask"></div><div class="modal">' +
      '<div class="modal-head"><h3>' + esc(e.title) + '</h3><button class="x" id="closeDetail">×</button></div>' +
      '<div class="detail">' +
      '<div><span class="detail-k">' + T('dt.member') + '</span><span class="dot" style="background:' + color + '"></span>' + esc(shortName(e.owner_id)) + '</div>' +
      '<div><span class="detail-k">' + T('dt.time') + '</span>' + when + '</div>' +
      '<div><span class="detail-k">' + T('dt.status') + '</span>' + esc(C.STATUS[e.status] || e.status) + '</div>' +
      '<div><span class="detail-k">' + T('dt.loc') + '</span>' + esc(e.location_text || '—') + '</div>' +
      (e.note ? '<div><span class="detail-k">' + T('dt.note') + '</span>' + esc(e.note) + '</div>' : '') +
      '</div><div class="modal-foot"><button class="btn" id="closeDetail2">' + T('dt.close') + '</button></div></div>';
    const close = () => { $('#modal').innerHTML = ''; };
    $('#closeDetail').onclick = close; $('#closeDetail2').onclick = close; $('#mask').onclick = close;
  }

  function openEditor(event, day, minHint) {
    state.editingId = event ? event.id : null;
    const d = event ? C.dateKey(event.start_at) : day;
    const dEnd = event ? C.dateKey(event.end_at) : d;   // 结束日期：默认与开始日期同一天
    const sMin = event ? (event.all_day ? 540 : C.minutesOfDay(event.start_at)) : (minHint != null ? minHint : 540);
    const eMin = event ? (event.all_day ? 1080 : C.minutesOfDay(event.end_at)) : sMin + 60;
    const mins = Array.from({ length: 48 }, (_, i) => i * 30);
    const opt = sel => mins.map(m => '<option value="' + m + '"' + (m === sel ? ' selected' : '') + '>' + C.minToHHMM(m) + '</option>').join('');

    const isSynced = event && /^\[(手机日历同步|Đồng bộ lịch điện thoại)\]/.test(event.note || '');
    $('#modal').innerHTML =
      '<div class="modal-mask" id="mask"></div><div class="modal">' +
      '<div class="modal-head"><h3>' + (event ? T('ed.edit') : T('ed.new')) +
      (isSynced ? ' <span class="sync-badge">📱 ' + T('ed.synced').replace('📱 ', '') + '</span>' : '') +
      '</h3><button class="x" id="closeModal">×</button></div>' +
      (isSynced ? '<p class="sync-note">' + T('ed.syncedNote') + '</p>' : '') +
      '<div class="form">' +
      '<label>' + T('ed.title') + '<input id="fTitle" class="inp" value="' + esc(event ? event.title : '') + '" placeholder="' + T('ed.titlePh') + '"></label>' +
      '<label class="row2"><span>' + T('ed.date') + '<input id="fDate" type="date" class="inp" value="' + d + '"></span>' +
      '<span>' + T('ed.endDate') + '<input id="fEndDate" type="date" class="inp" value="' + dEnd + '"></span></label>' +
      '<label class="row2"><span>' + T('ed.start') + '<select id="fStart" class="sel">' + opt(sMin) + '</select></span><span>' + T('ed.end') + '<select id="fEnd" class="sel">' + opt(eMin) + '</select></span></label>' +
      '<label class="check"><input type="checkbox" id="fAllDay"' + (event && event.all_day ? ' checked' : '') + '> ' + T('view.allDay') + '</label>' +
      '<label>' + T('ed.status') + '<select id="fStatus" class="sel">' + Object.keys(C.STATUS).map(k => '<option value="' + k + '"' + (event && event.status === k ? ' selected' : '') + '>' + C.STATUS[k] + '</option>').join('') + '</select></label>' +
      '<label>' + T('ed.loc') + '<input id="fLoc" class="inp" value="' + esc(event ? event.location_text : '') + '" placeholder="' + T('ed.locPh') + '"></label>' +
      '<label>' + T('ed.vis') + '<select id="fVis" class="sel">' + Object.keys(C.VISIBILITY).map(k => '<option value="' + k + '"' + (event && event.visibility === k ? ' selected' : '') + '>' + C.VISIBILITY[k] + '</option>').join('') + '</select></label>' +
      '<label>' + T('ed.note') + '<textarea id="fNote" class="inp" rows="2" placeholder="' + T('ed.optional') + '">' + esc(event ? event.note : '') + '</textarea></label>' +
      '</div>' +
      '<div class="modal-foot">' + (event ? '<button class="btn danger" id="delEvent">' + T('ed.delete') + '</button>' : '') +
      '<button class="btn ghost" id="cancelEvent">' + T('ed.cancel') + '</button><button class="btn primary" id="saveEvent">' + T('ed.save') + '</button></div>' +
      '</div>';

    const close = () => { $('#modal').innerHTML = ''; state.editingId = null; };
    $('#closeModal').onclick = close; $('#mask').onclick = close; $('#cancelEvent').onclick = close;
    $('#saveEvent').onclick = async () => {
      const title = $('#fTitle').value.trim();
      if (!title) return toast(T('ed.needTitle'), 'warn');
      const allDay = $('#fAllDay').checked;
      const day = $('#fDate').value;
      const endDay = $('#fEndDate').value || day;   // 未填结束日期 → 与开始日期同一天
      if (!day) return toast(T('ed.needTitle'), 'warn');
      if (endDay < day) return toast(T('ed.endBeforeStart'), 'warn');
      let s = Number($('#fStart').value), e = Number($('#fEnd').value);
      if (endDay === day && e <= s) e = s + 30;      // 同一天：结束时间须晚于开始时间
      const ev = {
        id: state.editingId || C.uid('e'),
        owner_id: state.me.id, title,
        start_at: C.toISO(day, allDay ? 0 : s),
        end_at: C.toISO(endDay, allDay ? 1439 : e),
        all_day: allDay,
        location_text: $('#fLoc').value.trim(),
        status: $('#fStatus').value,
        visibility: $('#fVis').value,
        note: $('#fNote').value.trim(),
        version: event ? (event.version || 1) : 1,
        created_at: event ? event.created_at : new Date().toISOString()
      };
      if (!state.editingId) ev._isNew = true;
      await S.saveEvent(ev);
      toast(T('ed.saved')); close(); refresh();
    };
    if (event) $('#delEvent').onclick = async () => {
      if (!confirm(T('ed.confirmDel'))) return;
      await S.deleteEvent(event.id); toast(T('ed.deleted')); close(); refresh();
    };
  }

  /* ================= 导航 & 登录 ================= */
  function renderNav() {
    const nav = $('#nav');
    const items = [
      ['calendar', T('nav.calendar')], ['compare', T('nav.compare')],
      ['outdoor', T('nav.outdoor')], ['share', T('nav.share')]
    ];
    if (S.isAdmin()) items.push(['members', T('nav.members')]);
    else if (state.view === 'members') state.view = 'calendar';
    nav.innerHTML = items.map(([k, label]) =>
      '<button class="nav-item ' + (state.view === k ? 'active' : '') + '" data-view="' + k + '">' + label + '</button>'
    ).join('');
    $$('.nav-item').forEach(b => b.onclick = () => { state.view = b.dataset.view; render(); });
  }

  function showLogin() {
    const mode = S.getMode();
    if (mode === 'demo') {
      $('#login').innerHTML = '<div class="login-card"><div class="login-lang">' + langSelectHtml('login') + '</div>' +
        '<h2>' + T('app.title') + '</h2>' +
        '<p class="muted">' + T('login.demo') + '</p>' +
        '<div class="login-people">' + state.people.map(p =>
          '<button class="login-person" data-id="' + p.id + '"><span class="avatar" style="background:' + p.color + '">' + esc(p.name.slice(0, 1)) + '</span><span>' + esc(p.name) + '</span></button>'
        ).join('') + '</div></div>';
      $$('.login-person').forEach(b => b.onclick = async () => {
        S.demoSwitchUser(b.dataset.id);
        $('#login').classList.add('hidden');
        await refresh();
      });
    } else {
      $('#login').innerHTML = '<div class="login-card"><div class="login-lang">' + langSelectHtml('login') + '</div>' +
        '<h2>' + T('login.title') + '</h2>' +
        '<p class="muted">' + T('login.cloud') + '</p>' +
        '<div class="seg" style="margin:12px 0">' +
        '<button class="seg-btn active" data-auth="in">' + T('login.signin') + '</button>' +
        '<button class="seg-btn" data-auth="up">' + T('login.signup') + '</button></div>' +
        '<div id="authForm"></div></div>';
      const form = $('#authForm');
      const err = m => { const e = $('#loginErr'); if (e) e.textContent = m; };
      const drawLogin = () => {
        form.innerHTML = '<label>' + T('login.user') + '<input id="loginUser" class="inp" placeholder="' + T('login.userPh') + '"></label>' +
          '<label>' + T('login.pwd') + '<input id="loginPwd" type="password" class="inp"></label>' +
          '<button class="btn primary" id="doLogin">' + T('login.signin') + '</button><p id="loginErr" class="muted small"></p>' +
          '<p class="muted small" style="margin-top:8px">' + T('login.userHint') + '</p>';
        $('#doLogin').onclick = async () => {
          try {
            await S.cloudSignIn($('#loginUser').value.trim(), $('#loginPwd').value);
            $('#login').classList.add('hidden');
            try { await loadDavFromCloud(); } catch (e) {}
            await refresh();
          } catch (e) { err(e.message); }
        };
      };
      const drawSignup = () => {
        form.innerHTML = '<label>' + T('login.email') + '<input id="suEmail" class="inp" placeholder="name@company.com"></label>' +
          '<button class="btn ghost" id="sendCode" style="width:100%">' + T('login.sendCode') + '</button>' +
          '<label>' + T('login.code') + '<input id="suCode" class="inp" placeholder="' + T('login.codePh') + '"></label>' +
          '<label>' + T('login.user') + '<input id="suUser" class="inp" placeholder="' + T('login.userRule') + '"></label>' +
          '<label>' + T('login.pwd') + '<input id="suPwd" type="password" class="inp"></label>' +
          '<button class="btn primary" id="doSignup">' + T('login.finish') + '</button><p id="loginErr" class="muted small"></p>' +
          '<p class="muted small" style="margin-top:8px">' + T('login.signupHint') + '</p>';
        $('#sendCode').onclick = async () => {
          try { await S.cloudSendCode($('#suEmail').value.trim()); err(T('login.codeSent')); }
          catch (e) { err(e.message); }
        };
        $('#doSignup').onclick = async () => {
          try {
            await S.cloudSignUp($('#suEmail').value.trim(), $('#suCode').value.trim(), $('#suUser').value.trim(), $('#suPwd').value);
            $('#login').classList.add('hidden'); await refresh();
          } catch (e) { err(e.message); }
        };
      };
      $$('[data-auth]').forEach(b => b.onclick = () => {
        $$('[data-auth]').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        b.dataset.auth === 'in' ? drawLogin() : drawSignup();
      });
      drawLogin();
    }
    bindLangSelect($('#login'), onLangChanged);
    $('#login').classList.remove('hidden');
  }

  async function boot() {
    applyStaticI18n();
    const r = await S.init();
    startDavAutoSync();
    state.people = r.people;
    if (!S.getCurrentUser()) showLogin();
    else { $('#login').classList.add('hidden'); await refresh(); }
  }

  global.App = { boot };
})(window);
