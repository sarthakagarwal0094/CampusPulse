import { useContext } from "react";
import { RegistrationContext } from "./RegistrationContextValue";

export function useRegistrations() {
  const context = useContext(RegistrationContext);
  if (!context) throw new Error("useRegistrations must be used inside RegistrationProvider");
  return context;
}
