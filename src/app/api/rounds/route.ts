import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getSupabaseServer } from '@/lib/supabase-server';
import { computeRoundStats, getSgByCategoryForRound } from '@/lib/scoring';
import { getFIRForRound, getGIRForRound, getPuttsForRound } from '@/lib/round-stats';
import type { RoundState } from '@/lib/types';

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = getSupabaseServer();
    const { data, error } = await supabase
      .from('rounds')
      .select('id, created_at, total_score, total_sg, round_state, fir_count, gir_count, total_putts')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Supabase rounds GET error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rounds = (data ?? []).map((row) => ({
      date: row.created_at,
      totalScore: row.total_score,
      totalSG: row.total_sg,
      roundState: row.round_state as RoundState,
      fir_count: row.fir_count ?? undefined,
      gir_count: row.gir_count ?? undefined,
      total_putts: row.total_putts ?? undefined,
    }));

    return NextResponse.json(rounds);
  } catch (e) {
    console.error('Rounds API GET error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const roundState = (await request.json().catch(() => null)) as RoundState | null;
    if (!roundState || !Array.isArray(roundState.holes)) {
      return NextResponse.json({ error: 'That does not look like a round.' }, { status: 400 });
    }
    const { totalScore, totalSG, holesCompleted } = computeRoundStats(roundState);
    if (holesCompleted === 0) {
      return NextResponse.json(
        { error: 'Finish at least one hole before saving the round.' },
        { status: 400 }
      );
    }
    const fir = getFIRForRound(roundState);
    const gir = getGIRForRound(roundState);
    const totalPutts = getPuttsForRound(roundState);

    const sg = getSgByCategoryForRound(roundState);

    const supabase = getSupabaseServer();
    const row = {
      user_id: userId,
      total_score: totalScore,
      total_sg: totalSG,
      round_state: roundState,
      fir_count: fir.hit,
      gir_count: gir.hit,
      total_putts: totalPutts,
    };

    // The per-category columns come from an optional migration. Write them
    // when they exist; if that insert is refused, save the round without them
    // rather than lose it.
    let { error } = await supabase.from('rounds').insert({
      ...row,
      sg_ott: sg.Tee,
      sg_app: sg.Approach,
      sg_arg: sg['Short Game'],
      sg_putt: sg.Putting,
    });
    if (error) {
      ({ error } = await supabase.from('rounds').insert(row));
    }

    if (error) {
      console.error('Supabase rounds POST error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('Rounds API POST error:', e);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
