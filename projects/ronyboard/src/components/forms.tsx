"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { countAction, createProductAction, loginAction, receiveAction, saveProductAction, type FormState } from "@/app/actions";
import { CATEGORIES } from "@/lib/demo";

function Status({ state }: { state: FormState }) {
  if (!state) return null;
  return state.error ? (
    <p role="alert" className="mt-3 text-[13px] font-medium text-bad-ink">{state.error}</p>
  ) : (
    <p role="status" className="mt-3 text-[13px] font-medium text-good-ink">{state.ok}</p>
  );
}

function useResetOnOk(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export function ReceiveForm({ id, suggest }: { id: number; suggest: number }) {
  const [state, action, pending] = useActionState(receiveAction, null);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} id="receive" className="scroll-mt-24 border-t border-line pt-6">
      <h2 className="h-section">Receive a delivery</h2>
      <p className="mt-0.5 text-[13px] text-muted">Adds to the stock and records it.</p>
      <input type="hidden" name="id" value={id} />
      <div className="mt-4 grid grid-cols-[120px_minmax(0,1fr)] gap-3">
        <div>
          <label htmlFor="qty" className="label">Quantity</label>
          <input id="qty" name="qty" type="number" min={1} max={9999} required inputMode="numeric" placeholder={suggest ? String(suggest) : "12"} className="field tabular-nums" />
        </div>
        <div>
          <label htmlFor="note" className="label">Note <span className="font-normal text-faint">(optional)</span></label>
          <input id="note" name="note" maxLength={120} placeholder="Roaster delivery" className="field" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn-primary mt-4">{pending ? "Saving…" : "Add to stock"}</button>
      <Status state={state} />
    </form>
  );
}

export function CountForm({ id, stock }: { id: number; stock: number }) {
  const [state, action, pending] = useActionState(countAction, null);
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={action} className="border-t border-line pt-6">
      <h2 className="h-section">Stock count</h2>
      <p className="mt-0.5 text-[13px] text-muted">Set what's really on the shelf. The difference is recorded.</p>
      <input type="hidden" name="id" value={id} />
      <div className="mt-4 grid grid-cols-[120px_minmax(0,1fr)] gap-3">
        <div>
          <label htmlFor="count" className="label">On shelf</label>
          <input id="count" name="count" type="number" min={0} max={99999} required inputMode="numeric" placeholder={String(stock)} className="field tabular-nums" />
        </div>
        <div>
          <label htmlFor="reason" className="label">Reason <span className="font-normal text-faint">(optional)</span></label>
          <input id="reason" name="reason" maxLength={120} placeholder="Damaged, recount…" className="field" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn mt-4">{pending ? "Saving…" : "Save count"}</button>
      <Status state={state} />
    </form>
  );
}

type ProductValues = { id?: number; name: string; category: string; price: string; cost: string; track_stock: boolean; reorder_at: number; active: boolean };

export function ProductForm({ initial }: { initial?: ProductValues }) {
  const isNew = !initial?.id;
  const [state, action, pending] = useActionState(isNew ? createProductAction : saveProductAction, null);
  const [track, setTrack] = useState(initial?.track_stock ?? false);
  return (
    <form action={action} className="border-t border-line pt-6">
      <h2 className="h-section">{isNew ? "Product details" : "Edit details"}</h2>
      {!isNew && <input type="hidden" name="id" value={initial!.id} />}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="name" className="label">Name</label>
          <input id="name" name="name" required maxLength={60} defaultValue={initial?.name} placeholder="Oat latte" className="field" />
        </div>
        <div>
          <label htmlFor="category" className="label">Category</label>
          <select id="category" name="category" defaultValue={initial?.category ?? "coffee"} className="field">
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="price" className="label">Price</label>
            <div className="relative">
              <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-faint">$</span>
              <input id="price" name="price" required inputMode="decimal" defaultValue={initial?.price} placeholder="5.00" className="field pl-6 tabular-nums" />
            </div>
          </div>
          <div>
            <label htmlFor="cost" className="label">Cost</label>
            <div className="relative">
              <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-faint">$</span>
              <input id="cost" name="cost" required inputMode="decimal" defaultValue={initial?.cost} placeholder="1.10" className="field pl-6 tabular-nums" />
            </div>
          </div>
        </div>
        <label className="flex items-start gap-2.5 text-sm sm:col-span-2">
          <input type="checkbox" name="track_stock" checked={track} onChange={(e) => setTrack(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-accent)] rounded-[2px]" />
          <span>
            <span className="font-medium">Track stock</span>
            <span className="block text-[13px] text-muted">For things on a shelf (beans, gear). Drinks made to order don't need it.</span>
          </span>
        </label>
        {track && (
          <>
            {isNew && (
              <div>
                <label htmlFor="stock" className="label">Opening stock</label>
                <input id="stock" name="stock" type="number" min={0} max={99999} defaultValue={0} inputMode="numeric" className="field tabular-nums" />
              </div>
            )}
            <div>
              <label htmlFor="reorder_at" className="label">Reorder at</label>
              <input id="reorder_at" name="reorder_at" type="number" min={0} max={9999} defaultValue={initial?.reorder_at ?? 5} inputMode="numeric" className="field tabular-nums" />
              <p className="mt-1 text-xs text-muted">Marked Low at or below this many.</p>
            </div>
          </>
        )}
        {!isNew && (
          <label className="flex items-start gap-2.5 text-sm sm:col-span-2">
            <input type="checkbox" name="active" defaultChecked={initial!.active} className="mt-0.5 size-4 accent-[var(--color-accent)] rounded-[2px]" />
            <span>
              <span className="font-medium">On sale</span>
              <span className="block text-[13px] text-muted">Untick to hide it from the Register. Its history stays.</span>
            </span>
          </label>
        )}
      </div>
      <button type="submit" disabled={pending} className="btn-primary mt-5">{pending ? "Saving…" : isNew ? "Add product" : "Save changes"}</button>
      <Status state={state} />
    </form>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="mt-6">
      <label htmlFor="passcode" className="label">Passcode</label>
      <input id="passcode" name="passcode" type="password" required autoFocus autoComplete="current-password" className="field" />
      <button type="submit" disabled={pending} className="btn-primary mt-4 w-full">{pending ? "Checking…" : "Sign in"}</button>
      <Status state={state} />
    </form>
  );
}
