import { ChartNoAxesCombined } from "lucide-react";
import { cn } from "@/lib/utils";
interface LogoProps { size?: "sm" | "md" | "lg"; compact?: boolean; inverse?: boolean }
const Logo = ({ size = "md", compact = false, inverse = false }: LogoProps) => (
  <div className="flex min-w-0 items-center gap-2.5">
    <span className={cn("flex shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground", size === "lg" ? "h-11 w-11" : "h-9 w-9", inverse && "bg-[#087F8C] text-white")}>
      <ChartNoAxesCombined className="h-5 w-5" strokeWidth={2.2} aria-hidden="true"/>
    </span>
    {!compact && <span className={cn("font-bold tracking-tight whitespace-nowrap", size === "lg" ? "text-2xl" : "text-xl", inverse ? "text-white" : "text-foreground")}>Tex<span className={inverse ? "text-[#8ed7cd]" : "text-primary"}>Intel</span></span>}
  </div>
);
export default Logo;
