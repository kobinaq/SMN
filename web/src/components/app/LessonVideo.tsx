"use client";

import { useState, useSyncExternalStore } from "react";
import { PlayCircle } from "@/components/ui/icons";
import { Button } from "@/components/ui/Button";
import {
  type DataSaverChoice,
  readDataSaverChoice,
  resolveDataSaver,
  subscribeDataSaver,
  writeDataSaverChoice,
} from "@/lib/data-saver";

/**
 * Lesson video with a data saver. With the saver on, nothing streams until
 * the learner taps "Load video"; the transcript is offered as the light option.
 */
export function LessonVideo({
  title,
  embedUrl,
  durationMinutes,
  hasTranscript,
  initialChoice,
  saveDataHint,
}: {
  title: string;
  embedUrl: string;
  durationMinutes: number;
  hasTranscript: boolean;
  initialChoice: DataSaverChoice;
  saveDataHint: boolean;
}) {
  const choice = useSyncExternalStore(subscribeDataSaver, readDataSaverChoice, () => initialChoice);
  const saver = resolveDataSaver(choice, saveDataHint);
  const [loaded, setLoaded] = useState(false);
  const showVideo = !saver || loaded;

  return (
    <section aria-label="Lesson video" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-3">
          {saver ? "Data saver is on. Videos load only when you tap." : "Data saver is off. Videos load with the page."}
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={saver}
          onClick={() => {
            // Turning the saver back on stops a video that was loaded by hand.
            if (!saver) setLoaded(false);
            writeDataSaverChoice(saver ? "off" : "on");
          }}
          className="inline-flex min-h-11 items-center gap-3 rounded-full border border-edge bg-inset px-4 text-sm text-text-1 transition-colors hover:border-edge-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span
            aria-hidden
            className={`relative h-5 w-9 rounded-full transition-colors ${saver ? "bg-ai" : "bg-edge-strong"}`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-[left] ${saver ? "left-[18px]" : "left-0.5"}`}
            />
          </span>
          Data saver
        </button>
      </div>

      {showVideo ? (
        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-edge-subtle bg-black shadow-[var(--shadow-1)]">
          <iframe
            title={title}
            src={embedUrl}
            loading="lazy"
            className="aspect-video w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-[var(--radius-lg)] border border-edge-subtle bg-inset px-6 text-center">
          <PlayCircle className="h-9 w-9 text-accent" aria-hidden />
          <div>
            <p className="font-display text-lg text-text-1">Video held back to save data</p>
            <p className="mt-1 text-sm text-text-3">
              {durationMinutes > 0 ? `About ${durationMinutes} minutes, streamed from YouTube. ` : "Streamed from YouTube. "}
              {hasTranscript ? "The transcript below uses almost no data." : null}
            </p>
          </div>
          <div className="btn-row-mobile flex flex-wrap justify-center gap-3">
            <Button type="button" onClick={() => setLoaded(true)}>
              <PlayCircle className="h-4 w-4" aria-hidden />
              Load video
            </Button>
            {hasTranscript ? (
              <Button
                href="#transcript"
                variant="secondary"
                onClick={() => document.getElementById("transcript")?.setAttribute("open", "")}
              >
                Read the transcript
              </Button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
