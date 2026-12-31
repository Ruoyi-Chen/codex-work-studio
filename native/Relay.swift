import Foundation
import Darwin

// 一次发送只调用一次 thread/queue/add。无回执时先查原会话，避免重复投递。
enum StudioRelay {
    typealias Object = [String:Any]
    enum Failure:Error { case missing, invalid, communication, refused, rejected }
    static var binary:URL? {
        let candidates = [
            "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex",
            "/Applications/Codex.app/Contents/Resources/codex",
            "/opt/homebrew/bin/codex", "/usr/local/bin/codex"
        ]
        return candidates.first(where: { FileManager.default.isExecutableFile(atPath:$0) }).map { URL(fileURLWithPath:$0) }
    }
    static func submit(thread:String, client:String, text:String,attachments:[Object]=[]) -> Object {
        var sent = false
        func response(_ state:String, _ message:String)->Object {
            ["id":thread, "client":client, "state":state, "message":message]
        }
        guard UUID(uuidString:thread) != nil, UUID(uuidString:client) != nil,
              (!text.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty || !attachments.isEmpty), text.utf16.count <= 16000 else {
            return response("failed","请填写 1 到 16000 个字符的消息。")
        }
        let task=Process()
        let input=Pipe(), output=Pipe()
        guard let bin=binary else {return response("failed","没有找到 Codex 客户端，消息尚未发出。")}
        task.executableURL=bin
        task.arguments=["app-server","--stdio"]
        task.currentDirectoryURL=FileManager.default.temporaryDirectory
        task.standardInput=input;task.standardOutput=output;task.standardError=FileHandle.nullDevice
        let writer=input.fileHandleForWriting, reader=output.fileHandleForReading
        // 通过本地管道传正文。进程参数、URL 和日志里都不包含聊天内容。
        let timeout=DispatchWorkItem {
            if task.isRunning { task.terminate() }
        }
        do {
            try task.run()
            DispatchQueue.global(qos:.utility).asyncAfter(deadline:.now()+18, execute:timeout)
            defer {
                timeout.cancel()
                try? writer.close()
                try? reader.close()
                DispatchQueue.global(qos:.utility).asyncAfter(deadline:.now()+1.5) {
                    if task.isRunning { task.terminate() }
                }
            }
            var buffer=Data()
            func write(_ request:Object) throws {
                var line=try JSONSerialization.data(withJSONObject:request)
                line.append(10)
                try writer.write(contentsOf:line)
            }
            func receive(_ id:Int) throws -> Object {
                while true {
                    if let e=buffer.firstIndex(of:10) {
                        let row=Data(buffer[..<e]);buffer.removeSubrange(...e)
                        guard let obj=try? JSONSerialization.jsonObject(with:row) as? Object,
                              obj["id"] as? Int == id, obj["method"] == nil else {continue}
                        if let err=obj["error"] as? Object {
                            if err["code"] as? Int == -32601 { throw Failure.refused }
                            throw Failure.rejected
                        }
                        guard let res=obj["result"] as? Object else { throw Failure.communication }
                        return res
                    }
                    guard buffer.count<max(2_000_000,attachments.count*17_000_000+200_000) else {throw Failure.communication}
                    let part=reader.availableData
                    guard !part.isEmpty else {throw Failure.communication}
                    buffer.append(part)
                }
            }
            let app:Object=["name":"voxel_codex_studio","title":"Codex 工作室","version":Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "1.4.0"]
            let caps:Object=["experimentalApi":true,"requestAttestation":false]
            try write(["method":"initialize","id":1,"params":["clientInfo":app,"capabilities":caps]])
            _ = try receive(1)
            try write(["method":"initialized","params":Object()])
            let body:Object=["type":"text","text":text,"text_elements":[Object]()]
            let items=(text.isEmpty ? [Object]() : [body])+attachments
            let params:Object=["threadId":thread,"clientUserMessageId":client,"input":items]
            sent = true
            try write(["method":"thread/queue/add","id":2,"params":params])
            let result=try receive(2)
            guard let item=result["queuedSubmission"] as? Object,
                  item["clientUserMessageId"] as? String == client,
                  let itemID=item["id"] as? String,!itemID.isEmpty else {throw Failure.communication}
            return response("queued","已排队，等待原会话接收。")
        } catch Failure.refused {
            return response("failed","此版本不支持消息转发，请在 Codex 中查看。")
        } catch Failure.rejected {
            return response("failed","Codex 没有接受这条消息，请检查原会话和登录状态。")
        } catch {
            return sent ? response("unknown","未收到发送回执，请先查看原会话，避免重复发送。") :
                response("failed","连接本机 Codex 失败，消息尚未发出。")
        }
    }
}
