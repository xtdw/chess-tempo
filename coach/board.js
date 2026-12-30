// Serialized into the selected tab. No access to extension globals here.
export function readBoard(){
  const li=location.hostname==='lichess.org'
  const path=location.pathname
  const cc=['www.chess.com','chess.com'].includes(location.hostname)
  if(!li && !cc) return
  const liGame=/^\/(?:game\/)?[a-zA-Z0-9]{8}(?:[a-zA-Z0-9]{4})?(?:\/(?:white|black))?(?:\/analysis)?\/?$/.test(path)
  const ccGame=/^\/(?:analysis\/)?game\/(live|daily|computer)\/\d+(?:\/|$)/.exec(path)
  const ccLegacyGame=/^\/(live|daily)\/game\/\d+(?:\/|$)/.exec(path)
  const ccAnyGame=ccGame || ccLegacyGame || /^\/game\/\d+(?:\/|$)/.test(path)
  const result=(liGame || ccAnyGame) && [...document.querySelectorAll('main .result, .game__meta .status, .result-wrap, .game-result, .game-over-modal-content, .game-over-modal-title-component, .game-over-modal-header-header, .move-list .result, [data-cy="game-result"]')]
    .some(el=>el.getClientRects().length && /^(?:1-0|0-1|½-½|1\/2-1\/2)$|\b(?:white won|black won|white wins|black wins|game drawn|checkmate|you won|you lost|game over)\b/i.test(el.textContent.trim()))
  let context
  if(li){
    if(/^\/analysis(?:\/|$)/.test(path)) context='Analysis'
    else if(/^\/study\//.test(path)) context='Study'
    else if(/^\/practice(?:\/|$)/.test(path)) context='Practice'
    else if(liGame){
      const ai=/\bPlay Stockfish level [1-8]\s*•\s*lichess\.org$/i.test(document.title) ||
        [...document.querySelectorAll('.ruser, .game__meta .player, .game__meta .user-link')].some(el=>
          !el.closest('a') && !el.querySelector('a') && /^Stockfish\s+level\s+[1-8]$/i.test(el.textContent.trim()))
      context=result?'Review':ai?'Computer':'Live'
    }
  }else{
    if(/^\/analysis\/?$/.test(path)) context='Analysis'
    else if(/^\/(?:practice|puzzles\/practice)(?:\/|$)/.test(path)) context='Practice'
    else if(/^\/play\/computer(?:\/|$)/.test(path)) context='Computer'
    else if(ccAnyGame){
      if(result || /\/review\/?$/.test(path) || /^\/analysis\/game\//.test(path)) context='Review'
      else {
        const kind=ccGame?ccGame[1]:ccLegacyGame?ccLegacyGame[1]:null
        context=kind==='computer'?'Computer':kind==='daily'?'Daily':'Live'
      }
    }
  }
  if(/\/(?:chess960|atomic|antichess|crazyhouse|horde|racingKings|kingOfTheHill|threeCheck)(?:\/|$)/i.test(path)) return {issue:'Standard chess only'}
  const source=location.origin+path
  if(li){
    const boards=[...document.querySelectorAll('cg-board')]
    const board=boards.filter(b=>b.clientWidth>0).sort((a,b)=>b.clientWidth-a.clientWidth)[0]
    if(!context) return null
    if(!board) return {issue:'Board not visible'}
    const moves=[]
    for(const node of document.querySelectorAll('rm6 move, .moves move, dv2x aux8, .round__app move, .analyse__moves move, .tview2 move, move[data-ply]')){
      if(node.closest('variation, .variation, .interrupt')) continue
      const san=node.textContent.trim().replace(/[?!]+$/,'')
      if(san && san!=='…') moves.push(san)
      if(node.matches('.active,.bfCf,.selected,.current')) break
    }
    const placement=pieces(board,true)
    if(!placement) return {issue:'Reading pieces'}
    const fen=readFen(board,placement)
    return {source,context,fen,moves,placement,flip:!!board.closest('.orientation-black'),li,index:boards.indexOf(board)}
  }
  if(!context) return null
  const boards=[...document.querySelectorAll('wc-chess-board, chess-board, #board-play-computer')]
  const board=boards.filter(b=>b.clientWidth>0).sort((a,b)=>b.clientWidth-a.clientWidth)[0]
  if(!board) return {issue:'Board not visible'}
  let flippedOpt
  try{flippedOpt=board.game?.getOptions?.()?.flipped}catch{}
  const flip=board.classList.contains('flipped') || board.getAttribute('orientation')==='black' || flippedOpt===true
  const fen=board.game?.getFEN?.() || board.game?.getFen?.()
  if(typeof fen==='string' && fen.includes(' ')) return {source,context,fen,flip,li,index:boards.indexOf(board)}
  const moves=[]
  for(const node of document.querySelectorAll('wc-simple-move-list .main-line-ply, .move-list .main-line-ply, .main-line-row .node, .move-list-row .node, .move-list .node')){
    if(node.closest('variation, .interrupt')) continue
    const san=readMove(node)
    if(san && san!=='…') moves.push(san)
    if(node.matches('.selected,.active,.current') || node.querySelector('.selected,.active,.current')) break
  }
  const placement=pieces(board,false)
  return {source,context,moves,placement,fen:readFen(board,placement),flip,li,index:boards.indexOf(board)}

  function readMove(node){
    const figurine=node.querySelector('[data-figurine]')?.dataset.figurine
    const icon=node.querySelector('[class*="knight-"],[class*="bishop-"],[class*="rook-"],[class*="queen-"]')
    const letter=figurine || ({knight:'N',bishop:'B',rook:'R',queen:'Q'})[String(icon?.className||'').match(/\b(knight|bishop|rook|queen)-(?:white|black)\b/)?.[1]] || ''
    return (letter+node.textContent.trim()).replace(/^[♔-♟]/,'').replace(/[?!]+$/,'')
  }

  function readFen(el,placement){
    const candidates=[window.lichess?.analysis?.node?.fen,window.site?.analysis?.node?.fen,
      el.closest('[data-fen]')?.dataset.fen,
      ...[...document.querySelectorAll('input.copyable, input[readonly], input[name="fen"], .fen input')].map(e=>e.value)]
    if(context==='Analysis'){
      try{candidates.push(decodeURIComponent(path.replace(/^\/analysis\/(standard\/)?/,'')).replaceAll('_',' '),
        new URLSearchParams(location.search).get('fen'))}catch{}
    }
    return candidates.find(v=>typeof v==='string' && v.trim().split(/\s+/)[0]===placement && /\s[wb]\s/.test(v))?.trim()
  }

  function pieces(el,lichess){
    const grid=Array(64).fill('1'), rect=el.getBoundingClientRect()
    const reversed=!!el.closest('.orientation-black')
    for(const p of el.querySelectorAll(lichess?'piece:not(.ghost):not(.fading)':'.piece')){
      let i,c
      if(lichess){
        const r=p.getBoundingClientRect()
        const x=Math.round((r.left-rect.left)*8/rect.width),y=Math.round((r.top-rect.top)*8/rect.height)
        i=reversed?63-y*8-x:y*8+x
        c=['pawn','knight','bishop','rook','queen','king'].findIndex(n=>p.classList.contains(n))
        c='pnbrqk'[c]
        if(c && p.classList.contains('white')) c=c.toUpperCase()
      }else{
        const sq=p.className.match(/square-([1-8])([1-8])\b/), piece=p.className.match(/\b([wb])([pnbrqk])\b/)
        if(!sq || !piece) return
        i=(8-sq[2])*8+Number(sq[1])-1
        c=piece[1]==='w'?piece[2].toUpperCase():piece[2]
      }
      if(!c || grid[i]!=='1') continue
      grid[i]=c
    }
    return grid.join('').match(/.{8}/g).join('/').replace(/1+/g,s=>s.length)
  }
}

export function paint(data){
  let host=document.getElementById('tempo-practice-arrows')
  const board=data && (data.li?document.querySelectorAll('cg-board')[data.index]:document.querySelectorAll('wc-chess-board, chess-board, #board-play-computer')[data.index])
  if(!board || data.source!==location.origin+location.pathname) return host?.remove()
  const flip=data.li?data.flip:board.classList.contains('flipped') || board.getAttribute('orientation')==='black' || data.flip
  if(host && host.targetBoard!==board){host.remove(); host=null}
  if(!host){
    host=document.createElement('div')
    host.targetBoard=board
    host.id='tempo-practice-arrows'
    host.style.cssText='position:fixed;pointer-events:none;z-index:2147483645;overflow:hidden'
    host.attachShadow({mode:'open'})
    document.documentElement.append(host)
    function follow(){
      if(!host.isConnected || !board.isConnected || Date.now()>host.until || location.href!==host.page) return host.remove()
      const r=board.getBoundingClientRect()
      Object.assign(host.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'})
      requestAnimationFrame(follow)
    }
    host.page=location.href
    requestAnimationFrame(follow)
  }
  host.until=Date.now()+1800
  const key=JSON.stringify(data)
  if(host.key===key) return
  host.key=key
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 800 800')
  host.shadowRoot.replaceChildren(svg)
  function point(s){
    const x=(s.charCodeAt(0)-97)*100+50,y=850-100*s[1]
    return flip?[800-x,800-y]:[x,y]
  }
  function draw(move,reply){
    if(!move) return
    const [x,y]=point(move),[a,b]=point(move.slice(2))
    const len=Math.hypot(a-x,b-y), angle=Math.atan2(b-y,a-x)*180/Math.PI
    const g=document.createElementNS(ns,'g')
    g.setAttribute('transform','translate('+x+' '+y+') rotate('+angle+')')
    g.style.filter='drop-shadow(0 2px 3px #0009)'
    g.style.opacity=reply?'.85':'.93'
    const color=reply?'#ffad35':'#21ed99'
    const shaft=document.createElementNS(ns,'path')
    shaft.setAttribute('d','M 12 0 H '+(len-31))
    shaft.setAttribute('stroke',color)
    shaft.setAttribute('stroke-width',reply?12:17)
    if(reply) shaft.setAttribute('stroke-dasharray','15 8')
    const head=document.createElementNS(ns,'path')
    head.setAttribute('d','M '+len+' 0 l -36 -24 v 48 Z')
    head.setAttribute('fill',color)
    g.append(shaft,head)
    svg.append(g)
  }
  draw(data.reply,true)
  draw(data.move,false)
}
