// 在首屏绘制之前应用配色，避免打开播放器时闪白。
(() => {
    const key = 'aegot.tv.theme';
    const root = document.documentElement;
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const modes = ['light', 'dark'];
    let preference = 'system';
    let toggle, selector;

    function apply(mode) {
        preference = modes.includes(mode) ? mode : 'system';
        const dark = preference === 'system' ? system.matches : preference === 'dark';
        root.dataset.theme = dark ? 'dark' : 'light';
        if (themeColor) themeColor.content = dark ? '#131b2b' : '#252b3e';
        if (toggle) {
            const label = dark ? '切换到浅色模式' : '切换到深色模式';
            toggle.title = label;
            toggle.setAttribute('aria-label', label);
        }
        if (selector) selector.value = preference;
    }

    function choose(mode) {
        apply(mode);
        try {
            if (preference === 'system') localStorage.removeItem(key);
            else localStorage.setItem(key, preference);
        } catch { /* 存储受限时仍可在当前页切换 */ }
    }

    function sync() {
        let stored = preference;
        try { stored = localStorage.getItem(key); } catch { /* 使用内存中的偏好 */ }
        apply(stored);
    }

    sync();
    system.addEventListener('change', () => {
        if (preference === 'system') apply('system');
    });
    window.addEventListener('storage', event => {
        if (event.key === key || event.key === null) sync();
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted) sync();
    });
    document.addEventListener('DOMContentLoaded', () => {
        toggle = document.querySelector('[data-theme-toggle]');
        selector = document.getElementById('themePreference');
        apply(preference);
        toggle?.addEventListener('click', () => choose(root.dataset.theme === 'dark' ? 'light' : 'dark'));
        selector?.addEventListener('change', () => choose(selector.value));
    });
})();
