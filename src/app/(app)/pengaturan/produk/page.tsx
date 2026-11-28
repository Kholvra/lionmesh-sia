import type { Metadata } from "next";

import { requireSesi } from "@/lib/auth/server";
import { ProdukScreen } from "@/modules/core/master/produk/screen";

import { masterRouteProps, type MasterRouteSearchParams } from "../master-route-adapter";

export const instant = false;

export const metadata: Metadata = {
  title: "Master produk — Lionmesh SIA",
};

type MasterPageProps = {
  searchParams: Promise<MasterRouteSearchParams>;
};

export default async function MasterPage({ searchParams }: MasterPageProps) {
  const { profile } = await requireSesi();

  return (
    <ProdukScreen
      {...(await masterRouteProps(searchParams, "produkId"))}
      profile={profile}
    />
  );
}
