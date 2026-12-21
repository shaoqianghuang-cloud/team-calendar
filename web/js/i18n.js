/* ============================================================
 * 国际化（i18n）：中文 / 越南语
 * 语言偏好保存在 localStorage，切换即时生效
 * ============================================================ */
(function (global) {
  'use strict';

  const LANG_KEY = 'team_calendar_lang_v1';
  let lang = 'zh';
  try { lang = localStorage.getItem(LANG_KEY) || 'zh'; } catch (e) {}
  if (lang !== 'zh' && lang !== 'vi') lang = 'zh';

  const DICT = {
    zh: {
      'app.name': '团队日历协作工具',
      'app.demo': '演示模式', 'app.cloud': '云模式', 'app.logout': '退出',
      'app.notLoggedIn': '未登录', 'lang.label': '语言',

      'nav.calendar': '我的日历', 'nav.compare': '多人共享',
      'nav.outdoor': '外出看板', 'nav.share': '共享设置',

      'view.day': '日', 'view.week': '周', 'view.month': '月', 'view.today': '今天',
      'view.year': '年', 'view.allDay': '全天', 'view.more': '还有 {n} 项',
      'view.me': '我', 'view.weekday.0': '周日', 'view.weekday.1': '周一',
      'view.weekday.2': '周二', 'view.weekday.3': '周三', 'view.weekday.4': '周四',
      'view.weekday.5': '周五', 'view.weekday.6': '周六',
      'view.wd.0': '日', 'view.wd.1': '一', 'view.wd.2': '二', 'view.wd.3': '三',
      'view.wd.4': '四', 'view.wd.5': '五', 'view.wd.6': '六',
      'view.monthLabel': '{y} 年 {m} 月',

      'status.busy': '忙碌', 'status.tentative': '待定', 'status.out': '外出',
      'status.trip': '出差', 'status.leave': '请假', 'status.wfh': '居家办公',
      'vis.private': '仅自己', 'vis.shared': '共享给授权同事', 'vis.public': '全体可见',

      'cal.title': '我的日历', 'cal.subtitle': '点日程编辑，点空白格新建',
      'cal.sync': '↻ 同步日历', 'cal.new': '+ 新建日程',

      'cmp.pickTitle': '选择参与对比的同事', 'cmp.duration': '会议时长', 'cmp.minutes': '分钟',
      'cmp.title': '多人日历对比',
      'cmp.subtitle': '同一格内按成员颜色显示各自日程 · 下方自动推荐共同空档',
      'cmp.recoTitle': '推荐会议时段',
      'cmp.recoSub': '按上午黄金时段优先 · {n} 人共同参与',
      'cmp.best': '推荐', 'cmp.free': '{n} 人都有空', 'cmp.meTag': '（我）',
      'cmp.slotInfo': '{d} 分钟 · {n} 人都有空',
      'cmp.none': '当天没有足够的共同空档，换个日期或缩短时长。',

      'out.title': '同事外出地点看板',
      'out.subtitle': '同一格内按成员颜色显示各自外出 · 只显示 shared / public',

      'share.title': '共享设置', 'share.subtitle': '共享是“我授权别人看我的日历”，单向生效',
      'share.mine': '我共享给了谁', 'share.revoke': '撤销', 'share.none': '尚未共享给任何人',
      'share.select': '选择同事…', 'share.grant': '+ 授权', 'share.toMe': '谁共享给了我',
      'share.canView': '可查看其共享日程', 'share.noneToMe': '暂时没有人共享给你',
      'share.demoAdd': '演示：添加一个成员', 'share.name': '姓名', 'share.dept': '部门（可选）',
      'share.add': '+ 添加',
      'share.demoHint': '演示模式新增的成员保存在本机；云模式下成员来自登录注册。',
      'share.selectFirst': '请先选择同事', 'share.granted': '已授权给',
      'share.confirmRevoke': '确定撤销该共享授权？', 'share.revoked': '已撤销',
      'share.enterName': '请输入姓名', 'share.added': '已添加成员',
      'share.grantAll': '共享给所有人', 'share.allGranted': '所有同事都已授权',
      'share.grantedMany': '已共享给 {n} 位同事', 'share.noOthers': '暂时没有其他同事',
      'share.switched': '已切换身份为',

      'user.settings': '用户设置', 'user.settingsBtn': '⚙ 设置',
      'user.avatar': '头像', 'user.avatarHint': '点击头像更换图片（自动压缩为小图）',
      'user.name': '昵称', 'user.namePh': '例如：黄少强',
      'user.phone': '手机号码', 'user.phonePh': '例如：+84-866569287',
      'user.email': '邮箱', 'user.emailPh': '例如：name@company.com',
      'user.saved': '设置已保存',
      'user.syncTitle': '日历同步设置', 'user.syncSources': '已添加的日历源',
      'user.syncNone': '还没有添加日历源。在「我的日历 → 同步日历」里添加 CalDAV 服务器即可。',
      'user.syncResync': '重新同步', 'user.syncRemove': '删除',
      'user.syncPass': 'CalDAV 密码（重新同步时使用）',
      'user.syncLast': '最后同步', 'user.syncAuto': '自动同步',
      'user.syncRemember': '记住密码（本机）', 'user.syncAutoOn': '已开启自动同步（每 5 分钟，页面打开时同步）',
      'user.syncAutoNeedPass': '自动同步需要先勾选「记住密码」',
      'user.syncAutoDone': '自动同步：新增 {a} 条，更新 {u} 条',
      'user.syncAutoErr': '自动同步失败：{msg}',
      'user.syncLastOk': '上次自动同步：{time}',
      'user.syncLastFail': '上次自动同步失败：{msg}　请检查密码是否失效，或点「重新同步」重试',
      'user.syncCloudTip': '同步源已保存到你的云端账号，同一账号的其它设备登录后会自动沿用',
      'user.syncDone': '同步完成：新增 {a} 条，更新 {u} 条',
      'user.syncFail': '同步失败：{msg}',

      'sync.g.dav': 'CalDAV 服务器', 'sync.t.dav': '填写 CalDAV 服务器地址与账号密码（部分服务需用「应用专用密码」）。密码只用于本次连接，不会保存。',
      'sync.dav.url': '服务器地址', 'sync.dav.urlPh': 'https://caldav.icloud.com',
      'sync.dav.user': '用户名', 'sync.dav.pass': '密码 / 应用专用密码',
      'sync.dav.discover': '连接并查找日历', 'sync.dav.discovering': '正在连接 CalDAV 服务器…',
      'sync.dav.pick': '选择要同步的日历：', 'sync.dav.connected': '找到 {n} 个日历',
      'sync.dav.noCal': '该账号下没有找到日历，请确认服务器地址与账号是否正确',
      'sync.dav.fetch': '获取并预览日程', 'sync.dav.saved': '连接已保存到同步设置',
      'sync.dav.hint': '常见地址：iCloud https://caldav.icloud.com ｜ 坚果云 https://dav.jianguoyun.com/dav ｜ Nextcloud / 群晖用你的服务器地址',
      'sync.dav.authTip': '请确认该专用密码已在软件里生效；若已失效，请在软件中删除该设备后重新生成一个',
      'sync.dav.altTip': '如果连不上：该软件若提供「订阅链接 / ICS 地址」，可用「其他日历（订阅链接）」方式导入。',
      'sync.dav.path': '日历路径（可选）', 'sync.dav.pathPh': '留空自动查找；也可填如 /calendars/用户名/日历名/',
      'sync.dav.diag': '诊断', 'sync.dav.diagHint': '自动查找未找到日历。请看下方诊断信息，或直接手填日历路径。',
      'sync.dav.diagItem': '{url} → {status}',

      'ed.edit': '编辑日程', 'ed.new': '新建日程', 'ed.synced': '📱 手机日历同步',
      'ed.syncedNote': '此日程来自手机日历同步。修改后可正常保存；可见范围可随时调整，下次同步会更新这条记录。',
      'ed.title': '标题', 'ed.titlePh': '例如：客户拜访', 'ed.date': '开始日期',
      'ed.endDate': '结束日期', 'ed.endBeforeStart': '结束日期不能早于开始日期',
      'ed.crossDay': '跨多天',
      'view.cont': '（续）', 'view.to': '至',
      'ed.start': '开始', 'ed.end': '结束', 'ed.status': '状态',
      'ed.loc': '外出地点（文字）', 'ed.locPh': '例如：上海客户A公司 / 在家办公',
      'ed.vis': '可见范围', 'ed.note': '备注', 'ed.optional': '选填',
      'ed.delete': '删除', 'ed.cancel': '取消', 'ed.save': '保存',
      'ed.needTitle': '请填写标题', 'ed.saved': '已保存',
      'ed.confirmDel': '确定删除这条日程？', 'ed.deleted': '已删除',
      'dt.member': '成员', 'dt.time': '时间', 'dt.status': '状态',
      'dt.loc': '地点', 'dt.note': '备注', 'dt.close': '关闭',

      'sync.title': '同步日历',
      'sync.intro': '浏览器无法直接读取系统日历。请选择你的设备 / 日历类型，按指引获取订阅链接或导出文件后导入。',
      'sync.foot': '导入的日程默认为「仅自己可见」，之后可在日程里随时修改可见范围。',
      'sync.stepTitle': '获取日历链接 / 文件（按步骤操作）：', 'sync.back': '‹ 返回选择其他类型',
      'sync.paste': '粘贴订阅链接', 'sync.fetch': '获取并预览日程',
      'sync.chooseFile': '选择 .ics 文件', 'sync.clickFile': '点击选择 .ics 日历文件',
      'sync.fetching': '获取中…', 'sync.reading': '正在从订阅链接读取日历…',
      'sync.readFail': '读取失败（{n}）', 'sync.noIcs': 'ICS 解析组件未加载，请刷新页面',
      'sync.readOk': '读取成功，共 {n} 条', 'sync.readEmpty': '读取成功，但近期无日程',
      'sync.readError': '读取失败：', 'sync.done': '同步完成：新增 {a} 条，更新 {u} 条',
      'sync.fail': '导入失败：', 'sync.summaryFound': '共解析到 <b>{n}</b> 条日程',
      'sync.showTop': '（下方显示前 30 条）',
      'sync.summary': ' · 导入后默认为<b>仅自己可见</b>，可在日程里修改',
      'sync.confirm': '确认导入 {n} 条', 'sync.importing': '导入中…',
      'sync.noEvents': '未解析到可导入的日程（近 30 天到未来一年内）。',
      'sync.needUrl': '请粘贴订阅链接', 'sync.badFile': '请选择 .ics 日历文件',
      'sync.parsing': '正在解析日历文件…', 'sync.parseFail': '解析失败：',
      'sync.mode.link': '订阅链接', 'sync.mode.file': '本地文件', 'sync.mode.dav': 'CalDAV',
      'sync.notePrefix': '[手机日历同步]', 'sync.noteOriginal': '原始备注：',
      'sync.noteUid': '同步来源UID：',
      'dt.allDay': '全天',
      'app.brand': '团队日历协作', 'app.title': '团队日历协作工具',
      'app.footer': '团队日历协作工具 · 演示模式数据存本机浏览器 · 云模式基于腾讯云开发 CloudBase',
      'view.fmtDay': '{m}月{d}日',

      'sync.g.iphone': 'iPhone / iPad（iCloud 日历）', 'sync.g.android': '安卓手机（自带日历）',
      'sync.g.other': '其他日历（订阅链接）', 'sync.g.outlook': 'Outlook 日历',
      'sync.g.apple': 'Mac 电脑（苹果日历）', 'sync.g.file': '上传 .ics 文件（通用）',
      'sync.s.iphone.1': '打开手机「日历」App，底部点「日历」',
      'sync.s.iphone.2': '找到你的 iCloud 日历，点右边的 ⓘ 图标',
      'sync.s.iphone.3': '打开「公开日历」，再点「共享链接」复制',
      'sync.t.iphone': '这是公开链接，谁拿到都能看，请勿外传；不想共享时回到第 3 步关掉「公开日历」。',
      'sync.p.iphone': 'webcal://p234-caldav.icloud.com.cn/published/2/...',
      'sync.s.android.1': '华为/鸿蒙：日历 → 右上角「⋮」→ 日历管理 → 导入/导出 → 导出日历',
      'sync.s.android.2': '小米：日历 → 我的 → 设置 → 导入/导出 → 导出到本机',
      'sync.s.android.3': 'OPPO/vivo：日历 → 设置 → 导入/导出日历 → 导出到存储',
      'sync.t.android': '国产安卓日历一般不支持订阅链接，用「导出 .ics 文件」方式最稳妥；导出后在下方选中该文件即可。',
      'sync.s.other.1': '若你的日历 App 提供「订阅链接 / iCal 地址 / 共享链接」，复制它',
      'sync.s.other.2': '企业邮箱日历（如 Outlook / Exchange）通常在「共享 / 发布日历」里找 ICS 链接',
      'sync.s.other.3': '粘贴到下方，点「获取并预览日程」即可',
      'sync.t.other': '任何 webcal:// 或 https:// 开头、指向 .ics 的订阅链接都支持。没有链接就用「上传 .ics 文件」。',
      'sync.p.other': 'webcal://... 或 https://....ics',
      'sync.s.outlook.1': '打开 Outlook 网页版 → 设置 → 日历 → 共享日历',
      'sync.s.outlook.2': '找到「发布日历」，选择要发布的日历与详情级别',
      'sync.s.outlook.3': '复制生成的 ICS 订阅链接',
      'sync.t.outlook': '公司托管账号可能禁用发布功能；若没有该选项需联系 IT。也可改用下面的「上传文件」。',
      'sync.p.outlook': 'https://outlook.office365.com/owa/calendar/.../ics',
      'sync.s.apple.1': 'Mac 打开「日历」App，若日历列表隐藏则 显示 → 显示日历列表',
      'sync.s.apple.2': '鼠标悬停日历名 → 点分享图标 → 勾选「公开日历」',
      'sync.s.apple.3': '点旁边的分享按钮 → 复制共享链接',
      'sync.t.apple': '公开链接谁拿到都能看，请勿外传；也可改用「上传文件」。',
      'sync.p.apple': 'webcal://p234-caldav.icloud.com.cn/published/2/...',
      'sync.s.file.1': '在任意日历 App 里导出日历为 .ics 文件',
      'sync.s.file.2': 'iPhone：因系统限制无法直接导出，建议改用上面的 iCloud 订阅链接',
      'sync.s.file.3': '安卓/电脑/Outlook：在日历设置里找「导出」即可',
      'sync.t.file': '文件只在你的设备上本地解析，不会上传到服务器。',

      'err.noEnv': '云模式缺少环境 ID：请在 web/js/config.js 填写 CLOUD.env',
      'err.noPk': '云模式缺少 Publishable Key：请在 web/js/config.js 填写 CLOUD.publishableKey',
      'err.noRefresh': '没有可用的刷新令牌，请重新登录',
      'err.expired': '登录已过期，请重新登录',
      'err.expiredStatus': '登录已过期，请重新登录（{n}）',
      'err.needLogin': '请先登录后再访问云端数据',
      'err.cloudFail': '云端请求失败 {n}：{msg}',
      'err.noPerson': '成员不存在',
      'err.loginFail': '登录失败：{msg}（请确认用户名/密码正确，且控制台已开启用户名密码登录）',
      'err.noEmailLogin': '控制台尚未开启“邮箱验证码登录”。请在 身份认证 → 登录方式 里开启它并配置邮件发送。',
      'err.codeSendFail': '验证码发送失败：{msg}',
      'err.needCode': '请先点“发送验证码”获取验证码',
      'err.codeWrong': '验证码错误：{msg}',
      'err.signupFail': '注册失败：{msg}',

      'reg.title': '团队日历 · 成员账号登记', 'reg.brand': '团队日历 · 账号登记',
      'reg.heading': '成员账号登记表', 'reg.intro': '请如实填写，填完点「生成回执」，把回执内容复制发给管理员。',
      'reg.noticeTitle': '填写说明',
      'reg.notice1': '1. 用户名、密码由管理员统一分配；如尚未分配，请先想好用户名并填写，管理员据此建号。',
      'reg.notice2': '2. 用户名建议用 5–24 位字母、数字或横线（例如 team-02）。',
      'reg.notice3': '3. 密码请填分配给你的初始密码，首次登录后建议自行修改。请不要使用你在其他网站的重要密码。',
      'reg.name': '姓名', 'reg.namePh': '例如：黄绍强',
      'reg.dept': '部门', 'reg.deptPh': '例如：人事行政',
      'reg.user': '用户名', 'reg.userPh': '例如：team-02', 'reg.userHint': '5–24 位字母、数字或横线，不含空格',
      'reg.pwd': '密码', 'reg.pwdPh': '初始密码',
      'reg.pwd2': '确认密码', 'reg.pwd2Ph': '再输入一次密码',
      'reg.phone': '联系电话（选填）', 'reg.phonePh': '便于管理员核对',
      'reg.note': '备注（选填）', 'reg.notePh': '其他需要说明的事项',
      'reg.gen': '生成回执', 'reg.reset': '清空重填',
      'reg.receiptTitle': '回执已生成', 'reg.receiptTip': '请点「复制回执」，然后粘贴到微信或邮件发给管理员。也可下载为文本文件发送。',
      'reg.copy': '复制回执', 'reg.download': '下载 .txt',
      'reg.copied': '已复制，请粘贴发给管理员。', 'reg.copyFail': '复制失败，请长按文本手动复制。',
      'reg.copyManual': '请长按文本手动复制。', 'reg.downloaded': '文件已下载，发给管理员即可。',
      'reg.errName': '请填写姓名', 'reg.errUser': '请填写用户名', 'reg.errUserRule': '用户名需为 5–24 位字母、数字或横线，不含空格',
      'reg.errPwd': '请填写密码', 'reg.errPwd2': '两次输入的密码不一致',
      'reg.rTitle': '团队日历 · 成员账号登记',
      'reg.rName': '姓名', 'reg.rDept': '部门', 'reg.rUser': '用户名', 'reg.rPwd': '密码',
      'reg.rPhone': '联系电话', 'reg.rNote': '备注', 'reg.rTime': '提交时间',
      'reg.fileName': '团队日历账号登记',

      'login.title': '团队日历协作工具',
      'login.demo': '演示模式：选择一个身份进入，即可体验全部功能（数据存本机浏览器）',
      'login.cloud': '账号登录，跨设备识别你的日历',
      'login.signin': '登录', 'login.signup': '注册',
      'login.user': '用户名', 'login.userPh': '同事分配的用户名', 'login.pwd': '密码',
      'login.userHint': '账号由管理员在云开发控制台创建；首次登录后自动建档。',
      'login.email': '邮箱', 'login.sendCode': '发送验证码', 'login.code': '验证码',
      'login.codePh': '收到的验证码', 'login.userRule': '5-24 位字母数字',
      'login.finish': '完成注册',
      'login.signupHint': '需在控制台开启邮箱验证码登录，并配置邮件发送。',
      'login.codeSent': '验证码已发送，请查收邮件'
    },

    vi: {
      'app.name': 'Công cụ Lịch Nhóm',
      'app.demo': 'Chế độ demo', 'app.cloud': 'Chế độ đám mây', 'app.logout': 'Đăng xuất',
      'app.notLoggedIn': 'Chưa đăng nhập', 'lang.label': 'Ngôn ngữ',

      'nav.calendar': 'Lịch của tôi', 'nav.compare': 'Lịch dùng chung',
      'nav.outdoor': 'Bảng đi lại', 'nav.share': 'Cài đặt chia sẻ',

      'view.day': 'Ngày', 'view.week': 'Tuần', 'view.month': 'Tháng', 'view.today': 'Hôm nay',
      'view.year': 'năm', 'view.allDay': 'Cả ngày', 'view.more': 'Còn {n} mục',
      'view.me': 'Tôi', 'view.weekday.0': 'Chủ nhật', 'view.weekday.1': 'Thứ hai',
      'view.weekday.2': 'Thứ ba', 'view.weekday.3': 'Thứ tư', 'view.weekday.4': 'Thứ năm',
      'view.weekday.5': 'Thứ sáu', 'view.weekday.6': 'Thứ bảy',
      'view.wd.0': 'CN', 'view.wd.1': 'T2', 'view.wd.2': 'T3', 'view.wd.3': 'T4',
      'view.wd.4': 'T5', 'view.wd.5': 'T6', 'view.wd.6': 'T7',
      'view.monthLabel': 'Tháng {m}/{y}',

      'status.busy': 'Bận', 'status.tentative': 'Tạm định', 'status.out': 'Đi ra ngoài',
      'status.trip': 'Công tác', 'status.leave': 'Nghỉ phép', 'status.wfh': 'Làm việc tại nhà',
      'vis.private': 'Chỉ mình tôi', 'vis.shared': 'Chia sẻ cho đồng nghiệp', 'vis.public': 'Mọi người đều thấy',

      'cal.title': 'Lịch của tôi', 'cal.subtitle': 'Nhấn sự kiện để sửa, nhấn ô trống để tạo mới',
      'cal.sync': '↻ Đồng bộ lịch', 'cal.new': '+ Tạo sự kiện',

      'cmp.pickTitle': 'Chọn đồng nghiệp để so sánh', 'cmp.duration': 'Thời lượng họp', 'cmp.minutes': 'phút',
      'cmp.title': 'So sánh lịch nhiều người',
      'cmp.subtitle': 'Cùng ô hiển thị lịch theo màu từng thành viên · Gợi ý khung giờ chung bên dưới',
      'cmp.recoTitle': 'Khung giờ họp đề xuất',
      'cmp.recoSub': 'Ưu tiên khung giờ buổi sáng · {n} người tham gia',
      'cmp.best': 'Đề xuất', 'cmp.free': '{n} người đều rảnh', 'cmp.meTag': ' (Tôi)',
      'cmp.slotInfo': '{d} phút · {n} người đều rảnh',
      'cmp.none': 'Không đủ khung giờ chung trong ngày, hãy đổi ngày hoặc rút ngắn thời lượng.',

      'out.title': 'Bảng địa điểm đi lại của đồng nghiệp',
      'out.subtitle': 'Cùng ô hiển thị chuyến đi theo màu từng thành viên · Chỉ hiện shared / public',

      'share.title': 'Cài đặt chia sẻ', 'share.subtitle': 'Chia sẻ là “tôi cho người khác xem lịch của mình”, chỉ một chiều',
      'share.mine': 'Tôi đã chia sẻ cho ai', 'share.revoke': 'Thu hồi', 'share.none': 'Chưa chia sẻ cho ai',
      'share.select': 'Chọn đồng nghiệp…', 'share.grant': '+ Cấp quyền', 'share.toMe': 'Ai đã chia sẻ cho tôi',
      'share.canView': 'Có thể xem lịch được chia sẻ', 'share.noneToMe': 'Hiện chưa ai chia sẻ cho bạn',
      'share.demoAdd': 'Demo: Thêm thành viên', 'share.name': 'Họ tên', 'share.dept': 'Phòng ban (tùy chọn)',
      'share.add': '+ Thêm',
      'share.demoHint': 'Thành viên thêm trong chế độ demo được lưu trên máy; ở chế độ đám mây thành viên đến từ đăng nhập/đăng ký.',
      'share.selectFirst': 'Vui lòng chọn đồng nghiệp', 'share.granted': 'Đã cấp quyền cho',
      'share.confirmRevoke': 'Xác nhận thu hồi quyền chia sẻ này?', 'share.revoked': 'Đã thu hồi',
      'share.enterName': 'Vui lòng nhập họ tên', 'share.added': 'Đã thêm thành viên',
      'share.grantAll': 'Chia sẻ cho tất cả', 'share.allGranted': 'Đã cấp quyền cho tất cả đồng nghiệp',
      'share.grantedMany': 'Đã chia sẻ cho {n} đồng nghiệp', 'share.noOthers': 'Chưa có đồng nghiệp nào khác',
      'share.switched': 'Đã chuyển danh tính sang',

      'user.settings': 'Cài đặt cá nhân', 'user.settingsBtn': '⚙ Cài đặt',
      'user.avatar': 'Ảnh đại diện', 'user.avatarHint': 'Chạm ảnh để đổi (tự nén thành ảnh nhỏ)',
      'user.name': 'Biệt danh', 'user.namePh': 'Ví dụ: Nguyễn Văn A',
      'user.phone': 'Số điện thoại', 'user.phonePh': 'Ví dụ: +84-866569287',
      'user.email': 'Email', 'user.emailPh': 'Ví dụ: name@company.com',
      'user.saved': 'Đã lưu cài đặt',
      'user.syncTitle': 'Cài đặt đồng bộ lịch', 'user.syncSources': 'Nguồn lịch đã thêm',
      'user.syncNone': 'Chưa có nguồn lịch nào. Thêm máy chủ CalDAV tại «Lịch của tôi → Đồng bộ lịch».',
      'user.syncResync': 'Đồng bộ lại', 'user.syncRemove': 'Xóa',
      'user.syncPass': 'Mật khẩu CalDAV (dùng khi đồng bộ lại)',
      'user.syncLast': 'Đồng bộ lần cuối', 'user.syncAuto': 'Tự động đồng bộ',
      'user.syncRemember': 'Ghi nhớ mật khẩu (máy này)', 'user.syncAutoOn': 'Đã bật tự động đồng bộ (mỗi 5 phút, khi mở trang)',
      'user.syncAutoNeedPass': 'Tự động đồng bộ cần bật «Ghi nhớ mật khẩu» trước',
      'user.syncAutoDone': 'Tự động đồng bộ: thêm {a}, cập nhật {u}',
      'user.syncAutoErr': 'Tự động đồng bộ thất bại: {msg}',
      'user.syncLastOk': 'Đồng bộ tự động lần cuối: {time}',
      'user.syncLastFail': 'Đồng bộ tự động thất bại lần cuối: {msg}　Hãy kiểm tra mật khẩu hoặc bấm «Đồng bộ lại»',
      'user.syncCloudTip': 'Nguồn đồng bộ đã lưu vào tài khoản cloud của bạn, thiết bị khác cùng tài khoản sẽ dùng chung',
      'user.syncDone': 'Đồng bộ xong: thêm {a}, cập nhật {u}',
      'user.syncFail': 'Đồng bộ thất bại: {msg}',

      'sync.g.dav': 'Máy chủ CalDAV', 'sync.t.dav': 'Nhập địa chỉ máy chủ CalDAV và tài khoản (một số dịch vụ cần «mật khẩu ứng dụng riêng»). Mật khẩu chỉ dùng cho lần kết nối này, không lưu.',
      'sync.dav.url': 'Địa chỉ máy chủ', 'sync.dav.urlPh': 'https://caldav.icloud.com',
      'sync.dav.user': 'Tên đăng nhập', 'sync.dav.pass': 'Mật khẩu / mật khẩu ứng dụng',
      'sync.dav.discover': 'Kết nối và tìm lịch', 'sync.dav.discovering': 'Đang kết nối máy chủ CalDAV…',
      'sync.dav.pick': 'Chọn lịch cần đồng bộ:', 'sync.dav.connected': 'Tìm thấy {n} lịch',
      'sync.dav.noCal': 'Không tìm thấy lịch nào, hãy kiểm tra địa chỉ máy chủ và tài khoản',
      'sync.dav.fetch': 'Lấy và xem trước', 'sync.dav.saved': 'Đã lưu kết nối vào cài đặt đồng bộ',
      'sync.dav.hint': 'Địa chỉ thường dùng: iCloud https://caldav.icloud.com ｜ Jianguoyun https://dav.jianguoyun.com/dav ｜ Nextcloud / Synology dùng địa chỉ máy chủ của bạn',
      'sync.dav.authTip': 'Hãy chắc mật khẩu đã được kích hoạt trong phần mềm; nếu hết hạn, hãy xoá thiết bị và tạo lại mật khẩu',
      'sync.dav.altTip': 'Nếu không kết nối được: nếu phần mềm có «liên kết đăng ký / địa chỉ ICS», hãy dùng cách «Lịch khác (liên kết đăng ký)».',
      'sync.dav.path': 'Đường dẫn lịch (tùy chọn)', 'sync.dav.pathPh': 'Để trống để tìm tự động; hoặc nhập /calendars/tên-dang-nhập/tên-lịch/',
      'sync.dav.diag': 'Chẩn đoán', 'sync.dav.diagHint': 'Không tìm thấy lịch tự động. Xem chẩn đoán bên dưới hoặc nhập đường dẫn lịch thủ công.',
      'sync.dav.diagItem': '{url} → {status}',

      'ed.edit': 'Sửa sự kiện', 'ed.new': 'Tạo sự kiện', 'ed.synced': '📱 Đồng bộ từ điện thoại',
      'ed.syncedNote': 'Sự kiện này được đồng bộ từ lịch điện thoại. Có thể sửa và lưu bình thường; phạm vi hiển thị có thể đổi bất kỳ lúc nào, lần đồng bộ sau sẽ cập nhật bản ghi này.',
      'ed.title': 'Tiêu đề', 'ed.titlePh': 'Ví dụ: Ghé thăm khách hàng', 'ed.date': 'Ngày bắt đầu',
      'ed.endDate': 'Ngày kết thúc', 'ed.endBeforeStart': 'Ngày kết thúc không được trước ngày bắt đầu',
      'ed.crossDay': 'Kéo dài nhiều ngày',
      'view.cont': '(tiếp)', 'view.to': 'đến',
      'ed.start': 'Bắt đầu', 'ed.end': 'Kết thúc', 'ed.status': 'Trạng thái',
      'ed.loc': 'Địa điểm đi lại (văn bản)', 'ed.locPh': 'Ví dụ: Công ty khách hàng Thượng Hải / Làm tại nhà',
      'ed.vis': 'Phạm vi hiển thị', 'ed.note': 'Ghi chú', 'ed.optional': 'Tùy chọn',
      'ed.delete': 'Xóa', 'ed.cancel': 'Hủy', 'ed.save': 'Lưu',
      'ed.needTitle': 'Vui lòng nhập tiêu đề', 'ed.saved': 'Đã lưu',
      'ed.confirmDel': 'Xác nhận xóa sự kiện này?', 'ed.deleted': 'Đã xóa',
      'dt.member': 'Thành viên', 'dt.time': 'Thời gian', 'dt.status': 'Trạng thái',
      'dt.loc': 'Địa điểm', 'dt.note': 'Ghi chú', 'dt.close': 'Đóng',

      'sync.title': 'Đồng bộ lịch',
      'sync.intro': 'Trình duyệt không thể đọc trực tiếp lịch hệ thống. Chọn loại thiết bị / lịch của bạn, làm theo hướng dẫn để lấy liên kết đăng ký hoặc xuất tệp rồi nhập vào.',
      'sync.foot': 'Sự kiện nhập vào mặc định là “Chỉ mình tôi”, có thể đổi phạm vi hiển thị bất kỳ lúc nào.',
      'sync.stepTitle': 'Lấy liên kết / tệp lịch (làm theo các bước):', 'sync.back': '‹ Quay lại chọn loại khác',
      'sync.paste': 'Dán liên kết đăng ký', 'sync.fetch': 'Lấy và xem trước',
      'sync.chooseFile': 'Chọn tệp .ics', 'sync.clickFile': 'Nhấn để chọn tệp lịch .ics',
      'sync.fetching': 'Đang lấy…', 'sync.reading': 'Đang đọc lịch từ liên kết…',
      'sync.readFail': 'Lỗi đọc ({n})', 'sync.noIcs': 'Chưa tải thành phần đọc ICS, vui lòng tải lại trang',
      'sync.readOk': 'Đọc thành công, có {n} sự kiện', 'sync.readEmpty': 'Đọc thành công, nhưng không có sự kiện gần đây',
      'sync.readError': 'Lỗi đọc: ', 'sync.done': 'Đồng bộ xong: thêm {a}, cập nhật {u}',
      'sync.fail': 'Nhập thất bại: ', 'sync.summaryFound': 'Đã phân tích được <b>{n}</b> sự kiện',
      'sync.showTop': '（hiện 30 mục đầu）',
      'sync.summary': ' · Mặc định <b>Chỉ mình tôi</b>, có thể sửa trong từng sự kiện',
      'sync.confirm': 'Xác nhận nhập {n}', 'sync.importing': 'Đang nhập…',
      'sync.noEvents': 'Không tìm thấy sự kiện để nhập (trong vòng 30 ngày trước đến 1 năm tới).',
      'sync.needUrl': 'Vui lòng dán liên kết đăng ký', 'sync.badFile': 'Vui lòng chọn tệp lịch .ics',
      'sync.parsing': 'Đang phân tích tệp lịch…', 'sync.parseFail': 'Lỗi phân tích: ',
      'sync.mode.link': 'Liên kết đăng ký', 'sync.mode.file': 'Tệp địa phương', 'sync.mode.dav': 'CalDAV',
      'sync.notePrefix': '[Đồng bộ lịch điện thoại]', 'sync.noteOriginal': 'Ghi chú gốc: ',
      'sync.noteUid': 'UID nguồn đồng bộ: ',
      'dt.allDay': 'Cả ngày',
      'app.brand': 'Lịch Nhóm', 'app.title': 'Công cụ Lịch Nhóm',
      'app.footer': 'Công cụ Lịch Nhóm · Chế độ demo lưu dữ liệu trên trình duyệt · Chế độ đám mây dùng Tencent CloudBase',
      'view.fmtDay': '{m}/{d}',

      'sync.g.iphone': 'iPhone / iPad (Lịch iCloud)', 'sync.g.android': 'Điện thoại Android (Lịch hệ thống)',
      'sync.g.other': 'Lịch khác (liên kết đăng ký)', 'sync.g.outlook': 'Lịch Outlook',
      'sync.g.apple': 'Mac (Lịch Apple)', 'sync.g.file': 'Tải tệp .ics (chung)',
      'sync.s.iphone.1': 'Mở app «Lịch» trên điện thoại, chạm «Lịch» ở dưới cùng',
      'sync.s.iphone.2': 'Tìm lịch iCloud của bạn, chạm biểu tượng ⓘ bên phải',
      'sync.s.iphone.3': 'Bật «Lịch công khai», rồi chạm «Chia sẻ liên kết» để copy',
      'sync.t.iphone': 'Đây là liên kết công khai, ai có cũng xem được — không chia sẻ; khi muốn dừng, tắt «Lịch công khai» ở bước 3.',
      'sync.p.iphone': 'webcal://p234-caldav.icloud.com.cn/published/2/...',
      'sync.s.android.1': 'Huawei/HarmonyOS: Lịch → «⋮» góc trên → Quản lý lịch → Nhập/Xuất → Xuất lịch',
      'sync.s.android.2': 'Xiaomi: Lịch → Cá nhân → Cài đặt → Nhập/Xuất → Xuất ra máy',
      'sync.s.android.3': 'OPPO/vivo: Lịch → Cài đặt → Nhập/Xuất lịch → Xuất ra bộ nhớ',
      'sync.t.android': 'Lịch Android nội địa thường không hỗ trợ liên kết đăng ký; dùng cách «xuất tệp .ics» là chắc nhất. Sau khi xuất, chọn tệp đó bên dưới.',
      'sync.s.other.1': 'Nếu app lịch của bạn có «liên kết đăng ký / địa chỉ iCal / liên kết chia sẻ», hãy copy',
      'sync.s.other.2': 'Lịch email doanh nghiệp (Outlook / Exchange) thường có liên kết ICS trong «Chia sẻ / Xuất bản lịch»',
      'sync.s.other.3': 'Dán bên dưới, rồi bấm «Lấy và xem trước»',
      'sync.t.other': 'Hỗ trợ mọi liên kết .ics dạng webcal:// hoặc https://. Nếu không có liên kết, dùng «Tải tệp .ics».',
      'sync.p.other': 'webcal://... hoặc https://....ics',
      'sync.s.outlook.1': 'Mở Outlook web → Cài đặt → Lịch → Chia sẻ lịch',
      'sync.s.outlook.2': 'Tìm «Xuất bản lịch», chọn lịch và mức độ chi tiết',
      'sync.s.outlook.3': 'Copy liên kết ICS được tạo ra',
      'sync.t.outlook': 'Tài khoản do công ty quản lý có thể khóa tính năng xuất bản; nếu không thấy, liên hệ IT. Có thể dùng «Tải tệp» thay thế.',
      'sync.p.outlook': 'https://outlook.office365.com/owa/calendar/.../ics',
      'sync.s.apple.1': 'Trên Mac mở app «Lịch», nếu ẩn danh sách chọn Xem → Hiện danh sách lịch',
      'sync.s.apple.2': 'Di chuột qua tên lịch → bấm biểu tượng chia sẻ → tick «Lịch công khai»',
      'sync.s.apple.3': 'Bấm nút chia sẻ bên cạnh → copy liên kết',
      'sync.t.apple': 'Ai có liên kết công khai cũng xem được — không chia sẻ; có thể dùng «Tải tệp» thay thế.',
      'sync.p.apple': 'webcal://p234-caldav.icloud.com.cn/published/2/...',
      'sync.s.file.1': 'Trong bất kỳ app lịch nào, xuất lịch thành tệp .ics',
      'sync.s.file.2': 'iPhone: do giới hạn hệ thống không xuất trực tiếp, dùng liên kết iCloud ở trên',
      'sync.s.file.3': 'Android/máy tính/Outlook: tìm «Xuất» trong cài đặt lịch',
      'sync.t.file': 'Tệp chỉ được phân tích trên thiết bị của bạn, không tải lên máy chủ.',

      'err.noEnv': 'Chế độ đám mây thiếu ID môi trường: điền CLOUD.env trong web/js/config.js',
      'err.noPk': 'Chế độ đám mây thiếu Publishable Key: điền CLOUD.publishableKey trong web/js/config.js',
      'err.noRefresh': 'Không có mã làm mới hợp lệ, vui lòng đăng nhập lại',
      'err.expired': 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại',
      'err.expiredStatus': 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại ({n})',
      'err.needLogin': 'Vui lòng đăng nhập trước khi truy cập dữ liệu đám mây',
      'err.cloudFail': 'Yêu cầu đám mây thất bại {n}: {msg}',
      'err.noPerson': 'Không tìm thấy thành viên',
      'err.loginFail': 'Đăng nhập thất bại: {msg} (kiểm tra tên đăng nhập/mật khẩu và bật đăng nhập bằng mật khẩu trong bảng điều khiển)',
      'err.noEmailLogin': 'Bảng điều khiển chưa bật «Đăng nhập bằng mã email». Vào Xác thực → Phương thức đăng nhập để bật và cấu hình gửi email.',
      'err.codeSendFail': 'Gửi mã xác thực thất bại: {msg}',
      'err.needCode': 'Vui lòng bấm «Gửi mã xác thực» trước',
      'err.codeWrong': 'Mã xác thực sai: {msg}',
      'err.signupFail': 'Đăng ký thất bại: {msg}',

      'reg.title': 'Lịch nhóm · Đăng ký tài khoản', 'reg.brand': 'Lịch nhóm · Đăng ký tài khoản',
      'reg.heading': 'Đăng ký tài khoản thành viên', 'reg.intro': 'Điền đầy đủ thông tin, bấm «Tạo biên nhận» rồi gửi nội dung biên nhận cho quản trị viên.',
      'reg.noticeTitle': 'Hướng dẫn điền',
      'reg.notice1': '1. Tên đăng nhập và mật khẩu do quản trị viên cấp; nếu chưa có, hãy chọn tên đăng nhập và điền vào để quản trị viên tạo tài khoản.',
      'reg.notice2': '2. Tên đăng nhập nên dùng 5–24 ký tự chữ, số hoặc dấu gạch ngang (ví dụ team-02).',
      'reg.notice3': '3. Điền mật khẩu khởi tạo được cấp; nên đổi sau lần đăng nhập đầu. Không dùng mật khẩu quan trọng của bạn ở website khác.',
      'reg.name': 'Họ tên', 'reg.namePh': 'Ví dụ: Nguyễn Văn A',
      'reg.dept': 'Phòng ban', 'reg.deptPh': 'Ví dụ: Nhân chính',
      'reg.user': 'Tên đăng nhập', 'reg.userPh': 'Ví dụ: team-02', 'reg.userHint': '5–24 ký tự chữ, số hoặc dấu gạch ngang, không có dấu cách',
      'reg.pwd': 'Mật khẩu', 'reg.pwdPh': 'Mật khẩu khởi tạo',
      'reg.pwd2': 'Xác nhận mật khẩu', 'reg.pwd2Ph': 'Nhập lại mật khẩu',
      'reg.phone': 'Điện thoại (tùy chọn)', 'reg.phonePh': 'Để quản trị viên đối chiếu',
      'reg.note': 'Ghi chú (tùy chọn)', 'reg.notePh': 'Thông tin khác cần trình bày',
      'reg.gen': 'Tạo biên nhận', 'reg.reset': 'Xóa điền lại',
      'reg.receiptTitle': 'Đã tạo biên nhận', 'reg.receiptTip': 'Bấm «Sao chép biên nhận» rồi dán vào WeChat hoặc email gửi quản trị viên. Cũng có thể tải tệp văn bản.',
      'reg.copy': 'Sao chép biên nhận', 'reg.download': 'Tải .txt',
      'reg.copied': 'Đã sao chép, hãy dán và gửi cho quản trị viên.', 'reg.copyFail': 'Sao chép thất bại, hãy nhấn giữ văn bản để sao chép thủ công.',
      'reg.copyManual': 'Hãy nhấn giữ văn bản để sao chép thủ công.', 'reg.downloaded': 'Đã tải tệp, gửi cho quản trị viên là được.',
      'reg.errName': 'Vui lòng nhập họ tên', 'reg.errUser': 'Vui lòng nhập tên đăng nhập', 'reg.errUserRule': 'Tên đăng nhập phải có 5–24 ký tự chữ, số hoặc dấu gạch ngang, không có dấu cách',
      'reg.errPwd': 'Vui lòng nhập mật khẩu', 'reg.errPwd2': 'Hai lần nhập mật khẩu không khớp',
      'reg.rTitle': 'Lịch nhóm · Đăng ký tài khoản thành viên',
      'reg.rName': 'Họ tên', 'reg.rDept': 'Phòng ban', 'reg.rUser': 'Tên đăng nhập', 'reg.rPwd': 'Mật khẩu',
      'reg.rPhone': 'Điện thoại', 'reg.rNote': 'Ghi chú', 'reg.rTime': 'Thời gian gửi',
      'reg.fileName': 'DangKyTaiKhoan_LichNhom',

      'login.title': 'Công cụ Lịch Nhóm',
      'login.demo': 'Chế độ demo: chọn một danh tính để trải nghiệm toàn bộ tính năng (dữ liệu lưu trên trình duyệt)',
      'login.cloud': 'Đăng nhập bằng tài khoản, nhận diện lịch của bạn trên mọi thiết bị',
      'login.signin': 'Đăng nhập', 'login.signup': 'Đăng ký',
      'login.user': 'Tên đăng nhập', 'login.userPh': 'Tên do quản trị viên cấp', 'login.pwd': 'Mật khẩu',
      'login.userHint': 'Tài khoản do quản trị viên tạo trong bảng điều khiển đám mây; hồ sơ được tạo tự động sau lần đăng nhập đầu.',
      'login.email': 'Email', 'login.sendCode': 'Gửi mã xác thực', 'login.code': 'Mã xác thực',
      'login.codePh': 'Mã bạn nhận được', 'login.userRule': '5-24 ký tự chữ và số',
      'login.finish': 'Hoàn tất đăng ký',
      'login.signupHint': 'Cần bật đăng nhập bằng email trong bảng điều khiển và cấu hình gửi email.',
      'login.codeSent': 'Đã gửi mã xác thực, vui lòng kiểm tra email'
    }
  };

  /* 农历/节日/节气短标签的越南语对照（月视图灰字） */
  const VI_LUNAR = {
    '春节': 'Tết', '元宵': 'Rằm tháng Giêng', '龙抬头': 'Long Đầu', '端午': 'Tết Đoan Ngọ',
    '七夕': 'Thất Tịch', '中元': 'Vu Lan', '中秋': 'Tết Trung Thu', '重阳': 'Trùng Cửu',
    '腊八': 'Lạp Bát', '小年': 'Tết Ông Công',
    '元旦': 'Tết Dương lịch', '情人节': 'Valentine', '妇女节': 'Ngày Phụ nữ',
    '植树节': 'Ngày trồng cây', '愚人节': '1/4', '劳动节': 'Ngày Lao động',
    '青年节': '4/5', '儿童节': 'Ngày Thiếu nhi', '建党节': '1/7', '建军节': '1/8',
    '教师节': 'Ngày Nhà giáo', '国庆': '1/10', '双十一': '11/11',
    '平安夜': 'Đêm Giáng sinh', '圣诞': 'Giáng sinh',
    '小寒': 'Tiểu hàn', '大寒': 'Đại hàn', '立春': 'Lập xuân', '雨水': 'Vũ thuỷ',
    '惊蛰': 'Kinh trập', '春分': 'Xuân phân', '清明': 'Thanh minh', '谷雨': 'Cốc vũ',
    '立夏': 'Lập hạ', '小满': 'Tiểu mãn', '芒种': 'Mang chủng', '夏至': 'Hạ chí',
    '小暑': 'Tiểu thử', '大暑': 'Đại thử', '立秋': 'Lập thu', '处暑': 'Xử thử',
    '白露': 'Bạch lộ', '秋分': 'Thu phân', '寒露': 'Hàn lộ', '霜降': 'Sương giáng',
    '立冬': 'Lập đông', '小雪': 'Tiểu tuyết', '大雪': 'Đại tuyết', '冬至': 'Đông chí'
  };
  const CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const VI_MONTH = ['Giêng', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười', 'Mười một', 'Chạp'];
  CN_NUM.forEach((n, i) => {
    VI_LUNAR['初' + n] = 'Mùng ' + (i + 1);
  });
  // 十一～三十、廿一～廿九
  for (let d = 11; d <= 30; d++) {
    let cn;
    if (d < 20) cn = '十' + CN_NUM[d - 11];
    else if (d === 20) cn = '二十';
    else if (d === 30) cn = '三十';
    else cn = '廿' + CN_NUM[d - 21];
    VI_LUNAR[cn] = 'Ngày ' + d;
  }
  const CN_MONTH = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  VI_MONTH.forEach((name, i) => { VI_LUNAR[CN_MONTH[i] + '月'] = 'Tháng ' + name; });

  function lunar(s) {
    return lang === 'vi' ? (VI_LUNAR[s] || s) : s;
  }

  function t(key, params) {
    let s = (DICT[lang] && DICT[lang][key]) || (DICT.zh[key]) || key;
    if (params) {
      Object.keys(params).forEach(function (k) {
        s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), params[k]);
      });
    }
    return s;
  }

  function setLang(l) {
    lang = (l === 'vi' || l === 'zh') ? l : 'zh';
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    try { document.documentElement.lang = (lang === 'vi' ? 'vi' : 'zh-CN'); } catch (e) {}
  }

  function getLang() { return lang; }

  setLang(lang); // 同步 <html lang>

  global.I18N = { t: t, setLang: setLang, getLang: getLang, lunar: lunar };
})(window);
