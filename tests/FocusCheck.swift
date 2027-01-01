import Foundation
import AppKit
import WebKit

extension Studio {
    // 测试运行在独立的应用和虚构数据中。先等每次状态切换完成，再执行下一步。
    @MainActor
    private func runFocusTest() async throws {
        let other=Process()
        other.executableURL=URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("dist/FocusTarget")
        let w=window!
        let panel=NSWindow(contentRect:NSRect(x:w.frame.minX+10,y:w.frame.minY+10,width:180,height:48),styleMask:[.titled],backing:.buffered,defer:false)
        panel.title="窗口焦点测试"
        panel.isReleasedWhenClosed=false
        defer {
            panel.orderOut(nil)
            if other.isRunning {other.terminate()}
        }
        func pause(_ ms: UInt64) async throws {try await Task.sleep(nanoseconds:ms*1000000)}
        func js(_ expr:String) async throws -> Bool {
            let result=try await self.web.evaluateJavaScript("Boolean("+expr+")")
            return result as? Bool == true
        }
        func check(_ label:String,_ small:Bool,expr:String="true",otherActive:Bool=false,rows:Int=4) async throws {
            for _ in 0..<50 {
                let size=small ? w.frame.width==300 && w.frame.height==CGFloat(rows*70+42) && w.level == .floating : w.frame.width>500 && w.level == .normal
                let focus=otherActive ? !NSApp.isActive && other.isRunning && NSWorkspace.shared.frontmostApplication?.processIdentifier==other.processIdentifier : small || (w.isKeyWindow && NSApp.isActive)
                if focus && size && w.miniature==small {
                    let ok=try await js("window.studio?.state.mini === "+(small ? "true":"false")+" && ("+expr+")")
                    if ok && w.miniature==small {
                        print(label, "OK", "mini",small,"active",NSApp.isActive,"key",w.isKeyWindow)
                        fflush(stdout)
                        return
                    }
                }
                try await pause(80)
            }
            print("Failed",label,"app active",NSApp.isActive,"key",w.isKeyWindow,"mini",w.miniature,"frame",w.frame)
            throw NSError(domain:"FocusCheck",code:1)
        }
        func clickPet(home:Bool=false,next:Bool=false,external:Bool=false,avatar:Bool=false) {
            for kind in [NSEvent.EventType.leftMouseDown,.leftMouseUp] {
                let e=NSEvent.mouseEvent(with:kind,location:external ? NSPoint(x:-8,y:-11) : NSPoint(x:next ? 286 : (home || avatar ? 31 : 112),y:(home || next) ? 20 : w.frame.height-35),modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:w.windowNumber,context:nil,eventNumber:1,clickCount:1,pressure:1)!
                w.sendEvent(e)
            }
        }
        func outside(){self.outsidePress(at:NSPoint(x:w.frame.minX-3,y:w.frame.midY))}

        for _ in 0..<100 {
            if self.ready, try await js("window.studio?.state.ready && studio.state.entry>2.3") {break}
            try await pause(120)
        }
        try await check("focused",false,expr:"studio.state.entry>2.3")
        self.outsidePress(at:NSPoint(x:w.frame.midX,y:w.frame.midY))
        _=try await js("document.querySelector('.tag').click()")
        try await check("in-room click",false,expr:"studio.state.focus===0")
        _=try await js("document.dispatchEvent(new CompositionEvent('compositionstart'))")
        outside()
        try await pause(320)
        try await check("IME",false,expr:"studio.composing")
        _=try await js("document.dispatchEvent(new CompositionEvent('compositionend'))")
        try await pause(320)
        outside()
        try await check("outside",true)
        w.setFrameOrigin(NSPoint(x:w.frame.minX-48,y:w.frame.minY+30))
        let dragged=w.frame
        clickPet()
        try await pause(500)
        try await check("same conversation",false,expr:"studio.state.focus===0 && !document.querySelector('#panel').hidden")
        try other.run()
        try await check("switched applications",true,otherActive:true)
        try await pause(300)
        try await check("new app kept focus",true,otherActive:true)
        guard w.frame==dragged else {throw NSError(domain:"MovedPet",code:2)}
        clickPet()
        try await pause(510)
        try await check("second return",false,expr:"studio.state.focus===0")
        panel.makeKeyAndOrderFront(nil)
        w.makeKeyAndOrderFront(nil)
        panel.orderOut(nil)
        try await pause(270)
        try await check("brief focus change",false)
        panel.makeKeyAndOrderFront(nil)
        try await check("different key window",true)
        panel.orderOut(nil)
        clickPet()
        try await pause(520)
        try await check("third return",false,expr:"studio.state.focus===0")
        _=try await js("document.getElementById('shrink').click()")
        try await check("manual keeps conversation",true,expr:"studio.state.selected")
        let before=w.frame
        clickPet(external:true)
        try await pause(350)
        try await check("outside activation gesture",true,expr:"studio.state.petPage===0")
        clickPet(next:true)
        try await check("pet second page",true,expr:"studio.state.petPage===1 && document.querySelectorAll('.petRow').length===3",rows:3)
        guard w.frame.maxX==before.maxX,w.frame.minY==before.minY else{throw NSError(domain:"ShiftedFooter",code:2)}
        clickPet(next:true)
        try await check("pet first page",true,expr:"studio.state.petPage===0")
        clickPet(home:true)
        try await pause(520)
        try await check("home resumes conversation",false,expr:"studio.state.focus===0 && !document.querySelector('#panel').hidden")
        _=try await js("document.getElementById('shrink').click()")
        try await check("same person before visit",true,expr:"studio.state.selected")
        clickPet(avatar:true)
        try await check("avatar opens animation only",false,expr:"studio.state.roomFocus===0 && studio.state.watching && !studio.state.selected && document.querySelector('#panel').hidden")
        try await pause(700)
        try await check("no delayed chat",false,expr:"studio.state.focus===-1 && document.querySelector('#panel').hidden")
    }

    func checkAutomaticPet(){
        Task { @MainActor in
            do {try await self.runFocusTest(); NSApp.terminate(nil)}
            catch {print(error);fflush(stdout);exit(2)}
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+45){print("Focus test timeout");exit(3)}
    }
}
