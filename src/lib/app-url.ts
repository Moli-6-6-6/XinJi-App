// 站点正式域名：分享 / 邀请链接一律用它。
// 这样不管用户是在 APK 里、在预览域名里、还是本地开发，
// 复制出去的链接永远指向最新线上版本，而不是某个冻结的预览快照或 localhost。
export const APP_BASE_URL = 'https://xinjiai.co.uk';

export function appUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${APP_BASE_URL}${clean}`;
}
