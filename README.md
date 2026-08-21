# tabby-cmdpad (CmdPad)

Tabby 插件:在 **SSH 终端**的 toolbar(Reconnect 那一行)注入一个 **CmdPad** 按钮,
点击弹出**独立浮动多行命令编辑器**,一键把多行命令发送进终端。作用域:**当前终端** / **所有 SSH 终端(广播)**。

## 免责声明

本插件按"原样"提供,不附带任何明示或暗示的担保。使用本插件执行命令(尤其是**广播到所有 SSH 终端**)所产生的后果,完全由使用者自行承担:

- 广播命令会**同时发往所有 SSH 会话**,可能在没有逐一确认目标的情况下在多个主机上执行,存在误操作、破坏性操作的风险。
- 执行前请确认面板顶部的 **Target 指示条**显示的目标与命令内容;对删除、覆盖、重启服务等高危操作务必格外谨慎。
- 开发者对因使用本插件(包括但不限于误发、误广播、命令执行错误、数据丢失等)造成的任何直接或间接损失不承担责任。

**使用本插件即表示你已阅读并接受上述条款。**

## 关于 AI 编程 / About AI

**中文：** 本插件的代码由 AI 编程助手 辅助实现，并经过人工实际运行验证。请在使用前自行审查代码。

**English:** This plugin's code was developed with the assistance of AI coding assistant, and has been manually verified in real usage. Please review the code yourself before using it.

## 核心特性

- **仅 SSH 会话显示**按钮(本地 shell / 串口 / telnet 不显示)。
- **独立浮动面板**:非模态、无遮罩、点击穿透(面板外空白点击到终端,不关面板)。
  可**拖拽**(拖标题栏)、可**缩放**(拖右下角);打开即**自动聚焦**文本框,首帧即最终尺寸无闪烁。
- **单实例 + 再点关闭**:同一时刻最多一个面板;面板开着时,**在任意终端上再点一次 CmdPad 按钮即关闭**。
- **作用域**
  - **Current terminal**:发到**当前激活的终端**(跟随正在看的标签,切标签实时更新)。
  - **All SSH terminals (broadcast)**:发到**所有 SSH 会话**(不含本地 shell),各发一份。
  - Current 模式下若当前激活的标签**不是终端**(如停在设置页),执行会被**禁止**并弹窗提示
    `Non-Session Terminal is not allowed to execute command`,命令不发送、文本框保留(不会退回到其它终端)。
- **Target 指示条**(面板顶部):current 显示当前激活会话名(绿调);all 显示
  `All SSH terminals — broadcast to N tab(s) — risky`(琥珀调),N 实时跟随 SSH 会话增减。
  - current 模式存在**同名会话**(复制标签)时,显示名自动带 `(k/N)` 序号(按标签条顺序),方便区分。
  **All 模式双重视觉警示**:面板边框描红 + 标题栏红底。
- **广播开关 + 排除**:设置页可启用广播(默认关);启用后下拉可选 All,选 All 时出现
  **Exclude terminals** 多选列表(默认不排除任何会话),可手动勾选**不想执行**的 SSH 会话
  (同名克隆按 `(k/N)` 显示);确认框与 Target 的计数 = SSH 总数 − 已排除数。
- **广播前二次确认**:All + 非空文本框点 Execute,先弹确认框
  (`Send N command line(s) to ALL M SSH terminals? This cannot be undone.`),Confirm 才发送。
  Current 不弹;空文本不弹也不发送。
- **执行后清空文本框,面板保持打开**(手动 × / Cancel / ESC / 再点按钮才关)。

## 设置(设置页 → CmdPad)

| 项 | 默认 | 说明 |
|----|------|------|
| Enable CmdPad button | 勾选 | 控制按钮显隐,**即时生效**(已打开的终端立刻补回/移除按钮) |
| Enable broadcast (All SSH terminals) | 未勾选 | 控制面板下拉里是否出现广播选项;关闭时只能发到当前终端 |
| Panel width (px) | 660 | 范围 280–1200,步长 10 |
| Panel height (px) | 450 | 范围 200–900,步长 10 |
| Panel position | Right center | 右中 / 左中 / 正中 |

