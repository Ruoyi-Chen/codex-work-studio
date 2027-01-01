import Foundation
import AppKit
import WebKit

private let corners: CGFloat = 17
private let preferenceLimits = ["workspace":512*1024,"viewState":8*1024]
final class StudioWindow: NSWindow {
    var miniature = false
    var press: ((NSPoint) -> Void)?
    var tap: ((NSPoint) -> Void)?
    var popup: ((NSEvent)->Void)?
    var minimize: (()->Void)?
    private var pressedPoint:NSPoint?
    private var dragStart: NSPoint?
    private var startOrigin = NSPoint.zero
    private var dragged = false
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { !miniature }

    override func sendEvent(_ event: NSEvent) {
        if miniature {
            switch event.type {
            case .leftMouseDown:
                startOrigin = frame.origin
                let point = event.locationInWindow
                // 系统激活窗口时可能先发一对不在内容区的点击，不把它当作打开桌宠的手势。
                guard NSRect(origin:.zero,size:frame.size).contains(point) else {
                    pressedPoint=nil;dragStart=nil;return
                }
                pressedPoint = NSPoint(x:point.x,y:frame.height-point.y)
                if let point=pressedPoint {press?(point)}
                dragStart = NSEvent.mouseLocation
                dragged = false
                return
            case .leftMouseDragged:
                guard let first = dragStart else { return }
                let point = NSEvent.mouseLocation
                let dx = point.x - first.x, dy = point.y - first.y
                if hypot(dx,dy) > 3 || dragged {
                    dragged = true
                    setFrameOrigin(NSPoint(x:startOrigin.x+dx,y:startOrigin.y+dy))
                }
                return
            case .leftMouseUp:
                if dragStart != nil && !dragged,let point=pressedPoint {
                    // 等触发展开的鼠标事件交还给系统后，再改变窗口的层级和大小。
                    DispatchQueue.main.async { [weak self] in
                        guard let self=self,self.miniature else{return}
                        self.tap?(point)
                    }
                }
                else { constrainPet() }
                dragStart = nil;pressedPoint=nil
                return
            case .rightMouseDown: popup?(event);return
            default:break
            }
        } else if event.type == .leftMouseDown {
            let p = event.locationInWindow
            let top = frame.height - p.y
            // 顶部可拖动区域避开完整的四组灯色和右侧按钮。
            let margin:CGFloat = frame.width>1000 ? 296 : 222
            let inGrip = abs(p.x-frame.width/2)>margin && p.x<frame.width-355
            if top < 12 || (top < 72 && inGrip) {
                performDrag(with:event)
                return
            }
        }
        super.sendEvent(event)
    }

    func constrainPet() {
        guard miniature, let bounds = (screen ?? NSScreen.main)?.visibleFrame else { return }
        setFrameOrigin(NSPoint(x:max(bounds.minX,min(bounds.maxX-frame.width,frame.minX)),
                               y:max(bounds.minY,min(bounds.maxY-frame.height,frame.minY))))
    }
    override func performKeyEquivalent(with event: NSEvent) -> Bool {
        if event.modifierFlags.intersection(.deviceIndependentFlagsMask).contains(.command) {
            switch event.charactersIgnoringModifiers {
            case "w", "m": minimize?();return true
            case "q": NSApp.terminate(nil);return true
            default:break
            }
        }
        return super.performKeyEquivalent(with:event)
    }
}

