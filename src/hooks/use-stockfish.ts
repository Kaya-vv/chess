'use client';

import { useState, useCallback, useEffect } from 'react';

// We assume stockfish.js is available in public/stockfish.js 
// or bundled. If not, we'll need to fetch it.
const STOCKFISH_URL = '/stockfish.js';

export function useStockfish() {
    const [engine, setEngine] = useState<Worker | null>(null);
    const [isReady, setIsReady] = useState(false);
    const [evaluating, setEvaluating] = useState(false);

    useEffect(() => {
        if (typeof window !== 'undefined' && window.Worker) {
            try {
                const worker = new Worker(STOCKFISH_URL);
                worker.onmessage = (e: MessageEvent) => {
                    if (e.data === 'uciok') setIsReady(true);
                };
                worker.postMessage('uci');
                worker.postMessage('isready');
                setEngine(worker);
                return () => worker.terminate();
            } catch (e) {
                console.error('Failed to load Stockfish worker:', e);
            }
        }
    }, []);

    const analyzePosition = useCallback((fen: string, depth = 12) => {
        return new Promise<{ score: number; isMate: boolean; bestMove: string }>((resolve) => {
            if (!engine || !isReady) return resolve({ score: 0, isMate: false, bestMove: '' });

            setEvaluating(true);
            let lastScore = 0;
            let isMate = false;

            const handleMessage = (e: MessageEvent) => {
                const line = e.data;

                // Parse score from info lines
                if (line.startsWith('info') && line.includes('score')) {
                    const cpMatch = line.match(/score cp (-?\d+)/);
                    const mateMatch = line.match(/score mate (-?\d+)/);

                    if (mateMatch) {
                        lastScore = parseInt(mateMatch[1]);
                        isMate = true;
                    } else if (cpMatch) {
                        lastScore = parseInt(cpMatch[1]);
                        isMate = false;
                    }
                }

                if (line.startsWith('bestmove')) {
                    const moveMatch = line.match(/bestmove (\S+)/);
                    engine.removeEventListener('message', handleMessage);
                    setEvaluating(false);
                    resolve({
                        score: lastScore,
                        isMate,
                        bestMove: moveMatch ? moveMatch[1] : ''
                    });
                }
            };

            engine.addEventListener('message', handleMessage);
            engine.postMessage(`position fen ${fen}`);
            engine.postMessage(`go depth ${depth}`);
        });
    }, [engine, isReady]);

    return { analyzePosition, isReady, evaluating };
}
