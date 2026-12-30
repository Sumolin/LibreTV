const CUSTOMER_SITES = {
    qiqi: {
        api: 'https://www.qiqidys.com/api.php/provide/vod',
        name: '七七资源',
    },
    jinying: {
        api: 'https://jyzyapi.com/provide/vod/from/jinyingm3u8/at/json',
        name: '金鹰资源',
    },
    hongniu: {
        api: 'https://www.hongniuzy2.com/api.php/provide/vod/from/hnm3u8',
        name: '红牛资源',
    }
};

// 调用全局方法合并
if (window.extendAPISites) {
    window.extendAPISites(CUSTOMER_SITES);
} else {
    console.error("错误：请先加载 config.js！");
}
