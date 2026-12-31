// Only used for isolated previews without the native bridge.
export function samples(){
  const work=[
    ['整理产品反馈','help','将最近一周的反馈按问题类型整理，并标注复现步骤。','有两份同名的反馈表。请确认要用「App 体验」还是「官网反馈」。'],
    ['制作像素花园','working','做一个可以播种、浇水和收获的像素花园。','花坛和种子已画好。接下来做浇水动画。\n\n| 模块 | 当前进度 |\n|---|---|\n| 花坛 | 已完成 |\n| 种子 | 已完成 |\n| 浇水动画 | 进行中 |\n| 收获动画 | 待开始 |'],
    ['检查登录流程','working','检查登录页面在不同尺寸下的显示。','正在检查手机横屏下的按钮位置。'],
    ['打包设计素材','done','导出这周的图标和界面。','已按尺寸整理好图标和页面预览。'],
    ['编写自动化测试','working','为下单逻辑增加单元测试。','已跑过常规用例，正在检查重复提交。'],
    ['更新项目文档','done','梳理项目启动步骤和使用说明。','已整理启动方式、依赖清单与常见问题。'],
    ['绘制像素图标','done','制作应用图标。','图标已导出。'],
    ['今天星期几','done','今天星期几？','周四。']
  ]
  return work.map(([title,status,request,detail],i)=>({
    title,status,request,detail,id:'test'+i,updated:Math.round(Date.now()/1000-60*i),
    unread:i===3,readKey:'demo-'+i,replyNumber:2,
    actions:i===7?0:16,turns:i===7?1:3,steps:i===1?['绘制花坛','绘制种子','浇水动画','收获动画'].map((text,j)=>({text,status:j<2?'completed':j===2?'in_progress':'pending'})):[],
    reason:{working:'正在执行任务',help:'需要你确认',done:'本轮对话已结束'}[status],project:[0,1,2,4].includes(i)?'产品开发':'日常示例'
  }))
}
