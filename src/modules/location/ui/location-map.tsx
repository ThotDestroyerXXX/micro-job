"use client";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// Leaflet needs the browser, and is only downloaded when a map is shown
const LocationMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <Skeleton className='h-64 w-full rounded-lg bg-gray-200' />,
});

export default LocationMap;
