# CmdPad 插件需求说明(Tabby 终端)— 当前实现版

> 本文档是 CmdPad 插件(v2,0.3.x)的**最终需求/规格**,基于开发与踩坑后的实际行为整理,供后续维护与迭代参考。
> 项目目录:`D:\CmdPad\new-CmdPad`;目标环境:Tabby 1.0.235(Electron,Angular 15);依赖 `tabby-core` / `tabby-terminal` / `tabby-settings` 1.0.231-nightly.0。

## 1. 目标

一个 Tabby 终端插件:在 **SSH 终端**的 toolbar(Reconnect 那一行)注入一个 **CmdPad** 按钮,点击弹出**独立浮动多行命令编辑器**,一键把多行命令发送进终端。作用域:**当前终端** / **所有 SSH 终端(广播)**。

## 2. 核心功能需求

### 2.1 按钮注入
- **仅 SSH 会话显示**(本地 shell / 串口 / telnet 不显示)。
- 位置:终端 toolbar 内,优先插在 Reconnect 按钮右边。
- 注入采用**守护式**:每 500ms 检查一次,条件就绪才注入,按钮被重渲染清掉就重注,连续几拍稳定才停(上限约 10s)。—— 因为启动恢复的 SSH 会话,`sshSession`/DOM/toolbar 可能晚于 `attach()` 就绪。
- 受"启用开关"控制,开关**即时生效**(已打开终端立刻补回/移除按钮,无需重启)。

### 2.2 浮动面板
- **非模态、无遮罩、点击穿透**(面板外空白处点击到终端,不关面板)。
- 面板**可拖拽**(拖标题栏)、**可缩放**(拖右下角)。
- 打开后**自动聚焦文本框**。
- 默认尺寸 **660×450**(设置里可改);默认锚点 **右侧垂直居中**(可配左中/正中)。
- **打开无闪烁**:位置写进 `windowClass`(`cmdpad-anchor-*`)让 CSS 首帧即配置位置;尺寸在打开时同步套用,首帧即配置尺寸(不能先渲染 CSS 默认 660×450 再跳)。
- 拖拽**不能跳位**:按下鼠标时先把当前屏幕位置固化成像素 left/top,再清掉锚点的 transform/right(否则居中面板一拖就跳到 left:50% 处)。

### 2.3 作用域与命令执行
- 文本框支持多行;每行作为一条命令,行尾补 `\r` 模拟回车。
- **Current**:发到**当前激活的终端**,不限类型(SSH/本地/串口/telnet 都行),跟随标签切换实时变化。
  - **若当前激活的标签不是终端(如设置页):禁止执行,弹出对话框**
    `Non-Session Terminal is not allowed to execute command`,命令**不发送、文本框保留**。
- **All(broadcast)**:发到**所有 SSH 终端**(不含本地 shell),各发一份。
- 执行成功才**清空文本框**(被禁止时保留);面板**保持打开**(× / Cancel / ESC / 再点按钮 才关)。
- 空文本框点 Execute:不崩、不发送、不弹确认。

### 2.4 Target 指示条(面板顶部)
- 一行提示当前执行目标,执行前一目了然;**整行带明显外框 + 目标值套内框**(0.2.8)。
- **Current 模式**:显示当前激活的会话名(取标签标题,兜底 SSH `user@host:port`,再兜底 profile)。绿色调(安全)。
  - **同名会话去重**:存在同名会话(复制标签)时,按标签条顺序自动追加 `(k/N)`,如 `user@host (1/3)` / `(2/3)` / `(3/3)`;增删/拖动实时重算。
- **All 模式**:显示 `All SSH terminals — broadcast to N tab(s) — risky`,N = 当前 SSH 会话数(实时)。**琥珀色**警示。
- **All 模式双重视觉警示**:面板边框描红 + 标题栏红底。
- 实时刷新:订阅 `tabsChanged$`;打开后短暂轮询(会话连上后尽快显示正确终端名)。

### 2.5 广播前确认
- **广播开关(0.3.0 新增)**:设置页 **Enable broadcast** 默认**关**;关着时面板下拉里**没有 All 选项**(只能 Current),设置里也不涉及 exclude。
- **Exclude terminals(0.3.0 新增)**:选 All 后出现多选列表,列出所有 SSH 终端(同名克隆按 `(k/N)` 显示),默认不排除任何会话;勾选的会话**不执行**广播命令。
- All 模式 + 文本框非空,点 Execute → 先弹**二次确认框**(`animation:false` 保证立即弹出)。
- 确认框显示行数 N 与终端数 M:`Send N command line(s) to ALL M SSH terminals? This cannot be undone.`;**M = SSH 总数 − 已排除数**。
- 点 **Confirm broadcast** 才发送;点 **Cancel / ×** 不发送。
- Current 模式不弹确认;All + 空文本也不弹。

