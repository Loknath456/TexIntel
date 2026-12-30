import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import GlassCard from "./GlassCard";
import type { MaterialData } from "@/hooks/useDatasets";

export function DatasetSource({ mode, name, provenance }: {mode:string;name:string;provenance:string}) {
  const [params,setParams]=useSearchParams();
  const choose=(value:string)=>{const next=new URLSearchParams(params);if(value==="archive")next.set("source","archive");else next.delete("source");setParams(next);};
  return <GlassCard className="flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0"><p className="font-semibold text-sm">Data source</p>
      <p className="mt-1 text-xs text-muted-foreground break-words">{name|| (mode==="archive"?"Official Indian cotton archive":"Private uploaded dataset")}{provenance?" · "+provenance:""}</p>
      {mode==="archive"&&<p className="mt-1 text-xs text-muted-foreground">Public historical monthly observations, not a live feed. Missing months are not filled.</p>}
    </div>
    <div className="flex flex-wrap gap-2"><Button size="sm" variant={mode==="uploaded"?"default":"outline"} aria-pressed={mode==="uploaded"} onClick={()=>choose("uploaded")}>Uploaded dataset</Button><Button size="sm" variant={mode==="archive"?"default":"outline"} aria-pressed={mode==="archive"} onClick={()=>choose("archive")}>Official archive</Button></div>
  </GlassCard>
}
export function SeriesProvenance({series}:{series:MaterialData}) {
  return <GlassCard>
    <h2 className="section-title mb-3">Observation details</h2>
    <div className="grid gap-2 text-sm sm:grid-cols-2">
      <p>Market: <span className="text-muted-foreground">{series.market||"Not specified"}</span></p>
      <p>Frequency: <span className="text-muted-foreground">{series.frequency}</span></p>
      <p>Price unit: <span className="text-muted-foreground">{series.unit?"₹"+series.unit:"Not specified"}</span></p>
      <p>Coverage: <span className="text-muted-foreground">{series.data[0]?.date.slice(0,series.frequency==="monthly"?7:10)} to {series.data[series.data.length-1]?.date.slice(0,series.frequency==="monthly"?7:10)}</span></p>
    </div>
    {series.sources.length>0?<details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">Source publications ({series.sources.length})</summary><ul className="mt-2 space-y-2">{series.sources.map((s,i)=><li key={i} className="break-words text-xs text-muted-foreground">{s.name} · {s.reference} {s.url.startsWith("https://")&&<a href={s.url} className="text-primary underline" target="_blank" rel="noopener noreferrer">Open reference</a>}</li>)}</ul></details>:<p className="mt-3 text-xs text-muted-foreground">No source metadata supplied in this CSV.</p>}
  </GlassCard>
}
