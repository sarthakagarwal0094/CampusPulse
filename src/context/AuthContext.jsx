
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { AuthContext } from "./AuthContextValue";
import { useAuth } from "./useAuth";

import { Navigate, useLocation } from "react-router-dom";

import {
  readStoredValue,
  writeStoredValue,
  removeStoredValue,
} from "../services/appDataService";

import { coordinators as initialCoordinators } from "../data/demoData";

import {
  isSupabaseConfigured,
  supabase,
} from "../lib/supabase";

const COORDINATORS_KEY = "campuspulse_demo_coordinator_accounts";
const LEGACY_COORDINATORS_KEY = "campuspulse_demo_coordinators";

const validRoles = ["student", "coordinator", "admin"];

const localProfileFields = [
  "profileImage",
  "bio",
  "location",
  "skills",
  "interests",
];

const programByCourse = {
  BCA: "Bachelor of Computer Applications",
  MCA: "Master of Computer Applications",
  "B.Tech": "Bachelor of Technology",
  BBA: "Bachelor of Business Administration",
  MBA: "Master of Business Administration",
  Other: "Other",
};

const homeForRole = (role) =>
  ({
    admin: "/admin",
    coordinator: "/coordinator",
    student: "/student",
  }[role] || "/");

const profileExtrasKey = (userId) =>
  `campuspulse_demo_profile_${userId}`;

const isObject = (value) =>
  value && typeof value === "object" && !Array.isArray(value);


// ============================================
// FRIENDLY ERROR HANDLING
// ============================================

function friendlyError(error, action = "login") {
  const message = String(error?.message || "").toLowerCase();

  if (!isSupabaseConfigured) {
    return "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your local environment.";
  }

  if (
    message.includes("invalid login credentials") ||
    message.includes("invalid credentials")
  ) {
    return "Email or password is incorrect.";
  }

  if (
    message.includes("invalid email") ||
    message.includes("email address is invalid") ||
    message.includes("unable to validate email")
  ) {
    return "Enter a valid email address and try again.";
  }

  if (
    message.includes("email not confirmed") ||
    message.includes("email_not_confirmed")
  ) {
    return "Please verify your email using the confirmation link before logging in.";
  }

  if (
    message.includes("already registered") ||
    message.includes("user already registered") ||
    message.includes("already been registered")
  ) {
    return "An account already exists with this email. Try logging in instead.";
  }

  if (
    message.includes("password") &&
    (message.includes("weak") ||
      message.includes("least") ||
      message.includes("short"))
  ) {
    return "Choose a stronger password that meets the password requirements.";
  }

  if (
    message.includes("fetch") ||
    message.includes("network") ||
    message.includes("timeout")
  ) {
    return "Unable to reach CampusPulse authentication. Check your internet connection and try again.";
  }

  if (message.includes("database error saving new user")) {
    return "We could not finish creating your profile. Check that the signup trigger and profile columns match the supplied metadata fields.";
  }

  if (
    message.includes("duplicate key") ||
    message.includes("student_roll_number") ||
    message.includes("roll number")
  ) {
    return "That student roll number is already registered.";
  }

  if (
    message.includes("profiles") ||
    message.includes("user_roles") ||
    message.includes("row-level security") ||
    message.includes("permission denied")
  ) {
    return "Your account could not be loaded. Check that the database profile and role policies are configured correctly.";
  }

  return action === "register"
    ? "We could not create your account. Check your details and try again."
    : "We could not complete that request. Please try again.";
}

