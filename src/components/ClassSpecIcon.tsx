"use client";
import { useState } from "react";
import { CLASS_LABELS, classSpecIconPath, type WowClass } from "@/lib/classes";

// Une seule spé : l'icône de la spé. Avec `offSpec` : une icône scindée en
// diagonale (Main Spec en haut à gauche, Off Spec en bas à droite), de la
// même taille qu'une icône simple.
export default function ClassSpecIcon({
  wowClass,
  spec,
  offSpec,
  size = "h-5 w-5",
  className = ""
}: {
  wowClass: WowClass;
  spec: string;
  offSpec?: string | null;
  size?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  const label = offSpec
    ? `${CLASS_LABELS[wowClass]} - ${spec} / ${offSpec}`
    : `${CLASS_LABELS[wowClass]} - ${spec}`;

  if (offSpec && offSpec !== spec) {
    return (
      <span
        title={label}
        className={`${size} shrink-0 rounded-xs relative inline-block overflow-hidden ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={classSpecIconPath(wowClass, spec)}
          alt={label}
          draggable={false}
          onError={() => setFailed(true)}
          style={{ clipPath: "polygon(0 0, 100% 0, 0 100%)" }}
          className="absolute inset-0 h-full w-full"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={classSpecIconPath(wowClass, offSpec)}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}
          className="absolute inset-0 h-full w-full"
        />
        <span
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(to bottom right, transparent calc(50% - 0.75px), rgba(0,0,0,0.85) calc(50% - 0.75px), rgba(0,0,0,0.85) calc(50% + 0.75px), transparent calc(50% + 0.75px))"
          }}
        />
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={classSpecIconPath(wowClass, spec)}
      alt={label}
      title={label}
      // Une <img> est glissable par défaut : sans ça, attraper un personnage
      // par son icône fait glisser l'image seule (sans payload) au lieu de la
      // carte du personnage, et le dépôt ne fait rien.
      draggable={false}
      onError={() => setFailed(true)}
      className={`${size} shrink-0 rounded-xs ${className}`}
    />
  );
}
