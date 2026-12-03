# 数电交互实验平台

在浏览器中插装芯片、逐孔接线、观察逻辑电平，并用四通道教学示波器测量。纯静态 HTML/CSS/JavaScript，无登录、后端、国外字体或 CDN 依赖。

## 使用

在线：把 dist 目录内容部署到静态网站主机，首页为 index.html。Windows、macOS、Linux 上使用现代 Edge、Chrome、Firefox 或 Safari。不同电脑的电路不会自动同步，请使用“导出电路 / 导入电路”。

离线：下载数电实验平台.html，直接用浏览器打开。源代码包解压后也可打开 dist/index.html。JavaScript必须开启；若浏览器禁止本地存储，请导出电路保存。

## 开发与构建

不需要 npm 安装。Python 3 运行 python scripts/build.py，生成 release/ 下的离线 HTML、可公开分发的源码 ZIP、以及网站部署 ZIP（根目录 index.html）。

Node.js 运行以下检查：

```sh
node tests/engine.cjs
node tests/presets.cjs
node tests/history.cjs
node tests/timer-wiring.cjs
```

## 文件

- dist/app.js：接线、器件、记录与本机保存。
- dist/engine.js：四态数字仿真与标准555定时网络近似。
- dist/board-data.js、board.jpg：实验台端点与面板。
- dist/scope.js：四通道教学示波器。
- dist/course.js、presets.js：课程指导和练习电路。
- tests/：引擎、预设、历史回放及555接线回归检查。

## 仿真范围

教学预习用途，不能代替实物测量。数字电路按零延迟四态求解；555支持标准单稳态、多谐振荡器定时接线、串联定时电阻和手动参数，不支持任意模拟网络。暂未实现蜂鸣器声音、完整FPGA、噪声、器件公差、损坏或真实负载。示波器为教学模拟，并非厂商固件。

## 公开部署与大陆访问

运行所需资源全部同站加载，不需要访问国外CDN。实际访问速度和可达性取决于托管服务、域名和访客网络；开源并不自动产生公网网址。选择面向大陆的服务并按服务要求绑定域名。不得把有有效期的预览地址冒充长期访问地址。

## 协议

原创源代码按 MIT 协议开放，见 LICENSE.txt。用户提供的实验台照片及第三方品牌、资料仍保留原有权利，不在MIT授权范围内；未打包教材、个人测量记录或聊天附件。此项目与参考设备厂商无隶属关系。

## GitHub Pages 网页

仓库 Settings → Pages → Build and deployment，Source 选择 Deploy from a branch，Branch 选择 main、/(root)，点击 Save。部署完成后的地址为 https://vectra117.github.io/digital-lab/ 。根目录入口将跳转到 dist/。未启用或未完成部署前，此地址不会提供平台。GitHub Pages 在部分网络可能访问不稳定，离线版无需网络。
