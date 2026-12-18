'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { FileText, UploadCloud, ExternalLink, ShieldAlert } from 'lucide-react';

interface StudentDocumentMeta {
  id: string;
  category: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  upload_status: string;
  created_at: string;
}

export const StudentDocumentsVault: React.FC<{
  institutionId: string;
  studentId: string;
}> = ({ institutionId, studentId }) => {
  const [docs, setDocs] = useState<StudentDocumentMeta[]>([]);
  const [storageConfigured, setStorageConfigured] = useState<boolean>(true);
  const [missingKeys, setMissingKeys] = useState<string[]>([]);
  const [category, setCategory] = useState<string>('ID_PROOF');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);

  const loadDocuments = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/erp/documents?institutionId=${encodeURIComponent(institutionId)}&studentId=${encodeURIComponent(studentId)}`,
        { credentials: 'include', cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      setDocs(Array.isArray(data.documents) ? data.documents : []);
      setStorageConfigured(Boolean(data.storageConfigured));
      setMissingKeys(Array.isArray(data.missingR2Keys) ? data.missingR2Keys : []);
    } catch {
      // Ignore transient load error
    }
  }, [institutionId, studentId]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('');
    setIsUploading(true);

    try {
      const presignRes = await fetch('/api/erp/documents/presign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId,
          studentId,
          category,
          fileName: file.name,
          mimeType: file.type || 'application/pdf',
          sizeBytes: file.size,
        }),
      });
      const presignData = await presignRes.json();
      if (!presignRes.ok) {
        setStatusMsg(presignData.error || 'Could not initiate private upload.');
        return;
      }

      const putRes = await fetch(presignData.signedUploadUrl, {
        method: 'PUT',
        headers: { 'content-type': file.type || 'application/octet-stream' },
        body: file,
      });
      if (!putRes.ok) {
        setStatusMsg('Direct upload to Cloudflare R2 failed.');
        return;
      }

      await fetch('/api/erp/documents', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          institutionId,
          documentId: presignData.document.id,
          uploadStatus: 'UPLOADED',
        }),
      });

      setStatusMsg(`Uploaded ${file.name} securely.`);
      await loadDocuments();
    } catch {
      setStatusMsg('Network error during private upload.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleOpenSigned = async (docId: string) => {
    setStatusMsg('');
    const res = await fetch(
      `/api/erp/documents/presign?institutionId=${encodeURIComponent(institutionId)}&documentId=${encodeURIComponent(docId)}`,
      { credentials: 'include' }
    );
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.error || 'Unable to generate signed download link.');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="pt-4 border-t border-slate-100 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-slate-800 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-blue-700" />
          <span>Private Documents (R2 Vault)</span>
        </span>
        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-2 py-1 text-[11px] border border-slate-200 rounded bg-slate-50 text-slate-700"
          >
            <option value="ID_PROOF">ID Proof</option>
            <option value="TRANSFER_CERT">Transfer Certificate</option>
            <option value="MARKSHEET">Marksheet</option>
            <option value="STUDENT_PHOTO">Photo</option>
          </select>
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100 cursor-pointer text-[11px]">
            <UploadCloud className="w-3.5 h-3.5" />
            <span>{isUploading ? 'Uploading...' : 'Upload'}</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={handleFileChange}
              disabled={isUploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {!storageConfigured && (
        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-start gap-2">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Cloudflare R2 keys pending ({missingKeys.join(', ')}). Private signed upload/download activates automatically once configured in environment variables.
          </span>
        </div>
      )}

      {statusMsg && (
        <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
          {statusMsg}
        </p>
      )}

      {docs.length === 0 ? (
        <p className="text-[11px] text-slate-400">No private documents uploaded yet.</p>
      ) : (
        <div className="space-y-1.5">
          {docs.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
            >
              <div className="truncate pr-2">
                <span className="font-semibold text-slate-800">{d.file_name}</span>
                <span className="ml-2 text-slate-500">
                  {d.category} • {Math.ceil(d.size_bytes / 1024)} KB • {d.upload_status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleOpenSigned(d.id)}
                className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline shrink-0"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
