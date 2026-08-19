import { CommonModule } from '@angular/common'
import { NgModule } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ConfigProvider } from 'tabby-core'
import { SettingsTabProvider } from 'tabby-settings'
import { TerminalDecorator } from 'tabby-terminal'

import { CmdPadBlockedComponent } from './blocked.component'
import { CmdPadConfigProvider } from './config'
import { CmdPadConfirmComponent } from './confirm.component'
import { CmdPadPanelComponent } from './panel.component'
import { CmdPadService } from './service'
import { CmdPadSettingsComponent } from './settings.component'
import { CmdPadSettingsTabProvider } from './settings-tab-provider'
import { CmdPadTerminalDecorator } from './terminal-decorator'

@NgModule({
    imports: [CommonModule, FormsModule],
    declarations: [
        CmdPadPanelComponent,
        CmdPadConfirmComponent,
        CmdPadBlockedComponent,
        CmdPadSettingsComponent,
    ],
    providers: [
        // 关键:用官方 TerminalDecorator 扩展点,把按钮注入到终端标签页的 toolbar
        { provide: TerminalDecorator, useClass: CmdPadTerminalDecorator, multi: true },
        CmdPadService,
        // 配置默认值(命名空间 cmdpad),供设置页读写
        { provide: ConfigProvider, useClass: CmdPadConfigProvider, multi: true },
        // 在 Tabby 设置里注册 "CmdPad" 设置页
        { provide: SettingsTabProvider, useClass: CmdPadSettingsTabProvider, multi: true },
    ],
})
export default class CmdPadModule { }
