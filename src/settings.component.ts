import { Component, OnDestroy, OnInit } from '@angular/core'
import { ConfigService } from 'tabby-core'

import {
    CMD_PAD_DEFAULT_CONFIG, PANEL_HEIGHT_MAX, PANEL_HEIGHT_MIN,
    PANEL_WIDTH_MAX, PANEL_WIDTH_MIN,
} from './config'

const SAVE_DEBOUNCE_MS = 500

/** CmdPad 设置页:Enable 开关 + 面板宽/高 + 位置。改动防抖后显式 save(),不依赖关页。 */
@Component({
    selector: 'cmdpad-settings',
    template: `
        <div class="form-group">
            <label class="d-flex align-items-center gap-2" style="cursor:pointer">
                <input type="checkbox"
                       [(ngModel)]="cfg.enableCmdPad"
                       (ngModelChange)="onChange()">
                <span>Enable CmdPad button</span>
            </label>
            <p class="text-muted small mt-2 mb-0">
                Show the <strong>CmdPad</strong> button next to <strong>Reconnect</strong>
                on SSH terminals. Toggling takes effect immediately on all open terminals —
                no restart needed.
            </p>
        </div>
        <div class="form-group">
            <label class="d-flex align-items-center gap-2" style="cursor:pointer">
                <input type="checkbox"
                       [(ngModel)]="cfg.enableBroadcast"
                       (ngModelChange)="onChange()">
                <span>Enable broadcast (All SSH terminals)</span>
            </label>
            <p class="text-muted small mt-2 mb-0">
                When enabled, the <strong>All SSH terminals (broadcast)</strong> option
                appears in the CmdPad panel's scope dropdown, allowing commands to be sent
                to every SSH terminal at once. When disabled, only
                <strong>Current terminal</strong> is available.
            </p>
        </div>
        <div class="form-group">
            <label>Panel width (px)</label>
            <input type="number" class="form-control"
                   [(ngModel)]="cfg.panelWidth"
                   (ngModelChange)="onChange()"
                   min="${PANEL_WIDTH_MIN}" max="${PANEL_WIDTH_MAX}" step="10"
                   placeholder="${CMD_PAD_DEFAULT_CONFIG.panelWidth}">
        </div>
        <div class="form-group">
            <label>Panel height (px)</label>
            <input type="number" class="form-control"
                   [(ngModel)]="cfg.panelHeight"
                   (ngModelChange)="onChange()"
                   min="${PANEL_HEIGHT_MIN}" max="${PANEL_HEIGHT_MAX}" step="10"
                   placeholder="${CMD_PAD_DEFAULT_CONFIG.panelHeight}">
            <p class="text-muted small mt-2 mb-0">
                Default floating panel size (px). Leave a field empty to fall back to
                660 × 450. Drag the panel corner to resize temporarily for that session.
            </p>
        </div>
        <div class="form-group">
            <label>Panel position</label>
            <select class="form-control"
                    [(ngModel)]="cfg.panelAnchor"
                    (ngModelChange)="onChange()">
                <option value="right">Right center (default)</option>
                <option value="left">Left center</option>
                <option value="center">Center</option>
            </select>
            <p class="text-muted small mt-2 mb-0">
                Where the panel appears when opened. Dragging moves it temporarily for
                that session.
            </p>
        </div>
    `,
})
export class CmdPadSettingsComponent implements OnInit, OnDestroy {
    cfg: any
    private saveTimer: any

    constructor (private configService: ConfigService) {}

    ngOnInit (): void {
        // store 是 ConfigProxy,cmdpad 是其子代理:直接绑定,setter 写回底层配置。
        // 不能整体替换 store.cmdpad —— 代理属性是 getter-only,赋值会抛 TypeError。
        this.cfg = (this.configService.store as any).cmdpad
    }

    /** 防抖保存:连续改动只落盘一次;关页时兜底立即保存(ngOnDestroy)。 */
    onChange (): void {
        clearTimeout(this.saveTimer)
        this.saveTimer = setTimeout(() => this.configService.save(), SAVE_DEBOUNCE_MS)
    }

    ngOnDestroy (): void {
        clearTimeout(this.saveTimer)
        this.configService.save()
    }
}
