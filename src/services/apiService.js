// src/services/apiService.js
import { authHeader } from "../helper/authHeader";
import { baseUrl } from "../helper/api";
import store from "../store";
import router from "../router";
import { refreshSession } from "./session";

// No login, 401 significa senha errada, e nao sessao expirada
function isUnauthorized(url, response) {
  return response.status === 401 && url !== `${baseUrl}/signin`;
}

// Os cabecalhos sao montados a cada envio porque o token muda na renovacao.
// O login precisa de "include" para o navegador guardar o cookie da sessao.
function send(url, options) {
  return fetch(url, {
    ...options,
    headers: authHeader(),
    credentials: "include",
  });
}

async function fetchWithLoading(url, options) {
  store.dispatch("startLoading");
  try {
    const response = await send(url, options);
    if (!isUnauthorized(url, response)) return response;
    if (await refreshSession()) return await send(url, options);

    router.push({ path: "/signin", query: { expired: "1" } });
    return response;
  } finally {
    store.dispatch("stopLoading");
  }
}

export const apiService = {
  get(endpoint) {
    return fetchWithLoading(`${baseUrl}${endpoint}`, {
      method: "GET",
    });
  },
  post(endpoint, data) {
    return fetchWithLoading(`${baseUrl}${endpoint}`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  put(endpoint, data) {
    return fetchWithLoading(`${baseUrl}${endpoint}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
  delete(endpoint, data) {
    return fetchWithLoading(`${baseUrl}${endpoint}`, {
      method: "DELETE",
      body: JSON.stringify(data),
    });
  },
  patch(endpoint, data) {
    return fetchWithLoading(`${baseUrl}${endpoint}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
};
