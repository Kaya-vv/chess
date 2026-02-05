
/**
 * Utility for mapping ECO (Encyclopedia of Chess Openings) codes to human-readable names.
 */
export const ECO_MAP: Record<string, string> = {
    // A - Flank Openings
    'A00': 'Polish Opening / Irregular',
    'A01': 'Larsen Opening',
    'A04': 'Reti Opening',
    'A10': 'English Opening',
    'A40': "Queen's Pawn Game",
    'A45': "Queen's Pawn Game",
    'A48': "King's Indian Attack",
    'A51': 'Budapest Gambit',
    'A80': 'Dutch Defense',

    // B - Semi-Open Games (excluding French)
    'B00': 'King\'s Pawn Opening',
    'B01': 'Scandinavian Defense',
    'B06': 'Robatsch (Modern) Defense',
    'B07': 'Pirc Defense',
    'B10': 'Caro-Kann Defense',
    'B12': 'Caro-Kann Defense (Advance/Other)',
    'B13': 'Caro-Kann Defense (Exchange)',
    'B15': 'Caro-Kann Defense',
    'B20': 'Sicilian Defense',
    'B21': 'Sicilian (Smith-Morra)',
    'B22': 'Sicilian (Alapin)',
    'B30': 'Sicilian Defense',
    'B50': 'Sicilian Defense',

    // C - Open Games & French Defense
    'C00': 'French Defense',
    'C01': 'French (Exchange)',
    'C02': 'French (Advance)',
    'C10': 'French Defense',
    'C20': 'King\'s Pawn Game',
    'C41': 'Philidor Defense',
    'C42': 'Petrov\'s Defense',
    'C44': 'King\'s Pawn Game',
    'C45': 'Scotch Game',
    'C46': 'Three Knights Game',
    'C47': 'Four Knights Game',
    'C50': 'Giuoco Piano',
    'C55': 'Two Knights Defense',
    'C60': 'Ruy Lopez',
    'C68': 'Ruy Lopez (Exchange)',
    'C80': 'Ruy Lopez (Open)',

    // D - Closed Games & Semi-Closed
    'D00': 'Queen\'s Pawn Game',
    'D02': 'Queen\'s Pawn Game',
    'D06': 'Queen\'s Gambit',
    'D10': 'Slav Defense',
    'D20': 'Queen\'s Gambit Accepted',
    'D30': 'Queen\'s Gambit Declined',
    'D31': 'Semi-Slav Defense',
    'D50': 'Queen\'s Gambit Declined',
    'D70': 'Neo-Grunfeld',
    'D80': 'Grunfeld Defense',

    // E - Indian Defenses
    'E00': 'Catalan Opening',
    'E10': 'Blumenfeld Gambit',
    'E11': 'Bogo-Indian Defense',
    'E12': 'Queen\'s Indian Defense',
    'E20': 'Nimzo-Indian Defense',
    'E60': 'King\'s Indian Defense',
    'E61': 'King\'s Indian Defense',
    'E90': 'King\'s Indian Defense',
};

/**
 * Gets a human-readable opening name from an ECO code or a full opening string.
 */
export function getOpeningName(opening: string | null | undefined): string {
    if (!opening) return 'Unknown Opening';

    // 1. Remove "ECO: " prefix if present
    let clean = opening.replace(/^ECO:\s*/i, '');

    // 2. If it contains a colon (Chess.com format "B12: Caro-Kann..."), take the name part
    if (clean.includes(':')) {
        return clean.split(':')[1].trim();
    }

    // 3. Extract pure ECO code (e.g., "B12")
    const ecoMatch = clean.match(/[A-E]\d{2}/);
    const ecoCode = ecoMatch ? ecoMatch[0] : null;

    // 4. If we have a mapping for the code, use it
    if (ecoCode && ECO_MAP[ecoCode]) {
        return ECO_MAP[ecoCode];
    }

    // 5. If it's just a code like "D00" but no mapping, it's still cleaner to return it than "ECO: D00"
    return clean;
}
