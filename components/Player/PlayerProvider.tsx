"use client";

import React from "react";
import BottomPlayer from "./PremiumPlayer";
import ShareModal from "@/components/ShareModal";
import AlosAssistant from "@/components/AlosAssistant";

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
    </>
  );
}
