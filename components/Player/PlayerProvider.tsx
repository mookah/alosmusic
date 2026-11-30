"use client";

import React from "react";
import BottomPlayer from "./PremiumPlayer";

export default function PlayerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <BottomPlayer />
    </>
  );
}
