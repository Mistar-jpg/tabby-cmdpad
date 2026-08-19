import { Injectable } from '@angular/core'
import { ConfigService } from 'tabby-core'
import { BaseTerminalTabComponent, TerminalDecorator } from 'tabby-terminal'

import { readCmdPadConfig } from './config'
import { CmdPadService } from './service'

const BUTTON_ATTR = 'data-cmdpad-button'
const RETRY_INTERVAL_MS = 500
const MAX_ATTEMPTS = 20

const STABLE_TICKS = 3 // 按钮连续存在几拍后认为稳定,停止守护

/** 在 SSH 终端 toolbar(Reconnect 那行)注入 CmdPad 按钮;受启用开关控制,即时生效。 */
@Injectable()
export class CmdPadTerminalDecorator extends TerminalDecorator {
    private attached = new Set<BaseTerminalTabComponent<any>>()

    constructor (
        private cmdpad: CmdPadService,
        private config: ConfigService,
    ) {
        super()
        // 开关变更即时生效:关闭时移除已注入按钮,重新打开时为所有已 attach 终端补回
        this.config.changed$.subscribe(() => this.syncAll())
    }

    override attach (terminal: BaseTerminalTabComponent<any>): void {
        super.attach(terminal)
        this.attached.add(terminal)
        this.watch(terminal, 0, 0)
    }

    /**
     * 每 500ms 守护一次,确保按钮常驻工具栏(最多 MAX_ATTEMPTS 拍/10s;
     * 按钮连续 STABLE_TICKS 拍都存在则停止)。
     * 启动时恢复的 SSH 会话,sshSession / 终端 DOM / toolbar 都可能晚于 attach 就绪,
     * 手动重开之所以成功正是因为那时一切已就绪 —— 所以这里不能"注入一次就完事"。
     */
    private watch (terminal: BaseTerminalTabComponent<any>, attempt: number, stable: number): void {
        if (attempt >= MAX_ATTEMPTS || stable >= STABLE_TICKS) return
        const present = this.ensureButton(terminal)
        setTimeout(() => this.watch(terminal, attempt + 1, present ? stable + 1 : 0), RETRY_INTERVAL_MS)
    }

    /** 确保 CmdPad 按钮存在于终端的工具栏;返回 true 表示当前已在工具栏。 */
    private ensureButton (terminal: BaseTerminalTabComponent<any>): boolean {
        if (!readCmdPadConfig(this.config).enableCmdPad) return false
        if (!(terminal as any).sshSession) return false // 会话可能晚于 attach 连接,等它出现

        const host = (terminal as any).element?.nativeElement as HTMLElement | null
        if (!host || !host.isConnected) return false // 终端还没渲染

        const toolbar =
            host.querySelector('.terminal-toolbar, terminal-toolbar, .btn-toolbar') as HTMLElement | null
        if (!toolbar) return false // 工具栏还没渲染

        if (toolbar.querySelector(`[${BUTTON_ATTR}]`)) return true // 已在工具栏

        const btn = this.createButton(terminal)
        const reconnect = this.findReconnectButton(toolbar)
        if (reconnect?.parentElement) {
            reconnect.parentElement.insertBefore(btn, reconnect.nextSibling)
        } else {
            toolbar.appendChild(btn)
        }
        return true
    }

    private createButton (terminal: BaseTerminalTabComponent<any>): HTMLButtonElement {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'btn btn-sm btn-link me-2'
        btn.setAttribute(BUTTON_ATTR, '1')
        btn.title = 'CmdPad — multi-line command editor'
        btn.textContent = 'CmdPad'
        btn.addEventListener('mousedown', e => e.stopPropagation())
        btn.addEventListener('click', e => {
            e.preventDefault()
            e.stopPropagation()
            this.cmdpad.togglePanel()
        })
        return btn
    }

    private findReconnectButton (container: HTMLElement): HTMLButtonElement | undefined {
        return Array.from(container.querySelectorAll('button')).find(b =>
            `${b.textContent ?? ''} ${b.title ?? ''}`.toLowerCase().includes('reconnect'),
        ) as HTMLButtonElement | undefined
    }

    /** 开关即时生效:统一先清空所有按钮,再按需补回。 */
    private syncAll (): void {
        document.querySelectorAll(`[${BUTTON_ATTR}]`).forEach(el => el.remove())
        if (!readCmdPadConfig(this.config).enableCmdPad) return
        for (const terminal of this.attached) {
            this.watch(terminal, 0, 0)
        }
    }
}
