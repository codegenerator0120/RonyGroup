import { ServiceForm } from "@/components/admin-forms";
import { requireStaff } from "@/lib/auth";
import { listServices } from "@/lib/data";

export default async function ServicesPage() {
  await requireStaff();
  const services = await listServices();
  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">Services</h1>
        <p className="mt-1 text-muted">What customers can book, how long it takes, and what it costs.</p>
      </div>
      <div className="space-y-3">
        {services.map((s) => (
          <ServiceForm key={s.id} service={s} />
        ))}
      </div>
      <div>
        <h2 className="mb-3 font-medium">Add a service</h2>
        <ServiceForm />
      </div>
    </div>
  );
}
