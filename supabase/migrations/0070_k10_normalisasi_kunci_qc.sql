-- UI QC used to pass the already-composed key, so the service wrapped it again
-- and stored K10|CATAT_QC|<hasil>|<wo>|K10|CATAT_QC|<hasil>|<wo>|. Normalize only
-- that key; the QC decision, quantities, and timestamp stay untouched.
update public.k10_idempotensi
set kunci = regexp_replace(
    kunci,
    '^(K10\|CATAT_QC\|[^|]+\|[^|]+\|).*$',
    '\1'
)
where operasi = 'CATAT_QC'
  and kunci like 'K10|CATAT_QC|%|K10|CATAT_QC|%';
