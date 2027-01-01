import Foundation
import WebKit
import AppKit
extension Studio {
    func checkApp(){
        if isPreview && CommandLine.arguments.contains("--check-auto") {
            checkAutomaticPet()
            return
        }
        func report(_ label:String){
            self.web.evaluateJavaScript("JSON.stringify(window.studio.state)") { val,err in
                print(label,"mini",self.window.miniature,"frame",self.window.frame,"data",val ?? "-",err as Any)
                fflush(stdout)
            }
            if isPreview {
                self.web.takeSnapshot(with:nil){img,err in
                    guard let data=img?.tiffRepresentation,let png=NSBitmapImageRep(data:data)?.representation(using:.png,properties:[:]) else {print("snapshot failed",err as Any);return}
                    try? png.write(to:URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("tests/mac-"+label+".png"))
                }
            }
        }
        let env=ProcessInfo.processInfo.environment
        if let fixture=env["STUDIO_LOOPBACK"],let home=env["CODEX_HOME"],
           (home as NSString).lastPathComponent.hasPrefix("temp-home-"),
           let marker=try? String(contentsOfFile:home+"/fixture",encoding:.utf8),marker==fixture {
            prefs=[fixture:"in"]
            let background=env["STUDIO_TEST_BACKGROUND"]=="1"
            if background {
                // 仅测试应用在后台保留不可交互的面板，验证未获得焦点时不会写入已读记录。
                previousLaunch=false
                window.ignoresMouseEvents=true
                window.alphaValue=0
            }
            let code="""
            (async () => {
              const wait=ms=>new Promise(r=>setTimeout(r,ms))
              const check=async f=>{for(let i=0;i<100;i++){if(f())return;await wait(250)}throw new Error("timeout "+f.toString()+" "+JSON.stringify(window.studio?.state)+" "+id("outbox")?.innerText?.slice(0,120))}
              const id=s=>document.getElementById(s)
              await check(()=>window.studio?.state.ready&&window.studio.state.entry>2.3)
              if(window.studio.state.staff!==1) throw new Error("fixture mismatch")
              await check(()=>document.querySelector('.tag [data-signal=unread]')!==null)
              window.dispatchEvent(new KeyboardEvent("keydown",{key:"1"}))
              await check(()=>document.querySelector("#messages table")!==null)
              const background=\(background ? "true":"false")
              if(background){
                await wait(800)
                if(!document.querySelector('#badge [data-signal=unread]')||!document.querySelector('.tag [data-signal=unread]'))throw new Error('background marked as read')
              }else{
                await check(()=>document.querySelector('#badge [data-signal=done]')!==null&&document.querySelector('.tag [data-signal=done]')!==null)
              }
              if(!id('badge').textContent.includes('已完成')) throw new Error('wrong completion label')
              if(!id("readState").hidden || !(Number(document.querySelector("#messages .bot").dataset.num)>=0)) throw new Error("incomplete history")
              window.checkInitialRead=true
              const box=id("draft")
              box.value="工作室测试 · 来自 WKWebView"
              box.dispatchEvent(new Event("input"))
              id("sendChat").click()
              await check(()=>document.querySelectorAll("#messages table").length===2)
              if(!background)await check(()=>document.querySelector('#badge [data-signal=done]')!==null)
              return [document.querySelectorAll("#messages article").length,document.querySelectorAll("#messages .delivery").length,document.querySelectorAll("#outbox article").length].join(",")
            })()
            """
            var reported=false
            func poll() {
                self.web.evaluateJavaScript("window.checkResult || (window.checkInitialRead?'ready':'')") { result, error in
                    if let error=error {print(error);exit(2)}
                    if result as? String=="ready" {
                        if !reported {print("initial history ready");fflush(stdout);reported=true}
                        DispatchQueue.main.asyncAfter(deadline:.now()+0.4) { poll() }
                    } else if let payload=result as? String, !payload.isEmpty {
                        print("native UI loopback", payload)
                        fflush(stdout)
                        if payload=="4,1,0" { NSApp.terminate(nil) }
                        else {exit(2)}
                    } else {DispatchQueue.main.asyncAfter(deadline:.now()+0.4) { poll() }}
                }
            }
            DispatchQueue.main.asyncAfter(deadline:.now()+1.8) {
                if background {
                    self.present(false)
                    self.window.level = .floating
                    self.window.orderFrontRegardless()
                    self.web.evaluateJavaScript("window.studio.mini(false)")
                    guard !self.window.isKeyWindow && !NSApp.isActive else {exit(7)}
                } else if self.initialMini {self.expand()}
                self.web.evaluateJavaScript("window.checkTask="+code+".then(x=>window.checkResult=x,e=>window.checkResult=String(e));true") { _, error in
                    if let error=error {print(error);exit(2)}
                    poll()
                }
            }
            DispatchQueue.main.asyncAfter(deadline:.now()+40){exit(3)}
            return
        }
        if initialMini {
            DispatchQueue.main.asyncAfter(deadline:.now()+2.5) { report("compactLaunch") }
            DispatchQueue.main.asyncAfter(deadline:.now()+3.5) {
                for type in [NSEvent.EventType.leftMouseDown,.leftMouseUp] {
                    let e=NSEvent.mouseEvent(with:type,location:NSPoint(x:65,y:71),modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:self.window.windowNumber,context:nil,eventNumber:1,clickCount:1,pressure:1)!
                    self.window.sendEvent(e)
                }
            }
            DispatchQueue.main.asyncAfter(deadline:.now()+6.9) {
                report("petClick")
                self.web.evaluateJavaScript("document.getElementById('shrink').click()")
            }
            DispatchQueue.main.asyncAfter(deadline:.now()+7.8) { report("compactAgain") }
            DispatchQueue.main.asyncAfter(deadline:.now()+8.4) {NSApp.terminate(nil)}
            return
        }
        let calls:[(Double,()->Void)] = [
            (4,{report("room")}),
            (4.6,{self.web.evaluateJavaScript("document.querySelector('.tag').click()")}),
            (8.7,{report("task")}),
            (9.4,{self.web.evaluateJavaScript("document.getElementById('shrink').click()")}),
            (10.5,{report("mini")}),
            (11.3,{self.expand()}),
            (14.3,{report("again")}),
            (15.2,{NSApp.terminate(nil)})]
        for (seconds,action) in calls{
            DispatchQueue.main.asyncAfter(deadline:.now()+seconds,execute:action)
        }
    }
}
