import { AxiosError } from 'axios';

import axios from './axios';

type MessageResponse = { message: string };

type BackendErrorResponse = {
  error?: { message?: string };
};

export const requestPasswordReset = (email: string): Promise<MessageResponse> => axios.post('/auth/forgot-password', { email });

export const resetPassword = (token: string, password: string): Promise<MessageResponse> => axios.post('/auth/reset-password', { token, password });

// Ojo: aqui el campo es `newPassword`; en reset-password es `password`
export const changePassword = (currentPassword: string, newPassword: string): Promise<MessageResponse> => axios.put('/auth/change-password', { currentPassword, newPassword });

export function getApiErrorMessage(error: unknown, fallback: string): string {
  const axiosError = error as AxiosError<BackendErrorResponse>;
  return axiosError.response?.data?.error?.message || fallback;
}
