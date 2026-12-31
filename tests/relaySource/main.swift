import Foundation
import Darwin
signal(SIGPIPE, SIG_IGN)
let id=CommandLine.arguments[1]
let flag=CommandLine.arguments[2]
if flag=="checkPending" {
    let store=StudioData()
    _=store.snapshot()
    let pending=try store.queuedMessages(id:id)
    precondition(pending.count==1)
    precondition((pending[0]["text"] as? String ?? "").contains("工作室测试"))
    print("Pending text and queue readback succeeded")
} else if flag=="history" {
    let store=StudioData()
    _=store.snapshot()
    let page=store.conversation(id:id,before:nil)
    let messages=page["messages"] as! [[String:Any]]
    precondition(messages.count==4)
    precondition((messages.last?["text"] as? String ?? "").contains("工作室回传成功"))
    print("Swift readback succeeded")
} else {
    var extra=[[String:Any]]()
    if CommandLine.arguments.contains("--attachments"){
        let manager=StudioAttachments(),base=URL(fileURLWithPath:FileManager.default.currentDirectoryPath)
        let image=base.appendingPathComponent("demo.png"),doc=base.appendingPathComponent("sample file.md")
        let picked=manager.pick([image,doc],id:id)
        let data=try Data(contentsOf:image)
        let pasted=manager.paste("data:image/png;base64,"+data.base64EncodedString(),name:"paste.png",id:id)
        let items=(picked["items"] as! [[String:Any]])+(pasted["items"] as! [[String:Any]])
        let keys=items.map{$0["token"] as! String}
        precondition(keys.count==3)
        precondition(manager.resolve(id:"other",tokens:keys)==nil)
        precondition(manager.resolve(id:id,tokens:[keys[0],keys[0]])==nil)
        extra=manager.resolve(id:id,tokens:keys)!
        precondition(extra.map{$0["type"] as! String}==["localImage","text","image"])
        manager.discard(id:id,tokens:keys)
        precondition(manager.resolve(id:id,tokens:keys)==nil)
    }
    let result=StudioRelay.submit(thread:id,client:flag,text:"工作室测试\n第二行，原样传递 \"$HOME\" ;", attachments:extra)
    print(result["state"] as? String ?? "No status")
    precondition(result["state"] as? String == "queued")
}
