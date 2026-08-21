import { Injectable } from '@angular/core'
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap'
import { AppService, ConfigService } from 'tabby-core'
import { BaseTerminalTabComponent } from 'tabby-terminal'

import { readCmdPadConfig } from './config'
import { applyAnchor, terminalLabel } from './panel-ui'
import { CmdPadPanelComponent } from './panel.component'
import { CmdPadScope } from './types'

@Injectable()
export class CmdPadService {
    /** 当前打开的面板;非空即表示有面板开着(单实例)。 */
    private openRef: NgbModalRef | null = null

    constructor (
        private app: AppService,
        private modal: NgbModal,
        private config: ConfigService,
    ) {}

    /**
     * 开关面板:已开着就关,没开就开。
     * 任意终端的按钮点击都走这里,因为 openRef 是全局的,所以「任意一个窗口上点击」
     * 都能关闭当前面板(§2.3 的再次点击关闭)。
     */
    togglePanel (): void {
        if (this.openRef) {
            this.openRef.dismiss()
            this.openRef = null // 同步清空,连点第三次时不会误关刚打开的面板
            return
        }
        // 锚点直接写进 windowClass:CSS 首帧就是配置位置,不会先右中再跳到配置位置(闪烁)
        const anchor = readCmdPadConfig(this.config).panelAnchor
        const ref = this.modal.open(CmdPadPanelComponent, {
            windowClass: `cmdpad-float cmdpad-anchor-${anchor}`,
            backdrop: false,  // 无遮罩:面板外点击穿透到终端
            animation: false,
        })
        ref.componentInstance.cmdpad = this // 注入自身,面板经接口回调(§4.1)
        // 同步把配置的位置/尺寸套到首帧,避免先用 CSS 默认(右中 660×450)再跳到配置值(闪烁)
        const cfg = readCmdPadConfig(this.config)
        const dialog = document.querySelector('.cmdpad-float .modal-dialog') as HTMLElement | null
        if (dialog) applyAnchor(dialog, cfg.panelAnchor)
        const content = document.querySelector('.cmdpad-float .modal-content') as HTMLElement | null
        if (content) {
            content.style.width = `${cfg.panelWidth}px`
            content.style.height = `${cfg.panelHeight}px`
        }
        this.openRef = ref
        // 面板被 × / Cancel / ESC 关闭时释放引用,下次点击重新打开
        ref.result.then(
            () => { this.openRef = null },
            () => { this.openRef = null },
        )
    }

    /** 当前激活的终端:穿透 SplitTab 容器取聚焦 pane,跟随用户正在看的标签。 */
    activeTerminal (): BaseTerminalTabComponent<any> | null {
        const active = this.app.activeTab as any
        if (typeof active?.getFocusedTab === 'function') {
            return active.getFocusedTab() as BaseTerminalTabComponent<any> | null
        }
        return active as BaseTerminalTabComponent<any> | null
    }

    /** 所有终端标签的扁平列表:展开 SplitTab 分屏容器(getAllTabs)后才是真实终端(§4.9)。 */
    private allTerminals (): any[] {
        return this.app.tabs.flatMap(tab => {
            const t: any = tab
            return typeof t.getAllTabs === 'function' ? t.getAllTabs() : [tab]
        })
    }

    /** 当前 SSH 会话数(不含本地 shell),用于广播提示与确认框。 */
    sshTerminalCount (): number {
        return this.allTerminals().filter(t => (t as any).sshSession).length
    }

    /** 所有 SSH 终端的「显示名 + 终端对象」列表,供广播时的 exclude 多选。 */
    sshTerminalOptions (): { label: string, tab: any }[] {
        return this.allTerminals()
            .filter(t => (t as any).sshSession)
            .map(t => ({ label: this.terminalLabelFor(t as any), tab: t }))
    }

    /** 终端的显示名;存在同名会话(复制标签)时按标签顺序追加 (k/N),方便区分。 */
    terminalLabelFor (tab: BaseTerminalTabComponent<any> | null): string {
        const base = terminalLabel(tab)
        if (!tab) return base
        const same = this.allTerminals().filter(t => terminalLabel(t as any) === base)
        if (same.length <= 1) return base
        const k = same.indexOf(tab) + 1
        return `${base} (${k}/${same.length})`
    }

    /**
     * 把 payload 注入终端标签页。主路径是终端标签的 sendInput —— Tabby 1.0.235 的正确
     * 输入 API(走完整的前端/中间件链路,命令会回显在屏幕上,tabby-quick-cmds-buttons 同款);
     * 老版本没有 sendInput 时退回写 session。
     */
    private sendToTab (tab: any, payload: string): void {
        if (!tab) return
        if (typeof tab.sendInput === 'function') {
            tab.sendInput(payload)
        } else if (typeof tab.session?.write === 'function') {
            tab.session.write(payload)
        } else if (typeof tab.session?.sendData === 'function') {
            tab.session.sendData(payload)
        }
    }

    /** 执行:每行作为一条命令(行尾补 \r 模拟回车)。current 跟随激活终端,all 广播给全部 SSH。 */
    execute (text: string, scope: CmdPadScope, exclude?: Set<any>): boolean {
        if (!text.trim()) return false
        const payload = text.replace(/\r\n?/g, '\n').replace(/\n/g, '\r') + '\r'
        if (scope === 'all') {
            for (const tab of this.allTerminals()) {
                const t: any = tab
                // 跳过被排除的 SSH 会话(exclude 为面板里手动勾选的终端)
                if (t.sshSession && !exclude?.has(tab)) this.sendToTab(t, payload)
            }
            return true
        }
        // current:跟随当前激活的终端;激活的不是终端(如设置页)时禁止执行(由面板负责弹窗提示)
        const active = this.activeTerminal() as any
        if (!active || typeof active.sendInput !== 'function') {
            return false
        }
        this.sendToTab(active, payload)
        return true
    }
}
