import {person} from './people.js'

// 角色与紫色员工共用头型、五官、耳机和骨架。
export const pip=({sitting=false}={})=>person(2,{outfit:'pip',standing:!sitting})
