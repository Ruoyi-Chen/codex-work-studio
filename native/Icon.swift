import AppKit
let out=URL(fileURLWithPath:CommandLine.arguments[1])
let sprite=["       dd          ","      dffd    dd   ","       dd    dffd  ","        d   dddd   ","   ddddddddddddd   ","  deeeeeeeeeeeead  "," deffffffffffffead "," deffddddddddffead "," deddnnnnnnnnddead "," dednnnnnnnnnndead ","deddnttnnnttnnddadd","deddnttnnnttnnddadd","daddnnnnnnnnnnddadd"," ddeddddddddddeadd ","  daeeeeeeeeeeaad  ","   ddaaaddaaaddd   ","    dddd dddd      "]
func color(_ i:Int)->NSColor {
    NSColor(srgbRed:CGFloat(i>>16)/255,green:CGFloat(i>>8&255)/255,blue:CGFloat(i&255)/255,alpha:1)
}
let palette:[Character:Int] = ["d":0x1b3446,"a":0xdd7140,"e":0xffac41,"f":0xffed92,"t":0x74f9da,"n":0x28475c]
for size in [16,32,128,256,512] {
    for scale in 1...2 {
        let px=size*scale,s=CGFloat(px)/1024
        let b=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:px,pixelsHigh:px,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:b)!
        let rect=NSRect(x:74*s,y:74*s,width:876*s,height:876*s)
        let path=NSBezierPath(roundedRect:rect,xRadius:194*s,yRadius:194*s)
        color(0x599ba5).setFill();path.fill()
        let inner=NSBezierPath(roundedRect:rect.insetBy(dx:6*s,dy:6*s).offsetBy(dx:0,dy:7*s),xRadius:194*s,yRadius:194*s)
        NSGradient(starting:color(0x81d5dd),ending:color(0xe2fbf4))!.draw(in:inner,angle:90)
        for (i,row) in sprite.enumerated(){for (j,k) in row.enumerated(){
            guard let c=palette[k] else {continue}
            color(c).setFill()
            let x=CGFloat(151+j*38)*s,y=CGFloat(806-i*38)*s
            NSRect(x:x,y:y,width:s*38+0.2,height:s*38+0.2).fill()
        }}
        NSGraphicsContext.restoreGraphicsState()
        let name="icon_\(size)x\(size)"+(scale==1 ? "" : "@2x")+".png"
        try b.representation(using:.png,properties:[:])!.write(to:out.appendingPathComponent(name))
    }
}
