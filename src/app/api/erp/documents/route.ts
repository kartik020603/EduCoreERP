import { NextRequest, NextResponse } from 'next/server';
import { requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import { getR2StorageConfig } from '@/lib/storage/r2';

export async function GET(req: NextRequest) {
  const authRes = await requireTenantApiContext(req);
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const studentId = req.nextUrl.searchParams.get('studentId');
  const r2Config = getR2StorageConfig();

  try {
    const docs = await withTenantTransaction(ctx, async (client) => {
      if (studentId) {
        const res = await client.query(
          `SELECT id, institution_id, student_id, category, file_name, mime_type, size_bytes, upload_status, created_at
           FROM student_documents
           WHERE institution_id = $1 AND student_id = $2
           ORDER BY created_at DESC LIMIT 100`,
          [ctx.institutionId, studentId]
        );
        return res.rows;
      }
      const res = await client.query(
        `SELECT id, institution_id, student_id, category, file_name, mime_type, size_bytes, upload_status, created_at
         FROM student_documents
         WHERE institution_id = $1
         ORDER BY created_at DESC LIMIT 100`,
        [ctx.institutionId]
      );
      return res.rows;
    });

    return NextResponse.json({
      storageConfigured: r2Config.configured,
      missingR2Keys: r2Config.missingKeys,
      documents: docs,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to list documents.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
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
  const documentId = String(body.documentId || '').trim();
  const nextStatus = body.uploadStatus === 'VERIFIED' ? 'VERIFIED' : 'UPLOADED';

  try {
    const doc = await withTenantTransaction(ctx, async (client) => {
      const upd = await client.query(
        `UPDATE student_documents
         SET upload_status = $1
         WHERE institution_id = $2 AND id = $3
         RETURNING id, student_id, category, file_name, mime_type, size_bytes, upload_status`,
        [nextStatus, ctx.institutionId, documentId]
      );
      return upd.rows[0] || null;
    });
    if (!doc) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, document: doc });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not update document status.' },
      { status: 400 }
    );
  }
}
