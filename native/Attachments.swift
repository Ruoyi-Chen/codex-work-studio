import Foundation
import AppKit
import UniformTypeIdentifiers
import ImageIO

// Web 端只持有凭据和预览。只有用户选中的文件才能作为本机路径引用。
final class StudioAttachments {
    typealias Object=[String:Any]
    private struct File {
        let id:String, name:String, kind:String, url:URL?, preview:String, pasted:String?
    }
    private var files:[String:File]=[:]
    static let maxImage=12*1024*1024
    static let limit=8
    private func preview(_ source:CGImageSource?)->String{
        guard let source=source,let thumb=CGImageSourceCreateThumbnailAtIndex(source,0,[
            kCGImageSourceCreateThumbnailFromImageAlways:true,kCGImageSourceThumbnailMaxPixelSize:124,
            kCGImageSourceCreateThumbnailWithTransform:true] as CFDictionary),
            let data=NSBitmapImageRep(cgImage:thumb).representation(using:.png,properties:[:]) else{return ""}
        return "data:image/png;base64,"+data.base64EncodedString()
    }
    private func remember(_ file:File)->Object{
        let token=UUID().uuidString
        files[token]=file
        return ["token":token,"name":file.name,"kind":file.kind,"preview":file.preview]
    }
    func pick(_ urls:[URL],id:String)->Object{
        var items=[Object](),error=""
        let available=Self.limit-files.values.filter{$0.id==id}.count
        for url in urls{
            if items.count>=available{error="每条消息最多添加 8 个附件。";break}
            guard url.isFileURL,FileManager.default.isReadableFile(atPath:url.path) else{error="有文件无法读取。";continue}
            let type=UTType(filenameExtension:url.pathExtension)
            var kind="file",thumb=""
            if let type=type,[UTType.png,.jpeg,.gif,.webP].contains(type),!url.hasDirectoryPath {
                guard let size=try? url.resourceValues(forKeys:[.fileSizeKey]).fileSize,size<=Self.maxImage else{
                    error="请选择 12 MB 以内的图片。";continue
                }
                thumb=preview(CGImageSourceCreateWithURL(url as CFURL,nil))
                guard !thumb.isEmpty else{error="图片无法读取。";continue}
                kind="image"
            }
            let file=File(id:id,name:url.lastPathComponent,kind:kind,url:url,preview:thumb,pasted:nil)
            items.append(remember(file))
        }
        return ["id":id,"items":items,"error":error]
    }
    func paste(_ dataURL:String,name:String,id:String)->Object{
        func fail(_ s:String)->Object{["id":id,"items":[Object](),"error":s]}
        guard files.values.filter({$0.id==id}).count<Self.limit else{return fail("每条消息最多添加 8 个附件。")}
        let allowed=["data:image/png;base64","data:image/jpeg;base64","data:image/gif;base64","data:image/webp;base64"]
        guard dataURL.utf8.count<=Self.maxImage*4/3+64,
              let comma=dataURL.firstIndex(of:","),allowed.contains(String(dataURL[..<comma])),
              let data=Data(base64Encoded:String(dataURL[dataURL.index(after:comma)...])),data.count<=Self.maxImage else{
            return fail("请粘贴 12 MB 以内的 PNG、JPEG、GIF 或 WebP 图片。")
        }
        let thumb=preview(CGImageSourceCreateWithData(data as CFData,nil))
        if thumb.isEmpty{return fail("图片无法读取，请重新粘贴。")}
        let file=File(id:id,name:name.isEmpty ? "粘贴的图片":String(name.prefix(160)),kind:"image",url:nil,preview:thumb,pasted:dataURL)
        return ["id":id,"items":[remember(file)]]
    }
    func discard(id:String,tokens:[String]){
        for token in tokens where files[token]?.id==id {files.removeValue(forKey:token)}
    }
    func resolve(id:String,tokens:[String])->[Object]?{
        guard tokens.count<=Self.limit, Set(tokens).count==tokens.count else{return nil}
        var input=[Object]()
        for key in tokens {
            guard let file=files[key],file.id==id else{return nil}
            if let url=file.url{
                guard FileManager.default.isReadableFile(atPath:url.path) else{return nil}
                if file.kind=="image"{
                    input.append(["type":"localImage","path":url.path])
                }else{
                    input.append(["type":"text","text":"\n\n本机文件引用\n"+url.path,"text_elements":[Object]()])
                }
            }else if let value=file.pasted{
                input.append(["type":"image","url":value])
            }else{return nil}
        }
        return input
    }
}
