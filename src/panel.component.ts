import {
    AfterViewInit, ChangeDetectorRef, Component, ElementRef, Input, OnDestroy, ViewEncapsulation,
} from '@angular/core'
import { AppService, ConfigService } from 'tabby-core'
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap'
import { Subscription } from 'rxjs'

import { CmdPadBlockedComponent } from './blocked.component'
import { CmdPadConfirmComponent } from './confirm.component'
import { readCmdPadConfig } from './config'
import { applyAnchor, bindDrag } from './panel-ui'
import { CmdPadActions, CmdPadScope } from './types'

const SIZE_RETRY_MS = 50

@Component({
    selector: 'cmdpad-panel',
    // ng-bootstrap 的 .modal/.modal-dialog/.modal-content 在组件模板之外,故全局样式
    // (以 .cmdpad-float 前缀限定作用域,避免污染 Tabby 其它弹窗)
    encapsulation: ViewEncapsulation.None,
    styles: [`
        .cmdpad-float.modal {
            display: block !important;
            pointer-events: none;   /* 面板外空白处点击穿透到终端 */
        }
        .cmdpad-float .modal-dialog {
            position: fixed;
            top: 50%;
            right: 24px;            /* 兜底:右中 */
            transform: translateY(-50%);
            margin: 0;
            max-width: none;
            pointer-events: auto;   /* 面板自身可交互 */
            display: flex;
        }
        /* 锚点写进 windowClass(.cmdpad-anchor-*):CSS 首帧即配置位置,避免先右中再跳(闪烁) */
        .cmdpad-float.cmdpad-anchor-left .modal-dialog {
            left: 24px;
            right: auto;
            transform: translateY(-50%);
        }
        .cmdpad-float.cmdpad-anchor-center .modal-dialog {
            left: 50%;
            right: auto;
            transform: translate(-50%, -50%);
        }
        .cmdpad-float .modal-content {
            width: 660px;           /* 首帧即最终尺寸,避免先按内容自然尺寸渲染再跳变(§4.5) */
            height: 450px;
            min-width: 280px;
            min-height: 200px;
            display: flex;
            flex-direction: column;
            resize: both;           /* 右下角拖拽缩放 */
            overflow: auto;
            border-radius: 8px;
            border: 1px solid #3a3a3a;
            box-shadow: 0 10px 32px rgba(0, 0, 0, .45);
        }
        /* 组件宿主默认是内联元素,不参与 flex 撑高,导致 textarea 不填满面板;
           这里让它作为 flex 列并 flex:1 填满,输入区才能真正撑满面板高度 */
        .cmdpad-float cmdpad-panel {
            display: flex;
            flex-direction: column;
            flex: 1 1 auto;
            min-height: 0;
        }
        .cmdpad-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 6px 10px;
            background: #2b2b2b;
            color: #eee;
            cursor: move;           /* 标题栏可拖拽 */
            user-select: none;
            border-radius: 8px 8px 0 0;
            flex: 0 0 auto;
        }
        .cmdpad-title { font-weight: 600; font-size: 13px; }
        .cmdpad-close {
            background: none; border: none; color: #bbb;
            font-size: 18px; line-height: 1; cursor: pointer; padding: 0 4px;
        }
        .cmdpad-close:hover { color: #fff; }
        .cmdpad-target {
            display: flex;
            gap: 6px;
            align-items: center;
            margin: 6px 8px;        /* 四周留白,让它成为一个明显的"框" */
            padding: 5px 8px;
            background: #1f3a2e;    /* 绿:current 单终端,安全 */
            color: #cfe9d8;
            font-size: 12px;
            border: 1px solid #4a7a62;  /* 明显描边,一眼认出是 Target 行 */
            border-radius: 4px;
            flex: 0 0 auto;
        }
        .cmdpad-target.warn {
            background: #3a2f17;    /* 琥珀:广播到所有终端,警示 */
            color: #f0d9a8;
            border-color: #9a7b35;
        }
        .cmdpad-target-key { font-weight: 600; white-space: nowrap; }
        .cmdpad-target-val {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            word-break: break-all;
            background: rgba(0, 0, 0, .25);  /* 目标值再套一层内框,发到哪一目了然 */
            border: 1px solid rgba(255, 255, 255, .3);
            border-radius: 3px;
            padding: 1px 6px;
        }
        .cmdpad-body {
            display: flex;
            flex-direction: column;
            gap: 8px;
            padding: 10px;
            flex: 1 1 auto;
            min-height: 0;
        }
        .cmdpad-float textarea {
            width: 100%;
            flex: 1 1 auto;
            min-height: 0;
            resize: none;           /* 缩放交给面板整体 */
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 13px;
        }
        /* 作用域下拉框:默认就带明显描边(绿色),点开/聚焦变蓝,All 模式变琥珀 */
        .cmdpad-scope {
            background-color: #262626 !important;
            color: #e6e6e6 !important;
            border: 1px solid #5a7d68 !important;
            border-radius: 4px;
            padding: 5px 8px;
            font-size: 12px;
            cursor: pointer;
        }
        .cmdpad-scope:hover { border-color: #7fa68e !important; }
        .cmdpad-scope:focus {
            border-color: #3b82f6 !important;
            box-shadow: none !important;
            outline: none;
        }
        .cmdpad-float.all-mode .cmdpad-scope { border-color: #9a7b35 !important; }
        .cmdpad-footer {
            display: flex;
            justify-content: flex-end;
            gap: 6px;
            padding: 8px 10px;
            flex: 0 0 auto;
        }
        /* All 模式警示:面板边框描红 + 标题栏红底,扫一眼即知是广播 */
        .cmdpad-float.all-mode .modal-content {
            border: 2px solid #e0533d;
            box-shadow: 0 0 0 1px #e0533d, 0 10px 32px rgba(224, 83, 61, .35);
        }
        .cmdpad-float.all-mode .cmdpad-header {
            background: #e0533d;
            color: #fff;
        }
        /* 滚动条:textarea 与 content 共用一组规则 */
        .cmdpad-float textarea::-webkit-scrollbar,
        .cmdpad-float .modal-content::-webkit-scrollbar { width: 8px; height: 8px; }
        .cmdpad-float textarea::-webkit-scrollbar-track,
        .cmdpad-float .modal-content::-webkit-scrollbar-track {
            background: rgba(255, 255, 255, .06);
            border-radius: 4px;
        }
        .cmdpad-float textarea::-webkit-scrollbar-thumb,
        .cmdpad-float .modal-content::-webkit-scrollbar-thumb {
            background: #3b82f6;
            border-radius: 4px;
        }
        .cmdpad-float textarea::-webkit-scrollbar-thumb:hover,
        .cmdpad-float .modal-content::-webkit-scrollbar-thumb:hover { background: #2563eb; }
        /* 广播时的 exclude:下拉选择 + 已选 chips */
        .cmdpad-exclude {
            flex: 0 0 auto;
            display: flex;
            flex-direction: column;
            gap: 6px;
            pointer-events: auto;   /* 确保不被面板的 pointer-events:none 影响 */
        }
        .cmdpad-exclude-trigger {
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: space-between;
            background: #262626;
            color: #e6e6e6;
            border: 1px solid #5a7d68;
            border-radius: 4px;
            padding: 5px 8px;
            font-size: 12px;
            cursor: pointer;
        }
        .cmdpad-exclude-trigger:hover { border-color: #7fa68e; }
        .cmdpad-exclude-caret { color: #aaa; font-size: 10px; }
        .cmdpad-exclude-chips {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
            max-height: 90px;
            overflow-y: auto;
        }
        .cmdpad-exclude-chip {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            border: 1px solid #e0533d;
            border-radius: 4px;
            background: rgba(224, 83, 61, .15);
            color: #f3b8ae;
            padding: 1px 6px;
            font-size: 12px;
            cursor: pointer;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .cmdpad-exclude-chip:hover { background: rgba(224, 83, 61, .35); }
        .cmdpad-exclude-list {
            border: 1px solid #5a5a5a;
            border-radius: 4px;
            background: #222;
            max-height: 150px;
            overflow-y: auto;
            padding: 4px 6px;
        }
        .cmdpad-exclude-item {
            display: flex;
            align-items: center;
            gap: 6px;
            padding: 3px 4px;
            font-size: 12px;
            color: #ddd;
            cursor: pointer;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            border-radius: 3px;
            pointer-events: auto;
            user-select: none;
        }
        .cmdpad-exclude-item:hover { background: #2e2e2e; }
        .cmdpad-exclude-item.checked {
            color: #f3b8ae;
            background: rgba(224, 83, 61, .14);
            font-weight: 600;
        }
        /* 红色方形勾选框:未选=红边框空方块,选中=填红 + 白勾 */
        .cmdpad-exclude-check {
            width: 14px;
            height: 14px;
            flex: 0 0 auto;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border: 1.5px solid #e0533d;
            border-radius: 2px;
            font-size: 11px;
            line-height: 1;
            color: transparent;
        }
        .cmdpad-exclude-item.checked .cmdpad-exclude-check {
            background: #e0533d;
            color: #fff;
        }
        .cmdpad-exclude-empty { padding: 4px; color: #888; font-size: 12px; }
    `],
    template: `
        <div class="cmdpad-header">
            <span class="cmdpad-title">CmdPad</span>
            <button type="button" class="cmdpad-close" aria-label="Close"
                (mousedown)="$event.stopPropagation()"
                (click)="activeModal.dismiss()">&times;</button>
        </div>
        <div class="cmdpad-target" [class.warn]="scope === 'all'">
            <span class="cmdpad-target-key">Target Terminals:</span>
            <span class="cmdpad-target-val">{{ targetText }}</span>
        </div>
        <div class="cmdpad-body">
            <select class="form-control cmdpad-scope" [(ngModel)]="scope">
                <option value="current">Current terminal</option>
                <option *ngIf="broadcastEnabled" value="all">All SSH terminals (broadcast)</option>
            </select>
            <div *ngIf="scope === 'all'" class="cmdpad-exclude">
                <button type="button" class="cmdpad-exclude-trigger" (click)="excludeOpen = !excludeOpen">
                    Exclude terminals ({{ excludedOptions.length }})
                    <span class="cmdpad-exclude-caret">{{ excludeOpen ? '▲' : '▼' }}</span>
                </button>
                <div *ngIf="excludedOptions.length" class="cmdpad-exclude-chips">
                    <span *ngFor="let opt of excludedOptions; trackBy: trackTab" class="cmdpad-exclude-chip"
                        title="Click to un-exclude" (click)="toggleExclude(opt.tab)">✕ {{ opt.label }}</span>
                </div>
                <div *ngIf="excludeOpen" class="cmdpad-exclude-list">
                    <div *ngFor="let opt of sshOptions; trackBy: trackTab" class="cmdpad-exclude-item"
                        role="option" [attr.aria-selected]="isExcluded(opt.tab)"
                        [class.checked]="isExcluded(opt.tab)" (click)="toggleExclude(opt.tab)">
                        <span class="cmdpad-exclude-check">{{ isExcluded(opt.tab) ? '✓' : '' }}</span>
                        <span class="cmdpad-exclude-name">{{ opt.label }}</span>
                    </div>
                    <div *ngIf="!sshOptions.length" class="cmdpad-exclude-empty">No SSH terminals</div>
                </div>
            </div>
            <textarea [(ngModel)]="text" spellcheck="false"></textarea>
        </div>
        <div class="cmdpad-footer">
            <button type="button" class="btn btn-primary" (click)="execute()">Execute</button>
            <button type="button" class="btn btn-link" (click)="activeModal.dismiss()">Cancel</button>
        </div>
    `,
})
export class CmdPadPanelComponent implements AfterViewInit, OnDestroy {
    @Input() cmdpad!: CmdPadActions