async function edgeFunctionFailure(error, functionName, deployCommand) {
  if (error?.name === "FunctionsFetchError" || error?.message?.toLowerCase().includes("failed to send a request")) {
    return `CampusPulse could not reach the “${functionName}” Supabase Edge Function. Deploy it with “${deployCommand}” and confirm VITE_SUPABASE_URL points to the same Supabase project. Also check that the project is online and the browser has network access.`;
  }

  if (error?.name === "FunctionsHttpError" && error.context) {
    try {
      const response = typeof error.context.clone === "function" ? error.context.clone() : error.context;
      const body = await response.json();
      if (body?.error) return body.error;
    } catch {
      // Fall through to the function's status and standard client message.
    }
    return `The “${functionName}” function returned HTTP ${error.context.status || "an error"}. Check the function logs in Supabase Dashboard → Edge Functions.`;
  }

  return error?.message || `Could not call the “${functionName}” Supabase Edge Function.`;
}


// ============================================
// MAP DATABASE PROFILE TO APPLICATION USER
// ============================================

function mapProfile(row, authUser, role, extras = {}) {
  const metadata = authUser.user_metadata || {};

  const course = row.course || metadata.course || "";

  const year = row.current_year ?? metadata.current_year ?? "";

  const semester =
    row.current_semester ?? metadata.current_semester ?? "";

  return {
    ...extras,

    id: authUser.id,

    role,

    _profileColumns: Object.keys(row),

    name:
      row.full_name ||
      metadata.full_name ||
      authUser.email ||
      "Student",

    email: authUser.email || "",

    mustChangePassword: metadata.must_change_password === true,

    phone:
      row.mobile_number ||
      metadata.mobile_number ||
      "",

    rollNo:
      row.student_roll_number ||
      metadata.student_roll_number ||
      "",

    enrollment:
      row.student_roll_number ||
      metadata.student_roll_number ||
      "",

    course,

    program: programByCourse[course] || course,

    department:
      row.department ||
      metadata.department ||
      "",

    academicYear:
      row.academic_year ||
      metadata.academic_year ||
      "",

    year: year || "",

    currentSemester:
      semester === ""
        ? ""
        : String(semester).replace(/^Semester\s*/i, ""),

    semester: semester
      ? /^semester\s/i.test(String(semester))
        ? String(semester)
        : `Semester ${semester}`
      : "",

    section:
      row.section ||
      metadata.section ||
      "",

    institution:
      row.institution ||
      metadata.institution ||
      "",

    profileImage: Object.hasOwn(row, "profile_image")
      ? row.profile_image || ""
      : extras.profileImage || "",

    bio: Object.hasOwn(row, "bio")
      ? row.bio || ""
      : extras.bio || "",

    location: Object.hasOwn(row, "location")
      ? row.location || ""
      : extras.location || "",

    skills: Object.hasOwn(row, "skills")
      ? Array.isArray(row.skills)
        ? row.skills
        : []
      : extras.skills || [],

    interests: Object.hasOwn(row, "interests")
      ? Array.isArray(row.interests)
        ? row.interests
        : []
      : extras.interests || [],
  };
}


// ============================================
// FETCH AUTHENTICATED USER PROFILE AND ROLE
// ============================================

async function fetchAuthenticatedProfile(authUser) {
  const [roleResult, profileResult] = await Promise.all([

    // FIXED: user_roles uses "id", NOT "user_id".
    supabase
      .from("user_roles")
      .select("role")
      .eq("id", authUser.id)
      .maybeSingle(),

    // Fetch the user's own profile.
    supabase
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .maybeSingle(),

  ]);

  if (roleResult.error) {
    console.error("Role fetching error:", roleResult.error);
    throw roleResult.error;
  }

  if (profileResult.error) {
    console.error("Profile fetching error:", profileResult.error);
    throw profileResult.error;
  }

  const role = roleResult.data?.role;

  if (!validRoles.includes(role)) {
    throw new Error("Missing or invalid user role");
  }

  if (!profileResult.data) {
    throw new Error("Missing profile record");
  }

  const extras = readStoredValue(
    profileExtrasKey(authUser.id),
    {},
    isObject
  );

  return mapProfile(
    profileResult.data,
    authUser,
    role,
    extras
  );
}


