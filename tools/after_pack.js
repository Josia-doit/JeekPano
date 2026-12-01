// electron-builder afterPack 钩子
// 把示例素材复制到产物根目录(exe 同级), 让用户首次运行就有内容可看;
// 打包产物内为只读 asar, 素材必须放在 exe 同级的可写目录
'use strict';
const fs = require('fs');
const path = require('path');

module.exports = async function afterPack(context) {
    const appOutDir = context.appOutDir;              // 例如 dist/win-unpacked
    // electron-builder 各版本 context 字段名不一, 兜底用 cwd(打包时即项目根)
    const projectDir = context.projectDir || context.packager?.projectDir || process.cwd();
    const srcPano = path.join(projectDir, 'panoramas');
    const dstPano = path.join(appOutDir, 'panoramas');

    if (fs.existsSync(srcPano)) {
        copyDir(srcPano, dstPano);
        console.log('[JeekPano] 示例素材已复制到: ' + dstPano);
    }
    // 首次运行所需的空白 manifest, 主进程启动时会重新扫描覆盖
    const manifest = path.join(appOutDir, 'manifest.json');
    if (!fs.existsSync(manifest)) {
        fs.writeFileSync(manifest, JSON.stringify({ generated_at: '', root: '', count: 0, panoramas: [] }, null, 2), 'utf-8');
    }
};

function copyDir(src, dst) {
    fs.mkdirSync(dst, { recursive: true });
    for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
        if (ent.name.startsWith('.')) continue;
        const s = path.join(src, ent.name);
        const d = path.join(dst, ent.name);
        if (ent.isDirectory()) copyDir(s, d);
        else if (ent.isFile()) fs.copyFileSync(s, d);
    }
}
