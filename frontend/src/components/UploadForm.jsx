import { useEffect, useRef, useState } from "react";

function UploadForm({ onSubmit, loading }) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  const onFileSelected = (file) => {
    if (!file) {
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedFile) {
      return;
    }
    onSubmit(selectedFile);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] || null;
    onFileSelected(file);
  };

  const isImage = selectedFile?.type.startsWith("image/");
  const isVideo = selectedFile?.type.startsWith("video/");

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-slate-200 bg-white/80 p-6 shadow-xl shadow-slate-200/40 backdrop-blur md:p-7">
      <input
        ref={inputRef}
        id="media-file"
        type="file"
        accept="video/*,image/*"
        onChange={(event) => onFileSelected(event.target.files?.[0] || null)}
        className="hidden"
      />

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
          isDragging ? "border-sky-500 bg-sky-50" : "border-slate-300 bg-slate-50"
        }`}
      >
        <p className="text-sm font-medium text-slate-800">Drag and drop image/video here</p>
        <p className="mt-1 text-xs text-slate-500">or</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-3 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
        >
          Browse Files
        </button>
      </div>

      {selectedFile && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="truncate text-sm font-medium text-slate-700">{selectedFile.name}</p>
            <p className="text-xs text-slate-500">{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</p>
          </div>

          {previewUrl && isImage && (
            <img src={previewUrl} alt="Uploaded preview" className="h-52 w-full rounded-xl object-cover" />
          )}
          {previewUrl && isVideo && (
            <video src={previewUrl} controls className="h-52 w-full rounded-xl bg-black object-cover" />
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !selectedFile}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
        {loading ? "Detecting..." : "Detect Deepfake"}
      </button>
    </form>
  );
}

export default UploadForm;
