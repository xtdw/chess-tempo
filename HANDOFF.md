# Tempo • Chess Analysis

**Version 1.3.0 · 2026-12-30 · Windows / Chromium Manifest V3**

Tempo draws Stockfish recommendations over standard chessboards for live games against other users, computer practice, analysis and post-game review. It analyzes locally and leaves every move to the player. Load [coach](coach/) directly. Only the test suite needs Python.

**Verification as of 2026-12-30** — The v1.3 Chromium suite passed on simulated pages, including live Lichess and Chess.com games. Earlier live testing in Helium confirmed both arrows on a Lichess level 1 computer game. Chess.com and live play on both sites still need live verification.

## Where Tempo runs

The controller header shows the detected context. The table describes what [board.js](coach/board.js) recognizes. Each page must also expose a readable board.

| Context | Lichess | Chess.com |
| --- | --- | --- |
| Live | Game page against a user (not Stockfish) | `/game/live/<id>` or `/analysis/game/live/<id>` |
| Daily | Game page against a user | `/game/daily/<id>` or `/analysis/game/daily/<id>` |
| Computer | Game page with a built-in Stockfish level 1–8 label or title | `/play/computer`, `/game/computer/<id>` or `/analysis/game/computer/<id>` |
| Analysis | `/analysis` and its subpaths, including standard FEN positions | `/analysis` with an optional query string |
| Study | `/study/…` | No dedicated study detection |
| Practice | `/practice/…` | `/practice` and `/puzzles/practice`, including subpaths |
| Review | Game or game analysis page with a visible recognized result | Live, daily or computer game page with a recognized result, or a dedicated `/analysis/game/<type>/<id>/review` page |

Standard chess only. Variant detection covers known URL patterns and cannot identify every custom ruleset. Live and daily games against other users are analyzed while in progress. General puzzle competitions and tournament broadcasts are still outside the supported scope. Tempo provides visual guidance only; check the site's fair-play rules before using it in rated play.

## Run or update

