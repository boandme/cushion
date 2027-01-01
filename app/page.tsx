import Estimator from "./estimate/Estimator";
import { Why } from "@/components/Why";

/** One continuous page: the sentence, the hundred, the plan, then the reasons. */
export default function Home() {
  return <><Estimator /><Why /></>;
}
