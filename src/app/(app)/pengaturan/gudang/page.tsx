import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { GudangScreen } from "@/modules/core/master/gudang/screen";

import { masterRouteProps, type MasterRouteSearchParams } from "../master-route-adapter";

export const instant = false;

export const metadata: Metadata = {
  title: "Master gudang — Lionmesh SIA",
};

type MasterPageProps = {
  searchParams: Promise<MasterRouteSearchParams>;
};

export default async function MasterPage({ searchParams }: MasterPageProps) {
  const { profile } = await requireSesi();

  return (
    <GudangScreen
      {...(await masterRouteProps(searchParams, "gudangId"))}
      profile={profile}
    />
  );
}
