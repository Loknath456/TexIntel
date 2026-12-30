import GlassCard from "./GlassCard";
interface NewsCardProps { title:string; summary:string; source:string; date:string; category:string; imageUrl?:string }
export default function NewsCard({title,summary,source,date,category}:NewsCardProps){
 return <GlassCard className="flex h-full flex-col gap-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded border bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">{category}</span><span className="text-xs text-muted-foreground">{date}</span></div>
  <h3 className="section-title break-words">{title}</h3><p className="text-sm leading-6 text-muted-foreground">{summary}</p><div className="mt-auto border-t pt-3 text-xs font-medium text-muted-foreground">{source}</div>
 </GlassCard>
}
