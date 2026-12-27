import axios from "axios";

// Session portée par un cookie HttpOnly : rien n'est stocké par le front.
// L'en-tête prouve que la requête vient de l'application (protection CSRF, vérifiée par l'API).
const instance = axios.create({ headers: { "X-Requested-With": "canicoif" } });

// 401 : session absente, expirée ou révoquée → retour à la connexion
instance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config.url.startsWith("/api/auth/")) {
      window.dispatchEvent(new Event("logout"));
    }
    return Promise.reject(error);
  },
);

export default instance;
