const { parse } = require('@mliebelt/pgn-parser');

const samplePgn = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.02.03"]
[Round "-"]
[White "Player1"]
[Black "Player2"]
[Result "1-0"]
[ECO "B20"]
[Opening "Sicilian Defense"]
[TimeControl "600"]
[Termination "Player1 won by resignation"]

1. e4 c5 2. d4 cxd4 3. c3 dxc3 4. Nxc3 Nc6 5. Nf3 e6 6. Bc4 a6 7. O-O Nge7 8. Bg5 f6 9. Be3 Ng6 10. Bb3 Be7 1-0`;

console.log('Testing startRule: game');
try {
  const resultGame = parse(samplePgn, { startRule: 'game' });
  console.log('Result type:', typeof resultGame);
  console.log('Is array:', Array.isArray(resultGame));
  console.log('Tags exists:', !!(resultGame && resultGame.tags));
  if (Array.isArray(resultGame)) {
    console.log('First element tags exists:', !!(resultGame[0] && resultGame[0].tags));
  }
} catch (e) {
  console.error('Error with game rule:', e.message);
}

console.log('\nTesting startRule: games');
try {
  const resultGames = parse(samplePgn, { startRule: 'games' });
  console.log('Result type:', typeof resultGames);
  console.log('Is array:', Array.isArray(resultGames));
  if (Array.isArray(resultGames)) {
    console.log('Length:', resultGames.length);
    console.log('First element tags exists:', !!(resultGames[0] && resultGames[0].tags));
  }
} catch (e) {
  console.error('Error with games rule:', e.message);
}
