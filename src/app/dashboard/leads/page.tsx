import { Users2 } from "lucide-react";
import { auth } from "@/auth";
import { connectMongoose } from "@/lib/db/mongoose";
import { LeadModel } from "@/models/Lead";

export default async function LeadsPage() {
  const session = await auth();
  await connectMongoose();

  const leads = await LeadModel.find({ organizationId: session!.user.organizationId })
    .sort({ createdAt: -1 })
    .lean();

  return (
    <div>
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">Leads</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Visitors who left their contact details through your website widget.
      </p>

      <div className="mt-6 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        {leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Users2 className="h-8 w-8 text-zinc-400" />
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">No leads yet</p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {leads.map((lead) => (
              <li
                key={lead._id.toString()}
                className="flex items-center justify-between bg-white px-4 py-4 dark:bg-zinc-900"
              >
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {lead.name}
                  </div>
                  <div className="text-sm text-zinc-500 dark:text-zinc-400">{lead.email}</div>
                </div>
                <span className="shrink-0 text-xs text-zinc-400">
                  {new Date(lead.createdAt as Date).toLocaleDateString(undefined, {
                    dateStyle: "medium",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
