"use client";

import Icon from "@/assets/Icon.png";
import { verifySignature } from "@/lib/util";
import { app } from "@tauri-apps/api";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { message } from "@tauri-apps/plugin-dialog";
import { fetch } from "@tauri-apps/plugin-http";
import { arch, platform } from "@tauri-apps/plugin-os";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function decodeBase64UrlUtf8(base64Url: string) {
  let base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4;
  if (pad) {
    base64 += "=".repeat(4 - pad);
  }

  const binaryString = atob(base64);
  const bytes = Uint8Array.from(binaryString, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function AskUpdateContent() {
  const [version, setVersion] = useState<string>("n/a");
  const [availableVersion, setAvailableVersion] = useState<string>("n/a");
  const [changelog, setChangelog] = useState<string>("No changelog provided");
  const [loading, setLoading] = useState<boolean>(false);
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    (async () => {
      setVersion(await app.getVersion());
      setAvailableVersion(searchParams.get("version") ?? "n/a");
      setChangelog(decodeBase64UrlUtf8(searchParams.get("changelog") ?? ""));

      const window = getCurrentWindow();
      window.show();
      window.setFocus();
    })();
  }, []);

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
      {loading ? (
        <div className="flex items-center justify-center w-screen h-full">
          <p className="text-center text-xl">Loading...</p>
        </div>
      ) : (
        <div className="text-center flex flex-col gap-2">
          <div>
            <p>There is a new update for the launcher!</p>
            <p>Would you like to update or skip this one?</p>
          </div>
          <div className="flex flex-row gap-2 items-center">
            <button
              className="button btntheme1"
              onClick={async () => {
                await message(changelog, {
                  title: "Changelog for " + availableVersion,
                  kind: "info",
                });
              }}
            >
              View Changelog
            </button>
            <button
              className="button btntheme1"
              onClick={() => router.push("/updater/updating")}
            >
              Update
            </button>
            <button
              className="button btntheme1"
              onClick={async () => {
                setLoading(true);
                const response = await fetch(
                  "https://games.lncvrt.xyz/api/launcher/can-skip-update",
                  {
                    headers: {
                      Requester: "LncvrtGamesLauncherClient",
                      ClientVersion: await app.getVersion(),
                      ClientPlatform: platform() + "-" + arch(),
                    },
                  },
                );

                const signature = response.headers.get("x-signature") ?? "";
                const data = await response.text();
                if (
                  response.status == 200 &&
                  (await verifySignature(data, signature))
                ) {
                  if (data == "yes") {
                    router.push("/updater/launching");
                    await invoke("updater_skip_update");
                  } else {
                    setLoading(false);
                    await message(
                      "This version of the launcher is too old to skip updates. You must update to continue.",
                      {
                        title: "Unable to skip update",
                        kind: "error",
                      },
                    );
                  }
                } else {
                  setLoading(false);
                  await message("Failed to check if skip is permitted", {
                    title:
                      "There was an issue while checking if the client can skip updating",
                    kind: "error",
                  });
                }
              }}
            >
              Skip
            </button>
          </div>
          <p className="text-gray-300">
            available: {availableVersion} &bull; current: {version}
          </p>
        </div>
      )}
    </div>
  );
}

export default function LoadingPage() {
  return (
    <Suspense
      fallback={
        <div className="w-screen h-screen flex flex-col items-center">
          <Image
            src={Icon}
            width={128}
            height={128}
            alt=""
            draggable={false}
            className="mt-2"
          />
          <div className="flex items-center justify-center w-screen h-full">
            <p className="text-center text-xl">Loading...</p>
          </div>
        </div>
      }
    >
      <AskUpdateContent />
    </Suspense>
  );
}
