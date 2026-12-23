export { useAuth } from './composables/useAuth';
export { authService } from './services/auth';
export const AuthView = () => import('./views/Auth.vue');
export const ResetPasswordView = () => import('./views/ResetPassword.vue');
