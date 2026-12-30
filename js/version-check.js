// 只显示本站部署的版本，不请求远程仓库或插入更新提示。
async function showFooterVersion() {
    const label = document.getElementById('footer-version');
    if (!label) return;

    try {
        const response = await fetch('/VERSION.txt', { cache: 'no-store' });
        if (!response.ok) throw new Error('无法读取版本号');
        const version = (await response.text()).trim();
        if (!/^v?\d+(?:\.\d+)*$/i.test(version)) throw new Error('版本号格式错误');
        label.textContent = `v${version.replace(/^v/i, '')}`;
    } catch {
        // 无法读取构建版本时使用当前发行版号。
        label.textContent = 'v1.1.0';
    }
}

showFooterVersion();
