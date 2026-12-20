import type { Metadata } from "next";
import { Register } from "@/components/register";
import { PageHeader } from "@/components/ui";
import { productTable } from "@/lib/data";
import { pageDb } from "@/lib/server";

export const metadata: Metadata = { title: "Register" };

export default async function RegisterPage() {
  const d = await pageDb();
  const items = (await productTable(d))
    .filter((p) => p.active)
    .map((p) => ({ id: p.id, name: p.name, category: p.category, price: p.price_cents, track: p.track_stock, stock: p.stock }));
  return (
    <>
      <PageHeader title="Register" sub="Ring up a sale. It lowers stock and shows on the Overview at once." />
      <Register items={items} />
    </>
  );
}