    text = ''

    private _scope: CmdPadScope = 'current'
    get scope (): CmdPadScope {
        // 广播被禁用时强制当作 current(即使 _scope 还是 all,渲染也不显示任何广播 UI)
        return (this._scope === 'all' && !this.broadcastEnabled) ? 'current' : this._scope
    }
    set scope (v: CmdPadScope) {
        // 广播开关关着时不允许选 All
        if (v === 'all' && !this.broadcastEnabled) v = 'current'
        this._scope = v
        this.applyWarnClass()
    }

    /** 广播是否启用(设置项 enableBroadcast,默认关)。关着时下拉里没有 All 选项。 */
    get broadcastEnabled (): boolean {
        return readCmdPadConfig(this.config).enableBroadcast
    }

    /** 广播实际要发的终端数(SSH 总数 - 已排除数)。 */
    get broadcastTargetCount (): number {
        return this.sshOptions.filter(o => !this.excluded.has(o.tab)).length
    }

    /** 供 exclude 选择的 SSH 终端列表(带 (k/N) 去重显示名)。 */
    get sshOptions (): { label: string, tab: any }[] {
        return this.cmdpad.sshTerminalOptions()
    }

    /** 已排除会话的「显示名 + 终端对象」列表(用于 chips 展示)。 */
    get excludedOptions (): { label: string, tab: any }[] {
        return this.sshOptions.filter(o => this.excluded.has(o.tab))
    }

