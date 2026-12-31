import Foundation
import SQLite3

typealias Row = [String:Any]
func testFixtures() throws {
    let fm = FileManager.default
    let tmp = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent(UUID().uuidString)
    try fm.createDirectory(at:tmp, withIntermediateDirectories:false)
    defer { try? fm.removeItem(at:tmp) }
    setenv("CODEX_HOME",tmp.path,1)
    let testSuite="studio.test."+UUID().uuidString
    let prefs=UserDefaults(suiteName:testSuite)!
    defer { prefs.removePersistentDomain(forName:testSuite) }
    precondition(StudioData().snapshot()["error"] != nil)
    func clearWALOnClose(_ db:OpaquePointer?) {
        var persist:Int32=0
        precondition(sqlite3_file_control(db,"main",SQLITE_FCNTL_PERSIST_WAL,&persist)==SQLITE_OK)
    }
    func write(_ name: String, _ sql: String) {
        var db:OpaquePointer?
        precondition(sqlite3_open(tmp.appendingPathComponent(name + ".sqlite").path,&db)==SQLITE_OK)
        defer { sqlite3_close(db) }
        clearWALOnClose(db)
        if sqlite3_exec(db,sql,nil,nil,nil) != SQLITE_OK { fatalError(String(cString: sqlite3_errmsg(db))) }
    }
    write("state_5","""
        CREATE TABLE threads(id PRIMARY KEY, title, name, updated_at, updated_at_ms, archived, source, thread_source, agent_path, cwd, rollout_path, history_mode);
        """)
    write("thread_history_1","""
        CREATE TABLE thread_turns(thread_id,turn_id,status,started_at,completed_at,rollout_ordinal);
        CREATE TABLE thread_items(thread_id,turn_id,item_type,item_json,created_at_ms,rollout_ordinal);
        """)
    func simulate(_ id: String, _ status: String, age:Int=1, archived:Int=0, source:String="user") {
        let at = Int(Date().timeIntervalSince1970) - age
        write("state_5","""
            INSERT INTO threads VALUES ('\(id)','title','case',unixepoch('now'),unixepoch('now')*1000,\(archived),'vscode','\(source)',NULL,'/tmp/example','','paginated');
            """)
        write("thread_history_1","""
            INSERT INTO thread_turns VALUES ('\(id)','t','\(status)',\(at),NULL,1);
            INSERT INTO thread_items VALUES ('\(id)','t','userMessage','{"content":[{"type":"text","text":"task A"}]}',\(at)*1000,1);
            """)
    }
    simulate("running","inProgress")
    simulate("stuck","inProgress",age: 1900)
    simulate("finished","completed")
    simulate("hidden","completed",archived:1)
    simulate("sub","inProgress",source:"subagent")
    simulate("renamed","completed",age: 8*86400)
    simulate("broken","failed",age: 45)
    simulate("oldbroken","failed",age: 90000)
    simulate("stopped","interrupted")
    simulate("waiting","inProgress")
    simulate("ask","inProgress")
    simulate("multi","waitingForUser")
    simulate("signin","completed")
    simulate("automation","completed")
    write("thread_history_1","""
        INSERT INTO thread_items VALUES
          ('running','t','reasoning','{"text":"SHOULD_NOT_SHOW"}',unixepoch('now')*1000,2),
          ('running','t','commandExecution','{"aggregatedOutput":"SHOULD_NOT_SHOW"}',unixepoch('now')*1000,3),
          ('running','t','plan','{"plan":[{"step":"first","status":"completed"},{"step":"second","status":"in_progress"}]}',unixepoch('now')*1000,4),
          ('running','t','mcpToolCall','{"result":"SHOULD_NOT_SHOW"}',unixepoch('now')*1000,5),
          ('running','t','agentMessage','{"text":"Doing something, password=SHOULD_NOT_SHOW"}',unixepoch('now')*1000,6),
          ('waiting','t','agentMessage','{"questions":[{"title":"Choose one"}],"delivery":"async","text":"Select"}',unixepoch('now')*1000,2),
          ('signin','t','agentMessage','{"text":"请先在浏览器中完成登录，回来后我会继续。","phase":"final_answer"}',unixepoch('now')*1000,2),
          ('ask','t','requestApproval','{"status":"pending"}',unixepoch('now')*1000,2),
          ('multi','t','requestUserInput','{"questions":[{"title":"选择材料"},{"question":"选择颜色"}]}',unixepoch('now')*1000,2),
          ('finished','t','fileChange','{"status":"completed"}',unixepoch('now')*1000,2),
          ('finished','t','agentMessage','{"text":"Complete","phase":"final_answer"}',unixepoch('now')*1000,3),
          ('automation','wake','functionCallOutput','{"output":"SHOULD_NOT_SHOW"}',unixepoch('now')*1000,2),
          ('automation','wake','agentMessage','{"text":"Scheduled result"}',unixepoch('now')*1000,3);
        INSERT INTO thread_turns VALUES ('automation','wake','completed',unixepoch('now'),unixepoch('now'),2);
        """)
    // 把初次启动放在样例写入后，避免跨秒时把旧回复判成刚刚完成。
    let reader = StudioData(preferences:prefs)
    let first = reader.snapshot()
    let entries = first["threads"] as! [Row]
    let samples = Dictionary(uniqueKeysWithValues: entries.map { ($0["id"] as! String, $0) })
    let expected = ["signin":"help","running":"working","stuck":"idle","finished":"done","broken":"help","oldbroken":"idle","stopped":"idle","waiting":"help","ask":"help","multi":"help","automation":"done"]
    precondition(samples.count == expected.count)
    for (id,expectedStatus) in expected {
        precondition(samples[id]?["status"] as? String == expectedStatus, "\(id) 状态错误")
    }
    precondition(samples["multi"]?["question"] as? String == "选择材料\n选择颜色")
    precondition((samples["ask"]?["question"] as? String)?.contains("审批请求") == true)
    precondition(samples["running"]?["actions"] as? Int == 2)
    precondition((samples["running"]?["steps"] as? [Row])?.count == 2)
    precondition(samples["finished"]?["artifact"] as? Bool == true)
    precondition(samples["automation"]?["turns"] as? Int == 1)
    precondition(samples["automation"]?["request"] as? String == "task A")
    let payload = try JSONSerialization.data(withJSONObject: first)
    precondition(!String(decoding:payload,as:UTF8.self).contains("SHOULD_NOT_SHOW"))
    let history=reader.conversation(id:"running",before:nil)
    let visible=history["messages"] as! [Row]
    precondition(visible.count==2)
    precondition((visible.first?["role"] as? String)=="user")
    let serialized=try JSONSerialization.data(withJSONObject:history)
    precondition(!String(decoding:serialized,as:UTF8.self).contains("SHOULD_NOT_SHOW"))
    let unchanged = reader.snapshot()
    precondition(unchanged["revision"] as! Int == first["revision"] as! Int)
    func work(_ store:StudioData,_ name:String="finished")->Row {
        (store.snapshot()["threads"] as! [Row]).first { $0["id"] as? String==name }!
    }
    precondition(work(reader)["unread"] as? Bool == false)
    write("state_5","""
        CREATE TABLE thread_read_receipts(thread_id TEXT PRIMARY KEY,first_unread_turn TEXT,revision TEXT NOT NULL,last_published_turn TEXT);
        INSERT INTO thread_read_receipts VALUES ('finished','t','one','t'),('running','t','two','t'),('signin','t','three','t');
        """)
    let blue=work(reader)
    precondition(blue["status"] as? String=="done" && blue["unread"] as? Bool==true)
    precondition(work(reader,"running")["unread"] as? Bool != true)
    precondition(work(reader,"signin")["unread"] as? Bool != true)
    let receipt=blue["readKey"] as! String
    precondition(reader.conversation(id:"finished",before:nil)["readKey"] as? String==receipt)
    precondition(reader.conversation(id:"finished",before:3)["readKey"]==nil)
    precondition(!reader.markSeen(id:"finished",key:"stale"))
    precondition(reader.markSeen(id:"finished",key:receipt))
    precondition(work(reader)["unread"] as? Bool==false)
    precondition(work(StudioData(preferences:prefs))["unread"] as? Bool==false)
    precondition(work(StudioData())["unread"] as? Bool==true)
    write("state_5","UPDATE thread_read_receipts SET revision='new' WHERE thread_id='finished';")
    precondition(work(reader)["unread"] as? Bool==true && !reader.markSeen(id:"finished",key:receipt))
    let published=reader.snapshot()["revision"] as! Int
    write("state_5","UPDATE thread_read_receipts SET first_unread_turn=NULL,revision='seen' WHERE thread_id='finished';")
    precondition(work(reader)["unread"] as? Bool==false && reader.snapshot()["revision"] as! Int>published)
    print("Codex receipts, blue/green changes, relaunch, late reads, unavailable receipts and red/yellow precedence passed")
    write("thread_history_1","""
        INSERT INTO thread_items VALUES ('waiting','t','userMessage','{"content":[{"type":"text","text":"answer B"}]}',unixepoch('now')*1000,3);
        UPDATE thread_turns SET status='completed' WHERE thread_id='running';
        """)
    let after = reader.snapshot()
    precondition(after["revision"] as! Int > first["revision"] as! Int)
    let updated = after["threads"] as! [Row]
    let answered = updated.first { $0["id"] as? String == "waiting" }!
    precondition(answered["status"] as? String == "working")
    precondition(answered["turns"] as? Int == 1)
    precondition((answered["request"] as! String).contains("answer B"))
    precondition(updated.first { $0["id"] as? String == "running" }?["status"] as? String == "done")
    write("thread_history_1","""
        WITH RECURSIVE seq(a) AS (VALUES(4) UNION ALL SELECT a+1 FROM seq WHERE a<48)
        INSERT INTO thread_items SELECT 'finished','next','agentMessage','{"text":"sample"}',unixepoch('now')*1000,a FROM seq;
        INSERT INTO thread_items VALUES ('finished','next','userMessage','{"clientId":"r1","content":[{"type":"text","text":"Thanks"}]}',unixepoch('now')*1000,49);
        INSERT INTO thread_turns VALUES ('finished','next','completed',unixepoch('now'),unixepoch('now'),2);
        """)
    let followup=(reader.snapshot()["threads"] as! [Row]).first{$0["id"] as? String=="finished"}
    precondition(followup?["previousWork"] as? Bool == true)
    write("state_5","UPDATE thread_read_receipts SET first_unread_turn='next',last_published_turn='next',revision='next' WHERE thread_id='finished';")
    precondition(work(reader)["unread"] as? Bool==true && !reader.markSeen(id:"finished",key:receipt))
    let page=reader.conversation(id:"finished",before:nil)
    let messages=page["messages"] as! [Row]
    precondition(messages.count==24 && page["more"] as? Bool == true)
    precondition(messages.last?["client"] as? String == "r1")
    let earlier=reader.conversation(id:"finished",before:page["cursor"] as? Int)
    let prior=earlier["messages"] as! [Row]
    precondition(prior.count==24 && earlier["more"] as? Bool == false)
    precondition((prior.last?["number"] as! Int)+1 == messages.first?["number"] as! Int)
    // 最后一个写入者退出时 WAL 会被删除。只读访问不能在原目录重建它。
    let stores=["state_5","thread_history_1","queue_1"]
    func url(_ store:String) -> URL {tmp.appendingPathComponent(store+".sqlite")}
    func files() throws -> [String:Data] {
        let names=try fm.contentsOfDirectory(atPath:tmp.path)
        precondition(Set(names)==Set(stores.map{$0+".sqlite"}),names.joined(separator:", "))
        return try Dictionary(uniqueKeysWithValues:names.map{($0,try Data(contentsOf:tmp.appendingPathComponent($0)))})
    }
    write("state_5","PRAGMA journal_mode=WAL; UPDATE threads SET name='WAL example' WHERE id='finished';")
    write("thread_history_1","PRAGMA journal_mode=WAL; UPDATE thread_items SET created_at_ms=created_at_ms+1;")
    write("queue_1","""
        PRAGMA journal_mode=WAL;
        CREATE TABLE queued_items(thread_id,created_at_ms,payload_json,id,queue_order);
        INSERT INTO queued_items VALUES ('finished',unixepoch('now')*1000,'{"UserInput":{"content":[{"type":"text","text":"queued example"}]}}','p1',1);
        """)
    let original=try files()
    func checkLatest(_ store:StudioData,_ number:Int) {
        precondition(store.snapshot()["error"]==nil)
        let recent=store.conversation(id:"finished",before:nil)
        precondition(recent["error"]==nil && recent["more"] as? Bool==true)
        let rows=recent["messages"] as! [Row]
        precondition(rows.count==24 && rows.last?["number"] as? Int==number)
        precondition((recent["pending"] as? [Row])?.first?["text"] as? String=="queued example")
        let previous=store.conversation(id:"finished",before:recent["cursor"] as? Int)
        precondition((previous["messages"] as? [Row])?.count==24)
    }
    checkLatest(reader,49)
    checkLatest(StudioData(),49)
    let afterRead=try files()
    precondition(original==afterRead)
    let orphan=URL(fileURLWithPath:url("thread_history_1").path+"-shm")
    try Data().write(to:orphan,options:.withoutOverwriting)
    checkLatest(StudioData(),49)
    let orphanBytes=try Data(contentsOf:orphan)
    precondition(orphanBytes.isEmpty)
    try fm.removeItem(at:orphan)
    func reply(_ n:Int)->String {
        "INSERT INTO thread_items VALUES ('finished','next','agentMessage','{\"text\":\"example \(n)\"}',unixepoch('now')*1000,\(n));"
    }
    var writer:OpaquePointer?
    let main=url("thread_history_1")
    precondition(sqlite3_open(main.path,&writer)==SQLITE_OK)
    clearWALOnClose(writer)
    precondition(sqlite3_exec(writer,"PRAGMA wal_autocheckpoint=0;"+reply(50),nil,nil,nil)==SQLITE_OK)
    precondition(fm.fileExists(atPath:main.path+"-wal"))
    let unchangedMain=try Data(contentsOf:main)
    precondition(unchangedMain==original[main.lastPathComponent])
    checkLatest(reader,50)
    precondition(sqlite3_close(writer)==SQLITE_OK)
    precondition(!fm.fileExists(atPath:main.path+"-wal"))
    checkLatest(reader,50)
    // 在两次采样的间隔里完成写入并退出，不能沿用旧的快照。
    write("thread_history_1",reply(51))
    checkLatest(reader,51)
    _ = try files()
    print("Read-only WAL checks passed across cold start, live writes, checkpoint and offline updates")
    write("state_5","UPDATE threads SET archived=1;")
    let empty = reader.snapshot()
    precondition((empty["threads"] as! [Row]).isEmpty && empty["revision"] as! Int > after["revision"] as! Int)
    print("Synthetic data tests passed")
}
try testFixtures()
