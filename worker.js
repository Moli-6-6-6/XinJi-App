export default {
  async fetch(request, env, ctx) {
    const GITHUB_USER = "Moli-6-6-6";
    const GITHUB_REPO = "XinJi-App";
    const FILE_NAME = "app-release.apk";

    try {
      const apiUrl = `https://api.github.com/repos/${GITHUB_USER}/${GITHUB_REPO}/releases/latest`;
      const apiResponse = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'Cloudflare-Worker-Proxy',
          'Accept': 'application/vnd.github.v3+json'
        }
      });

      if (!apiResponse.ok) {
        return new Response(`获取版本信息失败`, { status: 500 });
      }

      const releaseInfo = await apiResponse.json();
      const targetAsset = releaseInfo.assets.find(asset => asset.name === FILE_NAME);

      if (!targetAsset) {
        return new Response(`未找到 ${FILE_NAME} 文件`, { status: 404 });
      }

      const targetUrl = targetAsset.browser_download_url;
      const response = await fetch(targetUrl, {
        headers: {
          'User-Agent': request.headers.get('User-Agent') || 'Mozilla/5.0'
        }
      });

      const newHeaders = new Headers(response.headers);
      newHeaders.set("Content-Disposition", `attachment; filename="${FILE_NAME}"`);
      newHeaders.set("Access-Control-Allow-Origin", "*");

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: newHeaders
      });
    } catch (error) {
      return new Response(`代理下载出错: ${error.message}`, { status: 500 });
    }
  },
};
