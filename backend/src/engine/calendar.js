const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function weekdayMondayZero(date) {
  const jsDay = date.getUTCDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function weekdayName(weekday) {
  return WEEKDAYS[weekday] ?? "Unknown";
}

export function parseIsoDate(value) {
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

export function monthDates(month) {
  const [year, mon] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return Array.from({ length: last }, (_, index) => {
    const date = new Date(Date.UTC(year, mon - 1, index + 1));
    return formatIsoDate(date);
  });
}

export function isOperatingDay(calendarType, isoDate, isHoliday) {
  const weekday = weekdayMondayZero(parseIsoDate(isoDate));
  if (calendarType === "ALWAYS_OPEN") return true;
  if (calendarType === "DAILY_EXCEPT_HOLIDAY") return !isHoliday;
  if (calendarType === "MON_SAT_EXCEPT_HOLIDAY") return weekday !== 6 && !isHoliday;
  return !isHoliday;
}

export function requiredStaffing(rule, isoDate, isHoliday) {
  if (!isOperatingDay(rule.calendarType, isoDate, isHoliday)) return 0;
  const overrides = rule.dayMinStaffingOverrides || {};
  const weekday = String(weekdayMondayZero(parseIsoDate(isoDate)));
  const override = overrides[weekday];
  return Number.isInteger(override) ? override : Number(rule.minStaffing || 1);
}

export function eachDateInclusive(start, end) {
  const dates = [];
  let cursor = parseIsoDate(start);
  const last = parseIsoDate(end);
  while (cursor <= last) {
    dates.push(formatIsoDate(cursor));
    cursor = new Date(cursor.getTime() + 86400000);
  }
  return dates;
}
