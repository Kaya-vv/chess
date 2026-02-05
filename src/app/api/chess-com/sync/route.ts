import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { parse } from '@mliebelt/pgn-parser';
import { Chess } from 'chess.js';
import { subMonths, format } from 'date-fns';
import { getOpeningName } from '@/lib/opening-utils';

// Types for Chess.com API and parsing
interface GameMetadata {
    date: Date;
    result: 'win' | 'loss' | 'draw';
    opponentName: string;
    opponentRating: number;
    timeControl: string;
    opening: string | null;
    chessComUrl: string;
    pgn: string;
    userRating?: number;
}

export async function POST(req: Request) {
    try {
        const { username } = await req.json();
        console.log(`[SYNC] Starting sync for user: ${username}`);

        if (!username?.trim()) {
            return NextResponse.json({ error: 'Chess.com username required' }, { status: 400 });
        }

        const plan = await prisma.plan.findFirst({
            include: { weeks: true },
        });

        if (!plan) {
            console.error('[SYNC] No plan found in DB');
            return NextResponse.json({ error: 'No improvement plan found' }, { status: 404 });
        }

        const now = new Date();
        const monthsToFetch = [now, subMonths(now, 1), subMonths(now, 2)];

        let gamesImported = 0;
        let gamesSkipped = 0; // Duplicates
        let parseErrors = 0;
        let nonRapidSkipped = 0;
        const errors: string[] = [];
        const debugInfo: any[] = [];

        for (const monthDate of monthsToFetch) {
            const year = format(monthDate, 'yyyy');
            const month = format(monthDate, 'MM');
            console.log(`[SYNC] Fetching games for ${year}-${month}`);

            try {
                const response = await fetch(`https://api.chess.com/pub/player/${username}/games/${year}/${month}/pgn`, {
                    headers: {
                        'User-Agent': `Chess-Tracker-App (contact: kaya.vv@example.com)`
                    }
                });

                if (!response.ok) {
                    if (response.status === 404) {
                        console.log(`[SYNC] No games found for ${year}-${month} (404)`);
                        continue;
                    }
                    console.error(`[SYNC] Chess.com API Error (${year}/${month}): ${response.statusText}`);
                    errors.push(`Chess.com API Error (${year}/${month}): ${response.statusText}`);
                    continue;
                }

                const pgnData = await response.text();
                if (!pgnData.trim()) {
                    console.log(`[SYNC] Empty PGN data for ${year}-${month}`);
                    continue;
                }

                console.log(`[SYNC] PGN data received. Length: ${pgnData.length} chars`);

                // More robust splitting: any newline sequence followed by [Event
                const gameStrings = pgnData.split(/\n+(?=\[Event )/);
                console.log(`[SYNC] Split into ${gameStrings.length} potential games`);

                if (gameStrings.length > 0 && !gameStrings[0].includes('[Event')) {
                    console.log(`[SYNC] First split chunk seems invalid (no [Event tag). Skipping it.`);
                }

                for (let i = 0; i < gameStrings.length; i++) {
                    const gamePgn = gameStrings[i];
                    const trimmedPgn = gamePgn.trim();
                    if (!trimmedPgn || !trimmedPgn.includes('[Event')) continue;

                    try {
                        const metadata = extractGameMetadataRobust(trimmedPgn, username);

                        if (!metadata) {
                            parseErrors++;
                            console.error(`[SYNC] FAILED to extract metadata for game ${i + 1}. PGN start: ${trimmedPgn.substring(0, 50)}...`);
                            if (debugInfo.length < 5) debugInfo.push({ stage: "no-metadata", gameIndex: i + 1, preview: trimmedPgn.substring(0, 100) });
                            continue;
                        }

                        if (!isRapidGame(metadata.timeControl)) {
                            nonRapidSkipped++;
                            continue;
                        }

                        const duplicate = await prisma.rapidGame.findFirst({
                            where: {
                                date: metadata.date,
                                opponentName: metadata.opponentName,
                                result: metadata.result,
                                source: 'chess.com'
                            },
                        });

                        if (duplicate) {
                            gamesSkipped++;
                            continue;
                        }

                        const weekId = await assignGameToWeek(metadata.date, plan.weeks);
                        const analysis = analyzeGameBasic(metadata.pgn, username);

                        await prisma.rapidGame.create({
                            data: {
                                date: metadata.date,
                                result: metadata.result,
                                source: 'chess.com',
                                opponentName: metadata.opponentName,
                                opponentRating: metadata.opponentRating,
                                timeControl: metadata.timeControl,
                                opening: metadata.opening,
                                chessComUrl: metadata.chessComUrl,
                                pgn: metadata.pgn,
                                blunders: analysis.blunders,
                                mistakes: analysis.mistakes,
                                inaccuracies: analysis.inaccuracies,
                                timeManagement: analysis.timeManagement,
                                suggestedReflection: analysis.suggestedReflection,
                                weekId,
                            },
                        });

                        // Update current rating in plan and week if this is a recent game
                        if (metadata.userRating) {
                            await prisma.plan.update({
                                where: { id: plan.id },
                                data: { currentRapidRating: metadata.userRating }
                            });

                            const gameWeek = plan.weeks.find(w => w.id === weekId);
                            if (gameWeek) {
                                await prisma.week.update({
                                    where: { id: weekId },
                                    data: {
                                        rapidEnd: metadata.userRating,
                                        rapidStart: gameWeek.rapidStart ?? metadata.userRating
                                    }
                                });
                            }
                        }

                        gamesImported++;
                    } catch (e: any) {
                        parseErrors++;
                        console.error(`[SYNC] ERROR processing game ${i + 1}: ${e.message}`);
                        if (debugInfo.length < 5) debugInfo.push({ stage: "loop-error", gameIndex: i + 1, msg: e.message, preview: trimmedPgn.substring(0, 100) });
                    }
                }
            } catch (e: any) {
                console.error(`[SYNC] Sync failed for ${year}/${month}: ${e.message}`);
                errors.push(`Sync failed for ${year}/${month}: ${e.message}`);
            }
        }

        console.log(`[SYNC] Finished. Imported: ${gamesImported}, Skipped (Dup): ${gamesSkipped}, Errors: ${parseErrors}, Non-Rapid: ${nonRapidSkipped}`);

        return NextResponse.json({
            success: true,
            gamesImported,
            gamesSkipped,
            parseErrors,
            nonRapidSkipped,
            version: "3.1",
            errors: errors.length > 0 ? errors : undefined,
            debug: debugInfo.length > 0 ? debugInfo : undefined,
        });
    } catch (error: any) {
        console.error('[SYNC] ROOT ERROR:', error);
        return NextResponse.json({ error: 'Failed to sync: ' + error.message }, { status: 500 });
    }
}

function extractGameMetadataRobust(pgnString: string, username: string): GameMetadata | null {
    // Strategy: Try pgn-parser (better for headers), fallback to chess.js (very robust)

    // Try pgn-parser 'game' rule
    try {
        const parsed = parse(pgnString, { startRule: 'game' }) as any;
        if (parsed && parsed.tags) {
            return mapTags(parsed.tags, pgnString, username);
        }
    } catch (e: any) {
        console.warn(`[SYNC-DEBUG] pgn-parser 'game' rule failed: ${e.message}`);
    }

    // Try pgn-parser 'games' rule
    try {
        const parsedBulk = parse(pgnString, { startRule: 'games' }) as any[];
        if (parsedBulk && parsedBulk.length > 0 && parsedBulk[0].tags) {
            return mapTags(parsedBulk[0].tags, pgnString, username);
        }
    } catch (e: any) {
        console.warn(`[SYNC-DEBUG] pgn-parser 'games' rule failed: ${e.message}`);
    }

    // Fallback to chess.js
    try {
        const chess = new Chess();
        if (chess.loadPgn(pgnString)) {
            const headers = chess.header();
            return mapTags(headers, pgnString, username);
        } else {
            console.warn(`[SYNC-DEBUG] chess.js failed to load PGN`);
        }
    } catch (e: any) {
        console.warn(`[SYNC-DEBUG] chess.js error: ${e.message}`);
    }

    return null;
}

function mapTags(headers: any, pgnString: string, username: string): GameMetadata | null {
    try {
        const dateHeader = headers.Date || headers.UTCDate;
        if (!dateHeader) return null;

        let date: Date;
        if (typeof dateHeader === 'string') {
            if (dateHeader.includes('?')) return null;
            const parts = dateHeader.split('.');
            if (parts.length < 3) return null;
            const [y, m, d] = parts.map(s => parseInt(s));
            date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
        } else if (typeof dateHeader === 'object' && dateHeader.value) {
            if (dateHeader.value.includes('?')) return null;
            const [y, m, d] = dateHeader.value.split('.').map((s: string) => parseInt(s));
            date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
        } else if (typeof dateHeader === 'object' && dateHeader.year) {
            date = new Date(Date.UTC(dateHeader.year, (dateHeader.month || 1) - 1, dateHeader.day || 1, 12, 0, 0));
        } else {
            console.warn(`[SYNC-DEBUG] Unexpected date format: ${JSON.stringify(dateHeader)}`);
            return null;
        }

        if (isNaN(date.getTime())) return null;

        const white = headers.White;
        const black = headers.Black;
        if (!white || !black) return null;

        const isWhite = white.toLowerCase() === username.toLowerCase();
        const resultStr = headers.Result;
        let resultVal: 'win' | 'loss' | 'draw';

        if (resultStr === '1/2-1/2') resultVal = 'draw';
        else if (resultStr === '1-0') resultVal = isWhite ? 'win' : 'loss';
        else if (resultStr === '0-1') resultVal = isWhite ? 'loss' : 'win';
        else return null;

        const opponentName = isWhite ? black : white;
        const opponentRatingStr = isWhite ? headers.BlackElo : headers.WhiteElo;
        const opponentRating = parseInt(typeof opponentRatingStr === 'object' ? opponentRatingStr.value : opponentRatingStr) || 0;

        // Robust time control extraction
        let timeControl = 'unknown';
        const tcHeader = headers.TimeControl;
        if (typeof tcHeader === 'string') {
            timeControl = tcHeader;
        } else if (typeof tcHeader === 'object' && tcHeader.value) {
            timeControl = tcHeader.value;
        }

        const rawOpening = headers.Opening || (headers.ECO ? `ECO: ${headers.ECO}` : null);
        const opening = getOpeningName(rawOpening);

        return {
            date,
            result: resultVal,
            opponentName,
            opponentRating,
            timeControl,
            opening,
            chessComUrl: headers.Link || '',
            pgn: pgnString,
            userRating: parseInt(isWhite ? headers.WhiteElo : headers.BlackElo) || undefined,
        };
    } catch (e: any) {
        console.warn(`[SYNC-DEBUG] mapTags error: ${e.message}`);
        return null;
    }
}

function isRapidGame(timeControl: any): boolean {
    if (!timeControl || timeControl === 'unknown') return false;

    let tcStr = '';
    if (typeof timeControl === 'string') {
        tcStr = timeControl;
    } else if (typeof timeControl === 'object' && timeControl.value) {
        tcStr = timeControl.value;
    } else {
        return false;
    }

    // Handle formats like "600", "900+10", "15+10", "1/600"
    const basePart = tcStr.split('+')[0].split('/').pop() || '';
    const baseSeconds = parseInt(basePart);
    if (isNaN(baseSeconds)) return false;

    if (baseSeconds < 60) return baseSeconds >= 10 && baseSeconds <= 60;
    const minutes = baseSeconds / 60;
    return minutes >= 10 && minutes <= 60;
}

function analyzeGameBasic(pgn: string, username: string) {
    const chess = new Chess();
    try {
        chess.loadPgn(pgn);
        const history = chess.history();
        const moveCount = history.length;
        const headers = chess.header();
        const result = headers.Result;
        const termination = headers.Termination || "";
        const isWhite = headers.White?.toLowerCase() === username.toLowerCase();
        const won = (result === '1-0' && isWhite) || (result === '0-1' && !isWhite);
        const lost = (result === '1-0' && !isWhite) || (result === '0-1' && isWhite);
        const opening = getOpeningName(headers.Opening || headers.ECO || '') || headers.Opening || 'Unknown';
        const opponentRating = isWhite
            ? parseInt(headers.BlackElo || '0')
            : parseInt(headers.WhiteElo || '0');
        const userRating = isWhite
            ? parseInt(headers.WhiteElo || '0')
            : parseInt(headers.BlackElo || '0');
        const ratingDiff = userRating - opponentRating;

        // Parse clock data from PGN for richer time insights
        const clockRegex = /\{\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]\}/g;
        const clocks: number[] = [];
        let match;
        while ((match = clockRegex.exec(pgn)) !== null) {
            clocks.push(parseInt(match[1]) * 3600 + parseInt(match[2]) * 60 + parseFloat(match[3]));
        }

        // Extract user's clock times
        let timeTroubleMove: number | null = null;
        let fastMoveCount = 0;
        let totalUserTime = 0;
        let openingTime = 0;
        const userClocks: number[] = [];
        for (let i = 0; i < clocks.length; i++) {
            const isUserClock = isWhite ? (i % 2 === 0) : (i % 2 !== 0);
            if (isUserClock) {
                userClocks.push(clocks[i]);
            }
        }
        // Calculate time spent per move
        for (let i = 1; i < userClocks.length; i++) {
            const spent = Math.max(0, userClocks[i - 1] - userClocks[i]);
            totalUserTime += spent;
            if (i <= 15) openingTime += spent;
            if (spent < 5) fastMoveCount++;
            if (!timeTroubleMove && userClocks[i] < 60) {
                timeTroubleMove = i;
            }
        }
        const openingTimePercent = totalUserTime > 0 ? Math.round((openingTime / totalUserTime) * 100) : 0;
        const hasClockData = userClocks.length > 4;

        // Build time management description
        let timeManagement = '';
        if (hasClockData) {
            if (timeTroubleMove && timeTroubleMove <= 25) {
                timeManagement = `Time trouble from move ${timeTroubleMove} (early crisis)`;
            } else if (timeTroubleMove) {
                timeManagement = `Time trouble from move ${timeTroubleMove}`;
            } else if (openingTimePercent > 50) {
                timeManagement = `${openingTimePercent}% of time spent in opening (too slow early)`;
            } else if (moveCount > 60) {
                timeManagement = 'Long endurance game with balanced clock';
            } else {
                timeManagement = 'Balanced time management';
            }
        } else {
            timeManagement = moveCount > 50 ? "Long endurance game" : moveCount < 20 ? "Quick game" : "Standard length game";
            if (termination.toLowerCase().includes('time')) timeManagement = "Time pressure decided the game";
        }

        // Build a rich, personalized suggested reflection
        const parts: string[] = [];

        if (won) {
            // Win reflections - varied by termination, length, opponent, and time usage
            if (termination.toLowerCase().includes('checkmate')) {
                parts.push(`Checkmate finish in the ${opening}.`);
            } else if (termination.toLowerCase().includes('resignation')) {
                if (moveCount < 25) {
                    parts.push(`Quick win in the ${opening} — opponent resigned early (move ${Math.ceil(moveCount / 2)}).`);
                } else {
                    parts.push(`Won the ${opening} by resignation after ${Math.ceil(moveCount / 2)} moves.`);
                }
            } else if (termination.toLowerCase().includes('time')) {
                parts.push(`Won on time in the ${opening}. Opponent ran out of clock.`);
            } else {
                parts.push(`Solid win in the ${opening} (${Math.ceil(moveCount / 2)} moves).`);
            }

            if (ratingDiff < -100 && opponentRating > 0) {
                parts.push(`Strong result vs a ${opponentRating}-rated opponent (${Math.abs(ratingDiff)} points above you).`);
            }
            if (moveCount > 60) {
                parts.push('Showed patience in a long game.');
            }
            if (hasClockData && timeTroubleMove) {
                parts.push(`Watch the clock — you entered time trouble by move ${timeTroubleMove} even in a win.`);
            }
        } else if (lost) {
            // Loss reflections - very specific to what happened
            if (termination.toLowerCase().includes('time')) {
                if (hasClockData && openingTimePercent > 45) {
                    parts.push(`Lost on time in the ${opening}. You spent ${openingTimePercent}% of your clock in the first 15 moves — that's where the time went.`);
                } else if (hasClockData && timeTroubleMove) {
                    parts.push(`Lost on time in the ${opening}. Clock became critical at move ${timeTroubleMove}.`);
                } else {
                    parts.push(`Lost on time in the ${opening}. Clock management was the issue.`);
                }
                parts.push('Run deep analysis to check if the position was actually good before time ran out.');
            } else if (moveCount < 20) {
                parts.push(`Quick loss in the ${opening} (only ${Math.ceil(moveCount / 2)} moves). Likely an early tactical oversight or opening trap.`);
                parts.push('Review the opening line — this might be a preparation gap.');
            } else if (moveCount > 60) {
                parts.push(`Long ${Math.ceil(moveCount / 2)}-move battle in the ${opening} that didn't go your way.`);
                parts.push('The endgame was likely the deciding phase. Run deep analysis to find where it went wrong.');
            } else {
                if (termination.toLowerCase().includes('checkmate')) {
                    parts.push(`Lost by checkmate in the ${opening} (move ${Math.ceil(moveCount / 2)}).`);
                } else {
                    parts.push(`Lost the ${opening} after ${Math.ceil(moveCount / 2)} moves.`);
                }
            }

            if (ratingDiff > 100 && opponentRating > 0) {
                parts.push(`Opponent was rated ${opponentRating} (${Math.abs(ratingDiff)} points below you). This one stings — run deep analysis.`);
            } else if (ratingDiff < -150 && opponentRating > 0) {
                parts.push(`Opponent was ${opponentRating} (much higher rated). No shame in this loss.`);
            }

            if (hasClockData && fastMoveCount > moveCount / 4) {
                parts.push(`${fastMoveCount} moves made in under 5 seconds — slow down and think.`);
            }
        } else {
            // Draw reflections
            if (moveCount > 60) {
                parts.push(`Long ${Math.ceil(moveCount / 2)}-move draw in the ${opening}. Marathon game.`);
            } else if (moveCount < 20) {
                parts.push(`Quick draw in the ${opening}. Very few moves played.`);
            } else {
                parts.push(`Draw in the ${opening} after ${Math.ceil(moveCount / 2)} moves.`);
            }
            if (ratingDiff < -100 && opponentRating > 0) {
                parts.push(`Drawing a ${opponentRating}-rated player is a solid result.`);
            }
        }

        // Always suggest deep analysis for losses and close games
        if (lost || (won && moveCount > 40)) {
            parts.push('Run deep analysis for move-by-move accuracy and critical moments.');
        }

        const suggestedReflection = parts.join(' ');

        return {
            blunders: 0,
            mistakes: 0,
            inaccuracies: 0,
            timeManagement,
            suggestedReflection
        };
    } catch (e) {
        return { blunders: 0, mistakes: 0, inaccuracies: 0, timeManagement: null, suggestedReflection: null };
    }
}

async function assignGameToWeek(gameDate: Date, weeks: any[]): Promise<string> {
    const matchingWeek = weeks.find(week => {
        const start = new Date(week.startDate);
        const end = new Date(week.endDate);
        return gameDate >= start && gameDate <= end;
    });
    if (matchingWeek) return matchingWeek.id;
    const sortedWeeks = [...weeks].sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
    if (gameDate < new Date(sortedWeeks[0].startDate)) return sortedWeeks[0].id;
    if (gameDate > new Date(sortedWeeks[sortedWeeks.length - 1].endDate)) return sortedWeeks[sortedWeeks.length - 1].id;
    return weeks[0].id;
}
