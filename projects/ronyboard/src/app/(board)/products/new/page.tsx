import type { Metadata } from "next";
import { ProductForm } from "@/components/forms";
import { Back, PageHeader } from "@/components/ui";
import { pageDb } from "@/lib/server";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  await pageDb();
  return (
    <div className="max-w-2xl">
      <Back href="/products">Products</Back>
      <PageHeader title="Add a product" sub="It shows on the Register as soon as you save it." />
      <ProductForm />
    </div>
  );
}
