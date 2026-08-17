import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { NewPoForm } from "./NewPoForm";

export const dynamic = "force-dynamic";

export default async function NewPoPage() {
  await requireUser();
  const suppliers = await prisma.supplier.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="New purchase order"
        subtitle="Create a draft, add lines, then mark it ordered."
        action={<Link href="/purchase-orders" className="text-sm text-accent hover:underline">← Back</Link>}
      />
      {suppliers.length === 0 ? (
        <EmptyState
          title="No active suppliers"
          description="Add a supplier before creating a purchase order."
          action={<LinkButton href="/suppliers">Manage suppliers</LinkButton>}
        />
      ) : (
        <div className="card p-6">
          <NewPoForm suppliers={suppliers} />
        </div>
      )}
    </div>
  );
}
