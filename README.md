# JeekPano

本地全景图查看器。双击运行，独立窗口，不用开浏览器，也不用装 Node 或任何运行环境。

支持等距柱状全景（equirectangular）、立方体贴图（cubemap）和视频，打开即可拖拽查看。

## 功能

- 独立桌面窗口，没有地址栏和浏览器界面
- 素材放在程序旁边的 `panoramas/` 文件夹，随时增删，点「刷新素材」即可
- 侧栏素材列表 + 最近浏览历史（可一键清空）
- 视频播放控制：播放/暂停、进度拖动、静音
- 鼠标拖拽查看、滚轮缩放、一键恢复 100%
- 可直接把本地图片/视频拖进窗口打开
- 无边框窗口：右上角最小化 / 最大化 / 关闭，顶部整条可拖拽

## 快速开始

1. 下载 `JeekPano-1.0.0-win-x64.zip`
2. 解压到任意文件夹
3. 双击 `JeekPano.exe`
4. 往同级的 `panoramas/` 里放全景图或视频，点界面上的「刷新素材」

程序会自动扫描素材并建立索引。首次运行自带两张示例图。

### 素材目录结构

```
JeekPano.exe
manifest.json           ← 自动生成，不用手动改
panoramas/
  equirect/             ← 等距柱状全景图
  cubemap/              ← 立方体贴图（六面）
  video/                ← 视频
```

子目录可以随意组织，程序会递归扫描。

## 从源码构建

需要 Node.js 22 或更高版本。

```bash
npm install
npm run dist
```

产物在 `dist/win-unpacked/`，整个文件夹拷走即可分发。

开发调试：

```bash
npm start
```

## 项目结构

| 路径 | 说明 |
|---|---|
| `viewer.html` | 界面与交互逻辑 |
| `app/` | Electron 主进程与预加载脚本 |
| `src/js/` | 全景渲染核心（renderer.js / viewer-core.js） |
| `src/css/` | 样式与图标 |
| `tools/` | 素材扫描、本地服务、打包钩子 |
| `panoramas/` | 示例素材（打包时复制到 exe 同级） |
| `icon.svg` | 应用图标源文件 |

## 许可证

JeekPano 采用 MIT 许可证，详见 `COPYING`。

核心渲染代码衍生自 Pannellum（作者 Matthew Petroff，MIT 许可证），其版权声明按许可证要求完整保留在 `COPYING` 和源码文件头中。
