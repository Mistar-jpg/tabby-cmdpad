import { BaseTerminalTabComponent } from 'tabby-terminal'

import { PanelAnchor } from './config'

const EDGE_GAP_PX = 24

/** 按锚点定位 .modal-dialog(右中/左中/正中)。拖动会解除这些约束。 */
export function applyAnchor (dialog: HTMLElement, anchor: PanelAnchor): void {
    dialog.style.left = 'auto'
    dialog.style.right = 'auto'
    dialog.style.top = '50%'
    dialog.style.bottom = 'auto'
    if (anchor === 'left') {
        dialog.style.left = `${EDGE_GAP_PX}px`
        dialog.style.transform = 'translateY(-50%)'
    } else if (anchor === 'center') {
        dialog.style.left = '50%'
        dialog.style.transform = 'translate(-50%, -50%)'
    } else {
        dialog.style.right = `${EDGE_GAP_PX}px`
        dialog.style.transform = 'translateY(-50%)'
    }
}

/**
 * 让 handle 拖动 target。返回解绑函数(组件销毁时调用)。
 * 拖动时手动切为 left/top 定位,与锚点用的 right/translate 互斥。
 */
export function bindDrag (handle: HTMLElement, target: HTMLElement): () => void {
    const onMouseDown = (e: MouseEvent): void => {
        e.preventDefault()
        const rect = target.getBoundingClientRect()
        const offsetX = e.clientX - rect.left
        const offsetY = e.clientY - rect.top
        // 先把当前屏幕位置固化为像素 left/top,再移除锚点的 transform/right;
        // 否则(如 center 锚点 left:50% + translate)一清 transform 面板就会跳到 left:50% 处
        target.style.left = `${rect.left}px`
        target.style.top = `${rect.top}px`
        target.style.right = 'auto'
        target.style.bottom = 'auto'
        target.style.transform = 'none'
        const onMove = (ev: MouseEvent): void => {
            target.style.left = `${ev.clientX - offsetX}px`
            target.style.top = `${ev.clientY - offsetY}px`
            target.style.right = 'auto'
            target.style.bottom = 'auto'
        }
        const onUp = (): void => {
            document.removeEventListener('mousemove', onMove)
            document.removeEventListener('mouseup', onUp)
        }
        document.addEventListener('mousemove', onMove)
        document.addEventListener('mouseup', onUp)
    }
    handle.addEventListener('mousedown', onMouseDown)
    return () => handle.removeEventListener('mousedown', onMouseDown)
}

/** 从终端标签尽量取一个可读会话名:标签标题优先,兜底 SSH user@host:port。 */
export function terminalLabel (tab: BaseTerminalTabComponent<any> | null): string {
    if (!tab) return '(no active terminal)'
    const t: any = tab
    const title =
        t.tab?.title ??
        (typeof t.getTabTitle === 'function' ? t.getTabTitle() : undefined) ??
        t.title
    if (title) return String(title)
    const conn = t.sshSession?.connection ?? t.session?.connection
    if (conn?.host) return `${conn.user ?? ''}@${conn.host}:${conn.port ?? 22}`
    // SSH profile 在连接建立前就可读,作为兜底,避免打开面板时 Target 要等会话连上
    const profile = t.profile?.options
    if (profile?.host) {
        const user = profile.user ?? profile.username ?? ''
        return `${user}@${profile.host}:${profile.port ?? 22}`
    }
    return '(this terminal)'
}