final class StudioView: WKWebView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) {
        menu.items = menu.items.filter { ($0.action == #selector(NSText.copy(_:))) || ($0.action == #selector(NSText.paste(_:))) }
    }
}
final class Studio: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window:StudioWindow!
    var web:StudioView!
    var floating:NSStatusItem!
    var expandedFrame = NSRect.zero
    var petFrame = NSRect.zero
    private lazy var employeeSeats=UserDefaults.standard.dictionary(forKey:"employeeSeats") as? [String:Int] ?? [:]
    private var petSize=NSSize(width:300,height:322)
    private lazy var employeeNames=UserDefaults.standard.dictionary(forKey:"employeeNames") as? [String:String] ?? [:]
    var timer: Timer?
    var ready=false, loading=false
    var sentRevision = -1
    var validIDs=Set<String>()
    var pendingRoster=false
    let outgoing=DispatchQueue(label:"local.studio.chat",qos:.userInitiated)
    var viewing="", reading=""
    var sentIDs=Set<String>(),busyIDs=Set<String>()
    lazy var store=StudioData(preferences:.standard)
    private let dictation=StudioVoice()
    private let attachments=StudioAttachments()
    private var choosingAttachment=false
    let queue=DispatchQueue(label:"local.studio.read",qos:.utility)
    lazy var prefs: [String:String] = UserDefaults.standard.dictionary(forKey:"choices") as? [String:String] ?? [:]
    var isPreview = CommandLine.arguments.contains("--demo")
    var initialMini = CommandLine.arguments.contains("--mini")
    var previousLaunch = false
    private var focusCheck:DispatchWorkItem?
    private var outsideMonitor:Any?
    private var openedAt:TimeInterval=0

