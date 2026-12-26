# Page Shield · 页眉页脚隐藏

简体中文 | [English](README.en.md)

读 PDF 时，重复的页眉页脚和大片留白往往占据了不少屏幕空间，尤其是连续阅读的时候。Page Shield 可以在 Zotero 10 的 PDF 阅读器中隐藏这些区域，缩短页与页之间的距离。原始 PDF 和批注不会受到影响。

[下载插件](https://github.com/Ahusm/zotero-page-shield/releases/latest)

## 实机展示

以下图片为实机效果展示

| 开启前 | 开启后 |
| :---: | :---: |
| [![开启前](docs/screenshots/before.png)](docs/screenshots/before.png) | [![开启后](docs/screenshots/after.png)](docs/screenshots/after.png) |

点击可查看高清对比图片

### 设置面板

![Page Shield 设置面板](docs/screenshots/settings.png)

点击阅读器右上角的插件图标即可打开设置面板。

演示文献：Lee, J.-G., Kim, D.-H., & Lee, J. H. (2023). *Proactive Fault Diagnosis of a Radiator: A Combination of Gaussian Mixture Model and LSTM Autoencoder*. [Sensors, 23(21), 8688](https://doi.org/10.3390/s23218688)。© 2023 作者，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。截图仅调整了 PDF 的显示范围及页间距，原文未作修改。

## 功能

- 分别调节页眉、页脚和左右边缘的隐藏范围，可拖动滑块，也可直接输入数值。
- 隐藏后收缩空白区域，自定义页间距，正文可以重新适应页宽（连续单页模式）。
- 支持跳过首页，保留完整封面。
- 每篇文献的设置单独保存，也可以保存一套预设，在其他文献中直接使用。
- 调整布局时尽量保留原来的阅读位置；点击「恢复原样」即可取消裁剪。

## 安装

从 [Releases](https://github.com/Ahusm/zotero-page-shield/releases) 下载 XPI 文件，在 Zotero 的插件管理器中选择从文件安装插件即可。

打开 PDF 后，点击阅读器右上角的 Page Shield 图标，勾选「对当前文献启用」。调整好裁剪范围后，点击面板外的任意位置或按 Esc 关闭面板。

## 构建与测试

- `bootstrap.js`：插件入口；`core.js`：配置及裁剪逻辑；`runtime.js`：阅读器集成；`panel.js`：设置面板。
- 执行 `python build.py`，XPI 文件将生成在项目的上一级目录。安装插件后无需 Python。
- 执行 `python tests/browser_test.py` 可运行浏览器回归测试，覆盖页面几何、按钮和跨框架事件。默认使用 Windows Edge，也可以通过 `BROWSER` 指定 Chromium 浏览器。该测试模拟 Zotero 和 PDF.js 的接口，与直接使用 Zotero 打开 PDF 的实机测试不同。

## 许可证

[GPL-3.0-only](LICENSE)
