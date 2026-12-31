import Foundation
import SQLite3
import Darwin

// 只在一个后台串行队列调用。实时连接随每次读取释放。
final class StudioData {
    private typealias Object = [String: Any]
    private let root: URL
    private let databases=DatabaseReader()
    private var cache: [String: Record] = [:]
    private var revision = 0
    private var lastError = ""
    private let preferences: UserDefaults?
    private var seen: [String:String]
    private let firstCheck: Int

    init(preferences: UserDefaults? = nil) {
        self.preferences = preferences
        seen = preferences?.dictionary(forKey:"seenStudioReplies") as? [String:String] ?? [:]
        let since = preferences?.integer(forKey:"firstInboxCheck") ?? 0
        firstCheck = since > 0 ? since : Int(Date().timeIntervalSince1970)
        if since == 0 { preferences?.set(firstCheck,forKey:"firstInboxCheck") }
        let configured = ProcessInfo.processInfo.environment["CODEX_HOME"] ?? ""
        root = configured.isEmpty
            ? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".codex")
            : URL(fileURLWithPath: (configured as NSString).expandingTildeInPath)
    }

    private struct Record {
        let key: [String]
        var value: Object
        let rank: Int
        let updated: Int
        let id: String
    }

    // 只记录实际看过的那版回复。过期面板的回执不能清掉新一轮的蓝灯。
    @discardableResult
    func markSeen(id:String,key:String) -> Bool {
        guard !key.isEmpty, var record=cache[id],
              record.value["unread"] as? Bool == true,
              record.value["readKey"] as? String == key else { return false }
        seen[id]=key
        preferences?.set(seen,forKey:"seenStudioReplies")
        record.value["unread"]=false
        cache[id]=record
        revision += 1
        return true
    }

    private struct Activity {
        var status = ""
        var request = ""
        var detail = ""
        var question = ""
        var steps = [[String: String]]()
        var turns = 0
        var actions = 0
        var artifact = false
        var previousWork = false

        mutating func read(_ item: Object, type: String) {
            switch type {
            case "userMessage", "UserMessage", "user_message":
                let text = (item["content"] as? [Object] ?? []).compactMap { block -> String? in
                    guard block["type"] as? String == "text" else { return nil }
                    return block["text"] as? String
                }.joined(separator: "\n")
                let msg = text.isEmpty ? (item["message"] as? String ?? item["text"] as? String ?? "") : text
                if !msg.isEmpty { request = msg }
                question = ""
            case "agentMessage", "AgentMessage", "agent_message":
                let text = item["text"] as? String ?? item["message"] as? String ?? ""
                if !text.isEmpty { detail = text }
                if let questions = item["questions"] as? [Object], !questions.isEmpty {
                    question = questions.compactMap { $0["title"] as? String ?? $0["question"] as? String }.joined(separator: "\n")
                    if question.isEmpty { question = text }
                } else if (item["phase"] as? String) == "final_answer" && item["delivery"] as? String != "async" {
                    question = ""
                }
            case "requestUserInput", "request_user_input", "requestApproval", "exec_approval_request", "apply_patch_approval_request":
                let state = item["status"] as? String ?? "pending"
                if ["pending","inProgress","waiting"].contains(state) {
                    let prompts = (item["questions"] as? [Object] ?? []).compactMap {
                        ($0["title"] as? String ?? $0["question"] as? String)?.trimmingCharacters(in:.whitespacesAndNewlines)
                    }.filter { !$0.isEmpty }
                    question = prompts.joined(separator:"\n")
                    if question.isEmpty {
                        let approval = ["requestApproval","exec_approval_request","apply_patch_approval_request"].contains(type)
                        question = approval ? "请回到 Codex 原会话查看审批请求。" : "请回到 Codex 原会话回复待确认的问题。"
                    }
                } else {
                    question = ""
                }
            case "plan", "Plan", "plan_update":
                let entries = item["plan"] as? [Object] ?? item["steps"] as? [Object] ?? []
                steps = entries.prefix(50).compactMap { entry in
                    guard let title = entry["step"] as? String ?? entry["text"] as? String,
                          let state = entry["status"] as? String else { return nil }
                    let normalized = state == "inProgress" ? "in_progress" : state
                    guard ["completed","in_progress","pending"].contains(normalized) else { return nil }
                    return ["text": String(title.prefix(240)), "status": normalized]
                }
            default: break
            }
        }

        func state(age: Int) -> (name: String, reason: String, rank: Int) {
            switch status {
            case "failed", "error":
                if age > 86400 { return ("idle","此前执行失败，已超过 24 小时",2) }
                return ("help","最近一轮执行失败，请在 Codex 查看原因",1)
            case "interrupted", "cancelled", "aborted": return ("idle","任务已中断",2)
            case "waitingForUser", "waitingForApproval", "requiresAction": return ("help","Codex 正在等待你的操作",0)
            case "inProgress", "in_progress", "running", "active":
                if !question.isEmpty && age <= 86400 { return ("help","Codex 提出了问题，尚未看到新的用户回复",0) }
                if age > 1800 { return ("idle","超过 30 分钟无新记录，运行状态待确认",2) }
                return ("working","Codex 正在处理本轮任务",0)
            case "completed", "complete":
                if !question.isEmpty { return ("help","最近一次回复中有待确认的问题",0) }
                let lastPart = String(detail.suffix(550))
                if lastPart.range(of: #"(?:请你?先(?:在.{0,20})?(?:完成登录|登录|扫码|授权|批准|接管|点击.{0,8}允许)|等你(?:确认|授权|批准|登录)后我再|(?:需要|还差)你(?:手动)?(?:确认|授权|批准|登录|扫码).{0,35}(?:再继续|才能继续)|please (?:sign in|approve|confirm).{0,50}(?:before I can|to continue))"#,options:[.regularExpression,.caseInsensitive]) != nil {
                    return ("help","最近回复提到了需要你处理的步骤，请查看原会话",0)
                }
                return ("done","本轮对话已结束",2)
            default: return ("idle","暂时没有可用的轮次状态",2)
            }
        }
    }

    func snapshot() -> [String: Any] {
        do { return try collect() }
        catch {
            return result(error: "暂时无法读取本地 Codex 会话，稍后会自动重试。")
        }
    }

    private func result(error: String = "") -> Object {
        if lastError != error { revision += 1 }
        lastError = error
        let list = cache.values.sorted { a,b in
            if a.rank != b.rank { return a.rank < b.rank }
            if a.updated != b.updated { return a.updated > b.updated }
            return a.id < b.id
        }.map(\.value)
        var output: Object = ["threads": list, "revision": revision]
        if !error.isEmpty { output["error"] = error }
        return output
    }

    private func database(_ prefix:String) throws -> ReadStore? {
        let names = try FileManager.default.contentsOfDirectory(atPath: root.path)
        let files = names.filter { name in
            guard name.hasPrefix(prefix + "_"), name.hasSuffix(".sqlite") else {return false}
            return Int(name.dropFirst(prefix.count + 1).dropLast(7)) != nil
        }
        guard let name = files.max(by: { $0.localizedStandardCompare($1) == .orderedAscending }) else {
            databases.discard(prefix)
            return nil
        }
        return try databases.open(root.appendingPathComponent(name),key:prefix)
    }

    // 每次只查询已打开工位的一页公开消息，不把全部会话历史塞进桌宠。
    func conversation(id:String,before:Int?) -> [String:Any] {
        var result:Object = ["id":id,"before":before ?? 0,"messages":[Object](),"pending":[Object](),"more":false]
        guard let record=cache[id] else {
            result["error"]="此会话已不在近 7 天名单里。";result["retryable"]=false;return result
        }
        do {
            if let history=try database("thread_history") {
                let rows = try history.rows("""
                    SELECT rollout_ordinal, item_type, created_at_ms,
                      CASE WHEN length(CAST(item_json AS BLOB))<=4194304 THEN item_json ELSE '' END
                    FROM thread_items WHERE thread_id=? AND rollout_ordinal<CAST(? AS INTEGER)
                      AND item_type IN ('userMessage','agentMessage','requestUserInput','requestApproval')
                    ORDER BY rollout_ordinal DESC LIMIT 25
                    """,[id,String(before ?? Int.max)])
                let page=rows.prefix(24)
                result["more"]=rows.count>24
                if let oldest=page.last {result["cursor"]=Int(oldest[0]) ?? 0}
                var list=[Object]()
                for row in page.reversed() {
                    let kind=row[1],user=kind=="userMessage"
                    var msg:Object=["number":Int(row[0]) ?? 0,"at":Int(row[2]) ?? 0,"role":user ? "user":"assistant"]
                    if row[3].isEmpty {
                        msg["text"]="这条消息较大，请在 Codex 中查看。"
                    } else if let item=try? JSONSerialization.jsonObject(with:Data(row[3].utf8)) as? Object {
                        var event=Activity()
                        event.read(item,type:kind)
                        var text=user ? event.request : event.detail
                        if !event.question.isEmpty && !text.contains(event.question) {
                            text += (text.isEmpty ? "" : "\n\n") + event.question
                        }
                        if user {
                            if let client=item["clientId"] as? String {msg["client"]=client}
                            let hasMedia=(item["content"] as? [Object] ?? []).contains {
                                ["image","localImage","audio","localAudio"].contains($0["type"] as? String ?? "")
                            }
                            if hasMedia {msg["media"]=true}
                        }
                        if item["phase"] as? String == "commentary" {msg["note"]=true}
                        if text.isEmpty && msg["media"]==nil {continue}
                        msg["text"]=clean(text,48000)
                    } else {continue}
                    list.append(msg)
                }
                result["messages"]=list
            }
            if before==nil && (result["messages"] as? [Object])?.isEmpty==true {
                let time=record.updated*1000
                var fallback=[Object]()
                if let text=record.value["request"] as? String,!text.isEmpty {
                    fallback.append(["number":-2,"at":time,"role":"user","text":text])
                }
                if let text=record.value["detail"] as? String,!text.isEmpty {
                    fallback.append(["number":-1,"at":time,"role":"assistant","text":text])
                }
                result["messages"]=fallback;result["excerpt"]=true
            }
            if before==nil, let pending=try? queuedMessages(id:id) {result["pending"]=pending}
            if before==nil, let number=record.value["replyNumber"] as? Int,
               let messages=result["messages"] as? [Object],
               let last=messages.last(where:{$0["role"] as? String=="assistant"}),
               last["number"] as? Int == number {
                result["readKey"]=record.value["readKey"]
            }
        } catch {
            result["error"]="读取会话记录失败，稍后会自动重试。"
        }
        return result
    }

    func queuedMessages(id:String) throws -> [[String:Any]] {
        guard cache[id] != nil, let db=try database("queue") else {return []}
        let entries=try db.rows("""
            SELECT created_at_ms, payload_json, id FROM queued_items WHERE thread_id=?
              AND length(CAST(payload_json AS BLOB))<1048576 ORDER BY queue_order ASC LIMIT 50
            """,[id])
        return entries.compactMap{ row in
            guard let json=try? JSONSerialization.jsonObject(with:Data(row[1].utf8)) as? Object,
                  let fields=json["UserInput"] as? Object else {return nil}
            var user=Activity()
            user.read(fields,type:"userMessage")
            let media=(fields["content"] as? [Object] ?? fields["items"] as? [Object] ?? []).contains{["image","localImage","local_image"].contains($0["type"] as? String ?? "")}
            return ["at":Int(row[0]) ?? 0, "role":"user","text":clean(user.request,16000),"media":media,
                    "client":fields["client_id"] as? String ?? row[2], "state":"queued"]
        }
    }

    private func collect() throws -> Object {
        guard let state = try database("state") else { return result(error: "未找到本地 Codex 会话库。请先启动 Codex。") }
        let fields = Set(try state.rows("PRAGMA table_info(threads)").map { $0[1] })
        func field(_ name: String, _ fallback: String = "''") -> String {
            fields.contains(name) ? name : fallback
        }
        var filters = ["archived = 0"]
        if fields.contains("thread_source") { filters.append("coalesce(thread_source,'') <> 'subagent'") }
        if fields.contains("agent_path") { filters.append("coalesce(agent_path,'') IN ('','/root')") }
        if fields.contains("source") { filters.append("lower(source) NOT LIKE '%subagent%'") }
        let threads = try state.rows("""
            SELECT id, substr(coalesce(nullif(\(field("name")),''),title,''),1,240),
                   coalesce(\(field("updated_at_ms","NULL")), updated_at * 1000),
                   cwd, rollout_path, \(field("history_mode")), \(field("model")), \(field("reasoning_effort"))
            FROM threads WHERE \(filters.joined(separator: " AND "))
            """)
        let history = try database("thread_history")
        // Codex 的已读回执可以单独更新，不一定伴随新的对话或任务时间变化。
        let receiptFields=Set(try state.rows("PRAGMA table_info(thread_read_receipts)").map{$0[1]})
        var receipts=[String:[String]]()
        if receiptFields.isSuperset(of:["thread_id","first_unread_turn","revision"]) {
            let published=receiptFields.contains("last_published_turn") ? "last_published_turn" : "''"
            for receipt in try state.rows("SELECT thread_id, first_unread_turn IS NOT NULL, revision, \(published) FROM thread_read_receipts") {
                receipts[receipt[0]]=Array(receipt.dropFirst())
            }
        }
        let now = Int(Date().timeIntervalSince1970)
        var next = [String: Record]()
        var changed = false
        for row in threads {
            let id = row[0]
            let turn = try history?.rows("""
                SELECT turn_id, status, started_at, completed_at,
                    (SELECT rollout_ordinal FROM thread_items i WHERE i.thread_id = t.thread_id
                     ORDER BY rollout_ordinal DESC LIMIT 1),
                    (SELECT created_at_ms FROM thread_items i WHERE i.thread_id = t.thread_id
                     AND i.turn_id=t.turn_id ORDER BY rollout_ordinal DESC LIMIT 1)
                FROM thread_turns t WHERE thread_id = ? ORDER BY rollout_ordinal DESC LIMIT 1
                """, [id]).first ?? []
            // 重命名也可能改动 updated_at，优先按本轮最后一条事件判断活跃度。
            let timestamp = turn.isEmpty ? 0 : max(Int(turn[2]) ?? 0, Int(turn[3]) ?? 0, (Int(turn[5]) ?? 0) / 1000)
            var updated = timestamp
            if turn.isEmpty, row[5] != "paginated" || history == nil, let path = legacyURL(row[4]),
               let attributes = try? FileManager.default.attributesOfItem(atPath: path.path),
               let modified = attributes[.modificationDate] as? Date {
                updated = Int(modified.timeIntervalSince1970)
            }
            let age = now - updated
            guard updated > 0, age <= 7 * 86400 else { continue }
            let receipt=receipts[id] ?? []
            let key = row + turn + receipt + [String(updated), age > 86400 ? "past" : (age > 1800 ? "stale" : "recent")]
            if let previous = cache[id], previous.key == key {
                next[id] = previous
                continue
            }
            changed = true
            var activity = Activity()
            if let history = history, !turn.isEmpty {
                activity = try readTurn(history, thread: id, turn: turn)
            } else if row[5] != "paginated" || history == nil {
                activity = readLegacy(row[4])
            }
            if activity.request.isEmpty && turn.isEmpty {
                activity.request = try state.rows("""
                    SELECT substr(coalesce(nullif(\(field("first_user_message")),''),title,''),1,6000)
                    FROM threads WHERE id = ?
                    """, [id]).first?.first ?? ""
            }
            let stateInfo = activity.state(age: age)
            let request = clean(activity.request, 4000)
            let title = clean(row[1], 100).split(whereSeparator: \.isWhitespace).joined(separator: " ")
            let detail = stateInfo.name == "help" && !activity.question.isEmpty ? activity.question : activity.detail
            let project = (row[3] as NSString).lastPathComponent
            var payload: Object = [
                "id": id, "title": title.isEmpty ? (request.isEmpty ? "未命名会话" : String(request.prefix(52))) : title,
                "model":clean(row[6],80), "effort":clean(row[7],40),
                "status": stateInfo.name, "updated": updated, "request": request,
                "detail": clean(detail, 5000), "steps": activity.steps.map {
                    ["text":clean($0["text"] ?? "",240), "status":$0["status"] ?? "pending"]
                },
                "reason": stateInfo.reason, "project": clean(project,160),
                "actions": activity.actions, "turns": activity.turns, "previousWork":activity.previousWork,
                "artifact": activity.artifact || activity.detail.contains("](sandbox:/") ||
                    (activity.detail.contains("](/") && activity.detail.contains("/outputs/"))
            ]
            if stateInfo.name=="help" && !activity.question.isEmpty {
                payload["question"] = clean(activity.question,1500)
            }
            if stateInfo.name=="done" {
                var number:Int?
                if let db=history, let turnID=turn.first {
                    let result=try db.rows("""
                        SELECT rollout_ordinal FROM thread_items WHERE thread_id=? AND turn_id=? AND item_type='agentMessage'
                        ORDER BY rollout_ordinal DESC LIMIT 1
                        """,[id,turnID])
                    number=result.first.flatMap{Int($0[0])}
                } else if !detail.isEmpty { number = -1 }
                if let number=number {
                    let turnID=turn.first ?? "legacy-\(updated)"
                    let currentReceipt=receipt.count==3 && (receipt[2].isEmpty || receipt[2]==turnID)
                    let version=currentReceipt ? receipt[1] : "local"
                    let token="\(turnID)/\(number)/\(version)"
                    // 旧客户端没有回执时，首次启动前已完成的任务不批量点亮。
                    let hasNew=currentReceipt ? receipt[0]=="1" : updated>firstCheck || cache[id]?.value["status"] as? String=="working"
                    payload["readKey"]=token
                    payload["replyNumber"]=number
                    payload["unread"]=hasNew && seen[id] != token
                }
            }
            next[id] = Record(key: key,value: payload,rank: stateInfo.rank,updated: updated,id: id)
        }
        if changed || cache.count != next.count { revision += 1 }
        cache = next
        if history == nil && threads.contains(where: { $0[5] == "paginated" }) {
            return result(error: "未找到本地轮次历史，当前只显示可读取的会话。")
        }
        return result()
    }

    // 轮次按有用户消息的 turn_id 去重。只对实际操作计数，避免把系统事件算成工作量。
    private func readTurn(_ db: ReadStore, thread: String, turn: [String]) throws -> Activity {
        var activity = Activity(status: turn[1])
        let userCount = try db.rows("""
            SELECT count(DISTINCT turn_id) FROM
                (SELECT turn_id FROM thread_items WHERE thread_id=? AND item_type='userMessage' ORDER BY rollout_ordinal)
            """, [thread]).first?.first
        activity.turns = Int(userCount ?? "") ?? 0
        // 已有实际工作的会话，简短追问后仍保留在本周的员工名单里。
        if activity.turns>1 {
            let earlier = try db.rows("""
                SELECT 1 FROM thread_items WHERE thread_id=? AND turn_id<>?
                  AND created_at_ms>=CAST(? AS INTEGER)
                  AND item_type IN ('commandExecution','mcpToolCall','dynamicToolCall','fileChange','imageGeneration')
                GROUP BY turn_id HAVING COUNT(*)>=3 OR MAX(item_type IN ('fileChange','imageGeneration'))=1
                LIMIT 1
                """,[thread,turn[0],String((Int(Date().timeIntervalSince1970)-604800)*1000)])
            activity.previousWork = !earlier.isEmpty
        }
        let counts = try db.rows("""
            SELECT item_type, count(*) FROM thread_items WHERE thread_id=? AND turn_id=? AND
            item_type IN ('commandExecution','mcpToolCall','dynamicToolCall','webSearch','imageView','imageGeneration','fileChange')
            GROUP BY item_type
            """,[thread,turn[0]])
        for pair in counts {
            activity.actions += Int(pair[1]) ?? 0
            if ["fileChange","imageGeneration"].contains(pair[0]) {
                let success = try db.rows("""
                    SELECT 1 FROM thread_items WHERE thread_id=? AND turn_id=? AND item_type=?
                    AND json_valid(item_json) AND json_extract(item_json,'$.status') IN ('completed','success','succeeded')
                    LIMIT 1
                    """, [thread,turn[0],pair[0]])
                if !success.isEmpty { activity.artifact = true }
            }
        }
        let events = try db.rows("""
            SELECT item_type,item_json FROM thread_items WHERE thread_id=? AND turn_id=?
            AND item_type IN ('agentMessage','userMessage','plan','requestUserInput','requestApproval')
            AND length(CAST(item_json AS BLOB)) < 1048576 ORDER BY rollout_ordinal DESC LIMIT 48
            """, [thread,turn[0]])
        var original = ""
        for row in events.reversed() {
            if let item = try? JSONSerialization.jsonObject(with: Data(row[1].utf8)) as? Object {
                activity.read(item,type: row[0])
                if original.isEmpty { original = activity.request }
            }
        }
        if !original.isEmpty && activity.request != original {
            activity.request = String(original.prefix(2200)) + "\n\n最近补充\n" + activity.request
        }
        if activity.request.isEmpty && activity.turns > 0 {
            let latest = try db.rows("""
                SELECT item_json FROM thread_items WHERE thread_id=? AND item_type='userMessage'
                AND length(CAST(item_json AS BLOB)) < 1048576 ORDER BY rollout_ordinal DESC LIMIT 1
                """, [thread]).first?.first
            if let text = latest, let item = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? Object {
                var user = Activity()
                user.read(item,type: "userMessage")
                activity.request = user.request
            }
        }
        return activity
    }

    private func legacyURL(_ path: String) -> URL? {
        let url = URL(fileURLWithPath: path).resolvingSymlinksInPath()
        guard url.path.hasPrefix(root.appendingPathComponent("sessions").resolvingSymlinksInPath().path + "/"),
              url.pathExtension == "jsonl" else { return nil }
        return url
    }

    // 旧版文件单次最多查看末尾 256 KiB，只解析允许显示的事件类型。
    private func readLegacy(_ path: String) -> Activity {
        var activity = Activity()
        guard let url = legacyURL(path), let file = try? FileHandle(forReadingFrom: url) else { return activity }
        defer { try? file.close() }
        guard let end = try? file.seekToEnd() else { return activity }
        try? file.seek(toOffset: end > 262144 ? end - 262144 : 0)
        guard let data = try? file.read(upToCount: 262144) else { return activity }
        for line in data.split(separator: 10) {
            let header = String(decoding: line.prefix(250),as: UTF8.self)
            guard header.contains("\"event_msg\"") || header.contains("\"update_plan\""),
                  !header.contains("\"reasoning\""), !header.contains("\"Reasoning\""),
                  let event = try? JSONSerialization.jsonObject(with: line) as? Object,
                  let payload = event["payload"] as? Object, let type = payload["type"] as? String else { continue }
            switch type {
            case "task_started": activity = Activity(status:"inProgress",turns:activity.turns)
            case "task_complete":
                activity.status = "completed"
                if let message = payload["last_agent_message"] as? String { activity.detail = message }
            case "turn_aborted": activity.status = "interrupted"
            case "item_completed":
                if let item = payload["item"] as? Object, let kind = item["type"] as? String {
                    if ["CommandExecution","McpToolCall","WebSearch","ImageView","ImageGeneration","FileChange"].contains(kind) {
                        activity.actions += 1
                        if ["ImageGeneration","FileChange"].contains(kind) && item["status"] as? String == "completed" {
                            activity.artifact = true
                        }
                    }
                    if kind == "UserMessage" && activity.request.isEmpty { activity.turns += 1 }
                    activity.read(item,type: kind)
                }
            case "function_call":
                if payload["name"] as? String == "update_plan", let args = payload["arguments"] as? String,
                   let plan = try? JSONSerialization.jsonObject(with: Data(args.utf8)) as? Object {
                    activity.read(plan,type:"plan")
                }
            default:
                if type == "user_message" && activity.request.isEmpty { activity.turns += 1 }
                activity.read(payload,type:type)
            }
        }
        return activity
    }

    // 公开对话有时也会包含用户粘贴的密钥，遮住常见格式。
    private static let secrets = try? NSRegularExpression(pattern:
        #"(?i)(?:\b(?:bearer|basic)\s+[a-z\d_.+/=-]{12,}|\b(?:sk-|ghp_|github_pat_)[a-z\d_-]{16,}|(?:api[_-]?key|access[_-]?token|password|密钥|密码)[\s"']*[:=：][\s"']*[^"\s,;，。'&]{4,})"#)

    private func clean(_ value: String, _ limit: Int) -> String {
        var text = value
        if let citation = text.range(of: "<oai-mem-citation>") { text = String(text[..<citation.lowerBound]) }
        text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        let prefix = text.prefix(limit)
        let truncated = String(prefix) + (prefix.endIndex < text.endIndex ? "…" : "")
        return Self.secrets?.stringByReplacingMatches(in: truncated,range: NSRange(location: 0,length: truncated.utf16.count),
                                                      withTemplate: "〔已隐藏〕") ?? truncated
    }
}

