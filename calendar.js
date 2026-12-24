// A day is a local civil date encoded at UTC midnight, not an elapsed 24-hour interval.
const dayMs = 86400000;
const firstFolkDay = Date.UTC(2026, 11, 24) / dayMs;
const dayISO = (day) => new Date(day * dayMs).toISOString().slice(0, 10);

// Hong Kong Observatory: https://www.hko.gov.hk/en/gts/time/conversion.htm
// Lunar New Year, leap month, [Qingming in April, winter solstice in December], lunar month lengths.
// Some versions of Intl put the 2027 Lunar New Year a day late.
const almanac = {
  2026: ['2026-02-17', 0, [5, 22], [30, 29, 30, 29, 29, 30, 29, 29, 30, 30, 30, 29]],
  2027: ['2027-02-06', 0, [5, 22], [30, 30, 29, 30, 29, 29, 30, 29, 29, 30, 30, 29]],
  2028: ['2028-01-26', 5, [4, 21], [30, 30, 30, 29, 30, 29, 29, 30, 29, 29, 30, 30, 29]],
  2029: ['2029-02-13', 0, [4, 21], [30, 30, 29, 30, 29, 30, 29, 30, 29, 29, 30, 30]],
  2030: ['2030-02-03', 0, [5, 22], [29, 30, 29, 30, 30, 29, 30, 29, 30, 29, 30, 29]],
  2031: ['2031-01-23', 3, [5, 22], [29, 30, 30, 29, 30, 29, 30, 30, 29, 30, 29, 30, 29]],
  2032: ['2032-02-11', 0, [4, 21], [30, 29, 29, 30, 29, 30, 30, 29, 30, 30, 29, 30]],
  2033: ['2033-01-31', 11, [4, 21], [29, 30, 29, 29, 30, 29, 30, 29, 30, 30, 30, 29, 30]],
  2034: ['2034-02-19', 0, [5, 22], [29, 30, 29, 29, 30, 29, 30, 29, 30, 30, 29, 30]],
  2035: ['2035-02-08', 0, [5, 22], [30, 29, 30, 29, 29, 30, 29, 29, 30, 30, 29, 30]],
  2036: ['2036-01-28', 6, [4, 21], [30, 30, 29, 30, 29, 29, 30, 29, 29, 30, 29, 30, 30]],
};
const lunarFormatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
  timeZone: 'UTC',
  month: 'long',
  day: 'numeric',
});

function lunarDate(day) {
  const date = new Date(day * dayMs);
  const year = date.getUTCFullYear();
  let row = almanac[year];
  if (!row || day < Date.parse(row[0]) / dayMs) row = almanac[year - 1];
  let month;
  let number;
  if (row) {
    const [start, leap, , lengths] = row;
    let offset = day - Date.parse(start) / dayMs;
    for (const [i, length] of lengths.entries()) {
      if (offset < length) {
        const m = leap && i >= leap ? i - 1 : i;
        month = `${leap && i === leap ? '闰' : ''}${'正二三四五六七八九十冬腊'[m]}月`;
        number = offset + 1;
        break;
      }
      offset -= length;
    }
  }
  if (!month) {
    if (lunarFormatter.resolvedOptions().calendar !== 'chinese') return '';
    const parts = lunarFormatter.formatToParts(date);
    month = parts
      .find((part) => part.type === 'month')
      .value.replace('十一月', '冬月')
      .replace('十二月', '腊月')
      .replace(/^一月$/, '正月');
    number = Number(parts.find((part) => part.type === 'day').value);
  }
  const name =
    number % 10 === 0
      ? ['初十', '二十', '三十'][number / 10 - 1]
      : '初十廿'[Math.floor(number / 10)] + '一二三四五六七八九'[(number % 10) - 1];
  return month + name;
}

const lunarFestivals = {
  正月初一: '春节',
  正月十五: '元宵节',
  五月初五: '端午节',
  七月初七: '七夕',
  八月十五: '中秋节',
  九月初九: '重阳节',
};
const fixedFestivals = {
  '01-01': '元旦',
  '02-14': '情人节',
  '03-08': '妇女节',
  '04-23': '世界读书日',
  '05-01': '劳动节',
  '05-04': '青年节',
  '05-20': '520',
  '06-01': '儿童节',
  '06-21': '世界音乐日',
  '09-10': '教师节',
  '10-01': '国庆节',
  '12-24': '平安夜',
  '12-25': '圣诞节',
  '12-31': '跨年夜',
};

function festivalFor(day) {
  const date = new Date(day * dayMs);
  const month = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  const week = Math.ceil(d / 7);
  const weekday = date.getUTCDay();
  const terms = almanac[date.getUTCFullYear()]?.[2];
  const lunar = lunarDate(day);
  if (lunarFestivals[lunar]) return lunarFestivals[lunar];
  if (lunar.startsWith('腊月') && lunarDate(day + 1) === '正月初一') return '除夕';
  if (month === 4 && d === terms?.[0]) return '清明';
  if (month === 12 && d === terms?.[1]) return '冬至';
  if (month === 5 && week === 2 && weekday === 0) return '母亲节';
  if (month === 6 && week === 3 && weekday === 0) return '父亲节';
  if (month === 11 && week === 4 && weekday === 4) return '感恩节';
  return fixedFestivals[dayISO(day).slice(5)] || '';
}

// Reserve festival cards before filling ordinary days, so each lyric occurs only once per cycle.
const festivalCards = new Map();
folkQuotes.forEach((quote, index) => {
  if (quote[6]) festivalCards.set(quote[6], index);
});
const folkYears = new Map();
function folkYear(day) {
  const date = new Date(day * dayMs);
  let year = date.getUTCFullYear();
  if (day < Date.UTC(year, 11, 24) / dayMs) year--;
  if (folkYears.has(year)) return folkYears.get(year);
  const start = Date.UTC(year, 11, 24) / dayMs;
  const end = Date.UTC(year + 1, 11, 24) / dayMs;
  const days = new Map();
  const reserved = new Set();
  for (let n = start; n < end; n++) {
    const festival = festivalFor(n);
    const index = festivalCards.get(dayISO(n).slice(5)) ?? festivalCards.get(festival);
    days.set(n, { festival, index });
    if (index !== undefined) reserved.add(index);
  }
  const regular = folkQuotes.map((_, i) => i).filter((i) => !reserved.has(i));
  let cursor = year - 2026;
  for (const card of days.values()) {
    if (card.index === undefined) card.index = regular[cursor++ % regular.length];
  }
  folkYears.set(year, days);
  return days;
}
