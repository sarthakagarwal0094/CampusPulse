import { useContext } from "react";
import { CoordinatorProfileContext } from "./CoordinatorProfileContextValue";

export function useCoordinatorProfiles() {
  const context = useContext(CoordinatorProfileContext);
  if (!context) throw new Error("useCoordinatorProfiles must be used inside CoordinatorProfileProvider");
  return context;
}
