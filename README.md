# Coda 聚合音乐播放器 (Android Capacitor 工程)

基于 Coda 与 MusicFree 开源理念整合打造的跨音源音乐播放器，已完成模块化拆分与 Android 原生打包工程配置。

## 目录结构

- `www/index.html`、`www/styles.css`、`www/tailwind.css`、`www/app.js`：离线零外部 CDN 阻塞的完整前端应用
- `android/`：Capacitor 6 原生安卓工程（内置 Media3/ExoPlayer 前台播放服务 `CodaPlaybackService`、原生 MediaSession 通知栏/锁屏/原生灵动岛、音频焦点与拔耳机暂停、以及可选系统级悬浮灵动岛 `FloatingIslandOverlayService`）
- `.github/workflows/build-apk.yml`：推送至 GitHub 自动编译并产出可安装 `.apk` 的云端构建脚本

## 本地开发与验证

```bash
npm install
npm run build:css
npm run verify
npx cap sync android
```

## 云端自动打包 APK（GitHub Actions）

1. 将本目录推送到任意 GitHub 仓库的 `main` 或 `master` 分支。
2. 打开仓库的 **Actions** 页面，等待 **Build Coda Android APK** 工作流完成（也可点击 **Run workflow** 手动触发）。
3. 在构建详情页底部的 **Artifacts** 中下载 `Coda-Music-Player-Debug-APK`，解压即可在安卓手机安装 `.apk`。
