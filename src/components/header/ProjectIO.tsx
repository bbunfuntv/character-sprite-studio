"use client";

import { useRef, useState } from "react";
import { saveProject, loadProject } from "@/utils/projectIO";

export default function ProjectIO() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try { await saveProject(); }
    catch { alert("저장에 실패했습니다."); }
    finally { setSaving(false); }
  };

  return (
    <div className="flex items-center gap-2 ml-auto">
      <button
        onClick={handleSave}
        disabled={saving}
        className="px-3 py-1.5 rounded-md text-xs font-medium bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white disabled:opacity-50 transition-colors"
      >
        {saving ? "저장 중..." : "💾 저장 Save"}
      </button>
      <button
        onClick={() => fileRef.current?.click()}
        className="px-3 py-1.5 rounded-md text-xs font-medium bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white transition-colors"
      >
        📂 불러오기 Load
      </button>
      <input
        ref={fileRef}
        type="file"
        accept=".json,.sdstudio.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) { loadProject(f); e.target.value = ""; }
        }}
      />
    </div>
  );
}
