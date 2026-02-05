const pgnData = `[Event "Game 1"]
[Date "2026.02.01"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0

[Event "Game 2"]
[Date "2026.02.02"]

1. d4 d5 2. c4 e6 3. Nc3 Nf6 1/2-1/2

[Event "Game 3"]
[Date "2026.02.03"]

1. Nf3 d5 2. d4 1-0`;

const gameStrings = pgnData.split(/\r?\n\r?\n(?=\[Event)/);

console.log('Split count:', gameStrings.length);
gameStrings.forEach((s, i) => {
  console.log(`Game ${i+1} starts with:`, s.substring(0, 30).replace(/\n/g, '\\n'));
  console.log(`Game ${i+1} length:`, s.length);
});
