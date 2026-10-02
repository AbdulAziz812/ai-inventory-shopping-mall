do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'stock_movements_proposal_fk'
      and conrelid = 'public.stock_movements'::regclass
  ) then
    alter table public.stock_movements
      add constraint stock_movements_proposal_fk
      foreign key (proposal_id) references public.stock_proposals(id);
  end if;
end;
$$;