// ============================================
// AUTH PROVIDER
// ============================================

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  const [loading, setLoading] = useState(isSupabaseConfigured);

  const [authError, setAuthError] = useState(
    isSupabaseConfigured
      ? ""
      : "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your local environment."
  );

  const [coordinatorAccounts, setCoordinatorAccounts] = useState(() => {
    const legacyProfiles = readStoredValue(
      LEGACY_COORDINATORS_KEY,
      initialCoordinators,
      Array.isArray
    );

    const accounts = legacyProfiles.map(
      ({ id, email, status }) => ({
        id,
        email,
        status: status || "Active",
        role: "coordinator",
      })
    );

    return readStoredValue(
      COORDINATORS_KEY,
      accounts,
      (value) =>
        Array.isArray(value) &&
        value.every(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.email === "string"
        )
    );
  });

  const requestId = useRef(0);


  // ==========================================
  // LOAD USER SESSION
  // ==========================================

  const loadSession = useCallback(async (session) => {
    const currentRequest = ++requestId.current;

    if (!session?.user) {
      setUser(null);
      setAuthError("");
      setLoading(false);

      return null;
    }

    setLoading(true);

    try {
      const nextUser = await fetchAuthenticatedProfile(
        session.user
      );

      if (currentRequest === requestId.current) {
        setUser(nextUser);
        setAuthError("");
        setLoading(false);
      }

      return nextUser;

    } catch (error) {
      if (currentRequest === requestId.current) {
        console.error("Authentication profile loading failed:", error);

        setUser(null);

        setAuthError(
          error?.message === "Missing or invalid user role" ||
          error?.message === "Missing profile record"
            ? "Your account setup is incomplete. Contact your campus administrator to check your profile and role."
            : friendlyError(error)
        );

        setLoading(false);
      }

      return null;
    }
  }, []);


  // ==========================================
  // AUTHENTICATION STATE LISTENER
  // ==========================================

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return undefined;
    }

    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {

        // Defer database reads until the auth callback finishes.
        window.setTimeout(() => {
          if (active) {
            loadSession(session);
          }
        }, 0);

      }
    );

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;

        if (error) {
          setAuthError(friendlyError(error));
          setLoading(false);
          return;
        }

        loadSession(data.session);
      })
      .catch((error) => {
        if (active) {
          setAuthError(friendlyError(error));
          setLoading(false);
        }
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };

  }, [loadSession]);


  // ==========================================
  // COORDINATOR DIRECTORY MANAGEMENT
  // ==========================================

  const persistCoordinatorAccounts = (next) => {
    if (!writeStoredValue(COORDINATORS_KEY, next)) {
      return false;
    }

    setCoordinatorAccounts(next);

    return true;
  };


  // These are local directory records only.
  // Authentication and role checks use Supabase.

  const createCoordinatorAccount = (account) => {
    const normalizedEmail = account.email.trim().toLowerCase();

    if (
      user?.role !== "admin" ||
      coordinatorAccounts.some(
        (item) => item.email.toLowerCase() === normalizedEmail
      ) ||
      account.id == null
    ) {
      return false;
    }

    return persistCoordinatorAccounts([
      ...coordinatorAccounts,
      {
        id: account.id,
        email: normalizedEmail,
        status: account.status || "Active",
      },
    ]);
  };


  const updateCoordinatorAccount = (id, changes) => {
    if (
      user?.role !== "admin" ||
      (changes.email &&
        coordinatorAccounts.some(
          (item) =>
            item.id !== id &&
            item.email.toLowerCase() === changes.email.toLowerCase()
        ))
    ) {
      return false;
    }

    return persistCoordinatorAccounts(
      coordinatorAccounts.map((item) =>
        item.id === id
          ? { ...item, ...changes, id: item.id }
          : item
      )
    );
  };


  const removeCoordinatorAccount = (id) =>
    user?.role === "admin" &&
    persistCoordinatorAccounts(
      coordinatorAccounts.filter((item) => item.id !== id)
    );


  // ==========================================
  // LOGIN
  // ==========================================

  const login = async (email, password) => {
    if (!supabase) {
      return {
        ok: false,
        message: friendlyError(null),
      };
    }

    setAuthError("");

    try {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

      if (error) {
        const message = friendlyError(error);

        setAuthError(message);

        return {
          ok: false,
          message,
        };
      }

      const nextUser = await loadSession(data.session);

      if (!nextUser) {
        return {
          ok: false,
          message:
            "Your account setup is incomplete. Contact your campus administrator to check your profile and role.",
        };
      }

      return {
        ok: true,
        user: nextUser,
      };

    } catch (error) {
      const message = friendlyError(error);

      setAuthError(message);

      return {
        ok: false,
        message,
      };
    }
  };


  // ==========================================
  // STUDENT REGISTRATION
  // ==========================================

  const registerStudent = async (profile) => {
    if (!supabase) {
      return {
        ok: false,
        message: friendlyError(null, "register"),
      };
    }

    const metadata = {
      full_name: profile.name.trim(),

      student_roll_number: String(
        profile.rollNo || profile.enrollment || ""
      ).trim(),

      course: profile.course,

      department: profile.department.trim(),

      academic_year: profile.academicYear.trim(),

      current_year: profile.year,

      current_semester: String(profile.currentSemester),

      section: profile.section.trim(),

      institution: profile.institution.trim(),

      mobile_number: profile.phone.trim(),
    };

    try {
      const { data, error } = await supabase.auth.signUp({
        email: profile.email.trim().toLowerCase(),

        password: profile.password,

        options: {
          data: metadata,

        },
      });

      if (error) {
        return {
          ok: false,
          message: friendlyError(error, "register"),
        };
      }

      if (!data.session) {
        return {
          ok: true,
          needsEmailVerification: true,
          message:
            "Your account was created, but this project is still configured to require email confirmation. Ask the project administrator to turn off email confirmations in Supabase Auth settings, then try again.",
        };
      }

      const nextUser = await loadSession(data.session);

      if (!nextUser) {
        return {
          ok: true,
          needsEmailVerification: false,
          message:
            "Your account was created. Sign in after your profile setup is complete.",
        };
      }

      return {
        ok: true,
        user: nextUser,
        needsEmailVerification: false,
      };

    } catch (error) {
      return {
        ok: false,
        message: friendlyError(error, "register"),
      };
    }
  };


  const changePassword = async (password) => {
    if (!supabase || !user) {
      return { ok: false, message: "Sign in or open a valid password reset link before changing your password." };
    }
    try {
      const { data: currentAuth, error: currentAuthError } = await supabase.auth.getUser();
      if (currentAuthError) return { ok: false, message: friendlyError(currentAuthError) };
      const { data, error } = await supabase.auth.updateUser({
        password,
        data: { ...(currentAuth.user?.user_metadata || {}), must_change_password: false },
      });
      if (error) return { ok: false, message: friendlyError(error) };
      if (data.user) {
        setUser((current) => current ? { ...current, mustChangePassword: false } : current);
      }
      return { ok: true, message: "Your password has been updated." };
    } catch (error) {
      return { ok: false, message: friendlyError(error) };
    }
  };


  const inviteCoordinatorAccount = async (profile) => {
    if (!supabase || user?.role !== "admin") {
      return { ok: false, message: "Only an authenticated administrator can create coordinator accounts." };
    }
    try {
      const { data, error } = await supabase.functions.invoke("create-coordinator", {
        body: {
          fullName: profile.name.trim(),
          email: profile.email.trim().toLowerCase(),
          employeeId: profile.employeeId.trim(),
          phone: profile.phone.trim(),
          department: profile.department.trim(),
          designation: profile.designation.trim(),
        },
      });
      if (error) return { ok: false, message: await edgeFunctionFailure(error, "create-coordinator", "supabase functions deploy create-coordinator") };
      if (!data?.userId || !data?.temporaryPassword) {
        const returnedFields = data && typeof data === "object" ? Object.keys(data).join(", ") : "no JSON fields";
        return {
          ok: false,
          message: data?.error || data?.message || `The deployed create-coordinator function responded, but did not return userId and temporaryPassword (returned: ${returnedFields}). Update and deploy the full current function code; its final response must include both fields.`,
        };
      }
      return { ok: true, userId: data.userId, temporaryPassword: data.temporaryPassword };
    } catch (error) {
      return { ok: false, message: friendlyError(error) };
    }
  };

  const resetAccountPassword = async (email) => {
    if (!supabase || user?.role !== "admin") {
      return { ok: false, message: "Only an authenticated administrator can reset another account's password." };
    }
    try {
      const { data, error } = await supabase.functions.invoke("reset-user-password", {
        body: { email: email.trim().toLowerCase() },
      });
      if (error) return { ok: false, message: await edgeFunctionFailure(error, "reset-user-password", "supabase functions deploy reset-user-password") };
      if (!data?.temporaryPassword) return { ok: false, message: data?.error || "Password reset did not return a temporary password." };
      return { ok: true, email: data.email, temporaryPassword: data.temporaryPassword };
    } catch (error) {
      return { ok: false, message: friendlyError(error) };
    }
  };

  const relinkLocalCoordinatorAccount = (oldId, newId, email) => {
    const isCoordinatorLinkingSelf = user?.role === "coordinator" && user.id === newId && user.email?.toLowerCase() === email?.toLowerCase();
    if (!isCoordinatorLinkingSelf || !oldId || !newId) return false;
    if (oldId === newId) return true;
    const currentAccounts = readStoredValue(COORDINATORS_KEY, coordinatorAccounts, Array.isArray);
    if (currentAccounts.some((account) => account.id === newId && account.email.toLowerCase() !== email.toLowerCase())) return false;
    const existingById = currentAccounts.find((account) => account.id === newId);
    const oldAccount = currentAccounts.find((account) => account.id === oldId);
    if (!oldAccount && !existingById) return false;
    const next = currentAccounts.filter((account) => account.id !== oldId);
    if (!existingById) next.push({ ...oldAccount, id: newId, email: email.toLowerCase(), role: "coordinator" });
    if (!writeStoredValue(COORDINATORS_KEY, next)) return false;
    setCoordinatorAccounts(next);
    return true;
  };


  // ==========================================
  // UPDATE STUDENT PROFILE
  // ==========================================

  const updateStudentProfile = async (profile) => {
    if (!supabase || user?.role !== "student") {
      return {
        ok: false,
        message: "Only the signed-in student can update this profile.",
      };
    }

    try {
      const dbFields = {
        name: "full_name",
        rollNo: "student_roll_number",
        enrollment: "student_roll_number",
        course: "course",
        department: "department",
        academicYear: "academic_year",
        year: "current_year",
        currentSemester: "current_semester",
        section: "section",
        institution: "institution",
        phone: "mobile_number",
        profileImage: "profile_image",
        bio: "bio",
        location: "location",
        skills: "skills",
        interests: "interests",
      };

      const dbUpdates = {};

      Object.entries(dbFields).forEach(([source, target]) => {
        const isSchemaOptional =
          localProfileFields.includes(source);

        if (
          source in profile &&
          (!isSchemaOptional ||
            user._profileColumns?.includes(target))
        ) {
          dbUpdates[target] = profile[source];
        }
      });

      if ("rollNo" in profile || "enrollment" in profile) {
        dbUpdates.student_roll_number = String(
          profile.rollNo || profile.enrollment || ""
        )
          .trim()
          .toUpperCase();
      }

      // Convert academic year to a number for SMALLINT.
      if ("current_year" in dbUpdates) {
        dbUpdates.current_year = Number(
          String(dbUpdates.current_year).replace(/[^0-9]/g, "")
        );
      }

      // Convert semester to a number for SMALLINT.
      if ("current_semester" in dbUpdates) {
        dbUpdates.current_semester = Number(
          String(dbUpdates.current_semester).replace(/[^0-9]/g, "")
        );
      }


      const nextEmail = profile.email?.trim().toLowerCase();

      if (
        nextEmail &&
        nextEmail !== user.email.toLowerCase()
      ) {
        return { ok: false, message: "Email is your sign-in username and cannot be changed here. Contact your campus administrator to update it without an email confirmation." };
      }


      // DATABASE PROFILE UPDATE

      if (Object.keys(dbUpdates).length) {
        const { error } = await supabase
          .from("profiles")
          .update(dbUpdates)
          .eq("id", user.id);

        if (error) {
          return {
            ok: false,
            message: friendlyError(error),
          };
        }
      }


      // LOCAL PROFILE EXTRAS

      const extras = Object.fromEntries(
        localProfileFields
          .filter(
            (key) =>
              key in profile &&
              !user._profileColumns?.includes(dbFields[key])
          )
          .map((key) => [key, profile[key]])
      );

      const storedExtras = readStoredValue(
        profileExtrasKey(user.id),
        {},
        isObject
      );

      localProfileFields
        .filter((key) =>
          user._profileColumns?.includes(dbFields[key])
        )
        .forEach((key) => delete storedExtras[key]);

      if (
        (
          Object.keys(extras).length ||
          localProfileFields.some((key) =>
            user._profileColumns?.includes(dbFields[key])
          )
        ) &&
        !writeStoredValue(
          profileExtrasKey(user.id),
          { ...storedExtras, ...extras }
        )
      ) {
        return {
          ok: false,
          message:
            "Profile details were updated, but browser storage could not save the local photo or preferences.",
        };
      }


      // REFRESH PROFILE

      const {
        data: refreshed,
        error: refreshError,
      } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (refreshError || !refreshed) {
        return {
          ok: false,
          message:
            "Profile saved, but could not be refreshed. Reload the page to check your changes.",
        };
      }

      const nextUser = mapProfile(
        refreshed,
        {
          id: user.id,
          email: user.email,
          user_metadata: {},
        },
        user.role,
        { ...user, ...extras }
      );

      setUser(nextUser);

      return {
        ok: true,
        message: "Your profile has been updated.",
      };

    } catch (error) {
      return {
        ok: false,
        message: friendlyError(error),
      };
    }
  };


  // ==========================================
  // LOGOUT
  // ==========================================

  const logout = async () => {
    if (!supabase) {
      return false;
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      const localResult = await supabase.auth.signOut({
        scope: "local",
      });

      if (localResult.error) {
        setAuthError(friendlyError(error));
        return false;
      }
    }

    requestId.current += 1;

    setUser(null);
    setAuthError("");

    removeStoredValue("campuspulse_demo_session");

    return true;
  };


  // ==========================================
  // AUTH CONTEXT
  // ==========================================

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,

        login,
        registerStudent,
        changePassword,
        inviteCoordinatorAccount,
        resetAccountPassword,
        relinkLocalCoordinatorAccount,
        updateStudentProfile,

        createCoordinatorAccount,
        updateCoordinatorAccount,
        removeCoordinatorAccount,

        logout,
        homeForRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}


// ============================================
// CUSTOM AUTH HOOK
// ============================================

// ============================================
// ROLE-BASED ROUTE PROTECTION
// ============================================

export function RequireRole({ role, children }) {
  const { user, loading, homeForRole } = useAuth();

  const location = useLocation();

  if (loading) {
    return (
      <div className="route-not-found" role="status">
        Loading your account…
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  if (user.role !== role) {
    return (
      <Navigate
        to={homeForRole(user.role)}
        replace
      />
    );
  }

  if (user.mustChangePassword && location.pathname !== "/account/password") {
    return <Navigate to="/account/password" replace state={{ mustChangePassword: true }} />;
  }

  return children;
}

