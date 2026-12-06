// 邮箱后缀选项：先只放国内常用，以后加 Gmail/Outlook 只需往数组里加一项
export const EMAIL_SUFFIXES = [
  '@qq.com',
  '@foxmail.com',
  '@163.com',
  '@126.com',
  '@yeah.net',
  '@sina.com',
  '@sina.cn',
  '@139.com',
  '@aliyun.com',
];

export const DEFAULT_EMAIL_SUFFIX = '@qq.com';

/** 把「账号 + 后缀」拼成完整邮箱；用户直接输入完整邮箱（含 @）时原样使用 */
export function buildEmail(local: string, suffix: string): string {
  const value = String(local || '').trim();
  if (!value) return '';
  if (value.includes('@')) return value.toLowerCase();
  return `${value}${suffix}`.toLowerCase();
}
