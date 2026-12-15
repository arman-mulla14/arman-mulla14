// Deterministic sample GitHub dataset used only when profile/data/github.json is absent.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatDateIso(date) {
  return date.toISOString().slice(0, 10);
}

export function buildSampleData(username = 'arman-mulla14') {
  const rand = mulberry32(20261215);
  const weeksCount = 53;
  const endDate = new Date('2026-12-15T00:00:00Z');
  // Find Sunday of endDate's week, then step back 52 weeks so week 53 ends cleanly on endDate.
  const endWeekSunday = new Date(endDate);
  endWeekSunday.setUTCDate(endWeekSunday.getUTCDate() - endWeekSunday.getUTCDay());
  const startDate = new Date(endWeekSunday);
  startDate.setUTCDate(startDate.getUTCDate() - (weeksCount - 1) * 7);

  const weeks = [];
  let totalContributions = 0;

  // Define a clear 21-day longest streak around late summer and an active 7-day current streak.
  for (let w = 0; w < weeksCount; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const idx = w * 7 + d;
      const cur = new Date(startDate);
      cur.setUTCDate(startDate.getUTCDate() + idx);
      if (cur > endDate) break;

      const dateStr = formatDateIso(cur);
      let count = 0;

      if (w >= 33 && w <= 35) {
        // Guaranteed 21-day longest streak window
        count = 3 + Math.floor(rand() * 7);
      } else if (w === weeksCount - 1 || (w === weeksCount - 2 && d >= 5)) {
        // Active current streak up to Dec 15
        count = 2 + Math.floor(rand() * 5);
      } else {
        const roll = rand();
        const weekdayBoost = d >= 1 && d <= 5 ? 0.14 : -0.08;
        if (roll + weekdayBoost > 0.42) {
          if (roll > 0.9) count = 8 + Math.floor(rand() * 5);
          else if (roll > 0.74) count = 4 + Math.floor(rand() * 4);
          else if (roll > 0.56) count = 2 + Math.floor(rand() * 2);
          else count = 1;
        }
      }

      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
      totalContributions += count;
      days.push({
        date: dateStr,
        count,
        level,
        weekday: cur.getUTCDay()
      });
    }
    if (days.length) {
      weeks.push(days);
    }
  }

  const flatDays = weeks.flat();
  let longest = { length: 0, startDate: null, endDate: null };
  let run = { length: 0, startDate: null, endDate: null };
  for (const day of flatDays) {
    if (day.count > 0) {
      if (run.length === 0) run = { length: 1, startDate: day.date, endDate: day.date };
      else {
        run.length += 1;
        run.endDate = day.date;
      }
      if (run.length >= longest.length) longest = { ...run };
    } else {
      run = { length: 0, startDate: null, endDate: null };
    }
  }

  let idx = flatDays.length - 1;
  let currentLength = 0;
  let currentEnd = null;
  let currentStart = null;
  while (idx >= 0 && flatDays[idx].count > 0) {
    if (!currentEnd) currentEnd = flatDays[idx].date;
    currentStart = flatDays[idx].date;
    currentLength += 1;
    idx -= 1;
  }

  return {
    isSample: true,
    username,
    followers: 42,
    stats: {
      commits: 486,
      prs: 29,
      issues: 16,
      stars: 54,
      repos: 24
    },
    languages: [
      { name: 'JavaScript', size: 380000 },
      { name: 'Dart', size: 260000 },
      { name: 'Python', size: 190000 },
      { name: 'PHP', size: 110000 },
      { name: 'HTML', size: 60000 }
    ],
    calendar: {
      totalContributions,
      weeks,
      currentStreak: {
        length: currentLength,
        startDate: currentStart,
        endDate: currentEnd
      },
      longestStreak: longest
    }
  };
}
