import { Component } from '@angular/core'
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap'

/** Current 模式下当前激活标签不是终端时,禁止执行并弹出的提示框。 */
@Component({
    selector: 'cmdpad-blocked',
    // Bootstrap 的 .btn-close 在深色主题下太暗,换成亮色的自定义关闭按钮
    styles: [`
        .cmdpad-blocked-close {
            background: none;
            border: none;
            color: #f7b7b7;
            font-size: 22px;
            line-height: 1;
            cursor: pointer;
            padding: 0 4px;
        }
        .cmdpad-blocked-close:hover { color: #fff; }
    `],
    template: `
        <div class="modal-header">
            <h5 class="modal-title text-danger">⚠ CmdPad</h5>
            <button type="button" class="cmdpad-blocked-close" aria-label="Close"
                (click)="close()">&times;</button>
        </div>
        <div class="modal-body">
            <p class="mb-0">Non-Session Terminal is not allowed to execute command.</p>
        </div>
        <div class="modal-footer">
            <button type="button" class="btn btn-primary" (click)="close()">OK</button>
        </div>
    `,
})
export class CmdPadBlockedComponent {
    constructor (public activeModal: NgbActiveModal) {}

    close (): void {
        this.activeModal.dismiss()
    }
}
