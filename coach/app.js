import {Chess} from './chess.js'
import {readBoard,paint} from './board.js'
const tabId=Number(new URLSearchParams(location.search).get('tab'))
const $=s=>document.querySelector(s)
const run=async(func,...args)=>(await chrome.scripting.executeScript({target:{tabId},world:'MAIN',func,args}))[0].result
let state,engine,paused=false,failed=false,history=new Chess(),lastKey
const tips={
  quick:'Search for 0.65 seconds per position.',
  fixed:'Higher depths can take minutes or longer.',
  max:'Continuous search uses one CPU core. Pause to stop.'
}
let mode=localStorage.mode
if(!Object.hasOwn(tips,mode)) mode='quick'
const slider=$('#depth')
slider.value=localStorage.depth||20
$('#reply').checked=localStorage.reply!=='false'
$('#reply').onchange=()=>localStorage.reply=$('#reply').checked
function controls(){
  for(const button of document.querySelectorAll('nav button')){
    button.setAttribute('aria-pressed',button.id===mode)
  }
  $('#settings').hidden=mode!=='fixed'
  $('#target').value=slider.value
  $('#tip').textContent=tips[mode]
}
for(const id of Object.keys(tips)){
  $('#'+id).onclick=()=>{
    if(mode===id) return
    localStorage.mode=mode=id
    controls()
    clear()
  }
}
slider.oninput=controls
slider.onchange=()=>{
  localStorage.depth=slider.value
  clear()
}
controls()
if(window.outerHeight<470) window.resizeTo(Math.max(window.outerWidth,360),480)

function evaluation(data,turn){
  const score=data.match(/\bscore (cp|mate) (-?\d+)/)
  if(!score) return
  const value=Number(score[2])*(turn==='w'?1:-1)
  const mate=score[1]==='mate'
  const label=mate?(value>0?'White':'Black')+' mates in '+Math.abs(value):
    (value>0?'+':'')+(value/100).toFixed(2)
  $('#score').textContent=label
  $('#score').title='Positive scores favor White. Negative scores favor Black.'
  $('#fill').style.width=(mate?(value>0?100:0):50+48*Math.tanh(value/500))+'%'
}
let source,manual
function position(s){
  if(source!==s.source){
    source=s.source
    lastKey=manual=null
    history=new Chess()
    $('#fen').value=''
  }
  if(s.fen){
    history=new Chess(s.fen)
    lastKey=null
    return history
  }
  if(!s.placement) return
  if(manual && manual.placement===s.placement){
    history=new Chess(manual.fen)
    lastKey=null
    return history
  }
  manual=null
  const key=JSON.stringify([s.placement,s.moves])
  if(lastKey===key) return history
  const matches=g=>g.fen().split(' ')[0]===s.placement
  let game=new Chess()
  if(!matches(game) || s.moves.length){
    try{for(const m of s.moves) game.move(m)}catch{}
    if(!matches(game)){
      game=history
      if(!matches(game)){
        const next=game.moves({verbose:true}).find(m=>m.after.split(' ')[0]===s.placement)
        if(!next) return
        game.move(next)
      }
    }
  }
  lastKey=key
  history=game
  return game
}
function status(title,note){
  $('strong').textContent=title
  $('p').textContent=note
  $('span').textContent=$('b').textContent=''
  $('#analysis').hidden=true
  $('#pv').textContent=$('#score').textContent=''
  $('#fill').style.width='50%'
}
function analyze(game){
  engine?.terminate()
  const fen=game.fen()
  state={fen}
  const side=game.turn()==='w'?'White':'Black'
  if(game.isGameOver()){
    status(game.isCheckmate()?'Checkmate':'Draw','Step back to review an earlier move or start a new game.')
    return
  }
  status(side+' to move','Analyzing…')
  const worker=engine=new Worker('stockfish-19-lite-single.js')
  const depth=slider.value
  const command={quick:'go movetime 650',fixed:'go depth '+depth,max:'go infinite'}[mode]
  worker.onerror=()=>{if(worker===engine) failed=true}
  worker.onmessage=({data})=>{
    if(worker!==engine) return
    if(data==='uciok'){
      worker.postMessage('position fen '+fen)
      worker.postMessage(command)
      return
    }
    const done=data.startsWith('bestmove ')
    if(!done && (!data.includes(' pv ') || /\b(upperbound|lowerbound)\b/.test(data))) return
    if(done && data.split(' ')[1]===state.move){
      $('p').textContent='Search complete'
      return
    }
    const pv=done?data.split(' ').slice(1).filter(m=>m!=='ponder'):
      data.split(' pv ')[1].trim().split(/\s+/).slice(0,6)
    const line=new Chess(fen)
    const san=[]
    for(const move of pv){
      try{san.push(line.move(move).san)}catch{break}
    }
    if(!san.length) return
    state.move=pv[0]
    state.reply=san[1]?pv[1]:null
    state.replyText=san[1]?'Predicted reply   '+san[1]:''
    state.line=san.join('  ')
    $('strong').textContent=side+'   '+san[0]
    const reached=data.match(/\bdepth (\d+)/)?.[1]
    if(reached) $('span').textContent='Depth '+reached+(mode==='fixed'?' / '+depth:'')
    $('p').textContent=done?'Search complete':'Analyzing…'
    $('#analysis').hidden=false
    evaluation(data,game.turn())
  }
  worker.postMessage('uci')
}
function clear(){
  engine?.terminate()
  engine=state=null
}
let latest
$('#sync').onsubmit=e=>{
  e.preventDefault()
  if(!latest?.placement) return
  try{
    const fen=new Chess($('#fen').value.trim()).fen()
    if(fen.split(' ')[0]!==latest.placement) throw Error()
    manual={fen,placement:latest.placement}
    $('#fen').value=''
    $('#fen').setCustomValidity('')
  }catch{
    $('#fen').setCustomValidity('Enter a valid FEN matching the pieces on this board.')
    $('#fen').reportValidity()
  }
}
$('#fen').oninput=()=>$('#fen').setCustomValidity('')
async function tick(){
  try{
    const raw=paused?null:await run(readBoard)
    latest=raw
    $('#context').textContent=raw?.context||'Stockfish 19 Lite'
    let game
    if(raw?.source) try{game=position(raw)}catch{}
    $('#sync').hidden=!!game || !raw?.placement || !!raw.fen
    if(paused || !game || failed){
      clear()
      if(failed) status('Engine error','Reopen Tempo to retry.')
      else if(paused) status('Paused','Resume to show arrows.')
      else if(raw) status(raw.issue||'Syncing board',raw.note||(!$('#sync').hidden?'Paste this position’s FEN to sync the board.':'Waiting for a verified standard chess position.'))
      else status('Waiting for board','Open a live game, computer game, analysis board, practice position or completed game review.')
      await run(paint,null)
    }else{
      if(game.fen()!==state?.fen) analyze(game)
      const both=$('#reply').checked
      $('#pv').hidden=!both
      $('#pv').textContent=both?state.line||'':''
      $('b').textContent=both?state.replyText||'':''
      await run(paint,state.move?{source:raw.source,li:raw.li,index:raw.index??0,flip:raw.flip,move:state.move,reply:both?state.reply||null:null}:null)
    }
  }catch{
    clear()
    $('#sync').hidden=true
    status('Disconnected','Click Tempo again on the board tab.')
  }
  setTimeout(tick,110)
}
$('#pause').onclick=()=>{
  paused=!paused
  if(paused) clear()
  $('#pause').textContent=paused?'Resume':'Pause'
}
addEventListener('pagehide',()=>run(paint,null).catch(()=>{}))
tick()
