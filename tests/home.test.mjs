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

// 这里只模拟浏览器事件与持久化接口，不依赖额外的 DOM 测试库。
function themePage({ dark = false, saved = null, blocked = false } = {}) {
    const listeners = {};
    const listen = (name, fn) => { listeners[name] = fn; };
    const system = { matches: dark, addEventListener: listen };
    const root = { dataset: {} };
    const meta = {};
    const button = { addEventListener: listen, setAttribute(name, value) { this[name] = value; } };
    const menu = { addEventListener(name, fn) { listen('select', fn); } };
    const store = new Map([['aegot.tv.theme', saved]]);
    const localStorage = {
        getItem(key) { if (blocked) throw new Error('blocked'); return store.get(key); },
        setItem(key, value) { if (blocked) throw new Error('blocked'); store.set(key, value); },
        removeItem(key) { if (blocked) throw new Error('blocked'); store.delete(key); }
    };
    loadScript('theme.js', {
        localStorage,
        document: {
            documentElement: root, addEventListener: listen,
            querySelector: selector => selector === '[data-theme-toggle]' ? button : meta,
            getElementById: () => menu
        },
        window: { matchMedia: () => system, addEventListener: listen }
    });
    const initial = root.dataset.theme;
    listeners.DOMContentLoaded();
    return { system, initial, root, meta, listeners, button, menu, store };
}

test('首屏随系统变化，手动选择后保持偏好，恢复跟随后清除覆盖', () => {
    const { initial, system, root, meta, listeners, button, menu, store } = themePage({ dark: true });
    assert.equal(initial, 'dark');
    assert.equal(meta.content, '#131b2b');
    assert.equal(button['aria-label'], '切换到浅色模式');
    assert.equal(menu.value, 'system');
    system.matches = false;
    listeners.change();
    assert.equal(root.dataset.theme, 'light');
    listeners.click();
    assert.equal(store.get('aegot.tv.theme'), 'dark');
    assert.equal(menu.value, 'dark');
    listeners.change();
    assert.equal(root.dataset.theme, 'dark');
    menu.value = 'system';
    listeners.select();
    assert.equal(store.has('aegot.tv.theme'), false);
    assert.equal(root.dataset.theme, 'light');
    assert.equal(meta.content, '#252b3e');
});

test('影视页共享已保存的主题，跨标签切换、清除设置和返回缓存页均同步', () => {
    const { initial, store, listeners, root, menu } = themePage({ saved: 'dark' });
    assert.equal(initial, 'dark');
    store.set('aegot.tv.theme', 'light');
    listeners.storage({ key: 'aegot.tv.theme' });
    assert.equal(root.dataset.theme, 'light');
    store.set('aegot.tv.theme', 'dark');
    listeners.pageshow({ persisted: true });
    assert.equal(root.dataset.theme, 'dark');
    store.clear();
    listeners.storage({ key: null });
    assert.equal(menu.value, 'system');
    assert.equal(root.dataset.theme, 'light');
});

test('偏好无效或存储受限时仍可使用系统色和手动切换', () => {
    assert.equal(themePage({ saved: 'invalid', dark: true }).initial, 'dark');
    const { root, listeners, menu } = themePage({ blocked: true });
    listeners.click();
    assert.equal(root.dataset.theme, 'dark');
    menu.value = 'system';
    listeners.select();
    assert.equal(root.dataset.theme, 'light');
});
