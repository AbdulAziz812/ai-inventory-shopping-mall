create or replace function public.create_product_with_opening_stock(
  p_created_by uuid,
  p_name text,
  p_sku text,
  p_unit text,
  p_category_id uuid,
  p_supplier_id uuid,
  p_cost_price numeric,
  p_selling_price numeric,
  p_reorder_level integer,
  p_initial_quantity integer,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  product_row public.products%rowtype;
  movement_row public.stock_movements%rowtype;
begin
  if btrim(coalesce(p_name, '')) = '' or btrim(coalesce(p_sku, '')) = '' then
    raise exception 'Product name and SKU are required';
  end if;
  if p_initial_quantity < 0 or p_reorder_level < 0 then
    raise exception 'Quantities cannot be negative';
  end if;
  if p_cost_price < 0 or p_selling_price < 0 then
    raise exception 'Prices cannot be negative';
  end if;
  if btrim(coalesce(p_reason, '')) = '' then
    raise exception 'A reason is required';
  end if;

  insert into public.products (
    name, sku, unit, category_id, supplier_id, cost_price,
    selling_price, reorder_level, is_active
  ) values (
    btrim(p_name), upper(btrim(p_sku)), btrim(p_unit), p_category_id,
    p_supplier_id, p_cost_price, p_selling_price, p_reorder_level, true
  )
  returning * into product_row;

  insert into public.inventory (product_id, quantity)
  values (product_row.id, p_initial_quantity);

  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, metadata
  ) values (
    p_created_by,
    'product.created',
    'products',
    product_row.id,
    jsonb_build_object(
      'sku', product_row.sku,
      'initial_quantity', p_initial_quantity,
      'reason', btrim(p_reason)
    )
  );

  if p_initial_quantity > 0 then
    insert into public.stock_movements (
      product_id, created_by, supplier_id, movement_type, quantity,
      reason, source, cost_price_snapshot, selling_price_snapshot
    ) values (
      product_row.id, p_created_by, p_supplier_id, 'stock_in',
      p_initial_quantity, btrim(p_reason), 'form',
      product_row.cost_price, product_row.selling_price
    ) returning * into movement_row;

    insert into public.audit_logs (
      actor_id, action, entity_type, entity_id, metadata
    ) values (
      p_created_by,
      'stock_movement.created',
      'stock_movements',
      movement_row.id,
      jsonb_build_object(
        'before', 0,
        'after', p_initial_quantity,
        'source', 'form',
        'movement_type', 'stock_in',
        'quantity', p_initial_quantity,
        'reason', btrim(p_reason)
      )
    );
  end if;

  return jsonb_build_object(
    'product', to_jsonb(product_row),
    'initial_quantity', p_initial_quantity,
    'movement', case when p_initial_quantity > 0 then to_jsonb(movement_row) else null end
  );
end;
$$;
