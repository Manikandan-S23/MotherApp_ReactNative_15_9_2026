import React, {
  createContext,
  useState,
  useEffect,
  useContext,
  ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { User } from "../types";
import { API_BASE_URL } from "../config";

const TOKEN_KEY = "authToken";
const USER_KEY = "currentUser";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  // register: (name: string, email: string, password: string) => Promise<User>;
  register: (
    name: string,
    email: string,
    password: string,
    mobile: string
  ) => Promise<User>;
  updateProfile: (name: string, mobile: string) => Promise<User>;
  // Step 1 of the real forgot-password flow: sends a code to `email`.
  // Resolves with `devCode` when the backend is running outside production
  // and no email/SMS provider is wired up yet, purely so the UI can surface
  // it during local testing.
  requestPasswordReset: (email: string) => Promise<{ devCode?: string }>;
  // Step 2: confirm the code and set a new password.
  resetPassword: (
    email: string,
    code: string,
    newPassword: string
  ) => Promise<void>;
  // Log in with a selfie instead of a password. The account must already
  // have a face enrolled (see enrollFaceForLogin) - this is an alternate
  // credential, not a way to skip having an account.
  // loginWithFace: (email: string, imageBase64: string) => Promise<User>;
  loginWithFace: (imageBase64: string, email?: string) => Promise<User>;
  // Save a face for the CURRENTLY LOGGED IN user so they can use
  // loginWithFace next time. Requires an active session.
  enrollFaceForLogin: (imageBase64: string) => Promise<{ samples: number }>;
  // Turn face login back off for the current account.
  disableFaceLogin: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Small wrapper around fetch that talks JSON and turns backend error bodies
// into thrown Errors, so every screen can just try/catch and show e.message.
async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  const { method = "GET", body, token } = options;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkError) {
    // fetch throws (rather than rejecting with a response) on network
    // failure - e.g. backend not running, wrong host, no connectivity.
    throw new Error(
      "Couldn't reach the server. Check your connection and that the backend is running."
    );
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // No/invalid JSON body - fall through, we'll use a generic message below.
  }

  if (!response.ok) {
    const message =
      (data && typeof data === "object" && "error" in data
        ? (data as { error?: string }).error
        : undefined) || `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data as T;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // On launch: if we have a saved token, ask the backend whether it's still
  // valid (rather than trusting whatever's cached) so a revoked/expired
  // session doesn't silently look logged-in.
  useEffect(() => {
    (async () => {
      try {
        const savedToken = await AsyncStorage.getItem(TOKEN_KEY);
        if (!savedToken) {
          setLoading(false);
          return;
        }
        const { user: freshUser } = await apiRequest<{ user: User }>(
          "/auth/me",
          {
            token: savedToken,
          }
        );
        setToken(savedToken);
        setUser(freshUser);
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(freshUser));
      } catch {
        // Token missing, expired, or backend unreachable at launch - fall
        // back to signed-out rather than crash the app.
        await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persistSession = async (
    newToken: string,
    newUser: User
  ): Promise<void> => {
    setToken(newToken);
    setUser(newUser);
    await AsyncStorage.multiSet([
      [TOKEN_KEY, newToken],
      [USER_KEY, JSON.stringify(newUser)],
    ]);
  };

  // const register = async (
  //   name: string,
  //   email: string,
  //   password: string
  // ): Promise<User> => {
  //   const { token: newToken, user: newUser } = await apiRequest<{
  //     token: string;
  //     user: User;
  //   }>("/auth/register", { method: "POST", body: { name, email, password } });
  //   await persistSession(newToken, newUser);
  //   return newUser;
  // };

  // const register = async (
  //   name: string,
  //   email: string,
  //   password: string

  // ): Promise<User> => {
  //   const cleanEmail = email.trim().toLowerCase();

  //   const { user: newUser } = await apiRequest<{
  //     token: string;
  //     user: User;
  //   }>("/auth/register", {
  //     method: "POST",
  //     body: {
  //       name: name.trim(),
  //       email: cleanEmail,
  //       password,
  //     },
  //   });

  //   // Don't persist session here.
  //   // Registration should redirect to Login.
  //   return newUser;
  // };

  const register = async (
    name: string,
    email: string,
    password: string,
    mobile: string
  ): Promise<User> => {
    const cleanEmail = email.trim().toLowerCase();

    const { user: newUser } = await apiRequest<{
      token: string;
      user: User;
    }>("/auth/register", {
      method: "POST",
      body: {
        name: name.trim(),
        email: cleanEmail,
        password,
        mobile: mobile.trim(),
      },
    });

    return newUser;
  };

  // const register = async (
  //   name: string,
  //   email: string,
  //   password: string
  // ): Promise<User> => {
  //   const users = await getUsers();
  //   const exists = users.find((u) => u.email === email);
  //   if (exists) {
  //     throw new Error("This email is already registered.");
  //   }
  //   const newUser: User = {
  //     name,
  //     email,
  //     password,
  //     accountId: `ACC-${Date.now().toString().slice(-8)}`,
  //   };
  //   users.push(newUser);
  //   await AsyncStorage.setItem("users", JSON.stringify(users));
  //   return newUser;
  // };

  const login = async (email: string, password: string): Promise<User> => {
    const { token: newToken, user: loggedInUser } = await apiRequest<{
      token: string;
      user: User;
    }>("/auth/login", { method: "POST", body: { email, password } });
    await persistSession(newToken, loggedInUser);
    return loggedInUser;
  };

  const requestPasswordReset = async (
    email: string
  ): Promise<{ devCode?: string }> => {
    const result = await apiRequest<{ message: string; devCode?: string }>(
      "/auth/forgot-password",
      { method: "POST", body: { email } }
    );
    return { devCode: result.devCode };
  };

  const resetPassword = async (
    email: string,
    code: string,
    newPassword: string
  ): Promise<void> => {
    await apiRequest<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: { email, code, newPassword },
    });
  };

  // const loginWithFace = async (
  //   email: string,
  //   imageBase64: string
  // ): Promise<User> => {
  //   const { token: newToken, user: loggedInUser } = await apiRequest<{
  //     token: string;
  //     user: User;
  //   }>("/auth/face-login", {
  //     method: "POST",
  //     body: { email: email.trim().toLowerCase(), image_base64: imageBase64 },
  //   });
  //   await persistSession(newToken, loggedInUser);
  //   return loggedInUser;
  // };

  const loginWithFace = async (
    imageBase64: string,
    email?: string
  ): Promise<User> => {
    const { token: newToken, user: loggedInUser } = await apiRequest<{
      token: string;
      user: User;
    }>("/auth/face-login", {
      method: "POST",
      body: {
        image_base64: imageBase64,
        ...(email && email.trim() ? { email: email.trim().toLowerCase() } : {}),
      },
    });
    await persistSession(newToken, loggedInUser);
    return loggedInUser;
  };
  const enrollFaceForLogin = async (
    imageBase64: string
  ): Promise<{ samples: number }> => {
    if (!token) {
      throw new Error("You need to be logged in to set up face login.");
    }
    const result = await apiRequest<{ status: string; samples: number }>(
      "/auth/face-enroll",
      { method: "POST", body: { image_base64: imageBase64 }, token }
    );
    // Reflect the change immediately rather than waiting for the next
    // /auth/me refresh, so the Profile screen updates right away.
    setUser((prev) => (prev ? { ...prev, faceEnrolled: true } : prev));
    await AsyncStorage.mergeItem(
      USER_KEY,
      JSON.stringify({ faceEnrolled: true })
    );
    return { samples: result.samples };
  };

  const disableFaceLogin = async (): Promise<void> => {
    if (!token) {
      throw new Error("You need to be logged in to change this.");
    }
    await apiRequest<{ status: string }>("/auth/face-enroll", {
      method: "DELETE",
      token,
    });
    setUser((prev) => (prev ? { ...prev, faceEnrolled: false } : prev));
    await AsyncStorage.mergeItem(
      USER_KEY,
      JSON.stringify({ faceEnrolled: false })
    );
  };

  const updateProfile = async (name: string, mobile: string): Promise<User> => {
    if (!token) {
      throw new Error("You need to be logged in to edit your profile.");
    }
    const { user: updated } = await apiRequest<{ user: User }>(
      "/auth/profile",
      { method: "PUT", body: { name, mobile }, token }
    );
    setUser(updated);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(updated));
    return updated;
  };

  const logout = async (): Promise<void> => {
    setUser(null);
    setToken(null);
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        requestPasswordReset,
        resetPassword,
        loginWithFace,
        enrollFaceForLogin,
        disableFaceLogin,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
