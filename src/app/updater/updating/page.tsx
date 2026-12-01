"use client";

import Icon from "@/assets/Icon.png";
import ProgressBar from "@/components/ProgressBar";
import { formatEtaSmart } from "@/lib/util";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import Image from "next/image";
import prettyBytes from "pretty-bytes";
import { useEffect, useRef, useState } from "react";

export default function UpdatingPage() {
  const [started, setStarted] = useState<boolean>(false);
  const [finishing, setFinishing] = useState<boolean>(false);
  const [done, setDone] = useState<boolean>(false);

  const [downloadedBytes, setDownloadedBytes] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number>(0);
  const [etaSeconds, setEtaSeconds] = useState<number>(0);
  const [speedBytes, setSpeedBytes] = useState<number>(0);

  const progressTrackerRef = useRef<{
    lastTimeMs: number | null;
    lastDownloaded: number;
    smoothedSpeed: number;
  }>({
    lastTimeMs: null,
    lastDownloaded: 0,
    smoothedSpeed: 0,
  });

  useEffect(() => {
    let cancelled = false;
    const unlisteners: (() => void)[] = [];

    progressTrackerRef.current = {
      lastTimeMs: null,
      lastDownloaded: 0,
      smoothedSpeed: 0,
    };

    const setupListeners = async () => {
      const addListener = async <T,>(
        eventName: string,
        handler: (payload: T) => void,
      ) => {
        const unlisten = await listen<T>(eventName, (event) => {
          if (!cancelled) {
            handler(event.payload);
          }
        });
        if (cancelled) {
          unlisten();
        } else {
          unlisteners.push(unlisten);
        }
      };

      await addListener<string>("update-starting", () => {
        setStarted(true);
        setDownloadedBytes(0);
        setTotalBytes(0);
        setSpeedBytes(0);
        setEtaSeconds(0);
        progressTrackerRef.current = {
          lastTimeMs: performance.now(),
          lastDownloaded: 0,
          smoothedSpeed: 0,
        };
      });

      await addListener<string>("update-progress", (payload) => {
        const [totalStr, downloadedStr] = payload.split(":");
        const total = Number(totalStr);
        const downloaded = Number(downloadedStr);

        if (Number.isNaN(total) || Number.isNaN(downloaded)) {
          return;
        }

        const now = performance.now();
        const tracker = progressTrackerRef.current;

        setTotalBytes(total);
        setDownloadedBytes(downloaded);

        if (
          tracker.lastTimeMs === null ||
          downloaded < tracker.lastDownloaded
        ) {
          tracker.lastTimeMs = now;
          tracker.lastDownloaded = downloaded;
          return;
        }

        const elapsedSeconds = (now - tracker.lastTimeMs) / 1000;
        const deltaBytes = downloaded - tracker.lastDownloaded;

        if (elapsedSeconds >= 0.01 && deltaBytes >= 0) {
          const instantaneousSpeed = deltaBytes / elapsedSeconds;
          const nextSpeed =
            tracker.smoothedSpeed > 0
              ? 0.25 * instantaneousSpeed + (1 - 0.25) * tracker.smoothedSpeed
              : instantaneousSpeed;

          tracker.smoothedSpeed = nextSpeed;
          tracker.lastTimeMs = now;
          tracker.lastDownloaded = downloaded;

          setSpeedBytes(nextSpeed);

          const remainingBytes = Math.max(total - downloaded, 0);
          if (total > 0 && remainingBytes === 0) {
            setEtaSeconds(0);
          } else if (nextSpeed > 1) {
            setEtaSeconds(Math.ceil(remainingBytes / nextSpeed));
          }
        }
      });

      await addListener<string>("update-finishing", () => {
        setFinishing(true);
        setEtaSeconds(0);
      });

      await addListener<string>("update-done", () => {
        setDone(true);
        setEtaSeconds(0);
      });

      if (!cancelled) {
        await invoke("updater_approve_update");
      }
    };

    setupListeners();

    return () => {
      cancelled = true;
      unlisteners.forEach((unlisten) => unlisten());
    };
  }, []);

  const progressPercent =
    totalBytes > 0
      ? Math.min(Math.max((downloadedBytes / totalBytes) * 100, 0), 100)
      : 0;

  return (
    <div className="w-screen h-screen flex flex-col items-center">
      <Image
        src={Icon}
        width={128}
        height={128}
        alt=""
        draggable={false}
        className="mt-2"
      />
      <div className="flex flex-col items-center justify-center w-screen h-full">
        <p className="text-center text-xl mb-2">Updating...</p>
        {started &&
          (finishing ? (
            <p className="text-center text-lg">
              Done! {done ? "Restarting now!" : "Finishing up..."}
            </p>
          ) : (
            <div className="flex flex-col gap-1 w-full text-center items-center">
              <div>
                <p>
                  Downloaded{" "}
                  {prettyBytes(downloadedBytes, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}{" "}
                  of{" "}
                  {prettyBytes(totalBytes, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}{" "}
                </p>
                <p>
                  (ETA: {formatEtaSmart(etaSeconds)} &bull; Speed:{" "}
                  {prettyBytes(speedBytes, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                  /s)
                </p>
              </div>
              <ProgressBar progress={progressPercent} className="w-[80vw]" />
            </div>
          ))}
      </div>
    </div>
  );
}
