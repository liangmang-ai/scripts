# xjjd（小鸡舰队出击）常用脚本

## 1. 修复 Chrome 左侧限时活动不显示

- 脚本文件：[xjjd-activity-fix.user.js](./xjjd-activity-fix.user.js)
- 一键安装（安装 Tampermonkey 后点击 Raw 链接）：
  https://raw.githubusercontent.com/liangmang-ai/scripts/main/userscripts/xjjd/xjjd-activity-fix.user.js

### 原理说明
支付宝小游戏 PC 容器（`wanyiwan.top`）连接游戏服 WebSocket 时使用默认 `binaryType = "blob"`，登录瞬间会连续推送 `360KB`/`110KB` 等大帧及相邻小帧。Chrome 高版本下小 `Blob` 异步转码速度快于大 `Blob`，导致协议帧乱序、客户端漏发后续限时活动拉取请求。

本脚本通过串行保序分发游戏 WebSocket 的 `message` 事件（仅对 `> 8KB` 大包留出 `120ms` 间隔），在不拖慢加载速度的前提下彻底解决该问题，适用于不同设备。
