"use client";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// Leaflet needs the browser, and is only downloaded when a map is shown
const ResultsMap = dynamic(() => import("./results-map-leaflet"), {
  ssr: false,
  loading: () => <Skeleton className='size-full bg-muted' />,
});

export default ResultsMap;
