"use client";

import { useMotionStore } from "@/stores/motionStore";
import { PRESET_LIST } from "@/motion/presets";
import { usePartsStore } from "@/stores/partsStore";

export default function MotionPanel() {
  const { selectedMotion, isPlaying, speed, intensity,
          selectMotion, setPlaying, setSpeed, setIntensity } = useMotionStore();
  const { parts } = usePartsStore();
  const hasAnyPart = parts.some((p) => p.imageUrl);

  return (
    <div className="flex flex-col gap-5">
      {/* Preset grid */}
      <div>
        <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">모션 프리셋 Preset</p>
        <div className="grid grid-cols-2 gap-2">
          {PRESET_LIST.map((preset) => {
            const active = selectedMotion === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => selectMotion(active ? null : preset.id)}
                className={`flex flex-col items-center gap-1 py-3 rounded-xl border text-sm font-medium transition-all ${
                  active
                    ? "bg-violet-700 border-violet-500 text-white"
                    : "bg-gray-900 border-gray-700 text-gray-300 hover:border-violet-600 hover:text-white"
                }`}
              >
                <span className="text-xl">{preset.icon}</span>
                <span>{preset.label}</span>
                <span className="text-[10px] font-normal opacity-70">{preset.ko}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Play / Stop */}
      <div>
        <p className="text-xs text-gray-500 uppercase tracking-widest mb-3">재생 Playback</p>
        {!hasAnyPart ? (
          <p className="text-xs text-gray-600 italic">파츠 탭에서 파츠를 먼저 업로드하세요.</p>
        ) : !selectedMotion ? (
          <p className="text-xs text-gray-600 italic">위에서 모션을 선택하세요.</p>
        ) : (
          <button
            onClick={() => setPlaying(!isPlaying)}
            className={`w-full py-2.5 rounded-lg text-sm font-semibold transition-colors ${
              isPlaying
                ? "bg-red-600 hover:bg-red-500 text-white"
                : "bg-green-600 hover:bg-green-500 text-white"
            }`}
          >
            {isPlaying ? "■ 정지 Stop" : "▶ 재생 Play"}
          </button>
        )}
      </div>

      {/* Speed */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <p className="text-xs text-gray-500 uppercase tracking-widest">속도 Speed</p>
          <span className="text-xs text-violet-400 font-mono">{speed.toFixed(2)}x</span>
        </div>
        <input type="range" min={0.1} max={3} step={0.05} value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="w-full accent-violet-500" />
        <div className="flex justify-between text-xs text-gray-600 mt-1">
          <span>0.1x</span><span>1x</span><span>3x</span>
        </div>
      </div>

      {/* Intensity */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <p className="text-xs text-gray-500 uppercase tracking-widest">강도 Intensity</p>
          <span className="text-xs text-violet-400 font-mono">{intensity.toFixed(2)}x</span>
        </div>
        <input type="range" min={0.25} max={2} step={0.05} value={intensity}
          onChange={(e) => setIntensity(Number(e.target.value))}
          className="w-full accent-violet-500" />
        <div className="flex justify-between text-xs text-gray-600 mt-1">
          <span>미세 Subtle</span><span>보통 Normal</span><span>강렬 Extreme</span>
        </div>
      </div>

      {/* Status */}
      {selectedMotion && (
        <div className="rounded-lg bg-gray-900 border border-gray-800 p-3">
          <p className="text-xs text-gray-400">
            모션:{" "}
            <span className="text-violet-300 font-medium">
              {PRESET_LIST.find((p) => p.id === selectedMotion)?.label}
            </span>
          </p>
          <p className="text-xs text-gray-600 mt-1">
            상태: {isPlaying
              ? <span className="text-green-400">재생 중</span>
              : <span className="text-gray-500">정지</span>}
          </p>
        </div>
      )}
    </div>
  );
}
