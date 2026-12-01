"use client";

import React from "react";
import BottomPlayer from "./PremiumPlayer";
import ShareModal from "@/components/ShareModal";
import AlosAssistant from "@/components/AlosAssistant";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

export default function PlayerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <BottomPlayer />
      <ShareModal />
      <AlosAssistant />
      <ServiceWorkerRegister />
    </>
  );
}
