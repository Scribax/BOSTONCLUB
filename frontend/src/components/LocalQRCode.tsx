"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface LocalQRCodeProps {
  value: string;
  size?: number;
  darkColor?: string;
  lightColor?: string;
  className?: string;
  alt?: string;
}

export default function LocalQRCode({
  value,
  size = 300,
  darkColor = "#000000",
  lightColor = "#FFFFFF",
  className = "",
  alt = "Código QR",
}: LocalQRCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    if (!value) {
      setDataUrl("");
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      color: {
        dark: darkColor,
        light: lightColor,
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch((err) => {
        console.error("Error generating QR locally:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [value, size, darkColor, lightColor]);

  if (!dataUrl) {
    return (
      <div
        className={`animate-pulse bg-white/5 rounded-xl ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={dataUrl} alt={alt} className={className} width={size} height={size} />;
}
