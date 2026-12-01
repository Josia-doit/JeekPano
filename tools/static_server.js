// JeekPano 本地静态文件服务器
// 用法: node tools/static_server.js --port 8080 --root F:\JeekPano
// 特性: 静态文件服务 + Range 支持(视频拖动) + 路径遍历防护 + 外部目录挂载
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

function argVal(name, def) {
    const i = process.argv.indexOf('--' + name);
    return (i >= 0 && process.argv[i + 1]) ? process.argv[i + 1] : def;
}
const port = parseInt(argVal('port', '8080'), 10);
const root = path.resolve(argVal('root', '.'));

const MIME = {
    '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
    '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime',
    '.m4v': 'video/x-m4v', '.avi': 'video/x-msvideo',
    '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
    '.wasm': 'application/wasm', '.pdf': 'application/pdf'
};

// makeResolver: 生成 URL 路径 -> 磁盘路径 的解析器
// serveRoot: 前端资源根目录(asar 内或项目根)
// mounts: 外部挂载, 数组元素二选一:
//   { urlPrefix: '/panoramas', dir: 'D:\\app\\panoramas' }  目录前缀映射
//   { fileUrl: '/manifest.json', file: 'D:\\app\\manifest.json' } 单文件映射
// 所有映射都做路径遍历防护, 越界返回 null
function makeResolver(serveRoot, mounts) {
    const base = path.resolve(serveRoot);
    const list = Array.isArray(mounts) ? mounts : [];
    return function resolve(pathname) {
        const clean = decodeURIComponent(pathname).replace(/^\/+/, '');
        // 外部挂载优先
        for (const m of list) {
            if (m.file && m.fileUrl && ('/' + clean) === m.fileUrl) {
                return path.resolve(m.file);
            }
            if (m.dir && m.urlPrefix) {
                const pre = m.urlPrefix.replace(/^\/+|\/+$/g, '');
                if (clean === pre || clean.startsWith(pre + '/')) {
                    const rest = clean.slice(pre.length).replace(/^\/+/, '');
                    const dir = path.resolve(m.dir);
                    const fp = path.normalize(path.join(dir, rest));
                    return (fp === dir || fp.startsWith(dir + path.sep)) ? fp : null;
                }
            }
        }
        // 默认: serveRoot 内
        const fp = path.normalize(path.join(base, clean));
        return (fp === base || fp.startsWith(base + path.sep)) ? fp : null;
    };
}

// startServer: 供 Electron 主进程调用; 返回 Promise<http.Server>
// options: { mounts }
function startServer(port, rootDir, options) {
    const serveRoot = path.resolve(rootDir || root);
    const resolve = makeResolver(serveRoot, options && options.mounts);
    const server = http.createServer((req, res) => {
        try {
            let pathname = url.parse(req.url).pathname;
            if (pathname === '/') pathname = '/viewer.html';
            const filePath = resolve(pathname);
            if (!filePath) {
                res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Forbidden');
                return;
            }
            fs.stat(filePath, (err, stat) => {
                if (err || !stat.isFile()) {
                    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                    res.end('Not Found: ' + pathname);
                    return;
                }
                const ext = path.extname(filePath).toLowerCase();
                const mime = MIME[ext] || 'application/octet-stream';
                const range = req.headers.range;
                if (range) {
                    const m = /bytes=(\d*)-(\d*)/.exec(range);
                    let start = (m && m[1]) ? parseInt(m[1], 10) : 0;
                    let end = (m && m[2]) ? parseInt(m[2], 10) : stat.size - 1;
                    if (isNaN(start) || start < 0) start = 0;
                    if (isNaN(end) || end >= stat.size) end = stat.size - 1;
                    if (start > end) {
                        res.writeHead(416, { 'Content-Range': 'bytes */' + stat.size });
                        res.end();
                        return;
                    }
                    res.writeHead(206, {
                        'Content-Type': mime,
                        'Content-Length': end - start + 1,
                        'Content-Range': 'bytes ' + start + '-' + end + '/' + stat.size,
                        'Accept-Ranges': 'bytes'
                    });
                    fs.createReadStream(filePath, { start: start, end: end }).pipe(res);
                } else {
                    res.writeHead(200, {
                        'Content-Type': mime,
                        'Content-Length': stat.size,
                        'Accept-Ranges': 'bytes'
                    });
                    fs.createReadStream(filePath).pipe(res);
                }
            });
        } catch (e) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Server Error');
        }
    });
    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => {
            server.removeListener('error', reject);
            resolve(server);
        });
    });
}

function panoDirHint(r) {
    return path.join(r, 'panoramas');
}

// 命令行直接运行: 保持原有行为
if (require.main === module) {
    startServer(port, root).then(() => {
        console.log('[JeekPano] 本地服务已启动: http://127.0.0.1:' + port + '/');
        console.log('[JeekPano] 查看器地址: http://127.0.0.1:' + port + '/viewer.html');
        console.log('[JeekPano] 素材根目录: ' + panoDirHint(root));
    }).catch(err => {
        console.error('[JeekPano] 服务启动失败: ' + err.message);
        process.exit(1);
    });
}

module.exports = { startServer, MIME, makeResolver };
