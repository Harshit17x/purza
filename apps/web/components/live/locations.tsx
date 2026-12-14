"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useLocale } from "@/lib/client/locale-provider";

export const streetEnabled = !!process.env.NEXT_PUBLIC_MAP_TILES_KEY?.trim();
export const StreetMap = dynamic(() => import("./street-map"), { ssr: false });
export function useStreetMap() {
  const [failed, setFailed] = useState(false);
  const { t } = useLocale();
  return {
    enabled: streetEnabled && !failed,
    onError: () => setFailed(true),
    notice: failed && (
      <div role="status" className="street-error">
        {t.geo.failed} <button onClick={() => setFailed(false)}>{t.room.retry}</button>
      </div>
    ),
  };
}
