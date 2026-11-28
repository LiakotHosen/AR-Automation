"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getAppState, saveAppState } from "@/lib/store";
import { deleteMediaBlob, getMediaBlob, saveMediaBlob } from "@/lib/mediaBlobDb";
import { MediaFile } from "@/lib/supabase";
import {
  Upload,
  FolderPlus,
  Search,
  HardDrive,
  Film,
  Image as ImageIcon,
  Trash2,
  Play,
  Scissors,
  Check,
  Sparkles,
} from "lucide-react";

export default function MediaPage() {
  const [state, setState] = useState(getAppState());
  const [activeFolder, setActiveFolder] = useState<string>("all");
  const [folders, setFolders] = useState<string[]>(["Viral Reels", "Motivation"]);
  const [newFolderName, setNewFolderName] = useState("");
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [search, setSearch] = useState("");
  const [addLogo, setAddLogo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    const hydrateBlobs = async () => {
      const s = getAppState();
      let changed = false;
      const hydrated = await Promise.all(
        s.mediaFiles.map(async (m) => {
          const blob = await getMediaBlob(m.id);
          if (blob) {
            changed = true;
            return { ...m, url: URL.createObjectURL(blob) };
          }
          return m;
        })
      );
      if (!cancelled) {
        setState(changed ? { ...s, mediaFiles: hydrated } : s);
      }
    };
    void hydrateBlobs();
    const update = () => {
      void hydrateBlobs();
    };
    window.addEventListener("app_state_updated", update);
    return () => {
      cancelled = true;
      window.removeEventListener("app_state_updated", update);
    };
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const currentState = getAppState();
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const id = "media_" + Date.now() + "_" + i;
      await saveMediaBlob(id, file);
      const newFile: MediaFile = {
        id,
        name: file.name,
        storage_path: `uploads/${file.name}`,
        url: URL.createObjectURL(file),
        size: file.size,
        mime_type: file.type || "video/mp4",
        duration: 35.4,
        created_at: new Date().toLocaleDateString(),
      };
      currentState.mediaFiles.unshift(newFile);
      currentState.profile.storage_used += file.size;
    }
    saveAppState(currentState);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDeleteMedia = async (id: string, size: number) => {
    await deleteMediaBlob(id);
    const currentState = getAppState();
    currentState.mediaFiles = currentState.mediaFiles.filter((m) => m.id !== id);
    currentState.profile.storage_used = Math.max(0, currentState.profile.storage_used - size);
    saveAppState(currentState);
  };

  const filteredMedia = state.mediaFiles.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase())
  );

  const storageUsedMB = (state.profile.storage_used / (1024 * 1024)).toFixed(1);
  const storageLimitGB = (state.profile.storage_limit / (1024 * 1024 * 1024)).toFixed(2);
  const storagePercent = Math.min(100, (state.profile.storage_used / state.profile.storage_limit) * 100);

  return (
    <DashboardLayout>
      <div className="space-y-8 max-w-6xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">Media Library</h1>
            <p className="text-xs text-neutral-400 mt-1">
              Organize videos and photos by page. Files are removed automatically after posting to free your space.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              multiple
              accept="video/*,image/*"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-xs shadow-glow-sm transition flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              Upload media
            </button>
          </div>
        </div>

        {/* Storage Bar Card */}
        <div className="p-5 rounded-2xl bg-[#150f14] border border-white/5 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <div className="flex items-center gap-2 text-white">
              <HardDrive className="w-4 h-4 text-rose-400" />
              <span>Storage</span>
            </div>
            <span className="text-neutral-400 font-mono text-[11px]">
              {storageUsedMB} MB / {storageLimitGB} GB used • {(10 - Number(storageUsedMB)/1024).toFixed(2)} GB available
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.max(1, storagePercent)}%` }}
            ></div>
          </div>
        </div>

        {/* Logo Watermark Bar */}
        <div className="p-4 rounded-xl bg-[#150f14] border border-white/5 flex items-center justify-between text-xs">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={addLogo}
              onChange={(e) => setAddLogo(e.target.checked)}
              className="rounded accent-rose-500"
            />
            <span className="text-neutral-200 font-medium">Add my logo on videos</span>
          </label>
          <button
            onClick={() => alert("Logo branding: Upload your brand watermark PNG in Settings & API Keys.")}
            className="text-xs text-rose-400 hover:underline font-semibold"
          >
            Logo settings
          </button>
        </div>

        {/* Folder Tabs & Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveFolder("all")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
                activeFolder === "all"
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  : "bg-white/[0.04] text-neutral-400 hover:text-white"
              }`}
            >
              All videos ({state.mediaFiles.length})
            </button>
            <button
              onClick={() => setActiveFolder("none")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
                activeFolder === "none"
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  : "bg-white/[0.04] text-neutral-400 hover:text-white"
              }`}
            >
              No folder
            </button>
            {folders.map((f) => (
              <button
                key={f}
                onClick={() => setActiveFolder(f)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition ${
                  activeFolder === f
                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                    : "bg-white/[0.04] text-neutral-400 hover:text-white"
                }`}
              >
                {f}
              </button>
            ))}
            <button
              onClick={() => setShowFolderModal(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.02] border border-dashed border-white/10 text-neutral-400 hover:text-white transition flex items-center gap-1.5"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              New folder
            </button>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search videos..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-rose-500 transition"
            />
          </div>
        </div>

        {/* Media Grid */}
        {filteredMedia.length === 0 ? (
          <div className="p-16 rounded-2xl bg-[#150f14] border border-white/5 text-center flex flex-col items-center">
            <Film className="w-12 h-12 text-neutral-600 mb-3" />
            <p className="text-sm font-semibold text-neutral-300">No media yet</p>
            <p className="text-xs text-neutral-500 mt-1 mb-6">Upload videos or photos to get started.</p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white font-medium text-xs transition"
            >
              Upload your first video
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {filteredMedia.map((media) => (
              <div
                key={media.id}
                className="group rounded-xl bg-[#150f14] border border-white/5 overflow-hidden hover:border-rose-500/40 transition flex flex-col justify-between"
              >
                <div className="relative aspect-video bg-black/60 flex items-center justify-center overflow-hidden">
                  {media.mime_type.startsWith("video") ? (
                    <video src={media.url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={media.url} alt={media.name} className="w-full h-full object-cover" />
                  )}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                    <Link
                      href="/app/video-editor"
                      className="p-2 rounded-lg bg-rose-600 text-white text-xs font-semibold flex items-center gap-1 shadow-md hover:bg-rose-700 transition"
                      title="Open in AI Video Editor"
                    >
                      <Scissors className="w-3.5 h-3.5" /> Edit
                    </Link>
                  </div>
                  {media.duration && (
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono bg-black/80 text-white">
                      {media.duration.toFixed(0)}s
                    </span>
                  )}
                </div>

                <div className="p-3">
                  <p className="text-xs font-semibold text-white truncate" title={media.name}>
                    {media.name}
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-neutral-400 mt-2">
                    <span>{(media.size / (1024 * 1024)).toFixed(1)} MB</span>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/app/queue?mediaId=${encodeURIComponent(media.id)}`}
                        className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 hover:bg-blue-500/25 font-semibold transition"
                        title="Post to Facebook"
                      >
                        FB
                      </Link>
                      <Link
                        href={`/app/youtube?mediaId=${encodeURIComponent(media.id)}`}
                        className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 font-semibold transition"
                        title="Upload to YouTube"
                      >
                        YT
                      </Link>
                      <button
                        onClick={() => handleDeleteMedia(media.id, media.size)}
                        className="p-1 hover:text-rose-400 transition"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* New Folder Modal */}
        {showFolderModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm p-6 rounded-2xl bg-[#150f14] border border-white/10 shadow-2xl">
              <h3 className="text-sm font-bold text-white mb-2">Create New Media Folder</h3>
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name (e.g. Daily Reels)"
                className="w-full p-2.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-rose-500 mb-4"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowFolderModal(false)}
                  className="px-4 py-2 rounded-lg text-xs text-neutral-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (newFolderName.trim()) {
                      setFolders([...folders, newFolderName.trim()]);
                      setNewFolderName("");
                      setShowFolderModal(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium"
                >
                  Create
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
