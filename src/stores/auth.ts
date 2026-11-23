import { defineStore } from "pinia";
import { ref, computed } from "vue";
import api from "@/services/api";

export interface UserInfo {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: "superadmin" | "admin" | "user";
  is_active: boolean;
  created_at: string;
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref<UserInfo | null>(
    JSON.parse(localStorage.getItem("user") || "null")
  );
  const accessToken = ref<string | null>(
    localStorage.getItem("access_token")
  );
  const refreshToken = ref<string | null>(
    localStorage.getItem("refresh_token")
  );

  const isAuthenticated = computed(() => !!accessToken.value);
  const isSuperadmin = computed(() => user.value?.role === "superadmin");
  const isAdmin = computed(
    () => user.value?.role === "superadmin" || user.value?.role === "admin"
  );

  function setTokens(access: string, refresh?: string) {
    accessToken.value = access;
    localStorage.setItem("access_token", access);
    if (refresh) {
      refreshToken.value = refresh;
      localStorage.setItem("refresh_token", refresh);
    }
  }

  function setUser(data: UserInfo) {
    user.value = data;
    localStorage.setItem("user", JSON.stringify(data));
  }

  function clearAuth() {
    user.value = null;
    accessToken.value = null;
    refreshToken.value = null;
    localStorage.removeItem("user");
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
  }

  async function login(email: string, password: string) {
    const { data } = await api.post("/auth/login/", { email, password });
    setTokens(data.access, data.refresh);
    setUser(data.user);
    return data;
  }

  async function register(payload: {
    email: string;
    first_name: string;
    last_name?: string;
    password: string;
    password_confirm: string;
  }) {
    const { data } = await api.post("/auth/register/", payload);
    return data;
  }

  async function fetchProfile() {
    const { data } = await api.get("/auth/profile/");
    setUser(data);
    return data;
  }

  async function logout() {
    clearAuth();
  }

  return {
    user,
    accessToken,
    refreshToken,
    isAuthenticated,
    isSuperadmin,
    isAdmin,
    login,
    register,
    fetchProfile,
    logout,
    clearAuth
  };
});
