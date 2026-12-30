import { useEffect, useState } from "react";
import { Info, RefreshCw } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import PageHeader from "@/components/PageHeader";
import GlassCard from "@/components/GlassCard";
import DataLoadingState from "@/components/DataLoadingState";
import { Button } from "@/components/ui/button";
import { useDatasets } from "@/hooks/useDatasets";
import { DatasetSource, SeriesProvenance } from "@/components/DatasetSource";
import { bundledForecasts, fetchForecastArchive, matchForecast, modelNames, type MonthlyModel } from "@/lib/monthlyForecasts";
import { toast } from "sonner";

const money=(value:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(value);
const num=(value:number)=>new Intl.NumberFormat("en-IN",{maximumFractionDigits:2}).format(value);
const horizons=[1,3,6];

function Chart({model,horizon,holdout}:{model:MonthlyModel;horizon:number;holdout:boolean}){
  const rows:{date:string;actual:number|null;forecast:number|null}[]=[];
  if(holdout){
    const points=model.test.backtest?.filter(p=>p.horizon===horizon)??[];
    const lookup=new Map(points.map(p=>[p.date,p]));
    const observed=new Map(model.history.map(p=>[p.date.slice(0,7),p.price]));
    const cursor=new Date(model.split.test_start+"-01T00:00:00Z");
    while(cursor.toISOString().slice(0,7)<=model.split.test_end){
      const date=cursor.toISOString().slice(0,7),point=lookup.get(date);
      rows.push({date,actual:observed.get(date)??null,forecast:point?.predicted??null});
      cursor.setUTCMonth(cursor.getUTCMonth()+1);
    }
  }else{
    const lookup=new Map(model.history.map(p=>[p.date.slice(0,7),p.price]));
    const cursor=new Date(model.as_of+"-01T00:00:00Z");cursor.setUTCMonth(cursor.getUTCMonth()-17);
    while(cursor.toISOString().slice(0,7)<=model.as_of){
      const date=cursor.toISOString().slice(0,7),actual=lookup.get(date)??null;
      rows.push({date,actual,forecast:date===model.as_of?actual:null});cursor.setUTCMonth(cursor.getUTCMonth()+1);
    }
    model.forecast.slice(0,horizon).forEach(p=>rows.push({date:p.date,actual:null,forecast:p.price}));
  }
  return <div className="h-[260px] min-w-0 overflow-hidden sm:h-[330px]">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <LineChart data={rows} margin={{top:10,right:12,bottom:8,left:0}}>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))"/>
        <XAxis dataKey="date" minTickGap={32} tick={{fontSize:10,fill:"hsl(var(--muted-foreground))"}} tickLine={false} axisLine={false} interval="preserveStartEnd"/>
        <YAxis width={65} tickFormatter={money} tick={{fontSize:10,fill:"hsl(var(--muted-foreground))"}} tickLine={false} axisLine={false}/>
        <Tooltip formatter={(v:number,name:string)=>[money(v),name==="actual"?"Observed":"Model estimate"]} contentStyle={{background:"hsl(var(--card))",border:"1px solid hsl(var(--border))",borderRadius:8,fontSize:12}}/>
        <Line type="linear" dataKey="actual" stroke="hsl(var(--primary))" strokeWidth={2} dot={{r:2}} connectNulls={false} isAnimationActive={false}/>
        <Line type="linear" dataKey="forecast" stroke="#C58B35" strokeWidth={2} strokeDasharray="5 4" dot={{r:3}} connectNulls={false} isAnimationActive={false}/>
      </LineChart>
    </ResponsiveContainer>
  </div>
}

