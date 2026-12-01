"use client";

import Icon from "@/assets/Icon.png";
import Image from "next/image";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

export default function UpdateCheckingPage() {
  useEffect(() => {
    (async () => {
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
      <div className="flex flex-col items-center justify-center w-screen h-full">
        <p className="text-2xl">Outdated Launcher!</p>
        <p className="my-2">Please update to the latest version to continue</p>
        <button
          className="button btntheme1"
          onClick={() => openUrl("https://games.lncvrt.xyz/download")}
        >
          Download latest version!
        </button>
      </div>
    </div>
  );
}
