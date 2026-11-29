# 模块路径

- 根目录 `manifest.json`、`index.js`、`style.css`：酒馆安装入口及插件加载清单。
- `plugins/preset-diff/`：更新对照的完整源码和独立扩展入口。
- `plugins/preset-diff/src/core.js`：解析、条目配对、字段差异、报告。
- `plugins/preset-diff/src/app.js`、`styles.css`：界面和交互。
- `plugins/preset-diff/dist/index.html`：酒馆实际加载的单文件页面。
- `plugins/preset-diff/tests/`：核心测试和扩展容器测试页。
- `downloads/`：供手动安装的公开 ZIP。

# 开发约束

导入数据在浏览器内处理。界面按需打开，关闭后释放。
保持各插件的 CSS 和 DOM 标识独立。导入内容以普通文本显示。
修改页面源码后运行根目录的构建和打包脚本。
公开提交按文件清单审查。个人交接、本机路径、配置和凭据保留在仓库之外。
