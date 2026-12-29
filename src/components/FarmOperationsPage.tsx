import React, { useCallback, useEffect, useState } from 'react';
import { PackagePlus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase';
import { useLanguage } from '../context/LanguageContext';

type FarmOperationView = 'sales' | 'inventory';
interface SaleRow { id: string; sale_date: string; customer_name: string; product_name: string; quantity: number; unit: string; total_amount: number }
interface InventoryRow { id: string; name: string; category: string; quantity: number; unit: string; reorder_level: number }

export const FarmOperationsPage: React.FC<{ view: FarmOperationView }> = ({ view }) => {
  const { t } = useLanguage();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [product, setProduct] = useState('');
  const [customer, setCustomer] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState(view === 'sales' ? 'L' : 'kg');
  const [unitPrice, setUnitPrice] = useState('');
  const [category, setCategory] = useState('Feed');
  const [reorderLevel, setReorderLevel] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [loadRows, setLoadRows] = useState(true);

  const load = useCallback(async () => {
    setLoadRows(true);
    const client = getSupabaseClient();
    if (!client) {
      setMessage(t('connectSupabaseFirst'));
      setLoadRows(false);
      return;
    }
    if (view === 'sales') {
      const { data, error } = await client.from('farm_sales').select('id,sale_date,customer_name,product_name,quantity,unit,total_amount').order('sale_date', { ascending: false });
      if (error) setMessage(error.message);
      else setSales((data ?? []) as SaleRow[]);
    } else {
      const { data, error } = await client.from('farm_inventory_items').select('id,name,category,quantity,unit,reorder_level').order('name');
      if (error) setMessage(error.message);
      else setInventory((data ?? []) as InventoryRow[]);
    }
    setLoadRows(false);
  }, [view, t]);

  useEffect(() => { void load(); }, [load]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const client = getSupabaseClient();
    if (!client) return setMessage(t('connectSupabaseFirst'));
    const numericQuantity = Number(quantity);
    if (!product.trim() || numericQuantity <= 0) return setMessage(t('entryFillRequired'));
    setIsSaving(true);
    setMessage('');
    const result = view === 'sales'
      ? await client.from('farm_sales').insert({ product_name: product.trim(), customer_name: customer.trim(), quantity: numericQuantity, unit, unit_price: Number(unitPrice) || 0, total_amount: numericQuantity * (Number(unitPrice) || 0) })
      : await client.from('farm_inventory_items').insert({ name: product.trim(), category, quantity: numericQuantity, unit, reorder_level: Number(reorderLevel) || 0 });
    setIsSaving(false);
    if (result.error) {
      setMessage(result.error.message);
      return;
    }
    setProduct('');
    setCustomer('');
    setQuantity('');
    setUnitPrice('');
    setReorderLevel('');
    setMessage(t('saved'));
    await load();
  };

  const removeInventory = async (id: string) => {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client.from('farm_inventory_items').delete().eq('id', id);
    if (error) setMessage(error.message);
    else await load();
  };

  const isSales = view === 'sales';
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <section className="rounded-2xl border border-ink-200 bg-white p-5 shadow-panel sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-pooja-50 text-pooja-700">{isSales ? <ShoppingCart className="h-5 w-5" /> : <PackagePlus className="h-5 w-5" />}</span>
          <div><h3 className="text-base font-semibold text-ink-900">{isSales ? t('recordSale') : t('addInventoryItem')}</h3><p className="mt-0.5 text-sm text-ink-500">{t('savedToFarmHint')}</p></div>
        </div>
        <form onSubmit={handleSave} className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-ink-700">{t('itemName')}<input required value={product} onChange={event => setProduct(event.target.value)} className="mt-1 block w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm font-normal" placeholder={isSales ? t('milkLabel') : t('category')} /></label>
          {isSales && <label className="text-xs font-semibold text-ink-700">Customer<input value={customer} onChange={event => setCustomer(event.target.value)} className="mt-1 block w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm font-normal" placeholder="Customer name" /></label>}
          {!isSales && <label className="text-xs font-semibold text-ink-700">{t('category')}<input value={category} onChange={event => setCategory(event.target.value)} className="mt-1 block w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm font-normal" /></label>}
          <label className="text-xs font-semibold text-ink-700">{t('quantity')}<input required type="number" min="0.01" step="0.01" value={quantity} onChange={event => setQuantity(event.target.value)} className="mt-1 block w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm font-normal" /></label>
          <label className="text-xs font-semibold text-ink-700">{t('unit')}<input required value={unit} onChange={event => setUnit(event.target.value)} className="mt-1 block w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm font-normal" /></label>
          {isSales ? <label className="text-xs font-semibold text-ink-700">{t('pricePerLitre')}<input type="number" min="0" step="0.01" value={unitPrice} onChange={event => setUnitPrice(event.target.value)} className="mt-1 block w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm font-normal" /></label> : <label className="text-xs font-semibold text-ink-700">{t('reorderBelow')}<input type="number" min="0" step="0.01" value={reorderLevel} onChange={event => setReorderLevel(event.target.value)} className="mt-1 block w-full rounded-xl border border-ink-200 px-3 py-2.5 text-sm font-normal" /></label>}
          <div className="flex items-end"><button disabled={isSaving} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-pooja-700 px-4 py-2 text-sm font-semibold text-white hover:bg-pooja-800 disabled:opacity-60"><Plus className="h-4 w-4" />{isSaving ? t('saving') : t('saveItem')}</button></div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-panel">
        <div className="border-b border-ink-100 px-5 py-4"><h3 className="text-sm font-semibold text-ink-900">{isSales ? t('navSell') : t('navInventory')}</h3></div>
        {loadRows ? <p className="p-5 text-sm text-ink-500">{t('loading')}</p> : isSales ? (
          sales.length ? <div className="divide-y divide-ink-100">{sales.map(sale => <div key={sale.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"><div><p className="text-sm font-semibold text-ink-900">{sale.product_name}{sale.customer_name ? ` · ${sale.customer_name}` : ''}</p><p className="text-xs text-ink-500">{sale.sale_date} · {sale.quantity} {sale.unit}</p></div><p className="text-sm font-semibold text-ink-800">₹{Number(sale.total_amount).toLocaleString('en-IN')}</p></div>)}</div> : <p className="p-5 text-sm text-ink-500">{t('noCollectionData')}</p>
        ) : inventory.length ? <div className="divide-y divide-ink-100">{inventory.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"><div><p className="text-sm font-semibold text-ink-900">{item.name}</p><p className="text-xs text-ink-500">{item.category} · {t('reorderBelow')} {item.reorder_level} {item.unit}</p></div><div className="flex items-center gap-3"><span className={`text-sm font-semibold ${item.quantity <= item.reorder_level ? 'text-rose-700' : 'text-ink-800'}`}>{item.quantity} {item.unit}</span><button type="button" onClick={() => void removeInventory(item.id)} aria-label={`${t('delete')} ${item.name}`} className="rounded-lg p-2 text-ink-400 hover:bg-rose-50 hover:text-rose-700"><Trash2 className="h-4 w-4" /></button></div></div>)}</div> : <p className="p-5 text-sm text-ink-500">{t('noInventoryYet')}</p>}
      </section>
      {message && <p className="text-sm text-ink-600" role="status">{message}</p>}
    </div>
  );
};
