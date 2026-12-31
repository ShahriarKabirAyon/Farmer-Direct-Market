import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:5000/api",
  withCredentials: true, // send the login cookie. JavaScript itself cannot read it.
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    // 401 means the login has ended. skipLoginPage is for requests that expect this.
    if (error.response?.status === 401 && !error.config?.skipLoginPage) {
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);

export default API;
