import { ConfigProvider, ConfigService } from 'tabby-core'

export type PanelAnchor = 'right' | 'left' | 'center'

export interface CmdPadConfig {
    enableCmdPad: boolean
    panelWidth: number
    panelHeight: number
    panelAnchor: PanelAnchor
    /** 是否允许广播(All/broadcast 选项是否出现在面板下拉里);默认关闭 */
    enableBroadcast: boolean
}

export const CMD_PAD_DEFAULT_CONFIG: CmdPadConfig = {
    enableCmdPad: true,
    panelWidth: 660,
    panelHeight: 450,
    panelAnchor: 'right',
    enableBroadcast: false,
}

export const PANEL_WIDTH_MIN = 280
export const PANEL_WIDTH_MAX = 1200
export const PANEL_HEIGHT_MIN = 200
export const PANEL_HEIGHT_MAX = 900

export class CmdPadConfigProvider extends ConfigProvider {
    defaults: any = {
        cmdpad: CMD_PAD_DEFAULT_CONFIG,
    }
}

/**
 * 读取 CmdPad 配置,缺失/非法字段回退默认值。
 * 用户清空设置输入框后 store 里对应字段会是 undefined,这里统一兜底。
 */
export function readCmdPadConfig (config: ConfigService): CmdPadConfig {
    const stored = (config.store as any)?.cmdpad ?? {}
    const merged: any = { ...CMD_PAD_DEFAULT_CONFIG }
    for (const key of Object.keys(CMD_PAD_DEFAULT_CONFIG)) {
        const value = stored[key]
        if (value !== undefined && value !== null) {
            merged[key] = value
        }
    }
    return merged as CmdPadConfig
}
