import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus, type LucideIcon } from "lucide-react";
import GlassCard from "./GlassCard";
interface StatCardProps { title:string; value:string; change:number; icon:LucideIcon; unit?:string; observationDate?:string }
const StatCard = ({ title, value, change, icon: Icon, unit = "", observationDate }: StatCardProps) => {
 const Direction = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;
 return <GlassCard className="flex h-full flex-col gap-3">
  <div className="flex min-w-0 items-start justify-between gap-2"><p className="text-sm font-medium text-muted-foreground break-words">{title}</p><span className="flex h-8 w-8 shrink-0 sm:h-9 sm:w-9 items-center justify-center rounded-md bg-accent text-primary"><Icon className="h-[18px] w-[18px]"/></span></div>
  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5"><p className="min-w-0 break-all text-[clamp(1.25rem,2vw,1.65rem)] font-semibold leading-tight tabular-nums">{value}</p>{unit && <span className="text-xs text-muted-foreground">{unit}</span>}</div>
  {observationDate&&<p className="text-xs text-muted-foreground">Latest observation: {observationDate}</p>}
  <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"><span className={cn("inline-flex items-center gap-1 font-semibold tabular-nums",change>0?"positive":change<0?"negative":"text-muted-foreground")}><Direction className="h-3.5 w-3.5"/>{change>0?"+":""}{change.toFixed(Math.abs(change)<0.1?2:1)}%</span><span className="text-muted-foreground">vs. prior observation</span></div>
 </GlassCard>;
};
export default StatCard;
