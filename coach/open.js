chrome.action.onClicked.addListener(async tab=>{
  const url=chrome.runtime.getURL('index.html?tab='+tab.id)
  const win=(await chrome.windows.getAll({populate:true})).find(w=>w.tabs.some(t=>t.url===url))
  if(win) return chrome.windows.update(win.id,{focused:true})
  chrome.windows.create({url,type:'popup',width:360,height:480})
})

