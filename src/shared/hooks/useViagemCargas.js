import useIncrementalList from "@/shared/hooks/useIncrementalList";
import { cargoList } from "@/shared/services/pagedLists";
export default function useViagemCargas(viagemId) {
  const list = useIncrementalList(viagemId, cargoList);
  return { ...list, loads: list.records };
}
