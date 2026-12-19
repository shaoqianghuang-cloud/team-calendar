/* 共用数据契约 + 空档算法（与 web/js/contract.js 完全同源，双端口径一致） */
const STATUS = { busy:'忙碌', tentative:'待定', out:'外出', trip:'出差', leave:'请假', wfh:'居家办公' };
const VISIBILITY = { private:'仅自己', shared:'共享给授权同事', public:'全体可见' };
const OUTDOOR_STATUSES = ['out','trip','wfh','leave'];
const STATUS_COLOR = { busy:'#2563eb', tentative:'#8b5cf6', out:'#0ea5e9', trip:'#0f9b8e', leave:'#e11d48', wfh:'#f59e0b' };

function uid(prefix){ return (prefix||'e')+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8); }
function dateKey(d){ const x=d?new Date(d):new Date(); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'); }
function toISO(day,min){ const [y,m,d]=day.split('-').map(Number); const dt=new Date(y,m-1,d); dt.setMinutes(min); return dt.toISOString(); }
function minutesOfDay(iso){ const d=new Date(iso); return d.getHours()*60+d.getMinutes(); }
function fmtTime(iso){ const d=new Date(iso); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function fmtDay(day){ const [,m,d]=day.split('-').map(Number); return m+'月'+d+'日'; }
function weekdayCN(day){ const [y,m,d]=day.split('-').map(Number); return ['周日','周一','周二','周三','周四','周五','周六'][new Date(y,m-1,d).getDay()]; }
function addDays(day,n){ const [y,m,d]=day.split('-').map(Number); const dt=new Date(y,m-1,d); dt.setDate(dt.getDate()+n); return dateKey(dt); }
function minToHHMM(min){ return String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0'); }
function addMonths(day,n){ const [y,m,d]=day.split('-').map(Number); const f=new Date(y,m-1+n,1); const last=new Date(f.getFullYear(),f.getMonth()+1,0).getDate(); f.setDate(Math.min(d,last)); return dateKey(f); }
function monthMatrix(day){ const [y,m]=day.split('-').map(Number); const first=new Date(y,m-1,1); const offset=first.getDay(); const start=new Date(y,m-1,1-offset); const out=[]; for(let i=0;i<42;i++){ const d=new Date(start); d.setDate(start.getDate()+i); out.push({key:dateKey(d),day:d.getDate(),inMonth:d.getMonth()===m-1}); } return out; }
function weekDays(day){ const s=addDays(day,-((new Date(...day.split('-').map(Number)).getDay()+6)%7)); return [0,1,2,3,4,5,6].map(n=>addDays(s,n)); }

/* ===== 农历 / 节日 / 节气（与 web/js/contract.js 同源） ===== */
const LUNAR_TABLE=[0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2,0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977,0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970,0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950,0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557,0x06ca0,0x0b550,0x15355,0x04da0,0x0a5d0,0x14573,0x052d0,0x0a9a8,0x0e950,0x06aa0,0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0,0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b5a0,0x195a6,0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570,0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x055c0,0x0ab60,0x096d5,0x092e0,0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5,0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930,0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530,0x05aa0,0x076a3,0x096d0,0x04bd7,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45,0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0];
const L_MONTHS=['正','二','三','四','五','六','七','八','九','十','冬','腊'];
const L_DAYS=['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
const L_FEST={'1-1':'春节','1-15':'元宵','2-2':'龙抬头','5-5':'端午','7-7':'七夕','7-15':'中元','8-15':'中秋','9-9':'重阳','12-8':'腊八','12-23':'小年'};
const S_FEST={'1-1':'元旦','2-14':'情人节','3-8':'妇女节','3-12':'植树节','4-1':'愚人节','5-1':'劳动节','5-4':'青年节','6-1':'儿童节','7-1':'建党节','8-1':'建军节','9-10':'教师节','10-1':'国庆','11-11':'双十一','12-24':'平安夜','12-25':'圣诞'};
const SOLAR_TERMS=[[1,5,'小寒'],[1,20,'大寒'],[2,4,'立春'],[2,19,'雨水'],[3,5,'惊蛰'],[3,20,'春分'],[4,5,'清明'],[4,20,'谷雨'],[5,5,'立夏'],[5,21,'小满'],[6,5,'芒种'],[6,21,'夏至'],[7,6,'小暑'],[7,23,'大暑'],[8,7,'立秋'],[8,23,'处暑'],[9,7,'白露'],[9,23,'秋分'],[10,8,'寒露'],[10,23,'霜降'],[11,7,'立冬'],[11,22,'小雪'],[12,7,'大雪'],[12,21,'冬至']];
function leapMonth(y){ return LUNAR_TABLE[y-1900]&0xf; }
function leapDays(y){ return leapMonth(y)?((LUNAR_TABLE[y-1900]&0x10000)?30:29):0; }
function monthDays(y,m){ return (LUNAR_TABLE[y-1900]&(0x10000>>m))?30:29; }
function lunarYearDays(y){ let sum=348; for(let i=0x8000;i>0x8;i>>=1) sum+=(LUNAR_TABLE[y-1900]&i)?1:0; return sum+leapDays(y); }
function solarToLunar(day){
  const [y,m,d]=day.split('-').map(Number); if(y<1900||y>2050) return null;
  let offset=Math.floor((Date.UTC(y,m-1,d)-Date.UTC(1900,0,31))/86400000);
  let ly=1900,temp=0;
  for(;ly<2051&&offset>0;ly++){ temp=lunarYearDays(ly); offset-=temp; }
  if(offset<0){ offset+=temp; ly--; }
  const leap=leapMonth(ly); let isLeap=false,lm=1;
  for(;lm<13&&offset>0;lm++){
    if(leap>0&&lm===leap+1&&!isLeap){ --lm; isLeap=true; temp=leapDays(ly); }
    else temp=monthDays(ly,lm);
    if(isLeap&&lm===leap+1) isLeap=false;
    offset-=temp;
  }
  if(offset===0&&leap>0&&lm===leap+1){ if(isLeap) isLeap=false; else { isLeap=true; --lm; } }
  if(offset<0){ offset+=temp; --lm; }
  return {year:ly,month:lm,day:offset+1,isLeap:isLeap};
}
function lunarLabel(day){
  const [y,m,d]=day.split('-').map(Number);
  const sf=S_FEST[m+'-'+d]; if(sf) return sf;
  const term=SOLAR_TERMS.find(t=>t[0]===m&&t[1]===d); if(term) return term[2];
  const l=solarToLunar(day); if(!l) return '';
  const lf=L_FEST[l.month+'-'+l.day]; if(lf&&!l.isLeap) return lf;
  if(l.day===1) return (l.isLeap?'闰':'')+L_MONTHS[l.month-1]+'月';
  return L_DAYS[l.day-1]||'';
}

/** 网格项：showPerson=true 用成员颜色+短名（多人视图）；false 用状态颜色（我的日历口径） */
function toGridItems(events, people, meId, showPerson){
  return events.map(function(e){
    const p=(people||[]).find(function(x){return x.id===e.owner_id;});
    const sMin=minutesOfDay(e.start_at), eMin=minutesOfDay(e.end_at);
    const allDay=!!e.all_day||(sMin===0&&eMin>=1439);
    let short='我';
    if(showPerson) short = e.owner_id===meId ? '我' : (p ? p.name.replace(/[（(]我[）)]/g,'').trim() : e.owner_id);
    return {
      id:e.id, owner:e.owner_id, short:short,
      color: showPerson ? (p?p.color:'#94a3b8') : (STATUS_COLOR[e.status]||'#2563eb'),
      title:e.title,
      timeLabel: allDay?'全天':fmtTime(e.start_at)+'–'+fmtTime(e.end_at),
      loc:e.location_text||'',
      allDay:allDay, startMin:allDay?480:sMin, day:dateKey(e.start_at)
    };
  });
}
function gridDayRows(items,day,ws,we){
  ws=ws||480; we=we||1140;
  const rows=[];
  for(let m=ws;m<we;m+=60){
    rows.push({time:minToHHMM(m),items:items.filter(function(it){return it.day===day&&it.startMin>=m&&it.startMin<m+60;})});
  }
  return rows;
}
function gridWeekData(items,anchor,ws,we){
  ws=ws||480; we=we||1140;
  const days=weekDays(anchor);
  const heads=days.map(function(d){return {key:d,label:fmtDay(d),wd:weekdayCN(d),today:d===dateKey()};});
  const rows=[];
  for(let m=ws;m<we;m+=60){
    rows.push({time:minToHHMM(m),cells:days.map(function(d){
      return {day:d,items:items.filter(function(it){return it.day===d&&it.startMin>=m&&it.startMin<m+60;})};
    })});
  }
  return {heads:heads,rows:rows};
}
function gridMonthCells(items,anchor,limit){
  limit=limit||4;
  return monthMatrix(anchor).map(function(c){
    const [y,m,d]=c.key.split('-').map(Number);
    const wd=new Date(y,m-1,d).getDay();
    const evs=items.filter(function(it){return it.day===c.key;});
    return Object.assign({},c,{
      today:c.key===dateKey(),
      weekend: wd===0?'sun':(wd===6?'sat':''),
      lunar: lunarLabel(c.key),
      items:evs.slice(0,limit),
      more:Math.max(0,evs.length-limit)
    });
  });
}

function mergeIntervals(list){
  if(!list.length) return [];
  const a=list.slice().sort((x,y)=>x[0]-y[0]); const out=[a[0].slice()];
  for(let i=1;i<a.length;i++){ const last=out[out.length-1]; if(a[i][0]<=last[1]) last[1]=Math.max(last[1],a[i][1]); else out.push(a[i].slice()); }
  return out;
}
function subtractIntervals(A,B){
  let r=A.map(x=>x.slice());
  B.forEach(([bs,be])=>{ const next=[]; r.forEach(([as,ae])=>{ if(be<=as||bs>=ae){next.push([as,ae]);return;} if(as<bs)next.push([as,bs]); if(be<ae)next.push([be,ae]); }); r=next; });
  return r.filter(([s,e])=>e-s>0);
}
function scoreSlot(s,w){ let sc=100; const h=s/60; if(h>=10&&h<12)sc+=30; else if(h>=14&&h<16)sc+=20; if(s<=w.startMin+30)sc-=15; if(Math.abs(s-w.lunchEnd)<=30)sc-=10; return sc; }

function computeFreeSlots(events,people,day,work,duration){
  work=work||{startMin:540,endMin:1080,lunchStart:720,lunchEnd:780,fullDayBusyStatuses:['out','trip','leave']};
  duration=duration||60;
  const dayE=events.filter(e=>dateKey(e.start_at)===day||dateKey(e.end_at)===day);
  const busy={}; people.forEach(p=>busy[p.id]=[]);
  dayE.forEach(e=>{ if(!busy[e.owner_id])return; let s,en;
    if(e.all_day||(e.status&&work.fullDayBusyStatuses.indexOf(e.status)>=0)){ s=0;en=1440; }
    else { s=Math.max(0,minutesOfDay(e.start_at)); en=Math.min(1440,minutesOfDay(e.end_at)); if(en<=s)en=s+duration; }
    busy[e.owner_id].push([s,en]);
  });
  const merged={}; people.forEach(p=>merged[p.id]=mergeIntervals(busy[p.id]));
  let all=[]; people.forEach(p=>all=all.concat(merged[p.id])); all=mergeIntervals(all);
  let wins=[[work.startMin,work.endMin]];
  wins=subtractIntervals(wins,[[work.lunchStart,work.lunchEnd]]);
  wins=subtractIntervals(wins,all);
  const slots=[];
  wins.forEach(([ws,we])=>{ for(let s=ws;s+duration<=we;s+=30) slots.push({startMin:s,endMin:s+duration,score:scoreSlot(s,work)}); });
  slots.sort((a,b)=>b.score-a.score);
  return {slots,busyByPerson:merged};
}

module.exports = { STATUS,VISIBILITY,OUTDOOR_STATUSES,STATUS_COLOR,uid,dateKey,toISO,minutesOfDay,fmtTime,fmtDay,weekdayCN,addDays,addMonths,monthMatrix,weekDays,minToHHMM,lunarLabel,toGridItems,gridDayRows,gridWeekData,gridMonthCells,computeFreeSlots,mergeIntervals,subtractIntervals };
