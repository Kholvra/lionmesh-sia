import { firstParam } from "@/lib/first-param";
import { isValidMasterId } from "@/modules/core/master/schema";

/** Query shape shared by every `/pengaturan` master route. */
export type MasterRouteSearchParams = {
  id?: string | string[];
  mode?: string | string[];
};

export type MasterRouteProps<K extends string> = Record<
  K,
  string | undefined
> & {
  mode?: "edit";
};

/**
 * Single typed `searchParams -> screen props` adapter. `idProp` is the screen's
 * own id prop name (`gudangId`, `satuanId`, ...), so callers can spread the
 * result directly into the screen.
 */
export async function masterRouteProps<K extends string>(
  searchParams: MasterRouteSearchParams | Promise<MasterRouteSearchParams>,
  idProp: K,
): Promise<MasterRouteProps<K>> {
  const params = await searchParams;
  const rawId = firstParam(params.id);
  const rawMode = firstParam(params.mode);

  return {
    [idProp]: isValidMasterId(rawId) ? rawId : undefined,
    mode: rawMode === "edit" ? "edit" : undefined,
  } as MasterRouteProps<K>;
}