// macOS 的只读 SQLite 在最后一个写入者退出、WAL 被清理后可能报 SQLITE_CANTOPEN。
// 只在没有未合并日志时读取静态快照，活动库始终通过 SQLite 读取最新提交。
private final class DatabaseReader {
    private enum Failure: Error { case changed, cloneUnavailable }
    private struct Stamp: Equatable {
        let path:String
        let device:dev_t
        let inode:ino_t
        let size:off_t
        let modified:Int
        let modifiedNanos:Int
        let changed:Int
        let changedNanos:Int

        init?(_ url:URL) {
            let file=url.path
            var s=stat()
            guard lstat(file,&s)==0, s.st_mode & mode_t(S_IFMT) == mode_t(S_IFREG) else {return nil}
            path=file;device=s.st_dev;inode=s.st_ino;size=s.st_size
            modified=s.st_mtimespec.tv_sec;modifiedNanos=s.st_mtimespec.tv_nsec
            changed=s.st_ctimespec.tv_sec;changedNanos=s.st_ctimespec.tv_nsec
            // 只剩 -shm 索引时没有可回放的日志。权限错误不能视为文件不存在。
            for suffix in ["-wal","-journal"] {
                guard lstat(file+suffix,&s) != 0, errno==ENOENT else {return nil}
            }
        }
    }
    private var frozen=[String:(stamp:Stamp,handle:ReadStore)]()
    func discard(_ key:String) {frozen.removeValue(forKey:key)}

