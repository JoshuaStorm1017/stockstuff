import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { updateProductAction } from "@/actions/products";
import { ProductForm } from "../../ProductForm";

export const dynamic = "force-dynamic";

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/products");
  const { id } = await params;

  const [product, categories, suppliers, movementCount] = await Promise.all([
    prisma.product.findUnique({ where: { id } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.stockMovement.count({ where: { productId: id } }),
  ]);
  if (!product) notFound();

  const bound = updateProductAction.bind(null, product.id);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Edit ${product.name}`} subtitle={product.sku} />
      <div className="card p-6">
        <ProductForm
          action={bound}
          categories={categories}
          suppliers={suppliers}
          costLocked={movementCount > 0}
          submitLabel="Save changes"
          values={{
            sku: product.sku,
            name: product.name,
            description: product.description ?? "",
            categoryId: product.categoryId ?? "",
            unit: product.unit,
            cost: centsToInput(product.cost),
            price: centsToInput(product.price),
            barcode: product.barcode ?? "",
            reorderPoint: product.reorderPoint,
            reorderQty: product.reorderQty,
            preferredSupplierId: product.preferredSupplierId ?? "",
            status: product.status as "active" | "archived",
          }}
        />
      </div>
    </div>
  );
}
