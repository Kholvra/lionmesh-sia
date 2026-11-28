"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Opens the print dialog once, then drops the success query so reloads stay quiet. */
export function CetakOtomatis() {
  const router = useRouter();
  const sudahDicetak = useRef(false);

  useEffect(() => {
    if (sudahDicetak.current) return;
    sudahDicetak.current = true;
    window.print();
    // The success query belongs to this print only; keep any other parameter.
    const url = new URL(window.location.href);
    url.searchParams.delete("pesan");
    router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
  }, [router]);

  return null;
}