export default function Predictions(){
  const {materials,isLoading,error,refresh,mode,datasetName,provenance}=useDatasets();
  const [archive,setArchive]=useState(bundledForecasts);
  const [apiStatus,setApiStatus]=useState(import.meta.env.VITE_FORECAST_API_URL?"Checking configured API…":"Bundled trained model results");
  const [seriesId,setSeriesId]=useState("");
  const [horizon,setHorizon]=useState(3);
  const [holdout,setHoldout]=useState(false);
  const [revision,setRevision]=useState(0);
  const [refreshing,setRefreshing]=useState(false);
  useEffect(()=>{
    if(isLoading||error||!materials.length)return;
    const controller=new AbortController();
    let active=true;
    const timeout=setTimeout(()=>controller.abort(),5000);
    fetchForecastArchive(controller.signal).then(result=>{
      if(active&&!controller.signal.aborted){setArchive(result);setApiStatus(import.meta.env.VITE_FORECAST_API_URL?"Python API · verified release artifact":"Bundled trained model results");}
    }).catch(()=>{if(active){setArchive(bundledForecasts);setApiStatus("API unavailable or version mismatch · bundled trained results");}}).finally(()=>clearTimeout(timeout));
    return ()=>{active=false;clearTimeout(timeout);controller.abort();};
  },[revision,isLoading,error,materials]);
  const material=materials.find(m=>m.id===seriesId)??materials[0];
  const model=material?matchForecast(material,archive):undefined;
  const handleRefresh=async()=>{setRefreshing(true);if(await refresh()){setRevision(n=>n+1);toast.success("Dataset reloaded");}setRefreshing(false);};
  return <div className="page-stack">
    <PageHeader title="Price forecasts" description="Calendar-month forecasts and measured historical model performance.">
      <Button onClick={handleRefresh} variant="outline" disabled={refreshing||isLoading}><RefreshCw className={refreshing?"animate-spin":""}/>Refresh forecasts</Button>
    </PageHeader>
    <DatasetSource mode={mode} name={datasetName} provenance={provenance}/>
    {isLoading||error?<DataLoadingState isLoading={isLoading} error={error} onRetry={refresh}/>:<>
      <GlassCard className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 w-full sm:max-w-md">
          <label htmlFor="forecast-series" className="text-sm font-semibold">Material outlook</label>
          <select id="forecast-series" value={material?.id??""} onChange={e=>setSeriesId(e.target.value)} className="mt-2 h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm">
            {materials.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </div>
        <p className="text-xs text-muted-foreground break-words">{apiStatus}</p>
      </GlassCard>
      {!model?<GlassCard><h2 className="section-title">No trained model for this series</h2><p className="mt-2 text-sm text-muted-foreground">Forecasts are available for the four verified monthly archive series or matching uploaded observations. Changed, unrelated, daily or demo datasets are not assigned fabricated forecasts. Choose Official archive to explore the evaluated models.</p></GlassCard>:<>
        <div className="flex items-start gap-3 rounded-md border border-border bg-accent p-4"><Info className="mt-0.5 h-5 w-5 shrink-0 text-primary"/><div className="min-w-0"><p className="font-semibold">Historical forecast origin: {model.as_of}</p><p className="mt-1 text-sm text-muted-foreground">Estimates start after the last published observation, not today's date. They may cover past months and are not current market quotes. {model.interval_note}</p></div></div>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
          {horizons.map(h=>{const p=model.forecast[h-1];return <GlassCard key={h}><p className="text-sm text-muted-foreground">{h}-month estimate · {p.date}</p><p className="mt-2 text-2xl font-semibold tabular-nums break-words">{money(p.price)}</p><p className="mt-1 text-xs text-muted-foreground">{model.unit}</p></GlassCard>})}
        </div>
        <GlassCard className="min-w-0">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0"><h2 className="section-title">{holdout?"Holdout actual vs predicted":"Observed prices and forecast"}</h2><p className="mt-1 text-sm text-muted-foreground">{modelNames[model.selected_model]} · {model.unit}</p></div>
            <div className="flex flex-wrap gap-2"><Button size="sm" variant={!holdout?"default":"outline"} aria-pressed={!holdout} onClick={()=>setHoldout(false)}>Forecast</Button><Button size="sm" variant={holdout?"default":"outline"} aria-pressed={holdout} onClick={()=>setHoldout(true)}>Backtest</Button></div>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2">{horizons.map(h=><Button key={h} size="sm" variant={horizon===h?"secondary":"outline"} aria-pressed={horizon===h} onClick={()=>setHorizon(h)}>{h}M</Button>)}<span className="ml-1 text-xs text-muted-foreground"><span className="inline-block w-3 border-t-2 border-primary mr-1"/>Observed <span className="ml-2 inline-block w-3 border-t-2 border-dashed border-[#C58B35] mr-1"/>Estimate</span></div>
          <Chart model={model} horizon={horizon} holdout={holdout}/>
          <p className="mt-2 text-xs text-muted-foreground">{holdout?"Each estimate uses only observations available at its earlier forecast origin.":"Dashed line begins at the final observed value; future points are model estimates."} Gaps indicate unavailable observations or comparison targets.</p>
        </GlassCard>
        <GlassCard>
          <h2 className="section-title">Model evaluation</h2>
          <p className="mt-1 text-sm text-muted-foreground">Selected using validation MAE, not test performance. Holdout: {model.split.test_start}–{model.split.test_end}. {model.observations} observations · {model.missing_months} missing months.</p>
          <div className="mt-4 hidden overflow-x-auto sm:block"><table className="w-full text-sm text-left"><thead className="text-xs text-muted-foreground"><tr>{["Horizon","Targets","MAE","RMSE","MAPE","Baseline MAE"].map(t=><th key={t} className="p-2 whitespace-nowrap">{t}</th>)}</tr></thead><tbody>{horizons.map(h=>{const m=model.test.metrics?.[String(h)],b=model.baseline_test.metrics?.[String(h)];return <tr key={h} className="border-t border-border tabular-nums"><td className="p-2 whitespace-nowrap">{h} month{h>1?"s":""}</td><td className="p-2">{m?.n}</td><td className="p-2">{m&&num(m.mae)}</td><td className="p-2">{m&&num(m.rmse)}</td><td className="p-2">{m&&num(m.mape)}%</td><td className="p-2">{b&&num(b.mae)}</td></tr>})}</tbody></table></div>
          <div className="mt-4 grid gap-3 sm:hidden">{horizons.map(h=>{const m=model.test.metrics?.[String(h)],b=model.baseline_test.metrics?.[String(h)];return <div key={h} className="rounded-md border border-border p-3"><p className="font-semibold text-sm">{h}-month horizon <span className="font-normal text-muted-foreground">· {m?.n} targets</span></p><dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-sm tabular-nums">{[["MAE",m&&num(m.mae)],["RMSE",m&&num(m.rmse)],["MAPE",m&&num(m.mape)+"%"],["Baseline MAE",b&&num(b.mae)]].map(([label,value])=><div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}</dl></div>})}</div>
          <p className="mt-2 text-xs text-muted-foreground">MAE and RMSE use {model.unit}. MAPE is percentage error, not accuracy or confidence.</p>
          <h3 className="mt-5 font-semibold text-sm">Validation model comparison</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">{Object.entries(model.validation).map(([name,m])=><div key={name} className="rounded-md border border-border p-3 flex flex-wrap justify-between gap-2 text-sm"><div className="min-w-0"><p>{modelNames[name]}</p>{name===model.selected_model&&<p className="text-xs text-primary">Selected model</p>}</div><span className="text-muted-foreground tabular-nums">{m.status==="ok"?num(m.score!):m.reason}</span></div>)}</div>
          <p className="mt-3 text-xs text-muted-foreground">Initial history through {model.split.initial_end}; validation {model.split.validation_start}–{model.split.validation_end}; final forecast refit through {model.as_of}. Equal weighting of MAE at horizons 1, 3 and 6 months.</p>
        </GlassCard>
        {material&&<SeriesProvenance series={material}/>}
      </>}
    </>}
  </div>
}
