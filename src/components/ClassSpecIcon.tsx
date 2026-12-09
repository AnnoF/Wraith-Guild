"use client";
import { useState } from "react";
import { CLASS_LABELS, classSpecIconPath, type WowClass } from "@/lib/classes";

export default function ClassSpecIcon({
  wowClass,
  spec,
  size = "h-5 w-5",
  className = ""
}: {
  wowClass: WowClass;
  spec: string;
  size?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={classSpecIconPath(wowClass, spec)}
      alt={`${CLASS_LABELS[wowClass]} - ${spec}`}
      title={`${CLASS_LABELS[wowClass]} - ${spec}`}
      // Une <img> est glissable par défaut : sans ça, attraper un personnage
      // par son icône fait glisser l'image seule (sans payload) au lieu de la
      // carte du personnage, et le dépôt ne fait rien.
      draggable={false}
      onError={() => setFailed(true)}
      className={`${size} shrink-0 rounded-xs ${className}`}
    />
  );
}
