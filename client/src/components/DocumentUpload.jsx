import { useRef, useState } from 'react';
import { uploadDocument } from '../api/uploads.js';
import { apiErrorMessage } from '../lib/apiError.js';

export default function DocumentUpload({ label, required, value, format, onChange }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [filename, setFilename] = useState('');
  const [error, setError] = useState('');

  async function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const result = await uploadDocument(file);
      onChange({ publicId: result.publicId, format: result.format });
      setFilename(file.name);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-gray-700">
          {label} {required && <span className="text-red-500">*</span>}
        </span>
        {value && <span className="text-xs font-medium text-green-600">Uploaded</span>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        onChange={handleFile}
        className="mt-2 block w-full text-sm text-gray-500 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white hover:file:bg-gray-800"
      />
      {filename && <p className="mt-1 truncate text-xs text-gray-500">{filename}</p>}
      {uploading && <p className="mt-1 text-xs text-gray-500">Uploading...</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