    /** 勾选排除的 SSH 会话(存终端对象引用)。 */
    private excluded = new Set<any>()
    /** 排除下拉是否展开。 */
    excludeOpen = false

    isExcluded (tab: any): boolean {
        return this.excluded.has(tab)
    }

    /** 点击整行/chip 直接翻转排除状态(不依赖原生 checkbox 事件,更可靠)。 */
    toggleExclude (tab: any): void {
        if (this.excluded.has(tab)) {
            this.excluded.delete(tab)
        } else {
            this.excluded.add(tab)
        }
    }

    /** ngFor 用终端对象作稳定 key,避免每次 CD 重建列表项。 */
    trackTab (_: number, opt: { label: string, tab: any }): any {
        return opt.tab
    }

    private tabsSub?: Subscription
    private configSub?: Subscription
    private unbindDrag?: () => void
    private sizeTimer?: any
    private refreshTimer?: any
    private lastTarget = ''

    constructor (
        public activeModal: NgbActiveModal,
        private app: AppService,
        private cd: ChangeDetectorRef,
        private el: ElementRef,
        private config: ConfigService,
        private modalService: NgbModal,
    ) {}

    get targetText (): string {
        if (this.scope === 'all') {
            return `All SSH terminals — broadcast to ${this.broadcastTargetCount} tab(s) — risky`
        }
        return this.cmdpad.terminalLabelFor(this.cmdpad.activeTerminal())
    }

