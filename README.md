# Tempo — standard chess practice and review

Version 1.3 removes the computer-only restriction: Tempo now analyzes live and daily games against other users on Lichess and Chess.com, as well as computer games, analysis boards, studies, practice and completed game review. Reload the unpacked extension and reopen its controller after updating. These page types were developed against simulated boards. Live page layouts may differ.

For a finished game, open Analysis or Game Review and step back to the position you want to study. Tempo looks for a result or a dedicated review route. If detection fails, import the completed PGN in the site's standalone analysis board. If the controller requests FEN, paste the full position including the side to move and click Sync. The pieces must match the displayed board. Standard chess only.

In Chrome open chrome://extensions or in Edge open edge://extensions. Enable Developer mode, click Load unpacked and select the coach folder next to this file. Pin Tempo for quick access.

Start a standard game against the built-in computer at https://www.chess.com/play/computer or use Play with the computer on https://lichess.org. Click Tempo in that tab. Keep the small controller open beside the board. If the browser suspends a minimized window, restore it.

Green shows Stockfish's choice for whoever is on move. Dashed amber predicts the reply to that choice. The prediction can differ from the actual bot move. The controller displays algebraic notation including promotions. Pause hides the arrows. Close the window to stop analysis.

Start from the initial position if Tempo cannot sync mid-game. Site markup can change. Lichess uses the displayed AI name to tell computer games from live games, piece positions and the move list. Chess.com uses the board's position with a piece and move list fallback. No account or remote engine is required. Using engine hints against other users may violate the sites' fair-play rules.

Rules are at https://lichess.org/page/fair-play and https://www.chess.com/legal/fair-play.

## Analysis modes

Quick searches for 650 ms. Depth searches to a target of 6–40 and shows current progress. Maximum runs Stockfish 19 Lite continuously on one CPU core until the position changes, you pause, or you close the controller. Deep searches can cost battery life. The green move can change as the engine searches. Mode, depth and reply visibility are saved locally.

The score is always from White's perspective. Positive favors White and negative favors Black. The bar represents the relative evaluation, not a win probability. The line shows up to six half-moves. Turn off Show predicted reply to hide both the line and dashed arrow.

## Components

Stockfish.js 19 lite single-threaded from npm stockfish 19.0.2 (GPLv3, https://github.com/nmrugg/stockfish.js). Chess.js 1.4.0 from npm (BSD-2-Clause, https://github.com/jhlywa/chess.js). License texts are included in coach.

## Testing

Run test.py with Playwright and Chromium installed. It uses synthetic pages and temporary host permissions in a disposable extension copy to simulate toolbar access. The installed extension requests activeTab and scripting only. Earlier live testing confirmed Lichess computer arrows in Helium. Chess.com remains unverified live.