    private func usesWAL(_ url:URL) throws -> Bool {
        let file=try FileHandle(forReadingFrom:url)
        defer {try? file.close()}
        guard let header=try file.read(upToCount:20),header.count==20 else {return false}
        return header.starts(with:"SQLite format 3\0".utf8) && header[18]==2 && header[19]==2
    }

    private func clone(_ source:URL) throws -> ReadStore {
        let fm=FileManager.default
        let folder=fm.temporaryDirectory.appendingPathComponent("studio-"+UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at:folder,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700])
        defer {try? fm.removeItem(at:folder)}
        let copy=folder.appendingPathComponent("snapshot.sqlite")
        // 仅用同卷的写时复制，避免把数 GB 的历史逐字节复制到临时目录。
        guard clonefile(source.path,copy.path,UInt32(CLONE_NOFOLLOW|CLONE_NOOWNERCOPY))==0 else {
            throw Failure.cloneUnavailable
        }
        let file=try FileHandle(forReadingFrom:copy)
        defer {try? file.close()}
        try fm.removeItem(at:copy)
        return try ReadStore(url:source,snapshot:IdleSnapshot(file.fileDescriptor))
    }

    private func connect(_ url:URL,key:String) throws -> ReadStore {
        guard let before=Stamp(url) else {
            discard(key)
            return try ReadStore(url:url)
        }
        if let saved=frozen[key], saved.stamp==before {return saved.handle}
        discard(key)
        guard try usesWAL(url) else {return try ReadStore(url:url)}
        let db=try clone(url)
        guard Stamp(url)==before else {throw Failure.changed}
        frozen[key]=(before,db)
        return db
    }

    func open(_ url:URL,key:String) throws -> ReadStore {
        // 写入者启动或关闭时，日志文件可能在检查与打开之间发生变化。
        for delay in [0.04,0.12] {
            do {return try connect(url,key:key)}
            catch {discard(key);Thread.sleep(forTimeInterval:delay)}
        }
        return try connect(url,key:key)
    }
}


