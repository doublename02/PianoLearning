# 琴阶 PianoStep

[打开网站](https://doublename02.github.io/PianoLearning/) · [从第 1 课开始](https://doublename02.github.io/PianoLearning/#lesson/0)

一个中文钢琴练习网站。6 个阶段、36 节短课，涵盖键盘定位、识谱与节奏、音阶指法、和弦伴奏、双手协作、七和弦与即兴。课程提供概念、练习提示、声音示范和跟弹反馈。练习检查音高与和弦，不评价节奏、力度或手型。建议在实体钢琴上同步练习。

## 演奏

- 点击或触摸琴键，支持多点触控。电脑键盘默认用 Z X C V B N M 弹 C3 至 B3，Q W E R T Y U I 弹 C4 至 C5。黑键快捷键见琴键标注。
- 在自由练习中用八度按钮调整音区，覆盖 A0 至 C8。最左一档从 A0 开始。手机横屏并点右上角放大图标，和弦更容易弹。
- 右上角的设置可打开延音或关闭提示。节拍器支持速度调整和强拍。练习时长按每次连续按键间隔估算，超过 15 秒按新片段计算。
- 声音需要浏览器允许播放。采样加载期间使用合成音。设备静音时请先开启媒体音量。

## 保存与同步

默认在当前站点的浏览器本地存储中自动保存。清除网站数据或退出隐私窗口可能丢失本地记录。

1. 在网站右上角选择「同步进度」，打开 GitHub 令牌创建页面。选择短期有效的 classic token，只勾选 gist 权限。该权限能读写账号下的全部 Gist。不要在聊天、代码或 Issues 中分享令牌。
2. 回到网站输入令牌，点「连接并同步」。应用只向 api.github.com 请求，在当前页面内存中保留令牌，不写入本地存储、Gist 或仓库。刷新后要再次连接。
3. 应用查找或创建含 `pianostep-progress-v1.json` 的 Secret Gist。文件包含完成课程、最近课号与各日按键和时长统计，不含录音。Secret Gist 不列在公开列表中，知晓链接者仍可查看。
4. 连接后自动合并本地与云端的完成记录，按练习会话合并统计。当前课程采用较新的记录。切换设备前可点「立即同步」并等到「已同步」。避免在多台设备同时写入。若同步失败可保留本地数据，网络恢复后重新连接。

## 本地开发和部署

无构建步骤或外部运行时依赖。仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1` 后访问 [本机预览](http://127.0.0.1:8000/)。使用相对路径与 hash 路由，支持 GitHub Pages 项目子目录。

- 主分支为 `main`，发布分支为 `gh-pages`，Pages 选择分支根目录 `/(root)`。更新后运行 `git push origin main main:gh-pages`。
- `courses.js` 定义课程，每一步以空格隔开，和弦用 + 连接，斜杠后的数字是拍数。
- `piano.js` 管理演奏和节拍器，`audio.js` 用 Web Audio 播放采样，`progress.js` 处理本地数据和 Gist 合并，`app.js` 负责页面和跟弹。

## 素材与许可

- 单音采样来自 Alexander Holm 的 [Salamander Grand Piano](https://github.com/Tonejs/audio/tree/master/salamander)，遵循 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。使用 Tone.js 音频库提供的 30 个 MP3 单音，播放时对邻近音高作变调。
- 界面采用 [Lucide](https://lucide.dev/) 图标的子集，见 [LICENSE-lucide.txt](LICENSE-lucide.txt)。首页插画为本项目生成。
- 同步使用 [GitHub Gist API](https://docs.github.com/en/rest/gists/gists)。了解 [Secret Gist 的可见性](https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists)。
