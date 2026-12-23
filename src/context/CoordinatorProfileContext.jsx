import { useState } from "react";
import { CoordinatorProfileContext } from "./CoordinatorProfileContextValue";
import { coordinators as initialCoordinators } from "../data/demoData";
import { readStoredValue, writeStoredValue } from "../services/appDataService";
import { useAuth } from "./useAuth";

const COORDINATOR_PROFILES_KEY = "campuspulse_demo_coordinators";

export function CoordinatorProfileProvider({ children }) {
  const { user, createCoordinatorAccount, updateCoordinatorAccount, removeCoordinatorAccount, inviteCoordinatorAccount, relinkLocalCoordinatorAccount } = useAuth();
  const [coordinatorProfiles, setCoordinatorProfiles] = useState(() => readStoredValue(COORDINATOR_PROFILES_KEY, initialCoordinators, (value) => Array.isArray(value) && value.every((item) => item && typeof item.id === "string" && typeof item.email === "string")));

  const persist = (next) => {
    if (!writeStoredValue(COORDINATOR_PROFILES_KEY, next)) return false;
    setCoordinatorProfiles(next);
    return true;
  };

  const createCoordinator = async (profile) => {
    if (user?.role !== "admin") return { ok: false, message: "Only an administrator can add a coordinator." };
    const normalizedEmail = profile.email.trim().toLowerCase();
    if (coordinatorProfiles.some((item) => item.email.toLowerCase() === normalizedEmail) || coordinatorProfiles.some((item) => item.employeeId?.toLowerCase() === profile.employeeId?.trim().toLowerCase())) return { ok: false, message: "A coordinator with this email or employee ID already exists." };

    const temporaryId = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const temporaryCoordinator = { ...profile, email: normalizedEmail, employeeId: profile.employeeId.trim(), id: temporaryId, createdAt: new Date().toISOString() };
    const previousProfiles = coordinatorProfiles;
    if (!persist([...previousProfiles, temporaryCoordinator])) return { ok: false, message: "Unable to save coordinator details in this browser." };

    const account = await inviteCoordinatorAccount(temporaryCoordinator);
    if (!account.ok) {
      persist(previousProfiles);
      return account;
    }

    const coordinator = { ...temporaryCoordinator, id: account.userId };
    if (!createCoordinatorAccount({ id: coordinator.id, email: coordinator.email, status: coordinator.status })) {
      persist(previousProfiles);
      return { ok: false, message: "The account was created, but the local coordinator list could not be updated. Contact an administrator to resolve this account." };
    }
    if (!persist([...previousProfiles, coordinator])) {
      removeCoordinatorAccount(coordinator.id);
      persist(previousProfiles);
      return { ok: false, message: "The account was created, but coordinator details could not be saved locally." };
    }
    return { ok: true, coordinator, temporaryPassword: account.temporaryPassword };
  };

  const linkLocalCoordinatorForSignedInUser = (remapAssignments) => {
    if (user?.role !== "coordinator") return { ok: false, message: "Sign in with the coordinator account first." };
    const normalizedEmail = user.email.trim().toLowerCase();
    const profile = coordinatorProfiles.find((item) => item.email.toLowerCase() === normalizedEmail);
    if (!profile) return { ok: true, linked: false };
    if (profile.id === user.id) return { ok: true, linked: false };
    if (coordinatorProfiles.some((item) => item.id === user.id && item.email.toLowerCase() !== normalizedEmail)) {
      return { ok: false, message: "This account ID is already linked to another local coordinator." };
    }
    if (!remapAssignments(profile.id, user.id)) return { ok: false, message: "Could not save this browser's local event assignments." };

    const next = coordinatorProfiles.map((item) => item.id === profile.id ? { ...item, id: user.id } : item);
    if (!persist(next)) {
      remapAssignments(user.id, profile.id);
      return { ok: false, message: "Could not save the local coordinator profile." };
    }
    if (!relinkLocalCoordinatorAccount(profile.id, user.id, normalizedEmail)) {
      persist(coordinatorProfiles);
      remapAssignments(user.id, profile.id);
      return { ok: false, message: "Could not update the local coordinator account record." };
    }
    return { ok: true, linked: true };
  };

  const updateCoordinator = (id, changes) => {
    if (user?.role !== "admin") return false;
    const current = coordinatorProfiles.find((item) => item.id === id);
    if (!current) return false;
    const email = changes.email?.trim().toLowerCase();
    if (email && coordinatorProfiles.some((item) => item.id !== id && item.email.toLowerCase() === email)) return false;
    if (changes.employeeId && coordinatorProfiles.some((item) => item.id !== id && item.employeeId?.toLowerCase() === changes.employeeId.trim().toLowerCase())) return false;
    const normalizedChanges = { ...changes, ...(email ? { email } : {}) };
    if ((email && email !== current.email) || changes.status) {
      const accountChanges = {};
      if (email) accountChanges.email = email;
      if (changes.status) accountChanges.status = changes.status;
      if (!updateCoordinatorAccount(id, accountChanges)) return false;
    }
    const next = coordinatorProfiles.map((item) => item.id === id ? { ...item, ...normalizedChanges, id } : item);
    if (!persist(next)) {
      updateCoordinatorAccount(id, { email: current.email, status: current.status || "Active" });
      return false;
    }
    return true;
  };

  return <CoordinatorProfileContext.Provider value={{ coordinatorProfiles, createCoordinator, updateCoordinator, linkLocalCoordinatorForSignedInUser }}>{children}</CoordinatorProfileContext.Provider>;
}