    ngAfterViewInit (): void {
        this.applySize()
        this.applyAnchor()
        this.bindDrag()
        this.applyWarnClass()
        // 标签增删/切换时强制刷新,让 Target 名称/计数确定地实时更新
        this.tabsSub = this.app.tabsChanged$.subscribe(() => this.cd.detectChanges())
        // 配置变更(如广播开关被关)时:强制回到 current,移除所有广播相关 UI
        this.configSub = this.config.changed$.subscribe(() => {
            if (this._scope === 'all' && !this.broadcastEnabled) {
                this._scope = 'current'
            }
            this.applyWarnClass()
            this.cd.detectChanges()
        })
        // 打开后短暂轮询刷新 Target:首次打开时会话可能还没连上,标题就绪后尽快显示正确名字
        this.startTargetRefresh()
        setTimeout(() => this.el.nativeElement.querySelector('textarea')?.focus())
    }

    /** 套用设置里的面板尺寸;ng-bootstrap 可能稍后才挂 .modal-content,故带重试。 */
    private applySize (): void {
        const content = this.el.nativeElement.closest('.modal-content') as HTMLElement | null
        if (!content) {
            this.sizeTimer = setTimeout(() => this.applySize(), SIZE_RETRY_MS)
            return
        }
        const { panelWidth, panelHeight } = readCmdPadConfig(this.config)
        content.style.width = `${panelWidth}px`
        content.style.height = `${panelHeight}px`
    }

