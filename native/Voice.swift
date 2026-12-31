import Foundation
import AppKit
import AVFoundation
import Speech

// 只在用户点击麦克风后申请授权。会话切换或自动收起时立即释放输入设备。
final class StudioVoice {
    typealias Event = ([String:Any]) -> Void
    private var callback:Event?
    private var engine:AVAudioEngine?
    private var recognizer:SFSpeechRecognizer?
    private var request:SFSpeechAudioBufferRecognitionRequest?
    private var task:SFSpeechRecognitionTask?
    private var expiry:DispatchWorkItem?
    private var session=""
    private var thread=""
    private var last=""
    private var finishing=false
    private(set) var authorizing=false

    private func emit(_ state:String,_ error:String="") {
        guard !session.isEmpty else{return}
        callback?(["id":thread,"token":session,"state":state,"text":last,"error":error])
    }
    func start(id:String,token:String,language:String,notify:@escaping Event) {
        cancel()
        session=token;thread=id;callback=notify;authorizing=true
        emit("permission")
        SFSpeechRecognizer.requestAuthorization { [weak self] auth in
            DispatchQueue.main.async {
                guard let self=self,self.session==token else{return}
                guard auth == .authorized else {
                    self.end(error:"请在系统设置的「隐私与安全性 → 语音识别」中允许工作室使用语音识别。")
                    return
                }
                AVCaptureDevice.requestAccess(for:.audio){ [weak self] granted in
                    DispatchQueue.main.async {
                        guard let self=self,self.session==token else{return}
                        guard granted else {
                            self.end(error:"请在系统设置的「隐私与安全性 → 麦克风」中允许工作室使用麦克风。")
                            return
                        }
                        // 权限窗口关闭后等应用恢复前台。用户已切走则不启动麦克风。
                        DispatchQueue.main.asyncAfter(deadline:.now()+0.23) { [weak self] in
                            guard let self=self,self.session==token else{return}
                            self.authorizing=false
                            guard NSApp.isActive else{self.end(error:"工作室不在前台，已取消听写。");return}
                            self.listen(language,token)
                        }
                    }
                }
            }
        }
    }
    private func listen(_ language:String,_ token:String){
        let locale=Locale(identifier:language=="en-US" ? "en-US" : "zh-CN")
        guard let recognizer=SFSpeechRecognizer(locale:locale),recognizer.isAvailable,recognizer.supportsOnDeviceRecognition else{
            end(error:"当前语言的本机语音识别不可用。请在系统设置的「键盘 → 听写」中添加对应语言。")
            return
        }
        self.recognizer=recognizer
        let audio=AVAudioEngine(),input=audio.inputNode
        let format=input.outputFormat(forBus:0)
        guard format.sampleRate>0,format.channelCount>0 else{end(error:"未找到麦克风，请检查声音输入设置。");return}
        let source=SFSpeechAudioBufferRecognitionRequest()
        source.shouldReportPartialResults=true
        source.requiresOnDeviceRecognition=true
        source.addsPunctuation=true
        source.taskHint = .dictation
        source.contextualStrings=["Codex","Pip","Agent","工作室","工位","桌宠"]
        request=source
        task=recognizer.recognitionTask(with:source){[weak self] result,err in
            let text=result?.bestTranscription.formattedString
            let final=result?.isFinal==true
            DispatchQueue.main.async {
                guard let self=self,self.session==token else{return}
                if let text=text,!text.isEmpty {self.last=text}
                if final || err != nil {
                    self.end(error:self.last.isEmpty ? "没有识别到语音，请再试一次。" : "")
                }else if !self.finishing {self.emit("partial")}
            }
        }
        var samples=0
        input.installTap(onBus:0,bufferSize:1024,format:format){ [weak self] buffer,_ in
            source.append(buffer)
            samples += Int(buffer.frameLength)
            guard samples>Int(format.sampleRate/12),let channel=buffer.floatChannelData?[0] else{return}
            samples=0
            var peak:Float=0
            for i in stride(from:0,to:Int(buffer.frameLength),by:4) {peak=max(peak,abs(channel[i]))}
            let volume=Double(min(1,sqrt(peak)*1.8))
            DispatchQueue.main.async {
                guard let self=self,self.session==token,!self.finishing else{return}
                self.callback?(["id":self.thread,"token":token,"state":"meter","level":volume])
            }
        }
        engine=audio
        do{
            audio.prepare();try audio.start()
            emit("recording")
            let limit=DispatchWorkItem{ [weak self] in self?.stop(token) }
            expiry=limit
            DispatchQueue.main.asyncAfter(deadline:.now()+56,execute:limit)
        }catch{
            end(error:"无法开启录音，请检查麦克风权限和输入设备。")
        }
    }
    private func releaseInput(){
        if let engine=engine {
            engine.stop()
            engine.inputNode.removeTap(onBus:0)
            self.engine=nil
        }
        request?.endAudio()
        request=nil
    }
    func stop(_ token:String){
        guard session==token,!session.isEmpty,!finishing else{return}
        if authorizing{cancel();return}
        finishing=true;expiry?.cancel()
        releaseInput()
        emit("finishing")
        let job=DispatchWorkItem{ [weak self] in
            guard let self=self,self.session==token else{return}
            self.end(error:self.last.isEmpty ? "没有识别到语音，请再试一次。" : "")
        }
        expiry=job;DispatchQueue.main.asyncAfter(deadline:.now()+2.2,execute:job)
    }
    private func end(error:String){
        emit(error.isEmpty ? "done":"error",error)
        cancel()
    }
    func cancel(){
        session="";thread="";last=""
        expiry?.cancel();expiry=nil;authorizing=false;finishing=false
        releaseInput()
        task?.cancel();task=nil;recognizer=nil;callback=nil
    }
}
