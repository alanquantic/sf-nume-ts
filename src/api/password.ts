import { AxiosError } from 'axios';

import axios from './axios';

type MessageResponse = { message: string };

type BackendErrorResponse = {
  error?: { message?: string };
};

export const requestPasswordReset = (email: string): Promise<MessageResponse> => axios.post('/auth/forgot-password', { email });

export const resetPassword = (token: string, password: string): Promise<MessageResponse> => axios.post('/auth/reset-password', { token, password });

type ChangePasswordResponse = MessageResponse & { token: string };

// Con sesion iniciada basta la nueva. Ojo: aqui el campo es `newPassword`; en reset-password es `password`.
// El backend invalida el token anterior y devuelve uno nuevo.
export const changePassword = (newPassword: string): Promise<ChangePasswordResponse> => axios.put('/auth/change-password', { newPassword });

export function getApiErrorMessage(error: unknown, fallback: string): string {
  const axiosError = error as AxiosError<BackendErrorResponse>;
  return axiosError.response?.data?.error?.message || fallback;
}
