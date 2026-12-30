// 海报 CDN 只接受豆瓣电影页的来源；其他站点沿用各平台原来的策略。
export function upstreamReferer(targetUrl, fallback) {
    const { hostname } = new URL(targetUrl);
    return hostname.endsWith('.doubanio.com') ? 'https://movie.douban.com/' : fallback;
}

export function isImage(contentType) {
    return /^image\//i.test(contentType);
}
