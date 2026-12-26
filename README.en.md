# Page Shield

[简体中文](README.md) | English

Page Shield is a Zotero 10 add-on for hiding PDF headers, footers, and margins. It closes up the gaps between pages so you can read without scrolling through as much blank space. It leaves the PDF and your annotations untouched.

[Download the add-on](https://github.com/Ahusm/zotero-page-shield/releases/latest)

## Screenshots

| Before | After |
| :---: | :---: |
| [![Before enabling Page Shield](docs/screenshots/before.png)](docs/screenshots/before.png) | [![After enabling Page Shield](docs/screenshots/after.png)](docs/screenshots/after.png) |

Click either image to view it at full resolution.

### Settings

![Page Shield settings panel in Zotero](docs/screenshots/settings.png)

Click the Page Shield icon in the top-right corner of the reader to open the settings. The interface is currently in Chinese.

Sample PDF: Lee, J.-G., Kim, D.-H., & Lee, J. H. (2023). *Proactive Fault Diagnosis of a Radiator: A Combination of Gaussian Mixture Model and LSTM Autoencoder*. [Sensors, 23(21), 8688](https://doi.org/10.3390/s23218688). © 2023 the authors, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Shown with and without display cropping. The original PDF was not edited.

## Features

- Crop each edge independently. Drag the sliders or enter the percentages directly.
- Trim the blank space left by cropping, set the page gap, and fit the remaining content to the reader width (continuous single-page mode).
- Optionally leave the first page untouched.
- Remember settings for each PDF. Save presets for reuse across documents.
- Changing the layout keeps you near your current reading position. Click Restore (恢复原样) to undo the cropping.

## Installation

Download the XPI file from [Releases](https://github.com/Ahusm/zotero-page-shield/releases). Open the add-on manager in Zotero 10 and choose Install Add-on From File.

Open a PDF and click the Page Shield icon in the reader toolbar. Tick Enable for this document (对当前文献启用) and adjust the margins. Click outside the panel or press Esc to close it.

## Build and test

- `bootstrap.js`: add-on entry point; `core.js`: settings and cropping logic; `runtime.js`: reader integration; `panel.js`: settings panel.
- Run `python build.py` to create the XPI in the parent directory of the repository. Python is not required to use the installed add-on.
- Run `python tests/browser_test.py` to test page geometry, controls, and cross-frame events. Windows Edge is used by default; set the `BROWSER` environment variable to use another Chromium-based browser. These tests use mock Zotero and PDF.js interfaces; they do not open PDFs in Zotero.

## License

[GPL-3.0-only](LICENSE)
