// JeekPano 素材扫描脚本: 递归扫描 panoramas 目录, 识别全景格式, 生成 manifest.json
// 用法: node tools/scan_manifest.js [dataRoot]
// dataRoot 省略时默认项目根(兼容原有命令行用法); Electron 主进程传入外部数据目录
'use strict';
const fs = require('fs');
const path = require('path');

const IMG_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.gif'];
const VIDEO_EXTS = ['.mp4', '.webm', '.mov', '.m4v'];
const FACE_SUFFIX = ['f', 'r', 'b', 'l', 'u', 'd']; // front, right, back, left, up, down

// scan: 扫描指定数据根下的 panoramas, 生成 manifest.json, 返回生成的对象
// 所有路径逻辑基于传入的 root, 不依赖 __dirname (打包后 asar 只读, 数据在外部)
function scan(rootDir) {
    const root = path.resolve(rootDir || path.join(__dirname, '..'));
    const panoDir = path.join(root, 'panoramas');
    const MANIFEST = path.join(root, 'manifest.json');

    // 递归收集文件(相对项目根的路径, 统一 / 分隔)
    function walk(dir, base, out) {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
        for (const ent of entries) {
            if (ent.name.startsWith('.') || ent.name === '$RECYCLE.BIN') continue;
            const full = path.join(dir, ent.name);
            if (ent.isDirectory()) {
                walk(full, base, out);
            } else if (ent.isFile()) {
                out.push(path.relative(base, full).replace(/\\/g, '/'));
            }
        }
        return out;
    }

    function extOf(p) { return path.extname(p).toLowerCase(); }

    function collect() {
        if (!fs.existsSync(panoDir)) { fs.mkdirSync(panoDir, { recursive: true }); }
        const files = walk(panoDir, root, []);
        const imgs = files.filter(f => IMG_EXTS.includes(extOf(f)));
        const vids = files.filter(f => VIDEO_EXTS.includes(extOf(f)));
        const jsons = files.filter(f => extOf(f) === '.json');
        return { imgs, vids, jsons };
    }

    // cubemap 组识别: 返回 { key: 组标识, basePath, faces[6], baseName, sample }
    function detectCubemaps(imgs) {
        const groups = new Map(); // key -> { paths: [] }
        for (const f of imgs) {
            const bn = path.basename(f, path.extname(f));
            // 模式1: name_0 .. name_5 (0=front,1=right,2=back,3=left,4=up,5=down)
            let m = /^(.+)_([0-5])$/.exec(bn);
            if (m) {
                const key = path.join(path.dirname(f), m[1]).toLowerCase();
                if (!groups.has(key)) groups.set(key, { dir: path.dirname(f), base: m[1], map: {} });
                groups.get(key).map['n' + m[2]] = f;
                continue;
            }
            // 模式2: name_f/r/b/l/u/d
            m = /^(.+)_([frblud])$/.exec(bn.toLowerCase());
            if (m) {
                const key = path.join(path.dirname(f), m[1]).toLowerCase();
                if (!groups.has(key)) groups.set(key, { dir: path.dirname(f), base: m[1], map: {} });
                groups.get(key).map['l' + m[2]] = f;
            }
        }
        const result = [];
        for (const [key, g] of groups) {
            const idx = ['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'lf', 'lr', 'lb', 'll', 'lu', 'ld'];
            const faces = new Array(6).fill(null);
            let numMode = true;
            for (let i = 0; i < 6; i++) {
                if (g.map['n' + i]) faces[i] = g.map['n' + i];
                else numMode = false;
            }
            if (!numMode) {
                for (let i = 0; i < 6; i++) {
                    faces[i] = g.map['l' + FACE_SUFFIX[i]] || null;
                }
            }
            if (faces.every(f => f)) {
                result.push({
                    name: path.basename(g.base),
                    type: 'cubemap',
                    basePath: g.dir + '/',
                    faces: faces.map(f => path.basename(f)),
                    relPath: g.dir
                });
            }
        }
        return result;
    }

    function build() {
        const { imgs, vids, jsons } = collect();
        const cubemaps = detectCubemaps(imgs);
        const cubemapFiles = new Set();
        for (const c of cubemaps) {
            for (const f of c.faces) cubemapFiles.add((c.relPath + '/' + f).toLowerCase());
        }
        const singleImgs = imgs.filter(f => !cubemapFiles.has(f.toLowerCase()));
        const panoramas = [];
        for (const c of cubemaps) {
            panoramas.push({
                name: c.name,
                type: 'cubemap',
                basePath: c.basePath,
                faces: c.faces,
                relPath: c.relPath
            });
        }
        for (const f of singleImgs) {
            panoramas.push({
                name: path.basename(f, path.extname(f)),
                type: 'equirectangular',
                path: f,
                relPath: path.dirname(f)
            });
        }
        for (const f of vids) {
            panoramas.push({
                name: path.basename(f, path.extname(f)),
                type: 'video',
                path: f,
                relPath: path.dirname(f)
            });
        }
        for (const f of jsons) {
            panoramas.push({
                name: path.basename(f, path.extname(f)),
                type: 'multires',
                path: f,
                relPath: path.dirname(f)
            });
        }
        const manifest = {
            generated_at: new Date().toISOString(),
            root: root,
            count: panoramas.length,
            panoramas: panoramas
        };
        fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2), 'utf-8');
        return manifest;
    }

    return build();
}

// 命令行直接运行: 保持原有行为
if (require.main === module) {
    const arg = process.argv[2];
    const manifest = scan(arg);
    console.log('[JeekPano] manifest.json 已生成, 共 ' + manifest.count + ' 个全景素材:');
    for (const p of manifest.panoramas) {
        console.log('  - [' + p.type + '] ' + (p.name || p.path));
    }
}

module.exports = { scan };