    func applicationDidFinishLaunching(_ note:Notification) {
        #if STUDIO_QA
        isPreview = isPreview || CommandLine.arguments.contains("--preview")
        #endif
        signal(SIGPIPE,SIG_IGN)
        buildMenu()
        let bounds = NSScreen.main!.visibleFrame
        let w = min(1270,bounds.width-32), h = min(800,bounds.height-30)
        expandedFrame = NSRect(x:floor(bounds.midX-w/2),y:floor(bounds.midY-h/2),width:w,height:h)
        petFrame = corner(bounds)
        let frame=initialMini ? petFrame : expandedFrame
        let win=StudioWindow(contentRect:frame,styleMask:[.borderless],backing:.buffered,defer:false)
        window=win; win.isReleasedWhenClosed=false; win.delegate=self
        win.title="Codex 工作室"
        win.minimize = { [weak self] in self?.compact() }
        win.press = { [weak self] point in self?.petEvent(point,pressed:true) }
        win.tap = { [weak self] point in self?.petEvent(point,pressed:false) }
        win.popup = { [weak self] event in
            guard let menu=self?.floating.menu, let view=self?.web else{return}
            NSMenu.popUpContextMenu(menu,with:event,for:view)
        }
        win.backgroundColor = .clear
        win.isOpaque=false; win.hasShadow = !initialMini
        win.isRestorable=false;win.animationBehavior = .none
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        // 桌宠通过原生点击转发，后台任务变更也能播放提示音。
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self,name:"studio")
        config.preferences.javaScriptCanOpenWindowsAutomatically=false
        let v=StudioView(frame:NSRect(origin:.zero,size:frame.size),configuration:config)
        web=v; v.setValue(false,forKey:"drawsBackground");v.wantsLayer=true
        v.layer?.masksToBounds=true;v.layer?.cornerCurve = .continuous
        v.autoresizingMask=[.width,.height]
        v.navigationDelegate=self
        win.contentView=v
        present(initialMini)
        if !initialMini {
            win.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps:true)
        }
        guard let dir=Bundle.main.resourceURL else { NSApp.terminate(nil);return }
        var url=dir.appendingPathComponent("index.html")
        if isPreview {url=URL(string:url.absoluteString+"#preview")!}
        v.loadFileURL(url,allowingReadAccessTo:dir)
        if !isPreview {
            timer=Timer.scheduledTimer(withTimeInterval:3.0,repeats:true) { [weak self] _ in self?.refresh() }
            timer?.tolerance=0.5
        }
        NotificationCenter.default.addObserver(self,selector:#selector(screenChanged),name:NSApplication.didChangeScreenParametersNotification,object:nil)
        NSWorkspace.shared.notificationCenter.addObserver(self,selector:#selector(spaceDidChange(_:)),name:NSWorkspace.activeSpaceDidChangeNotification,object:nil)
        previousLaunch=true
        #if STUDIO_QA
        checkApp()
        #endif
    }
    func corner(_ bounds:NSRect)->NSRect {
        NSRect(x:bounds.maxX-petSize.width-16,y:bounds.minY+9,width:petSize.width,height:petSize.height)
    }
    private func updatePetSize(_ rows:Int) {
        guard (0...4).contains(rows) else{return}
        let size=rows==0 ? NSSize(width:148,height:153) : NSSize(width:300,height:CGFloat(rows*70+42))
        guard size != petSize else{return}
        let before=window.miniature ? window.frame : petFrame
        petSize=size
        petFrame=NSRect(x:before.maxX-size.width,y:before.minY,width:size.width,height:size.height)
        if window.miniature {
            window.setFrame(petFrame,display:true)
            window.constrainPet()
            petFrame=window.frame
        }
    }
    private func petEvent(_ point:NSPoint,pressed:Bool) {
        guard ready else {return}
        let code=pressed ? "window.studio.pressPet(x,y)" : "window.studio.tapPet(x,y)"
        web.callAsyncJavaScript(code,arguments:["x":Double(point.x),"y":Double(point.y)],in:nil,in:.page) { [weak self] result in
            if case .failure = result, let self=self, self.window.miniature {
                self.web.evaluateJavaScript("window.studio?.failed()")
            }
        }
    }
    @objc func screenChanged(){
        guard let w=window, let current=(w.screen ?? NSScreen.main)?.visibleFrame else {return}
        if w.miniature {w.constrainPet();petFrame=w.frame}
        else { expandedFrame=w.constrainFrameRect(expandedFrame,to:w.screen);w.setFrame(expandedFrame,display:true) }
        if !NSScreen.screens.contains(where:{$0.visibleFrame.contains(petFrame)}) {petFrame=corner(current)}
    }
    // 展开时才接收外部鼠标按下的通知。普通应用切换由窗口和应用焦点通知处理。
    private func watchOutsideClicks(_ enabled:Bool) {
        if let monitor=outsideMonitor {
            NSEvent.removeMonitor(monitor)
            outsideMonitor=nil
        }
        guard enabled else {return}
        openedAt=ProcessInfo.processInfo.systemUptime
        outsideMonitor=NSEvent.addGlobalMonitorForEvents(matching:[.leftMouseDown,.rightMouseDown,.otherMouseDown]) { [weak self] event in
            guard let self=self, event.timestamp>=self.openedAt else {return}
            self.outsidePress(at:NSEvent.mouseLocation)
        }
    }
    func outsidePress(at point:NSPoint) {
        guard let win=window,!win.miniature,!win.frame.contains(point),!dictation.authorizing,!choosingAttachment else{return}
        if let button=floating?.button, let host=button.window,
           host.convertToScreen(button.convert(button.bounds,to:nil)).contains(point) {return}
        // 中文候选框也可能属于其他进程，选词时不要误收起。
        let opened=openedAt
        web.evaluateJavaScript("window.studio?.composing === true") { [weak self] value,_ in
            guard let self=self,self.openedAt==opened,value as? Bool != true,!self.window.miniature else{return}
            self.checkFocus(.outside)
        }
    }
    private func cancelFocusCheck() {
        focusCheck?.cancel()
        focusCheck=nil
        losses.removeAll()
    }
    private enum Loss:Hashable {case outside,app,window,space,covered}
    private var losses:Set<Loss>=[]
    // 只复核实际发生过的离开事件。展开时 AppKit 仍在切换窗口层级，暂时无焦点不代表用户离开。
    private func checkFocus(_ loss:Loss) {
        guard let win=window,!win.miniature,previousLaunch else{return}
        losses.insert(loss)
        if focusCheck != nil {return}
        let opened=openedAt
        let job=DispatchWorkItem { [weak self] in
            guard let self=self,self.openedAt==opened,let win=self.window,!win.miniature else{return}
            let reasons=self.losses
            self.cancelFocusCheck()
            guard win.attachedSheet==nil,NSApp.modalWindow==nil,!self.dictation.authorizing,!self.choosingAttachment else{return}
            let leftApp=reasons.contains(.app) && !NSApp.isActive
            let switchedWindow=reasons.contains(.window) && !win.isKeyWindow && NSApp.keyWindow != nil && NSApp.keyWindow !== win && NSApp.keyWindow?.parent !== win
            let changedSpace=reasons.contains(.space) && !win.isOnActiveSpace
            let covered=reasons.contains(.covered) && !win.occlusionState.contains(.visible) && !win.isKeyWindow
            if reasons.contains(.outside) || leftApp || switchedWindow || changedSpace || covered {
                self.setCompact(automatic:true)
            }
        }
        focusCheck=job
        DispatchQueue.main.asyncAfter(deadline:.now()+0.12,execute:job)
    }
    func applicationDidResignActive(_ notification:Notification) {
        checkFocus(.app)
    }
    func windowDidResignKey(_ notification:Notification) {checkFocus(.window)}
    func windowDidBecomeKey(_ notification:Notification) {cancelFocusCheck()}
    func windowDidChangeOcclusionState(_ notification:Notification) {
        if let win=window,!win.occlusionState.contains(.visible) {checkFocus(.covered)}
    }
    @objc private func spaceDidChange(_ notification:Notification) {checkFocus(.space)}
    func applicationWillTerminate(_ notification:Notification) {
        cancelFocusCheck()
        dictation.cancel()
        watchOutsideClicks(false)
        NSWorkspace.shared.notificationCenter.removeObserver(self)
    }
    func present(_ small:Bool){
        cancelFocusCheck()
        watchOutsideClicks(!small)
        window.miniature=small
        window.level=small ? .floating : .normal
        window.collectionBehavior=small ? [.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle] : [.moveToActiveSpace,.fullScreenAuxiliary]
        window.hasShadow = !small
        web.layer?.cornerRadius=small ? 0 : corners
        window.setFrame(small ? petFrame : expandedFrame,display:true)
        if small {window.constrainPet()}
        window.invalidateShadow()
    }
    func buildMenu() {
        let root=NSMenu()
        let appItem=NSMenuItem()
        let app=NSMenu()
        app.addItem(withTitle:"退出 Codex 工作室",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        appItem.submenu=app;root.addItem(appItem)
        let editItem=NSMenuItem(),edit=NSMenu(title:"编辑")
        for (name,action,key) in [("拷贝","copy:","c"),("剪切","cut:","x"),("粘贴","paste:","v"),("全选","selectAll:","a")] {
            edit.addItem(withTitle:name,action:Selector(action),keyEquivalent:key)
        }
        editItem.submenu=edit;root.addItem(editItem)
        NSApp.mainMenu=root
        let item=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        floating=item
        item.button?.toolTip="Codex 工作室"
        let symbol=NSImage(size:NSSize(width:19,height:18),flipped:false){ _ in
            NSColor.black.setFill()
            let rows=["    ##   ","    #    "," ####### ","##     ##","## # # ##","##     ##"," ####### ","  ## ##  "]
            for (j,row) in rows.enumerated(){for (i,value) in row.enumerated() where value=="#"{
                NSRect(x:CGFloat(i*2),y:CGFloat((7-j)*2+1),width:2,height:2).fill()
            }}
            return true
        }
        symbol.isTemplate=true;item.button?.image=symbol
        let menu=NSMenu()
        for (name,action) in [("进入工作室",#selector(expand)),("员工名单",#selector(roster)),("收为桌宠",#selector(compact)),("放回右下角",#selector(home))] {
            let button=menu.addItem(withTitle:name,action:action,keyEquivalent:"")
            button.target=self
        }
        menu.addItem(.separator())
        menu.addItem(withTitle:"退出工作室",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        item.menu=menu
    }
    @objc func expand() { enter("") }
    private func enter(_ target:String,personOnly:Bool=false) {
        cancelFocusCheck()
        if window.miniature {
            petFrame=window.frame
            if let current=window.screen?.visibleFrame, !current.intersects(expandedFrame) {
                expandedFrame.origin=NSPoint(x:current.midX-expandedFrame.width/2,y:current.midY-expandedFrame.height/2)
            }
            present(false)
            if ready {
                web.callAsyncJavaScript("window.studio.mini(false,false,target,personOnly)",
                    arguments:["target":target,"personOnly":personOnly],in:nil,in:.page){ _ in }
            }
        }
        NSApp.activate(ignoringOtherApps:true)
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(web)
        refresh()
    }
    @objc func compact() {setCompact(automatic:false)}
    private func setCompact(automatic:Bool) {
        guard !window.miniature else{return}
        dictation.cancel()
        viewing=""
        pendingRoster=false
        expandedFrame=window.frame
        if ready {web.evaluateJavaScript(automatic ? "window.studio.mini(true,true)" : "window.studio.mini(true)")}
        present(true)
        window.orderFrontRegardless()
    }
    @objc func home() {
        if let screen=window.screen ?? NSScreen.main {petFrame=corner(screen.visibleFrame)}
        compact();window.setFrame(petFrame,display:true)
    }
    @objc func roster() {
        expand()
        if ready {web.evaluateJavaScript("window.studio.showRoster()")}else{pendingRoster=true}
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool {
        if previousLaunch {expand()}
        return true
    }
    func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void) {
        let url=navigationAction.request.url
        let allowed=url?.isFileURL==true && url?.lastPathComponent=="index.html"
        decisionHandler(allowed ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView) {
        dictation.cancel();ready=false;viewing="";webView.reload()
    }
    func javascript(_ name:String,_ data:[String:Any]) {
        guard ready else {return}
        web.callAsyncJavaScript("window.studio."+name+"(data)",arguments:["data":data],in:nil,in:.page) { _ in }
    }
    func admitted(_ id:String)->Bool {
        return validIDs.contains(id) && UUID(uuidString:id) != nil && prefs[id] != "fired" && prefs[id] != "out"
    }
    func history(_ id:String,before:Int?=nil) {
        guard !isPreview, admitted(id), !id.isEmpty else{return}
        if before==nil {
            if reading==id {return}
            reading=id
        }
        queue.async { [weak self] in
            guard let self=self else{return}
            let data=self.store.conversation(id:id,before:before)
            DispatchQueue.main.async {
                if before==nil && self.reading==id {self.reading=""}
                guard self.viewing==id, self.admitted(id) else{return}
                self.javascript("history",data)
            }
        }
    }
    private func pickAttachments(_ id:String){
        guard !isPreview,viewing==id,admitted(id),!window.miniature,!choosingAttachment else{return}
        choosingAttachment=true
        let picker=NSOpenPanel()
        picker.canChooseDirectories=true
        picker.canChooseFiles=true
        picker.allowsMultipleSelection=true
        picker.message="添加图片，或让原会话引用本机文件和文件夹"
        picker.prompt="添加"
        picker.beginSheetModal(for:window){ [weak self] code in
            guard let self=self else{return}
            self.choosingAttachment=false
            if code == .OK,self.viewing==id,self.admitted(id){
                self.javascript("media",self.attachments.pick(picker.urls,id:id))
            }
        }
    }
    func submit(_ value: [String:Any]){
        guard !isPreview,let id=value["id"] as? String,viewing==id,admitted(id),
              let client=value["client"] as? String,UUID(uuidString:client) != nil,let text=value["text"] as? String,
              !sentIDs.contains(client) else{return}
        let tokens=value["attachments"] as? [String] ?? []
        guard let inputs=attachments.resolve(id:id,tokens:tokens) else{
            javascript("receipt",["id":id,"client":client,"state":"failed","message":"附件已失效，请移除后重新选择。"])
            return
        }
        sentIDs.insert(client)
        if sentIDs.count>4096 {sentIDs=[client]}
        let waitingAtSend=busyIDs.contains(id)
        outgoing.async { [weak self] in
            let result=StudioRelay.submit(thread:id,client:client,text:text,attachments:inputs)
            DispatchQueue.main.async {
                guard let self=self else{return}
                if result["state"] as? String != "failed" {self.attachments.discard(id:id,tokens:tokens)}
                self.javascript("receipt",result)
                if self.viewing==id {self.history(id)}
                self.refresh()
                // 桌面端读取外部队列需要时间。仅在消息仍待接收、原会话空闲时唤醒它。
                guard result["state"] as? String=="queued", !waitingAtSend else{return}
                DispatchQueue.main.asyncAfter(deadline:.now()+14) { [weak self] in
                    guard let self=self, self.admitted(id), !self.busyIDs.contains(id) else{return}
                    self.queue.async {
                        let stillQueued=(try? self.store.queuedMessages(id:id))?.contains{$0["client"] as? String==client} ?? false
                        DispatchQueue.main.async {
                            guard stillQueued,self.admitted(id),!self.busyIDs.contains(id),!self.isPreview,
                                let url=URL(string:"codex://threads/"+id) else{return}
                            #if !STUDIO_QA
                            let config=NSWorkspace.OpenConfiguration()
                            config.activates=false
                            NSWorkspace.shared.open(url,configuration:config){_,_ in }
                            #endif
                        }
                    }
                }
            }
        }
    }
    // 聊天中的链接仅响应用户主动点击，文件只在 Finder 中定位。
    func follow(_ raw:String){
        guard admitted(viewing), raw.utf8.count<8192 else{return}
        if let url=URL(string:raw),["http","https"].contains(url.scheme?.lowercased() ?? ""),url.host != nil,
           url.user==nil,url.password==nil {
            NSWorkspace.shared.open(url)
            return
        }
        if raw.hasPrefix("/"),!raw.hasPrefix("//"),
           let path=raw.removingPercentEncoding?.components(separatedBy:"#").first,
           FileManager.default.fileExists(atPath:path) {
            NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath:path)])
            return
        }
        javascript("linkError",[:])
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.frameInfo.isMainFrame,let body=message.body as? [String:Any],let name=body["action"] as? String else{return}
        // 演示只允许窗口操作，所有本机数据、权限请求和发送入口都关闭。
        if isPreview && !["ready","fault","mini","expand","visit","petRows"].contains(name) {return}
        // 用 JSON 数据保留可空字段，工作间与视角只写入本应用偏好。
        if let limit=preferenceLimits[name] {
            guard let value=body["value"] as? [String:Any], JSONSerialization.isValidJSONObject(value),
                  let data=try? JSONSerialization.data(withJSONObject:value),data.count<=limit else{return}
            UserDefaults.standard.set(data,forKey:name+"V1")
            return
        }
        switch name {
        case "ready":
            ready=true;sentRevision = -1
            if window.miniature { web.evaluateJavaScript("window.studio.mini(true)");window.orderFrontRegardless() }
            if pendingRoster {web.evaluateJavaScript("window.studio.showRoster()");pendingRoster=false}
            refresh()
        case "fault":
            if window.miniature{expand()}
        case "mini":compact()
        case "visit":
            guard window.miniature,let id=body["value"] as? String else{return}
            guard isPreview || admitted(id) else{web.evaluateJavaScript("window.studio.failed()");return}
            enter(id,personOnly:true)
        case "expand":
            guard window.miniature else {return}
            let id=body["value"] as? String ?? ""
            enter(id=="office" || isPreview || admitted(id) ? id : "")
        case "petRows":
            if let n=body["value"] as? Int {updatePetSize(n)}
        case "employeeSeats":
            guard !isPreview,let items=body["value"] as? [String:Int] else{return}
            for (id,index) in items where validIDs.contains(id) && index>=0 && employeeSeats[id]==nil {
                employeeSeats[id]=index
            }
            UserDefaults.standard.set(employeeSeats,forKey:"employeeSeats")
        case "employeeNames":
            guard !isPreview,let items=body["value"] as? [String:String] else {return}
            for (id,value) in items where validIDs.contains(id) && UUID(uuidString:id) != nil {
                let name=value.trimmingCharacters(in:.whitespacesAndNewlines)
                if (1...12).contains(name.count),name.rangeOfCharacter(from:.controlCharacters)==nil {
                    employeeNames[id]=name
                }
            }
            UserDefaults.standard.set(employeeNames,forKey:"employeeNames")
        case "miniAppearance":
            if let choice=body["value"] as? String, ["team","pip"].contains(choice) {
                UserDefaults.standard.set(choice,forKey:"petLayoutV2")
            }
        case "conversation":
            let id=body["value"] as? String ?? ""
            if id != viewing {dictation.cancel()}
            viewing=(!window.miniature && admitted(id)) ? id : ""
            if !viewing.isEmpty {history(viewing)}
        case "seen":
            guard !isPreview, !window.miniature, window.isKeyWindow, NSApp.isActive,
                  let data=body["value"] as? [String:String], let id=data["id"], let key=data["key"],
                  id==viewing, admitted(id) else {return}
            queue.async { [weak self] in
                guard let self=self, self.store.markSeen(id:id,key:key) else {return}
                DispatchQueue.main.async { self.refresh() }
            }
        case "older":
            if let value=body["value"] as? [String:Any],let id=value["id"] as? String,id==viewing,
               let cursor=value["cursor"] as? Int,cursor>=0 {history(id,before:cursor)}
        case "message":
            if let value=body["value"] as? [String:Any] {submit(value)}
        case "voice":
            guard !isPreview,let data=body["value"] as? [String:String],let id=data["id"],id==viewing,
                  !window.miniature,admitted(id),let action=data["op"],let token=data["token"],UUID(uuidString:token) != nil else{return}
            if action=="start"{
                dictation.start(id:id,token:token,language:data["language"] ?? "zh-CN"){ [weak self] response in
                    guard let self=self,self.viewing==id,!self.window.miniature else{return}
                    self.javascript("voice",response)
                }
            }else if action=="stop" {dictation.stop(token)}
            else if action=="cancel"{dictation.cancel()}
        case "pickFiles":
            if let id=body["value"] as? String {pickAttachments(id)}
        case "dropFile":
            if let item=body["value"] as? [String:String], let id=item["id"],id==viewing,let token=item["token"]{
                attachments.discard(id:id,tokens:[token])
            }
        case "pasteImage":
            if let item=body["value"] as? [String:String],let id=item["id"],viewing==id,admitted(id),
                let dataURL=item["data"],!isPreview,!window.miniature {
                var response=attachments.paste(dataURL,name:item["name"] ?? "",id:id)
                response["paste"]=true
                javascript("media",response)
            }
        case "link":
            if let url=body["value"] as? String {follow(url)}
        case "choose":
            if let data=body["value"] as? [String:String],let id=data["id"],validIDs.contains(id),
               let mode=data["mode"], ["in","out","fired"].contains(mode){
                prefs[id]=mode
                if id==viewing && mode != "in" {dictation.cancel();viewing=""}
                UserDefaults.standard.set(prefs,forKey:"choices")
            }
        case "auto":
            prefs=prefs.filter{$0.value=="fired"}
            UserDefaults.standard.set(prefs,forKey:"choices")
        case "open":
            // Keep the pet compact. Only an existing local thread UUID can be routed to Codex.
            guard let id=body["value"] as? String,admitted(id),
                  let url=URL(string:"codex://threads/"+id),NSWorkspace.shared.open(url) else {
                web.evaluateJavaScript("window.studio.failed()")
                return
            }
            if !window.miniature {compact()}
        default:break
        }
    }
    func refresh() {
        if !ready || loading || isPreview {return}
        loading=true
        if !viewing.isEmpty {history(viewing)}
        queue.async { [weak self] in
            guard let self=self else{return}
            let snapshot=self.store.snapshot()
            DispatchQueue.main.async {
                self.loading=false
                guard let revision=snapshot["revision"] as? Int,revision != self.sentRevision else{return}
                var payload=snapshot
                let threads=payload["threads"] as? [[String:Any]] ?? []
                self.validIDs=Set(threads.compactMap{$0["id"] as? String})
                self.busyIDs=Set(threads.filter{$0["status"] as? String=="working"}.compactMap{$0["id"] as? String})
                payload["appearance"]=UserDefaults.standard.string(forKey:"petLayoutV2") ?? "team"
                payload["names"]=self.employeeNames
                payload["seats"]=self.employeeSeats
                payload["choices"]=self.prefs.filter{self.validIDs.contains($0.key)}
                // 只在页面首次同步时恢复，后续轮询不覆盖正在操作的界面。
                if self.sentRevision == -1 {
                    for (name,limit) in preferenceLimits {
                        guard let data=UserDefaults.standard.data(forKey:name+"V1"),data.count<=limit,
                              let value=try? JSONSerialization.jsonObject(with:data) as? [String:Any] else{continue}
                        payload[name]=value
                    }
                }
                self.web.callAsyncJavaScript("window.studio.receive(data)",arguments:["data":payload],in:nil,in:.page){result in
                    if case .success = result { self.sentRevision=revision }
                }
            }
        }
    }
}
let app=NSApplication.shared
let delegate=Studio()
app.setActivationPolicy(.accessory)
app.delegate=delegate
app.run()
