import snapshot from "../../data/monthly_forecasts.json";
import type { MaterialData } from "@/hooks/useDatasets";

export type Metrics = { n:number; mae:number; rmse:number; mape:number };
export type Evaluation = {status:string; score?:number; metrics?:Record<string,Metrics>; reason?:string; backtest?:{origin:string;date:string;horizon:number;actual:number;predicted:number}[]};
export type MonthlyModel = {
  material:string; label:string; unit:string; market:string; frequency:string;
  observations:number; missing_months:number; as_of:string;
  history:{date:string;price:number}[];
  split:{initial_end:string;validation_start:string;validation_end:string;test_start:string;test_end:string};
  selected_model:string; validation:Record<string,Evaluation>; test:Evaluation; baseline_test:Evaluation;
  forecast:{date:string;horizon:number;price:number}[]; interval_note:string;
};
export type ForecastArchive = {version:string;archive_sha256:string;method:string;series:MonthlyModel[]};
export const bundledForecasts:ForecastArchive = snapshot;
export const modelNames:Record<string,string> = {naive:"Last observed price (baseline)",seasonal_naive:"Seasonal baseline",arima:"ARIMA (1,1,0)",sarima:"SARIMA (1,1,0) × (1,0,0,12)",random_forest:"Random Forest",xgboost:"XGBoost"};

/** Never associate a trained forecast with an unrelated or changed upload. */
export function matchForecast(material:MaterialData,archive:ForecastArchive):MonthlyModel|undefined {
  return archive.series.find(s=>s.material===material.id && s.frequency===material.frequency &&
    s.unit === "INR"+material.unit && s.market===material.market &&
    s.label===material.label && s.history.length===material.data.length &&
    s.history.every((r,i)=>r.date===material.data[i].date && r.price===material.data[i].price));
}

/** The API serves the same versioned public artifact, not arbitrary private data. */
export async function fetchForecastArchive(signal:AbortSignal):Promise<ForecastArchive> {
  const url=import.meta.env.VITE_FORECAST_API_URL;
  if(!url) return bundledForecasts;
  const response=await fetch(url.replace(/\/$/,"")+"/archive-forecasts",{signal,credentials:"omit",headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("Forecast API unavailable");
  const remote=await response.json();
  // Pin the published artifact to this application release. A new model artifact requires a rebuild.
  if(JSON.stringify(remote)!==JSON.stringify(bundledForecasts))throw new Error("API forecast artifact does not match this release");
  return remote;
}
