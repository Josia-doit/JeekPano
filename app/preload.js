// JeekPano Electron preload: 安全暴露有限 API 给渲染进程
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('jeekPano', {
    // 窗口控制
    minimize: () => ipcRenderer.send('win:minimize'),
    toggleMaximize: () => ipcRenderer.send('win:maximize'),
    close: () => ipcRenderer.send('win:close'),
    isMaximized: () => ipcRenderer.invoke('win:is-maximized'),
    onMaxChanged: (callback) => {
        ipcRenderer.on('win:max-changed', (event, value) => callback(value));
    },
    // 业务
    rescan: () => ipcRenderer.invoke('app:rescan'),
    dataDir: () => ipcRenderer.invoke('app:data-dir'),
    // 环境标记
    isElectron: true
});
