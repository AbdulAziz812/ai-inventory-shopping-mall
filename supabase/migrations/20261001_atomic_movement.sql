drop function if exists public.record_stock_movement(uuid, uuid, uuid, public.movement_type, integer, text, text);

create or replace function public.record_stock_movement(
  p_product_id uuid,
  p_created_by uuid,
  p_supplier_id uuid,
  p_movement_type public.movement_type,
  p_quantity integer,
  p_reason text,
  p_source text,
  p_proposal_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  product_row public.products%rowtype;
  before_quantity integer;
  after_quantity integer;
  movement_row public.stock_movements%rowtype;
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Quantity must be greater than zero';
  end if;

  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'A reason is required';
  end if;

  if p_source not in ('form', 'ai') then
    raise exception 'Invalid movement source';
  end if;

  select * into product_row
  from public.products
  where id = p_product_id and is_active
  for update;

  if not found then
    raise exception 'Product not found';
  end if;

  select quantity into before_quantity
  from public.inventory
  where product_id = p_product_id
  for update;

  before_quantity := coalesce(before_quantity, 0);

  after_quantity := before_quantity + case
    when p_movement_type in ('sale', 'damage') then -p_quantity
    else p_quantity
  end;

  if after_quantity < 0 then
    raise exception 'Insufficient stock: % available', before_quantity;
  end if;

  insert into public.stock_movements (
    product_id, created_by, supplier_id, movement_type, quantity,
    proposal_id, reason, source, cost_price_snapshot, selling_price_snapshot
  ) values (
    p_product_id, p_created_by, p_supplier_id, p_movement_type, p_quantity,
    p_proposal_id, btrim(p_reason), p_source, product_row.cost_price, product_row.selling_price
  )
  returning * into movement_row;

  insert into public.inventory (product_id, quantity, updated_at)
  values (p_product_id, after_quantity, now())
  on conflict (product_id) do update
    set quantity = excluded.quantity, updated_at = excluded.updated_at;

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, metadata
  ) values (
    p_created_by,
    'stock_movement.created',
    'stock_movements',
    movement_row.id,
    jsonb_build_object(
      'before', before_quantity,
      'after', after_quantity,
      'source', p_source,
      'proposal_id', p_proposal_id,
      'movement_type', p_movement_type,
      'quantity', p_quantity,
      'reason', btrim(p_reason)
    )
  );

  return jsonb_build_object(
    'movement', to_jsonb(movement_row),
    'before_quantity', before_quantity,
    'after_quantity', after_quantity
  );
end;
$$;