// 系统 SQLite 会拒绝继续访问已经 unlink 的数据库文件。改用匿名克隆的私有映射，
// 按需读取页面，不在临时目录保留副本。内存映射的生命周期覆盖 SQLite 连接。
private final class IdleSnapshot {
    private let bytes:UnsafeMutableRawPointer
    private let size:Int
    private static let padding=20
    private enum Failure:Error {case invalid}

    init(_ fd:Int32) throws {
        var file=stat()
        guard fstat(fd,&file)==0, file.st_size>=100, file.st_size<Int.max-Self.padding else {throw Failure.invalid}
        let n=Int(file.st_size)
        // sqlite3_deserialize 建议在尾部预留 20 个零字节。只在本次预留的地址范围内覆盖文件页。
        let capacity=n+Self.padding
        guard let region=mmap(nil,capacity,PROT_READ,MAP_ANON|MAP_PRIVATE,-1,0),region != MAP_FAILED else {throw Failure.invalid}
        guard mmap(region,n,PROT_READ|PROT_WRITE,MAP_FIXED|MAP_PRIVATE,fd,0)==region else {
            munmap(region,capacity);throw Failure.invalid
        }
        // SQLite 内存库不支持 WAL。仅调整私有页中的文件格式标记，原文件和克隆均以只读方式打开。
        let header=region.assumingMemoryBound(to:UInt8.self)
        guard header[18]==2,header[19]==2 else {munmap(region,capacity);throw Failure.invalid}
        header[18]=1;header[19]=1
        guard mprotect(region,capacity,PROT_READ)==0 else {munmap(region,capacity);throw Failure.invalid}
        bytes=region;size=n
    }
    func load(_ db:OpaquePointer) -> Bool {
        sqlite3_deserialize(db,"main",bytes.assumingMemoryBound(to:UInt8.self),
                            Int64(size),Int64(size+Self.padding),UInt32(SQLITE_DESERIALIZE_READONLY))==SQLITE_OK
    }
    deinit {munmap(bytes,size+Self.padding)}
}

