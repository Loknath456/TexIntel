import type { ReactNode } from "react";
export default function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="page-header">
    <div className="min-w-0"><h1 className="page-title">{title}</h1>{description && <p className="page-description">{description}</p>}</div>
    {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
  </div>;
}
