import { useState, useEffect, useCallback, useRef } from "react";
import { parsePriceDataset, type PriceRow } from "../../supabase/functions/_shared/dataset-validation";
import { useSearchParams } from "react-router-dom";
import archiveCSV from "../../data/textile_historical_prices.csv?raw";
import { supabase } from "@/integrations/supabase/client";

export interface PriceDataPoint {
  date: string;
  price: number;
  predicted?: number;
}

export interface MaterialData {
  id: string;
  label: string;
  data: PriceDataPoint[];
  color: string;
  unit: string;
  currentPrice: number;
  change: number;
  frequency: string;
  market: string;
  sources: { name: string; reference: string; url: string }[];
}

const MATERIAL_CONFIG: Record<string, { color: string; unit: string }> = {
  cotton: { color: "#087F8C", unit: "/tonne" },
  yarn: { color: "#3A6488", unit: "/kg" },
  fabric: { color: "#39765B", unit: "/m" },
  silk: { color: "#9C732B", unit: "/kg" },
  polyester: { color: "#A65E53", unit: "/kg" },
};

// Transform parsed data into material-specific chart data
function transformToMaterialData(rows: PriceRow[]): MaterialData[] {
  const materialMap = new Map<string, PriceDataPoint[]>();
  const grouped = new Map<string, PriceRow[]>();

  rows.forEach((row) => {
    const material = row.material.toLowerCase();
    const price = row.price;
    const predicted = row.frequency === "monthly" ? undefined : row.predicted;
    if(!grouped.has(material))grouped.set(material,[]);
    grouped.get(material)!.push(row);

    if (isNaN(price)) return;

    if (!materialMap.has(material)) {
      materialMap.set(material, []);
    }

    materialMap.get(material)!.push({
      date: row.date,
      price,
      predicted: predicted && !isNaN(predicted) ? predicted : undefined,
    });
  });

  const materials: MaterialData[] = [];

  materialMap.forEach((data, material) => {
    const entries = grouped.get(material)!;
    const first = entries[0];
    const config = MATERIAL_CONFIG[material] || { color: ["#087F8C","#3A6488","#39765B","#9C732B"][materials.length % 4], unit: "" };
    const sourceMap = new Map<string,{name:string;reference:string;url:string}>();
    for(const r of entries) if(r.source || r.source_reference) sourceMap.set(r.source_id||r.source_reference||r.source||"",{name:r.source||"Uploader-supplied source",reference:r.source_reference||"",url:r.source_url||""});
    const sortedData = data.sort((a, b) => a.date.localeCompare(b.date));
    const currentPrice = sortedData[sortedData.length - 1]?.price || 0;
    const previousPrice = sortedData[sortedData.length - 2]?.price || currentPrice;
    const change = previousPrice > 0 ? ((currentPrice - previousPrice) / previousPrice) * 100 : 0;

    materials.push({
      id: material,
      label: first.label || material.charAt(0).toUpperCase() + material.slice(1),
      data: sortedData,
      color: config.color,
      unit: first.unit ? first.unit.replace(/^INR/,"") : config.unit,
      frequency: first.frequency || "unspecified",
      market: first.market || "",
      sources: [...sourceMap.values()],
      currentPrice,
      change,
    });
  });

  return materials;
}

// Calculate statistics for a dataset
export function calculateStats(data: PriceDataPoint[]) {
  if (data.length === 0) {
    return { current: 0, average: 0, high: 0, low: 0 };
  }

  const prices = data.map((d) => d.price);
  const current = prices[prices.length - 1];
  const average = prices.reduce((a, b) => a + b, 0) / prices.length;
  const high = Math.max(...prices);
  const low = Math.min(...prices);

  return {
    current: Math.round(current * 100) / 100,
    average: Math.round(average * 100) / 100,
    high: Math.round(high * 100) / 100,
    low: Math.round(low * 100) / 100,
  };
}

