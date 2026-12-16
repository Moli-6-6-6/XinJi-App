// 邮箱后缀选项：国内常用 + 国外及港澳台常用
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
  '@gmail.com',
  '@outlook.com',
  '@hotmail.com',
  '@live.com',
  '@icloud.com',
  '@yahoo.com',
  '@yahoo.com.hk',
  '@yahoo.com.tw',
  '@hinet.net',
  '@netvigator.com',
  '@macau.ctm.net',
];

export const DEFAULT_EMAIL_SUFFIX = '@qq.com';

/** 把「账号 + 后缀」拼成完整邮箱；用户直接输入完整邮箱（含 @）时原样使用 */
export function buildEmail(local: string, suffix: string): string {
  const value = String(local || '').trim();
  if (!value) return '';
  if (value.includes('@')) return value.toLowerCase();
  return `${value}${suffix}`.toLowerCase();
}
