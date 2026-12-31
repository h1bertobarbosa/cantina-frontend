import { shallowRef } from "vue";
import { jwtDecode } from "jwt-decode";
import { baseUrl } from "../helper/api";

// Só em memória: ao recarregar a página, o cookie HttpOnly renova o acesso
const accessToken = shallowRef(null);
let pendingRefresh = null;

// Versões anteriores guardavam o token aqui
localStorage.removeItem("accessToken");

export const getAccessToken = () => accessToken.value;

export const setAccessToken = (token) => {
  accessToken.value = token;
};

export const getSessionUser = () =>
  accessToken.value ? jwtDecode(accessToken.value) : null;

const postAuth = (path) =>
  fetch(`${baseUrl}/auth/${path}`, { method: "POST", credentials: "include" });

const requestRefresh = async () => {
  const response = await postAuth("refresh");
  if (response.status === 401) {
    accessToken.value = null;
    return false;
  }
  if (!response.ok) {
    throw new Error(`Erro ${response.status} ao renovar a sessão.`);
  }
  accessToken.value = (await response.json()).accessToken;
  return true;
};

// Devolve false se a sessão acabou e lança erro se não foi possível saber.
// Requisições simultâneas compartilham a mesma renovação.
export const refreshSession = () => {
  pendingRefresh ??= requestRefresh().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
};

export const hasActiveSession = async () => {
  const user = getSessionUser();
  if (user && user.exp * 1000 > Date.now()) return true;
  return refreshSession();
};

export const closeSession = async () => {
  const response = await postAuth("logout");
  if (!response.ok) {
    throw new Error(`Erro ${response.status} ao encerrar a sessão.`);
  }
  accessToken.value = null;
};