private final class ReadStore {
    private let snapshot:IdleSnapshot?
    private let db: OpaquePointer
    private var statements: [String:OpaquePointer] = [:]
    private enum ReadError: Error { case database }

    init(url: URL,snapshot:IdleSnapshot?=nil) throws {
        self.snapshot=snapshot
        var pointer: OpaquePointer?
        let path=snapshot == nil ? url.path : ":memory:"
        let flags=SQLITE_OPEN_READONLY | SQLITE_OPEN_NOMUTEX
        guard sqlite3_open_v2(path,&pointer,flags,nil) == SQLITE_OK,
              let handle = pointer else {
            sqlite3_close(pointer)
            throw ReadError.database
        }
        sqlite3_busy_timeout(handle, 180)
        // 打开文件成功并不保证能读 WAL。先在可重试的范围内真正读一页。
        let begin="PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; BEGIN DEFERRED; SELECT rootpage FROM sqlite_master LIMIT 1"
        guard snapshot?.load(handle) ?? (sqlite3_db_readonly(handle,"main")==1),
              sqlite3_exec(handle,begin,nil,nil,nil)==SQLITE_OK else {
            sqlite3_close(handle)
            throw ReadError.database
        }
        db = handle
    }

    deinit {
        for statement in statements.values { sqlite3_finalize(statement) }
        sqlite3_close(db)
    }

    func rows(_ query: String, _ args: [String] = []) throws -> [[String]] {
        var raw = statements[query]
        if raw == nil {
            guard sqlite3_prepare_v2(db,query,-1,&raw,nil) == SQLITE_OK else { throw ReadError.database }
            statements[query] = raw
        }
        guard let statement = raw else { throw ReadError.database }
        defer { sqlite3_reset(statement); sqlite3_clear_bindings(statement) }
        for (n,arg) in args.enumerated() {
            guard sqlite3_bind_text(statement,Int32(n + 1),arg,-1,unsafeBitCast(-1,to:sqlite3_destructor_type.self)) == SQLITE_OK
            else { throw ReadError.database }
        }
        let columns = sqlite3_column_count(statement)
        var result = [[String]]()
        while true {
            switch sqlite3_step(statement) {
            case SQLITE_DONE: return result
            case SQLITE_ROW:
                result.append((0..<columns).map { index in
                    guard let value = sqlite3_column_text(statement,index) else { return "" }
                    return String(cString:value)
                })
            default: throw ReadError.database
            }
        }
    }
}
