"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useSoundSettings } from "@/lib/sound";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { useLanguage } from "@/components/shared/LanguageProvider";

export function SoundSettingsCard() {
  const { enabled, volume, setEnabled, setVolume, playPreview } =
    useSoundSettings();
  const { t, tr } = useLanguage();

  const volumePct = Math.round(volume * 100);

  return (
    <section
      aria-label="Sound Settings"
      className="rounded-[20px] border border-border-gray bg-pure-white p-5 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`w-10 h-10 rounded-[12px] border flex items-center justify-center shrink-0 transition-colors ${
              enabled
                ? "bg-primary-soft border-primary-indigo/20 text-primary-indigo"
                : "bg-light-gray border-border-gray text-subtle-ink"
            }`}
          >
            {enabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5" />
            )}
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-headline font-extrabold text-base text-deep-charcoal">
              {t.settings.soundTitle}
            </h2>
            <InfoTooltip
              label={t.settings.soundTitle}
              text={tr(
                "Aktifkan efek suara interaksi dan sesuaikan tingkat volumenya.",
                "Enable interaction sound effects and adjust their volume."
              )}
            />
          </div>
        </div>

        {/* Accessible Toggle Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Aktifkan atau nonaktifkan sound effects"
          onClick={() => {
            const next = !enabled;
            setEnabled(next);
            if (next) {
              playPreview();
            }
          }}
          className={`relative w-12 h-7 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary-indigo/40 ${
            enabled ? "bg-primary-indigo" : "bg-border-gray"
          }`}
        >
          <span
            className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-pure-white shadow-sm transition-transform duration-200 ${
              enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {/* Volume Slider + Test Sound */}
      <div
        className={`flex flex-col gap-2.5 pt-3 border-t border-border-gray transition-opacity ${
          enabled ? "opacity-100" : "opacity-45 pointer-events-none"
        }`}
      >
        <div className="flex items-center justify-between text-xs">
          <label
            htmlFor="scrolio-sound-volume"
            className="font-headline font-bold text-deep-charcoal"
          >
            Volume
          </label>
          <span className="font-mono font-semibold text-primary-indigo tabular-nums">
            {volumePct}%
          </span>
        </div>

        <div className="flex items-center gap-3">
          <input
            id="scrolio-sound-volume"
            type="range"
            min={0}
            max={100}
            step={5}
            disabled={!enabled}
            value={volumePct}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            className="flex-1 h-2 rounded-full appearance-none bg-light-gray accent-primary-indigo cursor-pointer"
          />

          <button
            type="button"
            disabled={!enabled || volumePct === 0}
            onClick={playPreview}
            className="px-3 py-1.5 rounded-[10px] border border-border-gray bg-warm-cream hover:bg-primary-soft hover:text-primary-indigo font-headline font-bold text-xs text-deep-charcoal transition-colors shrink-0 disabled:opacity-50"
          >
            {t.settings.testSound}
          </button>
        </div>
      </div>
    </section>
  );
}
