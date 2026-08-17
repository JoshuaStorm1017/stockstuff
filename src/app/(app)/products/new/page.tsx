import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { createProductAction } from "@/actions/products";
import { ProductForm } from "../ProductForm";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/products");

  const [categories, suppliers] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New product" subtitle="Add an item to your catalog." />
      <div className="card p-6">
        <ProductForm
          action={createProductAction}
          categories={categories}
          suppliers={suppliers}
          submitLabel="Create product"
        />
      </div>
    </div>
  );
}
