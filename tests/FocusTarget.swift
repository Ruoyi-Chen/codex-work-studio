import AppKit

// 独立进程提供一个临时窗口，验证工作室收起后新窗口仍在前台。
final class Target:NSObject,NSApplicationDelegate {
    var panel:NSWindow!
    func applicationDidFinishLaunching(_ note:Notification){
        let pos=NSScreen.main!.visibleFrame
        panel=NSWindow(contentRect:NSRect(x:pos.minX+34,y:pos.midY,width:208,height:58),styleMask:[.titled],backing:.buffered,defer:false)
        panel.title="切换窗口测试"
        let label=NSTextField(labelWithString:"正在验证自动收起")
        label.frame=NSRect(x:16,y:17,width:182,height:22)
        panel.contentView?.addSubview(label)
        panel.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
        DispatchQueue.main.asyncAfter(deadline:.now()+3){NSApp.terminate(nil)}
    }
}
let app=NSApplication.shared
let target=Target()
app.setActivationPolicy(.regular)
app.delegate=target
app.run()
