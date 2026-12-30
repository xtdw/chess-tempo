from playwright.sync_api import sync_playwright, expect
import re
from pathlib import Path
import tempfile
with sync_playwright() as p, tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temp:
    import shutil,json
    path=Path(temp)/'extension'
    shutil.copytree('coach',path)
    m=path/'manifest.json'
    m.write_text(json.dumps(dict(json.loads(m.read_bytes()),host_permissions=['https://lichess.org/*','https://www.chess.com/*'])))
    c=p.chromium.launch_persistent_context(temp,channel='chromium',headless=True,args=[f'--disable-extensions-except={path}',f'--load-extension={path}'])
    sw=c.service_workers[0] if c.service_workers else c.wait_for_event("serviceworker")
    url=sw.url.rsplit('/',1)[0]+'/index.html?tab='
    page=c.pages[0]
    tab=sw.evaluate('async()=> (await chrome.tabs.query({}))[0].id')
    # Test harness grants access in a temporary copy only.
    page.route('**/*',lambda r:r.fulfill(content_type='text/html',body='<wc-chess-board style="display:block;width:480px;height:480px"></wc-chess-board>'))
    page.goto('https://www.chess.com/play/computer')
    page.evaluate("""()=>{document.querySelector('wc-chess-board').game={getFEN:()=>window.fen||'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'}}""")
    pane=c.new_page()
    pane.on('pageerror',lambda e:print('error',e))
    pane.on('console',lambda m:print(m.text[:180]))
    pane.goto(url+str(tab))
    pane.wait_for_timeout(1700)
    print(pane.inner_text('body'))
    arrows=page.locator('#tempo-practice-arrows g')
    assert arrows.count()==2
    page.evaluate("""()=>{window.fen='rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'}""")
    pane.wait_for_timeout(1050)
    assert 'Black' in pane.inner_text('strong')
    pane.locator('#fixed').click()
    pane.locator('#depth').fill('12')
    expect(pane.locator("span")).to_have_text("Depth 12 / 12")
    expect(pane.locator("p")).to_have_text("Search complete")
    expect(pane.locator('#score')).not_to_be_empty()
    expect(pane.locator('#pv')).not_to_be_empty()
    pane.reload()
    expect(pane.locator("span")).to_have_text("Depth 12 / 12")
    expect(pane.locator("p")).to_have_text("Search complete")
    pane.locator('#max').click()
    expect(pane.locator("span")).to_have_text(re.compile(r"^Depth [0-9]+$"))
    first=int(pane.inner_text('span').split()[1])
    expect(pane.locator("span")).not_to_have_text(f"Depth {first}")
    assert int(pane.inner_text("span").split()[1]) > first
    pane.locator('#pause').click()
    page.wait_for_selector('#tempo-practice-arrows',state='detached')
    pane.locator('#pause').click()
    page.wait_for_selector('#tempo-practice-arrows g')
    pane.locator('#quick').click()
    expect(pane.locator("p")).to_have_text("Search complete")
    pane.locator('#reply').uncheck()
    pane.wait_for_timeout(400)
    assert arrows.count()==1
    page.evaluate("history.pushState({},'', '/game/live/1234')")
    expect(pane.locator('#context')).to_have_text('Live')
    expect(arrows).to_have_count(1)
    for path,mode in [('/analysis','Analysis'),('/analysis/game/live/1234/review','Review'),('/puzzles/practice','Practice')]:
        page.evaluate("path=>history.pushState({},'',path)",path)
        expect(pane.locator('#context')).to_have_text(mode)
        expect(arrows).to_have_count(1)
    page.evaluate("history.pushState({},'', '/game/daily/1234')")
    expect(pane.locator('#context')).to_have_text('Daily')
    expect(arrows).to_have_count(1)
    page.evaluate("document.body.insertAdjacentHTML('beforeend','<div class=game-result>1-0</div>')")
    expect(pane.locator('#context')).to_have_text('Review')
    expect(arrows).to_have_count(1)
    page.goto('https://lichess.org/game/abcdefgh')
    page.set_content('<main class="round"><div class="ruser"><name>Stockfish level 4</name></div><cg-board style="display:block;position:relative;width:400px;height:400px"></cg-board></main>')
    page.evaluate("""()=>{for(const [i,c] of [...'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR'].entries()){
      if(c==='.') continue
      const p=document.createElement('piece')
      p.className=(c===c.toUpperCase()?'white ':'black ')+['pawn','knight','bishop','rook','queen','king']['pnbrqk'.indexOf(c.toLowerCase())]
      p.style='position:absolute;left:'+i%8*50+'px;top:'+Math.floor(i/8)*50+'px'
      document.querySelector('cg-board').append(p)
    }}""")
    pane.wait_for_timeout(1200)
    print(pane.inner_text('body'))
    assert arrows.count()==1
    page.locator('.ruser').evaluate("e=>e.innerHTML='<a>Stockfish123</a>'")
    expect(pane.locator('#context')).to_have_text('Live')
    expect(arrows).to_have_count(1)
    page.evaluate("""()=>{document.querySelector('main').className=''
      document.querySelector('.ruser').remove()
      document.title='Your turn - Play Stockfish level 1 • lichess.org'
      document.body.insertAdjacentHTML('afterbegin','<cg-board style="display:block;width:100px"></cg-board>')}""")
    pane.locator('#reply').check()
    pane.wait_for_timeout(1300)
    assert arrows.count()==2
    assert page.locator('#tempo-practice-arrows').bounding_box()['width']==400
    page.evaluate("document.title='Analysis';history.pushState({},'', '/analysis')")
    expect(pane.locator('#context')).to_have_text('Analysis')
    expect(arrows).to_have_count(2)
    page.evaluate("""()=>{history.pushState({},'', '/study/abc12345')
      document.querySelectorAll('piece')[20].style.top='200px'
      document.querySelectorAll('piece')[12].style.top='150px'}""")
    expect(pane.locator('#sync')).to_be_visible()
    fen='rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
    pane.locator('#fen').fill(fen)
    pane.locator('#sync button').click()
    expect(pane.locator('strong')).to_contain_text('White')
    expect(arrows).to_have_count(2)
    page.evaluate("""fen=>{history.pushState({},'', '/practice/endgames')
      document.querySelector('main cg-board').dataset.fen=fen}""",fen)
    expect(pane.locator('#context')).to_have_text('Practice')
    expect(arrows).to_have_count(2)
    page.evaluate("history.pushState({},'', '/game/abcdefgh/white/analysis')")
    expect(pane.locator('#context')).to_have_text('Live')
    expect(arrows).to_have_count(2)
    page.evaluate("document.querySelector('main').insertAdjacentHTML('beforeend','<div class=result>0-1</div>')")
    expect(pane.locator('#context')).to_have_text('Review')
    expect(arrows).to_have_count(2)
    page.evaluate("history.pushState({},'', '/analysis/atomic')")
    expect(arrows).to_have_count(0)
    c.close()
    print('Passed')

