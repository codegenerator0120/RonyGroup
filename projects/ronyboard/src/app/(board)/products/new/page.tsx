import type { Metadata } from "next";
import { ProductForm } from "@/components/forms";
import { Back } from "@/components/ui";
import { pageDb } from "@/lib/server";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  await pageDb();
  return (
    <div className="max-w-2xl">
      <Back href="/products">Products</Back>
      <h1 className="mb-5 text-2xl font-semibold tracking-[-0.02em]">Add a product</h1>
      <ProductForm />
    </div>
  );
}
