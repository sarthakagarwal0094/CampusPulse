import { useContext } from "react";
import { CertificateContext } from "./CertificateContextValue";

export function useCertificates() {
  const context = useContext(CertificateContext);
  if (!context) throw new Error("useCertificates must be used inside CertificateProvider");
  return context;
}
