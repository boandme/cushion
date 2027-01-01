import type { Metadata } from "next";
import Estimator from "./Estimator";
import { Why } from "@/components/Why";

export const metadata: Metadata = { title: "Estimate · Cushion" };
// the same one page as the home page, so links made with "Copy a link to these answers" keep working
export default function Page() { return <><Estimator /><Why /></>; }
