/* 团队日历 · 成员账号登记表（收集成员用户名/密码，供管理员统一建号） */
const headers = ['序号', '姓名', '部门', '用户名', '登录密码', '联系电话', '备注'];
const titleRow = [{ v: '团队日历 · 成员账号登记表', style: 'title' }, null, null, null, null, null, null];
const noteRow = [{ v: '请每人填写一行（用户名、密码必填）。收集后由管理员在云开发控制台统一建号；密码请勿使用其它网站的重要密码。', style: 'note' }, null, null, null, null, null, null];

// 表头在数据首行之上：第1行标题、第2行说明、第3行表头、第4~8行预留录入（按准则默认预留 5 行）
// 采用预留录入行：关键输入（用户名 D 列）为空时，序号显示空白
const reserveRows = 5;
const dataRows = [];
for (let i = 0; i < reserveRows; i++) {
  const r = 4 + i; // 真实行号（1-based）
  dataRows.push([
    { f: `=IF(D${r}="","",ROW()-3)` },
    { v: null }, { v: null }, { v: null }, { v: null }, { v: null }, { v: null }
  ]);
}

export default {
  sheets: [
    {
      name: '账号登记',
      rows: [
        titleRow,
        noteRow,
        headers.map(h => ({ v: h, style: 'th' })),
        ...dataRows
      ],
      merges: ['A1:G1', 'A2:G2'],
      freeze: { rows: 3, cols: 0 },
      filter: 'A3:G8',
      columns: {
        A: 7, B: 12, C: 14, D: 18, E: 20, F: 16, G: 34
      },
      styles: {
        title: { bold: true, size: 16, color: '#FFFFFF', fill: '#2F5597', align: 'center', valign: 'center' },
        note: { size: 11, color: '#1F4E79', fill: '#D9E2F3', align: 'left', valign: 'center', wrap: true },
        th: { bold: true, color: '#FFFFFF', fill: '#4472C4', align: 'center', valign: 'center', border: 'thin' },
        sn: { align: 'center', valign: 'center', border: 'thin' },
        input: { align: 'left', valign: 'center', border: 'thin' },
        noteCell: { align: 'left', valign: 'center', border: 'thin', wrap: true }
      },
      styleRanges: [
        { range: 'A1:G1', style: 'title' },
        { range: 'A2:G2', style: 'note' },
        { range: 'A3:G3', style: 'th' },
        { range: 'A4:A8', style: 'sn' },
        { range: 'B4:F8', style: 'input' },
        { range: 'G4:G8', style: 'noteCell' }
      ],
      validations: [
        { range: 'D4:D8', type: 'TEXT_LENGTH', op: 'between', value: 5, value2: 24 }
      ],
      rowHeights: { '1': 30, '2': 30 }
    }
  ]
};
