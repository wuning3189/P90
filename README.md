# 工具集

一组在浏览器本地运行的 H5 小工具，不依赖构建工具。大部分功能的数据只在当前浏览器中处理，不上传。

## 运行

```bash
npm start        # 等同于 node server.js，然后访问 http://localhost:8000/
```

- 需要 Node.js，不需要安装依赖。端口可用环境变量 `PORT` 修改。
- 服务只监听 `127.0.0.1`，请勿对外开放。
- 部分功能（每日新闻摘要、双色球查询）必须通过本地服务访问。其余功能也可以直接双击 `index.html` 打开。

## 功能

| 功能                            | 目录                    |
| ------------------------------- | ----------------------- |
| Markdown 文档导出（Word / PDF） | `tools/markdown-export` |
| P90 计算（时间码转换）          | `tools/p90`             |
| 二维码生成                      | `tools/qrcode`          |
| URL / Unicode 编解码            | `tools/codec`           |
| 彩票开奖与模拟摇奖              | `tools/lottery`         |
| 影视扭蛋机                      | `tools/wheel`           |
| 影视抽卡                        | `tools/cards`           |
| 每日新闻摘要（需聚合数据 Key）  | `tools/news`            |
| JSON 格式化                     | `tools/json-formatter`  |
| 时间戳转换                      | `tools/timestamp`       |
| 今日诗词                        | `tools/poem`            |
| 塔罗诗签                        | `tools/tarot`           |
| 宠物能量签到                    | `tools/pet-checkin`     |

新增功能：在 `tools/` 下建目录，并在根目录 `index.html` 的 `FEATURES` 数组里追加一项。

## 文档

- 每个功能的详细说明、注意事项和优化建议：[产品说明书以及注意事项.md](产品说明书以及注意事项.md)
- 发布到 GitHub Pages：[docs/教程.md](docs/教程.md)
