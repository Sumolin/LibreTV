import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function loadScript(file, context = {}) {
    runInNewContext(readFileSync(new URL(`../js/${file}`, import.meta.url), 'utf8'), context);
    return context;
}

const { rankSearchResults } = loadScript('search.js');

test('完整片名、前缀、包含、其他结果依次显示，同组短片名优先', () => {
    const titles = ['幕后花絮', '再看流浪地球', '流浪地球：幕后', '流浪地球2', '流浪地球'];
    const results = rankSearchResults(titles.map(vod_name => ({ vod_name })), '流浪地球');
    assert.deepEqual(results.map(item => item.vod_name),
        ['流浪地球', '流浪地球2', '流浪地球：幕后', '再看流浪地球', '幕后花絮']);
});

test('兼容全角、大小写、空格和标点；同分不按来源字母重排', () => {
    const items = [
        { vod_name: 'A World of Avatar' },
        { vod_name: 'ＡＶＡＴＡＲ', source_name: 'Z' },
        { vod_name: 'Avatar', source_name: 'A' },
        { vod_name: null }
    ];
    assert.deepEqual(rankSearchResults(items, '《ava tar》'), [items[1], items[2], items[0], items[3]]);
    assert.deepEqual(rankSearchResults(items, '...'), items);
});

test('豆瓣海报使用鉴权代理，失败后直连一次，最后使用本地占位图', async () => {
    const { loadPoster } = loadScript('ui.js', {
        URL, PROXY_URL: '/proxy/', document: { addEventListener() {} },
        window: { ProxyAuth: { addAuthToProxyUrl: async url => `${url}?auth=test` } }
    });
    const img = {};
    const cover = 'https://img1.doubanio.com/view/a.jpg';
    await loadPoster(img, cover);
    assert.equal(img.src, `/proxy/${encodeURIComponent(cover)}?auth=test`);
    img.onerror();
    assert.equal(img.src, cover);
    img.onerror();
    assert.equal(img.src, '/image/poster.svg');
    assert.equal(img.onerror, null);
    await loadPoster(img, '//example.org/cover.jpg');
    assert.equal(img.src, 'https://example.org/cover.jpg');
    await loadPoster(img, undefined);
    assert.equal(img.src, '/image/poster.svg');
});
