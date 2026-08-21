import { BaseTerminalTabComponent } from 'tabby-terminal'

export type CmdPadScope = 'current' | 'all'

/**
 * 面板向 service 请求的最小能力面。
 * 由 service 在打开面板时注入自身;面板**不 import service**(避免循环依赖,§4.1)。
 */
export interface CmdPadActions {
    /** 执行命令;返回 true 表示已发送,false 表示被禁止(如 current 下当前不是终端)。 */
    execute (text: string, scope: CmdPadScope, exclude?: Set<any>): boolean
    sshTerminalCount (): number
    activeTerminal (): BaseTerminalTabComponent<any> | null
    /** 终端的显示名;存在同名会话(复制标签)时按标签顺序自动加 (k/N) 序号以便区分。 */
    terminalLabelFor (tab: BaseTerminalTabComponent<any> | null): string
    /** 所有 SSH 终端的「显示名 + 终端对象」列表,供广播时的 exclude 选择。 */
    sshTerminalOptions (): { label: string, tab: any }[]
}
