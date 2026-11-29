# 酒馆插件合集

用于存放自制 SillyTavern 插件，面向 Windows 电脑和安卓手机。

## 当前插件

| 插件 | 用途 | 状态 |
| --- | --- | --- |
| [更新对照](plugins/preset-diff/) | 比较新旧预设、世界书和 JSON，查看新增、删除及修改，导出报告 | v0.1.0 试用版 |

电脑宽屏采用左右对照。手机窄屏采用合并差异视图，旧版删除标红，新版新增标绿。
文件在浏览器内处理，无需模型 API。

## 在酒馆里安装

打开酒馆的「扩展」→「安装扩展」，填写下面的仓库地址：

```text
https://github.com/niuniuxianshen-ship-it/sillytavern-plugins
```

安装完成后刷新酒馆，从扩展菜单或扩展设置中点击「更新对照」。
可以先用内置示例体验，再选择自己的新旧 JSON 文件。
扩展管理器中的名称是「酒馆插件合集」。

手机通过浏览器访问电脑上的酒馆时，只需在电脑服务端安装一次。
安卓本机版或封装 APK 需支持标准酒馆第三方扩展。

## 手动安装

下载 [更新对照 ZIP](https://github.com/niuniuxianshen-ship-it/sillytavern-plugins/raw/refs/heads/main/downloads/preset-diff-v0.1.0.zip)，解压后把 `preset-diff` 文件夹放入酒馆的 `data/<账户>/extensions/`，再刷新酒馆。
常见默认账户目录为 `data/default-user/extensions/`。
同一个插件选择仓库安装或独立 ZIP 安装中的一种即可。

## 验证范围

更新对照已通过 16 项核心逻辑测试，并在浏览器中检查了桌面和窄屏布局、文件选择、搜索、筛选、报告下载和面板关闭。
扩展接口使用独立容器测试页验证。
真实 Windows 酒馆和安卓真机的安装、文件选择及保存仍需验收，暂不承诺适配所有安卓封装版本。

## 源码与开发

各插件存放在 `plugins/` 下，根目录清单提供统一安装入口。
当前只包含更新对照。添加后续插件时，更新根目录加载清单和本页目录。

无需安装 npm 依赖。使用 Node.js 18 及以上和 Python 3：

```text
npm test
npm run build
npm run package
```

代码使用 MIT 许可证。参考项目与兼容边界见各插件说明。
