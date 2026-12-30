import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { onRequest } from '../functions/proxy/[[path]].js';
import vercel from '../api/proxy/[...path].mjs';
import { handler as netlify } from '../netlify/functions/proxy.mjs';

// 特意包含非 UTF-8 字节，防止代理再次将海报按文本读取。
const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x80, 0xff, 0xd9]);
const password = 'poster-test';
const auth = createHash('sha256').update(password).digest('hex');
const headers = { 'Content-Type': 'image/jpeg' };

test('Cloudflare 跳过旧文本缓存，使用豆瓣来源并保留图片字节', async t => {
    const cover = 'https://img9.doubanio.com/view/cover.jpg';
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(url, cover);
        assert.equal(options.headers.get('referer'), 'https://movie.douban.com/');
        return new Response(bytes, { headers });
    });
    const kv = { get: async () => JSON.stringify({ headers: JSON.stringify(headers), body: 'old' }) };
    const response = await onRequest({
        request: new Request(`https://example.org/proxy/${encodeURIComponent(cover)}?auth=${auth}`),
        env: { PASSWORD: password, AEGOT_PROXY_KV: kv }
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
});

test('Vercel 返回 Buffer，Netlify 返回带标志的 base64；文本接口仍返回 JSON 字符串', async t => {
    const previous = process.env.PASSWORD;
    process.env.PASSWORD = password;
    t.after(() => {
        if (previous === undefined) delete process.env.PASSWORD;
        else process.env.PASSWORD = previous;
    });
    const server = createServer((req, res) => {
        if (req.url === '/json') res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
        else res.writeHead(200, headers).end(bytes);
    });
    server.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await once(server, 'listening');
    const path = name => `/proxy/${encodeURIComponent(`http://127.0.0.1:${server.address().port}/${name}`)}`;
    const res = {
        setHeader() { return this; }, status(code) { this.code = code; return this; },
        send(body) { this.body = body; }
    };
    await vercel({ method: 'GET', headers: {}, url: `${path('poster')}?auth=${auth}`, query: { auth } }, res);
    assert.equal(res.code, 200);
    assert.deepEqual(res.body, bytes);
    const request = name => netlify({ httpMethod: 'GET', headers: {}, path: path(name), queryStringParameters: { auth } });
    const image = await request('poster');
    assert.equal(image.isBase64Encoded, true);
    assert.deepEqual(Buffer.from(image.body, 'base64'), bytes);
    const json = await request('json');
    assert.equal(json.isBase64Encoded, false);
    assert.equal(json.body, '{}');
});
