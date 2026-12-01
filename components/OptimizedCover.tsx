"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

const OPTIMIZABLE_HOSTS = new Set([
  "firebasestorage.googleapis.com",
  "storage.googleapis.com",
  "lh3.googleusercontent.com",
]);

function canOptimize(src: string) {
  if (!src) return false;
  if (src.startsWith("/")) return true;
  try {
    const parsed = new URL(src);
    return (
      parsed.protocol === "https:" && OPTIMIZABLE_HOSTS.has(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export default function OptimizedCover({
  src,
  alt,
  width = 320,
  height = 320,
  sizes = "(max-width: 640px) 180px, 240px",
  priority = false,
  className = "",
  draggable = false,
}: {
  src?: string | null;
  alt: string;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
  draggable?: boolean;
}) {
  const initial = src && src.trim() ? src.trim() : "/default-cover.jpg";
  const [currentSrc, setCurrentSrc] = useState(initial);

  useEffect(() => {
    setCurrentSrc(src && src.trim() ? src.trim() : "/default-cover.jpg");
  }, [src]);

  const optimizable = canOptimize(currentSrc);

  return (
    <Image
      src={currentSrc}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      quality={75}
      priority={priority}
      unoptimized={!optimizable}
      draggable={draggable}
      className={className}
      onError={() => {
        if (currentSrc !== "/default-cover.jpg") {
          setCurrentSrc("/default-cover.jpg");
        }
      }}
    />
  );
}
