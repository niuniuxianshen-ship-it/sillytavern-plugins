# 更新对照 v0.1.0

一个酒馆 UI 扩展。比较新旧预设、世界书和 JSON 文件，查看新增、删除、正文及设置的变化。

## 使用

安装后，在酒馆的扩展菜单或扩展设置中点击「更新对照」。
分别选择旧版和新版 JSON，结果会自动出现。
没有文件时，可以先点击「预设示例」或「世界书示例」。

- Windows 宽屏采用左右对照。
- 安卓窄屏采用合并视图。旧版删除部分标红，新版新增部分标绿。
- 可筛选新增、删除、修改和未变条目。可搜索标题、字段和正文。
- Markdown 报告包含全部差异，界面的搜索和筛选不会删减报告。
- 原文件保持原样。当前版本提供对比和报告，修改需在酒馆中自行处理。

文件在浏览器内处理。无需模型 API。关闭面板会清空本次导入的数据。

## 安装方式

推荐从酒馆扩展管理器安装插件合集：

```text
https://github.com/niuniuxianshen-ship-it/sillytavern-plugins
```

下面也提供独立 ZIP 的手动安装方式。两种方式选择一种即可。

1. 解压仓库 `downloads/` 中的 `preset-diff-v0.1.0.zip`，得到 `preset-diff` 文件夹。
2. 把整个文件夹放到运行酒馆的设备上：`SillyTavern/data/default-user/extensions/preset-diff`。
3. 其他酒馆账户需把 `default-user` 换成实际账户文件夹。
4. 刷新酒馆。检查扩展列表是否出现「更新对照」，再打开扩展菜单中的同名入口。

路径应直接包含 `preset-diff/manifest.json`，避免多套一层文件夹。
也可放到 `SillyTavern/public/scripts/extensions/third-party/preset-diff`，供该酒馆的全部账户使用。

手机通过浏览器访问电脑上的酒馆时，只需在电脑服务端安装一次。
安卓本机运行酒馆时，扩展应放到安卓那份酒馆的对应目录。
封装 APK 需要提供第三方扩展安装功能。其私有目录通常不能从手机文件管理器直接访问。

酒馆的「安装扩展」输入框通常接收 GitHub 仓库地址，不能把本地 ZIP 路径填进去。
仓库地址和安装包请使用本文给出的入口。

## 支持范围

- 酒馆提示词预设：`prompts`、`prompt_order` 和其他顶层字段。
- 生成参数预设：按全部字段比较。
- 世界书：`entries` 为对象或数组。支持酒馆和常见角色书 JSON 的条目结构。
- 普通 JSON：按字段路径比较。普通数组按索引比较。
- 不读取 PNG 角色卡和 ZIP 备份。单个 JSON 最大 8 MB。

预设先按唯一 `identifier` 配对，再按唯一名称配对。
世界书先按唯一标题，再按唯一 UID，最后按唯一关键词配对。
配对是启发式判断。重复标识无法唯一对应时，保留为新增和删除，不会丢弃条目。
详情会显示匹配依据。

提示词定义数组换位置不计为变化；实际启用与排列在「启用顺序」中单独比较。
世界书的容器键变化不计为内容变化，UID 和 order 变化仍会显示。
未识别的字段照常比较。对象键的排列不影响结果。

统计以命名条目、顶层设置字段和完整启用顺序各计一项。
超长正文会限制界面预览，报告保留完整内容。
导出的报告包含实际对比内容，分享前请检查其中的信息。

## 验证状态

核心比较逻辑通过 16 项测试。
已用浏览器检查单文件页面的文件导入、示例、筛选、搜索、版本交换和报告下载。
扩展入口通过独立容器测试页检查，已验证菜单、设置入口、面板内文件选择、父页面报告下载及关闭后资源释放。
实际 Windows 酒馆加载和安卓真机导入、保存仍需验收。不同安卓封装的下载实现可能不同。

## 开发

无需安装 npm 依赖。需要 Node.js 18 及以上和 Python 3。

```text
node --test tests/core.test.cjs
node build.cjs
python package.py
```

`dist/index.html` 也可用于独立试用。其功能与扩展内的页面相同。
修改页面源码后，需要重新构建和打包。插件合集的构建命令见仓库根目录说明。

## 来源与许可证

本项目代码独立实现，使用 MIT 许可证，见 LICENSE。

- [酒馆扩展官方文档](https://docs.sillytavern.app/for-contributors/writing-extensions/)：扩展清单与挂载约定。
- [SillyTavern](https://github.com/SillyTavern/SillyTavern)，AGPL-3.0：格式与字段参考。未复制其程序代码。
- [SillyTavern-Preset-Editor](https://github.com/chantling/SillyTavern-Preset-Editor)：功能思路参考。该项目未授予代码复用许可，本项目未复制其代码。
- [Radix Colors](https://github.com/radix-ui/colors)，MIT：颜色与色阶用途参考。没有引入远程资源。
