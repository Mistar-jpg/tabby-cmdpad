import { ChangeDetectorRef, Component, Input } from '@angular/core'
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap'

/** All(广播)模式执行前的二次确认框:Confirm 才发送,Cancel / × 不发送。 */
@Component({
    selector: 'cmdpad-confirm',
    // Bootstrap 的 .btn-close 在深色主题下太暗,换成亮色的自定义关闭按钮
    styles: [`
        .cmdpad-confirm-close {
            background: none;
            border: none;
            color: #f7b7b7;
            font-size: 22px;
            line-height: 1;
            cursor: pointer;
            padding: 0 4px;
        }
        .cmdpad-confirm-close:hover { color: #fff; }
    `],
    template: `
        <div class="modal-header">
            <h5 class="modal-title text-danger">⚠ Broadcast confirmation</h5>
            <button type="button" class="cmdpad-confirm-close" aria-label="Close"
                (click)="cancel()">&times;</button>
        </div>
        <div class="modal-body">
            <p class="mb-0">
                Send <strong>{{ lineCount }}</strong> command line(s) to
                <strong class="text-danger">ALL {{ terminalCount }} SSH terminals</strong>?
            </p>
            <p class="text-danger mb-0">This cannot be undone.</p>
        </div>
        <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary"
                (click)="cancel()">Cancel</button>
            <button type="button" class="btn btn-danger"
                (click)="confirm()">Confirm broadcast</button>
        </div>
    `,
})
export class CmdPadConfirmComponent {
    @Input() lineCount = 0
    @Input() terminalCount = 0

    constructor (
        public activeModal: NgbActiveModal,
        private cdRef: ChangeDetectorRef,
    ) {}

    /** 打开后同步设置行数/终端数并立即刷新,避免首帧先显示 0/0 再更新(闪烁)。 */
    setCounts (line: number, terminal: number): void {
        this.lineCount = line
        this.terminalCount = terminal
        this.cdRef.detectChanges()
    }

    confirm (): void {
        this.activeModal.close(true)
    }

    cancel (): void {
        this.activeModal.dismiss()
    }
}
