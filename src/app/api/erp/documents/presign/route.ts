import { NextRequest, NextResponse } from 'next/server';
import { requireTenantApiContext, STAFF_ROLES } from '@/lib/phase2/apiAuth';
import { withTenantTransaction } from '@/lib/tenant/context';
import {
  buildTenantObjectKey,
  createPresignedR2Url,
  getR2StorageConfig,
  validateDocumentRequest,
} from '@/lib/storage/r2';

/**
 * GET /api/erp/documents/presign?documentId=...
 * Issues a short-lived (300s) signed GET URL strictly after verifying RLS ownership.
 */
export async function GET(req: NextRequest) {
  const authRes = await requireTenantApiContext(req);
  if (!authRes.ok) return authRes.response;

  const { ctx } = authRes;
  const documentId = req.nextUrl.searchParams.get('documentId')?.trim();
  if (!documentId) {
    return NextResponse.json({ error: 'documentId is required.' }, { status: 400 });
  }

  const r2Config = getR2StorageConfig();
  if (!r2Config.configured) {
    return NextResponse.json(
      {
        error: 'Cloudflare R2 credentials are not configured yet.',
        missingKeys: r2Config.missingKeys,
      },
      { status: 503 }
    );
  }

  try {
    const doc = await withTenantTransaction(ctx, async (client) => {
      const res = await client.query(
        `SELECT id, object_key, file_name, mime_type
         FROM student_documents
         WHERE institution_id = $1 AND id = $2
         LIMIT 1`,
        [ctx.institutionId, documentId]
      );
      return res.rows[0] || null;
    });

    if (!doc) {
      return NextResponse.json(
        { error: 'Document not found or access denied by RLS.' },
        { status: 404 }
      );
    }

    const signedGetUrl = createPresignedR2Url({
      config: r2Config,
      method: 'GET',
      objectKey: String(doc.object_key),
      expiresSeconds: 300,
    });

    return NextResponse.json({
      signedUrl: signedGetUrl,
      expiresInSeconds: 300,
      fileName: doc.file_name,
      mimeType: doc.mime_type,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to sign download URL.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/erp/documents/presign
 * Validates MIME/size, verifies target student belongs to tenant under RLS,
 * creates metadata record, and returns short-lived signed PUT URL for Cloudflare R2.
 */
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
  const fileName = String(body.fileName || '').trim();
  const mimeType = String(body.mimeType || '').trim();
  const sizeBytes = Number(body.sizeBytes || 0);
  const category = String(body.category || 'ID_PROOF').trim().toUpperCase();
  const studentId = typeof body.studentId === 'string' && body.studentId.trim() ? body.studentId.trim() : null;

  const check = validateDocumentRequest({ fileName, mimeType, sizeBytes });
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const r2Config = getR2StorageConfig();
  if (!r2Config.configured) {
    return NextResponse.json(
      {
        error: 'Cloudflare R2 credentials are not configured yet.',
        missingKeys: r2Config.missingKeys,
      },
      { status: 503 }
    );
  }

  const objectKey = buildTenantObjectKey({
    institutionId: ctx.institutionId,
    category,
    studentId,
    fileName,
  });

  try {
    const doc = await withTenantTransaction(ctx, async (client) => {
      if (studentId) {
        const stuCheck = await client.query(
          `SELECT id FROM students WHERE institution_id = $1 AND id = $2 LIMIT 1`,
          [ctx.institutionId, studentId]
        );
        if (!stuCheck.rows[0]) {
          throw new Error('Target student not found in your institution.');
        }
      }

      const ins = await client.query(
        `INSERT INTO student_documents (
           institution_id, student_id, category, file_name, mime_type,
           size_bytes, object_key, storage_provider, uploaded_by_user_id, upload_status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'R2', $8, 'PENDING')
         RETURNING id, institution_id, student_id, category, file_name, mime_type, size_bytes, upload_status, created_at`,
        [
          ctx.institutionId,
          studentId,
          category,
          fileName,
          mimeType,
          Math.trunc(sizeBytes),
          objectKey,
          ctx.userId,
        ]
      );

      await client.query(
        `INSERT INTO audit_logs (institution_id, actor_user_id, action, entity_name, entity_id, details)
         VALUES ($1, $2, 'DOCUMENT_PRESIGN_UPLOAD', 'student_documents', $3, $4::JSONB)`,
        [
          ctx.institutionId,
          ctx.userId,
          String(ins.rows[0].id),
          JSON.stringify({ category, mimeType, sizeBytes }),
        ]
      );

      return ins.rows[0];
    });

    const signedUploadUrl = createPresignedR2Url({
      config: r2Config,
      method: 'PUT',
      objectKey,
      expiresSeconds: 300,
    });

    return NextResponse.json(
      {
        document: doc,
        signedUploadUrl,
        expiresInSeconds: 300,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to issue signed upload URL.' },
      { status: 400 }
    );
  }
}
