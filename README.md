# Page Shield · 页眉页脚隐藏

版本 0.1.1，面向 Zotero 桌面版 10.0.x 的实验性插件。未在真实 Zotero 客户端运行验证。

## 安装使用

1. Zotero → 工具 → 插件 → 齿轮 → 从文件安装插件，选择 `page-shield-0.1.1.xpi`。
2. 关闭并重新打开 PDF 标签页（必要时重启 Zotero）。工具栏出现一枚带上下横线的页面图标。
3. 点击图标，勾选启用，调整顶部、底部、左右侧百分比（0–35%，精度 0.1%）。默认上下各 8%，关闭状态，保留首页。拖动滑块会即时启用预览。
4. 设置自动按附件保存。右键 PDF 页面也可开关；恢复原样可清空范围。保存为预设、应用预设提供单个本机可复用模板，不会自动应用到其他文献。

## 实现

使用 Zotero Reader `renderToolbar` 和 `createViewContextMenu` 接入 UI，通过 PDF.js viewer 的 CSS `clip-path: inset(...)` 裁剪 `.page[data-page-number]`。不调整 PDF 页面尺寸、缩放、滚动间距和批注坐标，不写入 PDF、数据库条目或批注。隐藏区域不再显示，但文本仍保留，搜索、复制、打印和导出不保证排除被隐藏文字。这不是 PDF 涂黑/脱敏工具。

通过私有 `_internalReader`、`_primaryView`、`_secondaryView`、`_iframeWindow` 及 DOM fallback 找到内嵌 PDF.js 文档；每 800ms 检查打开的阅读器与分屏，仅在样式变化时写入。禁用时移除插件样式和界面，停止计时器。Zotero 负责注销插件事件。配置存于本机偏好设置，以 libraryID 和 attachment key 为索引，不经网络或同步。卸载时保留偏好，以便重装恢复。

## 参考来源

- Crop to Margin (MIT): https://github.com/waelitani/crop-to-margin — 参考 PDF.js 页面级 CSS 裁剪及阅读器接入方式。
- MarginFit (MIT): https://github.com/SeptYagu/zotero-margin-fit — 参考非破坏性显示与生命周期设计。
- Zotero 开发者文档: https://www.zotero.org/support/dev/zotero_7_for_developers
- Zotero reader: https://github.com/zotero/reader/blob/master/src/pdf/pdf-view.js

本项目独立实现手动百分比遮挡、设置面板及配置管理，不打包上述插件代码。

## 构建和测试

无 npm 依赖。Node.js 运行 `node tests/test.cjs`；Python 3 运行 `python build.py`，在项目上一级生成 XPI。静态语法检查和模拟运行测试覆盖 CSS、范围校验、首页例外、附件配置隔离、重开、分屏、关闭及卸载清理。未测试实际 Zotero UI、跨 compartment 行为、真实 PDF 渲染、批注交互及与其他裁剪插件的兼容性。建议先关闭其他裁剪类插件再测试；阅读模式重新排版不在支持范围内。

如不显示按钮或遮挡不生效：检查 Zotero 版本、是否是 PDF 原始页面模式、重开 PDF，然后查看 Zotero 帮助 → 调试输出日志，搜索 `[Page Shield]`。反馈版本、截图和错误信息。请勿在重要工作中依赖未经验证的插件。

## 0.1.1 安装兼容性修复

- 按 Zotero 10 官方文档设置 `10.0.*`，本次仅声明 10.0.x 兼容。
- 补齐必需的 `update_url`：使用保留的 `.invalid` 域名占位，不提供远程更新；自动检查可能显示更新不可用，需手动安装新版。
- 启动不再要求 `Components` 全局变量存在，优先使用 `ChromeUtils.waiveXrays`，新增启动诊断。
- 尚未在真实 Zotero 10.0.10 环境验证安装及界面。
