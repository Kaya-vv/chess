import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();

        // Build update data dynamically - only include fields that are present in the body
        const allowedFields = [
            'criticalMoment', 'lossReason', 'reflection', 'analyzed',
            'accuracy', 'blunders', 'mistakes', 'inaccuracies',
            'suggestedReflection', 'timeManagement', 'engineEval',
            'openingAccuracy', 'middlegameAccuracy', 'endgameAccuracy',
            'criticalMoments', 'clockData', 'blunderTypes',
        ];
        const data: Record<string, any> = {};
        for (const field of allowedFields) {
            if (body[field] !== undefined) {
                data[field] = body[field];
            }
        }

        const game = await prisma.rapidGame.update({
            where: { id },
            data,
        });

        return NextResponse.json(game);
    } catch (error) {
        console.error('Error updating rapid game:', error);
        return NextResponse.json(
            { error: 'Failed to update game' },
            { status: 500 }
        );
    }
}