### 2.6 设置项(设置页)
- **Enable CmdPad button**:勾选框,默认勾选,控制按钮显隐,即时生效。
- **Enable broadcast (All SSH terminals)**:勾选框,默认**不勾选**;控制面板下拉里是否出现广播选项(0.3.0 新增)。
- **Panel width (px)** / **Panel height (px)**:默认 660 / 450,步长 10,范围 280–1200 / 200–900;留空回退默认。
- **Panel position**:右中 / 左中 / 正中,默认右中。
- **设置变更自动保存**(改动防抖 500ms 后 `save()`,组件销毁时兜底立即保存),重启后保留。

## 3. 技术实现要点(已验证)

| 关注点 | 实现 |
|--------|------|
| 按钮注入 | `tabby-terminal` 的 `TerminalDecorator.attach()`,守护式注入 |
| 设置页 | `tabby-settings` 的 `SettingsTabProvider`;`ConfigProvider` 提供默认值 |
| 配置命名空间 | `config.store.cmdpad.*` |
| 命令注入 | **`tab.sendInput(payload)`**(1.0.235 正确 API,会回显);老版本退回 `session.write`/`sendData` |
| 终端枚举 | 顶层 `app.tabs` 是 `SplitTabComponent`,必须 `getAllTabs()` 展开;当前用 `getFocusedTab()` |
| 标签事件 | 订阅 `AppService.tabsChanged$` 刷新 Target |
| 面板宿主 | 组件宿主元素需设 `display:flex` 撑高,否则 textarea 不填满面板 |
| 循环依赖 | 面板组件不 import service,经 `CmdPadActions` 接口由 service 注入自身 |

## 4. 开发中踩过的坑(避免复发)

1. **`ConfigService.store` 是 `ConfigProxy` 不是普通对象**:`store.cmdpad` 是 getter-only 属性,整体赋值会抛 TypeError → 设置页空白。只能绑定、不能替换。
2. **命令注入必须用 `tab.sendInput()`**:直接 `session.write()` 不会回显到屏幕(表现为"命令发了但终端没显示")。
3. **启动恢复的 SSH 会话按钮不出来**:`sshSession`/DOM/toolbar 晚于 attach 就绪,注入不能"注入一次就完事",要守护式重试;`sshSession` 未出现不能当"非 SSH"放弃。
4. **面板内叠加弹窗要点一下才出现**:ng-bootstrap 淡入动画在面板之上触发不正常,叠加弹窗一律用 `animation:false`。
5. **确认框首帧显示 0/0**:计数在 `modal.open()` 之后才赋值,需 `setCounts()` 同步赋值 + `detectChanges()`。
6. **居中面板拖拽跳位**:清 transform 前先把当前屏幕位置固化为像素 left/top。
7. **npm 装进 plugins 目录会 prune 顶层 tabby-\***:用 `npm pack` 的 tarball 安装,并把顶层 `tabby-core`/`tabby-settings`/`tabby-terminal` 显式加进 plugins 的 package.json。
8. **面板尺寸/位置首帧闪烁**:位置走 `windowClass` 锚点类,尺寸在 service 打开后同步套用。

## 5. 测试清单

1. 插件加载:设置页出现 CmdPad;无控制台报错。
2. 按钮:SSH 终端有、本地 shell 无;开关即时生效;启动恢复的 SSH 会话几秒内自动补上。
3. 面板:弹出即配置位置/尺寸无闪烁;可拖拽(不跳位)、可缩放、自动聚焦。
4. Target:current 显示当前激活会话名(同名加 `(k/N)`)并随切标签更新;all 显示 N 并随 SSH 会话增减实时变化。
5. All 模式:红框红标题;Execute 弹确认框(行数 N / 终端数 M 正确,首帧即对);Confirm 后所有 SSH 终端执行。
6. Current:命令发到当前激活终端并**显示在屏幕上**;多行逐行执行。
7. Current + 非终端(如设置页):Execute 被禁止,弹 `Non-Session Terminal is not allowed to execute command`,文本保留。
8. 空文本 Execute:不崩、不发送、不弹确认。
9. 再点关闭:面板开着时,在任意终端上点 CmdPad 按钮,面板关闭。
10. 设置:改尺寸/位置/开关 → 重启后保留。

## 6. 构建 / 安装 / 发布

```bash
# 构建
npm install --legacy-peer-deps
npm run build                # 产出 dist/index.js
npx tsc --noEmit             # 类型检查

# 装进 Tabby 插件目录(Windows: %APPDATA%\tabby\plugins)
cd "$APPDATA/tabby/plugins"
npm install /d/CmdPad/new-CmdPad/tabby-cmdpad-<v>.tgz --legacy-peer-deps
# 完全重启 Tabby 生效

# 发布(打 tarball 按 files 字段:dist/package.json/README)
npm pack
```