export function useDatasets() {
  const [params] = useSearchParams();
  const mode = params.get("source")==="archive" ? "archive" : "uploaded";
  const [datasetName,setDatasetName] = useState("");
  const [provenance,setProvenance] = useState("");
  const generation=useRef(0);
  const invalidate = useCallback(()=>{generation.current++;},[]);
  const [materials, setMaterials] = useState<MaterialData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchDatasets = useCallback(async () => {
    const request = ++generation.current;
    setIsLoading(true);
    setError(null);
    setMaterials([]);setLastUpdated(null);setDatasetName("");setProvenance("");

    try {
      const { data: { session }, error: authError } = await supabase.auth.getSession();
      if(request!==generation.current)return false;
      if (authError || !session) {
        setMaterials([]);  setLastUpdated(null);
        setError("Sign in to access market datasets.");
        return false;
      }
      if(mode==="archive") {
        // Public source file is bundled, but the workspace keeps the existing account gate.
        // No uploaded/private data are used or requested in this mode.
        const {data:profile,error:profileError}=await supabase.from("profiles").select("is_approved,is_disabled").eq("user_id",session.user.id).maybeSingle();
        if(request!==generation.current)return false;
        if(profileError||!profile||profile.is_disabled!==false) {setError("Your account is not eligible for market datasets.");return false;}
        if(profile.is_approved!==true) {
          const {data:admin,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",session.user.id).eq("role","admin").maybeSingle();
          if(request!==generation.current)return false;
          if(roleError||!admin){setError("Your account is awaiting administrator approval.");return false;}
        }
        const {rows,errors}=parsePriceDataset(archiveCSV);
        if(errors.length||!rows.length){setError(errors[0]||"Archive is empty");return false;}
        setMaterials(transformToMaterialData(rows));
        setDatasetName("Indian cotton historical archive");setProvenance("Official published tables · bundled snapshot");
        return true;
      }
      const { data: datasets, error: dbError } = await supabase
        .from("datasets").select("*").eq("type", "price").eq("status", "completed")
        .order("processed_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }).limit(1);

      if(request!==generation.current)return false;
      if (dbError) {
        console.error("Database error:", dbError);
        setError("Failed to fetch dataset information");
        setIsLoading(false);
        return false;
      }

      if (!datasets || datasets.length === 0) {
        setMaterials([]);
        
        setError("No processed datasets available for your account. Ask an administrator to approve access or upload a completed dataset.");
        setIsLoading(false);
        return false;
      }

      const latestDataset = datasets[0];
      
      // Download the file content from storage
      const { data: fileData, error: storageError } = await supabase.storage
        .from("datasets")
        .download(latestDataset.file_path);

      if(request!==generation.current)return false;
      if (storageError) {
        console.error("Storage error:", storageError);
        setError("Failed to download dataset file");
        setIsLoading(false);
        return false;
      }

      const content = await fileData.text();
      if(request!==generation.current)return false;
      const { rows, errors } = parsePriceDataset(content);

      if (rows.length === 0 || errors.length) {
        setError(errors[0] || "Dataset is empty or has invalid format");
        setIsLoading(false);
        return false;
      }

      const materialData = transformToMaterialData(rows);

      setDatasetName(latestDataset.name);
      setProvenance(latestDataset.provenance==="real"?"Uploader-declared real data":"Uploaded data · provenance unverified or demo");
      setMaterials(materialData);
      setLastUpdated(new Date(latestDataset.processed_at || latestDataset.created_at));
      setError(null);
      return true;
    } catch (err) {
      console.error("Error fetching datasets:", err);
      if(request===generation.current)setError("An unexpected error occurred while loading data");
      return false;
    } finally {
      if(request===generation.current)setIsLoading(false);
    }
  }, [mode]);

  // Initial fetch
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"].includes(event)) {
        clearTimeout(timer);
        timer = setTimeout(() => { void fetchDatasets(); }, 0);
      }
    });
    return () => { invalidate(); clearTimeout(timer); subscription.unsubscribe(); };
  }, [fetchDatasets,invalidate]);

  // Subscribe to realtime updates for datasets table
  useEffect(() => {
    const channel = supabase
      .channel("datasets-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "datasets",
        },
        (payload) => {
          // Completed is the actual database status; deletions and other changes can also affect availability.
          if (payload.eventType === "DELETE" || payload.eventType === "UPDATE" || (payload.new as { status?: string }).status === "completed") {
            fetchDatasets();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchDatasets]);

  const refresh = useCallback(async () => {
    return await fetchDatasets();
  }, [fetchDatasets]);

  return {
    mode,datasetName,provenance,
    materials,
    isLoading,
    error,
    lastUpdated,
    refresh,
  };
}
