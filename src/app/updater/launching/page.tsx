"use client";

import Icon from "@/assets/Icon.png";
import Image from "next/image";

export default function LoadingPage() {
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
      <div className="flex items-center justify-center w-screen h-full">
        <p className="text-center text-xl">Launching...</p>
      </div>
    </div>
  );
}
