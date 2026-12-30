import { Layers, TrendingUp, ChartNoAxesCombined, Database, RefreshCw, ArrowRight, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import StatCard from "@/components/StatCard";
import PriceChart from "@/components/PriceChart";
import DataLoadingState from "@/components/DataLoadingState";
import GlassCard from "@/components/GlassCard";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useDatasets } from "@/hooks/useDatasets";
import { DatasetSource } from "@/components/DatasetSource";
import { formatDistanceToNow } from "date-fns";

const icons=[Layers,TrendingUp,ChartNoAxesCombined,Database];
export default function Dashboard(){
 const {materials,isLoading,error,lastUpdated,refresh,mode,datasetName,provenance}=useDatasets();
 return <div className="page-stack">
   <PageHeader title="Market overview" description="Monitor textile material prices and historical market trends.">
    <Button variant="outline" onClick={refresh} disabled={isLoading}><RefreshCw className={isLoading?"animate-spin":""}/>Refresh data</Button>
   </PageHeader>
   <DatasetSource mode={mode} name={datasetName} provenance={provenance}/>
   {isLoading||error?<DataLoadingState isLoading={isLoading} error={error} onRetry={refresh}/>:<>
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><Database className="h-3.5 w-3.5"/>{mode==="archive"?"Published historical archive":"Uploaded price dataset"}</span><span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5"/>{lastUpdated?`Updated ${formatDistanceToNow(lastUpdated,{addSuffix:true})}`:"Historical snapshot (not live)"}</span></div>
    <div className="metric-grid">{materials.slice(0,4).map((m,i)=><StatCard key={m.id} title={m.label+" price"} value={"₹"+m.currentPrice.toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})} change={m.change} unit={m.unit} observationDate={m.frequency==="monthly"?m.data[m.data.length-1].date.slice(0,7):m.data[m.data.length-1].date} icon={icons[i%icons.length]}/>)}</div>
    {!materials.length&&<DataLoadingState isLoading={false} error="No materials data available." onRetry={refresh}/>}
    {!!materials.length&&<>
     <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="section-title">Price trends</h2><Button asChild variant="outline" size="sm"><Link to={mode==="archive"?"/analysis?source=archive":"/analysis"}>Explore analysis <ArrowRight/></Link></Button></div>
     <div className="market-chart-grid">{materials.slice(0,4).map((m,i)=><div key={m.id} className={"min-w-0"}><PriceChart title={m.label+" price trend"} data={m.data} color={m.color} unit={m.unit} monthly={m.frequency==="monthly"} showPrediction={m.frequency!=="monthly"}/></div>)}</div>
    </>}
    <GlassCard>
     <h2 className="section-title mb-4">Dataset summary</h2>
     <div className="grid gap-4 sm:grid-cols-3">
      <div className="rounded-md border p-4"><p className="text-sm text-muted-foreground">Price series tracked</p><p className="mt-2 text-2xl font-semibold tabular-nums">{materials.length}</p></div>
      <div className="rounded-md border p-4"><p className="text-sm text-muted-foreground">Price observations</p><p className="mt-2 text-2xl font-semibold tabular-nums">{materials.reduce((n,m)=>n+m.data.length,0).toLocaleString("en-IN")}</p></div>
      <div className="rounded-md border p-4"><p className="text-sm text-muted-foreground">Last processed / archive snapshot</p><p className="mt-2 text-lg font-semibold">{lastUpdated?formatDistanceToNow(lastUpdated,{addSuffix:true}):"Published archive"}</p></div>
     </div>
    </GlassCard>
   </>}
 </div>
}
