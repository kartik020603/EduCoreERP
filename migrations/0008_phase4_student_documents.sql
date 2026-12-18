-- EduCore ERP Migration 0008: Phase 4 Private Document Storage Metadata (Cloudflare R2)
-- Documents are never exposed publicly; access requires server-verified membership + short-lived signed URLs.

CREATE TABLE IF NOT EXISTS student_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    student_id UUID NULL,
    category VARCHAR(40) NOT NULL CHECK (category IN ('STUDENT_PHOTO', 'MARKSHEET', 'TRANSFER_CERT', 'ID_PROOF', 'LOGO', 'NOTICE_ATTACHMENT')),
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    size_bytes INT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
    object_key TEXT NOT NULL UNIQUE,
    storage_provider VARCHAR(20) NOT NULL DEFAULT 'R2' CHECK (storage_provider IN ('R2', 'S3')),
    uploaded_by_user_id TEXT NULL REFERENCES "user"(id) ON DELETE SET NULL,
    upload_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (upload_status IN ('PENDING', 'UPLOADED', 'VERIFIED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_tenant_id UNIQUE (institution_id, id),
    CONSTRAINT fk_doc_tenant_student FOREIGN KEY (institution_id, student_id)
        REFERENCES students(institution_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_student_docs_tenant_student ON student_documents(institution_id, student_id, created_at DESC);

ALTER TABLE student_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_documents FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_student_docs_select ON student_documents;
CREATE POLICY rls_student_docs_select ON student_documents
    FOR SELECT
    USING (
        app_is_staff_member(institution_id)
        OR (student_id IS NOT NULL AND app_can_access_student(institution_id, student_id))
    );

DROP POLICY IF EXISTS rls_student_docs_insert ON student_documents;
CREATE POLICY rls_student_docs_insert ON student_documents
    FOR INSERT
    WITH CHECK (app_is_staff_member(institution_id));

DROP POLICY IF EXISTS rls_student_docs_update ON student_documents;
CREATE POLICY rls_student_docs_update ON student_documents
    FOR UPDATE
    USING (app_is_staff_member(institution_id))
    WITH CHECK (app_is_staff_member(institution_id));

DROP POLICY IF EXISTS rls_student_docs_delete ON student_documents;
CREATE POLICY rls_student_docs_delete ON student_documents
    FOR DELETE
    USING (app_is_staff_member(institution_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON student_documents TO educore_app;
