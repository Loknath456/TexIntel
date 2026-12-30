import { Link } from "react-router-dom";
import { Loader2, AlertCircle, Database } from "lucide-react";
import GlassCard from "./GlassCard";
import { Button } from "./ui/button";
interface Props {isLoading:boolean; error:string|null; onRetry?:()=>void}
export default function DataLoadingState({isLoading,error,onRetry}:Props){
 if(!isLoading&&!error)return null;
 const noData=error?.includes("No processed datasets")||error?.includes("No materials")||error?.includes("No predictions");
 const Icon=isLoading?Loader2:noData?Database:AlertCircle;
 return <GlassCard className="flex min-h-[260px] flex-col items-center justify-center text-center gap-3 py-10" >
  <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted"><Icon className={`h-6 w-6 ${isLoading?"animate-spin text-primary":noData?"text-muted-foreground":"text-destructive"}`}/></div>
  <h3 className="section-title">{isLoading?"Loading market data":noData?"No data available":"Unable to load data"}</h3>
  <p className="max-w-md text-sm text-muted-foreground break-words" role={isLoading?"status":"alert"}>{isLoading?"Fetching the latest uploaded dataset.":error}</p>
  {!isLoading&&error?.includes("Sign in to access")&&<Button asChild><Link to="/auth">Sign in</Link></Button>}
  {!isLoading&&onRetry&&<Button variant="outline" onClick={onRetry}>Try again</Button>}
 </GlassCard>;
}
