import { StaffForm } from "@/components/admin-forms";
import { requireStaff } from "@/lib/auth";
import { listServices, listStaff } from "@/lib/data";

export default async function TeamPage() {
  await requireStaff();
  const [staff, services] = await Promise.all([listStaff(), listServices()]);
  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">Team</h1>
        <p className="mt-1 text-muted">Who works when, and which services each person offers. Online booking follows these hours.</p>
      </div>
      <div className="space-y-4">
        {staff.map((p) => (
          <StaffForm key={p.id} person={p} services={services} />
        ))}
      </div>
      <div>
        <h2 className="mb-3 font-medium">Add a team member</h2>
        <StaffForm services={services} />
      </div>
    </div>
  );
}
