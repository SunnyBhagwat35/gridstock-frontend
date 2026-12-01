import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDownToLine, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, Field, Input, Select } from '@/components/ui/form';
import { ApiError } from '@/lib/api';
import { useFloor } from '@/lib/queries';
import type { LoadInput } from '@/lib/types';
import { useStock } from './StockContext';

const EMPTY: LoadInput = { pallet_number: '', barcode: '', product_name: '', quantity: '', location: '' };
type Errors = Partial<Record<keyof LoadInput | 'form', string>>;

// Client checks mirror the API so mistakes show before a round trip; the API re-validates everything.
function validate(v: LoadInput): Errors {
  const e: Errors = {};
  const pn = v.pallet_number.trim();
  if (!pn) e.pallet_number = 'Enter a pallet number.';
  else if (!/^[A-Za-z0-9-]{3,20}$/.test(pn)) e.pallet_number = 'Use 3–20 letters, digits or dashes.';
  if (!v.barcode.trim()) e.barcode = 'Enter a barcode.';
  else if (!/^\d{8,14}$/.test(v.barcode.trim())) e.barcode = 'Barcode must be 8–14 digits.';
  if (!v.product_name.trim()) e.product_name = 'Enter the item or product name.';
  else if (v.product_name.trim().length > 80) e.product_name = 'Keep the name under 80 characters.';
  const q = String(v.quantity).trim();
  if (!q) e.quantity = 'Enter a quantity.';
  else if (!/^\d+$/.test(q) || +q < 1 || +q > 10000) e.quantity = 'Use a whole number from 1 to 10,000.';
  if (!v.location) e.location = 'Choose a destination slot.';
  return e;
}

export function LoadDialog() {
  const { loadOpen, closeLoad, loadTarget, loadPallet, busy } = useStock();
  const { data: floor } = useFloor();
  const [v, setV] = useState<LoadInput>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const free = (floor?.locations ?? []).filter((c) => c.status === 'free').map((c) => c.code);

  useEffect(() => {
    if (loadOpen) { setV({ ...EMPTY, location: loadTarget }); setErrors({}); }
  }, [loadOpen, loadTarget]);

  const set = (k: keyof LoadInput) => (e: { target: { value: string } }) => {
    const value = e.target.value;
    setV((p) => ({ ...p, [k]: value }));
    setErrors((p) => ({ ...p, [k]: undefined, form: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const local = validate(v);
    if (Object.keys(local).length) { setErrors({ ...local, form: 'Check the highlighted fields.' }); return; }
    try {
      await loadPallet({ ...v, quantity: Number(v.quantity) });
      closeLoad();
    } catch (err) {
      if (err instanceof ApiError) setErrors({ ...(err.fields as Errors), form: err.message });
      else setErrors({ form: 'Something went wrong. Try again.' });
    }
  };

  return (
    <Dialog open={loadOpen} onOpenChange={(o) => !o && closeLoad()}>
      <DialogContent aria-describedby="load-desc">
        <DialogHeader>
          <DialogTitle>Load pallet</DialogTitle>
          <DialogDescription id="load-desc">The pallet is built at A1, then the shuttle carries it to the slot you choose.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          {errors.form && <Alert>{errors.form}</Alert>}
          {floor && free.length === 0 && <Alert title="Warehouse full">All 24 storage slots are occupied. Unload a pallet first.</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="ld-pallet" label="Pallet number" error={errors.pallet_number} hint="e.g. P-1010">
              <Input value={v.pallet_number} onChange={set('pallet_number')} invalid={!!errors.pallet_number} placeholder="P-1010" autoFocus className="font-mono" autoComplete="off" />
            </Field>
            <Field id="ld-barcode" label="Barcode" error={errors.barcode} hint="8–14 digits, or scan it">
              <Input value={v.barcode} onChange={set('barcode')} invalid={!!errors.barcode} placeholder="8901234500103" inputMode="numeric" className="font-mono" autoComplete="off" />
            </Field>
          </div>
          <Field id="ld-product" label="Item / product name" error={errors.product_name}>
            <Input value={v.product_name} onChange={set('product_name')} invalid={!!errors.product_name} placeholder="Basmati Rice 25kg" autoComplete="off" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="ld-qty" label="Quantity" error={errors.quantity} hint="Units on this pallet">
              <Input value={v.quantity} onChange={set('quantity')} invalid={!!errors.quantity} placeholder="40" type="number" min={1} max={10000} step={1} />
            </Field>
            <Field id="ld-loc" label="Destination slot" error={errors.location} hint={`${free.length} free slots`}>
              <Select value={v.location} onChange={set('location')} invalid={!!errors.location}>
                <option value="">Choose a slot</option>
                {free.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={closeLoad}>Cancel</Button>
            <Button type="submit" disabled={busy || (!!floor && free.length === 0)}>
              {busy ? <Loader2 className="animate-spin" /> : <ArrowDownToLine />}
              Load and transfer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