    private applyAnchor (): void {
        const dialog = this.el.nativeElement.closest('.modal-dialog') as HTMLElement | null
        if (dialog) applyAnchor(dialog, readCmdPadConfig(this.config).panelAnchor)
    }

    private bindDrag (): void {
        const dialog = this.el.nativeElement.closest('.modal-dialog') as HTMLElement | null
        const header = this.el.nativeElement.querySelector('.cmdpad-header') as HTMLElement | null
        if (dialog && header) this.unbindDrag = bindDrag(header, dialog)
    }

    /** All 模式给面板容器加 .all-mode:边框描红 + 标题栏红底;current 时移除。 */
    private applyWarnClass (): void {
        const wrapper = this.el.nativeElement.closest('.cmdpad-float') as HTMLElement | null
        wrapper?.classList.toggle('all-mode', this.scope === 'all')
    }

    /** 打开后每 500ms 刷一次 Target;连续两拍值不变就停,最多 6 秒。 */
    private startTargetRefresh (): void {
        this.refreshTimer = setInterval(() => {
            this.cd.detectChanges()
            const current = this.targetText
            if (current === this.lastTarget) {
                this.stopTargetRefresh()
            } else {
                this.lastTarget = current
            }
        }, 500)
        setTimeout(() => this.stopTargetRefresh(), 6000)
    }

    private stopTargetRefresh (): void {
        if (this.refreshTimer) {
            clearInterval(this.refreshTimer)
            this.refreshTimer = undefined
        }
    }

    ngOnDestroy (): void {
        this.tabsSub?.unsubscribe()
        this.configSub?.unsubscribe()
        this.unbindDrag?.()
        clearTimeout(this.sizeTimer)
        this.stopTargetRefresh()
    }

    /** 点 Execute:空文本直接跳过(不发送/不确认/不崩);All + 非空先弹广播确认框。 */
    execute (): void {
        if (!this.text.trim()) return
        if (this.scope === 'all') {
            // animation:false,避免在面板之上叠加弹窗时淡入动画不触发、要点一下才出现;
            // setCounts 同步赋值并刷新,让首帧就显示正确的 N/M
            const ref = this.modalService.open(CmdPadConfirmComponent, { centered: true, animation: false })
            ref.componentInstance.setCounts(this.nonEmptyLineCount(), this.broadcastTargetCount)
            ref.result.then(
                () => this.doSend(),
                () => { /* 用户取消,不做任何事 */ },
            )
            return
        }
        this.doSend()
    }

    private nonEmptyLineCount (): number {
        return this.text.split('\n').filter(l => l.trim().length > 0).length
    }

    /** 真正发送:执行成功才清空文本框;被禁止(如 current 下当前不是终端)时弹窗提示并保留文本。 */
    private doSend (): void {
        if (this.cmdpad.execute(this.text, this.scope, this.excluded)) {
            this.text = ''
        } else {
            // 从面板组件里打开(与广播确认框同一条 NgbModal 路径),确保点 Execute 立即弹出
            this.modalService.open(CmdPadBlockedComponent, { centered: true, animation: false })
        }
    }
}
