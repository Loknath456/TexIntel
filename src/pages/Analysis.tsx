import { useState } from "react";
import { Button } from "@/components/ui/button";
import PriceChart from "@/components/PriceChart";
import GlassCard from "@/components/GlassCard";
import PageHeader from "@/components/PageHeader";
import DataLoadingState from "@/components/DataLoadingState";
import { useDatasets, calculateStats } from "@/hooks/useDatasets";
import { DatasetSource,SeriesProvenance } from "@/components/DatasetSource";
import { cn } from "@/lib/utils";
const timeframes=["1M","3M","6M","1Y","ALL"] as const;
const money=(n:number)=>"₹"+n.toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
export default function Analysis(){
 const {materials,isLoading,error,refresh,mode,datasetName,provenance}=useDatasets();
 const [selectedMaterialId,setSelectedMaterialId]=useState<string|null>(null);
 const [selectedTimeframe,setSelectedTimeframe]=useState<(typeof timeframes)[number]>("ALL");
 const selected=materials.find(m=>m.id===selectedMaterialId)||materials[0];
 const data=selected?.data??[];
 // Filter genuine timestamped datasets by elapsed months relative to the last observation.
 // Older month-label datasets retain the previous observation-count behavior.
 const dateValues=data.map(d=>/^\d{4}[-/]/.test(d.date)?Date.parse(d.date):NaN);
 const hasDates=dateValues.length>0&&dateValues.every(Number.isFinite);
 const months=selectedTimeframe==="1M"?1:selectedTimeframe==="3M"?3:selectedTimeframe==="6M"?6:12;
 const latest = hasDates ? dateValues.reduce((max,value)=>Math.max(max,value),-Infinity) : NaN;
 const cutoff=new Date(latest);
 if(hasDates)cutoff.setUTCMonth(cutoff.getUTCMonth()-months+(selected?.frequency==="monthly"?1:0));
 const filtered=selectedTimeframe==="ALL"?data:hasDates?data.filter((_,i)=>dateValues[i]>=cutoff.getTime()):data.slice(-months);
 const stats=calculateStats(filtered);
 const volatility=stats.average>0?(stats.high-stats.low)/stats.average*100:0;
 const change=selected?.change??0;
 return <div className="page-stack">
   <PageHeader title="Price analysis" description="Investigate historical material prices, compare periods and review statistics."/>
   <DatasetSource mode={mode} name={datasetName} provenance={provenance}/>
   {isLoading||error?<DataLoadingState isLoading={isLoading} error={error} onRetry={refresh}/>:!selected?<DataLoadingState isLoading={false} error="No materials data available. Please upload a dataset in the Admin panel." onRetry={refresh}/>:<>
    <GlassCard className="grid gap-5 lg:grid-cols-2">
     <div className="min-w-0"><p className="mb-3 text-sm font-semibold">Material</p><div className="flex flex-wrap gap-2">{materials.map(m=><Button key={m.id} size="sm" variant={selected.id===m.id?"default":"outline"} aria-pressed={selected.id===m.id} onClick={()=>setSelectedMaterialId(m.id)}>{m.label}</Button>)}</div></div>
     <div className="min-w-0"><p className="mb-3 text-sm font-semibold">Period</p><div className="flex flex-wrap gap-2">{timeframes.map(tf=><Button key={tf} size="sm" variant={selectedTimeframe===tf?"default":"outline"} aria-pressed={selectedTimeframe===tf} onClick={()=>setSelectedTimeframe(tf)}>{tf==="ALL"?"All":tf}</Button>)}</div>{!hasDates&&<p className="mt-2 text-xs text-muted-foreground">Dataset lacks full dates; periods use the corresponding observation counts.</p>}</div>
    </GlassCard>
    <SeriesProvenance series={selected}/>
    {selected.frequency==="monthly"&&<p className="text-xs text-muted-foreground">Periods end at the last available month. Statistics include observed values only; unsourced months are blank.</p>}
    <div className="metric-grid">{[{name:"Latest observed price",value:money(stats.current)},{name:"Average price",value:money(stats.average)},{name:"Period high",value:money(stats.high)},{name:"Period low",value:money(stats.low)}].map(k=><GlassCard key={k.name}><p className="text-sm text-muted-foreground">{k.name}</p><p className="mt-2 text-xl font-semibold tabular-nums break-all">{k.value}</p><p className="text-xs text-muted-foreground">{selected.unit}</p></GlassCard>)}</div>
    <PriceChart title={selected.label+" price history"} data={filtered} color={selected.color} unit={selected.unit} monthly={selected.frequency==="monthly"} showPrediction={selected.frequency!=="monthly"}/>
    <GlassCard>
     <h2 className="section-title mb-4">Statistical overview</h2>
     <p className="mb-2 text-xs text-muted-foreground sm:hidden">Scroll the table horizontally to see all columns.</p><div className="table-scroll" tabIndex={0} role="region" aria-label="Statistical overview table"><table className="min-w-[540px]"><thead><tr>{["Metric","Current","Average","High","Low"].map(x=><th className="px-3 py-3" key={x}>{x}</th>)}</tr></thead><tbody>
      <tr><td className="px-3 py-3 font-medium">Price {selected.unit}</td><td className="px-3 py-3 tabular-nums">{money(stats.current)}</td><td className="px-3 py-3 tabular-nums">{money(stats.average)}</td><td className="px-3 py-3 tabular-nums positive">{money(stats.high)}</td><td className="px-3 py-3 tabular-nums negative">{money(stats.low)}</td></tr>
      <tr><td className="px-3 py-3 font-medium">Observations</td><td className="px-3 py-3">{filtered.length}</td><td className="px-3 py-3" colSpan={3}>—</td></tr>
      <tr><td className="px-3 py-3 font-medium">Relative price range</td><td className="px-3 py-3 tabular-nums">{volatility.toFixed(1)}%</td><td className="px-3 py-3" colSpan={3}>—</td></tr>
     </tbody></table></div>
    </GlassCard>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
     <GlassCard><h2 className="section-title mb-4">Period insights</h2><dl className="divide-y">
      {[["Last observation change",`${change>0?"+":""}${change.toFixed(1)}%`],["Price range",money(stats.low)+" – "+money(stats.high)],["Observations in period",String(filtered.length)]].map(([k,v])=><div key={k} className="flex flex-wrap justify-between gap-2 py-3"><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold tabular-nums break-words">{v}</dd></div>)}
     </dl></GlassCard>
     <GlassCard><h2 className="section-title mb-4">Market signals</h2><div className="space-y-4">
      {[{label:"Momentum",value:change>0?"Upward":change<0?"Downward":"Stable",n:Math.min(100,Math.abs(change)*10+50),color:change<0?"hsl(var(--negative))":"hsl(var(--positive))"},{label:"Trend strength",value:Math.abs(change)>2?"Strong":"Moderate",n:Math.min(100,60+Math.abs(change)*5),color:"hsl(var(--primary))"},{label:"Relative price range",value:volatility>20?"High":"Low",n:Math.min(100,volatility),color:"hsl(var(--warning))"}].map(x=><div key={x.label}><div className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">{x.label}</span><span className={cn("font-medium")}>{x.value}</span></div><div className="mt-2 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full" style={{width:`${x.n}%`,background:x.color}}/></div></div>)}
     </div></GlassCard>
    </div>
   </>}
 </div>
}
