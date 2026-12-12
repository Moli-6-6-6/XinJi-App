// 节假日字典：用于「节日专属角色转账」触发判断
// 阳历节日用 MM-DD；农历节日（春节/端午/七夕/中秋）写死 2026、2027 两年的阳历日期

const SOLAR_HOLIDAYS: Record<string, string> = {
  '01-01': '元旦',
  '02-14': '情人节',
  '03-08': '妇女节',
  '04-01': '愚人节',
  '05-01': '劳动节',
  '05-20': '520',
  '06-01': '儿童节',
  '09-10': '教师节',
  '10-01': '国庆节',
  '12-24': '平安夜',
  '12-25': '圣诞节',
};

// MM-DD -> { 年份: 节日名 }，农历节日对应的阳历日期（2026 今年 / 2027 明年）
const LUNAR_HOLIDAYS: Record<string, Record<number, string>> = {
  '02-17': { 2026: '春节' },
  '06-19': { 2026: '端午节' },
  '08-19': { 2026: '七夕节' },
  '09-25': { 2026: '中秋节' },
  '02-06': { 2027: '春节' },
  '06-09': { 2027: '端午节' },
  '08-08': { 2027: '七夕节' },
  '09-15': { 2027: '中秋节' },
};

function mmdd(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${m}-${day}`;
}

/** 返回今天命中的节日名称，未命中返回 null */
export function todayHolidayName(): string | null {
  const now = new Date();
  const key = mmdd(now);
  if (SOLAR_HOLIDAYS[key]) return SOLAR_HOLIDAYS[key];
  const lunar = LUNAR_HOLIDAYS[key];
  if (lunar && lunar[now.getFullYear()]) return lunar[now.getFullYear()];
  return null;
}

/** 今天是否为节假日 */
export function isHolidayToday(): boolean {
  return todayHolidayName() !== null;
}

/** 本地日期 YYYY-MM-DD，用于 localStorage 防重复 key（与 isHolidayToday 同口径） */
export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 转账倒计时：expiresAt 为 ISO 字符串；返回展示文本与是否过期 */
export function formatCountdown(
  expiresAt: string | undefined,
  nowMs: number,
): { text: string; expired: boolean } {
  if (!expiresAt) return { text: '', expired: false };
  const diff = Date.parse(expiresAt) - nowMs;
  if (Number.isNaN(diff)) return { text: '', expired: false };
  if (diff <= 0) return { text: '已过期', expired: true };
  const total = Math.floor(diff / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { text: `剩余 ${pad(h)}:${pad(m)}:${pad(s)}`, expired: false };
}
