// JeekPano Electron 主进程
// 职责: 无边框窗口 + 内嵌静态服务 + 素材扫描 + IPC 窗口控制
'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { startServer } = require('../tools/static_server.js');
const { scan } = require('../tools/scan_manifest.js');

let mainWindow = null;
let server = null;
let dataDir = null;      // 可写数据目录: 打包后=exe 同级, 开发时=项目根
let assetDir = null;     // 只读前端资源: 打包后=asar 内, 开发时=项目根

// 判断运行环境: app.isPackaged 在打包后为 true
function resolveDirs() {
    if (app.isPackaged) {
        dataDir = path.dirname(app.getPath('exe'));
        assetDir = app.getAppPath();           // asar 内部路径
    } else {
        dataDir = path.join(__dirname, '..');
        assetDir = dataDir;
    }
}

// 准备素材目录结构
function prepareDirs() {
    for (const sub of ['equirect', 'cubemap', 'video', 'multires']) {
        fs.mkdirSync(path.join(dataDir, 'panoramas', sub), { recursive: true });
    }
}

// 找一个可用端口: 让 OS 分配(传 0), 从 server.address() 拿实际端口
async function startHttpServer() {
    const mounts = [
        { urlPrefix: '/panoramas', dir: path.join(dataDir, 'panoramas') },
        { fileUrl: '/manifest.json', file: path.join(dataDir, 'manifest.json') }
    ];
    // 端口 0 = OS 自动分配, 避免端口占用冲突
    server = await startServer(0, assetDir, { mounts });
    return server.address().port;
}

function createWindow(url) {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 820,
        minWidth: 900,
        minHeight: 600,
        frame: false,             // 无边框
        show: false,
        backgroundColor: '#1b1e23',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            webSecurity: true
        }
    });

    mainWindow.loadURL(url);
    mainWindow.once('ready-to-show', () => mainWindow.show());

    // 外部链接交给系统浏览器, 不在应用内开新窗口
    mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
        if (/^https?:/.test(target)) shell.openExternal(target);
        return { action: 'deny' };
    });

    // 最大化状态变化时通知渲染进程同步按钮图标
    mainWindow.on('maximize', () => {
        if (mainWindow) mainWindow.webContents.send('win:max-changed', true);
    });
    mainWindow.on('unmaximize', () => {
        if (mainWindow) mainWindow.webContents.send('win:max-changed', false);
    });

    mainWindow.on('closed', () => { mainWindow = null; });
}

// ---------- IPC: 窗口控制 ----------
ipcMain.on('win:minimize', () => { if (mainWindow) mainWindow.minimize(); });
ipcMain.on('win:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
});
ipcMain.on('win:close', () => { if (mainWindow) mainWindow.close(); });

ipcMain.handle('win:is-maximized', () => !!(mainWindow && mainWindow.isMaximized()));

// ---------- IPC: 业务 ----------
// 重新扫描素材(对应界面「刷新素材」按钮)
ipcMain.handle('app:rescan', () => {
    try {
        const manifest = scan(dataDir);
        return { ok: true, count: manifest.count };
    } catch (e) {
        return { ok: false, error: e.message };
    }
});
// 返回数据目录, 便于界面提示用户素材放哪
ipcMain.handle('app:data-dir', () => dataDir);

// ---------- 生命周期 ----------
app.whenReady().then(async () => {
    resolveDirs();
    prepareDirs();
    try {
        const manifest = scan(dataDir);   // 启动时先扫一次
        const port = await startHttpServer();
        createWindow('http://127.0.0.1:' + port + '/viewer.html');
        console.log('[JeekPano] 就绪, 端口 ' + port + ', 素材 ' + manifest.count + ' 个, 数据目录 ' + dataDir);
    } catch (e) {
        dialog.showErrorBox('JeekPano 启动失败', e && e.message ? e.message : String(e));
        app.quit();
    }
});

// 单窗口工具: 关窗即退出, 同时关闭 HTTP 服务
app.on('window-all-closed', () => {
    if (server) { try { server.close(); } catch (e) {} }
    app.quit();
});
