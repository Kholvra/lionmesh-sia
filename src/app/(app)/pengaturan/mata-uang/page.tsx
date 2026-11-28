import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { MataUangScreen } from "@/modules/core/master/mata-uang/screen";

import { masterRouteProps, type MasterRouteSearchParams } from "../master-route-adapter";

export const instant = false;

export const metadata: Metadata = {
  title: "Mata uang dan kurs — Lionmesh SIA",
};

type MasterPageProps = {
  searchParams: Promise<MasterRouteSearchParams>;
};

export default async function MasterPage({ searchParams }: MasterPageProps) {
  const { profile } = await requireSesi();

  return (
    <MataUangScreen
      {...(await masterRouteProps(searchParams, "mataUangId"))}
      profile={profile}
    />
  );
}
