import { queryOptions } from "@tanstack/react-query";
import { getPase } from "./dojo.functions";

export const paseQuery = (id: string) =>
  queryOptions({ queryKey: ["pase", id], queryFn: () => getPase({ data: { id } }) });
