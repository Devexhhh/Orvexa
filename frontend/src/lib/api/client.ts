import axios, { isAxiosError } from "axios";

export const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

//
// The server's own explanation when there is one
//
export function apiErrorMessage(error: unknown, fallback: string): string {
    if (isAxiosError(error)) {
        return error.response?.data?.message || fallback;
    }

    return fallback;
}
