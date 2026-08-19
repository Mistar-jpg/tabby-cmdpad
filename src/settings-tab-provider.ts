import { Injectable } from '@angular/core'
import { SettingsTabProvider } from 'tabby-settings'

import { CmdPadSettingsComponent } from './settings.component'

/** 在 Tabby 设置左侧导航注册 "CmdPad" 设置页。 */
@Injectable()
export class CmdPadSettingsTabProvider extends SettingsTabProvider {
    id = 'cmdpad'
    icon = 'fas fa-keyboard'
    title = 'CmdPad'
    weight = 50

    getComponentType (): any {
        return CmdPadSettingsComponent
    }
}
