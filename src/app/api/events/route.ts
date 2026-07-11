/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from 'next/server';
import { getActiveEvents } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const events = getActiveEvents();
    return NextResponse.json({
      success: true,
      count: events.length,
      events
    });
  } catch (err: any) {
    console.error('Error fetching events from DB:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