1. Open the browser's extensions page, such as `chrome://extensions` or `edge://extensions`. Enable Developer mode and choose **Load unpacked**.
2. Select `C:\Users\shell\Documents\Projects\Chess\coach`. This folder contains the manifest. Pin Tempo.
3. Open a supported board and click Tempo in that tab. For a quick check, use [Lichess analysis](https://lichess.org/analysis) or [Chess.com analysis](https://www.chess.com/analysis).
4. Leave the controller open. Pause stops the search and removes the arrows. Closing the controller ends the session.
5. After editing the extension, close the controller, reload Tempo on the extensions page and click its toolbar icon again in the board tab.

For a finished game, step back from checkmate or a draw to a position with legal moves. If the site hides the result, import the finished game's PGN using the site's standalone analysis board. Tempo has no separate PGN importer.

## What the player sees

The solid green arrow shows the engine's current choice for the side to move. The dashed amber arrow predicts the reply **if that first move is played**. The recommendation can change as the search deepens. The opponent may choose a different reply.

| Mode | Engine command | Behavior |
| --- | --- | --- |
| Quick | `go movetime 650` | Default. Searches for about 0.65 seconds per position. |
| Depth | `go depth N` | Target 6–40, initially 20. High targets can take a long time. |
| Maximum | `go infinite` | Searches continuously on one CPU core. A position change starts a fresh search. |

Scores use White's perspective. Positive favors White, negative favors Black. The bar shows relative evaluation, not win probability. The controller also shows mate distance when available and up to six half-moves in algebraic notation. **Show predicted reply** controls the amber arrow and projected line. The extension saves mode, depth and reply visibility in local storage.

## Code map

| File | Responsibility |
| --- | --- |
| [manifest.json](coach/manifest.json) | Requests `activeTab` and `scripting`. Allows the bundled WebAssembly engine. |
| [open.js](coach/open.js) | Opens or focuses a controller for the selected tab. Passes its ID in the controller URL. |
| [index.html](coach/index.html) | Popup layout, styles and controls. |
| [app.js](coach/app.js) | Polls the game tab, validates positions, manages the Stockfish worker, parses UCI output and updates the controller. |
| [board.js](coach/board.js) | Reads each site's board and draws a click-through SVG overlay in a shadow root. |
| [test.py](test.py) | Runs the real extension and engine against synthetic pages in disposable Chromium. |

The controller schedules the next poll 110 ms after each pass. Chrome injects `readBoard()` and `paint()` into the tab's main JavaScript world. Keep those functions self-contained because injected functions cannot use the module's outer variables.

- **Board selection** uses the widest visible matching board to avoid miniatures. Lichess game paths include both `/game/<id>` and `/<id>`. The former was missing in the first release. Keep both when changing the route checks.
- **Position sources** include Chess.com's `board.game.getFEN()` or `getFen()`, Lichess analysis nodes, board attributes, visible position fields and analysis URLs. The shared FEN reader checks piece placement before accepting a candidate. Chess.com's direct board getter takes precedence.
- **Position recovery** uses chess.js to replay moves and compare placement, then tries a single legal move from the last known position. Changing the origin or path resets cached history and manual input. FEN records the side to move, castling rights and en passant target, but cannot reconstruct earlier repetitions.
- **Engine** starts a fresh worker for a changed FEN. The controller discards messages from obsolete workers. Keep the paired `stockfish-19-lite-single.js` and `.wasm` together. Dependencies are Stockfish.js 19 Lite from npm `stockfish@19.0.2` and `chess.js@1.4.0`. See the bundled [Stockfish license](coach/Stockfish-LICENSE.txt) and [chess.js license](coach/chess.js-LICENSE.txt).

## Verification and remaining work

Run from the project root in PowerShell using the existing environment.

```powershell
.\.venv\Scripts\python.exe -X utf8 test.py
```

On a fresh machine with uv, first set up the test environment.

```powershell
uv venv .venv --python 3.14
uv pip install playwright==1.66.1
.\.venv\Scripts\playwright.exe install chromium --no-shell
```

The test prints `Passed` on success. It grants temporary host permissions to a disposable extension copy so the harness can simulate toolbar access. The shipped manifest stays unchanged. Coverage includes both sides to move, a depth-12 stop and reload, increasing depth in Maximum, pause/resume, reply visibility, excluded pages and choosing the main Lichess board.

The fixtures also exercise both analysis pages, Chess.com puzzle practice and game review, live Lichess and Chess.com games, result detection on daily and Lichess games, Lichess study sync after two missing moves, practice with a board FEN and exclusion of an Atomic analysis URL. Initial automated visits to the real sites encountered browser security checks.

### Next checks

1. Verify Chess.com computer games live from the initial position and mid-game. Confirm the arrows clear when leaving a supported page.
2. On both sites, step backward and forward in a finished game. Confirm the suggested move follows the displayed position. Check a non-starting position in a study or practice exercise.
3. Test flipped boards, fast replies, castling, en passant, promotions and takebacks. Add fixtures for mismatched FEN rejection and changes of chapter or position on the same URL.

### Troubleshooting

| Controller message | What to check |
| --- | --- |
| Waiting for board | Confirm the selected tab and page type. A Lichess live game is detected from the `/game/<id>` or `/<id>` path; a Chess.com live or daily game from the `/game/<type>/<id>` path. |
| Review after play | Tempo could not confirm a finished game. Wait for the result or open the completed game in review. |
| Syncing board | If the FEN field appears, paste the full FEN for the displayed position and click **Sync**. Tempo checks that the pieces match. Verify the side to move and castling rights yourself. |
| Board not visible / Reading pieces | Restore the board window, let animations finish and check board selectors if the message persists. |
| Disconnected | Reopen Tempo from the board tab to restore temporary access. |
| Engine error | Reopen the controller. If it recurs, check that the paired engine files exist and inspect worker errors. |

## Scope and prior discussion

The user asked about automatic mouse clicks without the website API. No auto-clicker, move submission, separate desktop app or Bot API client was implemented. Tempo provides visual guidance only. As of v1.3, live games against other users are supported alongside computer games; the only gating left is standard chess and a readable board. The extension still does not submit moves. Using engine hints in online games may violate site rules; see [Lichess fair play](https://lichess.org/page/fair-play) and [Chess.com fair play](https://www.chess.com/legal/fair-play).
