import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import GlassCard from "./GlassCard";
import { useTheme } from "@/components/ThemeContext";
interface DataPoint { date:string; price:number; predicted?:number }
interface PriceChartProps { title:string; data:DataPoint[]; color?:string; showPrediction?:boolean; unit?:string; monthly?:boolean }
const formatPrice = (value: number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits: value>=1000 ? 0 : 2, notation: value>=100000 ? "compact" : "standard"}).format(value);
const PriceChart = ({title,data,color="#087F8C",showPrediction=false,unit="",monthly=false}:PriceChartProps) => {
 const { theme } = useTheme();
 const darkColors:Record<string,string>={"#087F8C":"#67C9C2","#3A6488":"#83B5E0","#39765B":"#85CBA6","#9C732B":"#E7B966","#A65E53":"#F0A496"};
 const lineColor=theme==="dark"?(darkColors[color]??"#67C9C2"):color;
 // Null chart placeholders mark gaps; no price is created or interpolated.
 const chartData = monthly && data.length ? (() => {
   const lookup=new Map(data.map(d=>[d.date,d]));
   const cursor=new Date(data[0].date+"T00:00:00Z");
   const last=Date.parse(data[data.length-1].date);
   const result:{date:string;price:number|null;predicted?:number}[]=[];
   while(cursor.valueOf()<=last && result.length<2400){const date=cursor.toISOString().slice(0,10);result.push(lookup.get(date)||{date,price:null});cursor.setUTCMonth(cursor.getUTCMonth()+1)}
   return result;
 })() : data;
 const hasPrediction=showPrediction && data.some(d=>Number.isFinite(d.predicted));
 return <GlassCard className="flex min-w-0 flex-col">
  <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
    <h3 className="section-title min-w-0 break-words">{title}{unit&&<span className="block text-xs font-normal text-muted-foreground">₹{unit}{monthly?" · monthly":" "}</span>}</h3>
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{background:lineColor}}/>Actual</span>{hasPrediction&&<span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed" style={{borderColor:"hsl(var(--chart-prediction))"}}/>Predicted</span>}</div>
  </div>
  <div className="h-[248px] min-w-0 overflow-hidden sm:h-[290px]">
   <ResponsiveContainer width="100%" height="100%" minWidth={0}>
    <AreaChart data={chartData} margin={{top:8,right:12,bottom:8,left:0}}>
     <CartesianGrid vertical={false} stroke="hsl(var(--border))"/>
     <XAxis dataKey="date" tick={{fontSize:10,fill:"hsl(var(--muted-foreground))"}} axisLine={false} tickLine={false} minTickGap={28} interval="preserveStartEnd" tickFormatter={v=>/^\d{4}-\d{2}-\d{2}/.test(v)?(monthly?v.slice(0,7):v.slice(5,10)):v}/>
     <YAxis width={60} tick={{fontSize:10,fill:"hsl(var(--muted-foreground))"}} axisLine={false} tickLine={false} tickFormatter={formatPrice} tickCount={5}/>
     <Tooltip contentStyle={{background:"hsl(var(--card))",border:"1px solid hsl(var(--border))",borderRadius:8,color:"hsl(var(--foreground))",fontSize:12}} itemStyle={{color:"hsl(var(--foreground))"}} labelStyle={{color:"hsl(var(--muted-foreground))"}} formatter={(value:number,name:string)=>[formatPrice(value)+unit,name==="price"?"Actual":"Predicted"]}/>
     <Area type={monthly?"linear":"monotone"} connectNulls={false} dataKey="price" stroke={lineColor} strokeWidth={2} fill={lineColor} fillOpacity={.08} isAnimationActive={false} dot={monthly?{r:2}:data.length===1} activeDot={{r:4}}/>
     {hasPrediction&&<Area type="monotone" dataKey="predicted" stroke="hsl(var(--chart-prediction))" strokeWidth={2} strokeDasharray="5 4" fill="none" isAnimationActive={false} dot={false}/>}
    </AreaChart>
   </ResponsiveContainer>
  </div>
 </GlassCard>;
};
export default PriceChart;
