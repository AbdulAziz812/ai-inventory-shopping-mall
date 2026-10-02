alter table public.stock_proposals add column if not exists supplier_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'stock_proposals_supplier_fk'
      and conrelid = 'public.stock_proposals'::regclass
  ) then
    alter table public.stock_proposals
      add constraint stock_proposals_supplier_fk
      foreign key (supplier_id) references public.suppliers(id);
  end if;
end;
$$;
