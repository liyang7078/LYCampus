const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('lyDesktop',{
 request:(op,arg)=>ipcRenderer.invoke('local',op,arg),
 onAddress:fn=>ipcRenderer.on('platform-address',(_,info)=>fn(info)),
 onAgent:fn=>ipcRenderer.on('agent-progress',(_,info)=>fn(info)),
 onCommand:fn=>ipcRenderer.on('nav',(_,key)=>fn(key))
})