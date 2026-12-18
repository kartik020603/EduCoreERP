import { NextRequest, NextResponse } from 'next/server';
import { requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { addTimetableSlotServer } from '@/lib/phase3/service';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const authRes = await requireTenantApiContext(req, {
    requestedInstitutionId: (body.institutionId as string | undefined) ?? undefined,
    allowedRoles: STAFF_ROLES,
  });
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const action = String(body.action || '');

  try {
    const result = await withTenantTransaction(ctx, async (client) => {
      const instRes = await client.query(`SELECT academic_session FROM institutions WHERE id = $1`, [
        ctx.institutionId,
      ]);
      const sessionName =
        (typeof body.sessionName === 'string' && body.sessionName.trim()) ||
        String(instRes.rows[0]?.academic_session || '2026-2027');

      switch (action) {
        case 'ADD_PERIOD': {
          const pRes = await client.query(
            `INSERT INTO timetable_periods (institution_id, session_name, period_number, name, time_range, is_break)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
            [
              ctx.institutionId,
              sessionName,
              Math.max(1, Math.trunc(Number(body.periodNumber || 1))),
              String(body.name || 'Period').trim(),
              String(body.timeRange || '').trim(),
              Boolean(body.isBreak),
            ]
          );
          return { statusCode: 201, data: { period: pRes.rows[0] } };
        }

        case 'UPDATE_PERIOD': {
          const pRes = await client.query(
            `UPDATE timetable_periods
             SET period_number = $1, name = $2, time_range = $3, is_break = $4, updated_at = NOW()
             WHERE institution_id = $5 AND id = $6 RETURNING *`,
            [
              Math.max(1, Math.trunc(Number(body.periodNumber || 1))),
              String(body.name || '').trim(),
              String(body.timeRange || '').trim(),
              Boolean(body.isBreak),
              ctx.institutionId,
              String(body.periodId),
            ]
          );
          return { statusCode: 200, data: { period: pRes.rows[0] } };
        }

        case 'DELETE_PERIOD': {
          await client.query(`DELETE FROM timetable_periods WHERE institution_id = $1 AND id = $2`, [
            ctx.institutionId,
            String(body.periodId),
          ]);
          return { statusCode: 200, data: { deleted: true } };
        }

        case 'ADD_SLOT': {
          const slotRes = await addTimetableSlotServer(client, {
            institutionId: ctx.institutionId,
            sessionName,
            className: String(body.className || ''),
            sectionName: typeof body.sectionName === 'string' ? body.sectionName : '',
            dayOfWeek: String(body.dayOfWeek || 'MONDAY'),
            periodNumber: Math.max(1, Math.trunc(Number(body.periodNumber || 1))),
            timeRange: String(body.timeRange || ''),
            subject: String(body.subject || ''),
            teacherName: String(body.teacherName || ''),
            roomNumber: String(body.roomNumber || ''),
            isBreak: Boolean(body.isBreak),
          });
          if (!slotRes.ok) {
            return {
              statusCode: 409,
              data: { success: false, conflictError: slotRes.conflictError, error: slotRes.conflictError },
            };
          }
          return { statusCode: 201, data: { success: true, slot: slotRes.slot } };
        }

        case 'DELETE_SLOT': {
          await client.query(`DELETE FROM timetable_entries WHERE institution_id = $1 AND id = $2`, [
            ctx.institutionId,
            String(body.slotId),
          ]);
          return { statusCode: 200, data: { deleted: true } };
        }

        default:
          throw new Error(`Unsupported timetable action: ${action}`);
      }
    });

    return NextResponse.json(result.data, { status: result.statusCode });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Timetable operation failed.';
    const status = msg.includes('duplicate key') || msg.includes('unique') ? 409 : 400;
    return NextResponse.json({ error: msg, conflictError: msg }, { status });
  }
}
