import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { SatuanScreen } from "@/modules/core/master/satuan/screen";

import { masterRouteProps, type MasterRouteSearchParams } from "../master-route-adapter";

export const instant = false;

export const metadata: Metadata = {
  title: "Master satuan — Lionmesh SIA",
};

type MasterPageProps = {
  searchParams: Promise<MasterRouteSearchParams>;
};

export default async function MasterPage({ searchParams }: MasterPageProps) {
  const { profile } = await requireSesi();

  return (
    <SatuanScreen
      {...(await masterRouteProps(searchParams, "satuanId"))}
      profile={profile}
    />
  );
}
