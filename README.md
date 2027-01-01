# Codex Work Studio

把这台 Mac 上最近七天的 Codex 任务变成一间可以走进去的 3D 像素工作室。

[下载 Mac 版](https://github.com/Ruoyi-Chen/codex-work-studio/releases/latest) · [观看 37 秒演示](https://github.com/Ruoyi-Chen/codex-work-studio/releases/download/v1.3.3/studio-tour.mp4) · [使用指南](docs/guide.md) · [数据与隐私](#数据与隐私)

[![工作室全景，走廊连接两间工作间和 Pip 的办公室](docs/media/studio.png)](docs/media/studio-tour.mp4)

收起时，桌宠在屏幕右下角排成一列。**点左边的小人看工作间动画，点右边的文字卡直接打开 Codex 原会话**。想回到刚才的画面，点底部「工作室」。

展开后，点工牌打开 Codex，点小人看动画，点电脑在工作室内继续对话。点一扇门，老板 Pip 会沿走廊走过去。

**图里的人物、任务和消息都是虚构示例。** 安装包不含账号、会话、工作目录或登录凭据。正常启动后，应用从当前 Mac 用户的 Codex 读取工位数据。

## 任务看板与工作间

点击右上角「任务看板」或按 ⌘B，选「等我处理」就能在一个列表里看到待回复的问题。点任务直达 Codex 原会话，点房间名查看整个工作间。

![任务看板示例，展示进度、待确认的问题和工作分类](docs/media/board.png)

- 工作室先按工作类型分房。可以编辑关键词、新建分类，或手动指定某个任务的去处。
- 收起后再展开，Pip 会留在原处，对话、视角和筛选也会保留。想看所有房间时点「全景」。
- 悬停工牌可以查看任务摘要。桌宠也会显示进度或等你处理的问题。
- 在窗口底部「音效」里试听完成、待协助提示，调节音量或静音。

看板、分类、现场恢复和音效从 1.4.0 开始提供。小人与文字卡分开点击从 1.4.1 开始提供。若下载页仍是更早的版本，可按下方说明从源码构建。

## 安装与试用

支持 Apple 芯片 Mac，系统版本为 macOS 13 或更高。工作室是独立项目，使用真实工位需要这台 Mac 上已有可用的 Codex。

1. 在 [Releases](https://github.com/Ruoyi-Chen/codex-work-studio/releases/latest) 下载 macOS arm64 压缩包，解压并把 `Codex Work Studio.app` 拖入「应用程序」。
2. 打开并登录本机 Codex，再启动工作室。没有合适的工位时，可在「员工名单」手动加入会话。
3. 点击右上角「收起」，或切换到其他应用。拖动桌宠可以挪位置，右键可以复位或退出。

发布包使用本地临时签名，未经过 Apple 公证。若系统限制运行，可按下方步骤自行构建。

**只想看看效果？** 在「终端」运行以下命令。演示模式不读本机会话，发送、附件和麦克风均关闭。

```sh
open -n "/Applications/Codex Work Studio.app" --args --demo
```

## 一眼看清谁在等你

<table>
  <tr>
    <td align="center" valign="top"><img src="docs/media/pet-working.png" alt="四个桌面工位，红灯和黄灯" width="244"><br>待协助和进行中</td>
    <td align="center" valign="top"><img src="docs/media/pet-complete.png" alt="Kai 已完成未读，Ruby 和 Theo 已完成已读" width="244"><br>同样已完成，蓝灯未读，绿灯已读</td>
  </tr>
</table>

| 工位灯 | 屏幕显示 | 含义 |
| --- | --- | --- |
| 🔴 红 | 待协助 | 有问题、审批或失败需要查看 |
| 🟡 黄 | 进行中 | 员工正在处理任务，有计划时显示完成步数 |
| 🔵 蓝 | 已完成 | 最新一轮回复还没读 |
| 🟢 绿 | 已完成 | 已经读过最新回复 |

点顶部灯色可筛选，再点一次恢复全景。长回复滚到末尾才会熄掉蓝灯。切走后再回来，可以继续看原来的位置和草稿。

## 串门和对话

[![Pip 从办公室走向工作间](docs/media/doors.gif)](docs/media/studio-tour.mp4)

- 每个主会话对应一位员工，自动过滤随口问答。支持改名、移出和重新聘用。开除员工仅在本机隐藏工位，原会话保留。
- 工作时会敲键盘，空闲时会离座接水、读书、浇花、玩游戏。点门或地面可以走动，点「回办公室」让 Pip 回到自己的房间。
- 工位支持 Markdown 表格、代码、历史分页和独立草稿。可输入文字、粘贴图片、引用本机文件，或将中英文语音转成可编辑文字。模型切换、接管和审批在原会话处理。

![Pip 走到 Luna 身后，查看像素花园的计划和表格](docs/media/visit.png)

<table>
  <tr>
    <td width="50%"><img src="docs/media/chat.png" alt="聊天面板和消息输入框"></td>
    <td width="50%"><img src="docs/media/dictation.png" alt="模拟听写，自行确认后才会发送"></td>
  </tr>
  <tr><td align="center">工位对话</td><td align="center">听写草稿，使用模拟转写事件</td></tr>
</table>

<details>
<summary>Pip 的表情和员工休息区</summary>

![Pip 的正面、侧面和开心表情](docs/media/pip.png)

![员工接水，工位状态保留](docs/media/break.png)

</details>

## 数据与隐私

- 工作室只读查询当前用户的 `~/.codex`，也支持本机设置的 `CODEX_HOME`。本地会话结构可能随客户端版本变化。没有本机记录时不会连接其他人的账号。
- 工位名称、名单、分类规则、手动分配、音效设置、上次位置和工作室已读记录保存在本机偏好里。Codex 里的已读变化会反映到桌宠。工作室不会回写原会话的已读状态。
- 只有主动发送时，工作室才会把消息和选中的附件交给本机 Codex，后续由原会话按其设置处理。图片作为图片传递，普通文件和文件夹以本机路径引用。应用没有单独的消息服务器。
- 听写使用 macOS 本机语音识别。首次点击麦克风会申请权限，收起窗口时停止录音。转写文字进入草稿，用户确认后才会发送。
- 分享屏幕或录制演示时，建议使用 `--demo`。普通模式会在桌面展示真实任务标题和对话内容。

## 从源码构建

需要 Apple 命令行开发工具和 Node.js。项目在 Node.js 24 上构建和测试。

```sh
npm ci
npm test
npm run build
npm run demo
```

构建产物在 `dist/Codex 工作室.app`。正常双击即可使用本机数据。`npm run package` 会从空目录构建发布包并验证签名。完整测试命令和操作说明见[使用指南](docs/guide.md)。

| 代码 | 功能 |
| --- | --- |
| [本机数据](native/StudioData.swift) | 最近七天的会话、已读回执、公开消息和状态 |
| [工作分类](src/groups.js) 和 [任务看板](src/board.js) | 自动分房、手动调动、进度和待处理问题 |
| [摘要](src/brief.js) 和 [音效](src/sound.js) | 本机摘句和短提示音 |
| [消息队列](native/Relay.swift) | 用本机 Codex 进程将消息送回原会话 |
| [听写](native/Voice.swift) 和 [附件](native/Attachments.swift) | 麦克风权限、本机转写、图片和文件引用 |
| [场景](src/stage.js) 和 [寻路](src/path.js) | 三维镜头、门、走廊和工位 |
| [示例数据](src/demo.js) 和 [录制脚本](tests/movie.cjs) | 在隔离的浏览器页面生成演示素材 |