所有设置改动**防抖后自动保存**,重启后保留(不依赖关闭设置页)。

## 构建 & 安装

```bash
npm install --legacy-peer-deps
npm run build          # 产出 dist/index.js
```

装进 Tabby 插件目录后重启:

```bash
# Windows: %APPDATA%\tabby\plugins
# macOS/Linux: ~/.config/tabby/plugins
npm install /绝对路径/tabby-cmdpad --legacy-peer-deps
```

## 自测清单(装好后逐项验证)

1. **加载**:设置页出现 CmdPad;无控制台报错。
2. **按钮**:SSH 终端有、本地 shell 无;开关即时生效(取消勾选按钮立即消失,重新勾选立即补回)。
3. **面板**:弹出即 660×450 无闪烁;可拖拽、可缩放、自动聚焦。
4. **Target**:current 显示当前激活会话名并随切标签更新;all 显示 N 并随 SSH 会话增减实时变化。
5. **All 模式**:红框红标题;Execute 弹确认框(行数 N / 终端数 M 正确);Confirm 后所有 SSH 终端执行。
6. **Current**:命令发到当前激活终端并**显示在屏幕上**;多行逐行执行。
7. **空文本 Execute**:不崩、不发送、不弹确认。
8. **再点关闭**:面板开着时,在任意终端(含其它终端)上点 CmdPad 按钮,面板关闭。
9. **设置**:改尺寸/位置/开关 → 重启后保留。

## 文件结构

```
src/index.ts                     模块入口(@NgModule + providers)
src/types.ts                     面板与 service 的接口契约(打破循环依赖)
src/config.ts                    配置默认值 + 读取(config.store.cmdpad.*)
src/service.ts                   CmdPadService:开关面板(单实例/再点关闭)+ 执行(当前/广播)+ 终端枚举
src/terminal-decorator.ts        TerminalDecorator:注入 Reconnect 旁的按钮(受开关控制,带重试)
src/panel.component.ts           多行编辑器浮动面板(拖拽/缩放/目标条/执行)
src/confirm.component.ts         All 模式执行前的广播确认框
src/settings-tab-provider.ts     在设置里注册 "CmdPad" 页
src/settings.component.ts        CmdPad 设置页(Enable / 尺寸 / 位置)
src/panel-ui.ts                  纯函数工具:锚点定位 / 拖拽绑定 / 会话名格式化
```

## 实现要点

- 按钮注入走 `TerminalDecorator.attach()`,toolbar 可能晚于渲染,故带 500ms × 最多 20 次重试。
- 面板经 `NgbModal` 打开(`backdrop:false, animation:false, windowClass:'cmdpad-float'`),用 CSS 实现
  无遮罩点击穿透与首帧尺寸;`ViewEncapsulation.None` + `.cmdpad-float` 前缀限定全局样式作用域。
- **循环依赖防护**:panel 不 import service,只接收 `CmdPadActions` 接口,由 service 注入自身。
- 终端枚举展开 `SplitTabComponent`(`getAllTabs()`),取当前激活用 `getFocusedTab()`,否则直接
  `filter(sshSession)` 永远数不到(见 REQUIREMENTS.md §4.9)。
- 输入注入用终端标签的 `sendInput()`(Tabby 1.0.235 的正确 API,命令会回显在屏幕上,tabby-quick-cmds-buttons 同款);老版本无 `sendInput` 时退回写 `session.write()` / `session.sendData()`。
- 订阅 `AppService.tabsChanged$` 强制刷新,让 Target 名称/计数实时更新。
- 设置显式 `configService.save()`(防抖 500ms),Tabby 不会在 store 变更时自动落盘。
