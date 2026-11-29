"use client";

import { useActionState } from "react";

import { Form } from "@/components/ui";
import { ActionStateNotice } from "@/components/ui/alert/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select/select";
import {
  cocokkanMutasiAction,
  lepasPasanganAction,
  pasangkanMutasiAction,
  tandaiSelisihAction,
} from "../actions";
import { INITIAL_REKON_ACTION_STATE } from "../form-state";

type OpsiJurnal = { id: string; label: string };

type Props = {
  mutasiId: string;
  status: "BELUM_COCOK" | "COCOK" | "SELISIH";
  opsi: readonly OpsiJurnal[];
};

export function MutasiRowActions({ mutasiId, opsi, status }: Props) {
  if (status === "COCOK") {
    return <LepasForm mutasiId={mutasiId} />;
  }

  return (
    <div>
      <CocokkanForm mutasiId={mutasiId} />
      {opsi.length > 0 ? <PasangForm mutasiId={mutasiId} opsi={opsi} /> : null}
      <SelisihForm mutasiId={mutasiId} />
    </div>
  );
}

function CocokkanForm({ mutasiId }: { mutasiId: string }) {
  const [state, action, pending] = useActionState(
    cocokkanMutasiAction,
    INITIAL_REKON_ACTION_STATE,
  );

  return (
    <Form action={action}>
      <input name="mutasi_id" type="hidden" value={mutasiId} />
      <Button busy={pending} size="sm" type="submit" variant="outline">
        {pending ? "..." : "Cocokkan ulang"}
      </Button>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
    </Form>
  );
}

function PasangForm({ mutasiId, opsi }: { mutasiId: string; opsi: readonly OpsiJurnal[] }) {
  const [state, action, pending] = useActionState(
    pasangkanMutasiAction,
    INITIAL_REKON_ACTION_STATE,
  );

  return (
    <Form action={action}>
      <input name="mutasi_id" type="hidden" value={mutasiId} />
      <Select
        aria-label="Baris jurnal"
        defaultSelectedKey=""
        items={[
          { id: "", label: "Pilih jurnal" },
          ...opsi.map((item) => ({ id: item.id, label: item.label })),
        ]}
        name="jurnal_detail_id"
        placeholder="Pilih jurnal"
      >
        {(item) => <Select.Item {...item} />}
      </Select>
      <Button busy={pending} size="sm" type="submit" variant="outline">
        {pending ? "..." : "Pasangkan"}
      </Button>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
    </Form>
  );
}

function SelisihForm({ mutasiId }: { mutasiId: string }) {
  const [state, action, pending] = useActionState(
    tandaiSelisihAction,
    INITIAL_REKON_ACTION_STATE,
  );

  return (
    <Form action={action}>
      <input name="mutasi_id" type="hidden" value={mutasiId} />
      <Input aria-label="Alasan selisih" name="alasan" placeholder="Alasan selisih" />
      <Button busy={pending} size="sm" type="submit" variant="destructive">
        {pending ? "..." : "Tandai selisih"}
      </Button>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
    </Form>
  );
}

function LepasForm({ mutasiId }: { mutasiId: string }) {
  const [state, action, pending] = useActionState(
    lepasPasanganAction,
    INITIAL_REKON_ACTION_STATE,
  );

  return (
    <Form action={action}>
      <input name="mutasi_id" type="hidden" value={mutasiId} />
      <Button busy={pending} size="sm" type="submit" variant="outline">
        {pending ? "..." : "Lepas pasangan"}
      </Button>
      <ActionStateNotice
        judulGagal=""
        judulSukses=""
        state={state}
        variant="inline"
      />
    </Form>
  );
}
